"use client";

import {
  ArrowCounterClockwise,
  ArrowRight,
  CheckCircle,
  Info,
  PencilSimple,
  Printer,
  WarningCircle,
} from "@phosphor-icons/react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { calculateFederalTax2025 } from "@/domain/tax/calculate";
import type { FederalTaxResult } from "@/domain/tax/types";
import {
  selectFederalTaxInput,
  selectHasRequiredReviewConfirmations,
  selectPendingProposals,
  selectReturnBlockers,
} from "@/domain/tax-return/selectors";
import { useReturnStore } from "@/stores/return-store-context";

const primaryButtonClass =
  "inline-flex min-h-12 items-center justify-center gap-2 whitespace-nowrap rounded-full bg-primary px-6 text-[15px] font-semibold text-on-primary outline-none shadow-[var(--shadow-primary-strong)] transition-[background-color,transform,opacity] duration-150 hover:bg-primary-hover focus-visible:ring-4 focus-visible:ring-focus-ring active:translate-y-px dark:shadow-none";

const secondaryButtonClass =
  "inline-flex min-h-12 items-center justify-center gap-2 whitespace-nowrap rounded-full border border-border-strong bg-surface px-6 text-[15px] font-semibold text-ink outline-none transition-[background-color,border-color,transform] duration-150 hover:border-primary hover:bg-background focus-visible:ring-4 focus-visible:ring-focus-ring active:translate-y-px";

const ledgerEditClass =
  "inline-flex min-h-11 min-w-11 items-center justify-center rounded-full text-primary outline-none transition-colors duration-180 hover:bg-primary-soft focus-visible:ring-4 focus-visible:ring-focus-ring print:hidden";

function money(cents: number): string {
  const hasCents = Math.abs(cents) % 100 !== 0;
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: hasCents ? 2 : 0,
    maximumFractionDigits: hasCents ? 2 : 0,
  }).format(cents / 100);
}

function resultPresentation(result: FederalTaxResult) {
  if (result.outcome.kind === "refund") {
    return {
      label: "estimated refund",
      ledgerLabel: "Estimated refund",
      amountCents: result.refundCents,
    };
  }
  if (result.outcome.kind === "amount_owed") {
    return {
      label: "estimated amount owed",
      ledgerLabel: "Estimated amount owed",
      amountCents: result.amountOwedCents,
    };
  }
  return {
    label: "estimated balance",
    ledgerLabel: "Estimated balance",
    amountCents: 0,
  };
}

function methodLabel(method: FederalTaxResult["method"]): string {
  return method === "tax_table"
    ? "2025 tax table"
    : "2025 tax computation worksheet";
}

function SummaryLoadingState() {
  return (
    <div
      className="mx-auto w-full max-w-4xl animate-pulse space-y-8 motion-reduce:animate-none"
      role="status"
    >
      <span className="sr-only">Loading federal estimate</span>
      <div className="h-11 w-72 rounded-xl bg-surface-strong" />
      <div className="h-16 w-80 max-w-full rounded-xl bg-surface-strong" />
      <div className="h-80 rounded-[18px] bg-surface" />
    </div>
  );
}

function EditLedgerLink({ href, label }: { href: string; label: string }) {
  return (
    <Link href={href} className={ledgerEditClass} aria-label={label}>
      <PencilSimple size={20} aria-hidden="true" />
    </Link>
  );
}

