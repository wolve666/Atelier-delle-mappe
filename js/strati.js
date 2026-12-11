// Atelier · livelli disegnati una volta e tenuti pronti: pittura, tracciati, strutture.
import { MATERIALI, APERTURE, TRACCIATI } from '../ponte/scena.js';
import { CELLA, rng, immagini, motivoTrama } from './render.js';
import { campiona, segmenti, posaApertura } from './geometria.js';

const S = CELLA;
const tela = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };

// ---------- Colori ----------
const hex = c => { const n = parseInt(c.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
export const mescola = (c, k) => { // k > 0 schiarisce, k < 0 scurisce
  const [r, g, b] = hex(c), t = k > 0 ? 255 : 0, a = Math.abs(k);
  return `rgb(${Math.round(r + (t - r) * a)},${Math.round(g + (t - g) * a)},${Math.round(b + (t - b) * a)})`;
};
const rgba = (c, a) => { const [r, g, b] = hex(c); return `rgba(${r},${g},${b},${a})`; };

// ---------- Pittura (aerografo) ----------
// Piena risoluzione: i rivestimenti (sentieri, ciottoli…) devono restare nitidi.
export const RP = 1;
const timbri = new Map();
function timbro(colore, raggio, morbidezza) {
  const k = `${colore}|${raggio}|${morbidezza}`; if (timbri.has(k)) return timbri.get(k);
  const r = Math.max(2, raggio * S * RP), c = tela(2 * r, 2 * r), g = c.getContext('2d');
  const gr = g.createRadialGradient(r, r, 0, r, r, r);
  gr.addColorStop(0, rgba(colore, 1)); gr.addColorStop(Math.max(0, 1 - morbidezza) * .95, rgba(colore, 1)); gr.addColorStop(1, rgba(colore, 0));
  g.fillStyle = gr; g.fillRect(0, 0, 2 * r, 2 * r); timbri.set(k, c); return c;
}
export function tracciaPittura(g, t, da = 0) {
  const tb = timbro(t.gomma ? '#000000' : t.colore, t.raggio, t.morbidezza), r = tb.width / 2, passo = Math.max(.05, t.raggio * .25);
  g.save(); g.globalCompositeOperation = t.gomma ? 'destination-out' : 'source-over'; g.globalAlpha = t.opacita;
  const pts = t.punti.length === 1 ? [{ x: t.punti[0][0], y: t.punti[0][1] }] : campiona(t.punti.slice(Math.max(0, da - 1)), passo);
  const img = t.trama && !t.gomma && immagini.trame[t.trama];
  if (!img) { for (const p of pts) g.drawImage(tb, p.x * S * RP - r, p.y * S * RP - r); g.restore(); return; }
  // Rivestimento: la pennellata fa da maschera morbida e dentro si vede l'illustrazione,
  // allineata al mondo, così tratti diversi si uniscono senza cuciture.
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of pts) { x0 = Math.min(x0, p.x * S * RP - r); y0 = Math.min(y0, p.y * S * RP - r); x1 = Math.max(x1, p.x * S * RP + r); y1 = Math.max(y1, p.y * S * RP + r); }
  x0 = Math.floor(x0); y0 = Math.floor(y0);
  const c = tela(x1 - x0 + 1, y1 - y0 + 1), q = c.getContext('2d');
  for (const p of pts) q.drawImage(tb, p.x * S * RP - r - x0, p.y * S * RP - r - y0);
  q.globalCompositeOperation = 'source-in';
  q.fillStyle = motivoTrama(q, img, new DOMMatrix().translate(-x0, -y0).scale(RP, RP)); q.fillRect(0, 0, c.width, c.height);
  g.drawImage(c, x0, y0);
  g.restore();
}
export function disegnaPittura(sc) {
  const c = tela(sc.griglia.w * S * RP, sc.griglia.h * S * RP), g = c.getContext('2d');
  for (const t of sc.pittura) tracciaPittura(g, t);
  return c;
}

// ---------- Tracciati ----------
// Tutto illustrato: i sentieri sono strisce del loro rivestimento con i bordi sfumati,
// muretti, staccionate e siepi sono pezzi disegnati posati uno dopo l'altro lungo la linea.
const INFO_TR = Object.fromEntries(TRACCIATI.map(t => [t.tipo, t]));
const PEZZI = { muretto: 'pietra-muretto', siepe: 'cespuglio-siepe', staccionata: 'asse-staccionata' };

function striscia(g, t, img, L) {
  // riquadro del tracciato, in pixel del mondo
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of t.punti) { x0 = Math.min(x0, x * S); y0 = Math.min(y0, y * S); x1 = Math.max(x1, x * S); y1 = Math.max(y1, y * S); }
  const pad = Math.ceil(L), bx = Math.floor(x0 - pad), by = Math.floor(y0 - pad);
  const c = tela(x1 - x0 + 2 * pad, y1 - y0 + 2 * pad), q = c.getContext('2d');
  const linea = () => { q.beginPath(); t.punti.forEach((p, i) => i ? q.lineTo(p[0] * S - bx, p[1] * S - by) : q.moveTo(p[0] * S - bx, p[1] * S - by)); };
  q.lineCap = 'round'; q.lineJoin = 'round';
  const netto = INFO_TR[t.tipo]?.netto;
  // maschera: bordo morbido e un po' irregolare
  q.filter = `blur(${netto ? 1 : L * .08}px)`; linea(); q.strokeStyle = '#fff'; q.lineWidth = netto ? L : L * .9; q.stroke(); q.filter = 'none';
  if (!netto) { // sbavature sui bordi, come terra calpestata
    const R = rng(t.seme || 1); q.fillStyle = '#fff';
    for (const p of campiona(t.punti, .3)) { const o = (R() < .5 ? -1 : 1) * L * (.32 + R() * .14); q.filter = `blur(${L * .06}px)`; q.beginPath(); q.ellipse(p.x * S - Math.sin(p.ang) * o - bx, p.y * S + Math.cos(p.ang) * o - by, L * (.1 + R() * .12), L * (.07 + R() * .08), p.ang, 0, 7); q.fill(); }
    q.filter = 'none';
  }
  q.globalCompositeOperation = 'source-in';
  if (netto) { // assi di legno: per ogni tratto le assi girano di traverso
    const segs = t.punti.slice(1).map((p, i) => [t.punti[i], p]);
    const piena = tela(c.width, c.height), pq = piena.getContext('2d'); pq.lineCap = 'butt'; pq.lineJoin = 'round';
    for (const [a, b] of segs) {
      const ang = Math.atan2(b[1] - a[1], b[0] - a[0]) + Math.PI / 2;
      pq.strokeStyle = motivoTrama(pq, img, new DOMMatrix().translate(-bx, -by).rotate(ang * 180 / Math.PI));
      pq.lineWidth = L; pq.beginPath(); pq.moveTo(a[0] * S - bx, a[1] * S - by); pq.lineTo(b[0] * S - bx, b[1] * S - by); pq.stroke();
    }
    q.drawImage(piena, 0, 0);
  } else { q.fillStyle = motivoTrama(q, img, new DOMMatrix().translate(-bx, -by)); q.fillRect(0, 0, c.width, c.height); }
  // velo d'ombra lungo i bordi: il sentiero sta "dentro" il terreno
  g.save(); g.globalAlpha = .35; g.filter = `blur(${L * .1}px)`; g.lineCap = 'round'; g.lineJoin = 'round';
  g.beginPath(); t.punti.forEach((p, i) => i ? g.lineTo(p[0] * S, p[1] * S) : g.moveTo(p[0] * S, p[1] * S));
  g.strokeStyle = 'rgba(25,18,10,1)'; g.lineWidth = L * .98; g.stroke(); g.restore();
  g.drawImage(c, bx, by);
}

