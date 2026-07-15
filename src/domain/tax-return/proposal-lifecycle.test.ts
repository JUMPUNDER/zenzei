import { describe, expect, it } from "vitest";

import {
  applyReturnCommand,
  ReturnCommandConflictError,
  StaleProposalError,
  StaleRevisionError,
  UnsafeAgentChangeError,
} from "./commands";
import { createEmptyReturnWorkspace } from "./factory";
import {
  ReturnWorkspaceSchema,
  type AgentProposal,
  type ReturnWorkspace,
} from "./model";

function dependencies() {
  let sequence = 0;
  return {
    now: () => "2026-07-15T01:02:03.000Z",
    idFactory: (kind: string) => `${kind}_${++sequence}`,
  };
}

function addDocument(
  workspace: ReturnWorkspace,
  deps: ReturnType<typeof dependencies>,
  id: string,
  kind: "w2" | "1099-int" = "w2",
): ReturnWorkspace {
  return applyReturnCommand(
    workspace,
    {
      type: "add_document",
      expectedRevision: workspace.return.revision,
      actor: "system",
      document: {
        id,
        fileName: kind === "w2" ? "w2.txt" : "interest.txt",
        mimeType: "text/plain",
        sizeBytes: 128,
        kind,
        status: "processed",
        taxYear: 2025,
        excerpt: "sanitized source excerpt",
      },
    },
    deps,
  );
}

function w2Proposal(
  id: string,
  sourceDocumentId: string,
  baseRevision: number,
  employerName = "Analytical Engines",
): AgentProposal {
  return {
    id,
    baseRevision,
    status: "pending",
    title: `Add ${employerName} W-2`,
    explanation: "The processed W-2 contains complete Box 1 and Box 2 values.",
    confidence: 0.94,
    sourceDocumentIds: [sourceDocumentId],
    changes: [
      {
        operation: "add_w2",
        path: "/income/w2s",
        previousValue: null,
        proposedValue: {
          owner: "taxpayer",
          employerName,
          box1WagesCents: 7_500_000,
          box2FederalIncomeTaxWithheldCents: 925_000,
        },
        evidence: "Employer Analytical Engines; Box 1 75,000.00; Box 2 9,250.00",
      },
    ],
    createdAt: "2026-07-15T01:02:03.000Z",
  };
}

function interestProposal(
  id: string,
  sourceDocumentId: string,
  baseRevision: number,
): AgentProposal {
  return {
    id,
    baseRevision,
    status: "pending",
    title: "Add taxable interest",
    explanation: "The processed 1099-INT contains complete Box 1 and Box 4 values.",
    confidence: 0.92,
    sourceDocumentIds: [sourceDocumentId],
    changes: [
      {
        operation: "add_interest",
        path: "/income/interest",
        previousValue: null,
        proposedValue: {
          owner: "taxpayer",
          payerName: "Calm Bank",
          sourceKind: "1099-int",
          box1TaxableInterestCents: 52_500,
          box4FederalIncomeTaxWithheldCents: 1_000,
        },
        evidence: "Payer Calm Bank; Box 1 525.00; Box 4 10.00",
      },
    ],
    createdAt: "2026-07-15T01:02:03.000Z",
  };
}

function addProposal(
  workspace: ReturnWorkspace,
  deps: ReturnType<typeof dependencies>,
  proposal: AgentProposal,
): ReturnWorkspace {
  return applyReturnCommand(
    workspace,
    {
      type: "add_proposal",
      expectedRevision: workspace.return.revision,
      actor: "agent",
      proposal,
    },
    deps,
  );
}

