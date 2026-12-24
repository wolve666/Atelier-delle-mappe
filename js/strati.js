// Atelier · livelli disegnati una volta e tenuti pronti: pittura, tracciati, strutture.
import { MATERIALI, APERTURE, TRACCIATI } from '../ponte/scena.js';
import { CELLA, rng, immagini, motivoTrama } from './render.js';
import { campiona, segmenti, posaApertura } from './geometria.js';

// Nitidezza: i livelli preparati in anticipo (pittura, tracciati, muri) si disegnano con NIT pixel per pixel del
// mondo. Con 1 (64 px a casella) le illustrazioni, dipinte a 128 px a casella, perdevano metà del dettaglio e sullo
// schermo sembravano sfocate accanto ad alberi e rocce, che si disegnano direttamente. S = pixel per casella sulla tela.
let NIT = 1, S = CELLA;
export function impostaNitidezza(n) {
  if (n === NIT) return false;
  NIT = n; S = CELLA * n; timbri.clear(); motivi.clear(); return true;
}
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
export const RP = 1; // (la pittura segue la nitidezza attraverso S)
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
  q.fillStyle = motivoTrama(q, img, new DOMMatrix().translate(-x0, -y0).scale(NIT, NIT)); q.fillRect(0, 0, c.width, c.height);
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
// muretti, staccionate e siepi sono illustrazioni "srotolate" lungo la linea (vedi più sotto).
const INFO_TR = Object.fromEntries(TRACCIATI.map(t => [t.tipo, t]));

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
  q.filter = `blur(${netto ? NIT : L * .08}px)`; linea(); q.strokeStyle = '#fff'; q.lineWidth = netto ? L : L * .9; q.stroke(); q.filter = 'none';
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
      pq.strokeStyle = motivoTrama(pq, img, new DOMMatrix().translate(-bx, -by).rotate(ang * 180 / Math.PI).scale(NIT, NIT));
      pq.lineWidth = L; pq.beginPath(); pq.moveTo(a[0] * S - bx, a[1] * S - by); pq.lineTo(b[0] * S - bx, b[1] * S - by); pq.stroke();
    }
    q.drawImage(piena, 0, 0);
  } else { q.fillStyle = motivoTrama(q, img, new DOMMatrix().translate(-bx, -by).scale(NIT, NIT)); q.fillRect(0, 0, c.width, c.height); }
  // velo d'ombra lungo i bordi: il sentiero sta "dentro" il terreno
  g.save(); g.globalAlpha = .35; g.filter = `blur(${L * .1}px)`; g.lineCap = 'round'; g.lineJoin = 'round';
  g.beginPath(); t.punti.forEach((p, i) => i ? g.lineTo(p[0] * S, p[1] * S) : g.moveTo(p[0] * S, p[1] * S));
  g.strokeStyle = 'rgba(25,18,10,1)'; g.lineWidth = L * .98; g.stroke(); g.restore();
  g.drawImage(c, bx, by);
}

