// Atelier · grotte: roccia dai bordi naturali, parete di roccia, generatore.
// La roccia resta un terreno a caselle (blocca chi cammina casella per casella, come nel Grimorio), ma il suo bordo
// si disegna e ferma la vista lungo un contorno morbido e irregolare, non più a gradini:
// - un campo continuo (1 = roccia, 0 = pavimento) interpolato fra i centri delle caselle, con un po' di rumore fisso;
// - il contorno è dove il campo vale 0,5 (marching squares a 1/4 di casella);
// - sopra il suolo: le caselle di roccia toccate dal pavimento prendono sotto il pavimento vicino, poi la roccia
//   piena (la sua illustrazione) solo dentro il contorno, e lungo il contorno la parete con l'ombra verso la grotta.
// js/luce.js usa contorniRoccia() al posto dei bordi a caselle.
import { terreno, uid, TERRENI } from '../ponte/scena.js';
import { CELLA, immagini } from './render.js';

const K = 4; // campioni per casella
const roccia = id => !!terreno(id)?.blocca;
export const haRoccia = sc => sc.terreno.some(roccia) && sc.terreno.some(id => id && !roccia(id));

// rumore liscio e fisso (stessa mappa = stesso bordo)
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
const liscio = t => t * t * (3 - 2 * t);
function rumore(x, y) {
  const x0 = Math.floor(x), y0 = Math.floor(y), fx = liscio(x - x0), fy = liscio(y - y0);
  const a = hash(x0, y0), b = hash(x0 + 1, y0), c = hash(x0, y0 + 1), d = hash(x0 + 1, y0 + 1);
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}

// Campo sui punti (i/K, j/K), i = 0..w·K, j = 0..h·K.
function campo(sc) {
  const { w, h } = sc.griglia, W = w * K + 1, H = h * K + 1, f = new Float32Array(W * H);
  const v = (x, y) => roccia(sc.terreno[Math.max(0, Math.min(h - 1, y)) * w + Math.max(0, Math.min(w - 1, x))]) ? 1 : 0;
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const x = i / K - .5, y = j / K - .5, x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0;
    const b = v(x0, y0) * (1 - fx) * (1 - fy) + v(x0 + 1, y0) * fx * (1 - fy) + v(x0, y0 + 1) * (1 - fx) * fy + v(x0 + 1, y0 + 1) * fx * fy;
    // il rumore conta solo vicino al bordo (dove il campo non è già 0 o 1)
    const n = (rumore(i / K * 1.3, j / K * 1.3) - .5) * .5 + (rumore(i / K * 4.1 + 50, j / K * 4.1) - .5) * .18;
    f[j * W + i] = b + n * Math.min(1, 4 * b * (1 - b) + .15);
  }
  return { f, W, H };
}

