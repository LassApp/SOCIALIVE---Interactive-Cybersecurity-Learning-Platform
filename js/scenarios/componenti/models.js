import { CANCEL, K, PAL, at, box, car, cook, ease, el, group, numTag, personBack, plane, put, sprite, txt, vigile, wallp } from "./engine.js";
import { $ } from "./view.js";

/* ===================== MOCKUP — ambientazioni e modelli dei componenti ===================== */
export const CAT = {
  doc: { n: "Documenti", g: "▤", c: PAL.blu },
  foto: { n: "Fotografie", g: "▣", c: PAL.amb },
  video: { n: "Video", g: "▶", c: PAL.ver },
  prog: { n: "Programmi", g: "⚙", c: PAL.ros },
  altro: { n: "Altri file", g: "◆", c: "var(--m-metal2)" },
};
export const CATK = Object.keys(CAT);
export const wrapInner = (html) => { const d = el("div"); d.innerHTML = html; return d; };

/* ---------- incrocio ---------- */
export const DIRS = {
  S: { ry: 90, sp: (i) => ({ x: 36, z: 104 + i * 84 }), ex: { x: 36, z: -430 } },
  N: { ry: -90, sp: (i) => ({ x: -36, z: -104 - i * 84 }), ex: { x: -36, z: 430 } },
  E: { ry: 180, sp: (i) => ({ x: 104 + i * 84, z: -36 }), ex: { x: -430, z: -36 } },
  W: { ry: 0, sp: (i) => ({ x: -104 - i * 84, z: 36 }), ex: { x: 430, z: 36 } },
};
export function crossing(c, o = {}) {
  const g = c.add(group(), { x: o.x || 0, z: o.z || 0 });
  const wide = o.wide ?? 44;
  g.append(plane(7000, 7000, "var(--m-ground)", 0));
  g.append(plane(900, 92 + wide, "var(--m-road)", -0.6), plane(92 + wide, 900, "var(--m-road)", -0.6));
  g.append(plane(92 + wide, 92 + wide, "var(--m-road2)", -0.9));
  for (let i = -4; i <= 4; i++) {
    if (Math.abs(i) < 2) continue;
    g.append(at(plane(22, 3, "var(--m-line)", -1.2), i * 52 + Math.sign(i) * 4, 0, 0), at(plane(3, 22, "var(--m-line)", -1.2), 0, 0, i * 52 + Math.sign(i) * 4));
  }
  const half = 46 + wide / 2;
  [[-1, 1], [1, 1], [-1, -1], [1, -1]].forEach(([sx, sz]) => {
    g.append(at(box(260, 5, 260, { c: "var(--m-side)" }), sx * (half + 130), 0, sz * (half + 130)));
  });
  if (!o.noBuildings) {
    [[-1, -1, 120], [1, -1, 90], [-1, 1, 40], [1, 1, 30]].forEach(([sx, sz, h], i) => {
      g.append(at(box(130, h, 130, { c: i % 2 ? "var(--m-wall)" : "var(--m-metal)" }), sx * (half + 120), -5, sz * (half + 120)));
    });
  }
  {
    for (let k = -3; k <= 3; k++) {
      [[k * 11, half + 14, 7, 22], [k * 11, -half - 14, 7, 22]].forEach(([x, z, w, d]) => g.append(at(plane(w, d, "var(--m-line)", -1.2), x, 0, z)));
      [[half + 14, k * 11, 22, 7], [-half - 14, k * 11, 22, 7]].forEach(([x, z, w, d]) => g.append(at(plane(w, d, "var(--m-line)", -1.2), x, 0, z)));
    }
  }
  return g;
}
export const CAR_COLORS = [PAL.blu, PAL.ver, "var(--m-metal)", PAL.amb, "#8e5bd9", PAL.inf, "var(--m-white)", PAL.ros];
/** crea un'auto in coda; n = numero d'arrivo (etichetta) */
export function queueCar(c, parent, dir, i, color, n, o = {}) {
  const d = DIRS[dir], p = d.sp(i);
  const cr = car(color, { sc: 1.15, ...o });
  const t = numTag(n);
  at(t, 0, -44, 0);
  cr.append(t);
  cr._tag = t;
  parent.append(cr);
  put(cr, { x: p.x, z: p.z, ry: d.ry });
  cr.dr = dir;
  return cr;
}
/** l'auto attraversa e esce; restituisce la fine del movimento */
export async function drive(c, cr, ms = 1500, to) {
  const d = DIRS[cr.dr];
  c.go(cr, { ...(to || d.ex) }, ms, "ease-in");
  await c.wait(ms);
}

