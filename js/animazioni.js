// Atelier · animazioni dei tasti (solo interfaccia: la mappa non si anima mai).
// A ogni tocco il tasto riceve per un attimo la classe "anim": il CSS (css/animazioni.css) fa
// il guizzo dell'icona e l'anello d'oro. Molti pannelli si ridisegnano al tocco, quindi il tasto
// da animare si cerca dopo il clic, sotto il dito, e non per forza è lo stesso elemento toccato.
const TASTI = 'button, .stella, .miniatura, select';
const DOVE = '#app, dialog, .menu-stile, #piani, .album, .freccia-scorri';
const DURATA = 900;

function guizza(b) {
  if (!b || !b.isConnected) return;
  b.classList.remove('anim');
  void b.offsetWidth; // riparte anche se era già in corso
  b.classList.add('anim');
  clearTimeout(b._anim);
  b._anim = setTimeout(() => b.classList.remove('anim'), DURATA);
}

function tastoDa(n) {
  const b = n?.closest?.(TASTI);
  return b && b.closest(DOVE) && !b.closest('canvas') ? b : null;
}

export function avviaAnimazioni() {
  document.addEventListener('click', e => {
    const toccato = tastoDa(e.target);
    if (!toccato) return;
    const { clientX: x, clientY: y } = e;
    requestAnimationFrame(() => {
      // la stella dei preferiti fa il suo guizzo, non quello della miniatura che la contiene
      let b = toccato.isConnected ? toccato : null;
      if (!b && (x || y)) b = tastoDa(document.elementFromPoint(x, y));
      guizza(b);
    });
  });
}
