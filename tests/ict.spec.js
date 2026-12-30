/** ict.spec.js — scenario ICT: due percorsi, sblocco, indipendenza, definizione ICT/TIC, rete, layout. */
const assert = require("node:assert/strict");
const path = require("node:path");
const fs = require("node:fs");
const { chromium } = require("playwright");
const { startServer } = require("./helpers/server");
const { createSuite } = require("./helpers/testKit");
const { loginAsDocente } = require("./helpers/auth");

async function run() {
  const suite = createSuite("ict.spec.js");
  const server = await startServer(path.join(__dirname, ".."));
  const browser = await chromium.launch();
  const shots = path.join(__dirname, "screenshots");
  fs.mkdirSync(shots, { recursive: true });
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: "reduce" });
  const page = await context.newPage();
  const errors = [];
  const external = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("request", (r) => !r.url().startsWith(server.url) && external.push(r.url()));
  await loginAsDocente(page, server.url);
  await page.goto(`${server.url}/#/scenario/ict`);
  await page.waitForSelector(".sl-ict canvas");

  const panel = (i) => page.locator(".sl-ict__panel").nth(i);
  const select = (name) => page.getByRole("button", { name }).click();
  const settled = (i) => panel(i).locator("nav[data-animating='false']").waitFor({ timeout: 90000 });
  const next = (i) => panel(i).getByRole("button", { name: "Prosegui" }).click();
  const counter = (i, text) => panel(i).getByText(text).waitFor();

  await suite.test("all'avvio: passaggio 1 di 6 e solo il primo selezionabile", async () => {
    await counter(0, "Passaggio 1 di 6");
    assert.equal(await panel(0).locator("[aria-disabled='true']").count() > 0, true);
  });
  await suite.test("percorso 1: passaggi 1-3 completati", async () => {
    for (let i = 0; i < 2; i += 1) { await settled(0); await next(0); }
    await settled(0);
    await counter(0, "Passaggio 3 di 6");
  });
  await suite.test("percorso 2: tre passaggi, ICT e TIC alla fine del terzo", async () => {
    await select("Foto con app di messaggistica");
    await counter(1, "Passaggio 1 di 3");
    for (let i = 0; i < 2; i += 1) { await settled(1); await next(1); }
    await settled(1);
    const definition = await panel(1).locator(".sl-ict__definition").innerText();
    assert.match(definition, /Information and Communication Technology/);
    assert.match(definition, /TIC \(Tecnologie dell'Informazione e della Comunicazione\)/);
    assert.doesNotMatch(await page.locator(".sl-ict").innerText(), /whatsapp/i);
    await page.screenshot({ path: path.join(shots, "ict-percorso2.png"), fullPage: true });
  });
  await suite.test("il percorso 1 conserva il proprio avanzamento", async () => {
    await select("Il bip alla cassa");
    await counter(0, "Passaggio 3 di 6");
  });
  await suite.test("percorso 1: fino al passaggio 6", async () => {
    for (let i = 3; i < 6; i += 1) { await settled(0); await next(0); }
    await settled(0);
    await counter(0, "Passaggio 6 di 6");
    assert.equal(await panel(0).locator(".sl-ict__definition").isVisible(), true);
  });
  await suite.test("Ricomincia azzera solo il percorso corrente", async () => {
    await panel(0).getByRole("button", { name: "Ricomincia" }).click();
    await counter(0, "Passaggio 1 di 6");
    await select("Foto con app di messaggistica");
    await counter(1, "Passaggio 3 di 3");
  });
  await suite.test("375px in tema scuro senza scorrimento orizzontale", async () => {
    await page.setViewportSize({ width: 375, height: 800 });
    await page.evaluate(() => document.documentElement.setAttribute("data-theme", "dark"));
    await select("Il bip alla cassa");
    await settled(0);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true);
    await page.screenshot({ path: path.join(shots, "ict-dark-375.png"), fullPage: true });
  });
  await suite.test("uscita durante l'animazione: nessun errore e nessuna richiesta esterna", async () => {
    await panel(0).getByRole("button", { name: "Rivedi" }).click();
    await page.goto(`${server.url}/#/home`);
    await page.waitForSelector(".sl-ict", { state: "detached" });
    await page.waitForTimeout(500);
    assert.deepEqual(errors, []);
    assert.deepEqual(external, []);
  });

  await browser.close();
  await server.close();
  return suite.summary();
}

module.exports = { run };
if (require.main === module) run().then((r) => process.exit(r.failed > 0 ? 1 : 0));
