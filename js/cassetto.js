// Atelier · cassetto delle miniature: tutto ciò che si sceglie (oggetti, porte, pedine, terreni, rivestimenti,
// materiali dei muri) in tre stili, scelti dal bottone in alto a destra:
//   "scheda"  (predefinito): scheda a gradini accanto alla mappa, prima l'ambiente poi le sezioni del gruppo;
//   "album":  album a tutto schermo sopra la mappa, si sceglie e si torna a posare;
//   "kit":    la scena sa che posto è (taverna, cripta…) e propone solo ciò che serve, il resto nell'album.
// In tutti: ricerca, preferiti ★, usati di recente, miniature più grandi o più piccole.
import { OGGETTI, APERTURE, TERRENI, MATERIALI, FAMIGLIE_TERRENI, FAMIGLIE_MATERIALI } from '../ponte/scena.js';
import { A, N, el } from './app.js';
import { registraOggetto, infoNuovi, bello, miniaturaTerreno, PNG_SPECIALI } from './render.js';
import { rendiScorrevole } from './scorrevole.js';
import { EROI } from './eroi.js';
import { nascosto } from './misure.js';
import { ICONE } from './icone.js';
import { schedaDi } from './schede-creature.js';

const $ = id => document.getElementById(id);
const opz = A.opz;
const salvaLS = (k, v) => { try { localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v)); } catch (e) {} };
const leggiLS = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } };

// ---------- Famiglie e ambienti ----------
const FAMIGLIE = [
  ['natura', 'Natura'], ['bosco', 'Boschi'], ['palude', 'Paludi'], ['deserto', 'Deserti'], ['montagna', 'Montagne e neve'],
  ['interni', 'Interni'], ['casa', 'Case'], ['taverna', 'Taverne e locande'], ['villa', 'Ville e terme'], ['tetti', 'Tetti'],
  ['castello', 'Castelli'], ['tempio', 'Templi e santuari'], ['magia', 'Magia e biblioteche'],
  ['bottega', 'Botteghe'], ['nanico', 'Nani e macchine'], ['citta', 'Città e mercati'], ['campagna', 'Campagna e viaggio'], ['nave', 'Navi e porti'],
  ['sotterranei', 'Sotterranei e cripte'], ['grotte', 'Grotte'], ['rovine', 'Rovine e battaglie'],
  ['planari', 'Altri mondi'], ['strutture', 'Strutture'], ['luoghi', 'Luoghi'], ['tesori', 'Tesori e segrete'], ['luci', 'Luci'], ['decori', 'Decori'],
];
// Le 27 famiglie degli oggetti raccolte in 6 ambienti (le grandi tessere del primo gradino).
const MACRO_OGGETTI = [
  ['natura', 'Natura', ['natura', 'bosco', 'palude', 'deserto', 'montagna']],
  ['case', 'Case e locande', ['casa', 'interni', 'taverna', 'villa', 'tetti']],
  ['fortezze', 'Fortezze e sacro', ['castello', 'tempio', 'magia']],
  ['lavoro', 'Lavoro e città', ['bottega', 'nanico', 'citta', 'campagna', 'nave']],
  ['sottoterra', 'Sottoterra', ['sotterranei', 'grotte', 'rovine']],
  ['altro', 'Altro', ['planari', 'strutture', 'luoghi', 'tesori', 'luci', 'decori']],
];
// Che posto è la scena: per lo stile "kit". ogg = famiglie di oggetti (la prima è la principale),
// ter = famiglie di terreni, mat = famiglie di materiali dei muri.
export const LUOGHI_SCENA = [
  ['taverna', 'Taverna o locanda', { ogg: ['taverna', 'casa'], ter: ['pavimenti', 'strade'], mat: ['legno', 'intonaco', 'pietra'] }],
  ['casa', 'Casa', { ogg: ['casa', 'interni'], ter: ['pavimenti'], mat: ['intonaco', 'legno', 'mattoni'] }],
  ['villa', 'Villa o terme', { ogg: ['villa', 'casa'], ter: ['pavimenti'], mat: ['pregio', 'intonaco'] }],
  ['castello', 'Castello', { ogg: ['castello', 'casa'], ter: ['pavimenti', 'strade'], mat: ['castello', 'pietra'] }],
  ['tempio', 'Tempio o santuario', { ogg: ['tempio'], ter: ['pavimenti'], mat: ['pregio', 'pietra'] }],
  ['magia', 'Torre del mago', { ogg: ['magia', 'casa'], ter: ['pavimenti'], mat: ['pregio', 'pietra'] }],
  ['bottega', 'Bottega', { ogg: ['bottega', 'casa'], ter: ['pavimenti', 'strade'], mat: ['legno', 'intonaco', 'mattoni'] }],
  ['nanico', 'Fortezza dei nani', { ogg: ['nanico', 'castello'], ter: ['pavimenti', 'rocce'], mat: ['pietra', 'natura'] }],
  ['citta', 'Città e mercato', { ogg: ['citta', 'tetti', 'campagna'], ter: ['strade', 'pavimenti'], mat: ['mattoni', 'intonaco', 'pietra'] }],
  ['nave', 'Porto e navi', { ogg: ['nave', 'citta'], ter: ['acque', 'pavimenti', 'strade'], mat: ['legno', 'pietra'] }],
  ['campagna', 'Campagna e viaggio', { ogg: ['campagna', 'natura', 'bosco'], ter: ['natura', 'terre', 'strade'], mat: ['legno', 'pietra'] }],
  ['bosco', 'Bosco', { ogg: ['bosco', 'natura'], ter: ['natura', 'terre', 'acque'], mat: ['natura', 'legno'] }],
  ['palude', 'Palude', { ogg: ['palude', 'bosco', 'natura'], ter: ['acque', 'natura', 'terre'], mat: ['natura', 'legno'] }],
  ['deserto', 'Deserto', { ogg: ['deserto', 'rovine'], ter: ['terre', 'rocce'], mat: ['natura', 'pietra'] }],
  ['montagna', 'Montagna e neve', { ogg: ['montagna', 'natura'], ter: ['terre', 'rocce'], mat: ['natura', 'pietra'] }],
  ['grotte', 'Grotta', { ogg: ['grotte', 'sotterranei'], ter: ['rocce', 'acque', 'terre'], mat: ['natura'] }],
  ['sotterranei', 'Sotterraneo o cripta', { ogg: ['sotterranei', 'rovine'], ter: ['pavimenti', 'rocce'], mat: ['pietra', 'castello'] }],
  ['rovine', 'Rovine e battaglia', { ogg: ['rovine', 'sotterranei', 'natura'], ter: ['terre', 'strade', 'natura'], mat: ['pietra', 'natura'] }],
  ['planari', 'Altri mondi', { ogg: ['planari'], ter: ['planari', 'rocce'], mat: ['planari'] }],
];
const UTILI_OVUNQUE = ['luci', 'tesori', 'decori'];
// Rivestimenti dell'aerografo: sentieri prima, poi tutti i terreni illustrati
export const SENTIERI = [['sentiero-terra', 'Sentiero di terra'], ['sentiero-ciottoli', 'Ciottoli'], ['sentiero-ghiaia', 'Ghiaia'], ['sentiero-lastre', 'Lastre'], ['sentiero-sabbia', 'Sabbia battuta'], ['passerella', 'Assi']];

