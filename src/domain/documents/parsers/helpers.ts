import { MONEY_TOKEN_SOURCE, parseMoneyToCents } from "../money";
import { createEvidenceSnippet } from "../sanitize";
import { redactSensitiveData } from "../../privacy/sanitize";
import type {
  ExtractedValue,
  ExtractionWarning,
} from "../types";

export interface MoneyFieldResult {
  field?: ExtractedValue<number>;
  negative: boolean;
  malformed: boolean;
}

const TAX_YEAR_LINE_PATTERN =
  /\b(?:tax|calendar|reporting)\s+year\b|\byear\s+(?:ending|ended)\b/i;
const FOUR_DIGIT_YEAR_PATTERN = /\b(20\d{2})\b/g;

export interface TaxYearSearchResult {
  field?: ExtractedValue<number>;
  recognizedYears: number[];
}

function matchesPattern(value: string, pattern: RegExp): boolean {
  return new RegExp(pattern.source, pattern.flags.replaceAll("g", "")).test(
    value,
  );
}

/**
 * Finds a tax year only in the bounded document heading or an explicit
 * tax-year line. This deliberately avoids treating an arbitrary date or
 * dollar amount elsewhere in the document as the filing year.
 */
export function findTaxYear(
  text: string,
  titlePatterns: readonly RegExp[],
): TaxYearSearchResult {
  const headingLines = text
    .split("\n")
    .slice(0, 16)
    .map((line) => line.trim())
    .filter(Boolean);

  const matches: Array<ExtractedValue<number>> = [];

  for (const line of headingLines) {
    const isExplicitYearLine = TAX_YEAR_LINE_PATTERN.test(line);
    const isRecognizedTitle = titlePatterns.some((pattern) =>
      matchesPattern(line, pattern),
    );
    if (!isExplicitYearLine && !isRecognizedTitle) {
      continue;
    }

    for (const match of line.matchAll(FOUR_DIGIT_YEAR_PATTERN)) {
      matches.push({
        value: Number(match[1]),
        confidence: isExplicitYearLine ? 0.99 : 0.97,
        evidence: createEvidenceSnippet(line),
      });
    }
  }

  const recognizedYears = [
    ...new Set(matches.map((match) => match.value)),
  ];
  return {
    recognizedYears,
    ...(recognizedYears.length === 1 ? { field: matches[0] } : {}),
  };
}

export function findMoneyField(
  text: string,
  labels: readonly string[],
  confidence: number,
): MoneyFieldResult {
  let malformed = false;

  // Labels are ordered from most specific to least specific. Trying each one
  // independently prevents a generic form title (for example "Interest Income
  // 2025") from winning over the later numbered box field.
  for (const label of labels) {
    const labelSource = `(?:${label})`;
    const pattern = new RegExp(
      `${labelSource}\\s*(?:[:#=-]\\s*)?(${MONEY_TOKEN_SOURCE})(?![\\d.])`,
      "i",
    );
    const match = pattern.exec(text);
    if (match) {
      const cents = parseMoneyToCents(match[1]);
      if (cents === null) {
        malformed = true;
        continue;
      }
      if (cents < 0) {
        return { negative: true, malformed: false };
      }

      return {
        field: {
          value: cents,
          confidence,
          evidence: createEvidenceSnippet(match[0]),
        },
        negative: false,
        malformed: false,
      };
    }

    const hasLabel = new RegExp(labelSource, "i").test(text);
    malformed ||=
      hasLabel &&
      new RegExp(`${labelSource}[^\\n]{0,40}[\\d$()]`, "i").test(text);
  }

  return { negative: false, malformed };
}

function cleanName(value: string): string {
  return redactSensitiveData(value, {
    taxId: "",
    dateOfBirth: "",
    accountNumber: "",
  })
    .replace(/^[\s:#-]+/, "")
    .replace(/,\s*\d{1,6}\s+.*$/, "")
    .replace(/\s+(?:employee|employer|payer|recipient)\s+(?:id|tin).*$/i, "")
    .trim()
    .slice(0, 160);
}

export function findNameField(
  text: string,
  labels: readonly RegExp[],
  confidence: number,
): ExtractedValue<string> | undefined {
  const lines = text.split("\n").map((line) => line.trim());

  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];
    for (const label of labels) {
      const anchored = new RegExp(
        `${label.source}\\s*(?:[:#-]\\s*)?(.*)$`,
        label.flags.replace("g", ""),
      );
      const match = anchored.exec(line);
      if (!match) {
        continue;
      }
      let candidate = cleanName(match[1] ?? "");
      let evidenceText = line;
      if (/\b(?:address|identification|number|tin)\b/i.test(candidate)) {
        candidate = "";
      }
      if (!candidate && lines[index + 1]) {
        candidate = cleanName(lines[index + 1]);
        evidenceText = `${line} ${lines[index + 1]}`;
      }
      if (
        candidate.length >= 2 &&
        !/^\d/.test(candidate) &&
        !/\b(?:address|identification|number|tin)\b/i.test(candidate)
      ) {
        return {
          value: candidate,
          confidence,
          evidence: createEvidenceSnippet(evidenceText),
        };
      }
    }
  }
  return undefined;
}

export function warning(
  code: ExtractionWarning["code"],
  message: string,
  severity: ExtractionWarning["severity"] = "warning",
): ExtractionWarning {
  return { code, message, severity };
}

export function moneyWarnings(
  result: MoneyFieldResult,
  label: string,
): ExtractionWarning[] {
  if (result.negative) {
    return [
      warning(
        "negative_money_value",
        `${label} is negative and needs manual review.`,
      ),
    ];
  }
  if (result.malformed) {
    return [
      warning(
        "malformed_money_value",
        `${label} could not be read as dollars and cents.`,
      ),
    ];
  }
  return [];
}

export function candidateConfidence(
  fields: Array<ExtractedValue<unknown> | undefined>,
  fallback: number,
): number {
  const present = fields.filter(
    (field): field is ExtractedValue<unknown> => field !== undefined,
  );
  if (present.length === 0) {
    return fallback;
  }
  return present.reduce((sum, field) => sum + field.confidence, 0) / present.length;
}
