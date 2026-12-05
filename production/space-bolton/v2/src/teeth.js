// Anatomical dentition from the validated CK library (Z-Anatomy, calibrated).
// World frame (mm): +x patient left, +y superior, +z anterior; occlusal plane y = 0.
// Tooth file frame: origin = occlusal end of the long axis, +Y apex, +X distal, +Z buccal.
// Each axis is mapped explicitly onto its world direction, so files stored in a
// left- or right-handed frame are both placed correctly.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { WIDTH, CROWD, SETUP, SETUP_L } from './data.js';

const DEG = Math.PI / 180;
const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const FDI_ALL = [17, 16, 15, 14, 13, 12, 11, 21, 22, 23, 24, 25, 26, 27, 47, 46, 45, 44, 43, 42, 41, 31, 32, 33, 34, 35, 36, 37];

// ---------------------------------------------------------------- materials
const ENAMEL_C = new THREE.Color('#efe9dd'), ENAMEL_I = new THREE.Color('#d9e1e6'), CERV = new THREE.Color('#e4cfa8'), ROOT = new THREE.Color('#d9c29b');
// Tooth shader extras (local tooth frame, +X distal, +Y apex):
//  · approximal deformation: the mesial / distal crown surfaces move by uMes / uDis
//    (positive = enamel removed, negative = material added) inside a band near the
//    contact faces; the rest of the crown and the root are unchanged (no global scale);
//  · root clipping: fragments beyond uClipY (toward the apex) are discarded;
//  · shell mode: only the deformed approximal zone is drawn (ghost / restoration layer).
export function toothMaterial(t, opts = {}) {
  const shell = !!opts.shell;
  const m = new THREE.MeshPhysicalMaterial(shell ? {
    color: opts.color || '#fff6ea', roughness: 0.22, metalness: 0, transparent: true, opacity: opts.opacity ?? 0.6,
    depthWrite: false, clearcoat: 1, clearcoatRoughness: 0.15, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -6,
  } : {
    vertexColors: true, roughness: 0.42, metalness: 0, clearcoat: 0.32, clearcoatRoughness: 0.34,
    sheen: 0.5, sheenColor: new THREE.Color('#fff4e6'), sheenRoughness: 0.5, specularIntensity: 0.75,
    side: THREE.DoubleSide,
  });
  const u = {
    uMes: { value: 0 }, uDis: { value: 0 }, uXmin: { value: t.mesL.x }, uXmax: { value: t.disL.x },
    uBand: { value: 1.25 / t.scale }, uCrownY: { value: t.crownH }, uClipY: { value: 1e4 }, uShell: { value: shell ? 1 : 0 },
    uCej: { value: (t.fdi % 10 <= 3 ? 2.6 : 1.1) / t.scale },
  };
  m.userData.u = u;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    const decl = 'uniform float uMes, uDis, uXmin, uXmax, uBand, uCrownY, uClipY, uShell, uCej;\nvarying float vLY; varying float vW; varying float vLX;\n';
    sh.vertexShader = decl + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      float wm = smoothstep(uXmin + uBand, uXmin + uBand * 0.12, transformed.x);
      float wd = smoothstep(uXmax - uBand, uXmax - uBand * 0.12, transformed.x);
      float cr = 1.0 - smoothstep(uCrownY * 0.62, uCrownY * 0.92, transformed.y);
      vW = max(wm * step(0.0001, abs(uMes)), wd * step(0.0001, abs(uDis))) * cr;
      transformed.x += (uMes * wm - uDis * wd) * cr;
      vLY = transformed.y; vLX = clamp(abs(transformed.x - 0.5 * (uXmin + uXmax)) / (0.5 * (uXmax - uXmin)), 0.0, 1.0);`);
    sh.fragmentShader = decl + sh.fragmentShader.replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
      if (vLY > uClipY - uCej * vLX * vLX) discard;
      if (uShell > 0.5 && vW < 0.55) discard;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      if (!gl_FrontFacing && uShell < 0.5) diffuseColor.rgb = vec3(0.80, 0.70, 0.56);`);
  };
  m.customProgramCacheKey = () => (shell ? 'tooth-shell' : 'tooth');
  return m;
}

