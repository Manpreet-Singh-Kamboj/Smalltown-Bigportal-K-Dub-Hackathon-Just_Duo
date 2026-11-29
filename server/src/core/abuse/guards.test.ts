import { describe, expect, it } from 'vitest';
import { overLimit } from './guards';

describe('rate limit', () => {
  it('lets requests through up to the limit, then asks to wait', () => {
    const now = 1_000_000;
    for (let i = 0; i < 3; i++) expect(overLimit('t:a', 3, 60_000, now)).toBe(0);
    expect(overLimit('t:a', 3, 60_000, now + 10_000)).toBe(50);
  });

  it('starts a fresh window once the old one ends', () => {
    const now = 2_000_000;
    for (let i = 0; i < 4; i++) overLimit('t:b', 3, 60_000, now);
    expect(overLimit('t:b', 3, 60_000, now + 60_000)).toBe(0);
  });

  it('counts each address on its own', () => {
    const now = 3_000_000;
    for (let i = 0; i < 4; i++) overLimit('t:c', 3, 60_000, now);
    expect(overLimit('t:d', 3, 60_000, now)).toBe(0);
  });
});
