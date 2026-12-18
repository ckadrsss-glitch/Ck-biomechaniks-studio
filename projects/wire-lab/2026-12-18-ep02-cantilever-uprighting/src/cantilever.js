// CK WIRE LAB · EP02 — parametric molar-uprighting cantilever (pure module: browser + Node; film, template tool and
// validation report run the SAME numbers).
//
// ONE wire, TMA 0.017 x 0.025 in, bent from end A (working end) toward the hook:
//   working end (straight, in the 47 tube) -> B0 compact STOP BEND (apical) at the mesial tube edge -> short drop -> B0b
//   partial return: the long active arm keeps descending (no return to the tube level) -> B1 90 deg occlusal riser (Tweed) -> B2 180 deg hook curl toward LINGUAL (out of plane,
//   Bird Beak round beak) -> short tip; the blank excess (tail) is cut. arm descent and arm length are solved from the case.
// In-plane (B0, B1): the wire plane = world x-y (x mesial, y occlusal, z buccal), small section dimension in the plane.
// Out-of-plane (B2): rotation about the in-plane normal, the large dimension lies in the curl plane (bend radius about b).
// Units mm / rad. No material constant: elastic shapes use EI = 1 (forces are relative; only directions and ratios mean
// anything). Evidence: geometry = DESIGN (author-adjustable); deflected shapes = STATICS (planar elastica, one-couple).
export const INCH = 25.4;
export const sectionOf = (spec) => { const [p, q] = String(spec).replace(/[^0-9.x]/g, '').split('x').map(Number); return { a: Math.min(p, q) * INCH / 2, b: Math.max(p, q) * INCH / 2, inch: [Math.min(p, q), Math.max(p, q)] }; };
const D2R = Math.PI / 180;

/** Bends and material landmarks. ONE wire, individual geometry (sp.design comes from the clinical case, see film.designCase):
 *  working end (in the 47 tube) -> B0 compact STOP BEND at the mesial tube edge (apical, stopDeg) -> short drop `stop` ->
 *  B0b partial return (occlusal, stopDeg - alpha): the long active arm keeps descending at alpha, it does NOT return to the
 *  tube level -> B1 90 deg OCCLUSAL riser (Tweed) -> riser -> B2 180 deg hook curl toward LINGUAL (Bird Beak 139) -> tip;
 *  the blank carries `tail` mm that is cut after the hook. No helix, no loop, no auxiliary arch.
 *  alpha and La are solved from the case (not universal values). The stop bend limits the insertion depth into the tube
 *  (it does not by itself prevent the end slipping back out). */
export function buildCantilever(sp) {
  const d = sp.design, rc = sp.rc, q = Math.PI / 2, R = sp.hookR, st = d.stopDeg * D2R, al = (d.alpha_deg ?? 0) * D2R;
  const B = [], S = {};
  let s = 0;
  S.tubeC = sp.tubeOver + sp.tubeLen / 2;           // material point at the tube centre (installed)
  S.clamp = S.tubeC + sp.tubeLen / 2;                // mesial end of the tube = clamp of the elastic span
  S.endA = 0; s = S.clamp + d.exit; S.b0 = s;
  B.push({ id: 'B0', s0: s, R: rc, angle: -st, axis: 'v' }); s += rc * st; S.stop0 = s; s += d.stop; S.b0b = s;
  B.push({ id: 'B0b', s0: s, R: rc, angle: st - al, axis: 'v' }); s += rc * Math.abs(st - al); S.arm0 = s; s += d.La; S.b1 = s;
  B.push({ id: 'B1', s0: s, R: rc, angle: +q, axis: 'v' }); s += rc * q; S.riser0 = s; s += sp.riser; S.b2 = s;
  B.push({ id: 'B2', s0: s, R, angle: Math.PI, axis: 'u' }); s += R * Math.PI; S.tip0 = s; s += sp.tip;
  const L = s;
  return { L, Lblank: L + (sp.tail ?? 0), B, S, rc, R, inPlane: B.filter((b) => b.axis === 'v'), curl: B.find((b) => b.axis === 'u') };
}
export const finalTheta = (C) => Object.fromEntries(C.B.map((b) => [b.id, b.angle]));

/** In-plane integration from pose0 = {x, y, h}. th = {id: current angle} (plastic arcs wrap from s0: occupy [s0, s0 + R|th|]).
 *  kx(s, x, y) = extra (elastic) curvature. Returns arrays on a grid of step ds up to sEnd (= start of the curl). */
