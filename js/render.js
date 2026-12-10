// Atelier · disegno della Scena su canvas.
import { TERRENI, OGGETTI, terreno } from '../ponte/scena.js';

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
export const immagini = { terreni: {}, oggetti: {} };
const caricaImg = src => new Promise(ok => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });
export async function caricaRisorse(base = 'img/') {
  let elenco; try { elenco = await (await fetch(base + 'risorse.json', { cache: 'no-cache' })).json(); } catch (e) { return false; }
    await Promise.all(Object.entries(elenco.terreni || {}).map(async ([k, f]) => { const i = await caricaImg(base + f); const t = TERRENI.find(x => x.chiave === k); if (i && t && t.id) immagini.terreni[t.id] = i; }));
  await Promise.all(Object.entries(elenco.oggetti || {}).map(async ([k, fs]) => { const l = (await Promise.all([].concat(fs).map(f => caricaImg(base + f)))).filter(Boolean); if (l.length) immagini.oggetti[k] = l; }));
  for (const k in texture) delete texture[k];
  return true;
}
const CELLE_TEXTURE = 4; // un'immagine di terreno copre 4×4 caselle
function pattern(ctx, id) {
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
    riempi(g, piena, pattern(g, k));
    riempi(g, bordo, k === 1 ? 'rgba(169,219,232,.55)' : k === 5 ? col.bordo : col.bordo + '99');
  }
  return c;
}

// ---------- Oggetti ----------
const DIM = Object.fromEntries(OGGETTI.map(o => [o.tipo, o])), INFO = DIM;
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
    case 'lanterna': {
      g.fillStyle = '#2a2622'; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); g.shadowColor = 'transparent';
      const f = g.createRadialGradient(0, 0, 0, 0, 0, r * .8); f.addColorStop(0, '#fff6c8'); f.addColorStop(1, '#f0a040'); g.fillStyle = f; g.beginPath(); g.arc(0, 0, r * .7, 0, 7); g.fill(); break; }
    case 'braciere': {
      g.fillStyle = '#3a3532'; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); g.shadowColor = 'transparent';
      g.strokeStyle = '#1c1917'; g.lineWidth = 3; g.stroke();
      const f = g.createRadialGradient(0, 0, 0, 0, 0, r * .8); f.addColorStop(0, '#ffe9a0'); f.addColorStop(.45, '#ff8a2a'); f.addColorStop(1, '#7a1e0e'); g.fillStyle = f; g.beginPath(); g.arc(0, 0, r * .78, 0, 7); g.fill();
      g.fillStyle = 'rgba(30,20,15,.6)'; for (let i = 0; i < 7; i++) { g.beginPath(); g.arc((R() - .5) * r, (R() - .5) * r, r * .12, 0, 7); g.fill(); } break; }
    case 'tavolo': {
      g.fillStyle = '#9a6a3a'; g.fillRect(-r, -r * .6, 2 * r, 1.2 * r); g.shadowColor = 'transparent';
      g.strokeStyle = '#5a3a1a'; g.lineWidth = 3; g.strokeRect(-r, -r * .6, 2 * r, 1.2 * r);
      g.strokeStyle = 'rgba(60,35,15,.5)'; g.lineWidth = 1.5; for (let y = -r * .6 + 8; y < r * .6; y += 8) { g.beginPath(); g.moveTo(-r, y); g.lineTo(r, y); g.stroke(); } break; }
  }
  g.restore();
}

