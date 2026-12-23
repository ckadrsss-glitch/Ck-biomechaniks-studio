// CK WIRE LAB · EP06 — archwire model: SS 0.019 x 0.025 in on the level ideal arch (arch.js).
//
// Centreline  X(s) = C(s) + u(s) N(s) + v(s) B,    s = arc length of the ideal arch (patient right -> left)
//   u  first-order offset  (labial +),   v  second-order offset (gingival +)
//   u'(s) = tan(sum of first-order kink angles reached at s),  v' likewise (each kink = one Tweed bend)
//   twist theta(s) = sum of torsion zones (third order, two pliers), rotation about the local tangent
// Section frame: t = dX/ds; e_b = B projected normal to t; e_n = t x e_b (labial); then rotated by theta about t.
// The rectangular section (d = 0.025 in along e_n, w = 0.019 in along e_b) is swept rigidly: the section never changes
// shape (rule: torsion changes the ORIENTATION of the section, not its form).
//
// A kink is the bend around an edge of the Tweed beak: it begins EDGE_R inside the beak (rounded working edge) and has
// the bend radius R = EDGE_R + half the wire thickness in the bending plane (the wire wraps the jaw corner).
// V2 (author): ONE GRIP — TWO OPPOSITE BENDS — ONE OFFSET. The beaks hold the segment [sa, sa + W_JAW]; the free wire on
// both sides is bent around the two beak edges (kink at sa wraps the left edge, dir -1; kink at sb the right edge).
// The held segment does not move during the grip (ILLUSTRATIVE kinematics, not an elastic-plastic simulation).
import * as THREE from 'three';
import { WIRE, SLOT, SEAT } from './arch.js';

// V3: jaw width measured on the owner's STL (assets/instruments/ck-tweed-pliers/rig.json): 1.355 mm at the grip line,
// 1.15 mm at the very tip (brief 1.27 mm); the side faces taper toward the tip, so the bend stations use the WIDEST
// jaw width over the band the wire section touches (first order 1.394 mm, second order 1.404 mm). EDGE_R: bend radius at the chamfered working edge (STL chamfer
// 0.156 mm; a 45-degree chamfer c clears an inner bend radius r when c >= 0.586 r, i.e. r <= 0.27 mm).
export const EDGE_R = 0.18, W_JAW_U = 1.3944, W_JAW_V = 1.4042, W_JAW = W_JAW_U;
export const R_U = EDGE_R + WIRE.d / 2, R_V = EDGE_R + WIRE.w / 2;
const D2R = Math.PI / 180, clamp01 = (x) => Math.min(1, Math.max(0, x));

/** geometric torsional play of a sharp-edged w x d wire in a slot of height H: w cos a + d sin a = H */
export function playAngle(w = WIRE.w, d = WIRE.d, H = SLOT.h) { let lo = 0, hi = 0.5; for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; if (w * Math.cos(m) + d * Math.sin(m) < H) lo = m; else hi = m; } return (lo + hi) / 2; }
export const PLAY_TH = playAngle(), PLAY_V = (SLOT.h - WIRE.w) / 2;
/** lift of the section centre off the slot floor when the section is rotated by a (rectangle seated on the floor) */
export const liftOf = (a) => (WIRE.d / 2) * Math.cos(a) + (WIRE.w / 2) * Math.abs(Math.sin(a)) - WIRE.d / 2;

export function kinkAngle(k, s, R) {               // contribution of one kink to the slope angle at s
  const a = k.ang * (k.p ?? 1); if (Math.abs(a) < 1e-9) return 0;
  const len = Math.max(1e-6, R * Math.abs(a)), s0 = k.dir < 0 ? k.s + EDGE_R - len : k.s - EDGE_R;   // dir -1: wraps the LEFT beak edge
  return a * clamp01((s - s0) / len);
}
export function twistAt(zones, s) { let th = 0; for (const z of zones) th += z.ang * (z.p ?? 1) * clamp01((s - z.s0) / (z.s1 - z.s0)); return th; }

