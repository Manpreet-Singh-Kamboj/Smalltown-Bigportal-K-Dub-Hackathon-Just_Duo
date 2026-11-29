import type { CapacitorConfig } from '@capacitor/cli';
import fs from 'node:fs';
import path from 'node:path';

/**
 * The iOS and Android apps are thin native shells around the SAME Fergie site.
 *
 * They load the live site from CAP_SERVER_URL instead of bundling the files. That keeps the
 * login cookie, the server-rendered pages and every /api call exactly as they are on the web,
 * so nothing is built twice. If the phone can't reach the site, the bundled offline.html shows.
 *
 *   Put CAP_SERVER_URL=https://fergie-portal.onrender.com in .env (or set it in the shell), then
 *   npm run app:sync
 *
 * For testing on a phone against your own computer, use its address on the Wi-Fi, e.g.
 *   CAP_SERVER_URL=http://192.168.1.20:3000   (run the built site with `npm start`)
 */
/** CAP_SERVER_URL from the shell, or else from the repo's .env file. */
function siteUrl(): string | undefined {
  if (process.env.CAP_SERVER_URL) return process.env.CAP_SERVER_URL;
  const file = path.join(__dirname, '..', '.env');
  if (!fs.existsSync(file)) return undefined;
  const line = fs.readFileSync(file, 'utf8').split(/\r?\n/).find((l) => l.startsWith('CAP_SERVER_URL='));
  return line?.slice('CAP_SERVER_URL='.length).trim().replace(/^["']|["']$/g, '') || undefined;
}

const url = siteUrl();
if (!url) throw new Error('Add CAP_SERVER_URL to .env (or set it in the shell) to the Fergie site the app should open, e.g. https://fergie-portal.onrender.com');

const config: CapacitorConfig = {
  appId: 'town.fergie.portal',
  appName: 'Fergie',
  webDir: 'dist',
  server: {
    url,
    // Plain http is allowed only for local testing.
    cleartext: url.startsWith('http://'),
    errorPath: 'offline.html',
  },
  ios: {
    // The page fills the screen and the header pads itself below the clock (see .site-header in styles.css).
    // 'automatic' left a see-through strip at the top that the page scrolled under.
    contentInset: 'never',
    backgroundColor: '#fffdf7',
  },
  android: {
    backgroundColor: '#fffdf7',
  },
};

export default config;
