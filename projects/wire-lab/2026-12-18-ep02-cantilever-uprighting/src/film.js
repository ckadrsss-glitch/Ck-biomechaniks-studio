// CK WIRE LAB · EP02 — HOW TO BEND AN UPRIGHTING CANTILEVER? Fabrication, insertion, activation and molar uprighting.
// ONE appliance (TMA 0.017 x 0.025 cantilever, no helix: working end -> step -> active arm -> riser -> hook), ONE mechanic
// (one-couple system: force + couple at the 47 tube, single force at the hook on the passive SS 0.019 x 0.025 segment 43-45).
// Deterministic Three.js film (window.CK). No voice-over.
//
// One world for bench and clinic: x MESIAL (+), y OCCLUSAL (+), z BUCCAL (+). The bench shows the wire as it will lie in
// the mouth (lower right quadrant from buccal), so every bend direction is named anatomically.
// Evidence: fabrication kinematic (ILLUSTRATIVE); installed / activated shapes and force DIRECTIONS = STATICS of a planar
// elastica (EI = 1, no material constant, no magnitude on screen); tooth movement ILLUSTRATIVE (time-lapse); no FEM.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { BRAND, backgroundCanvas, drawOutro } from '/legacy/ck-biomechanics-3d/ck-core/web/brand.js';
import { drawTopCaption } from '/legacy/ck-biomechanics-3d/ck-core/web/caption.js';
import { fitFontPx } from '/legacy/ck-biomechanics-3d/ck-core/web/kinetic.js';
import { studioEnv } from '/engines/wire-lab/stage.js';
import { wireMaterial } from '/engines/wire-lab/wiremesh.js';
import { LIBRARY, steel } from '/engines/wire-lab/pliers.js';
import { twinBracket, ligature } from '/engines/wire-lab/appliances.js';
import { worldTris, penetrations, inside } from '/engines/wire-lab/qa.js';
import { project, arrow, momentArc, bendMarker, axisLine, pxPerMm } from '/engines/wire-lab/overlay.js';
import { buildCantilever, finalTheta, integrate, placeI, rod3, solveHook, shapeWithF, loads, sectionOf } from './cantilever.js';
import { WireMesh3 } from './wiremesh3.js';
import { FPS, OUTRO_T0, SC, isBench, SEL, MEAS, XFER, OPS, opTimes, CUT, DONE, SIDE, FIT, WEING, INS, ACT, BIO, TYPE, clamp01, smooth, easeInOut, easeOut, lerp, win } from './timeline.js';

const W = BRAND.width, H = BRAND.height, F = 'Montserrat, sans-serif';
const TEETH = '/legacy/ck-biomechanics-3d/ck-assets/anatomy/teeth/zanatomy/';
const SPEC = '../assets/cantilever.json';
const INK = { blue: '#4AA3FF', blue2: '#2478C7', orange: '#FF9A3C', amber: '#FFB23E', gold: '#F2D06B', red: '#E56B52', white: '#ffffff', sub: 'rgba(235,242,255,0.78)', ghost: '#BFD9F2' };
const D2R = Math.PI / 180;
const PHI = { tweed: 16 * D2R, bird: 10 * D2R, weingart: 14 * D2R };
const PIP = { x: 640, y: 262, s: 400 }, PQ = { x: 680, y: 530, s: 330 };
const two = (n) => String(n).padStart(2, '0');
const DIRW = { B0: 'APICAL', B0b: 'BACK (ARM ANGLE)', B1: 'OCCLUSAL', B2: 'LINGUAL' };

function cr(p0, p1, p2, p3, t) { const t2 = t * t, t3 = t2 * t; return 0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3); }
function camAt(keys, t) {
  if (t <= keys[0].t) return keys[0]; const n = keys.length; if (t >= keys[n - 1].t) return keys[n - 1];
  let i = 0; while (keys[i + 1].t < t) i++;
  const k0 = keys[Math.max(0, i - 1)], k1 = keys[i], k2 = keys[i + 1], k3 = keys[Math.min(n - 1, i + 2)], u = easeInOut((t - k1.t) / (k2.t - k1.t));
  const m = (a) => [0, 1, 2].map((j) => cr(k0[a][j], k1[a][j], k2[a][j], k3[a][j], u));
  return { p: m('p'), q: m('q'), f: cr(k0.f, k1.f, k2.f, k3.f, u) };
}
function keyed(keys, t) {
  if (t <= keys[0][0]) return keys[0][1]; for (let i = 0; i + 1 < keys.length; i++) { const [a, va] = keys[i], [b, vb] = keys[i + 1]; if (t <= b) return lerp(va, vb, smooth((t - a) / Math.max(1e-6, b - a))); }
  return keys[keys.length - 1][1];
}
function frameAt(keys, t) {
  if (t <= keys[0].t) return keys[0]; for (let i = 0; i + 1 < keys.length; i++) { const a = keys[i], b = keys[i + 1]; if (t <= b.t) { const u = easeInOut((t - a.t) / Math.max(1e-6, b.t - a.t)); return { cx: lerp(a.cx, b.cx, u), cy: lerp(a.cy, b.cy, u), h: lerp(a.h, b.h, u) }; } }
  return keys[keys.length - 1];
}
const V3 = (a) => new THREE.Vector3(a[0], a[1], a[2]);

export class Film {
  constructor() { this.out = document.createElement('canvas'); this.out.width = W; this.out.height = H; this.ctx = this.out.getContext('2d'); this.pipCv = document.createElement('canvas'); this.pipCv.width = this.pipCv.height = 600; }

