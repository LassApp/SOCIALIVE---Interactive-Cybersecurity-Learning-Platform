# SOCIALIVE — Handover: scenario «HTTP vs HTTPS» (area Reti) + componente StepFlow

**Contesto:** nuovo scenario nell'area Reti (type `http-compare`) e nuovo componente condiviso `StepFlow`
(barra passaggi con sblocco, Prosegui/Rivedi/Ricomincia, ingranaggio velocità), estratto da HDD vs SSD e
Dispositivi di input e output. **Tag suggerito:** `v1.x-scenario-http-vs-https` (numero secondo la tua serie).
**Base verificata:** repository clonato al commit `9971f1e` ("scanario i/o").

---

## 1. Stato del progetto

- Scenario **HTTP vs HTTPS**: implementato, registrato nell'area Reti (dopo «Viaggio dei dati») e verificato nel browser.
- Componente **StepFlow**: creato e testato in isolamento; **nessuno scenario esistente è stato migrato** (HDD vs SSD e I/O usano ancora il proprio codice).
- «Viaggio dei dati» **non è stato modificato** (nessun file suo toccato: renderer, CSS, `network.json`, `tesseract*.js`, `packetRoute.js`, `animationTimeline.js` invariati).
- Suite di test: `http.spec.js` 56/56, `stepFlow.spec.js` 14/14. Regressione sulle altre suite: vedi §8.

## 2. Obiettivi completati

- Percorsi **HTTP** e **HTTPS** a 4 passaggi, stessa rete/acquisto/personaggio («Prof. Erasmo»); cambia solo la protezione.
- Passaggi 1-2: inserimento dati e viaggio fino al server; senza intercettazione **lo scenario si conclude al passaggio 2**.
  Nel percorso HTTPS il passaggio 2 termina con l'**apertura delle casseforti al server** (decisione A3).
- **Selettore «Trasmissione normale / Hacker in ascolto» nel passaggio 2**: scegliere l'hacker sblocca i passaggi 3 e 4, dedicati solo a lui (decisione A1).
  **Regola specifica dello scenario:** selezionare il passaggio 1 o 2 (barra, Rivedi, Prosegui verso il 2, Ricomincia) richiude 3 e 4 e ne dimentica il completamento; anche tornare a «Trasmissione normale» li richiude.
- Passaggio 3: l'hacker sul «Nodo» copia i pacchetti; a metà trasmissione ne ha **1 su 4** (lettura parziale), alla fine 4 su 4. HTTP: contenuto leggibile (mascherato) + metadati; HTTPS: 4 pacchetti con 🔒, nessun contenuto leggibile, restano i metadati (IP, tempi, dimensioni, nome del sito).
- Passaggio 4: HTTP = ricostruzione (riordino 1-3-2-4 → 1-2-3-4 e fusione nel contenuto); HTTPS = arrivo al server con casseforti chiuse, apertura solo lì, ricomposizione.
- **Una cassaforte indipendente per ogni pacchetto** (4 sulla mappa, 4 nel ventaglio di partenza), più la cassaforte grande per i dati prima della divisione.
- Pannello dell'hacker in **colonna separata** dalla mappa (nessuna sovrapposizione); su schermi stretti passa sotto la scena.
- Pulsante «Confronta HTTP e HTTPS» dopo il completamento del passaggio 2 (A2) → tabella a 7 voci.
- Solo valori mascherati (`4532 XXXX XXXX XXXX`, `XX/XX`, `XXX`) in ogni schermata + etichetta fissa «Valori mascherati a scopo didattico».
- Testi dell'app senza «tesseratto» né movimenti di camera (le note di regia restano nel mockup).

## 3. Architettura attuale — file