/* ---------- CPU 3D ---------- */
export function cpu3d(sz = 86) {
  const g = group([], "cpu3d");
  const pcb = at(box(sz, 6, sz, { c: "var(--m-pcb)" }), 0, 0, 0);
  const pads = [];
  for (let i = -3; i <= 3; i++) pads.push(at(box(4, 1.5, sz * 0.92, { c: "var(--m-gold)" }), i * (sz / 8), -6, 0));
  const die = at(box(sz * 0.62, 5, sz * 0.62, { c: "#2a2f3a" }), 0, -6, 0);
  g.cores = [];
  for (let r = 0; r < 2; r++) for (let k = 0; k < 4; k++) {
    const cw = (sz * 0.62) / 4.6;
    const cc = at(box(cw, 6, cw * 1.5, { c: "#4a5368" }), (k - 1.5) * (cw * 1.15), -11, (r - 0.5) * (cw * 1.7));
    g.cores.push(cc);
  }
  const lid = at(box(sz * 0.74, 9, sz * 0.74, { c: "var(--m-metal)" }), 0, -6, 0);
  lid.f.t.append(el("b", "", [txt("CPU")]));
  lid.f.t.style.cssText += ";font:800 18px var(--sl-font-family-base);color:#2a2f3a;letter-spacing:.1em";
  g.append(pcb, ...pads, die, ...g.cores, lid);
  g.lid = lid; g.die = die; g.pcb = pcb;
  return g;
}
/** blocchi che “pulsano” quando il core è acceso */
export function coreOn(c, cc, on, col = PAL.amb) {
  cc.style.setProperty("--c", on ? col : "#4a5368");
  cc.classList.toggle("glow", on);
}

/* ---------- Hard disk 3D ---------- */
export function hdd3d() {
  const g = group([], "hdd3d");
  const base = at(box(180, 16, 140, { c: "var(--m-metal2)" }), 0, 0, 0);
  const rim = at(box(168, 3, 128, { c: "var(--m-dark2)" }), 0, -16, 0);
  g.append(base, rim);
  g.discs = [];
  [0, 1].forEach((i) => {
    const pivot = group([], "t3");
    put(pivot, { y: -19 - i * 7, rx: 90 });
    const d = el("div", "disc spin3");
    Object.assign(d.style, { position: "absolute", left: "-58px", top: "-58px", width: "116px", height: "116px", borderRadius: "50%", background: "conic-gradient(from 0deg,#cfd6e2,#8a94a6,#e8edf5,#6e788a,#cfd6e2)", boxShadow: "inset 0 0 0 4px rgba(0,0,0,.25),inset 0 0 0 28px rgba(255,255,255,.12)" });
    d.append(el("div", "", [], {}));
    pivot.append(d);
    g.append(pivot); g.discs.push(d);
  });
  const hub = at(box(12, 10, 12, { c: "#aab2c0" }), 0, -34, 0);
  const arm = group([], "arm");
  at(arm, 66, -30, -46);
  arm.append(at(box(80, 3, 8, { c: "#d9dee8" }), -38, 0, 0), at(box(7, 5, 12, { c: "var(--m-dark)" }), -80, 0, 0));
  put(arm, { ry: -24 });
  g.arm = arm;
  const lid = at(box(176, 4, 134, { c: "var(--m-glass)" }), 0, -38, 0);
  lid.classList.add("ghost");
  g.append(hub, arm, lid);
  g.lid = lid; g.base = base;
  return g;
}
/** velocità di rotazione dei piatti: rampa graduale verso `to` (1 = regime, 0 = fermo) */
export async function spinRate(c, hd, to, ms = 2800, onRate) {
  const an = hd.discs.flatMap((d) => d.getAnimations());
  const from = an.length ? an[0].playbackRate : 1;
  const apply = (r) => { an.forEach((a) => { a.playbackRate = r; }); onRate && onRate(r); };
  if (c.run.inst || ms <= 0) { apply(to); return; }
  const t0 = performance.now(), dur = ms * K();
  await new Promise((res, rej) => {
    const step = (now) => {
      if (c.run.dead) return rej(CANCEL);
      const p = Math.min(1, (now - t0) / dur), e = to < from ? 1 - (1 - p) * (1 - p) : p * p;
      apply(from + (to - from) * e);
      if (p < 1) requestAnimationFrame(step); else res();
    };
    requestAnimationFrame(step);
  });
}
/** posizione sul piatto (settore n su 12) */
export const sector = (n, r = 40) => { const a = (n / 12) * Math.PI * 2; return { x: Math.cos(a) * r, z: Math.sin(a) * r }; };

