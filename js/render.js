// Atelier · disegno della Scena su canvas.
import { OGGETTI, terreno, registraTerreno, registraMateriale } from '../ponte/scena.js';
import { disegnaLuciENebbia, pedinaDaDisegnare, segnoNascosta, fotogrammaLuce, disegnaBagliori, vistaLuce } from './luce.js';
import { disegnaPianoVicino, pianoSotto } from './piani.js';
import { luceDi } from './fonti-luce.js';
import { disegnaOmbra } from './ombre.js';
import { disegnaPassaggi } from './campagne.js';
let scOmbre = null; // scena del fotogramma, per le ombre degli oggetti

export const CELLA = 64; // pixel per casella nel mondo

export function rng(seme) {
  let a = (seme * 2654435761) >>> 0 || 1;
  return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// Niente texture disegnate a codice: ogni terreno usa la sua illustrazione (img/terreni).
// Se un'immagine manca si vede solo un fondo neutro, finché non la si aggiunge.
const texture = {};
const FONDO = '#3a342e';
// Immagini disegnate (img/risorse.json): se ci sono, sostituiscono i disegni procedurali.
// I terreni e i materiali di base si caricano all'avvio; tutto il resto (oggetti, creature e i terreni e materiali
// delle tavole nuove, centinaia di file) solo quando serve: la prima volta che il disegno lo chiede,
// poi resta in memoria e nella cache dell'app. strati = livelli da ridisegnare quando arriva.
const pigri = (elenco, alias = {}, pronti = {}, strati = []) => {
  const inCorso = new Set();
  return new Proxy(pronti, {
    get(t, k) {
      if (typeof k !== 'string') return undefined;
      if (k in pronti) return pronti[k];
      const v = elenco[k] ? k : alias[k] && elenco[alias[k]] ? alias[k] : null;
      if (!v) return undefined;
      if (v !== k) return this.get(t, v);
      if (!inCorso.has(k)) {
        inCorso.add(k);
        Promise.all([].concat(elenco[k]).map(caricaImg)).then(l => {
          l = l.filter(Boolean); if (!l.length) return;
          pronti[k] = Array.isArray(elenco[k]) ? l : l[0]; quandoArriva(strati);
        });
      }
      return undefined;
    },
    has: (t, k) => k in elenco || k in alias,
  });
};
let timerArrivo = 0;
// Quando arriva un'immagine ritardata: ridisegna (una volta sola per gruppo di arrivi).
let ridisegnaDopo = () => {};
const daRifare = new Set();
export const quandoArrivano = f => { ridisegnaDopo = f; };
function quandoArriva(strati = []) {
  strati.forEach(x => daRifare.add(x)); clearTimeout(timerArrivo);
  timerArrivo = setTimeout(() => { const l = [...daRifare]; daRifare.clear(); ridisegnaDopo(l); }, 60);
}
export const immagini = { terreni: {}, trame: {}, oggetti: {}, materiali: {}, muretti: {}, staccionate: {}, siepi: {}, paletti: {}, ringhiere: {}, pilastrini: {}, pareti: {}, creature: {} };
// Oggetti del catalogo che usano il disegno di un altro
const ALIAS_OGGETTI = { scala: 'scala-legno' };
const caricaImg = src => new Promise(ok => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });
export async function caricaRisorse(base = 'img/') {
  let elenco; try { elenco = await (await fetch(base + 'risorse.json', { cache: 'no-cache' })).json(); } catch (e) { return false; }
  const conBase = o => Object.fromEntries(Object.entries(o || {}).map(([k, f]) => [k, Array.isArray(f) ? f.map(x => base + x) : base + f]));
  // oggetti: sempre come elenco di varianti
  const ogg = conBase(elenco.oggetti); for (const k in ogg) ogg[k] = [].concat(ogg[k]);
  immagini.oggetti = pigri(ogg, ALIAS_OGGETTI);
  immagini.creature = pigri(conBase(elenco.creature));
  registraNuovi(elenco);
  // di base (senza "info") subito; i nuovi quando servono
  const subito = async (gruppo, nuovi) => {
    const pronti = {};
    await Promise.all(Object.entries(elenco[gruppo] || {}).filter(([k]) => !nuovi[k]).map(async ([k, f]) => { const i = await caricaImg(base + f); if (i) pronti[k] = i; }));
    return pronti;
  };
  immagini.trame = pigri(conBase(elenco.terreni), {}, await subito('terreni', infoNuovi.terreni), ['terreno', 'pittura', 'tracciati']);
  immagini.materiali = pigri(conBase(elenco.materiali), {}, await subito('materiali', infoNuovi.materiali), ['muri', 'tracciati']);
  // strisce dipinte dei muretti (tavole W): se ci sono, prendono il posto della cima del muro
  for (const gruppo of ['muretti', 'staccionate', 'siepi', 'paletti', 'ringhiere', 'pilastrini', 'pareti'])
    await Promise.all(Object.entries(elenco[gruppo] || {}).map(async ([k, f]) => { const i = await caricaImg(base + f); if (i) immagini[gruppo][k] = i; }));
  for (const k in texture) delete texture[k];
  return true;
}
// Terreni, materiali e oggetti arrivati con le tavole nuove (R, B, D...): risorse.json porta anche le loro
// informazioni ("info"), scritte da strumenti/importa_tavole.py. Compaiono nei menu da soli, nessun elenco da toccare.
export const bello = k => k.replace(/-/g, ' ').replace(/^./, c => c.toUpperCase());
export let infoNuovi = { terreni: {}, materiali: {}, oggetti: {} };
function registraNuovi(elenco) {
  infoNuovi = { terreni: {}, materiali: {}, oggetti: {}, ...(elenco.info || {}) };
  for (const [k, t] of Object.entries(infoNuovi.terreni)) if (elenco.terreni?.[k] && t.id) registraTerreno({ chiave: k, nome: t.nome || bello(k), ...t });
  for (const [k, m] of Object.entries(infoNuovi.materiali)) if (elenco.materiali?.[k]) registraMateriale({ id: k, nome: m.nome || bello(k), colore: m.colore || '#8d857b', famiglia: m.famiglia });
  for (const [k, o] of Object.entries(infoNuovi.oggetti)) if (elenco.oggetti?.[k] && !o.apertura) registraOggetto({ tipo: k, nome: o.nome || bello(k), dim: o.dim || 1, gruppo: o.famiglia || 'decori' });
}
const CELLE_TEXTURE = 4; // un'immagine di terreno copre 4×4 caselle
// Nitidezza dei livelli preparati in anticipo (suolo, pittura, tracciati, muri): pixel della tela per pixel del mondo.
// Le illustrazioni dei terreni sono 512 px per 4 caselle = 128 px a casella, il doppio di CELLA: con 2 si tiene
// tutto il dettaglio dipinto. Sulle mappe molto grandi si scende un po', per non riempire la memoria del telefono.
const PIXEL_MAX = 10e6; // pixel per livello
export function nitidezza(sc) {
  const a = sc.griglia.w * sc.griglia.h * CELLA * CELLA;
  return Math.max(1, Math.min(2, Math.floor(Math.sqrt(PIXEL_MAX / a) * 4) / 4));
}
export function motivoTerreno(ctx, id) {
  if (texture[id]) return texture[id];
  const img = immagini.trame[terreno(id)?.chiave];
  if (!img) return FONDO; // non in cache: l'immagine può arrivare dopo
  return texture[id] = motivoTrama(ctx, img);
}
// Motivo ripetuto di un'illustrazione: 1 immagine = 4×4 caselle. m = trasformazione in più (spostamento, rotazione).
export function motivoTrama(ctx, img, m = new DOMMatrix()) {
  const p = ctx.createPattern(img, 'repeat'), k = CELLA * CELLE_TEXTURE / img.width;
  p.setTransform(m.scale(k, k));
  return p;
}
// Miniatura di un terreno per i bottoni
export const miniaturaTerreno = chiave => `img/terreni/${chiave}.webp`;

