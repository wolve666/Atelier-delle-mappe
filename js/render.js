// Atelier · disegno della Scena su canvas.
import { TERRENI, OGGETTI, terreno } from '../ponte/scena.js';
import { disegnaLuciENebbia, pedinaDaDisegnare, segnoNascosta } from './luce.js';
import { disegnaPianoVicino } from './piani.js';

export const CELLA = 64; // pixel per casella nel mondo

export function rng(seme) {
  let a = (seme * 2654435761) >>> 0 || 1;
  return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// ---------- Texture procedurali ----------
export const COLORI = {
  1: { base: '#2f6f8f', alt: '#3b84a6', bordo: '#a9dbe8' },
  2: { base: '#5b7f3a', alt: '#6c9445', bordo: '#3e5a26' },
  3: { base: '#cdb27c', alt: '#dcc48f', bordo: '#a68a55' },
  4: { base: '#8c8478', alt: '#9a9285', bordo: '#5e574e' },
  5: { base: '#4d4742', alt: '#5e5750', bordo: '#1e1b19' },
  6: { base: '#5e4a35', alt: '#6e573e', bordo: '#3f2f20' },
  7: { base: '#7a5230', alt: '#8a5f38', bordo: '#3a2414' },
};
const texture = {};
function creaTexture(ctx, id) {
  const c = document.createElement('canvas'); c.width = c.height = CELLA * 2;
  const g = c.getContext('2d'), R = rng(id * 97 + 13), col = COLORI[id], N = CELLA * 2;
  g.fillStyle = col.base; g.fillRect(0, 0, N, N);
  for (let i = 0; i < 900; i++) { g.fillStyle = R() < .5 ? col.alt : col.base; g.globalAlpha = .25 + R() * .35; const s = 1 + R() * 3; g.fillRect(R() * N, R() * N, s, s); }
  g.globalAlpha = 1;
  if (id === 1) { g.strokeStyle = 'rgba(200,235,250,.35)'; g.lineWidth = 2; for (let i = 0; i < 9; i++) { const x = R() * N, y = R() * N; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 8, y - 5, x + 16, y); g.quadraticCurveTo(x + 24, y + 5, x + 32, y); g.stroke(); } }
  if (id === 2) { g.strokeStyle = 'rgba(40,70,25,.55)'; g.lineWidth = 1.5; for (let i = 0; i < 70; i++) { const x = R() * N, y = R() * N; g.beginPath(); g.moveTo(x, y); g.lineTo(x - 2 + R() * 4, y - 4 - R() * 5); g.stroke(); } }
  if (id === 3) { g.fillStyle = 'rgba(120,95,50,.35)'; for (let i = 0; i < 160; i++) g.fillRect(R() * N, R() * N, 1.5, 1.5); }
  if (id === 4) { g.strokeStyle = 'rgba(40,36,32,.55)'; g.lineWidth = 2; const s = CELLA / 2; for (let y = 0; y <= N; y += s) { g.beginPath(); g.moveTo(0, y); g.lineTo(N, y); g.stroke(); const off = (y / s) % 2 ? s / 2 : 0; for (let x = off; x <= N; x += s) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + s); g.stroke(); } } }
  if (id === 6) { g.fillStyle = 'rgba(40,28,18,.35)'; for (let i = 0; i < 40; i++) { g.beginPath(); g.ellipse(R() * N, R() * N, 2 + R() * 4, 1.5 + R() * 3, R() * 3, 0, 7); g.fill(); } }
  if (id === 7) {
    const s = CELLA / 4; // assi larghe un quarto di casella, giunti sfalsati
    for (let y = 0; y < N; y += s) {
      const tono = R(); g.fillStyle = `rgba(${tono < .5 ? '60,35,15' : '150,100,55'},${.12 + R() * .15})`; g.fillRect(0, y, N, s);
      g.strokeStyle = 'rgba(35,20,8,.75)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(0, y); g.lineTo(N, y); g.stroke();
      const off = R() * CELLA; for (let x = off % CELLA; x < N; x += CELLA * (1 + Math.floor(R() * 2))) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + s); g.stroke(); }
      g.strokeStyle = 'rgba(40,22,10,.18)'; g.lineWidth = 1; for (let k = 0; k < 3; k++) { const yy = y + 3 + R() * (s - 6); g.beginPath(); g.moveTo(0, yy); g.bezierCurveTo(N / 3, yy + R() * 3 - 1.5, 2 * N / 3, yy - R() * 3 + 1.5, N, yy); g.stroke(); }
    }
  }
  if (id === 5) { g.strokeStyle = 'rgba(20,18,16,.6)'; g.lineWidth = 1.5; for (let i = 0; i < 14; i++) { let x = R() * N, y = R() * N; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 4; k++) { x += -10 + R() * 20; y += -10 + R() * 20; g.lineTo(x, y); } g.stroke(); } }
  return ctx.createPattern(c, 'repeat');
}
// Immagini disegnate (img/risorse.json): se ci sono, sostituiscono i disegni procedurali.
export const immagini = { terreni: {}, oggetti: {}, materiali: {}, creature: {} };
const caricaImg = src => new Promise(ok => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });
export async function caricaRisorse(base = 'img/') {
  let elenco; try { elenco = await (await fetch(base + 'risorse.json', { cache: 'no-cache' })).json(); } catch (e) { return false; }
    await Promise.all(Object.entries(elenco.terreni || {}).map(async ([k, f]) => { const i = await caricaImg(base + f); const t = TERRENI.find(x => x.chiave === k); if (i && t && t.id) immagini.terreni[t.id] = i; }));
  await Promise.all(Object.entries(elenco.materiali || {}).map(async ([k, f]) => { const i = await caricaImg(base + f); if (i) immagini.materiali[k] = i; }));
  await Promise.all(Object.entries(elenco.creature || {}).map(async ([k, f]) => { const i = await caricaImg(base + f); if (i) immagini.creature[k] = i; }));
  await Promise.all(Object.entries(elenco.oggetti || {}).map(async ([k, fs]) => { const l = (await Promise.all([].concat(fs).map(f => caricaImg(base + f)))).filter(Boolean); if (l.length) immagini.oggetti[k] = l; }));
  for (const k in texture) delete texture[k];
  return true;
}
const CELLE_TEXTURE = 4; // un'immagine di terreno copre 4×4 caselle
export function motivoTerreno(ctx, id) {
  if (texture[id]) return texture[id];
  const img = immagini.terreni[id];
  if (!img) return texture[id] = creaTexture(ctx, id);
  const p = ctx.createPattern(img, 'repeat'), k = CELLA * CELLE_TEXTURE / img.width;
  p.setTransform(new DOMMatrix().scale(k, k));
  return texture[id] = p;
}

