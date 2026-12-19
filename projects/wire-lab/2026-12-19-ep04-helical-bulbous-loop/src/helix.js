// CK WIRE LAB · EP04 — HELICAL BULBOUS LOOP: parametric 3D model of ONE wire bent step by step (pure module: browser + Node).
//
// Reference: the author's handout "Helical bulbous loop exercise" (items 1-11): rectangular wire .020 x .025 in, Tweed omega
// loop bending plier, loop length 7.0 mm, outer diameter 3.0-3.5 mm.
//   item 3: bend up 90 deg · item 4: bend up 30 deg more (120 total, the leg leans toward the fixed arm) ·
//   item 5: marking point 5.5 mm -> formation of a 7.0 mm loop · item 6: hold the wire 3.0 mm from the end of the beak and
//   bend the wire roundly with the index finger · item 7: 1 1/2 helical completed · item 8: symmetry · item 9: plier
//   position (loop base) · item 10: bend up the distal leg · item 11: flatness.
//
// World (bench): x to the right, y up, the wire plane z = 0, +z toward the camera (the beak tips). s = 0 at the left end of
// the FIXED arm (heading 0, to the right); the first mark is at x = 0. Bends act DOWNSTREAM of their start (the plier holds
// the upstream part, the free part moves).
//   F  first bend at the mark (left turn, tip section of the round beak)
//   T  the helix: a right turn round the round beak, finger-formed (bulbous: the coil is a little larger than the beak),
//      with a pitch along the beak axis so that the turns lie side by side (never through each other)
//   P  finger alignment of the free (distal) leg back toward the loop plane at the end of the helix (out-of-plane only)
//   D  distal bend at the loop base (left turn) that also brings the distal arm back into the plane of the fixed arm
// 3D integration of a UNIT tangent (heading h in the plane, pitch g out of it): the wire length never changes.
// Evidence: fabrication geometry = ILLUSTRATIVE kinematics (plastic bends at the tool, no springback).
export const INCH = 25.4;
export const D2R = Math.PI / 180;
export const sectionOf = (spec) => { const [p, q] = String(spec).replace(/[^0-9.x]/g, '').split('x').map(Number); return { a: Math.min(p, q) * INCH / 2, b: Math.max(p, q) * INCH / 2, inch: [Math.min(p, q), Math.max(p, q)] }; };
const sstep = (u) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));

/** pitch profile of the helix in coil angle theta (rad, material): two equal ramps of dz = +p each (turn 1 at 0 .. p,
 *  turn 2 one full turn later at p .. 2p), flat in between, so that z(theta + 2 pi) = z(theta) + p wherever the turns
 *  overlap. +z = toward the beak tip (bench camera) = buccal in the clinic, away from the gingiva. */
const _prof = new Map();
export function pitchProfile(Rc, p, A0 = 10 * D2R, A1 = 195 * D2R, ease = 25 * D2R, lead2 = 40 * D2R) {
  const key = `${Rc.toFixed(6)}|${p}|${lead2}`; if (_prof.has(key)) return _prof.get(key);
  const bump = (th) => sstep((th - A0) / ease) * (1 - sstep((th - (A1 - ease)) / ease));
  // amplitude so that the ramp gives dz = +p exactly (numerical integral of sin(g) over the arc)
  const dz = (gA) => { let z = 0; const n = 600, d = (A1 - A0) / n; for (let i = 0; i < n; i++) z += Math.sin(gA * bump(A0 + (i + 0.5) * d)) * Rc * d; return z; };
  let lo = 0, hi = 0.6; for (let i = 0; i < 36; i++) { const m = (lo + hi) / 2; if (dz(m) > p) hi = m; else lo = m; }
  const gA = (lo + hi) / 2, T = 2 * Math.PI;
  // second rise starts lead2 before the full turn: while the second turn is being wrapped, its free straight part already
  // climbs (pitch at the contact) and clears the first turn by the turn gap; in the formed helix turn 2 sits >= p above turn 1
  const g = (th) => (th < T - lead2 ? gA * bump(th) : gA * bump(th - T + lead2));
  const r = { g, gA, A0, A1, ease, p, lead2 }; _prof.set(key, r); return r;
}

