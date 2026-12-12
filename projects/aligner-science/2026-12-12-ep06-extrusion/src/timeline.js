// ALIGNER SCIENCE · 06/10 — EXTRUSION — timeline. Times in film seconds; CUE = VO word onsets (single Prince Nuri take;
// tools/voice_cues.py: lead 0.8 s, one 1.6 s pause after «эластиками» for the bootstrap beat, no stretching).
export { clamp01, smooth, easeInOut, easeOut, lerp, ramp, win } from '/legacy/ck-biomechanics-3d/ck-core/web/ease.js';

export const FPS = 30;
export const CUE = {
  l1: 0.8,
  strah: 2.425,
  extr0: 5.258,
  l2: 7.046,
  shest: 7.313,
  l3: 9.647,
  zaplan: 11.284,
  l4: 13.223,
  rab: 14.291,
  silu: 17.263,
  l5: 18.227,
  gor: 20.073,
  l6: 22.151,
  pryam: 23.881,
  skos: 25.135,
  l7: 26.412,
  dve: 27.852,
  tri: 30.151,
  odin: 32.531,
  rez: 35.7,
  l8: 36.025,
  forma: 37.976,
  vzaim: 39.74,
  l9: 41.331,
  oporu: 42.968,
  polozh: 43.467,
  kornya: 44.001,
  l10: 44.617,
  sila: 45.685,
  nezhel: 47.299,
  moment: 47.937,
  l11: 49.156,
  sled: 51.142,
  l12: 52.593,
  posad: 53.08,
  prostr: 54.172,
  sost: 54.799,
  l13: 56.47,
  dop: 58.362,
  knop: 60.812,
  elast: 61.753,
  elast_e: 62.67,
  l14: 64.711,
  p_surf: 65.779,
  p_force: 67.01,
  p_anch: 67.985,
  p_track: 68.496,
  l15: 69.204,
  intr: 70.481,
  sledu: 72.072,
  end: 73.314,
};
export const OUTRO_T0 = CUE.end + 0.3;
export const DURATION = OUTRO_T0 + 3.0;

// scenes S01–S10 (storyboard); S05 = anchorage (VO «опору»), S06 = root control (VO «положение корня»)
export const SC = {
  s1: 0, s2: CUE.l3, s3: CUE.l6, s4: CUE.l7, s5: CUE.vzaim, s6: CUE.polozh - 0.1, s7: CUE.l11, s8: CUE.l13, s9: CUE.l14, s10: CUE.l15, end: OUTRO_T0,
};

const K = (id, text, at, hold, color, row = 0, size = 104) => ({ id, text, at, hold, color, row, size, dir: [0, 1] });
const until = (t, nxt) => Math.max(0.9, nxt - t - 0.25);
export const KEYWORDS = [
  K('ex', 'EXTRUSION', CUE.extr0, until(CUE.extr0, CUE.l3), 'blue', 0, 124),
  K('ws', 'РАБОЧАЯ ПОВЕРХНОСТЬ', CUE.rab, until(CUE.rab, CUE.silu), 'blue', 0, 92),
  K('ef', 'ЭКСТРУЗИВНАЯ СИЛА', CUE.silu, until(CUE.silu, CUE.l6), 'white', 0, 94),
  K('op', 'ОПОРА', CUE.oporu, until(CUE.oporu, CUE.s6 + 0.1), 'orange', 0, 124),
  K('cr', 'КОНТРОЛЬ КОРНЯ', CUE.kornya, until(CUE.kornya, CUE.l11), 'white', 0, 104),
  K('ot', 'OFF-TRACKING', CUE.sled, until(CUE.sled, CUE.l13), 'orange', 0, 116),
  K('dm', 'ДОПОЛНИТЕЛЬНАЯ МЕХАНИКА', CUE.dop, until(CUE.dop, CUE.l14), 'blue', 0, 86),
  K('in', 'INTRUSION', CUE.intr, until(CUE.intr, CUE.end + 0.2), 'blue', 0, 124),
];
export const PRINCIPLES = [
  { k: 'SURFACE', ru: 'рабочая поверхность', at: CUE.p_surf },
  { k: 'FORCE', ru: 'направление силы · момент', at: CUE.p_force },
  { k: 'ANCHORAGE', ru: 'опора и ретенция', at: CUE.p_anch },
  { k: 'TRACKING', ru: 'реализация перемещения', at: CUE.p_track },
];
// Groody et al. 2023 (AJODO, RCT): mean achieved share of the planned extrusion, maxillary lateral incisors
export const GROODY = { H: 79, HIB: 78, HGB: 78, O: 62 };
