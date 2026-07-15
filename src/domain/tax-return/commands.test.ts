import { describe, expect, it } from "vitest";

import {
  applyReturnCommand,
  ReturnCommandConflictError,
  ReturnNotReadyError,
  StaleRevisionError,
} from "./commands";
import { createEmptyReturnWorkspace } from "./factory";
import {
  REQUIRED_REVIEW_SECTIONS,
  ReturnWorkspaceSchema,
  type ReturnWorkspace,
} from "./model";
import {
  selectFederalTaxInput,
  selectHasRequiredReviewConfirmations,
  selectReturnBlockers,
  selectTotalFederalWithholdingCents,
} from "./selectors";

function dependencies() {
  let sequence = 0;
  return {
    now: () => "2026-07-15T01:02:03.000Z",
    idFactory: (kind: string) => `${kind}_${++sequence}`,
  };
}

function populateBasics(
  workspace: ReturnWorkspace,
  deps: ReturnType<typeof dependencies>,
): ReturnWorkspace {
  let next = applyReturnCommand(
    workspace,
    {
      type: "set_filing_status",
      expectedRevision: workspace.return.revision,
      filingStatus: "single",
    },
    deps,
  );
  next = applyReturnCommand(
    next,
    {
      type: "set_basic_information",
      expectedRevision: next.return.revision,
      taxpayerName: "  Ada Lovelace  ",
    },
    deps,
  );
  return applyReturnCommand(
    next,
    {
      type: "set_scope_answers",
      expectedRevision: next.return.revision,
      answers: {
        canBeClaimedAsDependent: false,
        taxpayerIs65OrOlderOrBlind: false,
        spouseIs65OrOlderOrBlind: null,
        hasUnsupportedTaxSituations: false,
      },
    },
    deps,
  );
}

function confirmRequiredReviewSections(
  workspace: ReturnWorkspace,
  deps: ReturnType<typeof dependencies>,
): ReturnWorkspace {
  let next = workspace;
  for (const section of REQUIRED_REVIEW_SECTIONS) {
    next = applyReturnCommand(
      next,
      {
        type: "set_review_section",
        expectedRevision: next.return.revision,
        section,
        confirmed: true,
      },
      deps,
    );
  }
  return next;
}

