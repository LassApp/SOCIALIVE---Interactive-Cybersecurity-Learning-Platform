/**
 * homeNetworkModel.js
 * -----------------------------------------------------------------------
 * Parte PURA dello scenario "La rete di casa" (type "home-network"): nessun
 * DOM, solo funzioni su dati. Stessa separazione già usata da
 * cookieModel.js/httpCompareModel.js: il renderer orchestra, il modello
 * decide e valida.
 *
 * Contenuto:
 *   - validateHomeNetwork(): controlla coerenza tra config, topologia e
 *     copioni PRIMA di montare qualunque cosa (id esistenti, indirizzi solo
 *     in intervalli privati/di documentazione, MAC nell'intervallo di
 *     documentazione RFC 7042, nessun marchio reale, nessun termine
 *     interno nei testi visibili). Un errore di dati diventa un messaggio
 *     di fallback + console.error, non una scena rotta a metà.
 *   - expandIds(): espande i gruppi "@home"/"@net"/"@tags" dei copioni.
 *   - pointOf()/camTarget(): coordinate dei punti e della camera per
 *     layout largo/stretto (la mappa ha due layout, non una sola riduzione).
 *   - visibleFacts(): quali dati d'esempio mostra la finestra di un
 *     componente, in funzione del contesto e del passaggio concluso.
 *   - componentIdOf(): da un id di elemento della scena al componente.
 */

const ACTION_TYPES = new Set([
  "wait", "cam", "fade", "hide", "cls", "clearCls", "badge", "cap", "detail", "pulse", "ring",
  "tokShow", "tokHide", "tokLabel", "tokMove", "msg", "split", "pktGo", "pktMove", "merge", "seq",
]);

// Scritte "interne" che non devono mai comparire nel testo visibile (stessa regola degli altri scenari).
const FORBIDDEN_VISIBLE = /tesserat|instagram|netflix|facebook|youtube|tiktok|whatsapp|amazon|google/i;

/** Indirizzi ammessi: rete privata dell'esempio e intervalli riservati alla documentazione (RFC 5737). */
export function isAllowedIPv4(ip) {
  const [a, b, c] = ip.split(".").map(Number);
  if (ip === "255.255.255.0") return true;
  if (a === 192 && b === 168 && c === 1) return true; // 192.168.1.0/24 (privato, esempio)
  if (a === 203 && b === 0 && c === 113) return true; // TEST-NET-3
  if (a === 198 && b === 51 && c === 100) return true; // TEST-NET-2
  if (a === 192 && b === 0 && c === 2) return true; // TEST-NET-1
  return false;
}

/** MAC d'esempio: solo l'intervallo di documentazione 00-00-5E-00-53-xx (RFC 7042). */
export function isAllowedMac(mac) {
  return /^00-00-5E-00-53-[0-9A-F]{2}$/i.test(mac);
}

function collectStrings(value, out) {
  if (typeof value === "string") out.push(value);
  else if (Array.isArray(value)) value.forEach((v) => collectStrings(v, out));
  else if (value && typeof value === "object") Object.values(value).forEach((v) => collectStrings(v, out));
  return out;
}

/** Id di elemento usati da un elenco di azioni (per verificare che esistano nella scena). */
function idsInActions(list, out = []) {
  (list || []).forEach((item) => {
    if (Array.isArray(item)) return idsInActions(item, out);
    if (item.t === "seq") return idsInActions(item.list, out);
    ["ids"].forEach((k) => item[k] && out.push(...item[k]));
    if (item.links) item.links.forEach((l) => out.push(`link:${l}`));
    if (item.id && ["badge"].includes(item.t)) out.push(`badge:${item.id}`);
    if (item.id && item.t === "ring") out.push(item.id);
    if (item.at) out.push(`point:${item.at}`);
    if (item.path) item.path.forEach((p) => out.push(`point:${p}`));
    if (item.t === "cam") out.push(`cam:${item.to}`);
    if (item.t === "detail") out.push(`detail:${item.id}`);
    return undefined;
  });
  return out;
}

