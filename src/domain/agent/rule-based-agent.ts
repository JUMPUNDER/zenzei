import type {
  ExtractedValue,
  InterestCandidate,
  ProcessedDocument,
  W2Candidate,
} from "../documents/types";
import { SUPPORTED_DOCUMENT_TAX_YEAR } from "../documents/constants";
import {
  calculateFederalTax2025,
  isMoneyCents,
  type FederalTaxResult,
} from "../tax";
import {
  createDomainId,
  getDomainTimestamp,
  type DomainFactoryDependencies,
} from "../tax-return/factory";
import {
  AgentProposalSchema,
  type AgentProposal,
  type PersonRole,
  type ReturnWorkspace,
} from "../tax-return/model";
import {
  selectFederalTaxInput,
  selectReturnBlockers,
} from "../tax-return/selectors";
import type {
  TaxAgent,
  TaxAgentAnalysis,
  TaxAgentInput,
  TaxAgentInsight,
  TaxAgentProvider,
  TaxCalculationExplanation,
  TaxCalculationLineExplanation,
} from "./contract";

export const RULE_BASED_TAX_AGENT_PROVIDER: TaxAgentProvider = Object.freeze({
  id: "zenzei.rules.2025-alpha",
  name: "Zenzei deterministic rules",
  kind: "deterministic_rules",
});

function boundedConfidence(values: readonly number[]): number {
  return Math.max(0, Math.min(1, ...values));
}

function hasExactEvidence<T>(value: ExtractedValue<T> | undefined): value is ExtractedValue<T> {
  return value !== undefined && value.evidence.text.length > 0;
}

function isNonEmptyName(value: ExtractedValue<string> | undefined): value is ExtractedValue<string> {
  return hasExactEvidence(value) && value.value.trim().length > 0;
}

function exactEvidence(values: readonly ExtractedValue<unknown>[]): string {
  return values
    .map((value) => value.evidence.text)
    .join("\n")
    .slice(0, 800);
}

function isCompleteW2(candidate: W2Candidate): boolean {
  return (
    candidate.maySuggestCanonicalEntry &&
    !candidate.isEstimate &&
    hasExactEvidence(candidate.taxYear) &&
    candidate.taxYear.value === SUPPORTED_DOCUMENT_TAX_YEAR &&
    isNonEmptyName(candidate.employerName) &&
    isNonEmptyName(candidate.employeeName) &&
    hasExactEvidence(candidate.box1WagesCents) &&
    isMoneyCents(candidate.box1WagesCents.value) &&
    hasExactEvidence(candidate.box2FederalIncomeTaxWithheldCents) &&
    isMoneyCents(candidate.box2FederalIncomeTaxWithheldCents.value)
  );
}

function isCompleteInterest(candidate: InterestCandidate): boolean {
  return (
    candidate.maySuggestCanonicalEntry &&
    !candidate.isEstimate &&
    hasExactEvidence(candidate.taxYear) &&
    candidate.taxYear.value === SUPPORTED_DOCUMENT_TAX_YEAR &&
    isNonEmptyName(candidate.payerName) &&
    isNonEmptyName(candidate.recipientName) &&
    hasExactEvidence(candidate.box1TaxableInterestCents) &&
    isMoneyCents(candidate.box1TaxableInterestCents.value) &&
    hasExactEvidence(candidate.box4FederalIncomeTaxWithheldCents) &&
    isMoneyCents(candidate.box4FederalIncomeTaxWithheldCents.value)
  );
}

function sourceWasHandled(workspace: ReturnWorkspace, documentId: string): boolean {
  if (
    workspace.proposals.some((proposal) =>
      proposal.sourceDocumentIds.includes(documentId),
    )
  ) {
    return true;
  }

  return Object.values(workspace.return.fieldMeta).some((metadata) =>
    metadata.evidence.some((evidence) => evidence.documentId === documentId),
  );
}

function documentOwner(
  input: TaxAgentInput,
  documentId: string,
): PersonRole | undefined {
  const filingStatus = input.workspace.return.household.filingStatus;
  if (filingStatus === "single") {
    return "taxpayer";
  }

  return input.documentOwners?.[documentId];
}

function uniqueProposalId(
  dependencies: DomainFactoryDependencies,
  usedIds: Set<string>,
): string {
  const generated = createDomainId("proposal", dependencies);
  if (!usedIds.has(generated)) {
    usedIds.add(generated);
    return generated;
  }

  let suffix = 2;
  let candidate = "";
  do {
    const suffixText = `_${suffix}`;
    candidate = `${generated.slice(0, 128 - suffixText.length)}${suffixText}`;
    suffix += 1;
  } while (usedIds.has(candidate));

  usedIds.add(candidate);
  return candidate;
}

