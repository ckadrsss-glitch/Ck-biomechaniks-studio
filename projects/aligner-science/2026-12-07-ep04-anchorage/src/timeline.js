// ALIGNER SCIENCE · 04/10 — ANCHORAGE — timeline. Times in film seconds; CUE = VO word onsets (timings of the single
// Prince Nuri take; tools/voice_cues.py: lead 1.0 s, no stretching, no pauses). Every visual event is keyed to a cue.
export { clamp01, smooth, easeInOut, easeOut, lerp, ramp, win } from '/legacy/ck-biomechanics-3d/ck-core/web/ease.js';

export const FPS = 30;
export const CUE = {
  l1: 1.0,
  oporu1: 5.586,
  l2: 6.573,
  chetv: 6.84,
  l3: 9.081,
  odin: 10.125,
  reakt1: 10.985,
  drugie: 12.645,
  l4: 13.736,
  distal: 14.804,
  protr: 18.079,
  rezcov: 18.601,
  l5: 19.507,
  l6: 20.958,
  el2: 22.189,
  klass2: 22.769,
  l7: 24.046,
  distf: 25.416,
  verh: 26.368,
  no7: 27.843,
  nizh: 29.142,
  nizh_e: 29.677,
  l8: 30.118,
  tret: 31.581,
  napr: 32.382,
  protiv: 34.425,
  protiv_e: 35.4,
  l9: 35.841,
  nagruzh: 37.455,
  ryad_e: 39.359,
  l10: 39.8,
  skelet: 40.938,
  oporu10: 41.426,
  l11: 42.273,
  pryam: 42.483,
  tyaga: 43.353,
  vinta: 44.038,
  zubu: 44.665,
  segm: 45.931,
  l12: 46.953,
  nepr: 47.161,
  vint12: 47.893,
  stab: 49.205,
  opornye: 49.959,
  l13: 51.155,
  tri: 53.21,
  q1: 54.209,
  q2: 55.463,
  sohr: 56.194,
  q3: 57.053,
  kuda: 57.181,
  reakt3: 57.994,
  l14: 59.445,
  rot: 60.641,
  sled: 62.835,
  end: 63.973,
};
export const OUTRO_T0 = CUE.end + 0.3;
export const DURATION = OUTRO_T0 + 3.0;

// scenes (storyboard S01–S09) cut on VO line onsets
export const SC = {
  s1: 0, s2: CUE.l3, s2b: CUE.l4, s3: CUE.l5, s4: CUE.l8, s4b: CUE.l9, s5: CUE.l10, s6: CUE.l11, s7: CUE.l12, s8: CUE.l13, s9: CUE.l14, end: OUTRO_T0,
};
// character cameos (t0 = teleport in); each ~1.85 s, no lines, never over a fixation point at the end
export const CAMEO = { fox: CUE.l5 + 0.6, rabbit: CUE.l8 + 0.1, kangaroo: CUE.l11 + 0.05 };

const K = (id, text, at, hold, color, row = 0, size = 104) => ({ id, text, at, hold, color, row, size, dir: [0, 1] });
const until = (t, nxt) => Math.max(0.9, nxt - t - 0.25);
export const KEYWORDS = [
  K('anc', 'ANCHORAGE', CUE.oporu1, until(CUE.oporu1, CUE.l3), 'blue', 0, 120),
  K('rx', 'РЕАКТИВНАЯ НАГРУЗКА', CUE.reakt1, until(CUE.reakt1, CUE.l4), 'red', 0, 92),
  K('op', 'ОПОРА', CUE.distal, until(CUE.distal, CUE.l5), 'white', 0, 120),
  K('c2', 'CLASS II', CUE.el2, until(CUE.el2, CUE.no7), 'blue', 0, 120),
  K('c3', 'CLASS III', CUE.tret, until(CUE.tret, CUE.l9), 'blue', 0, 120),
  K('sk', 'СКЕЛЕТНАЯ ОПОРА', CUE.skelet, until(CUE.skelet, CUE.l11), 'white', 0, 100),
  K('q', 'ТРИ ВОПРОСА', CUE.tri, until(CUE.tri, CUE.q1), 'white', 0, 112),
  K('rot', 'ROTATION', CUE.rot, until(CUE.rot, CUE.end + 0.2), 'blue', 0, 120),
];
export const QUESTIONS = [
  { n: 1, text: 'ЧТО ПЕРЕМЕЩАЕМ?', at: CUE.q1 },
  { n: 2, text: 'ЧТО СОХРАНИТЬ?', at: CUE.q2 },
  { n: 3, text: 'КУДА ИДЁТ РЕАКЦИЯ?', at: CUE.q3 },
];
