import { describe, expect, it } from 'vitest';
import { addDays, mondayOf } from './week';

describe('weeks run Monday to Sunday', () => {
  it('finds the Monday for any day of the week', () => {
    expect(mondayOf('2026-11-23')).toBe('2026-11-23'); // Monday
    expect(mondayOf('2026-11-28')).toBe('2026-11-23'); // Saturday
    expect(mondayOf('2026-11-29')).toBe('2026-11-23'); // Sunday
    expect(mondayOf('2026-11-30')).toBe('2026-11-30'); // next Monday
  });
  it('adds days across a month end', () => {
    expect(addDays('2026-11-28', 7)).toBe('2026-12-05');
    expect(addDays('2026-12-01', -7)).toBe('2026-11-24');
  });
});