/** offsets on a grid: {s[], u[], v[], th[]} for a profile {u:[kinks], v:[kinks], tw:[zones]} */
export function offsets(prof, sA, sB, ds = 0.05) {
  const n = Math.max(2, Math.round((sB - sA) / ds) + 1), S = new Float64Array(n), U = new Float64Array(n), Vv = new Float64Array(n), TH = new Float64Array(n);
  let au0 = 0, av0 = 0;
  for (let i = 0; i < n; i++) {
    const s = sA + (sB - sA) * i / (n - 1); S[i] = s;
    let au = 0, av = 0; for (const k of prof.u) au += kinkAngle(k, s, R_U); for (const k of prof.v) av += kinkAngle(k, s, R_V);
    if (i > 0) { const h = S[i] - S[i - 1]; U[i] = U[i - 1] + h * (Math.tan(au) + Math.tan(au0)) / 2; Vv[i] = Vv[i - 1] + h * (Math.tan(av) + Math.tan(av0)) / 2; }
    au0 = au; av0 = av; TH[i] = twistAt(prof.tw, s);
  }
  return { s: S, u: U, v: Vv, th: TH, n };
}
export const at = (O, s) => { const f = (s - O.s[0]) / (O.s[O.n - 1] - O.s[0]) * (O.n - 1), i = Math.min(O.n - 2, Math.max(0, Math.floor(f))), q = f - i; return { u: O.u[i] + (O.u[i + 1] - O.u[i]) * q, v: O.v[i] + (O.v[i + 1] - O.v[i]) * q, th: O.th[i] + (O.th[i + 1] - O.th[i]) * q }; };

/** world samples {s, p, t, en, eb} of an offsets object on the arch; rigid: optional Matrix4 applied to all */
export function samples(arch, O, rigid = null) {
  const out = [], tmp = new THREE.Vector3();
  const P = []; for (let i = 0; i < O.n; i++) { const f = arch.at(O.s[i]); P.push({ f, p: f.p.clone().addScaledVector(f.n, O.u[i]).addScaledVector(f.b, O.v[i]) }); }
  for (let i = 0; i < O.n; i++) {
    const a = P[Math.max(0, i - 1)].p, b = P[Math.min(O.n - 1, i + 1)].p, t = tmp.subVectors(b, a).normalize().clone();
    let eb = P[i].f.b.clone().addScaledVector(t, -P[i].f.b.dot(t)).normalize(), en = new THREE.Vector3().crossVectors(t, eb);
    const c = Math.cos(O.th[i]), s = Math.sin(O.th[i]), en2 = en.clone().multiplyScalar(c).addScaledVector(eb, -s), eb2 = eb.clone().multiplyScalar(c).addScaledVector(en, s);
    const q = { s: O.s[i], p: P[i].p.clone(), t, en: en2, eb: eb2 };
    if (rigid) { q.p.applyMatrix4(rigid); q.t.transformDirection(rigid); q.en.transformDirection(rigid); q.eb.transformDirection(rigid); }
    out.push(q);
  }
  return out;
}
/** frame of the wire at s as a Matrix4: X = t, Y = e_b, Z = e_n */
export function frameAt(S, s) {
  let i = 0; while (i < S.length - 2 && S[i + 1].s < s) i++;
  const A = S[i], B = S[i + 1], q = clamp01((s - A.s) / Math.max(1e-9, B.s - A.s));
  const p = A.p.clone().lerp(B.p, q), t = A.t.clone().lerp(B.t, q).normalize(), eb0 = A.eb.clone().lerp(B.eb, q);
  const en = new THREE.Vector3().crossVectors(t, eb0).normalize(), eb = new THREE.Vector3().crossVectors(en, t).normalize();
  return { p, t, en, eb, M: new THREE.Matrix4().makeBasis(t, eb, en).setPosition(p) };
}

// ---------------------------------------------------------------------------------------------------------------------
//  DESIGN: kink stations from the bracket borders, kink angles solved so the wire at the tooth reaches the target
// ---------------------------------------------------------------------------------------------------------------------
function bisect(f, lo, hi, n = 60) { let flo = f(lo); for (let i = 0; i < n; i++) { const m = (lo + hi) / 2, fm = f(m); if ((fm > 0) === (flo > 0)) { lo = m; flo = fm; } else hi = m; } return (lo + hi) / 2; }
/** four kinks around one bracket (centre sk, width wb): the wire inside the bracket follows target(s) = c + m (s - sk);
 *  kinks a, b (left, toward lower s) and c, d (right) return the wire to the arch line. comp = 'u' | 'v'. */
