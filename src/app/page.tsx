import {
  ArrowRightIcon,
  CheckCircleIcon,
  ListChecksIcon,
  PencilSimpleIcon,
  PlayCircleIcon,
} from "@phosphor-icons/react/ssr";
import Image from "next/image";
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

      <header className="relative z-30 border-b border-border bg-background/95 backdrop-blur-sm">
        <div className="mx-auto flex h-20 max-w-[1536px] items-center justify-between px-5 sm:px-8 lg:px-10">
          <Brand tone="primary" />
          <nav aria-label="Main navigation" className="flex items-center gap-2 sm:gap-5">
            <Link
              href="#how-it-works"
              className="hidden min-h-11 items-center rounded-lg px-3 text-sm font-medium text-ink-secondary outline-none hover:text-ink focus-visible:ring-4 focus-visible:ring-focus-ring sm:inline-flex"
            >
              How it works
            </Link>
            <Link
              href="#open-source"
              className="hidden min-h-11 items-center rounded-lg px-3 text-sm font-medium text-ink-secondary outline-none hover:text-ink focus-visible:ring-4 focus-visible:ring-focus-ring md:inline-flex"
            >
              Open source
            </Link>
            <ActionLink href="/return/documents" className="min-h-11 px-4 sm:px-6">
              Start a return
            </ActionLink>
          </nav>
        </div>
      </header>

      <main id="main-content" tabIndex={-1} className="outline-none">
        <section className="relative isolate overflow-hidden border-b border-border lg:min-h-[744px]">
          <Image
            src="/images/hero-desk.png"
            alt=""
            fill
            priority
            sizes="(prefers-color-scheme: dark) 0px, 100vw"
            className="landing-hero-photo -z-10 object-cover object-center"
          />
          <div className="mx-auto grid max-w-[1536px] gap-12 px-5 py-16 sm:px-8 sm:py-20 lg:grid-cols-[minmax(0,0.95fr)_minmax(560px,1.05fr)] lg:gap-6 lg:px-10 lg:py-7">
            <div className="relative z-10 flex max-w-[650px] flex-col justify-center lg:min-h-[680px] lg:pb-16">
              <h1 className="max-w-[640px] text-[clamp(3rem,5vw,4.5rem)] leading-[0.98] font-semibold tracking-[-0.038em] text-ink">
                Your return, already taking shape.
              </h1>
              <p className="mt-7 max-w-[580px] text-lg leading-8 text-ink-secondary sm:text-xl">
                Drop in your documents. Zenzei turns them into a clear 2025
                federal return you can review.
              </p>
              <div className="mt-9 flex flex-wrap items-center gap-3 sm:gap-5">
                <ActionLink href="/return/documents">
                  Start a return
                  <ArrowRightIcon size={20} aria-hidden="true" />
                </ActionLink>
                <ActionLink href="#how-it-works" variant="secondary">
                  <PlayCircleIcon size={21} aria-hidden="true" />
                  See how it works
                </ActionLink>
              </div>
              <p className="mt-6 text-sm leading-6 text-ink-tertiary">
                Your return stays in this browser. No account required.
              </p>
            </div>

            <div className="relative z-10 self-start">
              <ReturnPreview />
            </div>
          </div>
        </section>

        <section
          id="how-it-works"
          aria-labelledby="ways-title"
          className="scroll-mt-24 border-b border-border bg-background"
        >
          <div className="mx-auto max-w-6xl px-5 py-20 sm:px-8 sm:py-24">
            <div className="mx-auto max-w-2xl text-center">
              <h2
                id="ways-title"
                className="text-3xl font-semibold tracking-[-0.025em] text-ink sm:text-4xl"
              >
                One return. Two ways to work.
              </h2>
              <p className="mt-4 text-lg text-ink-secondary">
                Start on your own or let Zenzei assist.
              </p>
            </div>

            <div className="mt-14 grid border-y border-border md:grid-cols-2 md:divide-x md:divide-border">
              <div className="flex gap-5 py-8 md:pr-10">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[12px] bg-primary-soft text-primary">
                  <PencilSimpleIcon size={25} aria-hidden="true" />
                </div>
                <div>
                  <h3 className="text-xl font-semibold tracking-[-0.015em] text-ink">
                    Enter it yourself
                  </h3>
                  <p className="mt-2 max-w-md leading-7 text-ink-secondary">
                    Answer a short guided interview, edit any value, and see the
                    same return update as you go.
                  </p>
                </div>
              </div>
              <div className="flex gap-5 border-t border-border py-8 md:border-t-0 md:pl-10">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[12px] bg-primary-soft text-primary">
                  <ListChecksIcon size={25} aria-hidden="true" />
                </div>
                <div>
                  <h3 className="text-xl font-semibold tracking-[-0.015em] text-ink">
                    Get agent help
                  </h3>
                  <p className="mt-2 max-w-md leading-7 text-ink-secondary">
                    Add a document, inspect the source evidence, and accept only
                    the exact values you want in your return.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="border-b border-border bg-surface">
          <div className="mx-auto grid max-w-6xl gap-12 px-5 py-20 sm:px-8 sm:py-24 lg:grid-cols-[0.8fr_1.2fr] lg:items-start">
            <div>
              <p className="text-sm font-medium tracking-wide text-primary uppercase">
                A legible agent
              </p>
              <h2 className="mt-3 text-3xl font-semibold tracking-[-0.025em] text-ink sm:text-4xl">
                Helpful without taking control.
              </h2>
              <p className="mt-5 max-w-lg text-lg leading-8 text-ink-secondary">
                Zenzei reads the return and its source documents, then proposes
                traceable changes. Every accepted value records its origin.
              </p>
            </div>
            <ol className="divide-y divide-border border-y border-border">
              {agentSteps.map(([number, title, detail]) => (
                <li key={number} className="grid grid-cols-[44px_1fr] gap-4 py-6">
                  <span className="money text-sm font-medium text-primary">{number}</span>
                  <div>
                    <h3 className="font-semibold text-ink">{title}</h3>
                    <p className="mt-1 leading-7 text-ink-secondary">{detail}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section
          id="open-source"
          aria-labelledby="open-source-title"
          className="scroll-mt-24"
        >
          <div className="mx-auto grid max-w-6xl gap-10 px-5 py-20 sm:px-8 sm:py-24 lg:grid-cols-2 lg:items-center">
            <div>
              <h2
                id="open-source-title"
                className="text-3xl font-semibold tracking-[-0.025em] text-ink sm:text-4xl"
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
                className="mt-7"
              >
                View source on GitHub
                <ArrowRightIcon size={20} aria-hidden="true" />
              </ActionLink>
            </div>
            <div className="border-y border-border py-2">
              {openSourceDetails.map((item) => (
                <div
                  key={item}
                  className="flex gap-3 border-b border-border py-4 last:border-0"
                >
                  <CheckCircleIcon
                    size={21}
                    className="mt-0.5 shrink-0 text-success"
                    aria-hidden="true"
                  />
                  <p className="leading-7 text-ink-secondary">{item}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="bg-primary text-on-primary">
          <div className="mx-auto flex max-w-6xl flex-col gap-8 px-5 py-16 sm:px-8 md:flex-row md:items-center md:justify-between">
            <div>
              <h2 className="text-3xl font-semibold tracking-[-0.025em]">
                A clear return starts here.
              </h2>
              <p className="mt-3 text-lg opacity-80">
                No account. No e-file. Just a supported 2025 federal estimate
                you can inspect.
              </p>
            </div>
            <Link
              href="/return/documents"
              className="inline-flex min-h-12 shrink-0 items-center justify-center gap-2 self-start rounded-full bg-background px-6 text-sm font-semibold text-primary outline-none focus-visible:ring-4 focus-visible:ring-on-primary/45 md:self-auto"
            >
              Start a return
              <ArrowRightIcon size={20} aria-hidden="true" />
            </Link>
          </div>
        </section>
      </main>

      <footer className="border-t border-border bg-background">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-5 py-8 text-sm text-ink-tertiary sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <p>Zenzei alpha. For educational estimates, not tax advice.</p>
          <p>2025 federal scope. MIT licensed.</p>
        </div>
      </footer>
    </div>
  );
}
