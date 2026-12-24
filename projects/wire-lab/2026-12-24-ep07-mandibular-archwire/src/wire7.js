// CK WIRE LAB · EP07 — ONE continuous SS 0.019 x 0.025 in wire, constant length and section, described by
//   kappa(sigma): planar curvature (first-order shape), sigma = arc length from the wire midpoint (mm, -L/2 ... +L/2)
//   theta(sigma): section rotation about the local long axis (third order), + = lingual crown torque for the lower arch
// A shape is the integral of kappa from an anchor (index, position, heading) in the PLANE frame (px, pz; normal +py),
// placed in the world by a rigid Matrix4 (proper rotation). Plane convention = card convention (tools/design7.py):
// at the midline the wire runs toward +px (patient left), kappa < 0 curves the legs back (-pz), labial = +n (left
// normal of the tangent), occlusal = +py. Every instrument operation changes kappa or theta only in its own window.
import * as THREE from 'three';
import { WIRE } from './arch7.js';
export { WIRE };
const clamp01 = (x) => Math.min(1, Math.max(0, x));
export const winFn = (a, b, e = 0.15) => (d) => clamp01((d - a) / e + 0.5) * clamp01((b - d) / e + 0.5);

export class WireState {
  constructor(L, ds = 0.05) {
    this.ds = ds; this.n = 2 * Math.round(L / (2 * ds)) + 1; this.L = (this.n - 1) * ds; this.i0 = (this.n - 1) / 2;
    this.sig = Float64Array.from({ length: this.n }, (_, i) => (i - this.i0) * ds);
    this.kap = new Float64Array(this.n); this.th = new Float64Array(this.n);
  }
  clone() { const c = new WireState(this.L, this.ds); c.kap.set(this.kap); c.th.set(this.th); return c; }
  copy(o) { this.kap.set(o.kap); this.th.set(o.th); return this; }
  idx(s) { return Math.min(this.n - 1, Math.max(0, Math.round(s / this.ds + this.i0))); }
  /** planar positions + headings from an anchor: index ia at plane point (ax, az) with heading ha */
  integrate(ia = this.i0, ax = 0, az = 0, ha = 0) {
    const n = this.n, X = new Float64Array(n), Z = new Float64Array(n), Hd = new Float64Array(n), k = this.kap, ds = this.ds;
    X[ia] = ax; Z[ia] = az; Hd[ia] = ha;
    for (let i = ia + 1; i < n; i++) { Hd[i] = Hd[i - 1] + 0.5 * (k[i - 1] + k[i]) * ds; const h = 0.5 * (Hd[i - 1] + Hd[i]); X[i] = X[i - 1] + ds * Math.cos(h); Z[i] = Z[i - 1] + ds * Math.sin(h); }
    for (let i = ia - 1; i >= 0; i--) { Hd[i] = Hd[i + 1] - 0.5 * (k[i + 1] + k[i]) * ds; const h = 0.5 * (Hd[i + 1] + Hd[i]); X[i] = X[i + 1] - ds * Math.cos(h); Z[i] = Z[i + 1] - ds * Math.sin(h); }
    return { X, Z, H: Hd };
  }
  /** world samples {s, p, t, en, eb} for Wire3.update: en = labial (+n), eb = occlusal (+py), both rotated by theta.
   *  M: plane -> world (rigid); disp(i, p, f): optional world displacement field (insertion); every: subsampling */
  samples({ M = null, anchor = null, disp = null, th = null, every = 1 } = {}) {
    const g = anchor ? this.integrate(anchor.i, anchor.x, anchor.z, anchor.h) : this.integrate();
    const out = [], thA = th || this.th;
    const ids = []; for (let i = 0; i < this.n; i += every) ids.push(i); if (ids[ids.length - 1] !== this.n - 1) ids.push(this.n - 1);
    for (const i of ids) {
      const h = g.H[i], t = new THREE.Vector3(Math.cos(h), 0, Math.sin(h)), n = new THREE.Vector3(-Math.sin(h), 0, Math.cos(h)), b = new THREE.Vector3(0, 1, 0);
      const c = Math.cos(thA[i]), s = Math.sin(thA[i]);
      const en = n.clone().multiplyScalar(c).addScaledVector(b, s), eb = b.clone().multiplyScalar(c).addScaledVector(n, -s);
      const q = { s: this.sig[i], i, p: new THREE.Vector3(g.X[i], 0, g.Z[i]), t, en, eb, n0: n.clone(), b0: b.clone() };
      if (M) { q.p.applyMatrix4(M); for (const v of [q.t, q.en, q.eb, q.n0, q.b0]) v.transformDirection(M); }
      if (disp) disp(i, q);
      out.push(q);
    }
    return out;
  }
}
/** frame at sigma from samples (nearest + lerp) */
export function frameAtS(S, s) {
  let i = 0; while (i < S.length - 2 && S[i + 1].s < s) i++;
  const A = S[i], B = S[i + 1], q = clamp01((s - A.s) / Math.max(1e-9, B.s - A.s));
  return { p: A.p.clone().lerp(B.p, q), t: A.t.clone().lerp(B.t, q).normalize(), en: A.en.clone().lerp(B.en, q).normalize(), eb: A.eb.clone().lerp(B.eb, q).normalize(), n0: A.n0.clone().lerp(B.n0, q).normalize(), b0: A.b0.clone().lerp(B.b0, q).normalize() };
}
/** measured section rotation (deg) of the mesh ring nearest sigma: angle of the long (0.025) side against the
 *  untwisted labial direction n0, from the actual vertex positions of the swept profile (Wire3 ring) */
export function measuredTorque(wire3, s) {
  const S = wire3.S; let i = 0, bd = 1e9; S.forEach((q, j) => { const d = Math.abs(q.s - s); if (d < bd) { bd = d; i = j; } });
  const np = wire3.prof.length, pos = wire3.pos, P = []; for (let j = 0; j < np; j++) { const k = (i * np + j) * 3; P.push(new THREE.Vector3(pos[k], pos[k + 1], pos[k + 2])); }
  const q = S[i], c = P.reduce((a, p) => a.add(p), new THREE.Vector3()).multiplyScalar(1 / np);
  // principal axis of the ring in the section plane (long side = 0.025 in)
  let sxx = 0, sxy = 0, syy = 0; for (const p of P) { const d = p.clone().sub(c), x = d.dot(q.n0), y = d.dot(q.b0); sxx += x * x; sxy += x * y; syy += y * y; }
  const ang = 0.5 * Math.atan2(2 * sxy, sxx - syy);          // angle of the long axis from n0 toward b0
  return { deg: ang * 180 / Math.PI, ring: P, c, q };         // + = lingual crown torque (labial direction tilts occlusally)
}
