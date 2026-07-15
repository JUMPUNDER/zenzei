import { describe, expect, it } from "vitest";

import { createEmptyReturnWorkspace } from "./factory";
import {
  decodeReturnWorkspace,
  deserializeReturnWorkspace,
  serializeReturnWorkspace,
} from "./migrations";
import { MAX_SERIALIZED_WORKSPACE_CHARS } from "./model";

function dependencies() {
  let sequence = 0;
  return {
    now: () => "2026-07-15T00:00:00.000Z",
    idFactory: (kind: string) => `${kind}_${++sequence}`,
  };
}

describe("return workspace serialization and migration", () => {
  it("round-trips the current schema without migration", () => {
    const workspace = createEmptyReturnWorkspace(dependencies());
    const decoded = deserializeReturnWorkspace(
      serializeReturnWorkspace(workspace),
      dependencies(),
    );

    expect(decoded.migrated).toBe(false);
    expect(decoded.workspace).toEqual(workspace);
  });

  it("wraps an exact current raw TaxReturn without changing it", () => {
    const workspace = createEmptyReturnWorkspace(dependencies());
    const decoded = decodeReturnWorkspace(workspace.return, dependencies());

    expect(decoded.migrated).toBe(true);
    expect(decoded.workspace.return).toEqual(workspace.return);
    expect(decoded.workspace.documents).toEqual([]);
    expect(decoded.workspace.proposals).toEqual([]);
    expect(decoded.workspace.auditEvents).toEqual([]);
  });

  it("rejects partial and missing-version legacy data instead of inventing values", () => {
    expect(() =>
      decodeReturnWorkspace(
        {
          id: "legacy_return",
          revision: 7,
          taxYear: 2025,
          filingStatus: "mfj",
          taxpayerName: "Ada Lovelace",
          w2s: [{ employer: "Acme", wagesCents: 5_000_001 }],
        },
        dependencies(),
      ),
    ).toThrowError(expect.objectContaining({ code: "invalid_workspace" }));
  });

  it("rejects a v1 wrapper instead of stripping unknown persisted fields", () => {
    expect(() =>
      decodeReturnWorkspace(
        {
          version: 1,
          taxReturn: {
            id: "legacy_return",
            year: 2025,
            household: { filingStatus: "single", taxpayerName: "Ada" },
          },
          documents: [{ id: "document_1", bytes: [1, 2, 3] }],
        },
        dependencies(),
      ),
    ).toThrowError(expect.objectContaining({ code: "unsupported_version" }));
  });

  it("does not fabricate a return from an unrecognized object", () => {
    expect(() => decodeReturnWorkspace({}, dependencies())).toThrowError(
      expect.objectContaining({ code: "invalid_workspace" }),
    );
  });

  it("does not reinterpret malformed current-version sidecars as legacy", () => {
    const current = createEmptyReturnWorkspace(dependencies());
    expect(() =>
      decodeReturnWorkspace(
        {
          ...current,
          documents: [{ id: "document_broken", bytes: [1, 2, 3] }],
        },
        dependencies(),
      ),
    ).toThrowError(expect.objectContaining({ code: "invalid_workspace" }));
  });

  it("rejects unknown versions and wrong tax years with typed errors", () => {
    expect(() =>
      decodeReturnWorkspace(
        { schemaVersion: "2030-alpha.1", return: {} },
        dependencies(),
      ),
    ).toThrowError(expect.objectContaining({ code: "unsupported_version" }));
    expect(() =>
      decodeReturnWorkspace(
        { version: 1, taxReturn: { taxYear: 2024 } },
        dependencies(),
      ),
    ).toThrowError(expect.objectContaining({ code: "wrong_tax_year" }));
  });

  it("reports malformed JSON", () => {
    expect(() =>
      deserializeReturnWorkspace("{not json", dependencies()),
    ).toThrowError(expect.objectContaining({ code: "invalid_json" }));
  });

  it("rejects oversized serialized input before parsing", () => {
    expect(() =>
      deserializeReturnWorkspace(
        " ".repeat(MAX_SERIALIZED_WORKSPACE_CHARS + 1),
        dependencies(),
      ),
    ).toThrowError(expect.objectContaining({ code: "workspace_too_large" }));
  });

  it("rejects a valid workspace whose serialized form is oversized", () => {
    const workspace = createEmptyReturnWorkspace(dependencies());
    const excerpt = "x".repeat(800);
    workspace.return.fieldMeta = Object.fromEntries(
      Array.from({ length: 1_000 }, (_, index) => [
        `/income/w2s/${index}/box1WagesCents`,
        {
          origin: "document" as const,
          status: "confirmed" as const,
          lastEventId: `event_${index}`,
          evidence: [
            { documentId: "document_1", excerpt },
            { documentId: "document_1", excerpt },
          ],
        },
      ]),
    );

    expect(() => serializeReturnWorkspace(workspace)).toThrowError(
      expect.objectContaining({ code: "workspace_too_large" }),
    );
  });
});