// shadow-map material honouring the same root clipping (clipped roots cast no shadow)
export function clipDepthMaterial(u) {
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uClipY = u.uClipY;
    sh.vertexShader = 'varying float vLY;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vLY = transformed.y;');
    sh.fragmentShader = 'uniform float uClipY; varying float vLY;\n' + sh.fragmentShader.replace('void main() {', 'void main() {\n if (vLY > uClipY) discard;');
  };
  m.customProgramCacheKey = () => 'tooth-depth';
  return m;
}

// small smooth 3D value noise (enamel mottling)
const hash = (x, y, z) => { const h = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return h - Math.floor(h); };
function vnoise(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), xf = x - xi, yf = y - yi, zf = z - zi;
  const f = (t) => t * t * (3 - 2 * t), u = f(xf), v = f(yf), w = f(zf);
  const L = (a, b, t) => a + (b - a) * t;
  const c = (dx, dy, dz) => hash(xi + dx, yi + dy, zi + dz);
  return L(L(L(c(0, 0, 0), c(1, 0, 0), u), L(c(0, 1, 0), c(1, 1, 0), u), v), L(L(c(0, 0, 1), c(1, 0, 1), u), L(c(0, 1, 1), c(1, 1, 1), u), v), w);
}

// ---------------------------------------------------------------- loading
export async function loadTeeth(base) {
  const loader = new GLTFLoader();
  const out = {};
  await Promise.all(FDI_ALL.map(async (fdi) => {
    const [gltf, meta] = await Promise.all([loader.loadAsync(`${base}/${fdi}.glb`), fetch(`${base}/${fdi}.json`).then((r) => r.json())]);
    let geo = null;
    gltf.scene.traverse((o) => { if (o.isMesh && !geo) { geo = o.geometry.clone(); geo.applyMatrix4(o.matrixWorld); } });
    for (const k of Object.keys(geo.attributes)) if (k !== 'position') geo.deleteAttribute(k);
    geo = mergeVertices(geo, 1e-4);
    geo.computeBoundingBox();
    const p = geo.attributes.position;
    const crownH = meta.crown_h || 9;
    // maximal mesiodistal width of the crown + its two end points (local)
    let mn = null, mx = null, lab = null;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i); if (y > crownH) continue;
      const x = p.getX(i);
      if (!mn || x < mn.x) mn = new THREE.Vector3(x, y, p.getZ(i));
      if (!mx || x > mx.x) mx = new THREE.Vector3(x, y, p.getZ(i));
    }
    // labial face point ~1.2 mm from the occlusal end (overjet reference)
    for (let i = 0; i < p.count; i++) { const y = p.getY(i); if (y < 0.6 || y > 1.8) continue; if (!lab || p.getZ(i) > lab.z) lab = new THREE.Vector3(p.getX(i), y, p.getZ(i)); }
    const mdRaw = mx.x - mn.x;
    const scale = WIDTH[fdi] / mdRaw;
    // vertex colours: enamel with low-frequency mottling and a slight per-tooth tint;
    // bluish-grey translucent incisal third on anteriors; warmer dentine shade toward the cervix
    const col = new Float32Array(p.count * 3); const c = new THREE.Color();
    const anterior = fdi % 10 <= 3;
    const tint = (hash(fdi, 1, 2) - 0.5) * 0.035;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), u = y / crownH;
      c.copy(ENAMEL_C);
      if (anterior) c.lerp(ENAMEL_I, 0.75 * (1 - ss(0, 0.3, u)));
      else c.lerp(ENAMEL_I, 0.25 * (1 - ss(0, 0.18, u)));
      c.lerp(CERV, ss(0.55, 1.0, u));
      c.lerp(ROOT, ss(1.0, 1.12, u));
      const n = vnoise(x * 0.9, y * 0.9, z * 0.9) * 0.6 + vnoise(x * 2.6, y * 2.6, z * 2.6) * 0.4;
      const k = 0.955 + 0.075 * n + tint;
      col.set([c.r * k, c.g * k, c.b * (k - 0.012 * n)], i * 3);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geo.computeVertexNormals();
    out[fdi] = { fdi, geo, meta, crownH, scale, md: WIDTH[fdi], mdRaw, mesL: mn, disL: mx, labL: lab, bl: (meta.dims.z_bl_mm) };
  }));
  return out;
}

