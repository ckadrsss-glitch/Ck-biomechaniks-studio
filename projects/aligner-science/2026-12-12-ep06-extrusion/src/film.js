// ALIGNER SCIENCE · 06/10 — EXTRUSION. Deterministic Three.js film (window.CK).
// One 3D stage: Dental Scope dentition (scripts/ep06_geometry.py -> /outputs/ep06/assets). Gingiva and aligners follow
// the teeth through a per-vertex skin. 12 is shown 1.0 mm apical of its planned position (the aligner = plan); 1.25 mm in
// the off-tracking scene. Parts: three horizontal attachments on 12 (H / HIB / HGB, schematic after the Groody 2023
// design names), pocket shells, whole 12 + schematic bone (root control), retention attachments 11 / 13 (optional),
// labial + palatal buttons and a latex ring over the incisal edge of the aligner (bootstrap, Wang 2025 Fig. 10a),
// aligner with windows open to the gingiva. Split screens = scissor viewports of the same stage and camera.
// 2D overlay = sections, contact normals, forces, lever arm, moment, reactions projected from 3D (geometry.json).
// ILLUSTRATIVE / STATICS signs only: no magnitudes, no grams, no FEM. Science: docs/evidence.md.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { BRAND, backgroundCanvas, drawOutro } from '/legacy/ck-biomechanics-3d/ck-core/web/brand.js';
import { TOP } from '/legacy/ck-biomechanics-3d/ck-core/web/caption.js';
import { keywordState, fitFontPx } from '/legacy/ck-biomechanics-3d/ck-core/web/kinetic.js';
import { DURATION, FPS, OUTRO_T0, KEYWORDS, PRINCIPLES, GROODY, CUE, SC, clamp01, smooth, easeInOut, easeOut, lerp, ramp, win } from './timeline.js';

