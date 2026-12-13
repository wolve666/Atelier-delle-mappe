// Atelier · "Stanze pronte": una stanza intera (pavimento, muri, porta, arredi e luci) generata a caso
// dentro un rettangolo di caselle scelto dal master. Usa solo illustrazioni dipinte del catalogo:
// pavimenti (terreni), materiali dei muri e oggetti. Tutto quello che nasce è un elemento normale,
// quindi dopo si sposta, si gira, si cambia o si cancella come sempre.
//
// Convenzione delle illustrazioni dall'alto: il "dietro" di un mobile è in alto nell'immagine
// (letti, librerie, camini, banconi). Contro il muro in alto rot = 0, a destra 90, in basso 180, a sinistra 270.
import { TERRENI, OGGETTI, MATERIALI, uid } from '../ponte/scena.js';
import { STRATO } from './render.js';

// ---------- Ambienti ----------
// pavimenti/muri: chiavi del catalogo (si usa la prima disponibile a caso); porte: tipi di apertura.
// fulcro: il pezzo importante, contro il muro di fronte alla porta. parete: mobili contro i muri.
// angoli: nei quattro angoli. tavoli: tavolo con sedie intorno. file: file ordinate (panche, sarcofagi, brande).
// mezzo: un pezzo al centro. tappeti: sotto a tutto. minuti: piccole cose sparse. luci: fonti di luce vere.
// aperto: niente muri, il bordo è fatto di terreno che blocca (grotte) o di alberi (radure).
export const AMBIENTI_STANZA = [
  { id: 'taverna', nome: 'Taverna',
    pavimenti: ['assi-scure', 'assi-vecchie', 'assi-chiare', 'legno'], muri: ['legno', 'graticcio', 'pietra', 'tronchi-squadrati', 'graticcio-vecchio'],
    porte: ['porta', 'doppia'], finestre: 2,
    fulcro: ['bancone-spillatori', 'bancone-bottiglie', 'bancone-dritto'],
    parete: ['camino-pietra', 'botti-fila', 'scaffale-vini', 'barili', 'palco-bardo', 'bacheca-avvisi', 'panca-taverna', 'barile', 'casse'],
    angoli: ['barile', 'botte-piccola', 'scaffale-angolo', 'pianta-vaso', 'cassa'],
    tavoli: { tavolo: ['tavolo-taverna-pieno', 'tavolo-taverna-rotondo', 'tavolo-taverna-vuoto', 'tavolo-dadi', 'tavolo-zuppa'], sedie: ['sgabello', 'sedia-semplice', 'sgabello-ceppo', 'sedia'] },
    minuti: ['boccale-rovesciato', 'cane-taverna', 'gatto-taverna', 'carte-sparse', 'monete-sparse', 'ossa-pollo', 'pozzanghera-birra', 'dadi', 'cappello-terra', 'bottiglia-rotta'],
    luci: ['lanterna', 'candela'] },
  { id: 'camera', nome: 'Camera da letto',
    pavimenti: ['assi-chiare', 'parquet-spina', 'assi-scure', 'legno'], muri: ['intonaco', 'graticcio', 'legno', 'intonaco-bianco', 'pietra'],
    porte: ['porta'], finestre: 1,
    fulcro: ['letto-matrimoniale', 'letto-baldacchino', 'letto-locanda', 'letto-singolo'],
    parete: ['armadio-quercia', 'cassettiera-bassa', 'baule-viaggio', 'specchio-toletta', 'scrittoio-nobile', 'credenza', 'cassapanca', 'catino-locanda', 'camino-pietra'],
    angoli: ['comodino-candela', 'vaso-fiori', 'attaccapanni', 'baule-ospite'],
    tappeti: ['tappeto-rosso-oro', 'tappeto-blu', 'tappeto-ovale', 'tappeto-pelle-orso', 'tappeto-verde'],
    mezzo: ['poltroncina', 'tavolino-tè'],
    minuti: ['stivali', 'vestiti-terra', 'candela-spenta', 'libro-aperto', 'vaso-notte', 'gattino'],
    luci: ['candela'] },
  { id: 'biblioteca', nome: 'Biblioteca',
    pavimenti: ['pavimento-biblioteca', 'parquet-quadri', 'parquet-intarsio', 'assi-scure'], muri: ['pietra', 'legno', 'conci', 'pietra-scolpita'],
    porte: ['porta', 'doppia'], finestre: 1,
    fulcro: ['scrivania-studioso', 'scrivania-mago', 'leggio-libro'],
    parete: ['libreria-alta', 'libreria-doppia', 'libreria-alta', 'scaffale-rotoli', 'libreria-alta', 'mensola-libri', 'libreria-vuota'],
    angoli: ['scala-biblioteca', 'globo', 'carrello-libri', 'pianta-vaso'],
    tavoli: { tavolo: ['tavolo-biblioteca', 'tavolo-lettura'], sedie: ['sedia-schienale-alto', 'sedia'] },
    tappeti: ['tappeto-bordeaux', 'tappeto-nobile', 'tappeto-geometrico'],
    minuti: ['pila-libri', 'libri-sparsi', 'rotolo-aperto', 'fogli-sparsi', 'calamaio', 'gatto-nero', 'libro-aperto'],
    luci: ['candela', 'lanterna'] },
  { id: 'alchimia', nome: 'Laboratorio',
    pavimenti: ['pavimento-alchimia', 'pietra-consumata', 'lastre-ardesia'], muri: ['pietra', 'mattoni', 'conci-antichi', 'mattoni-scuri'],
    porte: ['porta', 'porta'], finestre: 0,
    fulcro: ['banco-alchimia', 'fornace-alchemica', 'distillatore'],
    parete: ['scaffale-ingredienti', 'alambicco-grande', 'scaffale-barattoli', 'libreria-alta', 'gabbia-topi', 'sacchi-erbe', 'bobina-fulmine', 'crogiolo'],
    angoli: ['barile-acido', 'vasca-homunculus', 'cristalli-crescita', 'barile'],
    mezzo: ['calderone-pozione', 'tavolo-dissezione', 'cerchio-arcano-blu'],
    minuti: ['fiale-colorate', 'macchia-acido', 'provette', 'libro-ricette', 'pozione', 'fumo-verde', 'alambicchi-rotti'],
    luci: ['candela', 'braciere'] },
  { id: 'cucina', nome: 'Cucina',
    pavimenti: ['cotto', 'cotto-esagoni', 'pietra-consumata', 'terra-battuta-interno'], muri: ['pietra', 'intonaco', 'mattoni', 'graticcio'],
    porte: ['porta'], finestre: 1,
    fulcro: ['camino-pietra', 'forno-locanda', 'focolare-pentola', 'forno-pane'],
    parete: ['piano-lavoro', 'lavello-pietra', 'scaffale-barattoli', 'mensola-spezie', 'pentole-fila', 'barili-farina', 'madia', 'credenza', 'mensola-piatti'],
    angoli: ['barile-acqua', 'sacco-farina', 'cesto-legna', 'sacco-cipolle'],
    tavoli: { tavolo: ['tavolo-cucina', 'tavolo-verdure', 'tavolo-macellaio'], sedie: ['sgabello', 'sgabello-tre-piedi'] },
    minuti: ['cesto-frutta', 'pagnotta', 'cavolo', 'zucca', 'piatti-sporchi', 'gattino', 'secchio'],
    luci: ['lanterna'] },
  { id: 'magazzino', nome: 'Magazzino',
    pavimenti: ['pietra-consumata', 'assi-vecchie', 'terra-battuta-interno', 'segrete'], muri: ['pietra', 'legno', 'secco', 'mattoni-vecchi'],
    porte: ['doppia', 'porta'], finestre: 0,
    parete: ['casse', 'barili', 'scaffale-vuoto', 'sacchi', 'botti-fila', 'casse-vino', 'scaffale-attrezzi', 'cassa', 'anfore'],
    angoli: ['barile', 'sacchi', 'casse', 'botte-grande'],
    mezzo: ['casse', 'barili', 'bancale'],
    minuti: ['sacco', 'cassa', 'barile', 'corda', 'topo', 'ragnatela', 'paglia'],
    luci: ['lanterna'] },
  { id: 'cantina', nome: 'Cantina',
    pavimenti: ['pietra-consumata', 'segrete', 'segrete-bagnate', 'terra-battuta-interno'], muri: ['pietra', 'conci-antichi', 'secco', 'mattoni-vecchi'],
    porte: ['porta'], finestre: 0,
    fulcro: ['botte-spillatore', 'tino', 'torchio'],
    parete: ['botte-grande', 'botti-fila', 'rastrelliera-bottiglie', 'scaffale-vini', 'casse-vino', 'botte-grande', 'otri'],
    angoli: ['barilotto', 'botte-rotta', 'bottiglie-polverose', 'ragno-cantina'],
    minuti: ['bottiglie-polverose', 'ragnatela', 'topo', 'sidro', 'imbuto-tubo'],
    luci: ['candela', 'lanterna'] },
  { id: 'fucina', nome: 'Fucina',
    pavimenti: ['terra-battuta-interno', 'pietra-consumata', 'lastre-ardesia'], muri: ['pietra', 'mattoni', 'secco', 'conci'],
    porte: ['doppia', 'porta'], finestre: 0,
    fulcro: ['forgia-accesa', 'forgia'],
    parete: ['rastrelliera-spade', 'rastrelliera-lance', 'mantice-grande', 'barre-ferro', 'armatura-supporto', 'carbone-mucchio', 'mola-pedale', 'catene-rotoli'],
    angoli: ['secchio-tempra', 'carbone-mucchio', 'barile'],
    mezzo: ['incudine-martello'],
    minuti: ['tenaglie', 'ferri-cavallo', 'elmi', 'spada-incompiuta', 'secchio'],
    luci: ['braciere'] },
  { id: 'cappella', nome: 'Cappella',
    pavimenti: ['tempio-bianco', 'marmo', 'lastre-arenaria', 'marmo-scacchi'], muri: ['marmo', 'pietra', 'conci-chiari', 'pietra-bianca-oro'],
    porte: ['doppia', 'porta'], finestre: 2, finestra: 'vetrata',
    fulcro: ['altare-marmo', 'altare-oro', 'altare-pietra', 'altare-luna'],
    file: { cose: ['banco-chiesa', 'banco-nobile', 'panca-pietra'], corsia: true, guarda: 'fulcro' },
    parete: ['statua-angelo', 'candelabro-alto', 'statua-saggio', 'acquasantiera', 'statua-dea'],
    angoli: ['candelabro-alto', 'vaso-gigli', 'campana'],
    tappeti: ['tappeto-navata'],
    minuti: ['candele-gruppo', 'fiori-offerta', 'lumini', 'cuscini-preghiera'],
    luci: ['candela', 'braciere'] },
  { id: 'tempio-oscuro', nome: 'Tempio oscuro',
    pavimenti: ['tempio-oscuro', 'pietra-sangue', 'lastre-rune', 'pavimento-negromante'], muri: ['pietra', 'ossidiana', 'fortezza-scura', 'rovina-annerita', 'ossa'],
    porte: ['porta', 'segreta'], finestre: 0,
    fulcro: ['altare-sacrificale', 'altare-maledetto', 'idolo-tentacoli', 'statua-velata', 'trono-ossa'],
    parete: ['statua-demone', 'stendardo-culto', 'teschi-pila', 'gabbia-sacrificio', 'statua-piangente', 'colonna-maledetta', 'ossario-parete'],
    angoli: ['candele-nere', 'braciere-oscuro', 'teschi-pila'],
    mezzo: ['cerchio-evocazione', 'pentacolo', 'pentagramma-sangue'],
    minuti: ['candele-nere', 'ossa-sparse', 'sangue', 'pugnale-rituale', 'libro-proibito', 'catene-pavimento', 'maschere-culto'],
    luci: ['candela', 'braciere'] },
  { id: 'cripta', nome: 'Cripta',
    pavimenti: ['segrete', 'pietra-crepe', 'lastre-rune', 'pietra-consumata'], muri: ['pietra', 'conci-antichi', 'rovina', 'ossa', 'secco'],
    porte: ['porta', 'cancello', 'segreta'], finestre: 0,
    fulcro: ['sarcofago-cavaliere', 'sarcofago-regina', 'altare-tomba', 'statua-mietitore'],
    file: { cose: ['sarcofago', 'sarcofago-aperto', 'sarcofago-rotto', 'tomba', 'bara'], corsia: true, guarda: 'muro' },
    parete: ['nicchie-ossa', 'loculi', 'urne-cinerarie', 'ossario', 'lapide-angelo'],
    angoli: ['ragnatela-angolo', 'candele', 'urna', 'ragnatela'],
    minuti: ['ossa-sparse', 'teschio', 'ossa', 'ragnatela', 'candele-colate', 'fiori-tomba'],
    luci: ['candela'] },
  { id: 'prigione', nome: 'Prigione',
    pavimenti: ['segrete-paglia', 'segrete', 'segrete-bagnate', 'pietra-crepe'], muri: ['pietra', 'secco', 'conci-antichi', 'fortezza-scura'],
    porte: ['cancello', 'porta'], finestre: 0, finestra: 'finestra-sbarre',
    parete: ['pagliericcio-cella', 'catene-muro', 'ceppi-piedi', 'pagliericcio-cella', 'catene-muro', 'gogna', 'gabbia-appesa'],
    angoli: ['secchio-acqua-prigione', 'paglia', 'ragnatela', 'vaso-notte'],
    mezzo: ['tavolo-strumenti', 'braciere-ferri', 'ceppo-boia'],
    minuti: ['ciotola-prigioniero', 'ossa', 'topo', 'catene', 'paglia', 'teschio'],
    luci: ['torcia'] },
  { id: 'trono', nome: 'Sala del trono',
    pavimenti: ['pavimento-palazzo', 'marmo-scacchi', 'marmo', 'pietra-castello', 'marmo-rosa'], muri: ['castello', 'marmo', 'pietra', 'conci-chiari', 'castello-chiaro'],
    porte: ['doppia'], finestre: 2,
    fulcro: ['trono-oro', 'trono-pietra', 'trono-ferro', 'trono-regina'],
    file: { cose: ['colonna-sala', 'colonna-castello', 'colonna-marmo-bianco'], corsia: true, colonne: true },
    parete: ['stendardo-reale', 'guardia-statua', 'armatura-cavaliere', 'braciere-sala', 'arazzo-sala'],
    angoli: ['braciere-sala', 'statua-re', 'armatura-dorata'],
    tappeti: ['tappeto-trono', 'tappeto-sala'],
    minuti: ['candele-gruppo', 'monete-sparse', 'calice-sacro', 'pergamena-preghiera'],
    luci: ['braciere'] },
  { id: 'caserma', nome: 'Caserma',
    pavimenti: ['assi-vecchie', 'pietra-castello', 'pietra-consumata'], muri: ['pietra', 'legno', 'castello', 'palizzata'],
    porte: ['porta'], finestre: 1,
    parete: ['brande-soldati', 'cassetta-soldato', 'rastrelliera-lance-caserma', 'rastrelliera-armi', 'brande-soldati', 'scudi-parete', 'mantelli-ganci', 'lavagna-turni'],
    angoli: ['barile-frecce', 'cassa-armi', 'manichino-allenamento'],
    tavoli: { tavolo: ['tavolo-soldati', 'tavolo-comando', 'tavolo-dadi'], sedie: ['sgabello', 'panca-corta'] },
    minuti: ['elmetto-terra', 'stivali-fila', 'dadi', 'boccale-rovesciato', 'corno'],
    luci: ['torcia', 'lanterna'] },
  { id: 'casa-povera', nome: 'Casa povera',
    pavimenti: ['terra-battuta-interno', 'paglia-pavimento', 'assi-rotte', 'stuoie'], muri: ['fango-paglia', 'graticcio-vecchio', 'secco', 'tronchi', 'canne'],
    porte: ['porta'], finestre: 1,
    fulcro: ['fuoco-pietre', 'focolare-centrale'],
    parete: ['giaciglio-paglia', 'cassa-vestiti', 'stuoia-dormire', 'scopa', 'cesto-rotto', 'secchio-bucato'],
    angoli: ['cesto-legna', 'secchio', 'sacco'],
    tavoli: { tavolo: ['tavolo-grezzo'], sedie: ['sgabello-grezzo'] },
    minuti: ['ciotole-legno', 'pentola-annerita', 'coperta-stracci', 'gattino', 'topo'],
    luci: ['candela'] },
  { id: 'grotta', nome: 'Grotta', aperto: 'roccia',
    pavimenti: ['grotta-umida', 'grotta', 'grotta-calcarea', 'grotta-sabbiosa'], bordo: ['parete-grotta', 'roccia-massiccia', 'roccia'],
    parete: ['stalagmite', 'masso', 'massi-gruppo', 'stalagmite', 'roccia-licheni'],
    mezzo: ['pozza-cristallo', 'falo-piccolo', 'scheletro-avventuriero', 'cristallo-luminoso'],
    minuti: ['funghi-gruppo', 'fungo-luminoso', 'sassi-fiume', 'ossa-sparse', 'cristalli', 'muschio', 'sasso', 'teschio'],
    luci: [] },
  { id: 'radura', nome: 'Radura nel bosco', aperto: 'alberi',
    pavimenti: ['prato', 'prato-fiorito', 'sottobosco', 'tappeto-muschio'], bordoTerreno: ['sottobosco', 'sottobosco-felci', 'foglie-secche'],
    alberi: ['quercia', 'faggio', 'albero', 'castagno', 'abete', 'albero-grande', 'tiglio'],
    parete: ['cespuglio', 'cespuglio-bacche', 'felci', 'tronco-caduto', 'masso-muschio', 'ceppo-muschio'],
    mezzo: ['falo', 'cerchio-pietre', 'cerchio-funghi', 'pozza-stelle', 'masso-muschio'],
    minuti: ['margherite', 'papaveri', 'funghi-gruppo', 'fiore', 'ciuffo', 'sasso', 'felci-ciuffo', 'foglie'],
    luci: [] },
];

