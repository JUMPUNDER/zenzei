# Zenzei Design System

## Direction

Zenzei is a warm, playful consumer-fintech tax workspace with a quietly visible agent. The visual world borrows from the apps younger filers already love: a cream canvas, a vivid violet primary, soft pastel support colors, generous pill shapes, and characterful display type. Underneath the warmth, the return stays precise: money is tabular, states are explicit, and the agent stays legible.

- Register: product-first, with a supporting marketing landing page.
- Theme: light cream is the authored scene; a complete system-driven dark plum theme preserves the same hierarchy.
- Color strategy: restrained-plus. Violet carries primary actions, current position, links, focus, and active agent state; two pastel fields (violet-soft lavender, sky highlight) carry brand warmth on marketing surfaces and calm info panels. Status pastels (mint, apricot, coral) are reserved for state feedback.
- Design dials: `DESIGN_VARIANCE 6`, `MOTION_INTENSITY 4`, `VISUAL_DENSITY 4`.
- Container model: open layouts on the canvas, pill-shaped navigation and steps, rounded panels for grouped content, lists and ledgers stay open rows.

## Color tokens

Use OKLCH tokens only. Components consume semantic variables, never literal color values.

### Light

```css
:root {
  --background: oklch(0.973 0.014 85);
  --surface: oklch(0.995 0.005 88);
  --surface-strong: oklch(0.952 0.022 85);
  --ink: oklch(0.24 0.032 300);
  --ink-secondary: oklch(0.42 0.038 298);
  --ink-tertiary: oklch(0.52 0.032 296);
  --border: oklch(0.908 0.022 86);
  --border-strong: oklch(0.838 0.038 86);
  --primary: oklch(0.52 0.21 289);
  --primary-hover: oklch(0.455 0.205 289);
  --primary-soft: oklch(0.935 0.042 290);
  --on-primary: oklch(0.985 0.008 90);
  --highlight: oklch(0.44 0.095 243);
  --highlight-soft: oklch(0.925 0.037 240);
  --success: oklch(0.5 0.125 163);
  --success-soft: oklch(0.952 0.048 165);
  --warning: oklch(0.54 0.13 62);
  --warning-soft: oklch(0.962 0.048 72);
  --danger: oklch(0.54 0.19 27);
  --danger-soft: oklch(0.958 0.032 30);
  --on-danger: oklch(0.985 0.008 90);
  --focus-ring: oklch(0.44 0.19 289);
}
```

### Dark

```css
@media (prefers-color-scheme: dark) {
  :root {
    --background: oklch(0.168 0.02 300);
    --surface: oklch(0.215 0.026 298);
    --surface-strong: oklch(0.256 0.03 296);
    --ink: oklch(0.942 0.016 88);
    --ink-secondary: oklch(0.78 0.032 88);
    --ink-tertiary: oklch(0.66 0.032 86);
    --border: oklch(0.31 0.032 294);
    --border-strong: oklch(0.41 0.048 292);
    --primary: oklch(0.74 0.15 292);
    --primary-hover: oklch(0.79 0.128 292);
    --primary-soft: oklch(0.27 0.065 292);
    --on-primary: oklch(0.18 0.05 295);
    --highlight: oklch(0.78 0.085 240);
    --highlight-soft: oklch(0.28 0.052 245);
    --success: oklch(0.76 0.115 165);
    --success-soft: oklch(0.27 0.052 165);
    --warning: oklch(0.79 0.105 70);
    --warning-soft: oklch(0.28 0.058 68);
    --danger: oklch(0.72 0.145 22);
    --danger-soft: oklch(0.28 0.062 22);
    --on-danger: oklch(0.18 0.05 295);
    --focus-ring: oklch(0.84 0.1 292);
  }
}
```

Status colors always appear with text and an icon. Violet remains the sole primary accent; `highlight`/`highlight-soft` is a supporting cool accent used only for informational panels (calculation method, preview file chips) and never for actions or status.

## Typography

Two families through `next/font`:

- **Bricolage Grotesque** (`--font-display`, utility class `font-display`) is the display voice: page titles, section headings, panel titles that start a surface, and the wordmark. Bold/extrabold weights only in display positions.
- **Geist Sans** is the working voice: body copy, labels, buttons, form controls, data.
- **Geist Mono** is used only for tabular money where alignment materially improves scanning.

