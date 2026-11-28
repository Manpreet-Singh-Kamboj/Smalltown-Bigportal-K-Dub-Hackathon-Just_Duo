import { describe, expect, it } from 'vitest';
import { flyerBody } from './owner';

const ok = { template: 'menu', theme: 'green', title: 'Saturday bake sale', subtitle: '', items: [{ name: 'Butter tart', note: '2 for 5' }], footer: '', starts: null, ends: null };

describe('flyer input', () => {
  it('accepts a normal flyer', () => {
    expect(flyerBody.safeParse(ok).success).toBe(true);
  });
  it.each([
    ['unknown template', { template: 'poster' }],
    ['unknown colour', { theme: 'pink' }],
    ['empty title', { title: ' ' }],
    ['title too long', { title: 'x'.repeat(61) }],
    ['bad date', { starts: 'tomorrow' }],
    ['end before start', { starts: '2026-12-10', ends: '2026-12-01' }],
    ['too many items', { items: Array.from({ length: 13 }, () => ({ name: 'a', note: '' })) }],
    ['extra field', { html: '<script>' }],
  ])('rejects %s', (_label, patch) => {
    expect(flyerBody.safeParse({ ...ok, ...patch }).success).toBe(false);
  });
});
