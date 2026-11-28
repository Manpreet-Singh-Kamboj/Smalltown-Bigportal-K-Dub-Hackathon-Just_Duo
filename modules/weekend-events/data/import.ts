import fs from 'node:fs';
import { eq } from 'drizzle-orm';
import { applyChange, getDb, users, type Json } from '@platform';
import { weEvents, weRsvps } from '../db/schema';
import { registerEventEntity } from '../server/entity';
import type { EventRecord } from '../server/types';

/**
 * Loads data/seed/events.json and rsvps.json into this module's tables.
 * Events go through applyChange (so each has a first changelog entry). Safe to run again.
 * Only reads the seed files; never changes them.
 */
const read = <T>(name: string) => JSON.parse(fs.readFileSync(new URL(`../../../data/seed/${name}`, import.meta.url), 'utf8')) as T;

export default async function importData() {
  registerEventEntity();
  const db = getDb();

  const have = new Set((await db.select({ id: weEvents.id }).from(weEvents)).map((e) => e.id));
  const events = read<EventRecord[]>('events.json').filter((e) => !have.has(e.id));
  for (let i = 0; i < events.length; i += 8)
    await Promise.all(
      events.slice(i, i + 8).map((e) =>
        applyChange({ entityType: 'we_event', entityId: e.id, actor: { id: null, role: 'system' }, source: 'import', reason: 'Fergie seed data', change: () => e as unknown as Json }),
      ),
    );
  console.log(`weekend-events: ${events.length} events added`);

  const idBySeed = new Map((await db.select({ id: users.id, seedId: users.seedId }).from(users)).map((u) => [u.seedId, u.id]));
  const rsvps = read<{ user_id: string; event_id: string; status: string; show_my_name: boolean; created: string }[]>('rsvps.json').flatMap((r) => {
    const userId = idBySeed.get(r.user_id);
    return userId ? [{ userId, eventId: r.event_id, occurrence: '', status: r.status, showMyName: r.show_my_name, createdAt: new Date(r.created) }] : [];
  });
  for (let i = 0; i < rsvps.length; i += 500) await db.insert(weRsvps).values(rsvps.slice(i, i + 500)).onConflictDoNothing();
  console.log(`weekend-events: ${rsvps.length} RSVPs`);
}
