// CK WIRE LAB · EP03 — OMEGA LOOP: parametric model of ONE wire bent step by step (pure module: browser + Node).
//
// Reference: the author's handout "Wire bending — Omega loop exercise" (items 1-11), SS 0.0215 x 0.025 in, Tweed loop
// forming plier. The handout draws every state in the plier frame: the mesial part (right) stays horizontal, the distal
// leg (left) is bent. Angle increments read from the drawings:
//   NECK  (at the mark, round beak above the wire):   step 3: 20 deg up  · step 4: cant +10 (leg 30 deg)  · step 9/10: MESIAL 60
//   CROWN (round beak INSIDE the loop):              step 5: 90 at g1    · step 7: 45 at g2 (legs 135)  · step 8: 45 at g2 (90)
//   DISTAL (base of the distal leg):                 step 10: DISTAL 90 -> the distal arm is horizontal again
//   V2 (author): step 08 round crown +2a at g3c, step 09 necks MESIAL 60+a, DISTAL 90+a (a = omega_extra_deg) -> Omega
//   sum: -(20+10+60) + (90+45+45) - 90 = 0  -> both arms horizontal and collinear (the leg lengths are equal).
// Every bend wraps the wire around the round beak (centreline radius R = beak radius at the wire + half thickness).
// World (bench): x to the right, y up, wire plane z = 0; s = 0 at the MESIAL end (right), the wire runs to the left
// (heading pi). Units mm / rad. Evidence: fabrication geometry = ILLUSTRATIVE (kinematic, plastic bends at the grip, no
// springback, no material constant).
export const INCH = 25.4;
export const D2R = Math.PI / 180;
export const sectionOf = (spec) => { const [p, q] = String(spec).replace(/[^0-9.x]/g, '').split('x').map(Number); return { a: Math.min(p, q) * INCH / 2, b: Math.max(p, q) * INCH / 2, inch: [Math.min(p, q), Math.max(p, q)] }; };

/** material landmarks and bends. Bends: N (neck, at the mark), G1, G2 (crown), D (distal). */
export function buildOmega(sp) {
  const sec = sectionOf(sp.wire.section), rb = sp.plier.round_beak_d_at_wire_mm / 2, R = rb + sec.a, q = Math.PI / 2, l = sp.leg_mm;
  // V2/V3 (author corrections): MESIAL neck +al (narrowing), crown +al at step 08 (round top) so the DISTAL leg ends
  // VERTICAL; distal bend = a plain 90 deg (no extra), distal leg length solved so both arms are on one level.
  const al = (sp.omega_extra_deg ?? 0) * D2R;
  const S = {}; S.end = 0; S.mark = sp.blank.mesial_arm_mm;
  S.g1 = S.mark + R * q + l;        // start of the crown (unchanged: steps 02-07 stay as they were)
  S.g2 = S.g1 + R * q;              // "top of the loop": end of the 90 deg wrap made at g1
  S.g3c = S.g2 + R * q;             // step 08: plier "more backward" on the crown, continues the wrap (round top)
  S.crownEnd = S.g3c + R * al;
  const L = S.mark + R * q + l + R * q + R * q + l + R * q + sp.blank.distal_arm_mm;   // blank length unchanged
  const B = [{ id: 'N', s0: S.mark, R, final: -(q + al) }, { id: 'G1', s0: S.g1, R, final: +q }, { id: 'G2', s0: S.g2, R, final: +q },
    { id: 'G3', s0: S.g3c, R, final: +al }, { id: 'D', s0: 0, R, final: -q }];
  // distal leg: vertical from the crown end down to y = R, then the 90 deg bend lands the arm on y = 0
  const O0 = { L, S: { ...S }, B: B.slice(0, 4), R }, yc = integrate(O0, { N: -(q + al), G1: q, G2: q, G3: al }).at(S.crownEnd).y;
  S.legD = yc - R; S.g3 = S.crownEnd + S.legD; B[4].s0 = S.g3; S.loopEnd = S.g3 + R * q;
  return { L, S, B, R, rb, sec, al };
}

