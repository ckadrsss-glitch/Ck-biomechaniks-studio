// Director: t → full scene state. Pure function of time (no state between frames).
// Timeline cut to the measured voice-over (data.js → VO; word timings in docs/SCRIPT.md).
import * as THREE from 'three';
import { NUM, U6, L6, U12, L12 } from './data.js';

export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const ease = (x) => { x = clamp(x); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
export const easeOut = (x) => 1 - Math.pow(1 - clamp(x), 3);
export const easeIO = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
export const easeExpo = (x) => { x = clamp(x); return x === 0 ? 0 : x === 1 ? 1 : x < 0.5 ? Math.pow(2, 20 * x - 10) / 2 : (2 - Math.pow(2, -20 * x + 10)) / 2; };
export const lerp = (a, b, k) => a + (b - a) * k;
export const ramp = (t, a, b, e = ease) => e((t - a) / (b - a));
export function track(keys, t, e = ease) {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 0; i < keys.length - 1; i++) { const [t0, v0] = keys[i], [t1, v1, ef] = keys[i + 1]; if (t <= t1) return lerp(v0, v1, (ef || e)((t - t0) / (t1 - t0))); }
  return keys[keys.length - 1][1];
}

// ---------------------------------------------------------------- stages (world)
export const SPACE_STAGE = { y: -36, z: 22, x0: 12 };   // row of 11-12-13 under the upper arch; ruler from x0 → x0−21
export const BOLTON_STAGE = { z: 46, gap: 3.2 };        // two rows facing each other, in front of the receding jaws

// ---------------------------------------------------------------- camera
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const UY = V(0, 1, 0), UZ = V(0, 0, 1);
export const SHOT = {
  macro:   { p: V(-12, -4, 122), g: V(-9, 3, 0), u: UY, f: 26 },
  macro2:  { p: V(-9, -3, 108), g: V(-7, 2.5, 0), u: UY, f: 26 },
  front:   { p: V(-8, 2, 150), g: V(0, 0, -6), u: UY, f: 28 },
  orbit:   { p: V(-95, 6, 105), g: V(0, 0, -2), u: UY, f: 28 },
  lat:     { p: V(-128, -1, 2), g: V(0, 0.5, 2), u: UY, f: 24 },
  lat2:    { p: V(-120, -1, 2.5), g: V(0, 0.5, 2.5), u: UY, f: 24 },
  occl:    { p: V(0, -178, -14), g: V(0, 0, -21), u: UZ, f: 30 },
  occlSeg: { p: V(-14, -122, -2), g: V(-12, 0, -8), u: UZ, f: 30 },
  occlTilt:{ p: V(-8, -150, 70), g: V(-6, 0, -14), u: UZ, f: 30 },
  spStage: { p: V(0, -16, 182), g: V(0, -24, 14), u: UY, f: 30 },
  spRow:   { p: V(-2, -24, 168), g: V(-2, -30, 22), u: UY, f: 30 },
  bMacro:  { p: V(-4.6, 9, 120), g: V(-4.6, 9, 46), u: UY, f: 26 },
  bRows:   { p: V(0, -10, 232), g: V(0, -10, 46), u: UY, f: 30 },
  bRows12: { p: V(0, -14, 410), g: V(0, -14, 46), u: UY, f: 30 },
  bAnt:    { p: V(0, -12, 226), g: V(0, -12, 46), u: UY, f: 30 },
  bAnt2:   { p: V(0, -11, 204), g: V(0, -11, 46), u: UY, f: 30 },
  bIPR:    { p: V(0, 9.5, 128), g: V(0, 9.5, 46), u: UY, f: 26 },
  bRest:   { p: V(0, -8.5, 128), g: V(0, -8.5, 46), u: UY, f: 26 },
  hero:    { p: V(-92, 20, 118), g: V(0, -1, -4), u: UY, f: 28 },
  hero2:   { p: V(-80, 16, 128), g: V(0, -1, -4), u: UY, f: 28 },
};
export const CAM = [
  // 01 hook: push-in from the first frame → front → lateral
  [0, 'macro'], [1.5, 'macro2'], [2.5, 'front'], [3.1, 'orbit'], [4.0, 'lat', easeExpo], [7.0, 'lat2'],
  // 02 space
  [8.7, 'occl'], [9.6, 'occl'], [10.6, 'occlSeg'], [11.0, 'occlSeg'], [11.9, 'spStage'], [12.4, 'spRow'], [18.9, 'spRow'],
  [19.6, 'spStage'], [20.6, 'occlTilt'], [23.4, 'occlTilt'],
  // 03 rehook
  [24.6, 'occl'], [25.9, 'occl'], [27.2, 'lat', easeExpo], [28.8, 'lat'],
  // 04 bolton
  [30.3, 'bMacro'], [31.2, 'bMacro'], [32.6, 'bRows'], [37.0, 'bRows'], [38.0, 'bRows12'], [40.3, 'bRows12'],
  // 05 reveal
  [41.5, 'bAnt'], [55.5, 'bAnt2', easeIO], [56.3, 'bIPR'], [57.4, 'bIPR'], [58.0, 'bRest'], [59.4, 'bRest'], [60.2, 'bAnt'], [62.3, 'bAnt'],
  // 06 conclusion
  [64.3, 'hero'], [66.2, 'hero'], [67.3, 'lat', easeExpo], [69.8, 'lat2'], [72.4, 'hero2'], [75, 'hero2'],
];
export function cameraAt(t, cam) {
  let a = CAM[CAM.length - 1], b = a, k = 0;
  for (let i = 0; i < CAM.length - 1; i++) if (t >= CAM[i][0] && t <= CAM[i + 1][0]) { a = CAM[i]; b = CAM[i + 1]; k = (b[2] || ease)((t - a[0]) / (b[0] - a[0])); break; }
  const A = SHOT[a[1]], B = SHOT[b[1]];
  cam.position.lerpVectors(A.p, B.p, k);
  cam.up.lerpVectors(A.u, B.u, k).normalize();
  cam.fov = lerp(A.f, B.f, k);
  cam.lookAt(new THREE.Vector3().lerpVectors(A.g, B.g, k));
  cam.updateProjectionMatrix(); cam.updateMatrixWorld();
}

