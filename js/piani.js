// Atelier · piani: case a più piani e sotterranei.
// Ogni piano è una Scena normale; i piani dello stesso luogo condividono sc.luogo.id
// e si distinguono per sc.luogo.piano (0 = terra, 1 = primo, -1 = sotterraneo…).
// Scale e botole sono oggetti: toccati con "Seleziona" portano al piano sopra o sotto.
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

// ---------- Eliminare un piano ----------
// Si toglie il piano e quelli più lontani dal piano terra scalano di uno (il secondo piano diventa primo…).
// Se si toglie il piano terra scendono i piani sopra (o, se non ce ne sono, salgono i sotterranei).
// Restituisce il piano da mostrare dopo, il più vicino a quello tolto.
export function eliminaPiano(sc) {
  const piani = pianiDi(sc); if (!sc.luogo || piani.length < 2) return null;
  const n = sc.luogo.piano, resto = piani.filter(s => s !== sc), sopra = resto.some(s => s.luogo.piano > 0);
  for (const s of resto) {
    const k = s.luogo.piano;
    const nuovo = (n > 0 || (n === 0 && sopra)) ? (k > n ? k - 1 : k) : (k < n ? k + 1 : k);
    if (nuovo === k) continue;
    if (s.nome === `${s.luogo.nome} · ${nomePiano(k)}`) s.nome = nuovo === 0 ? s.luogo.nome : `${s.luogo.nome} · ${nomePiano(nuovo)}`;
    s.luogo.piano = nuovo;
  }
  return resto.sort((a, b) => Math.abs(a.luogo.piano - n) - Math.abs(b.luogo.piano - n) || b.luogo.piano - a.luogo.piano)[0];
}

// ---------- Finestrina dei piani, sotto Seleziona nella barra degli strumenti ----------
let box, conferma = false;
const tasto = () => document.getElementById('b-piani');
function colloca() {
  const r = tasto()?.getBoundingClientRect(); if (!r || !box) return;
  const w = box.offsetWidth, h = box.offsetHeight;
  if (innerWidth > 720) { box.style.left = (r.right + 8) + 'px'; box.style.top = Math.max(8, Math.min(r.top - 6, innerHeight - h - 8)) + 'px'; }
  else { box.style.left = Math.max(8, Math.min(r.left + r.width / 2 - w / 2, innerWidth - w - 8)) + 'px'; box.style.top = Math.max(8, r.top - h - 8) + 'px'; }
}
export function apriPiani(apri = !box || box.hidden) {
  if (!box) {
    box = el('div', null, { id: 'piani', className: 'carta', hidden: true }); box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'Piani');
    document.body.append(box);
    document.addEventListener('pointerdown', e => { if (!box.hidden && !box.contains(e.target) && !e.target.closest('#b-piani')) apriPiani(false); });
    window.addEventListener('resize', () => { if (!box.hidden) colloca(); });
  }
  conferma = false; box.hidden = !apri; tasto()?.classList.toggle('on', !!apri);
  if (apri) { aggiornaPiani(); colloca(); }
}
export function aggiornaPiani() {
  const sc = A.sc, t = tasto();
  if (t) t.title = sc.luogo ? `Piani: sei al ${nomePiano(sc.luogo.piano).toLowerCase()}` : 'Piani: aggiungi un piano sopra o un sotterraneo';
  if (!box || box.hidden) return;
  box.replaceChildren(el('h3', 'Piani'));
  const b = (testo, f, titolo, classe) => { const x = el('button', testo); x.type = 'button'; x.onclick = f; if (titolo) x.title = titolo; if (classe) x.className = classe; return x; };
  const piani = sc.luogo ? pianiDi(sc) : [sc];
  box.append(b('＋ Piano sopra', () => aggiungi(1), 'Aggiungi un piano sopra', 'aggiungi'));
  for (const s of piani) box.append(b(nomePiano(s.luogo?.piano ?? 0), () => vai(s), s.nome, s === sc ? 'on' : ''));
  box.append(b('＋ Sotterraneo', () => aggiungi(-1), 'Aggiungi un piano sotto', 'aggiungi'));
  if (piani.length > 1) {
    const nome = nomePiano(sc.luogo.piano).toLowerCase();
    if (!conferma) box.append(b(`Elimina ${nome}`, () => { conferma = true; aggiornaPiani(); colloca(); }, 'Elimina il piano che stai guardando', 'elimina'));
    else {
      box.append(el('p', `Eliminare il ${nome} con tutto quello che c’è sopra? Non si può annullare.`, { className: 'avverti' }));
      const riga = el('div', null, { className: 'riga-conferma' });
      riga.append(b('Annulla', () => { conferma = false; aggiornaPiani(); colloca(); }), b('Elimina', () => elimina(), null, 'elimina pieno'));
      box.append(riga);
    }
  }
  colloca();
}
function aggiungi(verso) {
  const s = nuovoPiano(A.sc, verso);
  N.salva?.(); vai(s);
  N.avviso(verso > 0 ? 'Piano nuovo: ha i muri e i pavimenti del piano sotto, modificalo a piacere.' : 'Sotterraneo nuovo: è tutta roccia, scava con il Suolo.');
}
function elimina() {
  const sc = A.sc, nome = nomePiano(sc.luogo.piano), dest = eliminaPiano(sc);
  conferma = false; if (!dest) return;
  N.eliminaScena?.(sc.id); N.cambiaScena?.(dest); aggiornaPiani();
  N.avviso(`${nome} eliminato. Ora sei al ${nomePiano(dest.luogo.piano).toLowerCase()}.`);
}
function vai(s) { conferma = false; if (s !== A.sc) N.cambiaScena?.(s); aggiornaPiani(); }

// Tocco con "Seleziona" (sul vuoto) su una scala o una botola: si va al piano collegato.
export function passaggioSotto(p) {
  const sc = A.sc; if (!sc.luogo) return false;
  const o = [...sc.oggetti].reverse().find(o => OGGETTI.find(i => i.tipo === o.tipo)?.passaggio && Math.hypot(o.x - p.x, o.y - p.y) < .6);
  if (!o) return false;
  const verso = o.verso ?? OGGETTI.find(i => i.tipo === o.tipo).passaggio, dest = pianoA(sc, sc.luogo.piano + verso);
  if (!dest) { N.avviso(verso > 0 ? 'Non c’è ancora un piano sopra.' : 'Non c’è ancora un piano sotto.'); return true; }
  vai(dest); N.avviso(nomePiano(dest.luogo.piano)); return true;
}
