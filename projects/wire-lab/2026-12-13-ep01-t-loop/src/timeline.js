// CK WIRE LAB · EP01 T-LOOP — single source of timing (film, typography and sound cues all read this file).
// Pure module (no DOM / three): `node tools/cues.mjs` imports it to write the sound cue list.
export { clamp01, smooth, easeInOut, easeOut, lerp, ramp, win } from '../../../../legacy/ck-biomechanics-3d/ck-core/web/ease.js';

export const FPS = 30;
export const OUTRO_T0 = 27.0;
export const DURATION = 30.0;                       // 27 s of content + 3 s brand outro (ck-core brand.js, unchanged)

export const SC = {                                 // scene windows (s)
  hook: [0, 3], material: [3, 5], bending: [5, 15], final: [15, 17], install: [17, 21], biomech: [21, 27], outro: [27, 30],
};

// ---- fabrication schedule (scene 3). Order verified collision-free by tools/fab_order_check.mjs:
//      F1, F2 (anterior leg) -> F3 (anterior T end) -> F6, F5 (posterior leg) -> F4 (posterior T end, closes the T)
//      -> P1..P4 preactivation -> CUT. Tool changes only where the required working surface changes.
export const OPS = [
  { id: 'F1', tool: 'rect', t: 5.00, bend: 0.62, hookGrip: true },
  { id: 'F2', tool: 'rect', t: 6.15, bend: 0.50 },
  { id: 'F3', tool: 'loop', t: 7.45, bend: 0.62 },
  { id: 'F6', tool: 'rect', t: 8.75, bend: 0.44 },
  { id: 'F5', tool: 'rect', t: 9.65, bend: 0.44 },
  { id: 'F4', tool: 'loop', t: 10.75, bend: 0.62 },
  { id: 'P1', tool: 'rect', t: 12.00, bend: 0.16 },
  { id: 'P2', tool: 'rect', t: 12.55, bend: 0.16 },
  { id: 'P3', tool: 'rect', t: 13.10, bend: 0.16 },
  { id: 'P4', tool: 'rect', t: 13.65, bend: 0.16 },
  { id: 'CUT', tool: 'cut', t: 14.22, bend: 0.16 },
];
// phase offsets inside one op (s): wire re-grip move, plier advance, close, bend, open, retract
export const PH = { move: 0.16, adv: [0.10, 0.22], close: [0.20, 0.28], bend0: 0.32, open: 0.12, retract: 0.12 };
export function opTimes(op) {
  if (op.hookGrip) return { tA: op.t, tMove1: op.t, tAdv0: op.t, tAdv1: op.t, tC0: op.t, tC1: op.t, tB0: op.t + 0.2, tB1: op.t + 0.2 + op.bend, tO: op.t + 0.2 + op.bend + PH.open, tL: op.t + 0.2 + op.bend + PH.open + PH.retract };
  const fast = op.id[0] === 'P' ? 0.6 : 1;            // preactivation (corner overbend) steps are shorter
  const tB0 = op.t + PH.bend0 * fast, tB1 = tB0 + op.bend;
  return { tA: op.t, tMove1: op.t + PH.move * fast, tAdv0: op.t + PH.adv[0] * fast, tAdv1: op.t + PH.adv[1] * fast,
    tC0: op.t + PH.close[0] * fast, tC1: op.t + PH.close[1] * fast, tB0, tB1, tO: tB1 + PH.open * fast, tL: tB1 + (PH.open + PH.retract) * fast };
}
// hook: the rectangular plier enters and grips the straight wire
export const HOOK = { ghost: [0.35, 1.15], plierIn: [1.0, 2.15], grip: [2.15, 2.45] };

// ---- installation & activation (scene 5) -------------------------------------------------------------------------
export const INS = {
  teethIn: [17.0, 17.6], loopIn: [17.35, 18.25], tube: [18.25, 18.85], engage: [18.95, 19.65], click: 19.62,
  activate: [19.8, 20.55], cinch: [20.55, 20.95],
};
// ---- biomechanics (scene 6) ---------------------------------------------------------------------------------------
export const BIO = { bone: [21.0, 21.5], forces: [21.3, 21.8], tip: [21.9, 24.0], upright: [24.2, 26.4], hold: [26.4, 27.0] };

// ---- typography (minimal, English). [text, t0, t1, style] ---------------------------------------------------------
export const TYPE = [
  ['T-LOOP', 0.15, 2.85, 'title'], ['FROM WIRE TO BIOMECHANICS', 0.45, 2.85, 'subtitle'],
  ['TMA · β-TITANIUM', 3.05, 4.95, 'spec'], ['0.017 × 0.025 in', 3.25, 4.95, 'specBig'],
  ['RECTANGULAR BENDING PLIER', 4.0, 7.2, 'tool'],
  ['LOOP-FORMING PLIER', 7.25, 8.6, 'tool'], ['RECTANGULAR BENDING PLIER', 8.62, 10.6, 'tool'],
  ['LOOP-FORMING PLIER', 10.62, 11.95, 'tool'], ['RECTANGULAR BENDING PLIER', 11.97, 14.15, 'tool'], ['WIRE CUTTER', 14.18, 14.95, 'tool'],
  ['PREACTIVATION · OVERBEND × 4', 12.05, 14.15, 'step'], ['TRIM', 14.22, 14.95, 'step'],
  ['T-LOOP', 15.1, 16.95, 'title2'],
  ['ACTIVATION', 19.75, 20.98, 'title2'],
  ['EQUAL & OPPOSITE MOMENTS', 21.6, 24.1, 'claim'], ['M/F ↑  ROOTS FOLLOW', 24.2, 26.95, 'claim'],
];
// per-op step chip: bend number and geometric angle of the design (90 / 180 degrees come from the loop geometry)
export const STEP = { F1: '1/6 · 90°', F2: '2/6 · 90°', F3: '3/6 · 180°', F6: '4/6 · 90°', F5: '5/6 · 90°', F4: '6/6 · 180°' };

export const SOURCES = 'Kuhlberg & Burstone 1997 · Burstone 1982 · Viecilli & Freitas 2018';