export function designFour(sk, wb, c, m, comp, { inner = 0.42, sMin, sMax } = {}) {
  const R = comp === 'u' ? R_U : R_V;
  // two grips: grip 1 holds [sa, sb] mesial of the bracket, grip 2 holds [sc, sd] distal; each grip = two bends
  const WJ = comp === 'u' ? W_JAW_U : W_JAW_V, sb = sk - wb / 2 - inner, sa = sb - WJ, sc = sk + wb / 2 + inner, sd = sc + WJ, am = Math.atan(m);
  const mk = (beta, beta2) => [{ s: sa, ang: beta, dir: -1, g: 0 }, { s: sb, ang: am - beta, dir: 1, g: 0 }, { s: sc, ang: -beta2 - am, dir: -1, g: 1 }, { s: sd, ang: beta2, dir: 1, g: 1 }].map((k) => ({ ...k, p: 1 }));
  const val = (kinks, s) => { const prof = comp === 'u' ? { u: kinks, v: [], tw: [] } : { u: [], v: kinks, tw: [] }, O = offsets(prof, sMin, s, 0.01); return comp === 'u' ? O.u[O.n - 1] : O.v[O.n - 1]; };
  const sL = sk - wb / 2, tL = c + m * (sL - sk);
  const beta = bisect((b) => val(mk(b, 0).slice(0, 2), sL) - tL, -1.2, 1.2);
  const beta2 = bisect((b2) => val(mk(beta, b2), sMax) - 0, -1.2, 1.2);
  const kinks = mk(beta, beta2);
  return { kinks, comp, grips: [{ sa, sb }, { sa: sc, sb: sd }], stations: kinks.map((k) => k.s), angles: kinks.map((k) => k.ang / D2R), check: { atBracketLeft: val(kinks, sL), target: tL, end: val(kinks, sMax) } };
}
/** torsion: two zones of length g between the pliers, mesial and distal of the bracket; the bracket segment is twisted
 *  by th0 relative to the rest of the arch */
export function designTwist(sk, wb, th0, { inner = 0.9, g = 0.6 } = {}) {
  const z1 = sk - wb / 2 - inner - g, z2 = sk + wb / 2 + inner;
  return { zones: [{ s0: z1, s1: z1 + g, ang: th0, p: 1 }, { s0: z2, s1: z2 + g, ang: -th0, p: 1 }], g };
}