// ---------- Terreno: maschere sfumate ----------
// Ogni strato k copre le caselle con terreno >= k: gli strati bassi stanno sotto quelli alti.
// I terreni naturali hanno bordi morbidi e irregolari (sfocatura + rumore + soglia),
// il pavimento resta a caselle nette.
const P = 16, PAD = 2; // pixel per casella nella maschera, caselle di margine
const netto = id => !!terreno(id)?.netto;
const rango = id => terreno(id)?.ordine ?? 0;
function rumore(x, y, seme) {
  const h = (i, j) => { let n = Math.imul(i * 374761393 + j * 668265263 + seme * 1442695041, 1274126177); n ^= n >>> 13; return ((Math.imul(n, 1274126177) >>> 0) / 4294967296); };
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  const a = h(xi, yi), b = h(xi + 1, yi), c = h(xi, yi + 1), d = h(xi + 1, yi + 1);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}
// Il rumore dei bordi è lo stesso per tutti i terreni: si calcola una volta per misura di mappa, non a ogni pennellata.
let rumoreFatto = { W: 0, H: 0, v: null };
function rumoreBordi(W, H) {
  if (rumoreFatto.W === W && rumoreFatto.H === H) return rumoreFatto.v;
  const v = new Float32Array(W * H);
  for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) v[i] = (rumore(x / 9, y / 9, 1) - .5) * 120 + (rumore(x / 3, y / 3, 2) - .5) * 30;
  rumoreFatto = { W, H, v };
  return v;
}
// fx, fy, fw, fh = finestra di caselle da preparare (di solito tutta la mappa; mentre si dipinge solo la zona toccata).
function maschera(sc, k, fx, fy, fw, fh) {
  const { w, h } = sc.griglia, W = (fw + 2 * PAD) * P, H = (fh + 2 * PAD) * P;
  const m = document.createElement('canvas'); m.width = W; m.height = H;
  const g = m.getContext('2d'); g.fillStyle = '#fff';
  for (let j = -PAD; j < fh + PAD; j++) for (let i = -PAD; i < fw + PAD; i++) {
    const x = Math.max(0, Math.min(w - 1, fx + i)), y = Math.max(0, Math.min(h - 1, fy + j));
    const t = sc.terreno[y * w + x];
    if (netto(k) ? t === k : rango(t) >= rango(k)) g.fillRect((i + PAD) * P, (j + PAD) * P, P, P);
  }
  const piena = document.createElement('canvas'); piena.width = fw * P; piena.height = fh * P;
  const bordo = document.createElement('canvas'); bordo.width = fw * P; bordo.height = fh * P;
  if (netto(k)) {
    piena.getContext('2d').drawImage(m, -PAD * P, -PAD * P);
    const gb = bordo.getContext('2d'); gb.drawImage(piena, 0, 0); gb.globalCompositeOperation = 'destination-out'; gb.drawImage(piena, 2, 2); gb.drawImage(piena, -2, -2); gb.drawImage(piena, 2, -2); gb.drawImage(piena, -2, 2);
    return { piena, bordo: sfuma(bordo, piena) };
  }
  const s = document.createElement('canvas'); s.width = W; s.height = H;
  const gs = s.getContext('2d', { willReadFrequently: true }); gs.filter = `blur(${P * .42}px)`; gs.drawImage(m, 0, 0);
  const img = gs.getImageData(PAD * P, PAD * P, fw * P, fh * P), d = img.data, ru = rumoreBordi(w * P, h * P), WR = w * P;
  const ip = new ImageData(fw * P, fh * P), ib = new ImageData(fw * P, fh * P);
  for (let y = 0, q = 0; y < fh * P; y++) {
    const r0 = (y + fy * P) * WR + fx * P; // il rumore segue la posizione vera sulla mappa
    for (let x = 0; x < fw * P; x++, q += 4) {
      const a = d[q + 3] + ru[r0 + x];
      if (a > 128) { ip.data[q] = ip.data[q + 1] = ip.data[q + 2] = ip.data[q + 3] = 255; if (a < 175) ib.data[q + 3] = 255; }
    }
  }
  piena.getContext('2d').putImageData(ip, 0, 0); bordo.getContext('2d').putImageData(ib, 0, 0);
  return { piena, bordo: sfuma(bordo, piena) };
}
// sfoca il bordo verso l'interno, così resta un'ombra morbida e non un contorno
function sfuma(bordo, piena) {
  const c = document.createElement('canvas'); c.width = bordo.width; c.height = bordo.height;
  const g = c.getContext('2d'); g.filter = `blur(${P * .12}px)`; g.drawImage(bordo, 0, 0); g.filter = 'none';
  g.globalCompositeOperation = 'destination-in'; g.drawImage(piena, 0, 0);
  return c;
}
// Una sola tela d'appoggio riusata per tutti gli strati (prima se ne creava una grande come la mappa a ogni strato).
let appoggio = null;
// ox, oy = dove sta la finestra nel mondo: la trama resta agganciata alla mappa, non alla finestra.
// n = nitidezza della tela di destinazione (la trama si ingrandisce con lei).
function riempi(dest, maschera, riempimento, ox, oy, n, dx = 0, dy = 0) {
  const W = dest.canvas.width, H = dest.canvas.height;
  if (!appoggio) appoggio = document.createElement('canvas');
  if (appoggio.width !== W || appoggio.height !== H) { appoggio.width = W; appoggio.height = H; }
  const g = appoggio.getContext('2d');
  g.setTransform(n, 0, 0, n, -ox * n, -oy * n); g.globalCompositeOperation = 'copy'; g.fillStyle = riempimento; g.fillRect(ox, oy, W / n, H / n);
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'destination-in'; g.imageSmoothingEnabled = true; g.drawImage(maschera, 0, 0, W, H);
  dest.drawImage(appoggio, dx * n, dy * n);
}
// Disegna il suolo di una finestra di caselle su una tela tutta sua.
function disegnaFinestra(sc, fx, fy, fw, fh, n) {
  const { w, h } = sc.griglia, ox = fx * CELLA, oy = fy * CELLA;
  const c = document.createElement('canvas'); c.width = fw * CELLA * n; c.height = fh * CELLA * n;
  const g = c.getContext('2d');
  // ai piani alti il "Vuoto" resta trasparente: sotto si vede il piano più in basso (js/sbalzi.js)
  if (!pianoSotto(sc)) { g.fillStyle = '#15121b'; g.fillRect(0, 0, c.width, c.height); }
  // solo i terreni presenti (nella finestra e nel suo margine): uno strato assente avrebbe la stessa maschera del
  // primo presente sopra di lui, che lo coprirebbe del tutto (con centinaia di terreni, disegnarli tutti sarebbe lentissimo)
  const ci = new Set();
  for (let y = Math.max(0, fy - PAD); y < Math.min(h, fy + fh + PAD); y++) for (let x = Math.max(0, fx - PAD); x < Math.min(w, fx + fw + PAD); x++) ci.add(sc.terreno[y * w + x]);
  const presenti = [...ci].filter(k => k && terreno(k)).sort((a, b) => rango(a) - rango(b));
  for (const k of presenti) {
    const { piena, bordo } = maschera(sc, k, fx, fy, fw, fh), acqua = terreno(k)?.chiave?.startsWith('acqua');
    if (terreno(k)?.blocca) riempi(g, piena, 'rgba(0,0,0,.5)', ox, oy, n, 5, 7); // la roccia getta ombra
    riempi(g, piena, motivoTerreno(g, k), ox, oy, n);
    // bordo appena accennato, sfumato: un velo d'ombra (o di riflesso sull'acqua), non una linea
    riempi(g, bordo, acqua ? 'rgba(220,240,245,.22)' : 'rgba(20,14,8,.28)', ox, oy, n);
  }
  return c;
}
// prec = il suolo già disegnato. Se sono cambiate solo alcune caselle (si sta dipingendo col Suolo) si ridisegna
// solo quella zona, con un margine per i bordi sfumati; altrimenti tutto.
export function disegnaTerreno(sc, prec) {
  const { w, h } = sc.griglia, ter = sc.terreno, n = nitidezza(sc);
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  if (prec?.ter && prec.w === w && prec.h === h && prec.n === n) {
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) if (prec.ter[i] !== ter[i]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  }
  // nessuna differenza = è arrivata un'immagine o è cambiato altro: si rifà tutto
  const parziale = x1 >= 0 && (x1 - x0 + 1) * (y1 - y0 + 1) < w * h * .4;
  let c;
  if (parziale) {
    c = prec.tela;
    // zona toccata dai bordi sfumati (2 caselle), e intorno una casella in più che si calcola ma non si copia
    const ax = Math.max(0, x0 - 2), ay = Math.max(0, y0 - 2), bx = Math.min(w, x1 + 3), by = Math.min(h, y1 + 3);
    const fx = Math.max(0, ax - 1), fy = Math.max(0, ay - 1), fw = Math.min(w, bx + 1) - fx, fh = Math.min(h, by + 1) - fy;
    const f = disegnaFinestra(sc, fx, fy, fw, fh, n), g = c.getContext('2d'), S = CELLA * n;
    g.clearRect(ax * S, ay * S, (bx - ax) * S, (by - ay) * S); // il vuoto dei piani alti è trasparente
    g.drawImage(f, (ax - fx) * S, (ay - fy) * S, (bx - ax) * S, (by - ay) * S, ax * S, ay * S, (bx - ax) * S, (by - ay) * S);
  } else c = disegnaFinestra(sc, 0, 0, w, h, n);
  return { tela: c, ter: ter.slice(), w, h, n };
}

