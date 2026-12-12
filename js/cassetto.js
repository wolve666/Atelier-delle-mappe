// Atelier · cassetto delle miniature: griglia di oggetti o creature con ricerca, come un album di adesivi.
import { OGGETTI, APERTURE } from '../ponte/scena.js';
import { A, N, el } from './app.js';
import { immagini, registraOggetto, infoNuovi, bello } from './render.js';

const $ = id => document.getElementById(id);
const opz = A.opz;

// Famiglie del cassetto. Ogni oggetto disegnato porta la sua in img/risorse.json (info.oggetti),
// scritta da strumenti/importa_tavole.py: le linguette compaiono solo se la famiglia ha almeno un oggetto.
const FAMIGLIE = [
  ['tutti', 'Tutti'], ['natura', 'Natura'], ['bosco', 'Boschi'], ['palude', 'Paludi'], ['deserto', 'Deserti'], ['montagna', 'Montagne e neve'],
  ['interni', 'Interni'], ['casa', 'Case'], ['taverna', 'Taverne e locande'], ['villa', 'Ville e terme'], ['castello', 'Castelli'],
  ['tempio', 'Templi e santuari'], ['magia', 'Magia e biblioteche'], ['bottega', 'Botteghe'], ['nanico', 'Nani e macchine'],
  ['citta', 'Città e mercati'], ['tetti', 'Tetti'], ['campagna', 'Campagna e viaggio'], ['nave', 'Navi e porti'],
  ['strutture', 'Strutture'], ['luoghi', 'Luoghi'], ['rovine', 'Rovine e battaglie'], ['sotterranei', 'Sotterranei e cripte'],
  ['grotte', 'Grotte'], ['planari', 'Altri mondi'], ['luci', 'Luci'], ['tesori', 'Tesori e segrete'], ['decori', 'Decori'],
];
const FAMIGLIA_VECCHIA = { natura: 'natura', interni: 'interni', strutture: 'strutture', luci: 'luci' };
const voci = { oggetti: [], creature: [], porte: [] };
// Porte e finestre disegnate: vanno nei muri (strumento Porte), non tra gli oggetti sparsi.
const APERTURA_DI = {
  porta: 'porta', 'porta-ferro': 'porta', 'porta-rotta': 'porta', 'tenda-porta': 'porta', 'porta-cella': 'porta',
  'porta-doppia': 'doppia', saracinesca: 'cancello', cancello: 'cancello', 'cancello-ferro': 'cancello', arco: 'arco', 'porta-segreta': 'segreta',
  finestra: 'finestra', 'finestra-sbarre': 'finestra', feritoia: 'finestra', vetrata: 'finestra', 'finestra-rotta': 'finestra',
};
let modo = null, filtro = 'tutti';

// Taglie note delle creature disegnate (in caselle).
const TAGLIA = { orco: 2, 'lupo-crudele': 2 };
const NOMI_CREATURE = { orco: 'Orco', 'lupo-crudele': 'Lupo crudele', zombi: 'Zombi' };

import { EROI } from './eroi.js';
let filtroPedine = 'tutti';
const GRUPPI_PEDINE = [['tutti', 'Tutte'], ['eroi', 'Eroi'], ['creature', 'Creature']];

export async function preparaCassetto(base = 'img/') {
  let risorse = {};
  try { risorse = await (await fetch(base + 'risorse.json', { cache: 'no-cache' })).json(); } catch (e) {}
  const visti = new Set();
  const aggiungi = (tipo, nome, famiglia, dim, apertura) => {
    if (visti.has(tipo)) return; visti.add(tipo);
    const noto = OGGETTI.find(o => o.tipo === tipo), ap = apertura || APERTURA_DI[tipo];
    if (!noto && !ap) registraOggetto({ tipo, nome, dim: dim || 1, gruppo: famiglia });
    const img = [].concat(risorse.oggetti?.[tipo] || [])[0];
    if (ap) { voci.porte.push({ tipo: ap, disegno: tipo, nome: noto?.nome || nome, img: img ? base + img : null }); return; }
    voci.oggetti.push({ tipo, nome: noto?.nome || nome, famiglia, img: img ? base + img : null });
  };
  for (const [k, o] of Object.entries(infoNuovi.oggetti)) if (risorse.oggetti?.[k]) aggiungi(k, o.nome || bello(k), o.famiglia || 'decori', o.dim, o.apertura);
  for (const o of OGGETTI) aggiungi(o.tipo, o.nome, FAMIGLIA_VECCHIA[o.gruppo] || 'decori');
  // tipi senza disegno: restano quelli tracciati a mano
  for (const a of APERTURE) if (!voci.porte.some(v => v.tipo === a.tipo)) voci.porte.push({ tipo: a.tipo, disegno: null, nome: a.nome, img: null });
  voci.creature = Object.entries(risorse.creature || {}).map(([k, f]) => ({ tipo: k, nome: NOMI_CREATURE[k] || bello(k), img: base + f, taglia: TAGLIA[k] || 1, giocatore: EROI.has(k) }));
  voci.creature.sort((a, b) => b.giocatore - a.giocatore); // prima gli eroi
  voci.creature.unshift({ tipo: '', nome: 'Personaggio', giocatore: true, img: null });
  if (modo) riempi();
}
export const creature = () => voci.creature;

