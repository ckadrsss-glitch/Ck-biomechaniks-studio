// ALIGNER SCIENCE · 04/10 — ANCHORAGE. Deterministic Three.js film (window.CK).
// One 3D stage: Dental Scope upper + lower dentition in native occlusion (scripts/ep04_geometry.py -> /outputs/ep04/assets).
// Gingiva and both whole-arch aligners follow the teeth through a per-vertex skin (COLOR_0 -> attribute "skin"). Two
// instances of the dentition for the CLASS II / CLASS III split screen. Parts: precision-cut hooks (schematic), buttons,
// latex rings, schematic mini-screw 1.4 x 8 mm, rigid connector, canine attachment. 2D overlay = force directions,
// reactions, possible side effects, chips and kinetic type, projected from 3D. ILLUSTRATIVE: directions only, no
// magnitudes, no grams, no FEM. Characters of the CK elastics series (src/characters.js, verbatim). Science: docs/evidence.md.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { BRAND, backgroundCanvas, drawOutro } from '/legacy/ck-biomechanics-3d/ck-core/web/brand.js';
import { TOP } from '/legacy/ck-biomechanics-3d/ck-core/web/caption.js';
import { keywordState, fitFontPx } from '/legacy/ck-biomechanics-3d/ck-core/web/kinetic.js';
import { makeFox, poseFox, makeRabbit, poseRabbit, makeKangaroo, poseKangaroo } from './characters.js';
import { DURATION, FPS, OUTRO_T0, KEYWORDS, QUESTIONS, CUE, SC, CAMEO, clamp01, smooth, easeInOut, easeOut, lerp, ramp, win } from './timeline.js';

