// Atelier · Regolazioni degli oggetti (richiesta di FEDERICO 15/12).
// Una finestra con tutti gli oggetti del catalogo, per controllarli e sistemarli:
//   - vista generale con ricerca, ambienti, misura vera (1 casella = 1,5 m), misura salvata e quanti sono sulla mappa;
//   - selezione multipla → "Posa in mappa": li mette in fila al centro della vista, col manichino accanto per la scala;
//   - "Segnala bug": apre una segnalazione su GitHub già compilata con tutte le informazioni dell'oggetto
//     (oppure copia il testo, per incollarlo in chat);
//   - "Elimina dall'Atelier": sparisce subito dal cassetto su questo dispositivo; "Togli per sempre" manda l'elenco
//     a GitHub, che lo aggiunge ai "tolti" del catalogo e cancella le immagini (.github/workflows/elimina.yml);
//   - manichino di scala: una persona vista dall'alto con le braccia in avanti, in proporzioni vere.
import { OGGETTI, uid } from '../ponte/scena.js';
import { A, N, el, bottone, arrot, dentro } from './app.js';
import { immagini, infoNuovi, registraOggetto } from './render.js';
import { tuttiGliOggetti, nomiFamiglie, aggiornaCassetto } from './cassetto.js';
import { scalaSalvata, nascosto, nascondi, ripristina, elencoNascosti } from './misure.js';
import { metriDi, metri } from './strumenti.js';

const REPO = 'wolve666/Atelier-delle-mappe';
// Manichino: persona vista dall'alto, braccia tese in avanti. Dalla nuca alla punta delle dita circa 85 cm
// (spalle larghe 46 cm): è il lato lungo del ritaglio, quindi la misura del disegno è 0,85 / 1,5 = 0,567 caselle.
// Illustrazione dipinta: tavola U1 (prompt in immagini/prompt-manichino.txt); finché manca si vede il segnaposto tratteggiato.
export const MANICHINO = { tipo: 'manichino-scala', nome: 'Manichino di scala', dim: .567, gruppo: 'strutture' };
registraOggetto({ ...MANICHINO });

const PAGINA = 160;
const VISTE = [['tutti', 'Tutti'], ['salvate', 'Con misura salvata'], ['mappa', 'Sulla mappa'], ['eliminati', 'Eliminati']];
const R = { dlg: null, sel: new Set(), testo: '', fam: '', vista: 'tutti', quanti: PAGINA, manichino: true };
const infoOgg = t => OGGETTI.find(o => o.tipo === t);
const nomeDi = t => t === MANICHINO.tipo ? MANICHINO.nome : (tuttiGliOggetti().find(v => v.tipo === t)?.nome || infoOgg(t)?.nome || t);
const versione = () => document.querySelector('[data-versione]')?.textContent || '';

// ---------- Finestra ----------
function crea() {
  const d = el('dialog', `
    <div class="testa-finestra"><h2>Regolazioni oggetti</h2><button type="button" class="primario" data-chiudi>Chiudi</button></div>
    <div class="reg-filtri">
      <input type="search" data-cerca placeholder="Cerca un oggetto…" autocomplete="off">
      <select data-fam></select>
      <span class="reg-viste" data-viste></span>
    </div>
    <div class="reg-azioni" data-azioni></div>
    <p class="nota" data-conta></p>
    <div class="reg-griglia" data-griglia></div>
    <div class="riga fine"><button type="button" data-altri hidden>Mostra altri</button></div>`, { id: 'regolazioni' });
  const q = s => d.querySelector(s);
  q('[data-chiudi]').onclick = () => d.close();
  const cerca = q('[data-cerca]'); cerca.oninput = () => { R.testo = cerca.value.trim().toLowerCase(); R.quanti = PAGINA; riempi(); };
  const fam = q('[data-fam]');
  fam.append(el('option', 'Tutti gli ambienti', { value: '' }), ...nomiFamiglie().map(([k, n]) => el('option', n, { value: k })));
  fam.onchange = () => { R.fam = fam.value; R.quanti = PAGINA; riempi(); };
  q('[data-altri]').onclick = () => { R.quanti += PAGINA; riempi(); };
  document.body.append(d);
  return d;
}

