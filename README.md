<p align="center">
  <img src="public/brand/zenzei-mark.png" alt="Zenzei mark" width="72" height="72" />
</p>

<h1 align="center">Zenzei</h1>

<p align="center">
  A warm, agent-native 2025 U.S. federal tax alpha that turns source documents into an inspectable return.
</p>

Zenzei explores a future in which a tax return can take shape from the information a person already has. The alpha combines a guided manual workflow, local document extraction, a visible deterministic agent, and an inspectable calculation engine around one shared Tax Return object.

It is intentionally small, open source, and useful without an account, API key, database, or external tax service.

> Zenzei produces an educational estimate. It does not provide tax advice, prepare or file a legal tax return, or replace review by a qualified tax professional.

![Zenzei landing page](design/concepts/landing-desktop.png)

_The current cream-and-violet product direction: warm, source-first, and designed for the same return to work across desktop and mobile._

<details>
<summary><strong>See more current product captures</strong></summary>

### Document-assisted entry

![Zenzei document workflow with an inspectable W-2 suggestion](design/concepts/documents-desktop.png)

### Mobile document flow

<p align="center">
  <img src="design/concepts/documents-mobile.png" alt="Zenzei document workflow on mobile" width="390" />
</p>

### Federal estimate

![Zenzei federal estimate summary](design/concepts/summary-desktop.png)

</details>

## Vision

Most tax software starts with forms. Zenzei starts with a living return that both a person and an agent can understand and operate.

The long-term idea is simple: tax work should become quieter as the system learns to gather evidence, make traceable proposals, and ask only for decisions it cannot safely make. The alpha establishes that foundation without hiding automation behind a chat interface or allowing an agent to silently change tax data.

## What the alpha supports

- Tax year 2025, U.S. federal income tax only
- Filing statuses: Single and Married Filing Jointly
- W-2 box 1 wages and box 2 federal income tax withheld
- Taxable interest and related federal withholding
- The regular standard deduction
- Manual entry and editing throughout the return
- Local upload of PDF, image, TXT, and CSV sources, with deterministic parsing limited to TXT and CSV tax-document exports
- Tax-year checks that require supported tax documents to identify 2025 before the agent can propose values
- Agent proposals with confidence, source evidence, exact field changes, and explicit accept or reject controls
- Review checks and a final refund, amount owed, or even result with a calculation breakdown
- Browser-local persistence with no account required

The alpha intentionally does not support:

- E-filing or submission to the IRS
- State or local taxes
- Itemized deductions
- Credits, alternative minimum tax, Additional Medicare Tax, Net Investment Income Tax, payroll taxes, penalties, or other taxes
- Special 2025 deductions for qualified tips, qualified overtime, or qualifying car-loan interest
- Dependents or the special standard deduction for a person who can be claimed as a dependent
- The additional standard deduction for age or blindness
- Self-employment, investments, capital gains, retirement income, rental income, or other complex income
- Filing statuses other than Single and Married Filing Jointly
- Authentication, multi-device sync, bank connections, payroll connections, or other third-party connectors

## How it works

1. Add a W-2, payslip, interest statement, or enter the information manually.
2. For TXT and CSV exports, Zenzei extracts supported values locally and the agent prepares a proposal against the current return revision. PDFs and images remain attached for manual review without content extraction.
3. Inspect the evidence and exact destination fields, then accept or reject the proposal. A document that cannot be extracted must be explicitly reconciled before completion.
4. Complete the short filing and scope interview.
5. Review the sources and confirmed values before calculating the final estimate.

The document-assisted and manual paths use the same domain commands, validation, provenance, and calculation code. A person can move between them without creating a second version of the return.

## Architecture

Zenzei is a Next.js App Router application written in TypeScript and styled with Tailwind CSS. Static structure remains server-rendered where possible, while persistence, forms, uploads, and agent controls are focused client components. No environment variables are required for the alpha.

### One shared return

The core source of truth is a versioned `ReturnWorkspace`:

```ts
type ReturnWorkspace = {
  schemaVersion: "2025-alpha.1";
  return: TaxReturn;
  documents: DocumentRecord[];
  proposals: AgentProposal[];
  auditEvents: AuditEvent[];
};
```

