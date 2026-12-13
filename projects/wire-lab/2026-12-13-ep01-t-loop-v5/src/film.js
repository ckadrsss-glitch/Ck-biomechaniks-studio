// CK WIRE LAB · EP01 V5 — T-LOOP: BEND IT · ACTIVATE IT · CONTROL IT. Deterministic Three.js film (window.CK contract). No voice-over.
//
// BENCH  — the wire plane is world XY, seen by a stable ORTHOGRAPHIC camera perpendicular to it, over a millimetre grid
//          (1 grid unit = 1 mm; the finished loop sits on the grid exactly like on the 1:1 template, docs/TEMPLATE_1to1.svg).
//          The plier NEVER moves while it bends: the part it holds stays still, the free part wraps around the working
//          surface (plastic arcs of wire.js). Which part is held follows the measurement (spec.holdEnd): the plier holds the
//          measured side, so its edge / step sits on the mark. Before every bend the measured straight length is drawn on the
//          wire; every number on screen is computed from designs/tloop.js, never typed in.
// STATES — S06: the preactivated loop between two schematic attachments: neutral position and activation are solved as a
//          planar elastica (src/mech.js, engines/wire-lab/elastica.js; EI = 1: directions and ratios only).
// CLINIC — upper right ALPHA unit 12+13 and BETA unit 15+16 (14 extracted) from buccal; the T-loop sits in the auxiliary
//          tubes of 13 and 16; insertion, neutral, activation and deactivation are elastica states of the same wire.
// Evidence: fabrication kinematic (ILLUSTRATIVE); installed shapes and force-system DIRECTIONS = STATICS of a planar beam
// model (no material constant, no magnitudes on screen); tooth movement ILLUSTRATIVE; CR markers CONDITIONAL; no FEM.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { BRAND, backgroundCanvas, drawOutro } from '/legacy/ck-biomechanics-3d/ck-core/web/brand.js';
import { drawTopCaption } from '/legacy/ck-biomechanics-3d/ck-core/web/caption.js';
import { fitFontPx } from '/legacy/ck-biomechanics-3d/ck-core/web/kinetic.js';
import { section, program, placed, lerpPose } from '/engines/wire-lab/wire.js';
import { makeMech, continuation, legGap } from './mech.js';
import { buildTLoop, arcsFor, finalTheta } from '/engines/wire-lab/designs/tloop.js';
import { studioEnv } from '/engines/wire-lab/stage.js';
import { WireMesh, wireMaterial } from '/engines/wire-lab/wiremesh.js';
import { LIBRARY, steel } from '/engines/wire-lab/pliers.js';
import { twinBracket, doubleTube, ligature } from '/engines/wire-lab/appliances.js';
import { worldTris, wireProbes, penetrations, inside } from '/engines/wire-lab/qa.js';
import { project, arrow, momentArc, bendMarker, trail, axisLine, pxPerMm } from '/engines/wire-lab/overlay.js';
import { DURATION, FPS, OUTRO_T0, SC, OPS, opTimes, HOOK, SHOW, DISP, PRE, ST, INS, FS, BIO, TYPE, SOURCES, clamp01, smooth, easeInOut, easeOut, lerp, win } from './timeline.js';