export function apriRegolazioni() {
  if (!R.dlg) R.dlg = crea();
  // chi è stato tolto per sempre dal catalogo non serve più nell'elenco degli eliminati
  const esistono = new Set(tuttiGliOggetti().map(v => v.tipo));
  const spariti = elencoNascosti().filter(t => !esistono.has(t)); if (spariti.length) ripristina(spariti);
  riempi(); R.dlg.showModal();
}

function elenco() {
  const contiMappa = conteggiMappa();
  let l = tuttiGliOggetti().filter(v => R.vista === 'eliminati' ? nascosto(v.tipo) : !nascosto(v.tipo));
  if (R.vista === 'salvate') l = l.filter(v => scalaSalvata(v.tipo) != null);
  if (R.vista === 'mappa') l = l.filter(v => contiMappa[v.tipo]);
  if (R.fam) l = l.filter(v => v.famiglia === R.fam);
  if (R.testo) l = l.filter(v => (v.nome + ' ' + v.tipo + ' ' + (v.gruppo || '') + ' ' + (infoNuovi.oggetti[v.tipo]?.tavola || '')).toLowerCase().includes(R.testo));
  return { l, contiMappa };
}
function conteggiMappa() {
  const c = {}; for (const o of A.sc?.oggetti || []) c[o.tipo] = (c[o.tipo] || 0) + 1; return c;
}

function riempi() {
  const d = R.dlg, q = s => d.querySelector(s);
  const viste = q('[data-viste]'); viste.replaceChildren(...VISTE.map(([k, n]) => bottone(n, R.vista === k, () => { R.vista = k; R.sel.clear(); R.quanti = PAGINA; riempi(); })));
  const { l, contiMappa } = elenco();
  // la selezione resta solo su ciò che è ancora in questa vista
  const inVista = new Set(l.map(v => v.tipo)); for (const t of [...R.sel]) if (!inVista.has(t)) R.sel.delete(t);
  azioni(l);
  q('[data-conta]').textContent = `${l.length.toLocaleString('it')} oggetti${R.sel.size ? ` · ${R.sel.size} scelti` : ''}. Tocca per sceglierne uno o più.`;
  const g = q('[data-griglia]'); g.replaceChildren();
  for (const v of l.slice(0, R.quanti)) g.append(tessera(v, contiMappa[v.tipo] || 0));
  q('[data-altri]').hidden = l.length <= R.quanti;
}

function tessera(v, sullaMappa) {
  const s = scalaSalvata(v.tipo), info = infoNuovi.oggetti[v.tipo];
  const righe = [metri(metriDi(v.tipo, s || 1)) + (s != null ? ` · salvata ${Math.round(s * 100)}%` : ''),
    [info?.tavola, sullaMappa ? `${sullaMappa} sulla mappa` : ''].filter(Boolean).join(' · ')];
  const b = el('button', `${v.img ? `<img loading="lazy" decoding="async" src="${v.img}" alt="">` : '<i class="vuoto"></i>'}<b></b><small>${righe.filter(Boolean).join('<br>')}</small>`,
    { type: 'button', className: 'reg-voce' + (R.sel.has(v.tipo) ? ' on' : ''), title: `${v.nome} (${v.tipo}) · ${v.gruppo || ''}` });
  b.querySelector('b').textContent = v.nome;
  b.onclick = () => { if (R.sel.has(v.tipo)) R.sel.delete(v.tipo); else R.sel.add(v.tipo); b.classList.toggle('on'); azioni(elenco().l); contaScelti(); };
  return b;
}
function contaScelti() {
  const p = R.dlg.querySelector('[data-conta]'); p.textContent = p.textContent.replace(/( · \d+ scelti)?\. Tocca/, `${R.sel.size ? ` · ${R.sel.size} scelti` : ''}. Tocca`);
}

