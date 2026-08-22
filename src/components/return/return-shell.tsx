"use client";

import {
  ArrowCounterClockwiseIcon,
  CloudCheckIcon,
  DownloadSimpleIcon,
  HardDriveIcon,
  WarningCircleIcon,
} from "@phosphor-icons/react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { useEffect, useRef } from "react";

import { RETURN_STEPS } from "../../lib/return-steps";
import { useReturnStore } from "../../stores/return-store-context";
import { Brand } from "../brand";
import { AgentPanel } from "./agent-panel";

function SaveState() {
  const { hydrated, diagnostics, writeStatus } = useReturnStore();

  if (!hydrated) {
    return (
      <span className="text-sm text-ink-secondary">Opening return</span>
    );
  }
  if (writeStatus === "read_only") {
    return (
      <span className="flex items-center gap-2 text-sm text-ink-secondary">
        <HardDriveIcon size={18} aria-hidden="true" />
        Viewing only
      </span>
    );
  }
  if (writeStatus === "unsupported") {
    return (
      <span className="flex items-center gap-2 text-sm text-warning">
        <WarningCircleIcon size={18} aria-hidden="true" />
        Editing unavailable
      </span>
    );
  }
  if (diagnostics.status === "recovered") {
    return (
      <span className="flex items-center gap-2 text-sm text-danger">
        <WarningCircleIcon size={18} aria-hidden="true" />
        Saved return needs recovery
      </span>
    );
  }
  if (diagnostics.status === "unavailable") {
    return (
      <span className="flex items-center gap-2 text-sm text-warning">
        <HardDriveIcon size={18} aria-hidden="true" />
        Saving is unavailable
      </span>
    );
  }
  if (diagnostics.status === "memory_only") {
    return (
      <span className="flex items-center gap-2 text-sm text-ink-secondary">
        <HardDriveIcon size={18} aria-hidden="true" />
        Saved in this tab
      </span>
    );
  }

  return (
    <span className="flex items-center gap-2 text-sm text-ink-secondary">
      <CloudCheckIcon size={18} aria-hidden="true" />
      Saved on this device
    </span>
  );
}

