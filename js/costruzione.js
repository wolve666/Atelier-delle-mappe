// Atelier · costruzione "stile The Sims", tappe A2-A4: secchiello, archi, taglia.
// - regione(): le caselle di una stanza (fermate dai muri, porte comprese) e i tratti di muro che la chiudono;
// - arcoDue / arcoTre: i punti di un arco di muro (mezzo cerchio tra due punti, o per tre punti);
// - taglia(): toglie da un muro solo il pezzo tra due incroci con altri muri, come il "taglia" di AutoCAD.
import { segmenti, suSegmento, dist } from './geometria.js';

const EPS = 1e-6;
// Incrocio tra i segmenti p1-p2 e p3-p4: parametro lungo il primo (0..1) oppure null.
function incrocio(p1, p2, p3, p4) {
  const d1x = p2.x - p1.x, d1y = p2.y - p1.y, d2x = p4.x - p3.x, d2y = p4.y - p3.y, den = d1x * d2y - d1y * d2x;
  if (Math.abs(den) < EPS) return null;
  const t = ((p3.x - p1.x) * d2y - (p3.y - p1.y) * d2x) / den, u = ((p3.x - p1.x) * d1y - (p3.y - p1.y) * d1x) / den;
  return t >= -EPS && t <= 1 + EPS && u >= -EPS && u <= 1 + EPS ? t : null;
}

// Stanza attorno alla casella (cx, cy): si passa da una casella all'altra solo se nessun muro sta in mezzo.
// Se non è chiusa (arriva al bordo libero della mappa) si prendono solo le caselle dello stesso terreno, come un
// secchiello normale. Restituisce { celle: [indici], chiusa, lati: Map(muro → Set(tratti)) }.
export function regione(sc, cx, cy) {
  const { w, h } = sc.griglia, segs = [];
  for (const m of sc.muri) segmenti(m).forEach(([a, b], i) => segs.push({ m, i, a, b, x0: Math.min(a.x, b.x), x1: Math.max(a.x, b.x), y0: Math.min(a.y, b.y), y1: Math.max(a.y, b.y) }));
  // il primo muro che sta tra due centri (anche fuori mappa, per sapere se il bordo è chiuso)
  const muroTra = (x0, y0, x1, y1) => {
    const p = { x: x0 + .5, y: y0 + .5 }, q = { x: x1 + .5, y: y1 + .5 }, bx0 = Math.min(p.x, q.x), bx1 = Math.max(p.x, q.x), by0 = Math.min(p.y, q.y), by1 = Math.max(p.y, q.y);
    const out = [];
    for (const s of segs) if (s.x1 >= bx0 - EPS && s.x0 <= bx1 + EPS && s.y1 >= by0 - EPS && s.y0 <= by1 + EPS && incrocio(p, q, s.a, s.b) != null) out.push(s);
    return out;
  };
  const giro = (stesso) => {
    const vista = new Uint8Array(w * h), celle = [], lati = new Map(); let chiusa = true;
    const t0 = sc.terreno[cy * w + cx], coda = [[cx, cy]]; vista[cy * w + cx] = 1;
    while (coda.length) {
      const [x, y] = coda.pop(); celle.push(y * w + x);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy, muri = muroTra(x, y, nx, ny);
        if (muri.length) { for (const s of muri) { if (!lati.has(s.m)) lati.set(s.m, new Set()); lati.get(s.m).add(s.i); } continue; }
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) { chiusa = false; continue; }
        const j = ny * w + nx; if (vista[j]) continue;
        if (stesso && sc.terreno[j] !== t0) continue;
        vista[j] = 1; coda.push([nx, ny]);
      }
    }
    return { celle, chiusa, lati };
  };
  const r = giro(false);
  return r.chiusa ? r : { ...giro(true), chiusa: false };
}

