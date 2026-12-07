// ALIGNER SCIENCE · 03/10 — STAGING · ALTERNATIVE EDIT (same scenes, VO, mechanics; new cameras, macros, type,
// light accents, transitions, sound). Deterministic Three.js film (window.CK).
// One 3D stage: Dental Scope upper + lower dentition in native occlusion (scripts/ep03_geometry.py -> /outputs/ep03/assets).
// Teeth move rigidly (mesh.position = digital-plan offset); gingiva and both whole-arch aligners follow through a per-vertex
// skin (COLOR_0 -> attribute "skin"). Two instances of the dentition for the A/B split screen. 2D overlay = activation and
// reaction vectors, staging timelines, chips and kinetic type, all projected from 3D. ILLUSTRATIVE geometry; the staging
// model on screen is 12 uniform stages per tooth (not a number of aligners); directions only, no magnitudes, no FEM.
// Science: docs/evidence.md.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { BRAND, backgroundCanvas, drawOutro } from '/legacy/ck-biomechanics-3d/ck-core/web/brand.js';
import { TOP } from '/legacy/ck-biomechanics-3d/ck-core/web/caption.js';
import { keywordState, fitFontPx } from '/legacy/ck-biomechanics-3d/ck-core/web/kinetic.js';
import { makeFox, poseFox } from './fox.js';
import { DURATION, FPS, OUTRO_T0, KEYWORDS, QUESTIONS, CUE, SC, PLAY, NST, clamp01, smooth, easeInOut, easeOut, lerp, ramp, win } from './timeline.js';