// Muretti e staccionate continui: un'illustrazione viene "srotolata" lungo la linea, una fettina
// sottile dopo l'altra, così pietre e assi seguono le curve senza giunte.
// Tavole W/F (immagini/prompt-muretti-staccionate.txt) → img/muretti/<id>.webp e img/staccionate/<id>.webp
// (chiavi "muretti", "staccionate", "paletti" in risorse.json), strisce dall'alto in basso:
// W1 secco, pietra, rovina, roccia · W2 conci, mattoni, marmo, ghiaccio · W3 edera, arenaria, basalto, neve
// F1 rustica, bianca, vimini, canne · F2 ferro, corda, pali, croce · F3 paletti: rustica, bianca, vimini, canne, ferro, corda, croce, pietra.
// Ogni tipo: id, nome, illustrazione di ripiego finché non arriva la striscia dipinta (null = compare solo dopo).
export const TIPI_MURETTO = [
  ['secco', 'Pietra a secco', 'secco'], ['pietra', 'Pietre e malta', 'pietra'], ['rovina', 'Rovina con muschio', 'rovina'],
  ['conci', 'Conci squadrati', 'conci'], ['mattoni', 'Mattoni', 'mattoni'], ['roccia', 'Massi', 'roccia'],
  ['marmo', 'Marmo', 'marmo'], ['ghiaccio', 'Ghiaccio', 'ghiaccio'],
  ['edera', 'Coperto d\'edera', null], ['arenaria', 'Arenaria', null], ['basalto', 'Basalto', null], ['neve', 'Sotto la neve', null],
];
export const TIPI_STACCIONATA = [
  ['rustica', 'Tronchi', 'tronco'], ['assi', 'Assi', 'legno'], ['palizzata', 'Palizzata', 'palizzata'],
  ['bianca', 'Steccato bianco', null], ['vimini', 'Graticcio', null], ['canne', 'Canne', null],
  ['ferro', 'Ringhiera di ferro', null], ['corda', 'Corda e pali', null], ['pali', 'Pali appuntiti', null], ['croce', 'Steccato a croce', null],
];
// Siepi: tavole H1, H2 (immagini/prompt-siepi.txt) → img/siepi/<id>.webp. Finché non arrivano, la siepe usa
// il rivestimento dipinto indicato qui sotto (materiali), srotolato lungo la linea con i bordi frastagliati.
// H1 bosso, selvatica, rovi, fiorita · H2 spine, alloro, autunno, neve
export const TIPI_SIEPE = [
  ['bosso', 'Bosso potato', 'siepe'], ['selvatica', 'Siepe selvatica', 'edera'], ['rovi', 'Rovi e more', 'rovi'],
  ['fiorita', 'Siepe fiorita', 'fiori'], ['spine', 'Spine', 'spine'],
  ['alloro', 'Alloro scuro', null], ['autunno', 'Foglie d\'autunno', null], ['neve', 'Sotto la neve', null],
];
// Ringhiere: balconi, ballatoi, scale e sopra i muretti. Tavole RG1, RG2 (strisce) e RG3 (pilastrini) in
// immagini/prompt-ringhiere.txt → img/ringhiere/<id>.webp e img/pilastrini/<id>.webp. Finché non arrivano,
// ferro e corda usano le strisce delle staccionate (F2) e i loro paletti; gli altri tipi compaiono dopo.
// RG1 ferro, volute, colonnine, corrimano · RG2 balaustra, marmo, elfica, nanica · RG3 pilastrini dei primi otto.
// Ogni tipo: id, nome, striscia di ripiego (staccionate), paletto di ripiego (paletti).
export const TIPI_RINGHIERA = [
  ['ferro', 'Ferro battuto', 'ferro', 'ferro'], ['volute', 'Ferro a volute', null, null],
  ['colonnine', 'Colonnine di legno', null, null], ['corrimano', 'Corrimano di legno', null, null],
  ['balaustra', 'Balaustra di pietra', null, null], ['marmo', 'Balaustra di marmo', null, null],
  ['elfica', 'Rami intrecciati', null, null], ['nanica', 'Ottone nanico', null, null],
  ['corda', 'Corda e paletti', 'corda', 'corda'],
];
export const DIPINTI = { muretto: 'muretti', staccionata: 'staccionate', siepe: 'siepi', ringhiera: 'ringhiere' };
// Seconde versioni dipinte ("bianca-2", "bianca-3"...): ogni tracciato ne prende una, sempre la stessa (dal suo seme).
function versione(gruppo, id, seme) {
  const g = immagini[gruppo], v = [id];
  for (let n = 2; g[`${id}-${n}`]; n++) v.push(`${id}-${n}`);
  return g[v[(seme || 1) % v.length]] || g[id];
}
export const tipiDi = tipo => ({ muretto: TIPI_MURETTO, staccionata: TIPI_STACCIONATA, siepe: TIPI_SIEPE, ringhiera: TIPI_RINGHIERA })[tipo] || [];
export const tipiDisponibili = tipo => tipiDi(tipo).filter(([id, , rip]) => immagini[DIPINTI[tipo]]?.[id] || (tipo === 'ringhiera' ? rip && immagini.staccionate[rip] : rip));
export const PREDEFINITO = { muretto: 'secco', staccionata: 'rustica', siepe: 'bosso', ringhiera: 'ferro' };
const SCALA_TRAMA = .2;  // pixel del mondo per pixel della trama (512 px ≈ 1,6 caselle)
const PASSO_PALETTI = 2; // caselle tra un paletto e l'altro

