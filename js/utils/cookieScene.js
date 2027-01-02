/**
 * cookieScene.js
 * -----------------------------------------------------------------------
 * Scena 4D dello scenario "Cookie" (area Reti): costruisce gli attori
 * (utente, browser, memoria del browser, server, post-it, pacchetti) e li
 * disegna a partire da uno STATO calcolato da cookieModel.js. Non conosce
 * passaggi, controlli o percorsi: espone solo render(state).
 *
 * PERCHÉ ATTORI HTML IN 3D (e non SVG piatto come HTTP vs HTTPS): i testi
 * dei post-it e delle pagine devono restare leggibili, e la profondità
 * serve a far "galleggiare" il post-it sopra il piano di lavoro. Ogni
 * attore è un <div> posizionato con translate3d dentro un contenitore
 * `preserve-3d`; la camera è UNA trasformazione del contenitore
 * (translate + rotateX/rotateY + scale): zoom e parallasse nascono da lì.
 * Le linee dei collegamenti sono un SVG sul piano z=0; i post-it
 * (z 40–90) si spostano rispetto ad esse quando la camera ruota.
 *
 * RIUSO: createTesseractView/idlePose (tesseratto = i dati nelle richieste
 * e nelle risposte, come negli altri scenari Reti), svgNode, createElement.
 *
 * SICUREZZA: tutti i testi arrivano da cookie.json e vengono inseriti con
 * textContent — mai innerHTML.
 *
 * Interfaccia: createCookieScene({ config, onInspect }) →
 *   { element, render(state), resize(), destroy() }
 */

import * as animClock from "./animationClock.js";
import { createElement, clearChildren } from "../utils/dom.js";
import { svgNode } from "../utils/svg.js";
import { idlePose } from "../utils/tesseract.js";
import { createTesseractView } from "../utils/tesseractView.js";
import { WORLD } from "../utils/cookieModel.js";

const C = "sl-cookie";
const PACKET_COLORS = ["primary", "success", "warning", "error"].map((name) => `var(--sl-color-${name}-500)`);
const el = (tag, classNames, text) => createElement(tag, { classNames, ...(text !== undefined ? { text } : {}) });