// ---------- Aiuti ----------
const info = t => OGGETTI.find(o => o.tipo === t);
const idTerreno = k => TERRENI.find(t => t.chiave === k)?.id;
function caso(seme) { let s = (seme >>> 0) || 1; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// Genera la stanza nella scena sc, rettangolo r = {x, y, w, h} in caselle intere.
// Ritorna gli id di quello che ha creato e il terreno che c'era prima (per "Un'altra").
export function generaStanza(sc, r, idAmbiente, arredi = 1, seme = Math.floor(Math.random() * 1e9)) {
  const R = caso(seme), uno = l => l[Math.floor(R() * l.length)];
  const amb = idAmbiente === 'caso' || !AMBIENTI_STANZA.some(a => a.id === idAmbiente) ? uno(AMBIENTI_STANZA) : AMBIENTI_STANZA.find(a => a.id === idAmbiente);
  const c = l => { const ok = (l || []).filter(info); return ok.length ? uno(ok) : null; };
  const W = sc.griglia.w, H = sc.griglia.h;
  const x0 = Math.max(0, Math.min(W - r.w, r.x)), y0 = Math.max(0, Math.min(H - r.h, r.y));
  const w = Math.min(r.w, W), h = Math.min(r.h, H);
  const fatto = { rett: { x: x0, y: y0, w, h }, ambiente: amb.id, muri: [], aperture: [], oggetti: [], terreno: [] };
  for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) fatto.terreno.push(sc.terreno[y * W + x]);

  // pavimento
  const pav = idTerreno(uno((amb.pavimenti || []).filter(idTerreno)) || '') ?? 4;
  for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) sc.terreno[y * W + x] = pav;

  const occ = new Uint8Array(w * h); // caselle occupate, in coordinate della stanza
  const libera = (cx, cy, n, m = n) => { for (let y = cy; y < cy + m; y++) for (let x = cx; x < cx + n; x++) if (x < 0 || y < 0 || x >= w || y >= h || occ[y * w + x]) return false; return true; };
  const occupa = (cx, cy, n, m = n) => { for (let y = cy; y < cy + m; y++) for (let x = cx; x < cx + n; x++) if (x >= 0 && y >= 0 && x < w && y < h) occ[y * w + x] = 1; };
  const metti = (tipo, x, y, rot = 0, scala = 1, extra = {}) => {
    const o = { id: uid(), tipo, x: +(x0 + x).toFixed(3), y: +(y0 + y).toFixed(3), rot: Math.round(rot) % 360, scala: +scala.toFixed(2), var: Math.floor(R() * 1e6), ...extra };
    sc.oggetti.push(o); fatto.oggetti.push(o.id); return o;
  };
  const dimDi = t => info(t)?.dim || 1;
  // lati: 0 su, 1 destra, 2 giù, 3 sinistra; lunghezza del lato in caselle
  const lungo = l => (l % 2 ? h : w);
  let lato = Math.floor(R() * 4), porta = null;

  // ---------- muri e porta (o bordo naturale) ----------
  if (!amb.aperto) {
    const mat = MATERIALI.find(m => m.id === uno((amb.muri || []).filter(id => MATERIALI.some(m => m.id === id)))) || MATERIALI[0];
    const sp = w * h > 120 ? .5 : .25;
    const muro = { id: uid(), punti: [[x0, y0], [x0 + w, y0], [x0 + w, y0 + h], [x0, y0 + h]], chiuso: true, spessore: sp, materiale: mat.id, colore: mat.colore, tratti: {} };
    sc.muri.push(muro); fatto.muri.push(muro.id);
    // la porta: tipo dell'ambiente, larga 2 se doppia e il lato lo permette
    let tipo = uno(amb.porte || ['porta']); if (tipo === 'doppia' && lungo(lato) < 5) tipo = 'porta';
    const lw = tipo === 'doppia' ? 2 : 1, L = lungo(lato);
    const k = Math.max(1, Math.min(L - 1 - lw, Math.floor(R() * (L - lw - 1)) + 1)); // mai negli angoli
    const centro = L < 4 ? L / 2 : k + lw / 2;
    // sul lato 2 e 3 il muro va al contrario (da destra a sinistra, dal basso in alto)
    const t = (lato === 2 || lato === 3) ? 1 - centro / L : centro / L;
    const ap = { id: uid(), muro: muro.id, seg: lato, t: +t.toFixed(4), larghezza: lw, tipo, aperta: false, verso: 1 };
    sc.aperture.push(ap); fatto.aperture.push(ap.id);
    porta = { lato, da: Math.floor(centro - lw / 2), lw };
    // davanti alla porta resta libero un corridoio di due caselle
    for (let d = 0; d < 2; d++) for (let i = -1; i <= lw; i++) {
      const a = porta.da + i; if (a < 0 || a >= L) continue;
      const [cx, cy] = lato === 0 ? [a, d] : lato === 2 ? [a, h - 1 - d] : lato === 1 ? [w - 1 - d, a] : [d, a];
      occ[cy * w + cx] = 1;
    }
    // finestre sugli altri lati
    const nf = Math.round((amb.finestre || 0) * Math.min(1.5, (w + h) / 16));
    for (let i = 0, prove = 0; i < nf && prove < 20; prove++) {
      const s = Math.floor(R() * 4); if (s === lato) continue;
      const Ls = lungo(s); if (Ls < 4) continue;
      const pos = 1.5 + Math.floor(R() * (Ls - 3));
      const tt = (s === 2 || s === 3) ? 1 - pos / Ls : pos / Ls;
      if (sc.aperture.some(a => a.muro === muro.id && a.seg === s && Math.abs(a.t - tt) * Ls < 2)) continue;
      const f = { id: uid(), muro: muro.id, seg: s, t: +tt.toFixed(4), larghezza: 1, tipo: 'finestra' };
      if (amb.finestra && info(amb.finestra)) f.disegno = amb.finestra;
      sc.aperture.push(f); fatto.aperture.push(f.id); i++;
    }
  } else {
    // bordo naturale: un anello irregolare, con un varco largo 2-3 caselle sul lato della "porta"
    const L = lungo(lato), varco = Math.floor(L / 2 - 1 + (R() - .5) * Math.max(0, L - 6)), largo = 2 + (R() < .5 ? 1 : 0);
    porta = { lato, da: Math.max(1, Math.min(L - 1 - largo, varco)), lw: largo };
    const bordo = idTerreno(uno((amb.bordo || amb.bordoTerreno || []).filter(idTerreno)) || '');
    const rum = Array.from({ length: w + h + 8 }, () => R());
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const d = Math.min(x, y, w - 1 - x, h - 1 - y), sp = (w > 6 && h > 6 ? 1 : 0) + (rum[(x * 7 + y * 3) % rum.length] < .35 ? 1 : 0);
      const lt = y === d ? 0 : (w - 1 - x) === d ? 1 : (h - 1 - y) === d ? 2 : 3, a = lt % 2 ? y : x;
      const nelVarco = lt === porta.lato && a >= porta.da && a < porta.da + porta.lw;
      if (d < sp + (d === 0 ? 1 : 0) && !nelVarco) {
        if (amb.aperto === 'roccia' && bordo != null) sc.terreno[(y0 + y) * W + x0 + x] = bordo;
        else if (bordo != null) sc.terreno[(y0 + y) * W + x0 + x] = bordo;
        occ[y * w + x] = 1;
      }
    }
    // alberi tutto intorno (radura): fitti sul bordo, mai nel varco
    if (amb.aperto === 'alberi') {
      const passo = 1.6;
      for (let l = 0; l < 4; l++) for (let a = .6; a < lungo(l) - .3; a += passo * (.8 + R() * .5)) {
        if (l === porta.lato && a > porta.da - .6 && a < porta.da + porta.lw + .6) continue;
        const dentro = .5 + R() * .7;
        const [x, y] = l === 0 ? [a, dentro] : l === 2 ? [a, h - dentro] : l === 1 ? [w - dentro, a] : [dentro, a];
        const t = c(amb.alberi); if (t) metti(t, x, y, R() * 360, .85 + R() * .35);
      }
    }
  }

  // ---------- arredi ----------
  const opposto = (lato + 2) % 4;
  // un mobile contro il lato l, a partire dalla casella a, largo n (sul lato) e profondo m
  const controMuro = (tipo, l, a, scala = 1) => {
    const d = dimDi(tipo) * scala, n = Math.max(1, Math.ceil(d - .15)), m = n, sp = amb.aperto ? 0 : .12;
    const [cx, cy, nx, ny] = l === 0 ? [a, 0, n, m] : l === 2 ? [a, h - m, n, m] : l === 1 ? [w - m, a, m, n] : [0, a, m, n];
    if (!libera(cx, cy, nx, ny)) return false;
    occupa(cx, cy, nx, ny);
    const lungoC = a + n / 2, prof = sp + d / 2 * .92;
    const [x, y] = l === 0 ? [lungoC, prof] : l === 2 ? [lungoC, h - prof] : l === 1 ? [w - prof, lungoC] : [prof, lungoC];
    metti(tipo, x, y, l * 90, scala); return true;
  };
  const suUnMuro = (tipo, prove = 25) => {
    if (!tipo) return false;
    for (let i = 0; i < prove; i++) {
      const l = Math.floor(R() * 4), n = Math.max(1, Math.ceil(dimDi(tipo) - .15));
      if (lungo(l) < n) continue;
      if (controMuro(tipo, l, Math.floor(R() * (lungo(l) - n + 1)))) return true;
    }
    return false;
  };
  const area = w * h, quanti = k => Math.max(0, Math.round(k * arredi));

  // tappeto al centro, sotto a tutto
  const tap = c(amb.tappeti);
  if (tap && w >= 4 && h >= 4) {
    const navata = tap === 'tappeto-navata' || tap === 'tappeto-trono', vert = porta.lato % 2 === 0;
    const sc_ = Math.min(navata ? Math.max(w, h) - 2 : Math.min(w, h) - 2, 4) / dimDi(tap);
    metti(tap, w / 2, h / 2, navata ? (vert ? 0 : 90) : (w >= h ? 90 : 0) * (R() < .5 ? 1 : 0), Math.max(.8, sc_), { strato: STRATO.sotto });
  }
  // fulcro: contro il muro di fronte alla porta, al centro
  const ful = c(amb.fulcro);
  if (ful) {
    const n = Math.max(1, Math.ceil(dimDi(ful) - .15)), L = lungo(opposto);
    controMuro(ful, opposto, Math.max(0, Math.floor((L - n) / 2))) || suUnMuro(ful);
  }
  // file ordinate (panche, sarcofagi, colonne): lungo l'asse porta → fulcro, con una corsia in mezzo
  if (amb.file) {
    const cosa = c(amb.file.cose);
    if (cosa) {
      const vert = porta.lato % 2 === 0; // porta su/giù: le file si susseguono in verticale
      const Lp = vert ? h : w, Lt = vert ? w : h, d = dimDi(cosa);
      const passo = amb.file.colonne ? 3 : Math.max(1.6, d + .5), colonne = amb.file.colonne;
      const posT = colonne ? [1.5, Lt - 1.5] : [];
      if (!colonne) { // due blocchi ai lati della corsia centrale
        const mezzo = Lt / 2, lar = Math.max(1, Math.ceil(d));
        if (Lt >= lar * 2 + 3) posT.push(mezzo - 1 - lar / 2, mezzo + 1 + lar / 2); else posT.push(mezzo);
      }
      const rotFile = amb.file.guarda === 'fulcro' ? ({ 0: 0, 2: 180, 1: 90, 3: 270 })[porta.lato] : vert ? 90 : 0;
      for (let p = 2.2; p < Lp - 2; p += passo) for (const t of posT) {
        const [x, y] = vert ? [t, p] : [p, t], cx = Math.floor(x - d / 2 + .5), cy = Math.floor(y - d / 2 + .5), n = Math.max(1, Math.ceil(d - .2));
        if (!libera(cx, cy, n, n)) continue;
        occupa(cx, cy, n, n); metti(cosa, x, y, rotFile);
      }
    }
  }
  // un pezzo al centro
  const mez = c(amb.mezzo);
  if (mez && area >= 12) {
    const d = dimDi(mez), n = Math.max(1, Math.ceil(d - .15)), cx = Math.floor((w - n) / 2), cy = Math.floor((h - n) / 2);
    if (libera(cx, cy, n, n)) { occupa(cx, cy, n, n); metti(mez, cx + n / 2, cy + n / 2, amb.aperto ? R() * 360 : 0); }
  }
  // tavoli con le sedie intorno
  if (amb.tavoli && w >= 4 && h >= 4) {
    const nt = quanti(Math.max(1, Math.floor(area / 22)));
    for (let i = 0, prove = 0; i < nt && prove < 60; prove++) {
      const tav = c(amb.tavoli.tavolo); if (!tav) break;
      const d = dimDi(tav), n = Math.max(1, Math.ceil(d - .1));
      const cx = 1 + Math.floor(R() * Math.max(1, w - n - 2)), cy = 1 + Math.floor(R() * Math.max(1, h - n - 2));
      if (!libera(cx - 1, cy - 1, n + 2, n + 2)) continue;
      occupa(cx - 1, cy - 1, n + 2, n + 2);
      const mx = cx + n / 2, my = cy + n / 2, giro = R() < .3 ? 90 : 0;
      metti(tav, mx, my, giro);
      const sedia = c(amb.tavoli.sedie), r_ = d / 2 + .4;
      if (sedia) for (const [dx, dy, rot] of [[0, -1, 0], [0, 1, 180], [-1, 0, 270], [1, 0, 90]]) if (R() < .8) metti(sedia, mx + dx * r_, my + dy * r_, rot + (R() - .5) * 20, 1);
      i++;
    }
  }
  // angoli
  if (amb.angoli) for (const [ax, ay] of [[0, 0], [w - 1, 0], [0, h - 1], [w - 1, h - 1]]) {
    if (R() > .75 * arredi || !libera(ax, ay, 1, 1)) continue;
    const t = c(amb.angoli); if (!t) continue;
    occupa(ax, ay, 1, 1); const sp = amb.aperto ? 0 : .12, d = Math.min(1, dimDi(t)) / 2;
    metti(t, ax ? w - sp - d : sp + d, ay ? h - sp - d : sp + d, R() * 40 - 20);
  }
  // mobili contro i muri
  const perimetro = 2 * (w + h);
  for (let i = 0, n = quanti(perimetro / 3.2); i < n; i++) suUnMuro(c(amb.parete), 12);
  // luci vere (fanno luce nella vista di gioco): vicino ai muri, distribuite
  if (amb.luci?.length) {
    const nl = Math.max(1, Math.round(area / 25));
    for (let i = 0, prove = 0; i < nl && prove < 40; prove++) {
      const t = c(amb.luci); if (!t) break;
      const x = Math.floor(R() * w), y = Math.floor(R() * h);
      if (occ[y * w + x]) continue;
      occ[y * w + x] = 1; metti(t, x + .5, y + .5, 0); i++;
    }
  }
  // piccole cose sparse (non occupano: stanno sul pavimento, ma mai sopra i mobili)
  for (let i = 0, n = quanti(area / 8), prove = 0; i < n && prove < n * 8; prove++) {
    const t = c(amb.minuti); if (!t) break;
    const x = Math.floor(R() * w), y = Math.floor(R() * h);
    if (occ[y * w + x]) continue;
    occ[y * w + x] = 1; metti(t, x + .2 + R() * .6, y + .2 + R() * .6, R() * 360, Math.min(1, .8 / dimDi(t)) * (.85 + R() * .3)); i++; // le piccole cose restano piccole
  }
  return fatto;
}

// Toglie dalla scena quello che una generazione aveva messo e rimette il terreno di prima.
export function togliStanza(sc, f) {
  if (!f) return;
  const m = new Set(f.muri), a = new Set(f.aperture), o = new Set(f.oggetti);
  sc.muri = sc.muri.filter(x => !m.has(x.id));
  sc.aperture = sc.aperture.filter(x => !a.has(x.id) && !m.has(x.muro));
  sc.oggetti = sc.oggetti.filter(x => !o.has(x.id));
  const { x, y, w, h } = f.rett, W = sc.griglia.w;
  let i = 0; for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) { if (xx < W && yy < sc.griglia.h) sc.terreno[yy * W + xx] = f.terreno[i]; i++; }
}