const W = BRAND.width, H = BRAND.height, F = 'Montserrat, sans-serif';
const A = '/outputs/ep03/assets/';
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const D2R = Math.PI / 180;
const IDX = [11, 12, 13, 14, 15, 16, 17, 21, 22, 23, 24, 25, 26, 27, 31, 32, 33, 34, 35, 36, 37, 41, 42, 43, 44, 45, 46, 47];
const BUCC = [17, 16, 15, 14, 13, 27, 26, 25, 24, 23];
const ANT = [12, 11, 21, 22];
const TOTAL = 3.0;          // digital plan per buccal tooth, mm (12 stages x 0.25 mm)
const ARROW_MM = 4.5;       // on-screen length of a unit activation / reaction vector (directions only)
const INK = {   // legacy semantics; blue roles brighter on graphite (config/brand.json on_graphite)
  g: { text: '#ffffff', sub: 'rgba(235,242,255,0.78)', blue: '#4AA3FF', red: '#E56B52', orange: '#FF9A3C', chip: 'rgba(6,16,31,0.74)', chipLine: 'rgba(255,255,255,0.28)', top: '#eef2f7',
    veil: 'rgba(7,12,22,', tooth: 'rgba(236,226,210,0.92)', toothLine: 'rgba(255,255,255,0.55)', shell: 'rgba(170,205,245,0.30)', shellLine: 'rgba(214,232,255,0.95)', att: '#f7fbff', attLine: '#4AA3FF' },
  p: { text: '#151b26', sub: 'rgba(21,27,38,0.72)', blue: '#2478C7', red: '#D4553C', orange: '#E07A1F', chip: 'rgba(255,255,255,0.80)', chipLine: 'rgba(21,27,38,0.25)', top: '#151b26',
    veil: 'rgba(232,230,225,', tooth: 'rgba(250,244,234,0.97)', toothLine: 'rgba(21,27,38,0.55)', shell: 'rgba(36,120,199,0.16)', shellLine: 'rgba(36,120,199,0.95)', att: '#ffffff', attLine: '#2478C7' },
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
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
    const pm = new THREE.PMREMGenerator(r); this.env = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    const tex = (c) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
    this.bg = { g: tex(backgroundCanvas()), p: tex(pearlCanvas()) };
    this.camera = new THREE.PerspectiveCamera(30, W / H, 2, 4000);
    const L = new GLTFLoader();
    const [geo, a0, l0, a1, l1, el] = await Promise.all([fetch(A + 'geometry.json').then((x) => x.json()),
      L.loadAsync(A + 'arch.glb'), L.loadAsync(A + 'aligner.glb'), L.loadAsync(A + 'arch.glb'), L.loadAsync(A + 'aligner.glb'), L.loadAsync(A + 'elastic.glb')]);
    this.geo = geo;
    const byName = (g) => { const o = {}; g.scene.traverse((m) => { if (m.isMesh) { if (!m.geometry.attributes.normal) m.geometry.computeVertexNormals(); o[m.name] = m; } }); return o; };
    const S = this.scene = new THREE.Scene(); S.environment = this.env;
    this.P = {};
    for (const [n, d] of Object.entries(geo.teeth)) this.P[n] = Object.fromEntries(Object.entries(d).map(([k, v]) => [k, V3(...v)]));
    this.DIST = Object.fromEntries(Object.entries(geo.distal_dir).map(([n, v]) => [n, V3(...v)]));
    this.I = [this.makeInst(byName(a0), byName(l0), true), this.makeInst(byName(a1), byName(l1), false)];
    // latex ring: matte, light beige, slightly translucent (no metal, no gloss)
    this.latex = new THREE.MeshPhysicalMaterial({ color: '#d9b47c', roughness: 0.66, metalness: 0, sheen: 0.5, sheenRoughness: 0.6, sheenColor: new THREE.Color('#fff1d6'),
      envMap: this.env, envMapIntensity: 0.45, transparent: true, opacity: 0.94, emissive: new THREE.Color('#4a3216'), emissiveIntensity: 0.3 });
    const em = byName(el).elastic; em.material = this.latex; em.castShadow = true; this.I[0].group.add(em); this.elastic = em;
    this.band = new THREE.Mesh(new THREE.BufferGeometry(), this.latex); this.band.castShadow = true; this.band.visible = false; this.I[0].group.add(this.band);
    const R0 = geo.elastic_ring.r_lumen + geo.elastic_ring.r_tube0;
    this.torus = new THREE.Mesh(new THREE.TorusGeometry(R0, geo.elastic_ring.r_tube0, 18, 72), this.latex); this.torus.visible = false; this.I[0].group.add(this.torus);
    const ER = geo.elastic_ring; this.ER = { P: ER.P.map((v) => V3(...v)), S: ER.S.map((v) => V3(...v)), T: ER.T.map((v) => V3(...v)), HW: ER.HW, rw: ER.r_wrap, r: ER.r_tube, r0: ER.r_tube0, R0 };
    this.ER.NO = this.ER.P.map((_, k) => this.ER.T[k].clone().cross(this.ER.S[k]).normalize());      // outward (S = T x NO)
    if (this.ER.NO[45].x > 0) this.ER.NO.forEach((v) => v.negate());                                     // right side: buccal = -X
    this.fox = makeFox(); this.fox.root.visible = false; this.fox.root.traverse((m) => { if (m.isMesh) m.castShadow = false; }); S.add(this.fox.root);
    this.lights(S);
    const CY = 'В КАКОЙ ПОСЛЕДОВАТЕЛЬНОСТИ? абвгдежзийклмнопрстуфхцчшщъыьэюя ABC 0123 →';
    await Promise.all([...[600, 700, 800].map((w) => document.fonts.load(`${w} 60px Montserrat`, CY)), document.fonts.load('500 28px Inter', 'CK BIOMECHANICS')]);
    await document.fonts.ready;
    if (!document.fonts.check('800 60px Montserrat', 'Ж')) throw new Error('Montserrat Cyrillic not loaded');
  }

  // one dentition instance (teeth, gingiva, aligners, buttons); gingiva + aligners skinned to the teeth offsets
  makeInst(M, AL, main) {
    const g = new THREE.Group(), I = { group: g, teeth: {}, mats: {}, plugs: {}, off: IDX.map(() => V3(0, 0, 0)), cut: [new THREE.Vector4(), new THREE.Vector4()] };
    this.scene.add(g);
    const bb = (m) => { m.geometry.computeBoundingBox(); return m.geometry.boundingBox; };
    I.gU = this.skin(this.gingiva(1), I); I.gL = this.skin(this.gingiva(-1), I);
    const bu = bb(M.gingiva_upper), bl = bb(M.gingiva_lower);
    I.gU.userData.u.uFade.value.set(bu.max.y - 7.5, bu.max.y - 2.0); I.gL.userData.u.uFade.value.set(-bl.min.y - 7.5, -bl.min.y - 2.0);
    for (const n of IDX) {
      const m = M[`tooth_${n}`], mat = this.enamel(n < 30 ? '#efe5d6' : '#ece2d2'); mat.emissive = new THREE.Color('#000000'); mat.emissiveIntensity = 1;
      m.material = mat; m.castShadow = m.receiveShadow = true; g.add(m); I.teeth[n] = m; I.mats[n] = mat;
      const p = M[`root_plug_${n}`];
      if (p) { const src = n < 30 ? I.gU : I.gL, pm = this.gingiva(n < 30 ? 1 : -1);
        pm.userData.u = { ...pm.userData.u, uFade: { value: src.userData.u.uFade.value.clone().subScalar(4.5) }, uOpacity: src.userData.u.uOpacity };
        pm.depthWrite = false; p.material = pm; g.add(p); I.plugs[n] = p; }
    }
    for (const [k, mat] of [['gingiva_upper', I.gU], ['gingiva_lower', I.gL]]) { this.toSkin(M[k]); M[k].material = mat; M[k].receiveShadow = true; g.add(M[k]); }
    I.gingU = M.gingiva_upper; I.gingL = M.gingiva_lower;
    for (const [k, key] of [['aligner_U', 'alU'], ['aligner_L', 'alL']]) {
      const m = AL[k]; this.toSkin(m); m.material = this.skin(this.polymer(), I); m.renderOrder = 5; m.castShadow = false; g.add(m); I[key] = m;
    }
    I.btn = {};
    for (const n of [13, 46]) { const b = M[`button_${n}`]; b.material = new THREE.MeshPhysicalMaterial({ color: '#c8ced6', metalness: 1, roughness: 0.28, envMap: this.env, envMapIntensity: 1.1 });
      b.castShadow = true; b.visible = false; g.add(b); I.btn[n] = b; }
    if (main) {   // planned final positions (S03): translucent ghosts of the buccal teeth
      I.ghost = {};
      for (const n of BUCC) { const gm = new THREE.Mesh(M[`tooth_${n}`].geometry, this.ghostMat()); gm.renderOrder = 4; gm.position.copy(this.DIST[n]).multiplyScalar(TOTAL); gm.visible = false; g.add(gm); I.ghost[n] = gm; }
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
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec4 uCut[2]; varying vec3 vWp;')
        .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nfor (int i = 0; i < 2; i++) { if (uCut[i].w > 0.0 && distance(vWp, uCut[i].xyz) < uCut[i].w) discard; }');
    };
    mat.customProgramCacheKey = () => 'skin-' + mat.type + (mat.userData.u && mat.userData.u.uSign ? mat.userData.u.uSign.value : 0);
    return mat;
  }

  // ---------- materials -----------------------------------------------------------------------------------------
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
        .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvH = (modelMatrix * vec4(transformed, 1.0)).y;');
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
    const key = new THREE.DirectionalLight('#fff3e6', k * 1.05); key.position.set(45, 70, 85); key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048); Object.assign(key.shadow.camera, { left: -90, right: 90, top: 90, bottom: -90, near: 10, far: 400 });
    key.shadow.bias = -0.0004; key.shadow.radius = 4;
    const rim = new THREE.DirectionalLight('#7fb6ff', 2.1); rim.position.set(-70, 35, -75);
    const fill = new THREE.DirectionalLight('#eaf3ff', 0.55); fill.position.set(-60, -25, 70);
    const under = new THREE.DirectionalLight('#ffffff', 0.9); under.position.set(10, -90, 30);   // occlusal views of the upper arch
    const side = new THREE.DirectionalLight('#ffffff', 0.7); side.position.set(-90, 10, 20);     // right buccal views
    S.add(key, rim, fill, under, side, new THREE.HemisphereLight('#ffffff', '#1b2a44', 0.35));
  }

  // ---------- staging model -------------------------------------------------------------------------------------
  // fraction of the digital plan reached by the i-th tooth of the sequence (7, 6, 5, 4, 3) at `stage`, start gap `gap`
  frac(stage, i, gap) { return clamp01((stage - i * gap) / NST); }
  setOff(I, n, v) { const k = IDX.indexOf(n); I.off[k].copy(v); I.teeth[n].position.copy(v); if (I.plugs[n]) I.plugs[n].position.copy(v); }
  distOff(n, f) { return this.DIST[n].clone().multiplyScalar(TOTAL * f); }
  resetInst(I) {
    for (const n of IDX) { this.setOff(I, n, V3(0, 0, 0)); I.mats[n].emissiveIntensity = 0; }
    I.cut[0].set(0, 0, 0, 0); I.cut[1].set(0, 0, 0, 0); for (const b of Object.values(I.btn)) b.visible = false;
    if (I.ghost) for (const gm of Object.values(I.ghost)) gm.visible = false;
    I.group.position.set(0, 0, 0); I.group.visible = true;
  }
  tint(I, n, col, a) { const m = I.mats[n]; if (a <= 0.005) return; m.emissive.set(col); m.emissiveIntensity = Math.max(m.emissiveIntensity, a); }
  alOp(I, up, lo) {
    for (const [m, v] of [[I.alU, up], [I.alL, lo]]) { m.material.userData.u.uOp.value = v; m.visible = v > 0.01; }
  }
  jaw(I, up, lo) {
    for (const n of IDX) { const v = n < 30 ? up : lo; I.teeth[n].visible = v; if (I.plugs[n]) I.plugs[n].visible = v; }
    I.gingU.visible = up; I.gingL.visible = lo;
  }

  // schedules in stages for S03/S04/S07
  seqOffsets(I, stageOf, gap, sides = [1, 2], upto = 5) {
    for (const q of sides) [7, 6, 5, 4, 3].slice(0, upto).forEach((k, i) => { const n = q * 10 + k; this.setOff(I, n, this.distOff(n, this.frac(stageOf, i, gap))); });
  }

  // ---------- S06 cameo: the CK fox fits the Class II elastic (13 -> 46), ~1.85 s, then teleports out ------------------
  foxT() { const t0 = CUE.dopoln - 0.25; return { in: t0, pop: t0 + 0.18, hop: t0 + 0.48, hook: t0 + 0.56, pull: t0 + 1.16, snap: t0 + 1.24, out: t0 + 1.70, gone: t0 + 1.84 }; }
  ringBand(sEnd, end, rWrapEnd = 0.7) {   // closed centre line of the ring from hook 13 along the cleared path to `end`
    const E = this.ER, N = E.P.length, f = Math.max(0, Math.min(1, sEnd)) * (N - 1), k1 = Math.floor(f);
    const P = E.P.slice(0, k1 + 1).map((v) => v.clone()), S = E.S.slice(0, k1 + 1).map((v) => v.clone()), T = E.T.slice(0, k1 + 1).map((v) => v.clone());
    P.push(end.clone()); const te = end.clone().sub(P[P.length - 2]); if (te.length() < 1e-3) te.copy(T[T.length - 1]); te.normalize();
    T.push(te); S.push(te.clone().cross(E.NO[Math.min(N - 1, k1 + 1)]).normalize().multiplyScalar(-1));
    if (S[S.length - 1].dot(S[S.length - 2]) < 0) S[S.length - 1].negate();
    const d = [0]; for (let i = 1; i < P.length; i++) d.push(d[i - 1] + P[i].distanceTo(P[i - 1])); const Lt = d[d.length - 1];
    const hw = d.map((x) => 0.62 + (E.rw - 0.62) * Math.exp(-x / 3) + (rWrapEnd - 0.62) * Math.exp(-(Lt - x) / 1.2));
    const A = P.map((p, i) => p.clone().addScaledVector(S[i], hw[i])), B = P.map((p, i) => p.clone().addScaledVector(S[i], -hw[i]));
    const wrap = (c, sv, tv, r) => { const o = []; for (let j = 1; j < 12; j++) { const th = Math.PI * j / 12; o.push(c.clone().addScaledVector(sv, r * Math.cos(th)).addScaledVector(tv, r * Math.sin(th))); } return o; };
    const pts = [...A, ...wrap(P[P.length - 1], S[S.length - 1], T[T.length - 1], hw[hw.length - 1]), ...B.reverse(), ...wrap(P[0], S[0].clone().negate(), T[0].clone().negate(), hw[0])];
    const perim0 = 2 * Math.PI * E.R0, perim = 2 * Lt + Math.PI * (hw[0] + hw[hw.length - 1]);
    return { pts, r: Math.max(E.r, E.r0 * Math.sqrt(Math.min(1, perim0 / perim))) };
  }
  setBand(b) { this.band.geometry.dispose(); this.band.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(b.pts, true, 'catmullrom', 0.5), 260, b.r, 12, true); this.band.visible = true; }
  foxMouthTo(target) { const F = this.fox; F.root.updateMatrixWorld(true); const m = F.head.localToWorld(F.mouthLocal.clone()); F.root.position.add(target.clone().sub(m)); F.root.updateMatrixWorld(true); }
  foxAnchors() {
    const E = this.ER, N = E.P.length, D = (k) => E.NO[k].clone().multiplyScalar(2.0).add(V3(0, -1.6, 2.4));
    const m13 = E.P[0].clone().add(D(0)), m46 = E.P[N - 1].clone().add(D(N - 1));
    return { m13, m46, PP: m13.clone().add(V3(-2, -8, -3)), OUT: m46.clone().add(V3(0, -2.6, 5.5)) };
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
  foxCameo(t) {
    const T = this.foxT(), E = this.ER, N = E.P.length, F = this.fox, FS = 13;
    if (t < T.in) return;
    if (t >= T.gone) { this.elastic.visible = true; return; }
    const D = (k) => E.NO[k].clone().multiplyScalar(2.0).add(V3(0, -1.6, 2.4));           // mouth beside the band end, not over the hook
    const at = (s) => { const f = s * (N - 1), k = Math.min(N - 2, Math.floor(f)), u = f - k; return E.P[k].clone().lerp(E.P[k + 1], u); };
    const { m13, m46, PP } = this.foxAnchors();
    const p = { x: 0, z: 0, ry: Math.PI, pitch: 0 }; let mouth, sc = 1;
    if (t < T.pop) { sc = 0.35 + 0.65 * Math.min(1.12, easeOut(ramp(t, T.in, T.pop)) * 1.12); mouth = PP; p.legTuck = 0.6; p.pitch = -0.3; }
    else if (t < T.hop) { const k = ramp(t, T.pop, T.hop), e = easeInOut(k); mouth = PP.clone().lerp(m13, e).add(V3(0, 3.5 * Math.sin(Math.PI * k), 0)); p.legTuck = Math.sin(Math.PI * k); p.pitch = lerp(-0.3, -0.45, e); }
    else if (t < T.hook) { mouth = m13.clone().add(V3(0, 0.4 * Math.sin(Math.PI * ramp(t, T.hop, T.hook)), 0)); p.pitch = -0.45; p.hp = 0.2; }
    else if (t < T.pull) { const s = easeInOut(ramp(t, T.hook, T.pull)), k = Math.min(N - 1, Math.round(s * (N - 1))); mouth = at(s).add(D(k)); p.run = 0.8; p.phase = s * 3; p.pitch = lerp(-0.45, 0.05, s); }
    else if (t < T.snap) { mouth = m46.clone().add(V3(0, -0.4, 0.4).multiplyScalar(Math.sin(Math.PI * ramp(t, T.pull, T.snap)))); p.pitch = 0.05; p.hp = -0.2; }
    else { const k = ramp(t, T.snap, T.out); mouth = m46.clone().add(V3(0, -0.3, 1.6 * easeOut(Math.min(1, k * 2.5)))); p.pitch = 0;
      p.hp = 0.28 * Math.sin(Math.PI * 4 * Math.min(1, k * 1.6)) * (k < 0.62 ? 1 : 0); p.hy = -0.75 * Math.sin(Math.PI * Math.min(1, Math.max(0, (k - 0.55) / 0.45)));
      if (t > T.out) sc = 1 - easeOut(ramp(t, T.out, T.gone - 0.02)); }
    F.root.visible = sc > 0.02; poseFox(F, p, t); F.root.scale.setScalar(FS * Math.max(0.02, sc)); F.root.position.set(0, 0, 0); this.foxMouthTo(mouth);
    const mw = mouth.clone();
    if (t < T.hook - 0.04) {   // unstretched ring held in the mouth, facing the camera
      this.torus.visible = true; this.torus.position.copy(mw).add(V3(0, -E.R0 * 0.85, 0)); { const c = this.cam(t).p; this.torus.lookAt(c[0], c[1], c[2]); } this.torus.scale.setScalar(Math.max(0.02, sc));
    } else if (t < T.snap) {   // hooked on 13, stretched by the fox along the cleared path
      const s = t < T.hook ? 0 : easeInOut(ramp(t, T.hook, T.pull)); this.setBand(this.ringBand(s, mw, 0.7));
    } else if (t < T.snap + 0.06) {   // released: the far loop drops onto the 46 neck
      const k = ramp(t, T.snap, T.snap + 0.06); this.setBand(this.ringBand(1, mw.clone().lerp(E.P[N - 1], k), lerp(0.7, E.rw, k)));
    } else this.elastic.visible = true;
  }

  // ---------- update ---------------------------------------------------------------------------------------------
  update(t) {
    const [I, J] = this.I, B = '#3d8fe8', O = '#e08a2e';
    this.resetInst(I); this.resetInst(J); J.group.visible = false;
    this.jaw(I, true, true); this.jaw(J, true, true);
    this.alOp(I, 1, 0); this.elastic.visible = false; this.band.visible = false; this.torus.visible = false; this.fox.root.visible = false; this.view = 'arch';
    if (t < SC.s2) {                                   // S01: aligner on, 3/4 -> occlusal; sequential highlight + vectors
      this.jaw(I, true, false);
      this.alOp(I, 1 - 0.55 * ramp(t, 2.6, 4.0), 0);
      BUCC.forEach((n, i) => { const k = i % 5, a = win(t, 0.35 + k * 0.32, SC.s2, 0.25, 0.4); this.tint(I, n, B, 0.4 * a); });
      for (const n of ANT.concat([13, 23])) this.tint(I, n, O, 0.3 * win(t, 2.2, SC.s2, 0.4, 0.4));
    } else if (t < SC.s2b) {                           // S02: staging = distribution between aligners (50 % preview)
      this.jaw(I, true, false); this.alOp(I, 0.45, 0);
      const st = 36 * ramp(t, SC.s2 + 0.6, SC.s2b - 0.3);
      this.seqOffsets(I, st, 6);
      [7, 6, 5, 4, 3].forEach((k, i) => { const f = this.frac(st, i, 6), a = f > 0 && f < 1 ? 0.45 : 0; this.tint(I, 10 + k, B, a); this.tint(I, 20 + k, B, a); });
    } else if (t < SC.s3) {                            // S02b: A simultaneous vs B sequential (split screen)
      J.group.visible = true; this.jaw(I, true, false); this.jaw(J, true, false); this.alOp(I, 0.35, 0); this.alOp(J, 0.35, 0);
      I.group.position.set(-33, 0, 0); J.group.position.set(33, 0, 0);
      const k = 0.25 * easeInOut((t - SC.s2b - 0.4) / 1.4);                       // 1 of 12 stages shown (x3)
      for (const n of [17, 16, 15, 14, 27, 26, 25, 24]) { this.setOff(I, n, this.distOff(n, k)); this.tint(I, n, B, 0.45); }
      for (const n of [13, 12, 11, 21, 22, 23]) this.tint(I, n, O, 0.35 * ramp(t, CUE.kakie, CUE.kakie + 0.4));
      for (const n of [17, 27]) { this.setOff(J, n, this.distOff(n, k)); this.tint(J, n, B, 0.45); }
      for (const n of [16, 15, 14, 13, 12, 11, 21, 22, 23, 24, 25, 26]) this.tint(J, n, O, 0.35 * ramp(t, CUE.kakie, CUE.kakie + 0.4));
    } else if (t < SC.s4 + 1.1) {                      // S03: order 7 -> 6 -> 5 -> 4 -> 3, ghosts = planned final; then incisor retraction
      this.jaw(I, true, false); this.alOp(I, 0.3, 0);
      const ga = win(t, SC.s3 + 0.3, SC.s4 + 1.1, 0.5, 0.3);
      for (const [n, gm] of Object.entries(I.ghost)) { gm.visible = ga > 0.01; gm.material.opacity = 0.32 * ga; }
      const slots = [[CUE.sedmye - 0.9, CUE.shestye - 0.05], [CUE.shestye - 0.05, CUE.premol - 0.02], [CUE.premol - 0.02, CUE.klyki - 0.15], [CUE.premol + 0.25, CUE.klyki + 0.1], [CUE.klyki - 0.05, CUE.klyki + 0.75]];
      [7, 6, 5, 4, 3].forEach((k, i) => { const f = easeInOut((t - slots[i][0]) / (slots[i][1] - slots[i][0]));
        for (const q of [1, 2]) { const n = q * 10 + k; this.setOff(I, n, this.distOff(n, f)); const mv = f > 0 && f < 1;
          this.tint(I, n, mv ? B : O, mv ? 0.55 : 0.28 * win(t, CUE.sedmye - 1.0, PLAY.retr[0], 0.3, 0.3)); } });
      const rf = easeInOut((t - PLAY.retr[0]) / (PLAY.retr[1] - PLAY.retr[0])), R = this.geo.incisor_retraction_mm;
      for (const n of ANT) { this.setOff(I, n, V3(0, 0, -R * rf)); const mv = rf > 0 && rf < 1; this.tint(I, n, mv ? B : O, mv ? 0.45 : 0.28 * win(t, CUE.sedmye - 1.0, PLAY.retr[0], 0.3, 0.3)); }
    } else if (t < SC.s5 + 0.25) {                     // S04: overlap timelines driving the right buccal segment
      this.jaw(I, true, false); this.alOp(I, 0.3, 0); this.view = 'tl';
      const st = this.tlState(t); this.seqOffsets(I, st.stage, st.gap, [1]);
      [7, 6, 5, 4, 3].forEach((k, i) => { const f = this.frac(st.stage, i, st.gap); this.tint(I, 10 + k, B, f > 0 && f < 1 ? 0.5 : 0); });
      for (const [n, gm] of Object.entries(I.ghost)) if (n < 20) { gm.visible = true; gm.material.opacity = 0.22; }
    } else if (t < SC.s6) {                            // S05: frog staging, lower incisors (A: 32/42, B: 31/41)
      this.jaw(I, false, true); this.alOp(I, 0, 0.35);
      const d = this.geo.frog.stage_mm_display, fa = easeInOut((t - CUE.poocheredno) / 0.9), fb = easeInOut((t - CUE.gruppy) / 0.9);
      for (const n of [32, 42]) { this.setOff(I, n, this.P[n].apical.clone().multiplyScalar(d * fa)); }
      for (const n of [31, 41]) { this.setOff(I, n, this.P[n].apical.clone().multiplyScalar(d * fb)); }
      const inA = t >= CUE.poocheredno - 0.2 && t < CUE.gruppy - 0.1, inB = t >= CUE.gruppy - 0.1;
      for (const n of [32, 42]) this.tint(I, n, inA ? B : O, inA ? 0.5 : inB ? 0.35 : 0);
      for (const n of [31, 41]) this.tint(I, n, inB ? B : O, inB ? 0.5 : inA ? 0.35 : 0);
      for (const n of [33, 43]) this.tint(I, n, O, inA || inB ? 0.35 : 0);
    } else if (t < SC.s7) {                            // S06: lateral, both jaws, aligners; more teeth -> elastics -> reactions
      this.alOp(I, 0.9, 0.9); this.view = 'lat';
      const k = 0.3 * easeInOut((t - SC.s6 - 0.3) / 1.5);
      for (const n of [17, 16, 15]) { this.setOff(I, n, this.distOff(n, k)); this.tint(I, n, B, 0.45 * win(t, SC.s6, SC.s7, 0.4, 0.3)); }
      const bt = ramp(t, CUE.dopoln - 0.6, CUE.dopoln - 0.1);
      if (bt > 0) for (const n of [13, 46]) { const B0 = this.geo.buttons[n]; I.btn[n].visible = true; I.cut[n === 13 ? 0 : 1].set(...B0.surface, this.geo.cutout_radius_mm * bt); }
      this.foxCameo(t);
      this.tint(I, 46, O, 0.35 * ramp(t, CUE.reaktiv - 0.6, CUE.reaktiv)); for (const n of [31, 32, 41, 42]) this.tint(I, n, O, 0.3 * ramp(t, CUE.reaktiv - 0.4, CUE.reaktiv + 0.2));
    } else if (t < SC.s8) {                            // S07: three questions on the occlusal arch
      this.jaw(I, true, false); this.alOp(I, 0.35, 0);
      const st = 12 * ramp(t, CUE.q1 + 0.2, CUE.q3 + 1.6);
      this.seqOffsets(I, st, 8, [1, 2], 2);
      for (const n of [17, 27]) this.tint(I, n, B, 0.5 * ramp(t, CUE.q1, CUE.q1 + 0.3));
      for (const n of [16, 26]) this.tint(I, n, st > 8 ? B : O, st > 8 ? 0.5 : 0.35 * ramp(t, CUE.q2, CUE.q2 + 0.3));
      for (const n of [15, 14, 13, 12, 11, 21, 22, 23, 24, 25]) this.tint(I, n, O, 0.35 * ramp(t, CUE.q2, CUE.q2 + 0.3));
    } else {                                           // S08: open loop, both jaws, aligners, elastic
      this.alOp(I, 0.9, 0.9); this.view = 'lat';
      for (const n of [13, 46]) { const B0 = this.geo.buttons[n]; I.btn[n].visible = true; I.cut[n === 13 ? 0 : 1].set(...B0.surface, this.geo.cutout_radius_mm); }
      this.elastic.visible = true; this.elastic.material.opacity = 1;
    }
  }

  // S04 timeline state: sequential bars -> 33 % (playhead) -> 50 % (playhead)
  tlState(t) {
    if (t < PLAY.o33[0]) return { stage: 0, gap: t < CUE.neobyaz ? 12 : lerp(12, 8, easeInOut((t - CUE.neobyaz) / 0.9)), mode: 'seq' };
    if (t < PLAY.o50[0]) return { stage: 44 * clamp01((t - PLAY.o33[0]) / (PLAY.o33[1] - PLAY.o33[0])), gap: 8, mode: 'o33' };
    return { stage: 36 * clamp01((t - PLAY.o50[0]) / (PLAY.o50[1] - PLAY.o50[0])), gap: lerp(8, 6, easeInOut((t - PLAY.o50[0] + 0.15) / 0.4)), mode: 'o50' };
  }

  // ---------- cameras -------------------------------------------------------------------------------------------
  cam(t) {
    const P = this.P, c = (ns) => ns.reduce((s, n) => s.add(P[n].crown_c), V3(0, 0, 0)).multiplyScalar(1 / ns.length).toArray();
    const U = c([11, 21, 16, 26]), Ls = c([31, 41, 33, 43]), RB = c([13, 14, 15, 16, 17]), up = [0, 0, 1];
    const b13 = this.geo.buttons[13].surface, b46 = this.geo.buttons[46].surface, LAT = [0, 1, 2].map((i) => 0.5 * (b13[i] + b46[i]) + (i === 0 ? 4 : 0));
    const M17 = c([17, 16]), M13 = [b13[0] - 3, b13[1] + 1, b13[2]], M46 = [b46[0] - 3, b46[1] - 1, b46[2]], LI = c([31, 41, 32, 42]);
    let k;   // ALT: new paths, macros and framings (first frame = macro on 17 from distal-buccal, below)
    if (t < SC.s2) k = [orbit(0, M17, 118, -34, 58), orbit(1.6, M17, 96, -46, 74), orbit(3.2, c([15, 16, 14]), 38, -66, 170), orbit(4.6, U, 0, -89.5, 300, 30, up), orbit(SC.s2, U, 0, -89.5, 292, 30, up)];
    else if (t < SC.s2b) k = [orbit(SC.s2, U, -18, -72, 250, 30, up), orbit(SC.s2b, U, 14, -76, 226, 30, up)];
    else if (t < SC.s3) k = [orbit(SC.s2b, [0, U[1], U[2]], 0, -89.5, 395, 30, up), orbit(SC.s3, [0, U[1], U[2]], 0, -89.5, 380, 30, up)];
    else if (t < CUE.sedmye - 0.9) k = [orbit(SC.s3, M17, 70, -52, 70, 30, up), orbit(CUE.sedmye - 0.9, M17, 52, -60, 96, 30, up)];
    else if (t < SC.s4 + 1.1) k = [orbit(CUE.sedmye - 0.9, U, 24, -70, 232, 30, up), orbit(CUE.klyki, U, 8, -78, 226, 30, up), orbit(SC.s4 + 1.1, U, -10, -80, 220, 30, up)];
    else if (t < SC.s5 + 0.25) k = [orbit(SC.s4 + 1.1, RB, 14, -78, 236, 30, [1, 0, 0]), orbit(SC.s5 + 0.25, RB, -6, -84, 226, 30, [1, 0, 0])];
    else if (t < SC.s6) k = [orbit(SC.s5 + 0.25, LI, -22, 14, 96), orbit(SC.s6, LI, 18, 10, 92)];
    else if (t < SC.s7) { const T = this.foxT();
      k = [orbit(SC.s6, LAT, 62, -10, 190), orbit(T.in - 0.2, LAT, 58, -12, 150), orbit(T.hook, LAT, 54, -14, 126), orbit(T.gone, LAT, 56, -12, 130),
        orbit(T.gone + 0.35, M13, 64, -8, 46), orbit(CUE.elastiki + 1.0, M13, 72, -6, 44), orbit(CUE.vinty - 0.1, M46, 96, -12, 46), orbit(CUE.l11 + 0.1, M46, 100, -10, 50),
        orbit(CUE.l11 + 0.9, LAT, 92, -4, 168), orbit(SC.s7, LAT, 96, -3, 164)]; }
    else if (t < SC.s8) k = [orbit(SC.s7, U, 16, -78, 262, 30, up), orbit(SC.s8, U, -8, -82, 254, 30, up)];
    else k = [orbit(SC.s8, M46, 104, -10, 52), orbit(SC.s8 + 1.6, LAT, 100, -6, 150), orbit(SC.end, LAT, 112, -8, 172)];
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
    const occl = (t >= 3.4 && t < SC.s2b) || (t >= SC.s3 && t < SC.s4 + 1.1);
    this.viewDY = t >= SC.s4 + 1.1 && t < SC.s5 + 0.25 ? 330 : t >= SC.s7 && t < SC.s8 ? 420 : t >= SC.s2b && t < SC.s3 ? 120
      : t >= SC.s3 && t < CUE.sedmye - 0.9 ? 60 : occl ? (t < SC.s2 ? 60 - 70 * ramp(t, 3.4, 4.6) : 300) : t < 3.4 ? 60 : 40;
    this.update(t); this.setCam(this.cam(t)); this.scene.background = this.bg.g; this.renderer.render(this.scene, this.camera);
    const x = this.ctx; x.clearRect(0, 0, W, H); x.drawImage(this.renderer.domElement, 0, 0, W, H);
    const fade = 1 - smooth((t - OUTRO_T0) / 0.6);
    x.save(); x.globalAlpha = fade;
    this.bands(t); this.overlay(t); this.overlaySeries(t); this.drawKeywords(t);
    x.restore();
    this.sweep(t);
    this.drawTop(win(t, -1, OUTRO_T0 + 0.9, 0.01, 0.9));
    if (t >= OUTRO_T0 - 0.6) { x.save(); x.globalAlpha = smooth((t - OUTRO_T0 + 0.6) / 0.6); x.drawImage(backgroundCanvas(), 0, 0); x.restore(); drawOutro(x, t - OUTRO_T0); }
  }
  sweep(t) {   // ALT transition: thin brand-blue light bar crossing the frame diagonally at every scene cut (~0.45 s)
    const cuts = [SC.s2, SC.s2b, SC.s3, SC.s4 + 1.1, SC.s5 + 0.25, SC.s6, SC.s7, SC.s8], x = this.ctx;
    for (const c of cuts) { const k = (t - c + 0.18) / 0.45; if (k < 0 || k > 1) continue;
      const y = -500 + 2900 * easeInOut(k), a = Math.sin(Math.PI * k);
      x.save(); x.globalCompositeOperation = 'lighter'; x.translate(W / 2, y); x.rotate(-0.32);
      const g = x.createLinearGradient(0, -120, 0, 120); g.addColorStop(0, 'rgba(74,163,255,0)'); g.addColorStop(0.5, `rgba(120,190,255,${0.32 * a})`); g.addColorStop(1, 'rgba(74,163,255,0)');
      x.fillStyle = g; x.fillRect(-W, -120, 2 * W, 240);
      x.fillStyle = `rgba(220,240,255,${0.5 * a})`; x.fillRect(-W, -1.5, 2 * W, 3); x.restore(); }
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
      x.textAlign = 'left'; x.fillStyle = this.ink[k.color] || this.ink.text;
      x.shadowColor = this.pearl ? 'rgba(255,255,255,0.6)' : 'rgba(0,0,0,0.9)'; x.shadowBlur = 14;
      const X = 84 - 1.6 * s.drift, Y = 1452 + k.row * 112, wd = x.measureText(k.text).width;
      x.fillText(k.text, X, Y);
      x.shadowBlur = 0; x.fillStyle = k.color === 'red' ? this.ink.red : this.ink.blue; x.fillRect(X, Y + 22, Math.min(wd, 820) * clamp01(s.alpha * 1.2), 7);
      x.restore();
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
    const topA = Math.max(t < SC.s2 ? win(t, 0, SC.s2 + 0.3, 0.3, 0.5) : 0, t >= SC.s8 ? win(t, SC.s8, OUTRO_T0 + 0.2, 0.5, 0.5) : 0, t >= SC.s2b && t < SC.s3 ? 0.7 : 0);
    let g = x.createLinearGradient(0, 0, 0, 720); g.addColorStop(0, `rgba(2,6,13,${0.92 * topA})`); g.addColorStop(0.6, `rgba(2,6,13,${0.55 * topA})`); g.addColorStop(1, 'rgba(2,6,13,0)');
    x.fillStyle = g; x.fillRect(0, 0, W, 720);
    let kw = 0; for (const k of KEYWORDS) { const s = keywordState(k, t); if (s) kw = Math.max(kw, s.alpha); }
    if (kw > 0) { x.save(); x.translate(420, 1420); x.scale(1, 0.42); g = x.createRadialGradient(0, 0, 0, 0, 0, 640);
      g.addColorStop(0, `rgba(2,6,13,${0.8 * kw})`); g.addColorStop(0.55, `rgba(2,6,13,${0.5 * kw})`); g.addColorStop(1, 'rgba(2,6,13,0)');
      x.fillStyle = g; x.fillRect(-640, -640, 1280, 1280); x.restore(); }
  }
  overlaySeries(t) {
    const ink = this.ink;
    if (t < SC.s2 + 0.4) {   // S01 title from the first frame + series identity on "третья"
      const a = win(t, 0.15, SC.s2 + 0.3, 0.35, 0.45), e = easeOut((t - 0.15) / 0.8);
      const dx = -40 * (1 - e);
      this.label('В КАКОЙ', 84 + dx, 300, 76, ink.text, a, 800, 3, 'left');
      this.label('ПОСЛЕДОВАТЕЛЬНОСТИ?', 84 + dx * 1.4, 384, fitFontPx(this.ctx, 'ПОСЛЕДОВАТЕЛЬНОСТИ?', 76, (q) => `800 ${q}px ${F}`, 3, 860), ink.text, a, 800, 3, 'left');
      { const xx = this.ctx; xx.save(); xx.globalAlpha *= a; xx.fillStyle = ink.blue; xx.fillRect(84, 410, 120 * easeOut((t - 0.4) / 0.6), 8); xx.restore(); }
      this.label('STAGING', 84 + dx * 0.6, 500, 92, ink.blue, a * ramp(t, 0.5, 1.0), 800, 8, 'left');
      const b = a * ramp(t, CUE.tretya - 0.2, CUE.tretya + 0.4);
      this.label('ALIGNER SCIENCE · 03/10', 84, 566, 32, ink.sub, b, 700, 6, 'left');
      { const xx = this.ctx; xx.save(); xx.translate(84 - 181, 0); this.bar(590, 3, b); xx.restore(); }
    }
    const a8 = t >= SC.s8 ? win(t, SC.s8 + 0.1, OUTRO_T0 + 0.2, 0.5, 0.5) : 0;
    if (a8 > 0) {
      this.label('КАК СОХРАНИТЬ', 84, 320, 76, ink.text, a8, 800, 3, 'left');
      this.label('ОПОРУ?', 84, 404, 76, ink.text, a8, 800, 3, 'left');
      const b = a8 * ramp(t, CUE.ankorazh - 0.2, CUE.ankorazh + 0.4);
      this.label('NEXT · ANCHORAGE · 04/10', 84, 482, 34, ink.blue, b, 800, 5, 'left');
      { const xx = this.ctx; xx.save(); xx.translate(84 - 181, 0); this.bar(506, 4, b, t); xx.restore(); }
    }
  }

  // ---------- 3D-anchored overlay elements -----------------------------------------------------------------------
  act(I, n, a, scale = 1, w = 9) {   // activation vector: distal, from the occlusal centre of the crown
    if (a <= 0.01) return; const p = this.P[n].cusp.clone().add(I.teeth[n].position), d = this.DIST[n];
    this.arrow(this.wp(I, p.clone().addScaledVector(d, 0.6)), this.wp(I, p.clone().addScaledVector(d, 0.6 + ARROW_MM * scale)), this.ink.blue, w, a, 22);
  }
  react(I, from, dir, a, scale = 1, w = 9, col) {   // reaction / risk vector (red), tail at `from`
    if (a <= 0.01) return;
    this.arrow(this.wp(I, from.clone().addScaledVector(dir, 0.5)), this.wp(I, from.clone().addScaledVector(dir, 0.5 + ARROW_MM * scale)), col || this.ink.red, w, a, 22);
  }
  num(I, n, a, off = 7.5, col) { if (a <= 0.01) return; const p = this.wp(I, this.P[n].cusp.clone().add(I.teeth[n].position).addScaledVector(this.P[n].buccal, off)); this.label(String(n), p.x, p.y + 9, 26, col || this.ink.sub, a, 700, 0); }
  incMid(I) { return this.P[11].cusp.clone().add(this.P[21].cusp).multiplyScalar(0.5).add(I.teeth[11].position); }

  overlay(t) {
    const ink = this.ink, [I, J] = this.I;
    if (t < SC.s2) {                                   // S01
      BUCC.forEach((n, i) => this.act(I, n, win(t, 0.4 + (i % 5) * 0.32, SC.s2, 0.25, 0.4) * ramp(t, 3.4, 4.4), 0.8, 8));
      const ra = win(t, 2.3, SC.s2, 0.35, 0.4) * ramp(t, 3.6, 4.4);
      this.react(I, this.incMid(I), V3(0, 0, 1), ra, 0.9, 10);
      const m = this.wp(I, this.incMid(I).add(V3(0, 0, 6.5)));
      this.chip('опора?', { x: m.x + 170, y: m.y + 75 }, null, ra * ramp(t, 4.4, 4.8), { size: 28, color: ink.red });
      this.caption('схема · одновременная активация многих зубов · ILLUSTRATIVE', win(t, 4.6, SC.s2, 0.4, 0.3), 700);
    } else if (t < SC.s2b) {                           // S02: staging = distribution between aligners
      const st = 36 * ramp(t, SC.s2 + 0.6, SC.s2b - 0.3);
      [7, 6, 5, 4, 3].forEach((k, i) => { const f = this.frac(st, i, 6), a = f > 0 && f < 1 ? 1 : 0; this.act(I, 10 + k, a, 0.7, 8); this.act(I, 20 + k, a, 0.7, 8); });
      const a = win(t, SC.s2 + 0.3, SC.s2b, 0.3, 0.3);
      this.label(`ЭТАП ${Math.max(1, Math.ceil(st))}`, 495, 420, 44, ink.text, a, 800, 3);
      this.label('каждая капа — следующий шаг плана', 495, 470, 26, ink.sub, a, 600, 1);
      this.caption('схема · цифровой план · 12 этапов на зуб (условно)', a);
    } else if (t < SC.s3) {                            // S02b: A vs B
      const a = win(t, SC.s2b + 0.2, SC.s3, 0.35, 0.3), ka = ramp(t, SC.s2b + 0.4, SC.s2b + 1.0);
      const ca = this.wp(I, V3(0, this.P[11].cusp.y, this.P[11].cusp.z + 8)), cb = this.wp(J, V3(0, this.P[11].cusp.y, this.P[11].cusp.z + 8));
      this.label('A · ОДНОВРЕМЕННО', ca.x, 300, 30, ink.text, a, 800, 1.5); this.label('B · ПОСЛЕДОВАТЕЛЬНО', cb.x, 300, 30, ink.text, a, 800, 1.5);
      for (const n of [17, 16, 15, 14, 27, 26, 25, 24]) this.act(I, n, a * ka, 0.8, 8);
      for (const n of [17, 27]) this.act(J, n, a * ka, 0.8, 8);
      const ra = a * ramp(t, CUE.kakie, CUE.kakie + 0.5);
      this.react(I, this.incMid(I), V3(0, 0, 1), ra, 1.2, 11);
      for (const n of [16, 15, 14, 13, 12, 11, 21, 22, 23, 24, 25, 26]) this.react(J, this.P[n].cusp.clone(), this.DIST[n] ? this.DIST[n].clone().negate() : V3(0, 0, 1), ra * 0.85, 0.32, 5);
      this.chip('возможна протрузия /\nмезиальное смещение', { x: ca.x, y: 1150 }, null, ra * ramp(t, CUE.kakie + 0.4, CUE.kakie + 0.8), { size: 23, color: ink.red });
      this.chip('реакция распределена\nна бо́льшую опору', { x: cb.x, y: 1150 }, null, ra * ramp(t, CUE.kakie + 0.6, CUE.kakie + 1.0), { size: 23, color: ink.orange });
      this.chip('синий — активные · оранжевый — опора', { x: 540, y: 1250 }, null, a * ramp(t, SC.s2b + 1.0, SC.s2b + 1.4), { size: 22 });
      this.caption('схема · при равной активации каждого зуба · направления, не величины\nодновременное перемещение не всегда ошибка · побочные эффекты не неизбежны', a);
    } else if (t < SC.s4 + 1.1) {                      // S03
      const slots = [CUE.sedmye - 0.9, CUE.shestye - 0.05, CUE.premol - 0.02, CUE.premol + 0.25, CUE.klyki - 0.05], ends = [CUE.shestye, CUE.premol, CUE.klyki - 0.1, CUE.klyki + 0.15, CUE.klyki + 0.8];
      const ra = win(t, PLAY.retr[0] - 0.1, SC.s4 + 1.1, 0.25, 0.3);
      [7, 6, 5, 4, 3].forEach((k, i) => { const a = win(t, slots[i] - 0.1, ends[i], 0.15, 0.25);
        for (const q of [1, 2]) { this.act(I, q * 10 + k, a, 0.8, 9); this.num(I, q * 10 + k, Math.max(0.55 * ramp(t, SC.s3, SC.s3 + 0.5), a), 7.5, a > 0.5 ? ink.blue : undefined); } });
      const ga = win(t, SC.s3 + 0.5, SC.s4 + 1.1, 0.4, 0.3);
      this.chip('цифровой план · полупрозрачный — конечная позиция', { x: 495, y: 300 }, null, ga * (t < CUE.sedmye - 1.0 ? 1 : 0.0001), { size: 23 });
      { const cur = [7, 6, 5, 4, 3].filter((k, i) => t >= slots[i] && t < ends[i]), la = win(t, CUE.sedmye - 1.0, PLAY.retr[0] + 0.2, 0.3, 0.3);
        const act = t >= PLAY.retr[0] ? '12 · 11 · 21 · 22' : cur.length ? cur.map((k) => `1${k} · 2${k}`).join('  ') : '—';
        this.chip(`АКТИВНЫЕ  ${act}`, { x: 330, y: 300 }, null, Math.max(la, ra), { size: 27, weight: 800, color: ink.blue });
        this.chip('ОПОРА  остальные зубы', { x: 330, y: 380 }, null, la, { size: 27, weight: 800, color: ink.orange });
        this.chip('реакция активных зубов → на опору', { x: 330, y: 452 }, null, la * ramp(t, CUE.sedmye, CUE.sedmye + 0.4), { size: 21 }); }
      if (ra > 0) { const m = this.incMid(I); this.arrow(this.wp(I, m.clone().add(V3(0, 0, 2))), this.wp(I, m.clone().add(V3(0, 0, -2.5))), ink.blue, 10, ra, 24);
        this.chip('затем — ретракция 4 резцов\n(при показаниях)', { x: 495, y: 1180 }, null, ra, { size: 24, color: ink.blue }); }
      this.caption('схема · 12 этапов × 0.25 мм = 3 мм на зуб · один из вариантов CK BIOMECHANICS\nне обязательный протокол · без корней (клинический вид)', win(t, SC.s3 + 0.4, SC.s4 + 1.1, 0.4, 0.3));
    } else if (t < SC.s5 + 0.25) {                     // S04 overlap timeline
      const st = this.tlState(t), a = win(t, SC.s4 + 1.15, SC.s5 + 0.25, 0.35, 0.2);
      [7, 6, 5, 4, 3].forEach((k, i) => { const f = this.frac(st.stage, i, st.gap); this.num(I, 10 + k, a, 8, f > 0 && f < 1 ? ink.blue : undefined); this.act(I, 10 + k, a * (f > 0 && f < 1 ? 1 : 0), 0.7, 8); });
      this.timeline(t, st, a);
      this.caption('условно: 12 этапов на зуб · не число капп\nцифровой план, не достигнутое клиническое перемещение', a);
    } else if (t < SC.s6) {                            // S05 frog staging
      const d = this.geo.frog.stage_mm_display;
      const A0 = CUE.poocheredno - 0.2, B0 = CUE.gruppy - 0.1, inA = t >= A0 && t < B0, inB = t >= B0;
      for (const n of [32, 42, 31, 41, 33, 43]) { const p = this.tp(I, n, 'cusp'); this.label(String(n), p.x, p.y - 58, 28, (inA && n % 10 === 2) || (inB && n % 10 === 1) ? ink.blue : ink.sub, win(t, SC.s5 + 0.4, SC.s6, 0.3, 0.3), 700, 0); }
      const arr = (n, a) => { if (a <= 0.01) return; const c = this.P[n].cusp.clone().add(I.teeth[n].position), ap = this.P[n].apical;
        this.arrow(this.wp(I, c.clone().addScaledVector(ap, -7.5)), this.wp(I, c.clone().addScaledVector(ap, -2.2)), ink.blue, 10, a, 24); };
      for (const n of [32, 42]) arr(n, win(t, A0, B0 + 0.2, 0.2, 0.3));
      for (const n of [31, 41]) arr(n, win(t, B0, SC.s6, 0.2, 0.3));
      this.chip(inB ? 'этап B · интрузия 31 и 41' : 'этап A · интрузия 32 и 42', { x: 495, y: 360 }, null, win(t, A0, SC.s6, 0.25, 0.3), { size: 28, color: ink.blue });
      this.chip(inB ? 'опора: 32, 42, клыки…' : 'опора: 31, 41, клыки…', { x: 495, y: 1190 }, null, win(t, A0 + 0.3, SC.s6, 0.25, 0.3), { size: 24, color: ink.orange });
      this.chip('ПОПЕРЕМЕННАЯ АКТИВАЦИЯ', { x: 495, y: 440 }, null, win(t, CUE.frog, SC.s6, 0.3, 0.3), { size: 28, weight: 800 });
      this.caption(t < CUE.frog ? `схема · один этап ×3 (${d} мм) · направление — апикально · ILLUSTRATIVE` : 'FEM STUDY · 2025 (Felix et al.): латеральные → центральные · не клинический результат\nконсенсус Wang 2025 (рис. 8): резцы ↔ клыки поочерёдно', win(t, SC.s5 + 0.5, SC.s6, 0.3, 0.3));
    } else if (t < SC.s7) {                            // S06 elastics
      const E = this.geo.elastic, aa = win(t, SC.s6 + 0.2, SC.s7, 0.3, 0.3);
      for (const n of [17, 16, 15]) this.act(I, n, aa, 0.8, 9);
      const el = ramp(t, CUE.elastiki, CUE.elastiki + 0.5);
      this.react(I, this.incMid(I), V3(0, 0, 1), aa * (1 - 0.6 * el), 1.0, 10);
      this.chip('реакция на передний сегмент', { x: 640, y: 1150 }, null, aa * win(t, SC.s6 + 0.8, CUE.mezhchel, 0.3, 0.3), { size: 23, color: ink.red });
      const vec = (p, u, a, lab, ly) => { if (a <= 0.01) return; const P0 = V3(...p), U = V3(...u).normalize(), s = ARROW_MM * 1.15;
        const tip = P0.clone().addScaledVector(U, s), h = P0.clone().addScaledVector(V3(U.x, 0, U.z), s), v = P0.clone().addScaledVector(V3(0, U.y, 0), s);
        const q0 = this.wp(I, P0), qt = this.wp(I, tip);
        this.glow(q0, ink.blue, 26, a * 0.8); this.arrow(q0, qt, ink.blue, 10, a, 24);
        const c = a * ramp(t, CUE.elastiki + 0.5, CUE.elastiki + 0.9);
        this.dashed(q0, this.wp(I, h), ink.blue, 4, c, [10, 8]); this.dashed(q0, this.wp(I, v), ink.blue, 4, c, [10, 8]);
        this.chip(lab, { x: qt.x, y: ly }, qt, c, { size: 22, color: ink.blue }); };
      { const T = this.foxT(), A = this.foxAnchors(); this.teleport(t, T.in, A.PP); this.teleport(t, T.out, A.OUT, 0.8); }
      const fa = win(t, CUE.elastiki, SC.s7, 0.3, 0.3);
      vec(E.upper, E.dir_on_upper, fa, '13: дистально + экструзия', 360);
      vec(E.lower, E.dir_on_lower, fa, '46: мезиально + экструзия', 1120);
      { const T = this.foxT(), E = this.ER, N = E.P.length, ma = win(t, T.gone + 0.3, CUE.l11 + 0.2, 0.25, 0.3);
        const h13 = this.wp(I, E.P[0]), h46 = this.wp(I, E.P[N - 1]), m13 = t < CUE.vinty - 0.3;
        this.glow(m13 ? h13 : h46, ink.blue, 60, ma * 0.55);
        this.chip(m13 ? 'точка фиксации: кнопка 13
в вырезе капы' : 'точка фиксации: кнопка 46
в вырезе капы', { x: 495, y: 1250 }, m13 ? h13 : h46, ma, { size: 24, color: ink.blue });
        this.chip('кольцо растянуто → натяжение', { x: 495, y: 1340 }, null, ma * ramp(t, T.gone + 0.6, T.gone + 1.0), { size: 22 }); }
      this.chip('или мини-винты — в 04/10', { x: 495, y: 300 }, null, win(t, CUE.vinty, CUE.l11 + 0.2, 0.3, 0.3), { size: 24 });
      const rx = win(t, CUE.l11 + 0.3, SC.s7, 0.3, 0.3);
      this.react(I, this.P[46].crown_c.clone().addScaledVector(this.P[46].buccal, 2), V3(0, 0, 1), rx, 0.9, 9);
      this.react(I, this.P[41].cusp.clone().addScaledVector(this.P[41].apical, 3), V3(0, 0, 1), rx, 0.7, 8);
      this.chip('нижний ряд: мезиально ·\nвозможна протрузия нижних резцов', { x: 495, y: 1240 }, null, rx * ramp(t, CUE.reaktiv - 0.2, CUE.reaktiv + 0.3), { size: 22, color: ink.red });
      this.caption(t < CUE.mezhchel ? 'схема · одновременная дистализация 17–15 · направления, не величины' : 'схема · кнопки на 13 и 46 + вырезы капы (консенсус Wang 2025)\nсила и режим ношения — индивидуально · опора не абсолютна', aa);
    } else if (t < SC.s8) {                            // S07 three questions
      const st = 12 * ramp(t, CUE.q1 + 0.2, CUE.q3 + 1.6), s = QUESTIONS.map((q) => win(t, q.at - 0.1, SC.s8, 0.3, 0.3));
      for (const n of [17, 27]) this.act(I, n, s[0], 0.8, 9);
      for (const n of [16, 26]) if (st > 8) this.act(I, n, s[2], 0.8, 9);
      for (const n of [15, 14, 13, 12, 11, 21, 22, 23, 24, 25].concat(st > 8 ? [] : [16, 26])) this.react(I, this.P[n].cusp.clone().add(I.teeth[n].position), this.DIST[n] ? this.DIST[n].clone().negate() : V3(0, 0, 1), s[1] * 0.85, 0.3, 5, ink.orange);
      const cur = QUESTIONS.findLastIndex((q) => t >= q.at - 0.1);
      QUESTIONS.forEach((q, i) => this.chip(`${q.n}  ${q.text}`, { x: 400, y: 1035 + i * 82 }, null, s[i], { size: 29, weight: 800, color: i === cur ? ink.blue : undefined }));
      if (s[2] > 0.01) this.miniTL(st, s[2]);
    } else {                                           // S08 open loop
      const a = win(t, SC.s8 + 0.4, OUTRO_T0, 0.4, 0.3);
      const E = this.geo.elastic, m = this.wp(I, V3(...E.upper).lerp(V3(...E.lower), 0.5));
      this.chip('Class II эластик · 13 → 46', { x: m.x + 60, y: m.y + 200 }, m, a, { size: 23 });
      this.chip('мини-винты — в следующей части', { x: 495, y: 1200 }, null, a * ramp(t, CUE.elastikov, CUE.elastikov + 0.4), { size: 23 });
    }
  }

  // S04 timeline panel: rows 7..3, bars of 12 stages, playhead; overlap bracket + notes
  timeline(t, st, a) {
    if (a <= 0.01) return; const x = this.ctx, ink = this.ink, X0 = 170, X1 = 930, sc = (X1 - X0) / 60, Y0 = 990, RH = 58;
    x.save(); x.globalAlpha *= a;
    x.fillStyle = 'rgba(4,10,20,0.84)'; x.beginPath(); x.roundRect(X0 - 110, Y0 - 104, X1 - X0 + 150, 5 * RH + 150, 22); x.fill();
    x.strokeStyle = 'rgba(74,163,255,0.35)'; x.lineWidth = 2; x.stroke();
    for (let s = 0; s <= 60; s += 6) { x.strokeStyle = s % 12 ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.16)'; x.beginPath(); x.moveTo(X0 + s * sc, Y0); x.lineTo(X0 + s * sc, Y0 + 5 * RH); x.stroke(); }
    x.restore();
    const head = st.mode === 'seq' ? (t < CUE.neobyaz ? 'БЕЗ ПЕРЕКРЫТИЯ' : 'ПЕРЕКРЫТИЕ ЭТАПОВ') : st.mode === 'o33' ? 'ПЕРЕКРЫТИЕ 33 %' : 'ПЕРЕКРЫТИЕ 50 %';
    this.label(head, X0 - 90, Y0 - 56, 36, st.mode === 'seq' ? ink.text : ink.blue, a, 800, 2, 'left');
    this.label(st.mode === 'seq' ? '12 этапов на зуб' : `следующий зуб — через ${Math.round(st.gap)} этапов`, X1 + 20, Y0 - 56, 25, ink.sub, a, 600, 1, 'right');
    if (st.mode !== 'seq') this.label(`этап ${Math.max(1, Math.ceil(st.stage))}`, X1 + 20, Y0 + 5 * RH + 36, 24, ink.text, a, 700, 1, 'right');
    [7, 6, 5, 4, 3].forEach((k, i) => {
      const y = Y0 + i * RH, s0 = i * st.gap, f = this.frac(st.stage, i, st.gap), x0 = X0 + s0 * sc, w = NST * sc;
      this.label(String(10 + k), X0 - 56, y + 34, 30, f > 0 && f < 1 ? ink.blue : ink.sub, a, 800, 0);
      x.save(); x.globalAlpha *= a; x.strokeStyle = 'rgba(255,255,255,0.45)'; x.lineWidth = 2; x.beginPath(); x.roundRect(x0, y + 8, w, 36, 10); x.stroke();
      x.fillStyle = f >= 1 ? 'rgba(74,163,255,0.55)' : ink.blue; x.beginPath(); x.roundRect(x0, y + 8, Math.max(0.01, w * f), 36, 10); x.fill(); x.restore();
    });
    if (st.mode !== 'seq' || t >= CUE.neobyaz + 0.5) {   // overlap of rows 1–2 (orange outline) + note
      const ov = NST - st.gap, xs = X0 + st.gap * sc, ys = Y0 + 2, al = a * (st.mode === 'seq' ? ramp(t, CUE.neobyaz + 0.5, CUE.neobyaz + 0.9) : 1);
      x.save(); x.globalAlpha *= al; x.strokeStyle = ink.orange; x.lineWidth = 3; x.setLineDash([7, 6]); x.beginPath(); x.roundRect(xs, ys, ov * sc, RH * 2 - 4, 8); x.stroke(); x.restore();
      this.label(`${Math.round(ov)} из 12`, xs + ov * sc / 2, ys - 8, 26, ink.orange, al, 800, 1);
      if (st.mode !== 'seq') { const pc = st.mode === 'o33' ? '33 %' : '50 %', bx = X1 - 80, by = Y0 + 5 * RH + 10;
        x.save(); x.globalAlpha *= al; x.fillStyle = ink.orange; x.beginPath(); x.roundRect(X0 - 90, by, 170, 50, 25); x.fill(); x.restore();
        this.label(pc, X0 - 5, by + 37, 34, '#10161f', al, 800, 1); }
    }
    if (st.mode !== 'seq') {   // playhead
      const px = X0 + st.stage * sc;
      x.save(); x.globalAlpha *= a; x.strokeStyle = '#ffffff'; x.lineWidth = 3; x.beginPath(); x.moveTo(px, Y0 - 6); x.lineTo(px, Y0 + 5 * RH); x.stroke(); x.restore();
    }
    const n33 = st.mode === 'o33' ? a * ramp(t, CUE.tridtsat, CUE.tridtsat + 0.4) : 0, n50 = st.mode === 'o50' ? a * ramp(t, CUE.pyatdesyat, CUE.pyatdesyat + 0.4) : 0;
    this.chip('17 прошёл ≈ 67 % цифрового плана, когда стартует 16\n33 % — один из вариантов CK BIOMECHANICS', { x: 495, y: 820 }, null, n33, { size: 22 });
    this.chip('17 на половине плана, когда стартует 16\n50 % — V-pattern (консенсус Wang 2025)', { x: 495, y: 820 }, null, n50, { size: 22 });
  }
  miniTL(st, a) {   // S07: two rows (17, 16), 33 % — when does the next tooth join?
    const x = this.ctx, ink = this.ink, X0 = 250, sc = 30, Y0 = 1295;
    [[17, 0], [16, 8]].forEach(([n, s0], i) => {
      const f = clamp01((st - s0) / NST), y = Y0 + i * 34;
      this.label(String(n), X0 - 40, y + 20, 22, f > 0 && f < 1 ? ink.blue : ink.sub, a, 700, 0);
      x.save(); x.globalAlpha *= a; x.strokeStyle = 'rgba(255,255,255,0.35)'; x.lineWidth = 2; x.beginPath(); x.roundRect(X0 + s0 * sc / 2, y + 4, NST * sc / 2, 20, 6); x.stroke();
      x.fillStyle = ink.blue; x.beginPath(); x.roundRect(X0 + s0 * sc / 2, y + 4, Math.max(0.01, NST * sc / 2 * f), 20, 6); x.fill(); x.restore();
    });
    const px = X0 + st * sc / 2; x.save(); x.globalAlpha *= a; x.strokeStyle = '#fff'; x.lineWidth = 3; x.beginPath(); x.moveTo(px, Y0); x.lineTo(px, Y0 + 66); x.stroke(); x.restore();
  }

  // ---------- cover (1080×1920) -------------------------------------------------------------------------------------
  renderCover() {
    const x = this.ctx, [I, J] = this.I; this.pearl = false; this.ink = INK.g; this.viewDY = 40;
    this.resetInst(I); this.resetInst(J); J.group.visible = false; this.jaw(I, true, false); this.alOp(I, 0.3, 0); this.elastic.visible = false;
    [7, 6, 5, 4, 3].forEach((k, i) => { for (const q of [1, 2]) { const n = q * 10 + k; this.setOff(I, n, this.distOff(n, clamp01(1 - i * 0.33))); this.tint(I, n, '#2f7fe0', 0.95 - i * 0.16); } });
    const U = [11, 21, 16, 26].reduce((s, n) => s.add(this.P[n].crown_c), V3(0, 0, 0)).multiplyScalar(0.25).toArray();
    this.viewDY = -60; this.setCam(orbit(0, U, 30, -62, 262, 30, [0, 0, 1])); this.scene.background = this.bg.g; this.renderer.render(this.scene, this.camera);
    x.clearRect(0, 0, W, H); x.drawImage(this.renderer.domElement, 0, 0, W, H);
    const g = x.createLinearGradient(0, 0, 0, 760); g.addColorStop(0, 'rgba(2,6,13,0.94)'); g.addColorStop(0.7, 'rgba(2,6,13,0.6)'); g.addColorStop(1, 'rgba(2,6,13,0)');
    x.fillStyle = g; x.fillRect(0, 0, W, 760);
    this.drawTop(1);
    this.label('STAGING', 84, 330, 124, INK.g.blue, 1, 800, 8, 'left');
    x.save(); x.fillStyle = INK.g.blue; x.fillRect(84, 362, 160, 9); x.restore();
    this.label('В КАКОЙ', 84, 450, 80, INK.g.text, 1, 800, 3, 'left');
    this.label('ПОСЛЕДОВАТЕЛЬНОСТИ?', 84, 536, fitFontPx(x, 'ПОСЛЕДОВАТЕЛЬНОСТИ?', 80, (q) => `800 ${q}px ${F}`, 3, 900), INK.g.text, 1, 800, 3, 'left');
    BUCC.forEach((n, i) => this.act(I, n, 1 - (i % 5) * 0.15, 0.8, 9));
    const st = { stage: 20, gap: 8, mode: 'o33' }, X0 = 330, sc = 12, Y0 = 1400;
    x.save(); x.fillStyle = 'rgba(4,10,20,0.8)'; x.beginPath(); x.roundRect(X0 - 80, Y0 - 70, 690, 260, 22); x.fill(); x.restore();
    this.label('ПЕРЕКРЫТИЕ 33 % · 50 %', X0 - 50, Y0 - 22, 30, INK.g.orange, 1, 800, 2, 'left');
    [7, 6, 5, 4, 3].forEach((k, i) => { const f = this.frac(st.stage, i, st.gap), y = Y0 + i * 34;
      this.label(String(10 + k), X0 - 40, y + 21, 22, INK.g.sub, 1, 700, 0);
      x.save(); x.strokeStyle = 'rgba(255,255,255,0.4)'; x.lineWidth = 2; x.beginPath(); x.roundRect(X0 + i * 8 * sc, y + 4, NST * sc, 22, 6); x.stroke();
      x.fillStyle = INK.g.blue; x.beginPath(); x.roundRect(X0 + i * 8 * sc, y + 4, Math.max(0.01, NST * sc * f), 22, 6); x.fill(); x.restore(); });
    this.label('схема', 540, 1625, 22, INK.g.sub, 1, 600, 2);
    this.label('ALIGNER SCIENCE · 03/10', 540, 1690, 40, INK.g.text, 1, 700, 6);
    { const sx = this.ctx; sx.save(); sx.translate(45, 0); this.bar(1722, 3, 1); sx.restore(); }
    return this.grab('image/jpeg', 0.95);
  }

  grab(mime = 'image/jpeg', q = 0.92) { return this.out.toDataURL(mime, q); }
}
