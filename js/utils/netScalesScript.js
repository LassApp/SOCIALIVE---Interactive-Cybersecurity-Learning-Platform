/** netScalesScript.js — stato animabile, camera e copioni dei cinque passaggi. */
import { clamp, lerp, smooth, ease } from "./netScalesEngine.js";
import * as L from "./netScalesLayers.js";

const R_E = 6371000;
const KEYS_V = [3.9, 15, 8800, 2.6e7];
const T0 = [0, 0.88, 0], T1 = [-0.4, 0.5, -0.7], T2 = L.CITY_CENTER;

function initial() {
  return {
    mode: "main", z: 0, yaw: 0.5, pitch: 0.3, sumFade: 0,
    ui: { net: 0 },
    pan: { lw: 0, lb: 0, area: 0, waves: 0, tokA: 0, tokB: 0, lit: 0 },
    lan: { boundary: 0, cPc: 0, cPos: 0, cPrn: 0, wPhone: 0, wCam: 0, waves: 0, tags: 0, tokA: 0, tokB: 0, ethDone: 0, printed: 0 },
    man: { s1: 0, s2: 0, s3: 0, hq: 0, u1: 0, u2: 0, hub: 0, metro: 0, lanTag: 0, fail: 0, isolated: 0, altTag: 0, offTag: 0, tokA: 0, tokB: 0, tokC: 0, tokX: 0,
      links: { s1: 0, s2: 0, s3: 0, u1: 0, u2: 0, uu: 0, b12: 0, b13: 0 } },
    wan: { spin: 0, region: 0, nation: 0, continent: 0, cityDot: 0, nodes: 0, arcs: 0, pulses: 0, tok: 0, lblCity: 0, idle: 0 },
    sum: { pan: 0, lan: 0, man: 0, wan: 0, hl: -1 },
    cap: null,
  };
}
const FULL = () => {
  const s = initial();
  Object.assign(s.pan, { lw: 1, lb: 1, area: 1, waves: 0.6 });
  Object.assign(s.lan, { boundary: 1, cPc: 1, cPos: 1, cPrn: 1, wPhone: 0, wCam: 1, waves: 0.6, ethDone: 1 });
  Object.assign(s.man, { s1: 1, s2: 1, s3: 1, hq: 1, u1: 1, u2: 1, hub: 1, metro: 1 });
  ["s1", "s2", "s3", "u1", "u2", "uu"].forEach((k) => { s.man.links[k] = 1; });
  Object.assign(s.wan, { nodes: 1, arcs: 1, pulses: 1, cityDot: 1 });
  return s;
};

const lnv = KEYS_V.map(Math.log);
function viewSize(z) { const i = Math.min(2, Math.floor(clamp(z, 0, 2.9999))); return Math.exp(lerp(lnv[i], lnv[i + 1], z - i)); }
function target(z) {
  if (z <= 1) return T0.map((v, i) => lerp(v, T1[i], smooth(z, 0.2, 1)));
  if (z <= 2) return T1.map((v, i) => lerp(v, T2[i], smooth(z, 1.1, 2)));
  const a = smooth(z, 2.0, 2.5), b = smooth(z, 2.55, 3.0);
  return [lerp(T2[0], 0, a), -R_E * b, lerp(T2[2], 0, a)];
}
function levels(z) {
  return {
    panA: 1 - smooth(z, 1.35, 1.85), panO: 1 - smooth(z, 0.2, 0.7),
    lanA: smooth(z, 0.15, 0.7) * (1 - smooth(z, 1.3, 1.8)), lanO: smooth(z, 0.3, 0.8) * (1 - smooth(z, 1.15, 1.5)),
    manA: smooth(z, 1.2, 1.7) * (1 - smooth(z, 2.3, 2.85)), manO: smooth(z, 1.4, 1.9) * (1 - smooth(z, 2.05, 2.3)), manB: smooth(z, 1.55, 1.95),
    wanA: smooth(z, 2.2, 2.6),
  };
}
function typeAt(z) { return z < 0.5 ? "PAN" : z < 1.5 ? "LAN" : z < 2.3 ? "MAN" : "WAN"; }
function ladderAt(z) { return z < 2.3 ? 0 : z < 2.62 ? 1 : z < 2.85 ? 2 : z < 2.96 ? 3 : 4; }

