// Atelier · strumento "Luci": ambiente, fonti di luce, zone buie, vista dei PG e nebbia di guerra.
import { OGGETTI, AMBIENTI, LUCI_PEDINA, ZONE, uid } from '../ponte/scena.js';
import { A, N, dentro, arrot, bottone, sep, etichetta } from './app.js';
import { vistaLuce, pennelloNebbia, scopriTutto } from './luce.js';
import { CELLA } from './render.js';
import { semplifica } from './geometria.js';
import { agganciaPedina, pedinaDentro } from './misure.js';

const sc = () => A.sc, opz = A.opz, stato = A.stato;
Object.assign(opz, { modoLuce: 'pedina', fonte: 'torcia', zona: 'buio', raggioNebbia: 1.5 });
const FONTI = OGGETTI.filter(o => o.intensa);
const SCUROVISIONE = [[0, 'No'], [12, '18 m'], [24, '36 m']];
const CONI = [[360, 'Tutto intorno'], [150, 'Cono 150°'], [90, 'Cono 90°']];

const pedinaSotto = p => [...sc().pedine].reverse().find(d => d.x != null && p.x >= d.x && p.y >= d.y && p.x < d.x + (d.taglia || 1) && p.y < d.y + (d.taglia || 1));
const fonteSotto = p => [...sc().oggetti].reverse().find(o => OGGETTI.find(i => i.tipo === o.tipo)?.intensa && Math.hypot(o.x - p.x, o.y - p.y) < .45);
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
      if (f) { g.fonte = f; return; }
      if (dentro(Math.floor(p.x), Math.floor(p.y))) { g.nuova = { id: uid(), tipo: opz.fonte, x: arrot(p.x), y: arrot(p.y), rot: 0, scala: 1, var: Math.floor(Math.random() * 1e6) }; sc().oggetti.push(g.nuova); g.posato = { tipo: 'oggetto', o: g.nuova }; }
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
    if (m === 'fonte' && g.fonte && !g.spostata) { g.fonte.spenta = !g.fonte.spenta; N.avviso(g.fonte.spenta ? 'Luce spenta.' : 'Luce accesa.'); }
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
      FONTI.forEach(f => add(bottone(f.nome, opz.fonte === f.tipo, scegli('fonte', f.tipo), `${f.intensa * 1.5} m intensa + ${f.fioca * 1.5} m fioca`)));
      add(etichetta('Tocca la mappa per mettere la luce, tocca una luce per accenderla o spegnerla, trascinala per spostarla.'));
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
