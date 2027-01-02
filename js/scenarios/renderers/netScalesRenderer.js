/**
 * netScalesRenderer.js — scenario «Le reti: dal personale al globale» (PAN, LAN, MAN, WAN).
 * Una sola scena 3D continua su canvas; passaggi e controlli sono quelli condivisi (StepFlow,
 * createMotion). I testi didattici stanno in data/scenarios/le-reti/content.json.
 */
import * as animClock from "../../utils/animationClock.js";
import { createElement, clearChildren } from "../../utils/dom.js";
import { svgNode } from "../../utils/svg.js";
import { buildFallbackMessage } from "../../utils/fallbackMessage.js";
import { createLocalJsonResource } from "../../repositories/localJsonRepository.js";
import { create as createStepFlow } from "../../components/StepFlow.js";
import { create as createButton } from "../../components/Button.js";
import { create as createBadge } from "../../components/Badge.js";
import { buildInfoIcon } from "../../utils/stateIcons.js";
import { createMotion } from "../../utils/animationTimeline.js";
import * as E from "../../utils/netScalesEngine.js";
import * as LY from "../../utils/netScalesLayers.js";
import * as SC from "../../utils/netScalesScript.js";

const SPEEDS = [{ value: 0.5, label: "0.5x" }, { value: 1, label: "1x" }, { value: 2, label: "2x" }];
const SWATCHES = { pan: ["#4dd0e1", "2 7"], eth: ["#ff9f43", ""], wifi: ["#3ddc97", "2 7"], man: ["#6b8cff", ""], wan: ["#a78bfa", ""] };
const mk = (tag, cls, text, attrs) => createElement(tag, { classNames: String(cls || "").split(" ").filter(Boolean), text, attrs });

