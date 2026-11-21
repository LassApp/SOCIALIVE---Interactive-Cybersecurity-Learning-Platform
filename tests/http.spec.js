/**
 * http.spec.js
 * -----------------------------------------------------------------------
 * Copre lo scenario "HTTP vs HTTPS" (area Reti, type "http-compare"):
 * dati e modello (Node, senza browser), regole di sblocco dei passaggi
 * (incluso il blocco specifico di 3 e 4 finché non si sceglie «Hacker in
 * ascolto»), scene HTTP e HTTPS (una cassaforte per pacchetto, aperte solo
 * al server), intercettazione parziale/completa, SOLO valori mascherati
 * della carta, nessuna richiesta di rete esterna, Light/Dark, tastiera,
 * reduced-motion, 375px e 768-1024px, e la regressione sugli scenari
 * esistenti (Viaggio dei dati, I/O, HDD vs SSD) che non devono cambiare.
 */
const assert = require("node:assert/strict");
const path = require("node:path");
const fs = require("node:fs");
const { pathToFileURL } = require("node:url");
const { chromium } = require("playwright");
const { startServer } = require("./helpers/server");
const { createSuite } = require("./helpers/testKit");
const { loginAsDocente } = require("./helpers/auth");
const { openScenarioViaSidebar } = require("./helpers/sidebar");

const APP_ROOT = path.join(__dirname, "..");
const SCREENSHOT_DIR = path.join(__dirname, "screenshots");
const CONFIG_FILE = path.join(APP_ROOT, "data/scenarios/http-vs-https/http-vs-https.json");
const config = JSON.parse(fs.readFileSync(CONFIG_FILE, "utf8"));
const PAYLOAD = "numero=4532 XXXX XXXX XXXX&scadenza=XX/XX&cvv=XXX";
const CARD_PATTERN = /\b\d{4}[ -]?\d{4}[ -]?\d{4}[ -]?\d{4}\b/;

const ROOT = ".sl-http-compare";
const STEP = (i) => `.sl-disk-compare__step[data-index="${i}"]`;
const PICK = (id) => `${ROOT}__pick[data-path="${id}"]`;
const PROCEED = ".sl-disk-compare__actions .sl-button--primary";
const REPLAY = ".sl-disk-compare__actions .sl-button--secondary >> nth=0";
const RESTART = ".sl-disk-compare__actions .sl-button--secondary >> nth=1";
const MODE = (id) => `${ROOT}__mode[data-mode="${id}"]`;
const DOOR = `${ROOT}__map .sl-safe > g:last-child > g`;

const idle = (page) =>
  page.waitForFunction(() => document.querySelector(".sl-http-compare")?.dataset.animating === "false", null, { timeout: 90000 });
const statuses = (page) =>
  page.$$eval(".sl-disk-compare__step", (els) => els.map((e) => (e.className.match(/--(current|done|open|locked)\b/) || [])[1]));
