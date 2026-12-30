// Atelier · tavolo di gioco: la mappa fissata ("versione di gioco"), lo Schermo dei giocatori e i comandi del master.
//
// - "Fissa e gioca" copia la scena dell'officina in una versione di gioco separata: in officina si può continuare a
//   ritoccare l'originale senza rompere la partita. Nella copia terreno, pittura, tracciati, strutture e oggetti
//   sono bloccati; restano vivi pedine, porte, luci e nebbia.
// - Lo Schermo è la stessa app aperta con ?schermo: mappa a tutto schermo, senza barre, come la vedono i giocatori.
//   Riceve la versione di gioco dal canale del ponte (stesso PC: BroadcastChannel) e non manda mai niente indietro.
// - Più avanti lo stesso messaggio viaggerà verso telefoni e Regia (passi 2-4 della proposta).
import { valida, LIVELLI, TERRENI, OGGETTI } from '../ponte/scena.js';
import { bitEsplorato, pedinaVista, RES_N, calcola } from './luce.js';
import { posaApertura } from './geometria.js';

export const CHIAVE_TAVOLO = 'atelier.tavolo', CHIAVE_IN_GIOCO = 'atelier.inGioco', CHIAVE_INQUADRA = 'atelier.inquadra';
export const CREATIVI = ['suolo', 'pittura', 'tracciati', 'strutture', 'oggetti'];
export const SCHERMO = new URLSearchParams(location.search).has('schermo');

export function leggiTavolo() {
  try { const t = JSON.parse(localStorage.getItem(CHIAVE_TAVOLO)); return t ? valida(t) : null; } catch (e) { return null; }
}
export function scriviTavolo(t) { localStorage.setItem(CHIAVE_TAVOLO, JSON.stringify(t)); }

// Versione di gioco di una scena. Se c'è già un tavolo della stessa scena, tiene le sue parti vive
// (pedine, nebbia scoperta, porte aperte o chiuse, luci accese o spente): così si può ritoccare la mappa a partita in corso.
export function fissa(orig, vecchio) {
  const t = JSON.parse(JSON.stringify(orig));
  t.id = 'tavolo-' + orig.id; t.origine = orig.id; t.fissata = new Date().toISOString();
  for (const l of CREATIVI) if (t.livelli[l]) t.livelli[l].bloccato = true;
  if (vecchio && vecchio.origine === orig.id) {
    t.pedine = vecchio.pedine; t.nebbia = vecchio.nebbia; t.ambiente = vecchio.ambiente; if (vecchio.fermi) t.fermi = true;
    if (vecchio.altre) t.altre = vecchio.altre; if (vecchio.giro) t.giro = vecchio.giro; if (vecchio.storia) t.storia = vecchio.storia; // le altre mappe del viaggio (js/viaggio.js)
    const porte = new Map(vecchio.aperture.map(a => [a.id, a.aperta]));
    t.aperture.forEach(a => { if (porte.has(a.id)) a.aperta = porte.get(a.id); });
    const luci = new Map(vecchio.oggetti.map(o => [o.id, o.spenta]));
    t.oggetti.forEach(o => { if (luci.get(o.id)) o.spenta = true; else if (luci.has(o.id)) delete o.spenta; });
  }
  return t;
}

// Come la vedono i giocatori: solo i livelli segnati "Ai giocatori".
export function perSchermo(t) {
  for (const l of LIVELLI) { const L = t.livelli[l.id]; if (L) L.visibile = L.giocatori !== false; }
  return t;
}

// Inquadratura: il master manda centro e altezza in caselle, lo Schermo la adatta alla sua misura.
export function inquadraturaDi(vista, tela, CELLA) {
  const W = tela.clientWidth, H = tela.clientHeight;
  return { cx: (W / 2 - vista.ox) / vista.z / CELLA, cy: (H / 2 - vista.oy) / vista.z / CELLA, h: H / vista.z / CELLA, w: W / vista.z / CELLA };
}
export function applicaInquadratura(q, vista, tela, CELLA) {
  const W = tela.clientWidth, H = tela.clientHeight;
  // tutta l'area che vedeva il master deve stare nello Schermo, qualunque sia la forma dello schermo
  vista.z = Math.max(.05, Math.min(W / (q.w * CELLA), H / (q.h * CELLA)));
  vista.ox = W / 2 - q.cx * CELLA * vista.z; vista.oy = H / 2 - q.cy * CELLA * vista.z;
}

