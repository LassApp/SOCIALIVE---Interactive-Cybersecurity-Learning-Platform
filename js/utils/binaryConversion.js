/**
 * binaryConversion.js
 * -----------------------------------------------------------------------
 * Sezione 4, "Conversione binaria": minigioco per capire COME si converte, in
 * due direzioni. Il filo conduttore è lo stesso di tutto lo scenario: ogni
 * interruttore è una decisione tra 0 e 1.
 *
 *   - Dal numero al binario, modo GUIDATO: partendo dal valore più grande, per
 *     ciascun valore si decide SÌ/NO ("sta nel numero che rimane?"). Una
 *     risposta sbagliata non avanza e riceve una spiegazione neutra.
 *   - Dal numero al binario, modo LIBERO: si accendono gli interruttori fino a
 *     raggiungere il numero; somma e differenza sono sempre visibili.
 *   - Dal binario al numero: si toccano le cifre 1 per sommarne il valore; le
 *     cifre 0 non contano.
 *
 * NESSUN LIMITE MASSIMO DIDATTICO: il numero può essere qualunque intero
 * positivo (il solo tetto è tecnico, 16 cifre, oltre cui i Number di
 * JavaScript non sono esatti). Le posizioni sono almeno sei (32 … 1, come nei
 * fogli) e crescono quanto serve; le sequenze binarie digitabili arrivano a
 * 50 cifre. Il numero iniziale (37) e i valori casuali arrivano dal JSON.
 *
 * Lo stato (modalità, numero, risposte date, totale) è conservato in memoria
 * nell'istanza: cambiare sezione e tornare non lo azzera; reset() azzera
 * solo questa sezione.
 */

import { el, ICONS, makeButton } from "./binaryKit.js";
import { create as createCard } from "../components/Card.js";
import { create as createInput } from "../components/Input.js";
import { create as createButton } from "../components/Button.js";
import * as Model from "./binaryModel.js";

