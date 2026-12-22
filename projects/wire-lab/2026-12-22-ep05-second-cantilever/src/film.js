// CK WIRE LAB · EP05 — THE SECOND CANTILEVER: fabrication, installation and activation (extrusion control in lower molar
// uprighting). No voice-over, no force values.
//
// DESIGN SOURCE (not redesigned): the "Double Cantilever — Molar Uprighting" film (Models-of-human-anatomy,
// claude/molar-uprighting-animation-y3vmj2 @ 8d22a90, ck-molar-uprighting): Z-Anatomy segment 42-47 (46 missing), anchor
// segment 43-45 with a rigid wire, vertical slot soldered to its distal end, the first cantilever (tube 47, step, 2-turn
// helix, hook on the anchor wire between 44 and 43) and the second cantilever program3 (src/dc/*, verbatim copies).
// Two corrections (docs/SECOND_CANTILEVER_GEOMETRY.md): (1) activation direction — passive hook GINGIVAL, lifted and
// hooked over cantilever 1, so the recovery is apical (intrusive); (2) hook curl radius 0.55 -> 0.70 mm so the curl can
// contain cantilever 1. Wire: TMA 0.017 x 0.025 in (author), slot lumen 0.022 x 0.028 in (author).
//
// Segment frame (mm): origin = CR of 47, +x mesial, +y occlusal, +z buccal. The bench uses the same orientation (the wire
// is bent as it will sit in the mouth; the bench origin is the top of the fixed end). Evidence: fabrication and
// activation = ILLUSTRATIVE kinematics; force arrows = qualitative (STATICS signs from forceSystemDC, no magnitudes).
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { BRAND, backgroundCanvas, drawOutro } from '/legacy/ck-biomechanics-3d/ck-core/web/brand.js';
import { drawTopCaption } from '/legacy/ck-biomechanics-3d/ck-core/web/caption.js';
import { fitFontPx } from '/legacy/ck-biomechanics-3d/ck-core/web/kinetic.js';
import { studioEnv } from '/engines/wire-lab/stage.js';
import { wireMaterial } from '/engines/wire-lab/wiremesh.js';
import { LIBRARY } from '/engines/wire-lab/pliers.js';
import { worldTris, inside } from '/engines/wire-lab/qa.js';
import { project, arrow, momentArc, pxPerMm } from '/engines/wire-lab/overlay.js';
import { V, apply, applyDir, START } from './dc/model.js';
import { SCENE } from './dc/scene.js';
import { solveDesign, centreLine, runTurtle } from './dc/wire.js';
import { bracketGeometry, tubeGeometry, sweepRect, resample, roundedBox } from './dc/geom.js';
import { dcGeometry, forceSystemDC } from './dc/dcgeom.js';
import { program2, stations, centreLine2, passiveDesign, solve2, hookCentre2, toLocal3, toWorld3, toWorldDir3, R_HOOK, setRiser } from './wire2.js';
import { FPS, DURATION, OUTRO_T0, SC, isBench, SIT, STEPS, RUL1, XFER, OPS, opTimes, CUT, PASS, BENCH_VIEW, INS, ACT, VIEWS7, BIO, TYPE, clamp01, smooth, easeInOut, easeOut, lerp, win } from './timeline.js';

const W = BRAND.width, H = BRAND.height, F = 'Montserrat, sans-serif', DEG = Math.PI / 180;
const INK = { blue: '#4AA3FF', blue2: '#2478C7', orange: '#FF9A3C', red: '#E56B52', gold: '#F2D06B', white: '#ffffff', sub: 'rgba(235,242,255,0.78)' };
// TMA 0.017 x 0.025 in (author): in-plane 0.432 mm for bends about the buccal axis (flatwise), 0.635 mm for edgewise bends
const SEC = { w: 0.635, h: 0.432 }, A_FLAT = SEC.h / 2, A_EDGE = SEC.w / 2;
const DELTA = 3.6;          // passive offset of the hook (gingival) = activation; magnitude of the original DELTA2, never shown as a number
const SLOT_SITE = '44-45';
const RISER_V2 = 0.25;      // mm, riser (original 0.25 kept; wire2.setRiser allows a longer one)  // 'distal' = V1 (original film), '44-45' = V2 (author: auxiliary slot between the premolars)
const HOOK_DY = -0.04;      // engaged curl centre 0.04 mm ABOVE the cantilever-1 axis -> inner curl seated on its top face; cantilever 1
                            // crosses the curl plane obliquely, so its vertical extent there exceeds half its width (qa: gap ~0, no overlap)
const D_SHIFT = 0.12;       // engagement point 0.12 mm more distal than the original (m = -2.87 instead of -2.75): the riser clears the
                            // distal-gingival corner of the tipped tube (qa); still 0.08 mm inside the wire end (m = -3.2)
const LIFT = 1.4, BUCC = 1.3;   // free end carried by the Weingart during insertion: lifted above / buccal to the engaged position
const INS_Y = 4.4;         // the straight fixed end is threaded UP into the slot from gingival (the stop bend lies under the slot)
const TAIL = 3.0;           // excess beyond the hook (cut off in STEP 04)
const N2 = 420;
const two = (n) => String(n).padStart(2, '0');
const V3 = (p) => new THREE.Vector3(p[0], p[1], p[2]);
const O3 = (v) => ({ x: v[0], y: v[1], z: v[2] });
function keyed(keys, t) {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 0; i + 1 < keys.length; i++) { const [a, va] = keys[i], [b, vb] = keys[i + 1]; if (t <= b) return lerp(va, vb, smooth((t - a) / Math.max(1e-6, b - a))); }
  return keys[keys.length - 1][1];
}
// B4 starts 0.98 mm after B3: the plier clamps the straight wire DOWNSTREAM of the bend (its flat beak would otherwise lie on
// the B3 curve) and rides with the free end while the bend forms (same relative motion as bending the held part).
const DOWNSTREAM = new Set(['B4']);
// depth of the wire along the beak axis (0 = default working point, 3.2 mm behind the tips; 2.8 = 0.4 mm behind the tips: the
// cone is thinner there, so rBeak is set larger by 0.07 mm/mm to keep the bend radius). B6: the tips must not reach the arm.
const TIPW = { B6: 2.8 };
const CAMDIR = { B1: [0, 0, 1], B2: [0, 0, 1], B3: [0, 1, 0], B4: [0, 1, 0], B5: [0, 0, 1], B6: [1, 0, 0] };   // toward the bench camera of each bend
const LABEL = { B1: 'BIRD BEAK 139 · 90° · STOP UNDER THE SLOT', B2: 'THUMB OVER THE BEAK · PASSIVE INCLINATION (GINGIVAL)', B3: 'LINGUAL OFFSET · DISTAL TO THE TUBE', B4: 'BACK PARALLEL · OFFSET COMPLETE', B5: 'UP · RISER DISTAL TO THE TUBE', B6: '180° CURL · OPENS DOWNWARD, LINGUAL' };

// ---------------------------------------------------------------- clinic materials (from the original film)
function tissueMaterial({ color, rim, base = 0.1, rimA = 0.5, light = 0.6, x0 = -1e4, x1 = 1e4, soft = 5 }) {
  const uniforms = { uColor: { value: new THREE.Color(color) }, uRim: { value: new THREE.Color(rim) }, uAlpha: { value: 1 }, uBase: { value: base }, uRimA: { value: rimA }, uLight: { value: light }, uX0: { value: x0 }, uX1: { value: x1 }, uSoft: { value: soft } };
  return new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `varying vec3 vN; varying vec3 vV; varying vec3 vW;
      void main(){ vec4 wp = modelMatrix * vec4(position, 1.0); vW = wp.xyz; vN = normalize(mat3(modelMatrix) * normal); vV = normalize(cameraPosition - wp.xyz); gl_Position = projectionMatrix * viewMatrix * wp; }`,
    fragmentShader: `uniform vec3 uColor; uniform vec3 uRim; uniform float uAlpha, uBase, uRimA, uLight, uX0, uX1, uSoft; varying vec3 vN; varying vec3 vV; varying vec3 vW;
      void main(){ vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n; float fr = pow(1.0 - abs(dot(n, normalize(vV))), 2.2);
        vec3 L = normalize(vec3(-0.35, 0.8, 0.5)); float dif = 0.55 + 0.45 * dot(n, L); vec3 c = mix(uColor * (0.5 + uLight * dif), uRim, fr * 0.85);
        float crop = smoothstep(uX0, uX0 + uSoft, vW.x) * (1.0 - smoothstep(uX1 - uSoft, uX1, vW.x));
        float a = (uBase + uRimA * fr) * uAlpha * crop; if (a < 0.003) discard; gl_FragColor = vec4(c, a);
        #include <colorspace_fragment>
      }`,
  });
}
function toothMaterial() {
  const m = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.42, metalness: 0, clearcoat: 0.55, clearcoatRoughness: 0.3, sheen: 0.35, sheenRoughness: 0.5, sheenColor: new THREE.Color('#cfe3ff'), envMapIntensity: 0.6 });
  const u = { uTint: { value: new THREE.Color(INK.red) }, uTintAmt: { value: 0 }, uDim: { value: 0 } }; m.userData.u = u;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aAO; attribute float aEnamel; varying float vAO; varying float vEn; varying vec3 vVw; varying vec3 vNw;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvAO = aAO; vEn = aEnamel; vVw = (modelMatrix*vec4(position,1.0)).xyz; vNw = normalize(mat3(modelMatrix)*normal);');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uTint; uniform float uTintAmt; uniform float uDim; varying float vAO; varying float vEn; varying vec3 vVw; varying vec3 vNw;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 enamel = vec3(0.95, 0.93, 0.89); vec3 root = vec3(0.88, 0.78, 0.62); float en = smoothstep(0.25, 0.8, vEn);
        diffuseColor.rgb = mix(root, enamel, en);
        float frC = pow(1.0 - abs(dot(normalize(vNw), normalize(cameraPosition - vVw))), 3.0); diffuseColor.rgb *= 1.0 - 0.2 * frC;
        diffuseColor.rgb = mix(diffuseColor.rgb, uTint, uTintAmt * 0.4); diffuseColor.rgb *= 1.0 - 0.3 * uDim;`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(0.62, 0.26, vEn);')
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>
        { float ao = mix(1.0, pow(clamp(vAO*1.05+0.05,0.0,1.0), 1.4), mix(0.7, 0.2, vEn)); reflectedLight.indirectDiffuse *= ao; reflectedLight.directDiffuse *= mix(1.0, ao, 0.6); reflectedLight.indirectSpecular *= ao; }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        { float fr = pow(1.0 - abs(dot(normalize(vNw), normalize(cameraPosition - vVw))), 2.0); totalEmissiveRadiance += vec3(0.62, 0.70, 0.78) * 0.07 * vEn * pow(fr, 1.5); totalEmissiveRadiance += uTint * uTintAmt * (0.08 + 0.8*fr); }`);
  };
  m.customProgramCacheKey = () => 'ck-tooth';
  return m;
}
const steelC = () => new THREE.MeshPhysicalMaterial({ color: 0xd9dee6, metalness: 1, roughness: 0.24, envMapIntensity: 1.25, clearcoat: 0.3, clearcoatRoughness: 0.2 });
async function loadDentition(url) {
  const [hdr, buf] = await Promise.all([fetch(url + '.json').then((r) => r.json()), fetch(url + '.bin').then((r) => r.arrayBuffer())]);
  const geos = {};
  for (const m of hdr.meshes) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(buf, m.position[0], m.vertices * 3), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(buf, m.normal[0], m.vertices * 3), 3, true));
    g.setAttribute('aAO', new THREE.BufferAttribute(new Uint8Array(buf, m.ao[0], m.vertices), 1, true));
    g.setAttribute('aEnamel', new THREE.BufferAttribute(new Uint8Array(buf, m.enamel[0], m.vertices), 1, true));
    g.setIndex(new THREE.BufferAttribute(new Uint32Array(buf, m.index[0], m.triangles * 3), 1)); g.computeBoundingSphere();
    geos[m.name] = g;
  }
  return { hdr, geos, M: Object.fromEntries(hdr.meshes.map((m) => [m.name, m])) };
}
/** vertical slot 0.022 x 0.028 in: four walls around the lumen (0.559 mesio-distal x 0.711 bucco-lingual), 3.0 mm tall */
function slotGeometry(hgt = 3.0, lx = 0.559, lz = 0.711, wall = 0.34) {
  const parts = [], ox = lx / 2 + wall / 2, oz = lz / 2 + wall / 2;
  for (const s of [-1, 1]) { parts.push(roundedBox(wall, hgt, lz + 2 * wall, 0.1).translate(s * ox, 0, 0)); parts.push(roundedBox(lx + 0.02, hgt, wall, 0.1).translate(0, 0, s * oz)); }
  const n = parts.reduce((a, g) => a + g.toNonIndexed().attributes.position.count, 0), pos = new Float32Array(n * 3), nor = new Float32Array(n * 3); let o = 0;
  for (const g0 of parts) { const g = g0.toNonIndexed(); pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); o += g.attributes.position.count; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); return g;
}