let cache = { k: '', c: null };
// Contorno: { linee: [[x, y]…][] in caselle, quadri: elenco per riempire la roccia }.
export function contorno(sc) {
  // TERRENI.length: i terreni delle tavole (rocce comprese) si registrano dopo l'avvio
  const k = sc.id + '|' + sc.griglia.w + '|' + TERRENI.length + '|' + sc.terreno.join(',');
  if (cache.k === k) return cache.c;
  if (!haRoccia(sc)) return (cache = { k, c: null }).c;
  const { f, W, H } = campo(sc), T = .5, segs = [], pieni = [], parziali = [];
  for (let j = 0; j < H - 1; j++) for (let i = 0; i < W - 1; i++) {
    const c = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]], val = c.map(([x, y]) => f[y * W + x]), dentro = val.map(v => v >= T);
    const n = dentro.filter(Boolean).length;
    if (n === 4) { pieni.push([i, j]); continue; }
    if (n === 0) continue;
    // poligono della parte di roccia e tratti del contorno
    const poly = [], tagli = [];
    for (let e = 0; e < 4; e++) {
      const a = e, b = (e + 1) % 4;
      if (dentro[a]) poly.push(c[a]);
      if (dentro[a] !== dentro[b]) { const t = (T - val[a]) / (val[b] - val[a]), p = [c[a][0] + (c[b][0] - c[a][0]) * t, c[a][1] + (c[b][1] - c[a][1]) * t]; poly.push(p); tagli.push(p); }
    }
    parziali.push(poly);
    for (let q = 0; q + 1 < tagli.length; q += 2) segs.push([tagli[q], tagli[q + 1]]);
  }
  // tratti uniti in linee
  const chiave = p => Math.round(p[0] * 1000) + ',' + Math.round(p[1] * 1000), capi = new Map();
  segs.forEach((s, i) => s.forEach(p => { const kk = chiave(p); if (!capi.has(kk)) capi.set(kk, []); capi.get(kk).push(i); }));
  const usato = new Uint8Array(segs.length), linee = [];
  const segui = i0 => {
    const l = [segs[i0][0], segs[i0][1]]; usato[i0] = 1;
    for (const verso of [1, 0]) for (;;) {
      const capo = verso ? l[l.length - 1] : l[0], j = (capi.get(chiave(capo)) || []).find(x => !usato[x]); if (j == null) break;
      usato[j] = 1; const s = segs[j], altro = chiave(s[0]) === chiave(capo) ? s[1] : s[0];
      if (verso) l.push(altro); else l.unshift(altro);
    }
    return l;
  };
  for (let i = 0; i < segs.length; i++) if (!usato[i]) linee.push(segui(i));
  const c = { linee: linee.map(l => semplifica(l.map(([x, y]) => [x / K, y / K]), .03)), pieni, parziali };
  return (cache = { k, c }).c;
}
function semplifica(pts, eps) {
  if (pts.length < 3) return pts;
  const a = pts[0], b = pts[pts.length - 1], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy);
  let iM = 0, dM = 0;
  for (let i = 1; i < pts.length - 1; i++) { const d = L < 1e-9 ? Math.hypot(pts[i][0] - a[0], pts[i][1] - a[1]) : Math.abs(dy * pts[i][0] - dx * pts[i][1] + b[0] * a[1] - b[1] * a[0]) / L; if (d > dM) { dM = d; iM = i; } }
  if (dM <= eps) return [a, b];
  return [...semplifica(pts.slice(0, iM + 1), eps).slice(0, -1), ...semplifica(pts.slice(iM), eps)];
}
// Segmenti che fermano luce e sguardo (per js/luce.js). null = la mappa non ha grotte: si usano i bordi a caselle.
export function contorniRoccia(sc) {
  const c = contorno(sc); if (!c) return null;
  const out = [];
  for (const l of c.linee) for (let i = 0; i + 1 < l.length; i++) out.push([l[i][0], l[i][1], l[i + 1][0], l[i + 1][1]]);
  return out;
}