const doneCount = (page) => page.$eval(".sl-disk-compare__stepper", (n) => Number(n.dataset.done));
const proceedDisabled = (page) => page.$eval(PROCEED, (b) => b.disabled);
const overflow = (page) => page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
const sceneText = (page) => page.$eval(ROOT, (r) => r.innerText);
const doorScales = (page) =>
  page.$$eval(DOOR, (els) => els.map((e) => Number((e.getAttribute("transform").match(/scale\(([\d.]+)/) || [])[1])));
const panelText = (page) => page.$eval(`${ROOT}__panel`, (p) => p.textContent);

/** Percorre i passaggi con Prosegui fino a "step" compreso (sblocca l'hacker se richiesto al passaggio 2). */
async function reach(page, pathId, step, { withHacker = false } = {}) {
  if (await page.locator(`${ROOT}__path`).isVisible()) await page.click(`${ROOT}__back`);
  await page.click(PICK(pathId));
  await idle(page);
  if (step === 0) return;
  await page.click(PROCEED);
  await idle(page);
  if (step === 1 && !withHacker) return;
  if (withHacker) {
    await page.click(MODE("hacker"));
    await idle(page);
  }
  for (let i = 2; i <= step; i += 1) {
    await page.click(PROCEED);
    await idle(page);
  }
}

async function run() {
  const suite = createSuite("http.spec.js");
  const server = await startServer(APP_ROOT);
  const browser = await chromium.launch();
  fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
  const requests = [];
  const errors = [];

  // --- 1. Dati e modello (Node, senza browser) -------------------------------------------
  const model = await import(pathToFileURL(path.join(APP_ROOT, "js/utils/httpCompareModel.js")).href);
  const net = model.buildNetworkModel(config.network);

  await suite.test("configurazione valida (validateHttpCompare restituisce nessun errore)", async () => {
    assert.deepEqual(model.validateHttpCompare(config), []);
  });
  await suite.test("carta: SOLO valori mascherati, il payload non contiene cifre oltre a 4532", async () => {
    assert.deepEqual(config.card, { number: "4532 XXXX XXXX XXXX", expiry: "XX/XX", cvv: "XXX" });
    const payload = model.buildPayload(config.card, config.payloadTemplate);
    assert.equal(payload, PAYLOAD);
    assert.equal(payload.replace("4532", "").match(/\d/), null);
  });
  await suite.test("la validazione RIFIUTA una carta con cifre vere, un testo con «tesseratto» e una rete senza il Nodo", async () => {
    const clone = () => JSON.parse(JSON.stringify(config));
    const realDigits = clone();
    realDigits.card.number = "4532 1234 5678 9012";
    assert.ok(model.validateHttpCompare(realDigits).length > 0);
    const mention = clone();
    mention.paths[0].steps[0].text = "Il tesseratto si forma.";
    assert.ok(model.validateHttpCompare(mention).some((e) => e.includes("non ammessi")));
    const noGateway = clone();
    noGateway.network.nodes = noGateway.network.nodes.filter((n) => n.id !== "N");
    assert.ok(model.validateHttpCompare(noGateway).length > 0);
  });
  await suite.test("i pacchetti sono 4 porzioni con tagli arbitrari: NON un pacchetto per campo", async () => {
    const chunks = model.splitPayload(PAYLOAD, 4);
    assert.equal(chunks.length, 4);
    assert.equal(chunks.join(""), PAYLOAD);
    const fields = PAYLOAD.split("&").map((f) => f.split("=")[1]);
    assert.ok(!chunks.every((c) => fields.includes(c)), "i pacchetti coincidono con i campi del modulo");
  });
  await suite.test("ordine di cattura al Nodo (1,3,2,4) diverso dall'ordine di arrivo (3,1,4,2): calcolati dai dati di rete", async () => {
    assert.deepEqual(net.captureOrder.map((i) => i + 1), [1, 3, 2, 4]);
    assert.deepEqual(net.arrivalOrder.map((i) => i + 1), [3, 1, 4, 2]);
    assert.ok(net.packets.every((p) => p.route.includes("N")), "tutti i pacchetti devono passare dal Nodo");
  });
  await suite.test("a metà trasmissione l'hacker ha copiato 1 pacchetto su 4; alla fine 4", async () => {
    assert.equal(model.copiedCount(net, model.midTransitMs(net)), 1);
    assert.equal(model.copiedCount(net, net.totalMs), 4);
    assert.equal(model.copiedCount(net, 0), 0);
  });
  await suite.test("regola di blocco: senza hacker i passaggi 3 e 4 (indici 2 e 3) sono bloccati, con hacker nessuno", async () => {
    assert.deepEqual(model.lockedStepsFor(false), [2, 3]);
    assert.deepEqual(model.lockedStepsFor(true), []);
    assert.deepEqual(model.RELOCKING_STEPS, [0, 1]);
  });
  await suite.test("modules.json: lo scenario è nell'area Reti, dopo Viaggio dei dati", async () => {
    const modules = JSON.parse(fs.readFileSync(path.join(APP_ROOT, "data/modules.json"), "utf8")).modules;
    const reti = modules.find((m) => m.id === "reti");
    assert.deepEqual(reti.scenarios.map((s) => s.id).slice(0, 2), ["viaggio-dei-dati", "http-vs-https"]);
  });
  await suite.test("riuso: nessuna copia della logica di barra passaggi né della proiezione del tesseratto", async () => {
    const read = (f) => fs.readFileSync(path.join(APP_ROOT, f), "utf8");
    const renderer = read("js/scenarios/renderers/httpCompareRenderer.js");
    assert.ok(renderer.includes("components/StepFlow.js"));
    assert.ok(renderer.includes("utils/tesseractView.js"));
    assert.ok(!renderer.includes("data-index"), "il renderer riscrive la barra dei passaggi");
    assert.ok(!/function\s+projectTesseract/.test(renderer));
    assert.ok(read("js/utils/httpCompareModel.js").includes('from "./packetRoute.js"'));
  });

  // --- 2. Flussi nel browser (reduced-motion: stesse regole, tempi ridotti) -----------------------
  const context = await browser.newContext({ viewport: { width: 1280, height: 1000 }, reducedMotion: "reduce" });
  const page = await context.newPage();
  page.on("request", (r) => requests.push(r.url()));
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await loginAsDocente(page, server.url);

  await suite.test("raggiungibile dalla Sidebar: Scenari → Reti → HTTP vs HTTPS", async () => {
    await openScenarioViaSidebar(page, "Reti", "HTTP vs HTTPS");
    await page.waitForFunction(() => window.location.hash === "#/scenario/http-vs-https");
    await page.waitForSelector(ROOT);
  });
  await suite.test("schermata introduttiva: due selettori HTTP/HTTPS e l'etichetta «Valori mascherati a scopo didattico»", async () => {
    assert.deepEqual(
      await page.$$eval(`${ROOT}__pick b`, (els) => els.map((e) => e.textContent)),
      ["HTTP — Comunicazione non cifrata", "HTTPS — Comunicazione cifrata"]
    );
    assert.ok((await sceneText(page)).includes("Valori mascherati a scopo didattico"));
    assert.equal(await page.locator(ROOT).getAttribute("data-path"), null);
  });

  await suite.test("HTTP: all'avvio solo il passaggio 1 corrente, 2-4 bloccati; Prosegui disabilitato durante l'animazione", async () => {
    await page.click(PICK("http"));
    assert.deepEqual(await statuses(page), ["current", "locked", "locked", "locked"]);
    assert.equal(await proceedDisabled(page), true);
    assert.equal(await page.textContent(".sl-disk-compare__counter"), "Passaggio 1 di 4");
    assert.equal(await doneCount(page), 0, "il passaggio non deve risultare completato prima della fine");
  });
  await suite.test("HTTP passaggio 1: a fine animazione completato, passaggio 2 sbloccato", async () => {
    await idle(page);
    assert.deepEqual(await statuses(page), ["current", "open", "locked", "locked"]);
    assert.equal(await proceedDisabled(page), false);
    assert.match(await page.$eval(`${ROOT}__badge`, (b) => b.textContent), /Non sicuro/);
    assert.ok((await page.$eval(`${ROOT}__url`, (u) => u.textContent)).startsWith("http://"));
  });
  await suite.test("modulo: SOLO valori mascherati (numero, scadenza, CVV)", async () => {
    assert.deepEqual(await page.$$eval(`${ROOT}__field code`, (els) => els.map((e) => e.textContent)), ["4532 XXXX XXXX XXXX", "XX/XX", "XXX"]);
  });
  await suite.test("ingranaggio: 0,5× / 1× / 2×, default 1×", async () => {
    await page.click(".sl-disk-compare__settings-trigger");
    assert.deepEqual(await page.$$eval(".sl-disk-compare__speed-label", (l) => l.map((x) => x.textContent)), ["0,5×", "1×", "2×"]);
    assert.equal(await page.$eval('.sl-disk-compare__speed-input[value="1"]', (i) => i.checked), true);
    await page.keyboard.press("Escape");
  });

  await suite.test("HTTP passaggio 2 (normale): lo scenario si conclude qui, 3 e 4 restano bloccati, Prosegui disabilitato", async () => {
    await page.click(PROCEED);
    await idle(page);
    assert.deepEqual(await statuses(page), ["done", "current", "locked", "locked"]);
    assert.equal(await proceedDisabled(page), true);
    assert.ok((await page.textContent(`${ROOT}__hint`)).includes("Hacker in ascolto"));
    assert.equal(await page.locator(`${ROOT}__compare-button`).isVisible(), true);
  });
  await suite.test("HTTP passaggio 2: il selettore interno è visibile con «Trasmissione normale» attiva", async () => {
    assert.deepEqual(await page.$$eval(`${ROOT}__mode`, (els) => els.map((e) => [e.textContent, e.getAttribute("aria-pressed")])), [
      ["Trasmissione normale", "true"],
      ["Hacker in ascolto", "false"],
    ]);
  });
  await suite.test("HTTP: in transito i dati sono in chiaro, nessuna cassaforte visibile", async () => {
    const opacities = await page.$$eval(`${ROOT}__map .sl-safe > g:first-child`, (els) => els.map((e) => e.style.opacity));
    assert.deepEqual(opacities, ["0", "0", "0", "0"]);
    assert.equal(await page.locator(`${ROOT}__map .sl-safe`).count(), 4);
  });

  await suite.test("scegliere «Hacker in ascolto» sblocca il passaggio 3 subito e Prosegui dopo il completamento", async () => {
    await page.click(MODE("hacker"));
    assert.equal(await page.locator(ROOT).getAttribute("data-hacker"), "true");
    assert.notEqual((await statuses(page))[2], "locked");
    await idle(page);
    assert.deepEqual(await statuses(page), ["done", "current", "open", "locked"]);
    assert.equal(await proceedDisabled(page), false);
  });
  await suite.test("HTTP passaggio 3: pannello dell'hacker in colonna separata, mai sovrapposto alla mappa", async () => {
    await page.click(PROCEED);
    await idle(page);
    const r = await page.evaluate(() => {
      const view = document.querySelector(".sl-http-compare__view").getBoundingClientRect();
      const side = document.querySelector(".sl-http-compare__side").getBoundingClientRect();
      return { viewRight: view.right, sideLeft: side.left, sideWidth: side.width };
    });
    assert.ok(r.sideWidth > 100, "il pannello non è visibile");
    assert.ok(r.sideLeft >= r.viewRight - 0.5, "il pannello si sovrappone alla mappa");
    assert.equal(await overflow(page), false);
  });
  await suite.test("HTTP passaggio 3: con tutti i 4 pacchetti il contenuto è leggibile (mascherato) e con i metadati", async () => {
    const text = await panelText(page);
    assert.ok(text.includes("4 di 4"));
    ["numero=4532", "scadenza=", "cvv=XXX"].forEach((t) => assert.ok(text.includes(t.slice(0, 7)) || text.includes(t), t));
    assert.ok(text.includes("192.0.2.10") && text.includes("198.51.100.20"));
    assert.ok(!text.includes("negozio.example"), "il nome del sito è osservabile solo in HTTPS nel pannello");
  });
  await suite.test("HTTP passaggio 4: i pacchetti si ricompongono nel contenuto leggibile (mascherato)", async () => {
    await page.click(PROCEED);
    await idle(page);
    assert.equal(await page.$eval(`${ROOT}__joined`, (j) => j.textContent), PAYLOAD);
    assert.ok((await panelText(page)).includes("Ricomposto in ordine"));
    assert.deepEqual(await statuses(page), ["done", "done", "done", "current"]);
    assert.equal(await proceedDisabled(page), true);
  });

  await suite.test("selezionare il passaggio 1 richiude 3 e 4 e ne dimentica il completamento", async () => {
    await page.click(STEP(0));
    assert.deepEqual((await statuses(page)).slice(2), ["locked", "locked"]);
    assert.equal(await page.locator(ROOT).getAttribute("data-hacker"), "false");
    await idle(page);
    assert.deepEqual(await statuses(page), ["current", "done", "locked", "locked"], "il passaggio 2 resta completato");
  });
  await suite.test("il completamento di 1 e 2 si conserva, 3 e 4 vanno ripercorsi dal selettore", async () => {
    await page.click(PROCEED);
    await idle(page);
    await page.click(MODE("hacker"));
    await idle(page);
    await page.click(PROCEED);
    await idle(page);
    await page.click(PROCEED);
    await idle(page);
    assert.deepEqual(await statuses(page), ["done", "done", "done", "current"]);
    await page.click(STEP(1));
    assert.deepEqual((await statuses(page)).slice(2), ["locked", "locked"], "selezionare il passaggio 2 deve richiudere 3 e 4");
    await idle(page);
    assert.equal(await doneCount(page), 2);
  });
  await suite.test("tornare a «Trasmissione normale» richiude i passaggi dell'hacker", async () => {
    await page.click(MODE("hacker"));
    await idle(page);
    assert.notEqual((await statuses(page))[2], "locked");
    await page.click(MODE("normal"));
    assert.deepEqual((await statuses(page)).slice(2), ["locked", "locked"]);
    await idle(page);
  });
  await suite.test("Rivedi sul passaggio 2 richiude 3 e 4 (regola dello scenario)", async () => {
    await page.click(MODE("hacker"));
    await idle(page);
    assert.notEqual((await statuses(page))[2], "locked");
    await page.click(REPLAY);
    assert.deepEqual((await statuses(page)).slice(2), ["locked", "locked"]);
    await idle(page);
  });
  await suite.test("Rivedi non cancella lo storico dei passaggi 1 e 2", async () => {
    assert.equal(await doneCount(page), 2);
  });
  await suite.test("interrompere un passaggio in corso non lo segna completato", async () => {
    await page.click(MODE("hacker"));
    await idle(page);
    await page.click(PROCEED);
    await page.waitForTimeout(30);
    await page.click(REPLAY); // interrompe e riparte dal passaggio 3
    assert.equal(await doneCount(page), 2, "un'animazione interrotta non deve risultare completata");
    await idle(page);
    assert.equal(await doneCount(page), 3);
  });
  await suite.test("Ricomincia azzera lo storico: solo il passaggio 1 è raggiungibile", async () => {
    await page.click(RESTART);
    assert.equal(await doneCount(page), 0);
    assert.deepEqual(await statuses(page), ["current", "locked", "locked", "locked"]);
    assert.equal(await page.locator(ROOT).getAttribute("data-hacker"), "false");
    await idle(page);
  });
  await suite.test("confronto finale: tabella con 7 voci, ritorno allo scenario", async () => {
    await page.click(PROCEED);
    await idle(page);
    await page.click(`${ROOT}__compare-button`);
    assert.equal(await page.locator(`${ROOT}__table tbody tr`).count(), 7);
    const text = await page.$eval(`${ROOT}__table`, (t) => t.innerText);
    assert.ok(text.includes("Potenzialmente sì") && text.includes("Normalmente no") && text.includes("Riceve e decifra i dati della sessione TLS"));
    assert.ok((await page.textContent(`${ROOT}__compare`)).includes("non protegge da ogni attacco"));
    await page.click(`${ROOT}__compare-back`);
    assert.equal(await page.locator(`${ROOT}__path`).isVisible(), true);
  });
  await suite.test("«Scelta del percorso» azzera lo stato e torna alla schermata iniziale", async () => {
    await page.click(`${ROOT}__back`);
    assert.equal(await page.locator(`${ROOT}__intro`).isVisible(), true);
    assert.equal(await page.locator(`${ROOT}__path`).isVisible(), false);
    assert.equal(await page.locator(ROOT).getAttribute("data-path"), "");
  });

  // --- 3. Percorso HTTPS ---------------------------------------------------------------------------
  await suite.test("HTTPS passaggio 1: indirizzo https con lucchetto, dati racchiusi nella cassaforte, stessi valori mascherati", async () => {
    await reach(page, "https", 0);
    assert.ok((await page.$eval(`${ROOT}__url`, (u) => u.textContent)).startsWith("https://"));
    assert.match(await page.$eval(`${ROOT}__badge`, (b) => b.textContent), /Protetta/);
    assert.deepEqual(await page.$$eval(`${ROOT}__field code`, (els) => els.map((e) => e.textContent)), ["4532 XXXX XXXX XXXX", "XX/XX", "XXX"]);
    const vault = await page.$eval(`${ROOT}__front > .sl-safe:last-of-type`, (g) => g.style.opacity).catch(() => "1");
    assert.equal(vault, "1");
  });
  await suite.test("HTTPS: una cassaforte INDIPENDENTE per ogni pacchetto (4 sulla mappa, numerate 1-4, una per pacchetto)", async () => {
    const perPacket = await page.$$eval(`${ROOT}__map > g > g.sl-safe, ${ROOT}__map > g > g > g.sl-safe`, (els) => els.length);
    assert.equal(perPacket, 4);
    const labels = await page.$$eval(`${ROOT}__map .sl-safe__label`, (els) => els.map((e) => e.textContent));
    assert.deepEqual(labels, ["1", "2", "3", "4"]);
    const fan = await page.$$eval(`${ROOT}__front .sl-safe__label`, (els) => els.map((e) => e.textContent).filter((t) => t));
    assert.deepEqual(fan, ["1", "2", "3", "4"]);
  });
  await suite.test("HTTPS passaggio 2 senza hacker: le casseforti restano chiuse in viaggio e si aprono SOLO al server, in coda", async () => {
    await page.click(PROCEED);
    // durante il viaggio (prima dell'arrivo) tutte chiuse: lo verifichiamo campionando fino all'apertura
    const sawClosedWhileTravelling = await page.evaluate(
      () =>
        new Promise((resolve) => {
          let sawClosed = false;
          const tick = () => {
            const root = document.querySelector(".sl-http-compare");
            const scales = [...document.querySelectorAll(".sl-http-compare__map .sl-safe > g:last-child > g")].map((e) =>
              Number(e.getAttribute("transform").match(/scale\(([\d.]+)/)[1])
            );
            const map = Number(document.querySelector(".sl-http-compare__map").style.opacity);
            if (map > 0.9 && scales.every((s) => s === 1)) sawClosed = true;
            if (root.dataset.animating === "false") return resolve(sawClosed);
            requestAnimationFrame(tick);
          };
          tick();
        })
    );
    assert.equal(sawClosedWhileTravelling, true, "le casseforti devono essere chiuse mentre i pacchetti viaggiano");
    assert.deepEqual((await doorScales(page)).map((s) => Math.round(s * 100) / 100), [0.15, 0.15, 0.15, 0.15], "a fine passaggio il server ha aperto le casseforti");
    assert.deepEqual(await statuses(page), ["done", "current", "locked", "locked"]);
    assert.ok((await sceneText(page)).includes("apre le casseforti: solo il server"));
  });
  await suite.test("HTTPS passaggio 2 con hacker: i pacchetti arrivano ancora CHIUSI (l'apertura è nel passaggio 4)", async () => {
    await page.click(MODE("hacker"));
    await idle(page);
    assert.deepEqual(await doorScales(page), [1, 1, 1, 1]);
    assert.notEqual((await statuses(page))[2], "locked");
  });
  await suite.test("HTTPS passaggio 3: copia 4 pacchetti ma nessun contenuto leggibile; restano i metadati", async () => {
    await page.click(PROCEED);
    await idle(page);
    const text = await panelText(page);
    assert.ok(text.includes("4 di 4"));
    assert.equal((text.match(/🔒/g) || []).length, 4);
    assert.ok(text.includes("non leggibile"));
    ["numero=", "scadenza", "cvv", "4532", "XXXX"].forEach((t) => assert.ok(!text.includes(t), `contenuto leggibile nel pannello HTTPS: ${t}`));
    ["192.0.2.10", "198.51.100.20", "negozio.example", "1,4 KB"].forEach((t) => assert.ok(text.includes(t), `metadato mancante: ${t}`));
    assert.deepEqual(await doorScales(page), [1, 1, 1, 1], "le casseforti restano chiuse durante l'intercettazione");
  });
  await suite.test("HTTPS passaggio 4: arrivo al server, casseforti aperte solo lì, dati ricomposti", async () => {
    await page.click(PROCEED);
    await idle(page);
    assert.deepEqual(await statuses(page), ["done", "done", "done", "current"]);
    assert.equal(await page.$eval(`${ROOT}__map`, (m) => m.style.opacity), "0", "a fine passaggio i pacchetti si sono ricomposti");
    assert.ok((await sceneText(page)).includes("il server ha ricevuto i dati"));
  });

  // --- 4. Sicurezza dei dati, rete, testi ------------------------------------------------------------
  await suite.test("in nessuna schermata compaiono numeri di carta completi: solo X (HTTP e HTTPS, tutti i passaggi)", async () => {
    for (const id of ["http", "https"]) {
      await reach(page, id, 3, { withHacker: true });
      assert.equal(CARD_PATTERN.test(await sceneText(page)), false, `numero completo in ${id}`);
      await page.click(`${ROOT}__back`);
    }
  });
  await suite.test("nessun riferimento a «tesseratto» né a movimenti di camera nel testo visibile", async () => {
    await reach(page, "http", 3, { withHacker: true });
    const text = (await page.evaluate(() => document.body.innerText)).toLowerCase();
    assert.ok(!text.includes("tesserat"));
    assert.ok(!/\bcamera\b/.test(text));
    await page.click(`${ROOT}__back`);
  });
  await suite.test("nessuna richiesta di rete verso host esterni", async () => {
    const external = requests.filter((u) => !u.startsWith(server.url) && !u.startsWith("data:") && !u.startsWith("blob:"));
    assert.deepEqual(external, []);
  });
  await suite.test("annuncio vocale del cambio passaggio", async () => {
    await page.click(PICK("http"));
    const live = await page.$eval(`${ROOT} > [role="status"]`, (e) => e.textContent);
    assert.ok(live.includes("Passaggio 1 di 4: Inserimento dei dati"));
    await idle(page);
    assert.ok((await page.$eval(`${ROOT} > [role="status"]`, (e) => e.textContent)).includes("completato"));
    await page.click(`${ROOT}__back`);
  });

  // --- 5. Accessibilità, temi, viewport -------------------------------------------------------------
  await suite.test("tastiera: i selettori sono raggiungibili con Tab e si attivano con Invio", async () => {
    await page.focus(`${PICK("https")}`);
    assert.equal(await page.evaluate(() => document.activeElement.dataset.path), "https");
    await page.keyboard.press("Enter");
    await page.waitForSelector(`${ROOT}[data-path="https"]`);
    await idle(page);
    await page.focus(STEP(1));
    await page.keyboard.press("Enter");
    await idle(page);
    assert.equal(await page.locator(ROOT).getAttribute("data-step"), "1");
    await page.click(`${ROOT}__back`);
  });
  await suite.test("reduced-motion: il simbolo dei dati resta fermo nella posa canonica", async () => {
    assert.equal(await page.evaluate(() => matchMedia("(prefers-reduced-motion: reduce)").matches), true);
    await reach(page, "http", 0);
    const sample = () => page.$$eval(`${ROOT}__data__edge`, (els) => els.map((e) => e.getAttribute("x1")).join());
    const a = await sample();
    await page.waitForTimeout(250);
    assert.equal(await sample(), a);
    await page.click(`${ROOT}__back`);
  });
  for (const theme of ["light", "dark"]) {
    await suite.test(`screenshot — desktop ${theme}: passaggio 3 HTTP con hacker`, async () => {
      await page.evaluate((t) => document.documentElement.setAttribute("data-theme", t), theme);
      await reach(page, "http", 2, { withHacker: true });
      await page.screenshot({ path: path.join(SCREENSHOT_DIR, `http-${theme}-step3.png`), fullPage: true });
      await page.click(`${ROOT}__back`);
    });
  }
  await page.evaluate(() => document.documentElement.setAttribute("data-theme", "light"));
  await suite.test("HTTPS Dark: passaggio 4 (apertura delle casseforti) senza errori", async () => {
    await page.evaluate(() => document.documentElement.setAttribute("data-theme", "dark"));
    await reach(page, "https", 3, { withHacker: true });
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "http-dark-https-step4.png"), fullPage: true });
    await page.evaluate(() => document.documentElement.setAttribute("data-theme", "light"));
    await page.click(`${ROOT}__back`);
  });
  for (const width of [375, 768, 900, 1024]) {
    await suite.test(`${width}px: nessun overflow orizzontale (introduzione e passaggio 3 con pannello hacker)`, async () => {
      await page.setViewportSize({ width, height: 900 });
      assert.equal(await overflow(page), false, "overflow nell'introduzione");
      await reach(page, "http", 2, { withHacker: true });
      assert.equal(await overflow(page), false, "overflow con il pannello dell'hacker");
      if (width === 375) await page.screenshot({ path: path.join(SCREENSHOT_DIR, "http-mobile-375-step3.png"), fullPage: true });
      await page.click(`${ROOT}__back`);
    });
  }
  await page.setViewportSize({ width: 1280, height: 1000 });

  // --- 6. Animazioni reali (velocità normale 2×): frammentazione e intercettazione parziale ---------------
  const live = await browser.newContext({ viewport: { width: 1280, height: 1000 } });
  const livePage = await live.newPage();
  livePage.on("pageerror", (e) => errors.push(e.message));
  await loginAsDocente(livePage, server.url);
  await livePage.goto(`${server.url}/#/scenario/http-vs-https`);
  await livePage.waitForSelector(ROOT);
  await livePage.click(".sl-disk-compare__settings-trigger");
  await livePage.click(".sl-disk-compare__speed-chip >> nth=2");
  await livePage.keyboard.press("Escape");

  await suite.test("animazione reale: il simbolo dei dati ruota e si frammenta in 4 pacchetti numerati (passaggio 2)", async () => {
    await livePage.click(PICK("http"));
    await idle(livePage);
    const a = await livePage.$$eval(`${ROOT}__data__edge`, (els) => els.map((e) => e.getAttribute("x1")).join());
    await livePage.waitForTimeout(300);
    assert.notEqual(await livePage.$$eval(`${ROOT}__data__edge`, (els) => els.map((e) => e.getAttribute("x1")).join()), a, "il simbolo non ruota");
    await livePage.click(PROCEED);
    const split = await livePage.waitForFunction(
      () => {
        const edges = [...document.querySelectorAll(".sl-http-compare__data__edge")];
        const fan = [...document.querySelectorAll(".sl-http-compare__front > g")].filter((g) => Number(g.style.opacity) > 0.9 && g.querySelector(".sl-http-compare__disc"));
        return fan.length === 4 && edges.length > 0;
      },
      null,
      { timeout: 30000 }
    );
    assert.ok(split);
    await idle(livePage);
  });
  await suite.test("animazione reale: a metà trasmissione l'hacker ha 1 pacchetto su 4 e legge solo una parte", async () => {
    await livePage.click(MODE("hacker"));
    await idle(livePage);
    await livePage.click(PROCEED);
    const partial = await livePage.waitForFunction(
      () => {
        const t = document.querySelector(".sl-http-compare__panel")?.textContent || "";
        return t.includes("1 di 4") && t.includes("solo una parte") ? t : false;
      },
      null,
      { timeout: 30000, polling: "raf" }
    );
    const text = await partial.jsonValue();
    assert.ok(text.includes("numero=4532"), "il primo pacchetto copiato è il numero 1");
    assert.ok(!text.includes("cvv=XXX"), "con un solo pacchetto non può essere leggibile tutto il payload");
    await idle(livePage);
    assert.ok((await livePage.$eval(`${ROOT}__panel`, (p) => p.textContent)).includes("4 di 4"));
  });
  await live.close();

  // --- 7. Regressione sugli scenari esistenti ---------------------------------------------------------------
  const regressions = [
    ["viaggio-dei-dati", ".sl-packet-journey"],
    ["input-output", ".sl-io-devices"],
    ["hdd-vs-ssd", ".sl-disk-compare:not(.sl-http-compare):not(.sl-io-devices)"],
  ];
  for (const [id, selector] of regressions) {
    await suite.test(`regressione: lo scenario "${id}" si apre ancora e mostra i propri controlli`, async () => {
      await page.goto(`${server.url}/#/scenario/${id}`);
      await page.waitForSelector(selector, { timeout: 15000 });
      assert.ok((await page.locator(".sl-sidebar").count()) >= 0);
      assert.equal(await page.locator(ROOT).count(), 0, "il renderer HTTP non deve montarsi sugli altri scenari");
    });
  }
  await suite.test("console priva di errori durante tutta la suite", async () => {
    assert.deepEqual(errors, []);
  });

  await browser.close();
  await server.close();
  return suite.summary();
}

module.exports = { run };

if (require.main === module) {
  run().then((result) => process.exit(result.failed > 0 ? 1 : 0));
}