// ---------- Terreno: maschere sfumate ----------
// Ogni strato k copre le caselle con terreno >= k: gli strati bassi stanno sotto quelli alti.
// I terreni naturali hanno bordi morbidi e irregolari (sfocatura + rumore + soglia),
// il pavimento resta a caselle nette.
const P = 16, PAD = 2; // pixel per casella nella maschera, caselle di margine
const NETTI = new Set(TERRENI.filter(t => t.netto).map(t => t.id));
const rango = id => terreno(id)?.ordine ?? 0;
function rumore(x, y, seme) {
  const h = (i, j) => { let n = Math.imul(i * 374761393 + j * 668265263 + seme * 1442695041, 1274126177); n ^= n >>> 13; return ((Math.imul(n, 1274126177) >>> 0) / 4294967296); };
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  const a = h(xi, yi), b = h(xi + 1, yi), c = h(xi, yi + 1), d = h(xi + 1, yi + 1);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}
function maschera(sc, k) {
  const { w, h } = sc.griglia, W = (w + 2 * PAD) * P, H = (h + 2 * PAD) * P;
  const m = document.createElement('canvas'); m.width = W; m.height = H;
  const g = m.getContext('2d'); g.fillStyle = '#fff';
  for (let j = -PAD; j < h + PAD; j++) for (let i = -PAD; i < w + PAD; i++) {
    const x = Math.max(0, Math.min(w - 1, i)), y = Math.max(0, Math.min(h - 1, j));
    const t = sc.terreno[y * w + x];
    if (NETTI.has(k) ? t === k : rango(t) >= rango(k)) g.fillRect((i + PAD) * P, (j + PAD) * P, P, P);
  }
  const piena = document.createElement('canvas'); piena.width = w * P; piena.height = h * P;
  const bordo = document.createElement('canvas'); bordo.width = w * P; bordo.height = h * P;
  if (NETTI.has(k)) {
    piena.getContext('2d').drawImage(m, -PAD * P, -PAD * P);
    const gb = bordo.getContext('2d'); gb.drawImage(piena, 0, 0); gb.globalCompositeOperation = 'destination-out'; gb.drawImage(piena, 2, 2); gb.drawImage(piena, -2, -2); gb.drawImage(piena, 2, -2); gb.drawImage(piena, -2, 2);
    return { piena, bordo };
  }
  const s = document.createElement('canvas'); s.width = W; s.height = H;
  const gs = s.getContext('2d'); gs.filter = `blur(${P * .42}px)`; gs.drawImage(m, 0, 0);
  const img = gs.getImageData(PAD * P, PAD * P, w * P, h * P), d = img.data;
  const ip = new ImageData(w * P, h * P), ib = new ImageData(w * P, h * P);
  for (let y = 0, q = 0; y < h * P; y++) for (let x = 0; x < w * P; x++, q += 4) {
    const a = d[q + 3] + (rumore(x / 9, y / 9, 1) - .5) * 120 + (rumore(x / 3, y / 3, 2) - .5) * 30;
    if (a > 128) { ip.data[q] = ip.data[q + 1] = ip.data[q + 2] = ip.data[q + 3] = 255; if (a < 175) ib.data[q + 3] = 255; }
  }
  piena.getContext('2d').putImageData(ip, 0, 0); bordo.getContext('2d').putImageData(ib, 0, 0);
  return { piena, bordo };
}
function riempi(dest, maschera, riempimento, dx = 0, dy = 0) {
  const c = document.createElement('canvas'); c.width = dest.canvas.width; c.height = dest.canvas.height;
  const g = c.getContext('2d'); g.fillStyle = riempimento; g.fillRect(0, 0, c.width, c.height);
  g.globalCompositeOperation = 'destination-in'; g.imageSmoothingEnabled = true; g.drawImage(maschera, 0, 0, c.width, c.height);
  dest.drawImage(c, dx, dy);
}

