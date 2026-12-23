// CK WIRE LAB · EP06 V2 — Tweed arch-bending plier, refined local model (the shared engine plier is not changed:
// earlier episodes keep their instrument).
//
// Form reference (author, V2): Hu-Friedy 678-307 and Ormco Tweed D.F.5 — long slim instrument, box joint, two slender
// beaks with FLAT, SMOOTH, PARALLEL inner faces and square tips, rounded outer backs, satin stainless steel.
// Manufacturer drawings were not available here: proportions are DESIGN values in mm, the jaw width at the wire is
// 1.27 mm (author's brief). No brand geometry is copied; no logo.
//
// Rig (same contract as engines/wire-lab/pliers.js, so bends stay bound to the working surfaces):
//   origin = working point (centre of the wire section with the jaws closed); +Z = beak axis (tips at +Z);
//   Y = closing direction (upper jaw +Y); X = hinge axis, parallel to the wire. The beaks cover the wire x in [-w, 0]:
//   BOTH beak edges (x = 0 and x = -w) are rounded with edgeR and act as fulcrums (one grip, two bends).
// setOpen(phi): total opening angle; each jaw turns phi / 2 about the hinge (x axis through z = JOINT_Z).
import * as THREE from 'three';
import { loft } from '/engines/wire-lab/pliers.js';

export const JOINT_Z = -15;
const lerp = (a, b, t) => a + (b - a) * t, cl = (x) => Math.min(1, Math.max(0, x));
const zsteps = (z0, z1, n) => Array.from({ length: n + 1 }, (_, i) => lerp(z0, z1, i / n));

/** section of one beak: x in [x0, x1], inner (working) face flat at y = side * a, thickness h toward side * y.
 *  Inner corners radius rIn (working edges), outer corners radius rOut (rounded back). Counter-clockwise. */
function beakSec(x0, x1, side, a, h, rIn, rOut, seg = 7) {
  const hx = (x1 - x0) / 2, cx = (x0 + x1) / 2;
  rOut = Math.min(rOut, hx * 0.98, h * 0.9); rIn = Math.min(rIn, hx * 0.5, h * 0.45);
  // local: y' from 0 (inner face) to h (back); corners: (+hx, 0) rIn, (+hx, h) rOut, (-hx, h) rOut, (-hx, 0) rIn
  const C = [[hx - rIn, rIn, rIn, -0.5], [hx - rOut, h - rOut, rOut, 0], [-(hx - rOut), h - rOut, rOut, 0.5], [-(hx - rIn), rIn, rIn, 1]];
  const pts = [];
  for (const [x, y, r, a0] of C) for (let i = 0; i <= seg; i++) { const t = (a0 + 0.5 * i / seg) * Math.PI; pts.push([cx + x + r * Math.cos(t), y + r * Math.sin(t)]); }
  const out = pts.map(([x, y]) => [x, side * (a + y)]);
  return side > 0 ? out : out.reverse();
}
/** rounded super-ellipse section (handles, joint) */
function oval(cx, cy, hx, hy, n = 2.6, seg = 40) {
  return Array.from({ length: seg }, (_, i) => { const t = 2 * Math.PI * i / seg, c = Math.cos(t), s = Math.sin(t); return [cx + hx * Math.sign(c) * Math.abs(c) ** (2 / n), cy + hy * Math.sign(s) * Math.abs(s) ** (2 / n)]; });
}

export function satinSteel(env, { rough = 0.3, color = '#d3d8de' } = {}) {
  return new THREE.MeshPhysicalMaterial({ color, metalness: 1, roughness: rough, envMap: env, envMapIntensity: 1.1, clearcoat: 0.25, clearcoatRoughness: 0.35 });
}

