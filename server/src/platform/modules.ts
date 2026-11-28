import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import type { FastifyInstance, FastifyPluginAsync } from 'fastify';
import { MODULES_DIR } from '../config';

export interface ModuleManifest {
  id: string;
  name: string;
  description?: string;
  tablePrefix: string;
}

/** Modules that exist on disk and are switched on by ENABLED_MODULES ("*" = all). */
export function listEnabledModules(): ModuleManifest[] {
  if (!fs.existsSync(MODULES_DIR)) return [];
  // Not set at all means every module. Set but empty means none.
  const setting = (process.env.ENABLED_MODULES ?? '*').trim();
  const wanted = setting === '*' ? null : new Set(setting.split(',').map((s) => s.trim()).filter(Boolean));

  const found = fs
    .readdirSync(MODULES_DIR, { withFileTypes: true })
    .filter((d) => d.isDirectory() && !d.name.startsWith('_') && !d.name.startsWith('.'))
    .filter((d) => fs.existsSync(path.join(MODULES_DIR, d.name, 'module.json')))
    .map((d) => JSON.parse(fs.readFileSync(path.join(MODULES_DIR, d.name, 'module.json'), 'utf8')) as ModuleManifest);

  if (wanted) {
    for (const id of wanted) {
      if (!found.some((m) => m.id === id)) console.warn(`ENABLED_MODULES lists "${id}" but no such module exists`);
    }
  }
  return found.filter((m) => !wanted || wanted.has(m.id));
}

/** Registers each enabled module's server plugin under /api/m/<id>. */
export async function loadModules(app: FastifyInstance) {
  for (const mod of listEnabledModules()) {
    const entry = path.join(MODULES_DIR, mod.id, 'server/index.ts');
    if (!fs.existsSync(entry)) {
      console.warn(`Module "${mod.id}" has no server/index.ts; skipping its API`);
      continue;
    }
    const loaded = (await import(pathToFileURL(entry).href)) as { default: FastifyPluginAsync };
    await app.register(loaded.default, { prefix: `/api/m/${mod.id}` });
    app.log.info(`module loaded: ${mod.id}`);
  }
}
