// Atelier delle Mappe · nucleo: archivio, annulla, vista, gesti, menu, livelli.
import { LIVELLI, TERRENI, creaScena, valida, daGrimorio, ridimensiona, uid } from '../ponte/scena.js';
import { apriCanale } from '../ponte/canale.js';
import { A, N, sporco, segna, el, bottone, sep, etichetta } from './app.js';
import { CELLA, disegna, disegnaTerreno, caricaRisorse, quandoArrivano, stratoDi, nitidezza, CATEGORIE, filtroPedine, cambiaFiltroPedine } from './render.js';
import { avviaAggiornamenti } from './aggiornamenti.js';
import { disegnaPittura, disegnaTracciati, disegnaMuri, svuotaMotivi, impostaNitidezza } from './strati.js';
import { STRUMENTI } from './strumenti.js';
import { tutteLeMisure, unisciMisure } from './misure.js';
import { scenaEsempio } from './esempio.js';
import { applicaIcone } from './icone.js';
import { avviaAnimazioni } from './animazioni.js';
import { preparaCassetto, apriCassetto, STILI, stileScelta, scegliStile, chiudiAlbum, recentiVisibili, mostraRecenti } from './cassetto.js';
import { aggiornaPiani, apriPiani, collegaPiani } from './piani.js';
import { vistaSotto, ombraBordo, ombraSbalzi, immaginiArrivate } from './sbalzi.js';
import { disegnaRoccia } from './grotte.js';
import { apriRegolazioni } from './regolazioni.js';
import { rendiScorrevole, aggiornaFrecceOra } from './scorrevole.js';
import { vistaLuce, fontiAnimate } from './luce.js';
import { luciVive } from './strumento-luci.js';
import { gruppiScene, pannelloCampagna, campagne } from './campagne.js';
import { tavoli, dovE, tavoloDelGiocatore, tavoloDellaPedina, guarda, diviso, aspetta, giroAttivo, passaGruppo, viaggi, nomeTavolo, arrivo, portaGruppo, lasciaArrivo } from './viaggio.js';
import { pannelloTappe, apriDiario, inizioSessione } from './storia.js';
import { salvaPartita, salvaPresto, riprendiPartita, riempiPartite, importaPartita, partitaCorrente } from './partite.js';
import { SCHERMO, CHIAVE_IN_GIOCO, CHIAVE_INQUADRA, leggiTavolo, scriviTavolo, fissa, perSchermo, inquadraturaDi, applicaInquadratura, scheletro, casellaEsplorata } from './tavolo.js';

const $ = id => document.getElementById(id);
const CHIAVE = 'atelier.v1', CHIAVE_GRIMORIO = 'grimorio-master-v1';
const tela = $('tela'), ctx = tela.getContext('2d');
const canale = apriCanale(SCHERMO ? 'atelier-schermo' : 'atelier'); // nome diverso: il canale ignora i messaggi della stessa app
const { vista, stato, opz } = A;

// ---------- Archivio ----------
let archivio;
try { archivio = JSON.parse(localStorage.getItem(CHIAVE)); } catch (e) { archivio = null; }
if (!archivio || !archivio.scene) archivio = { corrente: null, scene: {} };
for (const [id, s] of Object.entries(archivio.scene)) { try { archivio.scene[id] = valida(s); } catch (e) { delete archivio.scene[id]; } }
A.sc = archivio.scene[archivio.corrente];
if (!A.sc) { A.sc = scenaEsempio(); archivio.scene[A.sc.id] = A.sc; archivio.corrente = A.sc.id; }

// ---------- Tavolo di gioco (js/tavolo.js) ----------
// In gioco A.sc è la versione di gioco (salvata a parte, mai nell'archivio delle scene).
// Lo Schermo (?schermo) mostra la versione di gioco come la vedono i giocatori e non salva niente.
A.inGioco = false; A.attesa = false;
if (SCHERMO) {
  stato.schermo = true; vistaLuce.modo = 'giocatori'; document.body.classList.add('schermo');
  const t = leggiTavolo();
  if (t) A.sc = perSchermo(t); else { A.sc = creaScena(20, 15, 'In attesa', 0); A.attesa = true; }
} else if (localStorage.getItem(CHIAVE_IN_GIOCO) === '1') {
  const t = leggiTavolo(); if (t) { A.sc = t; A.inGioco = true; document.body.classList.add('gioco'); }
}
const inArchivio = () => { if (!A.inGioco && !SCHERMO) archivio.scene[A.sc.id] = A.sc; };

let timerSalva = null;
function salva() {
  if (SCHERMO) return;
  clearTimeout(timerSalva);
  timerSalva = setTimeout(() => {
    A.sc.aggiornata = new Date().toISOString();
    if (A.inGioco) {
      // passo 5: chi è entrato in un passaggio passa sull'altra mappa (js/viaggio.js)
      const viaggiati = viaggi(); if (viaggiati.length) { avviso(viaggiati.join(' ')); ridisegna(); }
      try { scriviTavolo(A.sc); } catch (e) { avviso('Spazio di salvataggio pieno: esporta e cancella qualche scena.'); }
      const perLoSchermo = { ...A.sc }; delete perLoSchermo.altre;
      canale.invia('tavolo-scena', perLoSchermo); mandaTavolo(); salvaPresto(); mostraViaggio(); return;
    }
    archivio.scene[A.sc.id] = A.sc; archivio.corrente = A.sc.id;
    try { localStorage.setItem(CHIAVE, JSON.stringify(archivio)); canale.invia('scena-aggiornata', { id: A.sc.id }); }
    catch (e) { avviso('Spazio di salvataggio pieno: esporta e cancella qualche scena.'); }
  }, 300);
}

// ---------- Annulla / ripeti ----------
let pila = [], rifai = [];
const istantanea = () => JSON.stringify(A.sc);
function registra(prima) {
  if (prima === istantanea()) return;
  collegaPiani(A.sc); // scale e botole: l'arrivo al piano collegato segue (js/piani.js)
  pila.push(prima); if (pila.length > 60) pila.shift(); rifai = [];
  salva(); aggiornaStoria();
}
function ripristina(json) { A.sc = JSON.parse(json); inArchivio(); collegaPiani(A.sc); stato.sel = null; stato.cad = null; stato.ruota = null; segna(); salva(); opzioni(); ridisegna(); aggiornaPiani(); }
$('b-annulla').onclick = () => { if (!pila.length) return; rifai.push(istantanea()); ripristina(pila.pop()); aggiornaStoria(); };
$('b-ripeti').onclick = () => { if (!rifai.length) return; pila.push(istantanea()); ripristina(rifai.pop()); aggiornaStoria(); };
function aggiornaStoria() { $('b-annulla').disabled = !pila.length; $('b-ripeti').disabled = !rifai.length; }
N.modifica = f => { const prima = istantanea(); f(); registra(prima); opzioni(); ridisegna(); };

