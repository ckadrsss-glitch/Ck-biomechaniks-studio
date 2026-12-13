// CK WIRE LAB · EP01 V4 — T-LOOP: HOW TO BEND IT. Deterministic Three.js film (window.CK contract). No voice-over.
//
// BENCH  — the wire plane is world XY, seen by a stable ORTHOGRAPHIC camera perpendicular to it, over a millimetre grid
//          (1 grid unit = 1 mm; the finished loop sits on the grid exactly like on the 1:1 template, docs/TEMPLATE_1to1.svg).
//          The plier NEVER moves while it bends: the part it holds stays still, the free part wraps around the working
//          surface (plastic arcs of wire.js). Which part is held follows the measurement (spec.holdEnd): the plier holds the
//          measured side, so its edge / step sits on the mark. Before every bend the measured straight length is drawn on the
//          wire; every number on screen is computed from designs/tloop.js, never typed in.
// CLINIC — upper right 13 · (14 extracted) · 15 · 16 from buccal; installation and activation are ELASTIC states.
// Evidence level: ILLUSTRATIVE (kinematic shapes, qualitative force system, no FEM, no force / moment numbers).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { BRAND, backgroundCanvas, drawOutro } from '/legacy/ck-biomechanics-3d/ck-core/web/brand.js';
import { drawTopCaption } from '/legacy/ck-biomechanics-3d/ck-core/web/caption.js';
import { fitFontPx } from '/legacy/ck-biomechanics-3d/ck-core/web/kinetic.js';
import { section, program, placed, lerpPose } from '/engines/wire-lab/wire.js';
import { buildTLoop, arcsFor, finalTheta, solveInstalled, elastic, loaded } from '/engines/wire-lab/designs/tloop.js';
import { studioEnv } from '/engines/wire-lab/stage.js';
import { WireMesh, wireMaterial } from '/engines/wire-lab/wiremesh.js';
import { LIBRARY, steel } from '/engines/wire-lab/pliers.js';
import { twinBracket, doubleTube, ligature } from '/engines/wire-lab/appliances.js';
import { worldTris, wireProbes, penetrations, inside } from '/engines/wire-lab/qa.js';
import { project, arrow, momentArc, bendMarker, trail, axisLine, pxPerMm } from '/engines/wire-lab/overlay.js';
import { DURATION, FPS, OUTRO_T0, SC, OPS, opTimes, HOOK, SHOW, DISP, PRE, INS, BIO, TYPE, SOURCES, clamp01, smooth, easeInOut, easeOut, lerp, win } from './timeline.js';

const W = BRAND.width, H = BRAND.height, F = 'Montserrat, sans-serif';
const TEETH = '/legacy/ck-biomechanics-3d/ck-assets/anatomy/teeth/zanatomy/';
const SPEC = '../assets/tloop.json';
const INK = { blue: '#4AA3FF', blue2: '#2478C7', orange: '#FF9A3C', red: '#E56B52', white: '#ffffff', sub: 'rgba(235,242,255,0.78)', ghost: '#BFD9F2' };
const D2R = Math.PI / 180;
const PHI = { nance: 18 * D2R, bird: 8 * D2R };
const PIP = { x: 640, y: 262, s: 400 };                       // picture-in-picture box (px): side view of the working step
const TOOLNAME = { nance: 'NANCE', bird: '139 BIRD BEAK' };
const fmt = (v) => v.toFixed(1);
const two = (n) => String(n).padStart(2, '0');

function cr(p0, p1, p2, p3, t) { const t2 = t * t, t3 = t2 * t; return 0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3); }
function camAt(keys, t) {
  if (t <= keys[0].t) return keys[0]; const n = keys.length; if (t >= keys[n - 1].t) return keys[n - 1];
  let i = 0; while (keys[i + 1].t < t) i++;
  const k0 = keys[Math.max(0, i - 1)], k1 = keys[i], k2 = keys[i + 1], k3 = keys[Math.min(n - 1, i + 2)];
  const u = easeInOut((t - k1.t) / (k2.t - k1.t));
  const m = (a) => [0, 1, 2].map((j) => cr(k0[a][j], k1[a][j], k2[a][j], k3[a][j], u));
  return { p: m('p'), q: m('q'), f: cr(k0.f, k1.f, k2.f, k3.f, u) };
}
function keyed(keys, t) {
  if (t <= keys[0][0]) return keys[0][1]; for (let i = 0; i + 1 < keys.length; i++) { const [a, va] = keys[i], [b, vb] = keys[i + 1]; if (t <= b) return lerp(va, vb, smooth((t - a) / Math.max(1e-6, b - a))); }
  return keys[keys.length - 1][1];
}
/** frame keys {t, cx, cy, h}: hold between keys, eased move */
function frameAt(keys, t) {
  if (t <= keys[0].t) return keys[0]; for (let i = 0; i + 1 < keys.length; i++) { const a = keys[i], b = keys[i + 1]; if (t <= b.t) { const u = easeInOut((t - a.t) / Math.max(1e-6, b.t - a.t)); return { cx: lerp(a.cx, b.cx, u), cy: lerp(a.cy, b.cy, u), h: lerp(a.h, b.h, u) }; } }
  return keys[keys.length - 1];
}

export class Film {
  constructor() { this.out = document.createElement('canvas'); this.out.width = W; this.out.height = H; this.ctx = this.out.getContext('2d'); }

