// Atelier · tappe e diario della partita (passo 6 del progetto campagne).
// - Tappe: nel progetto il master segna i punti chiave di una campagna ("trovano la chiave della cripta"):
//   campagna.tappe = [{ id, nome, capitolo, effetto }] con effetto facoltativo:
//   { tipo: 'apri', scena, cosa } apre un passaggio chiuso (e la sua porta), { tipo: 'mostra', scena, cosa } rende visibile
//   un passaggio nascosto, { tipo: 'rivela', scena } scopre tutta una mappa.
// - In partita le tappe si spuntano dalla Regia (tasto "Tappe e diario"); l'effetto vale su tutte le mappe del viaggio,
//   anche su quelle che il gruppo raggiungerà dopo.
// - Diario: A.sc.storia = { tappe: { id: data }, diario: [{ quando, tipo, testo }] }. Si scrive da solo (inizio sessione,
//   mappe raggiunte, tappe) e il master aggiunge le sue note. Viaggia con la partita salvata (js/partite.js).
import { uid } from '../ponte/scena.js';
import { A, N, el, bottone } from './app.js';
import { campagne, nomeScena } from './campagne.js';
import { bitEsplorato, salvaEsplorato } from './luce.js';

const archivio = () => N.archivio?.() || { scene: {} };
const campagnaDi = sc => campagne().find(c => c.id === sc?.campagna) || null;
const tappeDi = c => { if (c && !Array.isArray(c.tappe)) c.tappe = []; return c ? c.tappe : []; };
const oggi = () => new Date().toISOString().slice(0, 10);
const tutte = () => A.sc ? [A.sc, ...Object.values(A.sc.altre || {})] : [];
export function storia() { const s = A.sc.storia || (A.sc.storia = {}); s.tappe ||= {}; s.diario ||= []; return s; }

// ---------- Diario ----------
export function annota(testo, tipo = 'nota') {
  if (!A.inGioco || !A.sc) return;
  const d = storia().diario;
  if (!d.length || d[d.length - 1].quando.slice(0, 10) !== oggi()) d.push({ quando: new Date().toISOString(), tipo: 'inizio', testo: `Sessione del ${new Date().toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' })}, in ${A.sc.nome}` });
  if (testo) d.push({ quando: new Date().toISOString(), tipo, testo });
}
// all'ingresso in gioco: una nuova sessione se oggi non è ancora scritta
export function inizioSessione() { annota(null); }

// ---------- Effetti delle tappe ----------
function cosa(t, id) { return t.oggetti.find(o => o.id === id) || t.aperture.find(a => a.id === id) || null; }
function applica(t, e) {
  if (!e || e.scena !== t.origine) return false;
  if (e.tipo === 'rivela') {
    if (!t.nebbia?.attiva) return false;
    const n = bitEsplorato(t).length; salvaEsplorato(t, new Uint8Array(n).fill(255)); return true;
  }
  const o = cosa(t, e.cosa); if (!o?.passaggio) return false;
  if (e.tipo === 'apri' && (o.passaggio.chiuso || (o.muro && !o.aperta))) { delete o.passaggio.chiuso; if (o.muro) o.aperta = true; return true; }
  if (e.tipo === 'mostra' && o.passaggio.nascosto) { delete o.passaggio.nascosto; return true; }
  return false;
}
// una mappa appena raggiunta riceve gli effetti delle tappe già spuntate
export function applicaTappe(t) {
  const c = campagnaDi(A.sc); if (!c || !A.sc.storia) return;
  for (const tp of tappeDi(c)) if (A.sc.storia.tappe[tp.id]) applica(t, tp.effetto);
}
export function segnaTappa(id, on) {
  const c = campagnaDi(A.sc), tp = tappeDi(c).find(x => x.id === id); if (!tp) return;
  const s = storia();
  if (on) {
    s.tappe[id] = new Date().toISOString(); annota(`Tappa raggiunta: ${tp.nome}`, 'tappa');
    const fatto = tutte().some(t => applica(t, tp.effetto));
    if (fatto) N.avviso(`${tp.nome}: ${descriviEffetto(tp.effetto)}.`);
  } else { delete s.tappe[id]; annota(`Tappa tolta: ${tp.nome}`, 'tappa'); }
  N.salva?.(); N.ridisegna?.();
}
export function descriviEffetto(e) {
  if (!e) return 'nessun effetto';
  const sc = archivio().scene[e.scena], nome = nomeScena(e.scena);
  if (e.tipo === 'rivela') return `scopre tutta ${nome}`;
  const o = sc && cosa(sc, e.cosa), n = o ? (o.muro ? 'la porta' : o.tipo.replace(/-/g, ' ')) : 'un passaggio';
  return `${e.tipo === 'apri' ? 'apre' : 'mostra'} ${n} in ${nome}${o?.passaggio ? ' (verso ' + nomeScena(o.passaggio.scena) + ')' : ''}`;
}

