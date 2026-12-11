// Atelier · livelli disegnati una volta e tenuti pronti: pittura, tracciati, strutture.
import { MATERIALI, APERTURE } from '../ponte/scena.js';
import { CELLA, rng, immagini, motivoTerreno } from './render.js';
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
// Mezza risoluzione: il colore è morbido e la memoria resta bassa anche su mappe grandi.
export const RP = 0.5;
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
  for (const p of pts) g.drawImage(tb, p.x * S * RP - r, p.y * S * RP - r);
  g.restore();
}
export function disegnaPittura(sc) {
  const c = tela(sc.griglia.w * S * RP, sc.griglia.h * S * RP), g = c.getContext('2d');
  for (const t of sc.pittura) tracciaPittura(g, t);
  return c;
}

// ---------- Tracciati ----------
function pietra(g, R, x, y, r, base) {
  const lati = 6 + Math.floor(R() * 3);
  g.beginPath();
  for (let i = 0; i < lati; i++) { const a = i / lati * Math.PI * 2 + R() * .3, d = r * (.75 + R() * .25); i ? g.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d * .85) : g.moveTo(x + Math.cos(a) * d, y + Math.sin(a) * d * .85); }
  g.closePath();
  g.fillStyle = mescola(base, (R() - .5) * .35); g.fill();
  g.strokeStyle = 'rgba(25,20,16,.85)'; g.lineWidth = 1.6; g.stroke();
  g.fillStyle = 'rgba(255,255,255,.13)'; g.beginPath(); g.arc(x - r * .25, y - r * .25, r * .35, 0, 7); g.fill();
}
export function disegnaTracciato(g, t) {
  const R = rng(t.seme || 1), L = (t.larghezza || 1) * S;
  const linea = () => { g.beginPath(); t.punti.forEach((p, i) => i ? g.lineTo(p[0] * S, p[1] * S) : g.moveTo(p[0] * S, p[1] * S)); };
  g.save(); g.lineCap = 'round'; g.lineJoin = 'round';
  switch (t.tipo) {
    case 'sentiero': {
      linea(); g.strokeStyle = motivoTerreno(g, 6); g.globalAlpha = .55; g.lineWidth = L * 1.25; g.stroke();
      g.globalAlpha = 1; g.lineWidth = L; g.stroke();
      for (const p of campiona(t.punti, .35)) { const o = (R() - .5) * L * .8; g.fillStyle = `rgba(${R() < .5 ? '90,75,60' : '140,125,105'},.8)`; g.beginPath(); g.arc(p.x * S - Math.sin(p.ang) * o, p.y * S + Math.cos(p.ang) * o, 1.5 + R() * 2.5, 0, 7); g.fill(); }
      break; }
    case 'ciottolato': {
      linea(); g.strokeStyle = '#4a443d'; g.lineWidth = L; g.stroke();
      const passo = .2;
      for (const p of campiona(t.punti, passo)) for (let o = -L / 2 + 6; o <= L / 2 - 6; o += passo * S) {
        const x = p.x * S - Math.sin(p.ang) * (o + (R() - .5) * 4), y = p.y * S + Math.cos(p.ang) * (o + (R() - .5) * 4);
        g.fillStyle = mescola('#8a8176', (R() - .5) * .4); g.beginPath(); g.ellipse(x, y, 5 + R() * 2.5, 4 + R() * 2, p.ang + R(), 0, 7); g.fill();
        g.strokeStyle = 'rgba(30,26,22,.7)'; g.lineWidth = 1; g.stroke();
      }
      break; }
    case 'muretto': {
      g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = 6; g.shadowOffsetX = 2; g.shadowOffsetY = 3;
      linea(); g.strokeStyle = 'rgba(40,34,28,.9)'; g.lineWidth = L * .8; g.stroke(); g.shadowColor = 'transparent';
      for (const fila of [-.2, .2]) for (const p of campiona(t.punti, .3)) {
        const o = fila * L + (R() - .5) * 3, sp = fila > 0 ? .13 * S : 0;
        pietra(g, R, p.x * S - Math.sin(p.ang) * o + Math.cos(p.ang) * sp, p.y * S + Math.cos(p.ang) * o + Math.sin(p.ang) * sp, L * (.34 + R() * .1), '#8b8378');
      }
      break; }
    case 'staccionata': {
      linea(); g.strokeStyle = '#3a2513'; g.lineWidth = 6; g.stroke(); g.strokeStyle = '#8a5d34'; g.lineWidth = 3.5; g.stroke();
      g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = 4; g.shadowOffsetX = 2; g.shadowOffsetY = 2;
      for (const p of campiona(t.punti, 1)) { g.fillStyle = '#5a3a1e'; g.fillRect(p.x * S - 5, p.y * S - 5, 10, 10); g.strokeStyle = '#2a190b'; g.lineWidth = 1.5; g.strokeRect(p.x * S - 5, p.y * S - 5, 10, 10); }
      break; }
    case 'siepe': {
      g.shadowColor = 'rgba(0,0,0,.45)'; g.shadowBlur = 8; g.shadowOffsetX = 3; g.shadowOffsetY = 4;
      for (const p of campiona(t.punti, .28)) { g.fillStyle = mescola('#3f6a2a', (R() - .5) * .25); g.beginPath(); g.arc(p.x * S + (R() - .5) * 6, p.y * S + (R() - .5) * 6, L * (.38 + R() * .14), 0, 7); g.fill(); }
      g.shadowColor = 'transparent';
      for (const p of campiona(t.punti, .2)) { g.fillStyle = 'rgba(150,200,100,.18)'; g.beginPath(); g.arc(p.x * S - L * .12 + (R() - .5) * 8, p.y * S - L * .12 + (R() - .5) * 8, L * .14, 0, 7); g.fill(); }
      break; }
  }
  g.restore();
}
export function disegnaTracciati(sc) {
  const c = tela(sc.griglia.w * S, sc.griglia.h * S), g = c.getContext('2d');
  for (const t of sc.tracciati) if (t.punti.length > 1) disegnaTracciato(g, t);
  return c;
}

