/** netScalesEngine.js — motore 3D su canvas dello scenario «Le reti»: camera, proiezione, etichette, tesseratto. */
/**
 * mock/engine.js — motore 3D della scena (mockup).
 * Camera orbitale + prospettiva calcolate in JavaScript, disegno su <canvas>;
 * etichette e "dato" (tesseratto) sono nodi DOM posizionati sulle coordinate proiettate.
 * La camera è la stessa per tutte le scale: cambia solo la grandezza della vista (V, in metri).
 */
import { svgNode } from "./svg.js";
import { createTesseractView } from "./tesseractView.js";
import { idlePose } from "./tesseract.js";

const TAU = Math.PI * 2;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (x, a, b) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

const HEX = new Map();
function rgb(c) {
  if (Array.isArray(c)) return c;
  let v = HEX.get(c);
  if (!v) { const n = parseInt(c.slice(1), 16); v = [(n >> 16) & 255, (n >> 8) & 255, n & 255]; HEX.set(c, v); }
  return v;
}
const mix = (a, b, t) => { a = rgb(a); b = rgb(b); return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]; };
const css = (c, a = 1, k = 1) => { c = rgb(c); return `rgba(${Math.min(255, Math.round(c[0] * k))},${Math.min(255, Math.round(c[1] * k))},${Math.min(255, Math.round(c[2] * k))},${a})`; };

function rotMat(rx, ry, rz) {
  const cx = Math.cos(rx), sx = Math.sin(rx), cy = Math.cos(ry), sy = Math.sin(ry), cz = Math.cos(rz), sz = Math.sin(rz);
  // R = Ry * Rx * Rz
  const rzm = [[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]];
  const rxm = [[1, 0, 0], [0, cx, -sx], [0, sx, cx]];
  const rym = [[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]];
  const mul = (a, b) => a.map((r, i) => [0, 1, 2].map((j) => r[0] * b[0][j] + r[1] * b[1][j] + r[2] * b[2][j]));
  return mul(rym, mul(rxm, rzm));
}
const mv = (M, v) => [M[0][0] * v[0] + M[0][1] * v[1] + M[0][2] * v[2], M[1][0] * v[0] + M[1][1] * v[1] + M[1][2] * v[2], M[2][0] * v[0] + M[2][1] * v[1] + M[2][2] * v[2]];

const LIGHT = (() => { const l = [-0.42, 0.82, 0.38]; const n = Math.hypot(...l); return l.map((v) => v / n); })();
const BOX_FACES = [
  { n: [1, 0, 0], v: [1, 3, 7, 5] }, { n: [-1, 0, 0], v: [0, 2, 6, 4] },
  { n: [0, 1, 0], v: [2, 3, 7, 6] }, { n: [0, -1, 0], v: [0, 1, 5, 4] },
  { n: [0, 0, 1], v: [4, 5, 7, 6] }, { n: [0, 0, -1], v: [0, 1, 3, 2] },
];