function puntiFitti(t, ds) {
  const pts = [];
  for (let i = 0; i < t.punti.length - 1; i++) {
    const [ax, ay] = t.punti[i], [bx, by] = t.punti[i + 1], d = Math.hypot(bx - ax, by - ay) * S, n = Math.max(1, Math.ceil(d / ds));
    for (let j = 0; j < n; j++) pts.push({ x: (ax + (bx - ax) * j / n) * S, y: (ay + (by - ay) * j / n) * S, v: j === 0 ? i : -1 });
  }
  const u = t.punti[t.punti.length - 1]; pts.push({ x: u[0] * S, y: u[1] * S, v: t.punti.length - 1 });
  let s = 0;
  pts.forEach((p, i) => { if (i) s += Math.hypot(p.x - pts[i - 1].x, p.y - pts[i - 1].y); p.s = s; });
  const M = 4;
  pts.forEach((p, i) => { const a = pts[Math.max(0, i - M)], b = pts[Math.min(pts.length - 1, i + M)]; p.ang = Math.atan2(b.y - a.y, b.x - a.x); });
  return pts;
}
// Nastro: srotola la regione {x, w, y, h} dell'illustrazione (ripetuta in orizzontale) lungo i punti, alta L.
function nastro(q, pts, img, reg, L, ox0, bx, by) {
  const ds = 2 * NIT, k = L / reg.h, sw = Math.max(1, Math.min(reg.w, ds * 1.8 / k));
  for (const p of pts) {
    const sx = reg.x + Math.min(reg.w - sw, (ox0 + p.s / k) % reg.w);
    q.save(); q.translate(p.x - bx, p.y - by); q.rotate(p.ang);
    q.drawImage(img, sx, reg.y, sw, reg.h, -ds * .9, -L / 2, ds * 1.8, L); q.restore();
  }
}
function tela4(pts, pad) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of pts) { x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y); }
  const bx = Math.floor(x0 - pad), by = Math.floor(y0 - pad), c = tela(x1 - x0 + 2 * pad, y1 - y0 + 2 * pad);
  return { c, q: c.getContext('2d'), bx, by };
}
const conOmbra = (g, c, bx, by, L, forza = 1) => {
  g.save(); g.shadowColor = `rgba(0,0,0,${.55 * forza})`; g.shadowBlur = L * .35; g.shadowOffsetX = L * .12; g.shadowOffsetY = L * .2;
  g.drawImage(c, bx, by); g.restore();
};

function murettoContinuo(g, t, L) {
  const id = t.materiale || 'secco', dip = versione('muretti', id, t.seme);
  const rip = TIPI_MURETTO.find(x => x[0] === id)?.[2] || 'secco', img = dip || immagini.materiali[rip] || immagini.materiali.secco;
  if (!img) return;
  const pts = puntiFitti(t, 2 * NIT), { c, q, bx, by } = tela4(pts, Math.ceil(L * 1.5)), seme = t.seme || 1;
  const linea = () => { q.beginPath(); pts.forEach((p, i) => i ? q.lineTo(p.x - bx, p.y - by) : q.moveTo(p.x - bx, p.y - by)); };
  if (dip) nastro(q, pts, img, { x: 0, w: img.width, y: 0, h: img.height }, L * 1.35, seme * 977 % img.width, bx, by);
  else {
    const sh = Math.min(img.height, L / (SCALA_TRAMA * NIT)), sy = seme * 131 % Math.max(1, img.height - sh);
    // sotto: la stessa trama stesa, chiude gli spiragli nelle curve strette
    q.lineCap = 'butt'; q.lineJoin = 'round'; q.lineWidth = L * .96;
    const sotto = q.createPattern(img, 'repeat'); sotto.setTransform(new DOMMatrix().translate(-bx, -by).scale(SCALA_TRAMA * NIT, SCALA_TRAMA * NIT));
    q.strokeStyle = sotto; linea(); q.stroke();
    nastro(q, pts, img, { x: 0, w: img.width, y: sy, h: sh }, L, seme * 977 % img.width, bx, by);
    bordiIrregolari(q, t, pts, L, bx, by, linea);
  }
  conOmbra(g, c, bx, by, L);
  // ringhiera sopra il muretto (t.ringhiera = tipo): più stretta, lungo la cima
  if (t.ringhiera) ringhieraContinua(g, { ...t, materiale: t.ringhiera, ringhiera: null }, L * .5, pts);
}
// Sulla cima del muro (una trama piena) servono bordi irregolari e un po' di volume.
function bordiIrregolari(q, t, pts, L, bx, by, linea) {
  const R = rng(t.seme || 1);
  q.globalCompositeOperation = 'destination-out'; q.fillStyle = '#000';
  for (let i = 0; i < pts.length; i += 3) {
    const p = pts[i], lato = R() < .5 ? -1 : 1, o = lato * L * (.5 + R() * .04), r = L * (.04 + R() * .07);
    q.beginPath(); q.arc(p.x - bx - Math.sin(p.ang) * o, p.y - by + Math.cos(p.ang) * o, r, 0, 7); q.fill();
  }
  q.globalCompositeOperation = 'source-atop';
  q.filter = `blur(${L * .12}px)`; q.strokeStyle = 'rgba(20,14,8,.45)'; q.lineWidth = L * 1.05; linea(); q.stroke();
  q.filter = 'none'; q.globalCompositeOperation = 'source-over';
}

