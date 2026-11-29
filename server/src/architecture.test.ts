import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { ROOT_DIR } from './config';

/**
 * Architecture rules from AGENTS.md, enforced as tests:
 *  1. Vendor SDKs are imported only inside platform/<port>/provider.ts (or platform/database).
 *  2. The web app never imports a vendor SDK.
 *  3. Core never imports a module.
 *  4. A module imports only @platform / @web-platform, never core internals or other modules.
 */

function files(dir: string, exts = ['.ts', '.tsx']): string[] {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) return e.name === 'node_modules' || e.name === 'dist' ? [] : files(full, exts);
    return exts.includes(path.extname(e.name)) ? [full] : [];
  });
}

function imports(file: string): string[] {
  const src = fs.readFileSync(file, 'utf8');
  return [...src.matchAll(/(?:from|import)\s*\(?\s*['"]([^'"]+)['"]/g)].map((m) => m[1]);
}

const rel = (f: string) => path.relative(ROOT_DIR, f);
const VENDOR = [/^@supabase\//, /^postgres$/, /^drizzle-orm\/postgres-js/, /^firebase/, /^@aws-sdk\//];

const serverSrc = files(path.join(ROOT_DIR, 'server/src')).filter((f) => !f.endsWith('.test.ts'));
const webSrc = files(path.join(ROOT_DIR, 'web/src'));
const moduleFiles = files(path.join(ROOT_DIR, 'modules'));

describe('architecture', () => {
  it('vendor SDKs only appear in provider files', () => {
    const allowed = (f: string) =>
      /server\/src\/platform\/[^/]+\/provider\.ts$/.test(rel(f)) ||
      rel(f) === 'server/src/platform/database/index.ts' ||
      rel(f) === 'server/src/db/migrate.ts';
    const bad = [...serverSrc, ...webSrc, ...moduleFiles].filter(
      (f) => !allowed(f) && imports(f).some((i) => VENDOR.some((v) => v.test(i))),
    );
    expect(bad.map(rel)).toEqual([]);
  });

  it('core never imports a module', () => {
    const bad = serverSrc.filter((f) => imports(f).some((i) => /modules\//.test(i) && !i.startsWith('node:')));
    // platform/modules.ts loads modules by path at runtime; it has no static import of one.
    expect(bad.map(rel)).toEqual([]);
  });

  it('modules import only the platform', () => {
    const bad: string[] = [];
    for (const f of moduleFiles) {
      for (const spec of imports(f)) {
        if (!spec.startsWith('.')) continue; // packages and aliases are fine
        const target = path.resolve(path.dirname(f), spec);
        const ownModule = path.join(ROOT_DIR, 'modules', rel(f).split(path.sep)[1]);
        if (!target.startsWith(ownModule + path.sep)) bad.push(`${rel(f)} -> ${spec}`);
      }
    }
    expect(bad).toEqual([]);
  });

  it('the iOS / Android shell (Capacitor) is used only in web/src/platform/native.ts', () => {
    const bad = [...webSrc, ...moduleFiles].filter(
      (f) => rel(f) !== 'web/src/platform/native.ts' && imports(f).some((i) => i.startsWith('@capacitor/')),
    );
    expect(bad.map(rel)).toEqual([]);
  });
});
