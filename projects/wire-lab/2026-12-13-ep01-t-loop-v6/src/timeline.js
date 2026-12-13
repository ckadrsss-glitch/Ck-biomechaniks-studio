// CK WIRE LAB · EP01 V6 — timeline (single source of timing). 60 s, no voice-over.
// Pure module (no DOM / three): tools/cues.mjs and tools/template.mjs import it.
import { clamp01, smooth, easeInOut, easeOut, lerp } from '../../../../legacy/ck-biomechanics-3d/ck-core/web/ease.js';
export { clamp01, smooth, easeInOut, easeOut, lerp };
export const win = (t, a, b, fi = 0.25, fo = 0.25) => Math.min(smooth((t - a) / fi), 1 - smooth((t - (b - fo)) / fo));

export const FPS = 30, DURATION = 60, OUTRO_T0 = 57.5;
// S01 hook · S02 material & tools · S03 fabrication · S04 template check · S05 preactivation by curvature · S06 neutral position
// S07 clinical insertion & activation · S08 force system · S09 deactivation · S10 references + outro (brief V6 §18)
export const SC = { hook: [0, 2], tool: [2, 5], bending: [5, 25], check: [25, 28], pre: [28, 34], states: [34, 38], clinic: [38, 56], refs: [56, 57.5], outro: [57.5, 60] };

// Fabrication (V4/V5, kept): continuous sequential bending from end A: 01 leg 1 base, 02 leg 1 top, 03 first 180°, 04 second
// 180° (T top complete), 05 leg 2 top, 06 leg 2 base. step = working step of the Nance (mm).
// Preactivation V6 (curvature, Viecilli & Freitas 2018 Fig 2 after Kuhlberg & Burstone 1997), again from end A to end B:
// corner 01 · arm α curvature (2 increments) · corner 02 · ear 03 opened · ear 04 opened · corner 05 · corner 06 · arm β (2).
export const OPS = [
  { id: 'F1', n: 1, tool: 'nance', t: 5.0, step: 5 },
  { id: 'F2', n: 2, tool: 'nance', t: 8.3, step: 5, gauge: true },
  { id: 'F3', n: 3, tool: 'bird', t: 11.6 },
  { id: 'F4', n: 4, tool: 'bird', t: 14.9 },
  { id: 'F5', n: 5, tool: 'nance', t: 18.2, step: 3, innerStill: true },
  { id: 'F6', n: 6, tool: 'nance', t: 21.5, step: 5, hold: true },
  ...[
    // 139 round beak inside the new arc; tool side per op chosen by the jaw-collision QA (qa.cjs: 0 wire-in-jaw hits):
    // arms + ear 03 'birdR', ear 04 'bird' (ears: round beak inside the ear, the return segment gripped). Each corner next
    // to an arm is closed BEFORE that arm is curved (01 -> arm α, 06 -> arm β): straight Nance jaws never hold a curved arm.
    ['P3', 'nance', { step: 5 }], ['P1', 'birdR'], ['P2', 'birdR'], ['P4', 'nance', { step: 3, innerStill: true }], ['P5', 'birdR'], ['P6', 'bird'],
    ['P7', 'nance', { step: 3, innerStill: true }], ['P8', 'nance', { step: 5 }], ['P9', 'bird'], ['P10', 'bird'],
  ].map(([id, tool, o = {}], i) => ({ id, tool, t: 28.12 + i * 0.5, pre: true, ...o })),
];
/** phases: measure [tM0,tM1], plier in [tIn0,tIn1], close [tC0,tC1], bend [tB0,tB1], open -> tO, out -> tL */
export function opTimes(o) {
  const k = o.pre ? [0, 0.14, 0.02, 0.17, 0.17, 0.22, 0.24, 0.4, 0.44, 0.49] : [0, 1.0, 0.7, 1.35, 1.35, 1.55, 1.65, 2.5, 2.7, 3.1];
  const [tM0, tM1, tIn0, tIn1, tC0, tC1, tB0, tB1, tO, tL] = k.map((v) => o.t + v);
  return { tM0, tM1, tIn0, tIn1, tC0, tC1, tB0, tB1, tO, tL };
}
export const HOOK = { ghost: [0.25, 1.3], plierIn: [0.9, 1.9] };
export const SHOW = { whole: [2.0, 3.3], steps: [3.3, 4.95] };          // scene 2: whole plier, then the stepped beak
export const DISP = [24.75, 25.4];                                    // finished loop turned onto the template (scene 4)
export const PRE = { ghost: [33.15, 34.3], fig: [33.15, 34.1] };      // fabricated ghost + digitised Fig 2 over the free preactivated loop
// S06 on the bench (planar elastica between two schematic attachments, 23 mm): insertion -> neutral position
export const ST = { place: [34.0, 34.6], attach: [34.2, 34.7], insert: [34.6, 35.7], neutral: [35.7, 38.0] };
// S07 clinic: units, insertion, neutral, activation (elastic), cinch
export const INS = { teethIn: [38.0, 38.6], units: [38.25, 40.0], loopIn: [38.9, 39.6], insert: [39.6, 40.8], neutral: [40.8, 42.0], activate: [42.0, 43.3], cinch: [43.3, 43.7] };
// S08 force system
export const FS = { forces: [44.0, 44.5], cr: [44.3, 44.8], eq: [44.6, 46.6], couple: [46.5, 48.1], mf: [48.0, 50.0] };
// S09 deactivation: biological movement over time (illustrative) + qualitative force / M-F trend
export const BIO = { p1: [50.0, 52.0], p2: [52.0, 54.0], p3: [54.0, 55.6], hold: [55.6, 56.0] };

// minimal English typography [text, t0, t1, style]; per-bend lines are built in film.js from the geometry
export const TYPE = [
  ['HOW TO BEND', 0.12, 1.95, 'title'], ['A T-LOOP?', 0.42, 1.95, 'title_b'],
  ['TMA 0.017 × 0.025″', 2.2, 4.95, 'title2'], ['NANCE · BIRD BEAK 139', 2.5, 4.95, 'spec'], ['SCHEMATIC PLIER MODELS · CATALOGUE DIMENSIONS NOT VERIFIED', 2.7, 4.95, 'note'],
  ['FABRICATED T-LOOP', 25.15, 27.9, 'title2s'], ['BURSTONE-INSPIRED T-LOOP', 25.35, 27.9, 'title_s2'],
  ['PREACTIVATION BY CURVATURE', 28.05, 33.1, 'title2s'],
];
export const SOURCES = [
  'Burstone 1982 · Am J Orthod 82:361 · design reference (full text not accessed)',
  'Kuhlberg & Burstone 1997 · Am J Orthod Dentofacial Orthop 112:12',
  'Viecilli & Freitas 2018 · Dental Press J Orthod 23(1):108 · Fig 1, 2, 3',
  'de Castro et al. 2015 · Korean J Orthod 45:198 · neutral position, trends',
  'Hoenigl et al. 1995 · Am J Orthod Dentofacial Orthop 108:149 · other design',
];
