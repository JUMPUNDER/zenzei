import type {
  FilingStatus,
  InterestIncome,
  MoneyCents,
  ReturnWorkspace,
  ScopeAnswers,
  TaxReturn,
  W2Income,
} from "./model";
import { REQUIRED_REVIEW_SECTIONS, TAX_YEAR } from "./model";

export type ReturnSource = TaxReturn | ReturnWorkspace;

function isWorkspace(source: ReturnSource): source is ReturnWorkspace {
  return "return" in source;
}

export function selectTaxReturn(source: ReturnSource): TaxReturn {
  return isWorkspace(source) ? source.return : source;
}

export function selectW2ById(
  source: ReturnSource,
  id: string,
): W2Income | undefined {
  return selectTaxReturn(source).income.w2s.find((entry) => entry.id === id);
}

export function selectInterestById(
  source: ReturnSource,
  id: string,
): InterestIncome | undefined {
  return selectTaxReturn(source).income.interest.find(
    (entry) => entry.id === id,
  );
}

function sumMoney(values: readonly MoneyCents[]): MoneyCents {
  let result = 0;

  for (const value of values) {
    result += value;
    if (!Number.isSafeInteger(result)) {
      throw new RangeError("The combined money value exceeds safe integer cents.");
    }
  }

  return result;
}

export function selectTotalWagesCents(source: ReturnSource): MoneyCents {
  return sumMoney(
    selectTaxReturn(source).income.w2s.map((entry) => entry.box1WagesCents),
  );
}

export function selectTotalTaxableInterestCents(
  source: ReturnSource,
): MoneyCents {
  return sumMoney(
    selectTaxReturn(source).income.interest.map(
      (entry) => entry.box1TaxableInterestCents,
    ),
  );
}

export function selectTotalFederalWithholdingCents(
  source: ReturnSource,
): MoneyCents {
  const taxReturn = selectTaxReturn(source);
  return sumMoney([
    ...taxReturn.income.w2s.map(
      (entry) => entry.box2FederalIncomeTaxWithheldCents,
    ),
    ...taxReturn.income.interest.map(
      (entry) => entry.box4FederalIncomeTaxWithheldCents,
    ),
  ]);
}

export interface ReturnBlocker {
  code:
    | "filing_status_required"
    | "taxpayer_name_required"
    | "spouse_name_required"
    | "dependent_answer_required"
    | "dependent_not_supported"
    | "taxpayer_age_blind_answer_required"
    | "taxpayer_age_blind_not_supported"
    | "spouse_age_blind_answer_required"
    | "spouse_age_blind_not_supported"
    | "unsupported_situations_answer_required"
    | "unsupported_situations_present"
    | "spouse_income_with_single_status"
    | "document_unresolved"
    | "document_wrong_tax_year"
    | "additional_medicare_tax_not_supported"
    | "net_investment_income_tax_not_supported";
  kind: "incomplete" | "unsupported";
  section: "documents" | "basics" | "income" | "scope";
  path: string;
  message: string;
}