// ---------- Oggetti ----------
const DIM = Object.fromEntries(OGGETTI.map(o => [o.tipo, o])), INFO = DIM;
// Strati: sopra il suolo (strato 0, fisso) tracciati, muri e oggetti stanno in un unico ordine.
// Ognuno ha uno strato (numero); senza strato proprio vale quello del suo tipo. "Porta avanti / Manda dietro"
// gli dà uno strato tra quello dell'elemento scavalcato e il successivo. A pari strato: tracciati, muri, oggetti.
export const STRATO = { tracciato: 10, sotto: 20, muro: 30, oggetto: 40 };
export function stratoDi(o, tipo) {
  if (typeof o.strato === 'number') return o.strato;
  if (tipo === 'tracciato') return STRATO.tracciato;
  if (tipo === 'muro') return STRATO.muro;
  const sotto = o.piano ? o.piano === 'sotto' : !!INFO[o.tipo]?.sotto; // o.piano: scene della versione 1.1
  return sotto ? STRATO.sotto : STRATO.oggetto;
}
// Oggetti nuovi arrivati dalle tavole disegnate e non ancora nel catalogo.
export function registraOggetto(o) { if (DIM[o.tipo]) return; OGGETTI.push(o); DIM[o.tipo] = o; }
let SO = 1; // scala delle ombre: shadowBlur non segue lo zoom
export const raggioOggetto = o => (DIM[o.tipo]?.dim || 1) * (o.scala || 1) * CELLA / 2;

