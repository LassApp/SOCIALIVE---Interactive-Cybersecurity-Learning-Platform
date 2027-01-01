import { $ } from "./view.js";
import { idlePose } from "../../utils/tesseract.js";
import { createTesseractView } from "../../utils/tesseractView.js";
import { svgNode } from "../../utils/svg.js";

/* ===================== MOCKUP — motore 3D e modelli ===================== */
export const CANCEL = Symbol("cancel");
export const ENG = { speed: 1 };
export const K = () => 1 / ENG.speed;
export const el = (tag, cls, kids, attrs) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (attrs) Object.entries(attrs).forEach(([k, v]) => e.setAttribute(k, v));
  (kids || []).forEach((c) => e.append(c));
  return e;
};
export const txt = (s) => document.createTextNode(s);
export const PAL = {
  blu: "var(--sl-color-primary-500)", amb: "var(--sl-color-warning-500)",
  ver: "var(--sl-color-success-500)", ros: "var(--sl-color-error-500)", inf: "var(--sl-color-info-500)",
};
export const TESS_COLORS = [PAL.blu, PAL.amb, PAL.ver, PAL.ros];

/* ---------- trasformazioni ---------- */
export function put(e, p) {
  const s = (e._s = Object.assign({ x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, s: 1, sx: 1, sy: 1, sz: 1 }, e._s || {}, p));
  e.style.transform = `translate3d(${s.x}px,${s.y}px,${s.z}px) rotateY(${s.ry}deg) rotateX(${s.rx}deg) rotateZ(${s.rz}deg) scale3d(${s.s * s.sx},${s.s * s.sy},${s.s * s.sz})`;
  if (p.o !== undefined) e.style.opacity = p.o;
  return e;
}
export const at = (e, x = 0, y = 0, z = 0, extra = {}) => put(e, { x, y, z, ...extra });

/* ---------- scatola 3D (origine: centro della base; a: 'b' base / 't' alto / 'c' centro) ---------- */
export function box(w, h, d, o = {}) {
  const a = o.a || "b";
  const y0 = a === "b" ? -h : a === "t" ? 0 : -h / 2;
  const g = el("div", "bx t3" + (o.cls ? " " + o.cls : ""));
  if (o.c) g.style.setProperty("--c", o.c);
  g.f = {};
  const face = (k, cls, fw, fh, tf, l, t) => {
    const f = el("div", "fc " + cls);
    Object.assign(f.style, { width: fw + "px", height: fh + "px", left: l + "px", top: t + "px", transform: tf });
    g.append(f);
    g.f[k] = f;
  };
  face("fr", "fr", w, h, `translateZ(${d / 2}px)`, -w / 2, y0);
  face("bk", "bk", w, h, `rotateY(180deg) translateZ(${d / 2}px)`, -w / 2, y0);
  face("r", "r", d, h, `rotateY(90deg) translateZ(${w / 2}px)`, -d / 2, y0);
  face("l", "l", d, h, `rotateY(-90deg) translateZ(${w / 2}px)`, -d / 2, y0);
  face("t", "t", w, d, `translateY(${y0}px) rotateX(90deg)`, -w / 2, -d / 2);
  return g;
}
export const group = (kids = [], cls = "") => el("div", "g3 t3 " + cls, kids);
/** pavimento piatto centrato in (0,0,0), w sull'asse x, d sull'asse z */
export function plane(w, d, c, y = 0, cls = "") {
  const p = el("div", "fc " + cls);
  Object.assign(p.style, { width: w + "px", height: d + "px", left: -w / 2 + "px", top: -d / 2 + "px", transform: `translateY(${y}px) rotateX(90deg)` });
  p.style.setProperty("--c", c);
  p.style.position = "absolute";
  p.style.backfaceVisibility = "visible";
  const g = el("div", "g3 t3", [p]);
  g.f = p;
  return g;
}
/** pannello verticale (piano XY) centrato sulla base, largo w, alto h */
export function wallp(w, h, c, y = 0) {
  const p = el("div", "fc t3");
  Object.assign(p.style, { width: w + "px", height: h + "px", left: -w / 2 + "px", top: -h + y + "px" });
  p.style.setProperty("--c", c);
  p.style.backfaceVisibility = "visible";
  return p;
}

