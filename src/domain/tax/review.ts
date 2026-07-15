import { assertValidFederalTaxInput } from "./input-validation";
import { addMoneyCents, roundCentsToWholeDollar, sumMoneyCents } from "./money";
import { HIGH_INCOME_REVIEW_THRESHOLDS_CENTS } from "./rules-2025";
import type {
  FederalTaxInput,
  FilingStatus,
  MoneyCents,
  ReviewWarning,
} from "./types";

const TAXABLE_INTEREST_SCHEDULE_B_THRESHOLD_CENTS = 150_000;

interface ReviewAmounts {
  readonly filingStatus: FilingStatus;
  readonly rawWagesCents: MoneyCents;
  readonly rawTaxableInterestCents: MoneyCents;
  readonly adjustedGrossIncomeCents: MoneyCents;
}

export function buildFederalTaxReviewWarnings({
  filingStatus,
  rawWagesCents,
  rawTaxableInterestCents,
  adjustedGrossIncomeCents,
}: ReviewAmounts): readonly ReviewWarning[] {
  const warnings: ReviewWarning[] = [];
  const highIncomeThresholdCents =
    HIGH_INCOME_REVIEW_THRESHOLDS_CENTS[filingStatus];

  if (
    rawTaxableInterestCents > TAXABLE_INTEREST_SCHEDULE_B_THRESHOLD_CENTS
  ) {
    warnings.push({
      code: "taxable_interest_over_1500",
      severity: "warning",
      message:
        "Taxable interest is over $1,500, so Schedule B and additional interest questions may be required.",
    });
  }

  if (rawWagesCents > highIncomeThresholdCents) {
    warnings.push({
      code: "additional_medicare_tax_may_apply",
      severity: "warning",
      message:
        "Wages exceed the filing-status review threshold for Additional Medicare Tax. Review W-2 box 5 and Form 8959; this estimate does not calculate that tax.",
    });
  }

  if (
    rawTaxableInterestCents > 0 &&
    adjustedGrossIncomeCents > highIncomeThresholdCents
  ) {
    warnings.push({
      code: "net_investment_income_tax_may_apply",
      severity: "warning",
      message:
        "Income exceeds the filing-status review threshold and includes investment income. Form 8960 and Net Investment Income Tax may apply.",
    });
  }

  return warnings;
}

export function getFederalTaxReviewWarnings(
  input: FederalTaxInput,
): readonly ReviewWarning[] {
  assertValidFederalTaxInput(input);

  const rawWagesCents = sumMoneyCents(
    input.w2s.map((w2) => w2.box1WagesCents),
    "W-2 box 1 wages",
  );
  const rawTaxableInterestCents = sumMoneyCents(
    input.interest.map((statement) => statement.box1TaxableInterestCents),
    "taxable-interest box 1",
  );
  const adjustedGrossIncomeCents = addMoneyCents(
    roundCentsToWholeDollar(rawWagesCents),
    roundCentsToWholeDollar(rawTaxableInterestCents),
    "adjusted gross income",
  );

  return buildFederalTaxReviewWarnings({
    filingStatus: input.filingStatus,
    rawWagesCents,
    rawTaxableInterestCents,
    adjustedGrossIncomeCents,
  });
}
