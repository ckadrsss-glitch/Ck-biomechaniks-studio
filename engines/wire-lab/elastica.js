// CK WIRE LAB — planar elastica of a pre-formed wire held between two attachments (STATICS, beam theory).
//
// Model (geometrically non-linear Euler–Bernoulli beam, inextensible, plane bending, uniform section):
//   theta'(s) = kappa0(s) + m(s) / EI       kappa0 = curvature of the free (fabricated + preactivated) wire
//   m(s)      = -Q_A + (x - x_A) P_Ay - (y - y_A) P_Ax
// The wire is clamped at material point sA in the ALPHA attachment (pose poseA) and must arrive at material point sB
// with pose poseB (BETA attachment: same height, same slot direction = collinear slots). Unknowns: the action of the
// alpha attachment on the wire (P_A, Q_A); for the NEUTRAL position the horizontal force is zero and sB is unknown.
// Loads are returned in units of EI (EI = 1): they are exact up to the unknown stiffness, so only DIRECTIONS and
// RATIOS (M/F in mm, Mα/Mβ) are meaningful. No material constant is used anywhere. Not FEM; plasticity, friction,
// slot play and wire twist are not modelled (see FORCE_SYSTEM_VALIDATION.md of the film).
import { newton } from './wire.js';

/** arcs [{s0, R, theta}] -> function returning the mean free curvature over [a, b] */
export function kappaOf(arcs) {
  const A = arcs.filter((x) => Math.abs(x.theta) > 1e-12).map((x) => ({ a: x.s0, b: x.s0 + x.R * Math.abs(x.theta), k: Math.sign(x.theta) / x.R }));
  return (a, b) => { let k = 0; for (const x of A) { const o = Math.min(b, x.b) - Math.max(a, x.a); if (o > 0) k += x.k * o; } return k / (b - a); };
}

const wrap = (a) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
const cross = (ux, uy, vx, vy) => ux * vy - uy * vx;

/** integrate from sA (pose poseA) to sB under load {Px, Py, Q} (action of alpha on the wire). Returns nodes. */
export function integrate(kap, sA, poseA, sB, { Px, Py, Q }, ds = 0.02) {
  const n = Math.max(2, Math.ceil((sB - sA) / ds)), d = (sB - sA) / n;
  const S = new Float64Array(n + 1), X = new Float64Array(n + 1), Y = new Float64Array(n + 1), H = new Float64Array(n + 1), M = new Float64Array(n + 1);
  let x = poseA.x, y = poseA.y, h = poseA.h;
  const mAt = (x1, y1) => -Q + (x1 - poseA.x) * Py - (y1 - poseA.y) * Px;
  S[0] = sA; X[0] = x; Y[0] = y; H[0] = h; M[0] = mAt(x, y);
  for (let i = 0; i < n; i++) {
    const s = sA + i * d, k0 = kap(s, s + d);
    // RK2 (midpoint) on (x, y, h)
    const m1 = mAt(x, y), hm = h + 0.5 * d * (k0 + m1), xm = x + 0.5 * d * Math.cos(h), ym = y + 0.5 * d * Math.sin(h);
    const m2 = mAt(xm, ym), hmid = h + 0.5 * d * (k0 + m2);
    x += d * Math.cos(hmid); y += d * Math.sin(hmid); h += d * (k0 + m2);
    void hm; S[i + 1] = s + d; X[i + 1] = x; Y[i + 1] = y; H[i + 1] = h; M[i + 1] = mAt(x, y);
  }
  return { S, X, Y, H, M, n };
}

/** Solve the installed shape.
 *  mode 'neutral': P_Ax = 0, unknowns (P_Ay, Q_A, sB)   — the horizontal force is zero (neutral position)
 *  mode 'fixed'  : sB given, unknowns (P_Ax, P_Ay, Q_A) — activation = sB smaller than in the neutral position */
export function solveElastica({ kap, sA, poseA, poseB, sB, mode = 'fixed', guess }) {
  const res = (u) => {
    const [a, b, c] = u, load = mode === 'neutral' ? { Px: 0, Py: a, Q: b } : { Px: a, Py: b, Q: c }, s1 = mode === 'neutral' ? c : sB;
    const r = integrate(kap, sA, poseA, s1, load, 0.04), k = r.n;
    return [r.X[k] - poseB.x, r.Y[k] - poseB.y, wrap(r.H[k] - poseB.h) * 10];
  };
  const g0 = guess ?? (mode === 'neutral' ? [0, 0, sB] : [0, 0, 0]);
  const u = newton(res, g0, { iters: 60, tol: 1e-9, h: 1e-6 });
  const load = mode === 'neutral' ? { Px: 0, Py: u[0], Q: u[1] } : { Px: u[0], Py: u[1], Q: u[2] };
  const s1 = mode === 'neutral' ? u[2] : sB;
  const r = integrate(kap, sA, poseA, s1, load, 0.02), k = r.n, B = { x: r.X[k], y: r.Y[k], h: r.H[k] };
  // loads ON THE TEETH (reaction of the wire): alpha gets -P_A, -Q_A; beta gets +P_A and Q_A - (B - A) x P_A
  const onAlpha = { Fx: -load.Px, Fy: -load.Py, M: -load.Q };
  const onBeta = { Fx: load.Px, Fy: load.Py, M: load.Q - cross(B.x - poseA.x, B.y - poseA.y, load.Px, load.Py) };
  return { u, load, sB: s1, nodes: r, B, onAlpha, onBeta, residual: Math.hypot(...res(u)) };
}

/** Full-length placed shape f(s) -> {x, y, h}: elastic between sA and sB, free curvature outside (cantilevered ends). */
export function shapeOf(kap, L, sol, sA, poseA, ds = 0.05) {
  const { nodes } = sol, sB = sol.sB;
  const before = [], after = [];
  { let x = poseA.x, y = poseA.y, h = poseA.h; for (let s = sA; s > 0; ) { const d = Math.min(ds, s); const k = kap(s - d, s), hm = h - 0.5 * d * k; x -= d * Math.cos(hm); y -= d * Math.sin(hm); h -= d * k; s -= d; before.push([s, x, y, h]); } }
  { const k0 = nodes.n; let x = nodes.X[k0], y = nodes.Y[k0], h = nodes.H[k0]; for (let s = sB; s < L; ) { const d = Math.min(ds, L - s); const k = kap(s, s + d), hm = h + 0.5 * d * k; x += d * Math.cos(hm); y += d * Math.sin(hm); h += d * k; s += d; after.push([s, x, y, h]); } }
  const S = [...before.reverse().map((p) => p[0]), ...nodes.S, ...after.map((p) => p[0])];
  const X = [...before.map((p) => p[1]), ...nodes.X, ...after.map((p) => p[1])];
  const Y = [...before.map((p) => p[2]), ...nodes.Y, ...after.map((p) => p[2])];
  const H = [...before.map((p) => p[3]), ...nodes.H, ...after.map((p) => p[3])];
  const f = (s) => {
    if (s <= S[0]) return { x: X[0], y: Y[0], h: H[0] };
    let lo = 0, hi = S.length - 1; if (s >= S[hi]) return { x: X[hi], y: Y[hi], h: H[hi] };
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (S[m] <= s) lo = m; else hi = m; }
    const u = (s - S[lo]) / (S[hi] - S[lo] || 1); return { x: X[lo] + (X[hi] - X[lo]) * u, y: Y[lo] + (Y[hi] - Y[lo]) * u, h: H[lo] + (H[hi] - H[lo]) * u };
  };
  return f;
}
