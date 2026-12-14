// CK WIRE LAB · EP01 V7 — timeline (single source of timing). 40 s, no voice-over. SIMPLE CLINICAL PROTOCOL.
// Pure module (no DOM / three): tools/cues.mjs and tools/template.mjs import it.
import { clamp01, smooth, easeInOut, easeOut, lerp } from '../../../../legacy/ck-biomechanics-3d/ck-core/web/ease.js';
export { clamp01, smooth, easeInOut, easeOut, lerp };
export const win = (t, a, b, fi = 0.25, fo = 0.25) => Math.min(smooth((t - a) / fi), 1 - smooth((t - (b - fo)) / fo));

export const FPS = 30, DURATION = 40, OUTRO_T0 = 37.7;
// brief V7 §6: 0-2 hook · 2-5 material & tools · 5-25 fabrication · 25-28 finished loop 4 / 5 / 10 mm · 28-32 activation
// (legs spread) · 32-38 canine main slot, closing forces, gradual closure · 38-40 CK logo + WIRE LAB
export const SC = { hook: [0, 2], tool: [2, 5], bending: [5, 25], check: [25, 28], act: [28, 32], clinic: [32, OUTRO_T0], outro: [OUTRO_T0, DURATION] };

// Fabrication: one continuous wire from end A (posterior arm) to end B (canine arm):
// 01 arm -> leg 4 · 02 leg 4 -> first horizontal (the 4 mm step of the Nance is the gauge) · 03 first rounding ·
// 04 second rounding (upper horizontal complete) · 05 second horizontal -> leg 5 · 06 leg 5 -> second arm.
export const OPS = [
  { id: 'F1', n: 1, tool: 'nance', t: 5.0, step: 5 },
  { id: 'F2', n: 2, tool: 'nance', t: 8.3, step: 4, gauge: true },
  { id: 'F3', n: 3, tool: 'bird', t: 11.6 },
  { id: 'F4', n: 4, tool: 'bird', t: 14.9 },
  { id: 'F5', n: 5, tool: 'nance', t: 18.2, step: 3, innerStill: true },
  { id: 'F6', n: 6, tool: 'nance', t: 21.5, step: 5, hold: true },
];
/** phases: measure [tM0,tM1], plier in [tIn0,tIn1], close [tC0,tC1], bend [tB0,tB1], open -> tO, out -> tL */
export function opTimes(o) {
  const k = [0, 1.0, 0.7, 1.35, 1.35, 1.55, 1.65, 2.5, 2.7, 3.1];
  const [tM0, tM1, tIn0, tIn1, tC0, tC1, tB0, tB1, tO, tL] = k.map((v) => o.t + v);
  return { tM0, tM1, tIn0, tIn1, tC0, tC1, tB0, tB1, tO, tL };
}
export const HOOK = { ghost: [-0.3, 1.3], plierIn: [0.9, 1.9] };
export const SHOW = { whole: [2.0, 3.3], steps: [3.3, 4.95] };          // scene 2: whole plier, then the stepped beak
export const DISP = [24.75, 25.4];                                    // finished loop on the template (scene 4)
// S05 activation demo on the bench: ONE short preactivation (documented curvature, Viecilli & Freitas 2018 Fig 2), the loop
// placed between two schematic fixations (1 mm height difference, as in the clinic), neutral, then the legs spread (elastic)
export const PRE = { morph: [28.15, 28.85], fig: [28.35, 29.2] };
export const ST = { place: [29.1, 29.45], attach: [29.2, 29.5], insert: [29.4, 29.95], neutral: [29.95, 30.15], activate: [30.15, 31.3], forces: [31.0, 32.0] };
// S06 clinic: teeth, posterior arm threaded into the 26 auxiliary tube, canine arm pressed into the canine MAIN slot + ligature,
// pull distally through the 26 tube (activation), excess cut + cinch, closing forces, gradual closure (time-lapse)
export const INS = { teethIn: [32.0, 32.5], loopIn: [32.35, 32.95], press: [32.95, 33.55], tie: [33.4, 33.65], activate: [33.65, 34.5], cinch: [34.5, 34.85] };
export const FS = { forces: [34.7, 35.2] };
export const BIO = { p: [35.3, 37.5] };

// minimal English typography [text, t0, t1, style]; per-bend lines are built in film.js from the geometry
export const TYPE = [
  ['HOW TO BEND', -0.3, 1.95, 'title'], ['A T-LOOP?', -0.1, 1.95, 'title_b'],
  ['TMA 0.017 × 0.025″', 2.2, 4.95, 'title2'], ['NANCE PLIERS', 2.45, 4.95, 'spec'], ['BIRD BEAK 139', 2.65, 4.95, 'spec2'], ['SCHEMATIC PLIER MODELS', 2.85, 4.95, 'note'],
  ['T-LOOP READY', 25.15, 27.9, 'title2s'],
  ['ACTIVATION', 28.05, 31.95, 'title2s'],
];