function createRenderer(host) {
  const canvas = document.createElement("canvas");
  canvas.className = "sl-reti-canvas";
  canvas.setAttribute("aria-hidden", "true");
  const labelsEl = document.createElement("div"); labelsEl.className = "sl-reti-labels";
  const tokensEl = document.createElement("div"); tokensEl.className = "sl-reti-tokens";
  host.append(canvas, labelsEl, tokensEl);
  const ctx = canvas.getContext("2d");
  let W = 1, H = 1, dpr = 1;
  const cam = { yaw: 0.4, pitch: 0.5, V: 3, tx: 0, ty: 1, tz: 0, dist: 3.4, cy: 0.52 };
  let R = [1, 0, 0], U = [0, 1, 0], B = [0, 0, 1], D = 1, Fp = 1, CP = [0, 0, 0];
  let xf = { s: 1, tx: 0, ty: 0, tz: 0, ry: 0, cr: 1, sr: 0 };
  let items = [];
  const labelPool = new Map();
  const tokenPool = new Map();
  let frameLabels = [];
  let frameTokens = [];
  let stars = null;

  function resize() {
    const r = host.getBoundingClientRect();
    W = Math.max(1, r.width); H = Math.max(1, r.height);
    dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
  }

  function setXf(s, tx = 0, ty = 0, tz = 0, ry = 0) { xf = { s, tx, ty, tz, ry, cr: Math.cos(ry), sr: Math.sin(ry) }; }
  function toWorld(p) {
    const x = p[0] * xf.cr + p[2] * xf.sr, z = -p[0] * xf.sr + p[2] * xf.cr;
    return [x * xf.s + xf.tx, p[1] * xf.s + xf.ty, z * xf.s + xf.tz];
  }
  function P(w) {
    const rx = w[0] - cam.tx, ry = w[1] - cam.ty, rz = w[2] - cam.tz;
    const X = rx * R[0] + ry * R[1] + rz * R[2];
    const Y = rx * U[0] + ry * U[1] + rz * U[2];
    const Z = rx * B[0] + ry * B[1] + rz * B[2];
    const den = D - Z;
    if (den < D * 0.12) return null;
    const sc = Fp / den;
    return { x: W / 2 + X * sc, y: H * cam.cy - Y * sc, z: Z, k: sc };
  }
  const proj = (p) => P(toWorld(p));

  // ---- API di disegno (usata dai livelli) ------------------------------------------
  const g = { alpha: 1, W: () => W, H: () => H, cam, toWorld, proj, P, setXf, mix, css, smooth, clamp, lerp, ease, TAU };
  const add = (it) => { const a = g.alpha * (it.a === undefined ? 1 : it.a); if (a <= 0.004) return; it.a = a; items.push(it); };

  g.box = (c, size, o = {}) => {
    const hx = size[0] / 2, hy = size[1] / 2, hz = size[2] / 2;
    const M = o.rot ? rotMat(...o.rot) : null;
    const verts = [];
    for (let i = 0; i < 8; i += 1) {
      let v = [i & 1 ? hx : -hx, i & 2 ? hy : -hy, i & 4 ? hz : -hz];
      if (M) v = mv(M, v);
      verts.push([v[0] + c[0], v[1] + c[1], v[2] + c[2]]);
    }
    const pv = verts.map(proj);
    if (pv.some((q) => !q)) return;
    const col = o.color || "#c9d1ea";
    const translucent = o.pass === 2;
    const faces = [];
    const cw = toWorld(c);
    BOX_FACES.forEach((f) => {
      let n = M ? mv(M, f.n) : f.n;
      const nw = [n[0] * xf.cr + n[2] * xf.sr, n[1], -n[0] * xf.sr + n[2] * xf.cr];
      if (!translucent) {
        const fc = f.v.reduce((s, i) => [s[0] + verts[i][0] / 4, s[1] + verts[i][1] / 4, s[2] + verts[i][2] / 4], [0, 0, 0]);
        const fw = toWorld(fc);
        if (nw[0] * (CP[0] - fw[0]) + nw[1] * (CP[1] - fw[1]) + nw[2] * (CP[2] - fw[2]) <= 0) return;
      }
      const k = 0.46 + 0.62 * Math.max(0, nw[0] * LIGHT[0] + nw[1] * LIGHT[1] + nw[2] * LIGHT[2]);
      faces.push({ pts: f.v.map((i) => pv[i]), k });
    });
    const z = proj(c)?.z ?? 0;
    add({
      pass: o.pass || 1, z: z + (o.bias || 0), a: o.alpha,
      draw(a) {
        faces.forEach((f) => {
          ctx.beginPath();
          f.pts.forEach((q, i) => (i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y)));
          ctx.closePath();
          ctx.fillStyle = css(o.emissive ? mix(col, "#ffffff", 0.15) : col, a, o.emissive ? 1 : f.k);
          ctx.fill();
          ctx.strokeStyle = o.edge || `rgba(255,255,255,${0.14 * a})`;
          ctx.lineWidth = o.edgeW || 1;
          ctx.stroke();
        });
      },
    });
  };

  g.prism = (c, r, h, n, o = {}) => {
    const col = o.color || "#c9d1ea";
    const top = [], bot = [];
    for (let i = 0; i < n; i += 1) {
      const a = (i / n) * TAU;
      top.push(proj([c[0] + Math.cos(a) * r, c[1] + h / 2, c[2] + Math.sin(a) * r]));
      bot.push(proj([c[0] + Math.cos(a) * r, c[1] - h / 2, c[2] + Math.sin(a) * r]));
    }
    if (top.some((q) => !q) || bot.some((q) => !q)) return;
    const z = proj(c)?.z ?? 0;
    const cw = toWorld(c);
    add({
      pass: o.pass || 1, z: z + (o.bias || 0), a: o.alpha,
      draw(a) {
        for (let i = 0; i < n; i += 1) {
          const j = (i + 1) % n;
          const am = ((i + 0.5) / n) * TAU;
          const nx = Math.cos(am) * xf.cr + Math.sin(am) * xf.sr, nz = -Math.cos(am) * xf.sr + Math.sin(am) * xf.cr;
          const mid = [cw[0] + nx * r * xf.s, cw[1], cw[2] + nz * r * xf.s];
          if (nx * (CP[0] - mid[0]) + nz * (CP[2] - mid[2]) <= 0) continue;
          const k = 0.46 + 0.62 * Math.max(0, nx * LIGHT[0] + nz * LIGHT[2]);
          ctx.beginPath();
          ctx.moveTo(top[i].x, top[i].y); ctx.lineTo(top[j].x, top[j].y); ctx.lineTo(bot[j].x, bot[j].y); ctx.lineTo(bot[i].x, bot[i].y);
          ctx.closePath();
          ctx.fillStyle = css(col, a, k); ctx.fill();
        }
        ctx.beginPath();
        top.forEach((q, i) => (i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y)));
        ctx.closePath();
        ctx.fillStyle = css(o.emissive || col, a, o.emissive ? 1 : 1.12); ctx.fill();
        ctx.strokeStyle = `rgba(255,255,255,${0.16 * a})`; ctx.lineWidth = 1; ctx.stroke();
      },
    });
  };

  g.sphere = (c, r, color, o = {}) => {
    const q = proj(c);
    if (!q) return;
    const rr = Math.max(0.6, r * xf.s * q.k);
    add({
      pass: o.pass || 1, z: q.z + (o.bias || 0), a: o.alpha,
      draw(a) {
        if (o.glow) {
          const gl = ctx.createRadialGradient(q.x, q.y, rr * 0.4, q.x, q.y, rr * (o.glow + 1));
          gl.addColorStop(0, css(o.glowColor || color, 0.55 * a)); gl.addColorStop(1, css(o.glowColor || color, 0));
          ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(q.x, q.y, rr * (o.glow + 1), 0, TAU); ctx.fill();
        }
        const gr = ctx.createRadialGradient(q.x - rr * 0.32, q.y - rr * 0.36, rr * 0.08, q.x, q.y, rr);
        gr.addColorStop(0, css(mix(color, "#ffffff", 0.55), a)); gr.addColorStop(0.55, css(color, a)); gr.addColorStop(1, css(mix(color, "#000000", 0.55), a));
        ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(q.x, q.y, rr, 0, TAU); ctx.fill();
      },
    });
  };

  // Polilinea/poligono piatto (per terra, aree, percorsi): sempre proiettato punto per punto.
  g.poly = (pts, color, o = {}) => {
    const pp = pts.map(proj);
    if (pp.some((q) => !q)) return;
    add({
      pass: o.pass === undefined ? 0 : o.pass, z: (pp.reduce((s, q) => s + q.z, 0) / pp.length) + (o.bias || 0), a: o.alpha,
      draw(a) {
        ctx.beginPath();
        pp.forEach((q, i) => (i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y)));
        ctx.closePath();
        if (color) { ctx.fillStyle = css(color, (o.fillA ?? 1) * a, o.k || 1); ctx.fill(); }
        if (o.stroke) {
          ctx.strokeStyle = css(o.stroke, (o.strokeA ?? 1) * a); ctx.lineWidth = o.w || 1.5;
          if (o.dash) ctx.setLineDash(o.dash); ctx.stroke(); ctx.setLineDash([]);
        }
      },
    });
  };

  g.line = (pts, color, w = 2, o = {}) => {
    if (pts.length < 2) return;
    const pp = pts.map(proj);
    if (pp.some((q) => !q)) return;
    add({
      pass: o.pass === undefined ? 3 : o.pass, z: (pp.reduce((s, q) => s + q.z, 0) / pp.length) + (o.bias || 0), a: o.alpha,
      draw(a, time) {
        const trace = () => { ctx.beginPath(); pp.forEach((q, i) => (i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y))); };
        ctx.lineCap = "round"; ctx.lineJoin = "round";
        if (o.glow) { trace(); ctx.strokeStyle = css(o.glowColor || color, 0.22 * a); ctx.lineWidth = w + o.glow; ctx.stroke(); }
        trace();
        ctx.strokeStyle = css(color, a); ctx.lineWidth = w;
        if (o.dash) { ctx.setLineDash(o.dash); ctx.lineDashOffset = -(o.flow || 0) * time * 0.03; }
        ctx.stroke(); ctx.setLineDash([]); ctx.lineDashOffset = 0;
      },
    });
  };

  g.ring = (c, r, color, w, o = {}) => {
    const n = o.n || 56, plane = o.plane || "xz";
    const pts = [];
    for (let i = 0; i <= n; i += 1) {
      const a = (i / n) * TAU, ca = Math.cos(a) * r, sa = Math.sin(a) * r;
      pts.push(plane === "xz" ? [c[0] + ca, c[1], c[2] + sa] : plane === "xy" ? [c[0] + ca, c[1] + sa, c[2]] : [c[0], c[1] + ca, c[2] + sa]);
    }
    g.line(pts, color, w, o);
  };

  g.dot = (c, rpx, color, o = {}) => {
    const q = proj(c);
    if (!q) return;
    add({
      pass: o.pass === undefined ? 3 : o.pass, z: q.z + (o.bias || 0), a: o.alpha,
      draw(a) {
        if (o.glow) {
          const gl = ctx.createRadialGradient(q.x, q.y, 0, q.x, q.y, rpx * (o.glow + 1));
          gl.addColorStop(0, css(color, 0.6 * a)); gl.addColorStop(1, css(color, 0));
          ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(q.x, q.y, rpx * (o.glow + 1), 0, TAU); ctx.fill();
        }
        ctx.fillStyle = css(color, a); ctx.beginPath(); ctx.arc(q.x, q.y, rpx, 0, TAU); ctx.fill();
      },
    });
  };


  g.batchDots = (pts, rpx, color, alpha) => add({
    pass: 0, z: -1e9, a: alpha,
    draw(a) {
      const col = rgb(color);
      pts.forEach(([x, y, cg]) => { ctx.fillStyle = `rgba(${col[0]},${col[1]},${col[2]},${(a * (0.25 + 0.75 * Math.min(1, cg * 1.6))).toFixed(3)})`; ctx.fillRect(x - rpx, y - rpx, rpx * 2, rpx * 2); });
    },
  });

  g.globeDisc = (centerW, Rw, dcw, A, tint) => {
    const q = P(centerW);
    if (!q || dcw <= Rw * 1.002) return;
    const th = Math.asin(Math.min(0.9999, Rw / dcw));
    const rr = Math.tan(th) * Fp;
    if (rr > 9000) return;
    add({
      pass: 0, z: -2e9, a: A,
      draw(a) {
        const atm = ctx.createRadialGradient(q.x, q.y, rr * 0.96, q.x, q.y, rr * 1.12);
        atm.addColorStop(0, css(tint, 0.35 * a)); atm.addColorStop(1, css(tint, 0));
        ctx.fillStyle = atm; ctx.beginPath(); ctx.arc(q.x, q.y, rr * 1.12, 0, TAU); ctx.fill();
        const gr = ctx.createRadialGradient(q.x - rr * 0.3, q.y - rr * 0.35, rr * 0.1, q.x, q.y, rr);
        gr.addColorStop(0, css("#1d2a63", a)); gr.addColorStop(1, css("#0b1030", a));
        ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(q.x, q.y, rr, 0, TAU); ctx.fill();
        ctx.strokeStyle = css(tint, 0.5 * a); ctx.lineWidth = 1.2; ctx.stroke();
      },
    });
  };

  g.custom = (z, pass, draw, a) => add({ pass, z, draw, a });

  g.label = (id, p, text, o = {}) => {
    if (g.noLabels) return;
    const a = g.alpha * (o.alpha === undefined ? 1 : o.alpha);
    if (a <= 0.02) return;
    const q = proj(p);
    if (!q) return;
    frameLabels.push({ id, x: q.x, y: q.y, z: q.z, text, a, o });
  };

  g.token = (id, p, size, alpha = 1) => {
    if (g.noLabels) return;
    const a = g.alpha * alpha;
    if (a <= 0.02) return;
    const q = proj(p);
    if (!q) return;
    frameTokens.push({ id, x: q.x, y: q.y, z: q.z, size, a });
  };

  // ---- Fotogramma --------------------------------------------------------------------
  function setCamera(extra = {}) { Object.assign(cam, extra); }
  function basis() {
    const cyaw = Math.cos(cam.yaw), syaw = Math.sin(cam.yaw), cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
    B = [syaw * cp, sp, cyaw * cp];
    R = [cyaw, 0, -syaw];
    U = [-syaw * sp, cp, -cyaw * sp];
    D = cam.dist * cam.V;
    Fp = (W / cam.V) * D;
    CP = [cam.tx + B[0] * D, cam.ty + B[1] * D, cam.tz + B[2] * D];
  }

  function drawStars(a, time) {
    if (!stars) { let s = 12345; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647); stars = Array.from({ length: 140 }, () => [r(), r(), r()]); }
    stars.forEach(([x, y, m]) => {
      ctx.fillStyle = `rgba(232,236,248,${(0.25 + 0.5 * m) * a * (0.75 + 0.25 * Math.sin(time * 0.001 * (1 + m * 2) + x * 40))})`;
      ctx.fillRect(x * W, y * H, 1 + m * 1.2, 1 + m * 1.2);
    });
  }

  function render(drawScene, time, extra = {}) {
    basis();
    items = []; frameLabels = []; frameTokens = [];
    g.alpha = 1; setXf(1);
    drawScene(g, time);
    canvas.style.opacity = extra.canvasAlpha === undefined ? "1" : String(extra.canvasAlpha);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    if (extra.stars) drawStars(extra.stars, time);
    const sorted = [0, 1, 2, 3].map((p) => items.filter((it) => it.pass === p));
    sorted[1].sort((a, b) => a.z - b.z);
    sorted[2].sort((a, b) => a.z - b.z);
    sorted.forEach((list) => list.forEach((it) => it.draw(it.a, time)));
    flushLabels(extra.labelAlpha === undefined ? 1 : extra.labelAlpha);
    flushTokens(time);
  }

  const ANCH = { c: [-50, -50], t: [-50, -100], b: [-50, 0], l: [0, -50], r: [-100, -50], tl: [0, -100], tr: [-100, -100], bl: [0, 0], br: [-100, 0] };
  function flushLabels(globalA) {
    const used = new Set();
    frameLabels.forEach((L) => {
      let rec = labelPool.get(L.id);
      if (!rec) {
        const el = document.createElement("div"); el.className = "sl-reti-lbl";
        const t = document.createElement("span"); el.appendChild(t);
        labelsEl.appendChild(el); rec = { el, t, text: "", cls: "" }; labelPool.set(L.id, rec);
      }
      used.add(L.id);
      if (rec.text !== L.text) { rec.t.textContent = L.text; rec.text = L.text; }
      const cls = "sl-reti-lbl" + (L.o.cls ? " " + L.o.cls : "");
      if (rec.cls !== cls) { rec.el.className = cls; rec.cls = cls; }
      if (L.o.color) rec.el.style.setProperty("--c", L.o.color);
      const an = ANCH[L.o.anchor || "t"];
      rec.el.style.transform = `translate(${(L.x + (L.o.dx || 0)).toFixed(1)}px,${(L.y + (L.o.dy || 0)).toFixed(1)}px) translate(${an[0]}%,${an[1]}%)`;
      rec.el.style.opacity = String((L.a * globalA).toFixed(3));
      rec.el.style.zIndex = String(Math.round(1000 + L.z * 0));
      rec.el.hidden = false;
    });
    labelPool.forEach((rec, id) => { if (!used.has(id)) rec.el.hidden = true; });
  }

  const TOKEN_COLORS = ["var(--sl-color-primary-500)", "var(--sl-color-success-500)", "var(--sl-color-warning-500)", "var(--sl-color-error-500)"];
  function flushTokens(time) {
    const used = new Set();
    frameTokens.forEach((T) => {
      let rec = tokenPool.get(T.id);
      if (!rec) {
        const el = document.createElement("div"); el.className = "sl-reti-tok";
        const svg = svgNode("svg", { viewBox: "0 0 200 200", "aria-hidden": "true" });
        el.appendChild(svg); tokensEl.appendChild(el);
        const view = createTesseractView({ parent: svg, colors: TOKEN_COLORS, className: "sl-reti-tok" });
        rec = { el, view }; tokenPool.set(T.id, rec);
      }
      used.add(T.id);
      rec.view.render(idlePose(time), 0, [1, 1, 1, 1]);
      rec.el.style.width = rec.el.style.height = `${T.size}px`;
      rec.el.style.transform = `translate(${(T.x - T.size / 2).toFixed(1)}px,${(T.y - T.size / 2).toFixed(1)}px)`;
      rec.el.style.opacity = String(T.a.toFixed(3));
      rec.el.hidden = false;
    });
    tokenPool.forEach((rec, id) => { if (!used.has(id)) rec.el.hidden = true; });
  }

  /** Righello: lunghezza "tonda" reale che corrisponde a ~110 px sullo schermo, nel piano del bersaglio. */
  function scaleBar() {
    const pxPerM = W / cam.V;
    const target = 110 / pxPerM;
    const p10 = Math.pow(10, Math.floor(Math.log10(target)));
    const n = target / p10;
    const nice = n < 1.5 ? 1 : n < 3.5 ? 2 : n < 7.5 ? 5 : 10;
    const meters = nice * p10;
    return { px: meters * pxPerM, meters };
  }

  return { g, cam, resize, render, setCamera, scaleBar, canvas, getSize: () => ({ W, H }), basis, setXf };
}

export { createRenderer, clamp, lerp, smooth, ease, mix, css, rgb, TAU, rotMat, mv };
