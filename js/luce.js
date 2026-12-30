// Atelier · luci, linea di vista e nebbia di guerra.
// Tutto in caselle. Si ricalcola solo quando cambia qualcosa che conta (pedine, luci, muri, porte, zone).
//
// Regole (ispirate alla 5e):
// - l'ambiente è giorno (luce intensa), penombra (fioca) o buio; le zone lo cambiano in un'area;
// - ogni fonte dà luce intensa fino a `intensa` caselle e fioca per altre `fioca` caselle;
// - muri, porte chiuse, roccia, siepi e oggetti opachi fermano luce e sguardo; finestre, archi e porte aperte no;
// - la scurovisione fa vedere il buio come penombra e la penombra come luce, ma non l'oscurità magica;
// - un giocatore vede ciò che è illuminato (o nella sua scurovisione) e nella sua linea di vista, dentro il suo cono;
// - quello che vede uno lo vede tutto il tavolo: le aree viste si sommano e restano scoperte per sempre.
import { OGGETTI, TRACCIATI, APERTURE, AMBIENTI, LUCI_PEDINA, ZONE, terreno } from '../ponte/scena.js';
import { segmenti } from './geometria.js';
import { contorniRoccia } from './grotte.js';
import { luceDi, tipoLucePedina, battito, semeDi, animata } from './fonti-luce.js';

const INFO_OGG = Object.fromEntries(OGGETTI.map(o => [o.tipo, o]));
const INFO_TR = Object.fromEntries(TRACCIATI.map(t => [t.tipo, t]));
const INFO_AP = Object.fromEntries(APERTURE.map(a => [a.tipo, a]));
export const RES = 8;   // pixel per casella della mappa di luce
export const RES_N = 4; // celle per casella della memoria dell'esplorato

// Stato della vista (non si salva nella Scena).
export const vistaLuce = {
  modo: 'master',        // 'master' = vede tutto con le luci sopra, 'giocatori' = anteprima di quello che vedono loro
  mostraLuci: true,      // nella vista master: mostra il buio in trasparenza
  spente: false,         // mentre si costruisce: niente buio né bagliori (lo decide main.js a ogni disegno)
  mostraCampi: true,     // nella vista master: contorno di quello che vedono i PG
};

// ---------- Che cosa ferma la vista ----------
export const lasciaVedere = ap => { const i = INFO_AP[ap.tipo] || {}; return !!(i.vista || i.passa || (i.apribile && ap.aperta && !i.segreta) || (i.segreta && ap.aperta)); };
// Luce di un oggetto: tipo, raggio, colore ed effetto (js/fonti-luce.js). Non cresce più con la scala del disegno.
// o.luceSotto (caselle): luce fioca che sale da una scala o botola dal piano sotto illuminato.
export const fonteOggetto = o => luceDi(o) || (o.luceSotto > 0 ? { intensa: 0, fioca: o.luceSotto, colore: '#e8dcc0', forza: .25, effetto: 'fisso' } : null);
export const fontePedina = p => { const l = LUCI_PEDINA.find(l => l.id === p.luce && l.intensa); return l ? { ...(tipoLucePedina(l.id) || {}), intensa: l.intensa, fioca: l.fioca } : null; };
export const centroPedina = p => { const t = p.taglia || 1; return { x: p.x + t / 2, y: p.y + t / 2 }; };

