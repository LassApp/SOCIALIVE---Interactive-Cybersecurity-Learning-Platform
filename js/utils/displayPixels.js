/**
 * displayPixels.js
 * -----------------------------------------------------------------------
 * Scene del percorso "Pixel e immagine". NESSUN nodo DOM per pixel: le
 * griglie sono canvas (campionati per rappresentare la densità relativa)
 * oppure trasformazioni CSS di un piccolo canvas; i numeri reali (anche
 * dell'8K, 33 milioni di pixel) sono sempre calcolati da displayModel e
 * mostrati come testo.
 *
 * Ogni funzione riceve (ctx, kit): ctx = { data, beach, scene, ui }, kit =
 * strumenti di animazione interrompibile (displayKit.js).
 */

import { E, lerp } from "./displayKit.js";
import { create as createButton } from "../components/Button.js";
import { fill, fmt, pixelCount } from "./displayModel.js";
import { esc } from "./displayScene.js";

const canvas = (w, h) => {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
};
const resById = (data, id) => data.resolutions.find((r) => r.id === id);
const FHD = "fhd";

function monitorBox(ctx, resId = FHD) {
  const r = resById(ctx.data, resId);
  return E("div", "sl-display__mon sl-display__hot", [], {
    "data-device": `res|${r.id}`, role: "button", tabindex: "0",
    "aria-label": fill(ctx.data.labels.openAria, { name: `${r.name} ${r.w}×${r.h}` }),
  });
}

const lowCanvas = async (ctx) => {
  const { cols, rows } = ctx.data.pixelation.grid;
  const c = canvas(cols, rows);
  c.getContext("2d").drawImage(await ctx.beach.raster("w169", 1280, 720), 0, 0, cols, rows);
  return c;
};

/** Scena con griglia campionata zoomabile (CSS transform sull'origine del pixel scelto). */
async function gridScene(ctx) {
  const { grid } = ctx.data.pixelation;
  const mon = monitorBox(ctx);
  const zoomWrap = E("div", "sl-display__zw");
  const low = await lowCanvas(ctx);
  low.style.cssText = "position:absolute;inset:0;width:100%;height:100%";
  const lines = E("div", "sl-display__gridov");
  lines.style.backgroundSize = `calc(100%/${grid.cols}) calc(100%/${grid.rows})`;
  zoomWrap.append(low, lines);
  mon.append(zoomWrap);
  ctx.scene.replaceChildren(mon);
  const [fx, fy] = grid.focus;
  const zoom = (s) => {
    zoomWrap.style.transformOrigin = `${((fx + 0.5) / grid.cols) * 100}% ${((fy + 0.5) / grid.rows) * 100}%`;
    zoomWrap.style.transform = `scale(${s})`;
  };
  return { mon, zoomWrap, low, lines, zoom, grid };
}

/* ---- 1. Accensione ----------------------------------------------------- */
export async function powerStep(ctx, kit) {
  const { data, ui } = ctx;
  const img = await ctx.beach.raster("w169", 1280, 720);
  const { w, h } = data.pixelation.native;
  const mon = monitorBox(ctx);
  const c = canvas(w, h);
  const g = c.getContext("2d");
  mon.append(c);
  ctx.scene.replaceChildren(mon);
  g.fillStyle = "#05070b";
  g.fillRect(0, 0, w, h);
  const button = createButton({ variant: "primary", label: data.labels.powerOn });
  button.element.classList.add("sl-display__pulse");
  ui.ctrl.replaceChildren(button.element);
  await kit.click(button.element);
  button.element.classList.remove("sl-display__pulse");
  button.update({ disabled: true });
  const { cols, rows } = data.pixelation.grid;
  const total = cols * rows;
  const cw = w / cols;
  const ch = h / rows;
  const order = [...Array(total).keys()].sort((a, b) => Math.sin(a * 91.7) - Math.sin(b * 91.7));
  await kit.tween(data.pixelation.revealMs, (p) => {
    g.drawImage(img, 0, 0, w, h);
    g.fillStyle = "#05070b";
    for (let i = Math.floor(p * total); i < total; i += 1) {
      const cell = order[i];
      g.fillRect((cell % cols) * cw, Math.floor(cell / cols) * ch, cw, ch);
    }
  });
}

