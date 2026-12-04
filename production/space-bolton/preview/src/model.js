// Procedural dentition in millimetres. Jaw-local frame ("lower-like"):
// +y occlusal, +z anterior, +x patient's left. The upper jaw is the same
// construction mirrored in y. Occlusal plane at y = 0.
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { UPPER, LOWER } from './data.js';

const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const DEG = Math.PI / 180;

// ---------------------------------------------------------------- crowns
function profile(type, u, Dx, Dz, w, t, h) {
  let rx, rz, yadd = 0;
  const top = ss(0.8, 1, u);
  if (type === 'incisor') {
    rx = w / 2 * (0.6 + 0.4 * ss(0, 0.55, u));
    rz = t / 2 * (0.97 - 0.86 * Math.pow(ss(0.22, 1, u), 1.1));
    if (Dz < 0 && u > 0.25) rz *= 1 - 0.3 * Math.sin(Math.PI * (u - 0.25) / 0.75); // lingual fossa
    yadd = h * 0.015 * Math.cos(Dx * 9) * top; // mamelon hint
  } else if (type === 'canine') {
    rx = w / 2 * (0.62 + 0.38 * ss(0, 0.5, u)) * (1 - 0.72 * ss(0.62, 1, u));
    rz = t / 2 * (0.97 - 0.62 * ss(0.4, 1, u));
    yadd = h * 0.07 * (1 - Math.min(1, Math.abs(Dx))) * ss(0.75, 1, u);
  } else if (type === 'premolar') {
    rx = w / 2 * (0.72 + 0.28 * ss(0, 0.45, u));
    rz = t / 2 * (0.74 + 0.26 * ss(0, 0.45, u)) * (1 - 0.08 * top);
    yadd = -h * 0.16 * Math.exp(-((Dz / 0.26) ** 2)) * top + h * 0.035 * Dz * top;
  } else {
    rx = w / 2 * (0.76 + 0.24 * ss(0, 0.45, u));
    rz = t / 2 * (0.78 + 0.22 * ss(0, 0.45, u)) * (1 - 0.06 * top);
    yadd = -h * 0.14 * (Math.exp(-((Dz / 0.24) ** 2)) + 0.8 * Math.exp(-((Dx / 0.2) ** 2))) * top
      + h * 0.03 * Math.cos(Dx * 3.1) * top;
  }
  return { rx, rz, yadd };
}

const enamelCervical = new THREE.Color('#e3d3b4');
const enamelBody = new THREE.Color('#f2ece0');
const enamelIncisal = new THREE.Color('#dfe6ea');