// ---------- Voci caricate da img/risorse.json ----------
const FAMIGLIA_VECCHIA = { natura: 'natura', interni: 'interni', strutture: 'strutture', luci: 'luci' };
const voci = { oggetti: [], creature: [], porte: [] };
let immaginiMateriali = {};
// Porte e finestre disegnate: vanno nei muri (strumento Porte), non tra gli oggetti sparsi.
const APERTURA_DI = {
  porta: 'porta', 'porta-ferro': 'porta', 'porta-rotta': 'porta', 'tenda-porta': 'porta', 'porta-cella': 'porta',
  'porta-doppia': 'doppia', saracinesca: 'cancello', cancello: 'cancello', 'cancello-ferro': 'cancello', arco: 'arco', 'porta-segreta': 'segreta',
  finestra: 'finestra', 'finestra-sbarre': 'finestra', feritoia: 'finestra', vetrata: 'finestra', 'finestra-rotta': 'finestra',
};
const TAGLIA = { orco: 2, 'lupo-crudele': 2 };
const NOMI_CREATURE = { orco: 'Orco', 'peryton-2': 'Peryton con ali e corna scattanti', 'lupo-crudele': 'Lupo crudele', zombi: 'Zombi', 'orvandolo-in-alto': 'Orvandolo (guarda in alto)', 'orvandolo-asceso': 'Orvandolo Asceso', 'mosca-di-orvandolo': 'Mosca di Orvandolo',
  'piccione-di-citta': 'Piccione di città', 'piccione-bianco': 'Piccione bianco', 'piccione-rosso': 'Piccione rosso', 'piccione-nero': 'Piccione nero',
  'piccione-maculato': 'Piccione maculato', 'piccione-pavone': 'Piccione a coda di pavone', 'piccione-aviatore': 'Piccione aviatore', 'piccione-postino': 'Piccione postino',
  'piccione-riccio': 'Piccione riccio', 'piccione-soldato': 'Piccione soldato', 'piccione-pirata': 'Piccione pirata', 'piccione-bardo': 'Piccione bardo',
  'piccione-turista': 'Piccione turista', 'piccione-mercante': 'Piccione mercante', 'piccione-mago': 'Piccione mago', 'piccione-re': 'Piccione re' };
// PNG fatti apposta per la campagna: in cima alle creature. La mosca è piccina e segue sempre una pedina.
const SEGUACI = new Set(['mosca-di-orvandolo']);
const ANIMALI = /^(piccion|cavallo|cane|gatto|corvo|orso|lupo|ragno|aquila|ratto|pipistrell|sciame|gufo|cinghial|serpente|squalo|coccodrillo|capra|mulo|asino|pony|falco|civetta|rana|rospo|scorpion|alce|cervo|tigre|leone|pantera|iena|scimmia|mucca|pecora|maiale|gallina|polpo|granchio|elefante|mammut|rinoceronte|struzzo|avvoltoio|tasso|volpe|lucertola|tartaruga|toro|bue|alligatore|anguilla|piovra)/;
const ANIMALI_ANCORA = /^(anatra|coniglio|mastino|sciacallo|centopiedi|scarabeo|babbuino|vespa|donnola|piranha|cavalluccio|cammello|orca|pteranodonte|tirannosauro|triceratopo|anchilosauro|allosauro|plesiosauro|becco-d-ascia)/;
// Persone (umani e popoli civili): stanno tra i PNG, non tra le creature. Divise per sezione.
const PERSONE = {
  'Città e mestieri': 'oste cameriera musicista-di-strada mercante fabbro mendicante monello-di-strada contadino vecchio-studioso cacciatore pescatore cuoco erborista alchimista capocarovana marinaio eremita venditore-ambulante minatore-nano contadino-halfling inventore-gnomo indovina-tiefling bambino anziana becchino prigioniero guida-della-foresta mercante-orco servo-goblin violinista fornaio macellaio sarto carpentiere scalpellino pastore taglialegna stalliere bibliotecario cartografo usuraio speziale buttafuori lavandaia acchiappatopi capitano-di-nave banditore pellegrino profugo danzatrice giocoliere mangiafuoco scaricatore-di-porto casellante giocatore-d-azzardo lampionaio scrivano popolano esploratore',
  'Corte e governo': 'nobile nobildonna re regina mago-di-corte giullare araldo servitore ambasciatore-elfo boia sindaco giudice esattore duellante-nobile',
  'Guardie e combattenti': 'guardia-cittadina capitano-della-guardia sergente-della-guardia guardia-dragonide cavaliere-con-lancia templare arciere campione-gladiatore gladiatore signore-della-guerra cavaliere-nero spadaccino maestro-di-arti-marziali cavaliere-errante fante boss balestriere-mercenario cacciatore-di-taglie mercenario-veterano berserker guerriero-tribale',
  'Magia e fede': 'sacerdote-del-tempio strega-del-bosco monaco-con-lanterna druido-del-bosco-sacro mago-abiuratore-png mago-evocatore-png mago-divinatore-png mago-ammaliatore-png mago-invocatore-png mago-illusionista-png mago-trasmutatore-png apprendista-mago arcidruido sacerdote-guerriero sacerdote-del-kraken ierofante-del-culto sommo-sacerdote oracolo warlock-dell-immondo-png warlock-fatato-png suora accolito arcimago mago druido',
  'Elfi scuri e duergar': 'elfo-scuro-guerriero elfo-scuro-d-elite sacerdotessa-elfa-scura mago-elfo-scuro duergar',
  'Fuorilegge e culti': 'maestro-ladro bandito bandito-con-balestra capo-dei-banditi tagliagole cultista fanatico-del-culto sacerdote-oscuro assassino spia pirata capitano-pirata mago-malvagio negromante contrabbandiere',
};
const SEZIONE_PERSONA = Object.fromEntries(Object.entries(PERSONE).flatMap(([sez, l]) => l.split(' ').map(k => [k, sez])));
const gruppoCreatura = k => PNG_SPECIALI.includes(k) ? 'PNG speciali' : SEZIONE_PERSONA[k.replace(/-\d+$/, '')] ? 'Persone'
  : (ANIMALI.test(k) || ANIMALI_ANCORA.test(k)) && !/mannar|tartaruga-drago|della-fase|della-morte|intermittente|gufo-orso|orsofiamma|immondo|cittadella/.test(k) ? 'Animali' : 'Creature';

// ---------- Varianti: un solo tasto per tutte le versioni della stessa cosa ----------
// Es. dieci cuccioli di drago di colori diversi = un tasto "Cucciolo di drago"; le copie "-2" stanno con l'originale.
const senzaNumero = k => String(k).replace(/-\d+$/, '');
const RAZZE = ['hobgoblin', 'goblin', 'bugbear', 'coboldo', 'gnoll', 'orco', 'kuo-toa', 'sahuagin', 'miconide', 'githyanki', 'githzerai', 'yuan-ti', 'uomo-lucertola', 'uomini-lucertola', 'elfo-scuro', 'elfa-scura', 'scheletro', 'zombi'];
const PRIMA_PAROLA = ['abishai', 'addolorato', 'slaad', 'mefite', 'elementale', 'golem', 'gigante', 'spirito', 'naga', 'megera', 'piaga', 'diavolo', 'remorhaz'];
const NOMI_RAZZE = { 'uomini-lucertola': 'uomo-lucertola', 'elfa-scura': 'elfo-scuro' };
function varianteCreatura(k, gruppo) {
  const b = senzaNumero(k), prima = b.split('-')[0];
  if (gruppo === 'PNG speciali') return /^orvandolo/.test(b) ? 'orvandolo' : b;
  if (gruppo === 'Animali') return b === 'gufo-orso' ? b : prima === 'sciame' ? 'sciame' : prima;
  if (gruppo === 'Persone' && /elf[oa]-scur/.test(b)) return 'elfo-scuro';
  if (gruppo === 'Persone') return ['mago', 'warlock', 'sacerdote', 'bandito', 'cavaliere', 'contadino', 'guardia', 'mercante', 'pirata'].includes(prima) ? prima : b;
  if (/^cucciolo-di-drago/.test(b)) return 'cucciolo-di-drago';
  if (/^ragno-immondo-/.test(b)) return 'ragno-immondo';
  if (/-delle-lame$/.test(b)) return 'lame-di-eberron';
  const eta = b.match(/^drago-.+-(giovane|adulto|antico)$/); if (eta) return 'drago-' + eta[1];
  if (/drone$/.test(b)) return 'modron';
  if (PRIMA_PAROLA.includes(prima)) return prima;
  const r = RAZZE.find(r => ('-' + b + '-').includes('-' + r + '-')); if (r) return NOMI_RAZZE[r] || r;
  return b;
}
const NOMI_VARIANTI = { 'cucciolo-di-drago': 'Cucciolo di drago', 'drago-giovane': 'Drago giovane', 'drago-adulto': 'Drago adulto', 'drago-antico': 'Drago antico',
  modron: 'Modron', 'ragno-immondo': 'Ragno-immondo', 'lame-di-eberron': 'Lame di Eberron', abishai: 'Abishai', addolorato: 'Addolorato', sciame: 'Sciami', orvandolo: 'Orvandolo', 'kuo-toa': 'Kuo-toa', 'yuan-ti': 'Yuan-ti', 'uomo-lucertola': 'Uomo lucertola', 'elfo-scuro': 'Elfo scuro' };