// ---------- Strutture: muri e aperture ----------
const motivi = new Map();
function motivoMuro(g, materiale, colore) {
  const k = materiale + colore; if (motivi.has(k)) return motivi.get(k);
  const img = immagini.materiali?.[materiale], N = 128;
  const c = tela(N, N), x = c.getContext('2d'), R = rng(materiale.length * 31 + 7);
  if (img) {
    x.drawImage(img, 0, 0, N, N);
    const base = MATERIALI.find(m => m.id === materiale)?.colore;
    if (colore !== base) { x.globalCompositeOperation = 'color'; x.globalAlpha = .7; x.fillStyle = colore; x.fillRect(0, 0, N, N); }
  } else {
    x.fillStyle = mescola(colore, -.35); x.fillRect(0, 0, N, N);
    if (materiale === 'pietra') {
      for (let y = 0; y < N; y += 16) for (let xx = (y / 16) % 2 ? -10 : 0; xx < N; xx += 18 + R() * 10) { x.fillStyle = mescola(colore, (R() - .5) * .3); x.beginPath(); x.roundRect(xx + 1.5, y + 1.5, 16 + R() * 8, 13, 4); x.fill(); }
    } else if (materiale === 'mattoni') {
      for (let y = 0; y < N; y += 10) for (let xx = (y / 10) % 2 ? -10 : 0; xx < N; xx += 20) { x.fillStyle = mescola(colore, (R() - .5) * .25); x.fillRect(xx + 1, y + 1, 18, 8); }
    } else if (materiale === 'legno') {
      for (let y = 0; y < N; y += 12) { x.fillStyle = mescola(colore, (R() - .5) * .2); x.fillRect(0, y + 1, N, 10); x.strokeStyle = 'rgba(30,18,8,.25)'; x.lineWidth = 1; x.beginPath(); x.moveTo(0, y + 4 + R() * 4); x.lineTo(N, y + 4 + R() * 4); x.stroke(); }
    } else if (materiale === 'intonaco') {
      x.fillStyle = colore; x.fillRect(0, 0, N, N);
      for (let i = 0; i < 400; i++) { x.fillStyle = R() < .5 ? 'rgba(0,0,0,.06)' : 'rgba(255,255,255,.08)'; x.fillRect(R() * N, R() * N, 2 + R() * 4, 2 + R() * 4); }
    } else {
      x.fillStyle = colore; x.fillRect(0, 0, N, N);
      x.strokeStyle = 'rgba(15,12,10,.5)'; x.lineWidth = 1.5;
      for (let i = 0; i < 10; i++) { let a = R() * N, b = R() * N; x.beginPath(); x.moveTo(a, b); for (let j = 0; j < 4; j++) { a += -12 + R() * 24; b += -12 + R() * 24; x.lineTo(a, b); } x.stroke(); }
    }
  }
  const m = g.createPattern(c, 'repeat'); m.setTransform(new DOMMatrix().scale(.5, .5));
  motivi.set(k, m); return m;
}
export const svuotaMotivi = () => motivi.clear();