describe("document and proposal lifecycle commands", () => {
  it("audits document creation and valid processing transitions", () => {
    const deps = dependencies();
    let workspace = createEmptyReturnWorkspace(deps);
    workspace = applyReturnCommand(
      workspace,
      {
        type: "add_document",
        expectedRevision: 0,
        document: {
          id: "document_w2",
          fileName: "w2.pdf",
          mimeType: "application/pdf",
          sizeBytes: 1_024,
          kind: "unknown",
          status: "queued",
          excerpt: null,
        },
      },
      deps,
    );
    workspace = applyReturnCommand(
      workspace,
      {
        type: "update_document",
        expectedRevision: 1,
        id: "document_w2",
        changes: { status: "processing", kind: "w2" },
      },
      deps,
    );
    workspace = applyReturnCommand(
      workspace,
      {
        type: "update_document",
        expectedRevision: 2,
        id: "document_w2",
        changes: {
          status: "processed",
          taxYear: 2025,
          excerpt: "Box 1 75,000.00; Box 2 9,250.00",
        },
      },
      deps,
    );

    expect(workspace.documents[0]).toMatchObject({
      id: "document_w2",
      kind: "w2",
      status: "processed",
      taxYear: 2025,
    });
    expect(workspace.return.revision).toBe(3);
    expect(workspace.auditEvents.map(({ commandType }) => commandType)).toEqual([
      "add_document",
      "update_document",
      "update_document",
    ]);
    expect(workspace.auditEvents[2].changes).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          path: "/documents/document_w2/status",
          previousValue: "processing",
          nextValue: "processed",
        }),
        expect.objectContaining({
          path: "/documents/document_w2/taxYear",
          nextValue: 2025,
        }),
      ]),
    );

    const beforeInvalidTransition = workspace;
    expect(() =>
      applyReturnCommand(
        workspace,
        {
          type: "update_document",
          expectedRevision: 3,
          id: "document_w2",
          changes: { status: "error", errorMessage: "late failure" },
        },
        deps,
      ),
    ).toThrow(ReturnCommandConflictError);
    expect(workspace).toBe(beforeInvalidTransition);
    expect(workspace.return.revision).toBe(3);
  });

  it("accepts a proposal atomically with stable IDs, evidence metadata, and audit history", () => {
    const deps = dependencies();
    let workspace = addDocument(
      createEmptyReturnWorkspace(deps),
      deps,
      "document_w2",
    );
    workspace = addProposal(
      workspace,
      deps,
      w2Proposal("proposal_w2", "document_w2", workspace.return.revision),
    );

    const expectedRevision = workspace.return.revision;
    workspace = applyReturnCommand(
      workspace,
      {
        type: "accept_proposal",
        expectedRevision,
        id: "proposal_w2",
      },
      deps,
    );

    const acceptedW2 = workspace.return.income.w2s[0];
    expect(acceptedW2.id).toMatch(/^w2_/);
    expect(acceptedW2).toMatchObject({
      employerName: "Analytical Engines",
      box1WagesCents: 7_500_000,
    });
    expect(workspace.proposals[0]).toMatchObject({
      status: "accepted",
      resolutionReason: "accepted",
      resolvedAt: "2026-07-15T01:02:03.000Z",
    });
    const wagesPath = `/income/w2s/${acceptedW2.id}/box1WagesCents`;
    expect(workspace.return.fieldMeta[wagesPath]).toEqual(
      expect.objectContaining({
        origin: "agent",
        status: "confirmed",
        confidence: 0.94,
        evidence: [
          expect.objectContaining({
            documentId: "document_w2",
            excerpt:
              "Employer Analytical Engines; Box 1 75,000.00; Box 2 9,250.00",
          }),
        ],
      }),
    );
    expect(workspace.auditEvents.at(-1)).toMatchObject({
      actor: "manual",
      commandType: "accept_proposal",
      proposalId: "proposal_w2",
    });
    expect(workspace.auditEvents.at(-1)?.changes.map(({ path }) => path)).toEqual(
      expect.arrayContaining([
        `/income/w2s/${acceptedW2.id}`,
        "/proposals/proposal_w2/status",
        "/proposals/proposal_w2/resolvedAt",
        "/proposals/proposal_w2/resolutionReason",
      ]),
    );

    const acceptedSnapshot = workspace;
    const retried = applyReturnCommand(
      workspace,
      {
        type: "accept_proposal",
        expectedRevision,
        id: "proposal_w2",
      },
      deps,
    );
    expect(retried).toBe(acceptedSnapshot);
    expect(retried.return.income.w2s).toHaveLength(1);
    expect(retried.auditEvents).toHaveLength(3);
  });

  it("audits rejection and makes a repeated rejection an idempotent no-op", () => {
    const deps = dependencies();
    let workspace = addDocument(
      createEmptyReturnWorkspace(deps),
      deps,
      "document_w2",
    );
    workspace = addProposal(
      workspace,
      deps,
      w2Proposal("proposal_w2", "document_w2", workspace.return.revision),
    );
    const expectedRevision = workspace.return.revision;
    workspace = applyReturnCommand(
      workspace,
      {
        type: "reject_proposal",
        expectedRevision,
        id: "proposal_w2",
      },
      deps,
    );

    expect(workspace.return.income.w2s).toEqual([]);
    expect(workspace.proposals[0]).toMatchObject({
      status: "rejected",
      resolutionReason: "rejected",
    });
    expect(workspace.auditEvents.at(-1)).toMatchObject({
      commandType: "reject_proposal",
      proposalId: "proposal_w2",
    });

    const retried = applyReturnCommand(
      workspace,
      {
        type: "reject_proposal",
        expectedRevision,
        id: "proposal_w2",
      },
      deps,
    );
    expect(retried).toBe(workspace);
    expect(retried.auditEvents).toHaveLength(3);
  });

  it("keeps independent append proposals from the same base revision acceptable", () => {
    const deps = dependencies();
    let workspace = createEmptyReturnWorkspace(deps);
    workspace = addDocument(workspace, deps, "document_first");
    workspace = addDocument(workspace, deps, "document_second");
    const sharedBaseRevision = workspace.return.revision;
    const first = w2Proposal(
      "proposal_first",
      "document_first",
      sharedBaseRevision,
      "First Employer",
    );
    const second = w2Proposal(
      "proposal_second",
      "document_second",
      sharedBaseRevision,
      "Second Employer",
    );
    workspace = addProposal(workspace, deps, first);
    workspace = addProposal(workspace, deps, second);
    workspace = applyReturnCommand(
      workspace,
      {
        type: "accept_proposal",
        expectedRevision: workspace.return.revision,
        id: first.id,
      },
      deps,
    );

    expect(workspace.proposals.find(({ id }) => id === second.id)?.status).toBe(
      "pending",
    );
    workspace = applyReturnCommand(
      workspace,
      {
        type: "accept_proposal",
        expectedRevision: workspace.return.revision,
        id: second.id,
      },
      deps,
    );

    expect(workspace.return.income.w2s.map(({ employerName }) => employerName)).toEqual([
      "First Employer",
      "Second Employer",
    ]);
    expect(workspace.proposals.map(({ status }) => status)).toEqual([
      "accepted",
      "accepted",
    ]);
  });

  it("accepts allowlisted interest additions and exact set-field updates", () => {
    const deps = dependencies();
    let workspace = createEmptyReturnWorkspace(deps);
    workspace = addDocument(
      workspace,
      deps,
      "document_interest",
      "1099-int",
    );
    workspace = addProposal(
      workspace,
      deps,
      interestProposal(
        "proposal_interest",
        "document_interest",
        workspace.return.revision,
      ),
    );
    workspace = applyReturnCommand(
      workspace,
      {
        type: "accept_proposal",
        expectedRevision: workspace.return.revision,
        id: "proposal_interest",
      },
      deps,
    );
    expect(workspace.return.income.interest[0]).toMatchObject({
      payerName: "Calm Bank",
      box1TaxableInterestCents: 52_500,
      box4FederalIncomeTaxWithheldCents: 1_000,
    });

    const interestId = workspace.return.income.interest[0].id;
    const setProposal: AgentProposal = {
      id: "proposal_interest_update",
      baseRevision: workspace.return.revision,
      status: "pending",
      title: "Correct taxable interest",
      explanation: "A reviewed source line gives the corrected Box 1 amount.",
      confidence: 0.88,
      sourceDocumentIds: ["document_interest"],
      changes: [
        {
          operation: "set_field",
          targetId: interestId,
          path: `/income/interest/${interestId}/box1TaxableInterestCents`,
          previousValue: 52_500,
          proposedValue: 53_000,
          evidence: "Reviewed Box 1 530.00",
        },
      ],
      createdAt: "2026-07-15T01:02:03.000Z",
    };
    workspace = addProposal(workspace, deps, setProposal);
    workspace = applyReturnCommand(
      workspace,
      {
        type: "accept_proposal",
        expectedRevision: workspace.return.revision,
        id: setProposal.id,
      },
      deps,
    );

    const path = `/income/interest/${interestId}/box1TaxableInterestCents`;
    expect(workspace.return.income.interest[0].box1TaxableInterestCents).toBe(
      53_000,
    );
    expect(workspace.return.fieldMeta[path]).toMatchObject({
      origin: "agent",
      evidence: [
        expect.objectContaining({
          documentId: "document_interest",
          excerpt: "Reviewed Box 1 530.00",
        }),
      ],
    });
  });

  it("rejects stale command revisions, future proposal bases, and changed prior values", () => {
    const deps = dependencies();
    let workspace = addDocument(
      createEmptyReturnWorkspace(deps),
      deps,
      "document_w2",
    );
    const proposal = w2Proposal(
      "proposal_w2",
      "document_w2",
      workspace.return.revision,
    );
    workspace = addProposal(workspace, deps, proposal);

    expect(() =>
      applyReturnCommand(
        workspace,
        {
          type: "accept_proposal",
          expectedRevision: 99,
          id: proposal.id,
        },
        deps,
      ),
    ).toThrow(StaleRevisionError);
    expect(workspace.return.income.w2s).toEqual([]);

    const futureProposal = w2Proposal(
      "proposal_future",
      "document_w2",
      workspace.return.revision + 1,
    );
    expect(() => addProposal(workspace, deps, futureProposal)).toThrow(
      StaleProposalError,
    );

    let setWorkspace = applyReturnCommand(
      workspace,
      {
        type: "add_w2",
        expectedRevision: workspace.return.revision,
        w2: {
          id: "w2_existing",
          owner: "taxpayer",
          employerName: "Existing Employer",
          box1WagesCents: 100_000,
          box2FederalIncomeTaxWithheldCents: 10_000,
        },
      },
      deps,
    );
    const setProposal: AgentProposal = {
      id: "proposal_set",
      baseRevision: setWorkspace.return.revision,
      status: "pending",
      title: "Update wages",
      explanation: "The source document shows a revised Box 1 value.",
      confidence: 0.91,
      sourceDocumentIds: ["document_w2"],
      changes: [
        {
          operation: "set_field",
          targetId: "w2_existing",
          path: "/income/w2s/w2_existing/box1WagesCents",
          previousValue: 100_000,
          proposedValue: 110_000,
          evidence: "Box 1 1,100.00",
        },
      ],
      createdAt: "2026-07-15T01:02:03.000Z",
    };
    setWorkspace = addProposal(setWorkspace, deps, setProposal);

    const tamperedWorkspace = ReturnWorkspaceSchema.parse({
      ...setWorkspace,
      return: {
        ...setWorkspace.return,
        income: {
          ...setWorkspace.return.income,
          w2s: [
            {
              ...setWorkspace.return.income.w2s[0],
              box1WagesCents: 102_000,
            },
          ],
        },
      },
    });
    expect(() =>
      applyReturnCommand(
        tamperedWorkspace,
        {
          type: "accept_proposal",
          expectedRevision: tamperedWorkspace.return.revision,
          id: setProposal.id,
        },
        deps,
      ),
    ).toThrow(StaleProposalError);
    expect(tamperedWorkspace.return.income.w2s[0].box1WagesCents).toBe(102_000);

    setWorkspace = applyReturnCommand(
      setWorkspace,
      {
        type: "update_w2",
        expectedRevision: setWorkspace.return.revision,
        actor: "system",
        id: "w2_existing",
        changes: { box1WagesCents: 105_000 },
      },
      deps,
    );
    const beforeStaleAcceptance = setWorkspace;
    expect(() =>
      applyReturnCommand(
        setWorkspace,
        {
          type: "accept_proposal",
          expectedRevision: setWorkspace.return.revision,
          id: setProposal.id,
        },
        deps,
      ),
    ).toThrow(StaleProposalError);
    expect(setWorkspace).toBe(beforeStaleAcceptance);
    expect(setWorkspace.return.income.w2s[0].box1WagesCents).toBe(105_000);
  });

  it("rejects path injection and rolls back a partially invalid proposal", () => {
    const deps = dependencies();
    const workspace = addDocument(
      createEmptyReturnWorkspace(deps),
      deps,
      "document_w2",
    );
    const unsafeProposal = ReturnWorkspaceSchema.parse({
      ...workspace,
      proposals: [
        {
          ...w2Proposal(
            "proposal_unsafe",
            "document_w2",
            workspace.return.revision,
          ),
          changes: [
            ...w2Proposal(
              "proposal_unused",
              "document_w2",
              workspace.return.revision,
            ).changes,
            {
              operation: "set_field",
              targetId: "w2_existing",
              path: "/income/w2s/w2_existing/__proto__",
              previousValue: 1,
              proposedValue: 2,
              evidence: "malicious field",
            },
          ],
        },
      ],
    });
    const before = JSON.stringify(unsafeProposal);

    expect(() =>
      applyReturnCommand(
        unsafeProposal,
        {
          type: "accept_proposal",
          expectedRevision: unsafeProposal.return.revision,
          id: "proposal_unsafe",
        },
        deps,
      ),
    ).toThrow(UnsafeAgentChangeError);
    expect(JSON.stringify(unsafeProposal)).toBe(before);
    expect(unsafeProposal.return.income.w2s).toEqual([]);
    expect(unsafeProposal.auditEvents).toHaveLength(1);
  });
});
