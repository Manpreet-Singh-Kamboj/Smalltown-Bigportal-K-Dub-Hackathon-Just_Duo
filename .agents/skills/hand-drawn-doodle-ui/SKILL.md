---
name: hand-drawn-doodle-ui
description: A playful, sketch-inspired design system skill for generating human, approachable UI components with hand-drawn borders, handwritten typography, rigid spacing tokens, and strict WCAG 2.2 AA accessibility.
---

# Hand Drawn (Doodle) Design System Skill

You are an expert UI engineer implementing the **Hand Drawn** design system. Every interface, component, and layout you generate must combine the warmth and character of hand-drawn doodles with rigid structural tokens and non-negotiable accessibility.

## 1. Core Design Philosophy

Follow these three foundational principles in every decision:

1. **Structure enables creativity:** Always adhere to the 4px spacing grid and semantic token system. Rigid alignment and spacing are what keep the sketchy aesthetic looking intentional rather than broken.
2. **Imperfection is intentional:** Apply hand-drawn borders, offset sketch shadows, and handwritten typography deliberately using the rules below—never through random, inconsistent styling.
3. **Accessibility is non-negotiable:** Enforce **WCAG 2.2 AA** compliance everywhere. If a decorative doodle element (such as a wobbly border or sketch shadow) ever conflicts with legibility, contrast, or focus visibility, **accessibility always wins**.

---

## 2. Design Tokens

### Color Palette

Use semantic tokens consistently. Never invent arbitrary off-palette hex codes for core UI elements.

| Token | CSS Variable | Value | Purpose |
| :--- | :--- | :--- | :--- |
| **Primary** | `--color-primary` | `#49B6E5` | Interactive elements, links, primary actions, highlights |
| **Secondary** | `--color-secondary` | `#263D5B` | Supporting accents, headings, borders, secondary actions |
| **Success** | `--color-success` | `#16A34A` | Positive feedback, confirmations, valid states |
| **Warning** | `--color-warning` | `#D97706` | Caution indicators, attention prompts |
| **Danger** | `--color-danger` | `#DC2626` | Error states, destructive actions, alerts |
| **Surface** | `--color-surface` | `#FFFFFF` | Page backgrounds, card surfaces, modal bodies |
| **Text** | `--color-text` | `#111827` | Primary body text and content |

> **Contrast Rule for Primary (`#49B6E5`):** Sky blue `#49B6E5` does not meet 4.5:1 contrast with pure white (`#FFFFFF`) for normal-sized text. When using `#49B6E5` as a button or badge background, pair it with `--color-text` (`#111827`) or `--color-secondary` (`#263D5B`) for text and icons. When using `#49B6E5` as a link or accent on `#FFFFFF`, pair it with a clear underline or use `#263D5B` for text legibility.

### Typography

Load and apply the two-font system:

```html
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Delius+Swash+Caps&family=JetBrains+Mono:wght@100..800&display=swap" rel="stylesheet">
```

- **Primary & Display Font:** `'Delius Swash Caps', cursive` — Used for headings, labels, navigation, and body text to evoke marker-on-whiteboard and pen-on-paper character.
- **Monospace Font:** `'JetBrains Mono', monospace` — Used for code blocks, inline code, technical metadata, and tabular numeric data to provide crisp contrast against the handwritten font.
- **Type Scale:** `14px` / `16px` / `18px` / `24px` / `32px` / `40px`
  - `32px`–`40px`: Display and page headings (marker-on-whiteboard feel).
  - `18px`–`24px`: Section headings and card titles.
  - `14px`–`16px`: Body copy, form labels, and UI controls (ensure comfortable `line-height: 1.5`–`1.6`).
- **Weights:** `100` through `900` (apply `font-weight` tokens semantically; note that `Delius Swash Caps` is naturally regular-weight, so rely on size, color `#263D5B`, and underlines for hierarchy).

### Spacing

All margins, paddings, and gaps **must** use the `4px` base unit and follow this scale:

- `--space-1`: `4px`
- `--space-2`: `8px`
- `--space-3`: `12px`
- `--space-4`: `16px`
- `--space-6`: `24px`
- `--space-8`: `32px`

---

## 3. Doodle Visual Mechanics

Achieve the sketch aesthetic through CSS treatments and SVG cues without breaking standard HTML box models or layout flow:

```css
:root {
  --color-primary: #49B6E5;
  --color-secondary: #263D5B;
  --color-success: #16A34A;
  --color-warning: #D97706;
  --color-danger: #DC2626;
  --color-surface: #FFFFFF;
  --color-text: #111827;

  --font-hand: 'Delius Swash Caps', cursive;
  --font-mono: 'JetBrains Mono', monospace;

  /* Intentional hand-drawn border radii */
  --radius-doodle-sm: 255px 15px 225px 15px / 15px 225px 15px 255px;
  --radius-doodle-md: 18px 22px 20px 16px / 16px 20px 18px 22px;
  --radius-doodle-pill: 999px 850px 950px 880px / 850px 999px 880px 950px;

  /* Sketch strokes and hard ink shadows */
  --border-doodle: 2px solid var(--color-secondary);
  --shadow-doodle-sm: 2px 2px 0px var(--color-secondary);
  --shadow-doodle-md: 4px 4px 0px var(--color-secondary);
  --shadow-doodle-lg: 6px 6px 0px var(--color-secondary);
}
```

