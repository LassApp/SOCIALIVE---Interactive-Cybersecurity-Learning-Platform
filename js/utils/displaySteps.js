/**
 * displaySteps.js
 * -----------------------------------------------------------------------
 * Registro dei passaggi dello scenario "display-pixels": ogni "kind"
 * dichiarato in display.json (es. "ratio", "phone", "grow") corrisponde a
 * una funzione async (ctx, kit, step). I PARAMETRI (formato, formato di
 * partenza, confronti, taglie in pollici, testi) arrivano dal JSON; qui
 * vive solo la coreografia. Aggiungere un passaggio con una coreografia
 * già esistente richiede solo dati.
 *
 * ctx = { data, beach, scene, motion, stepIndex, ui }, con ui = { ctrl,
 * cmd, setBusy, setCaption, announce, flow }. kit = displayKit.createKit.
 *
 * Interruzioni: ogni attesa del kit lancia ABORT se la run è cancellata;
 * le animazioni avviate da un pulsante (confronti, rotazione) usano una
 * NUOVA run (motion.begin) e quindi interrompono la precedente senza
 * sovrapporsi.
 */

import { E, ABORT, createKit, lerp } from "./displayKit.js";
import { create as createButton } from "../components/Button.js";
import { fill, fmt, formatDims, ratioValue, lostElements, inchToCm, dimsFromDiagonal, screenArea } from "./displayModel.js";
import { createRig, camTo, drawRatioMonitor, drawCompare, drawPhone, inchScene, VIEWBOX_RATIO } from "./displayScene.js";
import * as pixels from "./displayPixels.js";

const openAria = (labels, name) => fill(labels.openAria, { name });

/* ---- Percorso 1: proporzioni ---------------------------------------------- */

/** Pulsanti dei confronti: facoltativi, mutuamente esclusivi, sotto i comandi di navigazione. */
function compareButtons(ctx, step) {
  const { data, ui, motion } = ctx;
  const si = ctx.stepIndex;
  const buttons = step.compare.map((c) => createButton({ variant: "secondary", label: c.label, disabled: true }));
  ui.cmd.replaceChildren(...buttons.map((b) => b.element));
  const monsFor = (c) => c.monitors.map((id) => {
    const d = formatDims(data, id);
    return { id, label: id, W: d.w, image: data.beach.variants[c.image] };
  });
  buttons.forEach((button, i) => button.element.addEventListener("sl:click", async () => {
    buttons.forEach((b, j) => b.update({ disabled: j === i }));
    const run = motion.begin();
    const kit = createKit(run, motion.factor);
    ui.setBusy(true);
    ui.flow().begin(si);
    const c = step.compare[i];
    try {
      const rig = createRig(ctx.scene, "0 0 1 1", c.label, false);
      const mons = monsFor(c);
      ui.setCaption(c.caption);
      await kit.tween(1400, (p) => drawCompare(rig, mons, p, { H: data.refHeight, beach: data.beach, labels: data.labels }));
      const lost = mons.map((m) => [m.label, lostElements(data.beach, m.image, m.W)]).filter((e) => e[1].length)
        .map((e) => `${e[0]}: ${e[1].join(", ")}`).join(" · ");
      ui.setCaption(c.caption + (lost ? ` ${fill(data.labels.outside, { list: lost })}` : ""));
      if (run.alive) { ui.flow().complete(si); ui.setBusy(false); }
    } catch (e) {
      if (e !== ABORT) console.error(e);
    }
  }));
  return { enable: () => buttons.forEach((b) => b.update({ disabled: false })) };
}

async function ratioStep(ctx, kit, step) {
  const { data, scene, ui } = ctx;
  const labels = data.labels;
  const to = formatDims(data, step.format);
  const from = step.from ? formatDims(data, step.from) : null;
  const compare = step.compare ? compareButtons(ctx, step) : null;
  const rig = createRig(scene, VIEWBOX_RATIO, fill(labels.ratioAria, { id: to.id }), true);
  const draw = (W, kLong, kShort) => drawRatioMonitor(rig, {
    W, H: data.refHeight, a: to.a, b: to.b, kLong, kShort, beach: data.beach, labels, ariaLabel: openAria(labels, `Monitor ${to.id}`),
  });
  draw(from ? from.w : to.w, 0, 0);
  camTo(rig, -42, 10, 0, 0, 1);
  await kit.wait(50);
  camTo(rig, 0, 0, 0, 1000, kit.factor());
  await kit.wait(1050);
  if (from) await kit.tween(900, (p) => draw(lerp(from.w, to.w, p), 0, 0));
  const count = Math.max(to.a, to.b);
  for (let i = 1; i <= count; i += 1) {
    draw(to.w, Math.min(i, to.a), Math.min(i, to.b));
    await kit.wait(to.a >= 12 ? 110 : 420);
  }
  ui.setCaption(fill(labels.ratioCaption, { id: to.id, times: fmt(ratioValue(to.a, to.b)) }));
  if (compare) compare.enable();
}

