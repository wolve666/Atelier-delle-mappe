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

// Impronta come in strumenti/versione.py: i primi 16 caratteri dello SHA-256.
const impronta = async buf => [...new Uint8Array(await crypto.subtle.digest('SHA-256', buf))].map(b => b.toString(16).padStart(2, '0')).join('').slice(0, 16);

// Scarica un file e controlla che sia proprio quello di file.json. "?agg=impronta" fa saltare la copia
// vecchia che il sito (GitHub Pages) tiene fino a 10 minuti: senza, un telefono poteva salvare il file
// vecchio sotto la versione nuova e restare indietro per sempre mostrando il numero giusto.
async function prendi(p, h) {
  for (let prova = 0; prova < 3; prova++) {
    const r = await fetch(chiave(p) + '?agg=' + h, { cache: 'reload' }).catch(() => null);
    if (!r || !r.ok) continue;
    const buf = await r.arrayBuffer().catch(() => null);
    if (buf && await impronta(buf) === h) return new Response(buf, { headers: { 'content-type': r.headers.get('content-type') || '' } });
  }
  return null;
}

// Elenco installato (versione e impronte), riletto al massimo ogni 20 secondi.
let elencoLetto = null, elencoQuando = 0;
async function elencoInstallato() {
  if (Date.now() - elencoQuando > 20000) {
    elencoQuando = Date.now();
    elencoLetto = await (await (await caches.open(META)).match('elenco'))?.json().catch(() => null) ?? null;
  }
  return elencoLetto;
}

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    try {
      const elenco = await (await fetch(chiave('file.json') + '?c=' + Date.now(), { cache: 'no-store' })).json();
      const cache = await caches.open(FILE), meta = await caches.open(META);
      const prima = await (await meta.match('elenco'))?.json().catch(() => null);
      // Nucleo: quello che manca o è cambiato. Il resto arriverà quando serve.
      const coda = Object.entries(elenco.file).filter(([p, [h]]) => !PIGRI.test(p) && prima?.file?.[p]?.[0] !== h);
      let tutti = true;
      // Sei alla volta: centinaia di download insieme facevano fallire l'installazione sui telefoni.
      await Promise.all(Array.from({ length: 6 }, async () => {
        for (let x; (x = coda.shift());) {
          const [p, [h]] = x, r = await prendi(p, h);
          if (r) await cache.put(chiave(p), r); else tutti = false;
        }
      }));
      // Solo se il nucleo è completo l'elenco diventa quello installato; altrimenti ci pensa la pagina
      // (js/aggiornamenti.js), che vede l'app senza elenco e la ripara.
      if (tutti) await meta.put('elenco', new Response(JSON.stringify(elenco), { headers: { 'content-type': 'application/json' } }));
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
    // Se l'elenco installato ne conosce l'impronta, si scarica la copia giusta e controllata: subito dopo una
    // pubblicazione il sito può dare ancora quella vecchia, che poi sarebbe rimasta per sempre.
    const h = (await elencoInstallato())?.file?.[rel]?.[0];
    if (h) {
      const giusta = await prendi(rel, h);
      if (giusta) { await cache.put(chiave(rel), giusta.clone()); return giusta; }
    }
    const res = await fetch(chiave(rel), { cache: 'no-cache' });
    if (res.ok && !h) await cache.put(chiave(rel), res.clone()); // impronta diversa: si mostra ma non si tiene
    return res;
  })());
});
