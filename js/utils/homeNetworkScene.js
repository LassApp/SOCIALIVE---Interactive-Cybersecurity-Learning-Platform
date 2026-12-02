/**
 * homeNetworkScene.js
 * -----------------------------------------------------------------------
 * Scena SVG 4D dello scenario "La rete di casa": mappa della casa (provider,
 * modem-router con DHCP e NAT come MODULI, switch, dispositivi) con la
 * regione Internet sopra il provider. Profondità = prospettiva CSS 3D
 * applicata a un unico livello SVG (nessuna libreria 3D); i testi restano a
 * basso angolo (tilt ≤ 12°) per restare leggibili.
 *
 * Riuso (nessuna copia): il tesseratto è quello condiviso
 * (tesseract.js/tesseractView.js, stessa forma e stessi colori) e viene solo
 * ridimensionato con una trasformazione del gruppo; lo svgNode è quello di
 * svg.js. La scena NON conosce i copioni: espone elementi registrati per id
 * ("node:pc", "link:sw-pc", "chip:nat", ...) e lo stato di token/pacchetti,
 * che l'interprete (homeNetworkActions.js) anima.
 *
 * Due layout (largo/stretto) della stessa mappa: a stage stretto i
 * dispositivi stanno in una fila più compatta e il testo resta leggibile —
 * non è una semplice riduzione.
 *
 * Accessibilità: l'SVG ha un nome e una descrizione testuale; i componenti
 * sono marcati con data-component e resi interattivi dal renderer SOLO a
 * passaggio concluso (vedi homeNetworkRenderer.js).
 */

import { svgNode } from "./svg.js";
import { clearChildren } from "./dom.js";
import { createTesseractView, TESSERACT_SHAPE } from "./tesseractView.js";
import { idlePose, CANONICAL_POSE } from "./tesseract.js";
import { pointOf, camTarget } from "./homeNetworkModel.js";

const CLS = "sl-home-network__";

function text(cls, x, y, content, anchor) {
  const t = svgNode("text", { class: cls ? `${CLS}${cls}` : "", x, y });
  if (anchor) t.setAttribute("data-anchor", anchor);
  t.textContent = content;
  return t;
}

function buildIcon(network, kind, cx, cy, size) {
  const s = size / 24;
  const g = svgNode("g", { transform: `translate(${cx - 12 * s} ${cy - 12 * s}) scale(${s})`, class: `${CLS}ico` });
  network.icons[kind].forEach(([tag, attrs]) => g.appendChild(svgNode(tag, Object.fromEntries(Object.entries(attrs).map(([k, v]) => [k, String(v)])))));
  return g;
}

/**
 * @param {{ network: object, config: object, layoutKey: "wide"|"narrow" }} options
 * @returns scena con svg, registro elementi, livelli dinamici, token e pacchetti
 */
