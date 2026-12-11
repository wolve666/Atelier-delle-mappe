# Ponte

Codice condiviso da **Grimorio del Master**, **Atelier delle Mappe** e **Pergamena del giocatore**.
Vive dentro l'Atelier: le altre app lo caricano da `https://wolve666.github.io/Atelier-delle-mappe/ponte/scena.js`
(o ne tengono una copia), così il formato è scritto in un solo posto.

## File
- `scena.js` — il formato Scena: costanti, creazione, controllo, conversione dal Grimorio.
- `canale.js` — messaggi tra le app aperte sullo stesso dispositivo (BroadcastChannel).

## Formato Scena (versione 2)

```json
{
  "formato": "scena", "versione": 2, "id": "…", "nome": "Il guado del mulino",
  "griglia": { "w": 26, "h": 18, "metri": 1.5 },
  "livelli": { "strutture": { "visibile": true, "bloccato": false, "giocatori": true }, "…": {} },
  "terreno": [2, 2, 1, …],
  "ostacoli": ["4,4"],
  "pittura": [{ "id": "…", "colore": "#4f7a32", "raggio": 1.2, "forza": 0.5, "bordo": 0.6, "punti": [[2, 10], [8, 12]] }],
  "tracciati": [{ "id": "…", "tipo": "muretto", "punti": [[1, 13], [6, 14]] }],
  "muri": [{ "id": "m1", "punti": [[2, 2], [9, 2], [9, 6]], "chiuso": false, "spessore": 0.25,
             "materiale": "pietra", "colore": "#8d857b", "tratti": { "1": { "materiale": "mattoni", "colore": "#9a5a3c" } } }],
  "aperture": [{ "id": "…", "muro": "m1", "seg": 0, "t": 0.5, "larghezza": 1, "tipo": "porta", "aperta": false, "verso": 1 }],
  "oggetti": [{ "id": "…", "tipo": "albero", "x": 3.4, "y": 7.1, "rot": 120, "scala": 1.1, "var": 48213 }],
  "pedine": [{ "id": "…", "rif": { "app": "grimorio", "id": "c1" }, "nome": "Thorin", "tipo": "giocatore", "x": 2, "y": 3, "taglia": 1 }]
}
```

- `livelli`: suolo, pittura, tracciati, strutture, oggetti, pedine. `giocatori` dice se il livello andrà nella vista di gioco.
- `terreno`: un codice per casella, riga per riga (`y * w + x`). 0 vuoto, 1 acqua, 2 prato, 3 sabbia, 4 pavimento, 5 roccia, 6 terra, 7 legno, 8 ciottolato, 9 acqua profonda, 10 palude, 11 fango, 12 campo arato, 13 cenere, 14 deserto, 15 ghiaia, 16 neve, 17 ghiaccio, 18 prato secco, 19 sottobosco, 20 cotto, 21 marmo, 22 segrete, 23 grotta, 24 lava (elenco completo in `TERRENI`).
- `pittura`: pennellate dell'aerografo (colore sfumato sopra il terreno).
- `tracciati`: linee con un disegno lungo il percorso (muretto, staccionata, siepe, sentiero, ciottolato, ghiaia, lastre, sabbia, passerella).
- `muri`: polilinee libere in caselle (anche decimali), come in un CAD. `tratti` cambia materiale o colore di un singolo tratto (indice del segmento).
- `aperture`: porte, finestre, archi, cancelli e passaggi segreti, appoggiati al segmento `seg` del muro alla frazione `t`.
- `ostacoli`: caselle bloccate per intero, come `S.map.ob` del Grimorio.
- `oggetti`: posizione in caselle, al centro dell'oggetto. `var` è il seme delle variazioni di disegno.
- `pedine`: `rif` collega la pedina alla creatura dell'app che possiede i suoi dati (PF, condizioni). `taglia` in caselle.

Le scene in versione 1 (`pareti` sui bordi delle caselle) vengono convertite da `valida()` in muri e aperture.

Ogni dato ha un solo proprietario: la Scena possiede mappa e posizioni; il Grimorio mostri e iniziativa; la Pergamena la scheda del personaggio.

## Messaggi
`apriCanale('atelier')` restituisce `{ invia(tipo, dati), su(tipo, funzione) }`.
Ogni messaggio è `{ v: 1, da, tipo, dati, t }`. Tipi in uso: `scena-aggiornata`.
BroadcastChannel collega solo app sullo stesso indirizzo (Atelier e Pergamena su wolve666.github.io).
Il Grimorio sta su palomitaghghgh.github.io: per lui lo stesso messaggio viaggerà con `postMessage`
tra finestre aperte l'una dall'altra (passo 2) o con il collegamento a codice tra dispositivi.
