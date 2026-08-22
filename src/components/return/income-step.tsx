"use client";

import {
  ArrowLeftIcon,
  ArrowRightIcon,
  BankIcon,
  BriefcaseIcon,
  InfoIcon,
  PencilSimpleIcon,
  PlusIcon,
  TrashIcon,
  WarningCircleIcon,
} from "@phosphor-icons/react";
import Link from "next/link";
import { useState } from "react";

import type {
  InterestIncome,
  InterestSourceKind,
  PersonRole,
  W2Income,
} from "../../domain/tax-return";
import { formatMoneyCents } from "../../lib/money-input";
import { useReturnStore } from "../../stores/return-store-context";
import {
  IncomeInterestForm,
  IncomeW2Form,
  type InterestFormValue,
  type W2FormValue,
} from "./income-entry-form";
import { AgentPanel } from "./agent-panel";

type EditorState =
  | { kind: "w2"; id?: string; baseRevision: number }
  | { kind: "interest"; id?: string; baseRevision: number }
  | null;

type RemovalState =
  | { kind: "w2"; id: string; baseRevision: number }
  | { kind: "interest"; id: string; baseRevision: number }
  | null;

const secondaryButtonClassName =
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-full border border-border-strong bg-surface px-5 text-[15px] font-semibold text-ink transition-colors hover:border-primary hover:bg-background focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-focus-ring active:translate-y-px";
const rowActionClassName =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-3 text-sm font-medium text-ink-secondary transition-colors hover:bg-surface-strong hover:text-ink focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-focus-ring active:translate-y-px";
const removeActionClassName =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-3 text-sm font-medium text-danger transition-colors hover:bg-danger-soft focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-focus-ring active:translate-y-px";

function ownerLabel(
  owner: PersonRole,
  taxpayerName: string,
  spouseName?: string,
): string {
  if (owner === "spouse") {
    return spouseName?.trim() || "Spouse";
  }
  return taxpayerName.trim() || "Taxpayer";
}

function sourceKindLabel(sourceKind: InterestSourceKind): string {
  if (sourceKind === "1099-int") {
    return "Form 1099-INT";
  }
  if (sourceKind === "interest-statement") {
    return "Interest statement";
  }
  return "Manual entry";
}

function EmptyIncomeState({
  icon,
  title,
  explanation,
}: {
  icon: "w2" | "interest";
  title: string;
  explanation: string;
}) {
  return (
    <div className="flex flex-col items-start gap-4 rounded-[18px] bg-surface p-6 sm:flex-row sm:items-center">
      <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-primary-soft text-primary">
        {icon === "w2" ? (
          <BriefcaseIcon size={24} weight="regular" aria-hidden="true" />
        ) : (
          <BankIcon size={24} weight="regular" aria-hidden="true" />
        )}
      </span>
      <div className="space-y-1">
        <h3 className="font-semibold text-ink">{title}</h3>
        <p className="max-w-[58ch] text-sm leading-6 text-ink-secondary">
          {explanation}
        </p>
      </div>
    </div>
  );
}

interface RowActionsProps {
  kind: "w2" | "interest";
  id: string;
  label: string;
  removal: RemovalState;
  onEdit(): void;
  onStartRemove(): void;
  onCancelRemove(): void;
  onConfirmRemove(): void;
}

