# Product

## Register

product

## Users

Zenzei serves U.S. taxpayers completing a straightforward 2025 federal return with W-2 wages and taxable interest. The alpha supports people filing as Single or Married Filing Jointly who may arrive with source documents, may prefer manual entry, and often approach taxes with uncertainty or anxiety. A secondary audience is the open-source community that will inspect, deploy, and eventually extend the system.

## Product Purpose

Zenzei is the first usable layer of an agentic tax system that can eventually complete a return autonomously. The alpha lets a person upload documents or enter information manually, keeps one persistent structured Tax Return object as the shared source of truth, lets an agent propose traceable changes to that object, calculates the supported federal return deterministically, and presents a clear review and refund or amount-owed summary. Success means a simple return can be completed accurately with or without agent help while the architecture already makes future autonomy credible.

## Brand Personality

Warm, confident, and quietly playful — a younger consumer fintech voice in the spirit of modern apps people actually enjoy opening. Zenzei pairs a friendly cream-and-violet visual world with plain, honest language about tax work. It stays trustworthy and precise under the warmth: no hype, no urgency, no theatrics. The product speaks plainly, reduces uncertainty, and treats tax work as a guided collaboration between a person and a legible agent.

## Anti-references

- A TurboTax clone built around a long sequence of stressful forms.
- Government-form visual density, legalistic copy, and unexplained tax jargon.
- A generic chatbot bolted onto a return that the agent cannot actually inspect or modify.
- Opaque automation that silently changes values without source evidence or user control.
- High-pressure urgency, refund celebration theatrics, upsells, or gamification.
- A polished landing page wrapped around an inert prototype.

## Design Principles

1. The return is the product: every manual edit, document extraction, calculation, and agent action operates on one understandable structured object.
2. Calm comes from clarity: reveal only what the current decision needs, use plain language, and keep the next action obvious.
3. Automation stays legible: agent proposals show their source, confidence, explanation, and exact field changes before they are accepted.
4. Manual and agent-assisted paths are peers: either path must be complete, and users can move between them without losing state.
5. Trust is earned through deterministic calculations, visible provenance, reversible changes, and honest limits.

## Accessibility & Inclusion

Target WCAG 2.2 AA. The full workflow must support keyboard and screen-reader use, visible focus, programmatic labels and errors, non-color status cues, reduced motion, zoom and text scaling, and touch targets of at least 44 by 44 pixels. Layouts must remain complete and understandable from small mobile screens through wide desktop screens. Tax language should be concise and plain, with explanations available where a term cannot be avoided.