  async init() {
    const R = this.renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, alpha: true });
    R.setSize(W, H, false); R.setPixelRatio(1); R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.12;
    R.outputColorSpace = THREE.SRGBColorSpace; R.localClippingEnabled = true; R.setClearColor(0x000000, 0);
    const pm = new THREE.PMREMGenerator(R); this.env = pm.fromScene(new RoomEnvironment(), 0.035).texture; this.menv = studioEnv(R);
    this.bgC = backgroundCanvas(); this.bgTex = new THREE.CanvasTexture(this.bgC); this.bgTex.colorSpace = THREE.SRGBColorSpace;
    this.spec = await fetch(new URL(SPEC, import.meta.url)).then((x) => x.json());
    this.sec = sectionOf(this.spec.wire.section); this.asec = sectionOf(this.spec.arch.section);
    await this.buildClinic();
    this.designCase();                         // individual geometry from THIS case -> this.C
    this.precomputeClinic();
    const fin = placeI(integrate(this.C, finalTheta(this.C)), 0, { x: 0, y: 0, h: 0 }); let xs = [], ys = [];
    for (let s = 0; s <= this.C.curl.s0; s += 0.1) { const q = fin(s); xs.push(q.x); ys.push(q.y); }
    this.A0 = { x: -(Math.max(...xs) + Math.min(...xs)) / 2, y: -(Math.max(...ys) + Math.min(...ys)) / 2 + 0.5, h: 0 };
    this.schedule();
    this.buildBench();
    this.buildGauge();
    this.buildCards();
    await Promise.all([document.fonts.load(`800 60px ${F}`), document.fonts.load(`600 30px ${F}`), document.fonts.load('500 28px Inter')]);
  }

  // =================================================================================================================
  //  SCHEDULE
  // =================================================================================================================
  schedule() {
    const C = this.C, byId = Object.fromEntries(C.B.map((b) => [b.id, b]));
    this.ops = OPS.map((o) => {
      const b = byId[o.b], m = { s0: C.S[o.meas[0]], s1: C.S[o.meas[1]] }; m.len = m.s1 - m.s0;
      const deg = Math.round(Math.abs(b.angle) / D2R), mm = +m.len.toFixed(1);
      const op = { ...o, ...opTimes(o), b, bid: o.b, grip: b.s0, deg, meas: m, mm };
      op.formula = `RULER ${mm} mm · ${o.tool === 'bird' ? 'BIRD BEAK 139' : 'TWEED'} · ${deg}° ${DIRW[o.b]}`;
      return op;
    });
    const O = Object.fromEntries(this.ops.map((o) => [o.id, o])), st = (n, o, chip, deg) => ({ n, t0: o.tM0, t1: o.tL, tB1: o.tB1, chip, deg, formula: o.formula });
    this.steps = [
      { n: 1, t0: XFER[0], t1: XFER[1], tB1: XFER[1] - 0.2, chip: 'STEP 01 — TRANSFER THE MEASUREMENT', deg: 'mm' },
      st(2, O.B0, 'STEP 02 — STOP BEND AT THE TUBE', `${O.B0.deg}°`),
      st(3, O.B0b, 'STEP 03 — ARM ANGLE (STAYS APICAL)', `${O.B0b.deg}°`),
      st(4, O.B1, 'STEP 04 — RISER BEND', '90°'),
      st(5, O.B2, 'STEP 05 — HOOK', '180°'),
      { n: 6, t0: CUT.in[0] - 0.2, t1: DONE[0], tB1: CUT.snap, chip: 'STEP 06 — CUT THE EXCESS', deg: 'cut', formula: 'HARD-WIRE CUTTER · BEHIND THE HOOK' },
    ];
  }
  thAt(t) {
    const th = {}; for (const o of this.ops) th[o.bid] = o.b.angle * easeInOut((t - o.tB0) / (o.tB1 - o.tB0));
    return th;
  }
  benchAt(t) {
    const th = this.thAt(t), at = placeI(integrate(this.C, th), 0, this.A0);
    return { at, f3: rod3(this.C, at, th.B2, 0), th };
  }

  // =================================================================================================================
  //  BENCH
  // =================================================================================================================
  buildBench() {
    const S = this.bench = new THREE.Scene(); S.environment = this.env; this.lights(S);
    this.wireMat = wireMaterial(this.menv);
    this.wire = new WireMesh3(this.sec, this.wireMat, { n: 900 }); S.add(this.wire.mesh);
    const om = wireMaterial(this.menv); om.transparent = true;
    this.offcut = new WireMesh3(this.sec, om, { n: 120 }); this.offcut.mesh.visible = false; S.add(this.offcut.mesh);
    const fin = placeI(integrate(this.C, finalTheta(this.C)), 0, this.A0); this.finF3 = rod3(this.C, fin, Math.PI, -0.7); this.finAt = fin;
    const a = this.sec.a, sp = this.spec;
    this.pliers = {
      tweed: LIBRARY.tweed(this.menv, { a, edgeR: sp.tweed.edgeR, w: sp.tweed.faceW }),
      bird: LIBRARY.bird(this.menv, { a: this.sec.b, rBeak: this.C.R - this.sec.b, side: -1 }),
      cut: LIBRARY.cut(this.menv, { a: this.sec.b }),
    };
    for (const p of Object.values(this.pliers)) { p.visible = false; S.add(p); }
    this.ortho = new THREE.OrthographicCamera(-10, 10, 10, -10, 1, 2000);
    this.persp = new THREE.PerspectiveCamera(28, W / H, 1, 3000);
    this.clipBack = [new THREE.Plane(new THREE.Vector3(0, 0, 1), 9)];
  }
  lights(S, k = 1) {
    S.add(new THREE.AmbientLight('#9fb4d6', 0.25 * k));
    const key = new THREE.DirectionalLight('#fff6ea', 2.2 * k); key.position.set(-40, 60, 80); S.add(key);
    const rimL = new THREE.DirectionalLight('#7fb2ff', 2.6 * k); rimL.position.set(-80, 10, -60); S.add(rimL);
    const rimR = new THREE.DirectionalLight('#a9cbff', 2.0 * k); rimR.position.set(90, 30, -50); S.add(rimR);
    const fill = new THREE.DirectionalLight('#dfe8ff', 0.6 * k); fill.position.set(60, -40, 70); S.add(fill);
  }
  gripFrame(o, at) { const g = at(o.grip); return { x: g.x, y: g.y, h: g.h }; }
  rig(g, x, y, z = 0) { const c = Math.cos(g.h), s = Math.sin(g.h); return new THREE.Vector3(g.x + c * x - s * y, g.y + s * x + c * y, z); }
  /** Tweed: in-plane bends, beak axis = world z (flat faces across the small dimension), plier still while the free
   *  (downstream) side wraps the beak edge */
  tweedPose(t, at) {
    const p = this.pliers.tweed, o = this.ops.find((q) => q.tool === 'tweed' && t >= q.tIn0 && t <= q.tL);
    p.visible = !!o; if (!o) return null;
    const g = this.gripFrame(o, at);
    let v = keyed([[o.tIn0, 0], [lerp(o.tIn0, o.tIn1, 0.55), 1], [o.tIn1, 2]], t); if (t > o.tO) v = keyed([[o.tO, 2], [lerp(o.tO, o.tL, 0.45), 1], [o.tL, 0]], t);
    const open = keyed([[o.tC0, PHI.tweed], [o.tC1, 0], [o.tB1, 0], [o.tO, PHI.tweed]], t);
    p.visible = v > 0.01; if (!p.visible) return null;
    const back = v >= 1 ? (2 - v) * 8 : 8, slide = v >= 1 ? 0 : (1 - v) * 80, zs = 1.6 - 0.35;   // wire 0.35 mm behind the square tips
    p.position.set(g.x, g.y - slide, -back - zs); p.quaternion.setFromAxisAngle(new THREE.Vector3(0, 0, 1), g.h); p.mandrel = 0; p.setOpen(open); p.updateMatrixWorld(true);
    return { o, g, v, engaged: v > 1.98 };
  }
  /** hard-wire cutter at the end of the tip (s = L), blades on the excess side; X = -tangent, Y = in-plane normal, Z = beak axis (from buccal) */
  cutPose(t, f3) {
    const p = this.pliers.cut; if (!(t >= CUT.in[0] && t <= CUT.out[1])) { p.visible = false; return null; }
    const v = t < CUT.in[1] ? easeOut((t - CUT.in[0]) / (CUT.in[1] - CUT.in[0])) : t > CUT.out[0] ? 1 - easeInOut((t - CUT.out[0]) / (CUT.out[1] - CUT.out[0])) : 1;
    const open = t < CUT.snap - 0.12 ? 22 * D2R : t < CUT.snap ? 22 * D2R * (1 - (t - CUT.snap + 0.12) / 0.12) : t < CUT.out[0] ? 0 : 22 * D2R * easeOut((t - CUT.out[0]) / 0.2);
    // beaks approach from the far side of the tail and point toward the riser, tips only 0.5 mm past the wire (riser 2 mm away)
    const q = f3(this.C.L), X = V3(q.t).negate().normalize(), Y = V3(q.u).normalize(), Z = new THREE.Vector3().crossVectors(X, Y).normalize();
    const toRiser = V3(f3(this.C.S.riser0 + this.spec.riser / 2).p).sub(V3(q.p)); if (Z.dot(toRiser) < 0) { Y.negate(); Z.negate(); }
    p.visible = v > 0.01; p.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z)); p.position.copy(V3(q.p)).addScaledVector(Z, -1.7 - 30 * (1 - v)); p.setOpen(open); p.updateMatrixWorld(true);
    return { q };
  }
  /** Bird Beak 139 for the out-of-plane hook: X = riser tangent, Y = buccal (+z), Z = X x Y (beak axis, tips mesial);
   *  round beak (lower jaw, -Y) on the lingual = inside of the curl */
  birdPose(t, f3) {
    const p = this.pliers.bird, o = this.ops.find((q) => q.tool === 'bird');
    if (!(t >= o.tIn0 && t <= o.tL)) { p.visible = false; return null; }
    let v = keyed([[o.tIn0, 0], [lerp(o.tIn0, o.tIn1, 0.55), 1], [o.tIn1, 2]], t); if (t > o.tO) v = keyed([[o.tO, 2], [lerp(o.tO, o.tL, 0.45), 1], [o.tL, 0]], t);
    const open = keyed([[o.tC0, PHI.bird], [o.tC1, 0], [o.tB1, 0], [o.tO, PHI.bird]], t);
    const q = f3(o.grip), X = V3(q.t).normalize(), Y = new THREE.Vector3(0, 0, 1), Z = new THREE.Vector3().crossVectors(X, Y).normalize();
    const back = v >= 1 ? (2 - v) * 8 : 8, slide = v >= 1 ? 0 : (1 - v) * 80;
    p.visible = v > 0.01; p.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z));
    p.position.copy(V3(q.p)).addScaledVector(Z, -(back + slide)); p.setOpen(open); p.updateMatrixWorld(true);
    return { o, q, X, Y, Z, engaged: v > 1.98 };
  }
  renderBench(t, cam = true) {
    const { at, f3 } = this.benchAt(t); this.benchAt_ = at; this.benchF3 = f3;
    this.wire.update(f3, 0, t < CUT.snap ? this.C.Lblank : this.C.L);
    const fa = t >= CUT.snap ? 1 - smooth((t - CUT.fall[0]) / (CUT.fall[1] - CUT.fall[0])) : 0;   // off-cut falls away
    this.offcut.mesh.visible = fa > 0.01;
    if (fa > 0.01) { const u = (t - CUT.snap), dy = -30 * u * u - 2 * u; this.offcut.update((s) => { const q = f3(s); return { ...q, p: [q.p[0], q.p[1] + dy, q.p[2]] }; }, this.C.L + 0.05, this.C.Lblank); this.offcut.mesh.material.opacity = fa; }
    this.active = { tweed: this.tweedPose(t, at), bird: this.birdPose(t, f3), cut: this.cutPose(t, f3) };
    if (!cam) return;
    const side = t >= SIDE[0] && t < SIDE[1];
    const C = side ? this.sideCam(t) : this.orthoCam(t);
    this.benchCam = C; this.isSide = side;
    if (!this.noRender) { this.renderer.clippingPlanes = side ? this.sideClip() : C === this.ortho ? this.clipBack : []; this.renderer.render(this.bench, C); this.renderer.clippingPlanes = []; }
  }
  // ---------- cameras --------------------------------------------------------------------------------------------------
  frameKeys() {
    if (this._fk) return this._fk;
    const K = [], at = (t, cx, cy, h) => K.push({ t, cx, cy, h }), fin = this.finAt;
    const st = placeI(integrate(this.C, {}), 0, this.A0);
    const xm = st(this.C.Lblank / 2).x, hW = (this.C.Lblank + 10) * H / W; at(XFER[0], xm, -1.5, hW); at(XFER[1] - 0.05, xm, -1.5, hW);
    for (const o of this.ops) {
      const f = this.benchAt(o.tIn0 + 0.01).at, pts = [f(o.meas.s0), f(o.meas.s1), f(o.grip), f(o.grip + 3)];
      const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y), dx = Math.max(...xs) - Math.min(...xs), dy = Math.max(...ys) - Math.min(...ys);
      const h = Math.max(30, (dx + 10) * H / W, dy + 20), cx = (Math.max(...xs) + Math.min(...xs)) / 2, cy = (Math.max(...ys) + Math.min(...ys)) / 2 - 0.04 * h;
      at(o.t + 0.15, cx, cy, h); at(o.tL - 0.45, cx, cy, h);
    }
    let xs = [], ys = []; for (let s = 0; s <= this.C.curl.s0; s += 0.2) { const q = fin(s); xs.push(q.x); ys.push(q.y); }
    const cx = (Math.max(...xs) + Math.min(...xs)) / 2, cy = (Math.max(...ys) + Math.min(...ys)) / 2, h = (Math.max(...xs) - Math.min(...xs) + 11) * H / W;
    at(DONE[0] - 0.1, cx, cy + 0.06 * h, h); at(DONE[1], cx, cy + 0.06 * h, h);
    return (this._fk = K);
  }
  orthoCam(t) {
    const C = this.ortho, k = frameAt(this.frameKeys(), t), hh = k.h / 2, hw = hh * W / H;
    C.left = -hw; C.right = hw; C.top = hh; C.bottom = -hh; C.position.set(k.cx, k.cy, 400); C.up.set(0, 1, 0); C.lookAt(k.cx, k.cy, 0);
    C.updateProjectionMatrix(); C.updateMatrixWorld(); this.frame = { ...k, hw, hh }; return C;
  }
  /** section plane for the side view: everything mesial of the hook plane (+0.5 mm) is cut away (beak tips, plier body) */
  sideClip() { const o = this.ops.find((q) => q.side), x0 = this.finAt(o.grip).x; return [new THREE.Plane(new THREE.Vector3(-1, 0, 0), x0 + 0.5)]; }
  /** side view (from mesial, looking distally): the hook curl lies in this view plane; screen right = lingual */
  sideCam(t, cam = this.ortho, hgt = 23) {
    const o = this.ops.find((q) => q.side), q = this.finAt(o.grip), yc = q.y + 2.6, zc = -1.2, hh = hgt / 2, hw = hh * W / H;
    cam.left = -hw; cam.right = hw; cam.top = hh; cam.bottom = -hh; cam.position.set(q.x + 300, yc, zc); cam.up.set(0, 1, 0); cam.lookAt(q.x, yc, zc);
    cam.updateProjectionMatrix(); cam.updateMatrixWorld(); this.frame = { cx: -zc, cy: yc, h: hgt, hw, hh }; return cam;
  }
  // ---------- bench overlays ------------------------------------------------------------------------------------------
  P(cam, p) { return project(cam, p, W, H); }
  grid(t) {
    const fr = this.frame; if (!fr) return;
    const a = 1 - smooth((t - (DONE[1] - 0.15)) / 0.2);
    if (a <= 0.01) return;
    const x = this.ctx, k = H / fr.h, X = (wx) => (wx - (fr.cx - fr.hw)) * k, Y = (wy) => (fr.cy + fr.hh - wy) * k;
    x.save(); x.globalAlpha = a;
    for (const [step, al, lw] of [[1, 0.07, 1], [5, 0.13, 1.4], [10, 0.2, 1.8]]) {
      if (step === 1 && k < 14) continue;
      x.strokeStyle = `rgba(150,190,240,${al})`; x.lineWidth = lw; x.beginPath();
      for (let gx = Math.ceil((fr.cx - fr.hw) / step) * step; gx <= fr.cx + fr.hw; gx += step) { x.moveTo(X(gx), 0); x.lineTo(X(gx), H); }
      for (let gy = Math.ceil((fr.cy - fr.hh) / step) * step; gy <= fr.cy + fr.hh; gy += step) { x.moveTo(0, Y(gy)); x.lineTo(W, Y(gy)); }
      x.stroke();
    }
    const L = 5 * k, x0 = 70, y0 = 1290;
    if (L < 420) { x.globalAlpha = a * 0.9; x.strokeStyle = INK.blue; x.lineWidth = 3; x.beginPath(); x.moveTo(x0, y0); x.lineTo(x0 + L, y0); for (let i = 0; i <= 5; i++) { x.moveTo(x0 + i * k, y0 - (i % 5 ? 7 : 13)); x.lineTo(x0 + i * k, y0); } x.stroke();
      x.font = `600 24px ${F}`; x.fillStyle = INK.sub; x.textBaseline = 'bottom'; x.fillText('5 mm', x0 + L + 12, y0 + 10); }
    x.restore();
  }
  dimLine(cam, A, B, label, { side = 1, off = 1.3, alpha = 1, color = INK.blue, font = `700 34px ${F}`, labelOff = 34 } = {}) {
    if (alpha <= 0.01) return;
    const x = this.ctx, a = this.P(cam, A), b = this.P(cam, B), k = pxPerMm(cam, A, W, H);
    const dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1, nx = -dy / l * side, ny = dx / l * side, o = off * k;
    const pa = { x: a.x + nx * o, y: a.y + ny * o }, pb = { x: b.x + nx * o, y: b.y + ny * o };
    x.save(); x.globalAlpha = alpha; x.strokeStyle = color; x.lineWidth = 3; x.shadowColor = color; x.shadowBlur = 8;
    x.beginPath(); x.moveTo(pa.x, pa.y); x.lineTo(pb.x, pb.y);
    for (const p of [pa, pb]) { x.moveTo(p.x - nx * 14, p.y - ny * 14); x.lineTo(p.x + nx * 14, p.y + ny * 14); }
    x.stroke(); x.setLineDash([4, 6]); x.lineWidth = 1.5; x.globalAlpha = alpha * 0.6;
    x.beginPath(); x.moveTo(a.x, a.y); x.lineTo(pa.x, pa.y); x.moveTo(b.x, b.y); x.lineTo(pb.x, pb.y); x.stroke();
    if (label) { x.setLineDash([]); x.globalAlpha = alpha; x.shadowColor = 'rgba(0,0,0,0.9)'; x.shadowBlur = 10; x.font = font; x.fillStyle = '#ffffff'; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillText(label, (pa.x + pb.x) / 2 + nx * labelOff * (Math.abs(nx) > 0.5 ? 2.2 : 1), (pa.y + pb.y) / 2 + ny * labelOff); }
    x.restore();
  }
  tag(p, s, { dx = 0, dy = -44, alpha = 1, color = INK.sub, size = 24, align = 'center' } = {}) {
    if (alpha <= 0.01) return; const x = this.ctx; x.save(); x.globalAlpha = alpha; x.font = `700 ${size}px ${F}`; x.textAlign = align; x.textBaseline = 'middle';
    if ('letterSpacing' in x) x.letterSpacing = '2px'; x.shadowColor = 'rgba(0,0,0,0.9)'; x.shadowBlur = 10; x.fillStyle = color; x.fillText(s, p.x + dx, p.y + dy); x.restore();
  }
  /** leader line from an anatomical point to a label placed in free space (labels never sit on the teeth) */
  callout(p, l, s, { alpha = 1, color = '#ffffff', size = 26, align = 'center' } = {}) {
    if (alpha <= 0.01) return; const x = this.ctx; x.save(); x.globalAlpha = alpha * 0.75; x.strokeStyle = color; x.lineWidth = 2; x.beginPath(); x.moveTo(p.x, p.y); x.lineTo(l.x, l.y + (l.y > p.y ? -size * 0.9 : 10)); x.stroke();
    x.globalAlpha = alpha; x.fillStyle = color; x.beginPath(); x.arc(p.x, p.y, 5, 0, 7); x.fill(); x.restore();
    this.tag(l, s, { alpha, dy: 0, color, size, align });
  }
  badge(p, n, { alpha = 1, color = INK.blue } = {}) {
    if (alpha <= 0.01) return; const x = this.ctx; x.save(); x.globalAlpha = alpha; x.fillStyle = 'rgba(8,14,24,0.9)'; x.strokeStyle = color; x.lineWidth = 3; x.beginPath(); x.arc(p.x, p.y, 19, 0, 7); x.fill(); x.stroke();
    x.font = `800 22px ${F}`; x.fillStyle = '#ffffff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(String(n), p.x, p.y + 1); x.restore();
  }
  dot(p, { r = 8, alpha = 1, color = '#ffffff', glow = INK.blue } = {}) { if (alpha <= 0.01) return; const x = this.ctx; x.save(); x.globalAlpha = alpha; x.fillStyle = color; x.shadowColor = glow; x.shadowBlur = 14; x.beginPath(); x.arc(p.x, p.y, r, 0, 7); x.fill(); x.restore(); }
  mark(cam, at, s, alpha) {
    if (alpha <= 0.01) return; const q = at(s), n = { x: -Math.sin(q.h), y: Math.cos(q.h) };
    const a = this.P(cam, { x: q.x + n.x, y: q.y + n.y }), b = this.P(cam, { x: q.x - n.x, y: q.y - n.y }), x = this.ctx;
    x.save(); x.globalAlpha = alpha; x.strokeStyle = INK.blue; x.lineWidth = 5; x.shadowColor = INK.blue; x.shadowBlur = 14; x.lineCap = 'round'; x.beginPath(); x.moveTo(a.x, a.y); x.lineTo(b.x, b.y); x.stroke(); x.restore();
  }
  stepOutline(cam, g, w, alpha, label, tt = 1.15) {
    if (alpha <= 0.01) return; const a = this.sec.a, x = this.ctx;
    const c = [[-w, -(a + tt)], [0, -(a + tt)], [0, a + tt], [-w, a + tt]].map(([u, v]) => this.P(cam, this.rig(g, u, v, 0.6)));
    x.save(); x.globalAlpha = alpha; x.strokeStyle = INK.blue; x.lineWidth = 3.5; x.shadowColor = INK.blue; x.shadowBlur = 16; x.setLineDash([12, 7]);
    x.beginPath(); c.forEach((p, i) => (i ? x.lineTo(p.x, p.y) : x.moveTo(p.x, p.y))); x.closePath(); x.stroke(); x.restore();
    if (label) { const top = [c[2], c[3], c[0], c[1]].reduce((m, p) => (p.y < m.y ? p : m)); this.tag({ x: (c[0].x + c[1].x + c[2].x + c[3].x) / 4, y: top.y }, label, { dy: -30, color: INK.blue, size: 26, alpha }); }
  }
  /** millimetre ruler laid along a straight wire segment (2D overlay, zero at A), offset to one side */
  ruler(cam, A, B, alpha, side = 1) {
    if (alpha <= 0.01) return; const x = this.ctx, k = pxPerMm(cam, A, W, H), a = this.P(cam, A), b = this.P(cam, B);
    const L = Math.hypot(B.x - A.x, B.y - A.y), ux = (b.x - a.x) / (L * k), uy = (b.y - a.y) / (L * k), nx = -uy * side, ny = ux * side;
    const o = 1.0 * k, w = 2.4 * k, x0 = -1.2, x1 = L + 1.5, P = (s, d) => ({ x: a.x + ux * s * k + nx * d, y: a.y + uy * s * k + ny * d });
    x.save(); x.globalAlpha = alpha * 0.92;
    const q = [P(x0, o), P(x1, o), P(x1, o + w), P(x0, o + w)];
    const gr = x.createLinearGradient(q[0].x, q[0].y, q[3].x, q[3].y); gr.addColorStop(0, '#dfe6ee'); gr.addColorStop(1, '#9aa6b4');
    x.fillStyle = gr; x.strokeStyle = 'rgba(40,50,64,0.8)'; x.lineWidth = 2; x.beginPath(); q.forEach((p, i) => (i ? x.lineTo(p.x, p.y) : x.moveTo(p.x, p.y))); x.closePath(); x.fill(); x.stroke();
    x.strokeStyle = '#1b2430'; x.fillStyle = '#1b2430'; x.font = `700 ${Math.round(Math.min(22, k * 0.75))}px ${F}`; x.textAlign = 'center'; x.textBaseline = 'middle';
    for (let i = 0; i <= Math.floor(L + 1.4); i++) {
      const len = i % 5 === 0 ? 0.95 : 0.5, p0 = P(i, o), p1 = P(i, o + len * k); x.lineWidth = i % 5 === 0 ? 2.2 : 1.3; x.beginPath(); x.moveTo(p0.x, p0.y); x.lineTo(p1.x, p1.y); x.stroke();
      if (i % 5 === 0 && k > 9) { const pt = P(i, o + 1.55 * k); x.fillText(String(i), pt.x, pt.y); }
    }
    x.restore();
  }
  overlayBench(t) {
    const x = this.ctx, C = this.benchCam, at = this.benchAt_, S = this.C.S;
    if (t < XFER[1] + 0.3) {   // STEP 01: the values measured in the mouth are marked on the straight blank
      const a = win(t, XFER[0], XFER[1] + 0.25, 0.2, 0.25), A = at(0);
      const mk = [[S.clamp, 'IN TUBE', '#ffffff'], [S.b0, 'STOP BEND', INK.blue], [S.b0b, 'ARM BEND', INK.blue], [S.b1, 'RISER BEND', INK.blue], [S.riser0 + this.spec.riser, 'RISER TOP', '#ffffff']];
      this.ruler(C, A, at(this.C.Lblank), a, 1); this.dot(this.P(C, A), { alpha: a });
      mk.forEach(([sm, lab, col], i) => {
        const ai = a * smooth((t - XFER[0] - 0.25 - 0.18 * i) / 0.2), p = this.P(C, at(sm)); this.mark(C, at, sm, ai);
        this.tag(p, `${lab} ${sm.toFixed(1)} mm`, { alpha: ai, dy: -64 - 44 * i, color: col, size: 24 });
      });
      this.text('VALUES FROM THIS CASE · NOT A TEMPLATE', 24, 1500, { w: 600, a: a * smooth((t - XFER[0] - 1.2) / 0.3), sp: 2, color: INK.sub });
    }
    for (const o of this.ops) {
      if (t < o.tM0 - 0.05 || t > o.tL + 0.3) continue;
      const g = this.gripFrame(o, at), sideNow = this.isSide;
      if (!sideNow || o.tool !== 'bird') {
        const a = win(t, o.tM0, o.tool === 'bird' ? SIDE[0] : o.tB0 + 0.1, 0.2, 0.3), grow = easeInOut((t - o.tM0) / 0.65), m = o.meas;
        const A = at(m.s0), Bp = at(m.s0 + (m.s1 - m.s0) * grow), side = this.dimSide(o, at);
        if (o.ruler) this.ruler(C, A, at(m.s1), a * smooth((t - o.tM0) / 0.3) * (1 - smooth((t - o.tIn1 + 0.15) / 0.25)), side);
        this.dimLine(C, A, Bp, grow > 0.98 ? `${o.mm} mm` : '', { side: -side, alpha: a, off: 1.4 });
        this.dot(this.P(C, A), { alpha: a }); this.mark(C, at, m.s1, a * smooth((t - o.tM0 - 0.45) / 0.2));
      }
      const act = this.active[o.tool];
      if (o.tool === 'tweed' && act && act.o === o) {
        const a = win(t, o.tIn1 - 0.1, o.tO + 0.1, 0.2, 0.2); this.stepOutline(C, g, this.spec.tweed.faceW, a, 'BEAK EDGE = BEND POINT', 0.75);
      }
      const ba = win(t, o.tC1 - 0.05, o.tB1 + 0.25, 0.12, 0.2);
      if (ba > 0.01) {
        const u = easeInOut((t - o.tB0) / (o.tB1 - o.tB0));
        if (o.tool === 'bird' && sideNow) {
          const p = this.P(C, V3(this.benchF3(o.grip).p)); bendMarker(x, p, { alpha: ba, dir: 1, start: -Math.PI / 2, pulse: Math.sin(t * 16) * 0.5 + 0.5, r: 22 });
          this.tag(p, `${Math.round(o.deg * u)}°`, { alpha: ba, dx: -80, dy: 30, color: '#ffffff', size: 30 });
        } else if (o.tool !== 'bird') {
          const p = this.P(C, g), q = this.P(C, this.rig(g, 2, 0, 0)), start = Math.atan2(q.y - p.y, q.x - p.x);
          bendMarker(x, p, { alpha: ba, dir: -Math.sign(o.b.angle), start, pulse: Math.sin(t * 16) * 0.5 + 0.5, r: 22 });
          this.tag(p, `${Math.round(o.deg * u)}°`, { alpha: ba, dx: 0, dy: 74, color: '#ffffff', size: 30 });
        }
      }
      if (o.tool === 'bird' && sideNow) {
        const a = win(t, SIDE[0] + 0.1, o.tB0, 0.2, 0.2), p = this.P(C, V3(this.benchF3(o.grip).p));
        this.tag({ x: W / 2, y: 1300 }, 'ROUND BEAK INSIDE THE HOOK', { alpha: a, dy: 0, color: INK.blue, size: 26 });
        const ab = win(t, o.tL - 0.2, SIDE[1], 0.2, 0.15); this.tag(p, 'BUCCAL', { alpha: ab * 0.9, dx: -250, dy: 300, size: 24 }); this.tag(p, 'LINGUAL', { alpha: ab * 0.9, dx: 250, dy: 300, size: 24 });
      }
    }
    if (this.isSide && t >= CUT.in[0] - 0.3 && t < CUT.out[1]) { const p = this.P(C, V3(this.benchF3(this.C.L).p)); this.tag(p, 'CUT', { alpha: win(t, CUT.in[0], CUT.out[1], 0.2, 0.2), dx: 130, dy: 0, color: INK.blue, size: 30, align: 'left' }); }
    const da = win(t, DONE[0], DONE[1] + 0.1, 0.3, 0.25); if (da > 0.01) this.overlayCheck(da, t);
  }
  dimSide(o, at) {
    const m = o.meas, A = at(m.s0), B = at(m.s1), cx = (A.x + B.x) / 2, cy = (A.y + B.y) / 2, n = { x: -(B.y - A.y), y: B.x - A.x }, mid = this.finAt(this.C.S.b1 + 2);
    return -(Math.sign(n.x * (cx - mid.x) + n.y * (cy - mid.y)) || 1);
  }
  overlayCheck(a, t) {
    const C = this.benchCam, f = this.benchAt_, S = this.C.S, d = this.spec.design; if (!f) return;
    this.dimLine(C, f(S.arm0), f(S.b1), `ARM ${d.La.toFixed(1)} mm`, { side: 1, alpha: a, off: 2.4, font: `700 30px ${F}`, labelOff: 34 });
    this.dimLine(C, f(S.riser0), f(S.b2), `RISER ${this.spec.riser} mm`, { side: -1, alpha: a, off: 2.0, font: `700 28px ${F}`, labelOff: 30 });
    this.tag(this.P(C, f(S.b2)), `HOOK ⌀ ${2 * this.C.R} mm`, { alpha: a, dy: -64, color: '#ffffff', size: 30 });
    this.callout(this.P(C, f(S.b0)), { x: this.P(C, f(S.b0)).x + 40, y: this.P(C, f(S.b0)).y - 150 }, 'STOP BEND', { alpha: a, color: INK.blue, size: 28 });
    this.text('THIS CASE ONLY · REMEASURE EVERY PATIENT', 24, 1500, { w: 640, a, sp: 2, color: INK.sub });
  }
  // ---------- tool cards: name + working part, before each tool is first used ---------------------------------------------
  buildCards() {
    const S = new THREE.Scene(); S.environment = this.env; this.lights(S); this.cards = {};
    const C = new THREE.PerspectiveCamera(24, W / H, 1, 3000);
    const shoot = (k, obj, place) => {
      const parent = obj.parent; obj.removeFromParent(); S.add(obj); const vis = obj.visible; obj.visible = true; const sv = { p: obj.position.clone(), q: obj.quaternion.clone() };
      place(obj, C); obj.updateMatrixWorld(true); this.renderer.setClearColor(0x000000, 0); this.renderer.render(S, C);
      const cv = document.createElement('canvas'); cv.width = W; cv.height = H; cv.getContext('2d').drawImage(this.renderer.domElement, 0, 0); this.cards[k] = cv;
      obj.removeFromParent(); obj.position.copy(sv.p); obj.quaternion.copy(sv.q); obj.visible = vis; parent?.add(obj);
    };
    shoot('bird', this.pliers.bird, (p, C) => { p.position.set(0, 0, 0); p.quaternion.identity(); p.setOpen(PHI.bird); C.position.set(-380, -60, -45); C.up.set(0, 0.7, 0.7); C.lookAt(0, 0, -45); C.updateProjectionMatrix(); });
    shoot('tweed', this.pliers.tweed, (p, C) => { p.position.set(0, 0, 0); p.quaternion.identity(); p.setOpen(PHI.tweed); C.position.set(-380, -60, -45); C.up.set(0, 0.7, 0.7); C.lookAt(0, 0, -45); C.updateProjectionMatrix(); });
    shoot('cut', this.pliers.cut, (p, C) => { p.position.set(0, 0, 0); p.quaternion.identity(); p.setOpen(0.3); C.position.set(-380, -60, -45); C.up.set(0, 0.7, 0.7); C.lookAt(0, 0, -45); C.updateProjectionMatrix(); });
    shoot('weingart', this.weing, (p, C) => { p.position.set(0, 0, 0); p.quaternion.identity(); p.setOpen(PHI.weingart); C.position.set(-380, -60, -45); C.up.set(0, 0.7, 0.7); C.lookAt(0, 0, -45); C.updateProjectionMatrix(); });
    shoot('gauge', this.gauge, (g, C) => { g.position.set(0, 0, 0); g.quaternion.identity(); g.traverse((m) => { if (m.isMesh) m.material.opacity = 1; }); C.position.set(10, 36, 105); C.up.set(0, 1, 0); C.lookAt(10, 0, 0); C.updateProjectionMatrix(); });
  }
  card(t, k, t0, t1, lines, sub) {
    const a = win(t, t0, t1, 0.2, 0.2); if (a <= 0.01) return;
    if (!isBench(t)) return this.cardStrip(a, k, lines, sub);
    const x = this.ctx; x.save(); x.globalAlpha = a;
    x.fillStyle = 'rgba(10,16,26,0.92)'; x.strokeStyle = 'rgba(120,170,230,0.55)'; x.lineWidth = 2; x.beginPath(); x.roundRect(PIP.x - 6, PIP.y - 6, PIP.s + 12, PIP.s + 12, 14); x.fill(); x.stroke();
    if (k === 'ruler') {
      const x0 = PIP.x + 22, y0 = PIP.y + 160, w = 170; x.fillStyle = '#c9d2dc'; x.fillRect(x0, y0, w, 46); x.strokeStyle = '#1b2430';
      for (let i = 0; i <= 20; i++) { x.lineWidth = i % 5 ? 1.2 : 2; x.beginPath(); x.moveTo(x0 + 8 + i * 7.7, y0); x.lineTo(x0 + 8 + i * 7.7, y0 + (i % 5 ? 12 : 20)); x.stroke(); }
    } else x.drawImage(this.cards[k], 0, (H - W) / 2, W, W, PIP.x + 4, PIP.y + (PIP.s - 230) / 2, 230, 230);
    x.font = `800 22px ${F}`; x.fillStyle = '#ffffff'; x.textAlign = 'left'; x.textBaseline = 'top'; if ('letterSpacing' in x) x.letterSpacing = '1px';
    lines.forEach((l, i) => x.fillText(l, PIP.x + PIP.s / 2 + 34, PIP.y + 40 + i * 30));
    x.font = `600 16px ${F}`; x.fillStyle = INK.sub; sub.forEach((l, i) => x.fillText(l, PIP.x + PIP.s / 2 + 34, PIP.y + 150 + i * 22));
    x.fillStyle = INK.blue; x.font = `700 18px ${F}`; x.fillText('TOOL', PIP.x + PIP.s / 2 + 34, PIP.y + PIP.s - 40);
    x.restore();
  }
  cardStrip(a, k, lines, sub) {
    const x = this.ctx, R = { x: 330, y: 560, w: 420, h: 150 }; x.save(); x.globalAlpha = a;
    x.fillStyle = 'rgba(10,16,26,0.92)'; x.strokeStyle = 'rgba(120,170,230,0.55)'; x.lineWidth = 2; x.beginPath(); x.roundRect(R.x, R.y, R.w, R.h, 14); x.fill(); x.stroke();
    if (k === 'ruler') { const x0 = R.x + 14, y0 = R.y + 52, w = 118; x.fillStyle = '#c9d2dc'; x.fillRect(x0, y0, w, 40); x.strokeStyle = '#1b2430'; for (let i = 0; i <= 20; i++) { x.lineWidth = i % 5 ? 1 : 1.8; x.beginPath(); x.moveTo(x0 + 6 + i * 5.3, y0); x.lineTo(x0 + 6 + i * 5.3, y0 + (i % 5 ? 10 : 17)); x.stroke(); } }
    else x.drawImage(this.cards[k], 0, (H - W) / 2, W, W, R.x + 4, R.y + 4, R.h - 8, R.h - 8);
    x.font = `800 22px ${F}`; x.fillStyle = '#ffffff'; x.textAlign = 'left'; x.textBaseline = 'top'; if ('letterSpacing' in x) x.letterSpacing = '1px';
    lines.forEach((l, i) => x.fillText(l, R.x + R.h + 10, R.y + 18 + i * 28));
    x.font = `600 16px ${F}`; x.fillStyle = INK.sub; sub.slice(0, 2).forEach((l, i) => x.fillText(l, R.x + R.h + 10, R.y + 30 + lines.length * 28 + i * 21));
    x.restore();
  }
  toolCards(t) {
    const b = this.ops.find((o) => o.tool === 'bird'), tw = this.ops.find((o) => o.tool === 'tweed');
    this.card(t, 'ruler', MEAS.tube[0], MEAS.axis[0] + 0.6, ['MILLIMETRE', 'RULER'], ['MEASURE ON THE', 'DENTITION FIRST']);
    this.card(t, 'tweed', tw.tM0, tw.tIn1 + 0.3, ['TWEED ARCH', 'BENDING', 'PLIERS'], ['FLAT BEAKS', 'SQUARE EDGE', '= BEND POINT']);
    this.card(t, 'bird', SIDE[0] + 0.05, b.tIn1 + 0.3, ['139', 'BIRD BEAK', 'PLIER'], ['ROUND BEAK', 'FORMS THE HOOK']);
    this.card(t, 'cut', CUT.in[0] - 0.35, CUT.out[0], ['HARD-WIRE', 'CUTTER'], ['FOR RECTANGULAR', 'TMA WIRE']);
    this.card(t, 'weingart', WEING.in[0] - 0.1, INS.cant[0] + 0.9, ['WEINGART', 'PLIERS'], ['SERRATED ANGLED TIPS', 'GUIDE THE END', 'INTO THE TUBE']);
    this.card(t, 'gauge', ACT.gauge[0], ACT.lift[0] + 0.35, ['ORTHODONTIC', 'DYNAMOMETER'], ['PUSH-PULL GAUGE', 'SCHEMATIC MODEL']);
  }
  sequenceStrip(t) {
    const a = win(t, SC.bending[0] + 0.1, DONE[1], 0.3, 0.3); if (a <= 0.01) return;
    const x = this.ctx, x0 = 78, y0 = 600, dx = 72;
    x.save(); x.globalAlpha = a; x.textAlign = 'center'; x.textBaseline = 'middle';
    this.steps.forEach((q, i) => {
      const done = t > q.tB1, cur = t >= q.t0 && t <= q.t1, cx = x0 + i * dx;
      x.lineWidth = 3; x.strokeStyle = cur || done ? INK.blue : 'rgba(200,215,235,0.45)'; x.fillStyle = done ? INK.blue2 : 'rgba(12,18,28,0.7)';
      x.beginPath(); x.arc(cx, y0, cur ? 27 : 23, 0, 7); x.fill(); x.stroke();
      x.font = `700 24px ${F}`; x.fillStyle = done || cur ? '#ffffff' : 'rgba(220,230,245,0.6)'; x.fillText(two(q.n), cx, y0 + 1);
      if (q.deg) { x.font = `600 16px ${F}`; x.fillStyle = INK.sub; x.fillText(String(q.deg), cx, y0 + 44); }
    });
    x.restore();
  }

  // =================================================================================================================
  //  CLINIC: lower right quadrant from buccal (43 44 45 | 46 missing | 47 tipped mesially)
  // =================================================================================================================
  async buildClinic() {
    const S = this.clinic = new THREE.Scene(); S.background = this.bgTex; S.environment = this.env; this.lights(S, 0.9);
    const FDI = this.FDI = [43, 44, 45, 47], sp = this.spec, CL = sp.clinic;
    const loader = new GLTFLoader(), load = async (n) => { const g = await loader.loadAsync(TEETH + n + '/tooth.glb'); let m; g.scene.traverse((o) => { if (o.isMesh && !m) m = o; }); const geo = m.geometry.clone(); geo.rotateZ(Math.PI); geo.computeVertexNormals(); geo.computeBoundingBox(); return geo; };
    const G = {}; await Promise.all(FDI.map(async (n) => { G[n] = await load(n); }));
    const man = await Promise.all(FDI.map((n) => fetch(TEETH + n + '/manifest.json').then((x) => x.json())));
    this.cej = Object.fromEntries(man.map((m, i) => [FDI[i], m.validation.crown_height_est_mm])); this.rootL = Object.fromEntries(man.map((m, i) => [FDI[i], m.validation.root_length_est_mm]));
    const toothMat = (cej) => {
      const m = new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.38, clearcoat: 0.45, clearcoatRoughness: 0.25, sheen: 0.25, sheenColor: new THREE.Color('#fff4e2'), envMap: this.env, envMapIntensity: 0.7 });
      m.onBeforeCompile = (sh) => {
        sh.uniforms.uCej = { value: -cej };
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vLY;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLY = position.y;');
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vLY; uniform float uCej;')
          .replace('#include <color_fragment>', '#include <color_fragment>\nvec3 enam = vec3(0.86, 0.83, 0.78); vec3 root = vec3(0.80, 0.70, 0.55);\ndiffuseColor.rgb *= mix(enam, root, 1.0 - smoothstep(uCej - 1.2, uCej + 0.6, vLY));');
      };
      return m;
    };
    const wd = (n) => G[n].boundingBox.max.x - G[n].boundingBox.min.x, yB = CL.bracketY;
    const x45 = 0, x44 = wd(45) / 2 + wd(44) / 2, x43 = x44 + wd(44) / 2 + wd(43) / 2, x47 = -wd(45) / 2 - sp.space46_mm - wd(47) / 2;
    this.xs = { 43: x43, 44: x44, 45: x45, 47: x47 };
    const buccalZ = (g, y0, y1, xh) => { const p = g.attributes.position; let z = -1e9; for (let i = 0; i < p.count; i++) if (p.getY(i) > y0 && p.getY(i) < y1 && Math.abs(p.getX(i)) < xh) z = Math.max(z, p.getZ(i)); return z; };
    this.anc = new THREE.Group(); S.add(this.anc); this.g47 = new THREE.Group(); S.add(this.g47); this.teeth = {};
    const mk = (fdi, x, parent, band) => {
      const g = G[fdi], grp = new THREE.Group(), m = new THREE.Mesh(g, toothMat(this.cej[fdi])); m.castShadow = m.receiveShadow = true; m.name = `tooth ${fdi}`; grp.add(m);
      const zb = buccalZ(g, ...band); m.position.z = -zb; grp.position.x = x; this.teeth[fdi] = { grp, mesh: m, zb, g, x }; parent.add(grp); return grp;
    };
    for (const n of [43, 44, 45]) mk(n, this.xs[n], this.anc, [yB - 1.65, yB + 1.65, 1.7]);
    mk(47, 0, this.g47, [CL.tubeY - 1.3, CL.tubeY + 1.3, sp.tubeLen / 2 + 0.2]);
    this.CRl = { x: 0, y: -(this.cej[47] + CL.cr_root_fraction * this.rootL[47]) };   // schematic CR of 47 (local, upright)
    this.CR0 = { x: x47, y: this.CRl.y };
    // brackets 43-45 (0.022 x 0.028 slot), ligatures; passive SS 0.019 x 0.025 segment
    const metal = steel(this.menv, { rough: 0.22, color: '#d3d8df' });
    this.br = {}; const ligMat = () => new THREE.MeshPhysicalMaterial({ color: '#d9dee6', roughness: 0.45, envMap: this.env, transparent: true });
    for (const n of [43, 44, 45]) {
      const b = twinBracket(metal.clone(), { slotIn: sp.slot_in[0], depthIn: sp.slot_in[1], b: this.asec.b }); b.mesh.name = `bracket ${n}`; b.mesh.position.set(0, yB, 0); b.mesh.material.transparent = true; this.teeth[n].grp.add(b.mesh); this.br[n] = b;
      const lg = ligature(b, ligMat()); lg.name = `ligature ${n}`; lg.position.set(0, yB, 0); this.teeth[n].grp.add(lg); b.lig = lg;
    }
    this.zW = this.br[45].slotZ; this.yB = yB; this.zT = this.zW + CL.tubeZoff; this.bw = this.br[45].w;
    // 47 single buccal tube, lumen 0.022 x 0.028 in (cantilever 0.017 x 0.025 fits), lumen centre zT (molar offset)
    {
      const L = sp.tubeLen, hy = sp.tube_lumen_in[0] * 25.4 / 2, hz = sp.tube_lumen_in[1] * 25.4 / 2, w = 0.2, zT = this.zT, parts = [];
      const box = (x0, x1, y0, y1, z0, z1) => { const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0); g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); return g.toNonIndexed(); };
      parts.push(box(-L / 2 - 0.3, L / 2 + 0.3, -1.4, 1.4, 0, 0.32));
      parts.push(box(-L / 2, L / 2, -hy - w, hy + w, 0.3, zT - hz - w + 0.01));
      parts.push(box(-L / 2, L / 2, hy, hy + w, zT - hz - w, zT + hz + w)); parts.push(box(-L / 2, L / 2, -hy - w, -hy, zT - hz - w, zT + hz + w));
      parts.push(box(-L / 2, L / 2, -hy, hy, zT + hz, zT + hz + w)); parts.push(box(-L / 2, L / 2, -hy, hy, zT - hz - w, zT - hz));
      const tm = new THREE.Mesh(mergeGeometries(parts), metal.clone()); tm.material.transparent = true; tm.name = 'tube 47'; tm.position.set(0, CL.tubeY, 0); this.teeth[47].grp.add(tm); this.tube = tm;
      this.lumen = { hy, hz };
    }
    // stabilising archwire (in the anchor group)
    const ssMat = steel(this.menv, { rough: 0.3, color: '#aab1ba' }); ssMat.transparent = true;
    this.arch = new WireMesh3(this.asec, ssMat, { n: 120 }); this.arch.mesh.name = 'SS segment 43-45';
    this.archX = [x45 - this.bw / 2 - 1.0, x43 + this.bw / 2 + 1.2];
    this.arch.update((s) => ({ p: [s, yB, this.zW], t: [1, 0, 0], u: [0, 1, 0], v: [0, 0, 1] }), ...this.archX); this.anc.add(this.arch.mesh);
    // cantilever (world)
    this.cwire = new WireMesh3(this.sec, wireMaterial(this.menv), { n: 900 }); this.cwire.mesh.name = 'cantilever'; S.add(this.cwire.mesh);
    // ghost of the initial 47 (uprighting)
    this.ghostMat = new THREE.MeshBasicMaterial({ color: '#dce9f7', transparent: true, opacity: 0, depthWrite: false });
    this.ghost47 = new THREE.Mesh(this.teeth[47].g, this.ghostMat); this.ghost47.renderOrder = 5; S.add(this.ghost47);
    this.makeBone();
    // installed geometry: hook centre target (the curl wraps the archwire, its inner radius touches the two top edges)
    const Ri = this.spec.hookR - this.sec.b; this.hookDy = this.asec.a - Math.sqrt(Ri * Ri - this.asec.b * this.asec.b);
    // Weingart pliers (insertion): grip the step from buccal-mesial, tips just past the wire; jaws close across the step
    this.weing = LIBRARY.weingart(this.menv, { a: 0.4 }); this.weing.traverse((m) => { if (m.isMesh) { m.userData.tool = true; m.material = m.material.clone(); m.material.transparent = true; } }); this.weing.visible = false; S.add(this.weing);
    this.clinicCam = new THREE.PerspectiveCamera(24, W / H, 1, 3000);
  }
  /** INDIVIDUAL DESIGN from the case: attachment point = middle of the selected interbracket gap on the SS arch; the straight
   *  part Ls (working end + arm along the tube axis) is solved so that the passive hook lies exactly over that point.
   *  The riser height is the only chosen value (arm apical to the 44/45 brackets in the activated state). */
  designCase() {
    const sp = this.spec, xs = this.xs, bw = this.bw, gap = (m, d) => ({ x0: xs[d] + bw / 2, x1: xs[m] - bw / 2 });
    const g34 = gap(43, 44), g45 = gap(44, 45), sel = sp.attachment === '44-45' ? g45 : g34, alt = sel === g34 ? g45 : g34;
    const xAtt = (sel.x0 + sel.x1) / 2, T0 = this.tubePose(this.pose47(0));
    const yGoal = this.yB + this.hookDy + 0.036 - sp.activation_mm;   // passive hook height (activation apical to the arch)
    const shape = (al, La) => { sp.design.alpha_deg = al; sp.design.La = La; return shapeWithF(buildCantilever(sp), T0, 0); };
    const fitX = (al) => { let a = 8, b = 60; for (let k = 0; k < 50; k++) { const m = (a + b) / 2; if (shape(al, m).xh < xAtt) a = m; else b = m; } return (a + b) / 2; };
    let a0 = -15, a1 = 35; for (let k = 0; k < 40; k++) { const m = (a0 + a1) / 2; if (shape(m, fitX(m)).yh > yGoal) a0 = m; else a1 = m; }
    const al = +((a0 + a1) / 2).toFixed(3); sp.design.alpha_deg = al; sp.design.La = +fitX(al).toFixed(3); this.C = buildCantilever(sp);
    const pas = shapeWithF(this.C, T0, 0), ex = pas.at(this.C.S.clamp), stop = pas.at(this.C.S.b0), arm = pas.at(this.C.S.arm0), b1 = pas.at(this.C.S.b1);
    const axisY = (x) => T0.y + Math.tan(T0.h) * (x - T0.x);   // tube axis line (world)
    this.case = { sel: sp.attachment, gapSel: sel, gapAlt: alt, xAtt, xAlt: (alt.x0 + alt.x1) / 2, gapWidth_mm: sel.x1 - sel.x0, alpha_deg: al, La: sp.design.La,
      exit: { x: ex.x, y: ex.y }, stop: { x: stop.x, y: stop.y }, arm0: { x: arm.x, y: arm.y }, bend: { x: b1.x, y: b1.y }, exitToPoint_mm: (xAtt - ex.x) / Math.cos(T0.h), axisY, dropAtPoint_mm: this.yB - axisY(xAtt) };
  }
  /** schematic alveolar bone + gingiva (lower jaw): translucent slabs behind the buccal plane of the wires; roots inside */
  makeBone() {
    const S = this.clinic, xs = this.xs, c = this.cej, wd = (n) => this.teeth[n].g.boundingBox.max.x - this.teeth[n].g.boundingBox.min.x;
    let zMaxRoot = -1e9; for (const n of this.FDI) { const tt = this.teeth[n], p = tt.g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) < -c[n] - 1.5) zMaxRoot = Math.max(zMaxRoot, p.getZ(i) - tt.zb); }
    this.zBoneFront = Math.min(zMaxRoot + 0.5, this.zW - this.asec.b - 0.45);
    const X0 = xs[47] - wd(47) / 2 - 8, X1 = xs[43] + wd(43) / 2 + 7, x47c = this.CR0.x;
    const crest = [[X1, -c[43] - 1.6]];
    for (const n of [43, 44, 45]) crest.push([xs[n] + wd(n) / 2 - 0.6, -c[n] - 1.0], [xs[n], -c[n] - 1.8], [xs[n] - wd(n) / 2 + 0.6, -c[n] - 1.0]);
    const gap0 = xs[45] - wd(45) / 2, gap1 = x47c + wd(47) / 2; crest.push([gap0 - 2.5, -c[45] - 2.6], [(gap0 + gap1) / 2, -c[45] - 3.2], [gap1 + 2.0, -c[47] - 2.4]);
    crest.push([x47c, -c[47] - 1.3], [x47c - wd(47) / 2 + 0.5, -c[47] - 1.0], [X0, -c[47] - 2.0]); crest.sort((a, b) => b[0] - a[0]);
    const shapeOf = (top, yb) => { const sh = new THREE.Shape(); sh.moveTo(X1, yb); sh.lineTo(X1, top[0][1]); for (const v of new THREE.SplineCurve(top.map(([px, py]) => new THREE.Vector2(px, py))).getPoints(120)) sh.lineTo(v.x, v.y); sh.lineTo(X0, yb); sh.closePath(); return sh; };
    const geo = new THREE.ExtrudeGeometry(shapeOf(crest, -36), { depth: 9, bevelEnabled: true, bevelThickness: 2.2, bevelSize: 1.6, bevelSegments: 6, curveSegments: 40 });
    geo.translate(0, 0, this.zBoneFront - 9 - 2.2);
    const fade = (m, edgeY) => {
      m.onBeforeCompile = (sh) => {
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;').replace('#include <opaque_fragment>', `float fr = pow(1.0 - abs(dot(normalize(vViewPosition), normal)), 2.0); outgoingLight += vec3(0.55, 0.68, 0.85) * fr * 0.5;
          float edge = smoothstep(${edgeY.toFixed(1)}, ${(edgeY + 8).toFixed(1)}, vWP.y) * smoothstep(${X0.toFixed(1)}, ${(X0 + 7).toFixed(1)}, vWP.x) * (1.0 - smoothstep(${(X1 - 6).toFixed(1)}, ${X1.toFixed(1)}, vWP.x));
          diffuseColor.a *= (0.25 + 0.75 * fr) * edge;\n#include <opaque_fragment>`);
      };
    };
    const bm = new THREE.MeshPhysicalMaterial({ color: '#9fb3cc', emissive: '#5d7696', emissiveIntensity: 0.55, roughness: 0.7, transparent: true, opacity: 0, depthWrite: false, envMap: this.env, envMapIntensity: 0.2 });
    fade(bm, -36); this.bone = new THREE.Mesh(geo, bm); this.bone.renderOrder = 8; this.bone.name = 'bone'; S.add(this.bone);
    // gingiva: band over the crest (scalloped), thin slab in front of the bone, still lingual of the archwire and the cantilever
    const gtop = crest.map(([px, py]) => [px, py + 2.6]), gb = crest.map(([px, py]) => [px, py - 4.0]).reverse();
    const gs = new THREE.Shape(); gs.moveTo(gtop[0][0], gtop[0][1]); for (const v of new THREE.SplineCurve(gtop.map(([a, b]) => new THREE.Vector2(a, b))).getPoints(120)) gs.lineTo(v.x, v.y); for (const v of new THREE.SplineCurve(gb.map(([a, b]) => new THREE.Vector2(a, b))).getPoints(120)) gs.lineTo(v.x, v.y); gs.closePath();
    const gz1 = Math.min(this.zBoneFront + 0.8, this.zW - this.asec.b - 0.3), gg = new THREE.ExtrudeGeometry(gs, { depth: 1.0, bevelEnabled: true, bevelThickness: 0.5, bevelSize: 0.5, bevelSegments: 4, curveSegments: 40 }); gg.translate(0, 0, gz1 - 1.5);
    const gm = new THREE.MeshPhysicalMaterial({ color: '#e59a9a', emissive: '#7a3a44', emissiveIntensity: 0.35, roughness: 0.55, transparent: true, opacity: 0, depthWrite: false, envMap: this.env, envMapIntensity: 0.3 });
    fade(gm, -36); this.ging = new THREE.Mesh(gg, gm); this.ging.renderOrder = 9; this.ging.name = 'gingiva'; S.add(this.ging);
    this.zGingFront = gz1; this.zMaxRoot = zMaxRoot;
  }

  // ---------- clinic mechanics ---------------------------------------------------------------------------------------
  /** 47 pose (ILLUSTRATIVE): rotation theta about the schematic CR + extrusion ext; anchor intrusion */
  pose47(t) {
    const CL = this.spec.clinic, u = easeInOut((t - BIO.p[0]) / (BIO.p[1] - BIO.p[0]));
    return { th: -lerp(CL.tilt_deg, CL.upright_to_deg, u) * D2R, ext: CL.extrusion_mm * u, intr: CL.anchor_intrusion_mm * u, u };
  }
  toWorld47(P, p) { const c = Math.cos(P.th), s = Math.sin(P.th), dx = p.x - this.CRl.x, dy = p.y - this.CRl.y; return { x: this.CR0.x + c * dx - s * dy, y: this.CR0.y + P.ext + s * dx + c * dy }; }
  tubePose(P) { const q = this.toWorld47(P, { x: 0, y: this.spec.clinic.tubeY }); return { x: q.x, y: q.y, h: P.th }; }
  hookTarget(P) { return this.yB - (P?.intr ?? 0) + this.hookDy + 0.036; }   // +0.036: no penetration when the hook tilts during uprighting (QA)
  precomputeClinic() {
    const P0 = this.pose47(0); this.T0 = this.tubePose(P0);
    this.passive = shapeWithF(this.C, this.T0, 0);
    this.sol0 = solveHook(this.C, this.T0, this.hookTarget(P0)); this.L0 = loads(this.sol0, this.CR0);
    this.yLift = this.hookTarget(P0) + 1.2;
    this.ZB = 1.7;   // the free end rests in the vestibule buccal of the gingiva until the hook is placed over the arch
  }
  zfLift(Z) { const S = this.C.S, s0 = S.clamp, s1 = this.C.curl.s0; return Z <= 1e-4 ? null : (s) => { const u = clamp01((s - s0) / (s1 - s0)); return Z * (3 * u * u - u * u * u) / 2; }; }
  clinicState(t) {
    const C = this.C;
    if (t >= FIT.show[0] && t < SC.fit[1]) { const zf = this.zfLift(this.ZB); return { sol: this.passive, f3: rod3(C, this.passive.at, Math.PI, this.zT, zf), zf, phase: 'fit', alpha: 0.85 * win(t, FIT.show[0], SC.fit[1] - 0.05, 0.35, 0.3) }; }
    if (t < INS.cant[0]) return null;
    if (t < INS.passive[0]) {   // working end slides into the 47 tube along its axis (from mesial)
      const u = (t - INS.cant[0]) / (INS.cant[1] - INS.cant[0]), o = 9 * (1 - easeInOut(u)), T = { x: this.T0.x + Math.cos(this.T0.h) * o, y: this.T0.y + Math.sin(this.T0.h) * o, h: this.T0.h };
      const sol = shapeWithF(C, T, 0), zf = this.zfLift(this.ZB); return { sol, f3: rod3(C, sol.at, Math.PI, this.zT, zf), zf, phase: 'insert', alpha: smooth(u / 0.2) };
    }
    if (t < ACT.lift[0]) { const zf = this.zfLift(this.ZB); return { sol: this.passive, f3: rod3(C, this.passive.at, Math.PI, this.zT, zf), zf, phase: 'passive' }; }
    let y, Z = 0, phase;
    if (t < ACT.over[0]) { const u = (t - ACT.lift[0]) / (ACT.lift[1] - ACT.lift[0]); y = lerp(this.passive.yh, this.yLift, easeInOut(u)); Z = this.ZB; phase = 'lift'; }
    else if (t < ACT.drop[0]) { y = this.yLift; Z = this.ZB * (1 - easeInOut((t - ACT.over[0]) / (ACT.over[1] - ACT.over[0]))); phase = 'over'; }
    else if (t < ACT.drop[1]) { y = lerp(this.yLift, this.hookTarget(), easeInOut((t - ACT.drop[0]) / (ACT.drop[1] - ACT.drop[0]))); phase = 'drop'; }
    else if (t < BIO.p[0]) { return { sol: this.sol0, f3: rod3(C, this.sol0.at, Math.PI, this.zT), phase: 'loaded' }; }
    else { const P = this.pose47(t), sol = solveHook(C, this.tubePose(P), this.hookTarget(P)); return { sol, f3: rod3(C, sol.at, Math.PI, this.zT), phase: 'uprighting', P }; }
    const sol = solveHook(C, this.T0, y), zf = this.zfLift(Z);
    return { sol, f3: rod3(C, sol.at, Math.PI, this.zT, zf), zf, phase };
  }
  renderClinic(t) {
    const P = this.pose47(t);
    this.g47.rotation.z = P.th; const pos = { x: this.CR0.x + Math.sin(P.th) * this.CRl.y, y: this.CRl.y + P.ext - Math.cos(P.th) * this.CRl.y };
    this.g47.position.set(pos.x, pos.y, 0); this.anc.position.y = -P.intr;
    const show = (o, a) => { o.visible = a > 0.01; o.traverse((m) => { if (m.isMesh) { m.material.opacity = a; m.material.transparent = true; } }); };
    for (const n of this.FDI) show(this.teeth[n].mesh, 1);
    for (const n of [43, 44, 45]) { const b = this.br[n]; show(b.mesh, 1); b.mesh.position.z = 0; show(b.lig, 1); }
    show(this.tube, 1); this.tube.position.z = 0; show(this.arch.mesh, 1); this.arch.mesh.position.z = 0;
    this.bone.material.opacity = 0.55; this.bone.visible = true; this.ging.material.opacity = 0.5; this.ging.visible = true;
    // ghost of the initial molar during uprighting
    const ga = 0.22 * win(t, BIO.p[0] - 0.1, 99, 0.4, 0.1); this.ghostMat.opacity = ga; this.ghost47.visible = ga > 0.01;
    if (this.ghost47.visible) { const P0 = this.pose47(0), m = this.teeth[47].mesh; this.ghost47.rotation.z = P0.th; this.ghost47.position.set(this.CR0.x + Math.sin(P0.th) * this.CRl.y, this.CRl.y - Math.cos(P0.th) * this.CRl.y, m.position.z); }
    const st = this.clinicState(t); this.cstate = st; this.P47 = P;
    this.cwire.mesh.visible = !!st; if (st) { this.cwire.update(st.f3, 0, this.C.L); this.cwire.mesh.material.transparent = (st.alpha ?? 1) < 1; this.cwire.mesh.material.opacity = st.alpha ?? 1; }
    this.gstate = this.gaugeAt(t, st); this.wstate = this.weingAt(t, st);
    const C = this.clinicCam, k = camAt(this.clinicKeys(), t);
    C.position.set(...k.p); C.lookAt(...k.q); C.fov = k.f; C.updateProjectionMatrix(); C.updateMatrixWorld();
    if (!this.noRender) this.renderer.render(this.clinic, C);
  }
  clinicKeys() {
    if (this._ck) return this._ck;
    const K = (t, c, z, f = 24) => ({ t, p: [c[0], c[1], z], q: [c[0], c[1], 0], f });
    const wide = [-4.5, -11.5], arm = [-4.5, -11.5];
    this._ck = [K(0, wide, 262), K(SC.measure[1], wide, 262), K(FIT.show[0], wide, 262), K(SC.ins[0], wide, 262), K(INS.cant[0], wide, 262), K(INS.passive[1], wide, 262), K(ACT.lift[0], arm, 248), K(ACT.drop[1], arm, 248), K(ACT.forces[0] + 0.4, wide, 262), K(OUTRO_T0, wide, 262)];
    return this._ck;
  }
  /** Weingart pose: holds the straight arm 2 mm mesial of the tube exit (s = clamp + 2) while the working end slides into the tube */
  weingAt(t, st) {
    const W_ = this.weing, a = win(t, WEING.in[0], WEING.out[1], 0.25, 0.3);
    W_.visible = a > 0.01 && !!st; if (!W_.visible) return null;
    const sG = this.C.S.arm0 + 2, q = st.f3(sG), X = V3(q.t).normalize(), back = new THREE.Vector3(0.4, -0.35, 0.85).normalize();
    const Z = back.clone().negate().addScaledVector(X, back.dot(X)).normalize(), Y = new THREE.Vector3().crossVectors(Z, X).normalize();
    const away = 14 * (1 - easeOut(clamp01((t - WEING.in[0]) / (WEING.in[1] - WEING.in[0])))) + 14 * easeInOut(clamp01((t - WEING.out[0]) / (WEING.out[1] - WEING.out[0])));
    const open = t < WEING.in[1] ? PHI.weingart : t < WEING.out[0] ? 0 : PHI.weingart * easeOut(clamp01((t - WEING.out[0]) / 0.25));
    W_.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z)); W_.position.copy(V3(q.p)).addScaledVector(Z, -(W_.tipZ - 0.45)).addScaledVector(back, away);
    W_.setOpen(open); W_.traverse((m) => { if (m.isMesh) m.material.opacity = a; }); W_.updateMatrixWorld(true);
    return { a, grip: q.p };
  }
  /** schematic push-pull dynamometer under the free end (pushes it occlusally); the indicator moves, no value is shown */
  buildGauge() {
    const G = this.gauge = new THREE.Group(), m = (c, met = 0.9, r = 0.3) => new THREE.MeshStandardMaterial({ color: c, metalness: met, roughness: r, envMap: this.menv, transparent: true });
    const st = m('#cfd8e4'), dark = m('#3a4656', 0.6, 0.45), blue = m('#2478C7', 0.2, 0.35);
    const cyl = (r1, r2, L, mat) => { const g = new THREE.CylinderGeometry(r1, r2, L, 40); g.rotateZ(-Math.PI / 2); return new THREE.Mesh(g, mat); };
    const tip = cyl(0.25, 0.25, 2.6, st); tip.position.x = 1.3; G.add(tip);
    const fork = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.14, 10, 24, Math.PI), st); fork.rotation.set(0, Math.PI / 2, Math.PI / 2); fork.position.x = 0.0; G.add(fork);
    const nose = cyl(0.45, 1.3, 3.0, st); nose.position.x = 4.1; G.add(nose);
    const barrel = cyl(1.6, 1.6, 26, st); barrel.position.x = 18.6; G.add(barrel);
    const w_ = cyl(1.63, 1.63, 12, dark); w_.position.x = 16.0; G.add(w_);
    this.gaugeInd = cyl(1.68, 1.68, 0.8, blue); this.gaugeInd.position.x = 11.6; G.add(this.gaugeInd);
    for (let i = 0; i <= 6; i++) { const r = cyl(1.66, 1.66, 0.12, st); r.position.x = 11 + i * 1.6; G.add(r); }
    G.traverse((o) => { if (o.isMesh) o.userData.gauge = true; });
    G.visible = false; this.clinic.add(G);
    this.gaugeDir = new THREE.Vector3(0, -0.5, 0.87).normalize(); G.scale.setScalar(0.6);
  }
  gaugeAt(t, st) {
    const a = win(t, ACT.gauge[0], ACT.drop[1], 0.3, 0.25), G = this.gauge;
    G.visible = a > 0.01 && !!st; if (!G.visible) return null;
    const sG = this.C.S.b1 - 1.2, q = st.f3(sG), u = clamp01((t - ACT.lift[0]) / (ACT.lift[1] - ACT.lift[0])), inn = easeOut(clamp01((t - ACT.gauge[0]) / 0.35));
    const contact = new THREE.Vector3(q.p[0], q.p[1] - this.sec.a - 0.45, q.p[2]);
    G.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), this.gaugeDir); G.position.copy(contact).addScaledVector(this.gaugeDir, 10 * (1 - inn));
    G.traverse((o) => { if (o.isMesh) o.material.opacity = a; });
    this.gaugeInd.position.x = 11.6 + 5.0 * easeInOut(u) * (t < ACT.drop[0] ? 1 : 1 - easeInOut((t - ACT.drop[0]) / 0.45));
    return { a, contact };
  }

  // ---------- clinic overlays ------------------------------------------------------------------------------------------
  /** clinical start, attachment-point selection, individual measurement on the dentition, fit check (all THIS case) */
  overlayCase(t, C) {
    const x = this.ctx, cs = this.case, S = this.C.S, T0 = this.T0, yB = this.yB, zW = this.zW, zT = this.zT;
    const W3 = (px, py, pz = zW) => this.P(C, { x: px, y: py, z: pz });
    const top = (px) => ({ x: Math.min(940, Math.max(140, W3(px, yB).x)), y: 690 });
    // 0-3 s: the case
    const ca = win(t, 0.4, SC.case[1], 0.3, 0.25);
    if (ca > 0.01) {
      const T47 = this.tubePose(this.pose47(0)), x46 = (this.xs[45] - this.bw / 2 + T47.x + 2) / 2, p46 = W3(x46, yB + 1);
      this.tag({ x: p46.x, y: 700 }, '46 MISSING', { alpha: ca, dy: 0, color: '#ffffff', size: 30 });
      this.callout(W3(this.xs[47] + 1.5, yB + 4.5, 3), { x: 200, y: 610 }, '47 TIPPED MESIALLY', { alpha: ca * smooth((t - 0.8) / 0.3), size: 28, align: 'center' });
      this.callout(W3(T47.x, T47.y - 0.6, zT), { x: 210, y: 1360 }, 'TUBE 47', { alpha: ca * smooth((t - 1.2) / 0.3), size: 26 });
      this.callout(W3(this.xs[44], yB - 0.6), { x: 760, y: 1360 }, 'SS 0.019 × 0.025″ · 43–45', { alpha: ca * smooth((t - 1.5) / 0.3), size: 26 });
      const P0 = this.pose47(0), occ = this.toWorld47(P0, { x: 0, y: 1.0 }), apex = this.toWorld47(P0, { x: 0, y: -(this.cej[47] + this.rootL[47]) });
      axisLine(x, W3(occ.x, occ.y, 3), W3(apex.x, apex.y, 3), { alpha: ca * 0.8 * smooth((t - 0.8) / 0.3), dash: [10, 10], width: 3, color: 'rgba(220,232,248,0.9)' });
    }
    // 3-7 s: candidate attachment points on the stabilising arch
    const sa = win(t, SEL.show[0], SC.select[1], 0.25, 0.25);
    if (sa > 0.01) {
      const ch = smooth((t - SEL.choose[0]) / (SEL.choose[1] - SEL.choose[0])), alt = cs.sel === '43-44' ? '44–45' : '43–44';
      [[cs.xAtt, cs.sel.replace('-', '–'), true], [cs.xAlt, alt, false]].forEach(([px, lab, chosen], i) => {
        const p = W3(px, yB), a = sa * smooth((t - SEL.show[0] - 0.3 * i) / 0.3), on = chosen ? ch : 0, dim = chosen ? 1 : 1 - 0.55 * ch;
        x.save(); x.globalAlpha = a * dim; x.lineWidth = 4; x.strokeStyle = on > 0.5 ? INK.blue : '#ffffff'; x.fillStyle = on > 0.5 ? INK.blue2 : 'rgba(12,18,28,0.75)';
        x.beginPath(); x.arc(p.x, p.y, 14 + 5 * on, 0, 7); x.fill(); x.stroke(); x.restore();
        this.callout({ x: p.x, y: p.y - 22 }, { x: p.x, y: 650 + 52 * i }, lab, { alpha: a * dim, color: on > 0.5 ? INK.blue : '#ffffff', size: 30 });
      });
      const wa = win(t, SEL.why[0], SC.select[1], 0.25, 0.25);
      this.text(`CHOSEN: ${cs.sel.replace('-', '–')}`, 40, 1440, { a: wa, sp: 3, color: INK.blue });
      this.text('LONGER d → SAME MOMENT WITH LESS FORCE', 26, 1500, { w: 700, a: wa * smooth((t - SEL.why[0] - 0.3) / 0.3), sp: 2 });
      this.text('LESS EXTRUSION · LESS LOAD ON THE ANCHOR UNIT', 22, 1546, { w: 600, a: wa * smooth((t - SEL.why[0] - 0.7) / 0.3), sp: 2, color: INK.sub });
      this.text(`GAP ${cs.gapWidth_mm.toFixed(1)} mm BETWEEN BRACKETS · ROOM FOR THE HOOK`, 22, 1586, { w: 600, a: wa * smooth((t - SEL.why[0] - 1.1) / 0.3), sp: 2, color: INK.sub });
    }
    // 7-11 s: individual measurement on the dentition (numbered dimensions + legend in free space)
    if (t >= MEAS.tube[0] - 0.1 && t < SC.measure[1]) {
      const ax = (d) => ({ x: T0.x + Math.cos(T0.h) * d, y: T0.y + Math.sin(T0.h) * d });
      const half = this.spec.tubeLen / 2, endW = ax(-(half + this.spec.tubeOver)), exit = ax(half), foot = { x: cs.xAtt, y: cs.axisY(cs.xAtt) }, hk = { x: cs.xAtt, y: yB };
      const A = [MEAS.tube, MEAS.axis, MEAS.drop, MEAS.hook].map((m) => win(t, m[0], SC.measure[1], 0.25, 0.25));
      const n = { x: -Math.sin(T0.h), y: Math.cos(T0.h) }, off = (p, k) => ({ x: p.x + n.x * k, y: p.y + n.y * k, z: zT });
      this.dimLine(C, { ...endW, z: zT }, { ...exit, z: zT }, '', { side: 1, off: 2.6, alpha: A[0] });
      this.badge(this.P(C, off({ x: (endW.x + exit.x) / 2, y: (endW.y + exit.y) / 2 }, 5.2)), 1, { alpha: A[0] });
      const pE = W3(exit.x, exit.y, zT), pF = W3(cs.xAtt, cs.axisY(cs.xAtt), zT);
      x.save(); x.globalAlpha = A[1] * 0.8; x.setLineDash([10, 8]); x.strokeStyle = INK.blue; x.lineWidth = 2.5; x.beginPath(); x.moveTo(pE.x, pE.y); x.lineTo(pF.x, pF.y); x.stroke(); x.restore();
      this.dimLine(C, { ...exit, z: zT }, { ...foot, z: zT }, '', { side: -1, off: 2.4, alpha: A[1] });
      this.badge(this.P(C, off({ x: (exit.x + foot.x) / 2, y: (exit.y + foot.y) / 2 }, -5.0)), 2, { alpha: A[1] });
      this.dimLine(C, { x: cs.xAtt, y: cs.axisY(cs.xAtt), z: zW }, { ...hk, z: zW }, '', { side: 1, off: 2.4, alpha: A[2] });
      this.badge(W3(cs.xAtt + 4.6, (yB + cs.axisY(cs.xAtt)) / 2), 3, { alpha: A[2] });
      const ph = W3(hk.x, hk.y), kk = pxPerMm(C, hk, W, H);
      x.save(); x.globalAlpha = A[3]; x.strokeStyle = '#ffffff'; x.lineWidth = 3; x.beginPath(); x.arc(ph.x, ph.y, this.spec.hookR * kk + 6, 0, 7); x.stroke(); x.restore();
      this.badge({ x: ph.x, y: ph.y - this.spec.hookR * kk - 34 }, 4, { alpha: A[3], color: '#ffffff' });
      const rows = [[`IN TUBE ${S.clamp.toFixed(0)} mm (4 mm TUBE + 1 mm DISTAL)`], [`TUBE EXIT → POINT ${cs.exitToPoint_mm.toFixed(1)} mm (ALONG TUBE AXIS)`], [`Δ TUBE AXIS → ARCH ${cs.dropAtPoint_mm.toFixed(1)} mm`], [`HOOK ⌀ ${2 * this.spec.hookR} mm AROUND THE SS ARCH`]];
      rows.forEach(([r], i) => { const yy = 1290 + 50 * i; this.badge({ x: 120, y: yy }, i + 1, { alpha: A[i], color: i === 3 ? '#ffffff' : INK.blue }); this.tag({ x: 160, y: yy + 10 }, r, { alpha: A[i], dy: 0, color: '#ffffff', size: 26, align: 'left' }); });
      this.text(`→ STOP BEND ${this.spec.design.stopDeg}° · ARM ${cs.La.toFixed(1)} mm, ${cs.alpha_deg.toFixed(0)}° APICAL · RISER ${this.spec.riser} mm`, 24, 1520, { w: 700, a: A[3], sp: 1, color: INK.blue });
      this.text('WIRE LENGTH ≠ FORCE ARM d · DEMO VALUES, NOT UNIVERSAL', 22, 1566, { w: 600, a: A[1], sp: 2, color: INK.sub });
    }
    // 22-25 s: the finished cantilever is tried against the case
    const fa = win(t, FIT.show[0], SC.fit[1], 0.3, 0.25);
    if (fa > 0.01) {
      const pt = W3(cs.xAtt, yB + 9), pb = W3(cs.xAtt, yB - 16), hk = this.passive, off = Math.abs(hk.xh - cs.xAtt);
      x.save(); x.globalAlpha = fa * 0.85; x.setLineDash([8, 8]); x.strokeStyle = INK.blue; x.lineWidth = 2.5; x.beginPath(); x.moveTo(pt.x, pt.y); x.lineTo(pb.x, pb.y); x.stroke(); x.restore();
      this.tag(pt, `SELECTED POINT ${cs.sel.replace('-', '–')}`, { alpha: fa, dy: -24, color: INK.blue, size: 26 });
      const a2 = fa * smooth((t - FIT.hold[0]) / 0.3), sb = this.passive.at(this.C.S.b0);
      this.callout(W3(sb.x, sb.y, zT), { x: Math.max(160, W3(sb.x, sb.y, zT).x - 40), y: 1340 }, 'STOP BEND AT THE TUBE EDGE', { alpha: fa, color: INK.blue, size: 24 });
      this.text(`HOOK OVER THE POINT: ${off < 0.05 ? '✓' : off.toFixed(2) + ' mm'}`, 30, 1440, { a: a2, sp: 2 });
      this.text(`FREE END ${(this.hookTarget() - hk.yh).toFixed(1)} mm APICAL TO THE ARCH ✓`, 24, 1500, { w: 700, a: fa * smooth((t - FIT.hold[0] - 0.5) / 0.3), sp: 2, color: INK.sub });
    }
  }
  overlayClinic(t) {
    const C = this.clinicCam, x = this.ctx, st = this.cstate, k = pxPerMm(C, { x: -5, y: -8 }, W, H);
    this.overlayCase(t, C);
    if (t >= INS.passive[0] && t < ACT.lift[0] + 0.2) {   // passive: free end apical to the arch level
      const a = win(t, INS.passive[0], ACT.lift[0] + 0.2, 0.2, 0.2), hk = this.passive, pA = this.P(C, { x: hk.xh + 2.2, y: hk.yh, z: this.zT }), pB = this.P(C, { x: hk.xh + 2.2, y: this.hookTarget(), z: this.zT });
      x.save(); x.globalAlpha = a; x.setLineDash([8, 8]); x.strokeStyle = 'rgba(235,242,255,0.75)'; x.lineWidth = 2.5; x.beginPath(); x.moveTo(pB.x - 120, pB.y); x.lineTo(pB.x + 40, pB.y); x.stroke(); x.restore();
      arrow(x, pA, { x: 0, y: -1 }, Math.max(10, pA.y - pB.y - 6), { alpha: a * 0.9, color: INK.white, width: 5, headSize: 18 });
    }
    if (t >= ACT.gauge[0] && t < ACT.drop[1] + 0.3) {
      const a = win(t, ACT.lift[0] - 0.1, ACT.drop[1] + 0.3, 0.2, 0.25);
      this.text('DYNAMOMETER: READ AT ARCH LEVEL', 36, 1440, { w: 700, a, sp: 2 });
      this.text('NO VALIDATED FORCE VALUE FOR THIS DESIGN', 24, 1500, { w: 600, a: a * 0.85, sp: 2, color: INK.sub });
    }
    // activation: initial (passive) position as a translucent dashed line, the activated wire is the silver one
    const ga = win(t, ACT.lift[0], BIO.p[0] + 0.8, 0.3, 0.4);
    if (ga > 0.01) {
      const f = this.passiveF3 ?? (this.passiveF3 = rod3(this.C, this.passive.at, Math.PI, this.zT, this.zfLift(this.ZB)));
      x.save(); x.globalAlpha = ga * 0.6; x.setLineDash([10, 9]); x.strokeStyle = '#dce9f7'; x.lineWidth = 3; x.beginPath();
      for (let s = this.C.S.clamp; s <= this.C.L; s += 0.25) { const q = this.P(C, V3(f(s).p)); s === this.C.S.clamp ? x.moveTo(q.x, q.y) : x.lineTo(q.x, q.y); }
      x.stroke(); x.restore();
      const pe = this.P(C, V3(f(this.C.curl.s0).p)); this.callout({ x: pe.x, y: pe.y + 8 }, { x: Math.min(pe.x, 820), y: 1340 }, 'INITIAL (PASSIVE) POSITION', { alpha: ga * 0.85, size: 24, color: INK.sub });
    }
    // M = F x d: d = perpendicular distance from the tube centre to the line of action (vertical) at the hook
    const da = win(t, ACT.drop[1] + 0.4, BIO.p[0] + 1.2, 0.3, 0.3);
    if (da > 0.01 && st?.sol?.contact) {
      const tp = st.sol.tube, yd = Math.min(tp.y, this.yB) - 13.5, A = { x: tp.x, y: yd, z: this.zT }, B = { x: st.sol.xh, y: yd, z: this.zW }, pa = this.P(C, A), pb = this.P(C, B), pt = this.P(C, { x: tp.x, y: tp.y, z: this.zT }), ph = this.P(C, { x: st.sol.xh, y: this.yB, z: this.zW });
      x.save(); x.globalAlpha = da * 0.7; x.setLineDash([6, 8]); x.strokeStyle = INK.blue; x.lineWidth = 2; x.beginPath(); x.moveTo(pt.x, pt.y); x.lineTo(pa.x, pa.y); x.moveTo(ph.x, ph.y); x.lineTo(pb.x, pb.y); x.stroke(); x.restore();
      this.dimLine(C, A, B, 'd', { side: 1, off: 0, alpha: da, labelOff: 30, font: `800 40px ${F}` });
      this.text('M = F × d', 44, 1440, { a: da, sp: 3, color: INK.amber });
      this.text('d = PERPENDICULAR DISTANCE TUBE → LINE OF FORCE, NOT WIRE LENGTH', 22, 1500, { w: 600, a: da * 0.9, sp: 1, color: INK.sub });
    }
    // force system (one couple): directions from the statics, lengths relative (no magnitudes)
    const fa = win(t, ACT.forces[0], OUTRO_T0 + 0.1, 0.3, 0.3);
    if (fa > 0.01 && st?.sol?.contact) {
      const L = loads(st.sol), r = L.F / this.L0.F, tp = st.sol.tube, ptT = this.P(C, { x: tp.x, y: tp.y, z: this.zT }), kk = pxPerMm(C, tp, W, H);
      const lab = win(t, ACT.forces[0] + 0.1, BIO.p[0] + 1.6, 0.25, 0.3);
      arrow(x, { x: ptT.x, y: ptT.y - 1.4 * kk }, { x: 0, y: -1 }, Math.max(14, 5.0 * kk * r), { alpha: fa, color: INK.blue, width: 8, headSize: 26 });
      this.tag({ x: ptT.x, y: ptT.y - 1.4 * kk - 5.0 * kk * r }, 'EXTRUSIVE FORCE', { alpha: fa * lab, dy: -34, dx: 0, color: INK.blue, size: 28 });
      const mA = fa * (1 - smooth((t - BIO.p[0] - 0.8) / 0.6));
      momentArc(x, ptT, 3.0 * kk, Math.PI * 0.15, -(0.6 + 1.7 * Math.min(1.1, r)), { color: INK.amber, width: 7, alpha: mA, headSize: 24 });
      this.tag({ x: Math.max(250, ptT.x), y: ptT.y + 420 }, 'UPRIGHTING MOMENT', { alpha: mA * lab, dy: 0, color: INK.amber, size: 28 });
      const hp = this.P(C, { x: st.sol.xh, y: this.yB - (st.P?.intr ?? 0) + this.asec.a, z: this.zW });
      arrow(x, { x: hp.x, y: hp.y - 1.2 * kk - 5.0 * kk * r }, { x: 0, y: 1 }, Math.max(14, 5.0 * kk * r), { alpha: fa, color: INK.orange, width: 8, headSize: 26 });
      this.tag({ x: hp.x, y: hp.y - 1.2 * kk - 5.0 * kk * r }, 'REACTIVE INTRUSIVE FORCE', { alpha: fa * lab, dy: -36, dx: 0, color: INK.orange, size: 26 });
    }
    // uprighting: CR (schematic, gold), initial axis (faint, dashed), current axis, moment about the CR
    const ba = win(t, BIO.p[0] - 0.1, OUTRO_T0 + 0.1, 0.35, 0.3);
    if (ba > 0.01) {
      const P = this.P47, P0 = this.pose47(0), crW = this.toWorld47(P, this.CRl), apex = (Q) => this.toWorld47(Q, { x: 0, y: -(this.cej[47] + this.rootL[47]) }), occ = (Q) => this.toWorld47(Q, { x: 0, y: 1.0 });
      axisLine(x, this.P(C, { ...occ(P0), z: 3 }), this.P(C, { ...apex(P0), z: 3 }), { alpha: ba * 0.45, dash: [10, 10], width: 3, color: 'rgba(220,232,248,0.9)' });
      axisLine(x, this.P(C, { ...occ(P), z: 3 }), this.P(C, { ...apex(P), z: 3 }), { alpha: ba, width: 3.5 });
      const pc = this.P(C, { ...crW, z: 3 }); this.dot(pc, { r: 11, alpha: ba, color: INK.gold, glow: INK.gold }); this.tag(pc, 'CR', { alpha: ba, dx: -24, dy: 0, color: INK.gold, size: 28, align: 'right' });
      if (st?.sol?.contact) { const Lc = loads(st.sol, crW), rc = Lc.onToothAboutCR.M / this.L0.onToothAboutCR.M, mb = ba * smooth((t - BIO.p[0] - 0.6) / 0.6); momentArc(x, pc, 5.2 * k, Math.PI * 0.2, -(0.6 + 1.9 * Math.min(1.1, rc)), { color: INK.amber, width: 6, alpha: mb, headSize: 22 }); }
      this.text('SPACE FOR 46 OPENS', 40, 1440, { a: win(t, BIO.p[0] + 1.6, OUTRO_T0 + 0.1, 0.3, 0.3), sp: 3 });
      this.text('47 EXTRUDES · ANCHOR UNIT INTRUDES SLIGHTLY', 24, 1500, { w: 600, a: win(t, BIO.p[0] + 2.6, OUTRO_T0 + 0.1, 0.3, 0.3) * 0.9, sp: 2, color: INK.sub });
      this.text('FORCE DECAYS AS 47 UPRIGHTS · REACTIVATE · CR SCHEMATIC', 20, 1556, { w: 600, a: win(t, BIO.p[0] + 3.4, OUTRO_T0 + 0.1, 0.3, 0.3) * 0.75, sp: 2, color: INK.sub });
    }
  }

  // =================================================================================================================
  //  FRAME
  // =================================================================================================================
  renderFrame(i) { this.renderTime(i / FPS); }
  renderTime(t) {
    const x = this.ctx; x.clearRect(0, 0, W, H); this._tNow = t;
    const clinic = !isBench(t);
    if (clinic) { this.renderClinic(t); x.drawImage(this.renderer.domElement, 0, 0, W, H); }
    else {
      x.drawImage(this.bgC, 0, 0, W, H);
      this.renderBench(t);
      this.grid(t);
      x.drawImage(this.renderer.domElement, 0, 0, W, H);
    }
    const dips = [[SC.bending[0], 0.24], [SIDE[0], 0.14], [SIDE[1], 0.14], [SC.bending[1], 0.24]];
    const dip = Math.max(0, ...dips.map(([c, d]) => win(t, c - d, c + d, d, d)));
    if (dip > 0.01) { x.save(); x.globalAlpha = dip; x.drawImage(this.bgC, 0, 0, W, H); x.restore(); }
    const sb = win(t, SIDE[0], SIDE[1], 0.2, 0.2);   // caption backdrop over the plier in the side view
    if (sb > 0.01) { x.save(); x.globalAlpha = sb * 0.82; const g = x.createLinearGradient(0, 1230, 0, 1490); g.addColorStop(0, 'rgba(6,12,24,0)'); g.addColorStop(0.2, 'rgba(6,12,24,1)'); g.addColorStop(0.8, 'rgba(6,12,24,1)'); g.addColorStop(1, 'rgba(6,12,24,0)'); x.fillStyle = g; x.fillRect(0, 1230, W, 260); x.restore(); }
    if (clinic) { this.overlayClinic(t); this.toolCards(t); } else { this.overlayBench(t); this.toolCards(t); this.sequenceStrip(t); }
    this.typography(t);
    if (t < OUTRO_T0 + 0.9) drawTopCaption(x, 1 - smooth((t - OUTRO_T0) / 0.9), W);
    if (t >= OUTRO_T0) {
      const u = t - OUTRO_T0; drawOutro(x, u);
      const a = smooth((u - 1.2) / 0.45);
      if (a > 0.01) { x.save(); x.globalAlpha = a; x.fillStyle = '#ffffff'; x.font = `600 40px ${F}`; x.textAlign = 'center'; x.textBaseline = 'middle'; if ('letterSpacing' in x) x.letterSpacing = '16px'; x.fillText('WIRE LAB', W / 2 + 8, H * 0.455 + 118 + 92 + 86); x.restore(); }
    }
  }
  grab(mime = 'image/jpeg', q = 0.95) { return this.out.toDataURL(mime, q); }

  text(s, px, y, { w = 800, a = 1, color = '#ffffff', sp = 0, font = F, max = 960 } = {}) {
    const x = this.ctx; if (a <= 0.01) return; x.save(); x.globalAlpha = a; x.textAlign = 'center'; x.textBaseline = 'alphabetic';
    const fpx = fitFontPx(x, s, px, (q) => `${w} ${q}px ${font}`, sp, max);
    x.font = `${w} ${fpx}px ${font}`; if ('letterSpacing' in x) x.letterSpacing = `${sp}px`;
    x.shadowColor = 'rgba(0,0,0,0.85)'; x.shadowBlur = 16; x.fillStyle = color; x.fillText(s, W / 2 + sp / 2, y); x.restore();
  }
  typography(t) {
    const text = (...a) => this.text(...a);
    for (const [s, t0, t1, st] of TYPE) {
      const a = win(t, t0, t1, 0.22, 0.25); if (a <= 0.01) continue;
      const rise = (1 - easeOut((t - t0) / 0.35)) * 18;
      if (st === 'title') text(s, 112, 430 + rise, { a, sp: 8 });
      else if (st === 'title_b') text(s, 84, 556 + rise, { a, sp: 6, color: INK.blue });
      else if (st === 'title2s') text(s, 60, 440 + rise, { a, sp: 5 });
      else if (st === 'title2') text(s, 84, 440 + rise, { a, sp: 7 });
      else if (st === 'sub') text(s, 32, 510 + rise, { w: 700, a, sp: 3, color: INK.sub });
      else if (st === 'spec') text(s, 46, 1440 + rise, { w: 700, a, sp: 4 });
      else if (st === 'spec2') text(s, 46, 1510 + rise, { w: 700, a, sp: 4 });
      else if (st === 'note') text(s, 22, 1580 + rise, { w: 600, a: a * 0.8, sp: 3, color: INK.sub });
      else if (st === 'tag') text(s, 30, 700, { w: 700, a: a * 0.9, sp: 6, color: INK.sub });
    }
    for (const q of this.steps) { const a = win(t, q.t0 + 0.05, q.t1 + 0.1, 0.18, 0.2); if (a > 0.01) text(q.chip, 46, 1372, { a, sp: 4, color: INK.blue }); }
    for (const q of this.steps) { if (!q.formula) continue; const a = win(t, q.t0 + 0.05, q.t1 + 0.1, 0.18, 0.2); if (a > 0.01) text(q.formula, 34, 1440, { w: 800, a, sp: 2 }); }
  }

  // ---------- geometric QA (tools/qa.cjs) -------------------------------------------------------------------------
  qa({ dtBench = 0.05, dtClinic = 0.1 } = {}) {
    this.noRender = true; const C = this.C, rep = { bench: { frames: 0, hits: [], self: null, grips: [], static: [] }, template: {}, clinic: { frames: 0, hits: [], bone: [], ging: [], tube: [], hook: [], roots: [], teeth: [], gauge: [], weingart: [] } };
    for (let t = SC.bending[0]; t < SC.bending[1]; t += dtBench) {
      this.renderBench(t, false);
      const beaks = []; for (const p of Object.values(this.pliers)) if (p.visible) p.traverse((m) => { if (m.isMesh && m.userData.beak) beaks.push(worldTris(m)); });
      if (!beaks.length) continue; rep.bench.frames++;
      const pr = penetrations(this.wire.probes(0.85, 1), beaks); if (pr.count) rep.bench.hits.push({ t: +t.toFixed(2), ...pr });
    }
    // wire against itself (3D)
    const self = { frames: 0, worst_gap_mm: 1e9, hits: [] };
    for (let t = SC.bending[0]; t < SC.bending[1]; t += 0.1) {
      const { f3 } = this.benchAt(t), Q = []; for (let s = 0; s <= C.L; s += 0.1) Q.push([s, ...f3(s).p]); self.frames++;
      for (let i = 0; i < Q.length; i++) for (let j = i + 25; j < Q.length; j++) { const d = Math.hypot(Q[i][1] - Q[j][1], Q[i][2] - Q[j][2], Q[i][3] - Q[j][3]) - 2 * this.sec.b; if (d < self.worst_gap_mm) self.worst_gap_mm = +d.toFixed(4); if (d < 0 && self.hits.length < 5) self.hits.push({ t: +t.toFixed(2), s1: +Q[i][0].toFixed(1), s2: +Q[j][0].toFixed(1) }); }
    }
    rep.bench.self = self;
    for (const o of this.ops) {
      const f0 = this.benchAt(o.tB0).at, f1 = this.benchAt(o.tB1).at, g0 = f0(o.grip), g1 = f1(o.grip), u0 = f0(o.meas.s0), u1 = f1(o.meas.s0);
      rep.bench.static.push({ op: o.id, grip_drift_mm: +Math.hypot(g1.x - g0.x, g1.y - g0.y).toFixed(5), held_part_drift_mm: +Math.hypot(u1.x - u0.x, u1.y - u0.y).toFixed(5), grip_turn_deg: +((g1.h - g0.h) / D2R).toFixed(3) });
      rep.bench.grips.push({ op: o.id, shown_text: o.formula, measured_mm: +o.meas.len.toFixed(3), shown_mm: o.mm, shown_matches_model: Math.abs(o.meas.len - o.mm) < 0.051 });
    }
    // finished cantilever on the template: straight lengths measured on the bench shape
    const fT = this.benchAt(DONE[0] + 0.5), at = fT.at, S = C.S, len = (a, b) => Math.hypot(at(b).x - at(a).x, at(b).y - at(a).y);
    const hookPts = []; for (let s = C.curl.s0; s <= C.curl.s0 + C.R * Math.PI; s += 0.05) hookPts.push(fT.f3(s).p);
    const zs = hookPts.map((p) => p[2]);
    const hd = (a, b) => (at(b).h - at(a).h) / D2R, d0 = this.spec.design;
    rep.template = { note: 'THIS CASE ONLY (demo dentition); values follow from the measurement, not a template', attachment: this.spec.attachment, in_tube_mm: S.clamp,
      stop_bend_from_end_mm: +len(S.endA, S.b0).toFixed(3), stop_bend_deg: +hd(S.b0 - 0.05, S.stop0 + 0.05).toFixed(3), stop_drop_mm: +len(S.stop0, S.b0b).toFixed(3),
      arm_bend_deg: +hd(S.b0b - 0.05, S.arm0 + 0.05).toFixed(3), arm_descent_vs_working_end_deg: +(-hd(0.5, S.arm0 + 1)).toFixed(3), arm_mm: +len(S.arm0, S.b1).toFixed(3),
      riser_mm: +len(S.riser0, S.b2).toFixed(3), riser_vs_arm_deg: +hd(S.b1 - 0.05, S.riser0 + 0.05).toFixed(3), hook_centreline_diameter_mm: +(Math.max(...zs) - Math.min(...zs)).toFixed(3), wire_total_mm: +C.L.toFixed(2), blank_mm: +C.Lblank.toFixed(2),
      working_end_straightness_deg: +hd(0.01, S.b0 - 0.01).toFixed(4), design: { stopDeg: d0.stopDeg, stop: d0.stop, alpha_deg: d0.alpha_deg, La: d0.La } };
    const cs = this.case; rep.case = { attachment: cs.sel, gap_selected_mm: [+cs.gapSel.x0.toFixed(3), +cs.gapSel.x1.toFixed(3)], gap_width_mm: +cs.gapWidth_mm.toFixed(3), x_attachment: +cs.xAtt.toFixed(3), x_alternative: +cs.xAlt.toFixed(3),
      arm_descent_deg: cs.alpha_deg, arm_mm: cs.La, tube_exit_to_point_along_axis_mm: +cs.exitToPoint_mm.toFixed(3), drop_tube_axis_to_arch_at_point_mm: +cs.dropAtPoint_mm.toFixed(3), riser_mm: this.spec.riser,
      passive_hook_x_minus_point_mm: +(this.passive.xh - cs.xAtt).toFixed(4), passive_hook_below_arch_mm: +(this.hookTarget() - this.passive.yh).toFixed(3), activation_target_mm: this.spec.activation_mm,
      stop_bend_gap_to_tube_edge_mm: +(this.C.S.b0 - this.C.S.clamp).toFixed(3) };
    // clinic
    const lumen = this.lumen, boneT = worldTris(this.bone), gingT = worldTris(this.ging);
    for (let t = 0.05; t < OUTRO_T0; t += dtClinic) {
      if (isBench(t)) continue;
      this.renderClinic(t); rep.clinic.frames++; const st = this.cstate;
      const solids = []; this.clinic.traverse((m) => { if (m.isMesh && m.visible && !m.userData.gauge && !m.userData.tool && m !== this.cwire.mesh && m !== this.bone && m !== this.ging && m !== this.ghost47 && m.material.opacity > 0.5) solids.push(worldTris(m)); });
      if (st && this.cwire.mesh.visible) {
        const pr = this.cwire.probes(0.85, 1); const p1 = penetrations(pr, solids); if (p1.count) rep.clinic.hits.push({ t: +t.toFixed(2), phase: st.phase, ...p1 });
        const pb = penetrations(pr, [boneT]); if (pb.count) rep.clinic.bone.push({ t: +t.toFixed(2), phase: st.phase, count: pb.count });
        const pg = penetrations(pr, [gingT]); if (pg.count) rep.clinic.ging.push({ t: +t.toFixed(2), phase: st.phase, count: pg.count });
        if (st.phase !== 'insert' || t > INS.cant[1] - 0.05) {   // working end inside the 47 tube lumen (tube frame)
          const inv = new THREE.Matrix4().copy(this.tube.matrixWorld).invert(); let n = 0, ey = -1, ez = -1;
          for (const q of this.cwire.P) { const b = V3(q.p).applyMatrix4(inv); if (Math.abs(b.x) < this.spec.tubeLen / 2 - 0.05) { n++; ey = Math.max(ey, Math.abs(b.y) + this.sec.a - lumen.hy); ez = Math.max(ez, Math.abs(b.z - this.zT) + this.sec.b - lumen.hz); } }
          rep.clinic.tube.push({ t: +t.toFixed(2), samples: n, excess_y_mm: +ey.toFixed(4), excess_z_mm: +ez.toFixed(4) });
        }
        if (st.sol?.contact) {   // hook on the arch: inside the selected interbracket gap, contact gap at the archwire top
          const xh = st.sol.xh, gap0 = this.case.gapSel.x0, gap1 = this.case.gapSel.x1;
          let dmin = 1e9; const yA = this.yB - (st.P?.intr ?? 0); for (let s = C.curl.s0; s <= C.curl.s0 + C.R * Math.PI; s += 0.02) { const q = st.f3(s); const dy = Math.abs(q.p[1] - yA) - this.asec.a, dz = Math.abs(q.p[2] - this.zW) - this.asec.b; const d = Math.hypot(Math.max(0, dy), Math.max(0, dz)) - this.sec.b; dmin = Math.min(dmin, d); }
          rep.clinic.hook.push({ t: +t.toFixed(2), phase: st.phase, xh: +xh.toFixed(3), clear_to_distal_bracket_mm: +(xh - gap0 - this.sec.a).toFixed(3), clear_to_mesial_bracket_mm: +(gap1 - xh - this.sec.a).toFixed(3), offset_from_point_mm: +(xh - this.case.xAtt).toFixed(3), hook_to_arch_gap_mm: +dmin.toFixed(4), F_rel: +(st.sol.F / this.L0.F).toFixed(4) });
        }
      }
      // roots of 47 in bone; 47 vs 45 crowns
      const m47 = this.teeth[47].mesh, Pp = m47.geometry.attributes.position; m47.updateWorldMatrix(true, false); let nr = 0, ni = 0, nt = 0; const t45 = worldTris(this.teeth[45].mesh);
      for (let i = 0; i < Pp.count; i += 3) { const y = Pp.getY(i), q = new THREE.Vector3().fromBufferAttribute(Pp, i).applyMatrix4(m47.matrixWorld); if (y < -this.cej[47] - 2) { nr++; if (inside(boneT, q)) ni++; } if (inside(t45, q)) nt++; }
      rep.clinic.roots.push({ t: +t.toFixed(2), root_vertices: nr, inside_bone: ni, frac: +(ni / nr).toFixed(4) }); rep.clinic.teeth.push({ t: +t.toFixed(2), m47_in_45: nt });
      if (this.weing.visible) { let n = 0, ng = 0, nb = 0; this.weing.traverse((m) => { if (!m.isMesh) return; m.updateWorldMatrix(true, false); const G = m.geometry.attributes.position; for (let i = 0; i < G.count; i += 2) { const q = new THREE.Vector3().fromBufferAttribute(G, i).applyMatrix4(m.matrixWorld); if (solids.some((S2) => inside(S2, q))) n++; if (inside(gingT, q)) ng++; if (inside(boneT, q)) nb++; } }); rep.clinic.weingart.push({ t: +t.toFixed(2), in_teeth_appliances: n, in_gingiva: ng, in_bone: nb }); }
      if (this.gauge.visible) { let n = 0; this.gauge.traverse((m) => { if (!m.isMesh) return; m.updateWorldMatrix(true, false); const G = m.geometry.attributes.position; for (let i = 0; i < G.count; i += 2) { const q = new THREE.Vector3().fromBufferAttribute(G, i).applyMatrix4(m.matrixWorld); if (solids.some((S2) => inside(S2, q)) || inside(boneT, q)) n++; } }); rep.clinic.gauge.push({ t: +t.toFixed(2), gauge_vertices_inside: n }); }
    }
    rep.mech = this.mechReport();
    this.noRender = false; return rep;
  }
  mechReport() {
    const out = { units: 'EI = 1 (relative): only signs, ratios and mm are meaningful', initial: null, series: [] };
    const l0 = this.L0; out.initial = { F_rel: 1, on_tooth_force_y_sign: Math.sign(l0.onTooth.Fy), couple_sign_ccw: Math.sign(l0.onTooth.M), d_mm: +l0.d_mm.toFixed(3), MperF_tube_mm: +l0.MperF_tube_mm.toFixed(3), MperF_CR_mm: +l0.MperF_CR_mm.toFixed(3), arch_force_y_sign: Math.sign(l0.onArch.Fy), passive_hook_below_target_mm: +(this.hookTarget() - this.passive.yh).toFixed(3) };
    for (let t = BIO.p[0]; t <= BIO.p[1] + 1e-6; t += (BIO.p[1] - BIO.p[0]) / 6) {
      const P = this.pose47(t), tp = this.tubePose(P), sol = solveHook(this.C, tp, this.hookTarget(P)), crW = this.toWorld47(P, this.CRl), L = loads(sol, crW);
      out.series.push({ t: +t.toFixed(2), tilt_deg: +(-P.th / D2R).toFixed(2), F_rel: +(sol.F / l0.F).toFixed(4), M_tube_rel: +(L.onTooth.M / l0.onTooth.M).toFixed(4), M_CR_rel: +(L.onToothAboutCR.M / l0.onToothAboutCR.M).toFixed(4), d_mm: +L.d_mm.toFixed(3), xh: +sol.xh.toFixed(3) });
    }
    return out;
  }
}
