# Zenzei Alpha Technical Plan

## Product and design frame

Zenzei is a product-first workflow with a supporting marketing entry page. The primary user is completing a simple U.S. federal return and needs clarity more than density or spectacle.

- Design read: calm, precise, low-anxiety tax software with a quiet agent presence.
- Visual direction: pure-white and near-neutral surfaces, a restrained cobalt anchor, one highly readable sans family, open layouts, thin dividers, and a small number of purposeful panels.
- Design dials: `DESIGN_VARIANCE 5`, `MOTION_INTENSITY 3`, `VISUAL_DENSITY 4`.
- Interaction rule: motion only communicates progress, acceptance, validation, or a state change. Reduced motion is always supported.
- Accessibility target: WCAG 2.2 AA, complete keyboard operation, screen-reader announcements, visible focus, plain language, and 44-pixel minimum touch targets.

## Information architecture

| Route | Purpose |
| --- | --- |
| `/` | Calm landing page, product vision, live product preview, and one `Start a return` action. |
| `/return` | Redirects to the first incomplete step. |
| `/return/documents` | First-class document drop zone, extraction status, source list, and agent proposals. |
| `/return/basics` | Filing status and taxpayer or spouse names. No SSN is collected because the alpha does not e-file. |
| `/return/income` | W-2 and taxable-interest entries, manual editing, provenance, and document-linked suggestions. |
| `/return/review` | Completeness checks, source review, accepted values, supported-scope disclosures, and edit links. |
| `/return/summary` | Federal refund or amount owed, income-to-tax breakdown, assumptions, and a reset or print action. |

The return layout owns a persistent step rail, save state, and visible agent rail. On small screens the step rail becomes a compact progress header and the agent becomes an inline section or bottom sheet with a non-modal fallback.

## Tax Return object

The source of truth is a versioned `TaxReturn` object. Canonical values stay plain so calculations and domain commands do not depend on agent UI metadata. Provenance is stored separately by stable field path. Calculations are derived and never written back as authoritative inputs.

```ts
type MoneyCents = number;
type FilingStatus = "single" | "married_filing_jointly";
type PersonRole = "taxpayer" | "spouse";

interface W2Income {
  id: string;
  owner: PersonRole;
  employerName: string;
  box1WagesCents: MoneyCents;
  box2FederalIncomeTaxWithheldCents: MoneyCents;
}

interface InterestIncome {
  id: string;
  owner: PersonRole;
  payerName: string;
  sourceKind: "1099-int" | "interest-statement" | "manual";
  box1TaxableInterestCents: MoneyCents;
  box4FederalIncomeTaxWithheldCents: MoneyCents;
}

interface FieldMeta {
  origin: "manual" | "document" | "agent" | "default";
  status: "suggested" | "confirmed";
  confidence?: number;
  lastEventId: string;
  evidence: EvidenceRef[];
}

interface TaxReturn {
  id: string;
  schemaVersion: "2025-alpha.1";
  revision: number;
  taxYear: 2025;
  status: "draft" | "ready_for_review" | "complete";
  household: {
    filingStatus: FilingStatus | null;
    taxpayerName: string;
    spouseName?: string;
  };
  income: {
    w2s: W2Income[];
    interest: InterestIncome[];
  };
  deduction: { kind: "standard" };
  scope: {
    canBeClaimedAsDependent: boolean | null;
    taxpayerIs65OrOlderOrBlind: boolean | null;
    spouseIs65OrOlderOrBlind: boolean | null;
    hasUnsupportedTaxSituations: boolean | null;
  };
  fieldMeta: Record<string, FieldMeta>;
  review: {
    confirmedSections: string[];
    lastReviewedAt: string | null;
  };
  createdAt: string;
  updatedAt: string;
}
```

Documents, proposals, and audit events live beside the canonical input object in a versioned `ReturnWorkspace`. All domain mutations go through typed commands. Each command increments `revision` and appends an audit event. Agent changes use the same command layer as human edits, so the UI and agent cannot create divergent state.

## Persistence

