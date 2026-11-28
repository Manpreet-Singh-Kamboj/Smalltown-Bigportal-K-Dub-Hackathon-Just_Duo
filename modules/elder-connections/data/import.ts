import fs from 'node:fs';
import { eq } from 'drizzle-orm';
import { applyChange, getDb, reviewQueue, users, type Json } from '@platform';
import { ecExperiences, ecHosts, ecOffers } from '../db/schema';
import { registerElderEntities } from '../server/entity';
import type { ExperienceRecord, HostRecord, OfferRecord } from '../server/types';

/**
 * Loads elder_connections.json (made by generate.py from the Fergie seed) into this module's tables.
 * Each record goes through applyChange, so it has a first changelog entry. Safe to run again.
 * Records still "pending" also get a review-queue item, so an admin has something real to approve.
 */
const file = JSON.parse(fs.readFileSync(new URL('./elder_connections.json', import.meta.url), 'utf8')) as {
  hosts: (HostRecord & { rep_user?: string | null })[];
  experiences: ExperienceRecord[];
  offers: (OfferRecord & { user_seed_id: string })[];
};

export default async function importData() {
  registerElderEntities();
  const db = getDb();
  const idBySeed = new Map((await db.select({ id: users.id, seedId: users.seedId }).from(users)).map((u) => [u.seedId, u.id]));
  const actor = { id: null, role: 'system' } as const;
  const put = (entityType: string, id: string, record: unknown) =>
    applyChange({ entityType, entityId: id, actor, source: 'import', reason: 'Community Connections seed data', change: () => record as Json });

  const haveHosts = new Set((await db.select({ id: ecHosts.id }).from(ecHosts)).map((r) => r.id));
  const hosts = file.hosts.filter((h) => !haveHosts.has(h.id));
  for (const { rep_user, ...h } of hosts) {
    const record: HostRecord = { ...h, rep_user_id: rep_user ? idBySeed.get(rep_user) ?? null : null };
    await put('ec_host', h.id, record);
  }

  const haveExp = new Set((await db.select({ id: ecExperiences.id }).from(ecExperiences)).map((r) => r.id));
  const exps = file.experiences.filter((e) => !haveExp.has(e.id));
  for (const e of exps) await put('ec_experience', e.id, e);

  const haveOffers = new Set((await db.select({ id: ecOffers.id }).from(ecOffers)).map((r) => r.id));
  let offers = 0;
  for (const { user_seed_id, ...o } of file.offers.filter((o) => !haveOffers.has(o.id))) {
    const userId = idBySeed.get(user_seed_id);
    if (!userId) continue;
    await put('ec_offer', o.id, { ...o, user_id: userId });
    offers++;
  }
  console.log(`elder-connections: ${hosts.length} hosts, ${exps.length} experiences, ${offers} profiles added`);

  // Pending records wait in the queue for an admin.
  const queued = new Set((await db.select({ e: reviewQueue.entityId }).from(reviewQueue).where(eq(reviewQueue.status, 'pending'))).map((r) => r.e));
  for (const h of file.hosts.filter((x) => x.status === 'pending' && !queued.has(x.id))) {
    const { rep_user, ...rest } = h;
    const host = { ...rest, rep_user_id: rep_user ? idBySeed.get(rep_user) ?? null : null };
    await db.insert(reviewQueue).values({ itemType: 'ec_host', entityType: 'ec_host', entityId: h.id, submittedBy: host.rep_user_id, payload: { kind: 'ec_host', details: `${h.name} (${h.kind}): ${h.about}`, host } as unknown as Json });
  }
  for (const { user_seed_id, ...o } of file.offers.filter((x) => x.status === 'pending' && !queued.has(x.id))) {
    const userId = idBySeed.get(user_seed_id);
    if (userId) await db.insert(reviewQueue).values({ itemType: 'ec_offer', entityType: 'ec_offer', entityId: o.id, submittedBy: userId, payload: { kind: 'ec_offer', details: `${o.name}: ${o.headline}. ${o.about}`, offer: { ...o, user_id: userId } } as unknown as Json });
  }
}
