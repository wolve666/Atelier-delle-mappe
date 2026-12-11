// Atelier · barre che scorrono in orizzontale (opzioni dello strumento, barra strumenti sul telefono).
// Frecce ai lati quando c'è altro da vedere, rotellina = scorrimento orizzontale,
// trascinamento col mouse, e la posizione resta dov'era quando la barra si ricostruisce.
import { ICONE } from './icone.js';

function freccia(lato, barra) {
  const b = document.createElement('button');
  b.type = 'button'; b.className = 'freccia-scorri ' + lato; b.tabIndex = -1;
  b.setAttribute('aria-label', lato === 'sx' ? 'Scorri a sinistra' : 'Scorri a destra');
  b.innerHTML = ICONE[lato === 'sx' ? 'sinistra' : 'destra'];
  b.onclick = e => { e.stopPropagation(); barra.scrollBy({ left: (lato === 'sx' ? -1 : 1) * barra.clientWidth * .7, behavior: 'smooth' }); };
  return b;
}

export function rendiScorrevole(barra) {
  const sx = freccia('sx', barra), dx = freccia('dx', barra);
  const orizzontale = () => { const c = getComputedStyle(barra); return c.flexDirection.startsWith('row') && c.flexWrap !== 'wrap'; };
  const aggiorna = () => {
    const resto = barra.scrollWidth - barra.clientWidth, attiva = orizzontale() && resto > 2;
    sx.classList.toggle('vista', attiva && barra.scrollLeft > 2);
    dx.classList.toggle('vista', attiva && barra.scrollLeft < resto - 2);
  };
  // Le frecce sono "sticky" dentro la barra stessa: stanno sempre ai bordi e non spostano i bottoni.
  const metti = () => { if (sx.parentNode !== barra) barra.prepend(sx); if (dx.parentNode !== barra) barra.append(dx); aggiorna(); };

  barra.addEventListener('scroll', aggiorna, { passive: true });
  window.addEventListener('resize', aggiorna);
  new ResizeObserver(aggiorna).observe(barra);

  // Rotellina verticale -> scorrimento orizzontale.
  barra.addEventListener('wheel', e => {
    if (!orizzontale() || barra.scrollWidth <= barra.clientWidth) return;
    const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    if (!d) return;
    e.preventDefault(); barra.scrollLeft += d;
  }, { passive: false });

  // Trascinamento col mouse (sul touch scorre già da sé): se ci si sposta, il clic non vale.
  let tr = null, annullaClic = false;
  barra.addEventListener('pointerdown', e => {
    if (e.pointerType !== 'mouse' || e.button !== 0 || e.target.closest('.freccia-scorri, input')) return;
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

  metti();
  return {
    // Ricostruisce il contenuto tenendo ferma la posizione di scorrimento.
    ricostruisci(riempi) {
      const s = barra.scrollLeft, t = barra.scrollTop;
      barra.replaceChildren(); riempi();
      const vuota = !barra.children.length;
      barra.classList.toggle('vuota', vuota);
      metti(); barra.scrollLeft = s; barra.scrollTop = t; aggiorna();
    },
    aggiorna,
  };
}
