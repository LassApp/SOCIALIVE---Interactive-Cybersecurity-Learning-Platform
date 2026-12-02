# SOCIALIVE — Handover: scenario «La rete di casa: dove viaggiano i dati» (type `home-network`)

**Contesto:** nuovo scenario nell'area **Reti** (quarto, dopo Viaggio dei dati, HTTP vs HTTPS, Cookie), con due contesti — **LAN** (6 passaggi) e **WAN** (7 passaggi) — approvato su mockup (`docs/mockups/rete-di-casa-mockup.html`) e poi implementato. Include in più una correzione di un difetto preesistente (overflow a 375px del portale Evil Twin).
**Tag suggerito:** `v1.9.0-scenario-rete-di-casa`

---

## 1. Stato del progetto
- Scenario **implementato e verificato con Chromium reale** contro l'`index.html` reale: selettore LAN/WAN, 13 passaggi animati, barra passaggi con regole di sblocco, ingranaggio 0,5×/1×/2×, schede di dettaglio frontali, **finestra di dialogo dei componenti a passaggio concluso**.
- Suite completa: **14 specifiche, 701 controlli, tutti superati** (nuova `network.spec.js`: 44). Le specifiche login, home, sidebar, packet, http, disk, stepFlow sono state eseguite prima della sola correzione CSS finale (layout delle pagine immersive); scenario, phishing, cookie, io, llm, token e network dopo.
- Nessuna modifica al comportamento di «Viaggio dei dati» né degli altri scenari (verificato dalle loro suite).
- Verifica eseguita con un utente di prova in una **copia** del repository: `data/users.json` del repository non è stato toccato.

## 2. Obiettivi completati
- **Un solo renderer** `home-network`, parametrizzato dal contesto; contenuti, topologia, indirizzi, MAC, copioni e testi in JSON.
- **LAN:** rete domestica; dispositivo senza configurazione; DHCP in 4 tempi (richiesta in broadcast, proposta, richiesta di assegnazione, conferma); PC → stampante con frame MAC; switch (fase A: destinazione sconosciuta → flooding e apprendimento del MAC; fase B: solo la porta giusta); riepilogo.
- **WAN:** dalla LAN a Internet (gateway); richiesta; NAT con porte (prima/dopo + voce registrata); attraversamento di Internet (il dato si apre in 4 pacchetti numerati su strade diverse, si ricompone al server); risposta (ritorno con corrispondenza NAT evidenziata); consegna al PC; riepilogo.
- **Modem-router** come riquadro che contiene i moduli **DHCP** e **NAT** (non nodi separati); messaggi DHCP come punti ciano (non il simbolo dei dati).
- **Testi riscritti** come spiegazione logica e tecnica di contorno (non cronaca della scena), su indicazione dell'utente; un test impedisce il ritorno di formule da cronaca.
- **Componenti cliccabili a passaggio concluso:** clic/Invio/Spazio su un componente → finestra **sopra la scena** con «Che cos'è», «Cosa fa» e i dati della scena (IP, MAC, porte, tabella di inoltro, voce NAT) che dipendono dal contesto e dal passaggio; «Chiudi e continua», Esc e clic sullo sfondo chiudono; si può scegliere un altro componente o proseguire (Prosegui chiude la finestra). Durante l'animazione i componenti non sono interattivi.
- **Camera 4D** (CSS 3D su un unico livello SVG): zoom su router/switch, salita verso Internet, tilt ≤ 12° (testi leggibili), parallasse leggera.
- **Riuso:** tesseratto (`tesseract.js`, `tesseractView.js`), `StepFlow`, `createMotion`, funzioni pure di `packetRoute.js`, classi `sl-disk-compare__*`.
- **Correzione preesistente:** overflow orizzontale del portale Evil Twin a 375px (il test `scenario.spec.js` lo segnalava anche sul repository originale).