export async function renderNetScales(container, scenario) {
  let C;
  try {
    C = await createLocalJsonResource({ url: scenario.dataRefs?.content }).get();
  } catch (error) {
    console.error(`[netScalesRenderer] testi non caricati per lo scenario "${scenario.id}".`, error);
    container.appendChild(buildFallbackMessage("Questo scenario non è disponibile al momento."));
    return undefined;
  }
  const { kinds: KIND, steps: STEPS, summary: SUMMARY_TABLE, legend: LEGEND, info: INFO } = C;
  const TYPE_INFO = Object.fromEntries(Object.entries(C.types).map(([key, name]) => [key, [name, LY.COL[key.toLowerCase()]]]));
  const EXT = Object.fromEntries(SUMMARY_TABLE.rows.map((row) => [row[0], row[1]]));
  const LABELS = C.flow;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  const root = mk("div", "sl-disk-compare sl-reti-root");
  const ui = {};
  let S = SC.initial();
  let flow, renderer, motion, observer, raf = 0;
  let playId = 0, current = 0, wanLevel = null, wanDone = false;

  function fmtLen(m) {
    if (m < 1) return `${Math.round(m * 100)} cm`;
    if (m < 1000) return `${m.toLocaleString("it-IT")} m`;
    return `${(m / 1000).toLocaleString("it-IT")} km`;
  }

  // ---- composizione della scena ---------------------------------------------------------------------
  const SUM_LAYOUT = (() => {
    const r = { pan: 1.7, lan: 1.7, man: 1.7, wan: 1.7 };
    const gap = 0.35; const keys = ["pan", "lan", "man", "wan"];
    const total = keys.reduce((s, k) => s + r[k] * 2, 0) + gap * 3;
    let x = -total / 2; const out = {};
    keys.forEach((k) => { out[k] = { x: x + r[k], r: r[k] }; x += r[k] * 2 + gap; });
    out.total = total; return out;
  })();
  const SUM_COLOR = { pan: LY.COL.pan, lan: LY.COL.lan, man: LY.COL.man, wan: LY.COL.wan };

  function drawSummary(g, t) {
    const F = SC.FULL();
    const spin = -t * 0.00022;
    F.wan.spin = spin;
    const keys = ["pan", "lan", "man", "wan"];
    keys.forEach((k, i) => {
      const slot = SUM_LAYOUT[k]; const a = E.ease(S.sum[k]); const hl = S.sum.hl === i;
      const gr = 0.35 + 0.65 * a;
      g.setXf(1); g.noLabels = false; g.alpha = a;
      const ring = Array.from({ length: 61 }, (_, j) => [slot.x + Math.cos((j / 60) * E.TAU) * slot.r * gr, -0.02, Math.sin((j / 60) * E.TAU) * slot.r * gr]);
      g.poly(ring, SUM_COLOR[k], { fillA: hl ? 0.26 : 0.12, stroke: SUM_COLOR[k], strokeA: hl ? 1 : 0.8, w: hl ? 3 : 2, pass: 0 });
      g.label(`sum:${k}`, [slot.x, -0.02, slot.r * gr + 0.05], k.toUpperCase(), { cls: `sl-reti-lbl--sum sl-reti-lbl--${k}`, color: SUM_COLOR[k], anchor: "t", dy: 8, alpha: a });
      g.label(`sum:${k}x`, [slot.x, -0.02, slot.r * gr + 0.05], EXT[k.toUpperCase()], { cls: "sl-reti-lbl--tag sl-reti-lbl--wrap", color: SUM_COLOR[k], anchor: "t", dy: 38, alpha: a });
      g.noLabels = true;
      const o = { alpha: a, overlay: 1 };
      if (k === "pan") { const s = (slot.r * 0.78) / 1.5; g.setXf(s, slot.x, 0, 0); drawPan_(g, F, t, o); }
      if (k === "lan") { const s = (slot.r * 0.92) / 5.2; g.setXf(s, slot.x, 0, 0); const FL = SC.FULL(); FL.lan.wPhone = 0; drawLan_(g, FL, t, o); }
      if (k === "man") {
        const s = (slot.r * 0.95) / 3000; const c = LY.CITY_CENTER; g.setXf(s, slot.x - c[0] * s, 0, -c[2] * s);
        drawMan_(g, F, t, { ...o, V: 6200, R: 2900, buildings: 1 });
      }
      if (k === "wan") {
        const s = (slot.r * 0.97) / 6371000; g.setXf(s, slot.x, slot.r * 0.97 * 0 + 6371000 * s * 1 - 0 + 0, 0);
        const t0 = [slot.x, 6371000 * s, 0];
        g.setXf(s, t0[0], t0[1] - 6371000 * s + 6371000 * s, t0[2]);
        drawWan_(g, F, t, { ...o, s, t0, V: g.cam.V, tint: LY.COL.wan, sum: true });
      }
      g.setXf(1);
    });
    g.noLabels = false;
  }
  const drawPan_ = LY.drawPan, drawLan_ = LY.drawLan, drawMan_ = LY.drawMan, drawWan_ = LY.drawWan;

  function drawMain(g, t) {
    const L = SC.levels(S.z);
    drawWan_(g, S, t, { alpha: L.wanA, overlay: 1 });
    drawMan_(g, S, t, { alpha: L.manA, overlay: L.manO, buildings: L.manB });
    drawLan_(g, S, t, { alpha: L.lanA, overlay: L.lanO });
    drawPan_(g, S, t, { alpha: L.panA, overlay: L.panO });
  }

  let lastT = 0;
  function frame(t) {
    raf = animClock.frame(frame);
    if (!renderer) return;
    const dt = Math.min(64, t - lastT); lastT = t;
    if (S.wan.idle && !reduced.matches) S.wan.spin -= dt * 0.00011;
    const drift = reduced.matches ? 0 : Math.sin(t * 0.00028) * 0.05;
    const summary = S.sumFade > 0.5;
    if (summary) {
      renderer.setCamera({ yaw: S.yaw + drift, pitch: 0.55, V: SUM_LAYOUT.total * 1.04, tx: 0, ty: 0.8, tz: 0, cy: 0.45 });
      renderer.render((g, tt) => { g.cam.V = SUM_LAYOUT.total * 1.04; drawSummary(g, tt); }, t, { canvasAlpha: clamp01((S.sumFade - 0.5) * 2), labelAlpha: clamp01((S.sumFade - 0.5) * 2) });
    } else {
      const V = SC.viewSize(S.z), tg = SC.target(S.z);
      renderer.setCamera({ yaw: S.yaw + drift, pitch: S.pitch, V, tx: tg[0], ty: tg[1], tz: tg[2], cy: S.z > 2.5 ? 0.5 : 0.54 });
      const fade = clamp01(1 - S.sumFade * 2);
      renderer.render(drawMain, t, { canvasAlpha: fade, labelAlpha: fade, stars: 0.8 * E.smooth(S.z, 2.4, 2.9) });
    }
    hud();
  }
  const clamp01 = (v) => Math.min(1, Math.max(0, v));

  let hudKey = "";
  function hud() {
    const summary = S.sumFade > 0.5;
    const type = summary ? "" : SC.typeAt(S.z);
    const lad = S.z >= 2.2 && !summary ? SC.ladderAt(S.z) : -1;
    const sb = renderer.scaleBar();
    const key = `${type}|${lad}|${summary}|${Math.round(sb.px)}|${sb.meters}|${S.ui.net.toFixed(2)}|${current}|${wanLevel}`;
    if (key === hudKey) return; hudKey = key;
    ui.type.hidden = !type;
    if (type) { ui.type.style.setProperty("--c", TYPE_INFO[type][1]); ui.typeB.textContent = type; ui.typeS.textContent = TYPE_INFO[type][0]; }
    ui.scale.hidden = summary;
    ui.scaleBar.style.width = `${sb.px.toFixed(0)}px`; ui.scaleTxt.textContent = fmtLen(sb.meters);
    ui.ladder.hidden = current !== 3;
    const active = wanLevel === null ? lad : wanLevel;
    ui.ladderButtons.forEach((button, i) => button.setAttribute("aria-pressed", String(i === active)));
    ui.net.style.opacity = String(S.ui.net); ui.net.hidden = S.ui.net < 0.02;
  }

  // ---- passaggi ------------------------------------------------------------------------------------------
  function showStep(i) {
    const s = STEPS[i];
    ui.h2.textContent = s.title;
    clearChildren(ui.blocks);
    s.blocks.forEach((b) => {
      const kicker = b.tag ? `${KIND[b.k]}: ${b.tag}` : KIND[b.k];
      ui.blocks.appendChild(mk("div", `sl-reti-block sl-reti-block--${b.k}`, null, { "data-kind": b.k }));
      const last = ui.blocks.lastChild; last.append(mk("span", "sl-reti-kicker", kicker), mk("p", "sl-reti-text", b.t));
    });
    ui.table.hidden = i !== 4;
    ui.live.textContent = `Passaggio ${i + 1} di ${STEPS.length}: ${s.title}`;
    setCap(null);
  }
  function setCap(id, step = current) {
    const c = id && STEPS[step].caps[id];
    ui.cap.hidden = !c; if (!c) { ui.capK.textContent = ""; ui.capT.textContent = ""; return; }
    ui.cap.dataset.kind = c.k; ui.capK.textContent = KIND[c.k]; ui.capT.textContent = c.t;
  }
  function applyState(i) { S = i < 0 ? SC.initial() : SC.stateAt(i); }

  /**
   * Avvia il passaggio `i`. Con `level` (solo passaggio WAN) parte dall'animazione del selettore
   * scelto: se il passaggio non è ancora completato prosegue fino al pianeta, altrimenti si ferma lì.
   */
  async function playStep(i, level = null) {
    const my = ++playId; const run = motion.begin();
    current = i;
    const single = level !== null && wanDone;
    if (level === null) applyState(i - 1); else S = SC.wanState(level);
    if (i === 4) S.sumFade = 0;
    wanLevel = level; hudKey = ""; showStep(i);
    flow.begin(i);
    const onLevel = (n) => { if (my === playId) wanLevel = n; };
    const k = SC.kit(run, S, (id) => { if (my === playId) setCap(id, i); });
    k.onLevel = onLevel;
    try {
      if (level === null) await SC.SCRIPTS[i](S, k);
      else await SC.playWan(S, k, level, single ? level : 4, onLevel);
    } catch (e) { if (e !== SC.ABORT) throw e; return; }
    if (!run.alive || my !== playId) return;
    if (!single) applyState(i);
    if (i === 3) wanDone = true;
    flow.complete(i);
    ui.live.textContent += " — completato";
  }
  function restart() { motion.cancel(); playId += 1; wanDone = false; flow.reset(); playStep(0); }

  function build() {
    const badge = createBadge({ label: C.badge, tone: "info" });
    const infoBtn = createButton({ variant: "icon", ariaLabel: C.ui.infoButton, icon: buildInfoIcon() });
    flow = createStepFlow({ steps: STEPS.map((s) => ({ title: s.stepper })), labels: LABELS, speeds: SPEEDS, defaultSpeed: 1 });
    flow.element.setAttribute("aria-label", LABELS.stepperAria);
    flow.toolbarButtons.prepend(infoBtn.element);
    const header = mk("header", "sl-disk-compare__header");
    header.append(mk("div", "sl-disk-compare__title-block"), flow.settings);
    header.firstChild.append(badge.element, mk("h1", "sl-disk-compare__title", C.title));
    const info = mk("div", "sl-reti-card", null, { id: "sl-reti-info", hidden: "true" });
    info.hidden = true;
    info.append(mk("h2", "sl-reti-h2", C.ui.infoTitle), (() => { const ul = mk("ul", "sl-reti-note"); INFO.forEach((t) => ul.appendChild(mk("li", "", t))); return ul; })());
    infoBtn.element.setAttribute("aria-controls", "sl-reti-info"); infoBtn.element.setAttribute("aria-expanded", "false");
    infoBtn.element.addEventListener("sl:click", () => { info.hidden = !info.hidden; infoBtn.element.setAttribute("aria-expanded", String(!info.hidden)); });

    // scena
    ui.stage = mk("div", "sl-reti-stage", null, { role: "group", "aria-label": C.ui.scene });
    renderer = E.createRenderer(ui.stage);
    ui.type = mk("div", "sl-reti-type"); ui.typeB = mk("b"); ui.typeS = mk("span"); ui.type.append(ui.typeB, ui.typeS);
    ui.scale = mk("div", "sl-reti-scale"); ui.scaleBar = mk("i", "sl-reti-scale__bar"); ui.scaleTxt = mk("span", "sl-reti-scale__txt");
    ui.scale.append(mk("small", "", C.ui.scale), ui.scaleBar, ui.scaleTxt);
    ui.ladder = mk("div", "sl-reti-ladder", null, { role: "group", "aria-label": C.ui.ladder });
    ui.ladder.hidden = true;
    ui.ladderButtons = C.wanLevels.map((name, i) => {
      const button = mk("button", "sl-reti-ladder__btn", name, { type: "button", "aria-pressed": "false" });
      button.addEventListener("click", () => { if (current === 3) playStep(3, i); });
      return ui.ladder.appendChild(button);
    });
    ui.net = mk("div", "sl-reti-net");
    ui.net.innerHTML = '<svg viewBox="0 0 48 32" aria-hidden="true"><path d="M13 26h23a8 8 0 0 0 1-15.9A11 11 0 0 0 16 8.5 9 9 0 0 0 13 26z" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"/><path d="M6 30 42 3" stroke="#ff6b6b" stroke-width="3" stroke-linecap="round"/></svg><span></span>';
    ui.net.querySelector("span").textContent = C.ui.noInternet;
    const hudWrap = mk("div", "sl-reti-hud"); hudWrap.append(ui.type, ui.scale, ui.ladder, ui.net);
    ui.stage.append(hudWrap);
    ui.cap = mk("p", "sl-reti-cap"); ui.capK = mk("span", "sl-reti-cap__k"); ui.capT = mk("span", "sl-reti-cap__t"); ui.cap.append(ui.capK, ui.capT);
    const legend = mk("ul", "sl-reti-legend", null, { "aria-label": C.ui.legend });
    const SW = { pan: ["#4dd0e1", "2 7"], eth: ["#ff9f43", ""], wifi: ["#3ddc97", "2 7"], man: ["#6b8cff", ""], wan: ["#a78bfa", ""] };
    LEGEND.forEach((l) => {
      const sv = svgNode("svg", { viewBox: "0 0 46 12", "aria-hidden": "true" });
      sv.appendChild(svgNode("line", { x1: 4, y1: 6, x2: 42, y2: 6, stroke: SW[l.sw][0], "stroke-dasharray": SW[l.sw][1], "stroke-width": 4, "stroke-linecap": "round" }));
      legend.appendChild(mk("li", "", null)); legend.lastChild.append(sv, mk("span", "", l.text));
    });
    const sceneCard = mk("section", "sl-reti-card sl-reti-card--scene"); sceneCard.append(ui.stage, ui.cap, legend);

    // spiegazione
    ui.h2 = mk("h2", "sl-reti-h2 sl-reti-step-title"); ui.blocks = mk("div", "sl-reti-blocks");
    ui.table = mk("div", "sl-reti-table"); ui.table.hidden = true;
    const tbl = mk("table"); const thead = mk("thead"); const trh = mk("tr"); SUMMARY_TABLE.head.forEach((h) => trh.appendChild(mk("th", "", h, { scope: "col" }))); thead.appendChild(trh);
    const tb = mk("tbody"); SUMMARY_TABLE.rows.forEach((r, ri) => { const tr = mk("tr", "", null, { tabindex: "0" }); r.forEach((c, ci) => tr.appendChild(mk(ci === 0 ? "th" : "td", ci === 0 ? `sl-reti-t-${r[0].toLowerCase()}` : "", c, ci === 0 ? { scope: "row" } : undefined)));
      const on = () => { S.sum.hl = ri; }, off = () => { S.sum.hl = -1; }; tr.addEventListener("mouseenter", on); tr.addEventListener("mouseleave", off); tr.addEventListener("focus", on); tr.addEventListener("blur", off); tb.appendChild(tr); });
    tbl.append(thead, tb); ui.table.appendChild(tbl);
    ui.live = mk("p", "sl-visually-hidden", null, { role: "status", "aria-live": "polite" });
    const explain = mk("section", "sl-reti-card", null, { "aria-label": C.ui.explain });
    flow.actions.classList.add("sl-reti-actions");
    explain.append(ui.h2, ui.blocks, ui.table, flow.actions);

    const main = mk("div", "sl-reti-main"); main.append(mk("div", "sl-reti-col"), mk("div", "sl-reti-col")); main.children[0].append(sceneCard); main.children[1].append(explain);
    root.append(header, info, flow.element, main, ui.live);

    motion = createMotion({ getSpeed: () => flow.getSpeed(), isReduced: () => reduced.matches });
    const onStep = (e) => playStep(e.detail.index);
    [flow.element, flow.actions].forEach((target) => {
      ["sl:step-select", "sl:step-proceed", "sl:step-replay"].forEach((name) => target.addEventListener(name, onStep));
      target.addEventListener("sl:step-restart", restart);
    });

    observer = new ResizeObserver(() => { renderer.resize(); ui.stage.classList.toggle("sl-reti-stage--narrow", ui.stage.clientWidth < 560); });
    observer.observe(ui.stage);
    renderer.resize();
    raf = animClock.frame(frame);
    playStep(0);
  }

  container.appendChild(root);
  build();

  return function destroy() {
    playId += 1;
    motion.cancel();
    animClock.cancelFrame(raf);
    observer.disconnect();
    flow.destroy();
    root.remove();
  };
}
