// Atelier delle Mappe · editor della Scena.
import { TERRENI, OGGETTI, creaScena, valida, daGrimorio, ridimensiona, uid } from '../ponte/scena.js';
import { apriCanale } from '../ponte/canale.js';
import { CELLA, COLORI, disegna, disegnaTerreno, raggioOggetto, rng, caricaRisorse } from './render.js';

const $ = id => document.getElementById(id);
const CHIAVE = 'atelier.v1', CHIAVE_GRIMORIO = 'grimorio-master-v1';
const tela = $('tela'), ctx = tela.getContext('2d');
const canale = apriCanale('atelier');

// ---------- Archivio ----------
let archivio;
try { archivio = JSON.parse(localStorage.getItem(CHIAVE)); } catch (e) { archivio = null; }
if (!archivio || !archivio.scene) archivio = { corrente: null, scene: {} };
let sc = archivio.scene[archivio.corrente];
if (!sc) { sc = scenaEsempio(); archivio.scene[sc.id] = sc; archivio.corrente = sc.id; }

let timerSalva = null;
function salva() {
  clearTimeout(timerSalva);
  timerSalva = setTimeout(() => {
    sc.aggiornata = new Date().toISOString();
    archivio.scene[sc.id] = sc; archivio.corrente = sc.id;
    try { localStorage.setItem(CHIAVE, JSON.stringify(archivio)); canale.invia('scena-aggiornata', { id: sc.id }); }
    catch (e) { avviso('Spazio di salvataggio pieno: esporta e cancella qualche scena.'); }
  }, 300);
}

// ---------- Annulla / ripeti ----------
let pila = [], rifai = [];
const istantanea = () => JSON.stringify(sc);
function registra(prima) {
  if (prima === istantanea()) return;
  pila.push(prima); if (pila.length > 60) pila.shift(); rifai = [];
  salva(); aggiornaStoria();
}
function ripristina(json) { sc = JSON.parse(json); archivio.scene[sc.id] = sc; stato.sel = null; terrenoSporco = true; salva(); opzioni(); ridisegna(); }
$('b-annulla').onclick = () => { if (!pila.length) return; rifai.push(istantanea()); ripristina(pila.pop()); aggiornaStoria(); };
$('b-ripeti').onclick = () => { if (!rifai.length) return; pila.push(istantanea()); ripristina(rifai.pop()); aggiornaStoria(); };
function aggiornaStoria() { $('b-annulla').disabled = !pila.length; $('b-ripeti').disabled = !rifai.length; }
// Modifica fatta da un pulsante: un solo passo di annulla.
function modifica(f) { const prima = istantanea(); f(); registra(prima); opzioni(); ridisegna(); }

// ---------- Vista ----------
const vista = { ox: 0, oy: 0, z: 1, dpr: 1 };
const stato = { sel: null, cursore: null, piazza: null };
let cacheTerreno = null, terrenoSporco = true, daDisegnare = false;

function ridimensionaTela() {
  vista.dpr = Math.min(window.devicePixelRatio || 1, 2);
  tela.width = tela.clientWidth * vista.dpr; tela.height = tela.clientHeight * vista.dpr; ridisegna();
}
function centra() {
  const W = tela.clientWidth, H = tela.clientHeight, mw = sc.griglia.w * CELLA, mh = sc.griglia.h * CELLA;
  vista.z = Math.min(W / mw, H / mh) * .94; vista.ox = (W - mw * vista.z) / 2; vista.oy = (H - mh * vista.z) / 2; ridisegna();
}
function ridisegna() {
  if (daDisegnare) return; daDisegnare = true;
  requestAnimationFrame(() => {
    daDisegnare = false;
    if (terrenoSporco || !cacheTerreno) { cacheTerreno = disegnaTerreno(sc); terrenoSporco = false; }
    disegna(ctx, sc, vista, cacheTerreno, stato);
  });
}
window.addEventListener('resize', ridimensionaTela);

const mondo = (cx, cy) => { const r = tela.getBoundingClientRect(); return { x: (cx - r.left - vista.ox) / vista.z / CELLA, y: (cy - r.top - vista.oy) / vista.z / CELLA }; };
const dentro = (x, y) => x >= 0 && y >= 0 && x < sc.griglia.w && y < sc.griglia.h;

