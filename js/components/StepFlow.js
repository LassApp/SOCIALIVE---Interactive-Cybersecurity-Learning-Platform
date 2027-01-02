/**
 * StepFlow.js
 * -----------------------------------------------------------------------
 * Logica condivisa degli scenari "a passaggi": barra dei passaggi con
 * sblocco progressivo, comandi Prosegui / Rivedi / Ricomincia e ingranaggio
 * della velocità (0.5x / 1x / 2x). Estratta da diskCompareRenderer.js e
 * ioDevicesRenderer.js, che oggi la ripetono quasi identica (~100 righe
 * ciascuno): questo è il terzo consumatore reale, il momento giusto per
 * estrarla (regola di progetto: si estrae al secondo/terzo uso reale).
 *
 * NESSUNA MIGRAZIONE degli scenari esistenti: HDD vs SSD e Dispositivi di
 * input e output continuano a usare il proprio codice, invariato e
 * funzionante. Il componente produce lo STESSO markup e le STESSE classi
 * `sl-disk-compare__*` (prefisso configurabile con `classPrefix`), così il
 * CSS esistente vale senza duplicare una riga. Migrarli in futuro sarà
 * una sostituzione meccanica, da fare uno scenario per volta con la
 * relativa suite di test.
 *
 * REGOLE DI BASE (identiche a quelle già in uso):
 *   - all'avvio è raggiungibile solo il passaggio 1;
 *   - un passaggio si sblocca quando il precedente è COMPLETATO
 *     naturalmente (complete()); interromperlo (interrupt(), un altro
 *     passaggio, Rivedi, Ricomincia) non lo completa mai;
 *   - i passaggi già completati restano selezionabili;
 *   - Rivedi riproduce il passaggio corrente senza cancellare lo storico;
 *   - Prosegui è disabilitato durante l'animazione, se il passaggio
 *     corrente non è completato, se è l'ultimo o se il successivo è
 *     bloccato;
 *   - Ricomincia azzera lo storico (il consumatore chiama reset()).
 *
 * BLOCCHI IMPOSTI DAL CONSUMATORE (`lockedSteps`): un elenco di indici che
 * restano bloccati qualunque sia lo storico. Le regole specifiche di un
 * singolo scenario (es. "i passaggi 3 e 4 si sbloccano solo scegliendo una
 * modalità") vivono nel renderer di quello scenario e arrivano qui come
 * semplice dato: il componente non le conosce. clearDone(indici) permette
 * al consumatore di dimenticare il completamento di passaggi richiusi.
 *
 * Il componente NON esegue animazioni: il consumatore avvia la propria
 * run, chiama begin(i) all'inizio e complete(i) alla fine naturale. La
 * velocità è un moltiplicatore globale letto con getSpeed() (da passare a
 * createMotion in utils/animationTimeline.js).
 *
 * Interfaccia (estesa rispetto al solito create/update/destroy, perché le
 * tre parti vanno posizionate in punti diversi della pagina):
 *   create(props) → {
 *     element,   <nav> con contatore e barra dei passaggi
 *     actions,   <div> con Prosegui / Rivedi / Ricomincia
 *     settings,  <div> con l'ingranaggio e il pannello velocità
 *     toolbarButtons, <div> dei pulsanti della barra (per aggiungerne altri)
 *     update(props), begin(i), complete(i), interrupt(), reset(),
 *     clearDone(indices), getState(), getSpeed(), destroy()
 *   }
 *
 * Props:
 *   - steps         {Array<{ title: string }>}   richiesto
 *   - labels        {object} testi (tutti da JSON): stepperAria,
 *     stepCounter ("Passaggio {n} di {total}"), stepLocked, stepLockedSr,
 *     stepDone, settings, speedGroup, proceedBusy, next, replay, restart
 *   - speeds        {Array<{ value: number, label: string }>}
 *   - defaultSpeed  {number} default: 1
 *   - lockedSteps   {number[]} default: []
 *   - classPrefix   {string} default: "sl-disk-compare"
 *
 * Eventi emessi su `element` (bubbling):
 *   - sl:step-select   detail: { index }   click su un passaggio sbloccato
 *   - sl:step-proceed  detail: { index }   Prosegui (index = corrente + 1)
 *   - sl:step-replay   detail: { index }   Rivedi (index = corrente)
 *   - sl:step-restart  detail: {}          Ricomincia
 *   - sl:speed-change  detail: { speed }   cambio velocità
 */

import { createElement, clearChildren } from "../utils/dom.js";
import { create as createButton } from "./Button.js";
import { buildSettingsIcon } from "../utils/settingsIcon.js";
import * as animClock from "../utils/animationClock.js";
import { bindPlaybackShortcuts } from "../utils/playbackShortcuts.js";
import { buildStateIcon } from "../utils/stateIcons.js";

