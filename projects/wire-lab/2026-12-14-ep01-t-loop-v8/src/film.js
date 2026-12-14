// CK WIRE LAB · EP01 V7 — HOW TO BEND A T-LOOP? SIMPLE CLINICAL PROTOCOL. One asymmetric loop (legs 4 / 5 mm, apical width
// 10 mm, TMA 0.017 x 0.025) bent from one end to the other, activated by spreading the legs, inserted into the canine MAIN slot
// and the 26 auxiliary tube. Deterministic Three.js film (window.CK). No voice-over. Not a copy of the Burstone loop.
//
// BENCH  — the wire plane is world XY, stable ORTHOGRAPHIC camera over a 1 mm grid. The plier never moves while it bends: the held
//          part stays still, the free part wraps around the working surface. Every size on screen is computed from
//          designs/tloop.js (never typed in).
// ACT    — one preactivation (documented curvature, Viecilli & Freitas 2018 Fig 2), then the loop between two schematic fixations
//          1 mm apart in height: neutral, then elastic activation (legs spread) = planar elastica (src/mech.js, EI = 1).
// CLINIC — upper LEFT quadrant from buccal (21 22 23 | 24 extracted | 25 26 27): canine 23 alone, T-loop arm in its MAIN slot;
//          posterior segment 25-26-27 (passive SS in the main slots), T-loop arm in the 26 AUXILIARY tube. Built in the V6 right-side
//          layout and mirrored (group scale.x = -1), so the wire runs from end A (26, right) to end B (canine, left) as on the bench.
// Evidence: fabrication kinematic (ILLUSTRATIVE); installed shapes and force DIRECTIONS = STATICS of a planar beam model (no
// material constant, no magnitudes on screen); tooth movement ILLUSTRATIVE (time-lapse); no FEM.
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
import { FPS, OUTRO_T0, SC, OPS, opTimes, HOOK, SHOW, DISP, PRE, ST, INS, FS, BIO, TYPE, clamp01, smooth, easeInOut, easeOut, lerp, win } from './timeline.js';
const DIGI = '../assets/viecilli2018_fig1_fig2_digitised.json';