// ---------- Officina: le tappe della campagna (menu, sotto Campagna/Capitolo) ----------
// le scelte possibili: passaggi chiusi o nascosti delle mappe della campagna, e "scopri la mappa"
function effettiPossibili(c) {
  const L = [];
  for (const sc of Object.values(archivio().scene).filter(s => s.campagna === c.id)) {
    for (const o of [...sc.oggetti, ...sc.aperture].filter(o => o.passaggio)) {
      if (o.passaggio.chiuso || (o.muro && !o.aperta)) L.push({ tipo: 'apri', scena: sc.id, cosa: o.id });
      if (o.passaggio.nascosto) L.push({ tipo: 'mostra', scena: sc.id, cosa: o.id });
    }
    L.push({ tipo: 'rivela', scena: sc.id });
  }
  return L;
}
export function pannelloTappe(box) {
  box.replaceChildren();
  const c = campagnaDi(A.sc); if (!c) return;
  const T = tappeDi(c), capNome = id => c.capitoli.find(k => k.id === id)?.nome;
  box.append(el('h3', `Tappe di ${c.nome}`, { className: 'gruppo-scene' }));
  box.append(el('p', 'I punti chiave della storia. In partita li spunti da “Tappe e diario”; una tappa può aprire un passaggio chiuso, mostrarne uno nascosto o scoprire una mappa.', { className: 'nota' }));
  const lista = el('ol', null, { className: 'tappe' });
  T.forEach((tp, i) => {
    const li = el('li', `<b>${tp.nome.replace(/</g, '&lt;')}</b>${capNome(tp.capitolo) ? ` · <small>${capNome(tp.capitolo)}</small>` : ''}<br><small>${descriviEffetto(tp.effetto)}</small> `);
    if (i) li.append(bottone('↑', false, () => { T.splice(i - 1, 0, T.splice(i, 1)[0]); N.salva?.(); pannelloTappe(box); }, 'Sposta su'));
    li.append(bottone('Togli', false, () => { T.splice(i, 1); N.salva?.(); pannelloTappe(box); }, 'Togli questa tappa'));
    lista.append(li);
  });
  if (T.length) box.append(lista);
  const nome = el('input', null, { placeholder: 'Nuova tappa: trovano la chiave della cripta', maxLength: 80 });
  const eff = el('select'); eff.append(el('option', 'Nessun effetto', { value: '' }));
  const E = effettiPossibili(c); E.forEach((e, i) => eff.append(el('option', '', { value: i, textContent: descriviEffetto(e) })));
  const r = el('div', null, { className: 'riga' });
  r.append(nome, eff, bottone('Aggiungi tappa', false, () => {
    const n = nome.value.trim(); if (!n) { N.avviso('Scrivi il nome della tappa.'); return; }
    T.push({ id: uid(), nome: n, ...(A.sc.capitolo ? { capitolo: A.sc.capitolo } : {}), ...(eff.value !== '' ? { effetto: E[+eff.value] } : {}) });
    N.salva?.(); pannelloTappe(box);
  }, 'Aggiunge la tappa al capitolo di questa mappa'));
  box.append(r);
}

