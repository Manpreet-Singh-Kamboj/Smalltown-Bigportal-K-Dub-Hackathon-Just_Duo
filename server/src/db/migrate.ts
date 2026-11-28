import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import { MODULES_DIR } from '../config';
import { closeDb, getDb } from '../platform/database';
import { listEnabledModules } from '../platform/modules';

/**
 * Applies core migrations, then the migrations of each ENABLED module.
 * Every module has its own folder and its own tracking table, so modules never share history.
 */
const here = path.dirname(fileURLToPath(import.meta.url));
const db = getDb();

await migrate(db, {
  migrationsFolder: path.resolve(here, '../../drizzle'),
  migrationsTable: '__migrations_core',
});
console.log('core migrations applied');

for (const mod of listEnabledModules()) {
  const folder = path.join(MODULES_DIR, mod.id, 'db/migrations');
  if (!fs.existsSync(path.join(folder, 'meta/_journal.json'))) {
    console.log(`module ${mod.id}: no migrations yet`);
    continue;
  }
  await migrate(db, {
    migrationsFolder: folder,
    migrationsTable: `__migrations_${mod.id.replace(/-/g, '_')}`,
  });
  console.log(`module ${mod.id}: migrations applied`);
}

await closeDb();
