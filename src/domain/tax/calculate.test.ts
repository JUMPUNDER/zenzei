import { describe, expect, it } from "vitest";

import {
  calculateFederalTax2025,
  calculateOrdinaryIncomeTax2025,
  getTaxTableBand2025,
  ORDINARY_INCOME_TAX_BRACKETS_2025,
  STANDARD_DEDUCTION_CENTS,
} from "./index";
import type {
  FederalTaxInput,
  FilingStatus,
  TaxableInterestInput,
  W2TaxInput,
} from "./index";

function dollars(value: number): number {
  return value * 100;
}

function w2(wages: number, withholding = 0): W2TaxInput {
  return {
    box1WagesCents: dollars(wages),
    box2FederalIncomeTaxWithheldCents: dollars(withholding),
  };
}

function interest(
  taxableInterest: number,
  withholding = 0,
): TaxableInterestInput {
  return {
    box1TaxableInterestCents: dollars(taxableInterest),
    box4FederalIncomeTaxWithheldCents: dollars(withholding),
  };
}

function input(
  filingStatus: FilingStatus,
  w2s: readonly W2TaxInput[] = [],
  interestStatements: readonly TaxableInterestInput[] = [],
): FederalTaxInput {
  return { filingStatus, w2s, interest: interestStatements };
}

describe("calculateFederalTax2025 IRS vectors", () => {
  it("calculates Single wages of $50,000 and $5,000 withholding", () => {
    const result = calculateFederalTax2025(
      input("single", [w2(50_000, 5_000)]),
    );

    expect(result.taxableIncomeCents).toBe(dollars(34_250));
    expect(result.taxCents).toBe(dollars(3_875));
    expect(result.refundCents).toBe(dollars(1_125));
    expect(result.amountOwedCents).toBe(0);
    expect(result.effectiveTaxRateBasisPoints).toBe(775);
    expect(result.method).toBe("tax_table");
  });

  it("calculates MFJ wages of $80,000, $1,200 interest, and $6,000 withholding", () => {
    const result = calculateFederalTax2025(
      input(
        "married_filing_jointly",
        [w2(80_000, 6_000)],
        [interest(1_200)],
      ),
    );

    expect(result.totalIncomeCents).toBe(dollars(81_200));
    expect(result.taxableIncomeCents).toBe(dollars(49_700));
    expect(result.taxCents).toBe(dollars(5_490));
    expect(result.refundCents).toBe(dollars(510));
    expect(result.amountOwedCents).toBe(0);
  });

  it("calculates MFJ wages of $120,000, $2,000 interest, and $12,000 withholding", () => {
    const result = calculateFederalTax2025(
      input(
        "married_filing_jointly",
        [w2(120_000, 12_000)],
        [interest(2_000)],
      ),
    );

    expect(result.taxableIncomeCents).toBe(dollars(90_500));
    expect(result.taxCents).toBe(dollars(10_386));
    expect(result.refundCents).toBe(dollars(1_614));
    expect(result.amountOwedCents).toBe(0);
  });

  it("uses the table below $100,000 and the worksheet at $100,000", () => {
    const below = calculateOrdinaryIncomeTax2025(
      "single",
      dollars(99_999),
    );
    const at = calculateOrdinaryIncomeTax2025("single", dollars(100_000));

    expect(below.method).toBe("tax_table");
    expect(below.taxTableBand).toEqual({
      lowerBoundCents: dollars(99_950),
      upperBoundExclusiveCents: dollars(100_000),
      midpointCents: dollars(99_975),
    });
    expect(below.taxCents).toBe(dollars(16_909));
    expect(at.method).toBe("tax_computation_worksheet");
    expect(at.taxTableBand).toBeNull();
    expect(at.taxCents).toBe(dollars(16_914));
  });

  it("uses the same $100,000 method boundary for MFJ", () => {
    const below = calculateOrdinaryIncomeTax2025(
      "married_filing_jointly",
      dollars(99_999),
    );
    const at = calculateOrdinaryIncomeTax2025(
      "married_filing_jointly",
      dollars(100_000),
    );

    expect(below).toMatchObject({
      method: "tax_table",
      taxCents: dollars(11_823),
    });
    expect(at).toMatchObject({
      method: "tax_computation_worksheet",
      taxCents: dollars(11_828),
    });
  });

  it("rounds worksheet tax half-up only after the full computation", () => {
    expect(
      calculateOrdinaryIncomeTax2025("single", dollars(250_534)).taxCents,
    ).toBe(dollars(57_234));
    expect(
      calculateOrdinaryIncomeTax2025("single", dollars(250_535)).taxCents,
    ).toBe(dollars(57_235));
    expect(
      calculateOrdinaryIncomeTax2025(
        "married_filing_jointly",
        dollars(501_060),
      ).taxCents,
    ).toBe(dollars(114_466));
  });

  it("calculates Single wages of $120,000 and $20,000 withholding", () => {
    const result = calculateFederalTax2025(
      input("single", [w2(120_000, 20_000)]),
    );

    expect(result.taxableIncomeCents).toBe(dollars(104_250));
    expect(result.taxCents).toBe(dollars(17_867));
    expect(result.refundCents).toBe(dollars(2_133));
    expect(result.method).toBe("tax_computation_worksheet");
  });

  it("calculates MFJ wages of $250,000 and $35,000 withholding", () => {
    const result = calculateFederalTax2025(
      input("married_filing_jointly", [w2(250_000, 35_000)]),
    );

    expect(result.taxableIncomeCents).toBe(dollars(218_500));
    expect(result.taxCents).toBe(dollars(38_134));
    expect(result.refundCents).toBe(0);
    expect(result.amountOwedCents).toBe(dollars(3_134));
    expect(result.outcome).toEqual({
      kind: "amount_owed",
      amountCents: dollars(3_134),
    });
  });
});

