import { and, eq } from 'drizzle-orm';
import { applyChange, registerEntity, type Actor, type Tx } from '../../platform/changelog';
import { getDb } from '../../platform/database';
import { getQueueType } from '../../platform/queue';
import { reviewQueue, users } from '../db/schema';

/**
 * Blocking an account for spam.
 *  - Its waiting review requests are taken out of the queue (marked "rejected" with a note, so history stays).
 *  - The account can still sign in and read, but every request that sends something is refused.
 *  - Block and unblock go through applyChange(), so they show in the change history and can be rolled back.
 */

export const SPAM_NOTE = 'Removed as spam';

export function registerUserStatusEntity() {
  registerEntity('user_status', {
    async load(tx, id) {
      const [row] = await tx.select({ status: users.accountStatus }).from(users).where(eq(users.id, id));
      return row ? { status: row.status } : null;
    },
    async save(tx, id, value) {
      if (!value) throw new Error('A person cannot be deleted this way');
      const status = (value as { status: string }).status;
      if (status !== 'active' && status !== 'blocked') throw new Error(`Unknown account status "${status}"`);
      await tx.update(users).set({ accountStatus: status }).where(eq(users.id, id));
    },
  });
}

/** Block someone and clear their waiting requests, in one transaction. Admins are never blocked. */
export async function blockForSpam(userId: string, actor: Actor, reason: string) {
  return getDb().transaction(async (tx) => {
    const [u] = await tx.select({ role: users.role, status: users.accountStatus }).from(users).where(eq(users.id, userId)).for('update');
    if (!u) throw Object.assign(new Error('Person not found'), { statusCode: 404 });
    if (u.role === 'admin') throw Object.assign(new Error('Admin accounts cannot be blocked'), { statusCode: 409 });

    const removed = await removeWaiting(tx, userId, actor);
    if (u.status !== 'blocked') {
      await applyChange({ entityType: 'user_status', entityId: userId, actor, source: actor.role === 'system' ? 'auto_block' : 'admin_edit', reason, change: () => ({ status: 'blocked' }) }, tx);
    }
    return { removed };
  });
}

export async function unblock(userId: string, actor: Actor, reason: string) {
  await applyChange({ entityType: 'user_status', entityId: userId, actor, source: 'admin_edit', reason, change: (b) => (b ? { status: 'active' } : b) });
}

/** Runs each item's own "reject" step (so a pending claim goes back to unclaimed, and so on), then closes it. */
async function removeWaiting(tx: Tx, userId: string, actor: Actor) {
  const items = await tx
    .select()
    .from(reviewQueue)
    .where(and(eq(reviewQueue.submittedBy, userId), eq(reviewQueue.status, 'pending')))
    .for('update');
  for (const item of items) {
    // If the module that owns this kind of item is switched off, we can't undo its side effects, but we still close it.
    await getQueueType(item.itemType)?.onReject?.(tx, item, actor, SPAM_NOTE);
    await tx
      .update(reviewQueue)
      .set({ status: 'rejected', decidedBy: actor.id, decidedAt: new Date(), decisionNote: SPAM_NOTE })
      .where(eq(reviewQueue.id, item.id));
  }
  return items.length;
}