// ---------- Vista e disegno ----------
let inAttesa = false;
function ridimensionaTela() {
  vista.dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = Math.round(tela.clientWidth * vista.dpr), h = Math.round(tela.clientHeight * vista.dpr);
  // cambiare width/height svuota la tela anche se il valore è uguale: si fa solo se serve, e si ridisegna
  // subito (non al fotogramma dopo), così aprendo e chiudendo le schede la mappa non lampeggia.
  if (tela.width === w && tela.height === h) return;
  tela.width = w; tela.height = h; inAttesa = false; tuttoDaRifare = true; disegnaOra();
}
function centra() {
  const W = tela.clientWidth, H = tela.clientHeight, mw = A.sc.griglia.w * CELLA, mh = A.sc.griglia.h * CELLA;
  vista.z = Math.min(W / mw, H / mh) * .94; vista.ox = (W - mw * vista.z) / 2; vista.oy = (H - mh * vista.z) / 2; ridisegna();
}
let tuttoDaRifare = true;
function ridisegna() {
  tuttoDaRifare = true;
  if (inAttesa) return; inAttesa = true;
  requestAnimationFrame(() => { if (inAttesa) { inAttesa = false; disegnaOra(); } });
}
function perStrati(lista, tipo) {
  const g = new Map(); for (const x of lista) { const s = stratoDi(x, tipo); if (!g.has(s)) g.set(s, []); g.get(s).push(x); }
  return [...g];
}
// Fotogramma delle luci vive: rifà solo bagliori, velo e pedine (render.js riusa il fondo).
function ridisegnaLuci() {
  if (inAttesa) return; inAttesa = true;
  requestAnimationFrame(() => { if (inAttesa) { inAttesa = false; disegnaOra(); } });
}
function disegnaOra() {
  // finestra ridotta a icona o nascosta (es. lo Schermo dietro un'altra finestra): la tela misura 0, si ridisegna al ritorno
  if (!tela.width || !tela.height) { tuttoDaRifare = true; return; }
  stato.soloLuci = !tuttoDaRifare; tuttoDaRifare = false;
  {
    const c = N.cache, sc = A.sc;
    // la nitidezza dipende dalla misura della mappa: se cambia, pittura, tracciati e muri si rifanno
    if (impostaNitidezza(nitidezza(sc))) c.pittura = c.tracciati = c.muri = null;
    if (sporco.has('terreno') || !c.terreno) c.terreno = disegnaTerreno(sc, c.terreno);
    // grotte: la roccia con i bordi naturali, rifatta quando cambia il suolo (js/grotte.js)
    // mentre si dipinge col Suolo (stato.pennello) non si rifà: si nasconde e torna quando si alza il dito
    if (c.rocciaDi !== c.terreno) { if (stato.pennello) c.roccia = null; else { c.roccia = disegnaRoccia(sc, Math.min(1.5, nitidezza(sc))); c.rocciaDi = c.terreno; } }
    if (sporco.has('pittura') || !c.pittura) c.pittura = disegnaPittura(sc);
    // una tela per ogni strato usato da tracciati e muri (di solito uno solo): così oggetti, muri e
    // tracciati si possono mettere uno sopra l'altro con "Porta avanti / Manda dietro"
    if (sporco.has('tracciati') || !c.tracciati) c.tracciati = perStrati(sc.tracciati, 'tracciato').map(([s, l]) => ({ s, tela: disegnaTracciati({ ...sc, tracciati: l }) }));
    if (sporco.has('muri') || !c.muri) c.muri = perStrati(sc.muri, 'muro').map(([s, l]) => { const ids = new Set(l.map(m => m.id)); return { s, ...disegnaMuri({ ...sc, muri: l, aperture: sc.aperture.filter(a => ids.has(a.muro)) }) }; });
    sporco.clear();
    // piani: il piano sotto visto dai vuoti, e l'ombra degli sbalzi del piano sopra (js/sbalzi.js)
    c.sotto = vistaSotto(sc); c.bordo = c.sotto ? ombraBordo(sc) : null; c.ombraSopra = ombraSbalzi(sc);
    // mentre si costruisce luci e ombre sono spente (le stanze chiuse non diventano buie): si vedono in gioco, sullo
    // Schermo, nell'anteprima dei giocatori, con lo strumento Luci o col tasto "Luci in creazione" (js/strumento-luci.js)
    vistaLuce.spente = !(A.inGioco || stato.schermo || vistaLuce.modo === 'giocatori' || A.strumento === 'luci' || localStorage.getItem('atelier.luciCreazione') === '1');
    disegna(ctx, sc, vista, c, stato);
  }
}
N.ridisegna = ridisegna; N.centra = centra;
// Luci vive (FEDERICO 15/12): in gioco e sullo Schermo candele e fuochi tremano, cristalli e magie pulsano.
// Nell'editor la luce resta ferma, per non appesantire. Circa 15 fotogrammi al secondo, fermo se la scheda è nascosta.
let ultimoBattito = 0;
function battitoLuci(ora) {
  requestAnimationFrame(battitoLuci);
  if (ora - ultimoBattito < 66) return;
  ultimoBattito = ora;
  const vive = (A.inGioco || SCHERMO) && !document.hidden && luciVive() && fontiAnimate(A.sc);
  if (!vive) { if (stato.tempoLuci != null) { stato.tempoLuci = null; ridisegna(); } return; }
  stato.tempoLuci = ora / 1000; ridisegnaLuci();
}
requestAnimationFrame(battitoLuci);
N.zoomA = (x, y, z) => zoomA(x, y, z);
N.zoomPasso = k => { const r = tela.getBoundingClientRect(); zoomA(r.left + r.width / 2, r.top + r.height / 2, vista.z * k); };
window.addEventListener('resize', ridimensionaTela);

const mondo = (cx, cy) => { const r = tela.getBoundingClientRect(); return { x: (cx - r.left - vista.ox) / vista.z / CELLA, y: (cy - r.top - vista.oy) / vista.z / CELLA }; };
let timerAvviso;
function avviso(t) { const a = $('avviso'); a.textContent = t; a.hidden = false; clearTimeout(timerAvviso); timerAvviso = setTimeout(() => a.hidden = true, Math.max(2600, t.length * 45)); }
N.avviso = avviso;
// centro della mappa che si vede adesso, in caselle (per posare in mappa dalle Regolazioni)
N.centroVista = () => { const r = tela.getBoundingClientRect(); return mondo(r.left + r.width / 2, r.top + r.height / 2); };

// ---------- Gesti ----------
const dita = new Map();
let gesto = null, pinza = null, ignora = false;
const strumento = () => STRUMENTI[A.strumento];

function livelloOk() {
  const l = strumento().livello; if (!l) return true;
  const L = A.sc.livelli[l];
  if (L?.bloccato) { avviso(`Il livello ${LIVELLI.find(x => x.id === l).nome} è bloccato.`); return false; }
  if (L && !L.visibile) { avviso(`Il livello ${LIVELLI.find(x => x.id === l).nome} è nascosto.`); return false; }
  return true;
}
function avviaStrumento(g, p) {
  g.avviato = true;
  if (g.pulsante === 1 || g.pulsante === 2) { g.pan = true; return; }
  if (!livelloOk()) { g.pan = true; return; }
  strumento().inizio?.(p, g);
}

tela.addEventListener('pointerdown', e => {
  if (SCHERMO) return; // lo Schermo non si tocca: lo comanda il master
  tela.setPointerCapture(e.pointerId);
  dita.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (dita.size === 2) {
    // Il secondo dito trasforma il gesto in zoom: si annulla quanto fatto dal primo.
    if (gesto) {
      if (gesto.avviato && gesto.prima !== istantanea()) { A.sc = JSON.parse(gesto.prima); inArchivio(); segna(); }
      stato.sel = null; stato.ruota = null; stato.tracciatoInCorso = null; gesto = null; opzioni();
    }
    avviaPinza(); return;
  }
  if (dita.size > 2 || ignora) return;
  const p = mondo(e.clientX, e.clientY);
  gesto = { id: e.pointerId, inizio: { x: e.clientX, y: e.clientY }, ultimoSchermo: { x: e.clientX, y: e.clientY }, ultimo: p, mosso: false, prima: istantanea(), avviato: false, tocco: e.pointerType === 'touch', pulsante: e.button };
  // Col dito si aspetta il primo movimento: se arriva un secondo dito è uno zoom, non un tratto.
  if (!gesto.tocco) avviaStrumento(gesto, p);
  ridisegna();
});
tela.addEventListener('pointermove', e => {
  if (dita.has(e.pointerId)) dita.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pinza && dita.size >= 2) { muoviPinza(); return; }
  const p = mondo(e.clientX, e.clientY);
  if (!gesto || gesto.id !== e.pointerId) { if (e.pointerType === 'mouse') { const t = strumento(); if (t.cursore) t.cursore(p); else stato.cursore = null; ridisegna(); } return; }
  if (Math.hypot(e.clientX - gesto.inizio.x, e.clientY - gesto.inizio.y) > 6) gesto.mosso = true;
  if (!gesto.avviato) { if (!gesto.mosso) return; avviaStrumento(gesto, mondo(gesto.inizio.x, gesto.inizio.y)); }
  if (gesto.pan) { vista.ox += e.clientX - gesto.ultimoSchermo.x; vista.oy += e.clientY - gesto.ultimoSchermo.y; }
  else strumento().muovi?.(p, gesto, e);
  gesto.ultimo = p; gesto.ultimoSchermo = { x: e.clientX, y: e.clientY };
  if (e.pointerType === 'mouse') strumento().cursore?.(p);
  ridisegna();
});
const su = e => {
  dita.delete(e.pointerId);
  if (pinza && dita.size < 2) { pinza = null; ignora = dita.size > 0; }
  if (!dita.size) ignora = false;
  if (gesto && gesto.id === e.pointerId) {
    const g = gesto; gesto = null;
    if (!g.avviato) avviaStrumento(g, g.ultimo);
    if (!g.pan || !g.mosso) strumento().fine?.(g);
    registra(g.prima);
    if (g.posato && A.strumento !== 'seleziona') { dopoPosa(g.posato); return; }
    opzioni(); ridisegna();
  }
};
// Miniatura trascinata dal cassetto e lasciata sulla mappa: si posa lì come con un tocco dello strumento.
N.posaQui = (cx, cy) => {
  if (SCHERMO || !livelloOk()) return;
  const p = mondo(cx, cy), modo = opz.modoOgg;
  if (A.strumento === 'oggetti') opz.modoOgg = 'singolo'; // trascinato = un oggetto solo, anche se si stava spargendo
  const g = { id: -1, inizio: { x: cx, y: cy }, ultimoSchermo: { x: cx, y: cy }, ultimo: p, mosso: false, prima: istantanea(), avviato: true, tocco: false, pulsante: 0, daCassetto: true };
  strumento().inizio?.(p, g);
  strumento().fine?.(g);
  opz.modoOgg = modo;
  registra(g.prima);
  if (g.posato && A.strumento !== 'seleziona') { dopoPosa(g.posato); return; }
  opzioni(); ridisegna();
};
tela.addEventListener('pointerup', su);
tela.addEventListener('pointercancel', su);
tela.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse' && !gesto) { stato.cursore = null; if (stato.cad) stato.cad.cursore = null; ridisegna(); } });
tela.addEventListener('wheel', e => { e.preventDefault(); if (SCHERMO) return; zoomA(e.clientX, e.clientY, vista.z * Math.exp(-e.deltaY * .0015)); }, { passive: false });
tela.addEventListener('contextmenu', e => e.preventDefault());

