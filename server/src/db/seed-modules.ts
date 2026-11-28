import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { MODULES_DIR } from '../config';
import { closeDb } from '../platform/database';
import { listEnabledModules } from '../platform/modules';

/** Runs data/import.ts of each ENABLED module that has one. A module that is off loads nothing. */
for (const mod of listEnabledModules()) {
  const script = path.join(MODULES_DIR, mod.id, 'data/import.ts');
  if (!fs.existsSync(script)) continue;
  console.log(`module ${mod.id}: loading data`);
  const loaded = (await import(pathToFileURL(script).href)) as { default: () => Promise<void> };
  await loaded.default();
}
await closeDb();