function pezzi(g, t, img, L, tipo) {
  const r = ritaglio(img), R = rng(t.seme || 1);
  const lungo = r.ruota ? r.h : r.w, largo = r.ruota ? r.w : r.h;
  // misura dei pezzi: la larghezza del tracciato decide quanto sono spessi
  const spess = tipo === 'staccionata' ? Math.max(L, S * .3) : L * 1.05, lung = spess * lungo / largo;
  const passo = tipo === 'muretto' ? lung * .62 : lung * .9;
  g.save(); g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = spess * .25; g.shadowOffsetX = spess * .1; g.shadowOffsetY = spess * .15;
  const disegna = (x, y, ang, k = 1, flip = 1) => {
    g.save(); g.translate(x, y); g.rotate(ang + (r.ruota ? Math.PI / 2 : 0)); g.scale(flip, 1);
    const W = (r.ruota ? spess : lung) * k, H = (r.ruota ? lung : spess) * k;
    g.drawImage(img, r.x, r.y, r.w, r.h, -W / 2, -H / 2, W, H); g.restore();
  };
  for (const p of campiona(t.punti, passo / S)) {
    if (tipo === 'muretto') disegna(p.x * S, p.y * S, p.ang + (R() - .5) * .35, .85 + R() * .3, R() < .5 ? -1 : 1);
    else disegna(p.x * S + Math.cos(p.ang) * passo / 2, p.y * S + Math.sin(p.ang) * passo / 2, p.ang, 1, R() < .5 ? -1 : 1);
  }
  // staccionata: un paletto a ogni giunto
  const pal = tipo === 'staccionata' && immagini.oggetti.paletto?.[0];
  if (pal) for (const p of campiona(t.punti, passo / S)) { const d = spess * 1.05; g.drawImage(pal, p.x * S - d / 2, p.y * S - d / 2, d, d); }
  g.restore();
}