// ---------------------------------------------------------------- tooth staging schedule
// each entry: fdi → [[tIn0, tIn1], [tOut0, tOut1], stage]  (stage: 'space' | 'bolton')
const sched = {};
const put = (fdi, a, b, c, d, stage) => { (sched[fdi] ||= []).push({ a, b, c, d, stage }); };
// Space analysis: 11, 12, 13 leave the arch one by one ("…с суммой мезиодистальных размеров зубов") and return
put(11, 11.5, 12.2, 18.9, 19.9, 'space');
put(12, 12.2, 12.9, 19.0, 20.0, 'space');
put(13, 12.9, 13.6, 19.1, 20.1, 'space');
// Bolton: 11 macro first, then the anterior six of both arches one by one, then posteriors to the first molars
put(11, 28.9, 30.1, 62.3, 63.9, 'bolton');
[12, 21, 13, 22, 23].forEach((f, i) => put(f, 31.1 + i * 0.27, 31.8 + i * 0.27, 62.3, 63.9, 'bolton'));
[41, 31, 42, 32, 43, 33].forEach((f, i) => put(f, 32.3 + i * 0.25, 33.0 + i * 0.25, 62.3, 63.9, 'bolton'));
[14, 24, 44, 34, 15, 25, 45, 35, 16, 26, 46, 36].forEach((f, i) => put(f, 36.9 + (i >> 2) * 0.3 + (i % 4) * 0.05, 37.6 + (i >> 2) * 0.3 + (i % 4) * 0.05, 40.3, 41.3, 'bolton'));
export const SCHED = sched;

export function stagedK(fdi, t) {
  const list = sched[fdi]; if (!list) return null;
  for (const e of list) {
    if (t >= e.a && t < e.d) {
      const kin = ease((t - e.a) / (e.b - e.a)), kout = ease((t - e.c) / (e.d - e.c));
      return { k: t < e.c ? kin : 1 - kout, stage: e.stage, out: t >= e.c };
    }
  }
  return null;
}

// ---------------------------------------------------------------- global state
export const IPR_SURF = NUM.upperExcess / 12;     // illustrative even split over the 12 approximal surfaces of 13–23 (no per-contact value is shown)
export const REST_SURF = NUM.lowerDeficit / 12;   // same for added material on 43–33
export function stateAt(t) {
  return {
    t,
    // crowded → aligned from the first frame; back to the initial model for the space analysis;
    // conditional space creation in the rehook; original model again at the start of the conclusion → planned outcome
    crowd: track([[0, 1], [0.12, 1], [1.7, 0], [7.0, 0], [8.6, 1], [23.7, 1], [25.6, 0], [62.3, 0], [62.9, 1], [64.6, 1], [66.4, 0]], t),
    hinge: track([[0, 9], [2.5, 9], [3.4, 0]], t),
    lowerDrop: track([[0, 0], [7.0, 0], [8.6, 1], [25.8, 1], [27.0, 0]], t),
    recede: track([[0, 0], [28.7, 0], [30.6, 1], [62.4, 1], [64.0, 0]], t),
    // alternative compensations, shown one at a time on the measuring rows (each reverts before the next)
    iprRow: track([[0, 0], [55.6, 0], [56.6, 1], [57.3, 1], [57.9, 0]], t),
    restRow: track([[0, 0], [57.8, 0], [58.8, 1], [59.6, 1], [60.3, 0]], t),
    // illustrative outcome of comprehensive planning (one possible plan): upper anterior widths
    // adjusted approximally + incisors retracted into the space → smaller overjet
    antRed: track([[0, 0], [64.6, 0], [66.4, IPR_SURF]], t),
    z0: track([[0, 7.0], [64.6, 7.0], [66.6, 3.4]], t),
    outro: clamp((t - 72.4) / 2.6),
  };
}
export { U6, L6, U12, L12 };
