# Riso Design Skill for AI Agents

## Overview

Riso is a playful, joyful, two-color risograph-inspired design system skill file that instructs AI coding assistants to generate interfaces that feel printed, tactile, bright, and handmade without becoming messy. Its aesthetic is built around a single warm off-white paper surface, a fluorescent pink interaction color, a deep federal-blue heading and shadow color, Space Grotesk typography, and offset print effects that mimic risograph misregistration.

Unlike systems that alternate section backgrounds, use many accent colors, or rely on gradients and shadows for polish, Riso stays intentionally constrained. The entire product sits on one continuous paper-like background. Blue carries text, headings, outlines, and the signature offset print-shadow. Pink is reserved for interaction, selection, active states, and joyful emphasis.

When you feed this skill file to an AI assistant, every generated component — buttons, cards, forms, navigation, modals, alerts, dashboards, onboarding screens, marketing pages, empty states, and illustration blocks — should inherit the Riso visual logic: warm paper canvas, two-color print rhythm, fluorescent pink action cues, federal-blue structure, flat surfaces, slight offset layers, playful typography, and explicit accessible states.

The result is a UI system that feels like a modern digital product printed through a joyful two-color risograph press: bold, imperfect, warm, graphic, and implementation-ready.

---

## Design Tokens

### Color Palette

Riso uses a deliberately narrow palette. The core system is built on fluorescent pink, federal blue, and a warm paper surface. Semantic state colors exist for functional feedback only.

| Token | Value | Purpose |
| :--- | :--- | :--- |
| **Primary** | `#F237A1` | Fluorescent pink interaction color for buttons, links, selected states, focus accents, highlights |
| **Secondary** | `#2C40A7` | Federal blue for headings, body emphasis, outlines, dividers, and offset print-shadow |
| **Success** | `#16A34A` | Positive feedback, completed states, valid fields |
| **Warning** | `#D97706` | Caution states, review prompts, incomplete steps |
| **Danger** | `#DC2626` | Errors, destructive actions, invalid fields |
| **Surface** | `#FFFFFF` | Utility foreground surface only; avoid as the full-page canvas |
| **Text** | `#111827` | Default readable text when federal blue is too visually heavy |

The signature relationship is between warm paper, fluorescent pink, and federal blue. Most of the interface should feel complete using only paper and blue. Pink should appear when the user can act, select, focus, continue, or respond.

### Warm Paper Surface

The brand requires a single warm off-white paper surface running through every section. Because the provided base token uses `surface=#FFFFFF`, implementations should add a semantic paper token rather than using pure white as the dominant page background.

**Recommended semantic surface roles:**

| Semantic Token | Recommended Value | Purpose |
| :--- | :--- | :--- |
| `paper` | `#FFF8EC` | Continuous warm off-white page canvas |
| `paper-deep` | `#F7EBD8` | Optional subtle paper variation for low-emphasis print areas |
| `ink-blue` | `#2C40A7` | Headings, borders, print shadows, high-emphasis structure |
| `ink-pink` | `#F237A1` | Interaction, selection, focus, playful highlight |
| `object-surface` | `#FFFFFF` | Cards, forms, modals, and foreground objects when extra contrast is needed |
| `print-shadow` | `#2C40A7` | Offset shadow or registration layer |
| `focus-ring` | `#F237A1` | Visible keyboard focus indicator |

The full app should sit on `paper`. Do not alternate major sections between white, gray, blue, pink, and cream. Riso’s coherence depends on the feeling of one continuous sheet.

### Color Usage Principles

Riso color usage follows five rules:

1. **Paper is the world** — every major section sits on the same warm off-white surface.
2. **Blue is the ink** — headings, outlines, dividers, and offset print-shadows use secondary.
3. **Pink drives interaction** — primary actions, active states, selected states, and focus accents use primary.
4. **Two-color logic wins** — avoid adding unrelated accent colors for decoration.
5. **Semantic colors remain semantic** — success, warning, and danger appear only for real state feedback.