export function disegnaTracciato(g, t) {
  const L = (t.larghezza || 1) * S, info = INFO_TR[t.tipo];
  if (info?.disegno) { const img = immagini.trame[info.disegno]; if (img) striscia(g, t, img, L); return; }
  const img = immagini.oggetti[PEZZI[t.tipo]]?.[0];
  if (img) pezzi(g, t, img, L, t.tipo);
}
export function disegnaTracciati(sc) {
  const c = tela(sc.griglia.w * S, sc.griglia.h * S), g = c.getContext('2d');
  for (const t of sc.tracciati) if (t.punti.length > 1) disegnaTracciato(g, t);
  return c;
}

// ---------- Strutture: muri e aperture ----------
const motivi = new Map();
// colori di partenza delle versioni precedenti: valgono come "nessuna tinta"
const VECCHI_COLORI = new Set(['#8d857b', '#9a5a3c', '#7a5230', '#cdbf9f', '#5a534c', '#6b5238']);
function motivoMuro(g, materiale, colore) {
  const k = materiale + colore; if (motivi.has(k)) return motivi.get(k);
  const info = MATERIALI.find(m => m.id === materiale), img = immagini.materiali?.[info?.disegno || materiale] || immagini.materiali?.pietra;
  if (!img) return colore; // immagine non ancora caricata
  const N = 256, c = tela(N, N), x = c.getContext('2d');
  x.drawImage(img, 0, 0, N, N);
  // tinta scelta dal master: si colora l'illustrazione, senza ridisegnarla
  if (colore && colore !== info?.colore && !VECCHI_COLORI.has(colore)) { x.globalCompositeOperation = 'color'; x.globalAlpha = .7; x.fillStyle = colore; x.fillRect(0, 0, N, N); }
  const m = g.createPattern(c, 'repeat'); m.setTransform(new DOMMatrix().scale(.25, .25));
  motivi.set(k, m); return m;
}
export const svuotaMotivi = () => motivi.clear();

const MARGINE = 1; // caselle oltre il bordo, per i muri sul perimetro
// illustrazione usata quando la porta non ne ha scelta una dal cassetto
const DISEGNO_APERTURA = { porta: 'porta', doppia: 'porta-doppia', cancello: 'cancello', finestra: 'finestra', arco: 'arco', segreta: 'porta-segreta' };
const perApertura = t => APERTURE.find(a => a.tipo === t) || APERTURE[0];