function createW2Proposal(
  document: ProcessedDocument,
  candidate: W2Candidate,
  owner: PersonRole,
  workspace: ReturnWorkspace,
  dependencies: DomainFactoryDependencies,
  usedIds: Set<string>,
  createdAt: string,
): AgentProposal {
  const employerName = candidate.employerName!;
  const employeeName = candidate.employeeName!;
  const wages = candidate.box1WagesCents!;
  const withholding = candidate.box2FederalIncomeTaxWithheldCents!;
  const taxYear = candidate.taxYear!;
  const confidence = boundedConfidence([
    document.extraction.confidence,
    candidate.confidence,
    taxYear.confidence,
    employerName.confidence,
    employeeName.confidence,
    wages.confidence,
    withholding.confidence,
  ]);

  return AgentProposalSchema.parse({
    id: uniqueProposalId(dependencies, usedIds),
    baseRevision: workspace.return.revision,
    status: "pending",
    title: "Add W-2 from document",
    explanation:
      "A complete W-2 extraction provides the employer, Box 1 wages, and Box 2 federal withholding. Review the exact source evidence before accepting.",
    confidence,
    sourceDocumentIds: [document.metadata.id],
    changes: [
      {
        operation: "add_w2",
        path: "/income/w2s",
        previousValue: null,
        proposedValue: {
          owner,
          employerName: employerName.value.trim(),
          box1WagesCents: wages.value,
          box2FederalIncomeTaxWithheldCents: withholding.value,
        },
        evidence: exactEvidence([
          taxYear,
          employerName,
          employeeName,
          wages,
          withholding,
        ]),
      },
    ],
    createdAt,
  });
}

function createInterestProposal(
  document: ProcessedDocument,
  candidate: InterestCandidate,
  owner: PersonRole,
  workspace: ReturnWorkspace,
  dependencies: DomainFactoryDependencies,
  usedIds: Set<string>,
  createdAt: string,
): AgentProposal {
  const payerName = candidate.payerName!;
  const recipientName = candidate.recipientName!;
  const taxableInterest = candidate.box1TaxableInterestCents!;
  const withholding = candidate.box4FederalIncomeTaxWithheldCents!;
  const taxYear = candidate.taxYear!;
  const confidence = boundedConfidence([
    document.extraction.confidence,
    candidate.confidence,
    taxYear.confidence,
    payerName.confidence,
    recipientName.confidence,
    taxableInterest.confidence,
    withholding.confidence,
  ]);

  return AgentProposalSchema.parse({
    id: uniqueProposalId(dependencies, usedIds),
    baseRevision: workspace.return.revision,
    status: "pending",
    title: "Add taxable interest from document",
    explanation:
      "A complete interest extraction provides the payer, Box 1 taxable interest, and Box 4 federal withholding. Review the exact source evidence before accepting.",
    confidence,
    sourceDocumentIds: [document.metadata.id],
    changes: [
      {
        operation: "add_interest",
        path: "/income/interest",
        previousValue: null,
        proposedValue: {
          owner,
          payerName: payerName.value.trim(),
          sourceKind: candidate.kind,
          box1TaxableInterestCents: taxableInterest.value,
          box4FederalIncomeTaxWithheldCents: withholding.value,
        },
        evidence: exactEvidence([
          taxYear,
          payerName,
          recipientName,
          taxableInterest,
          withholding,
        ]),
      },
    ],
    createdAt,
  });
}

function completenessInsights(workspace: ReturnWorkspace): TaxAgentInsight[] {
  return selectReturnBlockers(workspace).map((blocker) => ({
    code: blocker.code,
    kind: "completeness",
    severity:
      blocker.kind === "unsupported" ? "unsupported" : "action_required",
    title:
      blocker.kind === "unsupported"
        ? "This needs a different tax path"
        : "A return answer is still needed",
    explanation: blocker.message,
    path: blocker.path,
    sourceDocumentIds: [],
  }));
}

function documentInsight(
  documentId: string,
  code: string,
  title: string,
  explanation: string,
  severity: TaxAgentInsight["severity"] = "action_required",
): TaxAgentInsight {
  return {
    code,
    kind: "document",
    severity,
    title,
    explanation,
    sourceDocumentIds: [documentId],
  };
}

function formatMoney(cents: number): string {
  const dollars = Math.floor(cents / 100);
  const fraction = cents % 100;
  const whole = new Intl.NumberFormat("en-US", {
    maximumFractionDigits: 0,
  }).format(dollars);
  return fraction === 0
    ? `$${whole}`
    : `$${whole}.${String(fraction).padStart(2, "0")}`;
}

function outcomePhrase(result: FederalTaxResult): string {
  if (result.outcome.kind === "refund") {
    return `an estimated refund of ${formatMoney(result.outcome.amountCents)}`;
  }
  if (result.outcome.kind === "amount_owed") {
    return `an estimated amount owed of ${formatMoney(result.outcome.amountCents)}`;
  }
  return "an even result with no refund or amount owed";
}

