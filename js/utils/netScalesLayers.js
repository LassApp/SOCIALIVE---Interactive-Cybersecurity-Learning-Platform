/** netScalesLayers.js — disegno dei livelli PAN, LAN, MAN e WAN. */
/**
 * mock/layers.js — contenuto 3D di ciascuna scala (PAN, LAN, MAN, WAN).
 * Coordinate in METRI reali nello spazio condiviso: Marco sta in (0,0,0), il negozio lo contiene,
 * la città contiene il negozio, il globo contiene la città (la città è nel punto (0,0,0) della superficie).
 * I dispositivi sono ingranditi per leggibilità (dichiarato nelle semplificazioni).
 */
import { clamp, lerp, smooth, ease, mix, rotMat, mv } from "./netScalesEngine.js";
import { GEO } from "./netScalesGeo.js";

const TAU = Math.PI * 2;
const COL = {
  pan: "#4dd0e1", lan: "#ff9f43", man: "#6b8cff", wan: "#a78bfa", ok: "#3ddc97", bad: "#ff6b6b", dim: "#6b7390",
  floor: "#171d3d", wall: "#8fa0e8", body: "#2d3563", white: "#e8ecf8", dark: "#1a1e36",
};
const R_E = 6371000;
const CITY = { lat: 44.5, lon: 11.3 };

const rot = (rx = 0, ry = 0, rz = 0) => [rx, ry, rz];
const frac = (x) => x - Math.floor(x);
function mulberry(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// ---------- utilità di percorso --------------------------------------------------------
function pathLen(p) { let L = 0; for (let i = 1; i < p.length; i += 1) L += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1], p[i][2] - p[i - 1][2]); return L; }
function pathAt(p, t) {
  const L = pathLen(p); let d = clamp(t) * L;
  for (let i = 1; i < p.length; i += 1) {
    const s = Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1], p[i][2] - p[i - 1][2]);
    if (d <= s || i === p.length - 1) { const u = s ? clamp(d / s) : 0; return p[i - 1].map((v, k) => lerp(v, p[i][k], u)); }
    d -= s;
  }
  return p[p.length - 1];
}
function pathSlice(p, t) {
  if (t >= 1) return p;
  const L = pathLen(p); let d = clamp(t) * L; const out = [p[0]];
  for (let i = 1; i < p.length; i += 1) {
    const s = Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1], p[i][2] - p[i - 1][2]);
    if (d <= s) { const u = s ? d / s : 0; out.push(p[i - 1].map((v, k) => lerp(v, p[i][k], u))); return out; }
    out.push(p[i]); d -= s;
  }
  return out;
}
function arc(a, b, lift, n = 20) {
  const out = [];
  for (let i = 0; i <= n; i += 1) { const t = i / n; out.push([lerp(a[0], b[0], t), lerp(a[1], b[1], t) + Math.sin(Math.PI * t) * lift, lerp(a[2], b[2], t)]); }
  return out;
}
const rev = (p) => p.slice().reverse();

// ---------- Marco e dispositivi personali (PAN) ----------------------------------------
const PHONE = [-0.27, 1.27, 0.36];
const WATCH = [0.27, 0.9, 0.0];
const BUD_L = [0.112, 1.64, 0.01];
const BUD_R = [-0.112, 1.64, 0.01];

function drawMarco(g, st) {
  const SK = "#e2b48a", HAIR = "#2a2d3a", SHIRT = "#3f6fe0", JEANS = "#2b3260", SHOE = "#171a28";
  g.box([-0.1, 0.03, 0.03], [0.13, 0.06, 0.26], { color: SHOE });
  g.box([0.1, 0.03, 0.03], [0.13, 0.06, 0.26], { color: SHOE });
  g.box([-0.1, 0.46, 0], [0.15, 0.8, 0.17], { color: JEANS });
  g.box([0.1, 0.46, 0], [0.15, 0.8, 0.17], { color: JEANS });
  g.box([0, 1.17, 0], [0.42, 0.62, 0.23], { color: SHIRT });
  g.box([0.27, 1.14, 0], [0.1, 0.62, 0.11], { color: SHIRT });         // braccio sinistro di Marco (a destra per chi guarda)
  g.box([-0.27, 1.33, 0.02], [0.1, 0.3, 0.11], { color: SHIRT });       // braccio destro: parte alta
  g.box([-0.27, 1.2, 0.18], [0.1, 0.1, 0.34], { color: SHIRT });        // avambraccio verso il telefono
  g.box([-0.27, 1.2, 0.36], [0.1, 0.1, 0.06], { color: SK });
  g.box([0.27, 0.78, 0], [0.09, 0.1, 0.1], { color: SK });
  g.box([0, 1.51, 0], [0.09, 0.06, 0.09], { color: SK });
  g.box([0, 1.64, 0], [0.21, 0.24, 0.21], { color: SK });
  g.box([0, 1.77, -0.01], [0.23, 0.07, 0.23], { color: HAIR });
  g.box([0, 1.66, -0.105], [0.23, 0.2, 0.04], { color: HAIR });
  g.box([-0.05, 1.665, 0.108], [0.035, 0.035, 0.012], { color: "#1a1d2e" });
  g.box([0.05, 1.665, 0.108], [0.035, 0.035, 0.012], { color: "#1a1d2e" });
}

function drawPhone(g, pos, lit, scale = 1) {
  const s = scale;
  g.box(pos, [0.12 * s, 0.22 * s, 0.02 * s], { color: "#20243a", rot: rot(-0.28, 0, 0) });
  g.box([pos[0], pos[1] + 0.003, pos[2] + 0.012 * s], [0.1 * s, 0.19 * s, 0.006 * s], { color: lit ? COL.pan : "#38406a", emissive: lit, rot: rot(-0.28, 0, 0), edge: "rgba(0,0,0,0)" });
}
function drawWatch(g, lit) {
  g.prism([WATCH[0], WATCH[1] - 0.005, WATCH[2]], 0.068, 0.05, 12, { color: "#2a2f4a" });
  g.box([WATCH[0], WATCH[1], WATCH[2] + 0.07], [0.09, 0.09, 0.03], { color: "#20243a" });
  g.box([WATCH[0], WATCH[1], WATCH[2] + 0.088], [0.07, 0.07, 0.006], { color: lit ? COL.pan : "#38406a", emissive: lit, edge: "rgba(0,0,0,0)" });
}
function drawBuds(g, lit) {
  [BUD_L, BUD_R].forEach((b) => g.sphere(b, 0.034, lit ? COL.pan : "#e8ecf8", { glow: lit ? 1.6 : 0 }));
}

/** Onde a corto raggio: tre gusci (anelli orizzontale e verticale) che si espandono e svaniscono. */
function waves(g, c, color, maxR, t, a, n = 3) {
  for (let i = 0; i < n; i += 1) {
    const u = frac(t * 0.00055 + i / n);
    const r = maxR * (0.15 + 0.85 * u), al = a * (1 - u) * 0.8;
    g.ring(c, r, color, 1.6, { alpha: al, n: 40, plane: "xz" });
    g.ring(c, r, color, 1.2, { alpha: al * 0.7, n: 40, plane: "xy" });
  }
}

