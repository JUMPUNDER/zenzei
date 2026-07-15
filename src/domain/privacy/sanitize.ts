export interface SensitiveDataLabels {
  taxId: string;
  dateOfBirth: string;
  accountNumber: string;
}

const DEFAULT_LABELS: SensitiveDataLabels = {
  taxId: "[redacted tax ID]",
  dateOfBirth: "[redacted date of birth]",
  accountNumber: "[redacted account number]",
};

const NON_STRUCTURAL_CONTROL_CHARACTERS =
  /[\u0000-\u0009\u000b\u000c\u000e-\u001f\u007f-\u009f]/g;
const BIDI_CONTROL_CHARACTERS =
  /[\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/g;

/**
 * Creates the canonical text that privacy filters inspect. Controls are
 * removed before pattern matching so an invisible directional or control
 * character cannot split an otherwise recognizable identifier.
 */
export function normalizePrivacyText(
  input: string,
  controlReplacement: " " | "" = "",
): string {
  return input
    .normalize("NFKC")
    .replace(/\r\n?/g, "\n")
    .replace(BIDI_CONTROL_CHARACTERS, "")
    .replace(NON_STRUCTURAL_CONTROL_CHARACTERS, controlReplacement);
}

function redactOnce(input: string, labels: SensitiveDataLabels): string {
  return input
    .replace(
      /\b(?:date[\s_-]*of[\s_-]*birth|dob)[\s_:#-]*(?:\d{1,2}[/-]\d{1,2}[/-]\d{2,4}|\d{4}-\d{2}-\d{2})(?!\d)/gi,
      labels.dateOfBirth,
    )
    .replace(
      /\b(?:account|acct|routing)[\s_-]*(?:number|no\.?|#)?[\s_:#-]*\d(?:[\d _-]{2,}\d)(?!\d)/gi,
      labels.accountNumber,
    )
    .replace(
      /(?<!\d)\d\s*\d\s*\d\s*-?\s*\d\s*\d\s*-?\s*\d\s*\d\s*\d\s*\d(?!\d)/g,
      labels.taxId,
    )
    .replace(
      /(?<!\d)\d\s*\d\s*-?\s*\d\s*\d\s*\d\s*\d\s*\d\s*\d\s*\d(?!\d)/g,
      labels.taxId,
    );
}

/**
 * Redacts the identifiers this alpha never needs to retain. A second pass is
 * intentional: callers may supply replacement labels containing punctuation,
 * and a final idempotent pass makes the helper safe after canonicalization.
 */
export function redactSensitiveData(
  input: string,
  labels: Partial<SensitiveDataLabels> = {},
): string {
  const resolvedLabels = { ...DEFAULT_LABELS, ...labels };
  const normalized = normalizePrivacyText(input);
  return redactOnce(redactOnce(normalized, resolvedLabels), resolvedLabels);
}