function zoomA(cx, cy, z) {
  const r = tela.getBoundingClientRect(), x = cx - r.left, y = cy - r.top;
  z = Math.max(.1, Math.min(4, z));
  vista.ox = x - (x - vista.ox) / vista.z * z; vista.oy = y - (y - vista.oy) / vista.z * z; vista.z = z; ridisegna();
}
function avviaPinza() {
  const [a, b] = [...dita.values()];
  pinza = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, m: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, z: vista.z, ox: vista.ox, oy: vista.oy };
}
function muoviPinza() {
  const [a, b] = [...dita.values()], r = tela.getBoundingClientRect();
  const d = Math.hypot(a.x - b.x, a.y - b.y), m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  const z = Math.max(.1, Math.min(4, pinza.z * d / pinza.d));
  const wx = (pinza.m.x - r.left - pinza.ox) / pinza.z, wy = (pinza.m.y - r.top - pinza.oy) / pinza.z;
  vista.z = z; vista.ox = m.x - r.left - wx * z; vista.oy = m.y - r.top - wy * z; ridisegna();
}

// Tastiera (sul PC): Invio per finire, Esc per annullare, Canc per eliminare, Ctrl+Z / Ctrl+Y.
window.addEventListener('keydown', e => {
  if (SCHERMO) { if (e.key === 'f' || e.key === 'F' || e.key === 'Enter') tuttoSchermo(); return; }
  if (e.target.closest('input, textarea, dialog[open]')) return;
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); (e.shiftKey ? $('b-ripeti') : $('b-annulla')).click(); return; }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') { e.preventDefault(); $('b-ripeti').click(); return; }
  const f = strumento().tasti?.[e.key === 'Backspace' && !stato.cad ? 'Delete' : e.key];
  if (f) { e.preventDefault(); f(); opzioni(); ridisegna(); }
});

// ---------- Pannello opzioni e barra strumenti ----------
const barraOpzioni = rendiScorrevole($('opzioni'));
rendiScorrevole($('strumenti')); rendiScorrevole($('cassetto-griglia'));
// Su PC le opzioni sono una scheda laterale (come il cassetto), tutte visibili; sul telefono restano una barra sopra la mappa.
const suPC = matchMedia('(min-width: 721px)');
// Seleziona usa sempre una finestrina piccola che galleggia sulla mappa (anche su PC): "Altro…" o il doppio tocco la allargano un po'.
const compatta = () => A.strumento === 'seleziona';
function collocaOpzioni() {
  const o = $('opzioni');
  o.classList.toggle('compatta', compatta());
  if (suPC.matches && !compatta()) { if (o.previousElementSibling !== $('cassetto')) $('cassetto').after(o); }
  else if (o.parentNode !== document.querySelector('main')) $('tela').after(o);
  barraOpzioni.aggiorna();
}
suPC.addEventListener('change', collocaOpzioni); collocaOpzioni();
function opzioni() {
  const o = $('opzioni');
  if (o.classList.contains('compatta') !== compatta()) collocaOpzioni();
  barraOpzioni.ricostruisci(() => {
    const add = (...n) => o.append(...n), scegli = (k, v) => () => { opz[k] = v; opzioni(); ridisegna(); };
    strumento().opzioni?.(add, scegli);
    if (o.children.length) {
      const nome = document.querySelector('#strumenti button.on small')?.textContent || strumento().nome;
      o.prepend(el('h2', nome, { className: 'opzioni-titolo' }));
    }
  });
  o.classList.toggle('chiusa', !!stato.schedeChiuse);
  applicaIcone(o);
  // il cassetto segue lo strumento e il suo modo (es. Suolo → terreni, Blocca caselle → niente)
  apriCassetto(stato.schedeChiuse ? null : cassettoDi(A.strumento));
}
N.opzioni = opzioni;
// Cosa si sceglie nel cassetto per ogni strumento.
function cassettoDi(s) {
  if (s === 'oggetti' || s === 'pedine') return s;
  if (s === 'suolo') return opz.modoSuolo === 'dipingi' || opz.modoSuolo === 'sostituisci' ? 'terreni' : null;
  if (stato.sostituisci) return stato.sostituisci.pedina ? 'pedine' : 'oggetti';
  if (s === 'pittura') return !opz.gomma && opz.modoPittura === 'trama' ? 'trame' : null;
  if (s === 'strutture' && opz.modoStrutture === 'taglia') return null;
  if (s === 'strutture' && opz.modoStrutture === 'secchiello') return opz.secchiello === 'muri' || (opz.secchiello === 'entrambi' && opz.cassSecchiello === 'materiali') ? 'materiali' : 'terreni';
  if (s === 'strutture') return opz.modoStrutture === 'apertura' ? 'porte' : opz.modoStrutture === 'modifica' ? (stato.sel?.tipo === 'muro' ? 'materiali' : null) : 'materiali';
  return null;
}
function scegliStrumento(s, modo, forza = false) {
  // Ripremere lo strumento già attivo chiude (o riapre) scheda opzioni e cassetto: lo strumento resta in mano.
  const stesso = !forza && s === A.strumento && (s !== 'strutture' || (modo === 'apertura') === (opz.modoStrutture === 'apertura'));
  if (stesso) {
    stato.schedeChiuse = !stato.schedeChiuse;
    apriCassetto(stato.schedeChiuse ? null : cassettoDi(s));
    $('opzioni').classList.toggle('chiusa', stato.schedeChiuse);
    aggiornaFrecceOra(); ridimensionaTela(); return;
  }
  stato.schedeChiuse = false; stato.ritrattoPer = null; stato.sostituisci = null; chiudiAlbum();
  strumento().esci?.();
  // Muri ricorda l'ultimo modo usato (a punti, col dito, stanza, modifica)
  if (s === 'strutture') opz.modoStrutture = modo === 'apertura' ? 'apertura' : modo === 'muro' ? (opz.ultimoModoMuro || 'muro') : opz.modoStrutture;
  stato.completa = false; stato.tornaSeleziona = false; stato.ritornoA = null;
  A.strumento = s; stato.sel = null; stato.cursore = null; stato.piazza = null; stato.cad = null; stato.ruota = null;
  segnaBarra();
  apriCassetto(cassettoDi(s)); ridimensionaTela();
  opzioni(); ridisegna();
}
// "Muri" e "Porte" sono lo stesso strumento Strutture in due modi.
function segnaBarra() {
  const porte = A.strumento === 'strutture' && opz.modoStrutture === 'apertura';
  document.querySelectorAll('#strumenti button[data-s]').forEach(x => x.classList.toggle('on', x.dataset.s === A.strumento && (!x.dataset.modo || (x.dataset.modo === 'apertura') === porte)));
}
N.scegliStrumento = (s, modo) => scegliStrumento(s, modo, true);
// Appena posato un oggetto, una pedina, una porta o una luce: si torna sempre a Seleziona con l'elemento scelto,
// e il menu dello strumento di prima (cassetto compreso) si chiude (FEDERICO 15/12). La creatura scelta non resta
// "in mano": toccare la mappa sceglie e sposta, non posa doppioni. "Posa ancora" riprende strumento e creatura.
function dopoPosa(sel) {
  const r = { s: A.strumento, modo: A.strumento === 'strutture' && opz.modoStrutture === 'apertura' ? 'apertura' : undefined, creatura: stato.creatura };
  scegliStrumento('seleziona', undefined, true);
  stato.creatura = null; stato.ritornoA = r; stato.sel = sel;
  opzioni(); ridisegna();
}
N.tornaAPosare = () => {
  const r = stato.ritornoA;
  if (A.strumento !== 'seleziona' || !r) return false;
  scegliStrumento(r.s, r.modo, true);
  if (r.creatura && !stato.creatura) stato.creatura = r.creatura;
  opzioni(); return true;
};
N.segnaBarra = () => { segnaBarra(); if (!stato.schedeChiuse) apriCassetto(cassettoDi(A.strumento)); };
document.querySelectorAll('#strumenti button[data-s]').forEach(b => { b.onclick = () => scegliStrumento(b.dataset.s, b.dataset.modo); b.title = 'Premi di nuovo per chiudere o riaprire le opzioni'; });