function RowActions({
  kind,
  id,
  label,
  removal,
  onEdit,
  onStartRemove,
  onCancelRemove,
  onConfirmRemove,
}: RowActionsProps) {
  const isConfirming = removal?.kind === kind && removal.id === id;
  const removeButtonId = `remove-${kind}-${id}`;

  if (isConfirming) {
    return (
      <div className="mt-4 flex flex-col gap-3 rounded-[12px] bg-danger-soft p-4 sm:basis-full sm:flex-row sm:items-center">
        <p className="text-sm leading-6 text-ink sm:mr-auto">
          Remove {label}? This change will be recorded in return history.
        </p>
        <button
          id={`confirm-remove-${kind}-${id}`}
          type="button"
          className="inline-flex min-h-11 items-center justify-center rounded-full bg-danger px-4 text-sm font-medium text-on-primary transition-colors focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-focus-ring active:translate-y-px"
          onClick={onConfirmRemove}
          aria-label={`Remove ${label}`}
        >
          Remove
        </button>
        <button
          type="button"
          className="inline-flex min-h-11 items-center justify-center rounded-full border border-border-strong bg-background px-4 text-sm font-medium text-ink transition-colors hover:bg-surface-strong focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-focus-ring active:translate-y-px"
          onClick={() => {
            onCancelRemove();
            requestAnimationFrame(() =>
              document.getElementById(removeButtonId)?.focus(),
            );
          }}
        >
          Keep entry
        </button>
      </div>
    );
  }

  return (
    <div className="mt-3 flex flex-wrap gap-2 sm:mt-0 sm:justify-end">
      <button
        type="button"
        className={rowActionClassName}
        onClick={onEdit}
        aria-label={`Edit ${label}`}
      >
        <PencilSimpleIcon size={18} weight="regular" aria-hidden="true" />
        Edit
      </button>
      <button
        id={removeButtonId}
        type="button"
        className={removeActionClassName}
        aria-expanded="false"
        aria-label={`Remove ${label}`}
        onClick={onStartRemove}
      >
        <TrashIcon size={18} weight="regular" aria-hidden="true" />
        Remove
      </button>
    </div>
  );
}

function W2Row({
  entry,
  taxpayerName,
  spouseName,
  removal,
  onEdit,
  onStartRemove,
  onCancelRemove,
  onConfirmRemove,
}: {
  entry: W2Income;
  taxpayerName: string;
  spouseName?: string;
  removal: RemovalState;
  onEdit(): void;
  onStartRemove(): void;
  onCancelRemove(): void;
  onConfirmRemove(): void;
}) {
  return (
    <li
      id={`income-w2-${entry.id}`}
      tabIndex={-1}
      className="py-5 focus:outline-none focus:ring-4 focus:ring-focus-ring"
    >
      <div className="sm:flex sm:flex-wrap sm:items-start sm:justify-between sm:gap-6">
        <div className="min-w-0 space-y-2">
          <div>
            <h3 className="break-words font-semibold text-ink">
              {entry.employerName || "Unnamed employer"}
            </h3>
            <p className="mt-1 text-sm text-ink-secondary">
              {ownerLabel(entry.owner, taxpayerName, spouseName)}
            </p>
          </div>
          <dl className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
            <div>
              <dt className="text-ink-secondary">Box 1 wages</dt>
              <dd className="mt-0.5 font-mono tabular-nums text-ink">
                {formatMoneyCents(entry.box1WagesCents, { showCents: true })}
              </dd>
            </div>
            <div>
              <dt className="text-ink-secondary">Box 2 withheld</dt>
              <dd className="mt-0.5 font-mono tabular-nums text-ink">
                {formatMoneyCents(entry.box2FederalIncomeTaxWithheldCents, {
                  showCents: true,
                })}
              </dd>
            </div>
          </dl>
        </div>
        <RowActions
          kind="w2"
          id={entry.id}
          label={entry.employerName || "this W-2"}
          removal={removal}
          onEdit={onEdit}
          onStartRemove={onStartRemove}
          onCancelRemove={onCancelRemove}
          onConfirmRemove={onConfirmRemove}
        />
      </div>
    </li>
  );
}