> **Contrast Note:** Do not use pink as ordinary body text unless contrast has been verified. Fluorescent pink is visually powerful but may not meet contrast requirements for small text on light paper. Use blue or dark text for readable copy and reserve pink for large labels, filled controls, icons, selection markers, and emphasis.

---

## Typography

Riso uses **Space Grotesk** for primary and display typography. This gives the system a friendly, contemporary, slightly offbeat voice that pairs well with risograph-inspired print texture.

### Font Families

| Role | Font | Usage |
| :--- | :--- | :--- |
| **Primary** | `Space Grotesk` | Body copy, UI text, labels, forms, navigation, buttons |
| **Display** | `Space Grotesk` | Hero headings, section titles, card headings, campaign statements |
| **Mono** | `Overpass Mono` | Code, technical values, timestamps, IDs, print-style metadata |

* `Space Grotesk` should be used confidently. It has enough personality to feel playful, but enough clarity to support product UI.
* `Overpass Mono` should be reserved for code, metadata, issue numbers, timestamps, technical labels, and compact system values. Do not use monospace as a decorative replacement for the main typography unless the content is technical.

### Type Scale

Riso uses a simple, implementation-friendly type scale:

| Size | Usage |
| :--- | :--- |
| `12px` | Captions, metadata, helper text, small badges |
| `14px` | Secondary UI text, labels, navigation, compact body copy |
| `16px` | Default body text, inputs, buttons, paragraphs |
| `20px` | Card titles, small section headings, feature labels |
| `24px` | Page section headings, modal titles, larger feature headings |
| `32px` | Hero headings, campaign statements, major print-poster moments |

Large type is central to the Riso look. Headings should feel bold and print-like, but the scale should remain disciplined. Do not make every component oversized.

### Weight

The available weight range is `100` through `900`, but Riso should rely on a practical subset:

* `400` for body copy
* `500` for labels, buttons, and navigation
* `600` for card headings and section labels
* `700` for page headings and hero statements
* `800–900` only for rare poster-like display moments

Avoid very thin weights. Risograph-inspired interfaces need enough typographic density to hold up against bright color and offset effects.

### Print-Like Typographic Treatments

Riso can use typographic treatments that feel printed, but they must remain readable.

**Recommended treatments:**
* Large blue headings on warm paper
* Pink underlines for interactive links
* Blue uppercase labels for small print-style metadata
* Offset blue shadow behind large pink or paper-filled display text
* Slightly playful spacing in hero headings
* Short mono labels for print-run metadata or technical details

Avoid distorted type, excessive letter spacing, low-contrast pastel text, or decorative type effects that reduce readability.

**Example label style:**
```css
.riso-label {
  font-family: var(--font-primary);
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: var(--ink-blue);
}
```

---

## Spacing

Riso uses a `4px`-based spacing scale:

| Token | Value | Usage |
| :--- | :--- | :--- |
| `space-1` | `4px` | Tiny inline gaps, icon-label spacing, small print offsets |
| `space-2` | `8px` | Badge padding, helper text gaps, compact stacks |
| `space-3` | `12px` | Button padding, form spacing, card micro-layout |
| `space-4` | `16px` | Default component padding, card content, nav spacing |
| `space-6` | `24px` | Card grids, section groups, illustration spacing |
| `space-8` | `32px` | Major sections, hero spacing, print-poster rhythm |

Spacing in Riso should feel generous and rhythmic. Print-inspired effects, offset shadows, bold headings, and color blocks need room to breathe.

**Use larger spacing around:**
* Hero typography
* Offset shadow cards
* Pink primary CTAs
* Illustrated print blocks
* Empty-state graphics
* Feature grids
* Section headers

A Riso screen should feel joyful and full, but not cluttered.

---

## The Riso Look

