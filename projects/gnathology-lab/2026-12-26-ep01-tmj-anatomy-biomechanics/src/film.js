// CK GNATHOLOGY LAB EP01 - TMJ anatomy & biomechanics. Deterministic Three.js film (window.CK contract), one scene, ONE mandible rig:
// a single opening value u moves the mandible, both condyles, both discs, all soft tissues and muscles. Evidence level: ILLUSTRATIVE.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { TOP } from '/legacy/ck-biomechanics-3d/ck-core/web/caption.js';
import { fitFontPx } from '/legacy/ck-biomechanics-3d/ck-core/web/kinetic.js';
import { clamp01, smooth, easeInOut, easeOut, lerp, win } from '/legacy/ck-biomechanics-3d/ck-core/web/ease.js';
import { DURATION, SC, U, CAM, curve } from './motion.js';

const W = 1080, H = 1920, F = 'Montserrat, sans-serif', A = '/outputs/gnath01/assets/', V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const COL = { white: '#ffffff', sub: 'rgba(232,240,248,0.82)', cyan: '#8fdcea', line: 'rgba(255,255,255,0.6)' };
const HEX = { bone: '#e6d6b8', disc: '#7fb4bf', retro: '#a5625c', lig: '#d9cdb4', muscle: '#7e2f2b' };
const step = (t, a, d = 0.7) => smooth((t - a) / d);          // 0 -> 1 from a, over d seconds
const span = (t, a, b, fi = 0.7, fo = 0.7) => clamp01(win(t, a, b, fi, fo));
const NOISE = `float h31(vec3 p){ p = fract(p*vec3(.1031,.1030,.0973)); p += dot(p, p.yxz+33.33); return fract((p.x+p.y)*p.z); }
float vn(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z); }`;

export class Film {
  constructor(s = 1) { this.s = s; this.out = document.createElement('canvas'); this.out.width = Math.round(W * s); this.out.height = Math.round(H * s); this.ctx = this.out.getContext('2d'); }

  async init() {
    const r = this.r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
    r.setPixelRatio(1); r.setSize(this.out.width, this.out.height, false); r.setClearColor('#000000', 1); r.toneMapping = THREE.ACESFilmicToneMapping; r.localClippingEnabled = true; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
    this.env = new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.04).texture;
    const [m, bin] = await Promise.all([fetch(A + 'geo.json').then((x) => x.json()), fetch(A + 'geo.bin').then((x) => x.arrayBuffer())]); this.m = m;
    const T = { float32: Float32Array, int8: Int8Array, uint8: Uint8Array, uint32: Uint32Array, int16: Int16Array }; this.arr = (k) => { const a = m.arrays[k]; return new T[a.t](bin, a.o, a.n); };
    const tl = new THREE.TextureLoader(), tex = async (n) => { const t = await tl.loadAsync(A + n); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
    [this.tT, this.tM] = await Promise.all([tex('cap_temporal.png'), tex('cap_mandible.png')]);
    this.cam = new THREE.PerspectiveCamera(24, W / H, 10, 3000); this.build();
    await Promise.all([document.fonts.load(`800 60px ${F}`), document.fonts.load(`600 30px ${F}`), document.fonts.load('500 28px Inter')]);
  }