function InterestRow({
  entry,
  taxpayerName,
  spouseName,
  removal,
  onEdit,
  onStartRemove,
  onCancelRemove,
  onConfirmRemove,
}: {
  entry: InterestIncome;
  taxpayerName: string;
  spouseName?: string;
  removal: RemovalState;
  onEdit(): void;
  onStartRemove(): void;
  onCancelRemove(): void;
  onConfirmRemove(): void;
}) {
  return (
    <li
      id={`income-interest-${entry.id}`}
      tabIndex={-1}
      className="py-5 focus:outline-none focus:ring-4 focus:ring-focus-ring"
    >
      <div className="sm:flex sm:flex-wrap sm:items-start sm:justify-between sm:gap-6">
        <div className="min-w-0 space-y-2">
          <div>
            <h3 className="break-words font-semibold text-ink">
              {entry.payerName || "Unnamed payer"}
            </h3>
            <p className="mt-1 text-sm text-ink-secondary">
              {ownerLabel(entry.owner, taxpayerName, spouseName)}. {sourceKindLabel(entry.sourceKind)}
            </p>
          </div>
          <dl className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
            <div>
              <dt className="text-ink-secondary">Taxable interest</dt>
              <dd className="mt-0.5 font-mono tabular-nums text-ink">
                {formatMoneyCents(entry.box1TaxableInterestCents, {
                  showCents: true,
                })}
              </dd>
            </div>
            <div>
              <dt className="text-ink-secondary">Federal withheld</dt>
              <dd className="mt-0.5 font-mono tabular-nums text-ink">
                {formatMoneyCents(entry.box4FederalIncomeTaxWithheldCents, {
                  showCents: true,
                })}
              </dd>
            </div>
          </dl>
        </div>
        <RowActions
          kind="interest"
          id={entry.id}
          label={entry.payerName || "this interest entry"}
          removal={removal}
          onEdit={onEdit}
          onStartRemove={onStartRemove}
          onCancelRemove={onCancelRemove}
          onConfirmRemove={onConfirmRemove}
        />
      </div>
    </li>
  );
}