// ---- stati finali di ciascun passaggio (usati da "Rivedi" e dalla navigazione) --------------
const ENDS = [
  (S) => { Object.assign(S, { z: 0, yaw: 0.85, pitch: 0.36 }); Object.assign(S.pan, { lw: 1, lb: 1, area: 1, waves: 0.6 }); S.ui.net = 1; },
  (S) => { Object.assign(S, { z: 1, yaw: 1.2, pitch: 0.62 }); S.ui.net = 0; Object.assign(S.lan, { boundary: 1, cPc: 1, cPos: 1, cPrn: 1, wPhone: 1, wCam: 1, waves: 0.7, tags: 1, ethDone: 1, printed: 1 }); },
  (S) => {
    Object.assign(S, { z: 2, yaw: 0.55, pitch: 0.95 });
    Object.assign(S.man, { s1: 1, s2: 1, s3: 1, hq: 1, u1: 1, u2: 1, hub: 1, metro: 1, lanTag: 1, fail: 1, isolated: 1, altTag: 1, offTag: 0 });
    Object.assign(S.man.links, { s1: 1, s2: 1, s3: 1, u1: 1, u2: 1, uu: 1, b12: 1, b13: 1 });
  },
  (S) => { Object.assign(S, { z: 3, yaw: 0.35, pitch: 0.78 }); Object.assign(S.wan, { spin: -0.95, region: 0, nation: 0, continent: 0, cityDot: 1, nodes: 1, arcs: 1, pulses: 1, lblCity: 1, idle: 1 }); },
  (S) => { Object.assign(S, { mode: "summary", sumFade: 1, yaw: 0.16, pitch: 0.5 }); Object.assign(S.sum, { pan: 1, lan: 1, man: 1, wan: 1 }); },
];
function stateAt(i) { const s = initial(); for (let k = 0; k <= i; k += 1) ENDS[k](s); return s; }

// ---- passaggio 4: cinque livelli di scala, ognuno richiamabile dal proprio selettore -----------
const WAN_VIEW = [
  { z: 2.02, yaw: 0.5, pitch: 0.95 }, // città
  { z: 2.45, yaw: 0.5, pitch: 0.95 }, // regione
  { z: 2.74, yaw: 0.5, pitch: 0.9 }, // nazione
  { z: 2.9, yaw: 0.42, pitch: 0.84 }, // continente
  { z: 3, yaw: 0.35, pitch: 0.78 }, // pianeta
];
/** Area evidenziata dai livelli 1-3 (indice = livello - 1). */
const WAN_AREAS = ["region", "nation", "continent"];
const WAN_CAPS = ["c0", "reg", "c1", "con", "c2"];

/** Stato da cui parte l'animazione di un livello: la fine del livello precedente. */
function wanState(level) {
  const S = stateAt(2);
  if (level === 0) Object.assign(S, { z: 1.75 }); // parte da vicino e si allarga sulla città
  if (level > 0) {
    Object.assign(S, WAN_VIEW[level - 1]);
    Object.assign(S.wan, { cityDot: 1, lblCity: 1 });
    if (level > 1) S.wan[WAN_AREAS[level - 2]] = 1;
  }
  return S;
}

/** Anima i livelli da `first` a `last`; `onLevel` segnala quale selettore è attivo. */
async function playWan(S, k, first, last, onLevel) {
  const { go, wait, par, to, cap } = k;
  const w = S.wan;
  for (let level = first; level <= last; level += 1) {
    onLevel(level);
    // la WAN parte da una città sana: via i segni del guasto visto nella MAN
    Object.assign(S.man, { fail: 0, isolated: 0, lanTag: 0, altTag: 0, offTag: 0 });
    const view = WAN_VIEW[level];
    const from = { z: S.z, yaw: S.yaw, pitch: S.pitch };
    const move = go(2800, (p) => { Object.keys(view).forEach((key) => { S[key] = lerp(from[key], view[key], p); }); });
    const off = WAN_AREAS.filter((area, i) => i !== level - 1 && w[area] > 0).map((area) => to(w, area, 0, 600));
    cap(WAN_CAPS[level]);
    if (level === 0) {
      await par(move, ...off);
      await to(w, "cityDot", 1, 700);
      await to(w, "lblCity", 1, 500);
      await wait(1800);
    } else if (level < 4) {
      await par(move, ...off, to(w, WAN_AREAS[level - 1], 1, 1800));
      await wait(2600);
    } else {
      await par(move, ...off);
      await wait(2000);
      cap("c3");
      await to(w, "nodes", 1, 2400);
      await to(w, "arcs", 1, 3200);
      await to(w, "pulses", 1, 500);
      cap("c4");
      w.idle = 1;
      await go(3800, (p) => { w.tok = p * 0.999; w.spin = lerp(0, -0.95, p); });
      w.tok = 0;
      await wait(900);
    }
  }
}

// ---- copioni ----------------------------------------------------------------------------------
const ABORT = Symbol("abort");
function kit(run, S, cap) {
  const go = async (ms, fn) => { const ok = await run.frames(ms, (p) => fn(ease(p))); if (!ok) throw ABORT; };
  const wait = async (ms) => { if (!(await run.wait(ms))) throw ABORT; };
  const par = (...ps) => Promise.all(ps);
  const to = (obj, key, to2, ms) => { const from = obj[key]; return go(ms, (p) => { obj[key] = lerp(from, to2, p); }); };
  return { go, wait, par, to, cap };
}

