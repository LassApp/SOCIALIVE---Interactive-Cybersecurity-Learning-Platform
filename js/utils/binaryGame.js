/**
 * binaryGame.js
 * -----------------------------------------------------------------------
 * UN solo motore di gioco per le Sezioni 1 ("Il gioco dei cinque fogli", n = 5)
 * e 3 ("La sfida continua", n = 6): stesse schermate (introduzione → tabelle →
 * inserimento del numero → risultato), stessa logica (binaryModel.js), cambia
 * solo il numero di interruttori. Duplicarlo per i sei fogli avrebbe creato due
 * copie da tenere allineate.
 *
 * SCHERMATA TABELLE — solo la tabella è sempre visibile:
 *   - "Il tuo numero compare in questa tabella?" sta SOPRA la tabella (mai nel
 *     pannello laterale);
 *   - i pulsanti 1…n sotto il titolo "Tabella n di n" saltano a una tabella;
 *     Precedente/Successiva restano;
 *   - il primo numero (evidenziato) è un interruttore: un clic lo accende/spegne;
 *   - il pannello dell'interruttore (interruttore ON/OFF con 0/1 e riepilogo
 *     SÌ/NO) compare SOLO se aperto dal pulsante a tre lineette (MenuToggle),
 *     che sta FUORI dalla tabella e si sposta con il pannello aperto,
 *     trasformandosi in una X.
 *
 * EFFETTO SORPRESA (Sezione 1): durante le tabelle non compare mai alcuna
 * somma né alcun valore (solo le risposte SÌ/NO); valori e somma appaiono nel
 * risultato, un termine alla volta.
 *
 * Lo stato (tabella corrente, interruttori, numero inserito, pannello aperto)
 * vive in memoria nell'istanza: cambiare sezione e tornare lo conserva;
 * reset() azzera SOLO questa istanza.
 */

import { el, ICONS, makeButton, createBinarySwitch } from "./binaryKit.js";
import { create as createCard } from "../components/Card.js";
import { create as createInput } from "../components/Input.js";
import { create as createButton } from "../components/Button.js";
import { create as createMenuToggle } from "../components/MenuToggle.js";
import * as Model from "./binaryModel.js";

let instanceCounter = 0;

function panel(children, extraClasses = "") {
  const card = createCard({ content: children });
  card.element.classList.add("sl-binary-code__panel", ...extraClasses.split(" ").filter(Boolean));
  return card;
}

/**
 * @param {{ n: number, motion: object, labels: object, text: { introTitle: string, intro: string, start: string, restartLabel: string },
 *   inputMax: number, announce: (text: string) => void, buildIntro?: () => object }} config
 */
