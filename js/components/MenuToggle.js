/**
 * MenuToggle.js
 * -----------------------------------------------------------------------
 * Pulsante "hamburger" che apre/chiude un pannello laterale. Solo icona
 * (tre lineette): il nome accessibile arriva da aria-label, che cambia con
 * lo stato ("Apri…" / "Chiudi…"). Quando il pannello è aperto le tre
 * lineette si trasformano in una X con una transizione CSS (menu-toggle.css);
 * alla chiusura accade l'inverso. Il pulsante vive FUORI dal pannello, così
 * può spostarsi insieme ad esso (decisione di layout del consumer).
 *
 * Componente "dumb": non conosce il pannello, comunica con un evento.
 *
 * Interfaccia: create(props) → { element, update(props), destroy() }
 *
 * Props:
 *   - labelOpen  {string}  nome accessibile quando il pannello è chiuso
 *   - labelClose {string}  nome accessibile quando il pannello è aperto
 *   - expanded   {boolean} default: false
 *   - controls   {string}  id del pannello controllato (aria-controls)
 *
 * Eventi emessi (su element, bubbling):
 *   - sl:menu-toggle  detail: { expanded }
 */

import { createElement } from "../utils/dom.js";

export function create(props = {}) {
  const bars = createElement("span", { classNames: "sl-menu-toggle__bars", attrs: { "aria-hidden": "true" } }, [
    createElement("span", { classNames: "sl-menu-toggle__bar" }),
    createElement("span", { classNames: "sl-menu-toggle__bar" }),
    createElement("span", { classNames: "sl-menu-toggle__bar" }),
  ]);
  const element = createElement("button", { classNames: "sl-menu-toggle", attrs: { type: "button" } }, [bars]);

  function render() {
    const expanded = Boolean(props.expanded);
    element.setAttribute("aria-expanded", String(expanded));
    const label = expanded ? props.labelClose : props.labelOpen;
    element.setAttribute("aria-label", label || "");
    element.title = label || "";
    if (props.controls) element.setAttribute("aria-controls", props.controls);
  }

  function handleClick() {
    props = { ...props, expanded: !props.expanded };
    render();
    element.dispatchEvent(new CustomEvent("sl:menu-toggle", { bubbles: true, detail: { expanded: props.expanded } }));
  }
  element.addEventListener("click", handleClick);
  render();

  function update(nextProps = {}) {
    props = { ...props, ...nextProps };
    render();
  }

  function destroy() {
    element.removeEventListener("click", handleClick);
    element.remove();
  }

  return { element, update, destroy };
}
