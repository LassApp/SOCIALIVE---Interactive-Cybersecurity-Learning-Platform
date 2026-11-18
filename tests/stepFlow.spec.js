/**
 * stepFlow.spec.js
 * -----------------------------------------------------------------------
 * Test del componente condiviso js/components/StepFlow.js (barra passaggi
 * con sblocco, Prosegui/Rivedi/Ricomincia, ingranaggio). Usa la pagina di
 * prova tests/harness/stepflow.html: nessun login, nessuno scenario —
 * verifica il componente isolato con il CSS reale.
 */
const assert = require("node:assert/strict");
const path = require("node:path");
const { chromium } = require("playwright");
const { startServer } = require("./helpers/server");
const { createSuite } = require("./helpers/testKit");

const APP_ROOT = path.join(__dirname, "..");
const STEP = (i) => `.sl-disk-compare__step[data-index="${i}"]`;

async function run() {
  const suite = createSuite("stepFlow.spec.js");
  const server = await startServer(APP_ROOT);
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1000, height: 700 } });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.goto(`${server.url}/tests/harness/stepflow.html`);
  await page.waitForSelector(".sl-disk-compare__stepper");

  const cls = (i) => page.$eval(STEP(i), (e) => e.className);
  const state = () => page.evaluate(() => window.flow.getState());
  const proceedDisabled = () => page.$eval(".sl-disk-compare__actions .sl-button--primary", (b) => b.disabled);

  await suite.test("all'avvio solo il passaggio 1 è corrente, gli altri sono bloccati (aria-disabled + lucchetto)", async () => {
    assert.match(await cls(0), /--current/);
    for (const i of [1, 2, 3]) {
      assert.match(await cls(i), /--locked/);
      assert.equal(await page.getAttribute(STEP(i), "aria-disabled"), "true");
      assert.equal(await page.locator(`${STEP(i)} svg`).count(), 1, "manca l'icona lucchetto");
    }
    assert.equal(await page.textContent(".sl-disk-compare__counter"), "Passaggio 1 di 4");
  });

  await suite.test("Prosegui disabilitato finché il passaggio corrente non è completato", async () => {
    assert.equal(await proceedDisabled(), true);
  });

  await suite.test("begin(): Prosegui disabilitato durante l'animazione, con il titolo 'Attendi…'", async () => {
    await page.evaluate(() => window.flow.begin(0));
    assert.equal(await proceedDisabled(), true);
    assert.equal(await page.$eval(".sl-disk-compare__actions .sl-button--primary", (b) => b.title), "Attendi la fine dell'animazione");
  });

  await suite.test("interrupt(): il passaggio NON risulta completato e il successivo resta bloccato", async () => {
    await page.evaluate(() => window.flow.interrupt());
    assert.deepEqual((await state()).done, []);
    assert.match(await cls(1), /--locked/);
    assert.equal(await proceedDisabled(), true);
  });

  await suite.test("complete(0): spunta sul passaggio 1, passaggio 2 sbloccato, Prosegui abilitato", async () => {
    await page.evaluate(() => { window.flow.begin(0); window.flow.complete(0); });
    assert.match(await cls(0), /--done/);
    assert.match(await cls(1), /--open/);
    assert.match(await cls(2), /--locked/);
    assert.equal(await proceedDisabled(), false);
  });

  await suite.test("click su un passaggio bloccato: nessun evento; su uno sbloccato: sl:step-select", async () => {
    await page.evaluate(() => (window.eventLog.length = 0));
    await page.click(STEP(2), { force: true });
    assert.equal(await page.evaluate(() => window.eventLog.length), 0);
    await page.click(STEP(1));
    assert.deepEqual(await page.evaluate(() => window.eventLog), [{ name: "sl:step-select", detail: { index: 1 } }]);
  });

  await suite.test("Prosegui / Rivedi / Ricomincia emettono gli eventi con l'indice atteso", async () => {
    await page.evaluate(() => (window.eventLog.length = 0));
    await page.click(".sl-disk-compare__actions .sl-button--primary");
    await page.click(".sl-disk-compare__actions .sl-button--secondary >> nth=0");
    await page.click(".sl-disk-compare__actions .sl-button--secondary >> nth=1");
    assert.deepEqual(await page.evaluate(() => window.eventLog), [
      { name: "sl:step-proceed", detail: { index: 1 } },
      { name: "sl:step-replay", detail: { index: 0 } },
      { name: "sl:step-restart", detail: {} },
    ]);
  });

  await suite.test("lockedSteps: i blocchi del consumatore vincono sullo storico e disabilitano Prosegui", async () => {
    await page.evaluate(() => { window.flow.complete(1); window.flow.complete(2); window.flow.update({ lockedSteps: [2, 3] }); });
    assert.match(await cls(2), /--locked/);
    assert.match(await cls(3), /--locked/);
    await page.evaluate(() => window.flow.begin(1) || window.flow.complete(1));
    assert.equal(await proceedDisabled(), true, "Prosegui deve restare disabilitato se il successivo è bloccato dal consumatore");
    assert.equal(await page.$eval(".sl-disk-compare__actions .sl-button--primary", (b) => b.title), "Completa prima il passaggio precedente");
  });

  await suite.test("sbloccando i passaggi il completamento precedente è conservato; clearDone() lo dimentica", async () => {
    await page.evaluate(() => window.flow.update({ lockedSteps: [] }));
    assert.match(await cls(2), /--done/);
    await page.evaluate(() => { window.flow.update({ lockedSteps: [2, 3] }); window.flow.clearDone([2, 3]); window.flow.update({ lockedSteps: [] }); });
    assert.deepEqual((await state()).done.sort(), [0, 1]);
    assert.match(await cls(2), /--open/);
  });

  await suite.test("ingranaggio: apre il pannello, 0.5x/1x/2x (default 1x), emette sl:speed-change", async () => {
    assert.equal(await page.getAttribute(".sl-disk-compare__settings-trigger", "aria-expanded"), "false");
    await page.click(".sl-disk-compare__settings-trigger");
    assert.equal(await page.getAttribute(".sl-disk-compare__settings-trigger", "aria-expanded"), "true");
    assert.deepEqual(await page.$$eval(".sl-disk-compare__speed-label", (l) => l.map((x) => x.textContent)), ["0.5x", "1x", "2x"]);
    assert.equal(await page.$eval('.sl-disk-compare__speed-input[value="1"]', (i) => i.checked), true);
    await page.evaluate(() => (window.eventLog.length = 0));
    await page.click(".sl-disk-compare__speed-chip >> nth=2");
    assert.deepEqual(await page.evaluate(() => window.eventLog), [{ name: "sl:speed-change", detail: { speed: 2 } }]);
    assert.equal(await page.evaluate(() => window.flow.getSpeed()), 2);
  });

  await suite.test("Escape chiude il pannello e riporta il focus sull'ingranaggio", async () => {
    await page.keyboard.press("Escape");
    assert.equal(await page.$eval(".sl-disk-compare__settings-panel", (p) => p.hidden), true);
    assert.equal(await page.evaluate(() => document.activeElement.classList.contains("sl-disk-compare__settings-trigger")), true);
  });

  await suite.test("reset(): storico azzerato, solo il passaggio 1 corrente", async () => {
    await page.evaluate(() => window.flow.reset());
    assert.deepEqual((await state()).done, []);
    assert.match(await cls(0), /--current/);
    assert.match(await cls(1), /--locked/);
  });

  await suite.test("stati distinguibili anche senza colore: spunta (svg) sui completati, lucchetto (svg) sui bloccati", async () => {
    await page.evaluate(() => { window.flow.begin(0); window.flow.complete(0); window.flow.begin(1); });
    assert.equal(await page.locator(`${STEP(0)} .sl-disk-compare__step-icon svg`).count(), 1);
    assert.equal(await page.locator(`${STEP(3)} .sl-disk-compare__step-icon svg`).count(), 1);
    assert.equal(await page.getAttribute(STEP(1), "aria-current"), "step");
  });

  await suite.test("console priva di errori", async () => {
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
