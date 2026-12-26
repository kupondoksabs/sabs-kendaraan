/* Service worker SABS: jaringan dulu (agar update cepat), cache sebagai cadangan offline untuk tampilan aplikasi. */
const V = 'sabs-v7';
const ASSETS = [
  './',
  './index.html',
  './api.js',
  './fixes.js',
  './lpj-driver.js',
  './manifest.webmanifest',
  './icon-192.png',
  './icon-512.png',
  './icon-maskable-512.png'
];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(V).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET') return;
  const u = new URL(r.url);
  if (u.origin !== location.origin) return; // API Apps Script & font: tidak dicache di sini
  e.respondWith(
    fetch(r).then(res => { const c = res.clone(); caches.open(V).then(ca => ca.put(r, c)); return res; })
      .catch(() => caches.match(r).then(m => m || caches.match('./index.html')))
  );
});
