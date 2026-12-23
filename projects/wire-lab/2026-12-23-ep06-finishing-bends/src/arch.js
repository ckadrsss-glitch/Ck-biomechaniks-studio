// CK WIRE LAB · EP06 — upper arch 15-25: Z-Anatomy specimen teeth (validated dentition placement, assets/arch.json from
// tools/prep_arch.py), level ideal archwire curve, 0.022 twin brackets with bases cast onto the crown, elastomeric
// ligatures, schematic gingiva (envelope of the teeth, +1 mm). Skull frame (mm): +X patient left, +Y superior
// (gingival for the upper arch), +Z anterior.
//
// Bracket frame (slot frame): origin = wire centre seated on the slot floor, X = arch tangent (toward patient left),
// Y = +B (gingival), Z = +N (labial, the open side of the slot). The body is aligned with the level archwire; the base
// is built by casting the body footprint onto the crown (torque / angulation in base, zero gap by construction).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { loft, rrect } from '/engines/wire-lab/pliers.js';

export const IN = 25.4;
export const WIRE = { w: 0.019 * IN, d: 0.025 * IN };        // w along B (occluso-gingival), d along N (labio-lingual)
export const SLOT = { h: 0.022 * IN, depth: 0.028 * IN };
export const SEAT = WIRE.d / 2;                               // slot floor at z = -SEAT
export const TEETH = ['15', '14', '13', '12', '11', '21', '22', '23', '24', '25'];
const BW = { 1: 3.4, 2: 3.0, 3: 3.6, 4: 3.0, 5: 3.0 }, BH = 3.2;  // bracket body width / height (DESIGN)
export const brW = (k) => BW[+k[1]];

const zs = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n);
function block(x0, x1, y0, y1, z0, z1, r = 0.1) {
  const sec = rrect((y0 + y1) / 2, (z0 + z1) / 2, (y1 - y0) / 2, (z1 - z0) / 2, r, 2), g = loft([sec, sec], zs(x0, x1, 1));
  const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = p.getX(i), b = p.getY(i), c = p.getZ(i); p.setXYZ(i, c, a, b); }
  g.computeVertexNormals(); return g;
}
const V3 = (a) => new THREE.Vector3(a[0], a[1], a[2]);

