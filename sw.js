// Atelier · service worker: app installabile, usabile offline, aggiornamenti leggeri.
//
// Ogni file dell'app sta nella cache "atelier-file" una volta sola e ci resta da una versione all'altra.
// - All'installazione si scarica il nucleo: pagina, codice, terreni, materiali, icone (pochi MB).
// - Ritratti e oggetti si scaricano la prima volta che servono, poi restano.
// - Gli aggiornamenti li fa la pagina (js/aggiornamenti.js): confronta file.json con l'elenco installato
//   e riscarica solo i file la cui impronta è cambiata.
// La cache "atelier-meta" tiene l'elenco installato (versione e impronte).
const FILE = 'atelier-file', META = 'atelier-meta', CARATTERI = 'atelier-caratteri';
const TENUTE = [FILE, META, CARATTERI];
const SCOPE = new URL(self.registration.scope);
// Scaricati solo quando servono (centinaia di file, decine di MB).
const PIGRI = /^img\/(creature|oggetti)\//;
// Mai dalla cache: servono per sapere se c'è una versione nuova.
const SEMPRE_RETE = new Set(['version.json', 'file.json']);

const relativo = url => { const p = new URL(url).pathname; if (!p.startsWith(SCOPE.pathname)) return null; const r = decodeURIComponent(p.slice(SCOPE.pathname.length)); return r === '' || r.endsWith('/') ? r + 'index.html' : r; };
const chiave = rel => new URL(rel, SCOPE).href;

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    try {
      const elenco = await (await fetch(chiave('file.json'), { cache: 'no-store' })).json();
      const cache = await caches.open(FILE), meta = await caches.open(META);
      const prima = await (await meta.match('elenco'))?.json().catch(() => null);
      // Nucleo: quello che manca o è cambiato. Il resto arriverà quando serve.
      const daPrendere = Object.entries(elenco.file).filter(([p, [h]]) => !PIGRI.test(p) && prima?.file?.[p]?.[0] !== h);
      const presi = await Promise.all(daPrendere.map(async ([p]) => {
        const r = await fetch(chiave(p), { cache: 'reload' }).catch(() => null);
        if (r && r.ok) { await cache.put(chiave(p), r); return true; } return false;
      }));
      // Solo se il nucleo è completo l'elenco diventa quello installato; altrimenti resta il precedente.
      if (presi.every(Boolean)) await meta.put('elenco', new Response(JSON.stringify(elenco), { headers: { 'content-type': 'application/json' } }));
    } catch (err) { /* senza rete: si riproverà alla prossima apertura */ }
    self.skipWaiting();
  })());
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    // Via le cache delle versioni vecchie (atelier-v1…v6).
    for (const n of await caches.keys()) if (!TENUTE.includes(n)) await caches.delete(n);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', e => {
  const r = e.request; if (r.method !== 'GET') return;
  const u = new URL(r.url);
  // Caratteri di Google: la prima volta dalla rete, poi dalla copia.
  if (u.host === 'fonts.googleapis.com' || u.host === 'fonts.gstatic.com') {
    e.respondWith(caches.open(CARATTERI).then(c => c.match(r).then(m => m || fetch(r).then(res => { if (res.ok || res.type === 'opaque') c.put(r, res.clone()); return res; }))));
    return;
  }
  // Download degli aggiornamenti (js/aggiornamenti.js): sempre dalla rete.
  if (u.origin !== SCOPE.origin || u.searchParams.has('agg')) return;
  const rel = r.mode === 'navigate' ? 'index.html' : relativo(r.url);
  if (!rel) return;
  if (SEMPRE_RETE.has(rel)) { e.respondWith(fetch(r, { cache: 'no-store' }).catch(() => caches.match(chiave(rel)).then(m => m || Response.error()))); return; }
  e.respondWith((async () => {
    const cache = await caches.open(FILE);
    const m = await cache.match(chiave(rel));
    if (m) return m;
    // Non ancora in cache (ritratto o oggetto usato la prima volta, o nucleo non completo): dalla rete, e lo si tiene.
    const res = await fetch(chiave(rel), { cache: 'no-cache' });
    if (res.ok) await cache.put(chiave(rel), res.clone());
    return res;
  })());
});