| File | Stato | Percorso |
|---|---|---|
| Componente barra passaggi/controlli | **NUOVO** | `js/components/StepFlow.js` |
| Modello puro (payload, rete, ordini, blocchi, validazione) | **NUOVO** | `js/utils/httpCompareModel.js` |
| Copioni delle scene (fotogrammi per passaggio) | **NUOVO** | `js/utils/httpCompareScript.js` |
| Cassaforte SVG | **NUOVO** | `js/utils/safeView.js` |
| Renderer type `http-compare` | **NUOVO** | `js/scenarios/renderers/httpCompareRenderer.js` |
| CSS dello scenario | **NUOVO** | `css/scenarios/http-vs-https.css` |
| Metadati dello scenario | **NUOVO** | `data/scenarios/http-vs-https/scenario.json` |
| Contenuti (testi, rete, dati mascherati, confronto) | **NUOVO** | `data/scenarios/http-vs-https/http-vs-https.json` |
| Test dello scenario | **NUOVO** | `tests/http.spec.js` |
| Test del componente + pagina di prova | **NUOVO** | `tests/stepFlow.spec.js`, `tests/harness/stepflow.html` |
| Mockup approvato | **NUOVO** | `docs/mockups/http-vs-https-mockup-v2.html` |
| Registrazione CSS/renderer/type | **MODIFICATO** | `index.html` (+1 `<link>`, +1 import, +1 `registerRenderer`) |
| Scenario nell'area Reti | **MODIFICATO** | `data/modules.json` |
| Lista suite | **MODIFICATO** | `tests/run-all.js`, `tests/package.json` |
| Asserzioni sulla lista degli scenari di Reti | **MODIFICATO** | `tests/packet.spec.js`, `tests/sidebar.spec.js`, `tests/scenario.spec.js`, `tests/phishing.spec.js` |

Le modifiche ai 4 test esistenti sono la conseguenza prevista dell'aggiunta di uno scenario a Reti (assumevano «Reti = 1 voce»): nessuna asserzione è stata allentata, solo aggiornata.

## 4. Decisioni progettuali

- **StepFlow estratto, non migrato.** Terzo consumatore reale; stesso markup e classi `sl-disk-compare__*` → zero CSS duplicato. Le regole specifiche dello scenario arrivano come dato (`lockedSteps`), mai dentro il componente. Migrare HDD/I/O è un lavoro a parte, uno scenario per volta.
- **Rete indipendente:** i dati di rete sono copiati nel JSON dello scenario (D2), non letti da `network.json` di Viaggio dei dati.
- **Hacker sul «Nodo»**, attraversato da tutti i pacchetti; ordine di cattura (1,3,2,4) e di arrivo (3,1,4,2) **calcolati** con i tempi veri della rete.
- **Nuova trasmissione nel passaggio 3:** lo stato iniziale coincide con la fine del 2, poi il viaggio viene ripetuto con l'osservatore.
- **Testi ≠ scena:** i testi sono nel JSON; la geometria dei fotogrammi in `httpCompareScript.js`.
- **Pannello senza `innerHTML`:** costruito con `createElement`; nessun markup grezzo.
- **Colori:** anello colorato + numero in `text-primary` sui pacchetti (mai testo bianco sul colore); oggetti fisici (cassaforte, computer, server, hacker) con colori fissi nei due temi; numero sulla porta `#f7f8fa` su `#5b6272` = 5,75:1 (calcolato).
- **Validazione dati all'avvio** (`validateHttpCompare`): rifiuta carte con cifre vere, testi con «tesserat…»/«camera», reti senza il Nodo.

## 5. Attività rimanenti

1. Applicare i file al repository (tabella §3) ed eseguire `npm test` con le tue credenziali reali.
2. (Opzionale) migrare HDD vs SSD e I/O a `StepFlow`, uno per volta.

## 6. Prossima fase

Nessuna fase pendente su questo scenario. Direzioni possibili: migrazione a `StepFlow` (consolidamento) oppure un nuovo scenario nell'area Reti che riusi `safeView.js` e `StepFlow`.

## 7. Prompt di continuità

```
Sto proseguendo lo sviluppo di SOCIALIVE ("SocialAlive - Interactive Cybersecurity Learning Platform").
È stato aggiunto lo scenario "HTTP vs HTTPS" (area Reti, type "http-compare") e il componente condiviso
js/components/StepFlow.js (barra passaggi con sblocco, Prosegui/Rivedi/Ricomincia, ingranaggio 0,5×/1×/2×).
Il handover completo è allegato: è la fonte di verità. Verifica sempre il codice reale prima di fidarti
della narrazione (clona il repository). Il tesseratto e "Viaggio dei dati" NON vanno modificati.
Regole: Clean Architecture, DRY, componenti "dumb", eventi "sl:...", test reali con Playwright, testi in
italiano nei JSON (nessun riferimento al "tesseratto" nei testi per lo studente), dati carta SOLO mascherati.
StepFlow è usato solo da http-compare; HDD vs SSD e I/O non sono stati migrati.
Indica la priorità: (A) migrare HDD/I/O a StepFlow, (B) nuovo scenario di Reti, (C) altro.
```

