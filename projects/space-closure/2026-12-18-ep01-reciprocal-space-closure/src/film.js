// CK BIOMECHANICS STUDIO · EP01 — RECIPROCAL SPACE CLOSURE WITH VERTICAL CONTROL (V2, author corrections 2026-12-18).
// Deterministic Three.js film (window.CK contract of ck-core/tools/render.cjs). Lower arch after extraction of 34 / 44,
// leveled. ONE TMA 0.017 x 0.025 archwire: anterior part in the main slots 33-43, two T-loops, posterior ends in the
// auxiliary lumens of the 36 / 46 double tubes (gingival step in each posterior arm: computed necessity, docs/MECHANICS.md).
// Posterior segments 35-37 / 45-47 stabilised by SS 0.019 x 0.025 in the main slots. No canine auxiliary tubes, never two
// rectangular wires in one slot. Group B, reciprocal. No voice-over; sound design in tools/sound/.
//
// Mechanics = STATICS of a planar beam model (engines/wire-lab/elastica.js through src/mech.js, EI = 1): the loop shape
// on screen IS the solved elastica, developed along the arch form (out-of-plane arch-form bends do not enter the planar
// model). Forces / moments drawn = solved directions and ratios; no magnitudes. Tooth movement = ILLUSTRATIVE (rigid
// segments, time-lapse). CR = SCHEMATIC (40 % of the root length from the CEJ, averaged over the segment).
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { BRAND, backgroundCanvas, drawOutro } from '/legacy/ck-biomechanics-3d/ck-core/web/brand.js';
import { drawTopCaption } from '/legacy/ck-biomechanics-3d/ck-core/web/caption.js';
import { fitFontPx } from '/legacy/ck-biomechanics-3d/ck-core/web/kinetic.js';
import { section } from '/engines/wire-lab/wire.js';
import { buildTLoop } from '/engines/wire-lab/designs/tloop.js';
import { studioEnv } from '/engines/wire-lab/stage.js';
import { WireMesh, wireMaterial } from '/engines/wire-lab/wiremesh.js';
import { steel } from '/engines/wire-lab/pliers.js';
import { worldTris, inside } from '/engines/wire-lab/qa.js';
import { project, arrow, momentArc } from '/engines/wire-lab/overlay.js';
import { makeMech, continuation, stepArcs } from './mech.js';
import { buildArch, ANT } from './arch.js';
import { FPS, DURATION, OUTRO_T0, SC, UNC, WHY, SEG, ACT, CLO, SUP, HANDLE, COAUTHOR, TYPE, clamp01, smooth, easeInOut, easeOut, lerp, win } from './timeline.js';

const W = BRAND.width, H = BRAND.height, F = 'Montserrat, sans-serif', D2R = Math.PI / 180;
// colours: brief §7 (turquoise controlled forces, red undesired effects, contrasting moments); CR gold (author answer,
// CK-BIOMECHANICS-3D branch project-thread-z0xpek). Logged in docs/ASSUMPTIONS.md.
const STEP_FROM_TUBE = 2.5, STEP_MIN = 0.4;   // centre of the gingival step, mm mesial of the 36 / 46 auxiliary tube entrance (activated state)
const INK = { tq: '#2DE2D0', red: '#E8574A', amber: '#FFB23E', gold: '#F2D06B', white: '#ffffff', sub: 'rgba(235,242,255,0.80)', ghost: '#cfe3f7' };
const SPEC = '../assets/tloop.json';
const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

function cr(p0, p1, p2, p3, t) { const t2 = t * t, t3 = t2 * t; return 0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3); }
function camAt(keys, t) {
  if (t <= keys[0].t) return keys[0]; const n = keys.length; if (t >= keys[n - 1].t) return keys[n - 1];
  let i = 0; while (keys[i + 1].t < t) i++;
  const k0 = keys[Math.max(0, i - 1)], k1 = keys[i], k2 = keys[i + 1], k3 = keys[Math.min(n - 1, i + 2)];
  if (k1.hold) return k1;
  const u = easeInOut((t - k1.t) / (k2.t - k1.t)), m = (a) => [0, 1, 2].map((j) => cr(k0[a][j], k1[a][j], k2[a][j], k3[a][j], u));
  return { p: m('p'), q: m('q'), f: lerp(k1.f, k2.f, u) };
}

/** Developed loop surface: horizontal path from the canine slot centre (a = 0) through the molar auxiliary tube
 *  (a = ibd) to the 37 / 47 region; a < 0 continues straight mesially. at(a) -> {p, t (toward +a), n (outward)}. */
class DevPath {
  build(Ca, tA, Ma, tM, P7, t7, bulge, outSign) {
    const herm = (p0, p1, m0, m1, u) => { const h1 = 2 * u ** 3 - 3 * u * u + 1, h2 = u ** 3 - 2 * u * u + u, h3 = -2 * u ** 3 + 3 * u * u, h4 = u ** 3 - u * u; return p0.clone().multiplyScalar(h1).addScaledVector(m0, h2).addScaledVector(p1, h3).addScaledVector(m1, h4); };
    const hz = (v) => v3(v.x, 0, v.z), A = hz(Ca), B = hz(Ma), C = hz(P7), ta = hz(tA).normalize(), tb = hz(tM).normalize(), tc = hz(t7).normalize();
    // straight inside and just outside each tube (STR mm), Hermite blend in between: the wire never bends in a lumen
    const STR = 2.4, A2 = A.clone().addScaledVector(ta, STR), B2 = B.clone().addScaledVector(tb, -STR), L1 = A2.distanceTo(B2), L2 = B.distanceTo(C), raw = [];
    const nA = 24, nB = 24;
    for (let i = 0; i < nA; i++) raw.push(A.clone().lerp(A2, i / nA));
    for (let i = 0; i <= 152; i++) raw.push(herm(A2, B2, ta.clone().multiplyScalar(L1), tb.clone().multiplyScalar(L1), i / 152));
    for (let i = 1; i <= nB; i++) raw.push(B2.clone().lerp(B, i / nB));
    // outward bulge (arch-form offset bend) between the tubes: zero value and slope at both tubes
    const nrm = (i, P) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], t = b.clone().sub(a).normalize(); return v3(t.z, 0, -t.x).multiplyScalar(outSign); };
    const first = raw.map((p, i) => { const u = clamp01((i - nA) / 152); return p.clone().addScaledVector(nrm(i, raw), bulge * Math.sin(Math.PI * u) ** 2); });
    const B3 = B.clone().addScaledVector(tb, STR), L3 = B3.distanceTo(C), tail = []; for (let i = 1; i <= 24; i++) tail.push(B.clone().lerp(B3, i / 24)); for (let i = 1; i <= 100; i++) tail.push(herm(B3, C, tb.clone().multiplyScalar(L3), tc.clone().multiplyScalar(L3), i / 100));
    const P = [...first, ...tail]; for (let i = 1; i <= 40; i++) P.push(C.clone().addScaledVector(tc, 0.5 * i));
    // arc-length resample at 0.05 mm
    const S = [0]; for (let i = 1; i < P.length; i++) S.push(S[i - 1] + P[i].distanceTo(P[i - 1]));
    this.ibd = S[raw.length - 1]; this.ds = 0.05; const n = Math.floor(S[S.length - 1] / this.ds); this.pts = []; let j = 0;
    for (let k = 0; k <= n; k++) { const s = k * this.ds; while (j < S.length - 2 && S[j + 1] < s) j++; const u = (s - S[j]) / (S[j + 1] - S[j] || 1); this.pts.push(P[j].clone().lerp(P[j + 1], u)); }
    this.T = this.pts.map((p, i) => this.pts[Math.min(this.pts.length - 1, i + 1)].clone().sub(this.pts[Math.max(0, i - 1)]).normalize());
    this.N = this.T.map((t) => v3(t.z, 0, -t.x).multiplyScalar(outSign));
    this.tA = ta; this.A = A; this.out = outSign; return this;
  }
  at(a) {
    if (a <= 0) return { p: this.A.clone().addScaledVector(this.tA, a), t: this.tA, n: this.N[0] };
    const i = Math.min(this.pts.length - 2, Math.floor(a / this.ds)), u = Math.min(1, a / this.ds - i);
    return { p: this.pts[i].clone().lerp(this.pts[i + 1], u), t: this.T[i], n: this.N[i] };
  }
}

export class Film {
  constructor() { this.out = document.createElement('canvas'); this.out.width = W; this.out.height = H; this.ctx = this.out.getContext('2d'); }