// Riquadro tratteggiato di Stanze e Muri → Stanza: velo chiaro, bordo scuro sotto il tratteggio d'oro e misura,
// così si vede su qualsiasi terreno (prima era solo una linea d'oro sottile).
function disegnaRiquadro(ctx, r, S, px, metri) {
  const x = r.x * S, y = r.y * S, w = r.w * S, h = r.h * S;
  ctx.save(); ctx.setLineDash([]);
  ctx.fillStyle = 'rgba(255,226,150,.18)'; ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = 'rgba(20,16,14,.85)'; ctx.lineWidth = 7 * px; ctx.strokeRect(x, y, w, h);
  ctx.strokeStyle = '#ffd56a'; ctx.lineWidth = 4 * px; ctx.setLineDash([14 * px, 8 * px]); ctx.strokeRect(x, y, w, h); ctx.setLineDash([]);
  if (r.w >= 1 && r.h >= 1) {
    const n = v => +v.toFixed(1), txt = `${n(r.w)} × ${n(r.h)}` + (metri ? ` · ${n(r.w * metri)} × ${n(r.h * metri)} m` : '');
    ctx.font = `700 ${15 * px}px "Alegreya Sans", sans-serif`; const tw = ctx.measureText(txt).width + 14 * px;
    ctx.fillStyle = 'rgba(20,16,14,.88)'; ctx.beginPath(); ctx.roundRect(x + w / 2 - tw / 2, y + h / 2 - 13 * px, tw, 26 * px, 7 * px); ctx.fill();
    ctx.fillStyle = '#ffd56a'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(txt, x + w / 2, y + h / 2);
  }
  ctx.restore();
}
// Sagoma della forma che si sta trascinando (Strutture → Forme): stesso stile del riquadro, con la misura al centro.
function disegnaSagoma(ctx, f, S, px) {
  const pts = f.punti; ctx.save(); ctx.setLineDash([]);
  // f.aperta: una linea (arco, pezzo da tagliare), senza riempimento; f.taglio: in rosso
  ctx.beginPath(); pts.forEach((v, i) => i ? ctx.lineTo(v.x * S, v.y * S) : ctx.moveTo(v.x * S, v.y * S));
  if (!f.aperta) { ctx.closePath(); ctx.fillStyle = 'rgba(255,226,150,.18)'; ctx.fill(); }
  ctx.strokeStyle = 'rgba(20,16,14,.85)'; ctx.lineWidth = 7 * px; ctx.stroke();
  ctx.strokeStyle = f.taglio ? '#ff6a5a' : '#ffd56a'; ctx.lineWidth = 4 * px; ctx.setLineDash([14 * px, 8 * px]); ctx.stroke(); ctx.setLineDash([]);
  if (f.testo) {
    const cx = pts.reduce((s, v) => s + v.x, 0) / pts.length * S, cy = pts.reduce((s, v) => s + v.y, 0) / pts.length * S;
    ctx.font = `700 ${15 * px}px "Alegreya Sans", sans-serif`; const tw = ctx.measureText(f.testo).width + 14 * px;
    ctx.fillStyle = 'rgba(20,16,14,.88)'; ctx.beginPath(); ctx.roundRect(cx - tw / 2, cy - 13 * px, tw, 26 * px, 7 * px); ctx.fill();
    ctx.fillStyle = '#ffd56a'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(f.testo, cx, cy);
  }
  ctx.restore();
}
function disegnaOggetto(g, o) {
  const r = raggioOggetto(o);
  const disegni = immagini.oggetti[o.tipo];
  if (disegni) {
    const img = disegni[(o.var || 0) % disegni.length], rot = (o.rot || 0) * Math.PI / 180;
    // Ombra che segue le luci (js/ombre.js): di contatto alla base e proiettata lontano dalle fonti vicine.
    // Spenta di base: si accende oggetto per oggetto (o.ombra === true) da Seleziona, o per i nuovi da Oggetti.
    if (o.ombra === true && scOmbre && !vistaLuce.spente) disegnaOmbra(g, scOmbre, o, img, r, CELLA);
    g.save(); g.translate(o.x * CELLA, o.y * CELLA); g.rotate(rot); if (o.specchio) g.scale(-1, 1); g.drawImage(img, -r, -r, 2 * r, 2 * r); g.restore();
    return;
  }
  // punto luce: un piccolo sole del suo colore, solo per il master (sullo Schermo e nell'anteprima giocatori non c'è)
  if (o.tipo === 'punto-luce') {
    if (document.body.classList.contains('schermo') || vistaLuce.modo === 'giocatori') return;
    const c = luceDi(o, true)?.colore || '#ffe2a8';
    g.save(); g.translate(o.x * CELLA, o.y * CELLA); g.globalAlpha = o.spenta ? .45 : 1;
    g.fillStyle = 'rgba(30,22,12,.75)'; g.beginPath(); g.arc(0, 0, r * .62, 0, 7); g.fill();
    g.strokeStyle = c; g.lineWidth = r * .12; g.lineCap = 'round'; g.beginPath();
    for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; g.moveTo(Math.cos(a) * r * .34, Math.sin(a) * r * .34); g.lineTo(Math.cos(a) * r * .54, Math.sin(a) * r * .54); }
    g.stroke(); g.fillStyle = c; g.beginPath(); g.arc(0, 0, r * .22, 0, 7); g.fill(); g.restore();
    return;
  }
  // senza illustrazione: solo un segnaposto tratteggiato, per poterlo vedere e spostare
  g.save(); g.translate(o.x * CELLA, o.y * CELLA); g.setLineDash([4, 4]); g.strokeStyle = 'rgba(240,230,210,.45)'; g.lineWidth = 1.5;
  g.beginPath(); g.arc(0, 0, r * .8, 0, 7); g.stroke(); g.restore();
}

// ---------- Scena completa ----------
const visibile = (sc, l) => sc.livelli?.[l]?.visibile !== false;

// Ombra della mappa sul tavolo: sfocata una volta (a un quarto della risoluzione, tanto è morbida) e riusata.
let ombraFatta = { k: '', c: null, m: 0 };
function ombraMappa(w, h) {
  const k = w + 'x' + h; if (ombraFatta.k === k) return ombraFatta;
  const q = 4, M = 80, c = document.createElement('canvas'); c.width = (w * CELLA + 2 * M) / q; c.height = (h * CELLA + 2 * M) / q;
  const g = c.getContext('2d'); g.shadowColor = 'rgba(0,0,0,.7)'; g.shadowBlur = 40 / q; g.shadowOffsetY = 12 / q; g.fillStyle = '#000';
  g.fillRect(M / q, M / q, w * CELLA / q, h * CELLA / q);
  return ombraFatta = { k, c, m: M };
}
// Muri con la loro ombra morbida sul pavimento, preparati una volta quando cambiano (non a ogni fotogramma).
function muriConOmbra(muri) {
  if (muri.conOmbra) return muri.conOmbra;
  const t = muri.tela, c = document.createElement('canvas'); c.width = t.width; c.height = t.height;
  const n = muri.nit || 1, g = c.getContext('2d'); g.shadowColor = 'rgba(0,0,0,.65)'; g.shadowBlur = 18 * n; g.shadowOffsetX = 3 * n; g.shadowOffsetY = 4 * n;
  g.drawImage(t, 0, 0);
  muri.conOmbra = c; muri.tela = null; // la tela senza ombra non serve più
  return c;
}

