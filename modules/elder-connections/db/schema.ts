import { pgTable, text, uuid, jsonb, timestamp, integer, index, uniqueIndex } from 'drizzle-orm/pg-core';

// A stand-in for the core `users` table, only so foreign keys can point at it. The migration
// config filters to this module's own tables (ec_*), so it is never created or changed from here.
const users = pgTable('users', { id: uuid('id').primaryKey() });

/** Someone who offers experiences: a farm, a maker, a community group or a retired resident. Admin-reviewed. */
export const ecHosts = pgTable(
  'ec_hosts',
  {
    id: text('id').primaryKey(),
    kind: text('kind').notNull(), // business | group | elder
    status: text('status').notNull(), // pending | approved | rejected
    repUserId: uuid('rep_user_id').references(() => users.id), // who speaks for this host
    data: jsonb('data').notNull(),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
  },
  (t) => [index('ec_hosts_status').on(t.status)],
);

/** One thing to do, with dated sessions (a barn visit, a canning lesson, an evening of stories). */
export const ecExperiences = pgTable(
  'ec_experiences',
  {
    id: text('id').primaryKey(),
    hostId: text('host_id').notNull().references(() => ecHosts.id),
    status: text('status').notNull(),
    category: text('category').notNull(),
    data: jsonb('data').notNull(),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
  },
  (t) => [index('ec_experiences_host').on(t.hostId)],
);

/** "What I can offer": an older resident's profile for mentoring young people. Only public details. */
export const ecOffers = pgTable(
  'ec_offers',
  {
    id: text('id').primaryKey(),
    userId: uuid('user_id').notNull().references(() => users.id),
    status: text('status').notNull(),
    data: jsonb('data').notNull(),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
  },
  (t) => [uniqueIndex('ec_offers_user').on(t.userId)],
);

/** Someone saying they will come to a session. Hosts only ever see counts. */
export const ecRsvps = pgTable(
  'ec_rsvps',
  {
    userId: uuid('user_id').notNull().references(() => users.id),
    experienceId: text('experience_id').notNull().references(() => ecExperiences.id),
    sessionId: text('session_id').notNull(),
    status: text('status').notNull(), // going | cancelled
    partySize: integer('party_size').notNull().default(1),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex('ec_rsvps_unique').on(t.userId, t.experienceId, t.sessionId), index('ec_rsvps_experience').on(t.experienceId)],
);

/** A younger resident asks an elder to talk. The elder decides. No contact details are shared. */
export const ecIntros = pgTable(
  'ec_intros',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    offerId: text('offer_id').notNull().references(() => ecOffers.id),
    fromUserId: uuid('from_user_id').notNull().references(() => users.id),
    message: text('message').notNull(),
    status: text('status').notNull().default('pending'), // pending | accepted | declined
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    decidedAt: timestamp('decided_at', { withTimezone: true }),
  },
  (t) => [index('ec_intros_offer').on(t.offerId), uniqueIndex('ec_intros_once').on(t.offerId, t.fromUserId)],
);
