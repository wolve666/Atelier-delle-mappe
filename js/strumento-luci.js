// Atelier · strumento "Luci": ambiente, fonti di luce, zone buie, vista dei PG e nebbia di guerra.
import { OGGETTI, AMBIENTI, LUCI_PEDINA, ZONE, uid } from '../ponte/scena.js';
import { A, N, dentro, arrot, bottone, sep, etichetta, el, sceltaColore } from './app.js';
import { TIPI_LUCE, TIPO_LUCE, EFFETTI, TAVOLOZZA_LUCI, luceDi, haLuce } from './fonti-luce.js';
import { raggioOggetto } from './render.js';
import { vistaLuce, pennelloNebbia, scopriTutto } from './luce.js';
import { CELLA } from './render.js';
import { semplifica } from './geometria.js';
import { agganciaPedina, pedinaDentro } from './misure.js';

const sc = () => A.sc, opz = A.opz, stato = A.stato;
Object.assign(opz, { modoLuce: 'pedina', fonte: 'torcia', zona: 'buio', raggioNebbia: 1.5, posaLuce: 'metti' });
const INFO = t => OGGETTI.find(o => o.tipo === t);
const SCUROVISIONE = [[0, 'No'], [12, '18 m'], [24, '36 m']];
const CONI = [[360, 'Tutto intorno'], [150, 'Cono 150°'], [90, 'Cono 90°']];

const pedinaSotto = p => [...sc().pedine].reverse().find(d => d.x != null && p.x >= d.x && p.y >= d.y && p.x < d.x + (d.taglia || 1) && p.y < d.y + (d.taglia || 1));
const fonteSotto = p => [...sc().oggetti].reverse().find(o => haLuce(o) && Math.hypot(o.x - p.x, o.y - p.y) < Math.max(.45, raggioOggetto(o) / CELLA * .8));
const oggettoSotto = p => [...sc().oggetti].reverse().find(o => o.tipo !== 'punto-luce' && Math.hypot(o.x - p.x, o.y - p.y) < Math.max(.4, raggioOggetto(o) / CELLA * .85));
// La luce scelta per un oggetto (sempre un oggetto da poter ritoccare, anche se era quella predefinita)
const luceScritta = o => (o.luce && typeof o.luce === 'object') ? o.luce : (o.luce = { tipo: luceDi(o, true)?.tipo || opz.fonte });
const luceSel = () => stato.sel?.tipo === 'oggetto' && haLuce(stato.sel.o) ? stato.sel.o : null;
// Posa una luce del tipo scelto: l'oggetto disegnato se il tipo ne ha uno (candela, torcia…), altrimenti un punto luce.
function nuovaLuce(p) {
  const t = TIPO_LUCE[opz.fonte] || TIPO_LUCE.torcia, disegnato = t.oggetto && INFO(t.oggetto);
  const o = { id: uid(), tipo: disegnato ? t.oggetto : 'punto-luce', x: arrot(p.x), y: arrot(p.y), rot: 0, scala: 1, var: Math.floor(Math.random() * 1e6) };
  if (!disegnato) o.luce = { tipo: t.id };
  return o;
}
const dentroPoligono = (p, pts) => { let c = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [xi, yi] = pts[i], [xj, yj] = pts[j]; if ((yi > p.y) !== (yj > p.y) && p.x < (xj - xi) * (p.y - yi) / (yj - yi) + xi) c = !c; } return c; };

