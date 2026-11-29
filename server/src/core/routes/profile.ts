import type { FastifyInstance } from 'fastify';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { applyChange } from '../../platform/changelog';
import { getDb } from '../../platform/database';
import { requireSignedIn } from '../../platform/http';
import { users } from '../db/schema';
import { RESIDENT_TYPES } from './auth';

const NEIGHBOURHOODS = ['downtown', 'mill-flats', 'north-ward', 'bardsley-corners', 'orchard-hill', 'rural'] as const;

const body = z.object({
  displayName: z.string().trim().min(1, 'Please enter a name').max(80),
  bio: z.string().trim().max(300).nullable(),
  residentType: z.enum(RESIDENT_TYPES).nullable(),
  neighbourhood: z.enum(NEIGHBOURHOODS).nullable(),
});

/** A person's own profile. Only they can read or change it. */
export async function profileRoutes(app: FastifyInstance) {
  const db = getDb();

  async function mine(id: string) {
    const [u] = await db.select().from(users).where(eq(users.id, id));
    const profile = (u.profile as { resident_type?: string | null; neighbourhood?: string | null } | null) ?? {};
    return {
      displayName: u.displayName,
      email: u.email,
      role: u.role,
      memberSince: u.createdAt,
      bio: u.bio,
      residentType: profile.resident_type ?? null,
      neighbourhood: profile.neighbourhood ?? null,
    };
  }

  app.get('/api/me/profile', { preHandler: requireSignedIn }, async (req) => mine(req.user!.id));

  app.put('/api/me/profile', { preHandler: requireSignedIn }, async (req) => {
    const input = body.parse(req.body);
    const user = req.user!;
    if (input.displayName !== user.displayName) {
      // The name is public, so a change is logged and an admin can undo it.
      await applyChange({
        entityType: 'user_name',
        entityId: user.id,
        actor: { id: user.id, role: user.role },
        source: 'owner_edit',
        reason: 'Person changed their display name',
        change: () => ({ displayName: input.displayName }),
      });
    }
    // Keep what the form doesn't edit (like when they accepted the privacy policy).
    const [row] = await db.select({ profile: users.profile }).from(users).where(eq(users.id, user.id));
    const kept = (row?.profile as Record<string, unknown> | null) ?? {};
    await db
      .update(users)
      .set({ bio: input.bio || null, profile: { ...kept, resident_type: input.residentType, neighbourhood: input.neighbourhood } })
      .where(eq(users.id, user.id));
    return mine(user.id);
  });
}
