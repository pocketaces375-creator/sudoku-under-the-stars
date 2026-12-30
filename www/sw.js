const CACHE = 'sus-v14';
const FILES = ['./', './index.html', './skydata.js', './engine.js', './grade.js', './gen-worker.js', './endings.js', './game.js', './manifest.json', './icon-192.png', './icon-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
// Fresh files first, saved copy only when offline: an app update must never keep running the old game code.
self.addEventListener('activate', e => e.waitUntil((async () => {
  const old = (await caches.keys()).filter(k => k !== CACHE);
  await Promise.all(old.map(k => caches.delete(k)));
  await self.clients.claim();
  if (old.length) for (const c of await self.clients.matchAll({ type: 'window' })) { try { await c.navigate(c.url); } catch (err) {} }
})()));
self.addEventListener('fetch', e => { if (e.request.method === 'GET') e.respondWith(fetch(e.request).catch(() => caches.match(e.request))); });
