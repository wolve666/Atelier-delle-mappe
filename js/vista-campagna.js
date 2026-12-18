// Atelier · vista Campagna: capitoli in colonne, mappe come riquadri, frecce dei passaggi (⇄ andata e ritorno, → senso unico).
// Per ogni mappa si vede lo stato della nebbia e si decide come la trovano i giocatori quando ci arrivano
// (FEDERICO 18/12, mappe già note): tutta scoperta, tutta coperta, o a mano col pennello della nebbia (Luci).
// In gioco "Scopri" e "Copri" valgono anche sulla mappa già raggiunta dal gruppo.
import { A, N, el, bottone } from './app.js';
import { campagne } from './campagne.js';
import { bitEsplorato, scopriTutto } from './luce.js';

const archivio = () => N.archivio?.() || { scene: {} };
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
// la copia in gioco della mappa, se il gruppo l'ha già raggiunta
const inGioco = id => !A.inGioco || !A.sc ? null : [A.sc, ...Object.values(A.sc.altre || {})].find(t => t.origine === id) || null;
function statoNebbia(sc) {
  const t = inGioco(sc.id) || sc;
  if (!t.nebbia?.attiva) return { testo: 'senza nebbia', k: 'no' };
  const b = bitEsplorato(t); let pieni = 0, vuoti = 0; for (const v of b) { if (v === 255) pieni++; else if (v === 0) vuoti++; }
  return pieni === b.length ? { testo: 'tutta scoperta', k: 'si' } : vuoti === b.length ? { testo: 'tutta coperta', k: 'cop' } : { testo: 'scoperta in parte', k: 'parte' };
}
function nebbia(sc, v) {
  for (const t of [sc, inGioco(sc.id)]) if (t) { if (!t.nebbia) t.nebbia = { attiva: true, esplorato: '' }; t.nebbia.attiva = true; scopriTutto(t, v); }
  N.salva?.(); N.ridisegna?.();
}

