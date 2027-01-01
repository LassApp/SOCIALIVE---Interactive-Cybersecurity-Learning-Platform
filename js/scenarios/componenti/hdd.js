import { PAL, at, box, ease, group, human, label, plane, put, tess, worker } from "./engine.js";
import { CAT, CATK, MB, crate, deskShell, hdd3d, rack, room, scrBase, scrDesk, scrDoc, scrFiles, scrPhoto, sector, setScreen, spinRate, warehouseShell } from "./models.js";
import { CAM_ROOM, STEPS } from "./cpu.js";

/* ===================== MOCKUP — percorso HARD DISK (metafora: il magazzino) ===================== */
export const RX = 1000, HX = 1650, KX = -700; /* postazione, disco, cucina */
export const CAM_WH = { x: 0, y: -40, z: -50, yaw: 0, pitch: 40, dist: 300 };
export const CAM_HD = { x: HX, y: -20, z: 0, yaw: 0, pitch: 52, dist: 240 };

/** magazzino con 2 scaffali (A: documenti/foto/video, B: programmi/altri) */
export function whBuild(c, R, o = {}) {
  const wh = warehouseShell(c, { x: 0, z: 0 });
  R.wh = wh; R.slots = []; R.racks = [];
  const defs = o.racks || [{ x: -150, cats: ["doc", "foto", "video"] }, { x: 150, cats: ["prog", "altro"] }];
  defs.forEach((d, ri) => {
    const rk = rack(3, 3); at(rk, d.x, 0, -150); wh.append(rk); R.racks.push(rk);
    rk.slots.forEach((s) => R.slots.push({ ...s, x: d.x + s.x, z: -150, cat: d.cats[s.l], rack: ri }));
    d.cats.forEach((k, l) => { const lb = label(CAT[k].g + " " + CAT[k].n, "sm"); at(lb, d.x, -l * 44 - 3 - 33, -150 + 24); wh.append(lb); });
  });
  R.pallet = at(box(70, 6, 60, { c: "var(--m-wood2)" }), 215, 0, 80); wh.append(R.pallet);
  R.w = at(worker(1.6), 150, 0, 60); wh.append(R.w);
  return wh;
}
export const slotOf = (R, cat, b) => R.slots.find((s) => s.cat === cat && s.b === b);
export function fillCrates(c, R, withCrates = true) {
  R.crates = [];
  ["doc", "foto", "video", "prog", "altro"].forEach((k) => [0, 1].forEach((b) => {
    const s = slotOf(R, k, b), cr = crate(k, 1); at(cr, s.x, s.y, s.z); R.wh.append(cr); cr.slot = s; R.crates.push(cr);
  }));
}
export async function carryTo(c, R, cr, s, ms = 900) {
  c.go(R.w, { x: s.x + 6, z: s.z + 70, ry: 180 }, ms); await c.wait(ms);
}
/** postazione con disco: schermo + disco 3D a destra, con tesseratti sui settori */
export function hddRoom(c, R, o = {}) {
  R.room = room(c, { x: RX });
  setScreen(R.room, o.screen || scrDesk(true));
  R.hd = hdd3d(); at(R.hd, HX, 0, 0, { s: 1.5 }); c.add(R.hd);
  R.hdBase = plane(380, 320, "var(--m-side)", -0.4); R.hdFloor = group([R.hdBase]); at(R.hdFloor, HX, 0, 0); c.add(R.hdFloor);
  R.sect = [];
  const cats = ["doc", "foto", "video", "prog", "altro", "doc", "foto", "video", "prog", "altro"];
  cats.forEach((k, i) => {
    const t = tess(48, { badge: CAT[k].g }); const p = sector(i + (i > 4 ? 1 : 0), i % 2 ? 24 : 42);
    c.add(t, { x: HX + p.x * 1.5, y: -62, z: p.z * 1.5 }); R.sect.push(t); t.k = k;
  });
  return R;
}

