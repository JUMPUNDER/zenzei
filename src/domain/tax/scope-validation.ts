import type {
  SupportedScopeInput,
  SupportedScopeIssue,
  SupportedScopeValidation,
} from "./types";

function requireAnswer(
  input: SupportedScopeInput,
  path: keyof SupportedScopeInput,
  issues: SupportedScopeIssue[],
): void {
  if (input[path] === null) {
    issues.push({
      code: "scope_answer_required",
      kind: "incomplete",
      path,
      message: "Answer this supported-scope question before review.",
    });
  }
}

export function validateSupportedScope(
  input: SupportedScopeInput,
): SupportedScopeValidation {
  const issues: SupportedScopeIssue[] = [];

  requireAnswer(input, "canBeClaimedAsDependent", issues);
  requireAnswer(input, "taxpayerIs65OrOlderOrBlind", issues);
  requireAnswer(input, "hasUnsupportedTaxSituations", issues);
  if (input.filingStatus === "married_filing_jointly") {
    requireAnswer(input, "spouseIs65OrOlderOrBlind", issues);
  }

  if (input.canBeClaimedAsDependent === true) {
    issues.push({
      code: "dependent_standard_deduction_not_supported",
      kind: "unsupported",
      path: "canBeClaimedAsDependent",
      message:
        "The alpha does not calculate the special standard deduction for someone who can be claimed as a dependent.",
    });
  }

  if (input.taxpayerIs65OrOlderOrBlind === true) {
    issues.push({
      code: "age_or_blindness_addition_not_supported",
      kind: "unsupported",
      path: "taxpayerIs65OrOlderOrBlind",
      message:
        "The alpha does not calculate the additional standard deduction for age or blindness.",
    });
  }

  if (
    input.filingStatus === "married_filing_jointly" &&
    input.spouseIs65OrOlderOrBlind === true
  ) {
    issues.push({
      code: "age_or_blindness_addition_not_supported",
      kind: "unsupported",
      path: "spouseIs65OrOlderOrBlind",
      message:
        "The alpha does not calculate the spouse's additional standard deduction for age or blindness.",
    });
  }

  if (input.hasUnsupportedTaxSituations === true) {
    issues.push({
      code: "unsupported_tax_situation",
      kind: "unsupported",
      path: "hasUnsupportedTaxSituations",
      message:
        "This return includes a tax situation outside the alpha's W-2 wages, taxable interest, and standard-deduction scope.",
    });
  }

  const isComplete = !issues.some((item) => item.kind === "incomplete");
  const isSupported = !issues.some((item) => item.kind === "unsupported");

  return {
    isComplete,
    isSupported,
    canProceedToReview: isComplete && isSupported,
    issues,
  };
}

export function isSupportedScope(input: SupportedScopeInput): boolean {
  return validateSupportedScope(input).canProceedToReview;
}
