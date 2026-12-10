// Atelier · disegno della Scena su canvas.
import { TERRENI, OGGETTI } from '../ponte/scena.js';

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
  if (id === 5) { g.strokeStyle = 'rgba(20,18,16,.6)'; g.lineWidth = 1.5; for (let i = 0; i < 14; i++) { let x = R() * N, y = R() * N; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 4; k++) { x += -10 + R() * 20; y += -10 + R() * 20; g.lineTo(x, y); } g.stroke(); } }
  return ctx.createPattern(c, 'repeat');
}
// Immagini disegnate (img/risorse.json): se ci sono, sostituiscono i disegni procedurali.
export const immagini = { terreni: {}, oggetti: {} };
const caricaImg = src => new Promise(ok => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });
export async function caricaRisorse(base = 'img/') {
  let elenco; try { elenco = await (await fetch(base + 'risorse.json', { cache: 'no-cache' })).json(); } catch (e) { return false; }
  const T = TERRENI.map(t => t.chiave);
  await Promise.all(Object.entries(elenco.terreni || {}).map(async ([k, f]) => { const i = await caricaImg(base + f); const id = T.indexOf(k); if (i && id > 0) immagini.terreni[id] = i; }));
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
const NETTI = new Set([4]);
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
    if (NETTI.has(k) ? t === k : t >= k) g.fillRect((i + PAD) * P, (j + PAD) * P, P, P);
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
  for (let k = 1; k < TERRENI.length; k++) {
    if (!sc.terreno.some(t => t >= k)) continue;
    const { piena, bordo } = maschera(sc, k), col = COLORI[k];
    if (k === 5) riempi(g, piena, 'rgba(0,0,0,.5)', 5, 7);
    riempi(g, piena, pattern(g, k));
    riempi(g, bordo, k === 1 ? 'rgba(169,219,232,.55)' : k === 5 ? col.bordo : col.bordo + '99');
  }
  return c;
}

// ---------- Oggetti ----------
const DIM = Object.fromEntries(OGGETTI.map(o => [o.tipo, o]));
export const raggioOggetto = o => (DIM[o.tipo]?.dim || 1) * (o.scala || 1) * CELLA / 2;

function disegnaOggetto(g, o) {
  const R = rng(o.var || 1), r = raggioOggetto(o);
  const disegni = immagini.oggetti[o.tipo];
  if (disegni) {
    const img = disegni[(o.var || 0) % disegni.length];
    // L'ombra non ruota con l'oggetto: la luce arriva sempre dall'alto a sinistra.
    g.save(); g.translate(o.x * CELLA, o.y * CELLA);
    g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = r * .25; g.shadowOffsetX = r * .12; g.shadowOffsetY = r * .16;
    g.rotate((o.rot || 0) * Math.PI / 180); g.drawImage(img, -r, -r, 2 * r, 2 * r); g.restore();
    return;
  }
  g.save(); g.translate(o.x * CELLA, o.y * CELLA); g.rotate((o.rot || 0) * Math.PI / 180);
  g.shadowColor = 'rgba(0,0,0,.45)'; g.shadowBlur = 8; g.shadowOffsetX = 3; g.shadowOffsetY = 4;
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

  // Oggetti
  for (const o of sc.oggetti) disegnaOggetto(ctx, o);

  // Pareti e porte
  ctx.lineCap = 'round';
  for (const p of sc.pareti) {
    const x0 = p.x * S, y0 = p.y * S, x1 = p.lato === 'n' ? x0 + S : x0, y1 = p.lato === 'n' ? y0 : y0 + S;
    if (p.tipo === 'porta') {
      ctx.save(); ctx.translate((x0 + x1) / 2, (y0 + y1) / 2); if (p.lato === 'o') ctx.rotate(Math.PI / 2);
      ctx.strokeStyle = '#1b1612'; ctx.lineWidth = 9; ctx.beginPath(); ctx.moveTo(-S / 2, 0); ctx.lineTo(-S * .32, 0); ctx.moveTo(S * .32, 0); ctx.lineTo(S / 2, 0); ctx.stroke();
      if (p.aperta) { ctx.rotate(-Math.PI / 2.6); ctx.fillStyle = 'rgba(138,90,43,.55)'; ctx.fillRect(-S * .32, -4, S * .64, 8); }
      else { ctx.fillStyle = '#8a5a2b'; ctx.fillRect(-S * .32, -6, S * .64, 12); ctx.strokeStyle = '#3a2410'; ctx.lineWidth = 2; ctx.strokeRect(-S * .32, -6, S * .64, 12); }
      ctx.restore();
    } else {
      ctx.strokeStyle = '#1b1612'; ctx.lineWidth = 10; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
      ctx.strokeStyle = '#6b625a'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
    }
  }

  // Pedine
  for (const p of sc.pedine) {
    if (p.x == null) continue;
    const cx = (p.x + .5) * S, cy = (p.y + .5) * S, gioc = p.tipo === 'giocatore';
    ctx.fillStyle = gioc ? '#2b86b8' : '#9c3328'; ctx.strokeStyle = '#f1e8d4'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(cx, cy, S * .38, 0, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.font = `700 ${S * .3}px "Alegreya Sans", sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText((p.nome || '?').split(/\s+/).map(s => s[0]).join('').slice(0, 2).toUpperCase(), cx, cy + 1);
  }

  // Selezione e anteprime
  if (stato.sel) {
    ctx.strokeStyle = '#e0b45a'; ctx.lineWidth = 3 / vista.z; ctx.setLineDash([8 / vista.z, 6 / vista.z]);
    const s = stato.sel;
    if (s.tipo === 'oggetto') { const r = raggioOggetto(s.o) + 6; ctx.beginPath(); ctx.arc(s.o.x * S, s.o.y * S, r, 0, 7); ctx.stroke(); }
    if (s.tipo === 'pedina') { ctx.beginPath(); ctx.arc((s.o.x + .5) * S, (s.o.y + .5) * S, S * .48, 0, 7); ctx.stroke(); }
    ctx.setLineDash([]);
  }
  if (stato.cursore) {
    const c = stato.cursore; ctx.strokeStyle = 'rgba(224,180,90,.9)'; ctx.lineWidth = 2 / vista.z;
    if (c.cella) ctx.strokeRect(c.x * S, c.y * S, c.n * S, c.n * S);
    if (c.cerchio) { ctx.beginPath(); ctx.arc(c.x * S, c.y * S, c.r * S, 0, 7); ctx.stroke(); }
    if (c.vertice) { ctx.fillStyle = '#e0b45a'; ctx.beginPath(); ctx.arc(c.x * S, c.y * S, 6 / vista.z, 0, 7); ctx.fill(); }
  }
}
