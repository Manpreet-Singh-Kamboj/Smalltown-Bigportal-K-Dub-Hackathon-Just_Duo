import { describe, expect, it } from 'vitest';
import { openStatus } from './hours';

// 2026-11-20 is a Friday. Toronto is UTC-5 in November, so 15:00Z = 10:00 local.
const at = (iso: string) => new Date(iso);
const base = { status: 'open', hours: { fri: [['09:00', '17:00']], sat: [['18:00', '01:00']], sun: [], mon: [], tue: [], wed: [], thu: [] } };

describe('openStatus', () => {
  it('open during the day', () => {
    expect(openStatus(base as never, at('2026-11-20T15:00:00Z'))).toEqual({ open: true, label: 'Open until 5 p.m.' });
  });
  it('closed before opening, says when it opens', () => {
    expect(openStatus(base as never, at('2026-11-20T12:00:00Z')).label).toBe('Closed. Opens at 9 a.m.');
  });
  it('late-night hours carry past midnight', () => {
    // Sunday 00:30 local = Saturday's 18:00-01:00 interval is still running
    expect(openStatus(base as never, at('2026-11-22T05:30:00Z')).open).toBe(true);
  });
  it('unknown hours are reported as unknown, not closed', () => {
    expect(openStatus({ status: 'open', hours: null, hours_note: 'By appointment' }, at('2026-11-20T15:00:00Z'))).toEqual({
      open: null,
      label: 'By appointment',
    });
  });
  it('holiday exception closes the day', () => {
    const b = { ...base, hours_exceptions: [{ date: '2026-11-20', closed: true, note: 'Staff day' }] };
    expect(openStatus(b as never, at('2026-11-20T15:00:00Z'))).toEqual({ open: false, label: 'Closed today (Staff day)' });
  });
  it('seasonal business is closed out of season', () => {
    const b = { ...base, seasonal: { open_from: '05-01', open_to: '09-30' } };
    expect(openStatus(b as never, at('2026-11-20T15:00:00Z')).label).toBe('Closed for the season');
  });
  it('a closed business stays closed', () => {
    expect(openStatus({ status: 'closed' }, at('2026-11-20T15:00:00Z')).open).toBe(false);
  });
});
