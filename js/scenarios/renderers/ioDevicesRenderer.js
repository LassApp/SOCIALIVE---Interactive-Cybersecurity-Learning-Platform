/**
 * ioDevicesRenderer.js
 * -----------------------------------------------------------------------
 * Renderer per gli scenari di type "io-devices" (scenario "Dispositivi di
 * input e output", area Computer Essentials). UN SOLO renderer, due
 * varianti (Tastiera / Mobile) che condividono motore di animazione,
 * controlli, barra dei passaggi, regola cromatica e copione dati: cambiano
 * soltanto scena, dispositivi e testi, tutti letti da io.json.
 *
 * LA STORIA — il dato digitale "CIAO" si compone ai tasti, viaggia fino
 * alla CPU, si scompone in lettere/ASCII/bit e torna al monitor (o allo
 * schermo). Il dato è il TESSERATTO di "Viaggio dei dati": geometria in
 * utils/tesseract.js, disegno in utils/tesseractView.js, colori dei 4
 * pacchetti (primary, warning, success, error: C, I, A, O). I testi
 * rivolti allo studente non lo nominano mai: parlano di "dato".
 *
 * RIUSO — stessa timeline di HDD vs SSD (createMotion: interruzione
 * pulita, moltiplicatore di velocità, movimento ridotto), stessa icona
 * ingranaggio, stesse icone di stato, stessi componenti Card/Button/Badge.
 * Barra dei passaggi, selettore e pannello velocità usano di proposito le
 * classi `sl-disk-compare__*` di disk-compare.css (UI): stesso aspetto
 * senza duplicare ~250 righe di CSS. Accoppiamento dichiarato: il passo
 * successivo è rinominarle in un prefisso neutro condiviso (debito).
 *
 * REGOLE DEI PASSAGGI — lo stato è funzione del numero di passaggio:
 * aprire il passaggio N applica ISTANTANEAMENTE la situazione alla fine
 * del N-1 e poi riproduce N. Un passaggio si sblocca solo al completamento
 * NATURALE della sua animazione: interromperlo (altro passaggio, Rivedi,
 * Ricomincia, cambio variante) non lo completa mai. La velocità è un
 * moltiplicatore globale del tempo e resta invariata cambiando variante.
 *
 * SCENA 3D — CSS 3D, nessuna libreria: un "mondo" con perspective sul
 * contenitore e una camera (scale/rotate/translate) che inquadra il
 * dispositivo attivo con zoom avanti e indietro. Il livello di zoom è
 * espresso come larghezza di mondo visibile (vw): a 375px l'inquadratura
 * resta leggibile perché la scala si ricalcola dalla larghezza reale.
 *
 * Firma richiesta dall'engine: (container, scenario) => Promise<destroy|undefined>.
 */

import { createElement, clearChildren } from "../../utils/dom.js";
import { svgNode } from "../../utils/svg.js";
import { buildFallbackMessage } from "../../utils/fallbackMessage.js";
import { createLocalJsonResource } from "../../repositories/localJsonRepository.js";
import { create as createButton } from "../../components/Button.js";
import { create as createCard } from "../../components/Card.js";
import { create as createBadge } from "../../components/Badge.js";
import { createMotion } from "../../utils/animationTimeline.js";
import { buildSettingsIcon } from "../../utils/settingsIcon.js";
import { buildInfoIcon, buildStateIcon } from "../../utils/stateIcons.js";
import { CANONICAL_POSE, idlePose, settlePose } from "../../utils/tesseract.js";
import { createTesseractView, PART_DIRECTIONS } from "../../utils/tesseractView.js";
import { validateIoConfig, fillTemplate } from "../../utils/ioModel.js";

const CLASS = "sl-io-devices";
const UI = "sl-disk-compare"; // controlli condivisi: vedi "RIUSO" in testa al file
const ABORT = new Error("run interrotta");
const SHIFT = "⇧";
const ZERO = [0, 0, 0, 0];
let instanceCounter = 0;

// Geometria del mondo (px di mondo) e inquadrature (cx, cy = punto guardato,
// vw = larghezza di mondo visibile, rx/ry = inclinazione). Resa grafica, non contenuto.
const GEO = {
  keyboard: {
    input: { x: -340, y: 30 }, asmIn: { x: -340, y: -105 }, cpu: { x: 0, y: 0 }, asmOut: { x: 340, y: -40 },
    cam: {
      in: { x: -340, y: -15, vw: 560, rx: 16, ry: -14 },
      wide: { x: 0, y: -10, vw: 1100, rx: 10, ry: 0 },
      cpu: { x: 0, y: 0, vw: 420, rx: 6, ry: 8 },
      data: { x: 0, y: 0, vw: 460, nvw: 380, rx: 2, ry: 0 },
      out: { x: 340, y: -10, vw: 460, rx: 6, ry: -10 },
    },
  },
  mobile: {
    input: { x: -300, y: 0 }, asmIn: { x: -130, y: -10 }, cpu: { x: 90, y: 0 }, asmOut: { x: -130, y: -10 },
    cam: {
      in: { x: -215, y: 20, vw: 480, rx: 4, ry: -10 },
      wide: { x: -100, y: 0, vw: 660, rx: 8, ry: 0 },
      cpu: { x: 90, y: 0, vw: 460, rx: 6, ry: 8 },
      data: { x: 90, y: 0, vw: 460, nvw: 380, rx: 2, ry: 0 },
      out: { x: -215, y: -10, vw: 480, rx: 4, ry: 10 },
    },
  },
};

