import { z } from 'zod';

/**
 * Site design. A theme is a set of values (colours, fonts, sizes, shapes) that become CSS variables.
 * The stylesheet already reads those variables, so changing a theme never changes a component.
 */

// Fonts we ship (self-hosted in the web app). Admins pick from this list; uploading their own is not built.
export const FONTS = {
  macondo: { label: 'Macondo (hand-painted signs)', css: "'Macondo', 'Georgia', cursive" },
  'plus-jakarta': { label: 'Plus Jakarta Sans (plain and clear)', css: "'Plus Jakarta Sans Variable', system-ui, -apple-system, 'Segoe UI', sans-serif" },
  'delius': { label: 'Delius Swash Caps (marker and pen)', css: "'Delius Swash Caps', 'Comic Sans MS', cursive" },
  inter: { label: 'Inter (neutral)', css: "'Inter Variable', system-ui, -apple-system, 'Segoe UI', sans-serif" },
  'space-grotesk': { label: 'Space Grotesk (friendly, a little offbeat)', css: "'Space Grotesk Variable', system-ui, sans-serif" },
  'jetbrains-mono': { label: 'JetBrains Mono (numbers and code)', css: "'JetBrains Mono', ui-monospace, monospace" },
  'overpass-mono': { label: 'Overpass Mono (print-style labels)', css: "'Overpass Mono', ui-monospace, monospace" },
  georgia: { label: 'Georgia (classic serif, already on every device)', css: "Georgia, 'Times New Roman', serif" },
  system: { label: 'Your device’s own font', css: "system-ui, -apple-system, 'Segoe UI', sans-serif" },
} as const;
export type FontId = keyof typeof FONTS;
const fontIds = Object.keys(FONTS) as [FontId, ...FontId[]];

export interface Field {
  id: string;
  label: string;
  group: 'Colours' | 'Text' | 'Headings' | 'Shape';
  kind: 'color' | 'font' | 'number' | 'choice';
  help?: string;
  min?: number;
  max?: number;
  step?: number;
  options?: { value: string; label: string }[];
}

const color = (id: string, label: string, help?: string): Field => ({ id, label, group: 'Colours', kind: 'color', help });

/** Every setting in a theme. The admin's long form is built from this list. */
export const FIELDS: Field[] = [
  color('primary', 'Main colour', 'Buttons and highlights.'),
  color('onPrimary', 'Text on the main colour', 'Must be easy to read on the main colour.'),
  color('primaryDeep', 'Deep colour', 'Dark bands and strong headings.'),
  color('onDeep', 'Text on the deep colour'),
  color('link', 'Link colour'),
  color('accent', 'Accent colour', 'Small highlights.'),
  color('cream', 'Page background'),
  color('paper', 'Card background'),
  color('surface', 'Input and pop-up background'),
  color('tint', 'Soft panel background'),
  color('ink', 'Text and outline colour'),
  color('muted', 'Quieter text colour'),
  color('line', 'Thin line colour'),
  color('good', 'Good or open'),
  color('goodText', 'Text on good'),
  color('goodBg', 'Good background'),
  color('warn', 'Careful'),
  color('warnBg', 'Careful background'),
  color('bad', 'Problem or closed'),
  color('badText', 'Text on problem'),
  color('badBg', 'Problem background'),
  color('heather', 'Decoration colour: plum'),
  color('river', 'Decoration colour: blue'),
  color('brick', 'Decoration colour: red (also link hover)'),
  { id: 'headingFont', label: 'Heading font', group: 'Text', kind: 'font' },
  { id: 'bodyFont', label: 'Body font', group: 'Text', kind: 'font' },
  { id: 'monoFont', label: 'Numbers and small labels font', group: 'Text', kind: 'font' },
  { id: 'baseSize', label: 'Base text size (px)', group: 'Text', kind: 'number', min: 16, max: 22, step: 1, help: 'Many of our readers are older, so we stop at 16.' },
  { id: 'lineHeight', label: 'Line spacing', group: 'Text', kind: 'number', min: 1.3, max: 2, step: 0.05 },
  { id: 'headingWeight', label: 'Heading weight', group: 'Headings', kind: 'choice', options: ['400', '500', '600', '700', '800', '900'].map((v) => ({ value: v, label: v })) },
  { id: 'h1Max', label: 'Page title size (rem)', group: 'Headings', kind: 'number', min: 2, max: 5, step: 0.1, help: 'On phones it shrinks on its own.' },
  { id: 'h2Max', label: 'Section heading size (rem)', group: 'Headings', kind: 'number', min: 1.4, max: 3, step: 0.1 },
  { id: 'h3Size', label: 'Small heading size (rem)', group: 'Headings', kind: 'number', min: 1.1, max: 2, step: 0.05 },
  { id: 'h2Rule', label: 'Line under section headings', group: 'Headings', kind: 'choice', options: [{ value: 'double', label: 'Double line' }, { value: 'solid', label: 'Single line' }, { value: 'dashed', label: 'Dashed line' }, { value: 'none', label: 'None' }] },
  { id: 'radius', label: 'Corner roundness (px)', group: 'Shape', kind: 'number', min: 0, max: 28, step: 1 },
  { id: 'radiusStyle', label: 'Corner style', group: 'Shape', kind: 'choice', options: [{ value: 'normal', label: 'Even corners' }, { value: 'wobbly', label: 'Hand-drawn, uneven corners' }] },
  { id: 'borderWidth', label: 'Outline thickness (px)', group: 'Shape', kind: 'number', min: 1, max: 4, step: 1 },
  { id: 'shadowSize', label: 'Shadow offset (px, 0 for none)', group: 'Shape', kind: 'number', min: 0, max: 10, step: 1 },
  color('shadowColor', 'Shadow colour'),
];

