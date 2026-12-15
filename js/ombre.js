// Atelier · ombre degli oggetti che seguono la luce (scelta B di FEDERICO, 15/12).
// Ogni oggetto con l'ombra accesa ha due ombre:
// - di contatto: stretta e scura attaccata alla base, così un bancone sta poggiato a terra e non sembra sospeso;
// - proiettata: parte dalla base e va lontano da ogni fonte vicina che lo illumina (al massimo due), più lunga se
//   l'oggetto è alto e se la fonte è lontana, più chiara man mano che la luce si indebolisce. Fuori, di giorno, il sole
//   dà un'ombra corta dall'alto a sinistra.
// Le ombre proiettate si preparano una volta e si rifanno solo quando l'oggetto o le sue luci si spostano: il tremolio
// delle fiamme in gioco non le ricalcola.
import { OGGETTI } from '../ponte/scena.js';
import { calcola, eFuori } from './luce.js';

const INFO = t => OGGETTI.find(o => o.tipo === t);
const LATO = 96, PX = 40; // lato della sagoma in cache; pixel per casella delle ombre proiettate

// Altezza in caselle (1 casella = 1,5 m), dal tipo e dal nome.
const ALTI = /alber|pino|abete|quercia|salice|palma|cipress|betulla|faggio|olmo|tiglio|larice|baobab|torre|obelisco|totem/;
const MEDI_ALTI = /colonna|statua|menhir|pietra-erta|stalagmite|pilastro|armadio|scaffal|libreria|credenza|camino|forno|fornace|forgia|lampadario-terra|attaccapanni|rastrelliera|trono|altare|orologio|campana|gabbia|masso/;
const BASSI = /tappet|stuoi|pelle|pozza|macchia|sangue|foglie|petali|cenere|crepa|runa|pentacolo|cerchio|botola|grata|tomba-terra|ossa|monete|carte|mappa|libro|pergamena|candela|calice|bicchier|piatto|ciotola|fiore|ciuffo|sasso/;
const altezze = new Map();
export function altezzaDi(o) {
  const t = o.tipo; if (altezze.has(t)) return altezze.get(t);
  const i = INFO(t) || {};
  const h = i.sotto ? 0 : ALTI.test(t) ? 3 : MEDI_ALTI.test(t) || i.opaco ? 1.6 : BASSI.test(t) ? .15 : (i.dim || 1) < .45 ? .3 : .6;
  altezze.set(t, h); return h;
}

// Sagoma nera dell'illustrazione, una per immagine.
const sagome = new WeakMap();
function sagoma(img) {
  let c = sagome.get(img); if (c) return c;
  c = document.createElement('canvas'); c.width = c.height = LATO;
  const g = c.getContext('2d'); g.drawImage(img, 0, 0, LATO, LATO); g.globalCompositeOperation = 'source-in'; g.fillStyle = '#000'; g.fillRect(0, 0, LATO, LATO);
  sagome.set(img, c); return c;
}
// Ombra di contatto: la sagoma appena sfocata (sfocata una volta, con shadowBlur che va ovunque).
const contatti = new WeakMap(), BORDO = 10;
function contatto(img) {
  let c = contatti.get(img); if (c) return c;
  const T = LATO + 2 * BORDO, lontano = T * 4; c = document.createElement('canvas'); c.width = c.height = T;
  const g = c.getContext('2d'); g.shadowColor = 'rgba(0,0,0,1)'; g.shadowBlur = 4; g.shadowOffsetX = lontano;
  g.drawImage(sagoma(img), BORDO - lontano, BORDO, LATO, LATO);
  contatti.set(img, c); return c;
}

