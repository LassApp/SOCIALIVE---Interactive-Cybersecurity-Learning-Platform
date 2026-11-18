/**
 * httpCompareModel.js
 * -----------------------------------------------------------------------
 * Logica PURA (nessun DOM) dello scenario "HTTP vs HTTPS" (type
 * "http-compare"): payload mascherato e sua divisione in pacchetti, tempi
 * della rete (riusa buildTimeline/sampleTimeline/offsetPolyline di
 * packetRoute.js, gli stessi di "Viaggio dei dati"), ordine di cattura al
 * Nodo e di arrivo al server, regola di blocco dei passaggi 3 e 4 e
 * validazione dei dati. Separata dal renderer per poterla verificare con
 * test rapidi senza browser.
 *
 * SICUREZZA DEI DATI DELLA CARTA: i valori della carta sono SOLO
 * mascherati (numero "4532 XXXX XXXX XXXX", scadenza "XX/XX", CVV "XXX").
 * validateHttpCompare() rifiuta qualunque cifra oltre al prefisso "4532"
 * nei campi della carta: una X non diventa mai una cifra.
 */

import { buildTimeline, sampleTimeline, offsetPolyline, computeArrivalRanks, lerp, easeStandard } from "./packetRoute.js";

/** Passaggi (indice 0-based) dedicati all'hacker: Intercettazione, Ricostruzione/Arrivo. */
export const HACKER_STEPS = [2, 3];
/** Selezionare uno di questi passaggi richiude i passaggi dell'hacker. */
export const RELOCKING_STEPS = [0, 1];

/** Blocchi imposti da QUESTO scenario a StepFlow (regola non del componente condiviso). */
export function lockedStepsFor(hackerChosen) {
  return hackerChosen ? [] : [...HACKER_STEPS];
}

function fill(template, values) {
  return String(template).replace(/\{(\w+)\}/g, (_, key) => (key in values ? values[key] : ""));
}
export { fill };

export function buildPayload(card, template) {
  return fill(template, card);
}

/** Divide il payload in "count" parti con tagli arbitrari: NON un pacchetto per campo. */
export function splitPayload(payload, count) {
  const cuts = Array.from({ length: count + 1 }, (_, i) => Math.round((i * payload.length) / count));
  return Array.from({ length: count }, (_, i) => payload.slice(cuts[i], cuts[i + 1]));
}

/**
 * Modello temporale della rete. Tempi in ms su una timeline globale che
 * parte da 0 e termina a totalMs (ultimo arrivo + coda per lo scivolamento
 * nel vassoio di arrivo).
 */
export function buildNetworkModel(network) {
  const nodes = Object.fromEntries(network.nodes.map((node) => [node.id, node]));
  const count = network.packets.length;
  const packets = network.packets.map((packet) => {
    const lane = (packet.seq - (count + 1) / 2) * network.laneGap;
    const raw = packet.route.map((id) => ({ x: nodes[id].x, y: nodes[id].y }));
    const points = offsetPolyline(raw, lane);
    const timeline = buildTimeline(points, packet.speed, network.timing.dwellMs);
    return {
      seq: packet.seq,
      color: packet.color,
      route: packet.route,
      points,
      timeline,
      departMs: packet.departMs,
      endMs: packet.departMs + timeline.totalMs,
      gatewayMs: packet.departMs + timeline.arrivals[0].t,
    };
  });
  const tray = network.arrivalTray;
  const arrivalRanks = computeArrivalRanks(packets.map((p) => p.endMs));
  const lastEnd = Math.max(...packets.map((p) => p.endMs));
  const captureOrder = packets.map((_, i) => i).sort((x, y) => packets[x].gatewayMs - packets[y].gatewayMs);
  return {
    nodes,
    packets,
    tray,
    arrivalRanks,
    captureOrder,
    arrivalOrder: packets.map((_, i) => i).sort((x, y) => arrivalRanks[x] - arrivalRanks[y]),
    totalMs: lastEnd + tray.tailMs,
    lastEndMs: lastEnd,
  };
}

export function trayPosition(model, packetIndex) {
  const { tray, arrivalRanks } = model;
  return { x: tray.x + arrivalRanks[packetIndex] * tray.gap, y: tray.y };
}

/** Posizione del pacchetto k all'istante globale tMs (dopo l'arrivo scivola nel vassoio). */
export function packetPosition(model, k, tMs) {
  const packet = model.packets[k];
  const local = tMs - packet.departMs;
  if (local <= packet.timeline.totalMs) {
    const { x, y } = sampleTimeline(packet.timeline, local);
    return { x, y };
  }
  const end = packet.points[packet.points.length - 1];
  const slot = trayPosition(model, k);
  const e = easeStandard(Math.min(1, (local - packet.timeline.totalMs) / model.tray.slideMs));
  return { x: lerp(end.x, slot.x, e), y: lerp(end.y, slot.y, e) };
}

