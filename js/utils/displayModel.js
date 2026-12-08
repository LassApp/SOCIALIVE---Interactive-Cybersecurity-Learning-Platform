/**
 * displayModel.js
 * -----------------------------------------------------------------------
 * Modello puro (nessun DOM) dello scenario "Il monitor: pixel e
 * proporzioni" (type "display-pixels"). Ogni numero mostrato allo
 * studente (rapporti, pixel totali, PPI, conversioni pollici/cm, aree,
 * elementi ritagliati) è CALCOLATO qui a partire dai dati di
 * display.json, mai scritto a mano nel renderer: così è verificabile da
 * test automatici (tests/display.model.test.js) indipendenti dal browser.
 *
 * Unità del percorso "Proporzioni": l'altezza di riferimento (refHeight,
 * 90) è COMUNE a tutti i formati; la larghezza è a × (refHeight / b).
 * Per il formato 1:1 questo dà 90 × 90 (decisione confermata).
 */

const IT = "it-IT";

/** Formatta un numero all'italiana (virgola decimale, punto sulle migliaia). */
export function fmt(value, maxDecimals = 2) {
  return Number(value).toLocaleString(IT, { maximumFractionDigits: maxDecimals });
}

/** Sostituisce {chiave} con i valori; le chiavi assenti diventano stringa vuota. */
export function fill(template, values = {}) {
  return String(template ?? "").replace(/\{(\w+)\}/g, (_, key) => (key in values ? values[key] : ""));
}

/* ---- Proporzioni ---------------------------------------------------- */

/** Lunghezza dell'unità (segmento) per un formato a:b con altezza comune. */
export const unitSize = (refHeight, b) => refHeight / b;

/** Larghezza di un formato a:b alla stessa altezza di riferimento. */
export const widthFor = (refHeight, a, b) => (a * refHeight) / b;

/** Rapporto numerico larghezza/altezza. */
export const ratioValue = (a, b) => a / b;

export function formatById(data, id) {
  const format = data.formats.find((f) => f.id === id);
  if (!format) throw new Error(`Formato sconosciuto: "${id}"`);
  return format;
}

/** Dimensioni di un formato in unità: { a, b, unit, w, h }. */
export function formatDims(data, id) {
  const { a, b } = formatById(data, id);
  const h = data.refHeight;
  return { id, a, b, unit: unitSize(h, b), w: widthFor(h, a, b), h };
}

/**
 * Come un'immagine si adatta a uno schermo di larghezza `screenW` (stessa
 * altezza): "exact" (stessa larghezza), "crop" (immagine più larga: si
 * riempie lo schermo e i lati vengono tagliati) o "bars" (immagine più
 * stretta: resta intera con bande nere laterali). Mai deformata.
 */
export function fitKind(imageW, screenW) {
  if (Math.abs(imageW - screenW) < 1e-6) return "exact";
  return imageW > screenW ? "crop" : "bars";
}

/** Elementi della scena che restano fuori inquadratura in un ritaglio. */
export function lostElements(beach, image, screenW) {
  if (fitKind(image.w, screenW) !== "crop") return [];
  const from = image.x0 + (image.w - screenW) / 2;
  return beach.elements
    .filter((e) => e.x >= image.x0 && e.x <= image.x0 + image.w && (e.x < from || e.x > from + screenW))
    .map((e) => e.label);
}

/* ---- Pixel ----------------------------------------------------------- */

export const pixelCount = (w, h) => w * h;
export const ppi = (w, h, diagonalInches) => Math.hypot(w, h) / diagonalInches;
/** Combinazioni di colore con tre canali da 8 bit (0-255). */
export const colorCount = (levels = 256) => levels ** 3;

/* ---- Pollici ---------------------------------------------------------- */

export const inchToCm = (inches, inchCm = 2.54) => inches * inchCm;

/** Larghezza e altezza (in pollici) di uno schermo a:b con data diagonale. */
export function dimsFromDiagonal(diagonal, a, b) {
  const k = diagonal / Math.hypot(a, b);
  return { w: a * k, h: b * k };
}
export const screenArea = (diagonal, a, b) => {
  const { w, h } = dimsFromDiagonal(diagonal, a, b);
  return w * h;
};

