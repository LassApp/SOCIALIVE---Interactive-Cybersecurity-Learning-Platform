/**
 * binaryRoom.js
 * -----------------------------------------------------------------------
 * Illustrazione SVG del passaggio 6 della Sezione 2 ("Perché ci serve"): un
 * personaggio di SPALLE davanti a un computer. Sullo schermo si alternano
 * cinque attività quotidiane — messaggio, videogioco, videochiamata, visita a
 * un sito, acquisto online — e ognuna, finita l'azione, si trasforma in una
 * sequenza binaria. La sequenza è un velo semitrasparente sopra l'intera
 * stanza: scena e personaggio restano intravisti sotto, come richiesto.
 *
 * Contenuti (nomi dell'app di messaggi, del negozio, prezzi, testi) arrivano
 * da data.room; coerenti con gli scenari esistenti ("Chiacchierio" di
 * Dispositivi di input e output, "NegozioSport" e banner cookie di Cookie).
 *
 * Nella scena del messaggio le cifre sono il VERO codice ASCII del testo
 * inviato (8 bit per carattere, una riga per lettera); nelle altre quattro
 * sono cifre dimostrative generate da un seme fisso (stesse ad ogni visione).
 *
 * Contrasto del velo: il testo delle cifre (text-primary / text-secondary) è
 * stato verificato nel caso peggiore con velo all'88% di bg-surface sopra la
 * scena più chiara/scura: 13,5:1 Light e 11,2:1 Dark per text-primary; 4,84:1
 * e 5,23:1 per text-secondary (le cifre 0).
 */

import { sv } from "./binaryKit.js";
import { fill } from "./binaryModel.js";

const text = (x, y, cls, content, attrs = {}) => {
  const node = sv("text", { x, y, class: cls, ...attrs });
  node.textContent = content;
  return node;
};
const rect = (x, y, w, h, cls, rx = 0, extra = {}) => sv("rect", { x, y, width: w, height: h, rx, class: cls, ...extra });
const circle = (cx, cy, r, cls, extra = {}) => sv("circle", { cx, cy, r, class: cls, ...extra });
/** Ogni scena vive nelle coordinate dello schermo (origine in 76,26) e viene ritagliata sul suo bordo. */
const scene = (children) => sv("g", { class: "sl-binary-code__scn", transform: "translate(76 26)", "clip-path": "url(#sl-binary-code__scr-clip)" }, children);