export class Tweed6 extends THREE.Group {
  constructor(env, { a, w = 1.27, edgeR = 0.18, tip = 1.6, beakLen = 14 } = {}) {
    super(); this.name = 'Tweed arch bending plier'; this.kind = 'tweed'; this.faceW = w; this.fulcrumR = edgeR + a; this.tipZ = tip;
    this.mat = { beak: satinSteel(env, { rough: 0.2, color: '#dde1e6' }), body: satinSteel(env, { rough: 0.34 }), dark: satinSteel(env, { rough: 0.42, color: '#9aa0a8' }) };
    this.upper = new THREE.Group(); this.lower = new THREE.Group();
    for (const j of [this.upper, this.lower]) { j.position.set(0, 0, JOINT_Z); this.add(j); }
    const zB = tip - beakLen - 0.5;                       // beak root (blends into the joint)
    for (const side of [1, -1]) {
      // ---- beak: constant width w over the working length, widening toward the joint; thickness tapers to the tip;
      //      rounded square tip (back rounded, inner face stays flat so the wire contact is unchanged)
      const zs = zsteps(zB, tip - 0.36, 30).concat(zsteps(tip - 0.3, tip, 6));
      const secs = zs.map((z) => {
        const u = cl((z - zB) / (tip - zB));                         // 0 root -> 1 tip
        const wide = cl((-3.2 - z) / (-3.2 - zB));                   // widening only behind z = -3.2 (clear of the bent wire)
        const half = w / 2 + (2.35 - w / 2) * Math.pow(wide, 1.4), cx = -w / 2;
        let h = lerp(1.75, 0.62, Math.pow(u, 0.75));
        const zt = z - (tip - 0.42); if (zt > 0) h *= Math.sqrt(Math.max(0.06, 1 - (zt / 0.42) ** 2));   // domed tip back
        const shrink = z > tip - 0.12 ? (z - (tip - 0.12)) / 0.12 * 0.12 : 0;                          // softened tip edge
        return beakSec(cx - half + shrink, cx + half - shrink, side, a, Math.max(0.12, h), edgeR, 0.55 * h + 0.2);
      });
      this.jaw(side, loft(secs, zs), this.mat.beak, true);
      // ---- box joint half: lens-shaped boss, smooth transitions
      const zj = zsteps(JOINT_Z - 5, zB + 0.6, 16);
      const js = zj.map((z) => { const u = (z - (JOINT_Z - 5)) / (zB + 0.6 - (JOINT_Z - 5)), bulge = Math.sin(Math.PI * Math.min(1, u * 1.15));
        const hx = lerp(2.0, 2.35, u) + 0.75 * bulge, hy = lerp(1.25, 1.7, u) * 0.5 + 0.35 * bulge; return oval(-w / 2, side * (hy + 0.02), hx, hy, 2.8); });
      this.jaw(side, loft(js, zj), this.mat.body);
      // ---- handle: CROSSED box-joint lever — the handle of this jaw lies on the OTHER side (-side), so opening the jaws
      //      spreads the handles and squeezing the handles closes the jaws (real plier mechanics)
      const zh = zsteps(JOINT_Z - 4.2, JOINT_Z - 122, 40);
      const hs = zh.map((z, i) => { const u = i / (zh.length - 1), end = cl((u - 0.94) / 0.06);
        const y = -side * (1.35 + 12.5 * Math.pow(u, 1.5) + 1.6 * Math.sin(Math.PI * u)), hx = lerp(1.9, 2.55, Math.sqrt(u)) * (1 - 0.55 * end * end), hy = lerp(1.15, 1.6, u) * (1 - 0.55 * end * end);
        return oval(-w / 2, y, hx, hy, 2.4); });
      this.jaw(side, loft(hs, zh), this.mat.body);
    }
    // ---- hinge screw: flush domed head on both sides (not a protruding pin)
    for (const sx of [-1, 1]) {
      const head = new THREE.Mesh(new THREE.SphereGeometry(1.35, 32, 12, 0, Math.PI * 2, 0, Math.PI * 0.32), this.mat.dark);
      head.rotation.z = -sx * Math.PI / 2; head.scale.set(1, 1, 1); head.position.set(-w / 2 + sx * 2.33, 0, JOINT_Z); this.add(head);
      const slot = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.6, 0.22), this.mat.dark); slot.position.set(-w / 2 + sx * 3.66, 0, JOINT_Z); this.add(slot);
    }
    this.phi = 0;
  }
  jaw(side, geom, mat, beak = false) {
    const m = new THREE.Mesh(geom, mat); m.position.z = -JOINT_Z; m.castShadow = m.receiveShadow = true;
    if (beak) { m.name = `${this.name} · ${side > 0 ? 'upper' : 'lower'} beak`; m.userData.beak = true; }
    (side > 0 ? this.upper : this.lower).add(m); return m;
  }
  setOpen(phi) { this.phi = phi; this.upper.rotation.x = -phi / 2; this.lower.rotation.x = phi / 2; }
}
export const tweed6 = (env, o) => new Tweed6(env, o);