// Segmenti [ax, ay, bx, by, oggetto?] che fermano luce e sguardo.
export function ostacoli(sc) {
  const { w, h } = sc.griglia, out = [[0, 0, w, 0], [w, 0, w, h], [w, h, 0, h], [0, h, 0, 0]];
  // Muri, con i buchi delle aperture che lasciano vedere
  for (const m of sc.muri) {
    const aperte = sc.aperture.filter(a => a.muro === m.id && lasciaVedere(a));
    segmenti(m).forEach(([a, b], i) => {
      const L = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      const buchi = aperte.filter(ap => ap.seg === i).map(ap => [ap.t - (ap.larghezza || 1) / 2 / L, ap.t + (ap.larghezza || 1) / 2 / L]).sort((p, q) => p[0] - q[0]);
      let t0 = 0;
      const tratto = (s, e) => { if (e - s > 1e-6) out.push([a.x + (b.x - a.x) * s, a.y + (b.y - a.y) * s, a.x + (b.x - a.x) * e, a.y + (b.y - a.y) * e]); };
      for (const [s, e] of buchi) { tratto(t0, Math.max(t0, s)); t0 = Math.max(t0, e); }
      tratto(t0, 1);
    });
  }
  // Terreno che blocca (roccia): i bordi tra roccia e non roccia, uniti in tratti lunghi
  // nelle grotte (roccia e pavimento insieme) il bordo è il contorno naturale di js/grotte.js
  const morbido = contorniRoccia(sc);
  if (morbido) out.push(...morbido);
  const pieno = (x, y) => !morbido && x >= 0 && y >= 0 && x < w && y < h && !!terreno(sc.terreno[y * w + x])?.blocca;
  for (let y = 0; y <= h; y++) { let s = null; for (let x = 0; x <= w; x++) { const e = x < w && pieno(x, y - 1) !== pieno(x, y); if (e && s == null) s = x; if (!e && s != null) { out.push([s, y, x, y]); s = null; } } }
  for (let x = 0; x <= w; x++) { let s = null; for (let y = 0; y <= h; y++) { const e = y < h && pieno(x - 1, y) !== pieno(x, y); if (e && s == null) s = y; if (!e && s != null) { out.push([x, s, x, y]); s = null; } } }
  // Tracciati opachi (siepi)
  for (const t of sc.tracciati) if (INFO_TR[t.tipo]?.opaco) for (let i = 0; i < t.punti.length - 1; i++) out.push([...t.punti[i], ...t.punti[i + 1]]);
  // Oggetti opachi: un ottagono un po' più piccolo del disegno (tronco e chioma fitta, il grosso del masso)
  for (const o of sc.oggetti) {
    if (!INFO_OGG[o.tipo]?.opaco) continue;
    const r = INFO_OGG[o.tipo].dim * (o.scala || 1) / 2 * (o.tipo === 'albero' ? .4 : .8), rot = (o.rot || 0) * Math.PI / 180;
    for (let k = 0; k < 8; k++) {
      const a1 = rot + k * Math.PI / 4, a2 = a1 + Math.PI / 4;
      out.push([o.x + Math.cos(a1) * r, o.y + Math.sin(a1) * r, o.x + Math.cos(a2) * r, o.y + Math.sin(a2) * r, { x: o.x, y: o.y, r }]);
    }
  }
  return out;
}

// ---------- Campo visivo: il poligono di quello che si vede da o ----------
// Ogni raggio prima provava tutti gli ostacoli della mappa (migliaia con un bosco). Ora gli ostacoli stanno in
// una griglia di caselle e il raggio guarda solo le caselle che attraversa, dalla più vicina: stesso risultato,
// molto meno lavoro.
function preparaGriglia(segs) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const s of segs) { x0 = Math.min(x0, s[0], s[2]); x1 = Math.max(x1, s[0], s[2]); y0 = Math.min(y0, s[1], s[3]); y1 = Math.max(y1, s[1], s[3]); }
  if (!segs.length) return { segs, celle: null };
  x0 = Math.floor(x0); y0 = Math.floor(y0);
  const W = Math.floor(x1) - x0 + 1, H = Math.floor(y1) - y0 + 1, celle = Array.from({ length: W * H }, () => []);
  segs.forEach((s, i) => {
    const ax = Math.floor(Math.min(s[0], s[2])) - x0, bx = Math.floor(Math.max(s[0], s[2])) - x0;
    const ay = Math.floor(Math.min(s[1], s[3])) - y0, by = Math.floor(Math.max(s[1], s[3])) - y0;
    for (let y = ay; y <= by; y++) for (let x = ax; x <= bx; x++) celle[y * W + x].push(i);
  });
  return { segs, celle, x0, y0, W, H, visti: new Int32Array(segs.length), giro: 0 };
}
function colpo(o, dx, dy, s) {
  const sx = s[2] - s[0], sy = s[3] - s[1], den = dx * sy - dy * sx;
  if (Math.abs(den) < 1e-12) return Infinity;
  const ex = s[0] - o.x, ey = s[1] - o.y, t = (ex * sy - ey * sx) / den, u = (ex * dy - ey * dx) / den;
  return t > 1e-9 && u >= -1e-9 && u <= 1 + 1e-9 ? t : Infinity;
}
function raggio(o, a, G) {
  const dx = Math.cos(a), dy = Math.sin(a), { segs, celle } = G;
  let tmin = Infinity;
  let cx = Math.floor(o.x) - G.x0, cy = Math.floor(o.y) - G.y0;
  if (!celle || cx < 0 || cy < 0 || cx >= G.W || cy >= G.H) {
    // chi guarda sta fuori dagli ostacoli: si provano tutti, come prima
    for (const s of segs) { const t = colpo(o, dx, dy, s); if (t < tmin) tmin = t; }
  } else {
    const giro = ++G.giro, px = dx > 0 ? 1 : -1, py = dy > 0 ? 1 : -1;
    const fx = o.x - Math.floor(o.x), fy = o.y - Math.floor(o.y);
    const ddx = dx ? Math.abs(1 / dx) : Infinity, ddy = dy ? Math.abs(1 / dy) : Infinity;
    let tx = dx ? (dx > 0 ? 1 - fx : fx) * ddx : Infinity, ty = dy ? (dy > 0 ? 1 - fy : fy) * ddy : Infinity;
    for (;;) {
      for (const i of celle[cy * G.W + cx]) {
        if (G.visti[i] === giro) continue; G.visti[i] = giro;
        const t = colpo(o, dx, dy, segs[i]); if (t < tmin) tmin = t;
      }
      if (tmin <= Math.min(tx, ty)) break; // il colpo più vicino è già dentro questa casella
      if (tx < ty) { cx += px; tx += ddx; } else { cy += py; ty += ddy; }
      if (cx < 0 || cy < 0 || cx >= G.W || cy >= G.H) break;
    }
  }
  if (!isFinite(tmin)) tmin = 1000;
  return [o.x + dx * tmin, o.y + dy * tmin];
}
const norm = a => { a = (a + Math.PI) % (2 * Math.PI); if (a < 0) a += 2 * Math.PI; return a - Math.PI; };