export function createScene({ network, config, layoutKey }) {
  const L = network.layouts[layoutKey];
  const wide = layoutKey === "wide";
  const pt = (id) => pointOf(network, layoutKey, id);
  const pkColors = network.packetColors.map((n) => `var(--sl-color-${n}-500)`);
  const els = new Map();
  const svg = svgNode("svg", { viewBox: `0 0 ${L.W} 1000`, class: `${CLS}svg`, role: "img", "aria-label": config.labels.stage });
  const reg = (id, el, parent) => { els.set(id, el); (parent || svg).appendChild(el); return el; };
  const nr = L.r;
  const P = L.panel;
  const ap = pt("ap");

  // Regioni: Internet (viola) sopra, rete locale (arancione) sotto.
  const region = (key, label, rcls, zcls) => {
    const [x, y, w, h] = L.region[key];
    const g = svgNode("g", {});
    g.appendChild(svgNode("rect", { x, y, width: w, height: h, rx: 28, class: `${CLS}region ${rcls}`.trim() }));
    const zone = text("zone", x + 18, y + (key === "net" ? 32 : 26), label, "start");
    if (zcls) zone.classList.add(zcls);
    g.appendChild(zone);
    return reg(`region:${key}`, g);
  };
  region("net", "INTERNET", "", "");
  region("lan", "RETE LOCALE (LAN)", `${CLS}region--lan`, `${CLS}zone--lan`);

  // Collegamenti Internet (anonimi) e di casa.
  network.netLinks.forEach(([a, b]) => {
    const A = pt(a), B = pt(b);
    reg(`link:net-${a}-${b}`, svgNode("line", { class: `${CLS}link ${CLS}link--net`, x1: A.x, y1: A.y, x2: B.x, y2: B.y }));
  });
  const apEdge = { x: ap.x, y: P.y + P.h }; // i collegamenti Wi-Fi partono dal bordo del riquadro del router
  network.links.forEach(([id, a, b, kind]) => {
    const A = a === "ap" ? apEdge : pt(a), B = pt(b);
    reg(`link:${id}`, svgNode("line", { class: `${CLS}link${kind === "wifi" ? ` ${CLS}link--wifi` : ""}`, x1: A.x, y1: A.y, x2: B.x, y2: B.y }));
  });

  // Riquadro del modem-router: DHCP e NAT sono suoi MODULI (chip con linee tratteggiate).
  const panel = svgNode("g", {});
  panel.appendChild(svgNode("rect", { x: P.x, y: P.y, width: P.w, height: P.h, rx: 22, class: `${CLS}panel` }));
  const title = text("panel-title", P.x + 16, P.y + 28, config.nodes.router.label, "start");
  panel.appendChild(title);
  reg("panel", panel);
  const rp = pt("router");
  ["dhcp", "nat"].forEach((k) => svg.appendChild(svgNode("line", { class: `${CLS}intern`, x1: rp.x, y1: rp.y, x2: pt(k).x, y2: pt(k).y })));
  [["dhcp", "cyan"], ["nat", "green"]].forEach(([k, tone]) => {
    const c = pt(k);
    const g = svgNode("g", { class: `${CLS}chip ${CLS}chip--${tone}`, "data-component": k });
    g.appendChild(svgNode("rect", { x: c.x - L.chipW / 2, y: c.y - 19, width: L.chipW, height: 38, rx: 19 }));
    const t = svgNode("text", { x: c.x, y: c.y + 1 });
    t.textContent = config.nodes[k].label;
    g.appendChild(t);
    reg(`chip:${k}`, g);
  });

  // Punto di accesso Wi-Fi del router.
  const apg = svgNode("g", { "data-component": "ap" });
  [8, 14, 20].forEach((r) => apg.appendChild(svgNode("path", { d: `M${ap.x - r * 0.7} ${ap.y - r * 0.7}A${r} ${r} 0 0 1 ${ap.x + r * 0.7} ${ap.y - r * 0.7}`, class: `${CLS}ico ${CLS}ico--wifi` })));
  apg.appendChild(svgNode("circle", { cx: ap.x, cy: ap.y, r: 2.5, class: `${CLS}ap-dot` }));
  apg.appendChild(svgNode("rect", { x: ap.x - 76, y: ap.y - 22, width: 112, height: 40, fill: "transparent" }));
  apg.appendChild(text("sub", ap.x - 30, ap.y + 6, "Wi-Fi", "end"));
  reg("ap", apg);

  // Nodo router + nodi della mappa.
  const rg = svgNode("g", { class: `${CLS}node ${CLS}node--white`, "data-component": "router" });
  rg.appendChild(svgNode("circle", { class: `${CLS}disc`, cx: rp.x, cy: rp.y, r: L.rr }));
  rg.appendChild(buildIcon(network, "router", rp.x, rp.y, L.rr * 1.3));
  reg("node:router", rg);
  network.nodes.forEach(([id, icon, tone, side]) => {
    const p = pt(id);
    const g = svgNode("g", { class: `${CLS}node ${CLS}node--${tone}`, "data-component": id });
    g.appendChild(svgNode("circle", { class: `${CLS}disc`, cx: p.x, cy: p.y, r: nr }));
    g.appendChild(buildIcon(network, icon, p.x, p.y, nr * 1.15));
    const nd = config.nodes[id];
    if (side === "below") { g.appendChild(text("lbl", p.x, p.y + nr + 26, nd.label)); g.appendChild(text("sub", p.x, p.y + nr + 46, nd.sub)); }
    else if (side === "right") { g.appendChild(text("lbl", p.x + nr + 14, p.y - 2, nd.label, "start")); g.appendChild(text("sub", p.x + nr + 14, p.y + 21, nd.sub, "start")); }
    else { g.appendChild(text("lbl", p.x - nr - 14, p.y - 16, nd.label, "end")); g.appendChild(text("sub", p.x - nr - 14, p.y + 6, nd.sub, "end")); }
    reg(`node:${id}`, g);
  });
  Object.keys(L.hops).forEach((h) => {
    const p = pt(h);
    const g = svgNode("g", { class: `${CLS}hop`, "data-component": "hop" });
    g.appendChild(svgNode("circle", { cx: p.x, cy: p.y, r: 15 }));
    reg(`hop:${h}`, g);
  });

  // Badge dinamici (indirizzi e stati) — partono nascosti.
  const badge = (id, x, y, anchor) => reg(`badge:${id}`, text("bd", x, y, "", anchor));
  ["pc", "printer", "tv", "phone"].forEach((id) => { const p = pt(id); badge(id, p.x, p.y + nr + (wide ? 68 : 52)); });
  badge("router", P.x + P.w - 16, P.y + 28, "end");
  badge("wanip", pt("provider").x + 22, 472, "start");
  els.forEach((e, id) => { if (id.startsWith("badge:")) e.style.opacity = 0; });

  // Etichette del percorso (passo "Il dato attraversa la WAN").
  const tag = (id, x, y, label) => {
    const g = svgNode("g", { class: `${CLS}tag` });
    const w = label.length * 9.4 + 22;
    g.appendChild(svgNode("rect", { x: x - w / 2, y: y - 18, width: w, height: 34, rx: 17 }));
    const t = svgNode("text", { x, y: y + 5 });
    t.textContent = label;
    g.appendChild(t);
    reg(`tag:${id}`, g);
    g.style.opacity = 0;
  };
  const [nx, ny, , nh] = L.region.net;
  tag("router", P.x + (wide ? 70 : 90), P.y - 26, config.tags.router);
  tag("provider", pt("provider").x - (wide ? 110 : 90), pt("provider").y, config.tags.provider);
  tag("net", nx + (wide ? 190 : 115), ny + nh - 22, config.tags.net);
  tag("server", pt("server").x - (wide ? 150 : 110), pt("server").y, config.tags.server);

  // Livelli dinamici: scie, messaggi, pacchetti, token.
  const trails = svgNode("g", {});
  const fx = svgNode("g", {});
  const pkLayer = svgNode("g", {});
  svg.append(trails, fx, pkLayer);
  const pk = [0, 1, 2, 3].map((i) => {
    const g = svgNode("g", { class: `${CLS}pkt` });
    g.appendChild(svgNode("circle", { r: 16, style: `stroke:${pkColors[i]}` }));
    g.appendChild(text("", 0, 1, String(i + 1)));
    pkLayer.appendChild(g);
    g.style.opacity = 0;
    return { g, x: 0, y: 0, vis: 0, ax: 0, ay: 0 };
  });
  const tokG = svgNode("g", { class: `${CLS}tok` });
  svg.appendChild(tokG);
  const tess = svgNode("g", { transform: `scale(${network.tokenScale})` });
  tokG.appendChild(tess);
  const view = createTesseractView({ parent: tess, colors: pkColors, shape: { ...TESSERACT_SHAPE, center: { x: 0, y: 0 } }, className: `${CLS}tok` });
  const label = svgNode("text", { class: `${CLS}tokl` });
  tokG.appendChild(label);
  tokG.style.opacity = 0;
  const tok = { x: 0, y: 0, vis: 0, explode: 0, alpha: [1, 1, 1, 1], lines: [], view, g: tokG, label };

  // Descrizione testuale della mappa per chi non vede la scena.
  const desc = svgNode("desc", {});
  desc.textContent = config.labels.stageDesc;
  svg.insertBefore(desc, svg.firstChild);

  return { svg, els, trails, fx, pk, tok, layoutKey, L, pt, pkColors, detach: TESSERACT_SHAPE.detach };
}