// ---------- Disegno ----------
const trama = (g, id, n) => {
  const img = immagini.trame[terreno(id)?.chiave]; if (!img) return null;
  const p = g.createPattern(img, 'repeat'), s = 4 * CELLA * n / img.width;
  p.setTransform(new DOMMatrix().scale(s, s)); return p;
};
const piuComune = (l) => { const m = new Map(); for (const x of l) m.set(x, (m.get(x) || 0) + 1); return [...m].sort((a, b) => b[1] - a[1])[0]?.[0]; };
// La roccia con i bordi naturali, su una tela grande come la mappa a n pixel per pixel del mondo (null se non serve).
export function disegnaRoccia(sc, n) {
  const c = contorno(sc); if (!c) return null;
  const { w, h } = sc.griglia, S = CELLA * n, t = document.createElement('canvas'); t.width = w * S; t.height = h * S;
  const g = t.getContext('2d'), ter = sc.terreno;
  // 1. sotto le caselle di roccia che toccano il pavimento: il pavimento vicino più comune
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (!roccia(ter[y * w + x])) continue;
    const vic = [];
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const X = x + dx, Y = y + dy; if (X >= 0 && Y >= 0 && X < w && Y < h && ter[Y * w + X] && !roccia(ter[Y * w + X])) vic.push(ter[Y * w + X]); }
    if (!vic.length) continue;
    const p = trama(g, piuComune(vic), n); if (!p) continue;
    g.fillStyle = p; g.fillRect(x * S - 1, y * S - 1, S + 2, S + 2);
  }
  const forma = new Path2D(), q = S / K;
  for (const [i, j] of c.pieni) forma.rect(i * q - .5, j * q - .5, q + 1, q + 1);
  for (const poly of c.parziali) { poly.forEach(([x, y], k) => k ? forma.lineTo(x * q, y * q) : forma.moveTo(x * q, y * q)); forma.closePath(); }
  const linea = new Path2D();
  for (const l of c.linee) l.forEach(([x, y], k) => k ? linea.lineTo(x * S, y * S) : linea.moveTo(x * S, y * S));
  // 2. ombra della parete sul pavimento della grotta
  g.save(); g.lineJoin = g.lineCap = 'round';
  g.filter = `blur(${S * .22}px)`; g.strokeStyle = 'rgba(8,5,3,.75)'; g.lineWidth = S * .9; g.stroke(linea);
  g.filter = 'none'; g.restore();
  // 3. roccia piena dentro il contorno, con la sua illustrazione
  const idR = piuComune(ter.filter(roccia)), pr = trama(g, idR, n);
  g.fillStyle = pr || '#2a2622'; g.fill(forma);
  // 4. parete dipinta (tavole GW, img/pareti/<tipo>.webp): la striscia srotolata lungo il contorno, roccia verso
  // la massa e piede verso la grotta. Il tipo è quello della grotta (sc.grotta) o, se manca, quello della sua roccia.
  const T = TIPI_GROTTA.find(t => t.id === sc.grotta) || TIPI_GROTTA.find(t => t.roc === idR) || TIPI_GROTTA[0];
  // la parete si può scegliere a parte (sc.pareteGrotta), indipendente dal pavimento e dalla roccia
  const striscia = immagini.pareti?.[sc.pareteGrotta] || immagini.pareti?.[T.parete || T.id];
  if (striscia) { pareteDipinta(g, c.linee, striscia, S, sc); return t; }
  // senza tavola: una fascia della stessa roccia lungo il bordo, più chiara in cima e scura al piede
  g.save(); g.lineJoin = g.lineCap = 'round';
  g.clip(forma);
  g.filter = `blur(${S * .12}px)`;
  g.strokeStyle = 'rgba(255,240,215,.16)'; g.lineWidth = S * .55; g.stroke(linea);
  g.strokeStyle = 'rgba(10,7,4,.55)'; g.lineWidth = S * .16; g.stroke(linea);
  g.filter = 'none'; g.restore();
  return t;
}

// La striscia srotolata a fettine lungo ogni linea del contorno, girata in modo che la roccia stia dalla parte della massa.
// La cima della striscia è tagliata dritta: sfumata, così si fonde con la roccia piena.
const sfumate = new Map();
function sfumata(img) {
  if (sfumate.has(img)) return sfumate.get(img);
  const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
  const q = c.getContext('2d'); q.drawImage(img, 0, 0);
  const gr = q.createLinearGradient(0, 0, 0, img.height * .4); gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  q.globalCompositeOperation = 'destination-out'; q.fillStyle = gr; q.fillRect(0, 0, img.width, img.height * .4);
  sfumate.set(img, c); return c;
}
function pareteDipinta(g, linee, img, S, sc) {
  img = sfumata(img);
  const { w, h } = sc.griglia, pieno = (x, y) => { const X = Math.floor(x), Y = Math.floor(y); return X < 0 || Y < 0 || X >= w || Y >= h || roccia(sc.terreno[Y * w + X]); };
  const H = S * .95, ds = S * .06, k = H / img.height, sw = Math.max(1, ds * 1.8 / k);
  g.save(); g.shadowColor = 'rgba(0,0,0,.55)'; g.shadowBlur = S * .15; g.shadowOffsetY = S * .05;
  let ox = 0;
  for (let l of linee) {
    if (l.length < 2) continue;
    // da che parte è la roccia: a sinistra del verso di percorrenza (y verso il basso) la striscia mette la sua cima
    let sx = 0, n = 0;
    for (let i = 0; i + 1 < l.length; i++) { const [ax, ay] = l[i], [bx, by] = l[i + 1], L = Math.hypot(bx - ax, by - ay) || 1, mx = (ax + bx) / 2, my = (ay + by) / 2;
      sx += pieno(mx + (by - ay) / L * .45, my - (bx - ax) / L * .45) ? 1 : -1; n++; }
    if (sx < 0) l = [...l].reverse();
    // punti fitti lungo la linea, con la direzione media dei vicini: le fettine seguono le curve senza scalini
    const pts = [];
    for (let i = 0; i + 1 < l.length; i++) {
      const [ax, ay] = l[i], [bx, by] = l[i + 1], passi = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) * S / ds));
      for (let j = 0; j < passi; j++) pts.push([(ax + (bx - ax) * j / passi) * S, (ay + (by - ay) * j / passi) * S]);
    }
    pts.push([l[l.length - 1][0] * S, l[l.length - 1][1] * S]);
    let s = 0;
    for (let i = 0; i < pts.length; i++) {
      if (i) s += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
      const A = pts[Math.max(0, i - 5)], B = pts[Math.min(pts.length - 1, i + 5)], ang = Math.atan2(B[1] - A[1], B[0] - A[0]);
      const src = Math.min(img.width - sw, (ox + s / k) % img.width);
      g.save(); g.translate(pts[i][0], pts[i][1]); g.rotate(ang); g.drawImage(img, src, 0, sw, img.height, -ds * .9, -H * .62, ds * 1.8, H); g.restore();
    }
    ox += 397;
  }
  g.restore();
}