const SCRIPTS = [
  // 1 · PAN
  async (S, k) => {
    const { go, wait, par, to, cap } = k;
    const cam = go(11500, (p) => { S.yaw = lerp(0.5, 0.85, p); S.pitch = lerp(0.3, 0.36, p); });
    const seq = (async () => {
      cap("c0"); await wait(1600);
      S.pan.waves = 0.6; cap("c1");
      await par(to(S.pan, "lw", 1, 1600), (async () => { await wait(600); await go(1500, (p) => { S.pan.tokA = p * 0.999; }); S.pan.tokA = 0; })());
      await wait(500); cap("c2");
      await par(to(S.pan, "lb", 1, 1600), (async () => { await wait(600); await go(1500, (p) => { S.pan.tokB = p * 0.999; }); S.pan.tokB = 0; })());
      await wait(500); cap("c3"); await to(S.pan, "area", 1, 1600);
      await wait(400); cap("c4"); await to(S.ui, "net", 1, 900); await wait(1300);
    })();
    await par(cam, seq);
  },
  // 2 · LAN
  async (S, k) => {
    const { go, wait, par, to, cap } = k;
    const cam = (async () => { await go(3600, (p) => { S.z = p; S.yaw = lerp(0.85, 1.0, p); S.pitch = lerp(0.36, 0.62, p); }); await go(12000, (p) => { S.yaw = lerp(1.0, 1.2, p); }); })();
    const seq = (async () => {
      cap("c0"); await wait(2200); await to(S.ui, "net", 0, 600);
      await wait(900);
      cap("c1"); S.lan.waves = 0;
      await to(S.lan, "cPc", 1, 1100); await to(S.lan, "cPos", 1, 900); await to(S.lan, "cPrn", 1, 1200); S.lan.ethDone = 1;
      await wait(400); cap("c2"); await to(S.lan, "waves", 0.7, 700);
      await par(to(S.lan, "wPhone", 1, 1300), to(S.lan, "wCam", 1, 1700)); await wait(500);
      cap("c3"); await to(S.lan, "tags", 1, 700); await wait(1800);
      cap("c4"); await to(S.lan, "boundary", 1, 1300); await wait(700);
      cap("c5");
      await go(2400, (p) => { S.lan.tokA = p * 0.999; }); S.lan.tokA = 0; S.lan.printed = 1;
      await go(2400, (p) => { S.lan.tokB = p * 0.999; }); S.lan.tokB = 0;
      await wait(700);
    })();
    await par(cam, seq);
  },
  // 3 · MAN
  async (S, k) => {
    const { go, wait, par, to, cap } = k;
    const m = S.man;
    const cam = (async () => { await go(5200, (p) => { S.z = 1 + p; S.yaw = lerp(1.2, 0.55, p); S.pitch = lerp(0.62, 0.95, p); }); })();
    const seq = (async () => {
      await wait(3600);
      cap("c0");
      for (const id of ["s1", "hq", "s2", "s3", "u1", "u2"]) { await to(m, id, 1, 380); }
      await to(m, "lanTag", 1, 400); await wait(1200);
      cap("c1"); await to(m, "hub", 1, 500);
      for (const id of ["s1", "s2", "s3", "u1", "u2"]) { await to(m.links, id, 1, 700); }
      await to(m.links, "uu", 1, 700); await to(m, "metro", 1, 1000); await wait(900);
      cap("c2"); await go(3000, (p) => { m.tokA = p * 0.999; }); m.tokA = 0;
      await wait(500);
      cap("c3"); await to(m, "fail", 1, 900);
      const tx = go(1500, (p) => { m.tokX = p * 1.4; });
      await par(tx, to(m, "isolated", 1, 900)); m.tokX = 0; await wait(900);
      cap("c4"); await to(m, "offTag", 1, 500);
      await go(2600, (p) => { m.tokB = p * 0.999; }); m.tokB = 0; await to(m, "offTag", 0, 500);
      cap("c5");
      await to(m.links, "b12", 1, 900); await to(m.links, "b13", 1, 900); await to(m, "altTag", 1, 500);
      await go(2200, (p) => { m.tokC = p * 0.999; }); m.tokC = 0; await wait(900);
    })();
    await par(cam, seq);
  },
  // 4 · WAN
  (S, k) => playWan(S, k, 0, 4, k.onLevel),
  // 5 · Riepilogo
  async (S, k) => {
    const { go, wait, par, to, cap } = k;
    cap("c0");
    S.mode = "summary";
    await to(S, "sumFade", 1, 1600);
    for (const id of ["pan", "lan", "man", "wan"]) { await to(S.sum, id, 1, 900); }
    await wait(900); cap("c1"); await wait(1500);
  },
];

export { initial, FULL, stateAt, SCRIPTS, kit, viewSize, target, levels, typeAt, ladderAt, ABORT, ENDS, wanState, playWan };
