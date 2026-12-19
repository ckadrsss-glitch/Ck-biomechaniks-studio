// CK WIRE LAB · EP04 — CLOSING LOOP — timeline (single source of timing). 40 s, no voice-over. Pure module (tools/cues.mjs).
import { clamp01, smooth, easeInOut, easeOut, lerp } from '../../../../legacy/ck-biomechanics-3d/ck-core/web/ease.js';
export { clamp01, smooth, easeInOut, easeOut, lerp };
export const win = (t, a, b, fi = 0.25, fo = 0.25) => Math.min(smooth((t - a) / fi), 1 - smooth((t - (b - fo)) / fo));

export const FPS = 30, DURATION = 46.5, OUTRO_T0 = 44.5;
// 0-2 hook · 2-5 material & tools · 5-32 fabrication (handout items 2-10) · 32-38 final check (item 11)
// · 38-44.5 clinical application (V3, author brief: space closure time-lapse) · 44.5-46.5 outro
// (0-38 s is the approved fabrication part: its times are fixed numbers, independent of the clinic and the outro)
export const SC = { hook: [0, 2], mat: [2, 5], fab: [5, 32], check: [32, 38.0], clinic: [38.0, OUTRO_T0], outro: [OUTRO_T0, DURATION] };
export const isClinic = (t) => t >= SC.clinic[0] && t < SC.clinic[1];
// clinic: dip-in + pull-back from the loop · activation (arms spread, distal arm slides through 25/26) · force vectors ·
// time-lapse closure (teeth approach, loop deactivates) · close-up of the closed space
export const CLIN = { in: [38.0, 39.35], act: [39.45, 40.35], force: [40.0, 43.15], close: [40.85, 43.15], zoom: [43.1, 44.1] };

// STEP 01 / 04 pencil marks: ruler window + the moment the dot appears
export const MARK1 = { ruler: [5.05, 6.25], dot: [5.55, 5.85] };
export const MARK2 = { ruler: [12.1, 14.95], dot: [13.15, 13.45] };
// plier track per station: in (approach along the beak axis from behind) -> close -> bends -> out (slide off, then open).
// bend: F = first bend at the mark (smallest step), T = round top (1.9 mm step), D = distal leg (smallest step).
// dTh in degrees (+ = left turn of the wire's running direction).
export const OPS = [
  { step: 2, bend: 'F', dTh: +90, in: [6.35, 6.95], close: [6.95, 7.2], bend_t: [7.35, 8.5] },
  { step: 3, bend: 'F', dTh: +15, bend_t: [9.2, 10.0], out: [11.25, 11.95] },
  { step: 5, bend: 'T', dTh: -180, in: [15.05, 15.75], close: [15.75, 16.0], bend_t: [16.4, 19.2] },      // one movement, plier still
  { step: 6, bend: 'T', dTh: -9, bend_t: [20.3, 21.0] },                                                   // short pushes across the neck (V2: 9+8+7 = 24 -> top 204 deg, neck almost closed)
  { step: 6, bend: 'T', dTh: -8, bend_t: [21.7, 22.4] },
  { step: 6, bend: 'T', dTh: -7, bend_t: [23.1, 23.8], out: [24.6, 25.4] },
  { step: 8, bend: 'D', dTh: 0, in: [28.05, 28.75], close: [28.75, 29.0] },
  { step: 9, bend: 'D', dTh: +99, bend_t: [29.35, 30.75], out: [30.95, 31.65] },
];
export const SYM = [25.6, 27.95];
export const CHECK = { dims: [32.25, 35.45], turn: [35.5, 36.35], flat: [36.45, 37.9] };

// step chips (handout item numbers) — visible window
export const STEPS = [
  { n: 1, t: [5.0, 6.3], chip: 'STEP 01 — MARK THE WIRE', hs: 2 },
  { n: 2, t: [6.3, 8.9], chip: 'STEP 02 — FIRST 90° BEND', hs: 3 },
  { n: 3, t: [8.9, 12.0], chip: 'STEP 03 — ADD 15°', hs: 4 },
  { n: 4, t: [12.0, 15.0], chip: 'STEP 04 — MARK 5.5 MM', hs: 5 },
  { n: 5, t: [15.0, 20.0], chip: 'STEP 05 — FORM THE LOOP', hs: 6 },
  { n: 6, t: [20.0, 25.0], chip: 'STEP 06 — CLOSE THE NECK', hs: 7 },
  { n: 7, t: [25.0, 28.0], chip: 'STEP 07 — CHECK SYMMETRY', hs: 8 },
  { n: 8, t: [28.0, 29.2], chip: 'STEP 08 — POSITION THE PLIERS', hs: 9 },
  { n: 9, t: [29.2, 32.0], chip: 'STEP 09 — BEND THE DISTAL LEG', hs: 10 },
  { n: 10, t: [32.0, 37.95], chip: 'STEP 10 — FINAL CHECK', hs: 11 },
];

export const TYPE = [
  ['HOW TO BEND', 0.05, 1.95, 'title'], ['A CLOSING LOOP?', 0.2, 1.95, 'title_b'],
  ['MATERIAL & TOOLS', 2.05, 4.95, 'title2s'], ['SS 0.0215 × 0.028″', 2.2, 4.95, 'spec'], ['TWEED LOOP FORMING PLIERS', 2.45, 4.95, 'spec2'], ['MARKING PENCIL · MILLIMETRE RULER', 2.7, 4.95, 'note'],

  ['CLINICAL APPLICATION', 38.45, 40.75, 'title2s'], ['0.0215 × 0.028″ WIRE · 0.022 × 0.028″ SLOTS', 38.6, 40.75, 'sub'],
  ['SPACE CLOSURE · TIME-LAPSE', 40.85, 44.3, 'title2s'],
];