let timerAvviso;
function avviso(t) { const a = $('avviso'); a.textContent = t; a.hidden = false; clearTimeout(timerAvviso); timerAvviso = setTimeout(() => a.hidden = true, 2600); }

// ---------- Strumenti ----------
let strumento = 'mano';
const opz = { terreno: 2, pennello: 1, pareti: 'parete', oggetto: 'albero', modoOgg: 'singolo', variazioni: true, densita: 1 };

// Terreno
function dipingi(p) {
  const n = opz.pennello, x0 = Math.floor(p.x - (n - 1) / 2), y0 = Math.floor(p.y - (n - 1) / 2);
  let cambiato = false;
  for (let y = y0; y < y0 + n; y++) for (let x = x0; x < x0 + n; x++) if (dentro(x, y)) {
    const i = y * sc.griglia.w + x; if (sc.terreno[i] !== opz.terreno) { sc.terreno[i] = opz.terreno; cambiato = true; }
  }
  if (cambiato) terrenoSporco = true;
}
const lungo = (a, b, f) => { const d = Math.hypot(b.x - a.x, b.y - a.y), passi = Math.max(1, Math.ceil(d / .25)); for (let i = 1; i <= passi; i++) f({ x: a.x + (b.x - a.x) * i / passi, y: a.y + (b.y - a.y) * i / passi }); };

// Pareti
function bordoVicino(p) {
  const { w, h } = sc.griglia, cand = [];
  const hx = Math.floor(p.x), hy = Math.round(p.y); if (hx >= 0 && hx < w && hy >= 0 && hy <= h) cand.push({ x: hx, y: hy, lato: 'n', d: Math.abs(p.y - hy) });
  const vx = Math.round(p.x), vy = Math.floor(p.y); if (vy >= 0 && vy < h && vx >= 0 && vx <= w) cand.push({ x: vx, y: vy, lato: 'o', d: Math.abs(p.x - vx) });
  return cand.sort((a, b) => a.d - b.d)[0] || null;
}
const trovaBordo = b => sc.pareti.findIndex(p => p.x === b.x && p.y === b.y && p.lato === b.lato);
function impostaBordo(b, tipo) {
  const i = trovaBordo(b);
  if (!tipo) { if (i >= 0) sc.pareti.splice(i, 1); return; }
  if (i >= 0) { sc.pareti[i].tipo = tipo; if (tipo === 'parete') delete sc.pareti[i].aperta; }
  else sc.pareti.push(tipo === 'porta' ? { x: b.x, y: b.y, lato: b.lato, tipo, aperta: false } : { x: b.x, y: b.y, lato: b.lato, tipo });
}
function verticeVicino(p) { const v = { x: Math.round(p.x), y: Math.round(p.y) }; return Math.hypot(p.x - v.x, p.y - v.y) < .42 && v.x >= 0 && v.y >= 0 && v.x <= sc.griglia.w && v.y <= sc.griglia.h ? v : null; }
function tracciaParete(da, a) {
  const v = { ...da };
  while (v.x !== a.x || v.y !== a.y) {
    if (v.x !== a.x) { const nx = v.x + Math.sign(a.x - v.x); impostaBordo({ x: Math.min(v.x, nx), y: v.y, lato: 'n' }, 'parete'); v.x = nx; }
    else { const ny = v.y + Math.sign(a.y - v.y); impostaBordo({ x: v.x, y: Math.min(v.y, ny), lato: 'o' }, 'parete'); v.y = ny; }
  }
}
function portaVicina(p) {
  const b = bordoVicino(p); if (!b || b.d > .3) return null;
  const i = trovaBordo(b); return i >= 0 && sc.pareti[i].tipo === 'porta' ? sc.pareti[i] : null;
}