function drawPan(g, S, t, o = {}) {
  const p = S.pan;
  const A = o.alpha === undefined ? 1 : o.alpha;           // opacità di Marco e dispositivi
  const O = o.overlay === undefined ? 1 : o.overlay;       // opacità di aree, collegamenti, etichette
  g.alpha = A;
  const lw = ease(p.lw), lb = ease(p.lb);
  if (!o.noGround) {
    g.alpha = O * A;
    g.poly(Array.from({ length: 49 }, (_, i) => [Math.cos((i / 48) * TAU) * 2.6, 0, Math.sin((i / 48) * TAU) * 2.6]), "#161c3e", { fillA: 0.9, pass: 0 });
    g.alpha = A;
  }
  drawMarco(g, S);
  drawPhone(g, PHONE, lw > 0.98 || lb > 0.98 || p.lit > 0);
  drawWatch(g, lw > 0.98);
  drawBuds(g, lb > 0.98);

  g.alpha = O * A;
  // area personale
  const area = ease(p.area);
  if (area > 0.01) {
    const RA = 1.4;
    g.poly(Array.from({ length: 49 }, (_, i) => [Math.cos((i / 48) * TAU) * RA * area, 0.01, Math.sin((i / 48) * TAU) * RA * area]), COL.pan, { fillA: 0.12, stroke: COL.pan, strokeA: 0.9, w: 2, dash: [8, 6], pass: 0 });
    for (let m = 0; m < 4; m += 1) {
      const a0 = (m / 4) * Math.PI;
      const pts = Array.from({ length: 25 }, (_, i) => { const u = (i / 24) * Math.PI; return [Math.cos(a0) * Math.cos(u) * RA * area, Math.sin(u) * RA * area * 0.9, Math.sin(a0) * Math.cos(u) * RA * area]; });
      g.line(pts, COL.pan, 1.2, { alpha: 0.3, pass: 3 });
    }
    g.line([[0, 0.03, 0], [RA * area, 0.03, 0]], COL.pan, 2.2, { glow: 6, pass: 3 });
    g.dot([RA * area, 0.03, 0], 3.5, COL.pan, { glow: 2 });
    g.label("pan:extent", [RA * 0.5 * area, 0.03, 0], "pochi metri", { cls: "sl-reti-lbl--pan", color: COL.pan, anchor: "t", dy: 8, alpha: area });
    g.label("pan:area", [-RA * 0.72 * area, 0.01, RA * 0.72 * area], "Area della PAN", { cls: "sl-reti-lbl--pan sl-reti-lbl--strong", color: COL.pan, anchor: "c", alpha: area });
  }
  // collegamenti
  const lit = (v) => v > 0.02;
  if (lit(lw)) {
    const path = arc(PHONE, WATCH, 0.22, 24);
    g.line(pathSlice(path, lw), COL.pan, 2.6, { glow: 8, dash: [2, 7], flow: 1, alpha: 0.95 });
    if (lw < 1) { const h = pathAt(path, lw); g.dot(h, 3, COL.pan, { glow: 3 }); }
  }
  if (lit(lb)) {
    [BUD_L, BUD_R].forEach((b, i) => {
      const path = arc(PHONE, b, 0.2 + i * 0.06, 24);
      g.line(pathSlice(path, lb), COL.pan, 2.6, { glow: 8, dash: [2, 7], flow: 1, alpha: 0.95 });
      if (lb < 1) g.dot(pathAt(path, lb), 3, COL.pan, { glow: 3 });
    });
  }
  if (p.waves > 0.01) waves(g, PHONE, COL.pan, 0.55, t, p.waves);
  // etichette dei dispositivi
  const tone = (on) => (on ? COL.pan : COL.dim);
  g.label("pan:phone", [PHONE[0], PHONE[1] + 0.16, PHONE[2]], "Smartphone", { cls: "sl-reti-lbl--pan", color: tone(lw > 0.98 || lb > 0.98 || p.lit > 0), anchor: "br", dx: -2, dy: -4 });
  g.label("pan:watch", [WATCH[0], WATCH[1] - 0.08, WATCH[2]], "Smartwatch", { cls: "sl-reti-lbl--pan", color: tone(lw > 0.98), anchor: "tl", dx: 6, dy: 6 });
  g.label("pan:buds", [BUD_L[0], BUD_L[1] + 0.02, BUD_L[2]], "Auricolari Bluetooth", { cls: "sl-reti-lbl--pan", color: tone(lb > 0.98), anchor: "l", dx: 16 });
  g.alpha = A;
  g.label("pan:marco", [0, 1.98, 0], "Marco", { cls: "sl-reti-lbl--name", color: "#e8ecf8", anchor: S.z > 0.5 ? "r" : "b", dx: S.z > 0.5 ? -8 : 0, dy: S.z > 0.5 ? 14 : -4 });
  // dato (tesseratto) tra i dispositivi
  if (p.tokA > 0 && p.tokA < 1) g.token("tok:a", pathAt(arc(PHONE, WATCH, 0.22, 24), ease(p.tokA)), 40);
  if (p.tokB > 0 && p.tokB < 1) g.token("tok:b", pathAt(arc(PHONE, BUD_L, 0.2, 24), ease(p.tokB)), 40);
}

// ---------- LAN: il negozio -------------------------------------------------------------
const SHOP = { x0: -5.4, x1: 4.2, z0: -3.9, z1: 2.5 };
const ROUTER = [2.7, 1.34, -3.3];
const PC = [-1.1, 1.55, -1.0];
const POS = [1.0, 1.2, -1.0];
const PRINTER = [-3.4, 1.0, -0.6];
const CAMERA_IP = [-4.7, 2.75, -3.2];
const SHOP_PHONE = PHONE;
const CABLES = {
  pc: [[2.7, 1.0, -3.0], [2.7, 0.05, -3.0], [-1.1, 0.05, -3.0], [-1.1, 0.05, -1.55], [-1.1, 1.0, -1.55], [-1.1, 1.05, -1.0]],
  pos: [[2.7, 1.0, -2.94], [2.7, 0.05, -2.94], [1.0, 0.05, -2.94], [1.0, 0.05, -1.55], [1.0, 1.0, -1.55], [1.0, 1.08, -1.0]],
  prn: [[2.7, 1.0, -2.88], [2.7, 0.05, -2.88], [-3.4, 0.05, -2.88], [-3.4, 0.05, -1.0], [-3.4, 0.85, -0.95]],
};
const LAN_PATHS = {
  printJob: [...rev(CABLES.pc), ...CABLES.prn.slice(1)],
  wifiJob: [...arc(SHOP_PHONE, ROUTER, 0.5, 18), ...CABLES.prn.slice(0)],
};
const WIFI_PHONE = () => arc(ROUTER, SHOP_PHONE, 0.5, 22);
const WIFI_CAM = () => arc(ROUTER, CAMERA_IP, 0.5, 28);

