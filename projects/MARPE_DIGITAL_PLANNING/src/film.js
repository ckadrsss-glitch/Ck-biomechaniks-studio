// CK BIOMECHANICS STUDIO · MARPE — от анатомии к аппарату. Deterministic Three.js film (window.CK contract).
// Real case: pre-treatment intraoral scan (full resolution) + CAD project of the individual MARPE (9 components,
// 7 used: 4 mini-screws, 2 frame halves, expansion screw), registered with Open3D (scripts/register.py).
// Schematic parts are labelled on screen: the bone section (scene 5) and the expansion principle (scene 7).
// No measurements on screen, no FEM, no forces in numbers.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { BRAND, backgroundCanvas, drawOutro } from '/legacy/ck-biomechanics-3d/ck-core/web/brand.js';
import { TOP } from '/legacy/ck-biomechanics-3d/ck-core/web/caption.js';
import { keywordState, fitFontPx } from '/legacy/ck-biomechanics-3d/ck-core/web/kinetic.js';
import { DURATION, FPS, OUTRO_T0, SC, TITLES, CHECK, SUBS, W as cue, clamp01, smooth, easeInOut, easeOut, lerp, ramp, win } from './timeline.js';

const W = BRAND.width, H = BRAND.height, F = 'Montserrat, sans-serif';
const CASE = '/projects/MARPE_DIGITAL_PLANNING/case_local/';
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const INK = { text: '#ffffff', sub: 'rgba(235,242,255,0.80)', blue: '#4AA3FF', green: '#46D39A', orange: '#FF9A3C', red: '#E56B52',
  chip: 'rgba(6,16,31,0.72)', chipLine: 'rgba(255,255,255,0.26)' };
const COL = { white: INK.text, blue: INK.blue, green: INK.green };
const P = new URLSearchParams(location.search);

// ---------- camera keys: Catmull-Rom through keys, eased ----------------------------------------------------------
function cr(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return 0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
}
function camAt(keys, t) {   // keys: [{t, p, q, u?, f}]
  const n = keys.length;
  const k = (o) => ({ p: o.p, q: o.q, u: o.u || [0, 1, 0], f: o.f });
  if (t <= keys[0].t) return k(keys[0]); if (t >= keys[n - 1].t) return k(keys[n - 1]);
  let i = 0; while (keys[i + 1].t < t) i++;
  const K = [keys[Math.max(0, i - 1)], keys[i], keys[i + 1], keys[Math.min(n - 1, i + 2)]].map(k);
  const s = (t - keys[i].t) / (keys[i + 1].t - keys[i].t), u = easeInOut(s) * 0.75 + 0.25 * s;
  const m = (a) => [0, 1, 2].map((j) => cr(K[0][a][j], K[1][a][j], K[2][a][j], K[3][a][j], u));
  return { p: m('p'), q: m('q'), u: m('u'), f: cr(K[0].f, K[1].f, K[2].f, K[3].f, u) };
}

// ---------- shader helpers ---------------------------------------------------------------------------------------
const NOISE = `
float h3(vec3 p){ p = fract(p * 0.3183099 + vec3(0.1, 0.2, 0.3)); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float vnoise(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }`;

async function loadBin(name, meta) {
  const buf = await fetch(CASE + 'build/' + name + '.bin').then((r) => r.arrayBuffer());
  const g = new THREE.BufferGeometry(); let o = 0;
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(buf, o, meta.nv * 3), 3)); o += meta.nv * 12;
  g.setIndex(new THREE.BufferAttribute(new Uint32Array(buf, o, meta.nf * 3), 1)); o += meta.nf * 12;
  for (const [k, d] of Object.entries(meta.attrs)) { g.setAttribute('a_' + k, new THREE.BufferAttribute(new Float32Array(buf, o, meta.nv * d), d)); o += meta.nv * d * 4; }
  g.computeVertexNormals(); g.computeBoundingBox(); return g;
}
const loadImg = (src) => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });

export class Film {
  constructor() { this.out = document.createElement('canvas'); this.out.width = W; this.out.height = H; this.ctx = this.out.getContext('2d'); }

