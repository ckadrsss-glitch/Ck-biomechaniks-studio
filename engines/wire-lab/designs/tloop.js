// CK WIRE LAB — T-loop design (parametric). Geometry of one documented configuration is passed in from the
// episode spec (projects/wire-lab/<ep>/assets/tloop.json); nothing here invents dimensions.
//
// Material coordinate s runs from the ANTERIOR end (s = 0, alpha / canine side) toward the POSTERIOR end.
// In its own program frame the wire starts at the origin heading +x; the loop turns to -y there (right turns),
// so placing the wire with heading = PI (toward the posterior, world -x) puts the loop gingivally (world +y).
//
// Plastic bends, in the order the wire meets them from the anterior end:
//   F1  -90  anterior leg base      (rectangular plier, sharp corner, radius rc)
//   F2  -90  anterior leg top       (rectangular plier)
//   F3 +180  anterior end of T-bar  (loop-forming plier, radius = barGap/2)
//   F4 +180  posterior end of T-bar (loop-forming plier)
//   F5  -90  posterior leg top      (rectangular plier)
//   F6  -90  posterior leg base     (rectangular plier)
// then preactivation: small bends distributed between the occlusal (legs) and apical (bars) portions of the loop.
import { bend, program, stateAt, placed, newton } from '../wire.js';

export function buildTLoop(spec) {
  const { width: W, height: H, barGap: Gb, legGap, rc, armAnt, armPost, tail = 0 } = spec;
  const g = legGap / 2, Rt = Gb / 2;
  const legStraight = (H - Gb) - 2 * rc;                 // straight part of each vertical leg
  // V7: optional asymmetric legs (straight lengths of the end-A / end-B leg); default = symmetric legStraight
  const legSA = spec.legAnt ?? legStraight, legSB = spec.legPost ?? legStraight;
  const barHalf = W / 2 - Rt - g - rc;                   // straight part of each half of the lower T-bar
  const topBar = W - 2 * Rt;                             // straight part of the upper T-bar
  const arcL = (R, a) => R * Math.abs(a);
  const D = Math.PI / 180;
  const TC = spec.tools?.corner ?? 'rect', TT = spec.tools?.turn ?? 'loop';   // instrument per bend type
  let s = 0; const F = [];
  s += armAnt;                                F.push(bend('F1', s, rc, -90 * D, { tool: TC, label: 'anterior leg · base' }));
  s += arcL(rc, 90 * D) + legSA;              F.push(bend('F2', s, rc, -90 * D, { tool: TC, label: 'anterior leg · top' }));
  s += arcL(rc, 90 * D) + barHalf;            F.push(bend('F3', s, Rt, 180 * D, { tool: TT, label: 'T-bar · anterior end' }));
  s += arcL(Rt, 180 * D) + topBar;            F.push(bend('F4', s, Rt, 180 * D, { tool: TT, label: 'T-bar · posterior end' }));
  s += arcL(Rt, 180 * D) + barHalf;           F.push(bend('F5', s, rc, -90 * D, { tool: TC, label: 'posterior leg · top' }));
  s += arcL(rc, 90 * D) + legSB;              F.push(bend('F6', s, rc, -90 * D, { tool: TC, label: 'posterior leg · base' }));
  s += arcL(rc, 90 * D);
  const sLoopEnd = s, sLoopStart = F[0].s0;
  const L = s + armPost + tail;                          // tail = excess cut off at the end of fabrication

  // landmarks (material coordinates)
  const legA = [F[0].s0 + arcL(rc, 90 * D), F[1].s0];
  const legP = [F[4].s0 + arcL(rc, 90 * D), F[5].s0];
  const barA = [F[1].s0 + arcL(rc, 90 * D), F[2].s0];
  const top = [F[2].s0 + arcL(Rt, Math.PI), F[3].s0];
  const barP = [F[3].s0 + arcL(Rt, Math.PI), F[4].s0];
  const mid = (top[0] + top[1]) / 2;

  // preactivation bends: positions as fractions of the straight segments (spec.pre.at = [[segment, fraction], …])
  // V6: arms are preactivation regions too ('armA' = from the anterior end to F1, 'armP' = from F6 to the posterior end)
  const seg = { legA, barA, top, barP, legP, armA: [0, F[0].s0], armP: [sLoopEnd, L] };
  // A bend named after a corner ('F1' …) is an OVERBEND of that corner: the extra arc (same radius, same plier) is
  // added right before the corner, so every straight segment stays straight and the angle grows only in the bend.
  const byF = Object.fromEntries(F.map((f) => [f.id, f]));
  // optional 4th element { R, tool }: own radius (V6: large radius = curvature over a length, not a sharp bend)
  const pre = (spec.pre?.bends || []).map(([name, u, deg, o = {}], i) => {
    // u = 'after': the extra arc follows the corner (eats the segment after it) — keeps the leg length exact
    if (byF[name]) { const f = byF[name], Rb = o.R ?? f.R, ex = Rb * Math.abs(deg * D), s0 = u === 'after' ? f.s0 + f.R * Math.abs(f.angle) : f.s0 - ex; return bend(`P${i + 1}`, s0, Rb, deg * D, { tool: o.tool ?? f.tool ?? 'rect', corner: name, side: u === 'after' ? 'after' : 'before', label: `overbend ${name}` }); }
    const [a, b] = seg[name], Rb = o.R ?? spec.pre.R; return bend(`P${i + 1}`, a + (b - a) * u, Rb, deg * D, { tool: o.tool ?? 'bird', region: name, label: `preactivation ${i + 1}` });
  });
  const preTotal = pre.reduce((x, p) => x + p.angle, 0);

  return { spec, L, sCut: s + armPost, F, pre, preTotal, sLoopStart, sLoopEnd, mid, legA, legP, barA, barP, top, g, Rt };
}

