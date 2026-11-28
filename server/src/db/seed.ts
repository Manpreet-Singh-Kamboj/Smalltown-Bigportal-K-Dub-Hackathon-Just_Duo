import fs from 'node:fs';
import path from 'node:path';
import { and, eq, isNull, sql } from 'drizzle-orm';
import { ROOT_DIR, required } from '../config';
import { closeDb, getDb } from '../platform/database';
import { applyChange, type Json } from '../platform/changelog';
import { provisionAccount } from '../platform/auth/auth';
import { registerBusinessEntity, type BusinessRecord } from '../core/businesses/store';
import { businessRoles, businesses, categories, reviewQueue, users } from '../core/db/schema';

/**
 * Loads data/seed/*.json into the database. Safe to run again: it only adds what is missing
 * and never overwrites a business that has since been edited.
 * The seed files are read, never modified.
 */
const seedDir = path.join(ROOT_DIR, 'data/seed');
const read = <T>(file: string) => JSON.parse(fs.readFileSync(path.join(seedDir, file), 'utf8')) as T;

interface SeedUser {
  id: string;
  display_name: string;
  roles: string[];
  email: string | null;
  account_status: string;
  is_demo: boolean;
  bio?: string | null;
  profile?: { neighbourhood?: string | null; resident_type?: string | null } | null;
}
interface SeedRole { user_id: string; business_id: string; role: string; since: string | null; public: boolean }
interface SeedQueue { id: string; kind: string; status: string; submitted_by: string | null; reviewed_by: string | null; submitted: string; business_id?: string; [k: string]: unknown }

registerBusinessEntity();
const db = getDb();
const demoPassword = required('DEMO_PASSWORD');

// 1. Categories
const cats = read<{ id: string; name: string }[]>('categories.json');
await db.insert(categories).values(cats).onConflictDoNothing();
console.log(`categories: ${cats.length}`);

// 2. Users. Only the three demo accounts get a real login. The rest of the seed people have
// no passwords, so they exist as records that cannot sign in.
const seedUsers = read<SeedUser[]>('users.json');
let created = 0;
for (const u of seedUsers) {
  const [existing] = await db.select({ id: users.id }).from(users).where(eq(users.seedId, u.id));
  if (existing) continue;
  const role = u.roles.includes('admin') ? 'admin' : 'resident';
  if (u.is_demo && u.email) {
    await provisionAccount({ email: u.email, password: demoPassword, displayName: u.display_name, role, seedId: u.id });
  } else {
    await db.insert(users).values({
      externalAuthId: `seed-no-login:${u.id}`,
      email: u.email,
      displayName: u.display_name,
      role,
      accountStatus: u.account_status === 'active' ? 'active' : u.account_status,
      seedId: u.id,
    });
  }
  created++;
}
// Fill in the profile the seed already has, but never overwrite what a person has since changed.
for (const u of seedUsers) {
  await db
    .update(users)
    .set({ bio: u.bio ?? null, profile: { resident_type: u.profile?.resident_type ?? null, neighbourhood: u.profile?.neighbourhood ?? null } })
    .where(and(eq(users.seedId, u.id), isNull(users.profile)));
}
console.log(`users: ${created} added (${seedUsers.length} in seed)`);

const idBySeed = new Map((await db.select({ id: users.id, seedId: users.seedId }).from(users)).map((u) => [u.seedId, u.id]));

// 3. Businesses, through applyChange so the first version of every fact is in the changelog.
const seedBusinesses = read<BusinessRecord[]>('businesses.json');
let added = 0;
for (const b of seedBusinesses) {
  const [exists] = await db.select({ id: businesses.id }).from(businesses).where(eq(businesses.id, b.id));
  if (exists) continue;
  await applyChange({
    entityType: 'business',
    entityId: b.id,
    actor: { id: null, role: 'system' },
    source: 'import',
    reason: 'Fergie seed data',
    change: () => b as unknown as Json,
  });
  added++;
}
console.log(`businesses: ${added} added (${seedBusinesses.length} in seed)`);

// 4. Who owns or works at which business
const roles = read<SeedRole[]>('business_roles.json');
const roleRows = roles.flatMap((r) => {
  const userId = idBySeed.get(r.user_id);
  return userId ? [{ userId, businessId: r.business_id, role: r.role, since: r.since, public: r.public }] : [];
});
await db.insert(businessRoles).values(roleRows).onConflictDoNothing();
console.log(`business roles: ${roleRows.length}`);

// 5. The review queue, as it stood on the seed's "today". Only loaded into an empty queue.
const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(reviewQueue);
if (n === 0) {
  const items = read<SeedQueue[]>('review_queue.json');
  await db.insert(reviewQueue).values(
    items.map((q) => ({
      itemType: q.kind,
      entityType: q.business_id ? 'business' : q.kind === 'reported_reply' ? 'reply' : q.kind,
      entityId: q.business_id ?? (q.reply_id as string | undefined) ?? (q.work_id as string | undefined) ?? q.id,
      payload: q,
      submittedBy: q.submitted_by ? idBySeed.get(q.submitted_by) : undefined,
      status: q.status === 'pending' ? 'pending' : 'approved', // decided items keep their original status in payload
      decidedBy: q.reviewed_by ? idBySeed.get(q.reviewed_by) : undefined,
      decidedAt: q.status === 'pending' ? undefined : new Date(q.submitted),
      createdAt: new Date(q.submitted),
    })),
  );
  console.log(`review queue: ${items.length}`);
} else {
  console.log('review queue: already loaded');
}

await closeDb();
console.log('seed complete');