// ---------- Tipi di grotta e generatore ----------
// pav = pavimento, roc = roccia, chiazze = secondo pavimento a macchie, arredi / luci = oggetti sparsi.
// pareti dipinte disponibili (img/pareti/<id>.webp), sceglibili a parte nel Suolo → Grotta
export const PARETI_GROTTA = [['umida', 'Umida'], ['calcarea', 'Calcare'], ['cristalli', 'Cristalli'], ['ghiaccio', 'Ghiaccio'], ['lava', 'Lava'], ['funghi', 'Funghi'], ['ossa', 'Ossa'], ['miniera', 'Miniera']];
export const TIPI_GROTTA = [
  { id: 'umida', nome: 'Grotta umida', pav: 190, roc: 5, chiazze: 346, arredi: ['stalagmiti-gruppo', 'stalagmite-grande', 'stalagmite', 'massi-grotta', 'roccia-grotta', 'pozza-grotta'], grandi: ['laghetto-grotta'], luci: ['fungo-luminoso'] },
  { id: 'calcarea', nome: 'Calcare', pav: 192, roc: 202, chiazze: 191, arredi: ['stalagmiti-gruppo', 'stalagmite-grande', 'stalagmite', 'massi-grotta', 'pozza-grotta'], grandi: ['laghetto-grotta'], luci: [] },
  { id: 'cristalli', nome: 'Grotta di cristalli', pav: 348, roc: 207, chiazze: 197, arredi: ['cristalli-verdi', 'cristalli-bianchi', 'cristalli', 'colonna-cristallo', 'massi-grotta'], grandi: ['pozza-cristallo', 'cristallo-blu-grande'], luci: ['cristallo-luminoso'] },
  { id: 'ghiaccio', nome: 'Ghiaccio', pav: 194, roc: 205, chiazze: 17, arredi: ['cristalli-ghiaccio-grotta', 'stalagmite-ghiaccio', 'cristalli-ghiaccio', 'massi-grotta'], grandi: [], luci: [] },
  { id: 'lava', nome: 'Lava', pav: 351, roc: 206, chiazze: 186, arredi: ['cristalli-fuoco', 'cristalli-rossi', 'massi-grotta', 'roccia-grotta'], grandi: ['pozza-lava'], luci: ['pozza-lava'] },
  { id: 'funghi', nome: 'Funghi giganti', pav: 190, roc: 5, chiazze: 196, arredi: ['funghi-grotta-grandi', 'fungo-gigante-viola', 'fungo-gigante-blu', 'funghi-trombetta', 'massi-grotta'], grandi: ['laghetto-grotta'], luci: ['fungo-luminoso', 'lanterna-funghi'] },
  { id: 'ossa', nome: 'Tana con ossa', pav: 349, roc: 5, chiazze: 193, arredi: ['ossa-grotta', 'massi-grotta', 'stalagmite', 'ragnatela'], grandi: [], luci: [] },
  { id: 'miniera', nome: 'Miniera', pav: 350, roc: 202, chiazze: 15, arredi: ['carrello-vuoto', 'carrello-oro', 'carrello-gemme', 'massi-grotta', 'binari-fine'], grandi: [], luci: ['lanterna'] },
];
export const tipoGrotta = id => TIPI_GROTTA.find(t => t.id === id) || TIPI_GROTTA[0];

