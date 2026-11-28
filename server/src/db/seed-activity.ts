import fs from 'node:fs';
import path from 'node:path';
import { sql } from 'drizzle-orm';
import { ROOT_DIR } from '../config';
import { closeDb, getDb } from '../platform/database';
import { activityEvents } from '../core/db/schema';

/**
 * Loads data/seed/activity.csv into activity_events (what owners' traffic summaries read).
 * Only rows where the visitor accepted the cookie banner are kept. We drop the visitor cookie and
 * the signed-in account, so these rows cannot be tied to a person: only counts are ever shown.
 * Safe to run again: it does nothing if seed rows are already there.
 */
const [{ n }] = await getDb().select({ n: sql<number>`count(*)::int` }).from(activityEvents).where(sql`${activityEvents.meta}->>'seed' = 'true'`);
if (n > 0) {
  console.log(`activity: ${n} seed rows already loaded`);
} else {
  const lines = fs.readFileSync(path.join(ROOT_DIR, 'data/seed/activity.csv'), 'utf8').trim().split('\n');
  const head = lines[0].split(',');
  const rows = lines.slice(1).map((l) => Object.fromEntries(l.split(',').map((v, i) => [head[i], v])));
  const eventType: Record<string, string> = { page_view: 'page_view', search: 'search', contact_click: 'click_out', share: 'share' };

  const values = rows
    .filter((r) => r.consent === 'accepted' && eventType[r.event])
    .map((r) => ({
      sessionId: r.session_id,
      eventType: eventType[r.event],
      entityType: r.business_id ? 'business' : null,
      entityId: r.business_id || null,
      createdAt: new Date(`${r.timestamp}Z`), // local time; the hour offset does not matter for weekly counts
      meta: { seed: true, action: r.action || null, query: r.query || null, device: r.device, referrer: r.referrer, region: r.visitor_region },
    }));
  for (let i = 0; i < values.length; i += 500) await getDb().insert(activityEvents).values(values.slice(i, i + 500));
  console.log(`activity: ${values.length} consented rows loaded (of ${rows.length})`);
}
await closeDb();