// Oggetti: stessa prima parola nella stessa sezione (sedia impagliata, sedia a dondolo… = "Sedia").
const varianteOggetto = k => senzaNumero(k).split('-')[0];
const nomeVariante = chiave => NOMI_VARIANTI[chiave] || bello(chiave);

export async function preparaCassetto(base = 'img/') {
  let risorse = {};
  try { risorse = await (await fetch(base + 'risorse.json', { cache: 'no-cache' })).json(); } catch (e) {}
  voci.oggetti = []; voci.porte = [];
  const visti = new Set();
  const aggiungi = (tipo, nome, famiglia, info = {}) => {
    if (visti.has(tipo)) return; visti.add(tipo);
    const noto = OGGETTI.find(o => o.tipo === tipo), ap = info.apertura || APERTURA_DI[tipo];
    if (!noto && !ap) registraOggetto({ tipo, nome, dim: info.dim || 1, gruppo: famiglia });
    const img = [].concat(risorse.oggetti?.[tipo] || [])[0];
    const v = { tipo, nome: noto?.nome || nome, famiglia, gruppo: info.gruppo || 'Altri', img: img ? base + img : null };
    if (ap) { voci.porte.push({ ...v, tipo: ap, disegno: tipo }); return; }
    voci.oggetti.push(v);
  };
  for (const [k, o] of Object.entries(infoNuovi.oggetti)) if (risorse.oggetti?.[k]) aggiungi(k, o.nome || bello(k), o.famiglia || 'decori', o);
  // il manichino di scala (Regolazioni) entra nel cassetto solo quando c'è la sua illustrazione (tavola U1)
  for (const o of OGGETTI) if (!o.nascosto && (o.tipo !== 'manichino-scala' || risorse.oggetti?.[o.tipo])) aggiungi(o.tipo, o.nome, FAMIGLIA_VECCHIA[o.gruppo] || 'decori');
  for (const a of APERTURE) if (!voci.porte.some(v => v.tipo === a.tipo)) voci.porte.push({ tipo: a.tipo, disegno: null, nome: a.nome, gruppo: 'Semplici, senza disegno', img: null });
  voci.creature = Object.entries(risorse.creature || {}).map(([k, f]) => {
    const giocatore = EROI.has(k), gruppo = gruppoCreatura(k);
    const sch = schedaDi(k);
    return { tipo: k, nome: NOMI_CREATURE[k] || sch?.nome || bello(k), img: base + f, taglia: TAGLIA[k] || sch?.taglia || 1, giocatore, gruppo, png: gruppo === 'PNG speciali' || gruppo === 'Persone',
      sezione: gruppo === 'Persone' ? SEZIONE_PERSONA[senzaNumero(k)] : null, variante: giocatore ? null : varianteCreatura(k, gruppo), ...(SEGUACI.has(k) ? { segue: true } : {}) };
  });
  const primo = v => v.giocatore ? 0 : v.gruppo === 'PNG speciali' ? 1 : v.gruppo === 'Persone' ? 2 : 3;
  const ordSez = Object.keys(PERSONE);
  voci.creature.sort((a, b) => primo(a) - primo(b) || (a.gruppo === 'PNG speciali' ? PNG_SPECIALI.indexOf(a.tipo) - PNG_SPECIALI.indexOf(b.tipo) : a.gruppo === 'Persone' ? ordSez.indexOf(a.sezione) - ordSez.indexOf(b.sezione) : 0));
  voci.creature.unshift({ tipo: '', nome: 'Personaggio', giocatore: true, img: null });
  immaginiMateriali = Object.fromEntries(Object.entries(risorse.materiali || {}).map(([k, f]) => [k, base + f]));
  for (const m of MATERIALI) { const g = infoNuovi.materiali?.[m.id]?.gruppo; if (g && !m.gruppo) m.gruppo = g; }
  pronto++; sincronizza(true);
}
let pronto = 0;
export const creature = () => voci.creature;
// Tutti gli oggetti del catalogo (anche gli eliminati su questo dispositivo): per le Regolazioni.
export const tuttiGliOggetti = () => voci.oggetti;
export const nomiFamiglie = () => FAMIGLIE;

// Piani alti: nel Suolo solo pavimenti e lastricati (opz.tuttiTerreni li mostra tutti, per un giardino pensile).
export const PAVIMENTI_ALTI = ['pavimenti', 'strade'];
export const soloPavimenti = () => (A.sc?.luogo?.piano || 0) > 0 && !opz.tuttiTerreni;
// ---------- Fonti: cosa si sceglie, e cosa succede quando lo si sceglie ----------
const nomiFam = l => Object.fromEntries(l);
const FONTI = {
  oggetti: {
    titolo: 'Oggetti', cerca: n => `Cerca tra ${n.toLocaleString('it')} oggetti…`, famiglie: FAMIGLIE, macro: MACRO_OGGETTI,
    voci: () => voci.oggetti.filter(v => !nascosto(v.tipo)).map(v => ({ k: v.tipo, nome: v.nome, fam: v.famiglia, grp: v.gruppo, img: v.img, var: v.famiglia + '|' + v.gruppo + '|' + varianteOggetto(v.tipo), nomeVar: bello(varianteOggetto(v.tipo)) })),
    attivo: () => opz.oggetto,
    scegli: v => { if (N.sostituisciCon?.(v.k)) return; opz.oggetto = v.k; if (opz.modoOgg === 'cancella') opz.modoOgg = 'singolo'; },
  },
  porte: {
    titolo: 'Porte e finestre', cerca: () => 'Cerca porta o finestra…', famiglie: [['strutture', 'Porte e finestre']],
    voci: () => voci.porte.map(v => ({ k: v.tipo + '|' + (v.disegno || ''), nome: v.nome, fam: 'strutture', grp: v.gruppo, img: v.img || segnaposto({ disegno: v.disegno }), d: v })),
    attivo: () => opz.apertura + '|' + (opz.disegnoAp || ''),
    scegli: v => { opz.apertura = v.d.tipo; opz.disegnoAp = v.d.disegno; },
  },
  pedine: {
    titolo: 'Pedine', cerca: () => 'Cerca una creatura…', forma: 'tonda', famiglie: [['eroi', 'Eroi'], ['png', 'PNG'], ['creature', 'Creature'], ['animali', 'Animali']],
    voci: () => voci.creature.filter(v => !((A.stato.ritrattoPer || A.stato.sostituisci) && !v.tipo)).map(v => {
      const fam = v.giocatore ? 'eroi' : v.png ? 'png' : v.gruppo === 'Animali' ? 'animali' : 'creature';
      return { k: v.tipo || '_personaggio', nome: v.nome, fam, grp: v.giocatore ? 'Eroi e personaggi' : v.sezione || v.gruppo || 'Creature', img: v.img || segnaposto(v), d: v, giocatore: v.giocatore, png: v.png,
        ...(v.variante ? { var: fam + '|' + v.variante, nomeVar: nomeVariante(v.variante) } : {}) };
    }),
    attivo: () => { const per = A.stato.ritrattoPer; return per ? (per.ritratto || '_personaggio') : A.stato.creatura ? (A.stato.creatura.tipo || '_personaggio') : null; },
    scegli: v => {
      if (A.stato.sostituisci?.pedina && N.sostituisciCon?.(v.d.tipo)) return;
      const per = A.stato.ritrattoPer;
      if (per) { N.modifica(() => { per.ritratto = v.d.tipo; }); A.stato.ritrattoPer = null; }
      else A.stato.creatura = v.d;
    },
  },
  terreni: {
    titolo: 'Terreni', cerca: n => `Cerca tra ${n} terreni…`, forma: 'campione', famiglie: FAMIGLIE_TERRENI,
    // ai piani alti solo pavimenti (balconi e ballatoi non hanno prati né acqua), a meno di chiedere tutti i terreni
    voci: () => TERRENI.filter(t => t.id && (!soloPavimenti() || PAVIMENTI_ALTI.includes(t.famiglia))).map(t => ({ k: t.id, nome: t.nome, fam: t.famiglia || 'natura', grp: t.gruppo || 'Di base', img: miniaturaTerreno(t.chiave) })),
    attivo: () => opz.terreno, scegli: v => { opz.terreno = v.k; },
  },
  trame: {
    titolo: 'Rivestimenti', cerca: n => `Cerca tra ${n} rivestimenti…`, forma: 'campione', famiglie: [['sentieri', 'Sentieri'], ...FAMIGLIE_TERRENI],
    voci: () => [...SENTIERI.map(([k, nome]) => ({ k, nome, fam: 'sentieri', grp: 'Sentieri', img: miniaturaTerreno(k) })),
      ...TERRENI.filter(t => t.id).map(t => ({ k: t.chiave, nome: t.nome, fam: t.famiglia || 'natura', grp: t.gruppo || 'Di base', img: miniaturaTerreno(t.chiave) }))],
    attivo: () => opz.trama, scegli: v => { opz.trama = v.k; },
  },
  materiali: {
    titolo: 'Materiali dei muri', cerca: n => `Cerca tra ${n} materiali…`, forma: 'campione', famiglie: FAMIGLIE_MATERIALI,
    voci: () => MATERIALI.map(m => ({ k: m.id, nome: m.nome, fam: m.famiglia || 'pietra', grp: m.gruppo || 'Di base', img: immaginiMateriali[m.id] || (m.disegno ? immaginiMateriali[m.disegno] : null) || miniaturaTerreno(m.disegno || 'roccia') })),
    attivo: () => N.materialeAttivo?.() ?? opz.materiale,
    scegli: v => { if (N.scegliMateriale) N.scegliMateriale(v.k); else opz.materiale = v.k; },
  },
};
const famiglieDi = fonte => fonte.macro ? fonte.macro : fonte.famiglie.map(([id, nome]) => [id, nome, [id]]);

