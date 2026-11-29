import {
  pgTable,
  uuid,
  text,
  timestamp,
  integer,
  boolean,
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
  // Null for erased accounts (the person asked for their details to be removed).
  email: text('email').unique(),
  displayName: text('display_name').notNull(),
  // Private to the person. A short "about me" and coarse answers like { resident_type, neighbourhood }.
  bio: text('bio'),
  profile: jsonb('profile'),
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

// Site-wide settings an admin can change (for example the home page layout). One row per setting.
// Written only through applyChange(), so every change is logged and can be rolled back.
export const siteSettings = pgTable('site_settings', {
  key: text('key').primaryKey(),
  data: jsonb('data').notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export const categories = pgTable('categories', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
});

// A business. `data` is the full record (see data/seed/README.md "businesses.json") and is the
// source of truth; the other columns are copies kept for searching and filtering.
// All writes go through applyChange() so every edit is logged and can be rolled back.
export const businesses = pgTable(
  'businesses',
  {
    id: text('id').primaryKey(), // slug, used in URLs
    name: text('name').notNull(),
    category: text('category').notNull(),
    claimStatus: text('claim_status').notNull().default('unclaimed'), // unclaimed | pending | verified
    searchText: text('search_text').notNull().default(''),
    data: jsonb('data').notNull(),
    deletedAt: timestamp('deleted_at', { withTimezone: true }), // soft delete, so removals can be undone
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('businesses_category').on(t.category), index('businesses_claim').on(t.claimStatus)],
);

// Who owns or works at a business. Ownership only counts while the business claim is verified.
export const businessRoles = pgTable(
  'business_roles',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id').notNull().references(() => users.id),
    businessId: text('business_id').notNull().references(() => businesses.id),
    role: text('role').notNull(), // owner | manager | staff
    since: text('since'),
    public: boolean('public').notNull().default(false), // did the person choose to be listed?
  },
  (t) => [uniqueIndex('business_roles_unique').on(t.userId, t.businessId)],
);

export type User = typeof users.$inferSelect;
export type Business = typeof businesses.$inferSelect;

// ---- Community board (C4). `data` holds the full record; the other columns are for queries.
// Writes go through applyChange() ('board_post' and 'board_reply' entities).
export const boardPosts = pgTable(
  'board_posts',
  {
    id: text('id').primaryKey(),
    kind: text('kind').notNull(), // lost_found | road_closure | looking_for | help_offered | event | local_news | general
    status: text('status').notNull(), // pending | approved | rejected
    neighbourhood: text('neighbourhood'),
    authorId: uuid('author_id').references(() => users.id),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    data: jsonb('data').notNull(),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
  },
  (t) => [index('board_posts_status').on(t.status, t.createdAt), index('board_posts_author').on(t.authorId)],
);

export const boardReplies = pgTable(
  'board_replies',
  {
    id: text('id').primaryKey(),
    postId: text('post_id').notNull().references(() => boardPosts.id),
    status: text('status').notNull(), // visible | hidden_pending_review | removed | deleted
    authorId: uuid('author_id').references(() => users.id),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    data: jsonb('data').notNull(),
  },
  (t) => [index('board_replies_post').on(t.postId, t.createdAt)],
);

// Thanks, helpful, me too. No dislikes. Not run through applyChange: a reaction is not content.
export const boardReactions = pgTable(
  'board_reactions',
  {
    userId: uuid('user_id').notNull().references(() => users.id),
    targetKind: text('target_kind').notNull(), // post | reply
    targetId: text('target_id').notNull(),
    kind: text('kind').notNull(), // thanks | helpful | me_too
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex('board_reactions_unique').on(t.userId, t.targetKind, t.targetId, t.kind), index('board_reactions_target').on(t.targetKind, t.targetId)],
);

export const boardReports = pgTable(
  'board_reports',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    replyId: text('reply_id').notNull().references(() => boardReplies.id),
    reporterId: uuid('reporter_id').notNull().references(() => users.id),
    reason: text('reason').notNull(), // spam | off_topic | unkind | personal_info | wrong_info
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex('board_reports_unique').on(t.replyId, t.reporterId)],
);
