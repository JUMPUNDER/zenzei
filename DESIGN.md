# Zenzei Design System

## Direction

Zenzei is a calm, precise tax workspace with a quietly visible agent. It should feel like late-morning light on a clean home desk after the paperwork has been sorted: focused, reassuring, human, and free of urgency.

- Register: product-first, with a supporting marketing landing page.
- Theme: light is the authored scene; a complete system-driven dark theme preserves the same hierarchy.
- Color strategy: restrained. Cobalt is limited to primary actions, current position, links, focus, and active agent state.
- Design dials: `DESIGN_VARIANCE 5`, `MOTION_INTENSITY 3`, `VISUAL_DENSITY 4`.
- Container model: open layouts, structural rails, lists, ledgers, drop zones, and a small number of purposeful panels.

## Accepted visual specifications

- `design/concepts/landing-desktop.png`: landing first viewport and next-section rhythm.
- `design/concepts/documents-desktop.png`: desktop return shell, upload state, document list, and agent rail.
- `design/concepts/summary-desktop.png`: calculation ledger, final status, and completeness rail.
- `design/concepts/documents-mobile.png`: mobile progress, upload, inline agent proposal, and bottom action.
- `public/images/hero-desk.png`: standalone production hero photograph. It is not a UI screenshot and must not receive a color overlay.

The concept screenshots are visual references only. Navigation, forms, values, controls, and agent content remain code-native.

## Color tokens

Use OKLCH tokens only. Components consume semantic variables, never literal color values.

### Light

```css
:root {
  --background: oklch(1 0 0);
  --surface: oklch(0.985 0.004 230);
  --surface-strong: oklch(0.965 0.012 235);
  --ink: oklch(0.18 0.025 255);
  --ink-secondary: oklch(0.42 0.025 250);
  --ink-tertiary: oklch(0.52 0.02 245);
  --border: oklch(0.9 0.012 235);
  --border-strong: oklch(0.82 0.025 240);
  --primary: oklch(0.54 0.2 255);
  --primary-hover: oklch(0.49 0.195 255);
  --primary-soft: oklch(0.965 0.025 250);
  --on-primary: oklch(0.99 0.004 230);
  --success: oklch(0.5 0.145 150);
  --success-soft: oklch(0.97 0.028 150);
  --warning: oklch(0.54 0.13 75);
  --warning-soft: oklch(0.97 0.035 75);
  --danger: oklch(0.52 0.18 25);
  --danger-soft: oklch(0.97 0.03 25);
  --focus-ring: oklch(0.38 0.15 255);
}
```

### Dark

```css
@media (prefers-color-scheme: dark) {
  :root {
    --background: oklch(0.13 0.014 255);
    --surface: oklch(0.17 0.018 255);
    --surface-strong: oklch(0.21 0.022 255);
    --ink: oklch(0.95 0.006 235);
    --ink-secondary: oklch(0.76 0.02 240);
    --ink-tertiary: oklch(0.66 0.02 240);
    --border: oklch(0.29 0.022 250);
    --border-strong: oklch(0.39 0.035 250);
    --primary: oklch(0.7 0.16 250);
    --primary-hover: oklch(0.75 0.145 248);
    --primary-soft: oklch(0.22 0.055 250);
    --on-primary: oklch(0.13 0.014 255);
    --success: oklch(0.72 0.13 150);
    --success-soft: oklch(0.21 0.04 150);
    --warning: oklch(0.78 0.12 75);
    --warning-soft: oklch(0.23 0.04 75);
    --danger: oklch(0.72 0.15 25);
    --danger-soft: oklch(0.23 0.045 25);
    --focus-ring: oklch(0.84 0.1 250);
  }
}
```

Status colors always appear with text and an icon. Cobalt remains the sole brand accent.

## Typography

Use one family throughout: Geist Sans through `next/font`. Use Geist Mono only for tabular money where alignment materially improves scanning.

| Role | Desktop | Mobile | Weight | Line height | Tracking |
| --- | --- | --- | --- | --- | --- |
| Marketing hero | 72px | 48px | 600 | 0.98 | -0.035em |
| Product page title | 44px | 34px | 600 | 1.08 | -0.025em |
| Section title | 32px | 28px | 600 | 1.15 | -0.02em |
| Panel title | 20px | 19px | 600 | 1.3 | -0.01em |
| Body large | 18px | 17px | 400 | 1.6 | 0 |
| Body | 16px | 16px | 400 | 1.55 | 0 |
| Label | 14px | 14px | 500 | 1.4 | 0 |
| Metadata | 13px | 13px | 400 | 1.4 | 0 |

- Apply `text-wrap: balance` to `h1` through `h3` and `text-wrap: pretty` to explanatory prose.
- Keep prose under 68 characters per line when practical.
- Use tabular figures for all monetary values.
- Product labels, buttons, and data never use a display or serif face.

## Spacing and layout

Base scale: `4, 8, 12, 16, 20, 24, 32, 40, 48, 64, 80` pixels.

- Landing maximum content width: 1536px.
- Product top bar: 80px desktop, 72px mobile.
- Desktop return shell: 220px step rail, flexible workspace, 420-490px agent rail.
- Product workspace padding: 32px at desktop, 20px at mobile.
- Marketing hero top padding must not exceed 96px and the CTA must remain visible in the first viewport.
- At widths below 1100px, the step rail becomes a compact progress header and the agent rail enters the document flow inline.
- At widths below 768px, every surface becomes a strict single column with 20px gutters and no horizontal overflow.
- Do not use `h-screen`; use `min-height: 100dvh` where full-height behavior is needed.