/** 3D integration; th = {F, T, P, D} current angles (rad; F/D + = left turn, T < 0 = right turn, P = pitch change).
 *  Bench (plastic bending at the tool): each bend's arc length grows with its angle (radius fixed).
 *  Clinic (elastic activation): pass the material arcs Farc / Tarc / Darc (angles of the formed bends): the arc lengths stay
 *  fixed and the curvature changes (angle / arc), and Dk = 1 keeps the formed out-of-plane part of D. */
export function integrate(O, th, { ds = 0.01 } = {}) {
  const S = O.S, aF = th.F ?? 0, aT = Math.abs(th.T ?? 0), aP = th.P ?? 0, aD = th.D ?? 0;
  const fF = O.RF * Math.abs(th.Farc ?? aF), fT = O.Rc * (th.Tarc ?? aT), fD = O.RD * Math.abs(th.Darc ?? aD);
  const rF = fF > 1e-9 ? Math.abs(aF) / fF : 0, rT = fT > 1e-9 ? aT / fT : 0, rD = fD > 1e-9 ? Math.abs(aD) / fD : 0;
  const thEnd = th.Tarc ?? aT, gEnd = O.prof.g(thEnd);
  const kD = th.Dk ?? aD / O.aD;                          // fraction of the distal bend done (its out-of-plane part goes with it)
  const n = Math.ceil(O.L / ds), X = new Float64Array(n + 1), Y = new Float64Array(n + 1), Z = new Float64Array(n + 1), Hh = new Float64Array(n + 1), G = new Float64Array(n + 1);
  const gOf = (s) => {
    let g = 0;
    if (s > S.T) g = O.prof.g(Math.min((s - S.T) / O.Rc, thEnd));
    if (s > S.topEnd + O.P0) g += aP * sstep((s - S.topEnd - O.P0) / O.lP);
    if (s > S.D && fD > 1e-9) g -= kD * O.gLeg * Math.min(1, (s - S.D) / fD);
    return g;
  };
  // in-plane arcs (exact overlap integration of the curvature: no grid error at the arc ends)
  const arcs = [[S.F, S.F + fF, Math.sign(aF) * rF], [S.T, S.T + fT, -rT], [S.D, S.D + fD, Math.sign(aD) * rD]].filter((q) => q[1] - q[0] > 1e-9);
  const dTh = (s0, s1) => { let v = 0; for (const [a0, a1, k] of arcs) { const o = Math.min(s1, a1) - Math.max(s0, a0); if (o > 0) v += o * k; } return v; };
  let x = -S.mark, y = 0, z = 0, h = 0; X[0] = x; Y[0] = y; Z[0] = z; Hh[0] = h; G[0] = 0;
  for (let i = 0; i < n; i++) {
    const s0 = i * ds, s1 = Math.min(O.L, s0 + ds), d = s1 - s0, sm = (s0 + s1) / 2;
    const dt = dTh(s0, s1), hm = h + dt / 2, gm = gOf(sm), ch = Math.abs(dt) > 1e-9 ? 2 * Math.sin(dt / 2) / dt : 1;
    x += Math.cos(gm) * Math.cos(hm) * d * ch; y += Math.cos(gm) * Math.sin(hm) * d * ch; z += Math.sin(gm) * d; h += dt;
    X[i + 1] = x; Y[i + 1] = y; Z[i + 1] = z; Hh[i + 1] = h; G[i + 1] = gOf(s1);
  }
  const at = (s) => { const u = Math.max(0, Math.min(n, s / ds)), i = Math.min(n - 1, Math.floor(u)), f = u - i, L = (A) => A[i] + (A[i + 1] - A[i]) * f; return { x: L(X), y: L(Y), z: L(Z), h: L(Hh), g: L(G) }; };
  return { at, n, ds, X, Y, Z, H: Hh, G, gEnd };
}

