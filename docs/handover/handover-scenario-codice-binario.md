# SOCIALIVE — Handover: Scenario «Codice binario: il gioco dei cinque fogli»

Area **Computer Essentials** · type `binary-code` · scenario id `codice-binario`
Tag suggerito: `v1.x-scenario-codice-binario`

## 1. Stato del progetto
- Scenario implementato e registrato (Sidebar → Computer Essentials → «Codice binario: il gioco dei cinque fogli»). Mockup approvato in due giri; le modifiche richieste dopo l'approvazione sono già nel codice (vedi §4).
- Avanzamento: implementazione completa delle quattro sezioni, dati in JSON, test automatici.
- Verifica eseguita sull'app reale (Chromium): `tests/binary.spec.js` **78/78**; regressione su login 19/19, home 92/92, sidebar 39/39, stepFlow 14/14, display 51/51, disk 59/59, scenario 82/82, phishing 35/35, packet 62/62, network 44/44, token 38/38, llm 56/56.
- Fallimenti NOTI e non legati a questo intervento: `io.spec.js` («stesso copione dati: numeri e bit coincidono nelle due varianti», già presente prima) e `cookie.spec.js` (un controllo di overflow a 768/900 px, instabile: fallisce anche sul repository originale senza queste modifiche). `http.spec.js` ha mostrato due controlli di animazione instabili alla prima esecuzione e poi 56/56.

