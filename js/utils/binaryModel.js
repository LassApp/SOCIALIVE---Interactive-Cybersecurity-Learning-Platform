/**
 * binaryModel.js
 * -----------------------------------------------------------------------
 * Motore PURO dello scenario "Codice binario: il gioco dei cinque fogli"
 * (type "binary-code"): nessun accesso al DOM, solo funzioni deterministiche
 * e verificabili con test (tests/binary.spec.js le confronta con gli elenchi
 * del documento didattico per ogni numero da 1 a 63).
 *
 * Un solo motore, parametrizzato dal numero di interruttori n: il gioco dei
 * cinque fogli (n = 5) e quello dei sei fogli (n = 6) condividono tabelle,
 * somma, conversione, confronto e messaggi — cambia solo n.
 *
 * Numeri grandi: nessun limite didattico massimo. L'unico limite è tecnico
 * (MAX_NUMBER = Number.MAX_SAFE_INTEGER, 16 cifre), perché oltre quella
 * soglia i Number di JavaScript non sono più esatti. Per questo il test di un
 * bit NON usa l'operatore "&" (che lavora a 32 bit): hasBit() usa l'aritmetica.
 */

export const MAX_NUMBER = Number.MAX_SAFE_INTEGER;
export const MAX_DIGITS = String(MAX_NUMBER).length; // 16
export const MAX_BINARY_DIGITS = 50;
/** Numero minimo di posizioni mostrate nella conversione (come nei fogli: 32, 16, 8, 4, 2, 1). */
export const MIN_POSITIONS = 6;

/** Sostituisce i segnaposto {nome} di un testo; un segnaposto sconosciuto resta invariato. */
export function fill(template, values) {
  return String(template ?? "").replace(/\{(\w+)\}/g, (_, key) => (key in values ? values[key] : `{${key}}`));
}

export const weights = (n) => Array.from({ length: n }, (_, i) => 2 ** i);
export const maxValue = (n) => 2 ** n - 1;

/** Vero se la cifra binaria in posizione i (0 = la meno significativa) di x vale 1. */
export const hasBit = (x, i) => Math.floor(x / 2 ** i) % 2 === 1;

export const bitLength = (x) => Math.max(1, x.toString(2).length);

/** Numeri da 1 a 2ⁿ − 1 che compaiono nella tabella del valore w (potenza di 2): il bit corrispondente è 1. */
export function tableNumbers(w, n) {
  const bit = Math.round(Math.log2(w));
  const out = [];
  for (let x = 1; x <= maxValue(n); x += 1) if (hasBit(x, bit)) out.push(x);
  return out;
}

/** Somma dei valori degli interruttori accesi (states[i] ↔ ws[i]). */
export const sum = (states, ws) => ws.reduce((total, w, i) => total + (states[i] ? w : 0), 0);

/** Sequenza binaria in ordine convenzionale: valore più grande a sinistra. */
export const binary = (states) => [...states].reverse().map((on) => (on ? "1" : "0")).join("");

export const toBinary = (num, minLength = 0) => num.toString(2).padStart(minLength, "0");

/** Valori dal più grande al più piccolo per convertire num (almeno MIN_POSITIONS posizioni). */
export function descendingWeights(num, minPositions = MIN_POSITIONS) {
  return weights(Math.max(minPositions, bitLength(num))).reverse();
}

/** Scomposizione di x sui valori binari (almeno minPositions): usata dai passaggi 4 e 5 della Sezione 2. */
export function describe(x, minPositions = MIN_POSITIONS) {
  const n = Math.max(minPositions, bitLength(x));
  const ws = weights(n);
  const on = ws.map((_, i) => hasBit(x, i));
  return {
    n,
    ws,
    on,
    asc: on.map((b) => (b ? "1" : "0")).join("|"),
    ascLabel: ws.join("|"),
    terms: ws.filter((_, i) => on[i]).reverse().join(" + "),
    order: [...ws].reverse().join(", "),
    bin: toBinary(x, n),
  };
}

/**
 * Valida un intero positivo digitato. Spazi agli estremi ripuliti; solo cifre
 * (niente segni, decimali, esponenti: per questo il campo è un testo, non un
 * input type=number). Codici di errore: "format" | "digits" | "range".
 */
export function parseNumber(raw, { min = 1, max = MAX_NUMBER } = {}) {
  const text = String(raw ?? "").trim();
  if (!/^\d+$/.test(text)) return { ok: false, err: "format" };
  if (text.replace(/^0+/, "").length > MAX_DIGITS) return { ok: false, err: "digits" };
  const value = Number(text);
  if (value < 1) return { ok: false, err: "format" };
  if (value > MAX_NUMBER) return { ok: false, err: "digits" };
  if (value < min || value > max) return { ok: false, err: "range" };
  return { ok: true, value };
}

/** Valida una sequenza binaria digitata (solo 0 e 1, almeno un 1). */
export function parseBinary(raw) {
  const text = String(raw ?? "").trim();
  if (!/^[01]+$/.test(text) || !text.includes("1")) return { ok: false, err: "format" };
  const bits = text.replace(/^0+(?=\d)/, "");
  if (bits.length > MAX_BINARY_DIGITS) return { ok: false, err: "digits" };
  return { ok: true, bits, value: parseInt(bits, 2) };
}

/**
 * Confronta gli interruttori con il numero inserito y.
 * status: "match" | "mismatch" | "over" (y oltre il massimo) | "overZero"
 * (y oltre il massimo e nessun interruttore attivo).
 */
export function evaluate(states, ws, y) {
  const x = sum(states, ws);
  const max = maxValue(ws.length);
  const status = y > max ? (x === 0 ? "overZero" : "over") : x === y ? "match" : "mismatch";
  return { x, y, max, status, bin: binary(states), active: ws.filter((_, i) => states[i]) };
}

/** Controlla che binary.json contenga tutto ciò che il renderer legge; restituisce l'elenco degli errori. */
export function validateConfig(data) {
  const errors = [];
  const need = (cond, msg) => { if (!cond) errors.push(msg); };
  need(data && typeof data === "object", "configurazione assente");
  if (errors.length) return errors;
  need(Array.isArray(data.sections) && data.sections.length === 4, "sections deve avere 4 voci");
  need(data.labels && data.game && data.s1 && data.s3 && data.conversion && data.room, "mancano labels/game/s1/s3/conversion/room");
  need(Array.isArray(data.speeds) && data.speeds.length > 0, "speeds mancante");
  need(data.lesson && Array.isArray(data.lesson.steps) && data.lesson.steps.length === 6, "lesson.steps deve avere 6 passaggi");
  return errors;
}
