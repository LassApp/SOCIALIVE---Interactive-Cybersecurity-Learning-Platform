/**
 * cookieRenderer.js
 * -----------------------------------------------------------------------
 * Renderer per gli scenari di type "cookie-journey" (scenario "Cookie:
 * come i siti ricordano chi sei", area Reti). Due percorsi indipendenti
 * con lo stesso ambiente e gli stessi personaggi (utente, browser, sito,
 * server, servizio pubblicitario):
 *   - Cookie di prima parte: un negozio online ricorda lingua e carrello;
 *   - Cookie di terze parti: un servizio pubblicitario riconosce lo stesso
 *     browser su siti diversi.
 * Metafora ricorrente: il cookie è un post-it digitale che il browser
 * conserva e può ripresentare a un sito. È una metafora: nella realtà il
 * browser invia da solo il cookie al sito che lo ha creato, con regole sue
 * (per questo, in scena, al sito viaggia una COPIA del contenuto).
 *
 * STRUTTURA (tutti i testi, i copioni e i valori simbolici vengono da
 * cookie.json; la logica pura sta in utils/cookieModel.js, il disegno in
 * utils/cookieScene.js — questo file orchestra navigazione e passaggi):
 *   - schermata iniziale con la scelta del percorso;
 *   - barra dei passaggi, Prosegui/Rivedi/Ricomincia e velocità: componente
 *     condiviso StepFlow (regole di sblocco identiche agli altri scenari);
 *   - motore di animazione condiviso createMotion (run interrompibili,
 *     moltiplicatore di velocità, movimento ridotto);
 *   - approfondimento (pulsante «i»), catena Browser→Cookie→Server→
 *     Riconoscimento nell'ultimo passaggio del percorso 1, ispezione dei
 *     post-it, riepilogo finale (disponibile dopo aver concluso entrambi i
 *     percorsi; il progresso tra i due percorsi si mantiene finché si resta
 *     nello scenario, anche tornando alla scelta del percorso).
 *
 * SICUREZZA DEI CONTENUTI: solo identificativi simbolici (ABC123, XYZ789),
 * preferenze e informazioni non sensibili; nessuna password nei cookie
 * (verificato da validateCookie). Nessuna richiesta di rete verso
 * l'esterno, nessun dato salvato.
 *
 * Firma richiesta dall'engine: (container, scenario) => Promise<destroy|undefined>.
 */

import { createElement } from "../../utils/dom.js";
import { buildFallbackMessage } from "../../utils/fallbackMessage.js";
import { createLocalJsonResource } from "../../repositories/localJsonRepository.js";
import { create as createButton } from "../../components/Button.js";
import { create as createBadge } from "../../components/Badge.js";
import { create as createStepFlow } from "../../components/StepFlow.js";
import { createMotion } from "../../utils/animationTimeline.js";
import { easeStandard } from "../../utils/packetRoute.js";
import { buildInfoIcon } from "../../utils/stateIcons.js";
import { createCookieScene } from "../../utils/cookieScene.js";
import {
  validateCookie,
  normalizeConfig,
  stateAt,
  applyNow,
  applyTo,
  captureStart,
  tweenState,
} from "../../utils/cookieModel.js";

const CLASS = "sl-cookie";
const UI = "sl-disk-compare";
const LAST_STEP = 3;
const fill = (text, values) => text.replace(/\{(\w+)\}/g, (_, key) => String(values[key] ?? ""));

let instanceCounter = 0;