// ---------------------------------------------------------------- arch form
export class Arch {
  constructor(psiMax, L) { this.psiMax = psiMax * DEG; this.L = L; this.table = []; const ds = 0.05; let x = 0, z = 0; for (let s = 0; s <= 90; s += ds) { this.table.push([x, z]); const ps = this.psi(s); x += Math.cos(ps) * ds; z -= Math.sin(ps) * ds; } this.ds = ds; }
  psi(s) { return this.psiMax * (1 - Math.exp(-Math.abs(s) / this.L)); }
  point(s, z0 = 0) { const a = Math.abs(s) / this.ds; const i = Math.min(this.table.length - 2, Math.floor(a)); const f = a - i; const p = this.table[i], q = this.table[i + 1]; const x = p[0] + (q[0] - p[0]) * f; return new THREE.Vector3(s < 0 ? -x : x, 0, p[1] + (q[1] - p[1]) * f + z0); }
  normal(s) { const ps = this.psi(s); return new THREE.Vector3(s < 0 ? -Math.sin(ps) : Math.sin(ps), 0, Math.cos(ps)); }
  distal(s) { const ps = this.psi(s); return new THREE.Vector3(s < 0 ? -Math.cos(ps) : Math.cos(ps), 0, -Math.sin(ps)); }
}
export const LOWER_ARCH = new Arch(74, 11);
export const UPPER_ARCH = new Arch(68, 8.6);

// basis from semantic directions (distal, apex, buccal) → Matrix4 with scale & position
export function poseMatrix(D, A, N, P, s, sx = 1) {
  const m = new THREE.Matrix4();
  m.makeBasis(D.clone().multiplyScalar(s * sx), A.clone().multiplyScalar(s), N.clone().multiplyScalar(s));
  m.setPosition(P);
  return m;
}
function rotAbout(v, axis, ang) { return v.clone().applyAxisAngle(axis, ang); }

// ---------------------------------------------------------------- jaw
export class Jaw {
  constructor(isUpper, lib, gumMat) {
    this.isUpper = isUpper; this.lib = lib;
    this.arch = isUpper ? UPPER_ARCH : LOWER_ARCH;
    this.group = new THREE.Group();
    this.teeth = {};
    const q = isUpper ? 1 : 3;
    for (const side of [-1, 1]) for (let n = 1; n <= 7; n++) {
      const fdi = (side < 0 ? q : q + 1) * 10 + n;
      const t = lib[fdi];
      const mesh = new THREE.Mesh(t.geo, toothMaterial(t));
      mesh.matrixAutoUpdate = false; mesh.castShadow = true; mesh.receiveShadow = true;
      mesh.customDepthMaterial = clipDepthMaterial(mesh.material.userData.u);
      this.teeth[fdi] = { ...t, side, n, mesh, archM: new THREE.Matrix4(), sx: 1 };
    }
    this.gum = new THREE.Mesh(new THREE.BufferGeometry(), gumMat);
    this.gum.receiveShadow = true; this.gum.castShadow = false;
    this.group.add(this.gum);
    this.key = '';
  }
  list() { return Object.values(this.teeth); }