function drawLan(g, S, t, o = {}) {
  const l = S.lan;
  const A = o.alpha === undefined ? 1 : o.alpha;
  const O = o.overlay === undefined ? 1 : o.overlay;
  const { x0, x1, z0, z1 } = SHOP;
  g.alpha = A;
  // pavimento
  g.poly([[x0, 0, z0], [x1, 0, z0], [x1, 0, z1], [x0, 0, z1]], COL.floor, { pass: 0 });
  for (let x = Math.ceil(x0); x <= x1; x += 1) g.line([[x, 0.005, z0], [x, 0.005, z1]], "#8fa0e8", 1, { alpha: 0.07, pass: 0 });
  for (let z = Math.ceil(z0); z <= z1; z += 1) g.line([[x0, 0.005, z], [x1, 0.005, z]], "#8fa0e8", 1, { alpha: 0.07, pass: 0 });
  // arredi
  g.box([0, 0.5, -1.0], [3.7, 1.0, 0.72], { color: COL.body });
  g.box([-3.4, 0.4, -0.6], [1.5, 0.8, 0.9], { color: COL.body });
  g.box([2.7, 0.5, -3.4], [1.1, 1.0, 0.62], { color: COL.body });
  g.box([-1.2, 1.3, -3.4], [0.5, 2.6, 0.5], { color: "#3b4378" });                // ostacolo (pilastro)
  // computer
  g.box([PC[0], 1.015, PC[2]], [0.5, 0.03, 0.3], { color: "#cfd6ee" });
  g.box([PC[0], 1.16, PC[2]], [0.1, 0.28, 0.1], { color: "#cfd6ee" });
  g.box(PC, [1.0, 0.6, 0.07], { color: "#23284a" });
  g.box([PC[0], PC[1], PC[2] + 0.04], [0.9, 0.5, 0.01], { color: l.ethDone ? COL.lan : "#38406a", emissive: l.ethDone > 0.5, edge: "rgba(0,0,0,0)" });
  // cassa (POS)
  g.box([POS[0], 1.08, POS[2]], [0.62, 0.16, 0.46], { color: "#cfd6ee" });
  g.box([POS[0], 1.3, POS[2] - 0.05], [0.5, 0.32, 0.05], { color: "#23284a", rot: rot(-0.3, 0, 0) });
  g.box([POS[0], 1.3, POS[2] - 0.02], [0.44, 0.26, 0.01], { color: l.ethDone ? COL.lan : "#38406a", emissive: l.ethDone > 0.5, rot: rot(-0.3, 0, 0), edge: "rgba(0,0,0,0)" });
  // stampante
  g.box([PRINTER[0], 1.0, PRINTER[2]], [0.95, 0.4, 0.68], { color: "#cfd6ee" });
  g.box([PRINTER[0], 1.23, PRINTER[2] + 0.05], [0.7, 0.05, 0.5], { color: "#9aa6cc" });
  g.box([PRINTER[0], 1.06, PRINTER[2] + 0.35], [0.7, 0.02, 0.18], { color: l.printed ? "#ffffff" : "#dfe4f4" });
  g.box([PRINTER[0] + 0.32, 1.12, PRINTER[2] + 0.35], [0.06, 0.05, 0.01], { color: l.ethDone > 0.5 ? COL.ok : "#6b7390", emissive: l.ethDone > 0.5, edge: "rgba(0,0,0,0)" });
  // router + antenne
  g.box([ROUTER[0], 1.06, ROUTER[2]], [0.64, 0.1, 0.36], { color: "#e8ecf8" });
  g.box([ROUTER[0] - 0.22, 1.32, ROUTER[2] - 0.1], [0.04, 0.42, 0.04], { color: "#cfd6ee" });
  g.box([ROUTER[0] + 0.22, 1.32, ROUTER[2] - 0.1], [0.04, 0.42, 0.04], { color: "#cfd6ee" });
  [-0.2, -0.07, 0.06, 0.19].forEach((dx, i) => g.box([ROUTER[0] + dx, 1.07, ROUTER[2] + 0.19], [0.04, 0.03, 0.01], { color: l.ethDone > 0.5 ? COL.ok : "#6b7390", emissive: l.ethDone > 0.5 && i < 4, edge: "rgba(0,0,0,0)" }));
  // telecamera
  g.prism([CAMERA_IP[0], 1.4, CAMERA_IP[2] - 0.15], 0.045, 2.8, 8, { color: "#394072" });
  g.box(CAMERA_IP, [0.36, 0.2, 0.22], { color: "#e8ecf8", rot: rot(0.12, 0.5, 0) });
  g.box([CAMERA_IP[0] + 0.12, CAMERA_IP[1] - 0.01, CAMERA_IP[2] + 0.16], [0.08, 0.08, 0.04], { color: "#111426", rot: rot(0.12, 0.5, 0) });
  // Marco e il suo smartphone nel negozio
  g.alpha = A;
  // pareti di vetro (trasparenti)
  const wallA = 0.12, wc = COL.wall;
  g.box([(x0 + x1) / 2, 0.6, z0], [x1 - x0, 1.2, 0.12], { color: wc, pass: 2, alpha: wallA });
  g.box([(x0 + x1) / 2, 0.6, z1], [x1 - x0, 1.2, 0.12], { color: wc, pass: 2, alpha: wallA });
  g.box([x0, 0.6, (z0 + z1) / 2], [0.12, 1.2, z1 - z0], { color: wc, pass: 2, alpha: wallA });
  g.box([x1, 0.6, (z0 + z1) / 2], [0.12, 1.2, z1 - z0], { color: wc, pass: 2, alpha: wallA });

  g.alpha = O * A;
  // confine della LAN
  const bd = ease(l.boundary);
  if (bd > 0.01) {
    const per = [[x0, 0.03, z0], [x1, 0.03, z0], [x1, 0.03, z1], [x0, 0.03, z1], [x0, 0.03, z0]];
    g.line(per, COL.lan, 3, { glow: 10, dash: [10, 8], flow: 0.8, alpha: bd });
    g.poly(per.slice(0, 4), COL.lan, { fillA: 0.07 * bd, pass: 0 });
    g.label("lan:bound", [x1 - 1.4, 0.03, z1], "Confine della LAN", { cls: "sl-reti-lbl--lan sl-reti-lbl--strong", color: COL.lan, anchor: "t", dy: 10, alpha: bd });
  }
  // cavi Ethernet
  const eth = [["pc", l.cPc], ["pos", l.cPos], ["prn", l.cPrn]];
  eth.forEach(([k, v]) => {
    if (v <= 0.01) return;
    g.line(pathSlice(CABLES[k], ease(v)), COL.lan, 3.4, { glow: 8, alpha: 1, bias: 0.4 });
    if (v < 1) g.dot(pathAt(CABLES[k], ease(v)), 3.4, "#ffd7a8", { glow: 3 });
  });
  // Wi-Fi: onde dal router e collegamenti punteggiati
  const wp = ease(l.wPhone), wc2 = ease(l.wCam);
  if (l.waves > 0.01) {
    for (let i = 0; i < 4; i += 1) {
      const u = frac(t * 0.00028 + i / 4);
      g.ring([ROUTER[0], 1.3, ROUTER[2]], 0.6 + 8 * u, COL.ok, 1.8, { alpha: l.waves * (1 - u) * 0.65, n: 72, plane: "xz" });
    }
  }
  if (wp > 0.01) g.line(pathSlice(WIFI_PHONE(), wp), COL.ok, 3, { glow: 7, dash: [3, 8], flow: 1 });
  if (wc2 > 0.01) {
    const path = WIFI_CAM();
    g.line(pathSlice(path, Math.min(wc2, 0.6 / 1)), COL.ok, 3, { glow: 7, dash: [3, 8], flow: 1 });
    if (wc2 > 0.6) g.line(pathSlice(path, wc2).slice(Math.floor(path.length * 0.6)), COL.ok, 2, { dash: [3, 12], flow: 1, alpha: 0.55 });
  }
  // etichette
  const on = (v) => v > 0.98;
  g.label("lan:router", [ROUTER[0], 1.8, ROUTER[2]], "Router con Wi-Fi", { cls: "sl-reti-lbl--lan", color: COL.lan, anchor: "b", dy: -2 });
  g.label("lan:pc", [PC[0], 1.95, PC[2]], "Computer", { cls: "sl-reti-lbl--lan", color: on(l.cPc) ? COL.lan : COL.dim, anchor: "b", dy: -2 });
  g.label("lan:pos", [POS[0], 1.62, POS[2]], "Cassa", { cls: "sl-reti-lbl--lan", color: on(l.cPos) ? COL.lan : COL.dim, anchor: "b", dy: -2 });
  g.label("lan:prn", [PRINTER[0], 1.35, PRINTER[2]], "Stampante", { cls: "sl-reti-lbl--lan", color: on(l.cPrn) ? COL.lan : COL.dim, anchor: "b", dy: -2 });
  g.label("lan:cam", [CAMERA_IP[0], 3.0, CAMERA_IP[2]], "Telecamera", { cls: "sl-reti-lbl--lan", color: on(wc2) ? COL.lan : COL.dim, anchor: "b", dy: -2 });
  g.label("lan:phone", [PHONE[0], 1.62, PHONE[2]], "Smartphone", { cls: "sl-reti-lbl--lan", color: on(wp) ? COL.lan : COL.dim, anchor: "tr", dx: -10, dy: 46 });
  g.label("lan:pillar", [-1.2, 2.7, -3.4], "Ostacolo", { cls: "sl-reti-lbl--tag", color: "#8d96b8", anchor: "b", alpha: wc2 });
  if (l.tags > 0.01) {
    g.label("lan:eth-tag", pathAt(CABLES.pc, 0.22), "Cavo Ethernet", { cls: "sl-reti-lbl--tag sl-reti-lbl--lan", color: COL.lan, anchor: "t", dy: 8, alpha: l.tags });
    g.label("lan:wifi-tag", pathAt(WIFI_CAM(), 0.3), "Wi-Fi", { cls: "sl-reti-lbl--tag sl-reti-lbl--wifi", color: COL.ok, anchor: "r", dx: -8, alpha: l.tags });
  }
  // dato (tesseratto)
  if (l.tokA > 0 && l.tokA < 1) g.token("tok:a", pathAt(LAN_PATHS.printJob, ease(l.tokA)), 44);
  if (l.tokB > 0 && l.tokB < 1) g.token("tok:b", pathAt(LAN_PATHS.wifiJob, ease(l.tokB)), 44);
}