// ---------- Livelli ----------
const pannelloLivelli = $('livelli');
function riempiLivelli() {
  const l = $('elenco-livelli'); l.replaceChildren();
  [...LIVELLI].reverse().forEach(L => {
    const s = A.sc.livelli[L.id], r = el('div', null, { className: 'livello' });
    const giro = (k, si, no, titolo) => bottone(s[k] ? si : no, s[k], () => { s[k] = !s[k]; salva(); riempiLivelli(); ridisegna(); }, titolo);
    r.append(el('b', '', { textContent: L.nome }), giro('visibile', 'Visibile', 'Nascosto', 'Mostra o nascondi nell’officina'), giro('bloccato', 'Bloccato', 'Libero', 'Blocca le modifiche'), giro('giocatori', 'Ai giocatori', 'Solo master', 'Mostra o no nella vista di gioco'));
    l.append(r);
  });
  // filtro delle pedine per categoria (solo nell'officina)
  const f = el('div', null, { className: 'livello' });
  f.append(el('b', '', { textContent: 'Pedine da vedere' }), ...CATEGORIE.map(([c, nome]) => bottone(c === 'mostro' ? 'Creature' : nome, filtroPedine[c] !== false, () => { cambiaFiltroPedine(c, filtroPedine[c] === false); riempiLivelli(); opzioni(); ridisegna(); }, 'Mostra o nascondi queste pedine mentre lavori (lo Schermo dei giocatori non cambia)')));
  l.append(f);
}
$('b-regolazioni').onclick = () => apriRegolazioni();
$('b-livelli').onclick = () => { riempiLivelli(); pannelloLivelli.showModal(); };

// ---------- Menu ----------
const menu = $('menu');
let daConfermare = null;
const nota = t => { $('m-nota').textContent = t || ''; };
function riempiMenu() {
  const l = $('elenco-scene'); l.replaceChildren();
  // raggruppate per campagna e capitolo (js/campagne.js)
  gruppiScene().forEach(gr => { if (gr.titolo) l.append(el('h3', '', { textContent: gr.titolo, className: 'gruppo-scene' })); gr.scene.forEach(s => {
    const r = el('div', null, { className: 'scena' + (s.id === A.sc.id ? ' corrente' : '') });
    r.append(el('b', '', { textContent: `${s.nome} · ${s.griglia.w}×${s.griglia.h}` }));
    if (s.id !== A.sc.id) r.append(bottone('Apri', false, () => { cambiaScena(s); menu.close(); }));
    r.append(bottone(daConfermare === s.id ? 'Conferma' : 'Elimina', false, () => {
      if (daConfermare !== s.id) { daConfermare = s.id; riempiMenu(); return; }
      delete archivio.scene[s.id]; daConfermare = null;
      if (s.id === A.sc.id) cambiaScena(Object.values(archivio.scene)[0] || creaScena()); else salva();
      riempiMenu();
    }));
    l.append(r);
  }); });
  pannelloCampagna($('m-campagna'), riempiMenu); pannelloTappe($('m-tappe')); riempiPartite($('m-partite'));
  $('m-esporta-camp').hidden = !campagne().some(c => c.id === A.sc.campagna);
  $('m-nome').value = A.sc.nome; $('m-w').value = A.sc.griglia.w; $('m-h').value = A.sc.griglia.h;
  opzioniBase($('m-base'), localStorage.getItem(CHIAVE_BASE) ?? 4); opzioniBase($('m-base-scena'), A.sc.terrenoBase ?? 0);
}
function cambiaScena(s) {
  if (A.inGioco) esciGioco();
  archivio.scene[s.id] = s; A.sc = s; archivio.corrente = s.id; collegaPiani(s);
  pila = []; rifai = []; aggiornaStoria(); stato.sel = null; stato.cad = null; stato.ruota = null; segna();
  $('titolo').textContent = A.sc.nome; salva(); opzioni(); centra(); aggiornaPiani();
}
Object.assign(N, { archivio: () => archivio, scene: () => archivio.scene, cambiaScena, salva, eliminaScena: id => { delete archivio.scene[id]; } });
collegaPiani(A.sc); // all'avvio: scale e botole dei piani già fatti ricevono il loro arrivo
$('b-piani').onclick = () => apriPiani();
$('b-menu').onclick = () => { nota(''); daConfermare = null; riempiMenu(); menu.showModal(); };
// ---------- Pavimento di base ----------
const CHIAVE_BASE = 'atelier.pavimentoBase';
function opzioniBase(sel, valore) {
  sel.replaceChildren(el('option', 'Nessuno', { value: '0' }), ...TERRENI.filter(t => t.id).map(t => el('option', '', { value: String(t.id), textContent: t.nome })));
  sel.value = String(valore);
}
$('m-nuova').onclick = () => {
  const base = +$('m-base').value; localStorage.setItem(CHIAVE_BASE, base);
  cambiaScena(creaScena(20, 15, 'Nuova scena', base)); riempiMenu(); nota('Scena nuova creata.');
};
$('m-base-scena').onchange = () => {
  const nuova = +$('m-base-scena').value, vecchia = A.sc.terrenoBase ?? 0;
  // le caselle vuote o col vecchio pavimento di base prendono il nuovo
  N.modifica(() => { A.sc.terreno = A.sc.terreno.map(v => v === vecchia || v === 0 ? nuova : v); A.sc.terrenoBase = nuova; segna(); });
  nota('Pavimento di base cambiato.');
};
// ---------- Griglia ----------
const CHIAVE_GRIGLIA = 'atelier.griglia';
function griglia(n) {
  stato.griglia = n; localStorage.setItem(CHIAVE_GRIGLIA, n);
  document.querySelectorAll('[data-griglia]').forEach(b => b.classList.toggle('on', +b.dataset.griglia === n));
  $('b-griglia').classList.toggle('spenta', n === 0); $('b-griglia').title = `Griglia: ${['spenta', 'leggera', 'normale', 'forte'][n]} (tocca per cambiare)`;
  ridisegna();
}
document.querySelectorAll('[data-griglia]').forEach(b => b.onclick = () => griglia(+b.dataset.griglia));
$('b-griglia').onclick = () => griglia(((stato.griglia ?? 2) + 1) % 4);
// ---------- Stile del cassetto: scheda a gradini, album, ambiente della scena ----------
const menuStile = el('div', null, { className: 'menu-stile carta', hidden: true });
document.body.append(menuStile);
function riempiMenuStile() {
  menuStile.replaceChildren(el('h3', 'Come scegliere gli elementi'));
  for (const [id, nome, desc] of STILI) {
    const b = el('button', `<b>${nome}</b><small>${desc}</small>`, { type: 'button', className: id === stileScelta() ? 'on' : '' });
    b.onclick = () => { scegliStile(id); menuStile.hidden = true; aggiornaStile(); if (!$('cassetto').hidden) ridimensionaTela(); };
    menuStile.append(b);
  }
  menuStile.append(spuntaRecenti());
}
// Spunta "Mostra gli usati di recente": nel menu dello stile e nel Menu principale (attiva di base).
function spuntaRecenti(id) {
  const l = el('label', null, { className: 'spunta' });
  const c = el('input', null, { type: 'checkbox', checked: recentiVisibili() });
  if (id) c.id = id;
  c.onchange = () => { mostraRecenti(c.checked); const altra = $('m-recenti'); if (altra && altra !== c) altra.checked = c.checked; };
  l.append(c, el('span', 'Mostra gli usati di recente'));
  return l;
}
$('m-recenti-posto')?.replaceWith(spuntaRecenti('m-recenti'));
function aggiornaStile() { $('b-stile').title = 'Come scegliere gli elementi: ' + STILI.find(s => s[0] === stileScelta())[1]; }
$('b-stile').onclick = e => {
  e.stopPropagation(); riempiMenuStile(); menuStile.hidden = !menuStile.hidden;
  const r = $('b-stile').getBoundingClientRect();
  // dentro lo schermo anche sul telefono: allineato al tasto, ma mai oltre i bordi
  const w = menuStile.offsetWidth || Math.min(340, innerWidth - 16);
  menuStile.style.top = (r.bottom + 8) + 'px'; menuStile.style.right = 'auto';
  menuStile.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.right + 60 - w)) + 'px';
  menuStile.style.maxHeight = (innerHeight - r.bottom - 24) + 'px'; menuStile.style.overflowY = 'auto';
};
document.addEventListener('pointerdown', e => { if (!menuStile.hidden && !menuStile.contains(e.target) && !e.target.closest('#b-stile')) menuStile.hidden = true; });
aggiornaStile();
{ const g = localStorage.getItem(CHIAVE_GRIGLIA); griglia(g == null ? 2 : Math.max(0, Math.min(3, +g || 0))); }
$('m-esempio').onclick = () => { cambiaScena(scenaEsempio()); riempiMenu(); nota('Scena di esempio creata.'); };
$('m-nome').onchange = () => { A.sc.nome = $('m-nome').value.trim() || 'Senza nome'; $('titolo').textContent = A.sc.nome; salva(); riempiMenu(); };
$('m-dim').onclick = () => {
  const w = Math.max(4, Math.min(100, $('m-w').value | 0)), h = Math.max(4, Math.min(100, $('m-h').value | 0));
  N.modifica(() => { ridimensiona(A.sc, w, h); segna(); }); centra(); riempiMenu(); nota(`Griglia ${w}×${h}.`);
};
$('m-grimorio').onclick = () => {
  let S; try { S = JSON.parse(localStorage.getItem(CHIAVE_GRIMORIO)); } catch (e) { S = null; }
  if (!S) { nota('Il Grimorio sta su un altro indirizzo e non posso leggerlo da qui. Nel Grimorio usa Esporta, poi qui “Importa file” con quel backup.'); return; }
  try { cambiaScena(daGrimorio(S)); riempiMenu(); nota('Mappa e creature importate dal Grimorio.'); } catch (e) { nota(e.message); }
};
$('m-esporta').onclick = () => {
  const a = el('a', null, { href: URL.createObjectURL(new Blob([JSON.stringify({ ...A.sc, misure: tutteLeMisure() })], { type: 'application/json' })), download: `scena-${A.sc.nome.replace(/[^\w\-àèéìòù ]+/gi, '').replace(/\s+/g, '-').toLowerCase() || 'mappa'}.json` });
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); nota('File esportato.');
};
// Esporta campagna: tutte le mappe della campagna (con capitoli e passaggi) in un file, da aprire su un altro PC
$('m-esporta-camp').onclick = () => {
  const c = campagne().find(x => x.id === A.sc.campagna); if (!c) return;
  const scene = Object.values(archivio.scene).filter(s => s.campagna === c.id);
  const a = el('a', null, { href: URL.createObjectURL(new Blob([JSON.stringify({ formato: 'campagna', versione: 1, campagna: c, scene, misure: tutteLeMisure() })], { type: 'application/json' })), download: `campagna-${c.nome.replace(/[^\w\-àèéìòù ]+/gi, '').replace(/\s+/g, '-').toLowerCase() || 'campagna'}.json` });
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); nota(`Campagna esportata: ${scene.length} mappe.`);
};
$('m-importa').onclick = () => $('m-file').click();
$('m-file').onchange = async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  try {
    const o = JSON.parse(await f.text());
    if (o.misure) { unisciMisure(o.misure); delete o.misure; } // misure salvate di oggetti e creature
    if (o.formato === 'partita-atelier') { const p = await importaPartita(o); riempiMenu(); nota(`Partita “${p.nome}” importata: la trovi qui sopra, tocca Riprendi.`); return; }
    if (o.formato === 'campagna') {
      // stessa campagna già qui: si aggiorna (stessi id, così i passaggi restano collegati)
      const C = campagne(), i = C.findIndex(x => x.id === o.campagna.id); if (i >= 0) C[i] = o.campagna; else C.push(o.campagna);
      const nuove = (o.scene || []).map(x => valida(x)); nuove.forEach(x => { archivio.scene[x.id] = x; });
      if (nuove.length) cambiaScena(nuove[0]); else salva(); riempiMenu(); nota(`Campagna “${o.campagna.nome}” importata: ${nuove.length} mappe.`); return;
    }
    const s = o.formato === 'scena' ? valida(o) : daGrimorio(o);
    if (archivio.scene[s.id]) s.id = uid();
    cambiaScena(s); riempiMenu(); nota(o.formato === 'scena' ? 'Scena importata.' : 'Mappa importata dal backup del Grimorio.');
  } catch (err) { nota('Impossibile importare: ' + err.message); }
};