STEPS.hdd = [
  {
    title: "Il magazzino dei dati",
    expl: [
      "In un magazzino ordinato ogni scatola ha un'etichetta e un posto preciso sullo scaffale: così si ritrova sempre. L'Hard Disk (HDD) fa lo stesso con le informazioni digitali.",
      "È la memoria di archiviazione del computer: conserva in modo permanente programmi e dati (documenti, fotografie, video) sotto forma di file, ciascuno in una posizione definita.",
    ],
    note: "Semplificazione didattica: nella realtà i dati sono suddivisi in piccole unità (settori) distribuite sulla superficie dei dischi; qui ogni tesseratto rappresenta un file intero.",
    legend: [["Magazzino", "Hard Disk"], ["Scatola", "File"], ["Etichetta e scaffale", "Posizione del file"], ["Tesseratto", "Dato conservato"]],
    build(c) {
      c.S.setCam(CAM_WH);
      const R = {}; whBuild(c, R); R.crates = [];
      ["doc", "doc", "foto", "foto", "video", "video", "prog", "prog", "altro", "altro"].forEach((k, i) => {
        const cr = crate(k); at(cr, 205 + (i % 2) * 18 - 9, -6 - Math.floor(i / 2) * 25, 78 + (i % 2) * 6); R.wh.append(cr); cr.slot = slotOf(R, k, i % 2); R.crates.push(cr);
      });
      R.hd = hdd3d(); at(R.hd, 0, 0, 0, { s: 0.02 }); c.add(R.hd);
      R.ts = [];
      return R;
    },
    beats: [
      { l: "Stato iniziale", cap: "Un magazzino vuoto: sta per ricevere materiali di cinque categorie, ognuna con il suo simbolo.", f: async (c) => { c.lg(0); await c.wait(1800); } },
      { l: "Sistema le scatole", cap: "Ogni scatola riceve un'etichetta e una posizione precisa sullo scaffale.", f: async (c, R) => {
        c.lg(1); c.lg(2);
        for (let i = 0; i < 4; i++) { const cr = R.crates[i], s = cr.slot;
          c.go(R.w, { x: 190, z: 70, ry: 90 }, 600); await c.wait(600);
          c.go(cr, { x: 150, y: -30, z: 58 }, 400); await c.wait(400);
          c.go(R.w, { x: s.x + 6, z: s.z + 70, ry: 180 }, 900); c.go(cr, { x: s.x + 6, y: -30, z: s.z + 52 }, 900); await c.wait(900);
          c.go(cr, { x: s.x, y: s.y, z: s.z }, 500); await c.wait(500); }
      } },
      { l: "Il magazzino si riempie", cap: "Il magazzino si riempie: ogni categoria ha il suo posto e può essere ritrovata.", f: async (c, R) => {
        for (let i = 4; i < 10; i++) { const cr = R.crates[i], s = cr.slot;
          c.go(R.w, { x: 190, z: 70, ry: 90 }, 350); await c.wait(350);
          c.go(R.w, { x: s.x + 6, z: s.z + 70, ry: 180 }, 600); c.go(cr, { x: s.x + 6, y: -30, z: s.z + 52 }, 600); await c.wait(600);
          c.go(cr, { x: s.x, y: s.y, z: s.z }, 300); await c.wait(300); }
      } },
      { l: "Diventa Hard Disk", cap: "Il magazzino diventa un Hard Disk: al posto delle scatole ci sono informazioni digitali.", f: async (c, R) => {
        c.go(R.wh, { s: 0.02 }, 1300, "ease-in"); c.go(R.hd, { s: 1.5 }, 1300); await c.wait(1300);
        R.wh.style.display = "none";
        await c.cam({ x: 0, y: -20, z: 0, yaw: 0, pitch: 52, dist: 280 }, 1400);
        c.go(R.hd.lid, { y: -90 }, 800); await c.wait(800);
      } },
      { l: "Tesseratti = file", cap: "Ogni dato è un file conservato: documento, foto, video, programma, altro.", f: async (c, R) => {
        c.lg(3);
        ["doc", "doc", "foto", "foto", "video", "video", "prog", "prog", "altro", "altro"].forEach((k, i) => {
          const t = tess(48, { badge: CAT[k].g }); const p = sector(i + (i > 4 ? 1 : 0), i % 2 ? 24 : 42);
          c.add(t, { x: p.x * 1.5, y: -62, z: p.z * 1.5, s: 0.02 }); R.ts.push(t); c.go(t, { s: 1 }, 400);
        });
        await c.wait(1800);
      } },
    ],
  },
  {
    title: "Recuperare un file",
    expl: [
      "Aprire un file significa leggere i dati conservati. L'addetto consulta l'etichetta, individua lo scaffale, preleva la scatola ed estrae la fotografia richiesta.",
      "Nell'Hard Disk il sistema operativo ricava la posizione del file; i piatti ruotano e una testina di lettura legge i dati registrati su di essi. I dati letti vengono trasferiti al computer, che li mostra sul monitor.",
    ],
    note: null,
    legend: [["Addetto", "Testina di lettura"], ["Scatola con la foto", "File richiesto"], ["Consegna", "Trasferimento dei dati al computer"]],
    build(c) {
      c.S.setCam(CAM_WH);
      const R = {}; whBuild(c, R); fillCrates(c, R); hddRoom(c, R, { screen: scrFiles() });
      R.user = at(human({ sc: 1.6, torso: PAL.inf, hat: "#3a2a22" }), 250, 0, 120); R.user.ry = 0; put(R.user, { ry: -90 }); R.wh.append(R.user);
      R.photoCr = R.crates[2]; /* foto, bay 0 */
      return R;
    },
    beats: [
      { l: "Richiesta", cap: "L'utente chiede un file preciso: la fotografia «foto-mare».", f: async (c, R) => {
        c.lg(0); const b = label("Vorrei «foto-mare»"); at(b, 0, -90, 0); R.user.append(b); R.bub = b; await c.wait(1800); } },
      { l: "Etichetta", cap: "L'addetto consulta l'etichetta, che indica dove si trova la scatola delle fotografie.", f: async (c, R) => {
        await c.mv(R.w, { x: -150, z: -88, ry: 180 }, 1400); const l = label("▣ Fotografie → ripiano 2", "hi"); at(l, -150, -130, -120); R.wh.append(l); R.l = l; await c.wait(1200); } },
      { l: "Recupera la scatola", cap: "Individua lo scaffale giusto e preleva la scatola.", f: async (c, R) => {
        c.go(R.photoCr, { x: R.photoCr._s.x, y: -30, z: -100 }, 700); await c.wait(900); c.lg(1);
        c.go(R.w, { x: 100, z: 60, ry: 90 }, 1100); c.go(R.photoCr, { x: 100, y: -30, z: 40 }, 1100); await c.wait(1200); } },
      { l: "Estrae la foto", cap: "Estrae la fotografia richiesta e la consegna all'utente.", f: async (c, R) => {
        const ph = at(box(22, 3, 18, { c: PAL.inf }), 100, -52, 40); R.wh.append(ph);
        c.go(ph, { y: -75 }, 500); await c.wait(500); c.lg(2);
        c.go(R.w, { x: 215, z: 120, ry: 90 }, 900); c.go(ph, { x: 232, y: -52, z: 120 }, 900); await c.wait(1000); R.l.remove(); R.bub.remove(); } },
      { l: "Sul computer", cap: "Sul computer l'utente apre una cartella e sceglie la fotografia.", f: async (c, R) => {
        await c.flash(300); c.S.setCam(CAM_ROOM(RX)); c.unflash();
        const s = R.room.scr.firstChild; await c.wait(500);
        const cur = s.cursor; cur.style.left = "30px"; cur.style.top = "44px"; await c.wait(1000);
        s.sel.forEach((t) => (t.style.opacity = 1)); await c.wait(500); cur.style.left = "170px"; cur.style.top = "104px"; await c.wait(1100); } },
      { l: "Il disco legge", cap: "I piatti ruotano e la testina legge i dati del file nel punto in cui sono registrati.", f: async (c, R) => {
        await c.cam({ ...CAM_HD, x: HX + 40, dist: 360 }, 1500);
        c.go(R.hd.lid, { y: -90 }, 500); R.sect.forEach((t, i) => { t._t.alpha = i === 3 ? [1, 1, 1, 1] : [0.35, 0.35, 0.35, 0.35]; });
        c.go(R.hd.arm, { ry: -52 }, 1100); await c.wait(1200); c.ring(R.hd); } },
      { l: "Trasferimento", cap: "I dati letti vengono trasferiti al computer, che mostra la fotografia sul monitor.", f: async (c, R) => {
        await c.cam({ x: (RX + HX) / 2, y: -50, z: 0, yaw: 0, pitch: 34, dist: 900 }, 1300);
        const t = tess(70, { badge: "▣" }); c.add(t, { x: R.sect[3]._s.x, y: -62, z: R.sect[3]._s.z });
        await c.path(t, [[HX - 200, -40, 40], [RX + 40, -40, 40], [RX, -110, -14]], 800, "ease-in-out");
        c.go(t, { s: 0.02 }, 200); setScreen(R.room, scrPhoto()); await c.wait(900); } },
    ],
  },
  {
    title: "Salvare un nuovo documento",
    expl: [
      "Salvare significa registrare i dati in modo permanente, per poterli ritrovare in seguito. Chi scrive un documento lo mette in una cartellina e l'addetto la colloca in un posto libero sullo scaffale.",
      "Quando scegliamo Salva, il contenuto del documento viene convertito in dati digitali e scritto sull'Hard Disk, in una posizione registrata. Chiudendo e riaprendo il file lo ritroviamo identico.",
    ],
    note: null,
    legend: [["Autore con il documento", "Utente con il documento"], ["Cartellina sullo scaffale", "Dati registrati sul disco"]],
    build(c) {
      c.S.setCam({ x: -330, y: -40, z: -20, yaw: 0, pitch: 40, dist: 430 });
      const R = {}; whBuild(c, R); fillCrates(c, R); hddRoom(c, R, { screen: scrDoc("", false) });
      R.k = deskShell(c, { x: KX }); R.cook = at(human({ sc: 2.3, torso: PAL.inf, hat: "#3a2a22" }), KX, 0, -100); R.k.append(R.cook);
      R.sheet = at(box(22, 1.5, 28, { c: "var(--m-white)" }), KX - 20, -62, -10, { s: 0.02 }); R.k.append(R.sheet);
      R.fold = at(box(26, 3, 32, { c: PAL.amb }), KX + 30, -62, -10, { s: 0.02 }); R.k.append(R.fold);
      return R;
    },
    beats: [
      { l: "Nuovo documento", cap: "Un autore scrive un nuovo documento su un foglio.", f: async (c, R) => {
        c.lg(0); c.go(R.sheet, { s: 1 }, 600); await c.wait(900);
        for (let i = 0; i < 3; i++) { const ln = at(box(16 - i * 2, 0.6, 1.4, { c: "#1a1c21" }), KX - 20, -64, -18 + i * 7); R.k.append(ln); await c.wait(350); } } },
      { l: "Cartellina", cap: "Mette il foglio in una cartellina e la consegna all'addetto.", f: async (c, R) => {
        c.go(R.fold, { s: 1 }, 500); await c.wait(600); c.go(R.sheet, { x: KX + 30, y: -66 }, 500); await c.wait(700);
        c.go(R.w, { x: KX + 60, z: 40, ry: -90 }, 1500); await c.wait(1500);
        c.go(R.fold, { x: KX + 60, y: -38, z: 40 }, 500); c.go(R.sheet, { s: 0.02 }, 300); await c.wait(600); } },
      { l: "Sullo scaffale", cap: "L'addetto la colloca in un posto libero dello scaffale: il documento ora è conservato.", f: async (c, R) => {
        c.cam({ x: -250, y: -40, z: -40, yaw: 0, pitch: 40, dist: 480 }, 1200);
        const s = R.slots.find((q) => q.cat === "doc" && q.b === 2); c.lg(1);
        c.go(R.w, { x: s.x + 6, z: s.z + 70, ry: 180 }, 2000, "ease-in-out"); c.go(R.fold, { x: s.x + 6, y: -30, z: s.z + 52 }, 2000, "ease-in-out"); await c.wait(2100);
        c.go(R.fold, { x: s.x, y: s.y - 3, z: s.z }, 600); await c.wait(900); } },
      { l: "Scrive e salva", cap: "Sul computer l'utente scrive un documento e sceglie il comando Salva.", f: async (c, R) => {
        await c.flash(300); c.S.setCam(CAM_ROOM(RX)); c.unflash();
        const s = scrDoc("", false); setScreen(R.room, s); const full = "Appunti di lezione";
        for (let i = 1; i <= full.length; i += 2) { s.sheet.textContent = full.slice(0, i); await c.wait(60); }
        s.sheet.textContent = full; await c.wait(500); s.save.style.background = PAL.amb; s.save.style.color = "#000"; await c.wait(800); R.doc = s; } },
      { l: "Diventa dati", cap: "Il contenuto del documento viene convertito in dati digitali: un tesseratto.", f: async (c, R) => {
        c.lg(0); const t = tess(90, { badge: "▤" }); c.add(t, { x: RX, y: -120, z: -10, s: 0.02 }); R.nt = t;
        c.go(t, { s: 1 }, 600); await c.wait(900); } },
      { l: "Scritti sul disco", cap: "I dati raggiungono il disco e vengono scritti in una posizione precisa: ora sono conservati.", f: async (c, R) => {
        await c.cam({ x: (RX + HX) / 2, y: -50, z: 0, yaw: 0, pitch: 34, dist: 900 }, 1200);
        await c.path(R.nt, [[RX, -50, 60], [HX - 120, -50, 60], [HX + 20, -62, 52]], 700, "ease-in-out");
        c.go(R.hd.lid, { y: -90 }, 400); c.ring(R.hd); await c.wait(900); c.lg(1); R.nt.firstChild.firstChild.style.opacity = 1; } },
      { l: "Chiude e riapre", cap: "Chiuso e riaperto, il documento è ancora lì, identico: i dati sono stati salvati.", f: async (c, R) => {
        await c.cam(CAM_ROOM(RX), 1200); setScreen(R.room, scrDesk(true)); await c.wait(1100);
        const s = scrDoc("Appunti di lezione", true); setScreen(R.room, s); await c.wait(1400); } },
    ],
  },
  {
    title: "I dati rimangono conservati",
    expl: [
      "Chiudere un file o terminare un lavoro non cancella ciò che è stato archiviato: il magazzino resta intatto, con tutte le scatole al loro posto.",
      "L'Hard Disk è una memoria non volatile: registra i dati magnetizzando la superficie dei piatti, perciò le informazioni restano anche senza corrente. Quando il computer si spegne i piatti rallentano gradualmente fino a fermarsi, ma i dati non si perdono; alla riaccensione i piatti riprendono a girare e i file sono ancora disponibili.",
    ],
    note: null,
    legend: [["Magazzino intatto", "Dati conservati"], ["Computer spento", "Senza corrente"], ["Piatti che rallentano", "Il disco si ferma, i dati restano"], ["Riaccensione", "I piatti ripartono, file disponibili"]],
    build(c) {
      c.S.setCam(CAM_ROOM(RX));
      const R = {}; whBuild(c, R); fillCrates(c, R); hddRoom(c, R, { screen: scrDoc("Documento aperto", true) });
      return R;
    },
    beats: [
      { l: "Il lavoro termina", cap: "Il lavoro termina: il documento viene chiuso e lo spazio di lavoro si libera.", f: async (c, R) => {
        await c.wait(900); setScreen(R.room, scrDesk(true)); await c.wait(1200); } },
      { l: "Magazzino intatto", cap: "Il magazzino resta intatto: tutte le scatole sono al loro posto.", f: async (c, R) => {
        c.lg(0); await c.cam({ x: 0, y: -40, z: -40, yaw: 0, pitch: 40, dist: 430 }, 1300); R.crates.forEach((cr) => cr.classList.add("glow")); await c.wait(1300); R.crates.forEach((cr) => cr.classList.remove("glow")); } },
      { l: "Recupero possibile", cap: "L'addetto può recuperare di nuovo qualsiasi materiale.", f: async (c, R) => {
        const cr = R.crates[4], s = cr.slot; await c.mv(R.w, { x: s.x + 6, z: s.z + 70, ry: 180 }, 1100);
        c.go(cr, { y: -30, z: s.z + 40 }, 500); await c.wait(700); c.go(cr, { y: s.y, z: s.z }, 400); await c.wait(500); } },
      { l: "Computer spento", cap: "Il computer viene spento: non arriva più corrente.", f: async (c, R) => {
        c.lg(1); await c.flash(300); c.S.setCam(CAM_ROOM(RX)); c.unflash(); await c.wait(500);
        setScreen(R.room, scrBase([], "#000")); const l = label("Spento"); at(l, RX, -200, 20); c.add(l); R.off = l; await c.wait(1200); } },
      { l: "Il disco rallenta", cap: "Senza corrente i piatti non sono più mantenuti in rotazione: rallentano gradualmente fino a fermarsi.", f: async (c, R) => {
        c.lg(2); c.go(R.hd.lid, { y: -90 }, 1); await c.cam({ ...CAM_HD, dist: 300 }, 1400);
        R.rpm = c.tag("7200 giri/min", true);
        await spinRate(c, R.hd, 0, 3400, (r) => { R.rpm.textContent = Math.round(r * 7200) + " giri/min"; });
        R.rpm.textContent = "0 giri/min · disco fermo"; await c.wait(700); } },
      { l: "Il disco conserva", cap: "A disco fermo i dati restano registrati sulla superficie magnetica: i tesseratti non si sono mossi.", f: async (c, R) => {
        R.hd.base.classList.add("glow"); R.sect.forEach((t) => c.go(t, { s: 1.15 }, 500)); const l = label("Dati conservati ✓", "hi"); c.add(l, { x: HX, y: -90, z: 0 }); R.l2 = l; await c.wait(1800); } },
      { l: "Riaccensione", cap: "Alla riaccensione i piatti riprendono a girare fino alla velocità di lavoro e i file sono ancora disponibili.", f: async (c, R) => {
        c.lg(3); R.l2.remove(); R.hd.base.classList.remove("glow"); R.off.remove(); R.sect.forEach((t) => c.go(t, { s: 1 }, 300));
        await spinRate(c, R.hd, 1, 2400, (r) => { R.rpm.textContent = Math.round(r * 7200) + " giri/min"; });
        R.rpm.textContent = "7200 giri/min"; await c.wait(500); R.rpm.remove();
        await c.cam(CAM_ROOM(RX), 1300); setScreen(R.room, scrDesk(true)); await c.wait(1500); } },
    ],
  },
  {
    title: "Quanto spazio possiamo conservare?",
    expl: [
      "La capacità indica quanti dati può conservare il disco. L'unità di misura di base è il byte: 1 byte = 8 bit. I multipli si ottengono di 1024 in 1024 (1 KB = 1024 byte; 1 MB = 1024 KB; 1 GB = 1024 MB; 1 TB = 1024 GB).",
      "Maggiore è la capacità, maggiore è il numero di file che si possono conservare. Quando lo spazio finisce non si può aggiungere nulla: bisogna liberare spazio eliminando file oppure usare un disco più capiente.",
    ],
    note: "I produttori di dischi indicano spesso le capacità con multipli di 1000: per questo un disco da 1 TB mostra nel sistema meno di 1024 GB.",
    legend: [["Dimensione del magazzino", "Capacità di archiviazione"], ["Magazzino pieno", "Spazio esaurito"], ["Libero spazio / ampliamento", "Eliminare file o aumentare la capacità"]],
    table: { title: "Unità di misura", rows: [["8 bit", "1 byte (B)"], ["1024 byte", "1 kilobyte (KB)"], ["1024 KB", "1 megabyte (MB)"], ["1024 MB", "1 gigabyte (GB)"], ["1024 GB", "1 terabyte (TB)"]] },
    build(c) {
      c.S.setCam({ x: 0, y: -40, z: -40, yaw: 0, pitch: 42, dist: 800 });
      const R = {}; R.wh = warehouseShell(c, { w: 760, d: 480 }); R.slots = []; R.racks = []; R.crs = [];
      const pos = [[-200, -190], [200, -190], [0, -190], [-200, -60], [200, -60], [0, -60]]; /* ordine di comparsa */
      R.pos = pos;
      pos.forEach(([x, z], i) => { const rk = rack(3, 3); at(rk, x, 0, z, { s: 0.02 }); R.wh.append(rk); R.racks.push(rk);
        rk.slots.forEach((s) => { const cr = crate(CATK[(i + s.b + s.l) % 5]); at(cr, x + s.x, s.y, z, { s: 0.02 }); R.wh.append(cr); R.crs.push({ cr, i, x: x + s.x, y: s.y, z }); }); });
      R.sign = label("128 GB"); at(R.sign, 0, -190, -20, { s: 0.02 }); R.wh.append(R.sign);
      R.un = [["8 bit = 1 byte", "#8aa4d6"], ["1024 byte = 1 KB", "#5b8bd6"], ["1024 KB = 1 MB", "#3b6fd4"], ["1024 MB = 1 GB", "#2a52b0"], ["1024 GB = 1 TB", "#1d3a80"]].map(([t, col], i) => {
        const x = -260 + i * 130, bx = box(14 + i * 9, 12 + i * 13, 14 + i * 9, { c: col }); at(bx, x, 0, -70, { s: 0.02 }); R.wh.append(bx);
        const lb = label(t, "sm"); at(lb, x, -(40 + i * 13 + (i % 2) * 22), -70, { s: 0.02 }); R.wh.append(lb); return [bx, lb]; });
      R.w = at(worker(1.6), 0, 0, 150); R.wh.append(R.w);
      R.hd = hdd3d(); at(R.hd, HX, 0, 0, { s: 1.5 }); c.add(R.hd); R.hdf = at(group([plane(380, 320, "var(--m-side)", -0.4)]), HX, 0, 0); c.add(R.hdf);
      R.cnt = []; R.cap = label("Capacità: 128 GB"); at(R.cap, HX, -150, 0); c.add(R.cap);
      return R;
    },
    beats: [
      { l: "Unità di misura", cap: "L'unità di base è il byte, pari a 8 bit. Ogni multiplo vale 1024 volte il precedente: KB, MB, GB, TB.", f: async (c, R) => {
        await c.cam({ x: 0, y: -40, z: -30, yaw: 0, pitch: 42, dist: 500 }, 600);
        for (const [bx, lb] of R.un) { c.go(bx, { s: 1 }, 400); c.go(lb, { s: 1 }, 400); await c.wait(700); }
        await c.wait(1800); } },
      ...[["128 GB", 1, 0.5, "128 GB: un piccolo magazzino, con pochi scaffali."], ["256 GB", 2, 0.5, "256 GB: più scaffali, più scatole: la capacità raddoppia."], ["512 GB", 3, 0.5, "512 GB: la capacità raddoppia ancora."], ["1 TB", 4, 0.5, "1 TB = 1024 GB: oltre mille volte la capacità di 1 GB."], ["2 TB", 6, 0.5, "2 TB: il magazzino più grande."]].map(([nm, n, , cap], j) => ({
        l: nm, cap, f: async (c, R) => {
          if (j === 0) { c.lg(0); c.cam({ x: 0, y: -40, z: -40, yaw: 0, pitch: 42, dist: 800 }, 700); R.un.forEach(([bx, lb]) => { c.go(bx, { s: 0.02 }, 400); c.go(lb, { s: 0.02 }, 400); }); await c.wait(500); c.go(R.sign, { s: 1 }, 300); }
          R.sign.firstChild.firstChild.textContent = nm;
          for (let i = 0; i < n; i++) if (!R.racks[i]._s || R.racks[i]._s.s < 1) {
            c.go(R.racks[i], { s: 1 }, 600); R.crs.filter((q) => q.i === i).forEach((q) => c.go(q.cr, { s: 1 }, 700)); await c.wait(500);
          }
          await c.wait(900);
        },
      })),
      { l: "Magazzino pieno", cap: "Il magazzino è pieno: non c'è posto per una nuova scatola.", f: async (c, R) => {
        c.lg(1); R.sign.firstChild.firstChild.textContent = "Spazio esaurito";
        const nb = crate("video"); at(nb, 0, -30, 150); R.wh.append(nb); R.nb = nb; c.go(R.w, { x: 0, z: 40 }, 1000); c.go(nb, { x: 0, y: -30, z: 28 }, 1000); await c.wait(1300);
        for (let i = 0; i < 3; i++) { await c.mv(R.w, { ry: 12 }, 160); await c.mv(R.w, { ry: -12 }, 160); } await c.mv(R.w, { ry: 0 }, 160); } },
      { l: "Libera o amplia", cap: "Si libera spazio eliminando materiale, oppure si amplia il magazzino: così la nuova scatola trova posto.", f: async (c, R) => {
        c.lg(2); const gone = R.crs.slice(0, 3); gone.forEach((q) => c.go(q.cr, { s: 0.02 }, 600)); await c.wait(900);
        const q = R.crs[0]; c.go(R.w, { x: q.x, z: q.z + 70 }, 900); c.go(R.nb, { x: q.x, y: q.y, z: q.z + 52 }, 900); await c.wait(1000); c.go(R.nb, { z: q.z }, 400); await c.wait(900); } },
      { l: "Capacità del disco", cap: "Sull'Hard Disk la capacità cresce allo stesso modo: più spazio significa più file (tesseratti) conservabili.", f: async (c, R) => {
        await c.cam({ x: HX, y: -40, z: 0, yaw: 0, pitch: 50, dist: 380 }, 1500); c.go(R.hd.lid, { y: -90 }, 500);
        const tiers = [["128 GB", 3], ["256 GB", 5], ["512 GB", 8], ["1 TB", 12], ["2 TB", 18]]; let n = 0;
        for (const [nm, tot] of tiers) {
          R.cap.firstChild.firstChild.textContent = "Capacità: " + nm;
          for (; n < tot; n++) { const t = tess(52, { badge: CAT[CATK[n % 5]].g }); const p = sector(n % 12, 22 + (n % 3) * 14); c.add(t, { x: HX + p.x * 1.5, y: -62 - Math.floor(n / 12) * 8, z: p.z * 1.5, s: 0.02 }); c.go(t, { s: 1 }, 350); await c.wait(160); }
          await c.wait(500);
        }
        await c.wait(700); } },
    ],
  },
];
