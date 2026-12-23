// CK WIRE LAB · EP06 — FINISHING BENDS | 5 BENDS — 3 ORDERS — timeline (single source of timing). No voice.
import { clamp01, smooth, easeInOut, easeOut, lerp } from '../../../../legacy/ck-biomechanics-3d/ck-core/web/ease.js';
export { clamp01, smooth, easeInOut, easeOut, lerp };
export const win = (t, a, b, fi = 0.25, fo = 0.25) => Math.min(smooth((t - a) / fi), 1 - smooth((t - (b - fo)) / fo));

export const FPS = 30, DURATION = 60.0, OUTRO_T0 = 58.0;
export const HOOK = [0, 3], INSTR = [3, 7], FINALE = [57, 60];
// five bend scenes, 10 s each; local phases (s from the scene start)
export const PH = { init: [0, 1.35], remove: [1.35, 2.1], mark: [2.1, 2.85], bend: [2.85, 6.55], show: [6.55, 7.2], install: [7.2, 8.25], load: [8.25, 10] };
export const LOAD = { arrows: [8.3, 9.75], move: [8.95, 9.75] };
export const SCENES = [
  { id: 'inout', t0: 7, tooth: '12', order: 'FIRST ORDER', sub: 'STEP-IN / STEP-OUT', kind: 'u' },
  { id: 'vert', t0: 17, tooth: '21', order: 'SECOND ORDER', sub: 'STEP-UP / STEP-DOWN', kind: 'v' },
  { id: 'rot', t0: 27, tooth: '22', order: 'FIRST ORDER', sub: 'ROTATION CORRECTION', kind: 'u' },
  { id: 'tip', t0: 37, tooth: '13', order: 'SECOND ORDER', sub: 'TIP / ANGULATION', kind: 'v' },
  { id: 'torque', t0: 47, tooth: '11', order: 'THIRD ORDER', sub: 'TORQUE CONTROL', kind: 'tw' },
];
export const sceneAt = (t) => SCENES.find((s) => t >= s.t0 && t < s.t0 + 10) || null;
// four-kink sequence (first/second order): plier in, then per kink close -> bend -> open -> move to the next station
export const KINK = { in: [2.85, 3.1], dt: 0.86, close: 0.1, bend: 0.42, open: 0.08, out: 0.27 };
export const kinkTimes = (i) => { const t = KINK.in[1] + i * KINK.dt; return { c0: t, b0: t + KINK.close, b1: t + KINK.close + KINK.bend, o1: t + KINK.close + KINK.bend + KINK.open, m1: t + KINK.dt }; };
// torsion (two pliers, two zones)
export const TW = [{ c0: 3.15, b0: 3.25, b1: 3.95, o1: 4.05 }, { c0: 4.65, b0: 4.75, b1: 5.45, o1: 5.55 }];
export const TW_IN = [2.85, 3.15], TW_MOVE = [4.05, 4.65], TW_OUT = [5.55, 5.9];
// V2: offset scenes use the same two grips (one grip = two bends); after each release the wire is turned back so its
// mesial part lies on the arch line again (RELEVEL s) and the finished offset is shown
export const GRIP = TW, RELEVEL = 0.45;
// hook: five malpositions, straight wire engaged
export const HOOK_SLOTS = SCENES.map((s, i) => [0.05 + i * 0.59, 0.05 + (i + 1) * 0.59]);
// step chips (scene-local)
export const CHIPS = {
  u4: [['01 · INITIAL POSITION', 0, 1.35], ['02 · REMOVE THE WIRE', 1.35, 2.1], ['03 · MARK AT THE SLOT BORDERS', 2.1, 2.85], ['04 · ONE GRIP', 2.85, 3.25], ['05 · TWO OPPOSITE BENDS → ONE OFFSET', 3.25, 4.65], ['06 · COMPENSATING OFFSET', 4.65, 6.55], ['07 · INSTALL', 6.55, 8.25], ['08 · LOAD & EXPECTED CORRECTION', 8.25, 10]],
  ang: [['01 · INITIAL POSITION', 0, 1.35], ['02 · REMOVE THE WIRE', 1.35, 2.1], ['03 · MARK AT THE SLOT BORDERS', 2.1, 2.85], ['04 · ONE GRIP', 2.85, 3.25], ['05 · TWO UNEQUAL BENDS → ANGLE AT THE SLOT', 3.25, 4.65], ['06 · SECOND GRIP → BACK TO THE ARCH LINE', 4.65, 6.55], ['07 · INSTALL', 6.55, 8.25], ['08 · LOAD & EXPECTED CORRECTION', 8.25, 10]],
  tw: [['01 · INITIAL INCLINATION', 0, 1.35], ['02 · REMOVE THE WIRE', 1.35, 2.1], ['03 · MARK AT THE SLOT BORDERS', 2.1, 2.85], ['04 · ONE PLIER HOLDS, ONE TWISTS', 2.85, 4.65], ['05 · TWIST BACK MESIALLY', 4.65, 6.55], ['06 · INSTALL', 6.55, 8.25], ['07 · PLAY TAKEN UP → TORQUE', 8.25, 10]],
};
export const TYPE = [
  ['Straight wires.', 0.1, 1.55, 'hook1'], ['Imperfect finishing?', 0.35, 1.55, 'hook2'],
  ['5 BENDS. 3 ORDERS.', 1.6, 3.0, 'hook3'],
  ['TWEED ARCH BENDING PLIERS', 3.15, 6.95, 'title'], ['0.019 × 0.025″ SS', 3.5, 6.95, 'sub'],
  ['FINISHING IS BIOMECHANICS.', 57.05, 58.6, 'final'],
];
