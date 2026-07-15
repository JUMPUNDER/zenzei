import {
  MAX_EVIDENCE_CHARACTERS,
  MAX_SANITIZED_FILENAME_CHARACTERS,
} from "./constants";
import {
  normalizePrivacyText,
  redactSensitiveData,
} from "../privacy/sanitize";
import type { EvidenceSnippet } from "./types";

const FILENAME_REDACTION_LABELS = {
  taxId: "redacted-tax-id",
  dateOfBirth: "redacted-date-of-birth",
  accountNumber: "redacted-account-number",
} as const;

export function sanitizeFilename(input: string): string {
  const canonicalInput = normalizePrivacyText(input);
  const basename = canonicalInput.split(/[\\/]/).pop() ?? "";
  const redacted = redactSensitiveData(basename, FILENAME_REDACTION_LABELS);
  const normalized = redactSensitiveData(redacted, FILENAME_REDACTION_LABELS)
    .trim()
    .replace(/\s+/g, "-")
    .replace(/[^A-Za-z0-9._()\-]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^\.+/, "")
    .replace(/\.{2,}/g, ".");

  const safe = normalized || "document";
  if (safe.length <= MAX_SANITIZED_FILENAME_CHARACTERS) {
    return safe;
  }

  const lastDot = safe.lastIndexOf(".");
  const extension =
    lastDot > 0 && safe.length - lastDot <= 12 ? safe.slice(lastDot) : "";
  const stemLimit = MAX_SANITIZED_FILENAME_CHARACTERS - extension.length;
  return `${safe.slice(0, stemLimit)}${extension}`;
}

export function sanitizeEvidenceText(input: string): string {
  const redacted = redactSensitiveData(input)
    .replace(
      /\b\d{1,6}\s+[A-Za-z0-9.' -]{1,60}\s+(?:street|st\.?|road|rd\.?|avenue|ave\.?|boulevard|blvd\.?|lane|ln\.?|drive|dr\.?|court|ct\.?|way)\b[^,;\n]*/gi,
      "[redacted address]",
    )
    .replace(/\s+/g, " ")
    .trim();

  return redactSensitiveData(redacted)
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, MAX_EVIDENCE_CHARACTERS);
}

export function createEvidenceSnippet(
  input: string,
  page?: number,
): EvidenceSnippet {
  const text = sanitizeEvidenceText(input);
  return {
    text,
    ...(page === undefined ? {} : { page }),
  };
}

export function normalizeExtractedText(input: string): string {
  return input
    .normalize("NFKC")
    .replace(/\r\n?/g, "\n")
    .replace(/[\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, "")
    .replace(/[\u0000-\u0008\u000e-\u001f\u007f-\u009f]/g, "")
    .replace(/[\t\f\v]+/g, " ")
    .replace(/[ ]{2,}/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
