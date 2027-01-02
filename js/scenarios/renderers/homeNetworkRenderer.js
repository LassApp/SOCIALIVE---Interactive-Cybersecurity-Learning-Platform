/**
 * homeNetworkRenderer.js
 * -----------------------------------------------------------------------
 * Renderer per gli scenari di type "home-network" ("La rete di casa: dove
 * viaggiano i dati", area Reti). UN SOLO renderer parametrizzato dal
 * contesto: LAN (rete locale) e WAN (verso Internet) sono due copioni JSON
 * (lan.json, wan.json) interpretati dallo stesso motore; la mappa è la
 * stessa nei due contesti (scena stabile, posizioni identiche).
 *
 * Obiettivo didattico: far capire il PERCORSO dei dati e il ruolo di
 * modem-router, DHCP, switch e NAT — DHCP e NAT sono funzioni (moduli) del
 * router, non apparecchi separati.
 *
 * RIUSO (nessuna copia della logica altrui):
 *   - StepFlow.js: barra dei passaggi con le regole di sblocco, Prosegui/
 *     Rivedi/Ricomincia, ingranaggio della velocità (come HDD vs SSD,
 *     Cookie, HTTP vs HTTPS);
 *   - animationTimeline.js (createMotion): run interrompibili, velocità,
 *     movimento ridotto;
 *   - tesseract.js/tesseractView.js: il simbolo dei dati, identico;
 *   - packetRoute.js: movimento lungo i nodi (usato in LAN e per
 *     l'instradamento WAN, con pacchetti numerati su strade diverse);
 *   - classi sl-disk-compare__* per header/selettore/pannelli.
 *   NON modifica «Viaggio dei dati» né gli altri scenari.
 *
 * STATO = funzione del numero di passaggio: aprire il passaggio N ricostruisce
 * in modo istantaneo lo stato di fine N-1 e poi riproduce N; lo sblocco di
 * un passaggio avviene solo al completamento NATURALE. Selezionare un
 * passaggio durante un'animazione la interrompe senza segnarla completata.
 *
 * COMPONENTI CLICCABILI: a passaggio concluso, un clic (o Invio/Spazio) su un
 * componente della scena apre una finestra di dialogo sopra la scena con la
 * scheda del componente (che cos'è, cosa fa, indirizzi/MAC della scena).
 * Durante l'animazione i componenti NON sono interattivi.
 *
 * Firma richiesta dall'engine: (container, scenario) => Promise<destroy|undefined>.
 */

import * as animClock from "../../utils/animationClock.js";
import { createElement } from "../../utils/dom.js";
import { buildFallbackMessage } from "../../utils/fallbackMessage.js";
import { createLocalJsonResource } from "../../repositories/localJsonRepository.js";
import { create as createButton } from "../../components/Button.js";
import { create as createBadge } from "../../components/Badge.js";
import { create as createStepFlow } from "../../components/StepFlow.js";
import { buildInfoIcon } from "../../utils/stateIcons.js";
import { createMotion } from "../../utils/animationTimeline.js";
import { validateHomeNetwork, layoutForWidth, camTarget, visibleFacts, componentIdOf } from "../../utils/homeNetworkModel.js";
import { createScene, drawToken, applyCamera } from "../../utils/homeNetworkScene.js";
import { createActionRunner } from "../../utils/homeNetworkActions.js";
import { createDetailCard } from "../../utils/homeNetworkDetails.js";
import { createComponentDialog } from "../../utils/homeNetworkDialog.js";

const ui = (n) => `sl-disk-compare__${n}`;
const cx = (n) => `sl-home-network__${n}`;
const fill = (text, vars) => text.replace(/\{(\w+)\}/g, (_, k) => vars[k]);
const classes = (...list) => list.flatMap((c) => c.split(" ")).filter(Boolean);

async function loadAll(refs) {
  const [config, network] = await Promise.all([createLocalJsonResource({ url: refs.config }).get(), createLocalJsonResource({ url: refs.network }).get()]);
  const scripts = await Promise.all(config.contexts.map((c) => createLocalJsonResource({ url: c.script }).get()));
  return { config, network, scripts };
}

