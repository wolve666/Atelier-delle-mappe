// Misure salvate da FEDERICO (14/12): la dimensione giusta di ogni oggetto e la taglia di ogni creatura.
// Si salvano dalla scheda di Seleziona ("Salva dimensione", "Salva taglia") e valgono per tutte le pose
// successive di quell'oggetto o di quella creatura; poi si può sempre cambiare a mano e risalvare.
// Stanno nel dispositivo (localStorage) e viaggiano anche dentro i file esportati.
import { dentro } from './app.js';
const CHIAVE = 'atelier.misure';
let M = null;
try { M = JSON.parse(localStorage.getItem(CHIAVE)); } catch (e) { M = null; }
M = { oggetti: {}, taglie: {}, ...(M || {}) };
const scrivi = () => { try { localStorage.setItem(CHIAVE, JSON.stringify(M)); } catch (e) { /* spazio pieno: resta per questa sessione */ } };

export const scalaSalvata = tipo => M.oggetti[tipo];
export const salvaScala = (tipo, s) => { M.oggetti[tipo] = s; scrivi(); };
export const tagliaSalvata = ritratto => ritratto ? M.taglie[ritratto] : undefined;
export const salvaTaglia = (ritratto, t) => { if (!ritratto) return; M.taglie[ritratto] = t; scrivi(); };
export const tutteLeMisure = () => M;
// Da un file importato: aggiunge le misure che qui mancano, senza toccare quelle già salvate su questo dispositivo.
export function unisciMisure(m) {
  if (!m || typeof m !== 'object') return;
  for (const k of ['oggetti', 'taglie']) for (const [a, v] of Object.entries(m[k] || {})) if (M[k][a] == null && typeof v === 'number' && v > 0) M[k][a] = v;
  scrivi();
}

// Dove sta una pedina di taglia t col centro in (cx, cy): le minuscole negli angoli della casella (4 per casella),
// le piccole al centro della casella, le altre a caselle intere.
export function agganciaPedina(cx, cy, t) {
  if (t <= .5) return { x: Math.floor(cx * 2) / 2, y: Math.floor(cy * 2) / 2 };
  if (t < 1) return { x: Math.floor(cx) + (1 - t) / 2, y: Math.floor(cy) + (1 - t) / 2 };
  return { x: Math.round(cx - t / 2), y: Math.round(cy - t / 2) };
}
export const pedinaDentro = (x, y, t) => dentro(Math.floor(x), Math.floor(y)) && dentro(Math.floor(x + t - .01), Math.floor(y + t - .01));

// Oggetti eliminati dall'Atelier (Regolazioni → "Elimina dall'Atelier", FEDERICO 15/12): spariscono subito da cassetto
// e Stanze pronte su questo dispositivo; "Togli per sempre" li manda a GitHub, che li aggiunge ai "tolti" del catalogo.
const CHIAVE_NASCOSTI = 'atelier.nascosti';
let NASCOSTI;
try { NASCOSTI = new Set(JSON.parse(localStorage.getItem(CHIAVE_NASCOSTI)) || []); } catch (e) { NASCOSTI = new Set(); }
const scriviNascosti = () => { try { localStorage.setItem(CHIAVE_NASCOSTI, JSON.stringify([...NASCOSTI])); } catch (e) {} };
export const nascosto = tipo => NASCOSTI.has(tipo);
export const elencoNascosti = () => [...NASCOSTI];
export function nascondi(tipi) { for (const t of tipi) NASCOSTI.add(t); scriviNascosti(); }
export function ripristina(tipi) { for (const t of tipi) NASCOSTI.delete(t); scriviNascosti(); }
