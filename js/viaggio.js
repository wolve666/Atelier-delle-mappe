// Atelier · viaggio tra mappe in gioco e gruppo diviso (passo 5 del progetto campagne).
// In gioco il tavolo che vedi (A.sc) porta con sé le altre mappe già raggiunte: A.sc.altre = { origine: tavolo }.
// - Una pedina che entra in un passaggio (js/campagne.js: oggetto o porta con o.passaggio, non chiuso) passa sulla mappa
//   d'arrivo, che si fissa al volo la prima volta; la nebbia e le porte di ogni mappa restano le sue.
// - Ogni telefono riceve la mappa dove sta il suo personaggio; il master sceglie quale guardare (e lo Schermo con lui).
// - Gruppo diviso "a giro" (scelta di FEDERICO): fuori combattimento, se gli eroi sono su mappe diverse, si muove un
//   gruppo alla volta (A.sc.giro = origine della mappa di turno); "Passa al gruppo dopo" lo danno master o giocatori.
import { A, N } from './app.js';
import { fissa } from './tavolo.js';
import { posaApertura } from './geometria.js';
import { applicaTappe, annota } from './storia.js';

const norm = s => String(s || '').toLowerCase().trim();
export const tavoli = () => A.sc ? [A.sc, ...Object.values(A.sc.altre || {})] : [];
const tavoloDi = orig => tavoli().find(t => t.origine === orig) || null;
export const nomeTavolo = t => t?.nome || 'mappa';
// la pedina di un giocatore (telefono o nome del personaggio) e la mappa dove sta
export function dovE(g) {
  for (const t of tavoli()) { const p = t.pedine.find(p => p.tipo === 'giocatore' && (p.rif?.telefono === g.id || norm(p.nome) === norm(g.pg))); if (p) return { t, p }; }
  return null;
}
export const tavoloDelGiocatore = g => dovE(g)?.t || A.sc;
export const tavoloDellaPedina = id => tavoli().find(t => t.pedine.some(p => p.id === id)) || null;

// il master guarda un'altra mappa: diventa A.sc e porta con sé le altre
export function guarda(orig) {
  const cur = A.sc; if (!cur || cur.origine === orig) return false;
  const t = cur.altre?.[orig]; if (!t) return false;
  const altre = { ...(cur.altre || {}) }; delete altre[orig];
  const vecchia = { ...cur }; delete vecchia.altre; delete vecchia.giro; delete vecchia.storia; altre[cur.origine] = vecchia;
  const nuovo = { ...t, altre, ...(cur.giro ? { giro: cur.giro } : {}), ...(cur.storia ? { storia: cur.storia } : {}) };
  N.entraGioco?.(nuovo); return true;
}
// gruppi: le mappe dove ci sono eroi, nell'ordine in cui sono state raggiunte
export function gruppi() { return tavoli().filter(t => t.pedine.some(p => p.tipo === 'giocatore' && p.x != null)); }
export const diviso = () => gruppi().length > 1;
export function giroAttivo() { const G = gruppi(); if (G.length < 2) return null; const g = A.sc.giro; return G.some(t => t.origine === g) ? g : G[0].origine; }
// fuori combattimento, gruppo diviso: si muove solo chi sta sulla mappa di turno
export const aspetta = t => !A.combattimento && diviso() && t.origine !== giroAttivo();
export function passaGruppo() {
  const G = gruppi(); if (G.length < 2) { N.avviso?.('Il gruppo è tutto sulla stessa mappa.'); return false; }
  const i = G.findIndex(t => t.origine === giroAttivo()), dopo = G[(i + 1) % G.length];
  A.sc.giro = dopo.origine; N.salva?.(); N.ridisegna?.();
  const nomi = dopo.pedine.filter(p => p.tipo === 'giocatore').map(p => p.nome).join(', ');
  N.avviso?.(`Tocca al gruppo in ${nomeTavolo(dopo)}: ${nomi}.`);
  return dopo;
}

