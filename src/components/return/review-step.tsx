"use client";

import {
  CheckCircle,
  FileText,
  Info,
  ListChecks,
  PencilSimple,
  WarningCircle,
} from "@phosphor-icons/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import {
  selectHasRequiredReviewConfirmations,
  selectPendingProposals,
  selectReturnBlockers,
} from "@/domain/tax-return/selectors";
import {
  REQUIRED_REVIEW_SECTIONS,
  type DocumentRecord,
  type ReviewSection,
} from "@/domain/tax-return/model";
import { useReturnStore } from "@/stores/return-store-context";

const confirmationLabels: Record<ReviewSection, string> = {
  basics: "I reviewed the filing status and names.",
  income: "I reviewed every income amount and source document.",
  scope:
    "I understand this estimate covers W-2 wages, taxable interest, and the standard deduction only.",
};

const confirmationSections = REQUIRED_REVIEW_SECTIONS.map((id) => ({
  id,
  label: confirmationLabels[id],
}));

const primaryButtonClass =
  "inline-flex min-h-12 items-center justify-center gap-2 whitespace-nowrap rounded-full bg-primary px-6 text-[15px] font-semibold text-on-primary outline-none shadow-[var(--shadow-primary-strong)] transition-[background-color,transform,opacity] duration-150 hover:bg-primary-hover focus-visible:ring-4 focus-visible:ring-focus-ring active:translate-y-px disabled:pointer-events-none disabled:opacity-45 dark:shadow-none";

const editLinkClass =
  "inline-flex min-h-11 items-center gap-2 rounded-full px-3 text-sm font-semibold text-primary outline-none transition-colors duration-150 hover:bg-primary-soft focus-visible:ring-4 focus-visible:ring-focus-ring";

function money(cents: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(cents / 100);
}

function answer(value: boolean | null): string {
  if (value === null) {
    return "Not answered";
  }
  return value ? "Yes" : "No";
}

function filingStatusLabel(
  status: "single" | "married_filing_jointly" | null,
): string {
  if (status === "single") {
    return "Single";
  }
  if (status === "married_filing_jointly") {
    return "Married Filing Jointly";
  }
  return "Not selected";
}

function documentStatusLabel(document: DocumentRecord): string {
  if (document.resolution) {
    if (document.resolution.disposition === "entered_manually") {
      return "Resolved · entered manually";
    }
    if (document.resolution.disposition === "not_tax_document") {
      return "Resolved · not needed";
    }
    if (document.resolution.disposition === "duplicate") {
      return "Resolved · duplicate";
    }
    return "Resolved · replaced";
  }
  return document.status.replaceAll("_", " ").replace(/^./, (letter) =>
    letter.toUpperCase(),
  );
}

function errorMessage(error: unknown): string {
  return error instanceof Error
    ? error.message
    : "The review could not be updated. Check the return and try again.";
}

function ReviewLoadingState() {
  return (
    <div
      className="mx-auto w-full max-w-3xl animate-pulse space-y-8 motion-reduce:animate-none"
      role="status"
    >
      <span className="sr-only">Loading return review</span>
      <div className="h-11 w-56 rounded-lg bg-surface-strong" />
      <div className="h-5 w-full max-w-xl rounded bg-surface-strong" />
      <div className="h-44 rounded-[18px] bg-surface" />
      <div className="h-64 rounded-[18px] bg-surface" />
    </div>
  );
}