// Oggetti
const infoOgg = t => OGGETTI.find(o => o.tipo === t);
function nuovoOggetto(tipo, x, y) {
  const R = Math.random, v = opz.variazioni;
  return { id: uid(), tipo, x: +x.toFixed(3), y: +y.toFixed(3), rot: v ? Math.round(R() * 360) : 0, scala: v ? +(.8 + R() * .4).toFixed(2) : 1, var: Math.floor(R() * 1e6) };
}
function spargi(p, raggio, tipo, quanti) {
  const minimo = infoOgg(tipo).dim * .85 / opz.densita;
  let messi = 0;
  for (let t = 0; t < quanti * 6 && messi < quanti; t++) {
    const a = Math.random() * Math.PI * 2, d = Math.sqrt(Math.random()) * raggio, x = p.x + Math.cos(a) * d, y = p.y + Math.sin(a) * d;
    if (!dentro(Math.floor(x), Math.floor(y))) continue;
    if (sc.oggetti.some(o => Math.hypot(o.x - x, o.y - y) < (minimo + (infoOgg(o.tipo)?.dim || 1) * .85 / opz.densita) / 2)) continue;
    sc.oggetti.push(nuovoOggetto(tipo, x, y)); messi++;
  }
  return messi;
}
function oggettoSotto(p) {
  for (let i = sc.oggetti.length - 1; i >= 0; i--) { const o = sc.oggetti[i]; if (Math.hypot(o.x - p.x, o.y - p.y) * CELLA <= Math.max(raggioOggetto(o), CELLA * .3)) return o; }
  return null;
}
const pedinaSotto = p => [...sc.pedine].reverse().find(d => d.x != null && p.x >= d.x && p.y >= d.y && p.x < d.x + (d.taglia || 1) && p.y < d.y + (d.taglia || 1));

// ---------- Gesti ----------
const dita = new Map();
let gesto = null, pinza = null, ignora = false;

tela.addEventListener('pointerdown', e => {
  tela.setPointerCapture(e.pointerId);
  dita.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (dita.size === 2) {
    // Il secondo dito trasforma il gesto in zoom: si annulla quanto fatto dal primo.
    if (gesto) { if (gesto.avviato && gesto.prima !== istantanea()) { sc = JSON.parse(gesto.prima); archivio.scene[sc.id] = sc; terrenoSporco = true; stato.sel = null; } gesto = null; opzioni(); }
    avviaPinza(); return;
  }
  if (dita.size > 2 || ignora) return;
  const p = mondo(e.clientX, e.clientY);
  gesto = { id: e.pointerId, inizio: { x: e.clientX, y: e.clientY }, ultimoSchermo: { x: e.clientX, y: e.clientY }, ultimo: p, mosso: false, prima: istantanea(), avviato: false, tocco: e.pointerType === 'touch', ev: e };
  // Col dito si aspetta il primo movimento: se arriva un secondo dito è uno zoom, non un tratto.
  if (!gesto.tocco) { gesto.avviato = true; inizioStrumento(p, e); }
  ridisegna();
});
tela.addEventListener('pointermove', e => {
  if (dita.has(e.pointerId)) dita.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pinza && dita.size >= 2) { muoviPinza(); return; }
  const p = mondo(e.clientX, e.clientY);
  if (!gesto || gesto.id !== e.pointerId) { if (e.pointerType === 'mouse') { cursore(p); ridisegna(); } return; }
  if (Math.hypot(e.clientX - gesto.inizio.x, e.clientY - gesto.inizio.y) > 6) gesto.mosso = true;
  if (!gesto.avviato) { if (!gesto.mosso) return; gesto.avviato = true; inizioStrumento(mondo(gesto.inizio.x, gesto.inizio.y), gesto.ev); }
  muoviStrumento(p, e);
  gesto.ultimo = p; gesto.ultimoSchermo = { x: e.clientX, y: e.clientY };
  if (e.pointerType === 'mouse') cursore(p);
  ridisegna();
});
const su = e => {
  dita.delete(e.pointerId);
  if (pinza && dita.size < 2) { pinza = null; ignora = dita.size > 0; }
  if (!dita.size) ignora = false;
  if (gesto && gesto.id === e.pointerId) fineGesto(true);
};
tela.addEventListener('pointerup', su);
tela.addEventListener('pointercancel', su);
tela.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse' && !gesto) { stato.cursore = null; ridisegna(); } });
tela.addEventListener('wheel', e => { e.preventDefault(); zoomA(e.clientX, e.clientY, vista.z * Math.exp(-e.deltaY * .0015)); }, { passive: false });

