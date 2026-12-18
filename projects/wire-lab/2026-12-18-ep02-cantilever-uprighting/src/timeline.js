// CK WIRE LAB · EP02 — CANTILEVER: MEASURE · BEND · FIT · ACTIVATE — timeline (single source of timing). 40 s, no voice-over.
// Author's major correction (2026-12-18): the cantilever is designed from the clinical case, not from a fixed template.
// Pure module (no DOM / three): tools/cues.mjs imports it.
import { clamp01, smooth, easeInOut, easeOut, lerp } from '../../../../legacy/ck-biomechanics-3d/ck-core/web/ease.js';
export { clamp01, smooth, easeInOut, easeOut, lerp };
export const win = (t, a, b, fi = 0.25, fo = 0.25) => Math.min(smooth((t - a) / fi), 1 - smooth((t - (b - fo)) / fo));

export const FPS = 30, DURATION = 40, OUTRO_T0 = 38.0;
// 0-3 clinical case · 3-7 select attachment point · 7-11 individual measurement · 11-22 fabrication · 22-25 check the fit ·
// 25-29 insertion · 29-33 activation & force control · 33-38 molar uprighting · 38-40 outro
export const SC = { case: [0, 3], select: [3, 7], measure: [7, 11], bending: [11, 22], fit: [22, 25], ins: [25, 29], act: [29, 33], bio: [33, OUTRO_T0], outro: [OUTRO_T0, DURATION] };
export const isBench = (t) => t >= SC.bending[0] && t < SC.bending[1];

// clinic: candidate attachment points (interbracket gaps on the stabilising arch), the chosen one is highlighted
export const SEL = { show: [3.2, 4.2], choose: [4.6, 5.2], why: [5.0, 6.9] };
// individual measurement on the dentition (each item appears in turn)
export const MEAS = { tube: [7.1, 8.3], axis: [7.9, 9.6], drop: [8.9, 10.9], hook: [9.6, 10.9] };

// Bench (fabrication), from the working end to the hook: transfer the measured values onto the straight TMA blank,
// Tweed STOP BEND at the tube edge + partial return (arm angle), Tweed riser bend, the hook with Bird Beak 139, then the excess is cut. b = bend formed; meas = straight part measured before the bend (cantilever.js landmarks)
export const XFER = [11.0, 12.1];
export const OPS = [
  { id: 'B0', b: 'B0', name: 'STOP BEND', tool: 'tweed', meas: ['endA', 'b0'], ruler: true, t: 12.15, kind: 'tweed' },
  { id: 'B0b', b: 'B0b', name: 'ARM ANGLE', tool: 'tweed', meas: ['stop0', 'b0b'], ruler: true, t: 14.1, kind: 'tweed' },
  { id: 'B1', b: 'B1', name: 'RISER BEND', tool: 'tweed', meas: ['arm0', 'b1'], ruler: true, t: 16.05, kind: 'tweed' },
  { id: 'B2', b: 'B2', name: 'HOOK', tool: 'bird', meas: ['riser0', 'b2'], ruler: true, t: 18.0, kind: 'bird', side: true },
];
/** phases: measure [tM0,tM1], plier in [tIn0,tIn1], close [tC0,tC1], bend [tB0,tB1], open -> tO, out -> tL */
const K = {
  tweed: [0, 0.65, 0.45, 0.85, 0.85, 1.0, 1.1, 1.55, 1.65, 1.9],
  bird: [0, 0.6, 0.85, 1.3, 1.3, 1.45, 1.55, 2.3, 2.45, 2.8],
};
export function opTimes(o) {
  const [tM0, tM1, tIn0, tIn1, tC0, tC1, tB0, tB1, tO, tL] = K[o.kind].map((v) => o.t + v);
  return { tM0, tM1, tIn0, tIn1, tC0, tC1, tB0, tB1, tO, tL };
}
// cut the excess beyond the hook (hard-wire cutter), side view continues; then the finished cantilever (front view)
export const CUT = { in: [20.8, 21.05], snap: 21.2, out: [21.3, 21.5], fall: [21.2, 21.7] };
export const DONE = [21.4, 22.0];
// bench views: front (wire plane) everywhere, SIDE (from mesial) for the out-of-plane hook curl and the cut
export const SIDE = [18.6, 21.4];
// clinic after fabrication
export const FIT = { show: [22.1, 22.6], hold: [22.6, 24.7] };
export const WEING = { in: [25.15, 25.55], out: [26.75, 27.25] };
export const INS = { cant: [25.5, 26.7], passive: [26.7, 29.0] };
export const ACT = { gauge: [29.0, 29.4], lift: [29.4, 30.4], over: [30.4, 30.85], drop: [30.85, 31.3], forces: [31.3, 33.0] };
export const BIO = { p: [33.2, 37.6] };

export const TYPE = [
  ['CLINICAL CASE', 0.0, 2.95, 'title2'], ['MEASURE · BEND · FIT · ACTIVATE', 0.15, 2.95, 'sub'],
  ['SELECT ATTACHMENT POINT', 3.05, 6.95, 'title2s'],
  ['MEASURE INDIVIDUALLY', 7.05, 10.95, 'title2s'], ['THIS CASE · NOT A TEMPLATE', 7.15, 10.95, 'sub'],
  ['TRANSFER TO THE TMA BLANK', 11.05, 12.1, 'title2s'], ['TMA 0.017 × 0.025″', 11.15, 12.1, 'sub'],
  ['SIDE VIEW', 18.75, 21.3, 'tag'],
  ['CANTILEVER READY', 21.45, 21.95, 'title2s'],
  ['CHECK THE FIT', 22.05, 24.95, 'title2s'], ['HOOK OVER THE SELECTED POINT · FREE END APICAL', 22.15, 24.95, 'sub'],
  ['INSERTION', 25.05, 28.95, 'title2s'], ['WEINGART · WORKING END INTO THE 47 TUBE', 25.15, 26.95, 'sub'], ['PASSIVE: FREE END APICAL TO THE ARCH', 27.0, 28.95, 'sub'],
  ['ACTIVATION & FORCE CONTROL', 29.05, 32.95, 'title2s'], ['FREE END UP · HOOK ONTO THE ARCH', 29.15, 31.3, 'sub'],
  ['MOLAR UPRIGHTING', 33.05, 37.85, 'title2s'], ['TIME-LAPSE · ILLUSTRATIVE', 33.15, 37.85, 'sub'],
];