export function integrate(C, th, { pose0 = { x: 0, y: 0, h: 0 }, kx = null, ds = 0.02, sEnd = null } = {}) {
  const arcs = C.inPlane.map((b) => ({ a: b.s0, b: b.s0 + b.R * Math.abs(th[b.id] ?? 0), k: Math.sign(th[b.id] ?? 0) / b.R })).filter((a) => a.b - a.a > 1e-9);
  const sE = sEnd ?? C.curl.s0, n = Math.ceil(sE / ds), X = new Float64Array(n + 1), Y = new Float64Array(n + 1), Hh = new Float64Array(n + 1);
  let x = pose0.x, y = pose0.y, h = pose0.h; X[0] = x; Y[0] = y; Hh[0] = h;
  for (let i = 0; i < n; i++) {
    const s0 = i * ds, s1 = Math.min(sE, s0 + ds), d = s1 - s0; let dth = 0;
    for (const a of arcs) { const o = Math.min(s1, a.b) - Math.max(s0, a.a); if (o > 0) dth += o * a.k; }
    if (kx) dth += kx((s0 + s1) / 2, x + Math.cos(h) * d / 2, y + Math.sin(h) * d / 2) * d;
    const hm = h + dth / 2, ch = Math.abs(dth) > 1e-9 ? 2 * Math.sin(dth / 2) / dth : 1;   // exact chord of a constant-curvature step
    x += Math.cos(hm) * d * ch; y += Math.sin(hm) * d * ch; h += dth; X[i + 1] = x; Y[i + 1] = y; Hh[i + 1] = h;
  }
  return { ds, n, sE, X, Y, H: Hh };
}
function interp(I, s) {
  const u = Math.max(0, Math.min(I.n, s / I.ds)), i = Math.min(I.n - 1, Math.floor(u)), f = u - i;
  return { x: I.X[i] + (I.X[i + 1] - I.X[i]) * f, y: I.Y[i] + (I.Y[i + 1] - I.Y[i]) * f, h: I.H[i] + (I.H[i + 1] - I.H[i]) * f };
}
/** rigid in-plane placement: material point sRef at pose P */
export function placeI(I, sRef, P) {
  const r = interp(I, sRef), dh = P.h - r.h, c = Math.cos(dh), sn = Math.sin(dh);
  const at = (s) => { const q = interp(I, s), dx = q.x - r.x, dy = q.y - r.y; return { x: P.x + c * dx - sn * dy, y: P.y + sn * dx + c * dy, h: q.h + dh }; };
  return at;
}
/** full 3D sampler: in-plane part (at) up to the curl, then the curl (angle thC so far, radius R, toward -z) and the tip.
 *  Returns s -> {p:[x,y,z], t:[...], u:[...] (small-dim direction), v:[...] (large-dim direction)}; z0 = plane depth. */
export function rod3(C, at, thC, z0 = 0, zf = null) {
  const c = C.curl, sC = c.s0, R = c.R;
  const end = at(sC), tx = Math.cos(end.h), ty = Math.sin(end.h), nx = -ty, ny = tx;
  const phiMax = Math.abs(thC), sCurlEnd = sC + R * phiMax;
  return (s) => {
    const zz = z0 + (zf ? zf(s) : 0);
    if (s <= sC) { const q = at(s); return { p: [q.x, q.y, zz], t: [Math.cos(q.h), Math.sin(q.h), 0], u: [-Math.sin(q.h), Math.cos(q.h), 0], v: [0, 0, 1] }; }
    const phi = Math.min(s - sC, R * phiMax) / R, rest = Math.max(0, s - sCurlEnd);
    const sp = Math.sin(phi), cp = Math.cos(phi);
    let px = end.x + R * sp * tx, py = end.y + R * sp * ty, pz = zz - R * (1 - cp);
    const t = [cp * tx, cp * ty, -sp], v = [sp * tx, sp * ty, cp];
    px += t[0] * rest; py += t[1] * rest; pz += t[2] * rest;
    return { p: [px, py, pz], t, u: [nx, ny, 0], v };
  };
}

