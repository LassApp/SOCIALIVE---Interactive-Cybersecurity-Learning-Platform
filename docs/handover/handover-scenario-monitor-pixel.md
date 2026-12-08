# SOCIALIVE — Handover: Scenario «Il monitor: pixel e proporzioni» (display-pixels)

**Contesto:** quarto scenario dell'area **Computer Essentials** (dopo HDD vs SSD e Dispositivi di input e output) e secondo `type` con percorsi paralleli. Nuovo `type`: `display-pixels`. Mockup approvato in due giri prima dell'implementazione.
**Tag suggerito:** `v1.x-scenario-monitor-pixel` (da allineare all'ultimo tag reale del repository).
**Stato del repository:** modifiche applicate al clone locale, **nessun commit e nessun push** (l'utente le applica da sé).

---

## 1. Stato del progetto

- Scenario **implementato e verificato** in un browser reale attraverso l'`index.html` vero: registrato in Computer Essentials, tre percorsi navigabili, finestre informative, confronti facoltativi, rotazione dello smartphone, RGB con pulsanti sincronizzati, camera fissa nei pollici, stato per percorso, tema scuro, 375/768/1024px.
- **Nuova suite `tests/display.spec.js`: 51/51** (11 controlli di modello senza browser + 40 end-to-end).
- **Regressione sull'intera suite esistente** (eseguita file per file sul clone modificato): login 19/19, home 90/90, disk 59/59, cookie 67/67, llm 56/56, network 44/44, packet 62/62, scenario 82/82, sidebar 39/39, stepFlow 14/14, token 38/38, phishing 35/35, http 56/56, **io 41/42**.
- ⚠️ `io.spec.js`: il controllo «stesso copione dati: numeri e bit coincidono nelle due varianti» **fallisce anche sul codice originale** (verificato su un export pulito di `HEAD`, stesso esito 41/42): **preesistente, non introdotto da questo intervento, non indagato** (fuori scope: il vincolo vietava di toccare quello scenario).
- Gli scenari esistenti **non sono stati modificati**: nessun file di `js/components/`, nessun renderer/CSS/dato di altri scenari, nessun token o tema.

## 2. Obiettivi completati

**Percorso 1 — Proporzioni (6 passaggi)**
- Formati 1:1 (90×90), 4:3, 16:9, 18:9, 21:9 alla stessa altezza di riferimento (90); segmenti identici, vista frontale ortogonale con ingresso camera 3D e spessore del monitor.
- Monitor **sempre accesi** con la spiaggia, che si adatta in modo sincrono alla trasformazione (mai deformata).
- Step 3 e 5: confronti **facoltativi** con due pulsanti (sotto Prosegui/Rivedi/Ricomincia), disabilitati fino a fine transizione; il pulsante scelto si disabilita, l'altro resta attivo e **interrompe** il confronto corrente; ritaglio con parti fuori inquadratura evidenziate e nominate, bande nere progressive nel caso opposto; **Prosegui continua dallo step successivo**.
- Step 4: «Ruota smartphone» sotto i comandi; ruotano dispositivo, scritta e immagine; in verticale l'immagine resta intera al centro con bande nere sopra e sotto; Prosegui disabilitato durante la rotazione.
- Conclusione: i cinque formati affiancati, tutti selezionabili.

**Percorso 2 — Pixel e immagine (7 passaggi)**
- Monitor **spento** fino al clic su «Accendi»; poi la spiaggia compare con punti che si accendono.
- Zoom su griglia, dentro il pixel (R, G, B con lettere), RGB con sequenza guidata, **pulsanti dei colori cliccabili e sincronizzati con i selettori** (regolazione manuale mantenuta), ricostruzione.
- Risoluzioni SD→8K con griglie campionate e tabella dei pixel reali (calcolati); pixelation 720p vs 4K fino a ×30 con pixel visibili anche nella 4K. Nessun nodo DOM per pixel.
- Testo dello Step 4 con **16.777.216** colori (calcolato, non scritto a mano).

**Percorso 3 — I pollici (6 passaggi)**
- Diagonale tracciata nell'area luminosa, 19″ = 48,26 cm con le 19 unità, crescita 19→24→27→32→100″ con **camera completamente fissa** e persona di 170 cm ferma (verificato da test: un solo `viewBox`, persona con posizione/altezza costanti), monitor→tablet 11″→smartphone 6,1″, conclusione con due schermi da 24″ (16:9 e 4:3) e aree diverse.

**Trasversali**
- **Finestre informative** su tutti i monitor/dispositivi, stesso modulo e stesso stile di «La rete di casa» (`homeNetworkDialog.js`, riusato senza modifiche); si aprono solo a fine animazione; nel percorso Pixel non prima dell'accensione; contenuti pertinenti al percorso (aspect ratio / risoluzione, pixel totali e PPI / diagonale e conversione).
- **Testi didattici** riscritti: nessuna descrizione della simulazione (un test controlla l'assenza di parole come «segmenti», «animazione», «mockup», «letterbox»).
- **Tema scuro:** scocca chiara (#a3abbd su #101216 = 8,14:1; strato posteriore 4,35:1), limitata a questo scenario via variabili locali; tema chiaro invariato (scocca #2a2f3a, 12,62:1).
- **Stato per percorso** (una StepFlow per percorso): cambio percorso non azzera; «Ricomincia» azzera solo il corrente; al ritorno si riproduce il passaggio corrente senza ri-bloccare.
- **Zero richieste di rete esterne** verificato da test; degrado pulito se `display.json` è irraggiungibile; smontaggio in piena animazione senza errori.

## 3. Architettura attuale

| File | Stato | Ruolo |
|---|---|---|
| `data/scenarios/monitor-pixel/scenario.json` | **NUOVO** | `type: "display-pixels"`, `dataRefs.config` |
| `data/scenarios/monitor-pixel/display.json` | **NUOVO** | formati, risoluzioni, colori, taglie, spiaggia (varianti/elementi), tre percorsi con testi, info delle finestre, etichette |
| `assets/scenarios/monitor-pixel/beach.svg` | **NUOVO** | spiaggia master 21:9 originale (210×90), unica per i tre percorsi |
| `js/utils/displayModel.js` | **NUOVO** | calcoli puri (rapporti, pixel, PPI, pollici/cm, ritagli, template, validazione) |
| `js/utils/displayScene.js` | **NUOVO** | costruttori SVG (monitor, segmenti, confronti, smartphone, scena in pollici, camera 3D) |
| `js/utils/displayPixels.js` | **NUOVO** | scene a canvas del percorso Pixel |
| `js/utils/displaySteps.js` | **NUOVO** | registro `kind → coreografia` (parametri dal JSON) |
| `js/utils/displayKit.js` | **NUOVO** | `E()`, easing, kit di animazione interrompibile (`ABORT`) |
| `js/utils/displayBeach.js` | **NUOVO** | carica la spiaggia, inietta il `<symbol>`, rasterizza i ritagli |
| `js/scenarios/renderers/displayRenderer.js` | **NUOVO** | orchestratore (flussi, selettori, finestre, busy) |
| `css/scenarios/display-pixels.css` | **NUOVO** | solo ciò che è specifico dello scenario |
| `tests/display.spec.js` | **NUOVO** | 51 controlli (modello + E2E) |
| `docs/handover/handover-scenario-monitor-pixel.md` | **NUOVO** | questo documento |
| `index.html` | **MODIFICATO** | +1 `<link>`, +1 import, +1 `registerRenderer("display-pixels", …)` |
| `data/modules.json` | **MODIFICATO** | +1 scenario in `computer-essentials` (`monitor-pixel`) |
| `tests/run-all.js`, `tests/package.json` | **MODIFICATO** | +suite `display`, +script `test:display` |
| `tests/disk.spec.js`, `tests/io.spec.js` | **MODIFICATO** | 1 riga ciascuno: l'elenco scenari dell'area confronta ora i primi due (`.slice(0, 2)`, stesso schema già usato da `http.spec.js`) |
| `tests/phishing.spec.js`, `tests/scenario.spec.js` | **MODIFICATO** | l'elenco completo della Sidebar include il nuovo scenario (2 righe ciascuno) |

Riusati **senza modifiche**: `StepFlow.js`, `animationTimeline.js`, `homeNetworkDialog.js` (+ `home-network.css`), `Button.js`, `Badge.js`, `dom.js`, `localJsonRepository.js`, `disk-compare.css` (classi `sl-disk-compare__*`), token e temi.

## 4. Decisioni progettuali

| Decisione | Motivazione |
|---|---|
| Un solo renderer `display-pixels`, tre percorsi da JSON | Come da specifica: nuovi contenuti = dati; coreografie riusabili tramite `kind` |
| Registro `STEP_KINDS` (parametri nel JSON, coreografia nel codice) | Le animazioni sono troppo eterogenee per un DSL dichiarativo senza anticipare astrazioni (YAGNI); un nuovo passaggio con coreografia esistente richiede solo dati |
| Una `StepFlow` per percorso | Dà gratis lo stato separato per percorso con lo stesso componente degli altri scenari |
| Ingranaggio velocità unico (prima istanza) | Un solo controllo visibile; vale per tutti i percorsi |
| Altezza comune 90, 1:1 = 90×90 | Decisione confermata; larghezza = a × (90/b) calcolata |
| Vista frontale per le misure, camera 3D solo per entrare/uscire | Segmenti identici realmente identici in pixel |
| Etichetta smartphone: convenzione larghezza:altezza (orizzontale 18:9, verticale 9:18) | Confermata dall'utente; coerente con «stesso rapporto, orientamenti opposti» |
| Confronto conclusivo a tre dello Step 5 rimosso | Confermato: non partiva più in automatico ed è già coperto dalla Conclusione |
| Spiaggia = master 21:9 + ritagli (`viewBox`) | Una sola immagine per i tre percorsi; 16:9 e 4:3 derivano per ritaglio, mai deformati |
| `busy` come unico gate delle finestre | Nessuna finestra durante un'animazione; nel percorso Pixel l'accensione completa il passaggio |
| Pulsanti di confronto/rotazione avviano una **nuova run** | Interrompe pulita la precedente, niente sovrapposizioni |
| Variabili `--dp-*` locali per la scocca | Il fix del tema scuro non tocca i file dei temi condivisi |
| Test del modello nello stesso spec via `import()` dinamico | Nessun nuovo runner; i numeri sono verificabili senza browser |
| Aggiornate 4 asserzioni dei test esistenti sull'elenco scenari | Sono asserzioni di **registrazione** (cambiano per qualunque nuovo scenario nell'area), non sul comportamento degli scenari esistenti |

## 5. Attività rimanenti

1. Applicare i file al repository, committare e pubblicare (l'utente).
2. (Facoltativo) verificare a mano su LIM/proiettore reale prestazioni e leggibilità.
3. Gap generali già noti del progetto (icon sprite, `env.js` Supabase, CI), invariati.

## 6. Prossima fase

Nessuna fase pendente su questo scenario. Punto di ripartenza: se emergono correzioni dall'uso in aula, intervenire su `display.json` (testi, taglie, risoluzioni) prima che sul codice. Prima di un eventuale scenario analogo valutare l'estrazione condivisa indicata in §10.

## 7. Prompt di continuità

```
Sto proseguendo lo sviluppo di SOCIALIVE ("SocialAlive - Interactive Cybersecurity Learning Platform").
Ultimo intervento completato: scenario "Il monitor: pixel e proporzioni" (type "display-pixels", area
Computer Essentials, id "monitor-pixel"), con tre percorsi indipendenti (Proporzioni dello schermo, Pixel e
immagine, I pollici), stessa spiaggia in tutti, finestre informative sui monitor (stesso modulo di "La rete di
casa"), confronti facoltativi, stato conservato per percorso. Il documento di handover completo è allegato:
fonte di verità primaria. Clona SEMPRE il repository e verifica il codice reale, non fidarti dei riassunti.

FILE NUOVI: data/scenarios/monitor-pixel/{scenario,display}.json, assets/scenarios/monitor-pixel/beach.svg,
js/utils/display{Model,Scene,Pixels,Steps,Kit,Beach}.js, js/scenarios/renderers/displayRenderer.js,
css/scenarios/display-pixels.css, tests/display.spec.js. MODIFICATI: index.html (+link, +import,
+registerRenderer), data/modules.json (+scenario), tests/run-all.js, tests/package.json, e 4 asserzioni di
registrazione in tests/{disk,io,phishing,scenario}.spec.js.

VERIFICA: display.spec.js 51/51; regressione sugli altri 14 file di test tutta verde tranne io.spec.js 41/42
(il controllo "stesso copione dati" fallisce già sul codice originale, preesistente, non indagato).

REGOLE INVARIATE: ruolo Lead Architect/Front-end/UX/Accessibilità; motiva prima di implementare; mai
duplicare componenti; create(props)→{element,update,destroy}; eventi "sl:nome"; documentazione in italiano;
dichiara NUOVO/MODIFICATO verificato sul repo; mockup prima del codice, approvazione esplicita; test reali
(mai mock) anche attraverso index.html; handover a 10 sezioni + zip a fine fase. Nei test: lavora su una copia
con un utente di prova (SL_TEST_EMAIL/SL_TEST_PASSWORD) senza toccare data/users.json; Playwright globale 1.56.

Indica la prossima priorità.
```

## 8. Test da eseguire

**Eseguiti realmente** (Chromium, server locale, `index.html` reale; animazioni con `prefers-reduced-motion` ×0,1 salvo dove indicato):

- *Funzionali:* registrazione e apertura via Sidebar; tre percorsi e barra passaggi; gate delle finestre; confronti (stati dei pulsanti, interruzione, **Prosegui dallo step successivo**); rotazione (bande, 9:18, Prosegui disabilitato); accensione; 8 colori ↔ selettori; regolazione manuale; tabella pixel; camera fissa; stato per percorso; Ricomincia solo sul corrente.
- *UI:* tema scuro (contrasto ≥ 3:1 calcolato), nessun overflow orizzontale su tutti i passaggi a 375, 768 e 1024px, finestra leggibile a 375px, screenshot ispezionati.
- *Tecnici:* nessun errore JS, zero richieste esterne, degrado con JSON mancante, smontaggio in animazione, `node --check` su tutti i file.
- *Regressione:* vedi §1.

**Non eseguiti** (da dichiarare apertamente):
- Animazioni a velocità reale 1× nell'app finale (il mockup è stato eseguito a 2×; l'app con ×0,1).
- Percorso completo **solo da tastiera** (Tab/Invio sui dispositivi) e lettura con screen reader: i gestori Invio/Spazio esistono ma i test usano il clic.
- Altri browser oltre Chromium (nota: `:has()` serve solo ad allungare la scena con la finestra aperta; senza, la scheda scorre).
- Prestazioni su LIM reale.

## 9. Criticità

- **`io.spec.js` preesistente 41/42** (vedi §1).
- Le 4 asserzioni di registrazione modificate in test altrui: motivate, ma andranno riviste ad ogni nuovo scenario in Computer Essentials (le liste sono ancora "esatte" in `phishing.spec.js` e `scenario.spec.js`).
- Il modulo di dialogo si chiama ancora `homeNetworkDialog.js` pur essendo ora usato da due scenari.
- Sotto 768px la Sidebar è nascosta: i test mobile aprono lo scenario via hash.

## 10. Debito tecnico

### Compromessi temporanei
- 🟢 Coreografie in codice (`STEP_KINDS`), non in JSON: scelta consapevole (§4).
- 🟢 Spessore 3D del monitor reso con strati; adeguato alla didattica, non un vero modello 3D.

### Refactoring consigliati
- 🟡 Rinominare/estrarre `homeNetworkDialog.js` in un componente generico (`componentDialog.js`) al prossimo intervento che lo tocchi, aggiornando i due consumer: non fatto ora per non modificare uno scenario esistente.
- 🟡 Rendere non-esatti gli elenchi di scenari nei test (`phishing`/`scenario`) per non doverli aggiornare ad ogni scenario.
- 🟢 `displayScene.js`/`displayPixels.js` usano `innerHTML` con stringhe numeriche e testi dei dati **sempre passati da `esc()`**; se i dati arrivassero da fonti non controllate, preferire la costruzione a nodi.

### Ottimizzazioni future
- 🟢 Ricampionare le rasterizzazioni 4K solo quando servono (oggi lazy e in cache).
- 🟢 Test di percorso solo tastiera e velocità 1×.

### Rischi architetturali
- 🟢 Nessun rischio nuovo: modifiche additive; i file condivisi toccati sono solo registrazione (`index.html`, `modules.json`).
- 🟡 Tre istanze di `StepFlow` creano tre popover impostazioni (se ne mostra uno): se si volesse un secondo selettore di velocità, va sincronizzato.

### Priorità
- 🟡 Media: refactoring del dialogo condiviso; elenchi di test meno rigidi.
- 🟢 Bassa: il resto.

### Obiettivo
Scenario chiuso end-to-end con regressione dimostrata; il debito residuo è dichiarato e non bloccante.
