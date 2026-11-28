import { and, eq, isNull } from 'drizzle-orm';
import { registerEntity, type Json } from '@platform';
import { owCheckins } from '../db/schema';

export interface CheckinRecord {
  business_id: string;
  week_of: string;
  status: 'hours_ok' | 'hours_different';
  note: string | null;
  confirmed_at: string;
}

/** Teaches the changelog how to store a check-in, so it is logged like every other change. */
export function registerCheckinEntity() {
  registerEntity('ow_checkin', {
    async load(tx, id) {
      const [row] = await tx.select({ data: owCheckins.data }).from(owCheckins).where(and(eq(owCheckins.id, id), isNull(owCheckins.deletedAt)));
      return (row?.data as Json) ?? null;
    },
    async save(tx, id, value) {
      if (value === null) {
        await tx.update(owCheckins).set({ deletedAt: new Date() }).where(eq(owCheckins.id, id));
        return;
      }
      const c = value as unknown as CheckinRecord;
      const row = { businessId: c.business_id, weekOf: c.week_of, data: value, deletedAt: null };
      await tx.insert(owCheckins).values({ id, ...row }).onConflictDoUpdate({ target: owCheckins.id, set: row });
    },
  });
}