/** @param {{ data: object, announce: (text: string) => void }} config */
export function createConversion({ data, announce }) {
  const C = data.conversion;
  const G = data.game;
  const st = { mode: 0, sub: 0, num: C.startNumber, rem: C.startNumber, i: 0, on: [], feedback: null, free: [], bits: Model.toBinary(C.startBinary), counted: new Set(), total: 0, message: "" };
  const randomBetween = (max) => 1 + Math.floor(Math.random() * max);
  const cleanups = [];

  const modeButtons = C.modes.map((label, i) => {
    const button = makeButton(label, "secondary", () => { st.mode = i; render(); }, { pressed: i === 0 });
    button.element.classList.add("sl-disk-compare__scenario-button");
    return button;
  });
  const subButtons = C.sub.map((label, i) => makeButton(label, "secondary", () => { st.sub = i; render(); }, { pressed: i === 0 }));
  const modeRow = el("div", "sl-disk-compare__selector", undefined, modeButtons.map((b) => b.element), { role: "group", "aria-label": C.modesAria });
  const subRow = el("div", "sl-binary-code__row", undefined, subButtons.map((b) => b.element), { role: "group", "aria-label": C.subAria });
  const bodyA = el("div", "sl-binary-code__stack");
  const bodyB = el("div", "sl-binary-code__stack");
  const cardA = createCard({ content: [bodyA] });
  const cardB = createCard({ content: [bodyB] });
  [cardA, cardB].forEach((card) => card.element.classList.add("sl-binary-code__panel", "sl-binary-code__stack"));
  const restartButton = makeButton(data.labels.restartSection, "ghost", () => reset());
  const root = el("div", "sl-binary-code__stack", undefined, [modeRow, cardA.element, cardB.element, el("div", "sl-binary-code__row", undefined, [restartButton.element])]);

  /** Piccolo form "scegli tu": un campo di testo + bottone; onSubmit riceve il testo grezzo e restituisce un messaggio d'errore o null. */
  function chooseForm(label, buttonLabel, onSubmit) {
    const input = createInput({ type: "text", label });
    const field = input.element.querySelector("input");
    field.setAttribute("inputmode", "numeric");
    field.setAttribute("autocomplete", "off");
    const submit = createButton({ type: "submit", variant: "secondary", label: buttonLabel });
    const form = el("form", "sl-binary-code__row", undefined, [input.element, submit.element], { novalidate: "true" });
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      const error = onSubmit(field.value);
      if (error) { input.update({ error }); input.focus(); }
    });
    field.addEventListener("input", () => input.update({ error: undefined }));
    cleanups.push(input, submit);
    return form;
  }

  /* --- Dal numero al binario ------------------------------------------------- */
  const descending = () => Model.descendingWeights(st.num);

  function newNumber(value) {
    st.num = value;
    st.rem = value;
    st.i = 0;
    const ws = descending();
    st.on = ws.map(() => null);
    st.free = ws.map(() => false);
    st.feedback = null;
  }

  function answer(yes) {
    const ws = descending();
    const w = ws[st.i];
    const r = st.rem;
    const fits = w <= r;
    if (yes === fits) {
      if (yes) { st.on[st.i] = true; st.rem = r - w; st.feedback = { tone: "ok", text: Model.fill(C.okOn, { w, r, n: st.rem }) }; }
      else { st.on[st.i] = false; st.feedback = { tone: "ok", text: Model.fill(C.okOff, { w, r }) }; }
      st.i += 1;
      if (st.i >= ws.length) st.feedback = { tone: "ok", text: Model.fill(C.done, { n: st.num, bin: Model.toBinary(st.num, ws.length) }) };
    } else {
      st.feedback = { tone: "warn", text: Model.fill(yes ? C.badOn : C.badOff, { w, r }) };
    }
    render();
    announce(st.feedback.text);
  }

  const callout = (tone, text) => el("div", `sl-binary-code__callout sl-binary-code__callout--${tone}`, undefined, [tone === "ok" ? ICONS.ok() : tone === "warn" ? ICONS.warn() : ICONS.info(), el("p", "", text)], { role: "status" });

  function renderNumberToBinary() {
    const ws = descending();
    const free = st.sub === 1;
    const children = [
      el("div", "sl-binary-code__stack", undefined, [el("p", "sl-binary-code__sub", C.target), el("p", "sl-binary-code__target", String(st.num))]),
      subRow,
    ];
    const board = el("ul", "sl-binary-code__board", undefined, [], { "aria-label": C.boardAria });
    ws.forEach((w, i) => {
      if (free) {
        const on = Boolean(st.free[i]);
        const cell = el("button", "sl-binary-code__bcell", undefined, [el("span", "w", String(w)), el("span", "b", on ? "1" : "0")], {
          type: "button", role: "switch", "aria-checked": String(on), "aria-label": Model.fill(G.swAria, { w, s: on ? G.on : G.off }),
        });
        cell.dataset.on = String(on);
        cell.addEventListener("click", () => { st.free[i] = !st.free[i]; render(); });
        board.append(el("li", "", undefined, [cell]));
      } else {
        const value = st.on[i];
        const asking = st.i === i && st.i < ws.length;
        const cell = el("li", `sl-binary-code__bcell${value === false ? " is-off" : ""}${asking ? " is-ask" : ""}`, undefined, [el("span", "w", String(w)), el("span", "b", value === null ? "?" : value ? "1" : "0")]);
        if (value) cell.dataset.on = "true";
        board.append(cell);
      }
    });
    children.push(board);
    if (free) {
      const sum = Model.sum(st.free, ws);
      const diff = st.num - sum;
      const text = diff === 0 ? Model.fill(C.freeOk, { n: st.num, bin: Model.toBinary(st.num, ws.length) })
        : `${diff > 0 ? Model.fill(C.freeMiss, { d: diff }) : Model.fill(C.freeOver, { d: -diff })}. ${C.freeHint}`;
      children.push(el("p", "sl-binary-code__sum", Model.fill(C.freeSum, { s: sum })), callout(diff === 0 ? "ok" : "info", text));
    } else {
      const finished = st.i >= ws.length;
      children.push(el("p", "sl-binary-code__sub", `${C.remain}: ${st.rem}`));
      if (!finished) {
        children.push(
          el("p", "sl-binary-code__ask", Model.fill(C.askQ, { w: ws[st.i], r: st.rem })),
          el("div", "sl-binary-code__row", undefined, [makeButton(C.yes, "primary", () => answer(true)).element, makeButton(C.no, "secondary", () => answer(false)).element])
        );
      }
      if (st.feedback) children.push(callout(st.feedback.tone, st.feedback.text));
    }
    const form = chooseForm(C.ownNum, C.useNum, (raw) => {
      const parsed = Model.parseNumber(raw);
      if (!parsed.ok) return parsed.err === "digits" ? Model.fill(G.errTooBig, { digits: Model.MAX_DIGITS }) : G.errFormat;
      newNumber(parsed.value);
      render();
      return null;
    });
    children.push(el("div", "sl-binary-code__row", undefined, [makeButton(C.newNum, "secondary", () => { newNumber(randomBetween(C.randomMax)); render(); }).element]), form);
    bodyA.replaceChildren(...children);
  }

  /* --- Dal binario al numero ------------------------------------------------- */
  function newBits(bits) {
    st.bits = bits;
    st.counted = new Set();
    st.total = 0;
    st.message = "";
  }

  function renderBinaryToNumber() {
    const bits = st.bits;
    const ws = Model.weights(bits.length).reverse();
    const ones = [...bits].map((d, i) => (d === "1" ? ws[i] : null)).filter((v) => v !== null);
    const digits = el("div", "sl-binary-code__digits", undefined, [...bits].map((d, i) => {
      const w = ws[i];
      const counted = st.counted.has(i);
      const button = el("button", "sl-binary-code__dig", undefined, [el("span", "d", d), el("span", "w", String(w))], {
        type: "button", "aria-label": Model.fill(C.digitAria, { d, w }) + (counted ? C.digitCounted : ""),
      });
      button.dataset.counted = String(counted);
      button.addEventListener("click", () => {
        if (d === "0") st.message = C.binZero;
        else if (!counted) {
          st.counted.add(i);
          st.total += w;
          st.message = st.counted.size === ones.length
            ? Model.fill(C.binDone, { bin: bits, terms: ones.join(" + "), n: st.total })
            : Model.fill(C.binAdd, { w, t: st.total });
        }
        render();
        announce(st.message);
      });
      return button;
    }), { role: "group", "aria-label": C.digitsAria });
    const finished = st.counted.size === ones.length;
    const form = chooseForm(C.ownBin, C.useBin, (raw) => {
      const parsed = Model.parseBinary(raw);
      if (!parsed.ok) return parsed.err === "digits" ? Model.fill(C.errBinLong, { digits: Model.MAX_BINARY_DIGITS }) : C.errBin;
      newBits(parsed.bits);
      render();
      return null;
    });
    bodyB.replaceChildren(
      el("h2", "sl-disk-compare__card-title", C.binTitle),
      el("p", "sl-binary-code__sub", C.binHint),
      digits,
      el("p", "sl-binary-code__sum", `${C.totalLabel}: ${st.total}`),
      callout(finished ? "ok" : "info", st.message || C.binHint),
      el("div", "sl-binary-code__row", undefined, [makeButton(C.binNew, "secondary", () => { newBits(randomBetween(C.randomMax).toString(2)); render(); }).element]),
      form
    );
  }

  function render() {
    modeButtons.forEach((b, i) => b.update({ pressed: st.mode === i }));
    subButtons.forEach((b, i) => b.update({ pressed: st.sub === i }));
    cardA.element.hidden = st.mode !== 0;
    cardB.element.hidden = st.mode !== 1;
    cleanups.splice(0).forEach((c) => c.destroy());
    if (st.mode === 0) renderNumberToBinary(); else renderBinaryToNumber();
  }

  function reset() {
    st.mode = 0;
    st.sub = 0;
    newNumber(C.startNumber);
    newBits(Model.toBinary(C.startBinary));
    render();
  }
  reset();

  return {
    root,
    reset,
    activate() {},
    deactivate() {},
    destroy() { cleanups.splice(0).forEach((c) => c.destroy()); cardA.destroy(); cardB.destroy(); root.remove(); },
  };
}
