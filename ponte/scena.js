// Ponte · formato Scena condiviso da Grimorio, Atelier e Pergamena del giocatore.
// Una Scena è un oggetto JSON semplice: si salva, si copia e si invia così com'è.
// Tutte le coordinate sono in caselle (anche decimali); 1 casella = griglia.metri.

export const FORMATO = 'scena';
export const VERSIONE = 2;

// Livelli, dal basso verso l'alto. Ognuno si può nascondere, bloccare e mostrare o no ai giocatori.
export const LIVELLI = [
  { id: 'suolo',     nome: 'Suolo' },
  { id: 'pittura',   nome: 'Pittura' },
  { id: 'tracciati', nome: 'Tracciati' },
  { id: 'strutture', nome: 'Strutture' },
  { id: 'oggetti',   nome: 'Oggetti' },
  { id: 'pedine',    nome: 'Pedine' },
];

// Terreni: id = codice salvato nella griglia (non cambia mai), ordine = chi sta sopra nel disegno.
// netto = bordi dritti a caselle (costruito); gli altri hanno bordi naturali.
export const TERRENI = [
  { id: 0,  chiave: 'vuoto',          nome: 'Vuoto',          ordine: 0 },
  // acqua e riva
  { id: 9,  chiave: 'acqua-profonda', nome: 'Acqua profonda', famiglia: 'acque', ordine: 0.5, difficile: true },
  { id: 1,  chiave: 'acqua',          nome: 'Acqua',          famiglia: 'acque', ordine: 1, difficile: true },
  { id: 10, chiave: 'palude',         nome: 'Palude',         famiglia: 'acque', ordine: 1.2, difficile: true },
  { id: 11, chiave: 'fango',          nome: 'Fango',          famiglia: 'terre', ordine: 1.4, difficile: true },
  { id: 24, chiave: 'lava',           nome: 'Lava',           famiglia: 'rocce', ordine: 1.6, difficile: true },
  // terre
  { id: 6,  chiave: 'terra',          nome: 'Terra',          famiglia: 'terre', ordine: 2 },
  { id: 12, chiave: 'campo-arato',    nome: 'Campo arato',    famiglia: 'natura', ordine: 2.2 },
  { id: 13, chiave: 'cenere',         nome: 'Cenere',         famiglia: 'terre', ordine: 2.4 },
  { id: 23, chiave: 'grotta',         nome: 'Grotta',         famiglia: 'rocce', ordine: 2.6 },
  { id: 3,  chiave: 'sabbia',         nome: 'Sabbia',         famiglia: 'terre', ordine: 3 },
  { id: 14, chiave: 'deserto',        nome: 'Deserto',        famiglia: 'terre', ordine: 3.2 },
  { id: 15, chiave: 'ghiaia',         nome: 'Ghiaia',         famiglia: 'terre', ordine: 3.4 },
  { id: 16, chiave: 'neve',           nome: 'Neve',           famiglia: 'terre', ordine: 3.6, difficile: true },
  { id: 17, chiave: 'ghiaccio',       nome: 'Ghiaccio',       famiglia: 'terre', ordine: 3.7, difficile: true },
  // erba
  { id: 18, chiave: 'prato-secco',    nome: 'Prato secco',    famiglia: 'natura', ordine: 3.8 },
  { id: 2,  chiave: 'prato',          nome: 'Prato',          famiglia: 'natura', ordine: 4 },
  { id: 19, chiave: 'sottobosco',     nome: 'Sottobosco',     famiglia: 'natura', ordine: 4.2 },
  // pavimentazioni
  { id: 8,  chiave: 'ciottolato',     nome: 'Ciottolato',     famiglia: 'strade', ordine: 4.5 },
  { id: 4,  chiave: 'pavimento',      nome: 'Pavimento',      famiglia: 'pavimenti', ordine: 5, netto: true },
  { id: 20, chiave: 'cotto',          nome: 'Cotto',          famiglia: 'pavimenti', ordine: 5.1, netto: true },
  { id: 21, chiave: 'marmo',          nome: 'Marmo',          famiglia: 'pavimenti', ordine: 5.2, netto: true },
  { id: 22, chiave: 'segrete',        nome: 'Segrete',        famiglia: 'pavimenti', ordine: 5.3, netto: true },
  { id: 7,  chiave: 'legno',          nome: 'Legno',          famiglia: 'pavimenti', ordine: 6, netto: true },
  { id: 5,  chiave: 'roccia',         nome: 'Roccia',         famiglia: 'rocce', ordine: 7, blocca: true },
];
// Famiglie per raggruppare i terreni nei menu (servono quando sono centinaia).
export const FAMIGLIE_TERRENI = [
  ['natura', 'Erba e boschi'], ['acque', 'Acque'], ['terre', 'Terre, sabbia, neve'], ['rocce', 'Rocce e grotte'],
  ['strade', 'Strade e piazze'], ['pavimenti', 'Pavimenti'], ['planari', 'Altri mondi'],
];
const PER_ID = new Map(TERRENI.map(t => [t.id, t]));
export const terreno = id => PER_ID.get(id);
// Terreni nuovi arrivati con le tavole dipinte (img/risorse.json → info.terreni): id fisso, scritto nel catalogo.
export function registraTerreno(t) {
  if (PER_ID.has(t.id) || TERRENI.some(x => x.chiave === t.chiave)) return;
  TERRENI.push(t); PER_ID.set(t.id, t);
}

