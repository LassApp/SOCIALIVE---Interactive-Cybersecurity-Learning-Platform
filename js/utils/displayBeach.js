/**
 * displayBeach.js
 * -----------------------------------------------------------------------
 * Immagine master condivisa dai tre percorsi (assets/scenarios/monitor-pixel/
 * beach.svg, 21:9). Carica il file UNA volta, ne inietta il contenuto come
 * <symbol id="sl-dp-beach"> (usato dalle scene SVG via <use>) e fornisce
 * rasterizzazioni a risoluzione scelta per i canvas del percorso "Pixel".
 * Le versioni 16:9 e 4:3 NON sono file diversi: sono ritagli (viewBox) della
 * stessa master, così la scena resta identica ovunque.
 */

import { SYMBOL_ID } from "./displayScene.js";

const SVG_NS = "http://www.w3.org/2000/svg";

export async function loadBeach(beach) {
  const response = await fetch(beach.src);
  if (!response.ok) throw new Error(`displayBeach: HTTP ${response.status} su ${beach.src}`);
  const text = await response.text();
  const inner = text.slice(text.indexOf(">", text.indexOf("<svg")) + 1, text.lastIndexOf("</svg>"));

  const holder = document.createElementNS(SVG_NS, "svg");
  holder.setAttribute("width", "0");
  holder.setAttribute("height", "0");
  holder.setAttribute("aria-hidden", "true");
  holder.style.position = "absolute";
  const symbol = document.createElementNS(SVG_NS, "symbol");
  symbol.id = SYMBOL_ID;
  symbol.setAttribute("viewBox", `0 0 ${beach.width} ${beach.height}`);
  const parsed = new DOMParser().parseFromString(`<svg xmlns="${SVG_NS}">${inner}</svg>`, "image/svg+xml");
  Array.from(parsed.documentElement.childNodes).forEach((node) => symbol.appendChild(document.importNode(node, true)));
  holder.appendChild(symbol);

  const cache = new Map();
  /** Rasterizza la variante (ritaglio) alla risoluzione pw×ph. */
  function raster(variantId, pw, ph) {
    const key = `${variantId}:${pw}x${ph}`;
    if (!cache.has(key)) {
      const v = beach.variants[variantId];
      const svg = `<svg xmlns="${SVG_NS}" width="${pw}" height="${ph}" viewBox="${v.x0} 0 ${v.w} ${beach.height}">${inner}</svg>`;
      const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
      cache.set(key, new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
        img.onerror = reject;
        img.src = url;
      }));
    }
    return cache.get(key);
  }
  return { holder, raster };
}