/** material landmarks, bends and the solved lengths / angles */
export function buildHelix(sp) {
  const sec = sectionOf(sp.wire.section), a = sec.a, b = sec.b, pl = sp.plier;
  const RF = pl.section_d_mm[pl.section_first] / 2 + a, RD = pl.section_d_mm[pl.section_distal] / 2 + a;
  const aF = (sp.first_bend_deg + sp.extra_bend_deg) * D2R, p = 2 * b + sp.helix.turn_gap_mm, lP = sp.helix.align_len_mm, P0 = sp.helix.align_from_coil_end_mm;
  const S = { mark: sp.blank.fixed_arm_mm };
  const mk = (Rc, legF, W, legD, gLeg) => {
    S.F = S.mark; S.T = S.F + RF * aF + legF; S.topEnd = S.T + Rc * W; S.D = S.topEnd + legD; const aD = W - aF - 2 * Math.PI;
    S.loopEnd = S.D + RD * aD; const L = S.loopEnd + sp.blank.distal_arm_mm;
    const O = { L, S: { ...S }, sec, RF, RD, Rc, W, aF, aD, p, lP, P0, gLeg, prof: pitchProfile(Rc, p) };
    O.B = [{ id: 'F', s0: O.S.F, R: RF, final: aF }, { id: 'T', s0: O.S.T, R: Rc, final: -W }, { id: 'P', s0: O.S.topEnd + P0, final: 0 }, { id: 'D', s0: O.S.D, R: RD, final: aD }];
    return O;
  };
  const fin = (O, ds = 0.03) => integrate(O, { F: O.aF, T: -O.W, P: O.B[2].final, D: O.aD }, { ds });
  // 1) first leg so that the hold point (helix start) is 5.5 mm from the first-bend vertex along the leg
  const markAlong = (O) => { const I = fin(O), p1 = I.at(O.S.F + RF * aF), dir = [Math.cos(aF), Math.sin(aF)], tV = -p1.y / dir[1], V = { x: p1.x + tV * dir[0], y: 0 }, q = I.at(O.S.T); return Math.hypot(q.x - V.x, q.y - V.y); };
  const solveLegF = (Rc, W) => { let lo = 1, hi = 9; for (let i = 0; i < 26; i++) { const m = (lo + hi) / 2; if (markAlong(mk(Rc, m, W, 1, 0)) > sp.mark_mm) hi = m; else lo = m; } return (lo + hi) / 2; };
  const height = (O) => { const I = fin(O); let m = -1e9; for (let s = O.S.T; s <= O.S.topEnd; s += 0.02) m = Math.max(m, I.at(s).y); return m + a; };
  // distal leg so that the distal arm lies on y = 0, and the leg pitch so that the distal bend starts at z = 0
  const solveLeg = (Rc, legF, W) => {
    let legD = 4, gLeg = 0.2;
    for (let it = 0; it < 4; it++) {
      let lo = 0.5, hi = 12; for (let i = 0; i < 28; i++) { const m = (lo + hi) / 2, O = mk(Rc, legF, W, m, gLeg); O.B[2].final = gLeg - fin(O).gEnd; if (fin(O).at(O.L).y > 0) lo = m; else hi = m; } legD = (lo + hi) / 2;
      let gl = -1, gh = 1.2; for (let i = 0; i < 28; i++) { const m = (gl + gh) / 2, O = mk(Rc, legF, W, legD, m); O.B[2].final = m - fin(O).gEnd; if (fin(O).at(O.L).z < 0) gl = m; else gh = m; } gLeg = (gl + gh) / 2;
    }
    const O = mk(Rc, legF, W, legD, gLeg); O.B[2].final = gLeg - fin(O).gEnd; return O;
  };
  const neckOf = (O) => {   // narrowest projected surface gap between the mesial leg (F .. T) and the distal leg (topEnd .. D end)
    const I = fin(O), a2 = 2 * a; let g = 1e9, at = null;
    for (let s1 = O.S.F; s1 <= O.S.T; s1 += 0.04) { const P = I.at(s1); for (let s2 = O.S.topEnd + O.P0 + O.lP; s2 <= O.S.loopEnd; s2 += 0.04) { const Q = I.at(s2), d = Math.hypot(P.x - Q.x, P.y - Q.y) - a2; if (d < g) { g = d; at = [s1, s2, (P.x + Q.x) / 2, (P.y + Q.y) / 2, P.z, Q.z]; } } }
    return { g, at };
  };
  const build = (Rc, W) => { const legF = solveLegF(Rc, W); return solveLeg(Rc, legF, W); };
  // 2) coil radius for the 7.0 mm loop, 3) wrap for the target neck gap (iterate: they interact weakly)
  // height depends on Rc and the leg only (not on W beyond the top): solve Rc once with a nominal W, then W for the neck
  let Rc = 1.3, W = 565 * D2R;
  for (let it = 0; it < 2; it++) {
    let lo = 0.9, hi = 2.0; for (let i = 0; i < 18; i++) { const m = (lo + hi) / 2; if (height(build(m, W)) > sp.loop_height_mm) hi = m; else lo = m; } Rc = (lo + hi) / 2;
    let wl = 520 * D2R, wh = 610 * D2R; for (let i = 0; i < 16; i++) { const m = (wl + wh) / 2; if (neckOf(build(Rc, m)).g > sp.helix.neck_gap_mm) wl = m; else wh = m; } W = (wl + wh) / 2;
  }
  const O = build(Rc, W);
  const I = fin(O), p1 = I.at(O.S.F + RF * aF), dir = [Math.cos(aF), Math.sin(aF)], tV = -p1.y / dir[1];
  O.V = { x: p1.x + tV * dir[0], y: 0 }; O.dir = dir;
  const q = I.at(O.S.T); O.C = { x: q.x + Rc * Math.sin(q.h), y: q.y - Rc * Math.cos(q.h) };   // coil centre (right turn)
  O.markAlong = markAlong(O); O.neck = neckOf(O);
  return O;
}