/** @returns {string[]} elenco di errori (vuoto = dati coerenti) */
export function validateHomeNetwork({ config, network, scripts }) {
  const errors = [];
  const err = (m) => errors.push(m);
  if (!config || !network || !Array.isArray(scripts)) return ["Dati dello scenario mancanti."];
  const layouts = Object.keys(network.layouts || {});
  if (!layouts.includes("wide") || !layouts.includes("narrow")) err("Servono i layout 'wide' e 'narrow'.");

  const known = new Set();
  const points = new Set();
  layouts.forEach((lk) => {
    const L = network.layouts[lk];
    Object.keys(L.pos).forEach((p) => points.add(p));
    Object.keys(L.hops).forEach((p) => points.add(p));
  });
  layouts.forEach((lk) => {
    const L = network.layouts[lk];
    [...Object.keys(L.pos), ...Object.keys(L.hops)].forEach((p) => {
      if (!points.has(p)) err(`Punto "${p}" mancante nel layout ${lk}.`);
    });
    Object.keys(network.layouts.wide.pos).forEach((p) => { if (!(p in L.pos)) err(`Posizione "${p}" mancante nel layout ${lk}.`); });
    Object.keys(network.layouts.wide.hops).forEach((p) => { if (!(p in L.hops)) err(`Nodo "${p}" mancante nel layout ${lk}.`); });
  });
  network.nodes.forEach(([id]) => known.add(`node:${id}`));
  ["node:router", "panel", "chip:dhcp", "chip:nat", "ap", "region:net", "region:lan"].forEach((i) => known.add(i));
  network.links.forEach(([id]) => known.add(`link:${id}`));
  network.netLinks.forEach(([a, b]) => known.add(`link:net-${a}-${b}`));
  Object.keys(network.layouts.wide.hops).forEach((h) => known.add(`hop:${h}`));
  Object.keys(config.tags || {}).forEach((t) => known.add(`tag:${t}`));
  ["out", "back"].forEach((dir) => {
    if (network.routes[dir].length !== 4) err(`Servono 4 percorsi "${dir}".`);
    network.routes[dir].flat().forEach((p) => { if (!points.has(p)) err(`Percorso "${dir}": punto "${p}" inesistente.`); });
  });
  network.netLinks.flat().forEach((p) => { if (!points.has(p)) err(`Collegamento Internet: punto "${p}" inesistente.`); });
  Object.entries(network.groups).forEach(([g, ids]) => ids.forEach((i) => { if (!known.has(i)) err(`Gruppo ${g}: elemento "${i}" inesistente.`); }));

  const cams = new Set(Object.keys(network.cams));
  if (!Array.isArray(config.contexts) || config.contexts.length !== scripts.length) err("Contesti e copioni non corrispondono.");
  scripts.forEach((script, ci) => {
    const ctx = (config.contexts || [])[ci] || { id: `#${ci}` };
    if (!Array.isArray(script.steps) || script.steps.length === 0) return err(`Contesto ${ctx.id}: nessun passaggio.`);
    const lists = [script.init, ...script.steps.map((s) => s.actions)];
    script.steps.forEach((s, si) => ["stepper", "title", "text"].forEach((k) => { if (!s[k]) err(`${ctx.id} passo ${si + 1}: manca "${k}".`); }));
    lists.forEach((list) => {
      const walk = (items) => (items || []).forEach((a) => {
        if (Array.isArray(a)) return walk(a);
        if (a.t === "seq") return walk(a.list);
        if (!ACTION_TYPES.has(a.t)) err(`${ctx.id}: azione sconosciuta "${a.t}".`);
        return undefined;
      });
      walk(list);
      idsInActions(list).forEach((raw) => {
        const [kind, id] = raw.split(/:(.+)/);
        if (raw.startsWith("@")) return void (network.groups[raw] || err(`${ctx.id}: gruppo "${raw}" inesistente.`));
        if (kind === "point") return void (points.has(id) || err(`${ctx.id}: punto "${id}" inesistente.`));
        if (kind === "cam") return void (cams.has(id) || err(`${ctx.id}: camera "${id}" inesistente.`));
        if (kind === "detail") return void (config.details[id] || err(`${ctx.id}: dettaglio "${id}" inesistente.`));
        if (kind === "badge") return void (["pc", "printer", "tv", "phone", "router", "wanip"].includes(id) || err(`${ctx.id}: badge "${id}" inesistente.`));
        return void (known.has(raw) || err(`${ctx.id}: elemento "${raw}" inesistente.`));
      });
    });
  });

  // Componenti cliccabili: ogni nodo della scena ha una scheda per la finestra di dialogo.
  const components = Object.keys(config.components || {});
  [...network.nodes.map(([id]) => id), "router", "dhcp", "nat", "ap", "hop"].forEach((id) => { if (!components.includes(id)) err(`Manca la scheda del componente "${id}".`); });

  // Indirizzi, MAC e testi visibili.
  const strings = collectStrings({ config, scripts }, []);
  strings.forEach((s) => {
    (s.match(/\b\d{1,3}(?:\.\d{1,3}){3}\b/g) || []).forEach((ip) => { if (!isAllowedIPv4(ip)) err(`Indirizzo non ammesso: ${ip}`); });
    (s.match(/\b[0-9A-F]{2}(?:-[0-9A-F]{2}){5}\b/gi) || []).forEach((mac) => { if (!isAllowedMac(mac)) err(`MAC non ammesso: ${mac}`); });
  });
  const visible = collectStrings({ ...config, details: undefined }, []).concat(collectStrings(scripts.map((s) => s.steps.map((st) => [st.title, st.text, st.note, st.stepper])), []));
  visible.forEach((s) => { if (FORBIDDEN_VISIBLE.test(s)) err(`Termine non ammesso nel testo visibile: "${s.slice(0, 40)}…"`); });
  return errors;
}