export class Arch {
  async load(env) {
    this.env = env;
    this.J = await fetch(new URL('../assets/arch.json', import.meta.url)).then((r) => r.json());
    const c = this.J.curve; this.ds = this.J.ds; this.n = c.p.length;
    this.CP = c.p.map(V3); this.CT = c.t.map(V3); this.CN = c.n.map(V3); this.B = new THREE.Vector3(0, 1, 0);
    this.sMax = (this.n - 1) * this.ds;
    const loader = new GLTFLoader();
    this.T = {};
    await Promise.all(TEETH.map(async (k) => {
      const d = this.J.teeth[k], g = await loader.loadAsync(d.lib); let m; g.scene.traverse((o) => { if (o.isMesh && !m) m = o; });
      const geo = m.geometry.clone(); geo.computeVertexNormals(); geo.computeBoundingBox();
      const M = new THREE.Matrix4().set(...d.matrix.flat());
      this.T[k] = { k, d, geo, M, sigma: d.sigma, slot: V3(d.slot), axis: V3(d.axis).normalize(), h: d.crown_h, root: d.root };
    }));
    this.straighten();
  }
  /** Ideal archwire = STRAIGHT through every slot (bracket width + 0.35 mm each side; a slot is a straight prism) and
   *  cubic Hermite (C1) connectors between the brackets; resampled at ds. Without this the 3.6 mm canine slot on the
   *  curved arch would cut the wire by ~0.15 mm at its ends (QA run 1). */
  straighten() {
    const pts = [], push = (p) => { if (!pts.length || pts[pts.length - 1].distanceTo(p) > 1e-6) pts.push(p); };
    const herm = (A, ta, B, tb, n) => { const L = A.distanceTo(B); for (let i = 0; i <= n; i++) { const t = i / n, t2 = t * t, t3 = t2 * t; push(A.clone().multiplyScalar(2 * t3 - 3 * t2 + 1).addScaledVector(ta, L * (t3 - 2 * t2 + t)).addScaledVector(B, -2 * t3 + 3 * t2).addScaledVector(tb, L * (t3 - t2))); } };
    const segs = TEETH.map((k) => { const f = this.at(this.T[k].sigma), h = brW(k) / 2 + 0.35; return { A: f.p.clone().addScaledVector(f.t, -h), B: f.p.clone().addScaledVector(f.t, h), t: f.t.clone(), c: f.p.clone() }; });
    const f0 = this.at(0), f1 = this.at(this.sMax);
    herm(f0.p, f0.t, segs[0].A, segs[0].t, 40);
    segs.forEach((g, i) => { for (let j = 0; j <= 20; j++) push(g.A.clone().lerp(g.B, j / 20)); const nx = segs[i + 1]; if (nx) herm(g.B, g.t, nx.A, nx.t, 60); else herm(g.B, g.t, f1.p, f1.t, 40); });
    const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + pts[i].distanceTo(pts[i - 1]));
    const n = Math.floor(cum[cum.length - 1] / this.ds) + 1, CP = []; let j = 0;
    for (let i = 0; i < n; i++) { const s = i * this.ds; while (j < cum.length - 2 && cum[j + 1] < s) j++; const u = (s - cum[j]) / Math.max(1e-9, cum[j + 1] - cum[j]); CP.push(pts[j].clone().lerp(pts[j + 1], Math.min(1, u))); }
    const CT = CP.map((p, i) => CP[Math.min(n - 1, i + 1)].clone().sub(CP[Math.max(0, i - 1)]).setY(0).normalize());
    // exact tangents on the straight slot segments
    this.CP = CP; this.CT = CT; this.n = n; this.sMax = (n - 1) * this.ds;
    for (const [i, k] of TEETH.entries()) { const g = segs[i], s = this.project(g.c); this.T[k].sigma = s; const i0 = Math.ceil((s - brW(k) / 2 - 0.3) / this.ds), i1 = Math.floor((s + brW(k) / 2 + 0.3) / this.ds); for (let q = i0; q <= i1; q++) this.CT[q] = g.t.clone(); }
  }
  /** arch frame at arc length s (linear interpolation of the resampled curve) */
  at(s) {
    const f = Math.min(Math.max(s / this.ds, 0), this.n - 1.0001), i = Math.floor(f), u = f - i;
    const p = this.CP[i].clone().lerp(this.CP[i + 1], u), t = this.CT[i].clone().lerp(this.CT[i + 1], u).normalize();
    const n = new THREE.Vector3().crossVectors(t, this.B).normalize();
    return { p, t, n, b: this.B.clone() };
  }
  /** closest arc length to a point (coarse + refine) */
  project(p) {
    let best = 0, bd = 1e9; for (let i = 0; i < this.n; i += 4) { const d = this.CP[i].distanceToSquared(p); if (d < bd) { bd = d; best = i; } }
    for (let i = Math.max(0, best - 6); i <= Math.min(this.n - 1, best + 6); i++) { const d = this.CP[i].distanceToSquared(p); if (d < bd) { bd = d; best = i; } }
    let s = best * this.ds; for (let it = 0; it < 3; it++) { const f = this.at(s); s += f.t.dot(p.clone().sub(f.p)); }
    return s;
  }
  /** slot-frame matrix (X = t, Y = b, Z = n) on the arch at s, optionally offset (u along n, v along b) */
  frame(s, u = 0, v = 0) {
    const f = this.at(s), o = f.p.clone().addScaledVector(f.n, u).addScaledVector(f.b, v);
    return new THREE.Matrix4().makeBasis(f.t, f.b, f.n).setPosition(o);
  }
  idealBracket(k) { return this.frame(this.T[k].sigma); }

  toothMaterial(k, opts = {}) {
    const cej = this.T[k].h;
    const m = new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.36, clearcoat: 0.45, clearcoatRoughness: 0.25, sheen: 0.25, sheenColor: new THREE.Color('#fff4e2'), envMap: this.env, envMapIntensity: 0.7, ...opts });
    m.onBeforeCompile = (sh) => {   // enamel -> root colour at the CEJ (tooth frame: +Y toward the apex)
      sh.uniforms.uCej = { value: cej };
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vLY;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLY = position.y;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vLY; uniform float uCej;')
        .replace('#include <color_fragment>', '#include <color_fragment>\nvec3 enam = vec3(0.88, 0.85, 0.80); vec3 rootc = vec3(0.80, 0.70, 0.55);\ndiffuseColor.rgb *= mix(enam, rootc, smoothstep(uCej - 0.6, uCej + 1.2, vLY));');
    };
    return m;
  }
  /** a tooth: group (pose = world delta), mesh in specimen coordinates with matrix = ideal placement */
  toothMesh(k, mat) {
    const t = this.T[k], m = new THREE.Mesh(t.geo, mat); m.matrixAutoUpdate = false; m.matrix.copy(t.M); m.name = `tooth ${k}`; m.castShadow = m.receiveShadow = true;
    return m;
  }

  /** Bracket body (slot frame) + base cast onto the crown. crownWorld: tooth mesh (world, initial pose) to cast on;
   *  bodyWorld: Matrix4 of the slot frame (world). resin: extra composite thickness (mm) under the base (constant or
   *  function (x, y)). Returns a Group in the slot frame with userData { solids: [meshes], body, base, resin }. */
  bracket(k, mats, crownWorld, bodyWorld, { resin = 0, ref = null } = {}) {
    const w = brW(k), h = BH, S = SLOT.h / 2, zFloor = -SEAT, zTop = zFloor + SLOT.depth + 0.06, zBody = -SEAT - 0.52;
    const parts = [block(-w / 2 + 0.22, w / 2 - 0.22, -0.95, 0.95, zBody, zFloor, 0.08)];
    for (const sx of [-1, 1]) {
      const x0 = sx > 0 ? 0.42 : -w / 2 + 0.16, x1 = sx > 0 ? w / 2 - 0.16 : -0.42;
      parts.push(block(x0, x1, S, h / 2 - 0.1, zBody, zTop, 0.1));          // gingival tie wing (slot wall at y = +S)
      parts.push(block(x0, x1, -h / 2 + 0.1, -S, zBody, zTop, 0.1));        // occlusal tie wing (slot wall at y = -S)
    }
    const g = new THREE.Group(); g.name = `bracket ${k}`;
    const body = new THREE.Mesh(mergeGeometries(parts), mats.bracket); body.name = `bracket ${k} body`; body.castShadow = body.receiveShadow = true; g.add(body);
    // base: grid over the footprint, rays along -Z (slot frame) onto the crown
    const Mw = bodyWorld, nx = 9, ny = 9, top = [], bot = [], mid = [], thick = [];
    const ray = new THREE.Raycaster(); crownWorld.updateMatrixWorld(true);
    const dirW = new THREE.Vector3(0, 0, -1).transformDirection(Mw);
    let dmin = 1e9, dmax = -1e9;
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
      const x = (-0.5 + i / nx) * (w - 0.3), y = (-0.5 + j / ny) * (h - 0.25), zt = zBody + 0.05;
      const oW = new THREE.Vector3(x, y, zt + 3).applyMatrix4(Mw); ray.set(oW, dirW); ray.far = 12;
      const hit = ray.intersectObject(crownWorld, false)[0];
      const zc = hit ? zt + 3 - hit.distance : zt - 0.3; if (!hit) console.warn('bracket base ray missed', k, x, y);
      const rz = ref ? Math.max(0, (zt - zc) - ref[thick.length]) : resin; thick.push(zt - zc);
      top.push([x, y, zt]); mid.push([x, y, zc + rz]); bot.push([x, y, zc]); dmin = Math.min(dmin, zt - zc); dmax = Math.max(dmax, zt - zc);
    }
    const slab = (A, Bq) => {   // closed solid between two grids (A above, Bq below)
      const pos = [], idx = [], n1 = nx + 1, N = A.length; for (const p of A) pos.push(...p); for (const p of Bq) pos.push(...p);
      for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * n1 + i, b = a + 1, c = a + n1, d = c + 1; idx.push(a, b, d, a, d, c, N + a, N + d, N + b, N + a, N + c, N + d); }
      const ring = []; for (let i = 0; i < nx; i++) ring.push(i); for (let j = 0; j < ny; j++) ring.push(j * n1 + nx); for (let i = nx; i > 0; i--) ring.push(ny * n1 + i); for (let j = ny; j > 0; j--) ring.push(j * n1);
      for (let r = 0; r < ring.length; r++) { const a = ring[r], b = ring[(r + 1) % ring.length]; idx.push(a, N + a, N + b, a, N + b, b); }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals(); return geo;
    };
    const base = new THREE.Mesh(slab(top, mid), mats.bracketBase); base.name = `bracket ${k} base`; base.castShadow = base.receiveShadow = true; g.add(base);
    let resinMesh = null; const rmax = Math.max(...mid.map((p, i) => p[2] - bot[i][2]));
    if (rmax > 0.02) { resinMesh = new THREE.Mesh(slab(mid, bot), mats.resin); resinMesh.name = `bracket ${k} resin`; g.add(resinMesh); }
    // elastomeric ligature: over the wire mesial/distal of the wings, around the wing ends occlusally/gingivally
    const L = []; for (let i = 0; i < 96; i++) {
      const a = i / 96 * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), ex = Math.sign(c) * Math.pow(Math.abs(c), 0.35), ey = Math.sign(s) * Math.pow(Math.abs(s), 0.35);
      const zl = lerpZ(Math.abs(ex), SEAT + 0.27, zFloor + 0.62);        // over the wire at |x| max, lower at the wing ends
      L.push(new THREE.Vector3(ex * (w / 2 + 0.32), ey * (h / 2 + 0.28), zl));
    }
    const lig = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(L, true), 120, 0.17, 10, true), mats.ligature); lig.name = `ligature ${k}`; g.add(lig);
    g.userData = { body, base, resin: resinMesh, lig, w, h, zTop, thick, resinMax: rmax, gapRange: [dmin, dmax], solids: [body, base] };
    return g;
  }

  /** V2 (author): translucent alveolar bone instead of gingiva — same envelope construction, crest 1.8 mm apical of the
   *  CEJ at the tooth centre and 0.6 mm coronal of that between teeth (interdental septum), thicker plate. SCHEMATIC. */
  bone(mat) { return this.gingiva(mat, { thick: 1.4, top: 26, crest: 1.8, papilla: 1.2, name: 'alveolar bone' }); }

  /** Schematic gingiva: labial and palatal sheets = envelope of the tooth vertices (+thick mm) above a scalloped margin
   *  (CEJ - 1 mm at the tooth centre, CEJ - 3.5 mm at the papilla). Built once, in the IDEAL arch. */
  gingiva(mat, { thick = 1.0, top = 25, crest = -1.0, papilla = 2.5, name = 'gingiva' } = {}) {
    const ds = 0.5, s0 = 3, s1 = this.sMax - 3, ns = Math.floor((s1 - s0) / ds) + 1, dy = 0.5, y0 = this.J.y0 - 2, ny = Math.round((top + 2) / dy) + 1;
    const lab = Array.from({ length: ns }, () => new Float32Array(ny).fill(-1e9)), pal = Array.from({ length: ns }, () => new Float32Array(ny).fill(1e9));
    const cej = TEETH.map((k) => { const t = this.T[k], p = new THREE.Vector3(0, t.h, 0).applyMatrix4(t.M); return { s: t.sigma, y: p.y }; });
    const v = new THREE.Vector3();
    for (const k of TEETH) {
      const t = this.T[k], P = t.geo.attributes.position;
      for (let i = 0; i < P.count; i += 1) {
        v.fromBufferAttribute(P, i).applyMatrix4(t.M); const s = this.project(v), f = this.at(s), d = v.clone().sub(f.p), n = d.dot(f.n), y = v.y;
        const is = Math.round((s - s0) / ds), iy = Math.round((y - y0) / dy);
        for (let a = is - 1; a <= is + 1; a++) for (let b = iy - 1; b <= iy + 1; b++) if (a >= 0 && a < ns && b >= 0 && b < ny) { if (n > lab[a][b]) lab[a][b] = n; if (n < pal[a][b]) pal[a][b] = n; }
      }
    }
    for (const G of [lab, pal]) for (let b = 0; b < ny; b++) {   // fill cells without vertices from the nearest valid cell along s
      let last = null; for (let a = 0; a < ns; a++) { if (Math.abs(G[a][b]) < 1e8) last = G[a][b]; else if (last !== null) G[a][b] = last; }
      last = null; for (let a = ns - 1; a >= 0; a--) { if (Math.abs(G[a][b]) < 1e8) last = G[a][b]; else if (last !== null) G[a][b] = last; }
    }
    const margin = (s) => {   // scallop between tooth centres
      let i = 0; while (i < cej.length - 2 && cej[i + 1].s < s) i++;
      const A = cej[i], Bc = cej[i + 1], u = Math.min(Math.max((s - A.s) / (Bc.s - A.s), 0), 1), yc = A.y + (Bc.y - A.y) * u;
      return yc + crest - papilla * Math.pow(Math.sin(Math.PI * u), 6);
    };
    const sheet = (G, sgn) => {
      const pos = [], idx = []; let nyUsed = ny;
      for (let a = 0; a < ns; a++) {
        const s = s0 + a * ds, f = this.at(s), ym = margin(s);
        for (let b = 0; b < nyUsed; b++) {
          const yy = ym + b / (nyUsed - 1) * (this.J.y0 + top - ym);
          const iy = Math.min(ny - 1, Math.max(0, Math.round((yy - y0) / dy)));
          let e = G[a][iy]; for (let q = Math.max(0, iy - 2); q <= Math.min(ny - 1, iy + 2); q++) e = sgn > 0 ? Math.max(e, G[a][q]) : Math.min(e, G[a][q]);
          if (Math.abs(e) > 1e8) e = sgn > 0 ? 3 : -5;
          const th = thick * Math.min(1, (yy - ym) / 1.6 + 0.08);
          const p = f.p.clone().addScaledVector(f.n, e + sgn * th); p.y = yy; pos.push(p.x, p.y, p.z);
        }
      }
      // light smoothing along s (keeps the envelope outside: max-filter first, then average)
      for (let a = 0; a < ns - 1; a++) for (let b = 0; b < nyUsed - 1; b++) { const i0 = a * nyUsed + b, i1 = i0 + 1, i2 = i0 + nyUsed, i3 = i2 + 1; sgn > 0 ? idx.push(i0, i2, i1, i1, i2, i3) : idx.push(i0, i1, i2, i1, i3, i2); }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals(); return geo;
    };
    const g = new THREE.Group(); g.name = name;
    const L = new THREE.Mesh(sheet(lab, +1), mat); L.name = `${name} labial`; const Pm = new THREE.Mesh(sheet(pal, -1), mat); Pm.name = `${name} palatal`;
    g.add(L, Pm); return g;
  }
}
function lerpZ(e, zHi, zLo) { const u = Math.pow(e, 6); return zLo + (zHi - zLo) * u; }
