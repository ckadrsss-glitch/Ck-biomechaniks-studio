// CK BIOMECHANICS — Space × Bolton v2. Single source of truth for the dataset.
// Every number shown on screen is computed from these widths, and every tooth
// mesh is uniformly scaled so that its measured maximal mesiodistal crown width
// equals the width below (see teeth.js → measured widths are re-checked at load).

// Max. mesiodistal crown width, mm. Lower teeth and upper posteriors = Wheeler
// textbook means (the calibrated library size). Upper incisors/canine enlarged
// (+8 / +8 / +4 %) — the illustrative cause of the anterior Bolton discrepancy.
export const WIDTH = {
  11: 9.2, 12: 7.0, 13: 7.8, 14: 7.0, 15: 6.8, 16: 10.2, 17: 9.2,
  31: 5.0, 32: 5.5, 33: 7.0, 34: 7.0, 35: 7.2, 36: 11.3, 37: 10.9,
};
for (const k of Object.keys(WIDTH)) WIDTH[+k + 10] = WIDTH[k]; // 21–27, 41–47 symmetric

const sum = (list) => list.reduce((s, f) => s + WIDTH[f], 0);
export const U6 = [13, 12, 11, 21, 22, 23], L6 = [43, 42, 41, 31, 32, 33];
export const U12 = [16, 15, 14, ...U6, 24, 25, 26], L12 = [46, 45, 44, ...L6, 34, 35, 36];

export const NUM = {
  // Space analysis — right anterior segment of the upper arch: midline → mesial of 14
  segTeeth: [11, 12, 13],
  segReq: sum([11, 12, 13]),       // 24.0
  segAvail: 21.0,                  // arch length available in the initial model
  upper6: sum(U6),                 // 48.0
  lower6: sum(L6),                 // 35.0
  upper12: sum(U12),               // 96.0
  lower12: sum(L12),               // 86.0
  BOLTON_ANT: 77.2,                // Bolton 1958, mean (SD 1.65)
  BOLTON_OVR: 91.3,                // Bolton 1958, mean (SD 1.91)
};
NUM.segDisc = NUM.segAvail - NUM.segReq;                 // −3.0
NUM.antRatio = NUM.lower6 / NUM.upper6 * 100;            // 72.92
NUM.ovrRatio = NUM.lower12 / NUM.upper12 * 100;          // 89.58
NUM.idealUpper6 = NUM.lower6 / 0.772;                    // 45.34
NUM.upperExcess = NUM.upper6 - NUM.idealUpper6;          // 2.66
NUM.idealLower6 = NUM.upper6 * 0.772;                    // 37.06
NUM.lowerDeficit = NUM.idealLower6 - NUM.lower6;         // 2.06

// Crowding of the initial model (upper right anterior segment: 21 mm for 24 mm).
// ds = mesial drift along the arch (mm), dn = buccal(+)/palatal(−) displacement,
// dy = vertical toward the apex (+, i.e. "high"), rot = rotation about the long axis (deg)
export const CROWD = {
  11: { rot: 9, dn: 0.4 },
  12: { dn: -2.6, rot: -24, ds: 0.8, dy: 0.3 },
  13: { dn: 3.3, dy: 2.6, rot: 18, ds: 1.6, tq: 8 },
  14: { ds: 3.0, rot: 7 }, 15: { ds: 3.0 }, 16: { ds: 3.0, rot: 4 }, 17: { ds: 3.0 },
  21: { rot: -6 }, 22: { dn: 0.9, rot: 14 }, 23: { rot: -5 },
  41: { dn: 1.1, rot: 18 }, 31: { dn: -0.8, rot: -15 }, 42: { dn: -1.5, rot: -22 }, 32: { dn: 1.2, rot: 20 },
  43: { dn: 0.9, rot: 10 }, 33: { dn: 0.7, rot: -9 },
};

// Tooth set-up in the arch: torque (crown labial, deg), extrusion past the occlusal plane (mm)
export const SETUP = {
  1: { tq: 17, ex: 2.0 }, 2: { tq: 14, ex: 1.4 }, 3: { tq: 6, ex: 0.8 }, 4: { tq: 0, ex: 0.2 }, 5: { tq: 0, ex: 0 }, 6: { tq: -3, ex: 0 }, 7: { tq: -4, ex: -0.3 },
};
export const SETUP_L = {
  1: { tq: 5, ex: 0.6 }, 2: { tq: 4, ex: 0.6 }, 3: { tq: 2, ex: 0.4 }, 4: { tq: -2, ex: 0 }, 5: { tq: -4, ex: 0 }, 6: { tq: -6, ex: 0 }, 7: { tq: -8, ex: -0.2 },
};

// Semantic colours: project standard (BRAND_GUIDE) + this film's roles
export const COL = {
  space: '#2de2d0',      // brand accent turquoise — space / arch length
  prop: '#ff9a3c',       // project orange — proportion / Bolton
  risk: '#E56B52',       // standard error/risk — the detected problem only
  ok: '#2de2d0',
  text: '#ffffff', mute: '#9aa6b2',
  bg0: '#0a1730', bg1: '#06101f', bg2: '#02060d', // brand navy (brand.js) — final production
};

export const DURATION = 75;
// Voice-over (Prince Nuri, eleven_multilingual_v2): file, start (s) on the film timeline.
// The whole edit is cut to these starts and to the word timings in docs/SCRIPT.md.
export const VO = [
  { id: 'S01', file: 'assets/voice/vo1.mp3', start: 0.25 },
  { id: 'S02a', file: 'assets/voice/vo2.mp3', start: 7.26 },
  { id: 'S02b', file: 'assets/voice/vo3.mp3', start: 16.2 },
  { id: 'S03', file: 'assets/voice/vo4.mp3', start: 23.59 },
  { id: 'S04', file: 'assets/voice/vo5.mp3', start: 29.01 },
  { id: 'S05a', file: 'assets/voice/vo6.mp3', start: 39.74 },
  { id: 'S05b', file: 'assets/voice/vo7.mp3', start: 53.79 },
  { id: 'S06', file: 'assets/voice/vo8.mp3', start: 62.5 },
];
export const SCENES = [
  { id: '01', name: 'TRIPLE HOOK', t0: 0, t1: 7.0 },
  { id: '02', name: 'SPACE ANALYSIS', t0: 7.0, t1: 23.4 },
  { id: '03', name: 'REHOOK', t0: 23.4, t1: 28.8 },
  { id: '04', name: 'BOLTON ANALYSIS', t0: 28.8, t1: 39.7 },
  { id: '05', name: 'CLINICAL REVEAL', t0: 39.7, t1: 62.3 },
  { id: '06', name: 'CONCLUSION', t0: 62.3, t1: 75 },
];
