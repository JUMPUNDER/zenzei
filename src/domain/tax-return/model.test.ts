import { describe, expect, it } from "vitest";

import { createEmptyReturnWorkspace } from "./factory";
import {
  CURRENT_SCHEMA_VERSION,
  DocumentRecordSchema,
  MAX_AUDIT_CHANGES_PER_EVENT,
  MAX_AUDIT_EVENTS,
  MAX_DOCUMENTS,
  MAX_FIELD_META_ENTRIES,
  MAX_INTEREST_ENTRIES,
  MAX_PROPOSALS,
  MAX_W2_ENTRIES,
  MoneyCentsSchema,
  REQUIRED_REVIEW_SECTIONS,
  ReturnWorkspaceSchema,
  TaxReturnSchema,
} from "./model";

const fixedDependencies = {
  now: () => "2026-07-15T00:00:00.000Z",
  idFactory: (kind: string) => `${kind}_fixed`,
};

describe("tax return schemas", () => {
  it("accepts only non-negative safe integer cents", () => {
    expect(MoneyCentsSchema.parse(0)).toBe(0);
    expect(MoneyCentsSchema.parse(Number.MAX_SAFE_INTEGER)).toBe(
      Number.MAX_SAFE_INTEGER,
    );
    expect(MoneyCentsSchema.safeParse(-1).success).toBe(false);
    expect(MoneyCentsSchema.safeParse(1.5).success).toBe(false);
    expect(MoneyCentsSchema.safeParse(Number.MAX_SAFE_INTEGER + 1).success).toBe(
      false,
    );
  });

  it("is strict and has no fields for sensitive identity data", () => {
    const taxReturn = createEmptyReturnWorkspace(fixedDependencies).return;
    expect(
      TaxReturnSchema.safeParse({
        ...taxReturn,
        household: {
          ...taxReturn.household,
          ssn: "123-45-6789",
          dateOfBirth: "1990-01-01",
          address: "1 Main St",
        },
      }).success,
    ).toBe(false);
  });

  it("redacts tax identifiers from persisted evidence excerpts", () => {
    const document = DocumentRecordSchema.parse({
      id: "document_1",
      fileName: "statement.txt",
      mimeType: "text/plain",
      sizeBytes: 120,
      kind: "1099-int",
      status: "processed",
      excerpt: "SSN 123-45-6789 EIN 12-3456789 Box 1 $10.00",
      uploadedAt: "2026-07-15T00:00:00.000Z",
      taxYear: 2025,
      contentHash: "a".repeat(64),
    });

    expect(document.excerpt).not.toContain("123-45-6789");
    expect(document.excerpt).not.toContain("12-3456789");
    expect(document.excerpt).toContain("Box 1 $10.00");
    expect(document.taxYear).toBe(2025);
    expect(document.contentHash).toBe("a".repeat(64));
  });

  it("canonicalizes control characters before redacting sensitive evidence", () => {
    const document = DocumentRecordSchema.parse({
      id: "document_privacy",
      fileName: "statement.txt",
      mimeType: "text/plain",
      sizeBytes: 120,
      kind: "1099-int",
      status: "processed",
      excerpt:
        "SSN 123-\u202e45-\u202c6789 DOB: 1990-01-01 account number 1234 5678 Box 1 $10.00",
      uploadedAt: "2026-07-15T00:00:00.000Z",
      taxYear: 2025,
    });

    expect(document.excerpt).not.toContain("123-45-6789");
    expect(document.excerpt).not.toContain("1990-01-01");
    expect(document.excerpt).not.toContain("1234 5678");
    expect(document.excerpt).toContain("[redacted tax ID]");
    expect(document.excerpt).toContain("[redacted date of birth]");
    expect(document.excerpt).toContain("[redacted account number]");
    expect(document.excerpt).toContain("Box 1 $10.00");
  });

  it("requires a processed document to be confirmed for tax year 2025", () => {
    const base = {
      id: "document_year",
      fileName: "statement.txt",
      mimeType: "text/plain",
      sizeBytes: 120,
      kind: "1099-int" as const,
      status: "processed" as const,
      excerpt: "Box 1 $10.00",
      uploadedAt: "2026-07-15T00:00:00.000Z",
    };

    expect(DocumentRecordSchema.safeParse(base).success).toBe(false);
    expect(DocumentRecordSchema.safeParse({ ...base, taxYear: null }).success).toBe(
      false,
    );
    expect(DocumentRecordSchema.safeParse({ ...base, taxYear: 2024 }).success).toBe(
      false,
    );
    expect(DocumentRecordSchema.safeParse({ ...base, taxYear: 2025 }).success).toBe(
      true,
    );
  });

  it("keeps an explicit resolution only on documents requiring attention", () => {
    const resolved = DocumentRecordSchema.parse({
      id: "document_1",
      fileName: "statement.txt",
      mimeType: "text/plain",
      sizeBytes: 120,
      kind: "unknown",
      status: "needs_review",
      excerpt: null,
      uploadedAt: "2026-07-15T00:00:00.000Z",
      resolution: {
        disposition: "not_tax_document",
        resolvedAt: "2026-07-15T00:01:00.000Z",
      },
    });

    expect(resolved.resolution?.disposition).toBe("not_tax_document");
    expect(
      DocumentRecordSchema.safeParse({ ...resolved, status: "processed" })
        .success,
    ).toBe(false);
  });

  it("rejects duplicate stable IDs", () => {
    const workspace = createEmptyReturnWorkspace(fixedDependencies);
    const w2 = {
      id: "w2_duplicate",
      owner: "taxpayer" as const,
      employerName: "Acme",
      box1WagesCents: 100,
      box2FederalIncomeTaxWithheldCents: 10,
    };
    const candidate = {
      ...workspace,
      return: {
        ...workspace.return,
        income: { ...workspace.return.income, w2s: [w2, w2] },
      },
    };
    expect(ReturnWorkspaceSchema.safeParse(candidate).success).toBe(false);
  });

  it("accepts only the three named, unique review confirmations", () => {
    const taxReturn = createEmptyReturnWorkspace(fixedDependencies).return;
    expect(
      TaxReturnSchema.safeParse({
        ...taxReturn,
        review: { ...taxReturn.review, confirmedSections: ["other"] },
      }).success,
    ).toBe(false);
    expect(
      TaxReturnSchema.safeParse({
        ...taxReturn,
        review: {
          ...taxReturn.review,
          confirmedSections: ["basics", "basics"],
        },
      }).success,
    ).toBe(false);
    expect(
      TaxReturnSchema.safeParse({
        ...taxReturn,
        review: {
          ...taxReturn.review,
          confirmedSections: REQUIRED_REVIEW_SECTIONS,
        },
      }).success,
    ).toBe(true);
  });

  it("keeps persisted review status consistent with confirmations and timestamps", () => {
    const taxReturn = createEmptyReturnWorkspace(fixedDependencies).return;
    const confirmations = [...REQUIRED_REVIEW_SECTIONS];
    const reviewedAt = "2026-07-15T00:01:00.000Z";

    expect(
      TaxReturnSchema.safeParse({ ...taxReturn, status: "ready_for_review" })
        .success,
    ).toBe(false);
    expect(
      TaxReturnSchema.safeParse({
        ...taxReturn,
        status: "ready_for_review",
        review: { confirmedSections: confirmations, lastReviewedAt: null },
      }).success,
    ).toBe(true);
    expect(
      TaxReturnSchema.safeParse({
        ...taxReturn,
        status: "complete",
        review: { confirmedSections: confirmations, lastReviewedAt: null },
      }).success,
    ).toBe(false);
    expect(
      TaxReturnSchema.safeParse({
        ...taxReturn,
        status: "complete",
        review: { confirmedSections: confirmations, lastReviewedAt: reviewedAt },
      }).success,
    ).toBe(true);
    expect(
      TaxReturnSchema.safeParse({
        ...taxReturn,
        review: { confirmedSections: [], lastReviewedAt: reviewedAt },
      }).success,
    ).toBe(false);
  });

  it("caps persisted return and workspace collections", () => {
    const workspace = createEmptyReturnWorkspace(fixedDependencies);
    const w2 = (index: number) => ({
      id: `w2_${index}`,
      owner: "taxpayer" as const,
      employerName: "Acme",
      box1WagesCents: 100,
      box2FederalIncomeTaxWithheldCents: 10,
    });
    const interest = (index: number) => ({
      id: `interest_${index}`,
      owner: "taxpayer" as const,
      payerName: "Calm Bank",
      sourceKind: "manual" as const,
      box1TaxableInterestCents: 100,
      box4FederalIncomeTaxWithheldCents: 0,
    });
    const document = (index: number) => ({
      id: `document_${index}`,
      fileName: `document-${index}.txt`,
      mimeType: "text/plain",
      sizeBytes: 1,
      kind: "unknown" as const,
      status: "needs_review" as const,
      excerpt: null,
      uploadedAt: "2026-07-15T00:00:00.000Z",
    });
    const proposal = (index: number) => ({
      id: `proposal_${index}`,
      baseRevision: 0,
      status: "pending" as const,
      title: "Suggestion",
      explanation: "A bounded suggestion.",
      confidence: 0.5,
      sourceDocumentIds: [`document_${index}`],
      changes: [
        {
          operation: "add_w2" as const,
          path: "/income/w2s",
          previousValue: null,
          proposedValue: null,
          evidence: "Evidence",
        },
      ],
      createdAt: "2026-07-15T00:00:00.000Z",
    });
    const event = (index: number) => ({
      id: `event_${index}`,
      revision: 1,
      actor: "system" as const,
      commandType: "bounded_test",
      summary: "Bounded test",
      changes: [],
      createdAt: "2026-07-15T00:00:00.000Z",
    });

    expect(
      ReturnWorkspaceSchema.safeParse({
        ...workspace,
        return: {
          ...workspace.return,
          income: {
            ...workspace.return.income,
            w2s: Array.from({ length: MAX_W2_ENTRIES + 1 }, (_, index) =>
              w2(index),
            ),
          },
        },
      }).success,
    ).toBe(false);
    expect(
      ReturnWorkspaceSchema.safeParse({
        ...workspace,
        return: {
          ...workspace.return,
          income: {
            ...workspace.return.income,
            interest: Array.from(
              { length: MAX_INTEREST_ENTRIES + 1 },
              (_, index) => interest(index),
            ),
          },
        },
      }).success,
    ).toBe(false);
    expect(
      ReturnWorkspaceSchema.safeParse({
        ...workspace,
        documents: Array.from(
          { length: MAX_DOCUMENTS + 1 },
          (_, index) => document(index),
        ),
      }).success,
    ).toBe(false);
    expect(
      ReturnWorkspaceSchema.safeParse({
        ...workspace,
        proposals: Array.from(
          { length: MAX_PROPOSALS + 1 },
          (_, index) => proposal(index),
        ),
      }).success,
    ).toBe(false);
    expect(
      ReturnWorkspaceSchema.safeParse({
        ...workspace,
        auditEvents: Array.from(
          { length: MAX_AUDIT_EVENTS + 1 },
          (_, index) => event(index),
        ),
      }).success,
    ).toBe(false);
  });

  it("caps field metadata and changes within each audit event", () => {
    const workspace = createEmptyReturnWorkspace(fixedDependencies);
    const fieldMeta = Object.fromEntries(
      Array.from({ length: MAX_FIELD_META_ENTRIES + 1 }, (_, index) => [
        `/field/${index}`,
        {
          origin: "manual",
          status: "confirmed",
          lastEventId: `event_${index}`,
          evidence: [],
        },
      ]),
    );
    expect(
      ReturnWorkspaceSchema.safeParse({
        ...workspace,
        return: { ...workspace.return, fieldMeta },
      }).success,
    ).toBe(false);

    const changes = Array.from(
      { length: MAX_AUDIT_CHANGES_PER_EVENT + 1 },
      (_, index) => ({
        path: `/field/${index}`,
        previousValue: null,
        nextValue: index,
      }),
    );
    expect(
      ReturnWorkspaceSchema.safeParse({
        ...workspace,
        auditEvents: [
          {
            id: "event_oversized",
            revision: 1,
            actor: "system",
            commandType: "bounded_test",
            summary: "Bounded test",
            changes,
            createdAt: "2026-07-15T00:00:00.000Z",
          },
        ],
      }).success,
    ).toBe(false);
  });
});

