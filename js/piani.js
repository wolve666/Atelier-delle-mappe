// Atelier · piani: case a più piani e sotterranei.
// Ogni piano è una Scena normale; i piani dello stesso luogo condividono sc.luogo.id
// e si distinguono per sc.luogo.piano (0 = terra, 1 = primo, -1 = sotterraneo…).
// Scale e botole sono oggetti: toccati con "Muovi" portano al piano sopra o sotto.
import { creaScena, terreno, uid, OGGETTI } from '../ponte/scena.js';
import { A, N, el } from './app.js';
import { segmenti } from './geometria.js';

export const nomePiano = n => n === 0 ? 'Piano terra' : n > 0 ? `${['Primo', 'Secondo', 'Terzo', 'Quarto', 'Quinto'][n - 1] || n + '°'} piano` : n === -1 ? 'Sotterraneo' : `Sotterraneo ${-n}`;
const scene = () => N.scene?.() || {};
export const pianiDi = sc => sc?.luogo ? Object.values(scene()).filter(s => s.luogo?.id === sc.luogo.id).sort((a, b) => b.luogo.piano - a.luogo.piano) : [sc];
const pianoA = (sc, n) => pianiDi(sc).find(s => s.luogo.piano === n);

// Crea il piano sopra (verso = 1) o sotto (verso = -1) della scena.
export function nuovoPiano(sc, verso) {
  if (!sc.luogo) sc.luogo = { id: uid(), nome: sc.nome, piano: 0 };
  const piani = pianiDi(sc), n = verso > 0 ? Math.max(...piani.map(s => s.luogo.piano)) + 1 : Math.min(...piani.map(s => s.luogo.piano)) - 1;
  const base = verso > 0 ? pianoA(sc, n - 1) : pianoA(sc, n + 1), { w, h } = base.griglia;
  const s = creaScena(w, h, `${sc.luogo.nome} · ${nomePiano(n)}`);
  s.griglia.metri = base.griglia.metri;
  s.luogo = { id: sc.luogo.id, nome: sc.luogo.nome, piano: n };
  if (verso > 0) {
    // Sopra: resta il pavimento costruito e i muri del piano sotto, il resto è vuoto (si vede il cielo… o niente)
    s.terreno = base.terreno.map(t => terreno(t)?.netto ? t : 0);
    s.muri = base.muri.map(m => ({ ...structuredClone(m), id: uid() }));
    s.ambiente = base.ambiente;
  } else {
    // Sotto: tutta roccia da scavare col Suolo, al buio
    s.terreno.fill(5); s.ambiente = 'buio';
  }
  return s;
}

// ---------- Fantasma del piano vicino (solo nell'officina) ----------
// Sopra terra si vedono i muri del piano sotto, nei sotterranei quelli del piano sopra: aiutano ad allineare scale e pareti.
export function disegnaPianoVicino(ctx, sc, vista, CELLA) {
  if (!sc.luogo || sc.luogo.piano === 0) return;
  const vicino = pianoA(sc, sc.luogo.piano > 0 ? sc.luogo.piano - 1 : sc.luogo.piano + 1); if (!vicino) return;
  const px = 1 / vista.z;
  ctx.save(); ctx.strokeStyle = 'rgba(108,196,242,.45)'; ctx.lineWidth = 3 * px; ctx.setLineDash([4 * px, 6 * px]);
  for (const m of vicino.muri) for (const [a, b] of segmenti(m)) { ctx.beginPath(); ctx.moveTo(a.x * CELLA, a.y * CELLA); ctx.lineTo(b.x * CELLA, b.y * CELLA); ctx.stroke(); }
  ctx.setLineDash([]); ctx.fillStyle = 'rgba(108,196,242,.5)';
  for (const o of vicino.oggetti) if (OGGETTI.find(i => i.tipo === o.tipo)?.passaggio) { ctx.beginPath(); ctx.arc(o.x * CELLA, o.y * CELLA, CELLA * .35, 0, 7); ctx.fill(); }
  ctx.restore();
}

// ---------- Selettore dei piani, in alto a sinistra sulla mappa ----------
let box;
export function aggiornaPiani() {
  const sc = A.sc;
  if (!box) { box = el('div', null, { id: 'piani', className: 'carta' }); document.querySelector('main')?.append(box); }
  box.replaceChildren();
  const b = (t, f, titolo, on) => { const x = el('button', t); x.type = 'button'; x.onclick = f; if (titolo) x.title = titolo; if (on) x.classList.add('on'); return x; };
  if (!sc.luogo) { box.append(b('⧉ Piani', () => { aggiungi(1, true); }, 'Aggiungi un piano sopra o un sotterraneo')); return; }
  const piani = pianiDi(sc);
  box.append(b('＋ sopra', () => aggiungi(1), 'Aggiungi un piano sopra'));
  for (const s of piani) box.append(b(nomePiano(s.luogo.piano), () => vai(s), s.nome, s === sc));
  box.append(b('＋ sotto', () => aggiungi(-1), 'Aggiungi un sotterraneo'));
}
function aggiungi(verso, primo) {
  if (primo) { box.replaceChildren(); const b = (t, f) => { const x = el('button', t); x.type = 'button'; x.onclick = f; return x; }; box.append(b('＋ Piano sopra', () => aggiungi(1)), b('＋ Sotterraneo', () => aggiungi(-1)), b('✕', () => aggiornaPiani())); return; }
  const s = nuovoPiano(A.sc, verso);
  N.salva?.(); vai(s);
  N.avviso(verso > 0 ? 'Piano nuovo: ha i muri e i pavimenti del piano sotto, modificalo a piacere.' : 'Sotterraneo nuovo: è tutta roccia, scava con il Suolo.');
}
function vai(s) { if (s !== A.sc) N.cambiaScena?.(s); aggiornaPiani(); }

// Tocco con "Muovi" su una scala o una botola: si va al piano collegato.
export function passaggioSotto(p) {
  const sc = A.sc; if (!sc.luogo) return false;
  const o = [...sc.oggetti].reverse().find(o => OGGETTI.find(i => i.tipo === o.tipo)?.passaggio && Math.hypot(o.x - p.x, o.y - p.y) < .6);
  if (!o) return false;
  const verso = o.verso ?? OGGETTI.find(i => i.tipo === o.tipo).passaggio, dest = pianoA(sc, sc.luogo.piano + verso);
  if (!dest) { N.avviso(verso > 0 ? 'Non c’è ancora un piano sopra.' : 'Non c’è ancora un piano sotto.'); return true; }
  vai(dest); N.avviso(nomePiano(dest.luogo.piano)); return true;
}
