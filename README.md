# Atelier delle Mappe

Editor di mappe di gioco per il **Grimorio del Master**. Funziona nel browser, da telefono e da PC,
senza installazione, oppure installato come app. Le scene si salvano sul dispositivo (localStorage) e si esportano come file.

## Strumenti
- **Seleziona** (la freccia, unico strumento per muoversi): trascina sul vuoto per spostarti, rotella o due dita per lo zoom,
  tocca una porta per aprirla. Un tocco sceglie oggetti, pedine, muri e tracciati (barretta compatta); il doppio tocco apre
  tutto: punti del tracciato, Muri → Modifica per i muri, tutte le opzioni per oggetti e pedine.
  Porte: il primo tocco le sceglie, i tocchi dopo le aprono e chiudono (in gioco subito). Luci: Accesa/Spenta.
  Nei punti del tracciato e in Muri → Modifica si toglie un solo punto o un solo tratto (anche col tasto Canc).
- **Specchia ↔ / ↕** (oggetto scelto, barretta e opzioni complete): ribalta l'oggetto destra-sinistra o sopra-sotto, come si vede sullo schermo; si salva nella scena (o.specchio).
- **Zoom** in basso a destra, come nelle mappe: + e −, in mezzo Centra.
- **Piani** (sotto Seleziona): finestrina per aggiungere un piano sopra o un sotterraneo, cambiare piano o eliminarlo.
- **Suolo**: acqua, prato, terra, sabbia, pavimento, legno, roccia e gomma. I bordi naturali si raccordano da soli.
- **Pittura**: aerografo per sfumare aree di verde, marrone o altri colori, con dimensione, intensità e bordo.
- **Tracciati**: muretti, staccionate, siepi, sentieri e ciottolato, col dito o a punti.
- **Strutture**: muri tipo CAD a punti, porte e finestre sui muri, modifica di vertici e tratti
  (materiale e colore per tutto il muro o per un solo tratto), aggancio a griglia, mezza casella e angoli di 15°,
  più l'aggancio "Ai muri" (vertici, punti medi dei tratti e incroci).
  **Forme** (`js/forme.js`): rettangolo, triangolo, cerchio, ovale e poligono con 3–12 lati, trascinando angolo-angolo
  o centro-bordo. Le curve hanno lati lunghi circa una casella, così porte e finestre ci stanno. Con **Fondi** acceso
  una forma che sovrappone in parte un muro chiuso diventa un solo contorno con lui (la torre tonda sull'angolo della casa):
  i muri in mezzo spariscono, i materiali dei tratti restano, porte e finestre restano dove il muro c'è ancora.
  Le stanze tutte dentro (o tutte fuori) non si toccano. Unione con `js/lib/polygon-clipping.js` (MIT).
- **Stanze** (stanze pronte): scegli l'ambiente (taverna, camera, biblioteca, laboratorio, cucina, magazzino, cantina,
  fucina, cappella, tempio oscuro, cripta, prigione, sala del trono, caserma, casa povera, grotta, radura) o "A caso",
  la misura X × Y e quanti arredi; tocca la mappa (o trascina un rettangolo) e nasce la stanza intera: pavimento, muri,
  porta, finestre, mobili contro i muri, tavoli con sedie, luci e piccole cose sparse, tutto dalle tavole dipinte.
  "Un'altra" la rifà nello stesso posto. Poi ogni pezzo si modifica come sempre. Il generatore è in `js/stanze.js`.
- **Oggetti**: per gruppi (natura, interni, strutture, luci), singolo, spargi col dito, cancella.
- **Luci**: ambiente (giorno, penombra, buio: la luce dell'ambiente non entra nelle stanze chiuse, solo da finestre,
  archi e porte aperte, a cono), fonti di luce di 16 tipi (candela, camino, fornace, cristallo, fuoco fatuo…) con raggio,
  colore, bagliore e movimento propri (`js/fonti-luce.js`). Qualsiasi oggetto può fare luce ("Dai luce a un oggetto",
  o "Dai luce" in Seleziona); camini, candele, lanterne, bracieri, fornaci e cristalli la fanno già dal nome.
  In gioco e sullo Schermo le fiamme tremano e i cristalli pulsano ("Luci vive"), nell'editor la luce è ferma.
