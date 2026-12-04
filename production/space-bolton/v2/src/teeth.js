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
const ENAMEL_C = new THREE.Color('#f1ece2'), ENAMEL_I = new THREE.Color('#e3e9ec'), CERV = new THREE.Color('#e6d6b6'), ROOT = new THREE.Color('#d9c29b');
export function toothMaterial() {
  return new THREE.MeshPhysicalMaterial({
    vertexColors: true, roughness: 0.34, metalness: 0, clearcoat: 0.55, clearcoatRoughness: 0.28,
    sheen: 0.35, sheenColor: new THREE.Color('#fff8ee'), sheenRoughness: 0.6,
    emissive: new THREE.Color(0, 0, 0), transparent: false,
  });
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
    // vertex colours: enamel (incisal translucency) → cervical → root
    const col = new Float32Array(p.count * 3); const c = new THREE.Color();
    const anterior = fdi % 10 <= 3;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i), u = y / crownH;
      c.copy(ENAMEL_C);
      if (anterior) c.lerp(ENAMEL_I, 0.6 * (1 - ss(0, 0.25, u)));
      c.lerp(CERV, ss(0.7, 1.0, u));
      c.lerp(ROOT, ss(1.0, 1.12, u));
      col.set([c.r, c.g, c.b], i * 3);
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
      const mesh = new THREE.Mesh(t.geo, toothMaterial());
      mesh.matrixAutoUpdate = false; mesh.castShadow = true; mesh.receiveShadow = true;
      this.teeth[fdi] = { ...t, side, n, mesh, archM: new THREE.Matrix4(), sx: 1 };
    }
    this.gum = new THREE.Mesh(new THREE.BufferGeometry(), gumMat);
    this.gum.receiveShadow = true; this.gum.castShadow = false;
    this.group.add(this.gum);
    this.key = '';
  }
  list() { return Object.values(this.teeth); }

  // crowd 0..1; antScale: MD scale on anterior six; z0: arch origin (overjet)
  layout(crowd, antScale = 1, z0 = 0) {
    const key = `${crowd.toFixed(4)}|${antScale.toFixed(4)}|${z0.toFixed(3)}`;
    if (key === this.key) return; this.key = key; this.z0 = z0;
    const up = this.isUpper, sgnY = up ? 1 : -1; // apex direction
    for (const side of [-1, 1]) {
      let s = 0;
      for (let n = 1; n <= 7; n++) {
        const fdi = ((up ? 1 : 3) + (side > 0 ? 1 : 0)) * 10 + n;
        const t = this.teeth[fdi];
        const sx = n <= 3 ? antScale : 1; t.sx = sx;
        const w = t.md * sx;
        const c = CROWD[fdi] || {};
        const k = crowd;
        t.sAl = s + w / 2; t.w = w;
        t.s = s + w / 2 - (c.ds || 0) * k;
        s += w;
        const sv = side * t.s;
        const set = (up ? SETUP : SETUP_L)[n];
        let D = this.arch.distal(sv), N = this.arch.normal(sv), A = new THREE.Vector3(0, sgnY, 0);
        // rotation about the long axis
        const rot = (c.rot || 0) * k * DEG * side;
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

  buildGum() {
    const up = this.isUpper;
    const teeth = this.list().map((t) => ({ s: t.side * t.s, b: t.bl * t.scale / 2 + 0.55, cej: t.crownH * t.scale - (up ? SETUP : SETUP_L)[t.n].ex, w: t.w })).sort((a, b) => a.s - b.s);
    const end = Math.max(...this.list().map((t) => t.s + t.w / 2)) + 2.2;
    const contacts = [0];
    for (const side of [-1, 1]) this.list().filter((t) => t.side === side).forEach((t) => contacts.push(side * (t.s + t.w / 2)));
    const sample = (sv) => {
      if (sv <= teeth[0].s) return teeth[0]; if (sv >= teeth[teeth.length - 1].s) return teeth[teeth.length - 1];
      for (let i = 0; i < teeth.length - 1; i++) { const A = teeth[i], B = teeth[i + 1]; if (sv <= B.s) { const f = ss(0, 1, (sv - A.s) / (B.s - A.s || 1)); return { b: A.b + (B.b - A.b) * f, cej: A.cej + (B.cej - A.cej) * f }; } }
    };
    const N = 260, M = 40, pos = [], idx = [];
    for (let k = 0; k < N; k++) {
      const sv = -end + 2 * end * k / (N - 1);
      const sm = sample(sv); let b = sm.b;
      let pap = 0; for (const c of contacts) pap = Math.max(pap, Math.exp(-(((sv - c) / 1.45) ** 2)));
      // margin ~0.8 mm coronal to the CEJ at the zenith, papillae ~3 mm higher
      let crest = -(sm.cej - 0.8) + 3.0 * pap; // lower-like frame (crowns up)
      const e = Math.abs(sv), fade = ss(end - 4, end, e);
      b *= 1 - 0.7 * fade; crest -= 5 * fade;
      const base = -24;
      const P = this.arch.point(sv, this.z0), Nn = this.arch.normal(sv);
      const ctrl = [[-b - 2.2, base], [-b - 2.0, crest - 9], [-b - 1.1, crest - 2.6], [-b + 0.1, crest - 0.15], [-b * 0.45, crest - 1.8],
        [0, crest - 2.6], [b * 0.45, crest - 1.8], [b - 0.1, crest - 0.15], [b + 1.1, crest - 2.6], [b + 2.1, crest - 9], [b + 2.5, base]];
      const pts = new THREE.SplineCurve(ctrl.map(([a, c]) => new THREE.Vector2(a, c))).getSpacedPoints(M - 3);
      pts.push(new THREE.Vector2(b * 0.6, base - 0.01), new THREE.Vector2(-b * 0.6, base - 0.01));
      for (const q of pts) pos.push(P.x + Nn.x * q.x, up ? -q.y : q.y, P.z + Nn.z * q.x);
    }
    for (let k = 0; k < N - 1; k++) for (let j = 0; j < M; j++) {
      const a = k * M + j, b2 = k * M + (j + 1) % M, c = (k + 1) * M + j, d2 = (k + 1) * M + (j + 1) % M;
      if (up) idx.push(a, b2, c, b2, d2, c); else idx.push(a, c, b2, b2, c, d2);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    // subtle colour variation: attached gingiva deeper, marginal paler
    const col = new Float32Array(pos.length); const c0 = new THREE.Color('#b85a63'), c1 = new THREE.Color('#e3999c'), c = new THREE.Color();
    for (let i = 0; i < pos.length / 3; i++) { const y = Math.abs(pos[i * 3 + 1]); const f = ss(3, 13, y); c.copy(c1).lerp(c0, f); col.set([c.r, c.g, c.b], i * 3); }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setIndex(idx); g.computeVertexNormals();
    this.gum.geometry.dispose(); this.gum.geometry = g;
  }
}
