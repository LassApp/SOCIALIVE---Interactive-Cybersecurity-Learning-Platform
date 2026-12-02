/**
 * homeNetworkDialog.js
 * -----------------------------------------------------------------------
 * Finestra di dialogo SOPRA LA SCENA con la scheda di un componente:
 * "Che cos'è", "Cosa fa" e i dati della scena (indirizzi IP, MAC, tabella
 * di inoltro, voce NAT...) disponibili al passaggio concluso. Un tasto
 * "Chiudi e continua" la chiude: poi si può scegliere un altro componente
 * o proseguire con i passaggi.
 *
 * Non è un Modal.js (che copre l'intera pagina con overlay e focus trap):
 * qui si copre solo lo stage e si lasciano usabili la barra dei passaggi
 * e i controlli — stessa distinzione di funzione già motivata per
 * ProfileMenu e MediaViewer. Per questo role="dialog" con
 * aria-modal="false".
 *
 * Accessibilità: nome (aria-labelledby sul titolo), focus spostato sul
 * tasto di chiusura all'apertura e RIPORTATO sul componente scelto alla
 * chiusura, Esc chiude, clic sullo sfondo chiude, il contenuto scorre se
 * lo stage è basso (mobile). Il listener di Esc è su document SOLO finché è aperta. Il tasto di chiusura riusa Button.
 *
 * Interfaccia: createComponentDialog({ labels }) →
 *   { element, open({ component, facts, returnFocus, onClose }), close(), isOpen(), destroy() }
 */

import { createElement, clearChildren } from "./dom.js";
import { create as createButton } from "../components/Button.js";

let counter = 0;

export function createComponentDialog({ labels }) {
  counter += 1;
  const titleId = `sl-home-network-dialog-${counter}`;
  const closeButton = createButton({ variant: "primary", label: labels.dialogClose });
  const title = createElement("h3", { classNames: "sl-home-network__dialog-title", attrs: { id: titleId } });
  const body = createElement("div", { classNames: "sl-home-network__dialog-body" });
  const panel = createElement(
    "div",
    { classNames: "sl-home-network__dialog-panel", attrs: { role: "dialog", "aria-modal": "false", "aria-labelledby": titleId, tabindex: "-1" } },
    [title, body, closeButton.element]
  );
  const element = createElement("div", { classNames: "sl-home-network__dialog" }, [panel]);
  element.hidden = true;

  let current = null;

  function close() {
    if (!current) return;
    const { returnFocus, onClose } = current;
    current = null;
    document.removeEventListener("keydown", handleKeydown);
    element.hidden = true;
    clearChildren(body);
    if (returnFocus && typeof returnFocus.focus === "function") returnFocus.focus({ preventScroll: true });
    if (onClose) onClose();
  }

  function open({ component, facts, returnFocus, onClose }) {
    if (current) close();
    current = { returnFocus, onClose };
    title.textContent = component.title;
    clearChildren(body);
    body.appendChild(createElement("h4", { text: labels.dialogWhat }));
    body.appendChild(createElement("p", { text: component.what }));
    body.appendChild(createElement("h4", { text: labels.dialogDoes }));
    body.appendChild(createElement("p", { text: component.does }));
    if (facts.length > 0) {
      body.appendChild(createElement("h4", { text: labels.dialogFacts }));
      body.appendChild(
        createElement(
          "dl",
          {},
          facts.flatMap((f) => [createElement("dt", { text: f.label }), createElement("dd", { text: f.value, classNames: /\d{2}-\d{2}-|\d+\.\d+\.\d+\.\d+|^\d+$/.test(f.value) ? "sl-home-network__mono" : "" })])
        )
      );
    }
    element.hidden = false;
    document.addEventListener("keydown", handleKeydown);
    body.scrollTop = 0;
    closeButton.element.focus({ preventScroll: true });
  }

  function handleKeydown(event) {
    if (event.key === "Escape" && current) close();
  }
  function handleBackdrop(event) {
    if (event.target === element) close();
  }
  closeButton.element.addEventListener("sl:click", close);
  element.addEventListener("click", handleBackdrop);

  return {
    element,
    open,
    close,
    isOpen: () => current !== null,
    destroy() {
      closeButton.element.removeEventListener("sl:click", close);
      document.removeEventListener("keydown", handleKeydown);
      element.removeEventListener("click", handleBackdrop);
      closeButton.destroy();
      element.remove();
    },
  };
}
