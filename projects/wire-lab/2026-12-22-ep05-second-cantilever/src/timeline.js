// CK WIRE LAB · EP05 — SECOND CANTILEVER: fabrication & extrusion control — timeline (single source of timing). No voice.
// Pure module (also read by tools/cues.mjs).
import { clamp01, smooth, easeInOut, easeOut, lerp } from '../../../../legacy/ck-biomechanics-3d/ck-core/web/ease.js';
export { clamp01, smooth, easeInOut, easeOut, lerp };
export const win = (t, a, b, fi = 0.25, fo = 0.25) => Math.min(smooth((t - a) / fi), 1 - smooth((t - (b - fo)) / fo));

export const FPS = 30, DURATION = 52.4, OUTRO_T0 = 49.4;
// 0-3.2 hook (clinic: cantilever 1 extrudes 47) · 3.2-7.6 situation + measurement · 7.6-31.2 bench STEP 01-05a ·
// 31.2-43.8 clinic STEP 05b-07 · 43.8-49.4 biomechanics · 49.4 outro
export const SC = { hook: [0, 3.2], sit: [3.2, 7.6], bench: [7.6, 31.2], clinic2: [31.2, 43.8], bio: [43.8, OUTRO_T0], outro: [OUTRO_T0, DURATION] };
export const isBench = (t) => t >= SC.bench[0] && t < SC.bench[1];
export const SIT = { labels: [3.4, 7.5], slot: [4.6, 7.5], point: [5.2, 7.5], dim: [5.9, 7.5] };
export const STEPS = [
  { n: 1, t: [7.6, 10.0], chip: 'STEP 01 — WIRE SELECTION' },
  { n: 2, t: [10.0, 14.3], chip: 'STEP 02 — ANCHORAGE END' },
  { n: 3, t: [14.3, 22.5], chip: 'STEP 03 — WORKING ARM' },
  { n: 4, t: [22.5, 29.0], chip: 'STEP 04 — TERMINAL HOOK' },
  { n: 5, t: [29.0, 34.7], chip: 'STEP 05 — PASSIVE FIT' },
  { n: 6, t: [34.7, 39.9], chip: 'STEP 06 — ACTIVATION' },
  { n: 7, t: [39.9, 43.8], chip: 'STEP 07 — FINAL CONNECTION' },
];
// bench measurements
export const RUL1 = [10.15, 11.5];          // slot length on the wire (3.3 mm)
export const XFER = [14.4, 16.1];           // slot -> hook point distance transferred along the arm
// plier operations: approach (along the beak axis) -> close -> bend -> open -> leave. B2 is a thumb contour against the
// Bird Beak that still holds B1 (no regrip).
export const OPS = [
  { id: 'B1', tool: 'b1', t: 11.55, hold: 18.0 },
  { id: 'B2', tool: 'thumb', t: 16.15 },
  { id: 'B3', tool: 'b3', t: 18.5 },
  { id: 'B4', tool: 'b3', t: 20.45 },
  { id: 'B5', tool: 'b5', t: 22.75 },
  { id: 'B6', tool: 'b6', t: 25.0, bend: 1.25 },
];
export function opTimes(o) {
  const t = o.t, bd = o.bend ?? 0.9;
  if (o.tool === 'thumb') return { tIn0: t, tIn1: t, tC0: t, tC1: t, tB0: t + 0.35, tB1: t + 0.35 + bd + 0.3, tO: t + 1.6, tL: t + 1.6 };
  const tB1 = t + 0.62 + bd;
  return { tIn0: t, tIn1: t + 0.42, tC0: t + 0.42, tC1: t + 0.58, tB0: t + 0.62, tB1, tO: o.hold ?? tB1 + 0.12, tL: (o.hold ?? tB1 + 0.12) + 0.4 };
}
export const CUT = { in: [27.35, 27.75], snap: 27.98, out: [28.15, 28.55], fall: [27.98, 28.9] };
export const PASS = { show: [29.0, 31.25], ref: [29.5, 31.2] };   // finished wire separately + passive level vs cantilever 1
// bench camera views (keys): B buccal, O occlusal, D distal, Q three-quarter
export const BENCH_VIEW = [
  [7.6, 'B'], [17.95, 'B'], [18.4, 'O'], [22.45, 'O'], [22.8, 'B'], [24.55, 'B'], [24.95, 'D'], [28.7, 'D'], [29.3, 'B'], [29.6, 'B'], [31.2, 'Q'],
];
// clinic, STEP 05b-07: insertion with the Weingart (free end held lifted and buccal), engagement, release, recovery
export const INS = { in: [31.45, 31.85], slide: [31.85, 33.55], passive: [33.3, 34.9] };
export const ACT = { over: [34.85, 35.85], down: [35.95, 36.75], open: [36.8, 37.05], out: [37.05, 37.6], force: [37.4, 39.9] };
export const VIEWS7 = [[39.9, 41.15, 'SIDE VIEW'], [41.15, 42.45, 'FRONTAL VIEW (FROM DISTAL)'], [42.45, 43.8, 'OCCLUSAL VIEW']];
export const BIO = { c1: [44.0, 49.3], c2: [45.3, 49.3], anchor: [46.4, 49.3], sum: [47.6, 49.3] };
// titles / notes: [text, t0, t1, style]
export const TYPE = [
  ['CANTILEVER 1 UPRIGHTS 47', 0.15, 3.25, 'title2s'], ['AND EXTRUDES IT', 0.55, 3.25, 'title_b2'],
  ['THE SECOND CANTILEVER — FABRICATION & EXTRUSION CONTROL', 1.1, 3.25, 'sub'],
  ['47 TIPPED · 46 MISSING · 43–45 ANCHOR SEGMENT', 3.4, 7.5, 'note_top'],
  ['MEASURE THIS CASE: SLOT → HOOK POINT', 5.9, 7.5, 'spec'],
  ['ORIGINAL DOUBLE-CANTILEVER DESIGN · SLOT AT 44–45 · SCHEMATIC FORCE ARROWS', 44.0, 49.3, 'note'],
];