// Materiali dei muri: il colore è quello di partenza, ogni tratto può averne un altro.
export const MATERIALI = [
  { id: 'pietra',    nome: 'Pietra',     colore: '#907e6a' },
  { id: 'conci',     nome: 'Conci',      colore: '#958470' },
  { id: 'mattoni',   nome: 'Mattoni',    colore: '#9e674b' },
  { id: 'legno',     nome: 'Legno',      colore: '#88715b' },
  { id: 'palizzata', nome: 'Palizzata',  colore: '#795a3c' },
  { id: 'intonaco',  nome: 'Intonaco',   colore: '#dac8ae' },
  { id: 'marmo',     nome: 'Marmo',      colore: '#cfd0d1' },
  { id: 'secco',     nome: 'Pietra a secco', colore: '#756c64' },
  { id: 'rovina',    nome: 'Rovina',     colore: '#716a49' },
  { id: 'roccia',    nome: 'Roccia',     colore: '#6d6963' },
  { id: 'terra',     nome: 'Terra',      colore: '#b28257', disegno: 'fango' },
  { id: 'ghiaccio',  nome: 'Ghiaccio',   colore: '#75abc4' },
];
export const FAMIGLIE_MATERIALI = [
  ['pietra', 'Pietra'], ['mattoni', 'Mattoni'], ['intonaco', 'Intonaco e graticcio'], ['legno', 'Legno e capanne'],
  ['castello', 'Castelli'], ['pregio', 'Templi e palazzi'], ['natura', 'Natura e rocce'], ['planari', 'Altri mondi'],
];
const FAMIGLIA_MATERIALE = { pietra: 'pietra', conci: 'pietra', secco: 'pietra', rovina: 'pietra', mattoni: 'mattoni', intonaco: 'intonaco',
  legno: 'legno', palizzata: 'legno', marmo: 'pregio', roccia: 'natura', terra: 'natura', ghiaccio: 'natura' };
MATERIALI.forEach(m => { m.famiglia = FAMIGLIA_MATERIALE[m.id] || 'pietra'; });
// Materiali nuovi dalle tavole dipinte (cime dei muri "muro-…").
export function registraMateriale(m) { if (!MATERIALI.some(x => x.id === m.id)) MATERIALI.push(m); }

// Aperture: stanno su un tratto di muro. vista = lascia passare lo sguardo, passa = lascia passare chi cammina (se aperta).
export const APERTURE = [
  { tipo: 'porta',    nome: 'Porta',        larghezza: 1, apribile: true },
  { tipo: 'doppia',   nome: 'Porta doppia', larghezza: 2, apribile: true },
  { tipo: 'cancello', nome: 'Cancello',     larghezza: 1, apribile: true, vista: true },
  { tipo: 'finestra', nome: 'Finestra',     larghezza: 1, vista: true },
  { tipo: 'arco',     nome: 'Arco',         larghezza: 1, vista: true, passa: true },
  { tipo: 'segreta',  nome: 'Passaggio segreto', larghezza: 1, apribile: true, segreta: true },
];

