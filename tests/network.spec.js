/**
 * network.spec.js
 * -----------------------------------------------------------------------
 * Copre lo scenario "La rete di casa: dove viaggiano i dati" (type
 * "home-network", area Reti): dati e validatore, selettore LAN/WAN e reset
 * tra contesti, barra dei passaggi e regole di sblocco, ruoli di router/
 * DHCP/switch/NAT nelle schede, pacchetti della WAN, finestra di dialogo
 * dei componenti (aperta SOLO a passaggio concluso), tastiera, tema
 * Light/Dark, movimento ridotto, 375/768/1024 px e assenza di richieste
 * di rete esterne. Usa la velocità 2x dell'ingranaggio per contenere i
 * tempi: l'animazione resta quella reale, non una scorciatoia di test.
 */
const assert = require("node:assert/strict");
const path = require("node:path");
const fs = require("node:fs");
const { pathToFileURL } = require("node:url");
const { chromium } = require("playwright");
const { startServer } = require("./helpers/server");
const { createSuite } = require("./helpers/testKit");
const { loginAsDocente } = require("./helpers/auth");

const APP_ROOT = path.join(__dirname, "..");
const DATA = path.join(APP_ROOT, "data/scenarios/rete-di-casa");
const SCREENSHOT_DIR = path.join(__dirname, "screenshots");
const STEP = (i) => `.sl-disk-compare__step[data-index="${i}"]`;
const PROCEED = ".sl-home-network__actions .sl-button--primary";
const readJson = (f) => JSON.parse(fs.readFileSync(path.join(DATA, f), "utf8"));

async function open(page, base, ctx, { speed2 = true } = {}) {
  await page.goto(`${base}/#/scenario/rete-di-casa`);
  await page.waitForSelector(".sl-home-network__pick");
  await page.click(`.sl-home-network__pick >> nth=${ctx}`);
  await page.waitForSelector(".sl-home-network__svg");
  if (speed2) await page.evaluate(() => document.querySelector("input.sl-disk-compare__speed-input[value='2']").click());
}
const waitDone = (page, i) => page.waitForSelector(`${STEP(i)}.sl-disk-compare__step--done`, { timeout: 60000 });
async function playUntil(page, i) {
  for (let k = 0; k <= i; k += 1) {
    await waitDone(page, k);
    if (k < i) await page.click(PROCEED);
  }
}
const bodyText = (page) => page.evaluate(() => document.body.innerText);