async function phoneStep(ctx, kit, step) {
  const { data, scene, ui } = ctx;
  const labels = data.labels;
  const dims = formatDims(data, step.format);
  const landscape = `${dims.a}:${dims.b}`;
  const portrait = `${dims.b}:${dims.a}`;
  const rig = createRig(scene, "-20 -65 220 220", labels.phoneAria, true);
  rig.cam.parentNode.style.cssText = "max-width:430px;margin:0 auto";
  let theta = 0;
  let kLong = 0;
  let kShort = 0;
  let turned = false;
  const draw = () => drawPhone(rig, {
    W: dims.w, H: dims.h, theta, kLong, kShort, label: theta > 45 ? portrait : landscape, beach: data.beach, labels, ariaLabel: openAria(labels, labels.phoneName),
  });
  const readout = E("p", "", "");
  const update = () => {
    readout.textContent = turned
      ? `${labels.portrait} · ${dims.h} × ${dims.w} ${labels.units} · ${portrait}`
      : `${labels.landscape} · ${dims.w} × ${dims.h} ${labels.units} · ${landscape}`;
  };
  update();
  const button = createButton({ variant: "primary", label: labels.rotate, ariaLabel: labels.rotateAria, disabled: true });
  ui.cmd.replaceChildren(button.element, readout);
  draw();
  rig.cam.style.transform = "rotateY(-40deg) rotateX(10deg)";
  await kit.wait(50);
  camTo(rig, 0, 0, 0, 1000, kit.factor());
  await kit.wait(1100);
  for (let i = 1; i <= dims.a; i += 1) {
    kLong = i;
    kShort = Math.min(i, dims.b);
    draw();
    await kit.wait(100);
  }
  button.update({ disabled: false });
  button.element.classList.add("sl-display__pulse");
  const si = ctx.stepIndex;
  button.element.addEventListener("sl:click", async () => {
    button.element.classList.remove("sl-display__pulse");
    button.update({ disabled: true });
    ui.setBusy(true);
    ui.flow().begin(si);
    const [a, z] = turned ? [90, 0] : [0, 90];
    try {
      await kit.tween(1100, (p) => { theta = lerp(a, z, p); draw(); });
    } catch (e) {
      if (e !== ABORT) console.error(e);
      return;
    }
    turned = !turned;
    update();
    button.update({ disabled: false });
    ui.flow().complete(si);
    ui.setBusy(false);
    ui.announce(readout.textContent);
  });
}

async function allFormatsStep(ctx, kit, step) {
  const { data, scene, ui } = ctx;
  const rig = createRig(scene, "0 0 1 1", data.labels.allFormatsAria, false);
  const all = data.formats.map((f) => ({ id: f.id, label: f.id, W: formatDims(data, f.id).w, image: data.beach.variants.master, plain: true }));
  scene.classList.add("sl-display__wide");
  for (let i = 1; i <= all.length; i += 1) {
    drawCompare(rig, all.slice(0, i), 1, { H: data.refHeight, beach: data.beach, labels: data.labels });
    await kit.wait(350);
  }
  ui.setCaption(step.caption);
}

/* ---- Percorso 3: pollici ----------------------------------------------------- */

function sizeKit(ctx) {
  const { data } = ctx;
  const ref = data.sizes.reference;
  const inch = data.sizes.inchCm;
  const item = (kind, diag, x, extra = {}) => ({
    ...dimsFromDiagonal(diag, ...ref[kind]), x, diag, kind, label: `${fmt(diag, 1)}″`, ...extra,
  });
  const scene = (items, vbW, cx, label, personOpacity = 0) => inchScene(items, vbW, cx, {
    beach: data.beach, personInches: data.sizes.personCm / inch, label, personOpacity,
    personLabel: `${data.sizes.personCm} cm`, openAria: data.labels.openAria,
  });
  const convert = (n) => fill(data.labels.convert, { n: fmt(n, 2), inch: fmt(inch), cm: fmt(inchToCm(n, inch), 3) });
  return { ref, inch, item, scene, convert };
}

async function diagIntroStep(ctx, kit) {
  const k = sizeKit(ctx);
  const m = k.item("monitor", 19, 0);
  await kit.tween(1200, (p) => { ctx.scene.innerHTML = k.scene([m], lerp(70, 48, p), 0, ctx.data.labels.diagAria); });
  ctx.ui.ctrl.replaceChildren(E("p", "", ctx.data.labels.unitInch));
}