// Siepe: una fascia continua di foglie lungo la linea. Con la striscia dipinta (tavole H) si srotola quella;
// prima, il rivestimento dipinto steso lungo la linea, con i bordi mangiucchiati come foglie e un'ombra più alta.
function siepeContinua(g, t, L) {
  const id = t.materiale || 'bosso', dip = versione('siepi', id, t.seme);
  const rip = TIPI_SIEPE.find(x => x[0] === id)?.[2] || 'siepe', img = dip || immagini.materiali[rip] || immagini.materiali.siepe;
  if (!img) return;
  const pts = puntiFitti(t, 2 * NIT), { c, q, bx, by } = tela4(pts, Math.ceil(L * 1.5)), seme = t.seme || 1;
  const linea = () => { q.beginPath(); pts.forEach((p, i) => i ? q.lineTo(p.x - bx, p.y - by) : q.moveTo(p.x - bx, p.y - by)); };
  if (dip) nastro(q, pts, img, { x: 0, w: img.width, y: 0, h: img.height }, L * 1.3, seme * 977 % img.width, bx, by);
  else {
    // la trama stesa a pennello largo, con le punte arrotondate: niente pezzi, niente spiragli nelle curve
    q.lineCap = 'round'; q.lineJoin = 'round'; q.lineWidth = L;
    const m = q.createPattern(img, 'repeat'); m.setTransform(new DOMMatrix().translate(-bx - seme * 37 % 512, -by).scale(SCALA_TRAMA * NIT * 1.4, SCALA_TRAMA * NIT * 1.4));
    q.strokeStyle = m; linea(); q.stroke();
    // bordo di foglie: morsi tondi tolti e ciuffi aggiunti, della stessa trama
    const R = rng(seme);
    for (let i = 0; i < pts.length; i += 2) {
      const p = pts[i], lato = R() < .5 ? -1 : 1, fuori = R() < .5, o = lato * L * (fuori ? .5 : .52), r = L * (.06 + R() * .08);
      q.globalCompositeOperation = fuori ? 'source-over' : 'destination-out'; q.fillStyle = fuori ? m : '#000';
      q.beginPath(); q.arc(p.x - bx - Math.sin(p.ang) * o, p.y - by + Math.cos(p.ang) * o, r, 0, 7); q.fill();
    }
    // volume: più scura ai bordi, più chiara in cima
    q.globalCompositeOperation = 'source-atop';
    q.filter = `blur(${L * .14}px)`; q.strokeStyle = 'rgba(10,22,6,.5)'; q.lineWidth = L * 1.1; linea(); q.stroke();
    q.strokeStyle = 'rgba(255,250,200,.12)'; q.lineWidth = L * .35; linea(); q.stroke();
    q.filter = 'none'; q.globalCompositeOperation = 'source-over';
  }
  conOmbra(g, c, bx, by, L, 1.1);
}

