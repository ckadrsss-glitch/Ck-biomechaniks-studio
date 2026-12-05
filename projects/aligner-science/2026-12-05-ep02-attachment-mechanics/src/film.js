// ALIGNER SCIENCE · 02/10 — «Как выбрать аттачмент». Deterministic Three.js film (window.CK).
// Two 3D stages: ARCH (Dental Scope dentition, attachments on 11/12/13, ghosts of the planned 12/13, whole-arch aligner)
// and LAB (legacy teeth 11/12/13 with attachment + planned single-tooth shell with its pocket). 2D overlay = sections,
// contact zones, force vectors, moments, chips and kinetic type, all projected from 3D.
// Geometry + statics: scripts/ep02_geometry.py, scripts/ep02_lab_xf.py -> /outputs/ep02/assets (ILLUSTRATIVE geometry;
// contact force DIRECTIONS and moment SIGNS = STATICS per unit force; no FEM, no pressure, no numbers, no CR).
// Science: docs/scientific_review.md, docs/evidence.md.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { BRAND, backgroundCanvas, drawOutro } from '/legacy/ck-biomechanics-3d/ck-core/web/brand.js';
import { TOP } from '/legacy/ck-biomechanics-3d/ck-core/web/caption.js';
import { keywordState, fitFontPx } from '/legacy/ck-biomechanics-3d/ck-core/web/kinetic.js';
import { DURATION, FPS, OUTRO_T0, KEYWORDS, STEPS, CUE, SC, BEAT, clamp01, smooth, easeInOut, easeOut, lerp, ramp, win } from './timeline.js';