/** Current arcs for a fabrication state: theta[id] = current angle (defaults: 0). */
export function arcsFor(T, theta = {}, holdEnd = {}) {
  // holdEnd[id]: the plier holds the wire AFTER the bend (the arc grows backward from its final end point)
  return [...T.F, ...T.pre].map((b) => { const th = theta[b.id] ?? 0; return { s0: holdEnd[b.id] ? b.s0 + b.R * (Math.abs(b.angle) - Math.abs(th)) : b.s0, R: b.R, theta: th }; });
}
/** Straight segments and arcs along the centreline (fabrication table). */
export function segments(T) {
  const B = [...T.F].sort((a, b) => a.s0 - b.s0), out = []; let s = 0;
  for (const b of B) { out.push({ kind: 'straight', s0: s, s1: b.s0, len: b.s0 - s }); const e = b.s0 + b.R * Math.abs(b.angle); out.push({ kind: 'arc', id: b.id, s0: b.s0, s1: e, len: e - b.s0, R: b.R, angle: b.angle }); s = e; }
  out.push({ kind: 'straight', s0: s, s1: T.L, len: T.L - s }); return out;
}
export const finalTheta = (T, withPre = true) => Object.fromEntries([...T.F, ...(withPre ? T.pre : [])].map((b) => [b.id, b.angle]));

/** Elastic regions for a loaded (installed) loop.
 *  la, lp  = fraction of the preactivation still present in the anterior / posterior half (1 = free, 0 = fully straightened)
 *  dA, dP  = leg opening rotation (rad) of the anterior / posterior leg: + rotates the leg base outward,
 *            the top of the leg back (the T-bar stays parallel), i.e. the legs separate = activation. */
export function elastic(T, { la = 1, lp = 1, dA = 0, dP = 0 }) {
  const lo = (l) => [l[0], (l[0] + l[1]) / 2], hi = (l) => [(l[0] + l[1]) / 2, l[1]];
  const R = (iv, d) => ({ s0: iv[0], s1: iv[1], dTheta: d });
  return [
    // the preactivation is straightened elastically where it was bent (+-0.6 mm around each bend arc)
    ...T.pre.map((p) => R([p.s0 - 0.6, p.s0 + p.R * Math.abs(p.angle) + 0.6], -(1 - (p.s0 < T.mid ? la : lp)) * p.angle)),
    // anterior leg: wire travels toward -y in the program frame; opening = base turns less, top turns more
    R(lo(T.legA), +dA), R(hi(T.legA), -dA),
    R(lo(T.legP), -dP), R(hi(T.legP), +dP),
  ];
}

/** Program of the finished loop under an elastic state. */
export const loaded = (T, e, withPre = true) => program(T.L, arcsFor(T, finalTheta(T, withPre)), elastic(T, e));

/** Solve the elastic state that connects the two attachments.
 *  anchor: material point sA of the wire held in the ANTERIOR attachment at pose pa (world, h = heading toward posterior);
 *  target: material point sP must sit at pose pp in the POSTERIOR attachment.
 *  Unknowns: la, lp, d (symmetric leg opening; dA = dP = d) — 3 equations: x, y, heading at sP. */
export function solveInstalled(T, sA, pa, sP, pp, guess = [0, 0, 0], legSplit = 0.5) {
  const f = (u) => {
    const [la, lp, d] = u; const P = loaded(T, { la, lp, dA: d * 2 * legSplit, dP: d * 2 * (1 - legSplit) });
    const w = placed(P, sA, pa); const q = w(sP);
    let dh = q.h - pp.h; while (dh > Math.PI) dh -= 2 * Math.PI; while (dh < -Math.PI) dh += 2 * Math.PI;
    return [q.x - pp.x, q.y - pp.y, dh * 5];
  };
  const u = newton(f, guess);
  const [la, lp, d] = u, e = { la, lp, dA: d * 2 * legSplit, dP: d * 2 * (1 - legSplit) };
  return { e, u, res: f(u), P: loaded(T, e) };
}

export { stateAt, placed };