export function disegnaTerreno(sc) {
  const { w, h } = sc.griglia;
  const c = document.createElement('canvas'); c.width = w * CELLA; c.height = h * CELLA;
  const g = c.getContext('2d');
  g.fillStyle = '#15121b'; g.fillRect(0, 0, c.width, c.height);
  for (const { id: k } of [...TERRENI].sort((a, b) => a.ordine - b.ordine)) {
    if (!k || !sc.terreno.some(t => NETTI.has(k) ? t === k : rango(t) >= rango(k))) continue;
    const { piena, bordo } = maschera(sc, k), col = COLORI[k];
    if (k === 5) riempi(g, piena, 'rgba(0,0,0,.5)', 5, 7);
    riempi(g, piena, motivoTerreno(g, k));
    riempi(g, bordo, k === 1 ? 'rgba(169,219,232,.55)' : k === 5 ? col.bordo : col.bordo + '99');
  }
  return c;
}

// ---------- Oggetti ----------
const DIM = Object.fromEntries(OGGETTI.map(o => [o.tipo, o])), INFO = DIM;
// Oggetti nuovi arrivati dalle tavole disegnate e non ancora nel catalogo.
export function registraOggetto(o) { if (DIM[o.tipo]) return; OGGETTI.push(o); DIM[o.tipo] = o; }
let SO = 1; // scala delle ombre: shadowBlur non segue lo zoom
export const raggioOggetto = o => (DIM[o.tipo]?.dim || 1) * (o.scala || 1) * CELLA / 2;

