// ALIGNER SCIENCE · 05/10 — ROTATION. Deterministic Three.js film (window.CK).
// One 3D stage: Dental Scope upper dentition (scripts/ep05_geometry.py -> /outputs/ep05/assets). Gingiva and the upper
// aligner follow the teeth through a per-vertex skin (COLOR_0 -> attribute "skin"). 15 is rotated about its long axis
// (display, 12 deg disto-buccal; residual 5 deg in the power-chain scenes). Parts: vertical attachment on 15 (+ local
// shells), buttons 15/16, 3-link elastomeric power chain (procedural, stretched per frame), aligner with a gingival-open
// window, horizontal attachment on 12 (open loop). Split screens = two scissor viewports of the same stage and camera.
// 2D overlay = contact forces, lines of action, lever arms, moments, reactions, projected from 3D (geometry.json).
// ILLUSTRATIVE / STATICS signs only: no magnitudes, no grams, no FEM. Science: docs/evidence.md.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { BRAND, backgroundCanvas, drawOutro } from '/legacy/ck-biomechanics-3d/ck-core/web/brand.js';
import { TOP } from '/legacy/ck-biomechanics-3d/ck-core/web/caption.js';
import { keywordState, fitFontPx } from '/legacy/ck-biomechanics-3d/ck-core/web/kinetic.js';
import { DURATION, FPS, OUTRO_T0, KEYWORDS, PRINCIPLES, CUE, SC, clamp01, smooth, easeInOut, easeOut, lerp, ramp, win } from './timeline.js';

