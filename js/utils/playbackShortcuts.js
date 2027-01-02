/**
 * Scorciatoie dei comandi di scenario: Spazio, →, ←, Invio.
 * Premono il pulsante corrispondente, quindi ne rispettano lo stato disabled.
 */
const KEYS = { " ": ["pause", "Spazio"], ArrowRight: ["next", "→"], ArrowLeft: ["replay", "←"], Enter: ["restart", "Invio"] };

export function bindPlaybackShortcuts(actions, buttons) {
  Object.entries(KEYS).forEach(([key, [name, hint]]) => {
    buttons[name].dataset.key = hint;
    buttons[name].setAttribute("aria-keyshortcuts", key === " " ? "Space" : key);
  });
  // Ultimo elemento scelto col mouse: altrove Spazio e Invio restano nativi.
  let pointed = null;
  let handledSpace = false;
  const onPointer = (event) => { pointed = event.target.closest("button, label, input") || event.target; };

  function onKeydown(event) {
    handledSpace = false;
    if (event.key === "Tab") { pointed = null; return; }
    const entry = KEYS[event.key];
    if (!entry || event.defaultPrevented || event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
    if (!actions.getClientRects().length) return;
    if (document.querySelector('[aria-modal="true"], .sl-profile-menu')) return;
    const target = event.target;
    if (target.matches("input:not([type=radio]), textarea, select, [contenteditable]")) return;
    if (event.key.startsWith("Arrow")) {
      if (target !== document.body && !target.closest("button")) return;
    } else if (target !== document.body) {
      const clicked = pointed && (target.contains(pointed) || target.labels?.[0]?.contains(pointed));
      if (!clicked || target.closest('[role="button"]')) return;
    }
    event.preventDefault();
    handledSpace = event.key === " ";
    buttons[entry[0]].click();
  }
  // Firefox attiva il pulsante a fuoco sul rilascio dello Spazio.
  const onKeyup = (event) => { if (event.key === " " && handledSpace) event.preventDefault(); };

  document.addEventListener("keydown", onKeydown);
  document.addEventListener("keyup", onKeyup);
  document.addEventListener("pointerdown", onPointer, true);
  return () => {
    document.removeEventListener("keydown", onKeydown);
    document.removeEventListener("keyup", onKeyup);
    document.removeEventListener("pointerdown", onPointer, true);
  };
}
