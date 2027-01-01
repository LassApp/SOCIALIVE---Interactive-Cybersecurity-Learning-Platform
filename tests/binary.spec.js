/**
 * binary.spec.js
 * -----------------------------------------------------------------------
 * Copre lo scenario "Codice binario: il gioco dei cinque fogli" (type
 * "binary-code", area Computer Essentials), eseguendo l'app REALE: server
 * statico, login vero, apertura dalla Sidebar, click e tastiera.
 *
 * Blocchi:
 *   1. Modello puro (nessun browser): tabelle contro gli elenchi del documento
 *      didattico, conversioni, numeri molto grandi, validazione, messaggi.
 *   2. Struttura e regole di navigazione (quattro selettori, stato conservato,
 *      riavvio di una sola sezione).
 *   3. Sezioni 1 e 3: tabella sola, salto rapido, pannello apribile dal
 *      pulsante a tre lineette (che si trasforma in X), clic sul valore
 *      evidenziato, effetto sorpresa, risultato nei quattro casi, tutti i
 *      numeri da 1 a 31 (cinque fogli) e da 1 a 63 (sei fogli) via interfaccia.
 *   4. Sezione 2: sei passaggi, numero pensato digitabile senza limite
 *      massimo, scoperta del 32 solo su azione del docente, stanza animata.
 *   5. Sezione 4: conversione guidata/libera e binario→numero senza limite.
 *   6. Light/Dark, tastiera, 375 / 768 / 1024 px, nessuna richiesta di rete
 *      esterna (verifica etica dichiarata), nessun errore in console.
 *
 * Le animazioni girano con reducedMotion "reduce" (fattore 0.1): stesso
 * codice, tempi ridotti — le attese sono comunque quelle del progetto.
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
const ROOT = ".sl-binary-code";
const SEC = `${ROOT} .sl-binary-code__section:not([hidden])`;
const SELECTORS = ["Il gioco dei cinque fogli", "Come funziona il codice binario", "La sfida continua", "Conversione binaria"];
/** Solo pulsanti VISIBILI: la stessa etichetta può esistere in schermate nascoste. */
const btn = (label) => `button:visible:has(span:text-is('${label}'))`;

const L5 = {
  1: [1, 3, 5, 7, 9, 11, 13, 15, 17, 19, 21, 23, 25, 27, 29, 31],
  2: [2, 3, 6, 7, 10, 11, 14, 15, 18, 19, 22, 23, 26, 27, 30, 31],
  4: [4, 5, 6, 7, 12, 13, 14, 15, 20, 21, 22, 23, 28, 29, 30, 31],
  8: [8, 9, 10, 11, 12, 13, 14, 15, 24, 25, 26, 27, 28, 29, 30, 31],
  16: [16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31],
};
const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
const L6 = {
  1: [1, 3, 5, 7, 9, 11, 13, 15, 17, 19, 21, 23, 25, 27, 29, 31, 33, 35, 37, 39, 41, 43, 45, 47, 49, 51, 53, 55, 57, 59, 61, 63],
  2: [2, 3, 6, 7, 10, 11, 14, 15, 18, 19, 22, 23, 26, 27, 30, 31, 34, 35, 38, 39, 42, 43, 46, 47, 50, 51, 54, 55, 58, 59, 62, 63],
  4: [4, 5, 6, 7, 12, 13, 14, 15, 20, 21, 22, 23, 28, 29, 30, 31, 36, 37, 38, 39, 44, 45, 46, 47, 52, 53, 54, 55, 60, 61, 62, 63],
  8: [8, 9, 10, 11, 12, 13, 14, 15, 24, 25, 26, 27, 28, 29, 30, 31, 40, 41, 42, 43, 44, 45, 46, 47, 56, 57, 58, 59, 60, 61, 62, 63],
  16: [...range(16, 31), ...range(48, 63)],
  32: range(32, 63),
};