/* ---- 2. Zoom sulla griglia ---------------------------------------------- */
export async function gridZoomStep(ctx, kit) {
  const s = await gridScene(ctx);
  const [fx, fy] = s.grid.focus;
  [[fx, fy], [fx + 1, fy], [fx, fy + 1]].forEach(([x, y]) => {
    const mark = E("div", "sl-display__hl");
    mark.style.cssText = `left:${(x / s.grid.cols) * 100}%;top:${(y / s.grid.rows) * 100}%;width:${100 / s.grid.cols}%;height:${100 / s.grid.rows}%`;
    s.zoomWrap.append(mark);
  });
  await kit.tween(2600, (p) => { s.zoom(lerp(1, ctx.data.pixelation.zoomPixel, p)); s.lines.style.opacity = p; });
}

/* ---- 3. Dentro il pixel (tre subpixel) ----------------------------------- */
export async function subpixelStep(ctx, kit) {
  const { data } = ctx;
  const s = await gridScene(ctx);
  s.lines.style.opacity = 1;
  s.zoom(data.pixelation.zoomPixel);
  await kit.tween(1800, (p) => s.zoom(lerp(data.pixelation.zoomPixel, data.pixelation.zoomSubpixel, p)));
  const [fx, fy] = s.grid.focus;
  const read = s.low.getContext("2d");
  const colorAt = (dx, dy) => { const d = read.getImageData(fx + dx, fy + dy, 1, 1).data; return `rgb(${d[0]},${d[1]},${d[2]})`; };
  let cells = "";
  for (let j = -1; j <= 1; j += 1) for (let i = -1; i <= 1; i += 1) {
    cells += `<rect x="${(i + 1) * 40}" y="${(j + 1) * 40}" width="40" height="40" fill="${colorAt(i, j)}" stroke="#fff" stroke-width=".6" opacity="${i || j ? 0.45 : 0}"/>`;
  }
  const holder = E("div", "");
  holder.innerHTML = `<svg class="sl-display__svg sl-display__px3" viewBox="-6 -14 132 146" role="img" aria-label="Un pixel diviso in tre subpixel rosso, verde e blu, circondato da pixel vicini"><g>${cells}<g class="sl-display__sub"></g></g><text class="sl-display__lb" x="60" y="-4">${esc(data.labels.pixelOne)}</text></svg>`;
  ctx.scene.replaceChildren(holder.firstChild);
  const sub = ctx.scene.querySelector(".sl-display__sub");
  const fills = ["#c62828", "#2e7d32", "#1565c0"];
  await kit.tween(1600, (p) => {
    const w = (40 / 3) * p;
    sub.innerHTML = fills.map((f, i) => `<rect x="${40 + i * w}" y="40" width="${w}" height="40" fill="${f}"/>`).join("") +
      (p > 0.9 ? ["R", "G", "B"].map((l, i) => `<text class="sl-display__sm" style="fill:#fff" x="${40 + i * 13.3 + 6.6}" y="64">${l}</text>`).join("") : "");
  });
}

