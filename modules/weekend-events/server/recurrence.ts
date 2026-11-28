/**
 * Turns an event (one-off or repeating) into the actual dates it happens on, in the town's
 * time zone. Repeating rules in the seed: weekly on some days, or monthly on "the 2nd Tuesday" / "the last Sunday".
 */
const TZ = 'America/Toronto';
const DOW = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

export interface Recurrence {
  freq: 'weekly' | 'monthly';
  by_day?: string[];
  by_month_week?: string;
  from: string;
  until: string | null;
  except: string[];
}
export interface TimedEvent {
  starts: string;
  ends: string | null;
  recurrence: Recurrence | null;
}
export interface Occurrence {
  date: string; // local date, YYYY-MM-DD
  startsAt: Date;
  endsAt: Date | null;
}

function offsetMinutes(at: Date): number {
  const label = new Intl.DateTimeFormat('en-US', { timeZone: TZ, timeZoneName: 'longOffset' }).formatToParts(at).find((p) => p.type === 'timeZoneName')?.value ?? 'GMT';
  const m = label.match(/GMT([+-])(\d{2}):(\d{2})/);
  return m ? (m[1] === '-' ? -1 : 1) * (Number(m[2]) * 60 + Number(m[3])) : 0;
}

/** "2026-11-28" and "17:00" in Toronto time -> the exact moment. */
export function localToInstant(date: string, time: string): Date {
  const guess = new Date(`${date}T${time}:00Z`);
  let instant = new Date(guess.getTime() - offsetMinutes(guess) * 60000);
  const again = offsetMinutes(instant);
  instant = new Date(guess.getTime() - again * 60000);
  return instant;
}

/** The Toronto date (YYYY-MM-DD), weekday number (0 = Sunday) and time (HH:MM) of a moment. */
export function localParts(at: Date) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false, weekday: 'short' }).formatToParts(at).map((p) => [p.type, p.value]));
  const weekday = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(parts.weekday);
  return { date: `${parts.year}-${parts.month}-${parts.day}`, weekday, time: `${parts.hour === '24' ? '00' : parts.hour}:${parts.minute}` };
}

const addDays = (date: string, n: number) => new Date(Date.parse(`${date}T12:00:00Z`) + n * 86400000).toISOString().slice(0, 10);

function matchesMonthWeek(date: string, rule: string): boolean {
  const [which, day] = rule.split('-');
  const d = new Date(`${date}T12:00:00Z`);
  if (DOW[d.getUTCDay()] !== day) return false;
  const dom = d.getUTCDate();
  const daysInMonth = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  return which === 'last' ? dom + 7 > daysInMonth : Math.ceil(dom / 7) === Number(which);
}

/** Every occurrence that starts between `from` and `to`. */
export function occurrencesBetween(ev: TimedEvent, from: Date, to: Date): Occurrence[] {
  const base = localParts(new Date(ev.starts));
  const length = ev.ends ? new Date(ev.ends).getTime() - new Date(ev.starts).getTime() : null;
  const make = (date: string): Occurrence => {
    const startsAt = localToInstant(date, base.time);
    return { date, startsAt, endsAt: length === null ? null : new Date(startsAt.getTime() + length) };
  };

  if (!ev.recurrence) {
    const o = make(base.date);
    return o.startsAt >= from && o.startsAt <= to ? [o] : [];
  }

  const rec = ev.recurrence;
  const first = localParts(from).date > rec.from ? localParts(from).date : rec.from;
  const last = rec.until && rec.until < localParts(to).date ? rec.until : localParts(to).date;
  const out: Occurrence[] = [];
  for (let date = first, n = 0; date <= last && n < 800; date = addDays(date, 1), n++) {
    if (rec.except.includes(date)) continue;
    const weekday = DOW[new Date(`${date}T12:00:00Z`).getUTCDay()];
    const hit = rec.freq === 'weekly' ? (rec.by_day ?? []).includes(weekday) : rec.by_month_week ? matchesMonthWeek(date, rec.by_month_week) : false;
    if (!hit) continue;
    const o = make(date);
    if (o.startsAt >= from && o.startsAt <= to) out.push(o);
  }
  return out;
}

/** "This weekend": from now (or this Friday) through Sunday night, Toronto time. */
export function weekendRange(now = new Date()): { from: Date; to: Date } {
  const today = localParts(now);
  const toFriday = today.weekday >= 1 && today.weekday <= 4 ? 5 - today.weekday : 0;
  const daysToSunday = today.weekday === 0 ? 0 : 7 - today.weekday;
  const from = toFriday ? localToInstant(addDays(today.date, toFriday), '00:00') : now;
  const to = localToInstant(addDays(today.date, daysToSunday), '23:59');
  return { from, to };
}

export function daysFromNow(days: number, now = new Date()) {
  return { from: now, to: localToInstant(addDays(localParts(now).date, days), '23:59') };
}