Riso has a specific visual identity based on risograph print constraints: limited color, visible layering, offset registration, and warm paper.

### One Continuous Paper Canvas

The entire app should live on one warm off-white paper background.

* **Do:**
  * Use `paper` as the page background.
  * Keep every major section on the same paper surface.
  * Use spacing, type, cards, and print blocks to create section rhythm.
  * Let pink and blue provide energy.
  * Keep white surfaces limited to foreground objects when needed.
* **Do not:**
  * Alternate full-width sections between pink, blue, white, and gray.
  * Use pure white as the dominant page background.
  * Use cold gray SaaS shells.
  * Treat paper as only a hero background.
  * Add unrelated background gradients.

The interface should feel like one continuous printed sheet.

### Two-Color Print Logic

The system should feel like it was designed for a two-color print run. Pink and blue should be used deliberately, often in layered or offset relationships.

* **Use blue for:** Headings, Body emphasis, Borders, Dividers, Print-shadows, Large typographic blocks, Secondary controls, Structural graphic marks.
* **Use pink for:** Primary actions, Links, Active navigation, Selected states, Focus accents, Small highlight blocks, Interactive icons, Completion or progress emphasis when not semantic.

Avoid introducing unrelated decorative colors. If the UI needs more variety, use scale, spacing, outlines, texture, offset, and typography instead.

### Offset Print-Shadow

The signature Riso effect is an offset blue print-shadow. This should mimic ink misregistration, not a realistic drop shadow.

**Recommended shadow tokens:**
```css
:root {
  --print-shadow-sm: 3px 3px 0 var(--ink-blue);
  --print-shadow-md: 6px 6px 0 var(--ink-blue);
  --print-shadow-lg: 10px 10px 0 var(--ink-blue);
}
```

**Rules:**
* Use blue offset shadows, not black shadows.
* Use no blur.
* Use shadows sparingly on important cards, buttons, stickers, and hero objects.
* Do not create soft elevation.
* Do not layer many shadows in one area.
* Leave enough spacing so shadows do not collide with nearby content.

This is a print-registration effect, not a material elevation system.

### Fluorescent Pink Interaction

Pink is the only interaction driver. It should be the color users learn to associate with action.

* **Use pink for:** Primary buttons, Active links, Focus rings, Selected tabs, Toggle active states, Checkbox/radio selected states, Hover accents, Progress markers, Interactive illustrations.
* Do not use pink randomly on decorative shapes if it competes with primary actions. Pink should feel like the product’s “touch this” signal.

### Federal Blue Structure

Federal blue carries the system’s structure and print identity. It should appear more often than pink, especially in text-heavy interfaces.

* **Use blue for:** Headings, Borders, Print shadows, Dividers, Icons, Secondary buttons, Card frames, Section labels, Large graphic blocks.

Blue provides stability. Pink provides action.

### Flat Print Surfaces

Riso should feel flat, printed, and tactile. Avoid polished digital effects.

* **Avoid:** Soft drop shadows, Glassmorphism, Background blur, Glossy gradients, Metallic effects, 3D cards, Overly realistic paper textures, Multi-color illustration palettes, Neon glow effects.

Subtle paper grain is acceptable when it is decorative, non-essential, and does not reduce contrast. It should be implemented as a low-opacity texture layer, not as noisy content.

### Joyful Imperfection

Riso may include slight misregistration, offset blocks, ink-like texture, playful shapes, and graphic asymmetry. These elements should make the interface feel human and printed.

* **Use imperfection through:** Offset blue shadows, Slightly shifted duplicate shapes, Halftone or grain textures, Simple two-color illustrations, Irregular sticker-like blocks, Bold print-poster layouts.
* Do not use imperfection in ways that harm alignment, readability, keyboard focus, or layout predictability.

---

## Component Coverage

The Riso skill file should guide full interface generation across product UI, marketing pages, education tools, creative apps, onboarding flows, dashboards, and editorial layouts.

