// CK WIRE LAB · EP07 — CUSTOM MANDIBULAR ARCHWIRE — timeline (single source of timing). No voice-over.
import { clamp01, smooth, easeInOut, easeOut, lerp } from '../../../../legacy/ck-biomechanics-3d/ck-core/web/ease.js';
export { clamp01, smooth, easeInOut, easeOut, lerp };
export const win = (t, a, b, fi = 0.25, fo = 0.25) => Math.min(smooth((t - a) / fi), 1 - smooth((t - (b - fo)) / fo));
export const ph = (t, [a, b]) => clamp01((t - a) / (b - a));

export const FPS = 30, DURATION = 47.0, OUTRO_T0 = 45.0;
export const BLOCK = { hook: [0, 3], turret: [3, 10], first: [10, 22], torque: [22, 36], check: [36, 41], clinic: [41, 45], outro: [45, 47] };
// TURRET (author kinematics: midpoint under the guide rod, left knob holds, right knob rotates, rod rolls the wire onto
// the drum; wire turned over for the second half). Release: knob back, springback, wire drawn out under the rod.
export const TUR = {
  thread1: [3.0, 3.6], hold1: [3.6, 3.85], wrap1: [3.85, 5.05], back1: [5.05, 5.45], sb1: [5.45, 5.7], un1: [5.7, 6.1],
  lift: [6.1, 6.25], flip: [6.25, 6.45], lower: [6.45, 6.6], thread2: [6.6, 7.1], wrap2: [7.1, 8.3], back2: [8.3, 8.7],
  sb2: [8.7, 8.95], un2: [8.95, 9.45], out: [9.45, 10.0],
};
// FIRST-ORDER BENDS on the arch card: one half (patient right) then the other; each op = grip -> plier motion -> shape
export const FO_IN = [10.0, 10.8], FO_CHECK = [21.6, 22.0];
export const FO_ORDER = [['W1', 'STEP 01', 'INCISAL CURVATURE'], ['W2', 'STEP 02', 'CANINE CURVATURE'], ['W3a', 'STEP 03', 'PREMOLAR OFFSET'], ['W3b', 'STEP 03', 'PREMOLAR OFFSET'], ['W4a', 'STEP 04', 'MOLAR OFFSET'], ['W4b', 'STEP 04', 'MOLAR OFFSET']];
export const FO_OPS = [
  ...FO_ORDER.map(([w, st, name], i) => ({ win: w, step: st, name, half: -1, t0: 10.8 + i * 1.1, dur: 1.1 })),
  ...FO_ORDER.map(([w, st, name], i) => ({ win: w, step: st, name, half: +1, t0: 17.4 + i * 0.7, dur: 0.7 })),
];
export const FO_PH = { approach: [0, 0.18], close: [0.18, 0.3], bend: [0.3, 0.65], open: [0.65, 0.77], retreat: [0.77, 1.0] };
// PROGRESSIVE TORQUE: two Tweed pliers, HOLD (fixed) + TWIST (rotates about the local long axis), twist zone between
export const TQ_IN = [22.0, 22.6], TQ_MEAS = [24.6, 26.6], TQ_DIST = [34.4, 36.0];
export const ZONES = { A: { a: 0.0, b: 1.5, d: 7 }, B: { a: 13.15, b: 14.65, d: 5 }, C: { a: 30.95, b: 32.45, d: 8 } };
export const TQ_OPS = [
  { z: 'A', half: -1, t0: 22.6, dur: 2.0 }, { z: 'B', half: -1, t0: 26.6, dur: 1.8 }, { z: 'C', half: -1, t0: 28.4, dur: 1.8 },
  { z: 'A', half: +1, t0: 30.2, dur: 1.4 }, { z: 'B', half: +1, t0: 31.6, dur: 1.4 }, { z: 'C', half: +1, t0: 33.0, dur: 1.4 },
];
export const TQ_PH = { approach: [0, 0.2], close: [0.2, 0.3], twist: [0.3, 0.62], release: [0.62, 0.75], retreat: [0.75, 1.0] };
export const OVERTWIST = 0.3;           // SCHEMATIC springback allowance: handle/jaw rotation = (1 + OVERTWIST) x residual
// FINAL CHECK + CLINIC
export const FC = { down: [36.0, 36.6], cam: [36.4, 38.6], sections: [37.2, 41.0] };
export const CL = { show: [41.0, 41.4], tubes: [41.4, 42.4], slots: [42.4, 43.3], section: [43.3, 45.0] };