export function IncomeStep() {
  const { workspace, hydrated, dispatch } = useReturnStore();
  const taxReturn = workspace.return;
  const [editor, setEditor] = useState<EditorState>(null);
  const [removal, setRemoval] = useState<RemovalState>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const pendingProposalCount = workspace.proposals.filter(
    (proposal) => proposal.status === "pending",
  ).length;

  if (!hydrated) {
    return (
      <div
        className="mx-auto w-full max-w-3xl space-y-4"
        aria-busy="true"
        aria-live="polite"
      >
        <h1 className="font-display text-balance text-[36px] font-extrabold leading-[1.05] tracking-[-0.03em] text-ink sm:text-[46px]">
          Add your income
        </h1>
        <p className="text-base text-ink-secondary">
          Loading income saved on this device.
        </p>
      </div>
    );
  }

  const editingW2 =
    editor?.kind === "w2" && editor.id
      ? taxReturn.income.w2s.find((entry) => entry.id === editor.id)
      : undefined;
  const editingInterest =
    editor?.kind === "interest" && editor.id
      ? taxReturn.income.interest.find((entry) => entry.id === editor.id)
      : undefined;

  function beginRemoval(nextRemoval: Exclude<RemovalState, null>) {
    setRemoval(nextRemoval);
    setActionError(null);
    requestAnimationFrame(() =>
      document
        .getElementById(`confirm-remove-${nextRemoval.kind}-${nextRemoval.id}`)
        ?.focus(),
    );
  }

  function saveW2(value: W2FormValue) {
    if (editor?.kind !== "w2") {
      return;
    }
    try {
      const savedId = editor.id;
      const nextWorkspace = editor.id
        ? dispatch({
            type: "update_w2",
            expectedRevision: editor.baseRevision,
            id: editor.id,
            changes: value,
          })
        : dispatch({
            type: "add_w2",
            expectedRevision: editor.baseRevision,
            w2: value,
          });
      const nextId = savedId ?? nextWorkspace.return.income.w2s.at(-1)?.id;
      setEditor(null);
      setActionError(null);
      if (nextId) {
        requestAnimationFrame(() =>
          document.getElementById(`income-w2-${nextId}`)?.focus(),
        );
      }
    } catch {
      setActionError(
        "This W-2 was not saved because the return changed in another view. Review the latest income and try again.",
      );
    }
  }

  function saveInterest(value: InterestFormValue) {
    if (editor?.kind !== "interest") {
      return;
    }
    try {
      const savedId = editor.id;
      const nextWorkspace = editor.id
        ? dispatch({
            type: "update_interest",
            expectedRevision: editor.baseRevision,
            id: editor.id,
            changes: value,
          })
        : dispatch({
            type: "add_interest",
            expectedRevision: editor.baseRevision,
            interest: value,
          });
      const nextId =
        savedId ?? nextWorkspace.return.income.interest.at(-1)?.id;
      setEditor(null);
      setActionError(null);
      if (nextId) {
        requestAnimationFrame(() =>
          document.getElementById(`income-interest-${nextId}`)?.focus(),
        );
      }
    } catch {
      setActionError(
        "This interest entry was not saved because the return changed in another view. Review the latest income and try again.",
      );
    }
  }

  function confirmRemoval(target: Exclude<RemovalState, null>) {
    try {
      dispatch(
        target.kind === "w2"
          ? {
              type: "remove_w2",
              expectedRevision: target.baseRevision,
              id: target.id,
            }
          : {
              type: "remove_interest",
              expectedRevision: target.baseRevision,
              id: target.id,
            },
      );
      if (editor?.id === target.id) {
        setEditor(null);
      }
      setRemoval(null);
      setActionError(null);
      requestAnimationFrame(() =>
        document.getElementById(`${target.kind}-heading`)?.focus(),
      );
    } catch {
      setActionError(
        "That entry could not be removed because the return changed. Review the list and try again.",
      );
    }
  }

  return (
    <div className="mx-auto w-full max-w-3xl space-y-10">
      <header className="space-y-3">
        <h1 className="font-display text-balance text-[36px] font-extrabold leading-[1.05] tracking-[-0.03em] text-ink sm:text-[46px]">
          Add your income
        </h1>
        <p className="max-w-[62ch] text-pretty text-base leading-7 text-ink-secondary sm:text-lg">
          Enter each 2025 W-2 and taxable interest source. You can do this
          manually even if you have not uploaded documents.
        </p>
      </header>

      {taxReturn.household.filingStatus === null ? (
        <div className="flex gap-3 rounded-[14px] bg-warning-soft p-4 text-sm leading-6 text-ink">
          <WarningCircleIcon
            className="mt-0.5 shrink-0 text-warning"
            size={20}
            weight="regular"
            aria-hidden="true"
          />
          <p>
            Choose a filing status in{" "}
            <Link
              href="/return/basics"
              className="font-medium text-primary underline underline-offset-4 focus-visible:rounded-sm focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-focus-ring"
            >
              Basics
            </Link>{" "}
            so Zenzei can calculate the right standard deduction.
          </p>
        </div>
      ) : null}

      {pendingProposalCount > 0 ? (
        <div className="flex gap-3 rounded-[14px] bg-primary-soft p-4 text-sm leading-6 text-ink">
          <InfoIcon
            className="mt-0.5 shrink-0 text-primary"
            size={20}
            weight="regular"
            aria-hidden="true"
          />
          <p>
            {pendingProposalCount === 1
              ? "One document suggestion is waiting in the agent panel. Review it before adding the same income manually."
              : `${pendingProposalCount} document suggestions are waiting in the agent panel. Review them before adding the same income manually.`}
          </p>
        </div>
      ) : null}

      <section aria-labelledby="w2-heading" className="space-y-5 border-t border-border pt-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <h2
              id="w2-heading"
              tabIndex={-1}
              className="font-display text-[28px] font-bold leading-[1.12] tracking-[-0.02em] text-ink outline-none sm:text-[32px]"
            >
              W-2 wages
            </h2>
            <p className="text-sm leading-6 text-ink-secondary">
              Add every W-2 received by the taxpayer or spouse.
            </p>
          </div>
          <button
            type="button"
            className={secondaryButtonClassName}
            onClick={() => {
              setEditor({
                kind: "w2",
                baseRevision: workspace.return.revision,
              });
              setRemoval(null);
              setActionError(null);
            }}
          >
            <PlusIcon size={19} weight="regular" aria-hidden="true" />
            Add W-2
          </button>
        </div>

        {editor?.kind === "w2" ? (
          <IncomeW2Form
            key={editor.id ?? "new-w2"}
            entry={editingW2}
            filingStatus={taxReturn.household.filingStatus}
            onSave={saveW2}
            onCancel={() => setEditor(null)}
          />
        ) : null}

        {taxReturn.income.w2s.length === 0 ? (
          <EmptyIncomeState
            icon="w2"
            title="No W-2s added yet"
            explanation="Use Add W-2 to enter one manually, or accept a complete document suggestion from the agent panel."
          />
        ) : (
          <ul className="divide-y divide-border border-y border-border">
            {taxReturn.income.w2s.map((entry) => (
              <W2Row
                key={entry.id}
                entry={entry}
                taxpayerName={taxReturn.household.taxpayerName}
                spouseName={taxReturn.household.spouseName}
                removal={removal}
                onEdit={() => {
                  setEditor({
                    kind: "w2",
                    id: entry.id,
                    baseRevision: workspace.return.revision,
                  });
                  setRemoval(null);
                  setActionError(null);
                }}
                onStartRemove={() =>
                  beginRemoval({
                    kind: "w2",
                    id: entry.id,
                    baseRevision: workspace.return.revision,
                  })
                }
                onCancelRemove={() => setRemoval(null)}
                onConfirmRemove={() =>
                  removal?.kind === "w2" && removal.id === entry.id
                    ? confirmRemoval(removal)
                    : undefined
                }
              />
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="interest-heading" className="space-y-5 border-t border-border pt-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <h2
              id="interest-heading"
              tabIndex={-1}
              className="font-display text-[28px] font-bold leading-[1.12] tracking-[-0.02em] text-ink outline-none sm:text-[32px]"
            >
              Taxable interest
            </h2>
            <p className="text-sm leading-6 text-ink-secondary">
              Include taxable interest from each bank or payer.
            </p>
          </div>
          <button
            type="button"
            className={secondaryButtonClassName}
            onClick={() => {
              setEditor({
                kind: "interest",
                baseRevision: workspace.return.revision,
              });
              setRemoval(null);
              setActionError(null);
            }}
          >
            <PlusIcon size={19} weight="regular" aria-hidden="true" />
            Add interest
          </button>
        </div>

        {editor?.kind === "interest" ? (
          <IncomeInterestForm
            key={editor.id ?? "new-interest"}
            entry={editingInterest}
            filingStatus={taxReturn.household.filingStatus}
            onSave={saveInterest}
            onCancel={() => setEditor(null)}
          />
        ) : null}

        {taxReturn.income.interest.length === 0 ? (
          <EmptyIncomeState
            icon="interest"
            title="No taxable interest added yet"
            explanation="Use Add interest for a manual entry. Enter zero withholding when Box 4 is blank."
          />
        ) : (
          <ul className="divide-y divide-border border-y border-border">
            {taxReturn.income.interest.map((entry) => (
              <InterestRow
                key={entry.id}
                entry={entry}
                taxpayerName={taxReturn.household.taxpayerName}
                spouseName={taxReturn.household.spouseName}
                removal={removal}
                onEdit={() => {
                  setEditor({
                    kind: "interest",
                    id: entry.id,
                    baseRevision: workspace.return.revision,
                  });
                  setRemoval(null);
                  setActionError(null);
                }}
                onStartRemove={() =>
                  beginRemoval({
                    kind: "interest",
                    id: entry.id,
                    baseRevision: workspace.return.revision,
                  })
                }
                onCancelRemove={() => setRemoval(null)}
                onConfirmRemove={() =>
                  removal?.kind === "interest" && removal.id === entry.id
                    ? confirmRemoval(removal)
                    : undefined
                }
              />
            ))}
          </ul>
        )}
      </section>

      {actionError ? (
        <p role="alert" className="text-sm leading-6 text-danger">
          {actionError}
        </p>
      ) : null}

      <div className="no-print border-t border-border pt-8 min-[1100px]:hidden">
        <AgentPanel titleId="agent-title-income-mobile" />
      </div>

      <nav
        aria-label="Income step actions"
        className="flex flex-col-reverse gap-3 border-t border-border pt-8 sm:flex-row sm:items-center sm:justify-between"
      >
        <Link href="/return/basics" className={secondaryButtonClassName}>
          <ArrowLeftIcon size={20} weight="regular" aria-hidden="true" />
          Back to Basics
        </Link>
        <Link
          href="/return/review"
          className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-primary px-6 text-[15px] font-semibold text-on-primary shadow-[var(--shadow-primary-strong)] transition-colors hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-focus-ring active:translate-y-px dark:shadow-none"
        >
          Continue to Review
          <ArrowRightIcon size={20} weight="regular" aria-hidden="true" />
        </Link>
      </nav>
    </div>
  );
}
