import { describe, expect, it } from "vitest";

import type {
  ExtractedValue,
  ProcessedDocument,
} from "../documents/types";
import { createEmptyReturnWorkspace } from "../tax-return/factory";
import {
  ReturnWorkspaceSchema,
  type ReturnWorkspace,
} from "../tax-return/model";
import { RuleBasedTaxAgent } from "./rule-based-agent";

const FIXED_TIME = "2026-07-15T06:00:00.000Z";
const FIXED_CONTENT_HASH = "0".repeat(64);
const fixedDependencies = {
  now: () => FIXED_TIME,
  idFactory: (kind: string) => `${kind}_fixed`,
};

function extracted<T>(
  value: T,
  text: string,
  confidence = 0.95,
): ExtractedValue<T> {
  return { value, confidence, evidence: { text, page: 1 } };
}

function workspaceWithStatus(
  filingStatus: "single" | "married_filing_jointly" | null,
  overrides: Partial<ReturnWorkspace["return"]> = {},
): ReturnWorkspace {
  const workspace = createEmptyReturnWorkspace(fixedDependencies);
  return ReturnWorkspaceSchema.parse({
    ...workspace,
    return: {
      ...workspace.return,
      revision: 7,
      household: {
        filingStatus,
        taxpayerName: "Ada Lovelace",
        ...(filingStatus === "married_filing_jointly"
          ? { spouseName: "Grace Hopper" }
          : {}),
      },
      ...overrides,
    },
  });
}

function w2Document(id = "document_w2"): ProcessedDocument {
  const taxYear = extracted(2025, "Form W-2 Wage and Tax Statement 2025", 0.98);
  const employerName = extracted("Acme Research", "Employer name Acme Research", 0.93);
  const employeeName = extracted("Ada Lovelace", "Employee name Ada Lovelace", 0.92);
  const wages = extracted(8_000_000, "Box 1 wages 80,000.00", 0.91);
  const withholding = extracted(
    1_100_000,
    "Box 2 federal income tax withheld 11,000.00",
    0.9,
  );

  return {
    metadata: {
      id,
      fileName: "w2.txt",
      mimeType: "text/plain",
      sizeBytes: 240,
      kind: "w2",
      status: "processed",
      taxYear: 2025,
      contentHash: FIXED_CONTENT_HASH,
      excerpt: "W-2",
      uploadedAt: FIXED_TIME,
    },
    extraction: {
      kind: "w2",
      status: "extracted",
      confidence: 0.89,
      candidate: {
        kind: "w2",
        isEstimate: false,
        maySuggestCanonicalEntry: true,
        confidence: 0.88,
        taxYear,
        employerName,
        employeeName,
        box1WagesCents: wages,
        box2FederalIncomeTaxWithheldCents: withholding,
      },
      warnings: [],
      evidence: [
        taxYear.evidence,
        employerName.evidence,
        employeeName.evidence,
        wages.evidence,
        withholding.evidence,
      ],
      textTruncated: false,
    },
  };
}

function interestDocument(id = "document_interest"): ProcessedDocument {
  const taxYear = extracted(2025, "Form 1099-INT Interest Income 2025", 0.98);
  const payerName = extracted("Calm Bank", "Payer name Calm Bank", 0.94);
  const recipientName = extracted("Grace Hopper", "Recipient name Grace Hopper", 0.93);
  const interest = extracted(52_500, "Box 1 interest income 525.00", 0.92);
  const withholding = extracted(
    1_000,
    "Box 4 federal income tax withheld 10.00",
    0.91,
  );

  return {
    metadata: {
      id,
      fileName: "1099-int.txt",
      mimeType: "text/plain",
      sizeBytes: 180,
      kind: "1099-int",
      status: "processed",
      taxYear: 2025,
      contentHash: FIXED_CONTENT_HASH,
      excerpt: "1099-INT",
      uploadedAt: FIXED_TIME,
    },
    extraction: {
      kind: "1099-int",
      status: "extracted",
      confidence: 0.9,
      candidate: {
        kind: "1099-int",
        isEstimate: false,
        maySuggestCanonicalEntry: true,
        confidence: 0.89,
        taxYear,
        payerName,
        recipientName,
        box1TaxableInterestCents: interest,
        box4FederalIncomeTaxWithheldCents: withholding,
      },
      warnings: [],
      evidence: [
        taxYear.evidence,
        payerName.evidence,
        recipientName.evidence,
        interest.evidence,
        withholding.evidence,
      ],
      textTruncated: false,
    },
  };
}