// ---------- Preferenze: stile, misura, preferiti, recenti ----------
export const STILI = [
  ['scheda', 'Scheda a gradini', 'Accanto alla mappa: prima l’ambiente, poi il gruppo diviso in sezioni.'],
  ['album', 'Album a tutto schermo', 'Si apre sopra la mappa a pagina intera; scegli e torni a posare.'],
  ['kit', 'Ambiente della scena', 'Dici che posto è la scena e vedi un kit adatto; il resto nell’album.'],
];
const P = {
  stile: leggiLS('atelier.stileScelta', 'scheda'),
  lato: leggiLS('atelier.miniature', 86),
  preferiti: leggiLS('atelier.preferiti', {}),
  recenti: leggiLS('atelier.recenti', {}),
  altezza: leggiLS('atelier.altezzaCassetto', null),
  mostraRecenti: leggiLS('atelier.mostraRecenti', true) !== false,
};
if (!STILI.some(s => s[0] === P.stile)) P.stile = 'scheda';
let versione = 0; // cresce quando cambiano preferiti o recenti
export const stileScelta = () => P.stile;
export const recentiVisibili = () => P.mostraRecenti;
export function mostraRecenti(si) { P.mostraRecenti = !!si; salvaLS('atelier.mostraRecenti', P.mostraRecenti); ridisegnaTutto(); }
export function scegliStile(s) { P.stile = s; salvaLS('atelier.stileScelta', s); chiudiAlbum(); sincronizza(true); }
const preferito = (m, k) => (P.preferiti[m] || []).includes(k);
function cambiaPreferito(m, k) {
  const l = P.preferiti[m] = P.preferiti[m] || [];
  const i = l.indexOf(k); if (i >= 0) l.splice(i, 1); else l.unshift(k);
  salvaLS('atelier.preferiti', P.preferiti); versione++; ridisegnaTutto();
}
function ricorda(m, k) {
  const l = (P.recenti[m] || []).filter(x => x !== k); l.unshift(k); P.recenti[m] = l.slice(0, 12);
  salvaLS('atelier.recenti', P.recenti); versione++;
}
function misura(v) {
  P.lato = Math.max(56, Math.min(170, v)); salvaLS('atelier.miniature', P.lato);
  document.documentElement.style.setProperty('--lato', P.lato + 'px');
  if (typeof ricollocaVarianti === 'function') requestAnimationFrame(ricollocaVarianti);
}
misura(P.lato);

// ---------- Elementi comuni ----------
const t = (tag, testo, cls) => { const n = document.createElement(tag); if (testo != null) n.textContent = testo; if (cls) n.className = cls; return n; };
const bott = (testo, cls, f, titolo) => { const b = t('button', testo, cls); b.type = 'button'; b.onclick = f; if (titolo) b.title = titolo; return b; };
const maiusc = s => s ? s[0].toUpperCase() + s.slice(1) : s;

