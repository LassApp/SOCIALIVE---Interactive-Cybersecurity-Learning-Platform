# SOCIALIVE — Handover: scenario ICT (Computer Essentials)

## 1. Stato del progetto
Fase completata: scenario `ict` (type `ict`), approvato su mockup 3D e scritto nei file. Da applicare al repository (nessun commit eseguito).

## 2. Obiettivi completati
- Due percorsi indipendenti: "Il bip alla cassa" (6 passaggi) e "Foto con app di messaggistica" (3).
- Scena 3D su canvas con camera mobile, figure articolate, codice EAN-13 calcolato, didascalie didattiche.
- Barra dei passaggi con sblocco, Prosegui, Rivedi, Ricomincia e velocità (StepFlow).
- Definizione ICT / TIC in chiusura di entrambi i percorsi.

## 3. Architettura attuale
| File | Stato |
|---|---|
| js/scenarios/renderers/ictRenderer.js | NUOVO |
| js/scenarios/ict/{shopScene,chatScene,person}.js | NUOVO |
| js/utils/canvas3d.js, js/utils/ean13.js | NUOVO |
| data/scenarios/ict/{scenario,content}.json | NUOVO |
| css/scenarios/ict.css | NUOVO |
| tests/ict.spec.js | NUOVO |
| docs/handover/handover-scenario-ict.md | NUOVO |
| index.html, data/modules.json | MODIFICATO |
| tests/{run-all,display.spec,phishing.spec,scenario.spec}.js | MODIFICATO |

## 4. Decisioni progettuali
- Motore 3D proprio su canvas 2D: nessuna libreria, camera [yaw, pitch, distanza, x, y, z].
- Lo stato di un passaggio dipende solo dal suo numero: stato iniziale + fasi precedenti.
- Testi, stati, inquadrature e codice prodotto in content.json.
- Riusati StepFlow, Button, createMotion, proiezione del tesseratto, stili disk-compare.
- La chat è ridisegnata nei telefoni 3D: il componente di "Input e output" è DOM e non si proietta nella scena.
- Scenario in coda a Computer Essentials, per non cambiare l'ordine esistente.

## 5. Attività rimanenti
- Applicare i file al repository e provare sulla LIM.
- Lezione su Internet: pacchetti e ricomposizione (ex passaggi 4-6 del percorso 2).

## 6. Prossima fase
Partire dalla verifica sulla LIM (fluidità, leggibilità delle etichette, inquadrature), poi la lezione su Internet.

## 7. Prompt di continuità
> Riprendiamo SOCIALIVE (HTML, CSS, JS ES6+, nessuna libreria; GitHub Pages, repo lassapp/SOCIALIVE---Interactive-Cybersecurity-Learning-Platform). Clona il repository e verifica lo stato reale. Lo scenario `ict` di Computer Essentials usa js/scenarios/renderers/ictRenderer.js, js/scenarios/ict/, js/utils/canvas3d.js e data/scenarios/ict/content.json (cassa 6 passaggi, app di messaggistica 3; mai il nome di marchi). Regole: proposta e mockup prima del codice, testi didattici, grafica 3D con movimenti di camera, test Playwright, handover a 10 sezioni e zip. Prossimo passo: esiti della prova sulla LIM, poi lezione su Internet con pacchetti e ricomposizione.

## 8. Test da eseguire
Funzionali
- [x] ict.spec 8/8: sblocco iniziale, 9 passaggi, indipendenza, Ricomincia, definizione ICT/TIC.
- [ ] Salto a un passaggio durante l'animazione; cambio velocità in questo scenario.

UI
- [x] Nessun scorrimento orizzontale a 375, 768, 1024 px; tema scuro a 375 px.
- [ ] Tutte le inquadrature in Light e Dark sulla LIM.

UX
- [ ] Ritmo delle fasi a 1x; leggibilità da fondo aula.
- [x] Selettore attivabile da tastiera. [ ] Percorso completo solo da tastiera.

Tecnici
- [x] Nessun errore in console né richieste esterne (ict.spec, movimento ridotto).
- [ ] Animazione completa con movimento attivo nell'app (provata solo sul mockup).

Regressione
- [x] Tutte le altre 15 suite superate, salvo io.spec 41/42 (errore noto, precedente).
- Nota: un controllo di velocità in cookie.spec è fallito una volta, poi 67/67.

## 9. Criticità
- L'ordine di disegno per profondità può sovrapporre male oggetti da alcune angolazioni.
- Per gli screen reader la scena è descritta solo dalla didascalia della fase.
- display, phishing e scenario.spec elencano gli scenari per nome: andranno aggiornati a ogni nuovo scenario.

## 10. Debito tecnico
| Voce | Tipo | Priorità |
|---|---|---|
| Canvas ridisegnato e colori riletti a ogni fotogramma, anche a scena ferma | Ottimizzazione (prestazioni LIM non misurate) | 🟡 |
| Descrizione testuale della scena per l'accessibilità | Ottimizzazione | 🟡 |
| Geometrie e alcuni colori scritti nelle scene, non nei token | Refactoring | 🟢 |
| canvas3d usa stato di modulo (un solo disegno alla volta) | Rischio se riusato in due scene insieme | 🟢 |
| Elenchi di scenari duplicati nei test | Refactoring | 🟢 |
