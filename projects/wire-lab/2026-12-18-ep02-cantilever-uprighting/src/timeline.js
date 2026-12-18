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

// Bench (fabrication): transfer the measured values onto the straight TMA blank, ONE Tweed bend (riser), the hook with
// Bird Beak 139, then the excess is cut. b = bend formed; meas = straight part measured before the bend (cantilever.js landmarks)
export const XFER = [11.0, 12.8];
export const OPS = [
  { id: 'B1', b: 'B1', name: 'RISER BEND', tool: 'tweed', meas: ['endA', 'b1'], ruler: true, t: 12.9, kind: 'tweed' },
  { id: 'B2', b: 'B2', name: 'HOOK', tool: 'bird', meas: ['riser0', 'b2'], ruler: true, t: 15.7, kind: 'bird', side: true },
];
/** phases: measure [tM0,tM1], plier in [tIn0,tIn1], close [tC0,tC1], bend [tB0,tB1], open -> tO, out -> tL */
const K = {
  tweed: [0, 0.9, 0.7, 1.15, 1.15, 1.3, 1.4, 2.1, 2.25, 2.65],
  bird: [0, 0.9, 1.25, 1.8, 1.8, 2.0, 2.1, 3.1, 3.3, 3.7],
};
export function opTimes(o) {
  const [tM0, tM1, tIn0, tIn1, tC0, tC1, tB0, tB1, tO, tL] = K[o.kind].map((v) => o.t + v);
  return { tM0, tM1, tIn0, tIn1, tC0, tC1, tB0, tB1, tO, tL };
}
// cut the excess beyond the hook (hard-wire cutter), side view continues; then the finished cantilever (front view)
export const CUT = { in: [19.5, 19.85], snap: 20.05, out: [20.25, 20.6], fall: [20.05, 20.9] };
export const DONE = [20.7, 22.0];
// bench views: front (wire plane) everywhere, SIDE (from mesial) for the out-of-plane hook curl and the cut
export const SIDE = [16.45, 20.7];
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
  ['TRANSFER TO THE TMA BLANK', 11.05, 12.85, 'title2s'], ['TMA 0.017 × 0.025″', 11.15, 12.85, 'sub'],
  ['SIDE VIEW', 16.6, 20.6, 'tag'],
  ['CANTILEVER READY', 20.8, 21.95, 'title2s'],
  ['CHECK THE FIT', 22.05, 24.95, 'title2s'], ['HOOK OVER THE SELECTED POINT · FREE END APICAL', 22.15, 24.95, 'sub'],
  ['INSERTION', 25.05, 28.95, 'title2s'], ['WEINGART · WORKING END INTO THE 47 TUBE', 25.15, 26.95, 'sub'], ['PASSIVE: FREE END APICAL TO THE ARCH', 27.0, 28.95, 'sub'],
  ['ACTIVATION & FORCE CONTROL', 29.05, 32.95, 'title2s'], ['FREE END UP · HOOK ONTO THE ARCH', 29.15, 31.3, 'sub'],
  ['MOLAR UPRIGHTING', 33.05, 37.85, 'title2s'], ['TIME-LAPSE · ILLUSTRATIVE', 33.15, 37.85, 'sub'],
];