// ---------- Tavolo scheletrico per i telefoni dei giocatori (Pergamena → scheda Tavolo) ----------
// Stesso formato di js/demo-tavolo.js della Pergamena: griglia, tipo di casella, muri, aperture, ostacoli, pedine.
// Ogni giocatore riceve solo ciò che può sapere: niente livelli "Solo master", niente porte segrete chiuse,
// niente creature nascoste o fuori vista, e con la nebbia attiva solo le caselle già esplorate.
const r2 = v => Math.round(v * 100) / 100;
const tipoCasella = id => { const t = TERRENI.find(x => x.id === id) || {}; return t.blocca ? 3 : /acqua|palude|lago|fiume/.test(t.chiave || '') ? 1 : t.difficile ? 2 : t.netto || /pavimento|legno|ciottol|pietra|marmo|mattoni/.test(t.chiave || '') ? 4 : 0; };
// Nebbia senza spoiler (FEDERICO 18/12): con la nebbia attiva il telefono riceve SOLO il riquadro dello scoperto più
// 2 caselle intorno, con le coordinate spostate (ox, oy): niente larghezza e altezza vere del dungeon.
// Caselle: 0-4 tipo di terreno (esplorato), 8 = da esplorare (entro 2 caselle dall'esplorato: lì la mappa continua),
// 9 = nero (fuori dalla mappa, vuoto o roccia: lì non si va). "vede" dice per ogni casella se il gruppo la vede adesso
// (1) o se è solo un ricordo (0). I muri arrivano tagliati allo scoperto. La nebbia è una sola per tutto il party.
const INESPLORABILE = id => { const t = TERRENI.find(x => x.id === id); return !t || id === 0 || !!t.blocca; };
const BORDO = 2;
export function esploratoDi(sc) {
  const { w, h } = sc.griglia, out = new Uint8Array(w * h);
  if (!sc.nebbia?.attiva) return out.fill(1);
  const bit = bitEsplorato(sc), WN = w * RES_N;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    // casella esplorata se almeno una delle sue 4×4 celle di memoria lo è
    let si = 0; for (let j = 0; j < RES_N && !si; j++) for (let i = 0; i < RES_N; i++) { const q = (y * RES_N + j) * WN + x * RES_N + i; if (bit[q >> 3] & (1 << (q & 7))) { si = 1; break; } }
    out[y * w + x] = si;
  }
  // la casella dove sta un personaggio dei giocatori è sempre conosciuta, anche al buio
  for (const p of sc.pedine) if (p.tipo === 'giocatore' && p.x != null) {
    const t = p.taglia || 1; for (let j = 0; j < t; j++) for (let i = 0; i < t; i++) { const x = Math.floor(p.x) + i, y = Math.floor(p.y) + j; if (x >= 0 && y >= 0 && x < w && y < h) out[y * w + x] = 1; }
  }
  return out;
}
// la mossa di un giocatore arriva solo in una casella già esplorata
export function casellaEsplorata(sc, x, y) {
  const { w, h } = sc.griglia; if (!(x >= 0 && y >= 0 && x < w && y < h)) return false;
  return !!esploratoDi(sc)[Math.floor(y) * w + Math.floor(x)];
}

