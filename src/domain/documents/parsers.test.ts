import { describe, expect, it } from "vitest";

import { classifyDocument } from "./classify";
import {
  INTEREST_1099_TEXT,
  INTEREST_STATEMENT_TEXT,
  MALFORMED_W2_TEXT,
  MISSING_W2_FIELDS_TEXT,
  PAYSLIP_TEXT,
  UNKNOWN_TEXT,
  W2_TEXT,
} from "./fixtures/forms";
import { parseMoneyToCents } from "./money";
import { parseInterest, parsePayslip, parseW2 } from "./parsers";
import { sanitizeEvidenceText } from "./sanitize";

describe("document classifier", () => {
  it.each([
    [W2_TEXT, "w2.pdf", "w2"],
    [INTEREST_1099_TEXT, "1099-int.txt", "1099-int"],
    [INTEREST_STATEMENT_TEXT, "interest.txt", "interest-statement"],
    [PAYSLIP_TEXT, "paystub.txt", "payslip"],
    [UNKNOWN_TEXT, "notice.txt", "unknown"],
  ] as const)("classifies a deterministic source", (text, fileName, kind) => {
    expect(classifyDocument(text, fileName).kind).toBe(kind);
  });
});

describe("money parsing", () => {
  it.each([
    ["$1,234.56", 123_456],
    ["1,234", 123_400],
    ["987.6", 98_760],
    [".25", 25],
    ["($1,234.56)", -123_456],
    ["-0.50", -50],
  ] as const)("parses %s exactly to cents", (source, cents) => {
    expect(parseMoneyToCents(source)).toBe(cents);
  });

  it.each(["1,23.45", "12.345", "NaN", "$", "1e3"])(
    "rejects malformed amount %s",
    (source) => {
      expect(parseMoneyToCents(source)).toBeNull();
    },
  );
});