/* ---------- sprite sempre rivolti alla camera ---------- */
export function sprite(inner, mid = false) {
  const w = el("div", "bbp t3");
  const i = el("div", "bbi" + (mid ? " mid" : ""), [inner]);
  w.append(i);
  w._i = i;
  return w;
}
export const label = (t, cls = "") => sprite(el("span", "lbl " + cls, [txt(t)]));
export const numTag = (n) => sprite(el("span", "num", [txt(String(n))]));

/* ---------- tesseratto: moduli reali tesseract.js / tesseractView.js ---------- */
export const TESS = new Set();
export function tess(size = 110, o = {}) {
  const svg = svgNode("svg", { class: "tess", viewBox: "0 0 200 200", "aria-hidden": "true" });
  svg.style.width = svg.style.height = size + "px";
  const view = createTesseractView({ parent: svg, colors: TESS_COLORS, className: "tesseract" });
  let inner = svg;
  if (o.badge) inner = el("div", "tessb", [svg, el("span", "tbadge", [txt(o.badge)])]);
  const s = sprite(inner, !o.badge);
  s._t = { view, ph: Math.random() * 6000, explode: 0, alpha: [1, 1, 1, 1], still: false };
  TESS.add(s);
  return s;
}
export let _last = 0;
export function tessLoop(now) {
  for (const s of TESS) {
    if (!s.isConnected) { TESS.delete(s); continue; }
    const t = s._t;
    if (s._s && s._s.s < 0.02) continue;
    t.view.render(idlePose(t.still ? 0 : now + t.ph), t.explode, t.alpha);
  }
  requestAnimationFrame(tessLoop);
}
requestAnimationFrame(tessLoop);

/* ---------- personaggi a blocchi (fronte verso +z) ---------- */
export function human(o = {}) {
  const sc = o.sc || 1;
  const B = (w, h, d, c, a) => box(w * sc, h * sc, d * sc, { c, a });
  const g = group([], "human");
  const legL = at(B(5, 14, 5, o.legs || "var(--m-dark2)"), -4 * sc, 0, 0);
  const legR = at(B(5, 14, 5, o.legs || "var(--m-dark2)"), 4 * sc, 0, 0);
  const torso = at(B(16, 18, 9, o.torso || PAL.amb), 0, -14 * sc, 0);
  const head = at(B(10, 10, 9, "var(--m-skin)"), 0, -32 * sc, 0);
  const hat = at(B(11, 3, 11, o.hat || "var(--m-white)"), 0, -42 * sc, 0);
  const visor = at(B(11, 1.5, 5, o.hat || "var(--m-white)"), 0, -42 * sc, 7 * sc);
  const eyeL = at(B(2, 2, 1, "var(--m-dark)"), -2.5 * sc, -37 * sc, 4.6 * sc);
  const eyeR = at(B(2, 2, 1, "var(--m-dark)"), 2.5 * sc, -37 * sc, 4.6 * sc);
  const armL = group([at(B(5, 16, 5, o.sleeve || o.torso || PAL.amb, "t"), 0, 0, 0), at(B(5, 4, 5, "var(--m-white)", "t"), 0, 16 * sc, 0)]);
  const armR = group([at(B(5, 16, 5, o.sleeve || o.torso || PAL.amb, "t"), 0, 0, 0), at(B(5, 4, 5, "var(--m-white)", "t"), 0, 16 * sc, 0)]);
  at(armL, -10.5 * sc, -30 * sc, 0);
  at(armR, 10.5 * sc, -30 * sc, 0);
  const parts = [legL, legR, torso, head, armL, armR, hat, visor, eyeL, eyeR];
  if (o.stripe) parts.push(at(B(16.4, 3, 9.4, o.stripe), 0, -22 * sc, 0));
  if (o.apron) parts.push(at(B(14, 14, 1.2, "var(--m-white)"), 0, -14 * sc, 5 * sc));
  if (o.toque) parts.push(at(B(8, 9, 8, "var(--m-white)"), 0, -42 * sc, 0), at(B(12, 5, 12, "var(--m-white)"), 0, -51 * sc, 0));
  g.append(...parts);
  g.p = { armL, armR, head, torso, legL, legR };
  g.sc = sc;
  return g;
}
export const vigile = (sc = 1.5) => human({ sc, torso: PAL.amb, stripe: "var(--m-white)", hat: "var(--m-white)" });
export const worker = (sc = 1.5) => human({ sc, torso: "#e8742c", sleeve: "#e8742c", legs: "var(--m-dark2)", hat: PAL.amb, stripe: "var(--m-white)" });
export const cook = (sc = 1.6) => human({ sc, torso: "var(--m-white)", sleeve: "var(--m-white)", legs: "var(--m-dark2)", apron: true, toque: true });
/** utente di spalle: il personaggio di binaryRoom.js (stessi path e proporzioni) */
export function personBack(w = 150) {
  const svg = svgNode("svg", { viewBox: "112 196 256 128", width: w, height: w / 2, "aria-hidden": "true" });
  svg.append(
    svgNode("path", { d: "M120 320C120 282 172 268 240 268s120 14 120 52z", fill: "#3b5bdb" }),
    svgNode("rect", { x: 226, y: 240, width: 28, height: 34, rx: 0, fill: "#e2b48c" }),
    svgNode("circle", { cx: 240, cy: 232, r: 32, fill: "#3a2a22" })
  );
  return sprite(svg);
}

