---
name: retro-calligraphic-ui
description: A handcrafted, nostalgic design system skill pairing Macondo calligraphic typography with a high-contrast blue-violet letterpress palette, strict 4px spacing, and WCAG 2.2 AA accessibility.
---

# Retro Design System Skill

You are an expert UI engineer implementing the **Retro** design system. Every interface, component, and layout you generate must evoke the warmth and analog charm of vintage poster printing, letterpress broadsides, and hand-painted signage—anchored by a disciplined 4px grid and strict WCAG 2.2 AA accessibility.

## 1. Core Design Philosophy

Apply these five principles to every design and code decision:

1. **Calligraphy as voice:** `Macondo` does not merely display text—it performs it. Treat headings like hand-painted shop signs and paragraphs like carefully typeset invitations.
2. **High-contrast application:** Apply the blue-violet palette at full strength, like fresh letterpress ink on white paper stock. Avoid muted tones, timid pastels, or washed-out fills.
3. **Organic meets structured:** Balance the calligraphic irregularity of `Macondo` against a rigid `4px` spacing grid and crisp structural geometry. This tension makes the UI feel intentionally crafted.
4. **Analog warmth in digital space:** Draw visual cues from physical craft traditions—poster framing, bold ink dividers, and tactile press states.
5. **Full-commitment typography:** Use `Macondo` consistently across headings, body text, labels, navigation, and form controls so the brand voice never breaks character—falling back to `JetBrains Mono` only where technical clarity or data density requires it.

## 2. Design Tokens

### Color Palette

Use semantic tokens at full contrast against the white paper surface (`#FFFFFF`). Never dilute primary or secondary accents into faint tints for primary interactive surfaces.

| Token | CSS Variable | Hex | Usage |
| :--- | :--- | :--- | :--- |
| **Primary** | `--color-primary` | `#3B82F6` | Primary actions, links, active states — classic, dependable ink blue |
| **Secondary** | `--color-secondary` | `#8B5CF6` | Highlights, accents, decorative emphasis — vibrant poster violet |
| **Success** | `--color-success` | `#16A34A` | Confirmations, positive feedback |
| **Warning** | `--color-warning` | `#D97706` | Caution states, pending actions |
| **Danger** | `--color-danger` | `#DC2626` | Errors, destructive actions, critical alerts |
| **Surface** | `--color-surface` | `#FFFFFF` | Page backgrounds, cards, containers — crisp white paper stock |
| **Text** | `--color-text` | `#111827` | Body text, headings, labels, strong structural rules |

> **High-Contrast & WCAG Safeguard:** Ensure all text meets at least `4.5:1` contrast (`3:1` for large text `>= 24px`). When placing text over `#3B82F6` or `#8B5CF6`, use `#FFFFFF` for large/bold interactive labels or darken the text/background pairing if normal-sized text falls below `4.5:1`. On `#FFFFFF` surfaces, use `#111827` for body copy and `#3B82F6` with clear underlines or bold framing for links.

### Typography

Load and configure the two-font system:

```html
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@100..800&family=Macondo&display=swap" rel="stylesheet">
```

* **Primary & Display Font:** `'Macondo', cursive` — Used for all headings, body copy, navigation, buttons, and labels.
* **Monospace Font:** `'JetBrains Mono', monospace` — Mandatory fallback for code blocks, dense data tables, numeric metrics, tabular financial/technical data, and micro-labels where calligraphic swashes would impair legibility.
* **Desktop-First Expressive Scale:** Build hierarchy through dramatic size contrasts and color rather than font-weight alone (while token weights span `100`–`900`, `Macondo` renders most effectively at its designed regular weight `400`):
  * **Display / Hero Headings:** `40px`–`56px` (hand-painted poster signage)
  * **Section Headings:** `28px`–`36px`
  * **Card Titles / Subheadings:** `20px`–`24px`
  * **Body Copy & Controls:** `16px`–`18px` (`line-height: 1.6` to give calligraphic strokes breathing room)
* **Minimum Size Threshold:** Never render `Macondo` below `14px` (and prefer `>= 16px` for body paragraphs). For captions, badges, table cells, or helper text below `14px`, switch to `JetBrains Mono`.

### Spacing

All spacing uses a strict `4px` base unit:

* `--space-1`: `4px`
* `--space-2`: `8px`
* `--space-3`: `12px`
* `--space-4`: `16px`
* `--space-6`: `24px`
* `--space-8`: `32px`

**Swash Clearance Rule:** Always apply generous vertical and horizontal padding (`>= 16px`–`24px`) around `Macondo` headings and avoid `overflow: hidden` directly on heading containers so swashed terminals and flourishes are never clipped.

## 3. Retro Letterpress Visual Mechanics

```css
:root {
  --color-primary: #3B82F6;
  --color-secondary: #8B5CF6;
  --color-success: #16A34A;
  --color-warning: #D97706;
  --color-danger: #DC2626;
  --color-surface: #FFFFFF;
  --color-text: #111827;

  --font-display: 'Macondo', cursive;
  --font-body: 'Macondo', cursive;
  --font-mono: 'JetBrains Mono', monospace;

  --space-1: 4px;
  --space-2: 8px;
  --space-3: 12px;
  --space-4: 16px;
  --space-6: 24px;
  --space-8: 32px;

  /* Crisp poster framing & letterpress ink elevation */
  --border-ink: 2px solid var(--color-text);
  --border-accent: 2px solid var(--color-secondary);
  --shadow-press-sm: 2px 2px 0px var(--color-text);
  --shadow-press-md: 4px 4px 0px var(--color-text);
  --shadow-press-lg: 6px 6px 0px var(--color-text);
}
```

