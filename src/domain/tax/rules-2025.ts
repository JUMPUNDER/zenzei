import type {
  FilingStatus,
  MoneyCents,
  TaxBracketRule,
} from "./types";

export const TAX_YEAR = 2025 as const;

export const TAX_RULES_VERSION = "us-federal-2025-final-v1" as const;

export const TAX_TABLE_UPPER_LIMIT_CENTS = 10_000_000 as const;

export const STANDARD_DEDUCTION_CENTS = {
  single: 1_575_000,
  married_filing_jointly: 3_150_000,
} as const satisfies Readonly<Record<FilingStatus, MoneyCents>>;

export const ORDINARY_INCOME_TAX_BRACKETS_2025 = {
  single: [
    { lowerBoundCents: 0, upperBoundCents: 1_192_500, ratePercent: 10 },
    {
      lowerBoundCents: 1_192_500,
      upperBoundCents: 4_847_500,
      ratePercent: 12,
    },
    {
      lowerBoundCents: 4_847_500,
      upperBoundCents: 10_335_000,
      ratePercent: 22,
    },
    {
      lowerBoundCents: 10_335_000,
      upperBoundCents: 19_730_000,
      ratePercent: 24,
    },
    {
      lowerBoundCents: 19_730_000,
      upperBoundCents: 25_052_500,
      ratePercent: 32,
    },
    {
      lowerBoundCents: 25_052_500,
      upperBoundCents: 62_635_000,
      ratePercent: 35,
    },
    {
      lowerBoundCents: 62_635_000,
      upperBoundCents: null,
      ratePercent: 37,
    },
  ],
  married_filing_jointly: [
    { lowerBoundCents: 0, upperBoundCents: 2_385_000, ratePercent: 10 },
    {
      lowerBoundCents: 2_385_000,
      upperBoundCents: 9_695_000,
      ratePercent: 12,
    },
    {
      lowerBoundCents: 9_695_000,
      upperBoundCents: 20_670_000,
      ratePercent: 22,
    },
    {
      lowerBoundCents: 20_670_000,
      upperBoundCents: 39_460_000,
      ratePercent: 24,
    },
    {
      lowerBoundCents: 39_460_000,
      upperBoundCents: 50_105_000,
      ratePercent: 32,
    },
    {
      lowerBoundCents: 50_105_000,
      upperBoundCents: 75_160_000,
      ratePercent: 35,
    },
    {
      lowerBoundCents: 75_160_000,
      upperBoundCents: null,
      ratePercent: 37,
    },
  ],
} as const satisfies Readonly<
  Record<FilingStatus, readonly TaxBracketRule[]>
>;

export const HIGH_INCOME_REVIEW_THRESHOLDS_CENTS = {
  single: 20_000_000,
  married_filing_jointly: 25_000_000,
} as const satisfies Readonly<Record<FilingStatus, MoneyCents>>;

export const TAX_ASSUMPTIONS_2025 = [
  "This estimate covers tax year 2025 U.S. federal income tax only.",
  "Only Single and Married Filing Jointly filing statuses are supported.",
  "Income is limited to W-2 box 1 wages and taxable-interest box 1 amounts.",
  "Payments are limited to federal withholding from W-2 box 2 and taxable-interest box 4.",
  "The final 2025 standard deduction is used, with no dependent, age, blindness, or itemized-deduction adjustment.",
  "Credits, payroll taxes, alternative minimum tax, other income, other taxes, penalties, and state taxes are not included.",
] as const;