async function diagUnitsStep(ctx, kit) {
  const k = sizeKit(ctx);
  const m = k.item("monitor", 19, 0);
  for (let i = 1; i <= 19; i += 1) {
    ctx.scene.innerHTML = k.scene([{ ...m, segs: i }], 48, 0, ctx.data.labels.unitsAria);
    ctx.ui.setCaption(k.convert(i));
    await kit.wait(i > 14 ? 150 : 230);
  }
}

/** Camera FISSA: cambia solo la grandezza del monitor accanto alla persona di riferimento. */
async function growStep(ctx, kit) {
  const k = sizeKit(ctx);
  const sizes = ctx.data.sizes.growth;
  const FIXED = 170;
  const show = (d) => { ctx.scene.innerHTML = k.scene([k.item("monitor", d, 12, { label: `${Math.round(d)}″` })], FIXED, 0, ctx.data.labels.growAria, 1); };
  show(sizes[0]);
  ctx.ui.setCaption(k.convert(sizes[0]));
  await kit.wait(900);
  for (let i = 1; i < sizes.length; i += 1) {
    const [a, b] = [sizes[i - 1], sizes[i]];
    await kit.tween(i === sizes.length - 1 ? 1800 : 1000, (p) => show(lerp(a, b, p)));
    ctx.ui.setCaption(k.convert(b));
    await kit.wait(600);
  }
}

async function toTabletStep(ctx, kit) {
  const k = sizeKit(ctx);
  const from = ctx.data.sizes.growth[ctx.data.sizes.growth.length - 2];
  const to = ctx.data.sizes.tablet;
  await kit.tween(1800, (p) => {
    const d = lerp(from, to, p);
    const dims = dimsFromDiagonal(d, lerp(...[k.ref.monitor[0], k.ref.tablet[0]], p), lerp(k.ref.monitor[1], k.ref.tablet[1], p));
    ctx.scene.innerHTML = k.scene([{ ...dims, x: 0, diag: d, kind: p < 1 ? "monitor" : "tablet", label: `${fmt(d, 0)}″` }], lerp(110, 44, p), 0, ctx.data.labels.tabletAria);
  });
  ctx.ui.setCaption(k.convert(to));
}

async function toPhoneStep(ctx, kit) {
  const k = sizeKit(ctx);
  const tablet = k.item("tablet", ctx.data.sizes.tablet, -14);
  const phone = k.item("smartphone", ctx.data.sizes.phone, 8);
  const monitor = k.item("monitor", ctx.data.sizes.growth[0], -42);
  await kit.tween(1400, (p) => {
    ctx.scene.innerHTML = k.scene([{ ...tablet, x: lerp(0, -14, p) }, { ...phone, h: Math.max(phone.h * p, 0.01) }], lerp(44, 80, p), -10, ctx.data.labels.phoneSizeAria);
  });
  await kit.tween(1200, (p) => {
    ctx.scene.innerHTML = k.scene([{ ...monitor, x: lerp(-80, -42, p) }, tablet, phone], 80, -12, ctx.data.labels.devicesAria);
  });
  ctx.ui.setCaption(k.convert(ctx.data.sizes.phone));
}

async function sameDiagStep(ctx, kit) {
  const { data, ui } = ctx;
  const k = sizeKit(ctx);
  const { diag, ratios } = data.sizes.same;
  const [r1, r2] = ratios;
  const mk = (r, x) => ({ ...dimsFromDiagonal(diag, ...r), x, diag, kind: "monitor", label: `${diag}″ · ${r[0]}:${r[1]}` });
  const [a, b] = [mk(r1, -16), mk(r2, 16)];
  await kit.tween(1200, (p) => {
    ctx.scene.innerHTML = k.scene([{ ...a, x: lerp(-60, -16, p) }, { ...b, x: lerp(60, 16, p) }], 80, 0, data.labels.sameAria);
  });
  ui.setCaption(fill(data.labels.sameCaption, {
    r1: `${r1[0]}:${r1[1]}`, w1: fmt(a.w, 1), h1: fmt(a.h, 1), a1: fmt(screenArea(diag, ...r1), 0),
    r2: `${r2[0]}:${r2[1]}`, w2: fmt(b.w, 1), h2: fmt(b.h, 1), a2: fmt(screenArea(diag, ...r2), 0),
  }));
}

export const STEP_KINDS = {
  ratio: ratioStep,
  phone: phoneStep,
  allFormats: allFormatsStep,
  power: pixels.powerStep,
  gridZoom: pixels.gridZoomStep,
  subpixel: pixels.subpixelStep,
  rgb: pixels.rgbStep,
  reconstruct: pixels.reconstructStep,
  resolutions: pixels.resolutionsStep,
  pixelation: pixels.pixelationStep,
  diagIntro: diagIntroStep,
  diagUnits: diagUnitsStep,
  grow: growStep,
  toTablet: toTabletStep,
  toPhone: toPhoneStep,
  sameDiag: sameDiagStep,
};