/** Generatore pseudo-casuale con seme (mulberry32): le cifre dimostrative sono sempre le stesse. */
function seeded(seed) {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * @param {{ room: object, pauseMs: number, ariaLabel: string }} config
 * @returns {{ svg: SVGElement, play: (run: object, setCaption: (text: string) => void, captions: string[]) => Promise<boolean>, reset: () => void }}
 */
export function createRoom({ room: R, pauseMs, ariaLabel }) {
  /* messaggio */
  const typed = text(24, 165, "tx", "");
  const outgoing = sv("g", { class: "sl-binary-code__fadein" }, [rect(170, 80, 146, 28, "bubble-out", 10), text(184, 99, "inv", R.chatOutgoing)]);
  const chat = scene([
    rect(0, 0, 328, 26, "cta"), text(12, 17, "inv", R.chatApp), text(316, 17, "inv", R.chatContact, { "text-anchor": "end" }),
    rect(12, 40, 170, 28, "bubble-in", 10), text(24, 59, "tx", R.chatIncoming), outgoing,
    rect(10, 146, 278, 28, "field", 14), typed, circle(304, 160, 14, "cta"),
    sv("path", { d: "M298 160h12m-5-5l5 5-5 5", stroke: "#fff", "stroke-width": "2", fill: "none", "stroke-linecap": "round" }),
  ]);

  /* videogioco */
  const hero = sv("g", { class: "hop" }, [rect(60, 112, 24, 28, "hero-g", 4), rect(68, 120, 4, 4, "sky"), rect(76, 120, 4, 4, "sky")]);
  const game = scene([
    rect(0, 0, 328, 182, "sky"), rect(0, 140, 328, 42, "gnd"), rect(170, 118, 90, 10, "gnd"), text(12, 18, "gtx", R.gameScore),
    circle(150, 100, 7, "coin"), circle(205, 98, 7, "coin"), circle(250, 104, 7, "coin"), hero,
  ]);

  /* videochiamata */
  const tileA = rect(12, 34, 148, 110, "tile", 8);
  const tileB = rect(168, 34, 148, 110, "tile", 8);
  const call = scene([
    rect(0, 0, 328, 182, "scr"), text(12, 20, "tx2", R.callStatus), tileA, tileB,
    circle(86, 80, 24, "face"), sv("path", { d: "M44 144c0-26 20-36 42-36s42 10 42 36z", class: "face" }),
    circle(242, 80, 24, "face"), sv("path", { d: "M200 144c0-26 20-36 42-36s42 10 42 36z", class: "face" }),
    rect(96, 150, 136, 26, "field", 13), circle(124, 163, 9, "tile"), circle(164, 163, 9, "tile"), circle(204, 163, 9, "btn-red"),
  ]);

  /* sito con banner dei cookie */
  const accept = rect(236, 148, 70, 22, "cta", 6);
  const banner = sv("g", { class: "sl-binary-code__fadeout" }, [rect(10, 140, 308, 38, "tile", 8), text(20, 163, "tx", R.cookieText), accept, text(271, 163, "inv", R.cookieAccept, { "text-anchor": "middle" })]);
  const site = scene([
    rect(0, 0, 328, 182, "scr"), rect(8, 4, 312, 18, "field", 9), text(18, 17, "tx2", R.siteUrl),
    rect(12, 34, 304, 56, "hero", 6), rect(24, 46, 140, 10, "bubble-in", 4), rect(24, 64, 100, 8, "bubble-in", 4),
    rect(12, 100, 96, 30, "tile", 6), rect(116, 100, 96, 30, "tile", 6), rect(220, 100, 96, 30, "tile", 6), banner,
  ]);

  /* acquisto online */
  const cartText = text(316, 17, "inv", fill(R.cartLabel, { n: 0 }), { "text-anchor": "end" });
  const addButton = rect(20, 128, 80, 22, "cta", 6);
  const shop = scene([
    rect(0, 0, 328, 182, "scr"), rect(0, 0, 328, 26, "cta"), text(12, 17, "inv", R.shopName), cartText,
    ...R.products.map((product, i) => sv("g", {}, [
      rect(12 + i * 106, 36, 98, 120, "prod", 8), rect(20 + i * 106, 44, 82, 50, "hero", 6),
      text(22 + i * 106, 108, "tx", product.name), text(22 + i * 106, 122, "tx2", product.price),
    ])),
    addButton, text(60, 143, "inv", R.addLabel, { "text-anchor": "middle" }),
  ]);
  const scenes = [chat, game, call, site, shop];

  /* personaggio di spalle */
  const person = sv("g", {}, [
    sv("path", { d: "M120 320C120 282 172 268 240 268s120 14 120 52z", class: "body" }),
    rect(226, 240, 28, 34, "skin"), circle(240, 232, 32, "hair"),
  ]);

  /* velo binario sopra tutta la stanza: più opaco dove ci sono le cifre, più leggero sul personaggio */
  const bits = sv("g", { class: "sl-binary-code__bits" });
  function rowsFor(index) {
    if (index === 0) return [...R.chatOutgoing].map((c) => ({ bits: c.charCodeAt(0).toString(2).padStart(8, "0"), label: c, x: 130 }));
    const random = seeded(index * 97 + 5);
    return Array.from({ length: 10 }, () => ({ bits: Array.from({ length: 28 }, () => (random() > 0.5 ? "1" : "0")).join(""), x: 24 }));
  }
  function setBits(index) {
    bits.replaceChildren(rect(0, 0, 480, 232, "veil"), rect(0, 232, 480, 88, "veil lo"));
    const step = index === 0 ? 25 : 21;
    const y0 = index === 0 ? 40 : 32;
    rowsFor(index).forEach((row, k) => {
      const line = sv("text", { x: row.x, y: y0 + k * step, class: "row" });
      [...row.bits].forEach((b) => {
        const digit = sv("tspan", b === "1" ? { class: "o" } : {});
        digit.textContent = b;
        line.appendChild(digit);
      });
      bits.appendChild(line);
      if (row.label) bits.appendChild(text(330, y0 + k * step, "row lab", `← ${row.label}`));
    });
  }

  const svgElement = sv("svg", { viewBox: "0 0 480 320", class: "sl-binary-code__room", role: "img", "aria-label": ariaLabel }, [
    sv("defs", {}, [sv("clipPath", { id: "sl-binary-code__scr-clip" }, [rect(0, 0, 328, 182, "")])]),
    rect(0, 0, 480, 320, "wall"), rect(0, 232, 480, 88, "desk"),
    rect(64, 14, 352, 206, "bez", 10), rect(76, 26, 328, 182, "scr"),
    rect(222, 220, 36, 14, "bez"), rect(188, 232, 104, 6, "bez", 3),
    ...scenes, person, bits,
  ]);

  const actions = [
    async (run) => {
      for (const c of R.chatOutgoing) { typed.textContent += c; if (!(await run.wait(150))) return false; }
      if (!(await run.wait(400))) return false;
      typed.textContent = "";
      outgoing.classList.add("is-in");
      return run.wait(800);
    },
    (run) => run.wait(2600),
    async (run) => {
      for (let k = 0; k < 3; k += 1) {
        tileA.classList.toggle("spk", k % 2 === 0);
        tileB.classList.toggle("spk", k % 2 === 1);
        if (!(await run.wait(850))) return false;
      }
      return true;
    },
    async (run) => {
      accept.classList.add("pls");
      if (!(await run.wait(1500))) return false;
      banner.classList.add("is-out");
      return run.wait(900);
    },
    async (run) => {
      addButton.classList.add("pls");
      if (!(await run.wait(1300))) return false;
      cartText.textContent = fill(R.cartLabel, { n: 1 });
      return run.wait(1300);
    },
  ];

  function reset() {
    scenes.forEach((g) => g.classList.remove("is-in"));
    bits.classList.remove("is-in");
    typed.textContent = "";
    outgoing.classList.remove("is-in");
    banner.classList.remove("is-out");
    cartText.textContent = fill(R.cartLabel, { n: 0 });
    [accept, addButton, tileA, tileB].forEach((n) => n.classList.remove("pls", "spk"));
    hero.classList.remove("sl-binary-code__hop");
  }

  /**
   * Riproduce le cinque scene. Dopo la comparsa della sequenza binaria attende
   * pauseMs (5 secondi a velocità 1x) prima di passare alla scena successiva;
   * la velocità dell'ingranaggio scala anche questa attesa.
   */
  async function play(run, setCaption, captions) {
    for (let i = 0; i < scenes.length; i += 1) {
      if (i > 0) { bits.classList.remove("is-in"); if (!(await run.wait(700))) return false; }
      reset();
      scenes[i].classList.add("is-in");
      if (i === 1) hero.classList.add("sl-binary-code__hop");
      setCaption(captions[i]);
      if (!(await run.wait(900))) return false;
      if (!(await actions[i](run))) return false;
      setBits(i);
      bits.classList.add("is-in");
      for (const row of bits.querySelectorAll(".row")) { row.classList.add("is-in"); if (!(await run.wait(70))) return false; }
      if (i < scenes.length - 1 && !(await run.wait(pauseMs))) return false;
    }
    return true;
  }

  return { svg: svgElement, play, reset };
}