export function ReviewStep() {
  const router = useRouter();
  const { workspace, hydrated, dispatch } = useReturnStore();
  const [message, setMessage] = useState<string | null>(null);
  const [isFinishing, startTransition] = useTransition();

  if (!hydrated) {
    return <ReviewLoadingState />;
  }

  const taxReturn = workspace.return;
  const blockers = selectReturnBlockers(workspace);
  const pendingProposals = selectPendingProposals(workspace);
  const confirmedSections = new Set(taxReturn.review.confirmedSections);
  const allConfirmed = selectHasRequiredReviewConfirmations(workspace);
  const missingConfirmationCount = confirmationSections.filter(
    ({ id }) => !confirmedSections.has(id),
  ).length;
  const canFinish =
    blockers.length === 0 && pendingProposals.length === 0 && allConfirmed;
  const finishHelp = canFinish
    ? "All review items and confirmations are complete."
    : [
        blockers.length > 0
          ? `${blockers.length} review ${blockers.length === 1 ? "item needs" : "items need"} attention.`
          : null,
        pendingProposals.length > 0
          ? `${pendingProposals.length} agent ${pendingProposals.length === 1 ? "suggestion needs" : "suggestions need"} a decision.`
          : null,
        missingConfirmationCount > 0
          ? `${missingConfirmationCount} review ${missingConfirmationCount === 1 ? "confirmation remains" : "confirmations remain"}.`
          : null,
      ]
        .filter(Boolean)
        .join(" ");

  function setConfirmation(section: ReviewSection, confirmed: boolean) {
    setMessage(null);
    try {
      dispatch({
        type: "set_review_section",
        expectedRevision: workspace.return.revision,
        section,
        confirmed,
      });
    } catch (error) {
      setMessage(errorMessage(error));
    }
  }

  function finishReview() {
    if (!canFinish) {
      setMessage(
        "Resolve every review item, decide each pending suggestion, and complete all three confirmations before finishing.",
      );
      return;
    }

    setMessage(null);
    startTransition(() => {
      try {
        let next = workspace;
        for (const { id } of confirmationSections) {
          next = dispatch({
            type: "set_review_section",
            expectedRevision: next.return.revision,
            section: id,
            confirmed: true,
          });
        }
        next = dispatch({
          type: "mark_reviewed",
          expectedRevision: next.return.revision,
        });
        next = dispatch({
          type: "set_status",
          expectedRevision: next.return.revision,
          status: "complete",
        });
        router.push("/return/summary");
      } catch (error) {
        setMessage(errorMessage(error));
      }
    });
  }

  return (
    <div className="mx-auto w-full max-w-3xl text-ink">
      <header className="max-w-2xl">
        <h1 className="font-display text-balance text-[36px] font-extrabold leading-[1.05] tracking-[-0.03em] sm:text-[46px]">
          Review your return
        </h1>
        <p className="mt-4 text-pretty text-base leading-7 text-ink-secondary sm:text-lg">
          Check the information that will be used for your 2025 federal
          estimate. Nothing here is filed or sent anywhere.
        </p>
      </header>

      {blockers.length > 0 ? (
        <section
          className="mt-8 rounded-[18px] bg-danger-soft p-5 sm:p-6"
          aria-labelledby="review-items-heading"
        >
          <div className="flex items-start gap-3">
            <WarningCircle
              size={24}
              weight="regular"
              className="mt-0.5 shrink-0 text-danger"
              aria-hidden="true"
            />
            <div className="min-w-0 flex-1">
              <h2
                id="review-items-heading"
                className="text-balance font-display text-lg font-bold text-ink"
              >
                A few items still need attention
              </h2>
              <ul className="mt-3 space-y-3">
                {blockers.map((blocker) => {
                  const href =
                    blocker.section === "documents"
                      ? "/return/documents"
                      : blocker.section === "income"
                      ? "/return/income"
                      : "/return/basics";
                  return (
                    <li
                      key={`${blocker.code}-${blocker.path}`}
                      className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between sm:gap-4"
                    >
                      <span className="text-sm leading-6 text-ink-secondary">
                        {blocker.message}
                      </span>
                      <Link
                        href={href}
                        className={`${editLinkClass} -ml-3 w-fit shrink-0`}
                        aria-label={`Edit review item: ${blocker.message}`}
                      >
                        Edit
                        <PencilSimple size={18} aria-hidden="true" />
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>
        </section>
      ) : (
        <div className="mt-8 flex items-start gap-3 rounded-[18px] bg-success-soft p-5 sm:p-6">
          <CheckCircle
            size={24}
            className="mt-0.5 shrink-0 text-success"
            aria-hidden="true"
          />
          <div>
            <p className="font-medium">
              Everything in the supported scope is complete.
            </p>
            <p className="mt-1 text-sm leading-6 text-ink-secondary">
              Review the values and confirmations below before finishing.
            </p>
          </div>
        </div>
      )}

      {pendingProposals.length > 0 ? (
        <section
          className="mt-4 rounded-[18px] bg-warning-soft p-5 sm:p-6"
          aria-labelledby="pending-suggestions-heading"
        >
          <div className="flex items-start gap-3">
            <Info
              size={24}
              className="mt-0.5 shrink-0 text-warning"
              aria-hidden="true"
            />
            <div className="min-w-0 flex-1">
              <h2
                id="pending-suggestions-heading"
                className="font-display text-lg font-bold tracking-[-0.01em]"
              >
                {pendingProposals.length} agent suggestion
                {pendingProposals.length === 1 ? " is" : "s are"} waiting
              </h2>
              <p className="mt-1 text-sm leading-6 text-ink-secondary">
                Accept or reject every suggestion before finishing the review.
              </p>
              <Link
                href="/return/documents"
                className={`${editLinkClass} -ml-3 mt-2 w-fit`}
              >
                Review suggestions
                <PencilSimple size={18} aria-hidden="true" />
              </Link>
            </div>
          </div>
        </section>
      ) : null}

      <div className="mt-12 border-t border-border">
        <section className="py-8" aria-labelledby="filing-heading">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 id="filing-heading" className="font-display text-xl font-bold tracking-[-0.01em]">
                Filing and basic information
              </h2>
              <p className="mt-1 text-sm leading-6 text-ink-secondary">
                {filingStatusLabel(taxReturn.household.filingStatus)}
              </p>
            </div>
            <Link
              href="/return/basics"
              className={editLinkClass}
              aria-label="Edit filing and basic information"
            >
              Edit
              <PencilSimple size={18} aria-hidden="true" />
            </Link>
          </div>
          <dl className="mt-5 grid gap-4 rounded-[14px] bg-surface p-4 sm:grid-cols-2 sm:p-5">
            <div>
              <dt className="text-sm text-ink-tertiary">Taxpayer</dt>
              <dd className="mt-1 break-words font-medium">
                {taxReturn.household.taxpayerName || "Not entered"}
              </dd>
            </div>
            {taxReturn.household.filingStatus ===
            "married_filing_jointly" ? (
              <div>
                <dt className="text-sm text-ink-tertiary">Spouse</dt>
                <dd className="mt-1 break-words font-medium">
                  {taxReturn.household.spouseName || "Not entered"}
                </dd>
              </div>
            ) : null}
          </dl>
        </section>

        <section
          className="border-t border-border py-8"
          aria-labelledby="w2-heading"
        >
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 id="w2-heading" className="font-display text-xl font-bold tracking-[-0.01em]">
                W-2 wages
              </h2>
              <p className="mt-1 text-sm leading-6 text-ink-secondary">
                {taxReturn.income.w2s.length} W-2
                {taxReturn.income.w2s.length === 1 ? "" : "s"} entered
              </p>
            </div>
            <Link
              href="/return/income"
              className={editLinkClass}
              aria-label="Edit W-2 wages"
            >
              Edit
              <PencilSimple size={18} aria-hidden="true" />
            </Link>
          </div>
          {taxReturn.income.w2s.length > 0 ? (
            <div className="mt-5 space-y-3">
              {taxReturn.income.w2s.map((w2) => (
                <dl
                  key={w2.id}
                  className="grid gap-3 rounded-[14px] bg-surface p-4 sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:items-center sm:gap-6 sm:p-5"
                >
                  <div className="min-w-0">
                    <dt className="sr-only">Employer</dt>
                    <dd className="break-words font-medium">
                      {w2.employerName || "Employer not entered"}
                    </dd>
                    <dd className="mt-1 text-sm text-ink-tertiary">
                      {w2.owner === "spouse" ? "Spouse" : "Taxpayer"}
                    </dd>
                  </div>
                  <div className="sm:text-right">
                    <dt className="text-sm text-ink-tertiary">Box 1 wages</dt>
                    <dd className="mt-1 break-all font-mono tabular-nums">
                      {money(w2.box1WagesCents)}
                    </dd>
                  </div>
                  <div className="sm:text-right">
                    <dt className="text-sm text-ink-tertiary">Box 2 withheld</dt>
                    <dd className="mt-1 break-all font-mono tabular-nums">
                      {money(w2.box2FederalIncomeTaxWithheldCents)}
                    </dd>
                  </div>
                </dl>
              ))}
            </div>
          ) : (
            <p className="mt-5 rounded-[14px] bg-surface p-4 text-sm leading-6 text-ink-secondary">
              No W-2 wages have been entered.
            </p>
          )}
        </section>

        <section
          className="border-t border-border py-8"
          aria-labelledby="interest-heading"
        >
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 id="interest-heading" className="font-display text-xl font-bold tracking-[-0.01em]">
                Taxable interest
              </h2>
              <p className="mt-1 text-sm leading-6 text-ink-secondary">
                {taxReturn.income.interest.length} source
                {taxReturn.income.interest.length === 1 ? "" : "s"} entered
              </p>
            </div>
            <Link
              href="/return/income"
              className={editLinkClass}
              aria-label="Edit taxable interest"
            >
              Edit
              <PencilSimple size={18} aria-hidden="true" />
            </Link>
          </div>
          {taxReturn.income.interest.length > 0 ? (
            <div className="mt-5 space-y-3">
              {taxReturn.income.interest.map((interest) => (
                <dl
                  key={interest.id}
                  className="grid gap-3 rounded-[14px] bg-surface p-4 sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:items-center sm:gap-6 sm:p-5"
                >
                  <div className="min-w-0">
                    <dt className="sr-only">Payer</dt>
                    <dd className="break-words font-medium">
                      {interest.payerName || "Payer not entered"}
                    </dd>
                    <dd className="mt-1 text-sm text-ink-tertiary">
                      {interest.owner === "spouse" ? "Spouse" : "Taxpayer"}
                    </dd>
                  </div>
                  <div className="sm:text-right">
                    <dt className="text-sm text-ink-tertiary">Box 1 interest</dt>
                    <dd className="mt-1 break-all font-mono tabular-nums">
                      {money(interest.box1TaxableInterestCents)}
                    </dd>
                  </div>
                  <div className="sm:text-right">
                    <dt className="text-sm text-ink-tertiary">Box 4 withheld</dt>
                    <dd className="mt-1 break-all font-mono tabular-nums">
                      {money(interest.box4FederalIncomeTaxWithheldCents)}
                    </dd>
                  </div>
                </dl>
              ))}
            </div>
          ) : (
            <p className="mt-5 rounded-[14px] bg-surface p-4 text-sm leading-6 text-ink-secondary">
              No taxable interest has been entered.
            </p>
          )}
        </section>

        <section
          className="border-t border-border py-8"
          aria-labelledby="documents-heading"
        >
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 id="documents-heading" className="font-display text-xl font-bold tracking-[-0.01em]">
                Source documents
              </h2>
              <p className="mt-1 text-sm leading-6 text-ink-secondary">
                {workspace.documents.length} document
                {workspace.documents.length === 1 ? "" : "s"} saved with this
                return
              </p>
            </div>
            <Link
              href="/return/documents"
              className={editLinkClass}
              aria-label="Edit source documents"
            >
              Edit
              <PencilSimple size={18} aria-hidden="true" />
            </Link>
          </div>
          {workspace.documents.length > 0 ? (
            <ul className="mt-5 space-y-2">
              {workspace.documents.map((document) => (
                <li
                  key={document.id}
                  className="grid min-h-14 grid-cols-[22px_minmax(0,1fr)] items-center gap-3 rounded-[14px] bg-surface px-4 py-3 sm:grid-cols-[22px_minmax(0,1fr)_auto]"
                >
                  <FileText
                    size={22}
                    className="shrink-0 text-ink-secondary"
                    aria-hidden="true"
                  />
                  <span className="min-w-0 flex-1 break-words text-sm font-medium">
                    {document.fileName}
                  </span>
                  <span className="col-start-2 text-sm text-ink-tertiary sm:col-start-3 sm:shrink-0 sm:text-right">
                    {documentStatusLabel(document)}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-5 rounded-[14px] bg-surface p-4 text-sm leading-6 text-ink-secondary">
              No source documents were added. Manual entries are still valid.
            </p>
          )}
        </section>

        <section
          className="border-t border-border py-8"
          aria-labelledby="scope-heading"
        >
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 id="scope-heading" className="font-display text-xl font-bold tracking-[-0.01em]">
                Supported-scope answers
              </h2>
              <p className="mt-1 text-sm leading-6 text-ink-secondary">
                These answers determine whether the alpha can calculate this
                return.
              </p>
            </div>
            <Link
              href="/return/basics"
              className={editLinkClass}
              aria-label="Edit supported-scope answers"
            >
              Edit
              <PencilSimple size={18} aria-hidden="true" />
            </Link>
          </div>
          <dl className="mt-5 grid gap-x-8 gap-y-5 rounded-[14px] bg-surface p-4 sm:grid-cols-2 sm:p-5">
            <div>
              <dt className="text-sm leading-5 text-ink-tertiary">
                Can be claimed as a dependent
              </dt>
              <dd className="mt-1 font-medium">
                {answer(taxReturn.scope.canBeClaimedAsDependent)}
              </dd>
            </div>
            <div>
              <dt className="text-sm leading-5 text-ink-tertiary">
                Taxpayer is 65 or older or blind
              </dt>
              <dd className="mt-1 font-medium">
                {answer(taxReturn.scope.taxpayerIs65OrOlderOrBlind)}
              </dd>
            </div>
            {taxReturn.household.filingStatus ===
            "married_filing_jointly" ? (
              <div>
                <dt className="text-sm leading-5 text-ink-tertiary">
                  Spouse is 65 or older or blind
                </dt>
                <dd className="mt-1 font-medium">
                  {answer(taxReturn.scope.spouseIs65OrOlderOrBlind)}
                </dd>
              </div>
            ) : null}
            <div>
              <dt className="text-sm leading-5 text-ink-tertiary">
                Credits, special deductions, other income, or other taxes
              </dt>
              <dd className="mt-1 font-medium">
                {answer(taxReturn.scope.hasUnsupportedTaxSituations)}
              </dd>
            </div>
          </dl>
        </section>
      </div>

      <section
        className="mt-4 rounded-[18px] border border-border/70 bg-surface p-5 sm:p-7"
        aria-labelledby="confirm-heading"
      >
        <div className="flex items-start gap-3">
          <ListChecks
            size={24}
            className="mt-0.5 shrink-0 text-primary"
            aria-hidden="true"
          />
          <div>
            <h2 id="confirm-heading" className="font-display text-xl font-bold tracking-[-0.01em]">
              Confirm your review
            </h2>
            <p className="mt-1 text-sm leading-6 text-ink-secondary">
              These confirmations record what you checked. They do not file a
              tax return.
            </p>
          </div>
        </div>

        <fieldset className="mt-5 space-y-2">
          <legend className="sr-only">Review confirmations</legend>
          {confirmationSections.map(({ id, label }) => (
            <label
              key={id}
              className="flex min-h-12 cursor-pointer items-start gap-3 rounded-[12px] px-3 py-3 transition-colors duration-180 hover:bg-surface-strong"
            >
              <input
                type="checkbox"
                checked={confirmedSections.has(id)}
                onChange={(event) => setConfirmation(id, event.target.checked)}
                className="mt-0.5 h-5 w-5 shrink-0 cursor-pointer accent-primary outline-none focus-visible:ring-4 focus-visible:ring-focus-ring"
              />
              <span className="text-sm leading-6 text-ink">{label}</span>
            </label>
          ))}
        </fieldset>
      </section>

      {message ? (
        <div
          role="alert"
          className="mt-5 flex items-start gap-3 rounded-[12px] bg-danger-soft p-4 text-sm leading-6 text-danger"
        >
          <WarningCircle
            size={20}
            className="mt-0.5 shrink-0"
            aria-hidden="true"
          />
          <span>{message}</span>
        </div>
      ) : null}

      <div className="mt-8 flex flex-col-reverse gap-3 border-t border-border pt-8 sm:flex-row sm:items-center sm:justify-between">
        <p
          id="finish-review-help"
          className="max-w-md text-sm leading-6 text-ink-tertiary"
        >
          {finishHelp} This alpha is an educational estimate and does not file
          a return.
        </p>
        <button
          type="button"
          onClick={finishReview}
          disabled={isFinishing}
          aria-disabled={!canFinish || undefined}
          aria-describedby="finish-review-help"
          className={`${primaryButtonClass} w-full sm:w-auto`}
        >
          {isFinishing ? "Finishing review" : "Finish review"}
          <CheckCircle size={20} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