describe("2025 rules and boundaries", () => {
  it("uses the final 2025 standard deductions for both statuses", () => {
    expect(STANDARD_DEDUCTION_CENTS).toEqual({
      single: dollars(15_750),
      married_filing_jointly: dollars(31_500),
    });

    for (const [filingStatus, deductionCents] of Object.entries(
      STANDARD_DEDUCTION_CENTS,
    ) as [FilingStatus, number][]) {
      const atDeduction = calculateFederalTax2025(
        input(filingStatus, [
          {
            box1WagesCents: deductionCents,
            box2FederalIncomeTaxWithheldCents: 0,
          },
        ]),
      );
      expect(atDeduction.taxableIncomeCents).toBe(0);
      expect(atDeduction.taxCents).toBe(0);
    }
  });

  it("contains every official Rev. Proc. 2024-40 bracket edge", () => {
    expect(ORDINARY_INCOME_TAX_BRACKETS_2025.single).toEqual([
      { lowerBoundCents: 0, upperBoundCents: dollars(11_925), ratePercent: 10 },
      {
        lowerBoundCents: dollars(11_925),
        upperBoundCents: dollars(48_475),
        ratePercent: 12,
      },
      {
        lowerBoundCents: dollars(48_475),
        upperBoundCents: dollars(103_350),
        ratePercent: 22,
      },
      {
        lowerBoundCents: dollars(103_350),
        upperBoundCents: dollars(197_300),
        ratePercent: 24,
      },
      {
        lowerBoundCents: dollars(197_300),
        upperBoundCents: dollars(250_525),
        ratePercent: 32,
      },
      {
        lowerBoundCents: dollars(250_525),
        upperBoundCents: dollars(626_350),
        ratePercent: 35,
      },
      {
        lowerBoundCents: dollars(626_350),
        upperBoundCents: null,
        ratePercent: 37,
      },
    ]);
    expect(ORDINARY_INCOME_TAX_BRACKETS_2025.married_filing_jointly).toEqual([
      { lowerBoundCents: 0, upperBoundCents: dollars(23_850), ratePercent: 10 },
      {
        lowerBoundCents: dollars(23_850),
        upperBoundCents: dollars(96_950),
        ratePercent: 12,
      },
      {
        lowerBoundCents: dollars(96_950),
        upperBoundCents: dollars(206_700),
        ratePercent: 22,
      },
      {
        lowerBoundCents: dollars(206_700),
        upperBoundCents: dollars(394_600),
        ratePercent: 24,
      },
      {
        lowerBoundCents: dollars(394_600),
        upperBoundCents: dollars(501_050),
        ratePercent: 32,
      },
      {
        lowerBoundCents: dollars(501_050),
        upperBoundCents: dollars(751_600),
        ratePercent: 35,
      },
      {
        lowerBoundCents: dollars(751_600),
        upperBoundCents: null,
        ratePercent: 37,
      },
    ]);
  });

  it.each([
    ["single", 11_925, 1_193],
    ["single", 48_475, 5_579],
    ["single", 103_350, 17_651],
    ["single", 197_300, 40_199],
    ["single", 250_525, 57_231],
    ["single", 626_350, 188_770],
    ["married_filing_jointly", 23_850, 2_388],
    ["married_filing_jointly", 96_950, 11_163],
    ["married_filing_jointly", 206_700, 35_302],
    ["married_filing_jointly", 394_600, 80_398],
    ["married_filing_jointly", 501_050, 114_462],
    ["married_filing_jointly", 751_600, 202_155],
  ] as const)(
    "computes %s tax at the $%i bracket edge",
    (filingStatus, taxableIncome, expectedTax) => {
      expect(
        calculateOrdinaryIncomeTax2025(
          filingStatus,
          dollars(taxableIncome),
        ).taxCents,
      ).toBe(dollars(expectedTax));
    },
  );

  it.each([
    [0, 0, 5],
    [4, 0, 5],
    [5, 5, 15],
    [14, 5, 15],
    [15, 15, 25],
    [24, 15, 25],
    [25, 25, 50],
    [2_999, 2_975, 3_000],
    [3_000, 3_000, 3_050],
    [99_999, 99_950, 100_000],
  ])(
    "maps $%i into the $%i-$%i Tax Table band",
    (taxableIncome, lowerBound, upperBound) => {
      expect(getTaxTableBand2025(dollars(taxableIncome))).toMatchObject({
        lowerBoundCents: dollars(lowerBound),
        upperBoundExclusiveCents: dollars(upperBound),
      });
    },
  );

  it.each([
    [5, 1],
    [15, 2],
    [25, 4],
    [2_999, 299],
    [3_000, 303],
  ])("matches the Single Tax Table amount at $%i", (taxableIncome, tax) => {
    expect(
      calculateOrdinaryIncomeTax2025("single", dollars(taxableIncome))
        .taxCents,
    ).toBe(dollars(tax));
  });

  it("matches the IRS MFJ Tax Table example", () => {
    expect(
      calculateOrdinaryIncomeTax2025(
        "married_filing_jointly",
        dollars(25_300),
      ).taxCents,
    ).toBe(dollars(2_562));
  });
});