const W = BRAND.width, H = BRAND.height, F = 'Montserrat, sans-serif';
const A = '/outputs/ep05/assets/';
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const VA = (a) => new THREE.Vector3(a[0], a[1], a[2]);
const D2R = Math.PI / 180;
const IDX = [11, 12, 13, 14, 15, 16, 17, 21, 22, 23, 24, 25, 26, 27, 31, 32, 33, 34, 35, 36, 37, 41, 42, 43, 44, 45, 46, 47];
const INK = {   // legacy semantics; blue = active, orange = reaction / anchorage / lever arm, red = risk / obstacle, green = free
  g: { text: '#ffffff', sub: 'rgba(235,242,255,0.78)', blue: '#4AA3FF', red: '#E56B52', orange: '#FF9A3C', green: '#5ED39A', white: '#ffffff', chip: 'rgba(6,16,31,0.74)',
    chipLine: 'rgba(255,255,255,0.28)', top: '#eef2f7', veil: 'rgba(7,12,22,' },
};
const T_SPLIT4 = CUE.separ - 0.6;   // S04: A (IPR) | B (pre-movement) split starts
const TH0 = 12, THR = 5;
// ---------- camera keys: Catmull-Rom through keys -----------------------------------------------------------------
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
    this.DIST = Object.fromEntries(Object.entries(geo.distal_dir).map(([n, v]) => [n, VA(v)]));
    const R15 = geo.rot15; this.ax15 = VA(R15.axis).normalize(); this.c15 = VA(R15.center);
    this.I = this.makeInst(byName(a0), byName(l0), byName(p0));
    const ip = geo.ipr; this.iprN = VA(ip.normal); this.iprPlane = new THREE.Plane(this.iprN.clone().negate(), 0);
    this.cutPlane = new THREE.Plane(this.ax15.clone(), 0);
    const C = geo.chain; this.CH = { A: VA(C.A), B: VA(C.B), T: VA(C.T), N: VA(C.N), L: C.L_neck_mm, pitch: C.pitch0, n: C.links, hr: C.hole_r0, lr: C.lobe_r0, wa: C.waist0, th: C.thick, nr: geo.buttons.dims.neck_r };
    this.chainMat = new THREE.MeshPhysicalMaterial({ color: '#c9d6e2', roughness: 0.3, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.18, transmission: 0.35, thickness: 0.6, ior: 1.45,
      sheen: 0.4, sheenColor: new THREE.Color('#ffffff'), envMap: this.env, envMapIntensity: 0.8, transparent: true, opacity: 0.96, emissive: new THREE.Color('#2a4058'), emissiveIntensity: 0.25 });
    this.chain = new THREE.Mesh(new THREE.BufferGeometry(), this.chainMat); this.chain.matrixAutoUpdate = false; this.chain.castShadow = true; this.chain.visible = false; this.I.group.add(this.chain);
    this.lights(S);
    const CY = 'КАК КОНТРОЛИРОВАТЬ РОТАЦИЮ? абвгдежзийклмнопрстуфхцчшщъыьэюя ABC 0123 →≠°·';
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
      if (n === 14) mat.side = THREE.DoubleSide;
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
    const shellMat = new THREE.MeshPhysicalMaterial({ color: '#eef5ff', roughness: 0.2, clearcoat: 1, envMap: this.env, envMapIntensity: 0.5, transparent: true, opacity: 0.34, depthWrite: false, side: THREE.DoubleSide });
    const hi = (c) => new THREE.MeshPhysicalMaterial({ color: c, emissive: c, emissiveIntensity: 0.9, roughness: 0.4, transparent: true, opacity: 0.85, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
    I.parts = {};
    for (const [k, m] of Object.entries(PR)) {
      m.material = k.startsWith('button') ? metal() : k.startsWith('shell') ? shellMat.clone() : k.includes('work') ? hi('#4AA3FF')
        : k === 'contact14' ? hi('#E56B52') : k === 'ipr14' ? hi('#E56B52') : this.composite();
      if (k.startsWith('shell')) m.renderOrder = 6; if (k.includes('work') || k === 'contact14' || k === 'ipr14') m.renderOrder = 7;
      m.castShadow = !(k.startsWith('shell') || k.includes('work') || k === 'contact14' || k === 'ipr14'); m.visible = false; g.add(m); I.parts[k] = m;
    }
    I.ghost = {};
    for (const n of [15, 12]) { const gm = new THREE.Mesh(M[`tooth_${n}`].geometry, this.ghostMat()); gm.renderOrder = 4; gm.visible = false; g.add(gm); I.ghost[n] = gm; }
    return I;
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

  // ---------- state helpers -------------------------------------------------------------------------------------
  setOff(I, n, v) { const k = IDX.indexOf(n); I.off[k].copy(v); I.teeth[n].position.copy(v); if (I.plugs[n]) I.plugs[n].position.copy(v); }
  resetInst(I) {
    for (const n of IDX) { this.setOff(I, n, V3(0, 0, 0)); I.mats[n].emissiveIntensity = 0; I.teeth[n].quaternion.identity(); if (I.plugs[n]) I.plugs[n].quaternion.identity(); }
    I.mats[14].clippingPlanes = [];
    for (const c of I.cut) c.set(0, 0, 0, 0);
    for (const [k, m] of Object.entries(I.parts)) { m.visible = false; m.position.set(0, 0, 0); m.quaternion.identity(); m.scale.setScalar(1); if (m.material.userData.op0 === undefined) m.material.userData.op0 = m.material.opacity; m.material.opacity = m.material.userData.op0; m.material.clippingPlanes = []; }
    for (const gm of Object.values(I.ghost)) { gm.visible = false; gm.position.set(0, 0, 0); gm.quaternion.identity(); }
    I.gU.userData.u.uOpacity.value = 1; I.gL.userData.u.uOpacity.value = 1;
    for (const k of ['alU', 'alL', 'alW']) { I[k].position.set(0, 0, 0); I[k].visible = false; }
    I.group.position.set(0, 0, 0); I.group.visible = true; this.chain.visible = false;
  }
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
  q15(deg) { return new THREE.Quaternion().setFromAxisAngle(this.ax15, deg * D2R); }
  pivot(m, deg) { const q = this.q15(deg), c = this.c15; m.quaternion.copy(q); m.position.copy(c.clone().sub(c.clone().applyQuaternion(q))); }
  rot15(I, deg) {   // 15 + everything bonded to it (attachment, its working faces, button) about the long axis
    this.pivot(I.teeth[15], deg); if (I.plugs[15]) this.pivot(I.plugs[15], deg);
    for (const k of ['attachment_15', 'att15_work_d', 'att15_work_m', 'button_15']) this.pivot(I.parts[k], deg);
  }
  pocket(I, deg, a, att = true) { for (const k of att ? ['shell_15', 'shell_att_15'] : ['shell_15']) { this.show(I, k, a); this.pivot(I.parts[k], deg); } }
  ghost(I, n, a, deg = 0) { const gm = I.ghost[n]; if (a <= 0.01) return; gm.visible = true; gm.material.opacity = 0.45 * a; if (n === 15) this.pivot(gm, deg); }
  rp(v, deg) { const q = this.q15(deg), c = this.c15; return v.clone().sub(c).applyQuaternion(q).add(c); }     // point bonded to 15 at rotation deg
  rv(v, deg) { return v.clone().applyQuaternion(this.q15(deg)); }
  ipr(I, k) {   // k: 0 = intact .. 1 = full (schematic) IPR depth on the distal contact of 14
    if (k <= 0.001) return; const G = this.geo.ipr, smax = G.plane_d + G.depth_mm;
    this.iprPlane.constant = smax + 0.05 - (G.depth_mm + 0.05) * k; I.mats[14].clippingPlanes = [this.iprPlane];
  }
  pre14(I, k) { if (k > 0.001) this.setOff(I, 14, VA(this.geo.pre14.dir).multiplyScalar(this.geo.pre14.shift_mm * k)); }

  // ---------- elastomeric power chain (procedural; links lengthen and holes ovalise with the stretch) ---------------
  chainGeo(lam) {
    const C = this.CH, p = C.pitch * lam, ax = C.lr * Math.pow(lam, 0.55), ay = C.lr * Math.pow(lam, -0.2), w = C.wa * Math.pow(lam, -0.45);
    const hx = C.hr * Math.pow(lam, 0.75), hy = C.hr * Math.pow(lam, -0.3), N = C.n, xe = (N - 1) * p;
    const top = (x) => { let y = 0; for (let k = 0; k < N; k++) { const u = (x - k * p) / ax; if (Math.abs(u) < 1) y = Math.max(y, ay * Math.sqrt(1 - u * u)); } if (x >= 0 && x <= xe) y = Math.max(y, w); return y; };
    const xs = []; const n = 160; for (let i = 0; i <= n; i++) xs.push(-ax + (xe + 2 * ax) * i / n);
    const s = new THREE.Shape(); s.moveTo(xs[0], 0);
    for (const x of xs) s.lineTo(x, Math.max(top(x), 0.0001));
    for (const x of [...xs].reverse()) s.lineTo(x, -Math.max(top(x), 0.0001));
    s.closePath();
    for (let k = 0; k < N; k++) { const h = new THREE.Path(); h.absellipse(k * p, 0, hx, hy, 0, Math.PI * 2, true); s.holes.push(h); }
    const d = C.th - 0.2, geo = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelThickness: 0.1, bevelSize: 0.07, bevelSegments: 3, curveSegments: 28, steps: 1 });
    geo.translate(0, 0, -d / 2); geo.computeVertexNormals();
    return geo;
  }
  lamOff(D) {   // centre distance between the end necks D -> stretch and the offset of the end holes on the necks
    const C = this.CH; let lam = 1, off = 0;
    for (let i = 0; i < 4; i++) { off = Math.max(0, C.hr * Math.pow(lam, 0.75) - C.nr); lam = Math.max(1, (D - 2 * off) / ((C.n - 1) * C.pitch)); }
    return { lam, off };
  }
  setChain(first, dir, nrm, lam) {   // first hole centre, chain direction, outward normal
    this.chain.geometry.dispose(); this.chain.geometry = this.chainGeo(lam);
    const X = dir.clone().normalize(), Z = nrm.clone().sub(X.clone().multiplyScalar(nrm.dot(X))).normalize(), Y = Z.clone().cross(X);
    this.chain.matrix.makeBasis(X, Y, Z).setPosition(first); this.chain.matrixWorldNeedsUpdate = true; this.chain.visible = true;
  }
  chainAt(t) {   // install timeline (S06): free -> first link on 15 -> stretch -> second link on 16 -> tensioned
    const C = this.CH, T0 = SC.s6, D0 = (C.n - 1) * C.pitch + 2 * Math.max(0, C.hr - C.nr), off0 = Math.max(0, C.hr - C.nr);
    const t1 = CUE.l11 - 0.75, t2 = CUE.l11 + 0.05, t3 = CUE.knopki - 0.05, t4 = CUE.elast + 0.35, t5 = CUE.elast + 0.95;
    if (t < t1) return null;
    const lift = 2.6;
    if (t < t3) {   // free chain approaches, then the first link slides onto the 15 neck
      const k = easeInOut(ramp(t, t1, t3)), h = lift * (1 - k), side = 1.2 * (1 - easeOut(ramp(t, t1, t2)));
      const first = C.A.clone().addScaledVector(C.T, off0 - side).addScaledVector(C.N, h);
      return { first, dir: C.T, lam: 1, stage: k < 0.98 ? 'link1' : 'on15', k: ramp(t, t1, t2) };
    }
    const endOn16 = C.B.clone().addScaledVector(C.T, -this.lamOff(C.L).off);
    const E0 = C.A.clone().addScaledVector(C.T, off0 + (D0 - 2 * off0));
    let E;
    if (t < t4) { const k = easeInOut(ramp(t, t3, t4)); E = E0.clone().lerp(endOn16.clone().addScaledVector(C.N, lift * 0.8), k).addScaledVector(C.N, lift * 0.8 * Math.sin(Math.PI * k) * 0.3); }
    else { const k = easeInOut(ramp(t, t4, t5)); E = endOn16.clone().addScaledVector(C.N, lift * 0.8 * (1 - k)); }
    // first hole stays on the 15 neck; its offset follows the stretch
    let dir = E.clone().sub(C.A).normalize(), D = E.distanceTo(C.A) + off0, lo = this.lamOff(D);
    const first = C.A.clone().addScaledVector(dir, lo.off);
    const lam = Math.max(1, first.distanceTo(E) / ((C.n - 1) * C.pitch));
    return { first, dir, lam, stage: t < t4 ? 'stretch' : t < t5 ? 'link2' : 'on', k: ramp(t, t3, t5) };
  }
  chainOn() { const C = this.CH, lo = this.lamOff(C.L); return { first: C.A.clone().addScaledVector(C.T, lo.off), dir: C.T, lam: lo.lam, stage: 'on' }; }
  drawChain(st) { if (st) this.setChain(st.first, st.dir, this.CH.N, st.lam); }
  splitAt(t) { return (t >= SC.s3 && t < SC.s4) || (t >= T_SPLIT4 && t < SC.s6); }
  cameoDone(t, name) { return t >= this.sched(this.cameoCfg(name).t0).gone; }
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

  // ---------- update ---------------------------------------------------------------------------------------------
  update(t, side = null) {
    const I = this.I, B = '#3d8fe8', O = '#e08a2e', R = '#d9553e', G = '#3fbf80';
    this.resetInst(I); this.jaw(I, true, false);
    if (t < SC.s2) {                                   // S01: rotated 15, target ghost, activated aligner (pocket = target)
      this.rot15(I, TH0); this.show(I, 'attachment_15');
      this.ghost(I, 15, win(t, 0.5, SC.s2, 0.4, 0.4) * (1 - 0.5 * ramp(t, 3.2, 4.0)));
      this.al(I, 'alU', 0.95 * ramp(t, 1.4, 2.4));
      this.tint(I, 15, B, 0.32 * ramp(t, 0.6, 1.2));
    } else if (t < SC.s3) {                            // S02: crown morphology in situ: 11 / 13 / 15 sections
      this.rot15(I, TH0); this.al(I, 'alU', 0.3);
      this.tint(I, 13, B, 0.3 * ramp(t, CUE.klyki - 0.1, CUE.klyki + 0.3)); this.tint(I, 15, B, 0.3 * ramp(t, CUE.premol - 0.1, CUE.premol + 0.3));
      this.tint(I, 11, B, 0.22 * ramp(t, CUE.l4, CUE.l4 + 0.4));
    } else if (t < SC.s4) {                            // S03: split, same premolar: L without / R with vertical attachment
      this.rot15(I, TH0);
      const cut = this.geo.sections.pm15_noatt.org; this.cutPlane.constant = -this.ax15.dot(VA(cut));
      const att = side === 'R';
      for (const k of att ? ['shell_15', 'shell_att_15'] : ['shell_15']) { this.show(I, k, 1); this.pivot(I.parts[k], TH0); I.parts[k].material.clippingPlanes = [this.cutPlane]; }
      if (att) { this.show(I, 'attachment_15'); const r = this.attRun(); this.show(I, `att15_work_${r}`, win(t, CUE.rabochie - 0.15, SC.s4, 0.25, 0.3)); }
      if (t > CUE.l6 - 0.3 && side === 'L') { I.parts.shell_15.visible = false; }
    } else if (t < SC.s5) {                            // S04: space before rotation
      const split = t >= T_SPLIT4, lt = side || 'single';
      let ang = TH0;
      if (!split) {
        const go = easeInOut(ramp(t, SC.s4 + 0.4, CUE.nekuda)), back = easeInOut(ramp(t, CUE.l7 - 0.2, CUE.l7 + 0.6));
        ang = lerp(lerp(TH0, this.geo.s04.stop_deg, go), TH0, back);
        if (t > CUE.nekuda - 0.25 && t < CUE.l7 + 0.2) ang += 0.12 * Math.sin((t - CUE.nekuda) * 40) * (1 - ramp(t, CUE.nekuda, CUE.nekuda + 0.5));
        this.show(I, 'contact14', win(t, CUE.nekuda - 0.25, CUE.l7 + 0.5, 0.15, 0.4));
        this.ghost(I, 15, win(t, SC.s4, CUE.l7 + 0.6, 0.3, 0.4));
      } else {
        const kA = easeInOut(ramp(t, CUE.separ - 0.1, CUE.separ + 0.7)), kB = easeInOut(ramp(t, CUE.predv, CUE.predv + 0.8));
        if (lt === 'L') { this.show(I, 'ipr14', win(t, T_SPLIT4 + 0.2, CUE.separ + 0.8, 0.3, 0.3)); this.ipr(I, kA); }
        else this.pre14(I, kB);
        ang = lerp(TH0, 0, easeInOut(ramp(t, CUE.sosed - 0.3, CUE.l8e + 0.3)));
        this.ghost(I, 15, 1 - ramp(t, CUE.l8e, CUE.l8e + 0.4));
        this.tint(I, 14, lt === 'L' ? R : B, (lt === 'L' ? 0.25 * win(t, CUE.separ - 0.2, CUE.separ + 1.0, 0.2, 0.3) : 0.3 * win(t, CUE.predv - 0.1, CUE.predv + 1.2, 0.2, 0.3)));
      }
      this.rot15(I, ang); this.show(I, 'attachment_15');
      this.tint(I, 15, B, 0.25);
    } else if (t < SC.s6) {                            // S05: staging 1 deg x 12 vs 2 deg x 6 (same 12 deg), digital positions + pocket
      this.pre14(I, 1);
      const s = this.stage(t, side === 'R' ? 2 : 1);
      this.rot15(I, s.tooth); this.show(I, 'attachment_15'); this.pocket(I, s.pocket, 0.9);
      this.tint(I, 15, side === 'R' ? O : B, side === 'R' ? 0.18 + 0.12 * s.pulse : 0.22);
    } else if (t < SC.s7) {                            // S06: power chain install macro (H3)
      this.rot15(I, THR); this.pre14(I, 1);
      this.show(I, 'attachment_15', 1 - ramp(t, CUE.sprav - 0.9, CUE.sprav - 0.3));
      const bt = ramp(t, CUE.sprav - 0.2, CUE.sprav + 0.25);
      for (const k of ['button_15', 'button_16']) if (bt > 0.01) { this.show(I, k, 1); I.parts[k].visible = true; }
      if (bt > 0.01 && bt < 1) for (const k of ['button_15', 'button_16']) { const m = I.parts[k]; m.scale.setScalar(Math.max(0.05, easeOut(bt))); }
      this.drawChain(this.chainAt(t));
      this.tint(I, 15, B, 0.22 * ramp(t, CUE.elast + 0.9, CUE.elast + 1.3)); this.tint(I, 16, O, 0.2 * ramp(t, CUE.elast + 0.9, CUE.elast + 1.3));
    } else if (t < SC.s6b) {                           // S07: removable aligner, fixed chain
      this.rot15(I, THR); this.pre14(I, 1); this.show(I, 'button_15'); this.show(I, 'button_16'); this.drawChain(this.chainOn());
      this.jaw(I, true, false); this.al(I, 'alW', 0.95); I.alW.position.y = -this.liftAt(t);
      this.chainMat.emissiveIntensity = 0.25 + 0.5 * win(t, CUE.snimat, CUE.l12e, 0.2, 0.4);
    } else if (t < SC.s9) {                            // S06B biomechanics + S08 algorithm (same occlusal-buccal view)
      this.rot15(I, THR); this.pre14(I, 1); this.show(I, 'button_15'); this.show(I, 'button_16'); this.drawChain(this.chainOn());
      this.al(I, 'alW', t < SC.s8 ? 0.45 : 0.3);
      this.ghost(I, 15, 0.6 * win(t, SC.s6b + 0.3, SC.s9, 0.4, 0.3));
      if (t < SC.s8) { this.tint(I, 15, B, 0.3); for (const n of [16, 17]) this.tint(I, n, O, 0.32 * ramp(t, CUE.kontr13 - 0.3, CUE.kontr13 + 0.3)); }
      else { this.pocket(I, 0, 0.8 * win(t, CUE.p_track - 0.1, SC.s9, 0.25, 0.3), false); this.tint(I, 15, G, 0.3 * win(t, CUE.p_track - 0.1, SC.s9, 0.25, 0.3)); }
    } else {                                           // S09: 12 needs extrusion; aligner + horizontal attachment; open loop
      const ax = this.P[12].apical.clone().normalize(), off = ax.multiplyScalar(this.geo.ext12.offset_apical_mm);
      this.setOff(I, 12, off); this.rot15(I, 0);
      for (const k of ['attachment_12', 'att12_work']) I.parts[k].position.copy(off);
      this.show(I, 'attachment_12');
      this.ghost(I, 12, win(t, SC.s9 + 0.2, OUTRO_T0 + 0.5, 0.4, 0.3));
      const al = ramp(t, SC.s9 + 0.5, SC.s9 + 1.1); this.al(I, 'alU', 0.85 * al); this.show(I, 'shell_att_12', al);
      this.show(I, 'att12_work', ramp(t, CUE.extr + 0.1, CUE.extr + 0.4) * (0.75 + 0.25 * Math.sin((t - CUE.extr) * 6)));
    }
  }
  attRun() {   // which wall of the attachment carries the main contact (from the geometry run)
    const r = this.geo.sections.pm15_att.runs[0], p = VA(r.p), a = this.rp(VA(this.geo.att15.point), TH0);
    return p.clone().sub(a).dot(this.rv(this.DIST[15], TH0)) > 0 ? 'd' : 'm';
  }
  stage(t, step) {   // digital plan positions: tooth at the current stage, pocket one stage ahead
    const n = TH0 / step, u = ramp(t, CUE.steyd - 0.2, CUE.tochn + 0.4), f = u * n, i = Math.min(n - 1, Math.floor(f)), fr = f - i;
    const done = u >= 1, mv = done ? 1 : easeInOut(clamp01((fr - 0.55) / 0.4));
    const tooth = TH0 - step * (i + mv), pocket = done ? 0 : Math.max(0, TH0 - step * (i + 1));
    return { tooth, pocket, i: done ? n : i + 1, n, pulse: Math.sin(fr * Math.PI) };
  }
  liftAt(t) { const out = easeInOut(ramp(t, CUE.snimat - 0.75, CUE.snimat + 0.15)), back = easeInOut(ramp(t, CUE.nadev + 0.1, CUE.otsoed - 0.1)); return 10 * out * (1 - back); }

  // ---------- cameras -------------------------------------------------------------------------------------------
  cam(t) {
    const P = this.P, c = (ns, key = 'crown_c') => ns.reduce((s, n) => s.add(P[n][key]), V3(0, 0, 0)).multiplyScalar(1 / ns.length).toArray();
    const U = c([11, 21, 16, 26]), up = [0, 0, 1], Q15 = c([15], 'cusp'), M115 = c([11, 13, 15], 'cusp'), M146 = c([14, 15, 16], 'cusp');
    const CHM = this.CH.A.clone().add(this.CH.B).multiplyScalar(0.5).toArray(), BIO = c([14, 15, 16, 17]), C12 = c([12]);
    let k;
    if (t < SC.s2) k = [orbit(0, U, 28, -48, 250), orbit(1.9, Q15, 0, -89.5, 125, 30, up), orbit(4.2, Q15, 0, -89.5, 78, 30, up), orbit(SC.s2, Q15, 0, -89.5, 72, 30, up)];
    else if (t < SC.s3) k = [orbit(SC.s2, Q15, 0, -89.5, 72, 30, up), orbit(SC.s2 + 1.0, M115, 0, -89.5, 128, 30, up), orbit(SC.s3, M115, 0, -89.5, 120, 30, up)];
    else if (t < SC.s4) k = [orbit(SC.s3, Q15, 0, -89.5, 92, 30, up), orbit(SC.s4, Q15, 0, -89.5, 86, 30, up)];
    else if (t < T_SPLIT4) k = [orbit(SC.s4, M146, 0, -89.5, 92, 30, up), orbit(T_SPLIT4, M146, 0, -89.5, 84, 30, up)];
    else if (t < SC.s5) k = [orbit(T_SPLIT4, M146, 0, -89.5, 112, 30, up), orbit(SC.s5, M146, 0, -89.5, 106, 30, up)];
    else if (t < SC.s6) k = [orbit(SC.s5, Q15, 0, -89.5, 84, 30, up), orbit(SC.s6, Q15, 0, -89.5, 78, 30, up)];
    else if (t < SC.s7) k = [orbit(SC.s6, CHM, 68, -24, 118), orbit(SC.s6 + 1.1, CHM, 84, -10, 64), orbit(CUE.elast, CHM, 86, -9, 58), orbit(SC.s7, CHM, 82, -12, 66)];
    else if (t < SC.s6b) k = [orbit(SC.s7, CHM, 80, -16, 80), orbit(SC.s7 + 0.9, CHM, 76, -28, 104), orbit(SC.s6b, CHM, 74, -30, 108)];
    else if (t < SC.s9) k = [orbit(SC.s6b, BIO, 64, -66, 112), orbit(SC.s8, BIO, 60, -68, 106), orbit(SC.s9, BIO, 60, -68, 104)];
    else k = [orbit(SC.s9, C12, 26, -6, 74), orbit(SC.end, C12, 18, -8, 64)];
    return camAt(k, t);
  }
  setCam(k, side = null) {
    const w = side ? W / 2 : W; this.vp = { x0: side === 'R' ? W / 2 : 0, w };
    this.camera.aspect = w / H; this.camera.setViewOffset(w, H, 0, this.viewDY || 0, w, H);
    this.camera.position.set(...k.p); this.camera.up.set(...(k.u || [0, 1, 0])).normalize();
    this.camera.lookAt(...k.q); this.camera.fov = k.f; this.camera.updateProjectionMatrix();
  }
  proj(v) { const p = v.clone().project(this.camera); return { x: this.vp.x0 + (p.x * 0.5 + 0.5) * this.vp.w, y: (-p.y * 0.5 + 0.5) * H, z: p.z }; }
  wp(v) { return this.proj(v); }
  viewDYAt(t) { return t < 1.9 ? lerp(0, 120, ramp(t, 0, 1.9)) : t < SC.s3 ? 120 : t < SC.s6 ? 70 : t < SC.s6b ? lerp(70, -60, ramp(t, SC.s6, SC.s6 + 1.1)) : t < SC.s9 ? lerp(-60, 60, ramp(t, SC.s6b, SC.s6b + 0.8)) : -40; }

  // ---------- render --------------------------------------------------------------------------------------------
  renderFrame(i) { this.renderTime(i / FPS); }
  renderTime(t) {
    t = Math.min(Math.max(t, 0), DURATION - 1e-6);
    this.ink = INK.g; this.viewDY = this.viewDYAt(t);
    const r = this.renderer, k = this.cam(t); this.scene.background = this.bg.g;
    if (this.splitAt(t)) {
      r.setScissorTest(true);
      for (const s of ['L', 'R']) { const x0 = s === 'R' ? W / 2 : 0; r.setViewport(x0, 0, W / 2, H); r.setScissor(x0, 0, W / 2, H); this.update(t, s); this.setCam(k, s); r.render(this.scene, this.camera); }
      r.setScissorTest(false); r.setViewport(0, 0, W, H);
    } else { this.update(t); this.setCam(k); r.render(this.scene, this.camera); }
    const x = this.ctx; x.clearRect(0, 0, W, H); x.drawImage(r.domElement, 0, 0, W, H);
    const fade = 1 - smooth((t - OUTRO_T0) / 0.6);
    x.save(); x.globalAlpha = fade;
    this.bands(t);
    if (this.splitAt(t)) { for (const s of ['L', 'R']) { this.setCam(k, s); this.overlay(t, s); } this.setCam(k); this.splitFrame(t); }
    else this.overlay(t, null);
    this.overlaySeries(t); this.drawKeywords(t);
    x.restore();
    this.drawTop(win(t, -1, OUTRO_T0 + 0.9, 0.01, 0.9));
    if (t >= OUTRO_T0 - 0.6) { x.save(); x.globalAlpha = smooth((t - OUTRO_T0 + 0.6) / 0.6); x.drawImage(backgroundCanvas(), 0, 0); x.restore(); drawOutro(x, t - OUTRO_T0); }
  }
  splitFrame(t) {   // divider + half labels
    const x = this.ctx, a = t < SC.s4 ? win(t, SC.s3, SC.s4, 0.25, 0.25) : win(t, T_SPLIT4, SC.s6, 0.25, 0.25);
    x.save(); x.globalAlpha *= a; x.fillStyle = 'rgba(255,255,255,0.55)'; x.fillRect(W / 2 - 1.5, 560, 3, 900); x.restore();
    let L, R;
    if (t < SC.s4) { L = t < CUE.l6 - 0.3 ? 'БЕЗ АТТАЧМЕНТА' : 'ПАРА СИЛ'; R = 'С АТТАЧМЕНТОМ'; }
    else if (t < SC.s5) { L = 'A · IPR'; R = 'B · ДО ЭТАПА'; }
    else { L = 'A · 1° / КАППА'; R = 'B · 2° / КАППА'; }
    this.label(L, W / 4, 610, 34, this.ink.text, a, 800, 2); this.label(R, 3 * W / 4, 610, 34, t >= SC.s5 ? this.ink.orange : this.ink.text, a, 800, 2);
  }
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
  title2(a, big, small, colBig, y = 300) {
    if (a <= 0.01) return;
    this.label(big, 495, y, fitFontPx(this.ctx, big, 76, (q) => `800 ${q}px ${F}`, 4, 900), colBig, a, 800, 4);
    this.label(small, 495, y + 64, 44, this.ink.text, a, 800, 3);
  }
  bands(t) {   // graphite bands behind the top type block and the keyword row (type never sits on bright enamel)
    const x = this.ctx;
    const topA = Math.max(t < SC.s2 + 0.3 ? 1 : 0, t >= CUE.l7 - 0.2 && t < T_SPLIT4 + 0.3 ? win(t, CUE.l7 - 0.2, T_SPLIT4 + 0.3, 0.3, 0.3) : 0,
      t >= CUE.aktiv - 0.3 && t < SC.s6 ? 0.8 * win(t, CUE.aktiv - 0.3, SC.s6, 0.3, 0.3) : 0, t >= SC.s6 && t < CUE.sprav + 1.0 ? win(t, SC.s6, CUE.sprav + 1.0, 0.2, 0.3) : 0,
      t >= SC.s8 && t < SC.s9 ? win(t, SC.s8, SC.s9, 0.3, 0.3) : 0, t >= SC.s9 ? win(t, SC.s9, OUTRO_T0 + 0.2, 0.4, 0.4) : 0, this.splitAt(t) ? 0.7 : 0, t >= SC.s6 && t < SC.s8 ? 0.85 * win(t, SC.s6, SC.s8, 0.2, 0.3) : 0);
    let g = x.createLinearGradient(0, 0, 0, 720); g.addColorStop(0, `rgba(2,6,13,${0.92 * topA})`); g.addColorStop(0.6, `rgba(2,6,13,${0.55 * topA})`); g.addColorStop(1, 'rgba(2,6,13,0)');
    x.fillStyle = g; x.fillRect(0, 0, W, 720);
    let kw = 0; for (const k of KEYWORDS) { const s = keywordState(k, t); if (s) kw = Math.max(kw, s.alpha); }
    kw = Math.max(kw, 0.6 * (this.splitAt(t) ? 1 : 0));
    if (kw > 0) { x.save(); x.translate(495, 1440); x.scale(1, 0.45); g = x.createRadialGradient(0, 0, 0, 0, 0, 660);
      g.addColorStop(0, `rgba(2,6,13,${0.82 * kw})`); g.addColorStop(0.55, `rgba(2,6,13,${0.5 * kw})`); g.addColorStop(1, 'rgba(2,6,13,0)');
      x.fillStyle = g; x.fillRect(-660, -660, 1320, 1320); x.restore(); }
  }
  title2l(a, l1, l2, c1, c2, y = 318, s1 = 72, s2 = 80) {
    if (a <= 0.01) return;
    this.label(l1, 495, y, fitFontPx(this.ctx, l1, s1, (q) => `800 ${q}px ${F}`, 3, 900), c1, a, 800, 3);
    this.label(l2, 495, y + s2 + 6, fitFontPx(this.ctx, l2, s2, (q) => `800 ${q}px ${F}`, 3, 900), c2, a, 800, 3);
  }
  overlaySeries(t) {
    const ink = this.ink;
    if (t < SC.s2 + 0.4) {   // S01 title from the first frame + series identity on "пятая"
      const a = win(t, -1, SC.s2 + 0.3, 0.3, 0.45);
      this.title2l(a, 'ПОЧЕМУ ЗУБ', 'НЕ ПОВОРАЧИВАЕТСЯ?', ink.text, ink.text, 320, 80, 80);
      const b = a * ramp(t, CUE.pyat - 0.2, CUE.pyat + 0.4);
      this.label('ALIGNER SCIENCE · 05/10', 495, 498, 34, ink.sub, b, 700, 6);
      this.bar(524, 5, b);
    }
    if (t >= CUE.l7 - 0.3 && t < T_SPLIT4 + 0.3) this.title2l(win(t, CUE.l7 - 0.1, T_SPLIT4 + 0.2, 0.3, 0.3), 'СНАЧАЛА', 'ПРОСТРАНСТВО', ink.text, ink.text, 330, 70, 84);
    if (t >= CUE.aktiv - 0.3 && t < SC.s6) this.title2l(win(t, CUE.aktiv - 0.2, SC.s6, 0.3, 0.3), 'БОЛЬШЕ АКТИВАЦИЯ ≠', 'БОЛЬШЕ ПЕРЕМЕЩЕНИЕ', ink.orange, ink.text, 300, 62, 62);
    if (t >= SC.s6 && t < CUE.sprav + 1.0) this.title2l(win(t, SC.s6, CUE.sprav + 0.9, 0.12, 0.3), 'А ЕСЛИ ЭЛАЙНЕР', 'НЕ СПРАВЛЯЕТСЯ?', ink.text, ink.blue, 330, 70, 78);
    if (t >= SC.s8 && t < SC.s9) this.title2l(win(t, SC.s8, SC.s9, 0.3, 0.3), 'ЧЕТЫРЕ ПРИНЦИПА', 'КОНТРОЛЯ РОТАЦИИ', ink.text, ink.text, 300, 60, 60);
    const a9 = t >= SC.s9 ? win(t, SC.s9 + 0.1, OUTRO_T0 + 0.2, 0.45, 0.5) : 0;
    if (a9 > 0) {
      this.title2l(a9, 'КАК ЭКСТРУДИРОВАТЬ', 'ЗУБЫ НА ЭЛАЙНЕРАХ?', ink.text, ink.text, 300, 64, 64);
      const b = a9 * ramp(t, CUE.extr - 0.2, CUE.extr + 0.4);
      this.label('EXTRUSION — 06/10', 495, 476, 36, ink.blue, b, 800, 5);
      this.bar(502, 6, b, t);
    }
  }

  // ---------- 3D-anchored overlay elements -----------------------------------------------------------------------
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
  mech(name, a, opt = {}) {   // section loop + main contact: force, line of action, lever arm, moment (geometry.json runs)
    const S = this.geo.sections[name], n = S.tooth, ax = this.P[n].apical.clone().normalize(), org = VA(S.org), ink = this.ink;
    const k = (v) => clamp01(v);
    this.loop(S.loop, 'rgba(255,255,255,0.9)', a * k(opt.loop ?? 1), 3);
    if (S.loop_att && S.loop_att.length) this.loop(S.loop_att, ink.blue, a * k(opt.loop ?? 1), 3);
    const runs = S.runs.slice(0, opt.runs || 1), Mmax = Math.max(...['inc11', 'can13', 'pm15_noatt', 'pm15_att'].map((q) => Math.abs(this.geo.sections[q].M)));
    for (const r of runs) {
      const p = VA(r.p), f = VA(r.f).normalize();
      this.loa(p, f, a * k(opt.loa ?? 0)); this.force(p, f, ink.blue, a * k(opt.f ?? 0), opt.len || 3.4, 8);
      if ((opt.arm ?? 0) > 0.01) this.lever(org, p, f, a * k(opt.arm), ink.orange);
    }
    this.axisMark(org, ax, a * k(opt.axis ?? 1));
    const sw = (0.25 + 1.15 * Math.abs(S.M) / Mmax) * Math.PI, ref = VA(S.e1);
    this.arc3(org, ax, ref, opt.r || 6.2, 0.6, 0.6 + Math.sign(S.M) * sw, ink.blue, 7, a * k(opt.mom ?? 0));
    return { org, ax };
  }
  ang15(deg, r = 7.5, a0 = 0, col, a = 1, dash = false) {   // arc about the 15 axis from the current orientation (degrees, sign = rotation sense)
    const c = VA(this.geo.sections.pm15_noatt.org), ax = this.ax15, ref = this.rv(VA(this.geo.teeth['15'].buccal), TH0);
    r = Math.min(r, 6.5);
    { const u = ref.clone().sub(ax.clone().multiplyScalar(ref.dot(ax))).normalize(), v = ax.clone().cross(u);
      const ray = (ang, cl, al) => { const e = c.clone().addScaledVector(u, (r + 1.2) * Math.cos(ang)).addScaledVector(v, (r + 1.2) * Math.sin(ang)); this.dashed(this.proj(c), this.proj(e), cl, 3, al, [7, 6]); };
      ray(a0 * D2R, 'rgba(255,255,255,0.9)', a); ray((a0 + deg) * D2R, col, a); }
    if (dash) { const x = this.ctx; x.save(); x.setLineDash([10, 9]); this.arc3(c, ax, ref, r, a0 * D2R, (a0 + deg) * D2R, col, 6, a, true); x.restore(); }
    else this.arc3(c, ax, ref, r, a0 * D2R, (a0 + deg) * D2R, col, 7, a, true);
    return c;
  }
  chainForce(a, ar, am, deg = THR) {   // power chain on 15: point, line of action, lever arm, moment (derotation sense)
    const C = this.CH, ink = this.ink, cA = this.rp(this.c15, 0), org = cA.clone().addScaledVector(this.ax15, C.A.clone().sub(cA).dot(this.ax15));
    this.loa(C.A, C.T, a, 'rgba(255,255,255,0.9)', 9);
    this.arrow(this.proj(C.A), this.proj(C.A.clone().addScaledVector(C.T, 4.2)), ink.blue, 10, a, 26); this.glow(this.proj(C.A), ink.blue, 22, a * 0.8);
    const foot = this.lever(org, C.A, C.T, ar, ink.orange);
    this.arc3(org, this.ax15, C.T.clone().negate(), 5.0, -0.5, -0.5 - 1.25 * Math.PI, ink.blue, 8, am);   // M15 < 0 about +apical
    return { org, foot };
  }

  overlay(t, side) {
    const ink = this.ink, P = this.P, I = this.I;
    if (t < SC.s2) {                                   // S01
      const S = this.geo.sections, a = win(t, 1.6, SC.s2, 0.4, 0.3);
      const org = VA(S.pm15_noatt.org); this.axisMark(org, this.ax15, a);
      this.loop(S.pm15.loop, ink.blue, a * ramp(t, 2.4, 3.0), 3, [9, 8]); this.loop(S.pm15_noatt.loop, 'rgba(255,255,255,0.95)', a * ramp(t, 2.4, 3.0), 3);
      const g = this.proj(P[15].cusp.clone().addScaledVector(VA(this.geo.teeth['15'].buccal), 6));
      this.chip('целевое положение', { x: g.x - 170, y: g.y - 210 }, this.proj(VA(S.pm15.loop[Math.floor(S.pm15.loop.length * 0.25)])), win(t, 1.0, 4.0, 0.3, 0.3), { size: 26, color: ink.blue });
      this.chip('каппа: карман под цель\nзуб не совпадает с карманом', { x: 330, y: 640 }, null, win(t, 2.8, SC.s2, 0.3, 0.3), { size: 25 });
      this.ang15(-12, 6.5, 0, ink.blue, a * ramp(t, 3.6, 4.2), true);
      this.ang15(-4.5, 5.0, 0, ink.orange, a * ramp(t, 6.0, 6.6));
      this.chip('план: −12°', { x: 820, y: 900 }, null, a * ramp(t, 3.8, 4.3), { size: 24, color: ink.blue });
      this.chip('возможное неполное выражение\nне обязательный исход', { x: 790, y: 1010 }, null, a * ramp(t, 6.2, 6.7), { size: 23, color: ink.orange });
      this.caption('схема · 15 ротирован дисто-вестибулярно · мгновенного перемещения нет', win(t, 2.2, SC.s2, 0.3, 0.3), 1390);
    } else if (t < SC.s3) {                            // S02 morphology
      const ap = (n) => win(t, n === 13 ? CUE.klyki - 0.1 : n === 15 ? CUE.premol - 0.1 : CUE.l4, SC.s3, 0.3, 0.3);
      const L = ramp(t, CUE.formy - 0.1, CUE.formy + 0.4), Fk = ramp(t, CUE.koronki, CUE.koronki + 0.4), Ar = ramp(t, CUE.koronki + 0.9, CUE.koronki + 1.3), Mo = ramp(t, CUE.vrash1 - 0.2, CUE.vrash1 + 0.4);
      const names = { 11: 'inc11', 13: 'can13', 15: 'pm15_noatt' }, lab = { 11: 'РЕЗЕЦ', 13: 'КЛЫК', 15: 'ПРЕМОЛЯР' };
      for (const n of [11, 13, 15]) {
        const a = ap(n); this.mech(names[n], a, { loop: L, loa: Fk, f: Fk, arm: Ar, mom: Mo, axis: 1, r: 5.0, len: 3.0 });
        const q = this.proj(P[n].cusp); const pos = n === 11 ? { x: q.x + 40, y: q.y - 150 } : n === 13 ? { x: q.x + 185, y: q.y - 20 } : { x: q.x + 270, y: q.y - 30 };
        this.chip(lab[n], pos, null, a, { size: 26, weight: 800, color: n === 15 ? ink.blue : undefined });
      }
      this.chip('округлая коронка: нормаль ближе к оси\n→ меньше плечо → меньше момент', { x: 330, y: 560 }, null, win(t, CUE.vrash1 - 0.1, SC.s3, 0.3, 0.3), { size: 24, color: ink.orange });
      this.caption('схема · срез на 45 % коронки · карман повёрнут на 2° жёстко, без зазора · не FEM', win(t, CUE.formy, SC.s3, 0.3, 0.3), 1390);
    } else if (t < SC.s4) {                            // S03 split
      const a = win(t, SC.s3 + 0.1, SC.s4, 0.25, 0.25), F1 = ramp(t, SC.s3 + 0.5, SC.s3 + 0.9), Ar = ramp(t, CUE.sistemoy - 0.3, CUE.sistemoy + 0.2), Mo = ramp(t, CUE.sistemoy + 0.3, CUE.sistemoy + 0.7);
      if (side === 'L' && t >= CUE.l6 - 0.3) {   // idealised couple (two equal opposite parallel forces)
        const S = this.geo.sections.pm15_noatt, org = VA(S.org), e1 = VA(S.e1), e2 = VA(S.e2), ca = win(t, CUE.l6 - 0.3, SC.s4, 0.3, 0.25), d = 2.6;
        const p1 = org.clone().addScaledVector(e1, d), p2 = org.clone().addScaledVector(e1, -d);
        this.loop(S.loop, 'rgba(255,255,255,0.6)', ca, 2);
        this.force(p1, e2.clone().negate(), ink.blue, ca, 3.6, 9); this.force(p2, e2, ink.blue, ca, 3.6, 9);
        this.loa(p1, e2, ca * 0.8); this.loa(p2, e2, ca * 0.8);
        this.lever(p1.clone().addScaledVector(e2, -4.2), p2, e2, ca, ink.orange);
        this.axisMark(org, this.ax15, ca);
        this.arc3(org, this.ax15, e1, 4.4, 1.2, 1.2 - 1.3 * Math.PI, ink.blue, 7, ca * ramp(t, CUE.l6, CUE.l6 + 0.4));
        this.chip('ΣF = 0 · M = F · d', { x: W / 4, y: 1240 }, null, ca, { size: 26, weight: 800 });
        this.chip('идеализация', { x: W / 4, y: 1320 }, null, ca, { size: 22 });
      } else {
        const nm = side === 'R' ? 'pm15_att' : 'pm15_noatt', o = this.mech(nm, a, { loop: F1, loa: F1, f: F1, arm: Ar, mom: Mo, r: 5.4, len: 3.2 });
        const r = this.geo.sections[nm].runs[0], fp = this.proj(VA(r.p).addScaledVector(VA(r.f), -3.6));
        if (Ar > 0.01) this.chip('плечо', { x: (side === 'R' ? 3 : 1) * W / 4, y: 1240 }, this.proj(o.org.clone().lerp(VA(r.p).addScaledVector(VA(r.f), o.org.clone().sub(VA(r.p)).dot(VA(r.f))), 0.5)), a * Ar, { size: 24, color: ink.orange });
        if (side === 'R') {
          const ws = this.proj(this.rp(VA(this.geo.att15.point), TH0));
          this.chip('рабочая\nповерхность', { x: 3 * W / 4 + 60, y: 820 }, ws, win(t, CUE.rabochie - 0.1, SC.s4, 0.25, 0.25), { size: 22, color: ink.blue });
          if (t >= CUE.l6 - 0.3) {
            const Fv = VA(this.geo.sections.pm15_att.F).normalize(), ca = win(t, CUE.l6 - 0.3, SC.s4, 0.3, 0.25);
            this.arrow(this.proj(o.org), this.proj(o.org.clone().addScaledVector(Fv, 3.4)), ink.blue, 6, ca * 0.85, 18);
            this.chip('реальный контакт:\nвозможна и ΣF ≠ 0', { x: 3 * W / 4, y: 1300 }, null, ca, { size: 22 });
          }
        }
        if (side === 'L') this.chip('нет аттачмента:\nмалое плечо', { x: W / 4, y: 1320 }, null, a * Mo, { size: 22 });
      }
      if (side === 'R') this.caption('схема · одинаковые анатомия, ротация, активация, масштаб и ракурс · не FEM', a, 1400);
    } else if (t < SC.s5) {                            // S04 space
      const S = this.geo.s04;
      if (!this.splitAt(t)) {
        const a = win(t, SC.s4 + 0.1, T_SPLIT4, 0.25, 0.3);
        this.axisMark(VA(this.geo.sections.pm15_noatt.org), this.ax15, a);
        this.ang15(-12, 7.8, 0, ink.blue, a * win(t, SC.s4 + 0.2, CUE.l7 + 0.4, 0.3, 0.3), true);
        const go = easeInOut(ramp(t, SC.s4 + 0.4, CUE.nekuda)); if (go > 0.02 && t < CUE.l7) this.ang15(-(TH0 - S.stop_deg) * go, 9.4, 0, ink.white, a);
        const cp = this.proj(VA(S.contact_point)), ca = win(t, CUE.nekuda - 0.25, CUE.l7 + 0.6, 0.15, 0.4);
        this.glow(cp, ink.red, 46, ca * 0.8);
        if (ca > 0.01) { const x = this.ctx; x.save(); x.globalAlpha *= ca; x.strokeStyle = ink.red; x.lineWidth = 8; x.lineCap = 'round'; x.beginPath(); x.moveTo(cp.x - 22, cp.y - 22); x.lineTo(cp.x + 22, cp.y + 22); x.moveTo(cp.x + 22, cp.y - 22); x.lineTo(cp.x - 22, cp.y + 22); x.stroke(); x.restore(); }
        this.chip('межзубный контакт 14/15\nтраектория заблокирована', { x: cp.x + 180, y: cp.y - 170 }, cp, ca, { size: 24, color: ink.red });
        this.caption('схема · цифровая траектория деротации · коронки не проходят друг сквозь друга', a, 1390);
      } else {
        const a = win(t, T_SPLIT4 + 0.1, SC.s5, 0.25, 0.25), cp = this.proj(VA(S.contact_point));
        if (side === 'L') this.chip('ограниченная IPR\nпо показаниям', { x: W / 4, y: 1240 }, cp, win(t, CUE.separ - 0.2, SC.s5, 0.3, 0.3), { size: 22, color: ink.red });
        else { const d = VA(this.geo.pre14.dir), c14 = P[14].cusp; this.arrow(this.proj(c14.clone().addScaledVector(d, -1.5)), this.proj(c14.clone().addScaledVector(d, 2.6)), ink.blue, 8, win(t, CUE.predv, SC.s5, 0.3, 0.3), 20);
          this.chip('14 — отдельный\nэтап staging', { x: 3 * W / 4, y: 1240 }, this.proj(c14), win(t, CUE.predv, SC.s5, 0.3, 0.3), { size: 22, color: ink.blue }); }
        const fa = ramp(t, CUE.sosed - 0.3, CUE.l8e + 0.3);
        this.ang15(-12 * easeInOut(fa), 9.0, 0, ink.green, a * (fa > 0.02 ? 1 : 0));
        this.chip('траектория доступна', { x: (side === 'R' ? 3 : 1) * W / 4, y: 1335 }, null, a * ramp(t, CUE.l8e - 0.2, CUE.l8e + 0.2), { size: 22, color: ink.green });
        if (side === 'R') this.caption('схема · величина IPR индивидуальна, не назначается · пространство ≠ гарантия результата', a, 1405);
      }
    } else if (t < SC.s6) {                            // S05 staging
      const step = side === 'R' ? 2 : 1, s = this.stage(t, step), a = win(t, SC.s5 + 0.1, SC.s6, 0.25, 0.25), cx = (side === 'R' ? 3 : 1) * W / 4;
      this.axisMark(VA(this.geo.sections.pm15_noatt.org), this.ax15, a);
      const x = this.ctx, y0 = 1215, n = s.n, w = 400 / n;
      x.save(); x.globalAlpha *= a;
      for (let i = 0; i < n; i++) { x.fillStyle = i < s.i - (s.i === n && s.tooth <= 0.01 ? 0 : 1) ? (side === 'R' ? ink.orange : ink.blue) : i === s.i - 1 ? '#ffffff' : 'rgba(255,255,255,0.25)';
        x.beginPath(); x.roundRect(cx - 200 + i * w + 2, y0, w - 4, 12, 5); x.fill(); }
      x.restore();
      this.label(`этап ${Math.min(s.i, n)} / ${n}`, cx, y0 + 52, 28, ink.text, a, 700, 1);
      this.label(`карман впереди на ${step}°`, cx, y0 + 92, 24, side === 'R' ? ink.orange : ink.blue, a * (s.tooth > 0.05 ? 1 : 0), 700, 1);
      if (side === 'R') {
        this.chip('Simon et al., 2014 · ротация премоляров, Invisalign\nсредняя точность: < 1,5°/каппа — 41,8 % · > 1,5°/каппа — 23,2 %', { x: 495, y: 1340 }, null, win(t, CUE.tochn - 0.6, SC.s6, 0.3, 0.3), { size: 21 });
        this.caption('условные математические примеры · не клиническое назначение · не норма активации', a, 1420);
      }
    } else if (t < SC.s7) {                            // S06 install
      const C = this.CH, ap = (t0, t1) => win(t, t0, t1, 0.25, 0.3);
      const at = this.proj(this.rp(VA(this.geo.att15.point), THR));
      this.chip('аттачмент на 15 удалён\n(Wang 2025, рис. 10b)', { x: 700, y: 1240 }, at, ap(CUE.sprav - 1.0, CUE.sprav + 0.9), { size: 22 });
      const b15 = this.proj(VA(this.geo.buttons['15'].surface)), b16 = this.proj(VA(this.geo.buttons['16'].surface));
      this.chip('кнопки фиксированы к эмали', { x: 495, y: 1250 }, null, ap(CUE.sprav + 0.95, CUE.l11 + 0.4), { size: 24 });
      this.chip('звено → кнопка 15', { x: b15.x + 40, y: 1250 }, b15, ap(CUE.l11 + 0.1, CUE.knopki + 0.5), { size: 23, color: ink.blue });
      this.chip('звено → опорная кнопка 16', { x: b16.x, y: 1250 }, b16, ap(CUE.elast + 0.35, CUE.cep11 + 0.4), { size: 23, color: ink.orange });
      const fa = win(t, CUE.cep11 - 0.2, SC.s7, 0.3, 0.2);
      this.chainForce(fa, ramp(t, CUE.cep11 + 0.15, CUE.cep11 + 0.45) * fa, ramp(t, CUE.cep11 + 0.45, CUE.cep11 + 0.8) * fa);
      this.caption('схема по принципу Wang 2025 (Int J Oral Sci), рис. 10b · кнопки и сторона цепочки —\nсхема CK для дисто-вестибулярной ротации · не протокол', win(t, CUE.l11, SC.s7, 0.3, 0.2), 600);
    } else if (t < SC.s6b) {                           // S07 removable aligner, fixed chain
      const ch = this.proj(this.CH.A.clone().lerp(this.CH.B, 0.5));
      this.chip('вырез: кнопки + путь цепочки\nоткрыт к десне', { x: 495, y: 1250 }, ch, win(t, CUE.vyrez - 0.3, CUE.snimat - 0.2, 0.25, 0.25), { size: 23, color: ink.blue });
      this.chip('цепочка остаётся на кнопках', { x: 495, y: 1250 }, ch, win(t, CUE.snimat + 0.1, SC.s6b, 0.25, 0.25), { size: 24, color: ink.blue });
      this.caption('геометрическая проверка: каппа снимается по окклюзионной оси без контакта\nс кнопками и цепочкой · подходит не каждому пациенту', win(t, SC.s7 + 0.3, SC.s6b, 0.3, 0.2), 600);
    } else if (t < SC.s8) {                            // S06B biomechanics of the chain
      const a = win(t, SC.s6b + 0.2, SC.s8, 0.3, 0.3), M = this.geo.mech, C = this.CH;
      const fm = ramp(t, CUE.vrash13 - 0.2, CUE.vrash13 + 0.3);
      const o = this.chainForce(a, a * ramp(t, CUE.tyanut, CUE.tyanut + 0.4), a * fm);
      this.chip('плечо силы', { x: 300, y: 1150 }, this.proj(o.org.clone().lerp(o.foot, 0.5)), a * ramp(t, CUE.tyanut + 0.2, CUE.tyanut + 0.6), { size: 23, color: ink.orange });
      this.chip('линейная сила: дистально\n(возможный наклон / смещение 15)', { x: 700, y: 1040 }, this.proj(C.A.clone().addScaledVector(C.T, 3.5)), a * ramp(t, CUE.tyanut + 0.4, CUE.tyanut + 0.8), { size: 21, color: ink.blue });
      const ra = a * ramp(t, CUE.kontr13 - 0.3, CUE.kontr13 + 0.2), c16 = this.P[16].crown_c, ax16 = this.P[16].apical.clone().normalize();
      this.arrow(this.proj(C.B), this.proj(C.B.clone().addScaledVector(C.T, -4.0)), ink.orange, 10, ra, 26);
      this.arc3(c16.clone().addScaledVector(ax16, C.B.clone().sub(c16).dot(ax16)), ax16, C.T.clone(), 5.6, 0.3, 0.3 + Math.sign(M.M16) * 0.9 * Math.PI, ink.red, 6, ra * ramp(t, CUE.oporu - 0.2, CUE.oporu + 0.3));
      this.chip('реакция на 16: мезиально\nвозможны момент и смещение', { x: 700, y: 1250 }, this.proj(C.B), ra, { size: 21, color: ink.orange });
      this.chip('каппа — возможная стабилизация опоры\nопора не абсолютна', { x: 495, y: 1335 }, null, a * ramp(t, CUE.oporu, CUE.oporu + 0.4), { size: 21, color: ink.orange });
      this.caption('одна цепочка = сила + момент, не чистая пара · сила эластомера со временем снижается\n(Halimi 2012; Andhare 2021) · без граммов и сроков замены', a, 1410);
    } else if (t < SC.s9) {                            // S08 four principles, each with a 3D action
      const s = PRINCIPLES.map((p) => win(t, p.at - 0.1, SC.s9, 0.25, 0.3)), cur = PRINCIPLES.findLastIndex((p) => t >= p.at - 0.1);
      PRINCIPLES.forEach((p, i) => this.chip(`${p.k}\n${p.ru}`, { x: [290, 700, 290, 700][i], y: [1120, 1120, 1240, 1240][i] }, null, s[i], { size: 23, weight: 800, color: i === cur ? ink.blue : undefined }));
      const cp = this.proj(VA(this.geo.s04.contact_point)), c56 = this.proj(this.P[15].crown_c.clone().lerp(this.P[16].crown_c, 0.5));
      this.glow(cp, ink.green, 40, s[0] * 0.7); this.glow(c56, ink.green, 40, s[0] * 0.7);
      if (cur === 1 || s[1] > 0) this.chainForce(s[1] * (cur === 1 ? 1 : 0.5), 0, s[1] * (cur === 1 ? 1 : 0.5));
      if (s[2] > 0.01) { const c = VA(this.geo.sections.pm15_noatt.org), ref = this.rv(VA(this.geo.teeth['15'].distal), THR), u = ramp(t, CUE.p_stag - 0.1, CUE.p_stag + 0.7);
        for (let i = 0; i < 12; i++) { const ang = (-i * 6) * D2R, q = this.proj(c.clone().addScaledVector(ref, 6.8 * Math.cos(ang)).addScaledVector(this.ax15.clone().cross(ref).normalize(), 6.8 * Math.sin(ang))); this.dot(q, i < u * 12 ? ink.blue : 'rgba(255,255,255,0.35)', 6, s[2]); } }
      this.chip('каппа села? зуб на этапе?', { x: 700, y: 980 }, this.proj(this.P[15].cusp), s[3], { size: 22, color: ink.green });
      this.caption('алгоритм проверки, не протокол · не увеличивать активацию при потере tracking\nведение off-tracking — EP10', win(t, SC.s8 + 0.3, SC.s9, 0.3, 0.3), 1400);
    } else {                                           // S09 open loop: extrusion of 12
      const a = win(t, SC.s9 + 0.4, OUTRO_T0, 0.4, 0.3), E = this.geo.ext12, ax = VA(E.axis).normalize(), off = ax.clone().multiplyScalar(E.offset_apical_mm);
      const p = VA(E.attachment).add(off).addScaledVector(VA(E.n), 0.5).addScaledVector(ax, 0.7);
      const fa = a * ramp(t, CUE.extr + 0.2, CUE.extr + 0.6);
      this.arrow(this.proj(p), this.proj(p.clone().addScaledVector(ax, -4.5)), ink.blue, 10, fa, 26); this.glow(this.proj(p), ink.blue, 26, fa * 0.8);
      this.chip('рабочая поверхность\nгоризонтального аттачмента', { x: 330, y: 1180 }, this.proj(p), fa, { size: 22, color: ink.blue });
      this.chip('целевое положение', { x: 720, y: 1290 }, this.proj(this.P[12].cusp), a * ramp(t, SC.s9 + 0.6, SC.s9 + 1.0), { size: 22 });
      this.caption('схема · условный экструзивный вектор · без величин', a, 1400);
    }
  }

  // ---------- cover (1080×1920) -------------------------------------------------------------------------------------
  renderCover() {
    const x = this.ctx, I = this.I; this.ink = INK.g; this.viewDY = -40; this.vp = { x0: 0, w: W };
    this.resetInst(I); this.jaw(I, true, false); this.rot15(I, THR); this.show(I, 'button_15'); this.show(I, 'button_16'); this.drawChain(this.chainOn());
    this.ghost(I, 15, 0.9, 0); this.tint(I, 15, '#3d8fe8', 0.18);
    const C = this.CH, tg = this.P[15].crown_c.clone().lerp(C.A.clone().lerp(C.B, 0.35), 0.5).toArray();
    this.setCam(orbit(0, tg, 62, -42, 66)); this.scene.background = this.bg.g; this.renderer.render(this.scene, this.camera);
    x.clearRect(0, 0, W, H); x.drawImage(this.renderer.domElement, 0, 0, W, H);
    const g = x.createLinearGradient(0, 0, 0, 760); g.addColorStop(0, 'rgba(2,6,13,0.94)'); g.addColorStop(0.7, 'rgba(2,6,13,0.6)'); g.addColorStop(1, 'rgba(2,6,13,0)');
    x.fillStyle = g; x.fillRect(0, 0, W, 760);
    this.ink = INK.g; this.loop(this.geo.sections.pm15.loop, INK.g.blue, 1, 4, [12, 9]);
    this.chip('цель', { x: 860, y: 1330 }, this.proj(VA(this.geo.sections.pm15.loop[Math.floor(this.geo.sections.pm15.loop.length * 0.6)])), 1, { size: 26, color: INK.g.blue });
    this.chainForce(1, 1, 1);
    this.drawTop(1);
    this.label('КАК КОНТРОЛИРОВАТЬ', 540, 360, fitFontPx(x, 'КАК КОНТРОЛИРОВАТЬ', 82, (q) => `800 ${q}px ${F}`, 3, 960), INK.g.text, 1, 800, 3);
    this.label('РОТАЦИЮ?', 540, 460, 100, INK.g.text, 1, 800, 4);
    this.label('ROTATION', 540, 590, 116, INK.g.blue, 1, 800, 8);
    const g2 = x.createLinearGradient(0, 1500, 0, 1920); g2.addColorStop(0, 'rgba(2,6,13,0)'); g2.addColorStop(0.5, 'rgba(2,6,13,0.75)'); g2.addColorStop(1, 'rgba(2,6,13,0.9)');
    x.fillStyle = g2; x.fillRect(0, 1500, W, 420);
    this.label('схема', 540, 1625, 22, INK.g.sub, 1, 600, 2);
    this.label('ALIGNER SCIENCE · 05/10', 540, 1690, 40, INK.g.text, 1, 700, 6);
    { const sx = this.ctx; sx.save(); sx.translate(45, 0); this.bar(1722, 5, 1); sx.restore(); }
    return this.grab('image/jpeg', 0.95);
  }

  grab(mime = 'image/jpeg', q = 0.92) { return this.out.toDataURL(mime, q); }
}