// Tracciati: un disegno che si ripete lungo una linea.
export const TRACCIATI = [
  { tipo: 'muretto',     nome: 'Muretto di pietre', larghezza: 0.5, blocca: true },
  { tipo: 'staccionata', nome: 'Staccionata',       larghezza: 0.25, blocca: true },
  { tipo: 'ringhiera',   nome: 'Ringhiera',         larghezza: 0.2, blocca: true },  // balconi, ballatoi, sopra i muretti
  { tipo: 'siepe',       nome: 'Siepe',             larghezza: 0.9, blocca: true, opaco: true },
  { tipo: 'sentiero',    nome: 'Sentiero',          larghezza: 1.2, disegno: 'sentiero-terra' },
  { tipo: 'ciottolato',  nome: 'Ciottolato',        larghezza: 1.5, disegno: 'sentiero-ciottoli' },
  { tipo: 'ghiaia',      nome: 'Sentiero di ghiaia', larghezza: 1.2, disegno: 'sentiero-ghiaia' },
  { tipo: 'lastre',      nome: 'Lastre di pietra',  larghezza: 1.5, disegno: 'sentiero-lastre' },
  { tipo: 'sabbia',      nome: 'Sentiero di sabbia', larghezza: 1.2, disegno: 'sentiero-sabbia' },
  { tipo: 'passerella',  nome: 'Passerella',        larghezza: 1.2, disegno: 'passerella', netto: true },
];

// Oggetti: dimensione in caselle, blocca = ostacolo al movimento, opaco = ferma la vista e la luce,
// sotto = disegnato prima degli altri (tappeti), luce = raggio in caselle dell'alone caldo,
// intensa / fioca = caselle di luce intensa e poi di luce fioca (regole 5e: torcia 4 + 4).
export const OGGETTI = [
  { tipo: 'albero',    nome: 'Albero',    dim: 1.6, blocca: true, opaco: true, gruppo: 'natura' },
  { tipo: 'cespuglio', nome: 'Cespuglio', dim: 0.8, gruppo: 'natura' },
  { tipo: 'fiore',     nome: 'Fiori',     dim: 0.3, gruppo: 'natura' },
  { tipo: 'ciuffo',    nome: 'Erba alta', dim: 0.35, gruppo: 'natura' },
  { tipo: 'sasso',     nome: 'Sasso',     dim: 0.3, gruppo: 'natura' },
  { tipo: 'masso',     nome: 'Masso',     dim: 0.9, blocca: true, opaco: true, gruppo: 'natura' },
  { tipo: 'macerie',   nome: 'Macerie',   dim: 0.9, gruppo: 'natura' },
  { tipo: 'tappeto',   nome: 'Tappeto',   dim: 2.0, sotto: true, gruppo: 'interni' },
  { tipo: 'tavolo',    nome: 'Tavolo',    dim: 1.2, gruppo: 'interni' },
  { tipo: 'panca',     nome: 'Panca',     dim: 1.2, gruppo: 'interni' },
  { tipo: 'letto',     nome: 'Letto',     dim: 1.4, gruppo: 'interni' },
  { tipo: 'cassa',     nome: 'Cassa',     dim: 0.7, gruppo: 'interni' },
  { tipo: 'barile',    nome: 'Barile',    dim: 0.6, gruppo: 'interni' },
  { tipo: 'colonna',   nome: 'Colonna',   dim: 0.8, blocca: true, opaco: true, gruppo: 'strutture' },
  { tipo: 'scala',     nome: 'Scala',     dim: 1.4, gruppo: 'strutture', passaggio: 1 },   // porta al piano sopra
  { tipo: 'botola',    nome: 'Botola',    dim: 0.9, gruppo: 'strutture', passaggio: -1 },  // porta al piano sotto
  { tipo: 'candela',   nome: 'Candela',   dim: 0.25, luce: 1.2, intensa: 1, fioca: 1, gruppo: 'luci' },
  { tipo: 'torcia',    nome: 'Torcia',    dim: 0.4, luce: 2.5, intensa: 4, fioca: 4, gruppo: 'luci' },
  { tipo: 'lanterna',  nome: 'Lanterna',  dim: 0.4, luce: 3, intensa: 6, fioca: 6, gruppo: 'luci' },
  { tipo: 'braciere',  nome: 'Braciere',  dim: 0.8, luce: 4.5, intensa: 4, fioca: 4, gruppo: 'luci' },
  { tipo: 'falo',      nome: 'Falò',      dim: 1.0, luce: 5, intensa: 6, fioca: 6, gruppo: 'luci' },
  // luce senza oggetto disegnato (strumento Luci): il master la vede come un piccolo sole, i giocatori solo la sua luce
  { tipo: 'punto-luce', nome: 'Punto luce', dim: 0.5, gruppo: 'luci', nascosto: true },
];