// ---------- In gioco: finestra "Tappe e diario" ----------
const ora = q => new Date(q).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' });
const esc = s => String(s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
export function apriDiario() {
  const c = campagnaDi(A.sc), s = storia();
  const d = el('dialog', `<div class="testa-finestra"><h2>Tappe e diario</h2><button type="button" data-chiudi>Chiudi</button></div>
    <div data-tappe></div><h3 class="gruppo-scene">Diario della partita</h3><div class="diario" data-diario></div>
    <label>Nota del master <textarea data-nota rows="2" maxlength="1000" placeholder="Hanno stretto un patto con il mugnaio…"></textarea></label>
    <div class="riga fine"><button type="button" data-vista>Vista campagna</button><button type="button" data-esporta>Esporta il diario</button><button type="button" class="primario" data-aggiungi>Aggiungi la nota</button></div>`, { className: 'reg-invio' });
  const q = x => d.querySelector(x);
  const tappe = () => {
    const box = q('[data-tappe]'); box.replaceChildren();
    if (!c) { box.append(el('p', 'Questa mappa non è in una campagna: le tappe si preparano nel menu Scene, scegliendo una campagna.', { className: 'nota' })); return; }
    const T = tappeDi(c); box.append(el('h3', `Tappe di ${esc(c.nome)}`, { className: 'gruppo-scene' }));
    if (!T.length) { box.append(el('p', 'Nessuna tappa: si aggiungono nel menu Scene, sotto la campagna.', { className: 'nota' })); return; }
    // prima quelle del capitolo in corso
    const L = [...T].sort((a, b) => (b.capitolo === A.sc.capitolo) - (a.capitolo === A.sc.capitolo));
    for (const tp of L) {
      const lab = el('label', null, { className: 'chk tappa' }), cb = el('input', null, { type: 'checkbox', checked: !!s.tappe[tp.id] });
      cb.onchange = () => { segnaTappa(tp.id, cb.checked); diario(); };
      lab.append(cb, el('span', `${esc(tp.nome)}${tp.effetto ? ` <small>· ${esc(descriviEffetto(tp.effetto))}</small>` : ''}${s.tappe[tp.id] ? ` <small>· ${new Date(s.tappe[tp.id]).toLocaleDateString('it-IT')}</small>` : ''}`));
      box.append(lab);
    }
  };
  const diario = () => {
    const box = q('[data-diario]'); box.replaceChildren();
    if (!s.diario.length) { box.append(el('p', 'Il diario si scrive da solo mentre giocate.', { className: 'nota' })); return; }
    for (const v of s.diario) box.append(v.tipo === 'inizio' ? el('h4', esc(v.testo)) : el('p', `<small>${ora(v.quando)}</small> ${v.tipo === 'nota' ? '<b>Nota:</b> ' : ''}${esc(v.testo)}`, { className: 'voce-diario ' + v.tipo }));
    box.scrollTop = box.scrollHeight;
  };
  q('[data-chiudi]').onclick = () => d.close();
  q('[data-vista]').hidden = !c; q('[data-vista]').onclick = () => { d.close(); import('./vista-campagna.js').then(m => m.apriVistaCampagna(c)); };
  q('[data-aggiungi]').onclick = () => { const t = q('[data-nota]').value.trim(); if (!t) return; annota(t, 'nota'); q('[data-nota]').value = ''; N.salva?.(); diario(); };
  q('[data-esporta]').onclick = () => {
    const righe = s.diario.map(v => v.tipo === 'inizio' ? `\n== ${v.testo} ==` : `${ora(v.quando)}  ${v.tipo === 'nota' ? 'Nota: ' : ''}${v.testo}`);
    const a = el('a', null, { href: URL.createObjectURL(new Blob([righe.join('\n').trim() + '\n'], { type: 'text/plain' })), download: `diario-${(c?.nome || A.sc.nome).replace(/[^\w\-]+/g, '-')}.txt` });
    a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  };
  d.addEventListener('close', () => d.remove());
  tappe(); diario(); document.body.append(d); d.showModal();
}