/* ---------- auto ---------- */
export function car(c, o = {}) {
  const g = group([], "car");
  const k = o.sc || 1;
  const B = (w, h, d, col, a) => box(w * k, h * k, d * k, { c: col, a });
  const parts = [
    at(B(64, 12, 30, c), 0, -5 * k, 0),
    at(B(30, 12, 26, o.amb ? c : "var(--m-glass)"), -6 * k, -17 * k, 0),
    at(B(31, 2, 27, c), -6 * k, -29 * k, 0),
  ];
  [[-20, -15], [20, -15], [-20, 15], [20, 15]].forEach(([x, z]) => parts.push(at(B(10, 8, 5, "var(--m-dark)"), x * k, 0, z * k)));
  [-9, 9].forEach((z) => { parts.push(at(B(2, 3, 5, "#ffe58a"), 32 * k, -9 * k, z * k)); parts.push(at(B(2, 3, 5, "#ff5a4d"), -32 * k, -9 * k, z * k)); });
  if (o.amb) {
    parts.push(at(B(66, 3, 31, PAL.ros), 0, -9 * k, 0));
    parts.push(at(B(10, 3, 31.5, PAL.ros), -6 * k, -22 * k, 0), at(B(3, 10, 31.5, PAL.ros), -6 * k, -19 * k, 0));
    const l1 = at(B(5, 3, 8, PAL.blu), -6 * k, -31 * k, -8 * k); l1.classList.add("blink");
    const l2 = at(B(5, 3, 8, PAL.ros), -6 * k, -31 * k, 8 * k); l2.classList.add("blink");
    l2.style.animationDelay = ".25s";
    parts.push(l1, l2);
    g.lights = [l1, l2];
  }
  g.append(...parts);
  return g;
}

/* ---------- stage ---------- */
export class Run {
  constructor() { this.dead = false; this.rej = new Set(); this.inst = false; }
  wait(ms) {
    return new Promise((res, rej) => {
      if (this.dead) return rej(CANCEL);
      if (this.inst || ms <= 0) return res();
      let f;
      const t = setTimeout(() => { this.rej.delete(f); res(); }, ms * K());
      f = () => { clearTimeout(t); rej(CANCEL); };
      this.rej.add(f);
    });
  }
  kill() { this.dead = true; this.rej.forEach((f) => f()); this.rej.clear(); }
}
export const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

