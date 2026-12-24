// CK WIRE LAB · EP07 — CUSTOM MANDIBULAR ARCHWIRE — timeline (single source of timing). No voice-over.
// V2 (author correction 2): turret rotated one way, then the other (no flip, no re-seating); base torque measured and
// corrected; stable occlusal view for the first-order bends. V3 (correction 3): turret forms the full U arch in
// alternate turns of growing amplitude; reworked grip loupes; practical torque assessment with the pliers.
import { clamp01, smooth, easeInOut, easeOut, lerp } from '../../../../legacy/ck-biomechanics-3d/ck-core/web/ease.js';
export { clamp01, smooth, easeInOut, easeOut, lerp };
export const win = (t, a, b, fi = 0.25, fo = 0.25) => Math.min(smooth((t - a) / fi), 1 - smooth((t - (b - fo)) / fo));
export const ph = (t, [a, b]) => clamp01((t - a) / (b - a));

export const FPS = 30, DURATION = 59.1, OUTRO_T0 = 57.1;
export const BLOCK = { hook: [0, 3], turret: [3, 15.2], base: [15.2, 19.4], first: [19.4, 31.5], torque: [31.5, 38.3], assess: [38.3, 48.7], check: [48.7, 52.5], clinic: [52.5, 57.1], outro: [57.1, 59.1] };
// TURRET: 0.022 in groove; guide rod retracted -> wire seated -> rod slid over the midpoint (centre fixed) -> working part
// (right knob + rod) rotated alternately one way and the other with growing amplitude (each turn wraps one half further),
// back to zero -> rod retracted -> wire lifted out -> form check against the card line. The wire is never turned over
// or re-seated; the axis does not move. psi knots: [time, fraction of the design wrap angle PHI]
export const TUR = {
  groove: [3.0, 4.9], seat: [3.35, 4.15], rodIn: [4.15, 4.75],
  psi: [[4.8, 0], [5.7, 0.5], [7.0, -0.5], [8.7, 1], [10.9, -1], [11.9, 0]],
  rodOut: [12.0, 12.5], lift: [12.5, 13.3], form: [13.3, 15.2],
};
// BASE TORQUE: measure (axial view, jaws flat on the wire), correct with HOLD + TWIST pliers only if needed, measure again
export const BASE = { meas1: [15.2, 16.4], meas2: [18.8, 19.4] };
// FIRST-ORDER BENDS on the arch card: one half (patient right) then the other; each op = grip -> plier motion -> shape
export const FO_IN = [19.4, 20.0], FO_CHECK = [31.1, 31.5];
export const FO_ORDER = [['W1', 'STEP 01', 'INCISAL CURVATURE'], ['W2', 'STEP 02', 'CANINE CURVATURE'], ['W3a', 'STEP 03', 'PREMOLAR OFFSET'], ['W3b', 'STEP 03', 'PREMOLAR OFFSET'], ['W4a', 'STEP 04', 'FIRST MOLAR OFFSET'], ['W4b', 'STEP 04', 'FIRST MOLAR OFFSET']];
export const FO_OPS = [
  ...FO_ORDER.map(([w, st, name], i) => ({ win: w, step: st, name, half: -1, t0: 20.0 + i * 1.25, dur: 1.25 })),
  ...FO_ORDER.map(([w, st, name], i) => ({ win: w, step: st, name, half: +1, t0: 27.5 + i * 0.6, dur: 0.6 })),
];
export const FO_PH = { approach: [0, 0.18], close: [0.18, 0.3], bend: [0.3, 0.65], open: [0.65, 0.77], retreat: [0.77, 1.0] };
// TORQUE: two Tweed pliers, HOLD (fixed) + TWIST (rotates about the local long axis), twist zone between their jaws.
// Zone A (7 deg, from the midline) is the base-torque correction; B (+5) and C (+8) are the progressive steps.
export const TQ_IN = [31.5, 31.9], TQ_DIST = [36.9, 38.3];
export const ZONES = { A: { a: 0.0, b: 1.5, d: 7 }, B: { a: 13.15, b: 14.65, d: 5 }, C: { a: 30.95, b: 32.45, d: 8 } };
export const TQ_OPS = [
  { z: 'A', half: -1, t0: 16.4, dur: 1.2, base: true }, { z: 'A', half: +1, t0: 17.6, dur: 1.2, base: true },
  { z: 'B', half: -1, t0: 31.9, dur: 1.4 }, { z: 'C', half: -1, t0: 33.3, dur: 1.4 },
  { z: 'B', half: +1, t0: 34.7, dur: 1.1 }, { z: 'C', half: +1, t0: 35.8, dur: 1.1 },
];
export const TQ_PH = { approach: [0, 0.2], close: [0.2, 0.3], twist: [0.3, 0.62], release: [0.62, 0.75], retreat: [0.75, 1.0] };
export const OVERTWIST = 0.3;           // SCHEMATIC springback allowance: handle/jaw rotation = (1 + OVERTWIST) x residual
// PRACTICAL TORQUE ASSESSMENT: slow replay of the canine +5 step (op index 2) with the pliers themselves.
// overview -> close-up of the twist (flat faces turn) -> release, TWIST removed, HOLD stays -> handle method (view along
// the wire) -> torque indicator marks 5/10/15 on the HOLD beak -> 20 deg zone on a separate calibrated scale.
// knots: block time -> op phase u
export const MEAS = { op: 2, knots: [[38.3, 0.0], [39.6, 0.3], [41.6, 0.62], [42.4, 0.75], [42.9, 1.0], [48.7, 1.0]] };
export const AS = { overview: [38.3, 39.6], zoom: [39.6, 41.6], release: [41.6, 42.9], handle: [42.9, 45.3], indicator: [45.3, 47.1], cal: [47.1, 48.7] };
// FINAL CHECK + CLINIC
export const FC = { down: [48.7, 49.2], list: [49.0, 50.3], cam: [50.1, 51.2], sections: [50.6, 52.5] };
export const CL = { show: [52.5, 52.9], tubes: [52.9, 53.8], slots: [53.8, 54.6], section: [54.6, 57.1] };
export function measU(t) { const K = MEAS.knots; if (t <= K[0][0]) return K[0][1]; for (let i = 1; i < K.length; i++) if (t <= K[i][0]) return lerp(K[i - 1][1], K[i][1], (t - K[i - 1][0]) / (K[i][0] - K[i - 1][0])); return K[K.length - 1][1]; }
