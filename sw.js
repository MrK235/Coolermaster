// Offline-Cache für die App-Shell (Netz zuerst, Cache als Rückfall)
const CACHE = 'coolermaster-v9';
const DATEIEN = ['./', 'index.html', 'manifest.webmanifest', 'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png', 'icons/apple-touch-icon.png',
  'src/style.css', 'src/version.js', 'src/format.js', 'data/stoffdaten.js', 'src/stoff.js', 'src/anlagen.js', 'src/szenarien.js', 'src/sim.js', 'src/bewertung.js', 'src/stoerungen.js', 'src/wissen.js', 'src/story.js', 'src/bilder.js',
  'src/trend.js', 'src/fliessbild.js', 'src/diagramm.js', 'src/ui-regler.js', 'src/ui-karten.js', 'src/ui-protokoll.js', 'src/app.js'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(DATEIEN)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.location.origin) || e.request.url.endsWith('.apk')) return;
  e.respondWith(fetch(e.request).then(r => { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); return r; }).catch(() => caches.match(e.request)));
});