/* ---------- RAM 3D ---------- */
export function ram3d() {
  const g = group([], "ram3d");
  const slot = at(box(150, 10, 14, { c: "var(--m-dark2)" }), 0, 0, 0);
  const mod = group([], "t3");
  put(mod, { y: -10 });
  mod.append(at(box(140, 52, 4, { c: "var(--m-pcb)" }), 0, 0, 0));
  for (let i = 0; i < 8; i++) mod.append(at(box(11, 12, 2.6, { c: "#14171d" }), -52 + i * 15, -26, 2.2));
  for (let i = 0; i < 20; i++) mod.append(at(box(3, 7, 4.4, { c: "var(--m-gold)" }), -63 + i * 6.6, -2, 0));
  g.append(slot, mod);
  g.mod = mod;
  return g;
}
/** sezione interna del modulo: griglia di slot (cells) */
export function ramPanel(cols, rows, o = {}) {
  const cw = o.cw || 48, ch = o.ch || 38;
  const W = cols * cw + (cols + 1) * 6, H = rows * ch + (rows + 1) * 6;
  const p = wallp(W, H, "#0f1620", 0);
  p.style.display = "grid";
  p.style.gridTemplateColumns = `repeat(${cols},${cw}px)`;
  p.style.gridAutoRows = ch + "px";
  p.style.gap = "6px"; p.style.padding = "6px"; p.style.placeContent = "center";
  p.style.borderRadius = "8px"; p.style.boxShadow = "0 0 0 3px var(--m-gold)";
  p.cells = [];
  for (let i = 0; i < cols * rows; i++) {
    const cell = el("div", "cell");
    Object.assign(cell.style, { border: "2px dashed #5d6b83", borderRadius: "5px", font: "700 10px var(--sl-font-family-base)", color: "#9fb0c8", display: "grid", placeItems: "center", transition: "all .4s" });
    p.append(cell); p.cells.push(cell);
  }
  p.dims = { W, H, cw, ch, cols, rows };
  return p;
}
export const cellPos = (p, i) => {
  const { W, H, cw, ch, cols } = p.dims;
  const col = i % cols, row = Math.floor(i / cols);
  return { x: -W / 2 + 6 + cw / 2 + col * (cw + 6), y: -H + 6 + ch / 2 + row * (ch + 6) };
};
export const APPS = [
  { k: "mus", n: "Musica", g: "♪" }, { k: "vid", n: "Video", g: "▶" }, { k: "gio", n: "Gioco", g: "◈" },
  { k: "msg", n: "Messaggi", g: "✉" }, { k: "web", n: "Browser", g: "◎" },
];
export function appTile(a) {
  return sprite(el("div", "", [txt(a.g + " " + a.n)]), true);
}