export function ReturnShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const {
    hydrated,
    diagnostics,
    writeStatus,
    reset,
    exportRecoveryJson,
  } = useReturnStore();
  const mainRef = useRef<HTMLElement>(null);
  const currentStep = pathname.split("/").filter(Boolean).at(-1) ?? "documents";
  const currentIndex = Math.max(
    0,
    RETURN_STEPS.findIndex((step) => step.id === currentStep),
  );
  const hasWriterLease = hydrated && writeStatus === "writable";
  const canWrite = hasWriterLease && diagnostics.status !== "recovered";

  useEffect(() => {
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
    mainRef.current?.focus({ preventScroll: true });
  }, [pathname]);

  function startFresh() {
    const confirmed = window.confirm(
      "Start a fresh return? This removes all saved return information from this browser and cannot be undone.",
    );
    if (!confirmed) {
      return;
    }
    reset();
    router.push("/return/documents");
  }

  function downloadRecoveryData() {
    const recoveryJson = exportRecoveryJson();
    if (!recoveryJson) {
      return;
    }
    const blob = new Blob([recoveryJson], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "zenzei-recovery-data.json";
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 0);
  }

  return (
    <div className="min-h-[100dvh] bg-background text-ink">
      <a href="#return-content" className="skip-link">
        Skip to return content
      </a>

      <header className="no-print sticky top-0 z-40 flex h-[72px] items-center justify-between gap-3 border-b border-border/70 bg-background/90 px-5 backdrop-blur-md sm:px-8">
        <Brand />
        <div className="flex min-w-0 items-center gap-2 sm:gap-4">
          <SaveState />
          {hydrated && currentStep !== "summary" ? (
            <button
              type="button"
              onClick={startFresh}
              className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-2 rounded-full px-2 text-sm font-medium text-ink-secondary outline-none transition-colors hover:bg-surface hover:text-ink focus-visible:ring-4 focus-visible:ring-focus-ring disabled:cursor-not-allowed disabled:opacity-50 sm:px-3"
              aria-label="Start over with a fresh return"
              title="Start over"
              disabled={!hasWriterLease}
            >
              <ArrowCounterClockwiseIcon size={19} aria-hidden="true" />
              <span className="hidden sm:inline">Start over</span>
            </button>
          ) : null}
        </div>
      </header>

      {diagnostics.status === "recovered" ? (
        <section
          className="no-print border-b border-warning bg-warning-soft px-5 py-4 sm:px-8"
          aria-labelledby="recovery-title"
        >
          <div className="mx-auto flex max-w-[1536px] flex-col gap-3 sm:flex-row sm:items-center">
            <div className="flex min-w-0 items-start gap-3 sm:mr-auto">
              <WarningCircleIcon
                size={21}
                className="mt-0.5 shrink-0 text-warning"
                aria-hidden="true"
              />
              <div>
                <h2 id="recovery-title" className="font-medium text-ink">
                  Your saved return could not be opened
                </h2>
                <p className="mt-1 text-sm leading-6 text-ink-secondary">
                  Download the original local data for recovery, or start fresh
                  in this browser.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={downloadRecoveryData}
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-border-strong bg-background px-4 text-sm font-medium text-ink outline-none hover:bg-surface focus-visible:ring-4 focus-visible:ring-focus-ring"
              >
                <DownloadSimpleIcon size={19} aria-hidden="true" />
                Download recovery data
              </button>
              <button
                type="button"
                onClick={startFresh}
                disabled={!hasWriterLease}
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-primary px-4 text-sm font-medium text-on-primary outline-none hover:bg-primary-hover focus-visible:ring-4 focus-visible:ring-focus-ring disabled:cursor-not-allowed disabled:opacity-50"
              >
                Start fresh
              </button>
            </div>
          </div>
        </section>
      ) : null}

      {hydrated && writeStatus !== "writable" ? (
        <section
          className="no-print border-b border-border bg-surface px-5 py-3 sm:px-8"
          aria-live="polite"
        >
          <div className="mx-auto flex max-w-[1536px] items-start gap-3">
            <WarningCircleIcon
              size={20}
              className="mt-0.5 shrink-0 text-ink-secondary"
              aria-hidden="true"
            />
            <div>
              <p className="text-sm font-medium text-ink">
                {writeStatus === "read_only"
                  ? "This return is being edited in another tab"
                  : "Editing is not available in this browser"}
              </p>
              <p className="mt-0.5 text-sm leading-6 text-ink-secondary">
                {writeStatus === "read_only"
                  ? "You can review it here. This tab will update and become editable when the other tab closes."
                  : "Use a current browser that can safely coordinate edits across tabs. Your return has not been changed."}
              </p>
            </div>
          </div>
        </section>
      ) : null}

      <div className="no-print border-b border-border/70 px-5 py-3 min-[1100px]:hidden">
        <div className="mb-2 flex items-center justify-between text-xs font-semibold text-ink-secondary">
          <span>
            Step {currentIndex + 1} of {RETURN_STEPS.length}
          </span>
          <span>{RETURN_STEPS[currentIndex]?.label}</span>
        </div>
        <nav aria-label="Return progress" className="flex justify-between gap-1.5">
          {RETURN_STEPS.map((step) => {
            const active = step.id === currentStep;
            return (
              <Link
                key={step.id}
                href={`/return/${step.id}`}
                aria-current={active ? "step" : undefined}
                className={`flex min-h-11 flex-1 items-center justify-center rounded-full px-1 text-xs font-semibold outline-none transition-colors focus-visible:ring-4 focus-visible:ring-focus-ring ${
                  active
                    ? "bg-primary text-on-primary"
                    : "bg-surface-strong text-ink-tertiary hover:text-ink"
                }`}
              >
                {step.shortLabel}
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="min-[1100px]:grid min-[1100px]:min-h-[calc(100dvh-72px)] min-[1100px]:grid-cols-[220px_minmax(0,1fr)_420px] 2xl:grid-cols-[220px_minmax(0,1fr)_460px]">
        <nav
          aria-label="Return steps"
          className="no-print hidden border-r border-border/70 bg-background px-4 py-8 min-[1100px]:block"
        >
          <ol className="sticky top-[104px] space-y-1.5">
            {RETURN_STEPS.map((step, index) => {
              const active = step.id === currentStep;
              return (
                <li key={step.id}>
                  <Link
                    href={`/return/${step.id}`}
                    aria-current={active ? "step" : undefined}
                    className={`flex min-h-12 items-center gap-3 rounded-full px-3.5 text-sm font-semibold outline-none transition-colors focus-visible:ring-4 focus-visible:ring-focus-ring ${
                      active
                        ? "bg-primary text-on-primary shadow-[var(--shadow-primary-strong)] dark:shadow-none"
                        : "text-ink-secondary hover:bg-surface-strong hover:text-ink"
                    }`}
                  >
                    <span
                      className={`flex size-6 items-center justify-center rounded-full text-xs tabular-nums ${
                        active
                          ? "bg-on-primary text-primary"
                          : "border border-border-strong bg-surface text-ink-tertiary"
                      }`}
                      aria-hidden="true"
                    >
                      {index + 1}
                    </span>
                    {step.label}
                  </Link>
                </li>
              );
            })}
          </ol>
        </nav>

        <main
          id="return-content"
          ref={mainRef}
          tabIndex={-1}
          className="min-w-0 px-5 py-8 outline-none sm:px-8 sm:py-10 xl:px-12"
        >
          <fieldset disabled={!canWrite} className="contents">
            {children}
            {currentStep === "documents" || currentStep === "income" ? null : (
              <div className="no-print mt-12 border-t border-border/70 pt-8 min-[1100px]:hidden">
                <AgentPanel titleId="agent-title-mobile" />
              </div>
            )}
          </fieldset>
        </main>

        <div className="no-print hidden border-l border-border/70 bg-surface min-[1100px]:block">
          <div className="sticky top-[72px] max-h-[calc(100dvh-72px)] overflow-y-auto">
            <fieldset disabled={!canWrite} className="contents">
              <AgentPanel titleId="agent-title-desktop" />
            </fieldset>
          </div>
        </div>
      </div>
    </div>
  );
}