## 2. Obiettivi completati
- **Quattro selettori sempre visibili e liberi** (nessuna sezione ne sblocca un'altra): «Il gioco dei cinque fogli», «Come funziona il codice binario», «La sfida continua», «Conversione binaria». Ogni sezione conserva da sola lo stato; «Ricomincia» agisce su una sola sezione.
- **Sezioni 1 e 3 (un solo motore, n = 5 o 6)**: solo la tabella è visibile; domanda «Il tuo numero compare in questa tabella?» sopra la tabella; pulsanti di salto 1…n sotto «Tabella n di n»; Precedente/Successiva; il primo numero evidenziato è l'interruttore (clic = ON/OFF); pannello laterale (interruttore con 0/1 e ON/OFF + riepilogo SÌ/NO) visibile solo se aperto dal pulsante a tre lineette, che sta fuori dalla tabella, si sposta con il pannello e diventa una X con transizione. Nessuna somma durante le tabelle (effetto sorpresa); somma costruita un termine alla volta nel risultato. Risultato nei quattro casi (coincide, non coincide, oltre il massimo, risultato 0). Sezione 3: costruzione animata del sesto foglio, tabelle 0–63, «Perché le potenze di 2?» e scheda di chiusura.
- **Sezione 2 (StepFlow a 6 passaggi)**: fogli→interruttori, potenze di 2, procedura→concetto, il limite (testo «…ma non per» + casella del numero pensato; grafico e domanda dinamici), la scoperta (32 solo su azione del docente, due suggerimenti), «Perché ci serve» (due motivi, tasto Continua, stanza animata con 5 scene che diventano binario, 5 s tra una scena e l'altra).
- **Sezione 4**: dal numero al binario (guidata SÌ/NO e libera) e dal binario al numero, **senza limite massimo** (tetto solo tecnico: 16 cifre, 50 cifre per le sequenze binarie).

## 3. Architettura attuale
**Nuovi file**
- `data/scenarios/codice-binario/scenario.json`, `binary.json` (tutti i testi e le impostazioni)
- `js/scenarios/renderers/binaryRenderer.js` (orchestratore)
- `js/utils/binaryModel.js` (funzioni pure), `binaryKit.js` (nodi, icone, interruttore binario), `binaryGame.js` (Sezioni 1 e 3), `binaryLesson.js` (Sezione 2), `binaryRoom.js` (stanza SVG), `binaryConversion.js` (Sezione 4)
- `js/components/MenuToggle.js` + `css/components/menu-toggle.css` (nuovo componente condiviso: tre lineette → X)
- `css/scenarios/binary-code.css`
- `tests/binary.spec.js`, `docs/mockups/codice-binario-mockup.html` (mockup di riferimento: precede le ultime modifiche del §4)

**Modificati**: `index.html` (due `<link>`, import e `registerRenderer("binary-code", …)`), `data/modules.json` (voce in Computer Essentials), `tests/run-all.js`, `tests/package.json` (script `test:binary`), e tre elenchi di scenari aggiornati per la voce in più: `tests/display.spec.js`, `tests/scenario.spec.js`, `tests/phishing.spec.js`.
Nessun componente o utility esistente è stato modificato.

## 4. Decisioni progettuali
- **Un motore per 5 e 6 fogli**: evita due copie da allineare; cambia solo `n`.
- **Il pannello dell'interruttore non contiene la domanda** (richiesta esplicita); il suo tasto è fuori dalla tabella, in una colonna dedicata della griglia, così si sposta con il pannello. Sotto i 1100 px il tasto passa sopra la tabella e il pannello va sotto.
- **MenuToggle** è un componente nuovo e non una variante di Button: serve un'icona che cambia stato con transizione (le icone di Button vengono clonate).
- **«Selettore 4… nessun limite max»**: interpretato in entrambi i modi. La Sezione 4 non ha limite; anche il numero pensato del passaggio 4/5 della Sezione 2 accetta qualunque intero > 31: oltre 63 il grafico passa a scala spezzata dichiarata e la scoperta continua a raddoppiare (64, 128, …).
- **Nessun «&» sui bit**: `hasBit` usa l'aritmetica, perché `&` lavora a 32 bit e sbaglierebbe sui numeri grandi.
- **Tetto tecnico**: 16 cifre (`Number.MAX_SAFE_INTEGER`) per i numeri, 50 per le sequenze binarie; messaggi di errore neutri.
- **Contrasti nuovi** (calcolati): cifre sul velo della stanza 13,5:1 / 11,2:1 (text-primary), 4,84:1 / 5,23:1 (cifre 0); celle su bg-canvas 16,0:1 / 17,2:1. Nessun nuovo colore di brand.
- **Velocità**: l'ingranaggio di StepFlow scala anche le animazioni delle Sezioni 2 e 3 e le attese (`--k`, `createMotion`).
- **Etica**: nessuna richiesta di rete oltre a `binary.json`; verificato dal test.

## 5. Attività rimanenti
1. Verifica visiva a occhio dell'intero scenario su LIM reale (non possibile nei test).
2. Stima del tempo di lezione del passaggio 6 (circa 45 s a 1x, solo animazione).
3. Decidere se aggiungere un comando «salta scena» nel passaggio 6 (non richiesto).

## 6. Prossima fase
Revisione del docente sull'app pubblicata (GitHub Pages) e, se serve, ritocchi di testi in `binary.json` (nessuna modifica al codice necessaria per i soli testi).

## 7. Prompt di continuità
```
Sto proseguendo SOCIALIVE (repo lassapp/SOCIALIVE---Interactive-Cybersecurity-Learning-Platform, HTML/CSS/JS vanilla, GitHub Pages).
È stato aggiunto lo scenario «Codice binario: il gioco dei cinque fogli» (area Computer Essentials, type "binary-code", id "codice-binario").
Leggi docs/handover/handover-scenario-codice-binario.md. File: js/scenarios/renderers/binaryRenderer.js, js/utils/binary{Model,Kit,Game,Lesson,Room,Conversion}.js,
js/components/MenuToggle.js, css/scenarios/binary-code.css, data/scenarios/codice-binario/*.json, tests/binary.spec.js (78 controlli).
Regole: verifica i file reali prima di fidarti dei documenti; mockup e approvazione prima del codice; handover a 10 sezioni a fine fase.
Note: tests/io.spec.js ha un fallimento NOTO («stesso copione dati…») da non indagare; cookie.spec.js ha un controllo di overflow instabile.
```

## 8. Test da eseguire
**Funzionali** — `npm run test:binary` (tests/): tabelle contro gli elenchi per ogni numero 1–63, tutti i numeri 1–31 e 1–63 dall'interfaccia, quattro esiti, numeri grandi, input non validi, scoperta del 32 solo su azione del docente, stanza con ASCII di «Va».
**UI** — Light/Dark; 375, 768, 900, 1024 px (nessun overflow, anche con pannello aperto); pulsante a tre lineette che diventa X.
**UX** — salto rapido, pannello che resta aperto cambiando tabella, clic sul valore evidenziato, tastiera (Invio sul menu, Spazio sul valore).
**Tecnici** — console senza errori, nessuna richiesta esterna, percorsi corretti.
**Regressione** — `npm test` (run-all). Attesi: fallimento noto di io.spec.js; cookie.spec.js può mostrare l'overflow instabile.

## 9. Criticità
- Fallimenti noti sopra (non introdotti da questo lavoro).
- Il grafico del passaggio 4 con numeri molto grandi usa scala spezzata: leggibile ma non proporzionale (dichiarato a schermo).
- Con numeri da 40+ bit la scoperta del passaggio 5 mostra molti interruttori su più righe (ammesso: nessun limite richiesto).

## 10. Debito tecnico
### Compromessi temporanei
- 🟢 Le cifre delle quattro scene non-messaggio della stanza sono dimostrative (seme fisso).
### Refactoring consigliati
- 🟡 `binaryGame.js` e `binaryLesson.js` sono lunghi (circa 300 righe): candidati a divisione se crescono.
- 🟢 La griglia moduli/scenari duplicata (già nota) non è stata toccata.
### Ottimizzazioni future
- 🟢 Un test che confronti `binary.json` con uno schema formale invece di `validateConfig`.
### Rischi architetturali
- 🟢 Nessuno nuovo: scenario autonomo, nessun componente condiviso modificato.
### Priorità
- 🟡 Media: stabilizzare `cookie.spec.js` e `http.spec.js` (instabilità pre-esistente).
- 🟢 Bassa: il resto.
### Obiettivo
Tenere lo scenario estendibile solo da JSON per i testi e da `binaryModel.js` per le regole.