## Shape, borders, and elevation

- Panels: 14px radius.
- Inputs and compact rows: 10px radius.
- Buttons: full pill.
- Focus rings follow the shape of the focused element.
- Borders: 1px structural dividers and outlines.
- No component combines a decorative border with a wide soft shadow.
- Default product surfaces are flat. A small tinted shadow with at most 8px blur is reserved for a floating menu or sticky mobile action bar.
- No radius above 16px on panels, cards, inputs, or sections.

## Component families

### Buttons

- Primary: cobalt fill, readable on-primary text, 48px minimum height, full pill.
- Secondary: transparent background, strong border, ink text, 48px minimum height.
- Tertiary: text or quiet surface, no decorative container.
- Destructive: danger text or fill, spatially separated from primary work.
- Every variant has default, hover, focus-visible, active, disabled, and loading states.
- Labels stay on one line. Active feedback may translate by 1px without shifting surrounding layout.

### Form controls

- Labels always sit above inputs.
- Helper text sits below the field and remains present when useful.
- Errors appear below their field, use `role="alert"` or an associated live region, state the cause, and explain recovery.
- Inputs are at least 48px high and 16px text on mobile.
- Currency fields show a code-native dollar prefix and preserve integer cents internally.
- Validate on blur or submit, not on every keystroke.

### Return shell

- The left rail communicates position, not global product navigation.
- The right rail is the persistent proposal and completeness layer, not an open chat window.
- Desktop rails use structural dividers rather than floating containers.
- Mobile keeps the current step visible and places agent proposals inline after the source that caused them.

### Document drop zone

- The drop zone is the Documents page focal point.
- Default uses a 1px cobalt dashed border and primary-soft icon well.
- Drag-active, uploading, processed, unsupported, and error states preserve the same dimensions.
- A native file input remains keyboard and screen-reader accessible.
- Document rows include a file icon, full name, text status, and a clear details control.

### Agent proposal

- A proposal always names the source and exact target field.
- Money is aligned and tabular.
- Evidence is plain text, not hidden behind color.
- `Accept values` is primary; `Reject suggestion` and edit paths remain available.
- Accepted, rejected, stale, and error states retain an audit explanation.
- The agent never appears as a decorative sparkle-only badge or free-form chat composer.

### Calculation ledger

- Use open rows with sparse dividers, not one card per line.
- Income, deduction, taxable income, tax, withholding, and result align in one readable column.
- The final result uses large type but no celebration effects, guarantee language, or green-drenched surface.
- Edit controls have accessible names that include the line they edit.

## Icons and brand

Use `@phosphor-icons/react` only, regular weight with a 1.75px visual stroke equivalent.

- Standard sizes: 20px inline, 24px controls, 28-32px focal upload icon.
- Required metaphors: ArrowRight, PlayCircle, UploadSimple, FileText, ListChecks, CurrencyDollarSimple, CheckSquare, ChartBar, CheckCircle, Info, ArrowCounterClockwise, Printer, PencilSimple, CloudCheck, and List.
- Icon-only controls require an accessible name and a 44px hit area.
- The landing wordmark is code-native text. The compact agent mark uses the approved standalone Zenzei mark asset.

## Photography

- `hero-desk.png` is the only photographic moment required in the alpha.
- Preserve its pure-white wall, natural light, neutral wood, paper, kraft folder, gray mug, pen, and restrained plant.
- No overlay or color wash. Use object positioning and a white edge fade around the asset only if needed to blend its boundary.
- Reserve dimensions to prevent layout shift and load it through `next/image` as the landing LCP asset.

## Motion

- Default duration: 180ms. Complex state transitions may use 240ms.
- Enter with an ease-out-expo style curve; exit is roughly 65 percent of the enter duration.
- Animate transform and opacity for button feedback, proposal acceptance, inline validation, progress changes, and mobile menu state.
- No page-load choreography, parallax, marquee, scroll hijack, count-up refund animation, or perpetual motion.
- Under `prefers-reduced-motion: reduce`, remove transform and progress interpolation and use an instant state change or short crossfade.

## Copy lock

The accepted first-viewport landing copy is:

- Brand: `Zenzei`
- Navigation: `How it works`, `Open source`
- Primary action: `Start a return`
- Heading: `Your return, already taking shape.`
- Body: `Drop in your documents. Zenzei turns them into a clear 2025 federal return you can review.`
- Secondary action: `See how it works`
- Next section heading: `One return. Two ways to work.`

Do not add a hero eyebrow, badge, statistic, trust strip, version label, scroll cue, or additional navigation item.

## Accessibility and responsive checks

- Target WCAG 2.2 AA, with 7:1 preferred for body ink.
- Preserve semantic landmarks and sequential headings.
- Include a skip link and route-change focus management.
- All workflows work by keyboard; drag and drop always has a button alternative.
- Color never carries status by itself.
- Test at 375, 768, 1024, 1440, and the 1536px concept viewport; also test landscape mobile, 200 percent zoom, reduced motion, and both color schemes.

## Prohibited patterns

No gradient text, glassmorphism, neon or outer glow, generic three-card feature row, nested cards, giant rounded wrappers, hero eyebrow, decorative status dot, account chrome, free-form chat box, confetti, refund celebration, fake metric, fake version string, government seal, stock person, custom cursor, hand-drawn SVG scene, or visible em dash or en dash.