const W = BRAND.width, H = BRAND.height, F = 'Montserrat, sans-serif';
const A = '/outputs/ep06/assets/';
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const VA = (a) => new THREE.Vector3(a[0], a[1], a[2]);
const D2R = Math.PI / 180;
const IDX = [11, 12, 13, 14, 15, 16, 17, 21, 22, 23, 24, 25, 26, 27, 31, 32, 33, 34, 35, 36, 37, 41, 42, 43, 44, 45, 46, 47];
const INK = {   // legacy semantics; blue = active, orange = reaction / anchorage / lever arm, red = risk, green = control
  g: { text: '#ffffff', sub: 'rgba(235,242,255,0.78)', blue: '#4AA3FF', red: '#E56B52', orange: '#FF9A3C', green: '#5ED39A', white: '#ffffff', chip: 'rgba(6,16,31,0.74)',
    chipLine: 'rgba(255,255,255,0.28)', top: '#eef2f7', veil: 'rgba(7,12,22,' },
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
    this.ctx = this.out.getContext('2d'); this.vp = { x0: 0, w: W }; this.E = 0;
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
    this.ax12 = this.P[12].apical.clone().normalize(); this.bu12 = this.P[12].buccal.clone().normalize();
    const sc = geo.section; this.SE = { org: VA(sc.org), e1: VA(sc.e1), e2: VA(sc.e2) };
    this.mdir = VA(geo.elastic.plane_n).normalize();
    this.latex = new THREE.MeshPhysicalMaterial({ color: '#d9b47c', roughness: 0.6, metalness: 0, sheen: 0.5, sheenRoughness: 0.6, sheenColor: new THREE.Color('#fff1d6'),
      envMap: this.env, envMapIntensity: 0.5, transparent: true, opacity: 0.9, transmission: 0.15, thickness: 0.4, emissive: new THREE.Color('#4a3216'), emissiveIntensity: 0.3 });
    this.I = this.makeInst(byName(a0), byName(l0), byName(p0));
    this.band = new THREE.Mesh(new THREE.BufferGeometry(), this.latex); this.band.castShadow = true; this.band.visible = false; this.I.group.add(this.band);
    this.torus = new THREE.Mesh(new THREE.TorusGeometry(geo.elastic.r_lumen0 + geo.elastic.r_tube0, geo.elastic.r_tube0, 20, 64), this.latex); this.torus.visible = false; this.I.group.add(this.torus);
    this.secPlane = new THREE.Plane(this.mdir.clone().negate(), this.mdir.dot(this.SE.org));
    this.lights(S);
    const CY = 'КАК ЭКСТРУДИРОВАТЬ ЗУБ? абвгдежзийклмнопрстуфхцчшщъыьэюя ABC 0123 →≠°·%';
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
    for (const [k, key] of [['aligner_U', 'alU'], ['aligner_L', 'alL'], ['aligner_U_win', 'alW']]) {
      const m = AL[k]; this.toSkin(m); m.material = this.skin(this.polymer(), I); m.renderOrder = 5; m.castShadow = false; g.add(m); I[key] = m;
    }
    const metal = () => new THREE.MeshPhysicalMaterial({ color: '#c9cfd7', metalness: 1, roughness: 0.24, clearcoat: 0.4, envMap: this.env, envMapIntensity: 1.25 });
    const shellMat = new THREE.MeshPhysicalMaterial({ color: '#eef5ff', roughness: 0.2, clearcoat: 1, envMap: this.env, envMapIntensity: 0.5, transparent: true, opacity: 0.3, depthWrite: false, side: THREE.DoubleSide });
    const hi = (c) => new THREE.MeshPhysicalMaterial({ color: c, emissive: c, emissiveIntensity: 0.9, roughness: 0.4, transparent: true, opacity: 0.85, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
    const glass = new THREE.MeshPhysicalMaterial({ color: '#cfe0f5', roughness: 0.35, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide, envMap: this.env, envMapIntensity: 0.4 });
    I.parts = {};
    for (const [k, m] of Object.entries(PR)) {
      m.material = k.startsWith('button') ? metal() : (k.startsWith('pocket') || k === 'shell_12') ? shellMat.clone() : k.startsWith('work') ? hi('#4AA3FF')
        : k === 'bone_ant' ? glass : k === 'root12' ? this.fadeAbove(this.enamel(), 99, 100) : this.composite();
      if (k.startsWith('pocket') || k === 'shell_12') m.renderOrder = 6; if (k.startsWith('work')) m.renderOrder = 7; if (k === 'bone_ant') m.renderOrder = 8;
      m.castShadow = !(k.startsWith('pocket') || k === 'shell_12' || k.startsWith('work') || k === 'bone_ant'); m.visible = false; g.add(m); I.parts[k] = m;
    }
    I.ghost = new THREE.Mesh(M.tooth_12.geometry, this.ghostMat()); I.ghost.renderOrder = 4; I.ghost.visible = false; g.add(I.ghost);
    return I;
  }

  // ---------- state helpers -------------------------------------------------------------------------------------
  resetInst(I) {
    for (const n of IDX) { this.setOff(I, n, V3(0, 0, 0)); I.mats[n].emissiveIntensity = 0; I.mats[n].clippingPlanes = []; }
    for (const c of I.cut) c.set(0, 0, 0, 0);
    for (const m of Object.values(I.parts)) { m.visible = false; m.position.set(0, 0, 0); m.quaternion.identity(); m.scale.setScalar(1); if (m.material.userData.op0 === undefined) m.material.userData.op0 = m.material.opacity; m.material.opacity = m.material.userData.op0; m.material.clippingPlanes = []; if (m.material.emissiveIntensity !== undefined && m.material.userData.ei0 === undefined) m.material.userData.ei0 = m.material.emissiveIntensity; if (m.material.userData.ei0 !== undefined) m.material.emissiveIntensity = m.material.userData.ei0; }
    I.ghost.visible = false; I.ghost.position.set(0, 0, 0);
    I.gU.userData.u.uOpacity.value = 1; I.gL.userData.u.uOpacity.value = 1;
    for (const k of ['alU', 'alL', 'alW']) { I[k].position.set(0, 0, 0); I[k].visible = false; I[k].material.clippingPlanes = []; }
    I.group.visible = true; this.band.visible = false; this.torus.visible = false; this.E = 0;
    const rm = I.parts.root12.material.userData.u; if (rm) { rm.uF.value.set(99, 100); rm.uOp.value = 1; }
  }
  ext(I, e) {   // 12 (and everything bonded to it) e mm apical of its planned position (e = remaining extrusion)
    this.E = e; const o = this.ax12.clone().multiplyScalar(e); this.setOff(I, 12, o);
    for (const k of ['att_H', 'att_HIB', 'att_HGB', 'work_H', 'work_HIB', 'work_HGB', 'button_L', 'button_P', 'root12']) I.parts[k].position.copy(o);
  }
  off() { return this.ax12.clone().multiplyScalar(this.E); }
  ghost(I, a) { if (a <= 0.01) return; I.ghost.visible = true; I.ghost.material.opacity = 0.42 * a; }
  lab(I, rootFade = true) {   // isolated 12 (lab view): whole tooth, root faded above the CEJ, no gingiva / neighbours
    this.jaw(I, false, false); this.show(I, 'root12'); const u = I.parts.root12.material.userData.u, cy = this.P[12].cej.y + this.E;
    if (rootFade) u.uF.value.set(cy + 0.5, cy + 4.5); else u.uF.value.set(99, 100);
  }
  aligner12(I, att, a, clip = true) {   // local aligner around 12 at the planned position (pocket shell + attachment bump), sectioned
    for (const k of ['shell_12', ...(att ? [`pocket_${att}`] : [])]) { this.show(I, k, a); if (clip) I.parts[k].material.clippingPlanes = [this.secPlane]; }
  }
  latexRing(I, P, S, e) {   // closed elastic ring: two strands along the centre line P (array), spread S, wrapped around both ends
    const G = this.geo.elastic, N = P.length, T = [], d = [0];
    for (let i = 0; i < N; i++) T.push(P[Math.min(N - 1, i + 1)].clone().sub(P[Math.max(0, i - 1)]).normalize());
    for (let i = 1; i < N; i++) d.push(d[i - 1] + P[i].distanceTo(P[i - 1]));
    const Lt = d[N - 1], rw = this.geo.buttons.dims.neck_r + G.r_tube;
    const hw = d.map((x) => G.spread + (rw - G.spread) * (Math.exp(-x / 1.1) + Math.exp(-(Lt - x) / 1.1)));
    const Ap = P.map((p, i) => p.clone().addScaledVector(S, hw[i])), Bp = P.map((p, i) => p.clone().addScaledVector(S, -hw[i]));
    const wrap = (c, tv, r, sgn) => { const o = []; for (let j = 1; j < 12; j++) { const th = Math.PI * j / 12; o.push(c.clone().addScaledVector(S, sgn * r * Math.cos(th)).addScaledVector(tv, sgn * r * Math.sin(th))); } return o; };
    const pts = [...Ap, ...wrap(P[N - 1], T[N - 1], hw[N - 1], 1), ...Bp.reverse(), ...wrap(P[0], T[0], hw[0], -1)];
    const perim0 = 2 * Math.PI * (G.r_lumen0 + G.r_tube0), perim = 2 * Lt + Math.PI * (hw[0] + hw[N - 1]);
    const r = Math.max(G.r_tube * 0.85, G.r_tube0 * Math.sqrt(Math.min(1, perim0 / perim)));
    this.band.geometry.dispose(); this.band.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true, 'catmullrom', 0.5), 300, r, 12, true); this.band.visible = true;
    return { r, stretch: perim / perim0 };
  }
  neck(s) { const b = this.geo.buttons[s]; return VA(b.neck).add(this.off()); }
  elasticPath(e) {   // full path at the current extrusion state: necks follow the tooth, the middle follows the aligner (plan)
    const P = this.geo.elastic.path.map(VA); P[0] = this.neck('L'); P[P.length - 1] = this.neck('P');
    return P;
  }
  elastic(I, t) {   // S08 install: appear (unstretched) -> on the labial neck -> stretched over the incisal edge -> on the palatal neck
    const T = this.tEl, P = this.elasticPath(this.E), N = P.length, S = this.mdir, nL = VA(this.geo.buttons.L.n);
    if (t < T.appear) return 'none';
    const hold = this.neck('L').addScaledVector(nL, 4.2).addScaledVector(this.ax12, -2.5);
    if (t < T.hook) {   // free ring, facing the camera, drifting toward the labial button
      const k = easeInOut(ramp(t, T.appear, T.hook)), sc = Math.min(1, ramp(t, T.appear, T.appear + 0.25) * 1.1);
      this.torus.visible = true; this.torus.scale.setScalar(Math.max(0.05, sc)); this.torus.position.copy(hold.clone().lerp(this.neck('L').addScaledVector(nL, 1.9), k));
      this.torus.quaternion.setFromUnitVectors(V3(0, 0, 1), nL); return 'free';
    }
    if (t < T.pull) {   // first end on the labial neck, other end held just outside
      const k = easeInOut(ramp(t, T.hook, T.pull)), end = this.neck('L').addScaledVector(nL, lerp(1.9, 2.6, k)).addScaledVector(this.ax12, -lerp(0.4, 1.6, k));
      this.latexRing(I, [this.neck('L'), this.neck('L').lerp(end, 0.5), end], S, this.E); return 'hooked';
    }
    if (t < T.fix) {    // stretch over the incisal edge of the aligner, following the path
      const s = easeInOut(ramp(t, T.pull, T.fix)), f = s * (N - 1), k = Math.floor(f), u = f - k;
      const pts = P.slice(0, k + 1).map((v) => v.clone()); const end = k < N - 1 ? P[k].clone().lerp(P[k + 1], u) : P[N - 1].clone();
      const lift = Math.sin(Math.PI * s) * 0.6, endL = end.clone().addScaledVector(this.ax12, -lift);
      if (pts.length < 2) pts.push(P[0].clone().lerp(endL, 0.5)); pts.push(endL);
      this.latexRing(I, pts, S, this.E); return 'stretch';
    }
    this.latexRing(I, P, S, this.E); return 'on';
  }

  // ---------- update ---------------------------------------------------------------------------------------------
  panels(t) {
    if (t >= SC.s2 && t < SC.s3) return ['L', 'R'];
    if (t >= SC.s3 && t < SC.s5) return ['A', 'B', 'C'];
    if (t >= CUE.sila && t < SC.s7) return ['L', 'R'];
    return null;
  }
  update(t, side = null) {
    const I = this.I, B = '#3d8fe8', O = '#e08a2e', R = '#d9553e', G = '#3fbf80', EX = this.geo.ext12.offset_apical_mm, EO = this.geo.ext12.offtrack_mm;
    this.resetInst(I); this.jaw(I, true, false);
    const ATTK = { A: 'H', B: 'HIB', C: 'HGB' };
    if (t < SC.s2) {                                   // S01: 12 apical of the plan -> target ghost -> aligner with incisal gap
      this.ext(I, EX); this.ghost(I, win(t, 1.2, SC.s2 + 1, 0.5, 0.3) * (1 - 0.45 * ramp(t, 3.4, 4.2)));
      const seat = easeOut(ramp(t, 3.0, 4.0)); this.al(I, 'alU', 0.95 * ramp(t, 2.9, 3.4)); I.alU.position.y = -3.0 * (1 - seat);
      this.tint(I, 12, B, 0.28 * ramp(t, 0.5, 1.1));
    } else if (t < SC.s3) {                            // S02 split: same 12, L without / R with horizontal rectangular attachment
      this.ext(I, EX); this.lab(I);
      const att = side === 'R'; this.aligner12(I, att ? 'H' : null, 0.9 * ramp(t, SC.s2, SC.s2 + 0.5));
      if (att) { this.show(I, 'att_H'); this.show(I, 'work_H', win(t, CUE.rab - 0.2, SC.s3, 0.3, 0.3) * (0.7 + 0.3 * Math.sin(t * 5))); }
      this.ghost(I, 0.5 * win(t, SC.s2, SC.s3, 0.4, 0.3));
    } else if (t < SC.s5) {                            // S03 / S04: three designs; S04 = realised share of the planned extrusion
      const k = ATTK[side];
      let e = EX;
      if (t >= SC.s4) { const real = { H: 0.79, HIB: 0.78, HGB: 0.78 }[k], u = easeInOut(ramp(t, CUE.dve - 0.3, CUE.tri + 0.4)); e = EX * (1 - real * u); }
      this.ext(I, e); this.lab(I); this.show(I, `att_${k}`);
      this.show(I, `work_${k}`, (t < SC.s4 ? ramp(t, CUE.pryam - 0.3, CUE.pryam + 0.2) : 0.5 + 0.5 * win(t, CUE.forma, SC.s5, 0.3, 0.3)) * (0.75 + 0.25 * Math.sin(t * 5)));
      this.aligner12(I, k, t < SC.s4 ? 0.55 * ramp(t, CUE.pryam, CUE.pryam + 0.5) : lerp(0.35, 0.85, win(t, CUE.vzaim - 1.6, SC.s5, 0.4, 0.2)));
      this.ghost(I, t < SC.s4 ? 0.45 : 0.75);
    } else if (t < SC.s6) {                            // S05 anchorage: 13-23, active 12, anchors, retention attachments (optional)
      this.ext(I, EX * 0.6); this.show(I, 'att_H'); this.al(I, 'alU', 0.8);
      this.tint(I, 12, B, 0.32); for (const n of [13, 11, 21, 22, 23]) this.tint(I, n, O, 0.3 * ramp(t, CUE.oporu - 0.4, CUE.oporu));
      for (const n of [11, 13]) this.show(I, `ret_${n}`, ramp(t, SC.s5 + 0.9, SC.s5 + 1.3));
    } else if (t < SC.s7) {                            // S06 root control: whole 12 + schematic bone; split A axial / B tipping
      const sp = this.panels(t);
      this.ext(I, EX * 0.6); this.jaw(I, false, false); this.lab(I, false); this.show(I, 'att_H'); this.show(I, 'bone_ant', 1);
      for (const n of [11, 13]) { I.teeth[n].visible = false; }
      if (sp) {
        const k = easeInOut(ramp(t, CUE.nezhel - 0.6, CUE.moment + 0.6)), tooth = I.parts.root12;
        if (side === 'R') { const q = new THREE.Quaternion().setFromAxisAngle(VA(this.geo.root.moment_axis), 5 * D2R * k), c = VA(this.geo.root.crm).add(this.off());
          for (const m of [tooth, I.parts.att_H]) { m.quaternion.copy(q); m.position.copy(c.clone().sub(c.clone().applyQuaternion(q)).add(this.off().applyQuaternion(q))); } }
        else { const o = this.ax12.clone().multiplyScalar(-0.5 * k).add(this.off()); tooth.position.copy(o); I.parts.att_H.position.copy(o); }
        this.ghost(I, 0);
      }
    } else if (t < SC.s8) {                            // S07 off-tracking: the gap grows; checklist with 3D actions
      const e = lerp(EX, EO, easeInOut(ramp(t, SC.s7, CUE.sled + 0.6))); this.ext(I, e); this.show(I, 'att_H');
      const lift = 1.2 * Math.sin(Math.PI * ramp(t, CUE.posad - 0.1, CUE.posad + 0.7)); this.al(I, 'alU', 0.9); I.alU.position.y = -lift;
      this.tint(I, 12, R, 0.22 * win(t, CUE.sled - 0.3, CUE.l12 + 0.4, 0.3, 0.3));
      if (t >= CUE.l12 - 0.2) this.jaw(I, true, true);
      this.show(I, 'work_H', win(t, CUE.sost - 0.2, SC.s8, 0.25, 0.3));
      this.ghost(I, 0.5 * win(t, CUE.l12 + 1.6, SC.s8, 0.3, 0.3));
    } else if (t < SC.s9) {                            // S08 bootstrap (Wang 2025, Fig. 10a)
      const T = this.tEl = { attOff: SC.s8 + 0.1, alOff: SC.s8 + 0.15, btnL: SC.s8 + 0.6, btnP: SC.s8 + 0.95, alIn: SC.s8 + 1.25, appear: SC.s8 + 1.9, hook: SC.s8 + 2.45, pull: SC.s8 + 2.85, fix: SC.s8 + 4.35, vec: SC.s8 + 4.8, move: SC.s8 + 5.9 };
      const e = lerp(EO, 0.15, easeInOut(ramp(t, T.move, SC.s9 - 0.15))); this.ext(I, e);
      this.show(I, 'att_H', 1 - ramp(t, T.attOff, T.attOff + 0.4));
      this.al(I, 'alU', 0.9 * (1 - ramp(t, T.alOff, T.alOff + 0.35)));
      for (const [k, t0] of [['button_L', T.btnL], ['button_P', T.btnP]]) { const s = ramp(t, t0, t0 + 0.25); if (s > 0.01) { I.parts[k].visible = true; I.parts[k].scale.setScalar(Math.max(0.05, easeOut(s))); } }
      const ai = easeOut(ramp(t, T.alIn, T.alIn + 0.55)); this.al(I, 'alW', 0.92 * ramp(t, T.alIn, T.alIn + 0.2)); I.alW.position.y = -2.5 * (1 - ai);
      this.elStage = this.elastic(I, t);
      this.tint(I, 12, B, 0.25 * ramp(t, T.vec, T.vec + 0.3)); for (const n of [11, 13]) this.tint(I, n, O, 0.25 * ramp(t, T.vec + 0.6, T.vec + 0.9));
      this.ghost(I, 0.45 * win(t, T.move - 0.3, SC.s9, 0.3, 0.2));
    } else if (t < SC.s10) {                           // S09 four principles on 12 with a horizontal attachment
      const cur = PRINCIPLES.findLastIndex((p) => t >= p.at - 0.1);
      this.ext(I, lerp(EX, 0.2, cur >= 3 ? easeInOut(ramp(t, CUE.p_track, SC.s10)) : 0)); this.show(I, 'att_H'); this.al(I, 'alU', 0.8);
      this.show(I, 'work_H', cur === 0 ? 1 : 0.35 * (cur >= 0 ? 1 : 0));
      this.tint(I, 12, cur === 3 ? G : B, 0.25);
      if (cur === 2) for (const n of [13, 11, 21]) this.tint(I, n, O, 0.3);
      this.ghost(I, cur === 3 ? 0.5 : 0.25);
    } else {                                           // S10 open loop: lower anterior segment, aligner, intrusion
      this.jaw(I, false, true); this.al(I, 'alL', 0.85 * ramp(t, SC.s10 + 0.3, SC.s10 + 0.8));
      for (const n of [31, 32, 41, 42]) this.tint(I, n, B, 0.25 * ramp(t, CUE.intr - 0.2, CUE.intr + 0.3));
      for (const n of [33, 34, 35, 36, 43, 44, 45, 46]) this.tint(I, n, O, 0.25 * ramp(t, CUE.intr + 0.3, CUE.intr + 0.8));
    }
  }

  // ---------- cameras -------------------------------------------------------------------------------------------
  azOf(v) { return Math.atan2(-v.x, v.z) / D2R; }
  elOf(v) { return Math.asin(Math.max(-1, Math.min(1, v.y))) / D2R; }
  cam(t) {
    const P = this.P, c = (ns, key = 'crown_c') => ns.reduce((s, n) => s.add(P[n][key]), V3(0, 0, 0)).multiplyScalar(1 / ns.length);
    const o1 = this.ax12.clone().multiplyScalar(this.geo.ext12.offset_apical_mm);
    const C12 = c([12]).add(o1).toArray(), INC = P[12].cusp.clone().addScaledVector(this.ax12, 0.5).add(V3(0, 1.2, 0)).toArray();
    const azL = this.azOf(this.bu12), azS = this.azOf(this.mdir);
    const SIDE = c([12]).add(o1).addScaledVector(this.ax12, 2.0).addScaledVector(this.bu12, 0.4).toArray();
    const ROOT = c([12]).lerp(VA(this.geo.root.crm), 0.42).toArray(), ANT = c([13, 12, 11, 21, 22, 23]).toArray(), ANT3 = c([11, 12, 13]).toArray();
    const LOW = c([31, 32, 41, 42]).toArray();
    let k;
    if (t < SC.s2) k = [orbit(0, C12, azL - 6, -4, 160), orbit(1.3, C12, azL - 2, -2, 112), orbit(4.6, INC, azL + 2, 3, 84), orbit(SC.s2, INC, azL + 4, 4, 72)];
    else if (t < SC.s3) k = [orbit(SC.s2, SIDE, azS, -3, 128), orbit(SC.s3, SIDE, azS - 6, -5, 118)];
    else if (t < SC.s4) k = [orbit(SC.s3, SIDE, azL, -4, 92), orbit(CUE.pryam, SIDE, azL + 8, -4, 92), orbit(CUE.skos + 0.2, SIDE, azS, -3, 98), orbit(SC.s4, SIDE, azS - 3, -3, 98)];
    else if (t < SC.s5) k = [orbit(SC.s4, SIDE, azS - 3, -3, 104), orbit(SC.s5, SIDE, azS - 8, -3, 100)];
    else if (t < SC.s6) k = [orbit(SC.s5, ANT, 12, -30, 165), orbit(SC.s6, ANT, 4, -26, 150)];
    else if (t < SC.s7) k = this.panels(t) ? [orbit(CUE.sila, ROOT, azS - 4, -2, 128), orbit(SC.s7, ROOT, azS - 8, -2, 124)]
      : [orbit(SC.s6, ROOT, azS + 30, -2, 120), orbit(CUE.sila, ROOT, azS + 4, -2, 128)];
    else if (t < SC.s8) k = [orbit(SC.s7, INC, azL + 4, 4, 76), orbit(CUE.l12 - 0.2, INC, azL + 2, 2, 84), orbit(CUE.l12 + 0.6, ANT3, azL - 8, -2, 142), orbit(SC.s8, ANT3, azL - 12, -4, 136)];
    else if (t < SC.s9) { const T0 = SC.s8; k = [orbit(T0, C12, azL, -4, 96), orbit(T0 + 2.4, C12, azL + 10, -10, 88), orbit(T0 + 3.9, INC, azL + 30, -38, 90), orbit(T0 + 5.2, C12, azS - 35, -12, 104), orbit(SC.s9, C12, azS - 42, -10, 108)]; }
    else if (t < SC.s10) k = [orbit(SC.s9, ANT3, azL - 14, -10, 112), orbit(SC.s10, ANT3, azL - 20, -12, 106)];
    else k = [orbit(SC.s10, LOW, 0, 8, 150), orbit(SC.end, LOW, 0, 10, 132)];
    return camAt(k, t);
  }
  viewDYAt(t) {
    if (t < SC.s2) return lerp(20, 60, ramp(t, 0, 4));
    if (t < SC.s3) return 0;
    if (t < SC.s5) return -40;
    if (t < SC.s6) return 60;
    if (t < SC.s7) return -60;
    if (t < SC.s8) return lerp(60, 170, smooth(ramp(t, CUE.l12, CUE.l12 + 0.6)));
    if (t < SC.s9) return 90;
    if (t < SC.s10) return 40;
    return 70;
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
    this.drawTop(win(t, -1, OUTRO_T0 + 0.9, 0.01, 0.9));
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
  splitFrame(t, sp) {
    const x = this.ctx, n = sp.length, a = t < SC.s3 ? win(t, SC.s2, SC.s3, 0.25, 0.25) : t < SC.s5 ? win(t, SC.s3, SC.s5, 0.25, 0.25) : win(t, CUE.sila, SC.s7, 0.25, 0.25);
    x.save(); x.globalAlpha *= a; x.fillStyle = 'rgba(255,255,255,0.5)';
    for (let i = 1; i < n; i++) x.fillRect(i * W / n - 1.5, 560, 3, 880);
    x.restore();
    const ink = this.ink;
    if (t < SC.s3) { this.label('БЕЗ АТТАЧМЕНТА', W / 4, 620, 32, ink.text, a, 800, 2); this.label('ГОРИЗОНТАЛЬНЫЙ', 3 * W / 4, 604, 32, ink.blue, a, 800, 2); this.label('ПРЯМОУГОЛЬНЫЙ', 3 * W / 4, 644, 28, ink.blue, a, 800, 2); }
    else if (t < SC.s5) {
      const L = [['A', 'без скоса'], ['B', 'скос к режущему краю'], ['C', 'скос к десне']];
      L.forEach(([k, s], i) => { this.label(k, (i + 0.5) * W / 3, 610, 52, ink.blue, a, 800, 2); this.label(s, (i + 0.5) * W / 3, 652, 23, ink.text, a, 700, 0.5); });
    } else { this.label('A · ОСЕВОЕ', W / 4, 620, 32, ink.green, a, 800, 2); this.label('B · С НАКЛОНОМ', 3 * W / 4, 620, 32, ink.orange, a, 800, 2); }
  }
  bands(t) {   // graphite bands behind the top type block and the keyword row
    const x = this.ctx, sp = this.panels(t);
    const topA = Math.max(t < SC.s2 + 0.3 ? 1 : 0, sp ? 0.85 : 0, t >= SC.s5 && t < SC.s6 ? 0.7 : 0, t >= SC.s7 && t < SC.s8 ? win(t, SC.s7, SC.s8, 0.3, 0.3) : 0,
      t >= SC.s8 && t < SC.s9 ? 0.8 * win(t, SC.s8, SC.s9, 0.3, 0.3) : 0, t >= SC.s9 ? win(t, SC.s9, OUTRO_T0 + 0.2, 0.3, 0.4) : 0, t >= SC.s6 && t < SC.s7 ? 0.8 : 0);
    let g = x.createLinearGradient(0, 0, 0, 720); g.addColorStop(0, `rgba(2,6,13,${0.92 * topA})`); g.addColorStop(0.6, `rgba(2,6,13,${0.55 * topA})`); g.addColorStop(1, 'rgba(2,6,13,0)');
    x.fillStyle = g; x.fillRect(0, 0, W, 720);
    let kw = 0; for (const k of KEYWORDS) { const s = keywordState(k, t); if (s) kw = Math.max(kw, s.alpha); }
    kw = Math.max(kw, sp ? 0.7 : 0, t >= SC.s7 && t < SC.s9 ? 0.85 : 0, t >= SC.s10 ? 0.8 : 0);
    if (kw > 0) { x.save(); x.translate(495, 1440); x.scale(1, 0.5); g = x.createRadialGradient(0, 0, 0, 0, 0, 700);
      g.addColorStop(0, `rgba(2,6,13,${0.85 * kw})`); g.addColorStop(0.55, `rgba(2,6,13,${0.55 * kw})`); g.addColorStop(1, 'rgba(2,6,13,0)');
      x.fillStyle = g; x.fillRect(-700, -700, 1400, 1400); x.restore(); }
  }
  overlaySeries(t) {
    const ink = this.ink;
    if (t < SC.s2 + 0.4) {   // S01 title from the first frame + series identity on "шестая"
      const a = win(t, -1, SC.s2 + 0.3, 0.3, 0.45);
      this.title2l(a, 'ПОЧЕМУ ЗУБ НЕ СЛЕДУЕТ', 'ЗА ЭЛАЙНЕРОМ?', ink.text, ink.text, 312, 66, 76);
      const b = a * ramp(t, CUE.shest - 0.2, CUE.shest + 0.4);
      this.label('ALIGNER SCIENCE · 06/10', 495, 488, 34, ink.sub, b, 700, 6);
      this.bar(514, 6, b);
    }
    if (t >= SC.s3 && t < SC.s4) this.title2l(win(t, SC.s3, SC.s4, 0.2, 0.25), 'ПРЯМОУГОЛЬНЫЙ', 'ИЛИ СО СКОСОМ?', ink.text, ink.blue, 330, 70, 78);
    if (t >= SC.s4 && t < CUE.l8) this.title2l(win(t, SC.s4, CUE.l8, 0.3, 0.3), 'РАНДОМИЗИРОВАННОЕ', 'ИССЛЕДОВАНИЕ', ink.text, ink.text, 300, 56, 60);
    if (t >= CUE.l8 - 0.2 && t < SC.s5) this.title2l(win(t, CUE.l8 - 0.1, SC.s5, 0.3, 0.3), 'НЕ ТОЛЬКО ФОРМА —', 'ВЗАИМОДЕЙСТВИЕ С КАППОЙ', ink.text, ink.blue, 300, 58, 52);
    if (t >= SC.s5 && t < SC.s6) this.title2l(win(t, SC.s5, SC.s6, 0.25, 0.25), 'ЭКСТРУЗИЯ ОДНОГО ЗУБА =', 'СТАБИЛЬНОСТЬ ВСЕЙ СИСТЕМЫ', ink.text, ink.orange, 300, 54, 52);
    if (t >= SC.s6 && t < SC.s7) this.title2l(win(t, SC.s6, SC.s7, 0.25, 0.3), 'КОНТРОЛИРУЙТЕ НЕ ТОЛЬКО КОРОНКУ.', 'КОНТРОЛИРУЙТЕ КОРЕНЬ.', ink.text, ink.blue, 296, 46, 60);
    if (t >= SC.s7 && t < SC.s8) this.title2l(win(t, SC.s7 + 0.1, SC.s8, 0.3, 0.3), 'ЗУБ НЕ СЛЕДУЕТ?', 'НАЙДИТЕ ПРИЧИНУ', ink.text, ink.orange, 300, 64, 74);
    if (t >= SC.s8 && t < SC.s9) this.title2l(win(t, SC.s8, SC.s9, 0.2, 0.3), 'КНОПКИ + ЭЛАСТИК', 'BOOTSTRAP', ink.text, ink.blue, 300, 66, 78);
    if (t >= SC.s9 && t < SC.s10) this.title2l(win(t, SC.s9, SC.s10, 0.3, 0.3), 'СОЗДАВАЙТЕ УСЛОВИЯ', 'ДЛЯ ЭКСТРУЗИИ', ink.text, ink.blue, 300, 62, 70);
    const a10 = t >= SC.s10 ? win(t, SC.s10 + 0.1, OUTRO_T0 + 0.2, 0.45, 0.5) : 0;
    if (a10 > 0) {
      this.title2l(a10, 'КАК КОНТРОЛИРОВАТЬ', 'ИНТРУЗИЮ?', ink.text, ink.text, 300, 64, 76);
      const b = a10 * ramp(t, CUE.intr - 0.2, CUE.intr + 0.4);
      this.label('INTRUSION — 07/10', 495, 470, 36, ink.blue, b, 800, 5);
      this.bar(496, 7, b, t);
    }
  }

  lights(S, k = 2.3) {
    const key = new THREE.DirectionalLight('#fff6ec', k); key.position.set(-40, 60, 90); key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048); Object.assign(key.shadow.camera, { left: -90, right: 90, top: 90, bottom: -90, near: 10, far: 400 });
    key.shadow.bias = -0.0004; key.shadow.radius = 4;
    const rim = new THREE.DirectionalLight('#8fc0ff', 1.5); rim.position.set(50, 30, -80);
    const fill = new THREE.DirectionalLight('#ffffff', 0.6); fill.position.set(60, -30, 60);
    const under = new THREE.DirectionalLight('#ffffff', 0.9); under.position.set(10, -90, 30);   // occlusal views of the upper arch
    const side = new THREE.DirectionalLight('#ffffff', 0.7); side.position.set(-90, 10, 20);     // right buccal views
    S.add(key, rim, fill, under, side, new THREE.HemisphereLight('#ffffff', '#1b2a44', 0.35));
  }


  // ---------- 3D-anchored overlay ------------------------------------------------------------------------------
  W3(v) { return VA(v).add(this.off()); }                    // point bonded to 12 (tooth frame) -> current film position
  vec(p, d, col, a, len = 4, w = 9, head = 24) { if (a > 0.01) { this.arrow(this.proj(p.clone().addScaledVector(d, -len)), this.proj(p), col, w, a, head); } }
  vecOut(p, d, col, a, len = 4, w = 9, head = 24) { if (a > 0.01) this.arrow(this.proj(p), this.proj(p.clone().addScaledVector(d, len)), col, w, a, head); }
  gapMark(a, col) {   // incisal gap of 12: actual incisal edge vs planned (aligner pocket) edge
    if (a <= 0.01) return null; const c0 = this.P[12].cusp.clone(), c1 = c0.clone().add(this.off());
    const q0 = this.proj(c0), q1 = this.proj(c1), x = this.ctx;
    this.glow({ x: (q0.x + q1.x) / 2, y: (q0.y + q1.y) / 2 }, col, Math.max(26, Math.abs(q1.y - q0.y) * 0.9), a * 0.7);
    x.save(); x.globalAlpha *= a; x.strokeStyle = col; x.lineWidth = 5; x.lineCap = 'round';
    for (const q of [q0, q1]) { x.beginPath(); x.moveTo(q.x - 34, q.y); x.lineTo(q.x + 34, q.y); x.stroke(); }
    x.setLineDash([6, 6]); x.beginPath(); x.moveTo(q0.x + 46, q0.y); x.lineTo(q1.x + 46, q1.y); x.stroke(); x.restore();
    return { q0, q1 };
  }
  sec(nameOrLoop, col, a, dash = null, shift = true, w = 3) { const L = typeof nameOrLoop === 'string' ? this.geo.section[nameOrLoop] : nameOrLoop; if (a > 0.01) this.poly(L.map((v) => this.proj(shift ? this.W3(v) : VA(v))), null, col, w, a, dash); }
  crZone(a) {   // centre of resistance: conditional zone 0.24-0.55 of the embedded root (not a fixed point)
    if (a <= 0.01) return; const R = this.geo.root, p0 = this.proj(this.W3(R.cr0)), p1 = this.proj(this.W3(R.cr1)), pm = this.proj(this.W3(R.crm)), x = this.ctx;
    x.save(); x.globalAlpha *= a * 0.5; x.strokeStyle = '#ffd23c'; x.lineWidth = 26; x.lineCap = 'round'; x.shadowColor = '#ffd23c'; x.shadowBlur = 18;
    x.beginPath(); x.moveTo(p0.x, p0.y); x.lineTo(p1.x, p1.y); x.stroke(); x.restore();
    this.dot(pm, '#ffd23c', 9, a); this.dot(pm, 'rgba(0,0,0,0.55)', 3.5, a);
    return pm;
  }

  overlay(t, side) {
    const ink = this.ink, P = this.P, S = this.geo.section, ax = this.ax12, e1 = this.SE.e1;
    if (t < SC.s2) {                                   // S01
      const i11 = this.proj(P[11].cusp), i13 = this.proj(P[13].cusp), a0 = win(t, 0.4, SC.s2, 0.4, 0.3);
      const dx = i11.x - i13.x, dy = i11.y - i13.y;
      this.dashed({ x: i13.x - dx * 0.25, y: i13.y - dy * 0.25 }, { x: i11.x + dx * 0.25, y: i11.y + dy * 0.25 }, 'rgba(255,255,255,0.85)', 3, a0 * (1 - ramp(t, 4.8, 5.4)), [12, 9]);
      this.chip('линия режущих краёв', { x: i11.x + 40, y: i11.y + 120 }, null, win(t, 0.6, 3.0, 0.3, 0.3), { size: 24 });
      this.chip('целевое положение', { x: 300, y: 1120 }, this.proj(P[12].cusp.clone().addScaledVector(this.bu12, 1.2)), win(t, 1.4, 4.6, 0.3, 0.3), { size: 25, color: ink.blue });
      const g = this.gapMark(win(t, 3.9, SC.s2, 0.3, 0.3), ink.orange);
      if (g) this.chip('зазор: режущий край ≠ карман каппы', { x: 540, y: g.q1.y + 260 }, { x: g.q1.x + 46, y: (g.q0.y + g.q1.y) / 2 }, win(t, 4.3, SC.s2, 0.3, 0.3), { size: 25, color: ink.orange });
      this.vecOut(this.P[12].cusp.clone().add(this.off()).addScaledVector(this.bu12, 2.2), ax.clone().negate(), ink.blue, ramp(t, CUE.extr0, CUE.extr0 + 0.4) * a0, 3.2, 8, 20);
      this.caption('схема · 12 на 1,0 мм апикальнее плана · мгновенного перемещения нет\nнедостаточная экструзия — возможный, не обязательный исход', win(t, 1.0, SC.s2, 0.3, 0.3), 1390);
    } else if (t < SC.s3) {                            // S02 split
      const a = win(t, SC.s2 + 0.1, SC.s3, 0.25, 0.25), R = side === 'R', cs = S.cases[R ? 'H' : 'none'];
      const lo = ramp(t, SC.s2 + 0.3, SC.s2 + 0.8);
      this.sec('crown', 'rgba(255,255,255,0.9)', a * lo); this.sec('crown', ink.blue, a * lo * ramp(t, CUE.zaplan - 0.2, CUE.zaplan + 0.3), [9, 8], false);
      if (R) { this.sec(cs.att_loop, '#ffffff', a * lo, null); this.sec(cs.pocket_att_loop, ink.blue, a * lo * ramp(t, CUE.zaplan - 0.2, CUE.zaplan + 0.3), [8, 7], false); }
      const ct = ramp(t, CUE.l4, CUE.l4 + 0.5);
      if (R) {
        const run = cs.runs.att, p = this.W3(run.p), f = VA(run.f).normalize();
        this.glow(this.proj(p), ink.blue, 30, a * ct * 0.9);
        this.vec(p, f, ink.blue, a * ramp(t, CUE.rab - 0.2, CUE.rab + 0.3), 4.2, 9, 22);
        const fe = ramp(t, CUE.silu - 0.2, CUE.silu + 0.3);
        this.vecOut(p.clone().addScaledVector(e1, 2.6), ax.clone().negate(), '#ffffff', a * fe, 4.0 * Math.max(0, f.dot(ax.clone().negate())), 7, 18);
        this.chip('активированный\nкарман', { x: 3 * W / 4 + 30, y: 1150 }, this.proj(VA(cs.pocket_att_loop[Math.floor(cs.pocket_att_loop.length * 0.3)])), win(t, CUE.l4 - 0.2, SC.s3, 0.3, 0.3) * ramp(t, CUE.zaplan, CUE.zaplan + 0.4), { size: 22, color: ink.blue });
        this.chip('рабочая поверхность\nаттачмента', { x: 3 * W / 4, y: 1262 }, this.proj(p), win(t, CUE.rab - 0.1, SC.s3, 0.3, 0.3), { size: 22, color: ink.blue });
        this.chip('экструзивная\nсоставляющая', { x: 3 * W / 4, y: 1350 }, null, a * fe, { size: 21 });
      } else {
        const run = cs.runs.crown; if (run) { const p = this.W3(run.p), f = VA(run.f).normalize(); this.vec(p, f, 'rgba(255,255,255,0.9)', a * ct, 2.6, 6, 16); this.glow(this.proj(p), '#ffffff', 18, a * ct * 0.5); }
        this.chip('контакт только\nна выпуклостях:\nсила почти ⟂ оси', { x: W / 4, y: 1210 }, null, a * ramp(t, CUE.rab, CUE.rab + 0.4), { size: 21 });
        this.chip('зазор у края', { x: W / 4, y: 1330 }, this.proj(this.P[12].cusp.clone().add(this.off()).lerp(this.P[12].cusp, 0.5)), a * lo, { size: 21, color: ink.orange });
      }
      if (R) this.caption('схема · одинаковые анатомия, масштаб, ракурс и экструзия · жёсткий карман без зазора, локальный разрез\nэкструзия без аттачмента не исключена (трение, поднутрения, деформация) · не FEM', a, 1405);
    } else if (t < SC.s4) {                            // S03 three designs: front -> side, pocket section, local normal
      const k = { A: 'H', B: 'HIB', C: 'HGB' }[side], cs = S.cases[k], a = win(t, SC.s3 + 0.1, SC.s4, 0.25, 0.25), sideV = ramp(t, CUE.skos - 0.6, CUE.skos + 0.2);
      this.sec(cs.att_loop, '#ffffff', a * sideV); this.sec(cs.pocket_att_loop, ink.blue, a * sideV, [8, 7], false);
      const run = cs.runs.att, p = this.W3(run.p), f = VA(run.f).normalize();
      this.vec(p, f, ink.blue, a * ramp(t, CUE.skos, CUE.skos + 0.4), 3.6, 8, 20);
      if (side === 'C') this.caption('схема · дизайны по названиям Groody et al. 2023 · размеры условные\nлокальная нормаль контакта ≠ система сил всего зуба', a, 1400);
      if (side === 'B') this.chip('локальная нормаль', { x: W / 2, y: 1290 }, null, a * ramp(t, CUE.skos, CUE.skos + 0.4), { size: 22, color: ink.blue });
    } else if (t < SC.s5) {                            // S04 evidence integrated in the 3D split
      const k = { A: 'H', B: 'HIB', C: 'HGB' }[side], a = win(t, SC.s4 + 0.1, SC.s5, 0.3, 0.25), i = { A: 0, B: 1, C: 2 }[side];
      const cx = (i + 0.5) * W / 3, base = 1290, hmax = 300, u = easeInOut(ramp(t, CUE.dve - 0.3, CUE.tri + 0.4)), v = GROODY[k];
      const x = this.ctx, top = base - hmax * v / 100 * u, ev = 1 - win(t, CUE.l8 - 0.2, SC.s5, 0.3, 0.2) * 0.75;
      x.save(); x.globalAlpha *= a * ev; x.fillStyle = 'rgba(255,255,255,0.12)'; x.beginPath(); x.roundRect(cx - 46, base - hmax, 92, hmax, 10); x.fill();
      const gr = x.createLinearGradient(0, top, 0, base); gr.addColorStop(0, '#6fb8ff'); gr.addColorStop(1, '#2478C7'); x.fillStyle = gr; x.beginPath(); x.roundRect(cx - 46, top, 92, base - top, 10); x.fill(); x.restore();
      this.label(`${Math.round(v * u)} %`, cx, top - 18, 46, ink.text, a * ev * ramp(t, CUE.dve, CUE.dve + 0.3), 800, 1);
      if (side === 'C') {
        const yO = base - hmax * GROODY.O / 100, oa = a * ev * ramp(t, CUE.tri + 0.2, CUE.tri + 0.7);
        this.dashed({ x: 40, y: yO }, { x: W - 40, y: yO }, ink.orange, 4, oa, [14, 10]);
        this.chip('оптимизированный (Align) — 62 %', { x: W / 2, y: base + 44 }, null, oa, { size: 23, color: ink.orange });
        const ca = a * ramp(t, SC.s4 + 0.3, SC.s4 + 0.8) * ev;
        this.label('Groody et al. · AJODO, 2023 · Randomized Clinical Trial', W / 2, 1408, 26, ink.text, ca, 700, 0.5);
        this.label('38 пациентов · 71 верхний латеральный резец · Invisalign', W / 2, 1446, 23, ink.sub, ca, 600, 0.5);
        { const tx = 'средняя реализация плана · 0,3–2,5 мм в исследовании — не клинический предел'; this.label(tx, W / 2, 1480, fitFontPx(this.ctx, tx, 21, (q) => `600 ${q}px ${F}`, 0.3, 960), ink.sub, ca, 600, 0.3); }
        this.label('DOI: 10.1016/j.ajodo.2023.07.011', W / 2, 1514, 22, ink.sub, ca, 600, 1);
        this.chip('три горизонтальных дизайна — сопоставимо', { x: W / 2, y: 1585 }, null, a * ev * ramp(t, CUE.odin - 0.2, CUE.odin + 0.3), { size: 26, weight: 800, color: ink.blue });
        this.chip('форма · геометрия пластика · активация · деформация · другие контакты', { x: W / 2, y: 1420 }, null, win(t, CUE.forma, SC.s5, 0.3, 0.2), { size: 23 });
        this.label('превосходство одного горизонтального дизайна не показано', W / 2, 1520, 21, ink.sub, win(t, CUE.forma, SC.s5, 0.3, 0.2), 600, 0.3);
      }
      const run = S.cases[k].runs.att; this.glow(this.proj(this.W3(run.p)), ink.blue, 34, win(t, CUE.vzaim - 1.4, SC.s5, 0.3, 0.2) * 0.9);
    } else if (t < SC.s6) {                            // S05 anchorage
      const a = win(t, SC.s5 + 0.1, SC.s6, 0.25, 0.25), c12 = P[12].cusp.clone().add(this.off());
      this.vecOut(c12, ax.clone().negate(), ink.blue, a, 4.5, 10, 26);
      const ra = a * ramp(t, CUE.oporu - 0.5, CUE.oporu);
      for (const n of [13, 11, 21, 22, 23]) this.vec(P[n].cusp, P[n].apical.clone().normalize(), ink.orange, ra * 0.9, 3.0, 7, 18);
      this.chip('активный зуб 12', { x: 250, y: 1090 }, this.proj(c12), a, { size: 24, color: ink.blue });
      this.chip('реакция через каппу →\nопорные зубы (тенденция к интрузии)', { x: 720, y: 1190 }, this.proj(P[11].cusp), ra, { size: 22, color: ink.orange });
      this.chip('ретенционные аттачменты — по показаниям', { x: 495, y: 1290 }, this.proj(VA(this.geo.teeth['13'].crown_c)), a * ramp(t, SC.s5 + 1.0, SC.s5 + 1.4), { size: 22 });
      this.caption('схема · каппа не абсолютно жёсткая · реактивная нагрузка не устраняется полностью\nраспределение не рассчитано · универсальной схемы опорных аттачментов нет', a, 1395);
    } else if (t < SC.s7) {                            // S06 root control
      const R = this.geo.root, sp = this.panels(t), F = VA(R.F).normalize(), pf = this.W3(R.p_force), crm = this.W3(R.crm), ma = VA(R.moment_axis);
      const a = sp ? win(t, CUE.sila, SC.s7, 0.25, 0.25) : win(t, SC.s6 + 0.1, CUE.sila + 0.15, 0.25, 0.2);
      this.crZone(a * ramp(t, SC.s6 + 0.2, SC.s6 + 0.6));
      if (!sp) {
        const fa = ramp(t, SC.s6 + 0.5, SC.s6 + 0.9);
        this.loa(pf, F, a * fa, 'rgba(255,255,255,0.85)', 11); this.vec(pf.clone().addScaledVector(F, 4.5), F, ink.blue, a * fa, 4.5, 10, 26);
        this.lever(crm, pf, F, a * ramp(t, CUE.kornya, CUE.kornya + 0.3), ink.orange);
        const ref = this.bu12.clone();
        this.arc3(crm, ma, ref, 4.2, 0.3, 0.3 + 1.2 * Math.PI, ink.red, 7, a * ramp(t, CUE.l10, CUE.l10 + 0.4));
        this.chip('ЦС — условная зона', { x: 760, y: this.proj(crm).y - 40 }, this.proj(crm), a, { size: 23, color: '#ffd23c' });
        this.chip('M = F × d', { x: 280, y: 1220 }, null, a * ramp(t, CUE.l10, CUE.l10 + 0.4), { size: 34, weight: 800 });
        this.chip('d — перпендикуляр от ЦС\nк линии действия силы', { x: 300, y: 1330 }, null, a * ramp(t, CUE.kornya, CUE.kornya + 0.4), { size: 21, color: ink.orange });
      } else {
        const k = easeInOut(ramp(t, CUE.nezhel - 0.6, CUE.moment + 0.6));
        this.vec(pf.clone().addScaledVector(F, 4.0), F, ink.blue, a, 4.0, 9, 22);
        if (side === 'L') {
          const p1 = P[12].cusp.clone().add(this.off()).addScaledVector(e1, -1.6).addScaledVector(ax, 1.2), p2 = P[12].cej.clone().add(this.off()).addScaledVector(e1, 1.6).addScaledVector(ax, -1.5);
          this.vec(p1, e1, ink.green, a * ramp(t, CUE.nezhel - 0.4, CUE.nezhel), 2.6, 7, 18); this.vec(p2, e1.clone().negate(), ink.green, a * ramp(t, CUE.nezhel - 0.4, CUE.nezhel), 2.6, 7, 18);
          this.chip('доп. контакты каппы →\nвозможный контрмомент', { x: W / 4, y: 1220 }, null, a, { size: 20, color: ink.green });
          this.chip('не гарантия корпусной\nэкструзии', { x: W / 4, y: 1320 }, null, a, { size: 20 });
        } else {
          this.arc3(this.W3(R.crm), ma, this.bu12, 4.2, 0.3, 0.3 + 1.2 * Math.PI, ink.red, 7, a);
          this.chip('нежелательный момент:\nкоронка — орально', { x: 3 * W / 4, y: 1220 }, null, a, { size: 20, color: ink.red });
          this.chip('наклон возможен,\nне обязателен', { x: 3 * W / 4, y: 1320 }, null, a, { size: 20 });
          this.caption('схема · ЦС — зона 0,24–0,55 погружённой части корня (Tanne 1988; Schmidt 2026) · кость схематична · без величин', a, 1405);
        }
      }
      if (!sp) this.caption('схема · экструзивная сила на вестибулярном аттачменте проходит вестибулярнее ЦС\nзнак момента — статика жёсткого тела · не FEM', a, 1405);
    } else if (t < SC.s8) {                            // S07 off-tracking checklist
      const g = this.gapMark(win(t, SC.s7 + 0.2, CUE.l12 + 0.2, 0.3, 0.3), ink.red);
      if (g) this.chip('зазор растёт', { x: 540, y: g.q1.y + 280 }, { x: g.q1.x + 46, y: (g.q0.y + g.q1.y) / 2 }, win(t, CUE.sled - 0.3, CUE.l12 + 0.2, 0.3, 0.3), { size: 26, color: ink.red });
      const items = [['1', 'посадка каппы', CUE.posad], ['2', 'аттачмент цел', CUE.sost], ['3', 'пространство', CUE.prostr], ['4', 'окклюзионные помехи', CUE.prostr + 0.45], ['5', 'зуб = этап?', CUE.sost + 0.55], ['6', 'режим ношения', CUE.sost + 1.05]];
      items.forEach(([n, s, at], i) => { const col = i % 2, row = Math.floor(i / 2);
        this.chip(`${n} · ${s}`, { x: col ? 735 : 290, y: 1040 + row * 82 }, null, win(t, at - 0.15, SC.s8, 0.2, 0.3), { size: 24, weight: 700, color: t < at + 0.8 ? ink.blue : undefined }); });
      const ct = win(t, CUE.prostr - 0.15, SC.s8, 0.2, 0.3);
      for (const [m, n] of [[11, 12], [12, 13]]) this.glow(this.proj(P[m].crown_c.clone().lerp(P[n].crown_c, 0.5)), ink.green, 26, ct * 0.7);
      this.glow(this.proj(P[42].cusp.clone().lerp(P[41].cusp, 0.3)), ink.red, 30, win(t, CUE.prostr + 0.35, SC.s8, 0.2, 0.3) * 0.6);
      this.caption('зазор ≠ всегда недостаточная экструзия\nне переходить автоматически к следующей каппе · не увеличивать активацию\nпри значительном несоответствии — коррекция плана и повторное сканирование', win(t, CUE.l12, SC.s8, 0.3, 0.3), 1392);
    } else if (t < SC.s9) {                            // S08 bootstrap
      const T = this.tEl, ap = (a0, a1) => win(t, a0, a1, 0.2, 0.25), nL = this.neck('L'), nP = this.neck('P');
      this.chip('аттачмент 12 снят', { x: 330, y: 1130 }, this.proj(this.W3(this.geo.att_point)), ap(T.attOff, T.btnL + 0.2), { size: 23 });
      this.chip('кнопка · вестибулярная', { x: 330, y: 1130 }, this.proj(nL), ap(T.btnL, T.alIn), { size: 23, color: ink.blue });
      this.chip('кнопка · нёбная', { x: 740, y: 1130 }, this.proj(nP), ap(T.btnP, T.alIn + 0.3), { size: 23, color: ink.blue });
      this.chip('вырезы каппы над кнопками,\nоткрыты к десне', { x: 495, y: 1220 }, null, ap(T.alIn, T.appear + 0.3), { size: 22 });
      this.chip('эластик — свободное кольцо', { x: 495, y: 1130 }, null, ap(T.appear, T.hook), { size: 23 });
      this.chip('фиксация: вестибулярная кнопка', { x: 495, y: 1130 }, this.proj(nL), ap(T.hook, T.pull + 0.2), { size: 23, color: ink.blue });
      this.chip('растяжение через режущий край каппы', { x: 495, y: 1130 }, null, ap(T.pull + 0.2, T.fix), { size: 23 });
      this.chip('фиксация: нёбная кнопка', { x: 495, y: 1130 }, this.proj(nP), ap(T.fix - 0.1, T.vec + 0.2), { size: 23, color: ink.blue });
      const va = win(t, T.vec, SC.s9, 0.3, 0.25), E = this.geo.elastic;
      if (va > 0.01) {
        this.vecOut(nL, VA(E.dirL), ink.blue, va, 3.2, 7, 18); this.vecOut(nP, VA(E.dirP), ink.blue, va, 3.2, 7, 18);
        const c = this.P[12].crown_c.clone().add(this.off()).addScaledVector(this.bu12, 3.5);
        this.vecOut(c, ax.clone().negate(), ink.blue, va * ramp(t, T.vec + 0.3, T.vec + 0.6), 5.0, 11, 28);
        const inc = VA(E.incisal_wrap), ra = va * ramp(t, T.vec + 0.6, T.vec + 0.9);
        this.vec(inc.clone().addScaledVector(VA(E.reaction_on_aligner).normalize(), 0.2), VA(E.reaction_on_aligner).normalize(), ink.orange, ra, 3.6, 9, 22);
        for (const n of [11, 13]) this.vec(P[n].cusp, P[n].apical.clone().normalize(), ink.orange, ra * 0.85, 2.6, 6, 16);
        this.chip('экструзивная составляющая', { x: 300, y: 1130 }, this.proj(c.clone().addScaledVector(ax, -2.5)), va * ramp(t, T.vec + 0.3, T.vec + 0.6), { size: 22, color: ink.blue });
        this.chip('реакция → каппа → опорные зубы\n(возможное нежелательное перемещение)', { x: 680, y: 1230 }, this.proj(inc), ra, { size: 21, color: ink.orange });
        this.chip('возможны горизонтальная составляющая и момент:\nзависят от точек фиксации', { x: 495, y: 1318 }, null, va * ramp(t, T.vec + 0.9, T.vec + 1.2), { size: 20 });
      }
      this.label('условный масштаб времени', 495, 452, 24, ink.sub, win(t, T.move, SC.s9, 0.3, 0.2), 600, 1);
      this.caption('схема по Wang 2025 (Int J Oral Sci), рис. 10a · bootstrap: вестибуло-оральная тяга через край каппы\nэластик снимают перед снятием каппы · сила и размер эластика не назначаются · не FEM', win(t, SC.s8 + 0.3, SC.s9, 0.3, 0.2), 1405);
    } else if (t < SC.s10) {                           // S09 four principles, each with a 3D action
      const s = PRINCIPLES.map((p) => win(t, p.at - 0.1, SC.s10, 0.25, 0.3)), cur = PRINCIPLES.findLastIndex((p) => t >= p.at - 0.1);
      PRINCIPLES.forEach((p, i) => this.chip(`${p.k}\n${p.ru}`, { x: [290, 700, 290, 700][i], y: [1130, 1130, 1255, 1255][i] }, null, s[i], { size: 23, weight: 800, color: i === cur ? ink.blue : undefined }));
      const pf = this.W3(this.geo.root.p_force);
      if (cur === 1) { this.vec(pf.clone().addScaledVector(ax, -4.0), ax.clone().negate(), ink.blue, s[1], 4.0, 10, 26); this.arc3(this.W3(this.geo.root.crm), VA(this.geo.root.moment_axis), this.bu12, 4.0, 0.3, 0.3 + 0.9 * Math.PI, ink.red, 6, s[1] * 0.0); }
      if (cur === 2) for (const n of [13, 11, 21]) this.vec(P[n].cusp, P[n].apical.clone().normalize(), ink.orange, s[2], 2.6, 6, 16);
      if (cur === 3) this.gapMark(s[3] * (this.E > 0.3 ? 1 : 0.4), ink.green);
      this.caption('не просто планируйте экструзию — создавайте условия для её реализации\nалгоритм проверки, не протокол', win(t, SC.s9 + 0.3, SC.s10, 0.3, 0.3), 1400);
    } else {                                           // S10 open loop: lower incisors, conditional intrusive vectors
      const a = win(t, SC.s10 + 0.4, OUTRO_T0, 0.4, 0.3), ia = a * ramp(t, CUE.intr - 0.1, CUE.intr + 0.4);
      for (const n of [31, 32, 41, 42]) { const ap = P[n].apical.clone().normalize(); this.vec(P[n].cusp.clone().addScaledVector(ap, -0.4), ap, ink.blue, ia, 4.2, 8, 20); }
      this.chip('опорные боковые сегменты', { x: 495, y: 1250 }, null, a * ramp(t, CUE.intr + 0.4, CUE.intr + 0.8), { size: 23, color: ink.orange });
      this.caption('схема · условные интрузивные векторы · без величин', a, 1400);
    }
  }

  // ---------- cover (1080×1920) -------------------------------------------------------------------------------------
  renderCover() {
    const x = this.ctx, I = this.I, ink = INK.g; this.ink = ink; this.vp = { x0: 0, w: W };
    // inset first: bootstrap button + elastic (rendered, cropped into a circle)
    this.resetInst(I); this.jaw(I, true, false); this.ext(I, 0.6); this.show(I, 'button_L'); this.show(I, 'button_P'); this.al(I, 'alW', 0.9);
    this.latexRing(I, this.elasticPath(0.6), this.mdir, 0.6);
    const C12 = this.P[12].crown_c.clone().add(this.off());
    this.viewDY = 0; this.setCam(orbit(0, C12.clone().addScaledVector(this.ax12, -1.5).toArray(), this.azOf(this.mdir) - 40, -14, 62)); this.scene.background = this.bg.g; this.renderer.render(this.scene, this.camera);
    const inset = document.createElement('canvas'); inset.width = 560; inset.height = 560; inset.getContext('2d').drawImage(this.renderer.domElement, 260, 680, 560, 560, 0, 0, 560, 560);
    // main: 12 with a horizontal attachment, aligner, planned ghost, extrusive vector
    this.resetInst(I); this.jaw(I, true, false); this.ext(I, 1.0); this.show(I, 'att_H'); this.show(I, 'work_H', 0.8); this.al(I, 'alU', 0.85); this.ghost(I, 0.9); this.tint(I, 12, '#3d8fe8', 0.16);
    this.viewDY = -120; this.setCam(orbit(0, C12.clone().addScaledVector(this.ax12, -1.0).toArray(), this.azOf(this.bu12) - 4, -10, 56)); this.renderer.render(this.scene, this.camera);
    x.clearRect(0, 0, W, H); x.drawImage(this.renderer.domElement, 0, 0, W, H);
    const g = x.createLinearGradient(0, 0, 0, 760); g.addColorStop(0, 'rgba(2,6,13,0.94)'); g.addColorStop(0.7, 'rgba(2,6,13,0.6)'); g.addColorStop(1, 'rgba(2,6,13,0)');
    x.fillStyle = g; x.fillRect(0, 0, W, 760);
    const run = this.geo.section.cases.H.runs.att, p = this.W3(run.p);
    this.vecOut(p.clone().addScaledVector(this.SE.e1, 2.0), this.ax12.clone().negate(), ink.blue, 1, 4.5, 12, 30);
    this.gapMark(1, ink.orange);
    // inset circle
    x.save(); x.beginPath(); x.arc(790, 1290, 200, 0, Math.PI * 2); x.closePath(); x.fillStyle = '#0b0f16'; x.fill(); x.clip(); x.drawImage(inset, 790 - 230, 1290 - 230, 460, 460); x.restore();
    x.save(); x.strokeStyle = ink.blue; x.lineWidth = 5; x.beginPath(); x.arc(790, 1290, 200, 0, Math.PI * 2); x.stroke(); x.restore();
    this.label('кнопки + эластик', 790, 1530, 26, ink.text, 1, 700, 1);
    this.drawTop(1);
    this.label('КАК ЭКСТРУДИРОВАТЬ', 540, 360, fitFontPx(x, 'КАК ЭКСТРУДИРОВАТЬ', 84, (q) => `800 ${q}px ${F}`, 3, 960), ink.text, 1, 800, 3);
    this.label('ЗУБ?', 540, 462, 104, ink.text, 1, 800, 4);
    this.label('EXTRUSION', 540, 590, 116, ink.blue, 1, 800, 8);
    const g2 = x.createLinearGradient(0, 1560, 0, 1920); g2.addColorStop(0, 'rgba(2,6,13,0)'); g2.addColorStop(0.5, 'rgba(2,6,13,0.75)'); g2.addColorStop(1, 'rgba(2,6,13,0.9)');
    x.fillStyle = g2; x.fillRect(0, 1560, W, 360);
    this.label('схема', 540, 1625, 22, ink.sub, 1, 600, 2);
    this.label('ALIGNER SCIENCE · 06/10', 540, 1690, 40, ink.text, 1, 700, 6);
    { x.save(); x.translate(45, 0); this.bar(1722, 6, 1); x.restore(); }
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
