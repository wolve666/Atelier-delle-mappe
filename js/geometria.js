// Atelier · geometria in caselle: segmenti, polilinee, aggancio.

export const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export const P = v => ({ x: v[0], y: v[1] });

// Punto più vicino a p sul segmento a-b: { x, y, t (0..1), d }
export function suSegmento(p, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y, L2 = dx * dx + dy * dy;
  let t = L2 ? ((p.x - a.x) * dx + (p.y - a.y) * dy) / L2 : 0;
  t = Math.max(0, Math.min(1, t));
  const x = a.x + dx * t, y = a.y + dy * t;
  return { x, y, t, d: Math.hypot(p.x - x, p.y - y) };
}

// Segmenti di un muro come coppie di punti.
export function segmenti(m) {
  const n = m.chiuso ? m.punti.length : m.punti.length - 1, out = [];
  for (let i = 0; i < n; i++) out.push([P(m.punti[i]), P(m.punti[(i + 1) % m.punti.length])]);
  return out;
}

// Muro e tratto più vicini a p.
export function muroVicino(muri, p, max = 0.4) {
  let best = null;
  for (const m of muri) segmenti(m).forEach(([a, b], seg) => {
    const q = suSegmento(p, a, b);
    if (q.d <= max + (m.spessore || .25) / 2 && (!best || q.d < best.d)) best = { muro: m, seg, ...q };
  });
  return best;
}

// Vertice più vicino a p.
export function verticeVicino(muri, p, max = 0.35) {
  let best = null;
  for (const m of muri) m.punti.forEach((v, i) => { const d = Math.hypot(v[0] - p.x, v[1] - p.y); if (d <= max && (!best || d < best.d)) best = { muro: m, i, d }; });
  return best;
}

// Centro, direzione e normale di un'apertura.
export function posaApertura(m, ap) {
  const s = segmenti(m)[ap.seg]; if (!s) return null;
  const [a, b] = s, L = dist(a, b) || 1, u = { x: (b.x - a.x) / L, y: (b.y - a.y) / L };
  return { x: a.x + (b.x - a.x) * ap.t, y: a.y + (b.y - a.y) * ap.t, u, n: { x: -u.y, y: u.x }, L, ang: Math.atan2(u.y, u.x) };
}

// Dopo aver cambiato i vertici di un muro, rimette le aperture sul tratto più vicino.
export function riposiziona(sc, m, centri) {
  for (const [id, c] of centri) {
    const ap = sc.aperture.find(a => a.id === id); if (!ap) continue;
    let best = null;
    segmenti(m).forEach(([a, b], seg) => { const q = suSegmento(c, a, b); if (!best || q.d < best.d) best = { seg, ...q }; });
    if (!best || best.d > 0.6) sc.aperture = sc.aperture.filter(a => a.id !== id);
    else { ap.seg = best.seg; ap.t = best.t; }
  }
}
export const centriAperture = (sc, m) => sc.aperture.filter(a => a.muro === m.id).map(a => { const p = posaApertura(m, a); return [a.id, p ? { x: p.x, y: p.y } : { x: 0, y: 0 }]; });

// Aggancio di un punto: ai vertici esistenti, poi alla griglia, poi agli angoli rispetto al punto precedente.
export function aggancia(p, { passo, muri = [], prec = null, angoli = false, escludi = null }) {
  const v = verticeVicino(muri.filter(m => m !== escludi), p, 0.3);
  if (v) return { x: v.muro.punti[v.i][0], y: v.muro.punti[v.i][1], vertice: true };
  let q = { x: p.x, y: p.y };
  if (prec && angoli) {
    const L = dist(prec, p), a = Math.round(Math.atan2(p.y - prec.y, p.x - prec.x) / (Math.PI / 12)) * (Math.PI / 12);
    const Ls = passo ? Math.max(passo, Math.round(L / passo) * passo) : L;
    q = { x: prec.x + Math.cos(a) * Ls, y: prec.y + Math.sin(a) * Ls };
    if (Math.abs(Math.cos(a)) < 1e-9 || Math.abs(Math.sin(a)) < 1e-9) { q.x = +q.x.toFixed(6); q.y = +q.y.toFixed(6); }
    return q;
  }
  if (passo) q = { x: Math.round(p.x / passo) * passo, y: Math.round(p.y / passo) * passo };
  return q;
}

// Campiona una polilinea ogni `passo` caselle: { x, y, ang, s }
export function campiona(punti, passo, chiuso = false) {
  const out = [], pts = chiuso ? [...punti, punti[0]] : punti;
  let prossimo = 0, s = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = P(pts[i]), b = P(pts[i + 1]), L = dist(a, b); if (!L) continue;
    const ang = Math.atan2(b.y - a.y, b.x - a.x);
    let d = prossimo;
    for (; d <= L; d += passo) out.push({ x: a.x + (b.x - a.x) * d / L, y: a.y + (b.y - a.y) * d / L, ang, s: s + d });
    prossimo = d - L; s += L;
  }
  return out;
}

// Toglie i punti troppo vicini (per i tratti fatti col dito).
export function semplifica(punti, min = 0.2) {
  const out = [];
  for (const p of punti) if (!out.length || Math.hypot(p[0] - out[out.length - 1][0], p[1] - out[out.length - 1][1]) >= min) out.push(p);
  const u = punti[punti.length - 1]; if (out.length && u && out[out.length - 1] !== u) out.push(u);
  return out;
}
