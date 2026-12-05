// ALIGNER SCIENCE · 01/10 v3 — «Как элайнеры на самом деле двигают зубы». Deterministic Three.js film (window.CK).
// Two 3D stages: ARCH (upper + lower dentition, whole-arch aligner, ghosts, attachment) and LAB (single incisor 11
// with schematic bone, lateral projection). 2D overlay = vectors, zones, chips and kinetic type, projected from 3D.
// Geometry: scripts/ep01v3_geometry.py -> /outputs/ep01v3/assets (ILLUSTRATIVE; incisor statics = STATICS per unit
// force). Science: docs/scientific_review.md. No FEM, no numbers on screen, CR = conditional zone.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { BRAND, backgroundCanvas, drawOutro } from '/legacy/ck-biomechanics-3d/ck-core/web/brand.js';
import { TOP } from '/legacy/ck-biomechanics-3d/ck-core/web/caption.js';
import { keywordState, fitFontPx } from '/legacy/ck-biomechanics-3d/ck-core/web/kinetic.js';
import { DURATION, FPS, OUTRO_T0, KEYWORDS, QUESTIONS, CUE, SC, clamp01, smooth, easeInOut, easeOut, lerp, ramp, win } from './timeline.js';

const W = BRAND.width, H = BRAND.height, F = 'Montserrat, sans-serif';
const A = '/outputs/ep01v3/assets/';
const P = new URLSearchParams(location.search);
const OPEN = (P.get('open') || window.CK_OPEN || 'A').toUpperCase();          // opening variant A | B | C (same voice hook)
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const INK = {   // legacy semantics; blue roles brighter on graphite (config/brand.json on_graphite)
  g: { text: '#ffffff', sub: 'rgba(235,242,255,0.78)', blue: '#4AA3FF', red: '#E56B52', orange: '#FF9A3C', cr: '#FFD23C', crot: '#ffffff', chip: 'rgba(6,16,31,0.74)', chipLine: 'rgba(255,255,255,0.28)', top: '#eef2f7' },
  p: { text: '#151b26', sub: 'rgba(21,27,38,0.72)', blue: '#2478C7', red: '#D4553C', orange: '#E07A1F', cr: '#C99400', crot: '#151b26', chip: 'rgba(255,255,255,0.80)', chipLine: 'rgba(21,27,38,0.25)', top: '#151b26' },
};

function pearlCanvas() {
  const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
  const g = x.createRadialGradient(W / 2, H * 0.46, 0, W / 2, H * 0.5, Math.hypot(W, H) * 0.62);
  g.addColorStop(0, '#f4f2ee'); g.addColorStop(0.5, '#e6e4df'); g.addColorStop(1, '#cfcdc8');
  x.fillStyle = g; x.fillRect(0, 0, W, H); return c;
}

