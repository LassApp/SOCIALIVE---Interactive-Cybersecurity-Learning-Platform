/**
 * binaryRenderer.js
 * -----------------------------------------------------------------------
 * Renderer del type "binary-code" (scenario "Codice binario: il gioco dei
 * cinque fogli", area Computer Essentials). Un mini-gioco interattivo, non
 * una simulazione guidata: il docente è l'operatore, la schermata è proiettata
 * sulla LIM, gli studenti osservano e ragionano.
 *
 * PRINCIPIO DIDATTICO: la differenza tra imparare una procedura (sapere cosa
 * fare) e comprendere un concetto (sapere perché funziona). Non si insegna a
 * convertire: si fa sperimentare una procedura, si fa emergere un limite e si
 * accompagna a scoprire il principio.
 *
 * QUATTRO SEZIONI, sempre tutte accessibili (nessuna ne sblocca un'altra):
 *   1. Il gioco dei cinque fogli       — binaryGame.js   (n = 5)
 *   2. Come funziona il codice binario — binaryLesson.js (StepFlow a 6 passaggi)
 *   3. La sfida continua               — binaryGame.js   (n = 6, stesso motore)
 *   4. Conversione binaria             — binaryConversion.js
 * Ogni sezione conserva da sola il proprio stato in memoria quando si cambia
 * sezione ("Ricomincia" agisce su UNA sola sezione). Il nome del terzo
 * selettore è volutamente ambiguo: non deve anticipare il sesto foglio.
 *
 * ARCHITETTURA: questo file orchestra e basta. Dati e testi in
 * data/scenarios/codice-binario/binary.json; logica pura in binaryModel.js
 * (verificata da tests/binary.spec.js); UI nei moduli binary*.js. Nessun
 * componente condiviso è stato modificato: il pulsante a tre lineette è un
 * componente nuovo (MenuToggle.js).
 *
 * VELOCITÀ: l'ingranaggio (0.5x / 1x / 2x) è quello di StepFlow, nell'intestazione;
 * scala le animazioni delle sezioni 2 e 3 (e le attese) tramite --k e createMotion.
 *
 * ETICA: nessuna richiesta di rete oltre al caricamento di binary.json; nessun
 * dato viene mai inviato o salvato fuori dalla pagina.
 *
 * Firma richiesta dall'engine: (container, scenario) => Promise<destroy|undefined>.
 */

import { createElement } from "../../utils/dom.js";
import { buildFallbackMessage } from "../../utils/fallbackMessage.js";
import { createLocalJsonResource } from "../../repositories/localJsonRepository.js";
import { create as createBadge } from "../../components/Badge.js";
import { create as createButton } from "../../components/Button.js";
import { create as createStepFlow } from "../../components/StepFlow.js";
import { createMotion } from "../../utils/animationTimeline.js";
import { createGame, createSheetsIntro } from "../../utils/binaryGame.js";
import { createLesson } from "../../utils/binaryLesson.js";
import { createConversion } from "../../utils/binaryConversion.js";
import { validateConfig } from "../../utils/binaryModel.js";

const CLASS = "sl-binary-code";
const UI = "sl-disk-compare"; // intestazione, selettore e pannelli del Design System degli scenari

