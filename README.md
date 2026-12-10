# Atelier delle Mappe

Editor di mappe di gioco per il **Grimorio del Master**. Funziona nel browser, da telefono e da PC,
senza installazione. Le scene si salvano sul dispositivo (localStorage) e si esportano come file.

## Strumenti
- **Muovi**: trascina per spostarti, due dita o rotella per lo zoom, tocca una porta per aprirla.
- **Suolo**: acqua, prato, terra, sabbia, pavimento, legno, roccia e gomma. I bordi naturali si raccordano da soli.
- **Pittura**: aerografo per sfumare aree di verde, marrone o altri colori, con dimensione, intensità e bordo.
- **Tracciati**: muretti, staccionate, siepi, sentieri e ciottolato, col dito o a punti.
- **Strutture**: muri tipo CAD a punti, stanze a rettangolo, porte e finestre sui muri, modifica di vertici e tratti
  (materiale e colore per tutto il muro o per un solo tratto), aggancio a griglia, mezza casella e angoli di 15°.
- **Oggetti**: per gruppi (natura, interni, strutture, luci), singolo, spargi col dito, cancella.
- **Seleziona**: sposta, scala e ruota con le maniglie, duplica, copia sparsa ×5, elimina. Piazza le pedine fuori mappa.
- **Livelli** (◫): mostra o nascondi, blocca, decidi cosa vedranno i giocatori.
- Annulla e ripeti, più scene, import dal Grimorio (file di backup), export e import di file.

## Struttura
- `index.html`, `css/stile.css`
- `js/main.js` — gesti, salvataggio, menu, livelli
- `js/app.js` — stato condiviso e piccoli aiuti per l'interfaccia
- `js/strumenti.js` — gli strumenti
- `js/geometria.js` — aggancio, segmenti, vertici, campionamento delle linee
- `js/render.js` e `js/strati.js` — disegno su canvas (terreni, pittura, tracciati, muri, oggetti, luci, pedine)
- `js/esempio.js` — la scena d'esempio
- `ponte/` — formato Scena e messaggi, condivisi con Grimorio e Pergamena del giocatore (vedi `ponte/README.md`).

## Pubblicazione
GitHub Pages dal ramo `main`, cartella principale: https://wolve666.github.io/Atelier-delle-mappe/

## Prova in locale
`python3 -m http.server` in questa cartella, poi apri `http://localhost:8000/`.