// dir e cono in gradi; portata in caselle (Infinity = fino al primo ostacolo).
export function campoVisivo(o, tutti, { dir = 0, cono = 360, portata = Infinity } = {}) {
  // Un oggetto che contiene chi guarda non gli copre la vista (chi sta sotto un albero vede fuori).
  let segs = tutti.filter(s => !s[4] || Math.hypot(s[4].x - o.x, s[4].y - o.y) > s[4].r);
  if (isFinite(portata)) segs = segs.filter(s => Math.min(s[0], s[2]) < o.x + portata && Math.max(s[0], s[2]) > o.x - portata && Math.min(s[1], s[3]) < o.y + portata && Math.max(s[1], s[3]) > o.y - portata);
  const pieno = cono >= 359, d = dir * Math.PI / 180, meta = cono * Math.PI / 360;
  const angoli = [];
  for (const s of segs) for (const [px, py] of [[s[0], s[1]], [s[2], s[3]]]) { const a = Math.atan2(py - o.y, px - o.x); angoli.push(a - 1e-4, a, a + 1e-4); }
  // Raggi extra a ventaglio: tengono rotondi i bordi del cono e le zone senza ostacoli vicini
  for (let k = 0; k < 64; k++) angoli.push(-Math.PI + k * Math.PI / 32);
  let rel = angoli.map(a => norm(a - d));
  if (!pieno) { rel = rel.filter(r => r >= -meta && r <= meta); rel.push(-meta, meta); }
  rel.sort((a, b) => a - b);
  const G = preparaGriglia(segs), punti = semplifica(rel.map(r => raggio(o, r + d, G)));
  return pieno ? punti : [[o.x, o.y], ...punti];
}
// Toglie i punti che stanno in linea retta tra il precedente e il successivo (tanti raggi colpiscono lo stesso muro):
// la forma resta identica, ma ha molti meno punti da riempire e contornare a ogni fotogramma.
function semplifica(punti) {
  const out = [];
  for (const p of punti) {
    while (out.length >= 2) {
      const a = out[out.length - 2], b = out[out.length - 1];
      const cr = (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]), avanti = (b[0] - a[0]) * (p[0] - b[0]) + (b[1] - a[1]) * (p[1] - b[1]);
      if (Math.abs(cr) < 1e-9 && avanti >= 0) out.pop(); else break;
    }
    out.push(p);
  }
  return out;
}

// ---------- Memoria dell'esplorato (bit, base64) ----------
let memo = { chiave: null, bit: null };
export function bitEsplorato(sc) {
  const W = sc.griglia.w * RES_N, H = sc.griglia.h * RES_N, n = Math.ceil(W * H / 8);
  const s = sc.nebbia?.esplorato || '';
  if (memo.chiave === s && memo.bit?.length === n && memo.id === sc.id) return memo.bit;
  const bit = new Uint8Array(n);
  try { const b = atob(s); for (let i = 0; i < Math.min(n, b.length); i++) bit[i] = b.charCodeAt(i); } catch (e) { /* memoria rovinata: si riparte */ }
  memo = { chiave: s, bit, id: sc.id };
  return bit;
}
export function salvaEsplorato(sc, bit) {
  let s = ''; for (let i = 0; i < bit.length; i += 8192) s += String.fromCharCode.apply(null, bit.subarray(i, i + 8192));
  sc.nebbia.esplorato = btoa(s); memo = { chiave: sc.nebbia.esplorato, bit, id: sc.id };
}
// Pennello del master: scopre (v = true) o ricopre un cerchio.
export function pennelloNebbia(sc, p, r, v) {
  const bit = bitEsplorato(sc).slice(), W = sc.griglia.w * RES_N, H = sc.griglia.h * RES_N;
  for (let y = Math.max(0, Math.floor((p.y - r) * RES_N)); y < Math.min(H, Math.ceil((p.y + r) * RES_N)); y++)
    for (let x = Math.max(0, Math.floor((p.x - r) * RES_N)); x < Math.min(W, Math.ceil((p.x + r) * RES_N)); x++) {
      if (Math.hypot((x + .5) / RES_N - p.x, (y + .5) / RES_N - p.y) > r) continue;
      const i = y * W + x; if (v) bit[i >> 3] |= 1 << (i & 7); else bit[i >> 3] &= ~(1 << (i & 7));
    }
  salvaEsplorato(sc, bit);
}
export function scopriTutto(sc, v) {
  const n = Math.ceil(sc.griglia.w * RES_N * sc.griglia.h * RES_N / 8);
  salvaEsplorato(sc, new Uint8Array(n).fill(v ? 255 : 0));
}