const dentroPoligono = (x, y, pts) => { let c = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [xi, yi] = pts[i], [xj, yj] = pts[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; };

// Le fonti che fanno ombra a questo oggetto: vicine, che lo vedono (niente muro in mezzo), non l'oggetto stesso.
function fontiPer(sc, o, h) {
  const ris = calcola(sc), out = [];
  // fuori e di giorno comanda il sole: ombra corta dall'alto a sinistra, come prima ma attaccata alla base
  if (sc.ambiente === 'giorno' && eFuori(o.x, o.y)) return [{ dx: .6, dy: .8, len: Math.min(2.5, h * .6), a: .55, k: 'sole' }];
  for (const f of ris.fonti) {
    const tot = f.intensa + f.fioca, d = Math.hypot(o.x - f.x, o.y - f.y);
    if (d < .25 || d > tot || !f.poli || !dentroPoligono(o.x, o.y, f.poli)) continue;
    const forza = (1 - d / tot) ** .45;
    out.push({ dx: (o.x - f.x) / d, dy: (o.y - f.y) / d, len: Math.min(4, h * d / Math.max(.5, 1.6 - h * .4)), a: .8 * forza, k: `${f.x.toFixed(2)},${f.y.toFixed(2)},${tot}` });
  }
  out.sort((p, q) => q.a - p.a); out.length = Math.min(out.length, 2);
  if (out.length === 2) out.forEach(f => { f.a *= .8; });
  return out;
}

// Ombra proiettata già pronta per l'oggetto (tela + dove metterla), rifatta solo se cambia qualcosa.
const proiettate = new WeakMap();
function proiettata(o, img, r, fonti) {
  const k = [o.x, o.y, o.rot, o.specchio, o.scala, o.var, r, fonti.map(f => f.k + ':' + f.len.toFixed(2)).join('|')].join(';');
  const v = proiettate.get(o); if (v && v.k === k) return v;
  const rc = r * 1.15, lmax = Math.max(...fonti.map(f => f.len)), M = rc + lmax + .3, T = Math.ceil(2 * M * PX), rot = (o.rot || 0) * Math.PI / 180, s = sagoma(img);
  const c = document.createElement('canvas'); c.width = c.height = T; const g = c.getContext('2d');
  const strato = document.createElement('canvas'); strato.width = strato.height = T; const z = strato.getContext('2d');
  for (const f of fonti) {
    z.clearRect(0, 0, T, T); z.globalCompositeOperation = 'source-over';
    const N = Math.max(6, Math.ceil(f.len * 6));
    for (let i = 0; i <= N; i++) { const t = i / N, sc = 1 + .12 * t; z.save(); z.translate(T / 2 + f.dx * f.len * t * PX, T / 2 + f.dy * f.len * t * PX); z.rotate(rot); z.scale(o.specchio ? -sc : sc, sc); z.drawImage(s, -r * PX, -r * PX, 2 * r * PX, 2 * r * PX); z.restore(); }
    // si schiarisce allontanandosi dalla base
    z.globalCompositeOperation = 'destination-in';
    const gr = z.createLinearGradient(T / 2, T / 2, T / 2 + f.dx * (f.len + r) * PX, T / 2 + f.dy * (f.len + r) * PX);
    gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(.35, 'rgba(0,0,0,.8)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); z.fillStyle = gr; z.fillRect(0, 0, T, T);
    // sfocata (con shadowBlur, che funziona anche dove il filtro della tela non c'è) e più morbida se lunga
    const lontano = T * 3; g.save(); g.globalAlpha = f.a; g.shadowColor = '#000'; g.shadowBlur = 3 + f.len * 3; g.shadowOffsetX = lontano; g.drawImage(strato, -lontano, 0); g.restore();
  }
  const ris = { k, c, M }; proiettate.set(o, ris); return ris;
}

// Da chiamare prima di disegnare l'oggetto. g è nella scala del mondo, CELLA = pixel per casella.
export function disegnaOmbra(g, sc, o, img, rPx, CELLA) {
  const h = altezzaDi(o); if (!h) return;
  const r = rPx / CELLA, rot = (o.rot || 0) * Math.PI / 180;
  const fonti = fontiPer(sc, o, h);
  if (fonti.length) {
    const p = proiettata(o, img, r, fonti);
    g.drawImage(p.c, (o.x - p.M) * CELLA, (o.y - p.M) * CELLA, 2 * p.M * CELLA, 2 * p.M * CELLA);
  }
  const c = contatto(img), R = rPx * (LATO + 2 * BORDO) / LATO * 1.03;
  g.save(); g.globalAlpha = h < .3 ? .4 : .75; g.translate(o.x * CELLA, o.y * CELLA); g.rotate(rot); if (o.specchio) g.scale(-1, 1); g.drawImage(c, -R, -R, 2 * R, 2 * R); g.restore();
}
