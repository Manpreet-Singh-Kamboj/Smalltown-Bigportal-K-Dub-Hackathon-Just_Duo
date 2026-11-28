// Today's tracking store is our own Postgres table. To use another analytics service,
// rewrite these functions; the rest of the app only calls tracking.ts.
import { and, eq, gte, sql } from 'drizzle-orm';
import { getDb } from '../database';
import { activityEvents } from '../../core/db/schema';
import type { TrackEvent } from './tracking';

export const provider = {
  async record(e: TrackEvent) {
    await getDb()
      .insert(activityEvents)
      .values({
        sessionId: e.sessionId,
        userId: e.userId ?? null,
        eventType: e.eventType,
        path: e.path,
        entityType: e.entityType,
        entityId: e.entityId,
        meta: e.meta,
      });
  },

  async countDistinctSessions(entityType: string, entityId: string, days: number) {
    const since = new Date(Date.now() - days * 86_400_000);
    const [row] = await getDb()
      .select({ n: sql<number>`count(distinct ${activityEvents.sessionId})::int` })
      .from(activityEvents)
      .where(
        and(
          eq(activityEvents.entityType, entityType),
          eq(activityEvents.entityId, entityId),
          gte(activityEvents.createdAt, since),
        ),
      );
    return row?.n ?? 0;
  },
};
