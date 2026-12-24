// Atelier · strumenti dell'officina. Ogni strumento riceve il punto in caselle e il gesto in corso.
import { TERRENI, OGGETTI, MATERIALI, APERTURE, TRACCIATI, FAMIGLIE_TERRENI, FAMIGLIE_MATERIALI, uid } from '../ponte/scena.js';
import { A, N, segna, dentro, passoAggancio, lungo, arrot, bottone, sep, etichetta, sceltaColore, el } from './app.js';
import { CELLA, immagini, miniaturaTerreno, raggioOggetto, maniglie, manigliaPedina, colorePedina, stratoDi, posMini, allineaSeguaci, CATEGORIE, SCHIERAMENTI, categoriaDi, cambiaCategoria, filtroPedine, cambiaFiltroPedine, pedinaFiltrata } from './render.js';
import { SENTIERI } from './cassetto.js';
import { scalaSalvata, salvaScala, tagliaSalvata, salvaTaglia, agganciaPedina, pedinaDentro } from './misure.js';
import { schedaDi, testoScheda } from './schede-creature.js';
import { AMBIENTI_STANZA, generaStanza, togliStanza } from './stanze.js';
import { tracciaPittura, disegnaTracciato, tipiDi, tipiDisponibili, DIPINTI, PREDEFINITO } from './strati.js';
import { FORME, LATI, genera as generaForma, misura as misuraForma, daFondere, fondi } from './forme.js';
import { bottoniPassaggio, toccoPuntoPassaggio } from './campagne.js';
import { dist, suSegmento, segmenti, muroVicino, verticeVicino, posaApertura, riposiziona, centriAperture, aggancia, semplifica } from './geometria.js';

