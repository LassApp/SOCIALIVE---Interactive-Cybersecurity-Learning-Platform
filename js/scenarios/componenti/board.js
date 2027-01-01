import { at, box, ease, group, label, plane, put, tess, vigile } from "./engine.js";
import { MB, coreOn, cpu3d, ecu3d, fwChip, hdd3d, mb3d, miniCross, miniKitchen, miniWh, ramMod, trk } from "./models.js";
import { STEPS, morph } from "./cpu.js";

/* ===================== MOCKUP — percorso SCHEDA MADRE (metafora: la pianta della città) ===================== */
export const CAM_MB = { x: 40, y: -10, z: 20, yaw: 0, pitch: 52, dist: 430 };
export const CAM_MBZ = (x, z, d = 340) => ({ x, y: -10, z, yaw: 0, pitch: 52, dist: d });
export const YT = -22; /* quota dei tesseratti sulle piste */

/** un tesseratto percorre una spezzata [[x,z],...] sopra le piste */
export async function flow(c, pts, o = {}) {
  const t = tess(o.size || 36, o.badge ? { badge: o.badge } : {});
  c.add(t, { x: pts[0][0], y: YT, z: pts[0][1], s: 0.02 });
  c.go(t, { s: 1 }, 200); await c.wait(220);
  await c.path(t, pts.slice(1).map(([x, z]) => [x, YT, z]), o.ms || 450, "ease-in-out");
  if (o.keep) return t;
  c.go(t, { s: 0.02 }, 250); await c.wait(260); t.remove();
  return t;
}
export const P = { // percorsi (x,z) sopra le piste
  bus: [[-45, -47], [40, -47]],
  fw: [[-100, 108], [-100, 30]],
  hd: [[340, 125], [153, 125], [-55, 125], [-55, 30]],
};
export const rev = (a) => a.slice().reverse();
/** componenti già inseriti negli step precedenti */
export function mbParts(c, R, upTo) {
  R.mb = mb3d(); c.add(R.mb);
  if (upTo >= 2) { R.cpu = cpu3d(110); at(R.cpu, MB.cpu.x, -10, MB.cpu.z); c.add(R.cpu); }
  if (upTo >= 3) { R.mods = MB.ram.map((p) => { const m = ramMod(); at(m, p.x, -12, p.z); c.add(m); return m; }); }
  if (upTo >= 4) { R.fw = fwChip(); at(R.fw, MB.fw.x, -6, MB.fw.z); c.add(R.fw); }
  return R;
}
export const mbLabel = (c, t, x, z, y = -52, cls = "hi") => c.add(label(t, cls), { x, y, z });

