import { pgTable, uuid, text, timestamp, boolean, jsonb, index, uniqueIndex } from 'drizzle-orm/pg-core';

// A stand-in for the core `users` table, only so foreign keys can point at it. The migration
// config filters to this module's own tables, so this is never created or changed from here.
const users = pgTable('users', { id: uuid('id').primaryKey() });

// Every table in this module starts with "we_", and may point at core tables.
// Core tables never point at these.

// One row per event (a recurring event is one row). `data` is the full record, and every change
// to it goes through applyChange() as a 'we_event' entity.
export const weEvents = pgTable(
  'we_events',
  {
    id: text('id').primaryKey(),
    status: text('status').notNull(), // approved | pending | rejected (moderation)
    title: text('title').notNull(),
    type: text('type').notNull(),
    startsAt: timestamp('starts_at', { withTimezone: true }).notNull(),
    createdBy: uuid('created_by').references(() => users.id),
    data: jsonb('data').notNull(),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
  },
  (t) => [index('we_events_starts').on(t.startsAt), index('we_events_status').on(t.status)],
);

// "Going" and "interested". `occurrence` is a date for one night of a recurring event, or '' for a one-off.
export const weRsvps = pgTable(
  'we_rsvps',
  {
    userId: uuid('user_id').notNull().references(() => users.id),
    eventId: text('event_id').notNull().references(() => weEvents.id),
    occurrence: text('occurrence').notNull().default(''),
    status: text('status').notNull(), // going | interested | cancelled
    showMyName: boolean('show_my_name').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex('we_rsvps_unique').on(t.userId, t.eventId, t.occurrence), index('we_rsvps_event').on(t.eventId)],
);
