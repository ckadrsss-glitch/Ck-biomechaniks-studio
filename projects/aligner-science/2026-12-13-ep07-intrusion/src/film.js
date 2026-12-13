// ALIGNER SCIENCE · 07/10 — INTRUSION. Deterministic Three.js film (window.CK).
// One 3D stage: Dental Scope dentition (scripts/ep07_geometry.py -> /outputs/ep07/assets). Baseline = demonstrative deep bite
// (overbite 5 mm: lower incisors 42-32 retroclined + over-erupted, baked into teeth, gingiva and lower aligner). Gingiva and
// aligners follow per-tooth translations through a per-vertex skin; rotations (tipping, torque) only in lab views with
// whole-tooth parts. Parts: whole lower anterior teeth, native 41 + schematic alveolus (root control), anchorage
// attachments (Felix 2025 FEA design), palatal bite ramps of the upper aligner, two labial interradicular mini-screws,
// hooks on the aligner and elastics (Wang 2025 consensus Fig. 7c principle adapted to the lower arch), upper 11 (torque).
// Split screens = scissor viewports of the same stage and camera. 2D overlay projected from 3D (geometry.json).
// ILLUSTRATIVE / STATICS signs only: no force magnitudes on screen, no FEM, no stress maps. Science: docs/evidence.md.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { BRAND, backgroundCanvas, drawOutro } from '/legacy/ck-biomechanics-3d/ck-core/web/brand.js';
import { TOP } from '/legacy/ck-biomechanics-3d/ck-core/web/caption.js';
import { keywordState, fitFontPx } from '/legacy/ck-biomechanics-3d/ck-core/web/kinetic.js';
import { DURATION, FPS, OUTRO_T0, KEYWORDS, PRINCIPLES, CUE, SC, clamp01, smooth, easeInOut, easeOut, lerp, ramp, win } from './timeline.js';