// ---------------------------------------------------------------------------------------------------------------------
//  ENGAGED SHAPE: inside each bracket the wire takes the slot (within the play), between brackets the correction field
//  (slot - passive) is a cubic Hermite blend, so the engaged wire is smooth and continuous; with all teeth at their
//  targets the correction field is zero and the engaged wire IS the passive wire.
// ---------------------------------------------------------------------------------------------------------------------
/** slot description on the arch from a world slot-frame matrix */
export function slotOnArch(arch, M, w) {
  const o = new THREE.Vector3().setFromMatrixPosition(M), x = new THREE.Vector3(), y = new THREE.Vector3(), z = new THREE.Vector3(); M.extractBasis(x, y, z);
  const s = arch.project(o), f = arch.at(s), d = o.clone().sub(f.p);
  return { s, w, u: d.dot(f.n), v: d.dot(f.b), mu: x.dot(f.n) / x.dot(f.t), mv: x.dot(f.b) / x.dot(f.t), th: Math.atan2(y.dot(f.n), y.dot(f.b)) };
}
const herm = (t, p0, m0, p1, m1, L) => { const t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * p0 + (t3 - 2 * t2 + t) * m0 * L + (-2 * t3 + 3 * t2) * p1 + (t3 - t2) * m1 * L; };
export function engaged(Op, slots) {
  const n = Op.n, S = Op.s, ds = S[1] - S[0], E = { s: S, u: Float64Array.from(Op.u), v: Float64Array.from(Op.v), th: Float64Array.from(Op.th), n, contact: [] };
  const sl = [...slots].sort((a, b) => a.s - b.s), reg = [];
  for (const q of sl) {
    const i0 = Math.max(0, Math.round((q.s - q.w / 2 - S[0]) / ds)), i1 = Math.min(n - 1, Math.round((q.s + q.w / 2 - S[0]) / ds));
    const cu = new Float64Array(i1 - i0 + 1), cv = new Float64Array(i1 - i0 + 1), ct = new Float64Array(i1 - i0 + 1);
    let thIn = 0, hitTh = false, hitV = false;
    for (let i = i0; i <= i1; i++) {
      const x = S[i] - q.s, th = Math.min(q.th + PLAY_TH - 0.003, Math.max(q.th - PLAY_TH + 0.003, Op.th[i]));
      hitTh = hitTh || Math.abs(th - Op.th[i]) > 1e-6; thIn = th;
      const vs = q.v + q.mv * x, vv = Math.min(vs + PLAY_V - 0.002, Math.max(vs - PLAY_V + 0.002, Op.v[i])); hitV = hitV || Math.abs(vv - Op.v[i]) > 1e-6;
      cu[i - i0] = q.u + q.mu * x + liftOf(th - q.th) - Op.u[i]; cv[i - i0] = vv - Op.v[i]; ct[i - i0] = th - Op.th[i];
    }
    reg.push({ q, i0, i1, cu, cv, ct, thIn, hitTh, hitV });
    E.contact.push({ s: q.s, torsion: hitTh, vertical: hitV, relTh: thIn - q.th });
  }
  const C = { u: new Float64Array(n), v: new Float64Array(n), th: new Float64Array(n) };
  for (const r of reg) for (let i = r.i0; i <= r.i1; i++) { C.u[i] = r.cu[i - r.i0]; C.v[i] = r.cv[i - r.i0]; C.th[i] = r.ct[i - r.i0]; }
  const slope = (arr, i0, i1, end) => (end ? (arr[arr.length - 1] - arr[Math.max(0, arr.length - 4)]) : (arr[Math.min(arr.length - 1, 3)] - arr[0])) / (ds * Math.min(3, arr.length - 1) || 1);
  for (const key of ['u', 'v', 'th']) {
    const R = reg.map((r) => ({ i0: r.i0, i1: r.i1, a: key === 'u' ? r.cu : key === 'v' ? r.cv : r.ct }));
    for (let j = 0; j + 1 < R.length; j++) {
      const A = R[j], B = R[j + 1], L = S[B.i0] - S[A.i1]; if (L <= 0) continue;
      const p0 = A.a[A.a.length - 1], p1 = B.a[0], m0 = key === 'th' ? 0 : slope(A.a, 0, 0, true), m1 = key === 'th' ? 0 : slope(B.a, 0, 0, false);
      for (let i = A.i1 + 1; i < B.i0; i++) C[key][i] = herm((S[i] - S[A.i1]) / L, p0, m0, p1, m1, L);
    }
    if (R.length) {   // free ends: straight continuation of the correction beyond the outermost brackets
      const F = R[0], Lr = R[R.length - 1], m0 = key === 'th' ? 0 : slope(F.a, 0, 0, false), m1 = key === 'th' ? 0 : slope(Lr.a, 0, 0, true);
      for (let i = 0; i < F.i0; i++) C[key][i] = F.a[0] + m0 * (S[i] - S[F.i0]);
      for (let i = Lr.i1 + 1; i < n; i++) C[key][i] = Lr.a[Lr.a.length - 1] + m1 * (S[i] - S[Lr.i1]);
    }
  }
  for (let i = 0; i < n; i++) { E.u[i] += C.u[i]; E.v[i] += C.v[i]; E.th[i] += C.th[i]; }
  return E;
}
/** linear blend of two offset objects on the same grid */
export function blend(A, B, x) { const n = A.n, O = { s: A.s, n, u: new Float64Array(n), v: new Float64Array(n), th: new Float64Array(n) }; for (let i = 0; i < n; i++) { O.u[i] = A.u[i] + (B.u[i] - A.u[i]) * x; O.v[i] = A.v[i] + (B.v[i] - A.v[i]) * x; O.th[i] = A.th[i] + (B.th[i] - A.th[i]) * x; } return O; }