const sc = () => A.sc, opz = A.opz, stato = A.stato;
const infoOgg = t => OGGETTI.find(o => o.tipo === t);
const infoAp = t => APERTURE.find(a => a.tipo === t) || APERTURE[0];
const camp = id => { const t = TERRENI.find(x => x.id === id); return `<i class="camp" style="background:${id ? `#3a342e url(${miniaturaTerreno(t.chiave)}) center/300%` : '#15121b'}"></i>`; };
const campTrama = k => `<i class="camp" style="background:#3a342e url(${miniaturaTerreno(k)}) center/300%"></i>`;
const TAVOLOZZA_MURI = ['#8d857b', '#5a534c', '#cdbf9f', '#9a5a3c', '#7a5230', '#4a5a6a', '#6b7a4a', '#2e2a28'];
// Terreni, rivestimenti e materiali si scelgono nel cassetto (campioni dipinti): qui resta il nome della scelta.
const nomeTrama = k => SENTIERI.find(s => s[0] === k)?.[1] || TERRENI.find(t => t.chiave === k)?.nome || k;
const campMat = id => { const m = MATERIALI.find(x => x.id === id), f = `img/materiali/${id}.webp`; return `<i class="camp" style="background:${m?.colore || '#888'} url(${f}) center/220%"></i>`; };
const scelta = (camp, nome) => el('span', `${camp}<b>${nome}</b>`, { className: 'scelta-attuale', title: 'Scegli nel cassetto' });
const TAVOLOZZA_PITTURA = ['#4f7a2e', '#2f5022', '#8aa84a', '#6b4a2b', '#4a3420', '#b89a6a', '#6e6a64', '#1e1a18', '#7a1a14', '#e8e2d0'];

// ---------- Aperture: trovarle e aprirle ----------
function aperturaVicina(p) {
  let best = null;
  for (const ap of sc().aperture) {
    const m = sc().muri.find(x => x.id === ap.muro); if (!m) continue;
    const pos = posaApertura(m, ap); if (!pos) continue;
    const dx = p.x - pos.x, dy = p.y - pos.y, lungo_ = Math.abs(dx * pos.u.x + dy * pos.u.y), trasv = Math.abs(dx * pos.n.x + dy * pos.n.y);
    if (lungo_ <= (ap.larghezza || 1) / 2 && trasv < .45 && (!best || trasv < best.d)) best = { ap, m, pos, d: trasv };
  }
  return best;
}

// ---------- Tocco sul vuoto (con Seleziona) ----------
// Un tocco senza trascinare: scale e botole portano a un altro piano, porte e cancelli si aprono o chiudono.
function toccoLibero(g) {
  if (passaggioSotto(g.ultimo)) return;
  const v = aperturaVicina(g.ultimo);
  if (v && (infoAp(v.ap.tipo).apribile)) { v.ap.aperta = !v.ap.aperta; segna('muri'); }
}

// ---------- Suolo ----------
function dipingi(p) {
  // Grotta: scava (pavimento del tipo scelto) o riempie di roccia, con un pennello tondo
  if (opz.modoSuolo === 'grotta') return scavaGrotta(p);
  const n = opz.pennello, x0 = Math.floor(p.x - (n - 1) / 2), y0 = Math.floor(p.y - (n - 1) / 2), w = sc().griglia.w;
  for (let y = y0; y < y0 + n; y++) for (let x = x0; x < x0 + n; x++) if (dentro(x, y) && sc().terreno[y * w + x] !== opz.terreno) { sc().terreno[y * w + x] = opz.terreno; segna('terreno'); }
}
function blocco(p, aggiungi) {
  const x = Math.floor(p.x), y = Math.floor(p.y); if (!dentro(x, y)) return;
  const k = `${x},${y}`, i = sc().ostacoli.indexOf(k);
  if (aggiungi && i < 0) sc().ostacoli.push(k); if (!aggiungi && i >= 0) sc().ostacoli.splice(i, 1);
}
function scavaGrotta(p) {
  const T = tipoGrotta(opz.tipoGrotta), id = opz.scavo === 'riempi' ? T.roc : T.pav, r = opz.pennello * .5 + .15, w = sc().griglia.w;
  if (sc().grotta !== T.id) sc().grotta = T.id; // la parete dipinta segue il tipo scelto
  for (let y = Math.floor(p.y - r); y <= p.y + r; y++) for (let x = Math.floor(p.x - r); x <= p.x + r; x++)
    if (dentro(x, y) && Math.hypot(x + .5 - p.x, y + .5 - p.y) <= r + .2) { const i = y * w + x, cur = sc().terreno[i];
      // scavando, le chiazze del secondo pavimento restano
      if (opz.scavo !== 'riempi' && cur === T.chiazze) continue;
      if (cur !== id) { sc().terreno[i] = id; segna('terreno'); } }
}
function opzioniGrotta(add, scegli) {
  const T = tipoGrotta(opz.tipoGrotta);
  add(etichetta('Tipo'));
  TIPI_GROTTA.forEach(t => add(bottone((TERRENI.some(x => x.id === t.pav) ? camp(t.pav) : '') + t.nome, T.id === t.id, scegli('tipoGrotta', t.id))));
  // parete dipinta scelta a parte: vale per tutta la mappa e resta anche se si cambia tipo o si rigenera
  const par = sc().pareteGrotta || '', cambiaParete = id => () => N.modifica(() => { if (id) sc().pareteGrotta = id; else delete sc().pareteGrotta; N.cache.rocciaDi = null; N.opzioni(); });
  const campPar = id => { const f = immagini.pareti?.[id]?.src; return f ? `<i class="camp" style="background:#3a342e url(${f}) center/auto 100%"></i>` : ''; };
  add(sep(), etichetta('Parete'), bottone('Come il tipo', !par, cambiaParete(''), 'La parete segue il tipo di grotta'));
  PARETI_GROTTA.forEach(([id, nome]) => add(bottone(campPar(id) + nome, par === id, cambiaParete(id), 'Usa questa parete dipinta su tutta la mappa, qualunque sia il pavimento')));
  add(sep(), bottone('Scava', opz.scavo !== 'riempi', scegli('scavo', 'scava'), 'Trascina sulla roccia per scavare la grotta'), bottone('Riempi di roccia', opz.scavo === 'riempi', scegli('scavo', 'riempi'), 'Trascina per richiudere con la roccia'));
  add(sep(), etichetta('Pennello')); [[1, 'Stretto'], [2, 'Medio'], [3, 'Largo']].forEach(([n, nome]) => add(bottone(nome, opz.pennello === n, scegli('pennello', n))));
  add(sep(), etichetta('Genera grotta'));
  [[.38, 'Piccola'], [.5, 'Media'], [.6, 'Grande']].forEach(([v, n]) => add(bottone(n, (opz.misuraGrotta || .5) === v, scegli('misuraGrotta', v))));
  add(sep(), etichetta('Cunicoli')); [[0, 'Pochi'], [1, 'Normali'], [2, 'Tanti']].forEach(([v, n]) => add(bottone(n, (opz.cunicoli ?? 1) === v, scegli('cunicoli', v))));
  add(sep(), bottone('Con ingresso', opz.ingressoGrotta !== false, () => { opz.ingressoGrotta = opz.ingressoGrotta === false; N.opzioni(); }, 'Un cunicolo fino al bordo della mappa, con la luce del giorno che entra'));
  add(sep(), bottone(sc().oggetti.some(o => o.grotta) ? 'Un’altra' : 'Genera', true, () => N.modifica(() => {
    const r = generaGrotta(sc(), { tipo: T.id, misura: opz.misuraGrotta || .5, cunicoli: opz.cunicoli ?? 1, ingresso: opz.ingressoGrotta !== false });
    segna(); N.avviso(`Grotta di ${r.scavate} caselle${r.ingresso ? ', con ingresso' : ''}. Ritocca con Scava e Riempi.`);
  }), 'Scava una grotta nuova in tutta la mappa (si può annullare)'));
}
function sostituisciTerreno(p) {
  const x = Math.floor(p.x), y = Math.floor(p.y); if (!dentro(x, y) || !opz.terreno) return;
  const t = sc().terreno, w = sc().griglia.w, vecchio = t[y * w + x]; if (vecchio === opz.terreno) return;
  let n = 0; N.modifica(() => { for (let i = 0; i < t.length; i++) if (t[i] === vecchio) { t[i] = opz.terreno; n++; } segna('terreno'); });
  N.avviso(`Cambiate ${n} caselle.`);
}
const suolo = {
  nome: 'Suolo', livello: 'suolo',
  // mentre si dipinge la roccia dai bordi naturali non si rifà a ogni passo (è pesante): si rifà quando si alza il dito
  fine() { if (stato.pennello) { stato.pennello = false; N.cache.rocciaDi = null; N.ridisegna(); } },
  inizio(p, g) {
    if (opz.modoSuolo === 'sostituisci') { sostituisciTerreno(p); g.pan = true; return; }
    stato.pennello = true; if (opz.modoSuolo === 'blocca') { g.aggiungi = !sc().ostacoli.includes(`${Math.floor(p.x)},${Math.floor(p.y)}`); blocco(p, g.aggiungi); } else dipingi(p); },
  muovi(p, g) { opz.modoSuolo === 'blocca' ? lungo(g.ultimo, p, q => blocco(q, g.aggiungi)) : lungo(g.ultimo, p, dipingi); },
  cursore(p) { const n = opz.modoSuolo === 'blocca' ? 1 : opz.pennello; stato.cursore = { cella: true, x: Math.floor(p.x - (n - 1) / 2), y: Math.floor(p.y - (n - 1) / 2), n }; },
  opzioni(add, scegli) {
    add(bottone('Terreno', opz.modoSuolo === 'dipingi', scegli('modoSuolo', 'dipingi')), bottone('Grotta', opz.modoSuolo === 'grotta', scegli('modoSuolo', 'grotta'), 'Scava grotte nella roccia o generane una'), bottone('Sostituisci', opz.modoSuolo === 'sostituisci', scegli('modoSuolo', 'sostituisci'), 'Palette: cambia un terreno in tutta la mappa'), bottone('Blocca caselle', opz.modoSuolo === 'blocca', scegli('modoSuolo', 'blocca')), sep());
    if (opz.modoSuolo === 'sostituisci') { add(scelta(camp(opz.terreno), opz.terreno ? TERRENI.find(t => t.id === opz.terreno)?.nome : 'Scegli nel cassetto'), sep(), etichetta('Scegli il terreno nuovo nel cassetto, poi tocca sulla mappa quello da cambiare: cambia ovunque ci sia.')); return; }
    if (opz.modoSuolo === 'blocca') { add(etichetta('Tocca o trascina per bloccare caselle intere, come nel Grimorio.')); return; }
    if (opz.modoSuolo === 'grotta') return opzioniGrotta(add, scegli);
    add(scelta(camp(opz.terreno), opz.terreno ? TERRENI.find(t => t.id === opz.terreno)?.nome : 'Gomma'), bottone('Gomma', opz.terreno === 0, () => { opz.terreno = opz.terreno === 0 ? (opz.terrenoPrima || 2) : (opz.terrenoPrima = opz.terreno, 0); N.opzioni(); }, 'Toglie il terreno dalle caselle'));
    // ai piani alti il cassetto mostra solo i pavimenti; il vuoto lascia vedere il piano sotto
    if ((sc().luogo?.piano || 0) > 0) add(sep(), bottone('Tutti i terreni', !!opz.tuttiTerreni, () => { opz.tuttiTerreni = !opz.tuttiTerreni; N.opzioni(); N.aggiornaCassetto?.(); }, 'Ai piani alti il cassetto mostra solo pavimenti: tocca per vederli tutti (giardino pensile, tetto con l’erba)'));
    add(sep(), etichetta('Pennello'));
    [1, 2, 3].forEach(n => add(bottone(n + '×' + n, opz.pennello === n, scegli('pennello', n))));
    add(sep(), bottone('Riempi tutto', false, () => N.modifica(() => { sc().terreno.fill(opz.terreno); segna('terreno'); })));
  },
};

// ---------- Pittura (aerografo) ----------
const pittura = {
  nome: 'Pittura', livello: 'pittura',
  inizio(p, g) {
    g.tratto = { colore: opz.colore, opacita: opz.opacita, raggio: opz.raggio, morbidezza: opz.morbidezza, gomma: opz.gomma, punti: [[arrot(p.x), arrot(p.y)]] };
    if (!opz.gomma && opz.modoPittura === 'trama') g.tratto.trama = opz.trama;
    sc().pittura.push(g.tratto);
    const c = N.cache.pittura; if (c) tracciaPittura(c.getContext('2d'), g.tratto);
  },
  muovi(p, g) {
    const t = g.tratto, u = t.punti[t.punti.length - 1];
    if (Math.hypot(p.x - u[0], p.y - u[1]) < t.raggio * .15) return;
    t.punti.push([arrot(p.x), arrot(p.y)]);
    const c = N.cache.pittura; if (c) tracciaPittura(c.getContext('2d'), { ...t, punti: t.punti.slice(-2) });
  },
  cursore(p) { stato.cursore = { cerchio: true, x: p.x, y: p.y, r: opz.raggio }; },
  opzioni(add, scegli) {
    const modo = m => () => { opz.gomma = m === 'gomma'; if (m !== 'gomma') { opz.modoPittura = m; opz.opacita = m === 'trama' ? 1 : .35; } N.opzioni(); };
    add(bottone('Rivestimento', !opz.gomma && opz.modoPittura === 'trama', modo('trama')), bottone('Velatura di colore', !opz.gomma && opz.modoPittura !== 'trama', modo('colore')), bottone('Gomma', opz.gomma, modo('gomma')), sep());
    if (!opz.gomma && opz.modoPittura === 'trama') {
      add(scelta(campTrama(opz.trama), nomeTrama(opz.trama)), sep());
    }
    else if (!opz.gomma) add(sceltaColore(opz.colore, TAVOLOZZA_PITTURA, c => { opz.colore = c; N.opzioni(); }), sep());
    // diametro libero: − e + a passi del 20% (da 0,2 a 16 caselle), più le misure pronte
    const dia = +(opz.raggio * 2).toFixed(2), cambia = k => () => { opz.raggio = +Math.min(8, Math.max(.1, opz.raggio * k)).toFixed(2); N.opzioni(); };
    const riga = el('span', null); riga.style.cssText = 'display:inline-flex;align-items:center;gap:.5em';
    const val = el('b', `${String(dia).replace('.', ',')} ${dia === 1 ? 'casella' : 'caselle'}`); val.style.cssText = 'min-width:6.5em;text-align:center';
    riga.append(bottone('−', false, cambia(1 / 1.2), 'Più piccolo'), val, bottone('+', false, cambia(1.2), 'Più grande'));
    add(etichetta('Diametro'), riga);
    [[.15, 'XS'], [.5, 'S'], [1, 'M'], [2, 'L'], [3.5, 'XL'], [6, 'XXL']].forEach(([v, n]) => add(bottone(n, opz.raggio === v, scegli('raggio', v))));
    add(sep(), etichetta('Intensità')); [[.15, 'Leggera'], [.35, 'Media'], [.7, 'Forte'], [1, 'Piena']].forEach(([v, n]) => add(bottone(n, opz.opacita === v, scegli('opacita', v))));
    add(sep(), etichetta('Bordo')); [[.95, 'Sfumato'], [.6, 'Medio'], [.15, 'Netto']].forEach(([v, n]) => add(bottone(n, opz.morbidezza === v, scegli('morbidezza', v))));
  },
};

// ---------- Tracciati ----------
const infoTr = t => TRACCIATI.find(x => x.tipo === t);
function nuovoTracciato(punti) {
  const t = { id: uid(), tipo: opz.tracciato, larghezza: +(infoTr(opz.tracciato).larghezza * (opz.largTr || 1)).toFixed(2), seme: Math.floor(Math.random() * 1e6), punti };
  if (SCELTA_TIPO[t.tipo]) t.materiale = opz[SCELTA_TIPO[t.tipo]] || PREDEFINITO[t.tipo];
  if (t.tipo === 'muretto' && opz.ringhieraMuretto) t.ringhiera = opz.tipoRinghiera || PREDEFINITO.ringhiera;
  return t;
}
const SCELTA_TIPO = { muretto: 'tipoMuretto', staccionata: 'tipoStaccionata', siepe: 'tipoSiepe', ringhiera: 'tipoRinghiera' };
const ETICHETTA_TIPO = { muretto: 'Tipo di muretto', staccionata: 'Tipo di staccionata', siepe: 'Tipo di siepe', ringhiera: 'Tipo di ringhiera' };
// Ringhiera lungo tutti i bordi tra pavimento e vuoto di un piano alto (balconi, ballatoi, pozzi), tranne dove c'è
// già un muro. Rifatta da capo ogni volta: le ringhiere messe così hanno t.bordo.
function ringhieraSuiBordi() {
  const s = sc(), { w, h } = s.griglia, pieno = (x, y) => !vuota(s.terreno[y * w + x]);
  const lati = [];
  // solo dentro la mappa: sul bordo della mappa non serve
  for (let y = 1; y < h; y++) for (let x = 0; x < w; x++) if (pieno(x, y - 1) !== pieno(x, y)) lati.push([[x, y], [x + 1, y]]);
  for (let x = 1; x < w; x++) for (let y = 0; y < h; y++) if (pieno(x - 1, y) !== pieno(x, y)) lati.push([[x, y], [x, y + 1]]);
  // niente ringhiera dove passa un muro
  const liberi = lati.filter(([a, b]) => !muroVicino(s.muri, { x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2 }, .2));
  // lati uniti in linee: si parte da un capo e si prosegue finché si può
  const k = p => p[0] + ',' + p[1], vicini = new Map();
  liberi.forEach((l, i) => l.forEach(p => { if (!vicini.has(k(p))) vicini.set(k(p), []); vicini.get(k(p)).push(i); }));
  const usato = new Set(), linee = [];
  const segui = (i, da) => {
    const pts = [da]; let cur = i, p = da;
    while (cur != null && !usato.has(cur)) {
      usato.add(cur); const l = liberi[cur], q = k(l[0]) === k(p) ? l[1] : l[0]; pts.push(q); p = q;
      cur = (vicini.get(k(q)) || []).find(j => !usato.has(j));
    }
    return pts;
  };
  for (const [kk, l] of vicini) if (l.length === 1 && !usato.has(l[0])) { const [x, y] = kk.split(',').map(Number); linee.push(segui(l[0], [x, y])); }
  liberi.forEach((l, i) => { if (!usato.has(i)) linee.push(segui(i, l[0])); });
  // tratti dritti: si tengono solo gli spigoli
  const dritte = linee.map(pts => pts.filter((p, i) => i === 0 || i === pts.length - 1 || (p[0] - pts[i - 1][0]) * (pts[i + 1][1] - p[1]) !== (p[1] - pts[i - 1][1]) * (pts[i + 1][0] - p[0])));
  N.modifica(() => {
    s.tracciati = s.tracciati.filter(t => !(t.tipo === 'ringhiera' && t.bordo));
    for (const pts of dritte) if (pts.length > 1) { const t = nuovoTracciato(pts.map(p => [...p])); t.tipo = 'ringhiera'; t.larghezza = infoTr('ringhiera').larghezza; t.materiale = opz.tipoRinghiera || PREDEFINITO.ringhiera; t.bordo = true; s.tracciati.push(t); }
    segna('tracciati');
  });
  N.avviso(dritte.length ? `Ringhiera messa su ${dritte.length} ${dritte.length === 1 ? 'bordo' : 'bordi'}.` : 'Nessun bordo tra pavimento e vuoto senza muro.');
}
const RIPIEGO_IMG = { tronco: 'img/oggetti/asse-staccionata-1.webp' };
const campTipo = (tipo, id) => {
  const r = tipiDi(tipo).find(x => x[0] === id), dip = immagini[DIPINTI[tipo]]?.[id] || (tipo === 'ringhiera' && r?.[2] ? immagini.staccionate[r[2]] : null);
  const f = dip?.src || RIPIEGO_IMG[r?.[2]] || `img/materiali/${r?.[2] || 'secco'}.webp`;
  return `<i class="camp" style="background:#3a342e url(${f}) center/220%"></i>`;
};
function chiudiTracciatoPunti() {
  const c = stato.cad; stato.cad = null;
  if (c && c.punti.length > 1) N.modifica(() => { sc().tracciati.push(nuovoTracciato(c.punti.map(v => [arrot(v.x), arrot(v.y)]))); segna('tracciati'); });
  N.opzioni(); N.ridisegna();
}
const tracciati = {
  nome: 'Tracciati', livello: 'tracciati',
  inizio(p, g) {
    if (opz.modoTracciato === 'dito') {
      g.tr = nuovoTracciato([[arrot(p.x), arrot(p.y)]]);
      stato.tracciatoInCorso = ctx => { if (g.tr.punti.length > 1) disegnaTracciato(ctx, g.tr); };
    }
    if (opz.modoTracciato === 'punti') { if (!stato.cad) stato.cad = { punti: [] }; stato.cad.cursore = aggancia(p, { passo: .5 }); }
  },
  muovi(p, g) {
    if (g.tr) { const u = g.tr.punti[g.tr.punti.length - 1]; if (Math.hypot(p.x - u[0], p.y - u[1]) >= .2) g.tr.punti.push([arrot(p.x), arrot(p.y)]); }
    if (stato.cad) stato.cad.cursore = aggancia(p, { passo: .5 });
  },
  fine(g) {
    if (g.tr) { stato.tracciatoInCorso = null; const pts = semplifica(g.tr.punti, .2); if (pts.length > 1) { g.tr.punti = pts; sc().tracciati.push(g.tr); segna('tracciati'); } }
    if (opz.modoTracciato === 'punti' && stato.cad) { stato.cad.punti.push(stato.cad.cursore); N.opzioni(); }
    if (opz.modoTracciato === 'cancella' && !g.mosso) {
      const p = g.ultimo; let best = null;
      for (const t of sc().tracciati) for (let i = 0; i < t.punti.length - 1; i++) { const q = suSegmento(p, { x: t.punti[i][0], y: t.punti[i][1] }, { x: t.punti[i + 1][0], y: t.punti[i + 1][1] }); if (q.d < t.larghezza / 2 + .3 && (!best || q.d < best.d)) best = { t, d: q.d }; }
      if (best) { sc().tracciati = sc().tracciati.filter(t => t !== best.t); segna('tracciati'); }
    }
  },
  cursore(p) { if (opz.modoTracciato === 'punti') { if (stato.cad) stato.cad.cursore = aggancia(p, { passo: .5 }); stato.cursore = null; } else stato.cursore = null; },
  esci() { stato.cad = null; stato.tracciatoInCorso = null; },
  tasti: { Enter: chiudiTracciatoPunti, Escape: () => { stato.cad = null; N.opzioni(); } },
  opzioni(add, scegli) {
    const scelta = SCELTA_TIPO, pred = PREDEFINITO;
    TRACCIATI.forEach(t => add(bottone((t.disegno ? campTrama(t.disegno) : scelta[t.tipo] ? campTipo(t.tipo, opz[scelta[t.tipo]] || pred[t.tipo]) : '') + t.nome, opz.tracciato === t.tipo, scegli('tracciato', t.tipo))));
    const k = scelta[opz.tracciato];
    if (k) { add(sep(), etichetta(ETICHETTA_TIPO[opz.tracciato])); tipiDisponibili(opz.tracciato).forEach(([id, n]) => add(bottone(campTipo(opz.tracciato, id) + n, (opz[k] || pred[opz.tracciato]) === id, scegli(k, id)))); }
    // muretto con la ringhiera sopra (del tipo di ringhiera scelto)
    if (opz.tracciato === 'muretto') add(sep(), bottone('Ringhiera sopra', !!opz.ringhieraMuretto, () => { opz.ringhieraMuretto = !opz.ringhieraMuretto; N.opzioni(); }, 'I muretti nuovi hanno una ringhiera lungo la cima (il tipo si sceglie in Ringhiera)'));
    // ai piani alti: ringhiera su tutti i bordi dei balconi e dei vuoti in un tocco
    if (opz.tracciato === 'ringhiera' && pianoSotto(sc())) add(sep(), bottone('Sui bordi dei vuoti', false, ringhieraSuiBordi, 'Mette la ringhiera dove il pavimento finisce sul vuoto (balconi, ballatoi), tranne lungo i muri'));
    add(sep(), etichetta('Larghezza')); [[.6, 'Stretto'], [1, 'Normale'], [1.6, 'Largo'], [2.5, 'Strada']].forEach(([v, n]) => add(bottone(n, (opz.largTr || 1) === v, scegli('largTr', v))));
    add(sep(), bottone('Col dito', opz.modoTracciato === 'dito', scegli('modoTracciato', 'dito')), bottone('A punti', opz.modoTracciato === 'punti', scegli('modoTracciato', 'punti')), bottone('Cancella', opz.modoTracciato === 'cancella', scegli('modoTracciato', 'cancella')));
    if (opz.modoTracciato === 'punti') {
      add(sep());
      if (stato.cad?.punti.length) add(bottone('Fine', true, chiudiTracciatoPunti), bottone('Togli punto', false, () => { stato.cad.punti.pop(); N.opzioni(); N.ridisegna(); }));
      else add(etichetta('Tocca i punti del percorso, poi Fine.'));
    }
  },
};

// ---------- Strutture (muri tipo CAD) ----------
function nuovoMuro(punti, chiuso) {
  return { id: uid(), punti: punti.map(v => [arrot(v.x), arrot(v.y)]), chiuso, spessore: opz.spessore, materiale: opz.materiale, colore: opz.coloreMuro, tratti: {} };
}
function finisciMuro(chiudi = false) {
  const c = stato.cad; stato.cad = null;
  if (c && c.punti.length >= (chiudi ? 3 : 2)) N.modifica(() => { sc().muri.push(nuovoMuro(c.punti, chiudi)); segna('muri'); });
  N.opzioni(); N.ridisegna();
}
// Muro disegnato col dito: la linea si semplifica in pochi tratti dritti (così porte e finestre ci stanno),
// poi i punti si agganciano alla griglia se l'aggancio è acceso; capi vicini = muro chiuso.
function rdp(pts, eps) {
  if (pts.length < 3) return pts;
  const [a, b] = [pts[0], pts.at(-1)], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1e-9;
  let iMax = 0, dMax = 0;
  for (let i = 1; i < pts.length - 1; i++) { const d = Math.abs(dy * pts[i][0] - dx * pts[i][1] + b[0] * a[1] - b[1] * a[0]) / L; if (d > dMax) { dMax = d; iMax = i; } }
  if (dMax <= eps) return [a, b];
  return [...rdp(pts.slice(0, iMax + 1), eps).slice(0, -1), ...rdp(pts.slice(iMax), eps)];
}
function muroDaTratto(tratto) {
  if (tratto.length < 2) return null;
  const chiuso = tratto.length > 8 && Math.hypot(tratto[0][0] - tratto.at(-1)[0], tratto[0][1] - tratto.at(-1)[1]) < .7;
  let pts;
  if (chiuso) { // anello: si divide nel punto più lontano dall'inizio e si semplificano le due metà
    const giro = [...tratto.slice(0, -1), tratto[0]];
    let k = 1, dMax = 0; giro.forEach((q, i) => { const d = Math.hypot(q[0] - giro[0][0], q[1] - giro[0][1]); if (d > dMax) { dMax = d; k = i; } });
    pts = [...rdp(giro.slice(0, k + 1), .3).slice(0, -1), ...rdp(giro.slice(k), .3)].slice(0, -1);
  } else pts = rdp(tratto, .3);
  const passo = passoAggancio();
  let v = pts.map(([x, y], i) => (i === 0 || i === pts.length - 1) && !chiuso ? agg({ x, y }, null) : passo ? aggancia({ x, y }, { passo }) : { x, y });
  v = v.filter((q, i) => !i || Math.hypot(q.x - v[i - 1].x, q.y - v[i - 1].y) > .05);
  if (chiuso && v.length > 1 && Math.hypot(v[0].x - v.at(-1).x, v[0].y - v.at(-1).y) < .05) v.pop();
  if (v.length < 2 || (chiuso && v.length < 3)) return null;
  return nuovoMuro(v, chiuso && v.length >= 3);
}
const agg = (p, prec, escludi) => aggancia(p, { passo: passoAggancio(), muri: opz.agganciaMuri === false ? [] : sc().muri, prec, angoli: opz.angoli && !!prec, escludi });

// tratti con materiale proprio: si spostano quando si aggiunge o toglie un vertice
function spostaTratti(m, da, delta) {
  const t = {}; for (const [k, v] of Object.entries(m.tratti || {})) { const i = +k; if (i < da) t[i] = v; else if (delta > 0) { t[i + delta] = v; if (i === da) t[i] = v; } else if (i > da) t[i + delta] = v; }
  m.tratti = t;
}
function cambiaVertici(m, f) { const c = centriAperture(sc(), m); f(); riposiziona(sc(), m, c); segna('muri'); }

// Materiale scelto nel cassetto: va ai muri nuovi, oppure al muro (o al tratto) selezionato in Modifica.
function materialeDelMuro() {
  const s = stato.sel; if (opz.modoStrutture !== 'modifica' || s?.tipo !== 'muro') return null;
  const m = s.muro, tratto = opz.soloTratto && s.seg != null;
  return tratto ? { materiale: m.tratti?.[s.seg]?.materiale || m.materiale, colore: m.tratti?.[s.seg]?.colore || m.colore, tratto } : { materiale: m.materiale, colore: m.colore, tratto };
}
function applicaAlMuro(f) {
  const s = stato.sel, m = s.muro, cur = materialeDelMuro();
  N.modifica(() => { if (cur.tratto) { m.tratti = m.tratti || {}; m.tratti[s.seg] = { materiale: cur.materiale, colore: cur.colore, ...f }; } else Object.assign(m, f); segna('muri'); });
}
N.materialeAttivo = () => materialeDelMuro()?.materiale ?? opz.materiale;
N.scegliMateriale = id => {
  const x = MATERIALI.find(m => m.id === id); if (!x) return;
  const cur = materialeDelMuro();
  // palette dei muri: il materiale cambia in tutti i muri (e i tratti) della mappa che avevano quello di prima
  if (cur && opz.materialeOvunque) {
    const vecchio = cur.materiale; let n = 0;
    N.modifica(() => { for (const m of sc().muri) { if (m.materiale === vecchio) { m.materiale = x.id; m.colore = x.colore; n++; } for (const t of Object.values(m.tratti || {})) if (t.materiale === vecchio) { t.materiale = x.id; t.colore = x.colore; n++; } } segna('muri'); });
    N.avviso(`Cambiato in ${n} ${n === 1 ? 'muro' : 'muri e tratti'}.`); return;
  }
  if (cur) applicaAlMuro({ materiale: x.id, colore: x.colore });
  else { opz.materiale = x.id; opz.coloreMuro = x.colore; }
};
// Toglie un solo tratto del muro (e le porte che ci stanno). Tratti con materiale proprio e porte degli altri tratti seguono.
function togliTrattoMuro(m, i) { N.modifica(() => togliTratto(m, i)); }
function togliTratto(m, i) {
  {
    const n = m.punti.length, tratti = m.tratti || {};
    sc().aperture = sc().aperture.filter(a => !(a.muro === m.id && a.seg === i));
    if (m.chiuso) {
      const giro = k => (k - (i + 1) + n) % n;
      m.punti = [...m.punti.slice(i + 1), ...m.punti.slice(0, i + 1)]; m.chiuso = false;
      const t = {}; for (const [k, v] of Object.entries(tratti)) if (+k !== i) t[giro(+k)] = v; m.tratti = t;
      for (const a of sc().aperture) if (a.muro === m.id) a.seg = giro(a.seg);
    } else {
      const pA = m.punti.slice(0, i + 1), pB = m.punti.slice(i + 1), tA = {}, tB = {};
      for (const [k, v] of Object.entries(tratti)) { if (+k < i) tA[k] = v; else if (+k > i) tB[+k - i - 1] = v; }
      const nuovo = pB.length >= 2 ? { ...structuredClone(m), id: uid(), punti: pB, tratti: tB } : null;
      for (const a of sc().aperture) if (a.muro === m.id && a.seg > i && nuovo) { a.muro = nuovo.id; a.seg -= i + 1; }
      sc().aperture = sc().aperture.filter(a => !(a.muro === m.id && a.seg > i));
      if (pA.length >= 2) { m.punti = pA; m.tratti = tA; }
      else { sc().muri = sc().muri.filter(x => x !== m); sc().aperture = sc().aperture.filter(a => a.muro !== m.id); }
      if (nuovo) sc().muri.push(nuovo);
    }
    stato.sel = null; segna('muri');
  }
}
const strutture = {
  nome: 'Strutture', livello: 'strutture',
  inizio(p, g) {
    const modo = opz.modoStrutture;
    if (modo === 'muro') { const prec = stato.cad?.punti.at(-1); if (!stato.cad) stato.cad = { punti: [] }; stato.cad.cursore = agg(p, prec); }
    if (modo === 'dito') { g.dito = [[p.x, p.y]]; stato.cad = { punti: [{ x: p.x, y: p.y }], cursore: null }; return; }
    if (modo === 'stanza') { g.a = agg(p, null); stato.cad = { punti: [], forma: { a: g.a, b: g.a, punti: null } }; }
    if (modo === 'arco') {
      if (opz.arco !== 3) { g.a = agg(p, null); stato.cad = { punti: [], forma: null }; }
      else if (stato.cad?.arco?.b) stato.cad.forma = formaArco(agg(p, null));
    }
    // secchiello e taglia agiscono al tocco; trascinando si sposta la mappa
    if (modo === 'secchiello' || modo === 'taglia') { g.pan = true; return; }
    if (modo === 'modifica') {
      const v = verticeVicino(sc().muri, p, 18 / A.vista.z / CELLA);
      if (v) { g.vert = v; g.centri = centriAperture(sc(), v.muro); stato.sel = { tipo: 'muro', muro: v.muro, seg: null, vertice: v.i }; }
      else {
        const s = muroVicino(sc().muri, p, .3);
        if (s) { stato.sel = { tipo: 'muro', muro: s.muro, seg: s.seg, vertice: null }; g.sposta = { da: p, orig: s.muro.punti.map(v => [...v]) }; }
        else { stato.sel = null; g.pan = true; g.fuori = true; }
      }
      N.opzioni();
    }
    if (modo === 'apertura') {
      const v = aperturaVicina(p);
      if (v) { stato.sel = { tipo: 'apertura', o: v.ap, pos: v.pos }; g.apertura = v; }
      else {
        const s = opz.magnete ? muroVicino(sc().muri, p, .6) : null;
        if (!opz.magnete) {
          const tipo = opz.disegnoAp && infoOgg(opz.disegnoAp) ? opz.disegnoAp : null;
          if (!tipo) { N.avviso('Senza magnete serve un disegno: scegline uno nel cassetto.'); g.pan = true; N.opzioni(); return; }
          if (!dentro(Math.floor(p.x), Math.floor(p.y))) return;
          const o = { ...nuovoOggetto(tipo, p.x, p.y), rot: 0, scala: 1 }; sc().oggetti.push(o); stato.sel = null; g.posato = { tipo: 'oggetto', o };
          g.libera = o; N.opzioni(); return;
        }
        if (s) {
          const info = infoAp(opz.apertura), L = dist(...segmenti(s.muro)[s.seg]), lw = Math.min(info.larghezza, L);
          let pos = s.t * L; if (passoAggancio()) pos = Math.round(pos / .5) * .5; pos = Math.max(lw / 2, Math.min(L - lw / 2, pos));
          const ap = { id: uid(), muro: s.muro.id, seg: s.seg, t: arrot(pos / L), larghezza: lw, tipo: info.tipo, aperta: false, verso: 1 };
          if (opz.disegnoAp) ap.disegno = opz.disegnoAp;
          sc().aperture.push(ap); segna('muri');
          stato.sel = { tipo: 'apertura', o: ap, pos: posaApertura(s.muro, ap) }; g.apertura = { ap, m: s.muro }; g.posato = stato.sel;
        } else { stato.sel = null; g.pan = true; if (!sc().muri.length) N.avviso('Prima costruisci un muro: porte e finestre si incastrano lì.'); }
      }
      N.opzioni();
    }
  },
  muovi(p, g) {
    const modo = opz.modoStrutture;
    if (modo === 'muro' && stato.cad) stato.cad.cursore = agg(p, stato.cad.punti.at(-1));
    if (g.dito) { const u = g.dito.at(-1); if (Math.hypot(p.x - u[0], p.y - u[1]) >= .15) { g.dito.push([p.x, p.y]); stato.cad.punti.push({ x: p.x, y: p.y }); } }
    if (modo === 'arco' && opz.arco !== 3 && g.a) { const pts = arcoDue(g.a, agg(p, null)); stato.cad = { punti: [], forma: pts ? { punti: pts, aperta: true, testo: lunghezza(pts) } : null }; }
    if (modo === 'arco' && opz.arco === 3 && stato.cad?.arco) anteprimaArco(p);
    if (modo === 'stanza' && g.a && stato.cad?.forma) { const b = agg(p, null), f = stato.cad.forma; f.b = b; f.punti = generaForma(opz.forma || 'rettangolo', g.a, b, opz.lati || 6); f.testo = misuraForma(opz.forma || 'rettangolo', g.a, b, sc().griglia.metri); }
    if (g.vert) { const m = g.vert.muro, q = agg(p, null, m); m.punti[g.vert.i] = [arrot(q.x), arrot(q.y)]; riposiziona(sc(), m, g.centri); segna('muri'); }
    if (g.sposta) {
      const st = passoAggancio() || .01, dx = Math.round((p.x - g.sposta.da.x) / st) * st, dy = Math.round((p.y - g.sposta.da.y) / st) * st;
      stato.sel.muro.punti = g.sposta.orig.map(v => [arrot(v[0] + dx), arrot(v[1] + dy)]); segna('muri');
    }
    if (g.libera) { const q = agganciaOgg(p); g.libera.x = q.x; g.libera.y = q.y; }
    if (g.apertura) scorriApertura(g.apertura, p);
  },
  fine(g) {
    const modo = opz.modoStrutture;
    // arrivati col doppio tocco da Seleziona: un tocco fuori dal muro riporta alla freccia
    if (modo === 'modifica' && g.fuori && !g.mosso && stato.tornaSeleziona) { N.scegliStrumento('seleziona'); return; }
    if (modo === 'muro' && stato.cad) {
      const c = stato.cad, q = c.cursore, primo = c.punti[0], ultimo = c.punti.at(-1);
      if (primo && c.punti.length >= 3 && dist(q, primo) < .05) { finisciMuro(true); return; }
      if (ultimo && dist(q, ultimo) < .05) { finisciMuro(false); return; }
      c.punti.push(q); N.opzioni();
    }
    if (modo === 'arco' && opz.arco !== 3) {
      const pts = g.a && stato.cad?.forma?.punti; stato.cad = null;
      if (pts) { sc().muri.push(nuovoMuro(pts, false)); segna('muri'); }
      return;
    }
    if (modo === 'arco') {
      const q = agg(g.ultimo, null), a = stato.cad?.arco;
      if (!a) { stato.cad = { punti: [], arco: { a: q } }; anteprimaArco(g.ultimo); }
      else if (!a.b) { if (dist(q, a.a) > .25) { a.b = q; anteprimaArco(g.ultimo); } }
      else { const pts = stato.cad.forma?.punti; stato.cad = null; if (pts) { sc().muri.push(nuovoMuro(pts, false)); segna('muri'); } }
      N.opzioni(); return;
    }
    if (modo === 'secchiello') { secchiello(g.ultimo); return; }
    if (modo === 'taglia') { tagliaQui(g.ultimo); return; }
    if (g.dito) { stato.cad = null; const m = muroDaTratto(g.dito); if (m) { sc().muri.push(m); segna('muri'); } N.opzioni(); return; }
    if (modo === 'stanza' && stato.cad?.forma) {
      const pts = stato.cad.forma.punti; stato.cad = null;
      if (pts) {
        const m = nuovoMuro(pts, true), vecchi = opz.fondi !== false ? daFondere(sc().muri, m.punti.map(([x, y]) => ({ x, y }))) : [];
        if (vecchi.length && fondi(sc(), m, vecchi)) N.avviso(vecchi.length > 1 ? `Fusa con ${vecchi.length} forme: ora è un solo contorno.` : 'Fusa con la forma che tocca: ora è un solo contorno.');
        else sc().muri.push(m);
        segna('muri');
      }
    }
  },
  cursore(p) {
    stato.cursore = null;
    if (opz.modoStrutture === 'muro' && stato.cad) stato.cad.cursore = agg(p, stato.cad.punti.at(-1));
    else if (opz.modoStrutture === 'arco' && opz.arco === 3 && stato.cad?.arco) anteprimaArco(p);
    else if (opz.modoStrutture === 'taglia') { const pz = pezzoDaTagliare(sc(), p, muroVicino(sc().muri, p, .3)); stato.cad = pz ? { punti: [], forma: { punti: [pz.a, pz.b], aperta: true, taglio: true } } : null; }
    else if (['muro', 'stanza', 'dito', 'arco'].includes(opz.modoStrutture)) { const q = agg(p, null); stato.cursore = { vertice: true, ...q }; }
  },
  esci() { stato.cad = null; },
  tasti: {
    Enter: () => finisciMuro(false), Escape: () => { stato.cad = null; stato.sel = null; N.opzioni(); },
    Backspace: () => { if (stato.cad?.punti.length) { stato.cad.punti.pop(); N.opzioni(); } },
    // Canc in Modifica toglie solo quello che è scelto: un vertice, un tratto, oppure (muro intero) tutto il muro
    Delete: () => {
      const s = stato.sel;
      if (opz.modoStrutture === 'modifica' && s?.tipo === 'muro') {
        const m = s.muro;
        if (s.vertice != null && m.punti.length > 2) { N.modifica(() => cambiaVertici(m, () => { m.punti.splice(s.vertice, 1); spostaTratti(m, s.vertice, -1); if (m.punti.length < 3) m.chiuso = false; stato.sel = { tipo: 'muro', muro: m, seg: null, vertice: null }; })); return; }
        if (s.seg != null) { togliTrattoMuro(m, s.seg); return; }
      }
      strutture.elimina();
    },
  },
  elimina() {
    const s = stato.sel; if (!s) return;
    if (s.tipo === 'muro') N.modifica(() => { sc().muri = sc().muri.filter(m => m !== s.muro); sc().aperture = sc().aperture.filter(a => a.muro !== s.muro.id); stato.sel = null; segna('muri'); });
    if (s.tipo === 'apertura') N.modifica(() => { sc().aperture = sc().aperture.filter(a => a !== s.o); stato.sel = null; segna('muri'); });
  },
  opzioni(add, scegli) {
    if (opz.modoStrutture !== 'apertura') {
      const modi = [['muro', 'Muro a punti'], ['dito', 'Col dito'], ['stanza', 'Forme'], ['arco', 'Arco'], ['secchiello', 'Secchiello'], ['taglia', 'Taglia'], ['modifica', 'Modifica']];
      modi.forEach(([m, n]) => add(bottone(n, opz.modoStrutture === m, () => { opz.modoStrutture = m; opz.ultimoModoMuro = m; stato.cad = null; stato.sel = null; N.opzioni(); N.ridisegna(); })));
      add(sep());
    }
    const s = stato.sel;
    if (opz.modoStrutture === 'apertura') {
      if (s?.tipo === 'apertura') {
        const ap = s.o, info = infoAp(ap.tipo);
        APERTURE.forEach(a => add(bottone(a.nome, ap.tipo === a.tipo, () => N.modifica(() => { ap.tipo = a.tipo; segna('muri'); }))));
        add(sep(), etichetta('Larghezza'));
        [1, 1.5, 2, 3].forEach(l => add(bottone(`${(l * sc().griglia.metri).toFixed(1).replace('.0', '')} m`, ap.larghezza === l, () => N.modifica(() => { ap.larghezza = l; segna('muri'); }))));
        add(sep());
        if (info.apribile) add(bottone(ap.aperta ? 'Chiudi' : 'Apri', false, () => N.modifica(() => { ap.aperta = !ap.aperta; segna('muri'); })));
        add(bottone('Gira', false, () => N.modifica(() => { ap.verso = -(ap.verso || 1); segna('muri'); })), bottone('Elimina', false, () => strutture.elimina()));
        if (ap.disegno) add(bottone('Disegno semplice', false, () => N.modifica(() => { delete ap.disegno; segna('muri'); })));
        else if (opz.disegnoAp) add(bottone('Usa il disegno scelto', false, () => N.modifica(() => { ap.disegno = opz.disegnoAp; segna('muri'); })));
      } else {
        add(bottone('<i data-icona="magnete" class="mini"></i> Magnete nei muri', opz.magnete, () => { opz.magnete = !opz.magnete; N.opzioni(); }, 'Con il magnete porte e finestre si incastrano nei muri; senza, si posano libere come oggetti'));
        add(sep(), etichetta(opz.magnete ? 'Scegli nel cassetto e tocca un muro: si incastra da sola.' : 'Magnete spento: tocca dove vuoi, si posa libera come un oggetto.'));
      }
      return;
    }
    if (opz.modoStrutture === 'modifica') {
      if (stato.tornaSeleziona) add(bottone('Fine', true, () => N.scegliStrumento('seleziona'), 'Torna a Seleziona'), sep());
      if (s?.tipo !== 'muro') { add(etichetta('Tocca un muro per sceglierlo, trascina un vertice per spostarlo o un tratto per spostare tutto il muro.')); return; }
      const m = s.muro, tratto = opz.soloTratto && s.seg != null, cur = tratto ? { materiale: m.tratti?.[s.seg]?.materiale || m.materiale, colore: m.tratti?.[s.seg]?.colore || m.colore } : m;
      const applica = f => applicaAlMuro(f);
      if (s.seg != null) add(bottone('Tutto il muro', !opz.soloTratto, scegli('soloTratto', false)), bottone('Solo questo tratto', opz.soloTratto, scegli('soloTratto', true)), sep());
      add(scelta(campMat(cur.materiale), MATERIALI.find(x => x.id === cur.materiale)?.nome || cur.materiale),
        bottone('In tutta la mappa', !!opz.materialeOvunque, () => { opz.materialeOvunque = !opz.materialeOvunque; N.opzioni(); }, 'Palette: il materiale scelto nel cassetto sostituisce questo in tutti i muri della mappa'));
      add(sep(), sceltaColore(cur.colore, TAVOLOZZA_MURI, c => applica({ colore: c })));
      if (!tratto) { add(sep(), etichetta('Spessore')); [[.15, 'Sottile'], [.25, 'Normale'], [.5, 'Spesso'], [1, 'Mura']].forEach(([v, n]) => add(bottone(n, m.spessore === v, () => N.modifica(() => { m.spessore = v; segna('muri'); })))); }
      add(sep());
      if (s.seg != null) add(bottone('Aggiungi vertice', false, () => N.modifica(() => cambiaVertici(m, () => {
        const a = m.punti[s.seg], b = m.punti[(s.seg + 1) % m.punti.length];
        m.punti.splice(s.seg + 1, 0, [arrot((a[0] + b[0]) / 2), arrot((a[1] + b[1]) / 2)]); spostaTratti(m, s.seg, 1); stato.sel = { tipo: 'muro', muro: m, seg: null, vertice: s.seg + 1 };
      }))));
      if (s.vertice != null && m.punti.length > 2) add(bottone('Togli vertice', false, () => N.modifica(() => cambiaVertici(m, () => {
        m.punti.splice(s.vertice, 1); spostaTratti(m, s.vertice, -1); if (m.punti.length < 3) m.chiuso = false; stato.sel = { tipo: 'muro', muro: m, seg: null, vertice: null };
      }))));
      if (s.seg != null) add(bottone('Togli tratto', false, () => togliTrattoMuro(m, s.seg), 'Toglie solo questo tratto: un muro aperto si divide in due, uno chiuso si apre lì'));
      if (m.punti.length >= 3) add(bottone(m.chiuso ? 'Apri contorno' : 'Chiudi contorno', false, () => N.modifica(() => cambiaVertici(m, () => { m.chiuso = !m.chiuso; }))));
      add(bottone('Elimina muro', false, () => strutture.elimina()), sep(), ...bottoniStrato(m, 'muro', 'il muro'));
      return;
    }
    if (opz.modoStrutture === 'taglia') { add(etichetta('Tocca un pezzo di muro: si toglie solo fino agli incroci con gli altri muri, come il “taglia” di AutoCAD. Porte e finestre di quel pezzo vanno via con lui.')); return; }
    if (opz.modoStrutture === 'secchiello') { opzioniSecchiello(add, scegli); return; }
    if (opz.modoStrutture === 'arco') {
      add(bottone('Due punti', opz.arco !== 3, () => { opz.arco = 2; stato.cad = null; N.opzioni(); }, 'Mezzo cerchio: trascina da un capo all’altro'),
        bottone('Tre punti', opz.arco === 3, () => { opz.arco = 3; stato.cad = null; N.opzioni(); }, 'Tocca inizio e fine, poi il punto da cui passa l’arco'), sep());
      if (stato.cad?.arco) add(bottone('Annulla arco', false, () => { stato.cad = null; N.opzioni(); N.ridisegna(); }), sep());
    }
    // muro e stanza: proprietà dei muri nuovi
    if (opz.modoStrutture === 'muro' && stato.cad?.punti.length) {
      add(bottone('Fine', true, () => finisciMuro(false)));
      if (stato.cad.punti.length >= 3) add(bottone('Chiudi', false, () => finisciMuro(true)));
      add(bottone('Togli punto', false, () => { stato.cad.punti.pop(); N.opzioni(); N.ridisegna(); }), bottone('Annulla', false, () => { stato.cad = null; N.opzioni(); N.ridisegna(); }), sep());
    }
    if (opz.modoStrutture === 'stanza') {
      FORME.forEach(f => add(bottone(f.nome, opz.forma === f.id, scegli('forma', f.id))));
      if (opz.forma === 'poligono') { add(sep(), etichetta('Lati')); LATI.forEach(n => add(bottone(String(n), opz.lati === n, scegli('lati', n)))); }
      add(sep(), bottone('Fondi', opz.fondi !== false, () => { opz.fondi = opz.fondi === false; N.opzioni(); }, 'La forma nuova si unisce in un solo contorno ai muri chiusi che sovrappone in parte. Le stanze tutte dentro restano intatte.'), sep());
    }
    add(scelta(campMat(opz.materiale), MATERIALI.find(x => x.id === opz.materiale)?.nome || opz.materiale));
    add(sep(), sceltaColore(opz.coloreMuro, TAVOLOZZA_MURI, c => { opz.coloreMuro = c; N.opzioni(); }));
    add(sep(), etichetta('Spessore')); [[.15, 'Sottile'], [.25, 'Normale'], [.5, 'Spesso'], [1, 'Mura']].forEach(([v, n]) => add(bottone(n, opz.spessore === v, scegli('spessore', v))));
    add(sep(), etichetta('Aggancio')); [['griglia', 'Griglia'], ['mezza', 'Mezza casella'], ['libero', 'Libero']].forEach(([v, n]) => add(bottone(n, opz.aggancio === v, scegli('aggancio', v))));
    add(bottone('Angoli 15°', opz.angoli, () => { opz.angoli = !opz.angoli; N.opzioni(); }));
    add(bottone('<i data-icona="magnete" class="mini"></i> Ai muri', opz.agganciaMuri !== false, () => { opz.agganciaMuri = opz.agganciaMuri === false; N.opzioni(); }, 'Aggancio a vertici, punti medi e incroci dei muri'));
    if (opz.modoStrutture === 'muro' && !stato.cad?.punti.length) add(etichetta('Tocca i punti del muro. Tocca di nuovo l’ultimo punto per finire, il primo per chiudere.'));
    if (opz.modoStrutture === 'stanza') add(etichetta(FORME.find(f => f.id === opz.forma)?.aiuto || FORME[0].aiuto));
    if (opz.modoStrutture === 'dito') add(etichetta('Disegna il muro col dito o col mouse: diventa una linea di tratti dritti. Torna al punto di partenza per chiuderlo.'));
    if (opz.modoStrutture === 'arco') add(etichetta(opz.arco === 3 ? (!stato.cad?.arco ? 'Tocca dove inizia l’arco.' : !stato.cad.arco.b ? 'Tocca dove finisce.' : 'Muovi per piegarlo e tocca il punto da cui passa.') : 'Trascina da un capo all’altro: mezzo cerchio gonfio a destra di dove vai (trascina al contrario per l’altro lato).'));
  },
};

// ---------- Archi, secchiello e taglia (js/costruzione.js) ----------
const lunghezza = pts => { let L = 0; for (let i = 1; i < pts.length; i++) L += dist(pts[i - 1], pts[i]); return `${(L * sc().griglia.metri).toFixed(1).replace('.', ',')} m`; };
function formaArco(q) { const a = stato.cad.arco, pts = a.b ? arcoTre(a.a, q, a.b) : [a.a, q]; return pts ? { punti: pts, aperta: true, testo: lunghezza(pts) } : null; }
function anteprimaArco(p) { if (stato.cad?.arco) stato.cad.forma = formaArco(agg(p, null)); }
function tagliaQui(p) {
  const pz = pezzoDaTagliare(sc(), p, muroVicino(sc().muri, p, .3)); stato.cad = null;
  if (!pz) { N.avviso('Tocca un muro per tagliarne un pezzo.'); return; }
  togliTratto(pz.m, preparaTaglio(sc(), pz));
}
// Secchiello: riempie la stanza toccata (fermata dai muri, le porte contano come muro) di pavimento, i suoi muri del
// materiale scelto, o tutti e due. Le stanze chiuse dentro restano intatte.
function secchiello(p) {
  const x = Math.floor(p.x), y = Math.floor(p.y); if (!dentro(x, y)) return;
  let r = regione(sc(), x, y); const cosa = opz.secchiello || 'pavimento';
  if (cosa !== 'muri') { if (!opz.terreno) { N.avviso('Scegli un pavimento nel cassetto.'); return; } for (const i of r.celle) sc().terreno[i] = opz.terreno; segna('terreno'); }
  if (cosa !== 'pavimento') {
    const mat = MATERIALI.find(m => m.id === opz.materiale); if (!mat) return;
    // i muri lunghi che passano oltre la stanza si spezzano agli incroci, poi si ricalcola quali pezzi la chiudono
    let spezzati = 0;
    for (const [m, tratti] of r.lati) for (const i of [...tratti].sort((a, b) => b - a)) spezzati += spezzaAgliIncroci(sc(), m, i);
    if (spezzati) r = regione(sc(), x, y);
    for (const [m, tratti] of r.lati) {
      const tutti = segmenti(m).length;
      if (tratti.size >= tutti) { m.materiale = mat.id; m.colore = opz.coloreMuro || mat.colore; m.tratti = {}; }
      else { m.tratti = m.tratti || {}; for (const i of tratti) m.tratti[i] = { materiale: mat.id, colore: opz.coloreMuro || mat.colore }; }
    }
    segna('muri');
  }
  if (!r.chiusa) N.avviso('Qui non c’è una stanza chiusa: riempito solo il terreno uguale intorno.');
}
function opzioniSecchiello(add, scegli) {
  const cosa = opz.secchiello || 'pavimento';
  [['pavimento', 'Pavimento'], ['muri', 'Muri'], ['entrambi', 'Tutti e due']].forEach(([v, n]) => add(bottone(n, cosa === v, () => { opz.secchiello = v; N.opzioni(); })));
  add(sep());
  const terr = TERRENI.find(t => t.id === opz.terreno), mat = MATERIALI.find(x => x.id === opz.materiale);
  if (cosa === 'entrambi') {
    add(bottone(camp(opz.terreno) + (terr?.nome || 'Pavimento'), opz.cassSecchiello !== 'materiali', () => { opz.cassSecchiello = 'terreni'; N.opzioni(); }, 'Tocca per scegliere il pavimento nel cassetto'),
      bottone(campMat(opz.materiale) + (mat?.nome || 'Muro'), opz.cassSecchiello === 'materiali', () => { opz.cassSecchiello = 'materiali'; N.opzioni(); }, 'Tocca per scegliere il materiale dei muri nel cassetto'));
  } else if (cosa === 'pavimento') add(scelta(camp(opz.terreno), terr?.nome || 'Scegli un pavimento'));
  else add(scelta(campMat(opz.materiale), mat?.nome || opz.materiale));
  add(sep(), etichetta('Tocca dentro una stanza per riempirla. Le porte fanno da confine e le stanze chiuse dentro non si toccano.'));
}

// ---------- Oggetti ----------
// Aggancio facoltativo degli oggetti: al centro o all'angolo delle caselle (passo mezza casella).
const agganciaOgg = p => opz.agganciaOgg ? { x: Math.round(p.x * 2) / 2, y: Math.round(p.y * 2) / 2 } : { x: arrot(p.x), y: arrot(p.y) };
function nuovoOggetto(tipo, x, y) {
  const R = Math.random, v = opz.variazioni;
  // misura salvata per questo oggetto (Salva dimensione): le variazioni la cambiano appena, per non perdere la coerenza
  const base = scalaSalvata(tipo), scala = base ? (v ? base * (.95 + R() * .1) : base) : (v ? .8 + R() * .4 : 1);
  const o = { id: uid(), tipo, x: arrot(x), y: arrot(y), rot: v ? Math.round(R() * 360) : 0, scala: +scala.toFixed(3), var: Math.floor(R() * 1e6) };
  if (opz.ombraOgg === true) o.ombra = true;
  return o;
}
export function spargi(p, raggio, tipo, quanti) {
  const minimo = infoOgg(tipo).dim * .85 / opz.densita;
  let messi = 0;
  for (let t = 0; t < quanti * 6 && messi < quanti; t++) {
    const a = Math.random() * Math.PI * 2, d = Math.sqrt(Math.random()) * raggio, x = p.x + Math.cos(a) * d, y = p.y + Math.sin(a) * d;
    if (!dentro(Math.floor(x), Math.floor(y))) continue;
    if (sc().oggetti.some(o => Math.hypot(o.x - x, o.y - y) < (minimo + (infoOgg(o.tipo)?.dim || 1) * .85 / opz.densita) / 2)) continue;
    sc().oggetti.push(nuovoOggetto(tipo, x, y)); messi++;
  }
  return messi;
}
const cancellaOggetti = p => { const r = opz.pennello * .75; sc().oggetti = sc().oggetti.filter(o => Math.hypot(o.x - p.x, o.y - p.y) > r); };
// Porta o finestra trascinata: scorre lungo il suo tratto di muro.
function scorriApertura({ ap, m }, p) {
  const [a, b] = segmenti(m)[ap.seg], L = dist(a, b), q = suSegmento(p, a, b), lw = ap.larghezza;
  let pos = q.t * L; if (passoAggancio()) pos = Math.round(pos / .5) * .5; pos = Math.max(lw / 2, Math.min(L - lw / 2, pos));
  ap.t = arrot(pos / L); if (stato.sel?.o === ap) stato.sel.pos = posaApertura(m, ap); segna('muri');
}
const oggetti = {
  nome: 'Oggetti', livello: 'oggetti',
  inizio(p, g) {
    if (opz.modoOgg === 'singolo') { if (dentro(Math.floor(p.x), Math.floor(p.y))) { const q = agganciaOgg(p); g.nuovo = nuovoOggetto(opz.oggetto, q.x, q.y); if (opz.agganciaOgg) g.nuovo.rot = Math.round(g.nuovo.rot / 90) * 90 % 360; sc().oggetti.push(g.nuovo); g.posato = { tipo: 'oggetto', o: g.nuovo }; } }
    else if (opz.modoOgg === 'spargi') spargi(p, opz.pennello * .75, opz.oggetto, 2);
    else cancellaOggetti(p);
  },
  muovi(p, g) {
    if (opz.modoOgg === 'singolo' && g.nuovo) { const q = agganciaOgg(p); g.nuovo.x = q.x; g.nuovo.y = q.y; }
    else if (opz.modoOgg === 'spargi') lungo(g.ultimo, p, q => spargi(q, opz.pennello * .75, opz.oggetto, 1), .3);
    else lungo(g.ultimo, p, cancellaOggetti);
  },
  cursore(p) { stato.cursore = opz.modoOgg === 'singolo' ? null : { cerchio: true, x: p.x, y: p.y, r: opz.pennello * .75 }; },
  opzioni(add, scegli) {
    add(etichetta(infoOgg(opz.oggetto)?.nome || opz.oggetto));
    add(sep(), bottone('Singolo', opz.modoOgg === 'singolo', scegli('modoOgg', 'singolo')), bottone('Spargi', opz.modoOgg === 'spargi', scegli('modoOgg', 'spargi')), bottone('Cancella', opz.modoOgg === 'cancella', scegli('modoOgg', 'cancella')));
    add(sep(), bottone('Variazioni', opz.variazioni, () => { opz.variazioni = !opz.variazioni; N.opzioni(); }),
      bottone('Ombra', opz.ombraOgg === true, () => { opz.ombraOgg = opz.ombraOgg !== true; N.opzioni(); }, 'Gli oggetti nuovi gettano ombra sul terreno (spenta di base; si cambia anche dopo, oggetto per oggetto, in Seleziona)'));
    if (opz.modoOgg === 'singolo') add(bottone('<i data-icona="magnete" class="mini"></i> Aggancia alla griglia', opz.agganciaOgg, () => { opz.agganciaOgg = !opz.agganciaOgg; N.opzioni(); }, 'Posa gli oggetti a mezze caselle e dritti'));
    if (opz.modoOgg !== 'singolo') { add(sep(), etichetta('Area')); [1, 2, 3].forEach(n => add(bottone(['Piccola', 'Media', 'Grande'][n - 1], opz.pennello === n, scegli('pennello', n)))); }
    if (opz.modoOgg === 'spargi') { add(sep(), etichetta('Densità')); [[.6, 'Rada'], [1, 'Normale'], [1.6, 'Fitta']].forEach(([v, n]) => add(bottone(n, opz.densita === v, scegli('densita', v)))); }
  },
};

// ---------- Seleziona ----------
function oggettoSotto(p) {
  if (sc().livelli.oggetti?.bloccato) return null;
  for (let i = sc().oggetti.length - 1; i >= 0; i--) { const o = sc().oggetti[i]; if (Math.hypot(o.x - p.x, o.y - p.y) * CELLA <= Math.max(raggioOggetto(o), CELLA * .3)) return o; }
  return null;
}
const dirVerso = (d, p) => { const t = d.taglia || 1, a = Math.atan2(p.x - (d.x + t / 2), -(p.y - (d.y + t / 2))) * 180 / Math.PI; return (Math.round(a / 5) * 5 + 360) % 360; };
const vicinoAlCentro = (d, p) => { const t = d.taglia || 1; return Math.hypot(p.x - (d.x + t / 2), p.y - (d.y + t / 2)) < t * .22; };
// Maniglia di rotazione della pedina selezionata (Seleziona e Pedine): se il tocco la prende, il trascinamento gira la pedina.
function presaRotazionePedina(p, g) {
  const s = stato.sel;
  if (s?.tipo !== 'pedina' || s.o.x == null || s.o.mini || stato.ruota === s.o) return false;
  if (dist(p, manigliaPedina(s.o, A.vista)) >= 18 / A.vista.z / CELLA) return false;
  g.maniglia = 'dir'; return true;
}
// Bottoni per girare la pedina a scatti di 45° (utili col dito).
const bottoniRotazione = d => [
  bottone('⟲', false, () => N.modifica(() => { d.dir = ((d.dir || 0) + 315) % 360; }), 'Gira a sinistra di 45°'),
  bottone('⟳', false, () => N.modifica(() => { d.dir = ((d.dir || 0) + 45) % 360; }), 'Gira a destra di 45°'),
];
// Prima le pedine piccine (la mosca) se si tocca proprio lei, poi le pedine normali.
const pedinaNormaleSotto = p => [...sc().pedine].reverse().find(d => !d.mini && d.x != null && !pedinaFiltrata(d, stato) && p.x >= d.x && p.y >= d.y && p.x < d.x + (d.taglia || 1) && p.y < d.y + (d.taglia || 1));
const pedinaSotto = p => {
  if (sc().livelli.pedine?.bloccato) return null;
  const m = [...sc().pedine].reverse().find(d => d.mini && d.x != null && !pedinaFiltrata(d, stato) && (c => Math.hypot(p.x - c.x, p.y - c.y) < Math.max(c.r * 1.6, 16 / A.vista.z / CELLA))(posMini(d)));
  return m || pedinaNormaleSotto(p);
};
// Seleziona è l'unico strumento per muoversi, scegliere e manipolare:
// - trascinando sul vuoto si sposta la mappa (zoom: rotella, due dita o i tasti + e − in basso a destra);
// - un tocco sceglie oggetto, pedina, muro o tracciato e apre una barretta con le azioni principali;
// - il doppio tocco apre tutto: punti del tracciato, Muri → Modifica per i muri, tutte le opzioni per oggetti e pedine.
const DOPPIO_MS = 400;
let ultimoTocco = null;
function doppioTocco(g) {
  const e = g.inizio, ora = performance.now(), u = ultimoTocco, chi = stato.sel ? (stato.sel.muro || stato.sel.o) : null;
  ultimoTocco = { t: ora, x: e.x, y: e.y, chi };
  if (!u || !chi || u.chi !== chi || ora - u.t > DOPPIO_MS || Math.hypot(e.x - u.x, e.y - u.y) > 26) return false;
  ultimoTocco = null; return true;
}
// Doppio tocco (o "Modifica"): la manipolazione completa dell'elemento scelto.
function modificaCompleta() {
  const s = stato.sel; if (!s) return;
  if (s.tipo === 'tracciato') { s.punti = true; s.vertice = null; N.avviso('Trascina i punti. Doppio tocco su un tratto per aggiungere un punto.'); N.opzioni(); return; }
  if (s.tipo === 'muro') {
    const m = s.muro;
    N.scegliStrumento('strutture', 'muro');
    opz.modoStrutture = 'modifica'; stato.tornaSeleziona = true;
    stato.sel = { tipo: 'muro', muro: m, seg: null, vertice: null };
    N.segnaBarra(); N.opzioni(); N.ridisegna(); return;
  }
  stato.completa = true; N.opzioni();
}
const tolleranza = () => 18 / A.vista.z / CELLA;
function aggiungiPuntoTracciato(t, p) {
  let best = null;
  for (let i = 0; i < t.punti.length - 1; i++) { const q = suSegmento(p, { x: t.punti[i][0], y: t.punti[i][1] }, { x: t.punti[i + 1][0], y: t.punti[i + 1][1] }); if (!best || q.d < best.d) best = { i, q }; }
  if (!best) return;
  t.punti.splice(best.i + 1, 0, [arrot(best.q.x), arrot(best.q.y)]);
  stato.sel.vertice = best.i + 1; segna('tracciati');
}
const seleziona = {
  nome: 'Seleziona',
  inizio(p, g) {
    if (stato.puntoPassaggio && toccoPuntoPassaggio(p)) { g.pan = false; return; }
    if (stato.piazza) { const t = stato.piazza.taglia || 1, { x, y } = agganciaPedina(p.x, p.y, t); if (pedinaDentro(x, y, t)) { stato.piazza.x = x; stato.piazza.y = y; stato.sel = { tipo: 'pedina', o: stato.piazza }; g.posato = stato.sel; } stato.piazza = null; N.opzioni(); return; }
    const s = stato.sel;
    // punti del tracciato: si prende un punto, o il tracciato intero per spostarlo
    if (s?.tipo === 'tracciato' && s.punti) {
      const t = s.o, i = t.punti.findIndex(v => Math.hypot(v[0] - p.x, v[1] - p.y) < tolleranza());
      if (i >= 0) { s.vertice = i; s.seg = null; g.vertTr = i; N.opzioni(); return; }
      if (tracciatoVicino(p) === t) { s.vertice = null; s.seg = trattoVicino(t, p); g.spostaTr = { da: p, orig: t.punti.map(v => [...v]) }; N.opzioni(); return; }
    }
    if (s?.tipo === 'oggetto') {
      const m = maniglie(s.o, A.vista), tol = 16 / A.vista.z / CELLA;
      if (dist(p, m.scala) < tol) { g.maniglia = 'scala'; g.d0 = dist(p, s.o); g.s0 = s.o.scala || 1; return; }
      if (dist(p, m.ruota) < tol) { g.maniglia = 'ruota'; return; }
    }
    if (presaRotazionePedina(p, g)) return;
    const prima = s ? (s.muro || s.o) : null;
    const d = pedinaSotto(p), o = d ? null : oggettoSotto(p) || fonteSotto(p);
    stato.sel = d ? { tipo: 'pedina', o: d } : o ? { tipo: 'oggetto', o } : null;
    // una porta (anche a mappa fissata): il primo tocco la sceglie, i tocchi dopo la aprono e chiudono
    if (!stato.sel) { const v = aperturaVicina(p); if (v) { stato.sel = { tipo: 'apertura', o: v.ap, pos: v.pos }; g.porta = { gia: prima === v.ap }; if (!A.inGioco && !sc().livelli.strutture?.bloccato) g.apertura = v; } }
    // niente oggetti, pedine o porte: un muro o un tracciato
    if (!stato.sel) {
      const m = sc().livelli.strutture?.bloccato ? null : muroVicino(sc().muri, p, .15);
      const t = m || sc().livelli.tracciati?.bloccato ? null : tracciatoVicino(p);
      if (m) stato.sel = { tipo: 'muro', muro: m.muro, o: m.muro, seg: null, vertice: null };
      else if (t) stato.sel = { tipo: 'tracciato', o: t };
    }
    if ((stato.sel ? (stato.sel.muro || stato.sel.o) : null) !== prima) stato.completa = false;
    // ripremere Seleziona chiude la scheda: toccare qualcosa la riapre, se no menu e funzioni restano nascosti
    if (stato.sel) stato.schedeChiuse = false;
    g.presa = stato.sel && (stato.sel.tipo === 'pedina' || (stato.sel.tipo === 'oggetto' && !sc().livelli.oggetti?.bloccato)) ? { dx: stato.sel.o.x - p.x, dy: stato.sel.o.y - p.y } : null;
    if (!g.presa && !g.apertura) g.pan = true; // sul vuoto, su un muro o su un tracciato: si sposta la mappa
    N.opzioni();
  },
  muovi(p, g) {
    const o = stato.sel?.o;
    if (g.vertTr != null) { o.punti[g.vertTr] = [arrot(p.x), arrot(p.y)]; segna('tracciati'); return; }
    if (g.spostaTr) { const dx = p.x - g.spostaTr.da.x, dy = p.y - g.spostaTr.da.y; o.punti = g.spostaTr.orig.map(v => [arrot(v[0] + dx), arrot(v[1] + dy)]); segna('tracciati'); return; }
    if (g.maniglia === 'dir') { if (!vicinoAlCentro(o, p)) o.dir = dirVerso(o, p); return; }
    if (g.maniglia === 'scala') { o.scala = +Math.max(.2, Math.min(6, g.s0 * dist(p, o) / g.d0)).toFixed(2); return; }
    if (g.maniglia === 'ruota') { o.rot = (Math.round((Math.atan2(p.y - o.y, p.x - o.x) * 180 / Math.PI + 90) / 5) * 5 + 360) % 360; return; }
    if (g.apertura) { scorriApertura(g.apertura, p); return; }
    if (!g.presa) return;
    if (stato.sel.tipo === 'oggetto') { const q = agganciaOgg({ x: p.x + g.presa.dx, y: p.y + g.presa.dy }); o.x = q.x; o.y = q.y; }
    else if (o.mini && o.segue) { const t = pedinaNormaleSotto(p); if (t && t.id !== o.segue) { o.segue = t.id; allineaSeguaci(sc()); } } // la mosca si sposta solo da una pedina all'altra
    else { const t = o.taglia || 1, q = agganciaPedina(p.x + g.presa.dx + t / 2, p.y + g.presa.dy + t / 2, t); if (pedinaDentro(q.x, q.y, t)) { o.x = q.x; o.y = q.y; allineaSeguaci(sc()); } }
  },
  fine(g) {
    if (g.maniglia) { N.opzioni(); return; }
    if (g.mosso) { ultimoTocco = null; return; }
    const s = stato.sel;
    if (!s) { ultimoTocco = null; toccoLibero(g); return; }
    if (s.tipo === 'apertura') { if ((g.porta?.gia || A.inGioco) && infoAp(s.o.tipo).apribile) apriChiudi(s.o); return; }
    if (s.tipo === 'tracciato' && s.punti) { if (doppioTocco(g) && g.spostaTr) { aggiungiPuntoTracciato(s.o, g.ultimo); N.opzioni(); } return; }
    if (doppioTocco(g)) modificaCompleta();
  },
  esci() { ultimoTocco = null; },
  tasti: {
    Delete: () => {
      const s = stato.sel;
      if (s?.tipo === 'tracciato' && s.punti) { if (s.vertice != null) togliPuntoTracciato(); else if (s.seg != null) togliTrattoTracciato(); return; }
      if (s?.tipo === 'apertura') { if (!sc().livelli.strutture?.bloccato) N.modifica(() => { sc().aperture = sc().aperture.filter(a => a !== s.o); stato.sel = null; segna('muri'); }); return; }
      if (s?.tipo === 'oggetto' && sc().livelli.oggetti?.bloccato) return;
      if (s?.tipo === 'oggetto') N.modifica(() => { sc().oggetti = sc().oggetti.filter(x => x !== s.o); stato.sel = null; });
      if (s?.tipo === 'pedina') N.modifica(() => { sc().pedine = sc().pedine.filter(x => x !== s.o); allineaSeguaci(sc()); stato.sel = null; stato.ruota = null; });
      if (s?.tipo === 'tracciato') N.modifica(() => { sc().tracciati = sc().tracciati.filter(x => x !== s.o); stato.sel = null; segna('tracciati'); });
      if (s?.tipo === 'muro') N.modifica(() => { sc().muri = sc().muri.filter(x => x !== s.muro); sc().aperture = sc().aperture.filter(a => a.muro !== s.muro.id); stato.sel = null; segna('muri'); });
    },
    Escape: () => { const s = stato.sel; if (s?.punti) s.punti = false; else if (stato.completa) stato.completa = false; else stato.sel = null; },
    Enter: () => { const s = stato.sel; if (s?.punti) s.punti = false; else if (s) modificaCompleta(); },
  },
  opzioni(add) {
    const s = stato.sel, tutto = !!stato.completa;
    if (stato.sostituisci && stato.sostituisci.o !== s?.o) stato.sostituisci = null;
    // appena posato: un tasto per metterne subito un altro uguale (o si sceglie nel cassetto)
    const posaAncora = stato.ritornoA ? bottone('<i data-icona="piu" class="mini"></i> Posa ancora', false, () => N.tornaAPosare(), 'Torna a posare: tocca la mappa per metterne un altro') : null;
    if (posaAncora && s?.tipo !== 'pedina' && !(s?.tipo === 'oggetto' && tutto)) add(posaAncora);
    const altro = () => bottone('Altro…', false, () => { stato.completa = true; N.opzioni(); }, 'Tutte le opzioni (anche con un doppio tocco)');
    const elimina = (t = 'Elimina') => bottone(t, false, () => seleziona.tasti.Delete());
    const togli = () => bottone('Togli', false, () => N.modifica(() => { s.o.x = null; s.o.y = null; stato.sel = null; }), 'Togli dalla mappa: resta tra le pedine fuori mappa, pronta da rimettere');
    if (!s) {
      // senza niente di scelto la scheda resta chiusa: compare solo per le pedine ancora fuori dalla mappa
      if (!opzioniFuoriMappa(add)) fuoriMappa(add);
      return;
    }
    if (s.tipo === 'pedina') {
      const prima = [posaAncora, campoNome(s.o), ...bottoniRotazione(s.o)].filter(Boolean);
      if (!tutto) { add(...prima, ...bottoniSostituisci(s.o, true), togli(), elimina(), altro()); return; }
      // Scheda completa, una cosa per riga (FEDERICO 14/12): nome e giro, taglia, categoria, schieramento, giocatori, togli.
      const sch = schedaDi(s.o.ritratto);
      add(riga(...prima, etichetta(`${s.o.dir || 0}°`)), sch ? riga(etichetta(testoScheda(sch))) : null, rigaTaglia(s.o), rigaCategoria(s.o), rigaSchieramento(s.o), rigaVisibile(s.o), riga(etichetta('Palette:'), ...bottoniSostituisci(s.o, true)), riga(togli(), elimina()));
      return;
    }
    if (s.tipo === 'tracciato' && s.punti) {
      add(etichetta('Punti del tracciato'));
      if (s.vertice != null && s.o.punti.length > 2) add(bottone('Togli punto', false, togliPuntoTracciato, 'Toglie solo il punto scelto (tasto Canc)'));
      if (s.seg != null) add(bottone('Togli tratto', false, togliTrattoTracciato, 'Toglie solo il tratto scelto: il tracciato si divide in due (tasto Canc)'));
      if (s.vertice == null && s.seg == null) add(etichetta('Tocca un punto o un tratto.'));
      add(bottone('Fine', true, () => { s.punti = false; N.opzioni(); N.ridisegna(); }));
      return;
    }
    if (s.tipo === 'muro' || s.tipo === 'tracciato') {
      const nome = s.tipo === 'muro' ? `Muro di ${(MATERIALI.find(x => x.id === s.muro.materiale)?.nome || 'pietra').toLowerCase()}` : (TRACCIATI.find(x => x.tipo === s.o.tipo)?.nome || 'Tracciato');
      add(etichetta(nome), bottone('Modifica', false, modificaCompleta, s.tipo === 'muro' ? 'Vertici, materiale e spessore (anche con un doppio tocco)' : 'Sposta i punti del tracciato (anche con un doppio tocco)'),
        ...bottoniStrato(s.o, s.tipo, s.tipo === 'muro' ? 'il muro' : 'il tracciato'), elimina());
      return;
    }
    if (s.tipo === 'apertura') {
      const ap = s.o, info = infoAp(ap.tipo);
      add(etichetta(info.nome));
      if (info.apribile) add(bottone(ap.aperta ? 'Chiudi' : 'Apri', true, () => { apriChiudi(ap); N.opzioni(); N.ridisegna(); }, 'Oppure tocca di nuovo la porta'));
      if (!A.inGioco) add(...bottoniPassaggio(ap, 'apertura', !!sc().livelli.strutture?.bloccato));
      if (!sc().livelli.strutture?.bloccato) add(bottone('Gira', false, () => N.modifica(() => { ap.verso = -(ap.verso || 1); segna('muri'); }), 'Cambia il verso in cui si apre'), elimina());
      return;
    }
    const ob = s.o, iob = infoOgg(ob.tipo), fisso = !!sc().livelli.oggetti?.bloccato;
    // luci: accesa o spenta; scale e botole: si va al piano collegato
    const speciali = [];
    if (haLuce(ob)) speciali.push(bottone(ob.spenta ? 'Spenta' : 'Accesa', !ob.spenta, () => N.modifica(() => { if (ob.spenta) delete ob.spenta; else ob.spenta = true; }), 'Accendi o spegni questa luce'));
    speciali.push(bottone(haLuce(ob) ? 'Regola luce' : 'Dai luce', false, () => regolaLuce(ob), 'Tipo, colore, raggio e movimento della luce di questo oggetto'));
    if (versoDi(ob)) speciali.push(bottone(versoDi(ob) > 0 ? 'Sali' : 'Scendi', false, () => passaggioSotto({ x: ob.x, y: ob.y }), 'Vai al piano collegato'),
      ...(ob.collega || fisso ? [] : [bottone(versoDi(ob) > 0 ? 'Porta su' : 'Porta giù', false, () => N.modifica(() => { ob.verso = -versoDi(ob); }), 'Cambia dove porta: al piano sopra o a quello sotto')]));
    if (!A.inGioco) speciali.push(...bottoniPassaggio(ob, 'oggetto', fisso));
    // Interazioni (FEDERICO 22-24/12): col tocco sull'oggetto. In gioco stanno davanti a tutto; nell'officina si aprono
    // dal tasto "Interazioni" (barretta) o dalla riga in "Altro…". Per ora solo il menù: gli effetti arriveranno dopo.
    if (stato.interazioni && stato.interazioni !== ob) stato.interazioni = null;
    if (A.inGioco || fisso || stato.interazioni === ob) {
      add(etichetta(iob?.nome || ob.tipo), ...bottoniInterazioni(ob));
      if (stato.interazioni === ob) add(bottone('Chiudi', false, () => { stato.interazioni = null; N.opzioni(); }));
      else add(sep(), ...speciali);
      return;
    }
    if (!tutto) {
      add(etichetta(iob?.nome || ob.tipo), bottone('Interazioni', false, () => { stato.interazioni = ob; N.opzioni(); }, 'Spacca, Sposta, Indaga, Raccogli, Percezione'), ...speciali, ...bottoniMisura(ob), sep(),
        bottone('Ruota', false, () => N.modifica(() => { ob.rot = ((ob.rot || 0) + 45) % 360; }), 'Ruota di 45°'), ...bottoniSpecchio(ob),
        bottone('Duplica', false, () => N.modifica(() => duplica(ob))), ...bottoniSostituisci(ob, false), elimina(), altro());
      return;
    }
    const salvata = scalaSalvata(ob.tipo);
    add(riga(posaAncora, el('b', iob?.nome || ob.tipo, { className: 'etichetta nome-ogg' }), ...speciali),
      riga(etichetta('Misura:'), ...bottoniMisura(ob), bottone(salvata ? 'Torna alla salvata' : '100%', false, () => N.modifica(() => { ob.scala = salvata || 1; }), salvata ? 'Riporta l’oggetto alla misura salvata' : 'Misura del disegno')),
      riga(etichetta('Giro:'), bottone('Ruota 45°', false, () => N.modifica(() => { ob.rot = ((ob.rot || 0) + 45) % 360; })), etichetta(`${ob.rot || 0}°`), ...bottoniSpecchio(ob)),
      riga(etichetta('Copie:'), bottone('Duplica', false, () => N.modifica(() => duplica(ob))),
        bottone('Copia sparsa ×5', false, () => N.modifica(() => { const n = spargi(ob, 2.2, ob.tipo, 5); N.avviso(n ? `Aggiunte ${n} copie intorno.` : 'Non c’è spazio libero intorno.'); }))),
      riga(etichetta('Interazioni:'), ...bottoniInterazioni(ob)),
      riga(etichetta('Palette:'), ...bottoniSostituisci(ob, false)),
      riga(etichetta('Aspetto:'), bottone('Ombra', ob.ombra === true, () => N.modifica(() => { if (ob.ombra === true) delete ob.ombra; else ob.ombra = true; }), 'Accende o spegne l’ombra di questo oggetto sul terreno (spenta di base)'),
        ...bottoniStrato(ob, 'oggetto', 'l’oggetto')),
      riga(elimina()),
      riga(etichetta('Regolazioni:'), bottone('Segnala bug', false, () => N.segnalaBug?.([ob.tipo], ob), 'Manda le informazioni di questo oggetto per correggerlo'),
        bottone('Elimina dall’Atelier', false, () => N.eliminaDallAtelier?.([ob.tipo]), 'Se è un oggetto superfluo: sparisce dal cassetto (quelli già posati restano finché non li cancelli)')));
  },
};
// Interazioni con gli oggetti: per ora solo le voci, gli effetti (prove, esiti, oggetti rotti o raccolti) si decideranno.
export const INTERAZIONI = [
  ['spacca', 'Spacca', 'Prova a romperlo'], ['sposta', 'Sposta', 'Prova a spostarlo'], ['indaga', 'Indaga', 'Esaminalo da vicino'],
  ['raccogli', 'Raccogli', 'Prendilo con sé'], ['percezione', 'Percezione', 'Nota qualcosa di nascosto?'],
];
function bottoniInterazioni(ob) {
  const nome = (infoOgg(ob.tipo)?.nome || ob.tipo).toLowerCase();
  return INTERAZIONI.map(([id, n, aiuto]) => bottone(`<i data-icona="${id}" class="mini"></i> ${n}`, false, () => N.avviso(`${n}: ${nome}. Gli effetti di questa interazione arriveranno presto.`), aiuto));
}

// Palette (FEDERICO 16-17/12): "Sostituisci" cambia l'oggetto (o il ritratto della pedina) con un altro scelto nel
// cassetto, tenendo posto, misura, giro, specchio, luce e ombra. "Tutti uguali" cambia insieme tutti quelli dello stesso
// tipo nella mappa. La scelta la fa il cassetto (js/cassetto.js, stato.sostituisci).
function bottoniSostituisci(o, pedina) {
  const st = stato.sostituisci?.o === o ? stato.sostituisci : null, chiave = pedina ? 'ritratto' : 'tipo';
  const uguali = (pedina ? sc().pedine : sc().oggetti).filter(x => x[chiave] && x[chiave] === o[chiave]).length;
  const out = [bottone(st ? 'Scegli nel cassetto…' : 'Sostituisci', !!st, () => { stato.sostituisci = st ? null : { o, pedina, tutti: false }; N.opzioni(); N.ridisegna(); }, pedina ? 'Cambia questa pedina con un’altra creatura scelta nel cassetto, tenendo nome, taglia e giro' : 'Cambia l’oggetto con un altro scelto nel cassetto, tenendo posto, misura e giro')];
  if (st && uguali > 1) out.push(bottone(`Tutti uguali (${uguali})`, st.tutti, () => { st.tutti = !st.tutti; N.opzioni(); }, 'Cambia insieme tutti quelli uguali nella mappa'));
  return out;
}
N.sostituisciCon = k => {
  const st = stato.sostituisci; if (!st) return false;
  const chiave = st.pedina ? 'ritratto' : 'tipo', vecchio = st.o[chiave], lista = st.pedina ? sc().pedine : sc().oggetti;
  const quali = st.tutti && vecchio ? lista.filter(x => x[chiave] === vecchio) : [st.o];
  N.modifica(() => { for (const x of quali) x[chiave] = k || undefined; });
  stato.sostituisci = null;
  N.avviso(quali.length > 1 ? `Sostituiti ${quali.length}.` : 'Sostituito.');
  return true;
};

// Misura dell'oggetto: − e + a passi dell'1% (FEDERICO 15/12, prima 5%) e "Salva dimensione", che vale per tutti quelli
// che si posano dopo. Accanto alla percentuale la misura vera (1 casella = 1,5 m), per confrontarla col manichino.
export const metriDi = (tipo, scala = 1) => (infoOgg(tipo)?.dim || 1) * scala * 1.5;
export const metri = m => m < 1 ? `${Math.round(m * 100)} cm` : `${m.toFixed(2).replace('.', ',')} m`;
function bottoniMisura(ob) {
  const s = ob.scala || 1, salvata = scalaSalvata(ob.tipo), uguale = salvata != null && Math.abs(salvata - s) < .001;
  const passo = d => () => N.modifica(() => { ob.scala = +Math.max(.05, Math.min(6, s + d)).toFixed(3); });
  return [bottone('−', false, passo(-.01), 'Più piccolo dell’1%'), etichetta(`${Math.round(s * 100)}% · ${metri(metriDi(ob.tipo, s))}`), bottone('+', false, passo(.01), 'Più grande dell’1%'),
    bottone(uguale ? '✓ Dimensione salvata' : 'Salva dimensione', uguale, () => { salvaScala(ob.tipo, s); N.avviso(`D’ora in poi ${(infoOgg(ob.tipo)?.nome || ob.tipo).toLowerCase()} si posa a questa misura.`); N.opzioni(); }, 'Tutti quelli che poserai dopo avranno questa misura (si può risalvare quando vuoi)')];
}
// Specchia (FEDERICO 15/12: scale e oggetti con la prospettiva da un lato solo). Si salva come o.specchio = disegno
// ribaltato destra-sinistra prima della rotazione; il giro si corregge perché il ribaltamento sia come si vede sullo schermo:
// orizzontale = specchio + giro −θ, verticale = specchio + giro 180°−θ. Così "Ruota" continua a girare nello stesso verso.
function specchia(ob, verticale) {
  N.modifica(() => { ob.rot = ((verticale ? 180 : 360) - (ob.rot || 0) + 360) % 360; if (ob.specchio) delete ob.specchio; else ob.specchio = true; });
}
const bottoniSpecchio = ob => [bottone('Specchia ↔', false, () => specchia(ob, false), 'Ribalta destra-sinistra'),
  bottone('Specchia ↕', false, () => specchia(ob, true), 'Ribalta sopra-sotto')];
function duplica(ob) { const c = { ...nuovoOggetto(ob.tipo, ob.x + .6, ob.y + .4), ...(opz.variazioni ? {} : { rot: ob.rot, scala: ob.scala, ...(ob.specchio ? { specchio: true } : {}) }) }; sc().oggetti.push(c); stato.sel = { tipo: 'oggetto', o: c }; }
function apriChiudi(ap) { N.modifica(() => { ap.aperta = !ap.aperta; segna('muri'); }); }
// luci anche a mappa fissata (in gioco gli oggetti sono bloccati, ma le luci si accendono e spengono)
const fonteSotto = p => [...sc().oggetti].reverse().find(o => haLuce(o) && Math.hypot(o.x - p.x, o.y - p.y) < .5) || null;
function trattoVicino(t, p) {
  let best = null;
  for (let i = 0; i < t.punti.length - 1; i++) { const q = suSegmento(p, { x: t.punti[i][0], y: t.punti[i][1] }, { x: t.punti[i + 1][0], y: t.punti[i + 1][1] }); if (!best || q.d < best.d) best = { i, d: q.d }; }
  return best?.i ?? null;
}
// Toglie un solo tratto: il tracciato si divide in due pezzi (quelli di un punto solo spariscono).
function togliTrattoTracciato() {
  const s = stato.sel, t = s?.o, i = s?.seg; if (i == null) return;
  N.modifica(() => {
    const pezzi = [t.punti.slice(0, i + 1), t.punti.slice(i + 1)].filter(x => x.length >= 2);
    const nuovi = pezzi.map((pts, j) => j === 0 ? Object.assign(t, { punti: pts }) : { ...structuredClone(t), id: uid(), punti: pts });
    const l = sc().tracciati; l.splice(l.indexOf(t), 1, ...nuovi);
    stato.sel = nuovi.length ? { tipo: 'tracciato', o: nuovi[0], punti: true, vertice: null, seg: null } : null;
    segna('tracciati');
  });
}
function togliPuntoTracciato() {
  const s = stato.sel; if (s?.vertice == null || s.o.punti.length <= 2) return;
  N.modifica(() => { s.o.punti.splice(s.vertice, 1); s.vertice = null; segna('tracciati'); });
}

// ---------- Strati: porta avanti / manda dietro ----------
// Oggetti, muri e tracciati (sentieri, muretti, staccionate) stanno in un unico ordine sopra il suolo.
// Porta avanti (verso = 1) o manda dietro (verso = -1) scavalca il primo elemento che si sovrappone:
// l'elemento prende uno strato a metà tra quello scavalcato e il successivo.
const RANGO = { tracciato: 0, muro: 1, oggetto: 2 };
function elementiInOrdine() {
  const l = [];
  sc().tracciati.forEach((o, i) => l.push({ tipo: 'tracciato', o, i }));
  sc().muri.forEach((o, i) => l.push({ tipo: 'muro', o, i }));
  sc().oggetti.forEach((o, i) => l.push({ tipo: 'oggetto', o, i }));
  for (const e of l) e.s = stratoDi(e.o, e.tipo);
  return l.sort((a, b) => a.s - b.s || RANGO[a.tipo] - RANGO[b.tipo] || a.i - b.i);
}
// forma in caselle: cerchio (oggetti) o tratti con mezza larghezza (muri, tracciati)
function forma(e) {
  if (e.tipo === 'oggetto') return { c: { x: e.o.x, y: e.o.y }, r: raggioOggetto(e.o) / CELLA * .9 };
  const pts = e.o.punti.map(v => ({ x: v[0], y: v[1] })), seg = [];
  for (let i = 0; i < pts.length - 1; i++) seg.push([pts[i], pts[i + 1]]);
  if (e.tipo === 'muro' && e.o.chiuso && pts.length > 2) seg.push([pts.at(-1), pts[0]]);
  return { seg, r: (e.tipo === 'muro' ? (e.o.spessore || .25) : (e.o.larghezza || 1)) / 2 };
}
const incrocia = (a, b, c, d) => { const x = (p, q, r) => (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x); return x(a, b, c) * x(a, b, d) < 0 && x(c, d, a) * x(c, d, b) < 0; };
const traSegmenti = ([a, b], [c, d]) => incrocia(a, b, c, d) ? 0 : Math.min(suSegmento(a, c, d).d, suSegmento(b, c, d).d, suSegmento(c, a, b).d, suSegmento(d, a, b).d);
function siToccano(e1, e2) {
  const A1 = forma(e1), B = forma(e2);
  let d;
  if (A1.c && B.c) d = dist(A1.c, B.c);
  else if (A1.c || B.c) { const c = A1.c || B.c, s = A1.seg || B.seg; d = Math.min(...s.map(([a, b]) => suSegmento(c, a, b).d)); }
  else { d = Infinity; for (const s1 of A1.seg) for (const s2 of B.seg) { d = Math.min(d, traSegmenti(s1, s2)); if (!d) break; } }
  return d < A1.r + B.r;
}
function scavalca(ob, verso, tipo = 'oggetto') {
  const ordine = elementiInOrdine(), io = ordine.find(e => e.o === ob);
  let j = ordine.indexOf(io) + verso;
  while (j >= 0 && j < ordine.length && !siToccano(io, ordine[j])) j += verso;
  if (j < 0 || j >= ordine.length) return false;
  const sA = ordine[j].s, oltre = ordine.filter(e => e !== io && (verso > 0 ? e.s > sA : e.s < sA)).map(e => e.s);
  const limite = oltre.length ? (verso > 0 ? Math.min(...oltre) : Math.max(...oltre)) : (verso > 0 ? sA + 20 : 0);
  N.modifica(() => { ob.strato = Math.round((sA + limite) / 2 * 1e4) / 1e4; delete ob.piano; if (tipo !== 'oggetto') segna(tipo === 'muro' ? 'muri' : 'tracciati'); });
  const e = ordine[j], chi = e.tipo === 'muro' ? 'il muro' : e.tipo === 'tracciato' ? (TRACCIATI.find(x => x.tipo === e.o.tipo)?.nome || 'il tracciato').toLowerCase() : (infoOgg(e.o.tipo)?.nome || e.o.tipo).toLowerCase();
  N.avviso(`${verso > 0 ? 'Ora sta sopra' : 'Ora sta sotto'}: ${chi}. Premi ancora per scavalcare il successivo.`);
  return true;
}
const bottoniStrato = (o, tipo, nome) => [
  bottone('Porta avanti', false, () => { if (!scavalca(o, 1, tipo)) N.avviso('Non c’è niente sopra da scavalcare: è già davanti.'); }, `Mette ${nome} sopra quello che tocca`),
  bottone('Manda dietro', false, () => { if (!scavalca(o, -1, tipo)) N.avviso('Non c’è niente sotto: è già dietro a tutto (il suolo resta sempre sotto).'); }, `Mette ${nome} sotto quello che tocca`),
];
function tracciatoVicino(p) {
  let best = null;
  for (const t of sc().tracciati) for (let i = 0; i < t.punti.length - 1; i++) { const q = suSegmento(p, { x: t.punti[i][0], y: t.punti[i][1] }, { x: t.punti[i + 1][0], y: t.punti[i + 1][1] }); if (q.d < (t.larghezza || 1) / 2 + .15 && (!best || q.d < best.d)) best = { t, d: q.d }; }
  return best?.t || null;
}

// ---------- Pedine ----------
// Primo tocco: posa la pedina (o prende e trascina una già messa). Secondo tocco sulla pedina scelta:
// si apre il quadrante di rotazione. Terzo tocco: fissa la direzione in cui guarda (p.dir, gradi da 0 = su, senso orario).
// Campo per dare un nome alla pedina: si salva quando si preme Invio o si esce dal campo.
function campoNome(d) {
  const i = document.createElement('input');
  i.type = 'text'; i.className = 'campo-nome'; i.value = d.nome || ''; i.placeholder = 'Nome della pedina'; i.maxLength = 40; i.title = 'Nome della pedina';
  i.onkeydown = e => { if (e.key === 'Enter' || e.key === 'Escape') { if (e.key === 'Escape') i.value = d.nome || ''; i.blur(); } };
  i.onchange = () => { const n = i.value.trim(); if (n && n !== d.nome) N.modifica(() => { d.nome = n; }); };
  if (stato.nomina === d) { stato.nomina = null; requestAnimationFrame(() => { i.focus(); i.select(); }); }
  return i;
}
// La mosca di Orvandolo: piccina, si attacca alla pedina toccata (o al personaggio più vicino) e la segue sempre.
function posaSeguace(c, p, g) {
  const vicine = sc().pedine.filter(q => !q.mini && q.x != null), dist2 = q => (q.x + (q.taglia || 1) / 2 - p.x) ** 2 + (q.y + (q.taglia || 1) / 2 - p.y) ** 2;
  const t = pedinaNormaleSotto(p) || vicine.filter(q => q.tipo === 'giocatore').sort((a, b) => dist2(a) - dist2(b))[0] || null;
  const x = Math.floor(p.x), y = Math.floor(p.y);
  if (!t && !dentro(x, y)) return;
  const nuova = { id: uid(), nome: c.nome, tipo: 'creatura', categoria: 'nd', ritratto: c.tipo, x, y, taglia: 1, dir: 0, mini: true, segue: t ? t.id : null };
  sc().pedine.push(nuova); allineaSeguaci(sc());
  stato.sel = { tipo: 'pedina', o: nuova }; stato.creatura = null; g.presa = null; g.pan = true; g.posato = stato.sel; N.opzioni();
  if (t) N.avviso(`${c.nome} segue ${t.nome}. Trascinala su un'altra pedina per cambiare chi segue.`);
}
// Opzioni della pedina piccina: chi segue, oppure libera.
function opzioniMini(add, d) {
  add(campoNome(d), sep(), etichetta('Segue:'));
  const altre = sc().pedine.filter(q => !q.mini && q.x != null).sort((a, b) => (b.tipo === 'giocatore') - (a.tipo === 'giocatore'));
  altre.forEach(q => add(bottone(q.nome || '?', d.segue === q.id, () => N.modifica(() => { d.segue = q.id; allineaSeguaci(sc()); }))));
  add(bottone('Nessuno (libera)', !d.segue, () => N.modifica(() => { d.segue = null; }), 'La mosca resta ferma dove si trova e si sposta a mano'), sep(),
    bottone('Togli', false, () => N.modifica(() => { d.x = null; d.y = null; d.segue = null; stato.sel = null; }), 'Togli dalla mappa (resta tra le pedine fuori mappa)'),
    bottone('Elimina', false, () => pedine.tasti.Delete()));
}
// Categoria della pedina (PG, PNG, Creatura) e, a parte, schieramento (alleato o nemico).
// Appena posata la pedina non ha né l'una né l'altro: contorno neutro, si decide dopo (FEDERICO 14/12).
// Il colore del contorno segue la categoria finché non se ne sceglie un altro.
const TITOLI_CAT = { pg: 'Personaggio dei giocatori: vede la mappa, scopre la nebbia', png: 'Personaggio non giocante', mostro: 'Creatura: mostri, animali, bestie' };
// Una riga della scheda: su PC sta da sola, sul telefono è un gruppo nella barra che scorre.
const riga = (...n) => { const r = el('div', null, { className: 'riga-opz' }); r.append(...n.filter(Boolean)); return r; };
// Taglie: Minuscola occupa ¼ di casella (quattro per casella), Piccola ½ (FEDERICO 14/12), poi 1, 2×2, 3×3, 4×4, 6×6.
const TAGLIE = [[.5, 'Minuscola ¼'], [.71, 'Piccola ½'], [1, 'Media'], [2, 'Grande'], [3, 'Enorme'], [4, 'Mastodontica'], [6, 'Gargantuesca']];
const cambiaTaglia = (d, t) => {
  const c = { x: d.x + (d.taglia || 1) / 2, y: d.y + (d.taglia || 1) / 2 }, q = agganciaPedina(c.x, c.y, t);
  if (!dentro(Math.floor(q.x), Math.floor(q.y)) || !dentro(Math.floor(q.x + t - .01), Math.floor(q.y + t - .01))) { N.avviso('Non c’è spazio: avvicinala al centro della mappa.'); return; }
  d.taglia = t; d.x = q.x; d.y = q.y; allineaSeguaci(sc());
};
const rigaTaglia = d => {
  const t = d.taglia || 1, salvata = tagliaSalvata(d.ritratto), uguale = salvata === t;
  return riga(etichetta('Taglia:'), ...TAGLIE.map(([v, n]) => bottone(n, Math.abs(t - v) < .01, () => N.modifica(() => cambiaTaglia(d, v)))),
    d.ritratto ? bottone(uguale ? '✓ Taglia salvata' : 'Salva taglia', uguale, () => { salvaTaglia(d.ritratto, t); N.avviso(`D’ora in poi questa creatura si posa ${TAGLIE.find(([v]) => Math.abs(v - t) < .01)?.[1].replace(/ .*/, '').toLowerCase() || 'a questa taglia'}.`); N.opzioni(); }, 'Ogni volta che poserai questa creatura avrà questa taglia (si può cambiare e risalvare)') : null);
};
const rigaCategoria = d => riga(etichetta('Categoria:'), ...CATEGORIE.map(([c, nome]) => bottone(nome, categoriaDi(d) === c, () => N.modifica(() => { if (categoriaDi(d) === c) { d.categoria = 'nd'; d.tipo = 'creatura'; delete d.colore; } else cambiaCategoria(d, c); }), TITOLI_CAT[c] + ' (tocca di nuovo per lasciarla da definire)')));
// Nascosta: non compare sullo Schermo dei giocatori (mostri invisibili, agguati); il master la vede in trasparenza.
const rigaVisibile = d => riga(etichetta('Ai giocatori:'), bottone('Visibile', !d.nascosta, () => N.modifica(() => { delete d.nascosta; })), bottone('Nascosta', !!d.nascosta, () => N.modifica(() => { d.nascosta = true; }), 'Non compare sullo Schermo: per mostri invisibili o in agguato'));
const rigaSchieramento = d => riga(etichetta('È:'), ...SCHIERAMENTI.map(([z, nome]) => bottone(nome, d.schieramento === z, () => N.modifica(() => { if (d.schieramento === z) delete d.schieramento; else d.schieramento = z; }), `${nome} del gruppo (tocca di nuovo per lasciarlo da decidere)`)));
// Filtro: quali pedine mostrare nell'officina (lo Schermo dei giocatori non cambia).
function filtroCategorie() {
  return [etichetta('Mostra:'), ...CATEGORIE.map(([c, nome]) => bottone(c === 'mostro' ? 'Creature' : nome, filtroPedine[c] !== false, () => {
    cambiaFiltroPedine(c, filtroPedine[c] === false);
    if (stato.sel?.tipo === 'pedina' && pedinaFiltrata(stato.sel.o, stato)) stato.sel = null;
    N.opzioni(); N.ridisegna();
  }, 'Mostra o nascondi queste pedine mentre lavori'))];
}
// Pedina già al posto dove se ne poserebbe una nuova: col tocco basta che il centro della nuova cada dentro
// una pedina visibile; trascinandola dal cassetto conta solo se finirebbe esattamente sopra.
function giaQui(x, y, t, esatta) {
  const cx = x + t / 2, cy = y + t / 2;
  return [...sc().pedine].reverse().find(d => !d.mini && d.x != null && !pedinaFiltrata(d, stato) && (esatta
    ? Math.abs(d.x - x) < .01 && Math.abs(d.y - y) < .01 && Math.abs((d.taglia || 1) - t) < .01
    : cx > d.x && cy > d.y && cx < d.x + (d.taglia || 1) && cy < d.y + (d.taglia || 1))) || null;
}
const TAVOLOZZA_PEDINE = ['#3d8bff', '#e0443a', '#3fbf6a', '#f0c040', '#a66bff', '#ff8a3d', '#34d0d8', '#f4f0e6'];
const pedine = {
  nome: 'Pedine', livello: 'pedine',
  inizio(p, g) {
    if (stato.ruota && !g.daCassetto) { g.ruota = stato.ruota; if (!vicinoAlCentro(g.ruota, p)) g.ruota.dir = dirVerso(g.ruota, p); return; }
    if (presaRotazionePedina(p, g)) return;
    const d = pedinaSotto(p);
    if (d && !d.mini && stato.creatura?.segue && !stato.ritrattoPer) { posaSeguace(stato.creatura, p, g); return; }
    // trascinata dal cassetto si posa sempre, anche sopra un'altra pedina
    // una pedina già messa: si prende (e si trascina), poi si passa a Seleziona come dopo una posa
    if (d && !g.daCassetto) { stato.sel = { tipo: 'pedina', o: d }; g.presa = { dx: d.x - p.x, dy: d.y - p.y }; g.posato = stato.sel; N.opzioni(); return; }
    if (stato.piazza) { seleziona.inizio(p, g); g.presa = null; return; }
    const c = stato.creatura;
    if (!c) { g.pan = true; stato.sel = null; N.opzioni(); return; }
    if (c.segue) { posaSeguace(c, p, g); return; }
    const t = tagliaSalvata(c.tipo) || c.taglia || 1, { x, y } = agganciaPedina(p.x, p.y, t); // taglia salvata con "Salva taglia"
    if (!pedinaDentro(x, y, t)) return;
    // Niente pedine doppie: se lì c'è già una pedina (tocco un po' fuori dal ritratto, o trascinata proprio sopra),
    // si sceglie quella invece di posarne un'altra identica sopra (FEDERICO 15/12).
    const gia = giaQui(x, y, t, g.daCassetto);
    if (gia) { stato.sel = { tipo: 'pedina', o: gia }; g.presa = g.daCassetto ? null : { dx: gia.x - p.x, dy: gia.y - p.y }; g.posato = stato.sel; N.avviso('Qui c’è già una pedina: l’ho scelta invece di metterne un’altra sopra.'); N.opzioni(); return; }
    const stessi = sc().pedine.filter(q => (q.ritratto || '') === c.tipo && q.nome.startsWith(c.nome.replace(/\s*\(.*\)$/, ''))).length;
    const nomeBreve = c.nome.replace(/\s*\(.*\)$/, ''), nuova = { id: uid(), nome: stessi ? `${nomeBreve} ${stessi + 1}` : nomeBreve, tipo: 'creatura', categoria: 'nd', x, y, taglia: t, dir: 0 };
    if (c.tipo) nuova.ritratto = c.tipo; else stato.nomina = nuova; // personaggio: si scrive subito il nome
    sc().pedine.push(nuova); stato.sel = { tipo: 'pedina', o: nuova }; g.presa = { dx: x - p.x, dy: y - p.y }; g.posato = stato.sel; N.opzioni();
  },
  muovi(p, g) {
    if (g.maniglia === 'dir') { const o = stato.sel.o; if (!vicinoAlCentro(o, p)) o.dir = dirVerso(o, p); return; }
    if (g.ruota) { if (!vicinoAlCentro(g.ruota, p)) g.ruota.dir = dirVerso(g.ruota, p); return; }
    if (g.presa && stato.sel?.tipo === 'pedina') seleziona.muovi(p, g);
  },
  fine(g) {
    if (g.maniglia) { N.opzioni(); return; }
    if (g.ruota) { stato.ruota = null; N.opzioni(); return; }            // terzo tocco: direzione fissata
  },
  cursore(p) { stato.cursore = null; if (stato.ruota && !vicinoAlCentro(stato.ruota, p)) stato.ruota.dir = dirVerso(stato.ruota, p); },
  esci() { stato.ruota = null; },
  tasti: {
    Delete: () => { const s = stato.sel; if (s?.tipo === 'pedina') N.modifica(() => { sc().pedine = sc().pedine.filter(x => x !== s.o); allineaSeguaci(sc()); stato.sel = null; stato.ruota = null; }); },
    Escape: () => { stato.ruota = null; stato.sel = null; },
    Enter: () => { stato.ruota = null; },
  },
  opzioni(add) {
    const s = stato.sel;
    if (stato.ritrattoPer && s?.o !== stato.ritrattoPer) stato.ritrattoPer = null;
    if (stato.ruota) {
      add(etichetta(`Gira ${stato.ruota.nome}: tocca la direzione in cui guarda.`), bottone('Fissa', true, () => { stato.ruota = null; N.opzioni(); N.ridisegna(); }));
      return;
    }
    if (s?.tipo === 'pedina' && s.o.mini) { opzioniMini(add, s.o); return; }
    if (s?.tipo === 'pedina') {
      const d = s.o;
      add(riga(campoNome(d), bottone(stato.ritrattoPer === d ? 'Scegli nel cassetto…' : 'Cambia ritratto', stato.ritrattoPer === d, () => { stato.ritrattoPer = stato.ritrattoPer === d ? null : d; N.opzioni(); }, 'Scegli un eroe o una creatura nel cassetto per questa pedina')),
        riga(etichetta('Giro:'), ...bottoniRotazione(d), etichetta(`${d.dir || 0}°`), bottone('Ruota 360°', false, () => { stato.ruota = d; N.opzioni(); N.ridisegna(); }, 'Poi tocca la direzione in cui guarda (oppure trascina il pallino d’oro)')),
        riga(etichetta('Contorno:'), sceltaColore(colorePedina(d), TAVOLOZZA_PEDINE, c => N.modifica(() => { d.colore = c; }))),
        rigaTaglia(d), rigaCategoria(d), rigaSchieramento(d), rigaVisibile(d));
      add(riga(bottone('Togli', false, () => N.modifica(() => { d.x = null; d.y = null; stato.sel = null; }), 'Togli dalla mappa (resta tra le pedine fuori mappa)'),
        bottone('Elimina', false, () => pedine.tasti.Delete())));
      return;
    }
    if (opzioniFuoriMappa(add)) return;
    add(...filtroCategorie(), sep());
    add(etichetta(stato.creatura ? `Tocca la mappa per mettere: ${stato.creatura.nome}. Per girarla: trascina il pallino d’oro, oppure tocca di nuovo la pedina e poi la direzione.` : 'Scegli una creatura nel cassetto, poi tocca la mappa.'));
    if (sc().pedine.some(d => d.x == null)) add(sep());
    fuoriMappa(add);
  },
};
// Pedine tolte dalla mappa: si toccano per rimetterle, oppure si eliminano (una o tutte).
function fuoriMappa(add) {
  const fuori = sc().pedine.filter(d => d.x == null);
  if (!fuori.length) return;
  add(etichetta('Fuori mappa:')); fuori.forEach(d => add(bottone(d.nome || '?', false, () => { stato.piazza = d; N.opzioni(); }, 'Tocca per rimetterla sulla mappa o eliminarla')));
  add(bottone(fuori.length > 1 ? 'Elimina tutte' : 'Elimina', false, () => N.modifica(() => { sc().pedine = sc().pedine.filter(d => d.x != null); allineaSeguaci(sc()); stato.piazza = null; }), 'Elimina le pedine fuori mappa (si può annullare)'));
}
function opzioniFuoriMappa(add) {
  const d = stato.piazza;
  if (!d) return false;
  if (!sc().pedine.includes(d) || d.x != null) { stato.piazza = null; return false; }
  add(etichetta(`Tocca la casella dove mettere ${d.nome}.`), bottone('Annulla', false, () => { stato.piazza = null; N.opzioni(); }),
    bottone('Elimina', false, () => N.modifica(() => { sc().pedine = sc().pedine.filter(x => x !== d); allineaSeguaci(sc()); stato.piazza = null; }), `Elimina ${d.nome} per sempre (si può annullare)`));
  return true;
}

// ---------- Stanze pronte ----------
// Tocca la mappa (o trascina un rettangolo): nasce una stanza intera dell'ambiente scelto, a caso ma sensata.
// "Un'altra" la rifà nello stesso posto con un altro tiro di dadi. Poi è tutta modificabile come sempre.
const rettPronta = (p, g) => {
  if (g?.a && g.mosso) {
    const a = g.a, b = { x: Math.floor(p.x), y: Math.floor(p.y) };
    return { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(b.x - a.x) + 1, h: Math.abs(b.y - a.y) + 1 };
  }
  const w = opz.stanzaW, h = opz.stanzaH, W = sc().griglia.w, H = sc().griglia.h;
  return { x: Math.max(0, Math.min(W - w, Math.round(p.x - w / 2))), y: Math.max(0, Math.min(H - h, Math.round(p.y - h / 2))), w: Math.min(w, W), h: Math.min(h, H) };
};
function creaPronta(r) {
  if (r.w < 3 || r.h < 3) { N.avviso('La stanza deve essere almeno 3 × 3 caselle.'); return; }
  stato.pronta = generaStanza(sc(), r, opz.ambienteStanza, opz.arrediStanza);
  segna(); stato.sel = null;
}
const stanze = {
  nome: 'Stanze pronte', livello: 'strutture',
  inizio(p, g) { g.a = { x: Math.floor(p.x), y: Math.floor(p.y) }; stato.cad = { punti: [], rett: rettPronta(p) }; },
  muovi(p, g) { stato.cad = { punti: [], rett: rettPronta(p, g), traccia: g.mosso }; },
  fine(g) {
    const r = rettPronta(g.ultimo, g); stato.cad = null;
    if (g.mosso) { opz.stanzaW = r.w; opz.stanzaH = r.h; }
    creaPronta(r);
  },
  // col mouse il cursore arriva anche durante il trascinamento: non deve rimettere la misura fissa sopra il riquadro tracciato
  cursore(p) { if (stato.cad?.traccia) return; stato.cad = { punti: [], rett: rettPronta(p) }; },
  esci() { stato.cad = null; stato.pronta = null; },
  opzioni(add, scegli) {
    const f = stato.pronta;
    if (f) {
      add(bottone('Un’altra', true, () => N.modifica(() => { togliStanza(sc(), f); stato.pronta = generaStanza(sc(), f.rett, opz.ambienteStanza === 'caso' ? 'caso' : f.ambiente, opz.arrediStanza); segna(); }), 'Rifà la stanza nello stesso posto, con un altro tiro di dadi'),
        bottone('Togli', false, () => N.modifica(() => { togliStanza(sc(), f); stato.pronta = null; segna(); }), 'Toglie la stanza appena creata'),
        bottone('Tienila', false, () => { stato.pronta = null; N.opzioni(); }, 'Va bene così: tocca la mappa per farne un’altra'), sep());
    }
    add(etichetta('Ambiente'), bottone('A caso', opz.ambienteStanza === 'caso', scegli('ambienteStanza', 'caso')));
    AMBIENTI_STANZA.forEach(a => add(bottone(a.nome, opz.ambienteStanza === a.id, scegli('ambienteStanza', a.id))));
    add(sep(), etichetta('Misura'));
    const passo = (k, d) => () => { opz[k] = Math.max(3, Math.min(40, opz[k] + d)); N.opzioni(); N.ridisegna(); };
    const m = sc().griglia.metri, metri = n => `${(n * m).toFixed(1).replace('.0', '')} m`;
    const riga = (nome, k, meno, piu) => { const r = el('span', null, { className: 'misura-stanza' });
      r.append(el('i', nome), bottone('−', false, passo(k, -1), meno), el('b', `${opz[k]} (${metri(opz[k])})`), bottone('+', false, passo(k, 1), piu)); return r; };
    add(riga('Larghezza', 'stanzaW', 'Più stretta', 'Più larga'), riga('Profondità', 'stanzaH', 'Meno profonda', 'Più profonda'));
    [[4, 4], [6, 6], [8, 6], [10, 8], [14, 10]].forEach(([w, h]) => add(bottone(`${w}×${h}`, opz.stanzaW === w && opz.stanzaH === h, () => { opz.stanzaW = w; opz.stanzaH = h; N.opzioni(); N.ridisegna(); })));
    add(sep(), etichetta('Arredi'));
    [[0, 'Vuota'], [.5, 'Pochi'], [1, 'Giusti'], [1.6, 'Tanti']].forEach(([v, n]) => add(bottone(n, opz.arrediStanza === v, scegli('arrediStanza', v), v ? '' : 'Solo pavimento, muri, porta e finestre: la arredi tu')));
    add(sep(), etichetta(f ? 'Tocca la mappa per un’altra stanza.' : 'Tocca la mappa dove vuoi la stanza, oppure trascina per disegnarne la misura.'));
  },
};

import { luci, regolaLuce } from './strumento-luci.js';
import { haLuce } from './fonti-luce.js';
import { passaggioSotto, pianoSotto } from './piani.js';
import { vuota } from './sbalzi.js';
import { TIPI_GROTTA, PARETI_GROTTA, tipoGrotta, generaGrotta } from './grotte.js';
import { versoDi } from '../ponte/scena.js';
import { regione, arcoDue, arcoTre, pezzoDaTagliare, preparaTaglio, spezzaAgliIncroci } from './costruzione.js';
export const STRUMENTI = { suolo, pittura, tracciati, strutture, stanze, oggetti, pedine, seleziona, luci };