/* ---- Testi delle finestre informative -------------------------------- */

const asFacts = (rows, values) => rows.map(([label, value]) => ({ label, value: fill(value, values) }));

export function ratioInfo(data, id) {
  const info = data.info.ratio;
  const item = info.items[id];
  return { title: fill(info.title, { id }), what: item.what, does: info.does, facts: asFacts(item.facts, {}) };
}

export function resolutionInfo(data, resolutionId) {
  const info = data.info.resolution;
  const r = data.resolutions.find((x) => x.id === resolutionId);
  const base = data.resolutions.find((x) => x.id === data.pixelation.referenceRes);
  const px = pixelCount(r.w, r.h);
  const basePx = pixelCount(base.w, base.h);
  const k4 = data.resolutions.find((x) => x.id === data.pixelation.hi.id);
  const [d1, d2] = info.ppiSizes;
  const values = {
    name: r.name, w: r.w, h: r.h, pixels: px.toLocaleString(IT), definition: r.definition,
    d1, d2, ppi1: fmt(ppi(r.w, r.h, d1), 0), ppi2: fmt(ppi(r.w, r.h, d2), 0),
  };
  values.example = fill(r.id === base.id ? info.exampleBase : info.example, {
    times: fmt(px / basePx, 2), times4k: fmt(pixelCount(k4.w, k4.h) / basePx, 0),
  });
  return { title: fill(info.title, values), what: fill(info.what, values), does: info.does, facts: asFacts(info.facts, values) };
}

export function sizeInfo(data, kind, diagonal) {
  const info = data.info.size;
  const values = {
    kind: info.kinds[kind].toLowerCase(), kindTitle: info.kinds[kind], diag: fmt(diagonal, 1),
    cm: fmt(inchToCm(diagonal, data.sizes.inchCm)),
  };
  return { title: fill(info.title, values), what: info.what, does: info.does, facts: asFacts(info.facts, values) };
}

/* ---- Validazione dei dati ---------------------------------------------- */

/** Restituisce l'elenco degli errori di coerenza (vuoto = dati validi). */
export function validateDisplay(data) {
  const errors = [];
  const ids = new Set(data.formats.map((f) => f.id));
  if (ids.size !== data.formats.length) errors.push("formati con id duplicati");
  data.formats.forEach((f) => { if (`${f.a}:${f.b}` !== f.id) errors.push(`id formato incoerente: ${f.id}`); });
  if (data.paths.length !== 3) errors.push("servono esattamente tre percorsi");
  data.paths.forEach((p) => p.steps.forEach((s, i) => {
    if (!s.kind || !s.title || !s.text) errors.push(`${p.id}[${i}]: kind, title e text sono obbligatori`);
    if (s.format && !ids.has(s.format)) errors.push(`${p.id}[${i}]: formato sconosciuto ${s.format}`);
    if (s.from && !ids.has(s.from)) errors.push(`${p.id}[${i}]: formato sconosciuto ${s.from}`);
    (s.compare || []).forEach((c) => {
      if (!data.beach.variants[c.image]) errors.push(`${p.id}[${i}]: variante immagine sconosciuta ${c.image}`);
      c.monitors.forEach((m) => { if (!ids.has(m)) errors.push(`${p.id}[${i}]: monitor sconosciuto ${m}`); });
    });
  }));
  data.resolutions.forEach((r) => {
    if (Math.abs(r.w / r.h - 16 / 9) > 0.01) errors.push(`risoluzione non 16:9: ${r.id}`);
  });
  Object.entries(data.beach.variants).forEach(([k, v]) => {
    if (v.x0 < 0 || v.x0 + v.w > data.beach.width) errors.push(`variante fuori dall'immagine master: ${k}`);
  });
  [data.pixelation.full.id, data.pixelation.hi.id, data.pixelation.referenceRes].forEach((id) => {
    if (!data.resolutions.some((r) => r.id === id)) errors.push(`risoluzione sconosciuta: ${id}`);
  });
  return errors;
}
