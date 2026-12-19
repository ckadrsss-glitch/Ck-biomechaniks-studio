// CK WIRE LAB · EP04 — HELICAL BULBOUS LOOP — timeline (single source of timing). 46.5 s, no voice-over. Pure module
// (also read by tools/cues.mjs).
import { clamp01, smooth, easeInOut, easeOut, lerp } from '../../../../legacy/ck-biomechanics-3d/ck-core/web/ease.js';
export { clamp01, smooth, easeInOut, easeOut, lerp };
export const win = (t, a, b, fi = 0.25, fo = 0.25) => Math.min(smooth((t - a) / fi), 1 - smooth((t - (b - fo)) / fo));

export const FPS = 30, DURATION = 46.5, OUTRO_T0 = 44.5;
// 0-2.5 hook (finished loop, camera turns to show the 1.5 turns) · 2.5-5 material & tools · 5-32 fabrication (handout
// items 2-10) · 32-38 final check (item 11) · 38-44.5 clinical application · 44.5-46.5 outro
export const SC = { hook: [0, 2.5], mat: [2.5, 5], fab: [5, 32], check: [32, 38.0], clinic: [38.0, OUTRO_T0], outro: [OUTRO_T0, DURATION] };
export const isClinic = (t) => t >= SC.clinic[0] && t < SC.clinic[1];
export const CLIN = { in: [38.0, 39.35], act: [39.45, 40.35], force: [40.0, 43.15], close: [40.85, 43.15], zoom: [43.1, 44.1] };

// STEP 01 / 04 pencil marks: ruler window + the moment the dot appears
export const MARK1 = { ruler: [5.05, 6.25], dot: [5.55, 5.85] };
export const MARK2 = { ruler: [12.1, 14.95], dot: [13.15, 13.45] };
// coil wrap done in the first grip (the free leg must not reach the concave beak), then the plier moves along the coil
export const WRAP_A = 280;
// plier track per station: in (approach along the beak axis from behind) -> close -> bends -> out (slide off, then open).
// bend: F = first bend at the mark (tip section), T = helix (finger round the .075 section, grip H at the 5.5 mm mark,
// then grip G on the coil), P = finger alignment of the distal leg (no plier move), D = distal leg at the loop base.
// dTh in degrees (+ = left turn for F / D; T negative = right turn; P = out-of-plane, filled in by the film).
export const OPS = [
  { step: 2, bend: 'F', dTh: +90, in: [6.35, 6.95], close: [6.95, 7.2], bend_t: [7.35, 8.5] },
  { step: 3, bend: 'F', dTh: +30, bend_t: [9.2, 10.0], out: [11.25, 11.95] },
  { step: 5, bend: 'T', grip: 'H', dTh: -WRAP_A, in: [15.05, 15.75], close: [15.75, 16.0], bend_t: [16.4, 19.3], out: [19.45, 20.1] },
  { step: 6, bend: 'T', grip: 'G', dTh: null, in: [20.25, 20.85], close: [20.85, 21.1], bend_t: [21.35, 23.95] },   // rest of the 1.5 turns
  { step: 6, bend: 'P', grip: 'G', dTh: null, bend_t: [24.25, 24.95], out: [25.1, 25.8] },                          // finger: leg toward the plane
  { step: 8, bend: 'D', dTh: 0, in: [28.05, 28.75], close: [28.75, 29.0] },
  { step: 9, bend: 'D', dTh: null, bend_t: [29.35, 30.75], out: [30.95, 31.65] },
];
export const SYM = [25.9, 27.95];
export const CHECK = { dims: [32.25, 34.55], orbit: [34.6, 35.5], angled: [35.5, 36.25], turn: [36.3, 36.95], flat: [37.0, 37.9] };
export const HOOK = { orbit: [0.35, 2.2] };

// step chips (handout item numbers) — visible window
export const STEPS = [
  { n: 1, t: [5.0, 6.3], chip: 'STEP 01 — MARK THE WIRE', hs: 2 },
  { n: 2, t: [6.3, 8.9], chip: 'STEP 02 — BEND 90°', hs: 3 },
  { n: 3, t: [8.9, 12.0], chip: 'STEP 03 — ADD 30°', hs: 4 },
  { n: 4, t: [12.0, 15.0], chip: 'STEP 04 — MARK 5.5 MM', hs: 5 },
  { n: 5, t: [15.0, 20.2], chip: 'STEP 05 — FORM THE HELIX', hs: 6 },
  { n: 6, t: [20.2, 25.85], chip: 'STEP 06 — COMPLETE 1.5 TURNS', hs: 7 },
  { n: 7, t: [25.85, 28.0], chip: 'STEP 07 — CHECK SYMMETRY', hs: 8 },
  { n: 8, t: [28.0, 29.2], chip: 'STEP 08 — POSITION THE PLIERS', hs: 9 },
  { n: 9, t: [29.2, 32.0], chip: 'STEP 09 — BEND THE DISTAL LEG', hs: 10 },
  { n: 10, t: [32.0, 37.95], chip: 'STEP 10 — FINAL CHECK', hs: 11 },
];

export const TYPE = [
  ['HOW TO BEND A', 0.05, 2.45, 'title'], ['HELICAL BULBOUS LOOP?', 0.2, 2.45, 'title_b'],
  ['MATERIAL & TOOLS', 2.55, 4.95, 'title2s'], ['SS 0.020 × 0.025″', 2.7, 4.95, 'spec'], ['TWEED OMEGA LOOP BENDING PLIERS', 2.95, 4.95, 'spec2'], ['MARKING PENCIL · MILLIMETRE RULER', 3.2, 4.95, 'note'],
  ['CLINICAL APPLICATION', 38.45, 40.75, 'title2s'], ['0.020 × 0.025″ WIRE · 0.022″ SLOTS', 38.6, 40.75, 'sub'],
  ['SPACE CLOSURE · TIME-LAPSE', 40.85, 44.3, 'title2s'],
];