function miniatura(m, fonte, v, dopo) {
  const forma = fonte.forma || 'figura';
  const b = t('button', null, 'miniatura' + (forma === 'campione' ? ' campione' : forma === 'tonda' ? ' tonda' : '') + (v.giocatore ? ' giocatore' : v.png ? ' png' : ''));
  b.type = 'button'; b.title = v.nome; b.dataset.k = String(v.k);
  if (forma === 'campione') { const i = t('i', null, 'campione-img'); if (v.img) i.style.backgroundImage = `url("${v.img}")`; b.append(i); }
  else { const i = t('img'); i.src = v.img || segnaposto(v); i.alt = ''; i.loading = 'lazy'; i.decoding = 'async'; b.append(i); }
  b.append(t('span', v.nome));
  const st = t('span', '★', 'stella' + (preferito(m, v.k) ? ' si' : '')); st.title = preferito(m, v.k) ? 'Togli dai preferiti' : 'Aggiungi ai preferiti';
  st.onclick = e => { e.stopPropagation(); cambiaPreferito(m, v.k); };
  b.append(st);
  trascinabile(b, m, fonte, () => v);
  b.onclick = () => {
    if (b._trascinato) { b._trascinato = false; return; }
    const perRitratto = !!A.stato.ritrattoPer || !!A.stato.sostituisci;
    fonte.scegli(v); ricorda(m, v.k);
    if (!perRitratto) N.tornaAPosare?.(); // dopo una posa si era passati alla freccia: si torna a posare
    segnaAttivi();
    N.opzioni(); N.ridisegna?.();
    dopo?.();
  };
  return b;
}
// Trascina dal cassetto alla mappa (pedine e oggetti): col mouse basta trascinare, col dito si tiene premuto
// un attimo e poi si trascina (così lo scorrimento del cassetto resta com'era). Lasciata sulla mappa, la
// miniatura si posa lì come con un tocco, e si passa alla freccia come dopo ogni posa (FEDERICO 14/12).
const TRASCINABILI = new Set(['oggetti', 'pedine']);
let trascina = null;
function trascinabile(b, m, fonte, voce) {
  if (!TRASCINABILI.has(m)) return;
  b.addEventListener('contextmenu', e => e.preventDefault());
  b.querySelectorAll('img').forEach(i => { i.draggable = false; });
  b.addEventListener('pointerdown', e => {
    if (e.button !== 0 || trascina || A.stato.ritrattoPer || A.stato.sostituisci) return;
    const d = { b, m, fonte, voce, id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, dito: e.pointerType !== 'mouse', via: false, fantasma: null, timer: 0 };
    trascina = d;
    if (d.dito) d.timer = setTimeout(() => { if (trascina === d) avviaTrascina(d); }, 320);
    window.addEventListener('pointermove', muoviTrascina, true);
    window.addEventListener('pointerup', fineTrascina, true);
    window.addEventListener('pointercancel', annullaTrascina, true);
  });
}
function avviaTrascina(d) {
  d.via = true; d.b._trascinato = true;
  const v = d.voce(), f = t('div', null, 'fantasma-trascina'), i = t('img');
  i.src = v.img || segnaposto(v); i.alt = ''; f.append(i);
  document.body.append(f); d.fantasma = f; document.body.classList.add('trascina-in-corso');
  navigator.vibrate?.(12);
  posizionaFantasma(d);
}
function posizionaFantasma(d) {
  if (!d.fantasma) return;
  d.fantasma.style.transform = `translate(${d.x}px, ${d.y}px)`;
  const sopra = document.elementFromPoint(d.x, d.y);
  d.fantasma.classList.toggle('sulla-mappa', sopra?.id === 'tela');
}
function muoviTrascina(e) {
  const d = trascina; if (!d || e.pointerId !== d.id) return;
  d.x = e.clientX; d.y = e.clientY;
  const lontano = Math.hypot(d.x - d.x0, d.y - d.y0) > (d.dito ? 10 : 6);
  if (!d.via) { if (!lontano) return; if (d.dito) { annullaTrascina(); return; } avviaTrascina(d); } // col dito, muoversi subito è scorrere
  e.preventDefault(); e.stopPropagation(); posizionaFantasma(d); // niente scorrimento delle barre col mouse
}
function fineTrascina(e) {
  const d = trascina; if (!d || e.pointerId !== d.id) return;
  const via = d.via, x = e.clientX, y = e.clientY;
  chiudiTrascina();
  if (!via) return;
  setTimeout(() => { d.b._trascinato = false; }, 0); // il click che segue il rilascio non deve aprire nulla
  if (document.elementFromPoint(x, y)?.id !== 'tela') return;
  const v = d.voce();
  d.fonte.scegli(v); ricorda(d.m, v.k);
  N.tornaAPosare?.();
  segnaAttivi();
  N.posaQui?.(x, y);
}
function annullaTrascina() { if (trascina) { trascina.b._trascinato = trascina.via; const b = trascina.b; setTimeout(() => { b._trascinato = false; }, 0); } chiudiTrascina(); }
function chiudiTrascina() {
  const d = trascina; if (!d) return;
  clearTimeout(d.timer); d.fantasma?.remove(); document.body.classList.remove('trascina-in-corso');
  window.removeEventListener('pointermove', muoviTrascina, true);
  window.removeEventListener('pointerup', fineTrascina, true);
  window.removeEventListener('pointercancel', annullaTrascina, true);
  trascina = null;
}
// col dito, una volta partito il trascinamento il cassetto non deve scorrere
window.addEventListener('touchmove', e => { if (trascina?.via) e.preventDefault(); }, { passive: false });
// raggruppa: le varianti della stessa cosa stanno in un solo tasto (col numero delle varianti), che apre sotto la finestra con tutte.
function griglia(m, fonte, lista, dopo, raggruppa = true) {
  const g = t('div', null, 'mosaico' + (fonte.forma === 'campione' ? ' di-campioni' : ''));
  const gruppi = new Map();
  if (raggruppa) for (const v of lista) if (v.var) { if (!gruppi.has(v.var)) gruppi.set(v.var, []); gruppi.get(v.var).push(v); }
  const fatti = new Set();
  for (const v of lista) {
    const l = v.var && gruppi.get(v.var);
    if (l && l.length > 1) { if (!fatti.has(v.var)) { fatti.add(v.var); g.append(tastoVarianti(m, fonte, l, dopo)); } }
    else g.append(miniatura(m, fonte, v, dopo));
  }
  return g;
}
const variantiAperte = {}; // per modo: la chiave del gruppo aperto, per riaprirlo quando il cassetto si ridisegna
function tastoVarianti(m, fonte, l, dopo) {
  const forma = fonte.forma || 'figura', a = String(fonte.attivo());
  const scelta = l.find(v => String(v.k) === a) || l[0];
  const b = t('button', null, 'miniatura varianti' + (forma === 'campione' ? ' campione' : forma === 'tonda' ? ' tonda' : '') + (scelta.giocatore ? ' giocatore' : scelta.png ? ' png' : ''));
  b.type = 'button'; b.title = `${l[0].nomeVar}: ${l.length} varianti`;
  b.dataset.var = l[0].var; b.dataset.varianti = l.map(v => String(v.k)).join('\n');
  if (forma === 'campione') { const i = t('i', null, 'campione-img'); if (scelta.img) i.style.backgroundImage = `url("${scelta.img}")`; b.append(i); }
  else { const i = t('img'); i.src = scelta.img || segnaposto(scelta); i.alt = ''; i.loading = 'lazy'; i.decoding = 'async'; b.append(i); }
  b.append(t('span', l[0].nomeVar), t('small', String(l.length), 'conta'));
  trascinabile(b, m, fonte, () => scelta);
  b.onclick = () => { if (b._trascinato) { b._trascinato = false; return; } apriVarianti(b, m, fonte, l, dopo); };
  b._varianti = { m, fonte, l, dopo };
  return b;
}
function apriVarianti(b, m, fonte, l, dopo, riapri) {
  const g = b.parentElement, radice = g.closest('#cassetto-griglia, .album-griglia') || g;
  const era = b.classList.contains('aperta');
  radice.querySelectorAll('.pannello-varianti').forEach(p => p.remove());
  radice.querySelectorAll('.miniatura.aperta').forEach(x => x.classList.remove('aperta'));
  if (era && !riapri) { variantiAperte[m] = null; return; }
  variantiAperte[m] = b.dataset.var;
  b.classList.add('aperta');
  const p = t('div', null, 'pannello-varianti');
  const testa = t('div', null, 'varianti-testa');
  testa.append(t('b', l[0].nomeVar), t('small', `${l.length} varianti`), bott('✕', 'chiudi-varianti', () => apriVarianti(b, m, fonte, l, dopo), 'Chiudi'));
  p.append(testa, griglia(m, fonte, l, dopo, false));
  p._tasto = b;
  colloca(p, b);
  if (!riapri) requestAnimationFrame(() => p.scrollIntoView({ block: 'nearest', behavior: 'smooth' }));
  segnaAttivi();
}
// La finestra va subito sotto la riga del tasto, con la punta che indica il tasto.
function colloca(p, b) {
  const g = b.parentElement;
  let ultimo = b;
  for (let x = b.nextElementSibling; x; x = x.nextElementSibling) { if (x === p) continue; if (x.offsetTop !== b.offsetTop) break; ultimo = x; }
  if (ultimo.nextElementSibling !== p) ultimo.after(p);
  const rg = g.getBoundingClientRect(), rb = b.getBoundingClientRect();
  p.style.setProperty('--punta', Math.round(rb.left - rg.left + rb.width / 2) + 'px');
}
function ricollocaVarianti() { document.querySelectorAll('.pannello-varianti').forEach(p => p._tasto?.isConnected && colloca(p, p._tasto)); }
window.addEventListener('resize', ricollocaVarianti);
function riapriVarianti(radice, m) {
  const k = variantiAperte[m]; if (!k) return;
  const b = [...radice.querySelectorAll('.miniatura.varianti')].find(x => x.dataset.var === k);
  if (b?._varianti) { const v = b._varianti; apriVarianti(b, v.m, v.fonte, v.l, v.dopo, true); }
}
function sezioni(lista) { // raggruppa per sezione (gruppo), nell'ordine del catalogo
  const mappa = new Map();
  for (const v of lista) { const g = v.grp || 'Altri'; if (!mappa.has(g)) mappa.set(g, []); mappa.get(g).push(v); }
  return [...mappa];
}
let numSez = 0;
// Sezioni con il loro titolo. chips: dove mettere i "salti" alle sezioni (linguette, o un elenco a tendina se sono tante).
function scriviSezioni(cont, m, fonte, gruppi, dopo, chips, tendinaOltre = 8) {
  const salti = [];
  for (const [nome, lista] of gruppi) {
    const id = 'sez-' + (++numSez);
    const h = t('h3', null, 'sezione'); h.id = id; h.append(t('span', maiusc(nome)), t('small', String(lista.length)));
    cont.append(h, griglia(m, fonte, lista, dopo));
    salti.push([id, maiusc(nome), lista.length]);
  }
  if (!chips) return;
  const vai = id => { const s = document.getElementById(id); s?.parentElement.scrollTo({ top: s.offsetTop - s.parentElement.offsetTop - 4, behavior: 'smooth' }); };
  if (salti.length > tendinaOltre) {
    const sel = t('select', null, 'salta-sezione'); sel.title = 'Vai a una sezione';
    sel.append(new Option(`Vai a una sezione (${salti.length})…`, ''), ...salti.map(([id, nome, n]) => new Option(`${nome} · ${n}`, id)));
    sel.onchange = () => { if (sel.value) vai(sel.value); sel.value = ''; };
    chips.append(sel);
  } else for (const [id, nome] of salti) chips.append(bott(nome, 'chip piccola', () => vai(id)));
}
function cercaIn(lista, q) {
  q = q.toLowerCase();
  // prima per nome; se il nome non trova niente, per sezione (es. "sedie" trova tutta la sezione delle sedie)
  const perNome = lista.filter(v => v.nome.toLowerCase().includes(q) || String(v.k).includes(q));
  return perNome.length ? perNome : lista.filter(v => (v.grp || '').toLowerCase().includes(q));
}
function risultati(cont, m, fonte, tutte, q, dopo) {
  const trovati = cercaIn(tutte, q), nf = nomiFam(fonte.famiglie);
  if (!trovati.length) { cont.append(t('p', `Niente con “${q}”.`, 'cassetto-vuoto')); return; }
  const perFam = new Map();
  for (const v of trovati.slice(0, 400)) { const f = nf[v.fam] || 'Altro'; if (!perFam.has(f)) perFam.set(f, []); perFam.get(f).push(v); }
  scriviSezioni(cont, m, fonte, [...perFam], dopo);
  if (trovati.length > 400) cont.append(t('p', `…e altri ${trovati.length - 400}: scrivi qualcosa in più.`, 'cassetto-vuoto'));
}
function campoRicerca(valore, segnaposto, f) {
  const l = t('label', null, 'ricerca'); const i = t('i'); i.dataset.icona = 'cerca';
  const inp = t('input'); inp.type = 'search'; inp.placeholder = segnaposto; inp.autocomplete = 'off'; inp.value = valore || '';
  inp.oninput = () => f(inp.value);
  l.append(i, inp); return l;
}
function regolaMisura() {
  const w = t('label', null, 'misura-miniature'); w.title = 'Grandezza delle miniature';
  const r = t('input'); r.type = 'range'; r.min = 56; r.max = 170; r.step = 2; r.value = P.lato;
  r.oninput = () => misura(+r.value);
  w.append(t('span', '▫', 'piccolo'), r, t('span', '◻', 'grande')); return w;
}
function rigaPersonale(cont, m, fonte, tutte, quale, titolo, dopo) {
  const chiavi = (quale === 'preferiti' ? P.preferiti[m] : P.recenti[m]) || [];
  const per = new Map(tutte.map(v => [String(v.k), v]));
  const lista = chiavi.map(k => per.get(String(k))).filter(Boolean);
  if (!lista.length) return false;
  const h = t('h3', null, 'sezione'); h.append(t('span', titolo), t('small', String(lista.length)));
  cont.append(h, griglia(m, fonte, lista, dopo, false)); return true;
}
function immagineDi(tutte, fams) { // figurina di un ambiente: un oggetto bello della sua famiglia
  const l = tutte.filter(v => fams.includes(v.fam) && v.img);
  return l[Math.min(2, l.length - 1)]?.img || null;
}
// Disegno di riserva per chi non ha ancora un'illustrazione.
function segnaposto(v) {
  const s = v.giocatore
    ? `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'><circle cx='32' cy='32' r='30' fill='%23efe1bf'/><circle cx='32' cy='26' r='9' fill='none' stroke='%232b6fb8' stroke-width='3'/><path d='M16 50c3-9 9-13 16-13s13 4 16 13' fill='none' stroke='%232b6fb8' stroke-width='3' stroke-linecap='round'/></svg>`
    : v.disegno === null ? `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'><rect x='4' y='27' width='14' height='10' fill='%238d857b'/><rect x='46' y='27' width='14' height='10' fill='%238d857b'/><rect x='18' y='29' width='28' height='6' fill='%238a5a2b' stroke='%233a2410'/></svg>`
    : `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'><circle cx='32' cy='32' r='22' fill='none' stroke='%238a5f12' stroke-width='3' stroke-dasharray='4 5'/></svg>`;
  return 'data:image/svg+xml,' + s.replace(/\n/g, '');
}

