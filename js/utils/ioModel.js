/**
 * ioModel.js
 * -----------------------------------------------------------------------
 * Modello PURO (nessun DOM) dello scenario "Dispositivi di input e
 * output": validazione di io.json e controllo della codifica. Stesso ruolo
 * di diskModel.js per HDD vs SSD: il renderer riceve solo dati già validati
 * e un errore di contenuto si scopre subito, con un messaggio leggibile,
 * non a metà animazione.
 *
 * CODIFICA COME MODELLO DIDATTICO — numero ASCII e sequenza a 8 bit di ogni
 * lettera vivono in io.json, ma validateIoConfig() li RICALCOLA
 * (charCodeAt, toString(2)): un dato sbagliato nel JSON non può arrivare
 * in aula. verifyLetters() è la stessa funzione di controllo, esportata
 * per i test.
 *
 * COLORI — l'ordine dei 4 colori è quello dei 4 pacchetti di "Viaggio dei
 * dati" (primary, warning, success, error: i token -500 già usati dal
 * tesseratto): C = primo, I = secondo, A = terzo, O = quarto.
 */

export const LETTER_COLORS = Object.freeze(["primary", "warning", "success", "error"]);
const PATTERNS = ["solid", "stripes", "dots", "grid"];
const STEP_COUNT = 5;
const COMMON_CAPTIONS = [
  "ready", "shift", "press", "composed", "leave", "cpuZoom", "cpuWork", "split",
  "ascii", "toBits", "bits", "interpret", "recompose", "travelOut", "arrive", "result",
];
const EXTRA_CAPTIONS = { mobile: ["home", "tapApp", "chatOpen", "kbUp"] };
const LABEL_KEYS = [
  "scenarioGroup", "stepperAria", "stepCounter", "stepLocked", "stepLockedSr", "stepDone",
  "settings", "speedGroup", "info", "proceedBusy", "sceneAria", "tagInput", "tagCpu",
  "tagOutput", "fieldPlaceholder", "colorLetter",
];

/** Sostituisce {chiave} con i valori dati; le chiavi sconosciute restano com'erano. */
export function fillTemplate(template, values = {}) {
  return String(template).replace(/\{(\w+)\}/g, (match, key) => (key in values ? String(values[key]) : match));
}

/** Numero ASCII e sequenza a 8 bit di un carattere (calcolati, mai scritti a mano). */
export function encodeChar(char) {
  const ascii = char.charCodeAt(0);
  return { ascii, bits: ascii.toString(2).padStart(8, "0") };
}

/** true se ogni lettera ha numero e bit coerenti con il proprio carattere. */
export function verifyLetters(letters) {
  return letters.every((letter) => {
    const { ascii, bits } = encodeChar(letter.char);
    return letter.ascii === ascii && letter.bits === bits && parseInt(letter.bits, 2) === letter.ascii;
  });
}

function fail(message) {
  throw new Error(`io.json non valido: ${message}`);
}

const isText = (value) => typeof value === "string" && value.trim() !== "";

/**
 * @param {object} raw contenuto di io.json
 * @returns {object} lo stesso oggetto, validato
 */
export function validateIoConfig(raw) {
  if (!raw || typeof raw !== "object") fail("radice mancante");
  if (!isText(raw.areaLabel)) fail('manca "areaLabel"');
  if (!Array.isArray(raw.letters) || raw.letters.length !== LETTER_COLORS.length) fail("servono 4 lettere");
  raw.letters.forEach((letter, i) => {
    if (!isText(letter.char) || letter.char.length !== 1) fail(`lettera ${i + 1}: "char" non valido`);
    if (letter.color !== LETTER_COLORS[i]) fail(`lettera ${letter.char}: il colore deve essere "${LETTER_COLORS[i]}" (ordine dei colori fissato)`);
    if (!PATTERNS.includes(letter.pattern)) fail(`lettera ${letter.char}: trama sconosciuta`);
    if (!isText(letter.colorName)) fail(`lettera ${letter.char}: manca "colorName"`);
  });
  if (!verifyLetters(raw.letters)) fail("numero ASCII o bit non coerenti con le lettere");
  if (raw.word !== raw.letters.map((l) => l.char).join("")) fail('"word" non coincide con le lettere');
  if (!Array.isArray(raw.keyRows) || !raw.keyRows.every(isText)) fail('"keyRows" non valido');
  const keys = raw.keyRows.join("");
  raw.letters.forEach((letter) => {
    if (!keys.includes(letter.char)) fail(`il tasto "${letter.char}" non è nel layout`);
  });
  ["next", "replay", "restart"].forEach((key) => {
    if (!isText(raw.actions?.[key])) fail(`manca actions.${key}`);
  });
  const speeds = raw.settings?.speeds;
  if (!Array.isArray(speeds) || speeds.length === 0 || !speeds.every((s) => Number(s.value) > 0 && isText(s.label))) fail("velocità non valide");
  if (!speeds.some((s) => s.value === raw.settings.defaultSpeed)) fail('"defaultSpeed" non è tra le velocità');
  LABEL_KEYS.forEach((key) => {
    if (!isText(raw.labels?.[key])) fail(`manca labels.${key}`);
  });
  if (!Array.isArray(raw.variants) || raw.variants.length !== 2) fail("servono le 2 varianti");
  raw.variants.forEach((variant) => {
    if (!["keyboard", "mobile"].includes(variant.id)) fail(`variante sconosciuta "${variant.id}"`);
    if (!isText(variant.name) || !isText(variant.info) || !isText(variant.shiftLabel)) fail(`variante ${variant.id}: nome, info o shiftLabel mancanti`);
    ["input", "cpu", "output"].forEach((key) => {
      if (!isText(variant.devices?.[key])) fail(`variante ${variant.id}: manca devices.${key}`);
    });
    if (!Array.isArray(variant.steps) || variant.steps.length !== STEP_COUNT) fail(`variante ${variant.id}: servono ${STEP_COUNT} passaggi`);
    variant.steps.forEach((step, i) => {
      if (!isText(step.title) || !isText(step.text)) fail(`variante ${variant.id}: passaggio ${i + 1} senza titolo o testo`);
    });
    [...COMMON_CAPTIONS, ...(EXTRA_CAPTIONS[variant.id] || [])].forEach((key) => {
      if (!isText(variant.captions?.[key])) fail(`variante ${variant.id}: manca captions.${key}`);
    });
    if (variant.id === "mobile" && !["name", "contact", "incoming"].every((key) => isText(variant.app?.[key]))) fail("variante mobile: dati dell'app incompleti");
  });
  return raw;
}
