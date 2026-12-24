// Atelier · icone disegnate a tratto (SVG), al posto delle emoji.
// Tratto a "pennino": linee arrotondate, qualche riempimento leggero col colore del tema.
const t = (d, extra = '') => `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${d}${extra}</svg>`;
const f = 'fill="currentColor" fill-opacity=".18"';

export const ICONE = {
  mano: t(`<path ${f} d="M8 13V6.2a1.4 1.4 0 0 1 2.8 0V11M10.8 11V4.6a1.4 1.4 0 0 1 2.8 0V11M13.6 11V5.6a1.4 1.4 0 0 1 2.8 0V12M16.4 12V8.4a1.4 1.4 0 0 1 2.8 0v5.2c0 4-2.6 7.4-6.6 7.4h-.8c-2.2 0-3.6-.9-4.8-2.6L4.4 14a1.5 1.5 0 0 1 2.4-1.7L8 14"/>`),
  suolo: t(`<path ${f} d="M12 3.5 21 8l-9 4.5L3 8z"/><path d="M3 12l9 4.5 9-4.5M3 16l9 4.5 9-4.5"/><path d="M9.5 7.2c.3-.8.7-1.2 1.2-1.4M13.4 9c.2-.7.6-1 1-1.2M11 8.6l.4-1"/>`),
  pittura: t(`<path ${f} d="M14.5 4.5l5 5-7.2 7.2-5-5z"/><path d="M14.5 4.5 16.6 2.4a1.4 1.4 0 0 1 2 0l3 3a1.4 1.4 0 0 1 0 2L19.5 9.5"/><path d="M7.3 11.7c-2.4.2-3.6 1.8-3.8 4-.2 2-1 3.1-2 3.8 3.4.9 7.2.4 8.6-2.1.7-1.2.6-2.3.2-3.2"/>`),
  tracciati: t(`<path d="M4 20c2.5-2.5 6-1.5 7.5-4S9 11 11.5 8.5 18 8 20 4"/><path stroke-dasharray="0.1 3.2" stroke-width="2.4" d="M3 15.5c1.5-1.2 3-1.2 4.5-.6M16.5 13c1.4-.2 2.6.3 3.8 1.4"/><circle cx="20" cy="4" r="1.3" fill="currentColor"/>`),
  strutture: t(`<path ${f} d="M4 21V9l2-1.2V5h3v1.5L12 5l3 1.5V5h3v2.8L20 9v12z"/><path d="M4 13h16M4 17h16M8 13v4M12 17v4M16 13v4M12 9v4M8 9h8"/><path d="M10 21v-2.5a2 2 0 0 1 4 0V21"/>`),
  stanze: t(`<path ${f} d="M3 3h18v18H3z"/><path d="M3 3h18v18H14M10 21H3V3" stroke-width="2.2"/><rect x="6.5" y="6.5" width="6" height="6" rx="1.2"/><circle cx="8.3" cy="8.3" r=".7" fill="currentColor"/><circle cx="10.7" cy="10.7" r=".7" fill="currentColor"/><path d="M15 15h3v3"/>`),
  oggetti: t(`<path ${f} d="M12 2.8 6.5 10h2.6L5 15.5h4.2L6 20h12l-3.2-4.5H19L14.9 10h2.6z"/><path d="M12 20v2.2"/>`),
  pedine: t(`<circle cx="12" cy="12" r="8.6"/><circle cx="12" cy="12" r="6.3" ${f}/><circle cx="12" cy="10" r="2.1"/><path d="M8.4 16.2c.7-2 2-3 3.6-3s2.9 1 3.6 3"/>`),
  seleziona: t(`<path ${f} d="M7 2.8v16.4l4.1-3.9 2.6 5.9 2.7-1.2-2.6-5.8h5.6z"/>`),
  album: t(`<path ${f} d="M12 6.2C9.6 4.6 6.6 4.2 3 4.6v14c3.6-.4 6.6 0 9 1.6 2.4-1.6 5.4-2 9-1.6v-14c-3.6-.4-6.6 0-9 1.6z"/><path d="M12 6.2v14"/><rect x="5.2" y="8" width="4.6" height="3.6" rx=".6"/><rect x="14.2" y="8" width="4.6" height="3.6" rx=".6"/><path d="M5.2 14.4h4.6M5.2 16.4h3M14.2 14.4h4.6M14.2 16.4h3"/>`),
  porta: t(`<path d="M3 20.5h18"/><path ${f} d="M6 20.5V5.5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v15"/><path d="M10 3.5v17"/><circle cx="15" cy="12.5" r="1" fill="currentColor"/><path d="M10 8h8M10 15h8" stroke-opacity=".45"/>`),
  magnete: t(`<path ${f} d="M5 4h4v8a3 3 0 0 0 6 0V4h4v8a7 7 0 0 1-14 0z"/><path d="M5 8h4M15 8h4"/>`),
  luci: t(`<path ${f} d="M12 3c-3.3 0-6 2.5-6 5.7 0 2.1 1.1 3.4 2.2 4.6.8.9 1.3 1.7 1.3 2.7h5c0-1 .5-1.8 1.3-2.7 1.1-1.2 2.2-2.5 2.2-4.6C18 5.5 15.3 3 12 3z"/><path d="M9.5 18.5h5M10.3 21h3.4"/><path d="M12 6.5c-1.3 0-2.4.9-2.6 2.2"/>`),
  menu: t(`<path ${f} d="M6 4h11a2 2 0 0 1 2 2v12.5a1.5 1.5 0 0 1-1.5 1.5H8a2 2 0 0 1-2-2z"/><path d="M6 18a2 2 0 0 1 2-2h11M9.5 8h6M9.5 11h4"/>`),
  livelli: t(`<path ${f} d="M12 4 21 8.5 12 13 3 8.5z"/><path d="M5.5 11.3 3 12.5 12 17l9-4.5-2.5-1.2M5.5 15.3 3 16.5 12 21l9-4.5-2.5-1.2"/>`),
  annulla: t(`<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>`),
  ripeti: t(`<path d="m15 14 5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/>`),
  cerca: t(`<circle cx="10.5" cy="10.5" r="6"/><path d="m15 15 5.5 5.5"/>`),
  chiudi: t(`<path d="M6 6l12 12M18 6 6 18"/>`),
  piu: t(`<path d="M12 5.5v13M5.5 12h13"/>`),
  meno: t(`<path d="M5.5 12h13"/>`),
  piani: t(`<path ${f} d="M3.5 10.5 12 4l8.5 6.5V20h-17z"/><path d="M3.5 15h17M3.5 20h17"/><path d="M7 20v-2.5h2.5V15M12.5 15v-2.5H15V10"/>`),
  centra: t(`<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/><circle cx="12" cy="12" r="2.2"/>`),
  griglia: t(`<rect x="3.5" y="3.5" width="17" height="17" rx="2" ${f}/><path d="M9.2 3.5v17M14.8 3.5v17M3.5 9.2h17M3.5 14.8h17"/>`),
  su: t(`<path d="M5.5 14.5 12 8l6.5 6.5"/>`),
  giu: t(`<path d="M5.5 9.5 12 16l6.5-6.5"/>`),
  sinistra: t(`<path d="M14.5 5.5 8 12l6.5 6.5"/>`),
  destra: t(`<path d="M9.5 5.5 16 12l-6.5 6.5"/>`),
  schermo: t(`<rect x="2.5" y="4" width="19" height="12.5" rx="1.6" ${f}/><path d="M8.5 20.5h7M12 16.5v4"/><path d="m10.2 8.2 4.2 2.1-4.2 2.1z" fill="currentColor"/>`),
  officina: t(`<path ${f} d="M14.7 6.3a4 4 0 0 0-5.3 5.3L3.8 17.2a1.6 1.6 0 0 0 2.3 2.3l5.6-5.6a4 4 0 0 0 5.3-5.3l-2.4 2.4-2.2-.6-.6-2.2z"/>`),
  regolazioni: t(`<path d="M5 3.5v17M12 3.5v17M19 3.5v17"/><rect x="3" y="13" width="4" height="3.2" rx="1" ${f}/><rect x="10" y="6.5" width="4" height="3.2" rx="1" ${f}/><rect x="17" y="11" width="4" height="3.2" rx="1" ${f}/>`),
  vista: t(`<path ${f} d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>`),
  // interazioni con gli oggetti
  spacca: t(`<path ${f} d="M13.5 3.5 19 9l-2.5 2.5L11 6z"/><path d="M13.7 8.8 4.5 18a1.5 1.5 0 0 0 2.1 2.1l9.2-9.2"/><path d="M19.5 15.5l1.5 1.5M17 18.5l.8 2M20.5 13l2 .3" stroke-opacity=".7"/>`),
  sposta: t(`<path d="M12 3v18M3 12h18"/><path d="m9 5.5 3-3 3 3M9 18.5l3 3 3-3M5.5 9l-3 3 3 3M18.5 9l3 3-3 3"/><circle cx="12" cy="12" r="2.2" ${f}/>`),
  indaga: t(`<circle cx="10" cy="10" r="6" ${f}/><path d="m14.5 14.5 6 6"/><path d="M8.6 8.4a1.7 1.7 0 1 1 2.3 1.6c-.6.3-.9.7-.9 1.3M10 13.2v.1"/>`),
  raccogli: t(`<path ${f} d="M6 9h12l-1.2 10.2a2 2 0 0 1-2 1.8H9.2a2 2 0 0 1-2-1.8z"/><path d="M9 9V7a3 3 0 0 1 6 0v2"/><path d="M12 12.5v4.5M9.8 14.8 12 17l2.2-2.2"/>`),
  percezione: t(`<path ${f} d="M3 12.5s3.3-5.5 9-5.5 9 5.5 9 5.5-3.3 5.5-9 5.5-9-5.5-9-5.5z"/><circle cx="12" cy="12.5" r="2.6"/><path d="M12 2.5v2M5.5 4.8l1.2 1.6M18.5 4.8l-1.2 1.6"/>`),
};

// Sostituisce ogni <i data-icona="nome"> con il suo SVG.
export function applicaIcone(radice = document) {
  radice.querySelectorAll('[data-icona]').forEach(n => { if (!n.firstElementChild) n.innerHTML = ICONE[n.dataset.icona] || ''; });
}
