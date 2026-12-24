// CK WIRE LAB · EP07 — CUSTOM MANDIBULAR ARCHWIRE — timeline (single source of timing). No voice-over.
// V2 (author correction 2): turret rotated one way, then the other (no flip, no re-seating); base torque measured and
// corrected; stable occlusal view for the first-order bends; separate HOW TO MEASURE TORQUE block.
import { clamp01, smooth, easeInOut, easeOut, lerp } from '../../../../legacy/ck-biomechanics-3d/ck-core/web/ease.js';
export { clamp01, smooth, easeInOut, easeOut, lerp };
export const win = (t, a, b, fi = 0.25, fo = 0.25) => Math.min(smooth((t - a) / fi), 1 - smooth((t - (b - fo)) / fo));
export const ph = (t, [a, b]) => clamp01((t - a) / (b - a));

export const FPS = 30, DURATION = 52.4, OUTRO_T0 = 50.4;
export const BLOCK = { hook: [0, 3], turret: [3, 12], base: [12, 16.2], first: [16.2, 27.4], torque: [27.4, 34.2], measure: [34.2, 41.2], check: [41.2, 45.4], clinic: [45.4, 50.4], outro: [50.4, 52.4] };
// TURRET: 0.022 in groove; guide rod retracted -> wire seated -> rod slid over the midpoint (centre fixed) -> working part
// (right knob + rod) rotated one way (one half wraps), back through zero to the other side (second half wraps), back to
// zero -> rod retracted -> wire lifted out. The wire is never turned over or re-seated; the axis does not move.
export const TUR = {
  groove: [3.0, 4.9], seat: [3.35, 4.15], rodIn: [4.15, 4.75], rot1: [4.8, 6.6], rot2: [6.8, 9.6], rot3: [9.75, 10.55],
  rodOut: [10.6, 11.1], lift: [11.1, 11.95],
};
// BASE TORQUE: measure (axial view, jaws flat on the wire), correct with HOLD + TWIST pliers, measure again
export const BASE = { meas1: [12.0, 13.2], meas2: [15.6, 16.2] };
// FIRST-ORDER BENDS on the arch card: one half (patient right) then the other; each op = grip -> plier motion -> shape
export const FO_IN = [16.2, 16.8], FO_CHECK = [27.0, 27.4];
export const FO_ORDER = [['W1', 'STEP 01', 'INCISAL CURVATURE'], ['W2', 'STEP 02', 'CANINE CURVATURE'], ['W3a', 'STEP 03', 'PREMOLAR OFFSET'], ['W3b', 'STEP 03', 'PREMOLAR OFFSET'], ['W4a', 'STEP 04', 'FIRST MOLAR OFFSET'], ['W4b', 'STEP 04', 'FIRST MOLAR OFFSET']];
export const FO_OPS = [
  ...FO_ORDER.map(([w, st, name], i) => ({ win: w, step: st, name, half: -1, t0: 16.8 + i * 1.05, dur: 1.05 })),
  ...FO_ORDER.map(([w, st, name], i) => ({ win: w, step: st, name, half: +1, t0: 23.1 + i * 0.65, dur: 0.65 })),
];
export const FO_PH = { approach: [0, 0.18], close: [0.18, 0.3], bend: [0.3, 0.65], open: [0.65, 0.77], retreat: [0.77, 1.0] };
// TORQUE: two Tweed pliers, HOLD (fixed) + TWIST (rotates about the local long axis), twist zone between their jaws.
// Zone A (7 deg, from the midline) is the base-torque correction; B (+5) and C (+8) are the progressive steps.
export const TQ_IN = [27.4, 27.8], TQ_DIST = [32.8, 34.2];
export const ZONES = { A: { a: 0.0, b: 1.5, d: 7 }, B: { a: 13.15, b: 14.65, d: 5 }, C: { a: 30.95, b: 32.45, d: 8 } };
export const TQ_OPS = [
  { z: 'A', half: -1, t0: 13.2, dur: 1.2, base: true }, { z: 'A', half: +1, t0: 14.4, dur: 1.2, base: true },
  { z: 'B', half: -1, t0: 27.8, dur: 1.4 }, { z: 'C', half: -1, t0: 29.2, dur: 1.4 },
  { z: 'B', half: +1, t0: 30.6, dur: 1.1 }, { z: 'C', half: +1, t0: 31.7, dur: 1.1 },
];
export const TQ_PH = { approach: [0, 0.2], close: [0.2, 0.3], twist: [0.3, 0.62], release: [0.62, 0.75], retreat: [0.75, 1.0] };
export const OVERTWIST = 0.3;           // SCHEMATIC springback allowance: handle/jaw rotation = (1 + OVERTWIST) x residual
// HOW TO MEASURE: slow replay of the first progressive step (op index 2: canine +5) seen along the wire axis.
// knots: block time -> op phase u (approach, closed = INITIAL, twisted = LOADED, released = RESIDUAL, retreat)
export const MEAS = { op: 2, knots: [[34.2, 0.0], [35.0, 0.2], [35.7, 0.3], [37.3, 0.62], [38.3, 0.75], [39.1, 0.92], [41.2, 0.92]], summary: [39.2, 41.2], intro: [34.2, 35.0] };
// FINAL CHECK + CLINIC
export const FC = { down: [41.2, 41.7], list: [41.5, 43.0], cam: [42.7, 43.9], sections: [43.3, 45.4] };
export const CL = { show: [45.4, 45.8], tubes: [45.8, 46.8], slots: [46.8, 47.7], section: [47.7, 50.4] };
export function measU(t) { const K = MEAS.knots; if (t <= K[0][0]) return K[0][1]; for (let i = 1; i < K.length; i++) if (t <= K[i][0]) return lerp(K[i - 1][1], K[i][1], (t - K[i - 1][0]) / (K[i][0] - K[i - 1][0])); return K[K.length - 1][1]; }