const W = BRAND.width, H = BRAND.height, F = 'Montserrat, sans-serif';
const TEETH = '/legacy/ck-biomechanics-3d/ck-assets/anatomy/teeth/zanatomy/';
const SPEC = '../assets/tloop.json';
const INK = { blue: '#4AA3FF', blue2: '#2478C7', orange: '#FF9A3C', amber: '#FFB23E', gold: '#F2D06B', red: '#E56B52', white: '#ffffff', sub: 'rgba(235,242,255,0.78)', ghost: '#BFD9F2' };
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
    this.precomputeStates();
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
      P1: 'HOLD ARM 1 · EDGE AT CORNER 01 · OCCLUSAL', P2: 'SLIM 3 mm TIP BETWEEN THE BARS · HOLD LOWER BAR 1 · GINGIVAL',
      P3: 'SLIM 3 mm TIP BETWEEN THE BARS · HOLD LOWER BAR 2 · GINGIVAL', P4: 'HOLD ARM 2 · EDGE AT CORNER 06 · OCCLUSAL',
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
      P1: 'CORNER 01 = 100° · ARM 1 TILTS 10°', P2: 'CORNER 02 = 100° · LEG 1 + ARM 1 TURN 10°',
      P3: 'CORNER 05 = 100° · LEG 2 + ARM 2 TURN 10°', P4: 'CORNER 06 = 100° · ALL SEGMENTS STAY STRAIGHT',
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
    p.position.set(g.x, g.y - slide, -back - zs); p.quaternion.setFromAxisAngle(new THREE.Vector3(0, 0, 1), g.h); if (k === 'nance') p.mandrel = o?.innerStill ? (o.innerStill === -1 ? -1 : 1) : 0; p.setOpen(open);
    p.updateMatrixWorld(true);
    return { o, g, v, zs, engaged: v > 1.98 };
  }
  stepZ(w = 5) { const L = this.pliers.nance.steps.find((q) => q.w === w) ?? this.pliers.nance.steps[2]; return (L.z0 + L.z1) / 2; }
  renderBench(t, cam = true) {
    const T = this.T, stt = t >= ST.place[0] ? this.stateWire(t) : null, f = stt ? stt.f : this.wireAt(t), zf = stt ? null : this.zfAt(t);
    this.wire.update(f, 0, T.L, zf); this.benchF = f; this.benchZ = zf; this.benchState = stt;
    // hook: the finished loop as a ghost (template position); S05/S06: the fabricated shape (ghost) under the
    // preactivated loop, superimposed on the T (upper bar) so the change of the corner angles is visible
    const ga = win(t, HOOK.ghost[0], HOOK.ghost[1], 0.18, 0.3) * 0.45, pa = win(t, PRE.ghost[0], PRE.ghost[1], 0.3, 0.3) * 0.5;
    this.ghost.mesh.visible = ga > 0.01 || pa > 0.01;
    if (this.ghost.mesh.visible) { this.ghost.update(placed(this.fabProg, T.mid, pa > 0.01 ? f(T.mid) : this.midPose0), 0, T.L, () => -0.6); this.ghost.mesh.material.opacity = Math.max(ga, pa); }
    this.active = {};
    for (const k of Object.keys(this.pliers)) this.active[k] = this.plierPose(k, t, f);
    if (!cam) return;
    const C = t >= SC.tool[0] && t < SC.tool[1] ? this.showCam(t) : this.orthoCam(t);
    this.benchCam = C;
    // top view: the handles and hinge lie far behind the wire plane and would cover the work area; the ortho pass
    // shows the beaks only (cut 9 mm behind the plane). The whole plier is shown in scene 2 and in the side window.
    if (!this.noRender) { this.renderer.clippingPlanes = C === this.ortho ? this.clipBack : []; this.renderer.render(this.bench, C); this.renderer.clippingPlanes = []; }
  }
  // ---------- S06: preactivated -> neutral -> activated (planar elastica between two schematic tubes) -------------------
  precomputeStates() {
    const sp = this.spec, T = this.T, tl = sp.clinic.tubeLen;
    const M = this.bm = makeMech(T, sp, { xA: sp.ibd / 2, y0: 0, tubeLen: tl });
    const N = M.neutral(M.sA0); this.bN = N;
    this.bFreeB = placed(M.PF, M.sA0, M.PA)(N.sbC);                  // free wire clamped in alpha: where beta's point lies
    this.bHom = continuation(24, (u, guess) => M.solve({ sa: M.sA0, sb: N.sbC, pb: lerpPose(this.bFreeB, M.PB, u), guess }));
    this.bNeu = M.solve({ sa: M.sA0, sb: N.sbC, guess: this.bHom(1) });  // = neutral (Fx = 0) reached by insertion
    this.bAct = continuation(16, (u, guess) => M.solve({ sa: M.sA0 + 2 * u, sb: N.sbC - 2 * u, guess }), this.bHom(1));
    this.bActF = M.solve({ sa: M.sA0 + 2, sb: N.sbC - 2, guess: this.bAct(1) });
    // same loop, occlusal-only preactivation 2 x 20 (de Castro group 40°): neutral position for the comparison
    const T2 = buildTLoop({ ...sp, pre: { ...sp.pre, bends: [['F1', 'before', -20], ['F6', 'after', -20]] } }), M2 = makeMech(T2, sp, { xA: sp.ibd / 2, y0: 0, tubeLen: tl });
    const N2 = M2.neutral(M2.sA0), f2 = M2.shape(N2), f1 = M.shape(this.bNeu), a = this.sec.a;
    this.cmp = [{ T: T2, f: f2, leg: legGap(T2, f2, a), name: '2 × 20° OCCLUSAL', sub: 'de Castro group 40°' }, { T, f: f1, leg: legGap(T, f1, a), name: '4 × 10° OCC. + GING.', sub: 'de Castro group 40°° · THIS LOOP' }];
    // off-centre loop (2 mm closer to alpha), same 4 mm activation measured from its own neutral position
    const No = M.neutral(M.sA0 + 2), go = [0, No.u[0], No.u[1]];
    const off = continuation(16, (u, guess) => M.solve({ sa: M.sA0 + 2 + 2 * u, sb: No.sbC - 2 * u, guess }), go);
    this.bOff = M.solve({ sa: M.sA0 + 4, sb: No.sbC - 2, guess: off(1) });
  }
  stateWire(t) {
    const M = this.bm, T = this.T;
    if (t < ST.insert[0]) {
      this._fPre ??= this.wireAt(ST.place[0]);
      const u = easeInOut((t - ST.place[0]) / (ST.place[1] - ST.place[0]));
      return { f: placed(M.PF, M.sA0, lerpPose(this._fPre(M.sA0), M.PA, u)), phase: 'free' };
    }
    let sol, phase;
    if (t < ST.insert[1]) { const u = easeInOut((t - ST.insert[0]) / (ST.insert[1] - ST.insert[0])); sol = M.solve({ sa: M.sA0, sb: this.bN.sbC, pb: lerpPose(this.bFreeB, M.PB, u), guess: this.bHom(u) }); phase = 'insert'; }
    else if (t < ST.activate[0]) { sol = this.bNeu; phase = 'neutral'; }
    else if (t < ST.activate[1]) { const u = easeInOut((t - ST.activate[0]) / (ST.activate[1] - ST.activate[0])); sol = M.solve({ sa: M.sA0 + 2 * u, sb: this.bN.sbC - 2 * u, guess: this.bAct(u) }); phase = 'activate'; }
    else { sol = this.bActF; phase = 'loaded'; }
    void T; return { f: M.shape(sol), sol, phase };
  }
  /** schematic tube outline (attachment) centred at world pose P */
  tubeOutline(cam, P, alpha, label) {
    if (alpha <= 0.01) return; const x = this.ctx, hl = this.spec.clinic.tubeLen / 2, hh = 0.75, c = Math.cos(P.h), s = Math.sin(P.h);
    const pt = (u, v) => this.P(cam, { x: P.x + c * u - s * v, y: P.y + s * u + c * v });
    const q = [pt(-hl, -hh), pt(hl, -hh), pt(hl, hh), pt(-hl, hh)];
    x.save(); x.globalAlpha = alpha; x.fillStyle = 'rgba(200,215,235,0.10)'; x.strokeStyle = 'rgba(220,232,248,0.9)'; x.lineWidth = 3;
    x.beginPath(); q.forEach((p, i) => (i ? x.lineTo(p.x, p.y) : x.moveTo(p.x, p.y))); x.closePath(); x.fill(); x.stroke(); x.restore();
    if (label) this.tag(pt(0, -hh), label, { alpha, dy: 34, color: '#ffffff', size: 30 });
  }
  /** moment arc (amber) for a computed moment M (world CCW +): size ~ |M| / Mref, never a number */
  momentAt(p, M, Mref, rpx, alpha, a0 = -Math.PI / 2) {
    const k = Math.min(1.2, Math.abs(M) / Mref); if (k < 0.04) return;
    momentArc(this.ctx, p, rpx, a0, -Math.sign(M) * (0.5 + 1.9 * k), { color: INK.amber, width: 7, alpha, headSize: 24 });
  }
  forceAt(p, F, len, alpha, label, ldx = 0) {
    const n = Math.hypot(F.Fx, F.Fy); if (n < 1e-12) return;
    const d = { x: F.Fx / n, y: -F.Fy / n }; arrow(this.ctx, p, d, len, { alpha, color: INK.blue, width: 8, headSize: 26 });
    if (label) this.tag({ x: p.x + d.x * len / 2, y: p.y }, label, { alpha, dy: 34, dx: ldx, color: INK.blue, size: 30 });
  }
  overlayStates(t) {
    const C = this.benchCam, M = this.bm, st = this.benchState, text = (...a) => this.text(...a);
    // labels and the comparison are drawn from S05 end on
    const ta = win(t, ST.attach[0], SC.states[1] + 0.1, 0.3, 0.15);
    this.tubeOutline(C, M.PA, ta, 'α'); this.tubeOutline(C, M.PB, ta, 'β');
    if (ta > 0.01) {
      this.dimLine(C, { x: M.PA.x, y: -5.4 }, { x: M.PB.x, y: -5.4 }, `${fmt(this.spec.ibd)} mm`, { side: -1, off: 0, alpha: ta * 0.85, font: `700 30px ${F}` });
      this.tag(this.P(C, { x: 0, y: -9.2 }), 'SCHEMATIC TUBES · LOOP CENTRED BETWEEN α AND β', { alpha: ta * 0.8, size: 22 });
    }
    const Mref = Math.abs(this.bActF.alpha.M), rpx = 1.9 * pxPerMm(C, M.PA, W, H);
    const pA = this.P(C, M.PA), pB = this.P(C, M.PB);
    // STATE 02 label
    const a2 = win(t, SC.pre[1] - 0.1, ST.insert[0] + 0.05, 0.25, 0.2);
    text('STATE 02 · PREACTIVATED LOOP', 60, 440, { a: a2, sp: 5 });
    text('GHOST = FABRICATED · METAL = PREACTIVATED (FREE)', 30, 1440, { w: 700, a: a2, sp: 2, color: INK.sub });
    const ai = win(t, ST.insert[0], ST.insert[1] + 0.05, 0.2, 0.2);
    text('INSERTION', 60, 440, { a: ai, sp: 6 });
    text('THE PREACTIVATION IS STRAIGHTENED ELASTICALLY', 30, 1440, { w: 700, a: ai, sp: 2, color: INK.sub });
    // STATE 03 neutral
    const an = win(t, ST.neutral[0] - 0.05, ST.neutral[1] + 0.05, 0.2, 0.2);
    if (an > 0.01) {
      text('STATE 03 · NEUTRAL POSITION', 60, 440, { a: an, sp: 5 });
      text('Fₓ = 0', 70, 1440, { w: 800, a: an, sp: 4, color: INK.blue });
      text('RESIDUAL MOMENTS MAY REMAIN', 34, 1510, { w: 700, a: an, sp: 3, color: INK.amber });
      text('LEGS PRACTICALLY ABUT · Viecilli & Freitas 2018', 22, 1560, { w: 600, a: an * 0.85, sp: 1.5, color: INK.sub });
      const N = this.bNeu; this.momentAt(pA, N.alpha.M, Mref, rpx, an, -Math.PI * 0.9); this.momentAt(pB, N.beta.M, Mref, rpx, an, -Math.PI * 0.1);
      this.tag(pA, 'Mα', { alpha: an, dx: rpx + 44, dy: -20, color: INK.amber, size: 28 }); this.tag(pB, 'Mβ', { alpha: an, dx: -rpx - 44, dy: -20, color: INK.amber, size: 28 });
    }
    this.comparePanel(t);
    // STATE 04 activation
    const aa = win(t, ST.activate[0] - 0.05, SC.states[1] + 0.1, 0.2, 0.15);
    if (aa > 0.01 && st?.sol) {
      text('STATE 04 · ACTIVATED LOOP', 60, 440, { a: aa, sp: 5 });
      text('ACTIVATION 4 mm · MEASURED FROM NEUTRAL', 40, 1440, { w: 800, a: aa, sp: 2 });
      text('2 + 2 mm · THE LOOP STAYS CENTRED', 28, 1500, { w: 700, a: aa, sp: 2, color: INK.sub });
      const f = st.f, qA = f(M.sA0), qB = f(this.bN.sbC);           // material points that sat in the tubes at neutral
      this.mark(C, f, M.sA0, aa); this.mark(C, f, this.bN.sbC, aa);
      if (Math.abs(qA.x - M.PA.x) > 0.3) { this.dimLine(C, M.PA, qA, `${fmt(qA.x - M.PA.x)}`, { side: -1, off: 1.6, alpha: aa, font: `700 28px ${F}` }); this.dimLine(C, qB, M.PB, `${fmt(M.PB.x - qB.x)}`, { side: -1, off: 1.6, alpha: aa, font: `700 28px ${F}` }); }
      const al = win(t, ST.loaded[0] - 0.1, SC.states[1] + 0.1, 0.25, 0.15), S = st.sol, k = pxPerMm(C, M.PA, W, H);
      this.forceAt({ x: pA.x, y: pA.y + 3.2 * k }, S.alpha, 4.2 * k, al, 'Fα'); this.forceAt({ x: pB.x, y: pB.y + 3.2 * k }, S.beta, 4.2 * k, al, 'Fβ');
      this.momentAt(pA, S.alpha.M, Mref, rpx, al, -Math.PI * 0.9); this.momentAt(pB, S.beta.M, Mref, rpx, al, -Math.PI * 0.1);
      this.tag(pA, 'Mα', { alpha: al, dx: rpx + 44, dy: -20, color: INK.amber, size: 28 }); this.tag(pB, 'Mβ', { alpha: al, dx: -rpx - 44, dy: -20, color: INK.amber, size: 28 });
      text('Fα, Fβ CLOSE THE GAP · Mα, Mβ = COUNTER-MOMENTS', 22, 1560, { w: 600, a: al * 0.9, sp: 1.5, color: INK.sub });
    }
    const fa = win(t, ST.insert[0], SC.states[1] + 0.1, 0.3, 0.15);
    text('PLANAR BEAM MODEL · DIRECTIONS & RATIOS ONLY · NO MAGNITUDES · NOT FEM', 18, 1612, { w: 500, a: fa * 0.7, font: 'Inter', sp: 1, color: INK.sub });
  }
  /** S06 inset: neutral position of the same loop with two preactivations (computed shapes, loop region only) */
  comparePanel(t) {
    const a = win(t, ST.compare[0], ST.compare[1], 0.25, 0.2); if (a <= 0.01) return;
    const x = this.ctx, box = { x: 40, y: 470, w: 1000, h: 420 };
    x.save(); x.globalAlpha = a; x.fillStyle = 'rgba(10,16,26,0.9)'; x.strokeStyle = 'rgba(120,170,230,0.5)'; x.lineWidth = 2; x.beginPath(); x.roundRect(box.x, box.y, box.w, box.h, 14); x.fill(); x.stroke();
    x.font = `700 22px ${F}`; x.fillStyle = INK.sub; x.textAlign = 'left'; x.textBaseline = 'top'; if ('letterSpacing' in x) x.letterSpacing = '2px';
    x.fillText('NEUTRAL POSITION · SAME LOOP · TWO PREACTIVATIONS (COMPUTED)', box.x + 20, box.y + 16);
    this.cmp.forEach((c, i) => {
      const T = c.T, cx0 = box.x + box.w * (0.25 + 0.5 * i), cy0 = box.y + 235, K = 28;
      const pts = []; for (let s = T.sLoopStart - 2.5; s <= T.sLoopEnd + 2.5; s += 0.1) pts.push(c.f(s));
      const mx = c.f(T.mid).x, my = 0, X = (p) => cx0 + (p.x - mx) * K, Y = (p) => cy0 - (p.y - my - 3.5) * K;
      x.strokeStyle = '#dfe6ee'; x.lineWidth = 2 * this.sec.a * K; x.lineCap = 'round'; x.lineJoin = 'round'; x.beginPath(); pts.forEach((p, j) => (j ? x.lineTo(X(p), Y(p)) : x.moveTo(X(p), Y(p)))); x.stroke();
      const lb = c.f(T.legA[0]), lp = c.f(T.legP[1]), m = { x: (X(lb) + X(lp)) / 2, y: (Y(lb) + Y(lp)) / 2 };
      const bad = c.leg.crossed, col = bad ? INK.red : INK.blue;
      x.strokeStyle = col; x.lineWidth = 4; x.beginPath(); x.arc(m.x, m.y, 26, 0, 7); x.stroke();
      x.textAlign = 'center'; x.font = `800 26px ${F}`; x.fillStyle = '#ffffff'; x.fillText(c.name, cx0, box.y + 60);
      x.font = `600 18px ${F}`; x.fillStyle = INK.sub; x.fillText(c.sub, cx0, box.y + 96);
      x.font = `800 26px ${F}`; x.fillStyle = col; x.fillText(bad ? 'LEGS CROSS → CORRECT IT' : 'LEGS PRACTICALLY ABUT', cx0, box.y + box.h - 30);
    });
    x.restore();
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
    at(SC.pre[0] + 0.2, 0, 2.6, 40); at(SC.pre[1] - 0.1, 0, 2.6, 40); at(ST.attach[0] + 0.2, 0, 5.5, 62); at(SC.states[1], 0, 5.5, 62);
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
    const a = (1 - win(t, SC.tool[0] - 0.2, SC.tool[1] + 0.2, 0.2, 0.2)) * (1 - smooth((t - (SC.states[1] - 0.1)) / 0.2));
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
    const L = 5 * k, x0 = 70, y0 = t >= SC.states[0] ? 1350 : 1290;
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
    if (t >= SC.pre[1] - 0.2) this.overlayStates(t);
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
    const act = this.active?.nance; if (!act || !act.o || (act.o.pre && act.o.step !== 3) || t < SC.bending[0]) return;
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
    const FDI = [12, 13, 15, 16];
    const loader = new GLTFLoader(), load = async (n) => { const g = await loader.loadAsync(TEETH + n + '/tooth.glb'); let m; g.scene.traverse((o) => { if (o.isMesh && !m) m = o; }); return m.geometry.clone(); };
    const mirror = (g) => {   // tooth frame (+X distal, left-handed) -> world (+x mesial): mirror X, fix winding
      g.scale(-1, 1, 1); const ix = g.index; if (ix) { const a = ix.array; for (let i = 0; i < a.length; i += 3) { const t = a[i + 1]; a[i + 1] = a[i + 2]; a[i + 2] = t; } ix.needsUpdate = true; }
      g.computeVertexNormals(); g.computeBoundingBox(); return g;
    };
    const G = {}; await Promise.all(FDI.map(async (n) => { G[n] = mirror(await load(n)); }));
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
    const man = await Promise.all(FDI.map((n) => fetch(TEETH + n + '/manifest.json').then((x) => x.json())));
    this.cej = Object.fromEntries(man.map((m) => [m.fdi, m.validation.crown_height_est_mm]));
    const sp = this.spec, CL = sp.clinic, YM = CL.yMain, AUX = CL.aux, YA = YM + AUX, TL = CL.tubeLen;
    // bonding base seated on the most buccal point of the crown under the base (no penetration, small gaps at the edges)
    const buccalZ = (g, y0, y1, xh) => { const p = g.attributes.position; let z = -1e9; for (let i = 0; i < p.count; i++) if (p.getY(i) > y0 && p.getY(i) < y1 && Math.abs(p.getX(i)) < xh) z = Math.max(z, p.getZ(i)); return z; };
    const width = (g) => g.boundingBox.max.x - g.boundingBox.min.x;
    const x13 = 0, x12 = x13 + width(G[13]) / 2 + width(G[12]) / 2, x16 = -sp.ibd, x15 = x16 + width(G[16]) / 2 + width(G[15]) / 2;
    this.space14 = (x13 - width(G[13]) / 2) - (x15 + width(G[15]) / 2);
    this.alpha = new THREE.Group(); this.beta = new THREE.Group(); S.add(this.alpha, this.beta);
    this.teeth = {};
    const mk = (fdi, x, unit, base) => {
      const g = G[fdi], grp = new THREE.Group(), m = new THREE.Mesh(g, toothMat(this.cej[fdi])); m.castShadow = m.receiveShadow = true; grp.add(m);
      const zb = buccalZ(g, ...base); m.position.z = -zb; grp.position.x = x; this.teeth[fdi] = { grp, mesh: m, zb, g, x }; unit.add(grp); return grp;
    };
    mk(12, x12, this.alpha, [YM - 1.65, YM + 1.65, 1.7]); mk(13, x13, this.alpha, [YM - 1.3, YA + 1.3, TL / 2 + 0.2]);
    mk(15, x15, this.beta, [YM - 1.3, YM + 1.3, 1.5]); mk(16, x16, this.beta, [YM - 1.3, YA + 1.3, TL / 2 + 0.2]);
    // appliances: twin brackets on 12 / 15, attachments with a main and an auxiliary tube on 13 / 16
    const metal = steel(this.menv, { rough: 0.22, color: '#d3d8df' });
    const b12 = twinBracket(metal, { b: this.sec.b }), b15 = twinBracket(metal, { w: 3.0, h: 2.6, b: this.sec.b });
    b12.mesh.position.set(0, YM, 0); this.teeth[12].grp.add(b12.mesh); b15.mesh.position.set(0, YM, 0); this.teeth[15].grp.add(b15.mesh);
    const t13 = doubleTube(metal, { b: this.sec.b, aux: AUX, len: TL }), t16 = doubleTube(metal, { b: this.sec.b, aux: AUX, len: TL });
    t13.group.position.set(0, YM, 0); this.teeth[13].grp.add(t13.group); t16.group.position.set(0, YM, 0); this.teeth[16].grp.add(t16.group);
    for (const [br, fdi] of [[b12, 12], [b15, 15]]) { const lg = ligature(br, new THREE.MeshPhysicalMaterial({ color: '#d9dee6', roughness: 0.45, envMap: this.env })); lg.position.set(0, YM, 0); this.teeth[fdi].grp.add(lg); }
    this.zW = b12.slotZ; this.yMain = YM; this.yAux = YA; this.tube = t16; this.tubeLen = TL; this.b12 = b12;
    // passive stainless-steel segments consolidating each unit (main slots / main tubes): rigid units
    const ssMat = steel(this.menv, { rough: 0.3, color: '#aab1ba' });
    const seg = (unit, x0, x1) => { const w = new WireMesh(this.sec, ssMat, { maxLen: 30 }), L = x0 - x1; w.update(placed(program(L, []), 0, { x: x0, y: YM, h: Math.PI }), 0, L); w.mesh.position.z = this.zW; unit.add(w.mesh); return w; };
    this.ssA = seg(this.alpha, x12 + 1.9, x13 - TL / 2 - 0.5); this.ssB = seg(this.beta, x15 + 1.7, x16 - TL / 2 - 0.6);
    // the T-loop
    this.cwire = new WireMesh(this.sec, wireMaterial(this.menv), { maxLen: this.T.L + 1 }); this.cwireG = new THREE.Group(); this.cwireG.add(this.cwire.mesh); S.add(this.cwireG);
    // ghosts (initial positions) and schematic bone
    const ghostMat = new THREE.MeshBasicMaterial({ color: '#dce9f7', transparent: true, opacity: 0, depthWrite: false });
    this.ghosts = {};
    for (const fdi of FDI) { const tt = this.teeth[fdi], m = new THREE.Mesh(tt.g, ghostMat); m.position.set(tt.x, 0, -tt.zb); m.renderOrder = 5; S.add(m); this.ghosts[fdi] = m; }
    this.ghostMat = ghostMat;
    this.bone = this.makeBone(S);
    // landmarks (world, rest): crown tip and apex of each tooth
    const ext = (g, sgn) => { const p = g.attributes.position; let b = null; for (let i = 0; i < p.count; i++) if (!b || sgn * p.getY(i) > sgn * b.y) b = { x: p.getX(i), y: p.getY(i) }; return b; };
    this.lm = Object.fromEntries(FDI.map((n) => { const tt = this.teeth[n], a = ext(tt.g, 1), c = ext(tt.g, -1); return [n, { apex: { x: tt.x + a.x, y: a.y }, tip: { x: tt.x + c.x, y: c.y } }]; }));
    // CONDITIONAL centres of resistance: CL.cr_mm gingival of the main bracket line, mesio-distally inside the unit
    // (weighted toward the larger tooth). Not calculated (no FEM); QA checks they lie in the root region of the unit.
    this.crA = { x: x13 + 0.3 * (x12 - x13), y: YM + CL.cr_mm }; this.crB = { x: x16 + 0.3 * (x15 - x16), y: YM + CL.cr_mm };
    // illustrative centres of rotation for PHASE 01 (controlled tipping): at the apex level of the unit
    const apY = (a, b) => (this.lm[a].apex.y + this.lm[b].apex.y) / 2;
    this.rotA = { x: this.crA.x, y: apY(12, 13) }; this.rotB = { x: this.crB.x, y: apY(15, 16) };
    this.clinicCam = new THREE.PerspectiveCamera(24, W / H, 1, 3000);
    this.precomputeClinic();
  }

  makeBone(S) {
    // schematic alveolar bone: translucent slab behind the buccal plane, roots inside. Not anatomy-accurate (declared).
    const X0 = -33, X1 = 14, FD = [12, 13, 15, 16];
    let zMaxRoot = -1e9;
    for (const fdi of FD) { const tt = this.teeth[fdi], p = tt.g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) > 12) zMaxRoot = Math.max(zMaxRoot, p.getZ(i) - tt.zb); }
    this.zBoneFront = Math.min(zMaxRoot + 0.5, this.zW - this.sec.b - 0.45);
    // crest ~1.4 mm apical to the estimated CEJ over each tooth, lower between teeth, flat over the extraction site
    const c = this.cej, X = (n) => this.teeth[n].x;
    const crest = [[X1, c[12] + 2.0]];
    for (const n of FD) { const w = this.teeth[n].g.boundingBox.max.x - this.teeth[n].g.boundingBox.min.x; crest.push([X(n) + w / 2 - 0.8, c[n] + 0.6], [X(n), c[n] + 1.4], [X(n) - w / 2 + 0.8, c[n] + 0.6]); }
    crest.push([X0, c[16] + 1.6]); crest.sort((a, b) => b[0] - a[0]);
    const sh = new THREE.Shape(); sh.moveTo(X1, 36);
    const spl = new THREE.SplineCurve(crest.map(([px, py]) => new THREE.Vector2(px, py)));
    sh.lineTo(X1, crest[0][1]); for (const v of spl.getPoints(100)) sh.lineTo(v.x, v.y); sh.lineTo(X0, 36); sh.closePath();
    const geo = new THREE.ExtrudeGeometry(sh, { depth: 9, bevelEnabled: true, bevelThickness: 2.2, bevelSize: 1.6, bevelSegments: 6, curveSegments: 40 });
    geo.translate(0, 0, this.zBoneFront - 9 - 2.2);
    const m = new THREE.MeshPhysicalMaterial({ color: '#9fb3cc', emissive: '#5d7696', emissiveIntensity: 0.55, roughness: 0.7, transparent: true, opacity: 0, depthWrite: false, envMap: this.env, envMapIntensity: 0.2, side: THREE.FrontSide });
    m.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;').replace('#include <opaque_fragment>', `float fr = pow(1.0 - abs(dot(normalize(vViewPosition), normal)), 2.0); outgoingLight += vec3(0.55, 0.68, 0.85) * fr * 0.6;
        float edge = (1.0 - smoothstep(26.0, 35.0, vWP.y)) * smoothstep(${X0.toFixed(1)}, ${(X0 + 7).toFixed(1)}, vWP.x) * (1.0 - smoothstep(${(X1 - 5).toFixed(1)}, ${X1.toFixed(1)}, vWP.x));
        diffuseColor.a *= (0.22 + 0.78 * fr) * edge;\n#include <opaque_fragment>`);
    };
    const bone = new THREE.Mesh(geo, m); bone.renderOrder = 8; S.add(bone); this.zMaxRoot = zMaxRoot; return bone;
  }

  // ---------- clinic mechanics -------------------------------------------------------------------------------------
  precomputeClinic() {
    const sp = this.spec, T = this.T, act = sp.activation_mm;
    const M = this.cm = makeMech(T, sp, { xA: 0, y0: this.yAux, tubeLen: this.tubeLen });
    // the loop is set act/2 toward alpha in the neutral position, so that pulling act mm distally through the beta tube
    // leaves it CENTRED between the tubes (Group B, Viecilli 2018)
    const sa = this.cSa = M.sA0 + act / 2, N = this.cN = M.neutral(sa);
    // insertion: posterior arm threaded deep into the 16 tube, anterior end aligned 0.5 mm distal of the 13 tube, then the
    // whole wire slides mesially through both collinear tubes (the neutral loop carries no horizontal force)
    const D = this.cDp = sa + this.tubeLen / 2 + 0.5;
    const g = placed(M.PF, N.sbC - D, M.PB), g0 = g(0), m = sa - D;
    this.cFreeA = { x: g0.x + m * Math.cos(g0.h), y: g0.y + m * Math.sin(g0.h), h: g0.h };
    this.cHom = continuation(24, (u, guess) => M.solve({ sa: sa - D, sb: N.sbC - D, pa: lerpPose(this.cFreeA, M.PA, u), guess }));
    this.cSlide = continuation(16, (u, guess) => M.solve({ sa: sa - D * (1 - u), sb: N.sbC - D * (1 - u), guess }), this.cHom(1));
    this.cNeu = M.solve({ sa, sb: N.sbC, guess: this.cSlide(1) });
    this.cAct = continuation(16, (u, guess) => M.solve({ sa, sb: N.sbC - act * u, guess }), this.cSlide(1));
    this.cSbF = N.sbC - act; this.cActF = M.solve({ sa, sb: this.cSbF, guess: this.cAct(1) });
    this.cinchS = this.cSbF + this.tubeLen / 2 + 0.35;
    this.kapC = (cin) => M.kapWith([{ s0: this.cinchS, R: 0.6, theta: -90 * D2R * cin }]);
    this.kapCin = this.kapC(1);
    const t0 = BIO.p1[0], t1 = BIO.p3[1];
    this.cDe = continuation(40, (u, guess) => M.solve({ sa, sb: this.cSbF, ...this.attachPoses(lerp(t0, t1, u)), guess }), this.cActF.u);
  }
  /** rigid unit transforms (p' = R(a) p + t) at time t: ILLUSTRATIVE three-phase deactivation (Hoenigl 1995 sequence) */
  unitPose(t) {
    const u1 = easeInOut((t - BIO.p1[0]) / (BIO.p1[1] - BIO.p1[0])), u2 = easeInOut((t - BIO.p2[0]) / (BIO.p2[1] - BIO.p2[0])), u3 = easeInOut((t - BIO.p3[0]) / (BIO.p3[1] - BIO.p3[0]));
    const rotAbout = (A, b, o) => { const c = Math.cos(b), s = Math.sin(b), tx = A.tx - o.x, ty = A.ty - o.y; return { a: A.a + b, tx: o.x + c * tx - s * ty, ty: o.y + s * tx + c * ty }; };
    const apply = (A, p) => ({ x: Math.cos(A.a) * p.x - Math.sin(A.a) * p.y + A.tx, y: Math.sin(A.a) * p.x + Math.cos(A.a) * p.y + A.ty });
    const unit = (rot, a1, d2, tube) => {
      let A = rotAbout({ a: 0, tx: 0, ty: 0 }, a1 * u1, rot);                    // PHASE 01 controlled tipping about the apex region
      A = { ...A, tx: A.tx + d2 * u2 };                                          // PHASE 02 translation
      return rotAbout(A, -a1 * u3, apply(A, tube));                             // PHASE 03 root movement about the attachment
    };
    // alpha (12+13): crown distal (clockwise seen from buccal), larger movement; beta (15+16): crown mesial, smaller
    return { A: unit(this.rotA, -3.0 * D2R, -0.35, { x: 0, y: this.yAux }), B: unit(this.rotB, 2.0 * D2R, 0.2, { x: -this.spec.ibd, y: this.yAux }) };
  }
  w2(A, p) { return { x: Math.cos(A.a) * p.x - Math.sin(A.a) * p.y + A.tx, y: Math.sin(A.a) * p.x + Math.cos(A.a) * p.y + A.ty }; }
  attachPoses(t) {
    const U = this.unitPose(t), ib = this.spec.ibd;
    return { pa: { ...this.w2(U.A, { x: 0, y: this.yAux }), h: Math.PI + U.A.a }, pb: { ...this.w2(U.B, { x: -ib, y: this.yAux }), h: Math.PI + U.B.a } };
  }
  /** installed wire at time t: {f, sol, zf, phase} (null before it enters) */
  clinicState(t) {
    const M = this.cm, N = this.cN, sa = this.cSa, D = this.cDp, act = this.spec.activation_mm;
    if (t < INS.loopIn[0]) return null;
    if (t < INS.insert[0]) {   // free (preactivated) wire comes in on the axis of the 16 auxiliary tube and slides in distally
      const fly = 1 - easeOut((t - INS.loopIn[0]) / ((INS.loopIn[1] - INS.loopIn[0]) * 0.5)), o = 9 * (1 - easeInOut((t - INS.loopIn[0] - 0.25) / (INS.loopIn[1] - INS.loopIn[0] - 0.25)));
      return { f: placed(M.PF, N.sbC - D, { x: M.PB.x + o, y: M.PB.y + 8 * fly, h: Math.PI }), zf: () => 6 * fly, phase: 'in' };
    }
    let sol, k = M.kap, phase;
    const ti = (INS.insert[1] - INS.insert[0]) * 0.55 + INS.insert[0];
    if (t < ti) { const u = easeInOut((t - INS.insert[0]) / (ti - INS.insert[0])); sol = M.solve({ sa: sa - D, sb: N.sbC - D, pa: lerpPose(this.cFreeA, M.PA, u), guess: this.cHom(u) }); phase = 'align'; }
    else if (t < INS.insert[1]) { const u = easeInOut((t - ti) / (INS.insert[1] - ti)); sol = M.solve({ sa: sa - D * (1 - u), sb: N.sbC - D * (1 - u), guess: this.cSlide(u) }); phase = 'slide'; }
    else if (t < INS.activate[0]) { sol = this.cNeu; phase = 'neutral'; }
    else if (t < INS.activate[1]) { const u = easeInOut((t - INS.activate[0]) / (INS.activate[1] - INS.activate[0])); sol = M.solve({ sa, sb: N.sbC - act * u, guess: this.cAct(u) }); phase = 'activate'; }
    else if (t < BIO.p1[0]) { sol = this.cActF; k = this.kapC(easeInOut((t - INS.cinch[0]) / (INS.cinch[1] - INS.cinch[0]))); phase = 'loaded'; }
    else { const u = clamp01((t - BIO.p1[0]) / (BIO.p3[1] - BIO.p1[0])); sol = M.solve({ sa, sb: this.cSbF, ...this.attachPoses(t), guess: this.cDe(u) }); k = this.kapCin; phase = 'deactivate'; }
    return { f: M.shape(sol, k), sol, zf: null, phase };
  }

  renderClinic(t) {
    const T = this.T, U = this.unitPose(t);
    for (const [g, A] of [[this.alpha, U.A], [this.beta, U.B]]) { g.rotation.z = A.a; g.position.set(A.tx, A.ty, 0); }
    const st = this.clinicState(t); this.cstate = st; this.U = U;
    this.cwire.mesh.visible = !!st;
    if (st) this.cwire.update(st.f, 0, T.L, st.zf);
    this.cwireG.position.z = this.zW; this.lastZf = st?.zf ?? null; this.clinicF = st?.f ?? null;
    const ga = 0.22 * win(t, BIO.p1[0] - 0.2, 99, 0.4, 0.1); this.ghostMat.opacity = ga; for (const m of Object.values(this.ghosts)) m.visible = ga > 0.01;
    const ba = smooth((t - FS.cr[0] + 0.3) / 0.5); this.bone.material.opacity = 0.6 * ba; this.bone.visible = ba > 0.01;
    const C = this.clinicCam, k = camAt(this.clinicKeys(), t);
    C.position.set(...k.p); C.lookAt(...k.q); C.fov = k.f; C.updateProjectionMatrix(); C.updateMatrixWorld();
    if (!this.noRender) this.renderer.render(this.clinic, C);
  }
  clinicKeys() {
    if (this._ck) return this._ck;
    const K = (t, p, q, f) => ({ t, p, q, f });
    this._ck = [
      K(38.0, [-9.5, 11, 214], [-9.5, 11, 0], 24), K(39.3, [-10.5, 10.5, 198], [-10.5, 10.5, 0], 24), K(41.9, [-10.5, 10.5, 196], [-10.5, 10.5, 0], 24),
      K(42.6, [-9.5, 11.5, 212], [-9.5, 11.5, 0], 24), K(46.3, [-9.5, 11.5, 212], [-9.5, 11.5, 0], 24), K(46.8, [-9.5, 9.5, 212], [-9.5, 9.5, 0], 24), K(50.4, [-9.5, 9.5, 210], [-9.5, 9.5, 0], 24),
    ];
    return this._ck;
  }


  // =================================================================================================================
  //  FRAME
  // =================================================================================================================
  renderFrame(i) { this.renderTime(i / FPS); }
  renderTime(t) {
    const x = this.ctx; x.clearRect(0, 0, W, H);
    const clinic = t >= SC.clinic[0] && t < SC.refs[0], refs = t >= SC.refs[0];
    if (clinic) { this.renderClinic(t); x.drawImage(this.renderer.domElement, 0, 0, W, H); }
    else if (refs) x.drawImage(this.bgC, 0, 0, W, H);
    else {
      x.drawImage(this.bgC, 0, 0, W, H);
      this.renderBench(t);
      this.grid(t);
      x.drawImage(this.renderer.domElement, 0, 0, W, H);
    }
    // scene changes: dissolve through the brand background
    const dip = Math.max(win(t, SC.tool[0] - 0.16, SC.tool[0] + 0.16, 0.16, 0.16), win(t, SC.tool[1] - 0.16, SC.tool[1] + 0.16, 0.16, 0.16), win(t, SC.clinic[0] - 0.22, SC.clinic[0] + 0.25, 0.22, 0.25), win(t, SC.refs[0] - 0.22, SC.refs[0] + 0.2, 0.22, 0.2), 0);
    if (dip > 0.01) { x.save(); x.globalAlpha = dip; x.drawImage(this.bgC, 0, 0, W, H); x.restore(); }
    if (clinic) this.overlayClinic(t); else if (refs) this.references(t); else { this.overlayBench(t); this.pip(t); this.toolCard(t); this.overview(t); this.sequenceStrip(t); }
    this.typography(t);
    if (t < OUTRO_T0 + 0.9) drawTopCaption(x, 1 - smooth((t - OUTRO_T0) / 0.9), W);
    if (t >= OUTRO_T0) {
      const u = t - OUTRO_T0; drawOutro(x, u);
      const a = smooth((u - 1.55) / 0.6);              // series line under the logo (text only; logo untouched)
      if (a > 0.01) { x.save(); x.globalAlpha = a; x.fillStyle = '#ffffff'; x.font = `600 40px ${F}`; x.textAlign = 'center'; x.textBaseline = 'middle'; if ('letterSpacing' in x) x.letterSpacing = '16px'; x.fillText('WIRE LAB', W / 2 + 8, H * 0.455 + 118 + 92 + 86); x.restore(); }
    }
  }
  /** S09: references (only the sources actually opened for this film) and the model's limits */
  references(t) {
    const a = win(t, SC.refs[0] + 0.1, OUTRO_T0 + 0.25, 0.3, 0.35); if (a <= 0.01) return;
    this.text('REFERENCES', 70, 560, { a, sp: 8 });
    SOURCES.forEach((s, i) => this.text(s, 34, 700 + i * 86, { w: 600, a: a * smooth((t - SC.refs[0] - 0.2 - i * 0.12) / 0.3), sp: 1.5, font: 'Inter' }));
    const L = ['FABRICATION · INSTRUMENT MOTION: ILLUSTRATIVE', 'NEUTRAL · ACTIVATION · FORCE DIRECTIONS: PLANAR BEAM MODEL (STATICS)', 'NO MATERIAL CONSTANTS · NO MAGNITUDES · NOT FEM', 'CR POSITIONS CONDITIONAL · TOOTH MOVEMENT ILLUSTRATIVE'];
    L.forEach((s, i) => this.text(s, 22, 1140 + i * 54, { w: 600, a: a * 0.85, sp: 1.5, color: INK.sub, font: 'Inter' }));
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
      else if (st === 'title_c') text(s, 112, 682 + rise, { a, sp: 8, color: INK.amber });
      else if (st === 'title2s') text(s, 60, 440 + rise, { a, sp: 5 });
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
    const pa = win(t, SC.pre[0] + 0.05, SC.pre[1] - 0.05, 0.25, 0.2);
    if (pa > 0.01) text('2 OCCLUSAL + 2 GINGIVAL · de Castro et al. 2015 (group 40°°)', 20, 1600, { w: 600, a: pa * 0.8, font: 'Inter', sp: 1.5, color: INK.sub });
    const ma = win(t, SC.bending[0] + 0.2, SC.check[1], 0.3, 0.3);
    if (ma > 0.01 && !this.ops.some((o) => o.tool === 'bird' && o.swap && t > o.tM0 - 0.2 && t < o.tIn0 + 0.3)) text('TMA 0.017 × 0.025″ · ALL LENGTHS ALONG THE WIRE CENTRELINE · DESIGN', 18, 1590, { w: 500, a: ma * 0.6, font: 'Inter', sp: 1, color: INK.sub });
  }

  // ---------- geometric QA (tools/qa.cjs) -------------------------------------------------------------------------
  qa({ dtBench = 0.05, dtClinic = 0.1 } = {}) {
    this.noRender = true; const T = this.T;
    const rep = { bench: { frames: 0, hits: [], gauge: [], grips: [], static: [] }, template: {}, clinic: { frames: 0, hits: [], slot: [], tube: [], teeth: [] } };
    this._fPre = null;
    for (let t = 0.0; t < SC.states[0]; t += dtBench) {
      this.renderBench(t, false);
      const beaks = []; for (const p of Object.values(this.pliers)) if (p.visible) p.traverse((m) => { if (m.isMesh && m.userData.beak) beaks.push(worldTris(m)); });
      if (!beaks.length) continue; rep.bench.frames++;
      const pr = penetrations(wireProbes(this.wire, 0.85, 1, this.benchZ), beaks);
      if (pr.count) rep.bench.hits.push({ t: +t.toFixed(2), ...pr });
    }
    // wire against itself in 3D (the free end must pass over the formed half, never through it)
    rep.bench.self = { frames: 0, worst_gap_mm: 1e9, hits: [] }; const a2 = 2 * this.sec.a + 0.02, b2 = 2 * this.sec.b + 0.02;
    for (let t = SHOW.steps[1]; t < SC.states[1]; t += dtBench) {
      const stt = t >= ST.place[0] ? this.stateWire(t) : null, f = stt ? stt.f : this.wireAt(t), zf = stt ? null : this.zfAt(t), P = []; for (let s = 0; s <= T.L; s += 0.1) { const q = f(s); P.push([s, q.x, q.y, zf ? zf(s) : 0]); }
      rep.bench.self.frames++; let worst = 1e9, hit = null;
      for (let i = 0; i < P.length; i++) for (let j = i + 25; j < P.length; j++) {
        const d = Math.hypot(P[i][1] - P[j][1], P[i][2] - P[j][2]), dz = Math.abs(P[i][3] - P[j][3]);
        const gap = Math.max(d - 2 * this.sec.a, dz - 2 * this.sec.b); if (gap < worst) worst = gap;
        if (d < a2 && dz < b2 && !hit) hit = { s1: +P[i][0].toFixed(1), s2: +P[j][0].toFixed(1), d: +d.toFixed(3), dz: +dz.toFixed(3) };
      }
      rep.bench.self.worst_gap_mm = Math.min(rep.bench.self.worst_gap_mm, +worst.toFixed(4)); if (hit) rep.bench.self.hits.push({ t: +t.toFixed(2), phase: stt?.phase ?? 'fabrication', gap: +worst.toFixed(4), ...hit });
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
    // clinic: wire vs every solid, wire inside both auxiliary tubes, unit vs unit, CR in the root region
    const lumenHalf = 0.018 * 25.4 / 2 + 0.01, TLh = this.tubeLen / 2;
    for (let t = SC.clinic[0] + 0.3; t < SC.refs[0]; t += dtClinic) {
      this.renderClinic(t); rep.clinic.frames++; const st = this.cstate; if (!st) continue;
      const solids = []; this.clinic.traverse((m) => { if (m.isMesh && m.visible && m !== this.cwire.mesh && m !== this.bone && !Object.values(this.ghosts).includes(m)) solids.push(worldTris(m)); });
      const pr = penetrations(wireProbes(this.cwire, 0.85, 1, this.lastZf), solids);
      if (pr.count) rep.clinic.hits.push({ t: +t.toFixed(2), phase: st.phase, ...pr });
      for (const [fdi, key, from] of [[16, 'tube', INS.insert[0]], [13, 'slot', INS.insert[1]]]) {
        if (t < from) continue;
        const inv = new THREE.Matrix4().copy(this.teeth[fdi].grp.matrixWorld).invert(); let n = 0, worst = -1;
        for (const p of this.cwire.pts) { const b = new THREE.Vector3(p.x, p.y, this.zW).applyMatrix4(inv), dy = b.y - this.yAux; if (Math.abs(b.x) < TLh - 0.05 && Math.abs(dy) < 1) { n++; worst = Math.max(worst, Math.abs(dy) + this.sec.a - lumenHalf); } }
        rep.clinic[key].push({ t: +t.toFixed(2), tooth: fdi, samples: n, excess_mm: +worst.toFixed(4) });
      }
      if (t >= BIO.p1[0]) {
        const Sb = [15, 16].map((n) => worldTris(this.teeth[n].mesh)); let n = 0;
        for (const fdi of [12, 13]) { const c = this.teeth[fdi].mesh, Pp = c.geometry.attributes.position; c.updateWorldMatrix(true, false); for (let i = 0; i < Pp.count; i += 3) { const q = new THREE.Vector3().fromBufferAttribute(Pp, i).applyMatrix4(c.matrixWorld); if (Sb.some((S) => inside(S, q))) n++; } }
        rep.clinic.teeth.push({ t: +t.toFixed(2), alpha_in_beta: n });
      }
    }
    // centres of resistance (conditional markers) inside the root region of their unit
    const crq = (cr, fd) => { const L = fd.map((n) => this.lm[n]), ys = fd.map((n) => this.cej[n]); return { cr, cej_max: Math.max(...ys), apex_min: Math.min(...L.map((q) => q.apex.y)), apex_x: L.map((q) => +q.apex.x.toFixed(2)), ok: cr.y > Math.max(...ys) && cr.y < Math.min(...L.map((q) => q.apex.y)) && cr.x >= Math.min(...L.map((q) => q.apex.x)) - 1.5 && cr.x <= Math.max(...L.map((q) => q.apex.x)) + 1.5 }; };
    rep.cr = { alpha: crq(this.crA, [12, 13]), beta: crq(this.crB, [15, 16]), d_from_aux_line_mm: +(this.spec.clinic.cr_mm - this.spec.clinic.aux).toFixed(2) };
    rep.mech = this.mechReport();
    this.noRender = false; return rep;
  }


  /** force-system numbers of the film's own solutions (EI = 1, so only signs / ratios / mm are meaningful) */
  mechReport() {
    const r = (S) => { const F = Math.abs(S.alpha.Fx); return { Fx_alpha: S.alpha.Fx, Fy_alpha: S.alpha.Fy, Fx_beta: S.beta.Fx, Fy_beta: S.beta.Fy, M_alpha: S.alpha.M, M_beta: S.beta.M, sumF: S.sumF, sumM: S.sumM, MF_alpha_mm: F > 1e-12 ? Math.abs(S.alpha.M) / F : null, MF_beta_mm: F > 1e-12 ? Math.abs(S.beta.M) / F : null, Malpha_over_Mbeta: Math.abs(S.alpha.M / S.beta.M), Fy_over_Fx: F > 1e-12 ? S.alpha.Fy / F : null, residual: S.residual }; };
    const a = this.sec.a, out = {};
    out.bench_neutral = { ...r(this.bNeu), legs: legGap(this.T, this.bm.shape(this.bNeu), a) };
    out.bench_activated_4mm = { ...r(this.bActF), legs: legGap(this.T, this.bm.shape(this.bActF), a) };
    out.bench_offcentre_2mm_toward_alpha = r(this.bOff);
    out.compare_neutral = this.cmp.map((c) => ({ name: c.name, ...c.leg }));
    out.clinic_neutral = r(this.cNeu);
    const fA = this.cm.shape(this.cActF); out.clinic_activated = { ...r(this.cActF), loop_mid_x: fA(this.T.mid).x, ibd_centre_x: -this.spec.ibd / 2 };
    out.clinic_deactivation = [];
    for (let i = 0; i <= 8; i++) { const t = lerp(BIO.p1[0], BIO.p3[1], i / 8), S = this.clinicState(t).sol; out.clinic_deactivation.push({ t: +t.toFixed(2), ...r(S) }); }
    out.activation_sweep_bench = [];
    for (let i = 1; i <= 6; i++) { const S = this.bm.solve({ sa: this.bm.sA0 + i / 2, sb: this.bN.sbC - i / 2, guess: this.bAct(Math.min(1, i / 4)) }); out.activation_sweep_bench.push({ activation_mm: i, ...r(S) }); }
    return out;
  }
  // ---------- clinic overlays ---------------------------------------------------------------------------------------
  overlayClinic(t) {
    const x = this.ctx, C = this.clinicCam, z = this.zW, sp = this.spec, text = (...a) => this.text(...a), st = this.cstate;
    const P = (p, zz = z) => this.P(C, { x: p.x, y: p.y, z: zz }), U = this.U, k = pxPerMm(C, { x: -11.5, y: 8, z }, W, H);
    const pa = this.w2(U.A, { x: 0, y: this.yAux }), pb = this.w2(U.B, { x: -sp.ibd, y: this.yAux });
    // S07 a — the two units
    const ua = win(t, INS.units[0], FS.forces[0], 0.3, 0.3);
    if (ua > 0.01) {
      const la = this.P(C, { x: (this.teeth[12].x + 0) / 2, y: -6.0, z }), lb = this.P(C, { x: (this.teeth[15].x + this.teeth[16].x) / 2, y: -6.0, z });
      this.tag(la, 'α UNIT · 13 + 12', { alpha: ua, dy: 0, color: '#ffffff', size: 32 }); this.tag(lb, 'β UNIT · 16 + 15', { alpha: ua, dy: 0, color: '#ffffff', size: 32 });
      this.tag(la, 'RIGID SS SEGMENT', { alpha: ua * 0.8, dy: 40, size: 20 }); this.tag(lb, 'RIGID SS SEGMENT', { alpha: ua * 0.8, dy: 40, size: 20 });
    }
    const lab = (s, t0, t1, y = 440, px = 60, color = '#ffffff') => text(s, px, y, { a: win(t, t0, t1, 0.2, 0.2), sp: 5, color });
    lab('SEGMENTAL SPACE CLOSURE', SC.clinic[0] + 0.2, INS.insert[0]);
    lab('INSERTION · AUXILIARY TUBES', INS.insert[0], INS.neutral[0] + 0.05);
    lab('NEUTRAL POSITION · Fₓ = 0', INS.neutral[0], INS.activate[0] + 0.05);
    text('RESIDUAL MOMENTS MAY REMAIN', 30, 530, { a: win(t, INS.neutral[0] + 0.1, INS.activate[0] + 0.05, 0.2, 0.2), sp: 3, color: INK.amber });
    lab('ACTIVATION 4 mm FROM NEUTRAL', INS.activate[0], FS.forces[0] + 0.1);
    lab('FORCE SYSTEM', FS.forces[0], FS.eq[0] + 0.05);
    text('LOOP SET 2 mm TOWARD α → AFTER ACTIVATION IT IS CENTRED', 22, 1440, { w: 600, a: win(t, INS.neutral[0], FS.forces[0] + 0.1, 0.2, 0.2) * 0.9, sp: 1.5, color: INK.sub });
    text('ARMS INSERTED AND HELD IN THE TUBES OF 13 AND 16', 22, 1490, { w: 600, a: win(t, INS.insert[0] + 0.3, FS.forces[0] + 0.1, 0.2, 0.2) * 0.9, sp: 1.5, color: INK.sub });
    // activation arrow on the tail (pull distally)
    const aa = win(t, INS.activate[0] - 0.1, INS.activate[1] + 0.1, 0.15, 0.2);
    if (aa > 0.01 && st) { const e = st.f(this.T.L - 1), p = P(e); arrow(x, { x: p.x + 0.6 * k, y: p.y }, { x: -1, y: 0 }, 3.2 * k, { alpha: aa, color: INK.white, width: 6, headSize: 22 }); }
    // inter-attachment distance and its centre; loop centre
    const da = win(t, INS.neutral[0], FS.offc[0] + 0.1, 0.3, 0.3);
    if (da > 0.01 && st) {
      const y = -2.2, A = P({ x: pa.x, y }), B = P({ x: pb.x, y }), c = { x: (A.x + B.x) / 2, y: A.y };
      this.dimLine(C, { x: pa.x, y, z }, { x: pb.x, y, z }, '', { side: 1, off: 0, alpha: da * 0.8, color: 'rgba(235,242,255,0.85)' });
      x.save(); x.globalAlpha = da; x.strokeStyle = '#ffffff'; x.lineWidth = 3; x.beginPath(); x.moveTo(c.x, c.y - 16); x.lineTo(c.x, c.y + 16); x.stroke(); x.restore();
      this.tag(c, 'CENTRE OF THE INTER-ATTACHMENT DISTANCE', { alpha: da, dy: 34, size: 18 });
      const lm = P(st.f(this.T.mid)), cent = smooth((t - INS.activate[1]) / 0.3);
      x.save(); x.globalAlpha = da * 0.8; x.setLineDash([6, 8]); x.strokeStyle = cent > 0.5 ? INK.blue : 'rgba(235,242,255,0.6)'; x.lineWidth = 2.5; x.beginPath(); x.moveTo(lm.x, lm.y - 14); x.lineTo(lm.x, c.y - 18); x.stroke(); x.restore();
    }
    if (t < FS.forces[0] || !st) return;
    // S07 — force system on the activated state (directions from the elastica solution; no magnitudes)
    const S = st.sol, Mref = Math.abs(this.cActF.alpha.M), fa = win(t, FS.forces[0], BIO.p1[0] + 0.05, 0.3, 0.25), A = P(pa), B = P(pb);
    if (fa > 0.01) {
      this.forceAt(A, S.alpha, 5.0 * k, fa, 'Fα'); this.forceAt(B, S.beta, 5.0 * k, fa, 'Fβ');
      this.momentAt(A, S.alpha.M, Mref, 2.3 * k, fa, -Math.PI * 0.95); this.momentAt(B, S.beta.M, Mref, 2.3 * k, fa, -Math.PI * 0.05);
      this.tag(A, 'Mα', { alpha: fa, dx: 3.2 * k, dy: -2.6 * k, color: INK.amber, size: 30 }); this.tag(B, 'Mβ', { alpha: fa, dx: -3.2 * k, dy: -2.6 * k, color: INK.amber, size: 30 });
    }
    // conditional centres of resistance (gold) and the distance d from the line of force
    const ca = win(t, FS.cr[0], OUTRO_T0, 0.3, 0.3) * (1 - smooth((t - SC.refs[0] + 0.3) / 0.3));
    for (const [cr, Au, name] of [[this.crA, U.A, 'CRα'], [this.crB, U.B, 'CRβ']]) {
      const q = P(this.w2(Au, cr), 0); if (ca <= 0.01) break;
      x.save(); x.globalAlpha = ca; x.fillStyle = INK.gold; x.shadowColor = INK.gold; x.shadowBlur = 18; x.beginPath(); x.arc(q.x, q.y, 11, 0, 7); x.fill();
      x.shadowBlur = 0; x.strokeStyle = '#1b2533'; x.lineWidth = 2; x.beginPath(); x.arc(q.x, q.y, 11, 0, 7); x.stroke(); x.restore();
      this.tag(q, name, { alpha: ca, dy: -34, color: INK.gold, size: 28 });
    }
    if (ca > 0.01) for (const [cr, Au] of [[this.crA, U.A], [this.crB, U.B]]) this.tag(P(this.w2(Au, cr), 0), 'CONDITIONAL', { alpha: ca * 0.85, dy: -66, color: INK.gold, size: 17 });
    const dA = win(t, FS.couple[0], BIO.p1[0] + 0.05, 0.3, 0.25);
    if (dA > 0.01) {
      const q = P(this.w2(U.A, this.crA), 0), f0 = P({ x: this.crA.x, y: this.yAux });
      x.save(); x.globalAlpha = dA; x.setLineDash([8, 8]); x.strokeStyle = INK.gold; x.lineWidth = 3; x.beginPath(); x.moveTo(q.x, q.y); x.lineTo(q.x, f0.y); x.stroke(); x.restore();
      this.tag({ x: q.x, y: (q.y + f0.y) / 2 }, 'd', { alpha: dA, dx: -28, dy: 0, color: INK.gold, size: 34 });
    }
    // equilibrium — each line is shown only if the computed solution satisfies it
    const ea = win(t, FS.eq[0], FS.eq[1], 0.3, 0.25);
    if (ea > 0.01) {
      const F = Math.abs(S.alpha.Fx), ok = { F: S.sumF < 1e-6 * Math.max(F, 1e-9) + 1e-12, M: Math.abs(S.sumM) < 1e-3 * Math.abs(S.alpha.M), X: S.alpha.Fx < 0 && S.beta.Fx > 0, MM: Math.sign(S.alpha.M) === -Math.sign(S.beta.M), Y: Math.abs(S.alpha.Fy) < 0.05 * F };
      this.okEq = ok;
      const box = { x: 40, y: 262, w: 1000, h: 300 }; x.save(); x.globalAlpha = ea; x.fillStyle = 'rgba(10,16,26,0.86)'; x.strokeStyle = 'rgba(120,170,230,0.45)'; x.lineWidth = 2; x.beginPath(); x.roundRect(box.x, box.y, box.w, box.h, 14); x.fill(); x.stroke(); x.restore();
      const L = [['ΣF = 0   ·   ΣM = 0', ok.F && ok.M, '#ffffff'], ['Fₓα + Fₓβ = 0', ok.X, INK.blue], ['Mα + Mβ ≈ 0  (CENTRED)', ok.MM, INK.amber], ['Fᵧ ≈ 0  · SYMMETRIC CASE ONLY', ok.Y, INK.blue]];
      L.forEach(([s, good, col], i) => { if (good) text(s, 40, box.y + 72 + i * 64, { w: 800, a: ea * smooth((t - FS.eq[0] - i * 0.25) / 0.3), sp: 3, color: col }); });
    }
    const ka = win(t, FS.couple[0], FS.offc[0] + 0.05, 0.3, 0.25);
    text('COUPLE Mα (FROM THE LOOP)  ≠  F × d (FORCE ABOUT CRα)', 24, 1440, { w: 700, a: ka, sp: 1.5 });
    text('AT CRα: THE FORCE + (Mα − F × d) = THE RESULTANT', 22, 1494, { w: 600, a: ka * 0.9, sp: 1.5, color: INK.sub });
    text('M/F = MOMENT ÷ FORCE (mm) · M/F = d → TRANSLATION (SIMPLIFIED MODEL)', 20, 1546, { w: 600, a: ka * 0.9, sp: 1.2, color: INK.sub });
    text('EQUAL & OPPOSITE MOMENTS ≠ EQUAL TOOTH MOVEMENT', 24, 1440, { w: 700, a: win(t, FS.eq[0] + 0.1, FS.couple[0] + 0.05, 0.25, 0.2), sp: 1.5 });
    this.offCenterPanel(t);
    if (t < BIO.p1[0] - 0.3) { text('PLANAR BEAM MODEL · DIRECTIONS & RATIOS ONLY · NO MAGNITUDES · NOT FEM', 18, 1612, { w: 500, a: fa * 0.7, font: 'Inter', sp: 1, color: INK.sub }); return; }
    // S08 — deactivation in three illustrative phases (Hoenigl 1995), long axes and ghosts
    const ph = [['PHASE 01 · CONTROLLED TIPPING', BIO.p1], ['PHASE 02 · TRANSLATION', BIO.p2], ['PHASE 03 · ROOT UPRIGHTING', BIO.p3]];
    ph.forEach(([s, w], i) => lab(s, w[0] - 0.05, i === 2 ? BIO.hold[1] : w[1] + 0.05, 440, 56));
    const ax = win(t, BIO.p1[0] - 0.1, SC.refs[0], 0.3, 0.25);
    for (const [fdi, Au] of [[13, U.A], [16, U.B]]) {
      const L = this.lm[fdi], tip = P(this.w2(Au, L.tip), 0), ap = P(this.w2(Au, L.apex), 0);
      axisLine(x, P(L.tip, 0), P(L.apex, 0), { alpha: ax * 0.5, dash: [10, 10], width: 2.5 });
      axisLine(x, tip, ap, { alpha: ax * 0.95, width: 3 });
      const tr = [], ta = []; for (let s = BIO.p1[0]; s <= t; s += 0.1) { const q = this.unitPose(s)[fdi === 13 ? 'A' : 'B']; tr.push(P(this.w2(q, L.tip), 0)); ta.push(P(this.w2(q, L.apex), 0)); }
      trail(x, tr, { alpha: ax }); trail(x, ta, { alpha: ax * 0.85 });
    }
    this.mfGauge(t);
    text('M/F ↑ AS THE LOOP DEACTIVATES', 40, 1440, { w: 800, a: win(t, BIO.p1[0] + 0.3, SC.refs[0], 0.3, 0.25), sp: 2, color: INK.amber });
    text('ILLUSTRATIVE TOOTH MOVEMENT · TIME-LAPSE · DURATION CONDITIONAL', 20, 1500, { w: 600, a: ax * 0.85, sp: 1.2, color: INK.sub });
    const a3 = win(t, BIO.p3[0] + 0.2, SC.refs[0], 0.3, 0.25);
    text('3D CONTROL REQUIRES ADDITIONAL CONSIDERATIONS', 28, 1560, { w: 800, a: a3, sp: 1.5 });
    text('ANGULATION ≠ TORQUE ≠ ROTATION · SLOT PLAY · NOT IN THIS PLANAR MODEL', 18, 1606, { w: 500, a: a3 * 0.8, font: 'Inter', sp: 1, color: INK.sub });
  }
  /** schematic M/F scale relative to d (no numbers): the marker rises through the three phases (Hoenigl 1995) */
  mfGauge(t) {
    const a = win(t, BIO.p1[0], SC.refs[0], 0.3, 0.25); if (a <= 0.01) return;
    const x = this.ctx, y = 600, x0 = 200, x1 = 880, xd = (x0 + x1) / 2;
    const u = clamp01((t - BIO.p1[0]) / (BIO.p3[1] - BIO.p1[0])), xm = lerp(x0 + 70, x1 - 60, easeInOut(u));
    x.save(); x.globalAlpha = a; x.fillStyle = 'rgba(10,16,26,0.82)'; x.strokeStyle = 'rgba(120,170,230,0.45)'; x.lineWidth = 2; x.beginPath(); x.roundRect(x0 - 140, y - 62, x1 - x0 + 200, 128, 14); x.fill(); x.stroke();
    x.strokeStyle = 'rgba(235,242,255,0.7)'; x.lineWidth = 4; x.beginPath(); x.moveTo(x0, y); x.lineTo(x1, y); x.stroke();
    x.strokeStyle = INK.gold; x.lineWidth = 3; x.beginPath(); x.moveTo(xd, y - 22); x.lineTo(xd, y + 22); x.stroke();
    x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `800 26px ${F}`; x.fillStyle = '#ffffff'; x.fillText('M/F', x0 - 75, y - 10);
    x.font = `600 14px ${F}`; x.fillStyle = INK.sub; x.fillText('SCHEMATIC', x0 - 75, y + 20);
    x.font = `700 20px ${F}`; x.fillStyle = INK.sub; x.fillText('< d · TIPPING', x0 + 95, y + 38); x.fillText('> d · ROOT', x1 - 70, y + 38);
    x.fillStyle = INK.gold; x.font = `800 20px ${F}`; x.fillText('= d · TRANSLATION', xd, y + 38);
    x.fillStyle = INK.amber; x.shadowColor = INK.amber; x.shadowBlur = 14; x.beginPath(); x.moveTo(xm, y - 8); x.lineTo(xm - 13, y - 30); x.lineTo(xm + 13, y - 30); x.closePath(); x.fill(); x.restore();
  }
  /** centred vs off-centre loop: directions and relative sizes from the planar model (bench configuration) */
  offCenterPanel(t) {
    const a = win(t, FS.offc[0], FS.offc[1], 0.25, 0.2); if (a <= 0.01) return;
    const x = this.ctx, box = { x: 40, y: 262, w: 1000, h: 560 };
    x.save(); x.globalAlpha = a; x.fillStyle = 'rgba(10,16,26,0.92)'; x.strokeStyle = 'rgba(120,170,230,0.5)'; x.lineWidth = 2; x.beginPath(); x.roundRect(box.x, box.y, box.w, box.h, 14); x.fill(); x.stroke(); x.restore();
    const Mref = Math.max(Math.abs(this.bOff.alpha.M), Math.abs(this.bOff.beta.M));
    const row = (sol, y, title, loopX, col) => {
      const xa = box.x + 840, xb = box.x + 160, cx = lerp(xb, xa, loopX);
      x.save(); x.globalAlpha = a; x.strokeStyle = 'rgba(235,242,255,0.85)'; x.lineWidth = 3;
      for (const X of [xa, xb]) { x.strokeRect(X - 34, y - 14, 68, 28); }
      x.beginPath(); x.moveTo(xb + 34, y); x.lineTo(cx - 22, y); x.lineTo(cx - 22, y - 70); x.moveTo(cx + 22, y - 70); x.lineTo(cx + 22, y); x.lineTo(xa - 34, y); x.moveTo(cx - 60, y - 70); x.lineTo(cx + 60, y - 70); x.stroke();
      x.font = `800 24px ${F}`; x.fillStyle = col; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(title, box.x + box.w / 2, y - 120);
      x.font = `700 22px ${F}`; x.fillStyle = '#ffffff'; x.fillText('α', xa, y + 40); x.fillText('β', xb, y + 40); x.restore();
      const n = Math.abs(sol.alpha.Fx);
      for (const [X, Fv, Mv, a0] of [[xa, sol.alpha, sol.alpha.M, -Math.PI * 0.95], [xb, sol.beta, sol.beta.M, -Math.PI * 0.05]]) {
        arrow(x, { x: X, y }, { x: Math.sign(Fv.Fx), y: 0 }, 70, { alpha: a, color: INK.blue, width: 6, headSize: 20 });
        if (Math.abs(Fv.Fy) > 0.05 * n) arrow(x, { x: X, y: y }, { x: 0, y: -Math.sign(Fv.Fy) }, 46, { alpha: a, color: INK.blue, width: 5, headSize: 18 });
        momentArc(x, { x: X, y }, 30 + 26 * Math.abs(Mv) / Mref, a0, -Math.sign(Mv) * (0.5 + 1.9 * Math.abs(Mv) / Mref), { color: INK.amber, width: 6, alpha: a, headSize: 20 });
      }
    };
    row(this.bActF, box.y + 200, 'CENTERED LOOP → SYMMETRIC FORCE SYSTEM', 0.5, '#ffffff');
    row(this.bOff, box.y + 440, 'OFF-CENTER LOOP → DIFFERENTIAL MOMENTS', 0.5 + 2 / this.spec.ibd * 1.6, INK.amber);
    x.save(); x.globalAlpha = a * 0.8; x.font = `600 17px ${F}`; x.fillStyle = INK.sub; x.textAlign = 'center'; x.fillText('LOOP 2 mm CLOSER TO α · PLANAR MODEL · ARC SIZE ∝ MOMENT · VERTICAL FORCES FROM EQUILIBRIUM', box.x + box.w / 2, box.y + box.h - 22); x.restore();
  }

}