### Buttons

Buttons should feel like printed stickers or inked action blocks. Primary buttons should use fluorescent pink and must clearly signal interactivity.

| Variant | Usage |
| :--- | :--- |
| **Primary** | Main actions, submit, save, continue, create |
| **Secondary** | Supporting actions, alternate paths |
| **Tertiary** | Inline actions, text links, low-emphasis controls |
| **Destructive** | Delete, remove, reset, irreversible actions |
| **Disabled** | Unavailable actions |
| **Loading** | Processing actions |

**Primary button rules:**
* Use primary pink as the main interaction color.
* Use dark text on pink when required for contrast.
* Use Space Grotesk at `14px` or `16px`.
* Use `500` or `700` weight depending on emphasis.
* Use blue outline or blue offset print-shadow when appropriate.
* Avoid soft shadows and gradients.
* Preserve clear `hover`, `focus-visible`, `active`, `disabled`, `loading`, and `error` states.

| State | Required Behavior |
| :--- | :--- |
| **Default** | Pink fill or pink text treatment, clear label, optional blue offset shadow |
| **Hover** | Offset grows, underline appears, or pink fill becomes stronger |
| **Focus-visible** | High-contrast pink or blue outline with offset |
| **Active** | Offset compresses or button shifts into print-shadow |
| **Disabled** | Muted but readable; no hover offset |
| **Loading** | Preserves width; shows spinner or progress label |
| **Error** | Uses danger styling and explanatory text when the action fails |

**Good button labels:** `Start project`, `Save changes`, `Create print`, `Continue`, `Upload artwork`, `Export file`, `Delete print`. *(Avoid vague labels like Submit, Click here, or Go.)*

### Links

Links should use pink as the interaction cue and should be distinguishable beyond color.

* Use pink for link emphasis and add underline for inline links.
* Use visible `focus-visible` outlines or underline changes.
* Avoid using blue-only links if blue is also used for headings.
* Do not rely on color alone and keep labels specific (e.g., `View print guide`, `Read setup notes`, `Learn about file formats`).

### Cards

Cards should feel like printed paper objects on the same paper canvas. They may use blue outlines, pink accents, and blue offset print-shadows.

* Keep the page background as warm paper. Use white or slightly lighter paper only when a foreground object needs separation.
* Use blue borders or dividers and blue offset print-shadow for featured cards.
* Avoid soft shadows and gray card backgrounds.
* Keep padding on the spacing scale, use clear heading hierarchy, and ensure long content wraps cleanly.
* Interactive cards must have proper button or link semantics.

| Variant | Usage |
| :--- | :--- |
| **Standard card** | General content, summaries, feature panels |
| **Print card** | Featured content with blue offset shadow |
| **Action card** | Card with pink interaction cue |
| **Illustration card** | Two-color artwork or graphic callout |
| **Data card** | Compact metric or dashboard summary |
| **Empty-state card** | Missing content with one clear next action |

### Forms

Forms should feel friendly, printed, and easy to complete. The risograph style should not make forms harder to scan.

* Labels must always be visible; placeholder text must not replace labels.
* Inputs should use paper or white fill with blue border and `16px` text.
* `focus-visible` states should use pink and must be obvious.
* Error messages must be linked to fields programmatically, required fields indicated accessibly, and validation must not rely on color alone.

**Recommended input styling:**
```css
.input {
  background: var(--object-surface);
  color: var(--text);
  border: 2px solid var(--ink-blue);
  border-radius: 12px;
  padding: 12px 16px;
  font-family: var(--font-primary);
  font-size: 16px;
}

.input:focus-visible {
  outline: 3px solid var(--ink-pink);
  outline-offset: 3px;
}
```

### Navigation

Navigation should feel like print-shop wayfinding: clear, bold, and color-constrained.

