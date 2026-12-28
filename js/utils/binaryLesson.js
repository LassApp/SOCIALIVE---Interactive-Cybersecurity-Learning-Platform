/**
 * binaryLesson.js
 * -----------------------------------------------------------------------
 * Sezione 2, "Come funziona il codice binario": sequenza guidata a sei
 * passaggi dove L'ORDINE CONTA (la scoperta del 32 non deve essere anticipata),
 * quindi riusa la barra dei passaggi di StepFlow con le consuete regole di
 * sblocco (passaggio corrente evidenziato, raggiunti selezionabili, futuri
 * visibili ma bloccati con lucchetto e testo, "Rivedi" che rigioca senza
 * cancellare lo storico, stati distinguibili anche senza colore).
 *
 * L'istanza di StepFlow arriva dal renderer perché il suo ingranaggio delle
 * impostazioni (0.5x / 1x / 2x) sta nell'intestazione dello scenario ed è
 * comune alle animazioni di tutte le sezioni.
 *
 * Passaggi:
 *   1 I fogli diventano interruttori   2 Le potenze di 2   3 Dalla procedura al concetto
 *   4 Il limite (numero pensato digitabile)   5 La scoperta (solo su azione del docente)
 *   6 Perché ci serve (due motivi + stanza animata)
 *
 * IL NUMERO PENSATO (passaggi 4 e 5): è dinamico. Il docente lo digita
 * nel passaggio 4; il grafico, la domanda e tutta la scoperta del passaggio 5
 * lavorano su quel numero. Nessun limite massimo didattico: se il numero
 * richiede più di sei interruttori, la scoperta mostra che si continua a
 * raddoppiare (64, 128, …) fino a quando il numero ci sta. Il numero è
 * conservato per la durata della sezione ("Rivedi" non lo azzera).
 *
 * LA SCOPERTA NON È MAI AUTOMATICA: il 32 compare solo dopo un controllo
 * esplicito del docente, in due livelli di suggerimento facoltativi; nessun
 * timer rivela la risposta.
 */

import { el, ICONS, makeButton, createBinarySwitch } from "./binaryKit.js";
import { createRoom } from "./binaryRoom.js";
import { create as createCard } from "../components/Card.js";
import { create as createInput } from "../components/Input.js";
import * as Model from "./binaryModel.js";

const DEFAULT_NUMBER = 40;
/** Fino a questo valore il grafico è in scala; oltre, la scala è spezzata e segnalata. */
const PROPORTIONAL_LIMIT = 63;
const SUP = ["⁰", "¹", "²", "³", "⁴", "⁵", "⁶"];

/**
 * @param {{ data: object, flow: object, motion: object, announce: (t: string) => void, applyFactor: () => void }} config
 */