// ---------- Calcolo completo ----------
const ultimaPos = new Map(); // per girare il cono nella direzione in cui la pedina si è mossa
let ultimo = { chiave: null, ris: null };
// leggi = tela che poi si legge pixel per pixel: tenuta in memoria normale, così leggerla non ferma la scheda video
const tela = (w, h, leggi) => { const c = document.createElement('canvas'); c.width = w; c.height = h; if (leggi) c.getContext('2d', { willReadFrequently: true }); return c; };
const grigio = v => { const n = Math.round(Math.max(0, Math.min(1, v)) * 255); return `rgb(${n},${n},${n})`; };
const percorso = (g, punti) => { g.beginPath(); punti.forEach(([x, y], i) => i ? g.lineTo(x * RES, y * RES) : g.moveTo(x * RES, y * RES)); g.closePath(); };

function chiaveDi(sc) {
  return JSON.stringify([sc.id, sc.griglia, sc.ambiente, sc.zone, sc.muri, sc.aperture, sc.nebbia?.attiva,
    sc.pedine.map(p => [p.x, p.y, p.taglia, p.tipo, p.luce, p.scurovisione, p.cono, p.dir]),
    sc.oggetti.filter(o => INFO_OGG[o.tipo]?.opaco || o.luce || o.luceSotto || luceDi(o, true)).map(o => [o.x, o.y, o.scala, o.rot, o.spenta, o.luce, o.luceSotto]),
    sc.tracciati.filter(t => INFO_TR[t.tipo]?.opaco).map(t => t.punti)]) + sc.terreno.join('');
}

// ---------- Luce dell'ambiente: fuori sì, dentro le stanze chiuse no ----------
// Si disegnano i muri interi (anche dove ci sono porte e finestre) e i bordi della roccia, poi si riempie da
// tutti i bordi della mappa: quello che si raggiunge è "fuori", il resto è dentro una stanza o una grotta chiusa.
// Fuori c'è la luce dell'ambiente; dentro entra solo dalle aperture che lasciano passare la luce, a cono.
const FUORI = 1, MURO = 2;
let memoFuori = { k: null, m: null };
function mappaFuori(sc, W, H) {
  const k = JSON.stringify([sc.griglia, sc.muri.map(m => [m.punti, m.chiuso, m.spessore])]) + sc.terreno.join('');
  if (memoFuori.k === k) return memoFuori.m;
  const c = tela(W, H, true), g = c.getContext('2d'), { w, h } = sc.griglia;
  g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
  g.strokeStyle = '#fff'; g.fillStyle = '#fff'; g.lineCap = 'round'; g.lineJoin = 'round';
  for (const m of sc.muri) {
    g.lineWidth = Math.max(2.5, (m.spessore || .25) * RES);
    g.beginPath(); for (const [a, b] of segmenti(m)) { g.moveTo(a.x * RES, a.y * RES); g.lineTo(b.x * RES, b.y * RES); } g.stroke();
  }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (terreno(sc.terreno[y * w + x])?.blocca) g.fillRect(x * RES, y * RES, RES, RES);
  const d = g.getImageData(0, 0, W, H).data, m = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) if (d[i * 4] > 100) m[i] = MURO;
  // riempimento dai bordi
  const pila = new Int32Array(W * H); let n = 0;
  const semina = i => { if (!m[i]) { m[i] = FUORI; pila[n++] = i; } };
  for (let x = 0; x < W; x++) { semina(x); semina((H - 1) * W + x); }
  for (let y = 0; y < H; y++) { semina(y * W); semina(y * W + W - 1); }
  while (n) {
    const i = pila[--n], x = i % W;
    if (x > 0) semina(i - 1); if (x < W - 1) semina(i + 1);
    if (i >= W) semina(i - W); if (i < W * (H - 1)) semina(i + W);
  }
  return (memoFuori = { k, m, W }).m;
}
// Il punto (in caselle) è fuori, cioè non dentro una stanza o una grotta chiusa? (dopo un calcola)
export function eFuori(x, y) { const { m, W } = memoFuori; if (!m) return true; const i = Math.floor(y * RES) * W + Math.floor(x * RES); return i < 0 || i >= m.length || m[i] !== 0; }
function luceAmbiente(sc, gl, W, H, livello, segs) {
  const m = mappaFuori(sc, W, H), img = gl.createImageData(W, H), d = img.data, v = Math.round(livello * 255);
  let dentro = false;
  for (let i = 0, q = 0; i < W * H; i++, q += 4) { const f = m[i] !== 0; if (!f) dentro = true; const l = f ? v : 0; d[q] = d[q + 1] = d[q + 2] = l; d[q + 3] = 255; }
  gl.putImageData(img, 0, 0);
  if (!dentro) return;
  // Aperture tra fuori e dentro: la luce entra a cono. La sorgente sta un po' fuori dall'apertura, così il cono
  // si apre verso l'interno largo quanto l'apertura e si allarga allontanandosi.
  const stato = (x, y) => { const i = Math.floor(y * RES) * W + Math.floor(x * RES); return x < 0 || y < 0 || x >= W / RES || y >= H / RES ? FUORI : m[i]; };
  gl.save(); gl.globalCompositeOperation = 'lighten';
  for (const ap of sc.aperture) {
    if (!lasciaVedere(ap)) continue;
    const muro = sc.muri.find(x => x.id === ap.muro), seg = muro && segmenti(muro)[ap.seg]; if (!seg) continue;
    const [a, b] = seg, L = Math.hypot(b.x - a.x, b.y - a.y) || 1, nx = -(b.y - a.y) / L, ny = (b.x - a.x) / L;
    const px = a.x + (b.x - a.x) * ap.t, py = a.y + (b.y - a.y) * ap.t, sp = (muro.spessore || .25) / 2 + .2;
    // da che parte è fuori? si guarda a qualche distanza, saltando lo spessore del muro
    const lato = s => { for (let k = sp; k < sp + 1.2; k += .2) { const e = stato(px + nx * k * s, py + ny * k * s); if (e !== MURO) return e; } return MURO; };
    const l1 = lato(1), l2 = lato(-1);
    let s; if (l1 === FUORI && l2 === 0) s = 1; else if (l2 === FUORI && l1 === 0) s = -1; else continue;
    const larg = ap.larghezza || 1, dist = larg * .6, sx = px + nx * s * dist, sy = py + ny * s * dist;
    const intensa = livello >= 1 ? 3 : 2, fioca = livello >= 1 ? 3 : 2, R = dist + intensa + fioca;
    const poli = campoVisivo({ x: sx, y: sy }, segs, { portata: R + 1 });
    gl.save(); percorso(gl, poli); gl.clip();
    const gr = gl.createRadialGradient(sx * RES, sy * RES, 0, sx * RES, sy * RES, R * RES), k1 = (dist + intensa) / R;
    gr.addColorStop(0, grigio(livello)); gr.addColorStop(k1, grigio(livello * (livello >= 1 ? 1 : .8)));
    gr.addColorStop(Math.min(.97, k1 + .08), grigio(livello * .5)); gr.addColorStop(1, grigio(0));
    gl.fillStyle = gr; gl.fillRect((sx - R) * RES, (sy - R) * RES, 2 * R * RES, 2 * R * RES); gl.restore();
  }
  gl.restore();
}

