// CK WIRE LAB · EP04 — CLOSING LOOP (teardrop): parametric model of ONE wire bent step by step (pure module: browser + Node).
//
// Reference: the author's handout "Wire bending — Closing loop exercise" (items 1-11): SS 0.0215 x 0.028 in, Tweed loop
// forming plier, loop length max 7.0 / min 6.5 mm, outer diameter 3.0 mm.
//   item 3: first bend up 90 deg · item 4: up 15 deg more (105) · item 5: marking point 5.5 mm -> 7.0 mm loop
//   item 6: plier still, loop bent down at once (index finger) · item 7: close the loop across the neck (repeated)
//   item 8: symmetry · item 9: plier at the base · item 10: bend up the distal leg · item 11: flatness.
// World (bench): x to the right, y up, wire plane z = 0. s = 0 at the left end of the FIXED arm (heading 0, to the right);
// the mark is at x = 0. Bends wrap DOWNSTREAM from their start s0 (the plier holds the upstream part, the free part moves).
//   F (first, at the mark, left turn, smallest step)  ·  T (top, right turn round the 1.9 mm step)  ·  D (distal, left turn)
// Geometry rules (computed, see finalDims / docs/LOOP_GEOMETRY.md):
//   * outer diameter of the round top = beak step d + 4a (1.9 + 4 x 0.273 = 2.99 mm) — NOT the beak diameter;
//   * height 7.0 mm (arm axis -> outer top) = beak centre 5.5 mm from the first-bend vertex + outer radius 1.5 mm
//     (handout pairs 4.5 -> 6.0 and 5.5 -> 7.0 both read "mark + 1.5 mm"); first straight leg solved from that;
//   * top wrap = 198 deg: the narrowest neck that does not let the legs touch (210 deg = mirror-symmetric 15/15 legs
//     would cross by ~0.5 mm); the loop is then symmetric about its own axis, tilted toward the fixed arm;
//   * distal bend D = wrap - 105 deg brings the distal arm back to heading 0; the distal leg length is solved so that the
//     distal arm lies on the fixed arm's line (y = 0).
// Units mm / rad. Evidence: fabrication geometry = ILLUSTRATIVE kinematics (plastic bends at the tool, no springback).
export const INCH = 25.4;
export const D2R = Math.PI / 180;
export const sectionOf = (spec) => { const [p, q] = String(spec).replace(/[^0-9.x]/g, '').split('x').map(Number); return { a: Math.min(p, q) * INCH / 2, b: Math.max(p, q) * INCH / 2, inch: [Math.min(p, q), Math.max(p, q)] }; };

/** in-plane integration; th = {id: current angle (rad, + = left turn)}. Start (x0, 0), heading 0. */
export function integrate(O, th, { ds = 0.01 } = {}) {
  const arcs = O.B.map((b) => ({ a: b.s0, b: b.s0 + b.R * Math.abs(th[b.id] ?? 0), k: Math.sign(th[b.id] ?? 0) / b.R })).filter((q) => q.b - q.a > 1e-9);
  const n = Math.ceil(O.L / ds), X = new Float64Array(n + 1), Y = new Float64Array(n + 1), Hh = new Float64Array(n + 1);
  let x = -O.S.mark, y = 0, h = 0; X[0] = x; Y[0] = y; Hh[0] = h;
  for (let i = 0; i < n; i++) {
    const s0 = i * ds, s1 = Math.min(O.L, s0 + ds), d = s1 - s0; let dth = 0;
    for (const q of arcs) { const o = Math.min(s1, q.b) - Math.max(s0, q.a); if (o > 0) dth += o * q.k; }
    const hm = h + dth / 2, ch = Math.abs(dth) > 1e-9 ? 2 * Math.sin(dth / 2) / dth : 1;
    x += Math.cos(hm) * d * ch; y += Math.sin(hm) * d * ch; h += dth; X[i + 1] = x; Y[i + 1] = y; Hh[i + 1] = h;
  }
  const at = (s) => { const u = Math.max(0, Math.min(n, s / ds)), i = Math.min(n - 1, Math.floor(u)), f = u - i; return { x: X[i] + (X[i + 1] - X[i]) * f, y: Y[i] + (Y[i + 1] - Y[i]) * f, h: Hh[i] + (Hh[i + 1] - Hh[i]) * f }; };
  return { at, n, ds, X, Y, H: Hh };
}