// ---------- Scena completa ----------
export function disegna(ctx, sc, vista, cacheTerreno, stato) {
  const { w, h } = sc.griglia, S = CELLA, dpr = vista.dpr;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#0e0c12'; ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.setTransform(vista.z * dpr, 0, 0, vista.z * dpr, vista.ox * dpr, vista.oy * dpr);
  ctx.drawImage(cacheTerreno, 0, 0);

  // Griglia
  ctx.strokeStyle = 'rgba(0,0,0,.28)'; ctx.lineWidth = 1 / vista.z;
  ctx.beginPath();
  for (let x = 0; x <= w; x++) { ctx.moveTo(x * S, 0); ctx.lineTo(x * S, h * S); }
  for (let y = 0; y <= h; y++) { ctx.moveTo(0, y * S); ctx.lineTo(w * S, y * S); }
  ctx.stroke();

  // Caselle bloccate
  ctx.strokeStyle = 'rgba(212,96,79,.8)'; ctx.lineWidth = 3;
  for (const k of sc.ostacoli) { const [x, y] = k.split(',').map(Number); ctx.fillStyle = 'rgba(156,51,40,.25)'; ctx.fillRect(x * S, y * S, S, S); ctx.beginPath(); ctx.moveTo(x * S + 10, y * S + 10); ctx.lineTo(x * S + S - 10, y * S + S - 10); ctx.moveTo(x * S + S - 10, y * S + 10); ctx.lineTo(x * S + 10, y * S + S - 10); ctx.stroke(); }

  // Oggetti: prima quelli che stanno sotto (tappeti)
  SO = vista.z * dpr;
  for (const o of sc.oggetti) if (INFO[o.tipo]?.sotto) disegnaOggetto(ctx, o);
  for (const o of sc.oggetti) if (!INFO[o.tipo]?.sotto) disegnaOggetto(ctx, o);

  // Pareti: un unico tracciato, con ombra morbida sul pavimento
  const muri = new Path2D();
  for (const p of sc.pareti) if (p.tipo !== 'porta') { const x0 = p.x * S, y0 = p.y * S; muri.moveTo(x0, y0); muri.lineTo(p.lato === 'n' ? x0 + S : x0, p.lato === 'n' ? y0 : y0 + S); }
  ctx.save(); ctx.lineCap = 'square'; ctx.lineJoin = 'miter';
  ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowBlur = 22 * SO; ctx.strokeStyle = 'rgba(0,0,0,.5)'; ctx.lineWidth = 16; ctx.stroke(muri);
  ctx.shadowColor = 'transparent';
  ctx.strokeStyle = '#24180f'; ctx.lineWidth = 15; ctx.stroke(muri);
  ctx.strokeStyle = '#6e5440'; ctx.lineWidth = 10; ctx.stroke(muri);
  ctx.strokeStyle = 'rgba(214,180,135,.55)'; ctx.lineWidth = 2.5; ctx.stroke(muri);
  ctx.restore();
  for (const p of sc.pareti) {
    if (p.tipo !== 'porta') continue;
    const x0 = p.x * S, y0 = p.y * S, x1 = p.lato === 'n' ? x0 + S : x0, y1 = p.lato === 'n' ? y0 : y0 + S;
    ctx.save(); ctx.translate((x0 + x1) / 2, (y0 + y1) / 2); if (p.lato === 'o') ctx.rotate(Math.PI / 2);
    ctx.fillStyle = '#24180f'; ctx.fillRect(-S / 2 - 1, -7.5, S * .16, 15); ctx.fillRect(S * .34 + 1, -7.5, S * .16, 15); // stipiti
    ctx.fillStyle = '#6e5440'; ctx.fillRect(-S / 2 + 1, -5, S * .14, 10); ctx.fillRect(S * .36 - 1, -5, S * .14, 10);
    if (p.aperta) { ctx.translate(-S * .32, 0); ctx.rotate(-Math.PI / 2.3); ctx.fillStyle = '#8a5a2b'; ctx.fillRect(0, -3, S * .64, 6); ctx.strokeStyle = '#3a2410'; ctx.lineWidth = 1.5; ctx.strokeRect(0, -3, S * .64, 6); }
    else { ctx.fillStyle = '#8a5a2b'; ctx.fillRect(-S * .34, -5, S * .68, 10); ctx.strokeStyle = '#3a2410'; ctx.lineWidth = 2; ctx.strokeRect(-S * .34, -5, S * .68, 10); ctx.beginPath(); ctx.moveTo(-S * .12, -5); ctx.lineTo(-S * .12, 5); ctx.moveTo(S * .12, -5); ctx.lineTo(S * .12, 5); ctx.stroke(); }
    ctx.restore();
  }

  // Luci calde
  ctx.save(); ctx.beginPath(); ctx.rect(0, 0, w * S, h * S); ctx.clip(); ctx.globalCompositeOperation = 'lighter';
  for (const o of sc.oggetti) {
    const l = INFO[o.tipo]?.luce; if (!l) continue;
    const x = o.x * S, y = o.y * S, rr = l * S, gr = ctx.createRadialGradient(x, y, 0, x, y, rr);
    gr.addColorStop(0, 'rgba(255,170,70,.42)'); gr.addColorStop(.35, 'rgba(255,140,50,.18)'); gr.addColorStop(1, 'rgba(255,120,40,0)');
    ctx.fillStyle = gr; ctx.fillRect(x - rr, y - rr, 2 * rr, 2 * rr);
  }
  ctx.restore();

  // Pedine: anello colorato (blu giocatori, rosso creature), nome sotto, taglia in caselle
  for (const p of sc.pedine) {
    if (p.x == null) continue;
    const t = p.taglia || 1, cx = (p.x + t / 2) * S, cy = (p.y + t / 2) * S, R0 = S * t * .42, gioc = p.tipo === 'giocatore';
    const anello = gioc ? '#3b7fd6' : '#c8372d';
    ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowBlur = 8 * SO; ctx.shadowOffsetY = 3 * SO;
    ctx.fillStyle = anello; ctx.beginPath(); ctx.arc(cx, cy, R0, 0, 7); ctx.fill(); ctx.restore();
    const f = ctx.createRadialGradient(cx - R0 * .3, cy - R0 * .3, 0, cx, cy, R0); f.addColorStop(0, gioc ? '#3d4f66' : '#5a3434'); f.addColorStop(1, '#1b1714');
    ctx.fillStyle = f; ctx.beginPath(); ctx.arc(cx, cy, R0 - 5, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(cx, cy, R0, 0, 7); ctx.stroke();
    ctx.fillStyle = '#f1e8d4'; ctx.font = `700 ${R0 * .7}px Almendra, Georgia, serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText((p.nome || '?').split(/\s+/).map(s => s[0]).join('').slice(0, 2).toUpperCase(), cx, cy + 1);
    const nome = p.nome || ''; ctx.font = `700 ${S * .2}px "Alegreya Sans", sans-serif`;
    const lw = ctx.measureText(nome).width + 12, ly = cy + R0 + S * .06;
    ctx.fillStyle = 'rgba(20,16,14,.78)'; ctx.beginPath(); ctx.roundRect(cx - lw / 2, ly - S * .02, lw, S * .26, S * .13); ctx.fill();
    ctx.fillStyle = '#f1e8d4'; ctx.fillText(nome, cx, ly + S * .115);
  }

  // Selezione e anteprime
  if (stato.sel) {
    ctx.strokeStyle = '#e0b45a'; ctx.lineWidth = 3 / vista.z; ctx.setLineDash([8 / vista.z, 6 / vista.z]);
    const s = stato.sel;
    if (s.tipo === 'oggetto') { const r = raggioOggetto(s.o) + 6; ctx.beginPath(); ctx.arc(s.o.x * S, s.o.y * S, r, 0, 7); ctx.stroke(); }
    if (s.tipo === 'pedina') { const t = s.o.taglia || 1; ctx.beginPath(); ctx.arc((s.o.x + t / 2) * S, (s.o.y + t / 2) * S, S * t * .5, 0, 7); ctx.stroke(); }
    ctx.setLineDash([]);
  }
  if (stato.cursore) {
    const c = stato.cursore; ctx.strokeStyle = 'rgba(224,180,90,.9)'; ctx.lineWidth = 2 / vista.z;
    if (c.cella) ctx.strokeRect(c.x * S, c.y * S, c.n * S, c.n * S);
    if (c.cerchio) { ctx.beginPath(); ctx.arc(c.x * S, c.y * S, c.r * S, 0, 7); ctx.stroke(); }
    if (c.vertice) { ctx.fillStyle = '#e0b45a'; ctx.beginPath(); ctx.arc(c.x * S, c.y * S, 6 / vista.z, 0, 7); ctx.fill(); }
  }
}