/** frames for the wire mesh: u = in-plane normal (0.020 in, the bending plane), v = t x u (0.025 in, along the beak axis) */
export const frames = (at, T = null) => (s) => {
  const q = at(s), ch = Math.cos(q.h), sh = Math.sin(q.h), cg = Math.cos(q.g), sg = Math.sin(q.g);
  let p = [q.x, q.y, q.z], t = [cg * ch, cg * sh, sg], u = [-sh, ch, 0], v = [-sg * ch, -sg * sh, cg];
  if (T) { p = T(p); t = T(t, true); u = T(u, true); v = T(v, true); }
  return { p, t, u, v };
};

/** self check of the rectangular wire: the wire is sampled as thin prisms (length = step); for material points more than
 *  gapS apart along the wire and closer than 1.2 mm, the 8 perimeter points of section j are tested against the prism of
 *  section i (|t| <= step / 2, |u| < a, |v| < b). clearance = smallest margin of a perimeter point outside the section
 *  outline (< 0 = a point of one wire inside the other). */
export function selfClearance(I, O, { from = 0, to = O.L, step = 0.03, gapS = 3.0 } = {}) {
  const a = O.sec.a, b = O.sec.b, f = frames(I.at), P = [];
  for (let s = from; s <= to; s += step) P.push([s, f(s)]);
  const per = [[1, 1], [1, 0], [1, -1], [0, -1], [-1, -1], [-1, 0], [-1, 1], [0, 1]];
  let worst = { c: 1e9 };
  for (let i = 0; i < P.length; i++) {
    const [si, A] = P[i];
    for (let j = 0; j < P.length; j++) {
      const [sj, B] = P[j]; if (Math.abs(sj - si) < gapS) continue;
      const dc = Math.hypot(B.p[0] - A.p[0], B.p[1] - A.p[1], B.p[2] - A.p[2]); if (dc > 1.2) continue;
      for (const [cu, cv] of per) {
        const q = [0, 1, 2].map((k) => B.p[k] + cu * a * B.u[k] + cv * b * B.v[k]), d = [q[0] - A.p[0], q[1] - A.p[1], q[2] - A.p[2]], dot = (v) => d[0] * v[0] + d[1] * v[1] + d[2] * v[2];
        if (Math.abs(dot(A.t)) > step / 2) continue;
        const c = Math.max(Math.abs(dot(A.u)) - a, Math.abs(dot(A.v)) - b);
        if (c < worst.c) worst = { c, s: [si, sj] };
      }
    }
  }
  return { clearance_mm: +worst.c.toFixed(3), at_s: worst.s ? worst.s.map((v) => +v.toFixed(2)) : null };
}