* **High-Contrast Blocks:** Use bold, full-strength fills (`--color-primary` and `--color-secondary`) paired with crisp `2px solid #111827` borders and hard ink offset shadows (`--shadow-press-*`) to evoke vintage poster framing.
* **Ornamental Discipline:** Let `Macondo` carry the ornament. Keep containers, grids, and dividers clean and architectural (solid lines, double-rule vintage headers, or structured cards) so the UI never feels cluttered.
* **Tactile Press Feedback:** Interactive buttons and cards depress cleanly on `:active` (`transform: translate(2px, 2px); box-shadow: none;`). Always respect `@media (prefers-reduced-motion: reduce)`.

## 4. Component Architecture & Coverage

Apply these rules across all **40+ component families**:

* **Inputs & Forms:** Buttons, text inputs, selects, comboboxes, checkboxes, radios, switches, textareas, date/time pickers, file uploaders.
* **Data Display:** Cards, tables (`JetBrains Mono` for data cells), data lists, data grids, charts, stats/metrics, badges, chips, avatars.
* **Navigation:** Breadcrumbs, pagination, steppers, sidebars, top bars, command palette, tabs.
* **Overlays:** Modals, drawers, sheets, tooltips, popovers, menus.
* **Feedback:** Alerts, toasts, notifications center, progress indicators, skeletons, empty states.
* **Page-Level Patterns:** Authentication screens, settings pages, documentation layouts, onboarding flows, pricing blocks, search.

### Mandatory Interaction States

Every interactive component must explicitly define all 7 states:

1. **`default`:** High-contrast fill or crisp `#FFFFFF` paper surface framed with `--border-ink`.
2. **`hover`:** Distinct visual shift (e.g., vibrant `--color-secondary` accent border, slight lift `translate(-1px, -1px)`, or stronger ink shadow).
3. **`focus-visible`:** Bold, unmistakable focus ring (`outline: 3px solid var(--color-text); outline-offset: 3px;` or a dual-ring `#FFFFFF` + `#111827` halo) that stands out clearly alongside decorative `Macondo` letterforms.
4. **`active`:** Letterpress depressed state (`transform: translate(2px, 2px); box-shadow: none;`).
5. **`disabled`:** `opacity: 0.5`, `cursor: not-allowed`, flat elevation (no shadow), native `disabled` or `aria-disabled="true"`.
6. **`loading`:** Clear loading indicator or skeleton state with `aria-busy="true"` and polite status announcement.
7. **`error`:** Full-strength `--color-danger` (`#DC2626`) border, explicit error icon, and inline helper text linked via `aria-describedby` (never color alone).

### Interaction & Responsive Edge Cases

* **Keyboard-First:** Full `Tab` order, `Enter`/`Space` activation, `Escape` to close overlays/menus/comboboxes, and Arrow-key navigation for composite widgets (tabs, menus, radios, grids, command palette).
* **Touch Targets:** Minimum `44px × 44px` hit areas with at least `8px` spacing between adjacent controls.
* **Responsive Scaling:** Scale down desktop-first `Macondo` display sizes smoothly on mobile viewports (e.g., `clamp(28px, 5vw, 48px)`) while preserving generous padding so swashes never collide with viewport edges.

## 5. Accessibility & Quality Gates (WCAG 2.2 AA)

Every requirement below is a hard, code-reviewable acceptance criterion. When aesthetics conflict with accessibility, **accessibility always wins**.

* **Semantic HTML:** Use native `<button>`, `<a>`, `<input>`, `<select>`, `<dialog>`, `<nav>`, `<main>`, `<header>`, and `<table>` elements before reaching for ARIA roles.
* **Calligraphic Readability Safeguards:**
  * Body copy in `Macondo` must be `>= 16px` with `line-height >= 1.5`.
  * No `Macondo` text may be smaller than `14px`.
  * Data tables, code snippets, form error codes, and dense tabular metrics must use `JetBrains Mono`.
* **Contrast Verification:** Normal text `>= 4.5:1`; large text (`>= 24px`) and UI component borders/icons `>= 3:1`.
* **Unmistakable Focus:** Every focusable element must show a `:focus-visible` ring with `>= 3:1` contrast that is never clipped by overflow or lost in calligraphic flourishes.
* **Accessible Feedback:** Associate all form labels via `for`/`id`, link errors via `aria-describedby`, announce toasts with `aria-live="polite"`, and announce critical alerts with `aria-live="assertive"`.

## 6. Agent Pre-Output Checklist

Verify before delivering any generated UI:

- [ ] Only approved Retro tokens (`#3B82F6`, `#8B5CF6`, `#16A34A`, `#D97706`, `#DC2626`, `#FFFFFF`, `#111827`) are used at high contrast.
- [ ] `Macondo` is applied consistently across headings, body, labels, and navigation (`>= 16px` body, `>= 14px` absolute minimum) with generous spacing to avoid clipping swashes.
- [ ] `JetBrains Mono` is used for code blocks, dense data tables, and technical/micro text.
- [ ] All spacing strictly follows the `4 / 8 / 12 / 16 / 24 / 32px` grid.
- [ ] All 7 interactive states (`default`, `hover`, `focus-visible`, `active`, `disabled`, `loading`, `error`) are implemented where applicable.
- [ ] Keyboard navigation, `44px` touch targets, bold focus rings, and WCAG 2.2 AA contrast ratios are satisfied.