export async function renderHomeNetwork(container, scenario) {
  const refs = scenario.dataRefs || {};
  if (!refs.config || !refs.network) {
    console.error(`[homeNetworkRenderer] "dataRefs" incompleto per lo scenario "${scenario.id}".`);
    container.appendChild(buildFallbackMessage("Questo scenario non è disponibile al momento."));
    return undefined;
  }
  let data;
  try {
    data = await loadAll(refs);
    const errors = validateHomeNetwork(data);
    if (errors.length > 0) throw new Error(`Dati non coerenti:\n- ${errors.join("\n- ")}`);
  } catch (error) {
    console.error(`[homeNetworkRenderer] Impossibile preparare lo scenario "${scenario.id}"`, error);
    container.appendChild(buildFallbackMessage("Questo scenario non è disponibile al momento."));
    return undefined;
  }
  const { config, network, scripts } = data;
  const L = config.labels;
  const reducedQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

  // --- stato ---------------------------------------------------------
  let flow = null;
  let ctxIndex = 0;
  let layoutKey = "wide";
  let scene = null;
  let cam = camTarget(network, "home", "wide");
  let started = false;
  let completed = false;
  let selected = null;
  let rafId = 0;
  let destroyed = false;
  const motion = createMotion({ getSpeed: () => (flow ? flow.getSpeed() : 1), isReduced: () => reducedQuery.matches });
  const ctxDef = () => config.contexts[ctxIndex];
  const script = () => scripts[ctxIndex];

  // --- struttura -----------------------------------------------------
  const badge = createBadge({ label: config.area, tone: "info" });
  const infoButton = createButton({ variant: "icon", ariaLabel: L.info, icon: buildInfoIcon() });
  flow = createStepFlow({ steps: [{ title: "—" }], labels: L, speeds: config.speeds, defaultSpeed: 1 });
  flow.element.setAttribute("aria-label", L.stepperAria);
  flow.toolbarButtons.prepend(infoButton.element);
  const header = createElement("div", { classNames: ui("header") }, [
    createElement("div", { classNames: ui("title-block") }, [badge.element, createElement("h1", { classNames: ui("title"), text: config.title })]),
    flow.settings,
  ]);

  const infoPanel = createElement("div", { classNames: classes(ui("panel")), attrs: { id: "sl-home-network-info" } }, [
    createElement("h2", { classNames: ui("card-title"), text: L.infoTitle }),
    createElement("ul", { classNames: cx("note") }, config.info.map((t) => createElement("li", { text: t }))),
  ]);
  infoPanel.hidden = true;
  infoButton.element.setAttribute("aria-controls", infoPanel.id);
  infoButton.element.setAttribute("aria-expanded", "false");

  // introduzione + scelta del contesto
  const picks = config.contexts.map((c, i) => {
    const b = createElement("button", { classNames: cx("pick"), attrs: { type: "button" } }, [
      createElement("i", { text: c.badge }), createElement("b", { text: c.short }), createElement("span", { text: c.description }),
    ]);
    b.addEventListener("click", () => startContext(i));
    return b;
  });
  const intro = createElement("section", { classNames: cx("intro") }, [
    createElement("div", { classNames: ui("panel") }, [createElement("h2", { classNames: ui("card-title"), text: config.intro.title }), createElement("p", { classNames: ui("text"), text: config.intro.text })]),
    createElement("div", { classNames: cx("picks"), attrs: { role: "group", "aria-label": L.pathGroup } }, picks),
    createElement("p", { classNames: cx("note"), text: config.examples }),
  ]);

  // selettore di contesto (stile degli altri scenari: Button secondary con pressed)
  const backButton = createButton({ variant: "secondary", label: `\u2190 ${L.back}`, ariaLabel: L.backAria });
  backButton.element.classList.add(ui("scenario-button"));
  const pathButtons = config.contexts.map((c, i) => {
    const b = createButton({ variant: "secondary", label: c.short, pressed: false });
    b.element.classList.add(ui("scenario-button"));
    b.element.addEventListener("sl:click", () => startContext(i));
    return b;
  });
  const selector = createElement("div", { classNames: ui("selector"), attrs: { role: "group", "aria-label": L.pathGroup } }, [backButton.element, ...pathButtons.map((b) => b.element)]);

  const ctxName = createElement("h2", { classNames: ui("card-title") });
  const ctxDesc = createElement("p", { classNames: cx("note") });
  const bg = createElement("div", { classNames: cx("bg"), attrs: { "aria-hidden": "true" } });
  const camEl = createElement("div", { classNames: cx("cam") }, [bg]);
  const dialog = createComponentDialog({ labels: L });
  const stage = createElement("div", { classNames: cx("stage") }, [camEl, dialog.element]);
  const caption = createElement("p", { classNames: cx("cap") });
  const hint = createElement("p", { classNames: cx("hint") });
  hint.hidden = true;
  const legend = createElement("ul", { classNames: cx("legend"), attrs: { "aria-label": L.legendTitle } }, config.legend.map((item) => {
    const sw = createElement("span", { classNames: classes(cx("swatch"), cx(`swatch--${item.sw}`)), attrs: { "aria-hidden": "true" } });
    return createElement("li", {}, [sw, createElement("span", { text: item.text })]);
  }));
  const stepTitle = createElement("h2", { classNames: ui("card-title") });
  const stepText = createElement("p", { classNames: ui("text") });
  const stepNote = createElement("p", { classNames: cx("note") });
  const detail = createDetailCard({ details: config.details, label: L.detail });
  const live = createElement("p", { classNames: "sl-visually-hidden", attrs: { role: "status", "aria-live": "polite" } });
  const explain = createElement("section", { classNames: ui("panel"), attrs: { "aria-label": L.explanation } }, [stepTitle, stepText, stepNote, flow.actions]);
  flow.actions.classList.add(cx("actions"));
  const sceneCard = createElement("section", { classNames: ui("panel") }, [ctxName, ctxDesc, stage, caption, hint, legend]);
  const pathSection = createElement("div", { classNames: cx("path") }, [
    selector, flow.element,
    createElement("div", { classNames: cx("main") }, [createElement("div", { classNames: cx("col") }, [sceneCard]), createElement("div", { classNames: cx("col") }, [explain, detail.element])]),
    live,
  ]);
  pathSection.hidden = true;
  const root = createElement("div", { classNames: classes("sl-disk-compare", "sl-home-network") }, [header, infoPanel, intro, pathSection]);
  container.appendChild(root);

  // --- scena, camera, interprete -----------------------------------------
  const runner = createActionRunner({
    network,
    getScene: () => scene,
    getLayoutKey: () => layoutKey,
    getCam: () => cam,
    setCam: (next) => { cam = next; },
    applyCam: () => applyCamera({ scene, camEl, stage, cam }),
    renderDetail: (id, n) => detail.render(id, n),
    setCaption: (t) => { caption.textContent = t; },
  });

  function resetScene() {
    if (scene) scene.svg.remove();
    scene = createScene({ network, config, layoutKey });
    bg.after(scene.svg);
    cam = camTarget(network, "home", layoutKey);
    detail.clear();
    caption.textContent = "";
    applyCamera({ scene, camEl, stage, cam });
  }
  async function reconstruct(upTo, run) {
    resetScene();
    const ctx = { instant: true, run };
    await runner.execList(script().init, ctx);
    for (let j = 0; j < upTo; j += 1) await runner.execList(script().steps[j].actions, ctx);
  }

  // --- componenti cliccabili (solo a passaggio concluso) ---------------------
  function setInteractive(on) {
    if (!scene) return;
    scene.svg.querySelectorAll("[data-component]").forEach((el) => {
      if (on) {
        const comp = config.components[el.dataset.component];
        el.classList.add("is-clickable");
        el.setAttribute("role", "button");
        el.setAttribute("tabindex", "0");
        el.setAttribute("aria-label", fill(L.dialogOpenAria, { name: comp.title }));
      } else {
        el.classList.remove("is-clickable", "is-selected");
        ["role", "tabindex", "aria-label"].forEach((a) => el.removeAttribute(a));
      }
    });
    hint.hidden = !on;
    hint.textContent = on ? L.dialogHint : "";
  }
  function closeDialog() { dialog.close(); }
  function openComponent(el) {
    const id = el.dataset.component;
    const component = config.components[id];
    const step = flow.getState().current;
    if (selected) selected.classList.remove("is-selected");
    selected = el;
    el.classList.add("is-selected");
    dialog.open({
      component,
      facts: visibleFacts(component, ctxDef().id, step),
      returnFocus: el,
      onClose: () => { if (selected) selected.classList.remove("is-selected"); selected = null; },
    });
  }
  function onSceneClick(event) {
    if (!completed) return;
    const el = event.target.closest("[data-component]");
    if (el && scene.svg.contains(el)) openComponent(el);
  }
  function onSceneKey(event) {
    if (!completed || (event.key !== "Enter" && event.key !== " ")) return;
    const el = event.target.closest && event.target.closest("[data-component]");
    if (!el) return;
    event.preventDefault();
    openComponent(el);
  }
  stage.addEventListener("click", onSceneClick);
  stage.addEventListener("keydown", onSceneKey);

  // --- passaggi ------------------------------------------------------------
  function setStageFactor() {
    const k = motion.factor();
    stage.style.setProperty("--k", k);
  }
  async function playStep(i) {
    started = true;
    completed = false;
    closeDialog();
    const run = motion.begin();
    setStageFactor();
    await reconstruct(i, run);
    if (destroyed || !run.alive) return;
    setInteractive(false);
    const s = script().steps[i];
    stepTitle.textContent = s.title;
    stepText.textContent = s.text;
    stepNote.textContent = s.note || "";
    stepNote.hidden = !s.note;
    live.textContent = fill(L.stepAnnounce, { n: i + 1, total: script().steps.length, title: s.title });
    flow.begin(i);
    const ok = await runner.execList(s.actions, { instant: false, run });
    if (ok && run.alive && !destroyed) {
      flow.complete(i);
      completed = true;
      setInteractive(true);
      live.textContent += ` — ${L.stepDone}. ${L.dialogHint}`;
    }
  }
  /** Ripristina (senza riprodurre) lo stato di fine passaggio i: usato al cambio di layout a passaggio concluso. */
  async function settle(i) {
    const run = motion.begin();
    closeDialog();
    await reconstruct(i + 1, run);
    if (destroyed) return;
    completed = true;
    setInteractive(true);
  }
  function startContext(i) {
    ctxIndex = i;
    intro.hidden = true;
    pathSection.hidden = false;
    pathButtons.forEach((b, k) => b.update({ pressed: k === i }));
    ctxName.textContent = `${ctxDef().badge} — ${ctxDef().name}`;
    ctxDesc.textContent = ctxDef().description;
    flow.update({ steps: script().steps.map((s) => ({ title: s.stepper })) });
    flow.reset();
    layoutKey = layoutForWidth(network, stage.clientWidth);
    stage.classList.toggle(cx("stage--narrow"), layoutKey === "narrow");
    playStep(0);
  }
  function backToIntro() {
    motion.cancel();
    flow.interrupt();
    closeDialog();
    started = false;
    completed = false;
    pathSection.hidden = true;
    intro.hidden = false;
  }
  const onSelect = (event) => playStep(event.detail.index);
  const onRestart = () => startContext(ctxIndex);
  const onInfo = () => {
    infoPanel.hidden = !infoPanel.hidden;
    infoButton.element.setAttribute("aria-expanded", String(!infoPanel.hidden));
  };
  flow.element.addEventListener("sl:step-select", onSelect);
  flow.element.addEventListener("sl:step-proceed", onSelect);
  flow.element.addEventListener("sl:step-replay", onSelect);
  flow.element.addEventListener("sl:step-restart", onRestart);
  flow.element.addEventListener("sl:speed-change", setStageFactor);
  backButton.element.addEventListener("sl:click", backToIntro);
  infoButton.element.addEventListener("sl:click", onInfo);

  // mappa a due layout: scelta dalla larghezza REALE dello stage (la Sidebar ne ruba spazio)
  const observer = new ResizeObserver(() => {
    if (!started || destroyed) return;
    const next = layoutForWidth(network, stage.clientWidth);
    stage.classList.toggle(cx("stage--narrow"), next === "narrow");
    if (next === layoutKey) { applyCamera({ scene, camEl, stage, cam }); return; }
    layoutKey = next;
    const st = flow.getState();
    if (st.playing) playStep(st.current); else settle(st.current);
  });
  observer.observe(stage);

  // simbolo dei dati: rotazione continua (posa canonica con movimento ridotto)
  (function loop(now) {
    if (destroyed) return;
    if (scene) drawToken(scene, now, reducedQuery.matches);
    rafId = animClock.frame(loop);
  })(0);

  return function destroy() {
    destroyed = true;
    animClock.cancelFrame(rafId);
    motion.cancel();
    observer.disconnect();
    dialog.destroy();
    stage.removeEventListener("click", onSceneClick);
    stage.removeEventListener("keydown", onSceneKey);
    flow.element.removeEventListener("sl:step-select", onSelect);
    flow.element.removeEventListener("sl:step-proceed", onSelect);
    flow.element.removeEventListener("sl:step-replay", onSelect);
    flow.element.removeEventListener("sl:step-restart", onRestart);
    flow.element.removeEventListener("sl:speed-change", setStageFactor);
    backButton.element.removeEventListener("sl:click", backToIntro);
    infoButton.element.removeEventListener("sl:click", onInfo);
    [flow, detail, badge, backButton, infoButton, ...pathButtons].forEach((c) => c.destroy());
    root.remove();
  };
}