/** material landmarks, bends and the solved leg lengths */
export function buildClosing(sp) {
  const sec = sectionOf(sp.wire.section), a = sec.a, d = sp.plier.step_d_mm;
  const RF = d[sp.plier.step_first] / 2 + a, RT = d[sp.plier.step_loop] / 2 + a, RD = d[sp.plier.step_distal] / 2 + a;
  const aF = sp.first_bend_deg * D2R + sp.extra_bend_deg * D2R, W = sp.top_wrap_deg * D2R, aD = W - aF;
  const S = { mark: sp.blank.fixed_arm_mm };
  const mk = (L1, Ld) => {
    S.F = S.mark; S.legF = L1; S.T = S.F + RF * aF + L1; S.topEnd = S.T + RT * W; S.legD = Ld; S.D = S.topEnd + Ld; S.loopEnd = S.D + RD * aD;
    const L = S.loopEnd + sp.blank.distal_arm_mm;
    return { L, S: { ...S }, B: [{ id: 'F', s0: S.F, R: RF, final: aF }, { id: 'T', s0: S.T, R: RT, final: -W }, { id: 'D', s0: S.D, R: RD, final: aD }], sec, RF, RT, RD, W, aF, aD };
  };
  const fin = (O) => integrate(O, { F: aF, T: -W, D: aD });
  // 1) first leg: beak centre (top wrap centre) at height H - (RT + a) above the arm axis  -> outer top = H
  const Hgt = sp.loop_height_mm; let lo = 0.5, hi = 9;
  for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2, O = mk(m, 1), q = fin(O).at(O.S.T), cy = q.y - RT * Math.cos(q.h); if (cy + RT + a > Hgt) hi = m; else lo = m; }
  const L1 = (lo + hi) / 2;
  // 2) distal leg: distal arm on y = 0
  lo = 0; hi = 9; for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2, O = mk(L1, m); if (fin(O).at(O.L).y > 0) lo = m; else hi = m; }
  const O = mk(L1, (lo + hi) / 2);
  // landmarks for overlays: first-bend vertex V (arm line x leg line), beak centre C, mark distance
  const I = fin(O), p1 = I.at(O.S.F + RF * aF), dir = [Math.cos(aF), Math.sin(aF)], tV = -p1.y / dir[1];
  O.V = { x: p1.x + tV * dir[0], y: 0 }; O.dir = dir;
  const pt = I.at(O.S.T); O.C = { x: pt.x + RT * Math.sin(pt.h), y: pt.y - RT * Math.cos(pt.h) };
  O.markAlong = Math.hypot(pt.x - O.V.x, pt.y - O.V.y); O.beakFromV = Math.hypot(O.C.x - O.V.x, O.C.y - O.V.y);
  O.T_from_mark_mm = sp.mark_mm;
  return O;
}

/** frames for the wire mesh: u = in-plane normal (0.0215), v = +z (0.028) */
export const frames = (at, T = null) => (s) => {
  const q = at(s); let p = [q.x, q.y, 0], t = [Math.cos(q.h), Math.sin(q.h), 0], u = [-Math.sin(q.h), Math.cos(q.h), 0], v = [0, 0, 1];
  if (T) { p = T(p); t = T(t, true); u = T(u, true); v = T(v, true); }
  return { p, t, u, v };
};

/** dimensions of the finished loop (pure geometry) */
export function finalDims(O) {
  const I = integrate(O, Object.fromEntries(O.B.map((b) => [b.id, b.final]))), a = O.sec.a, S = O.S;
  let ymax = -1e9, topXmin = 1e9, topXmax = -1e9;
  for (let s = S.F; s <= S.loopEnd; s += 0.005) { const q = I.at(s); ymax = Math.max(ymax, q.y); }
  for (let s = S.T; s <= S.topEnd; s += 0.005) { const q = I.at(s); topXmin = Math.min(topXmin, q.x); topXmax = Math.max(topXmax, q.x); }
  // neck: narrowest surface gap between the ascending side (mark .. top start) and the descending side (top end .. loop end)
  let neck = 1e9, at = null;
  for (let s1 = S.F; s1 <= S.T; s1 += 0.01) { const p = I.at(s1); for (let s2 = S.topEnd; s2 <= S.loopEnd; s2 += 0.01) { const q = I.at(s2); const g = Math.hypot(p.x - q.x, p.y - q.y) - 2 * a; if (g < neck) { neck = g; at = [s1, s2, (p.x + q.x) / 2, (p.y + q.y) / 2]; } } }
  // symmetry: loop axis through the top centre and the neck point; legs' angles to it
  const C = O.C, ax = Math.atan2(C.y - at[3], C.x - at[2]);
  const hF = O.aF, hD = I.at(S.topEnd + 0.01).h, legA = (hF - ax) / D2R, legB = (ax - (hD + Math.PI)) / D2R;
  const e0 = I.at(0), e1 = I.at(O.L);
  return {
    wire: `SS ${O.sec.inch[0]} x ${O.sec.inch[1]} in`, section_mm: [2 * a, 2 * O.sec.b].map((v) => +v.toFixed(3)),
    radii_centreline_mm: { first: +O.RF.toFixed(3), top: +O.RT.toFixed(3), distal: +O.RD.toFixed(3) },
    loop_height_mm: +(ymax + a).toFixed(2), top_outer_d_mm: +(topXmax - topXmin + 2 * a).toFixed(2), top_inner_d_mm: +(topXmax - topXmin - 2 * a).toFixed(2),
    neck_gap_mm: +neck.toFixed(3), neck_at: at.map((v) => +v.toFixed(2)),
    axis_tilt_deg: +(90 - ax / D2R).toFixed(1), leg_angles_to_axis_deg: [+legA.toFixed(1), +legB.toFixed(1)],
    first_leg_mm: +O.S.legF.toFixed(3), distal_leg_mm: +O.S.legD.toFixed(3), mark_along_leg_mm: +O.markAlong.toFixed(3), beak_centre_from_vertex_mm: +O.beakFromV.toFixed(3),
    beak_centre: [+O.C.x.toFixed(3), +O.C.y.toFixed(3)], vertex: [+O.V.x.toFixed(3), 0],
    loop_wire_length_mm: +(S.loopEnd - S.F).toFixed(2), blank_length_mm: +O.L.toFixed(2),
    arms: { fixed_end: [+e0.x.toFixed(3), +e0.y.toFixed(3)], distal_end: [+e1.x.toFixed(3), +e1.y.toFixed(4)], distal_heading_deg: +((e1.h / D2R) % 360).toFixed(3) },
    bends: O.B.map((b) => ({ id: b.id, s0: +b.s0.toFixed(3), final_deg: +(b.final / D2R).toFixed(1), R_mm: +b.R.toFixed(3) })),
  };
}
