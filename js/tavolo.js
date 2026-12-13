// Atelier · tavolo di gioco: la mappa fissata ("versione di gioco"), lo Schermo dei giocatori e i comandi del master.
//
// - "Fissa e gioca" copia la scena dell'officina in una versione di gioco separata: in officina si può continuare a
//   ritoccare l'originale senza rompere la partita. Nella copia terreno, pittura, tracciati, strutture e oggetti
//   sono bloccati; restano vivi pedine, porte, luci e nebbia.
// - Lo Schermo è la stessa app aperta con ?schermo: mappa a tutto schermo, senza barre, come la vedono i giocatori.
//   Riceve la versione di gioco dal canale del ponte (stesso PC: BroadcastChannel) e non manda mai niente indietro.
// - Più avanti lo stesso messaggio viaggerà verso telefoni e Regia (passi 2-4 della proposta).
import { valida, LIVELLI } from '../ponte/scena.js';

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