const W = BRAND.width, H = BRAND.height, F = 'Montserrat, sans-serif';
const A = '/outputs/ep04/assets/';
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const D2R = Math.PI / 180;
const IDX = [11, 12, 13, 14, 15, 16, 17, 21, 22, 23, 24, 25, 26, 27, 31, 32, 33, 34, 35, 36, 37, 41, 42, 43, 44, 45, 46, 47];
const ANT = [12, 11, 21, 22];
const ARROW_MM = 4.5;       // on-screen length of a unit force / reaction vector (directions only)
const CS = 13;              // character scale (same for all three, as in the series; never resized per shot)
const INK = {   // legacy semantics; blue = active, orange = reaction / anchorage, red = risk
  g: { text: '#ffffff', sub: 'rgba(235,242,255,0.78)', blue: '#4AA3FF', red: '#E56B52', orange: '#FF9A3C', chip: 'rgba(6,16,31,0.74)', chipLine: 'rgba(255,255,255,0.28)', top: '#eef2f7',
    veil: 'rgba(7,12,22,' },
};
function pearlCanvas() {
  const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
  const g = x.createRadialGradient(W / 2, H * 0.46, 0, W / 2, H * 0.5, Math.hypot(W, H) * 0.62);
  g.addColorStop(0, '#f4f2ee'); g.addColorStop(0.5, '#e6e4df'); g.addColorStop(1, '#cfcdc8');
  x.fillStyle = g; x.fillRect(0, 0, W, H); return c;
}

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
    this.ctx = this.out.getContext('2d');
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
    const [geo, a0, l0, p0, a1, l1, p1] = await Promise.all([fetch(A + 'geometry.json').then((x) => x.json()),
      L.loadAsync(A + 'arch.glb'), L.loadAsync(A + 'aligner.glb'), L.loadAsync(A + 'parts.glb'), L.loadAsync(A + 'arch.glb'), L.loadAsync(A + 'aligner.glb'), L.loadAsync(A + 'parts.glb')]);
    this.geo = geo;
    const byName = (g) => { const o = {}; g.scene.traverse((m) => { if (m.isMesh) { if (!m.geometry.attributes.normal) m.geometry.computeVertexNormals(); o[m.name] = m; } }); return o; };
    const S = this.scene = new THREE.Scene(); S.environment = this.env;
    this.P = {};
    for (const [n, d] of Object.entries(geo.teeth)) this.P[n] = Object.fromEntries(Object.entries(d).map(([k, v]) => [k, V3(...v)]));
    this.DIST = Object.fromEntries(Object.entries(geo.distal_dir).map(([n, v]) => [n, V3(...v)]));
    this.latex = new THREE.MeshPhysicalMaterial({ color: '#d9b47c', roughness: 0.66, metalness: 0, sheen: 0.5, sheenRoughness: 0.6, sheenColor: new THREE.Color('#fff1d6'),
      envMap: this.env, envMapIntensity: 0.45, transparent: true, opacity: 0.94, emissive: new THREE.Color('#4a3216'), emissiveIntensity: 0.3 });
    this.I = [this.makeInst(byName(a0), byName(l0), byName(p0), true), this.makeInst(byName(a1), byName(l1), byName(p1), false)];
    { const n = V3(...geo.screw.axis_out), e = V3(...geo.screw.entry); this.scrClip = [new THREE.Plane(n, -n.dot(e))]; }   // clinical: thread hidden in the bone
    this.RG = {};
    for (const k of ['c2', 'c3', 'direct']) { this.RG[k] = this.ringData(geo['ring_' + k], false); this.RG[k + 'r'] = this.ringData(geo['ring_' + k], true); }
    this.band = new THREE.Mesh(new THREE.BufferGeometry(), this.latex.clone()); this.band.castShadow = true; this.band.visible = false; this.I[0].group.add(this.band);
    const R0 = this.RG.c2.R0, r0 = this.RG.c2.r0;
    this.torus = new THREE.Mesh(new THREE.TorusGeometry(R0, r0, 18, 72), this.band.material); this.torus.visible = false; this.I[0].group.add(this.torus);
    this.ch = { fox: makeFox(), rabbit: makeRabbit(), kangaroo: makeKangaroo() };
    for (const c of Object.values(this.ch)) { c.root.visible = false; c.root.traverse((m) => { if (m.isMesh) m.castShadow = false; }); S.add(c.root); }
    this.lights(S);
    const CY = 'КАК СОХРАНИТЬ ОПОРУ? абвгдежзийклмнопрстуфхцчшщъыьэюя ABC 0123 →';
    await Promise.all([...[600, 700, 800].map((w) => document.fonts.load(`${w} 60px Montserrat`, CY)), document.fonts.load('500 28px Inter', 'CK BIOMECHANICS')]);
    await document.fonts.ready;
    if (!document.fonts.check('800 60px Montserrat', 'Ж')) throw new Error('Montserrat Cyrillic not loaded');
  }

  ringData(G, rev) {
    let P = G.P.map((v) => V3(...v)), S = G.S.map((v) => V3(...v)), T = G.T.map((v) => V3(...v)), rwA = G.r_wrapA, rwB = G.r_wrapB;
    if (rev) { P.reverse(); S.reverse(); T = T.reverse().map((v) => v.negate()); [rwA, rwB] = [rwB, rwA]; }
    const NO = P.map((_, k) => T[k].clone().cross(S[k]).normalize());
    if (NO.reduce((s, v) => s + v.x, 0) > 0) NO.forEach((v) => v.negate());          // right side: outward = -X
    return { P, S, T, NO, rwA, rwB, r: G.r_tube, r0: G.r_tube0, R0: G.r_lumen + G.r_tube0, hookA: V3(...(rev ? G.hookB : G.hookA)), hookB: V3(...(rev ? G.hookA : G.hookB)) };
  }

  // one dentition instance (teeth, gingiva, aligners, parts); gingiva + aligners skinned to the teeth offsets
  makeInst(M, AL, PR, main) {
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
    const metal = () => new THREE.MeshPhysicalMaterial({ color: '#c8ced6', metalness: 1, roughness: 0.28, envMap: this.env, envMapIntensity: 1.1 });
    const hookMat = new THREE.MeshPhysicalMaterial({ color: '#e4eef9', roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.1, envMap: this.env, envMapIntensity: 0.6, transparent: true, opacity: 0.82 });
    const shellMat = new THREE.MeshPhysicalMaterial({ color: '#eef5ff', roughness: 0.2, clearcoat: 1, envMap: this.env, envMapIntensity: 0.5, transparent: true, opacity: 0.28, depthWrite: false });
    I.parts = {};
    for (const [k, m] of Object.entries(PR)) {
      m.material = k.startsWith('button') ? metal() : k.startsWith('pc_') ? hookMat.clone() : k.startsWith('ring') ? this.latex.clone()
        : k === 'screw' ? new THREE.MeshPhysicalMaterial({ color: '#aeb5bf', metalness: 1, roughness: 0.34, envMap: this.env, envMapIntensity: 1.2 })
        : k === 'connector' ? new THREE.MeshPhysicalMaterial({ color: '#d6dbe1', metalness: 1, roughness: 0.22, envMap: this.env, envMapIntensity: 1.2 })
        : k.startsWith('shell') ? shellMat.clone() : this.composite();
      if (k.startsWith('shell')) m.renderOrder = 6;
      m.castShadow = !k.startsWith('shell'); m.visible = false; g.add(m); I.parts[k] = m;
    }
    if (main) {   // alternative (possible) incisor position: red translucent ghosts
      I.ghost = {};
      for (const n of ANT) { const gm = new THREE.Mesh(M[`tooth_${n}`].geometry, new THREE.MeshPhysicalMaterial({ color: '#f3c2b6', emissive: '#e0604a', emissiveIntensity: 0.4,
        roughness: 0.4, transparent: true, opacity: 0, depthWrite: false, envMap: this.env })); gm.renderOrder = 4; gm.visible = false; g.add(gm); I.ghost[n] = gm; }
    }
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
    for (const n of IDX) { this.setOff(I, n, V3(0, 0, 0)); I.mats[n].emissiveIntensity = 0; I.teeth[n].quaternion.identity(); }
    for (const c of I.cut) c.set(0, 0, 0, 0);
    for (const [k, m] of Object.entries(I.parts)) { m.visible = false; m.position.set(0, 0, 0); m.quaternion.identity(); if (m.material.userData.op0 === undefined) m.material.userData.op0 = m.material.opacity; m.material.opacity = m.material.userData.op0; }
    if (I.ghost) for (const gm of Object.values(I.ghost)) gm.visible = false;
    I.gU.userData.u.uOpacity.value = 1; I.gL.userData.u.uOpacity.value = 1;
    I.group.position.set(0, 0, 0); I.group.visible = true;
  }
  tint(I, n, col, a) { const m = I.mats[n]; if (a <= 0.005) return; m.emissive.set(col); m.emissiveIntensity = Math.max(m.emissiveIntensity, a); }
  alOp(I, up, lo) { for (const [m, v] of [[I.alU, up], [I.alL, lo]]) { m.material.userData.u.uOp.value = v; m.visible = v > 0.01; } }
  jaw(I, up, lo) {
    for (const n of IDX) { const v = n < 30 ? up : lo; I.teeth[n].visible = v; if (I.plugs[n]) I.plugs[n].visible = v; }
    I.gingU.visible = up; I.gingL.visible = lo;
  }
  gum(I, a) { I.gU.userData.u.uOpacity.value = a; I.gL.userData.u.uOpacity.value = a; }
  screwClip(I) { const m = I.parts.screw.material, on = I.gU.userData.u.uOpacity.value > 0.6; m.clippingPlanes = on ? this.scrClip : []; }
  show(I, k, a = 1) {   // part visibility with fade (transparent parts) / pop (opaque parts at a > 0.5)
    const m = I.parts[k]; if (!m || a <= 0.01) return; m.visible = true;
    if (m.material.transparent) m.material.opacity = m.material.userData.op0 * a; else m.visible = a > 0.5;
  }
  fadeRing(I, k, a) { const m = I.parts[k]; if (!m || a <= 0.01) return; m.visible = true; m.material.opacity = 0.94 * a; }
  cut(I, slot, anchor, a) { if (a <= 0.01) return; const s = this.geo.anchors[anchor].surface; I.cut[slot].set(s[0], s[1], s[2], this.geo.cutout_radius_mm * a); }
  dist(n, mm) { return this.DIST[n].clone().multiplyScalar(mm); }

  // ---------- character cameos (fox: Class II, rabbit: Class III, kangaroo: direct skeletal) ------------------------------
  sched(t0) { return { in: t0, pop: t0 + 0.18, hop: t0 + 0.48, hook: t0 + 0.56, pull: t0 + 1.16, snap: t0 + 1.24, out: t0 + 1.70, gone: t0 + 1.84 }; }
  cameoCfg(name) {
    const RG = this.RG;
    if (name === 'fox') return { ch: 'fox', R: RG.c2, mesh: 'ring_c2', t0: CAMEO.fox, face: Math.PI, dn: 2.0, dOff: V3(0, -1.6, 2.4), pp: V3(-2, -8, -3), out: V3(0, -2.6, 5.5) };
    if (name === 'rabbit') return { ch: 'rabbit', R: RG.c3r, mesh: 'ring_c3', t0: CAMEO.rabbit, face: 0, dn: 2.2, dOff: V3(0, 1.2, -2.0), pp: V3(-3, 8, -5), out: V3(-2, 3.5, 2.5) };
    return { ch: 'kangaroo', R: RG.directr, mesh: 'ring_direct', t0: CAMEO.kangaroo, face: Math.PI, dn: 2.2, dOff: V3(0, -1.4, 1.8), pp: V3(-3, -3, 7), out: V3(-2, 4, -3.5) };
  }
  ringBand(E, sEnd, end, rWrapEnd = 0.7) {   // closed centre line of the ring from hook A along the cleared path to `end`
    const N = E.P.length, f = Math.max(0, Math.min(1, sEnd)) * (N - 1), k1 = Math.floor(f);
    const P = E.P.slice(0, k1 + 1).map((v) => v.clone()), S = E.S.slice(0, k1 + 1).map((v) => v.clone()), T = E.T.slice(0, k1 + 1).map((v) => v.clone());
    P.push(end.clone()); const te = end.clone().sub(P[P.length - 2]); if (te.length() < 1e-3) te.copy(T[T.length - 1]); te.normalize();
    T.push(te); S.push(te.clone().cross(E.NO[Math.min(N - 1, k1 + 1)]).normalize().multiplyScalar(-1));
    if (S[S.length - 1].dot(S[S.length - 2]) < 0) S[S.length - 1].negate();
    const d = [0]; for (let i = 1; i < P.length; i++) d.push(d[i - 1] + P[i].distanceTo(P[i - 1])); const Lt = d[d.length - 1];
    const hw = d.map((x) => 0.62 + (E.rwA - 0.62) * Math.exp(-x / 3) + (rWrapEnd - 0.62) * Math.exp(-(Lt - x) / 1.2));
    const Ap = P.map((p, i) => p.clone().addScaledVector(S[i], hw[i])), Bp = P.map((p, i) => p.clone().addScaledVector(S[i], -hw[i]));
    const wrap = (c, sv, tv, r) => { const o = []; for (let j = 1; j < 12; j++) { const th = Math.PI * j / 12; o.push(c.clone().addScaledVector(sv, r * Math.cos(th)).addScaledVector(tv, r * Math.sin(th))); } return o; };
    const pts = [...Ap, ...wrap(P[P.length - 1], S[S.length - 1], T[T.length - 1], hw[hw.length - 1]), ...Bp.reverse(), ...wrap(P[0], S[0].clone().negate(), T[0].clone().negate(), hw[0])];
    const perim0 = 2 * Math.PI * E.R0, perim = 2 * Lt + Math.PI * (hw[0] + hw[hw.length - 1]);
    return { pts, r: Math.max(E.r, E.r0 * Math.sqrt(Math.min(1, perim0 / perim))) };
  }
  setBand(b) { this.band.geometry.dispose(); this.band.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(b.pts, true, 'catmullrom', 0.5), 260, b.r, 12, true); this.band.visible = true; }
  holdPoint(name) {
    const c = this.ch[name]; c.root.updateMatrixWorld(true);
    if (name === 'fox') return c.head.localToWorld(c.mouthLocal.clone());
    if (name === 'rabbit') return c.body.localToWorld(c.holdLocal.clone());
    return c.arms[0].g.localToWorld(V3(0, -0.155, 0.055)).add(c.arms[1].g.localToWorld(V3(0, -0.155, 0.055))).multiplyScalar(0.5);
  }
  holdTo(name, target) { const c = this.ch[name]; c.root.position.add(target.clone().sub(this.holdPoint(name))); c.root.updateMatrixWorld(true); }
  cameoAnchors(cfg) {
    const E = cfg.R, N = E.P.length, D = (k) => E.NO[k].clone().multiplyScalar(cfg.dn).add(cfg.dOff);
    const m0 = E.P[0].clone().add(D(0)), m1 = E.P[N - 1].clone().add(D(N - 1));
    return { m0, m1, D, PP: m0.clone().add(cfg.pp), OUT: m1.clone().add(cfg.out) };
  }
  pose(name, ph, k, t, face) {   // per-character pose for the cameo phases (original rigs, original pose functions)
    const c = this.ch[name];
    if (name === 'fox') {
      const p = { x: 0, z: 0, ry: face, pitch: 0 };
      if (ph === 'in') { p.legTuck = 0.6; p.pitch = -0.3; } else if (ph === 'hop') { p.legTuck = Math.sin(Math.PI * k); p.pitch = lerp(-0.3, -0.45, k); }
      else if (ph === 'hook') { p.pitch = -0.45; p.hp = 0.2; } else if (ph === 'pull') { p.run = 0.8; p.phase = k * 3; p.pitch = lerp(-0.45, 0.05, k); }
      else if (ph === 'snap') { p.pitch = 0.05; p.hp = -0.2; } else { p.hp = 0.28 * Math.sin(Math.PI * 4 * Math.min(1, k * 1.6)) * (k < 0.62 ? 1 : 0); p.hy = -0.75 * Math.sin(Math.PI * Math.min(1, Math.max(0, (k - 0.55) / 0.45))); }
      poseFox(c, p, t);
    } else if (name === 'rabbit') {
      const p = { x: 0, z: 0, ry: face, armX: -1.25, armZ: 0.1 };
      if (ph === 'in') { p.sq = 0.85; p.earBack = 0.3; } else if (ph === 'hop') { p.sq = 1 + 0.22 * Math.sin(Math.PI * k); p.lean = -0.15; p.earBack = 0.5 * Math.sin(Math.PI * k); }
      else if (ph === 'hook') { p.hp = 0.25; p.armX = -1.45; } else if (ph === 'pull') { p.lean = 0.18; p.footL = 0.5 * Math.sin(k * 12); p.footR = -0.5 * Math.sin(k * 12); p.armX = -1.15; }
      else if (ph === 'snap') { p.armX = -0.5; p.earFlop = 0.4; } else { p.armX = -0.3; p.armWave = -0.9 * Math.sin(Math.PI * 3 * Math.min(1, k * 1.5)); p.hy = 0.5 * Math.sin(Math.PI * Math.min(1, k)); }
      poseRabbit(c, p, t);
    } else {
      const p = { x: 0, z: 0, ry: face, armX: -1.2, armZ: 0.1 };
      if (ph === 'in') { p.ext = -0.8; } else if (ph === 'hop') { p.ext = -0.6 + 1.4 * Math.sin(Math.PI * k); }
      else if (ph === 'hook') { p.ext = 0; p.armX = -1.4; p.hp = 0.25; } else if (ph === 'pull') { p.ext = 0.25 * Math.sin(Math.PI * k); p.lean = 0.2; p.armX = -1.25; }
      else if (ph === 'snap') { p.armX = -0.5; p.hp = -0.2; } else { p.armX = -0.6; p.hp = 0.3 * Math.sin(Math.PI * 4 * Math.min(1, k * 1.6)) * (k < 0.62 ? 1 : 0); }
      poseKangaroo(c, p, t);
    }
  }
  cameo(t, name, I) {
    const cfg = this.cameoCfg(name), T = this.sched(cfg.t0), E = cfg.R, N = E.P.length, c = this.ch[name];
    if (t < T.in) return false;
    if (t >= T.gone) { this.fadeRing(I, cfg.mesh, 1); return true; }
    const { m0, m1, D, PP } = this.cameoAnchors(cfg);
    const at = (s) => { const f = s * (N - 1), k = Math.min(N - 2, Math.floor(f)), u = f - k; return E.P[k].clone().lerp(E.P[k + 1], u); };
    let ph, k, hold, sc = 1;
    if (t < T.pop) { ph = 'in'; k = ramp(t, T.in, T.pop); sc = 0.35 + 0.65 * Math.min(1.12, easeOut(k) * 1.12); hold = PP; }
    else if (t < T.hop) { ph = 'hop'; k = ramp(t, T.pop, T.hop); hold = PP.clone().lerp(m0, easeInOut(k)).add(V3(0, 3.5 * Math.sin(Math.PI * k), 0)); }
    else if (t < T.hook) { ph = 'hook'; k = ramp(t, T.hop, T.hook); hold = m0.clone().add(V3(0, 0.4 * Math.sin(Math.PI * k), 0)); }
    else if (t < T.pull) { ph = 'pull'; k = easeInOut(ramp(t, T.hook, T.pull)); hold = at(k).add(D(Math.min(N - 1, Math.round(k * (N - 1))))); }
    else if (t < T.snap) { ph = 'snap'; k = ramp(t, T.pull, T.snap); hold = m1.clone().add(V3(0, -0.4, 0.4).multiplyScalar(Math.sin(Math.PI * k))); }
    else { ph = 'out'; k = ramp(t, T.snap, T.out); hold = m1.clone().lerp(this.cameoAnchors(cfg).OUT, 0.35 * easeOut(Math.min(1, k * 2.5))); if (t > T.out) sc = 1 - easeOut(ramp(t, T.out, T.gone - 0.02)); }
    c.root.visible = sc > 0.02; this.pose(name, ph, k, t, cfg.face);
    c.root.rotation.set(0, cfg.face, 0); c.root.scale.setScalar(CS * Math.max(0.02, sc)); c.root.position.set(0, 0, 0); this.holdTo(name, hold);
    if (t < T.hook - 0.04) {   // unstretched ring held (mouth / paws), facing the camera
      this.torus.visible = true; this.torus.position.copy(hold).add(V3(0, -E.R0 * (name === 'fox' ? 0.85 : 0.5), 0)); { const q = this.cam(t).p; this.torus.lookAt(q[0], q[1], q[2]); } this.torus.scale.setScalar(Math.max(0.02, sc));
    } else if (t < T.snap) { const s = t < T.hook ? 0 : easeInOut(ramp(t, T.hook, T.pull)); this.setBand(this.ringBand(E, s, hold, 0.7)); }
    else if (t < T.snap + 0.06) { const kk = ramp(t, T.snap, T.snap + 0.06); this.setBand(this.ringBand(E, 1, hold.clone().lerp(E.P[N - 1], kk), lerp(0.7, E.rwB, kk))); }
    else this.fadeRing(I, cfg.mesh, 1);
    return t >= T.snap + 0.06;
  }
  cameoFlash(t, name) { const cfg = this.cameoCfg(name), T = this.sched(cfg.t0), A_ = this.cameoAnchors(cfg); this.teleport(t, T.in, A_.PP); this.teleport(t, T.out, A_.OUT, 0.8); }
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
  teleport(t, t0, P, big = 1) {   // brand flash: short white-blue burst + compact particles + thin ring, local (~0.3 s)
    const k = (t - t0) / 0.3; if (k < 0 || k > 1) return; const x = this.ctx, q = this.wp(this.I[0], P), e = 1 - Math.pow(1 - k, 3);
    x.save(); x.globalCompositeOperation = 'lighter';
    const r = 95 * big * (0.35 + 0.65 * e), g = x.createRadialGradient(q.x, q.y, 0, q.x, q.y, r);
    g.addColorStop(0, `rgba(255,255,255,${0.9 * (1 - k)})`); g.addColorStop(0.35, `rgba(170,220,255,${0.55 * (1 - k)})`); g.addColorStop(1, 'rgba(111,208,255,0)');
    x.fillStyle = g; x.beginPath(); x.arc(q.x, q.y, r, 0, Math.PI * 2); x.fill();
    x.strokeStyle = `rgba(168,236,255,${0.85 * (1 - k)})`; x.lineWidth = 4 * (1 - k) + 1; x.beginPath(); x.ellipse(q.x, q.y, (30 + 90 * e) * big, (14 + 40 * e) * big, 0, 0, Math.PI * 2); x.stroke();
    for (let i = 0; i < 18; i++) { const h = (n) => { const v = Math.sin((i + 1) * n * 127.1 + t0 * 3.7) * 43758.5453; return v - Math.floor(v); };
      const a = h(1.7) * Math.PI * 2, d = (25 + 105 * h(2.3)) * e * big, rr = (3 + 5 * h(3.1)) * (1 - 0.6 * k);
      x.fillStyle = i % 3 ? `rgba(174,230,255,${1 - k})` : `rgba(255,255,255,${1 - k})`; x.beginPath(); x.arc(q.x + Math.cos(a) * d, q.y + Math.sin(a) * d * 0.7 - 20 * k * k, rr, 0, Math.PI * 2); x.fill(); }
    x.restore();
  }

  // ---------- update ---------------------------------------------------------------------------------------------
  update(t) {
    const [I, J] = this.I, B = '#3d8fe8', O = '#e08a2e', R = '#d9553e';
    this.resetInst(I); this.resetInst(J); J.group.visible = false;
    this.jaw(I, true, true); this.jaw(J, true, true);
    this.alOp(I, 1, 0); this.band.visible = false; this.torus.visible = false;
    for (const c of Object.values(this.ch)) c.root.visible = false;
    const ghost = (a, mm) => { for (const n of ANT) { const gm = I.ghost[n]; gm.visible = a > 0.01; gm.material.opacity = 0.42 * a; gm.position.set(0, 0, mm); } };
    if (t < SC.s2) {                                   // S01: upper arch + aligner; 17 activation; possible incisor position
      this.jaw(I, true, false); this.alOp(I, 1 - 0.5 * ramp(t, 1.6, 3.0), 0);
      const f = easeInOut(ramp(t, 0.5, 2.6)); this.setOff(I, 17, this.dist(17, 0.6 * f)); this.tint(I, 17, B, 0.55 * ramp(t, 0.3, 0.8));
      ghost(ramp(t, 2.4, 3.2), 1.3);
      for (const n of ANT) this.tint(I, n, R, 0.25 * ramp(t, 2.6, 3.4));
    } else if (t < SC.s2b) {                           // S02: one active tooth, reaction spread through the aligner
      this.jaw(I, true, false); this.alOp(I, 0.45, 0);
      this.setOff(I, 17, this.dist(17, 0.6)); this.tint(I, 17, B, 0.55);
      for (const n of [16, 15, 14, 13, 12, 11, 21, 22, 23, 24, 25, 26, 27]) this.tint(I, n, O, 0.32 * ramp(t, CUE.odin + 0.3, CUE.odin + 0.9));
    } else if (t < SC.s3) {                            // S02b: molar distalization (both sides) -> possible incisor protrusion
      this.jaw(I, true, false); this.alOp(I, 0.45, 0);
      const f = easeInOut(ramp(t, CUE.distal - 0.2, CUE.distal + 1.6));
      for (const n of [17, 27]) { this.setOff(I, n, this.dist(n, 0.6 + 0.4 * f)); this.tint(I, n, B, 0.55); }
      for (const n of [16, 26]) { this.setOff(I, n, this.dist(n, 0.8 * f)); this.tint(I, n, B, 0.55 * ramp(t, CUE.distal - 0.2, CUE.distal + 0.3)); }
      for (const n of [15, 14, 13, 23, 24, 25]) this.tint(I, n, O, 0.3);
      const ga = ramp(t, CUE.protr - 0.4, CUE.protr + 0.4); ghost(ga, 1.3);
      for (const n of ANT) this.tint(I, n, ga > 0.01 ? R : O, ga > 0.01 ? 0.35 * ga + 0.15 : 0.3);
    } else if (t < SC.s4) {                            // S03: Class II 13 (precision cut) -> 46 (button + cut-out); fox cameo
      this.alOp(I, 0.9, 0.9);
      this.show(I, 'pc_13', ramp(t, SC.s3 + 0.2, SC.s3 + 0.6)); this.show(I, 'button_46', ramp(t, SC.s3 + 0.3, SC.s3 + 0.6)); this.cut(I, 0, 'b46', ramp(t, SC.s3 + 0.3, SC.s3 + 0.6));
      this.cameo(t, 'fox', I);
      const se = ramp(t, CUE.no7, CUE.no7 + 0.5);
      for (const n of [46, 45, 44, 47]) this.tint(I, n, O, 0.35 * se);
      for (const n of [41, 42, 31]) this.tint(I, n, R, 0.3 * se);
    } else if (t < SC.s4b) {                           // S04: Class III 43 (precision cut) -> 16 (button + cut-out); rabbit cameo
      this.alOp(I, 0.9, 0.9);
      const k2 = 1 - ramp(t, SC.s4, SC.s4 + 0.45);
      this.show(I, 'pc_13', k2); this.show(I, 'button_46', k2); this.cut(I, 0, 'b46', k2); this.fadeRing(I, 'ring_c2', k2);
      this.show(I, 'pc_43', ramp(t, SC.s4 + 0.2, SC.s4 + 0.6)); this.show(I, 'button_16', ramp(t, SC.s4 + 0.3, SC.s4 + 0.6)); this.cut(I, 1, 'b16', ramp(t, SC.s4 + 0.3, SC.s4 + 0.6));
      this.cameo(t, 'rabbit', I);
      const se = ramp(t, CUE.napr + 0.6, CUE.napr + 1.1);
      for (const n of [16, 15, 14, 17]) this.tint(I, n, O, 0.35 * se);
      for (const n of [11, 12]) this.tint(I, n, R, 0.3 * se);
    } else if (t < SC.s5) {                            // S04b: split CLASS II (top) vs CLASS III (bottom), same angle + scale
      J.group.visible = true; this.alOp(I, 0.85, 0.85); this.alOp(J, 0.85, 0.85);
      const d = this.splitDY(); I.group.position.set(0, d, 0); J.group.position.set(0, -d, 0);
      this.show(I, 'pc_13'); this.show(I, 'button_46'); this.cut(I, 0, 'b46', 1); this.fadeRing(I, 'ring_c2', 1);
      this.show(J, 'pc_43'); this.show(J, 'button_16'); this.cut(J, 1, 'b16', 1); this.fadeRing(J, 'ring_c3', 1);
      const pu = 0.28 + 0.12 * Math.sin((t - SC.s4b) * 6) * ramp(t, CUE.nagruzh - 0.2, CUE.nagruzh + 0.3);
      for (const n of IDX) { if (n > 30) this.tint(I, n, O, pu * ramp(t, SC.s4b + 0.3, SC.s4b + 0.8)); else this.tint(J, n, O, pu * ramp(t, SC.s4b + 0.3, SC.s4b + 0.8)); }
    } else if (t < SC.s6) {                            // S05: rings off; already placed mini-screw comes into focus
      this.alOp(I, 0.9, 0.9);
      const k = 1 - ramp(t, SC.s5, SC.s5 + 0.5);
      this.show(I, 'pc_13', 1); this.show(I, 'button_46', k); this.cut(I, 0, 'b46', k); this.fadeRing(I, 'ring_c2', k);
      this.show(I, 'screw', ramp(t, SC.s5 + 0.3, SC.s5 + 0.7));
    } else if (t < SC.s7) {                            // S06: direct skeletal anchorage; kangaroo connects traction to the screw
      this.alOp(I, 0.9, 0.9); this.show(I, 'pc_13'); this.show(I, 'screw');
      this.cameo(t, 'kangaroo', I);
      const g = 1 - 0.82 * ramp(t, this.sched(CAMEO.kangaroo).gone + 0.1, this.sched(CAMEO.kangaroo).gone + 0.7);
      this.gum(I, g); this.alOp(I, 0.9 * (0.55 + 0.45 * g), 0.9 * (0.55 + 0.45 * g));
      this.tint(I, 13, B, 0.45 * ramp(t, CUE.zubu - 0.2, CUE.zubu + 0.3));
    } else if (t < SC.s8) {                            // S07: indirect: screw -> rigid connector -> 14 (stabilised); 17 active
      this.alOp(I, 0.6, 0.6); this.gum(I, 0.18); this.show(I, 'screw');
      const k = 1 - ramp(t, SC.s7, SC.s7 + 0.4); this.show(I, 'pc_13', k); this.fadeRing(I, 'ring_direct', k);
      const c = ramp(t, SC.s7 + 0.3, SC.s7 + 0.8);
      this.show(I, 'button_14', c); this.cut(I, 2, 'b14', c); this.show(I, 'connector', c); this.show(I, 'composite', c);
      const f = easeInOut(ramp(t, CUE.vint12, CUE.vint12 + 1.6)); this.setOff(I, 17, this.dist(17, 0.6 * f)); this.tint(I, 17, B, 0.55 * ramp(t, CUE.vint12 - 0.3, CUE.vint12));
      for (const n of [14, 13, 12, 11]) this.tint(I, n, O, (n === 14 ? 0.5 : 0.28) * ramp(t, CUE.stab - 0.2, CUE.stab + 0.3));
    } else if (t < SC.s9) {                            // S08: three questions; dental / intermaxillary / skeletal side by side
      this.alOp(I, 0.9, 0.9); this.show(I, 'pc_13'); this.show(I, 'button_46'); this.cut(I, 0, 'b46', 1); this.fadeRing(I, 'ring_c2', ramp(t, SC.s8, SC.s8 + 0.4));
      this.show(I, 'screw');
      const q = QUESTIONS.map((x) => ramp(t, x.at - 0.1, x.at + 0.3));
      this.setOff(I, 17, this.dist(17, 0.6 * easeInOut(ramp(t, CUE.q1, CUE.q1 + 1.0)))); this.tint(I, 17, B, 0.55 * q[0]);
      for (const n of [13, 12, 11]) this.tint(I, n, O, 0.45 * q[1]);
      const s3 = this.q3Step(t);
      if (s3 === 0) for (const n of [13, 12, 11, 14, 15]) this.tint(I, n, R, 0.4);
      if (s3 === 1) for (const n of [46, 45, 44, 43, 42, 41]) this.tint(I, n, O, 0.45);
    } else {                                           // S09: rotated canine macro, attachment + crown shell; open loop
      this.alOp(I, 0, 0); this.jaw(I, true, false);
      for (const n of IDX) if (![12, 13, 14].includes(n)) I.teeth[n].visible = false;
      const ax = this.P[13].apical.clone().normalize(), c = this.P[13].crown_c, q = new THREE.Quaternion().setFromAxisAngle(ax, this.geo.rot13.deg * D2R);
      const place = (m) => { m.quaternion.copy(q); m.position.copy(c.clone().sub(c.clone().applyQuaternion(q))); };
      place(I.teeth[13]);
      for (const k of ['attachment_13', 'shell_13', 'shell_att_13']) { this.show(I, k, ramp(t, SC.s9 + 0.2, SC.s9 + 0.7)); place(I.parts[k]); }
      this.gum(I, 0.85);
    }
  }
  q3Step(t) { if (t < CUE.q3 - 0.1) return -1; const d = (CUE.l14 - 0.15 - CUE.q3) / 3; return Math.min(2, Math.floor((t - CUE.q3 + 0.1) / d)); }
  splitDY() { return 21; }

  // ---------- cameras -------------------------------------------------------------------------------------------
  cam(t) {
    const P = this.P, c = (ns) => ns.reduce((s, n) => s.add(P[n].crown_c), V3(0, 0, 0)).multiplyScalar(1 / ns.length).toArray();
    const U = c([11, 21, 16, 26]), up = [0, 0, 1], an = this.geo.anchors, sc = this.geo.screw;
    const mid = (a, b, dx = 4) => [0, 1, 2].map((i) => 0.5 * (a[i] + b[i]) + (i === 0 ? dx : 0));
    const LAT2 = mid(an.pc13.surface, an.b46.surface), LAT3 = mid(an.pc43.surface, an.b16.surface), LATS = mid(LAT2, LAT3, 0);
    const SCRV = mid(an.pc13.surface, sc.head, 3), IND = mid(mid(sc.head, an.b14.surface, 0), P[17].crown_c.toArray(), 3);
    const C13 = P[13].crown_c.toArray();
    let k;
    if (t < SC.s2) k = [orbit(0, U, 0, -62, 300, 30, up), orbit(3.0, U, 0, -89.5, 290, 30, up), orbit(SC.s2, U, 0, -89.5, 282, 30, up)];
    else if (t < SC.s3) k = [orbit(SC.s2, U, 0, -89.5, 282, 30, up), orbit(SC.s2b, U, 0, -89.5, 262, 30, up), orbit(SC.s3, U, 0, -89.5, 255, 30, up)];
    else if (t < SC.s4) { const LF = [LAT2[0], LAT2[1], LAT2[2] + 5]; k = [orbit(SC.s3, U, 0, -89.5, 255, 30, up), orbit(SC.s3 + 0.8, LF, 84, -2, 175), orbit(CAMEO.fox + 1.6, LF, 85, -2, 172), orbit(CAMEO.fox + 2.6, LAT2, 87, -2, 156), orbit(SC.s4, LAT2, 87, -2, 152)]; }
    else if (t < SC.s4b) k = [orbit(SC.s4, LAT2, 87, -2, 152), orbit(SC.s4 + 0.6, LATS, 86, -2, 158), orbit(SC.s4b, LATS, 86, -2, 154)];
    else if (t < SC.s5) k = [orbit(SC.s4b, [LATS[0], LATS[1], LATS[2]], 88, 0, 335), orbit(SC.s5, [LATS[0], LATS[1], LATS[2]], 88, 0, 326)];
    else if (t < SC.s6) k = [orbit(SC.s5, LAT2, 86, -2, 175), orbit(SC.s6, SCRV, 84, -8, 132)];
    else if (t < SC.s7) k = [orbit(SC.s6, SCRV, 84, -8, 132), orbit(SC.s7, SCRV, 80, -6, 126)];
    else if (t < SC.s8) k = [orbit(SC.s7, SCRV, 80, -6, 126), orbit(SC.s7 + 0.8, IND, 82, -6, 138), orbit(SC.s8, IND, 78, -5, 142)];
    else if (t < SC.s9) k = [orbit(SC.s8, IND, 78, -5, 142), orbit(SC.s8 + 1.0, mid(LAT2, sc.head, 0), 84, -3, 205), orbit(SC.s9, mid(LAT2, sc.head, 0), 80, -3, 198)];
    else k = [orbit(SC.s9, C13, 72, -10, 96), orbit(SC.end, C13, 62, -14, 86)];
    return camAt(k, t);
  }
  setCam(k) {
    this.camera.setViewOffset(W, H, 0, this.viewDY || 0, W, H);
    this.camera.position.set(...k.p); this.camera.up.set(...(k.u || [0, 1, 0])).normalize();
    this.camera.lookAt(...k.q); this.camera.fov = k.f; this.camera.updateProjectionMatrix();
  }
  proj(v) { const p = v.clone().project(this.camera); return { x: (p.x * 0.5 + 0.5) * W, y: (-p.y * 0.5 + 0.5) * H, z: p.z }; }
  wp(I, v) { return this.proj(v.clone().add(I.group.position)); }        // world point of instance I
  tp(I, n, key = 'cusp') { return this.wp(I, this.P[n][key].clone().add(I.teeth[n].position)); }

  // ---------- render --------------------------------------------------------------------------------------------
  renderFrame(i) { this.renderTime(i / FPS); }
  renderTime(t) {
    t = Math.min(Math.max(t, 0), DURATION - 1e-6);
    this.pearl = false; this.ink = INK.g;
    this.viewDY = t < SC.s2 ? -10 : t < SC.s3 ? 130 : t < SC.s4b ? 90 : t < SC.s5 ? 30 : t < SC.s8 ? 70 : t < SC.s9 ? 250 : -150;
    this.update(t); this.screwClip(this.I[0]); this.setCam(this.cam(t)); this.scene.background = this.bg.g; this.renderer.render(this.scene, this.camera);
    const x = this.ctx; x.clearRect(0, 0, W, H); x.drawImage(this.renderer.domElement, 0, 0, W, H);
    const fade = 1 - smooth((t - OUTRO_T0) / 0.6);
    x.save(); x.globalAlpha = fade;
    this.bands(t); this.overlay(t); this.overlaySeries(t); this.drawKeywords(t);
    x.restore();
    this.drawTop(win(t, -1, OUTRO_T0 + 0.9, 0.01, 0.9));
    if (t >= OUTRO_T0 - 0.6) { x.save(); x.globalAlpha = smooth((t - OUTRO_T0 + 0.6) / 0.6); x.drawImage(backgroundCanvas(), 0, 0); x.restore(); drawOutro(x, t - OUTRO_T0); }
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
  bands(t) {   // graphite bands behind the top type block and the keyword row (type never sits on bright enamel)
    const x = this.ctx;
    const topA = Math.max(t < SC.s2 ? win(t, 0, SC.s2 + 0.3, 0.3, 0.5) : 0, t >= SC.s6 && t < SC.s8 ? win(t, SC.s6, SC.s8, 0.4, 0.4) : 0,
      t >= SC.s9 ? win(t, SC.s9, OUTRO_T0 + 0.2, 0.5, 0.5) : 0, t >= SC.s4b && t < SC.s6 ? 0.75 * win(t, CUE.nagruzh + 0.4, SC.s6, 0.4, 0.4) : 0);
    let g = x.createLinearGradient(0, 0, 0, 720); g.addColorStop(0, `rgba(2,6,13,${0.92 * topA})`); g.addColorStop(0.6, `rgba(2,6,13,${0.55 * topA})`); g.addColorStop(1, 'rgba(2,6,13,0)');
    x.fillStyle = g; x.fillRect(0, 0, W, 720);
    let kw = 0; for (const k of KEYWORDS) { const s = keywordState(k, t); if (s) kw = Math.max(kw, s.alpha); }
    if (kw > 0) { x.save(); x.translate(495, 1450); x.scale(1, 0.42); g = x.createRadialGradient(0, 0, 0, 0, 0, 640);
      g.addColorStop(0, `rgba(2,6,13,${0.8 * kw})`); g.addColorStop(0.55, `rgba(2,6,13,${0.5 * kw})`); g.addColorStop(1, 'rgba(2,6,13,0)');
      x.fillStyle = g; x.fillRect(-640, -640, 1280, 1280); x.restore(); }
  }
  title2(a, big, small, colBig, y = 300) {
    if (a <= 0.01) return;
    this.label(big, 495, y, fitFontPx(this.ctx, big, 76, (q) => `800 ${q}px ${F}`, 4, 900), colBig, a, 800, 4);
    this.label(small, 495, y + 64, 44, this.ink.text, a, 800, 3);
  }
  overlaySeries(t) {
    const ink = this.ink;
    if (t < SC.s2 + 0.4) {   // S01 title from the first frame + series identity on "четвёртая"
      const a = win(t, 0.1, SC.s2 + 0.3, 0.3, 0.45), e = easeOut((t - 0.1) / 0.8);
      this.label('КАК СОХРАНИТЬ', 495, 330 - 16 * (1 - e), 78, ink.text, a, 800, 3);
      this.label('ОПОРУ?', 495, 418 - 16 * (1 - e), 96, ink.blue, a, 800, 5);
      const b = a * ramp(t, CUE.chetv - 0.2, CUE.chetv + 0.4);
      this.label('ALIGNER SCIENCE · 04/10', 495, 500, 34, ink.sub, b, 700, 6);
      this.bar(526, 4, b);
    }
    if (t >= SC.s6 && t < SC.s7) this.title2(win(t, SC.s6 + 0.1, SC.s7, 0.35, 0.3), 'DIRECT ANCHORAGE', 'ПРЯМАЯ ОПОРА', ink.blue);
    if (t >= SC.s7 && t < SC.s8) this.title2(win(t, SC.s7 + 0.1, SC.s8, 0.35, 0.3), 'INDIRECT ANCHORAGE', 'НЕПРЯМАЯ ОПОРА', ink.blue);
    const a9 = t >= SC.s9 ? win(t, SC.s9 + 0.1, OUTRO_T0 + 0.2, 0.45, 0.5) : 0;
    if (a9 > 0) {
      this.label('КАК КОНТРОЛИРОВАТЬ', 495, 320, fitFontPx(this.ctx, 'КАК КОНТРОЛИРОВАТЬ', 70, (q) => `800 ${q}px ${F}`, 3, 900), ink.text, a9, 800, 3);
      this.label('РОТАЦИЮ?', 495, 402, 76, ink.text, a9, 800, 3);
      const b = a9 * ramp(t, CUE.rot - 0.2, CUE.rot + 0.4);
      this.label('ROTATION — 05/10', 495, 480, 36, ink.blue, b, 800, 5);
      this.bar(506, 5, b, t);
    }
  }

  // ---------- 3D-anchored overlay elements -----------------------------------------------------------------------
  act(I, n, a, scale = 1, w = 9) {   // activation vector: distal, from the occlusal centre of the crown
    if (a <= 0.01) return; const p = this.P[n].cusp.clone().add(I.teeth[n].position), d = this.DIST[n];
    this.arrow(this.wp(I, p.clone().addScaledVector(d, 0.6)), this.wp(I, p.clone().addScaledVector(d, 0.6 + ARROW_MM * scale)), this.ink.blue, w, a, 22);
  }
  react(I, from, dir, a, scale = 1, w = 9, col) {   // reaction / risk vector, tail at `from`
    if (a <= 0.01) return;
    this.arrow(this.wp(I, from.clone().addScaledVector(dir, 0.5)), this.wp(I, from.clone().addScaledVector(dir, 0.5 + ARROW_MM * scale)), col || this.ink.red, w, a, 22);
  }
  vec(I, P0, U, col, a, comps = 0, scale = 1.15) {   // force at a fixation point: glow + arrow (+ dashed components)
    if (a <= 0.01) return null; const s = ARROW_MM * scale, tip = P0.clone().addScaledVector(U, s);
    const q0 = this.wp(I, P0), qt = this.wp(I, tip);
    this.glow(q0, col, 24, a * 0.8); this.arrow(q0, qt, col, 10, a, 24);
    if (comps > 0.01) { const h = P0.clone().addScaledVector(V3(U.x, 0, U.z), s), v = P0.clone().addScaledVector(V3(0, U.y, 0), s);
      this.dashed(q0, this.wp(I, h), col, 4, a * comps, [10, 8]); this.dashed(q0, this.wp(I, v), col, 4, a * comps, [10, 8]); }
    return { q0, qt };
  }
  incMid(I) { return this.P[11].cusp.clone().add(this.P[21].cusp).multiplyScalar(0.5).add(I.teeth[11].position); }
  occl(I, a, ang, col) {   // occlusal plane line (upper cusps 16 -> 13) and its possible tilt (screen rotation, schematic)
    if (a <= 0.01) return; const p = this.wp(I, this.P[16].cusp), q = this.wp(I, this.P[13].cusp), m = { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 };
    const ext = (u, v, k) => ({ x: u.x + (v.x - u.x) * k, y: u.y + (v.y - u.y) * k }), A0 = ext(m, p, 1.5), B0 = ext(m, q, 1.5);
    this.dashed(A0, B0, 'rgba(255,255,255,0.8)', 3, a * 0.8, [12, 10]);
    const r = (P) => ({ x: m.x + (P.x - m.x) * Math.cos(ang) - (P.y - m.y) * Math.sin(ang), y: m.y + (P.x - m.x) * Math.sin(ang) + (P.y - m.y) * Math.cos(ang) });
    this.dashed(r(A0), r(B0), col, 4, a, [14, 10]);
  }
  hook(I, key) { const g = this.geo.anchors[key]; return V3(...g.surface).addScaledVector(V3(...g.n), g.hook_h); }

  overlay(t) {
    const ink = this.ink, [I, J] = this.I, up = V3(0, 1, 0), ant = V3(0, 0, 1);
    if (t < SC.s2) {                                   // S01
      this.act(I, 17, win(t, 0.4, SC.s2, 0.3, 0.4), 0.9, 10);
      const ra = win(t, 2.6, SC.s2, 0.35, 0.4); this.react(I, this.incMid(I).add(V3(0, 0, 1.3)), ant, ra, 0.9, 10);
      const m = this.wp(I, this.incMid(I).add(V3(0, 0, 7)));
      this.chip('возможная протрузия резцов', { x: m.x, y: m.y - 70 }, null, ra * ramp(t, 3.1, 3.5), { size: 26, color: ink.red });
      const p17 = this.wp(I, this.P[17].cusp); this.chip('дистализация 17', { x: p17.x + 30, y: p17.y + 120 }, p17, win(t, 0.8, SC.s2, 0.3, 0.4), { size: 26, color: ink.blue });
      this.caption('схема · возможный, не обязательный эффект · направления, не величины', win(t, 4.2, SC.s2, 0.4, 0.3));
    } else if (t < SC.s2b) {                           // S02
      const a = win(t, SC.s2 + 0.1, SC.s2b, 0.3, 0.3);
      this.act(I, 17, a, 0.9, 10);
      const ra = a * ramp(t, CUE.odin + 0.3, CUE.odin + 0.8);
      for (const n of [16, 15, 14, 13, 24, 25, 26, 27]) this.react(I, this.P[n].cusp.clone().add(I.teeth[n].position), this.DIST[n].clone().negate(), ra, n === 27 || n > 23 ? 0.22 : 0.32, 5, ink.orange);
      this.react(I, this.incMid(I), ant, ra, 0.5, 7, ink.orange);
      const p17 = this.wp(I, this.P[17].cusp.clone().add(I.teeth[17].position)); this.chip('АКТИВНЫЙ ЗУБ', { x: p17.x + 40, y: p17.y + 130 }, p17, a, { size: 28, weight: 800, color: ink.blue });
      const p13 = this.wp(I, this.P[14].cusp); this.chip('ОПОРА', { x: p13.x - 40, y: p13.y - 120 }, p13, ra, { size: 28, weight: 800, color: ink.orange });
      this.caption('схема · реакция передаётся через капу на остальные зубы\nнаправления, не величины', a);
    } else if (t < SC.s3) {                            // S02b
      const a = win(t, SC.s2b + 0.1, SC.s3, 0.3, 0.3), da = a * ramp(t, CUE.distal - 0.2, CUE.distal + 0.3);
      for (const n of [17, 27]) this.act(I, n, a, 0.8, 9);
      for (const n of [16, 26]) this.act(I, n, da, 0.8, 9);
      for (const n of [15, 14, 13, 23, 24, 25]) this.react(I, this.P[n].cusp.clone(), this.DIST[n].clone().negate(), da, 0.3, 5, ink.orange);
      const ga = a * ramp(t, CUE.protr - 0.3, CUE.protr + 0.3);
      this.react(I, this.incMid(I).add(V3(0, 0, 1.3 * ga)), ant, Math.max(da * 0.6, ga), 0.6 + 0.5 * ga, 10, ga > 0.05 ? ink.red : ink.orange);
      const m = this.wp(I, this.incMid(I).add(V3(0, 0, 7)));
      this.chip('возможна протрузия резцов', { x: m.x, y: m.y - 70 }, null, ga, { size: 26, color: ink.red });
      this.caption('схема · дистализация верхних моляров · реакция — на передний сегмент\nвозможный, не обязательный эффект', a);
    } else if (t < SC.s4) {                            // S03 Class II
      this.cameoFlash(t, 'fox');
      const done = this.cameoDone(t, 'fox'), fa = done ? win(t, CUE.el2 - 0.05, SC.s4, 0.3, 0.3) : 0, G = this.geo.ring_c2;
      const cp = ramp(t, CUE.el2 + 0.5, CUE.el2 + 0.9);
      const u = this.vec(I, this.hook(I, 'pc13'), V3(...G.dirA), ink.blue, fa, cp), l = this.vec(I, this.hook(I, 'b46'), V3(...G.dirB), ink.orange, fa, cp);
      if (u) this.chip('13: дистально + экструзия', { x: u.qt.x + 40, y: 470 }, u.qt, fa * cp, { size: 23, color: ink.blue });
      if (l) this.chip('46: мезиально + экструзия', { x: l.qt.x, y: 1110 }, l.qt, fa * cp, { size: 23, color: ink.orange });
      const da = win(t, CUE.distf - 0.1, SC.s4, 0.3, 0.3);
      this.react(I, this.incMid(I), ant, da * 0.8, 0.55, 8, ink.orange);
      this.chip('передняя опора: потеря возможно меньше', { x: 495, y: 390 }, null, da * (1 - ramp(t, CUE.no7 - 0.2, CUE.no7 + 0.1)), { size: 23 });
      const se = win(t, CUE.no7, SC.s4, 0.3, 0.3);
      this.react(I, this.P[41].cusp.clone().addScaledVector(this.P[41].apical, 3), ant, se, 0.6, 8);
      for (const n of [44, 46]) this.react(I, this.P[n].crown_c.clone().addScaledVector(this.P[n].buccal, 2), ant, se, 0.55, 7, ink.orange);
      this.react(I, this.P[46].crown_c.clone().addScaledVector(this.P[46].buccal, 2.5), up, se, 0.45, 7);
      this.occl(I, se * ramp(t, CUE.no7 + 0.4, CUE.no7 + 0.8), 0.07, ink.red);
      this.chip('возможные побочные эффекты:\nпротрузия нижних резцов · нижний сегмент мезиально\nэкструзия · наклон окклюзионной плоскости', { x: 495, y: 1215 }, null, se * ramp(t, CUE.nizh - 0.2, CUE.nizh + 0.2), { size: 21, color: ink.red });
      this.caption(t < CUE.no7 ? 'схема · precision cut на 13 + кнопка на 46 через вырез капы (Wang 2025)\nнаправления, не величины' : 'не обязательны · зависят от силы, режима ношения и опоры', win(t, SC.s3 + 0.9, SC.s4, 0.3, 0.3));
    } else if (t < SC.s4b) {                           // S04 Class III
      this.cameoFlash(t, 'rabbit');
      this.chip('ДРУГАЯ КЛИНИЧЕСКАЯ ЗАДАЧА', { x: 495, y: 390 }, null, win(t, SC.s4 + 0.15, CUE.napr, 0.3, 0.3), { size: 26, weight: 800 });
      const done = this.cameoDone(t, 'rabbit'), fa = done ? win(t, this.sched(CAMEO.rabbit).gone, SC.s4b, 0.25, 0.3) : 0, G = this.geo.ring_c3;
      const cp = ramp(t, this.sched(CAMEO.rabbit).gone + 0.3, this.sched(CAMEO.rabbit).gone + 0.7);
      const l = this.vec(I, this.hook(I, 'pc43'), V3(...G.dirA), ink.blue, fa, cp), u = this.vec(I, this.hook(I, 'b16'), V3(...G.dirB), ink.orange, fa, cp);
      if (l) this.chip('43: дистально + экструзия', { x: l.qt.x + 30, y: 1110 }, l.qt, fa * cp, { size: 23, color: ink.blue });
      if (u) this.chip('16: мезиально + экструзия', { x: u.qt.x, y: 470 }, u.qt, fa * cp, { size: 23, color: ink.orange });
      this.chip('сагиттальные силы — в обратную сторону', { x: 495, y: 390 }, null, win(t, CUE.napr, SC.s4b, 0.3, 0.3), { size: 23 });
      const se = win(t, CUE.napr + 0.6, SC.s4b, 0.3, 0.3);
      this.react(I, this.P[11].cusp.clone().addScaledVector(this.P[11].apical, 3), ant, se, 0.6, 8);
      for (const n of [14, 16]) this.react(I, this.P[n].crown_c.clone().addScaledVector(this.P[n].buccal, 2), ant, se, 0.55, 7, ink.orange);
      this.react(I, this.P[16].crown_c.clone().addScaledVector(this.P[16].buccal, 2.5), up.clone().negate(), se, 0.45, 7);
      this.occl(I, se * ramp(t, CUE.napr + 1.0, CUE.napr + 1.4), -0.07, ink.red);
      this.chip('возможные побочные эффекты:\nпротрузия верхних резцов · верхний сегмент мезиально\nвертикальные изменения · окклюзионная плоскость', { x: 495, y: 1215 }, null, se, { size: 21, color: ink.red });
      this.caption('схема · precision cut на 43 + кнопка на 16 · направления, не величины', win(t, SC.s4 + 0.9, SC.s4b, 0.3, 0.3));
    } else if (t < SC.s5) {                            // S04b split
      const a = win(t, SC.s4b + 0.1, SC.s5, 0.3, 0.3), G2 = this.geo.ring_c2, G3 = this.geo.ring_c3;
      this.vec(I, this.hook(I, 'pc13'), V3(...G2.dirA), ink.blue, a, 0, 0.9); this.vec(I, this.hook(I, 'b46'), V3(...G2.dirB), ink.orange, a, 0, 0.9);
      this.vec(J, this.hook(J, 'pc43'), V3(...G3.dirA), ink.blue, a, 0, 0.9); this.vec(J, this.hook(J, 'b16'), V3(...G3.dirB), ink.orange, a, 0, 0.9);
      const pi = this.wp(I, this.P[16].cej.clone().add(V3(0, 13, 0))), pj = this.wp(J, this.P[46].cej.clone().add(V3(0, -13, 0)));
      this.label('CLASS II', 495, pi.y, 48, ink.blue, a, 800, 4); this.label('CLASS III', 495, pj.y + 40, 48, ink.blue, a, 800, 4);
      const qa = a * ramp(t, CUE.nagruzh - 0.2, CUE.nagruzh + 0.3);
      this.chip('нагружен нижний ряд', { x: 700, y: this.wp(I, this.P[46].crown_c).y + 40 }, null, qa, { size: 23, color: ink.orange });
      this.chip('нагружен верхний ряд', { x: 700, y: this.wp(J, this.P[16].crown_c).y - 40 }, null, qa, { size: 23, color: ink.orange });
      this.label('КУДА ПЕРЕДАЁТСЯ', 495, 300, 64, ink.text, win(t, CUE.nagruzh + 0.5, SC.s6, 0.35, 0.3), 800, 3);
      this.label('РЕАКЦИЯ?', 495, 372, 64, ink.text, win(t, CUE.nagruzh + 0.5, SC.s6, 0.35, 0.3), 800, 3);
      this.caption('один угол и масштаб · схема · направления, не величины', a, 1470);
    } else if (t < SC.s6) {                            // S05 transition to the mini-screw
      const qa = win(t, SC.s5 - 1, SC.s6, 0.3, 0.3);
      this.label('КУДА ПЕРЕДАЁТСЯ', 495, 300, 64, ink.text, qa, 800, 3); this.label('РЕАКЦИЯ?', 495, 372, 64, ink.text, qa, 800, 3);
      const s = this.wp(I, V3(...this.geo.screw.head)), sa = win(t, SC.s5 + 0.6, SC.s6 + 0.2, 0.3, 0.2);
      this.glow(s, ink.orange, 46, sa * 0.7);
      this.chip('мини-винт · уже установлен', { x: s.x + 60, y: s.y - 150 }, s, sa, { size: 24, color: ink.orange });
      this.caption('схема · винт 1.4 × 8 мм между корнями 15 и 16 (дизайн FEM, Guo 2024)', sa, 1395);
    } else if (t < SC.s7) {                            // S06 direct
      this.cameoFlash(t, 'kangaroo');
      const g0 = this.sched(CAMEO.kangaroo).gone, a = win(t, g0 + 0.25, SC.s7, 0.3, 0.3), G = this.geo.ring_direct;
      const sN = this.hook(I, 'screw'), h13 = this.hook(I, 'pc13'), dS = V3(...G.dirA), d13 = V3(...G.dirB);
      this.dashed(this.wp(I, sN.clone().addScaledVector(dS, -3)), this.wp(I, h13.clone().addScaledVector(dS, 4)), 'rgba(255,255,255,0.85)', 3, a, [12, 10]);
      const f = this.vec(I, h13, d13, ink.blue, a, 0, 1.1), rx = this.vec(I, sN, dS, ink.orange, a * ramp(t, g0 + 0.6, g0 + 1.0), 0, 0.9);
      if (f) this.chip('линия действия силы', { x: 495, y: 1110 }, this.wp(I, h13.clone().lerp(sN, 0.5)), a, { size: 23 });
      if (rx) this.chip('реакция → мини-винт', { x: rx.qt.x + 60, y: rx.qt.y - 200 }, rx.qt, a * ramp(t, g0 + 0.6, g0 + 1.0), { size: 23, color: ink.orange });
      const ma = win(t, CUE.segm - 0.3, SC.s7, 0.3, 0.3), c = this.wp(I, this.P[13].crown_c);
      this.arc(c, 92, -0.4 * Math.PI, 0.35 * Math.PI, ink.blue, 7, ma * 0.9);
      this.chip('возможен момент (наклон)', { x: c.x + 40, y: c.y + 125 }, null, ma, { size: 23, color: ink.blue });
      this.caption('схема · дизайн FEM-исследования (Guo 2024) · не клинический результат\nнаправления, без граммов · корпусное перемещение не гарантировано', win(t, g0 + 0.3, SC.s7, 0.3, 0.3), 1395);
    } else if (t < SC.s8) {                            // S07 indirect
      const a = win(t, SC.s7 + 0.4, SC.s8, 0.3, 0.3), aa = win(t, CUE.vint12 - 0.2, SC.s8, 0.3, 0.3);
      this.act(I, 17, aa, 0.9, 10);
      const p17 = this.wp(I, this.P[17].cusp.clone().add(I.teeth[17].position));
      this.chip('активный 17', { x: p17.x - 30, y: p17.y + 150 }, p17, aa, { size: 23, color: ink.blue });
      const fa = win(t, CUE.stab - 0.1, SC.s8, 0.3, 0.3), k = clamp01((t - CUE.stab) / 1.1);
      const path = [16, 15, 14].map((n) => this.wp(I, this.P[n].crown_c.clone().addScaledVector(this.P[n].buccal, 3)));
      const cn = this.geo.connector.path.map((v) => this.wp(I, V3(...v))).reverse();
      const flow = [...path, ...cn];
      const upto = Math.max(2, Math.round(flow.length * k));
      for (let i = 0; i < upto - 1; i++) this.dashed(flow[i], flow[i + 1], ink.orange, 5, fa, [10, 8]);
      if (upto >= flow.length) this.arrow(flow[flow.length - 2], flow[flow.length - 1], ink.orange, 6, fa, 20);
      const b14 = this.wp(I, V3(...this.geo.anchors.b14.surface));
      this.chip('14 стабилизирован винтом', { x: b14.x + 40, y: b14.y + 200 }, b14, fa, { size: 23, color: ink.orange });
      const s = this.wp(I, V3(...this.geo.screw.head));
      this.chip('реакция → мини-винт', { x: s.x + 40, y: s.y - 140 }, s, fa * ramp(t, CUE.stab + 0.9, CUE.stab + 1.2), { size: 23, color: ink.orange });
      this.caption('схема · винт 15/16 → жёсткая связь → кнопка 14 (дизайн FEM, Guo 2024)\nсоединение — по клиническому обоснованию', a, 1395);
    } else if (t < SC.s9) {                            // S08 three questions
      const s = QUESTIONS.map((q) => win(t, q.at - 0.1, SC.s9, 0.3, 0.3)), cur = QUESTIONS.findLastIndex((q) => t >= q.at - 0.1);
      this.act(I, 17, s[0], 0.9, 10);
      const m = this.wp(I, this.P[12].crown_c); this.glow(m, ink.orange, 70, s[1] * 0.45);
      QUESTIONS.forEach((q, i) => this.chip(`${q.n}  ${q.text}`, { x: 400, y: 1005 + i * 78 }, null, s[i], { size: 28, weight: 800, color: i === cur ? ink.blue : undefined }));
      const st = this.q3Step(t), lab = ['ЗУБНАЯ', 'МЕЖЧЕЛЮСТНАЯ', 'СКЕЛЕТНАЯ'];
      lab.forEach((l, i) => this.chip(l, { x: [230, 520, 800][i], y: 1272 }, null, s[2] * (st >= i ? 1 : 0.35), { size: 23, weight: 800, color: st === i ? (i ? ink.orange : ink.red) : undefined }));
      if (st === 0) this.react(I, this.incMid(I), ant, s[2], 0.8, 9);
      if (st === 1) this.react(I, this.P[46].crown_c.clone().addScaledVector(this.P[46].buccal, 2.5), ant, s[2], 0.8, 9, ink.orange);
      if (st === 2) { const sh = V3(...this.geo.screw.neck), d = V3(...this.geo.ring_direct.dirA); this.react(I, sh.clone().addScaledVector(d, 5.5), d.clone().negate(), s[2], 0.9, 9, ink.orange); this.glow(this.wp(I, sh), ink.orange, 40, s[2] * 0.6); }
      this.caption('опора — зубная · межчелюстная · скелетная · выбор по клинической задаче', win(t, SC.s8 + 0.4, CUE.q3 - 0.2, 0.3, 0.3), 1395);
    } else {                                           // S09 open loop: rotated canine
      const a = win(t, SC.s9 + 0.4, OUTRO_T0, 0.4, 0.3), c = this.wp(I, this.P[13].crown_c);
      this.arc(c, 150, 0.8 * Math.PI, 0.15 * Math.PI, ink.blue, 8, a * ramp(t, CUE.rot - 0.2, CUE.rot + 0.3));
      const at = this.wp(I, V3(...this.geo.rot13.attachment).sub(this.P[13].crown_c).applyAxisAngle(this.P[13].apical.clone().normalize(), this.geo.rot13.deg * D2R).add(this.P[13].crown_c));
      this.chip('аттачмент', { x: at.x + 230, y: at.y - 150 }, at, a, { size: 24 });
      this.chip('условный момент', { x: 495, y: 1290 }, null, a * ramp(t, CUE.rot, CUE.rot + 0.4), { size: 24, color: ink.blue });
      this.caption('схема · ротированный клык · капа условно показана только на 13', a, 1395);
    }
  }

  // ---------- cover (1080×1920) -------------------------------------------------------------------------------------
  renderCover() {
    const x = this.ctx, [I, J] = this.I; this.pearl = false; this.ink = INK.g; this.viewDY = -60;
    this.resetInst(I); this.resetInst(J); J.group.visible = false; this.jaw(I, true, true); this.alOp(I, 0.9, 0.9);
    this.show(I, 'pc_13'); this.show(I, 'button_46'); this.cut(I, 0, 'b46', 1); this.fadeRing(I, 'ring_c2', 1); this.show(I, 'screw'); this.screwClip(I);
    for (const c of Object.values(this.ch)) c.root.visible = false; this.band.visible = false; this.torus.visible = false;
    const an = this.geo.anchors, sc = this.geo.screw, L = [0, 1, 2].map((i) => (an.pc13.surface[i] + an.b46.surface[i] + sc.head[i]) / 3 + (i === 0 ? 4 : 0));
    this.setCam(orbit(0, L, 84, -3, 175)); this.scene.background = this.bg.g; this.renderer.render(this.scene, this.camera);
    x.clearRect(0, 0, W, H); x.drawImage(this.renderer.domElement, 0, 0, W, H);
    const g = x.createLinearGradient(0, 0, 0, 760); g.addColorStop(0, 'rgba(2,6,13,0.94)'); g.addColorStop(0.7, 'rgba(2,6,13,0.6)'); g.addColorStop(1, 'rgba(2,6,13,0)');
    x.fillStyle = g; x.fillRect(0, 0, W, 760);
    this.drawTop(1);
    this.label('КАК СОХРАНИТЬ', 540, 360, 88, INK.g.text, 1, 800, 3);
    this.label('ОПОРУ?', 540, 460, 104, INK.g.text, 1, 800, 4);
    this.label('ANCHORAGE', 540, 590, 116, INK.g.blue, 1, 800, 8);
    const G = this.geo.ring_c2; this.vec(I, this.hook(I, 'pc13'), V3(...G.dirA), INK.g.blue, 1); this.vec(I, this.hook(I, 'b46'), V3(...G.dirB), INK.g.orange, 1);
    this.label('схема', 540, 1625, 22, INK.g.sub, 1, 600, 2);
    this.label('ALIGNER SCIENCE · 04/10', 540, 1690, 40, INK.g.text, 1, 700, 6);
    { const sx = this.ctx; sx.save(); sx.translate(45, 0); this.bar(1722, 4, 1); sx.restore(); }
    return this.grab('image/jpeg', 0.95);
  }

  grab(mime = 'image/jpeg', q = 0.92) { return this.out.toDataURL(mime, q); }
}