// Scale, botole, pozzi: dove portano. 1 = al piano sopra, -1 = al piano sotto, 0 = non è un passaggio.
// Vale per le voci di base (campo passaggio) e per quelle arrivate con le tavole (dal nome); o.verso lo cambia.
const SU = /^(scala|scale-|corda-scalata)/, GIU = /^(botola|pozzo-(miniera|buio|rovina)|voragine|scala-(cantina|fogna)|grotta-ingresso)/;
const NON_PASSAGGI = /^(scalo-|scalpell|scala-biblioteca|scala-molo|scala-legno-corta|scala-appoggiata)/;
export function passaggioDi(tipo) {
  const base = OGGETTI.find(i => i.tipo === tipo)?.passaggio; if (base) return base;
  if (!tipo || NON_PASSAGGI.test(tipo)) return 0;
  return GIU.test(tipo) ? -1 : SU.test(tipo) ? 1 : 0;
}
export const versoDi = o => o.verso ?? passaggioDi(o.tipo);

// Luce dell'ambiente (regole 5e): intensa = si vede bene, fioca = svantaggio a Percezione, buio = non si vede.
export const AMBIENTI = [
  { id: 'giorno',   nome: 'Giorno',   livello: 1 },
  { id: 'penombra', nome: 'Penombra', livello: 0.5 },
  { id: 'buio',     nome: 'Buio',     livello: 0 },
];
// Luci che una pedina può portare con sé (caselle di luce intensa + fioca).
export const LUCI_PEDINA = [
  { id: '',         nome: 'Nessuna' },
  { id: 'candela',  nome: 'Candela',  intensa: 1, fioca: 1 },
  { id: 'torcia',   nome: 'Torcia',   intensa: 4, fioca: 4 },
  { id: 'lanterna', nome: 'Lanterna', intensa: 6, fioca: 6 },
  { id: 'trucco',   nome: 'Trucchetto Luce', intensa: 4, fioca: 4 },
  { id: 'giorno',   nome: 'Luce diurna',    intensa: 12, fioca: 12 },
];
// Zone che cambiano la luce dell'ambiente in un'area (una grotta di giorno, una radura illuminata di notte).
// magica = oscurità magica: nemmeno la scurovisione ci vede.
export const ZONE = [
  { tipo: 'buio',     nome: 'Buio',      livello: 0 },
  { tipo: 'penombra', nome: 'Penombra',  livello: 0.5 },
  { tipo: 'luce',     nome: 'Luce',      livello: 1 },
  { tipo: 'magica',   nome: 'Oscurità magica', livello: 0, magica: true },
];

export const uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-3);
const livelliPredefiniti = () => Object.fromEntries(LIVELLI.map(l => [l.id, { visibile: true, bloccato: false, giocatori: true }]));

