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
  3. pubblica tutto il repository su Pages, in un job `deploy` separato (nello stesso job GitHub a volte non trovava il pacchetto).
- Un push fatto dal workflow non fa ripartire il workflow, quindi non ci sono cicli.
- **Ogni push su `main` pubblica il sito in 2-3 minuti.** Controlla sempre che l'esecuzione in Actions finisca con la spunta verde.

## File

Tutti in radice. Sono script classici, non moduli: condividono lo scope globale e si caricano in questo ordine da `index.html`.

| File | Contenuto |
|---|---|
| `index.html` | Guscio: splash, 4 viste (`#v-home`, `#v-cards`, `#v-decks`, `#v-more`), `#stack` per le pagine, tab bar, `#sheets`, `#toast`, `#print` |
| `app.css` | Tutto lo stile. Tema scuro unico. Token in `:root` (`--gold`, `--teal`, `--pan`…), safe area iOS |
| `catalog.js` | Costruzione del catalogo (`RBCAT`): galleria Riot + Riftcodex, chiavi, nomi, varianti. Condiviso con `update.mjs` |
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

## Dati

**Carte** (`data/cards.json`): `{updated, sets:[{id,name,date,count,tcg,cm[]}], cards:[...]}`. Ogni carta usa chiavi corte:

| Chiave | Significato |
|---|---|
| `k` | chiave, es. `OGN-030`, `OGN-030a` (alt), `UNL-229*` (firmata), `VEN-R01`, `RAD-SP4`, `UNL-T04`; promo con numero di un altro set: `OPP-001-OGN`, Metal `OPP-017-OGSm` |
| `rid` | `riftbound_id` (le firmate `-star-` diventano `*`) |
| `n`, `bn` | nome "Campione, Titolo" (come galleria Riot, TCGplayer, Cardmarket), nome base senza note tra parentesi |
| `s`, `no` | set, numero |
| `t`, `st` | tipo, supertipo (Champion, Signature, Token, Basic) |
| `r` | rarità |
| `d[]` | domini |
| `e`, `m`, `p` | costo energia, potenza, forza |
| `tx`, `fl` | testo (con a capo; `[4]` energia, `⚔` potenza, `⟳` esaurisci), testo di colore |
| `a` | artista |
| `tg[]` | tag |
| `img`, `o` | immagine, orientamento |
| `v` | versione: base, alt, over, sig, show (anche le SP), metal, token, rune |
| `tp` | id prodotto TCGplayer |

- Il codice che costruisce il catalogo è **uno solo**: `catalog.js` (`RBCAT`), caricato dall'app e importato da `update.mjs`.
- **Fonte principale: galleria ufficiale Riot** `content.publishing.riotgames.com/.../list/riftbound_gallery_cards?locale=en_US&from=0&limit=2000` (CORS aperto). Va chiesta **in blocco unico**: a pagine da 200 ripete e salta carte. Ha `cardType.superType` (Champion/Signature/Token), `subtitle`, tag. Le Leggende hanno come nome il titolo: il campione si prende dai tag.
- **Riftcodex** (`api.riftcodex.com`) serve per i set promo (OPP, PR, JDG), il testo di colore e gli id TCGplayer. **Non è aggiornato dal 21/07/2026**: niente Radiance, e su Vendetta ha 131 carte doppie (anteprima + definitiva: si tiene la più recente). Da GitHub Actions risponde 403.
- TCGplayer (TCGCSV) collega anche le carte per numero stampato (`RAD|061a/167`).
- Cardmarket: le espansioni principali si riconoscono dai prodotti sigillati (`products_nonsingles_22.json`, es. "Radiance Booster Box"); gioco Riftbound = 22. Le versioni dello stesso nome si accoppiano in ordine di `idProduct`.
- Se una fonte non risponde, `update.mjs` riusa il `data/cards.json` precedente.
- Le immagini arrivano da `cmsassets.rgpub.io`, che accetta le trasformazioni Sanity (`&w=300&fm=webp&q=78`). Si caricano come `<img>` senza CORS.

**Prezzi** (`data/prices.json`): `{updated, usdEur, cmGame, cards:{k:{tm:[n,f], tl:[n,f], cm:[n,f], cl:[n,f], cmid, d1, d7}}, sealed:[{id,n,img,g,tm,tl}]}`.

- `tm` e `tl` sono il prezzo di mercato e il minimo TCGplayer in USD, da TCGCSV. TCGCSV non accetta richieste dal browser, per questo passa dal workflow.
- `cm` e `cl` sono il trend e il minimo Cardmarket in EUR.
- `d1` e `d7` sono le variazioni percentuali.
- Il cambio USD→EUR viene da frankfurter.app.

**Storico** (`data/h/<SET>.json`): `{dates:[...], s:{k:{cm,cmf,tm,tmf:[centesimi|null]}}}`, ultimi 180 giorni.

