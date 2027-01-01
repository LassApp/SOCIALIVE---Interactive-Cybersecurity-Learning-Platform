import { CANCEL, Ctx, ENG, Run, Stage, at, el, group, label, put, txt, vigile } from "./engine.js";
import { MB, cpu3d, fwChip, hdd3d, mb3d, ram3d, ramMod, rom3d } from "./models.js";
import { STEPS } from "./cpu.js";
import "./cpu.js";
import "./hdd.js";
import "./ram.js";
import "./rom.js";
import "./board.js";

/* ===================== MOCKUP — guscio: home, percorsi, controlli ===================== */
export const SELS = [
  { id: "cpu", name: "CPU", met: "Il vigile all'incrocio", model: () => cpu3d(70) },
  { id: "hdd", name: "HARD DISK", met: "Il magazzino", model: () => { const h = hdd3d(); put(h, { s: 0.55 }); return h; } },
  { id: "ram", name: "RAM", met: "Il bancone della cucina", model: () => { const r = ram3d(); put(r, { s: 0.8, y: 20 }); return r; } },
  { id: "rom", name: "ROM", met: "Il manuale delle istruzioni incorporate in una centralina", model: () => { const r = rom3d(); put(r, { s: 0.8 }); return r; } },  { id: "mobo", name: "SCHEDA MADRE", met: "La pianta della città", sum: true, model: () => { const m = mb3d(); const c = cpu3d(110); at(c, MB.cpu.x, -10, MB.cpu.z); const r = ramMod(); at(r, MB.ram[0].x, -12, MB.ram[0].z); const f = fwChip(); at(f, MB.fw.x, -6, MB.fw.z); m.append(c, r, f); put(m, { s: 0.25, y: -30 }); return m; } },
];
export let ROOT = null;
export const $ = (s) => ROOT.querySelector(s);
export const store = (() => { try { sessionStorage.setItem("t", "1"); return sessionStorage; } catch { return null; } })();
export const STATE = {};
SELS.forEach((s) => {
  let v = null; try { v = JSON.parse(store && store.getItem("mk-" + s.id)); } catch {}
  STATE[s.id] = v || { done: [], cur: 0 };
});
export const save = () => SELS.forEach((s) => { try { store && store.setItem("mk-" + s.id, JSON.stringify(STATE[s.id])); } catch {} });
export let REVIEW = false, SEL = null, STAGE = null, RUN = null, PLAYING = false, CURBEAT = -1, UIREF = {};

export function renderHome() {
  const home = $("#home"); home.replaceChildren();
  const cards = el("div", "mk-cards");
  SELS.forEach((s) => {
    const st = STATE[s.id], n = STEPS[s.id].length;
    const vis = el("div", "mk-card__vis"); const w = el("div", "mk-world"); vis.append(w);
    const m = s.model(); const tw = group([m], "turn"); w.style.transform = "scale(1.7) translateZ(-60px) rotateX(-28deg)"; w.append(tw); w.style.setProperty("--yaw", 0); w.style.setProperty("--pitch", 0);
    const dots = el("span", "mk-dots"); for (let i = 0; i < n; i++) dots.append(el("i", st.done.includes(i) ? "on" : ""));
    const b = el("button", "mk-card" + (s.sum ? " mk-card--sum" : ""), [vis, el("div", "mk-card__n", [txt(s.name)]), el("div", "mk-card__m", [txt("Metafora: " + s.met)]),
      el("div", "mk-card__p", [dots, el("span", "", [txt(st.done.length + " di " + n + " step completati")])])], { type: "button", "aria-label": `${s.name}. Metafora: ${s.met}. ${st.done.length} step completati su ${n}.` });
    b.onclick = () => (route(s.id));
    cards.append(b);
  });
  home.append(el("h1", "mk-title", [txt("COMPONENTI INTERNI")]), el("p", "mk-lead", [txt("Scegli un componente: ogni percorso è autonomo e puoi aprirli in qualsiasi ordine. La scheda madre riunisce i componenti visti negli altri percorsi.")]), cards);
}

