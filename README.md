# Atelier delle Mappe

Editor di mappe di gioco per il **Grimorio del Master**. Funziona nel browser, da telefono e da PC,
senza installazione. Le scene si salvano sul dispositivo (localStorage) e si esportano come file.

## Strumenti
- **Muovi**: trascina per spostarti, due dita o rotella per lo zoom, tocca una porta per aprirla.
- **Terreno**: acqua, prato, sabbia, pavimento, roccia e gomma, pennello 1×1, 2×2 o 3×3. I bordi naturali si raccordano da soli.
- **Pareti**: trascina da un incrocio della griglia all'altro; porte da toccare sui bordi; cancella.
- **Oggetti**: piazza singolo, spargi su un'area con densità e variazioni casuali, cancella.
- **Seleziona**: sposta, ruota, ridimensiona, duplica, copia sparsa ×5, elimina. Piazza le pedine fuori mappa.
- **Blocchi**: caselle bloccate per intero, come nel Grimorio.
- Annulla e ripeti, più scene, import dal Grimorio (file di backup), export e import di file.

## Struttura
- `index.html`, `css/stile.css`
- `js/main.js` — strumenti, gesti, salvataggio, menu
- `js/render.js` — disegno su canvas (terreni, oggetti, pareti, pedine)
- `ponte/` — formato Scena e messaggi, condivisi con Grimorio e Pergamena del giocatore (vedi `ponte/README.md`).

## Pubblicazione
GitHub Pages dal ramo `main`, cartella principale: https://wolve666.github.io/Atelier-delle-mappe/

## Prova in locale
`python3 -m http.server` in questa cartella, poi apri `http://localhost:8000/`.
