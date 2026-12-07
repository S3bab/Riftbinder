# Riftbinder: istruzioni per Claude Code

## Chi è l'utente e come lavorare con lui

- Parla italiano. Rispondigli in italiano, con **risposte brevi e chiare** e **un passo alla volta**: niente muri di testo.
- Non è uno sviluppatore. Quando gli serve fare qualcosa (su GitHub, sull'iPhone), dagli istruzioni pratiche, numerate e corte.
- Usa l'app soprattutto su **iPhone**, installata da Safari con "Aggiungi alla schermata Home". Il PC lo usa per GitHub.
- Colleziona carte **Riftbound** (il TCG di League of Legends) e usa anche **Neon TCG**.

## Obiettivo del progetto

Riftbinder è una web app installabile (PWA) per catalogare la collezione Riftbound: collezione, prezzi, mazzi, scanner.

L'utente vuole che sia **identica a Neon TCG** (app iPhone "Neon: Cyber Deck Builder" di Jonathan Munoz, per Cyberpunk TCG) in **funzioni, struttura, gesti e flussi**, ma con:

- il nome **Riftbinder**;
- lo **stile estetico di Riftbound**: blu notte, filigrana d'oro, accenti teal hextech, i colori dei sei domini;
- le **immagini vere delle carte**.

Non copiare la grafica, il logo o il marchio di Neon: si replica il comportamento, non gli asset.

Come riferimento Riftbound c'è **Hex: Riftbound TCG Scanner**, lo stesso sviluppatore di Neon con la stessa app adattata a Riftbound. Dalle schermate dell'App Store si vede questo:

- Scheda carta con immagine grande, prezzo con freccia di variazione e sparkline, "Card Variants" in miniatura, finitura Foil.
- Elenco mazzi con banner dell'arte della Leggenda, nome, pallini dei domini, "40/40" e valore, più un pulsante + flottante.
- Pagina mazzo con statistiche, curva dei costi e "Deck issues".
- Filtri a chip: ordinamento Card/Name/Price, direzione, Show All/Collected/Not collected, Color (domini), Type, Rarity.
- Contapunti a schermo diviso, con la metà dell'avversario ruotata.

Funzioni di Neon dichiarate sull'App Store: scanner con fotocamera che riconosce la carta dall'artwork (dalla versione 3.0) e mostra subito il prezzo, scansione di un binder carta dopo carta, revisione prima di aggiungere. Poi completamento dei set, collezioni personalizzate, varianti Normal/Foil e carte in evidenza. Prezzi giornalieri Cardmarket e TCGplayer, con scelta tra prezzo di mercato e prezzo minimo, valute, valore di collezione, mazzo e set. Deck builder con validazione, filtri, import/export ed esempi. Pagine artista. Avvisi e grafici di prezzo, widget, wishlist, CSV, controllo di legalità, mazzo contro collezione, profili pubblici, immagine del mazzo e proxy A4.

**Quando l'utente dice "come in Neon", chiedigli di descrivere esattamente cosa fa Neon** (gesto, schermata, posizione dei pulsanti) prima di indovinare.

## Hosting e aggiornamento dati

- Repository pubblico **`riftbinder`** sul GitHub dell'utente, pubblicato con **GitHub Pages** tramite GitHub Actions (Settings → Pages → Source: GitHub Actions). Funziona.
- `.github/workflows/riftbinder.yml` gira a ogni push su `main`, ogni notte alle 21:41 UTC e a mano (workflow_dispatch). Fa tre cose:
  1. esegue `node update.mjs`: al push solo se `data/cards.json` non esiste, altrimenti sempre;
  2. fa il commit della cartella `data/`;
  3. pubblica tutto il repository su Pages.
- Un push fatto dal workflow non fa ripartire il workflow, quindi non ci sono cicli.
- **Ogni push su `main` pubblica il sito in 2-3 minuti.** Controlla sempre che l'esecuzione in Actions finisca con la spunta verde.

## File

Tutti in radice. Sono script classici, non moduli: condividono lo scope globale e si caricano in questo ordine da `index.html`.

| File | Contenuto |
|---|---|
| `index.html` | Guscio: splash, 4 viste (`#v-home`, `#v-cards`, `#v-decks`, `#v-more`), `#stack` per le pagine, tab bar, `#sheets`, `#toast`, `#print` |
| `app.css` | Tutto lo stile. Tema scuro unico. Token in `:root` (`--gold`, `--teal`, `--pan`…), safe area iOS |
| `core.js` | Utilità (`$`, `esc`, `norm`, `money`, `pl`), stato `S`, catalogo (`applyCatalog`, `trimCard`, `keyOf`), prezzi (`autoPrice`, `unitPrice`, `valOf`, `collectionValue`), immagini (`imgUrl`), `nav` (pagine impilate), `sheets` (fogli dal basso), `ask()`, `lineChart`, `shareOrDownload`, `overlays`, `bus` |
| `cards.js` | Filtri (`F`, `filterCards`, `openFilters`), tessera (`tileHTML`), griglia incrementale (`mountGrid`), vista Carte, pagina set (`openSet`), scheda carta (`openCard`), storico (`loadHist`), artisti |
| `home.js` | Vista Collezione: valore, grafico, set, carte migliori, in evidenza, movimenti 7 giorni, raccoglitori |
| `decks.js` | Mazzi: modello, `deckAdd`, `deckIssues` (regole), statistiche, elenco, pagina mazzo, scelta carte, import/export testo, immagine del mazzo, `printProxies` |
| `scan.js` | Scanner: fotocamera, OCR con Tesseract.js 5.1.1 da jsdelivr, `matchText`, sessione salvata, revisione |
| `more.js` | Altro: wishlist, raccoglitori, avvisi, sigillati, artisti, storico scansioni, contapunti, proxy, profilo pubblico (`#p=` compresso), backup JSON, CSV, impostazioni, dati |
| `main.js` | Avvio, istantanea giornaliera del valore, aggiornamento delle tessere sull'evento `col`, registrazione del service worker |
| `sw.js` | Cache `rb-vN`. Guscio stale-while-revalidate, `data/` network-first, immagini e librerie cache-first. **Aumenta `V` (rb-v1 → rb-v2…) a ogni rilascio.** |
| `update.mjs` | Aggiornamento notturno con Node 22 |
| `manifest.webmanifest`, `icon-*.png` | Installazione PWA |
| `riftbinder-workflow.txt` | Copia del workflow, era servita per crearlo a mano. Si può cancellare. |

## Dati

**Carte** (`data/cards.json`): `{updated, sets:[{id,name,date,count,tcg,cm[]}], cards:[...]}`. Ogni carta usa chiavi corte:

| Chiave | Significato |
|---|---|
| `k` | chiave, es. `OGN-030`, `OGN-030a` (alt), `UNL-229*` (firmata), `VEN-R01` |
| `rid` | `riftbound_id` |
| `n`, `bn` | nome, nome base |
| `s`, `no` | set, numero |
| `t`, `st` | tipo, supertipo |
| `r` | rarità |
| `d[]` | domini |
| `e`, `m`, `p` | costo energia, potenza, forza |
| `tx`, `fl` | testo, testo di colore |
| `a` | artista |
| `tg[]` | tag |
| `img`, `o` | immagine, orientamento |
| `v` | versione: base, alt, over, sig, show, token, rune |
| `tp` | id prodotto TCGplayer |

- `keyOf()` e `trimCard()` sono **identici** in `core.js` e `update.mjs`: se ne modifichi uno, modifica anche l'altro.
- La fonte è l'API **Riftcodex** (`https://api.riftcodex.com`, `/cards` e `/sets`, `size` massimo 100). Se manca `data/cards.json`, l'app la interroga direttamente: il CORS di Riftcodex non è verificato.
- Le immagini arrivano da `cmsassets.rgpub.io`, che accetta le trasformazioni Sanity (`&w=300&fm=webp&q=78`). Si caricano come `<img>` senza CORS.

**Prezzi** (`data/prices.json`): `{updated, usdEur, cmGame, cards:{k:{tm:[n,f], tl:[n,f], cm:[n,f], cl:[n,f], cmid, d1, d7}}, sealed:[{id,n,img,g,tm,tl}]}`.

- `tm` e `tl` sono il prezzo di mercato e il minimo TCGplayer in USD, da TCGCSV. TCGCSV non accetta richieste dal browser, per questo passa dal workflow.
- `cm` e `cl` sono il trend e il minimo Cardmarket in EUR.
- `d1` e `d7` sono le variazioni percentuali.
- Il cambio USD→EUR viene da frankfurter.app.

**Storico** (`data/h/<SET>.json`): `{dates:[...], s:{k:{cm,cmf,tm,tmf:[centesimi|null]}}}`, ultimi 180 giorni.

**Cardmarket: da verificare per primo.**

- `update.mjs` cerca il listino pubblico in `downloads.s3.cardmarket.com/productCatalog/productList/products_singles_<id>.json` e `priceGuide/price_guide_<id>.json`, provando gli id di gioco finché trova le espansioni Riftbound. Gli id delle espansioni vengono da `cardmarket_id` dei set Riftcodex.
- Abbina le carte per espansione + nome base; le versioni le abbina in ordine di `idProduct`.
- URL e campi (`trend`, `low`, `trend-holo`/`trend-foil`) **non sono mai stati verificati con dati reali**.
- Guarda il log dell'ultima esecuzione in Actions: la riga `Cardmarket: gioco X, N carte abbinate` oppure `Cardmarket non disponibile: ...`.
- Le preferenze dell'utente indicano **Cardmarket in EUR come riferimento**, quindi farlo funzionare è importante.

## Stato salvato sul dispositivo

- `localStorage['riftbinder.v1']` contiene `S = {col, decks, lists, alerts, sealed, vhist, scans, settings}`.
  - `col[k] = {n, f, c, l, p, pf, w, wq, note}`: copie normali e foil, condizione, lingua, prezzi manuali, wishlist e copie volute, note.
  - Mazzi: `{id, name, legend, champ, main:{}, side:{}, bf:[], runes:{}}`.
- Altre chiavi: `riftbinder.cards` (catalogo di riserva), `riftbinder.scan` (sessione dello scanner), `riftbinder.match` (contapunti).
- La versione precedente dell'app (un artifact su Claude) usava la stessa chiave e lo stesso formato `col`; i mazzi erano `{cards:{}}` e `fixDeck()` li converte. **Non rompere la compatibilità dei backup.**
- I dati dell'utente non escono mai dal dispositivo. Non aggiungere server o account.

## Regole Riftbound già implementate (`deckIssues`)

- 1 Leggenda: i suoi 2 domini sono l'identità del mazzo.
- 1 Campione scelto che condivide un tag con la Leggenda.
- Mazzo principale da almeno 40 carte, campione compreso.
- Massimo 3 copie per nome, contando mazzo principale, sideboard e campione.
- Tutte le carte dentro l'identità.
- Carte Firma: massimo 3, del campione della Leggenda.
- 3 campi di battaglia diversi.
- 12 rune dei domini.
- Sideboard fino a 8 carte.

Verifica queste regole sulle regole ufficiali aggiornate prima di cambiarle.

## Cose da fare, in ordine

1. **Doppio tocco sulla tessera = +1 copia normale** (come Neon), con un "+1" animato sulla carta e la vibrazione dove esiste. Il **tocco singolo apre la scheda**: aspetta circa 250 ms per distinguerlo dal doppio. Vale ovunque ci sia una griglia: Carte, Set, ricerca. Nella scelta carte del mazzo il doppio tocco aggiunge al mazzo. Su iOS evita lo zoom da doppio tocco con `touch-action: manipulation` sulle tessere.
2. **Chiedi all'utente le altre differenze rispetto a Neon** e annotale qui in una lista "Richieste Neon". Esempi da chiedere: pressione lunga, scorrimento sulle tessere, cosa c'è nella tab bar, cosa mostra la home.
3. **Controlla i dati veri** sul sito pubblicato:
   - immagini presenti;
   - prezzi presenti;
   - log di Cardmarket;
   - la riconoscibilità della Leggenda del campione: i tag reali di Riftcodex, es. una Leggenda con tag `["Vi"]`;
   - i nomi "Nome - Titolo";
   - i tipi `Signature` e `Token` effettivi.

   Fino a oggi l'app è stata provata solo con dati finti, in un browser con le dimensioni di un iPhone.
4. **Scanner come Neon 3.0** (riconoscimento dall'artwork invece che dal testo). Serve leggere i pixel delle immagini delle carte: verifica se `cmsassets.rgpub.io` manda gli header CORS. Se sì, si può fare una hash percettiva dell'area dell'illustrazione, calcolata nel workflow e salvata in `data/`, da confrontare col fotogramma. Se no, si tiene l'OCR attuale e si migliora la lettura del codice in basso a sinistra (es. `UNL • 121/219`).
5. L'utente non ha ancora importato la collezione dalla vecchia app. Si fa così:
   - nella vecchia app: Backup → "Copia testo";
   - nella nuova: Altro → Backup e CSV → "Incolla backup come testo".

## Come lavorare a ogni modifica

1. Modifica i file. Testi dell'interfaccia in italiano, frasi brevi. Usa sempre `esc()` per i dati che finiscono nell'HTML. Pulsanti da almeno 44 px. Prima il telefono.
2. Prova in locale: `python3 -m http.server`, poi Playwright con viewport 390×844, `is_mobile` e `has_touch`. Se non c'è rete, crea in `data/` un `cards.json` e un `prices.json` di prova. Controlla che non ci siano errori in console.
3. Aumenta la versione della cache in `sw.js`.
4. Fai un commit con un messaggio chiaro in italiano e il push su `main`.
5. Aspetta la spunta verde in Actions. Poi di' all'utente di chiudere e riaprire l'app sull'iPhone: due volte se non vede la novità, per via della cache.