// ---------- Passaggi in gioco ----------
function passaggiDi(t) {
  const L = [];
  for (const o of t.oggetti) if (o.passaggio) L.push({ x: o.x, y: o.y, p: o.passaggio, k: 'o' + o.id });
  for (const a of t.aperture) if (a.passaggio) { const m = t.muri.find(w => w.id === a.muro), q = m && posaApertura(m, a); if (q) L.push({ x: q.x, y: q.y, p: a.passaggio, k: 'a' + a.id, porta: a }); }
  return L;
}
const sotto = (pd, q) => { const s = pd.taglia || 1; return Math.hypot(pd.x + s / 2 - q.x, pd.y + s / 2 - q.y) < Math.max(.75, s * .6); };
function casellaLibera(t, x, y, s = 1) {
  const { w, h } = t.griglia, occ = (X, Y) => t.pedine.some(p => p.x != null && X < p.x + (p.taglia || 1) && p.x < X + s && Y < p.y + (p.taglia || 1) && p.y < Y + s);
  const x0 = Math.max(0, Math.min(w - s, Math.floor(x - s / 2))), y0 = Math.max(0, Math.min(h - s, Math.floor(y - s / 2)));
  for (let r = 0; r < 6; r++) for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) {
    if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue;
    const X = x0 + i, Y = y0 + j; if (X >= 0 && Y >= 0 && X + s <= w && Y + s <= h && !occ(X, Y)) return { x: X, y: Y };
  }
  return { x: x0, y: y0 };
}
// controlla tutte le mappe: chi è appena entrato in un passaggio passa dall'altra parte. Restituisce i messaggi.
// l'ultimo eroe passato da solo: il master può portare tutto il gruppo (o lasciarlo dov'è)
export let arrivo = null;
export const lasciaArrivo = () => { arrivo = null; };
export function portaGruppo() {
  const a = arrivo; arrivo = null; if (!a) return 0;
  const da = tavoloDi(a.da), dest = tavoloDi(a.a); if (!da || !dest) return 0;
  const chi = da.pedine.filter(p => p.tipo === 'giocatore' && p.x != null);
  for (const pd of chi) {
    da.pedine = da.pedine.filter(x => x !== pd);
    const c = casellaLibera(dest, a.x, a.y, pd.taglia || 1); pd.x = c.x; pd.y = c.y; delete pd.turno;
    const r = passaggiDi(dest).find(r => sotto(pd, r)); if (r) pd.fermoSu = r.k; else delete pd.fermoSu;
    dest.pedine.push(pd);
  }
  if (chi.length) annota(`${chi.map(p => p.nome).join(', ')} da ${nomeTavolo(da)} a ${nomeTavolo(dest)}`, 'mappa');
  if (!diviso()) delete A.sc.giro;
  return chi.length;
}
export function viaggi() {
  const msg = [], scene = N.archivio?.().scene || {};
  for (const t of tavoli()) {
    const P = passaggiDi(t);
    for (const pd of [...t.pedine]) {
      if (pd.x == null) continue;
      const q = P.find(q => sotto(pd, q));
      if (!q) { if (pd.fermoSu) delete pd.fermoSu; continue; }
      if (pd.fermoSu === q.k) continue;          // appena arrivata qui: per ripassare deve prima uscire
      if (q.p.chiuso || (q.porta && !q.porta.aperta && q.porta.tipo !== 'arco')) { pd.fermoSu = q.k; continue; }
      let dest = tavoloDi(q.p.scena);
      if (!dest) {
        const orig = scene[q.p.scena]; if (!orig) { pd.fermoSu = q.k; msg.push(`${pd.nome}: la mappa d’arrivo non c’è più.`); continue; }
        dest = fissa(orig, null); delete dest.altre; delete dest.giro; delete dest.storia; applicaTappe(dest);
        A.sc.altre = { ...(A.sc.altre || {}), [dest.origine]: dest };
      }
      t.pedine = t.pedine.filter(x => x !== pd);
      const c = casellaLibera(dest, q.p.x, q.p.y, pd.taglia || 1);
      pd.x = c.x; pd.y = c.y; delete pd.turno;
      // all'arrivo sta sul passaggio di ritorno: non deve rimbalzare indietro
      const ritorno = passaggiDi(dest).find(r => sotto(pd, r)); if (ritorno) pd.fermoSu = ritorno.k; else delete pd.fermoSu;
      dest.pedine.push(pd);
      if (!A.sc.giro) A.sc.giro = dest.origine; // il gruppo si divide: continua a muoversi chi è appena passato
      msg.push(`${pd.nome || 'Una pedina'} è passato in ${nomeTavolo(dest)}.`);
      if (pd.tipo === 'giocatore') arrivo = t.pedine.some(p => p.tipo === 'giocatore' && p.x != null) ? { da: t.origine, a: dest.origine, x: q.p.x, y: q.p.y, nome: pd.nome, verso: nomeTavolo(dest) } : null;
      if (pd.tipo === 'giocatore') annota(`${pd.nome} da ${nomeTavolo(t)} a ${nomeTavolo(dest)}`, 'mappa');
    }
  }
  if (!diviso()) delete A.sc.giro; // di nuovo tutti insieme
  return msg;
}
