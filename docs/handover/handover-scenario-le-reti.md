# SOCIALIVE — Handover: scenario «Le reti: dal personale al globale»

## 1. Stato del progetto
Nuovo scenario dell’area Reti (`le-reti`, type `net-scales`) costruito dal mockup approvato. Da applicare al repository.

## 2. Obiettivi completati
- Cinque passaggi: PAN, LAN, MAN, WAN, riepilogo, con Prosegui, Rivedi, Ricomincia e velocità.
- WAN: selettori Città, Regione, Nazione, Continente, Pianeta, ognuno con la propria animazione. Durante la prima riproduzione si prosegue dal livello scelto fino al pianeta; a passaggio concluso si riproduce solo quel livello.
- Aggiunte rispetto al mockup: evidenziazione dell’Europa, didascalie di Regione e Continente, rete «sana» all’inizio della WAN.

## 3. Architettura attuale
| File | Stato |
|---|---|
| js/utils/netScalesGeo.js, netScalesEngine.js, netScalesLayers.js, netScalesScript.js | NUOVO |
| js/scenarios/renderers/netScalesRenderer.js | NUOVO |
| css/scenarios/net-scales.css | NUOVO |
| data/scenarios/le-reti/scenario.json, content.json | NUOVO |
| data/modules.json, index.html | MODIFICATO |
| tests/netScales.spec.js | NUOVO |
| tests/packet.spec.js, sidebar.spec.js, scenario.spec.js, phishing.spec.js, run-all.js | MODIFICATO |

Riusati senza modifiche: StepFlow, animationTimeline, tesseract, Button, Badge, stateIcons e gli stili di disk-compare.css.

## 4. Decisioni progettuali
- Codice estratto dal mockup approvato, non riscritto: ciò che si è visto è ciò che gira.
- Scena canvas unica e continua, senza librerie né richieste esterne.
- Testi didattici in content.json.

## 5. Attività rimanenti
Applicare i file, eseguire `tests/run-all.js` con le proprie credenziali, provare sulla LIM.

## 6. Prossima fase
Verifica in aula dello scenario; poi il prossimo scenario scelto dal docente.

## 7. Prompt di continuità
> Sei il Lead Software Engineer di SOCIALIVE (HTML, CSS, JavaScript ES6+, nessun framework). Clona il repository prima di ogni modifica, proponi e attendi approvazione prima del codice, scrivi in italiano. Lo scenario «Le reti: dal personale al globale» (`le-reti`, type `net-scales`) è stato consegnato: verifica nel repository che sia stato applicato, poi leggi questo handover (criticità e debito tecnico).

## 8. Test da eseguire
- Funzionali: sblocco dei passaggi, Rivedi, Ricomincia, cinque selettori WAN durante e dopo l’animazione.
- UI: tema chiaro e scuro, 375 px, proiezione.
- UX: leggibilità di testi ed etichette a distanza, ritmo delle animazioni a 0.5x, 1x, 2x.
- Tecnici: console senza errori, nessuna richiesta esterna.
- Regressione: eseguite tutte le 18 suite. Unico controllo fallito: in io.spec.js «stesso copione dati» (41/42), già noto e precedente a questo lavoro. display.spec.js è andato in timeout una volta con più suite in parallelo; da solo passa 51/51. netScales 8/8.

## 9. Criticità
A 375 px i selettori vanno su due righe e coprono circa un terzo della scena; l’etichetta della città può sovrapporsi al badge WAN.

## 10. Debito tecnico
- Compromessi: 🟡 le etichette dentro la scena 3D sono scritte in netScalesLayers.js, non in content.json.
- Refactoring: 🟡 i moduli netScales hanno il codice compatto del mockup, da rendere più leggibile.
- Ottimizzazioni: 🟢 selettori sotto la scena su schermi stretti.
- Rischi architetturali: 🟢 il renderer dipende dagli stili di disk-compare.css: una modifica lì si riflette qui.
