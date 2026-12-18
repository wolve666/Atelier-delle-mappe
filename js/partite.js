// Atelier · partite salvate (passo 4 del progetto campagne).
// La mappa in gioco (il "tavolo": nebbia scoperta, pedine, porte, luci) si salva come partita, con lo stesso id della
// partita del Grimorio quando l'Atelier è nella sua stanza: salvare o riprendere dal Grimorio fa lo stesso qui.
// Il progetto (le mappe dell'officina) resta separato: una partita non lo cambia mai.
// Archivio in IndexedDB ('atelier-partite'), così non pesa sullo spazio delle mappe.
import { A, N, el, bottone } from './app.js';

const DB = 'atelier-partite', ST = 'partite', CHIAVE = 'atelier.partita';
const apriDb = () => new Promise((ok, ko) => { const q = indexedDB.open(DB, 1); q.onupgradeneeded = () => q.result.createObjectStore(ST, { keyPath: 'id' }); q.onsuccess = () => ok(q.result); q.onerror = () => ko(q.error); });
const tx = async (modo, f) => { const db = await apriDb(); return new Promise((ok, ko) => { const t = db.transaction(ST, modo), s = t.objectStore(ST), q = f(s); t.oncomplete = () => ok(q && q.result); t.onerror = () => ko(t.error); }); };
export const elencoPartite = async () => (await tx('readonly', s => s.getAll())).sort((a, b) => (b.aggiornata || '').localeCompare(a.aggiornata || ''));
const leggi = id => tx('readonly', s => s.get(id));
const scrivi = p => tx('readwrite', s => s.put(p));
const cancella = id => tx('readwrite', s => s.delete(id));

export function partitaCorrente() { try { return JSON.parse(localStorage.getItem(CHIAVE)) || null; } catch (e) { return null; } }
function impostaCorrente(p) { if (p) localStorage.setItem(CHIAVE, JSON.stringify({ id: p.id, nome: p.nome })); else localStorage.removeItem(CHIAVE); N.mostraPartita?.(); }

// salva la mappa in gioco nella partita (id e nome dal Grimorio, oppure una nuova)
export async function salvaPartita(id, nome, silenzio) {
  if (!A.inGioco) { if (id) impostaCorrente({ id, nome }); return false; }
  const c = partitaCorrente(), pid = id || c?.id || Math.random().toString(36).slice(2, 12), pnome = nome || c?.nome || `Partita del ${new Date().toLocaleDateString('it-IT')}`;
  // la mappa e la partita in corso si fissano subito, prima di ogni attesa: un "riprendi" arrivato dopo non le scambia
  const tavolo = JSON.parse(JSON.stringify(A.sc)); impostaCorrente({ id: pid, nome: pnome });
  const prima = await leggi(pid).catch(() => null);
  await scrivi({ id: pid, nome: pnome, campagna: tavolo.campagna || prima?.campagna || '', creata: prima?.creata || new Date().toISOString(), aggiornata: new Date().toISOString(), tavolo });
  if (!silenzio) N.avviso(`Partita “${pnome}” salvata.`);
  return true;
}
let timer = 0;
// dopo ogni cambiamento in gioco (mosse, porte, nebbia) la partita in corso si salva da sola
export function salvaPresto() { if (!partitaCorrente() || !A.inGioco) return; clearTimeout(timer); timer = setTimeout(() => salvaPartita(null, null, true).catch(() => {}), 3000); }
// riprende: la mappa in gioco torna com'era (se l'Atelier ha salvato questa partita); se no tiene quella di adesso
export async function riprendiPartita(id, nome) {
  const p = await leggi(id).catch(() => null);
  if (!p?.tavolo) {
    impostaCorrente({ id, nome: nome || p?.nome || 'Partita' });
    if (A.inGioco) { await salvaPartita(id, nome, true); N.avviso(`La partita “${nome || 'nuova'}” non aveva una mappa dell’Atelier: da ora si salva questa.`); }
    else N.avviso(`Partita “${nome || ''}”: fissa una mappa e gioca, si salverà da sola.`);
    return false;
  }
  impostaCorrente(p); N.entraGioco?.(p.tavolo); N.avviso(`Ripresa la partita “${p.nome}”.`);
  return true;
}
// ---------- Menu: elenco delle partite ----------
export async function riempiPartite(box) {
  box.replaceChildren();
  let l = []; try { l = await elencoPartite(); } catch (e) {}
  const c = partitaCorrente();
  if (!l.length) { box.append(el('p', 'Nessuna partita salvata. In gioco tocca “Salva partita”, oppure crea la partita dal Grimorio: si salva da sola.', { className: 'nota' })); return; }
  for (const p of l) {
    const r = el('div', null, { className: 'scena' + (c?.id === p.id ? ' corrente' : '') });
    r.append(el('b', '', { textContent: `${p.nome}${p.campagna ? '' : ''} · ${p.tavolo?.nome || 'senza mappa'} · ${new Date(p.aggiornata).toLocaleString('it-IT', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}` }));
    if (p.tavolo) r.append(bottone('Riprendi', false, async () => { await riprendiPartita(p.id, p.nome); document.getElementById('menu')?.close(); }));
    r.append(bottone('Esporta', false, () => {
      const a = el('a', null, { href: URL.createObjectURL(new Blob([JSON.stringify({ formato: 'partita-atelier', versione: 1, partita: p })], { type: 'application/json' })), download: `partita-${p.nome.replace(/[^\w\-àèéìòù ]+/gi, '').replace(/\s+/g, '-').toLowerCase() || 'atelier'}.json` });
      document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    }));
    let conf = false; const b = bottone('Elimina', false, async () => { if (!conf) { conf = true; b.textContent = 'Conferma'; return; } await cancella(p.id); if (c?.id === p.id) impostaCorrente(null); riempiPartite(box); });
    r.append(b); box.append(r);
  }
}
export async function importaPartita(o) { if (!o?.partita?.id) throw new Error('non è una partita dell’Atelier'); await scrivi(o.partita); return o.partita; }
