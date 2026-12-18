// CK WIRE LAB · EP02 — CANTILEVER: FABRICATION & MOLAR UPRIGHTING — timeline (single source of timing). 40 s, no voice-over.
// Pure module (no DOM / three): tools/cues.mjs and tools/design.mjs import it.
import { clamp01, smooth, easeInOut, easeOut, lerp } from '../../../../legacy/ck-biomechanics-3d/ck-core/web/ease.js';
export { clamp01, smooth, easeInOut, easeOut, lerp };
export const win = (t, a, b, fi = 0.25, fo = 0.25) => Math.min(smooth((t - a) / fi), 1 - smooth((t - (b - fo)) / fo));

export const FPS = 30, DURATION = 40, OUTRO_T0 = 37.9;
// brief script: 0-2 hook · 2-5 material and tools · 5-20 fabrication · 20-23 check · 23-27 insertion · 27-31 activation ·
// 31-38 uprighting · 38-40 outro
export const SC = { hook: [0, 2], tool: [2, 5], bending: [5, 20], check: [20, 23], ins: [23, 27], act: [27, 31], bio: [31, OUTRO_T0], outro: [OUTRO_T0, DURATION] };

// Fabrication: ONE straight TMA wire, bent in order from end A (working end) toward the hook.
// b = bend formed; meas = measured straight part before the bend (landmark names of src/cantilever.js); tool for the measure
export const OPS = [
  { id: 'S1', b: 'B1', n: 1, name: 'WORKING END', tool: 'nance', step: 6, meas: ['endA', 'b1'], gauge: true, t: 5.0, kind: 'full' },
  { id: 'S2', b: 'B2', n: 2, name: 'TRANSITION', tool: 'nance', step: 4, meas: ['step0', 'b2'], gauge: true, t: 8.3, kind: 'full' },
  { id: 'S3', b: 'B3', n: 3, name: 'ACTIVE ARM', tool: 'nance', step: 3, meas: ['arm0', 'b3'], ruler: true, t: 11.6, kind: 'ruler' },
  { id: 'S4', b: 'B4', n: 4, name: 'HOOK', tool: 'bird', meas: ['riser0', 'b4'], ruler: true, t: 15.2, kind: 'bird', side: true },
];
/** phases: measure [tM0,tM1], plier in [tIn0,tIn1], close [tC0,tC1], bend [tB0,tB1], open -> tO, out -> tL */
const K = {
  full: [0, 1.0, 0.7, 1.35, 1.35, 1.55, 1.65, 2.5, 2.7, 3.1],
  ruler: [0, 1.3, 1.05, 1.65, 1.65, 1.85, 1.95, 2.8, 3.0, 3.35],
  bird: [0, 0.9, 1.25, 1.8, 1.8, 2.0, 2.1, 3.1, 3.3, 3.7],
};
export function opTimes(o) {
  const [tM0, tM1, tIn0, tIn1, tC0, tC1, tB0, tB1, tO, tL] = K[o.kind].map((v) => o.t + v);
  return { tM0, tM1, tIn0, tIn1, tC0, tC1, tB0, tB1, tO, tL };
}
export const HOOK = { ghost: [-0.3, 1.4], plierIn: [0.9, 1.9] };
export const SHOW = { whole: [2.0, 3.3], steps: [3.3, 4.95] };
// bench views: front (wire plane) everywhere, SIDE (from mesial) only for the out-of-plane hook curl
export const SIDE = [16.15, 19.45];                    // dips at both ends
export const CHECK = { pip: [20.3, 22.9] };
// clinic: installation order teeth -> brackets -> tube -> stabilising arch -> cantilever
export const INS = { teeth: [23.0, 23.5], brackets: [23.45, 23.85], tube: [23.8, 24.15], arch: [24.1, 24.6], lig: [24.5, 24.75], cant: [24.8, 25.9], passive: [25.9, 27.0] };
// activation: dynamometer under the free end, lift (buccal clearance) over the arch, release onto it, force system
export const ACT = { gauge: [27.0, 27.4], lift: [27.4, 28.4], over: [28.4, 28.85], drop: [28.85, 29.3], forces: [29.3, 31.0] };
export const BIO = { p: [31.2, 37.4] };

export const TYPE = [
  ['HOW TO BEND AN', -0.3, 1.95, 'title'], ['UPRIGHTING CANTILEVER?', -0.1, 1.95, 'title_b'],
  ['TMA 0.017 × 0.025″', 2.2, 4.95, 'title2'], ['NANCE PLIERS', 2.45, 4.95, 'spec'], ['BIRD BEAK 139', 2.65, 4.95, 'spec2'], ['SCHEMATIC PLIER MODELS', 2.85, 4.95, 'note'],
  ['SIDE VIEW', 16.3, 19.35, 'tag'],
  ['CANTILEVER READY', 20.1, 22.9, 'title2s'],
  ['INSERTION', 23.1, 26.0, 'title2s'],
  ['PASSIVE POSITION', 25.95, 27.0, 'title2s'], ['FREE END APICAL TO THE ARCH', 26.05, 27.0, 'sub'],
  ['ACTIVATION', 27.05, 29.3, 'title2s'], ['ELASTIC · HOOK ONTO THE ARCH', 27.15, 29.3, 'sub'],
  ['ONE-COUPLE SYSTEM', 29.35, 31.05, 'title2s'],
  ['MOLAR UPRIGHTING', 31.1, 37.75, 'title2s'], ['TIME-LAPSE · ILLUSTRATIVE', 31.2, 37.75, 'sub'],
];