// ---------- MAN: la città ----------------------------------------------------------------
const PX = 420, PZ = 360;
const SITES = {
  s1: { name: "Negozio di Marco", x: 0, z: 0, kind: "shop" },
  s2: { name: "Negozio 2", x: -3 * PX, z: 2 * PZ, kind: "shop" },
  s3: { name: "Negozio 3", x: -1 * PX, z: -3 * PZ, kind: "shop" },
  hq: { name: "Sede centrale", x: 3 * PX, z: -1 * PZ, kind: "hq" },
  u1: { name: "Ufficio 1", x: 5 * PX, z: 2 * PZ, kind: "office" },
  u2: { name: "Ufficio 2", x: 6 * PX, z: -2 * PZ, kind: "office" },
};
const CITY_CENTER = [2 * PX, 0, -0.5 * PZ];
function route(a, b, y = 16) {
  const A = SITES[a], B = SITES[b];
  const za = A.z + (B.z >= A.z ? 1 : -1) * (PZ / 2);
  return [[A.x, y, A.z], [A.x, y, za], [B.x, y, za], [B.x, y, B.z]];
}
const MAN_LINKS = {
  s1: route("s1", "hq"), s2: route("s2", "hq"), s3: route("s3", "hq"), u1: route("u1", "hq"), u2: route("u2", "hq"),
  uu: route("u1", "u2"),
  b12: route("s1", "s2", 22), b13: route("s1", "s3", 22),
};
const MAN_PATHS = {
  shopToShop: [...MAN_LINKS.s1, ...rev(MAN_LINKS.s2)],
  offices: MAN_LINKS.uu,
  alt: MAN_LINKS.b12,
};
let CITY_B = null;
function cityBuildings() {
  if (CITY_B) return CITY_B;
  const rnd = mulberry(11); const arr = [];
  const siteBlocks = new Set(Object.values(SITES).map((s) => `${Math.round(s.x / PX)},${Math.round(s.z / PZ)}`));
  for (let i = -8; i <= 10; i += 1) for (let j = -6; j <= 6; j += 1) {
    if (siteBlocks.has(`${i},${j}`)) continue;
    const cx = i * PX, cz = j * PZ;
    const dc = Math.hypot(cx - CITY_CENTER[0], cz - CITY_CENTER[2]);
    const boost = 1 + 2.1 * Math.exp(-(dc * dc) / (1500 * 1500));
    const n = 1 + Math.floor(rnd() * 3);
    for (let k = 0; k < n; k += 1) {
      const w = 90 + rnd() * 120, d = 80 + rnd() * 100;
      const ox = (rnd() - 0.5) * (300 - w), oz = (rnd() - 0.5) * (250 - d);
      arr.push({ x: cx + ox, z: cz + oz, w, d, h: (22 + rnd() * 55) * boost * 1.7, tone: rnd() });
    }
  }
  CITY_B = arr; return arr;
}
function siteMarker(g, s, V, color, lit, big) {
  // simbolo di sede: dimensione proporzionale alla vista (sempre leggibile), come un segnaposto in una mappa 3D
  const u = V * (big ? 0.05 : 0.036);
  g.box([s.x, u * 0.55, s.z], [u * 1.4, u * 1.1, u * 1.0], { color, emissive: lit, bias: 0.2 });
  g.box([s.x, u * 1.2, s.z], [u * 1.5, u * 0.14, u * 1.1], { color: mix(color, "#ffffff", 0.35), emissive: true, bias: 0.2 });
}
function drawMan(g, S, t, o = {}) {
  const m = S.man;
  const A = o.alpha === undefined ? 1 : o.alpha;
  const O = o.overlay === undefined ? 1 : o.overlay;
  const Bd = o.buildings === undefined ? 1 : o.buildings;
  const V = o.V || g.cam.V;
  g.alpha = A;
  // suolo e isolati
  const gx0 = -8 * PX - 210, gx1 = 10 * PX + 210, gz0 = -6 * PZ - 180, gz1 = 6 * PZ + 180;
  g.alpha = A * Bd;
  const inR = (x, z) => !o.R || Math.hypot(x - CITY_CENTER[0], z - CITY_CENTER[2]) < o.R;
  if (!o.R) g.poly([[gx0, 0, gz0], [gx1, 0, gz0], [gx1, 0, gz1], [gx0, 0, gz1]], "#0e1330", { pass: 0 });
  for (let i = -8; i <= 10; i += 1) for (let j = -6; j <= 6; j += 1) {
    const cx = i * PX, cz = j * PZ;
    if (!inR(cx, cz)) continue;
    g.poly([[cx - 175, 0.2, cz - 140], [cx + 175, 0.2, cz - 140], [cx + 175, 0.2, cz + 140], [cx - 175, 0.2, cz + 140]], "#161c3c", { pass: 0 });
  }
  cityBuildings().forEach((b) => {
    if (!inR(b.x, b.z)) return;
    const col = mix("#2a3270", "#4a5aa8", b.tone * 0.8);
    g.box([b.x, b.h / 2, b.z], [b.w, b.h, b.d], { color: col });
  });
  g.alpha = A;
  // area metropolitana
  const mf = ease(m.metro);
  const pts = Object.values(SITES).map((s) => [s.x, s.z]);
  const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length, cz = pts.reduce((s, p) => s + p[1], 0) / pts.length;
  g.alpha = A * O;
  if (mf > 0.01) {
    const hull = convexHull(pts).map(([x, z]) => [cx + (x - cx) * 1.22, 0.6, cz + (z - cz) * 1.22]);
    g.poly(hull, COL.man, { fillA: 0.1 * mf, stroke: COL.man, strokeA: 0.85 * mf, w: 2.4, dash: [14, 9], pass: 0 });
    g.label("man:area", [cx + (pts[3][0] - cx) * 0.2, 0.6, cz - 0.62 * PZ], "Area della MAN", { cls: "sl-reti-lbl--man sl-reti-lbl--strong", color: COL.man, anchor: "c", alpha: mf * (1 - ease(m.fail)) });
  }
  // sedi e LAN
  const failed = ease(m.fail);                 // 0 = ok, 1 = nodo centrale guasto
  Object.entries(SITES).forEach(([id, s]) => {
    const hi = ease(m[id]);
    if (hi <= 0.01) return;
    const color = s.kind === "hq" ? COL.man : COL.lan;
    g.alpha = A * O * hi;
    siteMarker(g, s, V, color, true, s.kind === "hq");
    // LAN dentro ogni sede: anello e piccoli nodi collegati
    const rr = V * 0.045;
    g.ring([s.x, 1, s.z], rr, COL.lan, 2, { glow: 6, alpha: 0.95, n: 40, pass: 3 });
    const nodes = [0, 1, 2].map((k) => [s.x + Math.cos(k * 2.1 + 0.5) * rr * 0.55, 2, s.z + Math.sin(k * 2.1 + 0.5) * rr * 0.55]);
    g.line([...nodes, nodes[0]], COL.lan, 1.6, { alpha: 0.9 });
    nodes.forEach((n) => g.dot(n, 2.6, "#ffd7a8", { glow: 1.5 }));
    g.label(`man:${id}`, [s.x, s.kind === "hq" ? 0 : V * 0.075, s.z], s.name, { cls: s.kind === "hq" ? "sl-reti-lbl--man" : "sl-reti-lbl--lan", color, anchor: s.kind === "hq" ? "t" : "b", dy: s.kind === "hq" ? 30 : -2 });
    if (m.lanTag > 0.01 && id === "s1") g.label("man:lantag", [s.x + rr, 2, s.z], "LAN", { cls: "sl-reti-lbl--tag sl-reti-lbl--lan", color: COL.lan, anchor: "l", dx: 8, alpha: m.lanTag * (1 - ease(m.fail)) });
  });
  // collegamenti
  g.alpha = A * O;
  const dead = (k) => failed > 0.5 && ["s1", "s2", "s3"].includes(k);
  Object.entries(MAN_LINKS).forEach(([k, path]) => {
    const p = ease(m.links[k] || 0);
    if (p <= 0.01) return;
    const isBackup = k.startsWith("b");
    const hubFail = failed > 0.01 && ["s1", "s2", "s3", "u1", "u2"].includes(k);
    const cut = hubFail && (k === "s1" || k === "s2" || k === "s3");
    const color = isBackup ? COL.ok : cut ? COL.dim : COL.man;
    g.line(pathSlice(path, p), color, isBackup ? 3.2 : 3.4, { glow: cut ? 0 : 9, alpha: cut ? 0.55 : 1, dash: cut ? [10, 10] : isBackup ? [12, 7] : undefined, flow: isBackup ? 1 : 0 });
    if (p < 1) g.dot(pathAt(path, p), 3.6, "#cfe0ff", { glow: 3 });
  });
  // nodo centrale (punto di collegamento) sulla sede centrale
  const hq = SITES.hq, hu = V * 0.05;
  const hubA = ease(m.hub);
  if (hubA > 0.01) {
    g.alpha = A * O * hubA;
    const col = failed > 0.5 ? COL.bad : COL.man;
    g.prism([hq.x, hu * 1.85, hq.z], hu * 0.07, hu * 1.2, 8, { color: "#394072", bias: 0.3 });
    g.sphere([hq.x, hu * 2.6, hq.z], hu * 0.32, col, { glow: 2.2, bias: 0.4 });
    if (failed > 0.5) {
      const r = hu * 0.5;
      g.line([[hq.x - r, hu * 2.6 + r, hq.z], [hq.x + r, hu * 2.6 - r, hq.z]], COL.bad, 4, { pass: 3 });
      g.line([[hq.x - r, hu * 2.6 - r, hq.z], [hq.x + r, hu * 2.6 + r, hq.z]], COL.bad, 4, { pass: 3 });
    }
    g.label("man:hub", [hq.x, hu * 2.6, hq.z], failed > 0.5 ? "Nodo centrale guasto" : "Nodo centrale", { cls: failed > 0.5 ? "sl-reti-lbl--bad sl-reti-lbl--strong" : "sl-reti-lbl--man sl-reti-lbl--strong", color: failed > 0.5 ? COL.bad : COL.man, anchor: "l", dx: 22, alpha: 1 });
  }
  // sedi isolate
  const iso = m.isolated * (1 - ease(m.altTag));
  if (failed > 0.5 && iso > 0.01) {
    ["s1", "s2", "s3"].forEach((id) => {
      const s = SITES[id];
      g.alpha = A * O * iso;
      g.ring([s.x, 3, s.z], V * 0.06, COL.bad, 2.6, { glow: 6, dash: [8, 6], n: 40 });
      g.label(`man:iso-${id}`, [s.x, 2, s.z], "Senza collegamento", { cls: "sl-reti-lbl--tag sl-reti-lbl--bad", color: COL.bad, anchor: "t", dy: 12, alpha: iso });
    });
  }
  g.alpha = A * O;
  if (m.altTag > 0.01) {
    const mid = pathAt(MAN_LINKS.b12, 0.5);
    g.label("man:alt", mid, "Percorso alternativo", { cls: "sl-reti-lbl--tag sl-reti-lbl--wifi", color: COL.ok, anchor: "t", dy: 36, alpha: m.altTag });
  }
  if (m.offTag > 0.01) {
    g.label("man:off", pathAt(MAN_LINKS.uu, 0.5), "Collegamento indipendente: resta attivo", { cls: "sl-reti-lbl--tag sl-reti-lbl--man", color: COL.man, anchor: "b", dy: -6, alpha: m.offTag });
  }
  // dati
  if (m.tokA > 0 && m.tokA < 1) g.token("tok:a", pathAt(MAN_PATHS.shopToShop, ease(m.tokA)), 40);
  if (m.tokB > 0 && m.tokB < 1) g.token("tok:b", pathAt(MAN_PATHS.offices, ease(m.tokB)), 40);
  if (m.tokC > 0 && m.tokC < 1) g.token("tok:c", pathAt(MAN_PATHS.alt, ease(m.tokC)), 40);
  if (m.tokX > 0) {
    const stop = pathAt(MAN_LINKS.s1, 0.97);
    g.token("tok:x", pathAt(MAN_LINKS.s1, ease(Math.min(1, m.tokX)) * 0.97), 40, 1 - smooth(m.tokX, 1.0, 1.4));
  }
}
function convexHull(points) {
  const pts = points.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower = []; pts.forEach((p) => { while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) lower.pop(); lower.push(p); });
  const upper = []; pts.slice().reverse().forEach((p) => { while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) upper.pop(); upper.push(p); });
  return lower.slice(0, -1).concat(upper.slice(0, -1));
}

