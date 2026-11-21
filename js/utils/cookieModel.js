/**
 * cookieModel.js
 * -----------------------------------------------------------------------
 * Logica PURA (nessun DOM) dello scenario "Cookie: come i siti ricordano
 * chi sei" (type "cookie-journey", area Reti): normalizzazione della
 * configurazione, validazione, e calcolo dello stato della scena.
 *
 * STATO FUNZIONE DEL PASSAGGIO (requisito dello scenario): ogni passaggio
 * è una lista di "frame". Aprire il passaggio N significa partire dallo
 * stato in cui il passaggio N-1 termina (stateAt applica TUTTI i frame
 * dei passaggi precedenti) e poi riprodurre i frame di N. Così rivedere
 * un passaggio, o saltare a uno già sbloccato, mostra sempre la stessa
 * situazione di partenza, senza dipendere da quanto è stato riprodotto.
 *
 * Un frame ha due parti:
 *   - "now": valori applicati subito (testi, schermata, evidenziazioni,
 *     linee attive, comparsa istantanea di un attore);
 *   - "to":  valori numerici raggiunti con un'interpolazione di durata
 *     "dur" (posizione, scala, opacità, camera, velo, orologio).
 *
 * SCRITTURA COMPATTA DEI DATI (risolta qui, non nel renderer):
 *   - { "pk": [cx, cy] }  → posizione del pacchetto/tesseratto per CENTRO;
 *   - { "pi": [cx, cy] }  → posizione del post-it per CENTRO;
 *   - "@nome" in "camera"  → camera predefinita in config.cameras.
 *
 * SICUREZZA DEI CONTENUTI: nei post-it e nelle intestazioni dei cookie
 * non può comparire alcuna password (reale o simulata), nemmeno come
 * parola: validateCookie lo verifica su tutto il testo dei cookie.
 */

export const WORLD = Object.freeze({ width: 1120, height: 630, center: { x: 560, y: 315 } });
export const ACTOR_DEFAULTS = Object.freeze({ x: 0, y: 0, z: 5, s: 1, op: 0, ry: 0, rz: 0 });
export const CAMERA_KEYS = ["cx", "cy", "zoom", "rx", "ry"];

// Mezze dimensioni (px) usate per convertire "per centro" in "angolo in alto a sinistra".
const PACKET_HALF = { x: 55, y: 55 };
const POSTIT_HALF = { x: 86, y: 58 };

const ACTOR_KINDS = ["user", "browser", "shelf", "slot", "server", "card", "row", "label", "postit", "packet", "tag"];
const FORBIDDEN_IN_COOKIES = /passw|pwd|passcode/i;
const TOP_LEVEL_NOW_KEYS = ["screen", "url", "hl", "caption", "tag", "links", "chain", "veil", "clock", "clockT", "camera", "el"];
const TOP_LEVEL_TO_KEYS = ["camera", "el", "veil", "clock", "clockT"];

const isObject = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
const clone = (value) => JSON.parse(JSON.stringify(value));

function resolveElEntry(entry) {
  const { pk, pi, ...rest } = entry;
  if (Array.isArray(pk)) return { x: pk[0] - PACKET_HALF.x, y: pk[1] - PACKET_HALF.y, ...rest };
  if (Array.isArray(pi)) return { x: pi[0] - POSTIT_HALF.x, y: pi[1] - POSTIT_HALF.y, ...rest };
  return { ...rest };
}

function resolveCamera(value, cameras) {
  if (typeof value === "string" && value.startsWith("@")) return { ...cameras[value.slice(1)] };
  return isObject(value) ? { ...value } : value;
}

function resolveBlock(block, cameras) {
  if (!block) return block;
  const out = { ...block };
  if (out.camera !== undefined) out.camera = resolveCamera(out.camera, cameras);
  if (out.el) {
    out.el = {};
    Object.entries(block.el).forEach(([id, entry]) => {
      out.el[id] = resolveElEntry(entry);
    });
  }
  return out;
}

/**
 * Restituisce una copia della configurazione con camere e posizioni
 * "per centro" risolte in valori assoluti. NON muta l'originale.
 */
