// CK WIRE LAB · EP01 V7 — timeline (single source of timing). 40 s, no voice-over. SIMPLE CLINICAL PROTOCOL.
// Pure module (no DOM / three): tools/cues.mjs and tools/template.mjs import it.
import { clamp01, smooth, easeInOut, easeOut, lerp } from '../../../../legacy/ck-biomechanics-3d/ck-core/web/ease.js';
export { clamp01, smooth, easeInOut, easeOut, lerp };
export const win = (t, a, b, fi = 0.25, fo = 0.25) => Math.min(smooth((t - a) / fi), 1 - smooth((t - (b - fo)) / fo));

export const FPS = 30, DURATION = 42, OUTRO_T0 = 39.7;
// brief V8 FINAL: same scenes as V7; the fabrication follows the author's hand protocol (STEP 01-06, Nance + Bird Beak,
// only the 4 mm and 5 mm steps of the Nance as measures), then PREACTIVATION -> NEUTRAL POSITION -> ACTIVATION on the
// bench, then CANINE RETRACTION in the clinic with FORCE CONTROL (dynamometer). Lengthened by 2 s only for the two extra
// Bird Beak actions (pre-bend + rounding) and the dynamometer.
export const SC = { hook: [0, 2], tool: [2, 5], bending: [5, 26.6], check: [26.6, 28.8], act: [28.8, 33.3], clinic: [33.3, OUTRO_T0], outro: [OUTRO_T0, DURATION] };

// Fabrication (author's protocol), one continuous wire from end A (posterior arm, long reserve) to end B (canine arm).
// op.b = the bend formed (F1..F6); frac = part of its angle done by this op (STEP 03 / 04: a small Nance pre-bend marks
// the place, the Bird Beak completes the 180-degree rounding on the same arc).
export const OPS = [
  { id: 'S1', b: 'F1', n: 1, name: 'INITIAL BEND', tool: 'nance', t: 5.0, step: 5, kind: 'full', noMeas: true },
  { id: 'S2', b: 'F2', n: 2, name: '4 mm', tool: 'nance', t: 8.1, step: 4, gauge: true, kind: 'full' },
  { id: 'S3a', b: 'F3', n: 3, name: 'FIRST LOOP', tool: 'nance', t: 11.2, step: 5, gauge: true, kind: 'pre', frac: [0, 0.14] },
  { id: 'S3b', b: 'F3', n: 3, name: 'FIRST LOOP', tool: 'bird', t: 13.35, kind: 'bird', frac: [0.14, 1] },
  { id: 'S4a', b: 'F4', n: 4, name: 'SECOND LOOP', tool: 'nance', t: 15.8, step: 5, gauge: true, kind: 'pre', frac: [0, 0.14] },
  { id: 'S4b', b: 'F4', n: 4, name: 'SECOND LOOP', tool: 'bird', t: 17.95, kind: 'bird', frac: [0.14, 1] },
  { id: 'S5', b: 'F5', n: 5, name: 'SECOND LEG', tool: 'nance', t: 20.4, step: 5, gauge: true, innerStill: true, kind: 'full' },
  { id: 'S6', b: 'F6', n: 6, name: 'FINAL BEND', tool: 'nance', t: 23.5, step: 5, gauge: true, innerStill: true, kind: 'full' },
];
/** phases: measure [tM0,tM1], plier in [tIn0,tIn1], close [tC0,tC1], bend [tB0,tB1], open -> tO, out -> tL */
const K = {
  full: [0, 1.0, 0.7, 1.35, 1.35, 1.55, 1.65, 2.5, 2.7, 3.1],
  pre: [0, 0.9, 0.6, 1.15, 1.15, 1.3, 1.35, 1.65, 1.8, 2.15],
  bird: [0, 0.0, 0.0, 0.65, 0.65, 0.85, 0.95, 1.85, 2.05, 2.45],
};
export function opTimes(o) {
  const [tM0, tM1, tIn0, tIn1, tC0, tC1, tB0, tB1, tO, tL] = K[o.kind || 'full'].map((v) => o.t + v);
  return { tM0, tM1, tIn0, tIn1, tC0, tC1, tB0, tB1, tO, tL };
}
export const HOOK = { ghost: [-0.3, 1.3], plierIn: [0.9, 1.9] };
export const SHOW = { whole: [2.0, 3.3], steps: [3.3, 4.95] };          // scene 2: whole plier, then the stepped beak
export const DISP = [26.35, 27.0];                                    // finished loop, close-up (scene 4)
// S05 on the bench: 1 initial shape -> 2 smooth PLASTIC preactivation (documented shape) -> 3 preactivated shape ->
// 4 NEUTRAL POSITION between the two fixations -> 5 ELASTIC retraction activation (legs spread)
export const PRE = { morph: [29.0, 29.85], fig: [29.25, 30.05] };
export const ST = { place: [30.0, 30.35], attach: [30.1, 30.4], insert: [30.3, 30.85], neutral: [30.85, 31.55], activate: [31.55, 32.55], forces: [32.3, 33.3] };
// S06 clinic: canine 23 arm into the MAIN slot + ligature, posterior arm into the 26 auxiliary tube, neutral position,
// activation with the dynamometer (FORCE CONTROL), distal end cinched, forces + moment, gradual closure (time-lapse)
export const INS = { teethIn: [33.3, 33.8], loopIn: [33.65, 34.25], press: [34.25, 34.85], tie: [34.7, 34.95], neutral: [34.95, 35.6], activate: [35.6, 36.75], cinch: [36.75, 37.1] };
export const FS = { forces: [37.0, 37.45] };
export const BIO = { p: [37.5, 39.55] };

// minimal English typography [text, t0, t1, style]; per-step lines are built in film.js
export const TYPE = [
  ['HOW TO BEND', -0.3, 1.95, 'title'], ['A T-LOOP?', -0.1, 1.95, 'title_b'],
  ['TMA 0.017 × 0.025″', 2.2, 4.95, 'title2'], ['NANCE PLIERS', 2.45, 4.95, 'spec'], ['BIRD BEAK 139', 2.65, 4.95, 'spec2'], ['SCHEMATIC PLIER MODELS', 2.85, 4.95, 'note'],
  ['T-LOOP READY', 26.75, 28.7, 'title2s'],
  ['PREACTIVATION', 28.95, 30.2, 'title2s'], ['PLASTIC · ONE SMOOTH STEP', 29.05, 30.2, 'sub'],
  ['NEUTRAL POSITION', 30.75, 31.6, 'title2s'], ['NO LOAD BEFORE ACTIVATION', 30.85, 31.6, 'sub'],
  ['ACTIVATION', 31.6, 33.25, 'title2s'], ['ELASTIC · LEGS SPREAD', 31.7, 33.25, 'sub'],
];
