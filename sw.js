/* رِفقة — service worker: offline shell + cached mushaf text + cached audio */
const VER = 'hifz-v10';
const SHELL = [
  './', './index.html', './app.css', './manifest.webmanifest',
  './js/app.js', './js/store.js', './js/quran.js', './js/tajweed.js', './js/dom.js',
  './js/ui.js', './js/mushaf.js', './js/tasmi3.js', './js/settings.js', './js/tajweed-guide.js',
  './fonts/amiri-quran.woff2', './data/meta.json',
  './icons/icon-192.png', './icons/icon-512.png', './icons/favicon-32.png'
];

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const c = await caches.open(VER);
    await Promise.all(SHELL.map((u) => c.add(new Request(u, { cache: 'reload' })).catch(() => {})));
    self.skipWaiting();
  })());
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k !== VER).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

async function cacheFirst(req, cacheName) {
  const c = await caches.open(cacheName);
  const hit = await c.match(req, { ignoreSearch: false });
  if (hit) return hit;
  const res = await fetch(req);
  if (res && (res.ok || res.type === 'opaque')) c.put(req, res.clone()).catch(() => {});
  return res;
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Quran text + metadata: cache-first, fill on miss (works offline afterwards)
  if (url.origin === location.origin && url.pathname.includes('/data/')) {
    e.respondWith(cacheFirst(req, VER + '-data').catch(() => caches.match('./index.html')));
    return;
  }

  // Recitation audio: cache-first, so a listened ayah stays available offline
  if (/everyayah\.com|verses\.qurancdn\.com|audio\.qurancdn\.com/.test(url.hostname)) {
    e.respondWith(cacheFirst(req, VER + '-audio').catch(() => Response.error()));
    return;
  }

  // App shell: serve from cache instantly, refresh in the background (stale-while-revalidate)
  if (url.origin === location.origin) {
    e.respondWith((async () => {
      const c = await caches.open(VER);
      const hit = await c.match(req, { ignoreSearch: true });
      const net = fetch(req).then((fresh) => {
        if (fresh && fresh.ok) c.put(req, fresh.clone()).catch(() => {});
        return fresh;
      }).catch(() => null);
      if (hit) { e.waitUntil(net); return hit; }
      const fresh = await net;
      if (fresh) return fresh;
      if (req.mode === 'navigate') {
        const idx = await c.match('./index.html');
        if (idx) return idx;
      }
      return Response.error();
    })());
  }
});

// Optional: periodic background reminder where the browser supports it
self.addEventListener('periodicsync', (e) => {
  if (e.tag !== 'hifz-daily') return;
  e.waitUntil((async () => {
    const clientsList = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    if (clientsList.length) return; // app already open: the page owns its reminder
    await self.registration.showNotification('رِفقة', {
      body: 'لسه فيه ورد النهارده. افتح التطبيق وسمّع.',
      icon: './icons/icon-192.png',
      badge: './icons/favicon-32.png',
      tag: 'hifz-daily'
    });
  })());
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const c of all) {
      if ('focus' in c) return c.focus();
    }
    return self.clients.openWindow('./');
  })());
});

self.addEventListener('message', (e) => {
  if (e.data === 'skipWaiting') self.skipWaiting();
});
