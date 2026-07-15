import { assertValidFederalTaxInput } from "./input-validation";
import { addMoneyCents, roundCentsToWholeDollar, sumMoneyCents } from "./money";
import { calculateOrdinaryIncomeTax2025 } from "./ordinary-tax";
import { buildFederalTaxReviewWarnings } from "./review";
import {
  STANDARD_DEDUCTION_CENTS,
  TAX_ASSUMPTIONS_2025,
  TAX_RULES_VERSION,
  TAX_YEAR,
} from "./rules-2025";
import type {
  FederalTaxInput,
  FederalTaxResult,
  MoneyCents,
  TaxOutcome,
} from "./types";

function effectiveRateBasisPoints(
  taxCents: MoneyCents,
  totalIncomeCents: MoneyCents,
): number {
  if (totalIncomeCents === 0) {
    return 0;
  }

  return Math.floor((taxCents / totalIncomeCents) * 10_000 + 0.5);
}

function makeOutcome(
  refundCents: MoneyCents,
  amountOwedCents: MoneyCents,
): TaxOutcome {
  if (refundCents > 0) {
    return { kind: "refund", amountCents: refundCents };
  }
  if (amountOwedCents > 0) {
    return { kind: "amount_owed", amountCents: amountOwedCents };
  }
  return { kind: "even", amountCents: 0 };
}

export function calculateFederalTax2025(
  input: FederalTaxInput,
): FederalTaxResult {
  assertValidFederalTaxInput(input);

  const rawWagesCents = sumMoneyCents(
    input.w2s.map((w2) => w2.box1WagesCents),
    "W-2 box 1 wages",
  );
  const rawTaxableInterestCents = sumMoneyCents(
    input.interest.map((statement) => statement.box1TaxableInterestCents),
    "taxable-interest box 1",
  );
  const rawW2WithholdingCents = sumMoneyCents(
    input.w2s.map((w2) => w2.box2FederalIncomeTaxWithheldCents),
    "W-2 box 2 withholding",
  );
  const rawInterestWithholdingCents = sumMoneyCents(
    input.interest.map(
      (statement) => statement.box4FederalIncomeTaxWithheldCents,
    ),
    "taxable-interest box 4 withholding",
  );

  const lines = {
    wagesCents: roundCentsToWholeDollar(rawWagesCents),
    taxableInterestCents: roundCentsToWholeDollar(
      rawTaxableInterestCents,
    ),
    w2WithholdingCents: roundCentsToWholeDollar(rawW2WithholdingCents),
    interestWithholdingCents: roundCentsToWholeDollar(
      rawInterestWithholdingCents,
    ),
  } as const;

  const totalIncomeCents = addMoneyCents(
    lines.wagesCents,
    lines.taxableInterestCents,
    "total income",
  );
  const adjustedGrossIncomeCents = totalIncomeCents;
  const standardDeductionCents = STANDARD_DEDUCTION_CENTS[input.filingStatus];
  const taxableIncomeCents = Math.max(
    0,
    adjustedGrossIncomeCents - standardDeductionCents,
  );
  const ordinaryIncomeTax = calculateOrdinaryIncomeTax2025(
    input.filingStatus,
    taxableIncomeCents,
  );
  const withholdingCents = addMoneyCents(
    lines.w2WithholdingCents,
    lines.interestWithholdingCents,
    "total withholding",
  );
  const refundCents = Math.max(0, withholdingCents - ordinaryIncomeTax.taxCents);
  const amountOwedCents = Math.max(
    0,
    ordinaryIncomeTax.taxCents - withholdingCents,
  );

  return {
    taxYear: TAX_YEAR,
    filingStatus: input.filingStatus,
    lines,
    totalIncomeCents,
    adjustedGrossIncomeCents,
    standardDeductionCents,
    taxableIncomeCents,
    taxCents: ordinaryIncomeTax.taxCents,
    withholdingCents,
    refundCents,
    amountOwedCents,
    effectiveTaxRate:
      totalIncomeCents === 0
        ? 0
        : ordinaryIncomeTax.taxCents / totalIncomeCents,
    effectiveTaxRateBasisPoints: effectiveRateBasisPoints(
      ordinaryIncomeTax.taxCents,
      totalIncomeCents,
    ),
    outcome: makeOutcome(refundCents, amountOwedCents),
    method: ordinaryIncomeTax.method,
    taxTableBand: ordinaryIncomeTax.taxTableBand,
    bracketBreakdown: ordinaryIncomeTax.bracketBreakdown,
    rulesVersion: TAX_RULES_VERSION,
    assumptions: TAX_ASSUMPTIONS_2025,
    reviewWarnings: buildFederalTaxReviewWarnings({
      filingStatus: input.filingStatus,
      rawWagesCents,
      rawTaxableInterestCents,
      adjustedGrossIncomeCents,
    }),
  };
}
