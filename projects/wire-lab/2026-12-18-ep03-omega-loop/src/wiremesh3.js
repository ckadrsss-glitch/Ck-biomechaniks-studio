// CK WIRE LAB · EP03 — rectangular-section wire swept along a 3D centreline with frames {p, t, u, v} (src/cantilever.js
// rod3). u = direction of the small dimension (half a), v = direction of the large dimension (half b). The profile never
// changes (no stretching, no change of section). Fixed sample count: the index buffer is static.
import * as THREE from 'three';

const PROFILE_SEG = 3;
function profile(a, b, r) {
  const pts = []; r = Math.min(r, a * 0.8, b * 0.8);
  const C = [[a - r, b - r, 0], [-(a - r), b - r, Math.PI / 2], [-(a - r), -(b - r), Math.PI], [a - r, -(b - r), 1.5 * Math.PI]];
  for (const [cu, cv, a0] of C) for (let i = 0; i <= PROFILE_SEG; i++) { const t = a0 + (Math.PI / 2) * i / PROFILE_SEG; pts.push([cu + r * Math.cos(t), cv + r * Math.sin(t), Math.cos(t), Math.sin(t)]); }
  return pts;
}
export class WireMesh3 {
  constructor(sec, material, { n = 900, edge = 0.05 } = {}) {
    this.sec = sec; this.prof = profile(sec.a, sec.b, edge); this.n = n;
    const np = this.prof.length, g = this.geometry = new THREE.BufferGeometry();
    this.pos = new Float32Array((n * np + 2 * np) * 3); this.nor = new Float32Array(this.pos.length);
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('normal', new THREE.BufferAttribute(this.nor, 3).setUsage(THREE.DynamicDrawUsage));
    const idx = [];
    for (let i = 0; i < n - 1; i++) for (let j = 0; j < np; j++) { const a = i * np + j, b = i * np + (j + 1) % np, c = a + np, d = b + np; idx.push(a, c, b, b, c, d); }
    const cb = n * np; for (let k = 0; k < 2; k++) for (let j = 1; j < np - 1; j++) { const o = cb + k * np; k ? idx.push(o, o + j + 1, o + j) : idx.push(o, o + j, o + j + 1); }
    g.setIndex(idx);
    this.mesh = new THREE.Mesh(g, material); this.mesh.frustumCulled = false; this.mesh.castShadow = this.mesh.receiveShadow = true;
  }
  /** f(s) -> {p, t, u, v}; samples [sa, sb] */
  update(f, sa, sb) {
    const n = this.n, np = this.prof.length, pos = this.pos, nor = this.nor, P = [];
    for (let i = 0; i < n; i++) {
      const s = sa + (sb - sa) * i / (n - 1), q = f(s); q.s = s; P.push(q);
      for (let j = 0; j < np; j++) {
        const [cu, cv, nu, nv] = this.prof[j], k = (i * np + j) * 3;
        for (let c = 0; c < 3; c++) { pos[k + c] = q.p[c] + cu * q.u[c] + cv * q.v[c]; nor[k + c] = nu * q.u[c] + nv * q.v[c]; }
      }
    }
    for (let e = 0; e < 2; e++) {
      const q = P[e ? n - 1 : 0], sg = e ? 1 : -1;
      for (let j = 0; j < np; j++) { const [cu, cv] = this.prof[j], k = ((n + e) * np + j) * 3; for (let c = 0; c < 3; c++) { pos[k + c] = q.p[c] + cu * q.u[c] + cv * q.v[c]; nor[k + c] = sg * q.t[c]; } }
    }
    this.P = P; const g = this.geometry; g.attributes.position.needsUpdate = true; g.attributes.normal.needsUpdate = true; g.computeBoundingSphere();
  }
  /** interior probe points (world, mesh assumed unparented or at identity): centreline + 4 points at k * half-section */
  probes(k = 0.85, every = 1, from = -Infinity, to = Infinity) {
    const out = [], M = this.mesh.matrixWorld; this.mesh.updateWorldMatrix(true, false);
    for (let i = 0; i < this.P.length; i += every) {
      const q = this.P[i]; if (q.s < from || q.s > to) continue;
      for (const [cu, cv] of [[0, 0], [k * this.sec.a, 0], [-k * this.sec.a, 0], [0, k * this.sec.b], [0, -k * this.sec.b]]) {
        const v = new THREE.Vector3(q.p[0] + cu * q.u[0] + cv * q.v[0], q.p[1] + cu * q.u[1] + cv * q.v[1], q.p[2] + cu * q.u[2] + cv * q.v[2]).applyMatrix4(M); v.s = q.s; out.push(v);
      }
    }
    return out;
  }
}
