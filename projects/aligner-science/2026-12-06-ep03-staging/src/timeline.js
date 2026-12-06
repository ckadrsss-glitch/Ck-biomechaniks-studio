// ALIGNER SCIENCE · 03/10 — STAGING — timeline. Times in film seconds; CUE = VO word onsets (Scribe timings of the single
// Prince Nuri take; tools/voice_cues.py: lead 0.25 s, no stretching, no pauses). Every visual event is keyed to a cue.
export { clamp01, smooth, easeInOut, easeOut, lerp, ramp, win } from '/legacy/ck-biomechanics-3d/ck-core/web/ease.js';

export const FPS = 30;
export const CUE = {
  l1: 0.25,
  posled: 3.849,
  zuby1: 5.591,
  l2: 6.415,
  tretya: 6.67,
  l3: 8.667,
  raspred: 9.689,
  mezhdu: 11.697,
  l4: 12.975,
  odnovr: 13.567,
  slishkom: 14.832,
  kakie: 16.388,
  oporu: 18.106,
  l5: 19.081,
  distal: 19.639,
  sedmye: 21.891,
  shestye: 22.855,
  premol: 23.4,
  klyki: 23.993,
  l6: 24.91,
  zhdat: 25.328,
  neobyaz: 27.836,
  l7: 29.148,
  perekr: 29.972,
  tridtsat: 31.702,
  pyatdesyat: 32.921,
  protsentov: 33.42,
  l8: 34.395,
  intruzii: 34.697,
  poocheredno: 36.288,
  gruppy: 37.762,
  odin: 38.598,
  frog: 40.061,
  l9: 41.326,
  bolshe: 44.368,
  l10: 45.599,
  dopoln: 48.35,
  mezhchel: 49.674,
  elastiki: 50.417,
  vinty: 51.648,
  l11: 52.774,
  reaktiv: 55.235,
  nagruzku: 55.827,
  l12: 56.837,
  tri: 58.985,
  voprosa: 59.159,
  q1: 59.925,
  aktivny: 60.703,
  q2: 61.435,
  oporu2: 62.677,
  q3: 63.339,
  podkl: 63.815,
  sleduyushchie: 64.337,
  l13: 65.254,
  ankorazh: 66.74,
  elastikov: 67.681,
  sleduyushchey: 69.852,
  end: 71.025,
};
export const OUTRO_T0 = CUE.end + 0.3;
export const DURATION = OUTRO_T0 + 3.0;

// scenes (storyboard S01–S08) cut on VO line onsets
export const SC = {
  s1: 0, s2: CUE.l3, s2b: CUE.l4, s3: CUE.l5, s4: CUE.l6, s5: CUE.l8, s6: CUE.l9, s7: CUE.l12, s8: CUE.l13, end: OUTRO_T0,
};
// staging model shown on screen: 12 uniform stages per tooth; 33 % overlap -> next tooth starts after 8, 50 % -> after 6
export const NST = 12;
export const PLAY = {
  seq: [CUE.sedmye - 1.0, CUE.klyki + 0.75],            // S03: order 7 -> 6 -> 5 -> 4 -> 3 (digital plan, compressed)
  retr: [CUE.klyki + 0.9, CUE.l6 + 1.8],                 // S03 tail: incisor retraction into the created space
  o33: [CUE.perekr - 0.2, CUE.pyatdesyat - 0.25],        // S04: 33 % schedule, 44 stages
  o50: [CUE.pyatdesyat - 0.15, CUE.l8 + 0.25],           // S04: 50 % schedule, 36 stages
};

const K = (id, text, at, hold, color, row = 0, size = 104) => ({ id, text, at, hold, color, row, size, dir: [0, 1] });
const until = (t, nxt) => Math.max(0.9, nxt - t - 0.25);
export const KEYWORDS = [
  K('stg', 'STAGING', CUE.l3, until(CUE.l3, CUE.raspred + 0.4), 'blue', 0, 120),
  K('seq', 'ПОСЛЕДОВАТЕЛЬНОСТЬ', CUE.raspred + 0.4, until(CUE.raspred + 0.4, CUE.l4), 'white', 0, 96),
  K('op', 'ОПОРА', CUE.oporu, until(CUE.oporu, CUE.l5), 'white', 0, 120),
  K('ord', '7 → 6 → 5 → 4 → 3', CUE.sedmye, until(CUE.sedmye, CUE.l6), 'blue', 0, 104),
  K('ovl', 'ПЕРЕКРЫТИЕ ЭТАПОВ', CUE.perekr, until(CUE.perekr, CUE.tridtsat), 'white', 0, 96),
  K('pct', '33% / 50%', CUE.tridtsat, until(CUE.tridtsat, CUE.l8), 'blue', 0, 120),
  K('frog', 'FROG STAGING', CUE.frog, until(CUE.frog, CUE.l9), 'blue', 0, 112),
  K('add', 'ДОПОЛНИТЕЛЬНАЯ ОПОРА', CUE.dopoln, until(CUE.dopoln, CUE.mezhchel), 'white', 0, 92),
  K('el', 'CLASS II ELASTICS', CUE.mezhchel, until(CUE.mezhchel, CUE.l11), 'blue', 0, 104),
  K('rx', 'РЕАКТИВНАЯ НАГРУЗКА', CUE.reaktiv, until(CUE.reaktiv, CUE.l12), 'red', 0, 92),
  K('q', 'ТРИ ВОПРОСА', CUE.tri, until(CUE.tri, CUE.q1), 'white', 0, 112),
  K('anc', 'ANCHORAGE', CUE.ankorazh, until(CUE.ankorazh, CUE.end + 0.2), 'blue', 0, 120),
];
export const QUESTIONS = [
  { n: 1, text: 'КАКИЕ ЗУБЫ АКТИВНЫ?', at: CUE.q1 },
  { n: 2, text: 'КАКИЕ ОБЕСПЕЧИВАЮТ ОПОРУ?', at: CUE.q2 },
  { n: 3, text: 'КОГДА ПОДКЛЮЧАТЬ СЛЕДУЮЩИЕ?', at: CUE.q3 },
];