function disegnaOggetto(g, o) {
  const R = rng(o.var || 1), r = raggioOggetto(o);
  const disegni = immagini.oggetti[o.tipo];
  if (disegni) {
    const img = disegni[(o.var || 0) % disegni.length];
    // L'ombra non ruota con l'oggetto: la luce arriva sempre dall'alto a sinistra.
    g.save(); g.translate(o.x * CELLA, o.y * CELLA);
    g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = r * .25 * SO; g.shadowOffsetX = r * .12 * SO; g.shadowOffsetY = r * .16 * SO;
    g.rotate((o.rot || 0) * Math.PI / 180); g.drawImage(img, -r, -r, 2 * r, 2 * r); g.restore();
    return;
  }
  g.save(); g.translate(o.x * CELLA, o.y * CELLA); g.rotate((o.rot || 0) * Math.PI / 180);
  g.shadowColor = 'rgba(0,0,0,.45)'; g.shadowBlur = 8 * SO; g.shadowOffsetX = 3 * SO; g.shadowOffsetY = 4 * SO;
  switch (o.tipo) {
    case 'albero': {
      const tinte = ['#2f5a24', '#3a6b2b', '#284d20'], base = tinte[Math.floor(R() * 3)];
      g.fillStyle = base; g.beginPath();
      for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2, rr = r * (.55 + R() * .2); g.moveTo(Math.cos(a) * rr * .55 + r * .4, Math.sin(a) * rr * .55); g.arc(Math.cos(a) * rr * .55, Math.sin(a) * rr * .55, r * .42, 0, Math.PI * 2); }
      g.fill(); g.shadowColor = 'transparent';
      g.fillStyle = 'rgba(140,190,90,.35)'; for (let i = 0; i < 6; i++) { g.beginPath(); g.arc(-r * .25 + R() * r * .3, -r * .25 + R() * r * .3, r * (.12 + R() * .1), 0, 7); g.fill(); }
      break; }
    case 'cespuglio': {
      g.fillStyle = R() < .5 ? '#4b7a33' : '#557f2f'; g.beginPath();
      for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; g.moveTo(Math.cos(a) * r * .45 + r * .4, Math.sin(a) * r * .45); g.arc(Math.cos(a) * r * .45, Math.sin(a) * r * .45, r * .42, 0, 7); }
      g.fill(); break; }
    case 'masso': case 'macerie': {
      const pezzi = o.tipo === 'macerie' ? 5 : 1;
      for (let p = 0; p < pezzi; p++) {
        const cx = pezzi > 1 ? (R() - .5) * r : 0, cy = pezzi > 1 ? (R() - .5) * r : 0, rr = pezzi > 1 ? r * (.25 + R() * .2) : r * .9, lati = 6 + Math.floor(R() * 3);
        g.fillStyle = pezzi > 1 ? '#7d756b' : '#6f6a63'; g.beginPath();
        for (let i = 0; i < lati; i++) { const a = i / lati * Math.PI * 2, d = rr * (.75 + R() * .25); i ? g.lineTo(cx + Math.cos(a) * d, cy + Math.sin(a) * d) : g.moveTo(cx + Math.cos(a) * d, cy + Math.sin(a) * d); }
        g.closePath(); g.fill(); g.shadowColor = 'transparent'; g.strokeStyle = '#3c3833'; g.lineWidth = 2; g.stroke();
      }
      break; }
    case 'cassa': {
      g.fillStyle = '#8a5a2b'; g.fillRect(-r, -r, 2 * r, 2 * r); g.shadowColor = 'transparent';
      g.strokeStyle = '#4e3115'; g.lineWidth = 3; g.strokeRect(-r, -r, 2 * r, 2 * r);
      g.beginPath(); g.moveTo(-r, -r); g.lineTo(r, r); g.moveTo(r, -r); g.lineTo(-r, r); g.stroke(); break; }
    case 'barile': {
      g.fillStyle = '#7a4d26'; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); g.shadowColor = 'transparent';
      g.strokeStyle = '#3a2410'; g.lineWidth = 3; g.stroke(); g.beginPath(); g.arc(0, 0, r * .6, 0, 7); g.stroke(); break; }
    case 'colonna': {
      g.fillStyle = '#b9b2a6'; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); g.shadowColor = 'transparent';
      g.strokeStyle = '#6e685e'; g.lineWidth = 3; g.stroke(); g.fillStyle = '#d2ccc1'; g.beginPath(); g.arc(-r * .2, -r * .2, r * .45, 0, 7); g.fill(); break; }
    case 'fiore': {
      g.shadowColor = 'transparent'; const tinte = ['#e8d44d', '#e86a8a', '#f2f0ea', '#9a7ae0', '#e8873a', '#d94040'], c = tinte[Math.floor(R() * tinte.length)];
      g.fillStyle = '#3f6b2a'; g.beginPath(); g.arc(0, 0, r * .9, 0, 7); g.fill();
      for (let i = 0; i < 4; i++) { const a = R() * 7, d = R() * r * .6; g.fillStyle = c; for (let k = 0; k < 5; k++) { g.beginPath(); g.arc(Math.cos(a) * d + Math.cos(k * 1.26) * r * .14, Math.sin(a) * d + Math.sin(k * 1.26) * r * .14, r * .12, 0, 7); g.fill(); } g.fillStyle = '#f5d040'; g.beginPath(); g.arc(Math.cos(a) * d, Math.sin(a) * d, r * .07, 0, 7); g.fill(); }
      break; }
    case 'ciuffo': {
      g.shadowColor = 'transparent'; g.strokeStyle = R() < .5 ? '#4e7a30' : '#6b8f3a'; g.lineWidth = 1.6; g.lineCap = 'round';
      for (let i = 0; i < 14; i++) { const a = R() * 7, l = r * (.6 + R() * .5); g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(Math.cos(a) * l * .5 + 2, Math.sin(a) * l * .5, Math.cos(a) * l, Math.sin(a) * l); g.stroke(); }
      break; }
    case 'sasso': {
      g.fillStyle = '#7d766d'; g.beginPath(); g.ellipse(0, 0, r * .8, r * .6, R() * 3, 0, 7); g.fill(); g.shadowColor = 'transparent';
      g.strokeStyle = '#3c3833'; g.lineWidth = 1.2; g.stroke(); g.fillStyle = 'rgba(255,255,255,.18)'; g.beginPath(); g.arc(-r * .2, -r * .15, r * .25, 0, 7); g.fill();
      break; }
    case 'tappeto': {
      const W = r, H = r * .68, tinte = ['#7a2f2a', '#2f4f6a', '#5a3d6b'], c = tinte[Math.floor(R() * 3)];
      g.shadowColor = 'transparent'; g.fillStyle = c; g.fillRect(-W, -H, 2 * W, 2 * H);
      g.strokeStyle = '#c9a35a'; g.lineWidth = 4; g.strokeRect(-W + 7, -H + 7, 2 * W - 14, 2 * H - 14);
      g.lineWidth = 1.5; g.strokeRect(-W + 14, -H + 14, 2 * W - 28, 2 * H - 28);
      g.beginPath(); g.ellipse(0, 0, W * .35, H * .45, 0, 0, 7); g.stroke();
      g.strokeStyle = '#d9c9a0'; g.lineWidth = 1; for (let x = -W + 3; x < W; x += 4) { g.beginPath(); g.moveTo(x, -H); g.lineTo(x, -H - 5); g.moveTo(x, H); g.lineTo(x, H + 5); g.stroke(); }
      const sf = g.createRadialGradient(0, 0, 0, 0, 0, W); sf.addColorStop(0, 'rgba(255,255,255,.08)'); sf.addColorStop(1, 'rgba(0,0,0,.25)'); g.fillStyle = sf; g.fillRect(-W, -H, 2 * W, 2 * H);
      break; }
    case 'panca': {
      g.fillStyle = '#8a5a30'; g.fillRect(-r, -r * .2, 2 * r, r * .4); g.shadowColor = 'transparent';
      g.strokeStyle = '#4a2c12'; g.lineWidth = 2; g.strokeRect(-r, -r * .2, 2 * r, r * .4); g.beginPath(); g.moveTo(-r, 0); g.lineTo(r, 0); g.stroke(); break; }
    case 'letto': {
      const W = r * .62, H = r;
      g.fillStyle = '#6b4424'; g.fillRect(-W, -H, 2 * W, 2 * H); g.shadowColor = 'transparent';
      g.fillStyle = '#e8dcc0'; g.fillRect(-W + 4, -H + 4, 2 * W - 8, 2 * H - 8);
      g.fillStyle = '#f4ecd8'; g.fillRect(-W + 8, -H + 8, 2 * W - 16, H * .35);
      const tinte = ['#8c2f2f', '#2f5a7a', '#4f6b2f'], c = tinte[Math.floor(R() * 3)]; g.fillStyle = c; g.fillRect(-W + 4, -H * .35, 2 * W - 8, H * 1.35 - 4);
      g.fillStyle = 'rgba(255,255,255,.15)'; g.fillRect(-W + 4, -H * .35, 2 * W - 8, 5); g.strokeStyle = '#3a2410'; g.lineWidth = 2; g.strokeRect(-W, -H, 2 * W, 2 * H); break; }
    case 'lanterna': case 'candela': case 'torcia': {
      g.fillStyle = '#2a2622'; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); g.shadowColor = 'transparent';
      const f = g.createRadialGradient(0, 0, 0, 0, 0, r * .8); f.addColorStop(0, '#fff6c8'); f.addColorStop(1, '#f0a040'); g.fillStyle = f; g.beginPath(); g.arc(0, 0, r * .7, 0, 7); g.fill(); break; }
    case 'braciere': case 'falo': {
      g.fillStyle = '#3a3532'; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); g.shadowColor = 'transparent';
      g.strokeStyle = '#1c1917'; g.lineWidth = 3; g.stroke();
      const f = g.createRadialGradient(0, 0, 0, 0, 0, r * .8); f.addColorStop(0, '#ffe9a0'); f.addColorStop(.45, '#ff8a2a'); f.addColorStop(1, '#7a1e0e'); g.fillStyle = f; g.beginPath(); g.arc(0, 0, r * .78, 0, 7); g.fill();
      g.fillStyle = 'rgba(30,20,15,.6)'; for (let i = 0; i < 7; i++) { g.beginPath(); g.arc((R() - .5) * r, (R() - .5) * r, r * .12, 0, 7); g.fill(); } break; }
    case 'scala': {
      const W = r * .6, H = r; g.fillStyle = '#6e4a2a'; g.fillRect(-W, -H, 2 * W, 2 * H); g.shadowColor = 'transparent';
      for (let i = 0; i < 7; i++) { const y = -H + i * 2 * H / 7; g.fillStyle = mescolaGrigio(.12 + i * .1); g.fillRect(-W, y, 2 * W, 2 * H / 7); g.strokeStyle = 'rgba(30,18,8,.8)'; g.lineWidth = 2; g.strokeRect(-W, y, 2 * W, 2 * H / 7); }
      g.strokeStyle = '#3a2410'; g.lineWidth = 3; g.strokeRect(-W, -H, 2 * W, 2 * H); break; }
    case 'botola': {
      g.fillStyle = '#7a5230'; g.fillRect(-r, -r, 2 * r, 2 * r); g.shadowColor = 'transparent';
      g.strokeStyle = 'rgba(40,22,10,.8)'; g.lineWidth = 2; for (let x = -r + r / 2; x < r; x += r / 2) { g.beginPath(); g.moveTo(x, -r); g.lineTo(x, r); g.stroke(); }
      g.strokeStyle = '#2a2622'; g.lineWidth = 4; g.strokeRect(-r, -r, 2 * r, 2 * r); g.lineWidth = 3; g.beginPath(); g.arc(r * .45, 0, r * .18, 0, 7); g.stroke(); break; }
    case 'tavolo': {
      g.fillStyle = '#9a6a3a'; g.fillRect(-r, -r * .6, 2 * r, 1.2 * r); g.shadowColor = 'transparent';
      g.strokeStyle = '#5a3a1a'; g.lineWidth = 3; g.strokeRect(-r, -r * .6, 2 * r, 1.2 * r);
      g.strokeStyle = 'rgba(60,35,15,.5)'; g.lineWidth = 1.5; for (let y = -r * .6 + 8; y < r * .6; y += 8) { g.beginPath(); g.moveTo(-r, y); g.lineTo(r, y); g.stroke(); } break; }
  }
  g.restore();
}

