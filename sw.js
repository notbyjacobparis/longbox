// Lets the app open without signal (convention halls). App files and prices are
// fetched fresh when online; card images you have seen are kept on the phone.
const APP = 'longbox-app-1', IMG = 'longbox-img-1', MAX_IMG = 900;
const SHELL = ['./', 'index.html', 'app.css', 'app.js', 'manifest.webmanifest', 'icons/icon-192.png'];

self.addEventListener('install', e => e.waitUntil(caches.open(APP).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('longbox') && k !== APP && k !== IMG) await caches.delete(k);
  await self.clients.claim();
})()));

self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET') return;
  if (r.destination === 'image' && u.origin !== location.origin) {
    e.respondWith((async () => {
      const c = await caches.open(IMG), hit = await c.match(r);
      if (hit) return hit;
      const res = await fetch(r);
      if (res.ok || res.type === 'opaque') e.waitUntil(c.put(r, res.clone()).then(async () => {
        const keys = await c.keys();
        for (const k of keys.slice(0, Math.max(0, keys.length - MAX_IMG))) await c.delete(k);
      }).catch(() => {}));
      return res;
    })());
  } else if (u.origin === location.origin || /fonts\.(googleapis|gstatic)\.com$/.test(u.hostname)) {
    e.respondWith((async () => {
      const c = await caches.open(APP);
      try {
        const res = await fetch(r);
        if (res.ok) e.waitUntil(c.put(r, res.clone()));
        return res;
      } catch (err) {
        return (await c.match(r, { ignoreSearch: true })) || (r.mode === 'navigate' && await c.match('./')) || Response.error();
      }
    })());
  }
});
