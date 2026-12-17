// Atelier · tavolo di gioco: la mappa fissata ("versione di gioco"), lo Schermo dei giocatori e i comandi del master.
//
// - "Fissa e gioca" copia la scena dell'officina in una versione di gioco separata: in officina si può continuare a
//   ritoccare l'originale senza rompere la partita. Nella copia terreno, pittura, tracciati, strutture e oggetti
//   sono bloccati; restano vivi pedine, porte, luci e nebbia.
// - Lo Schermo è la stessa app aperta con ?schermo: mappa a tutto schermo, senza barre, come la vedono i giocatori.
//   Riceve la versione di gioco dal canale del ponte (stesso PC: BroadcastChannel) e non manda mai niente indietro.
// - Più avanti lo stesso messaggio viaggerà verso telefoni e Regia (passi 2-4 della proposta).
import { valida, LIVELLI, TERRENI, OGGETTI } from '../ponte/scena.js';
import { bitEsplorato, pedinaVista, RES_N } from './luce.js';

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
    t.pedine = vecchio.pedine; t.nebbia = vecchio.nebbia; t.ambiente = vecchio.ambiente;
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
export function scheletro(sc, giocatore) {
  const { w, h } = sc.griglia, liv = k => sc.livelli?.[k]?.giocatori !== false;
  const nebbia = !!sc.nebbia?.attiva, bit = nebbia ? bitEsplorato(sc) : null, WN = w * RES_N;
  // casella esplorata se almeno una delle sue 4×4 celle di memoria lo è
  const esplorata = (x, y) => { if (!nebbia) return true; for (let j = 0; j < RES_N; j++) for (let i = 0; i < RES_N; i++) { const q = (y * RES_N + j) * WN + x * RES_N + i; if (bit[q >> 3] & (1 << (q & 7))) return true; } return false; };
  const vista = new Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) vista[y * w + x] = esplorata(x, y);
  const visto = (x, y) => vista[Math.max(0, Math.min(h - 1, Math.floor(y))) * w + Math.max(0, Math.min(w - 1, Math.floor(x)))];
  const caselle = sc.terreno.map((t, i) => vista[i] ? (liv('suolo') ? tipoCasella(t) : 0) : 9).join('');
  const muri = liv('strutture') ? sc.muri.filter(m => m.punti.some(([x, y]) => visto(x, y))).map(m => ({ id: m.id, punti: m.punti, chiuso: !!m.chiuso })) : [];
  const ids = new Set(muri.map(m => m.id));
  const aperture = sc.aperture.filter(a => ids.has(a.muro) && !(a.tipo === 'segreta' && !a.aperta)).map(a => ({ id: a.id, muro: a.muro, seg: a.seg, t: r2(a.t), larghezza: a.larghezza || 1, tipo: a.tipo, aperta: !!a.aperta }));
  const ostacoli = liv('oggetti') ? sc.oggetti.filter(o => visto(o.x, o.y)).map(o => [o, OGGETTI.find(x => x.tipo === o.tipo)]).filter(([, i]) => i?.blocca)
    .map(([o, i]) => ({ nome: i.nome, x: r2(o.x), y: r2(o.y), r: r2((i.dim || 1) * (o.scala || 1) / 2 * (o.tipo === 'albero' ? .5 : .8)) })) : [];
  const pedine = liv('pedine') ? sc.pedine.filter(p => p.x != null && !p.nascosta && (p.tipo === 'giocatore' || pedinaVista(sc, p)))
    .map(p => ({ id: p.id, nome: p.nome || '', tipo: p.tipo === 'giocatore' ? 'giocatore' : p.tipo === 'png' ? 'png' : 'creatura', x: p.x, y: p.y, taglia: p.taglia || 1 })) : [];
  const norm = s => String(s || '').toLowerCase().trim();
  const tua = giocatore && sc.pedine.find(p => p.tipo === 'giocatore' && (p.rif?.telefono === giocatore.id || norm(p.nome) === norm(giocatore.pg)));
  return { formato: 'tavolo', versione: 1, nome: sc.nome, w, h, metri: sc.griglia.metri || 1.5, caselle, muri, aperture, ostacoli, pedine, tua: tua?.id || null };
}