  async init() {
    const r = this.renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, alpha: true, premultipliedAlpha: false });
    r.setClearColor(0x000000, 0);
    r.setSize(W, H, false); r.setPixelRatio(1);
    r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.0; r.outputColorSpace = THREE.SRGBColorSpace;
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.localClippingEnabled = true;
    this.env = this.studioEnv();
    const bgt = new THREE.CanvasTexture(backgroundCanvas()); bgt.colorSpace = THREE.SRGBColorSpace; this.bgTex = bgt;
    this.camera = new THREE.PerspectiveCamera(28, W / H, 5, 4000);
    this.case = await fetch(CASE + 'build/case.json').then((x) => x.json());
    const meta = this.case.meta, G = {};
    await Promise.all(Object.keys(meta).filter((k) => k !== 'maxilla').map(async (k) => { G[k] = await loadBin(/^(screw|frame|exp)/.test(k) ? 'part_' + k : k, meta[k]); }));
    this.G = G;
    [this.imgCor, this.imgSag, this.imgPhoto] = await Promise.all(['IMG_6197', 'IMG_6198', 'IMG_6199'].map((n) => loadImg(CASE + 'input/' + n + '.jpeg')));
    this.buildCase(); this.buildLab();
    await Promise.all([document.fonts.load(`800 60px ${F}`), document.fonts.load(`600 30px ${F}`), document.fonts.load(`500 28px ${F}`), document.fonts.load('500 28px Inter')]);
  }

  studioEnv() {   // studio softboxes for polished steel (reflections readable on a dark set)
    const s = new THREE.Scene(); s.background = new THREE.Color('#0b0f16');
    const box = (w, h, c, i, p, look) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), side: THREE.DoubleSide }));
      m.position.set(...p); m.lookAt(...look); s.add(m); };
    box(6, 2.2, '#ffffff', 5, [0, 4, 3], [0, 0, 0]); box(1.4, 6, '#dfe9ff', 3.2, [-4.5, 1, -1], [0, 0, 0]);
    box(1.4, 6, '#fff3e6', 2.6, [4.5, 0.5, 1], [0, 0, 0]); box(8, 1.2, '#9cc3ff', 1.2, [0, -3.5, -3], [0, 0, 0]);
    box(3, 3, '#ffffff', 1.5, [0, 0.5, -5], [0, 0, 0]);
    const pm = new THREE.PMREMGenerator(this.renderer); const e = pm.fromScene(s, 0.03).texture; pm.dispose(); return e;
  }

  // ---------- materials ---------------------------------------------------------------------------------------
  tissue() {   // enamel / gingiva by the display mask; scan build-up, T-zone glow, x-ray opacity in one shader
    const m = new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.5, clearcoat: 0.55, clearcoatRoughness: 0.22, sheen: 0.25,
      sheenColor: new THREE.Color('#ffd9cf'), sheenRoughness: 0.55, specularIntensity: 0.75, envMap: this.env, envMapIntensity: 0.55, transparent: true, side: THREE.DoubleSide });
    const u = m.userData.u = { uScan: { value: 1 }, uLine: { value: -99 }, uNat: { value: 1 }, uTZ: { value: 0 }, uOp: { value: 1 }, uPal: { value: 0 }, uTime: { value: 0 }, uSplit: { value: 0 } };
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, u);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
        attribute float a_tooth; attribute float a_tzone; attribute float a_order; attribute float a_palate;
        varying float vT; varying float vZ; varying float vO; varying float vP; varying vec3 vW;`)
        .replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
        vT = a_tooth; vZ = a_tzone; vO = a_order; vP = a_palate; vW = (modelMatrix * vec4(transformed, 1.0)).xyz;`);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
        varying float vT; varying float vZ; varying float vO; varying float vP; varying vec3 vW;
        uniform float uScan, uLine, uNat, uTZ, uOp, uPal, uTime, uSplit; ${NOISE}`)
        .replace('#include <color_fragment>', `#include <color_fragment>
        float tm = smoothstep(0.35, 0.65, vT);
        vec3 gum = mix(vec3(0.74, 0.40, 0.41), vec3(0.82, 0.50, 0.50), vnoise(vW * 1.3));
        gum = mix(gum, vec3(0.88, 0.62, 0.60), 0.35 * vP);
        vec3 ena = mix(vec3(0.93, 0.89, 0.81), vec3(0.97, 0.95, 0.90), smoothstep(10.0, 14.0, -vW.y + 22.0));
        vec3 nat = mix(gum, ena, tm);
        vec3 scanc = vec3(0.70, 0.78, 0.88);
        diffuseColor.rgb = mix(scanc, nat, uNat);
        // scan build-up: patches (teeth first, then gingiva, palate last), threshold vs progress
        float th = 0.62 * vO + 0.22 * vnoise(vW * 0.55) + 0.16 * (1.0 - tm) + 0.10 * vP;
        float rev = uScan * 1.25 - th;
        if (rev < 0.0) discard;
        float edge = 1.0 - smoothstep(0.0, 0.05, rev);`)
        .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = mix(mix(0.52, 0.30, tm), 0.6, 1.0 - uNat);`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float line = exp(-pow((vW.z - uLine) / 0.35, 2.0));
        totalEmissiveRadiance += vec3(0.29, 0.64, 1.0) * (1.6 * edge * step(uScan, 0.999) + 2.2 * line);
        float tz = smoothstep(0.08, 0.9, vZ) * uTZ;
        totalEmissiveRadiance += vec3(0.20, 0.55, 1.0) * tz * (0.55 + 0.08 * sin(uTime * 3.0));`)
        .replace('#include <opaque_fragment>', `#include <opaque_fragment>
        gl_FragColor.rgb = mix(gl_FragColor.rgb, gl_FragColor.rgb * (1.0 - 0.45 * tz) + vec3(0.12, 0.42, 0.95) * 0.55 * tz, 1.0);
        gl_FragColor.a = uOp;`);
    };
    return m;
  }

  steel(color = '#c7ccd4', rough = 0.17) {   // polished surgical steel + growth reveal from up to 4 seeds
    const m = new THREE.MeshPhysicalMaterial({ color, metalness: 1, roughness: rough, envMap: this.env, envMapIntensity: 1.35, clearcoat: 0.25, clearcoatRoughness: 0.1, side: THREE.DoubleSide });
    const u = m.userData.u = { uGrow: { value: 1e4 }, uSeeds: { value: [V3(0, 0, 0), V3(0, 0, 0), V3(0, 0, 0), V3(0, 0, 0)] }, uGlow: { value: 0 }, uFade: { value: 1 } };
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, u);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;')
        .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 vW; uniform float uGrow, uGlow, uFade; uniform vec3 uSeeds[4];`)
        .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
        float dmin = 1e4; for (int i = 0; i < 4; i++) dmin = min(dmin, distance(vW, uSeeds[i]));
        if (dmin > uGrow) discard;
        float rim = 1.0 - smoothstep(0.0, 1.6, uGrow - dmin);`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += vec3(0.29, 0.64, 1.0) * (2.4 * rim * step(uGrow, 999.0) + uGlow);`)
        .replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.a *= uFade;');
    };
    m.transparent = true;
    return m;
  }

  // ---------- the patient: scan + appliance ---------------------------------------------------------------------
  buildCase() {
    const S = this.scene = new THREE.Scene(); S.environment = this.env;
    const c = this.case, G = this.G; this.x0 = c.midline_x;
    this.tis = this.tissue();
    const half = (g, s) => { const grp = new THREE.Group(); const m = new THREE.Mesh(g, this.tis); m.castShadow = m.receiveShadow = true; grp.add(m); grp.userData.s = s; return grp; };
    this.hM = half(G.maxilla_m, -1); this.hP = half(G.maxilla_p, 1); S.add(this.hM, this.hP);
    this.sideGroup = (s) => (s < 0 ? this.hM : this.hP);
    // appliance parts (rigid, CAD geometry untouched); each attached to the half of its side
    this.mat = { screw: this.steel('#cdd2d9', 0.2), frameA: this.steel(), frameB: this.steel(), exp: this.steel('#d3d7dd', 0.14) };
    this.screws = {};
    for (const n of ['screw_1', 'screw_2', 'screw_3', 'screw_4']) {
      const sc = c.screws[n], s = sc.side === '-x' ? -1 : 1;
      const holder = new THREE.Group(); const m = new THREE.Mesh(G[n], this.steel('#cdd2d9', 0.2)); m.castShadow = true; holder.add(m);
      this.sideGroup(s).add(holder);
      const head = V3(...sc.head), tip = V3(...sc.tip), ax = V3(...sc.axis_head_to_tip);
      const entry = sc.surface_hits.length ? V3(...sc.surface_hits[0][1]) : head.clone().addScaledVector(ax, 5.4);
      this.screws[n] = { holder, mesh: m, head, tip, ax, entry, s };
    }
    const fa = new THREE.Mesh(G.frame_a, this.mat.frameA), fb = new THREE.Mesh(G.frame_b, this.mat.frameB);
    fa.castShadow = fb.castShadow = true;
    const sa = c.parts.frame_a.side === '-x' ? -1 : 1;
    this.sideGroup(sa).add(fa); this.sideGroup(-sa).add(fb); this.frames = [fa, fb];
    // expansion screw body: two rigid halves by clipping at the mid-sagittal plane (masking, geometry untouched)
    const pl = (s) => new THREE.Plane(V3(s, 0, 0), -s * this.x0);   // keeps s*(x - x0) >= 0
    this.expMats = [-1, 1].map((s) => { const m = this.steel('#d3d7dd', 0.14); m.clippingPlanes = [pl(s)]; return m; });
    this.expM = new THREE.Mesh(G.expander, this.expMats[0]); this.expP = new THREE.Mesh(G.expander, this.expMats[1]);
    this.hM.add(this.expM); this.hP.add(this.expP);
    this.expC = V3(...c.expander.centre);
    // lights
    const key = new THREE.DirectionalLight('#fff4e8', 2.3); key.position.set(-60, -90, 120); key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048); Object.assign(key.shadow.camera, { left: -50, right: 50, top: 50, bottom: -50, near: 10, far: 400 });
    key.shadow.bias = -0.0005; key.shadow.radius = 4; key.target.position.set(0, 20, 0); S.add(key.target);
    const rim = new THREE.DirectionalLight('#9cc8ff', 2.0); rim.position.set(80, 40, -100);
    const rim2 = new THREE.DirectionalLight('#ffe9d6', 1.0); rim2.position.set(-90, 10, -60);
    const fill = new THREE.DirectionalLight('#ffffff', 0.7); fill.position.set(70, -60, 40);
    S.add(key, rim, rim2, fill, new THREE.HemisphereLight('#ffffff', '#1b2a44', 0.35));
    this.key = key;
  }

  // ---------- scene 5: schematic palatal section (ILLUSTRATIVE, not the patient's anatomy) ---------------------
  buildLab() {
    const S = this.lab = new THREE.Scene(); S.environment = this.env;
    const NX = 120, X0 = -17, X1 = 17, D = 14;   // block x range, depth (z from -D to 0 = cut face)
    // layer boundaries y(x): bone height lower on the right (thin palate) -> same screw reaches the nasal cortex
    const yb = {
      m0: () => 0,
      m1: (x) => 2.6 + 0.25 * Math.sin(x * 0.35),                         // mucosa surface -> palatal cortex
      c1: (x) => 2.6 + 0.25 * Math.sin(x * 0.35) + 1.3,
      c2: (x) => lerp(13.6, 9.7, smooth((x + 6) / 12)) + 0.2 * Math.sin(x * 0.5),   // cancellous -> nasal cortex
      n1: (x) => lerp(13.6, 9.7, smooth((x + 6) / 12)) + 0.2 * Math.sin(x * 0.5) + 1.25,
      n2: (x) => lerp(13.6, 9.7, smooth((x + 6) / 12)) + 0.2 * Math.sin(x * 0.5) + 1.25 + 0.7,
    };
    this.yb = yb;
    const slab = (lo, hi) => {   // closed slab between two height functions, z in [-D, 0]
      const pos = [], idx = []; const xs = Array.from({ length: NX + 1 }, (_, i) => lerp(X0, X1, i / NX));
      const add = (p) => (pos.push(...p), pos.length / 3 - 1);
      const quad = (a, b, c2, d) => idx.push(a, b, c2, a, c2, d);
      const front = [], back = [];
      for (const x of xs) front.push([add([x, lo(x), 0]), add([x, hi(x), 0])]);
      for (const x of xs) back.push([add([x, lo(x), -D]), add([x, hi(x), -D])]);
      for (let i = 0; i < NX; i++) {
        quad(front[i][0], front[i + 1][0], front[i + 1][1], front[i][1]);          // cut face
        quad(back[i][1], back[i + 1][1], back[i + 1][0], back[i][0]);
        quad(front[i][1], front[i + 1][1], back[i + 1][1], back[i][1]);            // top
        quad(back[i][0], back[i + 1][0], front[i + 1][0], front[i][0]);            // bottom
      }
      quad(back[0][0], front[0][0], front[0][1], back[0][1]); quad(front[NX][0], back[NX][0], back[NX][1], front[NX][1]);
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
      return g.toNonIndexed();
    };
    const mat = (c, o = {}) => new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.6, envMap: this.env, envMapIntensity: 0.5, flatShading: false, ...o });
    const trab = this.trabTex();
    const L = this.layers = {
      mucosa: new THREE.Mesh(slab(yb.m0, yb.m1), mat('#c9767a', { roughness: 0.45, clearcoat: 0.4, sheen: 0.5, sheenColor: new THREE.Color('#ffc2b8') })),
      cort1: new THREE.Mesh(slab(yb.m1, yb.c1), mat('#ece3cf', { roughness: 0.35 })),
      canc: new THREE.Mesh(slab(yb.c1, yb.c2), mat('#d8c7a4', { map: trab, roughness: 0.8 })),
      cort2: new THREE.Mesh(slab(yb.c2, yb.n1), mat('#ece3cf', { roughness: 0.35 })),
      nasal: new THREE.Mesh(slab(yb.n1, yb.n2), mat('#c98488', { roughness: 0.5, sheen: 0.4 })),
    };
    for (const m of Object.values(L)) { m.geometry.computeVertexNormals(); this.uvXY(m.geometry); m.castShadow = m.receiveShadow = true; S.add(m); }
    // real CAD mini-screw (screw_1 geometry) in a local frame: head -> tip along +y, entry (thread start) at y = 0
    const sc = this.case.screws.screw_1, head = V3(...sc.head), ax = V3(...sc.axis_head_to_tip);
    const q = new THREE.Quaternion().setFromUnitVectors(ax, V3(0, 1, 0));
    const mk = (x) => {
      const piv = new THREE.Group(); const spin = new THREE.Group(); piv.add(spin);
      const m = new THREE.Mesh(this.G.screw_1, this.steel('#cfd4db', 0.18)); m.castShadow = true;
      // local frame: head at the origin, axis -> +y, thread start (5.5 mm from the head) at y = 0 (mucosa surface)
      m.position.copy(head.clone().negate());
      const inner = new THREE.Group(); inner.quaternion.copy(q); inner.add(m); inner.position.y = -5.5; spin.add(inner);
      piv.position.set(x, 0, 0); S.add(piv); return { piv, spin, x };
    };
    this.labScrews = [mk(-8.5), mk(8.5)];
    this.labLen = sc.length_cad_mm;   // tip at y = length - 5.5
    // green cortical contact collars (on the cut face, around the screw inside each cortex)
    const collar = (x, lo, hi) => {
      const g = new THREE.PlaneGeometry(6.0, 1, 1, 1); const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: '#2fd08a', alphaMap: this.softTex(), transparent: true, opacity: 0, depthWrite: false, toneMapped: false }));
      const y0 = lo(x), y1 = hi(x); m.scale.y = y1 - y0; m.position.set(x, (y0 + y1) / 2, 0.06); S.add(m); return m;
    };
    this.collars = { aPal: collar(-8.5, yb.m1, yb.c1), bPal: collar(8.5, yb.m1, yb.c1), bNas: collar(8.5, yb.c2, yb.n1) };
    const key = new THREE.DirectionalLight('#fff4e8', 2.4); key.position.set(-30, 50, 60); key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048); Object.assign(key.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 5, far: 200 });
    const rim = new THREE.DirectionalLight('#9cc8ff', 1.8); rim.position.set(40, 30, -60);
    const fill = new THREE.DirectionalLight('#ffffff', 0.8); fill.position.set(30, -10, 50);
    S.add(key, rim, fill, new THREE.HemisphereLight('#ffffff', '#1b2a44', 0.4));
  }
  softTex() { if (this._soft) return this._soft; const c = document.createElement('canvas'); c.width = 128; c.height = 8; const x = c.getContext('2d');
    const g = x.createLinearGradient(0, 0, 128, 0); g.addColorStop(0, '#000'); g.addColorStop(0.3, '#fff'); g.addColorStop(0.7, '#fff'); g.addColorStop(1, '#000');
    x.fillStyle = g; x.fillRect(0, 0, 128, 8); return (this._soft = new THREE.CanvasTexture(c)); }
  uvXY(g) { const p = g.attributes.position, uv = []; for (let i = 0; i < p.count; i++) uv.push(p.getX(i) / 9 + p.getZ(i) / 9, p.getY(i) / 9); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); }
  trabTex() {   // procedural trabecular (cancellous) pattern: pores in a bone matrix — schematic texture
    const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d');
    x.fillStyle = '#e2d3b2'; x.fillRect(0, 0, 512, 512);
    let s = 7; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 300; i++) {
      const px = rnd() * 512, py = rnd() * 512, r = 5 + rnd() * 12;
      x.fillStyle = `rgba(${165 + rnd() * 25 | 0},${118 + rnd() * 20 | 0},${92 + rnd() * 20 | 0},${0.35 + rnd() * 0.25})`;
      x.beginPath(); x.ellipse(px, py, r, r * (0.5 + rnd() * 0.6), rnd() * 3.14, 0, 6.283); x.fill();
      for (const [dx, dy] of [[512, 0], [-512, 0], [0, 512], [0, -512]]) { x.beginPath(); x.ellipse(px + dx, py + dy, r, r * 0.7, 0, 0, 6.283); x.fill(); }
    }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t;
  }

  // ---------- per-frame state ---------------------------------------------------------------------------------
  renderFrame(i) { this.renderTime(i / FPS); }
  setCam(k) {
    const c = this.camera; c.position.set(...k.p); c.up.set(...k.u).normalize(); c.lookAt(...k.q); c.fov = k.f; c.updateProjectionMatrix(); c.updateMatrixWorld();
  }
  proj(v) { const p = v.clone().project(this.camera); return { x: (p.x + 1) / 2 * W, y: (1 - p.y) / 2 * H, z: p.z }; }

  renderTime(t) {
    this.t = t;
    const x = this.ctx; x.clearRect(0, 0, W, H); x.drawImage(backgroundCanvas(), 0, 0);
    const mode = this.mode = t < 2.75 ? 'case' : t < SC.s2 ? 'img' : t < SC.s4 - 0.05 ? 'case' : t < SC.s5 ? 'img' : t < SC.s6 ? 'lab' : t < SC.s8 + 2.6 ? 'case' : 'photo';
    if (mode === 'case' || (mode === 'photo' && t < SC.s8 + 3.3)) { this.stateCase(t); this.renderer.render(this.scene, this.camera); x.drawImage(this.renderer.domElement, 0, 0, W, H); }
    if (mode === 'lab') { this.stateLab(t); this.renderer.render(this.lab, this.camera); x.drawImage(this.renderer.domElement, 0, 0, W, H); }
    this.overlay(t);
    if (t >= OUTRO_T0) drawOutro(x, t - OUTRO_T0);
  }

  // case scene (scenes 1, 2, 3, 6, 7, 8)
  stateCase(t) {
    const u = this.tis.userData.u, scr = Object.values(this.screws);
    u.uTime.value = t;
    // defaults
    let maxV = true, scan = 1, nat = 1, tz = 0, op = 1, line = -99, appV = false, grow = 1e4, expA = 0;
    let screwOff = 0, screwV = false, frameV = false, expV = false, glow = 0;
    let keys;
    if (t < SC.s2) {                     // S1 hook: isolated appliance in macro (CAD), the maxilla hidden
      maxV = false; appV = screwV = frameV = expV = true;
      keys = [
        { t: 0, p: [-22, -38, 30], q: [0.5, 23, -7], u: [0, 0.45, 1], f: 28 },
        { t: 1.35, p: [34, -32, -10], q: [12, 19, -13], u: [0, 0.7, 0.6], f: 26 },
        { t: 2.75, p: [37, 8, -39], q: [18.7, 18.7, -17.3], u: [0, 1, 0], f: 24 },
      ];
    } else if (t < SC.s3) {              // S2 intraoral scan build-up -> occlusal view, hand-over to the technician
      const s0 = SC.s2;
      scan = ramp(t, s0 - 0.1, s0 + 4.0, (v) => 1 - Math.pow(1 - clamp01(v), 1.6)); nat = ramp(t, s0 + 3.0, s0 + 5.2);
      line = scan < 1 ? lerp(-34, 32, ((t - s0 - 0.1) / 1.4) % 1) : -99;
      keys = [
        { t: s0, p: [-115, -75, 215], q: [0, 18, -2], u: [0, 0.9, 0.3], f: 28 },
        { t: s0 + 3.6, p: [-70, -215, 150], q: [0, 20, 0], u: [0, 0.6, 1], f: 28 },
        { t: SC.s3, p: [0, -292, 10], q: [0, 21, -1], u: [0, 0.05, 1], f: 28 },
      ];
    } else if (t < SC.s4) {              // S3 T-zone + entry points -> push to one entry point
      tz = ramp(t, cue('тэ-зона') - 1.4, cue('тэ-зона') + 0.3) * (1 - 0.6 * ramp(t, 16.9, 17.6));
      const e = this.screws.screw_1.entry;
      keys = [
        { t: SC.s3, p: [0, -292, 10], q: [0, 21, -1], u: [0, 0.05, 1], f: 28 },
        { t: 16.8, p: [0, -235, 4], q: [0, 23, -4], u: [0, 0.05, 1], f: 28 },
        { t: SC.s4, p: [e.x - 1, e.y - 150, e.z + 4], q: [e.x, e.y, e.z], u: [0, 0.05, 1], f: 26 },
      ];
    } else if (t < SC.s7) {              // S6 design: points -> axes -> screws -> frame from the screws -> expander -> macro
      const s0 = SC.s6;
      const tS = cue('длины', 1, 38) - 0.2, tF = cue('проектируем'), tE = cue('конструкцию');
      screwV = t > tS; screwOff = 9 * (1 - ramp(t, tS, tS + 1.2));
      appV = true; frameV = t > tF - 0.1; expV = t > tE - 0.3;
      grow = lerp(0, 34, ramp(t, tF - 0.1, tE + 1.4, (v) => v));
      op = lerp(1, 0.58, ramp(t, tS - 0.5, tS + 0.4)) + 0.42 * ramp(t, tE + 1.6, tE + 2.4);
      op = lerp(op, 0.45, win(t, 46.3, 49.7, 0.6, 0.6));
      keys = [
        { t: s0, p: [-30, -215, 95], q: [0, 23, -5], u: [0, 0.3, 1], f: 28 },
        { t: tS + 1.2, p: [-78, -172, 86], q: [0, 24, -6], u: [0, 0.35, 1], f: 28 },
        { t: tE + 1.5, p: [-100, -138, 122], q: [0, 22, -4], u: [0, 0.6, 1], f: 28 },
        { t: 46.6, p: [-16, -30, 30], q: [1, 23, -6], u: [0, 0.45, 1], f: 28 },
        { t: 48.4, p: [46, -2, -22], q: [18.7, 18.7, -17.3], u: [0, 1, 0.2], f: 26 },
        { t: SC.s7, p: [0, -285, 45], q: [0, 21, -3], u: [0, 0.15, 1], f: 28 },
      ];
    } else {                             // S7 expansion principle, S8 frontal view -> photo
      appV = screwV = frameV = expV = true;
      expA = ramp(t, SC.s7 + 1.3, SC.s7 + 4.4);
      keys = [
        { t: SC.s7, p: [0, -285, 45], q: [0, 21, -3], u: [0, 0.15, 1], f: 28 },
        { t: SC.s8 - 0.2, p: [0, -255, 40], q: [0, 21, -3], u: [0, 0.15, 1], f: 28 },
        { t: SC.s8 + 2.3, p: [0, 16, 372], q: [0, 15, 8], u: [0, 1, 0], f: 28 },
      ];
    }
    const k = camAt(keys, t); this.setCam(k);
    const vy = t < SC.s2 ? lerp(0, 60, ramp(t, 1.0, 2.7)) : (t > 45.8 && t < 49.6 ? lerp(140, 70, win(t, 45.8, 49.6, 0.8, 1.0)) : 140);
    this.camera.setViewOffset(W, H, 0, vy, W, H); this.camera.updateProjectionMatrix(); this.vy = vy;
    if (t >= SC.s8) this.alignPhotoView(t);
    u.uScan.value = scan; u.uNat.value = nat; u.uTZ.value = tz; u.uOp.value = op; u.uLine.value = line;
    this.tis.depthWrite = op > 0.98; this.tis.transparent = op < 0.999;
    this.hM.children[0].visible = this.hP.children[0].visible = maxV;
    // expansion: rigid halves (teeth, screws, frame half, expander half) translate apart — principle only
    const d = 1.15 * expA; this.hM.position.x = -d; this.hP.position.x = d;
    // design order: screws slide along their own planned axes (no arbitrary motion)
    const aF = t > SC.s8 ? 1 - ramp(t, SC.s8 + 0.2, SC.s8 + 1.2) : 1;
    for (const m of [this.mat.frameA, this.mat.frameB, ...this.expMats]) m.userData.u.uFade.value = aF;
    for (const s of scr) {
      s.holder.visible = appV && screwV && aF > 0.01;
      s.holder.position.copy(s.ax).multiplyScalar(-screwOff);
      s.mesh.material.userData.u.uFade.value = clamp01(1 - screwOff / 9 * 1.4 + 0.2) * aF;
    }
    const seeds = scr.map((s) => s.head.clone().addScaledVector(s.ax, 3.0));
    for (const m of [this.mat.frameA, this.mat.frameB]) { m.userData.u.uGrow.value = grow; m.userData.u.uSeeds.value = seeds; }
    for (const f of this.frames) f.visible = appV && frameV;
    const eg = t > SC.s6 && t < SC.s7 ? lerp(0, 14, ramp(t, cue('конструкцию') - 0.3, cue('конструкцию') + 0.9, (v) => v)) : 1e4;
    for (const m of this.expMats) { m.userData.u.uGrow.value = eg; m.userData.u.uSeeds.value = [this.expC.clone().setX(this.expC.x - 8), this.expC.clone().setX(this.expC.x + 8), this.expC, this.expC]; }
    this.expM.visible = this.expP.visible = appV && expV;
  }

  // keep the incisor midline where it lies on the clinical photo (S8 cross-fade), via a view offset
  alignPhotoView(t) {
    const c = this.camera; const a = ramp(t, SC.s8 + 0.6, SC.s8 + 2.3);
    if (a <= 0) return;
    c.clearViewOffset(); c.updateProjectionMatrix();
    const tip = V3(this.x0, 13.8, 28.4); const p = this.proj(tip); const vy0 = this.vy * (1 - a);
    const target = this.photoRect(); const tx = target.x + target.w * (430 / 870), ty = target.y + target.h * (328 / 580);
    c.setViewOffset(W, H, (p.x - tx) * a, (p.y - ty) * a + vy0, W, H); c.updateProjectionMatrix();
  }
  photoRect() { const w = 1080, h = w * 580 / 870; return { x: 0, y: 900 - h / 2, w, h }; }

  stateLab(t) {
    const s0 = SC.s5;
    const k = camAt([
      { t: s0, p: [-34, 2, 118], q: [0, 5, -2], f: 28 },
      { t: 34.0, p: [-10, -2, 124], q: [0, 5.5, -2], f: 28 },
      { t: SC.s6, p: [26, 2, 108], q: [2, 6.5, -2], f: 27 },
    ], t);
    this.setCam(k);
    const ins = (a, b, depth) => {   // screwing in: rotation + advance along the axis
      const u = ramp(t, a, b); return { y: lerp(-depth, 0, u), r: (1 - u) * 6 * Math.PI };
    };
    const A = ins(s0 + 0.6, s0 + 2.9, 9), B = ins(cue('бикортикальной') - 1.8, cue('бикортикальной') + 0.2, 9);
    const [la, lb] = this.labScrews;
    la.piv.position.y = A.y; la.spin.rotation.y = A.r; lb.piv.position.y = B.y - 0.6 * ramp(t, cue('бикортикальной') - 1.8, cue('бикортикальной') + 0.2); lb.spin.rotation.y = B.r;
    lb.piv.visible = t > cue('бикортикальной') - 1.9;
    const c = this.collars;
    c.aPal.material.opacity = 0.72 * ramp(t, s0 + 2.8, s0 + 3.3);
    c.bPal.material.opacity = 0.72 * ramp(t, cue('бикортикальной') + 0.1, cue('бикортикальной') + 0.5);
    c.bNas.material.opacity = 0.8 * ramp(t, cue('бикортикальной') + 0.35, cue('бикортикальной') + 0.8);
  }

  // ---------- 2D overlay ---------------------------------------------------------------------------------------
  overlay(t) {
    const x = this.ctx;
    if (this.mode === 'img') this.drawCBCT(t);
    if (this.mode === 'photo' || (t > SC.s8 + 1.6)) this.drawPhoto(t);
    if (this.mode === 'case') this.caseOverlay(t);
    if (this.mode === 'lab') this.labOverlay(t);
    // flashes on hard transitions (3D <-> diagnostics)
    for (const tc of [2.75, SC.s4, SC.s5]) { const f = 1 - smooth(Math.abs(t - tc) / 0.22); if (f > 0) { x.save(); x.globalAlpha = 0.55 * f; x.fillStyle = '#cfe6ff'; x.fillRect(0, 0, W, H); x.restore(); } }
    if (t < OUTRO_T0) { this.topCaption(); this.badge(t); this.titles(t); this.subtitles(t); }
  }

  topCaption() {
    const x = this.ctx; x.save(); x.font = TOP.font; x.textAlign = 'center'; if ('letterSpacing' in x) x.letterSpacing = `${TOP.spacing}px`;
    x.fillStyle = TOP.color; x.globalAlpha = 0.92; x.fillText(TOP.text, W / 2 + TOP.spacing / 2, TOP.baseline); x.restore();
  }
  badge(t) {   // evidence / data level of the current picture
    const m = this.mode;
    const txt = t < 2.75 ? 'CAD-ПРОЕКТ · РЕАЛЬНЫЙ СЛУЧАЙ' : m === 'img' ? 'КЛКТ · РЕАЛЬНЫЙ СЛУЧАЙ' : m === 'lab' ? 'СХЕМА · НЕ АНАТОМИЯ ПАЦИЕНТА'
      : t < SC.s3 ? 'ИНТРАОРАЛЬНЫЙ СКАН · РЕАЛЬНЫЙ СЛУЧАЙ' : t < SC.s4 ? 'СКАН ПАЦИЕНТА · Т-ЗОНА СХЕМАТИЧНО' : t < SC.s7 ? 'СКАН + CAD-ПРОЕКТ · РЕАЛЬНЫЙ СЛУЧАЙ'
      : t < SC.s8 + 1.9 ? 'ПРИНЦИП РАСШИРЕНИЯ · СХЕМА · НЕ МКЭ' : 'КЛИНИЧЕСКОЕ ФОТО · ПОСЛЕ РАСШИРЕНИЯ';
    const x = this.ctx; x.save(); x.font = `600 24px ${F}`; if ('letterSpacing' in x) x.letterSpacing = '2px';
    const w = x.measureText(txt).width + 40; const sch = /СХЕМА|СХЕМАТИЧНО/.test(txt);
    x.globalAlpha = 0.95; x.fillStyle = INK.chip; this.rr(W / 2 - w / 2, 248, w, 44, 22); x.fill();
    x.strokeStyle = sch ? 'rgba(255,154,60,0.75)' : 'rgba(255,255,255,0.28)'; x.lineWidth = 1.5; x.stroke();
    x.fillStyle = sch ? '#FFC78F' : 'rgba(235,242,255,0.9)'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(txt, W / 2 + 1, 271); x.restore();
  }
  rr(x0, y0, w, h, r) { const x = this.ctx; x.beginPath(); x.moveTo(x0 + r, y0); x.arcTo(x0 + w, y0, x0 + w, y0 + h, r); x.arcTo(x0 + w, y0 + h, x0, y0 + h, r); x.arcTo(x0, y0 + h, x0, y0, r); x.arcTo(x0, y0, x0 + w, y0, r); x.closePath(); }

  titles(t) {
    const x = this.ctx;
    for (const k of TITLES) {
      const s = keywordState(k, t, k.id === 'hook' ? { pre: 0, fadeIn: 0.01 } : undefined); if (!s || s.alpha <= 0.003) continue;
      { const g = x.createLinearGradient(0, 1150, 0, 1540); g.addColorStop(0, 'rgba(2,6,13,0)'); g.addColorStop(0.35, 'rgba(2,6,13,0.42)'); g.addColorStop(0.7, 'rgba(2,6,13,0.42)'); g.addColorStop(1, 'rgba(2,6,13,0)');
        x.save(); x.globalAlpha = s.alpha; x.fillStyle = g; x.fillRect(0, 1150, W, 390); x.restore(); }
      const lh = k.size * 1.12, n = k.lines.length, y0 = 1335 - (n - 1) * lh / 2;
      k.lines.forEach((ln, i) => {
        const px = fitFontPx(x, ln, Math.round(k.size * s.scale), (p) => `800 ${p}px ${F}`, s.tracking, 940);
        x.save(); x.globalAlpha = s.alpha * clamp01(s.reveal * 1.6 - i * 0.35); x.font = `800 ${px}px ${F}`; x.textAlign = 'center'; x.textBaseline = 'middle';
        if ('letterSpacing' in x) x.letterSpacing = `${s.tracking}px`;
        x.shadowColor = 'rgba(0,0,0,0.65)'; x.shadowBlur = 24; x.fillStyle = COL[k.color] || '#fff';
        x.fillText(ln, W / 2 + s.tracking / 2, y0 + i * lh + s.drift * 0.4); x.restore();
      });
    }
  }
  subtitles(t) {
    const s = SUBS.find((q) => t >= q.a - 0.05 && t < q.end); if (!s) return;
    const a = Math.min(smooth((t - s.a + 0.05) / 0.12), 1 - smooth((t - s.end + 0.12) / 0.12));
    const x = this.ctx; x.save(); x.font = `600 36px ${F}`; x.textAlign = 'center'; x.textBaseline = 'middle';
    const w = Math.min(x.measureText(s.text).width + 44, 960);
    x.globalAlpha = 0.9 * a; x.fillStyle = 'rgba(4,10,20,0.62)'; this.rr(W / 2 - w / 2, 1478, w, 58, 14); x.fill();
    x.globalAlpha = a; x.fillStyle = '#f2f6ff'; x.fillText(s.text, W / 2, 1508, 920); x.restore();
  }

  // primitives
  line(a, b, c, w, al, dash) { const x = this.ctx; if (al <= 0) return; x.save(); x.globalAlpha = al; x.strokeStyle = c; x.lineWidth = w; x.lineCap = 'round'; if (dash) x.setLineDash(dash); x.beginPath(); x.moveTo(a.x, a.y); x.lineTo(b.x, b.y); x.stroke(); x.restore(); }
  dot(p, c, r, al, ring = false) { const x = this.ctx; if (al <= 0) return; x.save(); x.globalAlpha = al; x.beginPath(); x.arc(p.x, p.y, r, 0, 6.283); if (ring) { x.strokeStyle = c; x.lineWidth = 3; x.stroke(); } else { x.fillStyle = c; x.shadowColor = c; x.shadowBlur = 18; x.fill(); } x.restore(); }
  label(txt, px, py, size, c, al, weight = 700, align = 'center') { const x = this.ctx; if (al <= 0) return; x.save(); x.globalAlpha = al; x.font = `${weight} ${size}px ${F}`; x.textAlign = align; x.textBaseline = 'middle'; x.shadowColor = 'rgba(0,0,0,0.7)'; x.shadowBlur = 10; x.fillStyle = c; x.fillText(txt, px, py); x.restore(); }
  chip(txt, at, anchor, al, { color = INK.text, size = 27 } = {}) {
    if (al <= 0.003) return; const x = this.ctx; x.save(); x.font = `600 ${size}px ${F}`;
    const lines = txt.split('\n'), w = Math.max(...lines.map((l) => x.measureText(l).width)) + 36, h = lines.length * size * 1.25 + 22;
    const bx = Math.min(Math.max(at.x - w / 2, 40), W - 40 - w), by = at.y - h / 2;
    if (anchor) { x.globalAlpha = al * 0.9; x.strokeStyle = color; x.lineWidth = 2.5; x.beginPath(); x.moveTo(Math.min(Math.max(anchor.x, bx), bx + w), at.y < anchor.y ? by + h : by); x.lineTo(anchor.x, anchor.y); x.stroke(); this.dot(anchor, color, 6, al); }
    x.globalAlpha = al; x.fillStyle = INK.chip; this.rr(bx, by, w, h, 14); x.fill(); x.strokeStyle = INK.chipLine; x.lineWidth = 1.5; x.stroke();
    x.fillStyle = color; x.textAlign = 'left'; x.textBaseline = 'middle';
    lines.forEach((l, i) => x.fillText(l, bx + 18, by + 11 + size * 0.62 + i * size * 1.25)); x.restore();
  }
  arrow(a, b, c, w, al, head = 22) {
    if (al <= 0) return; const x = this.ctx, dx = b.x - a.x, dy = b.y - a.y, n = Math.hypot(dx, dy); if (n < 2) return;
    const ux = dx / n, uy = dy / n; x.save(); x.globalAlpha = al; x.strokeStyle = x.fillStyle = c; x.lineWidth = w; x.lineCap = 'round';
    x.shadowColor = 'rgba(0,0,0,0.5)'; x.shadowBlur = 8;
    x.beginPath(); x.moveTo(a.x, a.y); x.lineTo(b.x - ux * head * 0.8, b.y - uy * head * 0.8); x.stroke();
    x.beginPath(); x.moveTo(b.x, b.y); x.lineTo(b.x - ux * head - uy * head * 0.5, b.y - uy * head + ux * head * 0.5); x.lineTo(b.x - ux * head + uy * head * 0.5, b.y - uy * head - ux * head * 0.5); x.closePath(); x.fill(); x.restore();
  }

  caseOverlay(t) {
    const S = this.screws, x = this.ctx;
    if (t >= SC.s2 && t < SC.s3) {        // hand-over: orthodontist <-> technician (shared digital planning)
      const a = win(t, cue('передаём') - 0.1, SC.s3 - 0.1, 0.35, 0.4);
      if (a > 0) {
        const L = { x: 190, y: 1060 }, R = { x: 890, y: 1060 };
        this.chip('ОРТОДОНТ', L, null, a, { size: 28 }); this.chip('ТЕХНИК', R, null, a * ramp(t, cue('технику') - 0.1, cue('технику') + 0.3), { size: 28 });
        const u = ramp(t, cue('передаём'), cue('технику') + 0.2);
        this.line({ x: L.x + 105, y: L.y }, { x: lerp(L.x + 105, R.x - 90, u), y: L.y }, INK.blue, 3, a, [10, 9]);
        const pk = ((t - cue('передаём')) * 0.8) % 1; if (u >= 1) this.dot({ x: lerp(L.x + 105, R.x - 90, pk), y: L.y }, INK.blue, 7, a);
        const b = win(t, cue('совместного'), SC.s3 - 0.1, 0.35, 0.4);
        this.label('совместное цифровое планирование', W / 2, 1200, 30, INK.sub, b, 600);
      }
    }
    if (t >= SC.s3 && t < SC.s4) {        // T-zone notes + individual entry points from the CAD project
      const tz = win(t, cue('тэ-зона') - 0.6, 17.0, 0.4, 0.3);
      this.chip('ориентир, а не карта толщины кости', { x: W / 2, y: 470 }, null, tz, { size: 27, color: INK.sub });
      const ids = ['screw_1', 'screw_2', 'screw_3', 'screw_4'];
      ids.forEach((n, i) => { const a = ramp(t, 16.5 + i * 0.22, 16.8 + i * 0.22); const p = this.proj(S[n].entry);
        this.dot(p, INK.blue, 14 + 4 * Math.sin(t * 6 + i), a * 0.35); this.dot(p, '#ffffff', 6, a); this.dot(p, INK.blue, 18, a, true); });
    }
    if (t >= SC.s6 && t < SC.s7) {        // design sequence: points -> axes
      const s0 = SC.s6, ids = ['screw_1', 'screw_2', 'screw_3', 'screw_4'];
      const pA = ramp(t, s0 + 0.1, s0 + 0.6) * (1 - ramp(t, cue('проектируем') + 0.5, cue('проектируем') + 1.2));
      const aA = ramp(t, cue('положения', 1, 38) - 0.2, cue('положения', 1, 38) + 0.5) * (1 - ramp(t, cue('конструкцию'), cue('конструкцию') + 0.7));
      ids.forEach((n, i) => {
        const s = S[n], p = this.proj(s.entry);
        this.dot(p, '#ffffff', 6, pA); this.dot(p, INK.blue, 17, pA, true);
        const a0 = this.proj(s.head.clone().addScaledVector(s.ax, -7)), a1 = this.proj(s.tip.clone().addScaledVector(s.ax, 4));
        const g = ramp(t, cue('положения', 1, 38) - 0.2 + i * 0.12, cue('положения', 1, 38) + 0.6 + i * 0.12);
        this.line(a0, { x: lerp(a0.x, a1.x, g), y: lerp(a0.y, a1.y, g) }, INK.blue, 3, aA, [12, 8]);
      });
      this.label('оси мини-винтов — из CAD-проекта', W / 2, 1200, 28, INK.sub, win(t, cue('положения', 1, 38), cue('проектируем') + 0.3, 0.3, 0.3), 600);
      this.label('визуализация цифрового проектирования, не протокол установки', W / 2, 1200, 26, INK.sub, win(t, cue('проектируем') + 0.4, 44.9, 0.3, 0.3), 600);
    }
    if (t >= SC.s7) {                     // expansion principle: activation -> frame -> screws -> bone, suture opening
      const s0 = SC.s7, e = this.expC;
      const off = 1.15 * ramp(t, s0 + 1.3, s0 + 4.4), al = win(t, s0 + 0.3, SC.s8 + 0.4, 0.4, 0.4);
      const cM = this.proj(V3(e.x - 4 - off, e.y, e.z)), cP = this.proj(V3(e.x + 4 + off, e.y, e.z));
      const dir = (a, b) => { const dx = b.x - a.x, dy = b.y - a.y, n = Math.hypot(dx, dy); return { x: dx / n, y: dy / n }; };
      const u = dir(cM, cP), A1 = ramp(t, s0 + 0.5, s0 + 1.1);
      this.arrow(cP, { x: cP.x + u.x * 110 * A1, y: cP.y + u.y * 110 * A1 }, INK.blue, 6, al * A1);
      this.arrow(cM, { x: cM.x - u.x * 110 * A1, y: cM.y - u.y * 110 * A1 }, INK.blue, 6, al * A1);
      if (A1 > 0.5) this.chip('активация винта', { x: W / 2, y: 362 }, null, al * win(t, s0 + 0.6, s0 + 2.0, 0.3, 0.3), { color: INK.blue, size: 27 });
      // load path pulses: expander -> screw heads -> bone (per side, moving with its half)
      const A2 = ramp(t, s0 + 1.6, s0 + 2.4);
      for (const s of Object.values(S)) {
        const sx = s.s * off, h = this.proj(s.head.clone().add(V3(sx, 0, 0))), tp = this.proj(s.tip.clone().add(V3(sx, 0, 0)));
        const src = s.s < 0 ? cM : cP, ph = ((t - s0) * 0.9) % 1;
        this.line(src, h, INK.blue, 2, al * A2 * 0.45, [6, 8]);
        this.dot({ x: lerp(src.x, h.x, ph), y: lerp(src.y, h.y, ph) }, INK.blue, 5, al * A2);
        const A3 = ramp(t, s0 + 2.4, s0 + 3.0);
        const lat = s.s < 0 ? -1 : 1, pv = this.proj(s.tip.clone().add(V3(sx + lat * 5, 0, 0)));
        this.arrow(tp, { x: lerp(tp.x, pv.x, A3), y: lerp(tp.y, pv.y, A3) }, INK.blue, 4, al * A3, 16);
      }
      if (A2 > 0.3) this.chip('нагрузка: каркас → мини-винты → кость', { x: W / 2, y: 362 }, null, al * win(t, s0 + 2.1, s0 + 3.7, 0.3, 0.3), { color: INK.text, size: 27 });
      // mid-palatal suture (schematic line) opening
      const A4 = ramp(t, s0 + 3.2, s0 + 3.8);
      const a = this.proj(V3(this.x0, 29, 8)), b = this.proj(V3(this.x0, 30, -22));
      this.line(a, b, INK.orange, 3, al * A4 * 0.85, [4, 9]);
      if (A4 > 0.5) this.chip('срединный нёбный шов · схема', { x: W / 2, y: 362 }, b, al * win(t, s0 + 3.6, SC.s8 + 0.3, 0.3, 0.3), { color: INK.orange, size: 27 });
      this.label('без значений силы и величины расширения', W / 2, 1200, 26, INK.sub, al * ramp(t, s0 + 1.0, s0 + 1.5), 600);
    }
  }

  // ---------- CBCT (scenes 1, 4): real screenshots in a diagnostic panel, overlays in image pixels -----------------
  panel(img, cx, cy, wpx, zoom, fx, fy, al) {   // draw image so that image pixel (fx,fy) sits at (cx,cy), width wpx*zoom
    const x = this.ctx, sc = wpx * zoom / img.width, pw = 1000, ph = 760, px = W / 2 - pw / 2, py = cy - ph / 2;
    x.save(); x.globalAlpha = al; this.rr(px, py, pw, ph, 22); x.clip(); x.fillStyle = '#000'; x.fillRect(px, py, pw, ph);
    x.imageSmoothingQuality = 'high'; x.filter = 'contrast(1.08)';
    x.drawImage(img, cx - fx * sc, cy - fy * sc, img.width * sc, img.height * sc); x.filter = 'none';
    const vg = x.createRadialGradient(W / 2, cy, ph * 0.3, W / 2, cy, ph * 0.75); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.45)'); x.fillStyle = vg; x.fillRect(px, py, pw, ph);
    x.restore();
    x.save(); x.globalAlpha = al; x.strokeStyle = 'rgba(74,163,255,0.55)'; x.lineWidth = 2; this.rr(px, py, pw, ph, 22); x.stroke(); x.restore();
    this.panelRect = [px, py, pw, ph];
    return (u, v) => ({ x: cx + (u - fx) * sc, y: cy + (v - fy) * sc, s: sc });
  }
  screwHL(M, tip, head, al, c = INK.green) {   // glow along the planned screw (on top of the software's own outline)
    const a = M(...tip), b = M(...head); const x = this.ctx; if (al <= 0) return;
    x.save(); x.globalAlpha = al * 0.45; x.strokeStyle = c; x.lineWidth = 0.95 * a.s * 4.2; x.lineCap = 'round'; x.shadowColor = c; x.shadowBlur = 30;
    x.beginPath(); x.moveTo(a.x, a.y); x.lineTo(b.x, b.y); x.stroke(); x.restore();
  }
  drawCBCT(t) {
    const x = this.ctx; x.save();
    this._drawCBCT(t); x.restore(); this.checklist(t);
  }
  clipP() { const [px, py, pw, ph] = this.panelRect; this.rr(px, py, pw, ph, 22); this.ctx.clip(); }
  _drawCBCT(t) {
    const x = this.ctx;
    if (t < SC.s2) {                     // hook: sagittal planning slice
      const u = ramp(t, 2.75, 4.8, (v) => v), al = smooth((t - 2.72) / 0.25) * (1 - smooth((t - 4.62) / 0.18));
      const M = this.panel(this.imgSag, W / 2, 760, 1000, lerp(1.25, 1.6, u), lerp(130, 118, u), lerp(100, 92, u), al); this.clipP();
      this.screwHL(M, [101, 66], [140, 138], al * (0.6 + 0.4 * Math.sin(t * 7)));
      this.line(M(72, 18), M(178, 202), INK.blue, 3, al * 0.9, [12, 8]);
      this.label('планируемая позиция мини-винта', W / 2, 1180, 30, INK.sub, al * ramp(t, 3.0, 3.4), 600);
      return;
    }
    // scene 4 — coronal first, then sagittal
    const s0 = SC.s4, tSag = cue('кости', 1, 20) + 0.25;
    if (t < tSag + 0.3) {
      const al = smooth((t - s0) / 0.3) * (1 - smooth((t - tSag) / 0.3));
      const z = lerp(1.0, 1.38, ramp(t, s0, cue('толщину') - 0.3)), z2 = ramp(t, cue('толщину') - 0.3, tSag);
      const M = this.panel(this.imgCor, W / 2, 760, 1000, lerp(z, 2.1, z2), lerp(145, 70, z2), lerp(112, 132, z2), al); this.clipP();
      const h = ramp(t, s0 + 0.5, s0 + 1.2);
      this.screwHL(M, [52, 108], [82, 175], al * h); this.screwHL(M, [243, 105], [203, 165], al * h);
      const ax = ramp(t, s0 + 1.4, s0 + 2.4);
      this.line(M(28, 60), M(lerp(28, 97, ax), lerp(60, 204, ax)), INK.blue, 3, al * 0.9, [12, 8]);
      this.line(M(273, 60), M(lerp(273, 178, ax), lerp(60, 204, ax)), INK.blue, 3, al * 0.9, [12, 8]);
      this.chip('реальный диагностический срез · фронтальная плоскость', { x: W / 2, y: 445 }, null, al * win(t, s0 + 0.4, cue('толщину') - 0.2, 0.3, 0.3), { size: 25, color: INK.sub });
      this.chip('мини-винты в плане', { x: W / 2, y: 1080 }, M(66, 140), al * win(t, s0 + 1.0, cue('КЛКТ'.toLowerCase()) + 1.2, 0.3, 0.3), { color: INK.green });
      // bone along the intraosseous path (from the soft-tissue contour to the tip), schematic band
      const b = ramp(t, cue('толщину'), cue('толщину') + 0.5);
      if (b > 0) { const p0 = M(77, 140), p1 = M(52, 108); x.save(); x.globalAlpha = al * b * 0.8; x.strokeStyle = 'rgba(255,255,255,0.9)'; x.lineWidth = 2; x.setLineDash([6, 6]);
        const nx = -(p1.y - p0.y), ny = p1.x - p0.x, n = Math.hypot(nx, ny), o = 34; for (const s of [-1, 1]) { x.beginPath(); x.moveTo(p0.x + nx / n * o * s, p0.y + ny / n * o * s); x.lineTo(p1.x + nx / n * o * s, p1.y + ny / n * o * s); x.stroke(); } x.restore();
        this.chip('костная опора по ходу винта', { x: 790, y: 1080 }, M(64, 124), al * b); }
    } else {
      const al = smooth((t - tSag) / 0.3) * (1 - smooth((t - SC.s5 + 0.15) / 0.15));
      const tEnd = SC.s5;
      const z = lerp(1.35, 1.75, ramp(t, tSag, cue('индивидуальные') + 0.3)), z2 = ramp(t, cue('особенности') + 0.3, tEnd - 0.4);
      const M = this.panel(this.imgSag, W / 2, 760, 1000, lerp(z, 2.35, z2), lerp(122, 106, z2), lerp(96, 74, z2), al); this.clipP();
      this.chip('реальный диагностический срез · сагиттальная плоскость', { x: W / 2, y: 445 }, null, al * win(t, tSag, tSag + 1.5, 0.3, 0.3), { size: 25, color: INK.sub });
      this.screwHL(M, [101, 66], [140, 138], al * 0.8);
      const a1 = ramp(t, CHECK[1].at, CHECK[1].at + 0.4);         // soft tissue: contour (scan) -> bone
      this.line(M(135, 105), M(121, 86), INK.orange, 9, al * a1 * 0.9 * (1 - z2));
      this.chip('мягкие ткани', { x: 830, y: 990 }, M(130, 98), al * a1 * (1 - ramp(t, CHECK[3].at, CHECK[3].at + 0.3)), { color: INK.orange });
      const a2 = ramp(t, CHECK[2].at, CHECK[2].at + 0.6);         // insertion direction
      this.line(M(lerp(140, 72, a2), lerp(138, 18, a2)), M(178, 202), INK.blue, 3.5, al * 0.95 * (1 - z2 * 0.6), [12, 8]);
      const a3 = ramp(t, CHECK[3].at, CHECK[3].at + 0.4) * (1 - ramp(t, CHECK[5].at, CHECK[5].at + 0.3));   // length / diameter brackets
      if (a3 > 0) { const p0 = M(101, 66), p1 = M(140, 138), nx = -(p1.y - p0.y), ny = p1.x - p0.x, n = Math.hypot(nx, ny), o = 70;
        const q0 = { x: p0.x + nx / n * o, y: p0.y + ny / n * o }, q1 = { x: p1.x + nx / n * o, y: p1.y + ny / n * o };
        this.line(q0, q1, '#ffffff', 3, al * a3); this.line(q0, { x: p0.x + nx / n * 20, y: p0.y + ny / n * 20 }, '#ffffff', 2, al * a3 * 0.7); this.line(q1, { x: p1.x + nx / n * 20, y: p1.y + ny / n * 20 }, '#ffffff', 2, al * a3 * 0.7);
        const a4 = ramp(t, CHECK[4].at, CHECK[4].at + 0.4); const mid = M(118, 98); const ux = (p1.x - p0.x), uy = (p1.y - p0.y), un = Math.hypot(ux, uy);
        this.line({ x: mid.x - nx / n * 34 * a4 + ux / un * 0, y: mid.y - ny / n * 34 * a4 }, { x: mid.x + nx / n * 34 * a4, y: mid.y + ny / n * 34 * a4 }, '#ffffff', 3, al * a4); }
      const a5 = ramp(t, CHECK[5].at, CHECK[5].at + 0.5) * (1 - z2);           // surrounding structures: nasal floor (approx.)
      if (a5 > 0) { x.save(); x.globalAlpha = al * a5 * 0.9; x.strokeStyle = INK.blue; x.lineWidth = 4; x.setLineDash([3, 8]); x.beginPath();
        [[62, 60], [100, 62], [150, 61], [200, 61], [262, 62]].forEach(([u, v], i) => { const p = M(u, v); i ? x.lineTo(p.x, p.y) : x.moveTo(p.x, p.y); }); x.stroke(); x.restore();
        this.chip('дно полости носа · ориентировочно', { x: 700, y: 455 }, M(170, 61), al * a5 * (1 - z2), { color: INK.blue, size: 26 }); }
      const a6 = ramp(t, CHECK[6].at, CHECK[6].at + 0.5);                     // bicortical: tip at the nasal-floor cortex
      if (a6 > 0) { const p = M(101, 64); this.dot(p, INK.green, 26 + 6 * Math.sin(t * 8), al * a6 * 0.35); this.dot(p, INK.green, 30, al * a6, true);
        this.chip('вторая кортикальная пластинка?', { x: 760, y: 1080 }, { x: p.x + 20, y: p.y + 24 }, al * a6, { color: INK.green }); }
    }
  }
  checklist(t) {   // parameters one by one (small list), with the voice; never all before the voice
    const x = this.ctx; const al = ramp(t, CHECK[0].at - 0.2, CHECK[0].at + 0.2) * (1 - smooth((t - SC.s5 + 0.3) / 0.3));
    if (al <= 0) return;
    const shown = CHECK.filter((c) => t >= c.at - 0.05);
    // numbered progress dots + the current parameter
    const cur = shown[shown.length - 1]; if (!cur) return;
    const n = shown.length, a = ramp(t, cur.at - 0.05, cur.at + 0.3);
    x.save(); x.globalAlpha = al;
    for (let i = 0; i < CHECK.length; i++) { const px = W / 2 - (CHECK.length - 1) * 22 + i * 44; this.dot({ x: px, y: 1168 }, i < n ? (i === n - 1 ? INK.green : INK.blue) : 'rgba(255,255,255,0.25)', i === n - 1 ? 9 : 7, al); }
    x.restore();
    this.label(`${n}/7 · ${cur.text}`, W / 2, 1205, 32, '#ffffff', al * a, 700);
  }

  drawPhoto(t) {
    const x = this.ctx, a = ramp(t, SC.s8 + 1.6, SC.s8 + 2.6);
    if (a <= 0) return;
    const r = this.photoRect();
    x.save(); x.globalAlpha = a; x.fillStyle = 'rgba(0,0,0,0)'; x.drawImage(backgroundCanvas(), 0, 0); x.restore();
    x.save(); x.globalAlpha = a; this.rr(r.x + 20, r.y, r.w - 40, r.h, 18); x.clip(); x.drawImage(this.imgPhoto, r.x, r.y, r.w, r.h); x.restore();
    // gentle highlight of the diastema between the central incisors (outline only; photo untouched)
    const h = ramp(t, SC.s8 + 2.9, SC.s8 + 3.5) * (1 - ramp(t, OUTRO_T0 - 0.3, OUTRO_T0));
    if (h > 0) { const cx = r.x + r.w * (430 / 870), cy = r.y + r.h * (278 / 580); x.save(); x.globalAlpha = h * 0.9; x.strokeStyle = INK.blue; x.lineWidth = 3;
      x.beginPath(); x.ellipse(cx, cy, r.w * 0.062, r.h * 0.16, 0, 0, 6.283); x.stroke(); x.restore();
      this.chip('межрезцовая диастема после расширения', { x: W / 2, y: r.y - 60 }, { x: cx, y: cy - r.h * 0.16 }, h, { color: INK.blue, size: 27 });
      this.label('клинический признак — не самостоятельное доказательство скелетного расширения', W / 2, r.y + r.h + 40, 22, INK.sub, h, 600); }
  }

  labOverlay(t) {
    const s0 = SC.s5, Y = this.yb, P = (x0, y, z = 0) => this.proj(V3(x0, y, z));
    const la = ramp(t, s0 + 0.5, s0 + 1.1) * (1 - ramp(t, SC.s6 - 0.4, SC.s6));
    const items = [['слизистая оболочка', (Y.m0() + Y.m1(-14)) / 2, '#f0a3a6'], ['нёбная кортикальная пластинка', (Y.m1(-14) + Y.c1(-14)) / 2, '#f3ead6'],
      ['губчатая кость', (Y.c1(-14) + Y.c2(-14)) / 2, '#e3d2ad'], ['кортикальная пластинка дна полости носа', (Y.c2(-14) + Y.n1(-14)) / 2, '#f3ead6']];
    items.forEach(([txt, y, c], i) => { const a = la * ramp(t, s0 + 0.5 + i * 0.25, s0 + 0.9 + i * 0.25); const p = P(-16.5, y);
      this.chip(txt, { x: 300, y: 1040 - i * 120 + 0 }, p, a * (t < cue('бикортикальной') + 1.2 ? 1 : 0.0), { size: 25, color: c }); });
    const pa = P(-8.5, Y.c2(-8.5) - 2.2), pb = P(8.5, Y.n1(8.5) + 0.3);
    this.label('полость носа', P(9, Y.n2(9) + 3).x, P(9, Y.n2(9) + 3).y, 28, INK.sub, la, 600);
    const mA = ramp(t, s0 + 2.9, s0 + 3.4) * (1 - ramp(t, SC.s6 - 0.4, SC.s6));
    this.chip('монокортикально', { x: Math.max(pa.x, 240), y: 520 }, null, mA * (t > cue('бикортикальной') + 1.2 ? 1 : 1), { size: 28 });
    const mB = ramp(t, cue('бикортикальной') + 0.4, cue('бикортикальной') + 0.9) * (1 - ramp(t, SC.s6 - 0.4, SC.s6));
    this.chip('бикортикально', { x: Math.min(pb.x, 840), y: 520 }, null, mB, { size: 28, color: INK.green });
    this.label('при подходящих анатомических условиях — может повысить стабильность', W / 2, 385, 26, INK.sub, ramp(t, cue('может', 1, 30) - 0.1, cue('может', 1, 30) + 0.4) * (1 - ramp(t, SC.s6 - 0.4, SC.s6)), 600);
    this.label('не гарантия · без чрезмерного выхода в полость носа', W / 2, 425, 24, INK.sub, ramp(t, cue('опоры', 1, 30), cue('опоры', 1, 30) + 0.4) * (1 - ramp(t, SC.s6 - 0.4, SC.s6)), 600);
  }

  // QA control views (no overlay text except a caption): geometry check before animation
  qaShot(name) {
    const x = this.ctx; this.stateCase(SC.s7 - 0.01); this.hM.position.x = this.hP.position.x = 0;
    const u = this.tis.userData.u; u.uScan.value = 1; u.uNat.value = 1; u.uTZ.value = 0; u.uOp.value = 1; this.tis.transparent = false; this.tis.depthWrite = true;
    const app = !/^jaw/.test(name), jaw = !/^marpe/.test(name);
    for (const s of Object.values(this.screws)) { s.holder.visible = app; s.holder.position.set(0, 0, 0); s.mesh.material.userData.u.uFade.value = 1; }
    for (const f of this.frames) f.visible = app; this.expM.visible = this.expP.visible = app;
    for (const m of [this.mat.frameA, this.mat.frameB, ...this.expMats]) m.userData.u.uGrow.value = 1e4;
    this.hM.children[0].visible = this.hP.children[0].visible = jaw;
    if (/xray/.test(name)) { u.uOp.value = 0.35; this.tis.transparent = true; this.tis.depthWrite = false; }
    const V = { occl: [[0, -265, 4], [0, 21, -1], [0, 0, 1], 28], front: [[0, 6, 250], [0, 18, 0], [0, 1, 0], 28], lat: [[250, 8, 0], [0, 18, 0], [0, 1, 0], 28],
      d45: [[-150, -150, 150], [0, 20, -3], [0, 1, 0], 28], screws: [[34, -2, -4], [17, 17, -16], [0, 1, 0], 26], exp: [[0, -40, 18], [0.3, 26, -8], [0, 0.4, 1], 26] };
    const k = Object.entries(V).find(([kk]) => name.includes(kk))[1];
    this.camera.clearViewOffset(); this.setCam({ p: k[0], q: k[1], u: k[2], f: k[3] });
    x.clearRect(0, 0, W, H); x.drawImage(backgroundCanvas(), 0, 0); this.renderer.render(this.scene, this.camera); x.drawImage(this.renderer.domElement, 0, 0);
    this.label(name, W / 2, 1800, 36, '#fff', 1, 700); return this.grab();
  }

  grab(type = 'image/jpeg', q = 0.95) { return this.out.toDataURL(type, q); }
}
