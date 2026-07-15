import { assertMoneyCents, addMoneyCents, roundCentsToWholeDollar } from "./money";
import {
  ORDINARY_INCOME_TAX_BRACKETS_2025,
  TAX_TABLE_UPPER_LIMIT_CENTS,
} from "./rules-2025";
import type {
  FilingStatus,
  MoneyCents,
  OrdinaryIncomeTaxResult,
  TaxBracketBreakdown,
  TaxBracketRule,
  TaxRatePercent,
  TaxTableBand,
} from "./types";

function assertWholeDollarCents(cents: MoneyCents, path: string): void {
  assertMoneyCents(cents, path);
  if (cents % 100 !== 0) {
    throw new RangeError(`${path} must already be rounded to whole dollars.`);
  }
}

function taxSegmentCents(
  amountCents: MoneyCents,
  ratePercent: TaxRatePercent,
): MoneyCents {
  const wholeDollars = Math.floor(amountCents / 100);
  const remainingCents = amountCents % 100;
  const taxCents =
    wholeDollars * ratePercent + (remainingCents * ratePercent) / 100;

  if (!Number.isSafeInteger(taxCents) || taxCents < 0) {
    throw new RangeError("Tax computation cannot be represented in whole cents.");
  }

  return taxCents;
}

function calculateProgressiveBreakdown(
  filingStatus: FilingStatus,
  evaluationIncomeCents: MoneyCents,
): readonly TaxBracketBreakdown[] {
  const rules: readonly TaxBracketRule[] =
    ORDINARY_INCOME_TAX_BRACKETS_2025[filingStatus];
  const breakdown: TaxBracketBreakdown[] = [];

  for (const rule of rules) {
    if (evaluationIncomeCents <= rule.lowerBoundCents) {
      break;
    }

    const segmentUpperCents =
      rule.upperBoundCents === null
        ? evaluationIncomeCents
        : Math.min(evaluationIncomeCents, rule.upperBoundCents);
    const taxableAmountCents = segmentUpperCents - rule.lowerBoundCents;

    breakdown.push({
      ...rule,
      taxableAmountCents,
      taxBeforeRoundingCents: taxSegmentCents(
        taxableAmountCents,
        rule.ratePercent,
      ),
    });
  }

  return breakdown;
}

function sumBracketTax(
  breakdown: readonly TaxBracketBreakdown[],
): MoneyCents {
  return breakdown.reduce(
    (total, bracket, index) =>
      addMoneyCents(
        total,
        bracket.taxBeforeRoundingCents,
        `bracket tax total[${index}]`,
      ),
    0,
  );
}

/** Returns the official 2025 Tax Table row containing a whole-dollar amount. */
export function getTaxTableBand2025(
  taxableIncomeCents: MoneyCents,
): TaxTableBand {
  assertWholeDollarCents(taxableIncomeCents, "taxableIncomeCents");

  if (taxableIncomeCents >= TAX_TABLE_UPPER_LIMIT_CENTS) {
    throw new RangeError(
      "The 2025 Tax Table applies only below $100,000 of taxable income.",
    );
  }

  const taxableIncomeDollars = taxableIncomeCents / 100;
  let lowerBoundDollars: number;
  let upperBoundDollars: number;

  if (taxableIncomeDollars < 5) {
    lowerBoundDollars = 0;
    upperBoundDollars = 5;
  } else if (taxableIncomeDollars < 15) {
    lowerBoundDollars = 5;
    upperBoundDollars = 15;
  } else if (taxableIncomeDollars < 25) {
    lowerBoundDollars = 15;
    upperBoundDollars = 25;
  } else if (taxableIncomeDollars < 3_000) {
    lowerBoundDollars =
      25 + Math.floor((taxableIncomeDollars - 25) / 25) * 25;
    upperBoundDollars = lowerBoundDollars + 25;
  } else {
    lowerBoundDollars =
      3_000 + Math.floor((taxableIncomeDollars - 3_000) / 50) * 50;
    upperBoundDollars = lowerBoundDollars + 50;
  }

  return {
    lowerBoundCents: lowerBoundDollars * 100,
    upperBoundExclusiveCents: upperBoundDollars * 100,
    midpointCents: (lowerBoundDollars + upperBoundDollars) * 50,
  };
}

export function calculateOrdinaryIncomeTax2025(
  filingStatus: FilingStatus,
  taxableIncomeCents: MoneyCents,
): OrdinaryIncomeTaxResult {
  assertWholeDollarCents(taxableIncomeCents, "taxableIncomeCents");

  const taxTableBand =
    taxableIncomeCents < TAX_TABLE_UPPER_LIMIT_CENTS
      ? getTaxTableBand2025(taxableIncomeCents)
      : null;
  const evaluationIncomeCents =
    taxTableBand?.midpointCents ?? taxableIncomeCents;
  const bracketBreakdown = calculateProgressiveBreakdown(
    filingStatus,
    evaluationIncomeCents,
  );
  const taxBeforeRoundingCents = sumBracketTax(bracketBreakdown);

  return {
    method:
      taxTableBand === null
        ? "tax_computation_worksheet"
        : "tax_table",
    taxableIncomeCents,
    taxTableBand,
    bracketBreakdown,
    taxBeforeRoundingCents,
    taxCents: roundCentsToWholeDollar(taxBeforeRoundingCents),
  };
}
