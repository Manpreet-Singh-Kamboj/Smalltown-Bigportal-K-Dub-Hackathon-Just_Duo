import { and, eq, gt, lte, sql } from 'drizzle-orm';
import { activityEvents, getDb, MIN_GROUP_SIZE } from '@platform';
import { addDays } from './week';

/** A number is only shown if at least MIN_GROUP_SIZE different visits are behind it. */
const safe = (n: number) => (n >= MIN_GROUP_SIZE ? n : null);

/**
 * A short traffic summary for one business: groups only, never people.
 * The week ends at this business's newest visit (so quiet or seeded data still shows a full week), and is compared to the week before.
 */
export async function trafficSummary(businessId: string) {
  const db = getDb();
  const [{ latest }] = await db
    .select({ latest: sql<Date | null>`max(${activityEvents.createdAt})` })
    .from(activityEvents)
    .where(and(eq(activityEvents.entityType, 'business'), eq(activityEvents.entityId, businessId)));
  const end = latest ? new Date(latest) : new Date();
  const weekAgo = new Date(end.getTime() - 7 * 86400000);
  const twoWeeksAgo = new Date(end.getTime() - 14 * 86400000);

  const visitors = async (from: Date, to: Date) => {
    const [r] = await db
      .select({ n: sql<number>`count(distinct ${activityEvents.sessionId})::int` })
      .from(activityEvents)
      .where(and(eq(activityEvents.entityType, 'business'), eq(activityEvents.entityId, businessId), eq(activityEvents.eventType, 'page_view'), gt(activityEvents.createdAt, from), lte(activityEvents.createdAt, to)));
    return r.n;
  };
  const [thisWeek, lastWeek] = await Promise.all([visitors(weekAgo, end), visitors(twoWeeksAgo, weekAgo)]);

  const grouped = async (key: 'action' | 'referrer' | 'device', eventType: string) => {
    const col = sql<string>`${activityEvents.meta}->>${sql.raw(`'${key}'`)}`; // key is one of three fixed words
    const rows = await db
      .select({ k: col, n: sql<number>`count(distinct ${activityEvents.sessionId})::int` })
      .from(activityEvents)
      .where(and(eq(activityEvents.entityType, 'business'), eq(activityEvents.entityId, businessId), eq(activityEvents.eventType, eventType), gt(activityEvents.createdAt, weekAgo), lte(activityEvents.createdAt, end)))
      .groupBy(col);
    return rows.filter((r) => r.k).map((r) => ({ label: r.k, count: safe(r.n) })).sort((a, b) => (b.count ?? 0) - (a.count ?? 0));
  };

  const [contacts, found, devices] = await Promise.all([grouped('action', 'click_out'), grouped('referrer', 'page_view'), grouped('device', 'page_view')]);

  return {
    from: addDays(weekAgo.toISOString().slice(0, 10), 0),
    to: end.toISOString().slice(0, 10),
    minGroup: MIN_GROUP_SIZE,
    visitors: { thisWeek: safe(thisWeek), lastWeek: safe(lastWeek) },
    contacts,
    found,
    devices,
  };
}
