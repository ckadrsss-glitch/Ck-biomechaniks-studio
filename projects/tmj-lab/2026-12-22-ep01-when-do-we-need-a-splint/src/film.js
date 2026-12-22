// TMJ LAB EP01 - "When do we need a splint?" Deterministic Three.js film (window.CK contract).
// Three stages: SECTION (left TMJ cut sagittally, two patients), SKULL (whole skull, muscles, nervous system, splint), SOLO (splint).
// Geometry: tools/build_joint.py, build_splint.py, build_assets.py. Evidence level: ILLUSTRATIVE (docs/scientific_review.md).
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { BRAND, drawLogo } from '/legacy/ck-biomechanics-3d/ck-core/web/brand.js';
import { drawTopCaption } from '/legacy/ck-biomechanics-3d/ck-core/web/caption.js';
import { keywordState, fitFontPx } from '/legacy/ck-biomechanics-3d/ck-core/web/kinetic.js';
import { DURATION, FPS, OUTRO_T0, CUE as C, SC, LEFT, RIGHT, curve, kLeft, events, clamp01, smooth, easeInOut, easeOut, lerp, ramp, win } from './timeline.js';

const W = BRAND.width, H = BRAND.height, F = 'Montserrat, sans-serif', A = '/outputs/tmj01/assets/';
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const COL = { white: '#ffffff', sub: 'rgba(235,242,255,0.80)', blue: '#4AA3FF', red: '#E56B52', line: 'rgba(255,255,255,0.55)' };
const mix3 = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));

// object-space value noise used for bone grain, muscle fibres
const NOISE = `
float h31(vec3 p){ p = fract(p*vec3(.1031,.1030,.0973)); p += dot(p, p.yxz+33.33); return fract((p.x+p.y)*p.z); }
float vn(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z); }`;

export class Film {
  constructor() { this.out = document.createElement('canvas'); this.out.width = W; this.out.height = H; this.ctx = this.out.getContext('2d'); }

