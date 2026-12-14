// ALIGNER SCIENCE · 08/10 — TORQUE. Deterministic Three.js film (window.CK).
// One 3D stage: Dental Scope dentition (scripts/ep08_geometry.py -> /outputs/ep08/assets). Upper anterior segment 13-23 after
// extraction of 14/24 as WHOLE teeth (roots) in a SCHEMATIC transparent bone envelope; A = palatal crown tipping (no torque
// control, Cheng 2022 FEA pattern) vs B = bodily retraction (torque controlled), same incisal retraction (demonstrative).
// Lab views of 11: tipping / translation / root movement, force & moment statics signs, aligner section passive vs activated,
// Power Ridge (aligner geometry, not a composite attachment), staging as compositions of rigid rotations, bone limits.
// The tooth is always a rigid body: no deformation, the root never moves without the crown, the root length never changes.
// Split screens = scissor viewports of the same stage. 2D overlay projected from 3D (geometry.json).
// ILLUSTRATIVE / STATICS signs only: no force magnitudes, no FEM, no stress or pressure maps. Science: docs/evidence.md.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { BRAND, backgroundCanvas, drawOutro } from '/legacy/ck-biomechanics-3d/ck-core/web/brand.js';
import { TOP } from '/legacy/ck-biomechanics-3d/ck-core/web/caption.js';
import { keywordState, fitFontPx } from '/legacy/ck-biomechanics-3d/ck-core/web/kinetic.js';
import { DURATION, FPS, OUTRO_T0, KEYWORDS, PRINCIPLES, SIMON, CUE, SC, clamp01, smooth, easeInOut, easeOut, lerp, ramp, win } from './timeline.js';

const W = BRAND.width, H = BRAND.height, F = 'Montserrat, sans-serif';
const A = '/outputs/ep08/assets/';
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const VA = (a) => new THREE.Vector3(a[0], a[1], a[2]);
const D2R = Math.PI / 180;
const IDX = [11, 12, 13, 14, 15, 16, 17, 21, 22, 23, 24, 25, 26, 27, 31, 32, 33, 34, 35, 36, 37, 41, 42, 43, 44, 45, 46, 47];
const SEG = [13, 12, 11, 21, 22, 23], POST = [15, 16, 17, 25, 26, 27], UPW = [17, 16, 15, 14, 13, 12, 11, 21, 22, 23, 24, 25, 26, 27];
const LATW = [11, 21, 22, 23, 25, 26, 27];          // lateral views from the right: teeth at or left of the 11 sagittal plane
const INK = {   // legacy semantics; blue = active / aligner, orange = reaction / anchorage / lever arm, red = risk / moment, green = control
  g: { text: '#ffffff', sub: 'rgba(235,242,255,0.78)', blue: '#4AA3FF', red: '#E56B52', orange: '#FF9A3C', green: '#5ED39A', white: '#ffffff', yellow: '#ffd23c',
    chip: 'rgba(6,16,31,0.74)', chipLine: 'rgba(255,255,255,0.28)', top: '#eef2f7', veil: 'rgba(7,12,22,' },
};
// rigid transforms p -> q p + t (the tooth is never deformed)
const RT = {
  id: () => ({ q: new THREE.Quaternion(), t: V3(0, 0, 0) }),
  rot: (ax, ang, c) => { const q = new THREE.Quaternion().setFromAxisAngle(ax, ang); return { q, t: c.clone().sub(c.clone().applyQuaternion(q)) }; },
  tr: (v) => ({ q: new THREE.Quaternion(), t: v.clone() }),
  mul: (B, A_) => ({ q: B.q.clone().multiply(A_.q), t: A_.t.clone().applyQuaternion(B.q).add(B.t) }),   // A_ first, then B
  ap: (T, p) => p.clone().applyQuaternion(T.q).add(T.t),
};
function cr(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return 0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
}
function camAt(keys, t) {   // keys: [{t, p:[x,y,z], q:[x,y,z] (target), f: fov, u?: up}]
  const up = (k) => k.u || [0, 1, 0];
  if (t <= keys[0].t) return { ...keys[0], u: up(keys[0]) };
  const n = keys.length; if (t >= keys[n - 1].t) return { ...keys[n - 1], u: up(keys[n - 1]) };
  let i = 0; while (keys[i + 1].t < t) i++;
  const k0 = keys[Math.max(0, i - 1)], k1 = keys[i], k2 = keys[i + 1], k3 = keys[Math.min(n - 1, i + 2)];
  const s = (t - k1.t) / (k2.t - k1.t), u = easeInOut(s) * 0.7 + 0.3 * s;
  const m = (a) => [0, 1, 2].map((j) => cr(k0[a][j], k1[a][j], k2[a][j], k3[a][j], u));
  const uu = [0, 1, 2].map((j) => lerp(up(k1)[j], up(k2)[j], easeInOut(s)));
  return { p: m('p'), q: m('q'), f: cr(k0.f, k1.f, k2.f, k3.f, u), u: uu };
}
// camera around a target: az = degrees from anterior (+Z) toward the patient's right (-X); el < 0 = from below
function orbit(t, q, az, el, d, f = 30, u) {
  const a = az * D2R, e = el * D2R;
  const k = { t, q: [...q], p: [q[0] - d * Math.sin(a) * Math.cos(e), q[1] + d * Math.sin(e), q[2] + d * Math.cos(a) * Math.cos(e)], f };
  if (u) k.u = u; return k;
}


export class Film {
  constructor() {
    this.out = document.createElement('canvas'); this.out.width = W; this.out.height = H;
    this.ctx = this.out.getContext('2d'); this.vp = { x0: 0, w: W }; this.T = {};
  }

  async init() {
    const r = this.renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    r.setSize(W, H, false); r.setPixelRatio(1);
    r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.0; r.outputColorSpace = THREE.SRGBColorSpace;
    r.shadowMap.enabled = true; r.localClippingEnabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
    const pm = new THREE.PMREMGenerator(r); this.env = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    const tex = (c) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
    this.bg = { g: tex(backgroundCanvas()) };
    this.camera = new THREE.PerspectiveCamera(30, W / H, 2, 4000);
    const L = new GLTFLoader();
    const [geo, a0, l0, p0] = await Promise.all([fetch(A + 'geometry.json').then((x) => x.json()), L.loadAsync(A + 'arch.glb'), L.loadAsync(A + 'aligner.glb'), L.loadAsync(A + 'parts.glb')]);
    this.geo = geo;
    const byName = (g) => { const o = {}; g.scene.traverse((m) => { if (m.isMesh) { if (!m.geometry.attributes.normal) m.geometry.computeVertexNormals(); o[m.name] = m; } }); return o; };
    const S = this.scene = new THREE.Scene(); S.environment = this.env;
    this.P = {};
    for (const [n, d] of Object.entries(geo.teeth)) this.P[n] = Object.fromEntries(Object.entries(d).map(([k, v]) => [k, VA(v)]));
    const G = geo.seg;
    this.XA = VA(G.A.axis).normalize(); this.CA = VA(G.A.c); this.THA = G.A.deg * D2R; this.OFFA = VA(G.A.off); this.OFFB = VA(G.B.off);
    this.POSTA = Object.fromEntries(Object.entries(G.A.post).map(([k, v]) => [k, VA(v)]));
    const s2 = geo.s02; this.KR = VA(s2.axis).normalize(); this.I11 = VA(s2.I); this.A11 = VA(s2.A);
    this.CR11 = VA(geo.cr['11'].crm);
    this.clip = new THREE.Plane(V3(1, 0, 0), -(this.P[11].cusp.x - 0.4));      // keeps x >= x(11): sagittal cut of the bone
    this.I = this.makeInst(byName(a0), byName(l0), byName(p0));
    this.lights(S);
    const CY = 'А ГДЕ КОРЕНЬ? абвгдежзийклмнопрстуфхцчшщъыьэюя ABC 0123 →≠°·%↑↓ΣΔ×';
    await Promise.all([...[600, 700, 800].map((w) => document.fonts.load(`${w} 60px Montserrat`, CY)), document.fonts.load('500 28px Inter', 'CK BIOMECHANICS')]);
    await document.fonts.ready;
    if (!document.fonts.check('800 60px Montserrat', 'Ж')) throw new Error('Montserrat Cyrillic not loaded');
  }

  makeInst(M, AL, PR) {
    const g = new THREE.Group(), I = { group: g, teeth: {}, mats: {}, plugs: {}, off: IDX.map(() => V3(0, 0, 0)), cut: [0, 1, 2, 3].map(() => new THREE.Vector4()) };
    this.scene.add(g);
    const bb = (m) => { m.geometry.computeBoundingBox(); return m.geometry.boundingBox; };
    I.gU = this.skin(this.gingiva(1), I); I.gL = this.skin(this.gingiva(-1), I);
    const bu = bb(M.gingiva_upper), bl = bb(M.gingiva_lower);
    I.gU.userData.u.uFade.value.set(bu.max.y - 7.5, bu.max.y - 2.0); I.gL.userData.u.uFade.value.set(-bl.min.y - 7.5, -bl.min.y - 2.0);
    for (const n of IDX) {
      const m = M[`tooth_${n}`], mat = this.enamel(n < 30 ? '#efe5d6' : '#ece2d2'); mat.emissive = new THREE.Color('#000000'); mat.emissiveIntensity = 1;
      m.material = mat; m.castShadow = m.receiveShadow = true; g.add(m); I.teeth[n] = m; I.mats[n] = mat;
      const p = M[`root_plug_${n}`];
      if (p) { const src = n < 30 ? I.gU : I.gL, pmat = this.gingiva(n < 30 ? 1 : -1);
        pmat.userData.u = { ...pmat.userData.u, uFade: { value: src.userData.u.uFade.value.clone().subScalar(4.5) }, uOpacity: src.userData.u.uOpacity };
        pmat.depthWrite = false; p.material = pmat; g.add(p); I.plugs[n] = p; }
    }
    for (const [k, mat] of [['gingiva_upper', I.gU], ['gingiva_lower', I.gL]]) { this.toSkin(M[k]); M[k].material = mat; M[k].receiveShadow = true; g.add(M[k]); }
    I.gingU = M.gingiva_upper; I.gingL = M.gingiva_lower;
    for (const [k, key] of [['aligner_U', 'alU'], ['aligner_L', 'alL']]) {
      const m = AL[k]; this.toSkin(m); m.material = this.skin(this.polymer(), I); m.renderOrder = 5; m.castShadow = false; g.add(m); I[key] = m;
    }
    const glass = new THREE.MeshPhysicalMaterial({ color: '#e9dcc4', roughness: 0.5, transparent: true, opacity: 0.2, depthWrite: false, side: THREE.DoubleSide,
      envMap: this.env, envMapIntensity: 0.4, emissive: new THREE.Color('#E56B52'), emissiveIntensity: 0 });
    const ridge = new THREE.MeshPhysicalMaterial({ color: '#dceaff', roughness: 0.16, clearcoat: 1, envMap: this.env, envMapIntensity: 0.7, transparent: true, opacity: 0.85,
      emissive: new THREE.Color('#4AA3FF'), emissiveIntensity: 0.25 });
    I.parts = {}; I.whole = {}; I.wmat = {};
    for (const [k, m] of Object.entries(PR)) {
      if (k.startsWith('whole')) { const n = +k.split('_')[1]; m.material = this.enamel('#efe5d6'); m.material.emissive = new THREE.Color('#000000'); m.material.emissiveIntensity = 1; I.whole[n] = m; I.wmat[n] = m.material; }
      else m.material = k === 'bone_up' ? glass : k.startsWith('pr') ? ridge.clone() : this.composite();
      if (k === 'bone_up') m.renderOrder = 8; if (k.startsWith('pr')) m.renderOrder = 6;
      m.castShadow = !(k === 'bone_up'); m.visible = false; g.add(m); I.parts[k] = m;
    }
    I.ghosts = {};
    for (const n of SEG) { const gm = new THREE.Mesh(PR[`whole_${n}`].geometry, this.ghostMat()); gm.renderOrder = 4; gm.visible = false; g.add(gm); I.ghosts[n] = gm; }
    I.ghostB = new THREE.Mesh(PR.whole_11.geometry, this.ghostMat()); I.ghostB.visible = false; I.ghostB.renderOrder = 4; g.add(I.ghostB);
    const red = this.ghostMat(); red.color.set('#f2b3a6'); red.emissive.set('#E56B52'); red.emissiveIntensity = 0.5;
    I.ghostR = new THREE.Mesh(PR.whole_11.geometry, red); I.ghostR.visible = false; I.ghostR.renderOrder = 4; g.add(I.ghostR);
    const org = this.ghostMat(); org.color.set('#ffd7ad'); org.emissive.set('#FF9A3C'); org.emissiveIntensity = 0.5;
    I.ghostO = new THREE.Mesh(PR.whole_11.geometry, org); I.ghostO.visible = false; I.ghostO.renderOrder = 4; g.add(I.ghostO);
    return I;
  }

