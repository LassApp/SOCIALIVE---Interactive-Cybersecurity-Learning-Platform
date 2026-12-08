/**
 * io.spec.js
 * -----------------------------------------------------------------------
 * Scenario "Dispositivi di input e output" (type "io-devices", area
 * Computer Essentials), in quattro parti:
 *   1. DATI e MODELLO (io.json, modules.json, ioModel.js): rete di
 *      sicurezza contro un JSON modificato a mano — numeri ASCII e bit di
 *      CIAO RICALCOLATI qui in modo indipendente, ordine dei colori, nessun
 *      riferimento al tesseratto nei testi per lo studente, nessun marchio
 *      reale, riuso (e non duplicazione) della geometria del tesseratto.
 *   2. RENDERER con movimento ridotto (tempi ÷10, stesse regole): percorso
 *      reale dalla Sidebar, i 5 passaggi di entrambe le varianti, coerenza
 *      dei colori lettera/numero/bit, barra dei passaggi e regole di
 *      sblocco, Prosegui/Rivedi/Ricomincia, cambio variante senza residui,
 *      velocità, tastiera, tema Light/Dark, 375px e 768-1024px.
 *   3. MOVIMENTO PIENO (velocità 2x): Prosegui bloccato durante
 *      l'animazione, interruzione pulita di un passaggio, rotazione del dato.
 *   4. DEGRADO, SMONTAGGIO, RICHIESTE ESTERNE.
 */
const assert = require("node:assert/strict");
const path = require("node:path");
const fs = require("node:fs");
const { chromium } = require("playwright");
const { startServer } = require("./helpers/server");
const { createSuite } = require("./helpers/testKit");
const { loginAsDocente } = require("./helpers/auth");
const { openScenarioViaSidebar } = require("./helpers/sidebar");

const APP_ROOT = path.join(__dirname, "..");
const SCREENSHOT_DIR = path.join(__dirname, "screenshots");
const DATA_DIR = path.join(APP_ROOT, "data", "scenarios", "input-output");
const SEL = {
  root: ".sl-io-devices",
  step: (i) => `.sl-disk-compare__step[data-index="${i}"]`,
  proceed: ".sl-disk-compare__actions .sl-button--primary",
  replay: ".sl-disk-compare__actions .sl-button--secondary >> nth=0",
  restart: ".sl-disk-compare__actions .sl-button--secondary >> nth=1",
  variant: (i) => `.sl-disk-compare__scenario-button >> nth=${i}`,
  settings: ".sl-disk-compare__settings-trigger",
  pieces: ".sl-io-devices__piece",
};
const io = JSON.parse(fs.readFileSync(path.join(DATA_DIR, "io.json"), "utf8"));
const WORD = ["C", "I", "A", "O"];
const COLORS = ["primary", "warning", "success", "error"];
const BRANDS = ["whatsapp", "telegram", "messenger", "instagram", "signal", "imessage", "viber", "wechat", "snapchat", "tiktok"];

const attr = (page, name) => page.locator(SEL.root).getAttribute(name);
const idle = (page, timeout = 30000) =>
  page.waitForFunction(() => document.querySelector(".sl-io-devices")?.dataset.animating === "false", null, { timeout });
async function openScenario(page, baseUrl) {
  await loginAsDocente(page, baseUrl);
  await openScenarioViaSidebar(page, "Computer Essentials", "Dispositivi di input e output");
  await page.waitForSelector(SEL.root);
}
async function advanceTo(page, step) {
  for (let i = 0; i < step; i += 1) {
    await idle(page);
    await page.click(SEL.proceed);
  }
  await idle(page);
}
const pieceTexts = (page) => page.$$eval(SEL.pieces, (els) => els.map((e) => e.innerText.replace(/\s+/g, " ").trim()));
const pieceColors = (page) => page.$$eval(SEL.pieces, (els) => els.map((e) => e.style.getPropertyValue("--c")));
const chipColors = (page, scope) => page.$$eval(`${scope} .sl-io-devices__chip`, (els) => els.map((e) => e.style.getPropertyValue("--c")));
const overflow = (page) => page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);

function allStrings(node, out = []) {
  if (typeof node === "string") out.push(node);
  else if (node && typeof node === "object") Object.values(node).forEach((v) => allStrings(v, out));
  return out;
}