Canonical tax inputs stay separate from document metadata and proposal state. Every mutation passes through a typed command, increments the return revision, and records an audit event. Field metadata tracks whether a value came from manual entry, a document, the agent, or a default.

Agent proposals are revision-bound and applied atomically. Stale proposals, changed prior values, invalid target paths, unresolved documents, incomplete review confirmations, pending proposals, and duplicate resolutions are rejected by the domain layer. This keeps human and agent actions on the same controlled path, even if a caller bypasses the interface.

### Provider-neutral agent

`TaxAgent` accepts a sanitized workspace snapshot plus typed document extraction results and returns proposals, completeness insights, and plain-language calculation explanations. The included `RuleBasedTaxAgent` is deterministic and runs without an API key.

The contract does not depend on that implementation. A future Vercel AI SDK or other remote provider can produce the same proposal format while preserving user review, revision checks, evidence, and audited command application.

### Pure tax calculation

The federal calculation engine under `src/domain/tax/` has no React, browser, route, or model-provider dependency. It accepts validated inputs and returns line amounts, the tax method used, withholding, outcome, assumptions, and review warnings. Derived calculations never become authoritative stored inputs.

### Browser-local persistence

The no-auth alpha stores the structured workspace in `localStorage` behind a validation, migration, and recovery boundary. A browser writer lease allows one tab to edit at a time; other tabs stay synchronized in viewing mode and take over automatically when the writer closes. Persistence is specific to one browser, device, and site origin. Clearing site data removes the saved return, and a Vercel preview deployment does not share data with its production deployment.

## Document privacy and security

Document processing is local by default:

- Selected file bytes are read in the browser for validation and a local fingerprint, then discarded. Only TXT and CSV contents enter the deterministic text parser.
- The workspace stores bounded metadata for every accepted file. For TXT and CSV sources, it may also store short redacted evidence excerpts, extracted values, and proposal provenance.
- Zenzei does not request or persist Social Security numbers, bank details, or identity documents.
- File names are sanitized, common tax identifiers in evidence are redacted, active-content and executable extensions are rejected, and declared formats are checked against file signatures.
- A local SHA-256 content fingerprint prevents the same file bytes from being added twice; the fingerprint cannot reconstruct the document.
- The app does not fetch remote document URLs or send document contents to an extraction service.

Alpha processing limits are five files per selection, 8 MB per file, and 60,000 extracted text characters for TXT and CSV. Supported containers include PDF, common image formats, TXT, and CSV. PDF and image contents are not read in this alpha; they are retained as needing review and require manual entry or a TXT/CSV export. Payslip results are estimates and should not replace or be double-counted with a final W-2.

These controls reduce exposure, but a browser application cannot guarantee the security of an infected device, malicious extension, compromised dependency, or shared browser profile. Use only test or appropriately protected data when evaluating the alpha.

## Run locally

### Prerequisites

- Node.js 20.17 or newer; Node.js 22 is the recommended local runtime
- npm 11 is recommended; the repository is locked with npm 11.12.1
- A modern browser with `File`, `localStorage`, Web Crypto, and Web Locks support

From the project root:

```bash
npm install && npm run dev
```

