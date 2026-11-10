/**
 * stateIcons.js
 * -----------------------------------------------------------------------
 * Icone dei controlli di scenario condivise da HDD vs SSD
 * (diskCompareRenderer.js, dove nacquero come funzioni locali) e da
 * "Dispositivi di input e output" (ioDevicesRenderer.js) — estratte al
 * secondo consumo reale, stesso principio di svg.js e settingsIcon.js.
 * Nessuno sprite (assets/icons/icons.svg ancora assente, debito noto).
 *
 *   buildInfoIcon()        cerchio con "i" (bottone Informazioni)
 *   buildStateIcon(kind)   "done" = spunta, altro = lucchetto (barra dei
 *                          passaggi: stato non affidato al solo colore)
 */

import { svgNode } from "./svg.js";

export function buildInfoIcon() {
  const svg = svgNode("svg", { viewBox: "0 0 24 24", fill: "none" });
  svg.appendChild(svgNode("circle", { cx: "12", cy: "12", r: "9", stroke: "currentColor", "stroke-width": "1.6", fill: "none" }));
  svg.appendChild(svgNode("path", { d: "M12 11v6M12 7.5v.5", stroke: "currentColor", "stroke-width": "1.8", "stroke-linecap": "round", fill: "none" }));
  return svg;
}

export function buildStateIcon(kind) {
  const svg = svgNode("svg", { viewBox: "0 0 24 24", fill: "none", "aria-hidden": "true" });
  const attrs = { stroke: "currentColor", "stroke-linecap": "round", "stroke-linejoin": "round", fill: "none" };
  if (kind === "done") {
    svg.appendChild(svgNode("path", { ...attrs, d: "M5 12l5 5 9-10", "stroke-width": "3" }));
  } else {
    svg.appendChild(svgNode("rect", { ...attrs, x: "5", y: "11", width: "14", height: "9", rx: "2", "stroke-width": "2.4" }));
    svg.appendChild(svgNode("path", { ...attrs, d: "M8 11V8a4 4 0 0 1 8 0v3", "stroke-width": "2.4" }));
  }
  return svg;
}
