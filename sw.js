const CACHE_PREFIX = 'ain-l-offline-';
const CACHE_NAME = CACHE_PREFIX + 'v1';
const APP_FILES = ['index.html', 'manifest.json', 'icon-192.png', 'icon-512.png'];
const appURL = file => new URL(file, self.registration.scope).href;
const allowed = new Set(APP_FILES.map(appURL));
const home = appURL('index.html');

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await cache.addAll(APP_FILES.map(file => new Request(appURL(file), { cache: 'reload' })));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const name of await caches.keys()) {
      if (name.startsWith(CACHE_PREFIX) && name !== CACHE_NAME) await caches.delete(name);
    }
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const isHome = req.mode === 'navigate' &&
    (url.href === self.registration.scope || url.href === home);
  if (!isHome && !allowed.has(url.href)) return;
  const key = isHome ? home : url.href;

  event.respondWith((async () => {
    try {
      const response = await fetch(req, { cache: 'no-cache' });
      if (response.ok && response.type === 'basic' && !response.redirected) {
        try {
          const cache = await caches.open(CACHE_NAME);
          await cache.put(key, response.clone());
        } catch (_) {
          // لا يمنع تعذر التخزين فتح الصفحة عند الاتصال.
        }
        return response;
      }
      const cached = await caches.match(key, { cacheName: CACHE_NAME });
      return cached || response;
    } catch (_) {
      const cached = await caches.match(key, { cacheName: CACHE_NAME });
      return cached || Response.error();
    }
  })());
});