  async init() {
    const r = this.r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, alpha: false });
    r.setPixelRatio(1); r.setSize(W, H, false); r.setClearColor('#000000', 1); r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.0;
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
    this.env = new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.04).texture;
    const [m, bin] = await Promise.all([fetch(A + 'geo.json').then((x) => x.json()), fetch(A + 'geo.bin').then((x) => x.arrayBuffer())]);
    this.m = m; const T = { float32: Float32Array, int8: Int8Array, uint8: Uint8Array, uint32: Uint32Array, int16: Int16Array };
    this.arr = (k) => { const a = m.arrays[k]; return new T[a.t](bin, a.o, a.n); };
    const tl = new THREE.TextureLoader(); const tex = async (n) => { const t = await tl.loadAsync(A + n); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.generateMipmaps = true; return t; };
    [this.tT, this.tM] = await Promise.all([tex('cap_temporal.png'), tex('cap_mandible.png')]);
    this.cam = new THREE.PerspectiveCamera(24, W / H, 5, 3000);
    this.buildSection(); this.buildSkull();
    await Promise.all([document.fonts.load(`800 60px ${F}`), document.fonts.load(`600 30px ${F}`), document.fonts.load('500 28px Inter')]);
  }

  // ---------- geometry / materials --------------------------------------------------------------------------------
  geo(n, paint) {   // paint(ao, m1) -> [r,g,b] linear multiplier
    const g = new THREE.BufferGeometry(), c = this.arr(n + '.c'), k = c.length / 3, col = new Float32Array(k * 3);
    for (let i = 0; i < k; i++) { const q = paint(c[i * 3] / 255, c[i * 3 + 1] / 255); col[i * 3] = q[0]; col[i * 3 + 1] = q[1]; col[i * 3 + 2] = q[2]; }
    g.setAttribute('position', new THREE.BufferAttribute(this.arr(n + '.p'), 3)); g.setAttribute('normal', new THREE.BufferAttribute(this.arr(n + '.n'), 3, true));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(new THREE.BufferAttribute(this.arr(n + '.i'), 1)); return g;
  }
  mat(o, { grain = 0, freq = 1, fibre = null, fres = null } = {}) {
    const m = new THREE.MeshPhysicalMaterial({ vertexColors: true, envMap: this.env, envMapIntensity: 0.35, ...o });
    const u = m.userData.u = { uGrain: { value: grain }, uFreq: { value: freq }, uConv: { value: fibre ? V3(...fibre) : V3() }, uOp: { value: 1 } };
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, u);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vO;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvO = position;');
      const f = fibre ? `float fld(vec3 p){ vec3 d = p - uConv; d.x = 0.; float a = atan(d.z, d.y), r = length(d); return vn(vec3(a*uFreq*46., r*.10, p.x*.8)) + .5*vn(vec3(a*uFreq*105., r*.16, p.x*1.4)); }`
        : 'float fld(vec3 p){ return vn(p*uFreq) + .5*vn(p*uFreq*2.7) + .25*vn(p*uFreq*6.1); }';
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vO; uniform float uGrain, uFreq, uOp; uniform vec3 uConv;\n${NOISE}\n${f}`)
        .replace('#include <color_fragment>', `#include <color_fragment>\nfloat fv = uGrain > 0. ? fld(vO) : .8; diffuseColor.rgb *= mix(1., .62 + .5*fv, ${fibre ? '.95' : '.45'} * step(1e-4, uGrain));`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\nif (uGrain > 0.) { vec3 dx = dFdx(vO), dy = dFdy(vO); float a = fld(vO + dx) - fv, b = fld(vO + dy) - fv;
          vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition); vec3 R1 = cross(py, normal), R2 = cross(normal, px); float det = dot(px, R1);
          normal = normalize(abs(det)*normal - uGrain*sign(det)*(a*R1 + b*R2)); }`)
        .replace('#include <opaque_fragment>', fres ? `float fr = pow(1. - abs(dot(normalize(vViewPosition), normal)), ${fres.p.toFixed(2)}); outgoingLight = mix(outgoingLight, vec3(.90,.95,1.), ${fres.w.toFixed(2)}*fr);
          diffuseColor.a = uOp * (${fres.a.toFixed(3)} + ${fres.b.toFixed(3)}*fr);\n#include <opaque_fragment>` : 'diffuseColor.a *= uOp;\n#include <opaque_fragment>');
    };
    m.customProgramCacheKey = () => JSON.stringify([!!fibre, fres]); return m;
  }
  lights(S, sc, tgt, d) {
    const key = new THREE.DirectionalLight('#fff1df', 3.0 * sc); key.position.copy(tgt).add(V3(...d)); key.target.position.copy(tgt); key.castShadow = true; key.shadow.mapSize.set(2048, 2048);
    Object.assign(key.shadow, { bias: -0.0006, normalBias: 0.25, radius: 5 });
    const rim = new THREE.DirectionalLight('#9cc4ff', 2.0 * sc); rim.position.copy(tgt).add(V3(-120, 120, -150)); rim.target.position.copy(tgt);
    const rim2 = new THREE.DirectionalLight('#cfe2ff', 0.9 * sc); rim2.position.copy(tgt).add(V3(60, -90, 120)); rim2.target.position.copy(tgt);
    S.add(key, key.target, rim, rim.target, rim2, rim2.target, new THREE.HemisphereLight('#dfe9ff', '#2a1d14', 0.35 * sc)); return key;
  }

  buildSection() {
    const S = this.sec = new THREE.Scene(); S.environment = null;
    const bone = (ao) => { const a = 0.25 + 0.75 * ao; return [a, a * lerp(0.86, 1, ao), a * lerp(0.72, 1, ao)]; };
    const bm = () => this.mat({ color: '#e4d3b6', roughness: 0.62, side: THREE.DoubleSide }, { grain: 0.35, freq: 0.9 });
    this.jt = new THREE.Mesh(this.geo('jt', bone), bm()); this.jm = new THREE.Group(); const jm = new THREE.Mesh(this.geo('jm', bone), bm()); this.jm.add(jm);
    S.add(this.jt, this.jm); for (const o of [this.jt, jm]) o.castShadow = o.receiveShadow = true;
    const cap = (t) => { const c = this.m.cap, w = c.z[1] - c.z[0], h = c.y[1] - c.y[0], g = new THREE.PlaneGeometry(w, h); g.rotateY(Math.PI / 2);   // faces +X, u runs to -z
      const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, 1 - uv.getX(i)); g.translate(0.01, (c.y[0] + c.y[1]) / 2, (c.z[0] + c.z[1]) / 2);
      const m = new THREE.Mesh(g, new THREE.MeshPhysicalMaterial({ map: t, bumpMap: t, bumpScale: 1.2, roughness: 0.55, alphaTest: 0.5, envMap: this.env, envMapIntensity: 0.25, clearcoat: 0.25, clearcoatRoughness: 0.4 })); m.receiveShadow = true; return m; };
    S.add(cap(this.tT)); this.jm.add(cap(this.tM));
    // disc (dynamic): two surface sheets + cut face + end rims
    const { nx, ns } = this.m.disc, D = this.D = { L: this.arr('disc.L'), U: this.arr('disc.U'), x: this.arr('disc.x'), dy: this.arr('disc.dy'), dz: this.arr('disc.dz'), a: this.arr('disc.a'), rI: this.arr('ret.I'), rO: this.arr('ret.O') };
    const g = this.dg = new THREE.BufferGeometry(), n = nx * ns; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(2 * n * 3), 3)); const id = [];
    const q = (a, b, c, d) => id.push(a, b, c, b, d, c);
    for (let i = 0; i < nx - 1; i++) for (let j = 0; j < ns - 1; j++) { const p = i * ns + j; q(p, p + ns, p + 1, p + ns + 1); q(n + p, n + p + 1, n + p + ns, n + p + ns + 1); }
    g.setIndex(id);
    const cart = { color: '#c3d3e0', roughness: 0.32, clearcoat: 0.6, clearcoatRoughness: 0.25, envMap: this.env, envMapIntensity: 0.5, side: THREE.DoubleSide };
    this.disc = new THREE.Mesh(g, new THREE.MeshPhysicalMaterial(cart)); this.disc.castShadow = this.disc.receiveShadow = true;
    // cut face with fibre texture
    const c = document.createElement('canvas'); c.width = 1024; c.height = 256; const x = c.getContext('2d'); x.fillStyle = '#cfe0ec'; x.fillRect(0, 0, 1024, 256); let sd = 5; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 260; i++) { const y = rnd() * 256, l = 120 + rnd() * 500, x0 = rnd() * 1024 - 100; x.strokeStyle = rnd() > 0.5 ? `rgba(255,255,255,${0.1 + rnd() * 0.25})` : `rgba(96,126,154,${0.1 + rnd() * 0.25})`; x.lineWidth = 1 + rnd() * 2.5; x.beginPath(); x.moveTo(x0, y); x.bezierCurveTo(x0 + l / 3, y + rnd() * 16 - 8, x0 + l * 0.66, y + rnd() * 16 - 8, x0 + l, y + rnd() * 10 - 5); x.stroke(); }
    const gr = x.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, 'rgba(240,250,255,.8)'); gr.addColorStop(0.12, 'rgba(240,250,255,0)'); gr.addColorStop(0.88, 'rgba(240,250,255,0)'); gr.addColorStop(1, 'rgba(240,250,255,.8)'); x.fillStyle = gr; x.fillRect(0, 0, 1024, 256);
    const ft = new THREE.CanvasTexture(c); ft.colorSpace = THREE.SRGBColorSpace; ft.anisotropy = 8;
    const strip = (k, mat, flip = false) => { const gg = new THREE.BufferGeometry(), uv = new Float32Array(k * 4), nn = new Float32Array(k * 6), ii = []; for (let j = 0; j < k; j++) { uv.set([j / (k - 1), 0, j / (k - 1), 1], j * 4); nn.set([1, 0, 0, 1, 0, 0], j * 6); if (j < k - 1) ii.push(...(flip ? [2 * j, 2 * j + 2, 2 * j + 1, 2 * j + 1, 2 * j + 2, 2 * j + 3] : [2 * j, 2 * j + 1, 2 * j + 2, 2 * j + 1, 2 * j + 3, 2 * j + 2])); }
      gg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(k * 6), 3)); gg.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); gg.setAttribute('normal', new THREE.BufferAttribute(nn, 3)); gg.setIndex(ii); const me = new THREE.Mesh(gg, mat); me.frustumCulled = false; return me; };
    this.dcap = strip(ns, new THREE.MeshPhysicalMaterial({ map: ft, roughness: 0.4, clearcoat: 0.5, clearcoatRoughness: 0.3, side: THREE.DoubleSide, envMap: this.env, envMapIntensity: 0.3 }));
    // posterior attachment (retrodiscal tissue): behind the cut faces, so bone always overlays it
    const c2 = document.createElement('canvas'); c2.width = 1024; c2.height = 512; const y2 = c2.getContext('2d'); y2.fillStyle = '#b5837a'; y2.fillRect(0, 0, 1024, 512);
    for (let i = 0; i < 900; i++) { const px = rnd() * 1024, py = rnd() * 512, l = 40 + rnd() * 160; y2.strokeStyle = [`rgba(206,160,150,${0.1 + rnd() * 0.3})`, `rgba(142,78,76,${0.06 + rnd() * 0.16})`, `rgba(226,190,170,${0.05 + rnd() * 0.2})`][i % 3]; y2.lineWidth = 1 + rnd() * 5; y2.beginPath(); y2.moveTo(px, py); y2.quadraticCurveTo(px + l / 2, py + rnd() * 40 - 20, px + l, py + rnd() * 30 - 15); y2.stroke(); }
    const rt = new THREE.CanvasTexture(c2); rt.colorSpace = THREE.SRGBColorSpace; rt.anisotropy = 8;
    this.ret = strip(this.m.ret, new THREE.MeshPhysicalMaterial({ map: rt, bumpMap: rt, bumpScale: 1.5, roughness: 0.5, clearcoat: 0.35, clearcoatRoughness: 0.4, side: THREE.DoubleSide, envMap: this.env, envMapIntensity: 0.2 }), true);
    const lig = () => new THREE.MeshPhysicalMaterial({ color: '#a9857a', roughness: 0.5, clearcoat: 0.3, side: THREE.DoubleSide });
    this.a1 = strip(24, lig()); this.a2 = strip(24, lig());
    S.add(this.disc, this.dcap, this.ret, this.a1, this.a2);
    for (const o of [this.dcap, this.ret, this.a1, this.a2]) o.receiveShadow = true; this.disc.frustumCulled = false;
    const k = this.lights(S, 1.0, V3(0, 0, 4), [130, 95, 70]); Object.assign(k.shadow.camera, { left: -40, right: 40, top: 40, bottom: -40, near: 20, far: 400 });
  }

  /** set the section model to opening u, disc displacement k; returns the overlay anchor points (joint frame) */
  pose(u, k) {
    const { nu, nk, nx, ns } = this.m.disc, D = this.D, fu = clamp01(u) * (nu - 1), fk = clamp01(k) * (nk - 1), i0 = Math.min(nu - 2, fu | 0), j0 = Math.min(nk - 2, fk | 0), a = fu - i0, b = fk - j0;
    const w = [[i0, j0, (1 - a) * (1 - b)], [i0 + 1, j0, a * (1 - b)], [i0, j0 + 1, (1 - a) * b], [i0 + 1, j0 + 1, a * b]];
    const al = lerp(D.a[i0], D.a[i0 + 1], a), dz = lerp(D.dz[i0], D.dz[i0 + 1], a); let dy = 0; for (const [i, j, q] of w) dy += q * D.dy[i * nk + j];
    this.jm.rotation.x = al; this.jm.position.set(0, dy, dz);        // +x rotation: front goes down (opening)
    const P = this.dg.attributes.position.array, n = nx * ns, st = nx * ns * 2; P.fill(0);
    for (let e = 0; e < n; e++) { let ly = 0, lz = 0, uy = 0, uz = 0; for (const [i, j, q] of w) { const o = (i * nk + j) * st + e * 2; ly += q * D.L[o]; lz += q * D.L[o + 1]; uy += q * D.U[o]; uz += q * D.U[o + 1]; }
      const X = D.x[(e / ns) | 0]; P.set([X, ly / 1000 + dy, lz / 1000 + dz], e * 3); P.set([X, uy / 1000 + dy, uz / 1000 + dz], (n + e) * 3); }
    this.dg.attributes.position.needsUpdate = true; this.dg.computeVertexNormals();
    const cp = this.dcap.geometry.attributes.position.array, s0 = (nx - 1) * ns; for (let j = 0; j < ns; j++) { cp.set([0.02, P[(s0 + j) * 3 + 1], P[(s0 + j) * 3 + 2]], j * 6); cp.set([0.02, P[(n + s0 + j) * 3 + 1], P[(n + s0 + j) * 3 + 2]], j * 6 + 3); }
    this.dcap.geometry.attributes.position.needsUpdate = true;
    const rp = this.ret.geometry.attributes.position.array, NR = this.m.ret; for (let j = 0; j < NR; j++) { let v = [0, 0, 0, 0]; for (const [i, jj, q] of w) { const o = ((i * nk + jj) * NR + j) * 2; v[0] += q * D.rI[o]; v[1] += q * D.rI[o + 1]; v[2] += q * D.rO[o]; v[3] += q * D.rO[o + 1]; }
      rp.set([-0.25, v[0] / 1000 + dy, v[1] / 1000 + dz, -0.25, v[2] / 1000 + dy, v[3] / 1000 + dz], j * 6); }
    this.ret.geometry.attributes.position.needsUpdate = true;
    // anterior attachments: disc front end -> eminence / condylar neck (thin capsular bands, schematic)
    const tip = [cp[(ns - 3) * 6 + 1] * 0.5 + cp[(ns - 3) * 6 + 4] * 0.5, cp[(ns - 3) * 6 + 2] * 0.5 + cp[(ns - 3) * 6 + 5] * 0.5], M = this.m.antM, ca = Math.cos(al), sa = Math.sin(al), mk = [M[0] * ca - M[1] * sa + dy, M[0] * sa + M[1] * ca + dz];
    const band = (me, e, bow, th) => { const p = me.geometry.attributes.position.array, c = [(tip[0] + e[0]) / 2 + bow[0], (tip[1] + e[1]) / 2 + bow[1]]; for (let j = 0; j < 24; j++) { const s = j / 23, B = (o) => (1 - s) * (1 - s) * tip[o] + 2 * s * (1 - s) * c[o] + s * s * e[o], T = (o) => 2 * (1 - s) * (c[o] - tip[o]) + 2 * s * (e[o] - c[o]); const y = B(0), z = B(1), ty = T(0), tz = T(1), l = Math.hypot(ty, tz) || 1, h = th * (0.7 + 0.6 * s) / 2; p.set([-0.3, y - tz / l * h, z + ty / l * h, -0.3, y + tz / l * h, z - ty / l * h], j * 6); } me.geometry.attributes.position.needsUpdate = true; };
    band(this.a1, [this.m.antT[0] + 0.6, Math.max(this.m.antT[1], tip[1] + 3)], [-1.2, 1.2], 0.8); band(this.a2, mk, [-1.0, 1.6], 0.8);
    const mid = Math.round(ns * 0.42); return { dy, dz, al, disc: V3(0, P[(n + s0 + mid) * 3 + 1] * 0.5 + P[(s0 + mid) * 3 + 1] * 0.5, P[(n + s0 + mid) * 3 + 2] * 0.5 + P[(s0 + mid) * 3 + 2] * 0.5),
      post: V3(0, P[(n + s0 + 9) * 3 + 1] * 0.5 + P[(s0 + 9) * 3 + 1] * 0.5, P[(n + s0 + 9) * 3 + 2] * 0.5 + P[(s0 + 9) * 3 + 2] * 0.5), cond: V3(0, dy - 1.5, dz) };
  }

  buildSkull() {
    const S = this.sk = new THREE.Scene(), bone = (ao, en) => { const a = 0.22 + 0.78 * ao; return en > 0.5 ? [a * 1.12, a * 1.12, a * 1.1] : [a, a * lerp(0.86, 1, ao), a * lerp(0.72, 1, ao)]; };
    const bm = (o = {}) => this.mat({ color: '#e2d1b4', roughness: 0.6, transparent: true, ...o }, { grain: 0.35, freq: 0.7 }), tooth = () => this.mat({ color: '#efe6d6', roughness: 0.28, clearcoat: 0.6, clearcoatRoughness: 0.2, envMapIntensity: 0.6 });
    const add = (n, p, m, par = S) => { const o = new THREE.Mesh(this.geo(n, p), m); o.castShadow = o.receiveShadow = true; par.add(o); return o; };
    this.cr = add('cranium', bone, bm()); this.jaw = new THREE.Group(); S.add(this.jaw); this.md = add('mandible', bone, bm(), this.jaw); add('lower', bone, tooth(), this.jaw); add('upper', bone, tooth());
    this.xr = new THREE.Mesh(this.cr.geometry, this.mat({ color: '#cdd9e8', roughness: 0.5, transparent: true, depthWrite: false }, { fres: { p: 2.2, w: 0.5, a: 0.05, b: 0.38 } })); this.xr.renderOrder = 6; S.add(this.xr);
    const mus = (ao, td) => mix3([1, 1, 1], [1.75, 4.2, 4.0], td), mm = (conv, f) => this.mat({ color: '#8f3630', roughness: 0.46, clearcoat: 0.3, clearcoatRoughness: 0.45, transparent: true, side: THREE.DoubleSide }, { grain: 0.8, freq: f, fibre: conv });
    this.te = add('temporalis', mus, mm([0, -26, 34], 1.0)); this.ma = add('masseter', mus, mm([0, 190, 95], 4.2));
    this.br = add('brain', () => [1, 1, 1], this.mat({ color: '#c9a097', roughness: 0.45, clearcoat: 0.35, clearcoatRoughness: 0.4, transparent: true }, { grain: 0.4, freq: 0.5 })); this.br.castShadow = false;
    this.ne = add('nerve', () => [1, 1, 1], this.mat({ color: '#f0c95a', roughness: 0.4, clearcoat: 0.4, emissive: '#6b4a08', emissiveIntensity: 0.5, transparent: true })); this.ne.renderOrder = 7;
    const poly = () => this.mat({ color: '#dff0ff', roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.06, envMapIntensity: 0.55, transparent: true, depthWrite: false }, { fres: { p: 1.7, w: 0.45, a: 0.2, b: 0.6 } });
    const sg = this.geo('splint', () => [1, 1, 1]); const back = poly(); back.side = THREE.BackSide; this.sp = new THREE.Group(); this.spM = [back, poly()];
    this.spM.forEach((m, i) => { const o = new THREE.Mesh(sg, m); o.renderOrder = 8 + i; this.sp.add(o); }); S.add(this.sp);
    this.skKey = this.lights(S, 1.05, V3(-45, 0, 20), [170, 150, 190]); Object.assign(this.skKey.shadow.camera, { left: -130, right: 130, top: 130, bottom: -130, near: 50, far: 600 });
    // splint alone for the end card
    this.solo = new THREE.Scene(); sg.computeBoundingBox(); const bc = sg.boundingBox.getCenter(V3()); this.soloG = new THREE.Group(); const inn = new THREE.Group(); inn.position.copy(bc).negate(); this.soloG.add(inn);
    this.soloM = [poly(), poly()]; this.soloM[0].side = THREE.BackSide; this.soloM.forEach((m, i) => { const o = new THREE.Mesh(sg, m); o.renderOrder = i; inn.add(o); }); this.solo.add(this.soloG); this.lights(this.solo, 2.0, V3(0, 0, 0), [60, 120, 120]);
  }
  jawPose(u) {   // whole mandible on the reduced-joint path (k = 0), relative to the atlas closed position at u = 0
    const D = this.D, { nu, nk } = this.m.disc, f = clamp01(u) * (nu - 1), i = Math.min(nu - 2, f | 0), a = f - i, L = (A2, s = 1) => lerp(A2[i * s], A2[(i + 1) * s], a) - A2[0];
    this.jaw.rotation.x = L(D.a); this.jaw.position.set(0, L(D.dy, nk), L(D.dz));
  }

  // ---------- drawing helpers ---------------------------------------------------------------------------------------
  look(p, q, fov, asp) { const c = this.cam; c.fov = fov; c.aspect = asp; c.position.set(...p); c.up.set(0, 1, 0); c.lookAt(...q); c.updateProjectionMatrix(); c.updateMatrixWorld(); }
  proj(v, R) { const p = v.clone().project(this.cam); return { x: R[0] + (p.x * 0.5 + 0.5) * R[2], y: R[1] + (-p.y * 0.5 + 0.5) * R[3] }; }
  blit(scene, R, a = 1) { const w = Math.round(R[2]), h = Math.round(R[3]); if (a <= 0.003) return; this.r.setSize(w, h, false); this.r.render(scene, this.cam); const x = this.ctx; x.save(); x.globalAlpha = a; x.globalCompositeOperation = 'lighter'; x.drawImage(this.r.domElement, 0, 0, w, h, R[0], R[1], R[2], R[3]); x.restore(); }
  vign(R, e = 90, top = e, bot = e) {   // black feather at the edges of a crop (the bone continues outside the crop)
    const x = this.ctx, g = (x0, y0, x1, y1, X, Y, w, h) => { const q = x.createLinearGradient(x0, y0, x1, y1); q.addColorStop(0, '#000'); q.addColorStop(0.15, '#000'); q.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = q; x.fillRect(X, Y, w, h); }; const [X, Y, w, h] = R;
    g(X, 0, X + e, 0, X, Y, e, h); g(X + w, 0, X + w - e, 0, X + w - e, Y, e, h); g(0, Y, 0, Y + top, X, Y, w, top); g(0, Y + h, 0, Y + h - bot, X, Y + h - bot, w, bot);
  }
  text(s, x0, y, px, { a = 1, color = COL.white, w = 800, tr = 2, align = 'center', max = 940, blur = 14 } = {}) {
    if (a <= 0.003) return; const x = this.ctx, f = (p) => `${w} ${p}px ${F}`; px = fitFontPx(x, s, px, f, tr, max); x.save(); x.globalAlpha = clamp01(a); x.font = f(px); x.textAlign = align; x.textBaseline = 'alphabetic'; x.letterSpacing = `${tr}px`; x.shadowColor = 'rgba(0,0,0,.9)'; x.shadowBlur = blur; x.fillStyle = color; x.fillText(s, x0 + (align === 'center' ? tr / 2 : 0), y); x.restore(); return px;
  }
  kin(s, t, at, out, y, px, o = {}) {   // kinetic line: in on the spoken word, soft exit at `out`
    const st = keywordState({ at, hold: out - at - 0.3, out: 0.3 }, t); if (!st) return; const x = this.ctx, cx = o.x ?? W / 2; x.save(); x.translate(cx, y + st.drift * 0.6); x.scale(st.scale, st.scale); this.text(s, 0, 0, px, { ...o, a: st.alpha * (o.a ?? 1) }); x.restore();
  }
  leader(p, tx, ty, s, a, side = 1) {
    if (a <= 0.003) return; const x = this.ctx; x.save(); x.globalAlpha = a; x.strokeStyle = COL.line; x.lineWidth = 2.5; x.shadowColor = '#000'; x.shadowBlur = 6; x.beginPath(); x.moveTo(p.x, p.y); x.lineTo(lerp(p.x, tx, easeOut(a)), lerp(p.y, ty, easeOut(a))); x.stroke(); x.fillStyle = '#fff'; x.beginPath(); x.arc(p.x, p.y, 6, 0, 7); x.fill(); x.restore();
    this.text(s, tx + side * 12, ty + 11, 34, { a, w: 700, tr: 2, align: side > 0 ? 'left' : 'right' });
  }
  waves(p, t, sc = 1) {   // sound marker at every click: three thin arcs
    const x = this.ctx; for (const e of events) { const d = t - e.t; if (d < 0 || d > 0.6) continue; for (let i = 0; i < 3; i++) { const q = clamp01((d - i * 0.05) / 0.45); if (q <= 0) continue; x.save(); x.globalAlpha = (e.open ? 1 : 0.55) * (1 - q) ; x.strokeStyle = '#fff'; x.lineWidth = 5 * sc; x.lineCap = 'round'; for (const s of [0, Math.PI]) { x.beginPath(); x.arc(p.x, p.y, (55 + i * 34 + 60 * easeOut(q)) * sc, s - 0.55, s + 0.55); x.stroke(); } x.restore(); } }
  }
  painMark(p, t, a) {   // outline ring = "symptom reported here", not a lesion, no glow on tissue
    if (a <= 0) return; const x = this.ctx; for (let i = 0; i < 2; i++) { const q = ((t * 0.75 + i * 0.5) % 1); x.save(); x.globalAlpha = a * (1 - q) * 0.9; x.strokeStyle = COL.red; x.lineWidth = 4; x.beginPath(); x.arc(p.x, p.y, 70 + 95 * q, 0, Math.PI * 2); x.stroke(); x.restore(); }
    x.save(); x.globalAlpha = a; x.strokeStyle = COL.red; x.lineWidth = 4; x.setLineDash([14, 12]); x.lineDashOffset = -t * 20; x.beginPath(); x.arc(p.x, p.y, 70, 0, Math.PI * 2); x.stroke(); x.restore();
  }

  // ---------- scenes ------------------------------------------------------------------------------------------------
  secCam(t, z, asp, wide) { const o = Math.sin(t * 0.45) * 3.2, d = wide; this.look([d * 0.965, 5 + d * 0.12, z + o * 2 + d * 0.13], [0, z === 0 ? 0 : -1.5, z], 24, asp); }

  split(t, a, { g = 0, dimL = 1, dimR = 1 } = {}) {   // g: 0 split -> 1 left panel full frame
    const e = easeInOut(g), RL = [0, lerp(420, 250, e), lerp(540, 1080, e), lerp(980, 1130, e)], RR = [lerp(540, 1080, e), 420, 540, 980], P = {};
    const fr = (R) => { const asp = R[2] / R[3]; return { asp, d: lerp(118, 82, e) * (0.55 / asp) ** lerp(1, 0.55, e) }; };
    if (e < 0.98) { const { asp, d } = fr([0, 0, 540, 980]); P.R = this.pose(curve(RIGHT, t), 0); this.secCam(t + 3, 5, asp, d); this.blit(this.sec, RR, a * dimR * (1 - e)); P.Rp = this.proj(V3(0, P.R.dy + 1.5, P.R.dz + 1), RR); }
    const { asp, d } = fr(RL); P.L = this.pose(curve(LEFT, t), kLeft(t)); this.secCam(t, lerp(5, 6, e), asp, d); this.blit(this.sec, RL, a * dimL);
    P.Lp = this.proj(P.L.disc, RL); P.RL = RL; P.lab = { disc: this.proj(P.L.disc, RL), cond: this.proj(P.L.cond, RL), fossa: this.proj(V3(0, 8.6, -1.5), RL), emin: this.proj(V3(0, 5.2, 9.2), RL) };
    if (e < 0.98) this.vign(RR, 60, 130, 260 * (1 - e) + 1); this.vign(RL, lerp(60, 80, e), 130, 260); return P;
  }

  skullCam(t) {
    const J0 = [82 * 0.965, 14.8, 6 + 10.7], K = [   // continuous path: joint macro -> whole skull -> dentition
      { t: SC.s3, p: J0, q: [0, -1.5, 6] }, { t: SC.s3 + 2.1, p: [505, 52, 392], q: [-30, 12, 6] }, { t: C.vli - 0.2, p: [566, 64, 348], q: [-30, 12, 4] }, { t: C.l7 - 0.4, p: [628, 82, 226], q: [-30, 12, 0] },
      { t: C.dazhe + 0.2, p: [150, -62, 330], q: [-42, -44, 44] }, { t: C.ust + 0.3, p: [95, -70, 300], q: [-45, -44, 44] }, { t: C.prikus + 0.4, p: [30, -58, 275], q: [-45, -44, 44] }, { t: SC.s5, p: [-95, -62, 270], q: [-45, -44, 44] }];
    let i = 0; while (i < K.length - 2 && K[i + 1].t < t) i++; const k1 = K[i], k2 = K[i + 1], u = smooth((t - k1.t) / (k2.t - k1.t)); return { p: mix3(k1.p, k2.p, u), q: mix3(k1.q, k2.q, u) };
  }
  skull(t, a) {
    const c = this.skullCam(t), R = [0, 0, W, H]; this.look(c.p, c.q, 30, W / H);
    const x = ramp(t, C.vli - 0.3, C.vli + 0.9, smooth) * (1 - ramp(t, SC.s4 - 0.2, SC.s4 + 0.9, smooth)), mu = ramp(t, C.zhev - 0.15, C.zhev + 0.5, smooth) * (1 - ramp(t, SC.s4 - 0.75, SC.s4 - 0.1, smooth));
    const set = (m, o) => { m.material.userData.u.uOp.value = o; m.visible = o > 0.01; m.material.depthWrite = o > 0.6; m.castShadow = o > 0.6; };
    set(this.cr, 1 - x); set(this.xr, x); this.xr.material.depthWrite = false; set(this.te, mu * (1 - 0.88 * x)); set(this.ma, mu * (1 - 0.35 * x)); set(this.br, x); this.br.castShadow = false; set(this.ne, x);
    const uS = this.m.uSplint, open = ramp(t, SC.s4 + 0.3, C.dazhe + 0.2), close = ramp(t, C.prikus - 2.0, C.prikus + 0.1); this.jawPose(lerp(0.78 * open, uS, close));
    // splint: comes from the front between the open jaws, then travels the last 12 mm along its path of insertion
    const s1 = ramp(t, C.dazhe - 0.2, C.ust + 0.1, easeInOut), s2 = ramp(t, C.ust, C.prikus - 2.1, easeInOut), n = this.m.occN; this.sp.visible = t > C.dazhe - 0.25;
    this.sp.position.set(n[0] * -12 * (1 - s2), n[1] * -12 * (1 - s2) - 3 * (1 - s1), n[2] * -12 * (1 - s2) + 150 * (1 - s1)); for (const m of this.spM) m.userData.u.uOp.value = smooth(s1 * 2.2);
    this.blit(this.sk, R, a); return { tmj: this.proj(V3(4, 0, 0), R), mas: this.proj(V3(12, -38, 34), R), tem: this.proj(V3(20, 52, 14), R), ner: this.proj(V3(-10, 60, -10), R), spl: this.proj(V3(-20, -47, 66), R), x, mu };
  }

  renderFrame(i) { this.renderTime(i / FPS); }
  grab(m = 'image/jpeg', q = 0.95) { return this.out.toDataURL(m, q); }
  renderTime(t) {
    const x = this.ctx; x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1; x.fillStyle = '#000'; x.fillRect(0, 0, W, H);
    const cf = 1 - ramp(t, OUTRO_T0, OUTRO_T0 + 0.55, smooth);
    if (t < SC.s3 + 0.9) this.s12(t); if (t > SC.s3 - 0.1 && t < SC.s5 + 0.35) this.s34(t); if (t >= SC.s5 && t < OUTRO_T0 + 0.9) this.s5(t, cf);
    drawTopCaption(x, cf);
    if (t > OUTRO_T0) { const u = t - OUTRO_T0; drawLogo(x, W / 2, H * 0.455, { circleA: smooth((u - 0.55) / 0.8), wordA: smooth((u - 1.15) / 0.8) }); }   // brand outro timing (drawOutro), black background by the owner's brief
  }
  heads(t, a, aL = 1, aR = 1) {   // symptom labels over the two panels
    this.text('CLICK', 270, 330, 84, { a: a * aL }); this.text('— NO PAIN', 270, 392, 44, { a: a * aL, w: 700, color: COL.sub }); this.text('PAIN', 810, 330, 84, { a: a * aR, color: COL.red }); this.text('— NO CLICK', 810, 392, 44, { a: a * aR, w: 700, color: COL.sub });
  }
  divider(a) { const x = this.ctx, g = x.createLinearGradient(0, 300, 0, 1400); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.2, 'rgba(255,255,255,.4)'); g.addColorStop(0.8, 'rgba(255,255,255,.4)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.save(); x.globalAlpha = a; x.fillStyle = g; x.fillRect(539, 300, 2, 1100); x.restore(); }

  s12(t) {
    const g = ramp(t, SC.s2 - 0.2, SC.s2 + 0.75, (v) => clamp01(v)), a = 1 - ramp(t, SC.s3, SC.s3 + 0.7, smooth), f = 1 - ramp(t, SC.s2 - 0.25, SC.s2 + 0.15, smooth);
    const hotL = 1 - 0.55 * win(t, C.l2 - 0.1, C.l3 - 0.2, 0.3, 0.3), hotR = 1 - 0.55 * (1 - ramp(t, C.l2 - 0.15, C.l2 + 0.15, smooth)) * ramp(t, 0.5, 0.9, smooth);
    const P = this.split(t, a, { g, dimL: lerp(hotL, 1, g), dimR: hotR }); this.divider(f); this.heads(t, f, Math.max(0.6, hotL), Math.max(0.6, hotR));
    if (g < 0.98) { this.painMark(P.Rp, t, f * hotR); } this.waves(P.Lp, t, lerp(1, 1.5, easeInOut(g)));
    this.kin('WHO NEEDS', t, C.l3, SC.s2 + 0.1, 1470, 104); this.kin('A SPLINT?', t, C.splint - 0.35, SC.s2 + 0.1, 1586, 124);
    // anatomy labels
    const l = (d, o = 0) => ramp(t, SC.s2 + 0.8 + d, SC.s2 + 1.2 + d, smooth) * (1 - ramp(t, C.l5 + 0.2 + o, C.l5 + 0.6 + o, smooth)), Q = P.lab;
    if (g > 0.9) { this.leader(Q.fossa, 760, 420, 'FOSSA', l(0)); this.leader(Q.emin, 330, 420, 'EMINENCE', l(0.15), -1); this.leader(Q.cond, 790, 1010, 'CONDYLE', l(0.3)); this.leader(Q.disc, 250, 800, 'DISC', l(0.5, 0.4), -1); }
    const red = 1 - kLeft(t), st = ramp(t, C.smesh - 0.1, C.smesh + 0.3, smooth) * (1 - ramp(t, C.shch - 0.5, C.shch - 0.15, smooth));
    this.text('DISC DISPLACED', W / 2, 1470, 76, { a: st * clamp01(1 - 2 * red) }); this.text('CLICK — DISC REDUCED', W / 2, 1470, 76, { a: st * clamp01(2 * red - 1), color: COL.blue });
    this.kin('PAINLESS CLICK', t, C.shch - 0.05, SC.s3 + 0.35, 1450, 100); this.kin('≠ TREATMENT INDICATION', t, C.treb, SC.s3 + 0.35, 1560, 72, { color: COL.blue });
    this.badge(ramp(t, SC.s2 + 0.8, SC.s2 + 1.2, smooth) * a);
  }
  badge(a) { this.text('ILLUSTRATIVE MODEL', W / 2, 1650, 22, { a: a * 0.6, w: 600, tr: 4 }); }

  s34(t) {
    const P = this.skull(t, ramp(t, SC.s3 - 0.05, SC.s3 + 0.75, smooth) * (1 - ramp(t, SC.s5 - 0.05, SC.s5 + 0.3, smooth)));
    const w = (a0, b0) => ramp(t, a0, a0 + 0.35, smooth) * (1 - ramp(t, b0 - 0.35, b0, smooth)), x = this.ctx;
    const sg = (y0, y1, a0, a1) => { const g = x.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, `rgba(0,0,0,${a0})`); g.addColorStop(1, `rgba(0,0,0,${a1})`); x.fillStyle = g; x.fillRect(0, y0, W, y1 - y0); }; sg(0, 330, 0.85, 0); sg(1180, 1500, 0, 0.72); sg(1500, H, 0.72, 1);   // readability of the brand line and the keywords
    const jm = w(C.sust - 0.1, C.vli - 0.1); if (jm > 0) { x.save(); x.globalAlpha = jm; x.strokeStyle = '#fff'; x.lineWidth = 4; x.beginPath(); x.arc(P.tmj.x, P.tmj.y, 44, 0, 7); x.stroke(); x.restore(); }
    this.leader(P.tmj, 880, P.tmj.y - 150, 'TMJ', jm, 1); this.leader(P.mas, 760, P.mas.y + 60, 'MASSETER', w(C.zhev, C.vli - 0.1), 1); this.leader(P.tem, 330, P.tem.y - 170, 'TEMPORALIS', w(C.zhev + 0.25, C.vli - 0.1), -1); this.leader(P.ner, 430, P.ner.y - 215, 'NERVOUS SYSTEM', w(C.vli + 0.4, SC.s4 + 0.1), -1);
    // biopsychosocial: three equal lines, no factor is singled out
    [['BIOLOGICAL', C.sust - 0.05], ['PSYCHOLOGICAL', C.psy - 0.05], ['SOCIAL', C.pov - 0.05]].forEach(([s, at], i) => this.kin(s, t, at, SC.s4 + 0.25, 1420 + i * 88, 74));
    this.badge(w(SC.s3 + 1, SC.s5));
    this.kin('SYMPTOM RELIEF', t, C.umen, C.l8 - 0.05, 1420, 100); this.kin('≠ PROOF OF CAUSE', t, C.nedok, C.l8 - 0.05, 1536, 100, { color: COL.blue });
    // splint = one of the conservative tools
    this.kin('CONSERVATIVE CARE', t, C.kons - 0.9, SC.s5 + 0.1, 1370, 76); const c = [['EDUCATION', 0], ['JAW EXERCISE', 0.3], ['SPLINT — IF INDICATED', 0.6]];
    c.forEach(([s, d], i) => this.kin(s, t, C.kons - 0.35 + d, SC.s5 + 0.1, 1444 + i * 62, 46, { w: 700, color: i === 2 ? COL.blue : COL.sub }));
  }

  s5(t, cf) {
    const e = ramp(t, SC.s6, SC.s6 + 0.45, smooth), a = ramp(t, SC.s5 + 0.1, SC.s5 + 0.5, smooth) * (1 - e) * cf, L = win(t, C.l10 - 0.1, C.l11 - 0.15, 0.3, 0.3), R = ramp(t, C.l11 - 0.15, C.l11 + 0.15, smooth);
    if (a > 0.003) {
      const dl = 1 - 0.62 * R, dr = 1 - 0.62 * L, P = this.split(t, a, { dimL: dl, dimR: dr }); this.divider(a); this.waves(P.Lp, t); this.painMark(P.Rp, t, a * dr); const l1 = ramp(t, C.l10 - 0.15, C.l10 + 0.1, smooth);
      this.text('PAINLESS', 270, 324, 62, { a: a * dl, max: 480 }); this.text('CLICK', 270, 392, 62, { a: a * dl, max: 480 }); this.text('PAIN', 810, 392, 84, { a: a * dr, color: COL.red });
      this.kin('DIAGNOSIS', t, C.diag, C.l10 - 0.1, 1470, 110); this.kin('+ CLINICAL GOAL', t, C.klin, C.l10 - 0.1, 1580, 84, { color: COL.blue });
      const end = SC.s6 + 0.35; this.kin('↓', t, C.l10 + 0.35, end, 1420, 70, { x: 270, a: dl }); this.kin('OBSERVATION', t, C.l10 + 0.55, end, 1500, 58, { x: 270, a: dl, max: 480 });
      this.kin('↓', t, C.l11 + 0.35, end, 1420, 70, { x: 810 }); this.kin('DIFFERENTIAL', t, C.l11 + 0.55, end, 1500, 58, { x: 790, max: 470 }); this.kin('DIAGNOSIS', t, C.l11 + 0.75, end, 1566, 58, { x: 790, max: 470 }); void l1;
    }
    if (e > 0) {
      const b = ramp(t, C.potom - 0.1, C.potom + 0.6, smooth) * cf; this.look([0, 62, 150], [0, 0, 0], 30, 1080 / 800); this.soloG.rotation.set(Math.PI * 0.92, 0.5 + (t - C.l12) * 0.28, 0); this.blit(this.solo, [0, 1010, 1080, 800], b);
      const k = (s, at, y, px, col) => { const q = ramp(t, at - 0.06, at + 0.3, smooth) * cf; this.text(s, W / 2, y + 22 * (1 - easeOut((t - at) / 0.55)), px, { a: q, color: col }); };
      k('DIAGNOSIS', C.l12, 640, 142, COL.white); k('FIRST.', C.l12 + 0.35, 780, 142, COL.white); k('APPLIANCE', C.potom, 940, 100, COL.blue); k('SECOND.', C.potom + 0.35, 1046, 100, COL.blue);
    }
  }
}