// ---------- WAN: il pianeta ---------------------------------------------------------------
const deg = Math.PI / 180;
const ll2v = (lat, lon) => [Math.cos(lat * deg) * Math.sin(lon * deg), Math.sin(lat * deg), Math.cos(lat * deg) * Math.cos(lon * deg)];
const HUBS = [
  ["city", CITY.lat, CITY.lon], ["lon", 51.5, -0.1], ["nyc", 40.7, -74], ["lax", 34, -118.2], ["mex", 19.4, -99.1], ["sao", -23.5, -46.6],
  ["scl", -33.4, -70.7], ["lag", 6.5, 3.4], ["cai", 30, 31.2], ["nbo", -1.3, 36.8], ["jnb", -26.2, 28], ["mow", 55.7, 37.6], ["dxb", 25.2, 55.3],
  ["bom", 19, 72.8], ["sin", 1.35, 103.8], ["pek", 39.9, 116.4], ["tyo", 35.7, 139.7], ["syd", -33.9, 151.2], ["akl", -36.8, 174.8],
  ["yvr", 49.3, -123.1], ["ist", 41, 29], ["bkk", 13.7, 100.5], ["lim", -12, -77], ["nrt2", 25, 121.5],
];
const LINKS = [
  ["city", "lon"], ["city", "cai"], ["city", "mow"], ["city", "ist"], ["lon", "nyc"], ["lon", "lag"], ["nyc", "lax"], ["nyc", "sao"], ["nyc", "mex"],
  ["lax", "tyo"], ["lax", "yvr"], ["tyo", "sin"], ["sin", "syd"], ["syd", "akl"], ["sin", "bom"], ["bom", "dxb"], ["dxb", "cai"], ["cai", "nbo"],
  ["nbo", "jnb"], ["jnb", "sao"], ["sao", "scl"], ["pek", "tyo"], ["pek", "mow"], ["pek", "sin"], ["ist", "dxb"], ["mex", "lim"], ["lim", "scl"],
  ["lag", "sao"], ["bkk", "sin"], ["bkk", "pek"], ["nrt2", "tyo"], ["lag", "jnb"], ["yvr", "tyo"],
];
const ROUTE_TOKEN = ["city", "lon", "nyc", "lax", "tyo"];
const HUB_IDX = Object.fromEntries(HUBS.map((h, i) => [h[0], i]));
const HUBV = HUBS.map((h) => ll2v(h[1], h[2]));
let LAND = null, LINES = null, LOCAL = null, ITALY = null;
function prepGeo() {
  if (LAND) return;
  const bin = atob(GEO.land); const bits = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i += 1) bits[i] = bin.charCodeAt(i);
  const pts = [];
  for (let r = 0; r < 90; r += 1) for (let c = 0; c < 180; c += 1) {
    const idx = r * 180 + c;
    if (bits[idx >> 3] & (1 << (idx & 7))) pts.push(ll2v(90 - (r + 0.5) * 2, -180 + (c + 0.5) * 2));
  }
  LAND = new Float32Array(pts.length * 3); pts.forEach((v, i) => { LAND[i * 3] = v[0]; LAND[i * 3 + 1] = v[1]; LAND[i * 3 + 2] = v[2]; });
  const mkLines = (arr, q) => arr.map((flat) => { const o = new Float32Array((flat.length / 2) * 3); for (let i = 0; i < flat.length / 2; i += 1) { const v = ll2v(flat[i * 2 + 1] / q, flat[i * 2] / q); o[i * 3] = v[0]; o[i * 3 + 1] = v[1]; o[i * 3 + 2] = v[2]; } return o; });
  LINES = mkLines(GEO.lines, 10); LOCAL = mkLines(GEO.local, 50); ITALY = mkLines(GEO.italy, 50);
}

