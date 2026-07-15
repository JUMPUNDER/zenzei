import type {
  CandidateParserResult,
  ExtractionWarning,
  InterestCandidate,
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

export function parseInterest(
  text: string,
  kind: "1099-int" | "interest-statement",
): CandidateParserResult<InterestCandidate> {
  const taxYearSearch = findTaxYear(text, [
    /\b(?:form\s+)?1099-?int\b/i,
    /\b(?:annual\s+)?interest\s+statement\b/i,
  ]);
  const taxYear = taxYearSearch.field;
  const payerName = findNameField(
    text,
    [
      /^payer(?:'s)?\s+name(?:,\s*street\s+address.*)?/i,
      /^financial\s+institution/i,
      /^bank\s+name/i,
    ],
    0.88,
  );
  const recipientName = findNameField(
    text,
    [
      /^recipient(?:'s)?\s+name/i,
      /^account\s+holder/i,
      /^customer\s+name/i,
    ],
    0.86,
  );
  const box1 = findMoneyField(
    text,
    [
      String.raw`(?:box\s*)?1\s+interest\s+income`,
      String.raw`interest\s+income(?:\s*\(box\s*1\))?\s*:`,
      String.raw`taxable\s+interest\s*:`,
      String.raw`interest\s+(?:earned|paid)\s*:`,
    ],
    0.95,
  );
  const box4 = findMoneyField(
    text,
    [
      String.raw`(?:box\s*)?4\s+federal\s+income\s+tax\s+withheld`,
      String.raw`federal\s+income\s+tax\s+withheld(?:\s*\(box\s*4\))?`,
      String.raw`backup\s+withholding`,
    ],
    0.94,
  );

  const warnings: ExtractionWarning[] = [
    ...moneyWarnings(box1, "interest box 1"),
    ...moneyWarnings(box4, "interest box 4"),
  ];
  if (taxYearSearch.recognizedYears.length > 1) {
    warnings.push(
      warning(
        "conflicting_tax_year",
        `Conflicting interest-document tax years were found (${taxYearSearch.recognizedYears.join(", ")}). Enter the values manually from the 2025 form.`,
      ),
    );
  } else if (!taxYear) {
    warnings.push(
      warning(
        "missing_tax_year",
        `The interest document tax year was not found. Only ${SUPPORTED_DOCUMENT_TAX_YEAR} documents can be suggested.`,
      ),
    );
  } else if (taxYear.value !== SUPPORTED_DOCUMENT_TAX_YEAR) {
    warnings.push(
      warning(
        "wrong_tax_year",
        `This interest document is for ${taxYear.value}; this alpha only supports tax year ${SUPPORTED_DOCUMENT_TAX_YEAR}.`,
      ),
    );
  }
  if (!payerName) {
    warnings.push(warning("missing_payer_name", "Payer name was not found."));
  }
  if (!recipientName) {
    warnings.push(
      warning("missing_recipient_name", "Recipient name was not found."),
    );
  }
  if (!box1.field) {
    warnings.push(
      warning("missing_box_1", "Taxable interest in box 1 was not found."),
    );
  }
  if (!box4.field) {
    warnings.push(
      warning(
        "missing_box_4",
        "Federal withholding in box 4 was not found; confirm whether it is zero.",
        "info",
      ),
    );
  }

  const candidate: InterestCandidate = {
    kind,
    isEstimate: false,
    maySuggestCanonicalEntry: true,
    confidence: candidateConfidence(
      [taxYear, payerName, recipientName, box1.field, box4.field],
      0.35,
    ),
    ...(taxYear ? { taxYear } : {}),
    ...(payerName ? { payerName } : {}),
    ...(recipientName ? { recipientName } : {}),
    ...(box1.field ? { box1TaxableInterestCents: box1.field } : {}),
    ...(box4.field
      ? { box4FederalIncomeTaxWithheldCents: box4.field }
      : {}),
  };

  return {
    candidate,
    status:
      taxYear?.value === SUPPORTED_DOCUMENT_TAX_YEAR &&
      payerName &&
      recipientName &&
      box1.field &&
      box4.field
        ? "extracted"
        : "needs_review",
    warnings,
  };
}
