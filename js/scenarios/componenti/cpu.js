import { CANCEL, K, TESS_COLORS, at, box, car, ease, el, group, label, numTag, plane, put, tess, txt, vigile } from "./engine.js";
import { CAR_COLORS, DIRS, U, coreOn, cpu3d, crossing, drive, queueCar, room, scrBuffer, scrVideo, setScreen } from "./models.js";
import { $ } from "./view.js";

/* ===================== MOCKUP — percorso CPU (metafora: il vigile all'incrocio) ===================== */
export const STEPS = {};
export const CAM_X = { x: 0, y: -10, z: 0, yaw: 0, pitch: 50, dist: 330 };
export const CPX = 700;
export const CAM_ROOM = (x = CPX) => ({ x, y: -112, z: 0, yaw: 0, pitch: 7, dist: -130 });
export const FACE = { S: 0, E: 90, N: 180, W: -90 };

export function shiftQ(c, R, dir, ms = 600) { R.q[dir].forEach((cr, i) => c.go(cr, DIRS[dir].sp(i), ms)); }
export async function pass(c, R, dir, ms = 1500) {
  const cr = R.q[dir].shift();
  shiftQ(c, R, dir);
  await drive(c, cr, ms);
  c.go(cr, { s: 0.01 }, 1);
  return cr;
}
export async function morph(c, a, b, ms = 1100, ringOn) {
  c.go(a, { s: 0.02, ry: (a._s.ry || 0) + 200 }, ms);
  c.go(b, { s: 1, ry: 0 }, ms);
  if (ringOn) c.ring(ringOn);
  await c.wait(ms);
}
/** auto → tesseratto nello stesso punto */
export async function carToTess(c, g, cr, ms = 700) {
  const t = tess(96);
  g.append(t);
  put(t, { x: cr._s.x, y: -34, z: cr._s.z, s: 0.02 });
  c.go(cr, { s: 0.02 }, ms);
  c.go(t, { s: 1 }, ms);
  return t;
}
export async function tessToCar(c, g, t, cr, ms = 700) {
  c.go(t, { s: 0.02 }, ms);
  c.go(cr, { s: 1 }, ms);
}
export const TS = (g, x, z, size = 90, s = 1) => { const t = tess(size); g.append(t); put(t, { x, y: -34, z, s }); return t; };
export function podiumCpu(c, g, sz = 100) {
  const pod = at(box(sz * 0.9, 4, sz * 0.9, { c: "var(--m-metal2)" }), 0, 0, 0);
  g.append(pod);
  const cp = cpu3d(sz);
  at(cp, 0, -4, 0, { s: 0.02 });
  g.append(cp);
  return cp;
}
export function chrono(c, label = "CRONOMETRO") {
  const n = el("div", "mk-chrono", [txt("0.0 s"), el("small", "", [txt(label)])]);
  c.S.ov.append(n);
  n.v = el("span");
  n.set = (s) => { n.firstChild.nodeValue = s.toFixed(1) + " s"; };
  /** conta da `from` a `to` secondi simulati durante `ms` ms di animazione */
  n.count = async (from, to, ms) => {
    if (c.run.inst) return n.set(to);
    const t0 = performance.now();
    return new Promise((res, rej) => {
      const step = (now) => {
        if (c.run.dead) return rej(CANCEL);
        const p = Math.min(1, (now - t0) / (ms * K()));
        n.set(from + (to - from) * p);
        if (p < 1) requestAnimationFrame(step); else res();
      };
      requestAnimationFrame(step);
    });
  };
  return n;
}

