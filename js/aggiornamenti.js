// Atelier · versione, installazione e aggiornamenti leggeri.
// L'app installata tiene ogni file nella cache "atelier-file" (vedi sw.js). Qui si confronta l'elenco
// installato con file.json pubblicato e si riscaricano solo i file la cui impronta è cambiata.
const FILE = 'atelier-file', META = 'atelier-meta';
const PIGRI = /^img\/(creature|oggetti)\//;
const BASE = new URL('./', location.href);
const chiave = p => new URL(p, BASE).href;
const rel = url => decodeURIComponent(new URL(url).pathname.slice(BASE.pathname.length));
const $ = id => document.getElementById(id);
const OGNI = 30 * 60 * 1000; // controllo automatico al massimo ogni mezz'ora

let installata = null, ultimoControllo = 0, invitoInstalla = null, inCorso = false;

const nuova = (a, b) => { const x = a.split('.').map(Number), y = b.split('.').map(Number); for (let i = 0; i < 3; i++) if ((y[i] || 0) !== (x[i] || 0)) return (y[i] || 0) > (x[i] || 0); return false; };
const peso = b => b < 1e3 ? `${b} byte` : b < 1e6 ? `${Math.round(b / 1e3)} KB` : `${(b / 1e6).toFixed(1).replace('.', ',')} MB`;
const cacheOk = () => 'caches' in window;
async function elencoInstallato() {
  if (!cacheOk()) return null;
  try { return await (await (await caches.open(META)).match('elenco'))?.json() ?? null; } catch (e) { return null; }
}
async function leggi(p) { const r = await fetch(chiave(p) + '?c=' + Date.now(), { cache: 'no-store' }); if (!r.ok) throw new Error(r.status); return r.json(); }

// Versione in uso: quella installata; se l'app non è (ancora) installata, quella pubblicata.
async function versioneInUso() {
  const e = await elencoInstallato();
  if (e?.version) return e.version;
  try { return (await leggi('version.json')).version; } catch (err) { return ''; }
}
function mostraVersione(v) {
  installata = v;
  document.querySelectorAll('[data-versione]').forEach(n => { n.textContent = v ? 'v' + v : ''; });
}

// File da scaricare per passare da "vecchio" a "nuovo": cambiati e già presenti (o del nucleo).
async function daScaricare(nuovo, vecchio) {
  const cache = await caches.open(FILE);
  const presenti = new Set((await cache.keys()).map(r => rel(r.url)));
  const lista = Object.entries(nuovo.file).filter(([p, [h]]) => {
    const cambiato = vecchio?.file?.[p]?.[0] !== h;
    return PIGRI.test(p) ? presenti.has(p) && cambiato : cambiato || !presenti.has(p);
  });
  const via = Object.keys(vecchio?.file || {}).filter(p => !nuovo.file[p]);
  return { lista, via, byte: lista.reduce((s, [, [, n]]) => s + n, 0) };
}

const impronta = async buf => [...new Uint8Array(await crypto.subtle.digest('SHA-256', buf))].map(b => b.toString(16).padStart(2, '0')).join('').slice(0, 16);

async function aggiorna(nuovo, vecchio) {
  if (inCorso) return; inCorso = true;
  // Lo stato si scrive sia nel riquadro sia sotto "Cerca aggiornamenti" nel menu: se il menu è aperto
  // copre il riquadro, e prima la persona vedeva "È disponibile" senza poter toccare "Aggiorna".
  const testo = $('agg-testo'), nota = $('m-versione-nota'), b = $('agg-si');
  const stato = { set textContent(t) { testo.textContent = t; if (nota) nota.textContent = t; } };
  b.disabled = true; $('agg-no').disabled = true;
  try {
    const { lista, via } = await daScaricare(nuovo, vecchio);
    const cache = await caches.open(FILE), pronti = [];
    let fatti = 0;
    stato.textContent = `Scarico ${lista.length} file…`;
    // Prima si scarica e si controlla tutto; la cache si cambia solo alla fine, così un aggiornamento
    // interrotto lascia l'app com'era.
    const coda = lista.slice();
    await Promise.all(Array.from({ length: 6 }, async () => {
      for (let x; (x = coda.shift());) {
        const [p, [h]] = x;
        // ?agg=…: il service worker la lascia passare alla rete invece di rispondere con la copia vecchia
        const r = await fetch(chiave(p) + '?agg=' + h, { cache: 'reload' });
        if (!r.ok) throw new Error('rete');
        const buf = await r.arrayBuffer();
        if (await impronta(buf) !== h) throw new Error('non ancora pubblicato');
        pronti.push([p, new Response(buf, { headers: { 'content-type': r.headers.get('content-type') || '' } })]);
        stato.textContent = `Scarico ${++fatti} di ${lista.length} file…`;
      }
    }));
    for (const [p, r] of pronti) await cache.put(chiave(p), r);
    for (const p of via) await cache.delete(chiave(p));
    await (await caches.open(META)).put('elenco', new Response(JSON.stringify(nuovo), { headers: { 'content-type': 'application/json' } }));
    stato.textContent = `Versione v${nuovo.version} pronta. Riavvio…`;
    setTimeout(() => location.reload(), 400);
  } catch (err) {
    stato.textContent = err.message === 'non ancora pubblicato'
      ? 'Il sito sta ancora pubblicando la nuova versione: riprova tra qualche minuto.'
      : 'Aggiornamento non riuscito: controlla la connessione e riprova. L’app resta com’era.';
    b.disabled = false; $('agg-no').disabled = false; inCorso = false;
  }
}

