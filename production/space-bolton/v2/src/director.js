// Director: t → full scene state. Pure function of time (no state between frames).
import * as THREE from 'three';
import { NUM, U6, L6, U12, L12 } from './data.js';

export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const ease = (x) => { x = clamp(x); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
export const easeOut = (x) => 1 - Math.pow(1 - clamp(x), 3);
export const easeExpo = (x) => { x = clamp(x); return x === 0 ? 0 : x === 1 ? 1 : x < 0.5 ? Math.pow(2, 20 * x - 10) / 2 : (2 - Math.pow(2, -20 * x + 10)) / 2; };
export const lerp = (a, b, k) => a + (b - a) * k;
export const ramp = (t, a, b, e = ease) => e((t - a) / (b - a));
export function track(keys, t, e = ease) {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 0; i < keys.length - 1; i++) { const [t0, v0] = keys[i], [t1, v1, ef] = keys[i + 1]; if (t <= t1) return lerp(v0, v1, (ef || e)((t - t0) / (t1 - t0))); }
  return keys[keys.length - 1][1];
}

// ---------------------------------------------------------------- stages (world)
export const SPACE_STAGE = { y: -36, z: 22, x0: 12 };   // row of 13-12-11 under the upper arch; ruler from x0 → x0−21
export const BOLTON_STAGE = { z: 46, gap: 3.2 };        // two rows facing each other, in front of the receding jaws

// ---------------------------------------------------------------- camera
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const UY = V(0, 1, 0), UZ = V(0, 0, 1);
export const SHOT = {
  macro:   { p: V(-6, -6, 82), g: V(-6, 4, 4), u: UY, f: 26 },
  front:   { p: V(-8, 2, 150), g: V(0, 0, -6), u: UY, f: 28 },
  orbit:   { p: V(-95, 6, 105), g: V(0, 0, -2), u: UY, f: 28 },
  lat:     { p: V(-128, -1, 2), g: V(0, 0.5, 2), u: UY, f: 24 },
  lat2:    { p: V(-120, -1, 2.5), g: V(0, 0.5, 2.5), u: UY, f: 24 },
  occl:    { p: V(0, -178, -14), g: V(0, 0, -21), u: UZ, f: 30 },
  occlSeg: { p: V(-14, -122, -2), g: V(-12, 0, -8), u: UZ, f: 30 },
  occlTilt:{ p: V(-8, -150, 70), g: V(-6, 0, -14), u: UZ, f: 30 },
  spStage: { p: V(0, -16, 182), g: V(0, -24, 14), u: UY, f: 30 },
  spRow:   { p: V(-2, -24, 168), g: V(-2, -30, 22), u: UY, f: 30 },
  bMacro:  { p: V(-4.6, 13, 134), g: V(-4.6, 13, 46), u: UY, f: 26 },
  bRows:   { p: V(0, -12, 238), g: V(0, -12, 46), u: UY, f: 30 },
  bRows12: { p: V(0, -16, 420), g: V(0, -16, 46), u: UY, f: 30 },
  bAnt:    { p: V(0, -14, 228), g: V(0, -14, 46), u: UY, f: 30 },
  hero:    { p: V(-92, 20, 118), g: V(0, -1, -4), u: UY, f: 28 },
};
export const CAM = [
  [0, 'macro'], [1.0, 'macro'], [2.6, 'front'], [3.6, 'orbit'], [4.3, 'lat', easeExpo], [7.0, 'lat2'],
  [9.2, 'occl'], [11.4, 'occl'], [12.6, 'occlSeg'], [14.2, 'occlSeg'], [16.0, 'spStage'], [16.8, 'spRow'], [21.6, 'spRow'],
  [24.4, 'spStage'], [25.9, 'occlTilt'], [31.0, 'occl'],
  [33.0, 'occl'], [34.6, 'lat'], [37.8, 'lat'],
  [40.0, 'bMacro'], [41.8, 'bMacro'], [44.0, 'bRows'], [51.4, 'bRows'], [53.4, 'bRows12'], [56.6, 'bRows12'],
  [58.0, 'bAnt'], [66.0, 'bAnt'],
  [67.8, 'hero'], [68.8, 'lat'], [70.6, 'lat2'], [72.0, 'hero'], [75, 'hero'],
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
// each entry: fdi → [[tIn0, tIn1], [tOut0, tOut1], stage]  (stage: 'space' | 'bolton' | 'macro')
const sched = {};
const put = (fdi, a, b, c, d, stage) => { (sched[fdi] ||= []).push({ a, b, c, d, stage }); };
// Space analysis: 11, 12, 13 explode to the measuring row and return
put(11, 16.6, 17.5, 24.4, 25.6, 'space');
put(12, 18.2, 19.1, 24.5, 25.7, 'space');
put(13, 19.8, 20.7, 24.6, 25.8, 'space');
// Bolton: 11 macro first, then the anterior six of both arches, then posteriors to the first molars
put(11, 38.4, 39.8, 66.0, 67.6, 'bolton');
[12, 21, 13, 22, 23].forEach((f, i) => put(f, 41.9 + i * 0.42, 42.7 + i * 0.42, 66.0, 67.6, 'bolton'));
[41, 31, 42, 32, 43, 33].forEach((f, i) => put(f, 44.6 + i * 0.4, 45.4 + i * 0.4, 66.0, 67.6, 'bolton'));
[14, 24, 44, 34, 15, 25, 45, 35, 16, 26, 46, 36].forEach((f, i) => put(f, 51.4 + (i >> 2) * 0.55 + (i % 4) * 0.08, 52.2 + (i >> 2) * 0.55 + (i % 4) * 0.08, 56.7, 57.7, 'bolton'));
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
export function stateAt(t) {
  return {
    t,
    crowd: track([[0, 1], [1.0, 1], [2.6, 0], [7.0, 0], [9.0, 1], [31.2, 1], [33.0, 0]], t),
    hinge: track([[0, 9], [2.6, 9], [3.6, 0]], t),
    lowerDrop: track([[0, 0], [7.0, 0], [9.0, 1], [33.0, 1], [34.6, 0]], t),
    recede: track([[0, 0], [38.6, 0], [41.0, 1], [66.0, 1], [67.6, 0]], t),
    // illustrative compensations (stage rows) and final outcome (arch)
    iprRow: track([[0, 0], [61.6, 0], [63.0, 1], [64.0, 1], [64.4, 0]], t),
    restRow: track([[0, 0], [64.3, 0], [65.4, 1], [66.0, 1], [66.4, 0]], t),
    upAnt: track([[0, 1], [66.4, 1], [67.6, NUM.upper6 > 0 ? (NUM.idealUpper6 / NUM.upper6) : 1]], t),
    z0: track([[0, 7.0], [66.4, 7.0], [68.0, 3.4]], t),
    outro: clamp((t - 72.0) / 3.0) * 3.0,
  };
}
export { U6, L6, U12, L12 };