/* ---------- ROM / chip ---------- */
export function rom3d() {
  const g = group([], "rom3d");
  const pcb = at(box(170, 5, 120, { c: "var(--m-pcb)" }), 0, 0, 0);
  g.append(pcb);
  for (let i = 0; i < 4; i++) [-1, 1].forEach((s) => g.append(at(box(5, 2.5, 12, { c: "#cfd5df" }), -27 + i * 18, -5, s * 38)));
  const chip = at(box(90, 10, 60, { c: "#16191f" }), 0, -5, 0);
  chip.f.t.append(el("b", "", [txt("FIRMWARE")]), el("i", "", [txt("FLASH · non volatile")]));
  chip.f.t.style.cssText += ";flex-direction:column;font:800 14px var(--sl-font-family-base);color:#e6ecf5;letter-spacing:.08em;display:flex;align-items:center;justify-content:center;text-align:center";
  chip.f.t.querySelector("i").style.cssText = "font:600 10px var(--sl-font-family-base);letter-spacing:0;color:#9fb0c8;font-style:normal";
  g.append(chip);
  g.append(at(box(8, 1, 8, { c: "#2a2f3a" }), -34, -15.2, -20));
  g.chip = chip;
  return g;
}
export function ecu3d() {
  const g = group([], "ecu3d");
  const body = at(box(76, 16, 50, { c: "var(--m-metal)" }), 0, 0, 0);
  body.f.t.append(el("b", "", [txt("CENTRALINA")]));
  body.f.t.style.cssText += ";font:800 11px var(--sl-font-family-base);color:#232831;letter-spacing:.1em";
  g.append(body, at(box(16, 10, 50, { c: "var(--m-dark)" }), 44, -3, 0));
  g.body = body;
  return g;
}