// Disegna la scena. cache = { terreno, pittura, tracciati, muri } già pronti.
export function disegna(ctx, sc, vista, cache, stato) {
  const { w, h } = sc.griglia, S = CELLA, dpr = vista.dpr;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height); // sotto c'è il "tavolo" del CSS
  ctx.setTransform(vista.z * dpr, 0, 0, vista.z * dpr, vista.ox * dpr, vista.oy * dpr);
  SO = vista.z * dpr;
  // Luci vive (stato.soloLuci): cambia solo il bagliore, quindi suolo, muri, oggetti e ombre si riprendono
  // dall'ultimo fotogramma intero (cache.base) invece di ridisegnarli: sul telefono è la parte più pesante.
  const ogg = visibile(sc, 'oggetti'), cv = ctx.canvas, base = cache.base;
  if (stato.soloLuci && base && base.width === cv.width && base.height === cv.height) {
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(base, 0, 0);
    ctx.setTransform(vista.z * dpr, 0, 0, vista.z * dpr, vista.ox * dpr, vista.oy * dpr);
    fotogrammaLuce(true); scOmbre = sc;
  } else {
    const om = ombraMappa(w, h); ctx.drawImage(om.c, -om.m, -om.m, w * S + 2 * om.m, h * S + 2 * om.m);
    // piano sotto visto dall'alto, dove questo piano non ha pavimento (balconi, ballatoi, pozzi), con l'ombra dei bordi
    if (cache.sotto) {
      ctx.drawImage(cache.sotto, 0, 0, w * S, h * S);
      if (cache.bordo) { const m = cache.bordo.m * S; ctx.drawImage(cache.bordo.c, -m, -m, w * S + 2 * m, h * S + 2 * m); }
    }
    if (visibile(sc, 'suolo')) ctx.drawImage(cache.terreno.tela, 0, 0, w * S, h * S); else { ctx.fillStyle = '#15121b'; ctx.fillRect(0, 0, w * S, h * S); }
    // grotte: la roccia dai bordi naturali sopra le caselle a gradini (js/grotte.js)
    if (cache.roccia && visibile(sc, 'suolo')) ctx.drawImage(cache.roccia, 0, 0, w * S, h * S);
    if (visibile(sc, 'pittura') && cache.pittura) ctx.drawImage(cache.pittura, 0, 0, w * S, h * S);
    // ombra di balconi e sbalzi del piano sopra
    if (cache.ombraSopra) { const m = cache.ombraSopra.m * S; ctx.drawImage(cache.ombraSopra.c, -m, -m, w * S + 2 * m, h * S + 2 * m); }

    // Griglia
    // intensità scelta dal master: 0 spenta, 1 leggera, 2 normale, 3 forte (righe nere e spesse)
    const forza = GRIGLIA[typeof stato.griglia === 'number' ? stato.griglia : 2];
    if (forza) {
      // doppia linea (chiara sotto, scura sopra): si vede sia sui terreni chiari sia su quelli scuri
      ctx.beginPath();
      for (let x = 0; x <= w; x++) { ctx.moveTo(x * S, 0); ctx.lineTo(x * S, h * S); }
      for (let y = 0; y <= h; y++) { ctx.moveTo(0, y * S); ctx.lineTo(w * S, y * S); }
      ctx.strokeStyle = `rgba(255,246,222,${forza.chiaro})`; ctx.lineWidth = (forza.spessore + 1.6) / vista.z; ctx.stroke();
      ctx.strokeStyle = `rgba(8,5,3,${forza.scuro})`; ctx.lineWidth = forza.spessore / vista.z; ctx.stroke();
    }

    // Caselle bloccate (solo per il master)
    if (visibile(sc, 'suolo') && !stato.schermo) {
      ctx.strokeStyle = 'rgba(212,96,79,.8)'; ctx.lineWidth = 3;
      for (const k of sc.ostacoli) { const [x, y] = k.split(',').map(Number); ctx.fillStyle = 'rgba(156,51,40,.25)'; ctx.fillRect(x * S, y * S, S, S); ctx.beginPath(); ctx.moveTo(x * S + 10, y * S + 10); ctx.lineTo(x * S + S - 10, y * S + S - 10); ctx.moveTo(x * S + S - 10, y * S + 10); ctx.lineTo(x * S + 10, y * S + S - 10); ctx.stroke(); }
    }

    // Tracciati, muri (con ombra morbida sul pavimento) e oggetti, strato per strato.
    // cache.tracciati e cache.muri: una tela per ogni strato usato (di solito una sola).
    const vT = visibile(sc, 'tracciati'), vM = visibile(sc, 'strutture');
    const perStrato = new Map(), aggiungi = s => { if (!perStrato.has(s)) perStrato.set(s, []); return perStrato.get(s); };
    aggiungi(STRATO.tracciato);
    for (const t of cache.tracciati || []) aggiungi(t.s);
    for (const m of cache.muri || []) aggiungi(m.s);
    if (ogg) for (const o of sc.oggetti) aggiungi(stratoDi(o, 'oggetto')).push(o);
    // da qui calcolo di luci e viste una volta sola per fotogramma (servono alle ombre, ai bagliori, al velo)
    fotogrammaLuce(true); scOmbre = sc;
    for (const s of [...perStrato.keys()].sort((a, b) => a - b)) {
      if (vT) for (const t of cache.tracciati || []) if (t.s === s) ctx.drawImage(t.tela, 0, 0, w * S, h * S);
      if (s === STRATO.tracciato && stato.tracciatoInCorso) stato.tracciatoInCorso(ctx);
      if (vM) for (const m of cache.muri || []) if (m.s === s) { const mg = m.margine * S; ctx.drawImage(muriConOmbra(m), -mg, -mg, w * S + 2 * mg, h * S + 2 * mg); }
      for (const o of perStrato.get(s)) disegnaOggetto(ctx, o);
    }
    // copia del fondo per i fotogrammi delle luci vive (solo in gioco e sullo Schermo)
    if (stato.tempoLuci != null) {
      const c = cache.base && cache.base.width === cv.width && cache.base.height === cv.height ? cache.base : Object.assign(document.createElement('canvas'), { width: cv.width, height: cv.height });
      const gb = c.getContext('2d'); gb.clearRect(0, 0, c.width, c.height); gb.drawImage(cv, 0, 0); cache.base = c;
    } else cache.base = null;
  }

  // Bagliore colorato delle fonti di luce (js/luce.js): fermato dai muri, mosso solo in gioco (stato.tempoLuci)
  if (ogg && !vistaLuce.spente) disegnaBagliori(ctx, sc, S, stato.tempoLuci ?? null);

  // Luci, linea di vista e nebbia (js/luce.js), poi i muri del piano vicino (js/piani.js)
  // In questo fotogramma il calcolo di luci e viste si controlla una volta sola, non per ogni pedina.
  disegnaLuciENebbia(ctx, sc, vista, S);
  disegnaPianoVicino(ctx, sc, vista, S);

  // Pedine: ritratto dall'alto (o iniziali su pergamena), anello blu giocatori / rosso creature, taglia in caselle
  // una pedina nascosta ai giocatori, nella vista del master, si vede in trasparenza
  // le pedine piccine (la mosca) seguono la loro pedina e si disegnano sopra, senza riquadro né nome
  allineaSeguaci(sc);
  if (visibile(sc, 'pedine')) for (const mini of [false, true]) for (const p of sc.pedine) if (!!p.mini === mini && p.x != null && !pedinaFiltrata(p, stato) && pedinaDaDisegnare(sc, p)) { ctx.save(); if (p.nascosta) ctx.globalAlpha = .45; (mini ? disegnaMini : disegnaPedina)(ctx, p, S, !!stato?.schermo); ctx.restore(); }

  if (visibile(sc, 'pedine')) for (const p of sc.pedine) if (!pedinaFiltrata(p, stato)) segnoNascosta(ctx, sc, p, S, vista);
  fotogrammaLuce(false);

  // Passaggi verso altre mappe (js/campagne.js): solo nell'officina, mai sullo Schermo
  if (!stato.schermo) disegnaPassaggi(ctx, sc, S, 1 / vista.z);
  // Guide dello strumento (selezioni, maniglie, anteprime CAD)
  if (stato.ruota && stato.ruota.x != null) { ctx.setLineDash([]); disegnaQuadrante(ctx, stato.ruota, S, 1 / vista.z); }
  const oro = '#e0b45a', px = 1 / vista.z;
  if (stato.sel) {
    ctx.strokeStyle = oro; ctx.lineWidth = 3 * px; ctx.setLineDash([8 * px, 6 * px]);
    const s = stato.sel;
    if (s.tipo === 'oggetto') {
      const r = raggioOggetto(s.o) + 6 * px; ctx.beginPath(); ctx.arc(s.o.x * S, s.o.y * S, r, 0, 7); ctx.stroke(); ctx.setLineDash([]);
      // maniglie: scala a destra, rotazione in alto
      const m = maniglie(s.o, vista);
      ctx.fillStyle = oro; ctx.strokeStyle = '#2a2320'; ctx.lineWidth = 2 * px;
      ctx.beginPath(); ctx.rect(m.scala.x * S - 9 * px, m.scala.y * S - 9 * px, 18 * px, 18 * px); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(m.ruota.x * S, m.ruota.y * S, 9 * px, 0, 7); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(s.o.x * S, s.o.y * S - r); ctx.lineTo(m.ruota.x * S, m.ruota.y * S + 9 * px); ctx.strokeStyle = oro; ctx.stroke();
    }
    if (s.tipo === 'pedina' && s.o.x != null && s.o.mini) { const c = posMini(s.o); ctx.beginPath(); ctx.arc(c.x * S, c.y * S, c.r * S + 4 * px, 0, 7); ctx.stroke(); ctx.setLineDash([]); }
    else if (s.tipo === 'pedina' && s.o.x != null) {
      const t = s.o.taglia || 1; ctx.beginPath(); ctx.roundRect(s.o.x * S + 2 * px, s.o.y * S + 2 * px, t * S - 4 * px, t * S - 4 * px, S * .16); ctx.stroke(); ctx.setLineDash([]);
      // maniglia di rotazione: un pallino d'oro nella direzione in cui guarda, da trascinare tutto intorno (360°)
      if (stato.ruota !== s.o) {
        const c = { x: (s.o.x + t / 2) * S, y: (s.o.y + t / 2) * S }, m = manigliaPedina(s.o, vista), a = (s.o.dir || 0) * Math.PI / 180, e = t * S / 2;
        ctx.strokeStyle = oro; ctx.lineWidth = 2 * px; ctx.beginPath(); ctx.moveTo(c.x + Math.sin(a) * e, c.y - Math.cos(a) * e); ctx.lineTo(m.x * S, m.y * S); ctx.stroke();
        ctx.fillStyle = oro; ctx.strokeStyle = '#2a2320'; ctx.beginPath(); ctx.arc(m.x * S, m.y * S, 9 * px, 0, 7); ctx.fill(); ctx.stroke();
      }
    }
    if (s.tipo === 'muro' && s.muro) {
      ctx.setLineDash([]); ctx.strokeStyle = 'rgba(224,180,90,.55)'; ctx.lineWidth = 2 * px;
      ctx.beginPath(); s.muro.punti.forEach((v, i) => i ? ctx.lineTo(v[0] * S, v[1] * S) : ctx.moveTo(v[0] * S, v[1] * S)); if (s.muro.chiuso) ctx.closePath(); ctx.stroke();
      if (s.seg != null) { const n = s.muro.punti.length, a = s.muro.punti[s.seg], b = s.muro.punti[(s.seg + 1) % n]; ctx.strokeStyle = oro; ctx.lineWidth = 5 * px; ctx.beginPath(); ctx.moveTo(a[0] * S, a[1] * S); ctx.lineTo(b[0] * S, b[1] * S); ctx.stroke(); }
      for (const [i, v] of s.muro.punti.entries()) { ctx.fillStyle = i === s.vertice ? oro : '#f1e8d4'; ctx.strokeStyle = '#2a2320'; ctx.lineWidth = 2 * px; ctx.beginPath(); ctx.arc(v[0] * S, v[1] * S, 8 * px, 0, 7); ctx.fill(); ctx.stroke(); }
    }
    if (s.tipo === 'tracciato' && s.o) {
      ctx.setLineDash([]); ctx.strokeStyle = 'rgba(224,180,90,.7)'; ctx.lineWidth = ((s.o.larghezza || 1) * S) + 8 * px; ctx.lineCap = ctx.lineJoin = 'round'; ctx.globalAlpha = .35;
      ctx.beginPath(); s.o.punti.forEach((v, i) => i ? ctx.lineTo(v[0] * S, v[1] * S) : ctx.moveTo(v[0] * S, v[1] * S)); ctx.stroke(); ctx.globalAlpha = 1;
      ctx.strokeStyle = oro; ctx.lineWidth = 3 * px; ctx.setLineDash([8 * px, 6 * px]); ctx.stroke(); ctx.setLineDash([]); ctx.lineCap = 'butt';
      // modifica dei punti (doppio tocco con Seleziona): un pallino per ogni punto, d'oro quello scelto
      if (s.punti && s.seg != null && s.o.punti[s.seg + 1]) { const a = s.o.punti[s.seg], b = s.o.punti[s.seg + 1]; ctx.strokeStyle = oro; ctx.lineWidth = 6 * px; ctx.beginPath(); ctx.moveTo(a[0] * S, a[1] * S); ctx.lineTo(b[0] * S, b[1] * S); ctx.stroke(); }
      if (s.punti) for (const [i, v] of s.o.punti.entries()) { ctx.fillStyle = i === s.vertice ? oro : '#f1e8d4'; ctx.strokeStyle = '#2a2320'; ctx.lineWidth = 2 * px; ctx.beginPath(); ctx.arc(v[0] * S, v[1] * S, 8 * px, 0, 7); ctx.fill(); ctx.stroke(); }
    }
    if (s.tipo === 'apertura' && s.pos) {
      ctx.setLineDash([]); ctx.strokeStyle = oro; ctx.lineWidth = 3 * px;
      ctx.save(); ctx.translate(s.pos.x * S, s.pos.y * S); ctx.rotate(s.pos.ang); const hw = (s.o.larghezza || 1) * S / 2; ctx.strokeRect(-hw - 4 * px, -S * .25, 2 * hw + 8 * px, S * .5); ctx.restore();
    }
    ctx.setLineDash([]);
  }
  if (stato.cad) {
    const c = stato.cad; ctx.strokeStyle = oro; ctx.lineWidth = 3 * px; ctx.setLineDash([10 * px, 6 * px]);
    ctx.beginPath(); c.punti.forEach((v, i) => i ? ctx.lineTo(v.x * S, v.y * S) : ctx.moveTo(v.x * S, v.y * S)); if (c.cursore) ctx.lineTo(c.cursore.x * S, c.cursore.y * S); ctx.stroke(); ctx.setLineDash([]);
    for (const v of c.punti) { ctx.fillStyle = oro; ctx.beginPath(); ctx.arc(v.x * S, v.y * S, 6 * px, 0, 7); ctx.fill(); }
    if (c.cursore && c.punti.length) {
      const u = c.punti[c.punti.length - 1], L = Math.hypot(c.cursore.x - u.x, c.cursore.y - u.y);
      ctx.fillStyle = 'rgba(20,16,14,.85)'; ctx.font = `700 ${14 * px}px "Alegreya Sans", sans-serif`; const txt = `${(L * sc.griglia.metri).toFixed(1)} m`;
      const tw = ctx.measureText(txt).width + 10 * px; ctx.beginPath(); ctx.roundRect(c.cursore.x * S + 10 * px, c.cursore.y * S - 26 * px, tw, 20 * px, 6 * px); ctx.fill();
      ctx.fillStyle = oro; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillText(txt, c.cursore.x * S + 15 * px, c.cursore.y * S - 16 * px);
    }
    if (c.rett) disegnaRiquadro(ctx, c.rett, S, px, sc.griglia.metri);
    if (c.forma?.punti) disegnaSagoma(ctx, c.forma, S, px);
  }
  if (stato.cursore) {
    const c = stato.cursore; ctx.strokeStyle = 'rgba(224,180,90,.9)'; ctx.lineWidth = 2 * px;
    if (c.cella) ctx.strokeRect(c.x * S, c.y * S, c.n * S, c.n * S);
    if (c.cerchio) { ctx.beginPath(); ctx.arc(c.x * S, c.y * S, c.r * S, 0, 7); ctx.stroke(); }
    if (c.vertice) { ctx.fillStyle = oro; ctx.beginPath(); ctx.arc(c.x * S, c.y * S, 6 * px, 0, 7); ctx.fill(); }
  }
}

