import { z } from 'zod';
import { provider } from './provider';

/**
 * Visit tracking. Events carry an anonymous session id. Anything shown to businesses
 * must be aggregated into groups; use countByEntity (which enforces a minimum group size).
 */
export const MIN_GROUP_SIZE = 5;

export const eventSchema = z.object({
  sessionId: z.string().min(8).max(64),
  eventType: z.enum(['page_view', 'search', 'click_out', 'share', 'rsvp']),
  path: z.string().max(300).optional(),
  entityType: z.string().max(50).optional(),
  entityId: z.string().max(100).optional(),
  meta: z.record(z.unknown()).optional(),
});
export type TrackEvent = z.infer<typeof eventSchema> & { userId?: string | null };

export async function track(event: TrackEvent) {
  await provider.record(event);
}

/** Counts per entity for a window of days. Counts below the minimum group size are hidden. */
export async function countByEntity(entityType: string, entityId: string, days = 7) {
  const count = await provider.countDistinctSessions(entityType, entityId, days);
  return count < MIN_GROUP_SIZE ? { visible: false as const } : { visible: true as const, count };
}
