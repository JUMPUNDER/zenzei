import type { ProcessedDocument } from "../documents/types";
import type { FederalTaxResult } from "../tax";
import type {
  AgentProposal,
  PersonRole,
  ReturnWorkspace,
} from "../tax-return/model";

export type TaxAgentProviderKind =
  | "deterministic_rules"
  | "remote_provider";

/**
 * A serializable provider description. The deterministic alpha provider and a
 * future remote provider both publish results through the same contract.
 */
export interface TaxAgentProvider {
  id: string;
  name: string;
  kind: TaxAgentProviderKind;
}

export interface TaxAgentInput {
  /** A sanitized, versioned snapshot. Implementations must not mutate it. */
  workspace: ReturnWorkspace;
  /** Typed extraction results; raw file bytes and full text are never needed. */
  documents: readonly ProcessedDocument[];
  /** Required to assign a joint-return document to the correct spouse. */
  documentOwners?: Readonly<Record<string, PersonRole>>;
}

export interface TaxAgentInsight {
  code: string;
  kind: "completeness" | "document";
  severity: "info" | "action_required" | "unsupported";
  title: string;
  explanation: string;
  path?: string;
  sourceDocumentIds: readonly string[];
}

export interface TaxCalculationLineExplanation {
  key:
    | "total_income"
    | "standard_deduction"
    | "taxable_income"
    | "income_tax"
    | "federal_withholding"
    | "refund"
    | "amount_owed";
  label: string;
  amountCents: number;
}

/** Plain-language context derived directly from the deterministic tax result. */
export interface TaxCalculationExplanation {
  title: string;
  explanation: string;
  lines: readonly TaxCalculationLineExplanation[];
  result: FederalTaxResult;
}

export interface TaxAgentAnalysis {
  provider: TaxAgentProvider;
  baseRevision: number;
  generatedAt: string;
  proposals: readonly AgentProposal[];
  insights: readonly TaxAgentInsight[];
  calculationExplanation: TaxCalculationExplanation | null;
}

/** Provider-neutral boundary for local rules and future remote implementations. */
export interface TaxAgent {
  readonly provider: TaxAgentProvider;
  analyze(input: TaxAgentInput): Promise<TaxAgentAnalysis>;
}