const mescolaGrigio = k => `rgba(0,0,0,${k})`; // gradini sempre più in ombra verso il basso

// ---------- Scena completa ----------
const visibile = (sc, l) => sc.livelli?.[l]?.visibile !== false;

// Disegna la scena. cache = { terreno, pittura, tracciati, muri } già pronti.
export function disegna(ctx, sc, vista, cache, stato) {
  const { w, h } = sc.griglia, S = CELLA, dpr = vista.dpr;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height); // sotto c'è il "tavolo" del CSS
  ctx.setTransform(vista.z * dpr, 0, 0, vista.z * dpr, vista.ox * dpr, vista.oy * dpr);
  SO = vista.z * dpr;
  ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.7)'; ctx.shadowBlur = 40 * SO; ctx.shadowOffsetY = 12 * SO; ctx.fillStyle = '#000'; ctx.fillRect(0, 0, w * S, h * S); ctx.restore();
  if (visibile(sc, 'suolo')) ctx.drawImage(cache.terreno, 0, 0); else { ctx.fillStyle = '#15121b'; ctx.fillRect(0, 0, w * S, h * S); }
  if (visibile(sc, 'pittura') && cache.pittura) ctx.drawImage(cache.pittura, 0, 0, w * S, h * S);

  // Griglia
  if (stato.griglia !== false) {
    ctx.strokeStyle = 'rgba(0,0,0,.28)'; ctx.lineWidth = 1 / vista.z;
    ctx.beginPath();
    for (let x = 0; x <= w; x++) { ctx.moveTo(x * S, 0); ctx.lineTo(x * S, h * S); }
    for (let y = 0; y <= h; y++) { ctx.moveTo(0, y * S); ctx.lineTo(w * S, y * S); }
    ctx.stroke();
  }

  // Caselle bloccate (solo per il master)
  if (visibile(sc, 'suolo')) {
    ctx.strokeStyle = 'rgba(212,96,79,.8)'; ctx.lineWidth = 3;
    for (const k of sc.ostacoli) { const [x, y] = k.split(',').map(Number); ctx.fillStyle = 'rgba(156,51,40,.25)'; ctx.fillRect(x * S, y * S, S, S); ctx.beginPath(); ctx.moveTo(x * S + 10, y * S + 10); ctx.lineTo(x * S + S - 10, y * S + S - 10); ctx.moveTo(x * S + S - 10, y * S + 10); ctx.lineTo(x * S + 10, y * S + S - 10); ctx.stroke(); }
  }

  if (visibile(sc, 'tracciati') && cache.tracciati) ctx.drawImage(cache.tracciati, 0, 0);
  if (stato.tracciatoInCorso) stato.tracciatoInCorso(ctx);

  const ogg = visibile(sc, 'oggetti');
  if (ogg) for (const o of sc.oggetti) if (INFO[o.tipo]?.sotto) disegnaOggetto(ctx, o);

  // Strutture, con ombra morbida sul pavimento
  if (visibile(sc, 'strutture') && cache.muri) {
    const m = cache.muri.margine * S;
    ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.65)'; ctx.shadowBlur = 18 * SO; ctx.shadowOffsetX = 3 * SO; ctx.shadowOffsetY = 4 * SO;
    ctx.drawImage(cache.muri.tela, -m, -m); ctx.restore();
  }

  if (ogg) for (const o of sc.oggetti) if (!INFO[o.tipo]?.sotto) disegnaOggetto(ctx, o);

  // Luci calde
  if (ogg) {
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, w * S, h * S); ctx.clip(); ctx.globalCompositeOperation = 'lighter';
    for (const o of sc.oggetti) {
      const l = INFO[o.tipo]?.luce; if (!l) continue;
      const x = o.x * S, y = o.y * S, rr = l * S * (o.scala || 1), gr = ctx.createRadialGradient(x, y, 0, x, y, rr);
      gr.addColorStop(0, 'rgba(255,170,70,.42)'); gr.addColorStop(.35, 'rgba(255,140,50,.18)'); gr.addColorStop(1, 'rgba(255,120,40,0)');
      ctx.fillStyle = gr; ctx.fillRect(x - rr, y - rr, 2 * rr, 2 * rr);
    }
    ctx.restore();
  }

  // Luci, linea di vista e nebbia (js/luce.js), poi i muri del piano vicino (js/piani.js)
  disegnaLuciENebbia(ctx, sc, vista, S);
  disegnaPianoVicino(ctx, sc, vista, S);

  // Pedine: ritratto dall'alto (o iniziali su pergamena), anello blu giocatori / rosso creature, taglia in caselle
  if (visibile(sc, 'pedine')) for (const p of sc.pedine) if (p.x != null && pedinaDaDisegnare(sc, p)) disegnaPedina(ctx, p, S);

  if (visibile(sc, 'pedine')) for (const p of sc.pedine) segnoNascosta(ctx, sc, p, S, vista);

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
    if (s.tipo === 'pedina' && s.o.x != null) {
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
    if (c.rett) { ctx.strokeStyle = oro; ctx.lineWidth = 3 * px; ctx.setLineDash([10 * px, 6 * px]); ctx.strokeRect(c.rett.x * S, c.rett.y * S, c.rett.w * S, c.rett.h * S); ctx.setLineDash([]); }
  }
  if (stato.cursore) {
    const c = stato.cursore; ctx.strokeStyle = 'rgba(224,180,90,.9)'; ctx.lineWidth = 2 * px;
    if (c.cella) ctx.strokeRect(c.x * S, c.y * S, c.n * S, c.n * S);
    if (c.cerchio) { ctx.beginPath(); ctx.arc(c.x * S, c.y * S, c.r * S, 0, 7); ctx.stroke(); }
    if (c.vertice) { ctx.fillStyle = oro; ctx.beginPath(); ctx.arc(c.x * S, c.y * S, 6 * px, 0, 7); ctx.fill(); }
  }
}

