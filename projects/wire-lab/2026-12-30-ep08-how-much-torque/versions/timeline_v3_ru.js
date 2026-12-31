// CK WIRE LAB · EP08 — СКОЛЬКО ТОРКА ВЫ ДОБАВИЛИ? — timeline (single source of timing).
// Russian voice-over (Prince Nuri, eleven_multilingual_v2, one take per line; R6 = second take on the author's request
// for a clearer "плюс ... или минус"). Every visual beat is placed on a word onset from the ElevenLabs word timings
// (outputs/wire-lab/ep08/voice_ru/words.json): VO[k].at + word start.
import { clamp01, smooth, easeInOut, easeOut, lerp } from '../../../../legacy/ck-biomechanics-3d/ck-core/web/ease.js';
export { clamp01, smooth, easeInOut, easeOut, lerp };
export const win = (t, a, b, fi = 0.25, fo = 0.25) => Math.min(smooth((t - a) / fi), 1 - smooth((t - (b - fo)) / fo));
export const ph = (t, [a, b]) => clamp01((t - a) / (b - a));

export const FPS = 30, DURATION = 59.0, OUTRO_T0 = 56.8;
// voice clips: file, start in the film, [clip in, clip out] (R5 is cut at its pauses into three pieces)
export const VO = [   // voice: Maximus (ElevenLabs GCJjzoSdli4nhmBTHdxv, eleven_multilingual_v2), author's choice 2026-12-31
  { f: 'R1', at: 0.25 }, { f: 'R2', at: 5.8 }, { f: 'R3', at: 9.0 }, { f: 'R4', at: 15.4 },
  { f: 'R5', at: 23.9, cut: [0.0, 0.70] }, { f: 'R5', at: 26.2, cut: [0.85, 1.85] }, { f: 'R5', at: 28.4, cut: [1.90, 3.64] },
  { f: 'R6', at: 30.8 }, { f: 'R7', at: 36.1 }, { f: 'R8', at: 49.1 }, { f: 'R9', at: 53.8 },
];
export const SC = {
  hook: [0, 5.6], problem: [5.6, 8.9], grip: [8.9, 15.2], read: [15.2, 23.6], ex: [23.6, 30.6], rehook: [30.6, 35.9],
  sign: [35.9, 42.1], side: [42.1, 48.9], slot: [48.9, 53.6], fin: [53.6, OUTRO_T0], outro: [OUTRO_T0, DURATION],
};
// spoken-word times used by the typography (from pauses in the Maximus takes)
export const WT = { torque: 1.05, but: 2.16, r2: 5.8, r3: 9.0, take: 11.45, chip: 13.6, r4: 15.4, r6: 30.8, r7: 36.1, r8: 49.1, notYet: 51.34 };
// HOOK: two Tweed pliers add torque to the INCISOR segment, one side then the other (each op: approach, close, twist,
// open, retreat). Op 1 (patient right): hold the right leg, twist the incisor segment. Op 2 (left): hold the incisor
// segment, twist the left leg back to the arch plane -> incisors torqued relative to BOTH legs.
export const HK = { ops: [[0.2, 1.65, -1], [1.7, 3.15, 1]], ph: { approach: [0, 0.22], close: [0.22, 0.32], twist: [0.32, 0.72], open: [0.72, 0.82], retreat: [0.82, 1.0] }, macro: [3.15, 5.6] };
export const HOOK_DEG = 12;
// ONE plier, passive grip on the twisted (incisor) segment at the midline, handles toward the legs: approach -> close
export const GR = { show: [9.0, 9.9], approach: [11.3, 12.9], close: [12.9, 13.5] };
// reading view (ortho along the local wire axis): plier axis = 0 (14.8 «Щипцы»), legs of the arch (16.8 «ножки»),
// angle between them (18.74 «По этому углу»)
export const RD = { axis: 15.6, legs: 18.0, angle: 20.92 };
// three examples, each a separate wire (cut between them); number on the spoken word
export const EX = [[23.6, 25.9, 7, 23.9], [25.9, 28.1, 12, 26.26], [28.1, 30.6, 20, 28.81]];
// re-hook: «Плюс» 31.39, «минус» 32.65
export const RH = { plus: 33.53, minus: 34.93 };
// sign: «коронка к языку — минус» 35.95, «к губе — плюс» 37.14; other side: «И смотрите» 38.41, «с другой стороны» 40.37
export const SG = { minus: 38.53, plus: 40.54, one: 42.31, other: 45.51 };
// slot (illustrative): seated -> through the play -> contact -> couple / moment -> tooth (subtle)
export const SL = { seat: [48.9, 49.6], play: [49.6, 50.5], contact: [50.5, 51.3], moment: [51.3, 52.2], tooth: [52.2, 53.6] };
export const FIN = { a: 53.8, b: 55.18 };