/* ---- 4. RGB e colori ------------------------------------------------------ */
export async function rgbStep(ctx, kit) {
  const { data, ui } = ctx;
  const values = [0, 0, 0];
  const names = ["rosso", "verde", "blu"];
  const swatch = E("div", "sl-display__sw");
  const stripes = E("div", "sl-display__sw sl-display__stripes");
  const caption = E("p", "", "");
  const chips = E("div", "sl-display__chips");
  const stripeCells = ["R", "G", "B"].map((l) => E("div", "", l));
  stripes.append(...stripeCells);
  const mark = (k) => [...chips.children].forEach((c, j) => { c.classList.toggle("is-on", j === k); c.setAttribute("aria-pressed", String(j === k)); });
  const sliders = ["R", "G", "B"].map((l, i) => {
    const input = E("input", "", null, { type: "range", min: 0, max: 255, value: 0, id: `sl-dp-rgb-${l}`, "aria-label": `${l} — ${names[i]}` });
    const out = E("output", "", "0");
    input.addEventListener("input", () => { values[i] = Number(input.value); mark(-1); caption.textContent = ""; paint(); });
    return { input, out, label: l, i };
  });
  function paint() {
    sliders.forEach((s) => { s.input.value = values[s.i]; s.out.textContent = values[s.i]; });
    swatch.style.background = `rgb(${values})`;
    stripeCells.forEach((cell, i) => { const c = [0, 0, 0]; c[i] = values[i]; cell.style.background = `rgb(${c})`; });
  }
  data.colors.forEach((color, k) => {
    const b = E("button", "sl-display__chip", color.name, { type: "button", "aria-pressed": "false" });
    b.addEventListener("click", () => {
      values.splice(0, 3, ...color.rgb); mark(k); caption.textContent = color.name; paint();
      ui.announce(`${color.name}: R ${color.rgb[0]}, G ${color.rgb[1]}, B ${color.rgb[2]}`);
    });
    chips.append(b);
  });
  const rgb = E("div", "sl-display__rgb", sliders.flatMap((s) => [E("label", "", `${s.label} (${names[s.i]})`, { for: `sl-dp-rgb-${s.label}` }), s.input, s.out]));
  ctx.scene.replaceChildren(E("div", "", [E("p", "", data.labels.pixelZoomed), stripes, E("p", "", data.labels.resultColor), swatch]));
  ui.ctrl.replaceChildren(rgb, chips, caption);
  paint();
  const lock = (on) => { sliders.forEach((s) => { s.input.disabled = on; }); [...chips.children].forEach((c) => { c.disabled = on; }); };
  lock(true);
  for (let k = 0; k < data.colors.length; k += 1) {
    mark(k);
    caption.textContent = data.colors[k].name;
    const prev = k ? data.colors[k - 1].rgb : [0, 0, 0];
    await kit.tween(700, (p) => { data.colors[k].rgb.forEach((t, i) => { values[i] = Math.round(lerp(prev[i], t, p)); }); paint(); });
    ui.announce(data.colors[k].name);
    await kit.wait(500);
  }
  lock(false);
  caption.textContent = "";
  mark(-1);
}

/* ---- 5. Ricostruzione ------------------------------------------------------ */
export async function reconstructStep(ctx, kit) {
  const { data } = ctx;
  const s = await gridScene(ctx);
  s.lines.style.opacity = 1;
  s.zoom(data.pixelation.zoomSubpixel);
  await kit.tween(2200, (p) => { s.zoom(lerp(data.pixelation.zoomSubpixel, 1, p)); s.lines.style.opacity = 1 - p; });
  const { w, h } = data.pixelation.native;
  const full = canvas(w, h);
  full.style.cssText = "position:absolute;inset:0;width:100%;height:100%;opacity:0;transition:opacity .8s";
  full.getContext("2d").drawImage(await ctx.beach.raster("w169", 1280, 720), 0, 0, w, h);
  s.mon.append(full);
  await kit.wait(50);
  full.style.opacity = 1;
  await kit.wait(900);
}