export function buildPath() {
  const p = $("#path"); p.replaceChildren();
  const back = el("button", "mk-btn", [txt("← Componenti interni")], { type: "button" }); back.onclick = () => (route(""));
  const h2 = el("h2", "", [txt(""), el("small")]);
  const head = el("div", "mk-head", [back, h2]);
  const prog = el("div", "mk-prog"); const bar = el("div", "mk-prog__bar", [el("i")], { role: "progressbar", "aria-label": "Avanzamento del percorso", "aria-valuemin": 0, "aria-valuemax": 100 }); const pt = el("span", "mk-prog__t");
  prog.append(bar, pt);
  const stepper = el("ol", "mk-stepper", [], { "aria-label": "Step del percorso" });
  const stageEl = el("div", "mk-stage", [], { role: "img" });
  const bProceed = el("button", "mk-btn mk-btn--primary", [txt("PROSEGUI")], { type: "button" });
  const bReplay = el("button", "mk-btn", [txt("RIVEDI")], { type: "button" });
  const bRestart = el("button", "mk-btn", [txt("RICOMINCIA")], { type: "button" });
  const seg = el("div", "mk-seg", [], { role: "radiogroup", "aria-label": "Velocità delle animazioni" });
  [["Lenta", 0.5], ["Normale", 1], ["Veloce", 2]].forEach(([l, v]) => {
    const i = el("input", "", [], { type: "radio", name: "spd", value: v }); if (v === ENG.speed) i.checked = true; i.onchange = () => { ENG.speed = v; };
    seg.append(el("label", "", [i, el("span", "", [txt(l)])]));
  });
  const ctl = el("div", "mk-ctl", [bProceed, bReplay, bRestart, el("div", "mk-ctl__sp", [el("span", "", [txt("Velocità")]), seg])]);
  const panel = el("div", "mk-panel"); const side = el("div", "mk-panel");
  const reg = el("details", "mk-reg", [el("summary", "", [txt("Regia dello step (solo mockup): stati iniziale, intermedi e finale")])]); const beats = el("div", "mk-beats"); reg.append(el("p", "", [txt("Clicca uno stato per vederlo subito, senza attendere l'animazione.")]), beats);
  p.append(head, prog, stepper, stageEl, ctl, el("div", "mk-cols", [panel, side]));
  STAGE = new Stage(stageEl);
  UIREF = { h2, bar, pt, stepper, stageEl, bProceed, bReplay, bRestart, panel, side, beats };
  bProceed.onclick = () => openStep(STATE[SEL.id].cur + 1);
  bReplay.onclick = () => openStep(STATE[SEL.id].cur, true);
  bRestart.onclick = () => { STATE[SEL.id] = { done: [], cur: 0 }; save(); openStep(0, true); };
}

export function updateUi() {
  const U_ = UIREF, st = STATE[SEL.id], steps = STEPS[SEL.id], n = steps.length, cur = st.cur;
  U_.h2.firstChild.nodeValue = SEL.name; U_.h2.lastChild.textContent = "Metafora: " + SEL.met;
  U_.pt.textContent = `Step ${cur + 1} di ${n} · ${steps[cur].title}`;
  const pct = Math.round((st.done.length / n) * 100); U_.bar.firstChild.style.width = pct + "%"; U_.bar.setAttribute("aria-valuenow", pct); U_.bar.setAttribute("aria-valuetext", `${st.done.length} step completati su ${n}`);
  U_.stepper.replaceChildren(...steps.map((s, i) => {
    const reach = REVIEW || i === 0 || st.done.includes(i - 1) || st.done.includes(i);
    const done = st.done.includes(i);
    const b = el("button", done ? "done" : "", [el("b", "", [txt(done ? "✓" : reach ? String(i + 1) : "🔒")]), el("span", "mk-st-t", [txt(s.title)])], { type: "button", title: s.title + (done ? " (completato)" : reach ? "" : " (bloccato: completa lo step precedente)") });
    if (i === cur) b.setAttribute("aria-current", "step");
    if (!reach) b.setAttribute("aria-disabled", "true");
    b.onclick = () => { if (reach) openStep(i); };
    return el("li", "", [b]);
  }));
  const last = cur === n - 1;
  U_.bProceed.disabled = PLAYING || last || !(st.done.includes(cur) || REVIEW);
  U_.bProceed.title = PLAYING ? "Disponibile al termine dell'animazione" : last ? "Ultimo step" : "";
  U_.bReplay.disabled = false;
  const s = steps[cur];
  U_.panel.replaceChildren(el("h3", "", [txt(`${cur + 1}. ${s.title}`)]), ...s.expl.map((t) => el("p", "", [txt(t)])), ...(s.table ? [el("table", "mk-units", [el("caption", "", [txt(s.table.title)]), ...s.table.rows.map(([a, b]) => el("tr", "", [el("td", "", [txt(a)]), el("td", "", [txt("= " + b)])]))])] : []), ...(s.note ? [el("div", "mk-note", [el("b", "", [txt("Precisazione")]), txt(s.note)])] : []));
  const leg = el("ul", "mk-leg"); s.legend.forEach(([a, b]) => leg.append(el("li", "", [el("s", "", [txt(a)]), el("em", "", [txt("=")]), el("span", "", [txt(b)])])));
  U_.side.replaceChildren(el("h3", "", [txt("Metafora e componente")]), leg); U_.leg = leg;
  U_.beats.replaceChildren(...[{ l: "Iniziale" }, ...s.beats.map((b) => ({ l: b.l })).slice(0)].map((b, i) => { const x = el("button", i - 1 === CURBEAT ? "cur" : "", [txt(i === 0 ? "Iniziale" : `${i}. ${b.l}`)], { type: "button" }); x.onclick = () => openStep(cur, false, i - 1); return x; }));
  U_.stageEl.setAttribute("aria-label", `Animazione: ${s.title}`);
}