const W = BRAND.width, H = BRAND.height, F = 'Montserrat, sans-serif';
const TEETH = '/legacy/ck-biomechanics-3d/ck-assets/anatomy/teeth/zanatomy/';
const SPEC = '../assets/tloop.json';
const INK = { blue: '#4AA3FF', blue2: '#2478C7', orange: '#FF9A3C', amber: '#FFB23E', gold: '#F2D06B', red: '#E56B52', white: '#ffffff', sub: 'rgba(235,242,255,0.78)', ghost: '#BFD9F2' };
const D2R = Math.PI / 180;
const PHI = { nance: 18 * D2R, bird: 8 * D2R, birdR: 8 * D2R };
const PIP = { x: 640, y: 262, s: 400 };                       // picture-in-picture box (px): side view of the working step
const TOOLNAME = { nance: 'NANCE', bird: 'BIRD BEAK 139' };
const fdeg = (v) => (Math.abs(v - Math.round(v)) < 0.05 ? String(Math.round(v)) : v.toFixed(1));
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
    this.digi = await fetch(new URL(DIGI, import.meta.url)).then((x) => x.json());
    this.sec = section(this.spec.wire.section);
    this.T = buildTLoop(this.spec);
    this.HOLD = Object.fromEntries((this.spec.holdEnd || []).map((k) => [k, true]));
    // display / template pose: finished (not preactivated) loop centred on x = 0, arms on y = 0, loop up (+y)
    const T = this.T, f0 = placed(program(T.L, arcsFor(T, finalTheta(T, false))), 0, { x: 0, y: 0, h: Math.PI });
    this.A0 = { x: -f0(T.mid).x, y: 0, h: Math.PI };
    this.midPose0 = { ...f0(T.mid), x: 0 };
    this.dyB = f0(T.L).y - f0(0).y;   // V7: end-B arm relative to the end-A arm (legs 4 / 5 -> -1.0 mm)
    this.schedule();
    this.buildBench();
    this.buildCards();
    await this.buildClinic();
    this.buildGauge();
    this.precomputeStates();   // V7: the bench demo reuses the clinic geometry (translated), so it runs after the clinic
    await Promise.all([document.fonts.load(`800 60px ${F}`), document.fonts.load(`600 30px ${F}`), document.fonts.load('500 28px Inter')]);
  }

  // =================================================================================================================
  //  SCHEDULE: ops (measure -> plier in -> close -> bend -> open -> out) and the rigid anchoring of the wire
  // =================================================================================================================
  schedule() {
    const T = this.T, byId = Object.fromEntries([...T.F, ...T.pre].map((b) => [b.id, b])), end = (b) => b.s0 + b.R * Math.abs(b.angle);
    const B = (id) => byId[id], sp = this.spec;
    // V8: the author's hand protocol. Measured segment before each action [from, to] (material coordinates, straight parts):
    // STEP 02 leg 1 = the 4 mm step; STEP 03 first horizontal = the 5 mm step from leg 1; STEP 04 from the zone of the future
    // leg 2 a 5 mm step along the upper horizontal; STEP 05 second horizontal = the 5 mm step; STEP 06 leg 2 = the 5 mm step.
    const M = {
      S2: [end(B('F1')), B('F2').s0, 'LEG 1'], S3a: [end(B('F2')), B('F3').s0, 'FROM LEG 1'],
      S4a: [B('F4').s0 - 5.0, B('F4').s0, 'LEG 2 ZONE'], S5: [end(B('F4')), B('F5').s0, 'FROM THE LOOP'], S6: [end(B('F5')), B('F6').s0, 'LEG 2'],
    };
    const fFin = placed(program(T.L, arcsFor(T, finalTheta(T, false))), 0, this.A0);   // finished loop, as on the bench
    const seen = {};
    this.ops = OPS.map((o, i) => {
      const b = B(o.b), hold = !!this.HOLD[o.b], m = M[o.id], fr = o.frac ?? [0, 1], degAll = Math.round(Math.abs(b.angle) / D2R);
      const op = { ...o, ...opTimes(o), bid: o.b, b, hold, frac: fr, deg: Math.round(degAll * (fr[1] - fr[0])), deg0: Math.round(degAll * fr[0]), degAll, grip: hold ? end(b) : b.s0 };
      op.meas = m ? { s0: m[0], s1: m[1], len: Math.abs(m[1] - m[0]), from: m[2] } : null;
      op.chip = `STEP ${two(o.n)} — ${o.name}`;
      const q = fFin(b.s0 + b.R * Math.PI / 2), dir = Math.abs(Math.sin(q.h)) > Math.abs(Math.cos(q.h)) ? (Math.sin(q.h) > 0 ? 'UP' : 'DOWN') : (Math.cos(q.h) > 0 ? 'RIGHT' : 'LEFT');
      op.formula = o.kind === 'pre' ? `NANCE · ${o.step} mm STEP · SMALL PRE-BEND`
        : o.kind === 'bird' ? `BIRD BEAK 139 · ROUND ${degAll}° ${dir}`
        : o.noMeas ? `NANCE · LONG ARM LEFT · ${degAll}° ${dir}` : `NANCE · ${o.step} mm STEP · ${degAll}° ${dir}`;
      op.card = i > 0 && !seen[o.tool] && o.tool !== OPS[0].tool; seen[o.tool] = true;
      return op;
    });
    this.ops.forEach((o, i) => {
      const prev = this.ops.slice(0, i).reverse().find((q) => q.tool === o.tool), next = this.ops.slice(i + 1).find((q) => q.tool === o.tool);
      o.prevSame = prev && o.tIn0 - prev.tL < 1.0 ? prev : null; o.nextSame = next && next.tIn0 - o.tL < 1.0 ? next : null;
      o.swap = i > 0 && this.ops[i - 1].tool !== o.tool;
    });
    this.steps = [...new Set(this.ops.map((o) => o.n))].map((n) => { const g = this.ops.filter((o) => o.n === n); return { n, ops: g, t0: g[0].tM0, t1: g[g.length - 1].tL, tB1: g[g.length - 1].tB1, deg: g[0].degAll, chip: g[0].chip }; });
    // anchoring: end A fixed during fabrication; the one-step preactivation keeps the upper horizontal still
    const ev = [{ t0: -1, s: 0, pose: this.A0 }];
    const fP = placed(this.progAt(PRE.morph[0]), 0, this.A0);
    ev.push({ t0: PRE.morph[0], s: T.mid, pose: fP(T.mid) });
    this.events = ev;
    // free end lifted over the formed half: BEND 04 start -> BEND 05 end (+ settle)
    const o4 = this.ops.find((o) => o.id === 'S4b'), o5 = this.ops.find((o) => o.id === 'S5');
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
  thetaAt(t) {
    const th = {}; for (const o of this.ops) th[o.bid] = (th[o.bid] ?? 0) + o.b.angle * (o.frac[1] - o.frac[0]) * easeInOut((t - o.tB0) / (o.tB1 - o.tB0));   // V8: an arc may be formed by two tools
    const lam = easeInOut((t - PRE.morph[0]) / (PRE.morph[1] - PRE.morph[0])); for (const p of this.T.pre) th[p.id] = p.angle * lam;   // V7: ONE step
    return th;
  }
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
    const ga = win(t, HOOK.ghost[0], HOOK.ghost[1], 0.18, 0.3) * 0.45, pa = win(t, PRE.morph[0], PRE.fig[1], 0.3, 0.3) * 0.45;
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
  // ---------- S05: preactivated -> placed -> neutral -> activated (planar elastica between two schematic fixations) -----
  precomputeStates() {
    const sp = this.spec, T = this.T, tl = sp.clinic.tubeLen, act = sp.activation_mm;
    // V7: the bench demo is the clinic configuration without teeth, translated so the neutral loop is at x = 0: same fixation
    // distance, same 1.0 mm height difference (end B lower), same neutral, same activation (end A pulled act mm outward)
    const midN = this.cm.shape(this.cIn)(T.mid).x;
    const M = this.bm = makeMech(T, sp, { xA: -midN, y0: 0, tubeLen: tl, dyB: this.dyB });
    this.bSa = this.cSa; const N = this.bN = M.solve({ sa: this.bSa, sb: this.cN.sbC, guess: this.cIn.u });
    // placing: the free preactivated wire is held at end A; end B's tube point is brought to the B fixation (homotopy)
    this.bFreeB = placed(M.PF, this.bSa, M.PA)(N.sbC);
    this.bHom = continuation(48, (u, guess) => M.solve({ sa: this.bSa, sb: N.sbC, pb: lerpPose(this.bFreeB, M.PB, u), guess }));
    this.bNeu = M.solve({ sa: this.bSa, sb: N.sbC, guess: this.bHom(1) });  // = neutral (Fx = 0) reached by insertion
    // activation from the neutral position: end A drawn outward through its fixation (legs spread)
    this.bSweep = []; let g = this.bNeu.u;
    for (let a = 0.25; a <= act + 1e-3; a += 0.25) { const S = M.solve({ sa: this.bSa + a, sb: N.sbC, guess: g }); g = S.u; this.bSweep.push({ a, S }); }
    // documented preactivated shape (Viecilli & Freitas 2018 Fig 2, digitised), rigidly fitted to the model. No mirror in V7:
    // the figure's beta side (gingival arm) is on the right = end A (leg 4)
    this.fig2 = this.fitFig(this.digi.fig2, this.wireAt(PRE.morph[1] + 0.01));
  }
  /** rigid 2D fit (rotation + translation, nearest-point iterations) of digitised points D onto the model curve f: returns world points */
  fitFig(D, f) {
    const T = this.T, Mp = []; for (let s = Math.max(0, T.sLoopStart - 4.6); s <= Math.min(T.L, T.sLoopEnd + 4.6); s += 0.1) Mp.push(f(s));
    // V7: the arms of the model and of the figure differ in length -> points beyond a model end (nearest = end sample) are ignored
    const nn = (p) => { let b = null, d = 1e9, j = -1; Mp.forEach((q, i) => { const e = (q.x - p.x) ** 2 + (q.y - p.y) ** 2; if (e < d) { d = e; b = q; j = i; } }); return { q: b, d: Math.sqrt(d), end: j === 0 || j === Mp.length - 1 }; };
    const cM = Mp.reduce((a, q) => ({ x: a.x + q.x / Mp.length, y: a.y + q.y / Mp.length }), { x: 0, y: 0 });
    let best = null;
    for (let k = -6; k <= 6; k++) {
      const th0 = k * 0.08; let P = D.map(([x, y]) => ({ x, y }));
      const cD = P.reduce((a, q) => ({ x: a.x + q.x / P.length, y: a.y + q.y / P.length }), { x: 0, y: 0 });
      P = P.map((p) => ({ x: Math.cos(th0) * (p.x - cD.x) - Math.sin(th0) * (p.y - cD.y) + cM.x, y: Math.sin(th0) * (p.x - cD.x) + Math.cos(th0) * (p.y - cD.y) + cM.y }));
      for (let it = 0; it < 30; it++) {
        const R = P.map((p) => nn(p)), use = R.map((r) => !r.end), n = Math.max(1, use.filter(Boolean).length), Q = R.map((r) => r.q), mp = { x: 0, y: 0 }, mq = { x: 0, y: 0 };
        P.forEach((p, i) => { if (!use[i]) return; mp.x += p.x / n; mp.y += p.y / n; mq.x += Q[i].x / n; mq.y += Q[i].y / n; });
        let sxx = 0, sxy = 0; P.forEach((p, i) => { if (!use[i]) return; const ax = p.x - mp.x, ay = p.y - mp.y, bx = Q[i].x - mq.x, by = Q[i].y - mq.y; sxx += ax * bx + ay * by; sxy += ax * by - ay * bx; });
        const th = Math.atan2(sxy, sxx), c = Math.cos(th), sn = Math.sin(th);
        P = P.map((p) => ({ x: c * (p.x - mp.x) - sn * (p.y - mp.y) + mq.x, y: sn * (p.x - mp.x) + c * (p.y - mp.y) + mq.y }));
      }
      const R = P.map((p) => nn(p)), d = R.filter((r) => !r.end).map((r) => r.d), rms = Math.sqrt(d.reduce((a, v) => a + v * v, 0) / d.length);
      if (!best || rms < best.rms) best = { P: P.filter((p, i) => !R[i].end), rms, max: Math.max(...d), n_used: d.length, n_total: P.length };
    }
    return best;
  }
  stateWire(t) {
    const M = this.bm, act = this.spec.activation_mm;
    if (t < ST.insert[0]) {
      this._fPre ??= this.wireAt(ST.place[0]);
      const u = easeInOut((t - ST.place[0]) / (ST.place[1] - ST.place[0]));
      return { f: placed(M.PF, this.bSa, lerpPose(this._fPre(this.bSa), M.PA, u)), phase: 'free' };
    }
    let sol, phase, a = 0;
    if (t < ST.insert[1]) { const u = easeInOut((t - ST.insert[0]) / (ST.insert[1] - ST.insert[0])); sol = M.solve({ sa: this.bSa, sb: this.bN.sbC, pb: lerpPose(this.bFreeB, M.PB, u), guess: this.bHom(u) }); phase = 'insert'; }
    else if (t < ST.activate[0]) { sol = this.bNeu; phase = 'neutral'; }
    else {
      a = act * easeInOut((t - ST.activate[0]) / (ST.activate[1] - ST.activate[0]));
      const i = Math.round(a / 0.25) - 1, guess = i < 0 ? this.bNeu.u : this.bSweep[Math.min(i, this.bSweep.length - 1)].S.u;
      sol = a < 1e-6 ? this.bNeu : M.solve({ sa: this.bSa + a, sb: this.bN.sbC, guess }); phase = 'activate';
    }
    return { f: M.shape(sol), sol, phase, a };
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
  forceAt(p, F, len, alpha, label, ldx = 0, color = INK.blue) {
    const n = Math.hypot(F.Fx, F.Fy); if (n < 1e-12) return;
    const d = { x: F.Fx / n, y: -F.Fy / n }; arrow(this.ctx, p, d, len, { alpha, color, width: 8, headSize: 26 });
    if (label) this.tag({ x: p.x + d.x * len / 2, y: p.y }, label, { alpha, dy: 34, dx: ldx, color: INK.blue, size: 30 });
  }
  overlayStates(t) {
    const C = this.benchCam, M = this.bm, st = this.benchState, text = (...a) => this.text(...a), x = this.ctx;
    // one-step preactivation: plastic, shaped to the documented curvature
    const ap = win(t, PRE.morph[0], ST.place[0] + 0.1, 0.2, 0.2);
    text('GREY = INITIAL · WHITE = PREACTIVATED', 30, 1440, { w: 700, a: ap, sp: 2 });
    text('DASHED = DOCUMENTED SHAPE (Viecilli & Freitas 2018)', 20, 1500, { w: 600, a: ap * win(t, PRE.fig[0], ST.place[0] + 0.1, 0.2, 0.2) * 0.9, sp: 1.5, color: INK.sub });
    // two schematic fixations, 1 mm apart in height (as the canine slot and the 26 auxiliary tube of the clinic model)
    const ta = win(t, ST.attach[0], SC.act[1] + 0.1, 0.3, 0.15);
    this.tubeOutline(C, M.PA, ta); this.tubeOutline(C, M.PB, ta);
    if (ta > 0.01) {
      const xm = M.PB.x + 3.4, k = pxPerMm(C, M.PA, W, H), pa = this.P(C, { x: xm, y: M.PA.y }), pb = this.P(C, { x: xm, y: M.PB.y });
      x.save(); x.globalAlpha = ta * 0.8; x.setLineDash([6, 7]); x.strokeStyle = 'rgba(235,242,255,0.8)'; x.lineWidth = 2;
      x.beginPath(); x.moveTo(pa.x, pa.y); x.lineTo(this.P(C, M.PA).x - 2.4 * k, pa.y); x.stroke(); x.restore();
      this.dimLine(C, { x: xm, y: M.PB.y }, { x: xm, y: M.PA.y }, '', { side: 1, off: 0, alpha: ta, color: INK.blue });
      this.tag({ x: pb.x, y: pb.y + 30 }, `${Math.round(M.PA.y - M.PB.y)} mm`, { alpha: ta, dx: 0, dy: 0, color: '#ffffff', size: 28 });
    }
    text('INTO BOTH FIXATIONS', 50, 1440, { a: win(t, ST.place[0], ST.activate[0] + 0.05, 0.2, 0.2), sp: 4 });
    // elastic activation: both arms drawn outward, the legs spread (left leg left, right leg right)
    const aa = win(t, ST.activate[0] - 0.05, SC.act[1] + 0.1, 0.2, 0.15);
    text('PULL THE ARM THROUGH THE TUBE', 40, 1440, { a: aa, sp: 3 });
    const pull = win(t, ST.activate[0] - 0.05, ST.activate[1] + 0.05, 0.15, 0.2);
    if (pull > 0.01 && st?.sol) {
      const k = pxPerMm(C, M.PA, W, H), eA = this.P(C, { x: M.PA.x + 3.2, y: M.PA.y }), eB = this.P(C, { x: M.PB.x - 3.2, y: M.PB.y });
      arrow(x, eA, { x: 1, y: 0 }, 2.6 * k, { alpha: pull, color: INK.white, width: 6, headSize: 20 }); void eB;
    }
    // closing force: direction from the solution at each fixation (no magnitude)
    const fa = win(t, ST.forces[0], SC.act[1] + 0.1, 0.25, 0.15);
    if (fa > 0.01 && st?.sol) {
      const k = pxPerMm(C, M.PA, W, H);
      this.forceAt(this.P(C, M.PA), { Fx: st.sol.alpha.Fx, Fy: 0 }, 4.2 * k, fa); this.forceAt(this.P(C, M.PB), { Fx: st.sol.beta.Fx, Fy: 0 }, 4.2 * k, fa);
      text('CLOSING FORCE', 44, 1520, { a: fa, sp: 4, color: INK.blue });
    }
  }
  /** digitised reference drawing (fitted points) as a dashed line */
  figLine(fit, alpha, color = INK.gold) {
    if (alpha <= 0.01 || !fit) return; const x = this.ctx, C = this.benchCam;
    x.save(); x.globalAlpha = alpha; x.strokeStyle = color; x.lineWidth = 3; x.setLineDash([10, 8]); x.lineCap = 'round'; x.shadowColor = 'rgba(0,0,0,0.8)'; x.shadowBlur = 6;
    x.beginPath(); fit.P.forEach((p, i) => { const q = this.P(C, p); if (i) x.lineTo(q.x, q.y); else x.moveTo(q.x, q.y); }); x.stroke(); x.restore();
  }
  // ---------- cameras --------------------------------------------------------------------------------------------------
  frameKeys() {
    if (this._fk) return this._fk;
    const K = [], at = (t, cx, cy, h) => K.push({ t, cx, cy, h });
    at(0, -15.5, 1.5, 118); at(SC.hook[1], -15.5, 1.5, 118);
    const fab = this.ops.filter((q) => !q.pre);
    fab.forEach((o, i) => {
      const f = this.wireAt(o.tIn0 + 0.01), pts = o.meas ? [f(o.meas.s0), f(o.meas.s1), f(o.grip)] : [f(o.grip - 2.5), f(o.grip), f(o.grip + o.b.R * Math.PI + 1.5)]; if (o.bid === 'F6') pts.push(f(this.T.mid));
      const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y), dx = Math.max(...xs) - Math.min(...xs), dy = Math.max(...ys) - Math.min(...ys);
      const h = Math.max(o.tool === 'bird' ? 30 : 32, (dx + 9) * H / W, dy + 18, (dy + 3) / (o.bid === 'F6' ? 0.24 : 0.3), o.id === 'S2' ? 0 : 0);
      const cx = (Math.max(...xs) + Math.min(...xs)) / 2, cy = (Math.max(...ys) + Math.min(...ys)) / 2 - (o.bid === 'F6' ? 0.0 : 0.06) * h;
      at(i ? o.t + 0.15 : SC.tool[1] - 0.01, cx, cy, h); at(o.tL - 0.45, cx, cy, h);
    });
    at(SC.check[0] + 0.4, 1.2, 3.6, 34); at(SC.check[1] - 0.15, 1.2, 3.6, 34);
    const xm = (this.bm.PA.x + this.bm.PB.x) / 2;
    at(SC.act[0] + 0.25, 0, 3.5, 44); at(PRE.fig[1], 0, 3.5, 44); at(ST.attach[0] + 0.25, xm, 4.5, 58); at(SC.act[1], xm, 4.5, 58);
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
    const a = (1 - win(t, SC.tool[0] - 0.2, SC.tool[1] + 0.2, 0.2, 0.2)) * (1 - smooth((t - (SC.act[1] - 0.1)) / 0.2));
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
        this.dimLine(C, A, Bp, grow > 0.98 && o.tool === 'nance' && !o.gauge ? `${Math.round(m.len)} mm` : '', { side, alpha: a, off: 1.4 });
        this.dot(this.P(C, A), { alpha: a }); if (o.id === 'S4a') this.tag(this.P(C, A), m.from, { alpha: a, dy: -46 });
        this.mark(C, f, m.s1, a * smooth((t - o.tM0 - 0.45) / 0.2));
      } else if (o.kind === 'bird') {   // V8: the round beak goes exactly where the Nance pre-bend is
        const a = win(t, o.tM0, o.tC1 + 0.1, 0.15, 0.2); this.mark(C, f, o.grip, a);
        this.tag(this.P(C, f(o.grip)), 'ROUND BEAK AT THE PRE-BEND', { alpha: a, dy: -70, color: INK.blue, size: 26 });
      }
      // 2) working step of the Nance (top view): for BEND 02 the 4 mm step is the gauge of leg 4
      const act = this.active[o.tool];
      if (o.tool === 'nance' && act && act.o === o) {
        const a = win(t, o.tIn1 - 0.1, o.tO + 0.1, 0.2, 0.2);
        this.stepOutline(C, g, o.step, a, o.gauge ? `${o.step} mm STEP` : '', this.pliers.nance.steps.find((q) => q.w === o.step)?.t, o.gauge ? 1 : 0.5);
      }
      // 3) bend: direction and angle at the working point
      const ba = win(t, o.tC1 - 0.05, o.tB1 + 0.25, 0.12, 0.2);
      if (ba > 0.01) { const d = this.turnDir(o, g), u = easeInOut((t - o.tB0) / (o.tB1 - o.tB0)); bendMarker(x, d.p, { alpha: ba, dir: d.dir, start: d.start, pulse: Math.sin(t * 16) * 0.5 + 0.5, r: 22 });
        this.tag(d.p, `${Math.round(o.deg0 + o.deg * u)}°`, { alpha: ba, dx: 0, dy: 74, color: '#ffffff', size: 30 }); }
    }
    // finished loop (scene 4): 4 / 5 / 10 mm measured on the wire as it lies on the template
    const da = win(t, DISP[1] - 0.05, SC.check[1] + 0.1, 0.3, 0.25);
    if (da > 0.01) this.overlayCheck(da);
    this.figLine(this.fig2, win(t, PRE.fig[0], ST.place[0] + 0.1, 0.25, 0.2) * 0.95);
    if (t >= PRE.morph[0] - 0.1) this.overlayStates(t);
  }
  dimSideFor(o, f) {   // put the dimension line on the side away from the rest of the loop
    const m = o.meas, A = f(m.s0), B = f(m.s1), n = { x: -(B.y - A.y), y: B.x - A.x }, mid = f(this.T.mid), c = { x: (A.x + B.x) / 2, y: (A.y + B.y) / 2 };
    // canvas normal of dimLine is (-dy, dx) in screen space = (dy_world, dx_world): flip once for the y-down canvas
    return -(Math.sign(n.x * (c.x - mid.x) + n.y * (c.y - mid.y)) || 1);
  }
  overlayCheck(a) {
    const C = this.benchCam, f = this.benchF, T = this.T;
    const ys = [], xs = []; for (let s = T.sLoopStart; s <= T.sLoopEnd; s += 0.05) { const q = f(s); xs.push(q.x); ys.push(q.y); }
    const xl = Math.min(...xs), xr = Math.max(...xs), yTop = Math.max(...ys);
    // legs: straight parts, labelled outside the loop (leg 4 on the right = end A, leg 5 on the left = end B)
    for (const L of [T.legA, T.legP]) {
      const p = f(L[0]), q = f(L[1]), len = Math.hypot(q.x - p.x, q.y - p.y), sx = Math.sign(p.x) || 1;
      this.dimLine(C, { x: p.x + sx * 2.6, y: p.y }, { x: q.x + sx * 2.6, y: q.y }, '', { side: 1, off: 0, alpha: a });
      this.tag(this.P(C, { x: p.x + sx * 2.6, y: (p.y + q.y) / 2 }), `${Math.round(len)} mm`, { alpha: a, dx: sx * 70, dy: 0, color: '#ffffff', size: 34 });
    }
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
      if (!o.card) continue;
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
    const x = this.ctx, x0 = 78, y0 = 600, dx = 72;
    x.save(); x.globalAlpha = a; x.textAlign = 'center'; x.textBaseline = 'middle';
    this.steps.forEach((q, i) => {
      const done = t > q.tB1, cur = t >= q.t0 && t <= q.t1, cx = x0 + i * dx;
      x.lineWidth = 3; x.strokeStyle = cur || done ? INK.blue : 'rgba(200,215,235,0.45)'; x.fillStyle = done ? INK.blue2 : 'rgba(12,18,28,0.7)';
      x.beginPath(); x.arc(cx, y0, cur ? 27 : 23, 0, 7); x.fill(); x.stroke();
      x.font = `700 24px ${F}`; x.fillStyle = done || cur ? '#ffffff' : 'rgba(220,230,245,0.6)'; x.fillText(two(q.n), cx, y0 + 1);
      x.font = `600 16px ${F}`; x.fillStyle = INK.sub; x.fillText(`${q.deg}°`, cx, y0 + 44);
    });
    x.restore();
  }

  // =================================================================================================================
  //  CLINIC (installation, activation, biomechanics)
  // =================================================================================================================
  async buildClinic() {
    const S = this.clinic = new THREE.Scene(); S.background = this.bgTex; S.environment = this.env; this.lights(S, 0.9);
    // V7: internal keys = the V6 right-side layout (11 12 13 | 15 16 17, mesial +x); the models loaded are the LEFT teeth
    // (key + 10) and the whole set sits in a group mirrored in x: the screen shows the upper LEFT quadrant 21 22 23 | 25 26 27
    // from buccal, mesial to the left, so the wire runs from end A (26, right) to end B (canine, left) exactly as on the bench.
    const FDI = this.FDI = [11, 12, 13, 15, 16, 17], LBL = this.LBL = Object.fromEntries(FDI.map((n) => [n, n + 10]));
    const loader = new GLTFLoader(), load = async (n) => { const g = await loader.loadAsync(TEETH + LBL[n] + '/tooth.glb'); let m; g.scene.traverse((o) => { if (o.isMesh && !m) m = o; }); return m.geometry.clone(); };
    const mirror = (g) => {   // tooth frame (+X distal) -> local (+x mesial): mirror X, fix winding (the flip group mirrors back)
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
    const man = await Promise.all(FDI.map((n) => fetch(TEETH + LBL[n] + '/manifest.json').then((x) => x.json())));
    this.cej = Object.fromEntries(man.map((m, i) => [FDI[i], m.validation.crown_height_est_mm]));
    const sp = this.spec, CL = sp.clinic, YM = CL.yMain, AUX = CL.aux, YA = YM + AUX, TL = CL.tubeLen, YC = YA + this.dyB;
    if (Math.abs(YC - YM - (CL.canineSlot ?? YC - YM)) > 1e-6) throw new Error('canine slot height != 26 auxiliary tube + arm difference');
    const buccalZ = (g, y0, y1, xh) => { const p = g.attributes.position; let z = -1e9; for (let i = 0; i < p.count; i++) if (p.getY(i) > y0 && p.getY(i) < y1 && Math.abs(p.getX(i)) < xh) z = Math.max(z, p.getZ(i)); return z; };
    const width = (g) => g.boundingBox.max.x - g.boundingBox.min.x;
    const x13 = 0, x12 = x13 + width(G[13]) / 2 + width(G[12]) / 2, x11 = x12 + width(G[12]) / 2 + width(G[11]) / 2;
    const x16 = -sp.ibd, x15 = x16 + width(G[16]) / 2 + width(G[15]) / 2, x17 = x16 - width(G[16]) / 2 - width(G[17]) / 2;
    this.space = (x13 - width(G[13]) / 2) - (x15 + width(G[15]) / 2);
    this.spaceMidW = -sp.ibd - ((x13 - width(G[13]) / 2) + (x15 + width(G[15]) / 2)) / 2;   // world x of the middle of the extraction space
    const FL = this.flip = new THREE.Group(); FL.scale.x = -1; FL.position.x = -sp.ibd; S.add(FL);
    // alpha = canine alone (moves); beta = 25-26-27 (posterior unit); inc = 21-22 (not tied into the loop)
    this.alpha = new THREE.Group(); this.beta = new THREE.Group(); this.inc = new THREE.Group(); FL.add(this.alpha, this.beta, this.inc);
    this.teeth = {};
    const mk = (fdi, x, unit, base) => {
      const g = G[fdi], grp = new THREE.Group(), m = new THREE.Mesh(g, toothMat(this.cej[fdi])); m.castShadow = m.receiveShadow = true; grp.add(m);
      const zb = buccalZ(g, ...base); m.position.z = -zb; grp.position.x = x; this.teeth[fdi] = { grp, mesh: m, zb, g, x }; unit.add(grp); return grp;
    };
    mk(12, x12, this.inc, [YM - 1.65, YM + 1.65, 1.7]); mk(13, x13, this.alpha, [YC - 1.65, YC + 1.65, 1.7]);
    mk(15, x15, this.beta, [YM - 1.3, YM + 1.3, 1.5]); mk(16, x16, this.beta, [YM - 1.3, YA + 1.3, TL / 2 + 0.2]);
    mk(11, x11, this.inc, [YM - 1.65, YM + 1.65, 1.7]); mk(17, x17, this.beta, [YM - 1.3, YM + 1.3, TL / 2 + 0.2]);
    // appliances: canine twin bracket (MAIN slot only, no auxiliary slot) at the canine slot height; twin brackets 21 22 25;
    // double tube 26 (main + auxiliary), tube 27
    const metal = steel(this.menv, { rough: 0.22, color: '#d3d8df' });
    const b13 = twinBracket(metal, { b: this.sec.b }), b12 = twinBracket(metal, { b: this.sec.b }), b11 = twinBracket(metal, { b: this.sec.b }), b15 = twinBracket(metal, { w: 3.0, h: 2.6, b: this.sec.b });
    b13.mesh.position.set(0, YC, 0); this.teeth[13].grp.add(b13.mesh);
    for (const [br, fdi] of [[b12, 12], [b11, 11], [b15, 15]]) { br.mesh.position.set(0, YM, 0); this.teeth[fdi].grp.add(br.mesh); }
    const t16 = doubleTube(metal, { b: this.sec.b, aux: AUX, len: TL }); t16.group.position.set(0, YM, 0); this.teeth[16].grp.add(t16.group);
    const t17 = doubleTube(metal, { b: this.sec.b, aux: AUX, len: TL }); t17.group.position.set(0, YM, 0); this.teeth[17].grp.add(t17.group);
    const ligMat = () => new THREE.MeshPhysicalMaterial({ color: '#d9dee6', roughness: 0.45, envMap: this.env });
    for (const [br, fdi] of [[b11, 11], [b12, 12], [b15, 15]]) { const lg = ligature(br, ligMat()); lg.position.set(0, YM, 0); this.teeth[fdi].grp.add(lg); }
    // canine ligature: tied after the arm is pressed into the main slot
    const lm13 = ligMat(); lm13.transparent = true; this.lig13 = ligature(b13, lm13); this.lig13.position.set(0, YC, 0); this.teeth[13].grp.add(this.lig13);
    this.zW = b12.slotZ; this.yMain = YM; this.yAux = YA; this.yC = YC; this.tube = t16; this.tubeLen = TL; this.b13 = b13;
    // passive stainless-steel segments in the main slots: 25-26-27 (posterior unit) and 22-21 (continues out of frame; it ends
    // distal of the 22 bracket and does NOT enter the canine slot: one wire per slot)
    const ssMat = steel(this.menv, { rough: 0.3, color: '#aab1ba' });
    const seg = (unit, x0, x1) => { const w = new WireMesh(this.sec, ssMat, { maxLen: 40 }), L = x0 - x1; w.update(placed(program(L, []), 0, { x: x0, y: YM, h: Math.PI }), 0, L); w.mesh.position.z = this.zW; unit.add(w.mesh); return w; };
    this.ssI = seg(this.inc, x11 + 4.0, x12 - b12.w / 2 - 0.6); this.ssB = seg(this.beta, x15 + 1.7, x17 - TL / 2 - 0.6);
    this.xs = { 11: x11, 12: x12, 13: x13, 15: x15, 16: x16, 17: x17 };
    // the T-loop (world coordinates, as on the bench)
    this.cwire = new WireMesh(this.sec, wireMaterial(this.menv), { maxLen: this.T.L + 1 }); this.cwireG = new THREE.Group(); this.cwireG.add(this.cwire.mesh); S.add(this.cwireG);
    // ghosts of the moving teeth (start positions) and schematic bone (both in the mirrored group)
    const ghostMat = new THREE.MeshBasicMaterial({ color: '#dce9f7', transparent: true, opacity: 0, depthWrite: false });
    this.ghosts = {};
    for (const fdi of [13, 15, 16, 17]) { const tt = this.teeth[fdi], m = new THREE.Mesh(tt.g, ghostMat); m.position.set(tt.x, 0, -tt.zb); m.renderOrder = 5; FL.add(m); this.ghosts[fdi] = m; }
    this.ghostMat = ghostMat;
    this.bone = this.makeBone(FL);
    // landmarks (local, rest): crown tip and apex of each tooth
    const ext = (g, sgn) => { const p = g.attributes.position; let b = null; for (let i = 0; i < p.count; i++) if (!b || sgn * p.getY(i) > sgn * b.y) b = { x: p.getX(i), y: p.getY(i) }; return b; };
    this.lm = Object.fromEntries(FDI.map((n) => { const tt = this.teeth[n], a = ext(tt.g, 1), c = ext(tt.g, -1); return [n, { apex: { x: tt.x + a.x, y: a.y }, tip: { x: tt.x + c.x, y: c.y } }]; }));
    // pivots of the ILLUSTRATIVE closure: canine apex (controlled tipping), mean apex of 25 / 26 (small mesial drift)
    this.rotA = this.lm[13].apex; this.rotB = { x: (this.lm[15].apex.x + this.lm[16].apex.x) / 2, y: (this.lm[15].apex.y + this.lm[16].apex.y) / 2 };
    this.clinicCam = new THREE.PerspectiveCamera(24, W / H, 1, 3000);
    this.precomputeClinic();
  }

  makeBone(S) {
    // schematic alveolar bone: translucent slab behind the buccal plane, roots inside. Not anatomy-accurate (declared).
    // Built in the local (right-side) layout of the mirrored group; the shader fades the edges in that local x.
    const X0 = -44, X1 = 26, FD = this.FDI, ib = this.spec.ibd;
    let zMaxRoot = -1e9;
    for (const fdi of FD) { const tt = this.teeth[fdi], p = tt.g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) > 12) zMaxRoot = Math.max(zMaxRoot, p.getZ(i) - tt.zb); }
    this.zBoneFront = Math.min(zMaxRoot + 0.5, this.zW - this.sec.b - 0.45);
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
        float lx = ${(-ib).toFixed(2)} - vWP.x;
        float edge = (1.0 - smoothstep(26.0, 35.0, vWP.y)) * smoothstep(${X0.toFixed(1)}, ${(X0 + 7).toFixed(1)}, lx) * (1.0 - smoothstep(${(X1 - 5).toFixed(1)}, ${X1.toFixed(1)}, lx));
        diffuseColor.a *= (0.22 + 0.78 * fr) * edge;\n#include <opaque_fragment>`);
    };
    const bone = new THREE.Mesh(geo, m); bone.renderOrder = 8; S.add(bone); this.zMaxRoot = zMaxRoot; return bone;
  }

  // ---------- clinic mechanics -------------------------------------------------------------------------------------
  /** local (mirrored group, right-side layout) -> world */
  L2W(p) { return { x: -this.spec.ibd - p.x, y: p.y }; }
  precomputeClinic() {
    const sp = this.spec, T = this.T, act = sp.activation_mm, half = this.tubeLen / 2;
    // mech A = 26 auxiliary tube (world x 0, y = aux line), mech B = canine main slot (world x -ibd, 1.0 mm lower)
    const M = this.cm = makeMech(T, sp, { xA: 0, y0: this.yAux, tubeLen: this.tubeLen, dyB: this.dyB });
    // neutral (Fx = 0) set act/2 toward the canine, so that pulling act mm distally through the 26 tube leaves the loop centred
    // V7: the activated loop sits over the extraction space (legs in the space), i.e. closer to the canine than the mid-point
    const c = M.centredNeutral(this.spaceMidW - act / 2 - (sp.clinic.loopShift_mm ?? 0)), sa = this.cSa = c.sa, N = this.cN = c.sol;
    // insertion: posterior arm threaded into the 26 tube (free wire), then the canine arm pressed into the main slot (homotopy)
    this.cFreeB = placed(M.PF, sa, M.PA)(N.sbC);
    this.cHom = continuation(48, (u, guess) => M.solve({ sa, sb: N.sbC, pb: lerpPose(this.cFreeB, M.PB, u), guess }));
    this.cIn = M.solve({ sa, sb: N.sbC, guess: this.cHom(1) });            // = neutral position, reached by insertion
    // activation: the posterior arm pulled act mm distally through the 26 auxiliary tube (canine end tied in its slot)
    this.cAct = continuation(40, (u, guess) => M.solve({ sa: sa + act * u, sb: N.sbC, guess }), this.cIn.u);
    this.cSaF = sa + act; this.cActF = M.solve({ sa: this.cSaF, sb: N.sbC, guess: this.cAct(1) });
    // excess cut, end cinched (90 degrees, r 0.6) against the distal end of the 26 tube
    this.cinchS = this.cSaF - half - 0.35 - 0.6 * Math.PI / 2; this.cutS = Math.max(0, this.cinchS - 1.6);
    this.kapC = (cin) => M.kapWith([{ s0: this.cinchS, R: 0.6, theta: -90 * D2R * cin }]);
    this.kapCin = this.kapC(1);
    // gradual closure: the attachments follow the (illustrative) unit poses; the same wire deactivates
    this.cDe = continuation(48, (u, guess) => M.solve({ sa: this.cSaF, sb: N.sbC, ...this.attachPoses(lerp(BIO.p[0], BIO.p[1], u)), guess }), this.cActF.u);
    // moments shown only if each one opposes the tipping tendency of the closing force at its attachment (CR gingival of it)
    // (and only if it is not negligible: at least 10 % of the larger of the two)
    const S = this.cActF, Mx = Math.max(Math.abs(S.alpha.M), Math.abs(S.beta.M));
    this.momOK = { A: Math.sign(S.alpha.M) === -Math.sign(S.alpha.Fx) && Math.abs(S.alpha.M) >= 0.1 * Mx, B: Math.sign(S.beta.M) === -Math.sign(S.beta.Fx) && Math.abs(S.beta.M) >= 0.1 * Mx };
  }
  /** rigid unit transforms (local, p' = R(a) p + t) at time t: ILLUSTRATIVE time-lapse of the closure (amounts chosen, not computed).
   *  Canine: controlled tipping about its apex (crown distal) + distal translation; posterior unit: small mesial drift. */
  unitPose(t) {
    const u = easeInOut((t - BIO.p[0]) / (BIO.p[1] - BIO.p[0]));
    const rotAbout = (A, b, o) => { const c = Math.cos(b), s = Math.sin(b), tx = A.tx - o.x, ty = A.ty - o.y; return { a: A.a + b, tx: o.x + c * tx - s * ty, ty: o.y + s * tx + c * ty }; };
    const A = rotAbout({ a: 0, tx: 0, ty: 0 }, -1.8 * D2R * u, this.rotA); A.tx -= 1.7 * u;      // local -x = distal (canine)
    const B = rotAbout({ a: 0, tx: 0, ty: 0 }, 0.6 * D2R * u, this.rotB); B.tx += 0.3 * u;       // local +x = mesial (26)
    return { A, B };
  }
  w2(A, p) { return { x: Math.cos(A.a) * p.x - Math.sin(A.a) * p.y + A.tx, y: Math.sin(A.a) * p.x + Math.cos(A.a) * p.y + A.ty }; }
  /** world poses of the two fixations: pa = 26 auxiliary tube (mech A), pb = canine main slot (mech B) */
  attachPoses(t) {
    const U = this.unitPose(t), ib = this.spec.ibd;
    return { pa: { ...this.L2W(this.w2(U.B, { x: -ib, y: this.yAux })), h: Math.PI - U.B.a }, pb: { ...this.L2W(this.w2(U.A, { x: 0, y: this.yC })), h: Math.PI - U.A.a } };
  }
  /** buccal lift (mm) while inserting: kLoop = everything mesial of the 26 tube, kArm = the canine arm (pressed in last) */
  zfIns(kLoop, kArm, fly = 0) {
    const sT = this.cSa + this.tubeLen / 2 + 0.5, sArm = this.T.sLoopEnd + 0.6;
    if (kLoop < 1e-4 && kArm < 1e-4 && fly < 1e-4) return null;
    return (s) => Math.max(6 * fly, 2.6 * Math.max(kLoop * smooth((s - sT) / 2), kArm * smooth((s - sArm) / 3)));
  }
  /** installed wire at time t: {f, sol, zf, phase, s0} (null before it enters) */
  clinicState(t) {
    const M = this.cm, N = this.cN, sa = this.cSa;
    if (t < INS.loopIn[0]) return null;
    if (t < INS.loopIn[1]) {   // free (preactivated) wire comes in on the axis of the 26 auxiliary tube and slides in distally
      const u = (t - INS.loopIn[0]) / (INS.loopIn[1] - INS.loopIn[0]), fly = 1 - easeOut(clamp01(u / 0.45)), o = 5.5 * (1 - easeInOut((u - 0.45) / 0.55));
      return { f: placed(M.PF, sa, { x: M.PA.x - o, y: M.PA.y + 6 * fly, h: Math.PI }), zf: this.zfIns(1, 1, fly), phase: 'in', s0: 0 };
    }
    if (t < INS.press[1]) {    // canine arm brought over the main slot and pressed in from buccal
      const u = (t - INS.press[0]) / (INS.press[1] - INS.press[0]), h = easeInOut(u / 0.65), sol = M.solve({ sa, sb: N.sbC, pb: lerpPose(this.cFreeB, M.PB, h), guess: this.cHom(h) });
      return { f: M.shape(sol), sol, zf: this.zfIns(1 - easeInOut(u / 0.45), 1 - easeInOut((u - 0.45) / 0.55)), phase: 'press', s0: 0 };
    }
    let sol, k = M.kap, phase, s0 = 0;
    if (t < INS.activate[0]) { sol = this.cIn; phase = 'neutral'; }
    else if (t < INS.activate[1]) { const u = easeInOut((t - INS.activate[0]) / (INS.activate[1] - INS.activate[0])); sol = M.solve({ sa: sa + this.spec.activation_mm * u, sb: N.sbC, guess: this.cAct(u) }); phase = 'activate'; }
    else if (t < BIO.p[0]) { sol = this.cActF; k = this.kapC(easeInOut((t - INS.cinch[0] - 0.12) / (INS.cinch[1] - INS.cinch[0] - 0.12))); s0 = t >= INS.cinch[0] ? this.cutS : 0; phase = 'loaded'; }
    else { const u = clamp01((t - BIO.p[0]) / (BIO.p[1] - BIO.p[0])); sol = M.solve({ sa: this.cSaF, sb: N.sbC, ...this.attachPoses(t), guess: this.cDe(u) }); k = this.kapCin; s0 = this.cutS; phase = 'closure'; }
    return { f: M.shape(sol, k), sol, zf: null, phase, s0 };
  }

  renderClinic(t) {
    const T = this.T, U = this.unitPose(t);
    for (const [g, A] of [[this.alpha, U.A], [this.beta, U.B]]) { g.rotation.z = A.a; g.position.set(A.tx, A.ty, 0); }
    const st = this.clinicState(t); this.cstate = st; this.U = U;
    this.cwire.mesh.visible = !!st;
    if (st) this.cwire.update(st.f, st.s0 ?? 0, T.L, st.zf);
    this.cwireG.position.z = this.zW; this.lastZf = st?.zf ?? null; this.clinicF = st?.f ?? null;
    const la = smooth((t - INS.tie[0]) / (INS.tie[1] - INS.tie[0])); this.lig13.visible = la > 0.01; this.lig13.material.opacity = la;
    const ga = 0.22 * win(t, BIO.p[0] - 0.2, 99, 0.4, 0.1); this.ghostMat.opacity = ga; for (const m of Object.values(this.ghosts)) m.visible = ga > 0.01;
    const ba = smooth((t - SC.clinic[0] - 0.2) / 0.5); this.bone.material.opacity = 0.6 * ba; this.bone.visible = ba > 0.01;
    this.gstate = this.gaugeAt(t, st);
    const C = this.clinicCam, k = camAt(this.clinicKeys(), t);
    C.position.set(...k.p); C.lookAt(...k.q); C.fov = k.f; C.updateProjectionMatrix(); C.updateMatrixWorld();
    if (!this.noRender) this.renderer.render(this.clinic, C);
  }
  /** V8: schematic orthodontic dynamometer (push-pull gauge): barrel, scale window, sliding indicator, hook on the wire end */
  buildGauge() {
    const G = this.gauge = new THREE.Group(), m = (c, met = 0.9, r = 0.3) => new THREE.MeshStandardMaterial({ color: c, metalness: met, roughness: r, envMap: this.menv, transparent: true });
    const steel = m('#cfd8e4'), dark = m('#3a4656', 0.6, 0.45), blue = m('#2478C7', 0.2, 0.35);
    const cyl = (r1, r2, L, mat) => { const g = new THREE.CylinderGeometry(r1, r2, L, 40); g.rotateZ(-Math.PI / 2); return new THREE.Mesh(g, mat); };
    const nose = cyl(0.45, 1.3, 3.0, steel); nose.position.x = 3.0; G.add(nose);
    const barrel = cyl(1.6, 1.6, 26, steel); barrel.position.x = 17.5; G.add(barrel);
    const win_ = cyl(1.63, 1.63, 12, dark); win_.position.x = 15.0; G.add(win_);
    this.gaugeInd = cyl(1.68, 1.68, 0.8, blue); this.gaugeInd.position.x = 10.5; G.add(this.gaugeInd);
    for (let i = 0; i <= 6; i++) { const r = cyl(1.66, 1.66, 0.12, steel); r.position.x = 10 + i * 1.6; G.add(r); }
    const rod = cyl(0.22, 0.22, 2.2, steel); rod.position.x = 0.9; G.add(rod);
    // hook: a finger from the nose down onto the buccal surface of the wire end (never below the wire: 27 lies under it)
    const fg = new THREE.CylinderGeometry(0.17, 0.17, 1.3, 16); fg.rotateX(Math.PI / 2); const hook = new THREE.Mesh(fg, steel); hook.position.set(-0.45, 0, -0.55); G.add(hook);
    const tipB = new THREE.Mesh(new THREE.SphereGeometry(0.2, 16, 12), steel); tipB.position.set(-0.45, 0, -1.2); G.add(tipB);
    G.traverse((o) => { if (o.isMesh) o.userData.gauge = true; });
    G.visible = false; this.clinic.add(G);
  }
  gaugeAt(t, st) {
    const a = win(t, INS.activate[0] - 0.3, INS.cinch[0] + 0.12, 0.3, 0.15), G = this.gauge;
    G.visible = a > 0.01 && !!st; if (!G.visible) return null;
    const tip = st.f(this.cSa - this.tubeLen / 2 - 0.2), u = clamp01((t - INS.activate[0]) / (INS.activate[1] - INS.activate[0]));   // hooks the wire just distal of the 26 tube (27 lies further distal)
    G.position.set(tip.x + 0.45, tip.y, this.zW + 1.55); G.rotation.set(0, -40 * D2R, 0);   // barrel turned buccally, clear of 27
    G.traverse((o) => { if (o.isMesh) o.material.opacity = a; });
    this.gaugeInd.position.x = 10.5 + 5.5 * easeInOut(u);
    return { tip, a, u };
  }
  clinicKeys() {
    if (this._ck) return this._ck;
    const K = (t, p, q, f) => ({ t, p, q, f });
    const c0 = SC.clinic[0];
    this._ck = [
      K(c0, [-13.0, 10.5, 228], [-13.0, 10.5, 0], 24), K(c0 + 0.35, [-12.5, 10.5, 220], [-12.5, 10.5, 0], 24), K(c0 + 1.0, [-11.8, 10.2, 176], [-11.8, 10.2, 0], 24),
      K(INS.neutral[1] - 0.1, [-11.8, 10.2, 176], [-11.8, 10.2, 0], 24), K(INS.activate[0] + 0.35, [-1.5, 9.6, 214], [-1.5, 9.6, 0], 24), K(INS.cinch[1], [-1.5, 9.6, 214], [-1.5, 9.6, 0], 24),
      K(FS.forces[0] + 0.3, [-11.8, 10.2, 176], [-11.8, 10.2, 0], 24), K(BIO.p[0] + 0.3, [-12.3, 10.0, 182], [-12.3, 10.0, 0], 24), K(OUTRO_T0, [-12.3, 10.0, 180], [-12.3, 10.0, 0], 24),
    ];
    return this._ck;
  }


  // =================================================================================================================
  //  FRAME
  // =================================================================================================================
  renderFrame(i) { this.renderTime(i / FPS); }
  renderTime(t) {
    const x = this.ctx; x.clearRect(0, 0, W, H); this._tNow = t;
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
    if (clinic) this.overlayClinic(t); else { this.overlayBench(t); this.toolCard(t); this.sequenceStrip(t); }
    this.typography(t);
    if (t < OUTRO_T0 + 0.9) drawTopCaption(x, 1 - smooth((t - OUTRO_T0) / 0.9), W);
    if (t >= OUTRO_T0) {
      const u = t - OUTRO_T0; drawOutro(x, u);
      const a = smooth((u - 1.45) / 0.5);              // series line under the logo (text only; logo untouched)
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
      else if (st === 'title2s') text(s, 60, 440 + rise, { a, sp: 5 });
      else if (st === 'title2') text(s, 84, 440 + rise, { a, sp: 7 });
      else if (st === 'sub') text(s, 34, 510 + rise, { w: 700, a, sp: 3, color: INK.sub });
      else if (st === 'spec') text(s, 46, 1440 + rise, { w: 700, a, sp: 4 });
      else if (st === 'spec2') text(s, 46, 1510 + rise, { w: 700, a, sp: 4 });
      else if (st === 'note') text(s, 22, 1580 + rise, { w: 600, a: a * 0.8, sp: 3, color: INK.sub });
    }
    // per bend, only: BEND nn / segment length · tool · angle + direction
    for (const q of this.steps) { const a = win(t, q.t0 + 0.05, q.t1 + 0.1, 0.18, 0.2); if (a > 0.01) text(q.chip, 46, 1372, { a, sp: 4, color: INK.blue }); }
    for (const o of this.ops) {
      const a = win(t, o.tM0 + 0.05, o.tL + 0.1, 0.18, 0.2); if (a <= 0.01) continue;
      text(o.formula, 36, 1440, { w: 800, a, sp: 2 });
    }
  }

  // ---------- geometric QA (tools/qa.cjs) -------------------------------------------------------------------------
  qa({ dtBench = 0.05, dtClinic = 0.1 } = {}) {
    this.noRender = true; const T = this.T;
    const rep = { bench: { frames: 0, hits: [], gauge: [], grips: [], static: [] }, template: {}, clinic: { frames: 0, hits: [], bone: [], slot: [], tube: [], teeth: [] } };
    this._fPre = null;
    for (let t = 0.0; t < SC.act[0]; t += dtBench) {
      this.renderBench(t, false);
      const beaks = []; for (const p of Object.values(this.pliers)) if (p.visible) p.traverse((m) => { if (m.isMesh && m.userData.beak) beaks.push(worldTris(m)); });
      if (!beaks.length) continue; rep.bench.frames++;
      const pr = penetrations(wireProbes(this.wire, 0.85, 1, this.benchZ), beaks);
      if (pr.count) rep.bench.hits.push({ t: +t.toFixed(2), ...pr });
    }
    // wire against itself in 3D (fabrication: the free end passes over the formed half; activation demo: legs never cross)
    rep.bench.self = { frames: 0, worst_gap_mm: 1e9, hits: [] }; const a2 = 2 * this.sec.a + 0.02, b2 = 2 * this.sec.b + 0.02;
    for (let t = SHOW.steps[1]; t < SC.act[1]; t += dtBench) {
      const stt = t >= ST.place[0] ? this.stateWire(t) : null, f = stt ? stt.f : this.wireAt(t), zf = stt ? null : this.zfAt(t), P = []; for (let s = 0; s <= T.L; s += 0.1) { const q = f(s); P.push([s, q.x, q.y, zf ? zf(s) : 0]); }
      rep.bench.self.frames++; let worst = 1e9, hit = null;
      for (let i = 0; i < P.length; i++) for (let j = i + 25; j < P.length; j++) {
        const d = Math.hypot(P[i][1] - P[j][1], P[i][2] - P[j][2]), dz = Math.abs(P[i][3] - P[j][3]);
        const gap = Math.max(d - 2 * this.sec.a, dz - 2 * this.sec.b); if (gap < worst) worst = gap;
        if (d < a2 && dz < b2 && !hit) hit = { s1: +P[i][0].toFixed(1), s2: +P[j][0].toFixed(1), d: +d.toFixed(3), dz: +dz.toFixed(3) };
      }
      rep.bench.self.worst_gap_mm = Math.min(rep.bench.self.worst_gap_mm, +worst.toFixed(4)); if (hit) rep.bench.self.hits.push({ t: +t.toFixed(2), phase: stt?.phase ?? 'fabrication', gap: +worst.toFixed(4), ...hit });
    }
    // per op: plier still during the bend (grip frame constant), corner against the step end for the gauge op
    for (const o of this.ops) {
      const f0 = this.wireAt(o.tB0), f1 = this.wireAt(o.tB1), g0 = this.gripFrame(o, f0), g1 = this.gripFrame(o, f1);
      const cen = (f, sAt) => { const q = f(sAt), k = Math.sign(o.b.angle) * o.b.R; return { x: q.x - Math.sin(q.h) * k, y: q.y + Math.cos(q.h) * k }; };
      const c0 = cen(f0, o.grip), c1 = cen(f1, o.grip), c0f = cen(f0, o.b.s0), c1f = cen(f1, o.b.s0);
      const toRigC = (g, c) => { const cc = Math.cos(g.h), ss = Math.sin(g.h), dx = c.x - g.x, dy = c.y - g.y; return [cc * dx + ss * dy, -ss * dx + cc * dy]; };
      const r0 = toRigC(g0, c0), r1 = toRigC(g1, c1);
      rep.bench.static.push({ op: o.id, hold_end: !!o.hold, bend_centre_drift_in_jaws_mm: +Math.hypot(r1[0] - r0[0], r1[1] - r0[1]).toFixed(5), formed_side_centre_drift_mm: +Math.hypot(c1f.x - c0f.x, c1f.y - c0f.y).toFixed(5), plier_turn_deg: +((g1.h - g0.h) / D2R).toFixed(3) });
      const toRig = (g, p) => { const c = Math.cos(g.h), s = Math.sin(g.h), dx = p.x - g.x, dy = p.y - g.y; return { x: c * dx + s * dy, y: -s * dx + c * dy }; };
      rep.bench.grips.push({ op: o.id, step: o.n, tool: o.tool, shown_text: o.formula, measured_mm: o.meas ? +o.meas.len.toFixed(3) : null, step_used_mm: o.tool === 'nance' ? o.step : null });
      if (o.gauge && o.meas) { const c = o.meas.s0, p = toRig(g0, f0(c)); rep.bench.gauge.push({ op: o.id, corner_end_x_mm: +p.x.toFixed(4), step_end_x_mm: -o.step, ok: Math.abs(p.x + o.step) < 0.01 && Math.abs(p.y) < 0.01 }); }
    }
    // the fabricated loop on the template: rigid placement of scene 4 vs the design centreline at the template pose
    const fT = this.wireAt(SC.check[0] + 1.0), fD = placed(this.fabProg, T.mid, this.midPose0); let dev = 0;
    for (let s = 0; s <= T.L; s += 0.05) { const p = fT(s), q = fD(s); dev = Math.max(dev, Math.hypot(p.x - q.x, p.y - q.y)); }
    const loop = []; for (let s = T.sLoopStart; s <= T.sLoopEnd; s += 0.05) loop.push(fT(s));
    const leg = (L) => Math.hypot(fT(L[1]).x - fT(L[0]).x, fT(L[1]).y - fT(L[0]).y);
    const ys = loop.map((p) => p.y), xs = loop.map((p) => p.x), yTop = Math.max(...ys);
    rep.template = { max_dev_from_template_mm: +dev.toFixed(4), leg_endA_mm: +leg(T.legA).toFixed(3), leg_endB_mm: +leg(T.legP).toFixed(3), height_endA_mm: +(yTop - fT(1).y).toFixed(3), height_endB_mm: +(yTop - fT(T.L - 1).y).toFixed(3), arm_height_difference_mm: +(fT(1).y - fT(T.L - 1).y).toFixed(3), width_mm: +(Math.max(...xs) - Math.min(...xs)).toFixed(3), wire_mm: +T.L.toFixed(2) };
    // clinic: wire vs every solid and vs the schematic bone, wire inside the 26 tube and the canine slot, canine vs posterior unit
    const lumenHalf = 0.018 * 25.4 / 2 + 0.01, boneT = [worldTris(this.bone)];
    for (let t = SC.clinic[0] + 0.3; t < OUTRO_T0; t += dtClinic) {
      this.renderClinic(t); rep.clinic.frames++; const st = this.cstate; if (!st) continue;
      const solids = [], sn = []; this.clinic.traverse((m) => { if (m.isMesh && m.visible && !m.userData.gauge && m !== this.cwire.mesh && m !== this.bone && !Object.values(this.ghosts).includes(m)) { solids.push(worldTris(m)); sn.push(m.name || m.parent?.name || m.geometry.type); } });
      if (this.gauge.visible) {   // V8: the dynamometer (its hook holds the wire end on purpose) must not enter teeth, brackets or bone
        let n = 0, nb = 0; const all = solids, hitN = new Set();
        this.gauge.traverse((m) => { if (!m.isMesh) return; m.updateWorldMatrix(true, false); const Pp = m.geometry.attributes.position; for (let i = 0; i < Pp.count; i += 2) { const q = new THREE.Vector3().fromBufferAttribute(Pp, i).applyMatrix4(m.matrixWorld); const j = all.findIndex((S) => inside(S, q)); if (j >= 0) { n++; hitN.add(m.geometry.type + JSON.stringify([q.x, q.y, q.z].map((c) => +c.toFixed(2)))); } if (inside(boneT[0], q)) nb++; } });
        (rep.clinic.gauge ??= []).push({ t: +t.toFixed(2), gauge_vertices_inside_solids: n, gauge_vertices_inside_bone: nb, in: [...hitN] });
      }
      const probes = wireProbes(this.cwire, 0.85, 1, this.lastZf), pr = penetrations(probes, solids);
      if (pr.count) rep.clinic.hits.push({ t: +t.toFixed(2), phase: st.phase, ...pr });
      const pb = penetrations(probes, boneT); if (pb.count) rep.clinic.bone.push({ t: +t.toFixed(2), phase: st.phase, ...pb });
      for (const [fdi, key, from, y0, hl] of [[16, 'tube', INS.loopIn[1], this.yAux, this.tubeLen / 2], [13, 'slot', INS.press[1], this.yC, this.b13.w / 2]]) {
        if (t < from) continue;
        const inv = new THREE.Matrix4().copy(this.teeth[fdi].grp.matrixWorld).invert(); let n = 0, worst = -1;
        for (const p of this.cwire.pts) { const b = new THREE.Vector3(p.x, p.y, this.zW).applyMatrix4(inv), dy = b.y - y0; if (Math.abs(b.x) < hl - 0.05 && Math.abs(dy) < 1) { n++; worst = Math.max(worst, Math.abs(dy) + this.sec.a - lumenHalf); } }
        rep.clinic[key].push({ t: +t.toFixed(2), tooth: this.LBL[fdi], samples: n, excess_mm: +worst.toFixed(4) });
      }
      if (t >= BIO.p[0]) {
        const Sb = [15, 16, 17].map((n) => worldTris(this.teeth[n].mesh)); let n = 0;
        const c = this.teeth[13].mesh, Pp = c.geometry.attributes.position; c.updateWorldMatrix(true, false);
        for (let i = 0; i < Pp.count; i += 3) { const q = new THREE.Vector3().fromBufferAttribute(Pp, i).applyMatrix4(c.matrixWorld); if (Sb.some((S) => inside(S, q))) n++; }
        rep.clinic.teeth.push({ t: +t.toFixed(2), canine_in_posterior: n });
      }
    }
    rep.clinic.space_mm = +this.space.toFixed(2);
    rep.mech = this.mechReport();
    this.noRender = false; return rep;
  }

  /** force-system numbers of the film's own solutions (EI = 1, so only signs / ratios / mm are meaningful) */
  mechReport() {
    const r = (S) => { const F = Math.abs(S.alpha.Fx); return { Fx_A: S.alpha.Fx, Fy_A: S.alpha.Fy, Fx_B: S.beta.Fx, Fy_B: S.beta.Fy, M_A: S.alpha.M, M_B: S.beta.M, sumF: S.sumF, sumM: S.sumM, MF_A_mm: F > 1e-12 ? Math.abs(S.alpha.M) / F : null, MF_B_mm: F > 1e-12 ? Math.abs(S.beta.M) / F : null, M_A_over_M_B: Math.abs(S.alpha.M / S.beta.M), residual: S.residual, moments_oppose_tipping: Math.sign(S.alpha.M) === -Math.sign(S.alpha.Fx) && Math.sign(S.beta.M) === -Math.sign(S.beta.Fx) }; };
    const a = this.sec.a, out = {}, T = this.T;
    out.preactivation = { bends: T.pre.map((p) => ({ id: p.id, at: p.corner ?? p.region, s0: +p.s0.toFixed(3), R: +p.R.toFixed(3), deg: +(p.angle / D2R).toFixed(2) })), total_deg: +(T.preTotal / D2R).toFixed(2) };
    out.figure_fit = { fig2_preactivated: { rms_mm: this.fig2.rms, max_mm: this.fig2.max, n_used: this.fig2.n_used, n_total: this.fig2.n_total } };
    out.fixation_height_difference_mm = -this.dyB;
    const fN = this.bm.shape(this.bNeu);
    out.bench_neutral = { ...r(this.bNeu), legs: legGap(T, fN, a), loop_mid_x: fN(T.mid).x };
    out.bench_activation_sweep = this.bSweep.filter((q) => Math.abs(q.a - Math.round(q.a)) < 1e-9).map((q) => { const f = this.bm.shape(q.S); return { activation_mm: q.a, ...r(q.S), loop_mid_x: f(T.mid).x, legs: legGap(T, f, a) }; });
    out.clinic_neutral = { ...r(this.cIn), loop_mid_x: this.cm.shape(this.cIn)(T.mid).x };
    const fA = this.cm.shape(this.cActF); out.clinic_activated = { ...r(this.cActF), activation_mm: this.spec.activation_mm, loop_mid_x: fA(T.mid).x, ibd_centre_x: -this.spec.ibd / 2, legs: legGap(T, fA, a) };
    out.clinic_closure = [];
    for (let i = 0; i <= 8; i++) { const t = lerp(BIO.p[0], BIO.p[1], i / 8), S = this.clinicState(t).sol, P = this.attachPoses(t); out.clinic_closure.push({ t: +t.toFixed(2), closed_mm: this.spec.ibd - Math.hypot(P.pa.x - P.pb.x, P.pa.y - P.pb.y), F_rel: Math.abs(S.alpha.Fx) / Math.abs(this.cActF.alpha.Fx), ...r(S) }); }
    out.loop_vs_space = { space_mid_x: this.spaceMidW, activated_loop_mid_x: fA(T.mid).x, attachments_mid_x: -this.spec.ibd / 2 };
    out.ends = { endA_beyond_tube_centre_at_neutral_mm: this.cSa, endA_beyond_distal_exit_mm: this.cSa - this.tubeLen / 2, endB_beyond_slot_centre_mm: T.L - this.cN.sbC, canine_bracket_half_mm: this.b13.w / 2, bench_endB_beyond_tube_centre_mm: T.L - this.bN.sbC, bench_endA_mm: this.bSa };
    out.cut = { cinch_s: this.cinchS, cut_s: this.cutS, tail_after_cinch_mm: this.cinchS - this.cutS };
    return out;
  }
  // ---------- clinic overlays ---------------------------------------------------------------------------------------
  overlayClinic(t) {
    const x = this.ctx, C = this.clinicCam, z = this.zW, text = (...a) => this.text(...a), st = this.cstate, T = this.T;
    const P = (p, zz = z) => this.P(C, { x: p.x, y: p.y, z: zz }), k = pxPerMm(C, { x: -11.5, y: 8, z }, W, H);
    const AP = this.attachPoses(t), pa = AP.pa, pb = AP.pb;   // 26 auxiliary tube / canine main slot (world)
    const lab = (s, t0, t1, y = 440, px = 60, color = '#ffffff') => text(s, px, y, { a: win(t, t0, t1, 0.2, 0.2), sp: 5, color });
    const sub = (s, t0, t1, y, px = 26, color = INK.sub, w = 600) => text(s, px, y, { w, a: win(t, t0, t1, 0.2, 0.2) * 0.92, sp: 1.5, color });
    // tooth numbers (FDI, upper left quadrant; 24 extracted)
    const na = win(t, INS.teethIn[0] + 0.2, BIO.p[0] + 0.1, 0.3, 0.3);
    if (na > 0.01) for (const n of this.FDI) this.tag(P(this.L2W({ x: this.xs[n], y: -2.4 })), String(this.LBL[n]), { alpha: na * 0.85, dy: 0, size: 26, color: '#ffffff' });
    // S06a insertion: canine 23 arm into the MAIN slot, posterior arm into the 26 auxiliary tube
    lab('CANINE RETRACTION', SC.clinic[0] + 0.2, INS.neutral[0] + 0.05);
    sub('23 · MAIN SLOT    26 · AUXILIARY TUBE', SC.clinic[0] + 0.4, INS.neutral[0] + 0.05, 512, 26, INK.sub, 700);
    const ia = win(t, INS.loopIn[0], INS.activate[0] + 0.05, 0.25, 0.2);
    this.tag(P({ x: pb.x, y: -5.2 }), 'MAIN SLOT', { alpha: ia, dy: 0, color: INK.blue, size: 24 });
    this.tag(P({ x: pa.x, y: -5.2 }), 'AUX TUBE', { alpha: ia, dy: 0, color: INK.blue, size: 24 });
    sub('LIGATURE TIES THE ARM IN THE SLOT', INS.tie[0], INS.neutral[0] + 0.1, 1440);
    sub('25 · 26 · 27 = ONE ANCHOR SEGMENT', INS.teethIn[0] + 0.6, INS.tie[0], 1440);
    lab('NEUTRAL POSITION', INS.neutral[0], INS.neutral[1] + 0.05);
    sub('BOTH ENDS IN · NO PULL YET', INS.neutral[0], INS.neutral[1] + 0.05, 512, 26, INK.sub, 700);
    // height link: the 1 mm between the two fixations = the 1 mm between leg 5 and leg 4
    const hl = win(t, INS.press[0] + 0.3, INS.cinch[1], 0.3, 0.3);
    if (hl > 0.01 && st) {
      const xe = pa.x - 3.0, la = P({ x: pa.x - 2.2, y: pa.y }), lb = P({ x: pb.x + 1.8, y: pb.y }), ea = P({ x: xe - 0.6, y: pa.y }), eb = P({ x: xe + 0.6, y: pb.y });
      x.save(); x.globalAlpha = hl * 0.75; x.setLineDash([6, 7]); x.strokeStyle = 'rgba(235,242,255,0.85)'; x.lineWidth = 2;
      x.beginPath(); x.moveTo(la.x, la.y); x.lineTo(ea.x, ea.y); x.moveTo(lb.x, lb.y); x.lineTo(eb.x, eb.y); x.stroke(); x.restore();
      this.dimLine(C, { x: xe, y: pb.y, z }, { x: xe, y: pa.y, z }, '', { side: 1, off: 0, alpha: hl, color: INK.blue });
      this.tag({ x: ea.x, y: eb.y }, `${Math.round(pa.y - pb.y)} mm`, { alpha: hl, dx: 0, dy: 34, color: '#ffffff', size: 30 });
      const qa = P(st.f((T.legA[0] + T.legA[1]) / 2)), qb = P(st.f((T.legP[0] + T.legP[1]) / 2));
      this.tag(qa, `${Math.round(T.legA[1] - T.legA[0])} mm`, { alpha: hl, dx: 22, dy: 0, align: 'left', color: '#ffffff', size: 28 });
      this.tag(qb, `${Math.round(T.legP[1] - T.legP[0])} mm`, { alpha: hl, dx: -22, dy: 0, align: 'right', color: '#ffffff', size: 28 });
    }
    // S06b activation with the dynamometer (FORCE CONTROL), then the distal end is cinched
    lab('FORCE CONTROL', INS.activate[0], INS.cinch[0] + 0.1);
    sub('100–150 gf · CLINICAL GUIDE FOR CANINE RETRACTION', INS.activate[0] + 0.1, INS.cinch[0] + 0.1, 512, 26, '#ffffff', 700);
    sub('NOT MEASURED FOR THIS LOOP', INS.activate[0] + 0.2, INS.cinch[0] + 0.1, 556, 24, INK.sub, 600);
    sub('ACTIVATION: PULL DISTALLY THROUGH THE 26 TUBE', INS.activate[0], INS.cinch[0] + 0.05, 1440, 26, '#ffffff', 700);
    sub('LEGS SPREAD · ELASTIC', INS.activate[0] + 0.2, INS.cinch[0] + 0.05, 1490, 24);
    sub('DISTAL END CINCHED', INS.cinch[0], FS.forces[0] + 0.2, 1440, 30, '#ffffff');
    const gs = this.gstate;
    if (gs) { const q = P({ x: gs.tip.x + 6.5, y: gs.tip.y + 3.4 }); this.tag(q, 'DYNAMOMETER', { alpha: gs.a, dy: 0, color: '#ffffff', size: 24 }); this.tag(q, 'SCHEMATIC', { alpha: gs.a * 0.8, dy: 28, color: INK.sub, size: 18 }); }
    const aa = win(t, INS.activate[0] - 0.1, INS.activate[1] + 0.1, 0.15, 0.2);
    if (aa > 0.01 && gs) arrow(x, P({ x: gs.tip.x + 6, y: gs.tip.y - 3.2 }), { x: 1, y: 0 }, 3.0 * k, { alpha: aa, color: INK.white, width: 6, headSize: 22 });
    if (t < FS.forces[0] || !st) return;
    // S06c closing forces (directions from the solution; length relative to the activated state, no numbers)
    const S = st.sol, F0 = Math.abs(this.cActF.alpha.Fx), fr = Math.min(1, Math.abs(S.alpha.Fx) / F0), fa = win(t, FS.forces[0], OUTRO_T0 + 0.3, 0.3, 0.3);
    const A = P(pa), B = P(pb);
    // horizontal (closing) components only, as asked in brief V7 §5; the model's vertical components are reported in the docs
    this.forceAt(A, { Fx: S.alpha.Fx, Fy: 0 }, (2.2 + 3.0 * fr) * k, fa, '', 0, INK.orange); this.forceAt(B, { Fx: S.beta.Fx, Fy: 0 }, (2.2 + 3.0 * fr) * k, fa);
    const Mref = Math.max(Math.abs(this.cActF.alpha.M), Math.abs(this.cActF.beta.M));
    if (this.momOK.A) this.momentAt(A, S.alpha.M, Mref, 2.2 * k, fa, -Math.PI * 0.05);
    if (this.momOK.B) this.momentAt(B, S.beta.M, Mref, 2.2 * k, fa, -Math.PI * 0.95);
    lab('CANINE RETRACTION', FS.forces[0], OUTRO_T0 + 0.3);
    const ta = win(t, FS.forces[0] + 0.1, OUTRO_T0 + 0.3, 0.25, 0.3);
    this.tag(B, 'DISTAL FORCE', { alpha: ta, dx: 0, dy: 150, color: INK.blue, size: 24 });
    this.tag(A, 'RECIPROCAL · ANCHOR', { alpha: ta, dx: 0, dy: 150, color: INK.orange, size: 24 });
    if (this.momOK.B) text('ANTI-TIP MOMENT · ROOT CONTROL', 32, 512, { w: 700, a: ta, sp: 3, color: INK.amber });
    sub('M/F ≈ 10 mm = CLASSIC GUIDE FOR TRANSLATION · NOT CALCULATED FOR THIS LOOP', FS.forces[0] + 0.3, BIO.p[0] + 0.5, 556, 19, INK.sub, 600);
    // S06d gradual closure (illustrative time-lapse); the loop deactivates
    sub('SPACE CLOSES GRADUALLY', BIO.p[0] + 0.5, OUTRO_T0 + 0.3, 1380, 32, '#ffffff', 800);
    const ax = win(t, BIO.p[0] - 0.1, OUTRO_T0 + 0.3, 0.3, 0.25);
    if (ax > 0.01) { const L = this.lm[13], Au = this.U.A; axisLine(x, P(this.L2W(L.tip), 0), P(this.L2W(L.apex), 0), { alpha: ax * 0.5, dash: [10, 10], width: 2.5 }); axisLine(x, P(this.L2W(this.w2(Au, L.tip)), 0), P(this.L2W(this.w2(Au, L.apex)), 0), { alpha: ax * 0.95, width: 3 }); }
    sub('THE LOOP DEACTIVATES AS THE SPACE CLOSES', BIO.p[0] + 0.3, OUTRO_T0 + 0.3, 1440, 24, '#ffffff');
    sub('WATCH: ANCHORAGE LOSS · ROTATION · VERTICAL FORCES', BIO.p[0] + 0.5, OUTRO_T0 + 0.3, 1490, 22, INK.red, 700);
    sub('ILLUSTRATIVE · TIME-LAPSE OF WEEKS · GHOST = START', BIO.p[0] + 0.2, OUTRO_T0 + 0.3, 1540, 20);
    text('PLANAR BEAM MODEL · FORCE DIRECTIONS ONLY · NO MAGNITUDES', 18, 1640, { w: 500, a: fa * 0.6, font: 'Inter', sp: 1, color: INK.sub });
  }
}
