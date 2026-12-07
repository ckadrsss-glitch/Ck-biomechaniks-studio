// ALIGNER SCIENCE · 05/10 — ROTATION — timeline. Times in film seconds; CUE = VO word onsets (timings of the single
// Prince Nuri take; tools/voice_cues.py: lead 1.0 s, no stretching, no pauses). Every visual event is keyed to a cue.
export { clamp01, smooth, easeInOut, easeOut, lerp, ramp, win } from '/legacy/ck-biomechanics-3d/ck-core/web/ease.js';

export const FPS = 30;
export const CUE = {
  l1: 1.0,
  rot: 5.493,
  l2: 6.886,
  pyat: 7.142,
  l3: 9.278,
  klyki: 9.731,
  premol: 10.183,
  l4: 13.353,
  formy: 14.328,
  koronki: 14.665,
  vrash1: 16.894,
  moment1: 17.533,
  l5: 18.38,
  rabochie: 19.495,
  poverh: 19.901,
  sistemoy: 21.445,
  l6: 22.606,
  att6: 23.918,
  nekuda: 26.031,
  povor: 26.391,
  l7: 27.227,
  prostr: 28.876,
  l8: 30.002,
  separ: 32.243,
  predv: 33.276,
  sosed: 34.774,
  l8e: 35.807,
  l9: 36.248,
  steyd: 37.293,
  slishkom: 38.268,
  aktiv: 39.116,
  tochn: 41.02,
  l9e: 42.181,
  l10: 42.506,
  sprav: 44.932,
  l11: 46.21,
  knopki: 47.893,
  elast: 48.648,
  cep11: 49.426,
  l12: 50.436,
  vyrez: 51.864,
  snimat: 53.013,
  nadev: 53.454,
  otsoed: 54.464,
  cep12: 55.056,
  l12e: 55.718,
  l13: 56.101,
  tyanut: 57.031,
  vrash13: 58.795,
  kontr13: 59.991,
  oporu: 60.699,
  l14: 61.628,
  p_space: 63.253,
  p_mech: 64.124,
  p_stag: 64.925,
  p_track: 65.726,
  l15: 66.62,
  extr: 67.433,
  sled: 69.778,
  end: 70.986,
};
export const OUTRO_T0 = CUE.end + 0.3;
export const DURATION = OUTRO_T0 + 3.0;

// scenes (storyboard S01–S09); S06 = install (H3), S07 = removable aligner / fixed chain, S06B = biomechanics of the chain
export const SC = {
  s1: 0, s2: CUE.l3, s3: CUE.l5, s4: CUE.att6 + 0.5, s5: CUE.l9, s6: CUE.l10, s7: CUE.l12, s6b: CUE.l13, s8: CUE.l14, s9: CUE.l15, end: OUTRO_T0,
};

const K = (id, text, at, hold, color, row = 0, size = 104) => ({ id, text, at, hold, color, row, size, dir: [0, 1] });
const until = (t, nxt) => Math.max(0.9, nxt - t - 0.25);
export const KEYWORDS = [
  K('rot', 'ROTATION', CUE.rot, until(CUE.rot, CUE.l3), 'blue', 0, 120),
  K('mom', 'ВРАЩАЮЩИЙ МОМЕНТ', CUE.vrash1, until(CUE.vrash1, CUE.rabochie), 'white', 0, 96),
  K('ws', 'РАБОЧАЯ ПОВЕРХНОСТЬ', CUE.rabochie, until(CUE.rabochie, CUE.sistemoy + 0.2), 'blue', 0, 92),
  K('arm', 'ПЛЕЧО СИЛЫ', CUE.sistemoy + 0.2, until(CUE.sistemoy + 0.2, SC.s4), 'orange', 0, 110),
  K('sp', 'ПРОСТРАНСТВО', CUE.prostr, until(CUE.prostr, CUE.l8 + 1.0), 'white', 0, 110),
  K('st', 'STAGING', CUE.steyd, until(CUE.steyd, CUE.aktiv), 'blue', 0, 120),
  K('pc', 'POWER CHAIN', CUE.elast, until(CUE.elast, CUE.l12 + 0.9), 'blue', 0, 116),
  K('ft', 'ФИКСИРОВАННАЯ ТЯГА', CUE.l12 + 0.9, until(CUE.l12 + 0.9, CUE.snimat - 0.15), 'white', 0, 92),
  K('sn', 'ЭЛАЙНЕР СНИМАЕТСЯ', CUE.snimat - 0.15, until(CUE.snimat - 0.15, CUE.otsoed - 0.2), 'white', 0, 92),
  K('co', 'ЦЕПОЧКА ОСТАЁТСЯ', CUE.otsoed - 0.2, until(CUE.otsoed - 0.2, CUE.l13 + 0.1), 'blue', 0, 96),
  K('mom2', 'ВРАЩАЮЩИЙ МОМЕНТ', CUE.vrash13, until(CUE.vrash13, CUE.l14), 'white', 0, 96),
  K('tr', 'TRACKING', CUE.p_track, until(CUE.p_track, CUE.l15), 'blue', 0, 120),
  K('ex', 'EXTRUSION', CUE.extr, until(CUE.extr, CUE.end + 0.2), 'blue', 0, 120),
];
export const PRINCIPLES = [
  { k: 'SPACE', ru: 'пространство и траектория', at: CUE.p_space },
  { k: 'MECHANICS', ru: 'рабочие поверхности · момент', at: CUE.p_mech },
  { k: 'STAGING', ru: 'активация на каппу', at: CUE.p_stag },
  { k: 'TRACKING', ru: 'посадка каппы · этап', at: CUE.p_track },
];
