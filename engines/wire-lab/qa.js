// CK WIRE LAB — geometric QA in the browser (same scene graph as the film, no re-implementation):
//   * point-in-closed-mesh by ray parity (Moller–Trumbore), used for wire-vs-jaw, wire-vs-tooth, wire-vs-bracket,
//     tooth-vs-tooth penetration;
//   * interior probe points of the wire: centreline + 4 points at 85 % of the half-section (contact is allowed,
//     penetration is not).
import * as THREE from 'three';

const _v = new THREE.Vector3();
/** World-space triangle soup of a mesh (respecting drawRange / index). */
export function worldTris(mesh) {
  mesh.updateWorldMatrix(true, false);
  const g = mesh.geometry, p = g.attributes.position, ix = g.index ? g.index.array : null, M = mesh.matrixWorld;
  const n = ix ? Math.min(ix.length, g.drawRange.count === Infinity ? ix.length : g.drawRange.start + g.drawRange.count) : p.count;
  const v = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { _v.fromBufferAttribute(p, i).applyMatrix4(M); v[3 * i] = _v.x; v[3 * i + 1] = _v.y; v[3 * i + 2] = _v.z; }
  const tris = []; const box = new THREE.Box3();
  for (let k = 0; k + 2 < n; k += 3) { const a = ix ? ix[k] : k, b = ix ? ix[k + 1] : k + 1, c = ix ? ix[k + 2] : k + 2; tris.push(a, b, c); }
  for (let i = 0; i < p.count; i++) box.expandByPoint(_v.set(v[3 * i], v[3 * i + 1], v[3 * i + 2]));
  return { v, tris: Uint32Array.from(tris), box, name: mesh.name || mesh.parent?.name || '' };
}
const D = [0.5773, 0.5774, 0.5772];   // skewed ray direction (avoids edge hits)
function crossings(S, px, py, pz) {
  let c = 0; const v = S.v, t = S.tris;
  for (let k = 0; k < t.length; k += 3) {
    const a = 3 * t[k], b = 3 * t[k + 1], d = 3 * t[k + 2];
    const e1x = v[b] - v[a], e1y = v[b + 1] - v[a + 1], e1z = v[b + 2] - v[a + 2], e2x = v[d] - v[a], e2y = v[d + 1] - v[a + 1], e2z = v[d + 2] - v[a + 2];
    const hx = D[1] * e2z - D[2] * e2y, hy = D[2] * e2x - D[0] * e2z, hz = D[0] * e2y - D[1] * e2x, det = e1x * hx + e1y * hy + e1z * hz;
    if (Math.abs(det) < 1e-12) continue; const f = 1 / det, sx = px - v[a], sy = py - v[a + 1], sz = pz - v[a + 2];
    const u = f * (sx * hx + sy * hy + sz * hz); if (u < 0 || u > 1) continue;
    const qx = sy * e1z - sz * e1y, qy = sz * e1x - sx * e1z, qz = sx * e1y - sy * e1x, w = f * (D[0] * qx + D[1] * qy + D[2] * qz);
    if (w < 0 || u + w > 1) continue; if (f * (e2x * qx + e2y * qy + e2z * qz) > 1e-9) c++;
  }
  return c;
}
export function inside(S, p) { return S.box.containsPoint(p) && (crossings(S, p.x, p.y, p.z) & 1) === 1; }

/** Interior probe points of a WireMesh (world): centreline + 4 points at k * half-section. */
export function wireProbes(wm, k = 0.85, every = 1, zf = null) {
  const out = [], M = wm.mesh.matrixWorld; wm.mesh.updateWorldMatrix(true, false);
  for (let i = 0; i < wm.pts.length; i += every) {
    const p = wm.pts[i], nx = -Math.sin(p.h), ny = Math.cos(p.h), z0 = zf ? zf(p.s) : 0;
    for (const [u, w] of [[0, 0], [k * wm.sec.a, 0], [-k * wm.sec.a, 0], [0, k * wm.sec.b], [0, -k * wm.sec.b]]) {
      const q = new THREE.Vector3(p.x + u * nx, p.y + u * ny, z0 + w).applyMatrix4(M); q.s = p.s; out.push(q);
    }
  }
  return out;
}
/** Count probe points inside any of the meshes; returns {count, first:[{s, mesh}]} */
export function penetrations(probes, solids) {
  let count = 0; const first = [];
  for (const S of solids) for (const q of probes) if (inside(S, q)) { count++; if (first.length < 6) first.push({ s: +q.s?.toFixed?.(2), mesh: S.name, p: [q.x, q.y, q.z].map((x) => +x.toFixed(2)) }); }
  return { count, first };
}
