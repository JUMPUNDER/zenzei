"use client";

import {
  CheckCircleIcon,
  FileTextIcon,
  InfoIcon,
  ListChecksIcon,
  SparkleIcon,
  WarningCircleIcon,
} from "@phosphor-icons/react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";

import type { AgentChange, AgentProposal } from "../../domain/tax-return";
import {
  selectPendingProposals,
  selectReturnBlockers,
} from "../../domain/tax-return";
import { formatMoneyCents } from "../../lib/money-input";
import { useReturnStore } from "../../stores/return-store-context";
import { ActionButton } from "../ui/action";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function proposalRows(change: AgentChange) {
  if (!isRecord(change.proposedValue)) {
    return [
      ["Target field", change.path],
      ["Proposed value", String(change.proposedValue)],
    ] as const;
  }

  const value = change.proposedValue;
  const rows: Array<[string, string]> = [["Target field", change.path]];
  if (value.owner === "taxpayer" || value.owner === "spouse") {
    rows.push([
      "Owner",
      value.owner === "spouse" ? "Spouse" : "Taxpayer",
    ]);
  }
  if (typeof value.sourceKind === "string") {
    const sourceKind =
      value.sourceKind === "1099-int"
        ? "Form 1099-INT"
        : value.sourceKind === "interest-statement"
          ? "Interest statement"
          : value.sourceKind === "manual"
            ? "Manual entry"
            : value.sourceKind;
    rows.push(["Source kind", sourceKind]);
  }
  if (typeof value.employerName === "string") {
    rows.push(["Employer", value.employerName]);
  }
  if (typeof value.payerName === "string") {
    rows.push(["Payer", value.payerName]);
  }
  if (typeof value.box1WagesCents === "number") {
    rows.push(["W-2 Box 1 wages", formatMoneyCents(value.box1WagesCents)]);
  }
  if (typeof value.box2FederalIncomeTaxWithheldCents === "number") {
    rows.push([
      "W-2 Box 2 withholding",
      formatMoneyCents(value.box2FederalIncomeTaxWithheldCents),
    ]);
  }
  if (typeof value.box1TaxableInterestCents === "number") {
    rows.push([
      "Taxable interest",
      formatMoneyCents(value.box1TaxableInterestCents),
    ]);
  }
  if (typeof value.box4FederalIncomeTaxWithheldCents === "number") {
    rows.push([
      "Interest withholding",
      formatMoneyCents(value.box4FederalIncomeTaxWithheldCents),
    ]);
  }
  if (rows.length === 1) {
    rows.push(["Proposed value", JSON.stringify(value)]);
  }
  return rows;
}

function ProposalCard({
  proposal,
  onResolved,
}: {
  proposal: AgentProposal;
  onResolved(message: string): void;
}) {
  const { workspace, dispatch } = useReturnStore();
  const sourceNames = proposal.sourceDocumentIds
    .map(
      (id) =>
        workspace.documents.find((document) => document.id === id)?.fileName,
    )
    .filter((name): name is string => Boolean(name));

  function resolve(type: "accept_proposal" | "reject_proposal") {
    try {
      dispatch({
        type,
        expectedRevision: workspace.return.revision,
        id: proposal.id,
      });
      onResolved(
        type === "accept_proposal"
          ? `${proposal.title} was accepted. Values were added to the return and recorded in its audit history.`
          : `${proposal.title} was rejected and recorded in the return's audit history.`,
      );
    } catch (error) {
      onResolved(
        error instanceof Error
          ? error.message
          : "This proposal could not be updated. Review the return and try again.",
      );
    }
  }

  return (
    <section className="rounded-[18px] border border-border/70 bg-background p-5 sm:p-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="inline-flex items-center gap-1.5 rounded-full bg-warning-soft px-2.5 py-1 text-[13px] font-semibold text-warning">
            <SparkleIcon size={12} weight="fill" aria-hidden="true" />
            Suggested from {sourceNames.join(", ") || "a source document"}
          </p>
          <h3 className="mt-2.5 font-display text-lg font-bold tracking-[-0.01em] text-ink">
            {proposal.title}
          </h3>
        </div>
        <span className="money shrink-0 rounded-full bg-primary-soft px-2.5 py-1 text-sm font-bold text-primary">
          {Math.round(proposal.confidence * 100)}%
          <span className="sr-only"> confidence</span>
        </span>
      </div>

      <p className="mt-3 text-sm leading-6 text-ink-secondary">
        {proposal.explanation}
      </p>

      <div className="mt-5 divide-y divide-border border-y border-border">
        {proposal.changes.flatMap((change) =>
          proposalRows(change).map(([label, value]) => (
            <div
              key={`${change.path}-${label}`}
              className="flex items-start justify-between gap-5 py-3 text-sm"
            >
              <span className="text-ink-secondary">{label}</span>
              <strong className="money text-right font-medium text-ink">
                {value}
              </strong>
            </div>
          )),
        )}
      </div>

      <details className="mt-4 text-sm text-ink-secondary">
        <summary className="min-h-11 cursor-pointer rounded-lg py-2 font-medium text-ink outline-none focus-visible:ring-4 focus-visible:ring-focus-ring">
          View source evidence
        </summary>
        <div className="space-y-3 border-l-2 border-primary-soft pl-4 leading-6">
          {proposal.changes.map((change) => (
            <div key={`${change.path}-evidence`}>
              <p className="break-all font-mono text-xs text-ink-tertiary">
                Target: {change.path}
              </p>
              <blockquote className="mt-1">{change.evidence}</blockquote>
            </div>
          ))}
        </div>
      </details>

      <div className="mt-5 flex flex-wrap gap-3">
        <ActionButton onClick={() => resolve("accept_proposal")}>
          <CheckCircleIcon size={20} aria-hidden="true" />
          Accept values
        </ActionButton>
        <ActionButton
          variant="quiet"
          onClick={() => resolve("reject_proposal")}
        >
          Reject suggestion
        </ActionButton>
      </div>
    </section>
  );
}

