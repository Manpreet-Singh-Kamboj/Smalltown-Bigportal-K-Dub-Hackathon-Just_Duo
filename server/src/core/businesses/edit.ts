import { z } from 'zod';

/**
 * What a business page lets people change, and how a change is written onto the record.
 * Used by the owner's live edit, the resident's suggestion, and the admin's approval.
 */

const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use 24-hour times like 09:00');
const spans = z.array(z.tuple([time, time])).max(4);
const DAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const;

const text = (max: number) => z.string().trim().max(max);
const link = z
  .string()
  .trim()
  .max(200)
  .refine((v) => v === '' || /^https?:\/\/[^\s]+$/i.test(v), 'Must start with http:// or https://');

/** Empty string means "clear it". Only the fields below can be changed through the site. */
export const editSchema = z
  .object({
    description: text(600),
    phone: text(30).refine((v) => v === '' || /^[+\d][\d\s().+-]{6,}$/.test(v), 'Enter a phone number'),
    website: link,
    booking_url: link,
    hours_note: text(300),
    owner_text: text(1000),
    hours: z.object(Object.fromEntries(DAYS.map((d) => [d, spans.optional()]))).partial(),
  })
  .partial()
  .strict();

export type EditFields = z.infer<typeof editSchema>;

/** Turns { hours: { mon: [...] } } into { 'hours.mon': [...] }, the same shape the seed queue uses. */
export function flatten(fields: EditFields): Record<string, unknown> {
  const flat: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(fields)) {
    if (v === undefined) continue;
    if (k === 'hours') {
      for (const [day, s] of Object.entries(v as Record<string, unknown>)) if (s !== undefined) flat[`hours.${day}`] = s;
    } else flat[k] = v;
  }
  return flat;
}

/** Reads a value out of a business record using the same flat keys. */
export function currentValue(b: Record<string, unknown>, key: string): unknown {
  if (key.startsWith('hours.')) return (b.hours as Record<string, unknown> | null)?.[key.slice(6)] ?? [];
  if (key === 'owner_text') return (b.owner_content as { text?: string } | null)?.text ?? '';
  return b[key] ?? null;
}

const FIELD_FOR_KEY = (key: string) => (key.startsWith('hours.') ? 'hours' : key === 'owner_text' ? 'owner_content' : key);

/** Writes flat changes onto a business and records who supplied them and when. */
export function applyFields(before: Record<string, unknown>, flat: Record<string, unknown>, sourceLabel: string) {
  const today = new Date().toISOString().slice(0, 10);
  const after: Record<string, unknown> = { ...before };
  for (const [key, value] of Object.entries(flat)) {
    if (key.startsWith('hours.')) {
      after.hours = { ...((after.hours as Record<string, unknown> | null) ?? {}), [key.slice(6)]: value };
    } else if (key === 'owner_text') {
      after.owner_content = value ? { text: value, edited: today } : null;
    } else {
      after[key] = value === '' ? null : value;
    }
  }
  const fields = [...new Set(Object.keys(flat).map(FIELD_FOR_KEY))];
  after.sources = [...((before.sources as unknown[]) ?? []), { fields, source: sourceLabel, as_of: today }];
  after.last_updated = today;
  return after;
}

export const SOURCE_LABELS = {
  owner: 'verified owner',
  admin: 'town admin',
  resident: 'resident suggestion, approved by an admin',
} as const;