  // ---------- materials ---------------------------------------------------------------------------------------------
  /** o: MeshPhysicalMaterial options; g: { grain, freq, conv | axis (fibres), fres (x-ray), fade (local bone dissolves), cut (section fill colours), skin (muscle) } */
  mat(o, { grain = 0, freq = 1, conv = null, axis = null, fres = null, fade = false, cut = null, skin = false, share = null } = {}) {
    const m = new THREE.MeshPhysicalMaterial({ vertexColors: true, forceSinglePass: true, envMap: this.env, envMapIntensity: 0.35, side: cut || skin ? THREE.DoubleSide : THREE.FrontSide, ...o });
    const C = (h) => new THREE.Color(h), u = m.userData.u = share || { uGrain: { value: grain }, uFreq: { value: freq }, uV: { value: V3(...(conv || axis || [0, 1, 0])).multiplyScalar(axis ? 1 / Math.hypot(...axis) : 1) }, uOp: { value: 1 }, uGlow: { value: new THREE.Color(0, 0, 0) },
      uFade: { value: new THREE.Vector2(23, 33) }, uCam: { value: V3() }, uCx: { value: 99 }, uC1: { value: C(cut ? cut[0] : '#000') }, uC2: { value: C(cut ? cut[1] : '#000') }, uCf: { value: cut ? cut[2] : 1 }, uJaw: { value: new THREE.Matrix4() } };
    const fld = conv ? 'float fld(vec3 p){ vec3 d = p - uV; d.x = 0.; float a = atan(d.z, d.y), r = length(d); return vn(vec3(a*uFreq*46., r*.10, p.x*.8)) + .5*vn(vec3(a*uFreq*105., r*.16, p.x*1.4)); }'
      : axis ? 'float fld(vec3 p){ vec3 q = vec3(abs(p.x + 45.), p.yz); float a = dot(q, uV); q -= uV*a; return vn(q*uFreq + uV*a*.07) + .5*vn(q*uFreq*2.3 + uV*a*.12); }' : 'float fld(vec3 p){ return vn(p*uFreq) + .5*vn(p*uFreq*2.7) + .25*vn(p*uFreq*6.1); }';
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, u);
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vO; ${skin ? 'attribute float aW; uniform mat4 uJaw;' : ''}`).replace('#include <begin_vertex>', `#include <begin_vertex>\nvO = position;${skin ? '\ntransformed = mix(position, (uJaw*vec4(position, 1.)).xyz, aW);' : ''}`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vO; uniform float uGrain, uFreq, uOp, uCx, uCf; uniform vec3 uV, uGlow, uCam, uC1, uC2; uniform vec2 uFade;\n${NOISE}\n${fld}`)
        .replace('#include <color_fragment>', `#include <color_fragment>\n${fade ? 'float fd = 1. - smoothstep(uFade.x, uFade.y, length((vO - vec3(0.,-3.,5.))*vec3(1.,.8,1.))); if (fd*uOp < .003) discard;' : ''}\nfloat fv = uGrain > 0. ? fld(vO) : .8; diffuseColor.rgb *= mix(1., .62 + .5*fv, ${conv || axis ? '.9' : '.4'} * step(1e-4, uGrain));`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\nif (uGrain > 0.) { vec3 dx = dFdx(vO), dy = dFdy(vO); float a = fld(vO + dx) - fv, b = fld(vO + dy) - fv; vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition); vec3 R1 = cross(py, normal), R2 = cross(normal, px); float det = dot(px, R1); normal = normalize(abs(det)*normal - uGrain*sign(det)*(a*R1 + b*R2)); }`)
        .replace('#include <opaque_fragment>', `${cut ? `if (!gl_FrontFacing && uCx < 90.) { vec3 q = uCam + (uCx - uCam.x)/(vO.x - uCam.x)*(vO - uCam); float n = ${cut[3] ? 'vn(vec3(0., q.yz*uCf)*vec3(1.,3.,.7))' : 'smoothstep(.25,.75, abs(vn(vec3(3., q.yz*uCf)) - .5)*2.2 + .25*vn(vec3(9., q.yz*uCf*2.3)))'}; outgoingLight = mix(uC1, uC2, n)*.8; }` : ''}
          outgoingLight += uGlow; ${fres ? `float fr = pow(1. - abs(dot(normalize(vViewPosition), normal)), ${fres.p.toFixed(2)}); outgoingLight = mix(outgoingLight, vec3(.86,.93,1.), ${fres.w.toFixed(2)}*fr); diffuseColor.a = uOp * (${fres.a.toFixed(3)} + ${fres.b.toFixed(3)}*fr);` : `diffuseColor.a *= uOp${fade ? '*fd' : ''};`}\n#include <opaque_fragment>`);
    };
    m.customProgramCacheKey = () => JSON.stringify([!!conv, !!axis, fres, fade, !!cut, cut && cut[3], skin]); return m;
  }
  geo(n, paint, skin) {
    const g = new THREE.BufferGeometry(), c = this.arr(n + '.c'), k = c.length / 3, col = new Float32Array(k * 3); for (let i = 0; i < k; i++) col.set(paint(c[i * 3] / 255, c[i * 3 + 1] / 255), i * 3);
    g.setAttribute('position', new THREE.BufferAttribute(this.arr(n + '.p'), 3)); g.setAttribute('normal', new THREE.BufferAttribute(this.arr(n + '.n'), 3, true)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(new THREE.BufferAttribute(this.arr(n + '.i'), 1));
    if (skin) { const w = new Float32Array(k); for (let i = 0; i < k; i++) w[i] = c[i * 3 + 2] / 255; g.setAttribute('aW', new THREE.BufferAttribute(w, 1)); } return g;
  }

  build() {
    const S = this.S = new THREE.Scene(), ivory = (ao, en) => { const a = 0.24 + 0.76 * ao; return en > 0.5 ? [a * 1.12, a * 1.12, a * 1.1] : [a, a * lerp(0.86, 1, ao), a * lerp(0.72, 1, ao)]; };
    const add = (g, m, par = S, sh = true) => { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = sh; par.add(o); return o; };
    const bm = (o = {}) => this.mat({ color: HEX.bone, roughness: 0.58, transparent: true, ...o }, { grain: 0.35, freq: 0.7 }), xr = (b = 0.3) => this.mat({ color: '#cdd9e8', roughness: 0.5, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 4 }, { fres: { p: 2.3, w: 0.5, a: 0.025, b } });
    const tooth = () => this.mat({ color: '#efe6d6', roughness: 0.28, clearcoat: 0.6, clearcoatRoughness: 0.2, envMapIntensity: 0.6, transparent: true });
    this.jaw = new THREE.Group(); S.add(this.jaw); const gc = this.geo('cranium', ivory), gm = this.geo('mandible', ivory);
    this.cr = add(gc, bm()); this.md = add(gm, bm(), this.jaw); this.crx = add(gc, xr(), S, false); this.mdx = add(gm, xr(0.5), this.jaw, false); const pre = (g, par) => { const o = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ colorWrite: false, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 2, transparent: true })); par.add(o); return o; }; this.crp = pre(gc, S); this.mdp = pre(gm, this.jaw); this.mdp.renderOrder = 20; this.md.renderOrder = 21; this.crp.renderOrder = 22; this.cr.renderOrder = 23;     // dissolving bones are drawn LAST, over everything already visible: no popping
        // depth pre-pass: a dissolving bone shows only its outer surface
    this.crx.renderOrder = 6; this.mdx.renderOrder = 5; this.up = add(this.geo('upper', ivory), tooth()); this.lw = add(this.geo('lower', ivory), tooth(), this.jaw); this.hy = add(this.geo('hyoid', ivory), bm());
    // muscles: one mesh per muscle (both sides), skinned to the single mandible matrix
    const td = (a, t) => [1, 1, 1].map((v, i) => lerp(v, [1.9, 4.4, 4.2][i], t)), mm = (g) => this.mat({ color: HEX.muscle, roughness: 0.46, clearcoat: 0.28, clearcoatRoughness: 0.45, transparent: true }, { grain: 0.55, skin: true, ...g });
    const D = { temporalis: { conv: [0, -26, 34], freq: 1 }, masseter: { conv: [0, 190, 95], freq: 4.2 }, mpt: { axis: [14, -40, -14], freq: 1.1 }, lpt_sup: { axis: [17, -4, -17], freq: 1.3 }, lpt_inf: { axis: [15, 12, -16], freq: 1.3 }, digastric: { axis: [0, 0.3, 1], freq: 1.2 }, mylohyoid: { axis: [1, 0.6, 0.2], freq: 0.8 }, geniohyoid: { axis: [0.1, 0, 1], freq: 1.2 }, stylohyoid: { axis: [0.4, 0.8, -0.5], freq: 1.4 } };
    this.mu = {}; for (const k of this.m.muscles) { this.mu[k] = add(this.geo(k, td, true), mm(D[k])); this.mu[k].renderOrder = 3; const b = this.mu[k].userData.front = add(this.mu[k].geometry, mm({ ...D[k], share: this.mu[k].material.userData.u }), S, false); b.renderOrder = 30; b.frustumCulled = this.mu[k].frustumCulled; }     // a fading muscle is drawn twice: behind a dissolving bone, and over the bone it covers
   
    // the two joints: identical anatomy, the right one mirrored about the midsagittal plane; both read the same jaw matrix
    this.gBone = { jt: this.geo('jt', ivory), jm: this.geo('jm', ivory) }; this.soft = {}; const white = new Map();
    for (const k of this.m.soft) { const g = new THREE.BufferGeometry(), n = this.m.arrays['s.' + k + '.v'].s[1]; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(1), 3)); g.setIndex(new THREE.BufferAttribute(this.arr('s.' + k + '.i'), 1)); this.soft[k] = { g, v: this.arr('s.' + k + '.v'), n }; }
    this.plane = new THREE.Plane(V3(-1, 0, 0), 99);
    const joint = (left) => { const G = new THREE.Group(), J = new THREE.Group(), M = {}, cl = left ? { clippingPlanes: [this.plane], clipShadows: true } : {}, cb = ['#c9a27c', '#dcc6a4', 1.6], put = (k, g, o, x, par = G) => { const m = this.mat({ transparent: true, ...o, ...cl }, x); const e = add(g, m, par); e.frustumCulled = false; if (k === 'jt' || k === 'jm') { const z = add(g, this.mat({ transparent: true, colorWrite: false, polygonOffset: true, polygonOffsetFactor: 4, polygonOffsetUnits: 16, ...cl }, { ...x, share: m.userData.u }), par, false); z.renderOrder = 8; z.frustumCulled = false; M['z' + k] = z; e.renderOrder = 9; }     // depth pre-pass: only the outer surface shows where the bone dissolves
        e.onBeforeRender = (r, sc, cam) => { m.userData.u.uCam.value.copy(cam.position); e.worldToLocal(m.userData.u.uCam.value); }; M[k] = m; M['_' + k] = e; return e; };
      if (!left) { G.scale.x = -1; G.position.x = -90; } G.add(J); S.add(G);
      put('jt', this.gBone.jt, { color: HEX.bone, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: 3, polygonOffsetUnits: 8 }, { grain: 0.3, freq: 0.9, fade: true, cut: cb }); put('jm', this.gBone.jm, { color: HEX.bone, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: 3, polygonOffsetUnits: 8 }, { grain: 0.3, freq: 0.9, fade: true, cut: cb }, J);
      const sf = { Articular_disc: [HEX.disc, 0.34, ['#8fc3cc', '#b9dde2', 1.6, 1]], Retrodiscal_tissue: [HEX.retro, 0.5, ['#8f4c47', '#b0685f', 2.2, 1]], Joint_capsule: [HEX.lig, 0.55, ['#b5a88c', '#e6dcc4', 2, 1]], Anterior_disc_attachment: [HEX.lig, 0.5, ['#a89a80', '#d9cdb4', 2, 1]], Discal_attachment_medial: [HEX.lig, 0.5, ['#a89a80', '#d9cdb4', 2, 1]], Discal_attachment_lateral: [HEX.lig, 0.5, ['#a89a80', '#d9cdb4', 2, 1]], Temporomandibular_ligament: ['#e2d8c2', 0.5, ['#b5a88c', '#e6dcc4', 2, 1]], Superior_joint_compartment: ['#9fe6f2', 0.3, ['#9fe6f2', '#d6f8ff', 1, 1]], Inferior_joint_compartment: ['#ffffff', 0.3, ['#e8f6ff', '#ffffff', 1, 1]] };
      for (const k of this.m.soft) { const [c, ro, cut] = sf[k]; put(k, this.soft[k].g, { color: c, roughness: ro, clearcoat: k === 'Articular_disc' ? 0.6 : 0.3, clearcoatRoughness: 0.3, side: THREE.DoubleSide }, { cut, ...(k.includes('compartment') || k === 'Articular_disc' ? {} : { grain: k[0] === 'R' ? 0.22 : 0.07, freq: 1.6 }) }); if (k !== 'Articular_disc') M['_' + k].renderOrder = k.includes('compartment') ? 11 : 12;     // fades over the bone behind it
        if (k.includes('compartment')) { M['_' + k].castShadow = false; M[k].userData.u.uGlow.value.set(k[0] === 'S' ? '#3fb4c8' : '#a8c4cc').multiplyScalar(0.7); } }
      return { G, J, M }; };
    this.L = joint(true); this.R = joint(false);
    const cap = (t, par) => { const c = this.m.cap, w = c.z[1] - c.z[0], h = c.y[1] - c.y[0], g = new THREE.PlaneGeometry(w, h); g.rotateY(Math.PI / 2); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, 1 - uv.getX(i)); g.translate(0.01, (c.y[0] + c.y[1]) / 2, (c.z[0] + c.z[1]) / 2); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3));
      const o = new THREE.Mesh(g, this.mat({ map: t, bumpMap: t, bumpScale: 1.2, roughness: 0.55, transparent: true, clearcoat: 0.25, clearcoatRoughness: 0.4, alphaTest: 0.02 }, { fade: true })); o.receiveShadow = true; o.renderOrder = 10; par.add(o); return o; };
    this.caps = [cap(this.tT, S), cap(this.tM, this.L.J)];
    // exact planar cut faces of disc and retrodiscal tissue (their grids have a slice in the section plane)
    const strip = (n, a, b, o, g) => { const G = new THREE.BufferGeometry(), id = []; for (let j = 0; j < n - 1; j++) id.push(2 * j, 2 * j + 1, 2 * j + 2, 2 * j + 1, 2 * j + 3, 2 * j + 2); G.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 6), 3)); G.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 6).map((v, i) => (i % 3 ? 0 : 1)), 3)); G.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 6).fill(1), 3)); G.setIndex(id);
      const m = new THREE.Mesh(G, this.mat({ transparent: true, side: THREE.DoubleSide, ...o }, g)); m.frustumCulled = false; m.receiveShadow = true; m.renderOrder = 1; S.add(m); return Object.assign(m, { n, a, b }); };
    const dn = this.m.disc, NR = 26, sc = dn.sec; this.strips = { Articular_disc: strip(dn.ns, (j) => sc * dn.ns + j, (j) => (dn.nx + sc) * dn.ns + j, { color: '#7dbcc8', roughness: 0.5, clearcoat: 0.25 }, { grain: 0.03, axis: [0, 0.35, 1], freq: 3 }), Retrodiscal_tissue: strip(NR, (j) => sc * NR + j, (j) => (dn.nx + sc) * NR + j, { color: '#b9553f', roughness: 0.55, clearcoat: 0.2 }, { grain: 0.1, axis: [0, 0.5, -1], freq: 1.4 }) }; this.strips.Retrodiscal_tissue.renderOrder = 13;
    // light rig: follows the camera azimuth so that the rim light always separates the bone from black
    const dl = (c, i) => { const l = new THREE.DirectionalLight(c, i); S.add(l, l.target); return l; }; this.key = dl('#fff2e2', 2.7); this.key.castShadow = true; this.key.shadow.mapSize.set(this.s < 0.8 ? 1024 : 2048, this.s < 0.8 ? 1024 : 2048); Object.assign(this.key.shadow, { bias: -0.0008, normalBias: 0.3, radius: 5 });
    this.rim1 = dl('#a9ccff', 2.4); this.rim2 = dl('#dbe9ff', 1.3); S.add(new THREE.HemisphereLight('#dfe9ff', '#2a1d14', 0.32));
  }

  // ---------- pose ----------------------------------------------------------------------------------------------------
  pose(u) {
    const nu = this.m.nu, f = clamp01(u) * (nu - 1), i = Math.min(nu - 2, f | 0), a = f - i, L = (k) => { const q = this.arr('m.' + k); return lerp(q[i], q[i + 1], a); }, al = L('al'), dy = L('dy'), dz = L('dz');
    for (const g of [this.jaw, this.L.J, this.R.J]) { g.rotation.x = al; g.position.set(0, dy, dz); }
    const M4 = new THREE.Matrix4().makeRotationX(al).setPosition(0, dy, dz); for (const k in this.mu) this.mu[k].material.userData.u.uJaw.value.copy(M4);
    for (const k in this.soft) { const { g, v, n } = this.soft[k], P = g.attributes.position.array, o = i * n * 3, o2 = o + n * 3; for (let j = 0; j < n * 3; j++) P[j] = (v[o + j] * (1 - a) + v[o2 + j] * a) / 1000; g.attributes.position.needsUpdate = true; g.computeVertexNormals(); }
    for (const k in this.strips) { const m = this.strips[k], P = this.soft[k].g.attributes.position.array, q = m.geometry.attributes.position.array; for (let j = 0; j < m.n; j++) for (const [o, e] of [[0, m.a(j) * 3], [3, m.b(j) * 3]]) { q[j * 6 + o] = 0.015; q[j * 6 + o + 1] = P[e + 1]; q[j * 6 + o + 2] = P[e + 2]; } m.geometry.attributes.position.needsUpdate = true; }
    this.J = { al, dy, dz, phi: L('phi'), op: L('op') };
  }
  P(k, i, j, up = 0) { const { ns, nx } = this.m.disc, P = this.soft[k].g.attributes.position.array, e = ((up ? nx * ns : 0) + i * ns + j) * 3; return V3(P[e], P[e + 1], P[e + 2]); }      // disc grid point
  mid(j, i = this.m.disc.sec) { return this.P('Articular_disc', i, j).add(this.P('Articular_disc', i, j, 1)).multiplyScalar(0.5); }
  jw(x, y, z) { const { al, dy, dz } = this.J, c = Math.cos(al), s = Math.sin(al); return V3(x, y * c - z * s + dy, y * s + z * c + dz); }                                             // mandible-fixed point

  // ---------- 2D helpers ------------------------------------------------------------------------------------------------
  proj(v) { const p = v.clone().project(this.cam); return { x: (p.x * 0.5 + 0.5) * W, y: (-p.y * 0.5 + 0.5) * H }; }
  text(s, x0, y, px, { a = 1, color = COL.white, w = 800, tr = 2, align = 'center', max = 940, blur = 14 } = {}) {
    if (a <= 0.003) return; const x = this.ctx, f = (p) => `${w} ${p}px ${F}`; px = fitFontPx(x, s, px, f, tr, max); x.save(); x.globalAlpha = clamp01(a); x.font = f(px); x.textAlign = align; x.textBaseline = 'alphabetic'; x.letterSpacing = `${tr * this.s}px`; x.shadowColor = 'rgba(0,0,0,.95)'; x.shadowBlur = blur * this.s; x.fillStyle = color; x.fillText(s, x0 + (align === 'center' ? tr / 2 : 0), y); x.restore();
  }
  kin(s, t, a, b, y, px, o = {}) { const q = span(t, a, b, 0.55, 0.45); if (q > 0) this.text(s, o.x ?? W / 2, y + (1 - easeOut((t - a) / 0.6)) * 14, px, { ...o, a: q * (o.a ?? 1) }); }
  leader(v, tx, ty, s, a, side = 1, px = 33) {      // thin line from an anatomical point to its label
    if (a <= 0.003) return; const p = this.proj(v), x = this.ctx, q = easeOut(a); x.save(); x.globalAlpha = a; x.strokeStyle = COL.line; x.lineWidth = 2; x.shadowColor = '#000'; x.shadowBlur = 5; x.beginPath(); x.moveTo(p.x, p.y); x.lineTo(lerp(p.x, tx, q), lerp(p.y, ty, q)); x.stroke(); x.fillStyle = '#fff'; x.beginPath(); x.arc(p.x, p.y, 5, 0, 7); x.fill(); x.restore();
    { const LL = s.split('\n'); x.save(); x.font = `700 ${px}px ${F}`; x.letterSpacing = `${this.s}px`; const w = Math.max(...LL.map((l) => x.measureText(l).width)) / 1 + 26, h = LL.length * px * 1.15 + 18; x.globalAlpha = a * 0.62; x.fillStyle = '#000'; x.beginPath(); x.roundRect(side > 0 ? tx : tx - w, ty - h / 2, w, h, 10); x.fill(); x.restore(); }
    s.split('\n').forEach((l, i, L) => this.text(l, tx + side * 12, ty + 11 + (i - (L.length - 1) / 2) * px * 1.15, px, { a, w: 700, tr: 1, align: side > 0 ? 'left' : 'right', max: 460 }));
  }
  path(pts, a, { color = COL.cyan, w = 6, head = 0, tail = 0, dash = null } = {}) {   // polyline of 2D points; head = arrow size
    if (a <= 0.003 || pts.length < 2) return; const x = this.ctx; x.save(); x.globalAlpha = a; x.strokeStyle = x.fillStyle = color; x.lineWidth = w; x.lineCap = x.lineJoin = 'round'; x.shadowColor = 'rgba(0,0,0,.85)'; x.shadowBlur = 8 * this.s; if (dash) x.setLineDash(dash); x.beginPath(); pts.forEach((p, i) => (i ? x.lineTo(p.x, p.y) : x.moveTo(p.x, p.y))); x.stroke(); x.setLineDash([]);
    const tip = (p, q) => { const d = Math.atan2(p.y - q.y, p.x - q.x), h = head; x.beginPath(); x.moveTo(p.x + Math.cos(d) * h, p.y + Math.sin(d) * h); x.lineTo(p.x + Math.cos(d + 2.45) * h * 0.8, p.y + Math.sin(d + 2.45) * h * 0.8); x.lineTo(p.x + Math.cos(d - 2.45) * h * 0.8, p.y + Math.sin(d - 2.45) * h * 0.8); x.closePath(); x.fill(); };
    if (head) { const n = pts.length; tip(pts[n - 1], pts[Math.max(0, n - 4)]); if (tail) tip(pts[0], pts[Math.min(n - 1, 3)]); } x.restore();
  }
  arrow3(from, to, a, o = {}) { if (a <= 0.003) return; const q = easeOut(a), P = []; for (let i = 0; i <= 12; i++) P.push(this.proj(from.clone().lerp(to, (i / 12) * q))); this.path(P, a, { head: 24, w: 7, ...o }); }
  scrim(y0, y1, a) { const x = this.ctx, g = x.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.45, `rgba(0,0,0,${0.72 * a})`); g.addColorStop(1, `rgba(0,0,0,${0.9 * a})`); x.fillStyle = g; x.fillRect(0, y0, W, H - y0); }

  // ---------- frame ----------------------------------------------------------------------------------------------------------
  renderTime(t) {
    t = Math.min(DURATION - 1e-4, Math.max(0, t)); const x = this.ctx, c = this.cam, L = this.L.M, R = this.R.M, op = (m, a) => { m.userData.u.uOp.value = a; }, vis = (o, a) => { o.visible = a > 0.004; op(o.material, a); };
    this.pose(this.uFix ?? U(t));
    // camera
    const [az, el, d, tx, ty, tz] = [1, 2, 3, 4, 5, 6].map((k) => curve(CAM, t, k)), A1 = az * Math.PI / 180, E1 = el * Math.PI / 180, tgt = V3(tx, ty, tz), sway = 0;
    c.position.set(tx + d * Math.cos(E1) * Math.cos(A1 + sway), ty + d * Math.sin(E1), tz + d * Math.cos(E1) * Math.sin(A1 + sway)); c.lookAt(tgt); c.near = Math.max(5, d - 330); c.far = d + 500; c.updateProjectionMatrix(); c.updateMatrixWorld();
    const rot = (px, py, pz) => { const a = A1 * 0.85; return V3(px * Math.cos(a) - pz * Math.sin(a), py, px * Math.sin(a) + pz * Math.cos(a)).add(tgt); }, big = d > 250, k = big ? 2.2 : 1;     // rig in camera azimuth
    this.key.position.copy(rot(150 * k, 120 * k, 95 * k)); this.rim1.position.copy(rot(-170, 130, -120)); this.rim2.position.copy(rot(-60, -110, 190)); for (const l of [this.key, this.rim1, this.rim2]) { l.target.position.copy(tgt); l.target.updateMatrixWorld(); }
    const q = big ? 135 : 42, sc = this.key.shadow.camera; Object.assign(sc, { left: -q, right: q, top: q, bottom: -q, near: 20, far: 900 }); sc.updateProjectionMatrix();
    // visibility (0..1) of every layer
    const S6 = span(t, SC.s6 - 0.1, SC.s7 + 0.3, 0.9, 0.9), S7 = step(t, SC.s7 - 0.4, 1.2), S8 = step(t, SC.s8, 1.3), pt = span(t, 63.1, 68.3, 0.8, 0.8), sub = span(t, 68.0, 70.3, 0.7, 0.6), all = step(t, 70.0, 0.7) * (1 - step(t, 71.2, 0.8));
    const skull = Math.max(1 - step(t, 1.0, 1.3), S6 * (1 - pt) * (1 - sub)), ghost = clamp01(Math.max((1 - skull) * (step(t, 1.0, 1.0) * (1 - step(t, 13.6, 1.2)) + S6 + S7 * (1 - S8)), 0)) , macro = span(t, 13.2, SC.s6 + 0.2, 1.4, 0.9);
    const jv = clamp01(Math.max(step(t, 0.9, 1.0) * (1 - step(t, SC.s6 - 0.2, 0.8)), S7)), jr = jv * (1 - macro) * (1 - S8) * step(t, 4.6, 1.2);
    const mand = clamp01(Math.max(skull, step(t, 4.8, 1.0) * (1 - step(t, 12.6, 1.2)), S7 * (1 - S8), sub, all)), lp = span(t, 65.9, 68.2, 0.6, 0.6), teeth = clamp01(Math.max(skull, mand, pt * 0.9) * (1 - lp));
    vis(this.cr, skull); vis(this.md, Math.min(mand, 1 - 0.0)); vis(this.crx, ghost * (0.8 + 0.2 * S7) * (1 - 0.75 * sub)); vis(this.mdx, clamp01((1 - mand) * ghost)); vis(this.up, clamp01(Math.max(skull, teeth) * (1 - macro) * (1 - sub))); vis(this.lw, clamp01(teeth * (1 - macro))); vis(this.hy, clamp01(Math.max(sub, all)));
    this.crp.visible = skull > 0.004 && skull < 0.996; this.mdp.visible = mand > 0.004 && mand < 0.996; this.md.castShadow = mand > 0.6; this.cr.castShadow = skull > 0.6;
    let shI = 1; const cast = (o, v) => { o.castShadow = v > 0.5; if (v > 0.004) shI = Math.min(shI, clamp01(Math.abs(v - 0.5) * 5)); }; for (const v of [skull, mand]) if (v > 0.004) shI = Math.min(shI, clamp01(Math.abs(v - 0.6) * 5));     // a caster is switched only while the shadow is faded out
    // section plane: lateral half removed only while the section is shown
    const iso = span(t, 32.2, 36.3, 0.9, 0.9), secA = step(t, 13.9, 1.5) * (1 - step(t, 57.4, 0.8)) , sec = Math.max(secA, step(t, 80.6, 1.4)), early = span(t, 1.3, 5.6, 1.0, 0.9), cut = Math.max(sec, early), cx = cut <= 0 ? 99 : lerp(18, 0, easeInOut(cut));
    this.plane.constant = cx; for (const n of ['jt', 'jm', ...this.m.soft]) L[n].userData.u.uCx.value = cx; const atSec = cx < 4, nearSec = clamp01(1 - (cx - 0.02) / 4);
    for (const o of this.caps) { o.visible = atSec && jv > 0.004; op(o.material, jv * (1 - iso) * nearSec); }
    const bones = jv * (1 - iso); for (const [M, a, b] of [[L, jv, bones], [R, jr, jr]]) for (const n of ['jt', 'jm']) { const v = n === 'jm' && M === L ? Math.max(b, lp) : b; M['_' + n].visible = v > 0.004; M['z' + n].visible = v > 0.004; op(M[n], v); cast(M['_' + n], v); }
    const lig = span(t, 12.9, 15.0, 0.7, 0.5), capA = Math.max(span(t, 21.0, 27.9, 0.6, 0.8), lig, early * 0, step(t, 82, 1) * 0.9);
    const soft = { Articular_disc: 1, Retrodiscal_tissue: 1 - iso * 1, Joint_capsule: capA, Anterior_disc_attachment: capA, Discal_attachment_medial: 1 - iso, Discal_attachment_lateral: (1 - iso) * step(cut, 0.5, 0.1), Temporomandibular_ligament: lig };
    for (const [M, a] of [[L, jv], [R, jr]]) for (const n in soft) { const s = clamp01(Math.max(a * soft[n], n === 'Articular_disc' && M === L ? lp : 0)); M['_' + n].visible = s > 0.004; op(M[n], s); cast(M['_' + n], s); }
    for (const k in this.strips) { const a = clamp01(jv * soft[k]) * nearSec; this.strips[k].visible = atSec && a > 0.004; op(this.strips[k].material, a); }
    // compartments
    const cs = Math.max(span(t, 36.7, 39.0, 0.5, 0.6), span(t, 44.4, 49.6, 0.8, 0.6), span(t, 52.6, 57.4, 0.8, 0.5)), ci = Math.max(span(t, 37.8, 39.0, 0.5, 0.6), span(t, 41.4, 49.6, 0.7, 0.6), span(t, 51.6, 57.4, 0.8, 0.5));
    for (const [n, a] of [['Superior_joint_compartment', cs], ['Inferior_joint_compartment', ci]]) { L['_' + n].visible = a > 0.004; op(L[n], a * 0.95); R['_' + n].visible = false; }
    // disc glow while the two joints are introduced as one system
    const g2 = span(t, 6.4, 12.4, 0.8, 0.8) + 0.6 * S7 * (1 - S8), pu = 0.75 + 0.25 * Math.sin(t * 3.2); for (const M of [L, R]) M.Articular_disc.userData.u.uGlow.value.set('#2f8fa0').multiplyScalar(0.35 * g2 * pu);
    // muscles
    const mk = { masseter: Math.max(span(t, 58.5, 61.5), all), temporalis: Math.max(span(t, 60.8, 63.4), all), mpt: Math.max(span(t, 63.2, 66.1), all), lpt_sup: Math.max(span(t, 65.7, 68.3), all), lpt_inf: Math.max(span(t, 65.7, 68.3), all) }; for (const n of ['digastric', 'mylohyoid', 'geniohyoid', 'stylohyoid']) mk[n] = Math.max(span(t, 67.9, 70.4), all);
    for (const n in this.mu) { vis(this.mu[n], mk[n]); cast(this.mu[n], mk[n]); const solid = mk[n] > 0.996; this.mu[n].material.depthWrite = solid; this.mu[n].userData.front.visible = mk[n] > 0.004 && !solid; }
    this.key.shadow.intensity = shI; this.r.toneMappingExposure = 1.0; this.r.render(this.S, c);
    x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.fillStyle = '#000'; x.fillRect(0, 0, this.out.width, this.out.height); const end = 1 - 0.35 * S8 * 0; x.globalAlpha = end; x.drawImage(this.r.domElement, 0, 0); x.globalAlpha = 1; x.setTransform(this.s, 0, 0, this.s, 0, 0);
    this.overlay(t, { early });
  }

  overlay(t) {
    const x = this.ctx, sec = this.m.disc.sec, { al, dy, dz } = this.J; const tag = (s, a, b) => this.kin(s, t, a, b, 1742, 23, { w: 500, tr: 2, color: COL.sub });
    x.save(); x.font = TOP.font; x.textAlign = 'center'; x.letterSpacing = `${TOP.spacing * this.s}px`; x.globalAlpha = 1 - step(t, 80.2, 0.5); x.shadowColor = 'rgba(0,0,0,.85)'; x.shadowBlur = 10 * this.s; x.fillStyle = TOP.color; x.fillText('CK GNATHOLOGY LAB', W / 2 + TOP.spacing / 2, TOP.baseline); x.restore();
    this.scrim(1330, 1640, Math.max(span(t, 28.6, 35.8), span(t, 38.4, 57.9), span(t, 14.6, 27.9)));
    // S01
    if (t < 5.4) { this.scrim(1330, 1700, span(t, 0.2, 5.1)); this.kin('MORE THAN A HINGE', t, 0.35, 4.9, 1540, 84, { tr: 1 }); this.kin('THE TEMPOROMANDIBULAR JOINT', t, 1.0, 4.9, 1606, 36, { w: 600, tr: 4, color: COL.cyan }); }
    // S02: both condyles marked at the same time, linked through the one mandible
    { const a = span(t, 6.6, 12.2, 0.8, 0.7); if (a > 0) { for (const X of [0, -90]) { const p = this.proj(V3(X, dy - 0.5, dz + 1)); x.save(); x.globalAlpha = a; x.strokeStyle = COL.cyan; x.lineWidth = 4; x.shadowColor = '#000'; x.shadowBlur = 8; x.beginPath(); x.arc(p.x, p.y, 92 * lerp(1.35, 1, easeOut((t - 6.6) / 0.9)), 0, 7); x.stroke(); x.restore(); }
      const b = span(t, 7.9, 12.2, 0.9, 0.7), P = [[0, -14, -1], [2, -32, -1], [-4, -52, 12], [-18, -60, 40], [-34, -63, 66], [-45, -64, 74], [-56, -63, 66], [-72, -60, 40], [-86, -52, 12], [-92, -32, -1], [-90, -14, -1]].map((q) => this.jw(...q)), C = new THREE.CatmullRomCurve3(P), n = 80, g = easeInOut((t - 7.9) / 1.4), Q = []; for (let i = 0; i <= n * 0.5 * g; i++) Q.push(i); for (const s of [0, 1]) this.path(Q.map((i) => this.proj(C.getPoint(s ? 1 - i / n : i / n))), b * 0.9, { w: 4, dash: [2, 13] }); }
      this.kin('TWO JOINTS.', t, 6.7, 12.3, 1590, 78); this.kin('ONE MANDIBLE.', t, 7.9, 12.3, 1680, 78, { color: COL.cyan }); }
    // S03: static section, labels one by one
    { const lab = [[16.0, V3(0, 7.6, -0.6), 640, 420, 'Mandibular fossa', 1], [17.6, V3(0, 5.6, 9.5), 420, 440, 'Articular\neminence', -1], [19.2, this.jw(0, -2.5, 0.4), 720, 1400, 'Mandibular\ncondyle', 1], [20.6, this.mid(20), 250, 860, 'Articular\ndisc', -1], [22.2, this.capPt(0.55, 1), 262, 1190, 'Joint\ncapsule', -1], [23.8, this.retPt(), 745, 1230, 'Retrodiscal\ntissue', 1]];
      for (const [a, v, X, Y, s, sd] of lab) this.leader(v, X, Y, s, span(t, a, 27.7, 0.7, 0.6), sd); this.kin('SAGITTAL SECTION', t, 14.9, 27.6, 1560, 40, { w: 700, tr: 6 }); this.kin('ANTERIOR', t, 15.0, 27.6, 1640, 24, { x: 170, w: 600, tr: 4, color: COL.sub }); this.kin('POSTERIOR', t, 15.0, 27.6, 1640, 24, { x: 910, w: 600, tr: 4, color: COL.sub }); }
    // S04: disc
    { const o = 36.1, dk = (a, b, j, X, Y, s, sd) => this.leader(this.mid(j), X, Y, s, span(t, a, b, 0.6, 0.5), sd, 32); dk(29.2, 32.6, 40, 268, 1160, 'ANTERIOR\nBAND', -1); dk(30.1, 32.6, 28, 300, 640, 'INTERMEDIATE\nZONE', -1); dk(31.0, 32.6, 9, 800, 560, 'POSTERIOR\nBAND', 1);
      dk(33.5, 35.5, 42, 280, 1210, 'ANTERIOR\nBAND', -1); dk(33.5, 35.5, 28, 290, 700, 'INTERMEDIATE\nZONE', -1); dk(33.5, 35.5, 9, 790, 640, 'POSTERIOR\nBAND', 1); this.kin('BICONCAVE ARTICULAR DISC', t, 28.8, 35.6, 1560, 46, { tr: 4 });
      this.leader(this.surf(20, 1), 560, 500, 'SUPERIOR JOINT\nCOMPARTMENT', span(t, 36.8, 39.0, 0.5, 0.5), 1, 32); this.leader(this.surf(16, 0), 640, 1290, 'INFERIOR JOINT\nCOMPARTMENT', span(t, 37.9, 39.0, 0.5, 0.5), 1, 32);
      const a = span(t, 38.7, 40.4, 0.5, 0.5); if (a > 0) { const pulse = 0.7 + 0.3 * Math.sin((t - o) * 6); for (let j = 15; j <= 35; j += 5) { const p = this.P('Articular_disc', sec, j, 1), q = this.P('Articular_disc', sec, j), n = p.clone().sub(q).setX(0).normalize(); this.arrow3(p.clone().addScaledVector(n, 2.9), p.clone().addScaledVector(n, 0.9), a * pulse, { color: '#fff', w: 5, head: 15 }); this.arrow3(q.clone().addScaledVector(n, -2.9), q.clone().addScaledVector(n, -0.9), a * pulse, { color: '#fff', w: 5, head: 15 }); } }
      this.kin('DISTRIBUTES LOAD · FACILITATES GLIDING', t, 38.6, 40.4, 1560, 42, { tr: 2 }); this.kin('Arrows schematic, not a stress measurement', t, 38.6, 40.4, 1620, 25, { w: 500, tr: 1, color: COL.sub }); }
    // S05: rotation and translation run together; the captions enter one after the other, the motion does not
    {  const r = Math.max(span(t, 41.5, 49.6, 0.7, 0.6), span(t, 51.8, 57.5, 0.6, 0.5)), g = Math.max(span(t, 44.3, 49.6, 0.8, 0.6), span(t, 52.4, 57.5, 0.6, 0.5));
      if (r > 0) { const m0 = this.jw(0, 3.4, 0.2), m1 = this.jw(0, -15, -0.8); this.path([this.proj(m0), this.proj(m1)], r * 0.8, { color: '#fff', w: 3, dash: [10, 9] }); this.path(this.rotArc(), r, { color: '#fff', w: 6, head: 22 }); }
      if (g > 0) { const yy = this.arr('m.dy'), zz = this.arr('m.dz'), n = this.m.nu, pt = (i) => this.proj(V3(0, yy[i], zz[i])), full = [], P = []; for (let i = 0; i < n; i++) { full.push(pt(i)); if (i < (this.uFix ?? U(t)) * (n - 1)) P.push(pt(i)); } P.push(this.proj(V3(0, dy, dz))); this.path(full, g * 0.45, { w: 3, dash: [3, 10] }); this.path(P, g, { w: 8, head: P.length > 6 ? 22 : 0 }); const s0 = pt(0); x.save(); x.globalAlpha = g; x.fillStyle = '#fff'; x.beginPath(); x.arc(s0.x, s0.y, 8, 0, 7); x.fill(); x.restore(); }
      this.kin('ROTATION', t, 41.5, 49.6, 1560, 62, { x: 300, tr: 2, max: 440 }); this.kin('Inferior joint compartment', t, 41.7, 49.6, 1610, 27, { x: 300, w: 600, tr: 0, max: 440, color: COL.sub });
      this.kin('TRANSLATION', t, 44.3, 49.6, 1560, 62, { x: 780, tr: 2, max: 440, color: COL.cyan }); this.kin('Superior joint compartment', t, 44.5, 49.6, 1610, 27, { x: 780, w: 600, tr: 0, max: 440, color: COL.sub });
      this.kin('COORDINATED', t, 51.4, 57.6, 1550, 74); this.kin('ROTATION AND TRANSLATION', t, 51.9, 57.6, 1622, 50, { color: COL.cyan }); tag('Educational reconstruction · path and range are schematic', 41.2, 57.6); }
    // S06
    { const T = (a, b, n, role, dep) => { this.kin(n, t, a, b, 1570, 74); this.kin(role, t, a + 0.25, b, 1636, 34, { w: 700, tr: 4, color: dep ? COL.cyan : COL.sub }); }, S = (v) => V3(-90 - v.x, v.y, v.z);
      T(58.8, 61.0, 'MASSETER', 'ELEVATES THE MANDIBLE', 0); T(61.2, 63.2, 'TEMPORALIS', 'ELEVATES THE MANDIBLE', 0); T(63.5, 65.8, 'MEDIAL PTERYGOID', 'ELEVATES THE MANDIBLE', 0); T(66.0, 68.1, 'LATERAL PTERYGOID', 'OPENING · PROTRUSION', 1); T(68.3, 70.2, 'SUPRAHYOID MUSCLES', 'ASSIST OPENING', 1);
      const ar = (a, b, L) => { const q = span(t, a, b, 0.6, 0.4); for (const [f, g, dep] of L) this.arrow3(f, g, q, { color: dep ? COL.cyan : '#fff' }); };
      ar(59.3, 61.0, [[this.jw(9, -44, 14), V3(14, -12, 27)], [this.jw(8, -42, 4), V3(13, -14, 14)]]); ar(61.7, 63.2, [[V3(14, 12, 30), V3(20, 52, 34)], [V3(14, 12, 18), V3(22, 48, 4)], [V3(12, 10, 36), V3(10, 46, 52)]]);
      ar(64.0, 65.8, [[this.jw(-9, -44, 7), V3(-24, -10, 28)]]); ar(66.5, 68.1, [[this.jw(-4, 1, 5), V3(-20, 5, 22), 1], [this.jw(-5, -4, 5), V3(-18, -9, 21), 1], [this.jw(-6, -6, 5), V3(-17, -14, 22), 1]]);
      ar(68.8, 70.2, [[this.jw(-34, -67, 58), V3(-37, -73, 30), 1], [this.jw(-56, -67, 58), V3(-53, -73, 30), 1]]); this.kin('Attachments and activity vary between individuals', t, 66.4, 68.1, 1692, 25, { w: 500, tr: 1, color: COL.sub });
      this.kin('COORDINATED', t, 70.3, 72.0, 1570, 70); this.kin('MUSCULAR CONTROL', t, 70.45, 72.0, 1648, 70, { color: COL.cyan }); }
    // S07
    { const a = 72.6; [['FORM.', 0], ['MOTION.', 1.7], ['FUNCTION.', 3.4]].forEach(([s, o], i) => this.kin(s, t, a + o, 79.6, 1640, 52, { x: [205, 500, 835][i], tr: 1, max: 360, color: i === 1 ? COL.cyan : '#fff' })); tag('One mandible · both condyles move together', 73.2, 79.6); }
    // S08
    if (t > 80) { this.scrim(1010, 1290, step(t, 81.0, 0.8)); this.kin('CK GNATHOLOGY LAB', t, 81.1, 89, 300, 62, { tr: 6 }); this.kin('EP01 — TMJ ANATOMY & BIOMECHANICS', t, 81.6, 89, 360, 34, { w: 600, tr: 2, color: COL.cyan }); this.kin('Next episode', t, 82.6, 89, 1290, 30, { w: 600, tr: 3, color: COL.sub }); this.kin('INTERNAL DERANGEMENTS', t, 82.8, 89, 1352, 58);
      ['Sources', 'Wilkie & Al-Ani, Br Dent J 2022 · Whyte et al., Clin Radiol 2021', 'Gharavi et al., Diagnostics 2022 · de Oliveira et al., Radiol Bras 2023', 'Jász et al., BDJ Open 2024', 'Educational reconstruction, not a patient-specific simulation', 'Anatomy: Z-Anatomy / BodyParts3D, CC BY-SA 4.0 (modified)'].forEach((s, i) => this.kin(s, t, 83.4 + i * 0.12, 89, 1462 + i * 44 + (i > 3 ? 18 : 0), i ? 26 : 28, { w: i ? 500 : 700, tr: i ? 0.5 : 3, color: i > 3 ? 'rgba(200,214,226,.7)' : COL.sub, max: 960 })); }
  }
  capPt(s, ant) { const P = this.soft.Joint_capsule.g.attributes.position.array, NP = 72, v = Math.round(s * 15); let b = 0, bd = 1e9; for (let k = 0; k < NP; k++) { const e = (v * NP + k) * 3; if ((P[e + 2] > this.J.dz + 3) !== !!ant) continue; if (Math.abs(P[e]) < bd) { bd = Math.abs(P[e]); b = e; } } return V3(0, P[b + 1], P[b + 2]); }
  retPt() { const P = this.soft.Retrodiscal_tissue.g.attributes.position.array, NR = 26, nx = this.m.disc.nx, sec = this.m.disc.sec, e = (sec * NR + 13) * 3, f = (nx * NR + sec * NR + 13) * 3; return V3(0, (P[e + 1] + P[f + 1]) / 2, (P[e + 2] + P[f + 2]) / 2); }
  surf(j, up) { const p = this.P('Articular_disc', this.m.disc.sec, j, 1), q = this.P('Articular_disc', this.m.disc.sec, j), n = p.clone().sub(q).normalize(); return up ? p.addScaledVector(n, 0.25) : q.addScaledVector(n, -0.08); }
  rotArc() { const { al, dy, dz } = this.J, P = [], a0 = -68, a1 = a0 + 40 + al * 57.3 * 2.6; for (let i = 0; i <= 20; i++) { const q = lerp(a0, a1, i / 20) * Math.PI / 180; P.push(this.proj(V3(0, dy + Math.cos(q) * 3.6, dz + Math.sin(q) * 3.6))); } return P; }      // direction of condylar rotation under the disc (arc length grows with the angle, not to scale)
}