export function AgentPanel({ titleId = "agent-title" }: { titleId?: string }) {
  const { workspace, hydrated } = useReturnStore();
  const [resolutionNotice, setResolutionNotice] = useState<{
    message: string;
  } | null>(null);
  const resolutionNoticeRef = useRef<HTMLDivElement>(null);
  const proposals = selectPendingProposals(workspace);
  const blockers = useMemo(() => selectReturnBlockers(workspace), [workspace]);
  const latestAction = [...workspace.proposals]
    .reverse()
    .find(
      (proposal) =>
        proposal.status === "accepted" || proposal.status === "rejected",
    );
  const nextBlocker = blockers[0];
  const nextHref =
    nextBlocker?.section === "documents"
      ? "/return/documents"
      : nextBlocker?.section === "income"
        ? "/return/income"
        : "/return/basics";

  useEffect(() => {
    if (resolutionNotice) {
      resolutionNoticeRef.current?.focus({ preventScroll: true });
    }
  }, [resolutionNotice]);

  return (
    <aside aria-labelledby={titleId} className="bg-surface p-5 sm:p-6">
      <div className="flex items-center gap-3">
        <div className="flex size-11 shrink-0 items-center justify-center rounded-full bg-primary-soft shadow-[var(--shadow-primary)] dark:shadow-none">
          <Image
            src="/brand/zenzei-mark.png"
            alt=""
            width={28}
            height={28}
            className="size-7 object-contain"
          />
        </div>
        <div>
          <h2 id={titleId} className="font-display text-lg font-bold tracking-[-0.01em] text-ink">
            Return assistant
          </h2>
          <p className="text-sm text-ink-secondary">Rules you can inspect</p>
        </div>
      </div>

      {resolutionNotice ? (
        <div
          ref={resolutionNoticeRef}
          role="status"
          aria-live="polite"
          tabIndex={-1}
          className="mt-6 rounded-[14px] bg-primary-soft p-4 text-sm leading-6 text-ink outline-none focus-visible:ring-4 focus-visible:ring-focus-ring"
        >
          {resolutionNotice.message}
        </div>
      ) : null}

      {!hydrated ? (
        <div className="mt-8 flex items-center gap-3 text-sm text-ink-secondary">
          <InfoIcon size={20} aria-hidden="true" />
          Opening your return on this device
        </div>
      ) : proposals.length > 0 ? (
        <div className="mt-7 space-y-4">
          {proposals.map((proposal) => (
            <ProposalCard
              key={proposal.id}
              proposal={proposal}
              onResolved={(message) => setResolutionNotice({ message })}
            />
          ))}
        </div>
      ) : (
        <div className="mt-8">
          {workspace.return.status === "complete" ? (
            <div className="flex gap-3">
              <CheckCircleIcon
                size={22}
                className="mt-0.5 shrink-0 text-success"
                aria-hidden="true"
              />
              <div>
                <h3 className="font-medium text-ink">Review complete</h3>
                <p className="mt-1 text-sm leading-6 text-ink-secondary">
                  Your supported 2025 federal estimate is ready to inspect.
                </p>
              </div>
            </div>
          ) : nextBlocker ? (
            <div>
              <div className="flex gap-3">
                <ListChecksIcon
                  size={22}
                  className="mt-0.5 shrink-0 text-primary"
                  aria-hidden="true"
                />
                <div>
                  <h3 className="font-medium text-ink">Next check</h3>
                  <p className="mt-1 text-sm leading-6 text-ink-secondary">
                    {nextBlocker.message}
                  </p>
                </div>
              </div>
              <Link
                href={nextHref}
                className="mt-4 inline-flex min-h-11 items-center rounded-lg text-sm font-medium text-primary outline-none focus-visible:ring-4 focus-visible:ring-focus-ring"
              >
                Go to {nextBlocker.section}
              </Link>
            </div>
          ) : (
            <div className="flex gap-3">
              <CheckCircleIcon
                size={22}
                className="mt-0.5 shrink-0 text-success"
                aria-hidden="true"
              />
              <div>
                <h3 className="font-medium text-ink">Return checks look clear</h3>
                <p className="mt-1 text-sm leading-6 text-ink-secondary">
                  Continue to Review when the values look right.
                </p>
              </div>
            </div>
          )}
        </div>
      )}

      {latestAction && proposals.length === 0 ? (
        <div className="mt-8 border-t border-border pt-5">
          <div className="flex gap-3 text-sm">
            <FileTextIcon
              size={20}
              className="mt-0.5 shrink-0 text-success"
              aria-hidden="true"
            />
            <div>
              <p className="font-medium text-ink">Latest document action</p>
              <p className="mt-1 leading-6 text-ink-secondary">
                {latestAction.title} was {latestAction.status} and recorded in
                the audit history.
              </p>
            </div>
          </div>
        </div>
      ) : null}

      {blockers.some((blocker) => blocker.kind === "unsupported") ? (
        <div className="mt-8 flex gap-3 border-t border-border pt-5 text-sm">
          <WarningCircleIcon
            size={20}
            className="mt-0.5 shrink-0 text-warning"
            aria-hidden="true"
          />
          <p className="leading-6 text-ink-secondary">
            One answer is outside this alpha. Zenzei will keep your work but
            will not present an unsupported estimate as complete.
          </p>
        </div>
      ) : null}
    </aside>
  );
}