describe("return commands", () => {
  it("applies filing, basic information, and scope command families", () => {
    const deps = dependencies();
    const initial = createEmptyReturnWorkspace(deps);
    const result = populateBasics(initial, deps);

    expect(result.return.revision).toBe(3);
    expect(result.return.household).toEqual({
      filingStatus: "single",
      taxpayerName: "Ada Lovelace",
    });
    expect(result.return.scope.hasUnsupportedTaxSituations).toBe(false);
    expect(result.auditEvents.map((event) => event.commandType)).toEqual([
      "set_filing_status",
      "set_basic_information",
      "set_scope_answers",
    ]);
    expect(initial.return.revision).toBe(0);
  });

  it("adds, updates, and removes W-2 entries with stable metadata paths", () => {
    const deps = dependencies();
    let workspace = createEmptyReturnWorkspace(deps);
    workspace = applyReturnCommand(
      workspace,
      {
        type: "add_w2",
        expectedRevision: 0,
        w2: {
          id: "w2_acme",
          owner: "taxpayer",
          employerName: "Acme",
          box1WagesCents: 5_000_000,
          box2FederalIncomeTaxWithheldCents: 500_000,
        },
      },
      deps,
    );
    expect(workspace.return.fieldMeta["/income/w2s/w2_acme/box1WagesCents"]).toMatchObject({
      origin: "manual",
      status: "confirmed",
    });

    workspace = applyReturnCommand(
      workspace,
      {
        type: "update_w2",
        expectedRevision: 1,
        id: "w2_acme",
        changes: { box1WagesCents: 5_100_000, employerName: "Acme Inc." },
      },
      deps,
    );
    expect(workspace.return.income.w2s[0]).toMatchObject({
      employerName: "Acme Inc.",
      box1WagesCents: 5_100_000,
    });

    workspace = applyReturnCommand(
      workspace,
      { type: "remove_w2", expectedRevision: 2, id: "w2_acme" },
      deps,
    );
    expect(workspace.return.income.w2s).toEqual([]);
    expect(
      Object.keys(workspace.return.fieldMeta).some((path) =>
        path.includes("w2_acme"),
      ),
    ).toBe(false);
    expect(workspace.return.revision).toBe(3);
  });

  it("adds, updates, and removes taxable-interest entries", () => {
    const deps = dependencies();
    let workspace = createEmptyReturnWorkspace(deps);
    workspace = applyReturnCommand(
      workspace,
      {
        type: "add_interest",
        expectedRevision: 0,
        interest: {
          id: "interest_bank",
          owner: "taxpayer",
          payerName: "Calm Bank",
          sourceKind: "1099-int",
          box1TaxableInterestCents: 12_345,
          box4FederalIncomeTaxWithheldCents: 100,
        },
      },
      deps,
    );
    workspace = applyReturnCommand(
      workspace,
      {
        type: "update_interest",
        expectedRevision: 1,
        id: "interest_bank",
        changes: { sourceKind: "interest-statement", box1TaxableInterestCents: 13_000 },
      },
      deps,
    );
    expect(workspace.return.income.interest[0].sourceKind).toBe(
      "interest-statement",
    );
    expect(selectTotalFederalWithholdingCents(workspace)).toBe(100);

    workspace = applyReturnCommand(
      workspace,
      { type: "remove_interest", expectedRevision: 2, id: "interest_bank" },
      deps,
    );
    expect(workspace.return.income.interest).toEqual([]);
  });

  it("handles review and status commands after readiness validation", () => {
    const deps = dependencies();
    let workspace = populateBasics(createEmptyReturnWorkspace(deps), deps);
    workspace = confirmRequiredReviewSections(workspace, deps);
    expect(selectHasRequiredReviewConfirmations(workspace)).toBe(true);
    workspace = applyReturnCommand(
      workspace,
      {
        type: "mark_reviewed",
        expectedRevision: workspace.return.revision,
      },
      deps,
    );
    workspace = applyReturnCommand(
      workspace,
      {
        type: "set_status",
        expectedRevision: workspace.return.revision,
        status: "ready_for_review",
      },
      deps,
    );
    workspace = applyReturnCommand(
      workspace,
      {
        type: "set_status",
        expectedRevision: workspace.return.revision,
        status: "complete",
      },
      deps,
    );

    expect(workspace.return.status).toBe("complete");
    expect(workspace.return.review.confirmedSections).toEqual([
      "basics",
      "income",
      "scope",
    ]);
    expect(workspace.return.review.lastReviewedAt).not.toBeNull();
    expect(workspace.return.revision).toBe(9);
  });

  it("requires all review confirmations before review or a non-draft status", () => {
    const deps = dependencies();
    const workspace = populateBasics(createEmptyReturnWorkspace(deps), deps);

    expect(() =>
      applyReturnCommand(
        workspace,
        {
          type: "mark_reviewed",
          expectedRevision: workspace.return.revision,
        },
        deps,
      ),
    ).toThrow(ReturnCommandConflictError);
    expect(() =>
      applyReturnCommand(
        workspace,
        {
          type: "set_status",
          expectedRevision: workspace.return.revision,
          status: "ready_for_review",
        },
        deps,
      ),
    ).toThrow(ReturnCommandConflictError);
    expect(selectHasRequiredReviewConfirmations(workspace)).toBe(false);
    expect(() =>
      applyReturnCommand(
        workspace,
        {
          type: "set_review_section",
          expectedRevision: workspace.return.revision,
          section: "other",
          confirmed: true,
        } as never,
        deps,
      ),
    ).toThrow();
  });

  it("blocks a recognized document from another tax year", () => {
    const deps = dependencies();
    const workspace = applyReturnCommand(
      createEmptyReturnWorkspace(deps),
      {
        type: "add_document",
        expectedRevision: 0,
        document: {
          id: "document_2024",
          fileName: "w2-2024.txt",
          mimeType: "text/plain",
          sizeBytes: 128,
          kind: "w2",
          status: "needs_review",
          excerpt: "Tax year 2024",
          taxYear: 2024,
        },
      },
      deps,
    );

    expect(selectReturnBlockers(workspace)).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: "document_wrong_tax_year",
          kind: "unsupported",
          path: "/documents/document_2024/taxYear",
        }),
      ]),
    );
  });

  it("blocks unresolved documents and preserves an explicit resolution", () => {
    const deps = dependencies();
    let workspace = populateBasics(createEmptyReturnWorkspace(deps), deps);
    workspace = applyReturnCommand(
      workspace,
      {
        type: "add_document",
        expectedRevision: workspace.return.revision,
        document: {
          id: "document_unclear",
          fileName: "unclear.pdf",
          mimeType: "application/pdf",
          sizeBytes: 512,
          kind: "unknown",
          status: "needs_review",
          excerpt: null,
          taxYear: null,
          contentHash: "a".repeat(64),
        },
      },
      deps,
    );
    workspace = confirmRequiredReviewSections(workspace, deps);

    expect(selectReturnBlockers(workspace)).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: "document_unresolved",
          section: "documents",
          path: "/documents/document_unclear",
        }),
      ]),
    );
    expect(() =>
      applyReturnCommand(
        workspace,
        {
          type: "mark_reviewed",
          expectedRevision: workspace.return.revision,
        },
        deps,
      ),
    ).toThrow(ReturnNotReadyError);

    workspace = applyReturnCommand(
      workspace,
      {
        type: "resolve_document",
        expectedRevision: workspace.return.revision,
        id: "document_unclear",
        disposition: "entered_manually",
      },
      deps,
    );

    expect(workspace.documents[0].resolution).toEqual({
      disposition: "entered_manually",
      resolvedAt: "2026-07-15T01:02:03.000Z",
    });
    expect(
      selectReturnBlockers(workspace).some(
        (blocker) => blocker.code === "document_unresolved",
      ),
    ).toBe(false);
    expect(workspace.return.review.confirmedSections).toEqual([
      "basics",
      "scope",
    ]);
    expect(workspace.auditEvents.at(-1)).toMatchObject({
      commandType: "resolve_document",
      changes: expect.arrayContaining([
        expect.objectContaining({
          path: "/documents/document_unclear/resolution",
        }),
      ]),
    });

    workspace = applyReturnCommand(
      workspace,
      {
        type: "set_review_section",
        expectedRevision: workspace.return.revision,
        section: "income",
        confirmed: true,
      },
      deps,
    );
    workspace = applyReturnCommand(
      workspace,
      {
        type: "mark_reviewed",
        expectedRevision: workspace.return.revision,
      },
      deps,
    );
    expect(workspace.return.review.lastReviewedAt).not.toBeNull();
  });

  it("restricts document resolution and clears it when processing restarts", () => {
    const deps = dependencies();
    let workspace = applyReturnCommand(
      createEmptyReturnWorkspace(deps),
      {
        type: "add_document",
        expectedRevision: 0,
        document: {
          id: "document_retry",
          fileName: "retry.pdf",
          mimeType: "application/pdf",
          sizeBytes: 256,
          kind: "unknown",
          status: "needs_review",
          excerpt: null,
        },
      },
      deps,
    );
    workspace = applyReturnCommand(
      workspace,
      {
        type: "resolve_document",
        expectedRevision: workspace.return.revision,
        id: "document_retry",
        disposition: "not_tax_document",
      },
      deps,
    );
    workspace = applyReturnCommand(
      workspace,
      {
        type: "update_document",
        expectedRevision: workspace.return.revision,
        id: "document_retry",
        changes: { status: "processing" },
      },
      deps,
    );
    expect(workspace.documents[0].resolution).toBeUndefined();
    expect(
      selectReturnBlockers(workspace).some(
        (blocker) => blocker.code === "document_unresolved",
      ),
    ).toBe(true);

    expect(() =>
      applyReturnCommand(
        workspace,
        {
          type: "resolve_document",
          expectedRevision: workspace.return.revision,
          id: "document_retry",
          disposition: "replaced",
        },
        deps,
      ),
    ).toThrow(ReturnCommandConflictError);
  });

  it("rejects a duplicate document content hash", () => {
    const deps = dependencies();
    const contentHash = "b".repeat(64);
    const workspace = applyReturnCommand(
      createEmptyReturnWorkspace(deps),
      {
        type: "add_document",
        expectedRevision: 0,
        document: {
          id: "document_first",
          fileName: "first.pdf",
          mimeType: "application/pdf",
          sizeBytes: 128,
          kind: "w2",
          status: "processed",
          taxYear: 2025,
          excerpt: "Box 1",
          contentHash,
        },
      },
      deps,
    );

    expect(() =>
      applyReturnCommand(
        workspace,
        {
          type: "add_document",
          expectedRevision: workspace.return.revision,
          document: {
            id: "document_second",
            fileName: "renamed.pdf",
            mimeType: "application/pdf",
            sizeBytes: 128,
            kind: "w2",
            status: "processed",
            taxYear: 2025,
            excerpt: "Box 1",
            contentHash,
          },
        },
        deps,
      ),
    ).toThrow(ReturnCommandConflictError);
  });

  it("blocks review while an agent proposal is pending", () => {
    const deps = dependencies();
    let workspace = populateBasics(createEmptyReturnWorkspace(deps), deps);
    workspace = applyReturnCommand(
      workspace,
      {
        type: "add_document",
        expectedRevision: workspace.return.revision,
        document: {
          id: "document_w2",
          fileName: "w2.pdf",
          mimeType: "application/pdf",
          sizeBytes: 512,
          kind: "w2",
          status: "processed",
          taxYear: 2025,
          excerpt: "Box 1 100.00; Box 2 10.00",
        },
      },
      deps,
    );
    workspace = applyReturnCommand(
      workspace,
      {
        type: "add_proposal",
        expectedRevision: workspace.return.revision,
        actor: "agent",
        proposal: {
          id: "proposal_w2",
          baseRevision: workspace.return.revision,
          status: "pending",
          title: "Add W-2",
          explanation: "The processed document has complete wage values.",
          confidence: 0.9,
          sourceDocumentIds: ["document_w2"],
          changes: [
            {
              operation: "add_w2",
              path: "/income/w2s",
              previousValue: null,
              proposedValue: {
                owner: "taxpayer",
                employerName: "Acme",
                box1WagesCents: 10_000,
                box2FederalIncomeTaxWithheldCents: 1_000,
              },
              evidence: "Box 1 100.00; Box 2 10.00",
            },
          ],
          createdAt: "2026-07-15T01:02:03.000Z",
        },
      },
      deps,
    );
    workspace = confirmRequiredReviewSections(workspace, deps);

    expect(() =>
      applyReturnCommand(
        workspace,
        {
          type: "mark_reviewed",
          expectedRevision: workspace.return.revision,
        },
        deps,
      ),
    ).toThrow(ReturnCommandConflictError);
    expect(() =>
      applyReturnCommand(
        workspace,
        {
          type: "set_status",
          expectedRevision: workspace.return.revision,
          status: "ready_for_review",
        },
        deps,
      ),
    ).toThrow(ReturnCommandConflictError);
  });

  it("blocks high-income situations that may require unsupported taxes", () => {
    const deps = dependencies();
    let workspace = populateBasics(createEmptyReturnWorkspace(deps), deps);
    workspace = applyReturnCommand(
      workspace,
      {
        type: "add_w2",
        expectedRevision: workspace.return.revision,
        w2: {
          id: "w2_high_income",
          owner: "taxpayer",
          employerName: "Acme",
          box1WagesCents: 20_000_001,
          box2FederalIncomeTaxWithheldCents: 0,
        },
      },
      deps,
    );
    workspace = applyReturnCommand(
      workspace,
      {
        type: "add_interest",
        expectedRevision: workspace.return.revision,
        interest: {
          id: "interest_high_income",
          owner: "taxpayer",
          payerName: "Calm Bank",
          sourceKind: "1099-int",
          box1TaxableInterestCents: 1,
          box4FederalIncomeTaxWithheldCents: 0,
        },
      },
      deps,
    );

    const blockerCodes = selectReturnBlockers(workspace).map(
      (blocker) => blocker.code,
    );
    expect(blockerCodes).toContain("additional_medicare_tax_not_supported");
    expect(blockerCodes).toContain(
      "net_investment_income_tax_not_supported",
    );
  });

  it("rejects stale expected revisions before mutating", () => {
    const deps = dependencies();
    const workspace = createEmptyReturnWorkspace(deps);
    expect(() =>
      applyReturnCommand(
        workspace,
        {
          type: "set_filing_status",
          expectedRevision: 4,
          filingStatus: "single",
        },
        deps,
      ),
    ).toThrow(StaleRevisionError);
    expect(workspace.auditEvents).toHaveLength(0);
  });

  it("records exactly one revision and audit event for each command", () => {
    const deps = dependencies();
    const initial = createEmptyReturnWorkspace(deps);
    const next = applyReturnCommand(
      initial,
      {
        type: "set_filing_status",
        expectedRevision: 0,
        filingStatus: "single",
      },
      deps,
    );

    expect(next.return.revision).toBe(1);
    expect(next.auditEvents).toHaveLength(1);
    expect(next.auditEvents[0]).toMatchObject({
      revision: 1,
      actor: "manual",
      commandType: "set_filing_status",
    });
    expect(next.auditEvents[0].changes[0]).toMatchObject({
      path: "/household/filingStatus",
      previousValue: null,
      nextValue: "single",
    });
  });

  it("treats a repeated value as an idempotent no-op", () => {
    const deps = dependencies();
    let workspace = createEmptyReturnWorkspace(deps);
    workspace = applyReturnCommand(
      workspace,
      {
        type: "set_filing_status",
        expectedRevision: 0,
        filingStatus: "single",
      },
      deps,
    );
    const unchanged = applyReturnCommand(
      workspace,
      {
        type: "set_filing_status",
        expectedRevision: 1,
        filingStatus: "single",
      },
      deps,
    );

    expect(unchanged).toBe(workspace);
    expect(unchanged.return.revision).toBe(1);
    expect(unchanged.auditEvents).toHaveLength(1);
  });

  it("supersedes overlapping pending suggestions on a manual edit", () => {
    const deps = dependencies();
    let workspace = applyReturnCommand(
      createEmptyReturnWorkspace(deps),
      {
        type: "add_w2",
        expectedRevision: 0,
        w2: {
          id: "w2_acme",
          owner: "taxpayer",
          employerName: "Acme",
          box1WagesCents: 100_000,
          box2FederalIncomeTaxWithheldCents: 10_000,
        },
      },
      deps,
    );
    workspace = ReturnWorkspaceSchema.parse({
      ...workspace,
      proposals: [
        {
          id: "proposal_1",
          baseRevision: 1,
          status: "pending",
          title: "Update W-2 wages",
          explanation: "The document has a clearer value.",
          confidence: 0.9,
          sourceDocumentIds: ["document_1"],
          changes: [
            {
              operation: "set_field",
              targetId: "w2_acme",
              path: "income.w2s.w2_acme.box1WagesCents",
              previousValue: 100_000,
              proposedValue: 110_000,
              evidence: "Box 1 1,100.00",
            },
          ],
          createdAt: "2026-07-15T01:02:03.000Z",
        },
      ],
    });

    workspace = applyReturnCommand(
      workspace,
      {
        type: "update_w2",
        expectedRevision: 1,
        id: "w2_acme",
        changes: { box1WagesCents: 105_000 },
      },
      deps,
    );

    expect(workspace.proposals[0]).toMatchObject({
      status: "superseded",
      resolutionReason: "superseded_by_manual_edit",
    });
    expect(
      workspace.return.fieldMeta["/income/w2s/w2_acme/box1WagesCents"],
    ).toMatchObject({ origin: "manual", status: "confirmed" });
  });

  it("invalidates completed review state when a source value changes", () => {
    const deps = dependencies();
    let workspace = populateBasics(createEmptyReturnWorkspace(deps), deps);
    workspace = confirmRequiredReviewSections(workspace, deps);
    workspace = applyReturnCommand(
      workspace,
      {
        type: "mark_reviewed",
        expectedRevision: workspace.return.revision,
      },
      deps,
    );
    workspace = applyReturnCommand(
      workspace,
      {
        type: "set_status",
        expectedRevision: workspace.return.revision,
        status: "complete",
      },
      deps,
    );
    workspace = applyReturnCommand(
      workspace,
      {
        type: "set_basic_information",
        expectedRevision: workspace.return.revision,
        taxpayerName: "Grace Hopper",
      },
      deps,
    );

    expect(workspace.return.status).toBe("draft");
    expect(workspace.return.review.lastReviewedAt).toBeNull();
  });

  it("invalidates completed review state when document or proposal context changes", () => {
    const deps = dependencies();
    let workspace = populateBasics(createEmptyReturnWorkspace(deps), deps);
    workspace = confirmRequiredReviewSections(workspace, deps);
    workspace = applyReturnCommand(
      workspace,
      {
        type: "mark_reviewed",
        expectedRevision: workspace.return.revision,
      },
      deps,
    );
    workspace = applyReturnCommand(
      workspace,
      {
        type: "set_status",
        expectedRevision: workspace.return.revision,
        status: "complete",
      },
      deps,
    );

    workspace = applyReturnCommand(
      workspace,
      {
        type: "add_document",
        expectedRevision: workspace.return.revision,
        document: {
          id: "document_review_context",
          fileName: "w2.pdf",
          mimeType: "application/pdf",
          sizeBytes: 256,
          kind: "w2",
          status: "processed",
          taxYear: 2025,
          excerpt: "Box 1 100.00; Box 2 10.00",
        },
      },
      deps,
    );
    expect(workspace.return.status).toBe("draft");
    expect(workspace.return.review.lastReviewedAt).toBeNull();
    expect(workspace.return.review.confirmedSections).not.toContain("income");

    workspace = applyReturnCommand(
      workspace,
      {
        type: "set_review_section",
        expectedRevision: workspace.return.revision,
        section: "income",
        confirmed: true,
      },
      deps,
    );
    workspace = applyReturnCommand(
      workspace,
      {
        type: "mark_reviewed",
        expectedRevision: workspace.return.revision,
      },
      deps,
    );
    workspace = applyReturnCommand(
      workspace,
      {
        type: "set_status",
        expectedRevision: workspace.return.revision,
        status: "complete",
      },
      deps,
    );
    workspace = applyReturnCommand(
      workspace,
      {
        type: "add_proposal",
        expectedRevision: workspace.return.revision,
        actor: "agent",
        proposal: {
          id: "proposal_review_context",
          baseRevision: workspace.return.revision,
          status: "pending",
          title: "Add W-2",
          explanation: "The processed document has complete wage values.",
          confidence: 0.9,
          sourceDocumentIds: ["document_review_context"],
          changes: [
            {
              operation: "add_w2",
              path: "/income/w2s",
              previousValue: null,
              proposedValue: {
                owner: "taxpayer",
                employerName: "Acme",
                box1WagesCents: 10_000,
                box2FederalIncomeTaxWithheldCents: 1_000,
              },
              evidence: "Box 1 100.00; Box 2 10.00",
            },
          ],
          createdAt: "2026-07-15T01:02:03.000Z",
        },
      },
      deps,
    );

    expect(workspace.return.status).toBe("draft");
    expect(workspace.return.review.lastReviewedAt).toBeNull();
    expect(workspace.return.review.confirmedSections).not.toContain("income");
  });

  it("reopening a review section invalidates reviewed and complete state", () => {
    const deps = dependencies();
    let workspace = populateBasics(createEmptyReturnWorkspace(deps), deps);
    workspace = confirmRequiredReviewSections(workspace, deps);
    workspace = applyReturnCommand(
      workspace,
      {
        type: "mark_reviewed",
        expectedRevision: workspace.return.revision,
      },
      deps,
    );
    workspace = applyReturnCommand(
      workspace,
      {
        type: "set_status",
        expectedRevision: workspace.return.revision,
        status: "complete",
      },
      deps,
    );
    workspace = applyReturnCommand(
      workspace,
      {
        type: "set_review_section",
        expectedRevision: workspace.return.revision,
        section: "income",
        confirmed: false,
      },
      deps,
    );

    expect(workspace.return.review.confirmedSections).toEqual([
      "basics",
      "scope",
    ]);
    expect(workspace.return.review.lastReviewedAt).toBeNull();
    expect(workspace.return.status).toBe("draft");
  });

  it("blocks unsupported or incomplete returns from review", () => {
    const deps = dependencies();
    const workspace = createEmptyReturnWorkspace(deps);
    expect(selectReturnBlockers(workspace).length).toBeGreaterThan(0);
    expect(() =>
      applyReturnCommand(
        workspace,
        {
          type: "set_status",
          expectedRevision: 0,
          status: "ready_for_review",
        },
        deps,
      ),
    ).toThrow(ReturnNotReadyError);
  });

  it("does not silently discard spouse income when switching to Single", () => {
    const deps = dependencies();
    let workspace = createEmptyReturnWorkspace(deps);
    workspace = applyReturnCommand(
      workspace,
      {
        type: "add_w2",
        expectedRevision: 0,
        w2: {
          id: "w2_spouse",
          owner: "spouse",
          employerName: "Acme",
          box1WagesCents: 1,
          box2FederalIncomeTaxWithheldCents: 0,
        },
      },
      deps,
    );
    expect(() =>
      applyReturnCommand(
        workspace,
        {
          type: "set_filing_status",
          expectedRevision: 1,
          filingStatus: "single",
        },
        deps,
      ),
    ).toThrow(ReturnCommandConflictError);
  });

  it("projects raw source cents into the tax engine input shape", () => {
    const deps = dependencies();
    let workspace = populateBasics(createEmptyReturnWorkspace(deps), deps);
    workspace = applyReturnCommand(
      workspace,
      {
        type: "add_w2",
        expectedRevision: 3,
        w2: {
          id: "w2_1",
          owner: "taxpayer",
          employerName: "Acme",
          box1WagesCents: 1_234_567,
          box2FederalIncomeTaxWithheldCents: 123_456,
        },
      },
      deps,
    );

    expect(selectFederalTaxInput(workspace)).toEqual({
      filingStatus: "single",
      w2s: [
        {
          box1WagesCents: 1_234_567,
          box2FederalIncomeTaxWithheldCents: 123_456,
        },
      ],
      interest: [],
    });
  });
});