// ---------- camera keys: Catmull-Rom through keys, eased per shot --------------------------------------------------
function cr(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return 0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
}
function camAt(keys, t) {   // keys: [{t, p:[x,y,z], q:[x,y,z] (target), f: fov}]
  if (t <= keys[0].t) return keys[0];
  const n = keys.length; if (t >= keys[n - 1].t) return keys[n - 1];
  let i = 0; while (keys[i + 1].t < t) i++;
  const k0 = keys[Math.max(0, i - 1)], k1 = keys[i], k2 = keys[i + 1], k3 = keys[Math.min(n - 1, i + 2)];
  const u = easeInOut((t - k1.t) / (k2.t - k1.t)) * 0.7 + 0.3 * ((t - k1.t) / (k2.t - k1.t));
  const m = (a) => [0, 1, 2].map((j) => cr(k0[a][j], k1[a][j], k2[a][j], k3[a][j], u));
  return { p: m('p'), q: m('q'), f: cr(k0.f, k1.f, k2.f, k3.f, u) };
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
    const [geo, arch, ghosts, aligner, att, inc] = await Promise.all([
      fetch(A + 'geometry.json').then((x) => x.json()),
      ...['arch', 'ghosts', 'aligner', 'attachment', 'incisor'].map((n) => new GLTFLoader().loadAsync(A + n + '.glb')),
    ]);
    this.geo = geo;
    const byName = (g) => { const o = {}; g.scene.traverse((m) => { if (m.isMesh) { m.geometry.computeVertexNormals(); o[m.name] = m; } }); return o; };
    this.M = { ...byName(arch), ...byName(ghosts), ...byName(aligner), ...byName(att) };
    this.I = byName(inc);
    this.buildArch(); this.buildLab();
    await Promise.all([document.fonts.load(`800 60px ${F}`), document.fonts.load(`600 30px ${F}`), document.fonts.load('500 28px Inter')]);
  }

  // ---------- materials -----------------------------------------------------------------------------------------
  enamel(c = '#efe5d6') {
    return new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.3, clearcoat: 0.75, clearcoatRoughness: 0.16, sheen: 0.35,
      sheenColor: new THREE.Color('#fff4e2'), sheenRoughness: 0.5, specularIntensity: 0.85, ior: 1.62, envMap: this.env, envMapIntensity: 0.9 });
  }
  gingiva(sign) {   // flat Dental Scope cut faded with a height gradient (alpha hash: stays in the transmission pass)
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

  polymer() {   // clear orthodontic polymer: thin, slightly frosted, fresnel-bright edges, no metal / glass look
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

  buildArch() {
    const S = this.arch = new THREE.Scene(); S.environment = this.env;
    const M = this.M, upper = new THREE.Group(), lower = new THREE.Group(); S.add(upper, lower);
    this.upper = upper; this.lower = lower;
    const en = this.enU = this.enamel(), enL = this.enamel('#ece2d2');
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
    lower.position.set(0, -9.5, -1.2);                         // jaw slightly open: the aligner path is free
    const lo = -(bl.min.y + lower.position.y);                 // the fade works in WORLD height (group is offset)
    this.gL.userData.u.uFade.value.set(lo - 7.5, lo - 2.0);
    // root plugs (closing the root channels) fade out earlier than the tissue: no flat-topped "pegs" in the fade
    for (const [g, sign] of [[upper, 1], [lower, -1]]) {
      const src = sign > 0 ? this.gU : this.gL, pm = this.gingiva(sign);
      pm.userData.u = { ...pm.userData.u, uFade: { value: src.userData.u.uFade.value.clone().subScalar(4.5) }, uOpacity: src.userData.u.uOpacity };
      pm.depthWrite = false;   // a faded plug must not write depth: it cut the root of 11 (Q3) and tore the plan ghost (S3)
      for (const m of g.children) if (/^root_plug/.test(m.name)) m.material = pm;
      if (sign > 0) this.plug11 = g.children.find((m) => m.name === 'root_plug_11');
    }
    // whole tooth 11 (x-ray of the root in scene 9)
    this.t11full = M.tooth11_legacy || M.tooth11_full; if (M.tooth11_legacy && M.tooth11_full) M.tooth11_full.visible = false; this.t11full.material = this.enamel('#f1e8da'); this.t11full.material.transparent = true;
    this.t11full.visible = false; this.t11full.renderOrder = 10; upper.add(this.t11full);
    // highlight shell of 11 (outline)
    const t11 = M.tooth_11; this.t11 = t11;
    const hl = new THREE.Mesh(t11.geometry, new THREE.MeshBasicMaterial({ color: INK.g.blue, side: THREE.BackSide, transparent: true, opacity: 0, depthWrite: false }));
    hl.onBeforeRender = () => {}; hl.scale.setScalar(1.0); this.hl11 = hl; this.hlMat = hl.material;
    const g2 = t11.geometry.clone(); const pos = g2.attributes.position, nor = g2.attributes.normal;
    for (let i = 0; i < pos.count; i++) pos.setXYZ(i, pos.getX(i) + nor.getX(i) * 0.22, pos.getY(i) + nor.getY(i) * 0.22, pos.getZ(i) + nor.getZ(i) * 0.22);
    hl.geometry = g2; upper.add(hl);
    // ghosts
    const ghostMat = () => new THREE.MeshPhysicalMaterial({ color: '#bfd9f2', emissive: '#6fa8e0', emissiveIntensity: 0.35, roughness: 0.4,
      transparent: true, opacity: 0, depthWrite: false, envMap: this.env });
    M.ghost_x3.material = ghostMat(); upper.add(M.ghost_x3); this.ghost = M.ghost_x3;
    M.ghost_target.material = ghostMat(); upper.add(M.ghost_target); M.ghost_target.visible = false;
    if (M.ghost_x1) M.ghost_x1.visible = false;
    // aligner: plan shape with the fit as a morph target (same vertex order, deform_to_fit)
    const al = M.aligner_plan; const fit = M.aligner_fit;
    al.geometry.morphAttributes.position = [fit.geometry.attributes.position];
    al.geometry.morphAttributes.normal = [fit.geometry.attributes.normal];
    al.updateMorphTargets(); fit.visible = false;
    this.alMat = this.polymer();
    al.material = this.alMat; al.castShadow = false; al.renderOrder = 5; upper.add(al); this.al = al;
    // attachment + pocket aligner + contact zone
    M.attachment_11.material = new THREE.MeshPhysicalMaterial({ color: '#eef3f8', roughness: 0.14, clearcoat: 1, clearcoatRoughness: 0.1, envMap: this.env });
    upper.add(M.attachment_11); this.att = M.attachment_11; this.att.visible = false;
    M.aligner_pocket.material = this.polymer(); M.aligner_pocket.renderOrder = 5; upper.add(M.aligner_pocket); this.pocket = M.aligner_pocket; this.pocket.visible = false;
    M.contact_11.material = new THREE.MeshBasicMaterial({ color: INK.g.blue, transparent: true, opacity: 0, depthWrite: false, toneMapped: false });
    M.contact_11.renderOrder = 3; upper.add(M.contact_11); this.patch = M.contact_11;
    // lights
    const key = new THREE.DirectionalLight('#fff6ec', 2.4); key.position.set(-40, 60, 90); key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048); Object.assign(key.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45, near: 10, far: 300 });
    key.shadow.bias = -0.0004; key.shadow.radius = 4;
    const rim = new THREE.DirectionalLight('#8fc0ff', 1.6); rim.position.set(50, 30, -80);
    const fill = new THREE.DirectionalLight('#ffffff', 0.6); fill.position.set(60, -30, 60);
    S.add(key, rim, fill, new THREE.HemisphereLight('#ffffff', '#1b2a44', 0.35));
    // reference points (film frame, mm) for overlays
    const g = this.geo, i11 = g.incisor11_arch;
    this.pt = { inc11: V3(...i11.incisal), cej11: V3(...i11.cej), lab: V3(...i11.labial), api: V3(...i11.apical), contact: V3(...g.contact.centroid) };
    // per-tooth crown centres (reactions) and labial directions (from the arch centre)
    this.crownC = {};
    for (const n of [13, 12, 21, 22, 23]) { const b = yb(M[`tooth_${n}`]); this.crownC[n] = b.getCenter(V3()).setY(b.min.y + 4.0); }
    // attachment working surface: gingival face = highest-Y vertices of the attachment
    const ap = M.attachment_11.geometry.attributes.position, pts = [];
    for (let i = 0; i < ap.count; i++) pts.push(V3(ap.getX(i), ap.getY(i), ap.getZ(i)));
    pts.sort((a, b) => b.y - a.y); const top = pts.slice(0, Math.max(8, pts.length * 0.12 | 0));
    this.pt.attTop = top.reduce((s, p) => s.add(p), V3()).multiplyScalar(1 / top.length);
    this.pt.attC = pts.reduce((s, p) => s.add(p), V3()).multiplyScalar(1 / pts.length);
  }

  buildLab() {
    const S = this.lab = new THREE.Scene(); S.environment = this.env;
    const st = this.st = this.geo.incisor;
    const mk = (x) => {
      const root = new THREE.Group();                                    // tooth frame -> world
      const B = new THREE.Matrix4().makeBasis(V3(0, 0, -1), V3(0, 1, 0), V3(1, 0, 0));
      const tilt = new THREE.Matrix4().makeRotationZ(THREE.MathUtils.degToRad(17));   // proclined (schematic)
      root.matrixAutoUpdate = false; root.matrix.copy(new THREE.Matrix4().makeTranslation(x, 0, 0).multiply(tilt).multiply(B));
      const pose = new THREE.Group(); root.add(pose);
      const tooth = new THREE.Mesh(this.I.tooth.geometry, this.enamel()); tooth.castShadow = true; pose.add(tooth);
      const ghost = new THREE.Mesh(this.I.tooth.geometry, new THREE.MeshBasicMaterial({ color: '#9fb9d6', transparent: true, opacity: 0, depthWrite: false, side: THREE.BackSide }));   // back faces only: outline, no z-fight with the tooth
      root.add(ghost);
      const plane = new THREE.Plane(V3(0, 0, -1), 0);                  // keep the half of the bone behind the axis plane
      const bm = (c, o) => new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.7, transparent: true, opacity: o, side: THREE.DoubleSide,
        depthWrite: false, clippingPlanes: [plane], envMap: this.env, envMapIntensity: 0.5 });
      const bone = new THREE.Mesh(this.I.bone.geometry, bm('#b9c6d8', 0.55)); bone.renderOrder = 2; root.add(bone);
      const trab = new THREE.Mesh(this.I.bone_trab.geometry, bm('#e3d7c2', 0.35)); trab.renderOrder = 1; root.add(trab);
      bone.visible = trab.visible = false;   // drawn as a 2D mid-sagittal section (overlay) — the half shell read as a hood
      S.add(root); return { root, pose, tooth, ghost, bone, plane, x };
    };
    this.inc = [mk(-8), mk(8), mk(0)];
    const key = new THREE.DirectionalLight('#fff6ec', 2.2); key.position.set(-30, 40, 90);
    const rim = new THREE.DirectionalLight('#9cc6ff', 1.4); rim.position.set(40, 20, -70);
    S.add(key, rim, new THREE.HemisphereLight('#ffffff', '#223044', 0.5));
    // sign of the tipping rotation: crown (contact) must move lingually (-Z in the tooth frame)
    const c = V3(...st.contact), cr0 = V3(...st.cr);
    const q = new THREE.Quaternion().setFromAxisAngle(V3(1, 0, 0), 0.05);
    this.tipSign = (c.clone().sub(cr0).applyQuaternion(q).add(cr0).z < c.z) ? 1 : -1;
  }

  // pose of an incisor: rotation `deg` about a point on its axis (y in the tooth frame), translation `lin` (mm, lingual)
  poseIncisor(I, deg, aboutY, lin = 0) {
    const a = THREE.MathUtils.degToRad(deg) * this.tipSign, p = V3(0, aboutY, V3(...this.st.cr).z);
    const m = new THREE.Matrix4().makeTranslation(0, 0, -lin)
      .multiply(new THREE.Matrix4().makeTranslation(p.x, p.y, p.z)).multiply(new THREE.Matrix4().makeRotationX(a))
      .multiply(new THREE.Matrix4().makeTranslation(-p.x, -p.y, -p.z));
    I.pose.matrixAutoUpdate = false; I.pose.matrix.copy(m); I.pose.matrixWorldNeedsUpdate = true;
  }
  // tooth-frame point (after pose if posed) -> screen px
  incPt(I, v, posed = true) {
    I.root.updateMatrixWorld(true);
    const p = V3(...v); if (posed) p.applyMatrix4(I.pose.matrix);
    return this.proj(p.applyMatrix4(I.root.matrix));
  }
  proj(v) {
    const p = v.clone().project(this.camera);
    return { x: (p.x * 0.5 + 0.5) * W, y: (-p.y * 0.5 + 0.5) * H, z: p.z };
  }

  // ---------- shot list -----------------------------------------------------------------------------------------
  shot(t) {
    if (t < SC.s5) return 'arch';
    if (t < SC.s9) return 'lab';
    return 'arch';
  }
  archCam(t) {
    const i = this.pt.inc11;
    const c11 = i.clone().lerp(this.pt.cej11, 0.45);
    // opening variants (0 .. SC.s3): same voice hook, three ways to start on real anatomy
    const OPEN_KEYS = {
      A: [ // macro on the incisal edges -> pull back to the full dentition while the aligner seats -> orbit
        { t: 0, p: [-14, -4, 70], q: [-2, 2, 2], f: 30 }, { t: 2.6, p: [-38, 12, 120], q: [0, 1, -8], f: 30 },
        { t: 6.3, p: [24, 10, 112], q: [0, 2, -6], f: 30 }],
      B: [ // wide 3/4 orbit of both arches, push in
        { t: 0, p: [-95, 34, 120], q: [0, -2, -14], f: 30 }, { t: 2.6, p: [-50, 16, 120], q: [0, 0, -8], f: 30 },
        { t: 6.3, p: [24, 10, 112], q: [0, 2, -6], f: 30 }],
      C: [ // occlusal view of the upper arch with the aligner below it, tilt to frontal
        { t: 0, p: [0, -120, 40], q: [0, 4, -16], f: 30 }, { t: 2.6, p: [-20, -50, 110], q: [0, 2, -10], f: 30 },
        { t: 6.3, p: [24, 10, 112], q: [0, 2, -6], f: 30 }],
    };
    const keys = [...OPEN_KEYS[OPEN] || OPEN_KEYS.A,
      { t: SC.s3 + 2.2, p: [c11.x + 32, c11.y + 2, 66], q: [c11.x * 0.7, c11.y + 1, 0], f: 30 },        // approach 11
      { t: CUE.l4 + 1.5, p: [c11.x + 16, c11.y - 20, 54], q: [c11.x, c11.y - 1, 0], f: 30 },              // occlusal-labial: lingual step reads
      { t: SC.s4 + 1.4, p: [c11.x + 18, c11.y - 20, 54], q: [c11.x, c11.y - 1, -0.5], f: 30 },
      { t: CUE.vosstanovit + 0.6, p: [c11.x + 12, c11.y - 6, 38], q: [c11.x, c11.y, 0.5], f: 30 },        // macro contact
      { t: CUE.sistemu + 0.1, p: [c11.x + 10, c11.y - 22, 74], q: [c11.x * 0.6, c11.y + 1, -3], f: 30 },
      { t: SC.s5, p: [c11.x * 0.3, -46, 88], q: [c11.x * 0.3, 4, -8], f: 30 }];                          // occlusal: force system in plane             // reactions read
    const dist = V3(...this.geo.incisor11_arch.distal), mid = i.clone().add(this.pt.api.clone().multiplyScalar(11)).add(V3(0, 6, 0));
    const prof = (d, l) => mid.clone().add(dist.clone().multiplyScalar(d)).add(this.pt.lab.clone().multiplyScalar(l)).toArray();
    const keys9 = [
      { t: SC.s9, p: [-58, 6, 92], q: [-2, 3, -6], f: 30 }, { t: CUE.q1, p: [c11.x - 24, c11.y - 4, 50], q: [c11.x, c11.y, 0], f: 30 },
      { t: CUE.q2, p: [c11.x - 30, c11.y - 2, 46], q: [c11.x, c11.y + 1, -1], f: 30 },
      { t: CUE.q3 + 0.2, p: prof(92, 12), q: mid.toArray(), f: 30 },                                       // profile of 11: root reads
      { t: CUE.l12 + 0.4, p: prof(96, 14), q: mid.toArray(), f: 30 },
      { t: SC.s10 - 0.01, p: prof(98, 16), q: mid.toArray(), f: 30 }];
    const a = this.pt.attC;
    const keys10 = [
      { t: SC.s10, p: [a.x - 14, a.y - 12, a.z + 44], q: [a.x, a.y - 2.5, a.z], f: 30 },
      { t: CUE.attachmentov + 0.4, p: [a.x - 10, a.y - 11, a.z + 34], q: [a.x, a.y - 2.5, a.z], f: 30 },
      { t: SC.s11, p: [a.x - 9, a.y - 9, a.z + 28], q: [a.x, a.y - 1.9, a.z], f: 30 },
      { t: SC.end, p: [-20, 2, 120], q: [0, 2, -6], f: 30 }];
    if (t < SC.s5) return camAt(keys, t);
    if (t < SC.s10) return camAt(keys9, t);
    return camAt(keys10, t);
  }

  setCam(k) {
    this.camera.setViewOffset(W, H, this.viewDX || 0, this.viewDY || 0, W, H);
    this.camera.position.set(...k.p); this.camera.lookAt(...k.q); this.camera.fov = k.f; this.camera.updateProjectionMatrix();
  }

  // ---------- render --------------------------------------------------------------------------------------------
  renderFrame(i) { this.renderTime(i / FPS); }
  renderTime(t) {
    t = Math.min(Math.max(t, 0), DURATION - 1e-6);
    const which = this.shot(t), x = this.ctx;
    this.pearl = (t >= SC.s5 && t < SC.s6) || (t >= SC.s8 && t < SC.s9);
    const ink = this.ink = this.pearl ? INK.p : INK.g;
    if (which === 'arch') { this.viewDX = 30; this.viewDY = 170; this.updateArch(t); this.setCam(this.archCam(t)); this.arch.background = this.bg.g; this.renderer.render(this.arch, this.camera); }
    else { this.viewDX = -30; this.viewDY = 60; this.updateLab(t); this.lab.background = this.pearl ? this.bg.p : this.bg.g; this.renderer.render(this.lab, this.camera); }
    x.clearRect(0, 0, W, H); x.drawImage(this.renderer.domElement, 0, 0, W, H);
    const fade = 1 - smooth((t - OUTRO_T0) / 0.6);
    x.save(); x.globalAlpha = fade;
    this.bands(t);
    if (which === 'arch') this.overlayArch(t); else this.overlayLab(t);
    this.overlaySeries(t);
    this.drawKeywords(t);
    x.restore();
    this.drawTop(win(t, -1, OUTRO_T0 + 0.9, 0.01, 0.9));   // brand line from the first frame
    if (t >= OUTRO_T0 - 0.6) { x.save(); x.globalAlpha = smooth((t - OUTRO_T0 + 0.6) / 0.6); x.drawImage(backgroundCanvas(), 0, 0); x.restore(); drawOutro(x, t - OUTRO_T0); }
  }

  updateArch(t) {
    // aligner: seats in the opening (0-2.4 s, on the actual teeth -> fit shape), lifts off for the plan (s3),
    // sits as made for the next stage (wraps the ×3 ghost, morph 0), then seats on the actual teeth (morph -> 1)
    const al = this.al; let y = 0, morph = 1, op = 1;
    if (t < SC.s3) { y = -9 * (1 - easeInOut(t / 2.4)); morph = 1; }
    else if (t < SC.s4) {
      const lift = ramp(t, SC.s3 + 0.2, SC.s3 + 1.6), back = ramp(t, CUE.sleduyushchee - 0.4, CUE.sleduyushchee + 1.0);
      y = -10 * lift * (1 - back); morph = lift > 0.5 ? 0 : 1; op = 1 - 0.55 * lift * (1 - back);
    } else if (t < SC.s5) {
      const d = ramp(t, CUE.deformiruetsya - 0.2, CUE.deformiruetsya + 1.0);
      const pulse = Math.sin(clamp01((t - CUE.vosstanovit) / 1.2) * Math.PI) * 0.22;   // tends to recover its shape
      morph = d - pulse * d; y = 0;
    } else if (t < SC.s10) { y = 0; morph = 1; op = 1 - ramp(t, CUE.q3 - 0.5, CUE.q3 + 0.2); }
    else { y = -14; op = 0; }
    al.position.y = y; al.morphTargetInfluences[0] = morph; this.alMat.userData.u.uOp.value = op; al.visible = op > 0.01;
    // 11: x-ray while the plan is shown (s3), highlight
    const plan = t >= SC.s3 && t < SC.s4 ? win(t, CUE.l4 - 0.2, SC.s4 + 0.8, 0.8, 0.8) : (t >= SC.s4 && t < SC.s4 + 0.8 ? 1 - smooth((t - SC.s4) / 0.8) : 0);
    const t11m = this.t11.material; if (!this.t11Own) { this.t11.material = t11m.clone(); this.t11Own = true; }
    this.t11.material.transparent = plan > 0.01; this.t11.material.opacity = 1 - plan; this.t11.material.depthWrite = plan < 0.3; this.t11.visible = plan < 0.97 && this.t11.visible !== false;
    this.hlMat.opacity = 0.9 * (t >= SC.s3 ? win(t, SC.s3 + 1.0, SC.s4 + 0.4, 0.6, 0.6) : 0) + 0.5 * (t >= SC.s9 ? win(t, CUE.q1 - 0.2, CUE.q2, 0.4, 0.4) : 0);
    this.ghost.material.opacity = 0.85 * (t >= SC.s3 && t < SC.s5 ? win(t, CUE.l4 - 0.1, CUE.deformiruetsya + 0.9, 0.7, 0.7) : 0); this.ghost.material.depthWrite = this.ghost.material.opacity > 0.5;   // after the opacity: no invisible occluder after a time jump
    this.patch.material.opacity = 0.6 * (t >= SC.s4 && t < SC.s5 ? ramp(t, CUE.vosstanovit + 0.2, CUE.vosstanovit + 0.9) : 0)
      + 0.7 * (t >= SC.s9 && t < SC.s10 ? win(t, CUE.q1, CUE.l12 + 1.5, 0.4, 0.6) * (0.75 + 0.25 * Math.sin((t - CUE.q1) * 6)) : 0);
    this.patchA = this.patch.material.opacity; this.patch.visible = false;
    // x-ray of the root of 11 (Q3)
    const xr = t >= SC.s9 && t < SC.s10 ? win(t, CUE.q3 - 0.2, SC.s10 + 0.3, 0.6, 0.5) : 0;
    this.gU.userData.u.uOpacity.value = 1 - xr; this.gU.depthWrite = xr < 0.05;
    const tr = xr > 0.01; if (tr !== this._enT) { this.enU.transparent = tr; this.enU.needsUpdate = true; this._enT = tr; }
    this.enU.opacity = 1 - xr; this.enU.depthWrite = xr < 0.5;          // isolate 11 (setup-software style) for the profile
    for (const m of this.upper.children) if (/^tooth_[12]\d$/.test(m.name) && m.name !== 'tooth_11') m.visible = xr < 0.97;
    this.t11full.visible = xr > 0.01; this.t11full.material.opacity = Math.min(1, xr * 1.4); this.t11.visible = xr < 0.6;
    // attachment teaser
    const ta = t >= SC.s10 ? ramp(t, SC.s10 + 0.1, SC.s10 + 1.1, easeOut) : 0;
    this.att.visible = ta > 0.01; this.att.scale.setScalar(1); this.att.material.opacity = 1;
    if (this.att.visible) { const c = this.pt.attC; this.att.position.copy(c.clone().multiplyScalar(1 - ta)); this.att.scale.setScalar(ta); }
    const tp = t >= SC.s10 ? ramp(t, CUE.attachmentov - 0.3, CUE.zavtra + 0.2) : 0;
    this.pocket.visible = tp > 0.3 && t < SC.end; this.pocket.position.y = -3 * (1 - tp); this.pocket.material.userData.u.uOp.value = 0.6 * smooth((tp - 0.3) / 0.5);
    this.lower.visible = t < SC.s3 + 2.5;
    if (this.plug11) this.plug11.visible = plan < 0.01 && xr < 0.01;
  }

  updateLab(t) {
    const st = this.st, [L, R, C] = this.inc, crY = st.cr[1], tipY = st.crot_tipping_y;
    for (const I of this.inc) { I.root.visible = false; I.ghost.material.opacity = 0; I.plane.constant = 0; }
    const k = (p, q, f = 30) => ({ p, q, f });
    if (t < SC.s6) {           // S5 conflict, pearl: left = planned bodily (with counter-moment), right = possible tipping
      L.root.visible = R.root.visible = true;
      const u = ramp(t, CUE.oshibku + 0.2, CUE.naklon + 0.6);            // both start moving right after hook 2
      this.poseIncisor(L, 0, crY, 1.6 * u);
      this.poseIncisor(R, 10 * u, tipY);
      L.ghost.material.opacity = R.ghost.material.opacity = 0.3 * ramp(t, CUE.oshibku, CUE.oshibku + 0.5);
      const push = ramp(t, SC.s5, SC.s6, (x) => x), orb = 8 * (push - 0.5);
      this.setCam(k([-1 + orb, 13 - 3 * push, 134 - 10 * push], [-1, 10, 0], 30));
    } else if (t < SC.s8) {    // S6-S7 single incisor, graphite: CR zone, line of action, arm, moment, tipping
      C.root.visible = true;
      const m = ramp(t, CUE.moment - 0.1, CUE.moment + 1.6);
      this.poseIncisor(C, 9 * m, tipY);
      C.ghost.material.opacity = 0.26 * m;
      const u = ramp(t, SC.s6, SC.s8, (x) => x);
      this.setCam(k([-6 + 12 * u, 12 - 2 * u, 100 - 14 * u], [0, 10, 0], 30));
    } else {                   // S8 pearl: uncompensated (left) vs compensating couple (right)
      L.root.visible = R.root.visible = true;
      const u = ramp(t, SC.s8 + 0.2, SC.s8 + 1.8), uR = ramp(t, CUE.kompensirovat + 0.75, CUE.kompensirovat + 2.0);   // right moves only with the full counter-moment
      this.poseIncisor(L, 10 * u, tipY);
      this.poseIncisor(R, 0, crY, 1.6 * uR);
      L.ghost.material.opacity = R.ghost.material.opacity = 0.3;
      const v = ramp(t, SC.s8, SC.s9, (x) => x);
      this.setCam(k([2 - 8 * v, 12, 122 - 10 * v], [-1, 10, 0], 30));
    }
  }

  // ---------- 2D overlay helpers ------------------------------------------------------------------------------
  arrow(a, b, col, w = 10, alpha = 1, head = 30) {
    const x = this.ctx, dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy); if (L < 2 || alpha <= 0.01) return;
    const ux = dx / L, uy = dy / L, hb = { x: b.x - ux * head, y: b.y - uy * head };
    x.save(); x.globalAlpha *= alpha; x.strokeStyle = col; x.fillStyle = col; x.lineWidth = w; x.lineCap = 'round';
    x.shadowColor = this.pearl ? 'rgba(0,0,0,0.18)' : 'rgba(0,0,0,0.65)'; x.shadowBlur = 10;
    x.beginPath(); x.moveTo(a.x, a.y); x.lineTo(hb.x, hb.y); x.stroke();
    x.beginPath(); x.moveTo(b.x, b.y); x.lineTo(hb.x - uy * head * 0.55, hb.y + ux * head * 0.55); x.lineTo(hb.x + uy * head * 0.55, hb.y - ux * head * 0.55); x.closePath(); x.fill();
    x.restore();
  }
  arc(c, r, a0, a1, col, w = 8, alpha = 1, ccw = false) {   // arrow-headed arc from angle a0 to a1 (radians, screen)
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
  path(pts, col, w = 5, alpha = 1, dash = null) {
    const x = this.ctx; if (alpha <= 0.01 || pts.length < 2) return;
    x.save(); x.globalAlpha *= alpha; x.strokeStyle = col; x.lineWidth = w; x.lineCap = 'round'; x.lineJoin = 'round'; if (dash) x.setLineDash(dash);
    x.beginPath(); x.moveTo(pts[0].x, pts[0].y); for (const p of pts.slice(1)) x.lineTo(p.x, p.y); x.stroke(); x.restore();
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
      const ax = Math.min(Math.max(anchor.x, bx), bx + w), ay = anchor.y < by ? by : by + h;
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
    x.shadowColor = this.pearl ? 'rgba(255,255,255,0.0)' : 'rgba(0,0,0,0.85)'; x.shadowBlur = this.pearl ? 0 : 12;
    x.fillText(text, px, py); x.restore();
  }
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

  // series identity (S2) and next-episode card (S11): integrated over the moving scene, top third
  bands(t) {   // soft graphite bands behind the top type block and the keyword row: type never sits on bright enamel
    if (this.pearl) return; const x = this.ctx;
    const topA = Math.max(t >= CUE.desyat - 0.3 && t < SC.s3 + 0.4 ? win(t, CUE.desyat - 0.3, SC.s3 + 0.4, 0.45, 0.5) : 0,
      t >= SC.s9 && t < SC.s10 ? win(t, CUE.q1 - 0.2, SC.s10, 0.4, 0.4) : 0, t >= SC.s11 ? win(t, SC.s11, OUTRO_T0 + 0.2, 0.5, 0.5) : 0, 0.55);
    let g = x.createLinearGradient(0, 0, 0, 680); g.addColorStop(0, `rgba(2,6,13,${0.92 * topA})`); g.addColorStop(0.6, `rgba(2,6,13,${0.6 * topA})`); g.addColorStop(1, 'rgba(2,6,13,0)');
    x.fillStyle = g; x.fillRect(0, 0, W, 680);
    let kw = 0; for (const k of KEYWORDS) { const s = keywordState(k, t); if (s) kw = Math.max(kw, s.alpha); }
    if (kw > 0 && !(t >= SC.s10 && t < SC.s11)) { x.save(); x.translate(495, 1470); x.scale(1, 0.42); g = x.createRadialGradient(0, 0, 0, 0, 0, 620);
      g.addColorStop(0, `rgba(2,6,13,${0.78 * kw})`); g.addColorStop(0.55, `rgba(2,6,13,${0.5 * kw})`); g.addColorStop(1, 'rgba(2,6,13,0)');
      x.fillStyle = g; x.fillRect(-620, -620, 1240, 1240); x.restore(); }
  }

  overlaySeries(t) {
    const ink = this.ink;
    const bar = (y, lit, a, pulse = 0) => {
      const x = this.ctx, n = 10, w = 52, g = 12, x0 = 495 - (n * w + (n - 1) * g) / 2;
      x.save(); x.globalAlpha *= a;
      for (let i = 0; i < n; i++) {
        x.fillStyle = i < lit ? ink.blue : 'rgba(255,255,255,0.22)';
        if (i === lit - 1 && pulse) x.globalAlpha = a * (0.6 + 0.4 * Math.sin(pulse * 7));
        x.beginPath(); x.roundRect(x0 + i * (w + g), y, w, 8, 4); x.fill(); x.globalAlpha = a;
      }
      x.restore();
    };
    const a2 = t >= CUE.desyat - 0.3 && t < SC.s3 + 0.4 ? win(t, CUE.desyat - 0.3, SC.s3 + 0.4, 0.45, 0.5) : 0;
    if (a2 > 0) {
      const e = easeOut((t - CUE.desyat + 0.3) / 0.7);
      this.label('ALIGNER SCIENCE', 495, 330 - 14 * (1 - e), 40, ink.sub, a2, 700, 9 + 4 * (1 - e));
      this.label('01/10', 495, 452 - 14 * (1 - e), 120, ink.text, a2, 800, 4);
      bar(492, 1, a2);
      this.label('10 ЭПИЗОДОВ · MASTER THE MECHANICS', 495, 560, 28, ink.sub, a2 * ramp(t, CUE.desyat + 0.2, CUE.desyat + 0.8), 600, 3);
    }
    const a11 = t >= SC.s11 ? win(t, SC.s11 + 0.2, OUTRO_T0 + 0.2, 0.5, 0.5) : 0;
    if (a11 > 0) {
      this.label('NEXT', 495, 360, 40, ink.sub, a11, 700, 10);
      this.label('ATTACHMENT MECHANICS', 495, 440, 54, ink.text, a11, 800, 3);
      this.label('02/10', 495, 540, 84, ink.blue, a11, 800, 4);
      bar(580, 2, a11, t);
    }
  }

  glow(p, col, r, a) {   // conditional contact zone: soft radial falloff (no hard polygon edge)
    if (a <= 0.01) return; const x = this.ctx; x.save(); x.globalAlpha *= a;
    const g = x.createRadialGradient(p.x, p.y, 0, p.x, p.y, r); g.addColorStop(0, col); g.addColorStop(0.55, col + '99'); g.addColorStop(1, col + '00');
    x.fillStyle = g; x.beginPath(); x.ellipse(p.x, p.y, r, r * 0.8, 0, 0, Math.PI * 2); x.fill(); x.restore();
  }
  overlayArch(t) {
    const ink = this.ink, pt = this.pt;
    if (this.patchA > 0.01) this.glow(this.proj(pt.contact), ink.blue, 70, Math.min(1, this.patchA * 1.3));
    if (t >= SC.s3 && t < SC.s4) {                       // digital activation
      const gc = this.ghost.geometry.boundingBox || (this.ghost.geometry.computeBoundingBox(), this.ghost.geometry.boundingBox);
      const g = this.proj(gc.getCenter(V3()).setY(gc.min.y + 2));
      this.chip('следующий этап плана\nшаг показан ×3 · схема', { x: 540, y: 1250 }, g, win(t, CUE.l4 + 0.2, SC.s4 + 0.2, 0.5, 0.4));
      this.chip('каппа сделана под это положение', { x: 540, y: 380 }, this.proj(pt.cej11.clone().add(pt.lab.clone().multiplyScalar(-0.6))), win(t, CUE.sleduyushchee + 0.6, SC.s4 + 0.2, 0.5, 0.4));
    }
    if (t >= SC.s4 && t < SC.s5) {                       // deformation -> force system
      this.chip('деформация ×3 · иллюстрация', { x: 540, y: 380 }, this.proj(pt.contact.clone().add(pt.lab.clone().multiplyScalar(0.9))), win(t, CUE.deformiruetsya + 0.4, CUE.sistemu, 0.4, 0.4));
      const c = pt.contact, f = ramp(t, CUE.sistemu - 0.15, CUE.sistemu + 0.5, easeOut);
      const a = this.proj(c.clone().add(pt.lab.clone().multiplyScalar(6))), b = this.proj(c);
      this.arrow(a, { x: lerp(a.x, b.x, f), y: lerp(a.y, b.y, f) }, ink.blue, 13, f, 38);
      this.chip('зона контакта · сила направлена орально', { x: 495, y: 1300 }, b, win(t, CUE.vosstanovit + 0.5, CUE.sistemu + 0.1, 0.4, 0.3));
      const rr = ramp(t, CUE.sistemu + 0.5, CUE.sistemu + 1.1);
      for (const n of [13, 12, 21, 22]) {
        const cc = this.crownC[n], d = V3(cc.x, 0, cc.z + 22).normalize();
        this.arrow(this.proj(cc.clone().add(d.clone().multiplyScalar(3.2))), this.proj(cc.clone().add(d.clone().multiplyScalar(9.5))), ink.orange, 10, rr, 30);
      }
      this.chip('реакция опоры · схема', { x: 540, y: 1270 }, this.proj(this.crownC[21].clone().add(V3(0, 0, 4))), win(t, CUE.sistemu + 0.6, SC.s5, 0.25, 0.15), { color: ink.orange });
    }
    if (t >= SC.s9 && t < SC.s10) this.overlayChecklist(t);
    if (t >= SC.s10 && t < SC.s11) {
      const a = win(t, CUE.attachmentov + 0.3, SC.s11, 0.4, 0.4);
      this.chip('аттачмент · схема', { x: 495, y: 1260 }, this.proj(pt.attTop), a);
      this.chip('рабочая поверхность и механика — в эпизоде 02', { x: 495, y: 380 }, null, win(t, CUE.zavtra - 0.2, SC.s11, 0.4, 0.4), { size: 28 });
    }
  }

  overlayChecklist(t) {
    const ink = this.ink, pt = this.pt;
    // the three questions build up as a numbered list in the upper third; the active one is bright
    this.label('три вопроса — протокол автора', 495, 555, 26, ink.sub, ramp(t, CUE.q1, CUE.q1 + 0.5) * (t < CUE.q3 + 0.3 ? 1 : 0), 600, 0.5);
    QUESTIONS.forEach((q, i) => {
      const a = ramp(t, q.at - 0.1, q.at + 0.4); if (a <= 0) return;
      const active = i === QUESTIONS.length - 1 ? t >= q.at : t >= q.at && t < QUESTIONS[i + 1].at;
      const y = 330 + i * 84, x0 = 120;
      const c = this.ctx; c.save(); c.globalAlpha *= a;
      c.fillStyle = active ? ink.blue : 'rgba(255,255,255,0.18)';
      c.beginPath(); c.arc(x0 + 26, y - 14, 28, 0, Math.PI * 2); c.fill();
      c.restore();
      this.label(String(q.n), x0 + 26, y - 1, 34, active ? '#ffffff' : ink.sub, a, 800, 0);
      this.label(q.text, x0 + 76, y, active ? 46 : 40, active ? ink.text : ink.sub, a * (active ? 1 : 0.85), 800, 1, 'left');
    });
    // Q1: contact surface (patch pulses; set in updateArch) + leader
    this.chip('поверхность контакта', { x: 540, y: 1270 }, this.proj(pt.contact), win(t, CUE.q1 + 0.3, CUE.q2, 0.4, 0.3));
    // Q2: vector (lingual) grows from the contact
    const f = t >= CUE.q2 ? ramp(t, CUE.q2, CUE.q2 + 0.6, easeOut) : 0;
    if (f > 0) {
      const c = pt.contact, a = this.proj(c.clone().add(pt.lab.clone().multiplyScalar(6))), b = this.proj(c);
      this.arrow(a, { x: lerp(a.x, b.x, f), y: lerp(a.y, b.y, f) }, ink.blue, 12, win(t, CUE.q2, CUE.l12 + 2.5, 0.2, 0.5), 34);
    }
    // Q3: root of 11 revealed (x-ray), possible path of crown and apex if the moment is not compensated (risk, red)
    const r = t >= CUE.q3 ? ramp(t, CUE.q3 + 0.4, CUE.q3 + 1.6) : 0;
    if (r > 0) {
      const ap = pt.api, inc = pt.inc11, cej = pt.cej11, len = this.st.length_mm;   // the Q3 tooth is the calibrated legacy 11
      const apex = inc.clone().add(ap.clone().multiplyScalar(len)), crot = inc.clone().add(ap.clone().multiplyScalar(len * this.st.crot_tipping_y / this.st.length_mm));   // = lab CoR (apical of the CR zone)
      const ax = V3().crossVectors(ap, pt.lab).normalize();
      const pathOf = (p0, deg) => Array.from({ length: 12 }, (_, i) => this.proj(p0.clone().sub(crot).applyAxisAngle(ax, THREE.MathUtils.degToRad(deg * i / 11)).add(crot)));
      // sign: the crown goes lingual (−labial)
      const test = inc.clone().sub(crot).applyAxisAngle(ax, 0.1).add(crot); const sg = (test.clone().sub(inc).dot(pt.lab) < 0) ? 1 : -1;
      const pc = pathOf(inc, 14 * sg * r), pa = pathOf(apex, 14 * sg * r);
      const alpha = win(t, CUE.q3 + 0.3, SC.s10, 0.4, 0.4);
      this.path(pc, ink.red, 5, alpha, [10, 9]); this.path(pa, ink.red, 5, alpha, [10, 9]);
      this.dot(pc[pc.length - 1], ink.red, 8, alpha); this.dot(pa[pa.length - 1], ink.red, 8, alpha);
      this.chip('путь корня\nбез контрмомента · схема', { x: 700, y: 760 }, pa[pa.length - 1], alpha, { color: ink.red, size: 28 });
      this.label('соседние зубы скрыты · схема', 495, 590, 26, ink.sub, alpha, 600, 0.5);
    }
  }

  boneSection(I) {   // schematic bone in the mid-sagittal plane (tooth frame, static: the tooth moves inside it)
    const x = this.ctx, bs = this.st.bone_section, P = this.pearl;
    const fill = (loops, col, a) => { x.save(); x.globalAlpha *= a; x.fillStyle = col; x.beginPath();
      for (const L of loops) L.forEach(([y, z], i) => { const p = this.incPt(I, [0, y, z], false); i ? x.lineTo(p.x, p.y) : x.moveTo(p.x, p.y); });
      x.fill('evenodd'); x.restore(); };
    fill(bs.trabecular, '#e6d9bd', P ? 0.55 : 0.32);
    fill(bs.cortical, '#cdbb94', P ? 0.75 : 0.7);
  }
  overlayLab(t) {
    const ink = this.ink, st = this.st, [L, R, C] = this.inc;
    for (const I of this.inc) if (I.root.visible) this.boneSection(I);
    const crLo = [0, st.cr_zone_y[0], st.cr[2]], crHi = [0, st.cr_zone_y[1], st.cr[2]];
    const zone = (I, a) => {   // conditional CR zone: soft ellipse along the axis + centre dot
      if (a <= 0.01) return; const p0 = this.incPt(I, crLo), p1 = this.incPt(I, crHi), c = this.incPt(I, st.cr), x = this.ctx;
      const L2 = Math.hypot(p1.x - p0.x, p1.y - p0.y) / 2 + 14, ang = Math.atan2(p1.y - p0.y, p1.x - p0.x);
      x.save(); x.globalAlpha *= a * 0.5; x.fillStyle = ink.cr; x.beginPath(); x.ellipse(c.x, c.y, L2, 20, ang, 0, Math.PI * 2); x.fill();
      x.globalAlpha = a; x.strokeStyle = ink.cr; x.lineWidth = 3; x.setLineDash([8, 7]); x.stroke(); x.restore();
      this.dot(c, ink.cr, 8, a);
    };
    const momentSign = (I) => {   // screen sense of r × F about the CR (same rule in S5–S8)
      const c = this.incPt(I, st.contact), d = this.incPt(I, [st.contact[0], st.contact[1], st.contact[2] + 8]), q = this.incPt(I, st.cr);
      const ux = c.x - d.x, uy = c.y - d.y, n = Math.hypot(ux, uy);
      return Math.sign((c.x - q.x) * (uy / n) - (c.y - q.y) * (ux / n)) || 1;
    };
    const forceArrow = (I, a, len = 150) => {
      const c = this.incPt(I, st.contact), d = this.incPt(I, [st.contact[0], st.contact[1], st.contact[2] + 8]);
      const ux = (c.x - d.x), uy = (c.y - d.y), n = Math.hypot(ux, uy);
      const tail = { x: c.x - ux / n * len, y: c.y - uy / n * len };   // tail labial, head at the contact pointing lingual
      // drawn from the labial side towards the crown: arrow head at the contact
      this.arrow({ x: c.x + (ux / n) * -len * -1, y: c.y + (uy / n) * -len * -1 }, c, ink.blue, 11, 0); // (no-op, keeps symmetry)
      this.arrow({ x: d.x + (d.x - c.x) / n * (len - n), y: d.y + (d.y - c.y) / n * (len - n) }, c, ink.blue, 11, a, 34);
      return { c, u: { x: -(d.x - c.x) / n, y: -(d.y - c.y) / n } };
    };
    const clampX = (v) => Math.min(Math.max(v, 230), 760);
    if (t < SC.s6) {                                       // S5 pearl comparison
      const a = ramp(t, SC.s5 + 0.15, SC.s5 + 0.7);
      this.label('ПЛАН', clampX(this.incPt(L, [0, -6, 0], false).x), 390, 46, ink.text, a, 800, 4);
      this.label('корпусное перемещение', clampX(this.incPt(L, [0, -6, 0], false).x), 440, 28, ink.sub, a, 600, 0.5);
      const b = ramp(t, SC.s5 + 0.3, SC.s5 + 0.9);
      this.label('ВОЗМОЖНО', clampX(this.incPt(R, [0, -6, 0], false).x), 390, 46, ink.red, b, 800, 4);
      this.label('наклон коронки', clampX(this.incPt(R, [0, -6, 0], false).x), 440, 28, ink.sub, b, 600, 0.5);
      // movement cues: left = parallel shift (two equal arrows crown + root), right = crown and apex opposite (red)
      const u = ramp(t, CUE.oshibku + 0.2, CUE.naklon + 0.6);
      const fa = ramp(t, SC.s5 + 0.2, SC.s5 + 0.7);
      for (const I of [L, R]) forceArrow(I, fa, 110);
      const cl = this.incPt(L, st.cr), cR = this.incPt(R, st.cr);
      const sg = momentSign(L), a0 = -Math.PI / 2 - sg * 1.2;
      this.arc(cl, 80, a0, a0 + sg * 2.2 * fa, ink.blue, 6, fa * 0.5);                 // moment of the force
      this.arc(cl, 132, a0 + sg * 2.4, a0 + sg * 2.4 - sg * 2.2 * fa, ink.blue, 12, fa);  // counter-moment: plan = bodily (outer, thicker)
      this.arc(cR, 90, a0, a0 + sg * 2.4 * fa, ink.blue, 9, fa);                          // single force: moment only
      const v = ramp(t, CUE.oshibku + 0.2, CUE.naklon + 0.6);
      const tr = (y, zz) => Array.from({ length: 10 }, (_, i) => { this.poseIncisor(R, 10 * v * i / 9, st.crot_tipping_y); return this.incPt(R, [0, y, zz]); });
      if (v > 0.02) { const pc = tr(0, 0), pa = tr(st.apex_y, st.cr[2]); this.poseIncisor(R, 10 * v, st.crot_tipping_y);
        this.path(pc, ink.red, 6, 0.95, [10, 7]); this.path(pa, ink.red, 6, 0.95, [10, 7]); this.dot(pc[9], ink.red, 8); this.dot(pa[9], ink.red, 8); }
      this.chip('исходное положение — контур', { x: 540, y: 1290 }, this.incPt(R, [0, 2, st.z_labial], false), win(t, CUE.naklon + 0.2, SC.s6, 0.4, 0.3), { size: 26 });
      this.label('схема · 11, вид сбоку · кость и периодонт условно', 495, 1375, 30, ink.sub, a, 600, 0.5);
    } else if (t < SC.s8) {                                // S6-S7: force, CR zone, line of action, arm, moment
      const fA = ramp(t, SC.s6 + 0.1, SC.s6 + 0.7), zA = ramp(t, CUE.centra - 0.2, CUE.centra + 0.4);
      const { c, u } = forceArrow(C, fA, 170);
      zone(C, zA);
      this.chip('центр сопротивления\nусловная зона', { x: 830, y: 520 }, this.incPt(C, st.cr), win(t, CUE.centra, SC.s8, 0.4, 0.3), { color: ink.cr, size: 28 });
      // line of action through the contact (dashed), perpendicular arm from the CR
      const la = ramp(t, CUE.mimo - 0.3, CUE.mimo + 0.4);
      this.dashed({ x: c.x - u.x * 520, y: c.y - u.y * 520 }, { x: c.x + u.x * 330, y: c.y + u.y * 330 }, ink.blue, 3.5, la * 0.8);
      const crp = this.incPt(C, st.cr), w2 = (crp.x - c.x) * u.x + (crp.y - c.y) * u.y, foot = { x: c.x + u.x * w2, y: c.y + u.y * w2 };
      const arm = ramp(t, CUE.centra + 0.3, CUE.centra + 0.9);
      this.path([crp, { x: lerp(crp.x, foot.x, arm), y: lerp(crp.y, foot.y, arm) }], ink.text, 4, arm);
      if (arm > 0.95) this.chip('плечо силы', { x: 230, y: (crp.y + foot.y) / 2 }, { x: (crp.x + foot.x) / 2, y: (crp.y + foot.y) / 2 }, win(t, CUE.centra + 0.8, SC.s8, 0.3, 0.3), { size: 26 });
      // moment: arc around the CR in the direction of the force about the CR (crown lingual -> sign from geometry)
      const m = ramp(t, CUE.moment - 0.15, CUE.moment + 0.6);
      const cross = (foot.x - crp.x) * u.y - (foot.y - crp.y) * u.x;     // screen z of r × F
      const s = Math.sign(cross) || 1, a0 = -Math.PI / 2 - s * 1.2;
      this.arc(crp, 150, a0, a0 + s * 2.6 * m, ink.blue, 13, m, false);
      // paths of the crown tip and apex during the rotation (risk, red)
      const tip = ramp(t, CUE.moment - 0.1, CUE.moment + 1.6);
      if (tip > 0) {
        const tr = (y, zz) => Array.from({ length: 10 }, (_, i) => { this.poseIncisor(C, 9 * tip * i / 9, st.crot_tipping_y); return this.incPt(C, [0, y, zz]); });
        const pc = tr(0, 0), pa = tr(st.apex_y, st.cr[2]); this.poseIncisor(C, 9 * tip, st.crot_tipping_y);
        this.path(pc, ink.red, 7, 0.95, [12, 8]); this.path(pa, ink.red, 7, 0.95, [12, 8]);
        this.dot(this.incPt(C, [0, st.crot_tipping_y, st.cr[2]]), ink.crot, 20, tip, true); this.dot(this.incPt(C, [0, st.crot_tipping_y, st.cr[2]]), ink.crot, 5, tip);
        { const rp = this.incPt(C, [0, st.crot_tipping_y, st.cr[2]]); this.chip('центр вращения · условно', { x: Math.min(rp.x + 250, 720), y: rp.y - 110 }, rp, win(t, CUE.moment + 0.2, SC.s8, 0.25, 0.3), { size: 28 }); }
      }
      this.label('схема · 11, вид сбоку · статика без расчёта напряжений', 495, 1375, 30, ink.sub, fA, 600, 0.5);
    } else {                                                // S8: uncompensated vs compensating
      const a = ramp(t, SC.s8 + 0.1, SC.s8 + 0.6);
      const xl = clampX(this.incPt(L, [0, -6, 0], false).x), xr = clampX(this.incPt(R, [0, -6, 0], false).x);
      this.label('МОМЕНТ НЕ', xl, 370, 32, ink.red, a, 800, 1); this.label('КОМПЕНСИРОВАН', xl, 412, 32, ink.red, a, 800, 2);
      this.label('ЕСТЬ', xr, 370, 32, ink.blue, a, 800, 1); this.label('КОНТРМОМЕНТ', xr, 412, 32, ink.blue, a, 800, 2);
      for (const I of [L, R]) forceArrow(I, a, 120);
      const cl = this.incPt(L, st.cr), crr = this.incPt(R, st.cr);
      // moment direction from the geometry (same as S7), counter-moment opposite
      const c = this.incPt(L, st.contact), d = this.incPt(L, [st.contact[0], st.contact[1], st.contact[2] + 8]);
      const ux = (c.x - d.x), uy = (c.y - d.y), n = Math.hypot(ux, uy);
      const s = Math.sign((c.x - cl.x) * (uy / n) - (c.y - cl.y) * (ux / n)) || 1, a0 = -Math.PI / 2 - s * 1.2;
      this.arc(cl, 90, a0, a0 + s * 2.4 * a, ink.blue, 9, a);
      const m2 = ramp(t, CUE.kompensirovat, CUE.kompensirovat + 0.7);
      this.arc(crr, 90, a0, a0 + s * 2.4 * a, ink.blue, 6, a * 0.55);
      this.arc(crr, 120, a0 + s * 2.6, a0 + s * 2.6 - s * 2.4 * m2, ink.blue, 9, m2);
      const ae = a0 + s * 2.6 - s * 2.4 * m2; this.chip('контрмомент', { x: Math.min(xr, 700), y: 1180 }, { x: crr.x + 120 * Math.cos(ae), y: crr.y + 120 * Math.sin(ae) }, win(t, CUE.kompensirovat + 0.4, SC.s9, 0.4, 0.3), { color: ink.blue, size: 26 });
      this.label('контрмомент — в следующих эпизодах · схема', 495, 1375, 30, ink.sub, a, 600, 0.5);
    }
  }

  grab(type = 'image/jpeg', q = 0.95) { return this.out.toDataURL(type, q); }
}
