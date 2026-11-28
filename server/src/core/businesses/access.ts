import { and, eq, inArray } from 'drizzle-orm';
import { getDb } from '../../platform/database';
import type { AuthedUser } from '../../platform/auth/types';
import { businessRoles, businesses } from '../db/schema';

/**
 * Who may change a business page without waiting for review?
 *  - an admin, or
 *  - someone with an owner/manager role on it AND the page's claim is verified.
 * Checked on the server for every request. Hiding a button in React is never enough.
 */
export async function managerRole(user: AuthedUser | null, businessId: string): Promise<'admin' | 'owner' | null> {
  if (!user) return null;
  if (user.role === 'admin') return 'admin';

  const db = getDb();
  const [row] = await db
    .select({ claimStatus: businesses.claimStatus })
    .from(businessRoles)
    .innerJoin(businesses, eq(businesses.id, businessRoles.businessId))
    .where(
      and(
        eq(businessRoles.userId, user.id),
        eq(businessRoles.businessId, businessId),
        inArray(businessRoles.role, ['owner', 'manager']),
      ),
    );
  return row?.claimStatus === 'verified' ? 'owner' : null;
}