export class Film {
  constructor() { this.out = document.createElement('canvas'); this.out.width = W; this.out.height = H; this.ctx = this.out.getContext('2d'); }

  async init() {
    const R = this.renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, alpha: true });
    R.setSize(W, H, false); R.setPixelRatio(1); R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.1;
    R.outputColorSpace = THREE.SRGBColorSpace; R.setClearColor(0x000000, 0); R.sortObjects = true; R.localClippingEnabled = true;
    const pm = new THREE.PMREMGenerator(R); this.env = pm.fromScene(new RoomEnvironment(), 0.04).texture; this.menv = studioEnv(R);
    this.bgC = backgroundCanvas(); this.bgTex = new THREE.CanvasTexture(this.bgC); this.bgTex.colorSpace = THREE.SRGBColorSpace;
    await this.buildClinic();
    this.designWire();
    this.buildBench();
    await Promise.all([document.fonts.load(`800 60px ${F}`), document.fonts.load(`600 30px ${F}`), document.fonts.load('500 28px Inter')]);
    for (const t of [0.5, 12, 26, 30, 33, 36, 41, 46]) this.renderTime(t);   // compile programs once
  }

  // =================================================================================================================
  //  GEOMETRY OF THIS CASE (original film) + the second cantilever design
  // =================================================================================================================
  tubeFrameAt(pose) { const f = this.tubeFrame0, cr = this.L47.cr; return { c: apply(pose, f.c, cr), m: applyDir(pose, f.m), o: applyDir(pose, f.o), b: applyDir(pose, f.b) }; }
  toTube(tf, p) { const d = V.sub(p, tf.c); return [V.dot(d, tf.m), V.dot(d, tf.o), V.dot(d, tf.b)]; }
  fromTube(tf, q) { return V.add(tf.c, V.add(V.mul(tf.m, q[0]), V.add(V.mul(tf.o, q[1]), V.mul(tf.b, q[2])))); }
  designWire() {
    const G = this.G, L47 = this.L47;
    this.Dw = apply(START, V.add(G.D, V.mul(G.fx, -D_SHIFT)), L47.cr);                                   // first cantilever's distal end (engagement point)
    this.Hl = V.add(toLocal3(G.S0, this.Dw), [HOOK_DY, 0, 0]);             // engaged curl centre (local)
    this.base = passiveDesign(this.Hl, DELTA);                             // passive shape (hook DELTA gingival)
    this.st = stations(this.base);                                         // op stations (arc length)
    this.Ltot = this.st.L; this.Lblank = this.Ltot + TAIL;
    this.byId = Object.fromEntries(this.st.ops.filter((o) => o.id).map((o) => [o.id, o]));
    const arm = this.st.ops.find((o) => o.tag === 'arm'); this.sArm = [arm.s0, arm.s1];
    this.ops = OPS.map((o) => ({ ...o, ...opTimes(o), st: this.byId[o.id] }));
    this.xferMM = toLocal3(G.S0, this.Dw)[1];                              // horizontal (distal) distance slot axis -> hook point
    this.passHook = toWorld3(G.S0, hookCentre2(runTurtle(program2(this.base), 0.2)));
    this.hookX = toWorld3([0, 0, 0], hookCentre2(runTurtle(program2(this.base), 0.2)))[0];   // bench x of the hook
  }

  // =================================================================================================================
  //  CLINIC (scene of the original film: teeth, bone, brackets, anchor wire, tube, cantilever 1, vertical slot)
  // =================================================================================================================
  async buildClinic() {
    const S = this.clinic = new THREE.Scene(); S.background = this.bgTex; S.environment = this.env; S.environmentIntensity = 0.7;
    const cam = this.cam = new THREE.PerspectiveCamera(30, W / H, 2, 2000); S.add(cam);
    const L = (c, i, p) => { const l = new THREE.DirectionalLight(c, i); l.position.set(...p); cam.add(l); l.target = cam; };
    L(0xfff3e6, 3.0, [-120, 200, 220]); L(0xdfe8ff, 1.1, [220, -40, 160]); L(0x8fe4ff, 3.2, [140, 160, -260]); L(0x8fc4ff, 2.0, [-200, -40, -220]); L(0xffffff, 0.9, [0, 40, 300]);
    S.add(new THREE.HemisphereLight(0xdfe8ff, 0x141018, 0.25));
    const { hdr, geos, M } = await loadDentition(new URL('../assets/dentition', import.meta.url).href);
    this.hdr = hdr; this.M = M; const L47 = this.L47 = M.L47;
    this.teeth = {};
    for (const n of ['L42', 'L43', 'L44', 'L45', 'L47']) {
      const m = M[n], mat = toothMaterial(), mesh = new THREE.Mesh(geos[n], mat); mesh.name = n; mesh.position.set(...m.cr); mesh.renderOrder = 1; S.add(mesh); this.teeth[n] = { m, mesh, mat };
    }
    const t47 = this.teeth.L47.mesh; t47.position.set(...V.add(L47.cr, START.shift)); t47.rotation.set(0, 0, START.theta * DEG);
    this.boneMat = tissueMaterial({ color: '#e3d7c3', rim: '#b9e4ff', base: 0.3, rimA: 0.42, light: 0.6, x0: -24, x1: 40, soft: 7 });
    this.bone = new THREE.Mesh(geos.bone, this.boneMat); this.bone.name = 'bone'; this.bone.renderOrder = 4; S.add(this.bone);
    // appliance
    const metal = this.metal = steelC(), brG = bracketGeometry(SCENE.bracketOff);
    const frameAt = (m) => { const z = new THREE.Vector3(...m.faN).normalize(), x = new THREE.Vector3(1, 0, 0).sub(z.clone().multiplyScalar(z.x)).normalize(); return new THREE.Matrix4().makeBasis(x, z.clone().cross(x), z); };
    this.brackets = [];
    for (const n of ['L43', 'L44', 'L45']) {
      const m = M[n], b = new THREE.Mesh(brG, metal); b.name = 'bracket ' + n; b.position.set(...m.fa); b.quaternion.setFromRotationMatrix(frameAt(m)); b.renderOrder = 2; S.add(b); this.brackets.push(b);
      const lig = new THREE.Mesh(new THREE.TorusGeometry(1.25, 0.24, 10, 36), new THREE.MeshPhysicalMaterial({ color: 0x8796a8, roughness: 0.35, transmission: 0.25, thickness: 0.5, clearcoat: 0.6 }));
      lig.scale.set(1.12, 1.05, 1); lig.position.set(0, 0, 1.6); b.add(lig);
    }
    const wp = resample(new THREE.CatmullRomCurve3(SCENE.anchorWire(hdr).map((p) => V3(p))).getPoints(80).map((v) => [v.x, v.y, v.z]), 90);
    this.anchorWire = new THREE.Mesh(sweepRect(wp, 0.64, 0.46, [0, 0, 1]), metal); this.anchorWire.name = 'anchor wire'; S.add(this.anchorWire);
    this.tube = new THREE.Mesh(tubeGeometry(), metal); this.tube.name = 'tube 47'; this.tube.position.set(...V.sub(L47.fa, L47.cr)); this.tube.quaternion.setFromRotationMatrix(frameAt(L47)); t47.add(this.tube);
    const fz = new THREE.Vector3(...L47.faN).normalize(), fx = new THREE.Vector3(1, 0, 0).sub(fz.clone().multiplyScalar(fz.x)).normalize();
    this.tubeFrame0 = { c: V.add(L47.fa, V.mul(L47.faN, SCENE.tubeOff)), m: [fx.x, fx.y, fx.z], b: [fz.x, fz.y, fz.z] }; this.tubeFrame0.o = V.cross(this.tubeFrame0.b, this.tubeFrame0.m);
    // first cantilever: the original design (passive hook 6.5 mm gingival to the anchor-wire hook point), ACTIVATED (hooked on the anchor wire)
    this.hook1 = SCENE.hook(hdr);
    const tf = this.tf = this.tubeFrameAt(START), Ht = this.toTube(tf, this.hook1);
    this.design1 = solveDesign(V.add(Ht, [0, -6.5, 0]));
    const cl0 = centreLine(this.design1, { step: 1, helix: 1, tip: 1, hook: 1 });
    const top = cl0.pts.filter((_, i) => cl0.run.tags[i] === 'hook').reduce((m, q) => (q[1] > m[1] ? q : m));
    const c1 = centreLine(this.design1, { step: 1, helix: 1, tip: 1, hook: 1 }, V.sub(Ht, [top[0], top[1] - 0.62, top[2]])).pts.map((q) => this.fromTube(tf, q));
    this.c1Mat = steelC(); this.c1Mat.emissive = new THREE.Color(INK.blue2); this.c1Mat.emissiveIntensity = 0;
    this.c1 = new THREE.Mesh(sweepRect(resample(c1, 520), 0.62, 0.44, tf.o), this.c1Mat); this.c1.name = 'cantilever 1'; this.c1.renderOrder = 2; S.add(this.c1);
    this.c1Pts = c1;
    // vertical slot soldered to the anchor wire, lumen modelled. V1 = original placement (distal end of the anchor wire);
    // V2 (author, 2026-12-22): between the premolars 44-45, same buccal / vertical offset from the wire as the original
    const G = this.G = dcGeometry(hdr);
    if (SLOT_SITE === '44-45') {
      const site = V.lerp(SCENE.slot(hdr, '45'), SCENE.slot(hdr, '44'), 0.5), dv = V.sub(site, G.wEnd); dv[2] = 0;   // keep the original bucco-lingual level of the slot (arm buccal of the tube, lingual offset as in the original): longer spur
      G.wEnd0 = G.wEnd; G.wEnd = site; G.slotC = V.add(G.slotC, dv); G.S0 = V.add(G.S0, dv); setRiser(RISER_V2);
      G.spurLen = V.len(V.sub(G.slotC, site));
    }
    this.slot = new THREE.Group(); S.add(this.slot);
    this.slotBody = new THREE.Mesh(slotGeometry(), metal); this.slotBody.name = 'vertical slot'; this.slotBody.position.set(...G.slotC); this.slot.add(this.slotBody);
    const sp = [G.wEnd, V.add(G.wEnd, [-0.15, 0.05, 1.6]), V.add(G.slotC, [0, 1.1, -0.75])];
    this.spur = new THREE.Mesh(sweepRect(resample(sp, 14), 0.7, 0.55, [0, 1, 0]), metal); this.spur.name = 'slot spur'; this.slot.add(this.spur);
    const solder = new THREE.Mesh(new THREE.SphereGeometry(0.55, 16, 10), metal); solder.position.set(...G.wEnd); this.slot.add(solder);
    // second cantilever (clinic copy) + Weingart
    this.w2Mat = wireMaterial(this.env); this.w2Mat.emissive = new THREE.Color('#1d6a3f'); this.w2Mat.emissiveIntensity = 0;
    this.w2 = new THREE.Mesh(sweepRect(resample([[0, 0, 0], [0, -1, 0], [0, -2, 0]], N2), SEC.w, SEC.h, [1, 0, 0]), this.w2Mat); this.w2.name = 'cantilever 2'; this.w2.renderOrder = 3; S.add(this.w2);
    this.wein = LIBRARY.weingart(this.env, { a: A_EDGE }); this.wein.visible = false; S.add(this.wein);
  }
  /** second cantilever in the mouth at time t: {pts (world), d (local deflection), ins, wein} */
  clinicWire(t) {
    const G = this.G;
    let d = [-DELTA, 0, 0], ins = 0, insZ = 0, held = false;
    if (t < ACT.down[1]) {
      const lift = t < ACT.down[0] ? LIFT : LIFT * (1 - easeInOut((t - ACT.down[0]) / (ACT.down[1] - ACT.down[0])));
      const bucc = t < ACT.over[0] ? BUCC : BUCC * (1 - easeInOut((t - ACT.over[0]) / (ACT.over[1] - ACT.over[0])));
      const u = (t - INS.slide[0]) / (INS.slide[1] - INS.slide[0]); ins = clamp01(1 - easeInOut(u)); insZ = 1 - smooth(u / 0.3);
      d = [-DELTA - lift - INS_Y * ins, 0, bucc]; held = true;          // the held free end stays lifted while the wire rises
    } else held = t < ACT.out[1];
    const off = [0, -INS_Y * clamp01(ins), 1.4 * clamp01(insZ)];
    const pts = centreLine2(this.base, {}, d).pts.map((q) => V.add(toWorld3(G.S0, q), off));
    return { pts, d, ins: clamp01(ins), held, off };
  }
  weinPose(t, cw) {
    const p = this.wein, a = t < INS.in[1] ? easeOut((t - INS.in[0]) / (INS.in[1] - INS.in[0])) : t > ACT.out[0] ? 1 - easeInOut((t - ACT.out[0]) / (ACT.out[1] - ACT.out[0])) : 1;
    p.visible = t >= INS.in[0] && t <= ACT.out[1] && a > 0.01; if (!p.visible) return null;
    // grip on the working arm 2.2 mm mesial of the arm end (before the lingual offset); beak axis lingual and slightly gingival
    const sG = this.sArm[1] - 2.2, pts = cw.pts, s = this.sOf(pts), i = s.findIndex((v) => v >= sG), q = V3(pts[i]), X = V3(pts[i - 1]).sub(V3(pts[i + 1])).normalize();   // X mesial: the angled tips follow the arm
    const Z = new THREE.Vector3(0, -1, 0); Z.addScaledVector(X, -Z.dot(X)).normalize(); const Y = new THREE.Vector3().crossVectors(Z, X);
    p.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z));
    const zw = p.tipZ - 0.45, cx = Math.max(0, zw - (p.tipZ - 8)) ** 2 * p.bend / 8, back = zw + 26 * (1 - a);   // wire 0.45 mm from the tips, at the jaw centre
    p.position.copy(q).addScaledVector(Z, -back).addScaledVector(X, -cx);
    p.mandrel = 0; p.setOpen(t < INS.in[1] ? 0.3 * (1 - a) : t >= ACT.open[0] ? 0.3 * smooth((t - ACT.open[0]) / (ACT.open[1] - ACT.open[0])) : 0); p.updateMatrixWorld(true);
    return { q };
  }
  sOf(pts) { const s = [0]; for (let i = 1; i < pts.length; i++) s.push(s[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1], pts[i][2] - pts[i - 1][2])); return s; }
  // ---------- clinic camera ---------------------------------------------------------------------------------------
  clinicCam(t) {
    const D = this.Dw, J = V.add(D, [0.6, 0.2, 0.3]), FULL = [17, 4.5, 2], mid = V.lerp(this.G.slotC, D, 0.5);
    const K = (tt, az, el, dist, tgt) => ({ t: tt, az, el, dist, tgt });
    const keys = [K(0, -14, 8, 72, [6, 6.5, 3]), K(3.0, -8, 6, 64, [6, 6.5, 3]), K(4.2, -4, 6, 190, FULL), K(7.6, -2, 6, 184, FULL),
      K(31.2, -8, 10, 124, V.add(mid, [0, 1.5, 1])), K(33.6, -6, 8, 112, V.add(mid, [0, 0.5, 1])), K(34.9, -14, 14, 56, J), K(37.4, -22, 12, 50, J), K(39.7, -18, 10, 54, J),
      K(39.95, 0, 4, 46, J), K(41.0, 0, 4, 44, J), K(41.4, -86, 6, 40, J), K(42.3, -86, 6, 40, J), K(42.7, 10, 56, 48, V.add(J, [2, -1, 2.5])), K(43.6, 10, 56, 50, V.add(J, [2, -1, 2.5])),
      K(44.0, -4, 6, 168, [17, 4, 2]), K(49.4, -4, 6, 162, [17, 4, 2])];
    let k = keys[keys.length - 1];
    for (let i = 1; i < keys.length; i++) if (t <= keys[i].t) { const a = keys[i - 1], b = keys[i], u = easeInOut((t - a.t) / (b.t - a.t)); k = { az: lerp(a.az, b.az, u), el: lerp(a.el, b.el, u), dist: Math.exp(lerp(Math.log(a.dist), Math.log(b.dist), u)), tgt: V.lerp(a.tgt, b.tgt, u) }; break; }
    const az = k.az * DEG, el = k.el * DEG, dir = [Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az)], c = this.cam;
    c.position.set(...V.add(k.tgt, V.mul(dir, k.dist))); c.up.set(0, 1, 0); c.lookAt(...k.tgt); c.updateProjectionMatrix(); c.updateMatrixWorld();
    return c;
  }
  renderClinic(t) {
    const cam = this.clinicCam(t), show2 = t >= INS.in[0] && t < OUTRO_T0;
    this.w2.visible = show2;
    const hi = Math.max(win(t, 0, SC.sit[1], 0.3, 0.4), win(t, BIO.c1[0], BIO.c1[1], 0.4, 0.3) * 0.6);
    this.c1Mat.emissiveIntensity = 0.55 * hi; this.c1Mat.color.set(hi > 0.02 ? 0xbfe2ff : 0xd9dee6);
    this.w2Mat.emissiveIntensity = 0.5 * win(t, BIO.c2[0], BIO.c2[1], 0.4, 0.3);
    const red = win(t, 0.2, 3.1, 0.3, 0.3); this.teeth.L47.mat.userData.u.uTintAmt.value = 0.35 * red;
    for (const n of ['L43', 'L44', 'L45']) this.teeth[n].mat.userData.u.uTintAmt.value = 0.25 * win(t, BIO.anchor[0], BIO.anchor[1], 0.4, 0.3);
    this.boneMat.uniforms.uBase.value = t >= SC.clinic2[0] && t < SC.bio[0] ? 0.16 : 0.26;
    if (show2) { const cw = this.cw = this.clinicWire(t); sweepRect(resample(cw.pts, N2), SEC.w, SEC.h, [1, 0, 0], this.w2.geometry); this.weinPose(t, cw); }
    else this.wein.visible = false;
    if (!this.noRender) this.renderer.render(this.clinic, cam);
    return cam;
  }

  // =================================================================================================================
  //  BENCH
  // =================================================================================================================
  buildBench() {
    const S = this.bench = new THREE.Scene(); S.environment = this.menv;
    S.add(new THREE.AmbientLight('#9fb4d6', 0.25));
    for (const [c, i, p] of [['#fff6ea', 2.2, [-40, 60, 80]], ['#7fb2ff', 2.6, [-80, 10, -60]], ['#a9cbff', 2.0, [90, 30, -50]], ['#dfe8ff', 0.6, [60, -40, 70]], ['#ffffff', 0.9, [20, 90, 10]]]) { const l = new THREE.DirectionalLight(c, i); l.position.set(...p); S.add(l); }
    this.bMat = wireMaterial(this.menv);
    this.bw = new THREE.Mesh(sweepRect(resample([[0, 0, 0], [0, -1, 0], [0, -2, 0]], N2), SEC.w, SEC.h, [1, 0, 0]), this.bMat); this.bw.name = 'bench wire'; S.add(this.bw);
    const om = wireMaterial(this.menv); om.transparent = true;
    this.off = new THREE.Mesh(sweepRect(resample([[0, 0, 0], [0, -1, 0], [0, -2, 0]], 40), SEC.w, SEC.h, [1, 0, 0]), om); this.off.visible = false; S.add(this.off);
    const r = (id, a) => this.byId[id].r - a;
    // each Bird Beak in two mirror variants (round beak on the lower / upper jaw): the one whose tips face the camera of the
    // bend's view is used, so the instrument body stays behind the wire; the round beak is always inside the bend.
    this.pl = { cut: LIBRARY.cut(this.menv, { a: A_EDGE }) };
    for (const [k, id, a] of [['b1', 'B1', A_FLAT], ['b3', 'B3', A_EDGE], ['b5', 'B5', A_FLAT], ['b6', 'B6', A_EDGE]]) for (const side of [-1, 1]) { const zw = TIPW[id] ?? 0; this.pl[k + (side < 0 ? 'm' : 'p')] = Object.assign(LIBRARY.bird(this.menv, { a, rBeak: r(id, a) + 0.07 * zw, side }), { zw }); }
    for (const p of Object.values(this.pl)) { p.visible = false; S.add(p); }
    this.ortho = new THREE.OrthographicCamera(-10, 10, 10, -10, 1, 2000);
    this.q = {};
    const basis = (r, u, b) => new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(V3(r), V3(u), V3(b)));
    const tilt = new THREE.Quaternion().setFromEuler(new THREE.Euler(10 * DEG, -8 * DEG, 0, 'YXZ'));   // camera slightly from below / distal: plier bodies recede
    this.q.B = basis([1, 0, 0], [0, 1, 0], [0, 0, 1]).multiply(tilt); this.q.O = basis([1, 0, 0], [0, 0, -1], [0, 1, 0]).multiply(tilt); this.q.D = basis([0, 0, -1], [0, 1, 0], [1, 0, 0]).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(10 * DEG, 8 * DEG, 0, 'YXZ')));   // from mesial
    this.q.Q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-16 * DEG, -28 * DEG, 0, 'YXZ'));
  }
  /** forming progress of each bend at t (0 before its bend window, 1 after) */
  formAt(t) { const f = {}; for (const o of this.ops) f[o.id] = easeInOut((t - o.tB0) / (o.tB1 - o.tB0)); return f; }
  benchRun(f, tail) { const prog = program2(this.base, f); if (tail > 0) prog.push({ op: 'line', len: tail, tag: 'tail' }); return runTurtle(prog, 0.06); }
  benchPts(t) {
    const run = this.benchRun(this.formAt(t), t < CUT.snap ? TAIL : 0);
    return { run, pts: run.pts.map((q) => toWorld3([0, 0, 0], q)) };
  }
  /** turtle state at the start of bend `id` for the forming progress f (local frame -> world rig of the plier) */
  rigAt(id, f) {
    const prog = program2(this.base, f), j = prog.findIndex((o) => o.id === id), o = prog[j], down = DOWNSTREAM.has(id);
    const e = runTurtle(prog.slice(0, down ? j + 1 : j), 0.06).end;
    const k = o.axis === 'n1' ? e.n1 : e.n2, c = V3(toWorldDir3(V.mul(V.cross(k, e.t), Math.sign(o.ang)))).normalize();
    const X = V3(toWorldDir3(e.t)).normalize().multiplyScalar(down ? -1 : 1), cam = V3(CAMDIR[id]);
    // round beak on -Y (side -1) or +Y (side +1); Y = -side * c keeps it inside the bend; pick the side with the tips (+Z) to the camera
    let side = -1, Y = c.clone().negate(), Z = new THREE.Vector3().crossVectors(X, Y).normalize();
    if (Z.dot(cam) < 0) { side = 1; Y = c.clone(); Z = new THREE.Vector3().crossVectors(X, Y).normalize(); }
    return { p: V3(toWorld3([0, 0, 0], e.p)), X, Y, Z, side };
  }
  plierPose(t) {
    for (const p of Object.values(this.pl)) p.visible = false;
    const f = this.formAt(t); let act = null;
    for (const o of this.ops) {
      if (o.tool === 'thumb' || !(t >= o.tIn0 && t <= o.tL)) continue;
      const g = this.rigAt(o.id, f), p = this.pl[o.tool + (g.side < 0 ? 'm' : 'p')];
      const v = t < o.tIn1 ? easeOut((t - o.tIn0) / (o.tIn1 - o.tIn0)) : t > o.tO ? 1 - easeInOut((t - o.tO) / (o.tL - o.tO)) : 1;
      const open = t < o.tC0 ? 0.32 : t < o.tC1 ? 0.32 * (1 - smooth((t - o.tC0) / (o.tC1 - o.tC0))) : t < o.tO ? 0 : 0.32 * smooth((t - o.tO) / 0.15);
      p.visible = true; p.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(g.X, g.Y, g.Z));
      p.position.copy(g.p).addScaledVector(g.Z, -(p.zw || 0) - 24 * (1 - v)); p.setOpen(open); p.updateMatrixWorld(true);
      act = { o, g, engaged: t >= o.tC1 && t <= o.tO };
    }
    // hard-wire cutter at the end of the hook (s = Ltot), approaching from distal along +x, blades on the excess side
    const c = this.pl.cut;
    if (t >= CUT.in[0] && t <= CUT.out[1]) {
      const v = t < CUT.in[1] ? easeOut((t - CUT.in[0]) / (CUT.in[1] - CUT.in[0])) : t > CUT.out[0] + 0.1 ? 1 - easeInOut((t - CUT.out[0] - 0.1) / (CUT.out[1] - CUT.out[0] - 0.1)) : 1;   // open first, then withdraw
      const open = t < CUT.snap - 0.12 ? 0.38 : t < CUT.snap ? 0.38 * (1 - (t - CUT.snap + 0.12) / 0.12) : t < CUT.out[0] - 0.1 ? 0 : 0.38 * easeOut((t - CUT.out[0] + 0.1) / 0.2);
      const e = runTurtle(program2(this.base), 0.06).end, q = V3(toWorld3([0, 0, 0], e.p)), X = V3(toWorldDir3(e.t)).negate().normalize(), Z = new THREE.Vector3(1, 0, 0); Z.addScaledVector(X, -Z.dot(X)).normalize();
      const Y = new THREE.Vector3().crossVectors(Z, X); c.visible = v > 0.01; c.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z));
      c.position.copy(q).addScaledVector(Z, -1.7 - 30 * (1 - v)); c.setOpen(open); c.updateMatrixWorld(true);
    }
    return act;
  }
  renderBench(t) {
    const { run, pts } = this.benchPts(t); this.bRun = run; this.bPts = pts;
    sweepRect(resample(pts, N2), SEC.w, SEC.h, [1, 0, 0], this.bw.geometry);
    const fa = t >= CUT.snap ? 1 - smooth((t - CUT.fall[0]) / (CUT.fall[1] - CUT.fall[0])) : 0; this.off.visible = fa > 0.01;
    if (this.off.visible) {
      const full = this.benchRun(this.formAt(t), TAIL), u = t - CUT.snap, dy = -30 * u * u - 2 * u, tp = [];
      full.pts.forEach((q, i) => { if (full.s[i] >= this.Ltot + 0.05) { const w = toWorld3([0, 0, 0], q); tp.push([w[0], w[1] + dy, w[2]]); } });
      if (tp.length > 2) { sweepRect(resample(tp, 40), SEC.w, SEC.h, [1, 0, 0], this.off.geometry); this.off.material.opacity = fa; } else this.off.visible = false;
    }
    this.active = this.plierPose(t);
    const cam = this.benchCam(t);
    // section plane 11 mm behind the working area (along the view axis): plier handles and box joint are cut away
    // mesial view of the hook (STEP 04 curl + cut): everything more than 2.5 mm mesial of the hook is cut away (section view)
    const mes = new THREE.Vector3(1, 0, 0).applyQuaternion(this.frame.q).x < -0.5 ? 0 : new THREE.Vector3(0, 0, 1).applyQuaternion(this.frame.q).x;
    this.clip = mes > 0.9 ? [new THREE.Plane(new THREE.Vector3(-1, 0, 0), this.hookX + 3.0)] : [];
    if (!this.noRender) { this.renderer.clippingPlanes = this.clip; this.renderer.render(this.bench, cam); this.renderer.clippingPlanes = []; }
    return cam;
  }
  // ---------- bench camera --------------------------------------------------------------------------------------------
  W(s, t) { const run = this.bRun; let i = run.s.findIndex((v) => v >= s); if (i < 0) i = run.s.length - 1; return toWorld3([0, 0, 0], run.pts[i]); }
  frameKeys() {
    if (this._fk) return this._fk;
    const K = [], at = (t, c, h) => K.push({ t, c, h }), sv = this.st, S = (id) => this.byId[id];
    const save = this.bRun, P0 = (t, s) => { this.bRun = this.benchRun(this.formAt(t), TAIL); return this.W(s); };
    at(7.6, [0, -this.Lblank / 2, 0], this.Lblank + 9); at(10.05, [0, -this.Lblank / 2, 0], this.Lblank + 9);
    at(10.4, [0, -2.6, 0], 20); at(13.0, [-1.2, -3.6, 0], 20);
    const armEnd = P0(14.2, this.sArm[1] + 2);
    at(14.25, [armEnd[0] / 2, -4.6, 0], 30 * H / W * 0.62); at(16.0, [armEnd[0] / 2, -4.6, 0], 30 * H / W * 0.62);
    const b2 = P0(16.2, S('B2').s0); at(16.35, V.add(b2, [-4.5, -1.5, 0]), 22); at(17.8, V.add(b2, [-4.5, -2.0, 0]), 22);
    const b3 = P0(18.4, S('B3').s0); at(18.4, V.add(b3, [-1.5, 0, -0.8]), 17); at(22.3, V.add(b3, [-2.0, 0, -1.0]), 17);
    const b5 = P0(22.7, S('B5').s0); at(22.8, V.add(b5, [0.5, 1.2, 0]), 15); at(24.5, V.add(b5, [0.5, 1.2, 0]), 15);
    const b6 = P0(25.0, S('B6').s0); at(24.95, V.add(b6, [0, 0.4, -0.7]), 10.5); at(28.6, V.add(b6, [0, -0.2, -0.7]), 9);
    this.bRun = this.benchRun(this.formAt(30), 0);
    const xs = this.bRun.pts.map((q) => toWorld3([0, 0, 0], q));
    const bx = [Math.min(...xs.map((p) => p[0])), Math.max(...xs.map((p) => p[0]))], by = [Math.min(...xs.map((p) => p[1])), Math.max(...xs.map((p) => p[1]))];
    const cx = (bx[0] + bx[1]) / 2, cy = (by[0] + by[1]) / 2, hh = (bx[1] - bx[0] + 6) * H / W;
    at(29.3, [cx, cy - 0.06 * hh, 0], hh); at(31.2, [cx, cy - 0.04 * hh, 0], hh * 1.02);
    this.bRun = save; return (this._fk = K);
  }
  viewAt(t) {
    const V_ = BENCH_VIEW; if (t <= V_[0][0]) return this.q[V_[0][1]].clone();
    for (let i = 1; i < V_.length; i++) if (t <= V_[i][0]) { const [a, qa] = V_[i - 1], [b, qb] = V_[i]; return this.q[qa].clone().slerp(this.q[qb], easeInOut((t - a) / (b - a))); }
    return this.q[V_[V_.length - 1][1]].clone();
  }
  benchCam(t) {
    const K = this.frameKeys(); let k = K[K.length - 1];
    if (t <= K[0].t) k = K[0]; else for (let i = 1; i < K.length; i++) if (t <= K[i].t) { const a = K[i - 1], b = K[i], u = easeInOut((t - a.t) / (b.t - a.t)); k = { c: V.lerp(a.c, b.c, u), h: Math.exp(lerp(Math.log(a.h), Math.log(b.h), u)) }; break; }
    const C = this.ortho, hh = k.h / 2, hw = hh * W / H, q = this.viewAt(t), back = new THREE.Vector3(0, 0, 1).applyQuaternion(q);
    C.left = -hw; C.right = hw; C.top = hh; C.bottom = -hh; C.quaternion.copy(q); C.position.copy(V3(k.c)).addScaledVector(back, 300); C.near = 1; C.far = 900;
    C.updateProjectionMatrix(); C.updateMatrixWorld(); this.frame = { c: k.c, h: k.h, hw, hh, q }; return C;
  }

  // =================================================================================================================
  //  OVERLAYS
  // =================================================================================================================
  P(cam, p) { return project(cam, Array.isArray(p) ? O3(p) : p, W, H); }
  k(cam, p) { return pxPerMm(cam, Array.isArray(p) ? O3(p) : p, W, H); }
  tag(p, s, { dx = 0, dy = -44, alpha = 1, color = INK.sub, size = 24, align = 'center', bg = false, border = 'rgba(36,120,199,0.55)' } = {}) {
    if (alpha <= 0.01) return; const x = this.ctx; x.save(); x.globalAlpha = alpha; x.font = `700 ${size}px ${F}`; x.textAlign = align; x.textBaseline = 'middle'; if ('letterSpacing' in x) x.letterSpacing = '2px';
    if (bg) { const w = x.measureText(s).width + 44, h = size * 1.9, cx = p.x + dx - (align === 'center' ? w / 2 : align === 'right' ? w - 22 : 22); x.fillStyle = 'rgba(8,16,30,0.84)'; x.strokeStyle = border; x.lineWidth = 1.5; x.beginPath(); x.roundRect(cx, p.y + dy - h / 2, w, h, h / 2); x.fill(); x.stroke(); }
    x.shadowColor = 'rgba(0,0,0,0.9)'; x.shadowBlur = 10; x.fillStyle = color; x.fillText(s, p.x + dx, p.y + dy); x.restore();
  }
  plate(s, alpha, y = 1560, size = 28, color = '#ffffff') { this.tag({ x: W / 2, y }, s, { dy: 0, alpha, color, size, bg: true }); }
  leader(cam, p3, s, { dx = 150, dy = -90, alpha = 1, color = '#ffffff', size = 24 } = {}) {
    if (alpha <= 0.01) return; const x = this.ctx, a = this.P(cam, p3), b = { x: a.x + dx, y: a.y + dy };
    x.save(); x.globalAlpha = alpha; x.strokeStyle = 'rgba(235,242,255,0.75)'; x.lineWidth = 2; x.beginPath(); x.moveTo(a.x, a.y); x.lineTo(b.x, b.y); x.stroke();
    x.fillStyle = color; x.beginPath(); x.arc(a.x, a.y, 5, 0, 7); x.fill(); x.restore();
    this.tag(b, s, { dy: 0, alpha, color, size, bg: true, align: dx < 0 ? 'right' : 'left', dx: dx < 0 ? -8 : 8 });
  }
  dot(cam, p3, alpha, color = INK.gold, r = 8) { if (alpha <= 0.01) return; const x = this.ctx, p = this.P(cam, p3); x.save(); x.globalAlpha = alpha; x.fillStyle = color; x.shadowColor = color; x.shadowBlur = 18; x.beginPath(); x.arc(p.x, p.y, r, 0, 7); x.fill(); x.strokeStyle = '#fff'; x.lineWidth = 2.5; x.shadowBlur = 0; x.beginPath(); x.arc(p.x, p.y, r + 4, 0, 7); x.stroke(); x.restore(); }
  ring(cam, p3, rpx, alpha, color = INK.gold) { if (alpha <= 0.01) return; const x = this.ctx, p = this.P(cam, p3); x.save(); x.globalAlpha = alpha; x.strokeStyle = color; x.lineWidth = 3.5; x.setLineDash([10, 7]); x.shadowColor = color; x.shadowBlur = 12; x.beginPath(); x.arc(p.x, p.y, rpx, 0, 7); x.stroke(); x.restore(); }
  dashed(cam, A, B, alpha, { color = INK.blue, lw = 2.5, dash = [14, 10] } = {}) { if (alpha <= 0.01) return; const x = this.ctx, a = this.P(cam, A), b = this.P(cam, B); x.save(); x.globalAlpha = alpha; x.strokeStyle = color; x.lineWidth = lw; x.setLineDash(dash); x.shadowColor = color; x.shadowBlur = 8; x.beginPath(); x.moveTo(a.x, a.y); x.lineTo(b.x, b.y); x.stroke(); x.restore(); }
  /** dimension line between two world points, offset `off` px on the screen normal */
  dim(cam, A, B, label, { off = 40, alpha = 1, color = INK.blue, size = 30, labelOff = 30 } = {}) {
    if (alpha <= 0.01) return; const x = this.ctx, a = this.P(cam, A), b = this.P(cam, B), dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l;
    const pa = { x: a.x + nx * off, y: a.y + ny * off }, pb = { x: b.x + nx * off, y: b.y + ny * off };
    x.save(); x.globalAlpha = alpha; x.strokeStyle = color; x.lineWidth = 3; x.shadowColor = color; x.shadowBlur = 8; x.beginPath(); x.moveTo(pa.x, pa.y); x.lineTo(pb.x, pb.y);
    for (const p of [pa, pb]) { x.moveTo(p.x - nx * 12, p.y - ny * 12); x.lineTo(p.x + nx * 12, p.y + ny * 12); } x.stroke();
    x.setLineDash([4, 6]); x.lineWidth = 1.5; x.globalAlpha = alpha * 0.6; x.beginPath(); x.moveTo(a.x, a.y); x.lineTo(pa.x, pa.y); x.moveTo(b.x, b.y); x.lineTo(pb.x, pb.y); x.stroke(); x.restore();
    if (label) this.tag({ x: (pa.x + pb.x) / 2 + nx * labelOff, y: (pa.y + pb.y) / 2 + ny * labelOff }, label, { dy: 0, alpha, color: '#ffffff', size, bg: true });
  }
  /** 3D force arrow: from p along unit d, `len` mm (into: the arrow ends at p) */
  force(cam, p, d, len, opts = {}) {
    const a3 = opts.into ? V.sub(p, V.mul(V.norm(d), len)) : p, b3 = opts.into ? p : V.add(p, V.mul(V.norm(d), len)), a = this.P(cam, a3), b = this.P(cam, b3);
    const L = Math.hypot(b.x - a.x, b.y - a.y); arrow(this.ctx, a, { x: b.x - a.x, y: b.y - a.y }, L * (opts.grow ?? 1), { color: opts.color, width: opts.width ?? 9, alpha: opts.alpha ?? 1, headSize: opts.head ?? 28 });
    return { a, b };
  }
  /** moment arc about the buccal axis through c (world), radius r mm; ccw = counter-clockwise in the buccal view */
  moment(cam, c, r, ccw, alpha, color, grow = 1) {
    const p = this.P(cam, c), rp = r * this.k(cam, c), sw = (ccw ? -1 : 1) * 4.2 * grow, a0 = ccw ? 0.35 : Math.PI - 0.35;
    momentArc(this.ctx, p, rp, a0, sw, { color, width: 8, alpha, headSize: 26 });
  }
  /** millimetre ruler (bench, buccal view) along A -> B in the world xy plane; ticks every mm, numbers every 5 */
  ruler(cam, A, B, alpha, { side = 1, hi = null } = {}) {
    if (alpha <= 0.01) return; const x = this.ctx, k = this.k(cam, A), a = this.P(cam, A), b = this.P(cam, B);
    const L = Math.hypot(B[0] - A[0], B[1] - A[1]), ux = (b.x - a.x) / (L * k), uy = (b.y - a.y) / (L * k), nx = -uy * side, ny = ux * side;
    const o = 0.7 * k, w = 2.4 * k, P = (s, d) => ({ x: a.x + ux * s * k + nx * d, y: a.y + uy * s * k + ny * d });
    x.save(); x.globalAlpha = alpha * 0.93; const q = [P(-0.6, o), P(L + 0.6, o), P(L + 0.6, o + w), P(-0.6, o + w)];
    const gr = x.createLinearGradient(q[0].x, q[0].y, q[3].x, q[3].y); gr.addColorStop(0, '#dfe6ee'); gr.addColorStop(1, '#9aa6b4');
    x.fillStyle = gr; x.strokeStyle = 'rgba(40,50,64,0.8)'; x.lineWidth = 2; x.beginPath(); q.forEach((p, i) => (i ? x.lineTo(p.x, p.y) : x.moveTo(p.x, p.y))); x.closePath(); x.fill(); x.stroke();
    x.strokeStyle = '#1b2430'; x.fillStyle = '#1b2430'; x.font = `700 ${Math.round(Math.min(22, k * 0.42))}px ${F}`; x.textAlign = 'center'; x.textBaseline = 'middle';
    for (let i = 0; i <= Math.floor(L); i++) { const len = i % 5 === 0 ? 0.95 : 0.55, p0 = P(i, o), p1 = P(i, o + len * k); x.lineWidth = i % 5 === 0 ? 2.2 : 1.3; x.beginPath(); x.moveTo(p0.x, p0.y); x.lineTo(p1.x, p1.y); x.stroke(); if (i % 5 === 0 && k > 9) { const pt = P(i, o + 1.6 * k); x.fillText(String(i), pt.x, pt.y); } }
    if (hi != null) { const p0 = P(hi, o - 0.15 * k), p1 = P(hi, o + 1.3 * k); x.strokeStyle = INK.blue2; x.lineWidth = 4; x.shadowColor = INK.blue; x.shadowBlur = 10; x.beginPath(); x.moveTo(p0.x, p0.y); x.lineTo(p1.x, p1.y); x.stroke(); }
    x.restore();
  }
  pencil(cam, p3, alpha) { if (alpha <= 0.01) return; const x = this.ctx, p = this.P(cam, p3), k = this.k(cam, p3); x.save(); x.globalAlpha = alpha; x.fillStyle = '#1b1f26'; x.strokeStyle = INK.blue; x.lineWidth = 3; x.beginPath(); x.arc(p.x, p.y, Math.max(6, 0.32 * k), 0, 7); x.fill(); x.stroke(); x.restore(); }
  grid(t) {
    const cam = this.benchCam_, fr = this.frame; if (!cam || !fr) return;
    const buccal = Math.abs(new THREE.Vector3(0, 0, 1).applyQuaternion(fr.q).z) > 0.95, a = win(t, SC.bench[0], PASS.show[1], 0.3, 0.3) * (buccal ? 0.8 : 0);
    if (a <= 0.01) return; const x = this.ctx, k = this.k(cam, fr.c), X0 = Math.floor(fr.c[0] - fr.hw - 1), X1 = Math.ceil(fr.c[0] + fr.hw + 1), Y0 = Math.floor(fr.c[1] - fr.hh - 1), Y1 = Math.ceil(fr.c[1] + fr.hh + 1), zg = -1.5;
    x.save(); x.globalAlpha = a;
    for (const [step, al, lw] of [[1, 0.08, 1], [5, 0.15, 1.4], [10, 0.22, 1.8]]) {
      if (step === 1 && k < 14) continue; x.strokeStyle = `rgba(150,190,240,${al})`; x.lineWidth = lw; x.beginPath();
      for (let gx = Math.ceil(X0 / step) * step; gx <= X1; gx += step) { const p = this.P(cam, [gx, Y0, zg]), q = this.P(cam, [gx, Y1, zg]); x.moveTo(p.x, p.y); x.lineTo(q.x, q.y); }
      for (let gy = Math.ceil(Y0 / step) * step; gy <= Y1; gy += step) { const p = this.P(cam, [X0, gy, zg]), q = this.P(cam, [X1, gy, zg]); x.moveTo(p.x, p.y); x.lineTo(q.x, q.y); }
      x.stroke();
    }
    if (k * 5 < 440) { const L = 5 * k, x0 = 70, y0 = 1650; x.globalAlpha = a; x.strokeStyle = INK.blue; x.lineWidth = 3; x.beginPath(); x.moveTo(x0, y0); x.lineTo(x0 + L, y0); for (let i = 0; i <= 5; i++) { x.moveTo(x0 + i * k, y0 - (i % 5 ? 7 : 13)); x.lineTo(x0 + i * k, y0); } x.stroke(); x.font = `600 24px ${F}`; x.fillStyle = INK.sub; x.textBaseline = 'bottom'; x.fillText('5 mm', x0 + L + 12, y0 + 10); }
    x.restore();
  }
  overlayBench(t) {
    const cam = this.benchCam_, x = this.ctx; if (!cam) return;
    const Ws = (s) => this.W(s);
    // STEP 01 card
    const ca = win(t, STEPS[0].t[0] + 0.2, STEPS[0].t[1], 0.3, 0.3);
    if (ca > 0.01) {
      x.save(); x.globalAlpha = ca; const R = { x: 90, y: 1250, w: 900, h: 300 };
      x.fillStyle = 'rgba(10,16,26,0.9)'; x.strokeStyle = 'rgba(120,170,230,0.55)'; x.lineWidth = 2; x.beginPath(); x.roundRect(R.x, R.y, R.w, R.h, 16); x.fill(); x.stroke();
      x.textAlign = 'left'; x.textBaseline = 'top'; if ('letterSpacing' in x) x.letterSpacing = '2px';
      x.font = `800 44px ${F}`; x.fillStyle = '#ffffff'; x.fillText('TMA 0.017 × 0.025″', R.x + 40, R.y + 34);
      x.font = `600 23px ${F}`; x.fillStyle = INK.sub; x.fillText('TITANIUM–MOLYBDENUM ALLOY · RECTANGULAR', R.x + 40, R.y + 98);
      x.font = `700 28px ${F}`; x.fillStyle = INK.blue; x.fillText('FIXED END → VERTICAL SLOT 0.022 × 0.028″', R.x + 40, R.y + 150);
      x.font = `600 22px ${F}`; x.fillStyle = INK.sub; x.fillText('BIRD BEAK 139 · WEINGART · HARD-WIRE CUTTER', R.x + 40, R.y + 205);
      x.fillText('NO EXTRA ARCH · NO MINI-SCREW · NO LOOP', R.x + 40, R.y + 243); x.restore();
    }
    // STEP 02: slot length on the wire
    const r1 = win(t, RUL1[0], RUL1[1] + 0.6, 0.3, 0.3);
    if (r1 > 0.01) { const A = Ws(0), B = Ws(3.3); this.ruler(cam, [A[0] + 0.0001, A[1]], [B[0], B[1] - 0.0001], r1, { side: -1, hi: 3.3 }); this.pencil(cam, B, win(t, RUL1[0] + 0.7, CUT.snap, 0.2, 0.3)); this.tag(this.P(cam, V.add(B, [1.4, -0.3, 0])), '3.3 mm = SLOT 3.0 + 0.3', { dy: 0, alpha: r1, color: '#fff', size: 26, bg: true, align: 'left' }); }
    // STEP 03: transfer slot axis -> hook point (this case), along the arm
    const xa = win(t, XFER[0], XFER[1] + 0.3, 0.3, 0.3);
    if (xa > 0.01) {
      const y = Ws(this.sArm[0])[1] - 0.2; this.ruler(cam, [0, y], [-this.xferMM, y], xa, { side: 1, hi: this.xferMM });
      this.tag(this.P(cam, [-this.xferMM / 2, y + 3.6, 0]), `${this.xferMM.toFixed(1)} mm — SLOT → HOOK POINT (THIS CASE)`, { dy: 0, alpha: xa, color: '#fff', size: 26, bg: true });
      this.dashed(cam, [-this.xferMM, y + 2.2, 0], [-this.xferMM, y - 3.6, 0], xa, { color: INK.gold });
    }
    // bend labels
    for (const o of this.ops) {
      const a = win(t, o.tB0 - 0.25, (o.id === 'B1' ? o.tB1 + 1.2 : o.tL + 0.35), 0.25, 0.3); if (a <= 0.01) continue;
      this.plate(o.id === 'B3' && this.base.side < 0 ? 'BUCCAL OFFSET · DISTAL TO THE TUBE' : LABEL[o.id], a, 1555, 26);
      if (o.id === 'B1' || o.id === 'B6') { const g = this.rigAt(o.id, this.formAt(t)); this.tag(this.P(cam, g.p.clone().addScaledVector(g.Y, o.id === 'B1' ? -2.6 : -1.9)), o.id === 'B1' ? '90°' : '180°', { dy: 0, alpha: a * smooth((t - o.tB1 + 0.2) / 0.3), color: '#fff', size: 42 }); }
      if (o.id === 'B2' && t > o.tB0 - 0.2 && t < o.tL + 0.2) { const p = this.P(cam, Ws(this.sArm[0] + 5)); arrow(x, { x: p.x, y: p.y - 70 }, { x: 0, y: 1 }, 56, { color: INK.orange, width: 8, alpha: a, headSize: 24 }); this.tag({ x: p.x, y: p.y - 100 }, 'THUMB', { dy: 0, alpha: a, color: INK.orange, size: 22 }); }
    }
    // STEP 04 close: hook geometry note
    const hk = win(t, CUT.out[1], STEPS[3].t[1], 0.25, 0.25); if (hk > 0.01) this.plate('HOOK OPENS DOWN · INNER OPENING > CANTILEVER 1 WIDTH', hk, 1555, 24);
    // STEP 05a: finished wire separately + passive relation to cantilever 1
    const pa = win(t, PASS.ref[0], PASS.ref[1], 0.35, 0.25);
    if (pa > 0.01) {
      const Hp = toWorld3([0, 0, 0], hookCentre2(runTurtle(program2(this.base), 0.2))), He = V.add(Hp, [0, DELTA, 0]);
      this.dashed(cam, V.add(He, [-3, 0, 0]), V.add(He, [16, 0, 0]), pa, { color: INK.blue, lw: 3 });
      this.tag(this.P(cam, V.add(He, [7, 0.9, 0])), 'CANTILEVER 1 LEVEL (ENGAGEMENT)', { dy: 0, alpha: pa, color: INK.blue, size: 22 });
      const a = this.P(cam, Hp), b = this.P(cam, He); x.save(); x.globalAlpha = pa; x.strokeStyle = INK.gold; x.lineWidth = 4; x.beginPath(); x.moveTo(a.x - 34, a.y); x.lineTo(a.x - 34, b.y); x.stroke(); x.restore();
      this.tag({ x: a.x - 50, y: (a.y + b.y) / 2 }, 'δ', { dy: 0, alpha: pa, color: INK.gold, size: 40, align: 'right' });
      this.plate('PASSIVE: HOOK BELOW CANTILEVER 1 BY δ', pa, 1490, 26); this.plate('δ = ACTIVATION (LIFT TO ENGAGE)', pa, 1580, 24, INK.gold);
    }
  }
  overlayClinic(t) {
    const cam = this.cam, G = this.G, D = this.Dw, tube = this.tf.c;
    // hook: cantilever 1 extrudes 47
    const h = win(t, 0.3, SC.hook[1], 0.3, 0.3);
    if (h > 0.01) { this.force(cam, V.add(tube, [0, 1.4, 0]), [0, 1, 0], 3.6, { color: INK.red, alpha: h, grow: smooth((t - 0.3) / 0.6), width: 11 }); this.moment(cam, this.tf.c, 5.5, true, h * smooth((t - 0.8) / 0.5), INK.blue); this.tag(this.P(cam, V.add(tube, [-3.2, 5.6, 2])), 'EXTRUSION', { dy: 0, alpha: h, color: INK.red, size: 30, bg: true, border: 'rgba(229,107,82,0.7)' }); }
    // situation
    const s = win(t, SIT.labels[0], SIT.labels[1], 0.3, 0.3);
    if (s > 0.01) {
      this.leader(cam, V.add(this.L47.cr, [2.0, 12.5, 0]), '47 · TIPPED', { dx: 40, dy: -170, alpha: s });
      this.leader(cam, this.hook1, 'CANTILEVER 1', { dx: -60, dy: -250, alpha: s, color: INK.blue });
      this.leader(cam, this.M.L44.fa, '43–45 ANCHOR', { dx: -30, dy: 250, alpha: s });
      this.tag(this.P(cam, [12.5, 12.5, 0]), '46 MISSING', { dy: 0, alpha: s * 0.85, color: INK.sub, size: 22 });
    }
    const sl = win(t, SIT.slot[0], SIT.slot[1], 0.3, 0.3); if (sl > 0.01) { this.ring(cam, G.slotC, 36, sl); this.leader(cam, V.add(G.slotC, [0, -1.6, 0]), 'VERTICAL SLOT', { dx: -40, dy: 170, alpha: sl, color: INK.gold }); }
    const pt = win(t, SIT.point[0], SIT.point[1], 0.3, 0.3); if (pt > 0.01) { this.dot(cam, D, pt); this.leader(cam, D, 'HOOK POINT', { dx: 30, dy: 260, alpha: pt, color: INK.gold }); }
    const dm = win(t, SIT.dim[0], SIT.dim[1], 0.3, 0.3); if (dm > 0.01) this.dim(cam, [G.slotC[0], D[1] + 3.6, G.slotC[2]], [D[0], D[1] + 3.6, G.slotC[2]], `${this.xferMM.toFixed(1)} mm`, { off: 0, alpha: dm, labelOff: -40 });
    // STEP 05b insertion
    const cw = this.cw;
    const ia = win(t, INS.in[0], INS.passive[0] + 0.2, 0.3, 0.3); if (ia > 0.01) this.plate('FIXED END UP INTO THE VERTICAL SLOT — FROM GINGIVAL', ia, 1555, 25);
    const pv = win(t, INS.passive[0], INS.passive[1], 0.3, 0.3);
    if (pv > 0.01 && cw) {
      const He = V.add(D, [0, -HOOK_DY, 0]), Hp = V.add(He, [0, -DELTA, 0]); this.dashed(cam, V.add(Hp, [-2.2, 0, 0.4]), V.add(Hp, [2.2, 0, 0.4]), pv, { color: INK.gold, lw: 3 });
      this.tag(this.P(cam, V.add(Hp, [0, -1.2, 0.4])), 'PASSIVE LEVEL OF THE HOOK', { dy: 0, alpha: pv, color: INK.gold, size: 22 });
      this.plate('SEATED · STOP BEND UNDER THE SLOT · FREE END HELD', pv, 1555, 24);
    }
    // STEP 06 activation
    const ov = win(t, ACT.over[0] - 0.1, ACT.down[1] + 0.2, 0.25, 0.25); if (ov > 0.01) this.plate(t < ACT.down[0] ? 'LIFTED · MOVE OVER CANTILEVER 1' : 'LOWER · CURL SEATS ON CANTILEVER 1', ov, 1555, 25);
    const fa = win(t, ACT.force[0], ACT.force[1], 0.3, 0.25);
    if (fa > 0.01) {
      const Hp = V.add(D, [0, -HOOK_DY - DELTA, 0]); this.dashed(cam, V.add(Hp, [-1.5, 0, 0.4]), V.add(Hp, [1.5, 0, 0.4]), fa * 0.8, { color: INK.gold, lw: 2.5 });
      this.force(cam, V.add(D, [-0.4, 0.4, 0.6]), [0, -1, 0], 4.6, { color: INK.blue, alpha: fa, grow: smooth((t - ACT.force[0]) / 0.5), width: 10 });
      this.plate('ELASTIC RECOVERY → APICAL FORCE ON 47', fa, 1490, 27, INK.blue); this.plate('INTRUSIVE · NOT EXTRUSIVE ✓', fa, 1580, 24);
    }
    // STEP 07 views
    for (const [a, b, s7] of VIEWS7) { const v = win(t, a, b, 0.2, 0.2); if (v > 0.01) { this.plate(s7, v, 1555, 26); if (s7.startsWith('OCC')) this.plate('ARM BUCCAL TO CANTILEVER 1 · NO CONTACT WITH TEETH', v, 1640, 22, INK.sub); else if (s7.startsWith('FRONT')) this.plate('CURL OVER THE END OF CANTILEVER 1', v, 1640, 22, INK.sub); else this.plate('BELOW THE OCCLUSAL PLANE · BELOW THE BRACKETS', v, 1640, 22, INK.sub); } }
    // biomechanics
    if (t >= BIO.c1[0] && t < OUTRO_T0) this.overlayBio(t, cam);
  }
  overlayBio(t, cam) {
    const tube = this.tf.c, D = this.Dw, G = this.G, fs = this.fs ??= forceSystemDC(this.L47, START, this.hook1, G, 0.8), F1 = 10, F2 = F1 * 0.8;
    const a1 = win(t, BIO.c1[0], BIO.c1[1], 0.35, 0.3), a2 = win(t, BIO.c2[0], BIO.c2[1], 0.35, 0.3), a3 = win(t, BIO.anchor[0], BIO.anchor[1], 0.35, 0.3), a4 = win(t, BIO.sum[0], BIO.sum[1], 0.35, 0.3);
    const g = (t0) => smooth((t - t0) / 0.5);
    // cantilever 1 on 47: couple (uprighting) + extrusive force
    this.moment(cam, tube, 5.5, true, a1, INK.blue, g(BIO.c1[0]));
    this.force(cam, V.add(tube, [0.8, 1.2, 0]), [0, 1, 0], F1, { color: INK.red, alpha: a1, grow: g(BIO.c1[0] + 0.2) });
    this.tag(this.P(cam, V.add(tube, [1.2, 9.4, 0])), 'C1: M + F1 (EXTRUSIVE)', { dy: 0, alpha: a1 * (1 - a4), color: '#fff', size: 22, bg: true, align: 'left' });
    // cantilever 2 on 47: intrusive force at the hook point
    this.force(cam, V.add(D, [-1.2, 0.5, 0]), [0, -1, 0], F2, { color: INK.blue, alpha: a2, grow: g(BIO.c2[0]) });
    this.tag(this.P(cam, V.add(D, [-2.0, -F2 - 1.6, 0])), 'C2: F2 (INTRUSIVE)', { dy: 0, alpha: a2 * (1 - a4), color: INK.blue, size: 22, bg: true });
    // reactions on the anchor segment (orange): F1 intrusive at the hook of C1, F2 extrusive + couple at the vertical slot
    this.force(cam, V.add(this.hook1, [0, 0.8, 0]), [0, -1, 0], F1, { color: INK.orange, alpha: a3, grow: g(BIO.anchor[0]), into: false });
    this.force(cam, V.add(G.slotC, [1.6, 1.6, 0]), [0, 1, 0], F2, { color: INK.orange, alpha: a3, grow: g(BIO.anchor[0] + 0.15) });
    this.moment(cam, G.slotC, 4.6, false, a3, INK.orange, g(BIO.anchor[0] + 0.3));
    this.tag(this.P(cam, V.add(G.slotC, [-1, -9.5, 0])), 'ANCHOR: −F1 · +F2 · COUPLE OF C2', { dy: 0, alpha: a3 * (1 - a4), color: INK.orange, size: 22, bg: true, border: 'rgba(255,154,60,0.7)' });
    // combined
    if (a4 > 0.01) {
      this.plate('UPRIGHTING WITH VERTICAL CONTROL', a4, 1480, 30, '#ffffff');
      this.plate('NET VERTICAL ON 47 = F1 − F2 · ZERO ONLY IF F2 = F1', a4, 1570, 23, INK.gold);
      this.plate('COUPLE OF C1 REMAINS · REACTIONS STAY ON THE ANCHOR', a4, 1645, 21, INK.sub);
    }
  }

  // =================================================================================================================
  //  FRAME
  // =================================================================================================================
  renderFrame(i) { this.renderTime(i / FPS); }
  renderTime(tIn) {
    const t = Math.min(Math.max(tIn, 0), DURATION - 1e-4), x = this.ctx; x.clearRect(0, 0, W, H); this._t = t;
    const bench = isBench(t);
    if (bench) { x.drawImage(this.bgC, 0, 0, W, H); this.renderer.setClearColor(0x000000, 0); this.benchCam_ = this.renderBench(t); this.grid(t); x.drawImage(this.renderer.domElement, 0, 0, W, H); }
    else if (t < OUTRO_T0 + 0.5) { this.renderClinic(t); x.drawImage(this.renderer.domElement, 0, 0, W, H); }
    else x.drawImage(this.bgC, 0, 0, W, H);
    const dips = [[SC.sit[1], 0.25], [PASS.show[1] - 0.05, 0.25], [VIEWS7[0][0], 0.15], [BIO.c1[0] - 0.15, 0.2], [OUTRO_T0, 0.35]];
    const dip = Math.max(0, ...dips.map(([c, d]) => win(t, c - d, c + d, d, d))); if (dip > 0.01) { x.save(); x.globalAlpha = dip; x.drawImage(this.bgC, 0, 0, W, H); x.restore(); }
    if (bench) this.overlayBench(t); else if (t < OUTRO_T0) this.overlayClinic(t);
    this.typography(t);
    if (t < OUTRO_T0 + 0.9) drawTopCaption(x, 1 - smooth((t - OUTRO_T0) / 0.9), W);
    if (t >= OUTRO_T0) {
      const u = t - OUTRO_T0; drawOutro(x, u); const a = smooth((u - 1.2) / 0.45);
      if (a > 0.01) { x.save(); x.globalAlpha = a; x.fillStyle = '#ffffff'; x.font = `600 40px ${F}`; x.textAlign = 'center'; x.textBaseline = 'middle'; if ('letterSpacing' in x) x.letterSpacing = '16px'; x.fillText('WIRE LAB', W / 2 + 8, H * 0.455 + 118 + 92 + 86); x.restore(); }
    }
    return this.out;
  }
  grab(mime = 'image/jpeg', q = 0.95) { return this.out.toDataURL(mime, q); }
  text(s, px, y, { w = 800, a = 1, color = '#ffffff', sp = 0, max = 960 } = {}) {
    const x = this.ctx; if (a <= 0.01) return; x.save(); x.globalAlpha = a; x.textAlign = 'center'; x.textBaseline = 'alphabetic';
    const fpx = fitFontPx(x, s, px, (q) => `${w} ${q}px ${F}`, sp, max); x.font = `${w} ${fpx}px ${F}`; if ('letterSpacing' in x) x.letterSpacing = `${sp}px`;
    x.shadowColor = 'rgba(0,0,0,0.85)'; x.shadowBlur = 16; x.fillStyle = color; x.fillText(s, W / 2 + sp / 2, y); x.restore();
  }
  typography(t) {
    for (const [s, t0, t1, st] of TYPE) {
      const a = win(t, t0, t1, 0.22, 0.25); if (a <= 0.01) continue; const rise = (1 - easeOut((t - t0) / 0.35)) * 18;
      if (st === 'title2s') this.text(s, 64, 440 + rise, { a, sp: 5 });
      else if (st === 'title_b2') this.text(s, 80, 540 + rise, { a, sp: 6, color: INK.red });
      else if (st === 'sub') this.text(s, 28, 610 + rise, { w: 700, a, sp: 2, color: INK.sub });
      else if (st === 'note_top') this.text(s, 26, 470 + rise, { w: 700, a, sp: 3, color: INK.sub });
      else if (st === 'spec') this.text(s, 30, 1480 + rise, { w: 700, a, sp: 3, color: INK.gold });
      else if (st === 'note') this.text(s, 19, 1760 + rise, { w: 600, a: a * 0.85, sp: 2, color: INK.sub });
    }
    for (const q of STEPS) {
      const a = win(t, q.t[0] + 0.05, q.t[1] + 0.05, 0.18, 0.2); if (a <= 0.01) continue;
      const x = this.ctx; x.save(); x.globalAlpha = a * 0.8; x.fillStyle = 'rgba(8,14,26,0.85)'; x.beginPath(); x.roundRect(40, 418, W - 80, 76, 38); x.fill(); x.restore();
      this.text(q.chip, 44, 470, { a, sp: 4, color: INK.blue });
    }
    // step strip (bench + clinic steps)
    const sa = win(t, STEPS[0].t[0], STEPS[6].t[1], 0.3, 0.3);
    if (sa > 0.01) {
      const x = this.ctx, x0 = W / 2 - 3 * 70, y0 = 545; x.save(); x.globalAlpha = sa; x.textAlign = 'center'; x.textBaseline = 'middle';
      STEPS.forEach((q, i) => { const done = t >= q.t[1], cur = t >= q.t[0] && t < q.t[1], cx = x0 + i * 70; x.lineWidth = 3; x.strokeStyle = cur || done ? INK.blue : 'rgba(200,215,235,0.45)'; x.fillStyle = done ? INK.blue2 : 'rgba(12,18,28,0.7)'; x.beginPath(); x.arc(cx, y0, cur ? 24 : 20, 0, 7); x.fill(); x.stroke(); x.font = `700 20px ${F}`; x.fillStyle = done || cur ? '#fff' : 'rgba(220,230,245,0.6)'; x.fillText(two(q.n), cx, y0 + 1); });
      x.restore();
    }
  }

  // =================================================================================================================
  //  GEOMETRIC QA (tools/qa.cjs)
  // =================================================================================================================
  /** interior probes of a sweepRect mesh: ring centres + 0.85 x (vertex - centre) */
  probes(mesh, k = 0.85, every = 1) {
    const p = mesh.geometry.attributes.position.array, m = 12, n = p.length / 3 / m, out = [];
    for (let i = 0; i < n; i += every) { let c = [0, 0, 0]; for (let j = 0; j < m; j++) for (let a = 0; a < 3; a++) c[a] += p[(i * m + j) * 3 + a] / m;
      out.push(Object.assign(V3(c), { i })); for (let j = 0; j < m; j += 1) out.push(Object.assign(V3([0, 1, 2].map((a) => c[a] + k * (p[(i * m + j) * 3 + a] - c[a]))), { i })); }
    return out;
  }
  /** vertices of mesh A lying inside the swept rectangle (w x h) of sweep mesh B (exact for rectangular sections; the 0.08 mm
   *  corner rounding is ignored = conservative). Ring frame of B from its profile vertices (j1-j4 = width, j1-j10 = height). */
  rectInside(A, B, w, h, near = null, r = 2.5) {
    const pb = B.geometry.attributes.position.array, m = 12, n = pb.length / 3 / m, R = [];
    const at = (i, j) => V3([pb[(i * m + j) * 3], pb[(i * m + j) * 3 + 1], pb[(i * m + j) * 3 + 2]]);
    for (let i = 0; i < n; i++) { let c = new THREE.Vector3(); for (let j = 0; j < m; j++) c.add(at(i, j)); c.multiplyScalar(1 / m); R.push({ c, Bv: at(i, 1).sub(at(i, 4)).normalize(), Uv: at(i, 1).sub(at(i, 10)).normalize() }); }
    const pa = A.geometry.attributes.position, M = A.matrixWorld, q = new THREE.Vector3(); let count = 0, worst = 0, where = null;
    for (let k = 0; k < pa.count; k++) {
      q.fromBufferAttribute(pa, k).applyMatrix4(M); if (near && q.distanceTo(V3(near)) > r) continue;
      let bi = 0, bd = 1e9; for (let i = 0; i < n; i++) { const d = R[i].c.distanceToSquared(q); if (d < bd) { bd = d; bi = i; } }
      if (bi === 0 || bi === n - 1) continue;
      const d = q.clone().sub(R[bi].c), u = Math.abs(d.dot(R[bi].Uv)), b = Math.abs(d.dot(R[bi].Bv)), T = R[bi + 1].c.clone().sub(R[bi - 1].c).normalize(), tl = Math.abs(d.dot(T));
      if (tl < 0.2 && u < h / 2 && b < w / 2) { count++; const pen = Math.min(h / 2 - u, w / 2 - b); if (pen > worst) { worst = pen; where = [q.x, q.y, q.z].map((x) => +x.toFixed(2)); } }
    }
    return { count, depth_mm: +worst.toFixed(3), at: where };
  }
  /** min distance between the surface vertices of mesh A and the triangles of solid S (local search) */
  gap(meshA, S, r = 3) {
    const p = meshA.geometry.attributes.position.array, v = S.v, tr = S.tris; let best = 1e9, at = null;
    const box = new THREE.Box3().setFromBufferAttribute(meshA.geometry.attributes.position).expandByScalar(r), T = [];
    for (let k = 0; k < tr.length; k += 3) { const a = 3 * tr[k]; if (box.containsPoint(new THREE.Vector3(v[a], v[a + 1], v[a + 2]))) T.push(k); }
    const tri = new THREE.Triangle(), q = new THREE.Vector3(), c = new THREE.Vector3();
    for (let i = 0; i < p.length; i += 3) { q.set(p[i], p[i + 1], p[i + 2]); for (const k of T) { tri.set(new THREE.Vector3(v[3 * tr[k]], v[3 * tr[k] + 1], v[3 * tr[k] + 2]), new THREE.Vector3(v[3 * tr[k + 1]], v[3 * tr[k + 1] + 1], v[3 * tr[k + 1] + 2]), new THREE.Vector3(v[3 * tr[k + 2]], v[3 * tr[k + 2] + 1], v[3 * tr[k + 2] + 2])); tri.closestPointToPoint(q, c); const d = c.distanceTo(q); if (d < best) { best = d; at = [p[i], p[i + 1], p[i + 2]].map((x) => +x.toFixed(2)); } } }
    return { min_mm: +best.toFixed(3), at };
  }
  qa({ dt = 0.04 } = {}) {
    this.noRender = true; const rep = { bench: {}, clinic: {}, design: {}, forces: {} };
    // ---- design: identity with the original program3 (r = 0.55) for every op before the hook curl; corrected parts
    const r0 = runTurtle(program2(this.base, {}, 0.55), 0.12), r1 = runTurtle(program2(this.base), 0.12); let dev = 0;
    r0.pts.forEach((q, i) => { if (r0.tags[i] !== 'hook') dev = Math.max(dev, V.len(V.sub(q, r1.pts[i]))); });
    Object.assign(rep.design, { passive: this.base, delta_mm: DELTA, hook_r_mm: R_HOOK, length_mm: +this.Ltot.toFixed(3), slot_to_hook_mm: +this.xferMM.toFixed(2), pre_hook_identity_dev_mm: +dev.toFixed(6), slot_site: SLOT_SITE, spur_len_mm: +(this.G.spurLen || 0).toFixed(2), offset_side: this.base.side > 0 ? 'lingual' : 'buccal', solve_err_mm: +this.base.err.toFixed(4),
      inner_opening_mm: +(2 * (R_HOOK - A_EDGE)).toFixed(3), inner_opening_orig_mm: +(2 * (0.55 - A_EDGE)).toFixed(3), cantilever1_width_mm: 0.62 });
    // ---- bench: plier beaks vs wire probes, developed length
    const beaks = []; for (const p of Object.values(this.pl)) p.traverse((o) => { if (o.isMesh && o.userData.beak) beaks.push({ o, p }); });
    const hits = [], cutContact = [], lens = [];
    for (let t = SC.bench[0]; t < PASS.show[0]; t += dt) {
      this.renderBench(t); lens.push(this.sOf(this.bPts).at(-1));
      const pr = this.probes(this.bw, 0.85, 2), vis = beaks.filter((b) => b.p.visible);
      for (const b of vis) { const S = worldTris(b.o); for (const q of pr) if (inside(S, q)) {
        // the cutter blades pass through the wire only while cutting (|t - snap| <= 0.15 s): expected contact, reported apart
        const isCut = b.p === this.pl.cut && Math.abs(t - CUT.snap) <= 0.15; (isCut ? cutContact : hits).push({ t: +t.toFixed(2), beak: b.o.name || b.p.name }); break; } }
    }
    const blank = lens.filter((_, i) => SC.bench[0] + i * dt < CUT.snap), cut = lens.filter((_, i) => SC.bench[0] + i * dt >= CUT.snap);
    rep.bench = { frames: lens.length, hits, cut_contact: cutContact, length_blank: [Math.min(...blank), Math.max(...blank)].map((v) => +v.toFixed(3)), length_cut: cut.length ? [Math.min(...cut), Math.max(...cut)].map((v) => +v.toFixed(3)) : null, expected: [+this.Lblank.toFixed(3), +this.Ltot.toFixed(3)] };
    // contact of each closed plier with the wire (gap 0 = touching)
    rep.bench.grips = this.ops.filter((o) => o.tool !== 'thumb').map((o) => { const tt = (o.tC1 + o.tB0) / 2; this.renderBench(tt); const p = this.pl[o.tool + (this.rigAt(o.id, this.formAt(tt)).side < 0 ? 'm' : 'p')]; let m = null; p.traverse((q) => { if (q.isMesh && q.userData.beak && !m) m = q; }); const S = [worldTris(m)]; p.traverse((q) => { if (q.isMesh && q.userData.beak && q !== m) S.push(worldTris(q)); }); return { id: o.id, t: +tt.toFixed(2), gaps: S.map((s) => this.gap(this.bw, s, 1).min_mm) }; });
    // ---- clinic: wire 2 against teeth, bone, brackets, tube, anchor wire, cantilever 1, slot (probes inside + min gap)
    this.clinic.updateMatrixWorld(true);
    const solids = [this.teeth.L47.mesh, this.teeth.L45.mesh, this.teeth.L44.mesh, this.teeth.L43.mesh, this.bone, ...this.brackets, this.tube, this.anchorWire, this.c1, this.slotBody, this.spur].map((m) => ({ m, S: worldTris(m) }));
    const states = [];
    for (let t = INS.in[0]; t < SC.bio[0]; t += dt * 2) {
      this.renderClinic(t); this.w2.updateMatrixWorld(true); const pr = this.probes(this.w2, 0.85, 2), pen = {};
      for (const { m, S } of solids) { let c = 0; for (const q of pr) if (inside(S, q)) c++; if (c) pen[m.name] = c; }
      if (this.wein.visible) { const ws = []; this.wein.traverse((o) => { if (o.isMesh && o.userData.beak) ws.push(worldTris(o)); }); let c = 0; for (const S of ws) for (const q of pr) if (inside(S, q)) c++; if (c) pen.weingart = c; }
      if (Object.keys(pen).length) states.push({ t: +t.toFixed(2), pen });
    }
    rep.clinic.penetrations = states;
    const gapsAt = (t) => { this.renderClinic(t); this.w2.updateMatrixWorld(true); return Object.fromEntries(solids.map(({ m, S }) => { const g = this.gap(this.w2, S, 2.5); return [m.name, g.min_mm > 1e6 ? '>2.5' : g]; })); };
    rep.clinic.gaps_engaged = gapsAt(41.0); rep.clinic.gaps_carried = gapsAt(INS.passive[0] + 0.5);
    // wire 2 vs cantilever 1 (both open sweeps: parity test unreliable near the open wire-1 end) -> exact rectangle test, both ways
    rep.clinic.rect_c1 = [];
    for (let t = ACT.over[0]; t < SC.bio[0]; t += dt * 2) { this.renderClinic(t); this.w2.updateMatrixWorld(true); this.c1.updateMatrixWorld(true);
      const a = this.rectInside(this.c1, this.w2, SEC.w, SEC.h, this.Dw), b = this.rectInside(this.w2, this.c1, 0.62, 0.44, this.Dw);
      if (a.count || b.count) rep.clinic.rect_c1.push({ t: +t.toFixed(2), c1_in_w2: a, w2_in_c1: b }); }
    // Weingart vs teeth/bone/cantilever 1 while held
    const wsol = []; this.renderClinic(INS.passive[0] + 0.5); this.wein.traverse((o) => { if (o.isMesh) wsol.push(o); });
    rep.clinic.weingart_vs = Object.fromEntries([this.teeth.L47.mesh, this.teeth.L45.mesh, this.bone, this.c1, this.tube].map((m) => { const S = worldTris(m); let c = 0; for (const o of wsol) { const p = o.geometry.attributes.position, M = o.matrixWorld; for (let i = 0; i < p.count; i += 7) if (inside(S, new THREE.Vector3().fromBufferAttribute(p, i).applyMatrix4(M))) c++; } return [m.name, c]; }));
    // hook on cantilever 1: curl above it, opening downward, centre vs cantilever-1 axis
    this.renderClinic(41.0); const cl = centreLine2(this.base, {}, -DELTA), hookPts = cl.pts.filter((_, i) => cl.tags[i] === 'hook').map((q) => toWorld3(this.G.S0, q));
    const top = hookPts.reduce((m, q) => (q[1] > m[1] ? q : m));
    rep.clinic.hook = { curl_top_y: +top[1].toFixed(3), cantilever1_axis_y: +this.Dw[1].toFixed(3), curl_centre_minus_axis_mm: +(top[1] - R_HOOK - this.Dw[1]).toFixed(3), lowest_hook_y: +Math.min(...hookPts.map((q) => q[1])).toFixed(3) };
    // ---- forces: activation sign and static equilibrium (unit F1, F2 = k F1; signs only)
    const lift = -DELTA; const recovery = toWorldDir3([Math.sign(-lift), 0, 0]);
    const fs = forceSystemDC(this.L47, START, this.hook1, this.G, 0.8);
    rep.forces = { engaged_deflection_local_x: lift, recovery_dir_world: recovery, force_on_47_from_C2: recovery[1] < 0 ? 'APICAL (INTRUSIVE)' : 'OCCLUSAL (EXTRUSIVE)', original_activation: 'passive hook 3.6 mm occlusal, pulled down -> recovery occlusal (extrusive/lift-off)',
      Fv_molar_k08: +fs.Fv_molar.toFixed(3), Fv_anchor_k08: +fs.Fv_anchor.toFixed(3), sum_vertical: +(fs.Fv_molar + fs.Fv_anchor).toFixed(6), M1c: +fs.M1c.toFixed(2), M1F: +fs.M1F.toFixed(2), M2F: +fs.M2F.toFixed(2), Mmolar: +fs.Mmolar.toFixed(2), Manchor2: +fs.Manchor2.toFixed(2), L2: +fs.L2.toFixed(2) };
    this.noRender = false; return rep;
  }
}
