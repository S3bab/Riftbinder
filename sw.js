/* Riftbinder — service worker: l'app si apre anche offline, immagini e dati restano in memoria */
const V = 'rb-v5';
const SHELL = ['./', 'index.html', 'app.css', 'catalog.js', 'core.js', 'cards.js', 'home.js', 'decks.js', 'scan.js', 'more.js', 'main.js', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png'];
const IMG = 'rb-img', LIB = 'rb-lib', MAX_IMG = 3000;

self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('rb-v') && k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

async function trim(name, max) {
  const c = await caches.open(name), ks = await c.keys();
  for (let i = 0; i < ks.length - max; i++) await c.delete(ks[i]);
}
async function cacheFirst(req, name) {
  const c = await caches.open(name), hit = await c.match(req);
  if (hit) return hit;
  const r = await fetch(req);
  if (r && (r.ok || r.type === 'opaque')) { c.put(req, r.clone()); if (name === IMG && Math.random() < 0.02) trim(IMG, MAX_IMG); }
  return r;
}
async function networkFirst(req, name) {
  const c = await caches.open(name);
  try { const r = await fetch(req); if (r.ok) c.put(req, r.clone()); return r; }
  catch (e) { const hit = await c.match(req, { ignoreSearch: true }); if (hit) return hit; throw e; }
}
async function staleWhileRevalidate(req) {
  const c = await caches.open(V), hit = await c.match(req, { ignoreSearch: true });
  const net = fetch(req).then(r => { if (r.ok) c.put(req, r.clone()); return r; }).catch(() => hit);
  return hit || net;
}

self.addEventListener('fetch', e => {
  const req = e.request; if (req.method !== 'GET') return;
  const u = new URL(req.url);
  if (u.origin === location.origin) {
    if (u.pathname.includes('/data/')) { e.respondWith(networkFirst(req, V)); return; }
    e.respondWith(staleWhileRevalidate(req)); return;
  }
  if (/rgpub\.io$|sanity\.io$|tcgplayer-cdn\.tcgplayer\.com$/.test(u.hostname)) { e.respondWith(cacheFirst(req, IMG)); return; }
  if (/fonts\.(googleapis|gstatic)\.com$|cdn\.jsdelivr\.net$|unpkg\.com$/.test(u.hostname)) { e.respondWith(cacheFirst(req, LIB)); return; }
});