const W = BRAND.width, H = BRAND.height, F = 'Montserrat, sans-serif';
const A = '/outputs/ep07/assets/';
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
    this.ctx = this.out.getContext('2d'); this.vp = { x0: 0, w: W };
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
    const G = geo.poses;
    this.AXS = VA(G.axs).normalize(); this.DI = G.display_intrusion_mm;
    this.TIP = Object.fromEntries(Object.entries(G.tip).map(([k, v]) => [k, VA(v)]));
    this.KS = VA(G.B.axis).normalize(); this.CSB = VA(G.B.c); this.THB = G.B.deg * D2R;
    this.HINGE = VA(G.C.hinge); this.HAX = VA(G.C.axis).normalize();
    this.latex = new THREE.MeshPhysicalMaterial({ color: '#d9b47c', roughness: 0.6, metalness: 0, sheen: 0.5, sheenRoughness: 0.6, sheenColor: new THREE.Color('#fff1d6'),
      envMap: this.env, envMapIntensity: 0.5, transparent: true, opacity: 0.92, emissive: new THREE.Color('#4a3216'), emissiveIntensity: 0.3 });
    this.I = this.makeInst(byName(a0), byName(l0), byName(p0));
    this.bandM = { R: new THREE.Mesh(new THREE.BufferGeometry(), this.latex), L: new THREE.Mesh(new THREE.BufferGeometry(), this.latex) };
    for (const m of Object.values(this.bandM)) { m.visible = false; m.castShadow = true; this.I.group.add(m); }
    this.lights(S);
    const CY = 'КАК ИНТРУЗИРОВАТЬ РЕЗЦЫ? абвгдежзийклмнопрстуфхцчшщъыьэюя ABC 0123 →≠°·%↑↓';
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
    const metal = () => new THREE.MeshPhysicalMaterial({ color: '#b9c2cc', metalness: 1, roughness: 0.26, clearcoat: 0.4, envMap: this.env, envMapIntensity: 1.3 });
    const shellMat = new THREE.MeshPhysicalMaterial({ color: '#eef5ff', roughness: 0.2, clearcoat: 1, envMap: this.env, envMapIntensity: 0.5, transparent: true, opacity: 0.32, depthWrite: false, side: THREE.DoubleSide });
    const glass = new THREE.MeshPhysicalMaterial({ color: '#e7dcc6', roughness: 0.45, transparent: true, opacity: 0.2, depthWrite: false, side: THREE.DoubleSide, envMap: this.env, envMapIntensity: 0.4 });
    const ramp = new THREE.MeshPhysicalMaterial({ color: '#dceaff', roughness: 0.18, clearcoat: 1, envMap: this.env, envMapIntensity: 0.6, transparent: true, opacity: 0.55, depthWrite: false,
      emissive: new THREE.Color('#4AA3FF'), emissiveIntensity: 0.0 });
    const hook = new THREE.MeshPhysicalMaterial({ color: '#e9f1ff', roughness: 0.2, clearcoat: 1, envMap: this.env, envMapIntensity: 0.7, transparent: true, opacity: 0.8 });
    I.parts = {};
    for (const [k, m] of Object.entries(PR)) {
      m.material = k.startsWith('screw') ? metal() : k.startsWith('pocket') ? shellMat.clone() : k === 'bone_ant' ? glass : k.startsWith('ramp') ? ramp.clone()
        : k.startsWith('hook') ? hook.clone() : (k.startsWith('whole') || k === 'lab_41') ? this.enamel(k === 'whole_11' ? '#efe5d6' : '#ece2d2') : this.composite();
      if (m.material.emissive && m.material.userData.ei0 === undefined) { /* set in resetInst */ }
      if (k.startsWith('pocket')) m.renderOrder = 6; if (k.startsWith('ramp')) m.renderOrder = 7; if (k === 'bone_ant') m.renderOrder = 8;
      m.castShadow = !(k.startsWith('pocket') || k === 'bone_ant' || k.startsWith('ramp')); m.visible = false; g.add(m); I.parts[k] = m;
    }
    I.ghosts = {};
    for (const n of [42, 41, 31, 32]) { const gm = new THREE.Mesh(PR[`whole_${n}`].geometry, this.ghostMat()); gm.renderOrder = 4; gm.visible = false; g.add(gm); I.ghosts[n] = gm; }
    I.ghost11 = new THREE.Mesh(PR.whole_11.geometry, this.ghostMat()); I.ghost11.visible = false; I.ghost11.renderOrder = 4; g.add(I.ghost11);
    return I;
  }

  // ---------- state helpers -------------------------------------------------------------------------------------
  resetInst(I) {
    for (const n of IDX) { this.setOff(I, n, V3(0, 0, 0)); I.mats[n].emissiveIntensity = 0; }
    for (const c of I.cut) c.set(0, 0, 0, 0);
    for (const m of Object.values(I.parts)) { m.visible = false; m.position.set(0, 0, 0); m.quaternion.identity(); m.scale.setScalar(1); if (m.material.userData.op0 === undefined) m.material.userData.op0 = m.material.opacity;
      m.material.opacity = m.material.userData.op0; if (m.material.emissive) { if (m.material.userData.ei0 === undefined) m.material.userData.ei0 = m.material.emissiveIntensity; m.material.emissiveIntensity = m.material.userData.ei0; } }
    for (const gm of [...Object.values(I.ghosts), I.ghost11]) { gm.visible = false; gm.position.set(0, 0, 0); gm.quaternion.identity(); }
    I.gU.userData.u.uOpacity.value = 1; I.gL.userData.u.uOpacity.value = 1;
    for (const k of ['alU', 'alL']) { I[k].position.set(0, 0, 0); I[k].visible = false; }
    I.group.visible = true; for (const m of Object.values(this.bandM)) m.visible = false;
    this.cur = { off: {}, rot: null };
  }
  // lower incisor pose: translation per tooth (TM + plugs + whole + skinned gingiva / aligner) and optional rigid rotation of
  // the whole-tooth parts about point c (lab views only: the skinned gingiva / aligner follow translations only)
  pose(I, offs, rot = null) {
    this.cur = { off: offs, rot };
    for (const [n, o] of Object.entries(offs)) {
      const v = o.clone(); this.setOff(I, +n, v);
      const w = I.parts[`whole_${n}`]; if (w) w.position.copy(v);
      for (const s of ['R', 'L']) if (this.geo.hook[s].tooth === +n) I.parts[`hook_${s}`].position.copy(v);
    }
    if (rot) {
      const q = new THREE.Quaternion().setFromAxisAngle(rot.axis, rot.ang);
      for (const n of [42, 41, 31, 32]) { const w = I.parts[`whole_${n}`], o = offs[n] || V3(0, 0, 0);
        w.quaternion.copy(q); w.position.copy(rot.c.clone().sub(rot.c.clone().applyQuaternion(q)).add(o)); }
    }
  }
  segOff(d) { const o = {}; for (const n of [42, 41, 31, 32]) o[n] = this.AXS.clone().multiplyScalar(d); return o; }   // intrusion of the segment (+ = apical)
  frogOff(stage, u, conv) {   // displayed staging state: stage index (0..), progress u within it; display scale = DI / 0.6
    const S = this.geo.staging, step = this.DI / 3 * 1, o = {};   // 0.2 mm real per stage -> DI/3 displayed
    for (const n of [42, 41, 31, 32]) {
      const list = conv ? S.conv : S.frog; let d = 0;
      list.forEach((st, i) => { if (st.includes(n) || st.includes(String(n))) d += step * (i < stage ? 1 : i === stage ? easeInOut(u) : 0); });
      o[n] = this.AXS.clone().multiplyScalar(d);
    }
    return o;
  }
  mandOff(ph, base = {}) {   // per-tooth translations approximating a mandibular rotation ph (rad) about the schematic hinge
    const q = new THREE.Quaternion().setFromAxisAngle(this.HAX, ph), o = {};
    for (const n of IDX) if (n > 30) { const b = base[n] || V3(0, 0, 0), c = this.P[n].crown_c.clone().add(b);
      o[n] = c.clone().sub(this.HINGE).applyQuaternion(q).add(this.HINGE).sub(c).add(b); }
    return o;
  }
  Coff(k) { const o = {}; for (const [n, v] of Object.entries(this.geo.poses.C.off)) o[n] = VA(v).multiplyScalar(k); return o; }
  tipNow(n = 41) {   // current incisal tip of a lower incisor (pose aware)
    const o = this.cur.off[n] || V3(0, 0, 0), p = this.TIP[n].clone();
    if (this.cur.rot) { const r = this.cur.rot, q = new THREE.Quaternion().setFromAxisAngle(r.axis, r.ang); p.sub(r.c).applyQuaternion(q).add(r.c); }
    return p.add(o);
  }
  wholeLower(I, on, ns = [43, 42, 41, 31, 32, 33]) {   // lower anterior: whole teeth (roots) instead of the clinical crowns
    for (const n of ns) { I.teeth[n].visible = !on; if (I.plugs[n]) I.plugs[n].visible = !on; this.show(I, `whole_${n}`, on ? 1 : 0); }
  }
  ghosts(I, a, ns = [42, 41, 31, 32]) { if (a <= 0.01) return; for (const n of ns) { const gm = I.ghosts[n]; gm.visible = true; gm.material.opacity = 0.4 * a; } }
  band(side, A_, B_, S_, r = 0.32, hw = 0.55) {   // closed elastic loop: two strands A->B spread along S, wrapped at both ends
    const T = B_.clone().sub(A_).normalize(), pts = [], N = 10;
    const ends = (c, tv, sgn) => { for (let j = 1; j < 12; j++) { const th = Math.PI * j / 12; pts.push(c.clone().addScaledVector(S_, sgn * hw * Math.cos(th)).addScaledVector(tv, sgn * hw * Math.sin(th))); } };
    for (let i = 0; i <= N; i++) pts.push(A_.clone().lerp(B_, i / N).addScaledVector(S_, hw));
    ends(B_, T, 1);
    for (let i = N; i >= 0; i--) pts.push(A_.clone().lerp(B_, i / N).addScaledVector(S_, -hw));
    ends(A_, T, -1);
    const m = this.bandM[side]; m.geometry.dispose(); m.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true, 'catmullrom', 0.5), 160, r, 10, true); m.visible = true;
  }
  hookNeck(s) { const h = this.geo.hook[s], o = this.cur.off[h.tooth] || V3(0, 0, 0); return VA(h.neck).add(o); }
  scrNeck(s) { return VA(this.geo.tad[s].neck); }

  // ---------- update ---------------------------------------------------------------------------------------------
  panels(t) {
    if (t >= SC.s1b && t < SC.s2) return ['L', 'R'];
    if (t >= SC.s2 && t < SC.s3) return ['A', 'B', 'C'];
    if (t >= SC.s3 && t < SC.s4) return ['L', 'R'];
    if (t >= CUE.nezhel - 0.3 && t < SC.s5) return ['L', 'R'];
    if (t >= CUE.l9 && t < SC.s6) return ['L', 'R'];
    if (t >= SC.s6 && t < SC.s7) return ['L', 'R'];
    return null;
  }
  update(t, side = null) {
    const I = this.I, B = '#3d8fe8', O = '#e08a2e', R = '#d9553e', G = '#3fbf80', DI = this.DI;
    this.resetInst(I); this.jaw(I, true, true);
    if (t < SC.s1b) {                                  // S01a hook: deep bite, both arches, lower roots through translucent gingiva
      this.wholeLower(I, true); this.gum(I, 1); I.gL.userData.u.uOpacity.value = 0.38;
      for (const n of [42, 41, 31, 32]) this.tint(I, n, B, 0.22 * ramp(t, 0.6, 1.2));
    } else if (t < SC.s2) {                            // S01b split: A true intrusion vs B labial tipping (same overbite change)
      this.jaw(I, false, false); this.wholeLower(I, true, [42, 41, 31, 32]);
      const k = easeInOut(ramp(t, 3.7, 5.9));
      if (side === 'L') this.pose(I, this.segOff(DI * k)); else this.pose(I, {}, { axis: this.KS, ang: this.THB * k, c: this.CSB });
      this.ghosts(I, ramp(t, 3.4, 3.8));
      for (const n of [42, 41, 31, 32]) this.tint(I, n, side === 'L' ? G : O, 0.25 * k);
    } else if (t < SC.s3) {                            // S02 A / B / C
      this.jaw(I, false, false); this.wholeLower(I, true, [42, 41, 31, 32]);
      const ka = easeInOut(ramp(t, CUE.intrd - 0.3, CUE.intrd + 1.2)), kb = easeInOut(ramp(t, CUE.naklon - 0.2, CUE.naklon + 1.1)), kc = easeInOut(ramp(t, CUE.ekstr - 0.2, CUE.ekstr + 1.1));
      if (side === 'A') this.pose(I, this.segOff(DI * ka));
      else if (side === 'B') this.pose(I, {}, { axis: this.KS, ang: this.THB * kb, c: this.CSB });
      else this.pose(I, this.Coff(kc));
      this.ghosts(I, 1);
      const k = { A: ka, B: kb, C: kc }[side], col = { A: G, B: O, C: O }[side];
      for (const n of [42, 41, 31, 32]) this.tint(I, n, col, 0.25 * k);
    } else if (t < SC.s4) {                            // S03 root control: native 41 + schematic alveolus; A axial / B tipping
      this.jaw(I, false, false); this.show(I, 'lab_41');
      const S8 = this.geo.s08, k = easeInOut(ramp(t, CUE.kray - 0.2, CUE.kornya + 0.4)), m = I.parts.lab_41;
      if (side === 'L') m.position.copy(VA(S8.e2).multiplyScalar(S8.A_mm * k));
      else { const q = new THREE.Quaternion().setFromAxisAngle(VA(S8.axis).normalize(), S8.B_deg * D2R * k), c = VA(S8.crm); m.quaternion.copy(q); m.position.copy(c.clone().sub(c.clone().applyQuaternion(q))); }
      this.tint41 = side === 'L' ? G : R;
    } else if (t < SC.s5) {                            // S04 force system on 41 (deep-bite baseline): lab section
      this.jaw(I, false, false); this.show(I, 'whole_41');
      const sp = this.panels(t);
      if (sp) { const f = this.geo.s03.forces[side === 'L' ? 'vertical_incisal' : 'lingual_line'], k = easeInOut(ramp(t, CUE.nezhel - 0.2, CUE.moment + 0.6));
        const q = new THREE.Quaternion().setFromAxisAngle(VA(f.moment_axis).normalize(), 6 * D2R * k), c = VA(this.geo.cr['41'].crm), w = I.parts.whole_41;
        w.quaternion.copy(q); w.position.copy(c.clone().sub(c.clone().applyQuaternion(q))); I.ghosts[41].visible = true; I.ghosts[41].material.opacity = 0.35; }
    } else if (t < SC.s6) {                            // S05 H2 + anchorage: lower arch, A without / B with retention attachments
      this.jaw(I, false, true); this.al(I, 'alL', t < CUE.l9 ? 0.0 : 0.75 * ramp(t, CUE.l9, CUE.l9 + 0.4));
      for (const n of [42, 41, 31, 32]) this.tint(I, n, B, 0.3 * ramp(t, SC.s5 + 0.2, SC.s5 + 0.7));
      const ra = ramp(t, CUE.opor - 0.5, CUE.opor);
      for (const n of [33, 34, 35, 36, 37, 43, 44, 45, 46, 47]) this.tint(I, n, O, 0.28 * ra);
      if (side === 'L') { const e = 0.6 * easeInOut(ramp(t, CUE.opor - 0.2, CUE.opor + 0.8)), o = {};
        for (const n of [34, 35, 36, 37, 44, 45, 46, 47]) o[n] = this.P[n].apical.clone().normalize().multiplyScalar(-e); this.pose(I, o); }
      if (side === 'R') { const a = ramp(t, CUE.l9 + 0.6, CUE.l9 + 1.0); for (const n of [36, 46, 33, 43]) { this.show(I, `att_${n}`, a); this.show(I, `pocket_${n}`, a); } }
    } else if (t < SC.s7) {                            // S06 conventional vs frog staging (display x DI/0.6)
      this.jaw(I, false, true); this.al(I, 'alL', 0.7);
      const T0 = SC.s6 + 1.35, T1 = SC.s7 - 0.15, conv = side === 'L', n = conv ? 3 : 6, f = clamp01((t - T0) / (T1 - T0)) * n;
      const st = Math.min(n - 1, Math.floor(f)), u = f >= n ? 1 : f - st;
      this.pose(I, this.frogOff(t < T0 ? -1 : st, t < T0 ? 0 : u, conv));
      this.stage = { st: t < T0 ? -1 : st, u };
      const act = t < T0 ? [] : (conv ? this.geo.staging.conv : this.geo.staging.frog)[st].map(Number);
      for (const k of [42, 41, 31, 32]) this.tint(I, k, B, act.includes(k) ? 0.4 : 0.06);
      for (const k of [33, 43, 34, 44]) this.tint(I, k, O, 0.18);
    } else if (t < SC.s8) {                            // S07 bite ramps: mandible closes onto the palatal ramps of the upper aligner
      this.al(I, 'alU', 0.8); this.show(I, 'ramp_11'); this.show(I, 'ramp_21');
      const ph = (this.geo.ramps.deg + 1.6 * (1 - easeOut(ramp(t, SC.s7 + 0.2, SC.s7 + 1.1)))) * D2R;
      this.pose(I, this.mandOff(ph));
      const c = ramp(t, SC.s7 + 1.0, SC.s7 + 1.3);
      for (const k of ['ramp_11', 'ramp_21']) I.parts[k].material.emissiveIntensity = 0.5 * c;
      for (const n of [41, 31]) this.tint(I, n, B, 0.35 * c);
      for (const n of [36, 46, 35, 45, 16, 26, 15, 25]) this.tint(I, n, G, 0.22 * ramp(t, SC.s7 + 1.4, SC.s7 + 1.8));
    } else if (t < SC.s9) {                            // S08 TAD-assisted intrusion
      this.jaw(I, true, true); this.wholeLower(I, true); I.gL.userData.u.uOpacity.value = lerp(1, 0.42, ramp(t, CUE.dop - 0.4, CUE.dop + 0.3));
      I.gU.userData.u.uOpacity.value = 0.0; for (const n of IDX) if (n < 30) { I.teeth[n].visible = false; if (I.plugs[n]) I.plugs[n].visible = false; }
      this.al(I, 'alL', 0.7);
      const T = this.tT = { scrR: CUE.mini - 0.5, scrL: CUE.mini - 0.15, hook: CUE.mini + 0.35, elR: CUE.mini + 0.8, elL: CUE.mini + 1.1, el1: CUE.mini + 1.6, vec: CUE.napr - 0.1, path: CUE.tyagi + 0.1, move: CUE.korney - 0.2 };
      const k = easeInOut(ramp(t, T.move, T.move + 2.0)); this.pose(I, this.segOff(this.DI * 0.6 * k));
      for (const [s, t0] of [['R', T.scrR], ['L', T.scrL]]) { const a = ramp(t, t0, t0 + 0.3); if (a > 0.01) { const m = I.parts[`screw_${s}`]; m.visible = true; m.scale.setScalar(Math.max(0.05, easeOut(a))); } }
      for (const s of ['R', 'L']) this.show(I, `hook_${s}`, ramp(t, T.hook - 0.3, T.hook));
      for (const [s, t0] of [['R', T.elR], ['L', T.elL]]) { const a = easeInOut(ramp(t, t0, t0 + 0.5)); if (a > 0.01) {
        const A_ = this.hookNeck(s), B_ = A_.clone().lerp(this.scrNeck(s), a), S_ = B_.clone().sub(A_).cross(VA(this.geo.hook[s].n)).normalize();
        this.band(s, A_, B_, S_, this.geo.tad_statics.r_tube, 0.45); } }
      for (const n of [42, 41, 31, 32]) this.tint(I, n, B, 0.22 * ramp(t, T.vec, T.vec + 0.3));
      this.ghosts(I, win(t, T.move, SC.s9, 0.3, 0.3) * 0.8);
    } else if (t < SC.s10) {                           // S09 principles, each with a 3D action
      this.jaw(I, false, true); this.wholeLower(I, true); I.gL.userData.u.uOpacity.value = 0.45; this.al(I, 'alL', 0.6);
      const cur = PRINCIPLES.findLastIndex((p) => t >= p.at - 0.1);
      const k = cur < 0 ? easeInOut(ramp(t, SC.s9 + 0.6, CUE.l15)) : 1;
      if (cur === 3) { const s = (t - PRINCIPLES[3].at) / 0.6, o = this.frogOff(Math.min(1, Math.floor(s)), clamp01(s - Math.floor(s)), false); for (const n in o) o[n].add(this.AXS.clone().multiplyScalar(this.DI * 0.4)); this.pose(I, o); }
      else this.pose(I, this.segOff(this.DI * 0.4 * k));
      this.ghosts(I, cur < 0 ? win(t, SC.s9, CUE.l15 + 0.3, 0.3, 0.3) : 0);
      for (const n of [42, 41, 31, 32]) this.tint(I, n, B, 0.25);
      if (cur === 2) for (const n of [33, 34, 35, 36, 43, 44, 45, 46]) this.tint(I, n, O, 0.3);
    } else {                                           // S10 open loop: upper central incisor, crown stable while the root moves (torque)
      this.jaw(I, false, false); this.show(I, 'whole_11');
      const T = this.geo.torque, k = Math.sin(Math.PI * 2 * clamp01((t - CUE.torka + 0.4) / 2.6)) * ramp(t, CUE.torka - 0.4, CUE.torka), m = I.parts.whole_11;
      const q = new THREE.Quaternion().setFromAxisAngle(VA(T.axis).normalize(), T.deg * D2R * k), c = VA(T.c);
      m.quaternion.copy(q); m.position.copy(c.clone().sub(c.clone().applyQuaternion(q)));
      I.ghost11.visible = true; I.ghost11.material.opacity = 0.35 * ramp(t, CUE.torka - 0.4, CUE.torka);
    }
  }

  // ---------- cameras -------------------------------------------------------------------------------------------
  azOf(v) { return Math.atan2(-v.x, v.z) / D2R; }
  cam(t) {
    const P = this.P, c = (ns, key = 'crown_c') => ns.reduce((s, n) => s.add(P[n][key]), V3(0, 0, 0)).multiplyScalar(1 / ns.length);
    const ANT = c([12, 11, 21, 22, 42, 41, 31, 32]).toArray(), RSIDE = c([11, 41, 13, 43, 16, 46]).toArray();
    const SEG = c([42, 41]).lerp(VA(this.geo.cr['41'].crm), 0.45).toArray(), SEGC = c([42, 41, 31, 32]).lerp(this.CSB, 0.45).toArray();
    const S8 = this.geo.s08, LAB = VA(S8.org).lerp(VA(S8.crm), 0.55).toArray(), F41 = VA(this.geo.s03.org).lerp(VA(this.geo.cr['41'].crm), 0.5).toArray();
    const LOW = c([36, 46, 41, 31]).toArray(), LOWA = c([33, 43, 42, 41, 31, 32]).toArray(), TAD = c([43, 42, 41, 31, 32, 33]).lerp(VA(this.geo.tad.R.neck).lerp(VA(this.geo.tad.L.neck), 0.5), 0.45).toArray();
    const U11 = VA(this.geo.torque.c).lerp(VA(this.geo.torque.apex), 0.4).toArray();
    let k;
    if (t < SC.s1b) k = [orbit(0, ANT, 64, 2, 235), orbit(SC.s1b, ANT, 70, 1, 205)];
    else if (t < SC.s2) k = [orbit(SC.s1b, SEGC, 84, 0, 165), orbit(SC.s2, SEGC, 86, 0, 160)];
    else if (t < SC.s3) k = [orbit(SC.s2, SEGC, 86, 0, 205), orbit(SC.s3, SEGC, 88, 0, 200)];
    else if (t < SC.s4) k = [orbit(SC.s3, LAB, 88, 0, 150), orbit(SC.s4, LAB, 90, 0, 146)];
    else if (t < SC.s5) k = this.panels(t) ? [orbit(CUE.nezhel - 0.3, F41, 88, 0, 150), orbit(SC.s5, F41, 90, 0, 146)]
      : [orbit(SC.s4, F41, 70, 2, 118), orbit(CUE.vne, F41, 88, 0, 104), orbit(CUE.nezhel - 0.3, F41, 90, 0, 106)];
    else if (t < SC.s6) k = this.panels(t) ? [orbit(CUE.l9, LOW, 16, 58, 340), orbit(SC.s6, LOW, 10, 56, 330)] : [orbit(SC.s5, LOW, 30, 46, 190), orbit(CUE.l9, LOW, 20, 52, 200)];
    else if (t < SC.s7) k = [orbit(SC.s6, LOWA, 0, 10, 190), orbit(SC.s7, LOWA, 0, 12, 184)];
    else if (t < SC.s8) k = [orbit(SC.s7, RSIDE, 82, 1, 165), orbit(SC.s8, RSIDE, 86, 0, 158)];
    else if (t < SC.s9) { const T0 = SC.s8; k = [orbit(T0, TAD, 10, 6, 180), orbit(CUE.mini - 0.6, TAD, 22, 4, 145), orbit(CUE.mini + 1.2, TAD, 28, 2, 138), orbit(CUE.korney, TAD, 14, 2, 152), orbit(SC.s9, TAD, 6, 4, 162)]; }
    else if (t < SC.s10) k = [orbit(SC.s9, TAD, 8, 8, 168), orbit(SC.s10, TAD, 0, 10, 162)];
    else k = [orbit(SC.s10, U11, 92, 0, 120), orbit(SC.end, U11, 96, 0, 112)];
    return camAt(k, t);
  }
  viewDYAt(t) {
    if (t < SC.s1b) return 40;
    if (t < SC.s3) return -10;
    if (t < SC.s4) return -20;
    if (t < SC.s5) return -30;
    if (t < SC.s6) return 30;
    if (t < SC.s7) return 110;
    if (t < SC.s8) return 40;
    if (t < SC.s9) return -40;
    if (t < SC.s10) return 20;
    return 0;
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
    if (t < SC.s2) return win(t, SC.s1b, SC.s2, 0.25, 0.25);
    if (t < SC.s3) return win(t, SC.s2, SC.s3, 0.25, 0.25);
    if (t < SC.s4) return win(t, SC.s3, SC.s4, 0.25, 0.25);
    if (t < SC.s5) return win(t, CUE.nezhel - 0.3, SC.s5, 0.25, 0.25);
    if (t < SC.s6) return win(t, CUE.l9, SC.s6, 0.25, 0.25);
    return win(t, SC.s6, SC.s7, 0.25, 0.25);
  }
  splitFrame(t, sp) {
    const x = this.ctx, n = sp.length, a = this.splitA(t), ink = this.ink;
    x.save(); x.globalAlpha *= a; x.fillStyle = 'rgba(255,255,255,0.5)';
    for (let i = 1; i < n; i++) x.fillRect(i * W / n - 1.5, 560, 3, 880);
    x.restore();
    const two = (l, r, cl, cr, y = 620, s = 32) => { this.label(l, W / 4, y, fitFontPx(x, l, s, (q) => `800 ${q}px ${F}`, 2, 500), cl, a, 800, 2); this.label(r, 3 * W / 4, y, fitFontPx(x, r, s, (q) => `800 ${q}px ${F}`, 2, 500), cr, a, 800, 2); };
    if (t < SC.s2) two('A · TRUE INTRUSION', 'B · НАКЛОН РЕЗЦОВ', ink.green, ink.orange);
    else if (t < SC.s3) {
      const L = [['A', 'истинная интрузия', ink.green], ['B', 'наклон резцов', ink.orange], ['C', 'экструзия боковых', ink.orange]];
      L.forEach(([k, s, c], i) => { this.label(k, (i + 0.5) * W / 3, 610, 52, c, a, 800, 2); this.label(s, (i + 0.5) * W / 3, 652, 23, ink.text, a, 700, 0.5); });
    } else if (t < SC.s4) two('A · КОНТРОЛЬ КОРНЯ', 'B · НАКЛОН', ink.green, ink.red);
    else if (t < SC.s5) two('ВЕСТИБУЛЯРНЕЕ ЦС', 'ОРАЛЬНЕЕ ЦС', ink.text, ink.text, 620, 30);
    else if (t < SC.s6) two('A · БЕЗ АТТАЧМЕНТОВ', 'B · РЕТЕНЦИЯ ОПОРЫ', ink.text, ink.blue, 620, 30);
    else two('CONVENTIONAL', 'FROG STAGING', ink.text, ink.blue, 620, 40);
  }
  bands(t) {   // graphite bands behind the top type block and the keyword row
    const x = this.ctx, sp = this.panels(t);
    const topA = Math.max(sp ? 0.85 : 0, t < SC.s1b ? 0.8 : 0, t >= SC.s4 ? 0.75 : 0);
    let g = x.createLinearGradient(0, 0, 0, 720); g.addColorStop(0, `rgba(2,6,13,${0.92 * topA})`); g.addColorStop(0.6, `rgba(2,6,13,${0.55 * topA})`); g.addColorStop(1, 'rgba(2,6,13,0)');
    x.fillStyle = g; x.fillRect(0, 0, W, 720);
    let kw = 0; for (const k of KEYWORDS) { const s = keywordState(k, t); if (s) kw = Math.max(kw, s.alpha); }
    kw = Math.max(kw, sp ? 0.7 : 0, t >= SC.s4 ? 0.75 : 0);
    if (kw > 0) { x.save(); x.translate(495, 1440); x.scale(1, 0.5); g = x.createRadialGradient(0, 0, 0, 0, 0, 700);
      g.addColorStop(0, `rgba(2,6,13,${0.85 * kw})`); g.addColorStop(0.55, `rgba(2,6,13,${0.55 * kw})`); g.addColorStop(1, 'rgba(2,6,13,0)');
      x.fillStyle = g; x.fillRect(-700, -700, 1400, 1400); x.restore(); }
  }
  overlaySeries(t) {
    const ink = this.ink;
    if (t < SC.s2) {   // S01: problem title from the first frame; series identity on «седьмая»
      const a = win(t, -1, SC.s2, 0.3, 0.4);
      this.title2l(a, 'ГЛУБОКИЙ ПРИКУС:', 'ЧТО ИЗМЕНИЛОСЬ?', ink.text, ink.blue, 300, 64, 72);
      const b = a * ramp(t, CUE.sed - 0.2, CUE.sed + 0.4);
      this.label('ALIGNER SCIENCE · 07/10', 495, 476, 34, ink.sub, b, 700, 6);
      this.bar(502, 7, b);
    }
    if (t >= SC.s2 && t < SC.s3) this.title2l(win(t, SC.s2, SC.s3, 0.25, 0.25), 'РАСКРЫТИЕ ПРИКУСА', '≠ ИСТИННАЯ ИНТРУЗИЯ', ink.text, ink.green, 300, 62, 64);
    if (t >= SC.s3 && t < SC.s4) this.title2l(win(t, SC.s3, SC.s4, 0.25, 0.25), 'КОНТРОЛИРУЙТЕ НЕ ТОЛЬКО КРАЙ —', 'ПОЛОЖЕНИЕ КОРНЯ', ink.text, ink.blue, 300, 46, 66);
    if (t >= SC.s4 && t < SC.s5) this.title2l(win(t, SC.s4, SC.s5, 0.25, 0.25), 'СИЛА ВНЕ ЦС', '= МОМЕНТ', ink.text, ink.red, 300, 66, 74);
    if (t >= SC.s5 && t < CUE.l9 + 0.1) this.title2l(win(t, SC.s5, CUE.l9 + 0.1, 0.2, 0.25), 'КАК УЛУЧШИТЬ', 'КОНТРОЛЬ?', ink.text, ink.blue, 300, 70, 80);
    if (t >= CUE.l9 && t < SC.s6) this.title2l(win(t, CUE.l9, SC.s6, 0.25, 0.25), 'СТАБИЛЬНАЯ ОПОРА', 'КОНТРОЛЬ РЕТЕНЦИИ', ink.orange, ink.text, 300, 60, 56);
    if (t >= SC.s6 && t < SC.s7) this.title2l(win(t, SC.s6, SC.s7, 0.25, 0.25), 'РАСПРЕДЕЛЯЙТЕ', 'АКТИВАЦИЮ', ink.text, ink.blue, 300, 66, 74);
    if (t >= SC.s7 && t < SC.s8) this.title2l(win(t, SC.s7, SC.s8, 0.2, 0.25), 'НАКУСОЧНЫЕ ПЛОЩАДКИ', 'КАППЫ', ink.text, ink.text, 300, 56, 70);
    if (t >= SC.s8 && t < SC.s9) {
      const a = win(t, SC.s8, SC.s9, 0.2, 0.3);
      if (t < CUE.l13 + 0.3) this.title2l(a * win(t, SC.s8, CUE.l13 + 0.3, 0.2, 0.3), 'НО ЧТО ДЕЛАТЬ,', 'ЕСЛИ ЭЛАЙНЕРА МАЛО?', ink.text, ink.blue, 300, 66, 58);
      else this.title2l(a * win(t, CUE.l13, SC.s9, 0.3, 0.3), 'МИНИ-ВИНТЫ', 'ПО ПОКАЗАНИЯМ', ink.blue, ink.text, 300, 72, 56);
    }
    if (t >= SC.s9 && t < SC.s10) this.title2l(win(t, SC.s9, SC.s10, 0.3, 0.3), 'ИНТРУЗИЯ — ЭТО КОНТРОЛЬ', 'СИСТЕМЫ СИЛ', ink.text, ink.blue, 300, 54, 76);
    const a10 = t >= SC.s10 ? win(t, SC.s10 + 0.1, OUTRO_T0 + 0.2, 0.45, 0.5) : 0;
    if (a10 > 0) {
      this.title2l(a10, 'КАК УПРАВЛЯТЬ', 'ПОЛОЖЕНИЕМ КОРНЯ?', ink.text, ink.text, 300, 64, 60);
      const b = a10 * ramp(t, CUE.torka - 0.2, CUE.torka + 0.4);
      this.label('TORQUE — 08/10', 495, 476, 40, ink.blue, b, 800, 5);
      this.bar(502, 8, b, t);
    }
  }

  lights(S, k = 2.3) {
    const key = new THREE.DirectionalLight('#fff6ec', k); key.position.set(-40, 60, 90); key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048); Object.assign(key.shadow.camera, { left: -90, right: 90, top: 90, bottom: -90, near: 10, far: 400 });
    key.shadow.bias = -0.0004; key.shadow.radius = 4;
    const rim = new THREE.DirectionalLight('#8fc0ff', 1.5); rim.position.set(50, 30, -80);
    const fill = new THREE.DirectionalLight('#ffffff', 0.6); fill.position.set(60, -30, 60);
    const top = new THREE.DirectionalLight('#ffffff', 0.9); top.position.set(10, 90, 30);       // occlusal views of the lower arch
    const side = new THREE.DirectionalLight('#ffffff', 0.8); side.position.set(-90, 10, 20);     // right lateral views
    S.add(key, rim, fill, top, side, new THREE.HemisphereLight('#ffffff', '#1b2a44', 0.35));
  }

  // ---------- 3D-anchored overlay ------------------------------------------------------------------------------
  vec(p, d, col, a, len = 4, w = 9, head = 24) { if (a > 0.01) this.arrow(this.proj(p.clone().addScaledVector(d, -len)), this.proj(p), col, w, a, head); }
  vecOut(p, d, col, a, len = 4, w = 9, head = 24) { if (a > 0.01) this.arrow(this.proj(p), this.proj(p.clone().addScaledVector(d, len)), col, w, a, head); }
  crZone(c0, c1, cm, a) {   // centre of resistance: conditional zone (not a fixed point)
    if (a <= 0.01) return; const p0 = this.proj(c0), p1 = this.proj(c1), pm = this.proj(cm), x = this.ctx;
    x.save(); x.globalAlpha *= a * 0.5; x.strokeStyle = '#ffd23c'; x.lineWidth = 24; x.lineCap = 'round'; x.shadowColor = '#ffd23c'; x.shadowBlur = 18;
    x.beginPath(); x.moveTo(p0.x, p0.y); x.lineTo(p1.x, p1.y); x.stroke(); x.restore();
    this.dot(pm, '#ffd23c', 9, a); this.dot(pm, 'rgba(0,0,0,0.55)', 3.5, a);
    return pm;
  }
  obMark(a, col) {   // overbite: upper incisal-edge level (11) vs current lower incisal tip (41), live value
    if (a <= 0.01) return; const x = this.ctx, u = this.proj(this.TIP['11']), l = this.proj(this.tipNow(41)), x0 = this.vp.x0, w = this.vp.w;
    this.dashed({ x: x0 + 18, y: u.y }, { x: x0 + w - 18, y: u.y }, 'rgba(255,255,255,0.8)', 3, a, [10, 8]);
    const mx = Math.min(x0 + w - 40, l.x + 0.28 * w);
    x.save(); x.globalAlpha *= a; x.strokeStyle = col; x.lineWidth = 4; x.lineCap = 'round';
    x.beginPath(); x.moveTo(l.x + 12, l.y); x.lineTo(mx + 10, l.y); x.moveTo(mx, l.y); x.lineTo(mx, u.y); x.stroke(); x.restore();
    const ob = (this.tipNow(41).y - this.TIP['11'].y);
    this.label(`${ob.toFixed(1).replace('.', ',')} мм`, mx - (w < 400 ? 4 : 10), (l.y + u.y) / 2 + 12, w < 400 ? 30 : 38, col, a, 800, 1, 'right');
  }

  overlay(t, side) {
    const ink = this.ink, P = this.P, G = this.geo;
    if (t < SC.s1b) {                                  // S01a hook
      const a = win(t, 0.2, SC.s1b, 0.3, 0.2);
      this.obMark(a * ramp(t, 0.4, 0.9), ink.orange);
      const sp = [47, 46, 45, 44, 43].map((n) => this.proj(P[n].cusp)), pts = [...sp, this.proj(this.TIP['42'])], x = this.ctx, sa = a * ramp(t, 1.1, 1.6);
      if (sa > 0.01) { x.save(); x.globalAlpha *= sa; x.strokeStyle = ink.blue; x.lineWidth = 4; x.setLineDash([12, 9]); x.beginPath(); x.moveTo(pts[0].x, pts[0].y);
        for (let i = 1; i < pts.length; i++) { const m = { x: (pts[i - 1].x + pts[i].x) / 2, y: (pts[i - 1].y + pts[i].y) / 2 }; x.quadraticCurveTo(pts[i - 1].x, pts[i - 1].y, m.x, m.y); }
        x.lineTo(pts[pts.length - 1].x, pts[pts.length - 1].y); x.stroke(); x.restore(); }
      this.chip('кривая Шпее', { x: 300, y: 1290 }, sp[2], sa, { size: 24, color: ink.blue });
      this.chip('корни нижних резцов', { x: 700, y: 1290 }, this.proj(VA(G.cr['41'].apex)), a * ramp(t, 1.6, 2.0), { size: 24 });
      this.caption('схема · демонстративный глубокий прикус 5 мм', a, 1400);
    } else if (t < SC.s2) {                            // S01b split A / B
      const a = win(t, SC.s1b + 0.1, SC.s2, 0.25, 0.25), L = side === 'L';
      this.obMark(a, L ? ink.green : ink.orange);
      const ap = VA(G.cr['41'].apex), cur = L ? ap.clone().add(this.AXS.clone().multiplyScalar(this.DI * easeInOut(ramp(t, 3.7, 5.9))))
        : ap.clone().sub(this.CSB).applyQuaternion(new THREE.Quaternion().setFromAxisAngle(this.KS, this.THB * easeInOut(ramp(t, 3.7, 5.9)))).add(this.CSB);
      this.glow(this.proj(cur), L ? ink.green : ink.red, 26, a * ramp(t, 5.0, 5.6));
      this.chip(L ? 'корень — по оси' : 'корень — язычно', { x: L ? W / 4 : 3 * W / 4, y: 1330 }, this.proj(cur), a * ramp(t, 5.4, 5.9), { size: 22, color: L ? ink.green : ink.red });
      if (!L) this.caption('схема · одинаковое раскрытие прикуса · разное положение корня · угол наклона утрирован', a, 1405);
    } else if (t < SC.s3) {                            // S02 A / B / C
      const a = win(t, SC.s2 + 0.1, SC.s3, 0.25, 0.25), col = side === 'A' ? ink.green : ink.orange;
      this.obMark(a, col);
      if (side === 'C') {
        const kc = ramp(t, CUE.ekstr - 0.2, CUE.ekstr + 0.6), cx = 5 * W / 6;
        this.arrow({ x: cx - 40, y: 1250 }, { x: cx - 40, y: 1180 }, ink.orange, 8, a * kc, 22);
        this.label('боковые', cx + 30, 1205, 22, ink.orange, a * kc, 700, 0.5); this.label('зубы ↑', cx + 30, 1235, 22, ink.orange, a * kc, 700, 0.5);
        this.label('поворот н/ч', cx, 1290, 21, ink.sub, a * kc, 600, 0.5);
      }
      if (side === 'B') this.caption('Fracchia et al. 2025 · систематический обзор, 8 исследований · интрузия нижних резцов 0,4–1,5 мм\nпредсказуемость 35–65 % · без метаанализа (гетерогенность) · схема: смещения демонстративны', a * ramp(t, SC.s2 + 0.6, SC.s2 + 1.2), 1405);
    } else if (t < SC.s4) {                            // S03 root control: section of native 41 in the schematic alveolus
      const S8 = G.s08, a = win(t, SC.s3 + 0.1, SC.s4, 0.25, 0.25), k = easeInOut(ramp(t, CUE.kray - 0.2, CUE.kornya + 0.4)), L = side === 'L';
      const out = S8.bone_out.map((v) => this.proj(VA(v))), inn = S8.bone_in.map((v) => this.proj(VA(v)));
      const px = Math.hypot(this.proj(VA(S8.org)).x - this.proj(VA(S8.org).addScaledVector(VA(S8.e1), 1)).x, this.proj(VA(S8.org)).y - this.proj(VA(S8.org).addScaledVector(VA(S8.e1), 1)).y);
      this.poly(out, 'rgba(220,206,180,0.10)', 'rgba(236,226,206,0.75)', Math.max(4, px * S8.cortex_mm), a);
      this.poly(inn, null, 'rgba(236,226,206,0.35)', 2, a, [6, 6]);
      const R = S8.root.map(VA), tr = (v) => L ? v.clone().addScaledVector(VA(S8.e2), S8.A_mm * k) : v.clone().sub(VA(S8.crm)).applyQuaternion(new THREE.Quaternion().setFromAxisAngle(VA(S8.axis).normalize(), S8.B_deg * D2R * k)).add(VA(S8.crm));
      this.poly(R.map((v) => this.proj(tr(v))), null, L ? ink.green : ink.red, 3, a * ramp(t, SC.s3 + 0.3, SC.s3 + 0.7));
      this.poly(R.map((v) => this.proj(v)), null, 'rgba(255,255,255,0.55)', 2, a * k, [7, 6]);
      const apx = R.reduce((m, v) => (v.clone().sub(VA(S8.org)).dot(VA(S8.e2)) > m.clone().sub(VA(S8.org)).dot(VA(S8.e2)) ? v : m), R[0]);
      this.glow(this.proj(tr(apx)), L ? ink.green : ink.red, 24, a * k);
      if (L) { this.chip('вестибулярная\nкортикальная пластинка', { x: 330, y: 1150 }, null, a, { size: 20 }); this.chip('корень в центре\nальвеолы', { x: 250, y: 1290 }, this.proj(tr(apx)), a * k, { size: 21, color: ink.green }); }
      else { this.chip('язычная\nкортикальная пластинка', { x: 760, y: 1150 }, null, a, { size: 20 }); this.chip('корень ближе\nк кортикальной пластинке', { x: 790, y: 1290 }, this.proj(tr(apx)), a * k, { size: 21, color: ink.red }); }
      if (!L) this.caption('схема · кость — условная оболочка · дегисценция не обязательна · универсального торка нет', a, 1405);
    } else if (t < SC.s5) {                            // S04 force system on 41
      const S3 = G.s03, CRi = G.cr['41'], sp = this.panels(t), a0 = win(t, SC.s4 + 0.1, SC.s5, 0.25, 0.25);
      const aSec = sp ? 0 : a0 * ramp(t, SC.s4 + 0.3, SC.s4 + 0.8);
      this.loop(S3.aligner, ink.blue, aSec * 0.9, 4, [9, 7]); this.loop(S3.tooth, 'rgba(255,255,255,0.85)', aSec, 2.5);
      const fv = S3.forces.vertical_incisal, F = VA(fv.F).normalize(), pf = VA(fv.p), crm = VA(CRi.crm);
      if (!sp) {
        const fa = ramp(t, CUE.silu - 0.2, CUE.silu + 0.3);
        this.crZone(VA(CRi.cr0), VA(CRi.cr1), crm, a0 * ramp(t, CUE.centra - 0.3, CUE.centra + 0.2));
        this.glow(this.proj(pf), ink.blue, 26, a0 * ramp(t, CUE.kontakt - 0.2, CUE.kontakt + 0.3));
        this.vec(pf, F, ink.blue, a0 * fa, 4.0, 10, 26);
        this.loa(pf, F, a0 * ramp(t, CUE.rezul - 0.1, CUE.rezul + 0.4), 'rgba(255,255,255,0.85)', 16);
        const thr = S3.forces.through_cr, ta = a0 * win(t, CUE.centra - 0.2, CUE.nezhel - 0.3, 0.3, 0.2);
        this.loa(VA(thr.p), VA(thr.F).normalize(), ta * 0.8, ink.green, 14);
        this.chip('через ЦС → без момента', { x: 300, y: 1200 }, this.proj(crm), ta, { size: 22, color: ink.green });
        this.lever(crm, pf, F, a0 * ramp(t, CUE.vne - 0.1, CUE.vne + 0.4), ink.orange);
        this.chip('ЦС — условная зона', { x: 760, y: 1020 }, this.proj(crm), a0 * ramp(t, CUE.centra, CUE.centra + 0.3), { size: 23, color: '#ffd23c' });
        this.chip('M = F × d', { x: 760, y: 1200 }, null, a0 * ramp(t, CUE.vne + 0.2, CUE.vne + 0.6), { size: 34, weight: 800 });
        this.chip('элайнер → контакт → зуб', { x: 495, y: 1300 }, null, a0 * win(t, CUE.kontakt - 0.2, CUE.rezul + 0.6, 0.3, 0.3), { size: 23, color: ink.blue });
        this.caption('схема · сечение 41 и каппы · интрузивная сила апикально (вниз для нижних резцов)\nзнак момента — статика жёсткого тела · без величин · не FEM', a0, 1405);
      } else {
        const a = win(t, CUE.nezhel - 0.3, SC.s5, 0.25, 0.25), f = S3.forces[side === 'L' ? 'vertical_incisal' : 'lingual_line'], p = VA(f.p), Fd = VA(f.F).normalize();
        this.crZone(VA(CRi.cr0), VA(CRi.cr1), crm, a);
        this.vec(p, Fd, ink.blue, a, 3.6, 9, 22); this.loa(p, Fd, a, 'rgba(255,255,255,0.8)', 16);
        this.lever(crm, p, Fd, a, ink.orange);
        this.arc3(crm, VA(f.moment_axis).normalize(), VA(G.teeth['41'].buccal), 5.0, 0.3, 0.3 + 1.2 * Math.PI, ink.red, 7, a * ramp(t, CUE.moment - 0.2, CUE.moment + 0.3));
        this.chip(side === 'L' ? 'коронка → вестибулярно' : 'коронка → орально', { x: side === 'L' ? W / 4 : 3 * W / 4, y: 1250 }, null, a * ramp(t, CUE.moment, CUE.moment + 0.3), { size: 22, color: ink.red });
        if (side === 'R') this.caption('наклон зависит от линии действия силы — не обязательный исход интрузии\nсхема · ЦС — зона 0,24–0,55 погружённой части корня (Tanne 1988; Schmidt 2026)', a, 1405);
      }
    } else if (t < SC.s6) {                            // S05 H2 + anchorage
      const sp = this.panels(t), a = sp ? win(t, CUE.l9, SC.s6, 0.25, 0.25) : win(t, SC.s5 + 0.1, CUE.l9 + 0.1, 0.25, 0.2);
      for (const n of [42, 41, 31, 32]) this.vec(P[n].cusp.clone().add(this.cur.off[n] || V3(0, 0, 0)).addScaledVector(P[n].apical.clone().normalize(), 2.2), P[n].apical.clone().normalize(), ink.blue, a, 3.4, 7, 18);
      if (sp) {
        const ra = a * ramp(t, CUE.opor - 0.5, CUE.opor);
        for (const n of [34, 36, 44, 46, 33, 43]) this.vecOut(P[n].cusp.clone().add(this.cur.off[n] || V3(0, 0, 0)), P[n].apical.clone().normalize().negate(), ink.orange, ra * (side === 'L' ? 1 : 0.7), 3.0, 7, 18);
        if (side === 'L') this.chip('реакция → опорные зубы:\nвозможна экструзия', { x: W / 4, y: 1270 }, null, ra, { size: 20, color: ink.orange });
        else {
          this.chip('горизонтальные\nна молярах', { x: 3 * W / 4 - 40, y: 1200 }, this.proj(VA(G.teeth['46'].crown_c)), a * ramp(t, CUE.l9 + 0.7, CUE.l9 + 1.1), { size: 20, color: ink.blue });
          this.chip('вертикальные на клыках', { x: 3 * W / 4, y: 1300 }, this.proj(VA(G.teeth['43'].crown_c)), a * ramp(t, CUE.l9 + 0.9, CUE.l9 + 1.3), { size: 20, color: ink.blue });
          this.caption('схема · дизайн аттачментов по FEA Felix et al. 2025 · реакция не устраняется полностью\nраспределение не рассчитано · универсальной схемы опоры нет', a, 1405);
        }
      } else this.chip('активные: 42 · 41 · 31 · 32', { x: 495, y: 1290 }, null, a * ramp(t, SC.s5 + 0.3, SC.s5 + 0.7), { size: 26, color: ink.blue });
    } else if (t < SC.s7) {                            // S06 staging + Felix FEA evidence
      const a = win(t, SC.s6 + 0.1, SC.s7, 0.25, 0.25), conv = side === 'L', n = conv ? 3 : 6, st = this.stage.st, x = this.ctx;
      const cx = conv ? W / 4 : 3 * W / 4, cw = conv ? 120 : 64, gap = 10, x0 = cx - (n * cw + (n - 1) * gap) / 2, y0 = 1130;
      x.save(); x.globalAlpha *= a;
      for (let i = 0; i < n; i++) { const done = i < st, on = i === st; x.fillStyle = on ? '#4AA3FF' : done ? 'rgba(74,163,255,0.45)' : 'rgba(255,255,255,0.16)';
        x.beginPath(); x.roundRect(x0 + i * (cw + gap), y0, cw, 22, 6); x.fill(); }
      x.restore();
      const lab = st < 0 ? (conv ? '42 · 41 · 31 · 32' : '—') : conv ? '42 + 41 + 31 + 32' : (st % 2 === 0 ? '42 + 32' : '41 + 31');
      this.label(`этап ${Math.max(0, st) + 1} / ${n}`, cx, y0 - 22, 24, ink.sub, a * (st >= 0 ? 1 : 0), 700, 1);
      this.label(lab, cx, y0 + 76, conv ? 30 : 40, conv ? ink.text : ink.blue, a * (st >= 0 ? 1 : 0), 800, 2);
      this.label(`${conv ? 3 : 6} × 0,2 мм → 0,6 мм на зуб`, cx, y0 + 122, 22, ink.sub, a * ramp(t, SC.s6 + 1.4, SC.s6 + 1.8), 600, 0.5);
      if (!conv) {
        const ea = a * ramp(t, CUE.frog - 0.3, CUE.frog + 0.3);
        this.label('Felix et al. 2025 · FINITE ELEMENT ANALYSIS', W / 2, 1330, 26, ink.text, ea, 700, 0.5);
        this.label('4 группы: обычная / frog · с аттачментами и без · 0,25 Н на зуб в модели', W / 2, 1364, 21, ink.sub, ea, 600, 0.3);
        this.label('в модели frog + аттачменты: меньше смещение апекса · не клиническое исследование', W / 2, 1396, 21, ink.sub, ea, 600, 0.3);
        this.label('схема · смещения утрированы · арифметика этапов, не назначение', W / 2, 1428, 20, ink.sub, a, 600, 0.3);
      }
    } else if (t < SC.s8) {                            // S07 bite ramps
      const a = win(t, SC.s7 + 0.1, SC.s8, 0.2, 0.25), c = ramp(t, SC.s7 + 1.0, SC.s7 + 1.3), R = G.ramps;
      for (const k of ['11', '21']) this.glow(this.proj(VA(R[k].pt)), ink.blue, 26, a * c * 0.9);
      this.chip('площадки — часть каппы', { x: 330, y: 1130 }, this.proj(VA(R['11'].pt)), a * ramp(t, SC.s7 + 0.3, SC.s7 + 0.6), { size: 22, color: ink.blue });
      this.chip('контакт нижних резцов', { x: 330, y: 1230 }, null, a * c, { size: 22 });
      const g = ramp(t, SC.s7 + 1.4, SC.s7 + 1.8);
      this.glow(this.proj(P[46].cusp.clone().lerp(P[16].cusp, 0.5)), ink.green, 34, a * g * 0.8);
      this.chip('боковые зубы разобщены', { x: 740, y: 1230 }, this.proj(P[46].cusp.clone().lerp(P[16].cusp, 0.5)), a * g, { size: 22, color: ink.green });
      this.caption('схема · не постоянная сила · не гарантия истинной интрузии', a, 1400);
    } else if (t < SC.s9) {                            // S08 TAD
      const T = this.tT, ap = (a0, a1) => win(t, a0, a1, 0.2, 0.25), a = win(t, SC.s8 + 0.1, SC.s9, 0.25, 0.3);
      for (const s of ['R', 'L']) this.glow(this.proj(this.scrNeck(s)), ink.blue, 22, ap(T.scrR, T.hook) * 0.8);
      this.chip('мини-винт между корнями 42 / 43', { x: 330, y: 1180 }, this.proj(this.scrNeck('R')), ap(T.scrR + 0.1, T.hook + 0.3), { size: 21, color: ink.blue });
      this.chip('крючок на каппе', { x: 700, y: 1100 }, this.proj(this.hookNeck('L')), ap(T.hook - 0.2, T.elL + 0.4), { size: 22 });
      const va = win(t, T.vec, SC.s9, 0.3, 0.3), D = G.tad_statics;
      if (va > 0.01) for (const s of ['R', 'L']) this.vecOut(this.hookNeck(s), VA(D.dirs[s]).normalize(), ink.blue, va, 3.4, 8, 20);
      const steps = ['мини-винт', 'эластик', 'каппа', 'контакты', 'зубы'];
      steps.forEach((s, i) => this.chip(s, { x: [150, 318, 470, 625, 780][i], y: 1290 }, null, a * ramp(t, T.path + i * 0.18, T.path + i * 0.18 + 0.2), { size: 20, weight: 700, color: i === 0 ? ink.blue : undefined }));
      for (let i = 0; i < 4; i++) this.label('›', [236, 396, 549, 704][i], 1298, 26, ink.sub, a * ramp(t, T.path + i * 0.18 + 0.1, T.path + i * 0.18 + 0.3), 800, 0);
      const ma = win(t, T.move, SC.s9, 0.3, 0.3), crs = VA(D.crseg).add(this.cur.off[41] || V3(0, 0, 0));
      this.arc3(crs, V3(1, 0, 0), V3(0, 0, 1), 6, 0.3, 0.3 + 1.1 * Math.PI, ink.red, 6, ma * 0.9);
      this.chip('тяга вестибулярнее ЦС:\nкорни — орально (торк)', { x: 740, y: 1190 }, null, ma, { size: 20, color: ink.red });
      this.caption('схема по принципу консенсуса Wang 2025 (рис. 7c), адаптирована к нижней дуге\nместо, размер и сила — индивидуально · установка — врачом по показаниям · не FEM', a, 1405);
    } else if (t < SC.s10) {                           // S09 principles
      const s = PRINCIPLES.map((p) => win(t, p.at - 0.1, SC.s10, 0.2, 0.3)), cur = PRINCIPLES.findLastIndex((p) => t >= p.at - 0.1);
      PRINCIPLES.forEach((p, i) => this.chip(`${p.k}\n${p.ru}`, { x: [290, 700, 290, 700][i], y: [1130, 1130, 1255, 1255][i] }, null, s[i], { size: 22, weight: 800, color: i === cur ? ink.blue : undefined }));
      const o = this.cur.off;
      if (cur === 0) for (const n of [42, 41, 31, 32]) this.vec(P[n].cusp.clone().add(o[n] || V3(0, 0, 0)).addScaledVector(P[n].apical.clone().normalize(), 2.0), P[n].apical.clone().normalize(), ink.blue, s[0], 3.4, 8, 20);
      if (cur === 1) this.arc3(this.CSB.clone().add(o[41] || V3(0, 0, 0)), V3(1, 0, 0), V3(0, 0, 1), 6, 0.3, 0.3 + 1.1 * Math.PI, ink.red, 6, s[1]);
      if (cur === 2) for (const n of [34, 36, 44, 46]) this.vecOut(P[n].cusp, P[n].apical.clone().normalize().negate(), ink.orange, s[2], 2.6, 6, 16);
      this.caption('схема · не просто вертикальное перемещение · алгоритм мышления, не протокол', win(t, SC.s9 + 0.3, SC.s10, 0.3, 0.3), 1400);
    } else {                                           // S10 open loop: torque
      const a = win(t, SC.s10 + 0.4, OUTRO_T0, 0.4, 0.3);
      this.chip('коронка стабильна', { x: 300, y: 1210 }, this.proj(VA(G.teeth['11'].crown_c)), a * ramp(t, CUE.torka, CUE.torka + 0.4), { size: 23 });
      this.chip('корень перемещается', { x: 720, y: 1290 }, this.proj(VA(G.torque.apex)), a * ramp(t, CUE.torka + 0.3, CUE.torka + 0.7), { size: 23, color: ink.blue });
      this.caption('схема · без величин', a, 1400);
    }
  }

  // ---------- cover (1080×1920) -------------------------------------------------------------------------------------
  renderCover() {
    const x = this.ctx, I = this.I, ink = INK.g; this.ink = ink; this.vp = { x0: 0, w: W };
    this.resetInst(I); this.jaw(I, false, true); this.wholeLower(I, true); I.gL.userData.u.uOpacity.value = 0.4; this.al(I, 'alL', 0.6);
    this.pose(I, this.segOff(this.DI * 0.55)); this.ghosts(I, 1);
    for (const s of ['R', 'L']) { I.parts[`screw_${s}`].visible = true; this.show(I, `hook_${s}`); const A_ = this.hookNeck(s), B_ = this.scrNeck(s); this.band(s, A_, B_, B_.clone().sub(A_).cross(VA(this.geo.hook[s].n)).normalize(), this.geo.tad_statics.r_tube, 0.45); }
    for (const n of [42, 41, 31, 32]) this.tint(I, n, '#3d8fe8', 0.2);
    const P = this.P, c = (ns) => ns.reduce((s, n) => s.add(P[n].crown_c), V3(0, 0, 0)).multiplyScalar(1 / ns.length);
    const q = c([43, 42, 41, 31, 32, 33]).lerp(this.CSB, 0.5);
    this.viewDY = -260; this.setCam(orbit(0, q.toArray(), 16, 6, 150)); this.scene.background = this.bg.g; this.renderer.render(this.scene, this.camera);
    x.clearRect(0, 0, W, H); x.drawImage(this.renderer.domElement, 0, 0, W, H);
    const g = x.createLinearGradient(0, 0, 0, 760); g.addColorStop(0, 'rgba(2,6,13,0.94)'); g.addColorStop(0.7, 'rgba(2,6,13,0.6)'); g.addColorStop(1, 'rgba(2,6,13,0)');
    x.fillStyle = g; x.fillRect(0, 0, W, 760);
    for (const n of [42, 41, 31, 32]) this.vec(P[n].cusp.clone().add(this.cur.off[n]).addScaledVector(P[n].apical.clone().normalize(), 2.4), P[n].apical.clone().normalize(), ink.blue, 1, 4.0, 11, 28);
    this.drawTop(1);
    this.label('КАК ИНТРУЗИРОВАТЬ', 540, 360, fitFontPx(x, 'КАК ИНТРУЗИРОВАТЬ', 84, (q2) => `800 ${q2}px ${F}`, 3, 960), ink.text, 1, 800, 3);
    this.label('РЕЗЦЫ?', 540, 462, 104, ink.text, 1, 800, 4);
    this.label('INTRUSION', 540, 590, 116, ink.blue, 1, 800, 8);
    const g2 = x.createLinearGradient(0, 1560, 0, 1920); g2.addColorStop(0, 'rgba(2,6,13,0)'); g2.addColorStop(0.5, 'rgba(2,6,13,0.75)'); g2.addColorStop(1, 'rgba(2,6,13,0.9)');
    x.fillStyle = g2; x.fillRect(0, 1560, W, 360);
    this.label('схема', 540, 1625, 22, ink.sub, 1, 600, 2);
    this.label('ALIGNER SCIENCE · 07/10', 540, 1690, 40, ink.text, 1, 700, 6);
    { x.save(); x.translate(45, 0); this.bar(1722, 7, 1); x.restore(); }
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
