// ALIGNER SCIENCE · 02/10 — «Как выбрать аттачмент» — timeline. Times in film seconds; CUE = VO word onsets
// (Scribe timings of the Prince Nuri take; tools/voice_cues.py: lead 0.25 s + one inserted pause, no stretching).
// Every visual event is keyed to a cue so a new take only changes CUE.
export { clamp01, smooth, easeInOut, easeOut, lerp, ramp, win } from '/legacy/ck-biomechanics-3d/ck-core/web/ease.js';

export const FPS = 30;
export const CUE = {
  l1: 0.25,
  samost: 0.726,
  vybirat: 4.673,
  attachmenty: 5.057,
  l2: 6.101,
  vtoraya: 6.334,
  l3: 8.389,
  uderzhivat: 10.815,
  peredavat: 12.568,
  sistemu: 13.706,
  l4: 15.064,
  kakoy: 15.842,
  l5: 18.257,
  ekstrud: 20.022,
  gorizont: 21.577,
  poverkh: 23.748,
  ekstruziv: 26.407,
  l6: 27.986,
  rotacii: 28.183,
  vertikal: 29.809,
  vrash: 32.677,
  momenta: 33.362,
  l7: 34.29,
  naklon: 34.859,
  rabochey: 35.231,
  napravlenie: 37.471,
  l8: 39.679,
  odinakovye: 40.921,
  porazn: 43.394,
  l9: 44.416,
  aktivirovan: 45.914,
  poverkhnostyu: 47.783,
  l10: 49.884,
  peremeshchenie: 51.069,
  sistemu2: 53.205,
  formu: 55.318,
  raspolozh: 56.131,
  l11: 58.058,
  kappami: 60.543,
  zavtra: 61.715,
  end: 62.319,
};
export const OUTRO_T0 = CUE.end + 0.3;
export const DURATION = OUTRO_T0 + 3.0;

// Scenes (storyboard S01–S09) cut on the VO line onsets
export const SC = {
  s1: 0, s2: CUE.l3, s3: CUE.l4, s4: CUE.l5, s5: CUE.l6, s6: CUE.l7, s7: CUE.l8 - 0.45, s8: CUE.l10, s9: CUE.l11, end: OUTRO_T0,
};
// beats inside scenes that are not on a VO word
export const BEAT = {
  s4lab: CUE.gorizont - 0.55,      // arch segment 11–13 -> lab 12 (profile, sagittal section)
  s5lab: CUE.vertikal - 0.45,      // arch (front -> occlusal) -> lab 13 occlusal
  s8step3: CUE.sistemu2 + 1.15,    // working surface (not voiced: between "систему сил" and "форму")
  rule: CUE.raspolozh + 0.55,      // СНАЧАЛА БИОМЕХАНИКА — ПОТОМ АТТАЧМЕНТ
};

// Kinetic keywords (legacy kinetic.js). Rows: y = 1500 + row * 112. Colour = legacy semantics
// (blue: controlled movement / force / moment; white: names; red: risk; orange: reaction).
const K = (id, text, at, hold, color = 'white', row = 0, size = 96, dir = [0, 1]) => ({ id, text, at, hold, color, row, size, dir });
const until = (a, b, gap = 0.35) => Math.max(0.6, b - a - gap);
export const KEYWORDS = [
  K('ret', 'РЕТЕНЦИЯ', CUE.uderzhivat, until(CUE.uderzhivat, CUE.sistemu), 'white', 0, 110),
  K('sys', 'СИСТЕМА СИЛ', CUE.sistemu, until(CUE.sistemu, CUE.l4), 'blue', 0, 104),
  K('kak', 'КАК ВЫБРАТЬ?', CUE.kakoy, until(CUE.kakoy, CUE.ekstrud), 'white', 0, 110),
  K('ext', 'ЭКСТРУЗИЯ', CUE.ekstrud, until(CUE.ekstrud, CUE.gorizont), 'blue', 0, 110),
  K('hor', 'ГОРИЗОНТАЛЬНЫЙ', CUE.gorizont, until(CUE.gorizont, CUE.poverkh), 'white', 0, 96),
  K('ws', 'РАБОЧАЯ ПОВЕРХНОСТЬ', CUE.poverkh, until(CUE.poverkh, CUE.l6), 'blue', 0, 84),
  K('rot', 'РОТАЦИЯ', CUE.rotacii, until(CUE.rotacii, CUE.vertikal), 'blue', 0, 110),
  K('ver', 'ВЕРТИКАЛЬНЫЙ', CUE.vertikal, until(CUE.vertikal, CUE.momenta), 'white', 0, 100),
  K('mom', 'МОМЕНТ', CUE.momenta, until(CUE.momenta, CUE.l7, 0.25), 'blue', 0, 116),
  K('bev', 'СКОШЕННЫЙ', CUE.naklon, until(CUE.naklon, CUE.napravlenie), 'white', 0, 104),
  K('dir', 'НАПРАВЛЕНИЕ СИЛЫ', CUE.napravlenie, until(CUE.napravlenie, CUE.l8 - 0.45), 'blue', 0, 90),
  K('one', 'ОДИН АТТАЧМЕНТ', CUE.odinakovye, until(CUE.odinakovye, CUE.aktivirovan), 'white', 0, 96),
  K('act', 'РАЗНАЯ АКТИВАЦИЯ', CUE.aktivirovan, until(CUE.aktivirovan, CUE.poverkhnostyu), 'white', 0, 92),
  K('sys2', 'РАЗНАЯ СИСТЕМА СИЛ', CUE.poverkhnostyu, until(CUE.poverkhnostyu, CUE.l10), 'blue', 0, 86),
  K('rule1', 'СНАЧАЛА БИОМЕХАНИКА', BEAT.rule, until(BEAT.rule, CUE.l11, 0.2), 'blue', -1, 84),
  K('rule2', 'ПОТОМ АТТАЧМЕНТ', BEAT.rule + 0.45, until(BEAT.rule + 0.45, CUE.l11, 0.2), 'white', 0, 84),
];

// Decision algorithm (S08): four steps, each its own 3D action on tooth 12 in the arch
export const STEPS = [
  { n: 1, text: 'ПЕРЕМЕЩЕНИЕ', at: CUE.peremeshchenie },
  { n: 2, text: 'СИСТЕМА СИЛ', at: CUE.sistemu2 },
  { n: 3, text: 'РАБОЧАЯ ПОВЕРХНОСТЬ', at: BEAT.s8step3 },
  { n: 4, text: 'ФОРМА И ПОЛОЖЕНИЕ', at: CUE.formu },
];
