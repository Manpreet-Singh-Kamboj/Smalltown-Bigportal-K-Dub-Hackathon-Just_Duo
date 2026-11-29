# Neobrutalism Design Skill for AI Agents

## Overview
Neobrutalism is a bold, high-contrast design system skill file that instructs AI coding assistants to generate interfaces with thick borders, hard shadows, vivid colors, and unapologetic visual weight. Rooted in the brutalist web design movement but refined for modern usability, neobrutalism rejects subtle gradients and soft edges in favor of raw, graphic-forward interfaces that demand attention.

When you feed this skill file to an AI assistant, every generated component — buttons, cards, modals, navigation — carries the signature neobrutalist look: solid black outlines, offset box shadows, bright accent colors, and flat surfaces. The result is an interface that feels loud and intentional without sacrificing structure or usability.

---

## Design Tokens

### Color Palette
Neobrutalism pairs a punchy yellow primary with a deep violet secondary, creating the high-contrast, poster-like energy that defines the style:

| Token | Value | Purpose |
| :--- | :--- | :--- |
| **Primary** | `#FDC800` | Primary actions, highlighted surfaces, and accent blocks |
| **Secondary** | `#432DD7` | Supporting actions, links, and complementary accents |
| **Success** | `#16A34A` | Positive feedback, confirmations, and valid states |
| **Warning** | `#D97706` | Caution indicators and attention prompts |
| **Danger** | `#DC2626` | Error states, destructive actions, and alerts |
| **Surface** | `#FBFBF9` | Background surfaces — an off-white that avoids the sterility of pure white |
| **Text** | `#1C293C` | Body text and content — a deep navy-black that pairs cleanly with the yellow primary |

The yellow-and-violet combination is the visual backbone. The primary yellow (`#FDC800`) fills buttons, highlights, and accent blocks with the saturated, flat color that neobrutalism demands. The deep violet secondary (`#432DD7`) provides a striking contrast for links, secondary actions, and interactive states.

### Typography
Neobrutalism uses **Inter** for all text — a geometric, highly legible typeface that stays clean against the bold visual treatments:

* **Primary and display font:** `Inter` — its neutral geometry lets the thick borders and bright colors carry the personality, while keeping text effortlessly readable.
* **Monospace font:** `JetBrains Mono` — used for code blocks, technical content, and data values.
* **Type Scale:** `13px` / `15px` / `17px` / `21px` / `27px` / `35px`. This odd-number progression creates a type rhythm that feels less templated than standard 14/16/18 scales, complementing the intentionally rough neobrutalist aesthetic.
* **Font Weights:** `100` through `900`, utilizing heavy, impactful headings (`700–900`) to match the visual weight of thick borders and hard shadows.

### Spacing
All spacing follows a **4px base unit** with a scale of:
`4px` / `8px` / `12px` / `16px` / `24px` / `32px`

In neobrutalism, spacing has to work harder than in minimal designs because the thick borders and hard shadows add visual bulk to every element. The consistent spacing scale ensures that the bold graphical treatments don't crowd each other or collapse into visual noise.

---

## The Neobrutalist Look
Beyond tokens and spacing, AI agents must enforce these signature visual treatments:

* **Hard shadows:** Solid, offset box shadows (typically `4px–6px` offset in both axes with `0px` blur, e.g., `box-shadow: 4px 4px 0px #000000;`) instead of soft, diffused shadows. These create a layered, paper-cutout effect.
* **Thick borders:** `2px–3px` solid black (`#000000` or `#1C293C`) borders on interactive elements and containers. Borders are structural, not decorative.
* **Flat surfaces:** No gradients, no transparency, and no glassmorphism. Surfaces use solid fills from the color palette.
* **High contrast:** Text and interactive elements maintain sharp contrast against their backgrounds. The bright yellow and deep violet are used to draw the eye, not to blend in.
* **Bold interactive states:** 
  * *Hover:* Shifts shadows (e.g., translates element slightly and adjusts shadow offset).
  * *Active:* Compresses shadows (e.g., translates element into the shadow with `0px` shadow offset).
  * *Focus:* Uses thick, unmistakable outlines.

---

## Component Coverage
Every generated component must define required states (`default`, `hover`, `focus-visible`, `active`, `disabled`, `loading`, `error`) and cover keyboard, pointer, and touch interactions across over 40 component families:

* **Inputs and forms:** Buttons with hard shadows and thick borders, chunky text inputs, bold selects, checkboxes, radios, switches, textareas, date/time pickers, file uploaders.
* **Data display:** Cards with offset shadows, bordered tables, data lists, data grids, charts, stats/metrics blocks, badges, avatars.
* **Navigation:** Breadcrumbs, pagination, steppers, sidebars, top bars, tabs, command palette.
* **Overlays and feedback:** Modals with solid borders, drawers, tooltips, popovers, alerts, toasts, notifications, progress indicators, skeletons.
* **Page-level patterns:** Search, empty states, onboarding, authentication screens, settings pages, documentation layouts, pricing blocks.

---

## Accessibility
Neobrutalism enforces **WCAG 2.2 AA** compliance as a strict baseline:

* **Keyboard-first interaction:** Thick `focus-visible` outlines that match the neobrutalist border weight (never thin 1px rings that disappear against bold visuals).
* **Color contrast enforcement:** Strict adherence to contrast ratios (e.g., pairing `#FDC800` yellow backgrounds with `#1C293C` dark text rather than white text). Accessibility always overrides aesthetic preference if a conflict arises.
* **Semantic markup:** Proper HTML5 landmarks and ARIA attributes throughout all interactive patterns.

---

## How to Use with AI Tools

### Cursor
Pull the skill file directly into your project directory:
```bash
npx typeui.sh neobrutalism
```
This saves the instructions as `SKILL.md` in your project, which Cursor automatically detects and uses as context during UI generation.

### Claude (Anthropic)
1. Copy or download this `SKILL.md` file.
2. Paste it at the start of a conversation, or upload it to a **Claude Project** as project knowledge.
3. Prompt Claude to generate UI components or full layouts.

### Other AI Tools
Because this file is standard Markdown, it works across any AI coding environment:
* **ChatGPT:** Paste into Custom Instructions or at the beginning of a chat.
* **Windsurf / Codeium:** Place `SKILL.md` in your root project directory.
* **GitHub Copilot:** Add to your repository's `.github/copilot-instructions.md` file.
* **v0 by Vercel:** Paste the Design Tokens and Visual Rules sections directly into your prompt.

---

## Design Philosophy
1. **Boldness is the default:** Every element is designed to be visually assertive. Subtlety is opt-in, not the starting point.
2. **Structure through contrast:** Thick borders and hard shadows create clear visual boundaries without relying on whitespace alone. Hierarchy comes from weight and color, not just size.
3. **Raw doesn't mean reckless:** The aesthetic is governed by strict token rules, spacing grids, and accessibility standards. The look is loud, but the underlying system is disciplined.