export function createLesson({ data, flow, motion, announce, applyFactor }) {
  const steps = data.lesson.steps;
  const G = data.game;
  const W5 = Model.weights(5);
  const sx = { x: DEFAULT_NUMBER }; // numero pensato, condiviso dai passaggi 4 e 5
  let started = false;

  const sceneHost = el("div", "sl-binary-code__scene");
  const caption = el("p", "sl-disk-compare__caption sl-binary-code__cap");
  const heading = el("h2", "sl-disk-compare__card-title");
  const textHost = el("div", "sl-binary-code__stack");
  const extra = el("div", "sl-binary-code__extra");
  const sceneCard = createCard({ content: [sceneHost, caption] });
  sceneCard.element.classList.add("sl-binary-code__panel", "sl-binary-code__stack");
  sceneCard.element.setAttribute("aria-label", data.labels.scene);
  const explainCard = createCard({ content: [heading, textHost, extra, flow.actions] });
  explainCard.element.classList.add("sl-binary-code__panel", "sl-binary-code__stack");
  explainCard.element.setAttribute("aria-label", data.labels.explanation);
  const root = el("div", "sl-binary-code__stack", undefined, [flow.element, el("div", "sl-binary-code__stage", undefined, [sceneCard.element, explainCard.element])]);

  const setCaption = (t) => { caption.textContent = t; };
  const stillOn = (i) => flow.getState().current === i;
  const smallSwitch = (w) => createBinarySwitch({ weight: w, interactive: false, small: true, labels: G });

  /* --- 1: i fogli diventano interruttori ------------------------------------- */
  async function sceneSheets(run) {
    const D = steps[0];
    const switches = W5.map((w) => smallSwitch(w));
    const cols = W5.map((w, i) => el("div", "sl-binary-code__col", undefined, [
      el("div", "sl-binary-code__sheet", undefined, [el("span", "", Model.fill(D.sheet, { n: i + 1 })), el("i", "", undefined, Array.from({ length: 8 }, () => el("b")))]),
      el("div", "sl-binary-code__swslot", undefined, [switches[i].element, el("span", "sl-binary-code__val", String(w))]),
    ]));
    const equation = el("p", "sl-binary-code__eq");
    sceneHost.replaceChildren(el("div", "sl-binary-code__cols", undefined, cols, { "aria-hidden": "true" }), equation);
    if (!(await run.wait(600))) return false;
    for (let i = 0; i < 5; i += 1) {
      cols[i].classList.add("is-active");
      setCaption(Model.fill(D.caps[0], { n: i + 1, w: W5[i] }));
      if (!(await run.wait(500))) return false;
      cols[i].querySelector(".sl-binary-code__sheet").classList.add("is-lifted");
      cols[i].classList.add("is-in");
      if (!(await run.wait(1000))) return false;
      cols[i].classList.remove("is-active");
    }
    setCaption(D.caps[1]);
    if (!(await run.wait(1500))) return false;
    for (const i of [4, 3, 1, 0]) { switches[i].set(true); if (!(await run.wait(450))) return false; }
    equation.textContent = D.caps[2];
    return run.wait(1200);
  }

  /* --- 2: le potenze di 2 -------------------------------------------------- */
  async function scenePowers(run) {
    const D = steps[1];
    const cards = W5.map((w, i) => el("div", "", undefined, [el("span", "v", String(w)), el("span", "p", `2${SUP[i]}`), el("small", "sl-binary-code__sub", Model.fill(D.position, { n: i + 1 }))]));
    const times = W5.slice(1).map(() => el("span", "x", "×2"));
    const row = el("div", "sl-binary-code__pow", undefined, cards.flatMap((c, i) => (i < 4 ? [c, times[i]] : [c])));
    sceneHost.replaceChildren(row, el("p", "sl-binary-code__eq", D.caps[1]));
    if (!(await run.wait(500))) return false;
    for (let i = 0; i < 5; i += 1) {
      cards[i].classList.add("is-in");
      setCaption(Model.fill(D.caps[0], { n: i + 1, w: W5[i], p: SUP[i] }));
      if (!(await run.wait(650))) return false;
      if (i < 4) { times[i].classList.add("is-in"); if (!(await run.wait(450))) return false; }
    }
    return run.wait(1200);
  }

  /* --- 3: dalla procedura al concetto ------------------------------------- */
  async function sceneConcept(run) {
    const D = steps[2];
    const items = (list) => list.map((t) => el("div", "it", t));
    const before = items(D.beforeItems);
    const now = items(D.nowItems);
    const quote = el("p", "sl-binary-code__quote sl-binary-code__fade", D.quote);
    sceneHost.replaceChildren(el("div", "sl-binary-code__vs", undefined, [
      el("div", "", undefined, [el("h3", "", D.before), ...before]),
      el("div", "now", undefined, [el("h3", "", D.now), ...now]),
    ]), quote);
    if (!(await run.wait(500))) return false;
    for (const item of before) { item.classList.add("is-in"); if (!(await run.wait(650))) return false; }
    if (!(await run.wait(600))) return false;
    for (const item of now) { item.classList.add("is-in"); if (!(await run.wait(650))) return false; }
    quote.classList.add("is-in");
    return run.wait(1200);
  }

  /* --- 4: il limite, con il numero pensato digitabile ------------------------- */
  async function sceneLimit(run) {
    const D = steps[3];
    const input = createInput({ type: "text", label: D.inputLabel, hideLabel: true, value: String(sx.x) });
    const field = input.element.querySelector("input");
    field.setAttribute("inputmode", "numeric");
    field.setAttribute("autocomplete", "off");
    field.setAttribute("maxlength", String(Model.MAX_DIGITS + 2));
    input.element.classList.add("sl-binary-code__inline");
    const firstParagraph = textHost.firstElementChild;
    firstParagraph.append(input.element);
    const error = el("p", "sl-binary-code__sub", "", [], { role: "alert" });
    firstParagraph.after(error);

    const blocks = W5.map((w) => el("div", "", String(w), [], { style: `flex:${w}` }));
    const bar = el("div", "sl-binary-code__bar", undefined, blocks);
    const marks = [el("span", "", "0"), el("span", "", D.max), el("span", "out", String(sx.x)), el("span", "brk", "⋯")];
    const axis = el("div", "sl-binary-code__axis", undefined, marks);
    const scaleNote = el("p", "sl-binary-code__sub", D.scaleBreak);
    const question = el("p", "sl-binary-code__quote");

    /* Il marcatore del numero pensato sta sempre FUORI dalla barra (che arriva a 31). Fino a 63 il grafico è
       in scala; oltre la scala sarebbe illeggibile, quindi è spezzata e dichiarata. */
    function layout() {
      const x = sx.x;
      const inScale = x <= PROPORTIONAL_LIMIT;
      const m = Math.max(45, Math.ceil(x * 1.12));
      const pct31 = inScale ? (31 / m) * 100 : 50;
      const pctX = inScale ? (x / m) * 100 : 82;
      bar.style.width = `${pct31}%`;
      marks[1].style.left = `${pct31}%`;
      marks[2].style.left = `${pctX}%`;
      marks[2].textContent = String(x);
      marks[3].style.left = `${(pct31 + pctX) / 2}%`;
      marks[3].hidden = inScale;
      scaleNote.hidden = inScale;
      question.textContent = Model.fill(D.question, { x });
    }
    layout();
    field.addEventListener("input", () => {
      const parsed = Model.parseNumber(field.value, { min: 32 });
      if (!parsed.ok) {
        error.textContent = parsed.err === "digits" ? Model.fill(D.errTooBig, { digits: Model.MAX_DIGITS }) : D.errFormat;
        return;
      }
      error.textContent = "";
      sx.x = parsed.value;
      layout();
    });

    sceneHost.replaceChildren(el("div", "", undefined, [bar, axis, scaleNote], { style: "padding-inline:22px" }));
    if (!(await run.wait(500))) return false;
    marks[0].classList.add("is-in");
    for (const block of blocks) { block.classList.add("is-in"); if (!(await run.wait(550))) return false; }
    marks[1].classList.add("is-in");
    if (!(await run.wait(1100))) return false;
    marks[2].classList.add("is-in");
    marks[3].classList.add("is-in");
    extra.replaceChildren(question);
    announce(question.textContent);
    return run.wait(900);
  }

  /* --- 5: la scoperta, sempre su azione del docente ------------------------------ */
  function sceneDiscovery() {
    const D = steps[4];
    const chips = W5.map((w) => el("span", "n", String(w)));
    const slot = el("span", "n q", "?");
    slot.hidden = true;
    const arrow = el("span", "a", "→");
    arrow.hidden = true;
    const sequence = el("div", "sl-binary-code__seq", undefined, [], { "aria-label": D.seqAria });
    W5.forEach((_, i) => { sequence.append(chips[i]); if (i < 4) sequence.append(el("span", "a", "→")); });
    sequence.append(arrow, slot);
    sequence.hidden = true;

    const description = Model.describe(sx.x);
    const switches = description.ws.map((w) => smallSwitch(w));
    const cells = switches.map((s, i) => {
      const cell = el("div", "c", undefined, [s.element, el("span", "", String(description.ws[i]))]);
      cell.hidden = i >= 5;
      return cell;
    });
    const equation = el("p", "sl-binary-code__eq");
    const equation2 = el("p", "sl-binary-code__eq");
    sceneHost.replaceChildren(sequence, el("div", "sl-binary-code__swrow", undefined, cells, { "aria-hidden": "true" }), equation, equation2);
    setCaption("");

    const hintBox = el("div", "sl-binary-code__hintbox");
    hintBox.hidden = true;
    const callout = (content) => { const c = el("p", "sl-binary-code__callout sl-binary-code__callout--info"); c.replaceChildren(ICONS.info(), el("span", "", content)); c.hidden = true; return c; };
    const hint1 = callout(D.hint1);
    const hint2 = callout(D.hint2);
    hintBox.append(hint1, hint2);
    let level = 0;
    const hintButton = makeButton(D.btnHint1, "secondary", () => {
      level += 1;
      hintBox.hidden = false;
      if (level === 1) { hint1.hidden = false; hintButton.update({ label: D.btnHint2 }); announce(D.hint1); }
      else { hint2.hidden = false; sequence.hidden = false; arrow.hidden = false; slot.hidden = false; hintButton.update({ disabled: true }); announce(D.hint2); }
    });
    const revealButton = makeButton(D.btnReveal, "primary", async () => {
      const run = motion.begin();
      hintButton.update({ disabled: true });
      revealButton.update({ disabled: true });
      sequence.hidden = false; arrow.hidden = false; slot.hidden = false;
      if (!(await run.wait(600))) return;
      slot.textContent = "32"; slot.classList.remove("q"); slot.classList.add("pop");
      if (!(await run.wait(1000))) return;
      cells[5].hidden = false;
      if (!(await run.wait(800))) return;
      const pause = Math.max(120, 450 - (description.n - 6) * 20);
      if (description.n > 6) {
        equation.textContent = D.keepDoubling;
        for (let i = 6; i < description.n; i += 1) {
          sequence.append(el("span", "a", "→"), el("span", "n", String(description.ws[i])));
          cells[i].hidden = false;
          if (!(await run.wait(pause))) return;
        }
        if (!(await run.wait(600))) return;
      }
      for (let i = 0; i < description.n; i += 1) {
        if (description.on[i]) { switches[i].set(true); if (!(await run.wait(pause))) return; }
      }
      const values = { x: sx.x, n: description.n, terms: description.terms, bin: description.bin, asc: description.asc, ascLabel: description.ascLabel, order: description.order };
      equation.textContent = Model.fill(D.eq[0], values);
      if (!(await run.wait(1200))) return;
      equation2.textContent = Model.fill(D.eq[1], values);
      extra.append(...D.solution.map((t) => el("p", "sl-binary-code__text", Model.fill(t, values))));
      announce(D.solution.map((t) => Model.fill(t, values)).join(" "));
      if (!(await run.wait(900))) return;
      if (stillOn(4)) flow.complete(4);
    });
    extra.replaceChildren(hintBox, el("div", "sl-binary-code__row", undefined, [hintButton.element, revealButton.element]));
    return "manual";
  }

  /* --- 6: perché ci serve --------------------------------------------------------- */
  function sceneWhy() {
    const D = steps[5];
    const room = createRoom({ room: data.room, pauseMs: D.pauseMs, ariaLabel: D.roomAria });
    sceneHost.replaceChildren(room.svg);
    const continueButton = makeButton(D.cont, "primary", async () => {
      continueButton.update({ disabled: true });
      const run = motion.begin();
      const finished = await room.play(run, setCaption, D.caps);
      if (!finished) return;
      setCaption(D.final);
      announce(D.final);
      if (stillOn(5)) flow.complete(5);
    });
    extra.replaceChildren(el("div", "sl-binary-code__row", undefined, [continueButton.element]));
    return "manual";
  }

  const SCENES = [sceneSheets, scenePowers, sceneConcept, sceneLimit, sceneDiscovery, sceneWhy];

  async function start(index) {
    const run = motion.begin();
    started = true;
    applyFactor();
    flow.begin(index);
    const step = steps[index];
    heading.textContent = step.title;
    textHost.replaceChildren(...step.text.map((t) => el("p", "sl-binary-code__text", t)));
    extra.replaceChildren();
    sceneHost.replaceChildren();
    setCaption("");
    announce(Model.fill(data.labels.stepAnnounce, { n: index + 1, total: steps.length, title: step.title }));
    const done = await SCENES[index](run);
    if (done === true && run.alive) flow.complete(index);
  }

  const onFlow = (name, handler) => flow.element.addEventListener(name, handler);
  onFlow("sl:step-select", (e) => start(e.detail.index));
  onFlow("sl:step-proceed", (e) => start(e.detail.index));
  onFlow("sl:step-replay", (e) => start(e.detail.index));
  onFlow("sl:step-restart", () => reset());
  onFlow("sl:speed-change", applyFactor);

  function reset() {
    motion.cancel();
    sx.x = DEFAULT_NUMBER;
    flow.reset();
    start(0);
  }

  return {
    root,
    reset,
    /** Alla prima apertura parte il passaggio 1; poi si riproduce il passaggio corrente senza bloccare gli sblocchi. */
    activate() { if (!started) start(0); else start(flow.getState().current); },
    deactivate() { motion.cancel(); flow.interrupt(); },
    destroy() { motion.cancel(); sceneCard.destroy(); explainCard.destroy(); root.remove(); },
  };
}
