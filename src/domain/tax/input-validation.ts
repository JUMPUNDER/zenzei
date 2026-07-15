import { isMoneyCents } from "./money";
import type {
  FederalTaxInput,
  TaxInputValidationIssue,
  TaxInputValidationIssueCode,
} from "./types";

export class TaxInputValidationError extends TypeError {
  readonly issues: readonly TaxInputValidationIssue[];

  constructor(issues: readonly TaxInputValidationIssue[]) {
    super(issues.map((issue) => `${issue.path}: ${issue.message}`).join("; "));
    this.name = "TaxInputValidationError";
    this.issues = issues;
  }
}

function issue(
  code: TaxInputValidationIssueCode,
  path: string,
  message: string,
): TaxInputValidationIssue {
  return { code, path, message };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function validateMoneyField(
  record: Record<string, unknown>,
  field: string,
  path: string,
  issues: TaxInputValidationIssue[],
): void {
  if (!isMoneyCents(record[field])) {
    issues.push(
      issue(
        "invalid_money_cents",
        `${path}.${field}`,
        "Expected a non-negative safe integer number of cents.",
      ),
    );
  }
}

export function validateFederalTaxInput(
  input: unknown,
): readonly TaxInputValidationIssue[] {
  const issues: TaxInputValidationIssue[] = [];

  if (!isRecord(input)) {
    return [issue("invalid_input", "$", "Expected a tax input object.")];
  }

  if (
    input.filingStatus !== "single" &&
    input.filingStatus !== "married_filing_jointly"
  ) {
    issues.push(
      issue(
        "unsupported_filing_status",
        "filingStatus",
        "Expected single or married_filing_jointly.",
      ),
    );
  }

  if (!Array.isArray(input.w2s)) {
    issues.push(
      issue("invalid_collection", "w2s", "Expected an array of W-2 inputs."),
    );
  } else {
    input.w2s.forEach((item, index) => {
      const path = `w2s[${index}]`;
      if (!isRecord(item)) {
        issues.push(issue("invalid_input", path, "Expected a W-2 input object."));
        return;
      }

      validateMoneyField(item, "box1WagesCents", path, issues);
      validateMoneyField(
        item,
        "box2FederalIncomeTaxWithheldCents",
        path,
        issues,
      );
    });
  }

  if (!Array.isArray(input.interest)) {
    issues.push(
      issue(
        "invalid_collection",
        "interest",
        "Expected an array of taxable-interest inputs.",
      ),
    );
  } else {
    input.interest.forEach((item, index) => {
      const path = `interest[${index}]`;
      if (!isRecord(item)) {
        issues.push(
          issue(
            "invalid_input",
            path,
            "Expected a taxable-interest input object.",
          ),
        );
        return;
      }

      validateMoneyField(item, "box1TaxableInterestCents", path, issues);
      validateMoneyField(
        item,
        "box4FederalIncomeTaxWithheldCents",
        path,
        issues,
      );
    });
  }

  return issues;
}

export function assertValidFederalTaxInput(
  input: unknown,
): asserts input is FederalTaxInput {
  const issues = validateFederalTaxInput(input);
  if (issues.length > 0) {
    throw new TaxInputValidationError(issues);
  }
}