**Verifica del 07/12/2026** (eseguito `update.mjs` in locale): 1.557 carte in 9 set; prezzi TCGplayer per 1.528 carte, Cardmarket per 1.446; 27 carte senza prezzo (25 promo Metal). Confronto Cardmarket/TCGplayer sulle 422 carte sopra 2 €: 349 entro un fattore 2, 407 entro un fattore 3.

## Stato salvato sul dispositivo

- `localStorage['riftbinder.v1']` contiene `S = {col, decks, lists, alerts, sealed, vhist, scans, settings}`.
  - `col[k] = {n, f, c, l, p, pf, w, wq, note, sn, sf}`: copie normali e foil, condizione, lingua, prezzi manuali, wishlist e copie volute, note; `sn`/`sf` = copie normali/foil da vendere scelte a mano (assenti = automatico).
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

## Versione stabile

- **Commit `57f234a` (07/12/2026)** è la versione stabile che piace all'utente. Se chiede di "tornare alla versione stabile": `git revert --no-edit 57f234a..HEAD` (tiene la storia), poi push su `main`. Non toccare `data/` se il workflow l'ha aggiornata dopo.

## Fatto

- **Doppio tocco sulla tessera = +1 copia normale** (in `mountGrid`, `cards.js`): "+1" animato e vibrazione; il tocco singolo apre la scheda dopo 250 ms. Vale in tutte le griglie; nella scelta carte del mazzo aggiunge al mazzo. Disattivato nel profilo pubblico (`noDbl`). `touch-action: manipulation` sulle tessere.
- L'utente non ha una collezione da importare dalla vecchia app.
- **Scheda carta**: copie Normale e Foil con − e + in cima, sopra l'immagine.
- **Collezionatore e Da vendere** (raccoglitori automatici, `sellMap()` in `core.js`, pagine in `more.js`): per ogni nome (tutte le versioni e i set, normali + foil insieme) si tengono 4 copie, 2 per Leggende e Battlefield, 10 per i token, 12 per le rune (modificabili in Impostazioni, `settings.keep`). Le copie in più vanno "Da vendere": prima le foil, poi le più costose. Nella scheda carta la riga "Da vendere" permette di correggerle a mano; "Automatico" torna al calcolo. "Da vendere" si esporta in CSV.

- **Tutte le carte** (`openAllCards()` in `cards.js`, voce in cima ai set della Collezione): tutte le 1.557 carte e versioni di tutti i set, divise **per colore** (6 domini + Incolore; le bicolori stanno in entrambi) o **per numero di collezione** (tutte le 001 insieme…, poi Rune R, Speciali SP, Token T). Scelta salvata in `settings.allBy`. Aggiungere una carta da qui riempie anche il suo set. `mountGrid` accetta `group` e `head` per le griglie a gruppi.

## Cose da fare, in ordine

1. **Chiedi all'utente le altre differenze rispetto a Neon** e annotale qui in una lista "Richieste Neon". Esempi da chiedere: pressione lunga, scorrimento sulle tessere, cosa c'è nella tab bar, cosa mostra la home.
2. **Controlla i dati veri** sul sito pubblicato:
   - immagini presenti;
   - prezzi presenti;
   - log di Cardmarket e di "Galleria Riot" in Actions (da GitHub la galleria potrebbe essere bloccata come Riftcodex).

   Catalogo, nomi, tipi, tag e prezzi sono già stati verificati il 07/12/2026 (vedi Dati).

   Fino a oggi l'app è stata provata solo con dati finti, in un browser con le dimensioni di un iPhone.
3. **Scanner come Neon 3.0** (riconoscimento dall'artwork invece che dal testo). Serve leggere i pixel delle immagini delle carte: verifica se `cmsassets.rgpub.io` manda gli header CORS. Se sì, si può fare una hash percettiva dell'area dell'illustrazione, calcolata nel workflow e salvata in `data/`, da confrontare col fotogramma. Se no, si tiene l'OCR attuale e si migliora la lettura del codice in basso a sinistra (es. `UNL • 121/219`).

## Come lavorare a ogni modifica

1. Modifica i file. Testi dell'interfaccia in italiano, frasi brevi. Usa sempre `esc()` per i dati che finiscono nell'HTML. Pulsanti da almeno 44 px. Prima il telefono.
2. Prova in locale: `python3 -m http.server`, poi Playwright con viewport 390×844, `is_mobile` e `has_touch`. Se non c'è rete, crea in `data/` un `cards.json` e un `prices.json` di prova. Controlla che non ci siano errori in console.
3. Aumenta la versione della cache in `sw.js`.
4. Fai un commit con un messaggio chiaro in italiano e il push su `main`.
5. Aspetta la spunta verde in Actions. Poi di' all'utente di chiudere e riaprire l'app sull'iPhone: due volte se non vede la novità, per via della cache.
