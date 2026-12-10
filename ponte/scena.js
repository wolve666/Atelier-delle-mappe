// Ponte · formato Scena condiviso da Grimorio, Atelier e Tomo.
// Una Scena è un oggetto JSON semplice: si salva, si copia e si invia così com'è.

export const FORMATO = 'scena';
export const VERSIONE = 1;

// Terreni: id = codice salvato nella griglia (non cambia mai), ordine = chi sta sopra nel disegno.
// netto = bordi dritti a caselle (costruito); gli altri hanno bordi naturali.
export const TERRENI = [
  { id: 0, chiave: 'vuoto',     nome: 'Vuoto',     ordine: 0 },
  { id: 1, chiave: 'acqua',     nome: 'Acqua',     ordine: 1, difficile: true },
  { id: 6, chiave: 'terra',     nome: 'Terra',     ordine: 2 },
  { id: 3, chiave: 'sabbia',    nome: 'Sabbia',    ordine: 3 },
  { id: 2, chiave: 'prato',     nome: 'Prato',     ordine: 4 },
  { id: 4, chiave: 'pavimento', nome: 'Pavimento', ordine: 5, netto: true },
  { id: 7, chiave: 'legno',     nome: 'Legno',     ordine: 6, netto: true },
  { id: 5, chiave: 'roccia',    nome: 'Roccia',    ordine: 7, blocca: true },
];
export const terreno = id => TERRENI.find(t => t.id === id);

// Oggetti: il tipo decide il disegno; dimensione in caselle, blocca = ostacolo al movimento,
// sotto = disegnato prima degli altri (tappeti), luce = raggio in caselle della luce calda.
export const OGGETTI = [
  { tipo: 'albero',    nome: 'Albero',    dim: 1.6, blocca: true },
  { tipo: 'cespuglio', nome: 'Cespuglio', dim: 0.8 },
  { tipo: 'masso',     nome: 'Masso',     dim: 0.9, blocca: true },
  { tipo: 'macerie',   nome: 'Macerie',   dim: 0.9 },
  { tipo: 'tappeto',   nome: 'Tappeto',   dim: 2.0, sotto: true },
  { tipo: 'tavolo',    nome: 'Tavolo',    dim: 1.2 },
  { tipo: 'panca',     nome: 'Panca',     dim: 1.2 },
  { tipo: 'letto',     nome: 'Letto',     dim: 1.4 },
  { tipo: 'cassa',     nome: 'Cassa',     dim: 0.7 },
  { tipo: 'barile',    nome: 'Barile',    dim: 0.6 },
  { tipo: 'colonna',   nome: 'Colonna',   dim: 0.8, blocca: true },
  { tipo: 'lanterna',  nome: 'Lanterna',  dim: 0.4, luce: 3 },
  { tipo: 'braciere',  nome: 'Braciere',  dim: 0.8, luce: 4.5 },
];

export const uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-3);

export function creaScena(w = 20, h = 15, nome = 'Nuova scena') {
  return {
    formato: FORMATO, versione: VERSIONE, id: uid(), nome,
    aggiornata: new Date().toISOString(),
    griglia: { w, h, metri: 1.5 },
    terreno: new Array(w * h).fill(4),
    // Pareti sui bordi: lato 'n' = bordo superiore della casella x,y; 'o' = bordo sinistro.
    pareti: [],
    // Caselle bloccate per intero (compatibili con S.map.ob del Grimorio).
    ostacoli: [],
    oggetti: [],
    // Pedine: rif collega la pedina alla creatura dell'app che la possiede.
    pedine: [],
  };
}

export const chiaveBordo = (x, y, lato) => `${x},${y},${lato}`;

export function ridimensiona(sc, w, h) {
  const t = new Array(w * h).fill(0);
  for (let y = 0; y < Math.min(h, sc.griglia.h); y++)
    for (let x = 0; x < Math.min(w, sc.griglia.w); x++) t[y * w + x] = sc.terreno[y * sc.griglia.w + x];
  sc.griglia.w = w; sc.griglia.h = h; sc.terreno = t;
  sc.pareti = sc.pareti.filter(p => p.x <= w && p.y <= h);
  sc.ostacoli = sc.ostacoli.filter(k => { const [x, y] = k.split(',').map(Number); return x < w && y < h; });
  sc.oggetti = sc.oggetti.filter(o => o.x < w && o.y < h);
  sc.pedine.forEach(p => { if (p.x != null && (p.x >= w || p.y >= h)) { p.x = null; p.y = null; } });
  return sc;
}

// Controlla e ripara una Scena letta da file o da un'altra app.
export function valida(o) {
  if (!o || typeof o !== 'object' || o.formato !== FORMATO) throw new Error('Il file non è una Scena.');
  if (o.versione > VERSIONE) throw new Error('Scena creata con una versione più nuova: aggiorna l’app.');
  const w = o.griglia?.w | 0, h = o.griglia?.h | 0;
  if (w < 1 || h < 1 || w > 200 || h > 200) throw new Error('Dimensioni della griglia non valide.');
  const sc = Object.assign(creaScena(w, h), o);
  if (!Array.isArray(sc.terreno) || sc.terreno.length !== w * h) sc.terreno = new Array(w * h).fill(4);
  for (const k of ['pareti', 'ostacoli', 'oggetti', 'pedine']) if (!Array.isArray(sc[k])) sc[k] = [];
  return sc;
}

// Grimorio → Scena: usa la mappa del combattimento (S.map) e le creature (S.cs).
export function daGrimorio(S) {
  const m = S && S.map;
  if (!m) throw new Error('Nel Grimorio non c’è una mappa di combattimento.');
  const sc = creaScena(m.w, m.h, 'Dal Grimorio');
  sc.ostacoli = (m.ob || []).slice();
  sc.pedine = (S.cs || []).map((c, i) => ({
    id: uid(), rif: { app: 'grimorio', id: c.id }, nome: c.n,
    tipo: c.k === 'pc' ? 'giocatore' : 'creatura',
    x: c.x ?? null, y: c.y ?? null,
  }));
  return sc;
}

// Scena → campi della mappa del Grimorio (per il ritorno delle posizioni, passo 2).
export function versoGrimorio(sc) {
  const ob = new Set(sc.ostacoli);
  sc.terreno.forEach((t, i) => { if (terreno(t)?.blocca) ob.add(`${i % sc.griglia.w},${Math.floor(i / sc.griglia.w)}`); });
  return { w: sc.griglia.w, h: sc.griglia.h, ob: [...ob] };
}