/* ---------- postazione con utente di spalle e monitor ---------- */
export function room(c, o = {}) {
  const g = c.add(group(), { x: o.x || 0, z: o.z || 0 });
  g.append(plane(560, 440, "var(--m-wall)", -0.5));
  const top = at(box(300, 6, 110, { c: "var(--m-wood)" }), 0, -54, 0);
  g.append(top);
  [[-140, -45], [140, -45], [-140, 45], [140, 45]].forEach(([x, z]) => g.append(at(box(7, 54, 7, { c: "var(--m-wood2)" }), x, 0, z)));
  g.append(at(box(44, 3, 28, { c: "var(--m-dark2)" }), 0, -60, -22), at(box(9, 24, 7, { c: "var(--m-dark2)" }), 0, -63, -22));
  const frame = at(box(256, 150, 8, { c: "var(--m-dark)" }), 0, -86, -22);
  const scrWrap = el("div", "fc t3");
  Object.assign(scrWrap.style, { width: "240px", height: "134px", left: "-120px", top: "-228px", transform: "translateZ(-17.5px)", backfaceVisibility: "visible", display: "block", padding: "0", background: "#0d1117", overflow: "hidden" });
  g.append(frame);
  const scrAnchor = group([]);
  scrAnchor.append(scrWrap);
  g.append(scrAnchor);
  g.scr = scrWrap; g.frame = frame;
  g.append(at(box(78, 3, 24, { c: "var(--m-dark2)" }), 0, -60, 30));
  g.speakers = [-1, 1].map((s) => {
    const sp = at(box(26, 52, 24, { c: "var(--m-dark2)" }), s * 150, -60, -28);
    sp.append(at(plane(16, 16, "#0a0c10", 0), 0, -22, 12.2));
    const cone = at(box(16, 16, 1, { c: "#0a0c10" }), 0, -14, 12.4);
    sp.append(cone);
    g.append(sp);
    return sp;
  });
  if (!o.noPerson) { g.person = personBack(170); at(g.person, 0, -40, 88); g.append(g.person); }
  return g;
}
export function setScreen(g, node) { g.scr.replaceChildren(node); }
export const scrBase = (kids, bg) => { const s = el("div", "scr", kids); if (bg) s.style.background = bg; return s; };
export const U = (css, kids, cls = "ui") => { const d = el("div", cls, kids); d.style.cssText += ";" + css; return d; };
export function scrVideo(o = {}) {
  const tri = U("left:50%;top:50%;transform:translate(-50%,-50%);width:0;height:0;border-left:22px solid #fff;border-top:14px solid transparent;border-bottom:14px solid transparent", [], "");
  const player = U("left:6px;top:6px;width:150px;height:92px;background:linear-gradient(135deg,#4f6bff,#1fa971 60%,#e3a008);border-radius:4px", [], "ui");
  const mount = U("left:0;bottom:0;width:100%;height:46%;background:#2a3b57;clip-path:polygon(0 100%,18% 30%,34% 70%,55% 10%,78% 60%,100% 30%,100% 100%)", [], "ui");
  player.append(mount);
  if (!o.noTri) player.append(tri);
  const bar = U("left:6px;top:102px;width:150px;height:5px;background:#333;border-radius:3px", [U("left:0;top:0;height:5px;width:" + (o.prog || 38) + "%;background:#e1483d;border-radius:3px", [], "ui")], "ui");
  const title = U("left:6px;top:112px;font:700 11px var(--sl-font-family-base);color:#e6ecf5", [txt("VideoPlay · Paesaggi dall'alto")], "ui");
  const chat = U("left:164px;top:6px;width:70px;height:122px;background:#18202d;border-radius:4px", [], "ui");
  ["Ciao!", "Ci vediamo?", "Sì, alle 6"].forEach((t, i) => chat.append(U(`left:${i % 2 ? 14 : 4}px;top:${6 + i * 24}px;padding:3px 5px;background:${i % 2 ? "#1fa971" : "#3b4a66"};border-radius:6px;font:700 9px var(--sl-font-family-base);color:#fff`, [txt(t)], "ui")));
  chat.append(U("left:4px;bottom:4px;width:62px;height:14px;background:#2a3446;border-radius:7px;font:600 8px var(--sl-font-family-base);color:#9fb0c8;padding-left:5px;justify-content:flex-start", [txt("Chiacchierio…")], "ui"));
  const s = scrBase([player, bar, title, chat]);
  s.player = player; s.chat = chat; s.bar = bar.firstChild;
  return s;
}
export function scrBuffer() {
  const s = scrBase([U("inset:0;background:rgba(0,0,0,.5);flex-direction:column;gap:6px;font:700 12px var(--sl-font-family-base)", [U("position:static;width:30px;height:30px;border-radius:50%;border:4px solid #fff;border-top-color:transparent", [], "spin3"), txt("In arrivo nuove informazioni…")])]);
  return s;
}
export const gridWrap = (cls) => el("div", cls);
export function scrFiles(selected) {
  const s = scrBase([U("left:0;top:0;width:100%;height:18px;background:#2a3446;font:700 10px var(--sl-font-family-base);justify-content:flex-start;padding-left:8px", [txt("Questo computer › Immagini")], "ui")]);
  ["Vacanze", "Lavoro", "Mare"].forEach((n, i) => s.append(U(`left:${12 + i * 74}px;top:34px;width:64px;height:48px;flex-direction:column;font:700 10px var(--sl-font-family-base)`, [U("position:static;width:40px;height:28px;background:#e3a008;border-radius:3px 3px 5px 5px", [], "ui"), txt(n)], "ui")));
  s.sel = [];
  ["foto-1", "foto-2", "foto-mare"].forEach((n, i) => { const t = U(`left:${12 + i * 74}px;top:92px;width:64px;height:40px;flex-direction:column;font:700 9px var(--sl-font-family-base);opacity:0`, [U("position:static;width:50px;height:26px;background:linear-gradient(135deg,#1e9de3,#1fa971);border-radius:3px", [], "ui"), txt(n)], "ui"); s.append(t); s.sel.push(t); });
  s.cursor = U("left:20px;top:60px;width:0;height:0;border-left:7px solid #fff;border-top:14px solid transparent;transform:rotate(-20deg);filter:drop-shadow(0 1px 1px #000);transition:all .9s", [], "ui");
  s.append(s.cursor);
  return s;
}
export function scrPhoto() {
  return scrBase([U("inset:8px;background:linear-gradient(#7ec3ff 0 55%,#3b9a6b 55%);border-radius:4px", [U("left:34%;top:18%;width:34px;height:34px;border-radius:50%;background:#ffe58a", [], "ui"), U("left:0;bottom:0;width:100%;height:46%;background:#2a6b8f;clip-path:polygon(0 30%,100% 0,100% 100%,0 100%)", [], "ui")], "ui"), U("left:8px;bottom:12px;font:700 10px var(--sl-font-family-base);background:rgba(0,0,0,.6);padding:2px 6px;border-radius:4px", [txt("foto-mare")], "ui")]);
}
export function scrDoc(text, saved) {
  const s = scrBase([U("left:0;top:0;width:100%;height:18px;background:#2a5bd7;font:700 10px var(--sl-font-family-base);justify-content:flex-start;padding-left:8px", [txt("Scrittura · Ricetta.doc")], "ui")], "#f4f5f7");
  s.sheet = U("left:20px;top:26px;width:200px;height:100px;background:#fff;color:#1a1c21;font:700 12px var(--sl-font-family-base);justify-content:flex-start;align-items:flex-start;padding:8px;line-height:1.35;text-align:left;flex-direction:column", [], "ui");
  s.sheet.textContent = text || "";
  s.save = U("right:8px;top:2px;height:14px;padding:0 8px;background:#fff;color:#2a5bd7;font:800 9px var(--sl-font-family-base);border-radius:3px", [txt("Salva")], "ui");
  s.append(s.sheet, s.save);
  return s;
}
export function scrDesk(withIcons) {
  const s = scrBase([], "linear-gradient(135deg,#25396b,#4f6bff)");
  if (withIcons) ["Documenti", "Foto", "Video"].forEach((n, i) => s.append(U(`left:${14 + i * 54}px;top:14px;width:48px;height:42px;flex-direction:column;font:700 9px var(--sl-font-family-base)`, [U("position:static;width:28px;height:22px;background:#fff;border-radius:3px;opacity:.9", [], "ui"), txt(n)], "ui")));
  return s;
}
export function scrBoot(stage) {
  const s = scrBase([], "#000");
  s.msg = U("inset:0;flex-direction:column;gap:6px;font:700 12px var(--sl-font-family-base);color:#cfe0ff", [], "ui");
  s.append(s.msg);
  return s;
}