async function run() {
  const suite = createSuite("io.spec.js");
  const server = await startServer(APP_ROOT);
  const browser = await chromium.launch();
  fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
  const requests = [];

  // --- 1. Dati e modello ---------------------------------------------------------------
  await suite.test("io.json: numeri ASCII e bit di CIAO ricalcolati in modo indipendente", async () => {
    assert.deepEqual(io.letters.map((l) => l.char), WORD);
    io.letters.forEach((l) => {
      assert.equal(l.ascii, l.char.charCodeAt(0));
      assert.equal(l.bits, l.ascii.toString(2).padStart(8, "0"));
      assert.equal(l.bits.length, 8);
    });
    assert.deepEqual(io.letters.map((l) => l.ascii), [67, 73, 65, 79]);
    assert.deepEqual(io.letters.map((l) => l.bits), ["01000011", "01001001", "01000001", "01001111"]);
  });
  await suite.test("io.json: C, I, A, O = primo, secondo, terzo, quarto colore (stesso ordine dei pacchetti)", async () => {
    assert.deepEqual(io.letters.map((l) => l.color), COLORS);
    assert.equal(new Set(io.letters.map((l) => l.pattern)).size, 4, "ogni lettera deve avere una trama diversa");
  });
  await suite.test("testi per lo studente: nessun riferimento al tesseratto, nessun marchio reale", async () => {
    const text = allStrings(io).join(" ").toLowerCase();
    assert.ok(!text.includes("tesserat"), "trovato un riferimento al tesseratto nei testi");
    BRANDS.forEach((brand) => assert.ok(!text.includes(brand), `marchio reale nei testi: ${brand}`));
  });
  await suite.test("modules.json: lo scenario è nell'area Computer Essentials, accanto a HDD vs SSD", async () => {
    const modules = JSON.parse(fs.readFileSync(path.join(APP_ROOT, "data", "modules.json"), "utf8")).modules;
    const area = modules.find((m) => m.id === "computer-essentials");
    assert.deepEqual(area.scenarios.map((s) => s.id).slice(0, 2), ["hdd-vs-ssd", "input-output"]);
  });
  await suite.test("riuso: la proiezione del tesseratto vive in un solo file e il disegno la importa", async () => {
    const read = (f) => fs.readFileSync(path.join(APP_ROOT, f), "utf8");
    assert.ok(read("js/utils/tesseractView.js").includes('from "./tesseract.js"'));
    assert.ok(read("js/scenarios/renderers/ioDevicesRenderer.js").includes('utils/tesseract.js"'));
    ["js/utils/tesseractView.js", "js/scenarios/renderers/ioDevicesRenderer.js"].forEach((f) =>
      assert.ok(!/function\s+projectTesseract/.test(read(f)), `${f} ridefinisce la proiezione`)
    );
  });

  const modelPage = await (await browser.newContext()).newPage();
  await modelPage.goto(`${server.url}/index.html`);
  const model = (fn, arg) =>
    modelPage.evaluate(async ({ fnSrc, arg: a }) => {
      const m = await import("/js/utils/ioModel.js");
      return new Function("m", "a", `return (${fnSrc})(m, a);`)(m, a);
    }, { fnSrc: fn.toString(), arg });
  await suite.test("ioModel: validateIoConfig accetta il file reale", async () => {
    assert.equal(await model((m, a) => m.validateIoConfig(a).word, io), "CIAO");
  });
  await suite.test("ioModel: rifiuta bit sbagliati, ordine dei colori cambiato e passaggi mancanti", async () => {
    const bad = (mut) => {
      const copy = JSON.parse(JSON.stringify(io));
      mut(copy);
      return copy;
    };
    const rejects = (cfg) => model((m, a) => { try { m.validateIoConfig(a); return false; } catch (e) { return String(e.message); } }, cfg);
    assert.match(await rejects(bad((c) => { c.letters[0].bits = "01000010"; })), /ASCII|bit/);
    assert.match(await rejects(bad((c) => { c.letters[0].color = "error"; c.letters[3].color = "primary"; })), /colore/);
    assert.match(await rejects(bad((c) => { c.variants[0].steps.pop(); })), /passaggi/);
    assert.match(await rejects(bad((c) => { delete c.variants[1].app; })), /app/);
  });
  await suite.test("ioModel: verifyLetters e fillTemplate", async () => {
    assert.equal(await model((m, a) => m.verifyLetters(a), io.letters), true);
    assert.equal(await model((m) => m.fillTemplate("{a}-{b}", { a: 1 }), null), "1-{b}");
  });
  await modelPage.context().close();

  // --- 2. Renderer, movimento ridotto -----------------------------------------------------
  {
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: "reduce" });
    const page = await context.newPage();
    const pageErrors = [];
    page.on("pageerror", (e) => pageErrors.push(e.message));
    page.on("request", (r) => requests.push(r.url()));
    await openScenario(page, server.url);

    await suite.test("percorso reale dalla Sidebar: h1, area, selettore con 'Tastiera' selezionata", async () => {
      assert.equal(await page.locator("h1").first().textContent(), "Dispositivi di input e output");
      assert.equal((await page.locator(".sl-disk-compare__title-block .sl-badge").textContent()).trim(), "Computer Essentials");
      assert.deepEqual(await page.locator(".sl-disk-compare__scenario-button").allTextContents(), ["Tastiera", "Mobile"]);
      assert.equal(await page.locator(SEL.variant(0)).getAttribute("aria-pressed"), "true");
      assert.equal(await page.locator(SEL.variant(1)).getAttribute("aria-pressed"), "false");
      assert.equal(await attr(page, "data-variant"), "keyboard");
    });
    await suite.test("barra: all'avvio solo il passaggio 1; gli altri bloccati con lucchetto e testo", async () => {
      assert.equal(await page.locator(".sl-disk-compare__counter").textContent(), "Passaggio 1 di 5");
      assert.equal(await page.locator(SEL.step(0)).getAttribute("aria-current"), "step");
      for (let i = 1; i < 5; i += 1) {
        const step = page.locator(SEL.step(i));
        assert.equal(await step.getAttribute("aria-disabled"), "true");
        assert.equal(await step.getAttribute("title"), "Completa prima il passaggio precedente");
        assert.equal(await step.locator("svg").count(), 1, "manca il lucchetto");
      }
    });
    await suite.test("Prosegui è disabilitato durante l'animazione e si riattiva da solo", async () => {
      // Letture nello stesso istante del click (sincrone): con il movimento ridotto l'animazione dura meno di un secondo.
      const during = await page.evaluate((sel) => {
        document.querySelector(sel.restart).click();
        return { animating: document.querySelector(sel.root).dataset.animating, disabled: document.querySelector(sel.proceed).disabled };
      }, { restart: ".sl-disk-compare__actions .sl-button--secondary:last-child", root: SEL.root, proceed: ".sl-disk-compare__actions .sl-button--primary" });
      assert.deepEqual(during, { animating: "true", disabled: true });
      await idle(page);
      assert.equal(await page.locator(SEL.proceed).isDisabled(), false);
      assert.equal(await attr(page, "data-done"), "1");
    });
    await suite.test("passaggio 1 completato: spunta sul passaggio 1, sblocco del 2, testo spiegato senza gergo", async () => {
      assert.equal(await page.locator(`${SEL.step(0)} svg`).count(), 1, "manca la spunta");
      assert.equal(await page.locator(SEL.step(1)).getAttribute("aria-disabled"), null);
      assert.equal(await page.locator(SEL.step(2)).getAttribute("aria-disabled"), "true");
      assert.equal((await page.locator(".sl-disk-compare__text").textContent()).trim(), io.variants[0].steps[0].text);
    });
    await suite.test("passaggio 1: tutte e 4 le parti del dato si sono composte (4 gruppi, 32 spigoli)", async () => {
      assert.equal(await page.locator(".sl-io-devices-tess__part").count(), 4);
      assert.equal(await page.locator(".sl-io-devices-tess__edge").count(), 32);
      const opacities = await page.$$eval(".sl-io-devices-tess__part", (els) => els.map((e) => e.style.opacity));
      assert.deepEqual(opacities, ["1", "1", "1", "1"]);
      const strokes = await page.$$eval(".sl-io-devices-tess__edge", (els) => els.map((e) => e.style.stroke));
      COLORS.forEach((c, k) => assert.ok(strokes[k * 8].includes(`--sl-color-${c}-500`), `parte ${k + 1} non usa il token ${c}`));
    });

    await suite.test("passaggio 2: la CPU riceve il dato; testo e titolo dal JSON", async () => {
      await page.click(SEL.proceed);
      await idle(page);
      assert.equal(await attr(page, "data-step"), "1");
      assert.equal((await page.locator(".sl-disk-compare__card-title").textContent()).trim(), "Passaggio 2 di 5: Elaborazione");
      assert.equal((await page.locator(".sl-disk-compare__text").textContent()).trim(), io.variants[0].steps[1].text);
      assert.equal(await page.locator(".sl-io-devices__cpu.is-active").count(), 1);
    });
    await suite.test("passaggio 3: ASCII decimale corretto (C=67, I=73, A=65, O=79), colori delle lettere nell'ordine", async () => {
      await page.click(SEL.proceed);
      await idle(page);
      assert.deepEqual(await pieceTexts(page), ["C = 67", "I = 73", "A = 65", "O = 79"]);
      assert.deepEqual(await pieceColors(page), COLORS.map((c) => `var(--sl-color-${c}-500)`));
    });
    await suite.test("passaggio 4: binario a 8 bit corretto, stessi colori del passaggio 3", async () => {
      await page.click(SEL.proceed);
      await idle(page);
      const bits = await page.locator(".sl-io-devices__bits").allTextContents();
      assert.deepEqual(bits, ["01000011", "01001001", "01000001", "01001111"]);
      bits.forEach((b, i) => assert.equal(parseInt(b, 2), io.letters[i].ascii));
      assert.deepEqual(await pieceColors(page), COLORS.map((c) => `var(--sl-color-${c}-500)`));
      assert.deepEqual(await pieceTexts(page), ["C = 67 01000011", "I = 73 01001001", "A = 65 01000001", "O = 79 01001111"]);
    });
    await suite.test("passaggio 5: il monitor mostra CIAO con gli stessi 4 colori; Prosegui disabilitato all'ultimo", async () => {
      await page.click(SEL.proceed);
      await idle(page);
      assert.deepEqual(await page.locator(".sl-io-devices__scr .sl-io-devices__chip").allTextContents(), WORD);
      assert.deepEqual(await chipColors(page, ".sl-io-devices__scr"), COLORS.map((c) => `var(--sl-color-${c}-500)`));
      assert.equal(await page.locator(SEL.proceed).isDisabled(), true);
      assert.equal(await attr(page, "data-done"), "5");
      const texts = await page.locator(".sl-io-devices__piece").evaluateAll((els) => els.map((e) => getComputedStyle(e).opacity));
      assert.ok(texts.every((o) => o === "0"), "restano carte visibili sulla scena finale");
    });
    await suite.test("nessun riferimento al tesseratto nel testo visibile in nessun passaggio", async () => {
      const body = (await page.evaluate(() => document.body.innerText)).toLowerCase();
      assert.ok(!body.includes("tesserat"));
    });

    await suite.test("salto indietro: dal 5 si può aprire il 2; il 3, già sbloccato, resta accessibile", async () => {
      await page.click(SEL.step(1));
      assert.equal(await attr(page, "data-step"), "1");
      assert.equal(await page.locator(SEL.step(2)).getAttribute("aria-disabled"), null);
      assert.equal(await page.locator(SEL.step(4)).getAttribute("aria-disabled"), null);
      assert.equal(await attr(page, "data-done"), "5", "tornare indietro non deve cancellare lo storico");
    });
    await suite.test("stato = fine del passaggio precedente: aprire il 3 mostra la CPU, non il dato scomposto", async () => {
      const opacities = await page.evaluate((i) => {
        document.querySelector(`.sl-disk-compare__step[data-index="${i}"]`).click();
        return [...document.querySelectorAll(".sl-io-devices__piece")].map((e) => e.style.opacity);
      }, 2);
      assert.ok(opacities.every((o) => o === "0"), "all'avvio del 3 le carte non devono essere già visibili");
      await idle(page);
    });
    await suite.test("dopo aver rivisto un passaggio, Prosegui porta al successivo senza ripetere gli altri", async () => {
      await page.click(SEL.step(1));
      await idle(page);
      await page.click(SEL.proceed);
      assert.equal(await attr(page, "data-step"), "2");
      await idle(page);
      assert.equal(await attr(page, "data-done"), "5");
    });
    await suite.test("Rivedi riproduce il passaggio corrente senza toccare lo storico", async () => {
      await page.click(SEL.replay);
      assert.equal(await attr(page, "data-animating"), "true");
      assert.equal(await attr(page, "data-step"), "2");
      assert.equal(await attr(page, "data-done"), "5");
      await idle(page);
    });
    await suite.test("Ricomincia: torna al passaggio 1, storico azzerato, monitor vuoto, passaggi bloccati", async () => {
      await page.click(SEL.restart);
      assert.equal(await attr(page, "data-step"), "0");
      assert.equal(await attr(page, "data-done"), "0");
      assert.equal(await page.locator(".sl-io-devices__scr .sl-io-devices__chip").count(), 0);
      assert.equal(await page.locator(SEL.step(1)).getAttribute("aria-disabled"), "true");
      await idle(page);
    });

    await suite.test("velocità: 0.5x / 1x / 2x, default 1x; cambiare velocità non cambia il risultato", async () => {
      await page.click(SEL.settings);
      assert.deepEqual(await page.locator(".sl-disk-compare__speed-label").allTextContents(), ["0.5x", "1x", "2x"]);
      assert.equal(await page.locator('input[value="1"]').isChecked(), true);
      await page.locator(".sl-disk-compare__speed-chip", { hasText: "2x" }).click();
      assert.equal(await attr(page, "data-speed"), "2");
      await page.click(SEL.proceed);
      await idle(page);
      assert.equal(await attr(page, "data-step"), "1");
      assert.equal(await attr(page, "data-done"), "2");
    });
    await suite.test("Escape chiude le impostazioni e riporta il focus sull'ingranaggio", async () => {
      await page.click(SEL.settings);
      assert.equal(await page.locator(".sl-disk-compare__settings-panel").isVisible(), true);
      await page.keyboard.press("Escape");
      assert.equal(await page.locator(".sl-disk-compare__settings-panel").isHidden(), true);
      assert.equal(await page.evaluate(() => document.activeElement.className.includes("settings-trigger")), true);
    });

    await suite.test("cambio variante: Mobile riparte da zero, senza residui; la velocità resta quella scelta", async () => {
      const state = await page.evaluate(() => {
        document.querySelectorAll(".sl-disk-compare__scenario-button")[1].click();
        const root = document.querySelector(".sl-io-devices");
        return {
          variant: root.dataset.variant, step: root.dataset.step, done: root.dataset.done, speed: root.dataset.speed,
          scr: document.querySelectorAll(".sl-io-devices__scr").length,
          locked: document.querySelector('.sl-disk-compare__step[data-index="1"]').getAttribute("aria-disabled"),
          ph: document.querySelector(".sl-io-devices__world").dataset.ph,
          typed: document.querySelectorAll(".sl-io-devices__field .sl-io-devices__chip").length,
        };
      });
      assert.deepEqual(state, { variant: "mobile", step: "0", done: "0", speed: "2", scr: 0, locked: "true", ph: "home", typed: 0 });
      await idle(page);
    });
    await suite.test("Mobile passaggio 1: l'app si apre, compare la tastiera, CIAO nel campo ai 4 colori", async () => {
      assert.equal(await page.locator(".sl-io-devices__world").getAttribute("data-ph"), "chat");
      assert.equal(await page.locator(".sl-io-devices__world").getAttribute("data-kb"), "1");
      assert.deepEqual(await page.locator(".sl-io-devices__field .sl-io-devices__chip").allTextContents(), WORD);
      assert.equal((await page.locator(".sl-disk-compare__text").textContent()).trim(), io.variants[1].steps[0].text);
    });
    await suite.test("Mobile: app fittizia, nessun marchio reale in nessun punto della pagina", async () => {
      const body = (await page.evaluate(() => document.body.innerText)).toLowerCase();
      assert.ok(body.includes("chiacchierio") && body.includes("luca b."));
      BRANDS.forEach((brand) => assert.ok(!body.includes(brand), `marchio reale: ${brand}`));
    });
    await suite.test("Mobile passaggi 2-5: stessi numeri, stessi bit, stessi colori; risultato come messaggio nella chat", async () => {
      await advanceTo(page, 2);
      assert.deepEqual(await pieceTexts(page), ["C = 67", "I = 73", "A = 65", "O = 79"]);
      await page.click(SEL.proceed);
      await idle(page);
      assert.deepEqual(await page.locator(".sl-io-devices__bits").allTextContents(), io.letters.map((l) => l.bits));
      assert.deepEqual(await pieceColors(page), COLORS.map((c) => `var(--sl-color-${c}-500)`));
      await page.click(SEL.proceed);
      await idle(page);
      assert.deepEqual(await page.locator(".sl-io-devices__bubble--me .sl-io-devices__chip").allTextContents(), WORD);
      assert.deepEqual(await chipColors(page, ".sl-io-devices__bubble--me"), COLORS.map((c) => `var(--sl-color-${c}-500)`));
      assert.equal(await page.locator(".sl-io-devices__field .sl-io-devices__chip").count(), 0, "il campo deve essersi svuotato");
      assert.equal((await page.locator(".sl-disk-compare__text").textContent()).trim(), io.variants[1].steps[4].text);
    });

    await suite.test("stesso copione dati: numeri e bit coincidono nelle due varianti (passaggi 3 e 4 identici)", async () => {
      const [k, m] = io.variants;
      assert.equal(k.steps[2].text.includes("C = 67, I = 73, A = 65, O = 79"), true);
      assert.equal(m.steps[2].text.includes("C = 67, I = 73, A = 65, O = 79"), true);
      assert.equal(k.steps[3].text.includes("01000011"), true);
      assert.equal(m.steps[3].text.includes("01000011"), true);
    });

    await suite.test("tastiera: i passaggi sono raggiungibili con Tab e attivabili con Invio", async () => {
      await page.click(SEL.step(0));
      await idle(page);
      await page.locator(SEL.step(0)).focus();
      await page.keyboard.press("Tab");
      assert.equal(await page.evaluate(() => document.activeElement.dataset.index), "1");
      await page.keyboard.press("Enter");
      assert.equal(await attr(page, "data-step"), "1");
      await idle(page);
    });

    await suite.test("screenshot: Light e Dark, entrambe le varianti", async () => {
      for (const theme of ["light", "dark"]) {
        await page.evaluate((t) => document.documentElement.setAttribute("data-theme", t), theme);
        await page.screenshot({ path: path.join(SCREENSHOT_DIR, `io-mobile-${theme}.png`), fullPage: true });
      }
      await page.click(SEL.variant(0));
      await idle(page);
      await page.evaluate(() => document.documentElement.setAttribute("data-theme", "dark"));
      await page.screenshot({ path: path.join(SCREENSHOT_DIR, "io-keyboard-dark.png"), fullPage: true });
      await page.evaluate(() => document.documentElement.setAttribute("data-theme", "light"));
    });
    await suite.test("responsive: nessun overflow orizzontale a 375, 768, 900 e 1024px, in entrambe le varianti", async () => {
      for (const variantIndex of [0, 1]) {
        await page.click(SEL.variant(variantIndex));
        await advanceTo(page, 3);
        for (const width of [375, 768, 900, 1024]) {
          await page.setViewportSize({ width, height: 900 });
          assert.equal(await overflow(page), false, `overflow a ${width}px (variante ${variantIndex})`);
          await page.screenshot({ path: path.join(SCREENSHOT_DIR, `io-${variantIndex ? "mobile" : "keyboard"}-${width}.png`), fullPage: true });
        }
        await page.setViewportSize({ width: 1280, height: 900 });
      }
    });
    await suite.test("375px: la barra dei passaggi scorre in orizzontale e la scena resta dentro la card", async () => {
      await page.setViewportSize({ width: 375, height: 800 });
      const steps = await page.locator(".sl-disk-compare__steps").evaluate((el) => ({ sw: el.scrollWidth, cw: el.clientWidth }));
      assert.ok(steps.sw > steps.cw, "la barra dovrebbe scorrere orizzontalmente");
      const box = await page.locator(".sl-io-devices__view").boundingBox();
      assert.ok(box.x >= 0 && box.x + box.width <= 375, "la scena esce dallo schermo");
      await page.setViewportSize({ width: 1280, height: 900 });
    });

    await suite.test("movimento ridotto: il dato resta fermo (nessuna rotazione continua)", async () => {
      await page.click(SEL.variant(0));
      await advanceTo(page, 1);
      const read = () => page.locator(".sl-io-devices-tess__edge >> nth=0").getAttribute("x1");
      const a = await read();
      await page.waitForTimeout(400);
      assert.equal(await read(), a);
    });
    await suite.test("console senza errori JS durante tutto il percorso", async () => {
      assert.deepEqual(pageErrors, []);
    });
    await context.close();
  }

  // --- 3. Movimento pieno (velocità 2x) --------------------------------------------------------
  {
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const page = await context.newPage();
    await openScenario(page, server.url);
    await page.click(SEL.settings);
    await page.locator(".sl-disk-compare__speed-chip", { hasText: "2x" }).click();
    await page.keyboard.press("Escape");
    await page.click(SEL.restart);

    await suite.test("movimento pieno: Prosegui resta bloccato finché l'animazione non è finita", async () => {
      await page.waitForTimeout(1500);
      assert.equal(await attr(page, "data-animating"), "true");
      assert.equal(await page.locator(SEL.proceed).isDisabled(), true);
      assert.equal(await page.locator(SEL.proceed).getAttribute("title"), "Attendi la fine dell'animazione");
    });
    await suite.test("movimento pieno: il dato composto ruota di continuo", async () => {
      await idle(page);
      const read = () => page.locator(".sl-io-devices-tess__edge >> nth=0").getAttribute("x1");
      const a = await read();
      await page.waitForTimeout(500);
      assert.notEqual(await read(), a, "il dato dovrebbe ruotare");
    });
    await suite.test("interruzione pulita: un passaggio interrotto NON risulta completato", async () => {
      await page.click(SEL.proceed);
      await page.waitForTimeout(500);
      await page.click(SEL.step(0)); // interrompe il passaggio 2 a metà
      assert.equal(await attr(page, "data-step"), "0");
      await idle(page);
      assert.equal(await attr(page, "data-done"), "1", "il passaggio 2 interrotto è stato segnato come completato");
      assert.equal(await page.locator(`${SEL.step(1)} svg`).count(), 0, "il passaggio 2 non deve avere la spunta");
      assert.equal(await page.locator(SEL.step(2)).getAttribute("aria-disabled"), "true", "il 3 non deve essersi sbloccato");
    });
    await context.close();
  }

  // --- 4. Degrado, smontaggio, richieste esterne -----------------------------------------------------
  {
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: "reduce" });
    const page = await context.newPage();
    const pageErrors = [];
    page.on("pageerror", (e) => pageErrors.push(e.message));
    await page.route("**/input-output/io.json", (route) => route.fulfill({ status: 404, body: "no" }));
    await loginAsDocente(page, server.url);
    await page.goto(`${server.url}/#/scenario/input-output`);
    await suite.test("degrado: se io.json non è raggiungibile compare un messaggio, non un errore", async () => {
      await page.waitForSelector("text=Questo scenario non è disponibile al momento.");
      assert.equal(await page.locator(SEL.root).count(), 0);
      assert.deepEqual(pageErrors, []);
    });
    await context.close();
  }
  {
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: "reduce" });
    const page = await context.newPage();
    const pageErrors = [];
    page.on("pageerror", (e) => pageErrors.push(e.message));
    await openScenario(page, server.url);
    await suite.test("smontaggio: uscire dallo scenario in piena animazione non lascia nulla né errori", async () => {
      await page.click(".sl-app-header a[href='#/home'], .sl-app-header__home, a[href='#/home']");
      await page.waitForFunction(() => location.hash === "#/home");
      await page.waitForSelector(SEL.root, { state: "detached" });
      await page.waitForTimeout(500);
      assert.deepEqual(pageErrors, []);
    });
    await context.close();
  }
  await suite.test("nessuna richiesta fuori dal server locale durante lo scenario", async () => {
    const external = requests.filter((u) => !u.startsWith(server.url) && !u.startsWith("data:"));
    assert.deepEqual(external, []);
  });

  await browser.close();
  await server.close();
  return suite.summary();
}

module.exports = { run };

if (require.main === module) {
  run().then((result) => process.exit(result.failed > 0 ? 1 : 0));
}
