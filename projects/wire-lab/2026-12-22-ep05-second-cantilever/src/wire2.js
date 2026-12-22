// ============================================================================
//  Second cantilever — fabrication + activation layer over the ORIGINAL design (src/dc/wire3.js, verbatim).
//
//  The bend program is program3 of the original film with one addition: a forming progress p (0..1) per bend, so
//  the bench can show each bend being made (developed length conserved, curvature grows 0 -> 1/r; at p = 1 the
//  centre line is identical to the original program3 — checked in tools/qa.cjs).
//
//  CORRECTION of the activation direction (docs/SECOND_CANTILEVER_GEOMETRY.md): in the original the passive hook lay
//  DELTA2 = 3.6 mm OCCLUSAL to the first cantilever's distal end and was pulled down onto it, while the hook curls
//  OVER that end from above. Released, such a wire springs back upward: it would lift off or push the molar up —
//  not the intrusive force the film claims. Here the passive hook lies `delta` GINGIVAL to the end; the free end is
//  lifted and hooked over it, and the elastic recovery (downward) presses the 47 tube apically = intrusive force.
//  Every bend of the original is kept; only the solved passive inclination (`rise`) changes sign with the target.
// ============================================================================
import { V } from './dc/model.js';
import { runTurtle } from './dc/wire.js';
import { RISER, toLocal3, toWorld3, toWorldDir3 } from './dc/wire3.js';
export { RISER, toLocal3, toWorld3, toWorldDir3 };
// riser length (original 0.25 mm). V2 (slot at 44-45): the arm then runs lingual-gingival under the tipped tube, so a
// longer riser lowers the arm below the tube's gingival-mesial corner (qa)
let RISER2 = RISER;
export function setRiser(v) { RISER2 = v; }

// Hook curl radius. Original: 0.55 mm (centre line). With an edgewise curl of 0.025" wire (in-plane 0.635 mm) the inner
// opening is 2*(0.55 - 0.3175) = 0.465 mm, narrower than the first cantilever it must enclose (0.62 mm wide in the original
// model): the original QA excluded the hook zone. The first cantilever crosses the curl plane obliquely (tube tipped 26.5 deg,
// 12 deg out of the plane), so its section there is ~0.80 mm wide: 0.75 mm gives a 0.865 mm opening (checked in tools/qa.cjs).
export const R_ORIG = 0.55, R_HOOK = 0.75;

export const BENDS = ['B1', 'B2', 'B3', 'B4', 'B5', 'B6'];   // B1 90° slot bend, B2 arm inclination, B3/B4 lingual offset, B5 up, B6 hook curl
/** program3 of the original film, with forming progress f[B] per bend (default 1 = the original program). */
export function program2({ L, o, rise, side = 1 }, f = {}, r6 = R_HOOK) {
  // side +1 = lingual offset (original), -1 = buccal offset (V2: slot at 44-45 lies lingual of the hook point, arch curve)
  const p = (k) => f[k] ?? 1;
  return [
    { op: 'line', len: 3.3, tag: 'slot' },
    { op: 'arc', axis: 'n2', ang: 90, r: 1.0, p: p('B1'), tag: 'bend', id: 'B1' },
    { op: 'arc', axis: 'n2', ang: rise, r: 3.0, p: p('B2'), tag: 'bend', id: 'B2' },
    { op: 'line', len: L, tag: 'arm' },
    { op: 'arc', axis: 'n1', ang: 30 * side, r: 0.8, p: p('B3'), tag: 'offset', id: 'B3' },
    { op: 'line', len: Math.max(0, o), tag: 'offset' },
    { op: 'arc', axis: 'n1', ang: -30 * side, r: 0.8, p: p('B4'), tag: 'offset', id: 'B4' },
    { op: 'arc', axis: 'n2', ang: 90 - rise, r: 0.6, p: p('B5'), tag: 'hook', id: 'B5' },
    { op: 'line', len: RISER2, tag: 'hook' },
    { op: 'arc', axis: 'n1', ang: 180, r: r6, p: p('B6'), tag: 'hook', id: 'B6' },
    { op: 'line', len: 0.5, tag: 'hook' },
  ];
}
/** arc-length positions of every op start in the program (s0, s1 per op) */
export function stations(design, r6 = R_HOOK) {
  let s = 0; const out = [];
  for (const o of program2(design, {}, r6)) { const len = o.op === 'line' ? o.len : Math.abs(o.ang) * Math.PI / 180 * o.r; out.push({ ...o, s0: s, s1: s + len }); s += len; }
  return { ops: out, L: s };
}
/** centre line (local frame of wire3: +x = world down, +y = world distal, +z = buccal) with forming progress f and
 *  a deflection d of the free end (number = vertical, d < 0 = lifted occlusally; or a local vector [down, distal, buccal]),
 *  carried by the hook and distributed along the arm with the cantilever-beam profile w = s^2(3L - s)/(2L^3). */
