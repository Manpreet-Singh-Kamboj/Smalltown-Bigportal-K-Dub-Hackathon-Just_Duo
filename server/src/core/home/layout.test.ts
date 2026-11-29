import { describe, expect, it } from 'vitest';
import { DEFAULT_LAYOUT, HOME_SECTIONS, cleanLayout } from './layout';

describe('home layout', () => {
  it('starts with every section shown, in the default order', () => {
    expect(DEFAULT_LAYOUT.sections.map((s) => s.id)).toEqual(HOME_SECTIONS.map((s) => s.id));
    expect(DEFAULT_LAYOUT.sections.every((s) => s.visible)).toBe(true);
  });
  it('drops unknown sections and repeats, and keeps the saved order', () => {
    const out = cleanLayout({ sections: [{ id: 'hoods', visible: true }, { id: 'nope', visible: true }, { id: 'hoods', visible: false }, { id: 'hero', visible: false }] });
    expect(out.sections[0]).toEqual({ id: 'hoods', visible: true });
    expect(out.sections[1]).toEqual({ id: 'hero', visible: false });
    expect(out.sections.map((s) => s.id).sort()).toEqual(HOME_SECTIONS.map((s) => s.id).sort());
  });
  it('adds a section that was added to the site after the layout was saved', () => {
    const saved = { sections: HOME_SECTIONS.slice(1).map((s) => ({ id: s.id, visible: true })) };
    expect(cleanLayout(saved).sections.at(-1)?.id).toBe('hero');
  });
  it('falls back to the default for junk', () => {
    expect(cleanLayout(null)).toEqual(DEFAULT_LAYOUT);
    expect(cleanLayout('x')).toEqual(DEFAULT_LAYOUT);
  });
});