// ---------- Il cassetto (scheda accanto alla mappa / foglio sul telefono) ----------
const cassetto = $('cassetto'), alto = $('cassetto-alto'), corpo = $('cassetto-griglia');
let modo = null, firmaFatta = '';
const nav = {};      // per modo: { macro, fam, q }
const cambiaKit = { si: false };
const statoNav = m => nav[m] = nav[m] || { macro: null, fam: null, q: '' };

export function apriCassetto(m) {
  if (m !== modo) { modo = m; firmaFatta = ''; }
  if (!m) { cassetto.hidden = true; return; }
  cassetto.hidden = false;
  riempi(); if (albumModo) riempiAlbum();
}
// Chiamata dal nucleo dopo ogni cambio di opzioni: rifà il cassetto solo se serve, altrimenti segna la scelta.
export function aggiornaCassetto() { if (modo && !cassetto.hidden) riempi(); if (albumModo) riempiAlbum(); }
function sincronizza(forza) { if (forza) { firmaFatta = ''; firmaAlbum = ''; } aggiornaCassetto(); }
N.aggiornaCassetto = () => sincronizza(true); // cambiando piano (pavimenti dei piani alti)
function ridisegnaTutto() { firmaFatta = ''; firmaAlbum = ''; aggiornaCassetto(); }
function segnaAttivi() {
  for (const radice of [corpo, albumEl]) {
    if (!radice) continue;
    const m = radice === corpo ? modo : albumModo; if (!m) continue;
    const a = String(FONTI[m].attivo());
    radice.querySelectorAll('.miniatura').forEach(b => b.classList.toggle('on', b.dataset.varianti ? b.dataset.varianti.split('\n').includes(a) : b.dataset.k === a));
  }
}

function riempi() {
  const m = modo, fonte = FONTI[m], n = statoNav(m);
  const stile = (P.stile === 'kit' && !['oggetti', 'terreni', 'trame', 'materiali'].includes(m)) ? 'scheda' : P.stile;
  const firma = [m, stile, n.macro, n.fam, n.q, versione, pronto, A.sc?.kit, cambiaKit.si, A.stato.ritrattoPer ? 1 : 0, A.stato.sostituisci ? 1 : 0, TERRENI.length, MATERIALI.length].join('§');
  if (firma === firmaFatta) { segnaAttivi(); return; }
  const stessaVista = firmaFatta.split('§').slice(0, 5).join('§') === firma.split('§').slice(0, 5).join('§');
  const sopra = stessaVista ? corpo.scrollTop : 0;
  firmaFatta = firma;
  $('cassetto-titolo').textContent = fonte.titolo;
  cassetto.dataset.stile = stile;
  alto.replaceChildren(); corpo.replaceChildren();
  const tutte = fonte.voci();
  if (A.stato.sostituisci) alto.append(bott('Annulla sostituisci', 'chip on', () => { A.stato.sostituisci = null; N.opzioni(); }));
  if (m === 'pedine' && A.stato.ritrattoPer) alto.append(bott('Annulla scelta ritratto', 'chip on', () => { A.stato.ritrattoPer = null; N.opzioni(); }));
  if (stile === 'album') vistaCompatta(m, fonte, tutte, n);
  else if (stile === 'kit') vistaKit(m, fonte, tutte, n);
  else vistaScheda(m, fonte, tutte, n);
  applicaIconeQui(alto); applicaIconeQui(corpo);
  riapriVarianti(corpo, m);
  segnaAttivi();
  corpo.scrollTop = sopra;
}
const applicaIconeQui = r => { r.querySelectorAll('[data-icona]').forEach(i => { if (!i.firstElementChild) i.innerHTML = ICONE[i.dataset.icona] || ''; }); };