// opz.tutto: la mappa intera per il master (Grimorio): niente nebbia, porte segrete e pedine nascoste comprese
export function scheletro(sc, giocatore, opz = {}) {
  const { w, h } = sc.griglia, tutto = !!opz.tutto, liv = k => tutto || sc.livelli?.[k]?.giocatori !== false;
  if (!tutto && sc.nebbia?.attiva) calcola(sc); // prima la vista di adesso, così lo scoperto del passo appena fatto è già dentro
  const nebbia = !tutto && !!sc.nebbia?.attiva, esp = tutto ? new Uint8Array(w * h).fill(1) : esploratoDi(sc);
  const dentro = (x, y) => x >= 0 && y >= 0 && x < w && y < h;
  const visto = (x, y) => { x = Math.floor(x); y = Math.floor(y); return dentro(x, y) && !!esp[y * w + x]; };
  const norm = s => String(s || '').toLowerCase().trim();
  const tua = giocatore && sc.pedine.find(p => p.tipo === 'giocatore' && (p.rif?.telefono === giocatore.id || norm(p.nome) === norm(giocatore.pg)));
  // riquadro: tutta la mappa senza nebbia, altrimenti lo scoperto + 2 caselle (anche oltre il bordo: lì è nero)
  let x0 = 0, y0 = 0, x1 = w - 1, y1 = h - 1;
  if (nebbia) {
    x0 = Infinity; y0 = Infinity; x1 = -Infinity; y1 = -Infinity;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (esp[y * w + x]) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    if (x0 === Infinity) { const c = tua && tua.x != null ? tua : { x: Math.floor(w / 2), y: Math.floor(h / 2) }; x0 = x1 = Math.floor(c.x); y0 = y1 = Math.floor(c.y); }
    x0 -= BORDO; y0 -= BORDO; x1 += BORDO; y1 += BORDO;
  }
  const W = x1 - x0 + 1, H = y1 - y0 + 1;
  // vicino all'esplorato (entro 2 caselle)
  const vicino = new Uint8Array(W * H);
  if (nebbia) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (esp[y * w + x])
    for (let j = -BORDO; j <= BORDO; j++) for (let i = -BORDO; i <= BORDO; i++) { const X = x + i - x0, Y = y + j - y0; if (X >= 0 && Y >= 0 && X < W && Y < H) vicino[Y * W + X] = 1; }
  // quello che il gruppo vede adesso
  const ris = nebbia ? calcola(sc) : null, RS = ris ? ris.W / w : 1;
  const suPg = new Set(); for (const p of sc.pedine) if (p.tipo === 'giocatore' && p.x != null) { const t = p.taglia || 1; for (let j = 0; j < t; j++) for (let i = 0; i < t; i++) suPg.add((Math.floor(p.y) + j) * w + Math.floor(p.x) + i); }
  const oraVisto = (x, y) => { if (!ris || suPg.has(y * w + x)) return true; const px = Math.floor((x + .5) * RS), py = Math.floor((y + .5) * RS); return ris.visto[py * ris.W + px] > 0; };
  let caselle = '', vede = '';
  for (let Y = 0; Y < H; Y++) for (let X = 0; X < W; X++) {
    const x = X + x0, y = Y + y0;
    if (!dentro(x, y)) { caselle += '9'; vede += '0'; continue; }
    const t = sc.terreno[y * w + x];
    if (esp[y * w + x]) { caselle += liv('suolo') ? tipoCasella(t) : 0; vede += oraVisto(x, y) ? '1' : '0'; }
    else { caselle += vicino[Y * W + X] && !INESPLORABILE(t) ? '8' : '9'; vede += '0'; }
  }
  // muri: solo i pezzi che toccano caselle esplorate, spezzati e spostati nel riquadro
  const toccaVisto = (x, y) => visto(x + .01, y + .01) || visto(x - .01, y + .01) || visto(x + .01, y - .01) || visto(x - .01, y - .01);
  const muri = [], pezzi = new Map(); // chiave muro|tratto → [{id, s, e}]
  if (liv('strutture')) for (const m of sc.muri) {
    const P = m.punti, n = P.length, tratti = [];
    for (let i = 0; i < n - 1; i++) tratti.push([P[i], P[i + 1]]);
    if (m.chiuso && n > 2) tratti.push([P[n - 1], P[0]]);
    tratti.forEach(([a, b], i) => {
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, passi = Math.max(1, Math.ceil(L * 4));
      let s = null;
      for (let k = 0; k <= passi; k++) {
        const t = k / passi, ok = toccaVisto(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t);
        if (ok && s == null) s = t;
        if ((!ok || k === passi) && s != null) {
          const e = ok ? t : (k - 1) / passi;
          if (e > s) {
            const id = `${m.id}~${i}~${muri.length}`, pt = q => [r2(a[0] + (b[0] - a[0]) * q - x0), r2(a[1] + (b[1] - a[1]) * q - y0)];
            muri.push({ id, punti: [pt(s), pt(e)], chiuso: false });
            const kk = m.id + '|' + i; if (!pezzi.has(kk)) pezzi.set(kk, []); pezzi.get(kk).push({ id, s, e });
          }
          s = null;
        }
      }
    });
  }
  const aperture = [];
  for (const a of sc.aperture) {
    if (a.tipo === 'segreta' && !a.aperta && !tutto) continue;
    const pz = (pezzi.get(a.muro + '|' + a.seg) || []).find(q => a.t >= q.s - 1e-6 && a.t <= q.e + 1e-6); if (!pz) continue;
    aperture.push({ id: a.id, muro: pz.id, seg: 0, t: r2((a.t - pz.s) / ((pz.e - pz.s) || 1)), larghezza: a.larghezza || 1, tipo: a.tipo, aperta: !!a.aperta });
  }
  const ostacoli = liv('oggetti') ? sc.oggetti.filter(o => visto(o.x, o.y)).map(o => [o, OGGETTI.find(x => x.tipo === o.tipo)]).filter(([, i]) => i?.blocca)
    .map(([o, i]) => ({ nome: i.nome, x: r2(o.x - x0), y: r2(o.y - y0), r: r2((i.dim || 1) * (o.scala || 1) / 2 * (o.tipo === 'albero' ? .5 : .8)) })) : [];
  const pedine = liv('pedine') ? sc.pedine.filter(p => p.x != null && (tutto || (!p.nascosta && (p.tipo === 'giocatore' || pedinaVista(sc, p)))))
    .filter(p => p.x - x0 >= 0 && p.y - y0 >= 0 && p.x - x0 < W && p.y - y0 < H)
    .map(p => ({ id: p.id, nome: p.nome || '', tipo: p.tipo === 'giocatore' ? 'giocatore' : p.tipo === 'png' ? 'png' : 'creatura', x: p.x - x0, y: p.y - y0, taglia: p.taglia || 1, ...(tutto && p.nascosta ? { nascosta: 1 } : {}) })) : [];
  // passaggi verso altre mappe (scale, botole, portali, porte collegate): ai giocatori solo quelli non nascosti e già scoperti;
  // il nome della mappa d'arrivo lo vede solo il master (opz.nomeScena)
  const passaggi = [];
  for (const o of [...sc.oggetti, ...sc.aperture]) {
    const P = o.passaggio; if (!P || (!tutto && P.nascosto)) continue;
    const m = o.muro && sc.muri.find(w => w.id === o.muro), q = o.muro ? (m && posaApertura(m, o)) : o; if (!q || !visto(q.x, q.y)) continue;
    const nome = o.muro ? 'Porta' : (OGGETTI.find(x => x.tipo === o.tipo)?.nome || 'Passaggio');
    passaggi.push({ id: o.id, nome, x: r2(q.x - x0), y: r2(q.y - y0), ...(P.chiuso ? { chiuso: 1 } : {}), ...(tutto ? { verso: opz.nomeScena?.(P.scena) || '', ...(P.nascosto ? { nascosto: 1 } : {}) } : {}) });
  }
  return { formato: 'tavolo', versione: 2, nome: sc.nome, w: W, h: H, ox: x0, oy: y0, nebbia, metri: sc.griglia.metri || 1.5, caselle, vede, muri, aperture, ostacoli, pedine, passaggi, tua: tua?.id || null, fermi: !!sc.fermi };
}
