// Atelier · balconate, sbalzi e vuoti tra i piani.
// - Ai piani alti (e nei sotterranei più profondi di uno) le caselle senza pavimento ("Vuoto") lasciano vedere il
//   piano sotto: più scuro e appena sfocato, come guardato dall'alto. Così un balcone o un ballatoio sporge davvero
//   sul cortile, e un pozzo o una voragine mostrano il fondo. Il piano sotto si vede soltanto: si modifica andandoci.
// - Al piano sotto, dove il piano sopra ha un pavimento che sporge fuori dalle stanze (sbalzo), il suolo è in ombra.
// Tutto è preparato una volta (quando cambia qualcosa) e poi solo copiato a ogni fotogramma.
import { terreno } from '../ponte/scena.js';
import { CELLA, disegnaTerreno, disegnaOggettoSu } from './render.js';
import { disegnaPittura, disegnaTracciati, disegnaMuri } from './strati.js';
import { pianoSotto, pianoSopra } from './piani.js';

const PX = 32; // pixel per casella della vista dall'alto (è scura e sfocata: non serve di più)
const tela = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, w); c.height = Math.max(1, h); return c; };
export const vuota = id => !id || !terreno(id);

// Impronta di una scena: cambia se cambia qualcosa che si vede dall'alto.
const impronta = s => [s.id, s.aggiornata, s.terreno.join(''), s.oggetti.length, s.muri.length, s.tracciati.length, s.pittura.length, s.griglia.w, s.griglia.h].join('|');

let cacheSotto = { k: '', c: null };
// Il piano sotto, già composto (suolo, pittura, tracciati, muri, oggetti), scurito come visto da un piano più in alto.
export function vistaSotto(sc) {
  const giu = pianoSotto(sc);
  if (!giu || !sc.terreno.some(vuota)) return null;
  const k = impronta(giu) + '#' + sc.griglia.w + 'x' + sc.griglia.h + '#' + arrivi;
  if (cacheSotto.k === k) return cacheSotto.c;
  const { w, h } = giu.griglia, c = tela(w * PX, h * PX), g = c.getContext('2d'), k1 = PX / CELLA;
  g.drawImage(disegnaTerreno(giu).tela, 0, 0, c.width, c.height);
  const strati = [disegnaPittura(giu), disegnaTracciati(giu)];
  for (const t of strati) if (t) g.drawImage(t, 0, 0, c.width, c.height);
  const m = disegnaMuri(giu, false);
  g.drawImage(m.tela, -m.margine * PX, -m.margine * PX, (w + 2 * m.margine) * PX, (h + 2 * m.margine) * PX);
  g.save(); g.scale(k1, k1); for (const o of giu.oggetti) disegnaOggettoSu(g, o); g.restore();
  // lontano e più in basso: più scuro, meno colore, appena sfocato
  const f = tela(c.width, c.height), q = f.getContext('2d');
  q.filter = 'brightness(.5) saturate(.75) blur(1.2px)'; q.drawImage(c, 0, 0);
  return (cacheSotto = { k, c: f }).c;
}
// Quando arrivano immagini nuove (oggetti caricati dopo) la vista dall'alto si rifà.
let arrivi = 0;
export const immaginiArrivate = () => { arrivi++; };

// Bordo dei pavimenti sul vuoto: il pavimento del piano sopra getta un'ombra sul piano sotto (si capisce che è più in alto).
let cacheBordo = { k: '', c: null };
export function ombraBordo(sc) {
  const k = sc.id + sc.terreno.join(',') + sc.griglia.w;
  if (cacheBordo.k === k) return cacheBordo.c;
  const { w, h } = sc.griglia, P = 16, M = 2, c = tela((w + 2 * M) * P, (h + 2 * M) * P), g = c.getContext('2d');
  const pieno = tela(w * P, h * P), q = pieno.getContext('2d'); q.fillStyle = '#000';
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (!vuota(sc.terreno[y * w + x])) q.fillRect(x * P, y * P, P, P);
  g.filter = `blur(${P * .45}px)`; g.globalAlpha = .75; g.drawImage(pieno, M * P + P * .25, M * P + P * .45);
  return (cacheBordo = { k, c: { c, m: M } }).c;
}

// Sbalzi del piano sopra: caselle con un pavimento sopra e, qui sotto, un terreno all'aperto (non un pavimento di casa).
export function caselleSbalzo(sc) {
  const su = pianoSopra(sc); if (!su || su.griglia.w !== sc.griglia.w || su.griglia.h !== sc.griglia.h) return null;
  const out = [];
  sc.terreno.forEach((id, i) => { if (!vuota(su.terreno[i]) && !terreno(id)?.netto) out.push(i); });
  return out.length ? out : null;
}
let cacheOmbra = { k: '', c: null };
// L'ombra degli sbalzi sul suolo, morbida, un po' spostata come la luce del giorno.
export function ombraSbalzi(sc) {
  const su = pianoSopra(sc), k = su ? sc.id + '|' + su.terreno.join(',') + '|' + sc.terreno.join(',') : '';
  if (!su) return null;
  if (cacheOmbra.k === k) return cacheOmbra.c;
  const celle = caselleSbalzo(sc), { w, h } = sc.griglia, P = 16, M = 2;
  if (!celle) return (cacheOmbra = { k, c: null }).c;
  const c = tela((w + 2 * M) * P, (h + 2 * M) * P), g = c.getContext('2d'), m = tela(w * P, h * P), q = m.getContext('2d');
  q.fillStyle = '#000'; for (const i of celle) q.fillRect((i % w) * P, Math.floor(i / w) * P, P, P);
  g.filter = `blur(${P * .6}px)`; g.globalAlpha = .45; g.drawImage(m, M * P + P * .3, M * P + P * .5);
  return (cacheOmbra = { k, c: { c, m: M } }).c;
}
