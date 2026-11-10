/**
 * tesseractView.js
 * -----------------------------------------------------------------------
 * Disegno SVG del tesseratto, condiviso: usa la geometria PURA di
 * tesseract.js (vertici, spigoli, proiezione, posa) e aggiunge solo ciò
 * che serve per metterlo in una scena — 32 <line> raggruppate nelle 4
 * parti (una per asse, 8 spigoli ciascuna), colorate con i 4 token -500, e
 * render(pose, explode, alpha) che li riposiziona per fotogramma.
 *
 * ESTRATTO PER "Dispositivi di input e output": il disegno esisteva solo
 * dentro packetJourneyRenderer.js (drawShape, con la stessa logica di
 * spigoli/profondità/spostamento delle parti). Qui nasce come modulo
 * proprio SENZA toccare il renderer di "Viaggio dei dati" (scenario già
 * verificato): migrarlo a questo modulo è il passo successivo, da fare
 * con la sua suite (packet.spec.js) — vedi debito tecnico nell'handover.
 * Nessuna proiezione è riscritta qui: tutto passa da projectTesseract().
 *
 * RESA — la geometria (raggio, distanza iperspaziale, focale) è quella di
 * "Viaggio dei dati" scalata sul raggio: l'aspetto è lo stesso, solo più
 * piccolo. La profondità attenua gli spigoli lontani (stessa formula).
 *
 * @param {{ parent: SVGElement, colors: string[], shape?: object }} options
 *   colors: 4 valori CSS (uno per asse/parte), nell'ordine delle parti
 * @returns {{ render: Function, centres: Array<{x:number,y:number}>, shape: object }}
 */

import { svgNode } from "./svg.js";
import { CANONICAL_POSE, TESSERACT_EDGES, TESSERACT_AXES, projectTesseract } from "./tesseract.js";

/** Spazio del disegno: l'SVG è 200 × 200 con il centro in (100, 100). */
export const TESSERACT_SHAPE = Object.freeze({
  center: { x: 100, y: 100 },
  radius: 30,
  hyperDistance: 2.4,
  focal: 620,
  cameraZ: 620,
  detach: 56,
});

// Direzione di allontanamento di ciascuna parte (gradi, 0° = destra, senso
// orario sullo schermo): in basso a sinistra, in alto a sinistra, in alto a
// destra, in basso a destra — gli stessi di "Viaggio dei dati".
export const PART_DIRECTIONS = [135, 225, 315, 45].map((deg) => ({
  x: Math.cos((deg * Math.PI) / 180),
  y: Math.sin((deg * Math.PI) / 180),
}));

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

export function createTesseractView({ parent, colors, shape = TESSERACT_SHAPE, className = "tesseract" }) {
  const groups = Array.from({ length: TESSERACT_AXES }, (_, k) =>
    parent.appendChild(svgNode("g", { class: `${className}__part`, "data-part": String(k + 1) }))
  );
  const lines = TESSERACT_EDGES.map((edge) => {
    const line = svgNode("line", { class: `${className}__edge` });
    line.style.stroke = colors[edge.axis];
    groups[edge.axis].appendChild(line);
    return line;
  });
  const centres = projectTesseract(CANONICAL_POSE, shape).centres;

  /**
   * @param {{ay:number,ax:number,a1:number,a2:number}} pose
   * @param {number} explode 0 = dato intero, 1 = parti allontanate
   * @param {number[]} alpha opacità di ciascuna parte
   */
  function render(pose, explode, alpha) {
    const { points } = projectTesseract(pose, shape);
    TESSERACT_EDGES.forEach((edge, i) => {
      const a = points[edge.a];
      const b = points[edge.b];
      const line = lines[i];
      line.setAttribute("x1", a.x.toFixed(1));
      line.setAttribute("y1", a.y.toFixed(1));
      line.setAttribute("x2", b.x.toFixed(1));
      line.setAttribute("y2", b.y.toFixed(1));
      line.style.opacity = clamp(0.95 - ((a.z + b.z) / 2) * 0.006, 0.4, 1);
    });
    groups.forEach((group, k) => {
      group.style.opacity = String(alpha[k]);
      const dx = PART_DIRECTIONS[k].x * explode * shape.detach;
      const dy = PART_DIRECTIONS[k].y * explode * shape.detach;
      if (Math.abs(dx) + Math.abs(dy) < 0.01) group.removeAttribute("transform");
      else group.setAttribute("transform", `translate(${dx.toFixed(1)} ${dy.toFixed(1)})`);
    });
  }

  return { render, centres, shape };
}