## 3. Architettura attuale — file
| File | Stato | Note |
|---|---|---|
| `js/scenarios/renderers/homeNetworkRenderer.js` | NUOVO | Orchestrazione, contesti, passaggi, componenti cliccabili |
| `js/utils/homeNetworkModel.js` | NUOVO | Funzioni pure + `validateHomeNetwork` |
| `js/utils/homeNetworkScene.js` | NUOVO | Scena SVG 4D, token, pacchetti, camera |
| `js/utils/homeNetworkActions.js` | NUOVO | Interprete dei copioni (modalità istantanea inclusa) |
| `js/utils/homeNetworkDetails.js` | NUOVO | Scheda di dettaglio frontale |
| `js/utils/homeNetworkDialog.js` | NUOVO | Finestra di dialogo del componente |
| `css/scenarios/home-network.css` | NUOVO | Stile dello scenario |
| `data/scenarios/rete-di-casa/{scenario,rete-di-casa,network,lan,wan}.json` | NUOVI | Dati e copioni |
| `tests/network.spec.js` | NUOVO | 44 controlli |
| `docs/mockups/rete-di-casa-mockup.html` | NUOVO | Mockup approvato |
| `index.html` | MODIFICATO | +1 `<link>`, +1 import, +1 `registerRenderer("home-network", …)` |
| `data/modules.json` | MODIFICATO | +`rete-di-casa` nell'area Reti |
| `css/layouts/scenario-page.css`, `css/scenarios/fake-captive-portal.css` | MODIFICATI | Correzione overflow 375px |
| `tests/run-all.js`, `tests/package.json` | MODIFICATI | +network |
| `tests/sidebar.spec.js`, `scenario.spec.js`, `packet.spec.js`, `phishing.spec.js`, `cookie.spec.js` | MODIFICATI | Elenchi aggiornati: Reti ora ha 4 scenari (nessun test indebolito) |

**Nessuna modifica** a `packetJourneyRenderer.js`, `StepFlow.js`, `tesseract*.js`, `packetRoute.js`, `animationTimeline.js`, `scenarioEngine.js`, `router.js`.

## 4. Decisioni progettuali
- **Tesseratto WAN:** unitario in LAN/NAT, si apre in 4 pacchetti all'ingresso in Internet, si ricompone al server; ritorno speculare, ricomposizione sul PC. Limite dichiarato nei testi: nella realtà è il PC a suddividere i dati.
- **Stato = funzione del passaggio:** aprire N ricostruisce in modo istantaneo la fine di N-1 e poi riproduce N; lo sblocco avviene solo al completamento naturale.
- **Copioni dichiarativi** (azioni JSON) invece di codice per passo: contenuti fuori dal codice, validabili.
- **Validazione dei dati prima del montaggio:** indirizzi solo in 192.168.1.0/24 e intervalli di documentazione, MAC `00-00-5E-00-53-xx`, nessun marchio reale, id esistenti. Errore → messaggio di fallback + `console.error`.
- **Due layout della mappa** scelti dalla larghezza reale dello stage (< 560px → stretto), non dal viewport: con la Sidebar anche a 768px lo stage è stretto.
- **Finestra componente ≠ `Modal`:** copre solo lo stage, `aria-modal="false"`, barra passaggi e controlli restano usabili; focus sul tasto di chiusura e ritorno sul componente.
- **Funzioni di `packetRoute.js` riusate**, non il disegno dell'instradamento (è inline in `packetJourneyRenderer.js`): estrarlo avrebbe richiesto di modificare «Viaggio dei dati».
- **Stati dinamici CSS (`is-dim`, …) sempre scoped** sotto `.sl-home-network`.

## 5. Attività rimanenti
1. Applicare i file al repository, aprire `#/scenario/rete-di-casa` dal flyout «Scenari → Reti» e verificare su GitHub Pages reale.
2. Verifica manuale con screen reader reale degli annunci (testata solo la presenza della regione `role="status"` e dei nomi accessibili).
3. Decidere se estrarre il disegno dell'instradamento in un modulo condiviso (richiede di toccare «Viaggio dei dati»).

## 6. Prossima fase
Nessuna fase pendente su questo scenario. Direzioni possibili: nuovi scenari dell'area Reti riusando `home-network` (stesso renderer, nuovi JSON) o consolidamento (CI per `tests/`).

## 7. Prompt di continuità
```
Sto proseguendo SOCIALIVE (repo lassapp/SOCIALIVE---Interactive-Cybersecurity-Learning-Platform, HTML/CSS/JS nativi, nessun framework, contenuti in JSON). Lavora come Lead Software Architect/Front-end/UX/Accessibility Specialist. Clona SEMPRE il repository reale e verifica il codice, non gli handover.
ULTIMO INTERVENTO: scenario "La rete di casa" (type home-network, area Reti, route #/scenario/rete-di-casa): LAN 6 passaggi, WAN 7; renderer js/scenarios/renderers/homeNetworkRenderer.js + js/utils/homeNetwork{Model,Scene,Actions,Details,Dialog}.js; dati in data/scenarios/rete-di-casa/*.json (copioni lan.json/wan.json dichiarativi); riuso di StepFlow, createMotion, tesseratto, packetRoute. A passaggio concluso i componenti sono cliccabili e aprono una finestra sopra la scena (che cos'è, cosa fa, dati della scena). Testi degli step = spiegazione tecnica di contorno, non cronaca. Suite: 14 specifiche, 701 controlli (network.spec.js: 44). Corretto anche l'overflow a 375px del portale Evil Twin.
Handover completo: docs/handover/handover-scenario-rete-di-casa.md. Procedi per piccoli step, proponi prima di implementare.
```

