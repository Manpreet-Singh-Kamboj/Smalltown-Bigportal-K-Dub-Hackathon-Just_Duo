#!/usr/bin/env node
// Usage: npm run module:new <id> ["Display Name"] [table_prefix_]
// Example: npm run module:new elder-connections "Elder Connections" ec_
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const [id, nameArg, prefixArg] = process.argv.slice(2);

if (!id || !/^[a-z][a-z0-9-]*$/.test(id) || id.startsWith('_')) {
  console.error('Give a module id in lowercase letters, digits and dashes, e.g. elder-connections');
  process.exit(1);
}

const name = nameArg ?? id.split('-').map((w) => w[0].toUpperCase() + w.slice(1)).join(' ');
const prefix = prefixArg ?? `${id.replace(/-/g, '_')}_`;
if (!/^[a-z][a-z0-9_]*_$/.test(prefix)) {
  console.error('Table prefix must be lowercase letters/digits/underscores and end with "_"');
  process.exit(1);
}

const from = path.join(root, 'modules/_template');
const to = path.join(root, 'modules', id);
if (fs.existsSync(to)) {
  console.error(`modules/${id} already exists`);
  process.exit(1);
}

function copy(src, dest) {
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, entry.name);
    const d = path.join(dest, entry.name);
    if (entry.isDirectory()) copy(s, d);
    else {
      const text = fs.readFileSync(s, 'utf8').replaceAll('__ID__', id).replaceAll('__NAME__', name).replaceAll('__PREFIX__', prefix);
      fs.writeFileSync(d, text);
    }
  }
}

copy(from, to);
console.log(`Created modules/${id}`);
console.log(`  Table prefix: ${prefix}`);
console.log(`  Generate migrations: npx drizzle-kit generate --config modules/${id}/db/drizzle.config.ts`);
console.log(`  Add "${id}" to ENABLED_MODULES in .env (or leave it as *)`);
console.log(`  Add its dataset (if any) to data/manifest.json`);
