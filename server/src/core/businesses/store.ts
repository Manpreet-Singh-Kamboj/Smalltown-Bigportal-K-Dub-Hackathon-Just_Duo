import { and, eq, isNull } from 'drizzle-orm';
import { registerEntity, type Json } from '../../platform/changelog';
import { businesses } from '../db/schema';

/** The business as stored in `data`. Only the fields the code relies on are typed. */
export interface BusinessRecord {
  id: string;
  name: string;
  category: string;
  subcategory?: string | null;
  description?: string | null;
  tags?: string[] | null;
  claim?: { status: 'unclaimed' | 'pending' | 'verified'; owner_user_id: string | null };
  [key: string]: unknown;
}

export function searchTextOf(b: BusinessRecord) {
  const where = b.address as { neighbourhood?: string; street?: string } | undefined;
  return [b.name, b.subcategory, b.description, ...(b.tags ?? []), where?.neighbourhood?.replace(/-/g, ' '), where?.street]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
}

/** Teaches the changelog how to load, save and soft-delete a business. */
export function registerBusinessEntity() {
  registerEntity('business', {
    async load(tx, id) {
      const [row] = await tx
        .select({ data: businesses.data })
        .from(businesses)
        .where(and(eq(businesses.id, id), isNull(businesses.deletedAt)));
      return (row?.data as Json) ?? null;
    },
    async save(tx, id, value) {
      if (value === null) {
        await tx.update(businesses).set({ deletedAt: new Date(), updatedAt: new Date() }).where(eq(businesses.id, id));
        return;
      }
      const b = value as unknown as BusinessRecord;
      const row = {
        name: b.name,
        category: b.category,
        claimStatus: b.claim?.status ?? 'unclaimed',
        searchText: searchTextOf(b),
        data: value,
        deletedAt: null,
        updatedAt: new Date(),
      };
      await tx.insert(businesses).values({ id, ...row }).onConflictDoUpdate({ target: businesses.id, set: row });
    },
  });
}