function casuale(seme) { let a = (seme >>> 0) || 1; return () => { a ^= a << 13; a ^= a >>> 17; a ^= a << 5; return (a >>> 0) / 4294967296; }; }

// Genera una grotta che riempie la mappa: misura 0.35 / 0.5 / 0.62 = parte scavata, cunicoli 0 / 1 / 2, ingresso sì o no.
// Scrive terreno, oggetti (toglie quelli di grotte generate prima, segnati o.grotta), luce del giorno all'ingresso, ambiente buio.
export function generaGrotta(sc, { tipo = 'umida', misura = .5, cunicoli = 1, ingresso = true, seme = Date.now() } = {}) {
  const T = tipoGrotta(tipo), R = casuale(seme), { w, h } = sc.griglia, N = w * h;
  let m = new Uint8Array(N); // 1 = roccia
  const bordo = (x, y) => x <= 0 || y <= 0 || x >= w - 1 || y >= h - 1;
  for (let i = 0; i < N; i++) m[i] = bordo(i % w, Math.floor(i / w)) || R() > misura + .07 ? 1 : 0;
  // automa cellulare: le caselle con tante rocce intorno diventano roccia
  for (let giro = 0; giro < 5; giro++) {
    const n = new Uint8Array(N);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (bordo(x, y)) { n[y * w + x] = 1; continue; }
      let r = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) r += m[(y + dy) * w + x + dx];
      n[y * w + x] = r >= 5 || (giro < 2 && r <= 1) ? 1 : 0;
      if (giro >= 2 && r <= 1) n[y * w + x] = 0;
    }
    m = n;
  }
  // stanze separate: si collegano con un cunicolo alla più grande; quelle minuscole si chiudono
  const regioni = () => {
    const lab = new Int32Array(N).fill(-1), out = [];
    for (let i = 0; i < N; i++) if (!m[i] && lab[i] < 0) {
      const q = [i], celle = []; lab[i] = out.length;
      while (q.length) { const c = q.pop(); celle.push(c); const x = c % w, y = Math.floor(c / w);
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + dx, Y = y + dy, j = Y * w + X; if (X >= 0 && Y >= 0 && X < w && Y < h && !m[j] && lab[j] < 0) { lab[j] = out.length; q.push(j); } } }
      out.push(celle);
    }
    return out.sort((a, b) => b.length - a.length);
  };
  const scava = (a, b, larg) => { // cunicolo un po' storto da a a b (indici di casella)
    let x = a % w, y = Math.floor(a / w); const bx = b % w, by = Math.floor(b / w);
    for (let passi = 0; passi < w * h && (x !== bx || y !== by); passi++) {
      if (R() < .65) { if (Math.abs(bx - x) > Math.abs(by - y)) x += Math.sign(bx - x); else y += Math.sign(by - y); }
      else { if (R() < .5) x += R() < .5 ? -1 : 1; else y += R() < .5 ? -1 : 1; }
      x = Math.max(1, Math.min(w - 2, x)); y = Math.max(1, Math.min(h - 2, y));
      for (let dy = 0; dy < larg; dy++) for (let dx = 0; dx < larg; dx++) if (!bordo(x + dx, y + dy)) m[(y + dy) * w + x + dx] = 0;
    }
  };
  let reg = regioni();
  for (const r of reg.slice(1)) if (r.length < 6) r.forEach(i => { m[i] = 1; });
  reg = regioni();
  const centro = r => r[Math.floor(R() * r.length)];
  for (const r of reg.slice(1)) scava(centro(r), centro(reg[0]), cunicoli > 1 ? 2 : 1);
  // cunicoli in più: anelli fra punti lontani della grotta
  for (let k = 0; k < cunicoli; k++) { reg = regioni(); if (reg[0]) scava(centro(reg[0]), centro(reg[0]), 1 + (R() < .3)); }
  reg = regioni(); const grotta = reg[0] || [];
  // ingresso: un cunicolo fino al bordo della mappa più vicino, con la luce del giorno che entra
  let porta = null;
  if (ingresso && grotta.length) {
    const lati = [[1, Math.floor(h / 2)], [w - 2, Math.floor(h / 2)], [Math.floor(w / 2), 1], [Math.floor(w / 2), h - 2]];
    const [lx, ly] = lati[Math.floor(R() * 4)];
    let best = grotta[0], bd = Infinity; for (const i of grotta) { const d = Math.hypot(i % w - lx, Math.floor(i / w) - ly); if (d < bd) { bd = d; best = i; } }
    scava(best, ly * w + lx, 2);
    const ex = lx <= 1 ? 0 : lx >= w - 2 ? w - 1 : lx, ey = ly <= 1 ? 0 : ly >= h - 2 ? h - 1 : ly;
    for (let d = -1; d <= 1; d++) { const X = ex === lx ? ex + d : ex, Y = ey === ly ? ey + d : ey; if (X >= 0 && Y >= 0 && X < w && Y < h) m[Y * w + X] = 0; }
    porta = { x: ex + .5, y: ey + .5 };
  }
  // terreno: pavimento, chiazze del secondo pavimento, roccia
  sc.terreno = Array.from(m, v => v ? T.roc : T.pav);
  const nC = 2 + Math.floor(R() * 3);
  for (let k = 0; k < nC; k++) { const c = centro(grotta.length ? grotta : [0]), cx = c % w, cy = Math.floor(c / w), r = 1.2 + R() * 2.2;
    for (let y = Math.floor(cy - r); y <= cy + r; y++) for (let x = Math.floor(cx - r); x <= cx + r; x++) if (x >= 0 && y >= 0 && x < w && y < h && !m[y * w + x] && Math.hypot(x - cx, y - cy) + R() * .8 < r) sc.terreno[y * w + x] = T.chiazze; }
  // oggetti: via quelli delle grotte di prima; arredi vicino alle pareti, qualcosa di grande al centro, poche luci
  sc.oggetti = sc.oggetti.filter(o => !o.grotta);
  const libere = grotta.filter(i => !m[i]), vicinoParete = i => { const x = i % w, y = Math.floor(i / w); let r = 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) r += m[(y + dy) * w + x + dx] || 0; return r; };
  const occupate = new Set(), metti = (tipo, i, scala = 1) => { if (!tipo || i == null || occupate.has(i)) return; occupate.add(i);
    sc.oggetti.push({ id: uid(), tipo, x: i % w + .2 + R() * .6, y: Math.floor(i / w) + .2 + R() * .6, rot: Math.floor(R() * 8) * 45, scala: +(scala * (.85 + R() * .3)).toFixed(2), grotta: true }); };
  const presso = libere.filter(i => vicinoParete(i) >= 1), mezzo = libere.filter(i => vicinoParete(i) === 0);
  const quanti = Math.round(libere.length / 9);
  for (let k = 0; k < quanti; k++) { const l = R() < .75 && presso.length ? presso : libere; metti(T.arredi[Math.floor(R() * T.arredi.length)], l[Math.floor(R() * l.length)]); }
  for (let k = 0; k < Math.min(2, Math.floor(mezzo.length / 30)); k++) if (T.grandi.length) metti(T.grandi[Math.floor(R() * T.grandi.length)], mezzo[Math.floor(R() * mezzo.length)], 1.4);
  for (let k = 0; k < Math.max(T.luci.length ? 2 : 0, Math.round(libere.length / 45)); k++) if (T.luci.length) metti(T.luci[Math.floor(R() * T.luci.length)], libere[Math.floor(R() * libere.length)]);
  // luce del giorno dall'ingresso: una luce diurna sulla soglia, fermata dalle pareti come le altre luci
  sc.zone = (sc.zone || []).filter(z => !z.grotta);
  if (porta) sc.oggetti.push({ id: uid(), tipo: 'punto-luce', x: porta.x, y: porta.y, rot: 0, scala: 1, grotta: true, luce: { tipo: 'diurna', intensa: 3, fioca: 5 } });
  sc.ambiente = 'buio'; sc.grotta = T.id;
  return { scavate: libere.length, ingresso: !!porta };
}
