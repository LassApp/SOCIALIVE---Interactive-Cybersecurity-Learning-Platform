import { PAL, at, box, ease, el, group, label, plane, put, tess, wallp } from "./engine.js";
import { bigCar, ecu3d, rom3d, room, scrBase, scrBoot, scrDesk, setScreen } from "./models.js";
import { STEPS } from "./cpu.js";
import { RX } from "./hdd.js";

/* ===================== MOCKUP — percorso ROM (metafora: la centralina) ===================== */
export const CAM_CAR = { x: 20, y: -60, z: 0, yaw: -28, pitch: 24, dist: 420 };
export function instrPanel(rows = 6) {
  const p = wallp(150, rows * 18 + 10, "#0f1620"); p.style.display = "grid"; p.style.gap = "4px"; p.style.padding = "5px"; p.style.alignContent = "center"; p.style.boxShadow = "0 0 0 3px var(--m-gold)"; p.style.borderRadius = "6px";
  p.rows = []; for (let i = 0; i < rows; i++) { const r = el("div"); r.style.cssText = "height:14px;border-radius:3px;background:repeating-linear-gradient(90deg,#33415b 0 14px,#1d2740 14px 18px);opacity:.5;transition:all .4s"; p.append(r); p.rows.push(r); }
  return p;
}
STEPS.rom = [
  {
    title: "Le istruzioni sono già presenti",
    expl: [
      "Un'automobile moderna ha una centralina elettronica con istruzioni già scritte: appena arriva la corrente sa cosa fare per avviarsi, senza che nessuno gliele insegni di nuovo.",
      "Anche un computer ha bisogno di istruzioni di base per partire: sono memorizzate dentro il dispositivo prima ancora che venga acceso.",
    ],
    note: null,
    legend: [["Centralina", "Contiene le istruzioni fondamentali"], ["Sequenza di istruzioni", "Eseguite a ogni accensione"]],
    build(c) {
      c.S.setCam(CAM_CAR); const g = c.add(group()); const R = { g };
      g.append(plane(1200, 900, "var(--m-ground)", 0), plane(700, 170, "var(--m-road)", -0.6));
      R.car = bigCar(); at(R.car, 0, 0, 0); g.append(R.car);
      R.car.lights = []; R.ecu = ecu3d(); at(R.ecu, 40, -112, 0); g.append(R.ecu);
      R.pan = instrPanel(6); at(R.pan, 40, -112 + 60, 0, { ry: 0 }); const pw = group([R.pan]); at(pw, 40, -150, 40); g.append(pw);
      R.ecu.classList.add("ghost"); R.lab = label("Centralina", ""); at(R.lab, 40, -140, 0); g.append(R.lab);
      return R;
    },
    beats: [
      { l: "Auto spenta", cap: "L'automobile è spenta: la centralina contiene già le sue istruzioni.", f: async (c, R) => { c.lg(0); await c.wait(1800); } },
      { l: "Arriva la corrente", cap: "Arriva l'alimentazione: la centralina si attiva.", f: async (c, R) => {
        R.ecu.classList.remove("ghost"); R.ecu.classList.add("glow"); c.ring(R.g); R.car.classList.add("pulse"); await c.wait(1400); R.car.classList.remove("pulse"); } },
      { l: "Esegue le istruzioni", cap: "La centralina esegue le istruzioni che ha già, una dopo l'altra, nell'ordine previsto.", f: async (c, R) => {
        c.lg(1); for (const r of R.pan.rows) { r.style.opacity = 1; r.style.background = "repeating-linear-gradient(90deg," + PAL.amb + " 0 14px,#1d2740 14px 18px)"; await c.wait(550); } } },
      { l: "Stesse procedure", cap: "A ogni accensione le procedure fondamentali sono le stesse: la macchina non deve impararle di nuovo.", f: async (c, R) => { R.car.classList.add("pulse"); await c.wait(2000); R.car.classList.remove("pulse"); } },
    ],
  },
  {
    title: "La centralina diventa ROM",
    expl: [
      "La ROM (Read-Only Memory, memoria di sola lettura) è una memoria non volatile: conserva le informazioni anche senza alimentazione. Contiene il firmware, cioè le istruzioni fondamentali per avviare un dispositivo.",
      "Nei computer moderni il firmware (BIOS o UEFI) è in genere memorizzato in una memoria Flash, che può essere aggiornata con procedure speciali.",
    ],
    note: "Il termine ROM indica storicamente memorie scritte in fabbrica; oggi il firmware risiede in genere in memorie Flash, aggiornabili con procedure speciali.",
    legend: [["Centralina", "Chip di memoria (ROM / Flash)"], ["Istruzioni", "Firmware"], ["Memoria non volatile", "Informazioni conservate senza corrente"]],
    build(c) {
      c.S.setCam({ x: 0, y: -40, z: 0, yaw: -20, pitch: 38, dist: 420 }); const g = c.add(group()); const R = { g };
      g.append(plane(900, 700, "var(--m-ground)", 0));
      R.ecu = at(ecu3d(), 0, -4, 0, { s: 1.6 }); g.append(R.ecu);
      R.rom = rom3d(); at(R.rom, 0, 0, 0, { s: 0.02 }); g.append(R.rom);
      R.pan = instrPanel(6); R.pw = group([R.pan]); at(R.pw, 0, -130, 60, { s: 0.02 }); g.append(R.pw);
      return R;
    },
    beats: [
      { l: "La centralina", cap: "La centralina contiene le istruzioni fondamentali dell'auto.", f: async (c, R) => { c.lg(0); await c.wait(1600); } },
      { l: "Diventa chip", cap: "Diventa un chip di memoria: le istruzioni al suo interno sono dati.", f: async (c, R) => {
        c.go(R.ecu, { s: 0.02 }, 1100, "ease-in"); c.go(R.rom, { s: 1.6 }, 1100); c.ring(R.g); await c.wait(1300); } },
      { l: "Dentro il chip", cap: "Dentro il chip le informazioni sono memorizzate in celle: qui sono rappresentate dai tesseratti.", f: async (c, R) => {
        c.lg(1); await c.cam({ x: 0, y: -50, z: 20, yaw: 0, pitch: 34, dist: 260 }, 1400);
        R.pan.remove(); const gp = wallp(230, 110, "#0f1620"); gp.style.boxShadow = "0 0 0 3px var(--m-gold)"; gp.style.borderRadius = "6px"; R.pw.replaceChildren(gp); put(R.pw, { y: -130, z: 60, s: 1 });
        R.ts = []; for (let r = 0; r < 3; r++) for (let k = 0; k < 6; k++) { const t = tess(52); c.add(t, { x: -88 + k * 35, y: -130 - 30 + r * 38, z: 62, s: 0.02 }); c.go(t, { s: 1 }, 300); R.ts.push(t); await c.wait(70); }
        await c.wait(900); } },
      { l: "Senza corrente", cap: "Anche senza alimentazione le informazioni restano: la ROM è non volatile.", f: async (c, R) => {
        c.lg(2); const l = label("Alimentazione: SPENTA", "hi"); c.add(l, { x: 0, y: -210, z: 70 }); R.ts.forEach((t) => c.go(t, { s: 1.15 }, 400)); R.rom.chip.classList.add("glow"); await c.wait(1800); } },
    ],
  },
  {
    title: "Le istruzioni permettono l'avvio",
    expl: [
      "All'accensione parte una sequenza già prevista: il firmware inizializza le funzionalità fondamentali, esegue un controllo di base (autotest, POST) e verifica che si possa proseguire.",
      "Se i controlli hanno esito positivo, il firmware avvia il sistema operativo. Le istruzioni iniziali sono sempre quelle conservate nel firmware.",
    ],
    note: null,
    legend: [["1 · Alimentazione", "Il computer riceve corrente"], ["2 · Avvio del firmware", "Parte la sequenza di istruzioni"], ["3 · Controllo e inizializzazione", "Funzionalità fondamentali"], ["4 · Verifica", "Condizioni per proseguire"], ["5 · Sistema operativo", "Il computer è pronto"]],
    build: (c) => romBoot(c),
    beats: [
      { l: "Computer spento", cap: "Il computer è spento: le istruzioni sono conservate ma non in esecuzione.", f: async (c) => { await c.wait(1600); } },
      ...bootBeats(),
    ],
  },
  {
    title: "Spegnimento e nuova accensione",
    expl: [
      "La ROM è non volatile: le sue informazioni restano anche a computer spento, perché non dipendono dall'alimentazione.",
      "Alla riaccensione le stesse istruzioni sono ancora presenti e la sequenza di avvio si ripete identica.",
    ],
    note: null,
    legend: [["Computer spento", "Nessuna alimentazione"], ["Istruzioni ancora presenti", "Memoria non volatile"], ["Nuova accensione", "Stessa sequenza di avvio"]],
    build: (c) => { const R = romBoot(c); setScreen(R.room, scrDesk(true)); R.seq.forEach((grp) => grp.forEach((t) => (t._t.alpha = [1, 1, 1, 1]))); return R; },
    beats: [
      { l: "Computer acceso", cap: "Il computer è acceso: il firmware ha già svolto il suo compito.", f: async (c) => { await c.wait(1500); } },
      { l: "Si spegne", cap: "Si spegne il computer: nessuna alimentazione.", f: async (c, R) => { c.lg(0); setScreen(R.room, scrBase([], "#000")); R.led.style.setProperty("--c", "#444"); await c.wait(1300); } },
      { l: "Istruzioni presenti", cap: "Il chip resta evidenziato: i tesseratti, cioè le istruzioni, sono ancora tutti al loro posto.", f: async (c, R) => {
        c.lg(1); R.chip.classList.add("glow"); R.seq.forEach((g) => g.forEach((t) => c.go(t, { s: 1.15 }, 400))); await c.wait(1800); R.seq.forEach((g) => g.forEach((t) => c.go(t, { s: 1 }, 300))); } },
      { l: "Riaccensione", cap: "Alla riaccensione la sequenza di avvio si ripete.", f: async (c, R) => {
        c.lg(2); R.chip.classList.remove("glow"); R.led.style.setProperty("--c", PAL.ver); R.seq.forEach((g) => g.forEach((t) => (t._t.alpha = [0.45, 0.45, 0.45, 0.45])));
        const s = scrBoot(); setScreen(R.room, s);
        for (let i = 0; i < 5; i++) { R.seq[i].forEach((t) => { t._t.alpha = [1, 1, 1, 1]; c.go(t, { s: 1.2 }, 250); }); s.msg.textContent = BOOT_MSG[i]; await c.wait(650); R.seq[i].forEach((t) => c.go(t, { s: 1 }, 200)); } } },
      { l: "Stesse istruzioni", cap: "Le stesse istruzioni sono ancora disponibili: il computer riparte.", f: async (c, R) => { setScreen(R.room, scrDesk(true)); await c.wait(1600); } },
    ],
  },
];
export const BOOT_MSG = ["Alimentazione attiva", "Avvio del firmware…", "Controllo e inizializzazione…", "Verifica delle condizioni…", "Avvio del sistema operativo…"];
export function romBoot(c) {
  c.S.setCam({ x: RX, y: -70, z: 30, yaw: 0, pitch: 24, dist: 520 });
  const R = {}; R.room = room(c, { x: RX }); setScreen(R.room, scrBase([], "#000"));
  const cs = at(box(60, 100, 80, { c: "var(--m-dark2)" }), RX - 215, 0, -20); c.add(cs); R.btn = at(box(10, 10, 4, { c: "#cfd5df" }), RX - 215, -80, 21); c.add(R.btn);
  R.led = at(box(4, 4, 3, { c: "#444" }), RX - 215, -62, 21); c.add(R.led); R.led.style.setProperty("--c", "#444");
  c.add(label("Pulsante di accensione", "sm"), { x: RX - 215, y: -105, z: 21 });
  R.rom = rom3d(); at(R.rom, RX - 20, 0, 190, { s: 0.9 }); c.add(R.rom); R.chip = R.rom.chip;
  c.add(label("Firmware (ROM / Flash)", "sm"), { x: RX - 20, y: -22, z: 170 });
  R.seq = [];
  for (let i = 0; i < 5; i++) { const gp = []; for (let k = 0; k < 2; k++) { const t = tess(54); c.add(t, { x: RX + 80 + i * 56, y: -22 + k * 0, z: 190 - k * 0 + (k ? 28 : -22) }); t._t.alpha = [0.45, 0.45, 0.45, 0.45]; gp.push(t); } R.seq.push(gp); c.add(label(String(i + 1), "sm"), { x: RX + 80 + i * 56, y: 8, z: 220 }); }
  return R;
}
export function bootBeats() {
  const lbls = ["Alimentazione", "Avvio del firmware", "Controllo e inizializzazione", "Verifica delle condizioni", "Avvio del sistema operativo"];
  const caps = ["Premendo il pulsante arriva l'alimentazione elettrica: passo 1.", "Parte il firmware: le sue istruzioni vengono eseguite in sequenza: passo 2.", "Il firmware esegue l'autotest (POST) e inizializza le funzionalità fondamentali: passo 3.", "Verifica che le funzioni essenziali siano a posto e che si possa proseguire: passo 4.", "Avvia il sistema operativo: passo 5, il computer è pronto."];
  return lbls.map((l, i) => ({
    l: (i + 1) + " · " + l, cap: caps[i], f: async (c, R) => {
      c.lg(i);
      if (i === 0) { R.led.style.setProperty("--c", PAL.ver); R.btn.classList.add("glow"); await c.wait(500); R.btn.classList.remove("glow"); R.bs = scrBoot(); setScreen(R.room, R.bs); }
      R.bs.msg.textContent = BOOT_MSG[i];
      R.seq[i].forEach((t) => { t._t.alpha = [1, 1, 1, 1]; c.go(t, { s: 1.25 }, 300); });
      await c.wait(1100); R.seq[i].forEach((t) => c.go(t, { s: 1 }, 300));
      if (i === 4) { setScreen(R.room, scrDesk(true)); await c.wait(800); }
    },
  }));
}
