import { describe, expect, it } from 'vitest';
import { localParts, localToInstant, occurrencesBetween, weekendRange } from './recurrence';

describe('time zone helpers', () => {
  it('converts Toronto local time to the right moment in winter and summer', () => {
    expect(localToInstant('2026-11-28', '10:00').toISOString()).toBe('2026-11-28T15:00:00.000Z'); // EST
    expect(localToInstant('2027-07-01', '10:00').toISOString()).toBe('2027-07-01T14:00:00.000Z'); // EDT
  });
  it('handles the day the clocks change', () => {
    expect(localToInstant('2027-03-14', '12:00').toISOString()).toBe('2027-03-14T16:00:00.000Z');
  });
  it('reads local date and weekday back from a moment', () => {
    const p = localParts(new Date('2026-11-29T03:30:00Z')); // Saturday evening in Toronto
    expect(p.date).toBe('2026-11-28');
    expect(p.weekday).toBe(6);
    expect(p.time).toBe('22:30');
  });
});

describe('occurrencesBetween', () => {
  const weekly = { starts: '2026-11-21T08:00-05:00', ends: '2026-11-21T12:00-05:00', recurrence: { freq: 'weekly' as const, by_day: ['Sa'], from: '2026-11-07', until: '2027-04-24', except: ['2026-12-26'] } };

  it('lists a weekly event and skips the excepted date', () => {
    const dates = occurrencesBetween(weekly, new Date('2026-11-27T00:00:00Z'), new Date('2027-01-05T00:00:00Z')).map((o) => o.date);
    expect(dates).toEqual(['2026-11-28', '2026-12-05', '2026-12-12', '2026-12-19', '2027-01-02']);
  });
  it('keeps the local start time across the clock change', () => {
    const [o] = occurrencesBetween(weekly, new Date('2027-04-10T00:00:00Z'), new Date('2027-04-12T00:00:00Z'));
    expect(o.startsAt.toISOString()).toBe('2027-04-10T12:00:00.000Z'); // 8 am EDT
    expect(o.endsAt?.toISOString()).toBe('2027-04-10T16:00:00.000Z');
  });
  it('stops at the until date', () => {
    expect(occurrencesBetween(weekly, new Date('2027-05-01T00:00:00Z'), new Date('2027-06-01T00:00:00Z'))).toEqual([]);
  });
  it('finds the last Sunday of the month', () => {
    const monthly = { starts: '2026-09-27T14:00-04:00', ends: null, recurrence: { freq: 'monthly' as const, by_month_week: 'last-Su', from: '2026-05-31', until: '2027-01-31', except: [] } };
    const dates = occurrencesBetween(monthly, new Date('2026-11-01T00:00:00Z'), new Date('2027-02-01T00:00:00Z')).map((o) => o.date);
    expect(dates).toEqual(['2026-11-29', '2026-12-27', '2027-01-31']);
  });
  it('returns a one-off event only inside the range', () => {
    const once = { starts: '2026-12-31T20:00-05:00', ends: null, recurrence: null };
    expect(occurrencesBetween(once, new Date('2026-12-01T00:00:00Z'), new Date('2027-01-05T00:00:00Z'))).toHaveLength(1);
    expect(occurrencesBetween(once, new Date('2026-12-01T00:00:00Z'), new Date('2026-12-20T00:00:00Z'))).toHaveLength(0);
  });
});

describe('weekendRange', () => {
  it('on a Wednesday starts Friday and ends Sunday night', () => {
    const { from, to } = weekendRange(new Date('2026-11-25T15:00:00Z'));
    expect(localParts(from).date).toBe('2026-11-27');
    expect(localParts(to).date).toBe('2026-11-29');
    expect(localParts(to).time).toBe('23:59');
  });
  it('on a Saturday starts now', () => {
    const now = new Date('2026-11-28T15:00:00Z');
    expect(weekendRange(now).from).toEqual(now);
  });
});