// ---------- Aspetto ----------
const TEMI = ['pergamena', 'notte'];
function tema(t) { if (!TEMI.includes(t)) t = 'pergamena'; document.body.dataset.tema = t; localStorage.setItem('atelier.tema', t); document.querySelector('meta[name=theme-color]').content = t === 'notte' ? '#2a2228' : '#2f4a2a'; }
tema(new URLSearchParams(location.search).get('tema') || localStorage.getItem('atelier.tema'));
document.querySelectorAll('[data-tema-scegli]').forEach(b => b.onclick = () => tema(b.dataset.temaScegli));
// Tasti dello zoom in basso a destra (come nelle mappe): + avvicina, − allontana, in mezzo Centra.
$('z-piu').onclick = () => N.zoomPasso(1.25);
$('z-meno').onclick = () => N.zoomPasso(1 / 1.25);
$('z-centra').onclick = () => centra();
applicaIcone();
avviaAnimazioni();
new ResizeObserver(() => ridimensionaTela()).observe(tela);

// ---------- Tavolo di gioco: comandi del master ----------
function aggiornaBarraGioco() {
  $('barra-gioco').hidden = !A.inGioco; document.body.classList.toggle('gioco', A.inGioco);
  if (A.inGioco) { const g = localStorage.getItem('atelier.stanzaGrimorio'); if (g && !stanza && window.Stanza) nelGrimorio(g); else apriStanza(); } else chiudiStanza();
  aggiornaBottoneGrimorio();
}