/** in-plane integration; th = {id: current angle}. Arcs wrap downstream from s0 (the plier holds the upstream part). */
export function integrate(O, th, { ds = 0.01, x0 = null } = {}) {
  const arcs = O.B.map((b) => ({ a: b.s0, b: b.s0 + b.R * Math.abs(th[b.id] ?? 0), k: Math.sign(th[b.id] ?? 0) / b.R })).filter((a) => a.b - a.a > 1e-9);
  const n = Math.ceil(O.L / ds), X = new Float64Array(n + 1), Y = new Float64Array(n + 1), Hh = new Float64Array(n + 1);
  let x = x0 ?? O.S.mark, y = 0, h = Math.PI; X[0] = x; Y[0] = y; Hh[0] = h;
  for (let i = 0; i < n; i++) {
    const s0 = i * ds, s1 = Math.min(O.L, s0 + ds), d = s1 - s0; let dth = 0;
    for (const a of arcs) { const o = Math.min(s1, a.b) - Math.max(s0, a.a); if (o > 0) dth += o * a.k; }
    const hm = h + dth / 2, ch = Math.abs(dth) > 1e-9 ? 2 * Math.sin(dth / 2) / dth : 1;
    x += Math.cos(hm) * d * ch; y += Math.sin(hm) * d * ch; h += dth; X[i + 1] = x; Y[i + 1] = y; Hh[i + 1] = h;
  }
  const at = (s) => { const u = Math.max(0, Math.min(n, s / ds)), i = Math.min(n - 1, Math.floor(u)), f = u - i; return { x: X[i] + (X[i + 1] - X[i]) * f, y: Y[i] + (Y[i + 1] - Y[i]) * f, h: Hh[i] + (Hh[i + 1] - Hh[i]) * f }; };
  return { at, n, ds, X, Y, H: Hh };
}
/** frames for the wire mesh: u = in-plane normal (small dimension, 0.0215), v = +z (0.025 along the beak axis) */
export const frames = (at, T = null) => (s) => {
  const q = at(s); let p = [q.x, q.y, 0], t = [Math.cos(q.h), Math.sin(q.h), 0], u = [-Math.sin(q.h), Math.cos(q.h), 0], v = [0, 0, 1];
  if (T) { p = T(p); t = T(t, true); u = T(u, true); v = T(v, true); }
  return { p, t, u, v };
};
/** dimensions of the finished omega (pure geometry) */
export function finalDims(O) {
  const I = integrate(O, Object.fromEntries(O.B.map((b) => [b.id, b.final]))), a = O.sec.a;
  let xmin = 1e9, xmax = -1e9, ymax = -1e9;
  for (let s = O.S.mark; s <= O.S.loopEnd; s += 0.01) { const q = I.at(s); xmin = Math.min(xmin, q.x); xmax = Math.max(xmax, q.x); ymax = Math.max(ymax, q.y); }
  const e0 = I.at(0), e1 = I.at(O.L), m = I.at(O.S.mark), d1 = I.at(O.S.loopEnd);
  return {
    wire: `SS ${O.sec.inch[0]} x ${O.sec.inch[1]} in`, section_mm: [2 * O.sec.a, 2 * O.sec.b].map((v) => +v.toFixed(3)),
    loop_inner_d_mm: +(2 * O.rb).toFixed(2), centreline_R_mm: +O.R.toFixed(3),
    loop_outer_width_mm: +(xmax - xmin + 2 * a).toFixed(2), loop_outer_height_mm: +(ymax + a).toFixed(2),
    loop_wire_length_mm: +(O.S.loopEnd - O.S.mark).toFixed(2), blank_length_mm: +O.L.toFixed(2),
    arms: { mesial_end: [+e0.x.toFixed(3), +e0.y.toFixed(3)], distal_end: [+e1.x.toFixed(3), +e1.y.toFixed(3)], distal_heading_deg: +((e1.h * 180 / Math.PI) % 360).toFixed(3), distal_arm_y_mm: +e1.y.toFixed(4), neck_mesial_x: +m.x.toFixed(3), neck_distal_x: +d1.x.toFixed(3) },
    neck_inner_gap_mm: (() => { let m = 1e9; for (let s1 = O.S.mark; s1 <= O.S.g1; s1 += 0.01) { const a1 = I.at(s1); for (let s2 = O.S.crownEnd; s2 <= O.S.loopEnd; s2 += 0.01) { const b1 = I.at(s2); m = Math.min(m, Math.hypot(a1.x - b1.x, a1.y - b1.y)); } } return +(m - 2 * a).toFixed(2); })(),
    bends: O.B.map((b) => ({ id: b.id, s0: +b.s0.toFixed(3), final_deg: Math.round(b.final * 180 / Math.PI), R_mm: +b.R.toFixed(3) })),
  };
}
