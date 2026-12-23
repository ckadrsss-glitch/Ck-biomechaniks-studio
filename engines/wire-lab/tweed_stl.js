// CK WIRE LAB — Tweed arch-bending pliers from the owner's STL (assets/instruments/ck-tweed-pliers). Shared by all films.
//
// The geometry is NOT generated: half_a.glb / half_b.glb are the supplied STL shells regrouped into the two crossed
// levers of the box joint (prep.py), rotating about the hinge axis of the STL (+Z through its origin).
// Rig contract (same as engines/wire-lab/pliers.js, so bends stay bound to the working surfaces):
//   origin = centre of the wire section between the closed jaws; +Z = beak axis (tips at +Z); Y = closing direction
//   (upper jaw +Y = STL right jaw); X = hinge axis, parallel to the wire. The jaws cover the wire x in [-w, 0]
//   (w = jaw width at the wire, measured from the STL); both chamfered edges of the jaw are bend fulcrums.
// setOpen(phi): phi = 0 -> the flat faces touch a wire of half thickness a (grip solved in prep.py); phi > 0 opens
//   each lever by phi / 2 about the hinge (handles spread when the jaws open: crossed levers).
//   usage: const lib = await loadTweedSTL(); const P = new TweedSTL(lib, envMap, { a: 0.3175 });
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';

const BASE = '/assets/instruments/ck-tweed-pliers/';
let cache = null;
export function loadTweedSTL() {
  if (!cache) cache = (async () => {
    const L = new GLTFLoader(), get = (f) => new Promise((res, rej) => L.load(BASE + f, (g) => res(g.scene), undefined, rej));
    const [A, B, S] = await Promise.all(['half_a.glb', 'half_b.glb', 'static.glb'].map(get));
    const rig = await (await fetch(BASE + 'rig.json')).json();
    // STL carries no normals: shade smoothly within 35 degrees, keep the machined edges sharp (vertices untouched)
    for (const sc of [A, B, S]) sc.traverse((o) => { if (o.isMesh) { o.geometry = toCreasedNormals(o.geometry, 35 * Math.PI / 180); o.userData.creased = true; } });
    return { A, B, S, rig };
  })();
  return cache;
}
export function medicalSteel(env, { rough = 0.24, color = '#d9dde2' } = {}) {
  return new THREE.MeshPhysicalMaterial({ color, metalness: 1, roughness: rough, envMap: env, envMapIntensity: 1.15, clearcoat: 0.3, clearcoatRoughness: 0.28 });
}
export class TweedSTL extends THREE.Group {
  constructor(lib, env, { a, grip = null } = {}) {
    super();
    const key = grip ?? (a > 0.28 ? 'a_0.3175' : 'a_0.2413'), G = lib.rig.grips[key];
    this.name = 'Tweed arch bending plier (CK STL)'; this.kind = 'tweed'; this.alpha = G.alpha_rad; this.faceW = G.jaw_width_band_max;   // widest jaw width the wire touches (the side faces taper toward the tip) this.wireY = G.wire_y;
    this.edgeChamfer = lib.rig.edge_chamfer_mm; this.fulcrumR = a;
    this.mat = { beak: medicalSteel(env, { rough: 0.2, color: '#e1e4e8' }), body: medicalSteel(env, { rough: 0.3 }), dark: medicalSteel(env, { rough: 0.4, color: '#a3a9b0' }) };
    const root = new THREE.Group(); root.matrixAutoUpdate = false;           // STL -> rig: X_stl -> Y, Y_stl -> Z, Z_stl -> X
    root.matrix.makeBasis(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0)).setPosition(-this.faceW / 2, 0, -G.wire_y);
    this.add(root); this.root = root;
    const half = (scene, side) => {
      const g = new THREE.Group(); g.name = side > 0 ? 'upper lever (STL half B)' : 'lower lever (STL half A)';
      scene.traverse((o) => { if (!o.isMesh) return; const jaw = /jaw/.test(o.name); const m = new THREE.Mesh(o.geometry, jaw ? this.mat.beak : this.mat.body);
        m.name = `${this.name} · ${side > 0 ? 'upper' : 'lower'} ${jaw ? 'beak' : 'lever'}`; if (jaw) m.userData.beak = true; m.castShadow = m.receiveShadow = true; g.add(m); });
      root.add(g); return g;
    };
    this.upper = half(lib.B, +1); this.lower = half(lib.A, -1);
    lib.S.traverse((o) => { if (o.isMesh) root.add(new THREE.Mesh(o.geometry, this.mat.dark)); });
    this.phi = 0; this.setOpen(0);
  }
  setOpen(phi) { this.phi = phi; this.upper.rotation.z = this.alpha - phi / 2; this.lower.rotation.z = -(this.alpha - phi / 2); }
}