export const luci = {
  nome: 'Luci',
  inizio(p, g) {
    const m = opz.modoLuce;
    if (m === 'pedina') {
      const d = pedinaSotto(p);
      if (d) { stato.sel = { tipo: 'pedina', o: d }; g.presa = { dx: d.x - p.x, dy: d.y - p.y }; }
      else { stato.sel = null; g.pan = true; }
      N.opzioni(); return;
    }
    if (m === 'fonte') {
      const f = fonteSotto(p);
      if (f) { g.fonte = f; g.prima = stato.sel?.o; stato.sel = { tipo: 'oggetto', o: f }; N.opzioni(); return; }
      if (opz.posaLuce === 'dai') { // dà la luce a un mobile già posato (camino, cristallo, fornace…)
        const o = oggettoSotto(p);
        if (o) { N.modifica(() => { o.luce = { tipo: opz.fonte }; delete o.spenta; }); stato.sel = { tipo: 'oggetto', o }; N.opzioni(); N.avviso(`${INFO(o.tipo)?.nome || 'L’oggetto'} ora fa luce.`); }
        else N.avviso('Tocca un oggetto per dargli luce.');
        g.pan = !o; return;
      }
      if (dentro(Math.floor(p.x), Math.floor(p.y))) { g.nuova = nuovaLuce(p); sc().oggetti.push(g.nuova); stato.sel = { tipo: 'oggetto', o: g.nuova }; N.opzioni(); }
      return;
    }
    if (m === 'zona') { g.lazo = [[arrot(p.x), arrot(p.y)]]; stato.tracciatoInCorso = disegnaLazo(g); return; }
    if (m === 'scopri' || m === 'copri') { if (!sc().nebbia.attiva) { N.avviso('Attiva prima la nebbia di guerra.'); g.pan = true; return; } pennelloNebbia(sc(), p, opz.raggioNebbia, m === 'scopri'); }
  },
  muovi(p, g) {
    const m = opz.modoLuce;
    if (m === 'pedina' && g.presa) {
      const o = stato.sel.o, t = o.taglia || 1, { x, y } = agganciaPedina(p.x + g.presa.dx + t / 2, p.y + g.presa.dy + t / 2, t);
      if (pedinaDentro(x, y, t)) { o.x = x; o.y = y; }
    }
    if (m === 'fonte') { const o = g.nuova || g.fonte; if (o) { o.x = arrot(p.x); o.y = arrot(p.y); g.spostata = true; } }
    if (m === 'zona' && g.lazo) g.lazo.push([arrot(p.x), arrot(p.y)]);
    if ((m === 'scopri' || m === 'copri') && sc().nebbia.attiva) pennelloNebbia(sc(), p, opz.raggioNebbia, m === 'scopri');
  },
  fine(g) {
    const m = opz.modoLuce;
    // tocco su una luce già scelta: si accende o si spegne (anche in gioco)
    if (m === 'fonte' && g.fonte && !g.spostata && g.prima === g.fonte) { N.modifica(() => { if (g.fonte.spenta) delete g.fonte.spenta; else g.fonte.spenta = true; }); N.avviso(g.fonte.spenta ? 'Luce spenta.' : 'Luce accesa.'); }
    if (m === 'zona' && g.lazo) {
      stato.tracciatoInCorso = null;
      const pts = semplifica(g.lazo, .3);
      if (pts.length >= 3 && g.mosso) sc().zone.push({ id: uid(), tipo: opz.zona, punti: pts });
      else { // tocco: toglie la zona sotto il dito
        const p = { x: g.lazo[0][0], y: g.lazo[0][1] }, z = [...sc().zone].reverse().find(z => dentroPoligono(p, z.punti));
        if (z) { sc().zone = sc().zone.filter(x => x !== z); N.avviso('Zona tolta.'); }
      }
    }
  },
  cursore(p) { stato.cursore = opz.modoLuce === 'scopri' || opz.modoLuce === 'copri' ? { cerchio: true, x: p.x, y: p.y, r: opz.raggioNebbia } : null; },
  esci() { stato.tracciatoInCorso = null; },
  tasti: {
    v: () => { vistaLuce.modo = vistaLuce.modo === 'master' ? 'giocatori' : 'master'; },
  },
  opzioni(add, scegli) {
    const giro = (testo, on, f, t) => bottone(testo, on, () => { f(); N.opzioni(); N.ridisegna(); }, t);
    add(etichetta('Vista'), giro('Master', vistaLuce.modo === 'master', () => vistaLuce.modo = 'master', 'Vedi tutto, con il buio in trasparenza'),
      giro('Giocatori', vistaLuce.modo === 'giocatori', () => vistaLuce.modo = 'giocatori', 'Anteprima di quello che vedono i giocatori (tasto V)'));
    const accese = localStorage.getItem('atelier.luciCreazione') === '1';
    add(sep(), etichetta('Luci e ombre mentre costruisci'), giro(accese ? 'Accese' : 'Spente', accese, () => localStorage.setItem('atelier.luciCreazione', accese ? '0' : '1'),
      'Spente: costruendo, le stanze chiuse non diventano buie. Con lo strumento Luci, in gioco e sullo Schermo si vedono sempre.'));
    add(sep(), etichetta('Ambiente'));
    AMBIENTI.forEach(a => add(bottone(a.nome, sc().ambiente === a.id, () => N.modifica(() => { sc().ambiente = a.id; }))));
    add(sep(), etichetta('Nebbia di guerra'), bottone(sc().nebbia.attiva ? 'Attiva' : 'Spenta', sc().nebbia.attiva, () => N.modifica(() => { sc().nebbia.attiva = !sc().nebbia.attiva; })));
    if (sc().nebbia.attiva) add(bottone('Scopri tutto', false, () => N.modifica(() => scopriTutto(sc(), true))), bottone('Ricopri tutto', false, () => N.modifica(() => scopriTutto(sc(), false))));
    add(sep());
    [['pedina', 'Pedine'], ['fonte', 'Fonti di luce'], ['zona', 'Zone'], ['scopri', 'Scopri'], ['copri', 'Copri']].forEach(([k, n]) => add(bottone(n, opz.modoLuce === k, scegli('modoLuce', k))));
    add(sep());
    const m = opz.modoLuce;
    if (m === 'pedina') {
      const d = stato.sel?.tipo === 'pedina' ? stato.sel.o : null;
      if (!d) { add(etichetta('Tocca una pedina per darle luce, scurovisione e cono; trascinala per vedere cosa scopre.')); return; }
      add(etichetta(`<b>${d.nome || 'Pedina'}</b> · porta`));
      LUCI_PEDINA.forEach(l => add(bottone(l.nome, (d.luce || '') === l.id, () => N.modifica(() => { d.luce = l.id; }), l.intensa ? `${l.intensa * 1.5} m intensa + ${l.fioca * 1.5} m fioca` : '')));
      if (d.tipo === 'giocatore') {
        add(sep(), etichetta('Scurovisione'));
        SCUROVISIONE.forEach(([v, n]) => add(bottone(n, (d.scurovisione || 0) === v, () => N.modifica(() => { d.scurovisione = v; }))));
        add(sep(), etichetta('Sguardo'));
        CONI.forEach(([v, n]) => add(bottone(n, (d.cono || 360) === v, () => N.modifica(() => { d.cono = v; }))));
        add(bottone('⟲', false, () => N.modifica(() => { d.dir = ((d.dir || 0) + 315) % 360; }), 'Gira a sinistra'), bottone('⟳', false, () => N.modifica(() => { d.dir = ((d.dir || 0) + 45) % 360; }), 'Gira a destra'));
      }
      return;
    }
    if (m === 'fonte') {
      const o = luceSel();
      if (o) { editorLuce(add, o); return; }
      add(bottone('Metti luce', opz.posaLuce === 'metti', scegli('posaLuce', 'metti'), 'Tocca la mappa per mettere una luce nuova'),
        bottone('Dai luce a un oggetto', opz.posaLuce === 'dai', scegli('posaLuce', 'dai'), 'Tocca un camino, un cristallo, una fornace… per farlo illuminare'), sep());
      TIPI_LUCE.forEach(f => add(bottone(f.nome, opz.fonte === f.id, scegli('fonte', f.id), `${f.intensa * 1.5} m intensa + ${f.fioca * 1.5} m fioca`)));
      add(etichetta(opz.posaLuce === 'dai' ? 'Tocca un oggetto: prende la luce del tipo scelto. Poi puoi cambiarne colore, raggio ed effetto.' : 'Tocca la mappa per mettere la luce, tocca una luce per regolarla, trascinala per spostarla.'));
      add(sep(), bottone(luciVive() ? 'Luci vive in gioco: sì' : 'Luci vive in gioco: no', luciVive(), () => { localStorage.setItem('atelier.luciVive', luciVive() ? '0' : '1'); N.opzioni(); N.ridisegna(); }, 'In gioco e sullo Schermo le fiamme tremano e i cristalli pulsano. Nell’editor la luce resta ferma.'));
      return;
    }
    if (m === 'zona') {
      ZONE.forEach(z => add(bottone(z.nome, opz.zona === z.tipo, scegli('zona', z.tipo))));
      add(etichetta('Disegna col dito il contorno della zona. Tocca dentro una zona per toglierla.'));
      if (sc().zone.length) add(bottone('Togli tutte le zone', false, () => N.modifica(() => { sc().zone = []; })));
      return;
    }
    add(etichetta('Pennello'));
    [[.75, 'Piccolo'], [1.5, 'Medio'], [3, 'Grande']].forEach(([v, n]) => add(bottone(n, opz.raggioNebbia === v, scegli('raggioNebbia', v))));
  },
};