// Maniglia di rotazione della pedina selezionata (in caselle): fuori dal riquadro, verso p.dir.
export const GRIGLIA = [null, { scuro: .4, chiaro: .14, spessore: 1 }, { scuro: .75, chiaro: .22, spessore: 1.5 }, { scuro: .95, chiaro: .3, spessore: 2.4 }];
export function manigliaPedina(p, vista) {
  const t = p.taglia || 1, R = t / 2 + 28 / vista.z / CELLA, a = (p.dir || 0) * Math.PI / 180;
  return { x: p.x + t / 2 + Math.sin(a) * R, y: p.y + t / 2 - Math.cos(a) * R };
}
// Posizione delle maniglie dell'oggetto selezionato, in caselle.
export function maniglie(o, vista) {
  const r = raggioOggetto(o) / CELLA, gap = 18 / vista.z / CELLA;
  return { scala: { x: o.x + r + gap * .6, y: o.y }, ruota: { x: o.x, y: o.y - r - gap * 1.6 } };
}

// Ritratto da usare: quello scelto, o una creatura disegnata con lo stesso nome.
const ALIAS = { ogre: 'orco', ogro: 'orco', zombie: 'zombi', 'lupo terribile': 'lupo-crudele', 'lupo crudele': 'lupo-crudele' };
export function ritratto(p) {
  if (p.ritratto) return immagini.creature[p.ritratto];
  const n = (p.nome || '').toLowerCase().replace(/\s*\d+$/, '').trim();
  return immagini.creature[ALIAS[n] || n.replace(/\s+/g, '-')];
}
// Categoria della pedina: PG (giocatori), PNG, Creatura. Si sceglie per ogni pedina (FEDERICO 13/12).
// Le pedine appena posate non hanno categoria ('nd', da definire): contorno neutro tratteggiato, come "posate ma non
// ancora collocate"; poi si sceglie la categoria e, a parte, se è alleata o nemica (FEDERICO 14/12: in D&D tutto può
// essere il contrario di tutto, quindi categoria e schieramento non dipendono l'una dall'altro).
// p.tipo resta 'giocatore' per i PG e 'creatura' per gli altri: lo usano luci, nebbia, Schermo e Grimorio.
export const CATEGORIE = [['pg', 'PG', '#3d8bff'], ['png', 'PNG', '#f4f0e6'], ['mostro', 'Creatura', '#e0443a']];
export const NON_DEFINITA = '#b8ad97';
// PNG fatti apposta per la campagna: nelle scene salvate prima della 1.2.18 senza categoria restano PNG.
export const PNG_SPECIALI = ['orvandolo', 'orvandolo-in-alto', 'orvandolo-asceso', 'mosca-di-orvandolo', 'dragopollo'];
export const categoriaDi = p => p.categoria === 'nd' ? 'nd' : CATEGORIE.some(c => c[0] === p.categoria) ? p.categoria : PNG_SPECIALI.includes(p.ritratto) ? 'png' : p.tipo === 'giocatore' ? 'pg' : 'mostro';
export function cambiaCategoria(p, c) { p.categoria = c; p.tipo = c === 'pg' ? 'giocatore' : 'creatura'; delete p.colore; }
// Schieramento: 'alleato', 'nemico' o niente (da decidere). Si vede come un bollino nell'angolo del riquadro.
export const SCHIERAMENTI = [['alleato', 'Alleato', '#3fae5a', 'A'], ['nemico', 'Nemico', '#b0281f', 'N']];
// Filtro dell'officina: quali categorie di pedine si vedono (non vale per lo Schermo dei giocatori).
// Le pedine ancora da definire si vedono sempre.
const CHIAVE_FILTRO = 'atelier.filtroPedine';
export const filtroPedine = (() => { try { return { pg: true, png: true, mostro: true, ...JSON.parse(localStorage.getItem(CHIAVE_FILTRO) || '{}') }; } catch (e) { return { pg: true, png: true, mostro: true }; } })();
export function cambiaFiltroPedine(c, si) { filtroPedine[c] = si; try { localStorage.setItem(CHIAVE_FILTRO, JSON.stringify(filtroPedine)); } catch (e) {} }
export const pedinaFiltrata = (p, stato) => !stato?.schermo && filtroPedine[categoriaDi(p)] === false;
// Colore della pedina: scelto, oppure quello della categoria (PG blu, PNG bianco, Creatura rosso, da definire neutro).
export const colorePedina = p => p.colore || CATEGORIE.find(c => c[0] === categoriaDi(p))?.[2] || NON_DEFINITA;
// Pedine piccine che seguono un'altra pedina (la mosca di Orvandolo): p.mini, p.segue = id della pedina seguita.
// Stanno nella casella in alto a destra della pedina seguita; se quella esce dalla mappa, escono anche loro.
export function allineaSeguaci(sc) {
  for (const p of sc.pedine) {
    if (!p.segue) continue;
    const t = sc.pedine.find(q => q.id === p.segue && !q.mini);
    if (!t) { p.segue = null; continue; }
    if (t.x == null) { p.x = null; p.y = null; continue; }
    p.x = t.x + (t.taglia || 1) - 1; p.y = t.y; p.taglia = 1;
  }
}
// Centro e raggio (in caselle) di una pedina piccina: nell'angolo in alto a destra se segue, al centro se è libera.
export const posMini = p => p.segue ? { x: p.x + .8, y: p.y + .2, r: .17 } : { x: p.x + .5, y: p.y + .5, r: .17 };
function disegnaMini(ctx, p, S) {
  const c = posMini(p), k = c.r * 2 * S, img = ritratto(p);
  ctx.translate(c.x * S, c.y * S); ctx.rotate((p.dir || 0) * Math.PI / 180);
  ctx.shadowColor = 'rgba(0,0,0,.55)'; ctx.shadowBlur = 3 * SO; ctx.shadowOffsetX = 1 * SO; ctx.shadowOffsetY = 2 * SO;
  if (img) ctx.drawImage(img, -k / 2, -k / 2, k, k);
  else { ctx.fillStyle = '#2a2320'; ctx.beginPath(); ctx.arc(0, 0, k * .2, 0, 7); ctx.fill(); }
}
const rgba = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; };
// Pedina: contorno del riquadro d'ingombro nel suo colore, figura trasparente girata verso p.dir (gradi, 0 = su),
// tacca della direzione sul bordo, cartiglio col nome sotto.
function disegnaPedina(ctx, p, S, schermo) {
  const t = p.taglia || 1, x = p.x * S, y = p.y * S, L = t * S, cx = x + L / 2, cy = y + L / 2, col = colorePedina(p), img = ritratto(p);
  const k = Math.min(1, t), m = S * .06 * k, r = S * .14 * k, dir = (p.dir || 0) * Math.PI / 180; // minuscole e piccole: tutto in proporzione
  // solo il contorno del riquadro nel suo colore: niente riempimento né alone colorato (FEDERICO 13/12),
  // così la mappa sotto resta com'è. Un filo d'ombra scura lo stacca dal suolo.
  // scontro dal Grimorio: a 0 PF la pedina resta ma spenta; chi ha il turno ha un anello d'oro
  ctx.save(); if (p.ko) ctx.globalAlpha = .45;
  if (p.turno) { ctx.save(); ctx.shadowColor = 'rgba(255,214,120,.9)'; ctx.shadowBlur = 10 * SO; ctx.strokeStyle = '#e8c15a'; ctx.lineWidth = Math.max(2.5, S * .07 * k); ctx.beginPath(); ctx.roundRect(x + m * .2, y + m * .2, L - .4 * m, L - .4 * m, r * 1.2); ctx.stroke(); ctx.restore(); }
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,.55)'; ctx.shadowBlur = 3 * SO;
  ctx.beginPath(); ctx.roundRect(x + m, y + m, L - 2 * m, L - 2 * m, r);
  ctx.strokeStyle = rgba(col, .95); ctx.lineWidth = Math.max(1.5, S * .045 * k);
  // da definire: contorno neutro tratteggiato
  if (!p.colore && categoriaDi(p) === 'nd') ctx.setLineDash([S * .12, S * .08]);
  ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,255,255,.45)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.roundRect(x + m + 2, y + m + 2, L - 2 * m - 4, L - 2 * m - 4, r * .8); ctx.stroke();
  // figura girata attorno al centro, senza ritaglio: la creatura resta sempre intera anche se esce dal riquadro
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(dir);
  if (img) {
    const k = L * .98;
    ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowBlur = 6 * SO; ctx.shadowOffsetX = 2 * SO; ctx.shadowOffsetY = 3 * SO;
    ctx.drawImage(img, -k / 2, -k / 2, k, k);
  } else {
    const R = L * .3;
    ctx.shadowColor = 'rgba(0,0,0,.5)'; ctx.shadowBlur = 5 * SO; ctx.shadowOffsetY = 2 * SO;
    const g = ctx.createRadialGradient(-R * .3, -R * .3, 0, 0, 0, R); g.addColorStop(0, '#fbf1d6'); g.addColorStop(1, '#d9c290');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, R, 0, 7); ctx.fill(); ctx.shadowColor = 'transparent';
    ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.stroke();
    ctx.rotate(-dir); ctx.fillStyle = '#2a2320'; ctx.font = `700 ${R * .95}px Almendra, Georgia, serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText((p.nome || '?').split(/\s+/).map(s => s[0]).join('').slice(0, 2).toUpperCase(), 0, R * .06);
  }
  ctx.restore();
  // tacca di direzione sul bordo del riquadro
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(dir);
  const e = L / 2 - m, w = S * .13;
  ctx.fillStyle = col; ctx.strokeStyle = 'rgba(0,0,0,.55)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(0, -e - w * .9); ctx.lineTo(w, -e + w * .15); ctx.lineTo(-w, -e + w * .15); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
  // schieramento: bollino nell'angolo in alto a sinistra (A verde = alleato, N rosso scuro = nemico).
  // Sullo Schermo dei giocatori non si vede: chi è nemico lo sa solo il master.
  const sch = !schermo && SCHIERAMENTI.find(z => z[0] === p.schieramento);
  if (sch) {
    const br = Math.max(S * .13, Math.min(S * .2, L * .1)), bx = x + m + br * .7, by = y + m + br * .7;
    ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.5)'; ctx.shadowBlur = 3 * SO;
    ctx.fillStyle = sch[2]; ctx.beginPath(); ctx.arc(bx, by, br, 0, 7); ctx.fill(); ctx.restore();
    ctx.strokeStyle = '#fff8e6'; ctx.lineWidth = Math.max(1, br * .14); ctx.beginPath(); ctx.arc(bx, by, br, 0, 7); ctx.stroke();
    ctx.fillStyle = '#fff8e6'; ctx.font = `700 ${br * 1.2}px "Alegreya Sans", sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(sch[3], bx, by + br * .06);
  }
  // cartiglio col nome
  const nome = p.nome || ''; if (!nome) { ctx.restore(); return; }
  const fs = Math.max(S * .19 * k, Math.min(S * .26, L * .14)); ctx.font = `700 ${fs}px "Cormorant Garamond", Georgia, serif`;
  const lw = ctx.measureText(nome).width + fs * 1.1, lh = fs * 1.25, ly = y + L - m - lh * .2;
  ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.5)'; ctx.shadowBlur = 4 * SO; ctx.shadowOffsetY = 1.5 * SO;
  const c = ctx.createLinearGradient(0, ly, 0, ly + lh); c.addColorStop(0, '#f8ecd0'); c.addColorStop(1, '#dcc597');
  ctx.fillStyle = c; ctx.beginPath(); ctx.roundRect(cx - lw / 2, ly, lw, lh, lh * .28); ctx.fill(); ctx.restore();
  ctx.strokeStyle = col; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.roundRect(cx - lw / 2, ly, lw, lh, lh * .28); ctx.stroke();
  ctx.fillStyle = '#2a2320'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(nome, cx, ly + lh * .54);
  ctx.restore();
}
// Quadrante di rotazione attorno alla pedina che si sta girando.
function disegnaQuadrante(ctx, p, S, px) {
  const t = p.taglia || 1, L = t * S, cx = (p.x + t / 2) * S, cy = (p.y + t / 2) * S, R = L * .5 + S * .45, col = colorePedina(p), dir = (p.dir || 0) * Math.PI / 180;
  const TAU = Math.PI * 2, band = S * .14;
  ctx.save();
  // anello: una fascia velata con due fili d'oro, chiusa esattamente su 360°
  ctx.fillStyle = 'rgba(20,16,14,.28)'; ctx.beginPath(); ctx.arc(cx, cy, R + band, 0, TAU); ctx.arc(cx, cy, R - band, TAU, 0, true); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(232,204,132,.9)'; ctx.lineWidth = 1.2 * px;
  ctx.beginPath(); ctx.arc(cx, cy, R + band, 0, TAU); ctx.stroke();
  ctx.beginPath(); ctx.arc(cx, cy, R - band, 0, TAU); ctx.stroke();
  // tacche ogni 15°, più lunghe ogni 45° e ai punti cardinali, tutte centrate sull'anello
  ctx.lineCap = 'round';
  for (let k = 0; k < 24; k++) {
    const a = k * TAU / 24, l = k % 6 === 0 ? band * 2 : k % 3 === 0 ? band * 1.3 : band * .7;
    ctx.lineWidth = (k % 6 === 0 ? 2.2 : 1.2) * px; ctx.strokeStyle = '#e8cc84';
    ctx.beginPath(); ctx.moveTo(cx + Math.sin(a) * (R - l / 2), cy - Math.cos(a) * (R - l / 2)); ctx.lineTo(cx + Math.sin(a) * (R + l / 2), cy - Math.cos(a) * (R + l / 2)); ctx.stroke();
  }
  // spicchio della direzione
  const g = ctx.createRadialGradient(cx, cy, L * .3, cx, cy, R + band); g.addColorStop(0, rgba(col, .4)); g.addColorStop(1, rgba(col, 0));
  ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, R + band, dir - Math.PI / 2 - .4, dir - Math.PI / 2 + .4); ctx.closePath(); ctx.fill();
  // maniglia sull'anello
  const hx = cx + Math.sin(dir) * R, hy = cy - Math.cos(dir) * R;
  ctx.shadowColor = 'rgba(0,0,0,.5)'; ctx.shadowBlur = 4 * px;
  ctx.fillStyle = col; ctx.strokeStyle = '#fff8e6'; ctx.lineWidth = 2.5 * px; ctx.beginPath(); ctx.arc(hx, hy, S * .16, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.restore();
}

// Per disegnare gli oggetti su un'altra tela (il piano sotto visto dall'alto, js/sbalzi.js).
export { disegnaOggetto as disegnaOggettoSu };
