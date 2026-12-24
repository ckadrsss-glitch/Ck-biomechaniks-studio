// CK WIRE LAB · EP07 — lower arch 46-36: Z-Anatomy specimen teeth (validated dentition placement, assets/arch7.json from
// tools/prep_arch7.py), Standard Edgewise brackets 45-35 (0.022 x 0.028 in slot, no torque / angulation in the base:
// torque lives in the wire) and closed molar tubes 46 / 36, bases cast onto the crown, translucent alveolar bone
// (SCHEMATIC envelope, as EP06 V2). Skull frame (mm): +X patient left, +Y superior (occlusal for the lower arch), +Z
// anterior. Brackets are seated on the FORMED arch (design7.py): slot X = chord of the wire over the bracket width,
// Y = +Y (occlusal), Z = labial; the wire touches the slot floor at the bracket ends (sagitta of the curved wire <= 0.1 mm).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { loft, rrect } from '/engines/wire-lab/pliers.js';

export const IN = 25.4;
export const WIRE = { w: 0.019 * IN, d: 0.025 * IN };        // w along B (occluso-gingival), d along N (labio-lingual)
export const SLOT = { h: 0.022 * IN, depth: 0.028 * IN };
export const SEAT = WIRE.d / 2;
export const TEETH = ['46', '45', '44', '43', '42', '41', '31', '32', '33', '34', '35', '36'];
export const TUBES = ['46', '36'];
const BW = { 1: 2.6, 2: 2.6, 3: 3.4, 4: 3.0, 5: 3.0, 6: 4.0 }, BH = { 1: 2.8, 2: 2.8, 3: 3.2, 4: 3.2, 5: 3.2, 6: 2.4 };   // DESIGN
export const brW = (k) => BW[+k[1]];
export const brH = (k) => BH[+k[1]];
const zs = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n);
function block(x0, x1, y0, y1, z0, z1, r = 0.1) {
  const sec = rrect((y0 + y1) / 2, (z0 + z1) / 2, (y1 - y0) / 2, (z1 - z0) / 2, r, 2), g = loft([sec, sec], zs(x0, x1, 1));
  const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = p.getX(i), b = p.getY(i), c = p.getZ(i); p.setXYZ(i, c, a, b); }
  g.computeVertexNormals(); return g;
}

