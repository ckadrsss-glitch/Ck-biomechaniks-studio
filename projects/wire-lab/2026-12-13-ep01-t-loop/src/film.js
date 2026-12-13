// CK WIRE LAB · EP01 — T-LOOP: FROM WIRE TO BIOMECHANICS. Deterministic Three.js film (window.CK contract).
//
// Two 3D worlds:
//   BENCH  — macro workbench. The wire plane is world XY; the WORKING POINT of the active plier is the world origin and
//            the wire tangent there is +Y. The plier never moves while it bends: the held (formed) part stays still,
//            the free end wraps around the working surface (wire.js plastic arcs). Between bends the plier retracts
//            behind the wire plane, the wire is re-gripped, the plier advances and closes again.
//   CLINIC — upper right segment 13 · (14 extracted) · 15 · 16 seen from buccal (x = mesial, y = gingival, z = buccal).
//            The finished loop is the same material strip: installation and activation are ELASTIC states solved by
//            designs/tloop.js (anterior end in the canine slot, posterior end in the auxiliary molar tube).
// Evidence level of the whole film: ILLUSTRATIVE (kinematic shapes, qualitative force system, no FEM, no numbers for
// forces or moments). Science: docs/scientific_review.md, docs/SCIENTIFIC_REFERENCES.md.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { BRAND, backgroundCanvas, drawOutro } from '/legacy/ck-biomechanics-3d/ck-core/web/brand.js';
import { drawTopCaption } from '/legacy/ck-biomechanics-3d/ck-core/web/caption.js';
import { fitFontPx } from '/legacy/ck-biomechanics-3d/ck-core/web/kinetic.js';
import { section, program, placed, lerpPose, stateAt } from '/engines/wire-lab/wire.js';
import { buildTLoop, arcsFor, finalTheta, solveInstalled, elastic, loaded } from '/engines/wire-lab/designs/tloop.js';
import { studioEnv } from '/engines/wire-lab/stage.js';
import { WireMesh, wireMaterial } from '/engines/wire-lab/wiremesh.js';
import { LIBRARY, steel } from '/engines/wire-lab/pliers.js';
import { twinBracket, doubleTube, ligature } from '/engines/wire-lab/appliances.js';
import { worldTris, wireProbes, penetrations, inside } from '/engines/wire-lab/qa.js';
import { project, arrow, momentArc, bendMarker, dimension, trail, axisLine, pxPerMm } from '/engines/wire-lab/overlay.js';
import { DURATION, FPS, OUTRO_T0, SC, OPS, opTimes, HOOK, INS, BIO, TYPE, STEP, SOURCES, clamp01, smooth, easeInOut, easeOut, lerp, win } from './timeline.js';

const W = BRAND.width, H = BRAND.height, F = 'Montserrat, sans-serif';
const TEETH = '/legacy/ck-biomechanics-3d/ck-assets/anatomy/teeth/zanatomy/';
const SPEC = '../assets/tloop.json';
const INK = { blue: '#4AA3FF', orange: '#FF9A3C', red: '#E56B52', white: '#ffffff', sub: 'rgba(235,242,255,0.78)', ghost: '#BFD9F2' };
const D2R = Math.PI / 180;
const r = (x) => Math.round(x);

// ---------- camera keys (Catmull-Rom, eased) --------------------------------------------------------------------------
function cr(p0, p1, p2, p3, t) { const t2 = t * t, t3 = t2 * t; return 0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3); }
function camAt(keys, t) {
  if (t <= keys[0].t) return keys[0]; const n = keys.length; if (t >= keys[n - 1].t) return keys[n - 1];
  let i = 0; while (keys[i + 1].t < t) i++;
  const k0 = keys[Math.max(0, i - 1)], k1 = keys[i], k2 = keys[i + 1], k3 = keys[Math.min(n - 1, i + 2)];
  const u = easeInOut((t - k1.t) / (k2.t - k1.t));
  const m = (a) => [0, 1, 2].map((j) => cr(k0[a][j], k1[a][j], k2[a][j], k3[a][j], u));
  return { p: m('p'), q: m('q'), f: cr(k0.f, k1.f, k2.f, k3.f, u) };
}
// piecewise-linear keyed scalar [[t, v], …]
function keyed(keys, t) {
  if (t <= keys[0][0]) return keys[0][1]; for (let i = 0; i + 1 < keys.length; i++) { const [a, va] = keys[i], [b, vb] = keys[i + 1]; if (t <= b) return lerp(va, vb, smooth((t - a) / Math.max(1e-6, b - a))); }
  return keys[keys.length - 1][1];
}

