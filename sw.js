// קודם מהרשת, ואם אין רשת מהעותק השמור. כך כל עדכון מופיע בפתיחה הבאה.
const CACHE = 'paam-rishona';
const SHELL = ['./', 'index.html', 'style.css', 'app.js', 'ui.js', 'dates.js', 'views/today.js', 'views/table.js', 'views/settings.js', 'views/calendar.js', 'views/home.js', 'views/goals.js', 'store.js', 'config.js', 'ideas.js', 'art.js', 'shabbat.js', 'gcal.js', 'vendor/firebase.js', 'manifest.webmanifest', 'icons/icon-192.png',
  'fonts/karantina-hebrew-700-normal.woff2', 'fonts/karantina-latin-700-normal.woff2', 'fonts/rubik-hebrew-wght-normal.woff2', 'fonts/rubik-latin-wght-normal.woff2', 'fonts/gveret-levin-hebrew-400-normal.woff2', 'fonts/gveret-levin-latin-400-normal.woff2'];

self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(self.clients.claim()); });
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const res = await fetch(e.request, { cache: 'no-cache' });
      if (res.ok) cache.put(e.request, res.clone());
      return res;
    } catch (err) {
      const hit = await cache.match(e.request, { ignoreSearch: true });
      if (hit) return hit;
      throw err;
    }
  })());
});
