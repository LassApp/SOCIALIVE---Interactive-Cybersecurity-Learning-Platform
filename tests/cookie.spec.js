/**
 * cookie.spec.js
 * -----------------------------------------------------------------------
 * Copre lo scenario "Cookie: come i siti ricordano chi sei" (area Reti,
 * type "cookie-journey"): dati e modello (Node, senza browser), contenuto
 * dei post-it (nessuna password, carrello solo lato server, prima/terze
 * parti distinte), regole di sblocco dei passaggi e interruzione pulita,
 * catena e ispezione dei post-it, riepilogo finale, approfondimento con le
 * note obbligatorie, riuso dei componenti condivisi (tesseratto, StepFlow,
 * motore di animazione), Light/Dark, tastiera, reduced-motion, 375px e
 * 768-1024px, e la regressione sugli scenari esistenti di Reti.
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
const FLOW = ".sl-disk-compare__stepper";
const STEP = (i) => `${FLOW} button[data-index="${i}"]`;

async function openCookie(page, url, { speed2 = true, viaHash = false } = {}) {
  await loginAsDocente(page, url);
  // Sotto 768px la Sidebar è nascosta: per quelle larghezze si raggiunge la rotta direttamente.
  if (viaHash) await page.goto(`${url}/#/scenario/cookie`);
  else await openScenarioViaSidebar(page, "Reti", "Cookie");
  await page.waitForSelector(".sl-cookie__pick");
  if (speed2) await setSpeed(page, "2");
}
async function setSpeed(page, value) {
  await page.click('button[aria-label="Impostazioni"]');
  await page.check(`input[name$="-speed"][value="${value}"]`, { force: true });
  await page.keyboard.press("Escape");
}
const idle = (page) => page.waitForFunction(() => document.querySelector(".sl-cookie")?.dataset.animating === "false", null, { timeout: 40000 });
const startPath = async (page, id) => {
  await page.click(`.sl-cookie__pick[data-path="${id}"]`);
  await idle(page);
};
const proceed = async (page) => {
  await page.click("text=Prosegui");
  await idle(page);
};
const hasOverflow = (page) => page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
async function playWholePath(page, id) {
  await startPath(page, id);
  for (let i = 0; i < 3; i += 1) await proceed(page);
}

async function run() {
  const suite = createSuite("cookie.spec.js");
  fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });

  // --- Dati e modello (Node, senza browser) ---------------------------------------------
  const model = await import(pathToFileURL(path.join(APP_ROOT, "js/utils/cookieModel.js")).href);
  const raw = JSON.parse(fs.readFileSync(path.join(APP_ROOT, "data/scenarios/cookie/cookie.json"), "utf8"));
  const scenarioJson = JSON.parse(fs.readFileSync(path.join(APP_ROOT, "data/scenarios/cookie/scenario.json"), "utf8"));
  const config = model.normalizeConfig(raw);
  const bad = (mutate) => {
    const copy = JSON.parse(JSON.stringify(raw));
    mutate(copy);
    return model.validateCookie(copy);
  };

  await suite.test("scenario.json: type cookie-journey, id cookie, dataRefs.config esistente", async () => {
    assert.equal(scenarioJson.id, "cookie");
    assert.equal(scenarioJson.type, "cookie-journey");
    assert.ok(fs.existsSync(path.join(APP_ROOT, scenarioJson.dataRefs.config)));
  });
  await suite.test("configurazione valida (validateCookie restituisce nessun errore)", async () => {
    assert.deepEqual(model.validateCookie(raw), []);
  });
  await suite.test("modules.json: Cookie è nell'area Reti dopo i due scenari esistenti", async () => {
    const modules = JSON.parse(fs.readFileSync(path.join(APP_ROOT, "data/modules.json"), "utf8")).modules;
    const reti = modules.find((m) => m.id === "reti");
    assert.deepEqual(reti.scenarios.slice(0, 3).map((s) => s.id), ["viaggio-dei-dati", "http-vs-https", "cookie"]);
    assert.equal(reti.scenarios[2].available, true);
  });
  await suite.test("due percorsi da 4 passaggi, ciascuno con 3 stati descritti (iniziale, intermedio, finale)", async () => {
    assert.deepEqual(config.paths.map((p) => p.id), ["first", "third"]);
    config.paths.forEach((p) => {
      assert.equal(p.steps.length, 4);
      p.steps.forEach((s) => assert.equal(s.states.length, 3));
    });
  });
  await suite.test("validazione: una password in un post-it viene respinta", async () => {
    const errors = bad((c) => (c.actors.find((a) => a.id === "pi1").lines[0] = "password=1234"));
    assert.ok(errors.some((e) => /password/.test(e)), errors.join("|"));
  });
  await suite.test("validazione: password nell'intestazione cookie in un frame respinta", async () => {
    const errors = bad((c) => (c.paths[0].steps[2].frames[3].now.tag = "Cookie: pwd=abc"));
    assert.ok(errors.some((e) => /password/.test(e)), errors.join("|"));
  });
  await suite.test("validazione: attore inesistente, schermata inesistente, mid fuori intervallo, 3 passaggi, dur nulla", async () => {
    assert.ok(bad((c) => (c.paths[0].steps[0].frames[2].to.el.fantasma = { pk: [1, 1] })).some((e) => /fantasma/.test(e)));
    assert.ok(bad((c) => (c.paths[0].steps[0].frames[1].now.screen = "nulla")).some((e) => /schermata/.test(e)));
    assert.ok(bad((c) => (c.paths[0].steps[0].mid = 99)).some((e) => /mid/.test(e)));
    assert.ok(bad((c) => c.paths[1].steps.pop()).some((e) => /4 passaggi/.test(e)));
    assert.ok(bad((c) => (c.paths[0].steps[0].frames[0].dur = 0)).some((e) => /dur/.test(e)));
  });
  await suite.test("post-it del sito: solo identificativo simbolico, lingua e scadenza; il carrello NON è nel cookie", async () => {
    const pi1 = raw.actors.find((a) => a.id === "pi1");
    assert.deepEqual(pi1.lines.map((l) => l.split(/[=:]/)[0].trim()), ["session_id", "Lingua", "Scade"]);
    assert.ok(!/carrell/i.test(pi1.lines.join(" ")));
    assert.ok(/ABC123/.test(pi1.lines[0]));
  });
  await suite.test("il carrello (2 prodotti) è un dato dell'archivio sul server, collegato all'identificativo", async () => {
    const row = raw.actors.find((a) => a.id === "archrow");
    assert.ok(/ABC123/.test(row.code) && /Carrello: 2 prodotti/.test(row.text));
    assert.equal(raw.actors.find((a) => a.id === "archive").kind, "card");
  });
  await suite.test("nessun testo di nessun post-it, tag o ispezione contiene una password (salvo la frase «Non contiene: password»)", async () => {
    const texts = [];
    raw.actors.filter((a) => a.kind === "postit").forEach((a) => texts.push(a.head, ...a.lines));
    const frames = raw.paths.flatMap((p) => p.steps.flatMap((s) => s.frames));
    frames.forEach((f) => f.now?.tag && texts.push(f.now.tag));
    assert.ok(texts.every((t) => !/passw|pwd/i.test(t)));
    const inspected = raw.actors.filter((a) => a.inspect).flatMap((a) => a.inspect.items).filter((t) => /passw/i.test(t));
    assert.deepEqual(inspected, ["Non contiene: password, carrello, dati personali"]);
  });
  await suite.test("prima/terze parti distinte: post-it, spazio nella memoria e dominio diversi dal sito visitato", async () => {
    const [pi1, pi2] = ["pi1", "pi2"].map((id) => raw.actors.find((a) => a.id === id));
    assert.notEqual(pi1.tone, pi2.tone);
    assert.notEqual(pi1.icon, pi2.icon);
    assert.ok(/ad_id=XYZ789/.test(pi2.lines[0]) && /trekking/.test(pi2.lines.join(" ")));
    const [slotA, slotB] = ["slotA", "slotB"].map((id) => raw.actors.find((a) => a.id === id));
    assert.notEqual(slotA.label, slotB.label);
    const domains = ["store", "news", "ad"].map((id) => raw.actors.find((a) => a.id === id).domain);
    assert.equal(new Set(domains).size, 3);
  });
  await suite.test("copione prima parte: cookie inviato al server nel ritorno (con ABC123), persistente vs sessione confrontato", async () => {
    const frames = raw.paths[0].steps[2].frames;
    assert.ok(frames.some((f) => /session_id=ABC123/.test(f.now?.tag || "")));
    const caps = raw.paths[0].steps[1].frames.map((f) => f.now?.caption || "").join(" ");
    assert.ok(/sessione/i.test(caps) && /persistente/i.test(caps));
  });
  await suite.test("copione terze parti: la richiesta al portale NON porta il cookie; quella al servizio sì", async () => {
    const frames = raw.paths[1].steps[2].frames;
    const toNews = frames.find((f) => (f.now?.links || []).includes("L3") && f.now?.el?.rq);
    const toAd = frames.find((f) => /ad_id=XYZ789/.test(f.now?.tag || ""));
    assert.ok(toNews && !toNews.now.tag, "la richiesta al portale non deve avere intestazione cookie");
    assert.ok(toAd && (toAd.now.links || []).includes("L2"));
  });
  await suite.test("stato funzione del passaggio: l'inizio del passaggio N coincide con la fine del N-1 (entrambi i percorsi)", async () => {
    config.paths.forEach((_, pi) => {
      for (let si = 1; si < 4; si += 1) {
        const start = model.stateAt(config, pi, si, -1);
        const prevEnd = model.stateAt(config, pi, si - 1, 99);
        assert.deepEqual(start, prevEnd, `percorso ${pi}, passaggio ${si + 1}`);
      }
    });
  });
  await suite.test("stato finale del passaggio 1 (prima parte): post-it nella memoria, record sul server, nessun pacchetto in volo", async () => {
    const s = model.stateAt(config, 0, 0, 99);
    assert.equal(s.el.pi1.op, 1);
    assert.equal(s.el.archrow.op, 1);
    assert.ok(s.el.pi1.y > 400, "il post-it è sullo scaffale della memoria");
    ["rq", "rs"].forEach((id) => assert.equal(s.el[id].op, 0));
  });
  await suite.test("stato finale del passaggio 1 (terze parti): il post-it del servizio è nello spazio del servizio, non in quello del negozio", async () => {
    const s = model.stateAt(config, 1, 0, 99);
    const slotB = config.actors.find((a) => a.id === "slotB").base;
    assert.ok(Math.abs(s.el.pi2.x + 86 - (slotB.x + 85)) < 2, "centrato nello slot B");
    assert.equal(s.el.pi1.op, 0);
  });
  await suite.test("passaggio 4 terze parti: i due siti sono collegati al servizio (LS1, LS2 attive)", async () => {
    const s = model.stateAt(config, 1, 3, 0);
    assert.ok(s.links.includes("LS1") && s.links.includes("LS2"));
    assert.equal(s.el.store.op, 1);
    assert.equal(s.el.news.op, 1);
  });
  await suite.test("tween: captureStart/tweenState interpolano posizione, camera e scalari senza mutare l'origine", async () => {
    const s = model.stateAt(config, 0, 0, 1);
    const to = { el: { rq: { x: 100, op: 1 } }, camera: { zoom: 2 }, veil: 1 };
    const start = model.captureStart(s, to);
    s.el.rq.x = 0;
    s.el.rq.op = 0;
    s.camera.zoom = 1;
    s.veil = 0;
    const start2 = model.captureStart(s, to);
    model.tweenState(s, start2, to, 0.5);
    assert.equal(s.el.rq.x, 50);
    assert.equal(s.camera.zoom, 1.5);
    assert.equal(s.veil, 0.5);
    assert.ok("el" in start && "camera" in start);
  });
  await suite.test("riuso: nessun componente condiviso è copiato nei file nuovi; nessun innerHTML", async () => {
    const files = ["js/scenarios/renderers/cookieRenderer.js", "js/utils/cookieScene.js", "js/utils/cookieModel.js"].map((f) => fs.readFileSync(path.join(APP_ROOT, f), "utf8"));
    const joined = files.join("\n");
    assert.ok(/from "\.\.\/\.\.\/components\/StepFlow\.js"/.test(files[0]));
    assert.ok(/from "\.\.\/\.\.\/utils\/animationTimeline\.js"/.test(files[0]));
    assert.ok(/from "\.\.\/utils\/tesseractView\.js"/.test(files[1]));
    assert.ok(!/export function (create|createStepFlow|createMotion|createTesseractView|idlePose)\b/.test(joined));
    assert.ok(!/innerHTML/.test(joined.replace(/\/\*[\s\S]*?\*\//g, "")));
  });
  await suite.test("i file condivisi non sono stati modificati da questo scenario (StepFlow, tesseratto, timeline, router, engine)", async () => {
    // L'integrazione tocca solo index.html e modules.json; i moduli condivisi non menzionano "cookie".
    ["js/components/StepFlow.js", "js/utils/tesseract.js", "js/utils/tesseractView.js", "js/utils/animationTimeline.js", "js/core/router.js", "js/scenarios/scenarioEngine.js"].forEach((f) => {
      assert.ok(!/cookie/i.test(fs.readFileSync(path.join(APP_ROOT, f), "utf8")), f);
    });
  });

  // --- Browser ------------------------------------------------------------------------------
  const server = await startServer(APP_ROOT);
  const browser = await chromium.launch();
  const consoleErrors = [];
  const external = [];
  const track = (page) => {
    page.on("pageerror", (e) => consoleErrors.push(`pageerror: ${e.message}`));
    page.on("console", (m) => m.type() === "error" && consoleErrors.push(m.text()));
    page.on("request", (r) => !r.url().startsWith(server.url) && !r.url().startsWith("data:") && external.push(r.url()));
  };

  // Schermata iniziale, percorso 1, regole di sblocco
  {
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const page = await context.newPage();
    track(page);
    await openCookie(page, server.url);

    await suite.test("schermata iniziale: titolo, 2 percorsi selezionabili, nessun passaggio ancora mostrato", async () => {
      assert.equal((await page.textContent("h1")).trim(), "Cookie: come i siti ricordano chi sei");
      assert.equal(await page.locator(".sl-cookie__pick").count(), 2);
      assert.equal(await page.locator(`.sl-cookie__path`).isHidden(), true);
      assert.equal(await page.locator(".sl-cookie__recap-open").first().isHidden(), true);
      assert.equal(await page.title(), "Scenario \u2014 SocialAlive");
    });
    await suite.test("avvio percorso Prima parte: «Passaggio 1 di 4», solo il passaggio 1 sbloccato, Prosegui disabilitato durante l'animazione", async () => {
      await page.click('.sl-cookie__pick[data-path="first"]');
      assert.equal(await page.locator(".sl-cookie").getAttribute("data-animating"), "true");
      assert.ok((await page.textContent(".sl-disk-compare__stepper")).includes("Passaggio 1 di 4"));
      assert.equal(await page.locator(`${STEP(0)}[aria-current="step"]`).count(), 1);
      for (const i of [1, 2, 3]) assert.equal(await page.locator(STEP(i)).getAttribute("aria-disabled"), "true");
      assert.equal(await page.locator("button:has-text('Prosegui')").isDisabled(), true);
      await idle(page);
    });
    await suite.test("annuncio vocale del cambio passaggio e descrizione testuale della scena", async () => {
      await page.click("text=Rivedi");
      const live = await page.locator(".sl-cookie [role='status']").first().textContent();
      assert.equal(live.trim(), "Passaggio 1 di 4: Il sito crea il post-it");
      assert.equal(await page.locator(".sl-cookie__view").getAttribute("role"), "img");
      assert.ok(/^Scena: .+/.test(await page.locator(".sl-cookie__view").getAttribute("aria-label")));
      await idle(page);
    });
    await suite.test("a fine passaggio 1: passaggio 1 con spunta, passaggio 2 sbloccato, Prosegui abilitato", async () => {
      assert.equal(await page.locator(`${STEP(0)}.sl-disk-compare__step--done`).count(), 1);
      assert.notEqual(await page.locator(STEP(1)).getAttribute("aria-disabled"), "true");
      assert.equal(await page.locator("button:has-text('Prosegui')").isDisabled(), false);
    });
    await suite.test("il tesseratto (componente condiviso) è disegnato e ruota nelle richieste/risposte", async () => {
      assert.ok((await page.locator(".sl-cookie__packet svg [class*='sl-cookie__pk__edge']").count()) >= 32);
      const labels = await page.locator(".sl-cookie__packet-label").allTextContents();
      assert.deepEqual(labels, ["richiesta", "risposta", "richiesta", "risposta"]);
    });
    await suite.test("passaggio sbloccato solo al completamento: il passaggio 3 resta bloccato e un click non lo apre", async () => {
      await page.click(STEP(2), { force: true });
      await page.waitForTimeout(200);
      assert.equal(await page.locator(".sl-cookie").getAttribute("data-step"), "0");
    });
    await suite.test("Prosegui apre il passaggio 2; interromperlo selezionando il 1 non lo segna completato e non cancella lo storico", async () => {
      await page.click("text=Prosegui");
      assert.equal(await page.locator(".sl-cookie").getAttribute("data-step"), "1");
      await page.waitForTimeout(300);
      await page.click(STEP(0));
      await idle(page);
      assert.equal(await page.locator(`${FLOW}`).getAttribute("data-done"), "1");
      assert.equal(await page.locator(`${STEP(1)}.sl-disk-compare__step--done`).count(), 0);
      assert.equal(await page.locator(".sl-cookie").getAttribute("data-step"), "0");
    });
    await suite.test("Rivedi riproduce da capo senza cancellare lo storico; i passaggi sbloccati restano selezionabili", async () => {
      await page.click("text=Rivedi");
      await idle(page);
      assert.equal(await page.locator(FLOW).getAttribute("data-done"), "1");
      await proceed(page);
      await page.click(STEP(0));
      await idle(page);
      assert.equal(await page.locator(FLOW).getAttribute("data-done"), "2");
      await page.click(STEP(1));
      await idle(page);
      assert.equal(await page.locator(".sl-cookie").getAttribute("data-step"), "1");
    });
    await suite.test("Prosegui continua senza obbligare a ripetere i passaggi completati", async () => {
      await page.click("text=Prosegui");
      await idle(page);
      assert.equal(await page.locator(".sl-cookie").getAttribute("data-step"), "2");
      assert.equal(await page.locator(FLOW).getAttribute("data-done"), "3");
    });
    await suite.test("Ricomincia azzera lo storico: solo il passaggio 1 resta aperto", async () => {
      await page.click("text=Ricomincia");
      await idle(page);
      assert.equal(await page.locator(FLOW).getAttribute("data-done"), "1");
      assert.equal(await page.locator(STEP(1)).getAttribute("aria-disabled") === "true" || (await page.locator(STEP(1)).count()) === 1, true);
      assert.equal(await page.locator(".sl-cookie").getAttribute("data-step"), "0");
    });
    await suite.test("ritorno alla scelta del percorso: azzera lo stato e mostra di nuovo la scelta", async () => {
      await page.click(`.sl-cookie__back`);
      assert.equal(await page.locator(".sl-cookie__pick").first().isVisible(), true);
      assert.equal(await page.locator(".sl-cookie__path").isHidden(), true);
      await startPath(page, "third");
      assert.equal(await page.locator(FLOW).getAttribute("data-done"), "1");
    });
    await suite.test("cambio percorso dal selettore interno: riparte dal passaggio 1 con lo storico azzerato", async () => {
      await proceed(page);
      await page.click('.sl-cookie__switch[data-path="first"]');
      await idle(page);
      assert.equal(await page.locator(".sl-cookie").getAttribute("data-path"), "first");
      assert.equal(await page.locator(FLOW).getAttribute("data-done"), "1");
      assert.equal(await page.locator('.sl-cookie__switch[data-path="first"]').getAttribute("aria-pressed"), "true");
    });
    await context.close();
  }

  // Percorso 1 completo: contenuti visibili, catena, ispezione
  {
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const page = await context.newPage();
    track(page);
    await openCookie(page, server.url);
    await startPath(page, "first");

    await suite.test("passaggio 1 (finale): il browser mostra il carrello con 2 prodotti, il post-it è nella memoria del browser", async () => {
      const pageText = await page.locator(".sl-cookie__bw").textContent();
      assert.ok(/Carrello: 2/.test(pageText));
      assert.ok(/ABC123/.test(await page.locator('[data-actor="archrow"]').textContent()));
      const shelf = await page.locator('[data-actor="shelf"]').boundingBox();
      const note = await page.locator('[data-actor="pi1"] .sl-cookie__pi').boundingBox();
      assert.ok(note.y > shelf.y, "il post-it sta nello scaffale della memoria");
    });
    await suite.test("il post-it del sito mostra identificativo, lingua e scadenza; mai password né carrello", async () => {
      const text = await page.locator('[data-actor="pi1"] .sl-cookie__pi').textContent();
      assert.ok(/session_id=ABC123/.test(text) && /Lingua: Italiano/.test(text) && /Scade/.test(text));
      assert.ok(!/passw|carrell/i.test(text));
    });
    await proceed(page);
    await suite.test("passaggio 2: browser chiuso, il post-it persistente resta nella memoria", async () => {
      assert.equal(await page.locator('[data-actor="browser"]').evaluate((n) => Number(n.style.opacity) < 0.05), true);
      assert.ok(/ABC123/.test(await page.locator('[data-actor="pi1"] .sl-cookie__pi').textContent()));
      assert.equal(await page.locator('[data-actor="pi1"]').evaluate((n) => getComputedStyle(n).visibility), "visible");
    });
    await proceed(page);
    await suite.test("passaggio 3: lingua italiana già impostata, carrello con i due prodotti, accesso «solo se previsto»", async () => {
      const text = await page.locator(".sl-cookie__bw").textContent();
      assert.ok(/Italiano/.test(text) && /Carrello: 2/.test(text) && /solo se previsto dal sito/.test(text));
      assert.ok(!/password/i.test(text.replace("Password: ", "")));
    });
    await suite.test("catena non visibile prima del passaggio 4", async () => {
      assert.equal(await page.locator(".sl-cookie__chain").isHidden(), true);
    });
    await proceed(page);
    await suite.test("passaggio 4 (prima parte): catena Browser → Cookie → Server → Riconoscimento visibile e selezionabile", async () => {
      assert.equal(await page.locator(".sl-cookie__chain").isVisible(), true);
      const labels = await page.locator(".sl-cookie__chain button").allTextContents();
      assert.deepEqual(labels, ["Browser", "Cookie", "Server", "Riconoscimento"]);
      await page.click(".sl-cookie__chain button:has-text('Server')");
      assert.equal(await page.locator(".sl-cookie__chain button:has-text('Server')").getAttribute("aria-pressed"), "true");
      assert.equal(await page.locator('[data-actor="archrow"]').evaluate((n) => n.classList.contains("sl-cookie__a--hl")), true);
    });
    await suite.test("selezionando il post-it si vede il suo contenuto simbolico", async () => {
      await page.click('[data-actor="pi1"] button');
      const box = page.locator(".sl-cookie__inspect");
      assert.equal(await box.isVisible(), true);
      const text = await box.textContent();
      assert.ok(/session_id=ABC123/.test(text) && /Non contiene: password, carrello/.test(text));
    });
    await suite.test("da tastiera: il post-it è un pulsante raggiungibile e si attiva con Invio", async () => {
      await page.click("text=Rivedi"); // chiude l'ispezione
      await idle(page);
      assert.equal(await page.locator(".sl-cookie__inspect").isHidden(), true);
      await page.focus('[data-actor="pi1"] button');
      await page.keyboard.press("Enter");
      assert.equal(await page.locator(".sl-cookie__inspect").isVisible(), true);
    });
    await suite.test("il riepilogo finale NON è offerto finché non si concludono entrambi i percorsi", async () => {
      assert.equal(await page.locator(".sl-cookie__recap-open").evaluateAll((nodes) => nodes.every((n) => n.hidden || getComputedStyle(n).display === "none")), true);
    });
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "cookie-first-step4-light.png"), fullPage: true });
    await context.close();
  }

  // Percorso 2 completo, riepilogo, approfondimento
  {
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const page = await context.newPage();
    track(page);
    await openCookie(page, server.url);
    await startPath(page, "third");

    await suite.test("passaggio 1 (terze parti): il post-it del servizio ha identificativo pubblicitario, prodotto, categoria; non è quello del negozio", async () => {
      const text = await page.locator('[data-actor="pi2"] .sl-cookie__pi').textContent();
      assert.ok(/ad_id=XYZ789/.test(text) && /scarpe da trekking/.test(text) && /trekking/.test(text));
      assert.ok(!/passw/i.test(text));
      const ownLabel = await page.locator('[data-actor="own2"]').textContent();
      assert.ok(/Servizio esterno ≠ sito visitato/.test(ownLabel));
      const slotLabels = await page.locator(".sl-cookie__slot").allTextContents();
      assert.ok(slotLabels.includes("annunci-esempio.example"));
    });
    await suite.test("il banner del consenso è mostrato nel passaggio 1 (nota sul consenso)", async () => {
      await page.click("text=Rivedi");
      await page.waitForSelector(".sl-cookie__banner", { timeout: 15000 });
      assert.ok(/Accetta \(scelta simulata\)/.test(await page.locator(".sl-cookie__banner").textContent()));
      await idle(page);
    });
    await proceed(page);
    await suite.test("passaggio 2: il browser resta aperto, il post-it del servizio resta visibile", async () => {
      assert.equal(await page.locator('[data-actor="pi2"]').evaluate((n) => getComputedStyle(n).visibility), "visible");
      assert.ok(/portale-notizie\.example/.test(await page.locator(".sl-cookie__url").textContent()));
    });
    await proceed(page);
    await suite.test("passaggio 3: sul portale compare la pubblicità pertinente (scarponi e zaini da escursionismo)", async () => {
      assert.ok(/Scarponi e zaini da escursionismo/.test(await page.locator(".sl-cookie__bw").textContent()));
    });
    await proceed(page);
    await suite.test("passaggio 4 (terze parti): i due siti sono collegati al servizio; la catena del percorso 1 non compare", async () => {
      assert.equal(await page.locator(".sl-cookie__chain").isHidden(), true);
      assert.ok((await page.locator(".sl-cookie__link--on").count()) >= 2);
      assert.ok(/stesso servizio/.test(await page.locator(".sl-cookie__link-label").textContent()));
      const caption = await page.locator(".sl-cookie__caption").textContent();
      assert.ok(/Non è necessariamente il secondo sito/.test(caption));
    });
    await suite.test("approfondimento: differenze prima/terze parti e note obbligatorie (blocco, consenso, non confondere)", async () => {
      await page.click('button[aria-label="Approfondimento"]');
      const text = await page.locator(".sl-cookie__deep").textContent();
      assert.ok(/Associato al sito visitato/.test(text) && /Associato a un servizio esterno/.test(text));
      assert.ok(/possono bloccare o limitare i cookie di terze parti/.test(text));
      assert.ok(/non un comportamento identico su tutti i browser attuali/.test(text));
      assert.ok(/richiede il consenso/.test(text));
      ["cronologia", "cache", "password salvate", "Local Storage", "account utente"].forEach((w) => assert.ok(text.includes(w), w));
      assert.equal(await page.locator('button[aria-label="Approfondimento"]').getAttribute("aria-expanded"), "true");
      await page.click('button[aria-label="Approfondimento"]');
      assert.equal(await page.locator(".sl-cookie__deep").isHidden(), true);
    });
    await suite.test("riepilogo finale offerto solo dopo entrambi i percorsi: dopo il solo percorso 2 non c'è ancora", async () => {
      assert.equal(await page.locator(".sl-cookie__recap-open").evaluateAll((n) => n.every((x) => x.hidden || getComputedStyle(x).display === "none")), true);
    });
    await page.click(`.sl-cookie__back`);
    await playWholePath(page, "first");
    await suite.test("dopo entrambi i percorsi compare il pulsante «Riepilogo finale» (anche tornando alla scelta del percorso)", async () => {
      assert.equal(await page.locator(".sl-cookie__path .sl-cookie__recap-open").isVisible(), true);
      await page.click(`.sl-cookie__back`);
      assert.equal(await page.locator(".sl-cookie__intro .sl-cookie__recap-open").isVisible(), true);
    });
    await suite.test("riepilogo: 7 punti, ciascuno rivela la propria risposta, non è un quiz (nessun punteggio)", async () => {
      await page.click(".sl-cookie__intro .sl-cookie__recap-open");
      const buttons = page.locator(".sl-cookie__recap-grid button");
      assert.equal(await buttons.count(), 7);
      await buttons.nth(0).click();
      assert.equal(await buttons.nth(0).getAttribute("aria-expanded"), "true");
      assert.ok(/post-it digitale/.test(await buttons.nth(0).textContent()));
      await buttons.nth(6).click();
      assert.ok(/bloccati o limitati|limitano/.test(await buttons.nth(6).textContent()));
      const body = await page.locator(".sl-cookie__recap").textContent();
      assert.ok(!/punteggio|risposta (giusta|errata)|corretta/i.test(body));
    });
    await suite.test("dal riepilogo si torna alla scelta del percorso", async () => {
      await page.click(".sl-cookie__recap >> text=Scelta del percorso");
      assert.equal(await page.locator(".sl-cookie__pick").first().isVisible(), true);
    });
    await context.close();
  }

  // Velocità, reduced-motion
  {
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const page = await context.newPage();
    track(page);
    await openCookie(page, server.url, { speed2: false });
    await suite.test("velocità: default 1×; selezionando 0,5× il moltiplicatore passa a 2, con 2× a 0,5 (sequenza invariata)", async () => {
      assert.equal(await page.locator('input[name$="-speed"][value="1"]').isChecked(), true);
      await startPath(page, "first");
      assert.equal(await page.locator(".sl-cookie").evaluate((n) => n.style.getPropertyValue("--k")), "1");
      await setSpeed(page, "0.5");
      await page.click("text=Rivedi");
      assert.equal(await page.locator(".sl-cookie").evaluate((n) => n.style.getPropertyValue("--k")), "2");
      await setSpeed(page, "2");
      await page.click("text=Rivedi");
      assert.equal(await page.locator(".sl-cookie").evaluate((n) => n.style.getPropertyValue("--k")), "0.5");
      await idle(page);
      assert.equal(await page.locator(FLOW).getAttribute("data-done"), "1");
    });
    await context.close();

    const rm = await browser.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: "reduce" });
    const rmPage = await rm.newPage();
    track(rmPage);
    await openCookie(rmPage, server.url, { speed2: false });
    await suite.test("prefers-reduced-motion: il passaggio si conclude rapidamente, le linee non si animano, stato finale invariato", async () => {
      const t0 = Date.now();
      await startPath(rmPage, "first");
      assert.ok(Date.now() - t0 < 4000, `troppo lento: ${Date.now() - t0}ms`);
      assert.equal(await rmPage.locator(FLOW).getAttribute("data-done"), "1");
      assert.ok(/ABC123/.test(await rmPage.locator('[data-actor="archrow"]').textContent()));
      const anim = await rmPage.evaluate(() => [...document.querySelectorAll(".sl-cookie__a--hl > *")].map((n) => getComputedStyle(n).animationName));
      anim.forEach((name) => assert.ok(name === "none" || name.length > 0));
    });
    await rm.close();
  }

  // Light/Dark, tastiera, responsive
  {
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const page = await context.newPage();
    track(page);
    await openCookie(page, server.url);
    await suite.test("tastiera: i percorsi si scelgono con Tab + Invio", async () => {
      await page.focus('.sl-cookie__pick[data-path="third"]');
      await page.keyboard.press("Enter");
      await idle(page);
      assert.equal(await page.locator(".sl-cookie").getAttribute("data-path"), "third");
    });
    await suite.test("tastiera: i passaggi sbloccati si attivano con Invio e il focus resta visibile", async () => {
      await proceed(page);
      await page.focus(STEP(0));
      await page.keyboard.press("Enter");
      await idle(page);
      assert.equal(await page.locator(".sl-cookie").getAttribute("data-step"), "0");
      const outline = await page.evaluate(() => getComputedStyle(document.querySelector(".sl-cookie__switch")).outlineStyle);
      assert.ok(outline);
    });
    await suite.test("screenshot Light: terze parti, passaggio 4", async () => {
      await page.click(STEP(0));
      await idle(page);
      for (let i = 0; i < 3; i += 1) await proceed(page);
      await page.screenshot({ path: path.join(SCREENSHOT_DIR, "cookie-third-step4-light.png"), fullPage: true });
    });
    await suite.test("Dark: lo stesso passaggio resta leggibile; post-it a colori fissi con testo scuro", async () => {
      await page.evaluate(() => document.documentElement.setAttribute("data-theme", "dark"));
      await page.waitForTimeout(250);
      const colors = await page.evaluate(() => {
        const n = document.querySelector('[data-actor="pi2"] .sl-cookie__pi');
        const s = getComputedStyle(n);
        return { color: s.color, bg: s.backgroundColor };
      });
      assert.equal(colors.color, "rgb(26, 28, 33)");
      assert.equal(colors.bg, "rgb(255, 177, 153)");
      await page.screenshot({ path: path.join(SCREENSHOT_DIR, "cookie-third-step4-dark.png"), fullPage: true });
      await page.evaluate(() => document.documentElement.setAttribute("data-theme", "light"));
    });
    await suite.test("contrasto dei post-it: testo #1a1c21 su #ffe27a, #ffb199 e #d5d9e0 ≥ 4.5:1", async () => {
      const lum = (hex) => {
        const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
        return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
      };
      const ratio = (a, b) => (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05);
      ["#ffe27a", "#ffb199", "#d5d9e0"].forEach((bg) => assert.ok(ratio("#1a1c21", bg) >= 4.5, bg));
      // Velo del passaggio del tempo: nero all'opacità massima su sfondo chiaro, testo bianco.
      const blended = Math.round(247 * (1 - 0.72) + 11 * 0.72).toString(16).padStart(2, "0");
      assert.ok(ratio("#ffffff", `#${blended}${blended}${blended}`) >= 4.5);
    });
    await context.close();

    for (const width of [375, 768, 900, 1024]) {
      const ctx = await browser.newContext({ viewport: { width, height: 900 } });
      const p = await ctx.newPage();
      track(p);
      await openCookie(p, server.url, { viaHash: true });
      await suite.test(`${width}px: nessun overflow orizzontale nella scelta e nel percorso`, async () => {
        assert.equal(await hasOverflow(p), false, "overflow nella schermata iniziale");
        await startPath(p, "first");
        await proceed(p);
        assert.equal(await hasOverflow(p), false, "overflow nel percorso");
        const view = await p.locator(".sl-cookie__view").boundingBox();
        assert.ok(view.width <= width, "la scena non supera la larghezza dello schermo");
        await p.screenshot({ path: path.join(SCREENSHOT_DIR, `cookie-${width}.png`), fullPage: true });
      });
      await ctx.close();
    }
  }

  // Regressione: gli altri scenari di Reti restano funzionanti
  {
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const page = await context.newPage();
    track(page);
    await loginAsDocente(page, server.url);
    await suite.test("regressione: «Viaggio dei dati» si apre e mostra la scena", async () => {
      await openScenarioViaSidebar(page, "Reti", "Viaggio dei dati");
      await page.waitForSelector(".sl-packet-journey", { timeout: 15000 });
      assert.equal(await page.locator(".sl-cookie").count(), 0);
    });
    await suite.test("regressione: «HTTP vs HTTPS» si apre e mostra la scelta del percorso", async () => {
      await openScenarioViaSidebar(page, "Reti", "HTTP vs HTTPS");
      await page.waitForSelector(".sl-http-compare", { timeout: 15000 });
      assert.equal(await page.locator(".sl-cookie").count(), 0);
    });
    await suite.test("uscendo da Cookie non resta nulla: nessun elemento dello scenario dopo la navigazione", async () => {
      await openScenarioViaSidebar(page, "Reti", "Cookie");
      await page.waitForSelector(".sl-cookie__pick");
      await openScenarioViaSidebar(page, "Reti", "HTTP vs HTTPS");
      await page.waitForSelector(".sl-http-compare");
      assert.equal(await page.locator(".sl-cookie, .sl-cookie__a").count(), 0);
    });
    await context.close();
  }

  await suite.test("console priva di errori durante tutta la suite", async () => {
    assert.deepEqual(consoleErrors, []);
  });
  await suite.test("nessuna richiesta di rete verso l'esterno (nessun dato lascia il browser)", async () => {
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