function zoomA(cx, cy, z) {
  const r = tela.getBoundingClientRect(), x = cx - r.left, y = cy - r.top;
  z = Math.max(.15, Math.min(4, z));
  vista.ox = x - (x - vista.ox) / vista.z * z; vista.oy = y - (y - vista.oy) / vista.z * z; vista.z = z; ridisegna();
}
function avviaPinza() {
  const [a, b] = [...dita.values()];
  pinza = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, m: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, z: vista.z, ox: vista.ox, oy: vista.oy };
}
function muoviPinza() {
  const [a, b] = [...dita.values()], r = tela.getBoundingClientRect();
  const d = Math.hypot(a.x - b.x, a.y - b.y), m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  const z = Math.max(.15, Math.min(4, pinza.z * d / pinza.d));
  const wx = (pinza.m.x - r.left - pinza.ox) / pinza.z, wy = (pinza.m.y - r.top - pinza.oy) / pinza.z;
  vista.z = z; vista.ox = m.x - r.left - wx * z; vista.oy = m.y - r.top - wy * z; ridisegna();
}
function fineGesto(completo) {
  const g = gesto; gesto = null;
  if (!g.avviato) { gesto = g; inizioStrumento(g.ultimo, g.ev); gesto = null; }
  if (completo) fineStrumento(g);
  registra(g.prima); opzioni(); ridisegna();
}
function trascinaVista(e) { vista.ox += e.clientX - gesto.ultimoSchermo.x; vista.oy += e.clientY - gesto.ultimoSchermo.y; }

function cursore(p) {
  if (strumento === 'terreno') { const n = opz.pennello; stato.cursore = { cella: true, x: Math.floor(p.x - (n - 1) / 2), y: Math.floor(p.y - (n - 1) / 2), n }; }
  else if (strumento === 'oggetti' && opz.modoOgg !== 'singolo') stato.cursore = { cerchio: true, x: p.x, y: p.y, r: opz.pennello * .75 };
  else if (strumento === 'pareti' && opz.pareti === 'parete') { const v = verticeVicino(p); stato.cursore = v ? { vertice: true, ...v } : null; }
  else if (strumento === 'ostacoli') stato.cursore = { cella: true, x: Math.floor(p.x), y: Math.floor(p.y), n: 1 };
  else stato.cursore = null;
}