export function selectReturnBlockers(source: ReturnSource): ReturnBlocker[] {
  const taxReturn = selectTaxReturn(source);
  const blockers: ReturnBlocker[] = [];
  const { filingStatus, taxpayerName, spouseName } = taxReturn.household;
  const scope = taxReturn.scope;

  if (isWorkspace(source)) {
    for (const document of source.documents) {
      const pointerId = document.id.replace(/~/g, "~0").replace(/\//g, "~1");
      if (
        document.taxYear !== undefined &&
        document.taxYear !== null &&
        document.taxYear !== TAX_YEAR &&
        !document.resolution
      ) {
        blockers.push({
          code: "document_wrong_tax_year",
          kind: "unsupported",
          section: "documents",
          path: `/documents/${pointerId}/taxYear`,
          message: `${document.fileName} is for tax year ${document.taxYear}, not ${TAX_YEAR}. Resolve it on the Documents step before review.`,
        });
        continue;
      }

      const isInProgress = ["queued", "processing"].includes(document.status);
      const requiresResolution =
        ["needs_review", "unsupported", "error"].includes(document.status) &&
        !document.resolution;
      if (!isInProgress && !requiresResolution) {
        continue;
      }

      const message = isInProgress
        ? `${document.fileName} is still being processed. Finish processing it before review.`
        : `${document.fileName} needs a decision. Resolve it on the Documents step before review.`;
      blockers.push({
        code: "document_unresolved",
        kind: document.status === "unsupported" ? "unsupported" : "incomplete",
        section: "documents",
        path: `/documents/${pointerId}`,
        message,
      });
    }
  }

  if (filingStatus === null) {
    blockers.push({
      code: "filing_status_required",
      kind: "incomplete",
      section: "basics",
      path: "/household/filingStatus",
      message: "Choose Single or Married Filing Jointly.",
    });
  }

  if (taxpayerName.trim().length === 0) {
    blockers.push({
      code: "taxpayer_name_required",
      kind: "incomplete",
      section: "basics",
      path: "/household/taxpayerName",
      message: "Enter the taxpayer's name.",
    });
  }

  if (
    filingStatus === "married_filing_jointly" &&
    (spouseName === undefined || spouseName.trim().length === 0)
  ) {
    blockers.push({
      code: "spouse_name_required",
      kind: "incomplete",
      section: "basics",
      path: "/household/spouseName",
      message: "Enter the spouse's name for a joint return.",
    });
  }

  if (filingStatus !== null) {
    const thresholdCents =
      filingStatus === "single" ? 20_000_000 : 25_000_000;
    const wagesCents = selectTotalWagesCents(taxReturn);
    const taxableInterestCents = selectTotalTaxableInterestCents(taxReturn);

    if (wagesCents > thresholdCents) {
      blockers.push({
        code: "additional_medicare_tax_not_supported",
        kind: "unsupported",
        section: "income",
        path: "/income/w2s",
        message:
          "W-2 wages may require Additional Medicare Tax, which is outside this alpha.",
      });
    }

    if (
      taxableInterestCents > 0 &&
      sumMoney([wagesCents, taxableInterestCents]) > thresholdCents
    ) {
      blockers.push({
        code: "net_investment_income_tax_not_supported",
        kind: "unsupported",
        section: "income",
        path: "/income/interest",
        message:
          "Income with taxable interest may require Net Investment Income Tax, which is outside this alpha.",
      });
    }
  }

  if (
    filingStatus === "single" &&
    (taxReturn.income.w2s.some((entry) => entry.owner === "spouse") ||
      taxReturn.income.interest.some((entry) => entry.owner === "spouse"))
  ) {
    blockers.push({
      code: "spouse_income_with_single_status",
      kind: "incomplete",
      section: "income",
      path: "/income",
      message: "Remove spouse income or choose Married Filing Jointly.",
    });
  }

  if (scope.canBeClaimedAsDependent === null) {
    blockers.push({
      code: "dependent_answer_required",
      kind: "incomplete",
      section: "scope",
      path: "/scope/canBeClaimedAsDependent",
      message: "Answer whether someone can claim the taxpayer as a dependent.",
    });
  } else if (scope.canBeClaimedAsDependent) {
    blockers.push({
      code: "dependent_not_supported",
      kind: "unsupported",
      section: "scope",
      path: "/scope/canBeClaimedAsDependent",
      message: "The alpha does not calculate dependent standard deductions.",
    });
  }

  if (scope.taxpayerIs65OrOlderOrBlind === null) {
    blockers.push({
      code: "taxpayer_age_blind_answer_required",
      kind: "incomplete",
      section: "scope",
      path: "/scope/taxpayerIs65OrOlderOrBlind",
      message: "Answer the taxpayer age and blindness question.",
    });
  } else if (scope.taxpayerIs65OrOlderOrBlind) {
    blockers.push({
      code: "taxpayer_age_blind_not_supported",
      kind: "unsupported",
      section: "scope",
      path: "/scope/taxpayerIs65OrOlderOrBlind",
      message: "The alpha does not calculate additional standard deductions.",
    });
  }

  if (filingStatus === "married_filing_jointly") {
    if (scope.spouseIs65OrOlderOrBlind === null) {
      blockers.push({
        code: "spouse_age_blind_answer_required",
        kind: "incomplete",
        section: "scope",
        path: "/scope/spouseIs65OrOlderOrBlind",
        message: "Answer the spouse age and blindness question.",
      });
    } else if (scope.spouseIs65OrOlderOrBlind) {
      blockers.push({
        code: "spouse_age_blind_not_supported",
        kind: "unsupported",
        section: "scope",
        path: "/scope/spouseIs65OrOlderOrBlind",
        message: "The alpha does not calculate additional standard deductions.",
      });
    }
  }

  if (scope.hasUnsupportedTaxSituations === null) {
    blockers.push({
      code: "unsupported_situations_answer_required",
      kind: "incomplete",
      section: "scope",
      path: "/scope/hasUnsupportedTaxSituations",
      message: "Confirm whether another unsupported tax situation applies.",
    });
  } else if (scope.hasUnsupportedTaxSituations) {
    blockers.push({
      code: "unsupported_situations_present",
      kind: "unsupported",
      section: "scope",
      path: "/scope/hasUnsupportedTaxSituations",
      message: "This return includes a situation outside the alpha scope.",
    });
  }

  return blockers;
}

export function selectCanMarkReadyForReview(source: ReturnSource): boolean {
  return selectReturnBlockers(source).length === 0;
}

export function selectHasRequiredReviewConfirmations(
  source: ReturnSource,
): boolean {
  const confirmedSections = selectTaxReturn(source).review.confirmedSections;
  return (
    confirmedSections.length === REQUIRED_REVIEW_SECTIONS.length &&
    REQUIRED_REVIEW_SECTIONS.every((section) =>
      confirmedSections.includes(section),
    )
  );
}

export function selectPendingProposals(
  workspace: ReturnWorkspace,
): ReturnWorkspace["proposals"] {
  return workspace.proposals.filter((proposal) => proposal.status === "pending");
}

export function selectFieldMeta(
  source: ReturnSource,
  path: string,
): TaxReturn["fieldMeta"][string] | undefined {
  return selectTaxReturn(source).fieldMeta[path];
}

/**
 * Local, narrow projection kept independent from the tax engine while both
 * modules evolve. The integration boundary can map these source rows to the
 * engine's aggregated input without importing UI or persistence code.
 */
export interface CalculationInputProjection {
  taxYear: 2025;
  filingStatus: FilingStatus;
  w2s: Array<
    Pick<
      W2Income,
      | "owner"
      | "box1WagesCents"
      | "box2FederalIncomeTaxWithheldCents"
    >
  >;
  interest: Array<
    Pick<
      InterestIncome,
      | "owner"
      | "box1TaxableInterestCents"
      | "box4FederalIncomeTaxWithheldCents"
    >
  >;
  scope: ScopeAnswers;
}

export function selectCalculationInput(
  source: ReturnSource,
): CalculationInputProjection | null {
  const taxReturn = selectTaxReturn(source);
  const filingStatus = taxReturn.household.filingStatus;

  if (filingStatus === null) {
    return null;
  }

  return {
    taxYear: 2025,
    filingStatus,
    w2s: taxReturn.income.w2s.map(
      ({ owner, box1WagesCents, box2FederalIncomeTaxWithheldCents }) => ({
        owner,
        box1WagesCents,
        box2FederalIncomeTaxWithheldCents,
      }),
    ),
    interest: taxReturn.income.interest.map(
      ({
        owner,
        box1TaxableInterestCents,
        box4FederalIncomeTaxWithheldCents,
      }) => ({
        owner,
        box1TaxableInterestCents,
        box4FederalIncomeTaxWithheldCents,
      }),
    ),
    scope: { ...taxReturn.scope },
  };
}

/** Structurally compatible with src/domain/tax FederalTaxInput. */
export interface FederalTaxInputProjection {
  filingStatus: FilingStatus;
  w2s: Array<
    Pick<
      W2Income,
      "box1WagesCents" | "box2FederalIncomeTaxWithheldCents"
    >
  >;
  interest: Array<
    Pick<
      InterestIncome,
      | "box1TaxableInterestCents"
      | "box4FederalIncomeTaxWithheldCents"
    >
  >;
}

export function selectFederalTaxInput(
  source: ReturnSource,
): FederalTaxInputProjection | null {
  const projection = selectCalculationInput(source);
  if (!projection) {
    return null;
  }

  return {
    filingStatus: projection.filingStatus,
    w2s: projection.w2s.map(
      ({ box1WagesCents, box2FederalIncomeTaxWithheldCents }) => ({
        box1WagesCents,
        box2FederalIncomeTaxWithheldCents,
      }),
    ),
    interest: projection.interest.map(
      ({
        box1TaxableInterestCents,
        box4FederalIncomeTaxWithheldCents,
      }) => ({
        box1TaxableInterestCents,
        box4FederalIncomeTaxWithheldCents,
      }),
    ),
  };
}