/** Testo del simbolo dei dati: sotto il simbolo, o sopra sulla riga dei dispositivi (per non coprirne i nomi). */
export function setTokenLines(scene, lines) {
  const t = scene.tok;
  t.lines = lines;
  clearChildren(t.label);
  lines.forEach((l, i) => {
    const s = svgNode("tspan", { x: 0, dy: i ? 21 : 0 });
    s.textContent = l;
    t.label.appendChild(s);
  });
}

export function drawToken(scene, now, reduced) {
  const t = scene.tok;
  if (!(t.vis > 0)) return;
  t.g.setAttribute("transform", `translate(${t.x.toFixed(1)} ${t.y.toFixed(1)})`);
  t.g.style.opacity = t.vis;
  t.label.setAttribute("y", t.y > 810 ? -48 - 21 * (t.lines.length - 1) : 52);
  t.view.render(reduced ? CANONICAL_POSE : idlePose(now), t.explode, t.alpha);
}

export function drawPacket(p) {
  p.g.setAttribute("transform", `translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})`);
  p.g.style.opacity = p.vis;
}

/**
 * Camera 4D: UNA trasformazione CSS (traslazione al centro dello stage, tilt,
 * zoom, traslazione sul punto guardato) sul contenitore dell'SVG; l'SVG ha
 * dimensione fissa "a tutta larghezza" e lo zoom è solo di composizione.
 */
export function applyCamera({ scene, camEl, stage, cam }) {
  if (!scene || !cam) return;
  const w = stage.clientWidth, h = stage.clientHeight;
  if (!w || !h) return;
  const k0 = w / scene.L.W;
  const z = w / cam.vw / k0;
  scene.svg.style.width = `${scene.L.W * k0}px`;
  scene.svg.style.height = `${1000 * k0}px`;
  camEl.style.transform = `translate(${w / 2}px, ${h / 2}px) rotateX(${cam.tilt}deg) scale(${z}) translate(${-cam.cx * k0}px, ${-cam.cy * k0}px)`;
}

export { camTarget };
