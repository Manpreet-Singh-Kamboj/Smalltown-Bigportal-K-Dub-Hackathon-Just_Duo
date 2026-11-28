/**
 * Is a business open right now? Computed on the server in the town's time zone, so everyone
 * sees the same answer. Hours are { mon: [["09:00","17:00"]], ... }. An empty list means
 * closed that day. A close time earlier than the open time means "past midnight".
 */
export type Interval = [string, string];
export interface HoursInput {
  status?: string;
  hours?: Record<string, Interval[]> | null;
  hours_note?: string | null;
  hours_exceptions?: { date: string; closed?: boolean; hours?: Interval[]; note?: string }[] | null;
  seasonal?: { open_from: string; open_to: string } | null;
}
export interface OpenStatus {
  /** null = we don't know. */
  open: boolean | null;
  label: string;
}

const DAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'] as const;

function localParts(now: Date, timeZone: string) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      weekday: 'short',
      hourCycle: 'h23',
    })
      .formatToParts(now)
      .map((p) => [p.type, p.value]),
  );
  const day = DAYS[['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(parts.weekday)];
  return {
    date: `${parts.year}-${parts.month}-${parts.day}`,
    monthDay: `${parts.month}-${parts.day}`,
    day,
    minutes: Number(parts.hour) * 60 + Number(parts.minute),
  };
}

const toMin = (t: string) => {
  const [h, m] = t.split(':').map(Number);
  return h * 60 + m;
};

function fmt(t: string) {
  const [h, m] = t.split(':').map(Number);
  const hour = h % 12 || 12;
  return `${hour}${m ? ':' + String(m).padStart(2, '0') : ''} ${h < 12 || h === 24 ? 'a.m.' : 'p.m.'}`;
}

function inSeason(monthDay: string, s: { open_from: string; open_to: string }) {
  return s.open_from <= s.open_to
    ? monthDay >= s.open_from && monthDay <= s.open_to
    : monthDay >= s.open_from || monthDay <= s.open_to; // season wraps the new year
}

function openIn(intervals: Interval[], minutes: number) {
  for (const [open, close] of intervals) {
    const o = toMin(open);
    const c = toMin(close);
    if (c > o ? minutes >= o && minutes < c : minutes >= o) return close;
  }
  return null;
}

export function openStatus(b: HoursInput, now = new Date(), timeZone = 'America/Toronto'): OpenStatus {
  if (b.status && b.status !== 'open') return { open: false, label: 'Permanently closed' };

  const t = localParts(now, timeZone);
  if (b.seasonal && !inSeason(t.monthDay, b.seasonal)) return { open: false, label: 'Closed for the season' };

  const exception = b.hours_exceptions?.find((e) => e.date === t.date);
  if (exception?.closed) return { open: false, label: `Closed today${exception.note ? ` (${exception.note})` : ''}` };

  if (!b.hours) {
    return { open: null, label: b.hours_note ?? 'Hours not listed' };
  }

  const today = exception?.hours ?? b.hours[t.day] ?? [];
  const closeToday = openIn(today, t.minutes);
  if (closeToday) return { open: true, label: `Open until ${fmt(closeToday)}` };

  // Yesterday's late-night interval can still be running after midnight.
  const yesterday = DAYS[(DAYS.indexOf(t.day) + 6) % 7];
  for (const [open, close] of b.hours[yesterday] ?? []) {
    if (toMin(close) <= toMin(open) && t.minutes < toMin(close)) return { open: true, label: `Open until ${fmt(close)}` };
  }

  const later = today.map(([o]) => toMin(o)).filter((o) => o > t.minutes).sort((a, b2) => a - b2)[0];
  if (later !== undefined) {
    const o = today.find(([open]) => toMin(open) === later)![0];
    return { open: false, label: `Closed. Opens at ${fmt(o)}` };
  }
  return { open: false, label: 'Closed now' };
}
