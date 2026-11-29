// Small offline helper. It only keeps public, non-personal things:
//  - built files (CSS, JS, fonts), which never change under the same name
//  - the home page and public lists, used only if the network fails
// It never stores logins, the board, admin pages, or anything under /api/me or /api/admin.
const FILES = 'fergie-files-v1';
const PAGES = 'fergie-pages-v1';
const PUBLIC_API = ['/api/town', '/api/categories', '/api/businesses', '/api/events', '/api/board'];

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

self.addEventListener('fetch', (event) => {
  const req = event.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;

  if (url.pathname.startsWith('/assets/')) {
    event.respondWith(
      caches.open(FILES).then(async (c) => {
        const hit = await c.match(req);
        if (hit) return hit;
        const res = await fetch(req);
        if (res.ok) c.put(req, res.clone());
        return res;
      }),
    );
    return;
  }

  if (req.mode === 'navigate' && !/^\/(admin|me|profile|login)/.test(url.pathname)) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok && url.pathname === '/') caches.open(PAGES).then((c) => c.put('/', res.clone()));
          return res;
        })
        .catch(async () => (await caches.match('/')) || new Response('You are offline.', { status: 503 })),
    );
    return;
  }

  const publicList = PUBLIC_API.some((p) => url.pathname === p) && url.pathname !== '/api/board';
  if (publicList) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) caches.open(PAGES).then((c) => c.put(req, res.clone()));
          return res;
        })
        .catch(async () => (await caches.match(req)) || Response.error()),
    );
  }
});