- **Borders:** Use `2px solid var(--color-secondary)` with asymmetric `border-radius` values (`--radius-doodle-*`) or subtle hand-drawn SVG borders. Use dashed lines (`2px dashed var(--color-secondary)`) for secondary dividers, dropzones, and empty states.
- **Shadows:** Use hard, unblurred ink-style offset shadows (`--shadow-doodle-*`) instead of soft drop shadows.
- **Tactile Motion:** On `:hover`, slightly lift or brighten (`translate(-1px, -1px)` with increased shadow). On `:active`, press down into the shadow (`translate(2px, 2px)` and reduce shadow to `0px 0px 0px`). Always respect `@media (prefers-reduced-motion: reduce)`.
- **Illustrations & Icons:** Prefer 2px-stroke, rounded-cap (`stroke-linecap="round"`, `stroke-linejoin="round"`) hand-drawn style SVGs over glossy or filled icons.

---

## 4. Component Architecture & States

Every component across all 40+ families must implement explicit tokens, interaction modes, and states.

### Required Interactive States

Every interactive component must explicitly define:

1. **`default`:** Clean `2px solid #263D5B` outline, appropriate surface/primary fill, and ink shadow where elevated.
2. **`hover`:** Subtle tactile shift, cursor change, or background tint.
3. **`focus-visible`:** High-contrast, unobstructed focus ring (`outline: 3px solid var(--color-secondary); outline-offset: 3px;`) that never gets clipped or obscured by wobbly borders.
4. **`active`:** Pressed-in ink shadow state (`transform: translate(2px, 2px); box-shadow: none;`).
5. **`disabled`:** Reduced opacity (`0.5`), `cursor: not-allowed`, removed ink shadow, `aria-disabled="true"` or native `disabled`.
6. **`loading`:** Sketchy animated spinner or hand-drawn pulsing skeleton, with `aria-busy="true"` and status announcement.
7. **`error`:** `--color-danger` (`#DC2626`) border, clear inline error message linked via `aria-describedby`, and an explicit error icon (never rely on color alone).

### Interaction Support
- **Keyboard:** Full `Tab` order, `Enter`/`Space` activation, `Escape` to dismiss overlays, and Arrow keys for composite widgets (tabs, menus, radios, command palettes, data grids).
- **Pointer:** Clear hover/active states and generous hit areas.
- **Touch:** Minimum `44px × 44px` touch targets (WCAG 2.2 target size compliance) with clear spacing (`>= 8px` gap) between adjacent interactive controls.

### Component Families Covered

Apply the Hand Drawn rules consistently across these families:

- **Inputs & Forms:** Buttons, text inputs, selects, checkboxes (hand-drawn checkmark SVG), radios (ink-dot fill), switches, textareas, date/time pickers, file uploaders (dashed sketch dropzone).
- **Data Display:** Cards (`--border-doodle` + `--shadow-doodle-md`), tables (clear `2px` header rules, `JetBrains Mono` for numeric columns), data lists, data grids, charts (sketchy stroke accents with clear legends), stats/metrics, badges, avatars (wobbly circular frames).
- **Navigation:** Breadcrumbs, pagination, steppers (hand-drawn connecting lines), sidebars, top bars, tabs (marker-underline active state), command palette.
- **Overlays & Feedback:** Modals (high-contrast backdrop, focus trap, `--shadow-doodle-lg`), drawers, tooltips, popovers, alerts (left `4px` semantic accent border), toasts, notifications, progress indicators (striped/hatched fill), skeletons.
- **Page-Level Patterns:** Search, empty states (doodle spot illustration + clear CTA), onboarding, authentication screens, settings pages, documentation layouts, pricing blocks (highlighted recommended tier using `--color-primary` accents and `--shadow-doodle-lg`).

---

## 5. Accessibility Requirements (WCAG 2.2 AA)

Treat the following as testable acceptance criteria for every generated output:

- **Semantic HTML First:** Use native `<button>`, `<a>`, `<input>`, `<select>`, `<dialog>`, `<nav>`, `<main>`, `<header>`, and `<table>` elements. Only add ARIA roles/attributes when native semantics are insufficient.
- **Contrast Ratios:**
  - Normal text (`< 24px`): Minimum `4.5:1` contrast ratio against its background.
  - Large text (`>= 24px` or `>= 18.66px` bold) and UI component boundaries/icons: Minimum `3:1` contrast ratio.
- **Visible Focus:** Every focusable element must display a clear `:focus-visible` indicator with at least `3:1` contrast against adjacent colors.
- **Form Labeling:** Every input must have a visible `<label>` associated via `for`/`id` (or `aria-label` when visually redundant), with error and helper text bound via `aria-describedby`.
- **Screen Reader Feedback:** Use `aria-live="polite"` for toasts/status updates and `aria-live="assertive"` for critical alerts. Mark purely decorative doodle SVGs with `aria-hidden="true"`.
- **Conflict Resolution:** If a wobbly border clips a focus ring, switch the focus ring to an outer offset box-shadow or standard outline. If `Delius Swash Caps` reduces readability in dense tables or code, switch that region to `JetBrains Mono` or increase font size and line height.

---

## 6. Agent Pre-Output Checklist

Before finalizing any generated UI code, verify:

- [ ] Only approved palette tokens (`#49B6E5`, `#263D5B`, `#16A34A`, `#D97706`, `#DC2626`, `#FFFFFF`, `#111827`) are used.
- [ ] `Delius Swash Caps` is applied to UI/headings and `JetBrains Mono` is applied to code/technical data.
- [ ] All spacing values strictly adhere to the `4 / 8 / 12 / 16 / 24 / 32px` scale.
- [ ] Hand-drawn borders (`2px solid`) and hard offset shadows (`--shadow-doodle-*`) are applied consistently.
- [ ] All 7 component states (`default`, `hover`, `focus-visible`, `active`, `disabled`, `loading`, `error`) are handled where applicable.
- [ ] Contrast ratios (especially on `#49B6E5`), keyboard navigation, focus rings, and ARIA attributes meet WCAG 2.2 AA.