// Staccionata: traverse continue lungo la linea, un paletto ogni due caselle (e a capi e spigoli).
const girate = new Map();
function girata(img) {
  if (girate.has(img)) return girate.get(img);
  const c = tela(img.height, img.width), q = c.getContext('2d');
  q.translate(c.width, 0); q.rotate(Math.PI / 2); q.drawImage(img, 0, 0); girate.set(img, c); return c;
}
function staccionataContinua(g, t, L) {
  const id = t.materiale || 'rustica', dip = versione('staccionate', id, t.seme), rip = TIPI_STACCIONATA.find(x => x[0] === id)?.[2] || 'tronco';
  let img = dip, reg, H = L * .9, paletti = id !== 'palizzata' && id !== 'pali';
  if (dip) { reg = { x: 0, w: dip.width, y: 0, h: dip.height }; H = L * 1.6; }
  else if (rip === 'tronco') {
    const asse = immagini.oggetti['asse-staccionata']?.[0]; if (!asse) return;
    const r = ritaglio(asse); img = r.tela; reg = { x: r.w * .12, w: r.w * .76, y: 0, h: r.h }; // il tronco senza le due teste
  } else {
    img = immagini.materiali[rip]; if (!img) return;
    if (rip === 'legno') img = girata(img); // le assi sono dipinte in verticale: le mettiamo per lungo
    if (rip === 'palizzata') H = L * 1.4;
    reg = { x: 0, w: img.width, y: (t.seme || 1) * 131 % (img.height * .7), h: img.height * (rip === 'palizzata' ? .19 : .1) };
  }
  const pts = puntiFitti(t, 2 * NIT), { c, q, bx, by } = tela4(pts, Math.ceil(L * 3)), seme = t.seme || 1;
  if (!dip && paletti) {
    // due traverse parallele, sottili, come una staccionata vera vista dall'alto
    const sposta = o => pts.map(p => ({ ...p, x: p.x - Math.sin(p.ang) * o, y: p.y + Math.cos(p.ang) * o }));
    const h = H * .55;
    nastro(q, sposta(-L * .26), img, reg, h, seme * 577 % reg.w, bx, by);
    nastro(q, sposta(L * .26), img, reg, h, seme * 311 % reg.w, bx, by);
    // legno più caldo, come il resto della mappa
    q.globalCompositeOperation = 'source-atop'; q.fillStyle = 'rgba(132,88,46,.38)'; q.fillRect(0, 0, c.width, c.height); q.globalCompositeOperation = 'source-over';
  } else nastro(q, pts, img, reg, H, seme * 577 % reg.w, bx, by);
  conOmbra(g, c, bx, by, L, .7);
  if (!paletti) return;
  const pal = immagini.paletti?.[id] || immagini.oggetti.paletto?.[0]; if (!pal) return;
  pianta(g, t, pts, pal, Math.max(L * 1.15, S * .24), PASSO_PALETTI);
}
// Paletti (o pilastrini) lungo la linea: ai capi, agli spigoli e ogni `passo` caselle, spaziati in modo uguale.
function pianta(g, t, pts, pal, d, passo) {
  const tot = pts[pts.length - 1].s, posti = [];
  const metti = p => { if (!posti.some(o => Math.abs(o.s - p.s) < S * .6)) posti.push(p); };
  metti(pts[0]); metti(pts[pts.length - 1]);
  // spigoli dei tracciati a punti
  for (let i = 1; i < t.punti.length - 1; i++) {
    const [a, b, e] = [t.punti[i - 1], t.punti[i], t.punti[i + 1]];
    let da = Math.atan2(e[1] - b[1], e[0] - b[0]) - Math.atan2(b[1] - a[1], b[0] - a[0]); da = Math.abs(Math.atan2(Math.sin(da), Math.cos(da)));
    if (da > .6) { const p = pts.find(x => x.v === i); if (p) metti(p); }
  }
  // un paletto ogni due caselle, spaziati in modo uguale fra un capo e l'altro
  const n = Math.max(1, Math.round(tot / (passo * S)));
  for (let j = 1; j < n; j++) { const s = tot * j / n; let p = pts.find(x => x.s >= s) || pts[pts.length - 1]; metti(p); }
  g.save(); g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = d * .25; g.shadowOffsetX = d * .1; g.shadowOffsetY = d * .15;
  const r = ritaglio(pal);
  // ritaglio() dà la figura già ritagliata (e messa in orizzontale) nella sua tela
  for (const p of posti) g.drawImage(r.tela, 0, 0, r.w, r.h, p.x - d / 2, p.y - d / 2, d, d);
  g.restore();
}

// Ringhiera: la striscia dipinta (o quella di ripiego) srotolata lungo la linea, con un pilastrino ogni casella e mezza.
// pts già pronti quando sta sopra un muretto.
function ringhieraContinua(g, t, L, pts) {
  const id = t.materiale || 'ferro', tipo = TIPI_RINGHIERA.find(x => x[0] === id) || TIPI_RINGHIERA[0];
  const img = versione('ringhiere', id, t.seme) || (tipo[2] && immagini.staccionate[tipo[2]]); if (!img) return;
  pts = pts || puntiFitti(t, 2 * NIT);
  const H = L * 1.7, { c, q, bx, by } = tela4(pts, Math.ceil(L * 3));
  nastro(q, pts, img, { x: 0, w: img.width, y: 0, h: img.height }, H, (t.seme || 1) * 577 % img.width, bx, by);
  conOmbra(g, c, bx, by, L, .6);
  const pal = immagini.pilastrini?.[id] || (tipo[3] && immagini.paletti?.[tipo[3]]); if (!pal) return;
  pianta(g, t, pts, pal, Math.max(L * 1.6, S * .2), 1.5);
}