- The no-auth alpha persists the structured return in browser `localStorage` through a small external-store adapter and a strict validation, migration, and recovery boundary.
- A lifetime Web Locks lease allows one tab to write at a time. Secondary tabs remain synchronized and read-only, then acquire editing automatically after the current writer releases its lease.
- Every write rechecks the authoritative stored bytes first. A stale tab adopts the latest workspace and rejects its pending mutation instead of overwriting newer work.
- Hydration uses `useSyncExternalStore` so server rendering has a stable empty snapshot and client hydration does not flicker.
- Uploaded binaries are processed in memory and discarded after extraction. Only file metadata, a short evidence excerpt, extracted fields, and proposal provenance are persisted.
- A visible `Saved on this device` message makes the storage model explicit.
- Reset and export actions are local and reversible until the user confirms deletion.

This is intentionally an interface boundary. A future repository implementation can replace the local adapter with a database-backed return repository without changing domain commands, calculation code, or agent proposals.

## Pure calculation engine

`src/domain/tax/` contains no React, browser, route, or provider imports.

- `constants/2025.ts`: final 2025 standard deductions of $15,750 Single and $31,500 Married Filing Jointly, plus the official ordinary-income brackets.
- `normalize.ts`: integer-cent validation, Form 1040 line rounding, and supported-scope validation.
- `tax-table.ts`: exact IRS Tax Table banding below $100,000, using ordinary tax at each official band midpoint and half-up whole-dollar rounding.
- `tax-worksheet.ts`: official Tax Computation Worksheet behavior at $100,000 and above.
- `calculate.ts`: totals wages and taxable interest, applies the standard deduction, computes line 16 tax, totals federal withholding, and returns either refund or amount owed.
- `types.ts`: calculation input and output contracts.

The output contains total income, deduction, taxable income, the tax method used, total federal income tax, total withholding, refund, amount owed, effective rate, rules version, and explicit assumptions. Payroll taxes, credits, state taxes, itemized deductions, e-filing, and unsupported income remain outside the result.

Money is stored as non-negative integer cents. Source values keep cents until all amounts for the same Form 1040 line are summed, then that line is rounded half-up to whole dollars. Calculations avoid binary floating point. Constants, Tax Table rows, worksheet boundaries, and expected vectors are backed by the final 2025 Form 1040, instructions, Rev. Proc. 2024-40, and Rev. Proc. 2025-32.

Supported-scope validation blocks a ready-for-review state when a taxpayer can be claimed as a dependent, either spouse needs an age or blindness addition to the standard deduction, or the user reports another unsupported situation. Conservative blockers also stop high-income returns that may require Additional Medicare Tax or Net Investment Income Tax because the alpha does not calculate those taxes. Review warnings cover taxable interest above $1,500, possible kiddie-tax facts, and an amount owed that may involve an estimated-tax penalty.

## Document ingestion foundation

The key-free alpha processes files locally by default and returns a provider-neutral extraction result. This avoids persisting sensitive binaries and avoids Vercel Function request-size limits. A future server extractor can implement the same interface.

1. Validate file count, size, MIME type, extension, and file signature before any content-specific work.
2. Read bounded UTF-8 text only from TXT and CSV files. PDFs and images are validated, fingerprinted, classified from their sanitized filenames, and retained as metadata-only sources for manual review.
3. Classify supported source types: W-2, 1099-INT or interest statement, and payslip.
4. Run deterministic field extractors that return candidate fields, tax-year evidence, evidence snippets, and confidence.
5. Require a supported source to identify tax year 2025 before it can produce an agent proposal.
6. Compute a one-way local content fingerprint to reject duplicate bytes, then discard the uploaded file after processing.
7. Convert eligible candidates into agent proposals. The uploaded file remains in memory for the operation and is never stored or logged.

Images and PDFs are accepted into the same pipeline but always return a clear manual-review state in this alpha; their contents are never parsed. The extractor interface leaves room for a separately reviewed, opt-in provider later. Payslip values from TXT or CSV are marked as estimates and must not silently replace a W-2 or be double-counted with another payslip.

Limits for the alpha: five files per selection, 8 MB per file, PDF or common image or text types, bounded extracted text, sanitized filenames, no executable formats, no remote URL fetching, and no file contents in application logs.

## Agent layer

The alpha agent is a real domain agent with a deterministic local provider, not a decorative chat box.

```ts
interface AgentProposal {
  id: string;
  baseRevision: number;
  status: "pending" | "accepted" | "rejected";
  title: string;
  explanation: string;
  confidence: number;
  sourceDocumentIds: string[];
  changes: AgentChange[];
  createdAt: string;
}

interface AgentChange {
  operation: "add_w2" | "add_interest" | "set_field";
  targetId?: string;
  path: string;
  previousValue: unknown;
  proposedValue: unknown;
  evidence: string;
}
```