describe("deterministic tax document parsers", () => {
  it("extracts W-2 names, box 1, and box 2", () => {
    const result = parseW2(W2_TEXT);

    expect(result.status).toBe("extracted");
    expect(result.candidate).toMatchObject({
      kind: "w2",
      isEstimate: false,
      maySuggestCanonicalEntry: true,
      taxYear: { value: 2025 },
      employerName: { value: "Analytical Engines LLC" },
      employeeName: { value: "Ada Lovelace" },
      box1WagesCents: { value: 7_500_025 },
      box2FederalIncomeTaxWithheldCents: { value: 800_010 },
    });
    expect(result.warnings).toEqual([]);
  });

  it("extracts 1099-INT payer, recipient, box 1, and box 4", () => {
    const result = parseInterest(INTEREST_1099_TEXT, "1099-int");

    expect(result.status).toBe("extracted");
    expect(result.candidate).toMatchObject({
      kind: "1099-int",
      taxYear: { value: 2025 },
      payerName: { value: "Calm Bank" },
      recipientName: { value: "Ada Lovelace" },
      box1TaxableInterestCents: { value: 123_456 },
      box4FederalIncomeTaxWithheldCents: { value: 12_540 },
    });
  });

  it("does not mistake the tax year in an Interest Income title for box 1", () => {
    const result = parseInterest(
      `Form 1099-INT Interest Income 2025
PAYER'S name: Calm Bank
RECIPIENT'S name: Ada Lovelace
1 Interest income: $42.25
4 Federal income tax withheld: $0.00`,
      "1099-int",
    );

    expect(result.candidate.box1TaxableInterestCents?.value).toBe(4_225);
  });

  it("extracts a generic interest statement with one-decimal cents", () => {
    const result = parseInterest(
      INTEREST_STATEMENT_TEXT,
      "interest-statement",
    );

    expect(result.status).toBe("extracted");
    expect(result.candidate.taxYear?.value).toBe(2025);
    expect(result.candidate.box1TaxableInterestCents?.value).toBe(98_760);
    expect(result.candidate.box4FederalIncomeTaxWithheldCents?.value).toBe(0);
  });

  it("keeps a prior-year W-2 out of extracted status", () => {
    const result = parseW2(W2_TEXT.replace("2025", "2024"));

    expect(result.status).toBe("needs_review");
    expect(result.candidate.taxYear).toMatchObject({ value: 2024 });
    expect(result.warnings).toContainEqual(
      expect.objectContaining({ code: "wrong_tax_year" }),
    );
  });

  it("fails closed when W-2 heading lines contain conflicting years", () => {
    const result = parseW2(`${W2_TEXT}\nTax year 2024`);

    expect(result.status).toBe("needs_review");
    expect(result.candidate.taxYear).toBeUndefined();
    expect(result.warnings).toContainEqual(
      expect.objectContaining({ code: "conflicting_tax_year" }),
    );
  });

  it("fails closed when interest heading lines contain conflicting years", () => {
    const result = parseInterest(
      `${INTEREST_1099_TEXT}\nReporting year 2024`,
      "1099-int",
    );

    expect(result.status).toBe("needs_review");
    expect(result.candidate.taxYear).toBeUndefined();
    expect(result.warnings).toContainEqual(
      expect.objectContaining({ code: "conflicting_tax_year" }),
    );
  });

  it("requires explicit tax-year evidence for an otherwise complete 1099-INT", () => {
    const result = parseInterest(
      INTEREST_1099_TEXT.replace(" 2025", ""),
      "1099-int",
    );

    expect(result.status).toBe("needs_review");
    expect(result.candidate.taxYear).toBeUndefined();
    expect(result.warnings).toContainEqual(
      expect.objectContaining({ code: "missing_tax_year" }),
    );
  });

  it("marks payslip values as estimate-only and never W-2 eligible", () => {
    const result = parsePayslip(PAYSLIP_TEXT);

    expect(result.status).toBe("needs_review");
    expect(result.candidate).toMatchObject({
      kind: "payslip",
      isEstimate: true,
      maySuggestCanonicalEntry: false,
      yearToDateGrossPayCents: { value: 7_425_055 },
      yearToDateFederalIncomeTaxWithheldCents: { value: 799_005 },
      payPeriodEnd: { value: "12/31/2025" },
    });
    expect(result.warnings).toContainEqual(
      expect.objectContaining({ code: "payslip_estimate_only" }),
    );
  });

  it("keeps negative parentheses and malformed precision out of candidates", () => {
    const result = parseW2(MALFORMED_W2_TEXT);

    expect(result.status).toBe("needs_review");
    expect(result.candidate.box1WagesCents).toBeUndefined();
    expect(result.candidate.box2FederalIncomeTaxWithheldCents).toBeUndefined();
    expect(result.warnings).toContainEqual(
      expect.objectContaining({ code: "negative_money_value" }),
    );
    expect(result.warnings).toContainEqual(
      expect.objectContaining({ code: "malformed_money_value" }),
    );
  });

  it("returns typed missing-field warnings instead of fabricated zeros", () => {
    const result = parseW2(MISSING_W2_FIELDS_TEXT);

    expect(result.status).toBe("needs_review");
    expect(result.candidate.box1WagesCents).toBeUndefined();
    expect(result.candidate.box2FederalIncomeTaxWithheldCents).toBeUndefined();
    expect(result.warnings.map((warning) => warning.code)).toEqual(
      expect.arrayContaining(["missing_box_1", "missing_box_2"]),
    );
  });

  it("redacts common identifiers in every stored evidence snippet", () => {
    const sanitized = sanitizeEvidenceText(
      "SSN 123-45-6789 EIN 12-3456789 Account number 12345678 Box 1 $5.00",
    );

    expect(sanitized).not.toContain("123-45-6789");
    expect(sanitized).not.toContain("12-3456789");
    expect(sanitized).not.toContain("12345678");
    expect(sanitized).toContain("Box 1 $5.00");
  });

  it("canonicalizes controls before redacting obfuscated identifiers and ISO DOBs", () => {
    const sanitized = sanitizeEvidenceText(
      "SSN 123\u202e-45-6789 EIN 12-\u20663456789 DOB 1990-01-02 Account number 123\u000045678 Routing # 987654321 Box 1 $5.00",
    );

    expect(sanitized).not.toMatch(/123-45-6789|12-3456789|1990-01-02|12345678|987654321/);
    expect(sanitized).toContain("[redacted tax ID]");
    expect(sanitized).toContain("[redacted date of birth]");
    expect(sanitized).toContain("[redacted account number]");
    expect(sanitized).toContain("Box 1 $5.00");
  });

  it("does not carry a tax ID or street address into a name candidate", () => {
    const result = parseW2(`Form W-2 Wage and Tax Statement 2025
Employer name: Acme LLC, 123 Main Street
Employee name: Ada Lovelace 123-45-6789 DOB 1990-01-02 Account 12345678
Box 1: $1.00
Box 2: $0.00`);

    expect(result.candidate.employerName?.value).toBe("Acme LLC");
    expect(result.candidate.employeeName?.value).toBe("Ada Lovelace");
    expect(JSON.stringify(result.candidate)).not.toContain("123-45-6789");
    expect(JSON.stringify(result.candidate)).not.toContain("123 Main Street");
    expect(JSON.stringify(result.candidate)).not.toContain("1990-01-02");
    expect(JSON.stringify(result.candidate)).not.toContain("12345678");
  });
});
