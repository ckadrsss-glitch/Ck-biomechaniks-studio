// CK WIRE LAB · EP01 V4 — timeline (single source of timing). 40 s, no voice-over.
// Pure module (no DOM / three): tools/cues.mjs and tools/template.mjs import it.
import { clamp01, smooth, easeInOut, easeOut, lerp } from '../../../../legacy/ck-biomechanics-3d/ck-core/web/ease.js';
export { clamp01, smooth, easeInOut, easeOut, lerp };
export const win = (t, a, b, fi = 0.25, fo = 0.25) => Math.min(smooth((t - a) / fi), 1 - smooth((t - (b - fo)) / fo));

export const FPS = 30, DURATION = 40, OUTRO_T0 = 37.5;
export const SC = { hook: [0, 2], tool: [2, 5], bending: [5, 25], check: [25, 28], pre: [28, 32], clinic: [32, 37.5], outro: [37.5, 40] };

// V4: continuous sequential bending from end A (author brief V4): 01 leg 1 base, 02 leg 1 top, 03 first 180°, 04 second
// 180° (the T top is complete), 05 leg 2 top, 06 leg 2 base. step = working step of the Nance (mm).
export const OPS = [
  { id: 'F1', n: 1, tool: 'nance', t: 5.0, step: 5 },
  { id: 'F2', n: 2, tool: 'nance', t: 8.3, step: 5, gauge: true },
  { id: 'F3', n: 3, tool: 'bird', t: 11.6 },
  { id: 'F4', n: 4, tool: 'bird', t: 14.9 },
  { id: 'F5', n: 5, tool: 'nance', t: 18.2, step: 3, innerStill: true },
  { id: 'F6', n: 6, tool: 'nance', t: 21.5, step: 5, hold: true },
  { id: 'P1', tool: 'nance', t: 28.25, pre: true, step: 5 },
  { id: 'P2', tool: 'nance', t: 29.95, pre: true, hold: true, step: 5 },
];
/** phases: measure [tM0,tM1], plier in [tIn0,tIn1], close [tC0,tC1], bend [tB0,tB1], open -> tO, out -> tL */
export function opTimes(o) {
  const k = o.pre ? [0, 0.35, 0.05, 0.55, 0.55, 0.7, 0.8, 1.3, 1.42, 1.7] : [0, 1.0, 0.7, 1.35, 1.35, 1.55, 1.65, 2.5, 2.7, 3.1];
  const [tM0, tM1, tIn0, tIn1, tC0, tC1, tB0, tB1, tO, tL] = k.map((v) => o.t + v);
  return { tM0, tM1, tIn0, tIn1, tC0, tC1, tB0, tB1, tO, tL };
}
export const HOOK = { ghost: [0.25, 1.3], plierIn: [0.9, 1.9] };
export const SHOW = { whole: [2.0, 3.3], steps: [3.3, 4.95] };          // scene 2: whole plier, then the stepped beak
export const DISP = [24.75, 25.4];                                    // finished loop turned onto the template (scene 4)
export const PRE = { ghost: [31.45, 32.0], display: [31.5, 31.95] };
export const INS = { teethIn: [32.0, 32.5], loopIn: [32.15, 32.85], tube: [32.85, 33.35], engage: [33.4, 34.0], click: 33.98, activate: [34.1, 34.75], cinch: [34.75, 35.05] };
export const BIO = { bone: [35.0, 35.4], forces: [35.1, 35.5], tip: [35.4, 36.3], upright: [36.3, 37.2], hold: [37.2, 37.5] };

// minimal English typography [text, t0, t1, style]; per-bend lines are built in film.js from the geometry
export const TYPE = [
  ['HOW TO BEND', 0.15, 1.95, 'title'], ['A T-LOOP?', 0.3, 1.95, 'title_b'],
  ['NANCE PLIERS', 2.25, 4.95, 'title2'], ['TMA 0.017 × 0.025″', 2.55, 4.95, 'spec'],
  ['DIMENSION CHECK', 25.15, 27.9, 'title2'], ['5 · 5 · 7 · 10 mm — ON THE 1:1 TEMPLATE', 25.5, 27.9, 'spec'],
  ['PREACTIVATION', 28.1, 31.95, 'title2'],
  ['INSTALLATION', 32.3, 33.4, 'title2'], ['NEUTRAL POSITION', 33.45, 34.05, 'title2'], ['ACTIVATION', 34.1, 35.15, 'title2'],
  ['EQUAL & OPPOSITE MOMENTS', 35.2, 36.25, 'claim'], ['M/F ↑ AS THE LOOP DEACTIVATES', 36.3, 37.45, 'claim'],
];
export const SOURCES = 'Burstone 1982 · Kuhlberg & Burstone 1997 · Viecilli & Freitas 2018 · de Castro 2015';
