import { describe, expect, it } from "vitest";

import {
  calculateFederalTax2025,
  getFederalTaxReviewWarnings,
  isMoneyCents,
  isSupportedScope,
  roundCentsToWholeDollar,
  TaxInputValidationError,
  validateFederalTaxInput,
  validateSupportedScope,
} from "./index";
import type { FederalTaxInput, SupportedScopeInput } from "./index";

const supportedSingleScope: SupportedScopeInput = {
  filingStatus: "single",
  canBeClaimedAsDependent: false,
  taxpayerIs65OrOlderOrBlind: false,
  spouseIs65OrOlderOrBlind: null,
  hasUnsupportedTaxSituations: false,
};

describe("money and input validation", () => {
  it("accepts only non-negative safe integer cents", () => {
    expect(isMoneyCents(0)).toBe(true);
    expect(isMoneyCents(125)).toBe(true);
    expect(isMoneyCents(-1)).toBe(false);
    expect(isMoneyCents(1.5)).toBe(false);
    expect(isMoneyCents(Number.MAX_SAFE_INTEGER + 1)).toBe(false);
    expect(isMoneyCents(Number.NaN)).toBe(false);
  });

  it("rounds whole Form 1040 lines half-up", () => {
    expect(roundCentsToWholeDollar(0)).toBe(0);
    expect(roundCentsToWholeDollar(149)).toBe(100);
    expect(roundCentsToWholeDollar(150)).toBe(200);
    expect(roundCentsToWholeDollar(199)).toBe(200);
  });

  it("reports every invalid cents field and rejects calculation", () => {
    const invalid = {
      filingStatus: "single",
      w2s: [
        {
          box1WagesCents: -1,
          box2FederalIncomeTaxWithheldCents: 0.5,
        },
      ],
      interest: [
        {
          box1TaxableInterestCents: Number.MAX_SAFE_INTEGER + 1,
          box4FederalIncomeTaxWithheldCents: 0,
        },
      ],
    };

    expect(validateFederalTaxInput(invalid)).toHaveLength(3);
    expect(() =>
      calculateFederalTax2025(invalid as FederalTaxInput),
    ).toThrow(TaxInputValidationError);
  });
});

describe("supported-scope validation", () => {
  it("allows a complete supported Single return", () => {
    expect(validateSupportedScope(supportedSingleScope)).toEqual({
      isComplete: true,
      isSupported: true,
      canProceedToReview: true,
      issues: [],
    });
    expect(isSupportedScope(supportedSingleScope)).toBe(true);
  });

  it("requires the relevant scope answers for MFJ", () => {
    const result = validateSupportedScope({
      filingStatus: "married_filing_jointly",
      canBeClaimedAsDependent: null,
      taxpayerIs65OrOlderOrBlind: null,
      spouseIs65OrOlderOrBlind: null,
      hasUnsupportedTaxSituations: null,
    });

    expect(result.isComplete).toBe(false);
    expect(result.canProceedToReview).toBe(false);
    expect(result.issues.filter((issue) => issue.kind === "incomplete")).toHaveLength(
      4,
    );
  });

  it("blocks dependent, age-or-blindness, and unsupported situations", () => {
    const result = validateSupportedScope({
      filingStatus: "married_filing_jointly",
      canBeClaimedAsDependent: true,
      taxpayerIs65OrOlderOrBlind: true,
      spouseIs65OrOlderOrBlind: true,
      hasUnsupportedTaxSituations: true,
    });

    expect(result.isComplete).toBe(true);
    expect(result.isSupported).toBe(false);
    expect(result.canProceedToReview).toBe(false);
    expect(result.issues.map((issue) => issue.code)).toEqual([
      "dependent_standard_deduction_not_supported",
      "age_or_blindness_addition_not_supported",
      "age_or_blindness_addition_not_supported",
      "unsupported_tax_situation",
    ]);
  });
});

describe("review warnings", () => {
  function warningInput(
    filingStatus: FederalTaxInput["filingStatus"],
    wagesCents: number,
    interestCents: number,
  ): FederalTaxInput {
    return {
      filingStatus,
      w2s: [
        {
          box1WagesCents: wagesCents,
          box2FederalIncomeTaxWithheldCents: 0,
        },
      ],
      interest: [
        {
          box1TaxableInterestCents: interestCents,
          box4FederalIncomeTaxWithheldCents: 0,
        },
      ],
    };
  }

  it("warns only when taxable interest is over $1,500", () => {
    const atThreshold = getFederalTaxReviewWarnings(
      warningInput("single", 0, 150_000),
    );
    const overThreshold = getFederalTaxReviewWarnings(
      warningInput("single", 0, 150_001),
    );

    expect(atThreshold.map((warning) => warning.code)).not.toContain(
      "taxable_interest_over_1500",
    );
    expect(overThreshold.map((warning) => warning.code)).toContain(
      "taxable_interest_over_1500",
    );
  });

  it("warns at the Single high-income triggers", () => {
    const warnings = getFederalTaxReviewWarnings(
      warningInput("single", 20_000_100, 100),
    );

    expect(warnings.map((warning) => warning.code)).toEqual([
      "additional_medicare_tax_may_apply",
      "net_investment_income_tax_may_apply",
    ]);
  });

  it("uses the $250,000 MFJ high-income threshold", () => {
    const atThreshold = getFederalTaxReviewWarnings(
      warningInput("married_filing_jointly", 25_000_000, 0),
    );
    const overThreshold = getFederalTaxReviewWarnings(
      warningInput("married_filing_jointly", 25_000_100, 100),
    );

    expect(atThreshold).toEqual([]);
    expect(overThreshold.map((warning) => warning.code)).toEqual([
      "additional_medicare_tax_may_apply",
      "net_investment_income_tax_may_apply",
    ]);
  });
});