function calculationExplanation(
  workspace: ReturnWorkspace,
): TaxCalculationExplanation | null {
  const input = selectFederalTaxInput(workspace);
  if (input === null) {
    return null;
  }

  const result = calculateFederalTax2025(input);
  const lines: TaxCalculationLineExplanation[] = [
    {
      key: "total_income",
      label: "Total income",
      amountCents: result.totalIncomeCents,
    },
    {
      key: "standard_deduction",
      label: "2025 standard deduction",
      amountCents: result.standardDeductionCents,
    },
    {
      key: "taxable_income",
      label: "Taxable income",
      amountCents: result.taxableIncomeCents,
    },
    {
      key: "income_tax",
      label: "Federal income tax",
      amountCents: result.taxCents,
    },
    {
      key: "federal_withholding",
      label: "Federal withholding",
      amountCents: result.withholdingCents,
    },
    {
      key: "refund",
      label: "Estimated refund",
      amountCents: result.refundCents,
    },
    {
      key: "amount_owed",
      label: "Estimated amount owed",
      amountCents: result.amountOwedCents,
    },
  ];

  return {
    title: "How the 2025 federal estimate was calculated",
    explanation:
      `${formatMoney(result.totalIncomeCents)} of income minus the ` +
      `${formatMoney(result.standardDeductionCents)} standard deduction leaves ` +
      `${formatMoney(result.taxableIncomeCents)} taxable. The deterministic 2025 ` +
      `rules calculate ${formatMoney(result.taxCents)} of income tax and compare ` +
      `it with ${formatMoney(result.withholdingCents)} withheld, producing ` +
      `${outcomePhrase(result)}.`,
    lines,
    result,
  };
}

export class RuleBasedTaxAgent implements TaxAgent {
  readonly provider = RULE_BASED_TAX_AGENT_PROVIDER;

  constructor(
    private readonly dependencies: DomainFactoryDependencies = {},
  ) {}

  async analyze(input: TaxAgentInput): Promise<TaxAgentAnalysis> {
    const generatedAt = getDomainTimestamp(this.dependencies);
    const proposals: AgentProposal[] = [];
    const insights = completenessInsights(input.workspace);
    const usedProposalIds = new Set(
      input.workspace.proposals.map((proposal) => proposal.id),
    );
    const seenDocumentIds = new Set<string>();

    for (const document of input.documents) {
      const documentId = document.metadata.id;
      if (seenDocumentIds.has(documentId)) {
        continue;
      }
      seenDocumentIds.add(documentId);

      if (sourceWasHandled(input.workspace, documentId)) {
        insights.push(
          documentInsight(
            documentId,
            "document_already_handled",
            "Document already reviewed",
            "This source already has proposal or field provenance, so no duplicate suggestion was created.",
            "info",
          ),
        );
        continue;
      }

      const candidate = document.extraction.candidate;
      if (
        document.metadata.kind === "payslip" ||
        document.extraction.kind === "payslip" ||
        candidate?.kind === "payslip"
      ) {
        insights.push(
          documentInsight(
            documentId,
            "payslip_estimate_only",
            "Payslip kept as an estimate",
            "Payslip year-to-date values are not a final W-2 and will not be added to canonical income.",
            "info",
          ),
        );
        continue;
      }

      const owner = documentOwner(input, documentId);
      if (owner === undefined) {
        insights.push(
          documentInsight(
            documentId,
            "document_owner_required",
            "Choose who owns this document",
            "Select taxpayer or spouse before this document can suggest income for a joint or not-yet-selected filing status.",
          ),
        );
        continue;
      }

      if (
        document.metadata.status !== "processed" ||
        document.extraction.status !== "extracted" ||
        candidate === null
      ) {
        insights.push(
          documentInsight(
            documentId,
            "document_needs_review",
            "Document needs a quick review",
            "The extraction is incomplete or uncertain, so it cannot create a canonical income suggestion yet.",
          ),
        );
        continue;
      }

      if (
        document.metadata.kind === "w2" &&
        document.extraction.kind === "w2" &&
        candidate.kind === "w2" &&
        isCompleteW2(candidate)
      ) {
        proposals.push(
          createW2Proposal(
            document,
            candidate,
            owner,
            input.workspace,
            this.dependencies,
            usedProposalIds,
            generatedAt,
          ),
        );
        continue;
      }

      if (
        (document.metadata.kind === "1099-int" ||
          document.metadata.kind === "interest-statement") &&
        document.extraction.kind === document.metadata.kind &&
        candidate.kind === document.metadata.kind &&
        isCompleteInterest(candidate)
      ) {
        proposals.push(
          createInterestProposal(
            document,
            candidate,
            owner,
            input.workspace,
            this.dependencies,
            usedProposalIds,
            generatedAt,
          ),
        );
        continue;
      }

      insights.push(
        documentInsight(
          documentId,
          "document_needs_review",
          "Document needs a quick review",
          "Required names, amounts, or exact source evidence are missing, so no canonical income suggestion was created.",
        ),
      );
    }

    return {
      provider: this.provider,
      baseRevision: input.workspace.return.revision,
      generatedAt,
      proposals,
      insights,
      calculationExplanation: calculationExplanation(input.workspace),
    };
  }
}

export function createRuleBasedTaxAgent(
  dependencies: DomainFactoryDependencies = {},
): RuleBasedTaxAgent {
  return new RuleBasedTaxAgent(dependencies);
}