/* ---------------- Step 1 ---------------- */
STEPS.cpu = [
  {
    title: "Il vigile all'incrocio",
    expl: [
      "In un incrocio affollato arrivano automobili da più direzioni nello stesso momento, ma si può attraversare solo a turno: serve qualcuno che decida chi passa e in quale ordine.",
      "Il vigile applica regole di precedenza e fa passare un'auto alla volta. Se arriva un'ambulanza con la sirena accesa, passa per prima: le richieste possono avere priorità diverse. Nei prossimi step vedremo che la CPU svolge un compito analogo per le richieste del computer.",
    ],
    note: "Semplificazione didattica: la CPU non ragiona come un vigile, esegue istruzioni una dopo l'altra. L'ordine e le priorità sono gestiti anche dal sistema operativo e dall'hardware.",
    legend: [["Vigile", "CPU"], ["Automobile", "Richiesta o attività da gestire"], ["Ambulanza", "Attività con priorità maggiore"]],
    build(c) {
      c.S.setCam(CAM_X);
      const g = crossing(c);
      const R = { g, q: { S: [], E: [], N: [], W: [] } };
      g.append(at(box(36, 5, 36, { c: "var(--m-metal2)" }), 0, 0, 0));
      R.v = at(vigile(2.3), 0, -5, 0);
      g.append(R.v);
      [["S", 0, 1], ["E", 0, 2], ["N", 0, 3], ["W", 0, 4], ["S", 1, 5], ["E", 1, 6], ["N", 1, 7], ["W", 1, 8]].forEach(([d, i, n], k) => R.q[d].push(queueCar(c, g, d, i, CAR_COLORS[k], n)));
      R.amb = queueCar(c, g, "E", 0, "var(--m-white)", "", { amb: true });
      put(R.amb, { x: 640, z: 0, ry: 180 });
      R.amb._tag.remove();
      const al = label("Ambulanza", "hi"); at(al, 0, -56, 0); R.amb.append(al);
      return R;
    },
    beats: [
      { l: "Stato iniziale", cap: "Ogni automobile è una richiesta in attesa del proprio turno: il numero indica l'ordine di arrivo.", f: async (c) => { c.lg(0); c.lg(1); await c.wait(1800); } },
      { l: "Osserva", cap: "Il vigile controlla le quattro direzioni: prima di decidere deve valutare tutte le richieste.", f: async (c, R) => { for (const d of ["S", "E", "N", "W"]) { await c.mv(R.v, { ry: FACE[d] }, 600); await c.wait(250); } } },
      { l: "Precedenze", cap: "Seguendo le regole di precedenza, il vigile sceglie quale automobile attraversa per prima.", f: async (c, R) => {
        await c.mv(R.v, { ry: FACE.S }, 500); c.go(R.v.p.armL, { rz: -100 }, 400); await c.wait(300);
        await pass(c, R, "S", 1500);
        await c.mv(R.v, { ry: FACE.E }, 500); c.go(R.v.p.armR, { rz: 100 }, 400); await c.wait(300);
        await pass(c, R, "E", 1500);
      } },
      { l: "Arriva l'ambulanza", cap: "Arriva un'ambulanza con la sirena accesa: è una richiesta con priorità più alta.", f: async (c, R) => {
        c.lg(2); const chip = c.tag("Priorità alta", true);
        await c.mv(R.v, { ry: FACE.E }, 400);
        c.go(R.amb, { x: 150, z: 0 }, 1800, "ease-out"); await c.wait(1800);
        c.go(R.v.p.armR, { rx: 90, rz: 0 }, 400); c.go(R.v.p.armL, { rx: 90, rz: 0 }, 400); await c.wait(900);
      } },
      { l: "Ambulanza passa", cap: "L'ambulanza passa per prima, anche se le altre aspettavano da più tempo: la priorità vince sull'ordine di arrivo.", f: async (c, R) => {
        await c.mv(R.amb, { x: -430, z: 0 }, 2000, "ease-in");
        c.go(R.amb, { s: 0.01 }, 1);
      } },
      { l: "Riprende il traffico", cap: "Finita l'emergenza, il vigile riprende l'ordine normale: le richieste restanti passano una alla volta.", f: async (c, R) => {
        c.clearTags(); c.go(R.v.p.armR, { rx: 0, rz: 0 }, 300); c.go(R.v.p.armL, { rx: 0, rz: 0 }, 300);
        for (const d of ["N", "W", "S", "E", "N", "W"]) { if (!R.q[d].length) continue; await c.mv(R.v, { ry: FACE[d] }, 350); await pass(c, R, d, 1100); }
      } },
      { l: "Stato finale", cap: "Tutte le richieste sono state servite: l'incrocio è di nuovo libero.", f: async (c, R) => { await c.mv(R.v, { ry: 0 }, 500); await c.wait(900); } },
    ],
  },

  /* ---------------- Step 2 ---------------- */
  {
    title: "L'incrocio diventa una CPU",
    expl: [
      "Mentre guardiamo un video e chattiamo, il computer svolge più attività nello stesso periodo. Ogni attività produce dati e richieste di elaborazione; nelle scene i dati digitali sono rappresentati dai tesseratti.",
      "La CPU (Central Processing Unit, unità centrale di elaborazione) è il componente che esegue le istruzioni dei programmi. Come il vigile, riceve richieste da più fonti e le gestisce una dopo l'altra, rispettando le priorità.",
    ],
    note: null,
    legend: [["Vigile", "CPU"], ["Automobile", "Dato o richiesta (tesseratto)"]],
    build(c) {
      c.S.setCam(CAM_ROOM());
      const R = { g: crossing(c), q: { S: [], E: [], N: [], W: [] } };
      R.room = room(c, { x: CPX });
      R.vid = scrVideo(); setScreen(R.room, R.vid);
      R.g.append(at(box(36, 5, 36, { c: "var(--m-metal2)" }), 0, 0, 0));
      R.v = at(vigile(2.3), 0, -5, 0); R.g.append(R.v);
      R.cpu = podiumCpu(c, R.g, 130);
      [["S", 0], ["E", 0], ["N", 0], ["W", 0], ["S", 1], ["E", 1], ["N", 1], ["W", 1]].forEach(([d, i], k) => { const cr = queueCar(c, R.g, d, i, CAR_COLORS[k], k + 1); put(cr, { s: 0.01 }); R.q[d].push(cr); });
      return R;
    },
    beats: [
      { l: "Utente al computer", cap: "L'utente guarda un video e intanto scrive in chat: due attività in corso nello stesso periodo.", f: async (c, R) => {
        const bubble = el("div", "", []); await c.wait(2200);
      } },
      { l: "Arrivano le richieste", cap: "Ogni attività genera richieste: le automobili diventano tesseratti, cioè dati digitali.", f: async (c, R) => {
        await c.flash(300); c.S.setCam({ ...CAM_X, x: 0 }); c.unflash(); c.lg(0);
        const all = [];
        for (const i of [0, 1]) for (const d of ["S", "E", "N", "W"]) {
          const cr = R.q[d][i]; c.go(cr, { s: 1 }, 500); await c.wait(220); all.push(cr);
        }
        await c.wait(500); c.lg(1);
        R.ts = [];
        for (const cr of all) { R.ts.push(await carToTess(c, R.g, cr, 600)); await c.wait(160); }
      } },
      { l: "Il vigile diventa CPU", cap: "Il vigile diventa la CPU: l'unità che esegue le istruzioni necessarie a elaborare ogni richiesta.", f: async (c, R) => {
        await morph(c, R.v, R.cpu, 1300, R.g);
      } },
      { l: "La CPU gestisce", cap: "Dati e richieste arrivano da più direzioni e la CPU li elabora in sequenza, secondo le priorità.", f: async (c, R) => {
        c.cam({ ...CAM_X, dist: 330, pitch: 46 }, 900);
        for (const t of R.ts) { c.go(t, { x: 0, y: -40, z: 0, s: 0.02 }, 900, "ease-in"); await c.wait(380); c.ring(R.g); }
        await c.wait(900);
      } },
    ],
  },

  /* ---------------- Step 3 ---------------- */
  {
    title: "La CPU elabora le informazioni",
    expl: [
      "Riprodurre un video richiede molte operazioni: i dati arrivano in forma digitale, vanno decodificati e trasformati in immagini e suono. La CPU esegue le istruzioni dei programmi che compiono queste operazioni.",
      "Il risultato viene inviato ai dispositivi di uscita: le immagini al monitor, l'audio alle casse. La CPU elabora e coordina; non sposta da sola ogni singolo dato.",
    ],
    note: "Semplificazione didattica: i flussi verso monitor e casse sono mostrati in modo schematico. Nella realtà il trasferimento dei dati coinvolge anche circuiti dedicati e il sistema operativo; la CPU esegue le istruzioni e coordina le operazioni.",
    legend: [["CPU", "Esegue le istruzioni dei programmi"], ["Tesseratti", "Dati del video"], ["Flusso verso lo schermo", "Immagini elaborate"], ["Flusso verso le casse", "Audio elaborato"]],
    build(c) {
      c.S.setCam(CAM_ROOM());
      const R = { g: crossing(c), q: { S: [], E: [], N: [], W: [] } };
      R.room = room(c, { x: CPX });
      R.vid = scrVideo(); setScreen(R.room, R.vid);
      R.g.append(at(box(36, 5, 36, { c: "var(--m-metal2)" }), 0, 0, 0));
      R.v = at(vigile(2.3), 0, -5, 0); put(R.v, { s: 0.02 }); R.g.append(R.v);
      R.cpu = podiumCpu(c, R.g, 130); put(R.cpu, { s: 1 });
      return R;
    },
    beats: [
      { l: "Il video si ferma", cap: "Il video si ferma per un istante: servono nuovi dati da elaborare prima di continuare.", f: async (c, R) => {
        await c.wait(1500); setScreen(R.room, scrBuffer()); await c.wait(1300);
      } },
      { l: "I dati arrivano alla CPU", cap: "I dati digitali raggiungono la CPU, che esegue le istruzioni di riproduzione e decodifica i dati del video.", f: async (c, R) => {
        await c.flash(300); c.S.setCam({ ...CAM_X, dist: 380 }); c.unflash(); c.lg(0); c.lg(1);
        R.ts = [];
        const src = [[0, 330], [330, 0], [0, -330], [-330, 0], [250, 250], [-250, -250]];
        src.forEach(([x, z]) => R.ts.push(TS(R.g, x, z, 90, 1)));
        await c.wait(300);
        for (const t of R.ts) { c.go(t, { x: 0, y: -44, z: 0, s: 0.02 }, 1000, "ease-in"); await c.wait(420); c.ring(R.g); }
        await c.wait(800);
      } },
      { l: "Immagini", cap: "Le istruzioni trasformano i dati in immagini: il video viene ricostruito sul monitor, fotogramma dopo fotogramma.", f: async (c, R) => {
        c.lg(2);
        c.cam({ x: 350, y: -40, z: 0, yaw: 0, pitch: 30, dist: 760 }, 1400); await c.wait(1400);
        const scr = scrVideo({ noTri: true }); const veil = U("inset:0;background:#0d1117;transition:clip-path .7s;clip-path:inset(0 0 0 0)", [], "ui"); scr.append(veil); setScreen(R.room, scr);
        for (let k = 0; k < 6; k++) {
          const t = tess(80); R.g.append(t); put(t, { x: 40, y: -34, z: -36, s: 0.02 });
          c.go(t, { s: 1 }, 400); await c.wait(300);
          await c.path(t, [[360, -34, -36], [640, -34, -36], [700, -120, -20]], 450);
          c.go(t, { s: 0.02 }, 200);
          veil.style.clipPath = `inset(${((k + 1) / 6) * 100}% 0 0 0)`;
        }
        await c.wait(500);
      } },
      { l: "Audio", cap: "Un secondo flusso di dati contiene l'audio: una volta elaborato diventa suono nelle casse.", f: async (c, R) => {
        c.lg(3);
        for (let k = 0; k < 4; k++) {
          const t = tess(70); R.g.append(t); put(t, { x: 40, y: -34, z: 40, s: 0.02 }); c.go(t, { s: 1 }, 300); await c.wait(200);
          await c.path(t, [[360, -34, 40], [800, -34, 40], [850, -90, -8]], 450);
          c.go(t, { s: 0.02 }, 200);
          R.room.speakers[1].lastChild.classList.add("pulse");
          const w = el("div", "ring v"); R.room.speakers[1].append(w); put(w, {}); void w.offsetWidth; w.classList.add("go");
        }
        await c.wait(700);
      } },
      { l: "Ritorno alla metafora", cap: "Torniamo alla metafora: la CPU coordina molte richieste, ognuna con la sua priorità.", f: async (c, R) => {
        c.cam({ ...CAM_X, dist: 380 }, 1500); await c.wait(1500);
        R.cars = [];
        const set = [["S", 0], ["E", 0], ["N", 0], ["W", 0]];
        set.forEach(([d, i], k) => { const cr = queueCar(c, R.g, d, i, CAR_COLORS[k], k + 1); put(cr, { s: 0.01 }); R.q[d].push(cr); R.cars.push(cr); });
        const ts = R.cars.map((cr, k) => { const p = DIRS[cr.dr].sp(0); return TS(R.g, p.x, p.z, 90, 0.02); });
        ts.forEach((t) => c.go(t, { s: 1 }, 500)); await c.wait(700);
        await morph(c, R.cpu, R.v, 1100, R.g);
        R.cars.forEach((cr, k) => tessToCar(c, R.g, ts[k], cr, 600)); await c.wait(800);
      } },
      { l: "Stato finale", cap: "Il vigile fa passare le automobili secondo le priorità; poi la scena torna alla CPU al centro.", f: async (c, R) => {
        for (const d of ["E", "S", "N", "W"]) { await c.mv(R.v, { ry: FACE[d] }, 350); await pass(c, R, d, 1000); }
        await morph(c, R.v, R.cpu, 1100, R.g);
        await c.wait(600);
      } },
    ],
  },

  /* ---------------- Step 4 ---------------- */
  {
    title: "Più core, più attività contemporanee",
    expl: [
      "Un core è un'unità di elaborazione in grado di eseguire istruzioni in modo autonomo. Una CPU multicore ne contiene più d'uno: due, quattro, otto o più.",
      "Con più core si possono eseguire più attività nello stesso momento, purché il lavoro sia suddivisibile. Più core non rendono più veloce la singola operazione: aumentano quante operazioni procedono insieme.",
    ],
    note: "Semplificazione didattica: per rendere visibile la contemporaneità senza collisioni, la strada ha più corsie parallele, una per ogni vigile.",
    legend: [["Vigile", "Core"], ["Gruppo di automobili", "Attività suddivisa"], ["Più vigili insieme", "Più attività contemporanee"]],
    build(c) {
      c.S.setCam({ x: 0, y: -10, z: 0, yaw: 0, pitch: 48, dist: 520 });
      const g = c.add(group());
      g.append(plane(7000, 7000, "var(--m-ground)", 0), plane(8 * 40 + 20, 1000, "var(--m-road)", -0.6));
      for (let l = 1; l < 8; l++) if (l !== 4) g.append(at(plane(2, 1000, "var(--m-line)", -1), -160 + l * 40, 0, 0));
      g.append(at(plane(6, 1000, "var(--m-line)", -1), 0, 0, 0));
      const R = { g, lanes: [], v: [], cars: {} };
      R.laneX = (l) => -140 + l * 40; /* 0..3 verso +z (nord→sud), 4..7 verso -z */
      for (const z of [-1, 1]) {
        g.append(at(box(8 * 40 + 40, 5, 14, { c: "var(--m-metal2)" }), 0, -52, z * 78));
        [-1, 1].forEach((sx) => g.append(at(box(8, 52, 8, { c: "var(--m-metal2)" }), sx * 170, 0, z * 78)));
      }
      for (let l = 0; l < 8; l++) {
        const south = l >= 4; /* si trovano nel semipiano z>0 e vanno verso -z */
        R.cars[l] = [];
        for (let i = 0; i < 3; i++) R.cars[l].push(laneCar(R, l, i));
        const v = at(vigile(1.8), R.laneX(l), -57, south ? 78 : -78);
        put(v, { s: 0.02, ry: south ? 180 : 0 });
        g.append(v); R.v.push(v);
      }
      R.cnt = el("div", "mk-chrono", [txt("1"), el("small", "", [txt("ATTIVITÀ INSIEME")])]);
      c.S.ov.append(R.cnt);
      R.cnt.set = (n) => { R.cnt.firstChild.nodeValue = String(n); };
      R.active = [];
      R.cp = cpu3d(130); at(R.cp, 0, -4, 0, { s: 0.02 }); g.append(R.cp);
      return R;
    },
    beats: [
      { l: "Un solo vigile", cap: "Con un solo vigile (un solo core) le richieste passano una alla volta.", f: async (c, R) => {
        c.lg(0); R.active = [4]; c.go(R.v[4], { s: 1 }, 500); R.cnt.set(1); await c.wait(700);
        await wave(c, R, 1);
      } },
      { l: "Due vigili", cap: "Con due vigili (due core) due gruppi di richieste procedono nello stesso momento.", f: async (c, R) => {
        c.lg(1); R.active = [4, 3]; c.go(R.v[3], { s: 1 }, 500); R.cnt.set(2); await c.wait(700); await wave(c, R, 2);
      } },
      { l: "Quattro vigili", cap: "Con quattro vigili (quattro core) quattro gruppi di richieste avanzano insieme.", f: async (c, R) => {
        R.active = [4, 3, 5, 2]; [5, 2].forEach((l) => c.go(R.v[l], { s: 1 }, 500)); R.cnt.set(4); await c.wait(700); await wave(c, R, 3);
      } },
      { l: "Otto vigili", cap: "Con otto vigili (otto core) otto gruppi di richieste sono gestiti contemporaneamente.", f: async (c, R) => {
        c.lg(2); R.active = [0, 1, 2, 3, 4, 5, 6, 7]; R.v.forEach((v) => c.go(v, { s: 1 }, 500)); R.cnt.set(8); await c.wait(700);
        for (let l = 0; l < 8; l++) { R.cars[l].forEach((cr) => cr.remove()); R.cars[l] = [0, 1, 2].map((i) => laneCar(R, l, i)); }
        await wave(c, R, 4);
      } },
      { l: "I vigili diventano CPU", cap: "Ogni vigile corrisponde a un core: la CPU contiene più unità di elaborazione.", f: async (c, R) => {
        c.cam({ x: 0, y: -30, z: 0, yaw: 0, pitch: 50, dist: 380 }, 1000);
        R.v.forEach((v, l) => c.go(v, { x: 0, z: 0, s: 0.02 }, 1200, "ease-in")); await c.wait(1200);
        c.go(R.cp, { s: 1 }, 900); c.ring(R.g); R.cnt.remove(); await c.wait(1000);
      } },
      { l: "Dentro la CPU", cap: "Dentro la CPU i core sono unità distinte e ognuna esegue le proprie istruzioni.", f: async (c, R) => {
        c.go(R.cp.lid, { y: -70 }, 900); R.cp.lid.classList.add("ghost");
        await c.cam({ x: 0, y: -20, z: 0, yaw: 0, pitch: 62, dist: 150 }, 1500);
        R.nums = [];
        for (let k = 0; k < 8; k++) {
          const cc = R.cp.cores[k]; coreOn(c, cc, true, TESS_COLORS[k % 4]);
          const n = numTag(k + 1); R.g.append(n); const p = cc._s; put(n, { x: p.x, y: -36, z: p.z }); R.nums.push(n);
          await c.wait(420); coreOn(c, cc, false);
        }
        R.cp.cores.forEach((cc, k) => coreOn(c, cc, true, TESS_COLORS[k % 4]));
        await c.wait(500);
      } },
      { l: "Attività distribuite", cap: "Il sistema operativo distribuisce le attività tra i core, che lavorano in parallelo.", f: async (c, R) => {
        R.nums.forEach((n) => n.remove());
        await c.cam({ x: 0, y: -20, z: 0, yaw: 0, pitch: 55, dist: 330 }, 1300);
        R.cp.cores.forEach((cc) => coreOn(c, cc, false));
        const ts = []; for (let k = 0; k < 8; k++) { const north = k < 4; ts.push(TS(R.g, 0, north ? -320 : 320, 80, 1)); }
        await c.wait(300);
        for (let k = 0; k < 8; k++) { const p = R.cp.cores[k]._s; c.go(ts[k], { x: p.x * 1.0, y: -60, z: p.z, s: 0.8 }, 1100, "ease-in-out"); await c.wait(160); coreOn(c, R.cp.cores[k], true, TESS_COLORS[k % 4]); }
        await c.wait(1200);
      } },
    ],
  },

  /* ---------------- Step 5 ---------------- */
  {
    title: "La velocità della CPU",
    expl: [
      "La CPU è sincronizzata da un segnale periodico, il clock: a ogni ciclo di clock esegue una piccola parte del lavoro. La frequenza indica quanti cicli avvengono in un secondo e si misura in Hertz (Hz).",
      "Si usa comunemente il Gigahertz: 1 GHz = 1 miliardo di cicli al secondo. A parità di architettura, una frequenza maggiore permette di completare più operazioni nello stesso tempo.",
    ],
    note: "Attenzione: la frequenza non determina da sola le prestazioni. Contano anche l'architettura della CPU e quante operazioni riesce a svolgere in ogni ciclo.",
    legend: [["Vigile più lento", "Frequenza minore"], ["Vigile più veloce", "Frequenza maggiore"], ["Cronometro", "Tempo per completare le operazioni"]],
    build(c) {
      c.S.setCam({ ...CAM_X, dist: 400 });
      const g = crossing(c); const R = { g, q: { S: [], E: [], N: [], W: [] } };
      g.append(at(box(36, 5, 36, { c: "var(--m-metal2)" }), 0, 0, 0));
      R.v = at(vigile(2.3), 0, -5, 0); g.append(R.v);
      R.cpu = podiumCpu(c, g, 100);
      for (let i = 0; i < 3; i++) R.q.S.push(queueCar(c, g, "S", i, CAR_COLORS[i], i + 1));
      R.ch = chrono(c);
      R.lab = { set: (t) => { R.chip.textContent = t; } }; R.chip = c.tag("Frequenza minore");
      return R;
    },
    beats: [
      { l: "Stato iniziale", cap: "Stesso vigile, stesso incrocio, stesso traffico: tre automobili da far passare.", f: async (c, R) => { c.lg(0); await c.wait(1400); } },
      { l: "Vigile lento", cap: "Il vigile lavora lentamente: 3 secondi per automobile, 9 secondi in tutto.", f: async (c, R) => {
        await c.mv(R.v, { ry: FACE.S }, 400); c.go(R.v.p.armL, { rz: -100 }, 300);
        const tot = (async () => R.ch.count(0, 9, 9000))();
        for (let i = 0; i < 3; i++) { const cr = R.q.S.shift(); shiftQ(c, R, "S", 200); c.go(cr, { z: -430 }, 3000, "linear"); await c.wait(3000); c.go(cr, { s: 0.01 }, 1); }
        await tot;
        await c.wait(600);
      } },
      { l: "Vigile veloce", cap: "Lo stesso vigile, ora più veloce: 1 secondo per automobile, 3 secondi in tutto.", f: async (c, R) => {
        c.lg(1); R.lab.set("Frequenza maggiore"); R.ch.set(0);
        for (let i = 0; i < 3; i++) { const cr = queueCar(c, R.g, "S", i, CAR_COLORS[i], i + 1); R.q.S.push(cr); }
        await c.wait(600); c.lg(2);
        const tot = (async () => R.ch.count(0, 3, 3000))();
        for (let i = 0; i < 3; i++) { const cr = R.q.S.shift(); shiftQ(c, R, "S", 100); c.go(cr, { z: -430 }, 1000, "linear"); await c.wait(1000); c.go(cr, { s: 0.01 }, 1); }
        await tot; await c.wait(900);
      } },
      { l: "Il vigile diventa CPU", cap: "Il vigile diventa la CPU: attraversano l'incrocio i tesseratti, cioè i dati.", f: async (c, R) => {
        R.ch.set(0); R.lab.set("Frequenza minore");
        R.ts = [0, 1, 2].map((i) => { const p = DIRS.S.sp(i); return TS(R.g, p.x, p.z, 90, 0.02); });
        R.ts.forEach((t) => c.go(t, { s: 1 }, 500)); await morph(c, R.v, R.cpu, 1100, R.g);
      } },
      { l: "Elaborazione lenta", cap: "Con meno cicli al secondo (frequenza minore) le tre operazioni richiedono più tempo: 9 secondi.", f: async (c, R) => {
        const tot = (async () => R.ch.count(0, 9, 9000))();
        for (let i = 0; i < 3; i++) { const t = R.ts[i]; c.go(t, { x: 0, y: -44, z: 0, s: 0.02 }, 1500, "linear"); await c.wait(1500); c.ring(R.g); await c.wait(1500); }
        await tot;
      } },
      { l: "Elaborazione veloce", cap: "Con più cicli al secondo (frequenza maggiore) le stesse operazioni richiedono meno tempo: 3 secondi.", f: async (c, R) => {
        R.lab.set("Frequenza maggiore"); R.ch.set(0);
        R.ts = [0, 1, 2].map((i) => { const p = DIRS.S.sp(i); return TS(R.g, p.x, p.z, 90, 1); });
        await c.wait(600);
        const tot = (async () => R.ch.count(0, 3, 3000))();
        for (let i = 0; i < 3; i++) { const t = R.ts[i]; c.go(t, { x: 0, y: -44, z: 0, s: 0.02 }, 500, "linear"); await c.wait(500); c.ring(R.g); await c.wait(500); }
        await tot; await c.wait(900);
      } },
    ],
  },
];
export function laneCar(R, l, i) {
  const south = l >= 4, cr = car(CAR_COLORS[(l + i) % 8], { sc: 1.05 });
  cr.dr = south ? "S" : "N"; R.g.append(cr);
  put(cr, { x: R.laneX(l), z: south ? 120 + i * 86 : -120 - i * 86, ry: south ? 90 : -90 });
  return cr;
}
/** un'ondata: il primo veicolo di ciascuna corsia attiva attraversa nello stesso momento */
export async function wave(c, R, n) {
  const jobs = R.active.map((l) => {
    const cr = R.cars[l].shift(); if (!cr) return null;
    R.cars[l].forEach((x, i) => c.go(x, { z: (l >= 4 ? 120 : -120) + (l >= 4 ? 1 : -1) * i * 86 }, 500));
    c.go(cr, { z: l >= 4 ? -460 : 460 }, 1900, "ease-in");
    return cr;
  });
  await c.wait(1950);
  jobs.forEach((cr) => cr && c.go(cr, { s: 0.01 }, 1));
}