// Anteprima mentre si traccia: si disegna direttamente sullo schermo, in pixel del mondo.
export function disegnaTracciato(g, t) { g.save(); g.scale(1 / NIT, 1 / NIT); tracciato(g, t); g.restore(); }
function tracciato(g, t) {
  const L = (t.larghezza || 1) * S, info = INFO_TR[t.tipo];
  if (info?.disegno) { const img = immagini.trame[info.disegno]; if (img) striscia(g, t, img, L); return; }
  if (t.tipo === 'muretto') return murettoContinuo(g, t, L);
  if (t.tipo === 'staccionata') return staccionataContinua(g, t, L);
  if (t.tipo === 'ringhiera') return ringhieraContinua(g, t, L);
  if (t.tipo === 'siepe') return siepeContinua(g, t, L);
}
export function disegnaTracciati(sc) {
  const c = tela(sc.griglia.w * S, sc.griglia.h * S), g = c.getContext('2d');
  for (const t of sc.tracciati) if (t.punti.length > 1) tracciato(g, t);
  return c;
}

// ---------- Strutture: muri e aperture ----------
const motivi = new Map();
// colori di partenza delle versioni precedenti: valgono come "nessuna tinta"
const VECCHI_COLORI = new Set(['#8d857b', '#9a5a3c', '#7a5230', '#cdbf9f', '#5a534c', '#6b5238']);
// L'illustrazione ha righe verticali nette (assi, tronchi, canne)? Si confrontano i salti di colore in orizzontale e in
// verticale su una copia piccola: con le venature in verticale i salti lungo x sono molto più forti.
function venaturaVerticale(c) {
  const n = 96, t = tela(n, n), q = t.getContext('2d'); q.drawImage(c, 0, 0, n, n);
  const d = q.getImageData(0, 0, n, n).data, l = i => d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11;
  let sx = 0, sy = 0;
  for (let y = 0; y < n - 1; y++) for (let x = 0; x < n - 1; x++) { const i = (y * n + x) * 4, v = l(i); sx += Math.abs(v - l(i + 4)); sy += Math.abs(v - l(i + n * 4)); }
  return sx > sy * 1.35;
}
function motivoMuro(g, materiale, colore) {
  const k = materiale + colore; if (motivi.has(k)) return motivi.get(k);
  const info = MATERIALI.find(m => m.id === materiale), img = immagini.materiali?.[info?.disegno || materiale] || immagini.materiali?.pietra;
  if (!img) return colore; // immagine non ancora caricata
  const N = 512, c = tela(N, N), x = c.getContext('2d');
  x.drawImage(img, 0, 0, N, N);
  // tinta scelta dal master: si colora l'illustrazione, senza ridisegnarla
  if (colore && colore !== info?.colore && !VECCHI_COLORI.has(colore)) { x.globalCompositeOperation = 'color'; x.globalAlpha = .7; x.fillStyle = colore; x.fillRect(0, 0, N, N); }
  const m = g.createPattern(c, 'repeat'); m.setTransform(new DOMMatrix().scale(CELLA / N * NIT, CELLA / N * NIT)); // un'illustrazione = una casella
  m.gira = venaturaVerticale(c); // assi e tronchi dipinti in verticale: nel muro vanno girati per correre lungo il tratto
  motivi.set(k, m); return m;
}
export const svuotaMotivi = () => motivi.clear();