export type Tokens = Record<string, string | number>;

const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Use a colour like #1f5a43').transform((s) => s.toLowerCase());

function schemaFor(f: Field): z.ZodTypeAny {
  if (f.kind === 'color') return hex;
  if (f.kind === 'font') return z.enum(fontIds);
  if (f.kind === 'number') return z.number().min(f.min!).max(f.max!);
  return z.enum(f.options!.map((o) => o.value) as [string, ...string[]]);
}

export const tokenSchema = z.object(Object.fromEntries(FIELDS.map((f) => [f.id, schemaFor(f)]))).strict();

/** Today's look: the default for the whole site. */
export const RETRO: Tokens = {
  primary: '#1f5a43', onPrimary: '#ffffff', primaryDeep: '#123b2b', onDeep: '#ffffff', link: '#1f5a43', accent: '#e8b33c',
  cream: '#f6f0e1', paper: '#fffdf7', surface: '#ffffff', tint: '#efe6d0', ink: '#1b2a24', muted: '#4a554f', line: '#d8cfb8',
  good: '#2f7d32', goodText: '#14532d', goodBg: '#dcfce7', warn: '#d97706', warnBg: '#fef3c7', bad: '#b3261e', badText: '#8c1d18', badBg: '#fee2e2',
  heather: '#7b3f6e', river: '#2b6f8f', brick: '#a6382b',
  headingFont: 'macondo', bodyFont: 'plus-jakarta', monoFont: 'jetbrains-mono',
  baseSize: 18, lineHeight: 1.65, headingWeight: '400', h1Max: 3.4, h2Max: 2.1, h3Size: 1.3, h2Rule: 'double',
  radius: 14, radiusStyle: 'normal', borderWidth: 2, shadowSize: 4, shadowColor: '#1b2a24',
};

export const PRESETS = {
  retro: { label: 'Retro letterpress (the current look)', note: 'Hand-painted signs, cream paper and pine green.', tokens: RETRO },
  doodle: {
    label: 'Doodle',
    note: 'Sketchy outlines, marker-style headings and sky blue.',
    tokens: {
      ...RETRO,
      primary: '#49b6e5', onPrimary: '#111827', primaryDeep: '#263d5b', onDeep: '#ffffff', link: '#1f4f8a', accent: '#f4c95d',
      cream: '#fffef9', paper: '#ffffff', tint: '#e6f3fb', ink: '#1c2f4a', muted: '#475569', line: '#c5d6e6', brick: '#b42318',
      headingFont: 'delius', bodyFont: 'plus-jakarta', monoFont: 'jetbrains-mono',
      h2Rule: 'dashed', radius: 14, radiusStyle: 'wobbly', borderWidth: 2, shadowSize: 4, shadowColor: '#263d5b',
    },
  },
  neobrutalism: {
    label: 'Neobrutalism',
    note: 'Thick black outlines, hard shadows, yellow and violet.',
    tokens: {
      ...RETRO,
      primary: '#fdc800', onPrimary: '#111827', primaryDeep: '#432dd7', onDeep: '#ffffff', link: '#3a26c4', accent: '#fdc800',
      cream: '#fbfbf9', paper: '#ffffff', tint: '#fff3bf', ink: '#111827', muted: '#475569', line: '#d4d4d8', brick: '#b42318',
      headingFont: 'inter', bodyFont: 'inter', monoFont: 'jetbrains-mono', headingWeight: '800', lineHeight: 1.6,
      h2Rule: 'solid', radius: 6, radiusStyle: 'normal', borderWidth: 3, shadowSize: 6, shadowColor: '#111827',
    },
  },
  riso: {
    label: 'Riso print',
    note: 'Warm paper, fluorescent pink and federal blue, like a two-colour print.',
    tokens: {
      ...RETRO,
      primary: '#f237a1', onPrimary: '#111827', primaryDeep: '#2c40a7', onDeep: '#ffffff', link: '#2c40a7', accent: '#ffd84d',
      cream: '#fff8ec', paper: '#ffffff', tint: '#f7ebd8', ink: '#1f2f8f', muted: '#4a5578', line: '#e6d6bd', brick: '#b42318',
      headingFont: 'space-grotesk', bodyFont: 'space-grotesk', monoFont: 'overpass-mono', headingWeight: '700', lineHeight: 1.6,
      h2Rule: 'solid', radius: 12, radiusStyle: 'normal', borderWidth: 2, shadowSize: 4, shadowColor: '#2c40a7',
    },
  },
} satisfies Record<string, { label: string; note: string; tokens: Tokens }>;
export type PresetId = keyof typeof PRESETS;
export const PRESET_IDS = Object.keys(PRESETS) as [PresetId, ...PresetId[]];