// ---------- Archi ----------
const passi = (L) => Math.max(8, Math.min(96, Math.round(L / .5)));
// Mezzo cerchio da a a b, gonfio a destra di chi va da a verso b (al contrario per l'altro lato).
export function arcoDue(a, b) {
  const r = dist(a, b) / 2; if (r < .25) return null;
  const c = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, a0 = Math.atan2(a.y - c.y, a.x - c.x), n = passi(Math.PI * r);
  return Array.from({ length: n + 1 }, (_, i) => { const t = a0 - Math.PI * i / n; return { x: c.x + r * Math.cos(t), y: c.y + r * Math.sin(t) }; });
}
// Arco che parte da a, passa per m e arriva a b. Se i tre punti sono in fila è un muro dritto.
export function arcoTre(a, m, b) {
  const d = 2 * (a.x * (m.y - b.y) + m.x * (b.y - a.y) + b.x * (a.y - m.y));
  if (Math.abs(d) < 1e-3 || dist(a, b) < .25) return dist(a, b) < .25 ? null : [a, b];
  const a2 = a.x * a.x + a.y * a.y, m2 = m.x * m.x + m.y * m.y, b2 = b.x * b.x + b.y * b.y;
  const c = { x: (a2 * (m.y - b.y) + m2 * (b.y - a.y) + b2 * (a.y - m.y)) / d, y: (a2 * (b.x - m.x) + m2 * (a.x - b.x) + b2 * (m.x - a.x)) / d };
  const r = dist(a, c); if (r > 200) return [a, b];
  const ang = p => Math.atan2(p.y - c.y, p.x - c.x), norm = v => ((v % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
  const ta = ang(a), dm = norm(ang(m) - ta), db = norm(ang(b) - ta);
  const giro = dm < db ? db : db - 2 * Math.PI; // il verso che passa per m
  const n = passi(Math.abs(giro) * r);
  return Array.from({ length: n + 1 }, (_, i) => { const t = ta + giro * i / n; return { x: c.x + r * Math.cos(t), y: c.y + r * Math.sin(t) }; });
}

// ---------- Taglia ----------
// Il pezzo di tratto vicino a p compreso tra due incroci con altri muri (o i capi del tratto).
// { m, seg, t0, t1, a, b } con a e b i capi del pezzo; null se non c'è un muro vicino.
export function pezzoDaTagliare(sc, p, vicino) {
  if (!vicino) return null;
  const m = vicino.muro, seg = vicino.seg, segs = segmenti(m), [a, b] = segs[seg], t = suSegmento(p, a, b).t, us = [];
  for (const o of sc.muri) segmenti(o).forEach(([c, d], j) => {
    if (o === m && (j === seg || (Math.abs(j - seg) === 1) || (m.chiuso && Math.abs(j - seg) === segs.length - 1))) return; // sé stesso e i tratti accanto
    const u = incrocio(a, b, c, d); if (u != null && u > .001 && u < .999) us.push(u);
  });
  const t0 = Math.max(0, ...us.filter(u => u < t)), t1 = Math.min(1, ...us.filter(u => u > t));
  const lerp = u => ({ x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u });
  return { m, seg, t0, t1, a: lerp(t0), b: lerp(t1) };
}
// Mette un vertice nuovo nel tratto i al punto u (0..1): tratti con materiale proprio e porte seguono.
export function inserisciVertice(sc, m, i, u) {
  const [a, b] = segmenti(m)[i], r = v => Math.round(v * 1000) / 1000;
  m.punti.splice(i + 1, 0, [r(a.x + (b.x - a.x) * u), r(a.y + (b.y - a.y) * u)]);
  const t = {}; for (const [k, v] of Object.entries(m.tratti || {})) { const j = +k; if (j < i) t[j] = v; else if (j === i) { t[j] = v; t[j + 1] = v; } else t[j + 1] = v; }
  m.tratti = t;
  for (const ap of sc.aperture) if (ap.muro === m.id) {
    if (ap.seg > i) ap.seg++;
    else if (ap.seg === i) { if (ap.t < u) ap.t = ap.t / u; else { ap.seg = i + 1; ap.t = (ap.t - u) / (1 - u); } }
  }
}
// Prepara il taglio: spezza il tratto agli incroci e dice quale tratto togliere (poi lo toglie togliTratto).
export function preparaTaglio(sc, pz) {
  const { m, seg, t0, t1 } = pz;
  if (t1 < 1) inserisciVertice(sc, m, seg, t1);
  if (t0 > 0) { inserisciVertice(sc, m, seg, t0 / t1); return seg + 1; }
  return seg;
}
// Spezza il tratto agli incroci con gli altri muri (vertici nuovi): così il secchiello colora solo i pezzi della stanza.
export function spezzaAgliIncroci(sc, m, seg) {
  const segs = segmenti(m), [a, b] = segs[seg], us = [];
  for (const o of sc.muri) segmenti(o).forEach(([c, d], j) => {
    if (o === m && (j === seg || Math.abs(j - seg) === 1 || (m.chiuso && Math.abs(j - seg) === segs.length - 1))) return;
    const u = incrocio(a, b, c, d); if (u != null && u > .001 && u < .999 && !us.some(v => Math.abs(v - u) < .001)) us.push(u);
  });
  us.sort((x, y) => y - x); // dal fondo: il tratto seg resta sempre quello iniziale
  let fine = 1; for (const u of us) { inserisciVertice(sc, m, seg, u / fine); fine = u; }
  return us.length;
}