const DEFAULT_PREFIX = "sl-disk-compare";
let instanceCounter = 0;

function fill(template, values) {
  return String(template || "").replace(/\{(\w+)\}/g, (_, key) => (key in values ? values[key] : ""));
}

export function create(props = {}) {
  const instanceId = `sl-step-flow-${(instanceCounter += 1)}`;
  const ui = (name) => `${props.classPrefix || DEFAULT_PREFIX}__${name}`;
  const components = [];
  const make = (component) => {
    components.push(component);
    return component;
  };

  // --- Stato ------------------------------------------------------------------
  let cur = 0;
  let done = new Set();
  let playing = false;
  let speed = props.defaultSpeed ?? 1;
  let settingsOpen = false;
  let destroyed = false;

  const steps = () => props.steps || [];
  const L = () => props.labels || {};
  const locked = (i) => (props.lockedSteps || []).includes(i);

  // --- Barra dei passaggi -------------------------------------------------------
  const counter = createElement("p", { classNames: ui("counter") });
  const stepList = createElement("ol", { classNames: ui("steps") });
  const element = createElement("nav", { classNames: ui("stepper") }, [counter, stepList]);

  // --- Comandi ----------------------------------------------------------------
  const proceedButton = make(createButton({ variant: "primary", label: L().next }));
  const replayButton = make(createButton({ variant: "secondary", label: L().replay }));
  const restartButton = make(createButton({ variant: "secondary", label: L().restart }));
  const pauseButton = make(createButton({ variant: "secondary", label: L().pause || "Pausa", disabled: true }));
  const actions = createElement("div", { classNames: ui("actions") }, [
    pauseButton.element,
    proceedButton.element,
    replayButton.element,
    restartButton.element,
  ]);

  // --- Ingranaggio e velocità -----------------------------------------------------
  const settingsButton = make(createButton({ variant: "icon", ariaLabel: L().settings, icon: buildSettingsIcon() }));
  settingsButton.element.classList.add(ui("settings-trigger"));
  settingsButton.element.title = L().settings || "";
  settingsButton.element.setAttribute("aria-haspopup", "true");
  settingsButton.element.setAttribute("aria-expanded", "false");
  settingsButton.element.setAttribute("aria-controls", `${instanceId}-settings`);

  const speedOptions = (props.speeds || []).map((option) => {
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
    createElement("legend", { classNames: ui("speed-legend"), text: L().speedGroup || "" }),
    createElement("div", { classNames: ui("speed-options") }, speedOptions.map((o) => o.chip)),
  ]);
  const settingsPanel = createElement("div", { classNames: ui("settings-panel"), attrs: { id: `${instanceId}-settings` } }, [
    speedGroup,
  ]);
  settingsPanel.hidden = true;
  const settings = createElement("div", { classNames: ui("toolbar") }, [
    createElement("div", { classNames: ui("toolbar-buttons") }, [settingsButton.element]),
    settingsPanel,
  ]);

  // --- Rendering -------------------------------------------------------------------
  function statusOf(i) {
    if (locked(i)) return "locked";
    if (i === cur) return "current";
    if (done.has(i)) return "done";
    return i === 0 || done.has(i - 1) ? "open" : "locked";
  }

  function render() {
    const total = steps().length;
    const labels = L();
    counter.textContent = fill(labels.stepCounter, { n: cur + 1, total });
    clearChildren(stepList);
    steps().forEach((step, i) => {
      const status = statusOf(i);
      const isDone = done.has(i) && status !== "locked";
      const badge = createElement("span", { classNames: ui("step-icon"), attrs: { "aria-hidden": "true" } });
      if (isDone) badge.appendChild(buildStateIcon("done"));
      else if (status === "locked") badge.appendChild(buildStateIcon("lock"));
      const text = createElement("span", {}, [createElement("b", { text: String(i + 1) }), document.createTextNode(` ${step.title}`)]);
      if (status === "locked") {
        text.appendChild(createElement("span", { classNames: "sl-visually-hidden", text: `, ${labels.stepLockedSr}. ${labels.stepLocked}` }));
      }
      if (isDone) text.appendChild(createElement("span", { classNames: "sl-visually-hidden", text: `, ${labels.stepDone}` }));
      const button = createElement(
        "button",
        {
          classNames: [ui("step"), `${ui("step")}--${status}`, isDone ? `${ui("step")}--done` : ""],
          attrs: {
            type: "button",
            "data-index": String(i),
            ...(status === "current" ? { "aria-current": "step" } : {}),
            ...(status === "locked" ? { "aria-disabled": "true", title: labels.stepLocked } : {}),
          },
        },
        [badge, text]
      );
      stepList.appendChild(createElement("li", {}, [button]));
    });

    const last = cur >= total - 1;
    if (!playing) animClock.resume();
    pauseButton.update({ label: animClock.isPaused() ? L().play || "Play" : L().pause || "Pausa", disabled: !playing });
    const nextLocked = !last && locked(cur + 1);
    proceedButton.update({ label: labels.next, disabled: playing || !done.has(cur) || last || nextLocked });
    proceedButton.element.title = playing ? labels.proceedBusy || "" : nextLocked ? labels.stepLocked || "" : "";
    replayButton.update({ label: labels.replay });
    restartButton.update({ label: labels.restart });
    element.dataset.step = String(cur);
    element.dataset.animating = String(playing);
    element.dataset.done = String(done.size);
  }

  const emit = (name, detail) => {
    // Qualunque nuovo comando esce dalla pausa.
    if (name !== "sl:speed-change" && animClock.isPaused()) {
      animClock.resume();
      render();
    }
    element.dispatchEvent(new CustomEvent(name, { bubbles: true, detail }));
  };
  const onPause = () => {
    if (animClock.isPaused()) animClock.resume();
    else animClock.pause();
    render();
  };
  pauseButton.element.addEventListener("sl:click", onPause);
  const unbindShortcuts = bindPlaybackShortcuts(actions, {
    pause: pauseButton.element,
    next: proceedButton.element,
    replay: replayButton.element,
    restart: restartButton.element,
  });

  // --- Eventi ----------------------------------------------------------------------
  const onStepClick = (event) => {
    const button = event.target.closest("button[data-index]");
    if (!button || button.getAttribute("aria-disabled") === "true") return;
    emit("sl:step-select", { index: Number(button.dataset.index) });
  };
  const onProceed = () => emit("sl:step-proceed", { index: cur + 1 });
  const onReplay = () => emit("sl:step-replay", { index: cur });
  const onRestart = () => emit("sl:step-restart", {});

  const onDocumentClick = (event) => {
    if (!settings.contains(event.target)) setSettingsOpen(false);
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
      emit("sl:speed-change", { speed });
    };
    option.input.addEventListener("change", onChange);
    return { input: option.input, onChange };
  });

  stepList.addEventListener("click", onStepClick);
  proceedButton.element.addEventListener("sl:click", onProceed);
  replayButton.element.addEventListener("sl:click", onReplay);
  restartButton.element.addEventListener("sl:click", onRestart);
  settingsButton.element.addEventListener("sl:click", onSettingsToggle);

  render();

  // --- API per il consumatore -------------------------------------------------------
  return {
    element,
    actions,
    settings,
    /** Contenitore dei pulsanti della barra (ingranaggio): il consumatore può aggiungerne altri. */
    toolbarButtons: settings.querySelector(`.${ui("toolbar-buttons")}`),
    /** Aggiorna steps / labels / lockedSteps; ridisegna. */
    update(nextProps = {}) {
      props = { ...props, ...nextProps };
      render();
    },
    /** Il consumatore sta avviando il passaggio i. */
    begin(i) {
      animClock.resume();
      cur = i;
      playing = true;
      render();
    },
    /** Fine NATURALE dell'animazione del passaggio i: lo completa. */
    complete(i) {
      playing = false;
      done.add(i);
      render();
    },
    /** Animazione interrotta: nessun completamento. */
    interrupt() {
      animClock.resume();
      playing = false;
      render();
    },
    /** Ricomincia: azzera storico e posizione. */
    reset() {
      animClock.resume();
      cur = 0;
      done = new Set();
      playing = false;
      render();
    },
    /** Dimentica il completamento di passaggi richiusi dal consumatore. */
    clearDone(indices = []) {
      indices.forEach((i) => done.delete(i));
      render();
    },
    getState: () => ({ current: cur, done: [...done], playing, speed }),
    getSpeed: () => speed,
    destroy() {
      if (destroyed) return;
      destroyed = true;
      unbindShortcuts();
      animClock.resume();
      pauseButton.element.removeEventListener("sl:click", onPause);
      setSettingsOpen(false);
      stepList.removeEventListener("click", onStepClick);
      proceedButton.element.removeEventListener("sl:click", onProceed);
      replayButton.element.removeEventListener("sl:click", onReplay);
      restartButton.element.removeEventListener("sl:click", onRestart);
      settingsButton.element.removeEventListener("sl:click", onSettingsToggle);
      speedHandlers.forEach(({ input, onChange }) => input.removeEventListener("change", onChange));
      components.forEach((component) => component.destroy());
      element.remove();
      actions.remove();
      settings.remove();
    },
  };
}