// Durante il disegno di un fotogramma la scena non cambia: luci e viste si controllano una volta sola,
// anche se le chiedono la nebbia e poi ogni pedina.
let nelFotogramma = false, giaControllato = false;
export function fotogrammaLuce(inizio) { nelFotogramma = inizio; giaControllato = false; }

export function calcola(sc) {
  if (nelFotogramma && giaControllato && ultimo.ris) return ultimo.ris;
  giaControllato = nelFotogramma;
  // Il cono segue l'ultimo spostamento della pedina
  for (const p of sc.pedine) {
    if (p.x == null) continue;
    const u = ultimaPos.get(p.id);
    if (u && (u.x !== p.x || u.y !== p.y)) p.dir = (Math.round(Math.atan2(p.y - u.y, p.x - u.x) * 180 / Math.PI) + 450) % 360; // 0 = in alto, senso orario
    ultimaPos.set(p.id, { x: p.x, y: p.y });
  }
  const chiave = chiaveDi(sc);
  if (ultimo.chiave === chiave) return ultimo.ris;

  const { w, h } = sc.griglia, W = w * RES, H = h * RES, segs = ostacoli(sc);
  const L = tela(W, H, true), gl = L.getContext('2d');
  // 1. luce dell'ambiente e zone
  // La luce del giorno o della penombra arriva da fuori: dentro una stanza chiusa (muri o roccia tutto intorno)
  // non entra, e passa solo da finestre, archi e porte aperte, a cono (FEDERICO 15/12).
  const livello = AMBIENTI.find(a => a.id === sc.ambiente)?.livello ?? 1;
  if (livello > 0) luceAmbiente(sc, gl, W, H, livello, segs);
  const magiche = [];
  for (const z of sc.zone) { const t = ZONE.find(x => x.tipo === z.tipo); if (!t || z.punti.length < 3) continue; if (t.magica) { magiche.push(z); continue; } gl.fillStyle = grigio(t.livello); percorso(gl, z.punti); gl.fill(); }
  // 2. fonti di luce (oggetti e pedine che portano una luce)
  const fonti = [];
  for (const o of sc.oggetti) { const f = fonteOggetto(o); if (f) fonti.push({ ...f, x: o.x, y: o.y, seme: semeDi(o.id) }); }
  for (const p of sc.pedine) { if (p.x == null) continue; const f = fontePedina(p); if (f) fonti.push({ ...f, ...centroPedina(p), seme: semeDi(p.id) }); }
  gl.globalCompositeOperation = 'lighten';
  for (const f of fonti) {
    const tot = f.intensa + f.fioca, poli = campoVisivo(f, segs, { portata: tot + 1 });
    f.poli = poli;
    gl.save(); percorso(gl, poli); gl.clip();
    const R = tot * RES, gr = gl.createRadialGradient(f.x * RES, f.y * RES, 0, f.x * RES, f.y * RES, R), k = f.intensa / tot;
    gr.addColorStop(0, grigio(1)); gr.addColorStop(Math.max(0, k - .04), grigio(1)); gr.addColorStop(Math.min(1, k + .04), grigio(.5));
    gr.addColorStop(.93, grigio(.5)); gr.addColorStop(1, grigio(0));
    gl.fillStyle = gr; gl.fillRect(f.x * RES - R, f.y * RES - R, 2 * R, 2 * R); gl.restore();
  }
  // 3. campi visivi dei giocatori e scurovisione
  const V = tela(W, H, true), gv = V.getContext('2d'), campi = [];
  gv.fillStyle = '#000'; gv.fillRect(0, 0, W, H); gv.fillStyle = '#fff';
  // Al buio, senza luce né scurovisione, il personaggio sente comunque le caselle accanto (a tentoni, oltre i
  // muri no): così la nebbia si scopre passo dopo passo e la pedina non resta bloccata in una stanza buia (FEDERICO 30/12).
  const TT = document.createElement('canvas'); TT.width = W; TT.height = H; const gt = TT.getContext('2d', { willReadFrequently: true }); gt.fillStyle = '#fff';
  for (const p of sc.pedine) {
    if (p.x == null || p.tipo !== 'giocatore') continue;
    const c = centroPedina(p), poli = campoVisivo(c, segs, { dir: (p.dir || 0) - 90, cono: p.cono || 360 });
    campi.push({ pedina: p, punti: poli });
    percorso(gv, poli); gv.fill();
    gt.save(); percorso(gt, poli); gt.clip(); gt.beginPath(); gt.arc(c.x * RES, c.y * RES, ((p.taglia || 1) / 2 + 1) * RES, 0, 7); gt.fill(); gt.restore();
    if (p.scurovisione > 0) {
      gl.save(); gl.globalCompositeOperation = 'lighter'; percorso(gl, poli); gl.clip();
      gl.beginPath(); gl.arc(c.x * RES, c.y * RES, p.scurovisione * RES, 0, 7); gl.fillStyle = grigio(.5); gl.fill(); gl.restore();
    }
  }
  // 4. oscurità magica: spegne tutto, anche la scurovisione
  gl.globalCompositeOperation = 'source-over'; gl.fillStyle = '#000';
  for (const z of magiche) { percorso(gl, z.punti); gl.fill(); }

  const dl = gl.getImageData(0, 0, W, H).data, dv = gv.getImageData(0, 0, W, H).data, dt = gt.getImageData(0, 0, W, H).data;
  const luce = new Uint8Array(W * H), visto = new Uint8Array(W * H);
  for (let i = 0, q = 0; i < W * H; i++, q += 4) { luce[i] = dl[q]; visto[i] = dv[q] > 127 ? Math.max(dl[q], dt[q] > 127 ? 40 : 0) : 0; }

  // 5. memoria dell'esplorato: si aggiunge quello che si vede adesso
  if (sc.nebbia?.attiva) {
    const bit = bitEsplorato(sc), WN = w * RES_N, passo = RES / RES_N; let nuovo = false;
    for (let y = 0; y < h * RES_N; y++) for (let x = 0; x < WN; x++) {
      if (!visto[(y * passo + (passo >> 1)) * W + x * passo + (passo >> 1)]) continue;
      const i = y * WN + x; if (!(bit[i >> 3] & (1 << (i & 7)))) { bit[i >> 3] |= 1 << (i & 7); nuovo = true; }
    }
    if (scopriAlti(sc, bit)) nuovo = true;
    if (nuovo) salvaEsplorato(sc, bit);
  }
  ultimo = { chiave, ris: { W, H, luce, visto, campi, fonti, velo: {} } };
  return ultimo.ris;
}

