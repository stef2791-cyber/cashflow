/* Cashflow Service Worker – Netzwerk zuerst, offline aus dem Cache. Bei Änderungen an der Asset-Liste VERSION erhöhen. */
const VERSION = 'cashflow-v3.0.1';
const FONTS = ['fonts.googleapis.com', 'fonts.gstatic.com'];
const ASSETS = ['./', './index.html', './css/app.css', './js/app.js', './manifest.webmanifest',
  './icons/icon.svg', './icons/icon-192.png', './icons/icon-512.png', './icons/apple-touch-icon.png'];

self.addEventListener('install', e => {
  // cache: 'reload' = am Browsercache vorbei, damit keine alten Dateien in den Offline-Speicher kommen
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(ASSETS.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  // Schrift: einmal laden, danach aus dem Cache (auch offline)
  if (FONTS.includes(url.hostname)) {
    e.respondWith(caches.match(e.request).then(hit => hit || fetch(e.request).then(r => { const copy = r.clone(); caches.open(VERSION).then(c => c.put(e.request, copy)); return r; })));
    return;
  }
  if (url.origin !== location.origin) return;
  if (url.pathname.endsWith('.json')) return; // Finanzdaten nie zwischenspeichern
  // Netzwerk zuerst (immer aktuell), bei Offline aus dem Cache.
  // cache: 'no-cache' umgeht den 10-Minuten-Browsercache von GitHub Pages, damit Updates sofort ankommen.
  e.respondWith(fetch(e.request.url, { cache: 'no-cache', credentials: 'same-origin' }).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(VERSION).then(c => c.put(e.request, copy)); }
    return res;
  }).catch(() => caches.match(e.request).then(r => r || (e.request.mode === 'navigate' ? caches.match('./index.html') : Response.error()))));
});