  // crowd 0..1; antRed: approximal reduction per surface on the anterior six (mm); z0: arch origin (overjet)
  layout(crowd, antRed = 0, z0 = 0) {
    const key = `${crowd.toFixed(4)}|${antRed.toFixed(4)}|${z0.toFixed(3)}`;
    if (key === this.key) return; this.key = key; this.z0 = z0;
    const up = this.isUpper, sgnY = up ? 1 : -1; // apex direction
    for (const side of [-1, 1]) {
      let s = 0;
      for (let n = 1; n <= 7; n++) {
        const fdi = ((up ? 1 : 3) + (side > 0 ? 1 : 0)) * 10 + n;
        const t = this.teeth[fdi];
        const sx = 1; t.sx = 1; t.red = n <= 3 ? antRed : 0;
        const w = t.md - 2 * t.red;
        const c = CROWD[fdi] || {};
        const k = crowd;
        t.sAl = s + w / 2; t.w = w;
        t.s = s + w / 2 - (c.ds || 0) * k;
        s += w;
        const sv = side * t.s;
        const set = (up ? SETUP : SETUP_L)[n];
        let D = this.arch.distal(sv), N = this.arch.normal(sv), A = new THREE.Vector3(0, sgnY, 0);
        // rotation about the long axis
        const rot = (c.rot || 0) * k * DEG * side; t.rotNow = rot;
        D = rotAbout(D, A, rot); N = rotAbout(N, A, rot);
        // torque: crown to labial = apex to lingual
        const tq = (set.tq + (c.tq || 0) * k) * DEG;
        const A2 = A.clone().multiplyScalar(Math.cos(tq)).addScaledVector(N, -Math.sin(tq));
        const N2 = N.clone().multiplyScalar(Math.cos(tq)).addScaledVector(A, Math.sin(tq));
        const P = this.arch.point(sv, z0).addScaledVector(this.arch.normal(sv), (c.dn || 0) * k);
        P.y = -sgnY * set.ex + sgnY * (c.dy || 0) * k;
        t.archM = poseMatrix(D, A2, N2, P, t.scale, sx);
      }
    }
    this.buildGum();
  }

  // arch line point at contact level (world, before group transform)
  archPoint(sv, yOff = 0) { const P = this.arch.point(sv, this.z0); P.y = (this.isUpper ? 1 : -1) * (yOff); return P; }

