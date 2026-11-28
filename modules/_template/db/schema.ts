import { pgTable, uuid, text, timestamp } from 'drizzle-orm/pg-core';

// Every table in this module starts with the module's prefix, and may point at core tables.
// Core tables never point at these.
export const exampleItems = pgTable('__PREFIX__items', {
  id: uuid('id').primaryKey().defaultRandom(),
  title: text('title').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});
