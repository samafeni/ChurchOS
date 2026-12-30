/* The church app's service worker (each church's files are under /app/<id>/,
   named when it is registered: /sw.js?app=<id>&name=<church name>).
   - Next.js build files are cached (they never change once built), so the app opens fast.
   - Pages and the API always come from the network: nothing personal is stored on the phone.
   - With no connection, a friendly offline page is shown.
   - Push notifications (service-check reminders and other portal messages). */
const PARAMS = new URL(self.location.href).searchParams;
const APP = `/app/${(PARAMS.get('app') || 'church').replace(/[^a-z0-9-]/gi, '')}`;
const NAME = PARAMS.get('name') || 'Church app';
const VERSION = 'v3';
const STATIC = `church-static-${VERSION}`;
const OFFLINE = `${APP}/offline.html`;
const ICON = `${APP}/icon-192.png`;

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(STATIC).then((c) => c.addAll([OFFLINE, ICON, `${APP}/lockup.png`])).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => (k.startsWith('church-') || k.startsWith('rccgcpc-')) && k !== STATIC).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return;

  if (url.pathname.startsWith('/_next/static/') || url.pathname.startsWith('/_pf/')) {
    event.respondWith(
      caches.open(STATIC).then(async (cache) => {
        const hit = await cache.match(req);
        if (hit) return hit;
        const res = await fetch(req);
        if (res.ok) cache.put(req, res.clone());
        return res;
      }),
    );
    return;
  }

  if (req.mode === 'navigate') {
    event.respondWith(fetch(req).catch(() => caches.match(OFFLINE)));
  }
});

self.addEventListener('push', (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { title: NAME, body: event.data ? event.data.text() : '' };
  }
  const title = data.title || NAME;
  event.waitUntil(
    self.registration.showNotification(title, {
      body: data.body || '',
      icon: ICON,
      badge: ICON,
      tag: data.tag || undefined,
      data: { url: data.url || '/portal/notifications' },
    }),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || '/portal', self.location.origin).href;
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      for (const c of list) {
        if (c.url.startsWith(self.location.origin) && 'focus' in c) {
          c.navigate(target);
          return c.focus();
        }
      }
      return self.clients.openWindow(target);
    }),
  );
});