function inizioStrumento(p, e) {
  const g = gesto;
  if (e.button === 1 || e.button === 2) { g.pan = true; return; }
  switch (strumento) {
    case 'terreno': dipingi(p); break;
    case 'pareti':
      if (opz.pareti === 'parete') g.vertice = verticeVicino(p);
      break;
    case 'oggetti':
      if (opz.modoOgg === 'singolo') { if (dentro(Math.floor(p.x), Math.floor(p.y))) { g.nuovo = nuovoOggetto(opz.oggetto, p.x, p.y); sc.oggetti.push(g.nuovo); } }
      else if (opz.modoOgg === 'spargi') spargi(p, opz.pennello * .75, opz.oggetto, 2);
      else cancellaOggetti(p);
      break;
    case 'seleziona': {
      if (stato.piazza) { const x = Math.floor(p.x), y = Math.floor(p.y); if (dentro(x, y)) { stato.piazza.x = x; stato.piazza.y = y; stato.sel = { tipo: 'pedina', o: stato.piazza }; } stato.piazza = null; opzioni(); break; }
      const d = pedinaSotto(p), o = d ? null : oggettoSotto(p);
      stato.sel = d ? { tipo: 'pedina', o: d } : o ? { tipo: 'oggetto', o } : null;
      g.presa = stato.sel ? { dx: stato.sel.o.x - p.x, dy: stato.sel.o.y - p.y } : null;
      opzioni(); break; }
    case 'ostacoli': {
      const k = `${Math.floor(p.x)},${Math.floor(p.y)}`; g.aggiungi = !sc.ostacoli.includes(k); blocco(p, g.aggiungi); break; }
  }
}
function muoviStrumento(p, e) {
  const g = gesto;
  if (g.pan) { trascinaVista(e); return; }
  switch (strumento) {
    case 'mano': trascinaVista(e); break;
    case 'terreno': lungo(g.ultimo, p, dipingi); break;
    case 'pareti':
      if (opz.pareti === 'parete') { const v = verticeVicino(p); if (v) { if (g.vertice && (v.x !== g.vertice.x || v.y !== g.vertice.y)) tracciaParete(g.vertice, v); g.vertice = v; } }
      else lungo(g.ultimo, p, q => { const b = bordoVicino(q); if (b && b.d < .3) impostaBordo(b, opz.pareti === 'cancella' ? null : 'porta'); });
      break;
    case 'oggetti':
      if (opz.modoOgg === 'singolo' && g.nuovo) { g.nuovo.x = +p.x.toFixed(3); g.nuovo.y = +p.y.toFixed(3); }
      else if (opz.modoOgg === 'spargi') spargi(p, opz.pennello * .75, opz.oggetto, 1);
      else lungo(g.ultimo, p, cancellaOggetti);
      break;
    case 'seleziona':
      if (!g.presa) { trascinaVista(e); break; }
      if (stato.sel.tipo === 'oggetto') { stato.sel.o.x = +(p.x + g.presa.dx).toFixed(3); stato.sel.o.y = +(p.y + g.presa.dy).toFixed(3); }
      else { const t = stato.sel.o.taglia || 1, x = Math.round(p.x + g.presa.dx), y = Math.round(p.y + g.presa.dy); if (dentro(x, y) && dentro(x + t - 1, y + t - 1)) { stato.sel.o.x = x; stato.sel.o.y = y; } }
      break;
    case 'ostacoli': lungo(g.ultimo, p, q => blocco(q, g.aggiungi)); break;
  }
}
function fineStrumento(g) {
  if (g.mosso || g.pan) return;
  const p = g.ultimo;
  if (strumento === 'mano' || strumento === 'seleziona' && !stato.sel) {
    const porta = portaVicina(p); if (porta) porta.aperta = !porta.aperta;
  }
  if (strumento === 'pareti') {
    const b = bordoVicino(p); if (!b || b.d > .3) return;
    const i = trovaBordo(b), attuale = i >= 0 ? sc.pareti[i].tipo : null;
    if (opz.pareti === 'cancella') impostaBordo(b, null);
    else if (opz.pareti === 'porta') impostaBordo(b, 'porta');
    else impostaBordo(b, attuale === 'parete' ? null : 'parete');
  }
}
function cancellaOggetti(p) { const r = opz.pennello * .75; sc.oggetti = sc.oggetti.filter(o => Math.hypot(o.x - p.x, o.y - p.y) > r); }
function blocco(p, aggiungi) {
  const x = Math.floor(p.x), y = Math.floor(p.y); if (!dentro(x, y)) return;
  const k = `${x},${y}`, i = sc.ostacoli.indexOf(k);
  if (aggiungi && i < 0) sc.ostacoli.push(k); if (!aggiungi && i >= 0) sc.ostacoli.splice(i, 1);
}

// ---------- Pannello opzioni ----------
const el = (tag, testo, attr = {}) => { const n = document.createElement(tag); if (testo != null) n.innerHTML = testo; Object.assign(n, attr); return n; };
const bottone = (testo, on, f) => { const b = el('button', testo); if (on) b.classList.add('on'); b.onclick = f; return b; };
const sep = () => el('span', null, { className: 'sep' });
const etichetta = t => el('span', t, { className: 'etichetta' });
const camp = k => `<i class="camp" style="background:${k ? COLORI[k].base : '#15121b'}"></i>`;

