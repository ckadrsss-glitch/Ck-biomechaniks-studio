// CK BIOMECHANICS — Space × Bolton. Clinical dataset (mm). Single source of truth
// for geometry, on-screen numbers and QC. FDI notation; index 0 = central incisor.

export const UPPER = [
  { n: 1, type: 'incisor',  w: 8.8,  t: 7.0,  h: 10.6, tip: 2.0, torque: 17 },
  { n: 2, type: 'incisor',  w: 6.8,  t: 6.2,  h: 9.0,  tip: 1.4, torque: 14 },
  { n: 3, type: 'canine',   w: 8.4,  t: 8.1,  h: 10.2, tip: 0.8, torque: 6 },
  { n: 4, type: 'premolar', w: 7.9,  t: 9.2,  h: 8.2,  tip: 0.2, torque: 0 },
  { n: 5, type: 'premolar', w: 7.7,  t: 9.0,  h: 7.6,  tip: 0.0, torque: 0 },
  { n: 6, type: 'molar',    w: 10.4, t: 11.2, h: 7.0,  tip: 0.0, torque: -3 },
  { n: 7, type: 'molar',    w: 9.6,  t: 10.8, h: 6.6,  tip: -0.3, torque: -4 },
];
export const LOWER = [
  { n: 1, type: 'incisor',  w: 5.3,  t: 5.8,  h: 9.0,  tip: 0.6, torque: 5 },
  { n: 2, type: 'incisor',  w: 5.8,  t: 6.1,  h: 9.3,  tip: 0.6, torque: 4 },
  { n: 3, type: 'canine',   w: 6.4,  t: 7.4,  h: 10.6, tip: 0.4, torque: 2 },
  { n: 4, type: 'premolar', w: 7.5,  t: 7.8,  h: 8.0,  tip: 0.0, torque: -2 },
  { n: 5, type: 'premolar', w: 7.8,  t: 8.3,  h: 7.6,  tip: 0.0, torque: -4 },
  { n: 6, type: 'molar',    w: 12.0, t: 10.6, h: 7.2,  tip: 0.0, torque: -6 },
  { n: 7, type: 'molar',    w: 10.8, t: 10.3, h: 6.8,  tip: -0.2, torque: -8 },
];

const sum = (a, k) => a.slice(0, k).reduce((s, d) => s + d.w, 0);
export const NUM = {
  upper6: 2 * sum(UPPER, 3),          // 48.0
  lower6: 2 * sum(LOWER, 3),          // 35.0
  upper12: 2 * sum(UPPER, 6),         // 100.0
  lower12: 2 * sum(LOWER, 6),         // 89.6
  // Space analysis — upper right lateral segment 13–15
  segReq: UPPER[2].w + UPPER[3].w + UPPER[4].w, // 24.0
  segAvail: 21.0,
  antReq: 2 * sum(UPPER, 2),          // 31.2 (12–22)
  BOLTON_ANT: 77.2,
  BOLTON_OVR: 91.3,
};
NUM.antRatio = NUM.lower6 / NUM.upper6 * 100;          // 72.92
NUM.ovrRatio = NUM.lower12 / NUM.upper12 * 100;        // 89.6
NUM.upperExcess = NUM.upper6 - NUM.lower6 / 0.772;     // 2.66
NUM.iprScale = (NUM.upper6 - NUM.upperExcess) / NUM.upper6; // 0.9446

export const COL = {
  bg0: '#2b2f35', bg1: '#1d2024',
  teal: '#35d6c7', amber: '#ffb648', red: '#ff4b4e',
  text: '#eef1f4', mute: '#8d96a1',
};

export const DURATION = 63;
export const SCENES = [
  { id: '01', name: 'TRIPLE HOOK', t0: 0, t1: 5 },
  { id: '02', name: 'SPACE ANALYSIS', t0: 5, t1: 19 },
  { id: '03', name: 'SECOND HOOK', t0: 19, t1: 25 },
  { id: '04', name: 'BOLTON ANALYSIS', t0: 25, t1: 41 },
  { id: '05', name: 'CLINICAL REVEAL', t0: 41, t1: 54 },
  { id: '06', name: 'CLINICAL CONCLUSION', t0: 54, t1: 63 },
];

// Voice-over (Prince Nuri) — target timing for sync; preview-only display.
export const VO = [
  [0.4, 2.1, 'Зубы идеально выровнены.'],
  [2.3, 4.9, 'Но почему мы всё ещё не можем получить правильную окклюзию?'],
  [7.0, 9.4, 'Сначала определяем, сколько места доступно'],
  [9.6, 12.0, 'и сколько необходимо для размещения зубов.'],
  [12.6, 14.6, 'Важно учитывать не только общий дефицит,'],
  [14.6, 16.8, 'но и его распределение по сегментам.'],
  [19.5, 23.3, 'Но даже если дефицит пространства устранён полностью, проблема может остаться.'],
  [23.6, 24.3, 'Почему?'],
  [26.0, 31.0, 'Анализ Болтона позволяет определить, насколько размеры верхних и нижних зубов соответствуют друг другу.'],
  [31.4, 33.6, 'Для этого сравниваем передние шесть зубов,'],
  [34.0, 36.4, 'а затем двенадцать зубов каждой челюсти.'],
  [42.0, 45.6, 'Теперь мы понимаем, что проблема может заключаться не в количестве места,'],
  [45.8, 47.8, 'а в диспропорции размеров зубов.'],
  [48.2, 50.4, 'И это уже меняет наш план лечения.'],
  [54.3, 58.0, 'Поэтому ещё до начала лечения важно знать не только сколько места нам необходимо,'],
  [58.2, 61.0, 'но и насколько размеры зубов совместимы между собой.'],
];