describe("Form 1040 line aggregation and rounding", () => {
  it("aggregates each source line in cents before half-up whole-dollar rounding", () => {
    const result = calculateFederalTax2025({
      filingStatus: "single",
      w2s: [
        {
          box1WagesCents: 1_000_025,
          box2FederalIncomeTaxWithheldCents: 10_025,
        },
        {
          box1WagesCents: 1_000_025,
          box2FederalIncomeTaxWithheldCents: 10_025,
        },
      ],
      interest: [
        {
          box1TaxableInterestCents: 50_025,
          box4FederalIncomeTaxWithheldCents: 1_025,
        },
        {
          box1TaxableInterestCents: 50_025,
          box4FederalIncomeTaxWithheldCents: 1_025,
        },
      ],
    });

    expect(result.lines).toEqual({
      wagesCents: dollars(20_001),
      taxableInterestCents: dollars(1_001),
      w2WithholdingCents: dollars(201),
      interestWithholdingCents: dollars(21),
    });
    expect(result.totalIncomeCents).toBe(dollars(21_002));
    expect(result.withholdingCents).toBe(dollars(222));
  });

  it("rounds an aggregated Form 1040 line below the half-dollar down", () => {
    const result = calculateFederalTax2025({
      filingStatus: "single",
      w2s: [
        {
          box1WagesCents: 1_000_024,
          box2FederalIncomeTaxWithheldCents: 10_024,
        },
        {
          box1WagesCents: 1_000_025,
          box2FederalIncomeTaxWithheldCents: 10_025,
        },
      ],
      interest: [],
    });

    expect(result.lines.wagesCents).toBe(dollars(20_000));
    expect(result.lines.w2WithholdingCents).toBe(dollars(200));
  });

  it("handles a zero-income, zero-withholding return", () => {
    const result = calculateFederalTax2025(input("single"));

    expect(result.totalIncomeCents).toBe(0);
    expect(result.taxableIncomeCents).toBe(0);
    expect(result.taxCents).toBe(0);
    expect(result.withholdingCents).toBe(0);
    expect(result.effectiveTaxRate).toBe(0);
    expect(result.outcome).toEqual({ kind: "even", amountCents: 0 });
  });
});