// ---------- Cose alte (alberi, massi, colonne, statue) ----------
// Una chioma si vede da lontano: se i giocatori hanno scoperto anche solo un pezzo di una cosa alta, la scoprono
// tutta, con il suolo che ci sta sotto. Così un albero non resta tagliato a metà dalla nebbia e non spunta
// nemmeno una cima sopra il nero: o si vede intero sul suo prato, o (mai visto) resta nascosto.
const NOMI_ALTI = /alber|pino|abete|quercia|salice|palma|palme|cipress|betulla|castagno|faggio|olmo|tiglio|olivo|larice|tasso|acero|baobab|banano|mangrovia|ciliegio|felce-arborea|statua|obelisco|colonna|menhir|pietra-erta|stalagmite|masso|totem|torre/;
// il catalogo cresce dopo l'avvio (tavole nuove): la tabella delle misure si rifà quando serve
let MISURE = {}, nMisure = -1;
const misura = tipo => { if (nMisure !== OGGETTI.length) { MISURE = Object.fromEntries(OGGETTI.map(o => [o.tipo, o.dim || 1])); nMisure = OGGETTI.length; } return MISURE[tipo] || 1; };
export const alto = o => !!INFO_OGG[o.tipo]?.opaco || NOMI_ALTI.test(o.tipo);
function scopriAlti(sc, bit) {
  const WN = sc.griglia.w * RES_N, HN = sc.griglia.h * RES_N, scoperto = i => bit[i >> 3] & (1 << (i & 7));
  let cambiato = false;
  for (const o of sc.oggetti) {
    if (!alto(o)) continue;
    const r = misura(o.tipo) * (o.scala || 1) / 2, celle = [];
    const x0 = Math.max(0, Math.floor((o.x - r) * RES_N)), x1 = Math.min(WN - 1, Math.floor((o.x + r) * RES_N));
    const y0 = Math.max(0, Math.floor((o.y - r) * RES_N)), y1 = Math.min(HN - 1, Math.floor((o.y + r) * RES_N));
    let visto = false, tutto = true;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const d = Math.hypot((x + .5) / RES_N - o.x, (y + .5) / RES_N - o.y); if (d > r) continue;
      const i = y * WN + x; celle.push(i);
      if (scoperto(i)) { if (d < r * .8) visto = true; } else tutto = false; // il bordo trasparente dell'illustrazione non conta
    }
    if (!visto || tutto) continue;
    for (const i of celle) bit[i >> 3] |= 1 << (i & 7);
    cambiato = true;
  }
  return cambiato;
}