function azioni(l) {
  const box = R.dlg.querySelector('[data-azioni]'), n = R.sel.size, scelti = () => [...R.sel];
  const b = (t, f, titolo, prim) => { const x = bottone(t, false, f, titolo); if (prim) x.classList.add('primario'); return x; };
  const tutti = b(n && n === l.length ? 'Nessuno' : 'Scegli tutti', () => { if (n && n === l.length) R.sel.clear(); else l.slice(0, 500).forEach(v => R.sel.add(v.tipo)); riempi(); }, 'Sceglie tutti quelli dell’elenco (al massimo 500)');
  const nodi = [tutti];
  if (R.vista === 'eliminati') {
    nodi.push(b(`Ripristina${n ? ` (${n})` : ''}`, () => { if (!n) return avvisoQui('Scegli prima gli oggetti da rimettere.'); ripristina(scelti()); R.sel.clear(); aggiornaCassetto(); riempi(); }, 'Li rimette nel cassetto'),
      b('Togli per sempre…', () => togliPerSempre(n ? scelti() : l.map(v => v.tipo)), 'Manda l’elenco a GitHub: li toglie dal catalogo dell’Atelier su tutti i dispositivi', true));
  } else {
    const man = el('label', '<input type="checkbox"> col manichino accanto', { className: 'reg-spunta' });
    const cb = man.querySelector('input'); cb.checked = R.manichino; cb.onchange = () => { R.manichino = cb.checked; };
    nodi.push(b(`Posa in mappa${n ? ` (${n})` : ''}`, () => { if (!n) return avvisoQui('Scegli prima uno o più oggetti.'); posaInMappa(scelti(), R.manichino); }, 'Li mette in fila al centro della mappa che vedi, alla loro misura salvata', true), man,
      b('Segnala bug', () => { if (!n) return avvisoQui('Scegli prima l’oggetto che non va.'); segnalaBug(scelti()); }, 'Manda le informazioni degli oggetti scelti per correggerli'),
      b('Elimina dall’Atelier', () => { if (!n) return avvisoQui('Scegli prima gli oggetti superflui.'); eliminaDallAtelier(scelti()); R.sel.clear(); riempi(); }, 'Spariscono dal cassetto e dalle Stanze pronte (si possono ripristinare dagli Eliminati)'),
      b('Solo il manichino', () => posaInMappa([], true), 'Mette in mappa il manichino di scala: una persona alta 1,75 m vista dall’alto'));
  }
  box.replaceChildren(...nodi);
}
function avvisoQui(t) { const p = R.dlg.querySelector('[data-conta]'); p.textContent = t; }

// ---------- Posa in mappa ----------
// In fila da sinistra a destra al centro della vista (a capo dopo circa 10 caselle), ognuno alla sua misura salvata.
export function posaInMappa(tipi, conManichino) {
  const sc = A.sc, c = N.centroVista?.() || { x: sc.griglia.w / 2, y: sc.griglia.h / 2 };
  const lista = conManichino ? [MANICHINO.tipo, ...tipi] : tipi, largo = 10, x0 = c.x - largo / 2, spazio = .3;
  let x = x0, y = c.y, alta = 0; const nuovi = [];
  for (const t of lista) {
    const s = t === MANICHINO.tipo ? 1 : (scalaSalvata(t) || 1), lato = (infoOgg(t)?.dim || 1) * s;
    if (x > x0 && x + lato > x0 + largo) { x = x0; y += alta + spazio; alta = 0; }
    const px = Math.max(lato / 2, Math.min(sc.griglia.w - lato / 2, x + lato / 2)), py = Math.max(lato / 2, Math.min(sc.griglia.h - lato / 2, y + lato / 2));
    nuovi.push({ id: uid(), tipo: t, x: arrot(px), y: arrot(py), rot: 0, scala: s, var: 0 });
    x += lato + spazio; alta = Math.max(alta, lato);
  }
  if (!nuovi.length) return;
  R.sel.clear(); R.dlg?.open && R.dlg.close();
  N.scegliStrumento('seleziona');
  N.modifica(() => { sc.oggetti.push(...nuovi); A.stato.sel = { tipo: 'oggetto', o: nuovi[nuovi.length - 1] }; });
  N.avviso(conManichino ? `In mappa ${tipi.length ? tipi.length + ' oggetti col ' : 'il '}manichino di scala (persona di 1,75 m). Regola la misura con − e + (1% per tocco) e salvala.`
    : `In mappa ${nuovi.length} oggetti. Regola la misura con − e + (1% per tocco) e salvala.`);
  if (!dentro(Math.floor(nuovi[0].x), Math.floor(nuovi[0].y))) N.centra?.();
}

