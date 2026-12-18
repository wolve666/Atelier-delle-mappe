// Atelier · campagne, capitoli e passaggi tra mappe (passo 3 del progetto campagne).
// - Campagna > Capitolo > Mappe: archivio.campagne = [{ id, nome, capitoli: [{ id, nome }] }],
//   ogni scena ricorda sc.campagna e sc.capitolo. I piani di uno stesso luogo seguono la scena da cui nascono.
// - Passaggio: un oggetto (scala, botola, portale, pozzo, carro…) o una porta che porta a un'altra mappa, in un punto.
//   o.passaggio = { scena, x, y, unico, nascosto, chiuso }. Senza "senso unico", se nel punto d'arrivo c'è un oggetto
//   o una porta, diventa il passaggio di ritorno. Le scale tra i piani dello stesso luogo restano come sono (js/piani.js).
import { uid, OGGETTI, APERTURE } from '../ponte/scena.js';
import { A, N, el, bottone } from './app.js';
import { posaApertura } from './geometria.js';
import { CELLA } from './render.js';

const archivio = () => N.archivio?.() || { scene: {}, campagne: [] };
export function campagne() { const a = archivio(); if (!Array.isArray(a.campagne)) a.campagne = []; return a.campagne; }
const campagnaDi = sc => campagne().find(c => c.id === sc?.campagna) || null;
const capitoloDi = sc => campagnaDi(sc)?.capitoli.find(k => k.id === sc.capitolo) || null;
export const nomeScena = id => archivio().scene[id]?.nome || 'mappa sparita';

// ---------- Menu Scene: elenco raggruppato per campagna e capitolo ----------
export function gruppiScene() {
  const sc = Object.values(archivio().scene).sort((a, b) => (b.aggiornata || '').localeCompare(a.aggiornata || ''));
  const gruppi = [];
  for (const c of campagne()) {
    for (const k of c.capitoli) gruppi.push({ titolo: `${c.nome} · ${k.nome}`, scene: sc.filter(s => s.campagna === c.id && s.capitolo === k.id) });
    gruppi.push({ titolo: c.nome + (c.capitoli.length ? ' · senza capitolo' : ''), scene: sc.filter(s => s.campagna === c.id && !c.capitoli.some(k => k.id === s.capitolo)) });
  }
  gruppi.push({ titolo: campagne().length ? 'Senza campagna' : '', scene: sc.filter(s => !campagne().some(c => c.id === s.campagna)) });
  return gruppi.filter(g => g.scene.length);
}
// la riga "Campagna / Capitolo" della scena corrente, con i tasti per crearne di nuovi
export function pannelloCampagna(box, rifai) {
  box.replaceChildren();
  const sc = A.sc, C = campagne(), cur = campagnaDi(sc);
  const sel = (vuoto, voci, val, f) => { const s = el('select'); s.append(el('option', vuoto, { value: '' })); voci.forEach(v => s.append(el('option', '', { value: v.id, textContent: v.nome, selected: v.id === val }))); s.onchange = () => f(s.value); return s; };
  const lc = el('label', 'Campagna '), lk = el('label', 'Capitolo ');
  lc.append(sel('Nessuna', C, sc.campagna, v => { assegna(sc, v || null, null); rifai(); }));
  lk.append(sel(cur ? 'Nessuno' : '—', cur ? cur.capitoli : [], sc.capitolo, v => { assegna(sc, sc.campagna, v || null); rifai(); }));
  if (!cur) lk.querySelector('select').disabled = true;
  const nuovo = el('input', null, { placeholder: cur ? 'Nome del capitolo o della campagna' : 'Nome della campagna', maxLength: 50 });
  const r1 = el('div', null, { className: 'riga' }), r2 = el('div', null, { className: 'riga' });
  r1.append(lc, lk);
  r2.append(nuovo, bottone('Nuova campagna', false, () => {
    const n = nuovo.value.trim() || `Campagna ${C.length + 1}`, c = { id: uid(), nome: n, capitoli: [] }; C.push(c); assegna(sc, c.id, null); rifai();
  }, 'Crea una campagna e ci mette questa mappa'));
  if (cur) r2.append(bottone('Nuovo capitolo', false, () => {
    const n = nuovo.value.trim() || `Capitolo ${cur.capitoli.length + 1}`, k = { id: uid(), nome: n }; cur.capitoli.push(k); assegna(sc, cur.id, k.id); rifai();
  }, 'Crea un capitolo in questa campagna e ci mette questa mappa'));
  if (cur) r2.append(bottone('Vista campagna', false, () => import('./vista-campagna.js').then(m => m.apriVistaCampagna(cur)), 'Capitoli, mappe e frecce dei passaggi; nebbia di ogni mappa'));
  box.append(r1, r2);
  if (cur) box.append(el('p', `Questa mappa è in <b>${cur.nome}</b>${capitoloDi(sc) ? ', ' + capitoloDi(sc).nome : ''}. I passaggi propongono prima le mappe della stessa campagna.`, { className: 'nota' }));
}
// la mappa e tutti i suoi piani passano insieme alla campagna e al capitolo scelti
function assegna(sc, camp, cap) {
  const piani = sc.luogo ? Object.values(archivio().scene).filter(s => s.luogo?.id === sc.luogo.id) : [sc];
  for (const s of piani) { if (camp) s.campagna = camp; else delete s.campagna; if (cap) s.capitolo = cap; else delete s.capitolo; }
  N.salva?.();
}

