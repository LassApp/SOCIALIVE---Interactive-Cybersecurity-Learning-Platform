import { PAL, at, box, cook, ease, el, group, label, plane, put, sprite, tess, txt } from "./engine.js";
import { APPS, ITEMS, cellPos, kitchenShell, ram3d, ramPanel, room, scrDesk, setScreen } from "./models.js";
import { STEPS } from "./cpu.js";
import { RX } from "./hdd.js";

/* ===================== MOCKUP — percorso RAM (metafora: il bancone della cucina) ===================== */
export const MX = 1650; /* modulo RAM */
export const CAM_K = { x: 0, y: -50, z: -40, yaw: 0, pitch: 38, dist: 400 };
export const APP10 = [...APPS, { k: "fot", n: "Foto", g: "▣" }, { k: "map", n: "Mappe", g: "⌖" }, { k: "cal", n: "Agenda", g: "▦" }, { k: "not", n: "Note", g: "✎" }, { k: "doc", n: "Testi", g: "▤" }];
export const itemPos = (it) => ({ x: it.slot[0], y: -61 - (it.slot[2] || 0), z: -30 + it.slot[1] });
export function kitchenItems(c, R, placed) {
  R.items = ITEMS.map((it) => {
    const e = it.mk(); R.k.append(e); e.it = it;
    if (placed) put(e, itemPos(it)); else put(e, { x: it.slot[0], y: -72, z: -150, s: 0.02 });
    return e;
  });
}
export async function enterItem(c, e) {
  const p = itemPos(e.it);
  put(e, { x: p.x, y: -72, z: -150, s: 0.02, ry: 0, rz: 0 });
  c.go(e, { s: 1 }, 1);
  switch (e.it.enter) {
    case "roll": await c.mv(e, { y: -64, z: -80 }, 400); await c.mv(e, { x: p.x, y: p.y, z: p.z, ry: 540 }, 800, "ease-out"); break;
    case "drop": await c.mv(e, { x: p.x, y: -190, z: p.z }, 420, "ease-out"); await c.mv(e, { y: p.y }, 380, "ease-in"); break;
    case "swing": put(e, { rz: 80, x: p.x, y: -110, z: p.z - 20 }); await c.mv(e, { y: p.y, z: p.z, rz: 0 }, 800, "ease-out"); break;
    case "slide": put(e, { x: p.x + 200, y: p.y, z: p.z }); await c.mv(e, { x: p.x }, 700, "ease-out"); break;
    default: await c.mv(e, { x: (p.x + 0) / 2, y: -140, z: -100 }, 380, "ease-out"); await c.mv(e, { x: p.x, y: p.y, z: p.z }, 380, "ease-in");
  }
}
export function ramRoom(c, R, o = {}) {
  R.room = room(c, { x: RX }); setScreen(R.room, o.screen || scrDesk(true));
  R.mfloor = at(group([plane(380, 320, "var(--m-side)", -0.4)]), MX, 0, 0); c.add(R.mfloor);
  R.ram = ram3d(); at(R.ram, MX, 0, 0, { s: 1.8 }); c.add(R.ram);
}
export function tileIn(c, R, panel, idx, a, ms = 380) {
  const p = cellPos(panel, idx);
  const t = sprite(el("div", "", []), true); const box = el("span", "lbl sm", [txt(a.g + " " + a.n)]); t._i.append(box);
  const ts = tess(46); t._i.append(ts._i.firstChild);
  c.add(t, { x: MX + p.x, y: -120 + p.y - 120, z: 60, s: 0.02 }); c.go(t, { y: -120 + p.y + 0, s: 1 }, ms);
  panel.cells[idx].style.borderStyle = "solid"; panel.cells[idx].style.borderColor = "var(--m-gold)";
  return t;
}
STEPS.ram = [
  {
    title: "Il bancone si riempie",
    expl: [
      "Mentre cucina, il cuoco tiene sul bancone ciò che sta usando: olio, sale, padelle, utensili. Non li rimette nella credenza dopo ogni uso, perché averli a portata di mano rende il lavoro più rapido.",
      "La RAM (Random Access Memory, memoria ad accesso casuale) funziona così: contiene temporaneamente i programmi e i dati in uso in questo momento. L'accesso ai dati è molto rapido, per questo ciò che serve subito viene tenuto qui.",
    ],
    note: null,
    legend: [["Bancone", "RAM"], ["Oggetti sul bancone", "Programmi e dati in uso"], ["Slot del modulo", "Posti per le applicazioni"]],
    build(c) {
      c.S.setCam(CAM_K); const R = {}; R.k = kitchenShell(c, {}); R.cook = at(cook(1.8), 0, 0, -50); R.k.append(R.cook);
      kitchenItems(c, R, false); ramRoom(c, R); R.panel = null; return R;
    },
    beats: [
      { l: "Bancone vuoto", cap: "Un bancone completamente vuoto: il cuoco sta per preparare una pietanza.", f: async (c) => { c.lg(0); await c.wait(1600); } },
      { l: "Prende gli strumenti", cap: "Preleva dalla credenza ciò che gli serve e lo dispone sul bancone, un oggetto alla volta.", f: async (c, R) => {
        c.lg(1); for (const e of R.items) { await enterItem(c, e); await c.wait(120); } } },
      { l: "A portata di mano", cap: "Ciò che usa spesso resta a portata di mano invece di essere riposto ogni volta.", f: async (c, R) => {
        await c.mv(R.cook, { ry: 25 }, 300); await c.mv(R.cook, { ry: -25 }, 500); await c.mv(R.cook, { ry: 0 }, 300); await c.wait(900); } },
      { l: "Il bancone diventa RAM", cap: "Il bancone diventa un modulo RAM: ogni slot è lo spazio occupato da un programma in uso.", f: async (c, R) => {
        c.go(R.k, { s: 0.02 }, 1100, "ease-in"); await c.wait(1100); R.k.style.display = "none";
        await c.flash(250); c.S.setCam({ x: MX, y: -30, z: 0, yaw: 0, pitch: 34, dist: 500 }); c.unflash(); await c.wait(900);
        await c.cam({ x: MX, y: -90, z: 20, yaw: 0, pitch: 14, dist: 260 }, 1400);
        R.panel = ramPanel(5, 2, { cw: 92, ch: 64 }); const pw = group([R.panel]); c.add(pw, { x: MX, y: -120, z: 40, s: 0.02 }); R.pw = pw; c.go(pw, { s: 1 }, 700); c.lg(2); await c.wait(900); } },
      { l: "Applicazioni negli slot", cap: "Ogni applicazione in uso occupa una parte della RAM: musica, video, gioco, messaggi, browser.", f: async (c, R) => {
        R.tiles = []; c.go(R.ram, { y: 80 }, 1); for (let i = 0; i < 5; i++) { R.tiles.push(tileIn(c, R, R.panel, i, APPS[i])); await c.wait(550); } await c.wait(500); } },
      { l: "Dati delle applicazioni", cap: "I tesseratti sono i dati di ogni applicazione, tenuti subito a disposizione.", f: async (c, R) => { R.tiles.forEach((t) => c.go(t, { s: 1.12 }, 350)); await c.wait(500); R.tiles.forEach((t) => c.go(t, { s: 1 }, 350)); await c.wait(1100); } },
    ],
  },
  {
    title: "Il bancone non è infinito",
    expl: [
      "Il bancone ha uno spazio limitato. Quando il cuoco deve appoggiare una nuova padella e non c'è posto, deve spostare qualcosa che potrebbe servirgli di nuovo.",
      "Anche la RAM ha una capacità limitata. Quando è piena, il sistema operativo deve liberare spazio per i nuovi dati, spostando o rimuovendo quelli usati meno di recente. Questa gestione richiede tempo e può rallentare il computer.",
    ],
    note: "Non è automatico né inevitabile che un'applicazione venga chiusa: il sistema operativo sceglie come liberare spazio, ad esempio spostando dati usati meno di recente.",
    legend: [["Bancone pieno", "Slot tutti occupati"], ["Oggetto spostato", "Dati rimossi per fare spazio"], ["Lavoro più lento", "Possibile rallentamento"]],
    build(c) {
      c.S.setCam(CAM_K); const R = {}; R.k = kitchenShell(c, {}); R.cook = at(cook(1.8), 0, 0, -50); R.k.append(R.cook);
      kitchenItems(c, R, true);
      R.np = at(box(32, 5, 32, { c: PAL.ver }), 150, -88, 10); R.np.append(at(box(26, 3, 5, { c: "#2a2f3a" }), 28, -1, 0)); R.k.append(R.np);
      ramRoom(c, R); R.panel = ramPanel(5, 2, { cw: 92, ch: 64 }); R.pw = group([R.panel]); c.add(R.pw, { x: MX, y: -120, z: 40 }); c.go(R.ram, { y: 80 }, 1);
      R.tiles = APP10.map((a, i) => { const t = tileIn(c, R, R.panel, i, a, 1); return t; });
      return R;
    },
    beats: [
      { l: "Bancone pieno", cap: "Il bancone è completamente occupato e il cuoco ha in mano una nuova padella.", f: async (c) => { c.lg(0); await c.wait(1600); } },
      { l: "Non c'è posto", cap: "Cerca di posarla ma non c'è spazio: deve spostare qualcosa che potrebbe servirgli ancora.", f: async (c, R) => {
        for (let i = 0; i < 2; i++) { await c.mv(R.np, { x: 40, y: -110 }, 300); await c.mv(R.np, { x: 70 }, 300); } await c.mv(R.np, { x: 150, y: -88 }, 300);
        const m = R.items.find((e) => e.it.id === "mestolo"); R.m = m; c.lg(1);
        await c.mv(m, { x: 130, y: -120, z: -150 }, 800); } },
      { l: "Posa la padella", cap: "Con lo spazio liberato può posare la padella; se gli servirà di nuovo il mestolo, dovrà recuperarlo.", f: async (c, R) => {
        c.go(R.m, { y: -72, s: 0.02 }, 500); await c.mv(R.np, { x: 20, y: -63, z: -14 }, 900); await c.wait(500); } },
      { l: "Slot tutti occupati", cap: "Tutti gli slot sono occupati e sta per arrivare una nuova applicazione.", f: async (c, R) => {
        await c.flash(250); c.S.setCam({ x: MX, y: -100, z: 20, yaw: 0, pitch: 14, dist: 260 }); c.unflash();
        R.nt = sprite(el("span", "lbl hi", [txt("Nuova app: Editor foto")])); c.add(R.nt, { x: MX, y: -290, z: 40 }); await c.wait(1500); } },
      { l: "Il sistema fa spazio", cap: "Il sistema operativo deve recuperare spazio: sceglie quali dati spostare o liberare, in genere quelli usati meno di recente.", f: async (c, R) => {
        c.lg(1); const v = R.tiles[2]; c.go(v, { y: v._s.y - 10 }, 300); R.panel.cells[2].style.borderColor = PAL.ros;
        R.ex = label("Usato meno di recente", "sm"); c.add(R.ex, { x: MX + cellPos(R.panel, 2).x, y: -250, z: 50 }); await c.wait(1400); } },
      { l: "Dati sostituiti", cap: "I dati rimossi lasciano il modulo e quelli nuovi prendono il loro posto: nel frattempo il computer può rallentare.", f: async (c, R) => {
        const v = R.tiles[2]; c.go(v, { y: -330, s: 0.02 }, 900); await c.wait(900); R.ex.remove(); c.lg(2);
        const p = cellPos(R.panel, 2); c.go(R.nt, { x: MX + p.x, y: -120 + p.y, z: 50 }, 900); await c.wait(1000);
        const slow = label("⏳ Il computer può rallentare"); c.add(slow, { x: MX, y: -92, z: 60 }); await c.wait(1400); } },
    ],
  },
  {
    title: "Aumentare lo spazio disponibile",
    expl: [
      "Con un secondo bancone il cuoco ha più superficie di lavoro e può tenere a portata di mano più cose senza spostarne altre.",
      "Con più RAM il computer può mantenere disponibili più programmi e più dati contemporaneamente. La capacità si misura in gigabyte (GB), ad esempio 4, 8, 16 o 32 GB: più memoria riduce la necessità di liberare spazio.",
    ],
    note: "L'indicatore di capacità è schematico: non ogni gigabyte corrisponde a uno slot fisico.",
    legend: [["Secondo bancone", "Più RAM"], ["Più oggetti a portata di mano", "Più programmi e dati disponibili"]],
    build(c) {
      c.S.setCam(CAM_K); const R = {}; R.k = kitchenShell(c, {}); R.cook = at(cook(1.8), 0, 0, -50); R.k.append(R.cook);
      kitchenItems(c, R, true); R.b2 = at(box(300, 56, 80, { c: "var(--m-wood2)" }), 310, 0, -30, { s: 0.02 }); R.t2 = at(box(306, 5, 86, { c: "var(--m-wood)" }), 310, -56, -30, { s: 0.02 }); R.k.append(R.b2, R.t2);
      R.more = [["ciotola", 270, 8, "var(--m-white)", 24, 9], ["ciotolaB", 340, 10, PAL.inf, 24, 9], ["mattarello", 300, 20, "var(--m-wood)", 40, 6], ["scatola", 380, 0, PAL.amb, 20, 14]].map(([id, x, z, col, w, h]) => { const e = box(w, h, w > 30 ? 8 : w, { c: col }); R.k.append(e); put(e, { x, y: -150, z: -30 + z, s: 0.02 }); e.fin = { x, y: -61, z: -30 + z }; return e; });
      ramRoom(c, R); R.mfloor.style.display = "";
      return R;
    },
    beats: [
      { l: "Secondo bancone", cap: "Il cuoco aggiunge un secondo bancone: la superficie di lavoro raddoppia.", f: async (c, R) => {
        c.lg(0); await c.cam({ ...CAM_K, x: 150, dist: 520 }, 1000); c.go(R.b2, { s: 1 }, 900); c.go(R.t2, { s: 1 }, 900); await c.wait(1100); } },
      { l: "Più cose a disposizione", cap: "Può disporre nuovi utensili, ingredienti e contenitori: lavorare diventa più comodo.", f: async (c, R) => {
        c.lg(1); for (const e of R.more) { c.go(e, { s: 1 }, 1); await c.mv(e, { ...e.fin }, 600, "ease-in"); await c.wait(120); } await c.wait(600); } },
      ...[["2 GB", 2, 2, "2 GB: pochi programmi possono restare disponibili insieme."], ["4 GB", 3, 2, "4 GB: lo spazio raddoppia, qualche programma in più."], ["8 GB", 4, 2, "8 GB: più programmi e più dati in uso contemporaneamente."], ["16 GB", 4, 3, "16 GB: adatto a molte applicazioni aperte insieme."], ["32 GB", 6, 3, "32 GB: ancora più spazio per programmi e dati voluminosi."], ["64 GB", 8, 3, "64 GB: moltissimi programmi e dati disponibili nello stesso momento."]].map(([nm, cols, rows, cap], j) => ({
        l: nm, cap, f: async (c, R) => {
          if (j === 0) { R.k.style.display = "none"; await c.flash(250); c.S.setCam({ x: MX, y: -100, z: 20, yaw: 0, pitch: 14, dist: 260 }); c.unflash(); c.go(R.ram, { y: 80 }, 1); R.lab = label(""); c.add(R.lab, { x: MX, y: -60, z: 60 }); }
          if (R.pw) R.pw.remove(); R.tl && R.tl.forEach((t) => t.remove());
          const p = ramPanel(cols, rows, { cw: 92, ch: 64 }); R.panel = p; R.pw = group([p]); c.add(R.pw, { x: MX, y: -120, z: 40 });
          const used = Math.max(1, Math.round(cols * rows * 0.7)); R.tl = [];
          R.lab.firstChild.firstChild.textContent = "RAM: " + nm + "  " + "█".repeat(j + 1) + "░".repeat(5 - j);
          await c.cam({ x: MX, y: -110, z: 20, yaw: 0, pitch: 14, dist: 200 + cols * 55 }, 600);
          for (let i = 0; i < used; i++) { R.tl.push(tileIn(c, R, p, i, APP10[i % 10], 200)); await c.wait(80); }
          await c.wait(900);
        },
      })),
    ],
  },
  {
    title: "Quando il computer si spegne",
    expl: [
      "A fine lavoro il cuoco riordina tutto e il bancone torna vuoto: ciò che teneva a portata di mano non rimane lì.",
      "La RAM è una memoria volatile: per conservare le informazioni ha bisogno di alimentazione elettrica. Quando il computer si spegne, i dati che conteneva vanno persi.",
    ],
    note: null,
    legend: [["Bancone libero", "RAM vuota"], ["Computer spento", "Dati temporanei persi"]],
    build(c) {
      c.S.setCam(CAM_K); const R = {}; R.k = kitchenShell(c, {}); R.cook = at(cook(1.8), 0, 0, -50); R.k.append(R.cook); kitchenItems(c, R, true);
      ramRoom(c, R); c.go(R.ram, { y: 80 }, 1); R.panel = ramPanel(5, 2, { cw: 92, ch: 64 }); R.pw = group([R.panel]); c.add(R.pw, { x: MX, y: -120, z: 40 });
      R.tiles = APP10.map((a, i) => tileIn(c, R, R.panel, i, a, 1)); return R;
    },
    beats: [
      { l: "Riordina", cap: "Il cuoco finisce e comincia a riporre ogni cosa.", f: async (c, R) => {
        c.lg(0); for (const e of R.items.slice(0, 6)) { await c.mv(e, { y: -72, z: -150 }, 350); c.go(e, { s: 0.02 }, 100); } } },
      { l: "Bancone vuoto", cap: "Alla fine il bancone è completamente vuoto.", f: async (c, R) => { for (const e of R.items.slice(6)) { await c.mv(e, { y: -72, z: -150 }, 300); c.go(e, { s: 0.02 }, 100); } await c.wait(900); } },
      { l: "Computer acceso", cap: "Mentre il computer è acceso, ogni slot contiene i dati in uso.", f: async (c, R) => {
        R.k.style.display = "none"; await c.flash(250); c.S.setCam({ x: MX, y: -100, z: 20, yaw: 0, pitch: 14, dist: 260 }); c.unflash(); await c.wait(1300); } },
      { l: "Si spegne", cap: "Il computer si spegne: la RAM non è più alimentata.", f: async (c, R) => {
        c.lg(1); const l = label("Alimentazione: SPENTO", "hi"); c.add(l, { x: MX, y: -60, z: 60 }); R.pl = l; await c.wait(1100); } },
      { l: "Slot che si svuotano", cap: "Gli slot si svuotano: i dati temporanei scompaiono.", f: async (c, R) => {
        for (let i = 9; i >= 0; i--) { c.go(R.tiles[i], { s: 0.02 }, 400); R.panel.cells[i].style.borderStyle = "dashed"; R.panel.cells[i].style.borderColor = "#5d6b83"; await c.wait(280); } } },
      { l: "RAM vuota", cap: "La RAM è completamente vuota: è una memoria volatile.", f: async (c, R) => { await c.wait(1600); } },
    ],
  },
];