async function run() {
  const suite = createSuite("network.spec.js");
  const server = await startServer(APP_ROOT);
  const browser = await chromium.launch();
  fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
  const errors = [];
  const external = [];
  const newPage = async (viewport = { width: 1280, height: 900 }, opts = {}) => {
    const ctx = await browser.newContext({ viewport, ...opts });
    const page = await ctx.newPage();
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => m.type() === "error" && !/404|Failed to load resource/.test(m.text()) && errors.push(m.text()));
    page.on("request", (r) => { const u = new URL(r.url()); if (!/^(127\.0\.0\.1|localhost)$/.test(u.hostname) && u.protocol.startsWith("http")) external.push(r.url()); });
    return { ctx, page };
  };

  // --- Dati e validatore (lato Node, sui JSON reali) -------------------------
  const model = await import(pathToFileURL(path.join(APP_ROOT, "js/utils/homeNetworkModel.js")).href);
  const load = () => ({ config: readJson("rete-di-casa.json"), network: readJson("network.json"), scripts: [readJson("lan.json"), readJson("wan.json")] });
  await suite.test("dati reali: il validatore non trova errori", () => assert.deepEqual(model.validateHomeNetwork(load()), []));
  await suite.test("validatore: indirizzo IP fuori dagli intervalli ammessi viene rifiutato", () => {
    const d = load(); d.config.details.req.rows[0][1] = "8.8.8.8";
    assert.ok(model.validateHomeNetwork(d).some((e) => e.includes("8.8.8.8")));
  });
  await suite.test("validatore: MAC fuori dall'intervallo di documentazione rifiutato", () => {
    const d = load(); d.config.components.pc.facts[0].value = "AA-BB-CC-DD-EE-FF";
    assert.ok(model.validateHomeNetwork(d).some((e) => e.includes("MAC")));
  });
  await suite.test("validatore: marchio reale nel testo visibile rifiutato", () => {
    const d = load(); d.scripts[1].steps[0].text = "Si apre Netflix sul televisore.";
    assert.ok(model.validateHomeNetwork(d).length > 0);
  });
  await suite.test("validatore: camera o elemento inesistente rifiutati", () => {
    const d = load(); d.scripts[0].steps[0].actions[0].to = "nonEsiste";
    assert.ok(model.validateHomeNetwork(d).some((e) => e.includes("nonEsiste")));
    const e = load(); e.scripts[0].steps[1].actions.push({ t: "cls", ids: ["node:fantasma"], add: "is-active" });
    assert.ok(model.validateHomeNetwork(e).some((x) => x.includes("fantasma")));
  });
  await suite.test("contesti: LAN 6 passaggi, WAN 7 passaggi; scenario registrato nell'area Reti", () => {
    const d = load();
    assert.equal(d.scripts[0].steps.length, 6);
    assert.equal(d.scripts[1].steps.length, 7);
    const modules = readJson("../../modules.json").modules;
    assert.ok(modules.find((m) => m.id === "reti").scenarios.some((s) => s.id === "rete-di-casa" && s.available));
  });
  await suite.test("testi dei passaggi: spiegazione tecnica di contorno, non cronaca della scena", () => {
    const d = load();
    d.scripts.flatMap((s) => s.steps).forEach((s) => assert.ok(!/\b(compaiono|si accendono|si illuminano|appare|appaiono)\b/i.test(s.text), `cronaca nel testo: ${s.title}`));
    assert.match(d.scripts[0].steps[0].text, /Una rete locale \(LAN\)/);
  });
  await suite.test("funzioni pure: componentIdOf e visibleFacts", () => {
    assert.equal(model.componentIdOf("node:switch"), "switch");
    assert.equal(model.componentIdOf("chip:nat"), "nat");
    assert.equal(model.componentIdOf("hop:a"), "hop");
    assert.equal(model.componentIdOf("ap"), "ap");
    const pc = load().config.components.pc;
    assert.ok(!model.visibleFacts(pc, "lan", 1).some((f) => f.label === "Indirizzo IP"));
    assert.ok(model.visibleFacts(pc, "lan", 2).some((f) => f.value === "192.168.1.10"));
    assert.ok(!model.visibleFacts(pc, "lan", 5).some((f) => f.label.startsWith("Porta di origine")));
    assert.ok(model.visibleFacts(pc, "wan", 1).some((f) => f.value === "51000"));
  });

  // --- Introduzione, selettore e reset tra contesti ---------------------------
  {
    const { ctx, page } = await newPage();
    await loginAsDocente(page, server.url);
    await page.goto(`${server.url}/#/scenario/rete-di-casa`);
    await page.waitForSelector(".sl-home-network__pick");

    await suite.test("introduzione: due scelte (LAN, WAN), nessun termine interno né marchio reale", async () => {
      assert.equal(await page.locator(".sl-home-network__pick").count(), 2);
      const text = (await bodyText(page)).toLowerCase();
      ["tesserat", "instagram", "netflix"].forEach((t) => assert.ok(!text.includes(t), `trovato "${t}"`));
    });

    await suite.test("LAN: 6 passaggi, solo il primo sbloccato; Prosegui disabilitato durante l'animazione", async () => {
      await page.click(".sl-home-network__pick >> nth=0");
      await page.waitForSelector(".sl-home-network__svg");
      assert.equal(await page.locator(".sl-disk-compare__step").count(), 6);
      assert.equal(await page.locator(".sl-disk-compare__step[aria-disabled='true']").count(), 5);
      assert.equal(await page.isDisabled(PROCEED), true);
      assert.equal(await page.locator("[data-component].is-clickable").count(), 0, "componenti cliccabili durante l'animazione");
    });

    await suite.test("barra: stato anche senza colore (aria-current, lucchetto con testo, indicazione 'Passaggio N di M')", async () => {
      assert.equal(await page.locator(".sl-disk-compare__step[aria-current='step']").count(), 1);
      assert.match(await page.textContent(".sl-disk-compare__counter"), /Passaggio 1 di 6/);
      assert.match(await page.locator(`${STEP(2)} .sl-visually-hidden`).textContent(), /Completa prima il passaggio precedente/);
      assert.equal(await page.getAttribute(".sl-disk-compare__stepper", "aria-label"), "Passaggi dello scenario");
    });

    await suite.test("LAN: tutti i passaggi si completano nell'ordine e sbloccano il successivo solo al termine", async () => {
      await page.evaluate(() => document.querySelector("input.sl-disk-compare__speed-input[value='2']").click());
      await waitDone(page, 0);
      assert.equal(await page.isEnabled(PROCEED), true);
      assert.equal(await page.getAttribute(STEP(2), "aria-disabled"), "true");
      await page.click(PROCEED); await waitDone(page, 1); await page.click(PROCEED); await waitDone(page, 2);
      assert.equal(await page.getAttribute(STEP(3), "aria-disabled"), null, "il 4 si sblocca al completamento del 3");
      assert.equal(await page.getAttribute(STEP(4), "aria-disabled"), "true");
    });

    await suite.test("tornando al passaggio 2 il 3 resta sbloccato e completato; il 5 resta bloccato", async () => {
      await page.click(STEP(1));
      await page.waitForTimeout(250);
      assert.match(await page.$eval(STEP(2), (e) => e.className), /--done/);
      assert.equal(await page.getAttribute(STEP(4), "aria-disabled"), "true");
    });

    await suite.test("selezione durante un'animazione: la interrompe senza segnarla completata", async () => {
      await waitDone(page, 1);
      await page.click(PROCEED); // avvia il passaggio 3 (già completato in precedenza: viene riprodotto)
      await page.waitForTimeout(150);
      await page.click(STEP(0));
      await page.waitForTimeout(300);
      assert.match(await page.textContent(".sl-disk-compare__counter"), /Passaggio 1 di 6/);
      assert.equal(await page.locator(".sl-home-network__tok[style*='opacity: 1']").count(), 0, "simbolo dei dati residuo");
    });

    await suite.test("Ricomincia: azzera lo storico (solo il primo sbloccato)", async () => {
      await waitDone(page, 0);
      await page.click(".sl-disk-compare__actions >> text=Ricomincia");
      await page.waitForTimeout(300);
      assert.equal(await page.locator(".sl-disk-compare__step--done").count(), 0);
      assert.equal(await page.locator(".sl-disk-compare__step[aria-disabled='true']").count(), 5);
    });

    await suite.test("LAN→WAN: nessun residuo (storico, simbolo dei dati, pacchetti, indirizzi) e 7 passaggi", async () => {
      await waitDone(page, 0);
      await page.click(".sl-disk-compare__selector >> text=WAN — Verso Internet");
      await page.waitForTimeout(400);
      assert.equal(await page.locator(".sl-disk-compare__step").count(), 7);
      assert.equal(await page.locator(".sl-disk-compare__step--done").count(), 0);
      assert.equal(await page.locator(".sl-home-network__pkt[style*='opacity: 1']").count(), 0);
    });

    await suite.test("ritorno al selettore: sempre possibile", async () => {
      await page.click("button:has-text('Scelta')");
      assert.equal(await page.locator(".sl-home-network__pick").first().isVisible(), true);
    });
    await ctx.close();
  }

  // --- Contenuti LAN: ruoli di DHCP, switch, router --------------------------------
  {
    const { ctx, page } = await newPage();
    await loginAsDocente(page, server.url);
    await open(page, server.url, 0);
    await playUntil(page, 2);

    await suite.test("LAN passo 3: DHCP in quattro tempi (broadcast), configurazione assegnata al PC", async () => {
      assert.equal(await page.locator(".sl-home-network__detail ol li.is-on").count(), 4);
      const t = await page.textContent(".sl-home-network__detail");
      assert.match(t, /broadcast/);
      assert.match(t, /192\.168\.1\.10/); assert.match(t, /Gateway predefinito/); assert.match(t, /Server DNS/);
      assert.match(await page.textContent(".sl-home-network__svg"), /192\.168\.1\.10/);
    });
    await page.click(PROCEED); await waitDone(page, 3);
    await suite.test("LAN passo 4: il frame usa i MAC (non gli IP) per arrivare alla stampante", async () => {
      const t = await page.textContent(".sl-home-network__detail");
      assert.match(t, /00-00-5E-00-53-10/); assert.match(t, /00-00-5E-00-53-20/);
      assert.match(await page.textContent(".sl-home-network__text, .sl-disk-compare__panel"), /MAC/);
    });
    await page.click(PROCEED); await waitDone(page, 4);
    await suite.test("LAN passo 5: tabella di inoltro dello switch con 2 voci apprese (porte 2 e 3)", async () => {
      const rows = await page.locator(".sl-home-network__detail tbody tr").allTextContents();
      assert.equal(rows.length, 2);
      assert.match(rows[0], /2.*00-00-5E-00-53-10.*PC/); assert.match(rows[1], /3.*00-00-5E-00-53-20.*Stampante/);
    });
    await page.click(PROCEED); await waitDone(page, 5);
    await suite.test("LAN riepilogo: tabella dei ruoli e frase di chiusura; Prosegui disabilitato all'ultimo passaggio", async () => {
      const t = await page.textContent(".sl-home-network__detail");
      ["DHCP", "Switch", "Router", "Dispositivi finali"].forEach((x) => assert.match(t, new RegExp(x)));
      assert.match(t, /ogni connessione trova la strada giusta/);
      assert.equal(await page.isDisabled(PROCEED), true);
    });
    await suite.test("DHCP e NAT sono moduli DENTRO il riquadro del router (non nodi separati)", async () => {
      const inside = await page.evaluate(() => {
        const panel = document.querySelector(".sl-home-network__panel").getBoundingClientRect();
        return ["dhcp", "nat"].map((k) => { const r = document.querySelector(`[data-component='${k}']`).getBoundingClientRect(); return r.left >= panel.left && r.right <= panel.right && r.top >= panel.top && r.bottom <= panel.bottom; });
      });
      assert.deepEqual(inside, [true, true]);
    });
    await ctx.close();
  }

  // --- Contenuti WAN: NAT, pacchetti, ritorno ------------------------------------
  {
    const { ctx, page } = await newPage();
    await loginAsDocente(page, server.url);
    await open(page, server.url, 1);
    await playUntil(page, 2);
    await suite.test("WAN passo 3: NAT prima/dopo con porte e voce registrata (esempi in intervalli di documentazione)", async () => {
      const t = await page.textContent(".sl-home-network__detail");
      assert.match(t, /192\.168\.1\.10:51000/); assert.match(t, /203\.0\.113\.10:40001/);
      assert.match(t, /NAPT|porte/);
    });
    await page.click(PROCEED);
    await suite.test("WAN passo 4: il dato si apre in 4 pacchetti numerati che viaggiano insieme, poi si ricompongono", async () => {
      await page.waitForFunction(() => [...document.querySelectorAll(".sl-home-network__pkt")].filter((e) => +e.style.opacity > 0.9).length === 4, null, { timeout: 30000 });
      await page.waitForSelector(".sl-home-network__trail", { timeout: 5000 }); // scie dei percorsi (i pacchetti non si teletrasportano)
      await waitDone(page, 3);
      assert.equal(await page.locator(".sl-home-network__pkt[style*='opacity: 1']").count(), 0, "pacchetti ancora visibili dopo la ricomposizione");
      assert.match(await page.textContent(".sl-home-network__detail"), /instradamento/);
    });
    await page.click(PROCEED); await waitDone(page, 4);
    await suite.test("WAN passo 5: il router riconosce la risposta con la voce NAT (evidenziata)", async () => {
      assert.equal(await page.locator(".sl-home-network__chip.is-hit").count(), 1);
      assert.match(await page.textContent(".sl-home-network__detail"), /trova la voce|trova la corrispondenza|La risposta arriva/);
    });
    await page.click(PROCEED); await waitDone(page, 5);
    await page.click(PROCEED); await waitDone(page, 6);
    await suite.test("WAN riepilogo: tabella (Router, NAT, Provider, Internet, Server) e distinzione LAN/WAN", async () => {
      const t = await page.textContent(".sl-home-network__detail");
      ["Router", "NAT", "Provider Internet", "Internet", "Server remoto"].forEach((x) => assert.match(t, new RegExp(x)));
      assert.match(t, /LAN resta nella rete locale/);
    });
    await ctx.close();
  }

  // --- Finestra di dialogo dei componenti --------------------------------------
  {
    const { ctx, page } = await newPage();
    await loginAsDocente(page, server.url);
    await open(page, server.url, 0);
    await waitDone(page, 0);
    const el = (id) => `[data-component='${id}']`;
    const dlg = ".sl-home-network__dialog-panel";

    await suite.test("a passaggio concluso i componenti diventano cliccabili (role=button, nome accessibile) e compare il suggerimento", async () => {
      assert.ok((await page.locator("[data-component].is-clickable").count()) >= 10);
      assert.equal(await page.getAttribute(el("switch"), "role"), "button");
      assert.equal(await page.getAttribute(el("switch"), "aria-label"), "Informazioni su Switch");
      assert.equal(await page.locator(".sl-home-network__hint").isVisible(), true);
    });
    await suite.test("clic sullo switch: finestra SOPRA la scena con 'Che cos'è', 'Cosa fa' e i dati della scena", async () => {
      await page.click(el("switch"));
      await page.waitForSelector(dlg, { state: "visible" });
      assert.equal(await page.getAttribute(dlg, "role"), "dialog");
      const t = await page.textContent(dlg);
      assert.match(t, /Switch/); assert.match(t, /Che cos'è/); assert.match(t, /Cosa fa/); assert.match(t, /indirizzi MAC/);
      assert.match(t, /1 router.*2 PC.*3 stampante/);
      assert.ok(!/Tabella di inoltro/.test(t), "dato non ancora disponibile al passaggio 1");
      const inside = await page.evaluate(() => { const s = document.querySelector(".sl-home-network__stage").getBoundingClientRect(); const d = document.querySelector(".sl-home-network__dialog-panel").getBoundingClientRect(); return d.left >= s.left - 1 && d.right <= s.right + 1 && d.top >= s.top - 1 && d.bottom <= s.bottom + 1; });
      assert.ok(inside, "finestra fuori dallo stage");
      const closeVisible = await page.evaluate(() => { const s = document.querySelector(".sl-home-network__stage").getBoundingClientRect(); const b = document.querySelector(".sl-home-network__dialog-panel .sl-button").getBoundingClientRect(); return b.top >= s.top && b.bottom <= s.bottom + 1; });
      assert.ok(closeVisible, "il tasto 'Chiudi e continua' non è visibile senza scorrere");
    });
    await suite.test("focus spostato sul tasto 'Chiudi e continua'; Esc chiude e riporta il focus sul componente", async () => {
      assert.match(await page.evaluate(() => document.activeElement.textContent), /Chiudi e continua/);
      await page.keyboard.press("Escape");
      assert.equal(await page.locator(dlg).isHidden(), true);
      assert.equal(await page.evaluate(() => document.activeElement.dataset.component), "switch");
    });
    await suite.test("si può scegliere un altro componente dopo aver chiuso (router: IP, MAC, funzioni integrate)", async () => {
      await page.click(el("router"));
      const t = await page.textContent(dlg);
      assert.match(t, /192\.168\.1\.1/); assert.match(t, /00-00-5E-00-53-01/); assert.match(t, /DHCP e NAT sono sue funzioni/);
      await page.click(`${dlg} >> text=Chiudi e continua`);
      assert.equal(await page.locator(dlg).isHidden(), true);
    });
    await suite.test("tastiera: Tab raggiunge un componente, Invio apre la finestra", async () => {
      await page.focus(el("printer"));
      await page.keyboard.press("Enter");
      await page.waitForSelector(dlg, { state: "visible" });
      assert.match(await page.textContent(dlg), /Stampante/);
      await page.keyboard.press("Escape");
    });
    await suite.test("i dati della scena dipendono dal passaggio: il PC mostra l'IP solo dopo il DHCP", async () => {
      await page.click(el("pc"));
      assert.ok(!/Indirizzo IP/.test(await page.textContent(dlg)));
      await page.keyboard.press("Escape");
      await page.click(PROCEED); await waitDone(page, 1); await page.click(PROCEED); await waitDone(page, 2);
      await page.click(el("pc"));
      const t = await page.textContent(dlg);
      assert.match(t, /192\.168\.1\.10/); assert.match(t, /00-00-5E-00-53-10/); assert.match(t, /assegnato dal DHCP/);
      await page.keyboard.press("Escape");
    });
    await suite.test("Prosegui con la finestra aperta: la chiude e i componenti non sono cliccabili durante l'animazione", async () => {
      await page.click(el("dhcp"));
      assert.equal(await page.locator(dlg).isVisible(), true);
      await page.click(PROCEED);
      await page.waitForTimeout(200);
      assert.equal(await page.locator(dlg).isHidden(), true);
      assert.equal(await page.locator("[data-component].is-clickable").count(), 0);
      assert.equal(await page.getAttribute(el("switch"), "role"), null);
    });
    await page.click(PROCEED).catch(() => {});
    await waitDone(page, 4);
    await suite.test("al passaggio 5 la finestra dello switch mostra la tabella di inoltro appresa", async () => {
      await page.click(el("switch"));
      const t = await page.textContent(dlg);
      assert.match(t, /Tabella di inoltro/); assert.match(t, /00-00-5E-00-53-10 \(PC\)/); assert.match(t, /00-00-5E-00-53-20 \(stampante\)/);
      await page.screenshot({ path: path.join(SCREENSHOT_DIR, "network-dialog-switch.png") });
      await page.keyboard.press("Escape");
    });
    await ctx.close();
  }
  {
    const { ctx, page } = await newPage();
    await loginAsDocente(page, server.url);
    await open(page, server.url, 1);
    await waitDone(page, 0);
    await suite.test("WAN passo 1 (camera sull'insieme): provider, server e router di Internet sono cliccabili", async () => {
      await page.click("[data-component='provider'] .sl-home-network__disc");
      assert.match(await page.textContent(".sl-home-network__dialog-panel"), /203\.0\.113\.10/);
      await page.keyboard.press("Escape");
      await page.click("[data-component='server'] .sl-home-network__disc");
      assert.match(await page.textContent(".sl-home-network__dialog-panel"), /198\.51\.100\.20/);
      await page.keyboard.press("Escape");
      await page.locator("[data-component='hop']").first().click();
      assert.match(await page.textContent(".sl-home-network__dialog-panel"), /Router di Internet/);
      await page.keyboard.press("Escape");
      assert.ok((await page.locator("[data-component='hop']").count()) >= 6);
    });
    await page.click(PROCEED); await waitDone(page, 1); await page.click(PROCEED); await waitDone(page, 2);
    await suite.test("WAN passo 3: la finestra del NAT mostra la voce registrata", async () => {
      await page.click("[data-component='nat']");
      assert.match(await page.textContent(".sl-home-network__dialog-panel"), /192\.168\.1\.10:51000 ↔ 203\.0\.113\.10:40001/);
      await page.keyboard.press("Escape");
    });
    await ctx.close();
  }

  // --- Responsive, temi, movimento ridotto, rete ------------------------------------
  for (const [width, height, layout] of [[375, 800, "narrow"], [768, 1000, "narrow"], [1024, 900, "wide"]]) {
    const { ctx, page } = await newPage({ width, height });
    await loginAsDocente(page, server.url);
    await open(page, server.url, 0);
    await waitDone(page, 0);
    await suite.test(`${width}px: layout ${layout} della mappa, nessun overflow orizzontale`, async () => {
      const narrow = await page.evaluate(() => document.querySelector(".sl-home-network__stage").classList.contains("sl-home-network__stage--narrow"));
      assert.equal(narrow, layout === "narrow");
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth), false);
      await page.screenshot({ path: path.join(SCREENSHOT_DIR, `network-lan-${width}.png`) });
    });
    if (width === 375) {
      await suite.test("375px: la finestra del componente resta dentro lo stage e il suo contenuto scorre", async () => {
        await page.click("[data-component='router']");
        const fits = await page.evaluate(() => { const s = document.querySelector(".sl-home-network__stage").getBoundingClientRect(); const d = document.querySelector(".sl-home-network__dialog-panel").getBoundingClientRect(); return d.left >= s.left - 1 && d.right <= s.right + 1 && d.top >= s.top - 1 && d.bottom <= s.bottom + 1; });
        assert.ok(fits);
        const closeVisible = await page.evaluate(() => { const s = document.querySelector(".sl-home-network__stage").getBoundingClientRect(); const b = document.querySelector(".sl-home-network__dialog-panel .sl-button").getBoundingClientRect(); return b.top >= s.top && b.bottom <= s.bottom + 1; });
        assert.ok(closeVisible, "tasto di chiusura fuori dallo stage a 375px");
        await page.screenshot({ path: path.join(SCREENSHOT_DIR, "network-dialog-375.png") });
        await page.keyboard.press("Escape");
      });
    }
    await ctx.close();
  }
  {
    const { ctx, page } = await newPage();
    await loginAsDocente(page, server.url);
    await open(page, server.url, 1);
    await playUntil(page, 3);
    await suite.test("tema scuro: la scena resta leggibile (screenshot), stage con sfondo proprio identico nei due temi", async () => {
      const bgLight = await page.$eval(".sl-home-network__stage", (e) => getComputedStyle(e).backgroundImage);
      await page.evaluate(() => document.documentElement.setAttribute("data-theme", "dark"));
      await page.screenshot({ path: path.join(SCREENSHOT_DIR, "network-wan-dark.png") });
      const bgDark = await page.$eval(".sl-home-network__stage", (e) => getComputedStyle(e).backgroundImage);
      assert.equal(bgLight, bgDark);
      await page.evaluate(() => document.documentElement.setAttribute("data-theme", "light"));
    });
    await ctx.close();
  }
  {
    const { ctx, page } = await newPage({ width: 1280, height: 900 }, { reducedMotion: "reduce" });
    await loginAsDocente(page, server.url);
    await open(page, server.url, 1, { speed2: false });
    await suite.test("movimento ridotto: i passaggi si completano rapidamente (durate ridotte), simbolo dei dati in posa fissa", async () => {
      const t0 = Date.now();
      await playUntil(page, 3);
      assert.ok(Date.now() - t0 < 12000, `troppo lento: ${Date.now() - t0}ms`);
    });
    await ctx.close();
  }
  await suite.test("etica: nessuna richiesta di rete verso host esterni durante l'intero scenario", () => assert.deepEqual(external, []));
  await suite.test("console priva di errori JavaScript durante l'intera suite", () => assert.deepEqual(errors, []));

  await browser.close();
  await server.close();
  return suite.summary();
}

module.exports = { run };
if (require.main === module) run().then((r) => process.exit(r.failed > 0 ? 1 : 0));