/** Espande i gruppi "@..." in elenchi di id. */
export function expandIds(ids, network) {
  return ids.flatMap((id) => (id[0] === "@" ? network.groups[id] || [] : [id]));
}

/** Coordinate di un punto (nodo, hop o pseudo-nodo come "ap") nel layout dato. */
export function pointOf(network, layoutKey, id) {
  const L = network.layouts[layoutKey];
  const p = L.pos[id] || L.hops[id];
  return { x: p[0], y: p[1] };
}

/** Layout scelto in base alla larghezza reale dello stage (non del viewport: la Sidebar ne ruba spazio). */
export function layoutForWidth(network, stageWidth) {
  return stageWidth > 0 && stageWidth < network.narrow.maxStageWidth ? "narrow" : "wide";
}

/** Camera nominata → { cx, cy, vw, tilt } per il layout dato (nello stretto: centro e larghezza ricalcolati). */
export function camTarget(network, key, layoutKey) {
  const [cx, cy, vw, tilt] = network.cams[key];
  if (layoutKey === "wide") return { cx, cy, vw, tilt };
  const n = network.narrow;
  return { cx: n.cx + (cx - 500) * n.xScale, cy, vw: vw * n.vwScale, tilt };
}

/** Dati d'esempio da mostrare per un componente, secondo contesto e passaggio concluso. */
export function visibleFacts(component, contextId, stepIndex) {
  return (component.facts || []).filter((f) => {
    if (f.ctx && !f.ctx.includes(contextId)) return false;
    const since = f.since && f.since[contextId];
    return since === undefined || stepIndex >= since;
  });
}

/** Da un id di elemento della scena (es. "node:pc", "chip:nat", "hop:a", "ap") al componente. */
export function componentIdOf(elementId) {
  if (elementId === "ap") return "ap";
  const [kind, id] = elementId.split(":");
  if (kind === "hop") return "hop";
  if (kind === "node" || kind === "chip") return id;
  return null;
}