export class Stage {
  constructor(root) {
    this.root = root;
    this.view = el("div", "mk-view");
    this.world = el("div", "mk-world");
    this.view.append(this.world);
    this.cap = el("div", "mk-cap", [txt("")], { "aria-live": "polite", role: "status" });
    this.tags = el("div", "mk-tag");
    this.ov = el("div", "mk-ov");
    this.flashEl = el("div", "mk-flash");
    root.append(this.view, this.flashEl, this.tags, this.ov, this.cap);
    this.cam = { x: 0, y: 0, z: 0, yaw: 0, pitch: 50, dist: 700 };
    this._raf = 0;
  }
  u() { return Math.max(0.5, Math.min(1.5, this.root.clientWidth / 900)); }
  applyCam() {
    const c = this.cam;
    this.world.style.setProperty("--yaw", c.yaw);
    this.world.style.setProperty("--pitch", c.pitch);
    this.world.style.transform = `scale(${this.u()}) translateZ(${-c.dist}px) rotateX(${-c.pitch}deg) rotateY(${c.yaw}deg) translate3d(${-c.x}px,${-c.y}px,${-c.z}px)`;
  }
  setCam(c) { Object.assign(this.cam, c); cancelAnimationFrame(this._raf); this.applyCam(); }
  camTo(run, c, ms) {
    cancelAnimationFrame(this._raf);
    if (run.inst || ms <= 0) { this.setCam(c); return Promise.resolve(); }
    const from = { ...this.cam }, t0 = performance.now(), dur = ms * K();
    const keys = Object.keys(c);
    const step = (now) => {
      if (run.dead) return;
      const p = Math.min(1, (now - t0) / dur), e = ease(p);
      keys.forEach((k) => { this.cam[k] = from[k] + (c[k] - from[k]) * e; });
      this.applyCam();
      if (p < 1) this._raf = requestAnimationFrame(step);
    };
    this._raf = requestAnimationFrame(step);
    return run.wait(ms);
  }
  clear() {
    cancelAnimationFrame(this._raf);
    this.world.replaceChildren(); this.tags.replaceChildren(); this.ov.replaceChildren();
    this.cap.textContent = ""; this.flashEl.classList.remove("on");
    const gr = plane(9000, 9000, "var(--m-ground)", 1); this.world.append(gr);
  }
  sceneBg(kind) { this.root.dataset.bg = kind; }
}

/** contesto di una run: scorciatoie per le regie dei passi */
export class Ctx {
  constructor(stage, run, hooks) { this.S = stage; this.run = run; this.hooks = hooks || {}; }
  wait(ms) { return this.run.wait(ms); }
  go(e, p, ms = 600, ez = "ease") {
    e.style.transitionDuration = (this.run.inst ? 0 : ms * K()) + "ms";
    e.style.transitionTimingFunction = ez;
    put(e, p);
    return e;
  }
  /** muove e attende */
  async mv(e, p, ms, ez) { this.go(e, p, ms, ez); await this.wait(ms); }
  cam(c, ms = 1200) { return this.S.camTo(this.run, c, ms); }
  say(t) {
    const c = this.S.cap;
    if (c.textContent === t) return;
    c.textContent = t;
    if (!this.run.inst) { c.classList.remove("pop"); void c.offsetWidth; c.classList.add("pop"); }
  }
  lg(i) { this.hooks.legend && this.hooks.legend(i); }
  tag(t, hi) { const c = el("span", "mk-chip" + (hi ? " mk-chip--hi" : ""), [txt(t)]); this.S.tags.append(c); return c; }
  clearTags() { this.S.tags.replaceChildren(); }
  add(e, p, parent) { (parent || this.S.world).append(e); if (p) put(e, p); return e; }
  async flash(ms = 350) {
    this.S.flashEl.classList.add("on");
    await this.wait(ms);
  }
  unflash() { this.S.flashEl.classList.remove("on"); }
  ring(e, cls) { const r = el("div", "ring"); (e).append(r); void r.offsetWidth; r.classList.add("go"); setTimeout(() => r.remove(), 1400); }
  /** sposta un tesseratto lungo una spezzata (lista di [x,y,z]) a velocità costante */
  async path(e, pts, msPerSeg = 500, ez = "linear") {
    for (const [x, y, z] of pts) { this.go(e, { x, y, z }, msPerSeg, ez); await this.wait(msPerSeg); }
  }
}