// ---------- Elimina dall'Atelier ----------
export function eliminaDallAtelier(tipi) {
  nascondi(tipi); aggiornaCassetto();
  const n = tipi.length, nome = n === 1 ? `“${nomeDi(tipi[0])}”` : `${n} oggetti`;
  N.avviso(`${nome} ${n === 1 ? 'tolto' : 'tolti'} dal cassetto. Per toglierli per sempre: Regolazioni → Eliminati → Togli per sempre.`);
}
function togliPerSempre(tipi) {
  if (!tipi.length) return avvisoQui('Non ci sono oggetti eliminati.');
  const corpo = `Togliere dall'Atelier questi ${tipi.length} oggetti (li aggiunge ai "tolti" del catalogo e cancella le loro immagini).\n` +
    `GitHub lo fa da solo appena la segnalazione è aperta (.github/workflows/elimina.yml) e poi la chiude.\n\n` +
    tipi.map(t => `- ${nomeDi(t)}`).join('\n') + '\n\n```elimina\n' + tipi.join('\n') + '\n```\n\n' + `Versione app: ${versione()}`;
  finestraInvio({
    titolo: 'Togli per sempre', testo: `Si apre GitHub con l’elenco di ${tipi.length} oggetti già scritto: premi “Create” (o “Submit new issue”). ` +
      'In un paio di minuti spariscono dal catalogo su tutti i dispositivi; gli oggetti già posati nelle mappe restano come cerchio tratteggiato, da cancellare.',
    titoloIssue: `[Elimina] ${tipi.length} oggett${tipi.length === 1 ? 'o' : 'i'} dall'Atelier`, corpo, etichetta: 'elimina',
  });
}

// ---------- Segnala bug ----------
const PROBLEMI = ['Misura sbagliata', 'Visto di fronte o di lato', 'Alone o bordo bianco', 'Ritaglio tagliato', 'Pezzi di altri oggetti', 'Nome sbagliato', 'Doppione', 'Non si posa o non si vede'];
function schedaOggetto(t, ob) {
  const info = infoNuovi.oggetti[t] || {}, io = infoOgg(t), s = scalaSalvata(t), disegni = immagini.oggetti[t] || [];
  const file = i => decodeURIComponent((disegni[i]?.src || '').split('/img/').pop() || '');
  const r = [`### ${nomeDi(t)} (\`${t}\`)`,
    `- Tavola: ${info.tavola || '—'} · sezione: ${info.gruppo || '—'} · ambiente: ${info.famiglia || io?.gruppo || '—'}`,
    `- Misura del disegno: ${String(io?.dim ?? '—').replace('.', ',')} caselle (${metri(metriDi(t, 1))})`,
    `- Misura salvata: ${s != null ? `${Math.round(s * 100)}% (${metri(metriDi(t, s))})` : 'nessuna'}`,
    `- Immagini: ${disegni.length}${disegni.length ? ` (${disegni.map((_, i) => file(i)).join(', ')})` : ''}`];
  if (nascosto(t)) r.push('- Eliminato dal cassetto su questo dispositivo');
  if (ob) r.push(`- Sulla mappa “${A.sc?.nome || ''}”: misura ${Math.round((ob.scala || 1) * 100)}% (${metri(metriDi(t, ob.scala || 1))}), giro ${ob.rot || 0}°, ` +
    `strato ${ob.strato ?? 'base'}, ombra ${ob.ombra === true ? 'accesa' : 'spenta'}, posizione ${ob.x}, ${ob.y}, immagine ${disegni.length ? file((ob.var || 0) % disegni.length) : '—'}`);
  return r.join('\n');
}
export function segnalaBug(tipi, ob) {
  const scelti = new Set();
  const corpo = nota => [nota ? `**Cosa non va:** ${nota}` : '**Cosa non va:** (da scrivere)', '',
    ...tipi.slice(0, 40).map(t => schedaOggetto(t, tipi.length === 1 ? ob : null) + '\n'),
    tipi.length > 40 ? `…e altri ${tipi.length - 40}: ${tipi.slice(40).join(', ')}\n` : '',
    `Versione app: ${versione()} · ${/Mobi|Android|iPhone/.test(navigator.userAgent) ? 'telefono' : 'PC'} · ${navigator.userAgent}`].join('\n');
  finestraInvio({
    titolo: 'Segnala bug', testo: tipi.length === 1 ? `Oggetto: ${nomeDi(tipi[0])}. Scegli cosa non va e, se vuoi, scrivi due parole.` : `${tipi.length} oggetti scelti. Scegli cosa non va e, se vuoi, scrivi due parole.`,
    problemi: PROBLEMI, scelti,
    titoloIssue: () => `[Bug oggetto] ${tipi.length === 1 ? nomeDi(tipi[0]) : tipi.length + ' oggetti'}${scelti.size ? ': ' + [...scelti].join(', ').toLowerCase() : ''}`,
    corpo: testo => corpo([[...scelti].join(', '), testo].filter(Boolean).join('. ')), etichetta: 'bug-oggetto', conTesto: true,
  });
}