## 8. Test da eseguire
### Test funzionali
- [x] Validatore su dati reali e su 4 casi negativi (IP, MAC, marchio, id inesistente).
- [x] LAN e WAN: tutti i passaggi si completano; 5/6 passaggi bloccati all'avvio; sblocco solo al completamento; tornare indietro non perde lo storico; interruzione pulita; Ricomincia; reset LAN↔WAN; ritorno al selettore.
- [x] Ruoli: DHCP in 4 tempi (broadcast), MAC allo switch (tabella 2 voci), NAT al router (prima/dopo, voce, corrispondenza), 4 pacchetti numerati in WAN, DHCP/NAT dentro il riquadro del router.
- [x] Finestra del componente: apertura, contenuto, dati dipendenti dal passaggio, focus, Esc, tastiera, chiusura con Prosegui, assenza durante l'animazione.
### Test UI
- [x] 375 / 768 / 1024 px senza overflow; layout stretto a 375 e 768 (stage < 560px); finestra dentro lo stage con tasto di chiusura visibile.
- [x] Screenshot Light/Dark, finestra desktop e mobile.
### Test UX
- [ ] Prova in aula su LIM (fluidità reale della camera 3D su hardware lento) — non eseguita.
### Test tecnici
- [x] Console senza errori JS; nessuna richiesta verso host esterni; `node --check` sui moduli.
- [x] Movimento ridotto: completamento rapido (verificato sui tempi).
- [ ] Annunci con screen reader reale — non eseguito.
### Test di regressione
- [x] 14 specifiche: login 19, home 88, scenario 82, sidebar 39, packet 62, http 56, cookie 67, stepFlow 14, disk 59, phishing 35, io 42, llm 56, token 38, network 44.

## 9. Criticità
- **Componenti fuori dall'inquadratura della camera** non sono raggiungibili con il mouse (restano raggiungibili con Tab/Invio): quando la camera zooma sul router, per esempio, il provider non si vede. Accettato; alternativa: tornare alla vista d'insieme prima di abilitare i clic.
- **Testo leggermente sfocato** con zoom forte della camera (rasterizzazione CSS 3D).
- Sul simbolo dei dati l'etichetta può sfiorare i nomi dei nodi.
- `validatePacketNetwork` resta legata a «Viaggio dei dati»: per la rete Internet ho scritto un validatore del solo grafo in `homeNetworkModel.js`.
- `StepFlow` non imposta `aria-label` sulla barra dei passaggi: aggiunto dall'esterno nel renderer.
- Il test in `scenario.spec.js` sull'overflow del portale Evil Twin a 375px falliva già sul repository originale: corretto con due regole CSS (vedi §3).

## 10. Debito tecnico
### Compromessi temporanei
- 🟡 Disegno di scie e pacchetti riscritto in piccolo in `homeNetworkActions.js` perché in «Viaggio dei dati» è inline (duplicazione di poche decine di righe, dichiarata).
### Refactoring consigliati
- 🟡 Estrarre in un modulo condiviso l'animazione dei pacchetti (richiede di toccare «Viaggio dei dati» con la sua suite come rete di sicurezza).
- 🟢 Unificare i due validatori (grafo e passi) quando un terzo scenario li richiederà.
### Ottimizzazioni future
- 🟢 Disegnare il testo della scena in un livello non inclinato per eliminare la sfocatura con lo zoom.
- 🟢 Bundle dei CSS: invariato (nessun bundler per vincolo di progetto).
### Rischi architetturali
- 🟢 Nessuno nuovo: scenario isolato (type, renderer, dati), registrazione additiva.
### Priorità
- 🟡 Estrazione dell'animazione dei pacchetti; 🟢 il resto.
### Obiettivo
Scenario chiuso end-to-end e verificato; nuove varianti (altri contesti di rete) si aggiungono con soli JSON.
