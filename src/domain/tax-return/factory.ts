import {
  CURRENT_SCHEMA_VERSION,
  ReturnWorkspaceSchema,
  TAX_YEAR,
  TaxReturnSchema,
  type ReturnWorkspace,
  type TaxReturn,
} from "./model";

export type DomainIdKind =
  | "return"
  | "w2"
  | "interest"
  | "document"
  | "proposal"
  | "event";

export interface DomainFactoryDependencies {
  now?: () => Date | string;
  idFactory?: (kind: DomainIdKind) => string;
}

function fallbackId(kind: DomainIdKind): string {
  const randomUuid = globalThis.crypto?.randomUUID?.();
  if (randomUuid) {
    return `${kind}_${randomUuid}`;
  }

  const random = Math.random().toString(36).slice(2);
  return `${kind}_${Date.now().toString(36)}_${random}`;
}

export function createDomainId(
  kind: DomainIdKind,
  dependencies: Pick<DomainFactoryDependencies, "idFactory"> = {},
): string {
  return dependencies.idFactory?.(kind) ?? fallbackId(kind);
}

export function getDomainTimestamp(
  dependencies: Pick<DomainFactoryDependencies, "now"> = {},
): string {
  const supplied = dependencies.now?.() ?? new Date();
  const date = supplied instanceof Date ? supplied : new Date(supplied);

  if (Number.isNaN(date.getTime())) {
    throw new TypeError("The domain clock returned an invalid timestamp.");
  }

  return date.toISOString();
}

export function createEmptyTaxReturn(
  dependencies: DomainFactoryDependencies = {},
): TaxReturn {
  const timestamp = getDomainTimestamp(dependencies);

  return TaxReturnSchema.parse({
    id: createDomainId("return", dependencies),
    schemaVersion: CURRENT_SCHEMA_VERSION,
    revision: 0,
    taxYear: TAX_YEAR,
    status: "draft",
    household: {
      filingStatus: null,
      taxpayerName: "",
    },
    income: {
      w2s: [],
      interest: [],
    },
    deduction: {
      kind: "standard",
    },
    scope: {
      canBeClaimedAsDependent: null,
      taxpayerIs65OrOlderOrBlind: null,
      spouseIs65OrOlderOrBlind: null,
      hasUnsupportedTaxSituations: null,
    },
    fieldMeta: {},
    review: {
      confirmedSections: [],
      lastReviewedAt: null,
    },
    createdAt: timestamp,
    updatedAt: timestamp,
  });
}
export function createEmptyReturnWorkspace(
  dependencies: DomainFactoryDependencies = {},
): ReturnWorkspace {
  return ReturnWorkspaceSchema.parse({
    schemaVersion: CURRENT_SCHEMA_VERSION,
    return: createEmptyTaxReturn(dependencies),
    documents: [],
    proposals: [],
    auditEvents: [],
  });
}