// Valore (0..255) di una griglia W×H nel punto p in caselle.
const leggi = (ris, arr, p) => { const x = Math.floor(p.x * RES), y = Math.floor(p.y * RES); return x >= 0 && y >= 0 && x < ris.W && y < ris.H ? arr[y * ris.W + x] : 0; };

// I giocatori vedono questa pedina? (i PG si vedono sempre tra loro)
export function pedinaVista(sc, p) {
  if (p.tipo === 'giocatore' || p.x == null) return true;
  const ris = calcola(sc), c = centroPedina(p), t = (p.taglia || 1) * .35;
  return [[0, 0], [t, 0], [-t, 0], [0, t], [0, -t]].some(([dx, dy]) => leggi(ris, ris.visto, { x: c.x + dx, y: c.y + dy }) > 0);
}

// ---------- Velo da disegnare sopra la mappa ----------
// giocatori: nero dove non si è mai visto; dove si è già stati la nebbia resta tolta (solo le luci della scena).
// master: il buio in trasparenza e una tinta viola dove i giocatori non sono ancora arrivati.
function velo(sc, ris, modo) {
  const k = modo + '|' + vistaLuce.spente + '|' + (sc.nebbia?.esplorato?.length || 0) + '|' + (sc.nebbia?.esplorato || '').slice(-64);
  if (ris.velo[k]) return ris.velo[k];
  const { W, H, luce, visto } = ris, c = tela(W, H), g = c.getContext('2d'), img = g.createImageData(W, H), d = img.data;
  const nebbia = !!sc.nebbia?.attiva, bit = nebbia ? bitEsplorato(sc) : null, WN = sc.griglia.w * RES_N, passo = RES / RES_N;
  for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) {
    const q = i * 4, j = Math.floor(y / passo) * WN + Math.floor(x / passo), esplorato = !nebbia || (bit[j >> 3] & (1 << (j & 7)));
    let r = 0, gg = 0, b = 0, a;
    if (modo === 'giocatori') {
      if (!nebbia) a = (1 - luce[i] / 255) * .9;
      else if (visto[i]) a = (1 - visto[i] / 255) * .82;
      // già scoperto: la nebbia resta tolta, si vede la mappa con le sue luci (le creature lontane no)
      else if (esplorato) a = (1 - luce[i] / 255) * .82;
      else a = 1;
    } else {
      a = vistaLuce.mostraLuci && !vistaLuce.spente ? (1 - luce[i] / 255) * .5 : 0;
      if (!esplorato) { r = 40; gg = 12; b = 70; a = Math.max(a, .35); }
    }
    d[q] = r; d[q + 1] = gg; d[q + 2] = b; d[q + 3] = Math.round(a * 255);
  }
  g.putImageData(img, 0, 0);
  // Ammorbidisce i bordi: le ombre restano nette ma non a scalini
  const m = tela(W, H), gm = m.getContext('2d'); gm.drawImage(c, 0, 0); gm.filter = `blur(${RES * .12}px)`; gm.drawImage(c, 0, 0); // la prima copia tiene pieni i bordi della mappa
  ris.velo = { [k]: m };
  return m;
}