/** Quanti pacchetti sono già passati dal Nodo (e quindi copiati dall'hacker). */
export function copiedCount(model, tMs) {
  return model.packets.filter((p) => tMs >= p.gatewayMs).length;
}

/** Istante globale a metà trasmissione in cui è passato dal Nodo un solo pacchetto. */
export function midTransitMs(model) {
  const sorted = model.captureOrder.map((i) => model.packets[i].gatewayMs);
  return (sorted[0] + sorted[1]) / 2;
}

/** Testo letto in chiaro con i pacchetti già copiati, nell'ordine del payload, con "…" per i buchi. */
export function partialRead(chunks, capturedIndexes) {
  const have = [...capturedIndexes].sort((a, b) => a - b);
  if (have.length === 0) return "";
  const text = have.map((i) => chunks[i]).join(" … ");
  return have.length < chunks.length ? `${text} …` : have.map((i) => chunks[i]).join("");
}

function isText(value) {
  return typeof value === "string" && value.trim() !== "";
}

function collectStrings(value, out = []) {
  if (typeof value === "string") out.push(value);
  else if (Array.isArray(value)) value.forEach((v) => collectStrings(v, out));
  else if (value && typeof value === "object") Object.values(value).forEach((v) => collectStrings(v, out));
  return out;
}

/** Verifica dati e testi: restituisce l'elenco degli errori (vuoto se tutto è coerente). */
export function validateHttpCompare(config) {
  const errors = [];
  if (!config || typeof config !== "object") return ["configurazione assente"];
  const { card } = config;
  if (!card || card.number !== "4532 XXXX XXXX XXXX" || card.expiry !== "XX/XX" || card.cvv !== "XXX") {
    errors.push('i valori della carta devono essere ESATTAMENTE "4532 XXXX XXXX XXXX", "XX/XX", "XXX"');
  }
  if (!isText(config.payloadTemplate)) errors.push("payloadTemplate mancante");
  else {
    const payload = buildPayload(card || {}, config.payloadTemplate);
    if (payload.replace("4532", "").match(/\d/)) errors.push("il payload contiene cifre oltre al prefisso 4532");
  }
  if (!Array.isArray(config.cipherSamples) || config.cipherSamples.length !== 4) errors.push("servono 4 cipherSamples");
  if (!Array.isArray(config.paths) || config.paths.length !== 2) errors.push("servono 2 percorsi (http, https)");
  else {
    config.paths.forEach((path) => {
      if (!Array.isArray(path.steps) || path.steps.length !== 4) errors.push(`il percorso "${path.id}" deve avere 4 passaggi`);
      else
        path.steps.forEach((step, i) => {
          if (!isText(step.stepper) || !isText(step.title)) errors.push(`${path.id}/passaggio ${i + 1}: titoli mancanti`);
          if (!Array.isArray(step.captions) || step.captions.length !== 3) errors.push(`${path.id}/passaggio ${i + 1}: servono 3 didascalie`);
          if (!(isText(step.text) || (step.text && isText(step.text.normal) && isText(step.text.hacker)))) {
            errors.push(`${path.id}/passaggio ${i + 1}: testo mancante`);
          }
        });
    });
  }
  const net = config.network;
  if (!net || !Array.isArray(net.nodes) || !Array.isArray(net.packets) || net.packets.length !== 4) {
    errors.push("rete mancante o senza 4 pacchetti");
  } else {
    const ids = new Set(net.nodes.map((n) => n.id));
    net.packets.forEach((p) => {
      if (!p.route.every((id) => ids.has(id))) errors.push(`pacchetto ${p.seq}: percorso con nodi inesistenti`);
    });
    if (!ids.has("N")) errors.push('manca il nodo "N" (gateway) su cui sta l\'hacker');
    if (errors.length === 0) {
      const model = buildNetworkModel(net);
      if (!model.packets.every((p) => p.route.includes("N"))) errors.push("tutti i pacchetti devono passare dal nodo N");
    }
  }
  // Linguaggio dell'app: nessun riferimento al simbolo dei dati né ai movimenti di regia.
  collectStrings({ ...config, network: null }).forEach((text) => {
    if (/tesserat/i.test(text) || /\bcamera\b/i.test(text)) errors.push(`testo con riferimenti non ammessi: "${text.slice(0, 40)}…"`);
  });
  return errors;
}
