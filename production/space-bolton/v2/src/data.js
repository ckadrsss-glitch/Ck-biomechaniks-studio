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
  bg0: '#2a2f36', bg1: '#1b1f24', bg2: '#101317', // graphite (author request) — see docs/AUDIT.md
};

export const DURATION = 75;
export const SCENES = [
  { id: '01', name: 'TRIPLE HOOK', t0: 0, t1: 7 },
  { id: '02', name: 'SPACE ANALYSIS', t0: 7, t1: 31 },
  { id: '03', name: 'SECOND HOOK', t0: 31, t1: 38 },
  { id: '04', name: 'BOLTON ANALYSIS', t0: 38, t1: 57 },
  { id: '05', name: 'CLINICAL REVEAL', t0: 57, t1: 67 },
  { id: '06', name: 'CONCLUSION', t0: 67, t1: 74 },
];
