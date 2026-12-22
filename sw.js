// Offline cache for installed (PWA) use.
//  • App page and everything else: network first, saved copy when offline.
//  • Road graphics (pack/…?v=hash): saved copy first, so repeat visits start at once and use no data. The hash changes
//    with the file; storing a new version drops the old one.
const C = 'rev-engine-v1', G = 'rev-pack-v1';
self.addEventListener('install', (e) => { self.skipWaiting(); e.waitUntil(caches.open(C).then((c) => c.addAll(['./', './index.html']))); });
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  // graphics saved by earlier versions of this file, under addresses without a hash
  const c = await caches.open(C);
  for (const r of await c.keys()) { const u = new URL(r.url); if (u.pathname.includes('/pack/') && !u.pathname.endsWith('manifest.json')) await c.delete(r); }
  await self.clients.claim();
})()));
async function save(name, req, res) {
  try {
    const c = await caches.open(name);
    await c.put(req, res);
    if (name !== G) return;
    const u = new URL(req.url);
    for (const r of await c.keys(req, { ignoreSearch: true })) if (new URL(r.url).search !== u.search) await c.delete(r);
  } catch { /* download cancelled, or no room: it is simply fetched again next time */ }
}
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const u = new URL(e.request.url);
  if (u.origin === location.origin && u.pathname.includes('/pack/') && u.searchParams.has('v')) {
    e.respondWith((async () => {
      const hit = await (await caches.open(G)).match(e.request);
      if (hit) return hit;
      const r = await fetch(e.request);
      if (r.ok) e.waitUntil(save(G, e.request, r.clone()));
      return r;
    })());
    return;
  }
  e.respondWith(fetch(e.request).then((r) => { if (r.ok || r.type === 'opaque') e.waitUntil(save(C, e.request, r.clone())); return r; }).catch(() => caches.match(e.request)));
});
