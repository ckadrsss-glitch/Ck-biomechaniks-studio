// ALIGNER SCIENCE · 07/10 — INTRUSION — timeline. Times in film seconds; CUE = VO word onsets (single Prince Nuri take;
// tools/voice_cues.py: lead 0.8 s, one 2.6 s pause after «центральные» for the bite-ramp beat, no stretching).
export { clamp01, smooth, easeInOut, easeOut, lerp, ramp, win } from '/legacy/ck-biomechanics-3d/ck-core/web/ease.js';

export const FPS = 30;
export const CUE = {
  l1: 0.8,
  strah: 2.507,
  intr0: 5.165,
  l2: 6.547,
  sed: 6.791,
  l3: 8.811,
  intrd: 12.48,
  l4: 13.931,
  raskr: 14.801,
  naklon: 16.485,
  ekstr: 17.448,
  l5: 18.923,
  kray: 21.489,
  polozh: 22.255,
  kornya: 22.766,
  l6: 23.393,
  silu: 25.645,
  kontakt: 26.191,
  l7: 27.41,
  rezul: 27.921,
  vne: 29.558,
  centra: 29.883,
  nezhel: 31.741,
  moment: 32.368,
  l8: 33.041,
  kontrol: 33.958,
  l9: 34.782,
  opor: 37.093,
  segm: 38.022,
  l10: 38.765,
  raspr: 40.169,
  etap: 41.655,
  l11: 42.375,
  frog: 43.443,
  lat: 45.138,
  centr: 46.624,
  centr_e: 47.333,
  l12: 50.142,
  nedost: 52.487,
  l13: 53.636,
  dop: 55.308,
  mini: 56.655,
  napr: 58.223,
  tyagi: 58.78,
  korney: 59.685,
  l14: 60.637,
  intr2: 62.1,
  vert: 63.644,
  l15: 65.409,
  p_force: 66.059,
  p_moment: 66.408,
  p_anch: 66.907,
  l16: 67.685,
  torka: 70.123,
  sledu: 71.377,
  end: 72.689,
};
export const OUTRO_T0 = CUE.end + 0.3;
export const DURATION = OUTRO_T0 + 3.0;

// scenes (storyboard): S01a hook 0–3 · S01b · S02 A/B/C · S03 root control (VO «положение корня») · S04 force system ·
// S05 H2 + anchorage · S06 staging (+ Felix evidence) · S07 bite ramps (pause) · S08 TAD · S09 principles · S10 torque teaser
export const SC = {
  s1: 0, s1b: 3.0, s2: CUE.l3, s3: CUE.l5, s4: CUE.l6, s5: CUE.l8, s6: CUE.l10, s7: CUE.centr_e + 0.1, s8: CUE.l12, s9: CUE.l14, s10: CUE.l16 + 0.4, end: OUTRO_T0,
};

const K = (id, text, at, hold, color, row = 0, size = 104) => ({ id, text, at, hold, color, row, size, dir: [0, 1] });
const until = (t, nxt) => Math.max(0.9, nxt - t - 0.25);
export const KEYWORDS = [
  K('in', 'INTRUSION', CUE.intr0, until(CUE.intr0, CUE.sed), 'blue', 0, 124),
  K('ti', 'TRUE INTRUSION', CUE.intrd, until(CUE.intrd, CUE.naklon), 'green', 0, 100),
  K('ri', 'RELATIVE INTRUSION', CUE.naklon, until(CUE.naklon, CUE.l5), 'orange', 0, 92),
  K('kk', 'КОНТРОЛЬ КОРНЯ', CUE.kornya, until(CUE.kornya, CUE.l6 + 0.3), 'white', 0, 104),
  K('an', 'ANCHORAGE', CUE.opor, until(CUE.opor, CUE.l10), 'orange', 0, 116),
  K('fs', 'FROG STAGING', CUE.frog, until(CUE.frog, CUE.lat), 'blue', 0, 112),
  K('br', 'BITE RAMPS', CUE.centr_e + 0.5, until(CUE.centr_e + 0.5, CUE.l12), 'white', 0, 116),
  K('tad', 'TAD-ASSISTED INTRUSION', CUE.mini, until(CUE.mini, CUE.l14), 'blue', 0, 84),
  K('tq', 'TORQUE', CUE.torka, until(CUE.torka, CUE.end + 0.2), 'blue', 0, 124),
];
export const PRINCIPLES = [
  { k: 'FORCE', ru: 'направление силы', at: CUE.p_force },
  { k: 'MOMENT', ru: 'линия действия и ЦС', at: CUE.p_moment },
  { k: 'ANCHORAGE', ru: 'опора и ретенция', at: CUE.p_anch },
  { k: 'STAGING', ru: 'распределение по этапам', at: CUE.p_anch + 0.55 },
];
// Fracchia et al. 2025 (J Clin Med, systematic review, 8 studies, no meta-analysis): ranges reported across studies
export const FRACCHIA = { mm: '0,4–1,5 мм', pct: '35–65 %' };