/* ---------- magazzino ---------- */
export function rack(levels = 3, bays = 3) {
  const w = bays * 38 + 10, g = group([], "rack"), lh = 44;
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => g.append(at(box(4, levels * lh + 6, 4, { c: "#3b6fd4" }), sx * (w / 2), 0, sz * 18)));
  for (let l = 0; l <= levels; l++) g.append(at(box(w, 3, 40, { c: "#e8742c" }), 0, -l * lh, 0));
  g.slots = [];
  for (let l = 0; l < levels; l++) for (let b = 0; b < bays; b++) g.slots.push({ x: -w / 2 + 24 + b * 38, y: -l * lh - 3, z: 0, l, b });
  g.w = w;
  return g;
}
export function crate(k, sc = 1) {
  const cat = CAT[k];
  const b = box(32 * sc, 24 * sc, 28 * sc, { c: cat.c });
  const lab = (f) => { f.append(el("b", "", [txt(cat.g)])); f.style.cssText += ";font:800 " + 16 * sc + "px var(--sl-font-family-base);color:#fff;text-shadow:0 1px 2px #000"; };
  lab(b.f.fr); lab(b.f.t); lab(b.f.r);
  b.k = k;
  return b;
}
export function warehouseShell(c, o = {}) {
  const g = c.add(group(), { x: o.x || 0, z: o.z || 0 });
  g.append(plane(o.w || 560, o.d || 420, "#b9bfca", 0));
  g.append(at(wallp(o.w || 560, 110, "var(--m-wall)"), 0, 0, -(o.d || 420) / 2));
  return g;
}
export function kitchenShell(c, o = {}) {
  const g = c.add(group(), { x: o.x || 0, z: o.z || 0 });
  g.append(plane(o.w || 560, 420, "#c9c2b4", 0));
  g.append(at(wallp(o.w || 560, 130, "var(--m-wall)"), 0, 0, -200));
  const cred = at(box(320, 90, 34, { c: "var(--m-wood2)" }), 0, 0, -178);
  [-1, 0, 1].forEach((i) => cred.append(at(box(2, 70, 1, { c: "#2a1f16" }), i * 100 + 50, -10, 18)));
  cred.append(at(box(318, 3, 1, { c: "#2a1f16" }), 0, -70, 18));
  g.append(cred);
  g.cred = cred;
  const bank = at(box(300, 56, 80, { c: "var(--m-wood2)" }), 0, 0, -30);
  const topb = at(box(306, 5, 86, { c: "var(--m-wood)" }), 0, -56, -30);
  g.append(bank, topb);
  g.bank = bank;
  return g;
}
/** scrivania neutra (coordinate assolute: il gruppo sta nell'origine) */
export function deskShell(c, o = {}) {
  const x = o.x || 0, g = c.add(group());
  g.append(at(plane(o.w || 440, 340, "#c9c2b4", 0), x, 0, 0));
  g.append(at(wallp(o.w || 440, 120, "var(--m-wall)"), x, 0, -170));
  g.append(at(box(200, 6, 90, { c: "var(--m-wood)" }), x, -54, -30));
  [[-90, -60], [90, -60], [-90, 0], [90, 0]].forEach(([dx, dz]) => g.append(at(box(7, 54, 7, { c: "var(--m-wood2)" }), x + dx, 0, dz)));
  return g;
}
/** oggetti della cucina: ognuno con il suo ingresso */
export const ITEMS = [
  { id: "carta", mk: () => { const b = box(14, 22, 14, { c: "var(--m-white)" }); b.append(at(box(5, 23, 5, { c: "#b7a98a" }), 0, 0, 0)); return b; }, slot: [-125, 8], enter: "roll" },
  { id: "olio", mk: () => box(9, 28, 9, { c: PAL.amb }), slot: [-98, 0], enter: "hop" },
  { id: "sale", mk: () => box(9, 14, 9, { c: "var(--m-white)" }), slot: [-80, 6], enter: "hop" },
  { id: "pepe", mk: () => box(9, 14, 9, { c: "#3a2f2a" }), slot: [-66, 4], enter: "hop" },
  { id: "ciotola1", mk: () => box(26, 9, 26, { c: PAL.inf }), slot: [-30, 8], enter: "drop" },
  { id: "ciotola2", mk: () => box(22, 9, 22, { c: PAL.inf }), slot: [-30, 8, 9], enter: "drop" },
  { id: "mestolo", mk: () => { const b = box(36, 4, 4, { c: "var(--m-metal)" }); b.append(at(box(10, 7, 10, { c: "var(--m-metal)" }), 18, 0, 0)); return b; }, slot: [20, 16], enter: "swing" },
  { id: "padella", mk: () => { const b = box(32, 5, 32, { c: "#2a2f3a" }); b.append(at(box(26, 3, 5, { c: "#2a2f3a" }), 28, -1, 0)); return b; }, slot: [58, 4], enter: "slide" },
  { id: "pomodoro", mk: () => box(11, 11, 11, { c: PAL.ros }), slot: [100, 14], enter: "hop" },
  { id: "zucchina", mk: () => box(26, 7, 7, { c: PAL.ver }), slot: [104, -6], enter: "hop" },
  { id: "coltello", mk: () => { const b = box(24, 2, 5, { c: "var(--m-metal)" }); b.append(at(box(10, 3, 5, { c: "#2a1f16" }), -16, 0, 0)); return b; }, slot: [128, 14], enter: "swing" },
];

