/**
 * displayKit.js
 * -----------------------------------------------------------------------
 * Piccoli strumenti condivisi dai passaggi dello scenario "display-pixels":
 * costruzione nodi (E), interpolazione/easing e il "kit" che avvolge una
 * run di animationTimeline.js. Ogni attesa/tween del kit lancia ABORT se
 * la run è stata interrotta (cambio passaggio, percorso o Rivedi): il
 * passaggio termina in modo pulito, senza essere segnato come completato.
 */

import { createElement } from "./dom.js";

export const ABORT = Symbol("display-abort");
export const lerp = (a, b, p) => a + (b - a) * p;
export const ease = (p) => (p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2);

/** createElement con classi separate da spazio (mai una stringa con spazi in classList.add). */
export function E(tag, classes, content, attrs) {
  const options = { classNames: String(classes || "").split(" ").filter(Boolean) };
  if (attrs) options.attrs = attrs;
  let children = content || [];
  if (typeof content === "string") {
    options.text = content;
    children = [];
  }
  return createElement(tag, options, children);
}

export function createKit(run, factor) {
  const guard = async (promise) => {
    if (!(await promise)) throw ABORT;
  };
  return {
    run,
    factor,
    guard,
    wait: (ms) => guard(run.wait(ms)),
    tween: (ms, onFrame) => guard(run.frames(ms, (p) => onFrame(ease(p)))),
    /** Attende un evento "sl:click"; se la run viene interrotta nel frattempo, lancia ABORT. */
    click: (element) =>
      new Promise((resolve, reject) => {
        const poll = setInterval(() => {
          if (!run.alive) {
            clearInterval(poll);
            reject(ABORT);
          }
        }, 100);
        element.addEventListener("sl:click", () => { clearInterval(poll); resolve(); }, { once: true });
      }),
  };
}
