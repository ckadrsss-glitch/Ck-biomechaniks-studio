// CK WIRE LAB · EP07 — CUSTOM MANDIBULAR ARCHWIRE — timeline (single source of timing). No voice-over.
// V2 (author correction 2): turret rotated one way, then the other (no flip, no re-seating); base torque measured and
// corrected; stable occlusal view for the first-order bends. V3 (correction 3): turret forms the full U arch in
// alternate turns of growing amplitude; reworked grip loupes; practical torque assessment with the pliers.
// V4: 7 deg base torque formed in the turret (check only). V5: slower first-order steps with labelled loupes, base check
// in frontal + lateral segments, torque reading on one calibrated zero plane (no indicator marks), ortho final check,
// clinic section: play -> contact -> couple, lingual crown moment on the tooth. V6: author's sign convention on screen
// (lingual crown = NEGATIVE: -7 / -12 / -20; internal theta+ stays lingual crown), reading on the INSTRUMENT scale
// (0 = plier axis, arch plane on the target mark), two-sided scale, positive vs negative torque on two tooth sections.
import { clamp01, smooth, easeInOut, easeOut, lerp } from '../../../../legacy/ck-biomechanics-3d/ck-core/web/ease.js';
export { clamp01, smooth, easeInOut, easeOut, lerp };
export const win = (t, a, b, fi = 0.25, fo = 0.25) => Math.min(smooth((t - a) / fi), 1 - smooth((t - (b - fo)) / fo));
export const ph = (t, [a, b]) => clamp01((t - a) / (b - a));

export const FPS = 30, DURATION = 59.1, OUTRO_T0 = 57.1;
export const BLOCK = { hook: [0, 3], turret: [3, 15.2], base: [15.2, 19.4], first: [19.4, 33.3], torque: [33.3, 40.1], assess: [40.1, 48.7], check: [48.7, 52.5], clinic: [52.5, 57.1], outro: [57.1, 59.1] };
// TURRET: 0.022 in groove; guide rod retracted -> wire seated -> rod slid over the midpoint (centre fixed) -> working part
// (right knob + rod) rotated alternately one way and the other with growing amplitude (each turn wraps one half further),
// back to zero -> rod retracted -> wire lifted out -> form check against the card line. The wire is never turned over
// or re-seated; the axis does not move. psi knots: [time, fraction of the design wrap angle PHI]
export const TUR = {
  groove: [3.0, 5.3], seat: [3.35, 4.15], rodIn: [4.15, 4.75],
  psi: [[4.8, 0], [5.7, 0.5], [7.0, -0.5], [8.7, 1], [10.9, -1], [11.9, 0]],
  rodOut: [12.0, 12.5], lift: [12.5, 13.3], form: [13.3, 15.2],
};
// BASE TORQUE (V4): the 7 deg come from the turret (the .019x.025 wire locks diagonally in the .022 groove while it is
// formed). After removal it is only CHECKED: Tweed plier jaws flat on the wire, axial view, at 4 stations along the arch.
export const TUR_TQ = 7;                 // deg, author's methodology (nominal play angle of .019x.025 in .022 = 7.2 deg)
export const BASE = { st: [[15.2, 16.6, 41, -1], [16.6, 18.0, 46, -1], [18.0, 19.4, 46, +1]] };
// FIRST-ORDER BENDS on the arch card: one half (patient right) then the other; each op = grip -> plier motion -> shape
export const FO_IN = [19.4, 20.0], FO_CHECK = [32.5, 33.3];
export const FO_ORDER = [['W1', 'STEP 01', 'INCISAL CURVATURE'], ['W2', 'STEP 02', 'CANINE CURVATURE'], ['W3a', 'STEP 03', 'PREMOLAR OFFSET'], ['W3b', 'STEP 03', 'PREMOLAR OFFSET'], ['W4a', 'STEP 04', 'FIRST MOLAR OFFSET'], ['W4b', 'STEP 04', 'FIRST MOLAR OFFSET']];
export const FO_OPS = [
  ...FO_ORDER.map(([w, st, name], i) => ({ win: w, step: st, name, half: -1, t0: 20.0 + i * 1.55, dur: 1.55 })),
  ...FO_ORDER.map(([w, st, name], i) => ({ win: w, step: st, name, half: +1, t0: 29.5 + i * 0.5, dur: 0.5 })),
];
export const FO_PH = { approach: [0, 0.18], close: [0.18, 0.3], bend: [0.3, 0.65], open: [0.65, 0.77], retreat: [0.77, 1.0] };
// TORQUE: two Tweed pliers, HOLD (fixed) + TWIST (rotates about the local long axis), twist zone between their jaws.
// The 7 deg base comes from the turret (TUR_TQ); B (+5) and C (+8) are the progressive steps.
export const TQ_IN = [33.3, 33.7], TQ_DIST = [38.7, 40.1];
export const ZONES = { B: { a: 13.15, b: 14.65, d: 5 }, C: { a: 30.95, b: 32.45, d: 8 } };
export const TQ_OPS = [
  { z: 'B', half: -1, t0: 33.7, dur: 1.4 }, { z: 'C', half: -1, t0: 35.1, dur: 1.4 },
  { z: 'B', half: +1, t0: 36.5, dur: 1.1 }, { z: 'C', half: +1, t0: 37.6, dur: 1.1 },
];
export const TQ_PH = { approach: [0, 0.2], close: [0.2, 0.3], twist: [0.3, 0.62], release: [0.62, 0.75], retreat: [0.75, 1.0] };
export const OVERTWIST = 0.3;           // SCHEMATIC springback allowance: handle/jaw rotation = (1 + OVERTWIST) x residual
// PRACTICAL TORQUE ASSESSMENT: slow replay of the canine +5 step (op index 0) with the pliers themselves.
// overview -> close-up of the twist (flat faces turn) -> release, TWIST removed, HOLD stays -> handle method (view along
// the wire) -> torque indicator marks 5/10/15 on the HOLD beak -> 20 deg zone on a separate calibrated scale.
// knots: block time -> op phase u
export const MEAS = { op: 0, knots: [[40.1, 0.0], [41.1, 0.3], [42.5, 0.62], [43.0, 0.75], [43.3, 1.0], [48.7, 1.0]] };
export const AS = { overview: [40.1, 41.1], zoom: [41.1, 42.5], release: [42.5, 43.3], read: [43.3, 47.1], sign: [47.1, 48.7] };
// HOW TO READ (V6): reading plier closed flat on the finished wire, view along the wire (orthographic); scale fixed to
// the plier (0 = central axis, midway between the handles); the arch plane falls on the mark. [t0, t1, tooth, |target|]
export const READ = [[43.3, 44.0, 41, 0], [44.0, 45.0, 41, 7], [45.0, 46.0, 43, 12], [46.0, 47.1, 45, 20]];
// FINAL CHECK + CLINIC
export const FC = { down: [48.7, 49.2], list: [49.0, 50.3], cam: [50.1, 51.2], sections: [50.6, 52.5] };
export const CL = { show: [52.5, 52.9], tubes: [52.9, 53.8], slots: [53.8, 54.6], section: [54.6, 57.1] };
export function measU(t) { const K = MEAS.knots; if (t <= K[0][0]) return K[0][1]; for (let i = 1; i < K.length; i++) if (t <= K[i][0]) return lerp(K[i - 1][1], K[i][1], (t - K[i - 1][0]) / (K[i][0] - K[i - 1][0])); return K[K.length - 1][1]; }