const W = BRAND.width, H = BRAND.height, F = 'Montserrat, sans-serif';
const A = '/outputs/ep02/assets/';
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const D2R = Math.PI / 180;
const INK = {   // legacy semantics; blue roles brighter on graphite (config/brand.json on_graphite)
  g: { text: '#ffffff', sub: 'rgba(235,242,255,0.78)', blue: '#4AA3FF', red: '#E56B52', orange: '#FF9A3C', chip: 'rgba(6,16,31,0.74)', chipLine: 'rgba(255,255,255,0.28)', top: '#eef2f7',
    veil: 'rgba(7,12,22,', tooth: 'rgba(236,226,210,0.92)', toothLine: 'rgba(255,255,255,0.55)', shell: 'rgba(170,205,245,0.30)', shellLine: 'rgba(214,232,255,0.95)', att: '#f7fbff', attLine: '#4AA3FF' },
  p: { text: '#151b26', sub: 'rgba(21,27,38,0.72)', blue: '#2478C7', red: '#D4553C', orange: '#E07A1F', chip: 'rgba(255,255,255,0.80)', chipLine: 'rgba(21,27,38,0.25)', top: '#151b26',
    veil: 'rgba(232,230,225,', tooth: 'rgba(250,244,234,0.97)', toothLine: 'rgba(21,27,38,0.55)', shell: 'rgba(36,120,199,0.16)', shellLine: 'rgba(36,120,199,0.95)', att: '#ffffff', attLine: '#2478C7' },
};
const LAB_CASES = ['ret_none', 'ret_h', 'sel_v', 'sel_b', 'ext12', 'rot13', 'bev_g', 'bev_o', 'same_ext', 'same_int'];
const UNIT_MM = 4.2;   // on-screen length of a unit contact force (same scale for every compared vector; no magnitudes)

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
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.localClippingEnabled = true;
    const pm = new THREE.PMREMGenerator(r); this.env = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    const tex = (c) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
    this.bg = { g: tex(backgroundCanvas()), p: tex(pearlCanvas()) };
    this.camera = new THREE.PerspectiveCamera(30, W / H, 2, 3000);
    const L = new GLTFLoader();
    const [geo, xf, arch, aligner, ...labs] = await Promise.all([
      fetch(A + 'geometry.json').then((x) => x.json()), fetch(A + 'lab_xf.json').then((x) => x.json()),
      L.loadAsync(A + 'arch.glb'), L.loadAsync(A + 'aligner.glb'), ...LAB_CASES.map((c) => L.loadAsync(A + `lab_${c}.glb`)),
    ]);
    this.geo = geo; this.xf = xf;
    const byName = (g) => { const o = {}; g.scene.traverse((m) => { if (m.isMesh) { m.geometry.computeVertexNormals(); o[m.name] = m; } }); return o; };
    this.M = { ...byName(arch), ...byName(aligner) };
    this.buildArch();
    this.buildLab(Object.fromEntries(LAB_CASES.map((c, i) => [c, byName(labs[i])])));
    // Cyrillic sample text: the Cyrillic Montserrat face has its own unicode-range and is fetched only when asked for
    const CY = 'КАК ВЫБРАТЬ АТТАЧМЕНТ? абвгдежзийклмнопрстуфхцчшщъыьэюя ABC 0123';
    await Promise.all([...[600, 700, 800].map((w) => document.fonts.load(`${w} 60px Montserrat`, CY)), document.fonts.load('500 28px Inter', 'CK BIOMECHANICS')]);
    await document.fonts.ready;
    if (!document.fonts.check('800 60px Montserrat', 'Ж')) throw new Error('Montserrat Cyrillic not loaded');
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
  lights(S, k = 2.4) {
    const key = new THREE.DirectionalLight('#fff6ec', k); key.position.set(-40, 60, 90); key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048); Object.assign(key.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45, near: 10, far: 300 });
    key.shadow.bias = -0.0004; key.shadow.radius = 4;
    const rim = new THREE.DirectionalLight('#8fc0ff', 1.6); rim.position.set(50, 30, -80);
    const fill = new THREE.DirectionalLight('#ffffff', 0.6); fill.position.set(60, -30, 60);
    const under = new THREE.DirectionalLight('#ffffff', 0.5); under.position.set(0, -90, 20);   // occlusal views
    S.add(key, rim, fill, under, new THREE.HemisphereLight('#ffffff', '#1b2a44', 0.35));
  }

  // ---------- ARCH ----------------------------------------------------------------------------------------------
  buildArch() {
    const S = this.arch = new THREE.Scene(); S.environment = this.env;
    const M = this.M, upper = new THREE.Group(), lower = new THREE.Group(); S.add(upper, lower);
    const en = this.enamel(), enL = this.enamel('#ece2d2');
    this.gU = this.gingiva(1); this.gL = this.gingiva(-1);
    for (const [k, m] of Object.entries(M)) {
      if (/^tooth_[12]\d$/.test(k) || /^root_plug_[12]/.test(k)) { m.material = /^root/.test(k) ? this.gU : en; upper.add(m); }
      else if (/^tooth_[34]\d$/.test(k) || /^root_plug_[34]/.test(k)) { m.material = /^root/.test(k) ? this.gL : enL; lower.add(m); }
      m.castShadow = m.receiveShadow = true;
    }
    M.gingiva_upper.material = this.gU; upper.add(M.gingiva_upper);
    M.gingiva_lower.material = this.gL; lower.add(M.gingiva_lower);
    const yb = (m) => { m.geometry.computeBoundingBox(); return m.geometry.boundingBox; };
    const bu = yb(M.gingiva_upper), bl = yb(M.gingiva_lower);
    this.gU.userData.u.uFade.value.set(bu.max.y - 7.5, bu.max.y - 2.0);
    lower.position.set(0, -9.5, -1.2);
    const lo = -(bl.min.y + lower.position.y);
    this.gL.userData.u.uFade.value.set(lo - 7.5, lo - 2.0);
    for (const [g, sign] of [[upper, 1], [lower, -1]]) {   // faded root plugs never write depth (lesson 47)
      const src = sign > 0 ? this.gU : this.gL, pm = this.gingiva(sign);
      pm.userData.u = { ...pm.userData.u, uFade: { value: src.userData.u.uFade.value.clone().subScalar(4.5) }, uOpacity: src.userData.u.uOpacity };
      pm.depthWrite = false;
      for (const m of g.children) if (/^root_plug/.test(m.name)) m.material = pm;
    }
    this.lower = lower;
    // attachments (actual) and ghosts (planned 12 / 13)
    this.attA = {};
    for (const n of [11, 12, 13]) { const m = M[`att_${n}`]; m.material = this.composite(); m.castShadow = true; upper.add(m); this.attA[n] = m; }
    this.ghostA = {};
    for (const n of [12, 13]) { const m = M[`ghost_${n}`]; m.material = this.ghostMat(); m.renderOrder = 4; upper.add(m); this.ghostA[n] = m; }
    // aligner: planned shape with the fit (seated on the actual teeth) as a morph target
    const al = M.aligner_plan, fit = M.aligner_fit;
    al.geometry.morphAttributes.position = [fit.geometry.attributes.position];
    al.geometry.morphAttributes.normal = [fit.geometry.attributes.normal];
    al.updateMorphTargets(); al.morphTargetInfluences[0] = 1; fit.visible = false;
    al.material = this.polymer(); al.castShadow = false; al.renderOrder = 5;
    const alG = new THREE.Group(); alG.add(al); upper.add(alG); this.alG = alG; this.al = al;
    this.lights(S);
    const T = this.geo.arch.teeth, P = {};
    for (const [n, d] of Object.entries(T)) P[n] = Object.fromEntries(Object.entries(d).map(([k, v]) => [k, V3(...v)]));
    this.P = P;
  }

  // ---------- LAB -----------------------------------------------------------------------------------------------
  buildLab(meshes) {
    const S = this.lab = new THREE.Scene(); S.environment = this.env;
    this.L = {};
    for (const c of LAB_CASES) {
      const m = meshes[c], res = this.geo.lab[c], x = this.xf[c];
      const root = new THREE.Group(); root.matrixAutoUpdate = false; S.add(root);
      const cej = res.cej_y;
      const crownOnly = ['ret_none', 'ret_h', 'sel_v', 'sel_b'].includes(c);
      const tooth = m.tooth; tooth.material = crownOnly ? this.fadeAbove(this.enamel(), cej - 0.25, cej + 0.35) : this.enamel(); tooth.castShadow = true; root.add(tooth);
      const shellG = new THREE.Group(); shellG.matrixAutoUpdate = false; root.add(shellG);
      m.shell.material = this.polymer(); m.shell.renderOrder = 5; shellG.add(m.shell);
      const L = { c, res, x, root, tooth, shellG, shell: m.shell, cej, crownOnly, pos: V3(0, 0, 0) };
      if (m.att) { m.att.material = this.composite(); m.att.castShadow = true; root.add(m.att); L.att = m.att; }
      if (m.att_planned) m.att_planned.visible = false;                 // the pocket is part of the shell
      if (m.ghost) m.ghost.visible = false;                             // planned tooth = dashed outline in the overlay
      if (m.working) {
        m.working.material = new THREE.MeshBasicMaterial({ color: INK.g.blue, transparent: true, opacity: 0, depthWrite: false, toneMapped: false,
          polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, side: THREE.DoubleSide });
        m.working.renderOrder = 6; root.add(m.working); L.working = m.working;
      }
      root.visible = false; this.L[c] = L;
    }
    this.lights(S, 2.2);
  }
  placeLab(L, x, y, z) {   // tooth frame (+X distal, +Y apex, +Z labial) -> world: mirrored in X so the tooth reads as an
    L.pos.set(x, y, z);    // upper RIGHT tooth seen from the front (distal to the viewer's left); Three flips the winding
    L.root.matrix.makeTranslation(x, y, z).multiply(new THREE.Matrix4().makeScale(-1, 1, 1));
    L.root.matrixWorldNeedsUpdate = true; L.root.visible = true;
  }
  activate(L, k, liftY = 0) {   // planned shell: k = 0 sits on the actual tooth (passive), k = 1 planned position (activated)
    const m = new THREE.Matrix4().makeTranslation(0, liftY, 0), x = L.x;
    if (x.axis && x.angle_deg > 0.5) m.multiply(new THREE.Matrix4().makeRotationAxis(V3(...x.axis), x.angle_deg * D2R * (k - 1)));
    else m.multiply(new THREE.Matrix4().makeTranslation(...x.translation.map((v) => v * (k - 1))));
    L.shellG.matrix.copy(m); L.shellG.matrixWorldNeedsUpdate = true; L.k = k; L.lift = liftY;
  }
  labPt(L, v, shell = false) {   // tooth-frame point -> screen
    const p = Array.isArray(v) ? V3(...v) : v.clone();
    if (shell) p.applyMatrix4(L.shellG.matrix);
    return this.proj(p.applyMatrix4(L.root.matrix));
  }
  proj(v) {
    const p = v.clone().project(this.camera);
    return { x: (p.x * 0.5 + 0.5) * W, y: (-p.y * 0.5 + 0.5) * H, z: p.z };
  }

  // ---------- shot list -----------------------------------------------------------------------------------------
  shot(t) {
    if (t < SC.s2) return 'arch';
    if (t < SC.s4) return 'lab';
    if (t < BEAT.s4lab) return 'arch';
    if (t < SC.s5) return 'lab';
    if (t < BEAT.s5lab) return 'arch';
    if (t < SC.s8) return 'lab';
    return 'arch';
  }
  archCam(t) {
    const P = this.P, c12 = P[12].crown_c.toArray(), c13 = P[13].crown_c.toArray();
    const seg = P[12].crown_c.clone().lerp(P[11].crown_c, 0.35).toArray();
    const mid = [-4, 3.5, 1.5];
    let keys;
    if (t < SC.s2) keys = [orbit(0, c12, 34, -8, 44), orbit(2.4, c12, 38, -7, 50), orbit(CUE.vybirat, seg, 30, -5, 96), orbit(SC.s2, seg, 20, -4, 104)];
    else if (t < BEAT.s4lab) keys = [orbit(SC.s4, seg, 14, -5, 112), orbit(BEAT.s4lab, c12, 24, -6, 80)];
    else if (t < BEAT.s5lab) keys = [orbit(SC.s5, c13, 34, -4, 62), orbit(SC.s5 + 0.5, c13, 34, -6, 60), orbit(BEAT.s5lab, c13, 30, -72, 58)];
    else if (t < SC.s9) keys = [orbit(SC.s8, c12, 32, -8, 72), orbit(CUE.formu, c12, 26, -7, 62), orbit(SC.s9, c12, 22, -6, 66)];
    else keys = [orbit(SC.s9, c12, 22, -6, 66), orbit(SC.s9 + 1.4, mid, 16, -9, 104), orbit(CUE.kappami, mid, 8, -13, 120), orbit(SC.end, mid, 2, -15, 128)];
    return camAt(keys, t);
  }
  labCam(t) {
    let keys;
    const q = [0, 5, 2];
    if (t < SC.s3) keys = [orbit(SC.s2, q, 12, -10, 98), orbit(CUE.peredavat, q, 8, -8, 94), orbit(SC.s3, q, 5, -6, 92)];
    else if (t < SC.s4) keys = [orbit(SC.s3, [0, 4.6, 2.5], 34, -12, 118), orbit(SC.s4, [0, 4.6, 2.5], 26, -10, 108)];
    else if (t < SC.s5) keys = [orbit(BEAT.s4lab, [0, 9.5, 2], 16, -8, 94), orbit(CUE.poverkh - 0.6, [0, 9.5, 2], 26, -8, 92), orbit(CUE.poverkh + 0.6, [0, 10.5, 1.8], 90, -2, 94), orbit(SC.s5, [0, 10.6, 1.8], 90, -2, 88)];   // full tooth in frame
    else if (t < SC.s6) {
      const y = this.geo.lab.rot13.att_site.point[1];
      keys = [orbit(BEAT.s5lab, [0, y, 1.5], 0, -40, 66), orbit(BEAT.s5lab + 1.0, [0, y, 1.2], 0, -89.5, 60, 30, [0, 0, 1]),
        orbit(SC.s6, [0, y, 1.2], 0, -89.5, 54, 30, [0, 0, 1])];
    } else keys = [orbit(t < SC.s7 ? SC.s6 : SC.s7, [0, 8, 1.2], 90, -4, 134), orbit(t < SC.s7 ? SC.s7 : SC.s8, [0, 8.2, 1.2], 90, -3, 126)];
    return camAt(keys, t);
  }
  setCam(k) {
    this.camera.setViewOffset(W, H, this.viewDX || 0, this.viewDY || 0, W, H);
    this.camera.position.set(...k.p); this.camera.up.set(...(k.u || [0, 1, 0])).normalize();
    this.camera.lookAt(...k.q); this.camera.fov = k.f; this.camera.updateProjectionMatrix();
  }

  // ---------- render --------------------------------------------------------------------------------------------
  renderFrame(i) { this.renderTime(i / FPS); }
  renderTime(t) {
    t = Math.min(Math.max(t, 0), DURATION - 1e-6);
    const which = this.shot(t), x = this.ctx;
    this.pearl = t >= SC.s6 && t < SC.s8;
    this.ink = this.pearl ? INK.p : INK.g;
    if (which === 'arch') { this.viewDX = 0; this.viewDY = t >= SC.s8 ? 120 + 260 * (1 - smooth((t - SC.s9) / 1.2)) : 120; this.updateArch(t); this.setCam(this.archCam(t)); this.arch.background = this.bg.g; this.renderer.render(this.arch, this.camera); }
    else { this.viewDX = 0; this.viewDY = 90; this.updateLab(t); this.setCam(this.labCam(t)); this.lab.background = this.pearl ? this.bg.p : this.bg.g; this.renderer.render(this.lab, this.camera); }
    x.clearRect(0, 0, W, H); x.drawImage(this.renderer.domElement, 0, 0, W, H);
    const fade = 1 - smooth((t - OUTRO_T0) / 0.6);
    x.save(); x.globalAlpha = fade;
    this.bands(t);
    if (which === 'arch') this.overlayArch(t); else this.overlayLab(t);
    this.overlaySeries(t);
    this.drawKeywords(t);
    x.restore();
    this.drawTop(win(t, -1, OUTRO_T0 + 0.9, 0.01, 0.9));
    if (t >= OUTRO_T0 - 0.6) { x.save(); x.globalAlpha = smooth((t - OUTRO_T0 + 0.6) / 0.6); x.drawImage(backgroundCanvas(), 0, 0); x.restore(); drawOutro(x, t - OUTRO_T0); }
  }

  updateArch(t) {
    // aligner: seated (fit) at the start, removed occlusally (S01), back on the teeth for the staging bookend (S09)
    let off = 0, op = 1;
    if (t < SC.s9) { const u = easeInOut((t - 1.5) / 1.9); off = -15 * u; op = 1 - smooth((t - 2.2) / 1.2); }
    else { const u = easeInOut((t - SC.s9 - 0.1) / 1.0); off = -15 * (1 - u); op = smooth((t - SC.s9 - 0.1) / 0.7); }
    this.alG.position.set(0, off, 0); this.al.material.userData.u.uOp.value = op; this.al.visible = op > 0.01;
    this.lower.visible = t < SC.s2;
    // ghosts of the planned 12 (extrusion) and 13 (rotation)
    const g12 = Math.max(t >= SC.s4 && t < BEAT.s4lab ? win(t, SC.s4 + 0.6, BEAT.s4lab + 0.2, 0.5, 0.2) : 0,
      t >= SC.s8 && t < SC.s9 ? win(t, CUE.peremeshchenie - 0.1, SC.s9 + 0.3, 0.5, 0.4) : 0);
    const g13 = t >= SC.s5 && t < BEAT.s5lab ? win(t, SC.s5 + 0.3, BEAT.s5lab + 0.2, 0.5, 0.2) : 0;
    for (const [n, a] of [[12, g12], [13, g13]]) { const m = this.ghostA[n]; m.material.opacity = (n === 13 ? 0.3 : 0.5) * a; m.visible = a > 0.01; }
    // attachment highlight (emissive pulse) on the tooth the scene is about
    const hl = { 11: 0, 12: 0, 13: 0 };
    if (t < SC.s2) for (const n of [11, 12, 13]) hl[n] = 0.35 * win(t, 3.3, 5.2, 0.4, 0.8);
    if (t >= SC.s4 && t < BEAT.s4lab) hl[12] = 0.4 * ramp(t, SC.s4 + 0.8, SC.s4 + 1.4);
    if (t >= SC.s5 && t < BEAT.s5lab) hl[13] = 0.4 * ramp(t, SC.s5 + 0.2, SC.s5 + 0.8);
    if (t >= SC.s8 && t < SC.s9) hl[12] = 0.5 * win(t, CUE.formu - 0.05, SC.s9, 0.3, 0.4);
    if (t >= SC.s9) { const st = this.stageOf(t); for (const n of [11, 12, 13]) hl[n] = n === st ? 0.45 : 0; }
    for (const n of [11, 12, 13]) this.attA[n].material.emissiveIntensity = hl[n];
  }
  stageOf(t) {   // S09 staging example: different teeth active in different stages (schematic order)
    const s = [[SC.s9 + 1.2, 12], [SC.s9 + 2.0, 13], [SC.s9 + 2.8, 11]];
    let n = 0; for (const [at, k] of s) if (t >= at) n = k; return t < OUTRO_T0 - 0.2 ? n : 0;
  }

  updateLab(t) {
    for (const L of Object.values(this.L)) L.root.visible = false;
    const show = (c, x, y, z) => { const L = this.L[c]; this.placeLab(L, x, y, z); return L; };
    const att = (L, a) => { if (L.att) L.att.material.emissiveIntensity = a; };
    const work = (L, a) => { if (L.working) { a = Math.max(a, 0.8 * smooth(((L.k ?? 0) - 0.55) / 0.3) * (1 + 0.15 * Math.sin(t * 6))); L.working.material.opacity = Math.min(a, 0.9); L.working.material.color.set(this.ink.blue); L.working.visible = a > 0.01; } };
    const sh = (L, op) => { L.shell.material.userData.u.uOp.value = op * (this.pearl ? 1.5 : 1); L.shell.material.color.set(this.pearl ? '#9cc2ea' : '#eef5ff'); L.shell.visible = op > 0.01; };
    this.labSet = [];
    if (t < SC.s3) {                                  // S02 retention vs active mechanics
      const a = show('ret_none', -7.2, 0, 0), b = show('ret_h', 7.2, 0, 0);
      this.activate(a, 0); this.activate(b, 0, -0.75 * easeInOut((t - CUE.peredavat - 0.1) / 0.9));
      sh(a, 1); sh(b, 1); if (b.working) { b.k = smooth((t - CUE.peredavat - 0.1) / 0.9); work(b, 0); } att(b, 0.35 * win(t, CUE.uderzhivat, CUE.peredavat, 0.3, 0.3));
      this.labSet = [a, b];
    } else if (t < SC.s4) {                           // S03 three forms + pockets
      const s = [show('ret_h', -10.5, 0, 0), show('sel_v', 0, 0, 0), show('sel_b', 10.5, 0, 0)];
      s.forEach((L, i) => { this.activate(L, 0); sh(L, 1); att(L, 0.35 * win(t, SC.s3 + 0.35 + i * 0.55, SC.s4, 0.3, 0.3)); });
      this.labSet = s;
    } else if (t < SC.s5) {                           // S04 extrusion of 12, horizontal attachment
      const L = show('ext12', 0, 0, 0);
      this.activate(L, easeInOut((t - CUE.gorizont - 0.7) / 1.0)); sh(L, 1 - 0.55 * ramp(t, BEAT.s4lab + 3.4, BEAT.s4lab + 3.9));
      att(L, 0.4 * win(t, CUE.gorizont, CUE.poverkh, 0.3, 0.4)); work(L, 0.75 * win(t, CUE.poverkh, SC.s5, 0.3, 0.3));
      this.labSet = [L];
    } else if (t < SC.s6) {                           // S05 rotation of 13, vertical attachment
      const L = show('rot13', 0, 0, 0);
      this.activate(L, easeInOut((t - BEAT.s5lab - 0.9) / 1.0)); sh(L, 1);
      att(L, 0.4 * win(t, CUE.vertikal, CUE.vrash, 0.3, 0.4)); work(L, 0.75 * win(t, CUE.vrash - 0.4, SC.s6, 0.3, 0.3));
      this.labSet = [L];
    } else if (t < SC.s7) {                           // S06 beveled, two orientations, same activation
      const s = [show('bev_g', 0, 0, -7.5), show('bev_o', 0, 0, 7.5)];
      s.forEach((L) => { this.activate(L, easeInOut((t - SC.s6 - 0.15) / 0.9)); sh(L, 1); att(L, 0.3 * win(t, CUE.naklon, CUE.rabochey + 0.4, 0.3, 0.3)); work(L, 0.75 * win(t, CUE.rabochey, SC.s7, 0.3, 0.3)); });
      this.labSet = s;
    } else {                                          // S07 same attachment, opposite activation
      const s = [show('same_ext', 0, 0, -7.5), show('same_int', 0, 0, 7.5)];
      s.forEach((L) => { this.activate(L, easeInOut((t - CUE.porazn - 0.1) / 1.0)); sh(L, 1); att(L, 0.4 * win(t, CUE.odinakovye, CUE.porazn, 0.3, 0.3)); work(L, 0.75 * win(t, CUE.aktivirovan, SC.s8, 0.3, 0.3)); });
      this.labSet = s;
    }
  }

  // ---------- 2D overlay helpers ------------------------------------------------------------------------------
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
  caption(text, a) {   // level / schematic note: one or two lines above the keyword row
    if (a <= 0.01) return; const ls = text.split('\n');
    ls.forEach((l, i) => this.label(l, 495, 1372 - (ls.length - 1 - i) * 34, fitFontPx(this.ctx, l, 25, (q) => `600 ${q}px ${F}`, 1.5, 900), this.ink.sub, a, 600, 1.5));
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

  bands(t) {   // graphite bands behind the top type block and the keyword row (type never sits on bright enamel)
    if (this.pearl) return; const x = this.ctx;
    const topA = Math.max(t < SC.s2 ? win(t, 0, SC.s2 + 0.3, 0.3, 0.5) : 0, t >= SC.s8 && t < SC.s9 ? win(t, CUE.peremeshchenie - 0.3, SC.s9, 0.4, 0.4) : 0,
      t >= SC.s9 ? win(t, CUE.kappami - 0.4, OUTRO_T0 + 0.2, 0.5, 0.5) : 0);
    let g = x.createLinearGradient(0, 0, 0, 700); g.addColorStop(0, `rgba(2,6,13,${0.9 * topA})`); g.addColorStop(0.6, `rgba(2,6,13,${0.55 * topA})`); g.addColorStop(1, 'rgba(2,6,13,0)');
    x.fillStyle = g; x.fillRect(0, 0, W, 700);
    let kw = 0; for (const k of KEYWORDS) { const s = keywordState(k, t); if (s) kw = Math.max(kw, s.alpha); }
    if (kw > 0) { x.save(); x.translate(495, 1450); x.scale(1, 0.42); g = x.createRadialGradient(0, 0, 0, 0, 0, 640);
      g.addColorStop(0, `rgba(2,6,13,${0.78 * kw})`); g.addColorStop(0.55, `rgba(2,6,13,${0.5 * kw})`); g.addColorStop(1, 'rgba(2,6,13,0)');
      x.fillStyle = g; x.fillRect(-640, -640, 1280, 1280); x.restore(); }
  }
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
  overlaySeries(t) {
    const ink = this.ink;
    if (t < SC.s2 + 0.4) {   // S01 title (text hook from the first frame) + series identity on "вторая часть"
      const a = win(t, 0.15, SC.s2 + 0.3, 0.35, 0.45), e = easeOut((t - 0.15) / 0.8);
      this.label('КАК ВЫБРАТЬ', 495, 360 - 16 * (1 - e), 96, ink.text, a, 800, 3);
      this.label('АТТАЧМЕНТ?', 495, 470 - 16 * (1 - e), 96, ink.blue, a, 800, 3);
      const b = a * ramp(t, CUE.vtoraya - 0.2, CUE.vtoraya + 0.4);
      this.label('ALIGNER SCIENCE · 02/10', 495, 560, 36, ink.sub, b, 700, 6);
      this.bar(588, 2, b);
    }
    const a9 = t >= SC.s9 ? win(t, CUE.kappami - 0.2, OUTRO_T0 + 0.2, 0.5, 0.5) : 0;
    if (a9 > 0) {
      this.label('NEXT', 495, 360, 40, ink.sub, a9, 700, 10);
      this.label('STAGING', 495, 450, 72, ink.text, a9, 800, 4);
      this.label('03/10', 495, 548, 84, ink.blue, a9, 800, 4);
      this.bar(590, 3, a9, t);
    }
  }

  // ---------- statics drawing helpers (lab) -----------------------------------------------------------------------
  loops(L, key, shell) { return (L.res.section[key] || []).map((lp) => lp.map(([a, b]) => this.labPt(L, this.secPt(L, a, b), shell))); }
  secPt(L, a, b) {
    const s = L.res.section, o = s.plane_origin, [u, v] = s.axes_2d;
    return V3(o[0] + a * u[0] + b * v[0], o[1] + a * u[1] + b * v[1], o[2] + a * u[2] + b * v[2]);
  }
  drawSection(L, a) {   // cut view: tooth, attachment, shell (activated = planned geometry), pocket, planned tooth outline;
    if (a <= 0.01) return; const ink = this.ink;   // drawn offscreen, root faded out above the CEJ (clinical mode)
    if (!this.secC) { this.secC = document.createElement('canvas'); this.secC.width = W; this.secC.height = H; }
    const main = this.ctx, sx = this.secC.getContext('2d'); sx.clearRect(0, 0, W, H); this.ctx = sx;
    for (const p of this.loops(L, 'tooth', false)) this.poly(p, ink.tooth, ink.toothLine, 2.5, a);
    for (const p of this.loops(L, 'planned_tooth', false)) this.poly(p, null, ink.sub, 2.5, a * 0.8 * L.k, [10, 9]);
    for (const p of this.loops(L, 'shell', true)) this.poly(p, ink.shell, ink.shellLine, 2.5, a);
    for (const p of this.loops(L, 'att', false)) this.poly(p, ink.att, ink.attLine, 3, a);
    for (const p of this.loops(L, 'att_planned', true)) this.poly(p, null, ink.blue, 3, a * 0.9, [8, 7]);
    const p0 = this.labPt(L, [0, L.cej + 0.8, 0]), p1 = this.labPt(L, [0, L.cej + 3.8, 0]);
    if (L.crownOnly && Math.hypot(p1.x - p0.x, p1.y - p0.y) > 5) {
      const g = sx.createLinearGradient(p0.x, p0.y, p1.x, p1.y); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,1)');
      sx.save(); sx.globalCompositeOperation = 'destination-out'; sx.fillStyle = g; sx.fillRect(0, 0, W, H); sx.restore();
    }
    this.ctx = main; main.drawImage(this.secC, 0, 0);
  }
  force(L, a, opt = {}) {   // unit contact force on the tooth: head at the contact (the pocket wall pushes the attachment)
    const ct = L.res.contact; if (!ct || a <= 0.01) return null;
    const p = V3(...ct.point), f = V3(...ct.force_dir), s = UNIT_MM * (opt.scale || 1);
    const head = this.labPt(L, p), tail = this.labPt(L, p.clone().addScaledVector(f, -s * easeOut(opt.grow ?? 1)));
    this.glow(head, this.ink.blue, opt.glowR || 46, a * 0.9);
    this.arrow(tail, head, this.ink.blue, 11, a, 34);
    if (opt.comps > 0.01) {   // decomposition (same scale): vertical and horizontal components, dashed, from the tail
      const tp = p.clone().addScaledVector(f, -s);
      const cv = this.labPt(L, tp.clone().add(V3(0, f.y * s, 0))), ch = this.labPt(L, tp.clone().add(V3(f.x * s, 0, f.z * s)));
      this.dashed(tail, cv, this.ink.blue, 5, opt.comps, [12, 9]); this.dashed(cv, head, this.ink.blue, 3, opt.comps * 0.6, [4, 8]);
      this.dashed(tail, ch, this.ink.blue, 5, opt.comps, [12, 9]); this.dashed(ch, head, this.ink.blue, 3, opt.comps * 0.6, [4, 8]);
      return { head, tail, cv, ch };
    }
    return { head, tail };
  }
  moment(L, axisPt, axisDir, sign, a, opt = {}) {   // arc about the long axis; direction from the sign (numerically projected)
    if (a <= 0.01) return; const c = this.labPt(L, axisPt);
    const ref = Math.abs(axisDir.y) > 0.9 ? V3(0, 0, 1) : V3(0, 1, 0), r0 = ref.clone().multiplyScalar(2.2);
    const q0 = this.labPt(L, axisPt.clone().add(r0)), q1 = this.labPt(L, axisPt.clone().add(r0.clone().applyAxisAngle(axisDir, 0.15)));
    const d0 = Math.atan2(q0.y - c.y, q0.x - c.x), d1 = Math.atan2(q1.y - c.y, q1.x - c.x);
    let dd = d1 - d0; if (dd > Math.PI) dd -= 2 * Math.PI; if (dd < -Math.PI) dd += 2 * Math.PI;
    const dir = Math.sign(dd) * Math.sign(sign), r = opt.r || 92, a0 = opt.a0 ?? -2.2;
    this.arc(c, r, a0, a0 + dir * 1.9 * easeOut(opt.grow ?? 1), opt.color || this.ink.blue, opt.w || 8, a);
    return c;
  }

  others(L, a) {   // other shell–crown contacts: only those within 0.8 mm of the section plane (no off-plane dots inside the cut)
    const S = L.res.section, o = S.plane_origin, n = S.plane_normal; let k = 0;
    for (const c of L.res.contacts_crown || []) {
      const d = Math.abs((c.point[0] - o[0]) * n[0] + (c.point[1] - o[1]) * n[1] + (c.point[2] - o[2]) * n[2]);
      if (d < 0.8) { this.dot(this.labPt(L, c.point), this.ink.orange, 7, a); k++; }
    }
    return k;
  }
  attProfile(L, cx, cy, a, sc = 34) {   // inset: sagittal profile of the attachment (real section loop) turned so the
    if (a <= 0.01) return; const lp = (L.res.section.att || [])[0]; if (!lp) return;   // bonding base is vertical; apical up, outward right
    const nn = L.res.att_site.n, th = Math.atan2(nn[1], nn[2]), c = Math.cos(-th), sn = Math.sin(-th);
    const r = lp.map(([u, v]) => [u * c - v * sn, u * sn + v * c]);
    const A0 = Math.min(...r.map((q) => q[0])), A1 = Math.max(...r.map((q) => q[0])), B0 = Math.min(...r.map((q) => q[1])), B1 = Math.max(...r.map((q) => q[1]));
    const P = r.map(([u, v]) => ({ x: cx + (u - (A0 + A1) / 2) * sc, y: cy - (v - (B0 + B1) / 2) * sc }));
    const x = this.ctx, ink = this.ink, xs = cx - (A1 - A0) / 2 * sc;
    x.save(); x.globalAlpha *= a; x.strokeStyle = ink.sub; x.lineWidth = 3; x.beginPath(); const hh = Math.max(52, (B1 - B0) / 2 * sc + 8); x.moveTo(xs, cy - hh); x.lineTo(xs, cy + hh); x.stroke(); x.restore();
    this.poly(P, ink.att, ink.attLine, 3, a);
    this.label('профиль', cx, cy + Math.max(86, (B1 - B0) / 2 * sc + 40), 19, ink.sub, a, 600, 1);
  }
  overlayLab(t) {
    const ink = this.ink, S = this.labSet;
    if (t < SC.s3) {   // S02
      const [a, b] = S;
      const top = (L, txt, al) => { const p = this.labPt(L, [0, L.cej + 1.5, 0]); this.label(txt, p.x, 560, 32, ink.text, al, 700, 2); };
      top(a, 'БЕЗ АТТАЧМЕНТА', win(t, SC.s2 + 0.2, SC.s3, 0.4, 0.3)); top(b, 'С АТТАЧМЕНТОМ', win(t, SC.s2 + 0.5, SC.s3, 0.4, 0.3));
      const ar = win(t, CUE.uderzhivat - 0.1, CUE.peredavat + 0.2, 0.4, 0.4);
      this.chip('ретенция:\nформа коронки', { x: this.labPt(a, [0, 2, 3]).x, y: 1230 }, this.labPt(a, [0.5, 3.0, 2.6]), ar, { size: 26 });
      const site = b.res.att_site.point;
      this.chip('+ поверхность\nаттачмента', { x: this.labPt(b, [0, 2, 3]).x + 30, y: 1230 }, this.labPt(b, site), ar, { size: 26 });
      const act = win(t, CUE.peredavat + 0.6, SC.s3, 0.4, 0.3);
      if (act > 0.01) {   // the same tooth, activated: contact on the attachment = an active surface (same_ext statics)
        const ref = this.L.same_ext; const ct = ref.res.contact, p = V3(...ct.point), f = V3(...ct.force_dir);
        const head = this.labPt(b, p), tail = this.labPt(b, p.clone().addScaledVector(f, -UNIT_MM));
        this.glow(head, ink.blue, 40, act * 0.9); this.arrow(tail, head, ink.blue, 10, act, 30);
        this.chip('активная поверхность', { x: head.x + 40, y: 1230 }, head, act * ramp(t, CUE.sistemu, CUE.sistemu + 0.4), { size: 26, color: ink.blue });
        this.chip('без аттачмента сила\nтоже передаётся — через коронку', { x: this.labPt(a, [0, 2, 3]).x + 20, y: 1060 }, null, act * ramp(t, CUE.sistemu + 0.2, CUE.sistemu + 0.6), { size: 22 });
      }
      this.caption('схема · 11 · ×3 · ILLUSTRATIVE / STATICS', win(t, SC.s2 + 0.4, SC.s3, 0.4, 0.3));
    } else if (t < SC.s4) {   // S03
      const names = ['ГОРИЗОНТАЛЬНЫЙ', 'ВЕРТИКАЛЬНЫЙ', 'СКОШЕННЫЙ'];
      S.forEach((L, i) => {
        const p = this.labPt(L, L.res.att_site.point), a = win(t, SC.s3 + 0.35 + i * 0.55, SC.s4, 0.3, 0.3);
        const lx = Math.min(Math.max(p.x, 190), 800);
        this.label(names[i], lx, 1210, 25, ink.text, a, 800, 1);
        this.attProfile(L, lx, 1065, a);
        this.dashed({ x: p.x, y: 990 }, { x: p.x, y: p.y + 40 }, ink.chipLine, 2, a, [6, 8]);
      });
      this.caption('схема · три формы и их «карманы» в капе', win(t, SC.s3 + 0.4, SC.s4, 0.3, 0.3));
    } else if (t < SC.s5) {   // S04 lab (from BEAT.s4lab)
      const L = S[0], ct = L.res.contact;
      this.chip('горизонтальный:\nдлинная сторона мезиодистально', { x: 540, y: 285 }, this.labPt(L, L.res.att_site.point), win(t, CUE.gorizont + 0.1, CUE.poverkh, 0.3, 0.3), { size: 26 });
      this.chip('капа активирована\n(положение цели ×3)', { x: 540, y: 285 }, this.labPt(L, [0, 1.5, 2.6], true), win(t, CUE.gorizont + 0.9, CUE.poverkh, 0.3, 0.3), { size: 26 });
      const sec = win(t, CUE.poverkh + 0.75, SC.s5 + 0.2, 0.45, 0.2);
      this.veil(sec); this.drawSection(L, sec);
      this.glow(this.labPt(L, ct.point), ink.blue, 40, win(t, CUE.poverkh, SC.s5, 0.3, 0.2) * (0.6 + 0.4 * Math.sin(t * 6)));
      this.chip('рабочая поверхность:\nобращена к десне', { x: 540, y: 285 }, this.labPt(L, ct.point), win(t, CUE.poverkh + 0.2, CUE.ekstruziv - 0.3, 0.3, 0.3), { size: 26, color: ink.blue });
      const fa = win(t, CUE.ekstruziv - 0.25, SC.s5, 0.25, 0.2);
      const r = this.force(L, fa, { grow: ramp(t, CUE.ekstruziv - 0.25, CUE.ekstruziv + 0.3), comps: fa * ramp(t, CUE.ekstruziv + 0.4, CUE.ekstruziv + 0.9) });
      if (r) this.chip('экструзивная\nсоставляющая', { x: 800, y: r.head.y + 260 }, r.cv, fa * ramp(t, CUE.ekstruziv + 0.5, CUE.ekstruziv + 0.9), { size: 24, color: ink.blue });
      const ma = win(t, CUE.ekstruziv + 0.3, SC.s5, 0.3, 0.2);
      this.moment(L, V3(0, ct.point[1], 0), V3(1, 0, 0), L.res.statics.moment_about_axis_point[0], ma * 0.9, { color: ink.red, r: 110, w: 6, a0: 2.2, grow: ramp(t, CUE.ekstruziv + 0.3, CUE.ekstruziv + 0.8) });
      this.chip('возможен доп. момент\n(от силы на аттачменте)', { x: 235, y: 1252 }, null, ma, { size: 22, color: ink.red });
      if (this.others(L, sec * 0.9)) this.chip('другие контакты', { x: 250, y: 1060 }, null, sec * ramp(t, CUE.poverkh + 1.2, CUE.poverkh + 1.6), { size: 22, color: ink.orange });
      this.caption(sec > 0.3 ? 'схема · 12, сагиттальный срез · ×3 · STATICS (направления)\nкорпусная экструзия не гарантирована' : 'схема · 12, вид сбоку · ×3 · ILLUSTRATIVE',
        win(t, BEAT.s4lab + 0.3, SC.s5, 0.3, 0.2));
    } else if (t < SC.s6) {   // S05 lab (from BEAT.s5lab): occlusal view
      const L = S[0], ct = L.res.contact, y = ct.point[1];
      this.chip('вертикальный:\nдлинная сторона окклюзионно-десневая', { x: 540, y: 285 }, this.labPt(L, L.res.att_site.point), win(t, CUE.vertikal + 0.1, CUE.vrash - 0.3, 0.3, 0.3), { size: 26 });
      const sec = win(t, BEAT.s5lab + 2.1, SC.s6 + 0.2, 0.45, 0.2);
      this.veil(sec); this.drawSection(L, sec);
      const ax = this.labPt(L, [0, y, 0]);
      this.label('М', this.labPt(L, [-6.2, y, 0.5]).x, this.labPt(L, [-6.2, y, 0.5]).y + 10, 30, ink.sub, sec, 800, 0);
      this.label('Д', this.labPt(L, [6.2, y, 0.5]).x, this.labPt(L, [6.2, y, 0.5]).y + 10, 30, ink.sub, sec, 800, 0);
      this.dot(ax, ink.text, 8, sec); this.dot(ax, ink.text, 16, sec * 0.8, true);
      this.chip('длинная ось', { x: ax.x - 170, y: ax.y + 150 }, ax, sec * ramp(t, BEAT.s5lab + 2.3, BEAT.s5lab + 2.7), { size: 24 });
      for (const c of L.res.contacts_crown || []) this.dot(this.labPt(L, c.point), ink.orange, 7, sec * 0.9);
      this.chip('другие контакты', { x: 780, y: 1180 }, null, sec * ramp(t, BEAT.s5lab + 2.6, BEAT.s5lab + 3.0), { size: 22, color: ink.orange });
      const fa = win(t, CUE.vrash - 0.3, SC.s6, 0.25, 0.2);
      const r = this.force(L, fa, { grow: ramp(t, CUE.vrash - 0.3, CUE.vrash + 0.2) });
      if (r) {   // arm: perpendicular from the axis to the line of action
        const P0 = V3(...ct.point), f = V3(...ct.force_dir).setY(0).normalize(), o = V3(0, y, 0);
        const foot = P0.clone().addScaledVector(f, o.clone().sub(P0).dot(f));
        const fp = this.labPt(L, foot), arm = ramp(t, CUE.vrash + 0.2, CUE.vrash + 0.6) * fa;
        this.dashed(r.tail, fp, ink.blue, 3, arm * 0.7, [6, 7]);
        this.dashed(ax, fp, ink.text, 4, arm, [10, 8]);
        this.chip('плечо', { x: (ax.x + fp.x) / 2 - 120, y: (ax.y + fp.y) / 2 - 60 }, { x: (ax.x + fp.x) / 2, y: (ax.y + fp.y) / 2 }, arm, { size: 24 });
      }
      const ma = win(t, CUE.momenta - 0.15, SC.s6, 0.25, 0.2);
      this.moment(L, V3(0, y, 0), V3(0, 1, 0), L.res.statics.moment_about_long_axis_y, ma, { r: 120, w: 9, a0: 0.6, grow: ramp(t, CUE.momenta - 0.15, CUE.momenta + 0.4) });
      this.caption(sec > 0.3 ? 'схема · 13, окклюзионный срез · ×3 · STATICS · ось, не ЦС\nодна сила: момент + смещение · ротация не гарантирована' : 'схема · 13 · ×3 · ILLUSTRATIVE', win(t, BEAT.s5lab + 0.3, SC.s6, 0.3, 0.2));
    } else if (t < SC.s7) {   // S06 Pearl: two bevel orientations, same activation
      const names = ['СКОС К ДЕСНЕ', 'СКОС К РЕЖУЩЕМУ КРАЮ'];
      const sec = win(t, CUE.rabochey + 0.6, SC.s7 + 0.1, 0.45, 0.15); this.nOth = 0;
      this.veil(sec * 0.9);
      S.forEach((L, i) => {
        const ap = this.labPt(L, L.res.att_site.point);
        this.label(names[i], i ? 495 + 225 : 495 - 225, 300, 24, ink.text, win(t, SC.s6 + 0.2 + i * 0.3, SC.s7, 0.3, 0.2), 800, 1.5);
        this.drawSection(L, sec);
        const fa = win(t, CUE.rabochey + 1.0, SC.s7, 0.3, 0.15);
        // same unit scale for both; the barely engaged contact (bev_g, 0.04 mm) is drawn faint and labelled
        const weak = L.res.contact.depth_mm < 0.1;
        this.force(L, fa * (weak ? 0.45 : 1), { grow: ramp(t, CUE.rabochey + 1.0, CUE.rabochey + 1.5), comps: fa * (weak ? 0.45 : 1) * ramp(t, CUE.napravlenie, CUE.napravlenie + 0.5), glowR: 34 });
        this.nOth = (this.nOth || 0) + this.others(L, sec * 0.9);
        if (weak) this.chip('контакт минимален', { x: ap.x, y: 1200 }, null, fa * ramp(t, CUE.rabochey + 1.3, CUE.rabochey + 1.7), { size: 22 });
      });
      if (this.nOth) this.chip('оранжевые — другие контакты каппы', { x: 495, y: 1262 }, null, win(t, CUE.napravlenie + 0.4, SC.s7, 0.3, 0.15), { size: 22, color: ink.orange });
      this.caption('схема · сила по нормали к грани, без трения · ×3\nнаправление, не величина · клиническая эффективность не показана', win(t, SC.s6 + 0.3, SC.s7, 0.3, 0.15));
    } else {   // S07 Pearl split: same attachment, opposite activation
      const x = this.ctx; x.save(); x.strokeStyle = ink.chipLine; x.lineWidth = 2; x.beginPath(); x.moveTo(495, 240); x.lineTo(495, 1300); x.stroke(); x.restore();
      const names = ['АКТИВАЦИЯ: ЭКСТРУЗИЯ', 'АКТИВАЦИЯ: ИНТРУЗИЯ'];
      const sec = win(t, CUE.l9 + 0.1, SC.s8, 0.45, 0.2);
      this.veil(sec * 0.9);
      S.forEach((L, i) => {
        const ap = this.labPt(L, L.res.att_site.point), cx = i ? 495 + 240 : 495 - 240;
        this.label('ОДИН И ТОТ ЖЕ', cx, 262, 22, ink.sub, win(t, SC.s7 + 0.3, CUE.porazn, 0.3, 0.3), 700, 2);
        this.label(names[i], cx, 302, 25, ink.text, win(t, CUE.porazn, SC.s8, 0.3, 0.2), 800, 1);
        this.drawSection(L, sec);
        const fa = win(t, CUE.aktivirovan - 0.2, SC.s8, 0.3, 0.2);
        this.force(L, fa, { grow: ramp(t, CUE.aktivirovan - 0.2, CUE.aktivirovan + 0.3), glowR: 38 });
        this.others(L, sec * 0.9);
        const ma = win(t, CUE.poverkhnostyu, SC.s8, 0.3, 0.2), ct = L.res.contact;
        this.moment(L, V3(0, ct.point[1], 0), V3(1, 0, 0), L.res.statics.moment_about_axis_point[0], ma * 0.9, { color: ink.red, r: 100, w: 6, a0: 2.4, grow: ramp(t, CUE.poverkhnostyu, CUE.poverkhnostyu + 0.5) });
        void ap;
      });
      this.chip('оранжевые — другие контакты (при интрузии — режущий край)', { x: 495, y: 1205 }, null, win(t, CUE.aktivirovan + 0.3, SC.s8, 0.3, 0.2), { size: 21, color: ink.orange });
      this.chip('доп. момент — разного знака', { x: 495, y: 1268 }, null, win(t, CUE.poverkhnostyu + 0.3, SC.s8, 0.3, 0.2), { size: 24, color: ink.red });
      this.caption('схема · 11 · один аттачмент, разная активация ×3\nSTATICS · направления, не величины', win(t, SC.s7 + 0.3, SC.s8, 0.3, 0.2));
    }
  }
  screenBox(m) {   // screen bounding box of a mesh (8 projected corners)
    m.geometry.computeBoundingBox(); const b = m.geometry.boundingBox; m.updateWorldMatrix(true, false);
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (let i = 0; i < 8; i++) {
      const p = this.proj(V3(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z).applyMatrix4(m.matrixWorld));
      x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y);
    }
    return { x0, y0, x1, y1 };
  }
  workCentre(L) { if (!L._wc) this.workGeom(L); return L._wc; }
  workNormal(L) { if (!L._wn) this.workGeom(L); return L._wn; }
  workGeom(L) {   // area-weighted centroid and normal of the working (contact) faces, tooth frame
    const g = L.working.geometry, p = g.attributes.position, idx = g.index;
    const c = V3(0, 0, 0), n = V3(0, 0, 0), a = V3(), b = V3(), d = V3(); let S = 0;
    const tri = (i, j, k) => {
      a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, j); d.fromBufferAttribute(p, k);
      const cr2 = b.clone().sub(a).cross(d.clone().sub(a)), ar = cr2.length() / 2;
      n.add(cr2); c.addScaledVector(a.clone().add(b).add(d).multiplyScalar(1 / 3), ar); S += ar;
    };
    if (idx) for (let i = 0; i < idx.count; i += 3) tri(idx.getX(i), idx.getX(i + 1), idx.getX(i + 2));
    else for (let i = 0; i < p.count; i += 3) tri(i, i + 1, i + 2);
    L._wc = c.multiplyScalar(1 / Math.max(S, 1e-9)); L._wn = n.normalize();
    // outward normal of the working faces points against the contact force on the tooth
    if (L.res.contact && L._wn.dot(V3(...L.res.contact.force_dir)) > 0) L._wn.negate();
  }

  overlayArch(t) {
    const ink = this.ink, P = this.P;
    const pt = (v) => this.proj(v);
    if (t < SC.s2) {   // S01: attachments revealed under the removed aligner
      const a = win(t, 3.3, 5.6, 0.4, 0.6);
      for (const n of [11, 12, 13]) this.glow(pt(P[n].att), ink.blue, 34, a * 0.55);
      this.chip('аттачменты · 11, 12, 13', { x: 495, y: 1220 }, null, win(t, 3.6, CUE.vtoraya, 0.3, 0.4), { size: 26 });
    } else if (t < BEAT.s4lab) {   // S04 arch: segment 11–13, start -> target of 12
      const a = win(t, SC.s4 + 0.6, BEAT.s4lab, 0.4, 0.2);
      const s = pt(P[12].incisal), g = pt(P[12].target_incisal);
      this.dot(s, ink.text, 7, a); this.arrow(s, g, ink.blue, 6, a * ramp(t, SC.s4 + 0.9, SC.s4 + 1.3), 16);
      this.chip('12 · старт', { x: s.x - 170, y: s.y - 120 }, s, a, { size: 26 });
      this.chip('цель: экструзия (×3)', { x: g.x + 110, y: g.y + 150 }, g, a * ramp(t, SC.s4 + 1.0, SC.s4 + 1.4), { size: 26, color: ink.blue });
      for (const n of [11, 13]) { const q = pt(P[n].incisal); this.label(String(n), q.x, q.y + 70, 30, ink.sub, a, 700, 1); }
      this.caption('схема · сегмент 11–13 · смещение ×3 · ILLUSTRATIVE', a);
    } else if (t < BEAT.s5lab) {   // S05 arch: 13 front -> occlusal, planned rotation
      const a = win(t, SC.s5 + 0.3, BEAT.s5lab, 0.3, 0.2);
      this.chip('13 · цель: ротация (×3)', { x: 520, y: 470 }, pt(P[13].crown_c), a, { size: 26, color: ink.blue });
      this.caption('схема · 13 · ×3 · ILLUSTRATIVE', a);
    } else if (t < SC.s9) {   // S08 algorithm on tooth 12, in 3D
      const p = P[12], inc = pt(p.incisal), tgt = pt(p.target_incisal), at = pt(p.att);
      const wsP = pt(p.att.clone().addScaledVector(p.apical, 1.0).addScaledVector(p.att_n, 0.5));
      const fl = this.geo.lab.ext12.contact.force_dir, fdir = p.distal.clone().multiplyScalar(fl[0]).addScaledVector(p.apical, fl[1]).addScaledVector(p.labial, fl[2]).normalize();
      const s = STEPS.map((st) => win(t, st.at - 0.1, SC.s9, 0.3, 0.4));
      this.dot(inc, ink.text, 6, s[0]); this.arrow(inc, tgt, ink.blue, 6, s[0], 16);
      this.glow(wsP, ink.blue, 30, s[1] * 0.7);
      this.arrow(pt(p.att.clone().addScaledVector(fdir, -4.2)), wsP, ink.blue, 9, s[1] * ramp(t, STEPS[1].at, STEPS[1].at + 0.4), 26);
      this.glow(wsP, ink.blue, 44, s[2] * (0.6 + 0.4 * Math.sin(t * 6)));
      if (s[3] > 0.01) { const x = this.ctx; x.save(); x.globalAlpha *= s[3]; x.strokeStyle = ink.blue; x.lineWidth = 3; x.setLineDash([8, 7]);
        const b = this.screenBox(this.attA[12]); x.beginPath(); x.roundRect(b.x0 - 16, b.y0 - 16, b.x1 - b.x0 + 32, b.y1 - b.y0 + 32, 16); x.stroke(); x.restore(); }
      const bb = this.screenBox(this.attA[12]);
      const anchors = [tgt, { x: (at.x + wsP.x) / 2, y: (at.y + wsP.y) / 2 - 30 }, wsP, { x: bb.x0 - 16, y: (bb.y0 + bb.y1) / 2 }];
      STEPS.forEach((st, i) => this.chip(`${st.n}  ${st.text}`, { x: 330, y: 1040 + i * 76 }, anchors[i], s[i], { size: 27, weight: 700, color: i === STEPS.findLastIndex((q) => t >= q.at - 0.1) ? ink.blue : undefined }));
      this.label('авторский протокол · схема · 12', 495, 300, 25, ink.sub, win(t, SC.s8 + 0.3, SC.s9, 0.3, 0.3), 600, 1.5);
    } else {   // S09 staging example
      const st = this.stageOf(t), n = [12, 13, 11].indexOf(st) + 1;
      if (st) { const p = pt(P[st].att); this.glow(p, ink.blue, 40, 0.8); this.chip(`этап ${n}`, { x: p.x, y: p.y + 250 }, p, win(t, SC.s9 + 1.1, OUTRO_T0, 0.25, 0.3), { size: 26 }); }
      this.caption('схема · этапы — условный пример', win(t, SC.s9 + 1.1, OUTRO_T0, 0.3, 0.3));
    }
  }

  // ---------- cover (1080×1920): three identical teeth with the three forms, Graphite, title, series ------------
  renderCover() {
    const x = this.ctx; this.pearl = false; this.ink = INK.g; this.viewDX = 0; this.viewDY = 40;
    for (const L of Object.values(this.L)) L.root.visible = false;
    const s = [['ret_h', -12], ['sel_v', 0], ['sel_b', 12]].map(([c, px]) => { const L = this.L[c]; this.placeLab(L, px, 0, 0); this.activate(L, 0);
      L.shell.material.userData.u.uOp.value = 1; L.shell.visible = true; L.att.material.emissiveIntensity = 0.28; return L; });
    this.setCam(orbit(0, [0, 4.2, 2.5], 30, -16, 122)); this.lab.background = this.bg.g; this.renderer.render(this.lab, this.camera);
    x.clearRect(0, 0, W, H); x.drawImage(this.renderer.domElement, 0, 0, W, H);
    let g = x.createLinearGradient(0, 0, 0, 760); g.addColorStop(0, 'rgba(2,6,13,0.92)'); g.addColorStop(0.7, 'rgba(2,6,13,0.55)'); g.addColorStop(1, 'rgba(2,6,13,0)');
    x.fillStyle = g; x.fillRect(0, 0, W, 760);
    this.drawTop(1);
    this.label('КАК ВЫБРАТЬ', 540, 400, 104, INK.g.text, 1, 800, 3);
    this.label('АТТАЧМЕНТ?', 540, 518, 104, INK.g.blue, 1, 800, 3);
    ['ГОРИЗОНТАЛЬНЫЙ', 'ВЕРТИКАЛЬНЫЙ', 'СКОШЕННЫЙ'].forEach((n, i) => { const p = this.labPt(s[i], [0, -0.3, 2.5]); this.label(n, p.x, p.y + 95, i === 2 ? 28 : 24, i === 2 ? INK.g.text : INK.g.sub, 1, 800, 1); this.attProfile(s[i], p.x, p.y + 240, 1, i === 2 ? 64 : 48); });
    this.label('схема', 540, 1462, 22, INK.g.sub, 1, 600, 2);
    this.label('ALIGNER SCIENCE · 02/10', 540, 1520, 40, INK.g.text, 1, 700, 6);
    { const b = this.bar.bind(this); const sx = this.ctx; sx.save(); sx.translate(45, 0); b(1555, 2, 1); sx.restore(); }
    return this.grab('image/jpeg', 0.95);
  }

  // ---------- grab (frames.cjs / render.cjs) -----------------------------------------------------------------------
  grab(mime = 'image/jpeg', q = 0.92) { return this.out.toDataURL(mime, q); }
}