// ---------- Stanza di gioco (js/stanza.js): i telefoni dei giocatori entrano con un codice ----------
// L'Atelier in gioco è il principale: tiene il tavolo, manda a ogni telefono la mappa scheletrica che può vedere
// e applica le mosse dei giocatori (fuori combattimento il movimento è libero).
const CHIAVE_STANZA = 'atelier.stanza';
let stanza = null, codiceSuSchermo = true;
const schede = new Map(); // id telefono → ultima copia della scheda (sola lettura, per la Regia)
function mostraStanza() {
  const e = $('g-stanza'); if (!e) return;
  if (!stanza) { e.textContent = ''; return; }
  const n = stanza.giocatori().length, st = { apertura: 'apertura…', aperta: '', rete: 'linea persa, riprovo…', chiusa: 'chiusa' }[stanza.stato] ?? '';
  if (stanza.grimorio) { e.innerHTML = `Grimorio <b>${stanza.codice}</b> · ${stanza.stato === 'aperta' ? (n ? n + (n === 1 ? ' giocatore' : ' giocatori') : 'nessun giocatore') : stanza.stato}`; canale.invia('tavolo-stanza', { codice: stanza.codice, mostra: codiceSuSchermo }); return; }
  e.innerHTML = `Stanza <b>${stanza.codice}</b> · ${st || (n ? n + (n === 1 ? ' giocatore' : ' giocatori') : 'nessun giocatore')}`;
  e.title = n ? 'Collegati: ' + stanza.giocatori().map(g => g.pg || g.nome).join(', ') : 'I giocatori entrano dalla Pergamena, scheda Tavolo, con questo codice';
  canale.invia('tavolo-stanza', { codice: stanza.codice, mostra: codiceSuSchermo });
}
function apriStanza() {
  if (stanza || !window.Stanza || !window.Peer) return;
  stanza = Stanza.apri(localStorage.getItem(CHIAVE_STANZA), {
    stato: () => mostraStanza(),
    codiceOccupato: c => { localStorage.setItem(CHIAVE_STANZA, c); mostraStanza(); },
    entra: g => { avviso(`${g.pg || g.nome} è entrato nella stanza.`); assegnaPedine([g]); stanza.invia(g.id, 'tavolo', tavoloPer(g)); mandaRicordi(true); mostraStanza(); },
    esce: g => { avviso(`${g.pg || g.nome} è uscito dalla stanza.`); mostraStanza(); },
    messaggio: (m, g) => {
      if (m.tipo === 'scheda' && m.dati && m.dati.n) { schede.set(g.id, m.dati); return; }
      if (m.tipo === 'muovi' && m.dati) gestisciMuovi(g, m.dati);
      if (m.tipo === 'passa-gruppo') passaDalTelefono(g);
    },
  });
  localStorage.setItem(CHIAVE_STANZA, stanza.codice); mostraStanza();
}
function chiudiStanza() { if (stanza) { stanza.chiudi(); stanza = null; canale.invia('tavolo-stanza', { codice: null }); } }
function mandaTavolo() {
  if (stanza) stanza.inviaTutti('tavolo', g => tavoloPer(g));
  if (stanza?.grimorio) stanza.completo(completo());
  mandaRicordi();
}
// la mappa intera per il Grimorio, con le altre mappe del viaggio (il master sceglie quale guardare) e l'arrivo in sospeso
function completo() {
  const s = scheletro(A.sc, null, { tutto: true, nomeScena: id => archivio.scene[id]?.nome || '' });
  s.origine = A.sc.origine;
  s.mappe = tavoli().map(t => ({ origine: t.origine, nome: nomeTavolo(t), eroi: t.pedine.filter(p => p.tipo === 'giocatore' && p.x != null).length }));
  if (arrivo) s.arrivo = { nome: arrivo.nome, verso: arrivo.verso };
  return s;
}
// "Mappe del capitolo" sulla Pergamena (FEDERICO 18/12): le altre mappe già visitate del capitolo in corso, come ricordo:
// solo lo scoperto, senza creature né compagni. Si mandano solo quando cambiano.
let ultimiRicordi = '';
function ricordiPer(g) {
  const qui = tavoloDelGiocatore(g), cap = qui.capitolo || null; if (!cap) return [];
  return tavoli().filter(t => t !== qui && t.capitolo === cap && (!t.nebbia?.attiva || t.nebbia.esplorato))
    .map(t => { const s = scheletro(t, null); s.pedine = []; s.tua = null; s.vede = '0'.repeat(s.w * s.h); s.fermi = true; return { nome: nomeTavolo(t), mappa: s }; });
}
function mandaRicordi(forza) {
  if (!stanza?.giocatori) return;
  const per = new Map(stanza.giocatori().map(g => [g.id, ricordiPer(g)])), j = JSON.stringify([...per]);
  if (!forza && j === ultimiRicordi) return; ultimiRicordi = j;
  stanza.inviaTutti('ricordi', g => ({ lista: per.get(g.id) || ricordiPer(g) }));
}

// ---------- Nella stanza del Grimorio (passo 2) ----------
// È il Grimorio del master ad aprire la stanza: l'Atelier ci entra con il codice, come Schermo e Regia della mappa.
// L'Atelier tiene la mappa (terreno, muri, porte, nebbia, pedine) e calcola per ogni giocatore la mappa tagliata
// allo scoperto; il Grimorio la gira al telefono giusto, aggiunge turno e scontro, e manda all'Atelier le mosse
// dei giocatori (già controllate sul turno), le mosse del master e le porte che apre o chiude.
// "stanza" diventa un sostituto con gli stessi comandi della stanza propria: il resto del codice non cambia.