export function SummaryStep() {
  const router = useRouter();
  const { workspace, hydrated, reset } = useReturnStore();

  if (!hydrated) {
    return <SummaryLoadingState />;
  }

  const blockers = selectReturnBlockers(workspace);
  const pendingProposals = selectPendingProposals(workspace);
  const input = selectFederalTaxInput(workspace);
  let result: FederalTaxResult | null = null;
  let calculationError: string | null = null;

  if (input) {
    try {
      result = calculateFederalTax2025(input);
    } catch (error) {
      calculationError =
        error instanceof Error
          ? error.message
          : "The federal estimate could not be calculated.";
    }
  }

  const isComplete =
    workspace.return.status === "complete" &&
    workspace.return.review.lastReviewedAt !== null &&
    selectHasRequiredReviewConfirmations(workspace) &&
    blockers.length === 0 &&
    pendingProposals.length === 0 &&
    result !== null;

  if (!isComplete || !result) {
    return (
      <div className="mx-auto w-full max-w-3xl text-ink">
        <div className="max-w-2xl">
          <h1 className="font-display text-balance text-[36px] font-extrabold leading-[1.05] tracking-[-0.03em] sm:text-[46px]">
            This summary is not ready yet
          </h1>
          <p className="mt-4 text-pretty text-base leading-7 text-ink-secondary sm:text-lg">
            Finish the supported-scope review before opening the federal
            estimate.
          </p>
        </div>

        <div className="mt-8 rounded-[18px] bg-warning-soft p-5 sm:p-6">
          <div className="flex items-start gap-3">
            <WarningCircle
              size={24}
              className="mt-0.5 shrink-0 text-warning"
              aria-hidden="true"
            />
            <div>
              <h2 className="text-lg font-semibold">Return review required</h2>
              <p className="mt-1 text-sm leading-6 text-ink-secondary">
                {calculationError
                  ? `${calculationError} Return to review and check the entered values.`
                  : pendingProposals.length > 0
                    ? "Decide every pending agent suggestion, resolve the review items, and finish the review."
                    : "Resolve the review items and complete the confirmations to continue."}
              </p>
            </div>
          </div>
        </div>

        <Link
          href="/return/review"
          className={`${primaryButtonClass} mt-8 w-full sm:w-auto`}
        >
          Return to review
          <ArrowRight size={20} aria-hidden="true" />
        </Link>
      </div>
    );
  }

  const presentation = resultPresentation(result);
  const filingStatus =
    result.filingStatus === "single" ? "Single" : "Married Filing Jointly";

  function printSummary() {
    window.print();
  }

  function resetReturn() {
    const confirmed = window.confirm(
      "Reset this return? This removes all saved return information and cannot be undone.",
    );
    if (!confirmed) {
      return;
    }
    reset();
    router.push("/return/documents");
  }

  return (
    <article className="mx-auto w-full max-w-4xl text-ink print:max-w-none">
      <header className="border-b border-border pb-8 sm:pb-10">
        <h1 className="font-display text-balance text-[36px] font-extrabold leading-[1.05] tracking-[-0.03em] sm:text-[46px]">
          Your federal estimate
        </h1>
        <div className="mt-6 flex flex-col gap-1 sm:flex-row sm:items-baseline sm:gap-4">
          <strong className="min-w-0 break-all font-mono text-[clamp(2.5rem,12vw,3.75rem)] font-semibold leading-none tracking-[-0.035em] text-primary tabular-nums">
            {money(presentation.amountCents)}
          </strong>
          <span className="text-xl font-medium sm:text-2xl">
            {presentation.label}
          </span>
        </div>
        <p className="mt-5 max-w-2xl text-pretty text-base leading-7 text-ink-secondary">
          Based on the information you reviewed. This is an educational
          estimate and your return has not been filed.
        </p>
      </header>

      <section className="py-8 sm:py-10" aria-labelledby="ledger-heading">
        <h2 id="ledger-heading" className="sr-only">
          Federal estimate calculation
        </h2>
        <dl>
          <div className="space-y-1 border-b border-border pb-6">
            <div className="grid min-h-14 grid-cols-[minmax(0,1fr)_minmax(0,0.8fr)_44px] items-center gap-2">
              <dt className="text-base text-ink-secondary sm:text-lg">
                Total income
              </dt>
              <dd className="min-w-0 justify-self-end break-all text-right font-mono text-base font-medium tabular-nums sm:text-lg">
                {money(result.totalIncomeCents)}
              </dd>
              <EditLedgerLink
                href="/return/income"
                label="Edit income used for total income"
              />
            </div>
            <div className="grid min-h-14 grid-cols-[minmax(0,1fr)_minmax(0,0.8fr)_44px] items-center gap-2">
              <dt className="text-base text-ink-secondary sm:text-lg">
                Standard deduction
              </dt>
              <dd className="min-w-0 justify-self-end break-all text-right font-mono text-base font-medium tabular-nums sm:text-lg">
                {money(-result.standardDeductionCents)}
              </dd>
              <EditLedgerLink
                href="/return/basics"
                label="Edit answers used for the standard deduction"
              />
            </div>
          </div>

          <div className="space-y-1 border-b border-border py-6">
            <div className="grid min-h-14 grid-cols-[minmax(0,1fr)_minmax(0,0.8fr)_44px] items-center gap-2">
              <dt className="text-base text-ink-secondary sm:text-lg">
                Taxable income
              </dt>
              <dd className="min-w-0 justify-self-end break-all text-right font-mono text-base font-medium tabular-nums sm:text-lg">
                {money(result.taxableIncomeCents)}
              </dd>
              <EditLedgerLink
                href="/return/income"
                label="Edit income used for taxable income"
              />
            </div>
            <div className="grid min-h-14 grid-cols-[minmax(0,1fr)_minmax(0,0.8fr)_44px] items-center gap-2">
              <dt className="text-base text-ink-secondary sm:text-lg">
                Federal income tax
              </dt>
              <dd className="min-w-0 justify-self-end break-all text-right font-mono text-base font-medium tabular-nums sm:text-lg">
                {money(result.taxCents)}
              </dd>
              <EditLedgerLink
                href="/return/income"
                label="Edit values used for federal income tax"
              />
            </div>
            <div className="grid min-h-14 grid-cols-[minmax(0,1fr)_minmax(0,0.8fr)_44px] items-center gap-2">
              <dt className="text-base text-ink-secondary sm:text-lg">
                Federal withholding
              </dt>
              <dd className="min-w-0 justify-self-end break-all text-right font-mono text-base font-medium tabular-nums sm:text-lg">
                {money(result.withholdingCents)}
              </dd>
              <EditLedgerLink
                href="/return/income"
                label="Edit federal withholding"
              />
            </div>
          </div>

          <div className="grid min-h-16 grid-cols-[minmax(0,1fr)_minmax(0,1fr)] items-center gap-4 pt-6">
            <dt className="text-lg font-semibold">
              {presentation.ledgerLabel}
            </dt>
            <dd className="min-w-0 justify-self-end break-all text-right font-mono text-xl font-semibold tabular-nums">
              {money(presentation.amountCents)}
            </dd>
          </div>
        </dl>
      </section>

      <section
        className="grid gap-6 rounded-[18px] bg-highlight-soft p-5 sm:grid-cols-2 sm:p-7"
        aria-labelledby="method-heading"
      >
        <div>
          <h2 id="method-heading" className="font-display text-xl font-bold tracking-[-0.01em]">
            How this was calculated
          </h2>
          <p className="mt-2 text-sm leading-6 text-ink-secondary">
            Source totals are rounded to whole dollars before the 2025 federal
            calculation.
          </p>
        </div>
        <dl className="grid gap-5 sm:grid-cols-2">
          <div>
            <dt className="text-sm text-ink-tertiary">Effective tax rate</dt>
            <dd className="mt-1 font-mono text-lg font-medium tabular-nums">
              {(result.effectiveTaxRateBasisPoints / 100).toFixed(2)}%
            </dd>
          </div>
          <div>
            <dt className="text-sm text-ink-tertiary">Method</dt>
            <dd className="mt-1 text-sm font-medium leading-6">
              {methodLabel(result.method)}
            </dd>
          </div>
        </dl>
      </section>

      {result.reviewWarnings.length > 0 ? (
        <section
          className="mt-8 rounded-[18px] bg-warning-soft p-5 sm:p-6"
          aria-labelledby="warnings-heading"
        >
          <div className="flex items-start gap-3">
            <WarningCircle
              size={24}
              className="mt-0.5 shrink-0 text-warning"
              aria-hidden="true"
            />
            <div>
              <h2 id="warnings-heading" className="font-display text-lg font-bold tracking-[-0.01em]">
                Items to review outside this estimate
              </h2>
              <ul className="mt-3 space-y-3 text-sm leading-6 text-ink-secondary">
                {result.reviewWarnings.map((warning) => (
                  <li key={warning.code}>{warning.message}</li>
                ))}
              </ul>
            </div>
          </div>
        </section>
      ) : null}

      <section className="mt-10" aria-labelledby="coverage-heading">
        <h2 id="coverage-heading" className="font-display text-xl font-bold tracking-[-0.01em]">
          What this estimate covers
        </h2>
        <ul className="mt-5 flex flex-wrap gap-2.5">
          {[
            filingStatus,
            "W-2 wages",
            "Taxable interest",
            "Standard deduction",
          ].map((item) => (
            <li
              key={item}
              className="inline-flex min-h-11 items-center gap-2 rounded-full border border-border bg-surface px-4 text-sm font-medium text-ink-secondary"
            >
              <CheckCircle
                size={18}
                weight="fill"
                className="shrink-0 text-success"
                aria-hidden="true"
              />
              {item}
            </li>
          ))}
        </ul>
        <div className="mt-6 flex items-start gap-3 rounded-[12px] bg-primary-soft p-4">
          <Info
            size={20}
            className="mt-0.5 shrink-0 text-primary"
            aria-hidden="true"
          />
          <p className="text-sm leading-6 text-ink-secondary">
            Scope: 2025 U.S. federal income tax only. This alpha supports
            Single or Married Filing Jointly returns with W-2 wages, taxable
            interest, and the standard deduction. It does not include
            dependents or credits you claim; other filing statuses; itemized or
            special deductions for qualified tips, qualified overtime, or
            car-loan interest; other income; Additional Medicare Tax; Net
            Investment Income Tax; state or other taxes; or e-filing. This is
            an educational estimate and does not file a return.
          </p>
        </div>
      </section>

      <section
        className="mt-10 border-t border-border pt-8"
        aria-labelledby="assumptions-heading"
      >
        <h2 id="assumptions-heading" className="font-display text-xl font-bold tracking-[-0.01em]">
          Calculation assumptions
        </h2>
        <ul className="mt-5 grid gap-x-8 gap-y-4 text-sm leading-6 text-ink-secondary sm:grid-cols-2">
          {result.assumptions.map((assumption) => (
            <li key={assumption} className="flex items-start gap-2">
              <CheckCircle
                size={18}
                className="mt-1 shrink-0 text-success"
                aria-hidden="true"
              />
              <span>{assumption}</span>
            </li>
          ))}
        </ul>
      </section>

      <div className="mt-10 flex flex-col gap-3 border-t border-border pt-8 print:hidden sm:flex-row sm:items-center">
        <Link
          href="/return/review"
          className={`${secondaryButtonClass} w-full sm:w-auto`}
        >
          Review return
          <ArrowRight size={20} aria-hidden="true" />
        </Link>
        <button
          type="button"
          onClick={printSummary}
          className={`${primaryButtonClass} w-full sm:ml-auto sm:w-auto`}
        >
          <Printer size={20} aria-hidden="true" />
          Print summary
        </button>
      </div>

      <div className="mt-8 border-t border-border pt-6 print:hidden">
        <button
          type="button"
          onClick={resetReturn}
          className="inline-flex min-h-11 items-center gap-2 rounded-full px-3 text-sm font-medium text-danger outline-none transition-colors duration-180 hover:bg-danger-soft focus-visible:ring-4 focus-visible:ring-focus-ring"
        >
          <ArrowCounterClockwise size={20} aria-hidden="true" />
          Reset return
        </button>
      </div>
    </article>
  );
}
