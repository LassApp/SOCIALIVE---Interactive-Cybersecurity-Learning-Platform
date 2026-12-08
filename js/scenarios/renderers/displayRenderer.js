/**
 * displayRenderer.js
 * -----------------------------------------------------------------------
 * Renderer del type "display-pixels" (scenario "Il monitor: pixel e
 * proporzioni", area Computer Essentials). Un UNICO renderer
 * parametrizzato dai dati: tre percorsi indipendenti ("Proporzioni dello
 * schermo", "Pixel e immagine", "I pollici") descritti in display.json,
 * con la stessa immagine di riferimento (la spiaggia) in tutti.
 *
 * RIUSO (nessuna modifica ai componenti condivisi): StepFlow (barra dei
 * passaggi, Prosegui/Rivedi/Ricomincia, ingranaggio velocità),
 * animationTimeline (animazioni interrompibili), homeNetworkDialog
 * (finestra informativa identica a «La rete di casa»), Badge, Button e le
 * classi sl-disk-compare__* (stesso aspetto di HDD vs SSD).
 *
 * STATO PER PERCORSO: una istanza di StepFlow per percorso. Cambiare
 * percorso non azzera nulla; "Ricomincia" azzera solo il percorso
 * corrente; tornando a un percorso si RIPRODUCE il passaggio corrente
 * senza bloccare di nuovo gli sblocchi già ottenuti.
 *
 * Ingranaggio della velocità: unico (quello della prima istanza di
 * StepFlow) e valido per tutti i percorsi.
 *
 * FINESTRE INFORMATIVE: i dispositivi sono selezionabili solo quando
 * nessuna animazione è in corso (busy === false). Nel percorso Pixel il
 * monitor non è selezionabile prima dell'accensione perché il passaggio
 * non è completato finché non si preme «Accendi».
 *
 * Firma richiesta dall'engine: (container, scenario) => Promise<destroy|undefined>.
 */

import { createElement } from "../../utils/dom.js";
import { buildFallbackMessage } from "../../utils/fallbackMessage.js";
import { createLocalJsonResource } from "../../repositories/localJsonRepository.js";
import { create as createBadge } from "../../components/Badge.js";
import { create as createStepFlow } from "../../components/StepFlow.js";
import { createComponentDialog } from "../../utils/homeNetworkDialog.js";
import { createMotion } from "../../utils/animationTimeline.js";
import { create as createButton } from "../../components/Button.js";
import { loadBeach } from "../../utils/displayBeach.js";
import { ABORT, createKit } from "../../utils/displayKit.js";
import { STEP_KINDS } from "../../utils/displaySteps.js";
import { colorCount, fill, ratioInfo, resolutionInfo, sizeInfo, validateDisplay } from "../../utils/displayModel.js";

const CLASS = "sl-display-pixels";
const UI = "sl-disk-compare";
const ui = (name) => `${UI}__${name}`;
let instanceCounter = 0;