  async init() {
    const R = this.renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, alpha: true });
    R.setSize(W, H, false); R.setPixelRatio(1); R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.1;
    R.outputColorSpace = THREE.SRGBColorSpace; R.setClearColor(0x000000, 0);
    const pm = new THREE.PMREMGenerator(R); this.env = pm.fromScene(new RoomEnvironment(), 0.035).texture; this.menv = studioEnv(R);
    this.bgC = backgroundCanvas();
    this.spec = await fetch(new URL(SPEC, import.meta.url)).then((x) => x.json());
    this.sec = section(this.spec.wire.section);
    const S = this.scene = new THREE.Scene(); S.environment = this.env; this.lights(S);
    this.steel = steel(this.menv, { rough: 0.22, color: '#d3d8df' });
    this.A = await buildArch({ env: this.env, menv: this.menv, steelMat: this.steel, residual: this.spec.residual_space_mm, toothMatFn: (cej) => this.toothMat(cej) });
    this.buildScene();
    this.buildLoops();
    await Promise.all([document.fonts.load(`800 60px ${F}`), document.fonts.load(`600 30px ${F}`), document.fonts.load('500 28px Inter')]);
  }

  lights(S) {
    S.add(new THREE.AmbientLight('#9fb4d6', 0.22));
    const key = new THREE.DirectionalLight('#fff6ea', 2.3); key.position.set(-60, 90, 80); S.add(key);
    const rimL = new THREE.DirectionalLight('#7fb2ff', 2.2); rimL.position.set(-90, 10, -70); S.add(rimL);
    const rimR = new THREE.DirectionalLight('#a9cbff', 1.8); rimR.position.set(90, 30, -60); S.add(rimR);
    const fill = new THREE.DirectionalLight('#dfe8ff', 0.7); fill.position.set(40, -50, 90); S.add(fill);
  }
  toothMat(cej, ghost = false) {
    const m = new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.38, clearcoat: 0.45, clearcoatRoughness: 0.25, sheen: 0.25, sheenColor: new THREE.Color('#fff4e2'), envMap: this.env, envMapIntensity: 0.7 });
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uCej = { value: cej };
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vLY;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLY = position.y;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vLY; uniform float uCej;')
        .replace('#include <color_fragment>', '#include <color_fragment>\nvec3 enam = vec3(0.88, 0.85, 0.80); vec3 root = vec3(0.80, 0.70, 0.55);\ndiffuseColor.rgb *= mix(enam, root, smoothstep(uCej - 0.6, uCej + 1.2, vLY));');
    };
    return m;
  }

  // =================================================================================================================
  buildScene() {
    const A = this.A, S = this.scene;
    const grp = () => { const g = new THREE.Group(); g.matrixAutoUpdate = false; S.add(g); return g; };
    this.G = { A: grp(), L: grp(), R: grp() };
    const unitOf = (n) => (ANT.includes(n) ? 'A' : n < 40 ? 'L' : 'R');
    for (const [n, t] of Object.entries(A.teeth)) this.G[unitOf(+n)].add(t.mesh);
    for (const [n, a] of Object.entries(A.att)) this.G[unitOf(+n)].add(a.mesh);
    this.segs = A.segs; for (const k of ['L', 'R']) { const m = A.segs[k]; m.material = m.material.clone(); m.material.transparent = true; m.material.opacity = 0; m.visible = false; this.G[k].add(m); }
    // anterior part of the TMA archwire (main slots 43 ... 33), same material as the loop parts
    this.tmaMat = wireMaterial(this.menv); this.tmaMat.transparent = true; this.tmaMat.opacity = 0;
    this.tmaA = A.sweepRect(A.tmaAnt.P, A.tmaAnt.U, this.sec.a, this.sec.b, this.tmaMat); this.tmaA.name = 'tma_anterior'; this.tmaA.matrixAutoUpdate = false; this.G.A.add(this.tmaA);
    this.ligs = [...ANT, 35, 45].map((n) => A.att[n].lig);
    S.add(A.bone);
    // ghosts of the initial position (superimposition)
    this.ghostMat = new THREE.MeshBasicMaterial({ color: INK.ghost, transparent: true, opacity: 0, depthWrite: false });
    this.ghostRed = new THREE.MeshBasicMaterial({ color: '#ffb0a8', transparent: true, opacity: 0, depthWrite: false });
    this.ghosts = new THREE.Group(); S.add(this.ghosts);
    for (const t of Object.values(A.teeth)) { const m = new THREE.Mesh(t.g, this.ghostMat); m.matrixAutoUpdate = false; m.matrix.copy(t.F.M); m.renderOrder = 5; this.ghosts.add(m); }
    // schematic CRs (40 % of the root length from the CEJ along each long axis, averaged over the segment)
    const crOf = (ns) => ns.map((n) => { const t = this.A.teeth[n], man = t.cej, rl = t.g.boundingBox.max.y - man; return v3(0, man + 0.4 * rl, 0).applyMatrix4(t.F.M); }).reduce((a, b) => a.add(b), v3()).multiplyScalar(1 / ns.length);
    this.CR = { A: crOf(ANT), L: crOf([35, 36, 37]), R: crOf([45, 46, 47]) };
    // incisal edges (occlusal end of the axis = origin of each incisor frame) and contact points of the extraction spaces
    this.edge = { 41: v3().applyMatrix4(A.teeth[41].F.M), 31: v3().applyMatrix4(A.teeth[31].F.M), 42: v3().applyMatrix4(A.teeth[42].F.M) };
    this.yEdge0 = Math.max(this.edge[41].y, this.edge[31].y);
    // rigid-body pivots and directions
    const t36 = A.att[36].t, t46 = A.att[46].t;
    this.mes = { L: v3(-t36.x, 0, -t36.z).normalize(), R: v3(-t46.x, 0, -t46.z).normalize() };    // mesial direction of each posterior segment
    this.nrm = { L: A.att[36].N.clone(), R: A.att[46].N.clone() };
    // closure amounts (ILLUSTRATIVE share, Group B): the gap along the arch = residual space
    this.cam = new THREE.PerspectiveCamera(26, W / H, 1, 4000);
  }

  // ---------------- segment poses (ILLUSTRATIVE rigid-body motion) ----------------
  /** rigid transform: rotate about axis through pivot by ang, then translate by tr */
  rig(axis, pivot, ang, tr) {
    const M = new THREE.Matrix4().makeTranslation(pivot.x + tr.x, pivot.y + tr.y, pivot.z + tr.z);
    M.multiply(new THREE.Matrix4().makeRotationAxis(axis, ang)).multiply(new THREE.Matrix4().makeTranslation(-pivot.x, -pivot.y, -pivot.z)); return M;
  }
  /** signed angle so that a point above the pivot moves along `dir` (crown direction) */
  angFor(axis, dir, ang) { const q = v3(0, 10, 0).applyAxisAngle(axis, 0.1); return q.dot(dir) > 0 ? ang : -ang; }
  poseParams(t) {
    // uncontrolled (S02 / S03 replay): tipping about a point apical of the CR + small extrusive translation (SCHEMATIC)
    let unc = 0;
    if (t < SC.s3[0]) unc = easeInOut((t - UNC.move[0]) / (UNC.move[1] - UNC.move[0]));
    else if (t < SC.s4[0]) unc = t < WHY.tip[0] ? 1 - easeInOut((t - WHY.reset[0]) / (WHY.reset[1] - WHY.reset[0])) : easeInOut((t - WHY.tip[0]) / (WHY.tip[1] - WHY.tip[0]));
    else if (t < SEG.back[1]) unc = 1 - easeInOut((t - SEG.back[0]) / (SEG.back[1] - SEG.back[0]));
    const clo = t < CLO.p[0] ? 0 : easeInOut((t - CLO.p[0]) / (CLO.p[1] - CLO.p[0]));
    return { unc, clo };
  }
  poseAt(t) {
    const { unc, clo } = this.poseParams(t), r = this.spec.residual_space_mm * (this.closeGain ?? 1.24);   // gain: projection of the moves onto the arch at the space (calibrated so the contact closes, QA)
    const X = v3(1, 0, 0), back = v3(0, 0, -1);
    // uncontrolled: anterior crowns lingual 8 deg about a point 3 mm apical of the CR, 0.6 mm retraction, 0.4 mm extrusion
    // closure: translation (share 52 / 48 %, ILLUSTRATIVE) with a transient controlled tipping that is uprighted again
    // (M/F rises during deactivation: Hoenigl et al. 1995, Viecilli & Freitas 2018) -> net translation, no vertical change
    const bump = Math.sin(Math.PI * clo) * (1 - 0.35 * clo);
    const aA = this.angFor(X, back, 8 * D2R * unc + 1.2 * D2R * bump);
    const pA = this.CR.A.clone().add(v3(0, unc > 0 ? -3 : -4, 0));
    const cosA = this.mes.R.dot(back) || 1;
    const retr = 0.52 * (r - 0.12) * clo / Math.abs(this.spaceTan?.dot(back) ?? cosA);
    const MA = this.rig(X, pA, aA, v3(0, 0.4 * unc, -0.6 * unc - retr));
    const out = { A: MA };
    for (const k of ['L', 'R']) {
      const ax = this.nrm[k], ang = this.angFor(ax, this.mes[k], 4 * D2R * unc + 0.9 * D2R * bump), pv = this.CR[k].clone().add(v3(0, -3, 0));
      out[k] = this.rig(ax, pv, ang, this.mes[k].clone().multiplyScalar(0.4 * unc + 0.48 * (r - 0.12) * clo));
    }
    return out;
  }
  applyPose(t) { const P = this.poseAt(t); for (const k of ['A', 'L', 'R']) { this.G[k].matrix.copy(P[k]); this.G[k].updateMatrixWorld(true); } this.P = P; return P; }

  // =================================================================================================================
  //  T-LOOPS: one mechanics (symmetric model), two developed placements
  // =================================================================================================================
  buildLoops() {
    const A = this.A, sp = this.spec;
    this.space = { L: 0, R: 0 };
    // tangent of the arch at the extraction space (for the anterior share)
    const Sm = Math.abs(A.S0[33]) + A.w(33) / 2 + sp.residual_space_mm / 2; this.spaceTan = A.tan(Sm).clone().normalize();
    this.dev = { L: new DevPath(), R: new DevPath() };
    this.sides = { L: { c: 33, m: 36, s: 37, sgn: 1 }, R: { c: 43, m: 46, s: 47, sgn: -1 } };
    for (const k of ['L', 'R']) this.devAt(k, null);
    sp.ibd = this.dev.R.ibd; this.ibd0 = sp.ibd;
    // alpha = 43 slot (clamp = bracket width), beta = 46 auxiliary lumen (clamp = tube length), beta dyB mm gingival
    const T = this.T = buildTLoop(sp), act = sp.activation_mm, dyB = this.dyB = A.Ya - A.att[46].aux.y, mopt = { xA: 0, y0: 0, tubeLenA: A.CTL, tubeLenB: A.TL, dyB };
    this.exitMid = (-A.CTL / 2 - sp.ibd + A.TL / 2) / 2;   // midpoint between the clamp exits = real fixation points
    // the gingival step is placed from the activated state of the plain loop (two passes), then everything is solved with it
    // (only if the height difference is larger than a step bend can sensibly make: |dyB| >= STEP_MIN; else no extra bend)
    this.useStep = Math.abs(dyB) >= STEP_MIN;
    const withStep = (target) => { const M0 = makeMech(T, sp, mopt); if (!this.useStep) return { M: M0, sc: null }; const c0 = M0.centredNeutral(target), sc = c0.sol.sbC - act - A.TL / 2 - STEP_FROM_TUBE; return { M: makeMech(T, sp, { ...mopt, extraArcs: stepArcs(sc, dyB) }), sc }; };
    const ws = withStep(this.exitMid + act / 2), M = this.M = ws.M; this.stepS = ws.sc;
    const c = M.centredNeutral(this.exitMid + act / 2), sa = this.sa = c.sa, N = this.N = c.sol;
    this.cIn = M.solve({ sa, sb: N.sbC, guess: [0, N.u[0], N.u[1]] });
    this.gAct = continuation(40, (u, g) => M.solve({ sa, sb: N.sbC - act * u, guess: g }), this.cIn.u);
    this.sbF = N.sbC - act; this.cAct = M.solve({ sa, sb: this.sbF, guess: this.gAct(1) });
    // fixation: one gingival cinch-back right behind the auxiliary tube; the wire is cut to length beforehand (no extra step)
    this.cinchS = this.sbF + A.TL / 2 + 0.35; this.cutS = this.cinchS + 0.6 * Math.PI / 2 + 1.0;
    this.kapC = (cin) => M.kapWith([{ s0: this.cinchS, R: 0.6, theta: -90 * D2R * cin }]); this.kapCin = this.kapC(1);
    this.gClo = continuation(60, (u, g) => M.solve({ sa, sb: this.sbF, ...this.mechPoses('R', lerp(CLO.p[0], CLO.p[1], u)), guess: g }), this.cAct.u);
    // vertical-control comparison (S05): same loop, activated with its centre 2 mm toward the anterior segment
    const M2 = withStep(this.exitMid + act / 2 + 2.0).M, c2 = M2.centredNeutral(this.exitMid + act / 2 + 2.0), N2 = c2.sol;
    const g2 = continuation(40, (u, g) => M2.solve({ sa: c2.sa, sb: N2.sbC - act * u, guess: g }), M2.solve({ sa: c2.sa, sb: N2.sbC, guess: [0, N2.u[0], N2.u[1]] }).u);
    this.cShift = M2.solve({ sa: c2.sa, sb: N2.sbC - act, guess: g2(1) }); this.shiftShape = M2.shape(this.cShift); this.centShape = M.shape(this.cAct); this.shiftSa = c2.sa;
    // loop meshes
    this.loops = {};
    for (const k of ['L', 'R']) {
      const mat = wireMaterial(this.menv); mat.transparent = true; mat.opacity = 0;
      const wm = new WireMesh(this.sec, mat, { maxLen: T.L + 2 }); wm.mesh.name = `tloop_${k}`; wm.mesh.matrixAutoUpdate = false; this.scene.add(wm.mesh); this.loops[k] = wm;
    }
    this.mechReport = this.report();
  }
  /** rebuild the developed path of side k for the current pose (P = segment matrices or null = initial) */
  devAt(k, P) {
    const A = this.A, s = this.sides[k], I = new THREE.Matrix4(), Ma = P ? P.A : I, Mp = P ? P[k] : I;
    const ca = A.att[s.c], mo = A.att[s.m], s7 = A.att[s.s];
    const Ca = ca.alpha.clone().applyMatrix4(Ma), tA = ca.t.clone().transformDirection(Ma), Mx = mo.aux.clone().applyMatrix4(Mp), tM = mo.t.clone().transformDirection(Mp);
    const P7 = v3(s7.main.x, A.Ya, s7.main.z).addScaledVector(s7.N, 1.8).applyMatrix4(Mp), t7 = s7.t.clone().transformDirection(Mp);
    this.dev[k].build(Ca, tA, Mx, tM, P7, t7, this.spec.bulge_mm ?? 3.0, k === 'L' ? -1 : 1);
    return { Ca, tA, Mx, tM };
  }
  /** attachment poses in the developed (mech) frame: x mesial (+), y gingival (+) from the auxiliary line */
  mechPoses(k, t) {
    const P = this.poseAt(t), d = this.devAt(k, P), Ya = this.A.Ya;
    const hd = (v) => Math.atan2(-v.y + 0, -Math.hypot(v.x, v.z));
    return { pa: { x: 0, y: Ya - d.Ca.y, h: hd(d.tA) }, pb: { x: -this.dev[k].ibd, y: Ya - d.Mx.y, h: hd(d.tM) } };
  }
  /** state of the loops at t: {sol, f, s1, phase, op} */
  loopState(t) {
    const M = this.M, sa = this.sa, act = this.spec.activation_mm;
    if (t < SEG.tma[0]) return null;
    let sol, k = M.kap, s1 = this.cutS, phase;
    if (t < ACT.pull[0]) { sol = this.cIn; phase = t < SEG.tma[1] ? 'insert' : 'neutral'; }
    else if (t < ACT.pull[1]) { const u = easeInOut((t - ACT.pull[0]) / (ACT.pull[1] - ACT.pull[0])); sol = M.solve({ sa, sb: this.N.sbC - act * u, guess: this.gAct(u) }); phase = 'activate'; }
    else if (t < CLO.p[0]) { sol = this.cAct; const cin = easeInOut((t - ACT.cinch[0]) / (ACT.cinch[1] - ACT.cinch[0])); k = this.kapC(cin); phase = 'loaded'; }
    else { const u = clamp01((t - CLO.p[0]) / (CLO.p[1] - CLO.p[0])); sol = M.solve({ sa, sb: this.sbF, ...this.mechPoses('R', t), guess: this.gClo(u) }); k = this.kapCin; phase = 'closure'; }
    return { sol, f: M.shape(sol, k), s1, phase };
  }
  /** mech plane (x, y, z) -> world, for side k */
  warp(k) {
    const D = this.dev[k], Ya = this.A.Ya, sg = k === 'R' ? -1 : 1;
    return (x, y, z) => { const q = D.at(-x); return { p: v3(q.p.x + q.n.x * z * sg, Ya - y, q.p.z + q.n.z * z * sg), q }; };
  }
  updateLoop(k, st, opacity) {
    const wm = this.loops[k]; wm.mesh.visible = !!st && opacity > 0.01; if (!wm.mesh.visible) return;
    wm.mesh.material.opacity = opacity; wm.mesh.material.transparent = opacity < 0.999; wm.mesh.material.depthWrite = opacity > 0.5;
    wm.update(st.f, this.sa, st.s1);   // the loop part starts at the canine slot centre (the anterior part is tmaA)
    const D = this.dev[k], Ya = this.A.Ya, sg = k === 'R' ? -1 : 1, pos = wm.pos, nor = wm.nor, np = wm.prof.length;
    const su = this.seatU || 0, c0 = v3(0, Ya, -26), aEnd = D.ibd - this.A.TL / 2 - 1.0;
    const fix = (i) => { const o = 3 * i, x = pos[o], y = pos[o + 1], z = pos[o + 2], q = D.at(-x), nx = nor[o], ny = nor[o + 1], nz = nor[o + 2];
      pos[o] = q.p.x + q.n.x * z * sg; pos[o + 1] = Ya - y; pos[o + 2] = q.p.z + q.n.z * z * sg;
      if (su > 0) { const w = 0.06 * su * smooth(clamp01((aEnd + x) / (0.75 * aEnd))); pos[o] += (pos[o] - c0.x) * w; pos[o + 2] += (pos[o + 2] - c0.z) * w; }
      // mech +x = -t (mesial), mech +y = -Y, mech +z = sg * n
      nor[o] = -q.t.x * nx + q.n.x * nz * sg; nor[o + 1] = -ny; nor[o + 2] = -q.t.z * nx + q.n.z * nz * sg; };
    for (let i = 0; i < wm.n * np; i++) fix(i);
    for (let i = 0; i < 2 * np; i++) fix(wm.capBase + i);
    // mirrored mapping flips the winding: render both faces
    wm.mesh.material.side = THREE.DoubleSide;
    const g = wm.geometry; g.attributes.position.needsUpdate = true; g.attributes.normal.needsUpdate = true; g.computeBoundingSphere();
  }
  /** loads of the current state, mapped to both sides (identical model) */
  loads(st) { if (!st || st.phase === 'neutral' && false) return null; const s = st.sol; return { a: s.alpha, b: s.beta }; }

  // =================================================================================================================
  //  CAMERA
  // =================================================================================================================
  keys() {
    if (this._keys) return this._keys;
    const A = this.A, cR = A.att[43].alpha, mR = A.att[46].aux, loopMid = cR.clone().lerp(mR, 0.5);
    const ctr = v3(0, -9, -16);
    const side = (tgt, dist, f, dy = 0, dz = 0) => ({ p: [tgt.x - dist, tgt.y + dy, tgt.z + dz], q: [tgt.x, tgt.y, tgt.z], f });
    const sideC = v3(-14, -11.5, -20.5);
    const k = [
      { t: 0, p: [-140, 170, 200], q: [0, -8, -14], f: 25 },
      { t: 2.6, p: [-170, 110, 190], q: [0, -8, -15], f: 25 },
      { t: 4.8, ...side(sideC, 262, 21, 25, 30) },
      { t: 5.6, p: [-200, 90, 190], q: [0, -8, -15], f: 25 },
      { t: 8.2, ...side(sideC, 258, 21, 18, 40) },
      { t: 11.8, ...side(sideC, 258, 20, 10, 30) },
      { t: 12.8, ...side(sideC, 262, 19, 0, 0) },
      { t: 18.8, ...side(sideC, 262, 19, 0, 0) },
      { t: 19.8, p: [-170, 120, 190], q: [0, -8, -15], f: 25 },
      { t: 22.4, p: [-200, 80, 160], q: [-4, -9, -15], f: 25 },
      { t: 24.2, ...side(loopMid.clone().add(v3(0, -3.5, 0)), 170, 16, 18, 40) },
      { t: 26.6, ...side(loopMid.clone().add(v3(0, -3.5, 0)), 160, 16, 6, 22) },
      { t: 27.4, ...side(sideC.clone().add(v3(0, 1.0, 0)), 262, 19, 0, 0) },
      { t: 37.9, ...side(sideC.clone().add(v3(0, 1.0, 0)), 262, 19, 0, 0) },
      { t: 39.2, p: [-210, 100, 190], q: [0, -9, -15], f: 25 },
      { t: 43.8, p: [-260, 60, 130], q: [-4, -9, -15], f: 23 },
      { t: 46.0, ...side(sideC, 262, 19, 0, 0) },
      { t: 54, ...side(sideC, 262, 19, 0, 0) },
    ];
    this._keys = k; return k;
  }

  /** seating transform: radial scale about the arch centre in the horizontal plane (u = 1: ~1.6 mm labial at the front) */
  seatM(u) { const c = v3(0, this.A.Ya, -26), s = 1 + 0.06 * u; return new THREE.Matrix4().makeTranslation(c.x, c.y, c.z).multiply(new THREE.Matrix4().makeScale(s, 1, s)).multiply(new THREE.Matrix4().makeTranslation(-c.x, -c.y, -c.z)); }

  // =================================================================================================================
  renderFrame(i) { this.renderTime(i / FPS); }
  renderTime(t) {
    const x = this.ctx; this._t = t; x.clearRect(0, 0, W, H); x.drawImage(this.bgC, 0, 0, W, H);
    this.renderScene(t); x.drawImage(this.renderer.domElement, 0, 0, W, H);
    this.overlays(t);
    this.typography(t);
    if (t < OUTRO_T0 + 0.9) drawTopCaption(x, 1 - smooth((t - OUTRO_T0) / 0.9), W);
    if (t >= OUTRO_T0) {
      const u = t - OUTRO_T0; drawOutro(x, u);
      const a = smooth((u - 1.45) / 0.5);
      if (a > 0.01) { x.save(); x.globalAlpha = a; x.fillStyle = '#ffffff'; x.font = `600 40px ${F}`; x.textAlign = 'center'; x.textBaseline = 'middle'; if ('letterSpacing' in x) x.letterSpacing = '6px'; x.fillText(HANDLE, W / 2 + 3, H * 0.455 + 300);
        if (COAUTHOR) { x.font = `500 30px ${F}`; x.fillText(COAUTHOR, W / 2, H * 0.455 + 360); } x.restore(); }
    }
  }
  grab(mime = 'image/jpeg', q = 0.95) { return this.out.toDataURL(mime, q); }

  renderScene(t) {
    const P = this.applyPose(t);
    // segments: dissolve in one by one (S04); loops after them
    const segA = { L: SEG.left, R: SEG.right };
    for (const k of ['L', 'R']) { const a = t < SEG.back[0] ? 0 : smooth((t - segA[k][0]) / (segA[k][1] - segA[k][0])); const m = this.segs[k]; m.visible = a > 0.01; m.material.opacity = a; m.material.transparent = a < 0.999; m.material.depthWrite = a > 0.5; }
    // TMA archwire: one piece, seated from labial into the slots / auxiliary tubes (fade + 1.6 mm radial approach)
    const st = this.st = this.loopState(t), ui = clamp01((t - SEG.tma[0]) / (SEG.tma[1] - SEG.tma[0])), la = smooth(ui / 0.45), seat = this.seatM(1 - easeInOut(ui));
    // clinical order: both ends already in the 36 / 46 auxiliary tubes (closed lumens: never entered from labial), the
    // anterior part pressed into the slots -> the labial offset of the loop parts tapers to 0 toward the tubes
    this.seatU = 1 - easeInOut(ui);
    for (const k of ['L', 'R']) { this.devAt(k, P); this.updateLoop(k, st, la); }
    this.tmaA.visible = la > 0.01; this.tmaMat.opacity = la; this.tmaMat.transparent = la < 0.999; this.tmaMat.depthWrite = la > 0.5; this.tmaA.matrix.copy(seat); this.tmaA.matrixWorldNeedsUpdate = true;
    // elastomeric ligatures after the wire is seated, one by one
    this.ligs.forEach((l, i) => { const a = smooth((t - SEG.lig[0] - i * (SEG.lig[1] - SEG.lig[0] - 0.2) / this.ligs.length) / 0.2); l.visible = a > 0.01; l.material.opacity = 0.92 * a; });
    // bone: translucent from S01, faded while the force diagrams need the roots
    // static schematic bone is hidden during the time-lapse (S06-S07): bone remodelling is not modelled
    const ba = 0.5 * Math.min(smooth((t - 0.6) / 1.0), 1 - 0.55 * win(t, 12.4, 19.0, 0.5, 0.6) - 0.55 * win(t, 30.4, 38.0, 0.5, 0.6), 1 - smooth((t - CLO.p[0] + 0.6) / 0.6));
    this.A.bone.material.opacity = ba; this.A.bone.visible = ba > 0.01;
    // ghosts: initial position (S02 red-tinted, S03 replay, S06-S07 neutral)
    const gR = 0.26 * Math.max(win(t, UNC.move[0], SC.s2[1], 0.5, 0.4), win(t, WHY.tip[0], SC.s4[0], 0.4, 0.5));
    const gN = 0.24 * win(t, CLO.p[0] - 0.2, OUTRO_T0 + 0.6, 0.6, 0.6) + 0.12 * win(t, SUP.ghost[0], OUTRO_T0 + 0.6, 0.6, 0.6);
    this.ghostRed.opacity = gR; this.ghostMat.opacity = gN;
    const gm = gR > gN ? this.ghostRed : this.ghostMat; for (const m of this.ghosts.children) { m.material = gm; m.visible = Math.max(gR, gN) > 0.01; }
    const C = this.cam, k = this.debugCam || camAt(this.keys(), t);
    if (this.debugCam?.noBone) this.A.bone.visible = false;
    C.position.set(...k.p); C.lookAt(...k.q); C.fov = k.f; C.updateProjectionMatrix(); C.updateMatrixWorld();
    this.renderer.render(this.scene, C);
  }

  // =================================================================================================================
  //  OVERLAYS (2D, projected from the 3D scene)
  // =================================================================================================================
  pj(p) { return project(this.cam, p, W, H); }
  dirPx(p, d) { const a = this.pj(p), b = this.pj(p.clone().add(d)); return { x: b.x - a.x, y: b.y - a.y }; }
  /** world point of a local point of unit k at the current pose */
  inUnit(k, p) { return p.clone().applyMatrix4(this.P[k]); }
  label(s, p, { a = 1, color = '#fff', px = 30, w = 700, align = 'center', dy = 0, dx = 0, bg = false } = {}) {
    if (a <= 0.01) return; const x = this.ctx; x.save(); x.globalAlpha = a; x.font = `${w} ${px}px ${F}`; x.textAlign = align; x.textBaseline = 'middle'; if ('letterSpacing' in x) x.letterSpacing = '2px';
    if (bg) { const m = x.measureText(s).width; x.fillStyle = 'rgba(4,10,22,0.62)'; const ox = align === 'center' ? -m / 2 : align === 'right' ? -m : 0; x.fillRect(p.x + dx + ox - 12, p.y + dy - px * 0.75, m + 24, px * 1.5); }
    x.shadowColor = 'rgba(0,0,0,0.9)'; x.shadowBlur = 10; x.fillStyle = color; x.fillText(s, p.x + dx, p.y + dy); x.restore();
  }
  dash(a, b, { color = 'rgba(255,255,255,0.85)', w = 3, al = 1, d = [14, 10] } = {}) { if (al <= 0.01) return; const x = this.ctx; x.save(); x.globalAlpha = al; x.strokeStyle = color; x.lineWidth = w; x.setLineDash(d); x.beginPath(); x.moveTo(a.x, a.y); x.lineTo(b.x, b.y); x.stroke(); x.restore(); }
  crMark(p, a, txt = 'CR') {
    if (a <= 0.01) return; const x = this.ctx, q = this.pj(p); x.save(); x.globalAlpha = a; x.shadowColor = INK.gold; x.shadowBlur = 14;
    x.strokeStyle = INK.gold; x.lineWidth = 4; x.beginPath(); x.arc(q.x, q.y, 15, 0, 7); x.stroke(); x.fillStyle = INK.gold; x.beginPath(); x.arc(q.x, q.y, 15, 0, Math.PI / 2); x.lineTo(q.x, q.y); x.fill();
    x.beginPath(); x.arc(q.x, q.y, 15, Math.PI, 1.5 * Math.PI); x.lineTo(q.x, q.y); x.fill(); x.restore();
    this.label(txt, q, { a, color: INK.gold, px: 26, dx: 0, dy: 38 });
  }
  /** moment arc at world c for a mech-frame moment Mm (+ = from mech +x to mech +y), side k */
  momentW(k, c, Mm, r, color, a) {
    const D = this.dev[k], q0 = D.at(0), e1 = q0.t.clone().negate(), e2 = v3(0, -1, 0);
    const s1 = this.dirPx(c, e1), s2 = this.dirPx(c, e2), crs = s1.x * s2.y - s1.y * s2.x, sg = Math.sign(Mm) * Math.sign(crs);
    const p = this.pj(c); momentArc(this.ctx, p, r, sg > 0 ? -Math.PI * 0.95 : -Math.PI * 0.05, sg * Math.PI * 1.25, { color, width: 8, alpha: a, headSize: 26 });
  }
  incisalLine(a, { color = 'rgba(255,255,255,0.9)', label = 'INITIAL INCISAL LEVEL' } = {}) {
    if (a <= 0.01) return; const e = this.edge[41], p = this.pj(v3(e.x, this.yEdge0, e.z)), q = this.pj(v3(e.x, this.yEdge0, e.z - 50));
    const L = { x: 40, y: p.y + (q.y - p.y) * (40 - p.x) / (q.x - p.x || 1) }, R = { x: W - 40, y: p.y + (q.y - p.y) * (W - 40 - p.x) / (q.x - p.x || 1) };
    this.dash(L, R, { color, w: 3, al: a, d: [18, 12] }); this.label(label, { x: W - 60, y: R.y - 30 }, { a, px: 24, w: 600, align: 'right', color });
  }
  edgeNow() { return this.edge[41].clone().applyMatrix4(this.P.A); }

  overlays(t) {
    const x = this.ctx, A = this.A;
    // S01: extraction spaces and the leveled curve of Spee
    { const a = win(t, 1.0, 3.2, 0.3, 0.3);
      if (a > 0.01) for (const [k, sg, lbl] of [['L', 1, '34'], ['R', -1, '44']]) { const S = sg * (Math.abs(A.S0[sg > 0 ? 33 : 43]) + A.w(33) / 2 + this.spec.residual_space_mm / 2), p = A.pt(S); p.y = 1.2; const q = this.pj(p); this.label(`${lbl} · SPACE`, q, { a, px: 30, dy: -46, color: '#fff', bg: true }); x.save(); x.globalAlpha = a; x.fillStyle = INK.tq; x.beginPath(); x.arc(q.x, q.y, 7, 0, 7); x.fill(); x.restore(); }
      const b = win(t, 3.4, 5.0, 0.35, 0.25); if (b > 0.01) { this.incisalLine(b); this.label('CURVE OF SPEE · LEVELED', { x: W / 2, y: this.pj(v3(-20, 0, -20)).y + 60 }, { a: b, px: 26, w: 600, color: INK.sub }); }
    }
    // S02: schematic closing force without counter-moment, tipping, incisal extrusion
    if (t > UNC.forces[0] && t < SC.s2[1]) {
      const a = win(t, UNC.forces[0], SC.s2[1], 0.35, 0.3), len = 120 * a;
      for (const k of ['L', 'R']) {
        const c = this.inUnit('A', A.att[k === 'L' ? 33 : 43].slot), m = this.inUnit(k, A.att[k === 'L' ? 36 : 46].main), tD = A.att[k === 'L' ? 33 : 43].t;
        arrow(x, this.pj(c), this.dirPx(c, tD), len, { color: INK.red, width: 9, alpha: a, headSize: 28 });
        arrow(x, this.pj(m), this.dirPx(m, this.mes[k]), len, { color: INK.red, width: 9, alpha: a, headSize: 28 });
      }
      this.incisalLine(win(t, 8.0, SC.s2[1], 0.4, 0.3));
      const b = win(t, 8.3, SC.s2[1], 0.4, 0.3), e = this.edgeNow();
      if (b > 0.01) { const p0 = this.pj(v3(e.x, this.yEdge0, e.z)), p1 = this.pj(e); arrow(x, { x: p1.x + 34, y: p0.y }, { x: 0, y: -1 }, Math.max(0, (p0.y - p1.y)), { color: INK.red, width: 7, alpha: b, headSize: 18 }); }
    }
    // S03: line of force, CR, lever arm, moment, incisal change
    if (t > WHY.line[0] - 0.1 && t < SC.s4[0]) {
      const aL = win(t, WHY.line[0], SC.s4[0], 0.4, 0.4), c = this.inUnit('A', A.att[43].slot), dD = A.att[43].t.clone().transformDirection(this.P.A);
      const pc = this.pj(c), d = this.dirPx(c, dD), dl = Math.hypot(d.x, d.y);
      this.dash({ x: pc.x - d.x / dl * 900, y: pc.y - d.y / dl * 900 }, { x: pc.x + d.x / dl * 900, y: pc.y + d.y / dl * 900 }, { color: 'rgba(232,87,74,0.75)', w: 3, al: aL });
      arrow(x, pc, d, 150, { color: INK.red, width: 10, alpha: aL, headSize: 30 });
      const crW = this.inUnit('A', this.CR.A), aC = win(t, WHY.cr[0], SC.s4[0], 0.4, 0.4); this.crMark(crW, aC, 'CR 33–43');
      const aD = win(t, WHY.arm[0], SC.s4[0], 0.4, 0.4), pcr = this.pj(crW);
      if (aD > 0.01) { // perpendicular from CR to the line of force
        const ux = d.x / dl, uy = d.y / dl, k = (pcr.x - pc.x) * ux + (pcr.y - pc.y) * uy, foot = { x: pc.x + ux * k, y: pc.y + uy * k };
        this.dash(pcr, foot, { color: INK.white, w: 3, al: aD, d: [6, 8] }); this.label('d', { x: (pcr.x + foot.x) / 2 + 26, y: (pcr.y + foot.y) / 2 }, { a: aD, px: 36, w: 800 });
      }
      const aM = win(t, WHY.mom[0], SC.s4[0], 0.4, 0.4);
      if (aM > 0.01) { const r = { x: pc.x - pcr.x, y: pc.y - pcr.y }, crs = r.x * d.y - r.y * d.x, sg = Math.sign(crs); momentArc(x, pcr, 92, sg > 0 ? -Math.PI * 0.9 : -Math.PI * 0.1, sg * Math.PI * 1.2, { color: INK.red, width: 8, alpha: aM, headSize: 26 }); this.label('M = F × d', { x: pcr.x, y: pcr.y + 140 }, { a: aM, px: 32, w: 700, color: INK.red }); }
      const aE = win(t, WHY.tip[0], SC.s4[0], 0.4, 0.4); this.incisalLine(aE);
      if (aE > 0.01) { const e = this.edgeNow(), p0 = this.pj(v3(e.x, this.yEdge0, e.z)), p1 = this.pj(e); if (p0.y - p1.y > 2) arrow(x, { x: p1.x + 34, y: p0.y }, { x: 0, y: -1 }, p0.y - p1.y, { color: INK.red, width: 7, alpha: aE, headSize: 18 }); }
    }
    // S04 (V2.1): real fixation points = distal edge of the 43 bracket (alpha exit) and mesial entrance of the 46 auxiliary
    // tube (beta exit). The "=" marks the TRUE midpoint between them. In the neutral position the loop centre lies half an
    // activation toward alpha (by design): it is centred only once activated (marks repeated at the end of the pull, S05).
    { const a = win(t, SEG.close[0] + 0.4, SEG.close[1], 0.4, 0.3);
      if (a > 0.01 && this.st) this.centreDims(a, 'neutral');
      const b = win(t, ACT.pull[1] - 0.2, ACT.forces[0] + 0.2, 0.3, 0.3);
      if (b > 0.01 && this.st) this.centreDims(b, 'activated');
      if (a > 0.01) this.label('H 7 · W 10 mm · DEMONSTRATION GEOMETRY', { x: W / 2, y: 1560 }, { a: a * 0.9, px: 24, w: 600, color: INK.sub }); }
    // S05 (V2.1): neutral -> activated: Fx = 0 in neutral, residual moments of the symmetric preactivation (unequal: the
    // neutral loop is off-centre toward alpha); they grow continuously into M-alpha / M-beta during the pull (solved state)
    if (t > ACT.neutral[0] && t < ACT.moments[1]) this.residualMoments(t);
    // S05: force system (right side, buccal view)
    if (t > ACT.forces[0] && t < SC.s6[0] + 0.1) this.forceSystem(t, win(t, ACT.forces[0], SC.s6[0], 0.4, 0.35));
    // S06: closure — forces shrink, M/F trend
    if (t > CLO.p[0] - 0.4 && t < SC.s7[0]) this.closureOverlay(t, win(t, CLO.p[0] - 0.4, SC.s7[0], 0.4, 0.35));
    // S07: superimposition — incisal line, space closed
    if (t > SUP.line[0]) { const a = win(t, SUP.line[0], OUTRO_T0 + 0.5, 0.5, 0.5); this.incisalLine(a, { color: INK.tq, label: 'INCISAL LEVEL · CONTROLLED (MODEL)' }); }
    this.badges(t);
  }

  /** equal-distance marks between the real fixation points (alpha / beta exits) and the loop centre */
  centreDims(a, mode) {
    const f = this.st.f, wp = this.warp('R'), T = this.T, q = f(T.mid);
    const pa = this.pj(wp(-this.A.CTL / 2, 0, 0).p), pb = this.pj(wp(-this.dev.R.ibd + this.A.TL / 2, this.dyB, 0).p);
    const pc = this.pj(wp(this.exitMid, 0, 0).p), pl = this.pj(wp(q.x, q.y, 0).p), y0 = Math.min(pa.y, pb.y) - 70;
    this.dash({ x: pa.x, y: y0 }, { x: pb.x, y: y0 }, { color: INK.tq, w: 4, al: a, d: [] });
    for (const p of [pa, pc, pb]) this.dash({ x: p.x, y: y0 - 16 }, { x: p.x, y: y0 + 16 }, { color: INK.tq, w: 4, al: a, d: [] });
    this.label('=', { x: (pa.x + pc.x) / 2, y: y0 - 34 }, { a, px: 44, w: 800, color: INK.tq }); this.label('=', { x: (pc.x + pb.x) / 2, y: y0 - 34 }, { a, px: 44, w: 800, color: INK.tq });
    this.label('43 BRACKET · α', { x: pa.x, y: pa.y + 70 }, { a, px: 22, w: 600 }); this.label('46 AUX TUBE · β', { x: pb.x, y: pb.y + 70 }, { a, px: 22, w: 600 });
    // loop centre: white marker from the loop's apical bar up to the dimension line
    const x = this.ctx; this.dash({ x: pl.x, y: pl.y }, { x: pl.x, y: y0 + 6 }, { color: 'rgba(255,255,255,0.85)', w: 3, al: a, d: [6, 7] });
    x.save(); x.globalAlpha = a; x.fillStyle = '#fff'; x.beginPath(); x.moveTo(pl.x, y0 + 4); x.lineTo(pl.x - 11, y0 + 24); x.lineTo(pl.x + 11, y0 + 24); x.closePath(); x.fill(); x.restore();
    if (mode === 'neutral') { this.label('LOOP CENTRE · NEUTRAL', { x: pl.x, y: y0 + 52 }, { a, px: 20, w: 700 });
      this.label('NEUTRAL: ½ ACTIVATION TOWARD α · CENTERED WHEN ACTIVATED', { x: W / 2, y: 1610 }, { a: a * 0.95, px: 21, w: 700, color: INK.tq }); }
    else this.label('CENTERED BETWEEN α AND β · ACTIVATED', { x: W / 2, y: y0 - 90 }, { a, px: 22, w: 700, color: INK.tq });
  }
  /** neutral -> activated moments at alpha / beta (amber), radius by |M| relative to the activated state */
  residualMoments(t) {
    const st = this.st; if (!st || !['neutral', 'activate', 'loaded'].includes(st.phase)) return;
    const k = 'R', wp = this.warp(k), ca = wp(0, 0, 0).p, mo = wp(-this.dev[k].ibd, this.dyB, 0).p, s = st.sol;
    const MxA = Math.max(Math.abs(this.cAct.alpha.M), Math.abs(this.cAct.beta.M));
    const a = win(t, ACT.neutral[0] + 0.2, ACT.moments[0] + 0.5, 0.4, 0.5) * 0.9;
    if (a <= 0.01) return;
    this.momentW(k, ca, s.alpha.M, 30 + 40 * Math.abs(s.alpha.M) / MxA, INK.amber, a); this.momentW(k, mo, s.beta.M, 30 + 40 * Math.abs(s.beta.M) / MxA, INK.amber, a);
    const n = win(t, ACT.neutral[0] + 0.2, ACT.pull[0] + 0.3, 0.3, 0.3);
    if (n > 0.01) { this.label('RESIDUAL MOMENTS · SYMMETRIC PREACTIVATION', { x: W / 2, y: 1610 }, { a: n, px: 22, w: 700, color: INK.amber });
      this.label('LOOP OFF-CENTRE IN NEUTRAL → Mα > Mβ', { x: W / 2, y: 1652 }, { a: n * 0.9, px: 20, w: 600, color: INK.sub }); }
  }

  forceSystem(t, a) {
    const x = this.ctx, st = this.st; if (!st) return;
    const s = st.sol, Fx = Math.abs(s.alpha.Fx), k = 'R', wp = this.warp(k), ca = wp(0, 0, 0).p, mo = wp(-this.dev[k].ibd, this.dyB, 0).p;
    const L0 = 150 * clamp01(Fx / Math.abs(this.cAct.alpha.Fx));
    const mesial = this.dev[k].at(0).t.clone().negate();
    const aF = a * smooth((t - ACT.forces[0]) / 0.5);
    arrow(x, this.pj(ca), this.dirPx(ca, mesial.clone().negate()), L0 * aF, { color: INK.tq, width: 10, alpha: aF, headSize: 30 });
    arrow(x, this.pj(mo), this.dirPx(mo, mesial), L0 * aF, { color: INK.tq, width: 10, alpha: aF, headSize: 30 });
    this.label('F', { x: this.pj(ca).x - 90, y: this.pj(ca).y + 46 }, { a: aF, px: 30, w: 800, color: INK.tq });
    this.label('F', { x: this.pj(mo).x + 90, y: this.pj(mo).y + 46 }, { a: aF, px: 30, w: 800, color: INK.tq });
    const aM = a * smooth((t - ACT.moments[0]) / 0.5), Mx = Math.max(Math.abs(s.alpha.M), Math.abs(s.beta.M)) || 1;
    if (aM > 0.01) {
      this.momentW(k, ca, s.alpha.M, 70 * (0.6 + 0.4 * Math.abs(s.alpha.M) / Mx), INK.amber, aM); this.momentW(k, mo, s.beta.M, 70 * (0.6 + 0.4 * Math.abs(s.beta.M) / Mx), INK.amber, aM);
      this.label('Mα', { x: this.pj(ca).x, y: this.pj(ca).y - 110 }, { a: aM, px: 34, w: 800, color: INK.amber }); this.label('Mβ', { x: this.pj(mo).x, y: this.pj(mo).y - 110 }, { a: aM, px: 34, w: 800, color: INK.amber });
    }
    const aC = a * smooth((t - ACT.cr[0]) / 0.5);
    if (aC > 0.01) { const cA = this.inUnit('A', this.CR.A), cB = this.inUnit(k, this.CR.R); this.crMark(cA, aC, 'CR 33–43'); this.crMark(cB, aC, 'CR 45–47');
      for (const [c, p] of [[cA, ca], [cB, mo]]) { const q = this.pj(c), r = this.pj(v3(c.x, p.y, c.z)); this.dash(q, r, { color: INK.white, w: 3, al: aC * 0.9, d: [6, 8] }); this.label('d', { x: q.x + 24, y: (q.y + r.y) / 2 }, { a: aC, px: 30, w: 800 }); } }
    if (t >= ACT.mf[0] && t < ACT.vert[0] + 0.3) this.mfGauge(win(t, ACT.mf[0], ACT.vert[0] + 0.3, 0.4, 0.3), s);
    if (t >= ACT.vert[0] - 0.1) this.vertPanel(win(t, ACT.vert[0], SC.s6[0], 0.4, 0.35));
  }
  /** M/F relative to the schematic d (aux line -> CR), qualitative scale */
  mfGauge(a, s) {
    if (a <= 0.01) return; const x = this.ctx, Ya = this.A.Ya;
    const dA = Math.abs(Ya - this.inUnit('A', this.CR.A).y), dB = Math.abs(Ya - this.dyB - this.inUnit('R', this.CR.R).y);
    const rA = Math.abs(s.alpha.M / s.alpha.Fx) / dA, rB = Math.abs(s.beta.M / s.beta.Fx) / dB, X0 = 120, X1 = W - 120, Y = 1500;
    const pos = (r) => X0 + (X1 - X0) * clamp01(0.5 + 0.5 * Math.log2(r) / 1.0);
    x.save(); x.globalAlpha = a;
    const zone = (r0, r1, col, txt) => { const p0 = pos(r0), p1 = pos(r1); x.fillStyle = col; x.fillRect(p0, Y - 9, p1 - p0, 18); this.label(txt, { x: (p0 + p1) / 2, y: Y + 46 }, { a, px: 21, w: 700, color: '#fff' }); };
    zone(0.5, 0.85, 'rgba(232,87,74,0.55)', 'CONTROLLED TIPPING'); zone(0.85, 1.18, 'rgba(45,226,208,0.75)', 'TRANSLATION'); zone(1.18, 2.0, 'rgba(255,178,62,0.55)', 'ROOT MOVEMENT');
    for (const [r, lbl, dy] of [[rA, 'α', -1], [rB, 'β', 1]]) { const p = pos(r); x.fillStyle = '#fff'; x.beginPath(); x.moveTo(p, Y - 14); x.lineTo(p - 11, Y - 34); x.lineTo(p + 11, Y - 34); x.closePath(); x.fill(); this.label(lbl, { x: p + 22 * dy, y: Y - 46 }, { a, px: 26, w: 800 }); }
    x.restore();
    this.label('M/F  vs  d', { x: W / 2, y: Y - 92 }, { a, px: 34, w: 800, color: INK.amber });
    this.label('MODEL TREND · SCHEMATIC CR · NO VALUES', { x: W / 2, y: Y + 92 }, { a: a * 0.85, px: 20, w: 600, color: INK.sub });
  }
  /** vertical control: centered vs loop closer to the anterior segment (same model, computed signs) */
  vertPanel(a) {
    if (a <= 0.01) return; const x = this.ctx;
    x.save(); x.globalAlpha = 0.86 * a; x.fillStyle = '#030914'; x.fillRect(0, 300, W, 1200); x.restore();   // veil: the panels are read on their own
    const verdict = (sol) => { const vr = sol.alpha.Fy / Math.abs(sol.alpha.Fx); return Math.abs(vr) < 0.1 ? ['Mα ≈ Mβ → SMALL Fv', INK.tq] : vr < 0 ? ['Mα > Mβ → INCISOR EXTRUSION', INK.red] : ['Mα < Mβ → INCISOR INTRUSION · MOLAR EXTRUSION', INK.red]; };
    const panel = (sol, f, cx, cy, title, sa0) => { const [vtxt, vcol] = verdict(sol);
      const sc = 13, T = this.T, ox = cx - this.exitMid * sc, P = (px, py) => ({ x: ox + px * sc, y: cy + py * sc });   // mech x mesial = right, y gingival = down
      x.save(); x.globalAlpha = a; x.fillStyle = 'rgba(4,10,22,0.66)'; x.fillRect(cx - 250, cy - 120, 500, 330);
      x.strokeStyle = '#d7dde6'; x.lineWidth = 4; x.beginPath(); for (let s = sa0; s <= this.cutS; s += 0.2) { const q = f(s), p = P(q.x, q.y); s > sa0 ? x.lineTo(p.x, p.y) : x.moveTo(p.x, p.y); } x.stroke();
      x.fillStyle = '#8fa3bb'; { const p = P(0, 0); x.fillRect(p.x - 21, p.y - 9, 42, 18); const q = P(-this.ibd0, this.dyB); x.fillRect(q.x - 26, q.y - 9, 52, 18); }
      x.restore();
      const Mx = Math.max(Math.abs(sol.alpha.M), Math.abs(sol.beta.M)), pa = P(0, 0), pb = P(-this.ibd0, this.dyB);
      for (const [p, M] of [[pa, sol.alpha.M], [pb, sol.beta.M]]) { const r = 22 + 30 * Math.abs(M) / Mx, sg = Math.sign(M); momentArc(x, p, r, sg > 0 ? -Math.PI * 0.95 : -Math.PI * 0.05, sg * Math.PI * 1.2, { color: INK.amber, width: 6, alpha: a, headSize: 18 }); }
      const vr = sol.alpha.Fy / Math.abs(sol.alpha.Fx);   // mech y gingival: + intrusive on the anterior, - extrusive
      if (Math.abs(vr) > 0.1) { arrow(x, { x: pa.x, y: pa.y - 8 }, { x: 0, y: Math.sign(vr) }, 70 * Math.min(1, Math.abs(vr) / 0.35), { color: INK.red, width: 7, alpha: a, headSize: 20 }); arrow(x, { x: pb.x, y: pb.y + 8 }, { x: 0, y: -Math.sign(vr) }, 70 * Math.min(1, Math.abs(vr) / 0.35), { color: INK.red, width: 7, alpha: a, headSize: 20 }); }
      this.label(title, { x: cx, y: cy - 88 }, { a, px: 24, w: 800 }); this.label(vtxt, { x: cx, y: cy + 176 }, { a, px: 22, w: 700, color: vcol });
    };
    panel(this.cAct, this.centShape, W / 2, 640, 'CENTERED BETWEEN α AND β', this.sa);
    panel(this.cShift, this.shiftShape, W / 2, 1050, 'LOOP 2 mm CLOSER TO ANTERIOR', this.shiftSa);
    this.label('ΣFv = 0 · ΣM = 0 — WHOLE APPLIANCE', { x: W / 2, y: 1350 }, { a, px: 26, w: 700 });
    this.label('EACH SEGMENT: Fv ≠ 0 UNLESS THE MOMENTS BALANCE', { x: W / 2, y: 1395 }, { a, px: 26, w: 700, color: INK.tq });
    this.label('ANTERIOR ← → POSTERIOR AS SEEN FROM THE RIGHT', { x: W / 2, y: 1440 }, { a: a * 0.8, px: 18, w: 600, color: INK.sub });
  }
  closureOverlay(t, a) {
    const st = this.st; if (!st || st.phase !== 'closure' && t >= CLO.p[0]) return; const s = st.sol, x = this.ctx;
    for (const k of ['L', 'R']) {
      const wp = this.warp(k), ca = wp(0, 0, 0).p, mo = wp(-this.dev[k].ibd, this.dyB, 0).p, mesial = this.dev[k].at(0).t.clone().negate(), L0 = 110 * clamp01(Math.abs(s.alpha.Fx) / Math.abs(this.cAct.alpha.Fx));
      arrow(x, this.pj(ca), this.dirPx(ca, mesial.clone().negate()), L0, { color: INK.tq, width: 8, alpha: a, headSize: 24 });
      arrow(x, this.pj(mo), this.dirPx(mo, mesial), L0, { color: INK.tq, width: 8, alpha: a, headSize: 24 });
    }
    this.mfGauge(a * win(t, CLO.p[0], CLO.p[1] + 0.3, 0.4, 0.3), s);
    // root angulation of the teeth next to the space (43 / 45): long axis now (turquoise) vs initial (dashed)
    const aR = a * win(t, CLO.p[0] + 0.6, SC.s7[0], 0.4, 0.35);
    if (aR > 0.01) { for (const [n, k] of [[43, 'A'], [45, 'R']]) { const T = this.A.teeth[n], ends = [v3(), v3(0, T.g.boundingBox.max.y, 0)];
      const w0 = ends.map((p) => this.pj(p.clone().applyMatrix4(T.F.M))), w1 = ends.map((p) => this.pj(p.clone().applyMatrix4(T.F.M).applyMatrix4(this.P[k])));
      this.dash(w0[0], w0[1], { color: 'rgba(255,255,255,0.7)', w: 3, al: aR, d: [8, 8] }); this.dash(w1[0], w1[1], { color: INK.tq, w: 4, al: aR, d: [] }); }
      this.label('LONG AXES 43 · 45 — NOW vs INITIAL', { x: W / 2, y: 1760 }, { a: aR * 0.9, px: 21, w: 600, color: INK.sub }); }
    this.label('LOOP DEACTIVATES · F ↓ · M/F ↑', { x: W / 2, y: 1640 }, { a: a * win(t, CLO.p[0] + 0.5, CLO.p[1], 0.4, 0.3), px: 26, w: 700, color: INK.white });
  }
  badges(t) {
    const B = [
      ['SCHEMATIC · ILLUSTRATIVE · NOT A CLINICAL RECORD', SC.s2[0] + 0.3, SC.s4[0] - 0.1],
      ['PLANAR STATICS MODEL · DIRECTIONS & RATIOS · NO FORCE VALUES · NOT FEM', SC.s5[0] + 0.3, SC.s6[0] - 0.1],
      ['IDEALIZED TIME-LAPSE · TRANSIENT TIPPING UPRIGHTED · NOT A PREDICTION', SC.s6[0] + 0.2, SC.s7[0] - 0.1],
    ];
    for (const [s, a0, a1] of B) { const a = win(t, a0, a1, 0.3, 0.3); if (a > 0.01) this.label(s, { x: W / 2, y: 1850 }, { a: a * 0.85, px: 19, w: 600, color: INK.sub }); }
  }

  // ---------- typography ----------
  text(s, px, y, { w = 800, a = 1, color = '#ffffff', sp = 0, max = 960 } = {}) {
    const x = this.ctx; if (a <= 0.01) return; x.save(); x.globalAlpha = a; x.textAlign = 'center'; x.textBaseline = 'alphabetic';
    const fpx = fitFontPx(x, s, px, (q) => `${w} ${q}px ${F}`, sp, max); x.font = `${w} ${fpx}px ${F}`; if ('letterSpacing' in x) x.letterSpacing = `${sp}px`;
    x.shadowColor = 'rgba(0,0,0,0.85)'; x.shadowBlur = 16; x.fillStyle = color; x.fillText(s, W / 2 + sp / 2, y); x.restore();
  }
  typography(t) {
    for (const [s, t0, t1, st] of TYPE) {
      const a = win(t, t0, t1, 0.25, 0.3); if (a <= 0.01) continue; const rise = (1 - easeOut((t - t0) / 0.35)) * 16, txt = (px, y, o) => this.text(s, px, y + rise, { a, ...o });
      ({
        title: () => txt(70, 360, { sp: 5 }), title_b: () => txt(52, 440, { sp: 4, color: INK.tq }), title_b2: () => txt(44, 436, { sp: 3, color: INK.tq }),
        h: () => txt(54, 350, { sp: 4 }), h_red: () => txt(54, 350, { sp: 4, color: INK.red }), sub_red: () => txt(40, 420, { w: 700, sp: 3, color: '#fff' }), sub_red2: () => txt(40, 478, { w: 700, sp: 3, color: '#fff' }),
        note: () => txt(22, 1790, { w: 600, sp: 2, color: INK.sub }),
        list1: () => txt(42, 350, { sp: 3 }), list2: () => txt(42, 410, { sp: 3, color: '#fff' }), list3: () => txt(42, 470, { sp: 3, color: INK.amber }), list3t: () => txt(42, 470, { sp: 3, color: INK.tq }),
        spec: () => txt(40, 420, { w: 700, sp: 3, color: INK.white }), spec2: () => txt(40, 476, { w: 700, sp: 3, color: INK.tq }),
        tag: () => txt(46, 420, { sp: 6, color: INK.tq }),
      })[st]?.();
    }
  }

  // =================================================================================================================
  //  REPORTS / QA (tools/qa.cjs)
  // =================================================================================================================
  report() {
    const r = (s) => ({ Fx_ant: s.alpha.Fx, Fy_ant: s.alpha.Fy, M_ant: s.alpha.M, Fx_post: s.beta.Fx, Fy_post: s.beta.Fy, M_post: s.beta.M, MF_ant: Math.abs(s.alpha.M / s.alpha.Fx), MF_post: Math.abs(s.beta.M / s.beta.Fx), Ma_over_Mb: Math.abs(s.alpha.M / s.beta.M), Fy_over_Fx: s.alpha.Fy / Math.abs(s.alpha.Fx), sumF: s.sumF, sumM: s.sumM, residual: s.residual });
    return { design: 'V2: single TMA archwire, anterior in main slots 33-43, posterior ends in 36/46 auxiliary tubes, gingival step', ibd: this.ibd0, Ya_alpha: this.A.Ya, slot_plane_anterior: this.A.Ys, slot_plane_posterior: this.A.Yp, step_bend: this.useStep, dyB: this.dyB, clampA: this.A.CTL, clampB: this.A.TL, exitMid: this.exitMid, stepS: this.stepS, sa: this.sa,
      loopMidActivated: this.centShape(this.T.mid).x, bracket_heights_mm: this.A.heights, molar_pad_offsets_mm: this.A.pads,
      neutral: r(this.cIn), activated: r(this.cAct), shifted_anterior_2mm: r(this.cShift), CR: this.CR, d_ant: Math.abs(this.A.Ya - this.CR.A.y), d_post: Math.abs(this.A.Ya - this.dyB - this.CR.R.y) };
  }
  /** geometric QA over the timeline: wire probes vs teeth / brackets / tubes / bone; tooth-vs-tooth at the end */
  qa({ dt = 0.25, from = SC.s4[0], to = SC.s7[1] } = {}) {
    const out = { loops: [], segs: [], teeth: [], attach: [], frames: 0 };
    const solids = () => { const L = []; this.scene.traverse((m) => { if (m.isMesh && m.visible && m.parent !== this.ghosts && !m.name.startsWith('tloop') && !m.name.startsWith('ss_') && !m.name.startsWith('tma_') && !m.name.startsWith('lig_') && m.name !== 'bone') L.push(worldTris(m)); }); return L; };
    for (let t = from; t <= to + 1e-6; t += dt) {
      this.renderTime(t); out.frames++; const S = solids(), boneT = worldTris(this.A.bone);
      const st = this.st;
      if (st && this.loops.R.mesh.visible) for (const k of ['L', 'R']) {
        const wp = this.warp(k), f = st.f, a = this.sec.a * 0.85, b = this.sec.b * 0.85, sg = k === 'R' ? -1 : 1; let n = 0, nb = 0, ns = 0; const hit = [], bh = [];
        for (let s = this.sa; s <= st.s1; s += 0.15) { const q = f(s), nx = -Math.sin(q.h), ny = Math.cos(q.h);
          for (const [u, w] of [[0, 0], [a, 0], [-a, 0], [0, b], [0, -b]]) { const Wp = wp(q.x + u * nx, q.y + u * ny, w), p = Wp.p; for (const T of S) if (inside(T, p)) { n++; if (hit.length < 4) hit.push({ s: +s.toFixed(2), mesh: T.name }); } if (this.A.bone.visible && inside(boneT, p)) { nb++; if (bh.length < 4) bh.push([+s.toFixed(1), +p.y.toFixed(2)]); }
            // soft-tissue proxy (no gingiva model): the wire centre must stay >= 1.0 mm labial of the schematic bone surface
            if (u === 0 && w === 0 && this.A.bone.visible && inside(boneT, p.clone().addScaledVector(Wp.q.n, -1.0))) ns++; } }
        out.loops.push({ t: +t.toFixed(2), side: k, phase: st.phase, inside_solids: n, inside_bone: nb, soft_tissue_lt_1mm: ns, hit, bone_hit: bh });
      }
      for (const [k, m] of [['TMA_A', this.tmaA], ['L', this.segs.L], ['R', this.segs.R]]) { if (!m.visible) continue; const g = m.geometry.attributes.position, M = m.matrixWorld; let n = 0; const hit = []; const q = v3();
        for (let i = 0; i < g.count; i += 7) { q.fromBufferAttribute(g, i).applyMatrix4(M); const c = q.clone(); for (const T of S) if (inside(T, c)) { n++; if (hit.length < 3) hit.push(T.name); } }
        out.segs.push({ t: +t.toFixed(2), seg: k, surface_points_inside: n, hit }); }
    }
    // tooth vs tooth at the end of the closure (contacts may touch, crowns must not interpenetrate deeply)
    this.renderTime(SC.s7[0] + 1);
    const tt = Object.entries(this.A.teeth); for (let i = 0; i < tt.length; i++) for (let j = i + 1; j < tt.length; j++) {
      const [na, A] = tt[i], [nb, B] = tt[j]; const TA = worldTris(A.mesh), TB = worldTris(B.mesh); if (!TA.box.intersectsBox(TB.box)) continue;
      const p = B.mesh.geometry.attributes.position, q = v3(); let n = 0; for (let k = 0; k < p.count; k += 3) { q.fromBufferAttribute(p, k).applyMatrix4(B.mesh.matrixWorld); if (inside(TA, q)) n++; }
      out.teeth.push({ pair: `${na}-${nb}`, vertices_inside: n });
    }
    return out;
  }
}