const MARGINE = 1; // caselle oltre il bordo, per i muri sul perimetro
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
    g.strokeStyle = 'rgba(255,240,220,.10)'; g.lineWidth = Math.max(1.5, sp * .3); g.stroke(p);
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
    const dis = ap.disegno && immagini.oggetti[ap.disegno]?.[0];
    if (dis) { disegnaApertura(g, dis, ap, hw, sp); stipite0(g, m, sp, -hw); stipite0(g, m, sp, hw); g.restore(); continue; }
    const stipite = (x0) => { g.fillStyle = '#1c140e'; g.fillRect(x0 - 3, -sp / 2 - 2, 6, sp + 4); g.fillStyle = mescola(m.colore || '#8d857b', .1); g.fillRect(x0 - 1.5, -sp / 2, 3, sp); };
    if (ap.tipo === 'finestra') {
      g.fillStyle = '#1c140e'; g.fillRect(-hw, -sp * .28, 2 * hw, sp * .56);
      g.fillStyle = 'rgba(170,215,235,.85)'; g.fillRect(-hw + 3, -sp * .12, 2 * hw - 6, sp * .24);
      g.fillStyle = '#5a3f28'; g.fillRect(-1.5, -sp * .28, 3, sp * .56);
    } else if (ap.tipo === 'arco') {
      g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(-hw, -sp / 2, 2 * hw, sp);
    } else if (ap.tipo === 'cancello') {
      g.strokeStyle = '#26221f'; g.lineWidth = 2.5;
      if (!ap.aperta) { g.beginPath(); g.moveTo(-hw, 0); g.lineTo(hw, 0); g.stroke(); for (let x = -hw + 6; x < hw; x += 8) { g.beginPath(); g.arc(x, 0, 2, 0, 7); g.fillStyle = '#26221f'; g.fill(); } }
      else { g.beginPath(); g.moveTo(-hw, 0); g.lineTo(-hw + Math.cos(-1.2) * hw * 2, Math.sin(-1.2) * hw * 2 * (ap.verso || 1)); g.stroke(); }
    } else {
      // porta, porta doppia, passaggio segreto aperto
      const ante = ap.tipo === 'doppia' ? [[-hw, 1], [hw, -1]] : [[-hw, 1]], lung = ap.tipo === 'doppia' ? hw : 2 * hw, ver = ap.verso || 1;
      for (const [x0, dir] of ante) {
        g.save(); g.translate(x0, 0);
        if (ap.aperta) g.rotate(-dir * ver * 1.2); // anta girata di circa 70°
        g.fillStyle = ap.tipo === 'segreta' ? mescola(m.colore || '#8d857b', -.1) : '#8a5a2b';
        g.fillRect(dir > 0 ? 0 : -lung, -sp * .2, lung, sp * .4);
        g.strokeStyle = '#3a2410'; g.lineWidth = 1.5; g.strokeRect(dir > 0 ? 0 : -lung, -sp * .2, lung, sp * .4);
        g.restore();
      }
    }
    stipite(-hw); stipite(hw);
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