export function crownGeometry(d) {
  const { type, w, t, h } = d;
  const e1 = type === 'incisor' ? 0.42 : type === 'canine' ? 0.6 : 0.55;
  const e2 = type === 'molar' ? 0.5 : type === 'premolar' ? 0.55 : 0.75;
  let g = new THREE.SphereGeometry(1, 56, 40);
  g.deleteAttribute('uv'); g.deleteAttribute('normal');
  g = mergeVertices(g, 1e-5);
  const p = g.attributes.position;
  const col = new Float32Array(p.count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const r = Math.hypot(x, z);
    const dx = r > 1e-6 ? x / r : 0, dz = r > 1e-6 ? z / r : 0;
    const Y = Math.sign(y) * Math.pow(Math.abs(y), e1);
    const R = Math.pow(Math.max(0, 1 - y * y), e1 / 2);
    const Dx = Math.sign(dx) * Math.pow(Math.abs(dx), e2);
    const Dz = Math.sign(dz) * Math.pow(Math.abs(dz), e2);
    const u = (Y + 1) / 2;
    const { rx, rz, yadd } = profile(type, u, Dx, Dz, w, t, h);
    p.setXYZ(i, rx * R * Dx, (-0.3 + 1.3 * u) * h + yadd, rz * R * Dz);
    c.copy(enamelCervical).lerp(enamelBody, ss(0.15, 0.55, u));
    if (type === 'incisor' || type === 'canine') c.lerp(enamelIncisal, 0.55 * ss(0.75, 1, u));
    col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}
// local height of the contact areas (fraction of crown height above CEJ)
export const contactY = (d) => (-0.3 + 1.3 * (d.type === 'incisor' ? 0.7 : d.type === 'canine' ? 0.62 : 0.58)) * d.h;

// ---------------------------------------------------------------- arch form
// Heading-angle arch: psi(s) = psiMax (1 - e^{-s/L}); integrated numerically.
export class Arch {
  constructor(psiMax, L) { this.psiMax = psiMax * DEG; this.L = L; this.table = []; const ds = 0.05; let x = 0, z = 0; for (let s = 0; s <= 90; s += ds) { this.table.push([x, z]); const ps = this.psi(s); x += Math.cos(ps) * ds; z -= Math.sin(ps) * ds; } this.ds = ds; }
  psi(s) { return this.psiMax * (1 - Math.exp(-Math.abs(s) / this.L)); }
  point(s, z0 = 0) { const a = Math.abs(s) / this.ds; const i = Math.min(this.table.length - 2, Math.floor(a)); const f = a - i; const p = this.table[i], q = this.table[i + 1]; const x = p[0] + (q[0] - p[0]) * f; return new THREE.Vector3(s < 0 ? -x : x, 0, p[1] + (q[1] - p[1]) * f + z0); }
  normal(s) { const ps = this.psi(s); return new THREE.Vector3(s < 0 ? -Math.sin(ps) : Math.sin(ps), 0, Math.cos(ps)); }
}
export const LOWER_ARCH = new Arch(74, 11);
export const UPPER_ARCH = new Arch(68, 8);

// ---------------------------------------------------------------- crowding
// Upper right lateral segment: 21.0 mm available for 24.0 mm of teeth.
// 13 blocked out buccally/high; 14–17 drifted 3.0 mm mesially (space loss).
const UPPER_CROWD = {
  '-1': { dn: 0, dy: 0, rot: 3 },
  '-2': { dn: -0.9, dy: -0.4, rot: 12 },
  '-3': { ds: 1.5, dn: 3.4, dy: -3.0, rot: 24, tq: 10 },
  '-4': { ds: 3.0, dn: -0.4, rot: 9 },
  '-5': { ds: 3.0, rot: 4 },
  '-6': { ds: 3.0, rot: 6 },
  '-7': { ds: 3.0, rot: 4 },
  '1': { rot: -4 },
  '2': { dn: 0.8, rot: -14 },
  '3': { dn: 0.6, rot: 6 },
  '4': { rot: -6 },
};
const LOWER_CROWD = {
  '-1': { dn: 0.9, rot: 16 }, '1': { dn: -0.6, rot: -12 },
  '-2': { dn: -1.4, rot: -22 }, '2': { dn: 1.1, rot: 18 },
  '-3': { dn: 0.8, rot: 10 }, '3': { dn: 0.6, rot: -8 },
  '4': { rot: 8 }, '-4': { rot: -6 },
};

// ---------------------------------------------------------------- jaw
const tmpM = new THREE.Matrix4(), tmpQ = new THREE.Quaternion();
export class Jaw {
  constructor(isUpper, toothMaterial, gumMaterial) {
    this.isUpper = isUpper;
    this.data = isUpper ? UPPER : LOWER;
    this.arch = isUpper ? UPPER_ARCH : LOWER_ARCH;
    this.crowdMap = isUpper ? UPPER_CROWD : LOWER_CROWD;
    this.group = new THREE.Group();
    if (isUpper) this.group.scale.y = -1;
    this.teeth = [];
    for (const side of [-1, 1]) {
      this.data.forEach((d, i) => {
        const mat = toothMaterial.clone();
        const mesh = new THREE.Mesh(crownGeometry(d), mat);
        mesh.matrixAutoUpdate = false;
        const fdi = (isUpper ? (side < 0 ? 10 : 20) : (side < 0 ? 40 : 30)) + d.n;
        const tooth = { d, i, side, mesh, fdi, ws: 1 };
        this.teeth.push(tooth);
        this.group.add(mesh);
      });
    }
    this.gumMat = gumMaterial;
    this.gum = new THREE.Mesh(new THREE.BufferGeometry(), gumMaterial);
    this.group.add(this.gum);
    this.key = '';
  }
  byFdi(f) { return this.teeth.find((t) => t.fdi === f); }

  // crowd 0..1, antScale: width scale on anterior six (IPR / build-up), z0: arch origin
  update(crowd, antScale, z0) {
    const key = [crowd.toFixed(4), antScale.toFixed(4), z0.toFixed(3)].join('|');
    if (key === this.key) return; this.key = key;
    this.z0 = z0;
    for (const side of [-1, 1]) {
      let s = 0;
      this.data.forEach((d, i) => {
        const tooth = this.teeth.find((t) => t.side === side && t.i === i);
        const ws = i < 3 ? antScale : 1;
        tooth.ws = ws;
        const w = d.w * ws;
        const c = this.crowdMap[String(side * (i + 1))] || {};
        const k = crowd;
        const sc = s + w / 2 - (c.ds || 0) * k;
        tooth.sAligned = s + w / 2; tooth.s = sc; tooth.w = w;
        s += w;
        const ss_ = side * sc;
        const P = this.arch.point(ss_, z0);
        const N = this.arch.normal(ss_);
        P.addScaledVector(N, (c.dn || 0) * k);
        const Y = new THREE.Vector3(0, 1, 0);
        const X = new THREE.Vector3().crossVectors(Y, N);
        tmpM.makeBasis(X, Y, N);
        const q = new THREE.Quaternion().setFromRotationMatrix(tmpM);
        q.multiply(tmpQ.setFromAxisAngle(Y, ((c.rot || 0) * k) * DEG));
        q.multiply(tmpQ.setFromAxisAngle(new THREE.Vector3(1, 0, 0), (d.torque + (c.tq || 0) * k) * DEG));
        P.y = -d.h + d.tip + (c.dy || 0) * k;
        const sx = ws; // narrower crown for IPR / wider for build-up
        tooth.mesh.matrix.compose(P, q, new THREE.Vector3(sx, 1, 1));
        tooth.mesh.matrixWorldNeedsUpdate = true;
      });
    }
    this.buildGum();
  }

  // arc position helpers in jaw-local space (aligned arch line, contact height)
  archPoint(sSigned, y = -1.2) { const P = this.arch.point(sSigned, this.z0); P.y = y; return P; }

  buildGum() {
    const teeth = this.teeth.slice().sort((a, b) => a.side * a.s - b.side * b.s);
    const end = Math.max(...teeth.map((t) => t.s + t.w / 2)) + 2.5;
    const contacts = [];
    for (const side of [-1, 1]) {
      const st = teeth.filter((t) => t.side === side).sort((a, b) => a.s - b.s);
      st.forEach((t) => contacts.push(side * (t.s + t.w / 2)));
    }
    contacts.push(0);
    const sorted = teeth.map((t) => ({ s: t.side * t.s, b: t.d.t / 2 + 0.5, cej: -t.d.h + t.d.tip })).sort((a, b) => a.s - b.s);
    const sample = (sv) => {
      if (sv <= sorted[0].s) return sorted[0];
      if (sv >= sorted[sorted.length - 1].s) return sorted[sorted.length - 1];
      for (let i = 0; i < sorted.length - 1; i++) { const A = sorted[i], B = sorted[i + 1]; if (sv <= B.s) { const f = ss(0, 1, (sv - A.s) / (B.s - A.s || 1)); return { b: A.b + (B.b - A.b) * f, cej: A.cej + (B.cej - A.cej) * f }; } }
    };
    const prof = [];
    const N = 120 * 2 + 1, M = 34;
    const pos = [], idx = [];
    for (let k = 0; k < N; k++) {
      const sv = -end + (2 * end) * k / (N - 1);
      const sm = sample(sv);
      let b = sm.b;
      const cej = sm.cej;
      let pap = 0; for (const c of contacts) pap = Math.max(pap, Math.exp(-(((sv - c) / 1.5) ** 2)));
      let crest = cej + 1.3 + 2.6 * pap;
      const e = Math.abs(sv), fade = ss(end - 4, end, e);
      b *= 1 - 0.75 * fade; crest -= 5 * fade;
      const base = -17;
      const P = this.arch.point(sv, this.z0), Nn = this.arch.normal(sv);
      // closed profile in (n, y)
      const ctrl = [
        [-b - 2.0, base], [-b - 1.7, crest - 7], [-b - 0.9, crest - 2.2], [-b + 0.1, crest - 0.2], [-b * 0.5, crest - 1.6],
        [0, crest - 2.2], [b * 0.5, crest - 1.6], [b - 0.1, crest - 0.2], [b + 0.9, crest - 2.2], [b + 1.9, crest - 7], [b + 2.3, base],
      ];
      const sp = new THREE.SplineCurve(ctrl.map(([a, c]) => new THREE.Vector2(a, c)));
      const pts = sp.getSpacedPoints(M - 3);
      pts.push(new THREE.Vector2(b * 0.6, base - 0.01), new THREE.Vector2(-b * 0.6, base - 0.01));
      for (const q of pts) pos.push(P.x + Nn.x * q.x, q.y, P.z + Nn.z * q.x);
    }
    const PM = M - 1 + 1; // points per ring
    for (let k = 0; k < N - 1; k++) for (let j = 0; j < PM; j++) {
      const a = k * PM + j, b2 = k * PM + (j + 1) % PM, c = (k + 1) * PM + j, d2 = (k + 1) * PM + (j + 1) % PM;
      idx.push(a, c, b2, b2, c, d2);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx); g.computeVertexNormals();
    this.gum.geometry.dispose(); this.gum.geometry = g;
  }
}