export async function renderBinaryCode(container, scenario) {
  const refs = scenario.dataRefs || {};
  let data;
  try {
    if (!refs.config) throw new Error('"dataRefs.config" assente');
    data = await createLocalJsonResource({ url: refs.config }).get();
    const errors = validateConfig(data);
    if (errors.length) throw new Error(`dati non validi: ${errors.join("; ")}`);
  } catch (error) {
    console.error(`[binaryRenderer] Impossibile caricare lo scenario "${scenario.id}"`, error);
    container.appendChild(buildFallbackMessage("Questo scenario non è disponibile al momento."));
    return undefined;
  }

  const L = data.labels;
  let flow = null; // StepFlow della Sezione 2: fornisce l'ingranaggio per tutte le sezioni
  const newMotion = () => createMotion({
    getSpeed: () => (flow ? flow.getSpeed() : 1),
    isReduced: () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  });
  const motions = { game1: newMotion(), lesson: newMotion(), game3: newMotion() };

  flow = createStepFlow({ steps: data.lesson.steps.map((s) => ({ title: s.short })), labels: L, speeds: data.speeds, defaultSpeed: 1 });

  const live = createElement("p", { classNames: "sl-visually-hidden", attrs: { role: "status", "aria-live": "polite" } });
  const announce = (text) => { live.textContent = ""; setTimeout(() => { live.textContent = text; }, 30); };

  /* ---- Sezioni --------------------------------------------------------- */
  const game1 = createGame({
    n: 5, motion: motions.game1, labels: data.game, announce, inputMax: Number.MAX_SAFE_INTEGER,
    text: { ...data.s1, restartLabel: L.restartSection },
  });
  const lesson = createLesson({ data, flow, motion: motions.lesson, announce, applyFactor: () => root.style.setProperty("--k", motions.lesson.factor()) });
  const game3 = createGame({
    n: 6, motion: motions.game3, labels: data.game, announce, inputMax: 63,
    text: { ...data.s3, restartLabel: L.restartSection },
    buildIntro: () => createSheetsIntro({ texts: data.s3 }),
  });
  const conversion = createConversion({ data, announce });

  /* ---- Appendici della Sezione 3 (facoltative) ----------------------------- */
  const closing = createElement("div", { classNames: `${CLASS}__closing`, text: data.s3.closing });
  closing.hidden = true;
  const whyBody = createElement("div", { classNames: `${CLASS}__stack` });
  const whyPanel = createElement("section", { classNames: [`${CLASS}__panel`, "sl-card", `${CLASS}__stack`] }, [
    createElement("h2", { classNames: `${UI}__card-title`, text: data.s3.why }), whyBody,
  ]);
  whyPanel.hidden = true;
  const section3Extras = buildPowersPanel(data.s3, whyBody, createElement);
  const whyButton = createButton({ variant: "secondary", label: data.s3.why, pressed: false });
  whyButton.element.addEventListener("sl:click", () => {
    whyPanel.hidden = !whyPanel.hidden;
    whyButton.update({ pressed: !whyPanel.hidden });
    if (!whyPanel.hidden) section3Extras.start();
  });
  const closingButton = createButton({ variant: "secondary", label: data.s3.closingBtn, pressed: false });
  closingButton.element.addEventListener("sl:click", () => {
    closing.hidden = !closing.hidden;
    closingButton.update({ pressed: !closing.hidden });
  });
  const section3Root = createElement("div", { classNames: `${CLASS}__stack` }, [
    game3.root, createElement("div", { classNames: `${CLASS}__row` }, [whyButton.element, closingButton.element]), whyPanel, closing,
  ]);

  const sections = [
    { root: game1.root, activate: () => game1.activate(), deactivate: () => game1.deactivate(), reset: () => game1.reset() },
    { root: lesson.root, activate: () => lesson.activate(), deactivate: () => lesson.deactivate(), reset: () => lesson.reset() },
    {
      root: section3Root,
      activate: () => game3.activate(),
      deactivate: () => game3.deactivate(),
      reset: () => { game3.reset(); section3Extras.reset(); whyPanel.hidden = true; closing.hidden = true; whyButton.update({ pressed: false }); closingButton.update({ pressed: false }); },
    },
    { root: conversion.root, activate: () => conversion.activate(), deactivate: () => conversion.deactivate(), reset: () => conversion.reset() },
  ];

  /* ---- Intestazione, selettore, navigazione libera --------------------------- */
  const badge = createBadge({ label: data.area, tone: "neutral" });
  const header = createElement("header", { classNames: `${UI}__header` }, [
    createElement("div", { classNames: `${UI}__title-block` }, [badge.element, createElement("h1", { classNames: `${UI}__title`, text: data.title })]),
    flow.settings,
  ]);
  const selectorButtons = data.sections.map((name, i) => {
    const button = createButton({ variant: "secondary", label: name, pressed: i === 0 });
    button.element.classList.add(`${UI}__scenario-button`);
    button.element.addEventListener("sl:click", () => show(i));
    return button;
  });
  const selector = createElement("div", { classNames: `${UI}__selector`, attrs: { role: "group", "aria-label": L.sectionGroup } }, selectorButtons.map((b) => b.element));
  const holders = sections.map((s) => createElement("div", { classNames: `${CLASS}__section` }, [s.root]));
  const root = createElement("div", { classNames: [CLASS, UI] }, [header, selector, ...holders, live]);
  container.appendChild(root);

  let activeIndex = -1;
  function show(index) {
    if (index === activeIndex) return;
    if (activeIndex >= 0) sections[activeIndex].deactivate();
    activeIndex = index;
    holders.forEach((holder, i) => { holder.hidden = i !== index; });
    selectorButtons.forEach((button, i) => button.update({ pressed: i === index }));
    root.style.setProperty("--k", motions.lesson.factor());
    sections[index].activate();
  }
  flow.element.addEventListener("sl:speed-change", () => root.style.setProperty("--k", motions.lesson.factor()));
  show(0);

  return function destroy() {
    Object.values(motions).forEach((m) => m.cancel());
    game1.destroy();
    lesson.destroy();
    game3.destroy();
    conversion.destroy();
    selectorButtons.forEach((b) => b.destroy());
    [whyButton, closingButton, badge, flow].forEach((c) => c.destroy());
    root.remove();
  };
}