// Icone dei post-it, costruite con svgNode (nessuno sprite nel progetto).
const ICONS = {
  home: [["path", { d: "M3 11l9-8 9 8v9H3z" }]],
  megaphone: [
    ["path", { d: "M3 10v4h4l8 5V5L7 10z" }],
    ["path", { d: "M19 9a4 4 0 010 6" }],
  ],
  clock: [
    ["circle", { cx: "12", cy: "12", r: "9" }],
    ["path", { d: "M12 7v5l3 2" }],
  ],
};
function buildIcon(name) {
  const svg = svgNode("svg", { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", "stroke-width": "2", "stroke-linejoin": "round", "aria-hidden": "true" });
  (ICONS[name] || []).forEach(([tag, attrs]) => svg.appendChild(svgNode(tag, attrs)));
  return svg;
}

// --- Pagine mostrate dentro la finestra del browser (blocchi da cookie.json) -------
function buildScreenBlock(block) {
  switch (block.k) {
    case "site": {
      const chips = el("span", [`${C}__chips`]);
      (block.chips || []).forEach((text) => chips.appendChild(el("span", [`${C}__chip`], text)));
      return createElement("div", { classNames: [`${C}__site`] }, [el("span", [], block.brand), chips]);
    }
    case "field":
      return el("div", [`${C}__field`], block.text);
    case "button":
      return el("div", [`${C}__btn`], block.text);
    case "bars":
      return createElement("div", { classNames: [`${C}__bars`] }, Array.from({ length: block.n }, (_, i) => {
        const bar = el("div", [`${C}__bar`]);
        bar.style.width = `${90 - i * 12}%`;
        return bar;
      }));
    case "prod":
      return createElement("div", { classNames: [`${C}__prod`] }, [
        el("div", [`${C}__img`]),
        createElement("div", {}, [el("b", [], block.title), (() => { const b = el("div", [`${C}__bar`]); b.style.width = "60%"; return b; })()]),
      ]);
    case "ad": {
      const ad = createElement("div", { classNames: [`${C}__ad`] }, [el("small", [], block.label), el("b", [], block.title)]);
      if (block.text) ad.appendChild(el("span", [], block.text));
      return ad;
    }
    case "note":
      return el("div", [`${C}__note`], block.text);
    case "banner": {
      const buttons = createElement(
        "div",
        { classNames: [`${C}__banner-actions`] },
        (block.buttons || []).map((b) => el("span", [`${C}__btn`, ...(b.secondary ? [`${C}__btn--secondary`] : [])], b.text))
      );
      return createElement("div", { classNames: [`${C}__banner`] }, [el("b", [], block.title), el("span", [], block.text), buttons]);
    }
    default:
      return el("div", [`${C}__text`, ...(block.bold ? [`${C}__text--bold`] : [])], block.text);
  }
}

function buildScreen(blocks) {
  return createElement("div", { classNames: [`${C}__page`] }, blocks.map(buildScreenBlock));
}

// --- Attori ----------------------------------------------------------------------------
function buildActorContent(def, ctx) {
  switch (def.kind) {
    case "user": {
      const svg = svgNode("svg", { viewBox: "0 0 64 64", width: "64", height: "64", fill: "none", stroke: "currentColor", "stroke-width": "3", "aria-hidden": "true" });
      svg.appendChild(svgNode("circle", { cx: "32", cy: "20", r: "11" }));
      svg.appendChild(svgNode("path", { d: "M10 58c2-16 14-22 22-22s20 6 22 22z" }));
      return createElement("div", { classNames: [`${C}__user`] }, [svg, el("span", [], def.label)]);
    }
    case "browser": {
      ctx.url = el("div", [`${C}__url`]);
      ctx.pageHold = createElement("div", { classNames: [`${C}__page-hold`] });
      const dots = createElement("div", { classNames: [`${C}__dots`], attrs: { "aria-hidden": "true" } }, [
        el("i", [`${C}__dot`]), el("i", [`${C}__dot`]), el("i", [`${C}__dot`]),
      ]);
      return createElement("div", { classNames: [`${C}__bw`] }, [createElement("div", { classNames: [`${C}__bw-top`] }, [dots, ctx.url]), ctx.pageHold]);
    }
    case "shelf":
      return createElement("div", { classNames: [`${C}__shelf`] }, [el("b", [], def.title), el("small", [], ` ${def.hint}`)]);
    case "slot":
      return el("div", [`${C}__slot`], def.label);
    case "server":
      return createElement("div", { classNames: [`${C}__srv`, ...(def.tone === "ad" ? [`${C}__srv--ad`] : [])] }, [
        createElement("b", {}, [el("span", [], def.title), el("span", [`${C}__tag`, `${C}__tag--${def.tone}`], def.tag)]),
        el("small", [], def.domain),
        el("div", [`${C}__slab`]),
        el("div", [`${C}__slab`]),
      ]);
    case "card": {
      const card = createElement("div", { classNames: [`${C}__arch`] }, [el("b", [], def.title)]);
      if (def.hint) card.appendChild(el("small", [], def.hint));
      if (def.height) card.style.height = `${def.height}px`;
      return card;
    }
    case "row":
      return createElement("div", { classNames: [`${C}__row`, ...(def.tone === "ad" ? [`${C}__row--ad`] : [])] }, [el("code", [], def.code), document.createTextNode(def.text)]);
    case "label":
      return el("div", [`${C}__own`], def.text);
    case "postit": {
      const tone = { site: "", ad: `${C}__pi--ad`, session: `${C}__pi--session` }[def.tone] || "";
      const node = createElement(def.inspect ? "button" : "div", { classNames: [`${C}__pi`, ...(tone ? [tone] : []), ...(def.copy ? [`${C}__pi--copy`] : [])] });
      node.appendChild(createElement("b", {}, [buildIcon(def.icon), document.createTextNode(def.head)]));
      def.lines.forEach((line) => node.appendChild(el("span", [], line)));
      if (def.inspect) {
        node.type = "button";
        node.setAttribute("aria-label", `${ctx.inspectLabel}: ${def.head}`);
        node.addEventListener("click", () => ctx.onInspect(def.id));
      }
      return node;
    }
    case "packet": {
      const svg = svgNode("svg", { viewBox: "0 0 200 200", "aria-hidden": "true" });
      const view = createTesseractView({ parent: svg, colors: PACKET_COLORS, className: `${C}__pk` });
      ctx.packets[def.id] = view;
      return createElement("div", { classNames: [`${C}__packet`] }, [svg, el("span", [`${C}__packet-label`], def.label)]);
    }
    default: // tag
      ctx.tagNode = el("div", [`${C}__rqtag`]);
      return ctx.tagNode;
  }
}

export function createCookieScene({ config, onInspect, inspectLabel = "Mostra il contenuto" }) {
  const ctx = { packets: {}, onInspect, inspectLabel };
  const actors = {};
  let lastScreen = null;
  let current = null;
  let frameId = 0;
  let destroyed = false;
  const poseStart = animClock.now();

  const cam = el("div", [`${C}__cam`]);
  const scaler = createElement("div", { classNames: [`${C}__scaler`] }, [cam]);
  const veil = el("div", [`${C}__veil`]);
  const clockHands = [svgNode("line", { x1: "60", y1: "60", x2: "60", y2: "22", class: `${C}__hand` }), svgNode("line", { x1: "60", y1: "60", x2: "60", y2: "34", class: `${C}__hand`, "stroke-width": "3" })];
  const clockSvg = svgNode("svg", { viewBox: "0 0 120 120", fill: "none", stroke: "currentColor", "stroke-width": "5", "aria-hidden": "true" });
  clockSvg.appendChild(svgNode("circle", { cx: "60", cy: "60", r: "52" }));
  clockHands.forEach((hand) => clockSvg.appendChild(hand));
  const clock = createElement("div", { classNames: [`${C}__clock`], attrs: { "aria-hidden": "true" } }, [clockSvg, el("span", [], config.clock?.text || "")]);
  const element = createElement("div", { classNames: [`${C}__view`], attrs: { role: "img" } }, [scaler, veil, clock]);

  // Linee dei collegamenti (piano z=0)
  const linksSvg = svgNode("svg", { class: `${C}__links`, viewBox: `0 0 ${WORLD.width} ${WORLD.height}`, "aria-hidden": "true" });
  cam.appendChild(linksSvg);
  const linkNodes = {};
  config.links.forEach((link) => {
    const path = svgNode("path", { d: link.d, class: `${C}__link ${C}__link--${link.tone}` });
    linkNodes[link.id] = { path, owner: link.owner };
    linksSvg.appendChild(path);
  });
  const linkLabel = svgNode("text", { x: String(config.linkLabel.x), y: String(config.linkLabel.y), "text-anchor": "end", class: `${C}__link-label` });
  linkLabel.textContent = config.linkLabel.text;
  linksSvg.appendChild(linkLabel);

  config.actors.forEach((def) => {
    const holder = createElement("div", { classNames: [`${C}__a`], dataset: { actor: def.id } }, [buildActorContent(def, ctx)]);
    cam.appendChild(holder);
    actors[def.id] = holder;
  });

  function render(state) {
    current = state;
    Object.entries(state.el).forEach(([id, v]) => {
      const node = actors[id];
      node.style.visibility = v.op > 0.01 ? "visible" : "hidden";
      node.style.opacity = String(v.op);
      node.style.transform = `translate3d(${v.x}px,${v.y}px,${v.z}px) rotateY(${v.ry}deg) rotateZ(${v.rz}deg) scale(${v.s})`;
      node.classList.toggle(`${C}__a--hl`, state.hl.includes(id));
    });
    const c = state.camera;
    cam.style.transform = `translate3d(${WORLD.center.x}px,${WORLD.center.y}px,0) rotateX(${c.rx}deg) rotateY(${c.ry}deg) scale(${c.zoom}) translate3d(${-c.cx}px,${-c.cy}px,0)`;
    if (state.screen !== lastScreen) {
      lastScreen = state.screen;
      clearChildren(ctx.pageHold);
      ctx.pageHold.appendChild(buildScreen(config.screens[state.screen]));
    }
    ctx.url.textContent = state.url || "\u00a0";
    ctx.tagNode.textContent = state.tag;
    Object.entries(linkNodes).forEach(([id, { path, owner }]) => {
      const active = state.links.includes(id);
      path.classList.toggle(`${C}__link--on`, active);
      path.style.display = (owner ? state.el[owner].op > 0.01 : active) ? "" : "none";
    });
    linkLabel.style.opacity = state.links.includes(config.linkLabel.show) ? "1" : "0";
    veil.style.opacity = String(state.veil);
    clock.style.opacity = String(state.clock);
    clockHands[0].style.transform = `rotate(${state.clockT * 720}deg)`;
    clockHands[1].style.transform = `rotate(${state.clockT * 60}deg)`;
  }

  // Il tesseratto ruota di continuo (come negli altri scenari Reti) finché è visibile.
  function loop() {
    if (destroyed) return;
    if (current) {
      Object.entries(ctx.packets).forEach(([id, view]) => {
        if (current.el[id].op > 0.01) view.render(idlePose(animClock.now() - poseStart), 0, [1, 1, 1, 1]);
      });
    }
    frameId = animClock.frame(loop);
  }
  frameId = animClock.frame(loop);

  function resize() {
    const width = element.clientWidth;
    if (width) scaler.style.transform = `scale(${width / WORLD.width})`;
  }
  const observer = typeof ResizeObserver === "function" ? new ResizeObserver(resize) : null;
  if (observer) observer.observe(element);
  window.addEventListener("resize", resize);

  function destroy() {
    destroyed = true;
    animClock.cancelFrame(frameId);
    if (observer) observer.disconnect();
    window.removeEventListener("resize", resize);
    element.remove();
  }

  return { element, render, resize, destroy };
}
