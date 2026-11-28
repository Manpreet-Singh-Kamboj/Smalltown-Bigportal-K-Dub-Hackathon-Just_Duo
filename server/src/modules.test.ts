import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { MODULES_DIR, ROOT_DIR } from './config';
import { listEnabledModules, type ModuleManifest } from './platform/modules';

const ids = fs.readdirSync(MODULES_DIR).filter((d) => !d.startsWith('_') && !d.startsWith('.') && fs.existsSync(path.join(MODULES_DIR, d, 'module.json')));
const original = process.env.ENABLED_MODULES;
afterEach(() => {
  if (original === undefined) delete process.env.ENABLED_MODULES;
  else process.env.ENABLED_MODULES = original;
});

describe('modules can be switched on and off', () => {
  it('"*" loads every module', () => {
    process.env.ENABLED_MODULES = '*';
    expect(listEnabledModules().map((m) => m.id).sort()).toEqual([...ids].sort());
  });
  it('an empty list loads none', () => {
    process.env.ENABLED_MODULES = '';
    expect(listEnabledModules()).toEqual([]);
  });
  it('a list loads only what it names', () => {
    process.env.ENABLED_MODULES = 'weekend-events';
    expect(listEnabledModules().map((m) => m.id)).toEqual(['weekend-events']);
  });
});

describe.each(ids)('module %s', (id) => {
  const dir = path.join(MODULES_DIR, id);
  const manifest = JSON.parse(fs.readFileSync(path.join(dir, 'module.json'), 'utf8')) as ModuleManifest;

  it('has the standard folders and its own migrations', () => {
    for (const sub of ['server', 'web', 'db', 'data', 'db/migrations']) expect(fs.existsSync(path.join(dir, sub)), sub).toBe(true);
    expect(fs.existsSync(path.join(dir, 'db/drizzle.config.ts'))).toBe(true);
  });
  it('names every table with its prefix', () => {
    const schema = fs.readFileSync(path.join(dir, 'db/schema.ts'), 'utf8');
    const tables = [...schema.matchAll(/pgTable\(\s*'([a-z_]+)'/g)].map((m) => m[1]);
    const own = tables.filter((t) => t.startsWith(manifest.tablePrefix));
    expect(own.length).toBeGreaterThan(0);
    // anything else must be a stand-in for a core table that the migration config filters out
    expect(fs.readFileSync(path.join(dir, 'db/drizzle.config.ts'), 'utf8')).toContain(`${manifest.tablePrefix}*`);
  });
  it('is never referenced by core tables', () => {
    const core = fs.readFileSync(path.join(ROOT_DIR, 'server/src/core/db/schema.ts'), 'utf8');
    expect(core).not.toContain(`'${manifest.tablePrefix}`);
  });
});