/**
 * Approfondimento facoltativo "Perché le potenze di 2?": progressione 1→6 interruttori,
 * una riga alla volta. Distingue combinazioni (2ⁿ), numeri rappresentabili (zero incluso)
 * e massimo (2ⁿ − 1): 32 combinazioni non significano che il massimo sia 32.
 */
function buildPowersPanel(texts, host, h) {
  const SUP = ["⁰", "¹", "²", "³", "⁴", "⁵", "⁶"];
  const rows = [1, 2, 3, 4, 5, 6].map((k) => ({ k, count: 2 ** k, max: 2 ** k - 1 }));
  const body = h("tbody", {}, rows.map((r) => {
    const tr = h("tr", {}, [
      h("td", { text: String(r.k) }), h("td", { text: `2${SUP[r.k]} = ${r.count}` }),
      h("td", { text: texts.whyRow.replace("{max}", r.max).replace("{count}", r.count) }), h("td", { text: String(r.max) }),
    ]);
    tr.hidden = true;
    return tr;
  }));
  const head = h("thead", {}, [h("tr", {}, texts.whyHead.map((t) => h("th", { text: t, attrs: { scope: "col" } })))]);
  const note = h("p", { classNames: ["sl-binary-code__callout", "sl-binary-code__callout--info"], text: texts.whyNote });
  note.hidden = true;
  let shown = 0;
  const next = createButton({ variant: "secondary", label: texts.whyNext });
  const all = createButton({ variant: "ghost", label: texts.whyAll });
  function showRows(count) {
    shown = Math.min(count, 6);
    [...body.children].forEach((tr, i) => { tr.hidden = i >= shown; tr.classList.toggle("is-new", i === shown - 1); });
    note.hidden = shown < 5;
    next.update({ disabled: shown >= 6 });
  }
  next.element.addEventListener("sl:click", () => showRows(shown + 1));
  all.element.addEventListener("sl:click", () => showRows(6));
  host.append(
    h("p", { classNames: "sl-binary-code__text", text: texts.whyIntro }),
    h("table", { classNames: "sl-binary-code__t" }, [head, body]),
    note,
    h("div", { classNames: "sl-binary-code__row" }, [next.element, all.element])
  );
  return { start() { if (!shown) showRows(1); }, reset() { shown = 0; showRows(0); } };
}