  // ---------- state helpers -------------------------------------------------------------------------------------
  resetInst(I) {
    for (const n of IDX) { this.setOff(I, n, V3(0, 0, 0)); I.mats[n].emissiveIntensity = 0; }
    for (const c of I.cut) c.set(0, 0, 0, 0);
    for (const m of Object.values(I.parts)) { m.visible = false; m.position.set(0, 0, 0); m.quaternion.identity(); m.scale.setScalar(1); if (m.material.userData.op0 === undefined) m.material.userData.op0 = m.material.opacity;
      m.material.opacity = m.material.userData.op0; if (m.material.emissive) { if (m.material.userData.ei0 === undefined) m.material.userData.ei0 = m.material.emissiveIntensity; m.material.emissiveIntensity = m.material.userData.ei0; } }
    for (const gm of [...Object.values(I.ghosts), I.ghostB, I.ghostR, I.ghostO]) { gm.visible = false; gm.position.set(0, 0, 0); gm.quaternion.identity(); }
    I.parts.bone_up.material.clippingPlanes = [];
    I.gU.userData.u.uOpacity.value = 1; I.gL.userData.u.uOpacity.value = 1;
    for (const k of ['alU', 'alL']) { I[k].position.set(0, 0, 0); I[k].visible = false; }
    I.group.visible = true; this.T = {};
  }
  rig(m, T) { m.quaternion.copy(T.q); m.position.copy(T.t); }
  wshow(I, ns, a = 1) { for (const n of ns) this.show(I, `whole_${n}`, a); }
  wtint(I, n, col, a) { const m = I.wmat[n]; if (!m || a <= 0.005) return; m.emissive.set(col); m.emissiveIntensity = Math.max(m.emissiveIntensity, a); }
  bone(I, a, clip = true) { if (a <= 0.01) return; const m = I.parts.bone_up; m.visible = true; m.material.opacity = 0.2 * a; m.material.clippingPlanes = clip ? [this.clip] : []; }
  segT(mode, k, n) {   // retraction pose of tooth n: A tipping (+ extrusion, anchorage loss), B bodily
    if (SEG.includes(n)) return mode === 'A' ? RT.mul(RT.tr(this.OFFA.clone().multiplyScalar(k)), RT.rot(this.XA, this.THA * k, this.CA)) : RT.tr(this.OFFB.clone().multiplyScalar(k));
    if (POST.includes(n) && mode === 'A') return RT.tr(this.POSTA[n].clone().multiplyScalar(k));
    return RT.id();
  }
  setSeg(I, mode, k, ns) { for (const n of ns) { const T = this.segT(mode, k, n); this.T[n] = T; this.rig(I.parts[`whole_${n}`], T); } }
  t11(side, t) {   // rigid pose of the lab 11 for the panel at time t
    const s2 = this.geo.s02, KR = this.KR;
    if (t >= SC.s2 && t < SC.s3) {
      const k = side === 'A' ? easeInOut(ramp(t, CUE.naklon - 0.3, CUE.naklon + 1.1)) : side === 'B' ? easeInOut(ramp(t, CUE.korp - 0.3, CUE.korp + 1.0)) : easeInOut(ramp(t, CUE.l6e - 0.4, CUE.l6e + 0.55));
      if (side === 'A') return RT.rot(KR, -s2.tip.deg * D2R * k, VA(s2.tip.c));
      if (side === 'B') return RT.tr(V3(0, 0, -s2.D * k));
      return RT.rot(KR, s2.root.deg * D2R * k, this.I11);
    }
    if (t >= SC.s8 && t < SC.s9) return this.tAt(side, this.stage8(t));
    return RT.id();
  }
  stage8(t) { const k = clamp01((t - (SC.s8 + 0.5)) / (CUE.etap + 0.2 - SC.s8 - 0.5)); return k; }

  // ---------- update ---------------------------------------------------------------------------------------------
  panels(t) {
    if (t < SC.s2) return ['L', 'R'];
    if (t < SC.s3) return ['A', 'B', 'C'];
    if (t >= SC.s6 && t < SC.s7) return ['A', 'B', 'C'];
    if (t >= SC.s8 && t < SC.s9) return ['A', 'B', 'C'];
    if (t >= SC.s9 && t < SC.s10) return ['L', 'R'];
    return null;
  }
  kRet(t) { return t < SC.s1b ? 1 : t < SC.s2 ? easeInOut(ramp(t, 3.5, 6.2)) : easeInOut(ramp(t, SC.s9 + 0.3, SC.s9 + 2.3)); }
  update(t, side = null) {
    const I = this.I, B = '#3d8fe8', O = '#e08a2e', R = '#d9553e', G = '#3fbf80';
    this.resetInst(I); this.jaw(I, false, false);
    if (t < SC.s2) {                                   // S01 a/b: retraction A tipping vs B bodily, same incisal retraction
      const mode = side === 'L' ? 'A' : 'B', k = this.kRet(t), lat = t >= SC.s1b;
      const ns = lat ? LATW : UPW.filter((n) => n !== 14 && n !== 24);
      this.wshow(I, ns); this.setSeg(I, mode, k, ns);
      this.bone(I, lat ? 1 : 0.8, lat);
      if (lat) for (const n of [11, 21, 22, 23]) { const gm = I.ghosts[n]; gm.visible = true; gm.material.opacity = 0.32 * ramp(t, 3.3, 3.8); }
      const hl = lat ? ramp(t, CUE.koren - 0.3, CUE.koren + 0.3) : 0;
      this.wtint(I, 11, mode === 'A' ? R : G, 0.12 + 0.2 * hl);
    } else if (t < SC.s3) {                            // S02 tipping / translation / root movement on 11
      this.show(I, 'whole_11'); const T = this.T[side] = this.t11(side, t); this.rig(I.parts.whole_11, T);
      I.ghostB.visible = true; I.ghostB.material.opacity = 0.32;
      this.wtint(I, 11, { A: R, B: G, C: B }[side], 0.18);
    } else if (t < SC.s5) {                            // S03 force & moment / S04 aligner section: lab 11, sagittal view
      this.show(I, 'whole_11'); this.bone(I, t < SC.s4 ? 0.9 : 0.35);
      this.wtint(I, 11, B, t < SC.s4 ? 0 : 0.06);
    } else if (t < SC.s6) {                            // S05 Power Ridge macro: clinical arch + aligner + ridges
      this.jaw(I, true, false); this.al(I, 'alU', 0.85);
      for (const k of ['pr_11', 'pr_21']) { this.show(I, k); I.parts[k].material.emissiveIntensity = 0.25 + 0.55 * ramp(t, CUE.pr - 0.2, CUE.pr + 0.3) * (0.75 + 0.25 * Math.sin(t * 6)); }
    } else if (t < SC.s7) {                            // S06 A / B / C
      this.jaw(I, true, false); this.al(I, 'alU', 0.75);
      if (side === 'B') { this.show(I, 'att_11'); I.parts.att_11.material.emissiveIntensity = 0.45; }
      if (side === 'C') { this.show(I, 'pr_11'); this.show(I, 'pr_21'); }
    } else if (t < SC.s8) {                            // S07 Simon 2014: planned 10 deg (ghost) vs achieved 42 % (display)
      this.show(I, 'whole_11'); const s = this.geo.s07, k = easeInOut(ramp(t, SC.s7 + 0.3, SC.s7 + 1.4));
      const T = this.T.s7 = RT.rot(VA(s.axis).normalize(), s.achieved_deg * D2R * k, VA(s.c)); this.rig(I.parts.whole_11, T);
      I.ghostB.visible = true; I.ghostB.material.opacity = 0.3; this.rig(I.ghostB, RT.rot(VA(s.axis).normalize(), s.plan_deg * D2R, VA(s.c)));
      this.wtint(I, 11, B, 0.15);
    } else if (t < SC.s9) {                            // S08 staging: same end pose, three orders
      this.show(I, 'whole_11'); const T = this.T[side] = this.t11(side, t); this.rig(I.parts.whole_11, T);
      I.ghostB.visible = true; I.ghostB.material.opacity = 0.3; this.wtint(I, 11, B, 0.16);
    } else if (t < SC.s10) {                           // S09 retraction A / B with forces, anchorage, overcorrection
      const mode = side === 'L' ? 'A' : 'B', k = this.kRet(t);
      this.wshow(I, LATW); this.setSeg(I, mode, k, LATW); this.bone(I, 1);
      for (const n of [11, 21, 22, 23]) { const gm = I.ghosts[n]; gm.visible = true; gm.material.opacity = 0.28; }
      this.wtint(I, 11, mode === 'A' ? R : G, 0.15);
      if (mode === 'B') { this.show(I, 'pr_11'); this.rig(I.parts.pr_11, this.T[11]); I.parts.pr_11.material.emissiveIntensity = 0.3 + 0.4 * ramp(t, SC.s9 + 0.5, SC.s9 + 0.9); }
      const an = ramp(t, CUE.opor - 0.4, CUE.opor + 0.2);
      for (const n of [25, 26, 27]) this.wtint(I, n, O, 0.25 * an);
      const oc = ramp(t, CUE.komp - 0.3, CUE.komp + 0.4);
      if (mode === 'B' && oc > 0.01) { I.ghostO.visible = true; I.ghostO.material.opacity = 0.42 * oc;
        this.rig(I.ghostO, RT.mul(RT.rot(this.KR, 4 * D2R, VA(this.geo.cr['11'].crm).add(this.OFFB)), this.T[11])); }
    } else if (t < SC.s11) {                           // S10 H3 + bone limits: palatal root torque about the incisal point, stop
      this.show(I, 'whole_11'); this.bone(I, 1); const s = this.geo.s10;
      const k = easeInOut(ramp(t, CUE.bolshe - 0.2, CUE.luchshe + 0.4));
      const T = this.T.s10 = RT.rot(VA(s.axis).normalize(), s.stop_deg * D2R * k, VA(s.c)); this.rig(I.parts.whole_11, T);
      const pa = ramp(t, CUE.bolshe - 0.4, CUE.bolshe + 0.1); if (pa > 0.01) { I.ghostR.visible = true; I.ghostR.material.opacity = 0.32 * pa; this.rig(I.ghostR, RT.rot(VA(s.axis).normalize(), s.plan_deg * D2R, VA(s.c))); }
      I.ghostB.visible = true; I.ghostB.material.opacity = 0.22;
      const lim = ramp(t, CUE.luchshe, CUE.luchshe + 0.4); I.parts.bone_up.material.emissiveIntensity = 0.25 * lim * (t < CUE.l13 + 1.5 ? 1 : 0.5);
      this.wtint(I, 11, G, 0.12 + 0.2 * lim);
    } else if (t < SC.s12) {                           // S11 principles (B end pose), each with a 3D action
      this.wshow(I, LATW); this.setSeg(I, 'B', 1, LATW); this.bone(I, 1);
      const cur = PRINCIPLES.findLastIndex((p) => t >= p.at - 0.1), pa = cur >= 0 ? clamp01((t - PRINCIPLES[cur].at + 0.1) / 0.9) : 0;
      if (cur === 0) this.wtint(I, 11, G, 0.3 * Math.sin(Math.PI * pa));
      if (cur === 2) { const T = RT.mul(RT.rot(this.KR, 3 * D2R * Math.sin(Math.PI * pa), RT.ap(this.T[11], this.I11)), this.T[11]); this.T[11] = T; this.rig(I.parts.whole_11, T); this.wtint(I, 11, B, 0.25); }
      if (cur === 3) for (const n of [25, 26, 27]) this.wtint(I, n, O, 0.35 * Math.sin(Math.PI * pa));
      if (cur === 4) I.parts.bone_up.material.emissiveIntensity = 0.3 * Math.sin(Math.PI * pa);
    } else {                                           // S12 open loop: distalization 17 -> 16 -> 15 (different case: 14/24 present)
      this.jaw(I, true, false); this.al(I, 'alU', 0.6); const d = this.geo.s12.d;
      [17, 16, 15].forEach((n, i) => { const t0 = CUE.dist + 0.1 + i * 0.7, k = easeInOut(ramp(t, t0, t0 + 0.6)); this.setOff(I, n, VA(d[n]).multiplyScalar(k)); this.tint(I, n, B, 0.4 * ramp(t, t0 - 0.2, t0)); });
    }
  }