export async function openStep(i, replay, jump) {
  const st = STATE[SEL.id], steps = STEPS[SEL.id];
  if (i < 0 || i >= steps.length) return;
  if (RUN) RUN.kill();
  const run = (RUN = new Run()); st.cur = i; CURBEAT = -1; PLAYING = true; save();
  STAGE.clear(); updateUi();
  const step = steps[i];
  const ctx = new Ctx(STAGE, run, { legend: (k) => { const li = UIREF.leg && UIREF.leg.children[k]; li && li.classList.add("on"); } });
  UIREF.ctx = ctx;
  const R = step.build(ctx);
  try {
    const target = jump === undefined ? steps[i].beats.length - 1 : jump;
    if (jump !== undefined) {
      run.inst = true;
      for (let b = 0; b <= jump; b++) { CURBEAT = b; ctx.say(step.beats[b].cap); await step.beats[b].f(ctx, R); }
      run.inst = false; CURBEAT = jump; PLAYING = false;
      if (jump === steps[i].beats.length - 1 && !st.done.includes(i)) { st.done.push(i); save(); }
      updateUi(); return;
    }
    for (let b = 0; b < step.beats.length; b++) {
      CURBEAT = b; ctx.say(step.beats[b].cap); UIREF.stageEl.setAttribute("aria-label", step.title + ". " + step.beats[b].cap); highlightBeat();
      await step.beats[b].f(ctx, R);
    }
    PLAYING = false; if (!st.done.includes(i)) st.done.push(i); save(); updateUi();
  } catch (e) { if (e !== CANCEL) { console.error(e); PLAYING = false; updateUi(); } }
}
export function highlightBeat() { [...UIREF.beats.children].forEach((b, k) => b.classList.toggle("cur", k - 1 === CURBEAT)); }

export function route(id) {
  const h = [id];
  const sel = SELS.find((s) => s.id === h[0]);
  if (RUN) RUN.kill();
  if (!sel) { SEL = null; $("#path").hidden = true; $("#home").hidden = false; renderHome(); return; }
  $("#home").hidden = true; $("#path").hidden = false;
  if (!SEL || SEL.id !== sel.id || !STAGE) { SEL = sel; buildPath(); } else SEL = sel;
  const start = h[1] ? Math.max(0, Math.min(STEPS[sel.id].length - 1, +h[1] - 1)) : STATE[sel.id].cur;
  openStep(start, false);
}


/** Monta lo scenario dentro "container" e restituisce la funzione di smontaggio. */
export function mountComponenti(container) {
  ROOT = el("div", "mk-app", [el("section", "", [], { id: "home" }), el("section", "", [], { id: "path", hidden: "" })]);
  container.appendChild(ROOT);
  const onResize = () => STAGE && STAGE.applyCam();
  window.addEventListener("resize", onResize);
  route("");
  return () => { if (RUN) RUN.kill(); window.removeEventListener("resize", onResize); SEL = null; STAGE = null; ROOT.remove(); };
}