export async function renderDisplayPixels(container, scenario) {
  const ref = scenario.dataRefs && scenario.dataRefs.config;
  if (!ref) {
    console.error(`[displayRenderer] "dataRefs.config" assente per lo scenario "${scenario.id}".`);
    container.appendChild(buildFallbackMessage("Questo scenario non è disponibile al momento."));
    return undefined;
  }

  let data;
  let beach;
  try {
    data = await createLocalJsonResource({ url: ref }).get();
    const errors = validateDisplay(data);
    if (errors.length) throw new Error(`dati non validi: ${errors.join("; ")}`);
    beach = await loadBeach(data.beach);
  } catch (error) {
    console.error(`[displayRenderer] Impossibile caricare lo scenario "${scenario.id}"`, error);
    container.appendChild(buildFallbackMessage("Questo scenario non è disponibile al momento."));
    return undefined;
  }

  instanceCounter += 1;
  const L = data.labels;
  const motion = createMotion({
    getSpeed: () => (flows[0] ? flows[0].getSpeed() : 1),
    isReduced: () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  });
  let current = 0;
  let busy = true;

  /* ---- Navigazione: una StepFlow per percorso -------------------------- */
  const flows = data.paths.map((p) => createStepFlow({
    steps: p.steps.map((s) => ({ title: s.short || s.title })),
    labels: L, speeds: data.speeds, defaultSpeed: 1,
  }));
  const stepHost = createElement("div");
  const actionsHost = createElement("div");
  const pathButtons = data.paths.map((p, i) => {
    const b = createButton({ variant: "secondary", label: p.name, pressed: i === 0 });
    b.element.classList.add(ui("scenario-button"));
    b.element.addEventListener("sl:click", () => switchTo(i));
    return b;
  });

  /* ---- Layout ----------------------------------------------------------- */
  const badge = createBadge({ label: data.area, tone: "neutral" });
  const title = createElement("h1", { classNames: ui("title"), text: data.title });
  const header = createElement("header", { classNames: ui("header") }, [
    createElement("div", { classNames: ui("title-block") }, [badge.element, title]),
    flows[0].settings,
  ]);
  const selector = createElement("div", { classNames: ui("selector"), attrs: { role: "group", "aria-label": L.pathGroup } }, pathButtons.map((b) => b.element));
  const scene = createElement("div", { classNames: `${CLASS}__scene` });
  const caption = createElement("p", { classNames: ui("caption") });
  const hint = createElement("p", { classNames: `${CLASS}__hint` });
  const ctrl = createElement("div", { classNames: `${CLASS}__ctl` });
  const cmd = createElement("div", { classNames: `${CLASS}__ctl` });
  const dialog = createComponentDialog({ labels: L });
  const sceneCard = createElement("section", { classNames: [ui("panel"), `${CLASS}__card`], attrs: { "aria-label": L.scene } }, [
    createElement("div", { classNames: `${CLASS}__scroll` }, [scene]), caption, hint, ctrl, dialog.element,
  ]);
  const stepHeading = createElement("h2", { classNames: ui("card-title") });
  const stepText = createElement("p", { classNames: ui("text") });
  const explainCard = createElement("section", { classNames: ui("panel"), attrs: { "aria-label": L.explanation } }, [stepHeading, stepText, actionsHost, cmd]);
  const live = createElement("p", { classNames: "sl-visually-hidden", attrs: { role: "status", "aria-live": "polite" } });
  const root = createElement("div", { classNames: [CLASS, UI] }, [
    header, selector, stepHost, createElement("div", { classNames: `${CLASS}__stage` }, [sceneCard, explainCard]), live, beach.holder,
  ]);
  container.appendChild(root);

  /* ---- Stato visivo ------------------------------------------------------ */
  const refreshHint = () => { hint.textContent = !busy && scene.querySelector("[data-device]") ? L.hint : ""; };
  function setBusy(value) {
    busy = value;
    root.dataset.animating = String(value);
    scene.classList.toggle("is-busy", value);
    refreshHint();
  }
  const uiApi = {
    ctrl, cmd, setBusy,
    setCaption: (text) => { caption.textContent = text; },
    announce: (text) => { live.textContent = text; },
    flow: () => flows[current],
  };
  const stepValues = { colorCount: colorCount().toLocaleString("it-IT") };

  /* ---- Esecuzione di un passaggio ----------------------------------------- */
  async function start(index) {
    const flow = flows[current];
    const path = data.paths[current];
    const step = path.steps[index];
    dialog.close();
    flow.begin(index);
    const run = motion.begin();
    setBusy(true);
    root.dataset.path = path.id;
    root.dataset.step = String(index);
    ctrl.replaceChildren();
    cmd.replaceChildren();
    scene.replaceChildren();
    scene.className = `${CLASS}__scene`;
    caption.textContent = "";
    stepHeading.textContent = fill(L.stepAnnounce, { n: index + 1, total: path.steps.length, title: step.title });
    stepText.textContent = fill(step.text, stepValues);
    live.textContent = stepHeading.textContent;
    root.style.setProperty("--k", motion.factor());
    const handler = STEP_KINDS[step.kind];
    try {
      if (!handler) throw new Error(`kind di passaggio sconosciuto: "${step.kind}"`);
      await handler({ data, beach, scene, motion, stepIndex: index, ui: uiApi }, createKit(run, motion.factor), step);
      if (run.alive) {
        flow.complete(index);
        setBusy(false);
        live.textContent = `${stepHeading.textContent} ${L.stepDone2}`;
      }
    } catch (error) {
      if (error !== ABORT) console.error("[displayRenderer]", error);
    }
  }

  function switchTo(index) {
    if (index === current) return;
    dialog.close();
    motion.cancel();
    flows[current].interrupt();
    current = index;
    pathButtons.forEach((b, i) => b.update({ pressed: i === index }));
    mountFlow();
    start(flows[index].getState().current);
  }
  function mountFlow() {
    stepHost.replaceChildren(flows[current].element);
    actionsHost.replaceChildren(flows[current].actions);
  }

  const listeners = [];
  const listen = (target, type, fn) => { target.addEventListener(type, fn); listeners.push([target, type, fn]); };
  flows.forEach((flow, i) => {
    const run = (event) => { if (i === current) start(event.detail.index); };
    listen(flow.element, "sl:step-select", run);
    listen(flow.element, "sl:step-proceed", run);
    listen(flow.element, "sl:step-replay", run);
    listen(flow.element, "sl:step-restart", () => { if (i === current) { flow.reset(); start(0); } });
  });
  listen(flows[0].element, "sl:speed-change", () => root.style.setProperty("--k", motion.factor()));

  /* ---- Finestre informative sui dispositivi ----------------------------------- */
  function infoFor(deviceId) {
    const [kind, a, b] = deviceId.split("|");
    if (kind === "ratio") return ratioInfo(data, a);
    if (kind === "res") return resolutionInfo(data, a);
    return sizeInfo(data, a, Number(b));
  }
  function openDevice(element) {
    if (!element || busy) return;
    const info = infoFor(element.dataset.device);
    dialog.open({ component: info, facts: info.facts, returnFocus: element });
  }
  listen(scene, "click", (event) => openDevice(event.target.closest("[data-device]")));
  listen(scene, "keydown", (event) => {
    if (event.key !== "Enter" && event.key !== " ") return;
    const element = event.target.closest("[data-device]");
    if (!element) return;
    event.preventDefault();
    openDevice(element);
  });

  mountFlow();
  start(0);

  return function destroy() {
    motion.cancel();
    dialog.close();
    listeners.forEach(([target, type, fn]) => target.removeEventListener(type, fn));
    flows.forEach((flow) => flow.destroy());
    pathButtons.forEach((b) => b.destroy());
    badge.destroy();
    root.remove();
  };
}