  // ---------- cameras -------------------------------------------------------------------------------------------
  cam(t) {
    const P = this.P, c = (ns, key = 'crown_c') => ns.reduce((s, n) => s.add(P[n][key]), V3(0, 0, 0)).multiplyScalar(1 / ns.length);
    const FR = c(SEG).lerp(VA(this.geo.cr['11'].apex).setX(0), 0.42).toArray();
    const L11 = this.I11.clone().lerp(this.A11, 0.5), LAB = L11.toArray(), LATc = L11.clone().add(V3(0, 0, -6)).toArray();
    const PRc = VA(this.geo.pr['11'].mid).lerp(VA(this.geo.pr['21'].mid), 0.5).toArray(), C11 = P[11].crown_c.toArray();
    const POS = c([17, 16, 15, 14, 13]).toArray(), U = this.A11.clone().sub(this.I11).normalize().toArray();
    let k;
    if (t < SC.s1b) k = [orbit(0, FR, 0, 2, 250), orbit(SC.s1b, FR, 6, 2, 236)];
    else if (t < SC.s2) k = [orbit(SC.s1b, FR, 10, 2, 236), orbit(SC.s1b + 1.2, LATc, 88, 0, 205), orbit(SC.s2, LATc, 90, 0, 198)];
    else if (t < SC.s3) k = [orbit(SC.s2, LAB, 90, 0, 152, 30, U), orbit(SC.s3, LAB, 90, 0, 148, 30, U)];
    else if (t < SC.s4) k = [orbit(SC.s3, LAB, 84, 2, 156, 30, U), orbit(SC.s4, LAB, 90, 0, 152, 30, U)];
    else if (t < SC.s5) k = [orbit(SC.s4, LAB, 90, 0, 152, 30, U), orbit(SC.s5, LAB, 90, 0, 146, 30, U)];
    else if (t < SC.s6) k = [orbit(SC.s5, PRc, 22, -4, 95), orbit(CUE.pr, PRc, 8, -6, 80), orbit(SC.s6, PRc, -8, -6, 78)];
    else if (t < SC.s7) k = [orbit(SC.s6, C11, 18, -4, 92), orbit(SC.s7, C11, 24, -4, 88)];
    else if (t < SC.s8) k = [orbit(SC.s7, LAB, 90, 0, 156, 30, U), orbit(SC.s8, LAB, 90, 0, 152, 30, U)];
    else if (t < SC.s9) k = [orbit(SC.s8, LAB, 90, 0, 165, 30, U), orbit(SC.s9, LAB, 90, 0, 162, 30, U)];
    else if (t < SC.s10) k = [orbit(SC.s9, LATc, 90, 0, 205), orbit(SC.s10, LATc, 90, 0, 200)];
    else if (t < SC.s11) k = [orbit(SC.s10, LAB, 84, 2, 156, 30, U), orbit(SC.s11, LAB, 90, 0, 150, 30, U)];
    else if (t < SC.s12) k = [orbit(SC.s11, LATc, 82, 2, 200), orbit(SC.s12, LATc, 88, 0, 194)];
    else k = [orbit(SC.s12, POS, 96, -6, 150), orbit(SC.end, POS, 100, -6, 140)];
    return camAt(k, t);
  }
  viewDYAt(t) {
    if (t < SC.s1b) return 20;
    if (t < SC.s2) return lerp(20, -60, ramp(t, SC.s1b, SC.s1b + 1.2));
    if (t >= SC.s5 && t < SC.s7) return -40;
    if ((t >= SC.s2 && t < SC.s5) || (t >= SC.s7 && t < SC.s9) || (t >= SC.s10 && t < SC.s11)) return 10;
    if (t >= SC.s12) return 0;
    return -60;
  }

