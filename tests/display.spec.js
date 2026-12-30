/**
 * display.spec.js
 * -----------------------------------------------------------------------
 * Scenario "Il monitor: pixel e proporzioni" (type "display-pixels").
 * Due blocchi:
 *   1. MODELLO (senza browser): rapporti, segmenti uguali, pixel totali,
 *      PPI, conversioni pollici/cm, ritagli, validazione dei dati e testi
 *      delle finestre informative — tutti i numeri sono calcolati da
 *      js/utils/displayModel.js a partire da display.json.
 *   2. END-TO-END (Chromium reale, attraverso index.html): registrazione
 *      nell'area Computer Essentials, tre percorsi, barra dei passaggi,
 *      confronti facoltativi, rotazione dello smartphone, finestre
 *      informative, RGB, camera fissa dei pollici, stato per percorso,
 *      tema scuro, 375/768/1024px, degrado e ZERO richieste esterne.
 * Le animazioni girano con prefers-reduced-motion (×0.1) per velocità.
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
const DATA = JSON.parse(fs.readFileSync(path.join(APP_ROOT, "data/scenarios/monitor-pixel/display.json"), "utf8"));
const ROOT = ".sl-display-pixels";
const SEL = {
  proceed: ".sl-disk-compare__actions .sl-button--primary",
  replay: ".sl-disk-compare__actions .sl-button--secondary >> nth=0",
  restart: ".sl-disk-compare__actions .sl-button--secondary >> nth=1",
  path: (i) => `.sl-disk-compare__scenario-button >> nth=${i}`,
  cmd: 'section[aria-label="Spiegazione"] .sl-display-pixels__ctl .sl-button',
  dialog: ".sl-home-network__dialog:not([hidden])",
  heading: 'section[aria-label="Spiegazione"] h2',
  text: 'section[aria-label="Spiegazione"] p',
};

const idle = (page) => page.waitForFunction((r) => document.querySelector(r)?.dataset.animating === "false", ROOT, { timeout: 30000 });
const done = (page) => page.locator(".sl-disk-compare__stepper").getAttribute("data-done");
const heading = (page) => page.locator(SEL.heading).textContent();
const overflow = (page) => page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
async function open(page, baseUrl) {
  await loginAsDocente(page, baseUrl);
  await openScenarioViaSidebar(page, "Computer Essentials", "Il monitor: pixel e proporzioni");
  await page.waitForSelector(ROOT);
  await idle(page);
}
async function openDirect(page, baseUrl) {
  await loginAsDocente(page, baseUrl);
  await page.goto(`${baseUrl}/#/scenario/monitor-pixel`);
  await page.waitForSelector(ROOT);
  await idle(page);
}
async function advance(page, steps) {
  for (let i = 0; i < steps; i += 1) {
    await idle(page);
    await page.click(SEL.proceed);
  }
  await idle(page);
}
async function closeDialog(page) {
  await page.locator(`${SEL.dialog} >> text=Chiudi`).click();
  await page.waitForSelector(SEL.dialog, { state: "detached" }).catch(() => {});
}

async function run() {
  const suite = createSuite("display.spec.js");
  const M = await import(pathToFileURL(path.join(APP_ROOT, "js/utils/displayModel.js")).href);

  // --- 1. Modello (nessun browser) ------------------------------------------------------------
  await suite.test("modello: larghezze a parità di altezza 90 (1:1 = 90×90, 4:3 = 120, 16:9 = 160, 18:9 = 180, 21:9 = 210)", () => {
    const w = Object.fromEntries(DATA.formats.map((f) => [f.id, M.formatDims(DATA, f.id)]));
    assert.deepEqual([w["1:1"].w, w["1:1"].h], [90, 90]);
    assert.deepEqual(["4:3", "16:9", "18:9", "21:9"].map((id) => w[id].w), [120, 160, 180, 210]);
    assert.deepEqual(["1:1", "4:3", "16:9", "18:9", "21:9"].map((id) => w[id].unit), [90, 30, 10, 10, 10]);
  });
  await suite.test("modello: i segmenti sono identici (unità × a = larghezza, unità × b = altezza) in ogni formato", () => {
    DATA.formats.forEach((f) => {
      const d = M.formatDims(DATA, f.id);
      assert.equal(d.unit * d.a, d.w, f.id);
      assert.equal(d.unit * d.b, d.h, f.id);
    });
  });
  await suite.test("modello: pixel totali SD/HD/Full HD/4K/8K", () => {
    assert.deepEqual(DATA.resolutions.map((r) => M.pixelCount(r.w, r.h)), [409920, 921600, 2073600, 8294400, 33177600]);
  });
  await suite.test("modello: conversioni pollici→cm (19, 24, 32, 100, 11, 6,1)", () => {
    const cm = (i) => Number(M.inchToCm(i, DATA.sizes.inchCm).toFixed(3));
    assert.deepEqual([19, 24, 32, 100, 11, 6.1].map(cm), [48.26, 60.96, 81.28, 254, 27.94, 15.494]);
  });
  await suite.test("modello: la diagonale ricostruita da larghezza/altezza coincide e il rapporto è conservato", () => {
    [[19, 16, 9], [11, 10, 7], [6.1, 9, 19.5]].forEach(([d, a, b]) => {
      const { w, h } = M.dimsFromDiagonal(d, a, b);
      assert.ok(Math.abs(Math.hypot(w, h) - d) < 1e-9);
      assert.ok(Math.abs(w / h - a / b) < 1e-9);
    });
  });
  await suite.test("modello: stessa diagonale e proporzioni diverse → superficie diversa (24″: 16:9 ≈ 246, 4:3 ≈ 276 in²)", () => {
    assert.equal(Math.round(M.screenArea(24, 16, 9)), 246);
    assert.equal(Math.round(M.screenArea(24, 4, 3)), 276);
  });
  await suite.test("modello: PPI (Full HD su 24″ ≈ 92, 4K su 32″ ≈ 138) e 16.777.216 colori", () => {
    assert.equal(Math.round(M.ppi(1920, 1080, 24)), 92);
    assert.equal(Math.round(M.ppi(3840, 2160, 32)), 138);
    assert.equal(M.colorCount(), 16777216);
  });
  await suite.test("modello: ritagli — 16:9 su 4:3 perde ombrellone e aquilone; master su 16:9 perde palla e barca; 4:3 su 16:9 non perde nulla", () => {
    const B = DATA.beach;
    assert.deepEqual(M.lostElements(B, B.variants.w169, 120), ["ombrellone", "aquilone"]);
    assert.deepEqual(M.lostElements(B, B.variants.master, 160), ["palla", "barca"]);
    assert.deepEqual(M.lostElements(B, B.variants.w43, 160), []);
    assert.equal(M.fitKind(120, 160), "bars");
    assert.equal(M.fitKind(210, 160), "crop");
    assert.equal(M.fitKind(160, 160), "exact");
  });
  await suite.test("modello: i dati sono validi e un dato incoerente viene segnalato", () => {
    assert.deepEqual(M.validateDisplay(DATA), []);
    const broken = JSON.parse(JSON.stringify(DATA));
    broken.paths[0].steps[2].compare[0].image = "inesistente";
    broken.resolutions[0].h = 100;
    assert.ok(M.validateDisplay(broken).length >= 2);
  });
  await suite.test("modello: testi informativi calcolati (Full HD, 24″, formato 16:9)", () => {
    const res = M.resolutionInfo(DATA, "fhd");
    const f = Object.fromEntries(res.facts.map((x) => [x.label, x.value]));
    assert.equal(f["Pixel totali"], "1920 × 1080 = 2.073.600");
    assert.equal(f["Densità (PPI)"], "su 24″: 92 PPI · su 32″: 69 PPI");
    assert.equal(M.sizeInfo(DATA, "monitor", 24).facts.find((x) => x.label === "Conversione").value, "24 × 2,54 = 60,96 cm");
    assert.deepEqual(M.ratioInfo(DATA, "16:9").facts.map((x) => x.label), ["Aspect ratio", "Form factor", "Proporzioni", "Utilizzo", "Caratteristiche"]);
  });
  await suite.test("dati: nessun testo didattico contiene commenti da sviluppatore (segmenti, animazione, mockup, letterbox)", () => {
    const texts = DATA.paths.flatMap((p) => p.steps.map((s) => s.text));
    texts.forEach((t) => assert.ok(!/segment|animazion|mockup|letterbox|pillarbox|\bpulsant/i.test(t), t));
  });
  await suite.test("registrazione: modules.json elenca lo scenario in Computer Essentials (dopo gli altri due; segue Codice binario) e scenario.json usa il type display-pixels", () => {
    const modules = JSON.parse(fs.readFileSync(path.join(APP_ROOT, "data/modules.json"), "utf8")).modules;
    const area = modules.find((m) => m.id === "computer-essentials");
    assert.deepEqual(area.scenarios.map((s) => s.id), ["hdd-vs-ssd", "input-output", "monitor-pixel", "codice-binario", "ict"]);
    const sc = JSON.parse(fs.readFileSync(path.join(APP_ROOT, "data/scenarios/monitor-pixel/scenario.json"), "utf8"));
    assert.equal(sc.type, "display-pixels");
  });

  const server = await startServer(APP_ROOT);
  const browser = await chromium.launch();
  fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });

  // --- 2. Percorso Proporzioni ---------------------------------------------------------------
  {
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: "reduce" });
    const page = await context.newPage();
    const external = [];
    const pageErrors = [];
    page.on("request", (r) => { if (!r.url().startsWith(server.url) && !r.url().startsWith("data:") && !r.url().startsWith("blob:")) external.push(r.url()); });
    page.on("pageerror", (e) => pageErrors.push(e.message));
    await open(page, server.url);

    await suite.test("apertura via Sidebar: tre percorsi, il primo selezionato, 6 passaggi, titolo e area", async () => {
      assert.equal(await page.locator(".sl-disk-compare__scenario-button").count(), 3);
      assert.equal(await page.locator(".sl-disk-compare__scenario-button >> nth=0").getAttribute("aria-pressed"), "true");
      assert.equal(await page.locator(".sl-disk-compare__step").count(), 6);
      assert.equal((await page.locator("h1.sl-disk-compare__title").textContent()).trim(), "Il monitor: pixel e proporzioni");
    });
    await suite.test("passaggio 1: monitor 1:1 acceso con la spiaggia, nessun testo da sviluppatore", async () => {
      assert.equal(await page.locator(".sl-display__front use[href='#sl-dp-beach']").count(), 1);
      const text = await page.locator(SEL.text).first().textContent();
      assert.ok(text.startsWith("Nel formato 1:1"));
    });
    await suite.test("finestra informativa: bloccata durante l’animazione, poi si apre con Aspect ratio e si chiude", async () => {
      await page.click(SEL.proceed);
      await page.click(".sl-display-pixels__scene", { force: true }).catch(() => {});
      assert.equal(await page.locator(SEL.dialog).count(), 0);
      await idle(page);
      await page.click(".sl-display__hot");
      await page.waitForSelector(SEL.dialog);
      assert.ok((await page.locator(SEL.dialog).innerText()).includes("Aspect ratio"));
      await closeDialog(page);
      assert.equal(await page.locator(SEL.dialog).count(), 0);
    });
    await advance(page, 1);

    await suite.test("passaggio 3 (16:9): confronti non partono da soli, due pulsanti disabilitati poi attivi", async () => {
      assert.equal((await heading(page)).includes("16:9"), true);
      assert.deepEqual(await page.locator(SEL.cmd).evaluateAll((a) => a.map((x) => x.textContent.trim())), ["Immagine 16:9", "Immagine 4:3"]);
      assert.deepEqual(await page.locator(SEL.cmd).evaluateAll((a) => a.map((x) => x.disabled)), [false, false]);
      assert.equal(await page.locator(".sl-display__cut").count(), 0, "nessun confronto avviato automaticamente");
    });
    await suite.test("confronto 16:9: ritaglio sul 4:3 con parti fuori inquadratura evidenziate; l’altro pulsante resta attivo", async () => {
      await page.locator(SEL.cmd).nth(0).click();
      await idle(page);
      assert.deepEqual(await page.locator(SEL.cmd).evaluateAll((a) => a.map((x) => x.disabled)), [true, false]);
      assert.ok(await page.locator(".sl-display__cut").count() >= 1);
      const caption = await page.locator(".sl-disk-compare__caption").textContent();
      assert.ok(caption.includes("ombrellone") && caption.includes("aquilone"), caption);
    });
    await suite.test("confronto 4:3: bande nere laterali sul 16:9, immagine intera; scambio senza sovrapposizioni", async () => {
      await page.locator(SEL.cmd).nth(1).click();
      await idle(page);
      assert.deepEqual(await page.locator(SEL.cmd).evaluateAll((a) => a.map((x) => x.disabled)), [false, true]);
      assert.equal(await page.locator(".sl-display__front").count(), 1);
      assert.equal(await page.locator(".sl-display__front rect[fill='#000'][opacity='1']").count(), 2);
      await page.screenshot({ path: path.join(SCREENSHOT_DIR, "display-compare-43.png") });
    });
    await suite.test("dopo i confronti, Prosegui continua con il passaggio 4 (non riparte dal primo)", async () => {
      await page.click(SEL.proceed);
      await idle(page);
      assert.ok((await heading(page)).includes("Passaggio 4 di 6"));
    });
    await suite.test("passaggio 4: «Ruota smartphone» sotto i comandi; in verticale scritta 9:18 e immagine al centro con bande sopra e sotto", async () => {
      const btn = page.locator(SEL.cmd).first();
      assert.equal((await btn.textContent()).trim(), "Ruota smartphone");
      await btn.click();
      await page.waitForFunction((r) => document.querySelector(r).dataset.animating === "true", ROOT);
      assert.equal(await page.locator(SEL.proceed).isDisabled(), true, "Prosegui disabilitato durante la rotazione");
      await idle(page);
      const readout = await page.locator('section[aria-label="Spiegazione"] .sl-display-pixels__ctl p').textContent();
      assert.ok(readout.includes("Verticale") && readout.includes("9:18"), readout);
      assert.equal((await page.locator(".sl-display__big").textContent()).trim(), "9:18");
      assert.equal(await page.locator(".sl-display__front").evaluate((e) => e.parentNode.style.transform.includes("rotateZ(90deg)")), true);
      await page.screenshot({ path: path.join(SCREENSHOT_DIR, "display-phone-portrait.png") });
      await btn.click();
      await idle(page);
      assert.equal((await page.locator(".sl-display__big").textContent()).trim(), "18:9");
    });
    await advance(page, 1);
    await suite.test("passaggio 5 (21:9): confronti facoltativi, 16:9 su 21:9 con bande e 21:9 su 16:9 con ritaglio", async () => {
      assert.deepEqual(await page.locator(SEL.cmd).evaluateAll((a) => a.map((x) => x.textContent.trim())), ["Immagine 16:9", "Immagine 21:9"]);
      await page.locator(SEL.cmd).nth(1).click();
      await idle(page);
      assert.ok((await page.locator(".sl-disk-compare__caption").textContent()).includes("palla"));
      await page.click(SEL.proceed);
      await idle(page);
      assert.ok((await heading(page)).includes("Passaggio 6 di 6"));
    });
    await suite.test("conclusione: cinque formati affiancati, tutti selezionabili", async () => {
      assert.equal(await page.locator(".sl-display__front .sl-display__hot").count(), 5);
      await page.locator(".sl-display__front .sl-display__hot").nth(4).click();
      await page.waitForSelector(SEL.dialog);
      assert.ok((await page.locator(SEL.dialog).innerText()).includes("ultrawide"));
      await closeDialog(page);
    });
    await suite.test("nessuna richiesta di rete esterna e nessun errore JS nel percorso Proporzioni", () => {
      assert.deepEqual(external, []);
      assert.deepEqual(pageErrors, []);
    });

    // --- Stato per percorso -------------------------------------------------------------------
    await suite.test("stato per percorso: passare ad altro percorso e tornare conserva gli sblocchi e riproduce il passaggio corrente", async () => {
      await page.click(SEL.path(2));
      await idle(page);
      assert.equal(await done(page), "1");
      await advance(page, 2);
      await page.click(SEL.path(0));
      await idle(page);
      assert.equal(await done(page), "6");
      assert.ok((await heading(page)).includes("Passaggio 6 di 6"));
    });
    await suite.test("Ricomincia azzera solo il percorso corrente (I pollici resta a 3 passaggi sbloccati)", async () => {
      await page.click(SEL.restart);
      await idle(page);
      assert.equal(await done(page), "1");
      await page.click(SEL.path(2));
      await idle(page);
      assert.equal(await done(page), "3");
    });
    await context.close();
  }

  // --- 3. Percorso Pixel -----------------------------------------------------------------------
  {
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: "reduce" });
    const page = await context.newPage();
    const pageErrors = [];
    page.on("pageerror", (e) => pageErrors.push(e.message));
    await open(page, server.url);
    await page.click(SEL.path(1));
    await page.waitForSelector(".sl-display__mon");

    await suite.test("accensione: monitor spento, nessuna spiaggia e finestra non apribile prima di «Accendi»", async () => {
      assert.equal(await page.locator(".sl-display__mon").count(), 1);
      await page.locator(".sl-display__mon").click({ force: true });
      assert.equal(await page.locator(SEL.dialog).count(), 0);
      assert.equal(await page.locator(SEL.proceed).isDisabled(), true);
    });
    await suite.test("dopo l’accensione il monitor è selezionabile: scheda Full HD con 2.073.600 pixel e avvertenza sulla qualità", async () => {
      await page.locator(".sl-display__pulse").click();
      await idle(page);
      await page.click(".sl-display__mon");
      await page.waitForSelector(SEL.dialog);
      const text = await page.locator(SEL.dialog).innerText();
      assert.ok(text.includes("2.073.600") && text.includes("PPI") && text.includes("qualità del pannello"), text);
      await closeDialog(page);
    });
    await advance(page, 3);
    await suite.test("RGB: testo con 16.777.216, pulsanti dei colori cliccabili e sincronizzati con i selettori", async () => {
      assert.ok((await page.locator(SEL.text).first().textContent()).includes("16.777.216"));
      const sliders = () => page.$$eval(".sl-display__rgb input", (a) => a.map((x) => Number(x.value)));
      const table = { Bianco: [255, 255, 255], Rosso: [255, 0, 0], Giallo: [255, 255, 0], Ciano: [0, 255, 255], Magenta: [255, 0, 255], Verde: [0, 255, 0], Blu: [0, 0, 255], Nero: [0, 0, 0] };
      for (const [name, rgb] of Object.entries(table)) {
        await page.locator(".sl-display__chip", { hasText: new RegExp(`^${name}$`) }).click();
        assert.deepEqual(await sliders(), rgb, name);
        assert.equal(await page.locator(".sl-display__sw").last().evaluate((e) => e.style.background), `rgb(${rgb.join(", ")})`);
      }
    });
    await suite.test("RGB: la regolazione manuale resta funzionante e toglie l’evidenza al colore predefinito", async () => {
      await page.locator("#sl-dp-rgb-G").fill("128");
      assert.equal(await page.locator(".sl-display__chip.is-on").count(), 0);
      assert.equal(await page.locator(".sl-display__rgb output").nth(1).textContent(), "128");
    });
    await advance(page, 2);
    await suite.test("risoluzioni: cinque monitor, tabella con pixel reali, nessun nodo DOM per pixel", async () => {
      assert.equal(await page.locator(".sl-display__row5 canvas").count(), 5);
      const rows = await page.$$eval(".sl-display__table tbody tr", (r) => r.map((x) => x.textContent));
      assert.ok(rows[4].includes("33.177.600") && rows[0].includes("409.920"));
      assert.ok((await page.evaluate(() => document.querySelectorAll(".sl-display-pixels *").length)) < 400);
      await page.locator(".sl-display__row5 .sl-display__hot").nth(3).click();
      await page.waitForSelector(SEL.dialog);
      assert.ok((await page.locator(SEL.dialog).innerText()).includes("8.294.400"));
      await closeDialog(page);
    });
    await advance(page, 1);
    await suite.test("pixelation: 720p e 4K affiancati, zoom fino a mostrare i pixel (griglia disegnata)", async () => {
      assert.equal(await page.locator(".sl-display__two canvas").count(), 2);
      assert.ok((await page.locator(".sl-display-pixels__card p").filter({ hasText: "Ingrandimento ×30" }).count()) === 1);
      const painted = await page.$$eval(".sl-display__two canvas", (cs) => cs.map((c) => c.getContext("2d").getImageData(0, 0, c.width, c.height).data.some((v, i) => i % 4 === 3 && v > 0)));
      assert.deepEqual(painted, [true, true]);
      await page.screenshot({ path: path.join(SCREENSHOT_DIR, "display-pixelation.png") });
    });
    await suite.test("nessun errore JS nel percorso Pixel", () => assert.deepEqual(pageErrors, []));
    await context.close();
  }

  // --- 4. Percorso Pollici ------------------------------------------------------------------------
  {
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: "reduce" });
    const page = await context.newPage();
    await open(page, server.url);
    await page.click(SEL.path(2));
    await idle(page);
    await advance(page, 1);
    await suite.test("19″: la didascalia finale è 19 × 2,54 = 48,26 cm", async () => {
      assert.equal((await page.locator(".sl-disk-compare__caption").textContent()).trim(), "19 × 2,54 = 48,26 cm");
    });
    await suite.test("32″: camera fissa — un solo viewBox e la persona di 170 cm non cambia mai posizione né altezza", async () => {
      await page.evaluate(() => {
        window.__seen = { vb: new Set(), person: new Set(), width: [] };
        new MutationObserver(() => {
          const s = document.querySelector(".sl-display__svg");
          if (!s) return;
          window.__seen.vb.add(s.getAttribute("viewBox"));
          const p = s.querySelector("g[opacity] rect");
          if (p) window.__seen.person.add(`${p.getAttribute("x")},${p.getAttribute("height")}`);
          const r = s.querySelector(".sl-display__hot rect:nth-of-type(2)");
          if (r) window.__seen.width.push(Number(r.getAttribute("width")));
        }).observe(document.querySelector(".sl-display-pixels__scene"), { childList: true, subtree: true });
      });
      await page.click(SEL.proceed);
      await idle(page);
      const seen = await page.evaluate(() => ({ vb: [...window.__seen.vb], person: [...window.__seen.person], first: window.__seen.width[0], max: Math.max(...window.__seen.width) }));
      assert.equal(seen.vb.length, 1, `viewBox diversi: ${seen.vb}`);
      assert.equal(seen.person.length, 1, `persona variabile: ${seen.person}`);
      assert.ok(seen.max > seen.first * 4, "il monitor deve crescere");
      assert.equal((await page.locator(".sl-disk-compare__caption").textContent()).trim(), "100 × 2,54 = 254 cm");
      await page.screenshot({ path: path.join(SCREENSHOT_DIR, "display-grow.png") });
    });
    await suite.test("finestra pollici: monitor da 100″ → 254 cm e distinzione da risoluzione/formato", async () => {
      await page.click(".sl-display__hot");
      await page.waitForSelector(SEL.dialog);
      const text = await page.locator(SEL.dialog).innerText();
      assert.ok(text.includes("100 × 2,54 = 254 cm") && text.includes("risoluzione"), text);
      await closeDialog(page);
    });
    await advance(page, 3);
    await suite.test("conclusione: due schermi da 24″ con proporzioni diverse e aree diverse", async () => {
      const caption = await page.locator(".sl-disk-compare__caption").textContent();
      assert.ok(caption.includes("246 in²") && caption.includes("276 in²"), caption);
    });
    await context.close();
  }

  // --- 5. Tema scuro, 375px, degrado -----------------------------------------------------------------
  {
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: "reduce" });
    const page = await context.newPage();
    await open(page, server.url);
    await advance(page, 3);
    await suite.test("tema scuro: la scocca contrasta con lo sfondo (≥ 3:1), nel chiaro resta quella scura originale", async () => {
      const lum = (hex) => {
        const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
        return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
      };
      const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
      const bez = () => page.locator(ROOT).evaluate((e) => getComputedStyle(e).getPropertyValue("--dp-bez").trim());
      assert.equal(await bez(), "#2a2f3a");
      await page.evaluate(() => document.documentElement.setAttribute("data-theme", "dark"));
      await page.waitForTimeout(400);
      const dark = await bez();
      const bg = await page.evaluate(() => { const c = getComputedStyle(document.body).backgroundColor.match(/\d+/g).map(Number); return `#${c.slice(0, 3).map((n) => n.toString(16).padStart(2, "0")).join("")}`; });
      assert.ok(ratio(dark, bg) >= 3, `contrasto ${ratio(dark, bg).toFixed(2)}`);
      await page.screenshot({ path: path.join(SCREENSHOT_DIR, "display-dark.png") });
      await page.evaluate(() => document.documentElement.setAttribute("data-theme", "light"));
    });
    await context.close();
  }
  for (const width of [375, 768, 1024]) {
    {
      const context = await browser.newContext({ viewport: { width, height: 800 }, reducedMotion: "reduce" });
      const page = await context.newPage();
      await openDirect(page, server.url);
      for (const p of [0, 1, 2]) {
        await suite.test(`${width}px: nessun overflow orizzontale su tutti i passaggi del percorso ${p + 1}`, async () => {
          await page.click(SEL.path(p));
          if (p !== 1) await idle(page);
          const total = await page.locator(".sl-disk-compare__step").count();
          for (let i = 0; i < total; i += 1) {
            if (p === 1 && i === 0) await page.locator(".sl-display__pulse").click();
            await idle(page);
            assert.equal(await overflow(page), false, `overflow al passaggio ${i + 1}`);
            if (i < total - 1) await page.click(SEL.proceed);
          }
        });
      }
      await suite.test(`${width}px: la finestra informativa si apre e resta leggibile (scheda completa raggiungibile)`, async () => {
        await page.click(SEL.path(0));
        await idle(page);
        await page.click(".sl-display__hot");
        await page.waitForSelector(SEL.dialog);
        assert.equal(await overflow(page), false);
        await closeDialog(page);
      });
      await context.close();
    }
  }
  {
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: "reduce" });
    const page = await context.newPage();
    const pageErrors = [];
    page.on("pageerror", (e) => pageErrors.push(e.message));
    await page.route("**/monitor-pixel/display.json", (route) => route.fulfill({ status: 404, body: "no" }));
    await loginAsDocente(page, server.url);
    await page.goto(`${server.url}/#/scenario/monitor-pixel`);
    await suite.test("degrado: se display.json non è raggiungibile compare un messaggio, non un errore", async () => {
      await page.waitForSelector("text=Questo scenario non è disponibile al momento.");
      assert.equal(await page.locator(ROOT).count(), 0);
      assert.deepEqual(pageErrors, []);
    });
    await context.close();
  }
  {
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const page = await context.newPage();
    const pageErrors = [];
    page.on("pageerror", (e) => pageErrors.push(e.message));
    await open(page, server.url);
    await suite.test("smontaggio: uscire dallo scenario in piena animazione non lascia nulla né errori", async () => {
      await page.click(SEL.proceed);
      await page.click(".sl-sidebar__link[href='#/home']");
      await page.waitForFunction(() => window.location.hash === "#/home");
      await page.waitForSelector(".sl-home-page__dynamic");
      await page.waitForTimeout(400);
      assert.equal(await page.locator(ROOT).count(), 0);
      assert.deepEqual(pageErrors, []);
    });
    await context.close();
  }

  await browser.close();
  await server.close();
  return suite.summary();
}

module.exports = { run };

if (require.main === module) {
  run().then((result) => process.exit(result.failed > 0 ? 1 : 0));
}
