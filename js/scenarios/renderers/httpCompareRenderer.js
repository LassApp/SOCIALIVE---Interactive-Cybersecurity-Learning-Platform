/**
 * httpCompareRenderer.js
 * -----------------------------------------------------------------------
 * Renderer per gli scenari di type "http-compare" (scenario "HTTP vs
 * HTTPS", area Reti). Mostra due percorsi con la stessa rete e lo stesso
 * acquisto — cambia solo la protezione: HTTP (contenuto in chiaro) e HTTPS
 * (cifratura TLS, metafora della cassaforte).
 *
 * STRUTTURA (tutti i testi vengono da http-vs-https.json):
 *   Passaggi 1 e 2: inserimento dei dati e viaggio fino al server. Senza
 *     intercettazione lo scenario si conclude qui (nel percorso HTTPS il
 *     passaggio 2 include l'apertura delle casseforti al server).
 *   Selettore nel passaggio 2 («Trasmissione normale» / «Hacker in
 *     ascolto»): scegliere l'hacker SBLOCCA i passaggi 3 e 4, dedicati solo
 *     a lui. REGOLA SPECIFICA DI QUESTO SCENARIO (non di StepFlow):
 *     selezionare il passaggio 1 o 2 li richiude e ne dimentica il
 *     completamento, così l'accesso passa sempre dal selettore.
 *
 * RIUSO (nulla di "Viaggio dei dati" è modificato):
 *   - StepFlow (componente condiviso): barra passaggi con sblocco,
 *     Prosegui/Rivedi/Ricomincia, ingranaggio della velocità;
 *   - tesseractView/tesseract: il simbolo dei dati, che si frammenta nei
 *     4 pacchetti (le 4 parti, stessi colori dei pacchetti);
 *   - packetRoute (tramite httpCompareModel): tempi di viaggio, corsie e
 *     ordine di arrivo; createMotion: run interrompibili con velocità;
 *   - css/scenarios/disk-compare.css per header, barra e comandi.
 *
 * SICUREZZA DEI DATI: in tutta la scena compaiono SOLO i valori mascherati
 * "4532 XXXX XXXX XXXX", "XX/XX", "XXX" (validati da
 * validateHttpCompare) e l'etichetta fissa «Valori mascherati a scopo
 * didattico». Nessuna richiesta di rete verso l'esterno, nessun dato salvato.
 *
 * Firma richiesta dall'engine: (container, scenario) => Promise<destroy|undefined>.
 */

import * as animClock from "../../utils/animationClock.js";
import { createElement, clearChildren } from "../../utils/dom.js";
import { svgNode } from "../../utils/svg.js";
import { buildFallbackMessage } from "../../utils/fallbackMessage.js";
import { createLocalJsonResource } from "../../repositories/localJsonRepository.js";
import { create as createButton } from "../../components/Button.js";
import { create as createBadge } from "../../components/Badge.js";
import { create as createStepFlow } from "../../components/StepFlow.js";
import { createMotion } from "../../utils/animationTimeline.js";
import { easeStandard, lerp } from "../../utils/packetRoute.js";
import { buildInfoIcon } from "../../utils/stateIcons.js";
import { CANONICAL_POSE, idlePose } from "../../utils/tesseract.js";
import { createTesseractView } from "../../utils/tesseractView.js";
import { create as createSafe } from "../../utils/safeView.js";
import {
  RELOCKING_STEPS,
  HACKER_STEPS,
  lockedStepsFor,
  buildPayload,
  splitPayload,
  buildNetworkModel,
  packetPosition,
  copiedCount,
  fill,
  validateHttpCompare,
} from "../../utils/httpCompareModel.js";
import { DEFAULTS, buildStepFrames } from "../../utils/httpCompareScript.js";

const CLASS = "sl-http-compare";
const UI = "sl-disk-compare";
const VIEW = { width: 1120, height: 630 };
const FAN = [
  { x: 310, y: 195 },
  { x: 475, y: 120 },
  { x: 645, y: 120 },
  { x: 810, y: 195 },
];
const DATA_SHAPE = { center: { x: 0, y: 0 }, radius: 46, hyperDistance: 2.4, focal: 620, cameraZ: 620, detach: 74 };
const PACKET_SCALE = 0.75;
const colorVar = (name) => `var(--sl-color-${name}-500)`;