describe("empty return factory", () => {
  it("creates the complete 2025 alpha workspace shape", () => {
    const workspace = createEmptyReturnWorkspace(fixedDependencies);

    expect(workspace.schemaVersion).toBe(CURRENT_SCHEMA_VERSION);
    expect(workspace.return).toMatchObject({
      id: "return_fixed",
      schemaVersion: CURRENT_SCHEMA_VERSION,
      taxYear: 2025,
      revision: 0,
      status: "draft",
      household: { filingStatus: null, taxpayerName: "" },
      income: { w2s: [], interest: [] },
      deduction: { kind: "standard" },
      scope: {
        canBeClaimedAsDependent: null,
        taxpayerIs65OrOlderOrBlind: null,
        spouseIs65OrOlderOrBlind: null,
        hasUnsupportedTaxSituations: null,
      },
    });
    expect(workspace.documents).toEqual([]);
    expect(workspace.proposals).toEqual([]);
    expect(workspace.auditEvents).toEqual([]);
  });

  it("does not share mutable arrays between workspaces", () => {
    const first = createEmptyReturnWorkspace(fixedDependencies);
    const second = createEmptyReturnWorkspace(fixedDependencies);
    first.return.income.w2s.push({
      id: "w2_1",
      owner: "taxpayer",
      employerName: "Acme",
      box1WagesCents: 1,
      box2FederalIncomeTaxWithheldCents: 0,
    });

    expect(second.return.income.w2s).toEqual([]);
  });
});