export function apriCassetto(m) {
  modo = m; const c = $('cassetto');
  if (!m) { c.hidden = true; return; }
  c.hidden = false; $('cassetto-titolo').textContent = { oggetti: 'Oggetti', pedine: 'Pedine', porte: 'Porte e finestre' }[m];
  $('cassetto-cerca').value = ''; $('cassetto-cerca').placeholder = { oggetti: 'Cerca un oggetto…', pedine: 'Cerca una creatura…', porte: 'Cerca porta o finestra…' }[m];
  riempi();
}

function riempi() {
  const gruppi = $('cassetto-gruppi'), griglia = $('cassetto-griglia'), q = $('cassetto-cerca').value.trim().toLowerCase();
  gruppi.replaceChildren(); griglia.replaceChildren();
  if (modo === 'oggetti') {
    const presenti = new Set(voci.oggetti.map(v => v.famiglia));
    for (const [id, nome] of FAMIGLIE) if (id === 'tutti' || presenti.has(id)) {
      const b = el('button', nome); b.classList.toggle('on', filtro === id); b.onclick = () => { filtro = id; riempi(); }; gruppi.append(b);
    }
    const lista = voci.oggetti.filter(v => (q ? v.nome.toLowerCase().includes(q) || v.tipo.includes(q) : filtro === 'tutti' || v.famiglia === filtro));
    for (const v of lista) griglia.append(miniatura(v, opz.oggetto === v.tipo, () => { opz.oggetto = v.tipo; if (opz.modoOgg === 'cancella') opz.modoOgg = 'singolo'; riempi(); N.opzioni(); }));
    if (!lista.length) griglia.append(el('p', 'Nessun oggetto con questo nome.', { className: 'cassetto-vuoto' }));
  } else if (modo === 'porte') {
    const lista = voci.porte.filter(v => !q || v.nome.toLowerCase().includes(q));
    for (const v of lista) griglia.append(miniatura(v, opz.apertura === v.tipo && (opz.disegnoAp || null) === v.disegno, () => { opz.apertura = v.tipo; opz.disegnoAp = v.disegno; riempi(); N.opzioni(); }));
  } else if (modo === 'pedine') {
    for (const [id, nome] of GRUPPI_PEDINE) { const b = el('button', nome); b.classList.toggle('on', filtroPedine === id); b.onclick = () => { filtroPedine = id; riempi(); }; gruppi.append(b); }
    const per = A.stato.ritrattoPer; // si sta scegliendo il ritratto di una pedina già sulla mappa
    if (per) { const b = el('button', 'Annulla scelta ritratto'); b.onclick = () => { A.stato.ritrattoPer = null; riempi(); N.opzioni(); }; gruppi.append(b); }
    const lista = voci.creature.filter(v => (q ? v.nome.toLowerCase().includes(q) : filtroPedine === 'tutti' || (filtroPedine === 'eroi') === !!v.giocatore) && !(per && !v.tipo));
    for (const v of lista) {
      const scegli = per
        ? () => { N.modifica(() => { per.ritratto = v.tipo; }); A.stato.ritrattoPer = null; riempi(); N.opzioni(); }
        : () => { A.stato.creatura = v; riempi(); N.opzioni(); };
      const m = miniatura(v, per ? per.ritratto === v.tipo : A.stato.creatura === v, scegli);
      m.classList.add('tonda'); if (v.giocatore) m.classList.add('giocatore'); griglia.append(m);
    }
    if (!lista.length) griglia.append(el('p', 'Nessuna creatura con questo nome.', { className: 'cassetto-vuoto' }));
  }
}

function miniatura(v, on, f) {
  const b = el('button', null, { className: 'miniatura' + (on ? ' on' : ''), title: v.nome });
  if (v.img) b.append(el('img', null, { src: v.img, alt: '', loading: 'lazy', decoding: 'async' }));
  else b.append(el('img', null, { src: segnaposto(v), alt: '' }));
  b.append(el('span', '', { textContent: v.nome }));
  b.onclick = f; return b;
}
// Disegno di riserva per chi non ha ancora un'illustrazione.
function segnaposto(v) {
  const s = v.giocatore
    ? `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'><circle cx='32' cy='32' r='30' fill='%23efe1bf'/><circle cx='32' cy='26' r='9' fill='none' stroke='%232b6fb8' stroke-width='3'/><path d='M16 50c3-9 9-13 16-13s13 4 16 13' fill='none' stroke='%232b6fb8' stroke-width='3' stroke-linecap='round'/></svg>`
    : v.disegno === null ? `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'><rect x='4' y='27' width='14' height='10' fill='%238d857b'/><rect x='46' y='27' width='14' height='10' fill='%238d857b'/><rect x='18' y='29' width='28' height='6' fill='%238a5a2b' stroke='%233a2410'/></svg>`
    : `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'><circle cx='32' cy='32' r='22' fill='none' stroke='%238a5f12' stroke-width='3' stroke-dasharray='4 5'/></svg>`;
  return 'data:image/svg+xml,' + s.replace(/\n/g, '');
}

$('cassetto-cerca').addEventListener('input', riempi);
export const aggiornaCassetto = () => { if (modo && !$('cassetto').hidden) riempi(); };
