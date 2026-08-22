import {
  ArrowRightIcon,
  CheckCircleIcon,
  ListChecksIcon,
  PencilSimpleIcon,
  PlayCircleIcon,
} from "@phosphor-icons/react/ssr";
import Link from "next/link";

import { Brand } from "../components/brand";
import { ReturnPreview } from "../components/landing/return-preview";
import { ActionLink } from "../components/ui/action";

const agentSteps = [
  ["01", "Add a source", "Upload a W-2, payslip, or interest statement."],
  ["02", "Inspect the proposal", "See confidence, evidence, and exact target fields."],
  ["03", "Review the result", "Confirm the return before the final calculation is shown."],
] as const;

const openSourceDetails = [
  "2025 federal returns for Single and Married Filing Jointly",
  "W-2 wages, taxable interest, and the standard deduction",
  "Pure calculation logic with inspectable tests",
  "Next.js App Router, TypeScript, and a Vercel-native build",
] as const;

export default function LandingPage() {
  return (
    <div className="min-h-[100dvh] bg-background text-ink">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      <header className="sticky top-0 z-30 border-b border-border/70 bg-background/90 backdrop-blur-md">
        <div className="mx-auto flex h-[76px] max-w-[1280px] items-center justify-between px-5 sm:px-8 lg:px-10">
          <Brand withMark />
          <nav aria-label="Main navigation" className="flex items-center gap-1.5 sm:gap-3">
            <Link
              href="#how-it-works"
              className="hidden min-h-11 items-center rounded-full px-4 text-sm font-medium text-ink-secondary outline-none transition-colors hover:bg-surface-strong hover:text-ink focus-visible:ring-4 focus-visible:ring-focus-ring sm:inline-flex"
            >
              How it works
            </Link>
            <Link
              href="#open-source"
              className="hidden min-h-11 items-center rounded-full px-4 text-sm font-medium text-ink-secondary outline-none transition-colors hover:bg-surface-strong hover:text-ink focus-visible:ring-4 focus-visible:ring-focus-ring md:inline-flex"
            >
              Open source
            </Link>
            <ActionLink href="/return/documents" className="min-h-11 px-5 sm:px-6">
              Start a return
            </ActionLink>
          </nav>
        </div>
      </header>

      <main id="main-content" tabIndex={-1} className="outline-none">
        <section
          aria-labelledby="hero-title"
          className="relative isolate overflow-hidden lg:min-h-[700px]"
        >
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
            <div className="absolute -top-32 right-[8%] size-[480px] rounded-full bg-[image:var(--field-primary)] opacity-80 blur-2xl dark:opacity-25" />
            <div className="absolute bottom-[-180px] left-[-120px] size-[520px] rounded-full bg-[image:var(--field-warning)] opacity-75 blur-2xl dark:hidden" />
            <div className="absolute right-[28%] top-[46%] hidden size-[300px] rounded-full bg-[image:var(--field-highlight)] opacity-70 blur-2xl lg:block dark:hidden" />
          </div>

          <div className="mx-auto grid max-w-[1280px] gap-14 px-5 pb-16 pt-14 sm:px-8 sm:pb-20 sm:pt-20 lg:grid-cols-[minmax(0,1fr)_minmax(520px,1.02fr)] lg:items-center lg:gap-8 lg:pb-24 lg:pt-16">
            <div className="max-w-[640px]">
              <h1
                id="hero-title"
                className="font-display text-[clamp(2.85rem,5.4vw,4.6rem)] font-extrabold leading-[1.02] tracking-[-0.03em] text-ink"
              >
                Your return,{" "}
                <span className="text-primary">already taking shape.</span>
              </h1>
              <p className="mt-7 max-w-[54ch] text-lg leading-8 text-ink-secondary sm:text-xl">
                Drop in your documents. Zenzei turns them into a clear 2025
                federal return you can review.
              </p>
              <div className="mt-9 flex flex-wrap items-center gap-3 sm:gap-4">
                <ActionLink href="/return/documents">
                  Start a return
                  <ArrowRightIcon size={20} aria-hidden="true" />
                </ActionLink>
                <ActionLink href="#how-it-works" variant="secondary">
                  <PlayCircleIcon size={21} aria-hidden="true" />
                  See how it works
                </ActionLink>
              </div>
              <p className="mt-7 flex items-center gap-2 text-sm leading-6 text-ink-tertiary">
                <CheckCircleIcon size={18} weight="fill" className="shrink-0 text-success" aria-hidden="true" />
                Your return stays in this browser. No account required.
              </p>
            </div>

            <div className="relative z-10 mx-auto w-full max-w-[600px] lg:max-w-none">
              <ReturnPreview />
            </div>
          </div>
        </section>

        <section
          id="how-it-works"
          aria-labelledby="ways-title"
          className="scroll-mt-28 py-20 sm:py-24"
        >
          <div className="mx-auto max-w-6xl px-5 sm:px-8">
            <div className="max-w-xl">
              <h2
                id="ways-title"
                className="font-display text-[clamp(1.9rem,3vw,2.5rem)] font-bold tracking-[-0.025em] text-ink"
              >
                One return. Two ways to work.
              </h2>
              <p className="mt-4 text-lg leading-8 text-ink-secondary">
                Start on your own or let Zenzei assist. Both paths write to the
                same return, so nothing is lost when you switch.
              </p>
            </div>

            <div className="mt-12 grid gap-5 md:grid-cols-2">
              <div className="rounded-[22px] bg-primary-soft p-7 sm:p-9">
                <span className="flex size-13 items-center justify-center rounded-full bg-surface text-primary shadow-[var(--shadow-primary)] dark:shadow-none">
                  <PencilSimpleIcon size={26} aria-hidden="true" weight="bold" />
                </span>
                <h3 className="mt-6 font-display text-2xl font-bold tracking-[-0.02em] text-ink">
                  Enter it yourself
                </h3>
                <p className="mt-3 max-w-[46ch] leading-7 text-ink-secondary">
                  Answer a short guided interview, edit any value, and see the
                  same return update as you go.
                </p>
              </div>
              <div className="rounded-[22px] bg-highlight-soft p-7 sm:p-9">
                <span className="flex size-13 items-center justify-center rounded-full bg-surface text-highlight shadow-[var(--shadow-highlight)] dark:shadow-none">
                  <ListChecksIcon size={26} aria-hidden="true" weight="bold" />
                </span>
                <h3 className="mt-6 font-display text-2xl font-bold tracking-[-0.02em] text-ink">
                  Get agent help
                </h3>
                <p className="mt-3 max-w-[46ch] leading-7 text-ink-secondary">
                  Add a document, inspect the source evidence, and accept only
                  the exact values you want in your return.
                </p>
              </div>
            </div>
          </div>
        </section>

        <section aria-labelledby="agent-title" className="py-8 sm:py-12">
          <div className="mx-auto grid max-w-6xl gap-12 px-5 sm:px-8 lg:grid-cols-[0.85fr_1.15fr] lg:items-start lg:gap-16">
            <div>
              <h2
                id="agent-title"
                className="font-display text-[clamp(1.9rem,3vw,2.5rem)] font-bold tracking-[-0.025em] text-ink"
              >
                Helpful without taking control.
              </h2>
              <p className="mt-5 max-w-lg text-lg leading-8 text-ink-secondary">
                Zenzei reads the return and its source documents, then proposes
                traceable changes. Every accepted value records its origin.
              </p>
              <ActionLink
                href="/return/documents"
                variant="quiet"
                className="-ml-6 mt-6 text-primary hover:bg-primary-soft hover:text-primary"
              >
                Try an assisted entry
                <ArrowRightIcon size={20} aria-hidden="true" />
              </ActionLink>
            </div>
            <ol className="space-y-4">
              {agentSteps.map(([number, title, detail]) => (
                <li key={number}>
                  <div className="flex items-start gap-4 rounded-[18px] bg-surface p-5 sm:p-6">
                    <span className="money flex size-10 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-semibold text-on-primary">
                      {number}
                    </span>
                    <div>
                      <h3 className="text-lg font-semibold tracking-[-0.01em] text-ink">
                        {title}
                      </h3>
                      <p className="mt-1 leading-7 text-ink-secondary">{detail}</p>
                    </div>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section
          id="open-source"
          aria-labelledby="open-source-title"
          className="scroll-mt-28 py-20 sm:py-24"
        >
          <div className="mx-auto grid max-w-6xl gap-10 px-5 sm:px-8 lg:grid-cols-2 lg:items-start lg:gap-16">
            <div>
              <h2
                id="open-source-title"
                className="font-display text-[clamp(1.9rem,3vw,2.5rem)] font-bold tracking-[-0.025em] text-ink"
              >
                Built in public, from the return outward.
              </h2>
              <p className="mt-5 max-w-xl text-lg leading-8 text-ink-secondary">
                The alpha is MIT licensed. Tax calculation stays deterministic,
                document processing stays local, and the agent operates through
                typed changes to one shared Tax Return object.
              </p>
              <ActionLink
                href="https://github.com/JUMPUNDER/zenzei"
                variant="secondary"
                className="mt-8"
              >
                View source on GitHub
                <ArrowRightIcon size={20} aria-hidden="true" />
              </ActionLink>
            </div>
            <ul className="flex flex-wrap gap-3">
              {openSourceDetails.map((item) => (
                <li
                  key={item}
                  className="inline-flex min-h-11 items-center gap-2.5 rounded-full border border-border bg-surface px-5 text-sm font-medium text-ink-secondary"
                >
                  <CheckCircleIcon
                    size={19}
                    weight="fill"
                    className="shrink-0 text-success"
                    aria-hidden="true"
                  />
                  {item}
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section aria-labelledby="cta-title" className="px-5 pb-24 sm:px-8">
          <div className="mx-auto max-w-6xl overflow-hidden rounded-[28px] bg-primary px-6 py-14 text-on-primary sm:px-10 sm:py-16 lg:px-16">
            <div className="flex flex-col gap-10 md:flex-row md:items-end md:justify-between">
              <div className="max-w-xl">
                <h2
                  id="cta-title"
                  className="font-display text-[clamp(2rem,3.4vw,2.9rem)] font-extrabold leading-[1.05] tracking-[-0.03em]"
                >
                  A clear return starts here.
                </h2>
                <p className="mt-4 text-lg leading-8 opacity-90">
                  No account. No e-file. Just a supported 2025 federal estimate
                  you can inspect.
                </p>
              </div>
              <Link
                href="/return/documents"
                className="inline-flex min-h-13 shrink-0 items-center justify-center gap-2 self-start rounded-full bg-surface px-7 text-[15px] font-semibold text-primary outline-none transition-transform duration-150 hover:-translate-y-0.5 focus-visible:ring-4 focus-visible:ring-focus-ring active:translate-y-0 md:self-auto"
              >
                Start a return
                <ArrowRightIcon size={20} aria-hidden="true" />
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-border/70">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-5 py-9 text-sm text-ink-tertiary sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <p>Zenzei alpha. For educational estimates, not tax advice.</p>
          <p>2025 federal scope. MIT licensed.</p>
        </div>
      </footer>
    </div>
  );
}