| Role | Desktop | Mobile | Face | Weight | Line height | Tracking |
| --- | --- | --- | --- | --- | --- | --- |
| Marketing hero | 74px | 46px | Bricolage | 800 | 1.02 | -0.03em |
| Page title | 46px | 36px | Bricolage | 800 | 1.05 | -0.03em |
| Section title | 32px | 28px | Bricolage | 700 | 1.12 | -0.02em |
| Panel title | 20px | 19px | Bricolage | 700 | 1.3 | -0.01em |
| Body large | 18px | 17px | Geist | 400 | 1.6 | 0 |
| Body | 16px | 16px | Geist | 400 | 1.55 | 0 |
| Label / button | 15px | 15px | Geist | 600 | 1.4 | 0 |
| Metadata | 13px | 13px | Geist | 500 | 1.4 | 0 |

- Apply `text-wrap: balance` to headings and `text-wrap: pretty` to explanatory prose.
- Keep prose under 66 characters per line when practical.
- Use tabular figures for all monetary values.
- Buttons, labels, data, and body copy never use the display face.

## Spacing and layout

Base scale: `4, 8, 12, 16, 20, 24, 32, 40, 48, 64, 80` pixels.

- Landing maximum content width: 1280px; inner sections 1152px.
- Product top bar: 80px desktop, 72px mobile.
- Desktop return shell: 220px step rail, flexible workspace, 420-490px agent rail.
- Product workspace padding: 32px at desktop, 20px at mobile.
- Marketing hero top padding must not exceed 96px and the CTA must remain visible in the first viewport.
- At widths below 1100px, the step rail becomes a compact progress header of pill segments and the agent rail enters the document flow inline.
- At widths below 768px, every surface becomes a strict single column with 20px gutters and no horizontal overflow.
- Do not use `h-screen`; use `min-height: 100dvh` where full-height behavior is needed.

## Shape, borders, and elevation

The radius scale expresses friendliness without ballooning:

- Hero preview card and landing feature panels: 20-24px.
- Standard product panels, proposal cards, drop zone, forms-as-cards: 18px.
- Inner cards and info wells inside panels: 14px.
- Inputs, selects, and compact rows: 12px.
- Buttons, chips, step pills, icon wells, avatars: full pill or circle.
- No radius above 28px anywhere; nothing between 24px and 28px except the closing CTA panel.

Borders and elevation:

- Structural dividers are 1px and may soften to `border-border/70` on the cream canvas.
- Default product surfaces sit flat on the canvas; cards that float (hero preview, proposal card, primary buttons) may carry a single tinted violet shadow at up to 8px blur, suppressed entirely in dark mode.
- Never combine a decorative border and a wide soft shadow on one element.
- Focus rings follow the shape of the focused element.

## Component families

### Buttons

- Primary: violet fill, readable on-primary text, 48px minimum height, full pill, semibold label, optional tinted shadow (light mode only).
- Secondary: transparent-warm surface fill, strong border, ink text, 48px minimum height; hover warms toward background and takes the primary border hint.
- Tertiary: text or quiet pill, no decorative container.
- Destructive: danger text or fill, spatially separated from primary work.
- Every variant has default, hover, focus-visible, active, disabled, and loading states.
- Labels stay on one line. Active feedback translates by 1px without shifting surrounding layout.

### Form controls

- Labels always sit above inputs.
- Helper text sits below the field and remains present when useful.
- Errors appear below their field, use `role="alert"` or an associated live region, state the cause, and explain recovery.
- Inputs are at least 48px high and 16px text on mobile, filled with `surface` (not the canvas) so fields read as fields on cream.
- Currency fields show a code-native dollar prefix and preserve integer cents internally.
- Validate on blur or submit, not on every keystroke.

### Return shell

- The left step rail uses pill rows; the active step is solid violet with an on-primary number chip, inactive rows hover to `surface-strong`.
- Mobile progress is a row of equal pill segments; the current segment is solid violet.
- The right rail is the persistent proposal and completeness layer on `surface`, not an open chat window.
- Desktop rails use structural dividers rather than floating containers.
- Mobile keeps the current step visible and places agent proposals inline after the source that caused them.

### Document drop zone