const MARGINE = 1; // caselle oltre il bordo, per i muri sul perimetro
// Quadrilateri dei tratti di un muro, in pixel della tela: giunte a punta (fino a 3 volte lo spessore, come il contorno),
// capi quadrati nei muri aperti. Ogni pezzo sborda di poco nei vicini, così fra un tratto e l'altro non resta un filo chiaro.
function pezziMuro(m, h) {
  const P = m.punti.map(([x, y]) => ({ x: x * S, y: y * S })), n = P.length, chiuso = m.chiuso && n > 2, segs = [];
  const nSeg = chiuso ? n : n - 1;
  for (let i = 0; i < nSeg; i++) { const a = P[i], b = P[(i + 1) % n], L = Math.hypot(b.x - a.x, b.y - a.y) || 1e-6; segs.push({ a, b, L, d: { x: (b.x - a.x) / L, y: (b.y - a.y) / L } }); }
  // punto sinistro (+1) o destro (-1) della giunta al vertice tra il tratto p e il tratto q
  const giunta = (v, p, q, lato) => {
    const n0 = { x: -p.d.y, y: p.d.x }, n1 = { x: -q.d.y, y: q.d.x }, mx = n0.x + n1.x, my = n0.y + n1.y, ml = Math.hypot(mx, my);
    if (ml < 1e-6) return { x: v.x + n0.x * h * lato, y: v.y + n0.y * h * lato };
    const k = Math.min(3, 1 / Math.max(1e-6, (mx * n0.x + my * n0.y) / ml));
    return { x: v.x + mx / ml * h * k * lato, y: v.y + my / ml * h * k * lato };
  };
  const capo = (v, s, lato, verso) => ({ x: v.x - s.d.y * h * lato + s.d.x * h * verso, y: v.y + s.d.x * h * lato + s.d.y * h * verso });
  const e = .6 * NIT; // sbordo
  return segs.map((s, i) => {
    const prima = chiuso || i > 0 ? segs[(i - 1 + nSeg) % nSeg] : null, dopo = chiuso || i < nSeg - 1 ? segs[(i + 1) % nSeg] : null;
    const Ls = prima ? giunta(s.a, prima, s, 1) : capo(s.a, s, 1, -1), Rs = prima ? giunta(s.a, prima, s, -1) : capo(s.a, s, -1, -1);
    const Le = dopo ? giunta(s.b, s, dopo, 1) : capo(s.b, s, 1, 1), Re = dopo ? giunta(s.b, s, dopo, -1) : capo(s.b, s, -1, 1);
    const sb = (q, k) => [q.x + s.d.x * e * k, q.y + s.d.y * e * k];
    return { poly: [sb(Ls, -1), sb(Le, 1), sb(Re, 1), sb(Rs, -1)], a: s.a, ang: Math.atan2(s.d.y, s.d.x), L: s.L };
  });
}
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
    g.strokeStyle = '#1c140e'; g.lineWidth = sp + 4 * NIT; g.stroke(p);
    // riempimento: ogni tratto è un quadrilatero (con le giunte a punta) e la trama gira con lui, così file di mattoni,
    // assi e conci seguono il muro anche in diagonale e lungo le curve, invece di restare dritte come una carta da parati
    const pezzi = pezziMuro(m, sp / 2);
    let lungo = 0;
    pezzi.forEach(({ poly, a, ang, L }, i) => {
      const t = m.tratti?.[i], mot = motivoMuro(g, t?.materiale || m.materiale || 'pietra', t?.colore || m.colore || '#8d857b');
      if (typeof mot !== 'string') mot.setTransform(new DOMMatrix().translate(a.x * S, a.y * S).rotate(ang * 180 / Math.PI).translate(-lungo, -sp / 2).rotate(mot.gira ? 90 : 0).scale(CELLA / 512 * NIT));
      g.fillStyle = mot; g.beginPath(); poly.forEach(([x, y], j) => j ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.fill();
      lungo += L;
    });
  }
  // aperture: si buca il muro, poi si disegna la porta o la finestra
  for (const ap of sc.aperture) {
    const m = sc.muri.find(x => x.id === ap.muro); if (!m) continue;
    const pos = posaApertura(m, ap); if (!pos) continue;
    const sp = (m.spessore || .25) * S, hw = (ap.larghezza || 1) * S / 2, info = perApertura(ap.tipo);
    g.save(); g.translate(pos.x * S, pos.y * S); g.rotate(pos.ang);
    if (info.segreta && !ap.aperta) {
      if (vistaMaster) { g.setLineDash([6 * NIT, 5 * NIT]); g.strokeStyle = 'rgba(224,180,90,.9)'; g.lineWidth = 2 * NIT; g.strokeRect(-hw, -sp / 2 - 3 * NIT, 2 * hw, sp + 6 * NIT); }
      g.restore(); continue;
    }
    g.globalCompositeOperation = 'destination-out'; g.fillRect(-hw, -sp / 2 - 3 * NIT, 2 * hw, sp + 6 * NIT);
    g.globalCompositeOperation = 'source-over';
    const chiave = immagini.oggetti[ap.disegno]?.[0] ? ap.disegno : DISEGNO_APERTURA[ap.tipo], dis = immagini.oggetti[chiave]?.[0];
    if (dis) { disegnaApertura(g, dis, ap, hw, sp, chiave); stipite0(g, m, sp, -hw); stipite0(g, m, sp, hw); }
    g.restore();
  }
  return { tela: c, margine: MARGINE, nit: NIT };
}

// Porta o finestra disegnata: l'illustrazione (ritagliata dai margini trasparenti) riempie il varco.
// Molte tavole hanno i pilastri dipinti ai due capi: restano fermi nel muro e si muove solo il battente.
// Porte doppie e cancelli a due ante si aprono in due metà, ognuna sul proprio cardine.
const DUE_BATTENTI = new Set(['porta-doppia', 'porta-doppia-intagliata', 'porta-doppia-castello', 'porta-oro', 'porta-stalla', 'porta-chiesa',
  'cancello-ferro', 'cancello-giardino', 'cancello-cimitero-2']);