async function run() {
  const suite = createSuite("binary.spec.js");
  fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
  const M = await import(pathToFileURL(path.join(APP_ROOT, "js/utils/binaryModel.js")).href);
  const data = JSON.parse(fs.readFileSync(path.join(APP_ROOT, "data/scenarios/codice-binario/binary.json"), "utf8"));

  // --- 1. Modello puro --------------------------------------------------------------------------
  await suite.test("modello: le tabelle a 5 fogli coincidono con gli elenchi del documento", () => {
    [1, 2, 4, 8, 16].forEach((w) => assert.deepEqual(M.tableNumbers(w, 5), L5[w], `foglio ${w}`));
  });
  await suite.test("modello: le tabelle a 6 fogli coincidono con gli elenchi del documento (32 numeri ciascuna)", () => {
    [1, 2, 4, 8, 16, 32].forEach((w) => { assert.deepEqual(M.tableNumbers(w, 6), L6[w], `foglio ${w}`); assert.equal(L6[w].length, 32); });
  });
  await suite.test("modello: per ogni numero da 1 a 63 le tabelle danno la somma esatta, la sequenza binaria corretta e l'esito 'match'", () => {
    const ws = M.weights(6);
    for (let x = 1; x <= 63; x += 1) {
      const states = ws.map((w) => M.tableNumbers(w, 6).includes(x));
      const ev = M.evaluate(states, ws, x);
      assert.equal(ev.x, x); assert.equal(ev.status, "match"); assert.equal(ev.bin, x.toString(2).padStart(6, "0"));
    }
  });
  await suite.test("modello: 27 → 11011, 40 → 101000; valori limite 31 e 63; massimo con 5 e 6 interruttori", () => {
    const w5 = M.weights(5), w6 = M.weights(6);
    assert.equal(M.evaluate(w5.map((w) => M.hasBit(27, Math.log2(w))), w5, 27).bin, "11011");
    assert.equal(M.evaluate(w6.map((w) => M.hasBit(40, Math.log2(w))), w6, 40).bin, "101000");
    assert.equal(M.maxValue(5), 31); assert.equal(M.maxValue(6), 63);
    assert.equal(M.sum(w5.map(() => true), w5), 31); assert.equal(M.sum(w6.map(() => true), w6), 63);
  });
  await suite.test("modello: i quattro esiti (match, mismatch, over, overZero) con 5 interruttori", () => {
    const w5 = M.weights(5);
    const s27 = w5.map((w) => M.hasBit(27, Math.log2(w)));
    assert.equal(M.evaluate(s27, w5, 27).status, "match");
    assert.equal(M.evaluate(s27, w5, 22).status, "mismatch");
    assert.equal(M.evaluate(s27, w5, 40).status, "over");
    assert.equal(M.evaluate(w5.map(() => false), w5, 40).status, "overZero");
    assert.equal(M.evaluate(w5.map(() => false), w5, 40).x, 0);
  });
  await suite.test("modello: nessun limite massimo — bit giusti anche oltre 32 bit, scomposizione e posizioni crescenti", () => {
    assert.equal(M.hasBit(2 ** 40 + 5, 40), true); assert.equal(M.hasBit(2 ** 40 + 5, 39), false); assert.equal(M.hasBit(2 ** 40 + 5, 2), true);
    const d = M.describe(1000000);
    assert.equal(d.bin, (1000000).toString(2)); assert.equal(d.n, 20);
    assert.equal(M.sum(d.on, d.ws), 1000000);
    assert.equal(M.describe(55).terms, "32 + 16 + 4 + 2 + 1"); assert.equal(M.describe(55).bin, "110111");
    assert.equal(M.descendingWeights(5).length, 6); assert.equal(M.descendingWeights(5)[0], 32);
    assert.equal(M.descendingWeights(1000).length, 10); assert.equal(M.descendingWeights(1000)[0], 512);
    assert.equal(M.toBinary(Number.MAX_SAFE_INTEGER).length, 53);
  });
  await suite.test("modello: parseNumber rifiuta vuoto, spazi, zero, negativi, decimali, esponenti, lettere; accetta interi grandi", () => {
    const ok = (v, o) => M.parseNumber(v, o).ok;
    ["", "   ", "0", "-3", "2.5", "abc", "1e3", "+5", "1 2", "٣"].forEach((v) => assert.equal(ok(v), false, `"${v}"`));
    assert.equal(ok(" 27 "), true); assert.equal(M.parseNumber(" 27 ").value, 27);
    assert.equal(ok("40"), true); assert.equal(ok("1000000"), true); assert.equal(ok("9007199254740991"), true);
    assert.equal(ok("9007199254740992"), false); assert.equal(ok("99999999999999999"), false); assert.equal(M.parseNumber("99999999999999999").err, "digits");
    assert.equal(ok("007"), true); assert.equal(M.parseNumber("007").value, 7);
    assert.equal(ok("64", { max: 63 }), false); assert.equal(M.parseNumber("64", { max: 63 }).err, "range");
    assert.equal(ok("31", { min: 32 }), false); assert.equal(ok("32", { min: 32 }), true);
  });
  await suite.test("modello: parseBinary accetta solo 0/1 con almeno un 1, fino a 50 cifre", () => {
    assert.equal(M.parseBinary("101101").value, 45); assert.equal(M.parseBinary("000101").bits, "101");
    ["", "0000", "102", "1 0", "abc"].forEach((v) => assert.equal(M.parseBinary(v).ok, false, `"${v}"`));
    assert.equal(M.parseBinary("1".repeat(50)).ok, true); assert.equal(M.parseBinary("1".repeat(51)).err, "digits");
  });
  await suite.test("dati: struttura valida, selettori con i nomi esatti, testi approvati e messaggi senza anticipazioni", () => {
    assert.deepEqual(M.validateConfig(data), []);
    assert.deepEqual(data.sections, SELECTORS);
    assert.equal(data.game.inputText, "Inserisci il numero che lo studente ha scelto mentalmente.");
    assert.equal(data.lesson.steps[3].text[0], "Il gioco ha funzionato da 1 a 31, ma non per");
    assert.equal(data.lesson.steps[3].question, "Adesso che avete capito come funziona il sistema, come potremmo fare per rappresentare anche il numero {x}?");
    assert.equal(data.lesson.steps[5].pauseMs, 5000);
    const banned = /sesto|aggiung|serve il valore 32|aumentare|un altro interruttore|più interruttori/i;
    [data.game.msgOver, data.game.msgOverZero, data.game.msgMismatch, data.s1.intro].forEach((t) => assert.ok(!banned.test(t), t));
    assert.match(data.game.msgOver, /Il valore massimo rappresentabile è \{max\}/);
  });

  // --- Browser -------------------------------------------------------------------------------------
  const server = await startServer(APP_ROOT);
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: "reduce" });
  const page = await context.newPage();
  const external = [];
  const pageErrors = [];
  page.on("request", (r) => { const u = r.url(); if (!u.startsWith(server.url) && !u.startsWith("data:") && !u.startsWith("blob:")) external.push(u); });
  page.on("pageerror", (e) => pageErrors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error") pageErrors.push(m.text()); });

  await loginAsDocente(page, server.url);
  await openScenarioViaSidebar(page, "Computer Essentials", "Codice binario: il gioco dei cinque fogli");
  await page.waitForSelector(ROOT);

  const tableTitle = async () => (await page.locator(`${SEC} h2:visible`).first().innerText()).trim();
  const select = async (name) => page.click(`${ROOT} > .sl-disk-compare__selector ${btn(name)}`);
  const gotoTable = async (n) => page.click(`${SEC} .sl-binary-code__jumpb[aria-label='Vai alla tabella ${n}']`);
  const keyCell = () => page.locator(`${SEC} .sl-binary-code__cell--key`);
  const panelSel = `${SEC} [id^=sl-binary-panel]`;
  const setAnswers = async (sheets, value) => {
    for (let i = 0; i < sheets; i += 1) {
      await gotoTable(i + 1);
      const want = ((value >> i) & 1) === 1;
      const now = (await keyCell().getAttribute("aria-checked")) === "true";
      if (want !== now) await keyCell().click();
    }
  };
  const verify = async (value) => {
    await page.fill(`${SEC} form input`, String(value));
    await page.click(`${SEC} ${btn("Verifica il risultato")}`);
  };

  const assertJumpInRow = async (count) => {
    const size = page.viewportSize();
    for (const width of [1280, 393, 375, 320]) {
      await page.setViewportSize({ width, height: 900 });
      const tops = await page.locator(`${SEC} .sl-binary-code__jumpb`).evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().top)));
      assert.equal(tops.length, count);
      assert.equal(new Set(tops).size, 1, `a ${width}px i pulsanti 1…${count} non sono su una sola riga: ${tops.join(", ")}`);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth), false, `scorrimento orizzontale a ${width}px`);
    }
    await page.setViewportSize(size);
  };

  // --- 2. Struttura e navigazione ---------------------------------------------------------------
  await suite.test("apertura dalla Sidebar: area Computer Essentials, titolo e quattro selettori con i nomi esatti", async () => {
    assert.equal((await page.locator(".sl-disk-compare__title").textContent()).trim(), "Codice binario: il gioco dei cinque fogli");
    assert.equal((await page.locator(".sl-disk-compare__header .sl-badge").textContent()).trim(), "Computer Essentials");
    assert.deepEqual((await page.locator(`${ROOT} > .sl-disk-compare__selector .sl-button__label`).allTextContents()).map((t) => t.trim()), SELECTORS);
    assert.equal(await page.locator(`${ROOT} > .sl-disk-compare__selector button[aria-pressed=true]`).count(), 1);
  });
  await suite.test("introduzione della Sezione 1: titolo, testo esatto e pulsante 'Inizia il gioco'; nessuna anticipazione della regola", async () => {
    const t = await page.locator(SEC).innerText();
    assert.match(t, /Il gioco dei cinque fogli/);
    assert.match(t, /Pensa a un numero compreso tra 1 e 31\. Non dirmelo\. Ti mostrerò cinque tabelle: ogni volta che il tuo numero compare nella tabella, rispondi SÌ\. Se non compare, rispondi NO\. Alla fine proverò a indovinare il numero che hai scelto\./);
    assert.ok(!/binari|potenz|interruttor/i.test(t));
    assert.equal(await page.locator(`${SEC} ${btn("Inizia il gioco")}`).count(), 1);
  });

  // --- 3a. Sezione 1: tabella sola, salto rapido, pannello ------------------------------------------
  await page.click(`${SEC} ${btn("Inizia il gioco")}`);
  await suite.test("S1 tabella 1 di 5: 16 numeri, primo evidenziato; domanda SOPRA la tabella; nessun riquadro né interruttore visibile", async () => {
    assert.equal(await tableTitle(), "Tabella 1 di 5");
    assert.equal(await page.locator(`${SEC} .sl-binary-code__table .sl-binary-code__cell`).count(), 16);
    assert.ok(await keyCell().evaluate((e) => e.classList.contains("sl-binary-code__cell--key")));
    assert.equal(await keyCell().textContent(), "1");
    const order = await page.evaluate(() => {
      const card = document.querySelector(".sl-binary-code__section:not([hidden]) .sl-binary-code__table-stage > .sl-binary-code__panel:first-child");
      const ask = [...card.querySelectorAll("p")].find((p) => /Il tuo numero compare in questa tabella\?/.test(p.textContent));
      const list = card.querySelector(".sl-binary-code__table");
      return !!ask && !!(ask.compareDocumentPosition(list) & Node.DOCUMENT_POSITION_FOLLOWING);
    });
    assert.equal(order, true);
    assert.equal(await page.locator(panelSel).isHidden(), true);
    assert.equal(await page.locator(`${SEC} .sl-binary-code__table-stage--solo`).count(), 1);
    assert.equal(await page.locator(`${SEC} .sl-binary-code__sw--row`).count(), 0, "nessun interruttore in piccolo sotto la tabella");
    assert.equal(await page.locator(`${SEC} .sl-binary-code__sw:visible`).count(), 0);
  });
  await suite.test("pulsante del menu: SOLO tre lineette (nessun testo), nome accessibile, FUORI dalla tabella", async () => {
    const toggle = page.locator(`${SEC} .sl-menu-toggle`);
    assert.equal((await toggle.innerText()).trim(), "");
    assert.equal(await toggle.locator(".sl-menu-toggle__bar").count(), 3);
    assert.equal(await toggle.getAttribute("aria-label"), "Apri il pannello dell’interruttore");
    assert.equal(await toggle.getAttribute("aria-expanded"), "false");
    assert.equal(await toggle.evaluate((e) => !e.closest(".sl-binary-code__table-stage > .sl-binary-code__panel:first-child")), true);
  });
  await suite.test("pulsanti di salto rapido 1…5 sotto il titolo: portano alla tabella; Precedente/Successiva restano", async () => {
    assert.equal(await page.locator(`${SEC} .sl-binary-code__jumpb`).count(), 5);
    await gotoTable(5);
    assert.equal(await tableTitle(), "Tabella 5 di 5");
    assert.equal(await page.locator(`${SEC} .sl-binary-code__jumpb[aria-current=true]`).innerText(), "5");
    assert.equal(await page.locator(`${SEC} .sl-binary-code__jumpb:focus`).count(), 1, "il focus deve restare sul pulsante");
    await gotoTable(3);
    assert.equal(await tableTitle(), "Tabella 3 di 5");
    await page.click(`${SEC} ${btn("Successiva")}`);
    assert.equal(await tableTitle(), "Tabella 4 di 5");
    await page.click(`${SEC} ${btn("Precedente")}`);
    assert.equal(await tableTitle(), "Tabella 3 di 5");
    await gotoTable(1);
    assert.equal(await page.locator(`${SEC} ${btn("Precedente")}`).isDisabled(), true);
  });
  await suite.test("pulsanti 1…5 in orizzontale, anche su telefono", async () => assertJumpInRow(5));
  await suite.test("clic sul primo valore evidenziato: accende e spegne (aria-checked, illuminazione, nome accessibile)", async () => {
    await keyCell().click();
    assert.equal(await keyCell().getAttribute("aria-checked"), "true");
    assert.ok(await keyCell().evaluate((e) => e.classList.contains("is-on")));
    assert.equal(await keyCell().getAttribute("aria-label"), "Valore 1: ON");
    await keyCell().click();
    assert.equal(await keyCell().getAttribute("aria-checked"), "false");
    assert.equal(await keyCell().getAttribute("aria-label"), "Valore 1: OFF");
    assert.equal(await keyCell().evaluate((e) => e.classList.contains("is-on")), false);
    await keyCell().click(); // lasciato ON per il confronto col pannello
  });
  await suite.test("pannello: aperto dal menu, interruttore ON/OFF con 0/1 sincronizzato, SENZA la domanda; il pulsante si trasforma in X", async () => {
    const toggle = page.locator(`${SEC} .sl-menu-toggle`);
    const bar = (n) => toggle.locator(`.sl-menu-toggle__bar:nth-child(${n})`);
    await toggle.click();
    await page.waitForTimeout(300);
    assert.equal(await page.locator(panelSel).isVisible(), true);
    assert.equal(await toggle.getAttribute("aria-expanded"), "true");
    assert.equal(await toggle.getAttribute("aria-label"), "Chiudi il pannello dell’interruttore");
    assert.notEqual(await bar(1).evaluate((e) => getComputedStyle(e).transform), "none", "barra 1 ruotata");
    assert.equal(await bar(2).evaluate((e) => getComputedStyle(e).opacity), "0", "barra centrale sparita");
    assert.notEqual(await bar(3).evaluate((e) => getComputedStyle(e).transform), "none", "barra 3 ruotata");
    const panelText = await page.locator(panelSel).innerText();
    assert.ok(!/Il tuo numero compare/.test(panelText), "la domanda non deve comparire nel pannello");
    const sw = page.locator(`${panelSel} button[role=switch]`);
    assert.equal(await sw.getAttribute("aria-checked"), "true");
    assert.equal((await sw.locator(".sl-binary-code__sw-bit").innerText()).trim(), "1");
    assert.match(await sw.locator(".sl-binary-code__sw-lbl").innerText(), /ON/);
    await sw.click();
    assert.equal(await keyCell().getAttribute("aria-checked"), "false");
    assert.equal((await sw.locator(".sl-binary-code__sw-bit").innerText()).trim(), "0");
    assert.match(await sw.locator(".sl-binary-code__sw-lbl").innerText(), /OFF/);
    await keyCell().click();
    assert.equal(await sw.getAttribute("aria-checked"), "true");
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "binary-s1-panel-open.png"), fullPage: true });
  });
  await suite.test("pannello aperto: resta aperto cambiando tabella, riepilogo SÌ/NO coerente; il menu si sposta con il pannello; si chiude con la X", async () => {
    const stageBox = await page.evaluate(() => {
      const r = document.querySelector(".sl-binary-code__section:not([hidden]) .sl-menu-toggle").getBoundingClientRect();
      const p = document.querySelector(".sl-binary-code__section:not([hidden]) [id^=sl-binary-panel]").getBoundingClientRect();
      return { menuRight: r.right, panelLeft: p.left };
    });
    assert.ok(stageBox.menuRight <= stageBox.panelLeft + 1, "il pulsante sta sul bordo del pannello aperto");
    await page.click(`${SEC} ${btn("Successiva")}`);
    assert.equal(await page.locator(panelSel).isVisible(), true);
    assert.match(await page.locator(`${panelSel} .sl-binary-code__pills`).innerText(), /1: SÌ/);
    await page.click(`${SEC} .sl-menu-toggle`);
    await page.waitForTimeout(200);
    assert.equal(await page.locator(panelSel).isHidden(), true);
    assert.equal(await page.locator(`${SEC} .sl-menu-toggle`).getAttribute("aria-expanded"), "false");
  });
  await suite.test("effetto sorpresa: durante le tabelle non compare nessuna somma né alcun valore sommato", async () => {
    await setAnswers(5, 27);
    await gotoTable(5);
    const t = await page.locator(SEC).innerText();
    assert.ok(!/\d+\s*\+\s*\d+/.test(t), "trovata una somma");
    assert.ok(!/=\s*27/.test(t));
    await page.click(`${SEC} .sl-menu-toggle`);
    const t2 = await page.locator(SEC).innerText();
    assert.ok(!/\d+\s*\+\s*\d+/.test(t2));
    await page.click(`${SEC} .sl-menu-toggle`);
  });

  // --- 3b. Sezione 1: inserimento e risultato -------------------------------------------------------
  await page.click(`${SEC} ${btn("Continua")}`);
  await suite.test("inserimento: titolo e testo approvati (senza la frase sul confronto)", async () => {
    const t = await page.locator(SEC).innerText();
    assert.match(t, /Quale numero hai pensato\?/);
    assert.match(t, /Inserisci il numero che lo studente ha scelto mentalmente\./);
    assert.ok(!/confronter/.test(t));
    assert.equal(await page.locator(`${SEC} form input`).getAttribute("inputmode"), "numeric");
    assert.equal(await page.locator(`${SEC} form input`).getAttribute("type"), "text");
  });
  for (const bad of ["", "   ", "0", "-4", "3.5", "abc", "1e2", "+5"]) {
    await suite.test(`inserimento: "${bad}" rifiutato con messaggio neutro`, async () => {
      await verify(bad);
      assert.equal((await page.locator(`${SEC} .sl-input__helper`).innerText()).trim(), "Inserisci un numero intero positivo.");
    });
  }
  await suite.test("inserimento: oltre 16 cifre rifiutato (unico tetto, tecnico)", async () => {
    await verify("99999999999999999");
    assert.match(await page.locator(`${SEC} .sl-input__helper`).innerText(), /al massimo 16 cifre/);
  });
  await verify("27");
  await page.waitForFunction(() => /=\s*27/.test(document.querySelector(".sl-binary-code__section:not([hidden]) .sl-binary-code__sum")?.textContent || ""), null, { timeout: 8000 });
  await suite.test("risultato 27: numero pensato/ricavato, sequenza 11011₂, stati 16-8-4-2-1, somma 16 + 8 + 2 + 1 = 27, conferma", async () => {
    const t = await page.locator(SEC).innerText();
    assert.match(t, /Numero pensato\s*27/); assert.match(t, /Numero ricavato\s*27/); assert.match(t, /11011₂/);
    assert.match(t, /16 \+ 8 \+ 2 \+ 1 = 27/);
    assert.match(t, /coincide con il numero pensato: 27/);
    assert.deepEqual(await page.locator(`${SEC} .sl-binary-code__state span`).allTextContents(), ["16", "8", "4", "2", "1"]);
    assert.deepEqual(await page.locator(`${SEC} .sl-binary-code__state b`).allTextContents(), ["1", "1", "0", "1", "1"]);
  });
  const edit = async (value) => { await page.click(`${SEC} ${btn("Modifica il numero")}`); await verify(value); };
  await edit(22);
  await suite.test("risultato non coincidente (22 con interruttori = 27): segnala la discrepanza senza toccare gli interruttori", async () => {
    const t = await page.locator(`${SEC} .sl-binary-code__callout--warn`).innerText();
    assert.match(t, /27/); assert.match(t, /22/); assert.match(t, /ripeti la verifica/);
    assert.deepEqual(await page.locator(`${SEC} .sl-binary-code__state b`).allTextContents(), ["1", "1", "0", "1", "1"]);
  });
  await edit(40);
  await suite.test("numero oltre 31 (40, interruttori = 27): accettato, risultato effettivo, limite 31, nessun suggerimento", async () => {
    const t = await page.locator(SEC).innerText();
    assert.match(t, /non può essere ottenuto con questa configurazione/);
    assert.match(t, /Il risultato dei cinque interruttori è 27, mentre il numero inserito è 40\. Il valore massimo rappresentabile è 31\./);
    assert.match(t, /1 \+ 2 \+ 4 \+ 8 \+ 16 = 31/);
    assert.ok(!/sesto|aggiung|serve il valore 32|aumentare|altro interruttore|nuovo foglio/i.test(t), "anticipazione della soluzione");
  });
  await edit(1000000);
  await suite.test("numero molto grande (1000000): accettato e messaggio dinamico corretto", async () => {
    const t = await page.locator(SEC).innerText();
    assert.match(t, /numero inserito è 1000000/); assert.match(t, /massimo rappresentabile è 31/);
  });
  await page.click(`${SEC} ${btn("Torna alle tabelle")}`);
  for (let i = 1; i <= 5; i += 1) { await gotoTable(i); if ((await keyCell().getAttribute("aria-checked")) === "true") await keyCell().click(); }
  await page.click(`${SEC} ${btn("Continua")}`).catch(async () => { await gotoTable(5); await page.click(`${SEC} ${btn("Continua")}`); });
  await verify(40);
  await suite.test("tutti gli interruttori spenti e numero 40: risultato 0 gestito ('nessun interruttore attivo'), sequenza 00000₂, nessun suggerimento", async () => {
    const t = await page.locator(SEC).innerText();
    assert.match(t, /Nessun interruttore è attivo: il risultato è 0, mentre il numero inserito è 40\. Il valore massimo rappresentabile è 31\./);
    assert.match(t, /00000₂/); assert.match(t, /Nessun interruttore attivo: 0/);
    assert.ok(!/sesto|aggiung|serve il valore 32|aumentare/i.test(t));
  });

  await suite.test("S1: ogni numero da 1 a 31 compilato dalle tabelle viene indovinato (ricavato, sequenza e somma corretti)", async () => {
    for (let n = 1; n <= 31; n += 1) {
      await page.click(`${SEC} ${btn("Torna alle tabelle")}`);
      await setAnswers(5, n);
      await gotoTable(5);
      await page.click(`${SEC} ${btn("Continua")}`);
      await verify(n);
      await page.waitForSelector(`${SEC} .sl-binary-code__facts`);
      const t = await page.locator(SEC).innerText();
      assert.match(t, new RegExp(`Numero ricavato\\s*${n}\\b`), `n=${n}`);
      assert.match(t, new RegExp(`${n.toString(2).padStart(5, "0")}₂`), `bin n=${n}`);
      assert.match(t, /coincide con il numero pensato/, `esito n=${n}`);
    }
  });

  // --- Sezione 2 -------------------------------------------------------------------------------------
  await select(SELECTORS[1]);
  const step = (i) => page.locator(`${SEC} .sl-disk-compare__step >> nth=${i}`);
  const proceed = () => page.locator(`${SEC} ${btn("Prosegui")}`);
  const unlocked = (i) => page.waitForFunction((k) => {
    const b = document.querySelectorAll(".sl-binary-code__section:not([hidden]) .sl-disk-compare__step")[k];
    return b && b.getAttribute("aria-disabled") !== "true";
  }, i, { timeout: 30000 });
  await suite.test("Sezione 2: sei passaggi, il primo parte da solo, gli altri bloccati con lucchetto e testo", async () => {
    assert.equal(await page.locator(`${SEC} .sl-disk-compare__step`).count(), 6);
    assert.equal(await step(5).getAttribute("aria-disabled"), "true");
    assert.match(await step(5).innerText(), /bloccato/);
  });
  for (let i = 0; i < 3; i += 1) {
    await unlocked(i + 1);
    await suite.test(`Sezione 2: il passaggio ${i + 1} si completa e sblocca il successivo`, async () => { assert.notEqual(await step(i + 1).getAttribute("aria-disabled"), "true"); });
    await proceed().click();
  }
  await page.waitForFunction(() => document.querySelector(".sl-binary-code__axis span.out.is-in"), null, { timeout: 30000 });
  const numberField = `${SEC} .sl-binary-code__inline input`;
  const axisOut = () => page.locator(".sl-binary-code__axis span.out");
  await suite.test("passaggio 4: testo esatto «…ma non per» + casella (predefinito 40); grafico e domanda con lo stesso numero", async () => {
    const first = await page.locator(`${SEC} .sl-binary-code__text`).first().evaluate((e) => `${e.firstChild.textContent}|${e.querySelector("input").value}`);
    assert.equal(first, "Il gioco ha funzionato da 1 a 31, ma non per|40");
    assert.equal(await axisOut().innerText(), "40");
    assert.match(await page.locator(`${SEC} .sl-binary-code__quote`).innerText(), /rappresentare anche il numero 40\?$/);
  });
  await page.fill(numberField, "55");
  await suite.test("passaggio 4: digitando 55 il numero in giallo e la domanda si aggiornano; la barra resta a 31 e il marcatore sta fuori", async () => {
    assert.equal(await axisOut().innerText(), "55");
    assert.match(await page.locator(`${SEC} .sl-binary-code__quote`).innerText(), /il numero 55\?$/);
    const pos = await page.evaluate(() => {
      const bar = document.querySelector(".sl-binary-code__bar").getBoundingClientRect();
      const out = document.querySelector(".sl-binary-code__axis span.out").getBoundingClientRect();
      return [bar.right, out.left + out.width / 2];
    });
    assert.ok(pos[1] > pos[0]);
  });
  await suite.test("passaggio 4: nessun limite massimo — 1000000 accettato, scala spezzata dichiarata, domanda aggiornata", async () => {
    await page.fill(numberField, "1000000");
    assert.equal(await axisOut().innerText(), "1000000");
    assert.match(await page.locator(`${SEC} .sl-binary-code__quote`).innerText(), /il numero 1000000\?$/);
    assert.equal(await page.locator(`${SEC} .sl-binary-code__axis .brk`).isVisible(), true);
    assert.match(await page.locator(SEC).innerText(), /Scala non proporzionale/);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth), false);
  });
  for (const bad of ["", "12", "31", "abc", "3.5", "0", "99999999999999999"]) {
    await suite.test(`passaggio 4: "${bad}" non accettato, il grafico resta all'ultimo valore valido`, async () => {
      await page.fill(numberField, bad);
      assert.match(await page.locator(`${SEC} p[role=alert]`).innerText(), /maggiore di 31|al massimo 16 cifre/);
      assert.equal(await axisOut().innerText(), "1000000");
    });
  }
  await page.fill(numberField, "55");
  await unlocked(4);
  await proceed().click();
  await suite.test("passaggio 5: il 32 NON compare prima dell'azione del docente; Prosegui bloccato", async () => {
    await page.waitForTimeout(500);
    const t = (await page.locator(SEC).innerText()).replace(/Passaggio \d+ di \d+/g, "");
    assert.ok(!/\b32\b/.test(t), "32 anticipato");
    assert.equal(await proceed().isDisabled(), true);
    assert.equal(await step(5).getAttribute("aria-disabled"), "true");
  });
  await suite.test("passaggio 5: due livelli di suggerimento, ancora senza il 32", async () => {
    await page.click(`${SEC} ${btn("Mostra un suggerimento")}`);
    assert.match(await page.locator(`${SEC} .sl-binary-code__callout`).first().innerText(), /raddoppia/);
    await page.click(`${SEC} ${btn("Mostra la sequenza")}`);
    const seq = await page.locator(`${SEC} .sl-binary-code__seq`).innerText();
    assert.match(seq, /\?/); assert.ok(!/32/.test(seq));
  });
  await page.click(`${SEC} ${btn("Rivela la soluzione")}`);
  await page.waitForFunction(() => /110111₂ = 55₁₀/.test(document.querySelector(".sl-binary-code__section:not([hidden])").innerText), null, { timeout: 20000 });
  await suite.test("passaggio 5 con 55: 32 rivelato, 55 = 32 + 16 + 4 + 2 + 1, sequenza e ordine di lettura dinamici", async () => {
    const t = await page.locator(SEC).innerText();
    assert.match(t, /Il valore successivo è 32, il doppio di 16\./);
    assert.match(t, /Con 6 interruttori: 55 = 32 \+ 16 \+ 4 \+ 2 \+ 1\. In ordine di lettura \(32, 16, 8, 4, 2, 1\) la sequenza è 110111₂ = 55₁₀\./);
    assert.match(t, /1\|2\|4\|8\|16\|32 = 1\|1\|1\|0\|1\|1 → 110111₂ = 55₁₀/);
    assert.ok(!/40/.test(t));
    assert.match(t, /nella capacità limitata del sistema iniziale/);
  });
  await unlocked(5);
  await suite.test("passaggio 5 completato: si sblocca il 6", async () => { assert.notEqual(await step(5).getAttribute("aria-disabled"), "true"); });
  await suite.test("Rivedi il passaggio 4: il numero digitato (55) è conservato", async () => {
    await step(3).click();
    await page.waitForFunction(() => document.querySelector(".sl-binary-code__axis span.out.is-in"), null, { timeout: 20000 });
    assert.equal(await page.locator(numberField).inputValue(), "55");
    assert.equal(await axisOut().innerText(), "55");
  });
  await suite.test("passaggio 5 con un numero oltre 63 (1000000): si continua a raddoppiare, 20 interruttori, sequenza giusta", async () => {
    await page.fill(numberField, "1000000");
    await unlocked(4);
    await step(4).click();
    await page.waitForTimeout(400);
    await page.click(`${SEC} ${btn("Rivela la soluzione")}`);
    const bin = (1000000).toString(2);
    await page.waitForFunction((b) => document.querySelector(".sl-binary-code__section:not([hidden])").innerText.includes(`${b}₂ = 1000000₁₀`), bin, { timeout: 30000 });
    const t = await page.locator(SEC).innerText();
    assert.match(t, /Con 20 interruttori: 1000000 = /);
    assert.equal(await page.locator(`${SEC} .sl-binary-code__swrow .c:visible`).count(), 20);
  });
  await suite.test("passaggio 6: testo dei due motivi con 'Continua' e le cinque scene con binario; attesa tra le scene", async () => {
    await unlocked(5);
    await step(5).click();
    const t = await page.locator(SEC).innerText();
    assert.match(t, /Questo gioco serve a due motivi/); assert.match(t, /una decisione tra 0 e 1/);
    await page.click(`${SEC} ${btn("Continua")}`);
    const stamps = [];
    const t0 = Date.now();
    for (let k = 0; k < 5; k += 1) {
      await page.waitForFunction((i) => {
        const on = [...document.querySelectorAll(".sl-binary-code__room .sl-binary-code__scn")].map((g) => g.classList.contains("is-in"));
        return on[i] && on.filter(Boolean).length === 1 && document.querySelectorAll(".sl-binary-code__bits.is-in .row.is-in").length >= 6;
      }, k, { timeout: 60000 });
      stamps.push(Date.now() - t0);
      if (k === 0) {
        const rows = await page.locator(".sl-binary-code__bits text.row:not(.lab)").evaluateAll((n) => n.slice(0, 2).map((x) => x.textContent));
        assert.deepEqual(rows, ["01010110", "01100001"], "ASCII di «Va»");
      }
    }
    assert.ok(stamps.every((s, i) => i === 0 || s - stamps[i - 1] >= 400), `attese tra le scene: ${stamps}`);
    await page.waitForFunction(() => /Dietro ogni azione/.test(document.body.innerText), null, { timeout: 30000 });
  });
  await suite.test("pausa tra le scene configurata a 5000 ms nel JSON (5 secondi a velocità 1x)", async () => { assert.equal(data.lesson.steps[5].pauseMs, 5000); });

  // --- Sezione 3 -------------------------------------------------------------------------------------
  await select(SELECTORS[2]);
  await suite.test("Sezione 3: costruzione del sesto foglio (6 fogli, il sesto compare) e pulsante per rivederla", async () => {
    await page.waitForFunction(() => document.querySelector(".sl-binary-code__msheet.new.is-in"), null, { timeout: 15000 });
    assert.equal(await page.locator(`${SEC} .sl-binary-code__msheet`).count(), 6);
    assert.equal(await page.locator(`${SEC} ${btn("Rivedi la costruzione")}`).count(), 1);
  });
  await page.click(`${SEC} ${btn("Inizia il gioco")}`);
  await suite.test("S3 tabelle: 32 numeri, 6 salti rapidi, tabella sola, nome terzo selettore ambiguo", async () => {
    assert.equal(await tableTitle(), "Tabella 1 di 6");
    assert.equal(await page.locator(`${SEC} .sl-binary-code__table .sl-binary-code__cell`).count(), 32);
    assert.equal(await page.locator(`${SEC} .sl-binary-code__jumpb`).count(), 6);
    assert.equal(await page.locator(panelSel).isHidden(), true);
    await gotoTable(6);
    assert.equal(await keyCell().textContent(), "32");
    assert.ok(!/sesto|aggiung/i.test(SELECTORS[2]));
  });
  await suite.test("pulsanti 1…6 in orizzontale, anche su telefono", async () => assertJumpInRow(6));
  await suite.test("S3: le sei tabelle mostrate coincidono con gli elenchi del documento", async () => {
    for (const [i, w] of [1, 2, 4, 8, 16, 32].entries()) {
      await gotoTable(i + 1);
      const nums = (await page.locator(`${SEC} .sl-binary-code__table li`).allTextContents()).map(Number);
      assert.deepEqual(nums, L6[w], `foglio ${w}`);
    }
  });
  await suite.test("S3: 40 = 101000₂ (32 ON, 8 ON): esito corretto con sei interruttori; 63 non coincide; 64 e 0 rifiutati", async () => {
    await setAnswers(6, 40);
    await gotoTable(6);
    await page.click(`${SEC} ${btn("Continua")}`);
    for (const bad of ["0", "64", "-1", "2.5", "x", ""]) { await verify(bad); assert.match(await page.locator(`${SEC} .sl-input__helper`).innerText(), /numero intero/); }
    await verify(40);
    await page.waitForFunction(() => /=\s*40/.test(document.querySelector(".sl-binary-code__section:not([hidden]) .sl-binary-code__sum")?.textContent || ""), null, { timeout: 8000 });
    const t = await page.locator(SEC).innerText();
    assert.match(t, /101000₂/); assert.match(t, /32 \+ 8 = 40/); assert.match(t, /coincide con il numero pensato: 40/);
    assert.equal(await page.locator(`${SEC} .sl-binary-code__state`).count(), 6);
    await edit(63);
    assert.match(await page.locator(`${SEC} .sl-binary-code__callout--warn`).innerText(), /è 40, mentre il numero inserito è 63/);
  });
  await suite.test("S3: ogni numero da 1 a 63 compilato dalle sei tabelle viene indovinato", async () => {
    for (let n = 1; n <= 63; n += 1) {
      await page.click(`${SEC} ${btn("Torna alle tabelle")}`);
      await setAnswers(6, n);
      await gotoTable(6);
      await page.click(`${SEC} ${btn("Continua")}`);
      await verify(n);
      await page.waitForSelector(`${SEC} .sl-binary-code__facts`);
      const t = await page.locator(SEC).innerText();
      assert.match(t, new RegExp(`Numero ricavato\\s*${n}\\b`), `n=${n}`);
      assert.match(t, new RegExp(`${n.toString(2).padStart(6, "0")}₂`), `bin n=${n}`);
    }
  });
  await suite.test("S3: «Perché le potenze di 2?» mostra combinazioni, massimo 2ⁿ − 1 e il chiarimento sul 32", async () => {
    await page.click(`${SEC} ${btn("Perché le potenze di 2?")}`);
    for (let i = 0; i < 5; i += 1) await page.click(`${SEC} ${btn("Mostra il passo successivo")}`);
    const t = await page.locator(`${SEC} table`).innerText();
    assert.match(t, /2⁵ = 32/); assert.match(t, /da 0 a 31 \(32 numeri\)/);
    assert.match(await page.locator(SEC).innerText(), /32 combinazioni non significano che il massimo sia 32/);
    await page.click(`${SEC} ${btn("Mostra tutto")}`);
    assert.match(await page.locator(`${SEC} table`).innerText(), /da 0 a 63 \(64 numeri\)/);
  });
  await suite.test("S3: scheda di chiusura con la frase conclusiva", async () => {
    await page.click(`${SEC} ${btn("Scheda di chiusura")}`);
    assert.equal((await page.locator(`${SEC} .sl-binary-code__closing`).innerText()).trim(), "Avete appena costruito da soli quello che un minuto fa non sapevate fare. Non vi ho dato un nuovo “fai così”, quindi un’istruzione. Vi ho dato il perché.");
  });

  // --- Sezione 4 -------------------------------------------------------------------------------------
  await select(SELECTORS[3]);
  const guided = async (num) => {
    const ws = M.descendingWeights(num);
    let rem = num;
    for (const w of ws) {
      const fits = w <= rem;
      await page.click(`${SEC} ${btn(fits ? "SÌ: accendo" : "NO: resta spento")}`);
      if (fits) rem -= w;
    }
  };
  await suite.test("S4: parte da 37 (decisioni SÌ/NO dal valore più grande) → 100101₂ con spiegazioni", async () => {
    assert.match(await page.locator(SEC).innerText(), /37/);
    await guided(37);
    assert.match(await page.locator(SEC).innerText(), /Completato: 37 = 100101₂/);
  });
  await suite.test("S4: risposta sbagliata → spiegazione neutra, non avanza", async () => {
    await page.fill(`${SEC} form input`, "5");
    await page.click(`${SEC} ${btn("Usa questo numero")}`);
    await page.click(`${SEC} ${btn("SÌ: accendo")}`);
    const t = await page.locator(SEC).innerText();
    assert.match(t, /32 è più grande di 5/); assert.match(t, /Il valore 32 sta nel numero che rimane \(5\)/);
  });
  await suite.test("S4: nessun limite massimo — numeri oltre 63 (1000, 123456789) in modo guidato con le posizioni necessarie", async () => {
    for (const n of [1000, 123456789]) {
      await page.fill(`${SEC} form input`, String(n));
      await page.click(`${SEC} ${btn("Usa questo numero")}`);
      assert.equal(await page.locator(`${SEC} .sl-binary-code__board > li`).count(), M.descendingWeights(n).length);
      await guided(n);
      assert.match(await page.locator(SEC).innerText(), new RegExp(`Completato: ${n} = ${n.toString(2)}₂`));
    }
  });
  await suite.test("S4: modo libero con un numero grande (100): 7 interruttori, somma, obiettivo raggiunto con 64 + 32 + 4", async () => {
    await page.fill(`${SEC} form input`, "100");
    await page.click(`${SEC} ${btn("Usa questo numero")}`);
    await page.click(`${SEC} ${btn("Libera")}`);
    assert.equal(await page.locator(`${SEC} .sl-binary-code__board button[role=switch]`).count(), 7);
    for (const w of [64, 32, 4]) await page.click(`${SEC} button[role=switch][aria-label='Valore ${w}: OFF']`);
    assert.match(await page.locator(SEC).innerText(), /Obiettivo raggiunto: 100 = 1100100₂/);
  });
  await suite.test("S4: numeri non validi rifiutati; oltre 16 cifre rifiutato", async () => {
    for (const [bad, re] of [["0", /numero intero positivo/], ["-5", /numero intero positivo/], ["3.5", /numero intero positivo/], ["12345678901234567", /al massimo 16 cifre/]]) {
      await page.fill(`${SEC} form input`, bad);
      await page.click(`${SEC} ${btn("Usa questo numero")}`);
      assert.match(await page.locator(`${SEC} .sl-input__helper`).innerText(), re, bad);
    }
  });
  await suite.test("S4: «Dal binario al numero»: somma delle cifre 1; sequenza lunga personalizzata (40 cifre) accettata; non valide e >50 rifiutate", async () => {
    await page.click(`${SEC} ${btn("Dal binario al numero")}`);
    const digits = page.locator(`${SEC} .sl-binary-code__dig`);
    assert.equal(await digits.count(), 6);
    for (let i = 0; i < 6; i += 1) await digits.nth(i).click();
    assert.match(await page.locator(`${SEC} .sl-binary-code__callout:visible`).innerText(), /101101₂ = 32 \+ 8 \+ 4 \+ 1 = 45/);
    for (const bad of ["102", "0000", "abc", "1".repeat(51)]) {
      await page.fill(`${SEC} form input`, bad);
      await page.click(`${SEC} ${btn("Usa questa sequenza")}`);
      assert.match(await page.locator(`${SEC} .sl-input__helper`).innerText(), /solo cifre 0 e 1|al massimo 50 cifre/);
    }
    await page.fill(`${SEC} form input`, "1".repeat(40));
    await page.click(`${SEC} ${btn("Usa questa sequenza")}`);
    assert.equal(await page.locator(`${SEC} .sl-binary-code__dig`).count(), 40);
    const all = page.locator(`${SEC} .sl-binary-code__dig`);
    for (let i = 0; i < 40; i += 1) await all.nth(i).click();
    assert.match(await page.locator(`${SEC} .sl-binary-code__sum:visible`).innerText(), new RegExp(`Totale: ${2 ** 40 - 1}`));
  });

  // --- Stato conservato e riavvio di una sola sezione --------------------------------------------------
  await suite.test("navigazione libera: ogni sezione conserva il proprio stato; «Ricomincia» agisce solo sulla sezione corrente", async () => {
    await select(SELECTORS[0]);
    assert.match(await page.locator(SEC).innerText(), /Risultato|Quale numero|Tabella/);
    await select(SELECTORS[3]);
    assert.match(await page.locator(SEC).innerText(), /Quanto vale questa sequenza/);
    await page.click(`${SEC} ${btn("Ricomincia sezione")}`);
    assert.match(await page.locator(SEC).innerText(), /Numero da rappresentare/);
    await select(SELECTORS[2]);
    assert.match(await page.locator(SEC).innerText(), /Risultato|Quale numero|Tabella|La sfida continua/);
    await select(SELECTORS[0]);
    await page.click(`${SEC} ${btn("Ricomincia sezione")}`);
    assert.match(await page.locator(SEC).innerText(), /Il gioco dei cinque fogli/);
    assert.equal(await page.locator(`${SEC} ${btn("Inizia il gioco")}`).count(), 1);
    await select(SELECTORS[1]);
    assert.equal(await page.locator(`${SEC} .sl-disk-compare__step`).count(), 6);
  });
  await suite.test("Sezione 2 «Ricomincia»: azzera solo questa sezione e il numero torna a 40", async () => {
    await page.click(`${SEC} ${btn("Ricomincia")}`);
    await page.waitForTimeout(300);
    await unlocked(0);
    assert.equal(await step(1).getAttribute("aria-disabled"), "true");
  });

  // --- Tastiera ----------------------------------------------------------------------------------------
  await select(SELECTORS[0]);
  await page.click(`${SEC} ${btn("Inizia il gioco")}`);
  await suite.test("tastiera: il menu si apre/chiude con Invio, il valore evidenziato con Spazio", async () => {
    await page.focus(`${SEC} .sl-menu-toggle`);
    await page.keyboard.press("Enter");
    assert.equal(await page.locator(panelSel).isVisible(), true);
    await page.keyboard.press("Enter");
    assert.equal(await page.locator(panelSel).isHidden(), true);
    await keyCell().focus();
    await page.keyboard.press("Space");
    assert.equal(await keyCell().getAttribute("aria-checked"), "true");
    await page.keyboard.press("Space");
    assert.equal(await keyCell().getAttribute("aria-checked"), "false");
  });

  // --- Tema scuro e responsive -----------------------------------------------------------------------
  await suite.test("tema scuro: la cella evidenziata accesa ha riempimento primary-600 con testo chiaro", async () => {
    await page.evaluate(() => document.documentElement.setAttribute("data-theme", "dark"));
    await keyCell().click();
    await page.waitForTimeout(150);
    const style = await keyCell().evaluate((e) => ({ bg: getComputedStyle(e).backgroundColor, color: getComputedStyle(e).color }));
    assert.equal(style.bg, "rgb(57, 81, 224)");
    assert.notEqual(style.color, style.bg);
    await page.evaluate(() => document.documentElement.setAttribute("data-theme", "light"));
  });
  for (const width of [375, 768, 1024]) {
    await suite.test(`${width}px: nessun overflow orizzontale in tutte le sezioni (anche con pannello aperto)`, async () => {
      await page.setViewportSize({ width, height: 800 });
      for (const name of SELECTORS) {
        await select(name);
        await page.waitForTimeout(150);
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth), false, `${name} a ${width}px`);
      }
      await select(SELECTORS[0]);
      if ((await page.locator(`${SEC} .sl-menu-toggle`).count()) && (await page.locator(`${SEC} .sl-binary-code__table`).count())) {
        await page.click(`${SEC} .sl-menu-toggle`);
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth), false);
        await page.click(`${SEC} .sl-menu-toggle`);
      }
    });
  }
  await page.setViewportSize({ width: 1280, height: 900 });

  // --- Etica e console ----------------------------------------------------------------------------------
  await suite.test("etica: nessuna richiesta di rete verso host esterni durante l'intero scenario", async () => { assert.deepEqual(external, []); });
  await suite.test("console: nessun errore JavaScript durante l'intero scenario", async () => { assert.deepEqual(pageErrors, []); });

  await browser.close();
  await server.close();
  return suite.summary();
}

module.exports = { run };

if (require.main === module) {
  run().then((result) => process.exit(result.failed > 0 ? 1 : 0));
}
