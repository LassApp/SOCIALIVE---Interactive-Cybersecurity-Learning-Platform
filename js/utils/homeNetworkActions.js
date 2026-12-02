/**
 * homeNetworkActions.js
 * -----------------------------------------------------------------------
 * Interprete dei COPIONI dello scenario "La rete di casa". I passaggi sono
 * dati (data/scenarios/rete-di-casa/lan.json e wan.json): elenchi di
 * azioni dichiarative ({ t: "tokMove", path: [...] }, { t: "cam", ... }).
 * Un elemento dell'elenco può essere un array (azioni in parallelo) o
 * { t: "seq", list } (sequenza dentro un parallelo).
 *
 * Modalità "instant" (instant: true): ogni azione salta direttamente al
 * proprio stato finale. È ciò che rende lo stato una FUNZIONE del numero di
 * passaggio: aprire il passaggio N = ricostruire lo stato di fine N-1 in
 * modo istantaneo, poi riprodurre N. Nessuno stato "sporco" sopravvive a
 * una navigazione (riavvio, selezione di un passo, cambio contesto).
 *
 * Riuso: la geometria e il movimento lungo i nodi usano le funzioni PURE di
 * packetRoute.js (buildTimeline, sampleTimeline, offsetPolyline,
 * easeStandard, lerp) già condivise con «Viaggio dei dati» e «HTTP vs
 * HTTPS»; il tempo (attese, fotogrammi interrompibili, velocità, movimento
 * ridotto) viene dalla "run" di createMotion (animationTimeline.js).
 * Interruzione pulita: ogni azione restituisce false se la run è stata
 * interrotta e l'elenco si ferma lì, senza segnare nulla come completato.
 */

import { svgNode } from "./svg.js";
import { buildTimeline, sampleTimeline, offsetPolyline, lerp, easeStandard } from "./packetRoute.js";
import { PART_DIRECTIONS } from "./tesseractView.js";
import { expandIds, camTarget } from "./homeNetworkModel.js";
import { setTokenLines, drawPacket } from "./homeNetworkScene.js";

const SPLIT_MS = 850;
const MERGE_MS = 750;
const TOKEN_SPEED = 430;
const MESSAGE_SPEED = 520;
const GROUP_SPEED = 360;

/**
 * @param {{ network: object, getScene: Function, getLayoutKey: Function, getCam: Function, setCam: Function,
 *           applyCam: Function, renderDetail: Function, setCaption: Function }} env
 */