* Use Space Grotesk at `14px` or `16px`, blue for base nav labels, and pink for active or interactive emphasis.
* Reinforce active state with underline, marker, border, or filled block (more than color alone).
* Keep the nav on the same paper surface and preserve keyboard navigation with visible `focus-visible` states.
* Patterns include simple top nav on paper, pink active underline, blue outlined tabs, sticker-like selected pills, sidebar with blue section labels, and breadcrumbs as typographic print marks.

### Hero Sections

Hero sections are the strongest expression of the Riso system. They should feel like a joyful two-color poster printed on warm paper.

* Use the continuous paper background, large blue Space Grotesk headings, pink for the primary CTA, and blue offset print-shadow on major text or hero artwork.
* Include simple two-color graphic blocks when helpful; avoid multi-color illustrations.
* Do not use a full-width pink or blue hero background that breaks the continuous paper canvas unless it is a contained poster object.

### Illustration and Graphic Blocks

Illustrations should feel risograph-like: simple, joyful, and limited to pink and blue on paper.

* Use only pink, blue, and paper unless semantic meaning requires another color.
* Use offset registration intentionally, simple geometric or hand-cut shapes, and subtle grain or halftone.
* Hide decorative illustrations from assistive technologies (`aria-hidden="true"`), and do not let them cover text, focus outlines, or controls.
* **Good motifs:** Stars, dots, waves, arrows, stamps, abstract blobs, print-registration marks, halftone circles, folded-paper cards, poster frames, and simple characters rendered in two colors.

### Badges and Tags

Badges should feel like small printed labels or stamps.

* Use blue outline or blue text for neutral badges, pink for selected/active/interactive badges, and semantic colors only for real state.
* Keep labels short (`Draft`, `New`, `Studio`, `Selected`, `Ready`) at `12px` or `14px`. Do not create a rainbow tag system.

### Tables and Data

Riso can support data displays, but dense data should stay clear and not become overly decorative.

* Keep tables on the paper surface with blue text, blue headers, or blue dividers, and `Overpass Mono` for technical values.
* Use pink only for active selection or interactive controls, and semantic colors for real state feedback.
* Support horizontal scroll or responsive card transformation on small screens, and avoid print shadows inside dense tables.

### Modals and Overlays

Modals should feel like printed cards placed on the paper canvas.

* Use white or paper foreground surface, blue border, optional blue offset print-shadow, clear title text, pink for the primary action, and danger styling for destructive confirmations.
* Trap focus inside the modal, close on `Escape` unless explicit confirmation is required, and return focus to the triggering element after close.

### Alerts and Feedback

Alerts should be clear, semantic, and visually consistent with the two-color system.

* Use semantic colors only for actual feedback, include text labels and recovery guidance, and never rely on color alone.
* Use blue structure where possible, pink only if the alert includes an action, and make dismiss controls keyboard accessible.

| State | Recommended Copy |
| :--- | :--- |
| **Success** | Changes saved. |
| **Warning** | Review the artwork size before exporting. |
| **Error** | The file could not be uploaded. Try again. |
| **Info** | Your draft is saved automatically. |
| **Destructive** | Delete this print? This action cannot be undone. |

### Loading States

Loading states should feel printed and playful without delaying the user.

* Patterns: Pink progress line, blue outlined skeleton blocks, two-color spinner, print-dot loading pattern, and short loading text (`Preparing preview…`, `Exporting file…`, `Searching prints…`, `Uploading artwork…`, `Saving changes…`).
* Preserve layout dimensions, include accessible loading text, respect `prefers-reduced-motion`, and avoid flashing animations.

### Empty States

Empty states are a strong opportunity for the Riso style. They should be cheerful, simple, and action-oriented.

* Use the warm paper background, a blue heading, a two-color illustration or print mark, clear explanation of what is missing (`No prints yet.`, `Your print shelf is empty.`), and one clear pink primary action.

---

## Accessibility

Riso enforces **WCAG 2.2 AA** as a baseline. The bright, print-inspired palette is joyful, but it requires careful contrast handling.

