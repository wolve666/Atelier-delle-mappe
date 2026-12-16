// Atelier · Forme base dei muri (costruzione "stile The Sims", tappa A1).
// Una forma è una polilinea chiusa di muri normali: dopo si modifica come gli altri (vertici, tratti, porte).
// - genera(): i punti della forma da due punti trascinati (angolo-angolo oppure centro-bordo).
// - fondi(): la forma nuova si unisce in un solo contorno ai muri chiusi che sovrappone in parte.
//   Una stanza tutta dentro (o tutta fuori) non si tocca: così le stanze interne restano intatte.
import pc from './lib/polygon-clipping.js';
import { dist, suSegmento, segmenti, posaApertura } from './geometria.js';
import { uid } from '../ponte/scena.js';

export const FORME = [
  { id: 'rettangolo', nome: 'Rettangolo', aiuto: 'Trascina da un angolo all’altro.' },
  { id: 'triangolo', nome: 'Triangolo', aiuto: 'Trascina da un angolo all’altro: la punta va verso dove sei partito.' },
  { id: 'cerchio', nome: 'Cerchio', aiuto: 'Trascina dal centro verso il bordo.' },
  { id: 'ovale', nome: 'Ovale', aiuto: 'Trascina da un angolo all’altro del riquadro che lo contiene.' },
  { id: 'poligono', nome: 'Poligono', aiuto: 'Trascina dal centro verso un vertice: decidi anche la rotazione.' },
];
export const LATI = [3, 4, 5, 6, 7, 8, 10, 12];

const r3 = v => Math.round(v * 1000) / 1000;
// Lati delle curve lunghi circa una casella (porte e finestre ci stanno), in multipli di 4 per la simmetria.
const latiCurva = perimetro => Math.max(12, Math.min(96, Math.round(perimetro / 4) * 4));

// Punti della forma ({x,y} in caselle) tra a (inizio) e b (punto attuale). null se troppo piccola.
export function genera(forma, a, b, lati = 6) {
  const x0 = Math.min(a.x, b.x), y0 = Math.min(a.y, b.y), x1 = Math.max(a.x, b.x), y1 = Math.max(a.y, b.y), w = x1 - x0, h = y1 - y0;
  let p;
  if (forma === 'rettangolo') { if (w <= 0 || h <= 0) return null; p = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]; }
  else if (forma === 'triangolo') {
    if (w <= 0 || h <= 0) return null;
    p = b.y >= a.y ? [[x0 + w / 2, y0], [x1, y1], [x0, y1]] : [[x0, y0], [x1, y0], [x0 + w / 2, y1]];
  } else if (forma === 'ovale') {
    if (w <= 0 || h <= 0) return null;
    const rx = w / 2, ry = h / 2, n = latiCurva(Math.PI * (3 * (rx + ry) - Math.sqrt((3 * rx + ry) * (rx + 3 * ry))));
    p = Array.from({ length: n }, (_, i) => { const t = i / n * 2 * Math.PI; return [x0 + rx + rx * Math.cos(t), y0 + ry + ry * Math.sin(t)]; });
  } else if (forma === 'cerchio') {
    const r = dist(a, b); if (r < .25) return null;
    const n = latiCurva(2 * Math.PI * r);
    p = Array.from({ length: n }, (_, i) => { const t = i / n * 2 * Math.PI; return [a.x + r * Math.cos(t), a.y + r * Math.sin(t)]; });
  } else if (forma === 'poligono') {
    const r = dist(a, b); if (r < .25) return null;
    const n = Math.max(3, lati | 0), a0 = Math.atan2(b.y - a.y, b.x - a.x);
    p = Array.from({ length: n }, (_, i) => { const t = a0 + i / n * 2 * Math.PI; return [a.x + r * Math.cos(t), a.y + r * Math.sin(t)]; });
  } else return null;
  return p.map(([x, y]) => ({ x: r3(x), y: r3(y) }));
}

// Misura da mostrare mentre si trascina.
export function misura(forma, a, b, metri) {
  const n = v => +v.toFixed(1), m = metri || 1.5;
  if (forma === 'cerchio' || forma === 'poligono') { const r = dist(a, b); return `raggio ${n(r)} · ${n(r * m)} m`; }
  const w = Math.abs(b.x - a.x), h = Math.abs(b.y - a.y);
  return `${n(w)} × ${n(h)} · ${n(w * m)} × ${n(h * m)} m`;
}

// ---------- Fusione ----------
const anello = m => m.punti.map(v => [v[0], v[1]]);
const area = mp => mp.reduce((s, poli) => s + poli.reduce((t, ring, k) => {
  let a = 0; for (let i = 0; i < ring.length; i++) { const u = ring[i], v = ring[(i + 1) % ring.length]; a += u[0] * v[1] - v[0] * u[1]; }
  return t + (k ? -1 : 1) * Math.abs(a / 2);
}, 0), 0);

