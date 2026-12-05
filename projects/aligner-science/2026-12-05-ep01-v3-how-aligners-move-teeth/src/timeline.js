// ALIGNER SCIENCE · 01/10 v3 — timeline. All times in film seconds; CUE = VO word onsets (Scribe timings of the
// Prince Nuri take, voice/words.json). Every visual event is keyed to a cue so a new take only changes CUE.
export { clamp01, smooth, easeInOut, easeOut, lerp, ramp, win } from '/legacy/ck-biomechanics-3d/ck-core/web/ease.js';

export const FPS = 30;
// VO cues: written by tools/voice_cues.py from the take word timings (lead 0.25 s + two inserted pauses, no stretching)
export const CUE = {
  l1: 0.25,
  bezstraha: 2.073,
  l2: 2.932,
  desyat: 5.266,
  l3: 7.646,
  povtoryaet: 10.606,
  l4: 12.394,
  sleduyushchee: 13.66,
  l5: 16.005,
  deformiruetsya: 16.992,
  vosstanovit: 18.246,
  sistemu: 19.976,
  l6: 21.533,
  oshibku: 23.344,
  l7: 24.612,
  korpusnoe: 25.389,
  naklon: 28.071,
  l8: 29.232,
  mimo: 31.439,
  centra: 31.694,
  moment: 33.517,
  l9: 34.353,
  kompensirovat: 35.456,
  kornem: 37.638,
  l10: 38.439,
  tri: 41.029,
  q1: 42.155,
  q2: 43.583,
  q3: 45.51,
  l12: 47.612,
  l13: 52.105,
  attachmentov: 54.241,
  zavtra: 55.75,
  l14: 56.598,
  end: 60.023,
};
export const OUTRO_T0 = CUE.end + 0.3;
export const DURATION = OUTRO_T0 + 3.0;

// Scene boundaries (hard cuts only where the brief asks for a composition change)
export const SC = {
  s1: 0, s2: CUE.l2, s3: CUE.l3, s4: CUE.l5, s5: CUE.l6, s6: CUE.l8, s7: CUE.moment - 0.3, s8: CUE.kompensirovat - 0.3,
  s9: CUE.l10, s10: CUE.l13, s11: CUE.l14, end: OUTRO_T0,
};

// Kinetic keywords (legacy kinetic.js: enter on the spoken word, hold, soft exit). Rows: y = 1440 + row * 112.
// color = legacy semantics (blue: controlled movement / force / active moment; red: risk; orange: reaction; white).
const K = (id, text, at, hold, color = 'white', row = 0, size = 92, dir = [0, 1]) => ({ id, text, at, hold, color, row, size, dir });
export const KEYWORDS = [
  K('bez', 'БЕЗ СТРАХА', CUE.bezstraha, CUE.l2 - CUE.bezstraha + 0.6, 'white', 0, 118),
  K('force', 'СИЛА', CUE.sistemu, CUE.l6 - CUE.sistemu - 0.45, 'blue', 0, 120),
  K('err', 'ОШИБКА №1', CUE.oshibku - 0.1, CUE.korpusnoe - CUE.oshibku - 0.3, 'red', 0, 104),
  K('plan', 'ПЛАН ≠ РЕЗУЛЬТАТ', CUE.naklon - 0.1, CUE.l8 - CUE.naklon - 0.35, 'red', 0, 96),
  K('moment', 'МОМЕНТ', CUE.moment, CUE.kompensirovat - 0.3 - CUE.moment - 0.4, 'blue', 0, 120),
  K('root', 'КОНТРОЛЬ КОРНЯ', CUE.kornem, CUE.l10 - CUE.kornem - 0.4, 'blue', 0, 100),
  K('q3', '3 ВОПРОСА', CUE.tri, CUE.q1 - CUE.tri - 0.4, 'white', 0, 120),
  K('att', 'АТТАЧМЕНТЫ', CUE.attachmentov, CUE.l14 - CUE.attachmentov - 0.4, 'blue', 0, 112),
];

// Three questions (scene 9): each its own visual action; shown as a numbered checklist that builds up.
export const QUESTIONS = [
  { n: 1, text: 'ГДЕ ВОЗНИКАЕТ СИЛА?', at: CUE.q1 },
  { n: 2, text: 'КУДА ОНА НАПРАВЛЕНА?', at: CUE.q2 },
  { n: 3, text: 'ЧТО БУДЕТ С КОРНЕМ?', at: CUE.q3 },
];
