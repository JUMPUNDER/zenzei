import type {
  CandidateParserResult,
  ExtractionWarning,
  W2Candidate,
} from "../types";
import { SUPPORTED_DOCUMENT_TAX_YEAR } from "../constants";
import {
  candidateConfidence,
  findMoneyField,
  findNameField,
  findTaxYear,
  moneyWarnings,
  warning,
} from "./helpers";

export function parseW2(text: string): CandidateParserResult<W2Candidate> {
  const taxYearSearch = findTaxYear(text, [
    /\bform\s+w-?2\b/i,
    /\bwage\s+and\s+tax\s+statement\b/i,
  ]);
  const taxYear = taxYearSearch.field;
  const employerName = findNameField(
    text,
    [
      /^(?:box\s+)?c\s+employer(?:'s)?\s+name(?:,\s*address,?\s*and\s*zip\s*code)?/i,
      /^employer(?:'s)?\s+name/i,
    ],
    0.9,
  );
  const employeeName = findNameField(
    text,
    [
      /^(?:box\s+)?e\s+employee(?:'s)?\s+name/i,
      /^employee(?:'s)?\s+name/i,
    ],
    0.88,
  );
  const box1 = findMoneyField(
    text,
    [
      String.raw`(?:box\s*)?1\s+wages?,?\s+tips?,?\s+(?:and\s+)?other\s+compensation`,
      String.raw`wages?,?\s+tips?,?\s+(?:and\s+)?other\s+compensation(?:\s*\(box\s*1\))?`,
      String.raw`box\s*1`,
    ],
    0.96,
  );
  const box2 = findMoneyField(
    text,
    [
      String.raw`(?:box\s*)?2\s+federal\s+income\s+tax\s+withheld`,
      String.raw`federal\s+income\s+tax\s+withheld(?:\s*\(box\s*2\))?`,
      String.raw`box\s*2`,
    ],
    0.96,
  );

  const warnings: ExtractionWarning[] = [
    ...moneyWarnings(box1, "W-2 box 1"),
    ...moneyWarnings(box2, "W-2 box 2"),
  ];
  if (taxYearSearch.recognizedYears.length > 1) {
    warnings.push(
      warning(
        "conflicting_tax_year",
        `Conflicting W-2 tax years were found (${taxYearSearch.recognizedYears.join(", ")}). Enter the values manually from the 2025 form.`,
      ),
    );
  } else if (!taxYear) {
    warnings.push(
      warning(
        "missing_tax_year",
        `The W-2 tax year was not found. Only ${SUPPORTED_DOCUMENT_TAX_YEAR} documents can be suggested.`,
      ),
    );
  } else if (taxYear.value !== SUPPORTED_DOCUMENT_TAX_YEAR) {
    warnings.push(
      warning(
        "wrong_tax_year",
        `This W-2 is for ${taxYear.value}; this alpha only supports tax year ${SUPPORTED_DOCUMENT_TAX_YEAR}.`,
      ),
    );
  }
  if (!employerName) {
    warnings.push(warning("missing_employer_name", "Employer name was not found."));
  }
  if (!employeeName) {
    warnings.push(warning("missing_employee_name", "Employee name was not found."));
  }
  if (!box1.field) {
    warnings.push(warning("missing_box_1", "W-2 box 1 wages were not found."));
  }
  if (!box2.field) {
    warnings.push(
      warning("missing_box_2", "W-2 box 2 federal withholding was not found."),
    );
  }

  const candidate: W2Candidate = {
    kind: "w2",
    isEstimate: false,
    maySuggestCanonicalEntry: true,
    confidence: candidateConfidence(
      [taxYear, employerName, employeeName, box1.field, box2.field],
      0.35,
    ),
    ...(taxYear ? { taxYear } : {}),
    ...(employerName ? { employerName } : {}),
    ...(employeeName ? { employeeName } : {}),
    ...(box1.field ? { box1WagesCents: box1.field } : {}),
    ...(box2.field
      ? { box2FederalIncomeTaxWithheldCents: box2.field }
      : {}),
  };

  return {
    candidate,
    status:
      taxYear?.value === SUPPORTED_DOCUMENT_TAX_YEAR &&
      employerName &&
      employeeName &&
      box1.field &&
      box2.field
        ? "extracted"
        : "needs_review",
    warnings,
  };
}