// Muri chiusi che la forma sovrappone in parte (non quelli tutti dentro o tutti fuori, non quelli che la contengono).
export function daFondere(muri, punti) {
  const nuova = [punti.map(v => [v.x, v.y])], aN = area([nuova]);
  return muri.filter(m => {
    if (!m.chiuso || m.punti.length < 3 || m.bloccato) return false;
    const vecchia = [anello(m)];
    let comune; try { comune = area(pc.intersection(nuova, vecchia)); } catch { return false; }
    if (comune < .01) return false;
    const aV = area([vecchia]);
    return comune < aV - .01 && comune < aN - .01;
  });
}

// Materiale del tratto i di un muro (proprio del tratto, oppure del muro).
const matTratto = (m, i) => ({ materiale: m.tratti?.[i]?.materiale || m.materiale, colore: m.tratti?.[i]?.colore || m.colore });

// Unisce la forma nuova (muro già costruito, non ancora nella scena) con i muri da fondere.
// Restituisce i muri nuovi (uno per contorno: esterno ed eventuali buchi) e sistema porte e finestre.
export function fondi(sc, nuovo, vecchi) {
  const tutti = [...vecchi, nuovo], base = vecchi[0];
  let unione; try { unione = pc.union(...tutti.map(m => [anello(m)])); } catch { return null; }
  // Aperture dei muri fusi: centro e direzione del tratto, per rimetterle sul contorno nuovo.
  const ids = new Set(vecchi.map(m => m.id)), aperture = [];
  for (const ap of sc.aperture) if (ids.has(ap.muro)) { const m = vecchi.find(x => x.id === ap.muro), q = posaApertura(m, ap); if (q) aperture.push({ ap, q }); }
  const vecchiSeg = tutti.flatMap(m => segmenti(m).map(([a, b], i) => ({ a, b, m, i })));
  const risultato = [];
  for (const poli of unione) for (const ring of poli) {
    let pts = ring.slice(0, -1).map(([x, y]) => [r3(x), r3(y)]);
    pts = pts.filter((v, i) => { const u = pts[(i + pts.length - 1) % pts.length]; return Math.hypot(v[0] - u[0], v[1] - u[1]) > 1e-3; });
    // materiale di ogni tratto nuovo: quello del tratto vecchio su cui sta
    const mat = pts.map((v, i) => {
      const w = pts[(i + 1) % pts.length], c = { x: (v[0] + w[0]) / 2, y: (v[1] + w[1]) / 2 };
      let best = null; for (const s of vecchiSeg) { const d = suSegmento(c, s.a, s.b).d; if (!best || d < best.d) best = { d, s }; }
      return best ? matTratto(best.s.m, best.s.i) : { materiale: base.materiale, colore: base.colore };
    });
    // punti in linea con lo stesso materiale prima e dopo: si tolgono (un lato diviso in due torna intero)
    for (let i = pts.length - 1; pts.length > 3 && i >= 0; i--) {
      const n = pts.length, u = pts[(i + n - 1) % n], v = pts[i], w = pts[(i + 1) % n];
      const cross = (v[0] - u[0]) * (w[1] - v[1]) - (v[1] - u[1]) * (w[0] - v[0]);
      const mu = mat[(i + n - 1) % n], mv = mat[i];
      if (Math.abs(cross) < 1e-6 && mu.materiale === mv.materiale && mu.colore === mv.colore) { pts.splice(i, 1); mat.splice(i, 1); }
    }
    if (pts.length < 3) continue;
    const tratti = {}; mat.forEach((x, i) => { if (x.materiale !== base.materiale || x.colore !== base.colore) tratti[i] = x; });
    const { tratti: _t, punti: _p, id: _i, ...resto } = base;
    risultato.push({ ...structuredClone(resto), id: uid(), punti: pts, chiuso: true, tratti });
  }
  // porte e finestre: sul tratto nuovo più vicino; se il loro tratto è sparito dentro la forma, si tolgono
  const via = new Set();
  for (const { ap, q } of aperture) {
    let best = null;
    for (const m of risultato) segmenti(m).forEach(([a, b], seg) => { const s = suSegmento(q, a, b); if (!best || s.d < best.d) best = { m, seg, a, b, ...s }; });
    if (!best || best.d > .05) { via.add(ap.id); continue; }
    const L = dist(best.a, best.b), u = { x: (best.b.x - best.a.x) / L, y: (best.b.y - best.a.y) / L };
    const lw = Math.min(ap.larghezza || 1, L), pos = Math.max(lw / 2, Math.min(L - lw / 2, best.t * L));
    if (u.x * q.u.x + u.y * q.u.y < 0) ap.verso = -(ap.verso || 1);
    Object.assign(ap, { muro: best.m.id, seg: best.seg, t: r3(pos / L), larghezza: lw });
  }
  sc.aperture = sc.aperture.filter(a => !via.has(a.id));
  sc.muri = sc.muri.filter(m => !ids.has(m.id));
  sc.muri.push(...risultato);
  return risultato;
}