export function normalizeConfig(config) {
  const out = clone(config);
  const cameras = out.cameras || {};
  out.paths.forEach((path) => {
    path.init.camera = resolveCamera(path.init.camera, cameras);
    path.steps.forEach((step) => {
      step.frames = step.frames.map((frame) => ({
        ...frame,
        now: resolveBlock(frame.now, cameras),
        to: resolveBlock(frame.to, cameras),
      }));
    });
  });
  return out;
}

/** @returns {string[]} elenco di errori (vuoto se la configurazione è valida) */
export function validateCookie(config) {
  const errors = [];
  const fail = (message) => errors.push(message);
  if (!isObject(config)) return ["configurazione assente"];

  ["labels", "actions", "settings", "intro", "cameras", "deep", "screens", "chain", "recap", "actors", "links", "paths"].forEach((key) => {
    if (config[key] === undefined) fail(`manca "${key}"`);
  });
  if (errors.length) return errors;

  const actorIds = new Set();
  config.actors.forEach((actor) => {
    if (!actor.id || actorIds.has(actor.id)) fail(`attore senza id o duplicato: "${actor.id}"`);
    actorIds.add(actor.id);
    if (!ACTOR_KINDS.includes(actor.kind)) fail(`attore "${actor.id}": kind "${actor.kind}" non ammesso`);
    if (actor.kind === "postit") {
      [actor.head, ...(actor.lines || [])].forEach((text) => {
        if (FORBIDDEN_IN_COOKIES.test(String(text))) fail(`post-it "${actor.id}": il testo "${text}" richiama una password (vietato)`);
      });
    }
  });

  const linkIds = new Set(config.links.map((link) => link.id));
  config.links.forEach((link) => {
    if (link.owner && !actorIds.has(link.owner)) fail(`linea "${link.id}": attore "${link.owner}" inesistente`);
  });
  config.chain.forEach((entry) => entry.hl.forEach((id) => !actorIds.has(id) && fail(`catena: attore "${id}" inesistente`)));

  if (config.paths.length !== 2) fail(`servono esattamente 2 percorsi (trovati ${config.paths.length})`);
  config.paths.forEach((path, pi) => {
    const where = `percorso ${path.id || pi}`;
    if (!path.id || !path.name || !path.short) fail(`${where}: mancano id/name/short`);
    if (!config.screens[path.init?.screen]) fail(`${where}: schermata iniziale inesistente`);
    (path.init?.visible || []).forEach((id) => !actorIds.has(id) && fail(`${where}: init.visible "${id}" inesistente`));
    if (path.steps.length !== 4) fail(`${where}: servono 4 passaggi (trovati ${path.steps.length})`);
    path.steps.forEach((step, si) => {
      const at = `${where}, passaggio ${si + 1}`;
      if (!step.stepper || !step.title || !step.text || !step.note) fail(`${at}: mancano stepper/title/text/note`);
      if (!Array.isArray(step.states) || step.states.length !== 3) fail(`${at}: "states" deve avere 3 voci (iniziale, intermedio, finale)`);
      if (!Number.isInteger(step.mid) || step.mid < 0 || step.mid >= step.frames.length) fail(`${at}: "mid" fuori intervallo`);
      step.frames.forEach((frame, fi) => {
        const f = `${at}, frame ${fi + 1}`;
        if (!(frame.dur > 0)) fail(`${f}: "dur" deve essere > 0`);
        Object.keys(frame.now || {}).forEach((key) => !TOP_LEVEL_NOW_KEYS.includes(key) && fail(`${f}: chiave "now.${key}" sconosciuta`));
        Object.keys(frame.to || {}).forEach((key) => !TOP_LEVEL_TO_KEYS.includes(key) && fail(`${f}: chiave "to.${key}" sconosciuta`));
        [...Object.keys(frame.now?.el || {}), ...Object.keys(frame.to?.el || {}), ...(frame.now?.hl || [])].forEach((id) => {
          if (!actorIds.has(id)) fail(`${f}: attore "${id}" inesistente`);
        });
        if (frame.now?.screen && !config.screens[frame.now.screen]) fail(`${f}: schermata "${frame.now.screen}" inesistente`);
        (frame.now?.links || []).forEach((id) => !linkIds.has(id) && fail(`${f}: linea "${id}" inesistente`));
        if (typeof frame.now?.tag === "string" && FORBIDDEN_IN_COOKIES.test(frame.now.tag)) fail(`${f}: l'intestazione cookie richiama una password (vietato)`);
        if (frame.now?.chain !== undefined && !step.chain) fail(`${f}: "chain" usato in un passaggio senza "chain": true`);
      });
    });
  });
  config.recap.forEach((item, i) => (!item.question || !item.answer) && fail(`riepilogo ${i + 1}: domanda o risposta mancante`));
  return errors;
}

