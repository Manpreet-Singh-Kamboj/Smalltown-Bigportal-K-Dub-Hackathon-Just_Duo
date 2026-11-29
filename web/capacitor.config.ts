import type { CapacitorConfig } from '@capacitor/cli';

/**
 * The iOS and Android apps are thin native shells around the SAME Fergie site.
 *
 * They load the live site from CAP_SERVER_URL instead of bundling the files. That keeps the
 * login cookie, the server-rendered pages and every /api call exactly as they are on the web,
 * so nothing is built twice. If the phone can't reach the site, the bundled offline.html shows.
 *
 *   CAP_SERVER_URL=https://fergie-portal.onrender.com npm run app:sync
 *
 * For testing on a phone against your own computer, use its address on the Wi-Fi, e.g.
 *   CAP_SERVER_URL=http://192.168.1.20:3000   (run the built site with `npm start`)
 */
const url = process.env.CAP_SERVER_URL;
if (!url) throw new Error('Set CAP_SERVER_URL to the Fergie site the app should open, e.g. https://fergie-portal.onrender.com');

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
    contentInset: 'automatic',
    backgroundColor: '#fffdf7',
  },
  android: {
    backgroundColor: '#fffdf7',
  },
};

export default config;
