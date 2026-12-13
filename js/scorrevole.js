// Atelier · aree che scorrono (barre, schede, cassetto): frecce dorate per chi non ha rotella o touchpad.
// Le frecce stanno sopra l'area (position: fixed), compaiono solo quando c'è altro da vedere in quella
// direzione e funzionano sia in orizzontale (barra sul telefono) sia in verticale (schede su PC).
// In più: rotellina = scorrimento orizzontale sulle barre, trascinamento col mouse, e la posizione
// resta dov'era quando il contenuto si ricostruisce.
import { ICONE } from './icone.js';

const tutte = new Set();
// Sui telefoni e tablet si scorre col dito: le frecce servono solo con mouse o touchpad.
const soloTocco = matchMedia('(max-width: 720px), (hover: none), (pointer: coarse)');
soloTocco.addEventListener?.('change', () => aggiornaFrecce());
let pianificato = false;
export function aggiornaFrecceOra() { for (const f of tutte) f(); }
export function aggiornaFrecce() {
  if (pianificato) return; pianificato = true;
  requestAnimationFrame(() => { pianificato = false; for (const f of tutte) f(); });
}
window.addEventListener('resize', aggiornaFrecce);
document.addEventListener('scroll', aggiornaFrecce, true);
setInterval(aggiornaFrecce, 500); // le schede si aprono e chiudono: un controllo leggero ogni mezzo secondo

function freccia(dove, barra) {
  const b = document.createElement('button');
  b.type = 'button'; b.className = 'freccia-scorri'; b.tabIndex = -1; b.hidden = true;
  b.setAttribute('aria-label', { sx: 'Scorri a sinistra', dx: 'Scorri a destra', su: 'Scorri in su', giu: 'Scorri in giù' }[dove]);
  b.innerHTML = ICONE[{ sx: 'sinistra', dx: 'destra', su: 'su', giu: 'giu' }[dove]];
  b.onclick = e => {
    e.stopPropagation();
    const o = dove === 'sx' || dove === 'dx', k = dove === 'sx' || dove === 'su' ? -1 : 1;
    barra.scrollBy({ left: o ? k * barra.clientWidth * .7 : 0, top: o ? 0 : k * barra.clientHeight * .7, behavior: 'smooth' });
  };
  document.body.append(b);
  return b;
}

export function rendiScorrevole(barra) {
  const F = { sx: freccia('sx', barra), dx: freccia('dx', barra), su: freccia('su', barra), giu: freccia('giu', barra) };
  const scorre = asse => { const c = getComputedStyle(barra), ov = asse === 'x' ? c.overflowX : c.overflowY; return ov === 'auto' || ov === 'scroll'; };
  const orizzontale = () => scorre('x') && barra.scrollWidth > barra.clientWidth + 2;
  const metti = (b, vis, x, y) => { b.hidden = !vis; if (vis) { b.style.left = x + 'px'; b.style.top = y + 'px'; } };
  const aggiorna = () => {
    const r = barra.getBoundingClientRect(), visibile = !soloTocco.matches && barra.getClientRects().length && r.width > 40 && r.height > 30 && !barra.closest('[hidden]');
    const restoX = barra.scrollWidth - barra.clientWidth, restoY = barra.scrollHeight - barra.clientHeight;
    const vx = visibile && scorre('x') && restoX > 2, vy = visibile && !vx && scorre('y') && restoY > 2;
    const D = 15; // metà della freccia
    metti(F.sx, vx && barra.scrollLeft > 2, r.left + 4, r.top + r.height / 2 - D);
    metti(F.dx, vx && barra.scrollLeft < restoX - 2, r.right - 2 * D - 4, r.top + r.height / 2 - D);
    metti(F.su, vy && barra.scrollTop > 2, r.left + r.width / 2 - D, r.top + 4);
    metti(F.giu, vy && barra.scrollTop < restoY - 2, r.left + r.width / 2 - D, r.bottom - 2 * D - 4);
  };
  tutte.add(aggiorna);
  barra.addEventListener('scroll', aggiorna, { passive: true });
  new ResizeObserver(aggiornaFrecce).observe(barra);

  // Rotellina verticale -> scorrimento orizzontale, solo sulle barre che scorrono di lato.
  barra.addEventListener('wheel', e => {
    if (!orizzontale()) return;
    const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    if (!d) return;
    e.preventDefault(); barra.scrollLeft += d;
  }, { passive: false });

  // Trascinamento col mouse sulle barre orizzontali (sul touch scorre già da sé): se ci si sposta, il clic non vale.
  let tr = null, annullaClic = false;
  barra.addEventListener('pointerdown', e => {
    if (e.pointerType !== 'mouse' || e.button !== 0 || !orizzontale() || e.target.closest('input, select')) return;
    tr = { x: e.clientX, s: barra.scrollLeft, mosso: false };
  });
  window.addEventListener('pointermove', e => {
    if (!tr) return;
    const dx = e.clientX - tr.x;
    if (!tr.mosso && Math.abs(dx) > 6) { tr.mosso = true; barra.classList.add('trascina'); }
    if (tr.mosso) barra.scrollLeft = tr.s - dx;
  });
  window.addEventListener('pointerup', () => { if (tr?.mosso) annullaClic = true; tr = null; barra.classList.remove('trascina'); setTimeout(() => annullaClic = false, 0); });
  barra.addEventListener('click', e => { if (annullaClic) { e.stopPropagation(); e.preventDefault(); annullaClic = false; } }, true);

  aggiornaFrecce();
  return {
    // Ricostruisce il contenuto tenendo ferma la posizione di scorrimento.
    ricostruisci(riempi) {
      const s = barra.scrollLeft, t = barra.scrollTop;
      barra.replaceChildren(); riempi();
      barra.classList.toggle('vuota', !barra.children.length);
      barra.scrollLeft = s; barra.scrollTop = t; aggiornaFrecce();
    },
    aggiorna: aggiornaFrecce,
  };
}
