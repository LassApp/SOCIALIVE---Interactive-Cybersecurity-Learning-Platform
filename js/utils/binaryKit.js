/**
 * binaryKit.js
 * -----------------------------------------------------------------------
 * Strumenti condivisi dalle quattro sezioni dello scenario "Codice binario"
 * (binaryGame, binaryLesson, binaryConversion): costruzione nodi, icone
 * inline e interruttore binario. Estratto subito perché ha già tre consumer
 * reali nello stesso intervento (stesso criterio di svg.js, displayKit.js).
 *
 * L'interruttore binario non riusa ThemeSwitch: ThemeSwitch è legato al
 * servizio del tema e non mostra cifra e testo di stato. Qui lo stato è
 * sempre comunicato con quattro segnali insieme — posizione della levetta,
 * cifra 0/1, testo ON/OFF, icona — mai il solo colore (WCAG 1.4.1).
 */

import { createElement } from "./dom.js";
import { svgNode } from "./svg.js";
import { create as createButton } from "../components/Button.js";

/** createElement con classi separate da spazio, testo opzionale e figli. */
export function el(tag, classes = "", text, children = [], attrs) {
  return createElement(tag, { classNames: String(classes).split(" ").filter(Boolean), text, attrs }, children);
}

/** Nodo SVG con figli. */
export function sv(tag, attrs = {}, children = []) {
  const node = svgNode(tag, attrs);
  children.forEach((child) => child && node.appendChild(child));
  return node;
}

const ICON_BASE = { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", "stroke-linecap": "round", "stroke-linejoin": "round", "aria-hidden": "true" };
export const ICONS = {
  ok: () => sv("svg", { ...ICON_BASE, "stroke-width": "2.4" }, [sv("path", { d: "M5 12l5 5 9-10" })]),
  no: () => sv("svg", { ...ICON_BASE, "stroke-width": "2.4" }, [sv("path", { d: "M6 6l12 12M18 6L6 18" })]),
  dash: () => sv("svg", { ...ICON_BASE, "stroke-width": "2.4" }, [sv("path", { d: "M7 12h10" })]),
  warn: () => sv("svg", { ...ICON_BASE, "stroke-width": "2" }, [sv("path", { d: "M12 3l10 18H2z" }), sv("path", { d: "M12 10v5M12 18v.5" })]),
  info: () => sv("svg", { ...ICON_BASE, "stroke-width": "2" }, [sv("circle", { cx: "12", cy: "12", r: "9" }), sv("path", { d: "M12 11v6M12 7.5v.5" })]),
};

/** Bottone del Design System con gestore di "sl:click". */
export function makeButton(label, variant = "secondary", onClick, extra = {}) {
  const button = createButton({ variant, label, ...extra });
  if (onClick) button.element.addEventListener("sl:click", onClick);
  return button;
}

/**
 * Interruttore binario. interactive=true → <button role="switch">;
 * altrimenti è solo una rappresentazione (aria-hidden).
 * @param {{ weight: number, on?: boolean, interactive?: boolean, small?: boolean,
 *   labels: { on: string, off: string, swAria: string }, onToggle?: (on: boolean) => void }} options
 * @returns {{ element: HTMLElement, set: (on: boolean) => void, readonly on: boolean }}
 */
export function createBinarySwitch({ weight, on = false, interactive = true, small = false, labels, onToggle }) {
  const track = el("span", "sl-binary-code__sw-track", undefined, [el("span", "sl-binary-code__sw-thumb")]);
  const bit = el("span", "sl-binary-code__sw-bit");
  const state = el("span", "sl-binary-code__sw-lbl");
  const classes = `sl-binary-code__sw${small ? " sl-binary-code__sw--sm" : ""}${interactive ? "" : " sl-binary-code__sw--static"}`;
  const element = interactive
    ? el("button", classes, undefined, [track, bit, state], { type: "button", role: "switch" })
    : el("span", classes, undefined, [track, bit, state], { "aria-hidden": "true" });
  const api = {
    element,
    isOn: on,
    get on() { return api.isOn; },
    set(value) {
      api.isOn = Boolean(value);
      element.dataset.on = String(api.isOn);
      bit.textContent = api.isOn ? "1" : "0";
      state.replaceChildren(api.isOn ? ICONS.ok() : ICONS.dash(), document.createTextNode(api.isOn ? labels.on : labels.off));
      if (interactive) {
        element.setAttribute("aria-checked", String(api.isOn));
        element.setAttribute("aria-label", labels.swAria.replace("{w}", weight).replace("{s}", api.isOn ? labels.on : labels.off));
      }
    },
  };
  if (interactive) {
    element.addEventListener("click", () => {
      api.set(!api.isOn);
      if (onToggle) onToggle(api.isOn);
    });
  }
  api.set(on);
  return api;
}
