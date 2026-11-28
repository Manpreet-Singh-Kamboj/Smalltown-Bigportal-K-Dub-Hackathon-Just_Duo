import { eq } from 'drizzle-orm';
import { registerEntity } from '../../platform/changelog';
import { users } from '../db/schema';

/**
 * Only the display name is shown to other people (on board posts and replies), so it is the only
 * part of a profile that goes through the changelog. The rest of a profile is private and is not
 * copied into change history. That also keeps old snapshots free of personal details.
 */
export function registerProfileEntity() {
  registerEntity('user_name', {
    async load(tx, id) {
      const [row] = await tx.select({ displayName: users.displayName }).from(users).where(eq(users.id, id));
      return row ? { displayName: row.displayName } : null;
    },
    async save(tx, id, value) {
      if (!value) throw new Error('A person cannot be deleted this way');
      await tx.update(users).set({ displayName: (value as { displayName: string }).displayName }).where(eq(users.id, id));
    },
  });
}