function globeMatrix(spin) {
  // Terra → mondo: la città sta in +Y a spin = 0; poi rotazione attorno all'asse polare (spin)
  const lam = CITY.lon * deg, phi = CITY.lat * deg;
  const Ry = (a) => [[Math.cos(a), 0, Math.sin(a)], [0, 1, 0], [-Math.sin(a), 0, Math.cos(a)]];
  const Rx = (a) => [[1, 0, 0], [0, Math.cos(a), -Math.sin(a)], [0, Math.sin(a), Math.cos(a)]];
  const mul = (a, b) => a.map((r) => [0, 1, 2].map((j) => r[0] * b[0][j] + r[1] * b[1][j] + r[2] * b[2][j]));
  return mul(Rx(phi - Math.PI / 2), mul(Ry(-lam), Ry(spin)));
}
function slerp(a, b, t) {
  const d = clamp(a[0] * b[0] + a[1] * b[1] + a[2] * b[2], -1, 1), om = Math.acos(d), so = Math.sin(om) || 1e-6;
  const k1 = Math.sin((1 - t) * om) / so, k2 = Math.sin(t * om) / so;
  return [a[0] * k1 + b[0] * k2, a[1] * k1 + b[1] * k2, a[2] * k1 + b[2] * k2];
}
const angle = (a, b) => Math.acos(clamp(a[0] * b[0] + a[1] * b[1] + a[2] * b[2], -1, 1));

