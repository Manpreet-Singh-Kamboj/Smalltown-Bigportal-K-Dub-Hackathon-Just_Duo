import { eq } from 'drizzle-orm';
import { getDb } from '../database';
import { users } from '../../core/db/schema';
import { provider } from './provider';
import { AuthError, type AuthedUser } from './types';

/**
 * The common auth functions the whole app uses.
 * They map provider identities onto OUR users table; nothing here is vendor-specific.
 */

function toAuthed(row: typeof users.$inferSelect): AuthedUser {
  return {
    id: row.id,
    email: row.email ?? '',
    displayName: row.displayName,
    role: row.role === 'admin' ? 'admin' : 'resident',
    residentType: ((row.profile as { resident_type?: string } | null)?.resident_type) ?? null,
    blocked: row.accountStatus === 'blocked',
  };
}

/** A blocked account (for spam) can still sign in and read. It just cannot send anything. */
const canSignIn = (status: string) => status === 'active' || status === 'blocked';

export async function register(email: string, password: string, displayName: string, profile: Record<string, unknown> | null = null) {
  const db = getDb();
  const existing = await db.select().from(users).where(eq(users.email, email)).limit(1);
  if (existing.length) throw new AuthError('An account with that email already exists', 409);

  const identity = await provider.signUp(email, password);
  const [row] = await db
    .insert(users)
    .values({ externalAuthId: identity.externalId, email, displayName, role: 'resident', profile })
    .returning();
  return toAuthed(row);
}

/**
 * Create (or find) an account with a chosen role. Safe to run twice. Used by the seed script
 * for the demo accounts; normal sign-ups go through register().
 */
export async function provisionAccount(opts: {
  email: string;
  password: string;
  displayName: string;
  role: 'resident' | 'admin';
  seedId?: string;
}) {
  const db = getDb();
  const [existing] = await db.select().from(users).where(eq(users.email, opts.email)).limit(1);
  if (existing) return toAuthed(existing);

  let externalId: string;
  try {
    externalId = (await provider.signUp(opts.email, opts.password)).externalId;
  } catch {
    // The provider already has this account (an earlier run stopped half way); reuse it.
    externalId = (await provider.signIn(opts.email, opts.password)).externalId;
  }
  const [row] = await db
    .insert(users)
    .values({
      externalAuthId: externalId,
      email: opts.email,
      displayName: opts.displayName,
      role: opts.role,
      seedId: opts.seedId,
    })
    .returning();
  return toAuthed(row);
}

export async function login(email: string, password: string) {
  const session = await provider.signIn(email, password);
  const user = await findByExternalId(session.externalId);
  if (!user) throw new AuthError('This account is not set up for the portal', 403);
  if (!canSignIn(user.accountStatus)) throw new AuthError('This account is not active', 403);
  return { user: toAuthed(user), token: session.token, expiresIn: session.expiresIn };
}

/** Resolve a token to our user, or null. Used on every request. */
export async function currentUser(token: string | undefined): Promise<AuthedUser | null> {
  if (!token) return null;
  const identity = await provider.verifyToken(token);
  if (!identity) return null;
  const user = await findByExternalId(identity.externalId);
  if (!user || !canSignIn(user.accountStatus)) return null;
  return toAuthed(user);
}

export async function logout(token: string | undefined) {
  if (token) await provider.signOut(token);
}

async function findByExternalId(externalId: string) {
  const [row] = await getDb()
    .select()
    .from(users)
    .where(eq(users.externalAuthId, externalId))
    .limit(1);
  return row ?? null;
}

/**
 * "I forgot my password." Only people with an account here are sent a link, and the caller
 * answers the same way either way, so nobody can use this to find out who has an account.
 */
export async function requestPasswordReset(email: string, redirectTo: string) {
  const [user] = await getDb().select().from(users).where(eq(users.email, email)).limit(1);
  if (!user || !canSignIn(user.accountStatus)) return;
  await provider.requestPasswordReset(email, redirectTo);
}

/** Sets a new password using the token from the reset link. */
export async function resetPassword(token: string, newPassword: string) {
  const { externalId } = await provider.resetPassword(token, newPassword);
  if (!(await findByExternalId(externalId))) throw new AuthError('This account is not set up for the portal', 403);
}