  // Gingiva: a swept profile that follows every tooth's actual cervix (position, height,
  // torque, rotation), with a smooth scalloped margin: rounded zenith on each crown and
  // a rounded papilla filling each interdental embrasure (cos² scallop, no spikes).
  buildGum() {
    const up = this.isUpper, sg = up ? 1 : -1;
    const tv = this.list().map((t) => {
      const sv = t.side * t.s;
      const cerv = new THREE.Vector3((t.mesL.x + t.disL.x) / 2, t.crownH, 0).applyMatrix4(t.archM);
      const ap = this.arch.point(sv, this.z0), nn = this.arch.normal(sv);
      const off = cerv.clone().sub(ap).dot(nn);
      const along = cerv.clone().sub(ap).dot(this.arch.distal(sv)) * t.side;
      const depth = cerv.y * sg;                                   // occlusal plane → cervix (mm)
      const r = Math.abs(t.rotNow || 0);
      const b = (t.bl * t.scale * 0.5) * Math.cos(r) + (t.w * 0.5) * Math.sin(r) * 0.85 + 0.45;
      const pap = (t.n <= 3 ? 2.5 : t.n <= 5 ? 1.9 : 1.4) * (up ? 1 : 0.8);
      return { s: sv + along, w: t.w, off, depth, b, pap };
    }).sort((a, b) => a.s - b.s);
    // span boundaries between consecutive crowns (contact points), width-weighted
    const bnd = [];
    for (let i = 0; i < tv.length - 1; i++) { const A = tv[i], B = tv[i + 1]; bnd.push(A.s + (B.s - A.s) * A.w / (A.w + B.w)); }
    const lo = tv[0].s - tv[0].w / 2, hi = tv[tv.length - 1].s + tv[tv.length - 1].w / 2;
    const end = Math.max(-lo, hi) + 2.0;
    const interp = (sv, key) => {
      if (sv <= tv[0].s) return tv[0][key]; if (sv >= tv[tv.length - 1].s) return tv[tv.length - 1][key];
      for (let i = 0; i < tv.length - 1; i++) { const A = tv[i], B = tv[i + 1]; if (sv <= B.s) { const f = ss(0, 1, (sv - A.s) / (B.s - A.s || 1)); return A[key] + (B[key] - A[key]) * f; } }
    };
    const N = 360, pos = [], idx = [], dep = [];
    let M = 0;
    for (let k = 0; k < N; k++) {
      const sv = -end + 2 * end * k / (N - 1);
      // scallop: u = position inside the owning crown span (0 / 1 = contacts)
      let i = 0; while (i < bnd.length && sv > bnd[i]) i++;
      const a0 = i === 0 ? lo : bnd[i - 1], a1 = i === bnd.length ? hi : bnd[i];
      const span = Math.max(0.5, a1 - a0), dC = Math.min(Math.max(0, sv - a0), Math.max(0, a1 - sv));
      const outside = sv < lo || sv > hi;
      const sig = Math.min(1.9, 0.36 * span);
      const sc = outside ? 0.6 : Math.exp(-Math.pow(dC / sig, 2.6));
      const depth = interp(sv, 'depth'), off = interp(sv, 'off'), pap = interp(sv, 'pap');
      let b = interp(sv, 'b');
      let crest = -(depth - 0.55) + pap * sc;            // lower-jaw frame: crowns toward +y
      const e = Math.abs(sv), fade = ss(end - 3.5, end, e);
      b *= 1 - 0.55 * fade; crest -= 4 * fade;
      const base = -25;
      const P = this.arch.point(sv, this.z0), Nn = this.arch.normal(sv);
      P.addScaledVector(Nn, off);
      const ctrl = [[-b - 3.2, base], [-b - 2.4, crest - 10], [-b - 1.0, crest - 2.4], [-b + 0.15, crest - 0.25], [-b * 0.5, crest - 1.6],
        [0, crest - 2.2], [b * 0.5, crest - 1.6], [b - 0.15, crest - 0.25], [b + 1.0, crest - 2.4], [b + 2.6, crest - 10], [b + 3.4, base]];
      const pts = new THREE.SplineCurve(ctrl.map(([x, y]) => new THREE.Vector2(x, y))).getSpacedPoints(44);
      pts.push(new THREE.Vector2(b * 0.6, base - 0.01), new THREE.Vector2(-b * 0.6, base - 0.01));
      M = pts.length;
      for (const q of pts) { pos.push(P.x + Nn.x * q.x, up ? -q.y : q.y, P.z + Nn.z * q.x); dep.push(crest - q.y); }
    }
    for (let k = 0; k < N - 1; k++) for (let j = 0; j < M; j++) {
      const a = k * M + j, b2 = k * M + (j + 1) % M, c = (k + 1) * M + j, d2 = (k + 1) * M + (j + 1) % M;
      if (up) idx.push(a, b2, c, b2, d2, c); else idx.push(a, c, b2, b2, c, d2);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    // marginal gingiva pale coral → attached gingiva → slightly deeper mucosa
    const col = new Float32Array(pos.length); const cM = new THREE.Color('#eba3a2'), cA = new THREE.Color('#d9878a'), cD = new THREE.Color('#b9606a'), c = new THREE.Color();
    for (let i = 0; i < dep.length; i++) {
      const d = dep[i]; c.copy(cM).lerp(cA, ss(0.4, 3.5, d)).lerp(cD, ss(7, 14, d));
      const n = 0.97 + 0.05 * vnoise(pos[i * 3] * 0.7, pos[i * 3 + 1] * 0.7, pos[i * 3 + 2] * 0.7);
      col.set([c.r * n, c.g * n, c.b * n], i * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setIndex(idx); g.computeVertexNormals();
    this.gum.geometry.dispose(); this.gum.geometry = g;
  }
}
