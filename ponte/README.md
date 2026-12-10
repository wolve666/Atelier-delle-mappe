# Ponte

Codice condiviso da **Grimorio del Master**, **Atelier delle Mappe** e **Pergamena del giocatore**.
Vive dentro l'Atelier: le altre app lo caricano da `https://wolve666.github.io/Atelier-delle-mappe/ponte/scena.js`
(o ne tengono una copia), così il formato è scritto in un solo posto.

## File
- `scena.js` — il formato Scena: costanti, creazione, controllo, conversione dal Grimorio.
- `canale.js` — messaggi tra le app aperte sullo stesso dispositivo (BroadcastChannel).

## Formato Scena (versione 1)

```json
{
  "formato": "scena", "versione": 1, "id": "…", "nome": "Il guado del mulino",
  "griglia": { "w": 24, "h": 16, "metri": 1.5 },
  "terreno": [2, 2, 1, …],
  "pareti": [{ "x": 14, "y": 6, "lato": "n", "tipo": "porta", "aperta": false }],
  "ostacoli": ["4,4"],
  "oggetti": [{ "id": "…", "tipo": "albero", "x": 3.4, "y": 7.1, "rot": 120, "scala": 1.1, "var": 48213 }],
  "pedine": [{ "id": "…", "rif": { "app": "grimorio", "id": "c1" }, "nome": "Thorin", "tipo": "giocatore", "x": 2, "y": 3 }]
}
```

- `terreno`: un codice per casella, riga per riga (`y * w + x`). 0 vuoto, 1 acqua, 2 prato, 3 sabbia, 4 pavimento, 5 roccia.
- `pareti`: stanno sui bordi. `lato: "n"` è il bordo superiore della casella x,y, `"o"` quello sinistro.
  I bordi esterni destro e inferiore si scrivono con x = w o y = h.
- `ostacoli`: caselle bloccate per intero, come `S.map.ob` del Grimorio.
- `oggetti`: posizione in caselle (anche decimali), al centro dell'oggetto. `var` è il seme delle variazioni di disegno.
- `pedine`: `rif` collega la pedina alla creatura dell'app che possiede i suoi dati (PF, condizioni).

Ogni dato ha un solo proprietario: la Scena possiede mappa e posizioni; il Grimorio mostri e iniziativa; la Pergamena la scheda del personaggio.

## Messaggi
`apriCanale('atelier')` restituisce `{ invia(tipo, dati), su(tipo, funzione) }`.
Ogni messaggio è `{ v: 1, da, tipo, dati, t }`. Tipi in uso: `scena-aggiornata`.
BroadcastChannel collega solo app sullo stesso indirizzo (Atelier e Pergamena su wolve666.github.io).
Il Grimorio sta su palomitaghghgh.github.io: per lui lo stesso messaggio viaggerà con `postMessage`
tra finestre aperte l'una dall'altra (passo 2) o con il collegamento a codice tra dispositivi.