export class Film {
  constructor() { this.out = document.createElement('canvas'); this.out.width = W; this.out.height = H; this.ctx = this.out.getContext('2d'); }

  async init() {
    const R = this.renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    R.setSize(W, H, false); R.setPixelRatio(1); R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.12;
    R.outputColorSpace = THREE.SRGBColorSpace; R.localClippingEnabled = true;
    const pm = new THREE.PMREMGenerator(R); this.env = pm.fromScene(new RoomEnvironment(), 0.035).texture; this.menv = studioEnv(R);
    this.bgTex = new THREE.CanvasTexture(backgroundCanvas()); this.bgTex.colorSpace = THREE.SRGBColorSpace;
    this.spec = await fetch(new URL(SPEC, import.meta.url)).then((x) => x.json());
    this.sec = section(this.spec.wire.section);
    this.T = buildTLoop(this.spec);
    this.schedule();
    this.buildBench();
    await this.buildClinic();
    await Promise.all([document.fonts.load(`800 60px ${F}`), document.fonts.load(`600 30px ${F}`), document.fonts.load('500 28px Inter')]);
  }

  // =================================================================================================================
  //  FABRICATION SCHEDULE -> per-time state (bend angles, wire placement, plier poses)
  // =================================================================================================================
  schedule() {
    const T = this.T, byId = Object.fromEntries([...T.F, ...T.pre].map((b) => [b.id, b]));
    this.ops = OPS.map((o) => ({ ...o, ...opTimes(o), b: byId[o.id], s0: o.id === 'CUT' ? T.sCut : byId[o.id].s0 }));
    // per-tool keyed position (0 away, 1 retracted, 2 engaged) and opening angle
    const pos = {}, open = {}, PHI = { rect: 20 * D2R, loop: 22 * D2R, bird: 8 * D2R, cut: 26 * D2R };
    for (const k of Object.keys(LIBRARY)) { pos[k] = [[0, 0]]; open[k] = [[0, PHI[k]]]; }
    pos.rect = [[0, 0], [HOOK.plierIn[0], 0], [HOOK.plierIn[0] + 0.7, 1], [HOOK.plierIn[1], 2]];
    open.rect = [[0, PHI.rect], [HOOK.grip[0], PHI.rect], [HOOK.grip[1], 0]];
    this.ops.forEach((o, i) => {
      const prev = this.ops[i - 1], next = this.ops[i + 1], k = o.tool, P = PHI[k];
      if (!o.hookGrip) {
        if (!prev || prev.tool !== k) pos[k].push([o.tA - 0.35, 0]);
        pos[k].push([o.tAdv0, 1], [o.tAdv1, 2]);
        open[k].push([o.tC0, P], [o.tC1, o.tool === 'cut' ? 0.35 * P : 0]);
      }
      if (o.tool === 'cut') open[k].push([o.tB0, 0.35 * P], [o.tB1, 0]);
      else open[k].push([o.tB1, 0]);
      open[k].push([o.tO, P]);
      pos[k].push([o.tO, 2], [o.tL, 1]);
      if (!next || next.tool !== k) pos[k].push([o.tL + 0.35, 0]);
    });
    for (const k of Object.keys(pos)) { pos[k].sort((a, b) => a[0] - b[0]); open[k].sort((a, b) => a[0] - b[0]); }
    this.toolPos = pos; this.toolOpen = open;
  }

  /** wire bend angles at time t (fabrication) */
  thetaAt(t) {
    const th = {};
    for (const o of this.ops) { if (o.id === 'CUT') continue; const u = clamp01((t - o.tB0) / (o.tB1 - o.tB0)); th[o.id] = o.b.angle * easeInOut(u); }
    return th;
  }
  /** grip pose (material point + world pose) at time t, with re-grip interpolation */
  benchPlacement(t, P) {
    const G = { x: 0, y: 0, h: Math.PI / 2 };
    let i = 0; while (i + 1 < this.ops.length && this.ops[i + 1].tA <= t) i++;
    const o = this.ops[i];
    if (t < o.tA || o.hookGrip || t >= o.tMove1 || i === 0) return placed(P, o.s0, G);
    const prev = this.ops[i - 1], u = easeInOut((t - o.tA) / (o.tMove1 - o.tA));
    const from = placed(P, prev.s0, G)(o.s0);                  // where the next grip point is now
    return placed(P, o.s0, lerpPose(from, G, u));
  }

