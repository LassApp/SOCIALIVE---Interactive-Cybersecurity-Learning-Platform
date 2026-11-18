/**
 * httpCompareScript.js
 * -----------------------------------------------------------------------
 * Copioni DELLE SCENE dello scenario "HTTP vs HTTPS": per ogni percorso e
 * passaggio, tre fotogrammi chiave (iniziale, intermedio, finale) espressi
 * come parametri numerici della scena. Nessun DOM, nessun testo: i testi
 * vivono in data/scenarios/http-vs-https/http-vs-https.json, la geometria
 * qui. Il renderer interpola tra i fotogrammi (tween) e disegna.
 *
 * Regola "stato del passaggio N = fine del passaggio N-1, poi riproduce
 * N": il fotogramma iniziale di ogni passaggio coincide con lo stato
 * finale del precedente. Nel passaggio 3 (Intercettazione) il viaggio
 * viene RIPETUTO con l'hacker in ascolto, a partire dai pacchetti già
 * arrivati (pre: pacchetti di nuovo alla partenza).
 *
 * Forma di un fotogramma di scena:
 *   { k: parametri (completi), pre?: parametri applicati subito prima del
 *     tween verso k, seq?: [parametri] tween aggiuntivo dopo k,
 *     after?: [parametri] fotogrammi finali in sequenza (es. apertura
 *     casseforti al server), travel?: true|"mid", panelMode?: "capture"|"rebuild" }
 *
 * Parametri (tutti numerici salvo panelMode): vedi DEFAULTS.
 */

import { midTransitMs } from "./httpCompareModel.js";

export const DEFAULTS = Object.freeze({
  formO: 0, // modulo di pagamento (opacità)
  formS: 0, // 0 = a dimensione piena, 1 = ridotto e spostato
  pressed: 0, // pulsante «Conferma» premuto
  tlsO: 0, // riquadro handshake TLS
  dataO: 0, // dati (simbolo centrale) opacità
  dataS: 1,
  dataX: 560,
  dataY: 340,
  dataSplit: 0, // frammentazione del simbolo nelle 4 parti
  vaultO: 0, // cassaforte grande
  vaultOpen: 0,
  vaultGhost: 0, // cassaforte «trasparente» durante la divisione
  fanO: 0, // 4 pacchetti a ventaglio
  fanSafe: 0,
  fanOpen: 0,
  mapO: 0, // mappa della rete (piano inclinato)
  tilt: 0,
  camX: 560,
  camY: 315,
  camS: 1,
  tr: 0, // avanzamento del viaggio sulla timeline globale (0..1)
  packetsO: 0,
  packetSafe: 0,
  packetOpen: 0,
  glow: 0,
  hackerO: 0,
  panelO: 0, // larghezza della colonna dell'hacker (0..1)
  orderT: 0, // riordino dei pacchetti nel pannello di ricostruzione
  joinT: 0, // fusione nel contenuto ricomposto
});

const frame = (overrides) => ({ ...DEFAULTS, ...overrides });
const TILT = 32;

/** @returns {Array<object>} tre fotogrammi chiave */
export function buildStepFrames({ pathId, step, hacker, model }) {
  const http = pathId === "http";
  const trMid = midTransitMs(model) / model.totalMs;
  const map = (extra) => frame({ mapO: 1, tilt: TILT, camS: 0.95, packetsO: 1, packetSafe: http ? 0 : 1, ...extra });
  const server = { mapO: 1, tilt: TILT, camS: 2, camX: 960, camY: 380, packetsO: 1, tr: 1, packetSafe: 1 };

  if (step === 0) {
    return http
      ? [
          { k: frame({ formO: 1 }) },
          { k: frame({ formO: 1, dataO: 0.7, dataS: 0.35, dataX: 420, dataY: 300, pressed: 1 }) },
          { k: frame({ formO: 1, formS: 1, dataO: 1 }) },
        ]
      : [
          { k: frame({ formO: 1 }) },
          { k: frame({ formO: 1, dataO: 0.7, dataS: 0.35, dataX: 420, dataY: 300, tlsO: 1, pressed: 1 }) },
          { k: frame({ formO: 1, formS: 1, dataO: 1, dataS: 0.6, vaultO: 1 }) },
        ];
  }

  if (step === 1) {
    const start = http ? frame({ formO: 1, formS: 1, dataO: 1 }) : frame({ formO: 1, formS: 1, vaultO: 1, dataO: 1, dataS: 0.6 });
    const split = http
      ? frame({ formO: 1, formS: 1, dataO: 1, dataSplit: 1, fanO: 0.6 })
      : frame({ formO: 1, formS: 1, dataO: 1, dataS: 0.6, vaultGhost: 0.35, dataSplit: 1, fanO: 0.8, fanSafe: 1 });
    const fanFull = http ? frame({ formO: 1, formS: 1, fanO: 1 }) : frame({ formO: 1, formS: 1, fanO: 1, fanSafe: 1 });
    const openAtServer = !http && !hacker; // A3: senza hacker si vede anche l'apertura al server
    return [
      { k: start },
      { k: split, seq: [fanFull] },
      {
        k: map({ tr: 1, hackerO: hacker ? 1 : 0 }),
        pre: map({ tr: 0, hackerO: 0 }),
        travel: true,
        after: openAtServer ? [frame({ ...server, packetOpen: 0 }), frame({ ...server, packetOpen: 1, glow: 1 })] : null,
      },
    ];
  }

  if (step === 2) {
    const hackerMap = (tr, extra) => map({ camX: 560, camY: 330, camS: 1, tr, hackerO: 1, ...extra });
    return [
      { k: hackerMap(1, { panelO: 0 }), panelMode: "capture" },
      { k: hackerMap(trMid, { panelO: 1, camX: 330, camS: 1.3 }), pre: hackerMap(0, { panelO: 0 }), travel: "mid", panelMode: "capture" },
      { k: hackerMap(1, { panelO: 1 }), travel: true, panelMode: "capture" },
    ];
  }

  // step === 3
  if (http) {
    const rebuild = (extra) => map({ camS: 1, tr: 1, hackerO: 1, panelO: 1, ...extra });
    return [
      { k: rebuild({ orderT: 0, joinT: 0 }), panelMode: "rebuild" },
      { k: rebuild({ orderT: 1, joinT: 0 }), panelMode: "rebuild" },
      { k: rebuild({ orderT: 1, joinT: 1 }), panelMode: "rebuild" },
    ];
  }
  return [
    { k: frame({ ...server, packetOpen: 0 }) },
    { k: frame({ ...server, packetOpen: 1, glow: 1 }) },
    { k: frame({ dataO: 1 }) },
  ];
}

/** Il fotogramma da mostrare quando si seleziona lo stato "finale" a mano. */
export function finalKeyframe(frames) {
  const last = frames[frames.length - 1];
  return last.after ? last.after[last.after.length - 1] : last.k;
}