export function creaScena(w = 20, h = 15, nome = 'Nuova scena', base = 4) {
  return {
    formato: FORMATO, versione: VERSIONE, id: uid(), nome,
    aggiornata: new Date().toISOString(),
    griglia: { w, h, metri: 1.5 },
    livelli: livelliPredefiniti(),
    terreno: new Array(w * h).fill(base),
    terrenoBase: base, // pavimento che riempie le caselle nuove quando si ingrandisce la mappa (0 = nessuno)
    ostacoli: [],      // caselle bloccate per intero ("x,y"), come S.map.ob del Grimorio
    pittura: [],       // tratti di aerografo: { colore, opacita, raggio, morbidezza, gomma, punti: [[x,y]…] }
    tracciati: [],     // { id, tipo, larghezza, seme, punti: [[x,y]…] }
    muri: [],          // { id, punti: [[x,y]…], chiuso, spessore, materiale, colore, tratti: { indice: { materiale, colore } } }
    aperture: [],      // { id, muro, seg, t, larghezza, tipo, aperta, verso }
    oggetti: [],       // { id, tipo, x, y, rot, scala, var }
    pedine: [],        // { id, rif: { app, id }, nome, tipo, x, y, taglia, luce, scurovisione, cono (gradi), dir (gradi, 0 = in alto, senso orario) }
    ambiente: 'giorno', // vedi AMBIENTI
    zone: [],          // { id, tipo, punti: [[x,y]…] } poligoni che cambiano la luce (vedi ZONE)
    nebbia: { attiva: false, esplorato: '' }, // esplorato = caselle già viste dai giocatori (4×4 per casella, base64)
    // luogo (facoltativo): { id, nome, piano } — le scene con lo stesso luogo.id sono i piani di un edificio o di un dungeon
  };
}

export function ridimensiona(sc, w, h) {
  const t = new Array(w * h).fill(sc.terrenoBase ?? 0);
  for (let y = 0; y < Math.min(h, sc.griglia.h); y++)
    for (let x = 0; x < Math.min(w, sc.griglia.w); x++) t[y * w + x] = sc.terreno[y * sc.griglia.w + x];
  sc.griglia.w = w; sc.griglia.h = h; sc.terreno = t;
  sc.ostacoli = sc.ostacoli.filter(k => { const [x, y] = k.split(',').map(Number); return x < w && y < h; });
  sc.oggetti = sc.oggetti.filter(o => o.x < w && o.y < h);
  sc.pedine.forEach(p => { if (p.x != null && (p.x >= w || p.y >= h)) { p.x = null; p.y = null; } });
  return sc;
}