// Maniglia di rotazione della pedina selezionata (in caselle): fuori dal riquadro, verso p.dir.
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
// Colore della pedina: scelto, oppure blu per i giocatori e rosso per le creature.
export const colorePedina = p => p.colore || (p.tipo === 'giocatore' ? '#3d8bff' : '#e0443a');
const rgba = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; };
// Pedina: riquadro d'ingombro illuminato del suo colore, figura trasparente girata verso p.dir (gradi, 0 = su),
// tacca della direzione sul bordo, cartiglio col nome sotto.
function disegnaPedina(ctx, p, S) {
  const t = p.taglia || 1, x = p.x * S, y = p.y * S, L = t * S, cx = x + L / 2, cy = y + L / 2, col = colorePedina(p), img = ritratto(p);
  const m = S * .06, r = S * .14, dir = (p.dir || 0) * Math.PI / 180;
  // alone e riquadro
  ctx.save();
  ctx.shadowColor = rgba(col, .9); ctx.shadowBlur = 14 * SO;
  const f = ctx.createRadialGradient(cx, cy, L * .15, cx, cy, L * .75); f.addColorStop(0, rgba(col, .10)); f.addColorStop(1, rgba(col, .34));
  ctx.fillStyle = f; ctx.beginPath(); ctx.roundRect(x + m, y + m, L - 2 * m, L - 2 * m, r); ctx.fill();
  ctx.shadowBlur = 8 * SO; ctx.strokeStyle = rgba(col, .95); ctx.lineWidth = Math.max(2, S * .045); ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,255,255,.45)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.roundRect(x + m + 2, y + m + 2, L - 2 * m - 4, L - 2 * m - 4, r * .8); ctx.stroke();
  // figura, girata dentro il riquadro (non ne esce)
  ctx.save(); ctx.beginPath(); ctx.roundRect(x + m, y + m, L - 2 * m, L - 2 * m, r); ctx.clip(); ctx.translate(cx, cy); ctx.rotate(dir);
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
  // cartiglio col nome
  const nome = p.nome || ''; if (!nome) return;
  const fs = Math.max(S * .19, Math.min(S * .26, L * .14)); ctx.font = `700 ${fs}px "Cormorant Garamond", Georgia, serif`;
  const lw = ctx.measureText(nome).width + fs * 1.1, lh = fs * 1.25, ly = y + L - m - lh * .2;
  ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.5)'; ctx.shadowBlur = 4 * SO; ctx.shadowOffsetY = 1.5 * SO;
  const c = ctx.createLinearGradient(0, ly, 0, ly + lh); c.addColorStop(0, '#f8ecd0'); c.addColorStop(1, '#dcc597');
  ctx.fillStyle = c; ctx.beginPath(); ctx.roundRect(cx - lw / 2, ly, lw, lh, lh * .28); ctx.fill(); ctx.restore();
  ctx.strokeStyle = col; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.roundRect(cx - lw / 2, ly, lw, lh, lh * .28); ctx.stroke();
  ctx.fillStyle = '#2a2320'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(nome, cx, ly + lh * .54);
}
// Quadrante di rotazione attorno alla pedina che si sta girando.
function disegnaQuadrante(ctx, p, S, px) {
  const t = p.taglia || 1, L = t * S, cx = (p.x + t / 2) * S, cy = (p.y + t / 2) * S, R = L * .5 + S * .45, col = colorePedina(p), dir = (p.dir || 0) * Math.PI / 180;
  ctx.save();
  ctx.fillStyle = 'rgba(20,16,14,.35)'; ctx.beginPath(); ctx.arc(cx, cy, R + S * .18, 0, 7); ctx.arc(cx, cy, R - S * .18, 0, 7, true); ctx.fill('evenodd');
  ctx.strokeStyle = '#e8cc84'; ctx.lineWidth = 2 * px; ctx.beginPath(); ctx.arc(cx, cy, R, 0, 7); ctx.stroke();
  for (let k = 0; k < 24; k++) { const a = k * Math.PI / 12, l = k % 6 === 0 ? S * .16 : k % 3 === 0 ? S * .1 : S * .05; ctx.beginPath(); ctx.moveTo(cx + Math.sin(a) * (R - l), cy - Math.cos(a) * (R - l)); ctx.lineTo(cx + Math.sin(a) * (R + l * .5), cy - Math.cos(a) * (R + l * .5)); ctx.lineWidth = (k % 6 === 0 ? 2.5 : 1.2) * px; ctx.stroke(); }
  // cono indicativo di direzione
  const g = ctx.createRadialGradient(cx, cy, L * .3, cx, cy, R); g.addColorStop(0, rgba(col, .45)); g.addColorStop(1, rgba(col, 0));
  ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, R, dir - Math.PI / 2 - .5, dir - Math.PI / 2 + .5); ctx.closePath(); ctx.fill();
  // maniglia
  const hx = cx + Math.sin(dir) * R, hy = cy - Math.cos(dir) * R;
  ctx.fillStyle = col; ctx.strokeStyle = '#fff8e6'; ctx.lineWidth = 2.5 * px; ctx.beginPath(); ctx.arc(hx, hy, S * .17, 0, 7); ctx.fill(); ctx.stroke();
  ctx.restore();
}