const colorVar = (letter) => `var(--sl-color-${letter.color}-500)`;

// Disposizione delle 4 carte-lettera attorno a un punto: righe (numeri) o 2×2 (bit).
function cardLayout(mode, at) {
  return [0, 1, 2, 3].map((i) =>
    mode === "dec"
      ? { x: at.x + (i - 1.5) * 84, y: at.y, w: 76, h: 56 }
      : { x: at.x + (i % 2 ? 86 : -86), y: at.y + (i < 2 ? -34 : 34), w: 164, h: 54 }
  );
}

export async function renderIoDevices(container, scenario) {
  const ref = scenario.dataRefs?.io;
  if (!ref) {
    console.error(`[ioDevicesRenderer] "dataRefs.io" assente per lo scenario "${scenario.id}".`);
    container.appendChild(buildFallbackMessage("Questo scenario non è disponibile al momento."));
    return undefined;
  }

  let config;
  try {
    config = validateIoConfig(await createLocalJsonResource({ url: ref }).get());
  } catch (error) {
    console.error(`[ioDevicesRenderer] Impossibile caricare i dati di "${scenario.id}"`, error);
    container.appendChild(buildFallbackMessage("Questo scenario non è disponibile al momento."));
    return undefined;
  }

  const L = config.labels;
  const letters = config.letters;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");

  // --- Stato -----------------------------------------------------------------
  let vIdx = 0;
  let cur = 0;
  let done = new Set();
  let playing = false;
  let destroyed = false;
  let speed = config.settings.defaultSpeed;
  let settingsOpen = false;
  let infoOpen = false;
  let scene = null; // riferimenti agli elementi della scena corrente
  let lastCam = null;
  let typedCount = -1;
  const motion = createMotion({ getSpeed: () => speed, isReduced: () => reduced.matches });
  const instanceId = `${CLASS}-${(instanceCounter += 1)}`;
  const components = [];
  const make = (component) => {
    components.push(component);
    return component;
  };
  const variant = () => config.variants[vIdx];
  const geo = () => GEO[variant().id];
  const ui = (name) => `${UI}__${name}`;

  // --- Intestazione -------------------------------------------------------------
  const areaBadge = make(createBadge({ label: config.areaLabel, tone: "neutral" }));
  const heading = createElement("h1", { classNames: ui("title"), text: scenario.title || "" });
  const titleBlock = createElement("div", { classNames: ui("title-block") }, [areaBadge.element, heading]);

  const settingsButton = make(createButton({ variant: "icon", ariaLabel: L.settings, icon: buildSettingsIcon() }));
  settingsButton.element.classList.add(ui("settings-trigger"));
  settingsButton.element.title = L.settings;
  settingsButton.element.setAttribute("aria-haspopup", "true");
  settingsButton.element.setAttribute("aria-expanded", "false");
  settingsButton.element.setAttribute("aria-controls", `${instanceId}-settings`);

  const infoButton = make(createButton({ variant: "icon", ariaLabel: L.info, icon: buildInfoIcon() }));
  infoButton.element.classList.add(ui("info-trigger"));
  infoButton.element.title = L.info;
  infoButton.element.setAttribute("aria-expanded", "false");
  infoButton.element.setAttribute("aria-controls", `${instanceId}-info`);

  const speedOptions = config.settings.speeds.map((option) => {
    const input = createElement("input", {
      classNames: ui("speed-input"),
      attrs: { type: "radio", name: `${instanceId}-speed`, value: String(option.value) },
    });
    input.checked = option.value === speed;
    const chip = createElement("label", { classNames: ui("speed-chip") }, [
      input,
      createElement("span", { classNames: ui("speed-label"), text: option.label }),
    ]);
    return { input, chip, value: option.value };
  });
  const speedGroup = createElement("fieldset", { classNames: ui("speed-group") }, [
    createElement("legend", { classNames: ui("speed-legend"), text: L.speedGroup }),
    createElement("div", { classNames: ui("speed-options") }, speedOptions.map((o) => o.chip)),
  ]);
  const settingsPanel = createElement("div", { classNames: ui("settings-panel"), attrs: { id: `${instanceId}-settings` } }, [speedGroup]);
  settingsPanel.hidden = true;
  const toolbar = createElement("div", { classNames: ui("toolbar") }, [
    createElement("div", { classNames: ui("toolbar-buttons") }, [settingsButton.element, infoButton.element]),
    settingsPanel,
  ]);
  const header = createElement("header", { classNames: ui("header") }, [titleBlock, toolbar]);
  const infoBox = createElement("p", { classNames: ui("info"), attrs: { id: `${instanceId}-info` } });
  infoBox.hidden = true;

  // --- Selettore variante e barra dei passaggi ---------------------------------------
  const variantButtons = config.variants.map((v) => {
    const button = make(createButton({ variant: "secondary", label: v.name, pressed: false }));
    button.element.classList.add(ui("scenario-button"));
    return button;
  });
  const selector = createElement("div", { classNames: ui("selector"), attrs: { role: "group", "aria-label": L.scenarioGroup } }, variantButtons.map((b) => b.element));
  const counter = createElement("p", { classNames: ui("counter") });
  const stepList = createElement("ol", { classNames: ui("steps") });
  const stepNav = createElement("nav", { classNames: ui("stepper"), attrs: { "aria-label": L.stepperAria } }, [counter, stepList]);

  // --- Palcoscenico: animazione | spiegazione e comandi ---------------------------------
  const world = createElement("div", { classNames: `${CLASS}__world` });
  const caption = createElement("p", { classNames: `${CLASS}__caption` });
  const view = createElement("div", { classNames: `${CLASS}__view`, attrs: { role: "img", "aria-label": L.sceneAria } }, [world, caption]);
  const sceneCard = make(createCard({ content: [view] }));
  sceneCard.element.classList.add(`${CLASS}__panel`);

  const stepHeading = createElement("h2", { classNames: ui("card-title") });
  const stepText = createElement("p", { classNames: ui("text"), attrs: { role: "status", "aria-live": "polite" } });
  const proceedButton = make(createButton({ variant: "primary", label: config.actions.next }));
  const replayButton = make(createButton({ variant: "secondary", label: config.actions.replay }));
  const restartButton = make(createButton({ variant: "secondary", label: config.actions.restart }));
  const actions = createElement("div", { classNames: ui("actions") }, [proceedButton.element, replayButton.element, restartButton.element]);
  const explainCard = make(createCard({ content: [stepHeading, stepText, actions] }));
  explainCard.element.classList.add(`${CLASS}__panel`);

  const stage = createElement("div", { classNames: `${CLASS}__stage` }, [sceneCard.element, explainCard.element]);
  const liveStatus = createElement("p", { classNames: "sl-visually-hidden", attrs: { role: "status", "aria-live": "polite" } });
  const root = createElement("div", { classNames: [CLASS, UI] }, [header, infoBox, selector, stepNav, stage, liveStatus]);

  // --- Costruzione della scena (dispositivi, tesseratto, carte-lettera) -------------------
  const el = (tag, classes, children = [], attrs = {}) => createElement(tag, { classNames: classes, attrs }, children);
  const place = (node, x, y, z) => {
    node.style.setProperty("--x", String(x));
    node.style.setProperty("--y", String(y));
    if (z !== undefined) node.style.setProperty("--z", `${z}px`);
    return node;
  };
  const obj = (extra, x, y, z) => place(el("div", [`${CLASS}__obj`, ...extra]), x, y, z);
  const tag = (kind) => el("span", `${CLASS}__tag`, [document.createTextNode(L[kind])]);
  const label = (name, kind) => el("div", `${CLASS}__dlabel`, [document.createTextNode(name), tag(kind)]);
  const chip = (letter) => {
    const node = el("span", [`${CLASS}__chip`, `${CLASS}__pat--${letter.pattern}`], [document.createTextNode(letter.char)]);
    node.style.setProperty("--c", colorVar(letter));
    node.setAttribute("title", fillTemplate(L.colorLetter, letter));
    return node;
  };

  function buildKeyboard(shiftLabel) {
    const keys = new Map();
    const node = el("div", `${CLASS}__kbd`);
    config.keyRows.forEach((row, r) => {
      const rowNode = el("div", `${CLASS}__krow`);
      rowNode.style.marginLeft = `${r * 8}px`;
      const chars = r === 2 ? [SHIFT, ...row] : [...row];
      chars.forEach((ch) => {
        const key = el("span", [`${CLASS}__key`, ch === SHIFT ? `${CLASS}__key--shift` : ""], [document.createTextNode(ch === SHIFT ? shiftLabel : ch)], { "data-k": ch });
        keys.set(ch, key);
        rowNode.appendChild(key);
      });
      node.appendChild(rowNode);
    });
    node.appendChild(el("div", `${CLASS}__krow`, [el("span", [`${CLASS}__key`, `${CLASS}__key--space`])]));
    return { node, keys };
  }

  function buildScene() {
    const v = variant();
    const g = geo();
    const kb = buildKeyboard(v.shiftLabel);
    const s = { keys: kb.keys, kbd: kb.node };
    const dieNode = el("div", `${CLASS}__die`, [el("i")]);
    s.cpu = place(el("div", [`${CLASS}__obj`, `${CLASS}__dev`, `${CLASS}__cpu`], [label(v.devices.cpu, "tagCpu"), dieNode]), g.cpu.x, g.cpu.y);
    const parts = [];
    if (v.id === "keyboard") {
      s.input = place(el("div", [`${CLASS}__obj`, `${CLASS}__dev`, `${CLASS}__kb`], [label(v.devices.input, "tagInput"), kb.node]), g.input.x, g.input.y);
      s.scr = el("div", `${CLASS}__scr`);
      s.output = place(el("div", [`${CLASS}__obj`, `${CLASS}__dev`, `${CLASS}__mon`], [label(v.devices.output, "tagOutput"), el("div", `${CLASS}__bezel`, [s.scr])]), 340, -10);
      parts.push(s.input, s.cpu, s.output, obj([`${CLASS}__cab`], -128, 25), obj([`${CLASS}__cab`], 140, -2));
      parts[3].style.width = "84px";
      parts[4].style.width = "110px";
    } else {
      const icons = Array.from({ length: 11 }, () => el("i", `${CLASS}__ai`));
      const appIcon = el("i", [`${CLASS}__ai`, `${CLASS}__ai--app`], [buildBubbleIcon()]);
      icons.splice(5, 0, appIcon);
      s.appIcon = appIcon;
      s.field = el("div", `${CLASS}__field`);
      s.bubble = el("div", [`${CLASS}__bubble`, `${CLASS}__bubble--me`]);
      s.bubble.hidden = true;
      s.tagIn = el("span", [`${CLASS}__tag`, `${CLASS}__tag--in`], [document.createTextNode(L.tagInput)], { title: v.devices.input });
      s.tagOut = el("span", `${CLASS}__tag`, [document.createTextNode(L.tagOutput)], { title: v.devices.output });
      s.tagIn.hidden = s.tagOut.hidden = true;
      const chat = el("div", `${CLASS}__chat`, [
        el("div", `${CLASS}__apphead`, [document.createTextNode(v.app.name), s.tagOut]),
        el("div", `${CLASS}__contact`, [document.createTextNode(v.app.contact)]),
        el("div", `${CLASS}__bubble`, [document.createTextNode(v.app.incoming)]),
        s.bubble,
        s.field,
      ]);
      const screen = el("div", `${CLASS}__pscr`, [el("div", `${CLASS}__home`, icons), chat, s.tagIn]);
      s.input = s.output = place(el("div", [`${CLASS}__obj`, `${CLASS}__dev`, `${CLASS}__phone`], [screen, kb.node]), g.input.x, 0);
      parts.push(s.input, s.cpu, obj([`${CLASS}__cab`], -108, 0));
      parts[2].style.width = "196px";
    }
    s.parts = parts;
    s.tessEl = obj([`${CLASS}__tess`], 0, 0, 76);
    const svg = svgNode("svg", { viewBox: "0 0 200 200", "aria-hidden": "true" });
    s.tessEl.appendChild(svg);
    s.view = createTesseractView({ parent: svg, colors: letters.map(colorVar), className: `${CLASS}-tess` });
    s.pieces = letters.map((l) => {
      const piece = obj([`${CLASS}__piece`, `${CLASS}__pat--${l.pattern}`], 0, 0, 70);
      piece.style.setProperty("--c", colorVar(l));
      return piece;
    });
    parts.forEach((node) => world.appendChild(node));
    world.appendChild(s.tessEl);
    s.pieces.forEach((p) => world.appendChild(p));
    return s;
  }

  function buildBubbleIcon() {
    const svg = svgNode("svg", { viewBox: "0 0 24 24", fill: "currentColor", "aria-hidden": "true" });
    svg.appendChild(svgNode("path", { d: "M4 5h16a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H10l-4 3.5V16H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z" }));
    return svg;
  }

  // --- Camera, tesseratto, carte-lettera ----------------------------------------------------
  function setCam(c) {
    lastCam = c;
    // Su viste strette l'inquadratura dei dati (numeri e bit) si stringe: ciò che si legge resta leggibile.
    const vw = view.clientWidth && view.clientWidth < 520 && c.nvw ? c.nvw : c.vw;
    world.style.transform = `scale(${(view.clientWidth || vw) / vw}) rotateX(${c.rx}deg) rotateY(${c.ry}deg) translate3d(${-c.x}px,${-c.y}px,0)`;
  }
  const resizeObserver = new ResizeObserver(() => {
    if (!lastCam) return;
    world.classList.add("is-instant");
    setCam(lastCam);
    void world.offsetWidth;
    world.classList.remove("is-instant");
  });
  resizeObserver.observe(view);

  let pose = { ...CANONICAL_POSE };
  let explode = 0;
  let partAlpha = [...ZERO];
  let rotating = false;
  let rotationStart = 0;
  let dirty = true;
  let rafId = 0;
  function tick(now) {
    if (destroyed) return;
    if (rotating) {
      pose = idlePose(now - rotationStart);
      dirty = true;
    }
    if (dirty && scene) {
      scene.view.render(pose, explode, partAlpha);
      dirty = false;
    }
    rafId = requestAnimationFrame(tick);
  }
  function startRotation() {
    pose = { ...CANONICAL_POSE };
    dirty = true;
    rotating = !reduced.matches; // con movimento ridotto il dato resta fermo nella posa canonica
    rotationStart = performance.now();
  }
  const setAlpha = (values) => {
    partAlpha = [...values];
    dirty = true;
  };
  const setExplode = (value) => {
    explode = value;
    dirty = true;
  };

  function put(i, o, instant) {
    const node = scene.pieces[i];
    if (instant) node.classList.add("is-instant");
    Object.entries(o).forEach(([key, value]) => {
      if (key === "o") node.style.opacity = String(value);
      else node.style.setProperty(`--${key}`, String(value));
    });
    if (instant) {
      void node.offsetWidth;
      node.classList.remove("is-instant");
    }
  }
  function setLabel(i, mode) {
    const node = scene.pieces[i];
    if (node.dataset.mode === mode) return;
    node.dataset.mode = mode;
    clearChildren(node);
    const l = letters[i];
    const add = (tagName, text, cls) => node.appendChild(createElement(tagName, { classNames: cls || "", text }));
    if (mode === "let") add("b", l.char);
    else if (mode === "dec") {
      add("b", l.char);
      add("span", `= ${l.ascii}`);
    } else if (mode === "bin") {
      add("span", `${l.char} = ${l.ascii}`);
      add("b", l.bits, `${CLASS}__bits`);
    }
  }
  const moveTess = (at) => place(scene.tessEl, at.x, at.y);
  // Centro schermo della parte k quando il dato è "esploso" (dove nascono le carte).
  function detached(at, k) {
    const c = scene.view.centres[k];
    const d = scene.view.shape.detach;
    return { x: at.x + (c.x - 100) + PART_DIRECTIONS[k].x * d, y: at.y + (c.y - 100) + PART_DIRECTIONS[k].y * d };
  }
  function layoutCards(mode, at) {
    cardLayout(mode, at).forEach((p, i) => put(i, { ...p, o: 1 }));
  }
  const hideCards = (at, instant) => letters.forEach((_, i) => put(i, { ...detached(at, i), w: 34, h: 34, o: 0 }, instant));

  // --- Parola digitata / mostrata ----------------------------------------------------------------
  function setTyped(n) {
    if (variant().id !== "mobile" || n === typedCount) return;
    typedCount = n;
    clearChildren(scene.field);
    letters.slice(0, n).forEach((l) => scene.field.appendChild(chip(l)));
    if (n === 0) scene.field.appendChild(createElement("small", { classNames: `${CLASS}__placeholder`, text: L.fieldPlaceholder }));
  }
  function showWord(target, count) {
    clearChildren(target);
    letters.slice(0, count).forEach((l) => target.appendChild(chip(l)));
  }
  function setOutput(count) {
    if (variant().id === "keyboard") {
      if (count === 0) {
        clearChildren(scene.scr);
        scene.scr.appendChild(createElement("span", { classNames: `${CLASS}__cursor`, text: "▍" }));
      } else showWord(scene.scr, count);
    } else {
      scene.bubble.hidden = count === 0;
      showWord(scene.bubble, count);
    }
  }
  function setActive(name) {
    scene.cpu.classList.toggle("is-active", name === "cpu");
    scene.input.classList.toggle("is-active", name === "input" || (variant().id === "mobile" && name === "output"));
    if (variant().id === "keyboard") scene.output.classList.toggle("is-active", name === "output");
    else {
      scene.tagIn.hidden = name !== "input";
      scene.tagOut.hidden = name !== "output";
    }
  }
  const setBusy = (on) => scene.cpu.classList.toggle("is-busy", on);
  const setCaption = (key, values) => {
    caption.textContent = key ? fillTemplate(variant().captions[key], values) : "";
  };

  // --- Stati per passaggio (lo stato è funzione del numero di passaggio) ----------------------------
  function sceneStates() {
    const g = geo();
    const mobile = variant().id === "mobile";
    const flags = (o) => ({ ph: "chat", kb: 1, typed: 4, out: 0, act: "cpu", ...o });
    return {
      start: { cam: g.cam.in, t: { kind: "whole", at: g.asmIn, alpha: ZERO }, f: { ph: mobile ? "home" : "chat", kb: mobile ? 0 : 1, typed: 0, out: 0, act: "input" } },
      end: [
        { cam: g.cam.in, t: { kind: "whole", at: g.asmIn, alpha: [1, 1, 1, 1] }, f: flags({ act: "input" }) },
        { cam: g.cam.cpu, t: { kind: "whole", at: g.cpu, alpha: [1, 1, 1, 1] }, f: flags({}) },
        { cam: g.cam.data, t: { kind: "dec", at: g.cpu }, f: flags({}) },
        { cam: g.cam.data, t: { kind: "bin", at: g.cpu }, f: flags({}) },
        { cam: g.cam.out, t: { kind: "none", at: g.asmOut }, f: flags({ typed: 0, out: 4, act: "output" }) },
      ],
    };
  }

  function applyState(st, instant) {
    if (instant) world.classList.add("is-instant");
    world.classList.remove("is-flying");
    setCam(st.cam);
    world.dataset.ph = st.f.ph;
    world.dataset.kb = String(st.f.kb);
    scene.appIcon?.classList.remove("is-tap");
    setTyped(st.f.typed);
    setOutput(st.f.out);
    setActive(st.f.act);
    setBusy(false);
    moveTess(st.t.at);
    setExplode(0);
    if (st.t.kind === "whole") {
      setAlpha(st.t.alpha);
      hideCards(st.t.at, true);
      startRotation();
    } else {
      setAlpha(ZERO);
      rotating = false;
      pose = { ...CANONICAL_POSE };
      if (st.t.kind === "none") hideCards(st.t.at, true);
      else {
        letters.forEach((_, i) => setLabel(i, st.t.kind));
        layoutCards(st.t.kind, st.t.at);
      }
    }
    if (instant) {
      void world.offsetWidth;
      world.classList.remove("is-instant");
    }
  }

  // --- Coreografia ---------------------------------------------------------------------------------------
  const keyPosition = (ch) => {
    const key = scene.keys.get(ch);
    const device = key.offsetParent;
    const at = geo().input;
    return {
      x: at.x + key.offsetLeft + key.offsetWidth / 2 - device.offsetWidth / 2,
      y: at.y + key.offsetTop + key.offsetHeight / 2 - device.offsetHeight / 2,
    };
  };

  async function choreography(i, run) {
    const w = async (ms) => {
      if (!(await run.wait(ms))) throw ABORT;
    };
    const fr = async (ms, fn) => {
      if (!(await run.frames(ms, fn))) throw ABORT;
    };
    const g = geo();
    const c = g.cam;
    const mobile = variant().id === "mobile";

    if (i === 0) {
      if (mobile) {
        setCaption("home");
        await w(900);
        scene.appIcon.classList.add("is-tap");
        setCaption("tapApp");
        await w(700);
        world.dataset.ph = "chat";
        setCaption("chatOpen");
        await w(900);
        world.dataset.kb = "1";
        setCaption("kbUp");
        await w(1000);
      } else {
        setCaption("ready");
        await w(700);
      }
      const shift = scene.keys.get(SHIFT);
      shift.classList.add("is-down");
      setCaption("shift");
      await w(600);
      for (let n = 0; n < letters.length; n += 1) {
        const l = letters[n];
        const key = scene.keys.get(l.char);
        key.style.setProperty("--c", colorVar(l));
        key.classList.add("is-down");
        setCaption("press", l);
        const from = keyPosition(l.char);
        setLabel(n, "none");
        put(n, { x: from.x, y: from.y, w: 16, h: 16, o: 0 }, true);
        put(n, { o: 1 });
        setTyped(n + 1);
        await w(350);
        key.classList.remove("is-down");
        put(n, { x: g.asmIn.x, y: g.asmIn.y, w: 10, h: 10, o: 1 });
        await w(700);
        put(n, { o: 0 });
        setAlpha(partAlpha.map((a, k) => (k === n ? 1 : a)));
        await w(350);
      }
      shift.classList.remove("is-down");
      setCaption("composed");
      await w(1200);
    } else if (i === 1) {
      setCaption("leave");
      setActive(null);
      world.classList.add("is-flying");
      setCam(c.wide);
      await w(500);
      moveTess(g.cpu);
      await w(1800);
      world.classList.remove("is-flying");
      setActive("cpu");
      setCam(c.cpu);
      setCaption("cpuZoom");
      await w(1300);
      setBusy(true);
      setCaption("cpuWork");
      await w(1600);
      setBusy(false);
    } else if (i === 2) {
      setCam(c.data);
      setCaption("split");
      const from = pose;
      rotating = false;
      await fr(600, (p) => {
        pose = settlePose(from, p);
        dirty = true;
      });
      pose = { ...CANONICAL_POSE };
      await fr(700, (p) => setExplode(p));
      letters.forEach((_, k) => setLabel(k, "let"));
      hideCards(g.cpu, true);
      letters.forEach((_, k) => put(k, { o: 1 }));
      setAlpha(ZERO);
      await w(700);
      layoutCards("dec", g.cpu);
      await w(1300);
      for (let k = 0; k < letters.length; k += 1) {
        setLabel(k, "dec");
        setCaption("ascii", letters[k]);
        await w(750);
      }
      await w(400);
    } else if (i === 3) {
      layoutCards("bin", g.cpu);
      setCaption("toBits");
      await w(1300);
      for (let k = 0; k < letters.length; k += 1) {
        setLabel(k, "bin");
        setCaption("bits", letters[k]);
        await w(800);
      }
      await w(400);
    } else {
      setBusy(true);
      setCaption("interpret");
      for (const mode of ["dec", "let"]) {
        for (let k = 0; k < letters.length; k += 1) {
          setLabel(k, mode);
          await w(300);
        }
        await w(500);
      }
      setBusy(false);
      letters.forEach((_, k) => put(k, { ...detached(g.cpu, k), w: 34, h: 34, o: 1 }));
      await w(1000);
      setExplode(1);
      setAlpha([1, 1, 1, 1]);
      letters.forEach((_, k) => put(k, { o: 0 }));
      setCaption("recompose");
      await w(700);
      await fr(700, (p) => setExplode(1 - p));
      setExplode(0);
      startRotation();
      await w(600);
      setActive("output");
      setCaption("travelOut");
      world.classList.add("is-flying");
      setCam(c.wide);
      await w(600);
      moveTess(g.asmOut);
      await w(1700);
      setCam(c.out);
      await w(1300);
      world.classList.remove("is-flying");
      setCaption("arrive");
      await w(700);
      setAlpha(ZERO);
      await w(600);
      if (mobile) setTyped(0);
      for (let n = 1; n <= letters.length; n += 1) {
        setOutput(n);
        await w(450);
      }
      setCaption("result");
      await w(800);
    }
  }

  // --- Stato dei controlli ---------------------------------------------------------------------------------
  const announce = (text) => {
    liveStatus.textContent = text;
  };
  const stepCount = () => variant().steps.length;
  const stepLabel = (i) => `${fillTemplate(L.stepCounter, { n: i + 1, total: stepCount() })}: ${variant().steps[i].title}`;

  function applyControls() {
    root.dataset.variant = variant().id;
    root.dataset.step = String(cur);
    root.dataset.animating = String(playing);
    root.dataset.done = String(done.size);
    root.dataset.speed = String(speed);
    counter.textContent = fillTemplate(L.stepCounter, { n: cur + 1, total: stepCount() });
    clearChildren(stepList);
    variant().steps.forEach((step, i) => {
      const status = i === cur ? "current" : done.has(i) ? "done" : i <= done.size ? "open" : "locked";
      const badge = createElement("span", { classNames: ui("step-icon"), attrs: { "aria-hidden": "true" } });
      if (done.has(i)) badge.appendChild(buildStateIcon("done"));
      else if (status === "locked") badge.appendChild(buildStateIcon("lock"));
      const text = createElement("span", {}, [createElement("b", { text: String(i + 1) }), document.createTextNode(` ${step.title}`)]);
      if (status === "locked") text.appendChild(createElement("span", { classNames: "sl-visually-hidden", text: `, ${L.stepLockedSr}. ${L.stepLocked}` }));
      if (done.has(i) && status !== "locked") text.appendChild(createElement("span", { classNames: "sl-visually-hidden", text: `, ${L.stepDone}` }));
      const button = createElement(
        "button",
        {
          classNames: [ui("step"), `${ui("step")}--${status}`, done.has(i) ? `${ui("step")}--done` : ""],
          attrs: { type: "button", "data-index": String(i), ...(status === "current" ? { "aria-current": "step" } : {}), ...(status === "locked" ? { "aria-disabled": "true", title: L.stepLocked } : {}) },
        },
        [badge, text]
      );
      stepList.appendChild(createElement("li", {}, [button]));
    });
    variantButtons.forEach((button, i) => button.update({ pressed: i === vIdx }));
    proceedButton.update({ disabled: playing || !done.has(cur) || cur === stepCount() - 1 });
    proceedButton.element.title = playing ? L.proceedBusy : "";
  }

  async function runStep(i) {
    const run = motion.begin();
    const states = sceneStates();
    applyState(i === 0 ? states.start : states.end[i - 1], true);
    stepHeading.textContent = stepLabel(i);
    stepText.textContent = variant().steps[i].text;
    announce(stepLabel(i));
    setCaption(null);
    applyControls();
    try {
      await choreography(i, run);
    } catch (error) {
      if (error === ABORT) return; // interrotta: il passaggio NON risulta completato
      throw error;
    }
    if (destroyed || !run.alive) return;
    playing = false;
    done.add(i);
    applyControls();
  }

  function goTo(i) {
    cur = i;
    playing = true;
    runStep(i);
  }

  function loadVariant(i) {
    motion.cancel();
    vIdx = i;
    done = new Set();
    typedCount = -1;
    lastCam = null;
    clearChildren(world);
    world.dataset.ph = "chat";
    world.dataset.kb = "1";
    infoBox.textContent = variant().info;
    root.classList.toggle(`${CLASS}--mobile`, variant().id === "mobile");
    scene = buildScene();
    pose = { ...CANONICAL_POSE };
    dirty = true;
    goTo(0);
  }

  function setSpeedVar() {
    root.style.setProperty("--k", String(motion.factor()));
  }

  // --- Eventi -------------------------------------------------------------------------------------------------
  const onStepClick = (event) => {
    const button = event.target.closest("button[data-index]");
    if (!button || button.getAttribute("aria-disabled") === "true") return;
    goTo(Number(button.dataset.index));
  };
  const variantHandlers = variantButtons.map((button, i) => {
    const handler = () => loadVariant(i);
    button.element.addEventListener("sl:click", handler);
    return { button, handler };
  });
  const onProceed = () => goTo(cur + 1);
  const onReplay = () => goTo(cur);
  const onRestart = () => loadVariant(vIdx);
  const onInfoToggle = () => {
    infoOpen = !infoOpen;
    infoBox.hidden = !infoOpen;
    infoButton.element.setAttribute("aria-expanded", String(infoOpen));
  };
  const onDocumentClick = (event) => {
    if (!toolbar.contains(event.target)) setSettingsOpen(false);
  };
  const onDocumentKeydown = (event) => {
    if (event.key !== "Escape") return;
    event.preventDefault();
    setSettingsOpen(false, true);
  };
  function setSettingsOpen(open, restoreFocus = false) {
    if (open === settingsOpen) return;
    settingsOpen = open;
    settingsPanel.hidden = !open;
    settingsButton.element.setAttribute("aria-expanded", String(open));
    if (open) {
      document.addEventListener("click", onDocumentClick);
      document.addEventListener("keydown", onDocumentKeydown);
    } else {
      document.removeEventListener("click", onDocumentClick);
      document.removeEventListener("keydown", onDocumentKeydown);
      if (restoreFocus) settingsButton.element.focus();
    }
  }
  const onSettingsToggle = () => {
    setSettingsOpen(!settingsOpen);
    if (settingsOpen) speedOptions.find((o) => o.input.checked)?.input.focus();
  };
  const speedHandlers = speedOptions.map((option) => {
    const onChange = () => {
      if (!option.input.checked) return;
      speed = option.value;
      setSpeedVar(); // cambia solo i tempi: sequenza e stato finale restano gli stessi
      applyControls();
    };
    option.input.addEventListener("change", onChange);
    return { input: option.input, onChange };
  });

  stepList.addEventListener("click", onStepClick);
  proceedButton.element.addEventListener("sl:click", onProceed);
  replayButton.element.addEventListener("sl:click", onReplay);
  restartButton.element.addEventListener("sl:click", onRestart);
  settingsButton.element.addEventListener("sl:click", onSettingsToggle);
  infoButton.element.addEventListener("sl:click", onInfoToggle);

  setSpeedVar();
  container.appendChild(root);
  rafId = requestAnimationFrame(tick);
  loadVariant(0);

  return function destroy() {
    destroyed = true;
    motion.cancel();
    cancelAnimationFrame(rafId);
    resizeObserver.disconnect();
    setSettingsOpen(false);
    stepList.removeEventListener("click", onStepClick);
    proceedButton.element.removeEventListener("sl:click", onProceed);
    replayButton.element.removeEventListener("sl:click", onReplay);
    restartButton.element.removeEventListener("sl:click", onRestart);
    settingsButton.element.removeEventListener("sl:click", onSettingsToggle);
    infoButton.element.removeEventListener("sl:click", onInfoToggle);
    variantHandlers.forEach(({ button, handler }) => button.element.removeEventListener("sl:click", handler));
    speedHandlers.forEach(({ input, onChange }) => input.removeEventListener("change", onChange));
    components.forEach((component) => component.destroy());
    root.remove();
  };
}