function opzioni() {
  const o = $('opzioni'); o.replaceChildren();
  const add = (...n) => o.append(...n), scegli = (k, v) => () => { opz[k] = v; opzioni(); };
  switch (strumento) {
    case 'mano': add(etichetta('Trascina per spostarti, due dita per lo zoom. Tocca una porta per aprirla.'), bottone('Centra', false, centra)); break;
    case 'terreno':
      TERRENI.forEach(t => add(bottone(camp(t.id) + (t.id ? t.nome : 'Gomma'), opz.terreno === t.id, scegli('terreno', t.id))));
      add(sep(), etichetta('Pennello'));
      [1, 2, 3].forEach(n => add(bottone(n + '×' + n, opz.pennello === n, scegli('pennello', n))));
      add(sep(), bottone('Riempi tutto', false, () => modifica(() => { sc.terreno.fill(opz.terreno); terrenoSporco = true; })));
      break;
    case 'pareti':
      add(bottone('Parete', opz.pareti === 'parete', scegli('pareti', 'parete')), bottone('Porta', opz.pareti === 'porta', scegli('pareti', 'porta')), bottone('Cancella', opz.pareti === 'cancella', scegli('pareti', 'cancella')));
      add(etichetta(opz.pareti === 'parete' ? 'Trascina da un incrocio della griglia all’altro.' : 'Tocca o trascina sui bordi delle caselle.'));
      break;
    case 'oggetti':
      OGGETTI.forEach(t => add(bottone(t.nome, opz.oggetto === t.tipo, scegli('oggetto', t.tipo))));
      add(sep(), bottone('Singolo', opz.modoOgg === 'singolo', scegli('modoOgg', 'singolo')), bottone('Spargi', opz.modoOgg === 'spargi', scegli('modoOgg', 'spargi')), bottone('Cancella', opz.modoOgg === 'cancella', scegli('modoOgg', 'cancella')));
      add(sep(), bottone('Variazioni', opz.variazioni, () => { opz.variazioni = !opz.variazioni; opzioni(); }));
      if (opz.modoOgg !== 'singolo') { add(sep(), etichetta('Area')); [1, 2, 3].forEach(n => add(bottone(['Piccola', 'Media', 'Grande'][n - 1], opz.pennello === n, scegli('pennello', n)))); }
      if (opz.modoOgg === 'spargi') { add(sep(), etichetta('Densità')); [[.6, 'Rada'], [1, 'Normale'], [1.6, 'Fitta']].forEach(([v, n]) => add(bottone(n, opz.densita === v, scegli('densita', v)))); }
      break;
    case 'seleziona': {
      const s = stato.sel;
      if (!s) {
        const fuori = sc.pedine.filter(d => d.x == null);
        if (stato.piazza) { add(etichetta(`Tocca la casella dove mettere ${stato.piazza.nome}.`), bottone('Annulla', false, () => { stato.piazza = null; opzioni(); })); break; }
        add(etichetta(fuori.length ? 'Tocca un oggetto o una pedina per selezionarlo. Fuori mappa:' : 'Tocca un oggetto o una pedina per selezionarlo, poi trascinalo.'));
        fuori.forEach(d => add(bottone(d.nome, false, () => { stato.piazza = d; opzioni(); })));
        break;
      }
      if (s.tipo === 'pedina') { add(etichetta(s.o.nome)); [[1, 'Media'], [2, 'Grande'], [3, 'Enorme'], [4, 'Mastodontica']].forEach(([t, n]) => add(bottone(n, (s.o.taglia || 1) === t, () => modifica(() => { s.o.taglia = t; })))); add(bottone('Alleato/nemico', false, () => modifica(() => { s.o.tipo = s.o.tipo === 'giocatore' ? 'creatura' : 'giocatore'; })), bottone('Togli dalla mappa', false, () => modifica(() => { s.o.x = null; s.o.y = null; stato.sel = null; }))); break; }
      const ob = s.o;
      add(etichetta(infoOgg(ob.tipo)?.nome || ob.tipo),
        bottone('Ruota', false, () => modifica(() => { ob.rot = ((ob.rot || 0) + 45) % 360; })),
        bottone('Più grande', false, () => modifica(() => { ob.scala = +Math.min(3, (ob.scala || 1) * 1.15).toFixed(2); })),
        bottone('Più piccolo', false, () => modifica(() => { ob.scala = +Math.max(.3, (ob.scala || 1) / 1.15).toFixed(2); })),
        bottone('Duplica', false, () => modifica(() => { const c = { ...nuovoOggetto(ob.tipo, ob.x + .6, ob.y + .4), ...(opz.variazioni ? {} : { rot: ob.rot, scala: ob.scala }) }; sc.oggetti.push(c); stato.sel = { tipo: 'oggetto', o: c }; })),
        bottone('Copia sparsa ×5', false, () => modifica(() => { const n = spargi(ob, 2.2, ob.tipo, 5); avviso(n ? `Aggiunte ${n} copie intorno.` : 'Non c’è spazio libero intorno.'); })),
        bottone('Elimina', false, () => modifica(() => { sc.oggetti = sc.oggetti.filter(x => x !== ob); stato.sel = null; })));
      break; }
    case 'ostacoli': add(etichetta('Tocca o trascina per bloccare caselle intere, come nel Grimorio.')); break;
  }
}
document.querySelectorAll('#strumenti button').forEach(b => b.onclick = () => {
  strumento = b.dataset.s; stato.sel = null; stato.cursore = null; stato.piazza = null;
  document.querySelectorAll('#strumenti button').forEach(x => x.classList.toggle('on', x === b));
  opzioni(); ridisegna();
});

