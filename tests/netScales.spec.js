/**
 * netScales.spec.js — scenario «Le reti: dal personale al globale».
 * Verifica registrazione, sblocco dei passaggi, selettori di scala della WAN e assenza di richieste esterne.
 */
const assert = require("node:assert/strict");
const path = require("node:path");
const fs = require("node:fs");
const { chromium } = require("playwright");
const { startServer } = require("./helpers/server");
const { createSuite } = require("./helpers/testKit");
const { loginAsDocente } = require("./helpers/auth");

const APP_ROOT = path.join(__dirname, "..");
const LEVELS = ["Città", "Regione", "Nazione", "Continente", "Pianeta"];

async function run() {
  const suite = createSuite("netScales.spec.js");
  const server = await startServer(APP_ROOT);
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  const errors = [];
  const external = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  page.on("request", (r) => { if (!r.url().startsWith(server.url) && !r.url().startsWith("data:")) external.push(r.url()); });

  const next = page.locator(".sl-reti-actions").getByRole("button", { name: "Prosegui" });
  const restart = page.locator(".sl-reti-actions").getByRole("button", { name: "Ricomincia" });
  const level = (name) => page.locator(".sl-reti-ladder").getByRole("button", { name, exact: true });
  const caption = () => page.locator(".sl-reti-cap__t").textContent();
  const ready = () => page.waitForFunction(() => {
    const b = [...document.querySelectorAll(".sl-reti-actions button")].find((x) => x.textContent.includes("Prosegui"));
    return b && !b.disabled;
  }, null, { timeout: 90000 });

  await loginAsDocente(page, server.url);
  await page.goto(`${server.url}/#/scenario/le-reti`);
  await page.waitForSelector(".sl-reti-stage canvas");
  await page.getByRole("button", { name: /Impostazioni dell'animazione/ }).click();
  await page.locator(".sl-disk-compare__speed-input[value=\"2\"]").check({ force: true });
  await page.keyboard.press("Escape");

  await suite.test("all'avvio Prosegui è disabilitato e i selettori WAN sono nascosti", async () => {
    assert.equal(await next.isDisabled(), true);
    assert.equal(await page.locator(".sl-reti-ladder").isHidden(), true);
  });

  await suite.test("i primi tre passaggi si completano e si sbloccano in sequenza", async () => {
    for (let i = 0; i < 3; i += 1) { await ready(); await next.click(); }
    assert.equal(await page.locator(".sl-reti-step-title").textContent(), JSON.parse(fs.readFileSync(path.join(APP_ROOT, "data/scenarios/le-reti/content.json"), "utf8")).steps[3].title);
  });

  await suite.test("i cinque selettori sono pulsanti visibili e alti almeno 44px", async () => {
    for (const name of LEVELS) {
      assert.equal(await level(name).isVisible(), true, name);
      assert.ok((await level(name).boundingBox()).height >= 44, name);
    }
  });

  await suite.test("un selettore scelto durante la prima animazione prosegue fino al pianeta e sblocca", async () => {
    await level("Nazione").click();
    assert.equal(await level("Nazione").getAttribute("aria-pressed"), "true");
    await ready();
    assert.equal(await level("Pianeta").getAttribute("aria-pressed"), "true");
  });

  const expected = { Città: /Una città/, Regione: /Una regione/, Nazione: /La regione fa parte/, Continente: /Un continente/ };
  await suite.test("a passaggio concluso ogni selettore riporta alla propria animazione e resta lì", async () => {
    for (const [name, text] of Object.entries(expected)) {
      await level(name).click();
      assert.equal(await next.isDisabled(), true, `${name}: animazione in corso`);
      await ready();
      assert.equal(await level(name).getAttribute("aria-pressed"), "true", name);
      assert.match(await caption(), text);
      await page.screenshot({ path: path.join(__dirname, "screenshots", `reti-${LEVELS.indexOf(name)}.png`) });
    }
    await level("Pianeta").click();
    await ready();
    assert.match(await caption(), /senza un centro unico/);
    await page.screenshot({ path: path.join(__dirname, "screenshots", "reti-4.png") });
  });

  await suite.test("il riepilogo mostra quattro righe; Ricomincia azzera", async () => {
    await next.click();
    assert.equal(await page.locator(".sl-reti-table tbody tr").count(), 4);
    assert.equal(await page.locator(".sl-reti-ladder").isHidden(), true);
    await page.waitForTimeout(5000);
    await page.screenshot({ path: path.join(__dirname, "screenshots", "reti-riepilogo.png") });
    await restart.click();
    assert.equal(await next.isDisabled(), true);
    assert.match(await page.locator(".sl-reti-step-title").textContent(), /PAN/);
  });

  await suite.test("a 375px e in tema scuro nessuno scorrimento orizzontale", async () => {
    await page.setViewportSize({ width: 375, height: 800 });
    for (let i = 0; i < 3; i += 1) { await ready(); await next.click(); }
    await page.evaluate(() => document.documentElement.setAttribute("data-theme", "dark"));
    await level("Continente").click();
    await page.waitForTimeout(3000);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth), false);
    await page.locator(".sl-reti-stage").screenshot({ path: path.join(__dirname, "screenshots", "reti-375.png") });
  });

  await suite.test("uscendo dallo scenario non restano errori né richieste esterne", async () => {
    await page.goto(`${server.url}/#/home`);
    await page.waitForTimeout(500);
    assert.deepEqual(errors, []);
    assert.deepEqual(external, []);
  });

  await browser.close();
  await server.close();
  return suite.summary();
}

module.exports = { run };
if (require.main === module) run().then((r) => process.exit(r.failed ? 1 : 0));
