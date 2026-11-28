import { and, eq, isNull } from 'drizzle-orm';
import { registerEntity, type Json } from '@platform';
import { ecExperiences, ecHosts, ecOffers } from '../db/schema';
import type { ExperienceRecord, HostRecord, OfferRecord } from './types';

/** Teaches the changelog how to store hosts, experiences and offers, so each change is logged and can be undone. */
export function registerElderEntities() {
  registerEntity('ec_host', {
    async load(tx, id) {
      const [r] = await tx.select({ data: ecHosts.data }).from(ecHosts).where(and(eq(ecHosts.id, id), isNull(ecHosts.deletedAt)));
      return (r?.data as Json) ?? null;
    },
    async save(tx, id, value) {
      if (value === null) return void (await tx.update(ecHosts).set({ deletedAt: new Date() }).where(eq(ecHosts.id, id)));
      const h = value as unknown as HostRecord;
      const row = { kind: h.kind, status: h.status, repUserId: h.rep_user_id, data: value, deletedAt: null };
      await tx.insert(ecHosts).values({ id, ...row }).onConflictDoUpdate({ target: ecHosts.id, set: row });
    },
  });

  registerEntity('ec_experience', {
    async load(tx, id) {
      const [r] = await tx.select({ data: ecExperiences.data }).from(ecExperiences).where(and(eq(ecExperiences.id, id), isNull(ecExperiences.deletedAt)));
      return (r?.data as Json) ?? null;
    },
    async save(tx, id, value) {
      if (value === null) return void (await tx.update(ecExperiences).set({ deletedAt: new Date() }).where(eq(ecExperiences.id, id)));
      const e = value as unknown as ExperienceRecord;
      const row = { hostId: e.host_id, status: e.status, category: e.category, data: value, deletedAt: null };
      await tx.insert(ecExperiences).values({ id, ...row }).onConflictDoUpdate({ target: ecExperiences.id, set: row });
    },
  });

  registerEntity('ec_offer', {
    async load(tx, id) {
      const [r] = await tx.select({ data: ecOffers.data }).from(ecOffers).where(and(eq(ecOffers.id, id), isNull(ecOffers.deletedAt)));
      return (r?.data as Json) ?? null;
    },
    async save(tx, id, value) {
      if (value === null) return void (await tx.update(ecOffers).set({ deletedAt: new Date() }).where(eq(ecOffers.id, id)));
      const o = value as unknown as OfferRecord;
      const row = { userId: o.user_id, status: o.status, data: value, deletedAt: null };
      await tx.insert(ecOffers).values({ id, ...row }).onConflictDoUpdate({ target: ecOffers.id, set: row });
    },
  });
}
