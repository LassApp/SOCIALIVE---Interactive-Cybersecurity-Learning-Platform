# SOCIALIVE — Handover: Scenario Cookie (area Reti)

**Ruoli:** Lead Animation/Front-end Engineer, Instructional Designer, Art Director.
**Contesto:** quarto scenario dell'area Reti, primo con il type `cookie-journey`. Processo seguito: analisi del repository clonato → mockup → approvazione ("Prosegui con la scrittura dei file") → implementazione → verifica.
**Tag suggerito:** `v1.x-scenario-cookie`

---

## 1. Stato del progetto
- Scenario **«Cookie: come i siti ricordano chi sei»** implementato nell'area Reti, raggiungibile da Sidebar → Scenari → Reti → Cookie. Due percorsi indipendenti (Prima parte / Terze parti) da 4 passaggi, riepilogo finale, approfondimento.
- Gli scenari «Viaggio dei dati» e «HTTP vs HTTPS» non sono stati modificati nel codice; restano funzionanti (vedi §8).
- Verifica reale in Chromium su una **copia di lavoro** del repository clonato (non è stato fatto alcun commit/push).

## 2. Obiettivi completati
- Selettore dei percorsi, barra dei passaggi (StepFlow condiviso) con le regole di sblocco degli altri scenari, Prosegui / Rivedi / Ricomincia, ingranaggio 0,5× / 1× / 2× (default 1×), ritorno alla scelta del percorso, indicatore «Passaggio N di 4».
- Scena 4D: attori HTML in 3D reale (`preserve-3d`), camera (zoom, rotazione, parallasse), post-it che si materializzano e viaggiano, tesseratto condiviso nelle richieste/risposte, passaggio del tempo (orologio + velo), memoria del browser, archivio lato server, servizio pubblicitario distinto.
- Prima parte: post-it con `session_id=ABC123`, `Lingua: Italiano`, scadenza; carrello (2 prodotti) mostrato come dato **sul server**; cookie persistente confrontato con uno di sessione; ritorno con invio del cookie; riepilogo con catena Browser → Cookie → Server → Riconoscimento e post-it ispezionabile.
- Terze parti: banner del consenso (scelta simulata), post-it pubblicitario distinto (forma, bordo, icona, intestazione, spazio e dominio diversi dal negozio), riutilizzo dell'identificativo su un altro sito, richiesta al portale **senza** cookie del servizio, rivelazione con i due siti collegati al servizio.
- Approfondimento («i»): differenze prima/terze parti e note obbligatorie (blocco/limitazione dei cookie di terze parti, meccanismo didattico tradizionale, consenso, cosa NON sono i cookie).
- Riepilogo finale breve (7 punti a rivelazione, nessun punteggio), disponibile dopo aver concluso **entrambi** i percorsi.
- Accessibilità: stato non solo colore, tastiera, annuncio vocale del cambio passaggio, descrizione testuale della scena (`aria-label` aggiornato), `prefers-reduced-motion`.

## 3. Architettura attuale
**Nuovi file**
| File | Ruolo |
|---|---|
| `data/scenarios/cookie/scenario.json` | metadati, `type: "cookie-journey"` |
| `data/scenarios/cookie/cookie.json` | tutti i contenuti: etichette, attori, post-it, schermate del browser, copioni (frame), stati, riepilogo, approfondimento |
| `js/utils/cookieModel.js` | logica pura: normalizzazione, validazione, stato della scena, interpolazione |
| `js/utils/cookieScene.js` | disegno della scena 3D da uno stato |
| `js/scenarios/renderers/cookieRenderer.js` | renderer: navigazione, passaggi, pannelli |
| `css/scenarios/cookie.css` | stile dello scenario |
| `tests/cookie.spec.js` | suite di test (67 controlli) |

**Modificati (minimi):** `index.html` (+1 `<link>`, +1 import, +1 `registerRenderer`), `data/modules.json` (+1 voce in Reti), `tests/run-all.js`, `tests/package.json` (+`test:cookie`), e le asserzioni di test che assumevano l'elenco esatto degli scenari di Reti (`sidebar.spec.js`, `packet.spec.js`, `http.spec.js`, `scenario.spec.js`, `phishing.spec.js`) — cambio di comportamento voluto (Cookie compare dopo HTTP vs HTTPS), non regressione.

**Non toccati:** `StepFlow.js`, `animationTimeline.js`, `tesseract*.js`, `router.js`, `scenarioEngine.js`, i renderer degli altri scenari.

## 4. Decisioni progettuali
- **Un renderer nuovo e isolato** (`cookie-journey`): i due renderer di Reti esistenti sono monoliti (circa 700 e 1170 righe) e non hanno un oggetto «browser» né «siti»: non si riusano a pezzi, si riusano i componenti condivisi.
- **Riuso diretto:** `createStepFlow`, `createMotion`, `easeStandard`, `createTesseractView`/`idlePose`, `svgNode`, `createElement`, Button, Badge, `disk-compare.css`.
- **Attori HTML in 3D invece di SVG piatto:** testi leggibili e profondità reale; la camera è una sola trasformazione.
- **Stato funzione del passaggio:** `stateAt` applica per intero i passaggi precedenti; aprire N mostra la fine di N-1 e poi riproduce N (verificato per tutti i passaggi di entrambi i percorsi).
- **Contenuti in JSON, validati:** `validateCookie` rifiuta password nei post-it e nelle intestazioni cookie, attori/schermate/linee inesistenti, `mid` fuori intervallo, numero di passaggi errato. Se non valido lo scenario mostra il fallback condiviso e logga gli errori.
- **Metafora vs realtà:** il post-it originale resta nella memoria; al sito viaggia una **copia** del contenuto (nota nel passaggio 3).
- **Il carrello non è nel cookie:** archivio lato server collegato all'identificativo.
- **Post-it a colori fissi** in Light e Dark (come il visualizzatore multimediale); il contrasto del testo è verificato numericamente nei test.
- **Progresso tra i percorsi:** il riepilogo si sblocca dopo aver concluso entrambi i percorsi; il progresso resta finché si è nello scenario, anche tornando alla scelta (altrimenti il riepilogo sarebbe irraggiungibile).
- **Nessun `innerHTML`:** tutto da `textContent`/nodi.

