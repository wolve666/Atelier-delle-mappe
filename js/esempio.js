// Atelier · scena di esempio: un mulino al guado, con muri, porte, tracciati e pittura.
import { creaScena, uid } from '../ponte/scena.js';
import { rng } from './render.js';

export function scenaEsempio() {
  const w = 26, h = 18, s = creaScena(w, h, 'Il guado del mulino'), R = rng(7);
  const set = (x, y, t) => { if (x >= 0 && y >= 0 && x < w && y < h) s.terreno[y * w + x] = t; };
  s.terreno.fill(2); s.terrenoBase = 2;
  const fiume = x => Math.round(10.5 + Math.sin(x / 3.5) * 2.2);
  for (let x = 0; x < w; x++) { const c = fiume(x); set(x, c, 1); set(x, c + 1, 1); if (R() < .45) set(x, c - 1, 3); if (R() < .45) set(x, c + 2, 3); }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (x + y * 1.4 < 7 + R() * 1.5) set(x, y, 5);
  for (let y = 8; y <= 14; y++) { set(6, y, 4); set(7, y, 4); }                 // ponte di pietra
  for (let y = 2; y < 7; y++) for (let x = 15; x < 19; x++) set(x, y, 4);        // sala in pietra
  for (let y = 2; y < 7; y++) for (let x = 19; x < 24; x++) set(x, y, 7);        // stanza in legno
  for (let y = 7; y < 10; y++) for (let x = 13; x < 25; x++) if (R() < .9 || y === 7) set(x, y, 8); // piazzetta in ciottolato

  // Edificio: contorno chiuso in pietra, parete interna in legno
  const esterno = { id: uid(), punti: [[15, 2], [24, 2], [24, 7], [15, 7]], chiuso: true, spessore: .25, materiale: 'pietra', colore: '#8d857b', tratti: { 0: { materiale: 'mattoni', colore: '#9a5a3c' } } };
  const interno = { id: uid(), punti: [[19, 2], [19, 7]], chiuso: false, spessore: .15, materiale: 'legno', colore: '#7a5230', tratti: {} };
  s.muri.push(esterno, interno);
  s.aperture.push(
    { id: uid(), muro: esterno.id, seg: 2, t: (24 - 17.5) / 9, larghezza: 1, tipo: 'porta', aperta: false, verso: 1 },
    { id: uid(), muro: esterno.id, seg: 0, t: 2 / 9, larghezza: 1, tipo: 'finestra' },
    { id: uid(), muro: esterno.id, seg: 0, t: 6.5 / 9, larghezza: 1.5, tipo: 'finestra' },
    { id: uid(), muro: esterno.id, seg: 1, t: .5, larghezza: 1, tipo: 'segreta', aperta: false, verso: 1 },
    { id: uid(), muro: interno.id, seg: 0, t: .5, larghezza: 1, tipo: 'arco' },
  );

  // Tracciati: sentiero verso la porta, muretto lungo il fiume, staccionata dell'orto
  s.tracciati.push(
    { id: uid(), tipo: 'sentiero', larghezza: 1.2, seme: 11, punti: [[3, 17.5], [5, 15.5], [6.5, 14.5], [7, 13], [7, 9], [9, 8.2], [13, 8], [17.5, 7.6]] },
    { id: uid(), tipo: 'muretto', larghezza: .5, seme: 12, punti: [[10, 9.2], [12, 8.8], [14, 8.9], [16, 9.3], [19, 9.6], [22, 9.4]] },
    { id: uid(), tipo: 'ciottolato', larghezza: 1.5, seme: 14, punti: [[12.5, 1], [12.8, 3.5], [12.4, 6], [13.6, 8.2]] },
    { id: uid(), tipo: 'staccionata', larghezza: .25, seme: 13, punti: [[18, 13], [24, 13], [24, 17], [18, 17], [18, 14]] },
  );
  // Pittura: erba scura ai bordi, fango davanti alla porta
  s.pittura.push(
    { colore: '#2f5022', opacita: .35, raggio: 2.5, morbidezza: .95, gomma: false, punti: [[1, 16], [4, 15], [9, 16.5], [14, 16]] },
    { colore: '#6b4a2b', opacita: .5, raggio: 1, morbidezza: .9, gomma: false, punti: [[16.8, 8], [17.6, 8.3], [18.4, 8]] },
    { trama: 'sentiero-terra', colore: '#6b4a2b', opacita: 1, raggio: 1, morbidezza: .8, gomma: false, punti: [[2, 2.5], [4, 3.5], [6, 4], [9, 4.2], [12, 5]] },
  );

  const og = (tipo, x, y, rot = 0, scala = 1) => s.oggetti.push({ id: uid(), tipo, x, y, rot, scala, var: Math.floor(R() * 1e6) });
  og('tavolo', 17, 4.5); og('panca', 17, 3.7); og('panca', 17, 5.3); og('barile', 15.5, 2.5); og('barile', 16.2, 2.45); og('lanterna', 18.6, 2.5);
  og('tappeto', 21.5, 4.6, 90); og('letto', 23.2, 3.1); og('cassa', 23.3, 6.3, 40, .9); og('lanterna', 19.6, 6.4); og('braciere', 12, 5);
  let piantati = 0;
  for (let t = 0; t < 900 && piantati < 28; t++) {
    const x = 1 + R() * (w - 2), y = 1 + R() * (h - 2), ter = s.terreno[Math.floor(y) * w + Math.floor(x)];
    if (ter !== 2 || (x > 13 && x < 25 && y < 9) || (x > 5 && x < 9) || (x > 17 && y > 12)) continue;
    if (s.oggetti.some(o => Math.hypot(o.x - x, o.y - y) < 1.5)) continue;
    og(R() < .7 ? 'albero' : 'cespuglio', +x.toFixed(2), +y.toFixed(2), Math.round(R() * 360), +(.8 + R() * .4).toFixed(2)); piantati++;
  }
  for (let i = 0; i < 30; i++) og('fiore', +(19 + R() * 4.6).toFixed(2), +(13.4 + R() * 3.2).toFixed(2), Math.round(R() * 360), +(.8 + R() * .5).toFixed(2));
  og('masso', 10.4, 15.2, 20, 1.1); og('macerie', 13.5, 7.9);
  s.pedine = [
    { id: uid(), nome: 'Aria Vento', tipo: 'giocatore', x: 3, y: 15 }, { id: uid(), nome: 'Brom', tipo: 'giocatore', x: 4, y: 16 },
    { id: uid(), nome: 'Goblin', tipo: 'creatura', ritratto: 'goblin', x: 16, y: 5 }, { id: uid(), nome: 'Orco', tipo: 'creatura', ritratto: 'orco', x: 9, y: 3, taglia: 2 }, { id: uid(), nome: 'Lupo', tipo: 'creatura', ritratto: 'lupo', x: 6, y: 9 },
  ];
  return s;
}