let instanceCounter = 0;

export async function renderHttpCompare(container, scenario) {
  const configUrl = scenario.dataRefs?.config;
  if (!configUrl) {
    console.error(`[httpCompareRenderer] "dataRefs.config" assente per lo scenario "${scenario.id}".`);
    container.appendChild(buildFallbackMessage("Questo scenario non è disponibile al momento."));
    return undefined;
  }
  let config;
  try {
    config = await createLocalJsonResource({ url: configUrl }).get();
  } catch (error) {
    console.error(`[httpCompareRenderer] Impossibile caricare la configurazione di "${scenario.id}"`, error);
    container.appendChild(buildFallbackMessage("Questo scenario non è disponibile al momento."));
    return undefined;
  }
  const errors = validateHttpCompare(config);
  if (errors.length) {
    console.error(`[httpCompareRenderer] Configurazione non valida per "${scenario.id}":\n- ${errors.join("\n- ")}`);
    container.appendChild(buildFallbackMessage("Questo scenario non è disponibile al momento."));
    return undefined;
  }

  const L = config.labels;
  const model = buildNetworkModel(config.network);
  const chunks = splitPayload(buildPayload(config.card, config.payloadTemplate), model.packets.length);
  const packetColors = model.packets.map((p) => colorVar(p.color));
  const instanceId = `sl-http-compare-${(instanceCounter += 1)}`;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  const ui = (name) => `${UI}__${name}`;
  const cx = (name) => `${CLASS}__${name}`;
  const components = [];
  const make = (component) => {
    components.push(component);
    return component;
  };

  // --- Stato --------------------------------------------------------------------
  let pathIdx = null;
  let hacker = false;
  let cur = 0;
  let playing = false;
  let stateIdx = 0;
  let panelMode = "";
  let infoOpen = false;
  let destroyed = false;
  let P = { ...DEFAULTS };
  const path = () => config.paths[pathIdx];
  const poseStart = animClock.now();

  // --- Componente condiviso: barra passaggi, comandi, velocità -----------------------
  const flow = make(
    createStepFlow({
      steps: config.paths[0].steps.map((s) => ({ title: s.stepper })),
      labels: { ...L, ...config.actions },
      speeds: config.settings.speeds,
      defaultSpeed: config.settings.defaultSpeed,
      lockedSteps: lockedStepsFor(false),
    })
  );
  const motion = createMotion({ getSpeed: () => flow.getSpeed(), isReduced: () => reduced.matches });

  // --- Intestazione -------------------------------------------------------------------
  const areaBadge = make(createBadge({ label: config.areaLabel, tone: "neutral" }));
  const heading = createElement("h1", { classNames: ui("title"), text: scenario.title || "" });
  const titleBlock = createElement("div", { classNames: ui("title-block") }, [areaBadge.element, heading]);
  const infoButton = make(createButton({ variant: "icon", ariaLabel: L.info, icon: buildInfoIcon() }));
  infoButton.element.classList.add(ui("info-trigger"));
  infoButton.element.title = L.info;
  infoButton.element.setAttribute("aria-expanded", "false");
  infoButton.element.setAttribute("aria-controls", `${instanceId}-info`);
  flow.toolbarButtons.prepend(infoButton.element);
  const header = createElement("div", { classNames: ui("header") }, [titleBlock, flow.settings]);
  const infoBox = createElement("p", { classNames: ui("info"), attrs: { id: `${instanceId}-info` }, text: config.info });
  infoBox.hidden = true;

  // --- Schermata introduttiva ---------------------------------------------------------
  const pickButtons = config.paths.map((p, i) => {
    const button = createElement(
      "button",
      { classNames: cx("pick"), attrs: { type: "button", "data-path": p.id } },
      [createElement("b", { text: p.name }), createElement("span", { text: p.description })]
    );
    button.addEventListener("click", () => startPath(i));
    return button;
  });
  const maskBadge = make(createBadge({ label: L.maskNotice, tone: "neutral" }));
  const intro = createElement("section", { classNames: cx("intro") }, [
    createElement("div", { classNames: cx("intro-card") }, [
      createElement("h2", { classNames: ui("card-title"), text: config.intro.title }),
      createElement("p", { classNames: ui("text"), text: config.intro.text }),
      maskBadge.element,
    ]),
    createElement("div", { classNames: cx("picks"), attrs: { role: "group", "aria-label": L.pathGroup } }, pickButtons),
  ]);

  // --- Selettore di percorso (dentro lo scenario) -------------------------------------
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

  // --- Scena ---------------------------------------------------------------------------
  const mapSvg = svgNode("svg", { viewBox: `0 0 ${VIEW.width} ${VIEW.height}`, "aria-hidden": "true", class: cx("map") });
  const frontSvg = svgNode("svg", { viewBox: `0 0 ${VIEW.width} ${VIEW.height}`, "aria-hidden": "true", class: cx("front") });
  const camG = svgNode("g", {});
  mapSvg.appendChild(camG);
  const E = (parent, tag, attrs, cls, text) => {
    const node = parent.appendChild(svgNode(tag, { ...attrs, ...(cls ? { class: cls } : {}) }));
    if (text != null) node.textContent = text;
    return node;
  };
  const nodeById = model.nodes;
  config.network.links.forEach(([a, b]) =>
    E(camG, "line", { x1: nodeById[a].x, y1: nodeById[a].y, x2: nodeById[b].x, y2: nodeById[b].y }, cx("link"))
  );
  model.packets.forEach((p, k) => {
    const route = E(camG, "polyline", { points: p.points.map((q) => `${q.x},${q.y}`).join(" ") }, cx("route"));
    route.style.stroke = packetColors[k];
  });
  config.network.nodes.forEach((n) => {
    if (n.role === "start" || n.role === "end") return;
    E(camG, "circle", { cx: n.x, cy: n.y, r: n.role === "gateway" ? 26 : 17 }, cx("node"));
    if (n.role === "gateway") E(camG, "text", { x: n.x, y: n.y + 48, "text-anchor": "middle" }, cx("map-label"), L.gateway);
  });
  const start = nodeById.P;
  const end = nodeById.A;
  const computer = E(camG, "g", { transform: `translate(${start.x} ${start.y})` });
  E(computer, "rect", { x: -34, y: -26, width: 68, height: 44, rx: 5 }, cx("device-body"));
  E(computer, "rect", { x: -28, y: -20, width: 56, height: 32 }, cx("device-screen"));
  E(computer, "path", { d: "M-44 24H44L36 18H-36Z" }, cx("device-base"));
  E(computer, "text", { y: 56, "text-anchor": "middle" }, cx("map-label"), config.character.name);
  E(computer, "text", { y: 82, "text-anchor": "middle" }, cx("map-sub"), L.start);
  const serverG = E(camG, "g", { transform: `translate(${end.x} ${end.y})` });
  [-30, -4, 22].forEach((y) => {
    E(serverG, "rect", { x: -30, y, width: 60, height: 22, rx: 4 }, cx("device-body"));
    E(serverG, "circle", { cx: -20, cy: y + 11, r: 3 }, cx("device-led"));
  });
  E(serverG, "text", { x: -40, y: -48, "text-anchor": "middle" }, cx("map-label"), L.server);
  const trayLabel = E(camG, "text", { x: model.tray.x + 1.5 * model.tray.gap, y: model.tray.y + 66, "text-anchor": "middle" }, cx("map-label"), L.arrivalOrder);
  const hackerG = E(camG, "g", { transform: `translate(${nodeById.N.x} ${nodeById.N.y + 170})` });
  E(hackerG, "line", { x1: 0, y1: -150, x2: 0, y2: -44 }, cx("tap"));
  E(hackerG, "path", { d: "M-30 36C-30 6 -16 -20 0 -20S30 6 30 36Z" }, cx("hacker-body"));
  E(hackerG, "circle", { cy: -20, r: 17 }, cx("hacker-head"));
  E(hackerG, "rect", { x: -26, y: 30, width: 52, height: 20, rx: 3 }, cx("device-body"));
  E(hackerG, "text", { y: 84, "text-anchor": "middle" }, cx("map-label"), L.hacker);
  E(hackerG, "text", { y: 112, "text-anchor": "middle" }, cx("map-sub"), L.hackerNote);

  const makeDisc = (k) => {
    const g = svgNode("g", {});
    const ring = E(g, "circle", { r: 30 }, cx("disc"));
    ring.style.stroke = packetColors[k];
    E(g, "text", { y: 1, "text-anchor": "middle", "dominant-baseline": "central" }, cx("disc-number"), String(model.packets[k].seq));
    return g;
  };
  const makePacket = (parent, k) => {
    const g = E(parent, "g", {});
    const safe = make(createSafe({ accent: packetColors[k] }));
    g.appendChild(safe.element);
    safe.setLabel(String(model.packets[k].seq));
    safe.insertBeforeDoor(makeDisc(k));
    return { g, safe };
  };
  const mapPackets = model.packets.map((_, k) => makePacket(camG, k));

  const vaultBack = make(createSafe({ accent: "var(--sl-color-border-strong)" }));
  vaultBack.setDoorOpacity(0);
  frontSvg.appendChild(vaultBack.element);
  const dataG = E(frontSvg, "g", {});
  const dataView = createTesseractView({ parent: dataG, colors: packetColors, shape: DATA_SHAPE, className: cx("data") });
  const vaultFront = make(createSafe({ accent: "var(--sl-color-border-strong)" }));
  vaultFront.setBackOpacity(0);
  frontSvg.appendChild(vaultFront.element);
  const fanPackets = FAN.map((_, k) => makePacket(frontSvg, k));

  // Modulo di pagamento e handshake TLS (viste frontali, HTML)
  const url = createElement("span", {});
  const badge = createElement("span", { classNames: cx("badge") });
  const urlRow = createElement("div", { classNames: cx("url") }, [url, badge]);
  const field = (label, value) =>
    createElement("div", { classNames: cx("field") }, [createElement("span", { text: label }), createElement("code", { text: value })]);
  const submit = createElement("span", { classNames: cx("submit"), text: L.formSubmit });
  const form = createElement("div", { classNames: [cx("overlay"), cx("form")] }, [
    urlRow,
    field(L.formCardNumber, config.card.number),
    field(L.formExpiry, config.card.expiry),
    field(L.formCvv, config.card.cvv),
    submit,
  ]);
  const tls = createElement("div", { classNames: [cx("overlay"), cx("tls")] }, [
    createElement("b", { text: L.tlsTitle }),
    createElement("div", { classNames: cx("keys") }, [
      createElement("span", { text: L.tlsBrowser }),
      createElement("i", {}),
      createElement("span", { text: "🔑", attrs: { "aria-hidden": "true" } }),
      createElement("i", {}),
      createElement("span", { text: L.tlsServer }),
    ]),
    createElement("span", { text: L.tlsText }),
  ]);
  const overlays = createElement("div", { classNames: cx("overlays") }, [form, tls]);
  const view = createElement("div", { classNames: cx("view") }, [
    createElement("div", { classNames: cx("perspective") }, [mapSvg]),
    frontSvg,
    overlays,
  ]);
  const panel = createElement("div", { classNames: cx("panel") });
  const side = createElement("aside", { classNames: cx("side"), attrs: { "aria-label": L.sidePanelAria } }, [panel]);
  const scene = createElement("div", { classNames: cx("scene"), attrs: { role: "img", "aria-label": L.sceneAria } }, [view, side]);
  const caption = createElement("p", { classNames: cx("caption") });
  const sceneCard = createElement("div", { classNames: [ui("panel"), cx("card")] }, [scene, caption, createElement("p", {}, [make(createBadge({ label: L.maskNotice, tone: "neutral" })).element])]);

  // --- Pannello dell'hacker (colonna separata dalla mappa) -----------------------------
  let panelKey = "";
  let rebuildRows = null;
  const row = (k, text) => {
    const chip = createElement("span", { classNames: cx("chip"), text: String(model.packets[k].seq) });
    chip.style.borderColor = packetColors[k];
    return createElement("div", { classNames: cx("row") }, [chip, createElement("span", { text })]);
  };
  const metaBlock = (title, text) =>
    createElement("div", { classNames: cx("meta") }, [createElement("b", { text: `${title} ` }), document.createTextNode(text)]);
  function drawCapturePanel(n) {
    const key = `capture-${pathIdx}-${n}`;
    if (key === panelKey) return;
    panelKey = key;
    rebuildRows = null;
    const T = config.panel;
    const http = path().id === "http";
    const rows = model.captureOrder.map((k, i) => {
      if (i >= n) {
        const chip = createElement("span", { classNames: cx("chip"), text: "?" });
        chip.style.borderColor = "var(--sl-color-text-secondary)";
        return createElement("div", { classNames: cx("row") }, [chip, createElement("span", { classNames: cx("pending"), text: T.waiting })]);
      }
      return row(k, http ? chunks[k] : `🔒 ${config.cipherSamples[k]}…`);
    });
    const have = model.captureOrder.slice(0, n);
    const sorted = [...have].sort((a, b) => a - b);
    const total = model.packets.length;
    const observed = config.observed;
    let read;
    if (http) {
      const text = sorted.map((k) => chunks[k]).join(" … ");
      read = createElement("div", { classNames: cx("meta") }, [
        createElement("b", { text: `${T.readTitle} ` }),
        document.createTextNode(n === 0 ? "—" : n < total ? `${text} …` : sorted.map((k) => chunks[k]).join("")),
        createElement("br", {}),
        document.createTextNode(n < total ? T.readPartial : T.readComplete),
      ]);
    } else read = createElement("div", { classNames: cx("meta") }, [createElement("b", { text: T.notReadable })]);
    const metaText = fill(T.metaCommon, observed) + (http ? "" : fill(T.metaSite, observed));
    clearChildren(panel);
    panel.append(
      createElement("b", { text: T.title }),
      createElement("p", { text: fill(T.captured, { n, total }) }),
      ...rows,
      read,
      metaBlock(T.metaTitle, metaText)
    );
  }
  function drawRebuildPanel() {
    const T = config.panel;
    if (panelKey !== `rebuild-${pathIdx}`) {
      panelKey = `rebuild-${pathIdx}`;
      const rowH = 30;
      const slots = createElement("div", { classNames: cx("slots") });
      slots.style.height = `${rowH * model.packets.length}px`;
      const items = model.packets.map((_, k) => {
        const item = createElement("div", { classNames: cx("slot") }, [row(k, chunks[k])]);
        slots.appendChild(item);
        return item;
      });
      const joined = createElement("div", { classNames: cx("joined") }, chunks.map((text, k) => {
        const span = createElement("span", { text });
        span.style.borderBottom = `3px solid ${packetColors[k]}`;
        return span;
      }));
      const note = createElement("div", { classNames: cx("meta") });
      clearChildren(panel);
      panel.append(
        createElement("b", { text: T.rebuildTitle }),
        createElement("p", { text: fill(T.collected, { n: model.packets.length, total: model.packets.length }) }),
        slots,
        joined,
        note
      );
      rebuildRows = { items, joined, note, rowH };
    }
    const { items, joined, note, rowH } = rebuildRows;
    const order = easeStandard(P.orderT);
    items.forEach((item, k) => {
      const from = model.captureOrder.indexOf(k);
      item.style.top = `${lerp(from, k, order) * rowH}px`;
      item.style.opacity = String(1 - P.joinT);
    });
    joined.style.opacity = String(P.joinT);
    joined.hidden = P.joinT < 0.05;
    note.textContent =
      P.joinT > 0.6
        ? T.joined
        : P.orderT > 0.5
          ? T.reordering
          : fill(T.captureOrder, { order: model.captureOrder.map((k) => model.packets[k].seq).join(", ") });
  }

  // --- Spiegazione e comandi -------------------------------------------------------------
  const stepHeading = createElement("h2", { classNames: ui("card-title") });
  const stepText = createElement("p", { classNames: ui("text") });
  const modeButtons = config.modes.map((mode) => {
    const button = make(createButton({ variant: "secondary", label: mode.label, pressed: false }));
    button.element.classList.add(ui("scenario-button"), cx("mode"));
    button.element.dataset.mode = mode.id;
    button.element.addEventListener("sl:click", () => chooseMode(mode.id === "hacker"));
    return button;
  });
  const modeGroup = createElement("div", { classNames: cx("modes"), attrs: { role: "group", "aria-label": L.modeGroup } }, modeButtons.map((b) => b.element));
  modeGroup.hidden = true;
  const hint = createElement("p", { classNames: cx("hint"), attrs: { role: "status" } });
  const compareButton = make(createButton({ variant: "secondary", label: L.compare }));
  compareButton.element.hidden = true;
  compareButton.element.classList.add(cx("compare-button"));
  const explainCard = createElement("div", { classNames: [ui("panel"), cx("card")] }, [
    stepHeading,
    stepText,
    modeGroup,
    hint,
    flow.actions,
    compareButton.element,
  ]);
  const stage = createElement("div", { classNames: cx("stage") }, [sceneCard, explainCard]);
  const liveStatus = createElement("p", { classNames: "sl-visually-hidden", attrs: { role: "status", "aria-live": "polite" } });

  const pathSection = createElement("div", { classNames: cx("path") }, [selector, flow.element, stage]);
  pathSection.hidden = true;

  // --- Confronto finale ----------------------------------------------------------------
  const compareBack = make(createButton({ variant: "secondary", label: L.compareBack }));
  compareBack.element.classList.add(cx("compare-back"));
  const table = createElement("table", { classNames: cx("table") }, [
    createElement("thead", {}, [
      createElement("tr", {}, [
        createElement("th", { text: "" }),
        createElement("th", { text: L.compareColumnHttp }),
        createElement("th", { text: L.compareColumnHttps }),
      ]),
    ]),
    createElement(
      "tbody",
      {},
      config.comparison.rows.map((r) =>
        createElement("tr", {}, [
          createElement("th", { text: r.label, attrs: { scope: "row" } }),
          createElement("td", { text: r.http }),
          createElement("td", { text: r.https }),
        ])
      )
    ),
  ]);
  const compareSection = createElement("section", { classNames: [ui("panel"), cx("card"), cx("compare")], attrs: { "aria-label": L.compareAria } }, [
    createElement("h2", { classNames: ui("card-title"), text: L.compareTitle }),
    table,
    createElement("p", { classNames: ui("text"), text: config.comparison.note }),
    compareBack.element,
  ]);
  compareSection.hidden = true;

  const root = createElement("div", { classNames: [CLASS, UI] }, [header, infoBox, intro, pathSection, compareSection, liveStatus]);
  container.appendChild(root);

  // --- Scena: tween e disegno -------------------------------------------------------------
  const pick = (value) => (value && typeof value === "object" ? (hacker ? value.hacker : value.normal) : value);
  const announce = (text) => {
    liveStatus.textContent = text;
  };
  const ZERO_ALPHA = [1, 1, 1, 1];

  function paint() {
    const reducedMotion = reduced.matches;
    mapSvg.style.opacity = String(P.mapO);
    mapSvg.style.transform = `rotateX(${P.tilt}deg)`;
    camG.setAttribute("transform", `translate(${VIEW.width / 2} ${VIEW.height / 2}) scale(${P.camS}) translate(${-P.camX} ${-P.camY})`);
    const tMs = P.tr * model.totalMs;
    mapPackets.forEach((q, k) => {
      const { x, y } = packetPosition(model, k, tMs);
      q.g.setAttribute("transform", `translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${PACKET_SCALE})`);
      q.g.style.opacity = String(P.packetsO);
      q.safe.setBackOpacity(P.packetSafe);
      q.safe.setDoorOpacity(P.packetSafe);
      q.safe.setDoor(P.packetOpen);
      q.safe.setGlow(P.glow);
    });
    trayLabel.style.opacity = String(Math.min(1, Math.max(0, (tMs - model.lastEndMs) / 400)) * P.packetsO);
    hackerG.style.opacity = String(P.hackerO);

    dataView.render(reducedMotion ? CANONICAL_POSE : idlePose(animClock.now() - poseStart), P.dataSplit, ZERO_ALPHA);
    dataG.setAttribute("transform", `translate(${P.dataX} ${P.dataY}) scale(${P.dataS})`);
    dataG.style.opacity = String(P.dataO);
    const vaultTransform = `translate(560 340) scale(1.9)`;
    [vaultBack, vaultFront].forEach((v) => v.element.setAttribute("transform", vaultTransform));
    vaultBack.element.style.opacity = String(Math.max(P.vaultO, P.vaultGhost));
    vaultBack.setGlow(P.glow);
    vaultFront.element.style.opacity = String(P.vaultO);
    vaultFront.setDoor(P.vaultOpen);
    fanPackets.forEach((q, k) => {
      q.g.setAttribute("transform", `translate(${FAN[k].x} ${FAN[k].y})`);
      q.g.style.opacity = String(P.fanO);
      q.safe.setBackOpacity(P.fanSafe);
      q.safe.setDoorOpacity(P.fanSafe);
      q.safe.setDoor(P.fanOpen);
    });

    const show = (el, opacity) => {
      el.style.opacity = String(opacity);
      el.hidden = opacity < 0.02;
    };
    form.style.transform = `translate(${-P.formS * 60}%, ${-P.formS * 30}%) scale(${1 - P.formS * 0.45})`;
    show(form, P.formO * (1 - P.formS * 0.55));
    submit.classList.toggle(cx("submit--pressed"), P.pressed > 0.5);
    show(tls, P.tlsO);
    scene.style.setProperty("--panel-width", String(P.panelO));
    side.hidden = P.panelO < 0.02;
    if (!side.hidden) {
      if (panelMode === "rebuild") drawRebuildPanel();
      else drawCapturePanel(copiedCount(model, tMs));
    }
  }
  function loop() {
    if (destroyed) return;
    paint();
    frameId = animClock.frame(loop);
  }
  let frameId = 0;

  async function tween(run, target, ms) {
    const from = { ...P };
    return run.frames(ms, (p) => {
      const eased = easeStandard(p);
      Object.keys(target).forEach((key) => {
        P[key] = key === "tr" ? lerp(from.tr, target.tr, p) : lerp(from[key], target[key], eased);
      });
    });
  }

  function applyText(i) {
    const step = path().steps[i];
    stepHeading.textContent = fill(L.stepCounter, { n: i + 1, total: 4 }) + `: ${step.title}`;
    stepText.textContent = pick(step.text);
    url.textContent = path().form.url;
    badge.textContent = path().form.badge;
    badge.dataset.tone = path().id === "http" ? "bad" : "good";
  }
  function setCaption(i, j) {
    const text = pick(path().steps[i].captions[j]);
    caption.textContent = text;
    scene.setAttribute("aria-label", text);
    stateIdx = j;
    root.dataset.state = String(j);
  }
  function refreshUi() {
    const done = flow.getState().done;
    root.dataset.path = pathIdx == null ? "" : path().id;
    root.dataset.step = String(cur);
    root.dataset.hacker = String(hacker);
    root.dataset.animating = String(playing);
    switchButtons.forEach((b, i) => b.update({ pressed: i === pathIdx }));
    modeGroup.hidden = cur !== 1;
    modeButtons.forEach((b, i) => b.update({ pressed: (config.modes[i].id === "hacker") === hacker }));
    hint.textContent = cur === 1 && done.includes(1) && !hacker && !playing ? L.hint : "";
    compareButton.element.hidden = !(done.includes(1) && !playing);
  }
  function relock() {
    hacker = false;
    flow.clearDone(HACKER_STEPS);
    flow.update({ lockedSteps: lockedStepsFor(false) });
  }

  async function runStep(i) {
    const run = motion.begin();
    cur = i;
    playing = true;
    flow.begin(i);
    const frames = buildStepFrames({ pathId: path().id, step: i, hacker, model });
    panelMode = frames[0].panelMode || "";
    panelKey = "";
    P = { ...frames[0].k };
    applyText(i);
    setCaption(i, 0);
    announce(fill(config.announcements.stepStart, { n: i + 1, total: 4, title: path().steps[i].title }));
    refreshUi();
    if (!(await run.wait(900))) return;
    for (let j = 1; j < 3; j += 1) {
      const f = frames[j];
      setCaption(i, j);
      if (f.panelMode) {
        panelMode = f.panelMode;
        panelKey = "";
      }
      if (f.pre) P = { ...P, ...f.pre, mapO: P.mapO, packetsO: 0 };
      let ok;
      if (f.seq) {
        ok = (await tween(run, f.k, 1300)) && (await tween(run, f.seq[0], 1000));
      } else {
        ok = await tween(run, f.k, f.travel === true ? 4200 : f.travel === "mid" ? 1800 : 1500);
      }
      if (!ok) return;
      if (f.after) {
        if (!(await run.wait(500))) return;
        for (const keyframe of f.after) {
          if (!(await tween(run, keyframe, 1400)) || !(await run.wait(400))) return;
        }
      }
      if (!(await run.wait(700))) return;
    }
    playing = false;
    flow.complete(i);
    announce(`${fill(config.announcements.stepStart, { n: i + 1, total: 4, title: path().steps[i].title })} ${config.announcements.stepDone}`);
    refreshUi();
  }

  function selectStep(i) {
    if (RELOCKING_STEPS.includes(i)) relock();
    runStep(i);
  }
  function chooseMode(wantHacker) {
    hacker = wantHacker;
    if (!hacker) flow.clearDone(HACKER_STEPS);
    flow.update({ lockedSteps: lockedStepsFor(hacker) });
    announce(wantHacker ? config.announcements.modeHacker : config.announcements.modeNormal);
    runStep(1);
  }
  function startPath(i) {
    motion.cancel();
    pathIdx = i;
    flow.reset();
    flow.update({ steps: path().steps.map((s) => ({ title: s.stepper })), lockedSteps: lockedStepsFor(false) });
    hacker = false;
    intro.hidden = true;
    compareSection.hidden = true;
    pathSection.hidden = false;
    runStep(0);
  }
  function backToIntro() {
    motion.cancel();
    flow.reset();
    playing = false;
    hacker = false;
    pathIdx = null;
    P = { ...DEFAULTS };
    pathSection.hidden = true;
    compareSection.hidden = true;
    intro.hidden = false;
    refreshUi();
  }
  function showCompare(open) {
    if (open) motion.cancel();
    compareSection.hidden = !open;
    pathSection.hidden = open;
    if (open) {
      playing = false;
      flow.interrupt();
      refreshUi();
    }
  }

  // --- Eventi ------------------------------------------------------------------------------
  const onSelect = (e) => selectStep(e.detail.index);
  const onProceed = (e) => selectStep(e.detail.index);
  const onReplay = (e) => selectStep(e.detail.index);
  const onRestart = () => {
    flow.reset();
    relock();
    runStep(0);
  };
  flow.element.addEventListener("sl:step-select", onSelect);
  flow.element.addEventListener("sl:step-proceed", onProceed);
  flow.element.addEventListener("sl:step-replay", onReplay);
  flow.element.addEventListener("sl:step-restart", onRestart);
  const onBack = () => backToIntro();
  const onCompare = () => showCompare(true);
  const onCompareBack = () => showCompare(false);
  const onInfo = () => {
    infoOpen = !infoOpen;
    infoBox.hidden = !infoOpen;
    infoButton.element.setAttribute("aria-expanded", String(infoOpen));
  };
  backButton.element.addEventListener("sl:click", onBack);
  compareButton.element.addEventListener("sl:click", onCompare);
  compareBack.element.addEventListener("sl:click", onCompareBack);
  infoButton.element.addEventListener("sl:click", onInfo);

  paint();
  frameId = animClock.frame(loop);

  return function destroy() {
    destroyed = true;
    motion.cancel();
    animClock.cancelFrame(frameId);
    flow.element.removeEventListener("sl:step-select", onSelect);
    flow.element.removeEventListener("sl:step-proceed", onProceed);
    flow.element.removeEventListener("sl:step-replay", onReplay);
    flow.element.removeEventListener("sl:step-restart", onRestart);
    backButton.element.removeEventListener("sl:click", onBack);
    compareButton.element.removeEventListener("sl:click", onCompare);
    compareBack.element.removeEventListener("sl:click", onCompareBack);
    infoButton.element.removeEventListener("sl:click", onInfo);
    components.forEach((component) => component.destroy());
    root.remove();
  };
}
