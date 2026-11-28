import {
  pgTable,
  uuid,
  text,
  timestamp,
  integer,
  jsonb,
  uniqueIndex,
  index,
} from 'drizzle-orm/pg-core';

/**
 * Core tables. Modules may point at these with foreign keys.
 * Core tables must never point at a module's tables.
 */

// Our own users. The auth provider's id lives only in external_auth_id.
export const users = pgTable('users', {
  id: uuid('id').primaryKey().defaultRandom(),
  externalAuthId: text('external_auth_id').notNull().unique(),
  email: text('email').notNull().unique(),
  displayName: text('display_name').notNull(),
  // 'resident' | 'admin'. "Business owner" is derived from a verified claim, not stored here.
  role: text('role').notNull().default('resident'),
  accountStatus: text('account_status').notNull().default('active'),
  // Link back to data/seed/users.json for the seeded accounts.
  seedId: text('seed_id').unique(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

// Append-only. Rows are never updated or deleted (except blanking personal data on request).
export const changeLog = pgTable(
  'change_log',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    entityType: text('entity_type').notNull(),
    entityId: text('entity_id').notNull(),
    version: integer('version').notNull(),
    before: jsonb('before'),
    after: jsonb('after'),
    fieldsChanged: text('fields_changed').array().notNull().default([]),
    actorId: uuid('actor_id'),
    actorRole: text('actor_role').notNull(),
    // 'owner_edit' | 'admin_edit' | 'queue_approval' | 'import' | 'rollback' | ...
    source: text('source').notNull(),
    queueItemId: uuid('queue_item_id'),
    // Set on a rollback entry: the entry it undoes.
    revertsId: uuid('reverts_id'),
    reason: text('reason'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('change_log_entity_version').on(t.entityType, t.entityId, t.version),
    index('change_log_created_at').on(t.createdAt),
  ],
);

// The admin review queue (C5). Modules register their own itemType.
export const reviewQueue = pgTable(
  'review_queue',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    itemType: text('item_type').notNull(),
    entityType: text('entity_type').notNull(),
    entityId: text('entity_id').notNull(),
    payload: jsonb('payload').notNull(),
    submittedBy: uuid('submitted_by').references(() => users.id),
    status: text('status').notNull().default('pending'), // pending | approved | rejected
    decidedBy: uuid('decided_by').references(() => users.id),
    decidedAt: timestamp('decided_at', { withTimezone: true }),
    decisionNote: text('decision_note'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('review_queue_status').on(t.status, t.createdAt)],
);

// Visit tracking. Anonymous session id only; reporting is always aggregated.
export const activityEvents = pgTable(
  'activity_events',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    sessionId: text('session_id').notNull(),
    userId: uuid('user_id'),
    eventType: text('event_type').notNull(), // page_view | search | click_out | ...
    path: text('path'),
    entityType: text('entity_type'),
    entityId: text('entity_id'),
    meta: jsonb('meta'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('activity_entity').on(t.entityType, t.entityId, t.createdAt)],
);

export type User = typeof users.$inferSelect;
