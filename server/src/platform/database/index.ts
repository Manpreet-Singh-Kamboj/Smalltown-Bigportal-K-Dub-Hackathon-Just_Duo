import postgres from 'postgres';
import { drizzle, type PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import { required } from '../../config';
import * as coreSchema from '../../core/db/schema';

/**
 * The only file that opens a database connection.
 * Swapping Supabase for another Postgres host means changing DATABASE_URL, nothing else.
 */
export type Db = PostgresJsDatabase<typeof coreSchema>;

let client: ReturnType<typeof postgres> | null = null;
let db: Db | null = null;

export function getDb(): Db {
  if (!db) {
    // prepare: false is required for Supabase's transaction pooler.
    client = postgres(required('DATABASE_URL'), { prepare: false, max: 10 });
    db = drizzle(client, { schema: coreSchema });
  }
  return db;
}

export async function closeDb() {
  await client?.end();
  client = null;
  db = null;
}

// A transaction or the db itself: anything that can run queries.
export type DbOrTx = Parameters<Parameters<Db['transaction']>[0]>[0] | Db;