function drawWan(g, S, t, o = {}) {
  prepGeo();
  const w = S.wan;
  const A = o.alpha === undefined ? 1 : o.alpha;
  const OV = o.overlay === undefined ? 1 : o.overlay;
  if (A <= 0.003) return;
  const M = globeMatrix(w.spin);
  const C = [0, -R_E, 0];
  const cp = (() => { const q = g.cam; const cy = Math.cos(q.yaw), sy = Math.sin(q.yaw), cpp = Math.cos(q.pitch), sp = Math.sin(q.pitch); const D = q.dist * q.V; return [q.tx + sy * cpp * D, q.ty + sp * D, q.tz + cy * cpp * D]; })();
  // camera in coordinate del livello (annulla la trasformazione del gruppo)
  const xfInv = (p) => { const s = o.s || 1; const t0 = o.t0 || [0, 0, 0]; return [(p[0] - t0[0]) / s, (p[1] - t0[1]) / s, (p[2] - t0[2]) / s]; };
  const camL = o.local ? cp : xfInv(cp);
  const cdir = [camL[0] - C[0], camL[1] - C[1], camL[2] - C[2]];
  const dc = Math.hypot(...cdir); const cu = cdir.map((v) => v / dc);
  const etaC = Math.acos(clamp(R_E / dc, -1, 1));
  const sizeScale = (o.s || 1);
  const Vm = (o.V || g.cam.V) / sizeScale;                          // vista espressa in metri del livello
  const toW = (v, r) => [C[0] + (M[0][0] * v[0] + M[0][1] * v[1] + M[0][2] * v[2]) * r, C[1] + (M[1][0] * v[0] + M[1][1] * v[1] + M[1][2] * v[2]) * r, C[2] + (M[2][0] * v[0] + M[2][1] * v[1] + M[2][2] * v[2]) * r];
  const dirOf = (v) => [M[0][0] * v[0] + M[0][1] * v[1] + M[0][2] * v[2], M[1][0] * v[0] + M[1][1] * v[1] + M[1][2] * v[2], M[2][0] * v[0] + M[2][1] * v[1] + M[2][2] * v[2]];
  const front = (d, r = R_E) => { // visibilità (punto a quota r sopra il centro)
    const cg = d[0] * cu[0] + d[1] * cu[1] + d[2] * cu[2];
    const etaP = Math.acos(clamp(R_E / r, -1, 1));
    return Math.acos(clamp(cg, -1, 1)) <= etaC + etaP;
  };
  const cityPoint = [0, 0, 0];
  const q0 = g.proj(cityPoint);
  const pxPerM = q0 ? q0.k : 0;           // px per metro del livello (tiene conto del gruppo)
  const sizeS = o.s || 1;
  const centerW = g.toWorld(C);
  const Rw = R_E * sizeS;
  const dcw = Math.hypot(cp[0] - centerW[0], cp[1] - centerW[1], cp[2] - centerW[2]);
  g.alpha = A;
  g.globeDisc(centerW, Rw, dcw, A, o.tint || COL.wan);

  // Graticola
  const stepDeg = Vm > 4e6 ? 15 : Vm > 8e5 ? 5 : 1;
  const gratA = (Vm > 4e6 ? 0.16 : 0.2) * A * (1 - smooth(Vm, 2.4e7, 4e7));
  if (gratA > 0.01) {
    g.alpha = gratA;
    const lim = Vm > 4e6 ? 90 : 14;
    const lat0 = Vm > 4e6 ? -75 : CITY.lat - lim, lat1 = Vm > 4e6 ? 75 : CITY.lat + lim;
    for (let lat = Math.ceil(lat0 / stepDeg) * stepDeg; lat <= lat1; lat += stepDeg) {
      const seg = []; const lonA = Vm > 4e6 ? -180 : CITY.lon - lim, lonB = Vm > 4e6 ? 180 : CITY.lon + lim;
      const dl = Vm > 4e6 ? 6 : 0.5;
      for (let lon = lonA; lon <= lonB + 1e-6; lon += dl) {
        const v = ll2v(lat, lon); const d = dirOf(v);
        if (front(d)) seg.push(toW(v, R_E)); else { if (seg.length > 1) g.line(seg, "#8fa0e8", 1, { pass: 0 }); seg.length = 0; }
      }
      if (seg.length > 1) g.line(seg, "#8fa0e8", 1, { pass: 0 });
    }
    const lonStep = stepDeg;
    const loA = Vm > 4e6 ? -180 : Math.ceil((CITY.lon - lim) / lonStep) * lonStep, loB = Vm > 4e6 ? 180 - 1e-6 : CITY.lon + lim;
    for (let lon = loA; lon <= loB; lon += lonStep) {
      const seg = []; const la0 = Vm > 4e6 ? -90 : CITY.lat - lim, la1 = Vm > 4e6 ? 90 : CITY.lat + lim;
      const dl = Vm > 4e6 ? 6 : 0.5;
      for (let lat = la0; lat <= la1 + 1e-6; lat += dl) {
        const v = ll2v(lat, lon); const d = dirOf(v);
        if (front(d)) seg.push(toW(v, R_E)); else { if (seg.length > 1) g.line(seg, "#8fa0e8", 1, { pass: 0 }); seg.length = 0; }
      }
      if (seg.length > 1) g.line(seg, "#8fa0e8", 1, { pass: 0 });
    }
  }
  // Terre emerse: puntini (visione globale) e coste/confini
  const spacingPx = 222000 * sizeS * (pxPerM || 0);
  const dotA = A * (1 - smooth(Vm, 2.4e7, 4e7)) * smooth(Vm, 1.2e6, 5e6);
  const dotsOn = dotA > 0.02;
  const lineA = A * smooth(Vm, 2e6, 6e6) * (1 - smooth(Vm, 2.4e7, 4e7));
  const localA = A * (1 - smooth(Vm, 3e6, 9e6));
  const coastA = Math.max(lineA * 0.9, localA);
  if (dotsOn) {
    const rpx = clamp(spacingPx * 0.45, 0.9, 3.2);
    const pts = [];
    for (let i = 0; i < LAND.length; i += 3) {
      const d = dirOf([LAND[i], LAND[i + 1], LAND[i + 2]]);
      const cg = d[0] * cu[0] + d[1] * cu[1] + d[2] * cu[2];
      if (cg > Math.cos(etaC) + 0.012) pts.push([toW([LAND[i], LAND[i + 1], LAND[i + 2]], R_E * 1.0005), cg]);
    }
    const proj = g.proj; const items = [];
    pts.forEach(([wp, cg]) => { const q = proj(wp); if (q) items.push([q.x, q.y, cg]); });
    g.alpha = dotA;
    g.batchDots(items, rpx, "#9fb3ff", dotA);
  }
  // linee: coste e confini
  const drawPoly = (arr, color, wpx, alpha, extra = {}) => {
    g.alpha = alpha;
    arr.forEach((flat) => {
      let seg = [];
      for (let i = 0; i < flat.length; i += 3) {
        const v = [flat[i], flat[i + 1], flat[i + 2]]; const d = dirOf(v);
        if (front(d)) seg.push(toW(v, R_E * 1.0008)); else { if (seg.length > 1) g.line(seg, color, wpx, { pass: 0, ...extra }); seg = []; }
      }
      if (seg.length > 1) g.line(seg, color, wpx, { pass: 0, ...extra });
    });
  };
  if (lineA > 0.02) drawPoly(LINES, "#8fa0e8", 1, lineA * 0.65);
  if (localA > 0.02) drawPoly(LOCAL, "#8fa0e8", 1.2, localA * 0.8);
  // nazione (Italia) evidenziata
  const nat = ease(w.nation);
  if (nat > 0.01) {
    g.alpha = A * nat;
    ITALY.forEach((flat) => {
      const pts = []; let allFront = true;
      for (let i = 0; i < flat.length; i += 3) { const v = [flat[i], flat[i + 1], flat[i + 2]]; if (!front(dirOf(v))) allFront = false; pts.push(toW(v, R_E * 1.001)); }
      if (allFront) g.poly(pts, COL.wan, { fillA: 0.22, stroke: COL.wan, strokeA: 1, w: 2.4, pass: 0 });
      else g.line(pts, COL.wan, 2, { pass: 0 });
    });
  }
  // continente (Europa) evidenziato
  const con = ease(w.continent);
  if (con > 0.01) {
    const items = [];
    for (let i = 0; i < LAND.length; i += 3) {
      const lat = Math.asin(LAND[i + 1]) / deg, lon = Math.atan2(LAND[i], LAND[i + 2]) / deg;
      if (lat < 36 || lat > 71 || lon < -11 || lon > 45) continue;
      const v = [LAND[i], LAND[i + 1], LAND[i + 2]];
      if (!front(dirOf(v))) continue;
      const q = g.proj(toW(v, R_E * 1.001));
      if (q) items.push([q.x, q.y, 1]);
    }
    g.alpha = A * con;
    g.batchDots(items, 3.2, "#f3e8ff", A * con);
  }
  // regione
  const reg = ease(w.region);
  if (reg > 0.01) {
    g.alpha = A * reg;
    const rho = 80000 / R_E;
    const cv = [0, 1, 0]; // la città è in +Y nel mondo (spin = 0)
    const ring = Array.from({ length: 73 }, (_, i) => { const a = (i / 72) * TAU; return [C[0] + Math.sin(rho) * Math.cos(a) * R_E, C[1] + Math.cos(rho) * R_E, C[2] + Math.sin(rho) * Math.sin(a) * R_E]; });
    g.poly(ring, COL.wan, { fillA: 0.2, stroke: COL.wan, strokeA: 1, w: 2.4, dash: [9, 6], pass: 0 });
  }
  // la città di Marco
  const cm = ease(w.cityDot);
  g.alpha = A;
  if (cm > 0.01) {
    g.alpha = A * cm * (w.spin === 0 || front(dirOf(ll2v(CITY.lat, CITY.lon))) ? 1 : 0);
    const cwp = toW(ll2v(CITY.lat, CITY.lon), R_E * 1.002);
    g.dot(cwp, 4.5, "#ffffff", { glow: 3.2, pass: 3 });
  }
  // nodi e collegamenti
  const nodesN = Math.floor(w.nodes * HUBS.length + 0.0001);
  g.alpha = A * OV;
  const arcs = [];
  LINKS.forEach(([a, b], i) => {
    const prog = clamp(w.arcs * (LINKS.length + 4) - i, 0, 1);
    if (prog <= 0) return;
    const va = HUBV[HUB_IDX[a]], vb = HUBV[HUB_IDX[b]];
    const ang = angle(va, vb);
    const lift = 0.025 + 0.11 * (ang / Math.PI);
    const n = Math.max(14, Math.round(ang * 36));
    const pts = []; let seg = [];
    for (let j = 0; j <= Math.round(n * ease(prog)); j += 1) {
      const u = j / n; const v = slerp(va, vb, u); const r = R_E * (1 + lift * Math.sin(Math.PI * u));
      const d = dirOf(v);
      if (front(d, r)) seg.push(toW(v, r)); else { if (seg.length > 1) pts.push(seg); seg = []; }
    }
    if (seg.length > 1) pts.push(seg);
    pts.forEach((s) => g.line(s, COL.wan, 2.2, { glow: 7, alpha: 0.95 }));
    arcs.push({ va, vb, ang, lift, n, a, b });
  });
  HUBS.forEach((h, i) => {
    if (h[0] === "city") return;
    const vis = clamp(w.nodes * (HUBS.length + 1) - i, 0, 1);
    if (vis <= 0.02) return;
    const d = dirOf(HUBV[i]); if (!front(d)) return;
    g.alpha = A * OV * vis;
    const p = toW(HUBV[i], R_E * 1.003);
    g.dot(p, 3.6, "#ffffff", { glow: 3.6 });
  });
  // impulsi di dati che scorrono sugli archi
  if (w.pulses > 0.01) {
    arcs.forEach((a, i) => {
      if (i % 3 !== 0) return;
      const u = frac(t * 0.00022 + i * 0.23); const v = slerp(a.va, a.vb, u); const r = R_E * (1 + a.lift * Math.sin(Math.PI * u));
      if (front(dirOf(v), r)) { g.alpha = A * OV * w.pulses; g.dot(toW(v, r), 2.6, "#e8dcff", { glow: 3 }); }
    });
  }
  // dato (tesseratto) lungo un percorso a più tappe
  if (w.tok > 0 && w.tok < 1) {
    const legs = ROUTE_TOKEN.length - 1; const f = ease(w.tok) * legs; const leg = Math.min(legs - 1, Math.floor(f)); const u = f - leg;
    const va = HUBV[HUB_IDX[ROUTE_TOKEN[leg]]], vb = HUBV[HUB_IDX[ROUTE_TOKEN[leg + 1]]];
    const ang = angle(va, vb), lift = 0.025 + 0.11 * (ang / Math.PI);
    const v = slerp(va, vb, u); const r = R_E * (1 + lift * Math.sin(Math.PI * u));
    if (front(dirOf(v), r)) { g.alpha = A * OV; g.token("tok:w", toW(v, r), 42); }
  }
  // etichette
  g.alpha = A;
  if (w.lblCity > 0.01 && front(dirOf(ll2v(CITY.lat, CITY.lon)))) g.label("wan:city", toW(ll2v(CITY.lat, CITY.lon), R_E * 1.002), "La città di Marco", { cls: "sl-reti-lbl--wan sl-reti-lbl--strong", color: "#ffffff", anchor: "b", dy: -10, alpha: w.lblCity });
}

export { COL, CITY, pathLen, pathAt, pathSlice, drawPan, CABLES, LAN_PATHS, drawLan, SITES, CITY_CENTER, MAN_LINKS, MAN_PATHS, drawMan, HUBS, LINKS, ROUTE_TOKEN, drawWan };
