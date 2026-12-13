// CK WIRE LAB — rectangular-section wire mesh (Three.js). Sweeps a constant rectangular profile with slightly
// rounded edges (drawn wire) along a placed centreline from wire.js. The profile never changes: the section is
// preserved through every bend (rule: no stretching, no change of section).
import * as THREE from 'three';
import { samples } from './wire.js';

const PROFILE_SEG = 3;   // segments per rounded corner

function profile(a, b, r) {        // closed loop of [u (in-plane normal), v (plane normal), nu, nv]
  const pts = []; r = Math.min(r, a * 0.8, b * 0.8);
  const C = [[a - r, b - r, 0], [-(a - r), b - r, Math.PI / 2], [-(a - r), -(b - r), Math.PI], [a - r, -(b - r), 1.5 * Math.PI]];
  for (const [cu, cv, a0] of C) for (let i = 0; i <= PROFILE_SEG; i++) {
    const t = a0 + (Math.PI / 2) * i / PROFILE_SEG; pts.push([cu + r * Math.cos(t), cv + r * Math.sin(t), Math.cos(t), Math.sin(t)]);
  }
  return pts;
}

export class WireMesh {
  /** sec = section() from wire.js; maxLen = longest piece in mm; ds = sampling step (mm). */
  constructor(sec, material, { maxLen = 80, ds = 0.06, edge = 0.05 } = {}) {
    this.sec = sec; this.ds = ds; this.prof = profile(sec.a, sec.b, edge);
    const np = this.prof.length, nMax = Math.ceil(maxLen / ds) + 2;
    this.nMax = nMax;
    const g = this.geometry = new THREE.BufferGeometry();
    this.pos = new Float32Array((nMax * np + 2 * np) * 3); this.nor = new Float32Array(this.pos.length);
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('normal', new THREE.BufferAttribute(this.nor, 3).setUsage(THREE.DynamicDrawUsage));
    const idx = [];
    for (let i = 0; i < nMax - 1; i++) for (let j = 0; j < np; j++) {
      const a = i * np + j, b = i * np + (j + 1) % np, c = a + np, d = b + np; idx.push(a, c, b, b, c, d);
    }
    this.capBase = nMax * np; this.idxSide = idx.length; this.idx = idx;
    for (let k = 0; k < 2; k++) for (let j = 1; j < np - 1; j++) { const o = this.capBase + k * np; k ? idx.push(o, o + j + 1, o + j) : idx.push(o, o + j, o + j + 1); }
    g.setIndex(idx);
    this.mesh = new THREE.Mesh(g, material); this.mesh.frustumCulled = false; this.mesh.castShadow = true; this.mesh.receiveShadow = true;
    this.n = 0;
  }

  /** f = placed(...) from wire.js (2D in the wire plane: x, y, heading). The mesh lives in the plane's local frame
   *  (x, y in-plane, z = plane normal); put this.mesh in a Group to position the plane in the world. */
  update(f, sa, sb, zf = null) {
    const P = samples(f, sa, sb, this.ds).slice(0, this.nMax), np = this.prof.length, pos = this.pos, nor = this.nor;
    const put = (k, x, y, z, nx, ny, nz) => { pos[k] = x; pos[k + 1] = y; pos[k + 2] = z; nor[k] = nx; nor[k + 1] = ny; nor[k + 2] = nz; };
    P.forEach((p, i) => {
      const nx = -Math.sin(p.h), ny = Math.cos(p.h), z0 = zf ? zf(p.s) : 0;   // in-plane normal; optional out-of-plane offset
      for (let j = 0; j < np; j++) { const [u, v, nu, nv] = this.prof[j]; put((i * np + j) * 3, p.x + u * nx, p.y + u * ny, z0 + v, nu * nx, nu * ny, nv); }
    });
    for (let k = 0; k < 2; k++) {
      const p = P[k ? P.length - 1 : 0], tx = Math.cos(p.h) * (k ? 1 : -1), ty = Math.sin(p.h) * (k ? 1 : -1), nx = -Math.sin(p.h), ny = Math.cos(p.h);
      const z0 = zf ? zf(p.s) : 0;
      for (let j = 0; j < np; j++) { const [u, v] = this.prof[j]; put((this.capBase + k * np + j) * 3, p.x + u * nx, p.y + u * ny, z0 + v, tx, ty, 0); }
    }
    const n = P.length; this.n = n; this.pts = P;
    // index range: side quads for n samples + caps (caps reference the cap vertices written above)
    const side = (n - 1) * np * 6; const g = this.geometry;
    const ix = g.index.array; let w = side;
    // rewrite caps at the end of the used side range (static cap indices were appended after the full side range)
    const capIdx = this.idx.slice(this.idxSide);
    if (this.lastW !== undefined) for (let i = 0; i < capIdx.length; i++) ix[this.lastW + i] = this.idx[this.lastW + i];   // restore side indices
    for (let i = 0; i < capIdx.length; i++) ix[w + i] = capIdx[i]; this.lastW = w;
    g.index.needsUpdate = true; g.setDrawRange(0, side + capIdx.length);
    g.attributes.position.needsUpdate = true; g.attributes.normal.needsUpdate = true;
    g.computeBoundingSphere();
  }
}

/** Polished drawn-wire material (TMA: slightly warmer-grey than steel is NOT used — brand: no golden tint). */
export function wireMaterial(env, { color = '#d4d9e0', roughness = 0.24 } = {}) {
  return new THREE.MeshPhysicalMaterial({ color, metalness: 1, roughness, envMap: env, envMapIntensity: 1.25, clearcoat: 0.3, clearcoatRoughness: 0.2 });
}
