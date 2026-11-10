# SOCIALIVE — Handover: scenario "Dispositivi di input e output" (io-devices)

**Contesto:** nuovo scenario nell'area esistente *Computer Essentials*, accanto a HDD vs SSD. Secondo scenario
con tesseratto dopo "Viaggio dei dati". Mockup v2 approvato, poi implementazione.
**Tag suggerito:** `v1.x.0-scenario-input-output`

---

## 1. Stato del progetto

- Scenario **implementato e verificato nel browser** (Chromium, server locale, mai `file://`): due varianti
  (Tastiera, Mobile), cinque passaggi ciascuna, un solo renderer parametrizzato.
- Suite `io.spec.js` nuova: **42/42**. Regressione sul resto, eseguita su una copia con utente di prova:
  login 19/19, home 82/82, sidebar 39/39, token 38/38, llm 56/56, packet 62/62, phishing 35/35, disk 59/59,
  scenario 81/82. **L'unico fallimento (Evil Twin, overflow a 375px) esiste identico sul repository originale**
  (verificato eseguendo `scenario.spec.js` sul clone senza le mie modifiche): non introdotto da questo lavoro.
- Non verificato (vedi §9): LIM reale, dispositivo touch reale, screen reader, Safari/Firefox.

## 2. Obiettivi completati

- **Testi riscritti per neofiti**, senza alcun riferimento al tesseratto (un test lo vieta): parlano di «dato»,
  di dispositivi di input/output, di numeri e di 0/1.
- Storia: il dato CIAO si compone ai tasti (una parte del dato per tasto), viaggia alla CPU/processore, si
  scompone in lettere con numero ASCII (C=67, I=73, A=65, O=79), i numeri diventano 8 bit
  (01000011, 01001001, 01000001, 01001111), poi il percorso si inverte e la parola compare sul monitor / come
  messaggio nella chat. Camera 3D con zoom avanti e indietro.
- Colori C/I/A/O = primary, warning, success, error (-500): gli stessi quattro del tesseratto. Ogni lettera ha
  anche trama (pieno, righe, punti, griglia) e testo; il colore compare solo come bordo/trama, mai come sfondo
  di testo (nessun nuovo accostamento da verificare).