export function apriVistaCampagna(camp) {
  const c = camp || campagne().find(x => x.id === A.sc?.campagna); if (!c) { N.avviso('Scegli prima una campagna per questa mappa.'); return; }
  const scene = Object.values(archivio().scene).filter(s => s.campagna === c.id);
  const d = el('dialog', `<div class="testa-finestra"><h2>Campagna: ${esc(c.nome)}</h2><button type="button" data-chiudi>Chiudi</button></div>
    <p class="nota">Le frecce sono i passaggi (⇄ andata e ritorno, → senso unico, tratteggio = nascosto o chiuso). Per ogni mappa scegli come la trovano i giocatori: tutta scoperta (una mappa già nota), tutta coperta, oppure a mano col pennello della nebbia (strumento Luci).</p>
    <div class="vista-camp" data-vista><svg data-frecce></svg></div>`, { className: 'reg-invio vista-campagna' });
  const q = s => d.querySelector(s), box = q('[data-vista]');
  const colonne = [...c.capitoli.map(k => ({ nome: k.nome, scene: scene.filter(s => s.capitolo === k.id) })), { nome: c.capitoli.length ? 'Senza capitolo' : 'Mappe', scene: scene.filter(s => !c.capitoli.some(k => k.id === s.capitolo)) }].filter(k => k.scene.length);
  const riquadri = new Map();
  const disegna = () => {
    box.querySelectorAll('.col-camp').forEach(n => n.remove()); riquadri.clear();
    for (const k of colonne) {
      const col = el('div', `<h3>${esc(k.nome)}</h3>`, { className: 'col-camp' });
      for (const s of k.scene) {
        const n = statoNebbia(s), g = inGioco(s.id), eroi = g ? g.pedine.filter(p => p.tipo === 'giocatore' && p.x != null).length : 0;
        const r = el('div', `<b>${esc(s.nome)}</b><small>${s.luogo ? `piano ${s.luogo.piano} · ` : ''}${n.testo}${g ? ` · in gioco${eroi ? `, ${eroi} ${eroi === 1 ? 'eroe' : 'eroi'}` : ''}` : ''}</small>`, { className: 'mappa-camp' + (s.id === A.sc?.id || s.id === A.sc?.origine ? ' corrente' : '') });
        const b = el('div', null, { className: 'riga' });
        if (!A.inGioco && s.id !== A.sc?.id) b.append(bottone('Apri', false, () => { d.close(); N.cambiaScena?.(s); }, 'Apri questa mappa nell’officina'));
        b.append(bottone('Scopri', n.k === 'si', () => { nebbia(s, true); disegna(); }, 'I giocatori la trovano tutta scoperta (mappa già nota)'),
          bottone('Copri', n.k === 'cop', () => { nebbia(s, false); disegna(); }, 'I giocatori la trovano tutta coperta: si scopre muovendosi'));
        r.append(b); col.append(r); riquadri.set(s.id, r);
      }
      box.append(col);
    }
    requestAnimationFrame(frecce);
  };
  // frecce: dal riquadro di partenza a quello d'arrivo; andata e ritorno una volta sola
  const frecce = () => {
    const svg = q('[data-frecce]'), rb = box.getBoundingClientRect();
    svg.setAttribute('width', box.scrollWidth); svg.setAttribute('height', box.scrollHeight); svg.innerHTML = '<defs><marker id="pz" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="#4fb3c8"/></marker></defs>';
    const fatte = new Set();
    for (const s of scene) for (const o of [...s.oggetti, ...s.aperture]) {
      const p = o.passaggio; if (!p || !riquadri.has(p.scena) || p.scena === s.id) continue;
      const chiave = [s.id, p.scena].sort().join('|') + (p.unico ? '>' + s.id : ''); if (fatte.has(chiave)) continue; fatte.add(chiave);
      const a = riquadri.get(s.id).getBoundingClientRect(), b = riquadri.get(p.scena).getBoundingClientRect();
      const ax = a.left + a.width / 2 - rb.left + box.scrollLeft, ay = a.top + a.height / 2 - rb.top + box.scrollTop, bx = b.left + b.width / 2 - rb.left + box.scrollLeft, by = b.top + b.height / 2 - rb.top + box.scrollTop;
      // dal bordo al bordo dei riquadri
      const bordo = (x, y, r, dx, dy) => { const kx = dx ? (r.width / 2) / Math.abs(dx) : Infinity, ky = dy ? (r.height / 2) / Math.abs(dy) : Infinity, k = Math.min(kx, ky); return [x + dx * k, y + dy * k]; };
      let [x1, y1] = bordo(ax, ay, a, bx - ax, by - ay), [x2, y2] = bordo(bx, by, b, ax - bx, ay - by), mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
      // stessa colonna: un arco sul lato destro, così la freccia si vede anche tra riquadri vicini
      if (Math.abs(bx - ax) < 20) { x1 = ax + a.width / 2; y1 = ay; x2 = bx + b.width / 2; y2 = by; mx = x1 + 46 + Math.abs(by - ay) * .12; my = (y1 + y2) / 2; }
      const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      path.setAttribute('d', `M${x1} ${y1} Q${mx} ${my} ${x2} ${y2}`); path.setAttribute('fill', 'none'); path.setAttribute('stroke', p.nascosto ? '#9b7ad8' : '#4fb3c8'); path.setAttribute('stroke-width', '2.5');
      if (p.nascosto || p.chiuso) path.setAttribute('stroke-dasharray', '6 5');
      path.setAttribute('marker-end', 'url(#pz)'); if (!p.unico) path.setAttribute('marker-start', 'url(#pz)');
      svg.append(path);
    }
  };
  q('[data-chiudi]').onclick = () => d.close();
  d.addEventListener('close', () => d.remove());
  document.body.append(d); d.showModal(); disegna();
}