// ---------- Passaggi ----------
const infoOgg = t => OGGETTI.find(o => o.tipo === t);
const nomeCosa = (o, tipo) => tipo === 'apertura' ? (APERTURE.find(a => a.tipo === o.tipo)?.nome || 'Porta') : (infoOgg(o.tipo)?.nome || o.tipo);
// punto di una cosa sulla mappa (le porte stanno sul muro)
function puntoDi(sc, o, tipo) {
  if (tipo !== 'apertura') return { x: o.x, y: o.y };
  const m = sc.muri.find(x => x.id === o.muro), p = m && posaApertura(m, o); return p ? { x: p.x, y: p.y } : null;
}
// tasti nella scheda della cosa scelta (oggetto o porta)
export function bottoniPassaggio(o, tipo, fisso) {
  const b = [], p = o.passaggio;
  if (p && archivio().scene[p.scena]) b.push(bottone(`Vai a ${nomeScena(p.scena)}`, false, () => vai(p), `Passaggio${p.unico ? ' a senso unico' : ''}${p.nascosto ? ', nascosto ai giocatori' : ''}${p.chiuso ? ', chiuso' : ''}`));
  if (!fisso) b.push(bottone(p ? 'Passaggio…' : 'Fai passaggio', !!p, () => finestra(o, tipo), 'Collega questa cosa a un’altra mappa: dove porta, senso unico, nascosto, chiuso'));
  return b;
}
export function vai(p) {
  const s = archivio().scene[p.scena]; if (!s) { N.avviso('La mappa di arrivo non c’è più.'); return; }
  N.cambiaScena?.(s);
  const tela = document.getElementById('tela'), v = A.vista;
  if (tela && v && p.x != null) { v.ox = tela.clientWidth / 2 - p.x * CELLA * v.z; v.oy = tela.clientHeight / 2 - p.y * CELLA * v.z; N.ridisegna?.(); }
  N.avviso(`Sei in ${s.nome}.`);
}
function finestra(o, tipo) {
  const da = A.sc, C = campagnaDi(da), tutte = Object.values(archivio().scene).filter(s => s.id !== da.id && !(da.luogo && s.luogo?.id === da.luogo.id));
  const vicine = tutte.filter(s => C && s.campagna === C.id), altre = tutte.filter(s => !(C && s.campagna === C.id));
  const p = o.passaggio || {};
  const d = el('dialog', `<div class="testa-finestra"><h2>Passaggio: ${nomeCosa(o, tipo)}</h2><button type="button" data-chiudi>Chiudi</button></div>
    <p class="nota">Dove porta? Scegli la mappa, poi tocca il punto d’arrivo. Se lì c’è un oggetto o una porta, diventa il passaggio di ritorno (salvo senso unico).</p>
    <label>Mappa d’arrivo <select data-dest></select></label>
    <div class="riga"><label class="chk"><input type="checkbox" data-unico> Senso unico</label><label class="chk"><input type="checkbox" data-nascosto> Nascosto ai giocatori</label><label class="chk"><input type="checkbox" data-chiuso> Chiuso</label></div>
    <div class="riga fine"><button type="button" data-togli>Togli il passaggio</button><button type="button" data-centro>Arrivo al centro</button><button type="button" class="primario" data-punto>Scegli il punto d’arrivo</button></div>`, { className: 'reg-invio' });
  const q = s => d.querySelector(s), dest = q('[data-dest]');
  const gruppo = (nome, l) => { if (!l.length) return; const g = el('optgroup'); g.label = nome; l.forEach(s => g.append(el('option', '', { value: s.id, textContent: s.nome, selected: s.id === p.scena }))); dest.append(g); };
  gruppo(C ? `Campagna ${C.nome}` : 'Mappe', vicine); gruppo(C ? 'Altre mappe' : 'Mappe', altre);
  if (!tutte.length) dest.append(el('option', '', { value: '', textContent: 'Non ci sono altre mappe: creane una dal menu Scene' }));
  q('[data-unico]').checked = !!p.unico; q('[data-nascosto]').checked = !!p.nascosto; q('[data-chiuso]').checked = !!p.chiuso;
  q('[data-togli]').hidden = !o.passaggio;
  const opz = () => ({ unico: q('[data-unico]').checked, nascosto: q('[data-nascosto]').checked, chiuso: q('[data-chiuso]').checked });
  q('[data-chiudi]').onclick = () => d.close();
  q('[data-togli]').onclick = () => { N.modifica(() => { togliRitorno(o); delete o.passaggio; }); d.close(); N.opzioni?.(); };
  q('[data-centro]').onclick = () => {
    const s = archivio().scene[dest.value]; if (!s) return;
    N.modifica(() => { togliRitorno(o); o.passaggio = { scena: s.id, x: s.griglia.w / 2, y: s.griglia.h / 2, ...pulisci(opz()) }; });
    d.close(); N.opzioni?.(); N.avviso(`Passaggio verso ${s.nome}, al centro della mappa.`);
  };
  q('[data-punto]').onclick = () => {
    const s = archivio().scene[dest.value]; if (!s) return;
    A.stato.puntoPassaggio = { da: da.id, oid: o.id, tipo, dest: s.id, ...opz() };
    d.close(); N.scegliStrumento?.('seleziona'); N.cambiaScena?.(s);
    N.avviso(`Tocca su ${s.nome} il punto d’arrivo (un oggetto o una porta lì diventa il ritorno).`);
  };
  d.addEventListener('close', () => d.remove());
  document.body.append(d); d.showModal();
}
const pulisci = o => Object.fromEntries(Object.entries(o).filter(([, v]) => v));
function cosaPerId(sc, id) {
  const o = sc.oggetti.find(x => x.id === id); if (o) return [o, 'oggetto'];
  const a = sc.aperture.find(x => x.id === id); return a ? [a, 'apertura'] : [null];
}
// togliendo o cambiando un passaggio, il ritorno che puntava qui si toglie
function togliRitorno(o) {
  const p = o.passaggio; if (!p?.ritorno) return;
  const s = archivio().scene[p.scena]; if (!s) return;
  const [r] = cosaPerId(s, p.ritorno); if (r?.passaggio?.ritorno === o.id) delete r.passaggio;
}
// tocco sulla mappa d'arrivo mentre si sceglie il punto: se è vicino a un oggetto o a una porta, quello è il ritorno
export function toccoPuntoPassaggio(pt) {
  const P = A.stato.puntoPassaggio; if (!P) return false;
  delete A.stato.puntoPassaggio;
  const scene = archivio().scene, da = scene[P.da], qui = A.sc;
  if (!da || qui.id !== P.dest) { N.avviso('Scelta del punto annullata.'); return true; }
  const [o, tipo] = cosaPerId(da, P.oid); if (!o) { N.avviso('La cosa di partenza non c’è più.'); return true; }
  let fine = null, ft = null, d = 1;
  for (const x of qui.oggetti) { const r = Math.hypot(x.x - pt.x, x.y - pt.y); if (r < d) { d = r; fine = x; ft = 'oggetto'; } }
  for (const a of qui.aperture) { const q = puntoDi(qui, a, 'apertura'); if (!q) continue; const r = Math.hypot(q.x - pt.x, q.y - pt.y); if (r < Math.min(d, .8)) { d = r; fine = a; ft = 'apertura'; } }
  const arrivo = fine ? puntoDi(qui, fine, ft) : { x: Math.round(pt.x * 2) / 2, y: Math.round(pt.y * 2) / 2 };
  const op = pulisci({ unico: P.unico, nascosto: P.nascosto, chiuso: P.chiuso });
  togliRitorno(o);
  o.passaggio = { scena: qui.id, x: arrivo.x, y: arrivo.y, ...op, ...(fine && !P.unico ? { ritorno: fine.id } : {}) };
  if (fine && !P.unico) { const pa = puntoDi(da, o, tipo); fine.passaggio = { scena: da.id, x: pa.x, y: pa.y, ritorno: o.id, ...pulisci({ nascosto: P.nascosto, chiuso: P.chiuso }) }; }
  N.salva?.(); N.ridisegna?.(); N.opzioni?.();
  N.avviso(fine && !P.unico ? `Collegati: ${nomeCosa(o, tipo)} su ${da.nome} ↔ ${nomeCosa(fine, ft)} qui.` : `Passaggio da ${da.nome} fatto: arriva qui${P.unico ? ' (senso unico)' : ''}.`);
  return true;
}
// nell'officina (non sullo Schermo): un anello tratteggiato e il nome della mappa d'arrivo vicino a ogni passaggio
export function disegnaPassaggi(ctx, sc, S, px) {
  const cose = [...sc.oggetti.filter(o => o.passaggio).map(o => [o, 'oggetto']), ...sc.aperture.filter(a => a.passaggio).map(a => [a, 'apertura'])];
  if (!cose.length && !A.stato.puntoPassaggio) return;
  ctx.save(); ctx.font = `700 ${12 * px}px "Alegreya Sans", sans-serif`; ctx.textBaseline = 'middle';
  for (const [o, tipo] of cose) {
    const p = puntoDi(sc, o, tipo); if (!p) continue;
    const r = .55 * S, x = p.x * S, y = p.y * S;
    ctx.setLineDash([5 * px, 4 * px]); ctx.lineWidth = 2.5 * px; ctx.strokeStyle = o.passaggio.nascosto ? '#9b7ad8' : '#4fb3c8';
    ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.stroke(); ctx.setLineDash([]);
    const t = `${o.passaggio.unico ? '→' : '⇄'} ${nomeScena(o.passaggio.scena)}`, w = ctx.measureText(t).width + 10 * px;
    ctx.fillStyle = 'rgba(20,16,12,.78)'; ctx.beginPath(); ctx.roundRect(x - w / 2, y + r + 3 * px, w, 18 * px, 6 * px); ctx.fill();
    ctx.fillStyle = '#f3e7c8'; ctx.textAlign = 'center'; ctx.fillText(t, x, y + r + 12 * px);
  }
  ctx.restore();
}