// Finestrina comune: apre GitHub con la segnalazione già scritta, oppure copia il testo per incollarlo in chat.
function finestraInvio(o) {
  const d = el('dialog', `<div class="testa-finestra"><h2></h2><button type="button" data-chiudi>Chiudi</button></div><p class="nota" data-testo></p>
    <div class="reg-problemi" data-problemi></div>${o.conTesto ? '<textarea data-nota rows="3" placeholder="Es. è grande come un tavolo, dovrebbe stare in mano"></textarea>' : ''}
    <div class="riga fine"><button type="button" data-copia>Copia il testo</button><button type="button" class="primario" data-apri>Apri su GitHub</button></div>`, { className: 'reg-invio' });
  const q = s => d.querySelector(s);
  q('h2').textContent = o.titolo; q('[data-testo]').textContent = o.testo;
  for (const p of o.problemi || []) { const b = bottone(p, false, () => { if (o.scelti.has(p)) o.scelti.delete(p); else o.scelti.add(p); b.classList.toggle('on'); }); q('[data-problemi]').append(b); }
  const testo = () => q('[data-nota]')?.value.trim() || '';
  const titolo = () => typeof o.titoloIssue === 'function' ? o.titoloIssue() : o.titoloIssue;
  const corpo = () => typeof o.corpo === 'function' ? o.corpo(testo()) : o.corpo;
  q('[data-chiudi]').onclick = () => d.close();
  q('[data-copia]').onclick = async () => {
    const t = `${titolo()}\n\n${corpo()}`;
    try { await navigator.clipboard.writeText(t); q('[data-testo]').textContent = 'Testo copiato: incollalo nella chat con Claude.'; }
    catch (e) { const a = el('textarea'); a.value = t; a.rows = 8; q('[data-testo]').replaceChildren('Copia questo testo:', a); a.select(); }
  };
  q('[data-apri]').onclick = () => {
    let c = corpo(); if (c.length > 6000) c = c.slice(0, 6000) + '\n…(testo accorciato)';
    const url = `https://github.com/${REPO}/issues/new?` + new URLSearchParams({ title: titolo(), body: c, labels: o.etichetta });
    window.open(url, '_blank', 'noopener'); d.close();
  };
  d.addEventListener('close', () => d.remove());
  document.body.append(d); d.showModal();
}

N.segnalaBug = segnalaBug;
N.eliminaDallAtelier = tipi => { eliminaDallAtelier(tipi); N.opzioni(); };