/* ---------- auto con centralina (ROM) ---------- */
export function bigCar() {
  const c = car("var(--m-metal)", { sc: 3.1 });
  return c;
}

/* ---------- scheda madre ---------- */
export const MB = { cpu: { x: -100, z: -30 }, ram: [{ x: 115, z: -70 }, { x: 115, z: -25 }], fw: { x: -100, z: 135 }, sata: { x: 170, z: 125 }, hd: { x: 440, z: 60 } };
/** segmento rettilineo (solo assi) di pista o strada */
export const trk = (x1, z1, x2, z2, w = 3, col = "var(--m-gold)", y = -6) => {
  const horiz = Math.abs(x2 - x1) >= Math.abs(z2 - z1), L = Math.abs(x2 - x1) + Math.abs(z2 - z1) + w;
  return at(box(horiz ? L : w, 1, horiz ? w : L, { c: col }), (x1 + x2) / 2, y, (z1 + z2) / 2);
};
export function ramMod() {
  const mod = group([], "t3");
  mod.append(at(box(140, 52, 4, { c: "var(--m-pcb)" }), 0, 0, 0));
  for (let i = 0; i < 8; i++) mod.append(at(box(11, 12, 2.6, { c: "#14171d" }), -52 + i * 15, -26, 2.2));
  for (let i = 0; i < 20; i++) mod.append(at(box(3, 7, 4.4, { c: "var(--m-gold)" }), -63 + i * 6.6, -2, 0));
  return mod;
}
export function fwChip() {
  const g = group([], "fw");
  const chip = at(box(70, 8, 46, { c: "#16191f" }), 0, 0, 0);
  chip.f.t.append(el("b", "", [txt("FIRMWARE")]), el("i", "", [txt("FLASH")]));
  chip.f.t.style.cssText += ";flex-direction:column;font:800 11px var(--sl-font-family-base);color:#e6ecf5;letter-spacing:.08em;display:flex;align-items:center;justify-content:center;text-align:center";
  chip.f.t.querySelector("i").style.cssText = "font:600 9px var(--sl-font-family-base);letter-spacing:0;color:#9fb0c8;font-style:normal";
  g.append(chip);
  for (let i = 0; i < 4; i++) [-1, 1].forEach((s) => g.append(at(box(4, 2, 9, { c: "#cfd5df" }), -21 + i * 14, 0, s * 27)));
  return g;
}
/** scheda madre vuota: PCB, alloggiamenti, piste. */
export function mb3d() {
  const g = group([], "mb3d");
  g.append(at(box(540, 6, 400, { c: "var(--m-pcb)" }), 0, 0, 0));
  g.sock = at(box(124, 4, 124, { c: "#2a2f3a" }), MB.cpu.x, -6, MB.cpu.z);
  g.slots = MB.ram.map((p) => at(box(150, 10, 14, { c: "var(--m-dark2)" }), p.x, -6, p.z));
  g.pad = at(box(80, 2, 56, { c: "#13161c" }), MB.fw.x, -6, MB.fw.z);
  g.sata = group([at(box(34, 10, 16, { c: "var(--m-dark2)" }), 0, 0, 0), ...[-12, -4, 4, 12].map((dx) => at(box(2, 11, 3, { c: "var(--m-gold)" }), dx, 0, 0))]);
  at(g.sata, MB.sata.x, -6, MB.sata.z);
  g.append(g.sock, ...g.slots, g.pad, g.sata);
  /* piste: bus CPU-RAM (3), CPU-firmware (3), CPU-connettore (2 tratti) */
  g.bus = [-70, -47, -25].map((z) => trk(-45, z, 40, z, 3));
  g.tfw = [-115, -100, -85].map((x) => trk(x, 25, x, 110, 3));
  g.tsata = [trk(-55, 25, -55, 125, 4), trk(-55, 125, 153, 125, 4)];
  g.tracks = [...g.bus, ...g.tfw, ...g.tsata];
  g.append(...g.tracks);
  /* elementi decorativi */
  g.append(at(box(150, 8, 14, { c: "var(--m-dark2)" }), 40, -6, 165), at(box(20, 36, 150, { c: "var(--m-metal2)" }), -258, -6, -30), at(box(50, 10, 16, { c: "#e8e2d6" }), -150, -6, -178));
  [-60, -30, 0, 30].forEach((z) => g.append(at(box(10, 14, 10, { c: "#2a2f3a" }), -200, -6, z), at(box(10, 2, 10, { c: "var(--m-gold)" }), -200, -20, z)));
  return g;
}
/** metafore in miniatura (coordinate locali, origine sul piano della scheda) */
export function miniCross() {
  const g = group(), road = "#59606e";
  g.append(at(box(104, 2, 30, { c: road }), 0, 0, 0), at(box(30, 2, 104, { c: road }), 0, 0, 0), at(vigile(1.5), 0, -2, 0));
  return g;
}
export function miniKitchen() {
  const g = group();
  g.append(at(box(34, 16, 100, { c: "var(--m-wood2)" }), 0, 0, 0), at(box(38, 2, 104, { c: "var(--m-wood)" }), 0, -16, 0));
  g.append(at(box(14, 3, 14, { c: "#2a2f3a" }), 0, -18, -28), at(box(12, 8, 12, { c: "var(--m-metal)" }), 0, -18, 6), at(box(5, 12, 5, { c: PAL.amb }), 0, -18, 34));
  g.append(at(cook(1.1), 34, 0, 0, { ry: -90 }));
  return g;
}
export function miniWh() {
  const g = group(), rk = rack(2, 2);
  g.append(rk);
  rk.slots.forEach((s, i) => g.append(at(crate(CATK[i % 5], 0.8), s.x, s.y, s.z)));
  return g;
}