- Controlli: Prosegui (bloccato durante l'animazione), Rivedi, Ricomincia, ingranaggio 0.5x/1x/2x (default 1x).
- Barra dei passaggi con corrente / raggiunto (spunta) / bloccato (lucchetto + "Completa prima il passaggio
  precedente"), `aria-current="step"`, annuncio vocale, scorrimento orizzontale a 375px.
- Robustezza: lo stato è funzione del passaggio; sblocco solo al completamento naturale; un passaggio interrotto
  non risulta mai completato (testato a velocità reale).
- Mobile: app fittizia "Chiacchierio", contatto "Luca B."; test che nessun marchio reale compaia.
- `prefers-reduced-motion`: tempi ÷10, dato fermo (nessuna rotazione), regole invariate.

## 3. Architettura attuale

| File | Stato | Note |
|---|---|---|
| `data/scenarios/input-output/scenario.json` | **NUOVO** | `type: "io-devices"` |
| `data/scenarios/input-output/io.json` | **NUOVO** | lettere, colori, ASCII, bit, tasti, testi, copioni delle 2 varianti |
| `js/scenarios/renderers/ioDevicesRenderer.js` | **NUOVO** | un solo renderer, parametrizzato dalla variante |
| `js/utils/ioModel.js` | **NUOVO** | validazione di io.json, ricalcolo ASCII/bit (`verifyLetters`) |
| `js/utils/tesseractView.js` | **NUOVO** | disegno SVG del tesseratto sopra `tesseract.js` |
| `js/utils/stateIcons.js` | **NUOVO** | icone info/spunta/lucchetto estratte da diskCompareRenderer |
| `css/scenarios/io-devices.css` | **NUOVO** | palcoscenico 3D, dispositivi, carte-lettera |
| `tests/io.spec.js` | **NUOVO** | 42 controlli |
| `index.html` | MODIFICATO | +link CSS, +import, +`registerRenderer("io-devices", …)` |
| `data/modules.json` | MODIFICATO | scenario aggiunto a `computer-essentials` |
| `js/scenarios/renderers/diskCompareRenderer.js` | MODIFICATO | usa `stateIcons.js` (rimosse 2 funzioni locali, comportamento identico: disk.spec 59/59) |
| `tests/disk.spec.js`, `scenario.spec.js`, `phishing.spec.js` | MODIFICATI | solo le liste di scenari attese (ora include il nuovo) |
| `tests/run-all.js`, `tests/package.json` | MODIFICATI | registrata la suite io, script `test:io` |

Nessuna modifica a router, engine, appShell, packetJourneyRenderer, tesseract.js, animationTimeline.js.
`data/users.json` NON toccato (i test sono stati eseguiti su una copia con utente di prova).

## 4. Decisioni progettuali

- **Tesseratto riusato, non copiato:** la geometria vive già in `tesseract.js`; il suo *disegno* esisteva solo dentro
  packetJourneyRenderer. Nasce `tesseractView.js` (estrazione al secondo consumo) che importa la stessa proiezione.
  I 4 versi di allontanamento delle parti sono gli stessi di "Viaggio dei dati" (verificato nel codice).
- **Il dato = tesseratto; le lettere = le sue 4 parti** (una per asse). Si compone una parte per tasto,
  si scompone allontanando le parti, ciascuna diventa una carta con lettera/numero/bit.
- **Controlli riusati senza duplicare CSS:** il renderer usa le classi `sl-disk-compare__*` (intestazione, selettore,
  barra, pannello velocità, spiegazione) → aspetto identico a HDD vs SSD. Accoppiamento dichiarato (vedi §10).
- **Stessa timeline** di HDD vs SSD (`createMotion`): interruzione pulita, velocità globale, movimento ridotto.
- **Contenuti in JSON**, geometria e inquadrature di camera nel codice (resa grafica, non contenuto).
- **Camera in "larghezza di mondo visibile" (`vw`)**, con `nvw` più stretta per i dati sotto i 520px: a 375px numeri
  e bit restano leggibili.
- **Interpretazioni da confermare:** (a) cambiando variante la velocità scelta **resta** (come in HDD vs SSD:
  "velocità invariata"; nel mockup v2 si azzerava); (b) etichette dei pulsanti "Prosegui / Rivedi / Ricomincia"
  (HDD vs SSD usa "Procedi / Ripristina"); (c) la descrizione dell'area in `modules.json` non è stata ampliata.

## 5. Attività rimanenti

1. Prova su LIM/proiettore e su smartphone reale; lettura con screen reader.
2. Decidere i punti di §10 (estrazione controlli condivisi, migrazione di "Viaggio dei dati" a `tesseractView.js`).

## 6. Prossima fase

Nessuna attività bloccante. Punto di ripartenza consigliato: prova in aula del percorso completo nelle due varianti,
poi raccolta delle correzioni (tempi, inquadrature, testi).

## 7. Prompt di continuità

```
Riprendo SOCIALIVE. Ultimo lavoro: scenario "Dispositivi di input e output" (type io-devices, area Computer
Essentials, data/scenarios/input-output/). Un renderer (ioDevicesRenderer.js), due varianti Tastiera/Mobile, 5
passaggi, parola CIAO; il dato è il tesseratto di "Viaggio dei dati" (tesseract.js + nuovo tesseractView.js) che si
compone ai tasti, va alla CPU, si scompone in ASCII e bit, torna al monitor/schermo. Controlli e barra dei passaggi
riusano le classi sl-disk-compare__* (debito: rinominare in prefisso neutro). Testi per neofiti, mai la parola
"tesseratto". Clona SEMPRE il repository reale prima di modificare. Test: tests/io.spec.js 42/42; unico
fallimento noto non nostro: scenario.spec.js "Evil Twin 375px". Da decidere: velocità che resta al cambio variante
(ora sì), etichette Prosegui/Rivedi/Ricomincia, estrazione dei controlli condivisi.
```

## 8. Test da eseguire

**Eseguiti (automatici, `io.spec.js`):** ASCII/bit ricalcolati in modo indipendente; ordine dei colori; nessun
riferimento al tesseratto né marchi reali; validazione di `io.json`; 4 parti/32 spigoli e token dei colori; apertura
dalla Sidebar; barra e regole di sblocco (salto indietro, riavanzamento, Rivedi, Ricomincia); Prosegui bloccato
durante l'animazione; interruzione pulita; cambio variante senza residui; velocità; Escape e focus; Tab/Invio;
Light/Dark; 375/768/900/1024px senza overflow; movimento ridotto; degrado con `io.json` 404; smontaggio in piena
animazione; nessuna richiesta esterna; console senza errori.
**Da eseguire a mano:** LIM reale; smartphone touch reale; screen reader (annunci di passaggio e didascalie);
Safari e Firefox (prospettiva e `preserve-3d`); lettura di bit e numeri a distanza di classe.
Regressione: tutte le altre suite sono verdi (§1).

## 9. Criticità

- **Animazioni viste solo in parte:** ho ispezionato a occhio gli stati finali di ogni passaggio e un fotogramma
  del passaggio 1; i movimenti intermedi (voli, scomposizione, viaggio finale) sono verificati dai test sullo stato,
  non osservati frame per frame. Vanno guardati dal vivo.
- Il tesseratto con la camera inclinata appare allungato nei passaggi 1-2: è la proiezione reale vista in prospettiva;
  se risulta fastidioso si riducono `rx/ry` delle inquadrature `in` e `cpu`.
- Tag "output" dello smartphone e carte possono coprire parti dell'etichetta CPU nei passaggi 3-4 (estetico).
- **Fallimento già presente nel repository:** Evil Twin, portale captive a 375px, overflow orizzontale.

## 10. Debito tecnico

### Compromessi temporanei
- 🟡 **Accoppiamento a `sl-disk-compare__*`:** il nuovo renderer dipende da `disk-compare.css`. Funziona perché è
  caricato globalmente, ma il nome è fuorviante.
### Refactoring consigliati
- 🟡 **Estrarre i controlli condivisi** (intestazione, ingranaggio/velocità, selettore, barra dei passaggi) in un
  modulo + CSS con prefisso neutro e migrare HDD vs SSD e questo scenario: oggi circa 150 righe di logica sono
  duplicate tra i due renderer (barra, impostazioni, info).
- 🟡 **Migrare packetJourneyRenderer a `tesseractView.js`:** restano ~25 righe di disegno duplicate; da fare con
  `packet.spec.js` (62 controlli) come rete di sicurezza.
### Ottimizzazioni future
- 🟢 Il ciclo `requestAnimationFrame` gira sempre mentre lo scenario è aperto (disegna solo se serve): si può
  fermare quando il dato non è visibile.
### Rischi architetturali
- 🟢 Nessuno nuovo: il registro dei renderer ha ora un terzo `type` con tesseratto senza modifiche all'engine.
### Priorità
- 🟡 le due estrazioni vanno fatte insieme al prossimo intervento su uno dei tre renderer coinvolti.
