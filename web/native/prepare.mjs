// Runs before `cap sync`: puts the app-only offline page into dist/, with the site address filled in
// so its "Try again" button knows where to go.
import fs from 'node:fs';
import path from 'node:path';

const here = path.dirname(new URL(import.meta.url).pathname);
const url = process.env.CAP_SERVER_URL;
if (!url) throw new Error('Set CAP_SERVER_URL to the Fergie site the app should open, e.g. https://fergie-portal.onrender.com');
const page = fs.readFileSync(path.join(here, 'offline.html'), 'utf8').replaceAll('__SITE_URL__', url.replace(/\/$/, '') + '/');
fs.writeFileSync(path.join(here, '..', 'dist', 'offline.html'), page);
console.log(`offline page ready (retries ${url})`);
