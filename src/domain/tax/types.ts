export type MoneyCents = number;

export type FilingStatus = "single" | "married_filing_jointly";

export type TaxMethod = "tax_table" | "tax_computation_worksheet";

export type TaxRatePercent = 10 | 12 | 22 | 24 | 32 | 35 | 37;

export interface W2TaxInput {
  readonly box1WagesCents: MoneyCents;
  readonly box2FederalIncomeTaxWithheldCents: MoneyCents;
}

export interface TaxableInterestInput {
  readonly box1TaxableInterestCents: MoneyCents;
  readonly box4FederalIncomeTaxWithheldCents: MoneyCents;
}

export interface FederalTaxInput {
  readonly filingStatus: FilingStatus;
  readonly w2s: readonly W2TaxInput[];
  readonly interest: readonly TaxableInterestInput[];
}

export interface TaxBracketRule {
  readonly lowerBoundCents: MoneyCents;
  readonly upperBoundCents: MoneyCents | null;
  readonly ratePercent: TaxRatePercent;
}

export interface TaxBracketBreakdown extends TaxBracketRule {
  readonly taxableAmountCents: MoneyCents;
  readonly taxBeforeRoundingCents: MoneyCents;
}

export interface TaxTableBand {
  readonly lowerBoundCents: MoneyCents;
  readonly upperBoundExclusiveCents: MoneyCents;
  readonly midpointCents: MoneyCents;
}

export interface OrdinaryIncomeTaxResult {
  readonly method: TaxMethod;
  readonly taxableIncomeCents: MoneyCents;
  readonly taxTableBand: TaxTableBand | null;
  readonly bracketBreakdown: readonly TaxBracketBreakdown[];
  readonly taxBeforeRoundingCents: MoneyCents;
  readonly taxCents: MoneyCents;
}

export type ReviewWarningCode =
  | "taxable_interest_over_1500"
  | "additional_medicare_tax_may_apply"
  | "net_investment_income_tax_may_apply";

export interface ReviewWarning {
  readonly code: ReviewWarningCode;
  readonly severity: "warning";
  readonly message: string;
}

export interface FederalTaxLines {
  /** Form 1040 line 1a after all W-2 box 1 amounts are aggregated and rounded. */
  readonly wagesCents: MoneyCents;
  /** Form 1040 line 2b after all taxable-interest box 1 amounts are aggregated and rounded. */
  readonly taxableInterestCents: MoneyCents;
  /** Form 1040 line 25a after all W-2 box 2 amounts are aggregated and rounded. */
  readonly w2WithholdingCents: MoneyCents;
  /** Form 1040 line 25b after all interest-statement box 4 amounts are aggregated and rounded. */
  readonly interestWithholdingCents: MoneyCents;
}

export type TaxOutcome =
  | { readonly kind: "refund"; readonly amountCents: MoneyCents }
  | { readonly kind: "amount_owed"; readonly amountCents: MoneyCents }
  | { readonly kind: "even"; readonly amountCents: 0 };

export interface FederalTaxResult {
  readonly taxYear: 2025;
  readonly filingStatus: FilingStatus;
  readonly lines: FederalTaxLines;
  readonly totalIncomeCents: MoneyCents;
  readonly adjustedGrossIncomeCents: MoneyCents;
  readonly standardDeductionCents: MoneyCents;
  readonly taxableIncomeCents: MoneyCents;
  readonly taxCents: MoneyCents;
  readonly withholdingCents: MoneyCents;
  readonly refundCents: MoneyCents;
  readonly amountOwedCents: MoneyCents;
  /** Tax divided by total income. This is zero when total income is zero. */
  readonly effectiveTaxRate: number;
  /** Effective rate rounded half-up to the nearest basis point. */
  readonly effectiveTaxRateBasisPoints: number;
  readonly outcome: TaxOutcome;
  readonly method: TaxMethod;
  readonly taxTableBand: TaxTableBand | null;
  readonly bracketBreakdown: readonly TaxBracketBreakdown[];
  readonly rulesVersion: string;
  readonly assumptions: readonly string[];
  readonly reviewWarnings: readonly ReviewWarning[];
}

export type TaxInputValidationIssueCode =
  | "invalid_input"
  | "unsupported_filing_status"
  | "invalid_collection"
  | "invalid_money_cents";

export interface TaxInputValidationIssue {
  readonly code: TaxInputValidationIssueCode;
  readonly path: string;
  readonly message: string;
}

export interface SupportedScopeInput {
  readonly filingStatus: FilingStatus;
  readonly canBeClaimedAsDependent: boolean | null;
  readonly taxpayerIs65OrOlderOrBlind: boolean | null;
  readonly spouseIs65OrOlderOrBlind: boolean | null;
  readonly hasUnsupportedTaxSituations: boolean | null;
}

export type SupportedScopeIssueCode =
  | "scope_answer_required"
  | "dependent_standard_deduction_not_supported"
  | "age_or_blindness_addition_not_supported"
  | "unsupported_tax_situation";

export interface SupportedScopeIssue {
  readonly code: SupportedScopeIssueCode;
  readonly kind: "incomplete" | "unsupported";
  readonly path: keyof SupportedScopeInput;
  readonly message: string;
}

export interface SupportedScopeValidation {
  readonly isComplete: boolean;
  readonly isSupported: boolean;
  readonly canProceedToReview: boolean;
  readonly issues: readonly SupportedScopeIssue[];
}
