/**
 * displayScene.js
 * -----------------------------------------------------------------------
 * Costruttori delle scene SVG dei percorsi "Proporzioni" e "I pollici"
 * (vista FRONTALE ortogonale: segmenti di uguale lunghezza sono
 * realmente uguali; la camera 3D serve solo a entrare/uscire dalla
 * scena, mai per misurare). Funzioni pure che restituiscono stringhe SVG
 * a partire da numeri e da testi presi dai dati: ogni testo interpolato
 * passa da esc(). Nessuna dipendenza da servizi o dal renderer.
 *
 * L'immagine di riferimento (la spiaggia) è un <symbol id="sl-dp-beach">
 * iniettato una sola volta dal renderer: qui è solo referenziato con
 * <use>, ritagliato (slice) mai deformato.
 *
 * Colori della scocca: variabili CSS --dp-bez/--dp-back/--dp-scr, definite
 * in display-pixels.css (con valori dedicati al tema scuro).
 */

export const SYMBOL_ID = "sl-dp-beach";
const ESC = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
export const esc = (text) => String(text).replace(/[&<>"']/g, (c) => ESC[c]);
const n = (v) => Number(v.toFixed(3));

/** Gruppo cliccabile (apre la finestra informativa) con nome accessibile. */
export function hot(deviceId, ariaLabel, inner) {
  return `<g class="sl-display__hot" data-device="${esc(deviceId)}" role="button" tabindex="0" aria-label="${esc(ariaLabel)}">${inner}</g>`;
}

/** Spiaggia dentro un rettangolo: viewBox = ritaglio, slice = nessuna deformazione. */
export function beachImage(x, y, w, h, crop, beach) {
  return `<svg x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" viewBox="${crop.x0} 0 ${crop.w} ${beach.height}" preserveAspectRatio="xMidYMid slice"><use href="#${SYMBOL_ID}" width="${beach.width}" height="${beach.height}"/></svg>`;
}

export const body = (x, W, H, r = 4) =>
  `<rect x="${n(x - 4)}" y="-4" width="${n(W + 8)}" height="${H + 8}" rx="${r}" fill="var(--dp-bez)"/><rect x="${n(x)}" y="0" width="${n(W)}" height="${H}" rx="1" fill="var(--dp-scr)"/>`;

export const stand = (x, W, H) =>
  `<rect x="${n(x + W / 2 - 4)}" y="${H + 4}" width="8" height="12" fill="var(--dp-bez)"/><rect x="${n(x + W / 2 - 20)}" y="${H + 16}" width="40" height="4" rx="2" fill="var(--dp-bez)"/>`;

/** Linee tratteggiate di altezza comune (0 e H) con etichetta verticale. */
export const heightRef = (x1, x2, H, label) =>
  `<path class="sl-display__ref" d="M${n(x1)} 0H${n(x2)}M${n(x1)} ${H}H${n(x2)}"/><text class="sl-display__sm" transform="translate(${n(x1 - 3)} ${H / 2}) rotate(-90)">${esc(label)}</text>`;

/** Segmenti identici: lungo (lato superiore) e corto (lato destro), con numeri. */
export function segments(W, H, a, b, kLong, kShort) {
  const u = W / a;
  let s = "";
  for (let i = 0; i < kLong; i += 1) {
    s += `<rect class="sl-display__sg sl-display__s${i % 2}" x="${n(i * u)}" y="-20" width="${n(u)}" height="8"/><text class="sl-display__st" x="${n(i * u + u / 2)}" y="-23">${i + 1}</text>`;
  }
  for (let j = 0; j < kShort; j += 1) {
    s += `<rect class="sl-display__sg sl-display__s${j % 2}" x="${n(W + 9)}" y="${n(j * u)}" width="8" height="${n(u)}"/><text class="sl-display__st" x="${n(W + 22)}" y="${n(j * u + u / 2 + 1.6)}">${j + 1}</text>`;
  }
  return s;
}

/** Contenitore con camera 3D (strati posteriori = spessore del monitor). */
export function createRig(host, viewBox, label, depth = true) {
  const backs = depth
    ? [3, 2, 1].map((k) => `<svg class="sl-display__back" style="transform:translateZ(${-k * 7}px)" viewBox="${viewBox}" aria-hidden="true"></svg>`).join("")
    : "";
  host.innerHTML = `<div class="sl-display__persp"><div class="sl-display__cam">${backs}<svg class="sl-display__front" viewBox="${viewBox}" role="img" aria-label="${esc(label)}"></svg></div></div>`;
  const q = (s) => host.querySelector(s);
  return { cam: q(".sl-display__cam"), front: q(".sl-display__front"), backs: [...host.querySelectorAll(".sl-display__back")] };
}

export function setBacks(rig, W, H, rx = 4, x = 0) {
  rig.backs.forEach((s) => { s.innerHTML = `<rect x="${n(x - 4)}" y="-4" width="${n(W + 8)}" height="${H + 8}" rx="${rx}" fill="var(--dp-back)"/>`; });
}

export function camTo(rig, rotY, rotX, rotZ, ms, factor) {
  rig.cam.style.transition = ms ? `transform ${ms * factor}ms var(--sl-ease-standard)` : "none";
  rig.cam.style.transform = `rotateY(${rotY}deg) rotateX(${rotX}deg) rotateZ(${rotZ}deg)`;
}

/* ---- Percorso 1: monitor singolo e confronti ---------------------------- */

export const VIEWBOX_RATIO = "-24 -34 262 166";

/** Monitor a:b alla larghezza W, con spiaggia e segmenti parziali. */
export function drawRatioMonitor(rig, { W, H, a, b, kLong, kShort, beach, labels, ariaLabel }) {
  const crop = beach.variants.master;
  rig.front.innerHTML =
    heightRef(-14, W + 30, H, fillLabel(labels.heightRef, { h: H })) +
    hot(`ratio|${a}:${b}`, ariaLabel, body(0, W, H) + beachImage(0, 0, W, H, crop, beach) + stand(0, W, H)) +
    segments(W, H, a, b, kLong, kShort) +
    `<text class="sl-display__lb" x="${n(W / 2)}" y="${H + 36}">${esc(`${Math.round(W * 10) / 10} × ${H} ${labels.units}`.replace(".", ","))}</text>`;
  setBacks(rig, W, H);
}
const fillLabel = (t, v) => String(t).replace(/\{(\w+)\}/g, (_, k) => v[k]);

/** Schermo con immagine che si adatta: crop (con ghost e linee di taglio), bars o exact. */
function screenWithImage(x, W, H, image, p, plain, beach) {
  if (image.w >= W) {
    let s = beachImage(x, 0, W, H, image, beach);
    if (!plain && image.w > W) {
      s = beachImage(x - (image.w - W) / 2, 0, image.w, H, image, beach).replace("<svg ", `<svg opacity="${n(0.3 * (1 - 0.5 * p))}" `) + s +
        `<path class="sl-display__cut" d="M${n(x)} -6V${H + 6}M${n(x + W)} -6V${H + 6}"/>`;
    }
    return s;
  }
  const ix = x + (W - image.w) / 2;
  const bar = (bx) => `<rect x="${n(bx)}" y="0" width="${n((W - image.w) / 2)}" height="${H}" fill="#000" opacity="${n(p)}"/>`;
  return beachImage(ix, 0, image.w, H, image, beach) + bar(x) + bar(ix + image.w);
}

/** Più monitor affiancati, stessa altezza di riferimento, stessa immagine. */
export function drawCompare(rig, mons, p, { H, GAP = 16, beach, labels }) {
  let x = 0;
  let s = "";
  const total = mons.reduce((t, m) => t + m.W + GAP, -GAP);
  mons.forEach((m) => {
    s += hot(`ratio|${m.id}`, fillLabel(labels.openAria, { name: m.label }), body(x, m.W, H) + stand(x, m.W, H) + screenWithImage(x, m.W, H, m.image, p, m.plain, beach)) +
      `<text class="sl-display__lb" x="${n(x + m.W / 2)}" y="${H + 36}">${esc(m.label)}</text>`;
    x += m.W + GAP;
  });
  rig.front.setAttribute("viewBox", `-24 -14 ${n(total + 48)} 150`);
  rig.front.innerHTML = heightRef(-14, total + 14, H, fillLabel(labels.heightRef, { h: H })) + s;
}

/** Smartphone: contenuto (immagine+etichetta) ruotato di -theta e scalato, ritagliato dallo schermo. */
export function drawPhone(rig, { W, H, theta, kLong, kShort, label, beach, labels, ariaLabel }) {
  const s = 1 + (0.5 - 1) * (theta / 90);
  const crop = beach.variants.phone;
  rig.front.innerHTML =
    `<defs><clipPath id="sl-dp-phone-clip"><rect x="0" y="0" width="${W}" height="${H}"/></clipPath></defs>` +
    hot("ratio|18:9", ariaLabel,
      body(0, W, H, 12) +
      `<g clip-path="url(#sl-dp-phone-clip)"><rect width="${W}" height="${H}" fill="#000"/><g transform="translate(${W / 2} ${H / 2}) rotate(${n(-theta)}) scale(${n(s)}) translate(${-W / 2} ${-H / 2})">${beachImage(0, 0, W, H, crop, beach)}<text class="sl-display__big" x="${W / 2}" y="${H / 2 + 7}">${esc(label)}</text></g></g>`) +
    segments(W, H, 18, 9, kLong, kShort);
  setBacks(rig, W, H, 12);
  rig.cam.style.transition = "none";
  rig.cam.style.transform = `rotateZ(${n(theta)}deg)`;
}

/* ---- Percorso 3: scene in pollici ---------------------------------------- */

/**
 * items: [{ w, h, x, diag, label, kind, segs? }] in pollici. Il pavimento è
 * a y=100, la scrivania/mobile a 30″ da terra; la persona (personCm) è alta
 * in scala. vbW fisso = camera fissa; cx = centro orizzontale della vista.
 */
export function inchScene(items, vbW, cx, opts) {
  const { beach, personInches, label, personOpacity = 0, personLabel, openAria } = opts;
  const vbH = vbW * 0.56;
  const x0 = cx - vbW / 2;
  const y0 = Math.min(100 - vbH, 70 - vbH * 0.62);
  const sc = vbW / 260;
  const line = (a, b, c, d, col, wd) => `<line x1="${n(a)}" y1="${n(b)}" x2="${n(c)}" y2="${n(d)}" stroke="${col}" stroke-width="${n(sc * wd)}"/>`;
  let s = `<rect x="${n(x0 - 5)}" y="70" width="${n(vbW + 10)}" height="${n(2 * sc + 0.6)}" fill="var(--sl-color-border-strong)"/><rect x="${n(x0 - 5)}" y="100" width="${n(vbW + 10)}" height="${n(sc * 2)}" fill="var(--sl-color-border-subtle)"/>`;
  if (personOpacity) {
    const px = x0 + vbW * 0.1;
    s += `<g opacity="${personOpacity}"><circle cx="${n(px)}" cy="${n(100 - personInches + 5)}" r="5" fill="var(--sl-color-text-secondary)"/><rect x="${n(px - 6)}" y="${n(100 - personInches + 11)}" width="12" height="${n(personInches - 11)}" rx="4" fill="var(--sl-color-text-secondary)"/><text style="font-size:${n(sc * 7)}px" x="${n(px)}" y="${n(100 - personInches - 3)}" text-anchor="middle">${esc(personLabel)}</text></g>`;
  }
  items.forEach((it) => {
    const x = it.x - it.w / 2;
    const y = 70 - it.h;
    let g = `<rect x="${n(x - sc * 1.6)}" y="${n(y - sc * 1.6)}" width="${n(it.w + sc * 3.2)}" height="${n(it.h + sc * 3.2)}" rx="${n(sc * 3)}" fill="var(--dp-bez)"/><rect x="${n(x)}" y="${n(y)}" width="${n(it.w)}" height="${n(it.h)}" fill="var(--dp-scr)"/>`;
    g += beachImage(x, y, it.w, it.h, beach.variants.master, beach);
    if (it.segs) {
      const ux = it.w / it.diag;
      const uy = it.h / it.diag;
      for (let i = 0; i < it.segs; i += 1) {
        const [a, b, c, d] = [x + i * ux, y + i * uy, x + (i + 1) * ux, y + (i + 1) * uy];
        g += line(a, b, c, d, "#fff", 5) + line(a, b, c, d, i % 2 ? "var(--sl-color-warning-500)" : "var(--sl-color-primary-600)", 3);
      }
    } else {
      g += line(x, y, x + it.w, y + it.h, "#fff", 5) + line(x, y, x + it.w, y + it.h, "var(--sl-color-primary-600)", 3);
    }
    g += `<text style="font-size:${n(sc * 9)}px;font-weight:700" x="${n(it.x)}" y="${n(y + it.h + sc * 14)}" text-anchor="middle">${esc(it.label)}</text>`;
    s += hot(`size|${it.kind || "monitor"}|${it.diag}`, openAria.replace("{name}", it.label), g);
  });
  return `<svg class="sl-display__svg" viewBox="${n(x0)} ${n(y0)} ${n(vbW)} ${n(vbH)}" role="img" aria-label="${esc(label)}">${s}</svg>`;
}