// ---------- Versione 1 → 2: le pareti sui bordi delle caselle diventano muri a polilinea ----------
function daPareti(pareti) {
  const lati = pareti.map(p => ({ a: [p.x, p.y], b: p.lato === 'n' ? [p.x + 1, p.y] : [p.x, p.y + 1], p }));
  const k = v => v[0] + ',' + v[1], vicini = new Map();
  lati.forEach((l, i) => [l.a, l.b].forEach(v => { if (!vicini.has(k(v))) vicini.set(k(v), []); vicini.get(k(v)).push(i); }));
  const usati = new Set(), muri = [];
  const altro = (i, v) => (k(lati[i].a) === k(v) ? lati[i].b : lati[i].a);
  for (let i = 0; i < lati.length; i++) {
    if (usati.has(i)) continue;
    usati.add(i);
    let punti = [lati[i].a, lati[i].b];
    for (const verso of [1, -1]) {
      while (true) {
        const fine = verso === 1 ? punti[punti.length - 1] : punti[0], l = vicini.get(k(fine));
        if (l.length !== 2) break;
        const j = l.find(x => !usati.has(x)); if (j == null) break;
        usati.add(j); const n = altro(j, fine);
        verso === 1 ? punti.push(n) : punti.unshift(n);
      }
    }
    let chiuso = false;
    if (punti.length > 3 && k(punti[0]) === k(punti[punti.length - 1])) { punti.pop(); chiuso = true; }
    // toglie i punti in mezzo ai tratti dritti
    punti = punti.filter((p, n) => {
      const prima = punti[(n - 1 + punti.length) % punti.length], dopo = punti[(n + 1) % punti.length];
      if (!chiuso && (n === 0 || n === punti.length - 1)) return true;
      return (p[0] - prima[0]) * (dopo[1] - p[1]) - (p[1] - prima[1]) * (dopo[0] - p[0]) !== 0;
    });
    muri.push({ id: uid(), punti, chiuso, spessore: 0.25, materiale: 'pietra', colore: '#8d857b', tratti: {} });
  }
  const aperture = [];
  for (const p of pareti.filter(p => p.tipo === 'porta')) {
    const c = p.lato === 'n' ? [p.x + .5, p.y] : [p.x, p.y + .5];
    for (const m of muri) {
      const n = m.chiuso ? m.punti.length : m.punti.length - 1;
      for (let s = 0; s < n; s++) {
        const a = m.punti[s], b = m.punti[(s + 1) % m.punti.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
        const t = ((c[0] - a[0]) * (b[0] - a[0]) + (c[1] - a[1]) * (b[1] - a[1])) / (L * L);
        const q = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
        if (t >= 0 && t <= 1 && Math.hypot(q[0] - c[0], q[1] - c[1]) < 1e-6) { aperture.push({ id: uid(), muro: m.id, seg: s, t, larghezza: 1, tipo: 'porta', aperta: !!p.aperta, verso: 1 }); s = n; }
      }
    }
  }
  return { muri, aperture };
}

// Controlla e ripara una Scena letta da file, dall'archivio o da un'altra app.
export function valida(o) {
  if (!o || typeof o !== 'object' || o.formato !== FORMATO) throw new Error('Il file non è una Scena.');
  if (o.versione > VERSIONE) throw new Error('Scena creata con una versione più nuova: aggiorna l’app.');
  const w = o.griglia?.w | 0, h = o.griglia?.h | 0;
  if (w < 1 || h < 1 || w > 200 || h > 200) throw new Error('Dimensioni della griglia non valide.');
  const sc = Object.assign(creaScena(w, h), o);
  if (!Array.isArray(sc.terreno) || sc.terreno.length !== w * h) sc.terreno = new Array(w * h).fill(4);
  if (o.terrenoBase == null) { // scene vecchie: il pavimento di base è il terreno più diffuso
    const n = {}; for (const v of sc.terreno) n[v] = (n[v] || 0) + 1;
    sc.terrenoBase = +Object.entries(n).sort((a, b) => b[1] - a[1])[0]?.[0] || 0;
  }
  for (const k of ['ostacoli', 'pittura', 'tracciati', 'muri', 'aperture', 'oggetti', 'pedine', 'zone']) if (!Array.isArray(sc[k])) sc[k] = [];
  if (!AMBIENTI.some(a => a.id === sc.ambiente)) sc.ambiente = 'giorno';
  if (!sc.nebbia || typeof sc.nebbia !== 'object') sc.nebbia = { attiva: false, esplorato: '' };
  if (sc.luogo && !(sc.luogo.id && Number.isInteger(sc.luogo.piano))) delete sc.luogo;
  sc.livelli = Object.assign(livelliPredefiniti(), sc.livelli || {});
  if (Array.isArray(o.pareti)) { const v = daPareti(o.pareti); sc.muri.push(...v.muri); sc.aperture.push(...v.aperture); }
  delete sc.pareti;
  sc.versione = VERSIONE;
  return sc;
}

// Grimorio → Scena: usa la mappa del combattimento (S.map) e le creature (S.cs).
export function daGrimorio(S) {
  const m = S && S.map;
  if (!m) throw new Error('Nel Grimorio non c’è una mappa di combattimento.');
  const sc = creaScena(m.w, m.h, 'Dal Grimorio');
  sc.ostacoli = (m.ob || []).slice();
  sc.pedine = (S.cs || []).map(c => ({
    id: uid(), rif: { app: 'grimorio', id: c.id }, nome: c.n,
    tipo: c.k === 'pc' ? 'giocatore' : 'creatura',
    x: c.x ?? null, y: c.y ?? null,
  }));
  return sc;
}

// Scena → campi della mappa del Grimorio (caselle bloccate da roccia e blocchi).
export function versoGrimorio(sc) {
  const ob = new Set(sc.ostacoli);
  sc.terreno.forEach((t, i) => { if (terreno(t)?.blocca) ob.add(`${i % sc.griglia.w},${Math.floor(i / sc.griglia.w)}`); });
  return { w: sc.griglia.w, h: sc.griglia.h, ob: [...ob] };
}