export function createGame({ n, motion, labels: L, text, inputMax, announce, buildIntro }) {
  instanceCounter += 1;
  const panelId = `sl-binary-panel-${instanceCounter}`;
  const ws = Model.weights(n);
  const max = Model.maxValue(n);
  const st = { screen: "intro", t: 0, sw: Array(n).fill(false), seen: new Set(), y: 0, panel: false };
  let active = false;
  const parts = [];
  const root = el("div", "sl-binary-code__stack");
  const screens = {};
  const addScreen = (name, children) => {
    screens[name] = el("div", "sl-binary-code__stack", undefined, children);
    root.appendChild(screens[name]);
  };

  /* --- Introduzione ---------------------------------------------------- */
  const startButton = makeButton(text.start, "primary", () => { motion.cancel(); go("table"); });
  const intro = buildIntro ? buildIntro() : null;
  const introRow = el("div", "sl-binary-code__row", undefined, [startButton.element, ...(intro && intro.extraButton ? [intro.extraButton] : [])]);
  const introCard = panel([
    el("h2", "sl-disk-compare__card-title", text.introTitle),
    el("p", "sl-binary-code__text", text.intro),
    ...(intro ? [intro.element] : []),
    introRow,
  ], "sl-binary-code__stack");
  parts.push(startButton, introCard);
  addScreen("intro", [introCard.element]);

  /* --- Tabelle --------------------------------------------------------- */
  const title = el("h2", "sl-disk-compare__card-title");
  const jump = el("ol", "sl-binary-code__jump", undefined, [], { "aria-label": L.quickAria });
  const ask = el("p", "sl-binary-code__ask", L.ask);
  const keyLine = el("p", "sl-binary-code__keyline");
  const list = el("ul", `sl-binary-code__table${n === 6 ? " sl-binary-code__table--6" : ""}`, undefined, [], { "aria-label": L.numbersAria });
  const hint = el("p", "sl-binary-code__sub", L.keyHint);
  const prevButton = makeButton(L.prev, "secondary", () => goTable(st.t - 1));
  const nextButton = makeButton(L.next, "primary", () => (st.t < n - 1 ? goTable(st.t + 1) : go("input")));
  const restartButton = makeButton(text.restartLabel, "ghost", () => reset());
  const tableCard = panel([title, jump, ask, keyLine, list, hint, el("div", "sl-binary-code__row", undefined, [prevButton.element, nextButton.element, restartButton.element])], "sl-binary-code__stack");

  const menu = createMenuToggle({ labelOpen: L.menuOpen, labelClose: L.menuClose, expanded: false, controls: panelId });
  menu.element.addEventListener("sl:menu-toggle", (event) => setPanel(event.detail.expanded));
  const rail = el("div", "sl-binary-code__rail", undefined, [menu.element]);

  const switchHost = el("div");
  const pills = el("ol", "sl-binary-code__pills", undefined, [], { "aria-label": L.pillsAria });
  const sidePanel = panel([
    el("h2", "sl-disk-compare__card-title", L.panelTitle),
    el("div", "sl-binary-code__ctl", undefined, [switchHost, el("p", "sl-binary-code__sub", L.askHint)]),
    pills,
  ], "sl-binary-code__stack sl-binary-code__side");
  sidePanel.element.id = panelId;
  const stage = el("div", "sl-binary-code__table-stage sl-binary-code__table-stage--solo", undefined, [tableCard.element, rail, sidePanel.element]);
  parts.push(prevButton, nextButton, restartButton, tableCard, menu, sidePanel);
  addScreen("table", [stage]);

  let keyButton = null;
  let panelSwitch = null;

  function setPanel(open) {
    st.panel = open;
    sidePanel.element.hidden = !open;
    stage.classList.toggle("sl-binary-code__table-stage--solo", !open);
    menu.update({ expanded: open });
  }

  /** Unico punto che applica una risposta SÌ/NO: tabella, interruttore del pannello e riepilogo restano sincronizzati. */
  function setAnswer(on) {
    const w = ws[st.t];
    st.sw[st.t] = on;
    keyButton.classList.toggle("is-on", on);
    keyButton.setAttribute("aria-checked", String(on));
    keyButton.setAttribute("aria-label", Model.fill(L.keyAria, { w, s: on ? L.on : L.off }));
    if (panelSwitch) panelSwitch.set(on);
    renderPills();
    announce(Model.fill(L.swAria, { w, s: on ? L.on : L.off }));
  }

  function renderPills() {
    pills.replaceChildren(...ws.map((_, i) => {
      const answer = !st.seen.has(i) ? "none" : st.sw[i] ? "yes" : "no";
      const label = answer === "yes" ? L.yes : answer === "no" ? L.no : L.none;
      const button = el("button", "sl-binary-code__pill", undefined, [answer === "yes" ? ICONS.ok() : answer === "no" ? ICONS.no() : ICONS.dash(), document.createTextNode(`${i + 1}: ${label}`)],
        { type: "button", "aria-label": Model.fill(L.pillAria, { n: i + 1, a: answer === "none" ? L.pillUnseen : label }) });
      button.dataset.a = answer;
      button.dataset.i = String(i);
      if (i === st.t) button.setAttribute("aria-current", "true");
      button.addEventListener("click", () => { goTable(i); pills.querySelector(`[data-i="${i}"]`)?.focus(); });
      return el("li", "", undefined, [button]);
    }));
  }

  function renderJump() {
    jump.replaceChildren(...ws.map((_, i) => {
      const button = el("button", "sl-binary-code__jumpb", String(i + 1), [], { type: "button", "aria-label": Model.fill(L.quickJump, { n: i + 1 }) });
      button.dataset.i = String(i);
      if (i === st.t) button.setAttribute("aria-current", "true");
      button.addEventListener("click", () => { goTable(i); jump.querySelector(`[data-i="${i}"]`)?.focus(); });
      return el("li", "", undefined, [button]);
    }));
  }

  function renderTable() {
    const w = ws[st.t];
    st.seen.add(st.t);
    title.textContent = Model.fill(L.tableOf, { n: st.t + 1, total: n });
    keyLine.textContent = Model.fill(L.valueRep, { w });
    const numbers = Model.tableNumbers(w, n);
    const on = st.sw[st.t];
    keyButton = el("button", `sl-binary-code__cell sl-binary-code__cell--key${on ? " is-on" : ""}`, String(numbers[0]), [], {
      type: "button", role: "switch", "aria-checked": String(on), "aria-label": Model.fill(L.keyAria, { w, s: on ? L.on : L.off }),
    });
    keyButton.addEventListener("click", () => setAnswer(!st.sw[st.t]));
    list.replaceChildren(el("li", "", undefined, [keyButton]), ...numbers.slice(1).map((x) => el("li", "sl-binary-code__cell", String(x))));
    panelSwitch = createBinarySwitch({ weight: w, on, labels: L, onToggle: (value) => setAnswer(value) });
    switchHost.replaceChildren(panelSwitch.element);
    prevButton.update({ disabled: st.t === 0 });
    nextButton.update({ label: st.t < n - 1 ? L.next : L.toInput });
    setPanel(st.panel);
    renderPills();
    renderJump();
  }

  function goTable(i) {
    st.t = Math.min(Math.max(i, 0), n - 1);
    go("table");
  }

  /* --- Inserimento del numero ------------------------------------------ */
  const numberInput = createInput({ type: "text", label: L.inputLabel });
  const field = numberInput.element.querySelector("input");
  field.setAttribute("inputmode", "numeric");
  field.setAttribute("autocomplete", "off");
  const verifyButton = createButton({ type: "submit", variant: "primary", label: L.verify });
  const backButton = makeButton(L.backTables, "ghost", () => goTable(0));
  const form = el("form", "sl-binary-code__form", undefined, [numberInput.element, el("div", "sl-binary-code__row", undefined, [verifyButton.element, backButton.element])], { novalidate: "true" });
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const parsed = Model.parseNumber(field.value, { max: inputMax });
    if (!parsed.ok) {
      const message = parsed.err === "digits" ? Model.fill(L.errTooBig, { digits: Model.MAX_DIGITS })
        : parsed.err === "range" ? Model.fill(L.errRange, { max: inputMax }) : L.errFormat;
      numberInput.update({ error: message });
      numberInput.focus();
      return;
    }
    numberInput.update({ error: undefined });
    st.y = parsed.value;
    go("result");
  });
  field.addEventListener("input", () => numberInput.update({ error: undefined }));
  const inputCard = panel([el("h2", "sl-disk-compare__card-title", L.inputTitle), el("p", "sl-binary-code__text", L.inputText), form], "sl-binary-code__stack");
  parts.push(numberInput, verifyButton, backButton, inputCard);
  addScreen("input", [inputCard.element]);

  /* --- Risultato ---------------------------------------------------------- */
  const resultBody = el("div", "sl-binary-code__stack");
  const resultCard = panel([resultBody], "sl-binary-code__stack");
  parts.push(resultCard);
  addScreen("result", [resultCard.element]);

  /** Costruisce la somma un termine alla volta: l'effetto sorpresa avviene qui, non durante le tabelle. */
  async function revealSum(sumElement, evaluation) {
    const run = motion.begin();
    sumElement.textContent = "";
    if (!evaluation.active.length) { sumElement.textContent = L.sumNone; return; }
    const terms = [...evaluation.active].reverse();
    let partial = "";
    for (let i = 0; i < terms.length; i += 1) {
      if (!(await run.wait(i ? 450 : 350))) return;
      partial += (i ? " + " : "") + terms[i];
      sumElement.textContent = partial;
    }
    if (!(await run.wait(450))) return;
    sumElement.textContent = `${partial} = ${evaluation.x}`;
  }

  function renderResult() {
    const ev = Model.evaluate(st.sw, ws, st.y);
    const fact = (label, value, cls) => el("div", "sl-binary-code__fact", undefined, [el("dt", "", label), el("dd", cls || "", value)]);
    const sumElement = el("p", "sl-binary-code__sum", "", [], { "aria-live": "polite" });
    const key = { match: "msgMatch", mismatch: "msgMismatch", over: "msgOver", overZero: "msgOverZero" }[ev.status];
    const message = Model.fill(L[key], { x: ev.x, y: ev.y, max: ev.max, words: L.words[n] });
    const tone = ev.status === "match" ? "ok" : "warn";
    const children = [
      el("h2", "sl-disk-compare__card-title", L.resultTitle),
      el("dl", "sl-binary-code__facts", undefined, [fact(L.thought, String(ev.y)), fact(L.derived, String(ev.x)), fact(L.binary, `${ev.bin}₂`, "sl-binary-code__bin")]),
      el("p", "sl-binary-code__sub", L.readOrder),
      el("ul", "sl-binary-code__states", undefined, [...ws].reverse().map((w) => {
        const on = st.sw[ws.indexOf(w)];
        const item = el("li", "sl-binary-code__state", undefined, [el("span", "", String(w)), el("b", "", on ? "1" : "0"), el("small", "", on ? L.on : L.off)]);
        item.dataset.on = String(on);
        return item;
      })),
      el("p", "sl-binary-code__sub", L.sumLabel),
      sumElement,
    ];
    if (ev.status === "over" || ev.status === "overZero") {
      children.push(el("p", "sl-binary-code__sub", Model.fill(L.maxLine, { expr: ws.join(" + "), max })));
    }
    children.push(el("div", `sl-binary-code__callout sl-binary-code__callout--${tone}`, undefined, [tone === "ok" ? ICONS.ok() : ICONS.warn(), el("p", "", message)], { role: "status" }));
    const editButton = makeButton(L.editNumber, "secondary", () => go("input"));
    const tablesButton = makeButton(L.backTables, "secondary", () => goTable(0));
    const restart = makeButton(text.restartLabel, "ghost", () => reset());
    children.push(el("div", "sl-binary-code__row", undefined, [editButton.element, tablesButton.element, restart.element]));
    resultBody.replaceChildren(...children);
    announce(Model.fill(L.live, { x: ev.x, y: ev.y }));
    revealSum(sumElement, ev);
  }

  /* --- Navigazione tra schermate ------------------------------------------ */
  function go(name) {
    motion.cancel();
    st.screen = name;
    Object.entries(screens).forEach(([key, node]) => { node.hidden = key !== name; });
    if (name === "table") renderTable();
    if (name === "input") { if (st.y) field.value = String(st.y); if (active) numberInput.focus(); }
    if (name === "result") renderResult();
    if (name === "intro" && intro && active) intro.play(motion);
  }

  function reset() {
    motion.cancel();
    st.t = 0; st.sw = Array(n).fill(false); st.seen = new Set(); st.y = 0; st.panel = false;
    field.value = "";
    numberInput.update({ error: undefined });
    go("intro");
  }

  go("intro");

  return {
    root,
    reset,
    state: st,
    /** Chiamata quando la sezione diventa visibile. */
    activate() {
      active = true;
      if (st.screen === "intro" && intro) intro.play(motion);
      else if (st.screen === "result") renderResult();
    },
    /** Chiamata quando la sezione viene lasciata: ferma le animazioni, conserva lo stato. */
    deactivate() { active = false; motion.cancel(); },
    destroy() { motion.cancel(); parts.forEach((p) => p.destroy && p.destroy()); root.remove(); },
  };
}