// ---------- Menu ----------
const menu = $('menu');
let daConfermare = null;
function nota(t) { $('m-nota').textContent = t || ''; }
function apriMenu() { nota(''); daConfermare = null; riempiMenu(); menu.showModal(); }
function riempiMenu() {
  const l = $('elenco-scene'); l.replaceChildren();
  Object.values(archivio.scene).sort((a, b) => (b.aggiornata || '').localeCompare(a.aggiornata || '')).forEach(s => {
    const r = el('div', null, { className: 'scena' + (s.id === sc.id ? ' corrente' : '') });
    r.append(el('b', '', { textContent: `${s.nome} · ${s.griglia.w}×${s.griglia.h}` }));
    if (s.id !== sc.id) r.append(bottone('Apri', false, () => { cambiaScena(s); menu.close(); }));
    r.append(bottone(daConfermare === s.id ? 'Conferma' : 'Elimina', false, () => {
      if (daConfermare !== s.id) { daConfermare = s.id; riempiMenu(); return; }
      delete archivio.scene[s.id]; daConfermare = null;
      if (s.id === sc.id) { const altra = Object.values(archivio.scene)[0] || creaScena(); cambiaScena(altra); }
      else salva();
      riempiMenu();
    }));
    l.append(r);
  });
  $('m-nome').value = sc.nome; $('m-w').value = sc.griglia.w; $('m-h').value = sc.griglia.h;
}
function cambiaScena(s) {
  archivio.scene[s.id] = s; sc = s; archivio.corrente = s.id;
  pila = []; rifai = []; aggiornaStoria(); stato.sel = null; terrenoSporco = true;
  $('titolo').textContent = sc.nome; salva(); opzioni(); centra();
}
$('b-menu').onclick = apriMenu;
$('m-nuova').onclick = () => { cambiaScena(creaScena(20, 15)); riempiMenu(); nota('Scena nuova creata.'); };
$('m-esempio').onclick = () => { cambiaScena(scenaEsempio()); riempiMenu(); nota('Scena di esempio creata.'); };
$('m-nome').onchange = () => { sc.nome = $('m-nome').value.trim() || 'Senza nome'; $('titolo').textContent = sc.nome; salva(); riempiMenu(); };
$('m-dim').onclick = () => {
  const w = Math.max(4, Math.min(120, $('m-w').value | 0)), h = Math.max(4, Math.min(120, $('m-h').value | 0));
  modifica(() => { ridimensiona(sc, w, h); terrenoSporco = true; }); centra(); riempiMenu(); nota(`Griglia ${w}×${h}.`);
};
$('m-grimorio').onclick = () => {
  let S; try { S = JSON.parse(localStorage.getItem(CHIAVE_GRIMORIO)); } catch (e) { S = null; }
  if (!S) { nota('Il Grimorio sta su un altro indirizzo e non posso leggerlo da qui. Nel Grimorio usa Esporta, poi qui “Importa file” con quel backup.'); return; }
  try { cambiaScena(daGrimorio(S)); riempiMenu(); nota('Mappa e creature importate dal Grimorio.'); } catch (e) { nota(e.message); }
};
$('m-esporta').onclick = () => {
  const a = el('a', null, { href: URL.createObjectURL(new Blob([JSON.stringify(sc)], { type: 'application/json' })), download: `scena-${sc.nome.replace(/[^\w\-àèéìòù ]+/gi, '').replace(/\s+/g, '-').toLowerCase() || 'mappa'}.json` });
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); nota('File esportato.');
};
$('m-importa').onclick = () => $('m-file').click();
$('m-file').onchange = async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  try {
    const o = JSON.parse(await f.text());
    const s = o.formato === 'scena' ? valida(o) : daGrimorio(o);
    if (archivio.scene[s.id]) s.id = uid();
    cambiaScena(s); riempiMenu(); nota(o.formato === 'scena' ? 'Scena importata.' : 'Mappa importata dal backup del Grimorio.');
  } catch (err) { nota('Impossibile importare: ' + err.message); }
};