// Controlla se c'è una versione nuova. "chiesto": l'ha chiesto la persona, quindi si risponde anche se non c'è niente.
export async function controllaAggiornamenti(chiesto = false) {
  ultimoControllo = Date.now();
  const nota = $('m-versione-nota');
  if (chiesto && nota) nota.textContent = 'Controllo…';
  let pubblicata;
  try { pubblicata = await leggi('version.json'); } catch (e) { if (chiesto && nota) nota.textContent = 'Non riesco a controllare: sei senza rete?'; return; }
  let vecchio = await elencoInstallato();
  if (!vecchio) {
    // L'app ha già file salvati ma nessun elenco (installazione rimasta a metà): prima mostrava il numero
    // pubblicato e diceva "Hai l'ultima versione" servendo per sempre i file vecchi. Ora si riscarica tutto.
    if (await daRiparare()) vecchio = { version: '0', file: {} };
    // App non installata (o nel browser senza cache): la pagina è già quella pubblicata.
    else { if (chiesto && nota) nota.textContent = `Hai l’ultima versione (v${pubblicata.version}).`; return; }
  }
  if (!nuova(vecchio.version, pubblicata.version)) {
    // Stessa versione: si controlla che il codice salvato sia davvero quello della versione (una volta per avvio).
    const guasti = [...await codiceGuasto(vecchio), ...await immaginiGuaste(vecchio)];
    if (guasti.length) {
      const finto = { ...vecchio, file: { ...vecchio.file } };
      for (const p of guasti) delete finto.file[p];
      if (nota) nota.textContent = `Sistemo ${guasti.length} file rimasti indietro…`;
      mostraRiquadro(vecchio, finto, pubblicata, guasti.map(p => [p, vecchio.file[p]]), guasti.reduce((t, p) => t + vecchio.file[p][1], 0));
      return aggiorna(vecchio, finto);
    }
    if (chiesto && nota) nota.textContent = `Hai già l’ultima versione (v${vecchio.version}).`;
    return;
  }
  let nuovo;
  try { nuovo = await leggi('file.json'); } catch (e) { if (chiesto && nota) nota.textContent = 'Non riesco a leggere la nuova versione. Riprova tra poco.'; return; }
  if (nuovo.version !== pubblicata.version) { if (chiesto && nota) nota.textContent = 'Il sito sta ancora pubblicando la nuova versione: riprova tra qualche minuto.'; return; }
  const { lista, byte } = await daScaricare(nuovo, vecchio);
  if (nota) nota.textContent = `È disponibile la v${nuovo.version}.`;
  mostraRiquadro(nuovo, vecchio, pubblicata, lista, byte);
  // Chiesto a mano ("Cerca aggiornamenti" o tocco sulla versione), o app da riparare: si installa subito e si riavvia.
  if (chiesto || vecchio.version === '0') aggiorna(nuovo, vecchio);
}

// App con file salvati ma senza elenco, e nessuna installazione in corso: va riscaricata.
async function daRiparare() {
  if (!cacheOk() || !navigator.serviceWorker?.controller) return false;
  const reg = await navigator.serviceWorker.getRegistration().catch(() => null);
  if (reg?.installing || reg?.waiting) return false; // il service worker sta ancora scaricando: ci pensa lui
  return (await (await caches.open(FILE)).keys()).length > 0;
}

// Pagina, codice e stili salvati: l'impronta corrisponde a quella dell'elenco? Pochi file, si fa in un attimo.
let codiceVerificato = false;
async function codiceGuasto(elenco) {
  if (codiceVerificato || !cacheOk() || !crypto.subtle) return [];
  codiceVerificato = true;
  const cache = await caches.open(FILE), guasti = [];
  for (const [p, [h]] of Object.entries(elenco.file)) {
    if (!/^(index\.html|sw\.js|manifest\.json|js\/.*|css\/.*)$/.test(p)) continue;
    const m = await cache.match(chiave(p));
    if (m && await impronta(await m.arrayBuffer()) !== h) guasti.push(p);
  }
  return guasti;
}