STEPS.mobo = [
  {
    title: "La pianta della città diventa scheda madre",
    expl: [
      "Una città ha una pianta: le strade collegano i quartieri e ogni edificio ha un posto prestabilito. Anche un computer ha bisogno di un'infrastruttura simile, per far comunicare i suoi componenti.",
      "La scheda madre (motherboard) è la scheda elettronica principale del computer: offre a ogni componente un alloggiamento (socket, slot, connettori) e le piste di rame che li collegano tra loro.",
    ],
    note: "Semplificazione didattica: nella realtà le piste sono sottilissime, distribuite su più strati della scheda, e la scheda ospita anche altri circuiti (chipset, porte, alimentazione) che qui non sono mostrati.",
    legend: [["Pianta della città", "Scheda madre"], ["Strade", "Piste di rame (bus)"], ["Posti prestabiliti per gli edifici", "Socket, slot e connettori"]],
    build(c) {
      c.S.setCam(CAM_MB);
      const R = {};
      R.mb = mb3d(); c.add(R.mb, { s: 0.02 });
      R.city = c.add(group(), { x: 0, z: 0 });
      R.city.append(at(plane(540, 400, "#d9d0b8", 0), 0, 0, 0));
      const road = "#59606e";
      R.roads = [trk(-45, -47, 40, -47, 56, road, -0.4), trk(-100, 25, -100, 110, 30, road, -0.4), trk(-55, 25, -55, 125, 24, road, -0.4), trk(-55, 125, 153, 125, 24, road, -0.4)];
      R.plots = [[MB.cpu.x, MB.cpu.z, 118, 118, "Incrocio"], [115, -47, 170, 70, "Cucina"], [MB.fw.x, MB.fw.z, 78, 56, "Centralina"], [MB.sata.x, MB.sata.z, 44, 28, "Uscita verso il magazzino"]]
        .map(([x, z, w, d, t]) => { const p = at(box(w, 1, d, { c: "#b9a97a" }), x, -0.2, z); const l = label(t, "sm"); at(l, x, -14, z); return [p, l]; });
      R.city.append(...R.roads, ...R.plots.flat());
      return R;
    },
    beats: [
      { l: "La pianta", cap: "Una città ha una pianta: le strade collegano i quartieri e ogni edificio ha un posto prestabilito.", f: async (c) => { c.lg(0); await c.wait(1800); } },
      { l: "Le strade", cap: "Senza strade gli edifici resterebbero isolati: le strade permettono di spostarsi da un quartiere all'altro.", f: async (c, R) => {
        c.lg(1); R.roads.forEach((r) => r.classList.add("glow")); await c.wait(1700); R.roads.forEach((r) => r.classList.remove("glow")); } },
      { l: "Diventa scheda madre", cap: "La pianta si trasforma: ora stiamo guardando la scheda madre di un computer.", f: async (c, R) => {
        c.lg(2); await morph(c, R.city, R.mb, 1400, R.mb); await c.wait(400); } },
      { l: "Le piste", cap: "Queste linee sottili sono le piste di rame: come strade, portano i segnali da un punto all'altro della scheda.", f: async (c, R) => {
        R.mb.tracks.forEach((t) => t.classList.add("glow")); await c.wait(2000); R.mb.tracks.forEach((t) => t.classList.remove("glow")); } },
      { l: "Gli alloggiamenti", cap: "Dove c'erano gli edifici ora ci sono socket e slot: ogni componente ha il suo posto.", f: async (c, R) => {
        R.mb.tracks.forEach((t) => t.classList.add("glow"));
        R.lb = [mbLabel(c, "Socket CPU", MB.cpu.x, MB.cpu.z, -44), mbLabel(c, "Slot RAM", 115, -108, -30), mbLabel(c, "Chip del firmware", MB.fw.x, MB.fw.z + 36, -24), mbLabel(c, "Connettore dischi (SATA)", MB.sata.x + 10, MB.sata.z + 30, -24)];
        await c.wait(2200); R.mb.tracks.forEach((t) => t.classList.remove("glow")); } },
    ],
  },
  {
    title: "La CPU nel suo socket",
    expl: [
      "Il socket è l'alloggiamento della CPU: un telaio con una grande quantità di contatti elettrici, uno per ogni collegamento con la scheda madre.",
      "Una volta inserita, la CPU riceve l'alimentazione e può scambiare segnali con il resto della scheda attraverso le piste che partono dal socket.",
    ],
    note: "Semplificazione didattica: nella realtà i contatti del socket sono centinaia; qui sono rappresentati dalle linee dorate sulla CPU.",
    legend: [["Incrocio", "Socket della CPU"], ["Vigile", "CPU"], ["Strade che partono dall'incrocio", "Piste verso gli altri alloggiamenti"]],
    build(c) {
      c.S.setCam(CAM_MBZ(-40, 10, 340));
      const R = {}; mbParts(c, R, 1);
      R.mini = at(miniCross(), MB.cpu.x, -10, MB.cpu.z); c.add(R.mini);
      R.cpu = cpu3d(110); at(R.cpu, MB.cpu.x, -110, MB.cpu.z, { s: 0.02 }); c.add(R.cpu);
      return R;
    },
    beats: [
      { l: "Il posto dell'incrocio", cap: "Nella pianta, l'incrocio è il punto in cui il vigile coordina tutto il traffico: sulla scheda è il socket.", f: async (c, R) => {
        c.lg(0); R.l1 = mbLabel(c, "Socket CPU", MB.cpu.x, MB.cpu.z, -60); await c.wait(1800); } },
      { l: "Il vigile diventa CPU", cap: "Il vigile diventa la CPU, che si inserisce nel socket: i contatti elettrici la collegano alla scheda.", f: async (c, R) => {
        c.lg(1); R.l1.remove(); await morph(c, R.mini, R.cpu, 1000, R.cpu); c.go(R.cpu, { y: -10 }, 1100, "ease-in"); await c.wait(1300); c.ring(R.cpu); await c.wait(500); } },
      { l: "Le piste della CPU", cap: "Dalla CPU partono le piste verso gli altri alloggiamenti: sono ancora vuoti, i dati non hanno dove andare.", f: async (c, R) => {
        c.lg(2); R.mb.tracks.slice(0, 6).forEach((t) => t.classList.add("glow")); await c.wait(900);
        await Promise.all([flow(c, [[-45, -47], [40, -47]], { size: 46 }), flow(c, [[-100, 30], [-100, 104]], { size: 46 })]);
        R.mb.tracks.forEach((t) => t.classList.remove("glow")); await c.wait(300); } },
    ],
  },
  {
    title: "La RAM negli slot",
    expl: [
      "Gli slot RAM sono alloggiamenti lunghi e stretti, posti vicino alla CPU: i moduli di memoria si inseriscono a pressione e i contatti dorati si collegano alle piste.",
      "La vicinanza alla CPU e le piste dedicate rendono molto rapido lo scambio di dati. Ogni slot libero permette di aggiungere un modulo e quindi di aumentare la RAM.",
    ],
    note: null,
    legend: [["Cucina", "Slot RAM"], ["Bancone", "Modulo RAM"], ["Strada verso l'incrocio", "Piste tra RAM e CPU"], ["Secondo bancone", "Secondo modulo: più RAM"]],
    build(c) {
      c.S.setCam(CAM_MBZ(40, 0, 380));
      const R = {}; mbParts(c, R, 2);
      R.mini = at(miniKitchen(), 115, -6, -47, { ry: 90 }); c.add(R.mini);
      R.mods = MB.ram.map((p, i) => { const m = ramMod(); at(m, p.x, -110, p.z, { s: 0.02 }); c.add(m); return m; });
      return R;
    },
    beats: [
      { l: "Il posto della cucina", cap: "Accanto all'incrocio c'è la cucina: il bancone tiene a portata di mano ciò che serve subito.", f: async (c, R) => {
        c.lg(0); R.l1 = mbLabel(c, "Slot RAM", 115, -108, -30); await c.wait(1800); } },
      { l: "Il bancone diventa RAM", cap: "Il bancone diventa un modulo RAM, che si inserisce nello slot accanto alla CPU.", f: async (c, R) => {
        c.lg(1); R.l1.remove(); c.go(R.mini, { s: 0.02 }, 1000); c.go(R.mods[0], { s: 1 }, 1000); c.ring(R.mods[0]); await c.wait(1000); c.go(R.mods[0], { y: -12 }, 1000, "ease-in"); await c.wait(1200); c.ring(R.mods[0]); await c.wait(400); } },
      { l: "Scambio di dati", cap: "Tra CPU e RAM corrono piste molto veloci: la CPU legge e scrive di continuo i dati dei programmi in uso.", f: async (c, R) => {
        c.lg(2); R.mb.bus.forEach((t) => t.classList.add("glow"));
        await Promise.all([flow(c, [[-45, -70], [40, -70]], { size: 46, badge: "▶" }), flow(c, [[40, -25], [-45, -25]], { size: 46, badge: "♪" })]);
        await c.wait(300); R.mb.bus.forEach((t) => t.classList.remove("glow")); } },
      { l: "Un secondo modulo", cap: "Gli slot sono più d'uno: inserendo un altro modulo la capacità della RAM aumenta.", f: async (c, R) => {
        c.lg(3); c.go(R.mods[1], { s: 1 }, 400); await c.mv(R.mods[1], { y: -12 }, 1100, "ease-in"); c.ring(R.mods[1]); await c.wait(900); } },
    ],
  },
  {
    title: "Il firmware sulla scheda",
    expl: [
      "Il firmware è l'insieme di istruzioni di base che servono ad avviare il computer. È memorizzato in un chip (ROM / Flash) montato sulla scheda madre, che mantiene i dati anche senza corrente.",
      "All'accensione la CPU legge da questo chip le prime istruzioni da eseguire: da lì comincia l'avvio del computer.",
    ],
    note: "Semplificazione didattica: il chip del firmware è collegato alla CPU tramite i circuiti della scheda madre; qui il collegamento è mostrato come una pista diretta.",
    legend: [["Centralina", "Chip del firmware (ROM / Flash)"], ["Istruzioni già scritte", "Firmware"], ["Strada verso l'incrocio", "Piste tra firmware e CPU"]],
    build(c) {
      c.S.setCam(CAM_MBZ(-70, 70, 330));
      const R = {}; mbParts(c, R, 3);
      R.mini = at(ecu3d(), MB.fw.x, -6, MB.fw.z); c.add(R.mini);
      R.fw = fwChip(); at(R.fw, MB.fw.x, -90, MB.fw.z, { s: 0.02 }); c.add(R.fw);
      return R;
    },
    beats: [
      { l: "La centralina", cap: "Nella città c'è un edificio che conserva le istruzioni già scritte, pronte a ogni accensione: la centralina.", f: async (c, R) => {
        c.lg(0); R.l1 = mbLabel(c, "Posto del firmware", MB.fw.x, MB.fw.z + 40, -30); await c.wait(1800); } },
      { l: "Diventa chip del firmware", cap: "La centralina diventa il chip del firmware: è fissato alla scheda madre e conserva le istruzioni anche senza corrente.", f: async (c, R) => {
        c.lg(1); R.l1.remove(); await morph(c, R.mini, R.fw, 1000, R.fw); c.go(R.fw, { y: -6 }, 900, "ease-in"); await c.wait(1100); c.ring(R.fw); await c.wait(500); } },
      { l: "Le prime istruzioni", cap: "All'accensione la CPU legge dal chip le prime istruzioni: da qui comincia l'avvio del computer.", f: async (c, R) => {
        c.lg(2); R.mb.tfw.forEach((t) => t.classList.add("glow")); await c.wait(500);
        await flow(c, P.fw, { size: 46, badge: "▤" }); R.cpu.cores.forEach((cc) => coreOn(c, cc, true)); c.ring(R.cpu); await c.wait(1400);
        R.cpu.cores.forEach((cc) => coreOn(c, cc, false)); R.mb.tfw.forEach((t) => t.classList.remove("glow")); } },
    ],
  },
  {
    title: "L'Hard Disk si collega alla scheda",
    expl: [
      "L'Hard Disk è grande e non si inserisce in uno slot: è fissato nel case e collegato con un cavo dati a un connettore della scheda madre (SATA).",
      "I dati dal disco raggiungono il resto del computer passando per le piste della scheda madre: la scheda è il punto d'incontro di tutti i componenti.",
    ],
    note: "Semplificazione didattica: nella realtà i dati passano anche per circuiti di controllo della scheda madre (chipset); qui le piste sono mostrate in modo schematico.",
    legend: [["Magazzino", "Hard Disk"], ["Strada verso il magazzino", "Cavo dati e connettore"], ["Pianta della città completa", "Scheda madre con tutti i componenti"]],
    build(c) {
      c.S.setCam(CAM_MBZ(150, 40, 560));
      const R = {}; mbParts(c, R, 4);
      R.mat = at(plane(220, 180, "var(--m-side)", -0.4), MB.hd.x, 0, MB.hd.z); c.add(R.mat);
      R.mini = at(miniWh(), MB.hd.x, 0, MB.hd.z + 20, { s: 1.5 }); c.add(R.mini);
      R.hd = hdd3d(); at(R.hd, MB.hd.x, 0, MB.hd.z, { s: 0.02 }); c.add(R.hd);
      R.cable = []; for (let i = 0; i < 7; i++) { const x = 160 + i * 28; const s = trk(x, 125, x + 28, 125, 5, "#d94a4a", -8); put(s, { s: 0.02 }); c.add(s); R.cable.push(s); }
      return R;
    },
    beats: [
      { l: "Il posto del magazzino", cap: "Il magazzino è un edificio grande: sta fuori dall'area dei servizi, collegato alla città da una strada.", f: async (c, R) => {
        c.lg(0); R.l1 = mbLabel(c, "Connettore SATA", MB.sata.x, MB.sata.z + 26, -26); await c.wait(1800); } },
      { l: "Il magazzino diventa Hard Disk", cap: "Il magazzino diventa un Hard Disk: un componente separato dalla scheda madre.", f: async (c, R) => {
        c.lg(1); await morph(c, R.mini, R.hd, 1200, R.hd); await c.wait(500); } },
      { l: "Il cavo dati", cap: "Un cavo dati collega il disco al connettore della scheda madre: il disco non si inserisce in uno slot.", f: async (c, R) => {
        c.lg(1); R.l1.remove(); for (const s of R.cable) { c.go(s, { s: 1 }, 150); await c.wait(160); } c.ring(R.mb.sata); await c.wait(800); } },
      { l: "Tutto collegato", cap: "La scheda madre è il punto d'incontro: i dati viaggiano lungo le sue piste tra CPU, RAM, firmware e disco.", f: async (c, R) => {
        c.lg(2); await c.cam(CAM_MBZ(120, 30, 600), 1000);
        await Promise.all([flow(c, [[340, 125], [153, 125], [-55, 125], [-55, 30]], { size: 46, badge: "▣", ms: 380 }), flow(c, [[-45, -70], [40, -70]], { size: 44, badge: "♪", ms: 380 }), flow(c, [[40, -25], [-45, -25]], { size: 44, badge: "▶", ms: 380 }), flow(c, P.fw, { size: 44, badge: "▤", ms: 380 })]);
        R.keep = [await flow(c, [[-45, -47], [10, -47]], { size: 44, keep: true }), await flow(c, [[-55, 80], [-55, 100]], { size: 44, keep: true })]; await c.wait(900); } },
    ],
  },
];
