// CK WIRE LAB EP08 V5 (RU) — Сколько торка вы добавили? Timing in seconds; VO = Alex – Modern Confident (ElevenLabs
// pt59eUh1t64I0oYRF5j2, eleven_multilingual_v2), Russian translation of the author's EN text of 2026-12-31, one take per
// line (A1–A8). Word times from the ElevenLabs alignment, checked against silencedetect (A6 and A7 start with ~1 s silence).
// EN V4 timing: versions/timeline_v4_en.js
import { clamp01, smooth, easeInOut, easeOut, lerp } from '../../../../legacy/ck-biomechanics-3d/ck-core/web/ease.js';
export { clamp01, smooth, easeInOut, easeOut, lerp };
export const LANG = 'ru', VOICE_DIR = 'voice_ru_alex';
export const FPS = 30, DURATION = 53.4, OUTRO_T0 = 51.2;
export const VO = [
  { f: 'A1', at: 0.3 }, { f: 'A2', at: 6.4 }, { f: 'A3', at: 9.4 }, { f: 'A4', at: 14.4 }, { f: 'A5', at: 18.8 },
  { f: 'A6', at: 26.3, cut: [0.88, 1.6] }, { f: 'A6', at: 29.5, cut: [1.85, 2.85] }, { f: 'A6', at: 32.7, cut: [3.35, 5.25] },
  { f: 'A7', at: 35.9 }, { f: 'A8', at: 47.9 },
];
export const SC = {
  hook: [0, 6.2], check: [6.2, 14.3], turn: [14.3, 18.8], scale: [18.8, 26.1], ex: [26.1, 35.8], slot: [35.8, 47.7],
  fin: [47.7, OUTRO_T0], outro: [OUTRO_T0, DURATION],
};
// spoken-word times (VO start + word start): торк, Но, Вот, отпустите, другие, Ручка, дуги, углами, оцените,
// скручивание, перемещение, Экспрессия, взаимодействия, пазом, Не угадывайте, Проверяйте
export const WT = { torque: 0.95, but: 2.55, check: 6.4, release: 10.96, keep: 12.57, handle: 14.4, archwire: 20.36, angles: 21.71,
  estimate: 23.29, twist: 37.73, tooth: 40.03, expr: 41.87, inter: 44.85, slotw: 46.31, guess: 47.9, checkIt: 49.53 };
// FORMING: two Tweed pliers, jaws on adjacent parts of the wire, handles in opposite directions (one lingual, one labial).
// Op 1 (patient right): hold the leg, twist the incisor segment. Op 2 (left): hold the incisor segment (this plier stays
// for the check), twist the leg. Op 2 has no open/retreat: the twisting plier is released in the check.
export const HK = { ops: [[0.25, 2.7, -1], [2.8, 6.2, 1]], ph: { approach: [0, 0.22], close: [0.22, 0.32], twist: [0.32, 0.72], open: [0.72, 0.82], retreat: [0.82, 1.0] },
  ph2: { approach: [0, 0.2], close: [0.2, 0.3], twist: [0.3, 0.8] } };
export const HOOK_DEG = 12, OVER = 0.2;   // illustrative over-twist that springs back after release (fraction; no data, not shown as a number)
export const CK8 = { open: [WT.release, WT.release + 0.3], settle: [WT.release + 0.25, WT.release + 0.85], retreat: [WT.release + 0.35, WT.release + 1.45] };
export const EX = [[26.1, 29.3, 7, 26.4], [29.3, 32.5, 12, 29.63], [32.5, 35.8, 20, 33.04]];
export const SL = { seat: [35.8, 36.6], play: [36.6, 38.2], contact: [38.2, 40.0], moment: [40.0, 42.4], tooth: [42.4, 46.5] };
export const FIN = { a: 47.9, b: 49.53 };
export const win = (t, a, b, fi = 0.25, fo = 0.25) => Math.min(smooth((t - a) / fi), 1 - smooth((t - (b - fo)) / fo));
export const ph = (t, [a, b]) => clamp01((t - a) / (b - a));