// Anteprima del contorno della zona mentre si disegna.
function disegnaLazo(g) {
  return ctx => {
    if (!g.lazo || g.lazo.length < 2) return;
    const S = CELLA, z = ZONE.find(x => x.tipo === opz.zona);
    ctx.save(); ctx.beginPath(); g.lazo.forEach(([x, y], i) => i ? ctx.lineTo(x * S, y * S) : ctx.moveTo(x * S, y * S)); ctx.closePath();
    ctx.fillStyle = z.livello > .7 ? 'rgba(255,220,140,.25)' : z.magica ? 'rgba(80,20,120,.35)' : 'rgba(0,0,0,.35)'; ctx.fill();
    ctx.strokeStyle = '#e0b45a'; ctx.lineWidth = 3; ctx.setLineDash([10, 6]); ctx.stroke(); ctx.restore();
  };
}

// ---------- Editor della fonte di luce ----------
export const luciVive = () => localStorage.getItem('atelier.luciVive') !== '0';
const passi = (v, d, min, max) => Math.max(min, Math.min(max, Math.round((v + d) * 100) / 100));
export function editorLuce(add, o) {
  const L = luceDi(o, true), nome = INFO(o.tipo)?.nome || 'Luce';
  const cambia = f => () => N.modifica(() => f(luceScritta(o)));
  add(el('b', nome, { className: 'etichetta nome-ogg' }),
    bottone(o.spenta ? 'Spenta' : 'Accesa', !o.spenta, () => N.modifica(() => { if (o.spenta) delete o.spenta; else o.spenta = true; }), 'Accendi o spegni (anche toccandola di nuovo)'),
    bottone('Fine', false, () => { stato.sel = null; N.opzioni(); N.ridisegna(); }, 'Torna a mettere luci'), sep());
  add(etichetta('Tipo'));
  TIPI_LUCE.forEach(t => add(bottone(t.nome, L.tipo === t.id, () => N.modifica(() => { o.luce = { tipo: t.id }; delete o.spenta; }), `${t.intensa * 1.5} m intensa + ${t.fioca * 1.5} m fioca`)));
  add(sep(), etichetta('Colore'), sceltaColore(L.colore, TAVOLOZZA_LUCI, c => N.modifica(() => { luceScritta(o).colore = c; })));
  add(sep(), etichetta(`Intensa ${L.intensa * 1.5} m`),
    bottone('−', false, cambia(l => { l.intensa = passi(L.intensa, -1, 0, 24); }), '1,5 m in meno'), bottone('+', false, cambia(l => { l.intensa = passi(L.intensa, 1, 0, 24); }), '1,5 m in più'),
    etichetta(`Fioca ${L.fioca * 1.5} m`),
    bottone('−', false, cambia(l => { l.fioca = passi(L.fioca, -1, 0, 24); }), '1,5 m in meno'), bottone('+', false, cambia(l => { l.fioca = passi(L.fioca, 1, 0, 24); }), '1,5 m in più'));
  add(etichetta(`Bagliore ${Math.round(L.forza * 100)}%`),
    bottone('−', false, cambia(l => { l.forza = passi(L.forza, -.1, 0, 1); }), 'Colore più tenue'), bottone('+', false, cambia(l => { l.forza = passi(L.forza, .1, 0, 1); }), 'Colore più acceso'));
  add(sep(), etichetta('Movimento (solo in gioco)'));
  EFFETTI.forEach(e => add(bottone(e.nome, L.effetto === e.id, cambia(l => { l.effetto = e.id; }), e.nota)));
  add(sep(), bottone('Come il tipo', false, () => N.modifica(() => { o.luce = { tipo: L.tipo }; }), 'Toglie i ritocchi: colore, raggio ed effetto tornano quelli del tipo'),
    bottone('Togli la luce', false, () => N.modifica(() => { if (o.tipo === 'punto-luce') { sc().oggetti = sc().oggetti.filter(x => x !== o); } else o.luce = false; delete o.spenta; stato.sel = null; }), 'L’oggetto resta, ma non fa più luce'));
}
// Da Seleziona: apre lo strumento Luci con questo oggetto da regolare (se non fa luce, gliela dà).
export function regolaLuce(o) {
  if (!haLuce(o)) N.modifica(() => { o.luce = { tipo: opz.fonte }; delete o.spenta; });
  N.scegliStrumento('luci'); opz.modoLuce = 'fonte'; stato.sel = { tipo: 'oggetto', o }; N.opzioni(); N.ridisegna();
}
