// CK WIRE LAB · EP06 — FINISHING BENDS | 5 BENDS — 3 ORDERS. No voice-over, English text only, black background.
//
// Five independent examples on one upper arch (Z-Anatomy specimen 15-25, level ideal arch from tools/prep_arch.py),
// SS 0.019 x 0.025 in archwire, 0.022 in twin brackets, Tweed arch-bending pliers (generic form, jaw width 1.27 mm from
// the author's brief). Why a straight wire left the error: a bracket-position / bonding error (S03 resin pad, S04 bracket
// bonded gingivally, S05 resin wedge, S06 bracket angulated on the crown) or the torsional play of 0.019 x 0.025 in
// 0.022 (S07). The bend makes the wire at that tooth equal to the TARGET slot pose (bend direction = expected movement).
// Evidence level: ILLUSTRATIVE (fabrication kinematics; expected movement interpolated to the target; force and moment
// arrows give DIRECTION only — equilibrium signs, no magnitudes, no centre of resistance, no FEM).
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { BRAND, drawOutro } from '/legacy/ck-biomechanics-3d/ck-core/web/brand.js';
import { drawTopCaption } from '/legacy/ck-biomechanics-3d/ck-core/web/caption.js';
import { fitFontPx } from '/legacy/ck-biomechanics-3d/ck-core/web/kinetic.js';
import { studioEnv } from '/engines/wire-lab/stage.js';
import { wireMaterial } from '/engines/wire-lab/wiremesh.js';
import { loadTweedSTL, TweedSTL } from '/engines/wire-lab/tweed_stl.js';
import { worldTris, inside } from '/engines/wire-lab/qa.js';
import { project, arrow, pxPerMm } from '/engines/wire-lab/overlay.js';
import { Arch, TEETH, WIRE, SLOT, SEAT, brW } from './arch.js';
import { offsets, samples, frameAt, designFour, designTwist, engaged, slotOnArch, blend, Wire3, PLAY_TH, PLAY_V, EDGE_R, W_JAW, at as offAt } from './wire6.js';
import { FPS, DURATION, OUTRO_T0, HOOK, INSTR, FINALE, PH, LOAD, SCENES, sceneAt, KINK, kinkTimes, TW, TW_IN, TW_MOVE, TW_OUT, HOOK_SLOTS, CHIPS, TYPE, GRIP, RELEVEL, win, clamp01, smooth, easeInOut, easeOut, lerp } from './timeline.js';

const W = BRAND.width, H = BRAND.height, F = 'Montserrat, sans-serif', D2R = Math.PI / 180;
const INK = { blue: '#4AA3FF', blue2: '#2478C7', orange: '#FF9A3C', green: '#45D483', red: '#E56B52', white: '#ffffff', sub: 'rgba(235,242,255,0.80)' };
const PHI = 10 * D2R, BENCH_U = 4.0, HOVER = 1.5;
const S_A = 0.6, S_B_OFF = 0.6;                        // wire ends: 0.6 mm inside the extended arch curve
const MAL = { inout: 0.6, vert: 0.6, rot: 8 * D2R, tip: -6 * D2R, torque: 6 * D2R };   // DESIGN magnitudes (not on screen)
const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const rotAbout = (p, axis, a) => new THREE.Matrix4().makeTranslation(p.x, p.y, p.z).multiply(new THREE.Matrix4().makeRotationAxis(axis.clone().normalize(), a)).multiply(new THREE.Matrix4().makeTranslation(-p.x, -p.y, -p.z));
const keyed = (keys, t) => { if (t <= keys[0][0]) return keys[0][1]; for (let i = 0; i + 1 < keys.length; i++) { const [a, va] = keys[i], [b, vb] = keys[i + 1]; if (t <= b) return lerp(va, vb, smooth((t - a) / Math.max(1e-6, b - a))); } return keys[keys.length - 1][1]; };

export class Film {
  constructor() { this.out = document.createElement('canvas'); this.out.width = W; this.out.height = H; this.ctx = this.out.getContext('2d'); }