function nelGrimorio(codice) {
  codice = Stanza.pulisci(codice || '');
  if (codice.length !== 4) { avviso('Il codice della stanza del Grimorio ha 4 lettere.'); return; }
  chiudiStanza(); localStorage.setItem('atelier.stanzaGrimorio', codice);
  let lista = [];
  const conn = Stanza.entra(codice, () => ({ id: 'atelier-' + (localStorage.getItem('atelier.idTavolo') || (localStorage.setItem('atelier.idTavolo', Math.random().toString(36).slice(2, 10)), localStorage.getItem('atelier.idTavolo'))), nome: 'Atelier', ruolo: 'atelier' }), {
    stato: (s, st) => { finto.stato = s === 'dentro' ? 'aperta' : s === 'assente' ? 'il Grimorio non ha aperto la stanza' : s === 'diretto' ? 'il Grimorio c’è ma la rete non lascia passare il collegamento (' + (st.diagnosi || '') + ')' : s; if (s === 'dentro') mandaTavolo(); mostraStanza(); },
    messaggio: m => {
      const d = m.dati || {};
      if (m.tipo === 'giocatori') { lista = Array.isArray(d.lista) ? d.lista : []; assegnaPedine(lista); mostraStanza(); mandaTavolo(); mandaRicordi(true); return; }
      if (m.tipo === 'da' && d.g && d.tipo === 'muovi') { gestisciMuovi(d.g, d.dati || {}); return; }
      if (m.tipo === 'da' && d.g && d.tipo === 'passa-gruppo') { passaDalTelefono(d.g); return; }
      if (m.tipo === 'muovi-master') {
        const p = A.sc.pedine.find(q => q.id === d.id);
        // i personaggi collegati da una Pergamena li muove solo il loro giocatore (FEDERICO 30/12)
        if (p && p.tipo === 'giocatore' && p.rif?.telefono && lista.some(g => g.id === p.rif.telefono)) { mandaTavolo(); return; }
        if (p && Number.isFinite(+d.x) && Number.isFinite(+d.y)) N.modifica(() => { p.x = Math.floor(+d.x); p.y = Math.floor(+d.y); });
        else mandaTavolo(); return;
      }
      // il master mette sulla mappa un combattente del Grimorio (mostro dalla Ricerca, PNG, personaggio fatto a mano)
      if (m.tipo === 'pedina-nuova') {
        const { w, h } = A.sc.griglia, x = Math.floor(+d.x), y = Math.floor(+d.y);
        if (d.nome && x >= 0 && y >= 0 && x < w && y < h) { N.modifica(() => { A.sc.pedine.push({ id: uid(), nome: String(d.nome).slice(0, 40), tipo: ['giocatore', 'png'].includes(d.tipo) ? d.tipo : 'creatura', categoria: 'nd', x, y, taglia: 1, dir: 0 }); }); avviso(`Dal Grimorio: ${d.nome} è sulla mappa.`); }
        else mandaTavolo(); return;
      }
      if (m.tipo === 'porta') {
        const a = A.sc.aperture.find(q => q.id === d.id);
        if (a && a.tipo !== 'arco' && a.tipo !== 'finestra') { N.modifica(() => { a.aperta = d.aperta == null ? !a.aperta : !!d.aperta; }); avviso(`Il master ha ${a.aperta ? 'aperto' : 'chiuso'} una ${a.tipo === 'segreta' ? 'porta segreta' : 'porta'}.`); }
        else mandaTavolo(); return;
      }
      if (m.tipo === 'chiedi') mandaTavolo();
      if (m.tipo === 'guarda' && d.origine) { if (guarda(d.origine)) avviso('Dal Grimorio: ora guardi ' + nomeTavolo(A.sc) + '.'); else mandaTavolo(); return; }
      if (m.tipo === 'porta-gruppo') { if (d.si) portaTutti(); else { lasciaArrivo(); mostraViaggio(); mandaTavolo(); } return; }
      if (m.tipo === 'scontro-stato') statoScontro(d);
      if (m.tipo === 'partita-salva' && d.id) salvaPartita(d.id, d.nome, true).catch(() => {});
      if (m.tipo === 'partita-riprendi' && d.id) riprendiPartita(d.id, d.nome).catch(() => {});
    },
  });
  const finto = {
    grimorio: true, codice, stato: 'collegamento',
    giocatori: () => lista,
    invia: (id, tipo, dati) => conn.invia('per', { a: id, tipo, dati }),
    inviaTutti: (tipo, f) => lista.forEach(g => conn.invia('per', { a: g.id, tipo, dati: f(g) })),
    completo: dati => conn.invia('completo', dati),
    chiudi: () => { conn.esci(); localStorage.removeItem('atelier.stanzaGrimorio'); },
  };
  stanza = finto; mostraStanza(); avviso('Collegamento alla stanza ' + codice + ' del Grimorio…');
}
// Scontro dal Grimorio: la pedina di chi agisce ha l'anello del turno, le creature a 0 PF diventano spente;
// se "Segui il turno" è acceso, lo Schermo inquadra chi agisce (anche su un'altra zona della mappa).
let SEGUI_TURNO = localStorage.getItem('atelier.seguiTurno') !== '0', ultimoTurno = null;
function statoScontro(d) {
  const ko = new Set(d.ko || []), turno = d.combattimento ? d.turno : null;
  let cambiato = A.combattimento !== !!d.combattimento; A.combattimento = !!d.combattimento;
  // chi ha il turno su un'altra mappa: lo Schermo e il master vanno lì (focus sul turno, FEDERICO 18/12)
  if (turno && turno !== ultimoTurno && SEGUI_TURNO && !A.sc.pedine.some(p => p.id === turno)) { const t = tavoloDellaPedina(turno); if (t) guarda(t.origine); }
  for (const p of tavoli().flatMap(t => t.pedine)) {
    const t = p.id === turno, k = ko.has(p.id);
    if (!!p.turno !== t) { if (t) p.turno = 1; else delete p.turno; cambiato = true; }
    if (!!p.ko !== k) { if (k) p.ko = 1; else delete p.ko; cambiato = true; }
  }
  if (cambiato) { salva(); ridisegna(); }
  if (turno && turno !== ultimoTurno && SEGUI_TURNO) {
    const p = A.sc.pedine.find(q => q.id === turno);
    if (p && p.x != null) { const t = p.taglia || 1; inquadra({ cx: p.x + t / 2, cy: p.y + t / 2, w: 16, h: 10 }); }
  }
  ultimoTurno = turno;
}
$('g-segui').onclick = () => { SEGUI_TURNO = !SEGUI_TURNO; localStorage.setItem('atelier.seguiTurno', SEGUI_TURNO ? '1' : '0'); mostraSegui(); avviso(SEGUI_TURNO ? 'Lo Schermo inquadra chi ha il turno.' : 'Lo Schermo resta dove l’hai messo.'); };
function mostraSegui() { const b = $('g-segui'); if (!b) return; b.classList.toggle('acceso', SEGUI_TURNO); b.hidden = !stanza?.grimorio; }
// Ogni giocatore che entra ha la sua pedina: se sulla mappa non ce n'è una con il nome del suo personaggio, prende
// una pedina di eroe ancora libera (che diventa sua, con il suo nome) o ne nasce una nuova accanto agli altri eroi.
// Prima, con nomi diversi tra mappa e schede, il giocatore entrava ma non aveva niente da muovere.
function assegnaPedine(lista) {
  if (!A.inGioco || !A.sc || !lista?.length) return;
  const norm = s => String(s || '').toLowerCase().trim(), nomi = new Set(lista.map(g => norm(g.pg || g.nome)));
  // chi ha già la sua pedina ma ha cambiato nome al personaggio: la pedina prende il nome nuovo
  for (const g of lista) { const d = dovE(g); if (d && g.pg && d.p.rif?.telefono === g.id && d.p.nome !== g.pg) { d.p.nome = g.pg; segna(); } }
  const senza = lista.filter(g => (g.pg || g.nome) && !dovE(g)); if (!senza.length) return;
  const tel = new Set(lista.map(g => g.id)), fatti = [];
  N.modifica(() => {
    for (const g of senza) {
      const nome = g.pg || g.nome;
      let p = A.sc.pedine.find(p => p.tipo === 'giocatore' && !(p.rif?.telefono && tel.has(p.rif.telefono)) && !nomi.has(norm(p.nome)));
      if (p) fatti.push(`${p.nome || 'una pedina'} → ${nome}`);
      else {
        const eroe = A.sc.pedine.find(q => q.tipo === 'giocatore' && q.x != null), { w, h } = A.sc.griglia;
        const occ = (x, y) => A.sc.pedine.some(q => q.x != null && x >= q.x && y >= q.y && x < q.x + (q.taglia || 1) && y < q.y + (q.taglia || 1));
        let x = eroe ? eroe.x : Math.floor(w / 2), y = eroe ? eroe.y : Math.floor(h / 2);
        for (let r = 0; r < 8 && occ(x, y); r++) for (let j = -r; j <= r && occ(x, y); j++) for (let i = -r; i <= r; i++) { const X = (eroe ? eroe.x : Math.floor(w / 2)) + i, Y = (eroe ? eroe.y : Math.floor(h / 2)) + j; if (X >= 0 && Y >= 0 && X < w && Y < h && !occ(X, Y)) { x = X; y = Y; break; } }
        p = { id: uid(), tipo: 'giocatore', x, y }; A.sc.pedine.push(p); fatti.push(`nuova pedina per ${nome}`);
      }
      p.nome = nome; p.rif = { ...(p.rif || {}), telefono: g.id }; nomi.add(norm(nome));
    }
  });
  avviso('Pedine dei giocatori: ' + fatti.join(', ') + '. Spostale dove vuoi.');
}
// la mappa per un giocatore: quella dove sta il suo personaggio; col gruppo diviso, fuori combattimento, aspetta il suo giro
function tavoloPer(g) {
  const t = tavoloDelGiocatore(g), s = scheletro(t, g);
  s.mappa = nomeTavolo(t);
  if (aspetta(t)) { s.fermi = true; s.giro = 'attesa'; } else if (diviso() && !A.combattimento) s.giro = 'tuo';
  return s;
}
function gestisciMuovi(g, d) {
  const dove = dovE(g), sc = dove?.t || A.sc, t = tavoloPer(g), p = sc.pedine.find(q => q.id === d.id);
  // solo la propria pedina, dentro la mappa, solo nello scoperto, se il master non ha fermato i movimenti
  // e (gruppo diviso) se è il giro del suo gruppo. Le coordinate arrivano già vere (ox, oy aggiunti dal telefono).
  if (!p || p.id !== t.tua || sc.fermi || aspetta(sc) || !casellaEsplorata(sc, d.x, d.y)) { stanza.invia(g.id, 'tavolo', t); return; }
  if (sc === A.sc) N.modifica(() => { p.x = Math.floor(d.x); p.y = Math.floor(d.y); });
  else { p.x = Math.floor(d.x); p.y = Math.floor(d.y); salva(); }
}
// "Passa al gruppo dopo" dal telefono: vale solo per chi è nel gruppo di turno
function passaDalTelefono(g) { const d = dovE(g); if (d && diviso() && d.t.origine === giroAttivo()) passaGruppo(); else mandaTavolo(); }
// barra In gioco: quale mappa guardare (se il gruppo è su più mappe) e il giro dei gruppi
function mostraViaggio() {
  const s = $('g-mappa'), b = $('g-giro'); if (!s || !A.inGioco) return;
  mostraArrivo();
  const T = tavoli(); s.hidden = T.length < 2; b.hidden = !diviso() || !!A.combattimento;
  s.replaceChildren(...T.map(t => { const n = t.pedine.filter(p => p.tipo === 'giocatore' && p.x != null).length; return el('option', '', { value: t.origine, textContent: `${nomeTavolo(t)}${n ? ` · ${n} ${n === 1 ? 'eroe' : 'eroi'}` : ''}${diviso() && t.origine === giroAttivo() ? ' · di turno' : ''}`, selected: t === A.sc }); }));
}
// un eroe è passato da solo: "Porta tutto il gruppo?" (il master decide: tutti, solo lui, o aspettare)
function portaTutti() { const n = portaGruppo(); avviso(n ? `Tutto il gruppo è in ${nomeTavolo(tavoli().find(t => t.pedine.some(p => p.tipo === 'giocatore')) || A.sc)}.` : 'Nessuno da portare.'); salva(); ridisegna(); }
const escH = t => String(t ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
function mostraArrivo() {
  let b = document.getElementById('arrivo');
  if (!arrivo || !A.inGioco || SCHERMO) { b?.remove(); return; }
  if (!b) { b = el('div', null, { id: 'arrivo', className: 'arrivo' }); document.body.append(b); }
  b.replaceChildren(el('span', `<b>${escH(arrivo.nome)}</b> è passato in <b>${escH(arrivo.verso)}</b>. Porti tutto il gruppo?`),
    bottone('Porta tutto il gruppo', false, portaTutti, 'Gli altri eroi della mappa di partenza arrivano accanto a lui'),
    bottone('Solo lui', false, () => { lasciaArrivo(); mostraArrivo(); mandaTavolo(); }, 'Gli altri restano dove sono: il gruppo si divide e si muove a giro'));
}
$('g-mappa').onchange = e => { if (guarda(e.target.value)) avviso('Guardi ' + nomeTavolo(A.sc) + ': lo Schermo mostra questa mappa.'); };
$('g-giro').onclick = () => passaGruppo();
$('g-diario').onclick = () => apriDiario();
$('g-grimorio').onclick = () => {
  if (stanza?.grimorio) { stanza.chiudi(); stanza = null; avviso('Uscito dalla stanza del Grimorio: torna la stanza dell’Atelier.'); apriStanza(); aggiornaBottoneGrimorio(); return; }
  const c = $('g-grimorio-cod').value; nelGrimorio(c); aggiornaBottoneGrimorio();
};
function aggiornaBottoneGrimorio() {
  const b = $('g-grimorio'), i = $('g-grimorio-cod'); if (!b) return;
  b.textContent = stanza?.grimorio ? 'Esci dal Grimorio' : 'Entra nel Grimorio'; i.hidden = !!stanza?.grimorio; mostraSegui();
  if (!i.value) i.value = localStorage.getItem('atelier.stanzaGrimorio') || '';
}
$('g-codice').onclick = () => { codiceSuSchermo = !codiceSuSchermo; mostraStanza(); avviso(codiceSuSchermo ? 'Il codice si vede sullo Schermo.' : 'Codice nascosto dallo Schermo.'); };
function entraGioco(t) {
  A.inGioco = true; localStorage.setItem(CHIAVE_IN_GIOCO, '1'); A.sc = t; inizioSessione();
  pila = []; rifai = []; aggiornaStoria(); stato.sel = null; stato.cad = null; stato.ruota = null; segna();
  $('titolo').textContent = t.nome; aggiornaBarraGioco(); mostraFermi(); scegliStrumento('seleziona', undefined, true); salva(); aggiornaPiani(); ridisegna();
}
N.entraGioco = t => { try { scriviTavolo(t); } catch (e) { avviso('Spazio di salvataggio pieno: esporta e cancella qualche scena.'); return; } entraGioco(t); };
// Salva partita: la mappa in gioco va nella partita in corso (o in una nuova); poi si salva da sola (js/partite.js)
$('g-partita').onclick = () => salvaPartita(null, null).catch(e => avviso('Salvataggio non riuscito: ' + e.message));
N.mostraPartita = () => { const b = $('g-partita'), p = partitaCorrente(); if (!b) return; b.textContent = p ? 'Partita: ' + p.nome : 'Salva partita'; b.title = p ? 'Si salva da sola mentre giochi: tocca per salvarla adesso' : 'Salva la mappa in gioco (nebbia, pedine, porte) come partita da riprendere'; };
N.mostraPartita();
function esciGioco() { A.inGioco = false; localStorage.removeItem(CHIAVE_IN_GIOCO); aggiornaBarraGioco(); }
function apriSchermo() {
  const w = window.open(location.pathname + '?schermo', 'atelier-schermo', 'popup=yes,width=1280,height=760');
  if (!w) avviso('Il browser ha bloccato la finestra: consenti i popup per questo sito.');
  setTimeout(mostraStanza, 2500); // lo Schermo appena aperto riceve il codice della stanza
}
const inquadra = q => { localStorage.setItem(CHIAVE_INQUADRA, JSON.stringify(q)); canale.invia('tavolo-inquadra', q); };
$('b-gioca').onclick = () => {
  const t = fissa(A.sc, leggiTavolo());
  try { scriviTavolo(t); } catch (e) { avviso('Spazio di salvataggio pieno: esporta e cancella qualche scena.'); return; }
  entraGioco(t); apriSchermo();
  avviso('Mappa fissata: terreno, muri e arredi sono bloccati. Muovi pedine, porte, luci e nebbia.');
};
$('g-schermo').onclick = apriSchermo;
// Il master ferma o libera i movimenti dei giocatori (una scena tesa, un'imboscata)
function mostraFermi() { const b = $('g-fermi'); if (!b) return; b.textContent = A.sc?.fermi ? 'Movimenti fermi' : 'Movimenti liberi'; b.classList.toggle('acceso', !!A.sc?.fermi); }
$('g-fermi').onclick = () => { N.modifica(() => { A.sc.fermi = !A.sc.fermi; }); mostraFermi(); avviso(A.sc.fermi ? 'Movimenti fermi: i giocatori non possono spostare le pedine.' : 'Movimenti liberi.'); };
$('g-inquadra').onclick = () => { inquadra(inquadraturaDi(vista, tela, CELLA)); avviso('Lo Schermo mostra questa zona.'); };
$('g-tutta').onclick = () => { inquadra({ tutta: true }); avviso('Lo Schermo mostra tutta la mappa.'); };
$('g-aggiorna').onclick = () => {
  let orig = null; try { orig = valida(JSON.parse(localStorage.getItem(CHIAVE)).scene[A.sc.origine]); } catch (e) { orig = archivio.scene[A.sc.origine]; }
  if (!orig) { avviso('La scena originale non c’è più nell’officina.'); return; }
  const t = fissa(orig, A.sc); A.sc = t; pila = []; rifai = []; aggiornaStoria(); stato.sel = null; segna(); salva(); ridisegna(); aggiornaPiani();
  avviso('Mappa aggiornata dall’officina: pedine, porte, luci e nebbia sono rimaste.');
};
$('g-officina').onclick = () => {
  const orig = archivio.scene[A.sc.origine] || Object.values(archivio.scene)[0] || creaScena();
  esciGioco(); cambiaScena(orig); avviso('Sei in officina. La partita resta salvata: il tasto dello Schermo la riprende.');
};
// Rientrare in una partita salvata senza rifissarla: tasto Schermo con il tavolo della stessa scena già pronto.
function tuttoSchermo() { if (document.fullscreenElement) document.exitFullscreen?.(); else document.documentElement.requestFullscreen?.().catch(() => {}); }

// ---------- Avvio ----------
$('titolo').textContent = A.sc.nome;
scegliStrumento('seleziona', undefined, true); // all'avvio la scheda è aperta
aggiornaStoria(); ridimensionaTela(); centra(); salva(); aggiornaPiani(); aggiornaBarraGioco();
// Ritratti e oggetti arrivano quando servono: appena un'immagine è pronta si ridisegna.
// (una trama del suolo arrivata dopo: il suolo si rifà tutto, non solo la zona che si sta dipingendo)
quandoArrivano(l => { immaginiArrivate(); if (l.includes('terreno')) N.cache.terreno = null; segna('tracciati', 'muri', ...l); ridisegna(); });
caricaRisorse().then(ok => { if (ok) { immaginiArrivate(); svuotaMotivi(); N.cache.terreno = null; segna(); ridisegna(); } return preparaCassetto(); });
if (!SCHERMO) avviaAggiornamenti();
// ---------- Schermo dei giocatori ----------
if (SCHERMO) {
  document.title = 'Schermo · Atelier delle Mappe';
  let inq = null; try { inq = JSON.parse(localStorage.getItem(CHIAVE_INQUADRA)); } catch (e) { inq = null; }
  const adatta = () => { if (inq && !inq.tutta) { applicaInquadratura(inq, vista, tela, CELLA); ridisegna(); } else centra(); };
  $('attesa').hidden = !A.attesa;
  canale.su('tavolo-scena', s => {
    let nuova; try { nuova = perSchermo(valida(s)); } catch (e) { return; }
    const primo = A.attesa || nuova.id !== A.sc.id;
    A.sc = nuova; A.attesa = false; $('attesa').hidden = true; $('titolo').textContent = A.sc.nome; segna();
    if (primo) adatta(); else ridisegna();
  });
  canale.su('tavolo-inquadra', q => { inq = q; adatta(); });
  canale.su('tavolo-stanza', s => { const e = $('schermo-codice'); e.hidden = !(s && s.codice && s.mostra); if (s && s.codice) e.innerHTML = `Entra dalla Pergamena<b>${s.codice}</b>`; });
  window.addEventListener('resize', () => requestAnimationFrame(adatta));
  tela.addEventListener('dblclick', tuttoSchermo);
  adatta();
  const aiuto = $('schermo-aiuto'); aiuto.hidden = false; setTimeout(() => aiuto.hidden = true, 6000);
}
window.__atelier = { get scena() { return A.sc; }, vista, opz, stato, scegliStrumento, rinfresca() { segna(); ridisegna(); } };
