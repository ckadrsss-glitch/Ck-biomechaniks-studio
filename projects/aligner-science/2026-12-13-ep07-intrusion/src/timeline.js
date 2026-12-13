// ALIGNER SCIENCE · 07/10 — INTRUSION — timeline. Times in film seconds; CUE = VO word onsets (single Prince Nuri take;
// tools/voice_cues.py: lead 0.8 s, one 2.6 s pause after «центральные» for the bite-ramp beat, no stretching).
export { clamp01, smooth, easeInOut, easeOut, lerp, ramp, win } from '/legacy/ck-biomechanics-3d/ck-core/web/ease.js';

export const FPS = 30;
export const CUE = {
  l1: 0.8,
  strah: 2.507,
  intr0: 5.165,
  l2: 6.814,
  sed: 7.069,
  l3: 9.566,
  intrd: 12.886,
  l4: 14.36,
  raskr: 15.242,
  naklon: 16.914,
  ekstr: 17.878,
  l5: 19.352,
  kray: 21.918,
  polozh: 22.673,
  kornya: 23.184,
  l6: 23.811,
  silu: 26.04,
  kontakt: 26.585,
  l7: 27.804,
  rezul: 28.315,
  vne: 29.952,
  centra: 30.277,
  nezhel: 32.135,
  moment: 32.762,
  l8: 33.435,
  kontrol: 34.352,
  l9: 35.176,
  opor: 37.487,
  segm: 38.416,
  l10: 39.17,
  raspr: 40.575,
  etap: 42.061,
  l11: 42.781,
  frog: 43.814,
  lat: 45.521,
  centr: 47.007,
  centr_e: 47.715,
  l12: 50.524,
  nedost: 53.369,
  l13: 54.588,
  dop: 56.248,
  mini: 57.606,
  napr: 59.22,
  tyagi: 59.801,
  korney: 60.706,
  l14: 61.658,
  intr2: 62.738,
  vert: 64.294,
  l15: 66.001,
  p_force: 66.651,
  p_moment: 66.987,
  p_anch: 67.487,
  l16: 68.346,
  torka: 70.772,
  sledu: 72.038,
  end: 73.338,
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