export function centreLine2(design, f = {}, d = 0, ds = 0.12, r6 = R_HOOK) {
  const run = runTurtle(program2(design, f, r6), ds);
  const dv = Array.isArray(d) ? d : [d, 0, 0];
  const a = run.tags.indexOf('arm'), b = run.tags.lastIndexOf('arm');
  const pts = run.pts.map((q) => [...q]);
  if (Math.hypot(...dv) > 1e-9 && a >= 0) {
    const s0 = run.s[a], L = run.s[b] - s0;
    for (let i = a; i < pts.length; i++) { const s = Math.min(run.s[i] - s0, L), w = i > b ? 1 : (s * s * (3 * L - s)) / (2 * L * L * L); for (let k = 0; k < 3; k++) pts[i][k] += dv[k] * w; }
  }
  return { pts, tags: run.tags, s: run.s, run };
}
/** hook-curl centre (local): highest point of the curl (min local x) + curl radius (as hookCentre3 of the original) */
export function hookCentre2(run, r6 = R_HOOK) {
  const pts = run.pts.filter((_, i) => run.tags[i] === 'hook'), top = pts.reduce((m, q) => (q[0] < m[0] ? q : m));
  return [top[0] + r6, top[1], top[2]];
}
/** Newton solve of (L, o, rise) so that the hook centre lands on `target` (local) — the original solve3 with r6 */
export function solve2(target, r6 = R_HOOK, init = null) {
  // offset direction is a design choice, not a free variable (the 30/30 arc pair alone shifts 0.21 mm): lingual first;
  // if the lingual solution needs no straight offset (o -> 0) and still misses, solve the buccal variant
  const a = solve2s(target, r6, init, 1); if (a.o > 0.01 || a.err < 0.02) return a;
  const b = solve2s(target, r6, init, -1); return b.err < a.err ? b : a;
}
function solve2s(target, r6, init, side) {
  let x = init ? { ...init, side } : { L: 14, o: 1.0, rise: 15, side };
  const f = (y) => hookCentre2(runTurtle(program2(y, {}, r6), 0.2), r6);
  for (let it = 0; it < 60; it++) {
    const c = f(x), e = V.sub(target, c); if (V.len(e) < 0.01) break;
    const J = [['L', 0.2], ['o', 0.1], ['rise', 0.5]].map(([k, d]) => V.mul(V.sub(f({ ...x, [k]: x[k] + d }), c), 1 / d));
    const A = [0, 1, 2].map((i) => [J[0][i], J[1][i], J[2][i]]);
    const det = (M) => M[0][0] * (M[1][1] * M[2][2] - M[1][2] * M[2][1]) - M[0][1] * (M[1][0] * M[2][2] - M[1][2] * M[2][0]) + M[0][2] * (M[1][0] * M[2][1] - M[1][1] * M[2][0]);
    const Dt = det(A); if (Math.abs(Dt) < 1e-9) break;
    const sol = [0, 1, 2].map((c2) => det(A.map((r, i) => r.map((v, j) => (j === c2 ? e[i] : v)))) / Dt);
    x = { L: Math.max(3, x.L + sol[0] * 0.8), o: Math.max(0, x.o + sol[1] * 0.8), rise: x.rise + sol[2] * 0.8, side };
  }
  return { ...x, err: V.len(V.sub(target, f(x))) };
}
/** passive design: hook centre `delta` mm GINGIVAL (local +x) to the engaged hook target `Hl` (local) */
export function passiveDesign(Hl, delta, r6 = R_HOOK) { return solve2(V.add(Hl, [delta, 0, 0]), r6); }