// ---------- Scena di esempio ----------
function scenaEsempio() {
  const w = 24, h = 16, s = creaScena(w, h, 'Il guado del mulino'), R = rng(7);
  const set = (x, y, t) => { if (x >= 0 && y >= 0 && x < w && y < h) s.terreno[y * w + x] = t; };
  s.terreno.fill(2);
  for (let x = 0; x < w; x++) { const c = Math.round(9 + Math.sin(x / 3.5) * 2.2); set(x, c, 1); set(x, c + 1, 1); if (R() < .45) set(x, c - 1, 3); if (R() < .45) set(x, c + 2, 3); }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (x + y * 1.4 < 7 + R() * 1.5) set(x, y, 5);
  for (let y = 7; y <= 12; y++) { set(6, y, 4); set(7, y, 4); }
  for (let y = 1; y <= 5; y++) for (let x = 14; x <= 21; x++) set(x, y, 4);
  for (let x = 14; x <= 21; x++) { s.pareti.push({ x, y: 1, lato: 'n', tipo: 'parete' }); s.pareti.push(x === 17 ? { x, y: 6, lato: 'n', tipo: 'porta', aperta: false } : { x, y: 6, lato: 'n', tipo: 'parete' }); }
  for (let y = 1; y <= 5; y++) { s.pareti.push({ x: 14, y, lato: 'o', tipo: 'parete' }); s.pareti.push({ x: 22, y, lato: 'o', tipo: 'parete' }); }
  const og = (tipo, x, y, rot = 0, scala = 1) => s.oggetti.push({ id: uid(), tipo, x, y, rot, scala, var: Math.floor(R() * 1e6) });
  for (let y = 1; y <= 5; y++) for (let x = 18; x <= 21; x++) set(x, y, 7);
  s.pareti.push({ x: 18, y: 1, lato: 'o', tipo: 'parete' }, { x: 18, y: 2, lato: 'o', tipo: 'parete' }, { x: 18, y: 3, lato: 'o', tipo: 'porta', aperta: true }, { x: 18, y: 4, lato: 'o', tipo: 'parete' }, { x: 18, y: 5, lato: 'o', tipo: 'parete' });
  og('tappeto', 20, 3.5, 90, 1); og('letto', 21.2, 2, 0, 1); og('lanterna', 18.5, 1.5); og('lanterna', 14.6, 4.6); og('braciere', 11, 4, 0, 1);
  og('panca', 16, 2.2, 0); og('panca', 16, 3.8, 0);
  og('tavolo', 16, 3, 0); og('barile', 14.6, 1.6); og('barile', 15.3, 1.5); og('cassa', 21.3, 4.6, 40, .9);
  let piantati = 0;
  for (let t = 0; t < 600 && piantati < 26; t++) {
    const x = 1 + R() * (w - 2), y = 1 + R() * (h - 2), ter = s.terreno[Math.floor(y) * w + Math.floor(x)];
    if (ter !== 2 || (x > 13 && x < 23 && y < 7.5) || (x > 5 && x < 9)) continue;
    if (s.oggetti.some(o => Math.hypot(o.x - x, o.y - y) < 1.5)) continue;
    og(R() < .7 ? 'albero' : 'cespuglio', +x.toFixed(2), +y.toFixed(2), Math.round(R() * 360), +(.8 + R() * .4).toFixed(2)); piantati++;
  }
  og('masso', 10.4, 13.2, 20, 1.1); og('macerie', 12.5, 6.6, 0);
  s.pedine = [
    { id: uid(), nome: 'Aria Vento', tipo: 'giocatore', x: 4, y: 13 }, { id: uid(), nome: 'Brom', tipo: 'giocatore', x: 5, y: 14 },
    { id: uid(), nome: 'Goblin', tipo: 'creatura', x: 15, y: 5 }, { id: uid(), nome: 'Ogre', tipo: 'creatura', x: 9, y: 2, taglia: 2 },
  ];
  return s;
}

// ---------- Avvio ----------
$('titolo').textContent = sc.nome;
document.querySelector('#strumenti [data-s="mano"]').classList.add('on');
aggiornaStoria(); opzioni(); ridimensionaTela(); centra(); salva();
caricaRisorse().then(ok => { if (ok) { terrenoSporco = true; ridisegna(); } });
tela.addEventListener('contextmenu', e => e.preventDefault());
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
window.__atelier = { get scena() { return sc; }, vista, opz, scegliStrumento: s => document.querySelector(`#strumenti [data-s="${s}"]`).click() };