export async function renderCookie(container, scenario) {
  const configUrl = scenario.dataRefs?.config;
  const unavailable = () => container.appendChild(buildFallbackMessage("Questo scenario non è disponibile al momento."));
  if (!configUrl) {
    console.error(`[cookieRenderer] "dataRefs.config" assente per lo scenario "${scenario.id}".`);
    unavailable();
    return undefined;
  }
  let raw;
  try {
    raw = await createLocalJsonResource({ url: configUrl }).get();
  } catch (error) {
    console.error(`[cookieRenderer] Impossibile caricare la configurazione di "${scenario.id}"`, error);
    unavailable();
    return undefined;
  }
  const errors = validateCookie(raw);
  if (errors.length) {
    console.error(`[cookieRenderer] Configurazione non valida per "${scenario.id}":\n- ${errors.join("\n- ")}`);
    unavailable();
    return undefined;
  }

  const config = normalizeConfig(raw);
  const L = config.labels;
  const instanceId = `${CLASS}-${(instanceCounter += 1)}`;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  const ui = (name) => `${UI}__${name}`;
  const cx = (name) => `${CLASS}__${name}`;
  const components = [];
  const make = (component) => {
    components.push(component);
    return component;
  };

  // --- Stato ------------------------------------------------------------------------
  let pathIdx = null;
  let currentStep = 0;
  let playing = false;
  let chainOverride = -1; // indice della voce di catena scelta con il click (-1 = segue l'animazione)
  let infoOpen = false;
  let state = null;
  let destroyed = false;
  const finished = [false, false]; // percorsi conclusi (ultimo passaggio completato)
  const path = () => config.paths[pathIdx];

  // --- Componenti condivisi: barra passaggi, velocità, timeline ---------------------------
  const flow = make(
    createStepFlow({
      steps: config.paths[0].steps.map((s) => ({ title: s.stepper })),
      labels: { ...L, ...config.actions },
      speeds: config.settings.speeds,
      defaultSpeed: config.settings.defaultSpeed,
    })
  );
  const motion = createMotion({ getSpeed: () => flow.getSpeed(), isReduced: () => reduced.matches });

  // --- Intestazione e approfondimento -----------------------------------------------------
  const areaBadge = make(createBadge({ label: config.area, tone: "neutral" }));
  const heading = createElement("h1", { classNames: ui("title"), text: config.title });
  const titleBlock = createElement("div", { classNames: ui("title-block") }, [areaBadge.element, heading]);
  const infoButton = make(createButton({ variant: "icon", ariaLabel: L.info, icon: buildInfoIcon() }));
  infoButton.element.classList.add(ui("info-trigger"));
  infoButton.element.title = L.info;
  infoButton.element.setAttribute("aria-expanded", "false");
  infoButton.element.setAttribute("aria-controls", `${instanceId}-deep`);
  flow.toolbarButtons.prepend(infoButton.element);
  const header = createElement("div", { classNames: ui("header") }, [titleBlock, flow.settings]);

  const deep = createElement("section", { classNames: [cx("deep")], attrs: { id: `${instanceId}-deep`, "aria-label": config.deep.title } }, [
    createElement("h2", { classNames: ui("card-title"), text: config.deep.title }),
    createElement(
      "div",
      { classNames: cx("columns") },
      config.deep.columns.map((column) =>
        createElement("div", {}, [
          createElement("b", { text: column.title }),
          createElement("ul", {}, column.items.map((text) => createElement("li", { text }))),
        ])
      )
    ),
    createElement("ul", {}, config.deep.notes.map((text) => createElement("li", { text }))),
  ]);
  deep.hidden = true;

  // --- Schermata iniziale ------------------------------------------------------------------
  const symbolicBadge = make(createBadge({ label: L.symbolicNotice, tone: "neutral" }));
  const recapOpenIntro = make(createButton({ variant: "secondary", label: L.recapOpen }));
  recapOpenIntro.element.classList.add(cx("recap-open"));
  recapOpenIntro.element.hidden = true;
  const pickButtons = config.paths.map((p, i) => {
    const button = createElement(
      "button",
      { classNames: cx("pick"), attrs: { type: "button", "data-path": p.id } },
      [createElement("i", { text: p.badge }), createElement("b", { text: p.name }), createElement("span", { text: p.description })]
    );
    button.addEventListener("click", () => startPath(i));
    return button;
  });
  const intro = createElement("section", { classNames: cx("intro") }, [
    createElement("div", { classNames: cx("intro-card") }, [
      createElement("h2", { classNames: ui("card-title"), text: config.intro.title }),
      createElement("p", { classNames: ui("text"), text: config.intro.text }),
      symbolicBadge.element,
    ]),
    createElement("div", { classNames: cx("picks"), attrs: { role: "group", "aria-label": L.pathGroup } }, pickButtons),
    recapOpenIntro.element,
  ]);

  // --- Selettore di percorso (dentro lo scenario) -----------------------------------------------
  const backButton = make(createButton({ variant: "ghost", label: `← ${L.back}`, ariaLabel: L.backAria }));
  backButton.element.classList.add(cx("back"));
  const switchButtons = config.paths.map((p, i) => {
    const button = make(createButton({ variant: "secondary", label: p.short, pressed: false }));
    button.element.classList.add(ui("scenario-button"), cx("switch"));
    button.element.dataset.path = p.id;
    button.element.addEventListener("sl:click", () => {
      if (i !== pathIdx) startPath(i);
    });
    return button;
  });
  const selector = createElement("div", { classNames: ui("selector"), attrs: { role: "group", "aria-label": L.pathGroup } }, [
    backButton.element,
    ...switchButtons.map((b) => b.element),
  ]);

  // --- Scena e pannello esplicativo ------------------------------------------------------------------
  const inspectBox = createElement("div", { classNames: cx("inspect"), attrs: { role: "region", "aria-live": "polite" } });
  inspectBox.hidden = true;
  const scene = createCookieScene({
    config,
    inspectLabel: L.inspectHint,
    onInspect: (id) => {
      const def = config.actors.find((actor) => actor.id === id);
      inspectBox.replaceChildren(
        createElement("b", { text: def.inspect.title }),
        createElement("ul", {}, def.inspect.items.map((text) => createElement("li", { text })))
      );
      inspectBox.hidden = false;
    },
  });
  const caption = createElement("p", { classNames: cx("caption"), attrs: { "aria-hidden": "true" } });
  const symbolicNote = make(createBadge({ label: L.symbolicNotice, tone: "neutral" }));
  const sceneCard = createElement("div", { classNames: [ui("panel"), cx("card")] }, [scene.element, caption, symbolicNote.element]);

  const stepHeading = createElement("h2", { classNames: ui("card-title") });
  const stepText = createElement("p", { classNames: ui("text") });
  const stepNote = createElement("p", { classNames: cx("note") });
  const chainButtons = config.chain.map((entry, i) => {
    const button = createElement("button", { text: entry.label, attrs: { type: "button", "aria-pressed": "false" } });
    button.addEventListener("click", () => {
      if (playing) return;
      chainOverride = i;
      paint();
    });
    return button;
  });
  const chainChildren = [];
  chainButtons.forEach((button, i) => {
    chainChildren.push(button);
    if (i < chainButtons.length - 1) chainChildren.push(createElement("span", { text: "→", attrs: { "aria-hidden": "true" } }));
  });
  const chain = createElement("div", { classNames: cx("chain"), attrs: { role: "group", "aria-label": L.chainAria } }, chainChildren);
  chain.hidden = true;
  const recapOpen = make(createButton({ variant: "secondary", label: L.recapOpen }));
  recapOpen.element.classList.add(cx("recap-open"));
  recapOpen.element.hidden = true;
  const explainCard = createElement("div", { classNames: [ui("panel"), cx("card"), cx("explain")] }, [
    stepHeading,
    stepText,
    stepNote,
    chain,
    inspectBox,
    flow.actions,
    recapOpen.element,
  ]);
  const stage = createElement("div", { classNames: cx("stage") }, [sceneCard, explainCard]);
  const pathSection = createElement("div", { classNames: cx("path") }, [selector, flow.element, stage]);
  pathSection.hidden = true;

  // --- Riepilogo finale (breve, non un quiz) ------------------------------------------------------------
  const recapBack = make(createButton({ variant: "secondary", label: L.recapBack }));
  const recapGrid = createElement(
    "div",
    { classNames: cx("recap-grid") },
    config.recap.map((item) => {
      const answer = createElement("span", { text: L.recapReveal });
      const button = createElement("button", { attrs: { type: "button", "aria-expanded": "false" } }, [createElement("b", { text: item.question }), answer]);
      button.addEventListener("click", () => {
        const open = button.getAttribute("aria-expanded") === "false";
        button.setAttribute("aria-expanded", String(open));
        answer.textContent = open ? item.answer : L.recapReveal;
      });
      return button;
    })
  );
  const recapSection = createElement("section", { classNames: [ui("panel"), cx("card"), cx("recap")], attrs: { "aria-label": L.recapOpen } }, [
    createElement("h2", { classNames: ui("card-title"), text: L.recapOpen }),
    recapGrid,
    recapBack.element,
  ]);
  recapSection.hidden = true;

  const liveStatus = createElement("p", { classNames: "sl-visually-hidden", attrs: { role: "status", "aria-live": "polite" } });
  const root = createElement("div", { classNames: [CLASS, UI] }, [header, deep, intro, pathSection, recapSection, liveStatus]);
  container.appendChild(root);

  // --- Aggiornamento dell'interfaccia ---------------------------------------------------------------------------
  const announce = (text) => {
    liveStatus.textContent = text;
  };
  function paint() {
    if (!state) return;
    scene.render(state);
    caption.textContent = state.caption;
    scene.element.setAttribute("aria-label", fill(L.sceneAria, { caption: state.caption }));
    const chainIdx = chainOverride >= 0 ? chainOverride : state.chain;
    chainButtons.forEach((button, i) => {
      button.setAttribute("aria-pressed", String(i === chainIdx));
      button.disabled = playing;
    });
    if (chainOverride >= 0) scene.render({ ...state, hl: config.chain[chainOverride].hl });
  }
  function refreshUi() {
    const bothDone = finished[0] && finished[1];
    root.dataset.path = pathIdx == null ? "" : path().id;
    root.dataset.step = String(currentStep);
    root.dataset.animating = String(playing);
    switchButtons.forEach((b, i) => b.update({ pressed: i === pathIdx }));
    recapOpenIntro.element.hidden = !bothDone;
    recapOpen.element.hidden = !(bothDone && pathIdx != null && currentStep === LAST_STEP && !playing);
    chain.hidden = !(pathIdx != null && path().steps[currentStep].chain);
  }
  function showExplain(i) {
    const step = path().steps[i];
    stepHeading.textContent = fill(L.stepNumber, { n: i + 1, title: step.title });
    stepText.textContent = step.text;
    stepNote.textContent = step.note;
    inspectBox.hidden = true;
    chainOverride = -1;
  }

  // --- Passaggi ------------------------------------------------------------------------------------------------------
  async function runStep(i) {
    const run = motion.begin();
    root.style.setProperty("--k", String(motion.factor()));
    currentStep = i;
    playing = true;
    flow.begin(i);
    state = stateAt(config, pathIdx, i, -1); // situazione alla fine del passaggio precedente
    showExplain(i);
    announce(fill(L.stepAnnounce, { n: i + 1, total: path().steps.length, title: path().steps[i].title }));
    refreshUi();
    paint();
    for (const frame of path().steps[i].frames) {
      if (!run.alive || destroyed) return;
      applyNow(state, frame.now);
      paint();
      if (frame.to) {
        const start = captureStart(state, frame.to);
        const completed = await run.frames(frame.dur, (p) => {
          tweenState(state, start, frame.to, easeStandard(p));
          paint();
        });
        if (!completed) return;
        applyTo(state, frame.to);
        paint();
      } else if (!(await run.wait(frame.dur))) {
        return;
      }
    }
    playing = false;
    if (i === LAST_STEP) finished[pathIdx] = true;
    flow.complete(i);
    refreshUi();
    paint();
  }
  function startPath(i) {
    motion.cancel();
    pathIdx = i;
    flow.reset();
    flow.update({ steps: path().steps.map((s) => ({ title: s.stepper })) });
    intro.hidden = true;
    recapSection.hidden = true;
    pathSection.hidden = false;
    scene.resize();
    runStep(0);
  }
  function backToIntro() {
    motion.cancel();
    flow.reset();
    playing = false;
    pathIdx = null;
    state = null;
    pathSection.hidden = true;
    recapSection.hidden = true;
    intro.hidden = false;
    refreshUi();
  }
  function openRecap() {
    motion.cancel();
    flow.interrupt();
    playing = false;
    intro.hidden = true;
    pathSection.hidden = true;
    recapSection.hidden = false;
  }
  function closeRecap() {
    recapSection.hidden = true;
    backToIntro();
  }

  // --- Eventi ------------------------------------------------------------------------------------------------------------
  const onSelect = (e) => runStep(e.detail.index);
  const onRestart = () => {
    motion.cancel();
    flow.reset();
    runStep(0);
  };
  const onInfo = () => {
    infoOpen = !infoOpen;
    deep.hidden = !infoOpen;
    infoButton.element.setAttribute("aria-expanded", String(infoOpen));
  };
  flow.element.addEventListener("sl:step-select", onSelect);
  flow.element.addEventListener("sl:step-proceed", onSelect);
  flow.element.addEventListener("sl:step-replay", onSelect);
  flow.element.addEventListener("sl:step-restart", onRestart);
  backButton.element.addEventListener("sl:click", backToIntro);
  infoButton.element.addEventListener("sl:click", onInfo);
  recapOpen.element.addEventListener("sl:click", openRecap);
  recapOpenIntro.element.addEventListener("sl:click", openRecap);
  recapBack.element.addEventListener("sl:click", closeRecap);

  return function destroy() {
    destroyed = true;
    motion.cancel();
    flow.element.removeEventListener("sl:step-select", onSelect);
    flow.element.removeEventListener("sl:step-proceed", onSelect);
    flow.element.removeEventListener("sl:step-replay", onSelect);
    flow.element.removeEventListener("sl:step-restart", onRestart);
    backButton.element.removeEventListener("sl:click", backToIntro);
    infoButton.element.removeEventListener("sl:click", onInfo);
    recapOpen.element.removeEventListener("sl:click", openRecap);
    recapOpenIntro.element.removeEventListener("sl:click", openRecap);
    recapBack.element.removeEventListener("sl:click", closeRecap);
    scene.destroy();
    components.forEach((component) => component.destroy());
    root.remove();
  };
}