  async init() {
    const R = this.renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, alpha: true });
    R.setSize(W, H, false); R.setPixelRatio(1); R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.12;
    R.outputColorSpace = THREE.SRGBColorSpace; R.localClippingEnabled = true; R.setClearColor(0x000000, 0);
    const pm = new THREE.PMREMGenerator(R); this.env = pm.fromScene(new RoomEnvironment(), 0.035).texture; this.menv = studioEnv(R);
    this.bgC = backgroundCanvas();
    this.bgTex = new THREE.CanvasTexture(this.bgC); this.bgTex.colorSpace = THREE.SRGBColorSpace;
    this.spec = await fetch(new URL(SPEC, import.meta.url)).then((x) => x.json());
    this.sec = section(this.spec.wire.section);
    this.T = buildTLoop(this.spec);
    this.HOLD = Object.fromEntries((this.spec.holdEnd || []).map((k) => [k, true]));
    // display / template pose: finished (not preactivated) loop centred on x = 0, arms on y = 0, loop up (+y)
    const T = this.T, f0 = placed(program(T.L, arcsFor(T, finalTheta(T, false))), 0, { x: 0, y: 0, h: Math.PI });
    this.A0 = { x: -f0(T.mid).x, y: 0, h: Math.PI };
    this.midPose0 = { ...f0(T.mid), x: 0 };
    this.schedule();
    this.buildBench();
    this.buildCards();
    await this.buildClinic();
    await Promise.all([document.fonts.load(`800 60px ${F}`), document.fonts.load(`600 30px ${F}`), document.fonts.load('500 28px Inter')]);
  }

  // =================================================================================================================
  //  SCHEDULE: ops (measure -> plier in -> close -> bend -> open -> out) and the rigid anchoring of the wire
  // =================================================================================================================
  schedule() {
    const T = this.T, byId = Object.fromEntries([...T.F, ...T.pre].map((b) => [b.id, b])), end = (b) => b.s0 + b.R * Math.abs(b.angle);
    const B = (id) => byId[id], sp = this.spec;
    // V4 continuous order from end A. Measured length before each bend [from, to] (material coordinates).
    // BEND 06: leg 2 cannot be gripped (leg 1 is 0.17 mm away) -> the plier grips the free end with its edge 5.6 mm from
    // corner 05: leg 5.0 + 0.6 mm of 90° arc that wraps around the edge on the loop side.
    const M = {
      F1: [0, B('F1').s0, 'END A'], F2: [end(B('F1')), B('F2').s0, 'CORNER 01'], F3: [end(B('F2')), B('F3').s0, 'CORNER 02'],
      F4: [end(B('F3')), B('F4').s0, 'END OF 180° 03'], F5: [end(B('F4')), B('F5').s0, 'END OF 180° 04'], F6: [end(B('F5')), end(B('F6')), 'CORNER 05'],
    };
    const r = (v) => v.toFixed(1), half = sp.legGap / 2;
    const WHY = {
      F1: `ARM ${r(B('F1').s0)} = ${r(sp.ibd / 2 - half - sp.rc)} TO THE ATTACHMENT + ${r(B('F1').s0 - (sp.ibd / 2 - half - sp.rc))}`,
      F2: `LEG ${r(T.legA[1] - T.legA[0])} · THE 5 mm STEP IS THE GAUGE`,
      F3: `${r(T.barA[1] - T.barA[0])} = ${r(sp.width / 2)} − ${r(T.Rt)} (r 180°) − ${r(half)} (½ GAP) − ${r(sp.rc)} (r 90°)`,
      F4: `${r(T.top[1] - T.top[0])} = ${r(sp.width)} − 2 × ${r(T.Rt)} (r 180°) → WIDTH ${r(sp.width)}`,
      F5: `${r(T.barP[1] - T.barP[0])} = SAME AS BEND 03 → SYMMETRIC`,
      F6: `${r(end(B('F6')) - end(B('F5')))} = LEG ${r(T.legP[1] - T.legP[0])} + ${r(B('F6').R * Math.PI / 2)} ARC AROUND THE EDGE`,
    };
    const DETAIL = {
      F1: 'EDGE ON THE MARK · HOLD ARM 1', F2: 'CORNER 01 AGAINST THE 5 mm STEP', F3: 'ROUND BEAK INSIDE THE BEND',
      F4: 'ROUND BEAK INSIDE · TOP OF THE T COMPLETE', F5: 'SLIM 3 mm TIP BETWEEN THE BARS · FREE END OVER THE LOOP', F6: 'GRIP THE FREE END · EDGE ON THE MARK · PLIER TURNS WITH IT',
      P1: 'HOLD ARM 1 · EDGE AT CORNER 01', P2: 'HOLD ARM 2 · EDGE AT CORNER 06',
    };
    const nOf = Object.fromEntries(OPS.filter((o) => o.n).map((o) => [o.id, o.n]));
    this.ops = OPS.map((o) => {
      const b = B(o.id), hold = !!this.HOLD[o.id], m = M[o.id], deg = Math.round(Math.abs(b.angle) / D2R);
      const op = { ...o, ...opTimes(o), b, hold, deg, grip: hold ? end(b) : b.s0, detail: DETAIL[o.id], why: WHY[o.id] };
      if (m) op.meas = { s0: m[0], s1: m[1], len: Math.abs(m[1] - m[0]), from: m[2] };
      const step = o.tool === 'nance' ? ` · STEP ${o.step}` : '';
      if (o.pre) { op.chip = `PREACTIVATION · CORNER ${two(nOf[b.corner])}`; op.formula = `NANCE${step} → +${deg}° OVERBEND`; }
      else { op.chip = `BEND ${two(o.n)} · ${deg}°`; op.formula = `${fmt(op.meas.len)} mm → ${TOOLNAME[o.tool]}${step} → ${deg}°`; }
      return op;
    });
    const res = {
      F1: `ARM 1 = ${fmt(B('F1').s0)} mm · LEG 1 STARTED`, F2: `LEG 1 = ${fmt(T.legA[1] - T.legA[0])} mm`, F3: `LOWER BAR 1 = ${fmt(T.barA[1] - T.barA[0])} mm · 180° r ${fmt(T.Rt)}`,
      F4: `UPPER BAR ${fmt(T.top[1] - T.top[0])} · WIDTH ${fmt(this.spec.width)} mm · T COMPLETE`, F5: `LOWER BAR 2 = ${fmt(T.barP[1] - T.barP[0])} mm · LEG 2 STARTED`,
      F6: `LEG 2 = ${fmt(T.legP[1] - T.legP[0])} mm · ARM 2 = ${fmt(T.L - end(B('F6')))} mm`,
      P1: 'ARM 1 TILTS 20° · LEG 1 STAYS STRAIGHT', P2: 'ARM 2 TILTS 20° · LEG 2 STAYS STRAIGHT',
    };
    for (const o of this.ops) o.result = res[o.id];
    this.ops.forEach((o, i) => {
      const prev = this.ops.slice(0, i).reverse().find((q) => q.tool === o.tool), next = this.ops.slice(i + 1).find((q) => q.tool === o.tool);
      o.prevSame = prev && o.tIn0 - prev.tL < 1.0 ? prev : null; o.nextSame = next && next.tIn0 - o.tL < 1.0 ? next : null;
      o.swap = !o.pre && i > 0 && this.ops[i - 1].tool !== o.tool;
    });
    // anchoring: the formed part never moves (end A fixed) during fabrication; for preactivation the T stays still
    // and the arms (with the plier that holds them) tilt.
    const p1 = this.ops.find((o) => o.id === 'P1');
    const ev = [{ t0: -1, s: 0, pose: this.A0 }];
    const fP = placed(this.progAt(p1.tIn0), 0, this.A0);
    ev.push({ t0: p1.tIn0, s: T.mid, pose: fP(T.mid) });
    this.events = ev;
    // free end lifted over the formed half: BEND 04 start -> BEND 05 end (+ settle)
    const o4 = this.ops.find((o) => o.id === 'F4'), o5 = this.ops.find((o) => o.id === 'F5');
    this.lift = { s0: B('F5').s0, ramp: 0.55, h: sp.lift?.h ?? 0.8, keys: [[o4.tB0, 0], [lerp(o4.tB0, o4.tB1, 0.45), 1], [o5.tB1, 1], [o5.tB1 + 0.3, 0]] };
  }
  eventAt(t, ev = this.events) {
    let e = ev[0]; for (const q of ev) if (q.t0 <= t) e = q;
    return { s: e.s, p: e.pose };
  }
  /** out-of-plane offset of the free end (mm) at time t */
  zfAt(t) {
    const L = this.lift, A = L ? keyed(L.keys, t) : 0;
    if (A <= 1e-4) return null;
    return (s) => A * L.h * smooth((s - L.s0) / L.ramp);
  }
  thetaAt(t) { const th = {}; for (const o of this.ops) th[o.id] = o.b.angle * easeInOut((t - o.tB0) / (o.tB1 - o.tB0)); return th; }
  progAt(t) { return program(this.T.L, arcsFor(this.T, this.thetaAt(t), this.HOLD)); }
  wireAt(t) { const e = this.eventAt(t); return placed(this.progAt(t), e.s, e.p); }
  /** grip frame of an op: working point and heading of X' (from the held side toward the bent side) */
  gripFrame(o, f) { const g = f(o.grip); return { x: g.x, y: g.y, h: g.h + (o.hold ? Math.PI : 0) }; }
  rig(g, x, y, z = 0) { const c = Math.cos(g.h), s = Math.sin(g.h); return new THREE.Vector3(g.x + c * x - s * y, g.y + s * x + c * y, z); }

  // =================================================================================================================
  //  BENCH
  // =================================================================================================================
  buildBench() {
    const S = this.bench = new THREE.Scene(); S.background = null; S.environment = this.env;
    this.lights(S);
    this.wireMat = wireMaterial(this.menv);
    this.wire = new WireMesh(this.sec, this.wireMat, { maxLen: this.T.L + 1 }); S.add(this.wire.mesh);
    const gm = new THREE.MeshBasicMaterial({ color: INK.ghost, transparent: true, opacity: 0, depthWrite: false });
    this.ghost = new WireMesh(this.sec, gm, { maxLen: this.T.L + 1 }); S.add(this.ghost.mesh);
    const a = this.sec.a;
    this.pliers = {
      nance: LIBRARY.nance(this.menv, { a, edgeR: this.spec.rc - a, thick: this.spec.nance?.thick }),
      bird: LIBRARY.bird(this.menv, { a, rBeak: this.spec.barGap / 2 - a, side: 1 }),
    };
    for (const p of Object.values(this.pliers)) { p.visible = false; S.add(p); }
    this.ortho = new THREE.OrthographicCamera(-10, 10, 10, -10, 1, 2000);
    this.persp = new THREE.PerspectiveCamera(28, W / H, 1, 3000);
    this.pipC = new THREE.PerspectiveCamera(26, W / H, 1, 2000);
    this.clipBack = [new THREE.Plane(new THREE.Vector3(0, 0, 1), 9)];
    this.fabProg = program(this.T.L, arcsFor(this.T, finalTheta(this.T, false)));
  }
  lights(S, k = 1) {
    S.add(new THREE.AmbientLight('#9fb4d6', 0.25 * k));
    const key = new THREE.DirectionalLight('#fff6ea', 2.2 * k); key.position.set(-40, 60, 80); S.add(key);
    const rimL = new THREE.DirectionalLight('#7fb2ff', 2.6 * k); rimL.position.set(-80, 10, -60); S.add(rimL);
    const rimR = new THREE.DirectionalLight('#a9cbff', 2.0 * k); rimR.position.set(90, 30, -50); S.add(rimR);
    const fill = new THREE.DirectionalLight('#dfe8ff', 0.6 * k); fill.position.set(60, -40, 70); S.add(fill);
  }
  /** pose of plier k at time t. v: 0 away (slid out below the frame, behind the plane), 1 retracted 8 mm behind the
   *  wire plane under the grip, 2 engaged (wire between the beaks at the working step). Returns {o, g, v} or null. */
  plierPose(k, t, f) {
    const p = this.pliers[k], ops = this.ops.filter((o) => o.tool === k);
    let o = ops.find((q) => t >= q.tIn0 && t <= q.tL), g, v = 0, open = PHI[k];
    const first = this.ops[0];
    if (k === first.tool && t < first.tIn1) {                 // hook + scene 2: the Nance plier is brought to BEND 01 and waits there
      o = first; g = this.gripFrame(o, f); v = keyed([[HOOK.plierIn[0], 0], [HOOK.plierIn[0] + 0.55, 1], [HOOK.plierIn[1], 2]], t);
      open = keyed([[SHOW.whole[0] + 0.15, PHI[k]], [SHOW.whole[0] + 0.55, 0.0], [SHOW.whole[0] + 0.8, 0.0], [SHOW.whole[1] - 0.1, PHI[k]]], t);
    } else if (o) {
      g = this.gripFrame(o, f);
      v = keyed(o.prevSame ? [[o.tIn0, 1], [o.tIn1, 2]] : [[o.tIn0, 0], [lerp(o.tIn0, o.tIn1, 0.55), 1], [o.tIn1, 2]], t);
      if (o.pre) {
        // overbent corner: the bent leg leans back over the beak, so the plier first slides back off the wire along
        // its beak axis, and opens only behind the wire plane (opening in place would sweep the beak into the leg)
        if (t > o.tB1) v = keyed(o.nextSame ? [[o.tB1, 2], [o.tO, 1]] : [[o.tB1, 2], [o.tO, 1], [o.tL, 0]], t);
        open = keyed([[o.tC0, PHI[k]], [o.tC1, 0], [o.tO, 0], [o.tO + 0.12, PHI[k]]], t);
      } else {
        if (t > o.tO) v = keyed(o.nextSame ? [[o.tO, 2], [o.tL, 1]] : [[o.tO, 2], [lerp(o.tO, o.tL, 0.45), 1], [o.tL, 0]], t);
        open = keyed([[o.tC0, PHI[k]], [o.tC1, 0], [o.tB1, 0], [o.tO, PHI[k]]], t);
      }
    } else {                                                   // transit between two close ops of the same plier
      const prev = ops.filter((q) => q.tL < t).pop();
      if (prev && prev.nextSame && t < prev.nextSame.tIn0) {
        const n = prev.nextSame, u = easeInOut((t - prev.tL) / (n.tIn0 - prev.tL)); g = lerpPose(this.gripFrame(prev, f), this.gripFrame(n, f), u); v = 1; o = n;
        g.zs = lerp(this.stepZ(prev.step), this.stepZ(n.step), u);
      }
    }
    p.visible = !!g && v > 0.01;
    if (!p.visible) return null;
    const back = v >= 1 ? (2 - v) * 8 : 8, slide = v >= 1 ? 0 : (1 - v) * 80;
    const zs = g.zs ?? (k === 'nance' ? this.stepZ(o?.step) : 0);            // working step of the Nance in the wire plane
    p.position.set(g.x, g.y - slide, -back - zs); p.quaternion.setFromAxisAngle(new THREE.Vector3(0, 0, 1), g.h); if (k === 'nance') p.mandrel = o?.innerStill ? 1 : 0; p.setOpen(open);
    p.updateMatrixWorld(true);
    return { o, g, v, zs, engaged: v > 1.98 };
  }
  stepZ(w = 5) { const L = this.pliers.nance.steps.find((q) => q.w === w) ?? this.pliers.nance.steps[2]; return (L.z0 + L.z1) / 2; }
  renderBench(t, cam = true) {
    const T = this.T, f = this.wireAt(t), zf = this.zfAt(t);
    this.wire.update(f, 0, T.L, zf); this.benchF = f; this.benchZ = zf;
    // hook: the finished loop as a ghost (template position); scene 5: the fabricated shape under the preactivated loop
    const ga = win(t, HOOK.ghost[0], HOOK.ghost[1], 0.18, 0.3) * 0.45, pa = win(t, PRE.ghost[0], SC.pre[1] + 0.15, 0.3, 0.12) * 0.5;
    this.ghost.mesh.visible = ga > 0.01 || pa > 0.01;
    if (this.ghost.mesh.visible) { this.ghost.update(placed(this.fabProg, T.mid, this.midPose0), 0, T.L, () => -0.6); this.ghost.mesh.material.opacity = Math.max(ga, pa); }
    this.active = {};
    for (const k of Object.keys(this.pliers)) this.active[k] = this.plierPose(k, t, f);
    if (!cam) return;
    const C = t >= SC.tool[0] && t < SC.tool[1] ? this.showCam(t) : this.orthoCam(t);
    this.benchCam = C;
    // top view: the handles and hinge lie far behind the wire plane and would cover the work area; the ortho pass
    // shows the beaks only (cut 9 mm behind the plane). The whole plier is shown in scene 2 and in the side window.
    if (!this.noRender) { this.renderer.clippingPlanes = C === this.ortho ? this.clipBack : []; this.renderer.render(this.bench, C); this.renderer.clippingPlanes = []; }
  }
  // ---------- cameras --------------------------------------------------------------------------------------------------
  frameKeys() {
    if (this._fk) return this._fk;
    const K = [], at = (t, cx, cy, h) => K.push({ t, cx, cy, h });
    at(0, -15.5, 1.5, 118); at(SC.hook[1], -15.5, 1.5, 118);
    const fab = this.ops.filter((q) => !q.pre);
    fab.forEach((o, i) => {
      const f = this.wireAt(o.tIn0 + 0.01), pts = [f(o.meas.s0), f(o.meas.s1), f(o.grip)]; if (o.id === 'F6') pts.push(f(this.T.mid));
      const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y), dx = Math.max(...xs) - Math.min(...xs), dy = Math.max(...ys) - Math.min(...ys);
      const h = Math.max(o.tool === 'bird' ? 30 : 32, (dx + 9) * H / W, dy + 18, (dy + 3) / (o.id === 'F6' ? 0.24 : 0.3));
      const cx = (Math.max(...xs) + Math.min(...xs)) / 2, cy = (Math.max(...ys) + Math.min(...ys)) / 2 - (o.id === 'F6' ? 0.0 : 0.06) * h;
      at(i ? o.t + 0.15 : SC.tool[1] - 0.01, cx, cy, h); at(o.tL - 0.45, cx, cy, h);
    });
    at(SC.check[0] + 0.4, 1.2, 3.6, 34); at(SC.check[1] - 0.15, 1.2, 3.6, 34);
    at(SC.pre[0] + 0.2, 0, 2.2, 46); at(SC.pre[1], 0, 2.2, 46);
    return (this._fk = K);
  }
  orthoCam(t) {
    const C = this.ortho, k = frameAt(this.frameKeys(), t), hh = k.h / 2, hw = hh * W / H;
    C.left = -hw; C.right = hw; C.top = hh; C.bottom = -hh; C.position.set(k.cx, k.cy, 400); C.up.set(0, 1, 0); C.lookAt(k.cx, k.cy, 0);
    C.updateProjectionMatrix(); C.updateMatrixWorld(); this.frame = { ...k, hw, hh }; return C;
  }
  /** scene 2: whole plier seen along the hinge axis (handles, hinge, beaks), then the stepped beak from the side */
  showCam(t) {
    const g = this.gripFrame(this.ops[0], this.benchF), u = easeInOut((t - (SHOW.steps[0] - 0.35)) / 0.8);
    const pos = [lerp(-260, -3.0, u), lerp(-40, 30, u), lerp(-56, 1.6, u)], tgt = [lerp(0, -3.0, u), 0, lerp(-36, 0.9, u)];
    const C = this.persp; C.fov = 28; C.position.copy(this.rig(g, ...pos)); C.up.set(0, 0, 1); C.lookAt(this.rig(g, ...tgt)); C.updateProjectionMatrix(); C.updateMatrixWorld();
    this.frame = null; return C;
  }
  /** picture-in-picture: side view of the working step (rig frame of the op) */
  pipCam(g, step = 5, zs = 0) {
    const cx = -(Math.max(step, 4.4) / 2 + 0.3), cz = 0.6 - zs * 0.55;
    const C = this.pipC; C.position.copy(this.rig(g, cx, 38, cz + 0.4)); C.up.set(0, 0, 1); C.lookAt(this.rig(g, cx, 0, cz)); C.updateProjectionMatrix(); C.updateMatrixWorld(); return C;
  }

  // ---------- bench overlays ------------------------------------------------------------------------------------------
  P(cam, p) { return project(cam, p, W, H); }
  grid(t) {
    const fr = this.frame; if (!fr) return;
    const a = (1 - win(t, SC.tool[0] - 0.2, SC.tool[1] + 0.2, 0.2, 0.2)) * (1 - smooth((t - (SC.pre[1] - 0.1)) / 0.2));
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
    // scale bar 5 mm (lower left) — readable without sound
    const L = 5 * k, x0 = 70, y0 = 1290;
    if (L < 420) { x.globalAlpha = a * 0.9; x.strokeStyle = INK.blue; x.lineWidth = 3; x.beginPath(); x.moveTo(x0, y0); x.lineTo(x0 + L, y0); for (let i = 0; i <= 5; i++) { x.moveTo(x0 + i * k, y0 - (i % 5 ? 7 : 13)); x.lineTo(x0 + i * k, y0); } x.stroke();
      x.font = `600 24px ${F}`; x.fillStyle = INK.sub; x.textBaseline = 'bottom'; x.fillText('5 mm', x0 + L + 12, y0 + 10); }
    x.restore();
  }
  /** dimension line along a straight wire segment (world points), offset to one side, label in mm */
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
      x.fillText(label, (pa.x + pb.x) / 2 + nx * labelOff * (Math.abs(nx) > 0.5 ? 2.0 : 1), (pa.y + pb.y) / 2 + ny * labelOff); }
    x.restore();
  }
  tag(p, s, { dx = 0, dy = -44, alpha = 1, color = INK.sub, size = 24, align = 'center' } = {}) {
    if (alpha <= 0.01) return; const x = this.ctx; x.save(); x.globalAlpha = alpha; x.font = `700 ${size}px ${F}`; x.textAlign = align; x.textBaseline = 'middle';
    if ('letterSpacing' in x) x.letterSpacing = '2px'; x.shadowColor = 'rgba(0,0,0,0.9)'; x.shadowBlur = 10; x.fillStyle = color; x.fillText(s, p.x + dx, p.y + dy); x.restore();
  }
  dot(p, { r = 8, alpha = 1, color = '#ffffff' } = {}) { if (alpha <= 0.01) return; const x = this.ctx; x.save(); x.globalAlpha = alpha; x.fillStyle = color; x.shadowColor = INK.blue; x.shadowBlur = 14; x.beginPath(); x.arc(p.x, p.y, r, 0, 7); x.fill(); x.restore(); }
  /** blue tick across the wire at material point s (the mark) */
  mark(cam, f, s, alpha) {
    if (alpha <= 0.01) return; const q = f(s), n = { x: -Math.sin(q.h), y: Math.cos(q.h) }, k = 1.0;
    const a = this.P(cam, { x: q.x + n.x * k, y: q.y + n.y * k }), b = this.P(cam, { x: q.x - n.x * k, y: q.y - n.y * k }), x = this.ctx;
    x.save(); x.globalAlpha = alpha; x.strokeStyle = INK.blue; x.lineWidth = 5; x.shadowColor = INK.blue; x.shadowBlur = 14; x.lineCap = 'round'; x.beginPath(); x.moveTo(a.x, a.y); x.lineTo(b.x, b.y); x.stroke(); x.restore();
  }
  /** outline of the working step of the Nance (both beaks) in the top view, x' in [-w, 0] */
  stepOutline(cam, g, w, alpha, label, tt = 1.15) {
    if (alpha <= 0.01) return; const a = this.sec.a, x = this.ctx;
    const c = [[-w, -(a + tt)], [0, -(a + tt)], [0, a + tt], [-w, a + tt]].map(([u, v]) => this.P(cam, this.rig(g, u, v, 0.6)));
    x.save(); x.globalAlpha = alpha; x.strokeStyle = INK.blue; x.lineWidth = 3.5; x.shadowColor = INK.blue; x.shadowBlur = 16; x.setLineDash([12, 7]);
    x.beginPath(); c.forEach((p, i) => (i ? x.lineTo(p.x, p.y) : x.moveTo(p.x, p.y))); x.closePath(); x.stroke(); x.restore();
    if (label) { const m = { x: (c[2].x + c[3].x) / 2, y: (c[2].y + c[3].y) / 2 }, m2 = { x: (c[0].x + c[1].x) / 2, y: (c[0].y + c[1].y) / 2 }, top = m.y < m2.y ? m : m2;
      this.tag(top, label, { dy: -30, color: INK.blue, size: 26, alpha }); }
  }
  /** turning direction of the free side on screen: start angle (canvas) and sweep sign */
  turnDir(o, g) {
    const cam = this.benchCam, p = this.P(cam, g), q = this.P(cam, this.rig(g, 2, 0, 0));
    const start = Math.atan2(q.y - p.y, q.x - p.x);
    const rot = o.hold ? -Math.sign(o.b.angle) : Math.sign(o.b.angle);      // world rotation of the free side (+ = CCW)
    return { p, start, dir: -rot };                                         // canvas: CCW on screen = negative sweep
  }
  overlayBench(t) {
    const x = this.ctx, C = this.benchCam, f = this.benchF;
    if (t >= SC.tool[0] && t < SC.tool[1]) return this.overlayShow(t);
    for (const o of this.ops) {
      if (t < o.tM0 - 0.05 || t > o.tL + 0.3) continue;
      const g = this.gripFrame(o, f);
      // 1) measurement: start point -> length along the wire -> mark (= working point of the plier)
      if (o.meas) {
        const a = win(t, o.tM0, o.tB0 + 0.1, 0.2, 0.3), grow = easeInOut((t - o.tM0) / 0.65), m = o.meas;
        const A = f(m.s0), sB = m.s0 + (m.s1 - m.s0) * grow, Bp = f(sB);
        const side = this.dimSideFor(o, f);
        this.dimLine(C, A, Bp, grow > 0.98 ? `${fmt(m.len)} mm` : `${fmt(Math.abs(sB - m.s0))}`, { side, alpha: a, off: 1.4 });
        this.dot(this.P(C, A), { alpha: a }); this.tag(this.P(C, A), m.from, { alpha: a, dy: -46 });
        this.mark(C, f, m.s1, a * smooth((t - o.tM0 - 0.45) / 0.2));
      } else if (o.pre) {
        const a = win(t, o.tM0, o.tB0 + 0.1, 0.15, 0.2); this.mark(C, f, o.grip, a); this.tag(this.P(C, f(o.grip)), 'EDGE HERE', { alpha: a, dy: 52 });
      }
      // 2) working step of the Nance (top view): the 5 mm step holds the wire, its end gauges the corner
      const act = this.active[o.tool];
      if (o.tool === 'nance' && act && act.o === o) {
        const a = win(t, o.tIn1 - 0.1, o.tO + 0.1, 0.2, 0.2);
        this.stepOutline(C, g, o.step, a, o.gauge ? '5 mm STEP = GAUGE' : `STEP ${o.step}`, this.pliers.nance.steps.find((q) => q.w === o.step)?.t);
      }
      // 3) bend: direction and angle at the working point
      const ba = win(t, o.tC1 - 0.05, o.tB1 + 0.25, 0.12, 0.2);
      if (ba > 0.01) { const d = this.turnDir(o, g), u = easeInOut((t - o.tB0) / (o.tB1 - o.tB0)); bendMarker(x, d.p, { alpha: ba, dir: d.dir, start: d.start, pulse: Math.sin(t * 16) * 0.5 + 0.5, r: 22 });
        this.tag(d.p, `${Math.round(o.deg * u)}°`, { alpha: ba, dx: 0, dy: 74, color: '#ffffff', size: 30 }); }
    }
    // the free end passes over the formed half (BEND 04 -> 05)
    // dimension check (scene 4): 5 / 5 / 7 / 10 mm measured on the wire as it lies on the template
    const da = win(t, DISP[1] - 0.05, SC.check[1] + 0.1, 0.3, 0.25);
    if (da > 0.01) this.overlayCheck(da);
    // scene 5: fabricated (ghost) vs preactivated (metal)
    const pa = win(t, PRE.ghost[0] + 0.1, SC.pre[1] + 0.1, 0.25, 0.15);
    if (pa > 0.01) this.tag(this.P(C, { x: 0, y: 11 }), 'GHOST = FABRICATED · METAL = PREACTIVATED', { alpha: pa, size: 24 });
  }
  dimSideFor(o, f) {   // put the dimension line on the side away from the rest of the loop
    const m = o.meas, A = f(m.s0), B = f(m.s1), n = { x: -(B.y - A.y), y: B.x - A.x }, mid = f(this.T.mid), c = { x: (A.x + B.x) / 2, y: (A.y + B.y) / 2 };
    // canvas normal of dimLine is (-dy, dx) in screen space = (dy_world, dx_world): flip once for the y-down canvas
    return -(Math.sign(n.x * (c.x - mid.x) + n.y * (c.y - mid.y)) || 1);
  }
  overlayCheck(a) {
    const C = this.benchCam, f = this.benchF, T = this.T, P = (p) => this.P(C, p);
    const l1a = f(T.legA[0]), l1b = f(T.legA[1]), l2a = f(T.legP[0]), l2b = f(T.legP[1]);
    const ys = [], xs = []; for (let s = T.sLoopStart; s <= T.sLoopEnd; s += 0.05) { const q = f(s); xs.push(q.x); ys.push(q.y); }
    const xl = Math.min(...xs), xr = Math.max(...xs), yTop = Math.max(...ys), yArm = f(1).y;
    const leg = (p, q) => fmt(Math.hypot(q.x - p.x, q.y - p.y));
    this.dimLine(C, { x: xl, y: yTop }, { x: xr, y: yTop }, `${fmt(xr - xl)} mm`, { side: -1, off: 1.3, alpha: a });
    this.dimLine(C, { x: xr + 1.8, y: yArm }, { x: xr + 1.8, y: yTop }, `${fmt(yTop - yArm)} mm`, { side: 1, off: 0, alpha: a, labelOff: 34 });
    void l2a; void l2b; void P;
    this.legLabels(a);
  }
  legLabels(a) {
    const C = this.benchCam, f = this.benchF, T = this.T;
    for (const L of [T.legA, T.legP]) {
      const p = f(L[0]), q = f(L[1]), len = Math.hypot(q.x - p.x, q.y - p.y), s = Math.sign(p.x) || 1;
      this.dimLine(C, { x: p.x + s * 2.6, y: p.y }, { x: q.x + s * 2.6, y: q.y }, '', { side: 1, off: 0, alpha: a });
      this.tag(this.P(C, { x: p.x + s * 2.6, y: (p.y + q.y) / 2 }), `${fmt(len)}`, { alpha: a, dx: s * 46, dy: 0, color: '#ffffff', size: 34 });
    }
    this.tag(this.P(C, { x: 0, y: -2.4 }), 'LEGS 5.0 = 5.0 · SYMMETRIC · ON THE 1:1 TEMPLATE', { alpha: a, size: 24 });
  }
  /** scene 2 labels: parts of the plier, then the four steps */
  overlayShow(t) {
    const C = this.benchCam, g = this.gripFrame(this.ops[0], this.benchF), P = (u, v, w) => this.P(C, this.rig(g, u, v, w));
    const a1 = win(t, SHOW.whole[0] + 0.3, SHOW.steps[0] - 0.1, 0.25, 0.2);
    this.tag(P(0, 0, -15), 'HINGE', { alpha: a1, dx: 120, dy: 0, align: 'left', color: '#ffffff', size: 28 });
    this.tag(P(0, 14, -100), 'HANDLES', { alpha: a1, dx: 110, dy: 0, align: 'left', color: '#ffffff', size: 28 });
    this.tag(P(0, 0, 1.5), 'STEPPED BEAKS', { alpha: a1, dx: 120, dy: 150, align: 'left', color: '#ffffff', size: 28 });
    const a2 = win(t, SHOW.steps[0] + 0.35, SHOW.steps[1] + 0.05, 0.25, 0.15), lv = this.pliers.nance.steps;
    if (a2 <= 0.01) return;
    lv.forEach((L) => {
      const zc = (L.z0 + L.z1) / 2, sel = L.w === 5, col = sel ? INK.blue : 'rgba(235,242,255,0.9)';
      this.dimLine(C, this.rig(g, -L.w, 2.0, zc), this.rig(g, 0, 2.0, zc), '', { side: 1, off: 0, alpha: a2 * (sel ? 1 : 0.75), color: col });
      this.tag(P(-L.w, 2.0, zc), `${L.w} mm`, { alpha: a2, dx: -24, dy: 0, align: 'right', color: col, size: sel ? 34 : 28 });
    });
    this.tag(P(0, 2.0, (lv[2].z0 + lv[2].z1) / 2), 'WORKING STEP', { alpha: a2, dx: 26, dy: 0, align: 'left', color: INK.blue, size: 26 });
  }
  /** side view of the working step (Nance ops of scene 3): rendered into a framed window */
  pip(t) {
    const act = this.active?.nance; if (!act || !act.o || act.o.pre || t < SC.bending[0]) return;
    const o = act.o, a = win(t, o.tIn1 - 0.15, o.tB1 + 0.3, 0.2, 0.2); if (a <= 0.01) return;
    const x = this.ctx, zs = act.zs ?? 0, C = this.pipCam(act.g, o.step, zs);
    if (!this.noRender) this.renderer.render(this.bench, C);
    x.save(); x.globalAlpha = a;
    x.fillStyle = 'rgba(10,16,26,0.92)'; x.strokeStyle = 'rgba(120,170,230,0.55)'; x.lineWidth = 2; x.beginPath(); x.roundRect(PIP.x - 6, PIP.y - 6, PIP.s + 12, PIP.s + 12, 14); x.fill(); x.stroke();
    x.save(); x.beginPath(); x.roundRect(PIP.x, PIP.y, PIP.s, PIP.s, 10); x.clip();
    x.drawImage(this.renderer.domElement, 0, (H - W) / 2, W, W, PIP.x, PIP.y, PIP.s, PIP.s);
    x.restore();
    const k = PIP.s / W, to = (p) => ({ x: PIP.x + p.x * k, y: PIP.y + (p.y - (H - W) / 2) * k });
    const lv = this.pliers.nance.steps, L = lv.find((q) => q.w === o.step), g = act.g;
    const c = [[-L.w, L.z0], [0, L.z0], [0, L.z1], [-L.w, L.z1]].map(([u, w]) => to(this.P(C, this.rig(g, u, 1.4, w - zs))));
    x.strokeStyle = INK.blue; x.lineWidth = 3; x.shadowColor = INK.blue; x.shadowBlur = 12; x.beginPath(); c.forEach((p, i) => (i ? x.lineTo(p.x, p.y) : x.moveTo(p.x, p.y))); x.closePath(); x.stroke();
    x.shadowBlur = 0; x.font = `700 22px ${F}`; x.textBaseline = 'middle';
    lv.forEach((S) => { const p = to(this.P(C, this.rig(g, -S.w, 1.4, (S.z0 + S.z1) / 2 - zs))); x.fillStyle = S.w === o.step ? INK.blue : 'rgba(235,242,255,0.85)'; x.textAlign = 'right'; x.fillText(`${S.w}`, p.x - 10, p.y); });
    x.fillStyle = '#ffffff'; x.textAlign = 'left'; if ('letterSpacing' in x) x.letterSpacing = '2px';
    x.fillText(o.gauge ? 'CORNER AT STEP END' : o.step === 3 ? 'SLIM 3 mm TIP' : 'EDGE ON THE MARK', PIP.x + 16, PIP.y + PIP.s - 22);
    x.restore();
  }
  /** whole wire at a glance (scene 3): the main frame shows the working point, this window the whole piece */
  overview(t) {
    const a = win(t, SC.bending[0] + 0.1, SC.check[0] + 0.2, 0.3, 0.3); if (a <= 0.01 || !this.frame) return;
    const x = this.ctx, f = this.benchF, T = this.T, box = { x: 40, y: 262, w: 560, h: 290 };
    const pts = []; for (let s = 0; s <= T.L; s += 0.25) pts.push(f(s));
    const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y), fr = this.frame;
    const bx0 = Math.min(...xs, fr.cx - fr.hw) - 3, bx1 = Math.max(...xs, fr.cx + fr.hw) + 3, by0 = Math.min(...ys, fr.cy - fr.hh) - 3, by1 = Math.max(...ys, fr.cy + fr.hh) + 3;
    // smooth scale (keyed per op) so the window does not jitter
    const k = Math.min((box.w - 20) / (bx1 - bx0), (box.h - 20) / (by1 - by0));
    this._ovk = this._ovk && Math.abs(this._ovT - t) < 0.2 ? lerp(this._ovk, k, 0.2) : k; this._ovT = t;
    const K = this._ovk, cx = (bx0 + bx1) / 2, cy = (by0 + by1) / 2, X = (v) => box.x + box.w / 2 + (v - cx) * K, Y = (v) => box.y + box.h / 2 - (v - cy) * K;
    x.save(); x.globalAlpha = a;
    x.fillStyle = 'rgba(10,16,26,0.82)'; x.strokeStyle = 'rgba(120,170,230,0.45)'; x.lineWidth = 2; x.beginPath(); x.roundRect(box.x, box.y, box.w, box.h, 12); x.fill(); x.stroke();
    x.save(); x.beginPath(); x.roundRect(box.x, box.y, box.w, box.h, 12); x.clip();
    x.strokeStyle = 'rgba(74,163,255,0.55)'; x.lineWidth = 1.5; x.setLineDash([6, 5]); x.strokeRect(X(fr.cx - fr.hw), Y(fr.cy + fr.hh), 2 * fr.hw * K, 2 * fr.hh * K); x.setLineDash([]);
    const zf = this.benchZ;
    x.lineCap = 'round'; x.lineJoin = 'round';
    for (let i = 1; i < pts.length; i++) {
      const s = i * 0.25, up = zf && zf(s) > 0.05;
      x.strokeStyle = up ? '#9fd0ff' : '#dfe6ee'; x.lineWidth = up ? 4.5 : 3.5;
      x.beginPath(); x.moveTo(X(pts[i - 1].x), Y(pts[i - 1].y)); x.lineTo(X(pts[i].x), Y(pts[i].y)); x.stroke();
    }
    x.fillStyle = '#ffffff'; x.beginPath(); x.arc(X(pts[0].x), Y(pts[0].y), 5, 0, 7); x.fill();
    x.font = `700 18px ${F}`; x.fillStyle = INK.sub; x.textBaseline = 'middle'; x.textAlign = 'left'; x.fillText('A', X(pts[0].x) + 8, Y(pts[0].y) - 12);
    const e = pts[pts.length - 1]; x.fillText('B', X(e.x) + 8, Y(e.y) - 12);
    x.restore();
    x.font = `700 18px ${F}`; x.fillStyle = INK.sub; if ('letterSpacing' in x) x.letterSpacing = '2px'; x.textAlign = 'left'; x.textBaseline = 'top';
    x.fillText(`WHOLE WIRE · ${fmt(T.L)} mm`, box.x + 14, box.y + 12);
    if (this.lift) { const la = win(t, this.lift.keys[1][0], this.lift.keys[3][0], 0.25, 0.25); if (la > 0.01) { x.globalAlpha = a * la; x.fillStyle = '#9fd0ff'; x.textBaseline = 'bottom';
      x.fillText(`FREE END LIFTED ${fmt(this.lift.h)} mm · PASSES OVER THE LOOP`, box.x + 14, box.y + box.h - 12); } }
    x.restore();
  }
  /** pre-rendered portrait of each instrument (shown whole when it comes in) */
  buildCards() {
    const S = new THREE.Scene(); S.environment = this.env; this.lights(S); this.cards = {};
    const C = new THREE.PerspectiveCamera(24, W / H, 1, 3000);
    for (const [k, p] of Object.entries(this.pliers)) {
      this.bench.remove(p); S.add(p); p.visible = true; p.position.set(0, 0, 0); p.quaternion.identity(); p.setOpen(PHI[k]); p.updateMatrixWorld(true);
      C.position.set(-380, -60, -45); C.up.set(0, 0.7, 0.7); C.lookAt(0, 0, -45); C.updateProjectionMatrix();
      this.renderer.setClearColor(0x000000, 0); this.renderer.render(S, C);
      const cv = document.createElement('canvas'); cv.width = W; cv.height = H; cv.getContext('2d').drawImage(this.renderer.domElement, 0, 0); this.cards[k] = cv;
      S.remove(p); p.visible = false; this.bench.add(p);
    }
  }
  toolCard(t) {
    for (const o of this.ops) {
      if (!o.swap) continue;
      const a = win(t, o.tM0, o.tool === 'nance' ? o.tIn1 - 0.2 : o.tIn1 + 0.6, 0.2, 0.2); if (a <= 0.01) continue;
      const x = this.ctx, cv = this.cards[o.tool], bw = PIP.s * W / H;
      x.save(); x.globalAlpha = a;
      x.fillStyle = 'rgba(10,16,26,0.92)'; x.strokeStyle = 'rgba(120,170,230,0.55)'; x.lineWidth = 2; x.beginPath(); x.roundRect(PIP.x - 6, PIP.y - 6, PIP.s + 12, PIP.s + 12, 14); x.fill(); x.stroke();
      x.drawImage(cv, 0, (H - W) / 2, W, W, PIP.x + 4, PIP.y + (PIP.s - 230) / 2, 230, 230);
      x.font = `800 22px ${F}`; x.fillStyle = '#ffffff'; x.textAlign = 'left'; x.textBaseline = 'top'; if ('letterSpacing' in x) x.letterSpacing = '1px';
      const nm = o.tool === 'nance' ? ['NANCE', 'LOOP-FORMING', 'PLIER'] : ['139', 'BIRD BEAK', 'PLIER'];
      nm.forEach((l, i) => x.fillText(l, PIP.x + PIP.s / 2 + 40, PIP.y + 40 + i * 30));
      x.font = `600 16px ${F}`; x.fillStyle = INK.sub;
      (o.tool === 'nance' ? ['STEPS 3 · 4 · 5 · 6', 'mm'] : ['ROUND BEAK', 'FOR 180° BENDS']).forEach((l, i) => x.fillText(l, PIP.x + PIP.s / 2 + 40, PIP.y + 140 + i * 22));
      x.fillStyle = INK.blue; x.font = `700 18px ${F}`; x.fillText('TOOL CHANGE', PIP.x + PIP.s / 2 + 40, PIP.y + PIP.s - 40);
      x.restore();
    }
  }
  /** order of the six bends (scene 3) */
  sequenceStrip(t) {
    const a = win(t, SC.bending[0] + 0.1, SC.bending[1] + 0.2, 0.3, 0.3); if (a <= 0.01) return;
    const x = this.ctx, fab = this.ops.filter((o) => !o.pre), x0 = 78, y0 = 600, dx = 72;
    x.save(); x.globalAlpha = a; x.textAlign = 'center'; x.textBaseline = 'middle';
    fab.forEach((o, i) => {
      const done = t > o.tB1, cur = t >= o.tM0 && t <= o.tL, cx = x0 + i * dx;
      x.lineWidth = 3; x.strokeStyle = cur || done ? INK.blue : 'rgba(200,215,235,0.45)'; x.fillStyle = done ? INK.blue2 : 'rgba(12,18,28,0.7)';
      x.beginPath(); x.arc(cx, y0, cur ? 27 : 23, 0, 7); x.fill(); x.stroke();
      x.font = `700 24px ${F}`; x.fillStyle = done || cur ? '#ffffff' : 'rgba(220,230,245,0.6)'; x.fillText(two(o.n), cx, y0 + 1);
      x.font = `600 16px ${F}`; x.fillStyle = INK.sub; x.fillText(`${o.deg}°`, cx, y0 + 44);
    });
    x.restore();
  }

  // =================================================================================================================
  //  CLINIC (installation, activation, biomechanics)
  // =================================================================================================================
  async buildClinic() {
    const S = this.clinic = new THREE.Scene(); S.background = this.bgTex; S.environment = this.env; this.lights(S, 0.9);
    const loader = new GLTFLoader(), load = async (n) => { const g = await loader.loadAsync(TEETH + n + '/tooth.glb'); let m; g.scene.traverse((o) => { if (o.isMesh && !m) m = o; }); return m.geometry.clone(); };
    const [g13, g15, g16] = await Promise.all([13, 15, 16].map(load));
    const mirror = (g) => {   // tooth frame (+X distal, left-handed) -> world (+x mesial): mirror X, fix winding
      g.scale(-1, 1, 1); const ix = g.index; if (ix) { const a = ix.array; for (let i = 0; i < a.length; i += 3) { const t = a[i + 1]; a[i + 1] = a[i + 2]; a[i + 2] = t; } ix.needsUpdate = true; }
      g.computeVertexNormals(); g.computeBoundingBox(); return g;
    };
    [g13, g15, g16].forEach(mirror);
    const toothMat = (cej) => {
      const m = new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.38, clearcoat: 0.45, clearcoatRoughness: 0.25, sheen: 0.25, sheenColor: new THREE.Color('#fff4e2'), envMap: this.env, envMapIntensity: 0.7 });
      m.onBeforeCompile = (sh) => {
        sh.uniforms.uCej = { value: cej };
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vLY;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLY = position.y;');
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vLY; uniform float uCej;')
          .replace('#include <color_fragment>', '#include <color_fragment>\nvec3 enam = vec3(0.86, 0.83, 0.78); vec3 root = vec3(0.80, 0.70, 0.55);\ndiffuseColor.rgb *= mix(enam, root, smoothstep(uCej - 0.6, uCej + 1.2, vLY));');
      };
      return m;
    };
    const man = await Promise.all([13, 15, 16].map((n) => fetch(TEETH + n + '/manifest.json').then((x) => x.json())));
    this.cej = Object.fromEntries(man.map((m) => [m.fdi, m.validation.crown_height_est_mm]));
    // bracket heights (mm from the occlusal origin of each tooth frame) and buccal surface at that height
    const sp = this.spec, Y_SLOT = 5.2, AUX = 2.0, Y_MAIN = Y_SLOT - AUX;
    const buccalZ = (g, y) => { const p = g.attributes.position; let z = -1e9; for (let i = 0; i < p.count; i++) if (Math.abs(p.getY(i) - y) < 0.6 && Math.abs(p.getX(i)) < 1.2) z = Math.max(z, p.getZ(i)); return z; };
    const width = (g) => g.boundingBox.max.x - g.boundingBox.min.x;
    const w13 = width(g13), w15 = width(g15), w16 = width(g16);
    const x13 = 0, x16 = -sp.ibd, x15 = x16 + w16 / 2 + w15 / 2;     // 15 contacts 16; the 14 space stays open (extraction)
    this.space14 = (x13 - w13 / 2) - (x15 + w15 / 2);
    this.teeth = {};
    const mk = (fdi, g, x, ySlot) => {
      const grp = new THREE.Group(), m = new THREE.Mesh(g, toothMat(this.cej[fdi])); m.castShadow = m.receiveShadow = true; grp.add(m);
      const zb = buccalZ(g, ySlot); m.position.z = -zb;                 // buccal surface at bracket height -> z = 0
      grp.position.x = x; this.teeth[fdi] = { grp, mesh: m, zb, g, x }; S.add(grp); return grp;
    };
    mk(13, g13, x13, Y_SLOT); mk(15, g15, x15, Y_MAIN); mk(16, g16, x16, Y_MAIN);
    // appliances
    const metal = steel(this.menv, { rough: 0.22, color: '#d3d8df' });
    const b13 = twinBracket(metal, { b: this.sec.b }), b15 = twinBracket(metal, { w: 3.0, h: 2.8, b: this.sec.b });
    b13.mesh.position.set(0, Y_SLOT, 0); this.teeth[13].grp.add(b13.mesh);
    b15.mesh.position.set(0, Y_MAIN, 0); this.teeth[15].grp.add(b15.mesh);
    const tube = doubleTube(metal, { b: this.sec.b, aux: AUX }); tube.group.position.set(0, Y_MAIN, 0); this.teeth[16].grp.add(tube.group);
    this.zW = b13.slotZ; this.ySlot = Y_SLOT; this.yMain = Y_MAIN; this.b13 = b13; this.tube = tube;
    const lig = ligature(b13, new THREE.MeshPhysicalMaterial({ color: '#d9dee6', roughness: 0.45, transparent: true, opacity: 0.0, transmission: 0, envMap: this.env }));
    lig.position.set(0, Y_SLOT, 0); this.teeth[13].grp.add(lig); this.lig = lig;
    // passive stainless-steel stabilising segment 15-16 (main slots)
    this.posterior = new THREE.Group(); S.add(this.posterior);
    this.posterior.add(this.teeth[15].grp, this.teeth[16].grp);        // 15-16 consolidated: one rigid posterior unit
    this.teeth[15].grp.position.x = x15; this.teeth[16].grp.position.x = x16;
    const ss = new WireMesh(this.sec, steel(this.menv, { rough: 0.3, color: '#aab1ba' }), { maxLen: 20 });
    const segL = (x15 + 1.9) - (x16 - 2.6); ss.update(placed(program(segL, []), 0, { x: x15 + 1.9, y: Y_MAIN, h: Math.PI }), 0, segL);
    ss.mesh.position.z = this.zW; this.posterior.add(ss.mesh);
    // the T-loop (same material strip, rebuilt in this world)
    this.cwire = new WireMesh(this.sec, wireMaterial(this.menv), { maxLen: this.T.L + 1 }); this.cwireG = new THREE.Group(); this.cwireG.add(this.cwire.mesh); S.add(this.cwireG);
    // ghosts (initial positions) and schematic bone
    const ghostMat = new THREE.MeshBasicMaterial({ color: '#dce9f7', transparent: true, opacity: 0, depthWrite: false });
    this.ghosts = {};
    for (const fdi of [13, 15, 16]) { const tt = this.teeth[fdi], m = new THREE.Mesh(tt.g, ghostMat); m.position.set(tt.x, 0, -tt.zb); m.renderOrder = 5; S.add(m); this.ghosts[fdi] = m; }
    this.ghostMat = ghostMat;
    this.bone = this.makeBone(S);
    // landmarks per tooth (tooth-group local): bracket / tube, crown tip, apex
    const apex = (g) => { const p = g.attributes.position; let best = { y: -1e9 }; for (let i = 0; i < p.count; i++) if (p.getY(i) > best.y) best = { x: p.getX(i), y: p.getY(i), z: p.getZ(i) }; return best; };
    const tip = (g) => { const p = g.attributes.position; let best = { y: 1e9 }; for (let i = 0; i < p.count; i++) if (p.getY(i) < best.y) best = { x: p.getX(i), y: p.getY(i), z: p.getZ(i) }; return best; };
    this.lm = { 13: { apex: apex(g13), tip: tip(g13) }, 16: { apex: apex(g16), tip: tip(g16) }, 15: { apex: apex(g15), tip: tip(g15) } };
    // centres of rotation for controlled tipping = at the apex (definition, Burstone): canine apex; posterior unit: between the 15/16 apices
    this.crot13 = new THREE.Vector3(this.lm[13].apex.x, this.lm[13].apex.y, 0);
    this.crotP = new THREE.Vector3((x15 + this.lm[15].apex.x + x16 + this.lm[16].apex.x) / 2, (this.lm[15].apex.y + this.lm[16].apex.y) / 2, 0);
    this.clinicCam = new THREE.PerspectiveCamera(24, W / H, 1, 3000);
    // material coordinates of the attachments
    const T = this.T, sp2 = sp.ibd / 2 - sp.legGap / 2 - sp.rc;
    this.sA = sp.armAnt - sp2;                          // wire at the canine slot centre
    this.sPt = T.sLoopEnd + sp2;                         // wire at the auxiliary tube centre (no activation)
    this.solveGuess = [1, 1, 0];
  }

  makeBone(S) {
    // schematic alveolar bone: translucent slab behind the buccal plane, roots inside. Not anatomy-accurate (declared).
    const zs = [], secs = [], X0 = -31, X1 = 7;
    let zMaxRoot = -1e9;
    for (const fdi of [13, 15, 16]) { const tt = this.teeth[fdi], p = tt.g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) > 12) zMaxRoot = Math.max(zMaxRoot, p.getZ(i) - tt.zb); }
    this.zBoneFront = Math.min(zMaxRoot + 0.5, this.zW - this.sec.b - 0.45);
    // crest ~1.5 mm apical to the estimated CEJ over each tooth, interdental septa slightly more occlusal, flat ridge
    // over the extraction site (schematic). x positions from the tooth layout.
    const t13 = this.teeth[13].x, t15 = this.teeth[15].x, t16 = this.teeth[16].x, c = this.cej;
    const crest = [[X1, c[13] + 2.4], [t13 + 2.5, c[13] + 1.6], [t13, c[13] + 1.4], [t13 - 3.6, c[13] + 0.5], [(t13 + t15) / 2, c[13] + 0.3],
      [t15 + 3.4, c[15] + 0.6], [t15, c[15] + 1.4], [t15 - 3.5, c[15] + 0.4], [t16 + 2.5, c[16] + 1.2], [t16, c[16] + 1.5], [t16 - 4.5, c[16] + 1.0], [X0, c[16] + 1.6]];
    const sh = new THREE.Shape(); sh.moveTo(X1, 34);
    const sp = new THREE.SplineCurve(crest.map(([px, py]) => new THREE.Vector2(px, py)));
    sh.lineTo(X1, crest[0][1]); for (const v of sp.getPoints(80)) sh.lineTo(v.x, v.y); sh.lineTo(X0, 34); sh.closePath();
    const geo = new THREE.ExtrudeGeometry(sh, { depth: 9, bevelEnabled: true, bevelThickness: 2.2, bevelSize: 1.6, bevelSegments: 6, curveSegments: 40 });
    geo.translate(0, 0, this.zBoneFront - 9 - 2.2);
    // translucent bone: faint body, brighter rim (fresnel) — reads as a volume without hiding the roots
    const m = new THREE.MeshPhysicalMaterial({ color: '#9fb3cc', emissive: '#5d7696', emissiveIntensity: 0.55, roughness: 0.7, transparent: true, opacity: 0, depthWrite: false, envMap: this.env, envMapIntensity: 0.2, side: THREE.FrontSide });
    m.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;').replace('#include <opaque_fragment>', `float fr = pow(1.0 - abs(dot(normalize(vViewPosition), normal)), 2.0); outgoingLight += vec3(0.55, 0.68, 0.85) * fr * 0.6;
        float edge = (1.0 - smoothstep(24.0, 33.0, vWP.y)) * smoothstep(${X0.toFixed(1)}, ${(X0 + 7).toFixed(1)}, vWP.x) * (1.0 - smoothstep(${(X1 - 5).toFixed(1)}, ${X1.toFixed(1)}, vWP.x));
        diffuseColor.a *= (0.22 + 0.78 * fr) * edge;\n#include <opaque_fragment>`);
    };
    const bone = new THREE.Mesh(geo, m); bone.renderOrder = 8; S.add(bone); this.zMaxRoot = zMaxRoot; return bone;
  }

  /** tooth unit poses at time t: rotation about the centre of rotation + translation (scene 6) */
  unitPoses(t) {
    const tip = easeInOut((t - BIO.tip[0]) / (BIO.tip[1] - BIO.tip[0])), up = easeInOut((t - BIO.upright[0]) / (BIO.upright[1] - BIO.upright[0]));
    // canine: controlled tipping (crown distal = clockwise on screen), then the root follows (angle back, body moves)
    // V3: partial uprighting only (residual tip remains) — the film does not claim bodily movement
    const aC = -4.2 * D2R * tip + 2.6 * D2R * up, dC = -1.3 * up;
    const aP = 3.0 * D2R * tip - 1.9 * D2R * up, dP = 0.9 * up;
    return { c: { a: aC, dx: dC, o: this.crot13 }, p: { a: aP, dx: dP, o: this.crotP } };
  }
  applyPose(obj, pose, baseX = 0) {
    // rotate about pose.o (world, z ignored) then translate dx; obj is a group whose own origin is at (baseX, 0, 0)
    const c = Math.cos(pose.a), s = Math.sin(pose.a), ox = pose.o.x, oy = pose.o.y;
    const px = baseX - ox, py = -oy;
    obj.position.x = ox + c * px - s * py + pose.dx; obj.position.y = oy + s * px + c * py; obj.rotation.z = pose.a;
  }
  /** world 2D pose of a point given in a unit's local frame */
  local2world(pose, p, baseX = 0) {
    const c = Math.cos(pose.a), s = Math.sin(pose.a), x = baseX + p.x - pose.o.x, y = p.y - pose.o.y;
    return { x: pose.o.x + c * x - s * y + pose.dx, y: pose.o.y + s * x + c * y };
  }

  renderClinic(t) {
    const T = this.T, sp = this.spec, poses = this.unitPoses(t);
    this.applyPose(this.teeth[13].grp, poses.c, 0);
    this.applyPose(this.posterior, poses.p, 0);
    // attachment poses (wire plane)
    const pa = { ...this.local2world(poses.c, { x: 0, y: this.ySlot }), h: Math.PI + poses.c.a };
    const pp = { ...this.local2world(poses.p, { x: -sp.ibd, y: this.ySlot }), h: Math.PI + poses.p.a };
    const act = sp.activation_mm * easeInOut((t - INS.activate[0]) / (INS.activate[1] - INS.activate[0]));
    const sP = this.sPt - act;
    const PF = program(T.L, arcsFor(T, finalTheta(T, true)));                 // free (preactivated) shape
    let f, zf = null, info = { act };
    if (t < INS.engage[0]) {
      // loop arrives with the posterior arm on the tube axis, then slides into the auxiliary tube
      const o = 7.5 * (1 - easeInOut((t - INS.tube[0]) / (INS.tube[1] - INS.tube[0])));
      const fly = 1 - easeOut((t - INS.loopIn[0]) / (INS.loopIn[1] - INS.loopIn[0]));
      f = placed(PF, this.sPt, { x: pp.x + o + 10 * fly, y: pp.y + 14 * fly, h: Math.PI });
      zf = () => 6 * fly;
    } else if (t < INS.engage[1]) {
      // engagement: the anterior arm is pressed toward the slot; the preactivation is straightened ELASTICALLY
      // (la = lp = lambda: 1 free -> 0 neutral) while the posterior end stays in the tube. At lambda = 0 the arm sits
      // exactly in the slot (neutral position, legs abut). The anterior part rides in front of the tie wings, then is
      // pushed lingually into the slot.
      const lam = 1 - easeInOut((t - INS.engage[0]) / (INS.engage[1] - 0.25 - INS.engage[0]));
      const push = easeInOut((t - (INS.engage[1] - 0.25)) / 0.25);
      f = placed(loaded(T, { la: lam, lp: lam, dA: 0, dP: 0 }), this.sPt, pp);
      const lift = 1.45 * (1 - push), sMid = T.mid;
      zf = (s) => lift * smooth((sMid - s) / (sMid - this.sA * 0.2));
      this.solveGuess = [0, 0, 0];
    } else {
      const sol = solveInstalled(T, this.sA, pa, sP, pp, this.solveGuess);
      this.solveGuess = sol.u; info.sol = sol; const target = pa;
      let PP = sol.P;
      const cin = clamp01((t - INS.cinch[0]) / (INS.cinch[1] - INS.cinch[0]));
      if (cin > 0) {   // cinch-back: plastic bend of the tail around the distal edge of the tube (gingival)
        const sC = sP + this.tube.len / 2 + 0.35;
        PP = program(T.L, [...arcsFor(T, finalTheta(T, true)), { s0: sC, R: 0.6, theta: -90 * D2R * easeInOut(cin) }], elastic(T, sol.e));
      }
      f = placed(PP, this.sA, target);
    }
    this.cwire.update(f, 0, T.sCut, zf); this.cwireG.position.z = this.zW; this.lastZf = zf;
    this.clinicF = f; this.clinicInfo = info; this.poses = poses; this.pa = pa; this.pp = pp;
    // ligature, ghosts, bone
    const lg = clamp01((t - INS.click) / 0.2); this.lig.material.opacity = 0.9 * lg; this.lig.visible = lg > 0.01;
    const ga = 0.2 * win(t, BIO.tip[0] - 0.2, 99, 0.4, 0.1); this.ghostMat.opacity = ga; for (const m of Object.values(this.ghosts)) m.visible = ga > 0.01;
    const ba = smooth((t - BIO.bone[0]) / (BIO.bone[1] - BIO.bone[0])); this.bone.material.opacity = 0.6 * ba; this.bone.visible = ba > 0.01;
    // teeth fade-in at the start of scene 5
    const C = this.clinicCam, k = camAt(this.clinicKeys(), t);
    C.position.set(...k.p); C.lookAt(...k.q); C.fov = k.f; C.updateProjectionMatrix();
    if (!this.noRender) this.renderer.render(this.clinic, C);
  }
  clinicKeys() {
    if (this._ck) return this._ck;
    const K = (t, p, q, f) => ({ t, p, q, f });
    const c = [-11.5, 9, 0];
    this._ck = [
      K(32.00, [-2, 6, 178], [-11.5, 11, 0], 24), K(32.72, [-6, 7, 158], [-12, 11, 0], 24), K(33.32, [-4, 8, 152], [-11, 11.5, 0], 24),
      K(33.98, [-8, 9, 150], [-11.5, 11.5, 0], 24), K(34.42, [-11.5, 11, 162], [-11.5, 13, 0], 24),
      K(35.85, [-15, 12, 158], [-11.5, 13, 0], 24), K(37.50, [-9, 12, 156], [-11.5, 13, 0], 24),
    ];
    return this._ck;
  }


  // =================================================================================================================
  //  FRAME
  // =================================================================================================================
  renderFrame(i) { this.renderTime(i / FPS); }
  renderTime(t) {
    const x = this.ctx; x.clearRect(0, 0, W, H);
    const clinic = t >= SC.clinic[0];
    if (clinic) { this.renderClinic(t); x.drawImage(this.renderer.domElement, 0, 0, W, H); }
    else {
      x.drawImage(this.bgC, 0, 0, W, H);
      this.renderBench(t);
      this.grid(t);
      x.drawImage(this.renderer.domElement, 0, 0, W, H);
    }
    // scene changes: dissolve through the brand background
    const dip = Math.max(win(t, SC.tool[0] - 0.16, SC.tool[0] + 0.16, 0.16, 0.16), win(t, SC.tool[1] - 0.16, SC.tool[1] + 0.16, 0.16, 0.16), win(t, SC.clinic[0] - 0.22, SC.clinic[0] + 0.25, 0.22, 0.25), 0);
    if (dip > 0.01) { x.save(); x.globalAlpha = dip; x.drawImage(this.bgC, 0, 0, W, H); x.restore(); }
    if (clinic) this.overlayClinic(t); else { this.overlayBench(t); this.pip(t); this.toolCard(t); this.overview(t); this.sequenceStrip(t); }
    this.typography(t);
    if (t < OUTRO_T0 + 0.9) drawTopCaption(x, 1 - smooth((t - OUTRO_T0) / 0.9), W);
    if (t >= OUTRO_T0) {
      const u = t - OUTRO_T0; drawOutro(x, u);
      const a = smooth((u - 1.55) / 0.6);              // series line under the logo (text only; logo untouched)
      if (a > 0.01) { x.save(); x.globalAlpha = a; x.fillStyle = '#ffffff'; x.font = `600 40px ${F}`; x.textAlign = 'center'; x.textBaseline = 'middle'; if ('letterSpacing' in x) x.letterSpacing = '16px'; x.fillText('WIRE LAB', W / 2 + 8, H * 0.455 + 118 + 92 + 86); x.restore(); }
    }
  }
  grab(mime = 'image/jpeg', q = 0.95) { return this.out.toDataURL(mime, q); }

  // ---------- typography --------------------------------------------------------------------------------------------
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
      else if (st === 'title_b') text(s, 112, 556 + rise, { a, sp: 8, color: INK.blue });
      else if (st === 'title2') text(s, 84, 440 + rise, { a, sp: 7 });
      else if (st === 'spec') text(s, 46, 1440 + rise, { w: 700, a, sp: 4 });
      else if (st === 'note') text(s, 26, 1500 + rise, { w: 600, a, sp: 3, color: INK.sub });
      else if (st === 'claim') text(s, 44, 1440 + rise, { w: 800, a, sp: 3 });
    }
    // per-operation lines (scene 3 and 5): BEND NN · angle / length -> tool · step -> angle / how / result
    for (const o of this.ops) {
      const a = win(t, o.tM0 + 0.05, o.tL + 0.1, 0.18, 0.2); if (a <= 0.01) continue;
      text(o.chip, 44, 1372, { a, sp: 4, color: INK.blue });
      text(o.formula, 40, 1440, { w: 800, a, sp: 2 });
      if (o.why) text(o.why, 22, 1548, { w: 600, a: a * 0.9, sp: 1.5, color: INK.sub });
      const r = smooth((t - o.tB1 + 0.05) / 0.2);
      text(o.detail, 26, 1500, { w: 600, a: a * (1 - r), sp: 2, color: INK.sub });
      text(o.result, 28, 1500, { w: 700, a: a * r, sp: 2, color: '#ffffff' });
      if (o.tool === 'bird' && o.swap) { const ta = win(t, o.tM0, o.tIn0 + 0.1, 0.2, 0.2); text('NANCE HAS NO ROUND SURFACE OF r 0.6 mm → 139 BIRD BEAK', 22, 1590, { w: 600, a: ta * 0.9, sp: 1.5, color: INK.sub }); }
    }
    // evidence / source lines
    const ea = win(t, BIO.forces[0], OUTRO_T0 - 0.1, 0.4, 0.4);
    if (ea > 0.01) { text('ILLUSTRATIVE · QUALITATIVE FORCE SYSTEM · TIME-LAPSE · NOT FEM', 20, 1530, { w: 500, a: ea * 0.85, font: 'Inter', sp: 1.5, color: INK.sub }); text(SOURCES, 20, 1564, { w: 500, a: ea * 0.7, font: 'Inter', sp: 1, color: INK.sub }); }
    const pa = win(t, PRE.ghost[0], SC.pre[1] + 0.05, 0.25, 0.15);
    if (pa > 0.01) text('2 × 20° OCCLUSAL PREACTIVATION · de Castro et al. 2015', 22, 1500, { w: 600, a: pa * 0.9, font: 'Inter', sp: 1.5, color: INK.sub });
    const ma = win(t, SC.bending[0] + 0.2, SC.check[1], 0.3, 0.3);
    if (ma > 0.01 && !this.ops.some((o) => o.tool === 'bird' && o.swap && t > o.tM0 - 0.2 && t < o.tIn0 + 0.3)) text('TMA 0.017 × 0.025″ · ALL LENGTHS ALONG THE WIRE CENTRELINE · DESIGN', 18, 1590, { w: 500, a: ma * 0.6, font: 'Inter', sp: 1, color: INK.sub });
  }

  // ---------- geometric QA (tools/qa.cjs) -------------------------------------------------------------------------
  qa({ dtBench = 0.05, dtClinic = 0.1 } = {}) {
    this.noRender = true; const T = this.T;
    const rep = { bench: { frames: 0, hits: [], gauge: [], grips: [], static: [] }, template: {}, clinic: { frames: 0, hits: [], slot: [], tube: [], teeth: [] } };
    for (let t = 0.0; t < SC.clinic[0]; t += dtBench) {
      this.renderBench(t, false);
      const beaks = []; for (const p of Object.values(this.pliers)) if (p.visible) p.traverse((m) => { if (m.isMesh && m.userData.beak) beaks.push(worldTris(m)); });
      if (!beaks.length) continue; rep.bench.frames++;
      const pr = penetrations(wireProbes(this.wire, 0.85, 1, this.benchZ), beaks);
      if (pr.count) rep.bench.hits.push({ t: +t.toFixed(2), ...pr });
    }
    // wire against itself in 3D (the free end must pass over the formed half, never through it)
    rep.bench.self = { frames: 0, worst_gap_mm: 1e9, hits: [] }; const a2 = 2 * this.sec.a + 0.02, b2 = 2 * this.sec.b + 0.02;
    for (let t = SHOW.steps[1]; t < SC.check[0] + 0.5; t += dtBench) {
      const f = this.wireAt(t), zf = this.zfAt(t), P = []; for (let s = 0; s <= T.L; s += 0.1) { const q = f(s); P.push([s, q.x, q.y, zf ? zf(s) : 0]); }
      rep.bench.self.frames++; let worst = 1e9, hit = null;
      for (let i = 0; i < P.length; i++) for (let j = i + 25; j < P.length; j++) {
        const d = Math.hypot(P[i][1] - P[j][1], P[i][2] - P[j][2]), dz = Math.abs(P[i][3] - P[j][3]);
        const gap = Math.max(d - 2 * this.sec.a, dz - 2 * this.sec.b); if (gap < worst) worst = gap;
        if (d < a2 && dz < b2 && !hit) hit = { s1: +P[i][0].toFixed(1), s2: +P[j][0].toFixed(1), d: +d.toFixed(3), dz: +dz.toFixed(3) };
      }
      rep.bench.self.worst_gap_mm = Math.min(rep.bench.self.worst_gap_mm, +worst.toFixed(4)); if (hit) rep.bench.self.hits.push({ t: +t.toFixed(2), ...hit });
    }
    // per op: plier still during the bend (grip frame constant), corner against the step end for gauge ops
    const end = (b) => b.s0 + b.R * Math.abs(b.angle), byId = Object.fromEntries([...T.F, ...T.pre].map((b) => [b.id, b]));
    for (const o of this.ops) {
      const f0 = this.wireAt(o.tB0), f1 = this.wireAt(o.tB1), g0 = this.gripFrame(o, f0), g1 = this.gripFrame(o, f1);
      // the bend centre (jaw edge) must stay fixed in the jaws: for normal ops the plier is still; for hold-end ops it
      // turns with the held free end about that same centre (formed part still)
      const cen = (f, sAt) => { const q = f(sAt), k = Math.sign(o.b.angle) * o.b.R; return { x: q.x - Math.sin(q.h) * k, y: q.y + Math.cos(q.h) * k }; };
      const c0 = cen(f0, o.grip), c1 = cen(f1, o.grip), c0f = cen(f0, o.b.s0), c1f = cen(f1, o.b.s0);
      const toRigC = (g, c) => { const cc = Math.cos(g.h), ss = Math.sin(g.h), dx = c.x - g.x, dy = c.y - g.y; return [cc * dx + ss * dy, -ss * dx + cc * dy]; };
      const r0 = toRigC(g0, c0), r1 = toRigC(g1, c1);
      rep.bench.static.push({ op: o.id, hold_end: !!o.hold, note: o.hold ? 'plier holds the free end and turns with it; the arc grows from the jaw edge' : 'plier still; formed side held', bend_centre_drift_in_jaws_mm: +Math.hypot(r1[0] - r0[0], r1[1] - r0[1]).toFixed(5), formed_side_centre_drift_mm: +Math.hypot(c1f.x - c0f.x, c1f.y - c0f.y).toFixed(5), plier_turn_deg: +((g1.h - g0.h) / D2R).toFixed(3) });
      const toRig = (g, p) => { const c = Math.cos(g.h), s = Math.sin(g.h), dx = p.x - g.x, dy = p.y - g.y; return { x: c * dx + s * dy, y: -s * dx + c * dy }; };
      if (o.meas) { const pm = toRig(g0, f0(o.meas.s0)); rep.bench.grips.push({ op: o.id, n: o.n, tool: o.tool, measured_mm: +o.meas.len.toFixed(3), start_in_rig_x_mm: +pm.x.toFixed(3), start_in_rig_y_mm: +pm.y.toFixed(3) }); }
      if (o.gauge) { const c = end(byId.F1), p = toRig(g0, f0(c)); rep.bench.gauge.push({ op: o.id, corner_end_x_mm: +p.x.toFixed(4), step_end_x_mm: -5, ok: Math.abs(p.x + 5) < 0.01 && Math.abs(p.y) < 0.01 }); }
    }
    // the fabricated loop on the template: rigid placement of scene 4 vs the design centreline at the template pose
    const fT = this.wireAt(SC.check[0] + 1.0), fD = placed(this.fabProg, T.mid, this.midPose0); let dev = 0;
    for (let s = 0; s <= T.L; s += 0.05) { const p = fT(s), q = fD(s); dev = Math.max(dev, Math.hypot(p.x - q.x, p.y - q.y)); }
    let sym = 0; const loop = []; for (let s = T.sLoopStart; s <= T.sLoopEnd; s += 0.05) loop.push(fT(s));
    for (const p of loop) { let b = 1e9; for (const q of loop) b = Math.min(b, Math.hypot(q.x + p.x, q.y - p.y)); sym = Math.max(sym, b); }
    const leg = (L) => Math.hypot(fT(L[1]).x - fT(L[0]).x, fT(L[1]).y - fT(L[0]).y);
    const ys = loop.map((p) => p.y), xs = loop.map((p) => p.x);
    rep.template = { max_dev_from_template_mm: +dev.toFixed(4), mirror_dev_mm: +sym.toFixed(3), leg1_mm: +leg(T.legA).toFixed(3), leg2_mm: +leg(T.legP).toFixed(3), height_mm: +(Math.max(...ys) - fT(1).y).toFixed(3), width_mm: +(Math.max(...xs) - Math.min(...xs)).toFixed(3) };
    // clinic (same checks as V2)
    this.solveGuess = [1, 1, 0];
    const yL = this.ySlot, slotHalf = this.b13.slot / 2, aux = this.yMain + this.tube.aux, lumenHalf = 0.018 * 25.4 / 2 + 0.01;
    for (let t = SC.clinic[0] + 0.3; t < OUTRO_T0; t += dtClinic) {
      this.renderClinic(t); rep.clinic.frames++;
      const solids = []; this.clinic.traverse((m) => { if (m.isMesh && m.visible && m !== this.cwire.mesh && m !== this.bone && !Object.values(this.ghosts).includes(m) && m !== this.lig) solids.push(worldTris(m)); });
      const pr = penetrations(wireProbes(this.cwire, 0.85, 1, this.lastZf), solids);
      if (pr.count) rep.clinic.hits.push({ t: +t.toFixed(2), ...pr });
      if (t >= INS.engage[1]) {
        const inv13 = new THREE.Matrix4().copy(this.teeth[13].grp.matrixWorld).invert(), inv16 = new THREE.Matrix4().copy(this.teeth[16].grp.matrixWorld).invert();
        let sl = 0, tu = 0, worstS = 0, worstT = 0;
        for (const p of this.cwire.pts) {
          const w = new THREE.Vector3(p.x, p.y, this.zW);
          const a = w.clone().applyMatrix4(inv13); if (Math.abs(a.x) < 1.3) { sl++; worstS = Math.max(worstS, Math.abs(a.y - yL) + this.sec.a - slotHalf); }
          const b = w.clone().applyMatrix4(inv16); if (Math.abs(b.x) < this.tube.len / 2 - 0.1 && Math.abs(b.y - aux) < 1) { tu++; worstT = Math.max(worstT, Math.abs(b.y - aux) + this.sec.a - lumenHalf); }
        }
        rep.clinic.slot.push({ t: +t.toFixed(2), samples: sl, excess_mm: +worstS.toFixed(4) }); rep.clinic.tube.push({ t: +t.toFixed(2), samples: tu, excess_mm: +worstT.toFixed(4) });
      }
      if (t >= BIO.tip[0]) {
        const S15 = worldTris(this.teeth[15].mesh), c = this.teeth[13].mesh, P = c.geometry.attributes.position; c.updateWorldMatrix(true, false); let n = 0;
        for (let i = 0; i < P.count; i += 3) { const q = new THREE.Vector3().fromBufferAttribute(P, i).applyMatrix4(c.matrixWorld); if (S15.box.containsPoint(q) && (inside(S15, q))) n++; }
        rep.clinic.teeth.push({ t: +t.toFixed(2), canine_in_15: n });
      }
    }
    this.noRender = false; return rep;
  }

  // ---------- clinic overlays ---------------------------------------------------------------------------------------
  overlayClinic(t) {
    const x = this.ctx, C = this.clinicCam, z = this.zW, sp = this.spec;
    // activation arrow on the tail (pull distally)
    const aa = win(t, INS.activate[0] - 0.1, INS.activate[1] + 0.1, 0.15, 0.2);
    if (aa > 0.01 && this.clinicF) {
      const e = this.clinicF(this.T.sCut), p = this.P(C, { x: e.x, y: e.y, z }), q = this.P(C, { x: e.x - 3, y: e.y, z });
      arrow(x, { x: p.x - (q.x - p.x) * 0.25, y: p.y }, { x: q.x - p.x, y: q.y - p.y }, Math.hypot(q.x - p.x, q.y - p.y) * 1.3, { alpha: aa, color: INK.white, width: 6, headSize: 22 });
    }
    if (t < BIO.forces[0]) return;
    const poses = this.poses, fa = smooth((t - BIO.forces[0]) / (BIO.forces[1] - BIO.forces[0])) * (1 - smooth((t - OUTRO_T0 + 0.3) / 0.6));
    // current activation (leg opening) -> qualitative magnitudes (force falls faster than moment: M/F rises; Xia 2013 via Viecilli 2018)
    const T = this.T, f = this.clinicF, gap = Math.max(0, f(T.legA[0]).x - f(T.legP[1]).x - sp.legGap), g0 = sp.activation_mm;
    const rel = clamp01(gap / g0), Fk = lerp(0.62, 1, rel), Mk = lerp(0.8, 1, rel);
    const k = pxPerMm(C, { x: -11.5, y: 8, z }, W, H);
    // forces at the attachments, toward the space (controlled-movement blue)
    const A = this.P(C, { x: this.pa.x, y: this.pa.y, z }), B = this.P(C, { x: this.pp.x, y: this.pp.y, z });
    const dirAB = { x: B.x - A.x, y: B.y - A.y };
    arrow(x, { x: A.x + dirAB.x * 0.06, y: A.y + dirAB.y * 0.06 + 46 }, dirAB, 5.0 * k * Fk, { alpha: fa });
    arrow(x, { x: B.x - dirAB.x * 0.06, y: B.y - dirAB.y * 0.06 + 46 }, { x: -dirAB.x, y: -dirAB.y }, 5.0 * k * Fk, { alpha: fa });
    // moments: canine counter-clockwise on screen (root distal), posterior unit clockwise (root mesial) — equal and opposite
    const cC = this.P(C, { ...this.local2world(poses.c, { x: this.lm[13].tip.x, y: 13 }), z }), cP = this.P(C, { ...this.local2world(poses.p, { x: -sp.ibd + 3, y: 11 }), z });
    const sgn = (v) => (B.x < A.x ? v : -v);
    momentArc(x, cC, 2.6 * k, -Math.PI * 0.15, sgn(-1) * 2.2 * Mk, { alpha: fa });
    momentArc(x, cP, 2.6 * k, Math.PI * 1.15, sgn(1) * 2.2 * Mk, { alpha: fa });
    // long axes, ghost axes, trajectories, centres of rotation during tipping
    const ax = win(t, BIO.tip[0] - 0.2, 99, 0.4, 0.1) * fa;
    const units = [[13, poses.c, 0], [16, poses.p, -sp.ibd]];
    for (const [fdi, pose, bx] of units) {
      const L = this.lm[fdi], tipW = this.local2world(pose, { x: L.tip.x + (bx ? bx : 0), y: L.tip.y }, 0), apW = this.local2world(pose, { x: L.apex.x + (bx ? bx : 0), y: L.apex.y }, 0);
      const tip0 = { x: L.tip.x + bx, y: L.tip.y }, ap0 = { x: L.apex.x + bx, y: L.apex.y };
      axisLine(x, this.P(C, { ...tip0, z: 0 }), this.P(C, { ...ap0, z: 0 }), { alpha: ax * 0.55, dash: [10, 10], width: 2.5 });
      axisLine(x, this.P(C, { ...tipW, z: 0 }), this.P(C, { ...apW, z: 0 }), { alpha: ax * 0.95, width: 3 });
      // trajectories sampled from the start of scene 6 to now
      const tr = [], ta = [];
      for (let s = BIO.tip[0]; s <= t; s += 0.1) { const ps = this.unitPoses(s)[fdi === 13 ? 'c' : 'p']; tr.push(this.P(C, { ...this.local2world(ps, { x: L.tip.x + bx, y: L.tip.y }, 0), z: 0 })); ta.push(this.P(C, { ...this.local2world(ps, { x: L.apex.x + bx, y: L.apex.y }, 0), z: 0 })); }
      trail(x, tr, { alpha: ax }); trail(x, ta, { alpha: ax * 0.85 });
      const ra = win(t, BIO.tip[0], BIO.tip[1] + 0.2, 0.3, 0.4) * fa, o = this.P(C, { x: pose.o.x + pose.dx, y: pose.o.y, z: 0 });
      if (ra > 0.01) { x.save(); x.globalAlpha = ra; x.strokeStyle = '#ffffff'; x.lineWidth = 3; x.beginPath(); x.arc(o.x, o.y, 13, 0, 7); x.moveTo(o.x - 20, o.y); x.lineTo(o.x + 20, o.y); x.moveTo(o.x, o.y - 20); x.lineTo(o.x, o.y + 20); x.stroke(); x.restore(); }
    }
  }

}
