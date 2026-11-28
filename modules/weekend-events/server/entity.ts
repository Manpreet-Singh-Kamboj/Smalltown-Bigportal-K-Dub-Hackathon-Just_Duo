import { and, eq, isNull } from 'drizzle-orm';
import { registerEntity, type Json } from '@platform';
import { weEvents } from '../db/schema';
import type { EventRecord } from './types';

/** Teaches the changelog how to store an event, so every change is logged and can be undone. */
export function registerEventEntity() {
  registerEntity('we_event', {
    async load(tx, id) {
      const [row] = await tx.select({ data: weEvents.data }).from(weEvents).where(and(eq(weEvents.id, id), isNull(weEvents.deletedAt)));
      return (row?.data as Json) ?? null;
    },
    async save(tx, id, value) {
      if (value === null) {
        await tx.update(weEvents).set({ deletedAt: new Date() }).where(eq(weEvents.id, id));
        return;
      }
      const e = value as unknown as EventRecord;
      const row = { status: e.moderation_status, title: e.title, type: e.type, startsAt: new Date(e.starts), createdBy: e.created_by ?? null, data: value, deletedAt: null };
      await tx.insert(weEvents).values({ id, ...row }).onConflictDoUpdate({ target: weEvents.id, set: row });
    },
  });
}
