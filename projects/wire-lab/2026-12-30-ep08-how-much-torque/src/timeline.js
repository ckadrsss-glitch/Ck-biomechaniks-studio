// CK WIRE LAB · EP08 — СКОЛЬКО ТОРКА ВЫ ДОБАВИЛИ? — timeline (single source of timing).
// Russian voice-over (Prince Nuri, eleven_multilingual_v2, one take per line; R6 = second take on the author's request
// for a clearer "плюс ... или минус"). Every visual beat is placed on a word onset from the ElevenLabs word timings
// (outputs/wire-lab/ep08/voice_ru/words.json): VO[k].at + word start.
import { clamp01, smooth, easeInOut, easeOut, lerp } from '../../../../legacy/ck-biomechanics-3d/ck-core/web/ease.js';
export { clamp01, smooth, easeInOut, easeOut, lerp };
export const win = (t, a, b, fi = 0.25, fo = 0.25) => Math.min(smooth((t - a) / fi), 1 - smooth((t - (b - fo)) / fo));
export const ph = (t, [a, b]) => clamp01((t - a) / (b - a));

export const FPS = 30, DURATION = 54.0, OUTRO_T0 = 51.8;
// voice clips: file, start in the film, [clip in, clip out] (R5 is cut at its pauses into three pieces)
export const VO = [
  { f: 'R1', at: 0.3 }, { f: 'R2', at: 5.3 }, { f: 'R3', at: 8.7 }, { f: 'R4', at: 14.8 },
  { f: 'R5', at: 21.9, cut: [0.0, 0.70] }, { f: 'R5', at: 24.3, cut: [0.92, 1.90] }, { f: 'R5', at: 26.7, cut: [2.15, 3.60] },
  { f: 'R6', at: 29.4 }, { f: 'R7', at: 34.1 }, { f: 'R8', at: 44.3 }, { f: 'R9', at: 48.7 },
];
export const SC = {
  hook: [0, 5.0], problem: [5.0, 8.4], grip: [8.4, 14.4], read: [14.4, 21.2], ex: [21.2, 29.0], rehook: [29.0, 33.8],
  sign: [33.8, 38.3], side: [38.3, 44.0], slot: [44.0, 48.4], fin: [48.4, OUTRO_T0], outro: [OUTRO_T0, DURATION],
};
// HOOK: two Tweed pliers add torque to the INCISOR segment, one side then the other (each op: approach, close, twist,
// open, retreat). Op 1 (patient right): hold the right leg, twist the incisor segment. Op 2 (left): hold the incisor
// segment, twist the left leg back to the arch plane -> incisors torqued relative to BOTH legs.
export const HK = { ops: [[0.2, 1.65, -1], [1.7, 3.15, 1]], ph: { approach: [0, 0.22], close: [0.22, 0.32], twist: [0.32, 0.72], open: [0.72, 0.82], retreat: [0.82, 1.0] }, macro: [3.15, 5.0] };
export const HOOK_DEG = 12;
// ONE plier, passive grip on the twisted (incisor) segment at the midline, handles toward the legs: approach -> close
export const GR = { show: [8.7, 9.6], approach: [10.4, 12.0], close: [12.0, 12.6] };
// reading view (ortho along the local wire axis): plier axis = 0 (14.8 «Щипцы»), legs of the arch (16.8 «ножки»),
// angle between them (18.74 «По этому углу»)
export const RD = { axis: 15.0, legs: 16.8, angle: 18.74 };
// three examples, each a separate wire (cut between them); number on the spoken word
export const EX = [[21.2, 23.7, 7, 21.9], [23.7, 26.1, 12, 24.39], [26.1, 29.0, 20, 26.97]];
// re-hook: «Плюс» 31.39, «минус» 32.65
export const RH = { plus: 31.39, minus: 32.65 };
// sign: «коронка к языку — минус» 35.95, «к губе — плюс» 37.14; other side: «И смотрите» 38.41, «с другой стороны» 40.37
export const SG = { minus: 35.95, plus: 37.14, one: 38.41, other: 40.37 };
// slot (illustrative): seated -> through the play -> contact -> couple / moment -> tooth (subtle)
export const SL = { seat: [44.0, 44.6], play: [44.6, 45.5], contact: [45.5, 46.2], moment: [46.2, 47.0], tooth: [47.0, 48.4] };
export const FIN = { a: 48.7, b: 50.19 };