## 5. Attività rimanenti
- Revisione didattica del testo finale dei passaggi (copioni scritti in forma sintetica).
- Valutare un'icona dedicata e una voce nel catalogo grafico dell'area Reti se in futuro verrà introdotta.

## 6. Prossima fase
Da concordare: nuovo scenario nell'area Reti, oppure il consolidamento indicato in §10. Ripartire da `tests/cookie.spec.js` e da `data/scenarios/cookie/cookie.json` come riferimento per un nuovo scenario basato su attori 3D.

## 7. Prompt di continuità
```
Sto proseguendo SOCIALIVE (vanilla JS, GitHub Pages). L'area Reti ha tre scenari: Viaggio dei dati,
HTTP vs HTTPS e Cookie (type "cookie-journey", dati in data/scenarios/cookie/cookie.json, logica pura
in js/utils/cookieModel.js, scena in js/utils/cookieScene.js, renderer in
js/scenarios/renderers/cookieRenderer.js). Riusa StepFlow, createMotion, tesseratto. Processo:
analisi sul codice reale clonato → mockup → STOP all'approvazione → implementazione → verifica reale
→ handover a 10 sezioni. Non fidarti degli handover: verifica il codice. Test: tests/*.spec.js con
SL_TEST_EMAIL/SL_TEST_PASSWORD; mai modificare data/users.json del repo.
```

## 8. Test da eseguire
**Eseguiti (Chromium reale, copia di lavoro con un utente di prova):**
- `cookie.spec.js` 67/67: dati e modello (validazione, nessuna password, carrello lato server, prima/terze parti distinte, stato funzione del passaggio), regole della barra (sblocco, interruzione pulita, Rivedi, Ricomincia, ritorno alla scelta), catena, ispezione, riepilogo, approfondimento, velocità, reduced-motion, tastiera, Light/Dark, 375/768/900/1024px senza overflow, nessuna richiesta di rete esterna, console senza errori, regressione di Viaggio dei dati e HTTP vs HTTPS.
- Regressione (stessi conteggi della baseline misurata prima delle modifiche): login 19/19, sidebar 39/39, packet 62/62, http 56/56, stepFlow 14/14, disk 59/59, io 42/42, home 86/86, phishing 35/35, token 38/38, llm 56/56, scenario 81/82.
- **Fallimento preesistente, non causato da questo intervento:** `scenario.spec.js` «screenshot Evil Twin Wi-Fi — portale captive, mobile 375px» (overflow orizzontale a 375px), presente identico sul repository non modificato. Non corretto (fuori ambito).
- Verifica visiva con screenshot: Light, Dark, 375px, 768–1024px.

**Da eseguire / non verificati:**
- [ ] Prova su una LIM reale con proiezione a piena risoluzione.
- [ ] Lettura con uno screen reader reale (verificati solo `aria-live`, `aria-label`, ruoli).
- [ ] Browser diversi da Chromium (Firefox/Safari: `preserve-3d` e prospettiva da provare).
- [ ] Esecuzione dell'intera `npm test` in CI.

## 9. Criticità
- **Scala della scena su schermi stretti:** a 375px la scena si rimpicciolisce (viewBox fisso 1120×630) e i testi interni diventano piccoli; la spiegazione sotto resta leggibile. Pensato per LIM/desktop.
- Il test del repository richiede credenziali (`SL_TEST_EMAIL`/`SL_TEST_PASSWORD`) che non erano disponibili: i test sono stati eseguiti con un utente di prova **solo nella copia di lavoro**; `data/users.json` del repository non è stato modificato.
- Il Playwright installato in `tests/node_modules` del clone non corrispondeva al Chromium dell'ambiente: usata una copia con `playwright@1.63.0` senza salvare nulla nel repository.
- Cinque file di test aggiornati perché assumevano l'elenco esatto degli scenari di Reti.
- Fallimento preesistente di `scenario.spec.js` (Evil Twin Wi-Fi a 375px), segnalato sopra.

## 10. Debito tecnico
**Compromessi temporanei**
- 🟢 Il copione è in JSON ma le coordinate sono numeri assoluti nello spazio 1120×630: un editor visuale o una griglia semplificherebbe le modifiche.
**Refactoring consigliati**
- 🟡 Estrarre in una utility condivisa il pattern «renderer a percorsi con StepFlow» (si ripete in HTTP vs HTTPS e Cookie) quando ci sarà un terzo consumer reale — non prima (YAGNI).
- 🟢 `.sl-cookie__picks/__pick` somiglia alla scelta del percorso di HTTP vs HTTPS: unificare solo se un terzo scenario la riusa.
**Ottimizzazioni future**
- 🟢 Un raggruppamento dei livelli 3D per ridurre i repaint su dispositivi lenti (oggi ~23 attori, fluido nei test).
**Rischi architetturali**
- 🟡 `preserve-3d` + `overflow` sui contenitori può comportarsi diversamente in Safari: da provare prima di usarlo in aula con quel browser.
**Priorità:** 🟡 prova su browser diversi e su LIM; 🟢 il resto.
**Obiettivo:** nessun debito bloccante introdotto; lo scenario è isolato e rimovibile (4 file nuovi + 3 righe di integrazione).