  // ---------- render --------------------------------------------------------------------------------------------
  renderFrame(i) { this.renderTime(i / FPS); }
  renderTime(t) {
    t = Math.min(Math.max(t, 0), DURATION - 1e-6);
    this.ink = INK.g; this.viewDY = this.viewDYAt(t);
    const r = this.renderer, k = this.cam(t), sp = this.panels(t); this.scene.background = this.bg.g;
    if (sp) {
      r.setScissorTest(true); const w = W / sp.length;
      sp.forEach((s, i) => { const x0 = i * w; r.setViewport(x0, 0, w, H); r.setScissor(x0, 0, w, H); this.update(t, s); this.setCam(k, s); r.render(this.scene, this.camera); });
      r.setScissorTest(false); r.setViewport(0, 0, W, H);
    } else { this.update(t); this.setCam(k); r.render(this.scene, this.camera); }
    const x = this.ctx; x.clearRect(0, 0, W, H); x.drawImage(r.domElement, 0, 0, W, H);
    const fade = 1 - smooth((t - OUTRO_T0) / 0.6);
    x.save(); x.globalAlpha = fade;
    this.bands(t);
    if (sp) { for (const s of sp) { this.update(t, s); this.setCam(k, s); this.overlay(t, s); } this.setCam(k); this.splitFrame(t, sp); }
    else { this.update(t); this.setCam(k); this.overlay(t, null); }
    this.overlaySeries(t); this.drawKeywords(t);
    x.restore();
    this.drawTop(win(t, SC.s1b - 0.3, OUTRO_T0 + 0.9, 0.4, 0.9));      // no logo in the first seconds (hook)
    if (t >= OUTRO_T0 - 0.6) { x.save(); x.globalAlpha = smooth((t - OUTRO_T0 + 0.6) / 0.6); x.drawImage(backgroundCanvas(), 0, 0); x.restore(); drawOutro(x, t - OUTRO_T0); }
  }
  setCam(k, side = null) {
    const n = side ? (['A', 'B', 'C'].includes(side) ? 3 : 2) : 1, i = side ? { L: 0, R: 1, A: 0, B: 1, C: 2 }[side] : 0, w = W / n;
    this.vp = { x0: i * w, w };
    this.camera.aspect = w / H; this.camera.setViewOffset(w, H, 0, this.viewDY || 0, w, H);
    this.camera.position.set(...k.p); this.camera.up.set(...(k.u || [0, 1, 0])).normalize();
    this.camera.lookAt(...k.q); this.camera.fov = k.f; this.camera.updateProjectionMatrix();
  }
  proj(v) { const p = v.clone().project(this.camera); return { x: this.vp.x0 + (p.x * 0.5 + 0.5) * this.vp.w, y: (-p.y * 0.5 + 0.5) * H, z: p.z }; }
  splitA(t) {
    for (const [a, b] of [[0, SC.s2], [SC.s2, SC.s3], [SC.s6, SC.s7], [SC.s8, SC.s9], [SC.s9, SC.s10]]) if (t >= a && t < b) return win(t, a, b, a === 0 ? 0 : 0.25, 0.25);
    return 0;
  }
  splitFrame(t, sp) {
    const x = this.ctx, n = sp.length, a = this.splitA(t), ink = this.ink;
    x.save(); x.globalAlpha *= a; x.fillStyle = 'rgba(255,255,255,0.5)';
    for (let i = 1; i < n; i++) x.fillRect(i * W / n - 1.5, 560, 3, 880);
    x.restore();
    const two = (l, r, cl, cr, y = 620, s = 32) => { this.label(l, W / 4, y, fitFontPx(x, l, s, (q) => `800 ${q}px ${F}`, 2, 500), cl, a, 800, 2); this.label(r, 3 * W / 4, y, fitFontPx(x, r, s, (q) => `800 ${q}px ${F}`, 2, 500), cr, a, 800, 2); };
    const three = (L) => L.forEach(([k, s, c], i) => { this.label(k, (i + 0.5) * W / 3, 606, fitFontPx(x, k, 34, (q) => `800 ${q}px ${F}`, 1.5, 330), c, a, 800, 1.5); this.label(s, (i + 0.5) * W / 3, 646, fitFontPx(x, s, 22, (q) => `700 ${q}px ${F}`, 0.5, 330), ink.text, a, 700, 0.5); });
    if (t < SC.s1b) two('A', 'B', ink.text, ink.text, 620, 44);
    else if (t < SC.s2) two('A · НАКЛОН КОРОНКИ', 'B · КОНТРОЛЬ КОРНЯ', ink.red, ink.green, 620, 30);
    else if (t < SC.s3) three([['TIPPING', 'наклон', ink.red], ['TRANSLATION', 'корпусное', ink.green], ['ROOT MOVEMENT', 'движение корня', ink.blue]]);
    else if (t < SC.s7) three([['A', 'без элементов', ink.text], ['B', 'аттачмент', ink.text], ['C', 'POWER RIDGE', ink.blue]]);
    else if (t < SC.s9) three([['ОДНОВРЕМЕННО', 'коронка + корень', ink.text], ['1 · КОРОНКА', '2 · корень', ink.blue], ['1 · КОРЕНЬ', '2 · коронка', ink.blue]]);
    else two('A · БЕЗ КОНТРОЛЯ ТОРКА', 'B · С КОНТРОЛЕМ ТОРКА', ink.red, ink.green, 620, 28);
  }
  bands(t) {   // graphite bands behind the top type block and the keyword row
    const x = this.ctx, sp = this.panels(t);
    const topA = Math.max(sp ? 0.85 : 0, 0.8);
    let g = x.createLinearGradient(0, 0, 0, 720); g.addColorStop(0, `rgba(2,6,13,${0.92 * topA})`); g.addColorStop(0.6, `rgba(2,6,13,${0.55 * topA})`); g.addColorStop(1, 'rgba(2,6,13,0)');
    x.fillStyle = g; x.fillRect(0, 0, W, 720);
    let kw = 0.75; for (const k of KEYWORDS) { const s = keywordState(k, t); if (s) kw = Math.max(kw, s.alpha); }
    x.save(); x.translate(495, 1440); x.scale(1, 0.5); g = x.createRadialGradient(0, 0, 0, 0, 0, 700);
    g.addColorStop(0, `rgba(2,6,13,${0.85 * kw})`); g.addColorStop(0.55, `rgba(2,6,13,${0.55 * kw})`); g.addColorStop(1, 'rgba(2,6,13,0)');
    x.fillStyle = g; x.fillRect(-700, -700, 1400, 1400); x.restore();
  }
  overlaySeries(t) {
    const ink = this.ink, T2 = (a, b, l1, l2, c1, c2, s1, s2) => { if (t >= a && t < b) this.title2l(win(t, a, b, a === 0 ? 0 : 0.25, 0.25), l1, l2, c1, c2, 300, s1, s2); };
    if (t < SC.s2) {
      const a = win(t, -1, SC.s2, 0.3, 0.4);
      this.title2l(a, 'КОРОНКА — ПО ПЛАНУ.', 'А ГДЕ КОРЕНЬ?', ink.text, ink.blue, 300, 60, 76);
      const b = a * ramp(t, CUE.vos - 0.2, CUE.vos + 0.4);
      this.label('ALIGNER SCIENCE · 08/10', 495, 476, 34, ink.sub, b, 700, 6);
      this.bar(502, 8, b);
    }
    T2(SC.s2, SC.s3, 'ТОРК —', 'ЭТО НЕ ВРАЩЕНИЕ ВОКРУГ ОСИ', ink.text, ink.blue, 70, 46);
    T2(SC.s3, SC.s4, 'НЕ ТОЛЬКО СИЛА —', 'НО И МОМЕНТ', ink.text, ink.red, 62, 76);
    T2(SC.s4, SC.s5, 'ЭЛАЙНЕР КОНТАКТИРУЕТ С КОРОНКОЙ.', 'МЫ УПРАВЛЯЕМ КОРНЕМ ЧЕРЕЗ СИСТЕМУ СИЛ', ink.text, ink.blue, 44, 36);
    T2(SC.s5, SC.s6, 'POWER RIDGE —', 'ЭТО ГЕОМЕТРИЯ ЭЛАЙНЕРА', ink.blue, ink.text, 70, 50);
    T2(SC.s6, SC.s7, 'ВСПОМОГАТЕЛЬНЫЕ', 'ЭЛЕМЕНТЫ ТОРКА', ink.text, ink.blue, 62, 62);
    T2(SC.s7, SC.s8, 'ПЛАН ≠', 'РЕЗУЛЬТАТ', ink.text, ink.red, 72, 80);
    T2(SC.s8, SC.s9, 'РАСПРЕДЕЛЯЙТЕ', 'КОРОНКУ И КОРЕНЬ ПО ЭТАПАМ', ink.text, ink.blue, 66, 46);
    T2(SC.s9, SC.s10, 'РЕТРАКЦИЯ:', 'КОНТРОЛЬ ТОРКА И ОПОРЫ', ink.text, ink.green, 66, 50);
    T2(SC.s10, SC.s11, 'БОЛЬШЕ ТОРКА —', 'НЕ ВСЕГДА ЛУЧШЕ', ink.text, ink.red, 66, 70);
    T2(SC.s11, SC.s12, 'ПЛАНИРУЙТЕ НЕ ТОЛЬКО КОРОНКУ.', 'ПЛАНИРУЙТЕ КОРЕНЬ.', ink.text, ink.green, 46, 64);
    const a12 = t >= SC.s12 ? win(t, SC.s12 + 0.1, OUTRO_T0 + 0.2, 0.45, 0.5) : 0;
    if (a12 > 0) {
      this.title2l(a12, 'КАК ДИСТАЛИЗИРОВАТЬ', 'МОЛЯРЫ?', ink.text, ink.text, 300, 60, 76);
      const b = a12 * ramp(t, CUE.dist - 0.2, CUE.dist + 0.4);
      this.label('DISTALIZATION — 09/10', 495, 476, 40, ink.blue, b, 800, 5);
      this.bar(502, 9, b, t);
    }
  }
  lights(S, k = 2.3) {
    const key = new THREE.DirectionalLight('#fff6ec', k); key.position.set(-40, 60, 90); key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048); Object.assign(key.shadow.camera, { left: -90, right: 90, top: 90, bottom: -90, near: 10, far: 400 });
    key.shadow.bias = -0.0004; key.shadow.radius = 4;
    const rim = new THREE.DirectionalLight('#8fc0ff', 1.5); rim.position.set(50, 30, -80);
    const fill = new THREE.DirectionalLight('#ffffff', 0.6); fill.position.set(60, -30, 60);
    const low = new THREE.DirectionalLight('#ffffff', 0.7); low.position.set(10, -80, 40);         // upper teeth seen from below
    const side = new THREE.DirectionalLight('#ffffff', 0.9); side.position.set(-90, 10, 20);       // right lateral views
    S.add(key, rim, fill, low, side, new THREE.HemisphereLight('#ffffff', '#1b2a44', 0.35));
  }

  // ---------- 3D-anchored overlay ------------------------------------------------------------------------------
  vec(p, d, col, a, len = 4, w = 9, head = 24) { if (a > 0.01) this.arrow(this.proj(p.clone().addScaledVector(d, -len)), this.proj(p), col, w, a, head); }
  vecOut(p, d, col, a, len = 4, w = 9, head = 24) { if (a > 0.01) this.arrow(this.proj(p), this.proj(p.clone().addScaledVector(d, len)), col, w, a, head); }
  crZone(c0, c1, cm, a) {   // centre of resistance: conditional zone (not a fixed point)
    if (a <= 0.01) return; const p0 = this.proj(c0), p1 = this.proj(c1), pm = this.proj(cm), x = this.ctx;
    x.save(); x.globalAlpha *= a * 0.5; x.strokeStyle = '#ffd23c'; x.lineWidth = 22; x.lineCap = 'round'; x.shadowColor = '#ffd23c'; x.shadowBlur = 18;
    x.beginPath(); x.moveTo(p0.x, p0.y); x.lineTo(p1.x, p1.y); x.stroke(); x.restore();
    this.dot(pm, '#ffd23c', 9, a); this.dot(pm, 'rgba(0,0,0,0.55)', 3.5, a);
    return pm;
  }
  pline(pts, col, w, a, dash = null) {   // open polyline (screen points)
    if (a <= 0.01 || pts.length < 2) return; const x = this.ctx;
    x.save(); x.globalAlpha *= a; x.strokeStyle = col; x.lineWidth = w; x.lineCap = 'round'; x.lineJoin = 'round'; if (dash) x.setLineDash(dash);
    x.beginPath(); x.moveTo(pts[0].x, pts[0].y); for (const p of pts.slice(1)) x.lineTo(p.x, p.y); x.stroke(); x.restore();
  }
  path(f, k, n = 24) { const out = []; for (let i = 0; i <= n; i++) out.push(this.proj(f(k * i / n))); return out; }   // trajectory 0..k
  ring(p, col, r, a) { this.dot(p, col, r, a, true); }
  axisLine(T, col, a, dash = [10, 8]) {   // long axis through the incisal point and the apex (pose T)
    if (a <= 0.01) return; const i = RT.ap(T, this.I11), ap = RT.ap(T, this.A11), d = ap.clone().sub(i).normalize();
    const p0 = this.proj(i.clone().addScaledVector(d, -3)), p1 = this.proj(ap.clone().addScaledVector(d, 3));
    if (dash) this.dashed(p0, p1, col, 3, a, dash); else this.pline([p0, p1], col, 4, a);
  }

  overlay(t, side) {
    const ink = this.ink, G = this.geo, x = this.ctx, cx = this.vp.x0 + this.vp.w / 2;
    const P3 = (a) => VA(a);
    if (t < SC.s2) {                                   // S01 a / b
      const lat = t >= SC.s1b, L = side === 'L', mode = L ? 'A' : 'B', col = L ? ink.red : ink.green, k = this.kRet(t);
      const a = lat ? win(t, SC.s1b + 0.3, SC.s2, 0.3, 0.25) : win(t, 0, SC.s1b, 0, 0.25), T = this.segT(mode, k, 11);
      if (!lat) {
        this.glow(this.proj(RT.ap(T, this.I11)), ink.blue, 20, a * 0.8);
        this.chip('режущий край: −2 мм', { x: cx, y: 1290 }, null, a * ramp(t, 0.5, 1.0), { size: 22, color: ink.blue });
        if (!L) this.caption('схема · ретракция 13–23 после удаления 14/24 · вид спереди', a, 1400);
        return;
      }
      this.axisLine(RT.id(), 'rgba(255,255,255,0.7)', a * 0.7);
      this.axisLine(T, col, a, null);
      const ia = a * ramp(t, CUE.plan - 0.4, CUE.plan + 0.2), ka = a * ramp(t, CUE.koren - 0.3, CUE.koren + 0.3);
      this.pline(this.path((u) => RT.ap(this.segT(mode, u, 11), this.I11), k), ink.blue, 5, a);
      this.pline(this.path((u) => RT.ap(this.segT(mode, u, 11), this.A11), k), col, 5, a);
      this.glow(this.proj(RT.ap(T, this.I11)), ink.blue, 22, ia);
      this.glow(this.proj(RT.ap(T, this.A11)), col, 28, ka);
      this.chip(L ? 'коронка — нёбно\nапекс — вестибулярно' : 'корень смещён\nвместе с коронкой', { x: cx, y: 1265 }, this.proj(RT.ap(T, this.A11)), ka, { size: 21, color: col });
      if (!L) this.caption('схема · кость — условная оболочка · смещения демонстративны\nA — паттерн без контроля торка по FEA (Cheng 2022)', a, 1405);
    } else if (t < SC.s3) {                            // S02
      const a = win(t, SC.s2 + 0.1, SC.s3, 0.25, 0.25), T = this.T[side], col = { A: ink.red, B: ink.green, C: ink.blue }[side], s2 = G.s02;
      const f = (u) => side === 'A' ? RT.rot(this.KR, -s2.tip.deg * D2R * u, P3(s2.tip.c)) : side === 'B' ? RT.tr(V3(0, 0, -s2.D * u)) : RT.rot(this.KR, s2.root.deg * D2R * u, this.I11);
      const kc = side === 'A' ? easeInOut(ramp(t, CUE.naklon - 0.3, CUE.naklon + 1.1)) : side === 'B' ? easeInOut(ramp(t, CUE.korp - 0.3, CUE.korp + 1.0)) : easeInOut(ramp(t, CUE.l6e - 0.4, CUE.l6e + 0.55));
      this.axisLine(RT.id(), 'rgba(255,255,255,0.65)', a * 0.7); this.axisLine(T, col, a, null);
      const c = G.cr['11'];
      this.crZone(RT.ap(T, P3(c.cr0)), RT.ap(T, P3(c.cr1)), RT.ap(T, P3(c.crm)), a * 0.9);
      this.pline(this.path((u) => RT.ap(f(u), this.I11), kc), ink.blue, 5, a);
      this.pline(this.path((u) => RT.ap(f(u), this.A11), kc), col, 5, a);
      const ca = a * ramp(t, SC.s2 + 0.4, SC.s2 + 0.8);
      if (side === 'A') { this.ring(this.proj(P3(s2.tip.c)), ink.white, 11, ca); this.chip('центр вращения\nапикальнее ЦС', { x: cx, y: 1250 }, this.proj(P3(s2.tip.c)), ca, { size: 18 }); }
      if (side === 'B') this.chip('центр вращения\n→ в бесконечности', { x: cx, y: 1250 }, null, ca, { size: 18 });
      if (side === 'C') { this.ring(this.proj(this.I11), ink.white, 11, ca); this.chip('центр вращения\nу режущего края', { x: cx, y: 1250 }, this.proj(this.I11), ca, { size: 18 }); }
      if (side === 'B') this.caption('ЦС — условная зона (жёлтая) · торк — поворот в вестибуло-нёбной плоскости, не вокруг длинной оси\nсхема · смещение 2,5 мм демонстративно', a * ramp(t, SC.s2 + 0.6, SC.s2 + 1.1), 1405);
    } else if (t < SC.s4) {                            // S03 force & moment
      const s3 = G.s03, a = win(t, SC.s3 + 0.1, SC.s4, 0.25, 0.25), c = G.cr['11'], CR = P3(c.crm), e1 = P3(s3.e1);
      const px = Math.abs(this.proj(P3(s3.org)).x - this.proj(P3(s3.org).addScaledVector(e1, 1)).x);
      this.poly(s3.bone.map((v) => this.proj(P3(v))), 'rgba(220,206,180,0.08)', 'rgba(236,226,206,0.7)', Math.max(4, px * s3.cortex_mm), a);
      this.pline(s3.pdl.map((v) => this.proj(P3(v))), 'rgba(255,190,190,0.75)', 2, a * ramp(t, SC.s3 + 0.3, SC.s3 + 0.7), [5, 5]);
      this.crZone(P3(c.cr0), P3(c.cr1), CR, a * ramp(t, SC.s3 + 0.3, SC.s3 + 0.7));
      const fA = a * (1 - ramp(t, CUE.moment_e, CUE.moment_e + 0.4)), Fp = P3(s3.F.p), Fd = P3(s3.F.d);
      this.vec(Fp, Fd, ink.blue, fA * ramp(t, SC.s3 + 0.2, SC.s3 + 0.6), 4.2, 10, 26);
      this.loa(Fp, Fd, fA * ramp(t, SC.s3 + 0.6, SC.s3 + 1.0), 'rgba(255,255,255,0.8)', 12);
      this.lever(CR, Fp, Fd, fA * ramp(t, SC.s3 + 1.1, SC.s3 + 1.5), ink.orange);
      const ma = fA * ramp(t, SC.s3 + 1.6, SC.s3 + 2.0);
      this.arc3(CR, P3(s3.F.axis), e1, 5.2, 0.4, 0.4 + 1.2 * Math.PI, ink.red, 7, ma);
      this.chip('M = F × d', { x: 760, y: 1110 }, null, a * ramp(t, SC.s3 + 1.4, SC.s3 + 1.8), { size: 36, weight: 800 });
      this.chip('сила вне ЦС →\nнаклон коронки нёбно', { x: 280, y: 1110 }, null, ma, { size: 21, color: ink.red });
      const ca = fA * ramp(t, CUE.moment - 0.2, CUE.moment + 0.3);
      this.arc3(CR, P3(s3.F.axis).negate(), e1, 7.0, 0.6, 0.6 + 1.2 * Math.PI, ink.green, 7, ca);
      this.chip('компенсирующий момент\nкорень — нёбно', { x: 280, y: 1235 }, null, ca, { size: 21, color: ink.green });
      const qa = a * ramp(t, CUE.moment_e, CUE.moment_e + 0.4), cp = s3.couple;
      this.vec(P3(cp.p1), P3(cp.F1), ink.blue, qa, 3.6, 9, 22); this.vec(P3(cp.p2), P3(cp.F2), ink.blue, qa, 3.6, 9, 22);
      this.arc3(CR, P3(cp.axis), e1, 6.0, 0.6, 0.6 + 1.2 * Math.PI, ink.green, 7, qa);
      this.chip('пара сил: ΣF = 0 · M ≠ 0', { x: 495, y: 1300 }, null, qa, { size: 26, weight: 800, color: ink.green });
      this.chip('ЦС — условная зона', { x: 760, y: 1235 }, this.proj(CR), a * ramp(t, SC.s3 + 0.5, SC.s3 + 0.9) * (1 - qa), { size: 20, color: ink.yellow });
      this.caption('идеализированная статика жёсткого тела · без величин · не FEM\nPDL и кость — схема · ЦС 0,24–0,55 погружённой части корня (Tanne 1988; Schmidt 2026)', a, 1405);
    } else if (t < SC.s5) {                            // S04 aligner section, passive vs activated
      const s4 = G.s04, s3 = G.s03, a = win(t, SC.s4 + 0.1, SC.s5, 0.2, 0.25), act = ramp(t, SC.s4 + 0.5, SC.s4 + 1.1), e1 = P3(s3.e1);
      this.poly(s4.crown.map((v) => this.proj(P3(v))), null, 'rgba(255,255,255,0.85)', 2.5, a);
      this.pline(s4.al_pass.map((v) => this.proj(P3(v))), ink.blue, 4, a * (1 - 0.65 * act), [9, 7]);
      this.pline(s4.al_act.map((v) => this.proj(P3(v))), ink.blue, 5, a * act);
      const ia = a * ramp(t, SC.s4 + 1.0, SC.s4 + 1.4);
      this.glow(this.proj(P3(s4.lab_cerv)), ink.blue, 26, ia); this.vec(P3(s4.lab_cerv), e1.clone().negate(), ink.blue, ia, 3.2, 8, 20);
      this.glow(this.proj(P3(s4.pal_inc)), ink.orange, 24, ia); this.vec(P3(s4.pal_inc), e1, ink.orange, ia, 3.2, 8, 20);
      this.arc3(P3(G.cr['11'].crm), P3(s3.couple.axis), e1, 5.5, 0.6, 0.6 + 1.2 * Math.PI, ink.green, 7, a * ramp(t, SC.s4 + 1.5, SC.s4 + 1.9));
      this.chip('пассивная форма', { x: 760, y: 1110 }, null, a * (1 - act), { size: 21, color: ink.blue });
      this.chip('активированная форма', { x: 760, y: 1110 }, null, a * act, { size: 21, color: ink.blue });
      this.chip('контакт — только\nна коронке', { x: 280, y: 1235 }, null, ia, { size: 21 });
      this.caption('схема · угол активации утрирован · без величин и карт давления', a, 1400);
    } else if (t < SC.s6) {                            // S05 Power Ridge macro
      const a = win(t, SC.s5 + 0.1, SC.s6, 0.25, 0.25), pr = G.pr, ca = a * ramp(t, CUE.pr - 0.3, CUE.pr + 0.2);
      for (const n of ['11', '21']) { this.glow(this.proj(P3(pr[n].touch)), ink.blue, 24, ca * 0.8); this.vec(P3(pr[n].touch), P3(pr[n].n).negate(), ink.blue, ca, 2.4, 7, 18); }
      this.chip('складка стенки элайнера', { x: 300, y: 1130 }, this.proj(P3(pr['11'].mid)), a * ramp(t, SC.s5 + 0.3, SC.s5 + 0.7), { size: 22, color: ink.blue });
      this.chip('не композитный аттачмент', { x: 700, y: 1240 }, null, a * ramp(t, CUE.pr + 0.6, CUE.pr + 1.0), { size: 22 });
      this.chip('пришеечная треть · вестибулярно', { x: 495, y: 1320 }, null, a * ramp(t, CUE.pr + 1.2, CUE.pr + 1.6), { size: 21 });
      this.caption('схема · форма и размер условны · без карт давления', a, 1405);
    } else if (t < SC.s7) {                            // S06 A / B / C
      const a = win(t, SC.s6 + 0.1, SC.s7, 0.25, 0.25);
      const lab = { A: 'только форма\nэлайнера', B: 'горизонтальный\nэллипсоидный', C: 'складка\nэлайнера' }[side];
      const anc = side === 'B' ? this.proj(P3(G.att11.p)) : side === 'C' ? this.proj(P3(G.pr['11'].mid)) : null;
      this.chip(lab, { x: cx, y: 1250 }, anc, a * ramp(t, SC.s6 + 0.3, SC.s6 + 0.7), { size: 18, color: side === 'A' ? undefined : ink.blue });
      if (side === 'B') this.caption('условная иллюстрация · Hong 2024 (FEA, 1° палатального торка корня):\nаттачменты и Power Ridge меняли контроль торка в модели · не клинический результат', a, 1405);
    } else if (t < SC.s8) {                            // S07 Simon 2014
      const a = win(t, SC.s7 + 0.1, SC.s8, 0.25, 0.25), s = G.s07, ax = P3(s.axis).normalize(), C = P3(s.c);
      this.axisLine(RT.rot(ax, s.plan_deg * D2R, C), 'rgba(255,255,255,0.75)', a, [9, 7]);
      this.axisLine(this.T.s7, ink.blue, a, null);
      const bx = 150, by = 1135, bw = 690, ba = a * ramp(t, SC.s7 + 0.2, SC.s7 + 0.6), kk = easeInOut(ramp(t, SC.s7 + 0.3, SC.s7 + 1.4));
      x.save(); x.globalAlpha *= ba; x.fillStyle = 'rgba(255,255,255,0.14)'; x.beginPath(); x.roundRect(bx, by, bw, 34, 10); x.fill();
      x.fillStyle = ink.blue; x.beginPath(); x.roundRect(bx, by, bw * 0.42 * kk, 34, 10); x.fill(); x.restore();
      this.label(`${Math.round(SIMON.pct * kk)} %`, bx + bw * 0.42 * kk + 20, by + 30, 40, ink.blue, ba, 800, 1, 'left');
      this.label('план', bx + bw - 6, by - 14, 22, ink.sub, ba, 700, 1, 'right');
      this.label('Simon et al. 2014 · торк верхних резцов: средняя точность 42 %', 495, by + 92, 23, ink.text, ba, 700, 0.3);
      this.chip(`иллюстрация: ${SIMON.plan}° по плану → ~${SIMON.got}°`, { x: 495, y: by + 160 }, null, a * ramp(t, SC.s7 + 1.0, SC.s7 + 1.4), { size: 24, weight: 800, color: ink.blue });
      this.caption('ретроспективно · 30 пациентов · коронки на моделях, не корни · среднее, не прогноз · не формула гиперкоррекции', a, 1405);
    } else if (t < SC.s9) {                            // S08 staging
      const a = win(t, SC.s8 + 0.1, SC.s9, 0.25, 0.25), T = this.T[side], k = this.stage8(t), s8 = G.s08;
      this.axisLine(RT.id(), 'rgba(255,255,255,0.6)', a * 0.7); this.axisLine(T, ink.blue, a, null);
      this.pline(this.path((u) => RT.ap(this.tAt(side, u), this.I11), k, 32), ink.blue, 5, a);
      this.pline(this.path((u) => RT.ap(this.tAt(side, u), this.A11), k, 32), ink.green, 5, a);
      if (side !== 'A') {
        const ph = k < 0.5 ? 1 : 2, piv = side === 'B' ? (ph === 1 ? this.A11 : P3(s8.I1)) : (ph === 1 ? this.I11 : P3(s8.C));
        this.ring(this.proj(piv), ink.white, 10, a * (k > 0.01 && k < 0.999 ? 1 : 0));
        this.label(`этап ${ph} / 2`, cx, 1180, 24, ink.sub, a * (k > 0.01 ? 1 : 0), 700, 1);
      } else this.label('этап 1 / 1', cx, 1180, 24, ink.sub, a * (k > 0.01 ? 1 : 0), 700, 1);
      if (side === 'B') this.caption('одинаковый конечный результат · зуб — жёсткое тело · длина корня не меняется\nсхема · порядок — выбор планирования, не протокол', a, 1405);
    } else if (t < SC.s10) {                           // S09 retraction A / B, anchorage, overcorrection
      const L = side === 'L', a = win(t, SC.s9 + 0.1, SC.s10, 0.25, 0.25), T = this.T[11], s3 = G.s03, CR = RT.ap(T, P3(G.cr['11'].crm)), e1 = P3(s3.e1);
      this.axisLine(RT.id(), 'rgba(255,255,255,0.6)', a * 0.6); this.axisLine(T, L ? ink.red : ink.green, a, null);
      const fa = a * ramp(t, SC.s9 + 0.2, SC.s9 + 0.6), Fp = RT.ap(T, P3(s3.F.p));
      this.vec(Fp, V3(0, 0, -1), ink.blue, fa, 4.0, 9, 22);
      const ma = a * ramp(t, SC.s9 + 0.9, SC.s9 + 1.3);
      if (L) { this.arc3(CR, P3(s3.F.axis), e1, 5.5, 0.4, 0.4 + 1.2 * Math.PI, ink.red, 7, ma); this.chip('наклон + экструзия\nbowing effect', { x: cx, y: 1160 }, null, ma, { size: 20, color: ink.red }); }
      else { this.arc3(CR, P3(s3.couple.axis), e1, 5.5, 0.6, 0.6 + 1.2 * Math.PI, ink.green, 7, ma); this.chip('= LABIAL CROWN TORQUE', { x: cx, y: 1160 }, null, ma, { size: 19, weight: 800, color: ink.green }); }
      const an = a * ramp(t, CUE.opor - 0.4, CUE.opor + 0.2), p26 = RT.ap(this.T[26] || RT.id(), this.P[26].crown_c);
      this.vecOut(p26, V3(0, 0, 1), ink.orange, an, 3.6, 8, 20);
      this.chip(L ? 'потеря опоры' : 'опора под контролем', { x: cx, y: 1265 }, null, an, { size: 20, color: ink.orange });
      if (!L) {
        const oc = a * ramp(t, CUE.komp - 0.2, CUE.komp + 0.3);
        this.chip('OVERCORRECTION ≠\nUNIVERSAL PROTOCOL', { x: cx, y: 1060 }, null, oc, { size: 18, weight: 800, color: ink.orange });
        this.caption(t < CUE.komp ? 'схема · Cheng 2022 (FEA): без контроля торка — нёбный наклон резцов и bowing effect\nопора: реакция на боковые зубы · смещения демонстративны'
          : 'Liu 2022 (FEA): гиперкоррекция торка в модели давала палатальный торк корня и интрузию резцов\nвеличина — индивидуально · универсальных градусов нет', a, 1405);
      }
    } else if (t < SC.s11) {                           // S10 bone limits
      const s3 = G.s03, s10 = G.s10, a = win(t, SC.s10 + 0.1, SC.s11, 0.25, 0.25), ax = P3(s10.axis).normalize(), C = P3(s10.c), T = this.T.s10, e1 = P3(s3.e1);
      const px = Math.abs(this.proj(P3(s3.org)).x - this.proj(P3(s3.org).addScaledVector(e1, 1)).x);
      this.poly(s3.bone.map((v) => this.proj(P3(v))), 'rgba(220,206,180,0.08)', 'rgba(236,226,206,0.75)', Math.max(4, px * s3.cortex_mm), a);
      const Tp = RT.rot(ax, s10.plan_deg * D2R, C), pa = a * ramp(t, CUE.bolshe - 0.4, CUE.bolshe + 0.1);
      this.poly(s10.root.map((v) => this.proj(RT.ap(Tp, P3(v)))), null, ink.red, 2.5, pa, [8, 7]);
      this.poly(s10.root.map((v) => this.proj(RT.ap(T, P3(v)))), null, ink.green, 3, a);
      const k = easeInOut(ramp(t, CUE.bolshe - 0.2, CUE.luchshe + 0.4)), r = s10.stop_deg / s10.plan_deg;
      this.pline(this.path((u) => RT.ap(RT.rot(ax, s10.plan_deg * D2R * u, C), this.A11), 1, 24).slice(Math.floor(24 * r)), ink.red, 4, pa, [9, 7]);
      this.pline(this.path((u) => RT.ap(RT.rot(ax, s10.stop_deg * D2R * u, C), this.A11), k), ink.green, 5, a);
      const sa = a * ramp(t, CUE.luchshe, CUE.luchshe + 0.3), ap = this.proj(RT.ap(T, this.A11));
      if (sa > 0.01) { x.save(); x.globalAlpha *= sa; x.strokeStyle = ink.white; x.lineWidth = 6; x.lineCap = 'round'; x.beginPath(); x.moveTo(ap.x - 4, ap.y - 26); x.lineTo(ap.x - 4, ap.y + 26); x.stroke(); x.restore(); }
      this.chip('стоп до кортикальной\nпластинки', { x: 290, y: 1110 }, ap, sa, { size: 21, color: ink.green });
      this.chip('план «больше торка»', { x: 290, y: 870 }, this.proj(RT.ap(Tp, this.A11)), pa, { size: 20, color: ink.red });
      this.chip('сближение ≠ резорбция\n≠ дегисценция', { x: 720, y: 1110 }, null, a * ramp(t, CUE.l13 - 0.1, CUE.l13 + 0.3), { size: 20 });
      this.chip('кость ремоделируется', { x: 720, y: 1225 }, null, a * ramp(t, CUE.granic - 0.2, CUE.granic + 0.2), { size: 20 });
      this.chip('КЛКТ — по клиническим показаниям', { x: 495, y: 1310 }, null, a * ramp(t, CUE.kosti - 0.1, CUE.kosti + 0.3), { size: 21 });
      this.caption('схема · кость — условная оболочка, кортикальный слой — условная полоса\nграницы индивидуальны · d’Oliveira 2025 (SR) · Domingo-Clérigues 2019 (SR/MA)', a, 1405);
    } else if (t < SC.s12) {                           // S11 principles
      const s = PRINCIPLES.map((p) => win(t, p.at - 0.1, SC.s12, 0.2, 0.3)), cur = PRINCIPLES.findLastIndex((p) => t >= p.at - 0.1), T = this.T[11] || RT.id();
      const pos = [[290, 1100], [700, 1100], [290, 1215], [700, 1215], [495, 1325]];
      PRINCIPLES.forEach((p, i) => this.chip(`${p.k}\n${p.ru}`, { x: pos[i][0], y: pos[i][1] }, null, s[i], { size: 20, weight: 800, color: i === cur ? ink.blue : undefined }));
      const s3 = this.geo.s03, e1 = P3(s3.e1), CR = RT.ap(T, P3(this.geo.cr['11'].crm));
      if (cur === 0) { this.axisLine(T, ink.green, s[0]); this.glow(this.proj(RT.ap(T, this.A11)), ink.green, 28, s[0]); }
      if (cur === 1) { this.vec(RT.ap(T, P3(s3.F.p)), V3(0, 0, -1), ink.blue, s[1], 4.0, 9, 22); this.arc3(CR, P3(s3.couple.axis), e1, 5.5, 0.6, 0.6 + 1.2 * Math.PI, ink.green, 7, s[1]); }
      if (cur === 3) this.vecOut(this.P[26].crown_c, V3(0, 0, 1), ink.orange, s[3], 3.6, 8, 20);
      this.caption('алгоритм мышления, не протокол · схема', win(t, SC.s11 + 0.3, SC.s12, 0.3, 0.3), 1405);
    } else {                                           // S12 open loop
      const a = win(t, SC.s12 + 0.4, OUTRO_T0, 0.4, 0.3);
      this.chip('17 → 16 → 15', { x: 495, y: 1270 }, null, a * ramp(t, CUE.dist, CUE.dist + 0.4), { size: 28, weight: 800, color: ink.blue });
      this.caption('схема · следующий эпизод · другой клинический случай', a, 1400);
    }
  }
  tAt(side, u) {   // S08 pose at stage fraction u (0..1)
    const s8 = this.geo.s08, al = s8.alpha_deg * D2R, KR = this.KR, I1 = VA(s8.I1), C8 = VA(s8.C);
    if (side === 'A') return RT.tr(VA(s8.T).multiplyScalar(easeInOut(u)));
    const u1 = easeInOut(clamp01(2 * u)), u2 = easeInOut(clamp01(2 * u - 1));
    if (side === 'B') return RT.mul(RT.rot(KR, al * u2, I1), RT.rot(KR, -al * u1, this.A11));
    return RT.mul(RT.rot(KR, -al * u2, C8), RT.rot(KR, al * u1, this.I11));
  }


  // ---------- cover (1080×1920) -------------------------------------------------------------------------------------
  renderCover() {
    const x = this.ctx, I = this.I, ink = INK.g, r = this.renderer; this.ink = ink;
    const L11 = this.I11.clone().lerp(this.A11, 0.5), k = orbit(0, L11.clone().add(V3(0, 0, -5)).toArray(), 90, 0, 175);
    const st = (s) => { this.update(SC.s2 - 0.4, s); if (s === 'R') { this.show(I, 'pr_11'); this.rig(I.parts.pr_11, this.T[11]); I.parts.pr_11.material.emissiveIntensity = 0.7; } };
    this.viewDY = -150; this.scene.background = this.bg.g;
    r.setScissorTest(true);
    ['L', 'R'].forEach((s, i) => { r.setViewport(i * W / 2, 0, W / 2, H); r.setScissor(i * W / 2, 0, W / 2, H); st(s); this.setCam(k, s); r.render(this.scene, this.camera); });
    r.setScissorTest(false); r.setViewport(0, 0, W, H);
    x.clearRect(0, 0, W, H); x.drawImage(r.domElement, 0, 0, W, H);
    const g = x.createLinearGradient(0, 0, 0, 760); g.addColorStop(0, 'rgba(2,6,13,0.94)'); g.addColorStop(0.7, 'rgba(2,6,13,0.6)'); g.addColorStop(1, 'rgba(2,6,13,0)');
    x.fillStyle = g; x.fillRect(0, 0, W, 760);
    const s3 = this.geo.s03, e1 = VA(s3.e1);
    ['L', 'R'].forEach((s) => { st(s); this.setCam(k, s); const T = this.T[11], CR = RT.ap(T, VA(this.geo.cr['11'].crm)), col = s === 'L' ? ink.red : ink.green;
      this.axisLine(RT.id(), 'rgba(255,255,255,0.7)', 0.8); this.axisLine(T, col, 1, null);
      this.arc3(CR, VA(s === 'L' ? s3.F.axis : s3.couple.axis), e1, 6, 0.5, 0.5 + 1.2 * Math.PI, col, 8, 1);
      this.glow(this.proj(RT.ap(T, this.A11)), col, 30, 0.9); });
    this.vp = { x0: 0, w: W }; this.setCam(k);
    x.save(); x.fillStyle = 'rgba(255,255,255,0.45)'; x.fillRect(W / 2 - 1.5, 640, 3, 900); x.restore();
    this.label('A · НАКЛОН', W / 4, 700, 34, ink.red, 1, 800, 2); this.label('B · КОНТРОЛЬ КОРНЯ', 3 * W / 4, 700, 30, ink.green, 1, 800, 2);
    this.drawTop(1);
    this.label('А ГДЕ КОРЕНЬ?', 540, 380, fitFontPx(x, 'А ГДЕ КОРЕНЬ?', 104, (q) => `800 ${q}px ${F}`, 3, 960), ink.text, 1, 800, 3);
    this.label('TORQUE', 540, 520, 124, ink.blue, 1, 800, 10);
    const g2 = x.createLinearGradient(0, 1560, 0, 1920); g2.addColorStop(0, 'rgba(2,6,13,0)'); g2.addColorStop(0.5, 'rgba(2,6,13,0.75)'); g2.addColorStop(1, 'rgba(2,6,13,0.9)');
    x.fillStyle = g2; x.fillRect(0, 1560, W, 360);
    this.label('схема · одинаковые коронки, разные корни', 540, 1625, 24, ink.sub, 1, 600, 1);
    this.label('ALIGNER SCIENCE · 08/10', 540, 1690, 40, ink.text, 1, 700, 6);
    { x.save(); x.translate(45, 0); this.bar(1722, 8, 1); x.restore(); }
    return this.grab('image/jpeg', 0.95);
  }


  toSkin(m) { const g = m.geometry, c = g.getAttribute('color'); if (c) { g.setAttribute('skin', c); g.deleteAttribute('color'); } }
  skin(mat, I) {   // vertex follows mix(offset[A], offset[B], wB) * follow; fragments inside the button cut-outs are discarded
    const prev = mat.onBeforeCompile, u = { uOff: { value: I.off }, uCut: { value: I.cut } };
    mat.onBeforeCompile = (s, r) => {
      if (prev) prev.call(mat, s, r);
      Object.assign(s.uniforms, u);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 skin; uniform vec3 uOff[28]; varying vec3 vWp;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\n{ int iA = int(skin.r * 255.0 / 8.0 + 0.5); int iB = int(skin.g * 255.0 / 8.0 + 0.5);\n  transformed += skin.a * mix(uOff[iA], uOff[iB], skin.b); vWp = (modelMatrix * vec4(transformed, 1.0)).xyz; }');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec4 uCut[4]; varying vec3 vWp;')
        .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nfor (int i = 0; i < 4; i++) { if (uCut[i].w > 0.0 && distance(vWp, uCut[i].xyz) < uCut[i].w) discard; }');
    };
    mat.customProgramCacheKey = () => 'skin4-' + mat.type + (mat.userData.u && mat.userData.u.uSign ? mat.userData.u.uSign.value : 0);
    return mat;
  }
  setOff(I, n, v) { const k = IDX.indexOf(n); I.off[k].copy(v); I.teeth[n].position.copy(v); if (I.plugs[n]) I.plugs[n].position.copy(v); }
  tint(I, n, col, a) { const m = I.mats[n]; if (a <= 0.005) return; m.emissive.set(col); m.emissiveIntensity = Math.max(m.emissiveIntensity, a); }
  al(I, key, v) { const m = I[key]; m.material.userData.u.uOp.value = v; m.visible = v > 0.01; }
  jaw(I, up, lo) {
    for (const n of IDX) { const v = n < 30 ? up : lo; I.teeth[n].visible = v; if (I.plugs[n]) I.plugs[n].visible = v; }
    I.gingU.visible = up; I.gingL.visible = lo;
  }
  gum(I, a) { I.gU.userData.u.uOpacity.value = a; I.gL.userData.u.uOpacity.value = a; }
  show(I, k, a = 1) {   // part visibility with fade (transparent parts) / pop (opaque parts at a > 0.5)
    const m = I.parts[k]; if (!m || a <= 0.01) return; m.visible = true;
    if (m.material.transparent) m.material.opacity = m.material.userData.op0 * a; else m.visible = a > 0.5;
  }
  enamel(c = '#efe5d6') {
    return new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.3, clearcoat: 0.75, clearcoatRoughness: 0.16, sheen: 0.35,
      sheenColor: new THREE.Color('#fff4e2'), sheenRoughness: 0.5, specularIntensity: 0.85, ior: 1.62, envMap: this.env, envMapIntensity: 0.9 });
  }
  composite() {   // tooth-coloured composite: cooler and glossier than enamel, never metallic; emissive = highlight only
    // natural composite shade (A2-like): a touch warmer and more polished than enamel; emissive = neutral attention glint only
    return new THREE.MeshPhysicalMaterial({ color: '#f3e6cc', roughness: 0.2, clearcoat: 0.95, clearcoatRoughness: 0.08, specularIntensity: 0.7,
      ior: 1.52, envMap: this.env, envMapIntensity: 0.8, emissive: new THREE.Color('#806c4c'), emissiveIntensity: 0 });
  }
  fadeAbove(mat, y0, y1) {   // lab: root faded out above the CEJ (clinical mode: no roots, no apices); tooth-frame y
    mat.transparent = true;
    const u = { uF: { value: new THREE.Vector2(y0, y1) }, uOp: { value: 1 } }; mat.userData.u = u;
    mat.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, u);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vLY;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLY = position.y;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vLY; uniform vec2 uF; uniform float uOp;')
        .replace('#include <opaque_fragment>', 'diffuseColor.a *= uOp * (1.0 - smoothstep(uF.x, uF.y, vLY));\nif (diffuseColor.a < 0.03) discard;\n#include <opaque_fragment>');
    };
    return mat;
  }
  gingiva(sign) {   // flat Dental Scope cut faded with a height gradient
    const m = new THREE.MeshPhysicalMaterial({ color: '#c06a6c', roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.3,
      sheen: 0.6, sheenColor: new THREE.Color('#ffb4ac'), envMap: this.env, envMapIntensity: 0.7, transparent: true });
    m.userData.u = { uFade: { value: new THREE.Vector2(10, 14) }, uSign: { value: sign }, uOpacity: { value: 1 } };
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, m.userData.u);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vH;')
        .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvH = transformed.y;   // object space: the fade follows the instance (split screen)');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vH; uniform vec2 uFade; uniform float uSign; uniform float uOpacity;')
        .replace('#include <alphahash_fragment>', 'diffuseColor.a *= uOpacity * (1.0 - smoothstep(uFade.x, uFade.y, vH * uSign));\n#include <alphahash_fragment>');
    };
    return m;
  }
  polymer() {   // EP01 aligner material: thin, slightly frosted, fresnel-bright edges
    const m = new THREE.MeshPhysicalMaterial({ color: '#eef5ff', metalness: 0, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.12,
      specularIntensity: 0.6, envMap: this.env, envMapIntensity: 0.45, transparent: true, opacity: 1, depthWrite: false, side: THREE.FrontSide });
    m.userData.u = { uOp: { value: 1 } };
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, m.userData.u);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uOp;')
        .replace('#include <opaque_fragment>', `float fr = pow(1.0 - abs(dot(normalize(vViewPosition), normal)), 2.2);
          outgoingLight = mix(outgoingLight, vec3(0.92, 0.96, 1.0), 0.35 * fr);
          diffuseColor.a = uOp * (0.14 + 0.42 * fr);
          #include <opaque_fragment>`);
    };
    return m;
  }
  ghostMat() {
    return new THREE.MeshPhysicalMaterial({ color: '#bfd9f2', emissive: '#6fa8e0', emissiveIntensity: 0.35, roughness: 0.4,
      transparent: true, opacity: 0, depthWrite: false, envMap: this.env });
  }
  wp(v) { return this.proj(v); }
  arrow(a, b, col, w = 10, alpha = 1, head = 30) {
    const x = this.ctx, dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy); if (L < 2 || alpha <= 0.01) return;
    head = Math.min(head, L * 0.45);
    const ux = dx / L, uy = dy / L, hb = { x: b.x - ux * head, y: b.y - uy * head };
    x.save(); x.globalAlpha *= alpha; x.strokeStyle = col; x.fillStyle = col; x.lineWidth = w; x.lineCap = 'round';
    x.shadowColor = this.pearl ? 'rgba(0,0,0,0.18)' : 'rgba(0,0,0,0.65)'; x.shadowBlur = 10;
    x.beginPath(); x.moveTo(a.x, a.y); x.lineTo(hb.x, hb.y); x.stroke();
    x.beginPath(); x.moveTo(b.x, b.y); x.lineTo(hb.x - uy * head * 0.55, hb.y + ux * head * 0.55); x.lineTo(hb.x + uy * head * 0.55, hb.y - ux * head * 0.55); x.closePath(); x.fill();
    x.restore();
  }
  arc(c, r, a0, a1, col, w = 8, alpha = 1) {   // arrow-headed arc from angle a0 to a1 (radians, screen)
    const x = this.ctx; if (alpha <= 0.01 || Math.abs(a1 - a0) < 0.02) return;
    x.save(); x.globalAlpha *= alpha; x.strokeStyle = col; x.fillStyle = col; x.lineWidth = w; x.lineCap = 'round';
    x.shadowColor = this.pearl ? 'rgba(0,0,0,0.15)' : 'rgba(0,0,0,0.6)'; x.shadowBlur = 8;
    const s = Math.sign(a1 - a0), hd = 0.32 * s;
    x.beginPath(); x.arc(c.x, c.y, r, a0, a1 - hd, s < 0); x.stroke();
    const e = { x: c.x + r * Math.cos(a1), y: c.y + r * Math.sin(a1) }, b = a1 - hd * 1.2;
    const bx = { x: c.x + r * Math.cos(b), y: c.y + r * Math.sin(b) }, nx = Math.cos(b), ny = Math.sin(b);
    x.beginPath(); x.moveTo(e.x, e.y); x.lineTo(bx.x + nx * w * 1.8, bx.y + ny * w * 1.8); x.lineTo(bx.x - nx * w * 1.8, bx.y - ny * w * 1.8); x.closePath(); x.fill();
    x.restore();
  }
  dashed(a, b, col, w = 4, alpha = 1, dash = [14, 12]) {
    const x = this.ctx; if (alpha <= 0.01) return;
    x.save(); x.globalAlpha *= alpha; x.strokeStyle = col; x.lineWidth = w; x.setLineDash(dash); x.lineCap = 'round';
    x.beginPath(); x.moveTo(a.x, a.y); x.lineTo(b.x, b.y); x.stroke(); x.restore();
  }
  poly(pts, fill, stroke, w = 3, alpha = 1, dash = null) {
    const x = this.ctx; if (alpha <= 0.01 || pts.length < 3) return;
    x.save(); x.globalAlpha *= alpha; x.lineJoin = 'round'; if (dash) x.setLineDash(dash);
    x.beginPath(); x.moveTo(pts[0].x, pts[0].y); for (const p of pts.slice(1)) x.lineTo(p.x, p.y); x.closePath();
    if (fill) { x.fillStyle = fill; x.fill(); } if (stroke) { x.strokeStyle = stroke; x.lineWidth = w; x.stroke(); } x.restore();
  }
  dot(p, col, r = 9, alpha = 1, ring = false) {
    const x = this.ctx; if (alpha <= 0.01) return;
    x.save(); x.globalAlpha *= alpha; x.fillStyle = col; x.strokeStyle = col; x.lineWidth = 4;
    x.beginPath(); x.arc(p.x, p.y, r, 0, Math.PI * 2); ring ? x.stroke() : x.fill(); x.restore();
  }
  chip(text, at, anchor, alpha = 1, opt = {}) {   // label pill; leader to anchor (screen points)
    if (alpha <= 0.01) return; const x = this.ctx, ink = this.ink, fs = opt.size || 30;
    x.save(); x.globalAlpha *= alpha; x.font = `${opt.weight || 600} ${fs}px ${F}`; if ('letterSpacing' in x) x.letterSpacing = '0.5px';
    const lines = text.split('\n'), w = Math.max(...lines.map((l) => x.measureText(l).width)) + 40, h = lines.length * (fs + 10) + 22;
    const bx = Math.min(Math.max(at.x - w / 2, 60), W - 150 - w), by = at.y - h / 2;
    if (anchor) {
      x.strokeStyle = opt.color || ink.chipLine.replace(/0\.2[58]\)/, '0.7)'); x.lineWidth = 2.5;
      x.beginPath(); x.moveTo(Math.min(Math.max(anchor.x, bx + 20), bx + w - 20), anchor.y < by ? by : by + h); x.lineTo(anchor.x, anchor.y); x.stroke();
      this.dot(anchor, opt.color || ink.text, 6);
    }
    x.fillStyle = ink.chip; x.strokeStyle = opt.color || ink.chipLine; x.lineWidth = 2;
    x.beginPath(); x.roundRect(bx, by, w, h, h / 2 > 30 ? 22 : h / 2); x.fill(); x.stroke();
    x.fillStyle = opt.color || ink.text; x.textAlign = 'center'; x.textBaseline = 'middle';
    lines.forEach((l, i) => x.fillText(l, bx + w / 2, by + 11 + (fs + 10) * (i + 0.5)));
    x.restore();
  }
  label(text, px, py, size, col, alpha = 1, weight = 800, track = 2, align = 'center') {
    if (alpha <= 0.01) return; const x = this.ctx;
    x.save(); x.globalAlpha *= alpha; x.font = `${weight} ${size}px ${F}`; if ('letterSpacing' in x) x.letterSpacing = `${track}px`;
    x.textAlign = align; x.textBaseline = 'alphabetic'; x.fillStyle = col;
    x.shadowColor = this.pearl ? 'rgba(255,255,255,0)' : 'rgba(0,0,0,0.85)'; x.shadowBlur = this.pearl ? 0 : 12;
    x.fillText(text, px, py); x.restore();
  }
  caption(text, a, y = 1372) {   // level / schematic note: one or two lines above the keyword row
    if (a <= 0.01) return; const ls = text.split('\n');
    ls.forEach((l, i) => this.label(l, 495, y - (ls.length - 1 - i) * 34, fitFontPx(this.ctx, l, 25, (q) => `600 ${q}px ${F}`, 1.5, 900), this.ink.sub, a, 600, 1.5));
  }   // level / schematic note
  drawTop(a) {
    if (a <= 0.003) return; const x = this.ctx;
    x.save(); x.font = TOP.font; x.textAlign = 'center'; if ('letterSpacing' in x) x.letterSpacing = `${TOP.spacing}px`;
    x.globalAlpha = a; x.shadowColor = this.pearl ? 'rgba(0,0,0,0)' : 'rgba(0,0,0,0.85)'; x.shadowBlur = 10; x.fillStyle = this.ink.top;
    x.fillText(TOP.text, W / 2 + TOP.spacing / 2, TOP.baseline); x.restore();
  }
  drawKeywords(t) {
    const x = this.ctx;
    for (const k of KEYWORDS) {
      const s = keywordState(k, t); if (!s || s.alpha <= 0.003) continue;
      const px = fitFontPx(x, k.text, Math.round(k.size * s.scale), (p) => `800 ${p}px ${F}`, s.tracking, 820);
      x.save(); x.globalAlpha *= s.alpha; x.font = `800 ${px}px ${F}`;
      if ('letterSpacing' in x) x.letterSpacing = `${s.tracking}px`;
      x.textAlign = 'center'; x.fillStyle = this.ink[k.color] || this.ink.text;
      x.shadowColor = this.pearl ? 'rgba(255,255,255,0.6)' : 'rgba(0,0,0,0.9)'; x.shadowBlur = 14;
      x.fillText(k.text, 495 + k.dir[0] * s.drift, 1500 + k.row * 112 + k.dir[1] * s.drift); x.restore();
    }
  }
  glow(p, col, r, a) {   // conditional contact zone: soft radial falloff
    if (a <= 0.01) return; const x = this.ctx; x.save(); x.globalAlpha *= a;
    const g = x.createRadialGradient(p.x, p.y, 0, p.x, p.y, r); g.addColorStop(0, col); g.addColorStop(0.55, col + '99'); g.addColorStop(1, col + '00');
    x.fillStyle = g; x.beginPath(); x.ellipse(p.x, p.y, r, r * 0.8, 0, 0, Math.PI * 2); x.fill(); x.restore();
  }
  veil(a) { if (a <= 0.01) return; const x = this.ctx; x.save(); x.fillStyle = this.ink.veil + (0.8 * a) + ')'; x.fillRect(0, 0, W, H); x.restore(); }
  bar(y, lit, a, pulse = 0) {
    const x = this.ctx, n = 10, w = 52, g = 12, x0 = 495 - (n * w + (n - 1) * g) / 2;
    x.save(); x.globalAlpha *= a;
    for (let i = 0; i < n; i++) {
      x.fillStyle = i < lit ? this.ink.blue : 'rgba(255,255,255,0.22)';
      if (i === lit - 1 && pulse) x.globalAlpha = a * (0.6 + 0.4 * Math.sin(pulse * 7));
      x.beginPath(); x.roundRect(x0 + i * (w + g), y, w, 8, 4); x.fill(); x.globalAlpha = a;
    }
    x.restore();
  }
  title2l(a, l1, l2, c1, c2, y = 318, s1 = 72, s2 = 80) {
    if (a <= 0.01) return;
    this.label(l1, 495, y, fitFontPx(this.ctx, l1, s1, (q) => `800 ${q}px ${F}`, 3, 900), c1, a, 800, 3);
    this.label(l2, 495, y + s2 + 6, fitFontPx(this.ctx, l2, s2, (q) => `800 ${q}px ${F}`, 3, 900), c2, a, 800, 3);
  }
  arc3(c, ax, ref, r, a0, a1, col, w = 7, alpha = 1, head = true) {   // arc about axis ax (right-hand), from ref, angles in rad
    if (alpha <= 0.01 || Math.abs(a1 - a0) < 0.01) return;
    const u = ref.clone().sub(ax.clone().multiplyScalar(ref.dot(ax))).normalize(), v = ax.clone().cross(u), N = 48, pts = [];
    for (let i = 0; i <= N; i++) { const a = a0 + (a1 - a0) * i / N; pts.push(this.proj(c.clone().addScaledVector(u, r * Math.cos(a)).addScaledVector(v, r * Math.sin(a)))); }
    const x = this.ctx; x.save(); x.globalAlpha *= alpha; x.strokeStyle = col; x.fillStyle = col; x.lineWidth = w; x.lineCap = 'round';
    x.shadowColor = 'rgba(0,0,0,0.6)'; x.shadowBlur = 8;
    x.beginPath(); x.moveTo(pts[0].x, pts[0].y); for (const p of pts.slice(1, head ? -4 : undefined)) x.lineTo(p.x, p.y); x.stroke();
    if (head) { const e = pts[N], b = pts[N - 5], dx = e.x - b.x, dy = e.y - b.y, L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L, hl = Math.max(18, w * 3.2);
      x.beginPath(); x.moveTo(e.x + ux * 4, e.y + uy * 4); x.lineTo(e.x - ux * hl - uy * hl * 0.6, e.y - uy * hl + ux * hl * 0.6); x.lineTo(e.x - ux * hl + uy * hl * 0.6, e.y - uy * hl - ux * hl * 0.6); x.closePath(); x.fill(); }
    x.restore();
  }
  axisMark(c, ax, a, col = '#ffffff') {   // long axis: dashed line + centre dot
    if (a <= 0.01) return;
    this.dashed(this.proj(c.clone().addScaledVector(ax, -4)), this.proj(c.clone().addScaledVector(ax, 10)), col, 3, a * 0.8, [8, 7]);
    this.dot(this.proj(c), col, 8, a); this.dot(this.proj(c), 'rgba(0,0,0,0.6)', 3, a);
  }
  force(p, f, col, a, len = 3.6, w = 9) {   // force on the tooth: arrow ending at the contact point
    if (a <= 0.01) return null; const q0 = this.proj(p.clone().addScaledVector(f, -len)), q1 = this.proj(p);
    this.glow(q1, col, 22, a * 0.7); this.arrow(q0, q1, col, w, a, 24); return { q0, q1 };
  }
  loa(p, f, a, col = 'rgba(255,255,255,0.85)', ext = 7) { if (a > 0.01) this.dashed(this.proj(p.clone().addScaledVector(f, -ext)), this.proj(p.clone().addScaledVector(f, ext)), col, 3, a, [10, 8]); }
  lever(org, p, f, a, col) {   // perpendicular from the axis point to the line of action
    const foot = p.clone().addScaledVector(f, org.clone().sub(p).dot(f));
    if (a > 0.01) { const q0 = this.proj(org), q1 = this.proj(foot); const x = this.ctx; x.save(); x.globalAlpha *= a; x.strokeStyle = col || this.ink.orange; x.lineWidth = 6; x.lineCap = 'round';
      x.shadowColor = 'rgba(0,0,0,0.6)'; x.shadowBlur = 6; x.beginPath(); x.moveTo(q0.x, q0.y); x.lineTo(q1.x, q1.y); x.stroke(); x.restore(); this.dot(q1, col || this.ink.orange, 6, a); }
    return foot;
  }
  loop(pts, col, a, w = 3, dash = null) { if (a > 0.01) this.poly(pts.map((v) => this.proj(VA(v))), null, col, w, a, dash); }
  grab(mime = 'image/jpeg', q = 0.92) { return this.out.toDataURL(mime, q); }

}
