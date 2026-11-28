import { pgTable, text, uuid, jsonb, timestamp, index } from 'drizzle-orm/pg-core';

// Stand-ins for core tables, only so foreign keys can point at them. The migration config
// filters to this module's own tables (ow_*), so these are never created or changed from here.
const users = pgTable('users', { id: uuid('id').primaryKey() });
const businesses = pgTable('businesses', { id: text('id').primaryKey() });

/** One row per business per week: "my hours are right" (or "different this week, here is why"). */
export const owCheckins = pgTable(
  'ow_checkins',
  {
    id: text('id').primaryKey(), // `${businessId}:${weekOf}`
    businessId: text('business_id').notNull().references(() => businesses.id),
    weekOf: text('week_of').notNull(), // the Monday, YYYY-MM-DD, in Fergie's time zone
    createdBy: uuid('created_by').references(() => users.id),
    data: jsonb('data').notNull(),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
  },
  (t) => [index('ow_checkins_business').on(t.businessId, t.weekOf)],
);