- The drop zone is the Documents page focal point: a large 22px-radius dashed field on `surface`.
- Default border is `border-strong`; hover and drag-active shift it to violet with a `primary-soft` fill and a 2px lift.
- Drag-active, uploading, processed, unsupported, and error states preserve the same dimensions.
- A native file input remains keyboard and screen-reader accessible.
- Document rows include a circular file-icon well, full name, text status, and a clear details control.

### Agent proposal

- A proposal always names the source and exact target field.
- Source attribution appears as a small apricot chip with a sparkle glyph, sentence case, never an uppercase tracked eyebrow.
- Confidence renders as a violet-soft pill next to the title.
- Money is aligned and tabular.
- Evidence is plain text, not hidden behind color.
- `Accept values` is primary; `Reject suggestion` and edit paths remain available.
- Accepted, rejected, stale, and error states retain an audit explanation.
- The agent never appears as a decorative sparkle-only badge or free-form chat composer.

### Calculation ledger

- Use open rows with sparse dividers, not one card per line.
- Income, deduction, taxable income, tax, withholding, and result align in one readable column.
- The final result uses large type but no celebration effects, guarantee language, or green-drenched surface.
- "How this was calculated" sits on the sky highlight panel; it is informational, never actionable color.
- Edit controls have accessible names that include the line they edit.

## Decorative color fields

Marketing surfaces may use soft radial pastel fields (lavender, apricot, sky) blurred behind content on the cream canvas. Rules:

- Fields are decorative only: `aria-hidden`, pointer-events-none, behind content, never carrying meaning.
- They disappear or reduce heavily in dark mode; dark surfaces do not glow.
- Product workspace pages stay free of decorative fields; warmth there comes from tokens, pills, and type.

## Icons and brand

Use `@phosphor-icons/react` only, regular weight by default with bold reserved for focal icons in wells and chips.

- Standard sizes: 20px inline, 24px controls, 32px focal upload icon.
- Required metaphors: ArrowRight, PlayCircle, UploadSimple, FileText, ListChecks, CheckSquare, ChartBar, CheckCircle, Info, ArrowCounterClockwise, Printer, PencilSimple, CloudCheck, Sparkle, and List.
- Icon-only controls require an accessible name and a 44px hit area.
- The landing wordmark is code-native text set in Bricolage Grotesque. The compact agent mark uses the approved standalone Zenzei mark asset inside a circular well.

## Motion

- Default duration: 150-180ms. Complex state transitions may use 240ms.
- Enter with an ease-out-expo style curve; exit is roughly 65 percent of the enter duration.
- Animate transform and opacity for button feedback, proposal acceptance, inline validation, progress changes, drop-zone lift, and mobile menu state.
- No page-load choreography, parallax, marquee, scroll hijack, count-up refund animation, or perpetual motion.
- Under `prefers-reduced-motion: reduce`, remove transform and progress interpolation and use an instant state change or short crossfade.

## Copy lock

The accepted first-viewport landing copy is:

- Brand: `Zenzei`
- Navigation: `How it works`, `Open source`
- Primary action: `Start a return`
- Heading: `Your return, already taking shape.` (the phrase "already taking shape." may render in violet)
- Body: `Drop in your documents. Zenzei turns them into a clear 2025 federal return you can review.`
- Secondary action: `See how it works`
- Next section heading: `One return. Two ways to work.`

Do not add a hero eyebrow, badge, statistic, trust strip, version label, scroll cue, or additional navigation item.

Voice: friendly and plain. Sentence case everywhere; contractions welcome in marketing surfaces; product and legal copy stay exact and unembellished.

## Accessibility and responsive checks

- Target WCAG 2.2 AA, with 7:1 preferred for body ink.
- Preserve semantic landmarks and sequential headings.
- Include a skip link and route-change focus management.
- All workflows work by keyboard; drag and drop always has a button alternative.
- Color never carries status by itself.
- Test at 375, 768, 1024, 1440, and the 1280px landing viewport; also test landscape mobile, 200 percent zoom, reduced motion, and both color schemes.

## Prohibited patterns

No gradient text, glassmorphism, neon or outer glow, generic three-card feature row, nested cards, hero eyebrow, uppercase tracked eyebrows on sections, decorative status dot, account chrome, free-form chat box, confetti, refund celebration, fake metric, fake version string, government seal, stock person, custom cursor, hand-drawn SVG scene, rainbow icon wells, or visible em dash or en dash.