// ---------------------------------------------------------------------------------------------------------------------
//  ONE-COUPLE STATICS (installed): the working end is straight in the tube (clamp at the mesial tube end); a single force
//  F, perpendicular to the archwire (vertical, frictionless along the arch), acts at the hook. The curl wraps the archwire,
//  so the hook centre (= in-plane point at the end of the riser) sits at a fixed height below the archwire centre.
//  Bending moment in the span: m(s) = F (x_h - x(s)); curvature kappa = kappa0 + m / EI, EI = 1.
// ---------------------------------------------------------------------------------------------------------------------
/** tube = {x, y, h} pose of the tube centre (axis toward mesial). Returns the shape with force F (EI = 1). */
export function shapeWithF(C, tube, F, { iters = 8, xh0 = null, zf = null } = {}) {
  const th = finalTheta(C), S = C.S, sc = S.tubeC;
  const pose0 = { x: tube.x - Math.cos(tube.h) * sc, y: tube.y - Math.sin(tube.h) * sc, h: tube.h };
  let xh = xh0, I = null;
  for (let k = 0; k < iters; k++) {
    if (xh === null) { I = integrate(C, th, { pose0 }); xh = interp(I, C.curl.s0).x; if (F === 0) break; continue; }
    const xr = xh;
    I = integrate(C, th, { pose0, kx: (s, x) => (s > S.clamp && s < C.curl.s0 ? F * (xr - x) : 0) });
    const nx = interp(I, C.curl.s0).x; if (Math.abs(nx - xh) < 1e-7) { xh = nx; break; } xh = nx;
  }
  const at = (s) => interp(I, s), hk = at(C.curl.s0);
  return { I, at, F, xh: hk.x, yh: hk.y, hh: hk.h, tube };
}
/** solve F >= 0 so that the hook centre reaches yTarget (contact). If the passive hook is already above, F = 0 (no contact). */
export function solveHook(C, tube, yTarget, { guess = 1e-3 } = {}) {
  const g = (F) => shapeWithF(C, tube, F).yh - yTarget;
  const g0 = g(0); if (g0 >= 0) return { ...shapeWithF(C, tube, 0), contact: false };
  let F0 = 0, F1 = Math.max(guess, 1e-4), g1 = g(F1);
  while (g1 < 0 && F1 < 10) { F0 = F1; F1 *= 2; g1 = g(F1); }
  let a = F0, b = F1, ga = g(a);
  for (let k = 0; k < 60; k++) { const m = (a + b) / 2, gm = g(m); if ((gm < 0) === (ga < 0)) { a = m; ga = gm; } else b = m; if (b - a < 1e-10) break; }
  const sol = shapeWithF(C, tube, (a + b) / 2); sol.contact = true; return sol;
}
/** loads on the TOOTH (47) at the tube centre and the reaction on the archwire, from the solution (EI = 1 units). */
export function loads(sol, crPt = null) {
  const F = sol.F, d = sol.xh - sol.tube.x;                       // perpendicular distance tube centre -> line of action (vertical)
  const out = { F, d_mm: d, onTooth: { Fy: +F, M: F * d }, onArch: { Fy: -F }, MperF_tube_mm: d };
  if (crPt) { out.onToothAboutCR = { M: F * (sol.xh - crPt.x) }; out.MperF_CR_mm = sol.xh - crPt.x; }
  return out;
}
/** pure-geometry dimension table of the design (straight lengths, bend radii, total length) */
export function dimensionTable(sp, C) {
  const sec = sectionOf(sp.wire.section), S = C.S, d = sp.design;
  return {
    wire: `${sp.wire.material} ${sp.wire.section}`, section_mm: [2 * sec.a, 2 * sec.b].map((v) => +v.toFixed(3)),
    note: 'INDIVIDUAL: arm descent angle and arm length are solved from the measurement of THIS case (film.designCase); not universal values',
    attachment: sp.attachment, in_tube_mm: S.clamp, stop_bend_from_tube_mm: d.exit, stop_bend_deg: d.stopDeg, stop_drop_mm: d.stop, arm_descent_deg: d.alpha_deg, arm_mm: +d.La.toFixed(2), riser_mm: sp.riser, tip_mm: sp.tip, tail_cut_mm: sp.tail,
    bends: C.B.map((b) => ({ id: b.id, angle_deg: +(b.angle * 180 / Math.PI).toFixed(1), centreline_radius_mm: +b.R.toFixed(3), plane: b.axis === 'v' ? (b.angle < 0 ? 'in plane, APICAL (small dimension)' : 'in plane, OCCLUSAL (small dimension)') : 'out of plane, lingual (large dimension)', tool: b.axis === 'v' ? 'Tweed arch bending pliers' : 'Bird Beak 139' })),
    hook_centreline_diameter_mm: 2 * C.R, hook_inner_opening_mm: +(2 * (C.R - sec.b)).toFixed(3),
    total_length_mm: +C.L.toFixed(2), blank_length_mm: +C.Lblank.toFixed(2), landmarks_s_mm: Object.fromEntries(Object.entries(S).map(([k, v]) => [k, +v.toFixed(3)])),
  };
}
