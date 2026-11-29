import { describe, expect, it } from 'vitest';
import { DEFAULT_SELECTION, FIELDS, PRESETS, PRESET_IDS, RETRO, cleanSelection, declarations, readabilityProblems, selectionSchema, themeCss, tokenSchema } from './tokens';

describe('site themes', () => {
  it.each(PRESET_IDS)('the %s preset is complete and easy to read', (id) => {
    expect(tokenSchema.safeParse(PRESETS[id].tokens).success).toBe(true);
    expect(readabilityProblems(PRESETS[id].tokens)).toEqual([]);
  });
  it('the default is the current look', () => {
    expect(DEFAULT_SELECTION.base).toBe('retro');
    expect(PRESETS.retro.tokens).toBe(RETRO);
    expect(themeCss(DEFAULT_SELECTION)).toContain('--primary:#1f5a43');
  });
  it('every field has a CSS value', () => {
    expect(FIELDS.length).toBeGreaterThan(30);
    expect(Object.keys(RETRO).sort()).toEqual(FIELDS.map((f) => f.id).sort());
  });
  it('flags text that is hard to read', () => {
    expect(readabilityProblems({ ...RETRO, ink: '#cccccc' }).length).toBeGreaterThan(0);
  });
  it('writes uneven corners for the hand-drawn style and none for a zero shadow', () => {
    expect(declarations({ ...RETRO, radiusStyle: 'wobbly' })).toMatch(/--radius:[\d.]+px [\d.]+px [\d.]+px [\d.]+px \/ /);
    expect(declarations({ ...RETRO, shadowSize: 0 })).toContain('--press-md:none');
  });
  it('rejects bad values', () => {
    expect(selectionSchema.safeParse({ ...DEFAULT_SELECTION, base: 'neon' }).success).toBe(false);
    expect(selectionSchema.safeParse({ ...DEFAULT_SELECTION, overrides: { primary: 'red' } }).success).toBe(false);
    expect(selectionSchema.safeParse({ ...DEFAULT_SELECTION, overrides: { headingFont: '#000000' } }).success).toBe(false);
    expect(tokenSchema.safeParse({ ...RETRO, baseSize: 9 }).success).toBe(false);
    expect(tokenSchema.safeParse({ ...RETRO, headingFont: 'comic-sans' }).success).toBe(false);
  });
  it('repairs a saved theme with missing or junk parts', () => {
    const c = cleanSelection({ base: 'nope', custom: { primary: 'xx' }, overrides: { primary: '#123456', bogus: '#000000' }, modules: { 'weekend-events': 'riso', bad: 'zzz' } });
    expect(c.base).toBe('retro');
    expect(c.custom).toEqual(RETRO);
    expect(c.overrides).toEqual({ primary: '#123456' });
    expect(c.modules).toEqual({ 'weekend-events': 'riso' });
  });
});