export class Arch7 {
  async load(env) {
    this.env = env;
    this.J = await fetch(new URL('../assets/arch7.json', import.meta.url)).then((r) => r.json());
    const loader = new GLTFLoader(); this.T = {};
    await Promise.all(TEETH.map(async (k) => {
      const d = this.J.teeth[k], g = await loader.loadAsync(d.lib); let m; g.scene.traverse((o) => { if (o.isMesh && !m) m = o; });
      const geo = m.geometry.clone(); geo.computeVertexNormals(); geo.computeBoundingBox();
      this.T[k] = { k, d, geo, M: new THREE.Matrix4().set(...d.matrix.flat()), h: d.crown_h, sigma: d.sigma };
    }));
  }
  toothMaterial(k) {
    const cej = this.T[k].h;
    const m = new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.36, clearcoat: 0.45, clearcoatRoughness: 0.25, sheen: 0.25, sheenColor: new THREE.Color('#fff4e2'), envMap: this.env, envMapIntensity: 0.7, transparent: true });
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uCej = { value: cej };
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vLY;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLY = position.y;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vLY; uniform float uCej;')
        .replace('#include <color_fragment>', '#include <color_fragment>\nvec3 enam = vec3(0.88, 0.85, 0.80); vec3 rootc = vec3(0.80, 0.70, 0.55);\ndiffuseColor.rgb *= mix(enam, rootc, smoothstep(uCej - 0.6, uCej + 1.2, vLY));');
    };
    return m;
  }
  toothMesh(k, mat) { const t = this.T[k], m = new THREE.Mesh(t.geo, mat); m.matrixAutoUpdate = false; m.matrix.copy(t.M); m.name = `tooth ${k}`; m.castShadow = m.receiveShadow = true; return m; }

  /** base slab cast from the body footprint onto the crown along -Z (slot frame) */
  castBase(k, mats, crownWorld, Mw, w, h, zt) {
    const nx = 9, ny = 9, top = [], bot = [], ray = new THREE.Raycaster(); crownWorld.updateMatrixWorld(true);
    const dirW = new THREE.Vector3(0, 0, -1).transformDirection(Mw); let dmin = 1e9, dmax = -1e9, miss = 0;
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
      const x = (-0.5 + i / nx) * (w - 0.3), y = (-0.5 + j / ny) * (h - 0.25);
      ray.set(new THREE.Vector3(x, y, zt + 3).applyMatrix4(Mw), dirW); ray.far = 14;
      const hit = ray.intersectObject(crownWorld, false)[0]; if (!hit) miss++;
      const zc = hit ? zt + 3 - hit.distance : zt - 0.3; top.push([x, y, zt]); bot.push([x, y, zc]); dmin = Math.min(dmin, zt - zc); dmax = Math.max(dmax, zt - zc);
    }
    const pos = [], idx = [], n1 = nx + 1, N = top.length; for (const p of top) pos.push(...p); for (const p of bot) pos.push(...p);
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * n1 + i, b = a + 1, c = a + n1, d = c + 1; idx.push(a, b, d, a, d, c, N + a, N + d, N + b, N + a, N + c, N + d); }
    const ring = []; for (let i = 0; i < nx; i++) ring.push(i); for (let j = 0; j < ny; j++) ring.push(j * n1 + nx); for (let i = nx; i > 0; i--) ring.push(ny * n1 + i); for (let j = ny; j > 0; j--) ring.push(j * n1);
    for (let r = 0; r < ring.length; r++) { const a = ring[r], b = ring[(r + 1) % ring.length]; idx.push(a, N + a, N + b, a, N + b, b); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals();
    const base = new THREE.Mesh(geo, mats.bracketBase); base.name = `bracket ${k} base`; return { base, gap: [dmin, dmax], miss };
  }
  /** Standard Edgewise twin bracket (slot frame: origin = wire centre seated on the floor) */
  bracket(k, mats, crownWorld, Mw) {
    const w = brW(k), h = brH(k), S = SLOT.h / 2, zFloor = -SEAT, zTop = zFloor + SLOT.depth + 0.06, zBody = -SEAT - 0.52;
    const parts = [block(-w / 2 + 0.22, w / 2 - 0.22, -0.95, 0.95, zBody, zFloor, 0.08)];
    for (const sx of [-1, 1]) {
      const x0 = sx > 0 ? 0.34 : -w / 2 + 0.16, x1 = sx > 0 ? w / 2 - 0.16 : -0.34;
      parts.push(block(x0, x1, S, h / 2 - 0.1, zBody, zTop, 0.1));
      parts.push(block(x0, x1, -h / 2 + 0.1, -S, zBody, zTop, 0.1));
    }
    const g = new THREE.Group(); g.name = `bracket ${k}`;
    const body = new THREE.Mesh(mergeGeometries(parts), mats.bracket); body.name = `bracket ${k} body`; body.castShadow = body.receiveShadow = true; g.add(body);
    const { base, gap, miss } = this.castBase(k, mats, crownWorld, Mw, w, h, zBody + 0.05); g.add(base);
    g.userData = { body, base, w, h, solids: [body, base], gap, miss, kind: 'bracket' };
    return g;
  }
  /** closed molar tube: rectangular lumen 0.022 x 0.028 in around the wire, 4 walls, cast base */
  tube(k, mats, crownWorld, Mw) {
    const L = brW(k), h = brH(k), S = SLOT.h / 2, zFloor = -SEAT, zRoof = zFloor + SLOT.depth, t = 0.32;
    const parts = [
      block(-L / 2, L / 2, -S - t, S + t, zFloor - 0.5, zFloor, 0.06),           // lingual wall (floor)
      block(-L / 2, L / 2, -S - t, S + t, zRoof, zRoof + t, 0.06),               // labial wall (roof)
      block(-L / 2, L / 2, S, S + t, zFloor - 0.01, zRoof + 0.01, 0.04),         // occlusal wall
      block(-L / 2, L / 2, -S - t, -S, zFloor - 0.01, zRoof + 0.01, 0.04),       // gingival wall
      block(-L / 2 + 0.3, L / 2 - 0.3, -h / 2, h / 2, zFloor - 0.9, zFloor - 0.45, 0.1),   // pad
    ];
    const g = new THREE.Group(); g.name = `tube ${k}`;
    const body = new THREE.Mesh(mergeGeometries(parts), mats.bracket); body.name = `tube ${k} body`; body.castShadow = body.receiveShadow = true; g.add(body);
    const { base, gap, miss } = this.castBase(k, mats, crownWorld, Mw, L, h, zFloor - 0.86); g.add(base);
    g.userData = { body, base, w: L, h, solids: [body, base], gap, miss, kind: 'tube', zRoof };
    return g;
  }
  /** translucent alveolar bone envelope (lower arch: from the crest DOWN toward the apices). SCHEMATIC, as EP06 V2. */
  bone(mat, wire, { thick = 1.4, depth = 24, crest = 1.8, papilla = 1.2 } = {}) {
    // wire: {at(s) -> {p, t, n}} level arch curve (formed wire), sMin/sMax
    const ds = 0.5, s0 = wire.sMin + 3, s1 = wire.sMax - 3, ns = Math.floor((s1 - s0) / ds) + 1, dy = 0.5, yTop = this.J.y0 + 4, ny = Math.round((depth + 6) / dy) + 1;
    const lab = Array.from({ length: ns }, () => new Float32Array(ny).fill(-1e9)), lin = Array.from({ length: ns }, () => new Float32Array(ny).fill(1e9));
    const cej = TEETH.map((k) => { const t = this.T[k], p = new THREE.Vector3(0, t.h, 0).applyMatrix4(t.M); return { s: t.sigma, y: p.y }; });
    const v = new THREE.Vector3();
    for (const k of TEETH) {
      const t = this.T[k], P = t.geo.attributes.position;
      for (let i = 0; i < P.count; i++) {
        v.fromBufferAttribute(P, i).applyMatrix4(t.M); const s = wire.project(v), f = wire.at(s), n = v.clone().sub(f.p).dot(f.n), y = v.y;
        const is = Math.round((s - s0) / ds), iy = Math.round((yTop - y) / dy);
        for (let a = is - 1; a <= is + 1; a++) for (let b = iy - 1; b <= iy + 1; b++) if (a >= 0 && a < ns && b >= 0 && b < ny) { if (n > lab[a][b]) lab[a][b] = n; if (n < lin[a][b]) lin[a][b] = n; }
      }
    }
    for (const G of [lab, lin]) for (let b = 0; b < ny; b++) {
      let last = null; for (let a = 0; a < ns; a++) { if (Math.abs(G[a][b]) < 1e8) last = G[a][b]; else if (last !== null) G[a][b] = last; }
      last = null; for (let a = ns - 1; a >= 0; a--) { if (Math.abs(G[a][b]) < 1e8) last = G[a][b]; else if (last !== null) G[a][b] = last; }
    }
    const margin = (s) => { let i = 0; while (i < cej.length - 2 && cej[i + 1].s < s) i++; const A = cej[i], B = cej[i + 1], u = Math.min(Math.max((s - A.s) / (B.s - A.s), 0), 1), yc = A.y + (B.y - A.y) * u; return yc - crest + papilla * Math.pow(Math.sin(Math.PI * u), 6); };
    const sheet = (G, sgn) => {
      const pos = [], idx = [], nyU = 40, E = Array.from({ length: ns }, () => new Float64Array(nyU));
      for (let a = 0; a < ns; a++) {
        const ym = margin(s0 + a * ds);
        for (let b = 0; b < nyU; b++) {
          const yy = ym - b / (nyU - 1) * depth, iy = Math.min(ny - 1, Math.max(0, Math.round((yTop - yy) / dy)));
          let e = G[a][iy]; for (let q = Math.max(0, iy - 2); q <= Math.min(ny - 1, iy + 2); q++) e = sgn > 0 ? Math.max(e, G[a][q]) : Math.min(e, G[a][q]);
          if (Math.abs(e) > 1e8) e = sgn > 0 ? 3 : -5; E[a][b] = e;
        }
      }
      // V5: the raw envelope jumps between neighbouring columns (roots) -> folded faces = radial streaks. Box-smooth along
      // the arch and in depth; keep the envelope (smoothed value never inside the roots: max/min with a widened envelope).
      for (let pass = 0; pass < 4; pass++) { const F = E.map((r) => r.slice()); for (let a = 0; a < ns; a++) for (let b = 0; b < nyU; b++) { let acc = 0, c = 0; for (let da = -3; da <= 3; da++) for (let db = -1; db <= 1; db++) { const aa = a + da, bb = b + db; if (aa >= 0 && aa < ns && bb >= 0 && bb < nyU) { acc += F[aa][bb]; c++; } } const v = acc / c; E[a][b] = sgn > 0 ? Math.max(v, F[a][b]) : Math.min(v, F[a][b]); } }
      for (let pass = 0; pass < 3; pass++) { const F = E.map((r) => r.slice()); for (let a = 0; a < ns; a++) for (let b = 0; b < nyU; b++) { let acc = 0, c = 0; for (let da = -2; da <= 2; da++) for (let db = -1; db <= 1; db++) { const aa = a + da, bb = b + db; if (aa >= 0 && aa < ns && bb >= 0 && bb < nyU) { acc += F[aa][bb]; c++; } } E[a][b] = acc / c; } }
      for (let a = 0; a < ns; a++) {
        const s = s0 + a * ds, f = wire.at(s), ym = margin(s);
        for (let b = 0; b < nyU; b++) {
          const yy = ym - b / (nyU - 1) * depth, e = E[a][b];
          const th = thick * Math.min(1, (ym - yy) / 1.6 + 0.08), p = f.p.clone().addScaledVector(f.n, e + sgn * th); p.y = yy; pos.push(p.x, p.y, p.z);
        }
      }
      for (let a = 0; a < ns - 1; a++) for (let b = 0; b < nyU - 1; b++) { const i0 = a * nyU + b, i1 = i0 + 1, i2 = i0 + nyU, i3 = i2 + 1; sgn > 0 ? idx.push(i0, i1, i2, i1, i3, i2) : idx.push(i0, i2, i1, i1, i2, i3); }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals(); return geo;
    };
    const g = new THREE.Group(); g.name = 'alveolar bone (schematic)';
    const L = new THREE.Mesh(sheet(lab, +1), mat); L.name = 'bone labial'; const Lg = new THREE.Mesh(sheet(lin, -1), mat); Lg.name = 'bone lingual'; g.add(L, Lg); return g;
  }
}