/* ---- 6. Risoluzioni da SD a 8K ------------------------------------------------ */
export async function resolutionsStep(ctx, kit) {
  const { data } = ctx;
  const img = await ctx.beach.raster("w169", 1280, 720);
  const row = E("div", "sl-display__row5");
  const canvases = data.resolutions.map((r) => {
    const cols = Math.max(8, Math.round(r.w / 60));
    const rows = Math.round((cols * 9) / 16);
    const c = canvas(cols, rows);
    c.getContext("2d").drawImage(img, 0, 0, cols, rows);
    c.style.opacity = 0;
    row.append(E("div", "sl-display__hot", [c, E("b", "", r.name), E("div", "", `${r.w}×${r.h}`)], {
      "data-device": `res|${r.id}`, role: "button", tabindex: "0", "aria-label": fill(data.labels.openAria, { name: `${r.name} ${r.w}×${r.h}` }),
    }));
    return c;
  });
  ctx.scene.replaceChildren(E("div", "sl-display__scroll", [row]));
  const table = E("table", "sl-display__table");
  table.innerHTML = `<thead><tr><th>${esc(data.labels.tableName)}</th><th>${esc(data.labels.tableRes)}</th><th>${esc(data.labels.tablePixels)}</th></tr></thead>` +
    data.resolutions.map((r) => `<tr><td>${esc(r.name)}</td><td>${r.w}×${r.h}</td><td>${pixelCount(r.w, r.h).toLocaleString("it-IT")}</td></tr>`).join("");
  for (const c of canvases) {
    c.style.transition = "opacity .6s";
    c.style.opacity = 1;
    await kit.wait(700);
  }
  ctx.scene.append(table);
  ctx.ui.setCaption(data.labels.gridNote);
}

/* ---- 7. Pixelation: HD vs 4K ----------------------------------------------------- */
export async function pixelationStep(ctx, kit) {
  const { data } = ctx;
  const { full, hi, focus, maxZoom } = data.pixelation;
  const lo = resById(data, full.id);
  const up = resById(data, hi.id);
  const [imgLo, imgUp] = await Promise.all([ctx.beach.raster("w169", lo.w, lo.h), ctx.beach.raster("w169", up.w, up.h)]);
  const { w: DW, h: DH } = data.pixelation.native;
  const cA = canvas(DW, DH);
  const cB = canvas(DW, DH);
  const label = E("p", "", "");
  const tile = (c, r) => E("div", "sl-display__hot", [c, E("b", "", `${r.name} · ${r.w}×${r.h}`)], {
    "data-device": `res|${r.id}`, role: "button", tabindex: "0", "aria-label": fill(data.labels.openAria, { name: `${r.name} ${r.w}×${r.h}` }),
  });
  ctx.scene.replaceChildren(E("div", "sl-display__two", [tile(cA, lo), tile(cB, up)]), label);
  const draw = (c, img, r, z) => {
    const g = c.getContext("2d");
    const vw = r.w / z;
    const vh = r.h / z;
    const sx = Math.min(r.w - vw, Math.max(0, r.w * focus[0] - vw / 2));
    const sy = Math.min(r.h - vh, Math.max(0, r.h * focus[1] - vh / 2));
    if (vw > DW) {
      g.imageSmoothingEnabled = true;
      g.drawImage(img, sx, sy, vw, vh, 0, 0, DW, DH);
      return;
    }
    // Zoom abbastanza alto: si ritaglia la regione a risoluzione NATIVA e si ingrandisce senza smussatura
    const tmp = canvas(Math.round(vw), Math.round(vh));
    tmp.getContext("2d").drawImage(img, Math.round(sx), Math.round(sy), tmp.width, tmp.height, 0, 0, tmp.width, tmp.height);
    g.imageSmoothingEnabled = false;
    g.drawImage(tmp, 0, 0, DW, DH);
    const ps = DW / tmp.width;
    if (ps >= 7) {
      g.strokeStyle = "rgba(255,255,255,.35)";
      g.lineWidth = 1;
      g.beginPath();
      for (let i = 0; i <= tmp.width; i += 1) { g.moveTo(i * ps, 0); g.lineTo(i * ps, DH); }
      for (let j = 0; j <= tmp.height; j += 1) { g.moveTo(0, j * ps); g.lineTo(DW, j * ps); }
      g.stroke();
    }
  };
  const frame = (z) => { draw(cA, imgLo, lo, z); draw(cB, imgUp, up, z); label.textContent = fill(data.labels.zoomLabel, { z: fmt(z, 1) }); };
  frame(1);
  await kit.wait(900);
  await kit.tween(data.pixelation.zoomMs, (p) => frame(Math.exp(lerp(0, Math.log(maxZoom), p))));
}