Open [http://localhost:3000](http://localhost:3000). No API key, database, or `.env` file is needed.

### Available commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the Next.js development server |
| `npm run build` | Create a production build |
| `npm start` | Serve a completed production build |
| `npm run lint` | Run ESLint across the repository |
| `npm run typecheck` | Run TypeScript without emitting files |
| `npm test` | Run the Vitest suite once |
| `npm run test:watch` | Run Vitest in watch mode |
| `npm run check` | Run lint, typecheck, tests, and a production build |

Run the full release gate before submitting a change:

```bash
npm run check
```

## Deploy to Vercel

Zenzei uses the standard Next.js build and requires no service provisioning for the alpha.

1. Push the repository to a Git provider.
2. Import it as a new project in the [Vercel dashboard](https://vercel.com/new).
3. Keep the detected Next.js framework preset, install command, build command, and output settings.
4. Select a supported Node.js runtime that satisfies `>=20.17.0`.
5. Deploy. No environment variables are required.

Before deploying, run `npm run check` locally. Remember that the return is stored in each deployment origin's browser storage. Preview and production URLs therefore have separate local returns.

## Project structure

```text
src/
  app/                  App Router pages, layouts, metadata, and global styles
  components/
    landing/            Landing-page product preview
    return/             Guided steps, agent panel, review, and summary
    ui/                 Shared interaction primitives
  domain/
    tax-return/         Schemas, commands, migrations, selectors, and audit state
    tax/                Pure 2025 federal rules and calculation engine
    documents/          Validation, classification, extraction, and parsers
    agent/              Provider contract and deterministic rule-based agent
    privacy/            Shared normalization and evidence-redaction helpers
  stores/               Persistent browser store and React adapter
public/                 Brand and product imagery
design/concepts/        Current desktop and mobile product captures
docs/technical-plan.md  Architecture and verification plan
PRODUCT.md              Product principles and scope
DESIGN.md               Visual system and interaction rules
```

## Correctness methodology

Tax calculations use non-negative integer cents. Amounts are aggregated for each Form 1040 line before half-up whole-dollar rounding, avoiding binary floating-point money arithmetic. The engine uses the 2025 Tax Table below $100,000 of taxable income and the Tax Computation Worksheet at $100,000 and above.

Rules and expected results are grounded in primary IRS material:

- [2025 Instructions for Form 1040](https://www.irs.gov/pub/irs-prior/i1040gi--2025.pdf)
- [Revenue Procedure 2024-40](https://www.irs.gov/pub/irs-drop/rp-24-40.pdf)
- [Revenue Procedure 2025-32](https://www.irs.gov/pub/irs-drop/rp-25-32.pdf)

Automated tests cover both supported filing statuses, deduction and bracket boundaries, the $100,000 method transition, Form 1040 line rounding, multiple income documents, refund and amount-owed outcomes, unsupported-scope blockers, 2025 document-year enforcement, duplicate fingerprints, unresolved-document gates, document signatures, TXT/CSV parser fixtures, metadata-only PDF handling, workspace validation and recovery, stale-write rejection, single-writer tab handoff, proposal evidence, atomic acceptance, rejection, and audit history.

The calculation engine is deliberately narrow. Passing tests means the implementation matches its supported rules and fixtures, not that it covers every fact that can affect a real tax return.

## Known limitations

- This is an alpha and has not been certified by the IRS or reviewed as commercial tax preparation software.
- It cannot file, sign, transmit, amend, or save an official tax return.
- It uses an explicit scope interview and conservative blockers, but it does not determine eligibility for every federal tax rule or filing status.
- Returns that may involve Additional Medicare Tax or Net Investment Income Tax are blocked because those taxes are not calculated by this alpha.
- Local TXT/CSV parsing is deterministic and format-sensitive. Document layouts vary, and extracted values always require human review.
- PDF/image content extraction, image OCR, and remote document extraction are not included.
- Editing requires Web Locks and is limited to one tab at a time; additional tabs remain synchronized in viewing mode.
- There is no account recovery, encrypted cloud backup, collaboration, or multi-device sync.
- Tax law, forms, and administrative guidance can change. The rules are pinned to the repository's 2025 rules version and should be revalidated before reuse.

Do not rely on Zenzei for filing decisions, payment deadlines, penalty calculations, or legal compliance. Compare any estimate with official IRS forms and instructions or consult a qualified tax professional.

## Roadmap

Potential next steps are intentionally routed through the existing boundaries:

- Add an opt-in vision or document provider behind the extraction interface
- Add a Vercel AI SDK agent behind the existing proposal contract
- Replace browser persistence with a secure return repository and explicit authentication
- Expand federal forms and filing statuses as separately tested tax modules
- Add encrypted export, import, and multi-device continuity
- Explore state support and e-filing only after the required compliance, security, and operational foundations exist

## Contributing

Contributions are welcome, especially improvements to supported-scope correctness, parser fixtures, accessibility, test coverage, and documentation.

Before opening a broad feature change, describe the tax rule, source document, or agent capability it introduces and how it fits the current boundaries. Keep tax logic pure, keep provider-specific code behind interfaces, preserve explicit user review for agent changes, and include primary sources plus tests for any rule change.

Please run:

```bash
npm run check
```

Do not include real taxpayer data, unredacted tax documents, secrets, or third-party material that cannot be redistributed in fixtures or issues.

## License

Zenzei is available under the [MIT License](LICENSE).