### Core Accessibility Requirements

* Text must meet WCAG 2.2 AA contrast against its background.
* Every interactive element must be reachable and operable by keyboard with a visible `focus-visible` state.
* Color must never be the only indicator of state.
* Form errors must be visually and programmatically associated with fields.
* Semantic HTML must be used before ARIA.
* Touch targets should be large enough for comfortable interaction.
* Motion must respect `prefers-reduced-motion`.
* Decorative print textures and illustrations must not reduce readability or disrupt reading order.

### Contrast Requirements

* Use blue or dark text for normal body copy; do not use pink for small body text on paper unless contrast passes.
* Text on pink buttons should be contrast-tested (dark text `#111827` is often safer than white text).
* Blue text on paper is preferred for headings. Semantic state colors must be tested against paper and card surfaces.

### Focus States & Keyboard Interaction

* **Preferred focus treatments:** `3px` pink outline with offset, pink underline plus outline for links, blue border plus pink outer ring for inputs. Never hide focus styles behind offset shadows.
* **Keyboard rules:** Buttons activate with `Enter` and `Space`; links activate with `Enter`; modals trap and return focus; tabs, menus, and popovers support expected arrow/escape navigation; focus order matches visual order.

### Motion Accessibility

Riso may use small, joyful motion that feels like a printed object shifting slightly (`100–180ms` for hover/active, `160–220ms` for popovers, `180–260ms` for modals, `300–600ms` for non-essential decorative motion). Always respect `prefers-reduced-motion` and avoid flashing elements.

---

## Content and Tone

Riso uses concise, confident, helpful copy with a joyful, friendly edge.

* **Voice Principles:** Clear, Friendly, Confident, Short, Helpful, Action-oriented, Lightly playful.
* **Print-Inspired Copy Standards:** Keep print metaphors useful (`Create print`, `Prepare preview`, `Export artwork`, `Print shelf`, `Draft saved`, `Artwork uploaded`). Avoid confusing jargon (`Ink it up`, `Blast the press`, `Make magic`, `Do the thing`).

| Weak Copy | Better Copy |
| :--- | :--- |
| Submit | Save changes |
| Click here | View print guide |
| Go | Create print |
| Oops! | The request failed. |
| Invalid input | Enter a valid email address. |
| No data | No prints yet. |
| Are you sure? | Delete this print? |

---

## How to Use with AI Tools

### Cursor and Claude Code
Add the Riso skill file to your project so the assistant can use it as design-system context while generating UI code:
```bash
npx typeui.sh riso
```
Save it as `SKILL.md` or another project-level instruction file.

**Example prompts:**
* *"Create a joyful landing page using the Riso design system."*
* *"Build accessible button, card, input, and modal components with pink interaction states and blue offset print-shadows."*
* *"Refactor this dashboard into a two-color risograph interface on a continuous warm paper canvas."*
* *"Create an empty state with a two-color print illustration and one clear primary action."*

### Claude, ChatGPT, Windsurf, Copilot, & v0
Add the markdown file as project knowledge, paste it into custom instructions, or include it in repository-level rules (`.github/copilot-instructions.md`). Prompt for concrete implementation details: continuous paper canvas, pink interaction rules, blue typography and print-shadows, two-color illustration constraints, and accessibility requirements.

---

## Design Philosophy

1. **The Paper Never Changes:** The warm off-white paper surface is the environment. Every section belongs to the same sheet.
2. **Two Colors Create the World:** Blue structures the page. Pink invites interaction. Together, they create energy without needing a large palette.
3. **Offset Is Personality:** The blue offset print-shadow gives the interface its risograph character—ink misregistration, not digital elevation.
4. **Playful Still Means Precise:** Tokens, spacing, states, focus behavior, and typography remain predictable.
5. **Texture Supports, Never Obscures:** Paper grain and halftone add warmth without reducing contrast or interfering with reading.
6. **Accessibility Protects the Joy:** Contrast, keyboard support, visible focus states, semantic markup, and clear copy are non-negotiable.

