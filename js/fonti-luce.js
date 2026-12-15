// Atelier · tipi di fonte di luce: quanto illumina, di che colore e come si muove la fiamma.
// Una candela non fa la luce di un camino (FEDERICO 15/12): ogni tipo ha raggio, colore, forza del bagliore
// ed effetto suo. Qualsiasi oggetto può avere una luce (o.luce), anche con colore e raggio scelti a mano.
//
// o.luce (facoltativo, salvato nella Scena):
//   assente      → la luce predefinita del tipo di oggetto (lanterne, candele, camini, cristalli… dal nome)
//   false        → nessuna luce, anche se il tipo ne avrebbe una
//   { tipo, colore?, intensa?, fioca?, forza?, effetto? } → tipo di luce scelto e ritocchi a mano
// o.spenta = true spegne la luce senza perderne le regolazioni.
// intensa / fioca sono caselle (1 casella = 1,5 m), regole 5e: luce intensa e poi fioca.

export const EFFETTI = [
  { id: 'fisso',      nome: 'Fissa',       nota: 'Luce ferma' },
  { id: 'tremolio',   nome: 'Tremolante',  nota: 'Fiammella che trema: candele, lampade a olio' },
  { id: 'fuoco',      nome: 'Fuoco vivo',  nota: 'Diffusa, a caso e pulsante: camini, falò, bracieri' },
  { id: 'respiro',    nome: 'Brace',       nota: 'Sale e scende piano: fornaci, lava, funghi' },
  { id: 'pulsante',   nome: 'Pulsante',    nota: 'Battito regolare: cristalli e magie' },
  { id: 'sfarfallio', nome: 'Instabile',   nota: 'Si spegne a tratti: fuochi fatui, magie rotte' },
];

export const TIPI_LUCE = [
  { id: 'candela',    nome: 'Candela',        intensa: 1,  fioca: 1,  colore: '#ffb75e', forza: .55, effetto: 'tremolio', oggetto: 'candela' },
  { id: 'candelabro', nome: 'Candelabro',     intensa: 2,  fioca: 2,  colore: '#ffbe6a', forza: .6,  effetto: 'tremolio' },
  { id: 'lampada',    nome: 'Lampada a olio', intensa: 3,  fioca: 3,  colore: '#ffc977', forza: .6,  effetto: 'tremolio' },
  { id: 'torcia',     nome: 'Torcia',         intensa: 4,  fioca: 4,  colore: '#ff9a3c', forza: .7,  effetto: 'fuoco', oggetto: 'torcia' },
  { id: 'lanterna',   nome: 'Lanterna',       intensa: 6,  fioca: 6,  colore: '#ffcf86', forza: .6,  effetto: 'tremolio', oggetto: 'lanterna' },
  { id: 'camino',     nome: 'Camino',         intensa: 3,  fioca: 4,  colore: '#ff8a33', forza: .8,  effetto: 'fuoco' },
  { id: 'braciere',   nome: 'Braciere',       intensa: 4,  fioca: 4,  colore: '#ff8030', forza: .8,  effetto: 'fuoco', oggetto: 'braciere' },
  { id: 'falo',       nome: 'Falò',           intensa: 6,  fioca: 6,  colore: '#ff8a2e', forza: .85, effetto: 'fuoco', oggetto: 'falo' },
  { id: 'fornace',    nome: 'Fornace',        intensa: 2,  fioca: 4,  colore: '#ff5a1f', forza: .9,  effetto: 'respiro' },
  { id: 'lava',       nome: 'Lava',           intensa: 2,  fioca: 3,  colore: '#ff4a14', forza: .9,  effetto: 'respiro' },
  { id: 'cristallo',  nome: 'Cristallo',      intensa: 1,  fioca: 2,  colore: '#7fc8ff', forza: .7,  effetto: 'pulsante' },
  { id: 'funghi',     nome: 'Funghi luminosi', intensa: 1, fioca: 2,  colore: '#5ff2c8', forza: .6,  effetto: 'respiro' },
  { id: 'fatuo',      nome: 'Fuoco fatuo',    intensa: 1,  fioca: 3,  colore: '#a8f0ff', forza: .7,  effetto: 'sfarfallio' },
  { id: 'magica',     nome: 'Luce magica',    intensa: 4,  fioca: 4,  colore: '#f2f0ff', forza: .55, effetto: 'pulsante' },
  { id: 'faro',       nome: 'Faro',           intensa: 12, fioca: 12, colore: '#ffe2a8', forza: .6,  effetto: 'fisso' },
  { id: 'diurna',     nome: 'Luce diurna',    intensa: 12, fioca: 12, colore: '#fff6e0', forza: .35, effetto: 'fisso' },
];
export const TIPO_LUCE = Object.fromEntries(TIPI_LUCE.map(t => [t.id, t]));
export const TAVOLOZZA_LUCI = ['#ffb75e', '#ff8a33', '#ff4a14', '#ffe2a8', '#f2f0ff', '#7fc8ff', '#5ff2c8', '#9dff6a', '#c792ff', '#ff6fb5'];

// Luci che le pedine portano (stessi id di LUCI_PEDINA in ponte/scena.js).
const LUCE_PEDINA = { candela: 'candela', torcia: 'torcia', lanterna: 'lanterna', trucco: 'magica', giorno: 'diurna' };
export const tipoLucePedina = id => TIPO_LUCE[LUCE_PEDINA[id]] || null;