function rigaCerca(m, fonte, tutte, n) {
  const r = t('div', null, 'riga-cerca');
  r.append(campoRicerca(n.q, fonte.cerca(tutte.length), q => { n.q = q.trim(); riempi(); requestAnimationFrame(() => { const i = alto.querySelector('input[type=search]'); if (i && document.activeElement !== i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }); }), regolaMisura());
  return r;
}
// Stile 2: scheda a gradini.
function vistaScheda(m, fonte, tutte, n) {
  const macro = famiglieDi(fonte).map(([id, nome, fams]) => [id, nome, fams.filter(f => tutte.some(v => v.fam === f))]).filter(x => x[2].length);
  const conTessere = macro.length > 3;
  if (!conTessere && !n.macro) { n.macro = macro.find(x => x[2].includes(tutte.find(v => String(v.k) === String(fonte.attivo()))?.fam))?.[0] || macro[0]?.[0]; }
  alto.append(rigaCerca(m, fonte, tutte, n));
  if (n.q) { risultati(corpo, m, fonte, tutte, n.q); return; }
  const scelto = macro.find(x => x[0] === n.macro);
  if (!scelto) { // primo gradino: le tessere degli ambienti
    if (P.mostraRecenti) rigaPersonale(corpo, m, fonte, tutte, 'recenti', 'Usati di recente');
    rigaPersonale(corpo, m, fonte, tutte, 'preferiti', '★ Preferiti');
    corpo.append(t('h3', 'Scegli l’ambiente', 'sezione'));
    const g = t('div', null, 'tessere');
    for (const [id, nome, fams] of macro) {
      const b = bott(null, 'tessera', () => { n.macro = id; n.fam = fams[0]; riempi(); });
      const imm = t('span', null, 'tessera-imm');
      const figure = fams.length > 1 ? fams.map(f => immagineDi(tutte, [f])).filter(Boolean).slice(0, 3)
        : (s => s.length > 2 ? s.slice(0, 3).map(([, l]) => l[0].img) : s.flatMap(([, l]) => l).slice(0, 3).map(v => v.img))(sezioni(tutte.filter(v => v.fam === fams[0] && v.img))); // una figura per sezione
      for (const f of figure) { const i = t('img'); i.src = f; i.alt = ''; i.loading = 'lazy'; if (fonte.forma === 'campione') i.className = 'tondo'; imm.append(i); }
      const nf = nomiFam(fonte.famiglie);
      b.append(imm, t('b', nome), t('small', fams.length > 1 ? fams.map(f => nf[f]).join(' · ') : `${tutte.filter(v => v.fam === id).length} voci`));
      g.append(b);
    }
    corpo.append(g);
    return;
  }
  // secondo gradino: le famiglie dell'ambiente e le sezioni della famiglia scelta
  if (!scelto[2].includes(n.fam)) n.fam = scelto[2][0];
  if (conTessere) {
    const r = t('div', null, 'briciole');
    r.append(bott('‹ Ambienti', 'indietro', () => { n.macro = null; riempi(); }), t('span', scelto[1]));
    alto.prepend(r);
  }
  const nf = nomiFam(fonte.famiglie);
  const fami = t('div', null, 'chips');
  const altre = conTessere ? scelto[2] : macro.map(x => x[0]);
  if (altre.length > 1) {
    for (const f of altre) fami.append(bott(nf[f] || f, 'chip' + (f === (conTessere ? n.fam : n.macro) ? ' on' : ''), () => { if (conTessere) n.fam = f; else { n.macro = f; n.fam = f; } riempi(); }));
    alto.append(fami);
  }
  const fam = conTessere ? n.fam : n.macro;
  const gruppi = sezioni(tutte.filter(v => v.fam === fam));
  const chips = t('div', null, 'chips salti');
  scriviSezioni(corpo, m, fonte, gruppi, null, gruppi.length > 1 ? chips : null);
  if (gruppi.length > 1) alto.append(chips);
}
// Stile 1, nel cassetto: preferiti e recenti a portata, l'album per tutto il resto.
function vistaCompatta(m, fonte, tutte, n) {
  alto.append(bott('Apri l’album', 'grande-oro', () => apriAlbum(m)));
  alto.append(rigaCerca(m, fonte, tutte, n));
  if (n.q) { risultati(corpo, m, fonte, tutte, n.q); return; }
  const r = P.mostraRecenti && rigaPersonale(corpo, m, fonte, tutte, 'recenti', 'Usati di recente');
  const p = rigaPersonale(corpo, m, fonte, tutte, 'preferiti', '★ Preferiti');
  if (!r && !p) corpo.append(t('p', 'Apri l’album e scegli: qui resteranno gli ultimi usati e i preferiti (tocca la ★ su una miniatura).', 'cassetto-vuoto'));
}
// Stile 3: kit dell'ambiente della scena.
function vistaKit(m, fonte, tutte, n) {
  const luogo = LUOGHI_SCENA.find(l => l[0] === A.sc?.kit);
  if (!luogo || cambiaKit.si) {
    alto.append(t('p', 'Che posto è questa scena?', 'domanda-kit'));
    const g = t('div', null, 'tessere luoghi');
    const ogg = FONTI.oggetti.voci();
    for (const [id, nome, l] of LUOGHI_SCENA) {
      const b = bott(null, 'tessera' + (id === A.sc?.kit ? ' on' : ''), () => { cambiaKit.si = false; N.modifica(() => { A.sc.kit = id; }); sincronizza(true); });
      const imm = t('span', null, 'tessera-imm'); const src = immagineDi(ogg, [l.ogg[0]]); if (src) { const i = t('img'); i.src = src; i.alt = ''; i.loading = 'lazy'; imm.append(i); }
      b.append(imm, t('b', nome)); g.append(b);
    }
    corpo.append(g);
    if (luogo) alto.append(bott('Lascia com’era', 'chip', () => { cambiaKit.si = false; riempi(); }));
    return;
  }
  const testa = t('div', null, 'luogo-scena');
  const src = immagineDi(FONTI.oggetti.voci(), [luogo[2].ogg[0]]); if (src) { const i = t('img'); i.src = src; i.alt = ''; testa.append(i); }
  const tx = t('div'); tx.append(t('small', 'Ambiente di questa scena'), t('b', luogo[1])); testa.append(tx, bott('Cambia', 'chip', () => { cambiaKit.si = true; riempi(); }));
  alto.append(testa, rigaCerca(m, fonte, tutte, n));
  if (n.q) { risultati(corpo, m, fonte, tutte, n.q); return; }
  rigaPersonale(corpo, m, fonte, tutte, 'preferiti', '★ Preferiti');
  const chips = t('div', null, 'chips salti');
  const nf = nomiFam(fonte.famiglie);
  const gruppi = [];
  if (m === 'oggetti') {
    const [prima, ...altre] = luogo[2].ogg;
    gruppi.push(...sezioni(tutte.filter(v => v.fam === prima)));
    const scelta = (fams) => fams.flatMap(f => sezioni(tutte.filter(v => v.fam === f)).flatMap(([, l]) => l.slice(0, 4)));
    const anche = scelta(altre); if (anche.length) gruppi.push(['Anche utili qui', anche]);
    const ovunque = scelta(UTILI_OVUNQUE); if (ovunque.length) gruppi.push(['Utili ovunque', ovunque]);
  } else {
    const fams = m === 'materiali' ? luogo[2].mat : m === 'trame' ? ['sentieri', ...luogo[2].ter] : luogo[2].ter;
    for (const f of fams) gruppi.push(...sezioni(tutte.filter(v => v.fam === f)).map(([g, l]) => [`${nf[f]} · ${g}`, l]));
  }
  scriviSezioni(corpo, m, fonte, gruppi, null, gruppi.length > 1 ? chips : null);
  if (chips.children.length > 1) alto.append(chips);
  corpo.append(bott('Apri tutto il catalogo', 'grande-oro in-fondo', () => apriAlbum(m)));
}

// ---------- L'album a tutto schermo ----------
let albumEl = null, albumModo = null, firmaAlbum = '';
const navAlbum = {};
function creaAlbum() {
  albumEl = t('div', null, 'album carta'); albumEl.id = 'album'; albumEl.hidden = true;
  albumEl.innerHTML = `<nav class="album-indice"></nav><div class="album-pagina"><div class="album-testa"></div><div class="album-alto"></div><div class="album-griglia"></div></div>`;
  document.body.append(albumEl);
  rendiScorrevole(albumEl.querySelector('.album-griglia'));
  rendiScorrevole(albumEl.querySelector('.album-indice'));
  albumEl.addEventListener('keydown', e => { if (e.key === 'Escape') chiudiAlbum(); });
}
export function apriAlbum(m) {
  if (!albumEl) creaAlbum();
  albumModo = m; firmaAlbum = ''; albumEl.hidden = false; document.body.classList.add('con-album');
  collocaAlbum(); riempiAlbum();
}
export function chiudiAlbum() { if (!albumEl || albumEl.hidden) return; albumEl.hidden = true; albumModo = null; document.body.classList.remove('con-album'); N.ridisegna?.(); }
function collocaAlbum() {
  if (!albumEl || albumEl.hidden) return;
  const pc = matchMedia('(min-width: 721px)').matches;
  if (!pc) { albumEl.style.cssText = ''; return; }
  const h = document.querySelector('header').getBoundingClientRect(), s = $('strumenti').getBoundingClientRect();
  albumEl.style.left = s.right + 'px'; albumEl.style.top = h.bottom + 'px';
}
window.addEventListener('resize', collocaAlbum);
function riempiAlbum() {
  if (!albumEl || !albumModo) return;
  const m = albumModo, fonte = FONTI[m], n = navAlbum[m] = navAlbum[m] || { fam: null, q: '', speciale: null };
  const tutte = fonte.voci();
  const firma = [m, n.fam, n.q, n.speciale, versione, pronto].join('§');
  if (firma === firmaAlbum) { segnaAttivi(); return; }
  const g = albumEl.querySelector('.album-griglia'), stessa = firmaAlbum.split('§').slice(0, 4).join('§') === firma.split('§').slice(0, 4).join('§');
  const sopra = stessa ? g.scrollTop : 0; firmaAlbum = firma;
  const indice = albumEl.querySelector('.album-indice'), testa = albumEl.querySelector('.album-testa'), alt = albumEl.querySelector('.album-alto');
  indice.replaceChildren(); testa.replaceChildren(); alt.replaceChildren(); g.replaceChildren();
  const nf = nomiFam(fonte.famiglie);
  if (n.speciale === 'recenti' && !P.mostraRecenti) n.speciale = null;
  if (!n.fam && !n.speciale) n.fam = tutte.find(v => String(v.k) === String(fonte.attivo()))?.fam || tutte[0]?.fam;
  // indice: preferiti, recenti, poi gli ambienti con le loro famiglie
  indice.append(t('h2', 'Album', 'album-titolo'));
  const voce = (img, nome, conta, on, f, simbolo) => {
    const b = bott(null, 'album-voce' + (on ? ' on' : ''), f);
    if (simbolo) b.append(t('b', simbolo, 'simbolo'));
    else { const i = t('i', null, 'figurina' + (fonte.forma === 'campione' ? ' campione' : '')); if (img) i.style.backgroundImage = `url("${img}")`; b.append(i); }
    b.append(t('span', nome), t('small', String(conta))); return b;
  };
  indice.append(voce(null, 'Preferiti', (P.preferiti[m] || []).length, n.speciale === 'preferiti', () => { n.speciale = 'preferiti'; n.q = ''; riempiAlbum(); }, '★'));
  if (P.mostraRecenti) indice.append(voce(null, 'Usati di recente', (P.recenti[m] || []).length, n.speciale === 'recenti', () => { n.speciale = 'recenti'; n.q = ''; riempiAlbum(); }, '⟲'));
  for (const [, nome, fams] of famiglieDi(fonte)) {
    const presenti = fams.filter(f => tutte.some(v => v.fam === f)); if (!presenti.length) continue;
    if (fonte.macro) indice.append(t('div', nome, 'album-macro'));
    for (const f of presenti) indice.append(voce(immagineDi(tutte, [f]), nf[f] || f, tutte.filter(v => v.fam === f).length, !n.speciale && n.fam === f, () => { n.fam = f; n.speciale = null; n.q = ''; riempiAlbum(); }));
  }
  // testata: ricerca, grandezza, chiudi
  testa.append(campoRicerca(n.q, fonte.cerca(tutte.length), q => { n.q = q.trim(); riempiAlbum(); requestAnimationFrame(() => { const i = testa.querySelector('input'); if (i && document.activeElement !== i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }); }), regolaMisura(), bott('✕ Torna alla mappa', 'grande-oro', chiudiAlbum));
  const dopo = () => chiudiAlbum();
  if (n.q) { alt.append(t('div', `Ricerca: “${n.q}”`, 'briciole')); risultati(g, m, fonte, tutte, n.q, dopo); }
  else if (n.speciale) {
    alt.append(t('div', n.speciale === 'preferiti' ? '★ Preferiti' : 'Usati di recente', 'briciole'));
    if (!rigaPersonale(g, m, fonte, tutte, n.speciale, n.speciale === 'preferiti' ? 'Preferiti' : 'Usati di recente', dopo))
      g.append(t('p', n.speciale === 'preferiti' ? 'Ancora nessun preferito: tocca la ★ su una miniatura.' : 'Ancora niente.', 'cassetto-vuoto'));
  } else {
    const macro = fonte.macro?.find(x => x[2].includes(n.fam));
    const lista = tutte.filter(v => v.fam === n.fam), gruppi = sezioni(lista);
    alt.append(t('div', `${macro ? macro[1] + ' › ' : ''}${nf[n.fam] || ''} · ${lista.length} in ${gruppi.length} ${gruppi.length === 1 ? 'gruppo' : 'gruppi'}`, 'briciole'));
    const chips = t('div', null, 'chips salti');
    scriviSezioni(g, m, fonte, gruppi, dopo, gruppi.length > 1 ? chips : null, matchMedia('(min-width: 721px)').matches ? 40 : 0);
    if (gruppi.length > 1) alt.append(chips);
  }
  applicaIconeQui(testa); riapriVarianti(g, m); segnaAttivi(); g.scrollTop = sopra;
  if (!stessa) indice.querySelector('.on')?.scrollIntoView({ block: 'nearest' });
}

// ---------- Foglio trascinabile sul telefono ----------
{
  const man = $('cassetto-maniglia'); let presa = null;
  const applica = h => { if (h) document.getElementById('app').style.setProperty('--alt-cassetto', h + 'px'); };
  applica(P.altezza);
  man.addEventListener('pointerdown', e => { man.setPointerCapture(e.pointerId); presa = { y: e.clientY, h: cassetto.getBoundingClientRect().height }; });
  man.addEventListener('pointermove', e => {
    if (!presa) return;
    const tot = document.querySelector('main').getBoundingClientRect().height;
    const h = Math.round(Math.max(140, Math.min(tot - 30, presa.h + presa.y - e.clientY)));
    applica(h); P.altezza = h;
  });
  const fine = () => { if (presa) { presa = null; salvaLS('atelier.altezzaCassetto', P.altezza); N.ridisegna?.(); } };
  man.addEventListener('pointerup', fine); man.addEventListener('pointercancel', fine);
  man.addEventListener('dblclick', () => { const tot = document.querySelector('main').getBoundingClientRect().height; P.altezza = cassetto.getBoundingClientRect().height < tot * .7 ? Math.round(tot - 30) : Math.round(tot * .5); applica(P.altezza); salvaLS('atelier.altezzaCassetto', P.altezza); });
}