  async init() {
    const R = this.renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, alpha: true });
    R.setSize(W, H, false); R.setPixelRatio(1); R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.1;
    R.outputColorSpace = THREE.SRGBColorSpace; R.localClippingEnabled = true; R.setClearColor(0x000000, 1);
    const pm = new THREE.PMREMGenerator(R); this.env = pm.fromScene(new RoomEnvironment(), 0.035).texture; this.menv = studioEnv(R);
    this.cam = new THREE.PerspectiveCamera(28, W / H, 1, 600);
    const S = this.scene = new THREE.Scene(); this.lights(S);
    const A = this.arch = new Arch(); await A.load(this.env);
    this.mats();
    this.sA = S_A; this.sB = A.sMax - S_B_OFF;
    this.buildTeeth();
    this.buildScenes();
    this.buildWire();
    this.tweedLib = await loadTweedSTL();
    this.buildPliers();
    this.buildShowcase();
    this.buildFinale();
    await Promise.all([document.fonts.load(`800 60px ${F}`), document.fonts.load(`700 30px ${F}`), document.fonts.load('500 28px Inter')]);
  }
  lights(S) {
    S.add(new THREE.HemisphereLight(0xdfe8ff, 0x1a1c22, 0.55));
    const key = new THREE.DirectionalLight(0xffffff, 2.2); key.position.set(30, -40, 120); S.add(key);
    const rim = new THREE.DirectionalLight(0xcfe0ff, 1.2); rim.position.set(-80, 60, -40); S.add(rim);
    const low = new THREE.DirectionalLight(0xffffff, 1.0); low.position.set(0, -140, 30); S.add(low);
  }
  mats() {
    const steel = (c, r) => new THREE.MeshPhysicalMaterial({ color: c, metalness: 1, roughness: r, envMap: this.menv, envMapIntensity: 1.2, clearcoat: 0.2, clearcoatRoughness: 0.3, transparent: true });
    this.M = {
      bracket: steel('#d2d7de', 0.26), bracketBase: steel('#b4bac3', 0.42),
      resin: new THREE.MeshPhysicalMaterial({ color: '#efe4c8', roughness: 0.5, transmission: 0.0, transparent: true, opacity: 0.92, envMap: this.env, envMapIntensity: 0.5 }),
      ligature: new THREE.MeshPhysicalMaterial({ color: '#c9d3df', roughness: 0.55, transparent: true, opacity: 0.9, envMap: this.env, envMapIntensity: 0.5 }),
      wire: wireMaterial(this.menv), wireGhost: new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.22, depthWrite: false }),
      // V2 (author): no gingiva; translucent grey-white alveolar bone, roots visible through it (matte, SCHEMATIC)
      gum: new THREE.MeshPhysicalMaterial({ color: '#e8e5de', emissive: '#4a4844', roughness: 0.85, transparent: true, opacity: 0.3, depthWrite: false, side: THREE.DoubleSide, envMap: this.env, envMapIntensity: 0.35 }),
      ghost: new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.16, depthWrite: false }),
      target: new THREE.MeshBasicMaterial({ color: INK.green, transparent: true, opacity: 0.14, depthWrite: false }),
      targetRim: new THREE.MeshBasicMaterial({ color: INK.green, transparent: true, opacity: 0.85, side: THREE.BackSide, depthWrite: false }),
    };
  }

  // =================================================================================================================
  //  ANATOMY + BRACKETS
  // =================================================================================================================
  buildTeeth() {
    const A = this.arch; this.teeth = {};
    for (const k of TEETH) {
      const g = new THREE.Group(); g.matrixAutoUpdate = false; g.name = `pose ${k}`;
      const mat = A.toothMaterial(k, { transparent: true }), mesh = A.toothMesh(k, mat); g.add(mesh); this.scene.add(g);
      g.updateMatrixWorld(true);
      const B0 = A.idealBracket(k), br = A.bracket(k, this.M, mesh, B0); br.matrixAutoUpdate = false; br.matrix.copy(B0); g.add(br);
      this.teeth[k] = { k, g, mesh, mat, br0: br, B0, special: {} };
    }
    this.gum = A.bone(this.M.gum); this.gum.traverse((o) => { o.renderOrder = 3; }); this.scene.add(this.gum);
    // ghost (original pose) and target (expected position) copies of the active tooth
    this.ghost = new THREE.Mesh(undefined, this.M.ghost); this.ghost.matrixAutoUpdate = false; this.ghost.renderOrder = 5; this.scene.add(this.ghost);
    this.target = new THREE.Group(); this.target.matrixAutoUpdate = false; this.target.renderOrder = 6; this.scene.add(this.target);
    this.targetFill = new THREE.Mesh(undefined, this.M.target); this.targetRim = new THREE.Mesh(undefined, this.M.targetRim); this.targetFill.matrixAutoUpdate = this.targetRim.matrixAutoUpdate = false;
    this.target.add(this.targetFill, this.targetRim);
  }
  /** per-scene malposition D(x) (x = 1 initial, 0 target), special bracket, target slot and bend design */
  buildScenes() {
    const A = this.arch; this.SC = {};
    for (const sc of SCENES) {
      const k = sc.tooth, T = this.teeth[k], tk = A.T[k], f = A.at(tk.sigma), slot = new THREE.Vector3().setFromMatrixPosition(T.B0);
      let mk;
      if (sc.id === 'inout') mk = (x) => new THREE.Matrix4().makeTranslation(...f.n.clone().multiplyScalar(-MAL.inout * x).toArray());        // crown lingual
      if (sc.id === 'vert') mk = (x) => new THREE.Matrix4().makeTranslation(...f.b.clone().multiplyScalar(-MAL.vert * x).toArray());        // extruded (occlusal)
      if (sc.id === 'rot') {                                                                                                                  // mesial edge labial, about the vertical through the long axis at slot height
        const o = new THREE.Vector3(0, 0, 0).applyMatrix4(tk.M), ax = tk.axis, piv = o.clone().addScaledVector(ax, (slot.y - o.y) / ax.y);
        sc.pivot = piv; mk = (x) => rotAbout(piv, f.b, MAL.rot * x);
      }
      if (sc.id === 'tip') { sc.pivot = slot.clone(); mk = (x) => rotAbout(slot, f.n, MAL.tip * x); }                                       // crown tipped distally, about the slot (crown held by the arch)
      if (sc.id === 'torque') { sc.pivot = slot.clone(); mk = (x) => rotAbout(slot, f.t, MAL.torque * x); }                               // crown lingual (insufficient torque), within the play
      const D1 = mk(1), Binit = sc.id === 'torque' ? D1.clone().multiply(T.B0) : T.B0.clone();
      T.g.matrix.copy(D1); T.g.updateMatrixWorld(true);
      const br = A.bracket(k, this.M, T.mesh, Binit, { ref: sc.id === 'torque' ? null : T.br0.userData.thick });
      const L = D1.clone().invert().multiply(Binit); br.matrixAutoUpdate = false; br.matrix.copy(L); br.visible = false; T.g.add(br);
      T.g.matrix.identity(); T.g.updateMatrixWorld(true);
      const q = slotOnArch(A, L, brW(k)), q0 = slotOnArch(A, Binit, brW(k)), sk = q.s, wb = brW(k), lim = { sMin: this.sA, sMax: this.sB };
      let prof = { u: [], v: [], tw: [] }, design;
      if (sc.id === 'inout' || sc.id === 'rot') { design = designFour(sk, wb, q.u, q.mu, 'u', lim); prof.u = design.kinks; }
      if (sc.id === 'vert' || sc.id === 'tip') { const c = sc.id === 'vert' ? q.v + (PLAY_V - 0.002) : q.v; design = designFour(sk, wb, c, q.mv, 'v', lim); prof.v = design.kinks; }
      if (sc.id === 'torque') { design = designTwist(sk, wb, q.th - (PLAY_TH - 0.003)); prof.tw = design.zones; }
      this.SC[sc.id] = { ...sc, mk, D1, br, L, Binit, q, q0, sk, wb, prof, design, f };
    }
  }
  setPose(sc, x) {   // tooth of scene sc at malposition fraction x; others ideal; special bracket of sc visible
    for (const k of TEETH) { const T = this.teeth[k]; T.g.matrix.identity(); T.br0.visible = true; for (const s of SCENES) if (s.tooth === k) this.SC[s.id].br.visible = false; }
    if (!sc) return;
    const T = this.teeth[sc.tooth]; T.g.matrix.copy(sc.mk(x)); T.br0.visible = false; sc.br.visible = true;
    this.scene.updateMatrixWorld(true);
  }
  /** world slot matrices of all visible brackets at the current poses */
  slots(sc) {
    this.scene.updateMatrixWorld(true);
    return TEETH.map((k) => { const T = this.teeth[k], br = sc && sc.tooth === k ? sc.br : T.br0; return { k, ...slotOnArch(this.arch, br.matrixWorld, brW(k)) }; });
  }

  // =================================================================================================================
  //  WIRE
  // =================================================================================================================
  buildWire() {
    this.wire = new Wire3(this.M.wire); this.scene.add(this.wire.mesh);
    this.wireGhost = new Wire3(this.M.wireGhost); this.wireGhost.mesh.renderOrder = 4; this.scene.add(this.wireGhost.mesh);
    this.O0 = offsets({ u: [], v: [], tw: [] }, this.sA, this.sB);
    for (const id in this.SC) {
      const sc = this.SC[id]; sc.Op = offsets(sc.prof, this.sA, this.sB); { const f = this.arch.at(sc.sk); sc.benchT = new THREE.Matrix4().makeTranslation(...f.n.clone().multiplyScalar(BENCH_U).toArray()); }
      if (sc.kind !== 'tw') { const P = { u: [], v: [], tw: [] }; P[sc.kind] = sc.prof[sc.kind].map((k) => ({ ...k, p: k.g === 0 ? 1 : 0 })); sc.Oe0 = offsets(P, this.sA, this.sB); }
    }
  }
  /** profile with each kink / zone at its forming progress at scene-local time u */
  profAt(sc, u) {
    const P = { u: [], v: [], tw: [] };
    if (sc.kind === 'tw') P.tw = sc.prof.tw.map((z, i) => ({ ...z, p: easeInOut((u - TW[i].b0) / (TW[i].b1 - TW[i].b0)) }));
    else { const L = sc.kind === 'u' ? sc.prof.u : sc.prof.v; const K = L.map((k) => { const q = GRIP[k.g]; return { ...k, p: easeInOut((u - q.b0) / (q.b1 - q.b0)) }; }); if (sc.kind === 'u') P.u = K; else P.v = K; }
    return P;
  }
  /** bench kinematics of ONE GRIP: the held segment stays where it is while both free sides are bent; after the release
   *  the wire is turned back (RELEVEL) so that its mesial part lies on the arch line and the finished offset is seen.
   *  Implemented as subtraction of a linear field A(s) = c + m (s - sh) in the bending plane (ILLUSTRATIVE). */
  anchor(sc, u, O) {
    const key = sc.kind, G = sc.design.grips, lin = (X, g) => { const sh = (g.sa + g.sb) / 2, h = 0.3; return { sh, c: offAt(X, sh)[key], m: (offAt(X, sh + h)[key] - offAt(X, sh - h)[key]) / (2 * h) }; };
    const sub = (a, b) => ({ sh: a.sh, c: a.c - b.c, m: a.m - b.m }), mul = (a, k) => ({ sh: a.sh, c: a.c * k, m: a.m * k });
    const q0 = GRIP[0], q1 = GRIP[1], r = (t0) => easeInOut((u - t0) / RELEVEL);
    let A = null;
    if (u < q0.o1) A = lin(O, G[0]);
    else if (u < q0.o1 + RELEVEL) A = mul(lin(sc.Oe0, G[0]), 1 - r(q0.o1));
    else if (u < q1.b0) A = null;
    else if (u < q1.o1) A = sub(lin(O, G[1]), lin(sc.Oe0, G[1]));
    else if (u < q1.o1 + RELEVEL) A = mul(sub(lin(sc.Op, G[1]), lin(sc.Oe0, G[1])), 1 - r(q1.o1));
    if (!A || (Math.abs(A.c) < 1e-12 && Math.abs(A.m) < 1e-12)) return O;
    const X = Float64Array.from(O[key]); for (let i = 0; i < O.n; i++) X[i] -= A.c + A.m * (O.s[i] - A.sh);
    return { ...O, [key]: X };
  }
  shift(O, du) { const n = O.n, X = { s: O.s, n, u: new Float64Array(n), v: O.v, th: O.th }; for (let i = 0; i < n; i++) X.u[i] = O.u[i] + du; return X; }
  /** wire offsets of a scene at local time u (also returns flags) */
  wireState(sc, u) {
    const P = PH;
    if (u < P.remove[0] + 0.15) return { O: this.O0, mode: 'engaged0' };
    if (u < P.mark[0]) return { O: this.shift(this.O0, BENCH_U * easeInOut((u - P.remove[0] - 0.15) / 0.6)), mode: 'remove' };
    if (u < P.show[1]) { const prof = u < P.bend[0] ? { u: [], v: [], tw: [] } : this.profAt(sc, u); let O = offsets(prof, this.sA, this.sB); if (sc.kind !== 'tw' && u >= P.bend[0]) O = this.anchor(sc, u, O);
      // V2: on the bench the wire is moved RIGIDLY (no parallel-curve offset, which would stretch arc lengths and move the
      // bend stations off the beak edges); the switch from the extraction offset is hidden by the cut to the bench
      if (u >= P.bend[0]) return { O, rigid: sc.benchT, mode: 'bench', prof };
      return { O: this.shift(O, BENCH_U), mode: 'bench', prof }; }
    const t0 = P.install[0];
    if (u < t0 + 0.4) return { O: this.shift(sc.Op, lerp(BENCH_U, HOVER, easeInOut((u - t0) / 0.4))), mode: 'approach' };
    const E = engaged(sc.Op, this.slots(sc));
    if (u < t0 + 0.65) return { O: this.shift(blend(sc.Op, E, easeInOut((u - t0 - 0.4) / 0.25)), HOVER), mode: 'morph', E };
    if (u < t0 + 0.95) return { O: this.shift(E, HOVER * (1 - easeInOut((u - t0 - 0.65) / 0.3))), mode: 'insert', E };
    return { O: E, mode: 'engaged', E };
  }

  // =================================================================================================================
  //  PLIERS (Tweed arch-bending, generic form; jaw width 1.27 mm)
  // =================================================================================================================
  buildPliers() {
    this.pl = {
      U: new TweedSTL(this.tweedLib, this.menv, { a: WIRE.d / 2 }),     // first order: jaws close along e_n
      V: new TweedSTL(this.tweedLib, this.menv, { a: WIRE.w / 2 }),     // second order: jaws close along e_b
      A: new TweedSTL(this.tweedLib, this.menv, { a: WIRE.w / 2 }),     // torque: holding plier
      B: new TweedSTL(this.tweedLib, this.menv, { a: WIRE.w / 2 }),     // torque: twisting plier
    };
    for (const p of Object.values(this.pl)) { p.matrixAutoUpdate = false; p.visible = false; this.scene.add(p); p.traverse((o) => { if (o.material) { o.material = o.material.clone(); o.material.transparent = true; } }); }
  }
  /** plier frame (Matrix4) at wire station s: origin on the HELD side of the beak edge (frame of the straight part) */
  plierFrame(S, s, kind, mirror = false, back = EDGE_R + 0.03) {
    // frame of the straight HELD wire, taken `back` mm inside the jaws (V3: middle of the held segment for one-grip
    // offsets — a tangent taken close to a bend is contaminated by the bend start and tilts the plier)
    const f = frameAt(S, s - back), p = f.p.clone().addScaledVector(f.t, back);
    let X = f.t.clone(), Y, Z;
    if (kind === 'u') { Y = f.en.clone(); Z = f.eb.clone().negate(); } else { Y = f.eb.clone(); Z = f.en.clone(); }
    if (mirror) { X.negate(); Y.negate(); }
    return new THREE.Matrix4().makeBasis(X, Y, Z).setPosition(p);
  }
  /** plier poses at scene-local time u: [{key, M, phi, alpha}] */
  plierPoses(sc, u, S) {
    const out = [], away = (M, d) => M.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0, -d));
    const mixM = (A, B, x) => { const pa = v3(), qa = new THREE.Quaternion(), sa = v3(), pb = v3(), qb = new THREE.Quaternion(), sb = v3(); A.decompose(pa, qa, sa); B.decompose(pb, qb, sb); return new THREE.Matrix4().compose(pa.lerp(pb, x), qa.slerp(qb, x), v3(1, 1, 1)); };
    if (u < PH.bend[0] - 0.05 || u > PH.show[0]) return out;
    const stG = (i) => { const q = GRIP[i]; return u < q.c0 + 0.1 ? PHI * (1 - easeInOut((u - q.c0) / 0.1)) : u < q.b1 ? 0 : PHI * easeInOut((u - q.b1) / (q.o1 - q.b1)); };
    if (sc.kind !== 'tw') {   // ONE GRIP per offset: the beaks hold [sa, sb] (edge x = 0 at sb), two grips per scene
      const key = sc.kind === 'u' ? 'U' : 'V', F = sc.design.grips.map((g) => this.plierFrame(S, g.sb, sc.kind, false, (g.sb - g.sa) / 2));
      let M, phi = PHI, alpha = 1;
      if (u < TW_IN[1]) { const x = easeInOut((u - TW_IN[0]) / (TW_IN[1] - TW_IN[0])); M = away(F[0], 12 * (1 - x)); alpha = smooth((u - TW_IN[0] + 0.05) / 0.12); }
      else if (u < TW_MOVE[0]) { M = F[0]; phi = stG(0); }
      else if (u < TW_MOVE[1]) { const x = easeInOut((u - TW_MOVE[0]) / (TW_MOVE[1] - TW_MOVE[0])); M = mixM(away(F[0], 4 * Math.sin(Math.PI * x)), away(F[1], 4 * Math.sin(Math.PI * x)), x); }
      else if (u < TW_OUT[0]) { M = F[1]; phi = stG(1); }
      else { const x = easeInOut((u - TW_OUT[0]) / (TW_OUT[1] - TW_OUT[0])); M = away(F[1], 12 * x); alpha = 1 - smooth((u - TW_OUT[1] + 0.1) / 0.1); }
      out.push({ key, M, phi, alpha });
    } else {
      const Z = sc.prof.tw, FA = Z.map((z) => this.plierFrame(S, z.s0, 'v')), FB = Z.map((z) => this.plierFrame(S, z.s1 + EDGE_R + 0.03, 'v', true));
      const st = (i) => {   // closing / twisting / opening of zone i
        const q = TW[i]; return u < q.c0 + 0.1 ? PHI * (1 - easeInOut((u - q.c0) / 0.1)) : u < q.b1 ? 0 : PHI * easeInOut((u - q.b1) / (q.o1 - q.b1));
      };
      let MA, MB, phi = PHI, alpha = 1;
      if (u < TW_IN[1]) { const x = easeInOut((u - TW_IN[0]) / (TW_IN[1] - TW_IN[0])); MA = away(FA[0], 12 * (1 - x)); MB = away(FB[0], 12 * (1 - x)); alpha = smooth((u - TW_IN[0] + 0.05) / 0.12); phi = PHI; }
      else if (u < TW_MOVE[0]) { MA = FA[0]; MB = FB[0]; phi = st(0); }
      else if (u < TW_MOVE[1]) { const x = easeInOut((u - TW_MOVE[0]) / (TW_MOVE[1] - TW_MOVE[0])); MA = mixM(FA[0], FA[1], x); MB = mixM(FB[0], FB[1], x); phi = PHI; }
      else if (u < TW_OUT[0]) { MA = FA[1]; MB = FB[1]; phi = st(1); }
      else { const x = easeInOut((u - TW_OUT[0]) / (TW_OUT[1] - TW_OUT[0])); MA = away(FA[1], 12 * x); MB = away(FB[1], 12 * x); alpha = 1 - smooth((u - TW_OUT[1] + 0.1) / 0.1); }
      out.push({ key: 'A', M: MA, phi, alpha }, { key: 'B', M: MB, phi, alpha });
    }
    return out;
  }
  applyPliers(poses) {
    for (const p of Object.values(this.pl)) p.visible = false;
    for (const q of poses) { const P = this.pl[q.key]; P.visible = q.alpha > 0.01; P.matrix.copy(q.M); P.setOpen(q.phi); P.traverse((o) => { if (o.material) o.material.opacity = q.alpha; }); }
    this.scene.updateMatrixWorld(true);
  }

  // =================================================================================================================
  //  SHOWCASE (scene 02) and FINALE (scene 08): separate small scenes
  // =================================================================================================================
  buildShowcase() {
    const S = this.show = new THREE.Scene(); this.lights(S);
    this.showWire = new Wire3(this.M.wire); S.add(this.showWire.mesh);
    const pts = []; for (let i = 0; i <= 400; i++) { const s = -10 + i * 0.05; pts.push({ s, p: v3(s, 0, 0), t: v3(1, 0, 0), en: v3(0, 0, 1), eb: v3(0, 1, 0) }); }
    this.showWire.update(pts);
    this.showPl = new TweedSTL(this.tweedLib, this.menv, { a: WIRE.w / 2 }); this.showPl.matrixAutoUpdate = false; S.add(this.showPl);
    // jaws close along e_b (Y = +y), beaks along +z (toward the camera side), hinge axis along the wire
    this.showPl.matrix.makeBasis(v3(1, 0, 0), v3(0, 1, 0), v3(0, 0, 1)).setPosition(0.4, 0, 0);
  }
  buildFinale() {
    const S = this.fin = new THREE.Scene(); this.lights(S); this.finW = [];
    SCENES.forEach((s, j) => {
      const sc = this.SC[s.id], w = new Wire3(this.M.wire), A = this.arch, f = A.at(sc.sk), O = offsets(sc.prof, sc.sk - 7, sc.sk + 7);
      const Sm = samples(A, O), inv = new THREE.Matrix4().makeBasis(f.t, f.b, f.n).setPosition(f.p).invert();
      for (const q of Sm) { q.p.applyMatrix4(inv); q.t.transformDirection(inv); q.en.transformDirection(inv); q.eb.transformDirection(inv); }
      w.update(Sm); const g = new THREE.Group(); g.add(w.mesh); S.add(g); this.finW.push({ g, sc, j });
    });
  }

  // =================================================================================================================
  //  CAMERAS
  // =================================================================================================================
  look(pos, tgt, up) { const c = this.cam; c.position.copy(pos); c.up.copy(up); c.lookAt(tgt); c.updateMatrixWorld(true); c.updateProjectionMatrix(); return c; }
  /** clinic camera of a scene (dir from the target, distance, up) */
  clinicView(sc) {
    const A = this.arch, slot = new THREE.Vector3().setFromMatrixPosition(this.teeth[sc.tooth].B0), mid = A.at(48.3).p;
    if (sc.id === 'inout' || sc.id === 'rot') { const tg = mid.clone().lerp(slot, 0.7).add(v3(0, -3, -7)); return { tg, dir: v3(0, -1, 0.12).normalize(), d: 108, up: v3(0, 0, 1), lift: 6 }; }
    if (sc.id === 'vert') return { tg: mid.clone().lerp(slot, 0.4).add(v3(0, -1.5, 0)), dir: v3(0, -0.12, 1).normalize(), d: 118, up: v3(0, 1, 0), lift: 13 };
    if (sc.id === 'tip') return { tg: slot.clone().add(v3(0, 4, 0)), dir: sc.f.n.clone().multiplyScalar(0.9).add(v3(0.2, -0.05, 0.35)).normalize(), d: 124, up: v3(0, 1, 0), lift: 11 };
    return { tg: slot.clone().add(v3(0, 2.5, -3)), dir: v3(-1, -0.04, 0.08).normalize(), d: 150, up: v3(0, 1, 0), lift: 0 };   // torque: sagittal view from the right
  }
  benchView(sc) {
    const A = this.arch, f = A.at(sc.sk), tg = f.p.clone().addScaledVector(f.n, BENCH_U);
    // V3 (STL plier, real jaw bulk): view the beak tips nearly along the beak axis, offsets in the image plane
    if (sc.kind === 'u') return { tg, dir: f.b.clone().multiplyScalar(-0.93).addScaledVector(f.n, 0.2).addScaledVector(f.t, -0.25).normalize(), d: 74, up: f.n.clone(), lift: 2.5 };
    if (sc.kind === 'v') return { tg, dir: f.n.clone().multiplyScalar(0.93).addScaledVector(f.b, -0.18).addScaledVector(f.t, -0.28).normalize(), d: 74, up: f.b.clone(), lift: 2.5 };
    return { tg: tg.addScaledVector(f.t, 0.6), dir: f.n.clone().multiplyScalar(0.8).addScaledVector(f.b, -0.35).addScaledVector(f.t, -0.5).normalize(), d: 78, up: f.b.clone(), lift: 3 };
  }
  sceneCam(sc, u) {
    const C = this.clinicView(sc), B = this.benchView(sc), mid = { tg: C.tg.clone().lerp(B.tg, 0.5), dir: C.dir.clone().lerp(B.dir, 0.5).normalize(), d: (C.d + B.d) * 0.62, up: C.up.clone().lerp(B.up, 0.5).normalize(), lift: ((C.lift ?? 0) + (B.lift ?? 0)) / 2 };
    // hard cuts (hidden by the dips) between the clinic and the bench views
    const k = u < PH.bend[0] ? 0 : u < PH.show[0] ? 1 : u < PH.show[1] ? 1 + 0.5 * smooth((u - PH.show[0]) / 0.5) : 2, mixV = (a, b, x) => ({ tg: a.tg.clone().lerp(b.tg, x), dir: a.dir.clone().lerp(b.dir, x).normalize(), d: lerp(a.d, b.d, x), up: a.up.clone().lerp(b.up, x).normalize(), lift: lerp(a.lift ?? 0, b.lift ?? 0, x) });
    const V = k <= 1 ? mixV(C, B, k) : k <= 1.5 ? mixV(B, mid, (k - 1) * 2) : mixV(mid, C, (k - 1.5) * 2);
    const drift = 1 + 0.015 * Math.sin(u * 0.6), tg = V.tg.clone().addScaledVector(V.up, (V.lift ?? 0));
    return this.look(tg.clone().addScaledVector(V.dir, V.d * drift), tg, V.up);
  }

  // =================================================================================================================
  //  RENDER
  // =================================================================================================================
  fade(alphaTeeth, alphaBr, alphaLig, alphaGum) {
    for (const k of TEETH) {
      const T = this.teeth[k]; T.mesh.visible = alphaTeeth > 0.01; T.mat.opacity = alphaTeeth; T.mat.depthWrite = alphaTeeth > 0.98;
      for (const br of [T.br0, ...SCENES.filter((s) => s.tooth === k).map((s) => this.SC[s.id].br)]) {
        const d = br.userData; for (const m of [d.body, d.base, d.resin]) if (m) { m.visible = alphaBr > 0.01; }
        d.lig.visible = alphaLig > 0.01;
      }
    }
    this.M.bracket.opacity = this.M.bracketBase.opacity = alphaBr; this.M.resin.opacity = 0.92 * alphaBr; this.M.ligature.opacity = 0.9 * alphaLig;
    this.M.bracket.depthWrite = this.M.bracketBase.depthWrite = alphaBr > 0.98;
    this.gum.visible = alphaGum > 0.01; this.M.gum.opacity = 0.3 * alphaGum; this.M.gum.depthWrite = false;
  }
  renderFrame(i) { this.renderTime(i / FPS); }
  renderTime(tIn) {
    const t = Math.min(Math.max(tIn, 0), DURATION - 1e-4), x = this.ctx; this._t = t;
    x.fillStyle = '#000000'; x.fillRect(0, 0, W, H);
    this.ov = null;
    if (t < HOOK[1]) this.renderHook(t);
    else if (t < INSTR[1]) this.renderShowcase(t);
    else if (t < FINALE[0]) this.renderScene(sceneAt(t), t);
    else this.renderFinale(t);
    x.drawImage(this.renderer.domElement, 0, 0, W, H);
    const dips = [[HOOK[1], 0.18], [INSTR[1], 0.2], ...SCENES.slice(1).map((s) => [s.t0, 0.2]), ...SCENES.flatMap((s) => [[s.t0 + PH.bend[0], 0.14], [s.t0 + PH.show[1], 0.14]]), [FINALE[0], 0.2]];
    const dip = Math.max(0, ...dips.map(([c, d]) => win(t, c - d, c + d, d, d))); if (dip > 0.01) { x.save(); x.globalAlpha = dip; x.fillStyle = '#000'; x.fillRect(0, 0, W, H); x.restore(); }
    if (this.ov) this.ov();
    this.typography(t);
    if (t < OUTRO_T0 + 0.9) drawTopCaption(x, 1 - smooth((t - OUTRO_T0) / 0.9), W);
    if (t >= OUTRO_T0) {
      const u = t - OUTRO_T0; drawOutro(x, u); const a = smooth((u - 1.2) / 0.45);
      if (a > 0.01) { x.save(); x.globalAlpha = a; x.fillStyle = '#ffffff'; x.font = `600 40px ${F}`; x.textAlign = 'center'; x.textBaseline = 'middle'; if ('letterSpacing' in x) x.letterSpacing = '16px'; x.fillText('WIRE LAB', W / 2 + 8, H * 0.455 + 118 + 92 + 86); x.restore(); }
    }
    return this.out;
  }
  renderHook(t) {
    const j = Math.min(4, HOOK_SLOTS.findIndex(([a, b]) => t >= a && t < b) < 0 ? (t < 0.05 ? 0 : 4) : HOOK_SLOTS.findIndex(([a, b]) => t >= a && t < b)), sc = this.SC[SCENES[j].id];
    this.setPose(sc, 1); this.fade(1, 1, 1, 0.8); this.applyPliers([]); this.target.visible = false; this.ghost.visible = false; this.wireGhost.mesh.visible = false;
    this.wire.mesh.visible = true; this.wire.update(samples(this.arch, this.O0));
    const A = this.arch, mid = A.at(48.3).p, slot = new THREE.Vector3().setFromMatrixPosition(this.teeth[sc.tooth].B0);
    const views = { inout: [v3(0, -1, 0.35), v3(0, 0, 1)], vert: [v3(0, -0.1, 1), v3(0, 1, 0)], rot: [v3(0, -1, 0.35), v3(0, 0, 1)], tip: [sc.f.n.clone().add(v3(0.2, -0.1, 0.3)).normalize(), v3(0, 1, 0)], torque: [v3(-1, -0.05, 0.1).normalize(), v3(0, 1, 0)] };
    const [dir, up] = views[sc.id], tg = slot.clone().lerp(mid, 0.3).addScaledVector(up, 9), u = (t - HOOK_SLOTS[j][0]) / 0.59;
    const cam = this.look(tg.clone().addScaledVector(dir, 104 - 8 * u), tg, up);
    this.gum.visible = true; this.renderer.render(this.scene, cam);
    const T = this.teeth[sc.tooth];
    this.ov = () => { const c = new THREE.Vector3(0, T.k[1] === '3' ? 4 : 3.5, 0).applyMatrix4(T.mesh.matrix).applyMatrix4(T.g.matrix); this.ring(cam, c, 5.2 * this.k(cam, c), win(t, HOOK_SLOTS[j][0], HOOK_SLOTS[j][1], 0.08, 0.1), INK.red); };
  }
  renderShowcase(t) {
    const u = t - INSTR[0], P = this.showPl;
    P.setOpen(2 * P.alpha * (u < 1.2 ? 1 : u < 1.6 ? 1 - easeInOut((u - 1.2) / 0.4) : u < 3.3 ? 0 : easeInOut((u - 3.3) / 0.4)));
    const z = easeInOut((u - 1.5) / 1.7), dir = v3(1, 0.18, 0.12).normalize().lerp(v3(0.55, 0.32, 0.78).normalize(), z).normalize();
    const d = lerp(420, 58, z), tg = v3(0, 0, lerp(-38, -0.8, z)), up = v3(0, 0, 1).lerp(v3(0, 1, 0), smooth((u - 1.9) / 1.2)).normalize();
    const cam = this.look(tg.clone().addScaledVector(dir, d), tg, up); this.show.updateMatrixWorld(true);
    this.renderer.render(this.show, cam);
    this.ov = () => {
      const a = win(t, INSTR[0] + 2.7, INSTR[1] - 0.1, 0.3, 0.25);
      this.leader(cam, v3(-0.65, 0.42, 0.9), 'FLAT PARALLEL JAWS', { dx: 60, dy: -200, alpha: a });
      this.leader(cam, v3(2.4, 0, 0.32), 'RECTANGULAR SECTION', { dx: -60, dy: 190, alpha: win(t, INSTR[0] + 2.2, INSTR[1] - 0.1, 0.3, 0.25) });
      this.leader(cam, v3(0, 0, 0), 'WORKING EDGE', { dx: 150, dy: -110, alpha: win(t, INSTR[0] + 2.7, INSTR[1] - 0.1, 0.3, 0.25) });
    };
  }
  renderScene(sc0, t) {
    const sc = this.SC[sc0.id], u = t - sc.t0;
    // tooth pose: initial until the load phase, then the expected movement to the target
    const xMal = 1 - easeInOut((u - LOAD.move[0]) / (LOAD.move[1] - LOAD.move[0]));
    this.setPose(sc, xMal);
    // visibility: teeth + brackets fade out on the bench, back for the installation
    // (cuts hidden by short dips to black, no transparency fades of the dentition)
    const aTeeth = u < PH.bend[0] || u >= PH.show[1] ? 1 : 0, aLig = u < PH.remove[0] || u >= PH.install[0] + 0.95 ? 1 : 0;
    const gumA = 1;
    this.fade(aTeeth, aTeeth, aLig * aTeeth, gumA * aTeeth);
    // wire
    const ws = this.wireState(sc, u), Sm = samples(this.arch, ws.O, ws.rigid); this.wire.mesh.visible = true; this.wire.update(Sm); this.ws = ws;
    // original wire ghost on the bench (straight arch line) while showing the finished wire
    const gA = win(u, PH.mark[0], PH.show[1], 0.3, 0.3) * 0.9; this.wireGhost.mesh.visible = gA > 0.01; this.M.wireGhost.opacity = 0.22 * gA;
    if (gA > 0.01) this.wireGhost.update((ws.rigid ? samples(this.arch, this.O0, ws.rigid) : samples(this.arch, this.shift(this.O0, BENCH_U))));
    // pliers
    this.applyPliers(this.plierPoses(sc, u, Sm));
    // ghost original + green target
    const T = this.teeth[sc.tooth], tgtA = win(u, 0.55, PH.remove[0] + 0.2, 0.25, 0.25) + win(u, PH.load[0], 10.2, 0.3, 0.3);
    this.target.visible = tgtA > 0.01; this.targetFill.geometry = T.mesh.geometry; this.targetRim.geometry = T.mesh.geometry;
    this.targetFill.matrix.copy(T.mesh.matrix); this.targetRim.matrix.copy(T.mesh.matrix).multiply(new THREE.Matrix4().makeScale(1.025, 1.012, 1.025));
    this.M.target.opacity = 0.14 * clamp01(tgtA); this.M.targetRim.opacity = 0.75 * clamp01(tgtA);
    const ghA = win(u, LOAD.move[0] - 0.1, 10.2, 0.25, 0.3); this.ghost.visible = ghA > 0.01; this.ghost.geometry = T.mesh.geometry;
    this.ghost.matrix.copy(sc.D1).multiply(T.mesh.matrix); this.M.ghost.opacity = 0.2 * ghA;
    this.scene.updateMatrixWorld(true);
    const cam = this.sceneCam(sc, u);
    // sagittal clip for the torque scene (teeth of the right side hidden, the view is along the arch at 11)
    const clip = sc.id === 'torque' && (u < PH.mark[0] + 0.4 || u > PH.show[0] + 0.3) ? [new THREE.Plane(v3(1, 0, 0), 9.3)] : [];
    for (const k of TEETH) { this.teeth[k].mat.clippingPlanes = clip; }
    this.M.gum.clippingPlanes = clip; this.M.bracket.clippingPlanes = this.M.bracketBase.clippingPlanes = this.M.ligature.clippingPlanes = this.M.resin.clippingPlanes = clip; this.M.wire.clippingPlanes = clip;
    this.renderer.render(this.scene, cam);
    for (const m of [...TEETH.map((k) => this.teeth[k].mat), this.M.gum, this.M.bracket, this.M.bracketBase, this.M.ligature, this.M.resin, this.M.wire]) m.clippingPlanes = [];
    this.ov = () => this.overlayScene(sc, u, cam, Sm);
  }
  renderFinale(t) {
    const u = t - FINALE[0], cam = this.look(v3(0, 0, 175), v3(0, 0, 0), v3(0, 1, 0));
    this.finW.forEach(({ g, j }) => { g.position.set(0, 28 - j * 13, 0); g.rotation.set(0.35 + 0.12 * Math.sin(u + j), 0.5 * Math.sin(0.5 * u + j * 0.7), 0); g.scale.setScalar(1.6); });
    this.fin.updateMatrixWorld(true); this.renderer.render(this.fin, cam);
    this.ov = () => {
      const a = 1 - smooth((u - 0.9) / 0.5); const labels = ['FIRST · STEP-OUT', 'SECOND · STEP-UP', 'FIRST · ROTATION', 'SECOND · TIP', 'THIRD · TORQUE'];
      this.finW.forEach(({ j }) => { const p = this.P(cam, v3(0, 28 - j * 13 - 5.2, 0)); this.tag(p, labels[j], { dy: 0, alpha: a * smooth(u / 0.3), color: '#ffffff', size: 22 }); });
    };
  }

  // =================================================================================================================
  //  OVERLAYS
  // =================================================================================================================
  P(cam, p) { return project(cam, p, W, H); }
  k(cam, p) { return pxPerMm(cam, p, W, H); }
  tag(p, s, { dx = 0, dy = -44, alpha = 1, color = INK.sub, size = 24, align = 'center', bg = false, border = 'rgba(36,120,199,0.55)' } = {}) {
    if (alpha <= 0.01) return; const x = this.ctx; x.save(); x.globalAlpha = alpha; x.font = `700 ${size}px ${F}`; x.textAlign = align; x.textBaseline = 'middle'; if ('letterSpacing' in x) x.letterSpacing = '2px';
    if (bg) { const w = x.measureText(s).width + 44, h = size * 1.9, cx = p.x + dx - (align === 'center' ? w / 2 : align === 'right' ? w - 22 : 22); x.fillStyle = 'rgba(8,16,30,0.86)'; x.strokeStyle = border; x.lineWidth = 1.5; x.beginPath(); x.roundRect(cx, p.y + dy - h / 2, w, h, h / 2); x.fill(); x.stroke(); }
    x.shadowColor = 'rgba(0,0,0,0.9)'; x.shadowBlur = 10; x.fillStyle = color; x.fillText(s, p.x + dx, p.y + dy); x.restore();
  }
  plate(s, alpha, y = 1560, size = 28, color = '#ffffff') { this.tag({ x: W / 2, y }, s, { dy: 0, alpha, color, size, bg: true }); }
  leader(cam, p3, s, { dx = 150, dy = -90, alpha = 1, color = '#ffffff', size = 24 } = {}) {
    if (alpha <= 0.01) return; const x = this.ctx, a = this.P(cam, p3), b = { x: a.x + dx, y: a.y + dy };
    x.save(); x.globalAlpha = alpha; x.strokeStyle = 'rgba(235,242,255,0.75)'; x.lineWidth = 2; x.beginPath(); x.moveTo(a.x, a.y); x.lineTo(b.x, b.y); x.stroke(); x.fillStyle = color; x.beginPath(); x.arc(a.x, a.y, 5, 0, 7); x.fill(); x.restore();
    this.tag(b, s, { dy: 0, alpha, color, size, bg: true, align: dx < 0 ? 'right' : 'left', dx: dx < 0 ? -8 : 8 });
  }
  ring(cam, p3, rpx, alpha, color) { if (alpha <= 0.01) return; const x = this.ctx, p = this.P(cam, p3); x.save(); x.globalAlpha = alpha; x.strokeStyle = color; x.lineWidth = 4; x.setLineDash([12, 8]); x.shadowColor = color; x.shadowBlur = 14; x.beginPath(); x.arc(p.x, p.y, rpx, 0, 7); x.stroke(); x.restore(); }
  dashed(cam, A, B, alpha, { color = '#ffffff', lw = 2, dash = [8, 7] } = {}) { if (alpha <= 0.01) return; const x = this.ctx, a = this.P(cam, A), b = this.P(cam, B); x.save(); x.globalAlpha = alpha; x.strokeStyle = color; x.lineWidth = lw; x.setLineDash(dash); x.beginPath(); x.moveTo(a.x, a.y); x.lineTo(b.x, b.y); x.stroke(); x.restore(); }
  /** force arrow ending at (into) / starting from p along world dir d, length len mm */
  force(cam, p, d, len, { alpha = 1, width = 9, color = INK.blue, into = true, head = 28 } = {}) {
    if (alpha <= 0.01) return; const dn = d.clone().normalize(), a3 = into ? p.clone().addScaledVector(dn, -len) : p.clone(), b3 = into ? p.clone() : p.clone().addScaledVector(dn, len), a = this.P(cam, a3), b = this.P(cam, b3);
    arrow(this.ctx, a, { x: b.x - a.x, y: b.y - a.y }, Math.hypot(b.x - a.x, b.y - a.y), { color, width, alpha, headSize: head });
  }
  /** moment: 3D arc about world axis through c, radius r mm, positive = right-hand about axis */
  moment(cam, c, axis, r, sign, { alpha = 1, color = INK.orange, width = 8, sweep = 4.4, grow = 1 } = {}) {
    if (alpha <= 0.01) return; const ax = axis.clone().normalize(), e1 = Math.abs(ax.y) < 0.9 ? v3(0, 1, 0).cross(ax).normalize() : v3(1, 0, 0).cross(ax).normalize(), e2 = ax.clone().cross(e1);
    const n = 40, pts = []; for (let i = 0; i <= n; i++) { const ph = sign * sweep * grow * i / n - sign * 0.6; pts.push(this.P(cam, c.clone().addScaledVector(e1, r * Math.cos(ph)).addScaledVector(e2, r * Math.sin(ph)))); }
    const x = this.ctx; x.save(); x.globalAlpha = alpha; x.strokeStyle = color; x.lineWidth = width; x.lineCap = 'round'; x.shadowColor = color; x.shadowBlur = 16; x.beginPath(); x.moveTo(pts[0].x, pts[0].y); for (const p of pts.slice(1, -3)) x.lineTo(p.x, p.y); x.stroke();
    const A = pts[n - 4], B = pts[n], l = Math.hypot(B.x - A.x, B.y - A.y) || 1, ux = (B.x - A.x) / l, uy = (B.y - A.y) / l, hs = 26;
    x.fillStyle = color; x.beginPath(); x.moveTo(B.x, B.y); x.lineTo(B.x - ux * hs - uy * hs * 0.55, B.y - uy * hs + ux * hs * 0.55); x.lineTo(B.x - ux * hs + uy * hs * 0.55, B.y - uy * hs - ux * hs * 0.55); x.closePath(); x.fill(); x.restore();
  }
  overlayScene(sc, u, cam, Sm) {
    const A = this.arch, x = this.ctx;
    // marks at the slot borders (wire 4 mm labial, brackets still visible): border lines + bend stations
    const mA = win(u, PH.mark[0], PH.bend[0] + 0.5, 0.2, 0.25);
    if (mA > 0.01) {
      const f = A.at(sc.sk), br = new THREE.Vector3().setFromMatrixPosition(sc.br.matrixWorld), bx = new THREE.Vector3(); sc.br.matrixWorld.extractBasis(bx, v3(), v3());
      for (const sg of [-1, 1]) { const e = br.clone().addScaledVector(bx, sg * sc.wb / 2), w = frameAt(Sm, A.project(e)).p; this.dashed(cam, e, w, mA * (1 - smooth((u - PH.mark[0] - 0.5) / 0.3)), { color: '#ffffff' }); }
      const st = sc.kind === 'tw' ? sc.prof.tw.flatMap((z) => [z.s0, z.s1]) : (sc.kind === 'u' ? sc.prof.u : sc.prof.v).map((k) => k.s);
      st.forEach((s, i) => { const fr = frameAt(Sm, s), p = this.P(cam, fr.p), sa = win(u, PH.mark[0] + 0.12 + i * 0.07, PH.bend[0] + 0.5 + (i >> 1) * 1.5, 0.12, 0.2); this.dot(p, 7, INK.blue, mA * sa); });
    }
    // bend highlight during each Tweed bend
    if (u >= PH.bend[0] && u < PH.show[0]) {
      const st = sc.kind === 'tw' ? [] : (sc.kind === 'u' ? sc.prof.u : sc.prof.v);
      st.forEach((k) => { const q = GRIP[k.g], a = win(u, q.b0 - 0.05, q.b1 + 0.15, 0.08, 0.12); if (a > 0.01) { const p = this.P(cam, frameAt(Sm, k.s + 0.1 * k.dir).p); this.ringPx(p, 30, a, INK.blue); } });
      if (sc.kind !== 'tw') {   // controlled force on the FREE parts, both sides of the grip, opposite senses
        sc.design.grips.forEach((g, gi) => { const q = GRIP[gi], a = win(u, q.b0 - 0.1, q.b1 + 0.05, 0.1, 0.12); if (a <= 0.01) return;
          const ks = st.filter((k) => k.g === gi);
          for (const k of ks) { const sp = k.dir < 0 ? g.sa - 3.2 : g.sb + 3.2, fr = frameAt(Sm, sp), nrm = (sc.kind === 'u' ? fr.en : fr.eb).clone().multiplyScalar(Math.sign(k.ang)); this.force(cam, fr.p.clone().addScaledVector(nrm, -0.6), nrm, 2.6, { alpha: a, width: 6, color: INK.blue, head: 20, into: false }); }
          if (gi === 0) this.tag(this.P(cam, frameAt(Sm, g.sb + 3.2).p), 'CONTROLLED FORCE', { dy: 70, alpha: a, color: INK.blue, size: 20 });
        });
        const tA = win(u, GRIP[0].c0, GRIP[1].o1 + RELEVEL, 0.2, 0.25), line = sc.id === 'inout' || sc.id === 'vert' ? 'ONE GRIP — TWO OPPOSITE BENDS — ONE OFFSET' : 'ONE GRIP — TWO BENDS — OFFSET + ANGLE';
        if (tA > 0.01) this.plate(line, tA, 1515, 23, INK.blue);
      }
      if (sc.kind === 'tw') {
        TW.forEach((q, i) => { const a = win(u, q.b0 - 0.05, q.b1 + 0.2, 0.08, 0.12); if (a <= 0.01) return; const z = sc.prof.tw[i], fr = frameAt(Sm, (z.s0 + z.s1) / 2); this.moment(cam, fr.p, fr.t, 2.0, Math.sign(z.ang), { alpha: a, color: INK.orange, width: 6, grow: smooth((u - q.b0) / 0.5) }); });
        const a1 = win(u, TW[0].c0, TW_OUT[0], 0.2, 0.2), pA = this.pl.A, pB = this.pl.B;
        if (a1 > 0.01) { const ha = v3().setFromMatrixPosition(pA.matrix), hb = v3().setFromMatrixPosition(pB.matrix); this.tag(this.P(cam, ha), 'HOLD', { dy: -90, alpha: a1, color: '#ffffff', size: 22, bg: true }); this.tag(this.P(cam, hb), 'TWIST', { dy: 90, alpha: a1, color: INK.orange, size: 22, bg: true }); }
      }
    }
    // finished wire: activated vs original
    const fA = win(u, PH.show[0] - 0.05, PH.install[0] + 0.3, 0.2, 0.25);
    if (fA > 0.01) { const fr = frameAt(Sm, sc.sk); this.tag(this.P(cam, fr.p), 'ACTIVATED WIRE', { dy: -120, alpha: fA, color: '#ffffff', size: 24, bg: true }); this.tag(this.P(cam, fr.p), 'original line', { dy: 110, alpha: fA * 0.9, color: INK.sub, size: 20 }); }
    // insertion: from the labial, through the open side of the slot
    const iA = win(u, PH.install[0] + 0.35, PH.install[1], 0.15, 0.2);
    if (iA > 0.01) { const br = sc.br.matrixWorld, o = v3().setFromMatrixPosition(br), z = v3(); br.extractBasis(v3(), v3(), z); this.force(cam, o.clone().addScaledVector(z, 1.0), z.clone().negate(), 4.5, { alpha: iA * 0.9, width: 5, color: '#ffffff', head: 20, into: false }); }
    if (u >= PH.load[0]) this.overlayLoad(sc, u, cam);
    if (sc.id === 'torque') this.inset(sc, u);
    // chips
    const chips = sc.kind === 'tw' ? CHIPS.tw : sc.id === 'inout' || sc.id === 'vert' ? CHIPS.u4 : CHIPS.ang;
    for (const [s, a, b] of chips) { const al = win(u, a, b, 0.12, 0.12); if (al > 0.01) this.plate(s, al, 1600, 27, '#ffffff'); }
  }
  dot(p, r, color, alpha) { if (alpha <= 0.01) return; const x = this.ctx; x.save(); x.globalAlpha = alpha; x.fillStyle = color; x.shadowColor = color; x.shadowBlur = 14; x.beginPath(); x.arc(p.x, p.y, r, 0, 7); x.fill(); x.strokeStyle = '#fff'; x.lineWidth = 2; x.shadowBlur = 0; x.beginPath(); x.arc(p.x, p.y, r + 4, 0, 7); x.stroke(); x.restore(); }
  ringPx(p, r, alpha, color) { const x = this.ctx; x.save(); x.globalAlpha = alpha; x.strokeStyle = color; x.lineWidth = 3; x.shadowColor = color; x.shadowBlur = 12; x.beginPath(); x.arc(p.x, p.y, r, 0, 7); x.stroke(); x.restore(); }
  /** mechanics of the load phase: direction only (equilibrium signs), active tooth + neighbours */
  mech(sc) {
    const A = this.arch, k = sc.tooth, i = TEETH.indexOf(k), nb = [TEETH[i - 1], TEETH[i + 1]];   // [lower s (distal on the right side / mesial on the left), higher s]
    const slotW = (kk) => { const T = this.teeth[kk], br = kk === k ? sc.br : T.br0; return v3().setFromMatrixPosition(br.matrixWorld); };
    const fr = (kk) => A.at(A.T[kk].sigma), M = [];
    if (sc.id === 'inout') {   // two step bends: net force on the tooth toward the offset, opposite forces + couples on the neighbours
      const sg = Math.sign(sc.q.u); M.push({ type: 'F', p: slotW(k), d: fr(k).n.clone().multiplyScalar(sg), main: true });
      nb.forEach((kk, j) => { M.push({ type: 'F', p: slotW(kk), d: fr(kk).n.clone().multiplyScalar(-sg) }); M.push({ type: 'M', p: slotW(kk), axis: fr(kk).b, sign: (j === 0 ? 1 : -1) * sg }); });
    }
    if (sc.id === 'vert') {
      const sg = Math.sign(sc.q.v); M.push({ type: 'F', p: slotW(k), d: fr(k).b.clone().multiplyScalar(sg), main: true });
      nb.forEach((kk, j) => { M.push({ type: 'F', p: slotW(kk), d: fr(kk).b.clone().multiplyScalar(-sg) }); M.push({ type: 'M', p: slotW(kk), axis: fr(kk).n, sign: (j === 0 ? -1 : 1) * sg }); });
    }
    if (sc.id === 'rot') {   // corrective couple about the vertical (rotation) axis; reactive force pair on the neighbours
      const sg = -Math.sign(MAL.rot); M.push({ type: 'M', p: sc.pivot, axis: fr(k).b, sign: sg, main: true, r: 4.6 });
      M.push({ type: 'F', p: slotW(nb[1]), d: fr(nb[1]).n.clone().multiplyScalar(sg) }); M.push({ type: 'F', p: slotW(nb[0]), d: fr(nb[0]).n.clone().multiplyScalar(-sg) });
    }
    if (sc.id === 'tip') {   // corrective second-order couple about the labio-lingual axis; reactive vertical pair
      const sg = -Math.sign(MAL.tip); M.push({ type: 'M', p: slotW(k), axis: fr(k).n, sign: sg, main: true, r: 5.0 });
      M.push({ type: 'F', p: slotW(nb[1]), d: fr(nb[1]).b.clone().multiplyScalar(-sg) }); M.push({ type: 'F', p: slotW(nb[0]), d: fr(nb[0]).b.clone().multiplyScalar(sg) });
    }
    if (sc.id === 'torque') {   // third-order couple about the mesio-distal axis once the play is taken up; opposite couples on the neighbours
      const sg = -Math.sign(MAL.torque); M.push({ type: 'M', p: slotW(k), axis: fr(k).t, sign: sg, main: true, r: 3.2 });
      nb.forEach((kk) => M.push({ type: 'M', p: slotW(kk), axis: fr(kk).t, sign: -sg, r: 2.4 }));
    }
    return M;
  }
  overlayLoad(sc, u, cam) {
    const a = win(u, LOAD.arrows[0], LOAD.arrows[1], 0.25, 0.3), g = smooth((u - LOAD.arrows[0]) / 0.45);
    for (const m of this.mech(sc)) {
      const al = a * (m.main ? 1 : 0.85);
      if (m.type === 'F') { this.force(cam, m.p.clone().addScaledVector(m.d, m.main ? 1.2 : 0.9), m.d, (m.main ? 5.5 : 3.6) * g, { alpha: al, width: m.main ? 10 : 6, color: INK.blue, into: false, head: m.main ? 30 : 22 }); }
      else this.moment(cam, m.p, m.axis, m.r ?? 2.8, m.sign, { alpha: al, width: m.main ? 8 : 5, grow: g });
      if (!m.main) this.tag(this.P(cam, m.p), 'REACTION', { dy: 70, alpha: al * 0.95, color: INK.sub, size: 22 });
    }
    const main = this.mech(sc).find((m) => m.main);
    this.tag(this.P(cam, main.p), main.type === 'F' ? 'FORCE' : 'MOMENT', { dy: -96, alpha: a, color: main.type === 'F' ? INK.blue : INK.orange, size: 24, bg: true });
    const tq = sc.id === 'torque', eA = win(u, LOAD.move[0] - 0.1, 10.2, 0.25, 0.3); this.plate('EXPECTED RESULT · SCHEMATIC', eA, tq ? 1535 : 1500, 22, INK.green);
    // legend
    const lA = win(u, PH.load[0], 10.2, 0.25, 0.3); if (lA > 0.01) this.legend(lA, tq ? 1476 : 1400);
  }
  legend(a, y = 1400) {
    const x = this.ctx, items = [['FORCE', INK.blue, 'f'], ['MOMENT', INK.orange, 'm'], ['TARGET', INK.green, 'o'], ['ORIGINAL', 'rgba(255,255,255,0.7)', 'o']];
    x.save(); x.globalAlpha = a; x.font = `700 23px ${F}`; x.textBaseline = 'middle'; if ('letterSpacing' in x) x.letterSpacing = '2px';
    let cx = 62; for (const [s, c, k] of items) {
      x.strokeStyle = c; x.fillStyle = c; x.lineWidth = 4;
      if (k === 'f') { x.beginPath(); x.moveTo(cx, y); x.lineTo(cx + 34, y); x.stroke(); x.beginPath(); x.moveTo(cx + 44, y); x.lineTo(cx + 30, y - 8); x.lineTo(cx + 30, y + 8); x.fill(); }
      else if (k === 'm') { x.beginPath(); x.arc(cx + 20, y, 14, -2.6, 1.6); x.stroke(); }
      else { x.beginPath(); x.arc(cx + 20, y, 12, 0, 7); x.stroke(); }
      x.fillStyle = '#ffffff'; x.fillText(s, cx + 52, y); cx += 52 + x.measureText(s).width + 34;
    }
    x.restore();
  }
  /** S07 cross-section inset: slot (0.022) and wire (0.019 x 0.025) at the true scale ratio, relative twist from the
   *  engaged-wire solution (play, then edge contact) */
  inset(sc, u) {
    const a = win(u, 0.4, PH.remove[0] + 0.1, 0.25, 0.2) + win(u, PH.install[0] + 0.9, 10.1, 0.25, 0.3); if (a <= 0.01) return;
    let rel, contact = false;
    if (u < PH.remove[0] + 0.2) rel = -sc.q0.th; else { const c = this.ws?.E?.contact?.find((q) => Math.abs(q.s - sc.sk) < 2.5); rel = c ? c.relTh : 0; contact = !!c?.torsion; }
    const x = this.ctx, cx = W / 2, cy = 1285, k = 300, sh = SLOT.h * k, dp = SLOT.depth * k, ww = WIRE.d * k, wh = WIRE.w * k;
    x.save(); x.globalAlpha = Math.min(1, a);
    x.fillStyle = 'rgba(6,10,18,0.88)'; x.strokeStyle = 'rgba(36,120,199,0.55)'; x.lineWidth = 1.5; x.beginPath(); x.roundRect(cx - 250, cy - 150, 500, 300, 26); x.fill(); x.stroke();
    // slot: floor on the left (lingual), opening on the right (labial); walls above/below
    const fx = cx - ww / 2 - 6, ox = fx + dp;
    x.fillStyle = '#9aa3ae'; x.fillRect(fx - 60, cy - sh / 2 - 70, 60, sh + 140); x.fillRect(fx, cy - sh / 2 - 70, dp + 10, 70); x.fillRect(fx, cy + sh / 2, dp + 10, 70);
    x.fillStyle = '#d4d9e0'; x.save(); x.translate(fx + ww / 2 + liftPx(rel, k), cy); x.rotate(-rel); x.fillRect(-ww / 2, -wh / 2, ww, wh); x.restore();
    x.font = `700 18px ${F}`; x.fillStyle = INK.sub; x.textAlign = 'center'; if ('letterSpacing' in x) x.letterSpacing = '2px';
    x.fillText('SLOT 0.022″ · WIRE 0.019 × 0.025″', cx, cy - 122);
    x.fillStyle = contact ? INK.orange : '#ffffff'; x.font = `700 22px ${F}`; x.fillText(contact ? 'EDGE CONTACT → TORQUE' : 'PLAY · NO CONTACT', cx, cy + 128);
    if (contact) { const r = 70; x.strokeStyle = INK.orange; x.lineWidth = 6; x.beginPath(); const s0 = rel < 0 ? -0.5 : 0.5; x.arc(fx + ww / 2, cy, r, s0 * Math.PI - 1.2 * Math.sign(-rel), s0 * Math.PI + 1.2 * Math.sign(-rel), rel > 0); x.stroke(); }
    x.restore();
  }

  typography(t) {
    for (const [s, t0, t1, st] of TYPE) {
      const a = win(t, t0, t1, 0.2, 0.22); if (a <= 0.01) continue; const rise = (1 - easeOut((t - t0) / 0.35)) * 16;
      if (st === 'hook1') this.text(s, 66, 400 + rise, { a, sp: 3 });
      else if (st === 'hook2') this.text(s, 66, 480 + rise, { a, sp: 3, color: INK.red });
      else if (st === 'hook3') this.text(s, 84, 440 + rise, { a, sp: 6 });
      else if (st === 'title') this.text(s, 50, 380 + rise, { a, sp: 4 });
      else if (st === 'sub') this.text(s, 40, 450 + rise, { w: 700, a, sp: 4, color: INK.blue });
      else if (st === 'final') this.text(s, 58, 1705 + rise, { a, sp: 4 });
    }
    const sc = sceneAt(t); if (!sc) return; const u = t - sc.t0;
    const a1 = win(u, 0.05, 10, 0.25, 0.25), big = 1 - smooth((u - 1.6) / 0.5);
    this.text(sc.order, lerp(40, 54, big), 330, { a: a1, sp: 6 });
    this.text(sc.sub, lerp(28, 36, big), 392, { w: 700, a: a1, sp: 4, color: INK.blue });
  }
  text(s, px, y, { w = 800, a = 1, color = '#ffffff', sp = 0, max = 960 } = {}) {
    const x = this.ctx; if (a <= 0.01) return; x.save(); x.globalAlpha = a; x.textAlign = 'center'; x.textBaseline = 'alphabetic';
    const fpx = fitFontPx(x, s, px, (q) => `${w} ${q}px ${F}`, sp, max); x.font = `${w} ${fpx}px ${F}`; if ('letterSpacing' in x) x.letterSpacing = `${sp}px`;
    x.shadowColor = 'rgba(0,0,0,0.85)'; x.shadowBlur = 16; x.fillStyle = color; x.fillText(s, W / 2 + sp / 2, y); x.restore();
  }
  grab(mime = 'image/jpeg', q = 0.95) { return this.out.toDataURL(mime, q); }

  // =================================================================================================================
  //  GEOMETRIC QA (tools/qa.cjs)
  // =================================================================================================================
  qa({ dt = 0.05 } = {}) {
    const rep = { design: {}, bench: {}, clinic: {}, section: {}, teeth: {}, brackets: {}, play_deg: PLAY_TH / D2R };
    const solidsOf = (meshes) => meshes.map((m) => worldTris(m));
    for (const s of SCENES) {
      const sc = this.SC[s.id];
      rep.design[s.id] = { tooth: s.tooth, kind: s.kind, target: { u: +sc.q.u.toFixed(3), v: +sc.q.v.toFixed(3), mu_deg: +(Math.atan(sc.q.mu) / D2R).toFixed(2), mv_deg: +(Math.atan(sc.q.mv) / D2R).toFixed(2), th_deg: +(sc.q.th / D2R).toFixed(2) }, initial_th_deg: +(sc.q0.th / D2R).toFixed(2),
        stations: sc.design.stations?.map((x) => +x.toFixed(2)), angles_deg: sc.design.angles?.map((x) => +x.toFixed(2)), zones: sc.design.zones?.map((z) => [+z.s0.toFixed(2), +z.s1.toFixed(2), +(z.ang / D2R).toFixed(2)]), check: sc.design.check,
        bends_in_plane: { first_order: sc.prof.u.length, second_order: sc.prof.v.length, third_order: sc.prof.tw.length }, resin_max_mm: +sc.br.userData.resinMax.toFixed(3) };
      // ---- bench: plier beaks vs wire, grip stations
      const hits = [], grips = []; let frames = 0;
      for (let u = PH.bend[0]; u <= PH.show[0]; u += dt) {
        const ws = this.wireState(sc, u), Sm = samples(this.arch, ws.O, ws.rigid); this.wire.update(Sm); const poses = this.plierPoses(sc, u, Sm); this.applyPliers(poses); frames++;
        const probes = this.wire.probes(0.85, 2);
        for (const q of poses) { if (q.alpha < 0.05) continue; const P = this.pl[q.key], beaks = []; P.traverse((o) => { if (o.isMesh && o.userData.beak) beaks.push(o); }); for (const S of solidsOf(beaks)) { let n = 0; for (const p of probes) if (inside(S, p)) n++; if (n) hits.push({ u: +u.toFixed(2), plier: q.key, n, mesh: S.name }); } }
      }
      const st = s.kind === 'tw' ? sc.prof.tw.map((z, i) => ({ zone: i, A_edge: +z.s0.toFixed(2), B_edge: +z.s1.toFixed(2), gap: +(z.s1 - z.s0).toFixed(2) })) : sc.design.grips.map((g, i) => {
        const q = GRIP[i], um = (q.b0 + q.b1) / 2, ws = this.wireState(sc, um), Sm = samples(this.arch, ws.O, ws.rigid), P = this.plierPoses(sc, um, Sm)[0], o = v3().setFromMatrixPosition(P.M), X = v3(); P.M.extractBasis(X, v3(), v3());
        const fb = frameAt(Sm, g.sb - EDGE_R - 0.03), wb = fb.p.addScaledVector(fb.t, EDGE_R + 0.03), fa = frameAt(Sm, g.sa + EDGE_R + 0.03), wa = fa.p.addScaledVector(fa.t, -(EDGE_R + 0.03));
        const ks = (s.kind === 'u' ? sc.prof.u : sc.prof.v).filter((k) => k.g === i);
        return { grip: i, held: [+g.sa.toFixed(2), +g.sb.toFixed(2)], held_len_mm: +(g.sb - g.sa).toFixed(3), right_edge_to_station_mm: +o.distanceTo(wb).toFixed(3), left_edge_to_station_mm: +o.clone().addScaledVector(X, -(g.sb - g.sa)).distanceTo(wa).toFixed(3), jaw_width_mm: +this.pl[s.kind === 'u' ? 'U' : 'V'].faceW.toFixed(4), jaws_closed: P.phi === 0, bends_deg: ks.map((k) => +(k.ang / D2R).toFixed(2)), opposite_senses: Math.sign(ks[0].ang) !== Math.sign(ks[1].ang) };
      });
      grips.push(...st);
      rep.bench[s.id] = { frames, beak_hits: hits.length, first: hits.slice(0, 6), grips };
      // strict contact at each grip (closed jaws): wire SURFACE probes (k = 0.99) inside the STL jaws
      const tg = s.kind === 'tw' ? TW.map((q) => (q.b0 + q.b1) / 2) : GRIP.map((q) => (q.b0 + q.b1) / 2), strict = [];
      for (const um of tg) { const ws = this.wireState(sc, um), Sm = samples(this.arch, ws.O, ws.rigid); this.wire.update(Sm); const poses = this.plierPoses(sc, um, Sm); this.applyPliers(poses);
        const pr = this.wire.probes(0.99, 1); let n = 0; const loc = []; for (const q of poses) { const beaks = [], inv = this.pl[q.key].matrixWorld.clone().invert(); this.pl[q.key].traverse((o) => { if (o.isMesh && o.userData.beak) beaks.push(o); }); for (const S of solidsOf(beaks)) for (const p of pr) if (inside(S, p)) { n++; if (loc.length < 4) { const l = p.clone().applyMatrix4(inv); loc.push([q.key, +p.s.toFixed(2), +l.x.toFixed(3), +l.y.toFixed(3), +l.z.toFixed(3)]); } } }
        strict.push({ u: +um.toFixed(2), surface_points_inside_jaws: n, where: loc }); }
      rep.bench[s.id].strict_contact = strict;
      // ---- clinic: wire vs brackets / teeth / ligatures during install + load; teeth vs teeth
      const pen = [], gaps = [], tt = [];
      for (let u = PH.install[0]; u <= 9.99; u += dt) {
        const xMal = 1 - easeInOut((u - LOAD.move[0]) / (LOAD.move[1] - LOAD.move[0])); this.setPose(sc, xMal); this.fade(1, 1, 1, 1);
        const ws = this.wireState(sc, u), Sm = samples(this.arch, ws.O, ws.rigid); this.wire.update(Sm); this.applyPliers([]);
        const probes = this.wire.probes(0.85, 2), solids = [];
        for (const k of TEETH) { const T = this.teeth[k], br = sc.tooth === k ? sc.br : T.br0; solids.push(T.mesh, br.userData.body, br.userData.base); if (u > PH.install[0] + 0.97) solids.push(br.userData.lig); }
        for (const S of solidsOf(solids)) { let n = 0, first = null; for (const p of probes) if (inside(S, p)) { n++; first = first || +p.s.toFixed(2); } if (n) pen.push({ u: +u.toFixed(2), mode: ws.mode, mesh: S.name, n, s: first }); }
        // active tooth vs neighbours (crown + root vertices inside neighbour)
        const i = TEETH.indexOf(sc.tooth), T = this.teeth[sc.tooth], P = T.mesh.geometry.attributes.position, Mw = T.mesh.matrixWorld;
        for (const kk of [TEETH[i - 1], TEETH[i + 1]]) { const S = worldTris(this.teeth[kk].mesh); let n = 0; for (let j = 0; j < P.count; j += 3) { const p = v3().fromBufferAttribute(P, j).applyMatrix4(Mw); if (inside(S, p)) n++; } if (n) tt.push({ u: +u.toFixed(2), with: kk, n }); }
      }
      rep.clinic[s.id] = { penetrations: pen.length, first: pen.slice(0, 8), tooth_tooth: tt.length, tt_first: tt.slice(0, 4) };
      // engaged state at the start of the load (contact flags) and at the end (passive check)
      this.setPose(sc, 1); const E1 = engaged(sc.Op, this.slots(sc)); this.setPose(sc, 0); const E0 = engaged(sc.Op, this.slots(sc));
      let dmax = 0; for (let j = 0; j < E0.n; j++) dmax = Math.max(dmax, Math.abs(E0.u[j] - sc.Op.u[j]), Math.abs(E0.v[j] - sc.Op.v[j]), Math.abs(E0.th[j] - sc.Op.th[j]));
      // initial straight wire passive in the initial slots? (the reason the error remained)
      const Ei = engaged(this.O0, (this.setPose(sc, 1), this.slots(sc))); let di = 0; for (let j = 0; j < Ei.n; j++) di = Math.max(di, Math.abs(Ei.u[j]), Math.abs(Ei.v[j]), Math.abs(Ei.th[j]));
      rep.clinic[s.id].activation_at_tooth = E1.contact.find((c) => Math.abs(c.s - sc.sk) < 2.5);
      rep.clinic[s.id].target_passive_max_dev = +dmax.toFixed(4); rep.clinic[s.id].straight_wire_initial_max_dev = +di.toFixed(4);
      rep.brackets[s.id] = { base_gap_range: sc.br.userData.gapRange.map((v) => +v.toFixed(3)) };
    }
    // section: orthonormal frames (rectangle preserved), continuity
    let orth = 0, seg = 0; const S0 = samples(this.arch, this.SC.torque.Op); for (let i = 0; i < S0.length; i++) { const q = S0[i]; orth = Math.max(orth, Math.abs(q.en.dot(q.eb)), Math.abs(q.en.dot(q.t)), Math.abs(q.eb.dot(q.t)), Math.abs(q.en.length() - 1), Math.abs(q.eb.length() - 1)); if (i) seg = Math.max(seg, q.p.distanceTo(S0[i - 1].p)); }
    rep.section = { max_frame_error: orth, max_sample_gap_mm: seg, width_mm: WIRE.w, depth_mm: WIRE.d };
    // ideal brackets: base gaps, ligature vs body
    for (const k of TEETH) { const d = this.teeth[k].br0.userData; rep.teeth[k] = { base_thickness_range: d.gapRange.map((v) => +v.toFixed(3)) }; }
    // STL jaw faces at phi = 0 (rig frame): flat faces must sit at |y| = a (touch the wire, no overlap)
    rep.stl_grip = {};
    for (const [key, P] of Object.entries(this.pl)) { P.matrix.identity(); P.setOpen(0); P.updateMatrixWorld(true); let up = 1e9, lo = -1e9;
      P.traverse((o) => { if (!o.isMesh || !o.userData.beak) return; const g = o.geometry.attributes.position, M = o.matrixWorld, q = v3();
        for (let i = 0; i < g.count; i++) { q.fromBufferAttribute(g, i).applyMatrix4(M); if (q.x < 0.05 && q.x > -P.faceW - 0.05 && Math.abs(q.z) < 0.7) { if (q.y > 0) up = Math.min(up, q.y); else lo = Math.max(lo, q.y); } } });
      rep.stl_grip[key] = { a: +P.fulcrumR.toFixed(4), upper_face_y: +up.toFixed(4), lower_face_y: +lo.toFixed(4), jaw_width_mm: +P.faceW.toFixed(3), alpha_deg: +(P.alpha / D2R).toFixed(2) }; }
    this.setPose(null, 0);
    return rep;
  }
}
function liftPx(rel, k) { return ((WIRE.d / 2) * Math.cos(rel) + (WIRE.w / 2) * Math.abs(Math.sin(rel)) - WIRE.d / 2) * k; }