// Ritratti e oggetti salvati: fino alla 1.2.12 il service worker li prendeva dalla rete senza controllarli,
// e subito dopo una pubblicazione il sito poteva dare ancora la copia vecchia (es. i tappeti nitidi della
// 1.2.12 rimasti sgranati). Si controllano una volta per versione, in sottofondo.
async function immaginiGuaste(elenco) {
  const chiaveLS = 'atelier.immaginiVerificate';
  if (!cacheOk() || !crypto.subtle || localStorage.getItem(chiaveLS) === elenco.version) return [];
  const cache = await caches.open(FILE), guasti = [];
  for (const r of await cache.keys()) {
    const p = rel(r.url), h = elenco.file[p]?.[0];
    if (!h || !PIGRI.test(p)) continue;
    const m = await cache.match(r);
    if (m && await impronta(await m.arrayBuffer()) !== h) guasti.push(p);
  }
  localStorage.setItem(chiaveLS, elenco.version);
  return guasti;
}

function mostraRiquadro(nuovo, vecchio, pubblicata, lista, byte) {
  const box = $('aggiornamento');
  $('agg-titolo').textContent = `Aggiornamento disponibile: v${nuovo.version}`;
  $('agg-novita').textContent = pubblicata.novita || '';
  $('agg-novita').hidden = !pubblicata.novita;
  $('agg-testo').textContent = lista.length
    ? `Da scaricare: ${lista.length} file, ${peso(byte)} (non tutta l’app).`
    : 'Niente da scaricare: basta riavviare.';
  $('agg-si').disabled = false; $('agg-no').disabled = false;
  $('agg-si').onclick = () => aggiorna(nuovo, vecchio);
  $('agg-no').onclick = () => { box.hidden = true; };
  box.hidden = false;
  document.querySelectorAll('[data-versione]').forEach(n => n.classList.add('nuova'));
}

// ---------- Installazione ----------
const installataComeApp = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
function aggiornaInstalla() {
  const b = $('m-installa'), n = $('m-installa-nota'); if (!b || !n) return;
  if (installataComeApp()) { b.hidden = true; n.textContent = 'Stai usando l’app installata.'; return; }
  b.hidden = !invitoInstalla;
  n.textContent = invitoInstalla ? 'Si apre a tutto schermo e funziona anche senza rete.'
    : /iphone|ipad|ipod/i.test(navigator.userAgent) ? 'Su iPhone e iPad: tocca Condividi e poi “Aggiungi alla schermata Home”.'
    : 'Dal menu del browser scegli “Installa app” (o “Aggiungi a schermata Home”).';
}
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); invitoInstalla = e; aggiornaInstalla(); });
window.addEventListener('appinstalled', () => { invitoInstalla = null; aggiornaInstalla(); });

export async function avviaAggiornamenti() {
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost'))
    navigator.serviceWorker.register('sw.js').catch(() => {});
  mostraVersione(await versioneInUso());
  const mi = $('m-installa'); if (mi) mi.onclick = async () => { if (!invitoInstalla) return; invitoInstalla.prompt(); await invitoInstalla.userChoice.catch(() => {}); invitoInstalla = null; aggiornaInstalla(); };
  // Via d'uscita se l'app installata resta indietro: butta le copie dei file (non le scene) e riscarica tutto.
  const mr = $('m-riscarica'); if (mr) mr.onclick = async () => {
    if (!mr.dataset.conferma) { mr.dataset.conferma = '1'; mr.textContent = 'Tocca ancora per confermare'; return; }
    mr.disabled = true; mr.textContent = 'Riscarico…';
    try {
      for (const r of await navigator.serviceWorker?.getRegistrations?.() ?? []) await r.unregister();
      if (cacheOk()) for (const n of await caches.keys()) await caches.delete(n);
    } catch (e) { /* si ricarica comunque */ }
    location.replace(location.pathname + '?nuova=' + Date.now());
  };
  const mc = $('m-controlla'); if (mc) mc.onclick = () => controllaAggiornamenti(true);
  document.querySelectorAll('[data-versione]').forEach(n => { if (n.tagName === 'BUTTON') n.onclick = () => controllaAggiornamenti(true); });
  aggiornaInstalla();
  setTimeout(() => controllaAggiornamenti(), 3000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - ultimoControllo > OGNI) controllaAggiornamenti(); });
  // Se un service worker nuovo ha appena finito l'installazione, mostra la versione giusta.
  navigator.serviceWorker?.addEventListener('controllerchange', async () => mostraVersione(await versioneInUso()));
}