export function createActionRunner(env) {
  const { network } = env;
  const scene = () => env.getScene();
  const W = (ctx, ms) => (ctx.instant ? Promise.resolve(true) : ctx.run.wait(ms));
  const F = (ctx, ms, fn) => {
    if (ctx.instant) { fn(1); return Promise.resolve(true); }
    return ctx.run.frames(ms, fn);
  };
  const elements = (ids) => expandIds(ids, network).map((id) => scene().els.get(id)).filter(Boolean);
  const polyline = (ids, lane = 0) => {
    const pts = ids.map((id) => scene().pt(id));
    return lane ? offsetPolyline(pts, lane) : pts;
  };
  const lane = (i) => (i - 1.5) * network.laneGap;

  async function glide(ctx, ids, speed, laneOffset, setPos) {
    const timeline = buildTimeline(polyline(ids, laneOffset), speed, 90);
    return F(ctx, timeline.totalMs, (p) => {
      const s = sampleTimeline(timeline, p * timeline.totalMs);
      setPos(s.x, s.y);
    });
  }

  function changeClasses(ids, add, remove) {
    elements(ids).forEach((e) => {
      (remove || "").split(" ").filter(Boolean).forEach((c) => e.classList.remove(c));
      (add || "").split(" ").filter(Boolean).forEach((c) => e.classList.add(c));
    });
  }

  async function perform(a, ctx) {
    const S = scene();
    const T = S.tok;
    switch (a.t) {
      case "wait": return W(ctx, a.ms);
      case "cam": {
        const to = camTarget(network, a.to, env.getLayoutKey());
        const from = { ...env.getCam() };
        return F(ctx, a.ms || 1000, (p) => {
          const e = easeStandard(p);
          env.setCam({ cx: lerp(from.cx, to.cx, e), cy: lerp(from.cy, to.cy, e), vw: lerp(from.vw, to.vw, e), tilt: lerp(from.tilt, to.tilt, e) });
          env.applyCam();
        });
      }
      case "fade": {
        const list = elements(a.ids);
        const from = list.map((e) => (e.style.opacity === "" ? 1 : +e.style.opacity));
        return F(ctx, a.ms || 400, (p) => list.forEach((e, i) => { e.style.opacity = lerp(from[i], a.to, easeStandard(p)); }));
      }
      case "hide": elements(a.ids).forEach((e) => { e.style.opacity = 0; }); return true;
      case "cls": changeClasses(a.ids, a.add, a.remove); return true;
      case "clearCls":
        S.svg.querySelectorAll(".is-active,.is-seek,.is-dim,.is-hit,.lit-dhcp,.is-selected").forEach((e) => e.classList.remove("is-active", "is-seek", "is-dim", "is-hit", "lit-dhcp", "is-selected"));
        return true;
      case "badge": {
        const e = S.els.get(`badge:${a.id}`);
        if (!e) return true;
        e.textContent = a.text || "";
        e.setAttribute("class", `sl-home-network__bd sl-home-network__bd--${a.tone || "ok"}`);
        e.style.opacity = a.text ? 1 : 0;
        return true;
      }
      case "cap": env.setCaption(a.text); return true;
      case "detail": env.renderDetail(a.id, a.n); return true;
      case "pulse": {
        const list = elements(a.links.map((l) => `link:${l}`));
        list.forEach((e) => e.classList.add("is-flash"));
        const ok = await W(ctx, a.ms || 800);
        list.forEach((e) => e.classList.remove("is-flash"));
        return ok;
      }
      case "ring": {
        if (ctx.instant) return true;
        const p = S.pt(a.id.split(":")[1]);
        const c = svgNode("circle", { class: "sl-home-network__ripple", cx: p.x, cy: p.y, r: 34 });
        S.fx.appendChild(c);
        const ok = await W(ctx, 800);
        c.remove();
        return ok;
      }
      case "tokShow": {
        const p = S.pt(a.at);
        Object.assign(T, { x: p.x, y: p.y, explode: 0, alpha: [1, 1, 1, 1] });
        setTokenLines(S, a.lines || []);
        T.label.style.opacity = 1;
        return F(ctx, 350, (v) => { T.vis = v; });
      }
      case "tokHide": T.vis = 0; T.g.style.opacity = 0; return true;
      case "tokLabel": setTokenLines(S, a.lines); return true;
      case "tokMove": return glide(ctx, a.path, TOKEN_SPEED, 0, (x, y) => { T.x = x; T.y = y; });
      case "msg": {
        // Messaggio di controllo (DHCP): piccolo punto numerato, NON il simbolo dei dati.
        if (ctx.instant) return true;
        const g = svgNode("g", { class: "sl-home-network__msg" });
        g.appendChild(svgNode("circle", { r: 13 }));
        const t = svgNode("text", {});
        t.textContent = a.label || "";
        g.appendChild(t);
        S.fx.appendChild(g);
        const ok = await glide(ctx, a.path, MESSAGE_SPEED, 0, (x, y) => g.setAttribute("transform", `translate(${x} ${y})`));
        g.remove();
        return ok;
      }
      case "split": {
        // Il simbolo dei dati si apre in 4 parti (stessa apertura del tesseratto condiviso) che diventano i 4 pacchetti.
        const at = S.pt(a.at);
        const det = S.detach * network.tokenScale * 0.8;
        Object.assign(T, { x: at.x, y: at.y, vis: 1, explode: 0, alpha: [1, 1, 1, 1] });
        T.label.style.opacity = 0;
        return F(ctx, SPLIT_MS, (p) => {
          const q = easeStandard(Math.max(0, (p - 0.55) / 0.45));
          T.explode = easeStandard(p);
          T.alpha = [1 - q, 1 - q, 1 - q, 1 - q];
          S.pk.forEach((k, i) => {
            k.ax = at.x + PART_DIRECTIONS[i].x * det; k.ay = at.y + PART_DIRECTIONS[i].y * det;
            k.x = k.ax; k.y = k.ay; k.vis = q; drawPacket(k);
          });
          if (p >= 1) { T.vis = 0; T.g.style.opacity = 0; }
        });
      }
      case "pktGo": {
        const dir = a.dir;
        const pts = network.routes[dir].map((ids, i) => polyline(ids, lane(i)));
        const timelines = pts.map((points, i) => buildTimeline(points, network.speeds[dir][i], network.dwellMs));
        const total = network.gatherMs + Math.max(...timelines.map((tl, i) => network.depart[i] + tl.totalMs));
        const trails = ctx.instant ? [] : pts.map((points, i) => {
          const path = svgNode("path", { class: "sl-home-network__trail", style: `stroke:${S.pkColors[i]}`, d: `M${points.map((q) => `${q.x} ${q.y}`).join("L")}` });
          S.trails.appendChild(path);
          const len = path.getTotalLength();
          path.style.strokeDasharray = len;
          path.style.strokeDashoffset = len;
          return path;
        });
        const ok = await F(ctx, total, (p) => {
          const t = p * total;
          S.pk.forEach((k, i) => {
            k.vis = 1;
            if (t < network.gatherMs) {
              const e = easeStandard(t / network.gatherMs);
              k.x = lerp(k.ax, pts[i][0].x, e); k.y = lerp(k.ay, pts[i][0].y, e);
            } else {
              const local = Math.max(0, t - network.gatherMs - network.depart[i]);
              const s = sampleTimeline(timelines[i], Math.min(local, timelines[i].totalMs));
              k.x = s.x; k.y = s.y;
              if (trails[i]) {
                const len = trails[i].getTotalLength();
                trails[i].style.strokeDashoffset = len - Math.min(len, s.distance);
              }
            }
            drawPacket(k);
          });
        });
        if (!ctx.instant) { await W(ctx, 350); trails.forEach((tr) => tr.remove()); }
        return ok;
      }
      case "pktMove": {
        const timelines = [0, 1, 2, 3].map((i) => buildTimeline(polyline(a.path, lane(i)), GROUP_SPEED, 90));
        const total = Math.max(...timelines.map((tl, i) => tl.totalMs + i * 120));
        return F(ctx, total, (p) => S.pk.forEach((k, i) => {
          const s = sampleTimeline(timelines[i], Math.min(Math.max(0, p * total - i * 120), timelines[i].totalMs));
          k.x = s.x; k.y = s.y; k.vis = 1; drawPacket(k);
        }));
      }
      case "merge": {
        // I 4 pacchetti convergono e ridiventano il simbolo dei dati a destinazione.
        const at = S.pt(a.at);
        const from = S.pk.map((k) => ({ x: k.x, y: k.y }));
        Object.assign(T, { x: at.x, y: at.y, vis: 1, explode: 1, alpha: [0, 0, 0, 0] });
        setTokenLines(S, a.lines || []);
        T.label.style.opacity = 0;
        return F(ctx, MERGE_MS, (p) => {
          const e = easeStandard(p);
          const q = easeStandard(Math.max(0, (p - 0.4) / 0.6));
          S.pk.forEach((k, i) => { k.x = lerp(from[i].x, at.x, e); k.y = lerp(from[i].y, at.y, e); k.vis = 1 - q; drawPacket(k); });
          T.explode = 1 - q; T.alpha = [q, q, q, q]; T.label.style.opacity = q;
        });
      }
      default: return true;
    }
  }

  const execItem = (a, ctx) => (a.t === "seq" ? execList(a.list, ctx) : perform(a, ctx));
  async function execList(list, ctx) {
    for (const item of list || []) {
      const ok = Array.isArray(item)
        ? (await Promise.all(item.map((x) => execItem(x, ctx)))).every(Boolean)
        : await execItem(item, ctx);
      if (!ok) return false;
    }
    return true;
  }

  return { execList };
}