## 8. Test da eseguire

### Test funzionali
- [x] `tests/http.spec.js` 56/56: modello e validazione, sblocco dei passaggi e regola di blocco di 3 e 4, scene HTTP/HTTPS, una cassaforte per pacchetto, casseforti chiuse in viaggio e aperte solo al server, lettura parziale (1 su 4) e completa, confronto finale, «Scelta del percorso».
- [x] `tests/stepFlow.spec.js` 14/14: sblocco, interruzione che non completa, `lockedSteps`, `clearDone`, ingranaggio, Esc, reset.

### Test UI
- [x] Light e Dark (screenshot in `tests/screenshots/`, ispezionati: HTTP passaggio 3 Light, HTTPS passaggio 4 Dark, fotogrammi HTTPS passaggi 1-2).
- [x] 375px (screenshot ispezionato), 768/900/1024px: nessun overflow orizzontale, anche con il pannello dell'hacker.
- [ ] Ispezione visiva degli screenshot 768-1024px: non effettuata (verificato solo l'assenza di overflow).

### Test UX
- [x] Tastiera: selettori e barra raggiungibili e attivabili con Invio; annuncio vocale del cambio passaggio.
- [x] `prefers-reduced-motion`: simbolo dei dati fermo, regole di Prosegui invariate (le suite principali girano in reduced-motion).
- [x] Animazioni a velocità normale (2×): rotazione, frammentazione, intercettazione parziale.

### Test tecnici
- [x] `node --check` su tutti i file JS; console priva di errori; nessuna richiesta di rete esterna.
- [x] Nessun numero di carta completo in nessuna schermata; nessun «tesseratto»/«camera» nel testo visibile.

### Test di regressione (copia di prova con credenziali usa-e-getta)
- [x] login 19/19, home 84/84, phishing 35/35, sidebar 39/39, token 38/38, llm 56/56, disk 59/59, io 42/42, packet 62/62 (Viaggio dei dati).
- [!] scenario.spec.js 81/82: fallisce «screenshot Evil Twin Wi-Fi — portale captive, mobile 375px». **Fallisce identico sul repository pulito (HEAD)**: non è causato da questo intervento, ma è un problema reale da guardare.
- Nota: la prima esecuzione di packet ha avuto 1 fallimento sul test di rotazione del tesseratto (carico della macchina); rieseguita da sola: 62/62.

## 9. Criticità

- **Evil Twin 375px** (preesistente, vedi §8).
- `httpCompareRenderer.js` è lungo (~700 righe): contiene scena, pannelli e flusso. Accettabile ora, candidato a divisione (scena / pannello hacker) se crescerà.
- Il disegno del tesseratto è duplicato in `packetJourneyRenderer.js` (debito già dichiarato in `tesseractView.js`): non migrato per rispettare «non toccare Viaggio dei dati».
- Le suite sono state eseguite con credenziali usa-e-getta in una copia: **non** con quelle reali di Erasmo (`users.json` reale non toccato).

## 10. Debito tecnico

### Compromessi temporanei
- 🟡 StepFlow esiste accanto a due copie della stessa logica (HDD, I/O): finché non si migra, tre implementazioni da tenere allineate.
### Refactoring consigliati
- 🟡 Migrare HDD vs SSD e I/O a StepFlow (una per volta, con la loro suite).
- 🟢 Dividere `httpCompareRenderer.js` (scena / pannello).
- 🟢 Migrare `packetJourneyRenderer.js` a `tesseractView.js`.
### Ottimizzazioni future
- 🟢 Il ciclo `requestAnimationFrame` ridisegna ogni frame anche a scena ferma: si può fermare quando non c'è animazione né rotazione.
### Rischi architetturali
- 🟢 Nessun rischio nuovo: lo scenario è isolato (nuovo type, nuovi file), il componente è additivo.
### Priorità
- 🟡 Media: migrazione a StepFlow e analisi del test Evil Twin 375px.
- 🟢 Bassa: il resto.
### Obiettivo
Scenario chiuso end-to-end con una regola di blocco confinata allo scenario e un componente riusabile per i prossimi.
