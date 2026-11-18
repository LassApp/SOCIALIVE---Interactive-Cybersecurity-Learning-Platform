/**
 * safeView.js
 * -----------------------------------------------------------------------
 * Cassaforte SVG (metafora visiva della cifratura TLS) usata dallo
 * scenario "HTTP vs HTTPS". Disegnata in un'unità di 100×100 centrata
 * nell'origine: il consumatore la posiziona e la scala con un transform
 * sul gruppo restituito. Le facce superiore e laterale simulano la
 * profondità 3D; la porta ruota attorno al bordo sinistro (scaleX) per
 * aprirsi e lascia vedere l'interno, dove il consumatore può inserire il
 * proprio contenuto con insertBeforeDoor() (es. il pacchetto numerato).
 *
 * I colori sono classi (sl-safe__*) definite nel CSS dello scenario: la
 * cassaforte è un oggetto fisico con colori fissi uguali nei due temi.
 * Una cassaforte è solo una METAFORA: non descrive TLS alla lettera.
 *
 * Interfaccia: create(props) → { element, setDoor(openness 0..1),
 * setGlow(v), setLabel(text), setBackOpacity(o), setDoorOpacity(o),
 * insertBeforeDoor(node), destroy() }
 *
 * Props:
 *   - accent {string} colore (CSS) della fascia in cima alla porta
 */

import { svgNode } from "./svg.js";

export function create(props = {}) {
  const element = svgNode("g", { class: "sl-safe" });
  const back = svgNode("g", {});
  const doorGroup = svgNode("g", {});
  const door = svgNode("g", {});
  element.append(back, doorGroup);
  doorGroup.appendChild(door);

  const add = (parent, tag, attrs, cls) => parent.appendChild(svgNode(tag, { ...attrs, class: cls }));

  add(back, "rect", { x: -50, y: -50, width: 100, height: 100, rx: 10 }, "sl-safe__body");
  add(back, "polygon", { points: "-50,-50 -38,-62 62,-62 50,-50" }, "sl-safe__top");
  add(back, "polygon", { points: "50,-50 62,-62 62,38 50,50" }, "sl-safe__side");
  add(back, "rect", { x: -42, y: -42, width: 84, height: 84, rx: 6 }, "sl-safe__inside");
  const glow = add(back, "rect", { x: -42, y: -42, width: 84, height: 84, rx: 6, opacity: 0 }, "sl-safe__glow");

  add(door, "rect", { x: -42, y: -42, width: 84, height: 84, rx: 6 }, "sl-safe__door");
  const band = add(door, "rect", { x: -42, y: -42, width: 84, height: 14, rx: 6 }, "sl-safe__band");
  if (props.accent) band.style.fill = props.accent;
  add(door, "circle", { cx: 8, cy: 6, r: 16 }, "sl-safe__dial");
  add(door, "line", { x1: 8, y1: -4, x2: 8, y2: 6 }, "sl-safe__tick");
  add(door, "rect", { x: -34, y: 0, width: 6, height: 22, rx: 3 }, "sl-safe__handle");
  const label = add(door, "text", { x: -12, y: -12, "text-anchor": "middle" }, "sl-safe__label");

  /** @param {number} openness 0 = chiusa, 1 = aperta (porta quasi di taglio) */
  function setDoor(openness) {
    const scale = 1 - 0.85 * Math.min(1, Math.max(0, openness));
    door.setAttribute("transform", `translate(-42 0) scale(${scale} 1) translate(42 0)`);
  }
  setDoor(0);

  return {
    element,
    setDoor,
    setGlow(value) {
      glow.setAttribute("opacity", String(value * 0.9));
    },
    setLabel(text) {
      label.textContent = text;
    },
    setBackOpacity(opacity) {
      back.style.opacity = String(opacity);
    },
    setDoorOpacity(opacity) {
      doorGroup.style.opacity = String(opacity);
    },
    /** Inserisce un nodo tra l'interno e la porta (visibile solo a porta aperta). */
    insertBeforeDoor(node) {
      element.insertBefore(node, doorGroup);
    },
    destroy() {
      element.remove();
    },
  };
}