---

## Anti-Patterns

Avoid these implementations when generating Riso-style interfaces:
* Alternating major sections between multiple background colors or using pure white full-page backgrounds.
* Using pink as normal small body text without contrast testing, or randomly on every decorative object.
* Replacing the two-color system with a rainbow palette or multi-color illustrations.
* Soft drop shadows, blurred shadows, glassmorphism, glossy gradients, or 3D effects.
* Heavy paper texture that reduces readability.
* Low-contrast text on pink or paper, placeholder-only form labels, or focus states hidden behind print-shadows.
* Decorative print marks that appear interactive but are not reachable by keyboard.
* Vague labels (`Submit`, `Click here`, `Go`) or color-only state indicators.
* One-off spacing values outside the `4 / 8 / 12 / 16 / 24 / 32px` scale, or components missing required interactive states.

---

## Migration Notes

When adapting an existing interface to Riso, migrate in this order:
1. Replace the page background with a continuous warm `paper` token and remove alternating full-width section backgrounds.
2. Replace unrelated accent colors with the two-color pink (`#F237A1`) and blue (`#2C40A7`) system.
3. Assign blue to headings, borders, dividers, and print-shadows; assign pink to primary interactions, active states, focus accents, and selected states.
4. Replace soft shadows with blur-free blue offset print-shadows and remove gradients, glass effects, and glossy treatments.
5. Convert illustrations to two-color pink and blue artwork where possible.
6. Apply `Space Grotesk` across primary/display typography and `Overpass Mono` for code/metadata.
7. Normalize type sizes to `12 / 14 / 16 / 20 / 24 / 32px` and spacing to `4 / 8 / 12 / 16 / 24 / 32px`.
8. Add explicit `hover`, `focus-visible`, `active`, `disabled`, `loading`, and `error` states, and replace vague labels with clear action copy.
9. Test contrast across all surfaces, verify keyboard navigation and screen reader behavior, and run the QA checklist before shipping.

---

## QA Checklist

Use this checklist when reviewing generated UI against the Riso design skill:

### Visual System
- [ ] The entire app sits on one continuous warm off-white paper surface (`#FFF8EC`).
- [ ] Major sections do not alternate between unrelated background colors.
- [ ] Pink (`#F237A1`) is reserved for interaction, selection, focus, and emphasis.
- [ ] Blue (`#2C40A7`) carries headings, borders, dividers, and offset print-shadows.
- [ ] Blue offset print-shadows are blur-free and used intentionally; soft shadows, glassmorphism, and gradients are avoided.
- [ ] Paper grain or texture does not reduce readability, and illustrations follow the two-color palette.

### Typography
- [ ] `Space Grotesk` is used for primary and display typography; `Overpass Mono` is reserved for technical values.
- [ ] Type sizes adhere to the `12 / 14 / 16 / 20 / 24 / 32px` scale.
- [ ] Pink is not used for small text unless contrast passes.

### Components & Accessibility
- [ ] Buttons include `default`, `hover`, `focus-visible`, `active`, `disabled`, `loading`, and `error` states.
- [ ] Links are distinguishable beyond color alone (e.g., underlines).
- [ ] Forms use visible labels and programmatically linked error messages.
- [ ] Modals trap focus and return focus after closing.
- [ ] Text contrast meets WCAG 2.2 AA (including text on pink buttons and paper).
- [ ] Keyboard navigation and `focus-visible` rings are clear and unobstructed.
- [ ] Motion respects `prefers-reduced-motion`.

### Content
- [ ] CTA labels are specific and action-oriented (`Create print`, `Save changes`).
- [ ] Error messages explain what happened and how to recover; destructive actions state consequences.
- [ ] Print metaphors clarify rather than obscure meaning.