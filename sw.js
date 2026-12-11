// Funziona offline: prima la rete, poi la copia salvata.
const CACHE = 'atelier-v7';
const FILE = ['./', 'index.html', 'css/stile.css', 'js/main.js', 'js/render.js', 'js/app.js', 'js/strumenti.js', 'js/strati.js', 'js/geometria.js', 'js/esempio.js', 'js/luce.js', 'js/strumento-luci.js', 'js/piani.js', 'css/luci-piani.css', 'js/icone.js', 'js/cassetto.js', 'img/icona-48.png', 'strumenti/tavole.json', 'manifest.json', 'favicon.ico', 'img/icona-32.png', 'img/icona-192.png', 'img/icona-512.png', 'ponte/scena.js', 'ponte/canale.js'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILE)).catch(() => {})); self.skipWaiting(); });
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(fetch(e.request).then(r => { const c = r.clone(); caches.open(CACHE).then(x => x.put(e.request, c)); return r; }).catch(() => caches.match(e.request)));
});
