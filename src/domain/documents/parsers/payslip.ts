import { createEvidenceSnippet } from "../sanitize";
import type {
  CandidateParserResult,
  ExtractedValue,
  ExtractionWarning,
  PayslipCandidate,
} from "../types";
import {
  candidateConfidence,
  findMoneyField,
  findNameField,
  moneyWarnings,
  warning,
} from "./helpers";

function findPayPeriodEnd(text: string): ExtractedValue<string> | undefined {
  const match = /pay\s+period\s+end(?:ing)?\s*[:#-]?\s*(\d{1,2}[/-]\d{1,2}[/-]\d{2,4}|\d{4}-\d{2}-\d{2})/i.exec(
    text,
  );
  if (!match) {
    return undefined;
  }
  return {
    value: match[1],
    confidence: 0.86,
    evidence: createEvidenceSnippet(match[0]),
  };
}

export function parsePayslip(
  text: string,
): CandidateParserResult<PayslipCandidate> {
  const employerName = findNameField(
    text,
    [/^employer(?:'s)?\s+name/i, /^company/i],
    0.78,
  );
  const employeeName = findNameField(
    text,
    [/^employee(?:'s)?\s+name/i],
    0.78,
  );
  const ytdGross = findMoneyField(
    text,
    [
      String.raw`(?:ytd|year\s+to\s+date)\s+gross(?:\s+(?:pay|earnings|wages))?`,
      String.raw`gross(?:\s+(?:pay|earnings|wages))?\s+(?:ytd|year\s+to\s+date)`,
    ],
    0.78,
  );
  const ytdFederal = findMoneyField(
    text,
    [
      String.raw`(?:ytd|year\s+to\s+date)\s+federal(?:\s+income)?\s+tax(?:\s+withheld)?`,
      String.raw`federal(?:\s+income)?\s+tax(?:\s+withheld)?\s+(?:ytd|year\s+to\s+date)`,
      String.raw`(?:ytd|year\s+to\s+date)\s+federal\s+withholding`,
    ],
    0.78,
  );
  const payPeriodEnd = findPayPeriodEnd(text);

  const warnings: ExtractionWarning[] = [
    warning(
      "payslip_estimate_only",
      "Payslip values are estimates and cannot be added as a W-2.",
      "info",
    ),
    ...moneyWarnings(ytdGross, "year-to-date gross pay"),
    ...moneyWarnings(ytdFederal, "year-to-date federal withholding"),
  ];
  if (!ytdGross.field) {
    warnings.push(
      warning("missing_ytd_wages", "Year-to-date gross pay was not found."),
    );
  }
  if (!ytdFederal.field) {
    warnings.push(
      warning(
        "missing_ytd_withholding",
        "Year-to-date federal withholding was not found.",
      ),
    );
  }

  const candidate: PayslipCandidate = {
    kind: "payslip",
    isEstimate: true,
    maySuggestCanonicalEntry: false,
    confidence: candidateConfidence(
      [
        employerName,
        employeeName,
        ytdGross.field,
        ytdFederal.field,
        payPeriodEnd,
      ],
      0.3,
    ),
    ...(employerName ? { employerName } : {}),
    ...(employeeName ? { employeeName } : {}),
    ...(ytdGross.field
      ? { yearToDateGrossPayCents: ytdGross.field }
      : {}),
    ...(ytdFederal.field
      ? { yearToDateFederalIncomeTaxWithheldCents: ytdFederal.field }
      : {}),
    ...(payPeriodEnd ? { payPeriodEnd } : {}),
  };

  return { candidate, status: "needs_review", warnings };
}
