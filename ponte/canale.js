// Ponte · messaggi tra le app sullo stesso dispositivo (stesso indirizzo GitHub Pages).
// Più avanti lo stesso formato di messaggio viaggerà anche tra dispositivi diversi.

const NOME = 'grimorio-ponte-v1';

export function apriCanale(app) {
  const ascoltatori = new Map();
  const bc = 'BroadcastChannel' in self ? new BroadcastChannel(NOME) : null;
  if (bc) bc.onmessage = e => {
    const m = e.data;
    if (!m || m.v !== 1 || m.da === app) return;
    (ascoltatori.get(m.tipo) || []).forEach(f => f(m.dati, m));
    (ascoltatori.get('*') || []).forEach(f => f(m.dati, m));
  };
  return {
    disponibile: !!bc,
    invia(tipo, dati) { bc && bc.postMessage({ v: 1, da: app, tipo, dati, t: Date.now() }); },
    su(tipo, f) { if (!ascoltatori.has(tipo)) ascoltatori.set(tipo, []); ascoltatori.get(tipo).push(f); },
    chiudi() { bc && bc.close(); },
  };
}
