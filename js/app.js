// Atelier · stato condiviso tra il nucleo (main.js) e gli strumenti (strumenti.js).

export const A = {
  sc: null,
  vista: { ox: 0, oy: 0, z: 1, dpr: 1 },
  stato: { sel: null, cursore: null, cad: null, piazza: null, tracciatoInCorso: null, creatura: null, ruota: null },
  strumento: 'seleziona',
  opz: {
    // suolo
    terreno: 2, pennello: 1, modoSuolo: 'dipingi',
    // pittura
    colore: '#4f7a2e', raggio: 1, opacita: 1, morbidezza: 0.8, gomma: false, modoPittura: 'trama', trama: 'sentiero-terra',
    // tracciati
    tracciato: 'muretto', tipoMuretto: 'secco', tipoStaccionata: 'rustica', tipoSiepe: 'bosso', modoTracciato: 'dito', largTr: 1,
    // strutture
    modoStrutture: 'muro', materiale: 'pietra', coloreMuro: '#8d857b', spessore: 0.25,
    aggancio: 'griglia', angoli: true, agganciaMuri: true, forma: 'rettangolo', lati: 6, fondi: true, apertura: 'porta', disegnoAp: null, magnete: true, soloTratto: false,
    // stanze pronte
    ambienteStanza: 'caso', stanzaW: 6, stanzaH: 6, arrediStanza: 1,
    // oggetti
    gruppo: 'natura', oggetto: 'albero', modoOgg: 'singolo', variazioni: true, densita: 1, agganciaOgg: false,
  },
};

// Livelli da ridisegnare alla prossima occasione.
export const sporco = new Set(['terreno', 'pittura', 'tracciati', 'muri']);
export const segna = (...l) => (l.length ? l : ['terreno', 'pittura', 'tracciati', 'muri']).forEach(k => sporco.add(k));

// Funzioni del nucleo, riempite da main.js.
export const N = {
  ridisegna() {}, opzioni() {}, avviso() {}, modifica(f) { f(); },
  cache: {}, // { terreno, pittura, tracciati, muri }
};

export const dentro = (x, y) => x >= 0 && y >= 0 && x < A.sc.griglia.w && y < A.sc.griglia.h;
export const passoAggancio = () => ({ griglia: 1, mezza: 0.5, libero: 0 })[A.opz.aggancio];
export const lungo = (a, b, f, passo = 0.25) => { const d = Math.hypot(b.x - a.x, b.y - a.y), n = Math.max(1, Math.ceil(d / passo)); for (let i = 1; i <= n; i++) f({ x: a.x + (b.x - a.x) * i / n, y: a.y + (b.y - a.y) * i / n }); };
export const arrot = v => Math.round(v * 1000) / 1000;

// ---------- Elementi dell'interfaccia ----------
export const el = (tag, html, attr = {}) => { const n = document.createElement(tag); if (html != null) n.innerHTML = html; Object.assign(n, attr); return n; };
export const bottone = (testo, on, f, titolo) => { const b = el('button', testo); if (on) b.classList.add('on'); b.onclick = f; if (titolo) b.title = titolo; return b; };
export const sep = () => el('span', null, { className: 'sep' });
export const etichetta = t => el('span', t, { className: 'etichetta' });
export function sceltaColore(valore, tavolozza, f) {
  const box = el('span', null, { className: 'colori' });
  for (const c of tavolozza) { const b = el('button', null, { className: 'colore' + (c === valore ? ' on' : ''), title: c }); b.style.background = c; b.onclick = () => f(c); box.append(b); }
  const i = el('input', null, { type: 'color', value: valore, title: 'Altro colore' }); i.onchange = () => f(i.value); box.append(i);
  return box;
}
