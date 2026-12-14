// ALIGNER SCIENCE · 08/10 — TORQUE — timeline. Times in film seconds; CUE = VO word onsets (single Prince Nuri take;
// tools/voice_cues.py: lead 0.8 s, one 1.5 s pause after «моментом» for the force & moment beat, no stretching).
export { clamp01, smooth, easeInOut, easeOut, lerp, ramp, win } from '/legacy/ck-biomechanics-3d/ck-core/web/ease.js';

export const FPS = 30;
export const CUE = {
  l1: 0.8,
  strah: 2.46,
  l2: 3.563,
  tork: 5.502,
  l3: 6.477,
  vos: 6.733,
  l4: 9.09,
  plan: 10.355,
  l5: 11.4,
  koren: 12.305,
  l6: 13.35,
  naklon: 15.51,
  korp: 17.089,
  l6e: 18.575,
  l7: 18.9,
  silo: 21.594,
  moment: 22.186,
  moment_e: 22.859,
  l8: 24.534,
  rab: 26.368,
  att: 27.378,
  pr: 28.051,
  geom: 30.28,
  l9: 32.103,
  garant: 32.846,
  real: 33.705,
  l10: 35.818,
  rasp: 36.886,
  kor2: 38.047,
  kornya: 38.523,
  etap: 39.15,
  l11: 39.986,
  opor: 42.366,
  komp: 43.736,
  nezh: 44.502,
  l12: 46.511,
  bolshe: 47.927,
  luchshe: 49.645,
  l13: 50.795,
  granic: 52.792,
  kosti: 53.813,
  l14: 54.533,
  polozh: 57.099,
  traek: 59.293,
  sistem: 60.524,
  opor2: 61.301,
  l15: 62.323,
  dist: 63.252,
  sledu: 65.237,
  end: 66.479,
};

export const OUTRO_T0 = CUE.end + 0.3;
export const DURATION = OUTRO_T0 + 3.0;

// scenes (storyboard): S01a hook (front) 0–3 · S01b where is the root (sagittal) · S02 tipping / translation / root movement ·
// S03 force & moment (+ pause: couple) · S04 aligner section · S05 Power Ridge macro · S06 A/B/C auxiliaries · S07 Simon 2014 ·
// S08 staging · S09 retraction A/B + overcorrection · S10 H3 bone limits · S11 principles · S12 distalization teaser
export const SC = {
  s1: 0, s1b: 3.0, s2: CUE.l6, s3: CUE.l7, s4: CUE.l8, s5: CUE.att, s6: CUE.geom, s7: CUE.garant + 0.05, s8: CUE.l10, s9: CUE.l11,
  s10: CUE.l12, s11: CUE.l14, s12: CUE.l15, end: OUTRO_T0,
};

const K = (id, text, at, hold, color, row = 0, size = 104) => ({ id, text, at, hold, color, row, size, dir: [0, 1] });
const until = (t, nxt) => Math.max(0.9, nxt - t - 0.25);
export const KEYWORDS = [
  K('tq', 'TORQUE', CUE.tork, until(CUE.tork, CUE.l4), 'blue', 0, 124),
  K('gk', 'А ГДЕ КОРЕНЬ?', CUE.koren, until(CUE.koren, CUE.l6 + 0.2), 'white', 0, 104),
  K('ti', 'TIPPING', CUE.naklon, until(CUE.naklon, CUE.korp), 'red', 0, 116),
  K('tr', 'TRANSLATION', CUE.korp, until(CUE.korp, CUE.l6e - 0.1), 'green', 0, 104),
  K('rm', 'ROOT MOVEMENT', CUE.l6e - 0.1, 1.05, 'blue', 0, 100),
  K('fm', 'FORCE & MOMENT', CUE.moment, until(CUE.moment, CUE.l8), 'white', 0, 100),
  K('pr', 'POWER RIDGE', CUE.pr, until(CUE.pr, CUE.geom), 'blue', 0, 112),
  K('st', 'STAGING', CUE.etap, until(CUE.etap, CUE.l11 + 0.4), 'blue', 0, 116),
  K('pt', 'PALATAL ROOT TORQUE', CUE.l11 + 1.4, until(CUE.l11 + 1.4, CUE.komp), 'green', 0, 84),
  K('oc', 'OVERCORRECTION', CUE.komp, until(CUE.komp, CUE.l12), 'orange', 0, 100),
  K('bl', 'BONE LIMITS', CUE.granic, until(CUE.granic, CUE.l14), 'red', 0, 112),
  K('di', 'DISTALIZATION', CUE.dist, until(CUE.dist, CUE.end + 0.2), 'blue', 0, 104),
];
export const PRINCIPLES = [
  { k: 'ROOT POSITION', ru: 'положение корня', at: CUE.polozh },
  { k: 'FORCE SYSTEM', ru: 'силы и моменты', at: CUE.polozh + 1.15 },
  { k: 'STAGING', ru: 'коронка и корень по этапам', at: CUE.traek },
  { k: 'ANCHORAGE', ru: 'опора', at: CUE.sistem },
  { k: 'BONE LIMITS', ru: 'границы альвеолы', at: CUE.opor2 },
];
// Simon et al. 2014 (BMC Oral Health 14:68): mean accuracy of upper incisor torque 42 % (SD 0.2), 30 patients, retrospective
export const SIMON = { pct: 42, plan: 10, got: '4,2' };