// ---------- Luce predefinita dal nome dell'oggetto ----------
// Il catalogo ha migliaia di oggetti: quelli che fanno luce per natura si riconoscono dal nome.
// Prima le eccezioni (spenti, rotti, oggetti che hanno solo la parola dentro), poi dal più preciso al più vago.
const NIENTE = /spent|rott|caduto|^legna|parafuoco|torchio|lavagna|lavanda|orologio|pale-forno|mantice|insegna|carrello|borsa|scrigno|calice|bicchier|caraffa|polvere|gemm|anfore|ciotola|porta-segreta|cestino|trappola|globo|armillare|gravit|specchio|lucernario|casa-fungo|tavolo-fungo|fungo-trono|camino-tetto|calderone|spada|crosta-lava|lava-raffreddata/;
const DAL_NOME = [
  [/fuoco-fatuo|lanterna-anime|cristallo-anima/, 'fatuo'],
  [/fung.*lumin|lumin.*fung|licheni|lanterna-funghi/, 'funghi'],
  [/candelabr|lampadar|candeliere|mensola-candele|luce-candele/, 'candelabro'],
  [/candel|moccolo|lucerna/, 'candela'],
  [/lampad/, 'lampada'],
  [/lantern/, 'lanterna'],
  [/torcia/, 'torcia'],
  [/camin|focolar|stufa/, 'camino'],
  [/fornace|forgia|forno/, 'fornace'],
  [/braci/, 'braciere'],
  [/lava|magma/, 'lava'],
  [/(^|-)fal[oò]|fuoco/, 'falo'],
  [/sfera-luce|cristallo-luce|luce-cristallo|portale|lanterna-stellare|cristallo-mana|cristallo-psionico|cristallo-astrale|cristallo-stellare/, 'magica'],
  [/cristall/, 'cristallo'],
  [/^faro/, 'faro'],
];
// Colore suggerito dal nome (cristalli, fuochi colorati, portali)
const COLORI_NOME = [
  [/blu|ghiaccio|acqua|cielo|astrale/, '#7fc8ff'], [/verd|terra|mana/, '#8dff7a'], [/ross|sangue|infernal/, '#ff5a4a'],
  [/rosa/, '#ff8fd0'], [/giall|oro/, '#ffe066'], [/bianc|luce|stellar/, '#f2f0ff'], [/viola|psionic|anima|ombra|nero|onice|oscuro/, '#b48cff'],
  [/fuoco|fiamma/, '#ff8a2e'],
];
// i cinque oggetti storici con la luce scritta nel catalogo
const STORICI = { candela: 'candela', torcia: 'torcia', lanterna: 'lanterna', braciere: 'braciere', falo: 'falo' };

const predef = new Map();
export function lucePredefinita(tipoOgg) {
  if (predef.has(tipoOgg)) return predef.get(tipoOgg);
  let r = null;
  if (tipoOgg === 'punto-luce') r = { tipo: 'magica' };
  else if (STORICI[tipoOgg]) r = { tipo: STORICI[tipoOgg] };
  else if (!NIENTE.test(tipoOgg)) {
    const t = DAL_NOME.find(([re]) => re.test(tipoOgg))?.[1];
    if (t) {
      r = { tipo: t };
      if (t === 'cristallo' || t === 'magica' || t === 'fatuo') { const c = COLORI_NOME.find(([re]) => re.test(tipoOgg.replace('fuoco-fatuo', '')))?.[1]; if (c) r.colore = c; }
      if (t === 'falo' || t === 'braciere') { const c = /blu/.test(tipoOgg) ? '#6fb6ff' : /verd/.test(tipoOgg) ? '#7dff6a' : /infernal|oscur/.test(tipoOgg) ? '#ff3a2a' : null; if (c) r.colore = c; }
    }
  }
  predef.set(tipoOgg, r);
  return r;
}

// La luce di un oggetto, già completa (tipo + ritocchi), o null se non ne fa.
// conSpenta = true la restituisce anche se è spenta (per l'editor).
export function luceDi(o, conSpenta = false) {
  if (!o || o.luce === false || (o.spenta && !conSpenta)) return null;
  const scelta = o.luce && typeof o.luce === 'object' ? o.luce : lucePredefinita(o.tipo);
  if (!scelta) return null;
  const base = TIPO_LUCE[scelta.tipo] || TIPO_LUCE.magica;
  return { ...base, ...pulito(scelta), tipo: base.id };
}
const pulito = l => Object.fromEntries(Object.entries(l).filter(([, v]) => v != null));
export const haLuce = o => !!luceDi(o, true);

// ---------- Movimento della fiamma (solo in gioco) ----------
// Rumore liscio e ripetibile: ogni luce ha il suo seme, così due candele vicine non tremano all'unisono.
const h = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const liscio = x => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return h(i) * (1 - u) + h(i + 1) * u; };
export function semeDi(id) { let s = 0; for (const c of String(id || '')) s = (s * 31 + c.charCodeAt(0)) % 9973; return s; }
// Moltiplicatore della luce (circa 0.6…1.2) al tempo t in secondi.
export function battito(effetto, t, seme = 0) {
  const k = seme * 7.31;
  switch (effetto) {
    case 'tremolio': return 1 - .14 * liscio(t * 9 + k) - .1 * liscio(t * 23 + k * 2) + (liscio(t * .7 + k) > .82 ? -.12 : 0);
    case 'fuoco': return .9 + .22 * liscio(t * 2.6 + k) + .12 * liscio(t * 7.5 + k * 3) - .08 * liscio(t * 15 + k);
    case 'respiro': return .88 + .18 * (.5 + .5 * Math.sin(t * .9 + k)) + .05 * liscio(t * 2 + k);
    case 'pulsante': return .85 + .25 * (.5 + .5 * Math.sin(t * 2.2 + k));
    case 'sfarfallio': { const g = liscio(t * 4 + k); return g > .78 ? .25 : .8 + .3 * liscio(t * 11 + k); }
    default: return 1;
  }
}
export const animata = f => f.effetto && f.effetto !== 'fisso';