- **Regolazioni → Oggetti**: tutti gli oggetti del catalogo con ricerca, ambiente, misura vera (1 casella = 1,5 m),
  misura salvata e quanti sono sulla mappa. Si sceglie uno o più oggetti e: *Posa in mappa* (in fila al centro della vista,
  col manichino di scala accanto), *Segnala bug* (apre una segnalazione su GitHub già compilata, o copia il testo),
  *Elimina dall'Atelier* (sparisce subito dal cassetto; da *Eliminati* → *Togli per sempre* GitHub lo aggiunge ai "tolti"
  con `.github/workflows/elimina.yml` e `strumenti/togli_oggetti.py`). Le misure si regolano con − e + all'1% per tocco.
- **Livelli** (◫): mostra o nascondi, blocca, decidi cosa vedranno i giocatori.
- Annulla e ripeti, più scene, import dal Grimorio (file di backup), export e import di file.

## Tavole dipinte nuove
- Il catalogo di tutte le tavole (codice, griglia, nomi, famiglia, misura) è `strumenti/tavole.json`; i prompt per GPT
  sono nella cartella delle immagini del progetto (`prompt-tavole.txt`, `prompt-ampliamento.txt`).
- Codici dell'ampliamento: **R** terreni, **B** cime dei muri (materiali), **D** oggetti, porte, finestre e tetti.
- Per aggiungerle basta caricare `R1.png`, `D42.png`… nella cartella `arrivi/` su `main`: GitHub lancia
  `strumenti/importa_tavole.py` (`.github/workflows/arrivi.yml`), che ritaglia, scrive in `img/` e aggiorna `img/risorse.json`.
- `risorse.json` → `info` porta famiglia, misura e (per i terreni) id fisso, ordine e bordi: l'app li legge e mostra
  le voci nuove nei menu da sola, divise per famiglie. I terreni e i materiali nuovi si scaricano solo quando servono.
- Rifare una tavola: ricaricarla con lo stesso nome. `D42_bis.png` aggiunge varianti.

## Struttura
- `index.html`, `css/stile.css`
- `js/main.js` — gesti, salvataggio, menu, livelli
- `js/app.js` — stato condiviso e piccoli aiuti per l'interfaccia
- `js/strumenti.js` — gli strumenti
- `js/geometria.js` — aggancio, segmenti, vertici, campionamento delle linee
- `js/render.js` e `js/strati.js` — disegno su canvas (terreni, pittura, tracciati, muri, oggetti, luci, pedine)
- `js/stanze.js` — ambienti e generatore delle stanze pronte
- `js/esempio.js` — la scena d'esempio
- `ponte/` — formato Scena e messaggi, condivisi con Grimorio e Pergamena del giocatore (vedi `ponte/README.md`).

## Installare e aggiornare
- **Installare**: Menu → App → *Installa l’app* (Chrome, Edge, Android). Su iPhone e iPad: Condividi → *Aggiungi alla schermata Home*.
  L’app installata si apre a tutto schermo e funziona anche senza rete.
- **Versione**: in alto accanto al nome e in Menu → App. Viene da `version.json`.
- **Aggiornamenti leggeri**: `file.json` elenca ogni file con la sua impronta. L’app controlla `version.json` all’avvio
  (e ogni mezz’ora); se c’è una versione nuova mostra *Aggiornamento disponibile* con quanti file e quanti KB scaricare,
  e riscarica solo i file cambiati (vedi `sw.js` e `js/aggiornamenti.js`).
- Ritratti (`img/creature`) e oggetti (`img/oggetti`) non si scaricano all’avvio: arrivano la prima volta che servono e poi restano.
- **Non serve fare niente a mano**: a ogni modifica su `main` GitHub rilancia `strumenti/versione.py`
  (`.github/workflows/versione.yml`), che aggiorna `file.json` e alza l’ultimo numero della versione.
  Per un salto più grande si scrive a mano in `version.json`, per esempio `{"version": "1.3.0", "novita": "Livelli e muri CAD"}`:
  le novità compaiono nell’avviso di aggiornamento. Nei rami non serve ricalcolare `file.json`.

## Pubblicazione
GitHub Pages dal ramo `main`, cartella principale: https://wolve666.github.io/Atelier-delle-mappe/

## Prova in locale
`python3 -m http.server` in questa cartella, poi apri `http://localhost:8000/`.
