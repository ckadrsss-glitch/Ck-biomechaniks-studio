// CK WIRE LAB · EP01 V5 — timeline (single source of timing). 55 s, no voice-over.
// Pure module (no DOM / three): tools/cues.mjs and tools/template.mjs import it.
import { clamp01, smooth, easeInOut, easeOut, lerp } from '../../../../legacy/ck-biomechanics-3d/ck-core/web/ease.js';
export { clamp01, smooth, easeInOut, easeOut, lerp };
export const win = (t, a, b, fi = 0.25, fo = 0.25) => Math.min(smooth((t - a) / fi), 1 - smooth((t - (b - fo)) / fo));

export const FPS = 30, DURATION = 55, OUTRO_T0 = 52.5;
// S01 hook · S02 tool · S03 fabrication · S04 dimension check · S05 preactivation · S06 states (neutral, activation)
// S07 force system (clinic) · S08 deactivation & M/F (clinic) · S09 references + outro
export const SC = { hook: [0, 2], tool: [2, 5], bending: [5, 25], check: [25, 28], pre: [28, 33], states: [33, 38], clinic: [38, 50.4], refs: [50.4, 52.5], outro: [52.5, 55] };

// V4 continuous sequential bending from end A (kept, author correction C3): 01 leg 1 base, 02 leg 1 top, 03 first 180°,
// 04 second 180° (T top complete), 05 leg 2 top, 06 leg 2 base. step = working step of the Nance (mm).
// V5 preactivation: de Castro 2015 group 40°° — 10° overbend at each of the four corners 01, 02, 05, 06.
export const OPS = [
  { id: 'F1', n: 1, tool: 'nance', t: 5.0, step: 5 },
  { id: 'F2', n: 2, tool: 'nance', t: 8.3, step: 5, gauge: true },
  { id: 'F3', n: 3, tool: 'bird', t: 11.6 },
  { id: 'F4', n: 4, tool: 'bird', t: 14.9 },
  { id: 'F5', n: 5, tool: 'nance', t: 18.2, step: 3, innerStill: true },
  { id: 'F6', n: 6, tool: 'nance', t: 21.5, step: 5, hold: true },
  { id: 'P1', tool: 'nance', t: 28.1, pre: true, step: 5 },
  { id: 'P2', tool: 'nance', t: 29.3, pre: true, hold: true, step: 3, innerStill: -1 },
  { id: 'P3', tool: 'nance', t: 30.5, pre: true, step: 3, innerStill: true },
  { id: 'P4', tool: 'nance', t: 31.7, pre: true, hold: true, step: 5 },
];
/** phases: measure [tM0,tM1], plier in [tIn0,tIn1], close [tC0,tC1], bend [tB0,tB1], open -> tO, out -> tL */
export function opTimes(o) {
  const k = o.pre ? [0, 0.3, 0.05, 0.45, 0.45, 0.57, 0.65, 0.98, 1.08, 1.2] : [0, 1.0, 0.7, 1.35, 1.35, 1.55, 1.65, 2.5, 2.7, 3.1];
  const [tM0, tM1, tIn0, tIn1, tC0, tC1, tB0, tB1, tO, tL] = k.map((v) => o.t + v);
  return { tM0, tM1, tIn0, tIn1, tC0, tC1, tB0, tB1, tO, tL };
}
export const HOOK = { ghost: [0.25, 1.3], plierIn: [0.9, 1.9] };
export const SHOW = { whole: [2.0, 3.3], steps: [3.3, 4.95] };          // scene 2: whole plier, then the stepped beak
export const DISP = [24.75, 25.4];                                    // finished loop turned onto the template (scene 4)
export const PRE = { ghost: [32.85, 34.2] };
// S06 on the bench (planar elastica between two schematic attachments, ibd 23 mm)
export const ST = { place: [33.0, 33.7], attach: [33.4, 33.9], insert: [33.9, 34.9], neutral: [34.9, 36.0], compare: [35.15, 36.05], activate: [36.05, 36.75], loaded: [36.75, 38.0] };
// S07–S08 in the clinic
export const INS = { teethIn: [38.0, 38.6], units: [38.25, 39.3], loopIn: [38.6, 39.3], insert: [39.3, 40.3], neutral: [40.3, 41.0], activate: [41.0, 41.7], cinch: [41.7, 42.0] };
export const FS = { forces: [42.0, 42.4], cr: [42.3, 42.7], eq: [42.6, 45.0], couple: [43.4, 45.0], offc: [45.0, 46.4] };
export const BIO = { p1: [46.4, 47.6], p2: [47.6, 48.8], p3: [48.8, 50.0], hold: [50.0, 50.4] };

// minimal English typography [text, t0, t1, style]; per-bend lines are built in film.js from the geometry
export const TYPE = [
  ['BEND IT.', 0.12, 1.95, 'title'], ['ACTIVATE IT.', 0.42, 1.95, 'title_b'], ['CONTROL IT.', 0.72, 1.95, 'title_c'],
  ['NANCE PLIERS + 139', 2.25, 4.95, 'title2'], ['TMA 0.017 × 0.025″', 2.55, 4.95, 'spec'], ['SCHEMATIC PLIER MODEL · STEPS 3/4/5/6 mm FROM SUPPLIER LISTINGS', 2.7, 4.95, 'note'],
  ['STATE 01 · FABRICATED LOOP', 25.15, 27.9, 'title2s'], ['5 · 5 · 7 · 10 mm — ON THE 1:1 TEMPLATE', 25.5, 27.9, 'spec'],
  ['PREACTIVATION · 4 × 10°', 28.05, 29.4, 'title2s'],
];
export const SOURCES = ['Viecilli & Freitas 2018 · Dental Press J Orthod', 'de Castro et al. 2015 · Korean J Orthod', 'Kuhlberg & Burstone 1997 · Am J Orthod Dentofacial Orthop', 'Hoenigl et al. 1995 · PMID 7625387'];
