// Runs before `cap sync`: puts the app-only offline page into dist/, with the site address filled in
// so its "Try again" button knows where to go.
import fs from 'node:fs';
import path from 'node:path';

const here = path.dirname(new URL(import.meta.url).pathname);
// CAP_SERVER_URL from the shell, or else from the repo's .env file (same rule as capacitor.config.ts).
function siteUrl() {
  if (process.env.CAP_SERVER_URL) return process.env.CAP_SERVER_URL;
  const file = path.join(here, '..', '..', '.env');
  if (!fs.existsSync(file)) return undefined;
  const line = fs.readFileSync(file, 'utf8').split(/\r?\n/).find((l) => l.startsWith('CAP_SERVER_URL='));
  return line?.slice('CAP_SERVER_URL='.length).trim().replace(/^["']|["']$/g, '') || undefined;
}
const url = siteUrl();
if (!url) throw new Error('Add CAP_SERVER_URL to .env (or set it in the shell) to the Fergie site the app should open, e.g. https://fergie-portal.onrender.com');
const page = fs.readFileSync(path.join(here, 'offline.html'), 'utf8').replaceAll('__SITE_URL__', url.replace(/\/$/, '') + '/');
fs.writeFileSync(path.join(here, '..', 'dist', 'offline.html'), page);
console.log(`offline page ready (retries ${url})`);