// ---------------------------------------------------------------------------------------------------------------------
//  MESH: rigid sweep of the rounded rectangle along the samples
// ---------------------------------------------------------------------------------------------------------------------
function profile(a, b, r, seg = 3) {
  const pts = [], C = [[a - r, b - r, 0], [-(a - r), b - r, Math.PI / 2], [-(a - r), -(b - r), Math.PI], [a - r, -(b - r), 1.5 * Math.PI]];
  for (const [cu, cv, a0] of C) for (let i = 0; i <= seg; i++) { const t = a0 + (Math.PI / 2) * i / seg; pts.push([cu + r * Math.cos(t), cv + r * Math.sin(t), Math.cos(t), Math.sin(t)]); }
  return pts;
}
export class Wire3 {
  constructor(material, nMax = 2400, edge = 0.05) {
    this.prof = profile(WIRE.d / 2, WIRE.w / 2, edge); const np = this.prof.length; this.nMax = nMax;
    const g = this.geometry = new THREE.BufferGeometry();
    this.pos = new Float32Array((nMax * np + 2 * np) * 3); this.nor = new Float32Array(this.pos.length);
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('normal', new THREE.BufferAttribute(this.nor, 3).setUsage(THREE.DynamicDrawUsage));
    this.mesh = new THREE.Mesh(g, material); this.mesh.frustumCulled = false; this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.name = 'archwire';
  }
  update(S) {
    const P = S.slice(0, this.nMax), np = this.prof.length, pos = this.pos, nor = this.nor, n = P.length;
    P.forEach((q, i) => { for (let j = 0; j < np; j++) { const [a, b, na, nb] = this.prof[j], k = (i * np + j) * 3; pos[k] = q.p.x + a * q.en.x + b * q.eb.x; pos[k + 1] = q.p.y + a * q.en.y + b * q.eb.y; pos[k + 2] = q.p.z + a * q.en.z + b * q.eb.z; nor[k] = na * q.en.x + nb * q.eb.x; nor[k + 1] = na * q.en.y + nb * q.eb.y; nor[k + 2] = na * q.en.z + nb * q.eb.z; } });
    const capBase = n * np; for (let e = 0; e < 2; e++) { const q = P[e ? n - 1 : 0], sg = e ? 1 : -1; for (let j = 0; j < np; j++) { const [a, b] = this.prof[j], k = (capBase + e * np + j) * 3; pos[k] = q.p.x + a * q.en.x + b * q.eb.x; pos[k + 1] = q.p.y + a * q.en.y + b * q.eb.y; pos[k + 2] = q.p.z + a * q.en.z + b * q.eb.z; nor[k] = sg * q.t.x; nor[k + 1] = sg * q.t.y; nor[k + 2] = sg * q.t.z; } }
    if (this.nLast !== n) {
      const idx = []; for (let i = 0; i < n - 1; i++) for (let j = 0; j < np; j++) { const a = i * np + j, b = i * np + (j + 1) % np, c = a + np, d = b + np; idx.push(a, c, b, b, c, d); }
      for (let e = 0; e < 2; e++) for (let j = 1; j < np - 1; j++) { const o = capBase + e * np; e ? idx.push(o, o + j + 1, o + j) : idx.push(o, o + j, o + j + 1); }
      this.geometry.setIndex(idx); this.nLast = n;
    }
    this.geometry.attributes.position.needsUpdate = true; this.geometry.attributes.normal.needsUpdate = true; this.geometry.computeBoundingSphere(); this.S = P;
  }
  /** interior probes (world): centre + 4 points at k x half-section */
  probes(k = 0.85, every = 1) {
    const out = [], a = WIRE.d / 2 * k, b = WIRE.w / 2 * k;
    for (let i = 0; i < this.S.length; i += every) { const q = this.S[i]; for (const [x, y] of [[0, 0], [a, 0], [-a, 0], [0, b], [0, -b]]) { const p = q.p.clone().addScaledVector(q.en, x).addScaledVector(q.eb, y); p.s = q.s; out.push(p); } }
    return out;
  }
}