describe("RuleBasedTaxAgent", () => {
  it("creates a deterministic W-2 proposal with exact evidence for a Single return", async () => {
    const workspace = workspaceWithStatus("single");
    const snapshot = structuredClone(workspace);
    const document = w2Document();
    const analysis = await new RuleBasedTaxAgent(fixedDependencies).analyze({
      workspace,
      documents: [document],
      documentOwners: { document_w2: "spouse" },
    });

    expect(analysis.provider).toEqual({
      id: "zenzei.rules.2025-alpha",
      name: "Zenzei deterministic rules",
      kind: "deterministic_rules",
    });
    expect(analysis.generatedAt).toBe(FIXED_TIME);
    expect(analysis.baseRevision).toBe(7);
    expect(analysis.proposals).toHaveLength(1);
    expect(analysis.proposals[0]).toMatchObject({
      id: "proposal_fixed",
      baseRevision: 7,
      status: "pending",
      confidence: 0.88,
      sourceDocumentIds: ["document_w2"],
      createdAt: FIXED_TIME,
    });
    expect(analysis.proposals[0].changes).toEqual([
      {
        operation: "add_w2",
        path: "/income/w2s",
        previousValue: null,
        proposedValue: {
          owner: "taxpayer",
          employerName: "Acme Research",
          box1WagesCents: 8_000_000,
          box2FederalIncomeTaxWithheldCents: 1_100_000,
        },
        evidence: [
          "Form W-2 Wage and Tax Statement 2025",
          "Employer name Acme Research",
          "Employee name Ada Lovelace",
          "Box 1 wages 80,000.00",
          "Box 2 federal income tax withheld 11,000.00",
        ].join("\n"),
      },
    ]);
    expect(workspace).toEqual(snapshot);
  });

  it("uses an explicit owner before filing status is chosen", async () => {
    const workspace = workspaceWithStatus(null);
    const analysis = await new RuleBasedTaxAgent(fixedDependencies).analyze({
      workspace,
      documents: [w2Document()],
      documentOwners: { document_w2: "taxpayer" },
    });

    expect(analysis.proposals[0].changes[0]).toMatchObject({
      proposedValue: { owner: "taxpayer" },
    });
  });

  it("always assigns Single-return documents to the taxpayer", async () => {
    const workspace = workspaceWithStatus("single");
    const analysis = await new RuleBasedTaxAgent(fixedDependencies).analyze({
      workspace,
      documents: [w2Document()],
      documentOwners: { document_w2: "spouse" },
    });

    expect(analysis.proposals[0].changes[0]).toMatchObject({
      proposedValue: { owner: "taxpayer" },
    });
  });

  it("requires explicit ownership for MFJ and uses it for taxable interest", async () => {
    const workspace = workspaceWithStatus("married_filing_jointly");
    const document = interestDocument();
    const agent = new RuleBasedTaxAgent(fixedDependencies);

    const withoutOwner = await agent.analyze({ workspace, documents: [document] });
    expect(withoutOwner.proposals).toEqual([]);
    expect(withoutOwner.insights).toContainEqual(
      expect.objectContaining({
        code: "document_owner_required",
        sourceDocumentIds: ["document_interest"],
      }),
    );

    const withOwner = await agent.analyze({
      workspace,
      documents: [document],
      documentOwners: { document_interest: "spouse" },
    });
    expect(withOwner.proposals[0].changes[0]).toEqual({
      operation: "add_interest",
      path: "/income/interest",
      previousValue: null,
      proposedValue: {
        owner: "spouse",
        payerName: "Calm Bank",
        sourceKind: "1099-int",
        box1TaxableInterestCents: 52_500,
        box4FederalIncomeTaxWithheldCents: 1_000,
      },
      evidence: [
        "Form 1099-INT Interest Income 2025",
        "Payer name Calm Bank",
        "Recipient name Grace Hopper",
        "Box 1 interest income 525.00",
        "Box 4 federal income tax withheld 10.00",
      ].join("\n"),
    });
  });

  it("never turns a payslip or incomplete extraction into canonical income", async () => {
    const workspace = workspaceWithStatus("single");
    const payslip: ProcessedDocument = {
      metadata: {
        id: "document_payslip",
        fileName: "payslip.txt",
        mimeType: "text/plain",
        sizeBytes: 120,
        kind: "payslip",
        status: "needs_review",
        taxYear: null,
        contentHash: FIXED_CONTENT_HASH,
        excerpt: "Payslip",
        uploadedAt: FIXED_TIME,
      },
      extraction: {
        kind: "payslip",
        status: "needs_review",
        confidence: 0.8,
        candidate: {
          kind: "payslip",
          isEstimate: true,
          maySuggestCanonicalEntry: false,
          confidence: 0.8,
          employerName: extracted("Acme", "Employer Acme"),
          employeeName: extracted("Ada", "Employee Ada"),
          yearToDateGrossPayCents: extracted(2_000_000, "YTD gross 20,000.00"),
          yearToDateFederalIncomeTaxWithheldCents: extracted(
            200_000,
            "YTD federal tax 2,000.00",
          ),
        },
        warnings: [],
        evidence: [],
        textTruncated: false,
      },
    };
    const incompleteW2 = w2Document("document_incomplete");
    if (incompleteW2.extraction.candidate?.kind === "w2") {
      delete incompleteW2.extraction.candidate.box2FederalIncomeTaxWithheldCents;
    }

    const analysis = await new RuleBasedTaxAgent(fixedDependencies).analyze({
      workspace,
      documents: [payslip, incompleteW2],
    });

    expect(analysis.proposals).toEqual([]);
    expect(analysis.insights).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ code: "payslip_estimate_only" }),
        expect.objectContaining({
          code: "document_needs_review",
          sourceDocumentIds: ["document_incomplete"],
        }),
      ]),
    );
  });

  it("does not propose prior-year or tax-year-missing documents even if marked extracted", async () => {
    const workspace = workspaceWithStatus("single");
    const priorYear = w2Document("document_prior_year");
    priorYear.metadata.taxYear = 2024;
    if (priorYear.extraction.candidate?.kind === "w2") {
      priorYear.extraction.candidate.taxYear = extracted(
        2024,
        "Form W-2 Wage and Tax Statement 2024",
      );
    }

    const missingYear = interestDocument("document_missing_year");
    missingYear.metadata.taxYear = null;
    if (
      missingYear.extraction.candidate?.kind === "1099-int" ||
      missingYear.extraction.candidate?.kind === "interest-statement"
    ) {
      delete missingYear.extraction.candidate.taxYear;
    }

    const analysis = await new RuleBasedTaxAgent(fixedDependencies).analyze({
      workspace,
      documents: [priorYear, missingYear],
    });

    expect(analysis.proposals).toEqual([]);
    expect(analysis.insights).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: "document_needs_review",
          sourceDocumentIds: ["document_prior_year"],
        }),
        expect.objectContaining({
          code: "document_needs_review",
          sourceDocumentIds: ["document_missing_year"],
        }),
      ]),
    );
  });

  it("does not duplicate a source already represented in field provenance", async () => {
    const workspace = workspaceWithStatus("single");
    workspace.return.fieldMeta["/income/w2s/w2_existing/box1WagesCents"] = {
      origin: "agent",
      status: "confirmed",
      confidence: 0.9,
      lastEventId: "event_existing",
      evidence: [
        {
          documentId: "document_w2",
          excerpt: "Box 1 wages 80,000.00",
        },
      ],
    };

    const analysis = await new RuleBasedTaxAgent(fixedDependencies).analyze({
      workspace,
      documents: [w2Document()],
    });

    expect(analysis.proposals).toEqual([]);
    expect(analysis.insights).toContainEqual(
      expect.objectContaining({ code: "document_already_handled" }),
    );
  });

  it("derives completeness and calculation explanations from domain selectors", async () => {
    const workspace = workspaceWithStatus("single", {
      household: { filingStatus: "single", taxpayerName: "" },
      income: {
        w2s: [
          {
            id: "w2_existing",
            owner: "taxpayer",
            employerName: "Acme",
            box1WagesCents: 5_000_000,
            box2FederalIncomeTaxWithheldCents: 500_000,
          },
        ],
        interest: [],
      },
    });

    const analysis = await new RuleBasedTaxAgent(fixedDependencies).analyze({
      workspace,
      documents: [],
    });

    expect(analysis.insights).toContainEqual(
      expect.objectContaining({
        code: "taxpayer_name_required",
        path: "/household/taxpayerName",
      }),
    );
    expect(analysis.calculationExplanation).not.toBeNull();
    expect(analysis.calculationExplanation?.result).toMatchObject({
      taxYear: 2025,
      totalIncomeCents: 5_000_000,
      standardDeductionCents: 1_575_000,
      withholdingCents: 500_000,
    });
    expect(
      analysis.calculationExplanation?.lines.map((line) => line.key),
    ).toEqual([
      "total_income",
      "standard_deduction",
      "taxable_income",
      "income_tax",
      "federal_withholding",
      "refund",
      "amount_owed",
    ]);
    expect(analysis.calculationExplanation?.explanation).toContain(
      "deterministic 2025 rules",
    );
    expect(JSON.stringify(analysis)).not.toMatch(/\bLLM\b|language model/i);
  });
});