// --- Stato della scena -------------------------------------------------------------

/** Stato iniziale di un percorso: attori con i valori base, quelli di "init.visible" accesi. */
export function createInitialState(config, pathIdx) {
  const path = config.paths[pathIdx];
  const el = {};
  config.actors.forEach((actor) => {
    el[actor.id] = { ...ACTOR_DEFAULTS, ...(actor.base || {}) };
  });
  path.init.visible.forEach((id) => {
    el[id].op = 1;
  });
  return {
    el,
    camera: { ...path.init.camera },
    screen: path.init.screen,
    url: path.init.url,
    hl: [],
    caption: "",
    tag: "",
    links: [...(path.init.links || [])],
    chain: -1,
    veil: 0,
    clock: 0,
    clockT: 0,
  };
}

/** Applica a "state" i valori immediati ("now") di un frame. */
export function applyNow(state, now) {
  if (!now) return;
  Object.entries(now).forEach(([key, value]) => {
    if (key === "el") Object.entries(value).forEach(([id, props]) => Object.assign(state.el[id], props));
    else if (key === "camera") Object.assign(state.camera, value);
    else state[key] = Array.isArray(value) ? [...value] : value;
  });
}

/** Applica a "state" i valori finali ("to") di un frame, senza interpolare. */
export function applyTo(state, to) {
  if (!to) return;
  Object.entries(to).forEach(([key, value]) => {
    if (key === "el") Object.entries(value).forEach(([id, props]) => Object.assign(state.el[id], props));
    else if (key === "camera") Object.assign(state.camera, value);
    else state[key] = value;
  });
}

/**
 * Stato della scena nel passaggio "stepIdx" dopo i primi "upToFrame"+1
 * frame (-1 = nessuno: situazione di partenza del passaggio; un numero
 * ≥ frames.length = stato finale). I passaggi precedenti sono sempre
 * applicati per intero.
 */
export function stateAt(config, pathIdx, stepIdx, upToFrame) {
  const state = createInitialState(config, pathIdx);
  config.paths[pathIdx].steps.forEach((step, index) => {
    if (index > stepIdx) return;
    step.frames.forEach((frame, frameIdx) => {
      if (index < stepIdx || frameIdx <= upToFrame) {
        applyNow(state, frame.now);
        applyTo(state, frame.to);
      }
    });
  });
  return state;
}

/** Fotografa i valori di partenza di ciò che "to" farà variare. */
export function captureStart(state, to) {
  const start = {};
  Object.entries(to).forEach(([key, target]) => {
    if (key === "el") {
      start.el = {};
      Object.entries(target).forEach(([id, props]) => {
        start.el[id] = {};
        Object.keys(props).forEach((prop) => {
          start.el[id][prop] = state.el[id][prop];
        });
      });
    } else if (key === "camera") {
      start.camera = {};
      Object.keys(target).forEach((prop) => {
        start.camera[prop] = state.camera[prop];
      });
    } else start[key] = state[key];
  });
  return start;
}

/** Scrive in "state" il valore interpolato a progresso eased "e" (0..1). */
export function tweenState(state, start, to, e) {
  const mix = (from, target) => from + (target - from) * e;
  Object.entries(to).forEach(([key, target]) => {
    if (key === "el") {
      Object.entries(target).forEach(([id, props]) =>
        Object.entries(props).forEach(([prop, value]) => {
          state.el[id][prop] = mix(start.el[id][prop], value);
        })
      );
    } else if (key === "camera") {
      Object.entries(target).forEach(([prop, value]) => {
        state.camera[prop] = mix(start.camera[prop], value);
      });
    } else state[key] = mix(start[key], target);
  });
}

export { clone as cloneState };