  // =================================================================================================================
  //  BENCH (macro workbench)
  // =================================================================================================================
  buildBench() {
    const S = this.bench = new THREE.Scene(); S.background = this.bgTex; S.environment = this.env;
    this.lights(S);
    this.wireMat = wireMaterial(this.menv);
    this.wire = new WireMesh(this.sec, this.wireMat, { maxLen: this.T.L + 1 }); S.add(this.wire.mesh);
    this.offcut = new WireMesh(this.sec, this.wireMat.clone(), { maxLen: this.T.L - this.T.sCut + 1 }); this.offcut.mesh.material.transparent = true; S.add(this.offcut.mesh);
    this.offcutG = new THREE.Group(); S.add(this.offcutG); this.offcutG.add(this.offcut.mesh);
    // hook ghost of the finished loop
    const gm = new THREE.MeshBasicMaterial({ color: INK.ghost, transparent: true, opacity: 0, depthWrite: false });
    this.ghost = new WireMesh(this.sec, gm, { maxLen: this.T.L + 1 }); S.add(this.ghost.mesh);
    // neutral template (scene 4)
    const tm = new THREE.MeshBasicMaterial({ color: INK.ghost, transparent: true, opacity: 0, depthWrite: false });
    this.template = new WireMesh(this.sec, tm, { maxLen: this.T.L + 1 }); S.add(this.template.mesh);
    // instruments: all share the rig (origin = working point). Orientation: X' = wire tangent (+Y world),
    // Y' = closing direction (-X world), Z' = beak axis (+Z world, toward the camera side).
    const a = this.sec.a;
    this.pliers = {
      rect: LIBRARY.rect(this.menv, { a, edgeR: this.spec.rc - a }),
      loop: LIBRARY.loop(this.menv, { a, rStep: this.spec.barGap / 2 - a, side: 1 }),
      bird: LIBRARY.bird(this.menv, { a, rBeak: this.spec.pre.R - a, side: -1 }),
      cut: LIBRARY.cut(this.menv, { a }),
    };
    const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 1, 0), new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, 0, 1)));
    for (const p of Object.values(this.pliers)) { p.quaternion.copy(q); p.visible = false; S.add(p); }
    this.benchCam = new THREE.PerspectiveCamera(26, W / H, 1, 2000);
  }

  lights(S, k = 1) {
    S.add(new THREE.AmbientLight('#9fb4d6', 0.25 * k));
    const key = new THREE.DirectionalLight('#fff6ea', 2.2 * k); key.position.set(-40, 60, 80); S.add(key);
    const rimL = new THREE.DirectionalLight('#7fb2ff', 2.6 * k); rimL.position.set(-80, 10, -60); S.add(rimL);
    const rimR = new THREE.DirectionalLight('#a9cbff', 2.0 * k); rimR.position.set(90, 30, -50); S.add(rimR);
    const fill = new THREE.DirectionalLight('#dfe8ff', 0.6 * k); fill.position.set(60, -40, 70); S.add(fill);
  }

  plierPose(k, t) {
    const p = this.pliers[k], v = keyed(this.toolPos[k], t);
    p.visible = v > 0.02;
    // engaged (2) -> retracted (1): 7 mm back along the beak axis; retracted -> away (0): further back and out to the side
    const back = v >= 1 ? (2 - v) * 7 : 7 + (1 - v) * 55, side = v >= 1 ? 0 : (1 - v) * 38;
    p.position.set(side * 0.6, -side * 0.4, -back);
    p.setOpen(keyed(this.toolOpen[k], t));
    return v;
  }

  renderBench(t) {
    const T = this.T, th = this.thetaAt(t);
    const P = program(T.L, arcsFor(T, th));
    let f;
    if (t < SC.final[0]) f = this.benchPlacement(t, P);
    else {   // scene 4: present the finished (preactivated) loop upright, T-bar on top, symmetric
      const last = this.benchPlacement(SC.final[0] - 1e-3, P), u = easeInOut((t - SC.final[0]) / 0.6);
      const disp = { x: 0, y: 3.2, h: Math.PI };
      f = placed(P, T.mid, lerpPose(last(T.mid), disp, u));
    }
    const cut = this.ops.find((o) => o.id === 'CUT'), tCut = cut.tB1;
    this.wire.update(f, 0, t >= tCut ? T.sCut : T.L);
    // offcut: separates at the cut and leaves along its own axis with a small spin
    this.offcut.mesh.visible = t >= tCut && t < tCut + 0.9;
    if (this.offcut.mesh.visible) {
      const u = (t - tCut) / 0.9, q = f(T.sCut);
      this.offcut.update(f, T.sCut, T.L);
      this.offcutG.position.set(0, 0, 0); this.offcutG.rotation.set(0, 0, 0);
      this.offcutG.position.set(Math.cos(q.h) * 22 * u * u + 3 * u, Math.sin(q.h) * 22 * u * u, 4 * u);
      this.offcutG.rotation.z = 0.9 * u; this.offcut.mesh.material.opacity = 1 - smooth((u - 0.5) / 0.5);
    }
    // hook ghost: the finished loop for a fraction of a second, same grip as the straight wire
    const ga = win(t, HOOK.ghost[0], HOOK.ghost[1], 0.18, 0.3) * 0.42;
    this.ghost.mesh.visible = ga > 0.01;
    if (this.ghost.mesh.visible) {
      const PG = program(T.L, arcsFor(T, finalTheta(T, true))); this.ghost.update(placed(PG, T.mid, { x: 0, y: 9, h: Math.PI }), 0, T.sCut, () => -1.5);
      this.ghost.mesh.material.opacity = ga;
    }
    // scene 4 template (neutral shape, no preactivation) behind the loop
    const ta = win(t, SC.final[0] + 0.5, SC.final[1] + 0.2, 0.4, 0.3) * 0.28;
    this.template.mesh.visible = ta > 0.01;
    if (this.template.mesh.visible) {
      const PT = program(T.L, arcsFor(T, finalTheta(T, false)));
      this.tf = placed(PT, T.mid, { x: 0, y: 3.2, h: Math.PI }); this.template.update(this.tf, 0, T.sCut, () => -0.8);
      this.template.mesh.material.opacity = ta;
    }
    for (const k of Object.keys(this.pliers)) this.plierPose(k, t);
    this.benchF = f; this.benchTheta = th;

    // camera
    const C = this.benchCam, k = camAt(this.benchKeys(), t);
    C.position.set(...k.p); C.lookAt(...k.q); C.fov = k.f; C.updateProjectionMatrix();
    if (!this.noRender) this.renderer.render(this.bench, C);
  }

  benchKeys() {
    if (this._bk) return this._bk;
    const K = (t, p, q, f) => ({ t, p, q, f });
    const work = (t, az, el, d, q = [0, -2.5, 0], f = 26) => { const a = az * D2R, e = el * D2R; return K(t, [q[0] + d * Math.sin(a) * Math.cos(e), q[1] + d * Math.sin(e), q[2] + d * Math.cos(a) * Math.cos(e)], q, f); };
    this._bk = [
      work(0.0, 18, 10, 92, [0, 2, 0]), work(1.6, 26, 14, 74, [0, 0, 0]), work(2.9, 32, 16, 62, [0, -1, 0]),
      // scene 2: the cut end shows the rectangular section, then up to the jaws
      work(3.25, 42, -34, 30, [0, -12.5, 0], 24), work(4.15, 36, -16, 34, [0, -8.0, 0], 24), work(4.9, 30, 12, 52, [0, -2.0, 0], 26),
      // scene 3: macro on the working point, slow drift
      work(6.0, 28, 16, 58, [0, -3, 0]), work(8.5, 36, 18, 62, [0, -3.5, 0]), work(11.0, 24, 16, 64, [0, -4, 0]),
      work(13.0, 32, 14, 62, [0, -4, 0]), work(14.6, 26, 12, 66, [0, -4, 0]),
      // scene 4: orbit around the finished loop
      work(15.4, 0, 6, 104, [1.5, 1.0, 0], 24), work(16.2, -14, 10, 100, [1.5, 1.0, 0], 24), work(17.0, -24, 12, 98, [1.5, 1.0, 0], 24),
    ];
    return this._bk;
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
    const aC = -4.2 * D2R * tip + 3.6 * D2R * up, dC = -1.55 * up;
    const aP = 3.0 * D2R * tip - 2.6 * D2R * up, dP = 1.1 * up;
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
      K(17.0, [-2, 6, 178], [-11.5, 11, 0], 24), K(18.3, [-6, 7, 158], [-12, 11, 0], 24), K(19.4, [-4, 8, 152], [-11, 11.5, 0], 24),
      K(20.6, [-8, 9, 150], [-11.5, 11.5, 0], 24), K(21.4, [-11.5, 11, 162], [-11.5, 13, 0], 24),
      K(24.0, [-15, 12, 158], [-11.5, 13, 0], 24), K(27.0, [-9, 12, 156], [-11.5, 13, 0], 24),
    ];
    return this._ck;
  }

  // =================================================================================================================
  //  FRAME
  // =================================================================================================================
  renderFrame(i) { this.renderTime(i / FPS); }
  renderTime(t) {
    const x = this.ctx; x.clearRect(0, 0, W, H);
    const clinic = t >= SC.install[0];
    if (clinic) this.renderClinic(t); else this.renderBench(t);
    x.drawImage(this.renderer.domElement, 0, 0, W, H);
    // scene change: dissolve through the brand background
    const dip = Math.max(win(t, SC.install[0] - 0.22, SC.install[0] + 0.25, 0.22, 0.25), 0);
    if (dip > 0.01) { x.save(); x.globalAlpha = dip; x.drawImage(backgroundCanvas(), 0, 0, W, H); x.restore(); }
    if (clinic) this.overlayClinic(t); else this.overlayBench(t);
    this.typography(t);
    if (t < OUTRO_T0 + 0.9) drawTopCaption(x, 1 - smooth((t - OUTRO_T0) / 0.9), W);
    if (t >= OUTRO_T0) {
      const u = t - OUTRO_T0; drawOutro(x, u);
      const a = smooth((u - 1.55) / 0.7);              // series line under the logo (text only; logo untouched)
      if (a > 0.01) { x.save(); x.globalAlpha = a; x.fillStyle = '#ffffff'; x.font = `600 40px ${F}`; x.textAlign = 'center'; x.textBaseline = 'middle'; if ('letterSpacing' in x) x.letterSpacing = '16px'; x.fillText('WIRE LAB', W / 2 + 8, H * 0.455 + 118 + 92 + 86); x.restore(); }
    }
  }
  grab(mime = 'image/jpeg', q = 0.95) { return this.out.toDataURL(mime, q); }

  // ---------- geometric QA (tools/qa.cjs) -------------------------------------------------------------------------
  qa({ dtBench = 0.05, dtClinic = 0.1 } = {}) {
    this.noRender = true; const rep = { bench: { frames: 0, worst: null, hits: [] }, clinic: { frames: 0, hits: [], slot: [], tube: [], teeth: [] } };
    const T = this.T, sp = this.spec;
    for (let t = 0.0; t < SC.install[0]; t += dtBench) {
      this.renderBench(t);
      // the cutter blades meet inside the wire only at the instant of the cut (expected contact, reported separately)
      const cut = this.ops.find((o) => o.id === 'CUT'), cutting = t >= cut.tB0 && t <= cut.tB1 + 0.02;
      if (cutting) (rep.bench.cutContact ??= []).push(+t.toFixed(2));
      const beaks = []; for (const [k, p] of Object.entries(this.pliers)) if (p.visible && !(cutting && k === 'cut')) p.traverse((m) => { if (m.isMesh && m.userData.beak) beaks.push(worldTris(m)); });
      if (!beaks.length) continue; rep.bench.frames++;
      const pr = penetrations(wireProbes(this.wire, 0.85, 1), beaks);
      if (pr.count) rep.bench.hits.push({ t: +t.toFixed(2), ...pr });
    }
    this.solveGuess = [1, 1, 0];
    const yL = this.ySlot, slotHalf = this.b13.slot / 2, aux = this.yMain + this.tube.aux, lumenHalf = 0.018 * 25.4 / 2 + 0.01;
    for (let t = SC.install[0] + 0.3; t < OUTRO_T0; t += dtClinic) {
      this.renderClinic(t); rep.clinic.frames++;
      const solids = []; this.clinic.traverse((m) => { if (m.isMesh && m.visible && m !== this.cwire.mesh && m !== this.bone && !Object.values(this.ghosts).includes(m) && m !== this.lig) solids.push(worldTris(m)); });
      const zfun = this.lastZf; const pr = penetrations(wireProbes(this.cwire, 0.85, 1, zfun), solids);
      if (pr.count) rep.clinic.hits.push({ t: +t.toFixed(2), ...pr });
      if (t >= INS.engage[1]) {
        // wire centreline inside the canine slot (bracket-local) and inside the auxiliary tube lumen (molar-local)
        const inv13 = new THREE.Matrix4().copy(this.teeth[13].grp.matrixWorld).invert(), inv16 = new THREE.Matrix4().copy(this.teeth[16].grp.matrixWorld).invert();
        let sl = 0, tu = 0, worstS = 0, worstT = 0;
        for (const p of this.cwire.pts) {
          const w = new THREE.Vector3(p.x, p.y, this.zW);
          const a = w.clone().applyMatrix4(inv13); if (Math.abs(a.x) < 1.3) { sl++; worstS = Math.max(worstS, Math.abs(a.y - yL) + this.sec.a - slotHalf); }
          const b = w.clone().applyMatrix4(inv16); if (Math.abs(b.x) < this.tube.len / 2 - 0.1 && Math.abs(b.y - aux) < 1) { tu++; worstT = Math.max(worstT, Math.abs(b.y - aux) + this.sec.a - lumenHalf); }
        }
        rep.clinic.slot.push({ t: +t.toFixed(2), samples: sl, excess_mm: +worstS.toFixed(4) }); rep.clinic.tube.push({ t: +t.toFixed(2), samples: tu, excess_mm: +worstT.toFixed(4) });
      }
      if (t >= BIO.tip[0]) {   // canine vs posterior unit (moving toward each other)
        const S15 = worldTris(this.teeth[15].mesh), c = this.teeth[13].mesh, P = c.geometry.attributes.position; c.updateWorldMatrix(true, false); let n = 0;
        for (let i = 0; i < P.count; i += 3) { const q = new THREE.Vector3().fromBufferAttribute(P, i).applyMatrix4(c.matrixWorld); if (S15.box.containsPoint(q) && (inside(S15, q))) n++; }
        rep.clinic.teeth.push({ t: +t.toFixed(2), canine_in_15: n });
      }
    }
    this.noRender = false; return rep;
  }

  // ---------- overlays ----------------------------------------------------------------------------------------------
  P(cam, p) { return project(cam, p, W, H); }

  overlayBench(t) {
    const x = this.ctx, C = this.benchCam;
    // bend marker + direction arrow for the active op
    for (const o of this.ops) {
      if (o.id === 'CUT') continue;
      const a = win(t, o.tC0 - 0.02, o.tB1 + 0.1, 0.08, 0.12);
      if (a <= 0.01) continue;
      const p = this.P(C, { x: 0, y: 0, z: 0 }), dir = Math.sign(o.b.angle);
      // free end turns toward -X world for a left turn (heading +Y): on screen compute the direction of the turn
      const q = this.P(C, { x: -dir * 2, y: 1, z: 0 });
      const start = Math.atan2(this.P(C, { x: 0, y: 2, z: 0 }).y - p.y, this.P(C, { x: 0, y: 2, z: 0 }).x - p.x);
      const scr = Math.sign((q.x - p.x) * Math.sin(start) * -1 + (q.y - p.y) * Math.cos(start)) || 1;
      bendMarker(x, p, { alpha: a, dir: scr, start, pulse: Math.sin(t * 18) * 0.5 + 0.5, r: o.tool === 'bird' ? 20 : 26 });
    }
    // cut point marker
    const cut = this.ops.find((o) => o.id === 'CUT'), ca = win(t, cut.tC0, cut.tB1 + 0.05, 0.06, 0.08);
    if (ca > 0.01) { const p = this.P(C, { x: 0, y: 0, z: 0 }); x.save(); x.globalAlpha = ca; x.strokeStyle = INK.blue; x.lineWidth = 4; x.setLineDash([10, 8]); x.beginPath(); x.moveTo(p.x - 70, p.y + 40); x.lineTo(p.x + 70, p.y - 40); x.stroke(); x.restore(); }
    // scene 2: section callout at the cut end (rectangle proportions = nominal section)
    const sa = win(t, 3.3, 4.2, 0.25, 0.25);
    if (sa > 0.01 && this.benchF) {
      const e = this.benchF(0), p = this.P(C, { x: e.x, y: e.y, z: 0 }), k = pxPerMm(C, { x: e.x, y: e.y, z: 0 }, W, H);
      x.save(); x.globalAlpha = sa; x.strokeStyle = INK.blue; x.lineWidth = 3; x.shadowColor = INK.blue; x.shadowBlur = 12;
      x.strokeRect(p.x - this.sec.b * k - 6, p.y - this.sec.a * k - 6, 2 * this.sec.b * k + 12, 2 * this.sec.a * k + 12); x.restore();
    }
    // scene 4: dimensions on the neutral template
    const da = win(t, SC.final[0] + 0.7, SC.final[1] + 0.2, 0.3, 0.25);
    if (da > 0.01 && this.tf) {
      const T = this.T, top = this.tf(T.top[0] - 0.01), xs = []; for (let s = T.sLoopStart; s <= T.sLoopEnd; s += 0.1) xs.push(this.tf(s).x);
      const xl = Math.min(...xs), xr = Math.max(...xs), yTop = this.tf((T.top[0] + T.top[1]) / 2).y, yArm = this.tf(T.sA ?? 0).y;
      const z = -0.8;
      dimension(x, this.P(C, { x: xl, y: yTop + 1.6, z }), this.P(C, { x: xr, y: yTop + 1.6, z }), '10 mm', { alpha: da, offset: -1 });
      dimension(x, this.P(C, { x: xr + 2.2, y: yArm, z }), this.P(C, { x: xr + 2.2, y: yTop, z }), '7 mm', { alpha: da, offset: 1 });
      void top;
    }
  }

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

  // ---------- typography --------------------------------------------------------------------------------------------
  typography(t) {
    const x = this.ctx;
    const text = (s, px, y, { w = 800, a = 1, color = '#ffffff', sp = 0, font = F, max = 960 } = {}) => {
      if (a <= 0.01) return; x.save(); x.globalAlpha = a; x.textAlign = 'center'; x.textBaseline = 'alphabetic';
      const fpx = fitFontPx(x, s, px, (q) => `${w} ${q}px ${font}`, sp, max);
      x.font = `${w} ${fpx}px ${font}`; if ('letterSpacing' in x) x.letterSpacing = `${sp}px`;
      x.shadowColor = 'rgba(0,0,0,0.85)'; x.shadowBlur = 16; x.fillStyle = color; x.fillText(s, W / 2 + sp / 2, y); x.restore();
    };
    for (const [s, t0, t1, st] of TYPE) {
      const a = win(t, t0, t1, 0.22, 0.25); if (a <= 0.01) continue;
      const rise = (1 - easeOut((t - t0) / 0.35)) * 18;
      if (st === 'title') text(s, 128, 430 + rise, { a, sp: 10 });
      else if (st === 'subtitle') text(s, 34, 492 + rise, { w: 600, a, sp: 7, color: INK.sub });
      else if (st === 'title2') text(s, 96, 420 + rise, { a, sp: 8 });
      else if (st === 'spec') text(s, 30, 1418 + rise, { w: 600, a, sp: 6, color: INK.sub });
      else if (st === 'specBig') text(s, 58, 1486 + rise, { w: 700, a, sp: 2 });
      else if (st === 'tool') text(s, 30, 1500 + rise, { w: 600, a, sp: 5 });
      else if (st === 'step') text(s, 40, 1430 + rise, { w: 800, a, sp: 6, color: INK.blue });
      else if (st === 'claim') text(s, 46, 1470 + rise, { w: 800, a, sp: 3 });
    }
    // bend step chip
    for (const o of this.ops) {
      const s = STEP[o.id]; if (!s) continue; const a = win(t, o.tC0 - 0.05, o.tL + 0.05, 0.12, 0.15);
      if (a > 0.01) text(s, 40, 1430, { w: 800, a, sp: 4, color: INK.blue });
    }
    // evidence / source lines
    const ea = win(t, BIO.forces[0], OUTRO_T0 - 0.1, 0.4, 0.4);
    if (ea > 0.01) { text('ILLUSTRATIVE · QUALITATIVE FORCE SYSTEM · TIME-LAPSE · NOT FEM', 20, 1545, { w: 500, a: ea * 0.85, font: 'Inter', sp: 1.5, color: INK.sub }); text(SOURCES, 20, 1580, { w: 500, a: ea * 0.7, font: 'Inter', sp: 1, color: INK.sub }); }
    const da = win(t, SC.final[0] + 0.7, SC.final[1] + 0.2, 0.3, 0.25);
    if (da > 0.01) text('NEUTRAL SHAPE · Kuhlberg & Burstone 1997', 20, 1545, { w: 500, a: da * 0.8, font: 'Inter', sp: 1.5, color: INK.sub });
  }
}
