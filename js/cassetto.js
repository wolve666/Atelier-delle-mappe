// Atelier · cassetto delle miniature: griglia di oggetti o creature con ricerca, come un album di adesivi.
import { OGGETTI, APERTURE } from '../ponte/scena.js';
import { A, N, el } from './app.js';
import { immagini, registraOggetto } from './render.js';

const $ = id => document.getElementById(id);
const opz = A.opz;

// Raggruppamento delle tavole disegnate in poche famiglie, per non avere 30 linguette.
const FAMIGLIE = [
  ['tutti', 'Tutti'], ['natura', 'Natura'], ['interni', 'Interni'], ['strutture', 'Strutture'],
  ['luoghi', 'Luoghi'], ['luci', 'Luci'], ['tesori', 'Tesori e segrete'], ['decori', 'Decori'],
];
const FAMIGLIA_TAVOLA = {
  N1: 'natura', N2: 'natura', N3: 'natura', O1: 'natura', O2: 'natura', A4: 'natura',
  O3: 'interni', O4: 'interni', O5: 'interni', O6: 'interni', O8: 'interni', O9: 'interni', O11: 'interni',
  A1: 'strutture', A2: 'strutture', A3: 'strutture', S1: 'strutture', S2: 'strutture',
  S3: 'luoghi', S4: 'luoghi', S5: 'luoghi', S6: 'luoghi', S7: 'luoghi',
  O7: 'luci', O10: 'tesori', O12: 'tesori', O13: 'decori',
};
// Misura indicativa in caselle per gli oggetti nuovi, finché il catalogo non ne dà una propria.
const DIM_TAVOLA = { N1: 2, N2: 1.8, N3: 1, O1: .3, O2: .4, A3: .5, A4: 1.2, S1: 2, S2: 2.2, S3: 2, S4: 2, S5: 1, S6: 2.5, S7: 1, O5: 2, O13: .9 };
const FAMIGLIA_VECCHIA = { natura: 'natura', interni: 'interni', strutture: 'strutture', luci: 'luci' };

const bello = k => k.replace(/-/g, ' ').replace(/^./, c => c.toUpperCase());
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

export async function preparaCassetto(base = 'img/') {
  let tavole = [], risorse = {};
  try { tavole = (await (await fetch('strumenti/tavole.json', { cache: 'no-cache' })).json()).tavole || []; } catch (e) {}
  try { risorse = await (await fetch(base + 'risorse.json', { cache: 'no-cache' })).json(); } catch (e) {}
  const visti = new Set();
  const aggiungi = (tipo, nome, famiglia, dim) => {
    if (visti.has(tipo)) return; visti.add(tipo);
    const noto = OGGETTI.find(o => o.tipo === tipo);
    if (!noto) registraOggetto({ tipo, nome, dim: dim || 1, gruppo: famiglia });
    const img = [].concat(risorse.oggetti?.[tipo] || [])[0];
    if (APERTURA_DI[tipo]) { voci.porte.push({ tipo: APERTURA_DI[tipo], disegno: tipo, nome: noto?.nome || nome, img: img ? base + img : null }); return; }
    voci.oggetti.push({ tipo, nome: noto?.nome || nome, famiglia, img: img ? base + img : null });
  };
  for (const t of tavole) if (t.tipo === 'oggetti') for (const v of t.voci) if (risorse.oggetti?.[v.nome]) aggiungi(v.nome, bello(v.nome), FAMIGLIA_TAVOLA[t.codice] || 'decori', DIM_TAVOLA[t.codice] || (t.codice[0] === 'O' ? .8 : 1));
  for (const o of OGGETTI) aggiungi(o.tipo, o.nome, FAMIGLIA_VECCHIA[o.gruppo] || 'decori');
  // tipi senza disegno: restano quelli tracciati a mano
  for (const a of APERTURE) if (!voci.porte.some(v => v.tipo === a.tipo)) voci.porte.push({ tipo: a.tipo, disegno: null, nome: a.nome, img: null });
  voci.creature = Object.entries(risorse.creature || {}).map(([k, f]) => ({ tipo: k, nome: NOMI_CREATURE[k] || bello(k), img: base + f, taglia: TAGLIA[k] || 1 }));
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
    const lista = voci.creature.filter(v => !q || v.nome.toLowerCase().includes(q));
    for (const v of lista) {
      const m = miniatura(v, A.stato.creatura === v, () => { A.stato.creatura = v; riempi(); N.opzioni(); });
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
$('cassetto-chiudi').onclick = () => { $('cassetto').hidden = true; };
export const aggiornaCassetto = () => { if (modo && !$('cassetto').hidden) riempi(); };