/** What an admin saves. */
export interface ThemeSelection {
  /** The whole site: a preset, or "custom" for the custom theme below. */
  base: PresetId | 'custom';
  /** The full custom theme (starts as a copy of the current look). */
  custom: Tokens;
  /** Colour tweaks laid over a preset. Ignored when the site uses the custom theme. */
  overrides: Record<string, string>;
  /** A different theme for one module: its id, then a preset or "custom". */
  modules: Record<string, PresetId | 'custom'>;
}

export const DEFAULT_SELECTION: ThemeSelection = { base: 'retro', custom: { ...RETRO }, overrides: {}, modules: {} };

const COLOR_IDS = FIELDS.filter((f) => f.kind === 'color').map((f) => f.id);

export const selectionSchema = z
  .object({
    base: z.enum([...PRESET_IDS, 'custom']),
    custom: tokenSchema,
    overrides: z.record(hex).refine((o) => Object.keys(o).every((k) => COLOR_IDS.includes(k)), 'Only colours can be tweaked'),
    modules: z.record(z.string().regex(/^[a-z0-9-]{1,40}$/), z.enum([...PRESET_IDS, 'custom'])),
  })
  .strict();

/** Fills in anything missing so an older saved theme still works. */
export function cleanSelection(saved: unknown): ThemeSelection {
  const s = (saved ?? {}) as Partial<ThemeSelection>;
  const custom = tokenSchema.safeParse({ ...RETRO, ...(s.custom ?? {}) });
  return {
    base: s.base === 'custom' || (s.base && s.base in PRESETS) ? s.base : 'retro',
    custom: custom.success ? (custom.data as Tokens) : { ...RETRO },
    overrides: Object.fromEntries(Object.entries(s.overrides ?? {}).filter(([k, v]) => COLOR_IDS.includes(k) && /^#[0-9a-f]{6}$/i.test(String(v)))) as Record<string, string>,
    modules: Object.fromEntries(Object.entries(s.modules ?? {}).filter(([k, v]) => /^[a-z0-9-]{1,40}$/.test(k) && (v === 'custom' || v in PRESETS))) as ThemeSelection['modules'],
  };
}

/** The values for the whole site. */
export function siteTokens(sel: ThemeSelection): Tokens {
  return sel.base === 'custom' ? sel.custom : { ...PRESETS[sel.base].tokens, ...sel.overrides };
}
export function tokensFor(choice: PresetId | 'custom', sel: ThemeSelection): Tokens {
  return choice === 'custom' ? sel.custom : PRESETS[choice].tokens;
}

const stack = (id: unknown) => FONTS[id as FontId]?.css ?? FONTS.system.css;
const n = (v: unknown) => Number(v);
const r2 = (v: number) => Math.round(v * 100) / 100;

/** CSS variable declarations for a set of values. */
export function declarations(t: Tokens): string {
  const s = n(t.shadowSize);
  const px = (k: number) => `${r2(s * k)}px ${r2(s * k)}px 0 ${t.shadowColor}`;
  const rad = n(t.radius);
  const radius =
    t.radiusStyle === 'wobbly'
      ? `${r2(rad * 1.3)}px ${r2(rad * 1.6)}px ${r2(rad * 1.4)}px ${r2(rad * 1.1)}px / ${r2(rad * 1.1)}px ${r2(rad * 1.4)}px ${r2(rad * 1.3)}px ${r2(rad * 1.6)}px`
      : `${rad}px`;
  const rule = t.h2Rule === 'none' ? 'none' : `${t.h2Rule === 'double' ? 4 : t.h2Rule === 'solid' ? 3 : 2}px ${t.h2Rule} var(--ink)`;
  const h1 = n(t.h1Max);
  const h2 = n(t.h2Max);
  const vars: Record<string, string> = {
    primary: String(t.primary), 'on-primary': String(t.onPrimary), 'primary-deep': String(t.primaryDeep), 'on-deep': String(t.onDeep),
    link: String(t.link), accent: String(t.accent), cream: String(t.cream), paper: String(t.paper), surface: String(t.surface),
    tint: String(t.tint), ink: String(t.ink), muted: String(t.muted), line: String(t.line),
    good: String(t.good), 'good-text': String(t.goodText), 'good-bg': String(t.goodBg), warn: String(t.warn), 'warn-bg': String(t.warnBg),
    bad: String(t.bad), 'bad-text': String(t.badText), 'bad-bg': String(t.badBg),
    heather: String(t.heather), river: String(t.river), brick: String(t.brick),
    sign: stack(t.headingFont), body: stack(t.bodyFont), mono: stack(t.monoFont),
    'base-size': `${n(t.baseSize)}px`, 'line-height': String(t.lineHeight), 'heading-weight': String(t.headingWeight),
    'h1-size': `clamp(${r2(h1 * 0.6)}rem, 6vw, ${h1}rem)`, 'h2-size': `clamp(${r2(h2 * 0.76)}rem, 4vw, ${h2}rem)`, 'h3-size': `${n(t.h3Size)}rem`,
    'h2-rule': rule, radius, border: `${n(t.borderWidth)}px solid var(--ink)`,
    'press-sm': s === 0 ? 'none' : px(0.5), 'press-md': s === 0 ? 'none' : px(1), 'press-lg': s === 0 ? 'none' : px(1.5),
  };
  return Object.entries(vars).map(([k, v]) => `--${k}:${v}`).join(';');
}

/** The whole stylesheet: the site's theme, plus a class for each theme a module might use. */
export function themeCss(sel: ThemeSelection): string {
  const parts = [`html:root{${declarations(siteTokens(sel))}}`];
  for (const id of PRESET_IDS) parts.push(`.theme-p-${id}{${declarations(PRESETS[id].tokens)}}`);
  parts.push(`.theme-p-custom{${declarations(sel.custom)}}`);
  return parts.join('\n');
}

// ---- Reading checks. Text must be easy to read, because many of our readers are older. ----
function luminance(h: string) {
  const c = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
export function contrast(a: string, b: string) {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

const PAIRS: [string, string, string][] = [
  ['ink', 'cream', 'Text on the page background'],
  ['ink', 'paper', 'Text on cards'],
  ['ink', 'surface', 'Text in inputs and pop-ups'],
  ['ink', 'tint', 'Text on soft panels'],
  ['ink', 'accent', 'Text on the accent colour'],
  ['accent', 'primaryDeep', 'Accent colour on the deep colour'],
  ['muted', 'cream', 'Quieter text on the page background'],
  ['muted', 'paper', 'Quieter text on cards'],
  ['link', 'cream', 'Links on the page background'],
  ['link', 'paper', 'Links on cards'],
  ['onPrimary', 'primary', 'Text on the main colour'],
  ['onDeep', 'primaryDeep', 'Text on the deep colour'],
  ['goodText', 'goodBg', 'Text on good'],
  ['badText', 'badBg', 'Text on problem'],
  ['white', 'bad', 'White text on danger buttons (the problem colour)'],
];

/** Pairs of colours that are too hard to read (below 4.5 to 1). Empty means fine. */
export function readabilityProblems(t: Tokens): string[] {
  return PAIRS.flatMap(([fg, bg, label]) => {
    const ratio = contrast(fg === 'white' ? '#ffffff' : String(t[fg]), String(t[bg]));
    return ratio >= 4.5 ? [] : [`${label}: ${ratio.toFixed(1)} to 1, needs at least 4.5 to 1`];
  });
}

/** Problems for everything the selection would show: the site, and each module that has its own theme. */
export function selectionProblems(sel: ThemeSelection): { where: string; problems: string[] }[] {
  const out: { where: string; problems: string[] }[] = [];
  const site = readabilityProblems(siteTokens(sel));
  if (site.length) out.push({ where: 'Whole site', problems: site });
  const seen = new Set<string>();
  for (const [mod, choice] of Object.entries(sel.modules)) {
    if (seen.has(choice)) continue;
    seen.add(choice);
    const p = readabilityProblems(tokensFor(choice, sel));
    if (p.length) out.push({ where: `${mod} (${choice})`, problems: p });
  }
  return out;
}