/**
 * Introduzione della Sezione 3: costruzione animata del sesto foglio.
 * I cinque fogli di prima si estendono fino a 63 e compare il foglio del valore 32.
 */
export function createSheetsIntro({ texts }) {
  const mini = el("div", "sl-binary-code__mini", undefined, [], { "aria-hidden": "true" });
  const sheets = Model.weights(6).map((w, i) => {
    const sixth = i === 5;
    const cells = [];
    if (!sixth) for (let c = 0; c < 16; c += 1) cells.push(el("b", c === 0 ? "k" : ""));
    for (let c = 0; c < 16; c += 1) cells.push(el("b", sixth && c === 0 ? "k nw" : "nw"));
    if (sixth) for (let c = 0; c < 16; c += 1) cells.push(el("b", "nw"));
    const sheet = el("div", `sl-binary-code__msheet${sixth ? " new ext" : ""}`, undefined, [el("span", "", Model.fill(texts.sheet, { w })), el("div", "g", undefined, cells)]);
    mini.appendChild(sheet);
    return sheet;
  });
  const caption = el("p", "sl-disk-compare__caption", texts.capBuild[0]);
  const legend = el("p", "sl-binary-code__leg", undefined, [
    el("span", "", undefined, [el("i", "sl-binary-code__leg-old"), document.createTextNode(texts.legendOld)]),
    el("span", "", undefined, [el("i", "sl-binary-code__leg-new"), document.createTextNode(texts.legendNew)]),
  ]);
  const element = el("div", "sl-binary-code__stack", undefined, [mini, caption, legend]);
  let replayMotion = null;

  async function play(motion) {
    replayMotion = motion;
    sheets.forEach((sheet, i) => { sheet.classList.remove("ext"); if (i === 5) { sheet.classList.add("ext"); sheet.classList.remove("is-in"); } });
    caption.textContent = texts.capBuild[0];
    const run = motion.begin();
    if (!(await run.wait(900))) return;
    caption.textContent = texts.capBuild[1];
    for (let i = 0; i < 5; i += 1) { sheets[i].classList.add("ext"); if (!(await run.wait(350))) return; }
    if (!(await run.wait(600))) return;
    caption.textContent = texts.capBuild[2];
    sheets[5].classList.add("is-in");
    await run.wait(600);
  }
  const replay = makeButton(texts.replay, "ghost", () => replayMotion && play(replayMotion));
  return { element, play, extraButton: replay.element };
}