// Da chiamare dentro disegna(), dopo strutture e oggetti e prima delle pedine. ctx è già nella scala del mondo.
export function disegnaLuciENebbia(ctx, sc, vista, CELLA) {
  const ris = calcola(sc), { w, h } = sc.griglia;
  ctx.save();
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(velo(sc, ris, vistaLuce.modo), 0, 0, w * CELLA, h * CELLA);
  if (vistaLuce.modo === 'master' && vistaLuce.mostraCampi) {
    const px = 1 / vista.z;
    for (const c of ris.campi) {
      ctx.beginPath(); c.punti.forEach(([x, y], i) => i ? ctx.lineTo(x * CELLA, y * CELLA) : ctx.moveTo(x * CELLA, y * CELLA)); ctx.closePath();
      // niente riempimento: tanti campi uno sopra l'altro velavano di azzurro tutta la mappa (FEDERICO 13/12)
      ctx.strokeStyle = 'rgba(108,196,242,.75)'; ctx.lineWidth = 2 * px; ctx.setLineDash([7 * px, 5 * px]); ctx.stroke(); ctx.setLineDash([]);
    }
  }
  ctx.restore();
}

// ---------- Bagliore colorato delle fonti ----------
// Sopra il suolo e gli oggetti, sotto il velo del buio: ogni fonte tinge la sua zona del suo colore, fermata da
// muri e porte come la sua luce. t = secondi: in gioco la fiamma si muove (tremola, pulsa), nell'editor no.
const rgb = c => { const n = parseInt((c || '#ffb75e').slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
export function fontiAnimate(sc) { return calcola(sc).fonti.some(animata); }
export function disegnaBagliori(ctx, sc, CELLA, t = null) {
  const ris = calcola(sc); if (!ris.fonti.length) return;
  const { w, h } = sc.griglia;
  ctx.save(); ctx.beginPath(); ctx.rect(0, 0, w * CELLA, h * CELLA); ctx.clip(); ctx.globalCompositeOperation = 'lighter';
  for (const f of ris.fonti) {
    if (!f.poli) continue;
    const k = t == null ? 1 : battito(f.effetto, t, f.seme), [r, g, b] = rgb(f.colore), forza = (f.forza ?? .6) * k;
    const tot = f.intensa + f.fioca, R = tot * CELLA * (t == null ? 1 : .94 + .06 * k), x = f.x * CELLA, y = f.y * CELLA, ki = f.intensa / tot;
    ctx.save(); ctx.beginPath(); f.poli.forEach(([px, py], i) => i ? ctx.lineTo(px * CELLA, py * CELLA) : ctx.moveTo(px * CELLA, py * CELLA)); ctx.closePath(); ctx.clip();
    const gr = ctx.createRadialGradient(x, y, 0, x, y, R), c = a => `rgba(${r},${g},${b},${Math.max(0, Math.min(1, a)).toFixed(3)})`;
    gr.addColorStop(0, c(forza * .7)); gr.addColorStop(Math.min(.3, ki * .5), c(forza * .42)); gr.addColorStop(ki, c(forza * .22));
    gr.addColorStop(Math.min(.98, ki + (1 - ki) * .5), c(forza * .08)); gr.addColorStop(1, c(0));
    ctx.fillStyle = gr; ctx.fillRect(x - R, y - R, 2 * R, 2 * R); ctx.restore();
  }
  ctx.restore();
}

// Da chiamare per ogni pedina: false = non disegnarla (anteprima giocatori, creatura non vista).
export function pedinaDaDisegnare(sc, p) {
  if (p.nascosta && vistaLuce.modo === 'giocatori') return false;
  return vistaLuce.modo !== 'giocatori' || pedinaVista(sc, p);
}
// Nella vista master: segno sulle creature che i giocatori non vedono ancora.
export function segnoNascosta(ctx, sc, p, CELLA, vista) {
  if (vistaLuce.modo !== 'master' || p.x == null || p.tipo === 'giocatore' || !sc.pedine.some(d => d.tipo === 'giocatore' && d.x != null) || pedinaVista(sc, p)) return;
  const t = p.taglia || 1, cx = (p.x + t / 2) * CELLA, cy = (p.y + t / 2) * CELLA, r = CELLA * t * .5, px = 1 / vista.z;
  ctx.save(); ctx.strokeStyle = 'rgba(200,180,255,.9)'; ctx.lineWidth = 2.5 * px; ctx.setLineDash([5 * px, 4 * px]);
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.stroke(); ctx.setLineDash([]);
  const k = Math.max(.55, Math.min(1, t)); // sulle creature minuscole il segno si rimpicciolisce
  ctx.fillStyle = 'rgba(30,20,50,.85)'; ctx.beginPath(); ctx.arc(cx + r * .75, cy - r * .75, 11 * px * k, 0, 7); ctx.fill();
  ctx.fillStyle = '#e8dcff'; ctx.font = `${13 * px * k}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('👁', cx + r * .75, cy - r * .75 + px);
  ctx.restore();
}
