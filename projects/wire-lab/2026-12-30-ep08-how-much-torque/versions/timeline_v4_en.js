// CK WIRE LAB EP08 V4 (EN) — How much torque did you add? Timing in seconds; VO = Maximus (ElevenLabs GCJjzoSdli4nhmBTHdxv,
// eleven_multilingual_v2), author's text of 2026-12-31, one take per line. Word times from the ElevenLabs alignment.
import { clamp01, smooth, easeInOut, easeOut, lerp } from '../../../../legacy/ck-biomechanics-3d/ck-core/web/ease.js';
export { clamp01, smooth, easeInOut, easeOut, lerp };
export const LANG = 'en';
export const FPS = 30, DURATION = 49.6, OUTRO_T0 = 47.4;
export const VO = [
  { f: 'E1', at: 0.3 }, { f: 'E2', at: 5.5 }, { f: 'E3', at: 7.7 }, { f: 'E4', at: 13.8 }, { f: 'E5', at: 17.8 },
  { f: 'E6', at: 25.1, cut: [0.0, 0.75] }, { f: 'E6', at: 28.3, cut: [0.85, 1.75] }, { f: 'E6', at: 31.5, cut: [1.85, 3.42] },
  { f: 'E7', at: 34.7 }, { f: 'E8', at: 44.6 },
];
export const SC = {
  hook: [0, 5.4], check: [5.4, 13.6], turn: [13.6, 17.6], scale: [17.6, 24.8], ex: [24.8, 34.4], slot: [34.4, 44.4],
  fin: [44.4, OUTRO_T0], outro: [OUTRO_T0, DURATION],
};
// spoken-word times (VO start + word start)
export const WT = { torque: 0.81, but: 2.24, check: 5.5, release: 9.74, keep: 11.24, handle: 14.23, archwire: 19.51, angles: 20.42,
  estimate: 22.3, twist: 35.42, tooth: 37.27, expr: 38.65, inter: 40.85, slotw: 42.75, guess: 44.6, checkIt: 46.03 };
// FORMING: two Tweed pliers, jaws on adjacent parts of the wire, handles in opposite directions (one lingual, one labial),
// a short piece of wire between the jaws. Op 1 (patient right): hold the leg, twist the incisor segment. Op 2 (left):
// hold the incisor segment (this plier stays for the check), twist the leg back to the arch plane, slightly past it.
// [t0, t1, side]; phases are fractions of the op. Op 2 has no open/retreat: the twisting plier is released in the check.
export const HK = { ops: [[0.25, 2.25, -1], [2.35, 5.4, 1]], ph: { approach: [0, 0.22], close: [0.22, 0.32], twist: [0.32, 0.72], open: [0.72, 0.82], retreat: [0.82, 1.0] },
  ph2: { approach: [0, 0.2], close: [0.2, 0.3], twist: [0.3, 0.8] } };
export const HOOK_DEG = 12, OVER = 0.2;   // illustrative over-twist that springs back after release (fraction; no data, not shown as a number)
// CHECK: release the twisting plier, the wire settles, the plier moves away, the holding plier stays
export const CK8 = { open: [WT.release, WT.release + 0.3], settle: [WT.release + 0.25, WT.release + 0.85], retreat: [WT.release + 0.35, WT.release + 1.45] };
// three separate examples (separate wires, cut between them); number on the spoken word
export const EX = [[24.8, 28.0, 7, 25.1], [28.0, 31.2, 12, 28.37], [31.2, 34.4, 20, 31.78]];
export const SL = { seat: [34.4, 35.2], play: [35.2, 36.6], contact: [36.6, 38.4], moment: [38.4, 40.4], tooth: [40.4, 42.8] };
export const FIN = { a: 44.6, b: 46.03 };
export const win = (t, a, b, fi = 0.25, fo = 0.25) => Math.min(smooth((t - a) / fi), 1 - smooth((t - (b - fo)) / fo));
export const ph = (t, [a, b]) => clamp01((t - a) / (b - a));
