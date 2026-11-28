import { eq } from 'drizzle-orm';
import { getDb, closeDb } from '../platform/database';
import { businesses } from '../core/db/schema';
import { searchTextOf, type BusinessRecord } from '../core/businesses/store';
const db = getDb();
const rows = await db.select().from(businesses);
for (const r of rows) await db.update(businesses).set({ searchText: searchTextOf(r.data as BusinessRecord) }).where(eq(businesses.id, r.id));
console.log('reindexed', rows.length);
await closeDb();