/** dimensions of the finished loop (pure geometry) */
export function finalDims(O) {
  const th = { F: O.aF, T: -O.W, P: O.B[2].final, D: O.aD }, I = integrate(O, th), a = O.sec.a, S = O.S;
  let ymax = -1e9, cx0 = 1e9, cx1 = -1e9, zmin = 1e9, zmax = -1e9;
  for (let s = S.F; s <= S.loopEnd; s += 0.005) { const q = I.at(s); ymax = Math.max(ymax, q.y); zmin = Math.min(zmin, q.z); zmax = Math.max(zmax, q.z); }
  for (let s = S.T; s <= S.topEnd; s += 0.005) { const q = I.at(s); cx0 = Math.min(cx0, q.x); cx1 = Math.max(cx1, q.x); }
  const nk = O.neck.at, C = O.C, ax = Math.atan2(C.y - nk[3], C.x - nk[2]);
  const hD = I.at(S.topEnd + O.P0 + O.lP + 0.2).h, wrap = (v) => ((v + 540) % 360) - 180, legA = wrap((O.aF - ax) / D2R), legB = wrap((ax - (hD + Math.PI)) / D2R);
  const wrapDeg = O.W / D2R, e0 = I.at(0), e1 = I.at(O.L), sc = selfClearance(I, O);
  // turns: full passes of the wire round the coil centre (projected angle swept by the coil, 360 deg = 1 turn)
  return {
    wire: `SS ${O.sec.inch[0]} x ${O.sec.inch[1]} in (alloy chosen for the demo; the handout does not name it)`, section_mm: [2 * a, 2 * O.sec.b].map((v) => +v.toFixed(3)),
    radii_centreline_mm: { first: +O.RF.toFixed(3), coil: +O.Rc.toFixed(3), distal: +O.RD.toFixed(3) },
    loop_height_mm: +(ymax + a).toFixed(2), coil_outer_d_mm: +(cx1 - cx0 + 2 * a).toFixed(2), coil_inner_d_mm: +(cx1 - cx0 - 2 * a).toFixed(2),
    helix_wrap_deg: +wrapDeg.toFixed(1), helix_turns: +(wrapDeg / 360).toFixed(2), turn_pitch_mm: +O.p.toFixed(3), coil_depth_mm: +(zmax - zmin + 2 * O.sec.b).toFixed(2),
    neck_gap_projected_mm: +O.neck.g.toFixed(3), neck_at: nk.map((v) => +v.toFixed(2)),
    axis_tilt_deg: +(90 - ax / D2R).toFixed(1), leg_angles_to_axis_deg: [+legA.toFixed(1), +legB.toFixed(1)],
    first_leg_mm: +(S.T - S.F - O.RF * O.aF).toFixed(3), distal_leg_mm: +(S.D - S.topEnd).toFixed(3), mark_along_leg_mm: +O.markAlong.toFixed(3),
    distal_leg_pitch_deg: +(O.gLeg / D2R).toFixed(2), distal_bend_deg: +(O.aD / D2R).toFixed(1), coil_centre: [+C.x.toFixed(3), +C.y.toFixed(3)], vertex: [+O.V.x.toFixed(3), 0],
    self_clearance: sc, loop_wire_length_mm: +(S.loopEnd - S.F).toFixed(2), blank_length_mm: +O.L.toFixed(2),
    arms: { fixed_end: [+e0.x.toFixed(3), +e0.y.toFixed(3), +e0.z.toFixed(3)], distal_end: [+e1.x.toFixed(3), +e1.y.toFixed(4), +e1.z.toFixed(4)], distal_heading_deg: +((e1.h / D2R) % 360).toFixed(3), distal_pitch_deg: +(e1.g / D2R).toFixed(3) },
  };
}