const SI_ALZA = new Set(['saracinesca', 'saracinesca-legno']); // saracinesche: aperte salgono dentro il muro
const SPARISCE = new Set(['barriera-energia']);                // barriere magiche: aperte si spengono
const ritagli = new WeakMap();
function ritaglio(img) {
  if (ritagli.has(img)) return ritagli.get(img);
  const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
  const g = c.getContext('2d'); g.drawImage(img, 0, 0); const d = g.getImageData(0, 0, c.width, c.height).data;
  let x0 = c.width, y0 = c.height, x1 = 0, y1 = 0;
  for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3] > 40) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  const r = x1 > x0 ? { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 } : { x: 0, y: 0, w: img.width, h: img.height };
  // sempre in orizzontale, lungo il muro (le tavole disegnate in verticale si girano)
  const ruota = r.h > r.w, W = ruota ? r.h : r.w, H = ruota ? r.w : r.h, o = document.createElement('canvas'); o.width = W; o.height = H;
  const q = o.getContext('2d');
  if (ruota) { q.translate(W, 0); q.rotate(Math.PI / 2); }
  q.drawImage(img, r.x, r.y, r.w, r.h, 0, 0, r.w, r.h);
  const out = { tela: o, w: W, h: H, ...pilastri(q.getImageData(0, 0, W, H).data, W, H) };
  ritagli.set(img, out); return out;
}
// Larghezza dei pilastri dipinti ai capi: colonne più alte del battente, che finiscono con un gradino netto.
function pilastri(d, W, H) {
  const alt = new Array(W);
  for (let x = 0; x < W; x++) { let t = -1, b = -1; for (let y = 0; y < H; y++) if (d[(y * W + x) * 4 + 3] > 40) { if (t < 0) t = y; b = y; } alt[x] = t < 0 ? 0 : b - t + 1; }
  const capo = col => {
    let rif = 0;
    for (let i = Math.round(W * .02); i < Math.round(W * .22); i++) {
      const v = alt[col(i)];
      if (i < W * .07) { rif = Math.max(rif, v); continue; }
      if (v < rif * .93) return i;
    }
    return 0;
  };
  return { jL: capo(i => i), jR: capo(i => W - 1 - i) };
}
function disegnaApertura(g, img, ap, hw, sp, chiave) {
  const r = ritaglio(img), lung = 2 * hw, spess = Math.max(sp * 1.1, Math.min(lung * r.h / r.w, sp * 2.2));
  const k = lung / r.w, aperta = ap.aperta && !/finestra|arco/.test(ap.tipo), v = ap.verso || 1;
  g.save();
  g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = 6 * NIT; g.shadowOffsetY = 2 * NIT;
  // pezzo dell'illustrazione da sx a dx (pixel della tavola), messo in x (mondo) lungo il muro
  const pezzo = (sx, sw, x) => { if (sw > 0) g.drawImage(r.tela, sx, 0, sw, r.h, x, -spess / 2, sw * k, spess); };
  if (!aperta) { pezzo(0, r.w, -hw); g.restore(); return; }
  const { jL, jR } = r, xL = -hw + jL * k, xR = hw - jR * k, luce = xR - xL;
  pezzo(0, jL, -hw); pezzo(r.w - jR, jR, xR); // i pilastri restano al loro posto
  if (SPARISCE.has(chiave)) { g.restore(); return; }
  if (SI_ALZA.has(chiave)) { // salita nel muro: se ne vede solo il bordo inferiore, schiacciato contro la parete
    g.drawImage(r.tela, jL, r.h * .78, r.w - jL - jR, r.h * .22, xL, -spess / 2, luce, spess * .22); g.restore(); return;
  }
  const anta = (sx, sw, cardine, verso) => { // l'anta gira sul suo cardine, verso l'esterno del varco
    g.save(); g.translate(cardine, 0); g.rotate(verso * 1.35 * v);
    g.drawImage(r.tela, sx, 0, sw, r.h, cardine === xL ? 0 : -sw * k, -spess / 2, sw * k, spess); g.restore();
  };
  const largo = r.w - jL - jR;
  if (DUE_BATTENTI.has(chiave) || ap.tipo === 'doppia') { const m = largo / 2; anta(jL, m, xL, -1); anta(jL + m, largo - m, xR, 1); }
  else anta(jL, largo, xL, -1);
  g.restore();
}
function stipite0(g, m, sp, x0) { const n = NIT; g.fillStyle = '#1c140e'; g.fillRect(x0 - 3 * n, -sp / 2 - 2 * n, 6 * n, sp + 4 * n); g.fillStyle = mescola(m.colore || '#8d857b', .1); g.fillRect(x0 - 1.5 * n, -sp / 2, 3 * n, sp); }
