// CK WIRE LAB · EP03 — OMEGA LOOP — timeline (single source of timing). 40 s, no voice-over. Pure module (tools/cues.mjs).
import { clamp01, smooth, easeInOut, easeOut, lerp } from '../../../../legacy/ck-biomechanics-3d/ck-core/web/ease.js';
export { clamp01, smooth, easeInOut, easeOut, lerp };
export const win = (t, a, b, fi = 0.25, fo = 0.25) => Math.min(smooth((t - a) / fi), 1 - smooth((t - (b - fo)) / fo));

export const FPS = 30, DURATION = 40, OUTRO_T0 = 38.0;
// 0-2 hook · 2-5 material & tools · 5-29 fabrication (handout steps 2-10) · 29-32 final check · 32-38 clinic · 38-40 outro
export const SC = { hook: [0, 2], mat: [2, 5], fab: [5, 29], check: [29, 32], clinic: [32, OUTRO_T0], outro: [OUTRO_T0, DURATION] };
export const isClinic = (t) => t >= SC.clinic[0] && t < SC.outro[0];

// MARK: ruler + pencil mark at the loop position
export const MARK = { ruler: [5.05, 6.4], dot: [5.55, 5.9] };
// plier moves: approach (from behind the wire, along the beak axis), close, [bends], open, back off, travel, approach ...
// each op: grip = bend id where the round beak sits; dTh = angle increment (deg, sign of the bend); phases (absolute s)
// V2/V3 (author corrections): Ω — extra wrap at the MESIAL neck and the same at the crown (round top); distal plain 90 (deg)
export const OMEGA_EXTRA = 20;
export const OPS = [
  { step: 2, bend: 'N', dTh: -20, in: [6.45, 7.1], close: [7.1, 7.35], bend_t: [7.45, 8.55] },
  { step: 3, bend: 'N', dTh: -10, regrip: [9.05, 9.5], bend_t: [10.9, 11.6] },                     // same place: wire set 1-1.5 mm from the beak end
  { step: 4, bend: 'G1', dTh: +90, move: [12.0, 13.0], close: [13.0, 13.2], bend_t: [13.3, 14.4] },
  { step: 5, bend: 'G2', dTh: 0, move: [14.6, 15.6], close: [15.6, 15.8] },                        // reposition only
  { step: 6, bend: 'G2', dTh: +45, bend_t: [16.25, 17.25] },
  { step: 7, bend: 'G2', dTh: +45, bend_t: [18.6, 19.6] },
  { step: 8, bend: 'N', dTh: -(60 + OMEGA_EXTRA), move: [20.35, 21.2], close: [21.2, 21.35], bend_t: [21.45, 22.5] },   // V2: back at the mark, MESIAL 60 + 30 (narrowing)
  { step: 8, bend: 'G3', dTh: +OMEGA_EXTRA, move: [22.65, 23.45], close: [23.45, 23.6], bend_t: [23.7, 24.6] },  // V2: plier more backward on the crown, round the loop (Ω)
  { step: 9, bend: 'D', dTh: -90, move: [24.75, 25.45], close: [25.45, 25.6], bend_t: [25.7, 26.85], out: [26.9, 27.5] },   // V3: DISTAL 90 from the vertical leg: arms level
];
export const CLOSEUP = [9.5, 10.85];      // side macro of the grip level (1-1.5 mm from the beak end), step 3
export const DONE = [27.5, 29.0];
export const CHECK = { flip: [29.0, 29.8], dims: [29.9, 31.85] };
export const CLIN = { in: [32.0, 32.6], stop: [33.2, 37.9], arrow: [34.8, 37.9] };

// step chips (handout step numbers in brackets) — t0/t1 visible window
export const STEPS = [
  { n: 1, t: [5.0, 6.45], chip: 'STEP 01 — MARKING', hs: 2 },
  { n: 2, t: [6.45, 9.0], chip: 'STEP 02 — INITIAL BEND', hs: 3 },
  { n: 3, t: [9.0, 11.95], chip: 'STEP 03 — FORM THE CANT', hs: 4 },
  { n: 4, t: [11.95, 14.55], chip: 'STEP 04 — 90° BEND', hs: 5 },
  { n: 5, t: [14.55, 16.1], chip: 'STEP 05 — REPOSITION THE PLIERS', hs: 6 },
  { n: 6, t: [16.1, 18.4], chip: 'STEP 06 — INCREASE THE CANT', hs: 7 },
  { n: 7, t: [18.4, 20.3], chip: 'STEP 07 — CONTINUE THE LOOP', hs: 8 },
  { n: 8, t: [20.3, 24.7], chip: 'STEP 08 — FINAL REPOSITIONING', hs: 9 },
  { n: 9, t: [24.7, 27.5], chip: 'STEP 09 — COMPLETE THE OMEGA', hs: 10 },
  { n: 10, t: [29.0, 31.95], chip: 'STEP 10 — FINAL CHECK', hs: 11 },
];

export const TYPE = [
  ['HOW TO BEND', 0.05, 1.95, 'title'], ['AN OMEGA LOOP?', 0.2, 1.95, 'title_b'],
  ['MATERIAL & TOOLS', 2.05, 4.95, 'title2s'], ['SS 0.0215 × 0.025″', 2.2, 4.95, 'spec'], ['TWEED LOOP FORMING PLIERS', 2.45, 4.95, 'spec2'], ['MARKING PENCIL · MILLIMETRE RULER', 2.7, 4.95, 'note'],
  ['OMEGA LOOP READY', 27.6, 28.95, 'title2s'], ['BOTH ARMS HORIZONTAL · ONE LINE', 27.75, 28.95, 'sub'],
  ['CLINICAL APPLICATION', 32.05, 37.9, 'title2s'], ['OMEGA STOP · MESIAL TO THE MOLAR TUBE', 32.2, 37.9, 'sub'],
];