- `TaxAgent` reads a sanitized return snapshot plus extraction results and emits proposals.
- `RuleBasedTaxAgent` ships by default and works with no API key.
- The provider contract is shaped so a future Vercel AI SDK tool-calling agent can emit the same proposals.
- Proposals never mutate the return directly. The user can accept or reject them and see exact changes and source evidence. Acceptance verifies the proposal revision and prior values, then applies every change atomically through the audited command layer.
- Completion invariants are enforced in the same command layer: pending proposals, unresolved documents, unsupported scope, and missing review confirmations cannot be bypassed by a non-UI caller.
- The agent also emits completeness checks and plain-language explanations from deterministic calculation output.

## Component and module structure

```text
app/
  page.tsx
  return/
    layout.tsx
    page.tsx
    [step]/page.tsx
src/
  components/
    landing/
    return/
    documents/
    agent/
    forms/
    summary/
    ui/
  domain/tax-return/
    model.ts
    factory.ts
    commands.ts
    selectors.ts
    migrations.ts
  domain/tax/
    rules-2025.ts
    calculate.ts
    money.ts
    ordinary-tax.ts
    scope-validation.ts
    types.ts
  domain/documents/
    process-document.ts
    classify.ts
    parsers/
    types.ts
  domain/privacy/
    sanitize.ts
  domain/agent/
    contract.ts
    rule-based-agent.ts
    apply-proposal.ts
  stores/
    return-store.ts
    return-writer-lock.ts
  styles/
    tokens.css
```

Server Components remain the default for static structure. The persistent return provider, upload interaction, forms, and agent rail are focused Client Component islands. The alpha has no PDF parser in its client bundle: PDFs and images stop at validation, fingerprinting, and metadata-only manual review. The extractor contract can later gain a separately reviewed adapter without changing UI or proposal types.

## Visual component system

- One sans family for product copy, labels, controls, and data; tabular figures for money.
- Pure-white primary background with neutral secondary surfaces and cobalt only for primary action, current progress, links, focus, and agent selection.
- A consistent radius rule: 14-pixel panels, 10-pixel fields, full-pill action buttons.
- Open grouping and dividers before cards. No nested cards, ornamental glass, gradient text, decorative badges, or generic equal-card grids.
- One icon family with a consistent 1.75-pixel stroke.
- Every control includes default, hover, focus, active, disabled, loading, and error states.

## Security and privacy

- No authentication means no server-side user record and no claim of multi-device persistence.
- Never request or persist SSNs, bank details, or identity documents in this alpha.
- Uploaded content is processed in memory, size-bounded, and discarded.
- Any future return data sent to a route must be schema-validated and minimized.
- Values rendered from document text are escaped as text, never inserted as HTML.
- Security headers, content-type checks, dependency audit, and route tests are part of release verification.
- The product clearly states that this alpha is an educational estimate and does not file a return.

## Verification plan

1. Unit tests for every bracket boundary, both filing statuses, zero income, deduction floor, multiple W-2s and interest statements, and refund or amount-owed transitions.
2. Parser fixtures for W-2, interest statement, payslip estimate, missing fields, malformed text, and unsupported documents.
3. Agent tests for proposal generation, exact evidence, idempotent acceptance, rejection, stale-revision protection, and audit history.
4. Store tests for serialization, migration, reset, and hydration-safe snapshots.
5. Extraction-boundary tests for size and MIME rejection, bounded text, successful extraction, and error recovery.
6. End-to-end manual and document-assisted return paths at desktop and mobile widths.
7. Keyboard-only, screen-reader semantics, focus order, contrast, reduced-motion, 200-percent zoom, and no-horizontal-overflow checks.
8. Production build, lint, typecheck, unit tests, dependency audit, and Vercel configuration review.
9. Browser screenshots compared with the current design system and stored product captures at their native viewport sizes, with a written fidelity ledger.

## Implementation order

1. Tax Return data model, commands, migrations, and pure calculation engine.
2. Document upload, validation, extraction contracts, parsers, and fixtures.
3. Agent contract, deterministic provider, proposal application, explanations, and audit trail.
4. Persistent store, guided interview, accessible forms, and step navigation.
5. Review checks and final calculation summary.
6. Landing page, responsive and dark-mode polish, metadata, README, MIT license, and Vercel deployment verification.

Each stage must be tested before the next stage becomes the primary focus.