// disegna i muri su un livello trasparente; vistaMaster mostra i passaggi segreti
export function disegnaMuri(sc, vistaMaster = true) {
  const { w, h } = sc.griglia, c = tela((w + 2 * MARGINE) * S, (h + 2 * MARGINE) * S), g = c.getContext('2d');
  g.translate(MARGINE * S, MARGINE * S);
  g.lineJoin = 'miter'; g.miterLimit = 3;
  const tracciaMuro = m => { const p = new Path2D(); m.punti.forEach((v, i) => i ? p.lineTo(v[0] * S, v[1] * S) : p.moveTo(v[0] * S, v[1] * S)); if (m.chiuso) p.closePath(); return p; };
  for (const m of sc.muri) {
    if (m.punti.length < 2) continue;
    const sp = (m.spessore || .25) * S, p = tracciaMuro(m);
    g.lineCap = m.chiuso ? 'butt' : 'square';
    g.strokeStyle = '#1c140e'; g.lineWidth = sp + 4; g.stroke(p);
    g.strokeStyle = motivoMuro(g, m.materiale || 'pietra', m.colore || '#8d857b'); g.lineWidth = sp; g.stroke(p);
    // tratti con materiale o colore propri
    segmenti(m).forEach(([a, b], i) => {
      const t = m.tratti?.[i]; if (!t) return;
      g.save(); g.lineCap = 'butt';
      const q = new Path2D(); q.moveTo(a.x * S, a.y * S); q.lineTo(b.x * S, b.y * S);
      g.strokeStyle = motivoMuro(g, t.materiale || m.materiale, t.colore || m.colore); g.lineWidth = sp; g.stroke(q); g.restore();
    });
  }
  // aperture: si buca il muro, poi si disegna la porta o la finestra
  for (const ap of sc.aperture) {
    const m = sc.muri.find(x => x.id === ap.muro); if (!m) continue;
    const pos = posaApertura(m, ap); if (!pos) continue;
    const sp = (m.spessore || .25) * S, hw = (ap.larghezza || 1) * S / 2, info = perApertura(ap.tipo);
    g.save(); g.translate(pos.x * S, pos.y * S); g.rotate(pos.ang);
    if (info.segreta && !ap.aperta) {
      if (vistaMaster) { g.setLineDash([6, 5]); g.strokeStyle = 'rgba(224,180,90,.9)'; g.lineWidth = 2; g.strokeRect(-hw, -sp / 2 - 3, 2 * hw, sp + 6); }
      g.restore(); continue;
    }
    g.globalCompositeOperation = 'destination-out'; g.fillRect(-hw, -sp / 2 - 3, 2 * hw, sp + 6);
    g.globalCompositeOperation = 'source-over';
    const dis = immagini.oggetti[ap.disegno]?.[0] || immagini.oggetti[DISEGNO_APERTURA[ap.tipo]]?.[0];
    if (dis) { disegnaApertura(g, dis, ap, hw, sp); stipite0(g, m, sp, -hw); stipite0(g, m, sp, hw); }
    g.restore();
  }
  return { tela: c, margine: MARGINE };
}

// Porta o finestra disegnata: l'illustrazione (ritagliata dai margini trasparenti) riempie il varco.
const ritagli = new WeakMap();
function ritaglio(img) {
  if (ritagli.has(img)) return ritagli.get(img);
  const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
  const g = c.getContext('2d'); g.drawImage(img, 0, 0); const d = g.getImageData(0, 0, c.width, c.height).data;
  let x0 = c.width, y0 = c.height, x1 = 0, y1 = 0;
  for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3] > 40) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  let r = x1 > x0 ? { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 } : { x: 0, y: 0, w: img.width, h: img.height };
  if (r.h > r.w) r = { ...r, ruota: true }; // disegnata in verticale: la giriamo lungo il muro
  ritagli.set(img, r); return r;
}
function disegnaApertura(g, img, ap, hw, sp) {
  const r = ritaglio(img), lung = 2 * hw, lato = r.ruota ? r.w : r.h, base = r.ruota ? r.h : r.w, spess = Math.max(sp * 1.1, Math.min(lung * lato / base, sp * 2.2));
  g.save();
  if (ap.aperta && !/finestra|arco/.test(ap.tipo)) { g.translate(-hw, 0); g.rotate(-1.2 * (ap.verso || 1)); g.translate(hw, 0); }
  if (r.ruota) g.rotate(Math.PI / 2);
  const W = r.ruota ? spess : lung, H = r.ruota ? lung : spess;
  g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = 6; g.shadowOffsetY = 2;
  g.drawImage(img, r.x, r.y, r.w, r.h, -W / 2, -H / 2, W, H);
  g.restore();
}
function stipite0(g, m, sp, x0) { g.fillStyle = '#1c140e'; g.fillRect(x0 - 3, -sp / 2 - 2, 6, sp + 4); g.fillStyle = mescola(m.colore || '#8d857b', .1); g.fillRect(x0 - 1.5, -sp / 2, 3, sp); }
