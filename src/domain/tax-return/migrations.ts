import {
  CURRENT_SCHEMA_VERSION,
  MAX_SERIALIZED_WORKSPACE_CHARS,
  ReturnWorkspaceSchema,
  TAX_YEAR,
  TaxReturnSchema,
  type ReturnWorkspace,
} from "./model";
import type { DomainFactoryDependencies } from "./factory";

type UnknownRecord = Record<string, unknown>;

export class WorkspaceMigrationError extends Error {
  readonly code:
    | "invalid_json"
    | "invalid_workspace"
    | "unsupported_version"
    | "wrong_tax_year"
    | "workspace_too_large";

  constructor(
    code: WorkspaceMigrationError["code"],
    message: string,
    options?: ErrorOptions,
  ) {
    super(message, options);
    this.name = "WorkspaceMigrationError";
    this.code = code;
  }
}

export interface DecodedReturnWorkspace {
  workspace: ReturnWorkspace;
  migrated: boolean;
}

export type SafeWorkspaceDecodeResult =
  | { success: true; data: DecodedReturnWorkspace }
  | { success: false; error: WorkspaceMigrationError };

function isRecord(value: unknown): value is UnknownRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function nestedRecord(
  record: UnknownRecord,
  key: "return" | "taxReturn",
): UnknownRecord | undefined {
  const value = record[key];
  return isRecord(value) ? value : undefined;
}

function findExplicitTaxYear(input: UnknownRecord): unknown {
  const candidates = [
    input,
    nestedRecord(input, "return"),
    nestedRecord(input, "taxReturn"),
  ];
  for (const candidate of candidates) {
    if (!candidate) {
      continue;
    }
    if (candidate.taxYear !== undefined) {
      return candidate.taxYear;
    }
    if (candidate.year !== undefined) {
      return candidate.year;
    }
  }
  return undefined;
}

function findExplicitVersion(input: UnknownRecord): unknown {
  if (input.schemaVersion !== undefined) {
    return input.schemaVersion;
  }
  if (input.version !== undefined) {
    return input.version;
  }
  const candidate = nestedRecord(input, "return") ?? nestedRecord(input, "taxReturn");
  return candidate?.schemaVersion ?? candidate?.version;
}

/**
 * This alpha has never shipped a prior persistence contract. Accepting a
 * partially recognized legacy object would silently invent or discard tax
 * data, so only the exact current schemas are recoverable.
 */
export function decodeReturnWorkspace(
  input: unknown,
  _dependencies: DomainFactoryDependencies = {},
): DecodedReturnWorkspace {
  void _dependencies;
  const current = ReturnWorkspaceSchema.safeParse(input);
  if (current.success) {
    return { workspace: current.data, migrated: false };
  }

  const rawReturn = TaxReturnSchema.safeParse(input);
  if (rawReturn.success) {
    return {
      workspace: ReturnWorkspaceSchema.parse({
        schemaVersion: CURRENT_SCHEMA_VERSION,
        return: rawReturn.data,
        documents: [],
        proposals: [],
        auditEvents: [],
      }),
      migrated: true,
    };
  }

  if (!isRecord(input)) {
    throw new WorkspaceMigrationError(
      "invalid_workspace",
      "Stored return data is not a current return workspace.",
      { cause: current.error },
    );
  }

  const taxYear = findExplicitTaxYear(input);
  if (taxYear !== undefined && taxYear !== TAX_YEAR) {
    throw new WorkspaceMigrationError(
      "wrong_tax_year",
      `Only tax year ${TAX_YEAR} can be opened.`,
      { cause: current.error },
    );
  }

  const version = findExplicitVersion(input);
  if (version !== undefined && version !== CURRENT_SCHEMA_VERSION) {
    throw new WorkspaceMigrationError(
      "unsupported_version",
      `Unsupported return workspace schema version: ${String(version)}.`,
      { cause: current.error },
    );
  }

  throw new WorkspaceMigrationError(
    "invalid_workspace",
    "Stored return data failed current schema validation. Legacy or partial data cannot be migrated safely.",
    { cause: current.error },
  );
}

export function migrateReturnWorkspace(
  input: unknown,
  dependencies: DomainFactoryDependencies = {},
): ReturnWorkspace {
  return decodeReturnWorkspace(input, dependencies).workspace;
}

export function safeDecodeReturnWorkspace(
  input: unknown,
  dependencies: DomainFactoryDependencies = {},
): SafeWorkspaceDecodeResult {
  try {
    return { success: true, data: decodeReturnWorkspace(input, dependencies) };
  } catch (error) {
    return {
      success: false,
      error:
        error instanceof WorkspaceMigrationError
          ? error
          : new WorkspaceMigrationError(
              "invalid_workspace",
              "Stored return data could not be validated.",
              { cause: error },
            ),
    };
  }
}

export function serializeReturnWorkspace(workspace: ReturnWorkspace): string {
  const serialized = JSON.stringify(ReturnWorkspaceSchema.parse(workspace));
  if (serialized.length > MAX_SERIALIZED_WORKSPACE_CHARS) {
    throw new WorkspaceMigrationError(
      "workspace_too_large",
      `Stored return data cannot exceed ${MAX_SERIALIZED_WORKSPACE_CHARS.toLocaleString("en-US")} characters.`,
    );
  }
  return serialized;
}

export function deserializeReturnWorkspace(
  serialized: string,
  dependencies: DomainFactoryDependencies = {},
): DecodedReturnWorkspace {
  if (serialized.length > MAX_SERIALIZED_WORKSPACE_CHARS) {
    throw new WorkspaceMigrationError(
      "workspace_too_large",
      `Stored return data cannot exceed ${MAX_SERIALIZED_WORKSPACE_CHARS.toLocaleString("en-US")} characters.`,
    );
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(serialized) as unknown;
  } catch (error) {
    throw new WorkspaceMigrationError(
      "invalid_json",
      "Stored return data is not valid JSON.",
      { cause: error },
    );
  }
  return decodeReturnWorkspace(parsed, dependencies);
}
