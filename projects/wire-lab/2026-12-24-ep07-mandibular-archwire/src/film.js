// CK WIRE LAB · EP07 — CUSTOM MANDIBULAR ARCHWIRE (turret forming, first-order bends, progressive torque). No voice.
//
// ONE wire (SS 0.019 x 0.025 in, constant length and section) from the straight state to the clinic: src/wire7.js
// (kappa, theta), formed-arch design tools/design7.py, lower arch tools/prep_arch7.py. Instruments are the author's
// models: turret = assets/instruments/ck-turret (STL v1: the CK_WIRE_LAB_TURRET_ASSET.zip with the Blender model has not
// reached the session), Tweed arch-bending pliers = assets/instruments/ck-tweed-pliers (engines/wire-lab/tweed_stl.js).
// Evidence level: ILLUSTRATIVE. Turret springback and plier overtwist are SCHEMATIC allowances (not measured); every
// angle printed on screen is MEASURED on the 3D model (section ring of the swept wire), not typed in.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { BRAND, drawOutro, paintBackground } from '/legacy/ck-biomechanics-3d/ck-core/web/brand.js';
import { drawTopCaption } from '/legacy/ck-biomechanics-3d/ck-core/web/caption.js';
import { fitFontPx } from '/legacy/ck-biomechanics-3d/ck-core/web/kinetic.js';
import { studioEnv } from '/engines/wire-lab/stage.js';
import { wireMaterial } from '/engines/wire-lab/wiremesh.js';
import { loadTweedSTL, TweedSTL } from '/engines/wire-lab/tweed_stl.js';
import { worldTris, inside } from '/engines/wire-lab/qa.js';
import { project } from '/engines/wire-lab/overlay.js';
import { Wire3, playAngle } from '/projects/wire-lab/2026-12-23-ep06-finishing-bends/src/wire6.js';
import { Arch7, TEETH, TUBES, WIRE, SLOT, brW, brH } from './arch7.js';
import { WireState, winFn, frameAtS, measuredTorque } from './wire7.js';
import { FPS, DURATION, OUTRO_T0, BLOCK, TUR, BASE, TUR_TQ, FO_IN, FO_CHECK, FO_OPS, FO_PH, TQ_IN, TQ_DIST, ZONES, TQ_OPS, TQ_PH, OVERTWIST, MEAS, measU, AS, READ, FC, CL, win, ph, clamp01, smooth, lerp } from './timeline.js';

const W = BRAND.width, H = BRAND.height, F = 'Montserrat, sans-serif', D2R = Math.PI / 180;
const INK = { blue: '#4AA3FF', dim: '#2478C7', amber: '#FF9A3C', teal: '#2DD4BF', red: '#E56B52', white: '#ffffff', sub: 'rgba(235,242,255,0.80)' };
const ZCOL = { 7: '#4AA3FF', 12: '#2DD4BF', 20: '#FF9A3C' };
const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const sm = (x) => smooth(clamp01(x));
// author's sign convention on screen (V6): lingual crown torque = NEGATIVE. Internal theta+ = lingual crown, so the
// displayed value is -theta. SG(7.04, 1) -> '−7.0°'
const SG = (v, n = 0) => { const r = +(-v).toFixed(n); return `${r < 0 ? '−' : r > 0 ? '+' : ''}${Math.abs(r).toFixed(n)}°`; };
const SL = (L) => (L === 0 ? '0°' : `${L < 0 ? '−' : '+'}${Math.abs(L)}°`);
const XG = -4.99;                                   // groove #3 centre on the drum axis (author STL v1)
const GROOVE = { floorR: 8.93, width: 0.549 };      // measured, assets/instruments/ck-turret/README.md
const ROD = { r: 1.32, R: 10.95 };
const SPLAY = 15 * D2R;                              // HOLD / TWIST bodies splayed in a V (beak taper, no jaw contact)
const LIFT_FO = 1.0, LIFT_TQ = 4.0;                  // wire held above the card while a plier grips it (mm)
const PLAY = playAngle(WIRE.w, WIRE.d, SLOT.h);      // nominal sharp-edge torsional play, 0.019 x 0.025 in 0.022 slot
export const TEETH_SIGMA = { 41: 3.3, 42: 9.9, 43: 18.2, 44: 27.2, 45: 36.2, 46: 45.85 };

function solveN(A, b) {                                   // Gaussian elimination, partial pivoting
  const n = b.length, M = A.map((row, i) => [...row, b[i]]);
  for (let c = 0; c < n; c++) { let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r; [M[c], M[p]] = [M[p], M[c]];
    for (let r = c + 1; r < n; r++) { const f = M[r][c] / M[c][c]; for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k]; } }
  const x = new Array(n).fill(0); for (let r = n - 1; r >= 0; r--) { let v = M[r][n]; for (let k = r + 1; k < n; k++) v -= M[r][k] * x[k]; x[r] = v / M[r][r]; } return x;
}
function solve3(m, b) {                                   // Cramer, 3x3
  const det = (a) => a[0][0] * (a[1][1] * a[2][2] - a[1][2] * a[2][1]) - a[0][1] * (a[1][0] * a[2][2] - a[1][2] * a[2][0]) + a[0][2] * (a[1][0] * a[2][1] - a[1][1] * a[2][0]);
  const d = det(m); return [0, 1, 2].map((j) => det(m.map((row, i) => row.map((v, k) => (k === j ? b[i] : v)))) / d);
}

export class Film {
  constructor() { this.out = document.createElement('canvas'); this.out.width = W; this.out.height = H; this.ctx = this.out.getContext('2d'); }

  async init() {
    const R = this.renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, alpha: true });
    R.setSize(W, H, false); R.setPixelRatio(1); R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.0;
    R.outputColorSpace = THREE.SRGBColorSpace; R.setClearColor(0x000000, 0); R.localClippingEnabled = true;
    this.env = new THREE.PMREMGenerator(R).fromScene(new RoomEnvironment(), 0.035).texture; this.menv = studioEnv(R);
    this.cam = new THREE.PerspectiveCamera(30, W / H, 0.5, 2000);
    this.ocam = new THREE.OrthographicCamera(-10, 10, 10, -10, 0.5, 2000); this.ocam2 = new THREE.OrthographicCamera(-10, 10, 10, -10, 0.5, 2000);
    const S = this.scene = new THREE.Scene(); this.lights(S);
    const A = this.arch = new Arch7(); await A.load(this.env);
    this.D = A.J.design; this.mats();
    this.ws = new WireState(A.J.length, A.J.ds);
    this.buildDesign();
    this.wire = new Wire3(this.M.wire, 2400, 0.05); S.add(this.wire.mesh);
    this.ghost = new Wire3(this.M.ghost, 2400, 0.05); S.add(this.ghost.mesh); this.ghost.mesh.visible = false;
    await this.buildTurret();
    this.buildCard();
    this.buildClinic();
    this.lib = await loadTweedSTL();
    this.pF = new TweedSTL(this.lib, this.menv, { a: WIRE.d / 2 });          // first order: jaws on the labial / lingual faces
    this.pH = new TweedSTL(this.lib, this.menv, { a: WIRE.w / 2 });          // torque HOLD: jaws on the 0.025 faces
    this.pT = new TweedSTL(this.lib, this.menv, { a: WIRE.w / 2 });          // torque TWIST
    for (const p of [this.pF, this.pH, this.pT]) { p.matrixAutoUpdate = false; p.visible = false; S.add(p); }
    await Promise.all([document.fonts.load(`800 60px ${F}`), document.fonts.load(`700 30px ${F}`), document.fonts.load('500 28px Inter')]);
  }
  lights(S) {
    S.add(new THREE.HemisphereLight(0xdfe8ff, 0x141a26, 0.5));
    const key = new THREE.DirectionalLight(0xffffff, 2.0); key.position.set(40, 120, 80); S.add(key);
    const rim = new THREE.DirectionalLight(0xcfe0ff, 1.1); rim.position.set(-90, 40, -60); S.add(rim);
    const fill = new THREE.DirectionalLight(0xffffff, 0.6); fill.position.set(0, -60, 100); S.add(fill);
  }
  mats() {
    const steel = (c, r, o = {}) => new THREE.MeshPhysicalMaterial({ color: c, metalness: 1, roughness: r, envMap: this.menv, envMapIntensity: 1.1, clearcoat: 0.2, clearcoatRoughness: 0.3, ...o });
    this.M = {
      wire: wireMaterial(this.menv), ghost: new THREE.MeshBasicMaterial({ color: '#9fc8ff', transparent: true, opacity: 0.22, depthWrite: false }),
      drum: steel('#d6dbe1', 0.2), rod: steel('#eef1f4', 0.12),
      knob: new THREE.MeshPhysicalMaterial({ color: '#17191d', metalness: 0.25, roughness: 0.55, clearcoat: 0.25, clearcoatRoughness: 0.5, envMap: this.menv, envMapIntensity: 0.6 }),
      bracket: steel('#d2d7de', 0.26, { transparent: true }), bracketBase: steel('#b4bac3', 0.42, { transparent: true }),
      bone: new THREE.MeshPhysicalMaterial({ color: '#e8e5de', emissive: '#4a4844', roughness: 0.85, transparent: true, opacity: 0.28, depthWrite: false, side: THREE.DoubleSide, envMap: this.env, envMapIntensity: 0.35 }),
    };
  }

  // =================================================================================================================
  //  DESIGN (same formulas as tools/design7.py): turret residual arc + plier windows; torque zones
  // =================================================================================================================
  buildDesign() {
    const D = this.D, ws = this.ws, n = ws.n; this.RC = D.rc; this.LT = D.lt; this.CSB = D.springback_c; this.PHI = D.phi;
    this.d = Float64Array.from(ws.sig, (s) => Math.abs(s)); this.half = Float64Array.from(ws.sig, (s) => (s < 0 ? -1 : s > 0 ? 1 : 0));
    const field = (fn) => Float64Array.from(this.d, fn);
    this.kT = field((d) => -(this.CSB / this.RC) * winFn(0, this.LT, 0.4)(d));
    this.kW = {}; for (const [k, w] of Object.entries(D.windows)) { const f = winFn(w.a, w.b); this.kW[k] = field((d) => w.amp * f(d)); }
    // check against the python design (formed_kappa_half on the same grid)
    const ref = D.formed_kappa_half; let err = 0;
    for (let i = ws.i0; i < n; i++) { const j = i - ws.i0; if (j >= ref.length) break; let k = this.kT[i]; for (const kk of Object.keys(this.kW)) k += this.kW[kk][i]; err = Math.max(err, Math.abs(k - ref[j])); }
    this.designErr = err;
    this.z0 = D.z0; this.y0 = this.arch.J.y0;
  }
  /** rotation of the working part (right knob + guide rod) about the drum axis */
  psiAt(t) { const K = TUR.psi, P = this.PHI; if (t <= K[0][0]) return 0; for (let i = 1; i < K.length; i++) if (t < K[i][0]) return P * lerp(K[i - 1][1], K[i][1], sm(ph(t, [K[i - 1][0], K[i][0]]))); return P * K[K.length - 1][1]; }
  /** index of the rotation segment at t (1..n-1), 0 before the first, n after the last */
  psiSeg(t) { const K = TUR.psi; if (t < K[0][0]) return 0; for (let i = 1; i < K.length; i++) if (t < K[i][0]) return i; return K.length; }
  /** full wire state at time t: kappa, theta (+ extra info for the instruments) */
  stateAt(t) {
    const ws = this.ws, n = ws.n, k = ws.kap, th = ws.th, info = {};
    k.fill(0); th.fill(0);
    // turret torque: while the rod presses the wire into the groove it tilts until it locks diagonally (TUR_TQ); bent in
    // that position, the whole arch keeps the 7 deg (no plier step). The tilted section stands higher: contact radius RCt.
    const gT = t >= BLOCK.turret[0] ? sm(ph(t, TUR.rodIn)) : 0; if (gT > 0) th.fill(TUR_TQ * D2R * gT);
    const RCt = this.RC + this.tiltLift() * gT;
    if (t >= BLOCK.turret[0]) {
      // --- turret: rod at +psi wraps half -1, at -psi half +1. Contact region = drum curvature; the part the rod has
      // rolled back over springs back to the residual curvature (SCHEMATIC factor); never-wrapped part stays straight.
      const psi = this.psiAt(t), hist = TUR.psi.map((k) => k[0]).filter((b) => b <= t).map((b) => this.psiAt(b));
      for (const h of [-1, 1]) {
        const wrap = (p) => Math.max(0, h < 0 ? p : -p), c = wrap(psi), m = Math.max(c, ...hist.map(wrap));
        if (m <= 1e-6) continue;
        const fc = c > 1e-6 ? winFn(0, RCt * c, 0.05) : () => 0, fm = winFn(0, this.RC * m, 0.4);
        for (let i = 0; i < n; i++) { if (!(this.half[i] === h || (h < 0 && this.half[i] === 0))) continue; const d = this.d[i], wc = fc(d); k[i] += -(1 / RCt) * wc - (this.CSB / this.RC) * fm(d) * (1 - wc); }
      }
    }
    // --- first-order windows
    for (const op of FO_OPS) {
      const p = sm(ph(t, [op.t0 + FO_PH.bend[0] * op.dur, op.t0 + FO_PH.bend[1] * op.dur])); if (p <= 0) continue;
      const kw = this.kW[op.win]; for (let i = 0; i < n; i++) if (this.half[i] === op.half) k[i] += p * kw[i];
    }
    // --- torque zones (theta, + = lingual crown torque)
    for (const op of TQ_OPS) {
      if (t < op.t0 + TQ_PH.twist[0] * op.dur) continue;
      const Z = ZONES[op.z], tw = sm(ph(t, [op.t0 + TQ_PH.twist[0] * op.dur, op.t0 + TQ_PH.twist[1] * op.dur])), rel = sm(ph(t, [op.t0 + TQ_PH.release[0] * op.dur, op.t0 + TQ_PH.release[1] * op.dur]));
      const dNow = Z.d * D2R * (tw * (1 + OVERTWIST) - rel * OVERTWIST);
      for (let i = 0; i < n; i++) { if (this.half[i] !== op.half) continue; const d = this.d[i]; if (d < Z.a) continue; th[i] += dNow * clamp01((d - Z.a) / (Z.b - Z.a)); }
    }
    return info;
  }
  /** radial rise of the wire centre when the section turns by TUR_TQ in the groove (lowest corner stays on the floor) */
  tiltLift() { const a = TUR_TQ * D2R; return (WIRE.d * Math.cos(a) + WIRE.w * Math.sin(a) - WIRE.d) / 2; }
  thetaFinal() { const keep = this.ws.th.slice(); this.stateAt(BLOCK.torque[1]); const out = this.ws.th.slice(); this.ws.th.set(keep); return out; }

  // =================================================================================================================
  //  TURRET (author STL v1): drum + shaft, left knob (holds), right knob + guide rod (rotate together)
  // =================================================================================================================
  async buildTurret() {
    const g = (await new GLTFLoader().loadAsync('/assets/instruments/ck-turret/turret.glb')).scene;
    const T = this.tur = new THREE.Group(); T.name = 'arch forming turret (author STL v1)'; this.scene.add(T); this.turParts = {};
    const right = new THREE.Group(); right.name = 'right knob + guide rod'; T.add(right); this.turRight = right;
    g.traverse((o) => {
      if (!o.isMesh) return; const name = o.name || o.parent?.name; const m = new THREE.Mesh(toCreasedNormals(o.geometry, 32 * D2R), name === 'drum' ? this.M.drum : name === 'rod' ? this.M.rod : this.M.knob);
      m.name = `turret ${name}`; m.castShadow = m.receiveShadow = true; this.turParts[name] = m; (name === 'handleR' || name === 'rod' ? right : T).add(m);
    });
    // wire plane -> turret: px -> +y, py -> -x, pz -> +z (proper), origin on the drum axis in the groove plane; the operator
    // sits on the -y side: the right knob (+x, carries the guide rod) is on the operator's right, the wire wraps toward them
    this.Mt = new THREE.Matrix4().makeBasis(v3(0, 1, 0), v3(-1, 0, 0), v3(0, 0, 1)).setPosition(XG, 0, 0);
  }
  /** turret pose + wire placement at time t: midpoint fixed at the top of the groove (under the rod), lowered in and
   *  lifted out radially while the rod is retracted along its own axis (assumption for STL v1, see README) */
  turretPose(t) {
    const T = TUR, psi = this.psiAt(t);
    const lift = 7 * (1 - sm(ph(t, T.seat))) + 34 * sm(ph(t, T.lift));
    const rodX = 10 * (1 - sm(ph(t, T.rodIn))) + 10 * sm(ph(t, T.rodOut));
    const M = new THREE.Matrix4().makeTranslation(0, 0, lift).multiply(this.Mt);
    return { psi, M, anchor: { i: this.ws.i0, x: 0, z: this.RC + this.tiltLift() * sm(ph(t, T.rodIn)), h: 0 }, lift, rodX };
  }

  // =================================================================================================================
  //  ARCH CARD (Bonwill-Hawley STYLE, fitted to the demo model: tools/design7.py) — printed texture on a plane
  // =================================================================================================================
  buildCard() {
    const C = this.D.card, x0 = -46, x1 = 46, zA = this.z0 + 12, zB = this.z0 - 66, cw = 2048, chh = Math.round(cw * (zA - zB) / (x1 - x0));
    const cv = document.createElement('canvas'); cv.width = cw; cv.height = chh; const x = cv.getContext('2d');
    const P = (X, Z) => [(X - x0) / (x1 - x0) * cw, (zA - Z) / (zA - zB) * chh], mm = cw / (x1 - x0);
    const gr = x.createLinearGradient(0, 0, 0, chh); gr.addColorStop(0, '#1d3357'); gr.addColorStop(1, '#14264a'); x.fillStyle = gr; x.fillRect(0, 0, cw, chh);
    x.strokeStyle = 'rgba(160,200,255,0.10)'; x.lineWidth = 1.5; for (let X = -45; X <= 45; X += 5) { x.beginPath(); x.moveTo(...P(X, zA)); x.lineTo(...P(X, zB)); x.stroke(); } for (let Z = Math.ceil(zB / 5) * 5; Z <= zA; Z += 5) { x.beginPath(); x.moveTo(...P(x0, Z)); x.lineTo(...P(x1, Z)); x.stroke(); }
    const line = this.cardLine = []; const zc = this.z0 + 0 + (C.zc - this.D.z0) * 0, Rr = C.R;
    // card geometry was fitted in design coordinates (midline wire at z0): centre zc absolute
    for (const sg of [1, -1]) { const pts = []; for (let u = 0; u <= 60; u += 0.25) { let q; if (u <= Rr * C.ang3) { const a = u / Rr; q = [Rr * Math.sin(a), C.zc + Rr * Math.cos(a)]; } else { const a3 = C.ang3, q3 = [Rr * Math.sin(a3), C.zc + Rr * Math.cos(a3)], d = C.line_dir; q = [q3[0] + (u - Rr * a3) * d[0], q3[1] + (u - Rr * a3) * d[1]]; } pts.push([sg * q[0], q[1]]); } line.push(pts); }
    // occlusal outlines of the demo dentition (crown silhouettes: convex hull of the top 4 mm of each tooth mesh)
    this.cardOutline = {};
    for (const k of TEETH) {
      const tm = this.arch.toothMesh(k, this.M.ghost); tm.updateMatrixWorld(true); const pa = tm.geometry.attributes.position, V = new THREE.Vector3(), pts = []; let ymax = -1e9;
      for (let i = 0; i < pa.count; i++) { V.fromBufferAttribute(pa, i).applyMatrix4(tm.matrix); pts.push([V.x, V.y, V.z]); ymax = Math.max(ymax, V.y); }
      const top = pts.filter((q) => q[1] > ymax - 4).map((q) => [q[0], q[2]]).sort((p1, p2) => p1[0] - p2[0] || p1[1] - p2[1]);
      const cr = (o, a2, b2) => (a2[0] - o[0]) * (b2[1] - o[1]) - (a2[1] - o[1]) * (b2[0] - o[0]), lo = [], hi = [];
      for (const q of top) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
      for (const q of top.slice().reverse()) { while (hi.length >= 2 && cr(hi[hi.length - 2], hi[hi.length - 1], q) <= 0) hi.pop(); hi.push(q); }
      const hull = lo.slice(0, -1).concat(hi.slice(0, -1)); this.cardOutline[k] = hull;
      x.fillStyle = 'rgba(160,200,255,0.07)'; x.strokeStyle = 'rgba(190,215,255,0.30)'; x.lineWidth = 2.5; x.beginPath(); hull.forEach((q, i) => (i ? x.lineTo(...P(q[0], q[1])) : x.moveTo(...P(q[0], q[1])))); x.closePath(); x.fill(); x.stroke();
    }
    x.strokeStyle = 'rgba(255,255,255,0.92)'; x.lineWidth = 4; for (const pts of line) { x.beginPath(); pts.forEach((p, i) => (i ? x.lineTo(...P(p[0], p[1])) : x.moveTo(...P(p[0], p[1])))); x.stroke(); }
    x.setLineDash([14, 12]); x.strokeStyle = 'rgba(255,255,255,0.45)'; x.lineWidth = 2.5; x.beginPath(); x.moveTo(...P(0, zA - 2)); x.lineTo(...P(0, zB + 4)); x.stroke(); x.setLineDash([]);
    // tooth position ticks + FDI labels (slot centres of the demo dentition projected on the card line)
    x.font = `700 ${Math.round(2.6 * mm)}px ${F}`; x.textAlign = 'center'; x.textBaseline = 'middle';
    for (const k of TEETH) {
      const s = this.arch.J.teeth[k].slot, sg = Math.sign(s[0]) || 1, pts = line[sg > 0 ? 0 : 1]; let best = pts[0], bd = 1e9; for (const p of pts) { const d = Math.hypot(p[0] - s[0], p[1] - s[2]); if (d < bd) { bd = d; best = p; } }
      const j = pts.indexOf(best), nb = pts[Math.min(pts.length - 1, j + 1)], pb = pts[Math.max(0, j - 1)], tx = nb[0] - pb[0], tz = nb[1] - pb[1], l = Math.hypot(tx, tz), nx = tz / l * sg, nz = -tx / l * sg;
      const o = (nx * best[0] + nz * (best[1] - C.zc)) > 0 ? 1 : -1;
      x.strokeStyle = 'rgba(255,255,255,0.75)'; x.lineWidth = 3; x.beginPath(); x.moveTo(...P(best[0] - o * nx * 1.2, best[1] - o * nz * 1.2)); x.lineTo(...P(best[0] + o * nx * 1.6, best[1] + o * nz * 1.6)); x.stroke();
      x.fillStyle = 'rgba(200,225,255,0.85)'; { const [u, w] = P(best[0] + o * nx * 4.6, best[1] + o * nz * 4.6); x.save(); x.translate(u, w); x.scale(-1, 1); x.fillText(k, 0, 0); x.restore(); }   // seen from above, screen right = -x
    }
        const sb = P(-27, this.z0 - 47), se = P(-17, this.z0 - 47); x.strokeStyle = '#fff'; x.lineWidth = 4; x.beginPath(); x.moveTo(...sb); x.lineTo(...se); x.moveTo(sb[0], sb[1] - 10); x.lineTo(sb[0], sb[1] + 10); x.moveTo(se[0], se[1] - 10); x.lineTo(se[0], se[1] + 10); x.stroke();
    x.font = `700 ${Math.round(2.0 * mm)}px ${F}`; x.fillStyle = 'rgba(220,235,255,0.8)'; x.save(); x.translate((sb[0] + se[0]) / 2, sb[1] - 1.8 * mm); x.scale(-1, 1); x.fillText('10 mm', 0, 0); x.restore();
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8; tex.repeat.set(1, -1); tex.offset.set(0, 1);   // box top face: canvas top = -z; flip z only so the card matches world x/z
    const geo = new THREE.BoxGeometry(x1 - x0, 0.3, zA - zB); const top = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85, metalness: 0 }), side = new THREE.MeshStandardMaterial({ color: '#0f1d38', roughness: 0.9 });
    const card = this.card = new THREE.Mesh(geo, [side, side, top, side, side, side]); card.name = 'arch card';
    card.position.set((x0 + x1) / 2, this.y0 - WIRE.w / 2 - 0.15 - 0.005, (zA + zB) / 2); card.receiveShadow = true; this.scene.add(card);
    this.cardTop = this.y0 - WIRE.w / 2 - 0.005;
  }

  // =================================================================================================================
  //  CLINIC: lower dentition 46-36, brackets 45-35, closed tubes 46/36, seated on the FORMED arch
  // =================================================================================================================
  buildClinic() {
    const A = this.arch, G = this.dent = new THREE.Group(); G.name = 'lower dentition'; this.scene.add(G);
    this.teeth = {}; this.app = {};
    // formed wire (final first-order shape) in the skull frame
    this.stateAt(BLOCK.first[1]); const S = this.ws.samples({ M: new THREE.Matrix4().makeTranslation(0, this.y0, 0), anchor: { i: this.ws.i0, x: 0, z: this.z0, h: 0 } });
    this.formedS = S;
    const at = (s) => frameAtS(S, s), proj = (p) => { let best = 0, bd = 1e9; for (const q of S) { const d = q.p.distanceToSquared(p); if (d < bd) { bd = d; best = q.s; } } return best; };
    this.formedCurve = { at: (s) => { const f = at(s); return { p: f.p, t: f.t, n: f.n0 }; }, project: proj, sMin: S[0].s, sMax: S[S.length - 1].s };
    for (const k of TEETH) {
      const mat = A.toothMaterial(k), m = A.toothMesh(k, mat); G.add(m); this.teeth[k] = { mesh: m, mat };
      const sg = (+k[0] === 4 ? -1 : 1), sig = sg * TEETH_SIGMA[+k[1] === 6 ? 46 : 40 + +k[1]], w = brW(k);
      const a = at(sig - w / 2), b = at(sig + w / 2), c = at(sig);
      const X = b.p.clone().sub(a.p).normalize(), Y = v3(0, 1, 0), Z = new THREE.Vector3().crossVectors(X, Y).normalize(); if (Z.dot(c.n0) < 0) Z.negate();
      const Xr = new THREE.Vector3().crossVectors(Y, Z).normalize();
      // slot floor through the wire at the bracket ends: floor offset = most lingual wire point within the bracket
      const mid = a.p.clone().add(b.p).multiplyScalar(0.5); let minN = 1e9; for (let s = sig - w / 2; s <= sig + w / 2 + 1e-6; s += 0.05) minN = Math.min(minN, at(s).p.clone().sub(mid).dot(Z));
      const o = mid.clone().addScaledVector(Z, minN), Mw = new THREE.Matrix4().makeBasis(Xr, Y, Z).setPosition(o);
      const ap = TUBES.includes(k) ? A.tube(k, this.M, m, Mw) : A.bracket(k, this.M, m, Mw);
      ap.matrixAutoUpdate = false; ap.matrix.copy(Mw); G.add(ap); this.app[k] = { g: ap, Mw, sigma: sig, sag: -minN };
    }
    this.bone = A.bone(this.M.bone, this.formedCurve); G.add(this.bone);
    G.visible = false;
  }

  // =================================================================================================================
  //  instruments
  // =================================================================================================================
  /** place a Tweed rig: origin p, rig axes X, Y, Z (orthonormal, right-handed) */
  rig(P, p, Y, Z, { splay = 0, back = 0, open = 0 } = {}) {
    let X = new THREE.Vector3().crossVectors(Y, Z).normalize(); let Zs = Z.clone();
    if (splay) { const X2 = X.clone().multiplyScalar(Math.cos(splay)).addScaledVector(Z, -Math.sin(splay)); Zs = X.clone().multiplyScalar(Math.sin(splay)).addScaledVector(Z, Math.cos(splay)); X = X2; }
    const o = p.clone().addScaledVector(Zs, -back);
    P.matrix.makeBasis(X, Y, Zs).setPosition(o); P.matrixWorldNeedsUpdate = true; P.setOpen(open); P.visible = true;
    return { X, Y, Z: Zs, o };
  }
  /** first-order plier for the active op at time t (null if none) */
  foOp(t) { return FO_OPS.find((o) => t >= o.t0 && t < o.t0 + o.dur) || null; }
  tqOp(t) { return TQ_OPS.find((o) => t >= o.t0 && t < o.t0 + o.dur) || null; }
  placeFO(op, S, t) {
    const w = this.D.windows[op.win], sg = op.half * w.a, f = frameAtS(S, sg), u = (t - op.t0) / op.dur;
    const ap = 1 - sm(u / FO_PH.approach[1]) + sm((u - FO_PH.retreat[0]) / (1 - FO_PH.retreat[0]));
    const open = 2 * this.pF.alpha * clamp01(1 - sm((u - FO_PH.approach[1]) / (FO_PH.close[1] - FO_PH.approach[1])) + sm((u - FO_PH.open[0]) / (FO_PH.open[1] - FO_PH.open[0])));
    const Y = f.en.clone().multiplyScalar(op.half), Z = f.eb.clone().negate();   // jaws on the mesial (held) side; the wire bends distal of the working edge
    return { ...this.rig(this.pF, f.p, Y, Z, { back: 6 * clamp01(ap), open }), f, s: sg };
  }
  placeTQ(op, S, t, { holdStays = false, splayH = SPLAY, splayT = SPLAY } = {}) {
    const Z = ZONES[op.z], u = (t - op.t0) / op.dur, h = op.half;
    const ap = 1 - sm(u / TQ_PH.approach[1]) + sm((u - TQ_PH.retreat[0]) / (1 - TQ_PH.retreat[0]));
    const open = 2 * this.pH.alpha * clamp01(1 - sm((u - TQ_PH.approach[1]) / (TQ_PH.close[1] - TQ_PH.approach[1])) + sm((u - TQ_PH.release[0]) / (TQ_PH.release[1] - TQ_PH.release[0])));
    const fh = frameAtS(S, h * Z.a), ft = frameAtS(S, h * Z.b);
    // TWIST plier keeps the overtwisted angle while its jaws open (the wire springs back alone)
    const tw = sm(ph(u, [TQ_PH.twist[0], TQ_PH.twist[1]])), rel = sm(ph(u, [TQ_PH.release[0], TQ_PH.release[1]]));
    const extra = Z.d * D2R * OVERTWIST * rel;          // wire sprang back by this much; the plier did not
    const ebT = ft.eb.clone().applyAxisAngle(ft.t, 0), enT = ft.en.clone();
    if (extra) { const q = new THREE.Quaternion().setFromAxisAngle(ft.t, 0); const R = new THREE.Matrix4().makeRotationAxis(ft.t, extra); ebT.copy(ft.eb.clone().multiplyScalar(Math.cos(extra)).addScaledVector(ft.en, -Math.sin(extra))); enT.copy(ft.en.clone().multiplyScalar(Math.cos(extra)).addScaledVector(ft.eb, Math.sin(extra))); }
    const back = 13 * clamp01(ap);
    const H1 = this.rig(this.pH, fh.p, fh.eb.clone().multiplyScalar(-h), fh.en.clone().negate(), { splay: splayH, back: holdStays ? 0 : back, open: holdStays ? 0 : open });
    const T1 = this.rig(this.pT, ft.p, ebT.clone().multiplyScalar(h), enT.clone().negate(), { splay: splayT, back, open });
    return { H1, T1, fh, ft, tw, rel, u };
  }

  // =================================================================================================================
  //  render
  // =================================================================================================================
  renderFrame(i) { this.renderTime(i / FPS); }
  renderTime(tIn) {
    const t = Math.min(Math.max(tIn, 0), DURATION - 1e-4), x = this.ctx; this._t = t; this.ov = []; this.labels = [];
    paintBackground(x, W, H);
    for (const p of [this.pF, this.pH, this.pT]) p.visible = false;
    this.tur.visible = false; this.card.visible = false; this.dent.visible = false; this.ghost.mesh.visible = false; this.wire.mesh.visible = true;
    this.M.wire.clippingPlanes = []; this.post = []; this._jawQA = null; this.exposure = 1.0;
    let cam;
    if (t < BLOCK.hook[1]) cam = this.renderHook(t);
    else if (t < BLOCK.turret[1]) cam = this.renderTurret(t);
    else if (t < BLOCK.base[1]) cam = this.renderBase(t);
    else if (t < BLOCK.first[1]) cam = this.renderFirst(t);
    else if (t < BLOCK.torque[1]) cam = this.renderTorque(t);
    else if (t < BLOCK.assess[1]) cam = this.renderAssess(t);
    else if (t < BLOCK.check[1]) cam = this.renderCheck(t);
    else cam = this.renderClinic(t);
    this.renderer.toneMappingExposure = this.exposure; this.renderer.render(this.scene, cam); this.camUsed = cam; this.renderer.toneMappingExposure = 1.0;
    x.drawImage(this.renderer.domElement, 0, 0, W, H);
    for (const f of this.post) f(x);
    const cuts = [BLOCK.turret[0], BLOCK.base[0], ...BASE.st.slice(1).map((q) => q[0]), BLOCK.first[0], BLOCK.torque[0], BLOCK.assess[0], TUR.form[0], AS.read[0], AS.sign[0], BLOCK.check[0], BLOCK.clinic[0], 1.5];
    const dip = Math.max(0, ...cuts.map((c) => win(t, c - 0.16, c + 0.16, 0.16, 0.16))); if (dip > 0.01) { x.save(); x.globalAlpha = dip; x.fillStyle = '#02060d'; x.fillRect(0, 0, W, H); x.restore(); }
    for (const f of this.ov) f(x, cam);
    this.typography(t);
    if (t < OUTRO_T0 + 0.9) drawTopCaption(x, 1 - smooth((t - OUTRO_T0) / 0.9), W);
    if (t >= OUTRO_T0) {
      const u = t - OUTRO_T0; drawOutro(x, u); const a = smooth((u - 1.2) / 0.45);
      if (a > 0.01) { x.save(); x.globalAlpha = a; x.fillStyle = '#ffffff'; x.font = `600 40px ${F}`; x.textAlign = 'center'; x.textBaseline = 'middle'; if ('letterSpacing' in x) x.letterSpacing = '16px'; x.fillText('WIRE LAB', W / 2 + 8, H * 0.455 + 118 + 92 + 86); x.restore(); }
    }
    return this.out;
  }
  look(pos, tg, up = v3(0, 1, 0), fov = 30) { const c = this.cam; c.fov = fov; c.position.copy(pos); c.up.copy(up); c.lookAt(tg); c.updateProjectionMatrix(); c.updateMatrixWorld(); return c; }
  ortho(dir, tg, half, up, c = this.ocam) { c.left = -half * W / H; c.right = half * W / H; c.top = half; c.bottom = -half; c.position.copy(tg).addScaledVector(dir, 400); c.up.copy(up); c.lookAt(tg); c.near = 1; c.far = 1200; c.updateProjectionMatrix(); c.updateMatrixWorld(); return c; }
  cardSamples(lift = 0) { return this.ws.samples({ M: new THREE.Matrix4().makeTranslation(0, this.y0 + lift, 0), anchor: { i: this.ws.i0, x: 0, z: this.z0, h: 0 } }); }

  // ---------------- HOOK ----------------
  renderHook(t) {
    if (t < 1.5) {                                   // the straight wire (0.019 x 0.025 in), end section toward the camera
      this.ws.kap.fill(0); this.ws.th.fill(0);
      const M = new THREE.Matrix4().makeTranslation(0, 300, 0).multiply(new THREE.Matrix4().makeRotationY(0.5));
      const S = this.ws.samples({ M }); this.wire.update(S); this.S = S;
      const e = S[S.length - 1].p, u = t / 1.5;
      return this.look(e.clone().add(v3(9 - 3 * u, 3.2 + 0.8 * u, 7 + 2 * u)), e.clone().add(v3(-10, -1.2, -6)), v3(0, 1, 0), 34);
    }
    return this.renderCheck(BLOCK.check[1] - 0.6, { hook: true, u: (t - 1.5) / 1.5 });
  }

  // ---------------- TURRET ----------------
  renderTurret(t) {
    if (t >= TUR.form[0]) return this.renderForm(t);
    this.tur.visible = true; this.stateAt(t); const P = this.turretPose(t);
    this.turRight.rotation.x = P.psi; this.turParts.rod.position.x = P.rodX; this.turRight.updateMatrixWorld(true);
    const S = this.ws.samples({ M: P.M, anchor: P.anchor }); this.wire.update(S); this.S = S; this.turP = P;
    // camera: close on the groove (section inset), then wider so both halves are seen wrapping, wide for the lift-out
    const K = TUR.psi, wide = sm(ph(t, [TUR.rodIn[1], K[0][0] + 0.4])), out = sm(ph(t, [TUR.rodOut[0], TUR.lift[1]]));
    // rotations: oblique view ALONG the drum axis from above the left knob, so the groove plane (and the wrap) is seen open
    const D0 = v3(-30, -64, 36), D1 = v3(-0.72, -0.12, 0.68).multiplyScalar(150), dirC = D0.clone().lerp(D1, wide).add(v3(0, 0, 40 * out));
    const tg = v3(lerp(-3.5, -5, wide), lerp(2, -1, wide), lerp(8.5, -14, wide)).add(v3(0, 0, 14 * out));
    const cam = this.look(tg.clone().add(dirC), tg, v3(0, 0, 1).lerp(v3(0, 0.28, 1), wide).normalize(), lerp(32, 36, wide));
    for (const h of [-1, 1]) { const c = Math.max(0, h < 0 ? P.psi : -P.psi); if (c > 0.02) { const L = this.RC * c, pts = S.filter((q) => Math.sign(q.s) === h && Math.abs(q.s) <= L).map((q) => { const r = v3(0, q.p.y, q.p.z).normalize(); return q.p.clone().addScaledVector(r, 0.9); });
      this.ov.push((x, cc) => { x.save(); x.strokeStyle = INK.blue; x.lineWidth = 6; x.lineCap = 'round'; x.shadowColor = INK.blue; x.shadowBlur = 10; x.beginPath(); pts.forEach((p, i) => { const q = project(cc, p, W, H); i ? x.lineTo(q.x, q.y) : x.moveTo(q.x, q.y); }); x.stroke(); x.restore(); }); } }
    // circular rotation arrows around the turret axis while the working part turns (direction of each turn)
    for (let i = 1; i < K.length; i++) { const dir = Math.sign(K[i][1] - K[i - 1][1]), a = win(t, K[i - 1][0], K[i][0], 0.12, 0.12); if (dir && a > 0.01) this.ov.push((x, c) => this.axisArrow(x, c, 9, 13.5, P.psi, dir, a)); }
    // plan view of the groove plane (same wire state): wrap, contact, released (springing back) part
    const pa = win(t, TUR.groove[1] - 0.15, TUR.lift[0] + 0.3, 0.3, 0.25); if (pa > 0.01) this.ov.push((x) => this.turretPlan(x, S, P, t, pa));
    const mid = S[this.ws.i0].p.clone();
    this.ov.push((x, c) => this.tag(x, c, mid.clone().add(v3(0, 0, 4.2)), 'CENTRE FIXED', INK.blue, win(t, TUR.rodIn[1] - 0.1, TUR.rodOut[0], 0.2, 0.2)));
    const ga = win(t, TUR.groove[0] + 0.25, TUR.groove[1], 0.3, 0.25); if (ga > 0.01) this.ov.push((x) => this.groovePanel(x, ga));
    return cam;
  }
  turretPlan(x, S, P, t, a) {
    const cx = W / 2, top = 1000, sc = 7.6, pw = 900, phh = 470, cy0 = top + 150, X = (y) => cx - y * sc, Y = (z) => cy0 - z * sc;
    x.save(); x.globalAlpha = a; x.fillStyle = 'rgba(4,10,24,0.86)'; x.strokeStyle = 'rgba(120,180,255,0.30)'; x.lineWidth = 2; x.beginPath(); x.roundRect(cx - pw / 2, top, pw, phh, 22); x.fill(); x.stroke();
    x.save(); x.beginPath(); x.roundRect(cx - pw / 2, top, pw, phh, 22); x.clip();
    const rD = ROD.R - ROD.r; x.fillStyle = 'rgba(150,158,170,0.55)'; x.beginPath(); x.arc(cx, cy0, rD * sc, 0, 7); x.fill();
    x.strokeStyle = 'rgba(255,255,255,0.35)'; x.setLineDash([5, 6]); x.lineWidth = 1.5; x.beginPath(); x.arc(cx, cy0, GROOVE.floorR * sc, 0, 7); x.stroke(); x.setLineDash([]);
    const ry = -ROD.R * Math.sin(P.psi), rz = ROD.R * Math.cos(P.psi); x.fillStyle = P.rodX > 0.5 ? 'rgba(220,226,232,0.25)' : 'rgba(232,236,240,0.95)'; x.beginPath(); x.arc(X(ry), Y(rz - P.lift), ROD.r * sc, 0, 7); x.fill();
    // wire: silver; contact with the drum blue; part released by the rolled-back rod white
    const psi = P.psi, hist = TUR.psi.map((k) => k[0]).filter((b) => b <= t).map((b) => this.psiAt(b));
    x.lineCap = 'round'; x.lineJoin = 'round'; x.strokeStyle = 'rgba(150,158,170,0.95)'; x.lineWidth = 5; x.beginPath(); S.forEach((q, i) => (i ? x.lineTo(X(q.p.y), Y(q.p.z - P.lift)) : x.moveTo(X(q.p.y), Y(q.p.z - P.lift)))); x.stroke();
    let relQ = null;
    for (const h of [-1, 1]) { const wr = (p) => Math.max(0, h < 0 ? p : -p), c = wr(psi), m = Math.max(c, ...hist.map(wr)); const band = (lo, hi, col, lw) => { const pts = S.filter((q) => Math.sign(q.s) === h && Math.abs(q.s) >= lo && Math.abs(q.s) <= hi); if (pts.length < 2) return null; x.strokeStyle = col; x.lineWidth = lw; x.beginPath(); pts.forEach((q, i) => (i ? x.lineTo(X(q.p.y), Y(q.p.z - P.lift)) : x.moveTo(X(q.p.y), Y(q.p.z - P.lift)))); x.stroke(); return pts; };
      if (c > 0.02) band(0, this.RC * c, INK.blue, 8);
      if (m - c > 0.15 && TUR.psi.some((k) => t > k[0]) && t < TUR.rodOut[0]) { x.shadowColor = '#ffffff'; x.shadowBlur = 12; const pts = band(this.RC * c, this.RC * m, '#ffffff', 7); x.shadowBlur = 0; if (pts && m > c + 0.3) relQ = pts[Math.floor(pts.length / 2)]; } }
    const q0 = S[this.ws.i0]; x.fillStyle = INK.blue; x.beginPath(); x.arc(X(q0.p.y), Y(q0.p.z - P.lift), 8, 0, 7); x.fill();
    x.restore();
    x.textAlign = 'center'; if ('letterSpacing' in x) x.letterSpacing = '2px'; x.font = `700 21px ${F}`; x.fillStyle = 'rgba(235,242,255,0.8)'; x.fillText('GROOVE PLANE · PLAN VIEW OF THE SAME WIRE', cx, top + 36);
    x.font = `800 21px ${F}`; x.textAlign = 'left'; x.fillStyle = INK.blue; x.fillText('● CENTRE   ━ ON THE DRUM', cx - pw / 2 + 28, top + phh - 26); x.fillStyle = '#ffffff'; x.fillText('━ RELEASED: ELASTIC RECOVERY', cx + 30, top + phh - 26);
    x.restore();
  }
  /** form check after the turret: plan view of the released arch over the card line (reference form), measured */
  renderForm(t) {
    this.stateAt(t); const P = this.turretPose(TUR.lift[1]);
    const S = this.ws.samples({ M: P.M, anchor: P.anchor }); this.wire.update(S); this.S = S;
    const C = this.D.card, toW = (X, Z) => v3(X, 0, Z - this.D.z0 + this.RC).applyMatrix4(P.M);
    if (!this._form) {   // measured: signed distance of the wire from the card line (+ = outside), end headings
      const line = this.cardLine.map((pts) => pts.map(([X, Z]) => toW(X, Z))), zc = toW(0, C.zc);
      let dMin = 1e9, dMax = -1e9; const ends = [];
      for (const q of S) { if (Math.abs(q.s) < 3) continue; const pts = line[q.p.y > 0 ? 0 : 1]; let bd = 1e9, bq = null; for (const c of pts) { const d = c.distanceTo(q.p); if (d < bd) { bd = d; bq = c; } } const sg = q.p.distanceTo(zc) >= bq.distanceTo(zc) ? 1 : -1; dMin = Math.min(dMin, sg * bd); dMax = Math.max(dMax, sg * bd); }
      for (const q of [S[0], S[S.length - 1]]) ends.push(Math.atan2(Math.abs(q.t.y), Math.abs(q.t.z)) / D2R);
      this._form = { line, dMin, dMax, ends };
    }
    const F0 = this._form, a = win(t, TUR.form[0] + 0.15, BLOCK.turret[1] + 0.3, 0.35, 0.2);
    this.ov.push((x, c) => {
      x.save(); x.globalAlpha = a * 0.75; x.strokeStyle = '#ffffff'; x.lineWidth = 4; x.setLineDash([16, 12]);
      for (const pts of F0.line) { x.beginPath(); pts.forEach((p, i) => { const q = project(c, p, W, H); i ? x.lineTo(q.x, q.y) : x.moveTo(q.x, q.y); }); x.stroke(); } x.setLineDash([]); x.restore();
      const L = project(c, F0.line[0][110], W, H); x.save(); x.globalAlpha = a; x.font = `800 24px ${F}`; x.fillStyle = 'rgba(235,242,255,0.85)'; x.textAlign = 'center'; if ('letterSpacing' in x) x.letterSpacing = '2px'; x.fillText('CARD LINE', L.x, L.y + 44); x.restore();
      x.save(); x.globalAlpha = a; x.fillStyle = 'rgba(4,10,24,0.82)'; x.beginPath(); x.roundRect(150, 1300, W - 300, 200, 22); x.fill();
      x.textAlign = 'center'; x.font = `800 40px ${F}`; x.fillStyle = INK.blue; x.fillText(`WIRE vs CARD LINE  ${F0.dMin >= 0 ? '+' : ''}${F0.dMin.toFixed(1)} … +${F0.dMax.toFixed(1)} mm`, W / 2, 1380);
      x.font = `700 24px ${F}`; x.fillStyle = 'rgba(235,242,255,0.8)'; if ('letterSpacing' in x) x.letterSpacing = '2px'; x.fillText(`ENDS ${Math.abs(F0.ends[0]).toFixed(0)}° · ${Math.abs(F0.ends[1]).toFixed(0)}° FROM THE MIDLINE · SYMMETRIC`, W / 2, 1440);
      x.fillText('MEASURED ON THE 3D WIRE · SPRINGBACK SCHEMATIC', W / 2, 1476); x.restore();
    });
    const tg = toW(0, this.D.z0 - 26);
    return this.ortho(v3(-1, 0, 0), tg, 64, v3(0, 0, 1));
  }
  /** enlarged section through the groove at the midpoint (plane containing the drum axis), from the STL meshes */
  groovePanel(x, a) {
    if (!this._groove) {
      const o = v3(XG, 0, this.RC), sl = (mesh) => { const T = worldTris(mesh), v = T.v, tr = T.tris, seg = [];
        for (let q = 0; q < tr.length; q += 3) { const ids = [tr[q], tr[q + 1], tr[q + 2]], ys = ids.map((j) => v[3 * j + 1]), pts = [];
          for (let e = 0; e < 3; e++) { const i1 = ids[e], i2 = ids[(e + 1) % 3], d1 = ys[e], d2 = ys[(e + 1) % 3]; if ((d1 > 0) !== (d2 > 0)) { const u = d1 / (d1 - d2); pts.push([v[3 * i1] + u * (v[3 * i2] - v[3 * i1]) - o.x, v[3 * i1 + 2] + u * (v[3 * i2 + 2] - v[3 * i1 + 2]) - o.z]); } }
          if (pts.length === 2 && pts[0][1] > -1.6 && pts[1][1] > -1.6 && pts[0][1] < 4 && pts[1][1] < 4) seg.push(pts); }
        return seg; };
      const rotSave = this.turRight.rotation.x, rodSave = this.turParts.rod.position.x; this.turRight.rotation.x = 0; this.turParts.rod.position.x = 0; this.turRight.updateMatrixWorld(true);
      this._groove = { drum: sl(this.turParts.drum), rod: sl(this.turParts.rod), o };
      this.turRight.rotation.x = rotSave; this.turParts.rod.position.x = rodSave; this.turRight.updateMatrixWorld(true);
    }
    const G = this._groove, cx = W / 2, cy = 1225, sc = 300, pw = 900, phh = 560;
    const P = (p) => [cx + p[0] * sc, cy - p[1] * sc];
    x.save(); x.globalAlpha = a; x.fillStyle = 'rgba(4,10,24,0.88)'; x.strokeStyle = 'rgba(120,180,255,0.32)'; x.lineWidth = 2; x.beginPath(); x.roundRect(cx - pw / 2, cy - phh / 2, pw, phh, 22); x.fill(); x.stroke();
    x.save(); x.beginPath(); x.roundRect(cx - pw / 2, cy - phh / 2, pw, phh, 22); x.clip();
    const draw = (segs, col, lw) => { x.strokeStyle = col; x.lineWidth = lw; x.beginPath(); for (const [p, q] of segs) { x.moveTo(...P(p)); x.lineTo(...P(q)); } x.stroke(); };
    draw(G.drum, 'rgba(214,220,228,0.95)', 3); { const rx = this.turParts.rod.position.x; draw(G.rod.map(([p, q]) => [[p[0] + rx, p[1]], [q[0] + rx, q[1]]]), 'rgba(238,241,244,0.75)', 2.5); }
    // wire section = ring of the 3D wire mesh at the midpoint (axial = world x, radial = world z)
    const m = measuredTorque(this.wire, 0); x.fillStyle = 'rgba(214,220,228,0.95)'; x.strokeStyle = '#fff'; x.lineWidth = 2.5; x.beginPath();
    m.ring.forEach((p, i) => { const [u, w] = P([p.x - G.o.x, p.z - G.o.z]); i ? x.lineTo(u, w) : x.moveTo(u, w); }); x.closePath(); x.fill(); x.stroke();
    x.restore();
    // dimension: groove width (measured on the STL) and wire size
    const gw = GROOVE.width; x.strokeStyle = INK.blue; x.lineWidth = 3; x.beginPath(); x.moveTo(...P([-gw / 2, -0.38])); x.lineTo(...P([-gw / 2, -0.6])); x.moveTo(...P([gw / 2, -0.38])); x.lineTo(...P([gw / 2, -0.6])); x.moveTo(...P([-gw / 2, -0.52])); x.lineTo(...P([gw / 2, -0.52])); x.stroke();
    x.textAlign = 'center'; x.fillStyle = INK.blue; x.font = `800 30px ${F}`; x.fillText('0.022″ GROOVE', cx, cy + 0.52 * sc + 62);
    x.fillStyle = 'rgba(235,242,255,0.8)'; x.font = `700 22px ${F}`; if ('letterSpacing' in x) x.letterSpacing = '2px';
    x.fillText('SECTION THROUGH THE GROOVE · AUTHOR STL', cx, cy - phh / 2 + 40);
    const gT = sm(ph(this._t, TUR.rodIn)), tl = Math.abs(m.deg);
    x.textAlign = 'left'; x.fillText('WIRE 0.019 × 0.025″', cx + 0.55 * sc, cy + 0.05 * sc);
    x.fillStyle = gT > 0.5 ? INK.blue : 'rgba(235,242,255,0.8)'; x.fillText(gT > 0.02 ? `SECTION TILTS · ${SG(tl, 1)}` : 'BEFORE THE ROD · 0°', cx + 0.55 * sc, cy + 0.05 * sc + 34);
    if (gT > 0.5) { const yT = cy - phh / 2 - 70; x.textAlign = 'center'; x.fillStyle = 'rgba(4,10,24,0.9)'; x.beginPath(); x.roundRect(cx - 330, yT - 40, 660, 82, 16); x.fill(); x.fillStyle = INK.blue; x.font = `800 30px ${F}`; x.fillText('BASE TORQUE — TARGET −7°', cx, yT - 2); x.fillStyle = 'rgba(235,242,255,0.65)'; x.font = `700 17px ${F}`; x.fillText('DEMONSTRATION TARGET · INSTRUMENT NOT CALIBRATED', cx, yT + 28); }
    x.restore();
  }
  /** amber circular arrow around the drum axis (X) at axial position ax, radius r; dir +1 = wrap direction */
  axisArrow(x, cam, ax, r, psi, dir, a) {
    const pts = [], a0 = -psi + dir * 0.2, sweep = -dir * 1.6;
    for (let i = 0; i <= 40; i++) { const q = a0 + sweep * i / 40; pts.push(project(cam, v3(ax, r * Math.sin(q), r * Math.cos(q)), W, H)); }
    x.save(); x.globalAlpha = a; x.strokeStyle = INK.amber; x.lineWidth = 9; x.lineCap = 'round'; x.shadowColor = INK.amber; x.shadowBlur = 14;
    x.beginPath(); pts.slice(0, -3).forEach((p, i) => (i ? x.lineTo(p.x, p.y) : x.moveTo(p.x, p.y))); x.stroke();
    const e = pts[pts.length - 1], b = pts[pts.length - 5], ang = Math.atan2(e.y - b.y, e.x - b.x); x.fillStyle = INK.amber; x.beginPath(); x.moveTo(e.x + 8 * Math.cos(ang), e.y + 8 * Math.sin(ang)); x.lineTo(e.x - 30 * Math.cos(ang - 0.5), e.y - 30 * Math.sin(ang - 0.5)); x.lineTo(e.x - 30 * Math.cos(ang + 0.5), e.y - 30 * Math.sin(ang + 0.5)); x.fill(); x.restore();
  }

  // ---------------- FIRST ORDER on the card ----------------
  /** lift of a torqued wire resting on its corners on the card (mm) */
  rest(deg) { const a = deg * D2R; return (WIRE.w / 2) * Math.cos(a) + (WIRE.d / 2) * Math.sin(a) - WIRE.w / 2 + 0.002; }
  renderFirst(t) {
    this.card.visible = true; this.stateAt(t);
    const op = this.foOp(t); let lift = this.rest(7);
    if (op) { const u = (t - op.t0) / op.dur; lift += LIFT_FO * (sm((u - FO_PH.approach[1] + 0.06) / 0.08) - sm((u - FO_PH.open[1]) / 0.08)); }
    const drop = (LIFT_TQ - this.rest(7)) * (1 - sm(ph(t, FO_IN)));
    const S = this.cardSamples(lift + drop); this.wire.update(S); this.S = S;
    let pl = null;
    if (op) {
      const u = (t - op.t0) / op.dur;
      pl = this.placeFO(op, S, t); this.foPl = pl;
      const w = this.D.windows[op.win], bendA = win(u, FO_PH.bend[0] - 0.02, FO_PH.bend[1] + 0.05, 0.05, 0.08);
      if (bendA > 0.01) this.ov.push((x, c) => this.bendArrow(x, c, pl.f, op, w, bendA));
      this.ov.push((x, c) => this.gripMark(x, c, pl.f.p, win(u, FO_PH.approach[1] - 0.06, FO_PH.open[1], 0.06, 0.06)));
      // loupe: top view centred on the wire at the working edge of the jaw; deformation zone distal of it stays free
      const f = pl.f, tf = f.t.clone().setY(0).normalize(), upv = v3(0, 1, 0).cross(tf).normalize().multiplyScalar(op.half);
      const cen = f.p.clone().addScaledVector(tf, op.half * 1.4), lc = this.ortho(v3(0, 1, 0), cen, 8.5, upv, this.ocam2);
      const la = win(u, 0.02, 0.98, 0.08, 0.08); if (la > 0.01) { const G0 = this.foGhost(op, lift); this.ghost.update(G0); this.ghost.mesh.visible = true; const L = this.foLoupe(op); L.ghost = G0.filter((q) => q.p.distanceTo(cen) < 9).map((q) => q.p.clone()); this.post.push((x) => this.loupe(x, lc, la, { op, u, f, L })); }
    }
    // camera: STABLE orthographic occlusal view of the whole arch (incisors up), the same for every step
    return this.ortho(v3(0, 1, 0), v3(0, this.y0, this.z0 - 38.3), 75, v3(0, 0, 1));
  }
  /** initial shape of the op (ghost) at the current lift; cached per op */
  foGhost(op, lift) { const keep = this.ws.clone(); this.stateAt(op.t0 + 0.001); const G = this.cardSamples(lift); this.ws.copy(keep); return G; }
  /** loupe geometry of an op (scratch state): grip point, held part, free point before / after (force direction) */
  foLoupe(op) {
    if (!this._foL) this._foL = new Map(); if (this._foL.has(op)) return this._foL.get(op);
    const keep = this.ws.clone(), w = this.D.windows[op.win], sg = op.half * w.a, s2 = op.half * (w.a + 2.6);
    this.stateAt(op.t0 + 0.001); const S0 = this.cardSamples(this.rest(7)), p0 = frameAtS(S0, s2).p.clone(), g = frameAtS(S0, sg);
    this.stateAt(op.t0 + op.dur - 0.001); const S1 = this.cardSamples(this.rest(7)), p1 = frameAtS(S1, s2).p.clone(); this.ws.copy(keep);
    const held = []; for (let d = 0; d <= 3.2; d += 0.2) held.push(frameAtS(S0, sg - op.half * d).p.clone());
    const L = { grip: g.p.clone(), held, p0, p1, dir: p1.clone().sub(p0).setY(0).normalize() }; this._foL.set(op, L); return L;
  }
  loupe(x, cam, a, { op, u, L }) {
    const R = this.renderer, pm = Object.values(this.pF.mat), keep = pm.map((m) => [m.transparent, m.opacity, m.depthWrite]);
    pm.forEach((m) => { m.transparent = true; m.opacity = 0.3; m.depthWrite = false; m.needsUpdate = true; });   // jaws drawn see-through: the wire under them stays visible
    R.render(this.scene, cam); pm.forEach((m, i) => { [m.transparent, m.opacity, m.depthWrite] = keep[i]; m.needsUpdate = true; });
    const cx = W / 2, cy = 1322, r = 268, k = 2 * r / W;
    const Q = (p) => { const q = project(cam, p, W, H); return [cx - r + q.x * k, cy - r + (q.y - (H - W) / 2) * k]; };
    x.save(); x.globalAlpha = a; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fillStyle = '#0a1630'; x.fill(); x.save(); x.clip();
    x.drawImage(R.domElement, 0, (H - W) / 2, W, W, cx - r, cy - r, 2 * r, 2 * r);
    // initial shape (dashed), held part (under the jaw) + grip point at the working edge
    // initial shape: translucent blue band (same wire before this step)
    if (L.ghost && L.ghost.length > 1) { x.strokeStyle = 'rgba(80,165,255,0.38)'; x.lineWidth = 20; x.lineCap = 'round'; x.beginPath(); L.ghost.forEach((p, i) => { const [X, Y] = Q(p); i ? x.lineTo(X, Y) : x.moveTo(X, Y); }); x.stroke(); }
    const tagL = (X0, Y0, s, col) => { const dx0 = X0 - cx, dy0 = Y0 - cy, dd = Math.hypot(dx0, dy0), lim = r - 140, X = dd > lim ? cx + dx0 / dd * lim : X0, Y = dd > lim ? cy + dy0 / dd * lim : Y0; x.save(); x.font = `800 19px ${F}`; if ('letterSpacing' in x) x.letterSpacing = '2px'; const w2 = x.measureText(s).width + 22; x.fillStyle = 'rgba(6,14,30,0.88)'; x.beginPath(); x.roundRect(X - w2 / 2, Y - 16, w2, 32, 9); x.fill(); x.fillStyle = col; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(s, X, Y + 1); x.restore(); };
    const ph2 = (p0, p1) => (u >= p0 && u < p1);
    if (u >= FO_PH.close[0]) { x.strokeStyle = INK.blue; x.lineWidth = 7; x.lineCap = 'round'; x.globalAlpha = a * 0.9; x.beginPath(); L.held.forEach((p, i) => { const [X, Y] = Q(p); i ? x.lineTo(X, Y) : x.moveTo(X, Y); }); x.stroke(); x.globalAlpha = a; }
    { const [X, Y] = Q(L.grip); x.strokeStyle = '#ffffff'; x.lineWidth = 3; x.beginPath(); x.arc(X, Y, 15, 0, 7); x.stroke(); x.fillStyle = '#ffffff'; x.beginPath(); x.arc(X, Y, 4, 0, 7); x.fill();
      if (u >= FO_PH.approach[1] - 0.06) tagL(X, Y - 46, 'GRIP · JAW EDGE', '#ffffff');
      if (u >= FO_PH.close[0]) { const [X2, Y2] = Q(L.held[L.held.length - 1]); tagL(X2, Y2 + 44, 'FIXED (IN THE JAWS)', INK.blue); } }
    // force direction on the free part while the jaw closes and bends
    if (u >= FO_PH.close[0] && u < FO_PH.open[0]) { const [X, Y] = Q(L.p0), [X2, Y2] = Q(L.p0.clone().addScaledVector(L.dir, 1.6)), an = Math.atan2(Y2 - Y, X2 - X);
      x.strokeStyle = INK.amber; x.fillStyle = INK.amber; x.lineWidth = 7; x.shadowColor = INK.amber; x.shadowBlur = 10; x.beginPath(); x.moveTo(X, Y); x.lineTo(X2 - 14 * Math.cos(an), Y2 - 14 * Math.sin(an)); x.stroke();
      x.beginPath(); x.moveTo(X2 + 6 * Math.cos(an), Y2 + 6 * Math.sin(an)); x.lineTo(X2 - 24 * Math.cos(an - 0.5), Y2 - 24 * Math.sin(an - 0.5)); x.lineTo(X2 - 24 * Math.cos(an + 0.5), Y2 - 24 * Math.sin(an + 0.5)); x.fill(); x.shadowBlur = 0;
      tagL(X2 + 40 * Math.cos(an), Y2 + 40 * Math.sin(an), 'FREE PART', INK.amber); }
    if (u >= FO_PH.open[0] && L.ghost && L.ghost.length) { const [X, Y] = Q(L.ghost[L.ghost.length - 1]); tagL(Math.min(Math.max(X, cx - r + 90), cx + r - 90), Math.min(Math.max(Y, cy - r + 60), cy + r - 90), 'BLUE = BEFORE', 'rgba(140,195,255,1)'); }
    x.restore();
    x.strokeStyle = 'rgba(120,180,255,0.75)'; x.lineWidth = 4; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.stroke();
    x.textAlign = 'center'; if ('letterSpacing' in x) x.letterSpacing = '3px';
    const st = u < FO_PH.close[0] ? '1 · INITIAL SHAPE' : u < FO_PH.bend[0] ? '2 · JAWS CLOSE AT THE GRIP POINT' : u < FO_PH.open[0] ? '3 · FREE PART MOVES · BEND FORMS' : '4 · JAWS OPEN · RESULT vs BLUE';
    x.fillStyle = 'rgba(235,242,255,0.9)'; x.font = `800 22px ${F}`; x.fillText('GRIP DETAIL · TOP VIEW · JAWS SEE-THROUGH', cx, cy - r - 16);
    x.fillStyle = 'rgba(6,14,30,0.85)'; x.font = `800 21px ${F}`; const sw = x.measureText(st).width + 30; x.beginPath(); x.roundRect(cx - sw / 2, cy + r - 52, sw, 38, 10); x.fill(); x.fillStyle = INK.blue; x.fillText(st, cx, cy + r - 26);
    x.restore();
  }
  bendArrow(x, cam, f, op, w, a) {
    const c = project(cam, f.p, W, H), sign = Math.sign(w.amp) * op.half, r = 70;
    const e = project(cam, f.p.clone().add(f.t.clone().multiplyScalar(op.half * 4)), W, H), a0 = Math.atan2(e.y - c.y, e.x - c.x), sweep = -sign * 1.2;
    x.save(); x.globalAlpha = a; x.strokeStyle = INK.amber; x.lineWidth = 8; x.lineCap = 'round'; x.shadowColor = INK.amber; x.shadowBlur = 12; x.beginPath();
    for (let i = 0; i <= 30; i++) { const q = a0 + sweep * i / 30; const px = c.x + r * Math.cos(q), py = c.y + r * Math.sin(q); i ? x.lineTo(px, py) : x.moveTo(px, py); } x.stroke();
    const q = a0 + sweep, ex = c.x + r * Math.cos(q), ey = c.y + r * Math.sin(q), tang = q + Math.sign(sweep) * Math.PI / 2; x.fillStyle = INK.amber; x.beginPath(); x.moveTo(ex + 10 * Math.cos(tang), ey + 10 * Math.sin(tang)); x.lineTo(ex - 26 * Math.cos(tang - 0.5), ey - 26 * Math.sin(tang - 0.5)); x.lineTo(ex - 26 * Math.cos(tang + 0.5), ey - 26 * Math.sin(tang + 0.5)); x.fill(); x.restore();
  }
  gripMark(x, cam, p, a) { if (a <= 0.01) return; const c = project(cam, p, W, H); x.save(); x.globalAlpha = a; x.strokeStyle = INK.blue; x.lineWidth = 4; x.setLineDash([8, 7]); x.beginPath(); x.arc(c.x, c.y, 34, 0, 7); x.stroke(); x.restore(); }

  // ---------------- PROGRESSIVE TORQUE (two Tweed pliers, in the air above the card) ----------------
  renderTorque(t) {
    this.stateAt(t); const inA = t >= BLOCK.torque[0] ? sm(ph(t, TQ_IN)) : 1;
    this.card.visible = t >= BLOCK.torque[0] && t < TQ_IN[1]; const S = this.cardSamples(this.rest(7) + (LIFT_TQ - this.rest(7)) * inA); this.wire.update(S); this.S = S;
    const op = this.tqOp(t); let tg, pos, up = v3(0, 1, 0);
    if (op) {
      const pl = this.placeTQ(op, S, t); this.tqPl = pl;
      const mid = pl.fh.p.clone().lerp(pl.ft.p, 0.5), lab = pl.fh.n0.clone().setY(0).normalize(), along = pl.fh.t.clone().multiplyScalar(op.half);
      tg = mid.clone().addScaledVector(lab, 5.0);
      pos = tg.clone().addScaledVector(v3(0, 1, 0), 118).addScaledVector(lab, -40).addScaledVector(along, -12); up = lab.clone().negate();
      const twA = win(pl.u, TQ_PH.twist[0] - 0.03, TQ_PH.release[1], 0.05, 0.08);
      if (twA > 0.01) this.ov.push((x, c) => this.twistArrow(x, c, pl.ft, op.half, twA, pl.tw));
      this.ov.push((x, c) => this.tag(x, c, pl.H1.o.clone().addScaledVector(pl.H1.Z, -9), 'HOLD', '#ffffff', win(pl.u, 0.2, 0.95, 0.06, 0.08)));
      this.ov.push((x, c) => this.tag(x, c, pl.T1.o.clone().addScaledVector(pl.T1.Z, -9), 'TWIST', INK.amber, win(pl.u, 0.2, 0.95, 0.06, 0.08)));
    } else if (t >= TQ_DIST[0]) {
      tg = v3(0, this.y0 + LIFT_TQ, this.z0 - 24); pos = tg.clone().add(v3(0, 150, -40)); up = v3(0, 0, 1);
      this.ov.push((x) => this.thetaChart(x, win(t, TQ_DIST[0], TQ_DIST[1] + 0.3, 0.3, 0.2)));
    } else { const f = frameAtS(S, -1.0); tg = f.p.clone().addScaledVector(f.n0, 6); pos = tg.clone().add(v3(-30, 90, 40)); }
    return this.look(pos, tg, up, 30);
  }
  // ---------------- BASE TORQUE: measure -> correct (zone A ops, top view) -> measure ----------------
  renderBase(t) {
    const st = BASE.st.find((q) => t < q[1]) || BASE.st[BASE.st.length - 1], [a0, a1, k, h] = st; this._st = st;
    const al = win(t, a0, a1 + 0.3, 0.25, 0.2), cam = this.renderAxial({ t, tState: a0, h, d: TEETH_SIGMA[k], mode: 'check7', win: [a0, a1], a: al });
    const S = this.S, sg = h * TEETH_SIGMA[k]; this.ov.push((x) => this.miniMap(x, S, sg, al)); return cam;
    return this.renderTorque(t);
  }
  // ---------------- PRACTICAL TORQUE ASSESSMENT: replay of the canine +5 step with the pliers themselves ----------------
  /** small top view of the whole arch (same wire samples) with the measuring point */
  miniMap(x, S, sg, a) {
    if (a <= 0.01) return; const xs = S.map((q) => q.p.x), zs = S.map((q) => q.p.z), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
    const bx = 770, by = 440, bw = 250, bh = 200, k = Math.min((bw - 40) / (x1 - x0), (bh - 50) / (z1 - z0)), cx = bx + bw / 2, P = (p) => [cx + (p.x - (x0 + x1) / 2) * k, by + 30 + (z1 - p.z) * k];
    x.save(); x.globalAlpha = a; x.fillStyle = 'rgba(4,10,24,0.85)'; x.strokeStyle = 'rgba(120,180,255,0.3)'; x.lineWidth = 2; x.beginPath(); x.roundRect(bx, by, bw, bh, 16); x.fill(); x.stroke();
    x.strokeStyle = 'rgba(214,220,228,0.9)'; x.lineWidth = 4; x.beginPath(); S.forEach((q, i) => { if (i % 4) return; const [u, v] = P(q.p); i ? x.lineTo(u, v) : x.moveTo(u, v); }); x.stroke();
    const f = frameAtS(S, sg), [u, v] = P(f.p); x.fillStyle = INK.blue; x.shadowColor = INK.blue; x.shadowBlur = 12; x.beginPath(); x.arc(u, v, 11, 0, 7); x.fill(); x.shadowBlur = 0;
    x.fillStyle = 'rgba(235,242,255,0.8)'; x.font = `700 17px ${F}`; x.textAlign = 'center'; if ('letterSpacing' in x) x.letterSpacing = '2px'; x.fillText('SECTION HERE', cx, by + bh - 12); x.restore();
  }
  renderAssess(t) {
    const op = TQ_OPS[MEAS.op], u = measU(t), Z = ZONES[op.z], h = op.half, A = AS;
    if (t >= A.read[0]) return this.renderRead(t);
    const tS = op.t0 + u * op.dur; this.stateAt(tS); const S = this.cardSamples(LIFT_TQ); this.wire.update(S); this.S = S;
    const pl = this.placeTQ(op, S, tS, { holdStays: t >= A.release[0], splayH: 0, splayT: 2 * SPLAY }); this.tqPl = pl; if (u >= 0.999) this.pT.visible = false;
    if (!this._reads) this.makeReads();
    if (t >= A.zoom[0]) return this.renderAxial({ t, tState: tS, h, op, u, mode: 'measure', a: win(t, A.zoom[0], A.read[0] + 0.2, 0.3, 0.15), tqOpt: { holdStays: t >= A.release[0], splayH: 0, splayT: 2 * SPLAY } });
    const mid = pl.fh.p.clone().lerp(pl.ft.p, 0.5), lab = pl.fh.n0.clone().setY(0).normalize(), along = pl.fh.t.clone().multiplyScalar(h);
    const z = sm(ph(t, [A.zoom[0] - 0.3, A.zoom[0] + 0.5]));
    const tg = mid.clone().addScaledVector(lab, lerp(9, 0.6, z)).add(v3(0, lerp(0, 0.2, z), 0));
    const pos = tg.clone().addScaledVector(v3(0, 1, 0), lerp(190, 15, z)).addScaledVector(lab, lerp(-60, 11, z)).addScaledVector(along, lerp(-20, 8, z));
    const cam = this.look(pos, tg, z > 0.5 ? v3(0, 1, 0) : lab.clone().negate(), lerp(30, 28, z));
    const twA = win(pl.u, TQ_PH.twist[0] - 0.03, TQ_PH.release[1], 0.05, 0.08);
    if (twA > 0.01 && z < 0.5) this.ov.push((x, c) => this.twistArrow(x, c, pl.ft, h, twA, pl.tw));
    this.ov.push((x, c) => this.tag(x, c, pl.H1.o.clone().addScaledVector(pl.H1.Z, -9), 'HOLD', '#ffffff', (1 - z) * win(pl.u, 0.12, 1.2, 0.06, 0.08)));
    if (pl.u < 0.999) this.ov.push((x, c) => this.tag(x, c, pl.T1.o.clone().addScaledVector(pl.T1.Z, -9), 'TWIST', INK.amber, (1 - z) * win(pl.u, 0.12, 0.95, 0.06, 0.08)));
    if (z > 0.5) {   // flat 0.025 in faces: direction before the twist (dashed) vs now (blue), on the free section
      const sF = h * (Z.b + this.pT.faceW + 0.6), f = frameAtS(S, sF); if (!this._face0) { const keep = this.ws.clone(); this.stateAt(op.t0 + 0.25 * op.dur); this._face0 = frameAtS(this.cardSamples(LIFT_TQ), sF).en.clone(); this.ws.copy(keep); }
      const fa = win(t, A.zoom[0] + 0.3, A.release[1] + 0.3, 0.3, 0.2), e0 = this._face0, e1 = f.en.clone();
      this.ov.push((x, c) => { x.save(); x.globalAlpha = fa; for (const [e, col, dash] of [[e0, 'rgba(255,255,255,0.9)', [10, 8]], [e1, INK.blue, []]]) { const A1 = project(c, f.p.clone().addScaledVector(e, -1.6), W, H), B1 = project(c, f.p.clone().addScaledVector(e, 1.6), W, H); x.strokeStyle = col; x.lineWidth = 5; x.setLineDash(dash); x.beginPath(); x.moveTo(A1.x, A1.y); x.lineTo(B1.x, B1.y); x.stroke(); } x.restore(); });
    }
    return cam;
  }
  makeReads() { const o = TQ_OPS[MEAS.op], sM = o.half * (ZONES[o.z].b + this.pT.faceW + 0.45); this._reads = { init: this.readAt(o.t0 + 0.3 * o.dur, sM), res: this.readAt(o.t0 + 0.92 * o.dur, sM) }; }
  /** view ALONG the wire (orthographic) with the HOLD plier: handle contours (measured on the plier model) or the laser
   *  torque-indicator marks 5/10/15 deg on the HOLD beak. Only the local section of the wire is drawn (clipped). */
  renderHandle(t, op, S, pl, mode) {
    const h = op.half, Z = ZONES[op.z], cutD = Z.b + this.pT.faceW + 0.45, i = S.reduce((bi, q, j) => (Math.abs(q.s - h * cutD) < Math.abs(S[bi].s - h * cutD) ? j : bi), 0), f = S[i];
    const nK = f.t.clone().multiplyScalar(-h); this.M.wire.clippingPlanes = [new THREE.Plane(nK, -nK.dot(f.p) + 0.004), new THREE.Plane(nK.clone().negate(), nK.dot(f.p) + 1.2)];
    const m = measuredTorque(this.wire, f.s), c3 = m.c, ang = (p) => { const r = p.clone().sub(c3); return Math.atan2(r.dot(f.b0), r.dot(f.n0)) / D2R; };
    // plier axis (held segment, = the wire before this twist) and handle contour tangents from the wire centre
    const Zp = v3().setFromMatrixColumn(this.pH.matrix, 2).normalize().negate(), axis = Math.atan2(Zp.dot(f.b0), Zp.dot(f.n0)) / D2R;
    if (!this._hdl) { this.pH.updateMatrixWorld(true); let best = null; for (const L of [this.pH.upper, this.pH.lower]) { const v = []; L.traverse((o) => { if (!o.isMesh) return; const pa = o.geometry.attributes.position, V = v3(); for (let j = 0; j < pa.count; j += 2) { V.fromBufferAttribute(pa, j).applyMatrix4(o.matrixWorld); if (V.distanceTo(c3) > 45) v.push(ang(V) - axis); } });
        const mean = v.reduce((p, q) => p + q, 0) / v.length; if (mean > 0) best = { inner: Math.min(...v), outer: Math.max(...v) }; } this._hdl = best; }
    const Hd = this._hdl, R = this._reads, ind = mode === 'indicator';
    const cam = ind ? this.ortho(f.t.clone().multiplyScalar(h), c3.clone().addScaledVector(f.n0, 0.9), 2.4, f.n0.clone()) : this.ortho(f.t.clone().multiplyScalar(h), c3.clone().addScaledVector(f.n0, 31), 90, f.n0.clone());
    this.exposure = 0.8; const a = win(t, AS.handle[0], AS.handle[1], 0.25, 0.2);
    this.ov.push((x, cam2) => {
      const ray = (deg, r0, r1, col, lw, dash = []) => { const d = v3().addScaledVector(f.n0, Math.cos(deg * D2R)).addScaledVector(f.b0, Math.sin(deg * D2R)); const A1 = project(cam2, c3.clone().addScaledVector(d, r0), W, H), B1 = project(cam2, c3.clone().addScaledVector(d, r1), W, H); x.strokeStyle = col; x.lineWidth = lw; x.setLineDash(dash); x.beginPath(); x.moveTo(A1.x, A1.y); x.lineTo(B1.x, B1.y); x.stroke(); x.setLineDash([]); return B1; };
      const lab = (B, s2, col, dx = 0, dy = 0, px = 24) => { x.font = `800 ${px}px ${F}`; x.fillStyle = col; x.textAlign = 'center'; x.textBaseline = 'middle'; if ('letterSpacing' in x) x.letterSpacing = '2px'; x.fillText(s2, B.x + dx, B.y + dy); };
      x.save(); x.globalAlpha = a;
      const T = (s2, y, col, px = 30, w = 800) => { x.fillStyle = col; x.font = `${w} ${px}px ${F}`; x.textAlign = 'center'; x.textBaseline = 'alphabetic'; if ('letterSpacing' in x) x.letterSpacing = '2px'; x.fillText(s2, W / 2, y); };
      if (!ind) {
        const Lr = 118, lp = (deg, r) => project(cam2, c3.clone().addScaledVector(f.n0, r * Math.cos(deg * D2R)).addScaledVector(f.b0, r * Math.sin(deg * D2R)), W, H);
        ray(0, 0, Lr, INK.blue, 3, [14, 10]); lab(lp(0, 52), 'ARCH PLANE 0°', INK.blue, -120, 0, 22);
        ray(axis, 0, Lr, '#ffffff', 4, [10, 8]); lab(lp(axis, 72), 'INITIAL', '#ffffff', -84, 0, 22);
        // handle contours of the HOLD plier: visual guides only (not calibrated on this model: no angle written)
        if (Hd) { ray(axis + Hd.inner, 0, Lr, 'rgba(255,154,60,0.7)', 2.5, [6, 6]); lab(lp(axis + Hd.inner, 50), 'INNER CONTOUR', INK.amber, 92, 0, 18); ray(axis + Hd.outer, 0, Lr, 'rgba(255,154,60,0.7)', 2.5, [6, 6]); lab(lp(axis + Hd.outer, 46), 'OUTER CONTOUR', INK.amber, -96, 0, 18); }
        ray(m.deg, 0, Lr, INK.blue, 6); lab(lp(m.deg, 40), 'FREE PART (WIRE FACE)', INK.blue, 150, 0, 20);
        // calibrated scale, zero on the arch plane: labels only at 0 / 7 / 12 / 20
        { const Rs = 66; x.strokeStyle = 'rgba(255,255,255,0.85)'; x.lineWidth = 3; x.beginPath(); for (let g = -3; g <= 24; g += 0.5) { const q = lp(g, Rs); g === -3 ? x.moveTo(q.x, q.y) : x.lineTo(q.x, q.y); } x.stroke();
          for (let g = -3; g <= 24; g++) { const big = [0, 7, 12, 20].includes(g), A1 = lp(g, Rs), B1 = lp(g, Rs * (big ? 0.95 : 0.98)); x.lineWidth = big ? 4 : 1.5; x.beginPath(); x.moveTo(A1.x, A1.y); x.lineTo(B1.x, B1.y); x.stroke(); if (big) lab(lp(g, Rs * 1.05), `${g}°`, g === 0 ? INK.blue : g === 20 ? ZCOL[20] : g === 12 ? ZCOL[12] : '#ffffff', 0, 0, 26); } }
        x.fillStyle = 'rgba(4,10,24,0.84)'; x.beginPath(); x.roundRect(110, 1350, W - 220, 210, 22); x.fill();
        T('HANDLE CONTOURS = VISUAL GUIDE ONLY', 1402, 'rgba(235,242,255,0.85)', 24, 700);
        T(`${R.init.toFixed(0)}°  →  ${R.res.toFixed(0)}°  (+${(R.res - R.init).toFixed(0)}°)`, 1468, INK.blue, 48);
        T('READ ON ONE ZERO PLANE · CALIBRATED SCALE', 1525, 'rgba(235,242,255,0.85)', 24, 800);
      } else {
        // laser marks on the HOLD beak face: 0 (jaw face) and 5, 10, 15 deg only (no other factory marks are drawn)
        for (const g of [0, 5, 10, 15]) { const B = ray(axis + g, 0.85, 1.9, 'rgba(12,16,22,0.95)', g ? 5 : 6); ray(axis + g, 0.85, 1.9, 'rgba(255,255,255,0.4)', 1.5); lab(B, g ? `${g}°` : '0', '#ffffff', 0, -26, 30); }
        x.fillStyle = 'rgba(206,212,220,0.97)'; x.strokeStyle = '#ffffff'; x.lineWidth = 2.5; x.beginPath(); m.ring.forEach((p, j) => { const q = project(cam2, p, W, H); j ? x.lineTo(q.x, q.y) : x.moveTo(q.x, q.y); }); x.closePath(); x.fill(); x.stroke();
        ray(m.deg, -0.2, 2.1, INK.blue, 5); ray(axis, -0.2, 2.1, '#ffffff', 3, [8, 7]);
        const add = R.res - R.init;
        x.fillStyle = 'rgba(4,10,24,0.84)'; x.beginPath(); x.roundRect(110, 1350, W - 220, 210, 22); x.fill();
        T('TORQUE INDICATOR · LASER MARKS 5° · 10° · 15°', 1402, 'rgba(235,242,255,0.85)', 24, 700);
        T(`FREE PART ON THE 5° MARK · +${add.toFixed(1)}°`, 1462, INK.blue, 40);
        T(`${R.init.toFixed(0)}° + ${add.toFixed(0)}° = ${R.res.toFixed(0)}° · 20° HAS NO MARK`, 1520, 'rgba(235,242,255,0.85)', 24, 700);
      }
      x.restore();
    });
    return cam;
  }

  /** HOW TO READ (V6): reading plier closed flat on the finished wire, orthographic view along the wire. The scale is
   *  FIXED TO THE PLIER: 0 = its central axis (midway between the handles), two-sided -20..+20. The arch plane falls on
   *  the mark = the torque of the wire (author's sign: lingual crown negative). Handle edges = approximate guides only
   *  (measured on this model, not calibrated). Then: positive vs negative torque on two sections of a lower tooth. */
  renderRead(t) {
    const sgn = t >= AS.sign[0], r = sgn ? READ[READ.length - 1] : (READ.find((q) => t < q[1]) || READ[READ.length - 1]), [r0, r1, k, tgt] = r, h = -1;
    this.stateAt(BLOCK.torque[1] - 1e-3); const S = this.cardSamples(LIFT_TQ); this.wire.update(S); this.S = S; this.pT.visible = false; this.pF && (this.pF.visible = false);
    const sg = h * TEETH_SIGMA[k], f0 = frameAtS(S, sg), cl = sgn ? 1 : sm(ph(t, [r0 + 0.02, r0 + 0.35]));
    this.rig(this.pH, f0.p, f0.eb.clone().multiplyScalar(h), f0.en.clone().negate(), { splay: 0, back: 4 * (1 - cl), open: 2 * this.pH.alpha * (1 - cl) }); this.pH.updateMatrixWorld(true);
    const cutD = TEETH_SIGMA[k] + this.pH.faceW + 0.45, i = S.reduce((bi, q, j) => (Math.abs(q.s - h * cutD) < Math.abs(S[bi].s - h * cutD) ? j : bi), 0), f = S[i];
    const nK = f.t.clone().multiplyScalar(-h); this.M.wire.clippingPlanes = [new THREE.Plane(nK, -nK.dot(f.p) + 0.004), new THREE.Plane(nK.clone().negate(), nK.dot(f.p) + 1.2)];
    const m = measuredTorque(this.wire, f.s), c3 = m.c, ang = (p) => { const q = p.clone().sub(c3); return Math.atan2(q.dot(f.b0), q.dot(f.n0)) / D2R; };
    const Zp = v3().setFromMatrixColumn(this.pH.matrix, 2).normalize().negate(), axis = Math.atan2(Zp.dot(f.b0), Zp.dot(f.n0)) / D2R;
    if (cl > 0.999) this._jawQA = { jaw: +axis.toFixed(3), wire: +m.deg.toFixed(3), mode: `read${tgt}` };
    if (!this._hdlR) { const res = []; for (const L of [this.pH.upper, this.pH.lower]) { const v = []; L.traverse((o) => { if (!o.isMesh) return; const pa = o.geometry.attributes.position, V = v3(); for (let j = 0; j < pa.count; j += 2) { V.fromBufferAttribute(pa, j).applyMatrix4(o.matrixWorld); if (V.distanceTo(c3) > 45) v.push(ang(V) - axis); } });
        if (v.length) { const mean = v.reduce((p, q) => p + q, 0) / v.length; res.push(mean > 0 ? { inner: Math.min(...v), outer: Math.max(...v) } : { inner: -Math.max(...v), outer: -Math.min(...v) }); } }
      this._hdlR = res.length ? { inner: res.reduce((p, q) => p + q.inner, 0) / res.length, outer: res.reduce((p, q) => p + q.outer, 0) / res.length } : null; }
    const Hd = this._hdlR, cam = this.ortho(f.t.clone().multiplyScalar(h), c3.clone().addScaledVector(Zp, 40), 118, Zp.clone()); this.exposure = 0.8;
    const a = win(t, AS.read[0], BLOCK.assess[1] + 0.3, 0.25, 0.2), col = tgt ? ZCOL[tgt] : '#ffffff';
    this.ov.push((x, cam2) => {
      const dir = (deg) => v3().addScaledVector(f.n0, Math.cos(deg * D2R)).addScaledVector(f.b0, Math.sin(deg * D2R)), lp = (deg, rr) => project(cam2, c3.clone().addScaledVector(dir(deg), rr), W, H);
      const ray = (deg, r0_, r1_, c, lw, dash = []) => { const A1 = lp(deg, r0_), B1 = lp(deg, r1_); x.strokeStyle = c; x.lineWidth = lw; x.setLineDash(dash); x.beginPath(); x.moveTo(A1.x, A1.y); x.lineTo(B1.x, B1.y); x.stroke(); x.setLineDash([]); };
      const lab = (B, s2, c, dx = 0, dy = 0, px = 24) => { x.font = `800 ${px}px ${F}`; x.fillStyle = c; x.textAlign = 'center'; x.textBaseline = 'middle'; if ('letterSpacing' in x) x.letterSpacing = '2px'; x.fillText(s2, B.x + dx, B.y + dy); };
      const T = (s2, y, c, px = 30, w = 800) => { x.fillStyle = c; x.font = `${w} ${px}px ${F}`; x.textAlign = 'center'; x.textBaseline = 'alphabetic'; if ('letterSpacing' in x) x.letterSpacing = '2px'; x.fillText(s2, W / 2, y); };
      x.save(); x.globalAlpha = a; const Lr = 118, Rs = 66;
      // handle edges (both sides, symmetric): approximate guides, no number
      if (Hd) for (const sgn2 of [-1, 1]) for (const e of [Hd.inner, Hd.outer]) ray(axis + sgn2 * e, 0, Lr, 'rgba(255,154,60,0.55)', 2, [6, 6]);
      // central axis of the plier = 0
      ray(axis, 0, Lr, '#ffffff', 4, [10, 8]);
      // two-sided scale fixed to the plier, all lines from the grip point (wire centre)
      x.strokeStyle = 'rgba(255,255,255,0.85)'; x.lineWidth = 3; x.beginPath(); for (let g = -23; g <= 23; g += 0.5) { const q = lp(axis + g, Rs); g === -23 ? x.moveTo(q.x, q.y) : x.lineTo(q.x, q.y); } x.stroke();
      for (let g = -23; g <= 23; g++) { const big = [0, 7, 12, 20].includes(Math.abs(g)), A1 = lp(axis + g, Rs), B1 = lp(axis + g, Rs * (big ? 0.94 : 0.98)); x.strokeStyle = 'rgba(255,255,255,0.85)'; x.lineWidth = big ? 4 : 1.5; x.beginPath(); x.moveTo(A1.x, A1.y); x.lineTo(B1.x, B1.y); x.stroke();
        if (big) { const hit = tgt && g === -tgt; lab(lp(axis + g, Rs * 1.07), SL(g), hit ? col : g === 0 ? '#ffffff' : 'rgba(235,242,255,0.75)', 0, 0, hit ? 30 : 22); } }
      lab(lp(axis, Rs * 1.2), 'CENTRAL AXIS', '#ffffff', 0, 0, 20);
      if (Hd) lab(lp(axis - Hd.outer - 4, Rs * 0.72), 'HANDLE EDGES ≈ GUIDES', INK.amber, -40, 0, 17);
      if (tgt) { // the arch plane (reference of the arch, not of the plier) lands on the mark
        const k2 = sm(ph(t, [r0 + 0.3, r0 + 0.6])); x.globalAlpha = a * k2; ray(0, 0, Lr, col, 6); lab(lp(0, Rs * 0.8), 'ARCH PLANE', col, 100, 0, 22);
        x.strokeStyle = col; x.lineWidth = 3; x.beginPath(); for (let g = 0; g <= 1.001; g += 0.05) { const q = lp(axis * (1 - g), Rs * 0.45); g ? x.lineTo(q.x, q.y) : x.moveTo(q.x, q.y); } x.stroke(); x.globalAlpha = a; }
      x.fillStyle = 'rgba(4,10,24,0.86)'; x.beginPath(); x.roundRect(110, 1350, W - 220, 210, 22); x.fill();
      if (!tgt) { T('0° = CENTRAL AXIS OF THE PLIER', 1420, '#ffffff', 40); T('MIDWAY BETWEEN THE HANDLES · BOTH SIDES SYMMETRIC', 1478, 'rgba(235,242,255,0.85)', 22, 700); T('JAWS CLOSED FLAT ON THE WIRE · NO TWIST · NO SLIP', 1525, 'rgba(235,242,255,0.6)', 20, 700); }
      else { const zn = { 7: 'INCISORS', 12: 'CANINES + 1ST PREMOLARS', 20: '2ND PREMOLARS + MOLARS' }[tgt];
        T(`ARCH PLANE ON ${SG(axis, 1)}`, 1428, col, 48); T(`${zn} · ${k} · TARGET ${SL(-tgt)}`, 1488, 'rgba(235,242,255,0.85)', 22, 700); T('HANDLE EDGES APPROXIMATE · READ THE ANGLE SCALE', 1530, 'rgba(235,242,255,0.6)', 18, 700); }
      x.restore();
      if (sgn) { const sa = win(t, AS.sign[0], BLOCK.assess[1] + 0.4, 0.3, 0.25); x.save(); x.globalAlpha = 0.93 * sa; x.fillStyle = '#050b18'; x.fillRect(0, 0, W, H); x.restore(); this.signPanel(x, sa, ph(t, [AS.sign[0] + 0.15, BLOCK.assess[1] - 0.2])); }
    });
    return cam;
  }
  /** POSITIVE vs NEGATIVE torque: the same lower-tooth section (45, clinic geometry), labial to the right, occlusal up.
   *  Arrows and arc = moment ON THE TOOTH. Positive: labial crown / lingual root (clockwise here); negative: lingual
   *  crown / labial root (counter-clockwise here). The sign is anatomical, not a screen side. */
  signPanel(x, a, u) {
    if (a <= 0.01) return; const C = this.secSlices('45').C, pts = C.tooth.flat(), y0 = Math.min(...pts.map((p) => p[1])), y1 = Math.max(...pts.map((p) => p[1])), z0 = Math.min(...pts.map((p) => p[0])), z1 = Math.max(...pts.map((p) => p[0]));
    const sc = 560 / (y1 - y0), zc = (z0 + z1) / 2, yc = (y0 + y1) / 2, pa = sm(ph(u, [0.1, 0.5]));
    const T2 = (s2, X, Yy, c, px = 20, w = 800) => { x.font = `${w} ${px}px ${F}`; x.fillStyle = c; x.textAlign = 'center'; x.textBaseline = 'alphabetic'; if ('letterSpacing' in x) x.letterSpacing = '2px'; x.fillText(s2, X, Yy); };
    x.save(); x.globalAlpha = a;
    for (const [cx, pos] of [[285, true], [795, false]]) {
      const cy = 1030, P = (p) => [cx + (p[0] - zc) * sc, cy - (p[1] - yc) * sc], hl = !pos, col = pos ? '#ffffff' : INK.blue;
      x.fillStyle = 'rgba(4,10,24,0.9)'; x.strokeStyle = hl ? 'rgba(74,163,255,0.85)' : 'rgba(120,180,255,0.3)'; x.lineWidth = hl ? 4 : 2; x.beginPath(); x.roundRect(cx - 235, 560, 470, 900, 24); x.fill(); x.stroke();
      T2(pos ? 'POSITIVE TORQUE (+)' : 'NEGATIVE TORQUE (\u2212)', cx, 612, col, 28); T2(pos ? 'LABIAL CROWN · LINGUAL ROOT' : 'LINGUAL CROWN · LABIAL ROOT', cx, 650, 'rgba(235,242,255,0.8)', 18, 700);
      const draw = (segs, c, lw) => { x.strokeStyle = c; x.lineWidth = lw; x.beginPath(); for (const [p, q] of segs) { const A1 = P(p), B1 = P(q); x.moveTo(A1[0], A1[1]); x.lineTo(B1[0], B1[1]); } x.stroke(); };
      draw(C.tooth, 'rgba(245,238,225,0.9)', 2.5); draw(C.base, 'rgba(180,186,195,0.9)', 2); draw(C.body, 'rgba(225,230,236,0.95)', 2.5);
      const d = pos ? 1 : -1, yT = y1 - 0.12 * (y1 - y0), yR = y0 + 0.22 * (y1 - y0), mid = (yy) => { const q = pts.filter((p) => Math.abs(p[1] - yy) < 0.5); return q.length ? q.reduce((s2, p) => s2 + p[0], 0) / q.length : zc; };
      x.globalAlpha = a * pa;
      const arrow = (yy, dd, s2) => { const [X, Yy] = P([mid(yy), yy]); x.strokeStyle = INK.amber; x.lineWidth = 6; x.beginPath(); x.moveTo(X - dd * 34, Yy); x.lineTo(X + dd * 34, Yy); x.stroke(); x.fillStyle = INK.amber; x.beginPath(); x.moveTo(X + dd * 50, Yy); x.lineTo(X + dd * 28, Yy - 12); x.lineTo(X + dd * 28, Yy + 12); x.fill(); T2(s2, X, Yy - 22, INK.amber, 16); };
      arrow(yT, d, d > 0 ? 'CROWN → LABIAL' : 'CROWN → LINGUAL'); arrow(yR, -d, d > 0 ? 'ROOT → LINGUAL' : 'ROOT → LABIAL');
      // moment on the tooth: clockwise (positive) / counter-clockwise (negative) on this screen orientation
      const [mx, my] = P([zc, yc + 0.08 * (y1 - y0)]), Rm = 92, a0 = pos ? -2.6 : -0.55, a1 = pos ? a0 + 4.0 : a0 - 4.0;
      x.strokeStyle = INK.amber; x.lineWidth = 7; x.lineCap = 'round'; x.beginPath(); x.arc(mx, my, Rm, a0, a1, !pos); x.stroke();
      const ex = mx + Rm * Math.cos(a1), ey = my + Rm * Math.sin(a1), tg = a1 + (pos ? Math.PI / 2 : -Math.PI / 2); x.fillStyle = INK.amber; x.beginPath(); x.moveTo(ex + 14 * Math.cos(tg), ey + 14 * Math.sin(tg)); x.lineTo(ex - 24 * Math.cos(tg - 0.5), ey - 24 * Math.sin(tg - 0.5)); x.lineTo(ex - 24 * Math.cos(tg + 0.5), ey - 24 * Math.sin(tg + 0.5)); x.fill();
      x.globalAlpha = a;
      x.fillStyle = 'rgba(255,255,255,0.65)'; x.font = `700 17px ${F}`; x.textAlign = 'left'; x.fillText('\u2190 LINGUAL', cx - 220, 1438); x.textAlign = 'right'; x.fillText('LABIAL \u2192', cx + 220, 1438); x.textAlign = 'center'; x.fillText('OCCLUSAL \u2191', cx, 690);
    }
    T2('MOMENT ON THE TOOTH · THIS EPISODE: NEGATIVE (\u2212)', W / 2, 1505, INK.blue, 24); T2('OTHER HALF: PLIERS MIRRORED · SAME ANATOMICAL DIRECTION', W / 2, 1545, 'rgba(235,242,255,0.8)', 19, 700);
    x.restore();
  }
  /** a reading taken on a scratch copy of the wire (deterministic, frame-order independent) */
  readAt(tState, s) { const keep = this.ws.clone(); this.stateAt(tState); this.ghost.update(this.cardSamples(LIFT_TQ)); const m = measuredTorque(this.ghost, s).deg; this.ws.copy(keep); return m; }
  /** orthographic view ALONG the local wire axis at a cut just distal of the measuring jaws; protractor with 0 on the arch plane */
  renderAxial({ t, tState, h, d = null, op = null, u = 0, mode, a = 1, win: wnd = null, tqOpt = {} }) {
    this.stateAt(tState); const S = this.cardSamples(LIFT_TQ); this.wire.update(S); this.S = S;
    let jaw = null, plier = null, jawClosed = false;
    if (op) { const pl = this.placeTQ(op, S, op.t0 + u * op.dur, tqOpt); if (u >= 0.999) this.pT.visible = false; plier = this.pT; jawClosed = u >= TQ_PH.close[1] - 0.02 && u < TQ_PH.release[0]; d = ZONES[op.z].b;
}
    else { // measuring plier closed flat on the wire (no load)
      const wd = wnd, f = frameAtS(S, h * d), k = win(t, wd[0] + 0.1, wd[1] + 0.4, 0.35, 0.3);
      this.rig(this.pT, f.p, f.eb.clone().multiplyScalar(h), f.en.clone().negate(), { splay: SPLAY, back: 9 * (1 - k), open: 2 * this.pT.alpha * (1 - sm((k - 0.4) / 0.6)) }); plier = this.pT; jawClosed = k > 0.999; }
    const cutD = d + this.pT.faceW + 0.45, i = S.reduce((bi, q, j) => (Math.abs(q.s - h * cutD) < Math.abs(S[bi].s - h * cutD) ? j : bi), 0), f = S[i];
    const nK = f.t.clone().multiplyScalar(-h), pl1 = new THREE.Plane(nK, -nK.dot(f.p) + 0.004), pl2 = new THREE.Plane(nK.clone().negate(), nK.dot(f.p) + 1.2);
    this.M.wire.clippingPlanes = [pl1, pl2];
    const Y = v3().setFromMatrixColumn(plier.matrix, 1).normalize(); if (Y.dot(f.b0) < 0) Y.negate();
    jaw = Math.atan2(-Y.dot(f.n0), Y.dot(f.b0)) / D2R;
    const m = measuredTorque(this.wire, f.s);
    if (jawClosed) this._jawQA = { jaw: +jaw.toFixed(3), wire: +m.deg.toFixed(3), mode };
    // readings (scratch wire): INITIAL before the twist, RESIDUAL after release; base: before / after the correction
    if (!this._reads) this.makeReads();
    const cam = this.ortho(f.t.clone().multiplyScalar(h), f.p.clone().addScaledVector(f.n0, -0.75), 4.2, f.b0.clone()); this.exposure = 0.62;
    this.ov.push((x, c) => this.protractor(x, c, f, m, jaw, { mode, u, a, jawClosed }));
    return cam;
  }
  protractor(x, cam, f, m, jaw, { mode, u, a, jawClosed }) {
    if (a <= 0.01) return; const c3 = m.c, Rw = 1.75, P = (deg, r) => { const q = (180 + deg) * D2R; return project(cam, c3.clone().addScaledVector(f.n0, r * Math.cos(q)).addScaledVector(f.b0, r * Math.sin(q)), W, H); };
    const line = (deg, col, lw, dash = []) => { const A = P(deg, Rw * 1.08), B = P(deg + 180, Rw * 0.55); x.strokeStyle = col; x.lineWidth = lw; x.setLineDash(dash); x.beginPath(); x.moveTo(A.x, A.y); x.lineTo(B.x, B.y); x.stroke(); x.setLineDash([]); };
    x.save(); x.globalAlpha = a;
    // cap of the cut wire = measured ring
    x.fillStyle = 'rgba(206,212,220,0.97)'; x.strokeStyle = '#ffffff'; x.lineWidth = 2.5; x.beginPath(); m.ring.forEach((p, i) => { const q = project(cam, p, W, H); i ? x.lineTo(q.x, q.y) : x.moveTo(q.x, q.y); }); x.closePath(); x.fill(); x.stroke();
    // scale. check7 (V6): FIXED TO THE PLIER, 0 = plier axis (jaws flat on the wire), two-sided; the arch plane falls on
    // the -7 mark. measure: zero on the arch plane, labels in the author's sign (lingual crown negative).
    const inst = mode === 'check7', ref = inst ? jaw : 0, g0 = inst ? -23 : -5, g1 = inst ? 23 : 25;
    x.strokeStyle = 'rgba(255,255,255,0.85)'; x.lineWidth = 3; x.beginPath(); for (let g = g0; g <= g1; g += 0.5) { const q = P(ref + g, Rw); g === g0 ? x.moveTo(q.x, q.y) : x.lineTo(q.x, q.y); } x.stroke();
    for (let g = g0; g <= g1; g++) { const big = [0, 7, 12, 20].includes(inst ? Math.abs(g) : g), A = P(ref + g, Rw), B = P(ref + g, Rw * (big ? 0.88 : g % 5 === 0 ? 0.93 : 0.96)); x.strokeStyle = 'rgba(255,255,255,0.85)'; x.lineWidth = big ? 3 : 1.5; x.beginPath(); x.moveTo(A.x, A.y); x.lineTo(B.x, B.y); x.stroke();
      if (big) { const L = P(ref + g, Rw * 1.14), hit = inst && g === -TUR_TQ; x.fillStyle = hit ? INK.blue : g === 0 ? (inst ? '#ffffff' : INK.blue) : 'rgba(235,242,255,0.9)'; x.font = `800 ${hit || g === 0 ? 32 : 24}px ${F}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(inst ? SL(g) : SL(-g), L.x, L.y); } }
    // reference: the arch plane (0)
    { const A = project(cam, c3.clone().addScaledVector(f.n0, -2.35), W, H), B = project(cam, c3.clone().addScaledVector(f.n0, 2.35), W, H); x.strokeStyle = INK.blue; x.lineWidth = 3; x.setLineDash([14, 10]); x.beginPath(); x.moveTo(A.x, A.y); x.lineTo(B.x, B.y); x.stroke(); x.setLineDash([]); }
    const R = this._reads, T = (s, y, col, px = 30, w = 800) => { x.fillStyle = col; x.font = `${w} ${px}px ${F}`; x.textAlign = 'center'; x.textBaseline = 'alphabetic'; if ('letterSpacing' in x) x.letterSpacing = '2px'; x.fillText(s, W / 2, y); };
    x.fillStyle = 'rgba(4,10,24,0.82)'; x.beginPath(); x.roundRect(110, 1330, W - 220, 250, 22); x.fill();
    if (mode === 'measure') {
      if (u >= 0.25) line(R.init, 'rgba(255,255,255,0.9)', 3, [6, 6]);
      if (u >= 0.27 && u < 0.92) line(jaw, INK.amber, 5);
      if (u >= 0.74) line(m.deg, INK.blue, 5);
      const r1 = u >= 0.27 ? SG(R.init, 1) : '—', r3 = u >= 0.74 ? SG(R.res, 1) : '—', r2 = u >= 0.74 ? SG(R.res - R.init, 1) : '—';
      [['INITIAL', r1, '#ffffff'], ['ADDED', r2, INK.amber], ['RESIDUAL', r3, INK.blue]].forEach(([k, v, col], j) => { const cx = W / 2 + (j - 1) * 290; x.textAlign = 'center'; x.fillStyle = 'rgba(235,242,255,0.75)'; x.font = `700 22px ${F}`; x.fillText(k, cx, 1385); x.fillStyle = col; x.font = `800 56px ${F}`; x.fillText(v, cx, 1460); });
      T(u < 0.27 ? 'JAWS FLAT ON THE WIRE FACES' : u < 0.62 ? 'AMBER = JAWS · TWIST + OVERBEND (SCHEMATIC)' : u < 0.74 ? 'RELEASE · THE WIRE SPRINGS BACK' : 'RESIDUAL = WIRE FACE AFTER RELEASE', 1535, 'rgba(235,242,255,0.8)', 22, 700);
    } else {
      line(jaw, '#ffffff', 4);
      if (mode === 'base0') { line(7, INK.blue, 3, [5, 7]); T(`MEASURED ${(Math.abs(m.deg) < 0.05 ? 0 : m.deg).toFixed(1)}°  ·  TARGET 7°`, 1440, '#ffffff', 46); T('0° FLOOR IN THIS MODEL · CORRECT WITH PLIERS', 1520, INK.amber, 24, 700); }
      else if (mode === 'cal20') { line(20, ZCOL[20], 3, [5, 7]); T(`MEASURED ${m.deg.toFixed(1)}°  ·  TARGET 20°`, 1440, ZCOL[20], 46); T('2ND PREMOLAR · CALIBRATED ANGLE SCALE', 1520, 'rgba(235,242,255,0.8)', 24, 700); }
      else { const [, , k, h] = this._st, q = h < 0 ? 4 : 3, seg = k === 41 ? 'FRONTAL SEGMENT' : h < 0 ? 'RIGHT LATERAL SEGMENT' : 'LEFT LATERAL SEGMENT';
        { const A = P(jaw, Rw * 0.7); x.fillStyle = '#ffffff'; x.font = `800 20px ${F}`; x.textAlign = 'center'; x.textBaseline = 'middle'; if ('letterSpacing' in x) x.letterSpacing = '2px'; x.fillText('PLIER AXIS · 0°', A.x, A.y - 26); }
        T(`ARCH PLANE ON ${SG(jaw, 1)}  ·  TARGET ${SL(-TUR_TQ)}`, 1430, INK.blue, 40); T(`${seg} · ${q}${k % 10} · vs ARCH PLANE`, 1500, 'rgba(235,242,255,0.85)', 24, 700); T('DEMONSTRATION TARGET · READ ONLY', 1548, 'rgba(235,242,255,0.55)', 18, 700); }
    }
    { const A = project(cam, c3.clone().addScaledVector(f.n0, 0.95).addScaledVector(f.b0, -0.3), W, H); x.fillStyle = INK.blue; x.font = `800 22px ${F}`; x.textAlign = 'center'; if ('letterSpacing' in x) x.letterSpacing = '2px'; x.fillText(mode === 'check7' ? 'ARCH PLANE' : 'ARCH PLANE · 0°', A.x, A.y); }
    if (mode === 'measure') { const ta = win(u, 0.2, 0.74, 0.04, 0.04); if (ta > 0.01) { x.save(); x.globalAlpha = a * ta; x.font = `800 26px ${F}`; x.textAlign = 'center'; x.textBaseline = 'middle'; if ('letterSpacing' in x) x.letterSpacing = '3px'; const s2 = 'TWIST PLIER · JAWS', w2 = x.measureText(s2).width + 34; x.fillStyle = 'rgba(6,14,30,0.82)'; x.beginPath(); x.roundRect(W / 2 + 60 - w2 / 2, 560 - 24, w2, 48, 12); x.fill(); x.fillStyle = INK.amber; x.fillText(s2, W / 2 + 61, 561); x.restore(); } }
    x.restore();
  }
  twistArrow(x, cam, f, half, a, prog) {
    // rotation about the wire's own long axis, drawn as a circular arrow around the TWIST jaw (screen space: from above the
    // axis lies in the image plane, a 3D circle about it would project to a line)
    const c = project(cam, f.p.clone().addScaledVector(f.t, half * 1.2), W, H), r = 46, a0 = -2.2, sweep = 1.6 + 2.6 * prog;
    x.save(); x.globalAlpha = a; x.strokeStyle = INK.amber; x.lineWidth = 8; x.lineCap = 'round'; x.shadowColor = INK.amber; x.shadowBlur = 12;
    x.beginPath(); x.arc(c.x, c.y, r, a0, a0 + sweep, false); x.stroke();
    const q = a0 + sweep, ex = c.x + r * Math.cos(q), ey = c.y + r * Math.sin(q), tg = q + Math.PI / 2; x.fillStyle = INK.amber; x.beginPath();
    x.moveTo(ex + 10 * Math.cos(tg), ey + 10 * Math.sin(tg)); x.lineTo(ex - 26 * Math.cos(tg - 0.5), ey - 26 * Math.sin(tg - 0.5)); x.lineTo(ex - 26 * Math.cos(tg + 0.5), ey - 26 * Math.sin(tg + 0.5)); x.fill(); x.restore();
  }
  tag(x, cam, p, s, col, a) {
    if (a <= 0.01) return; const c = project(cam, p, W, H); x.save(); x.globalAlpha = a; x.font = `800 30px ${F}`; x.textAlign = 'center'; x.textBaseline = 'middle'; if ('letterSpacing' in x) x.letterSpacing = '3px';
    const w = x.measureText(s).width + 34; x.fillStyle = 'rgba(6,14,30,0.82)'; x.beginPath(); x.roundRect(c.x - w / 2, c.y - 24, w, 48, 12); x.fill(); x.fillStyle = col; x.fillText(s, c.x + 1.5, c.y + 1); x.restore();
  }
  /** cross-section panel: neutral axis, initial (0) outline, overtwist ghost, measured section, arc + measured angle */
  sectionPanel(x, s, { a = 1, base = 0, d = 0, y = 1250, cx = W / 2, scale = 330, title = 'RESIDUAL ANGLE', small = false, col = INK.blue, other = null } = {}) {
    if (a <= 0.01) return; const m = measuredTorque(this.wire, s), q = m.q;
    const P2 = (p) => { const r = p.clone().sub(m.c); return [cx + r.dot(q.n0) * scale, y - r.dot(q.b0) * scale]; };
    x.save(); x.globalAlpha = a;
    const pw = small ? 300 : 820, phh = small ? 350 : 470; x.fillStyle = 'rgba(4,10,24,0.86)'; x.strokeStyle = 'rgba(120,180,255,0.30)'; x.lineWidth = 2; x.beginPath(); x.roundRect(cx - pw / 2, y - phh / 2 - 20, pw, phh, 22); x.fill(); x.stroke();
    // neutral axis (arch plane) + initial outline (0 deg)
    x.strokeStyle = 'rgba(255,255,255,0.45)'; x.lineWidth = 2; x.setLineDash([10, 8]); x.beginPath(); x.moveTo(cx - pw / 2 + 30, y); x.lineTo(cx + pw / 2 - 30, y); x.stroke();
    const hw = WIRE.d / 2 * scale, hh = WIRE.w / 2 * scale; x.strokeStyle = 'rgba(255,255,255,0.55)'; x.strokeRect(cx - hw, y - hh, 2 * hw, 2 * hh); x.setLineDash([]);
    // ghost of the overtwisted section (SCHEMATIC) before release
    if (d) { const ang = (base + d * (1 + OVERTWIST)) * D2R; x.save(); x.translate(cx, y); x.rotate(-ang); x.strokeStyle = 'rgba(255,154,60,0.55)'; x.lineWidth = 2; x.setLineDash([6, 6]); x.strokeRect(-hw, -hh, 2 * hw, 2 * hh); x.restore(); }
    // measured section = ring of the 3D wire mesh
    x.fillStyle = 'rgba(214,220,228,0.92)'; x.strokeStyle = '#ffffff'; x.lineWidth = 2.5; x.beginPath(); m.ring.forEach((p, i) => { const [u, v] = P2(p); i ? x.lineTo(u, v) : x.moveTo(u, v); }); x.closePath(); x.fill(); x.stroke();
    // long axis + angle arc
    const ang = m.deg * D2R, L = hw * 1.5; x.strokeStyle = col; x.lineWidth = 3; x.beginPath(); x.moveTo(cx - L * Math.cos(ang), y + L * Math.sin(ang)); x.lineTo(cx + L * Math.cos(ang), y - L * Math.sin(ang)); x.stroke();
    x.strokeStyle = INK.amber; x.lineWidth = 5; x.beginPath(); x.arc(cx, y, L * 0.92, -ang, 0, false); x.stroke();
    x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.fillStyle = col; x.font = `800 ${small ? 44 : 64}px ${F}`; x.fillText(SG(m.deg, 1), cx, y + (small ? 112 : 175));
    if (other !== null) { x.fillStyle = 'rgba(235,242,255,0.8)'; x.font = `700 20px ${F}`; x.fillText(`R ${SG(m.deg, 1)} · L ${SG(other, 1)}`, cx, y + 146); }
    x.fillStyle = 'rgba(235,242,255,0.75)'; x.font = `700 ${small ? 18 : 24}px ${F}`; if ('letterSpacing' in x) x.letterSpacing = '2px';
    x.fillText(small ? title : 'MEASURED ON THE 3D SECTION', cx, y - phh / 2 + (small ? 18 : 22));
    if (!small) { x.font = `600 21px ${F}`; x.fillStyle = 'rgba(255,255,255,0.6)'; x.fillText('DASHED: BEFORE TWIST · AMBER: OVERTWIST, SPRINGBACK (SCHEMATIC)', cx, y + 225); }
    x.restore(); this.lastMeasured = m.deg;
  }
  thetaChart(x, a) {
    if (a <= 0.01) return; const ws = this.ws, x0 = 110, x1 = W - 110, yb = 1520, yt = 1180, tmax = 24;
    const X = (s) => x0 + (s + ws.L / 2) / ws.L * (x1 - x0), Y = (d) => yb - d / tmax * (yb - yt);
    x.save(); x.globalAlpha = a; x.fillStyle = 'rgba(4,10,24,0.88)'; x.beginPath(); x.roundRect(x0 - 50, yt - 90, x1 - x0 + 100, yb - yt + 190, 22); x.fill();
    x.strokeStyle = 'rgba(255,255,255,0.35)'; x.lineWidth = 2; x.beginPath(); x.moveTo(x0, yb); x.lineTo(x1, yb); x.stroke();
    for (const d of [7, 12, 20]) { x.setLineDash([8, 8]); x.strokeStyle = ZCOL[d]; x.globalAlpha = a * 0.6; x.beginPath(); x.moveTo(x0, Y(d)); x.lineTo(x1, Y(d)); x.stroke(); x.setLineDash([]); x.globalAlpha = a; x.fillStyle = ZCOL[d]; x.font = `800 26px ${F}`; x.textAlign = 'right'; x.fillText(SL(-d), x0 - 8, Y(d) + 9); }
    x.strokeStyle = '#ffffff'; x.lineWidth = 5; x.beginPath(); for (let i = 0; i < ws.n; i += 4) { const px = X(ws.sig[i]), py = Y(ws.th[i] / D2R); i ? x.lineTo(px, py) : x.moveTo(px, py); } x.stroke();
    x.font = `700 20px ${F}`; x.textAlign = 'center'; x.fillStyle = 'rgba(235,242,255,0.7)';
    for (const k of TEETH) { const sg = +k[0] === 4 ? -1 : 1, s = sg * TEETH_SIGMA[+k[1] === 6 ? 46 : 40 + +k[1]]; x.fillText(k, X(s), yb + 34); }
    x.fillStyle = '#fff'; x.font = `800 26px ${F}`; if ('letterSpacing' in x) x.letterSpacing = '3px'; x.fillText('SECTION ANGLE ALONG THE WIRE', W / 2, yt - 48);
    x.restore();
  }

  // ---------------- FINAL CHECK ----------------
  renderCheck(t, { hook = false, u = 0 } = {}) {
    this.card.visible = true; this.stateAt(Math.max(t, BLOCK.torque[1] - 1e-3));
    const rest = this.rest(20);                      // torqued wire rests on its corners
    const lift = rest + (hook ? 0 : (LIFT_TQ - rest) * (1 - sm(ph(t, FC.down))));
    const S = this.cardSamples(lift); this.wire.update(S); this.S = S;
    let cam;
    if (hook) { const k = 0.35 + 0.4 * u, tg = v3(0, this.y0, this.z0 - 24 + 4 * k), dir = v3(0, 1, 0).multiplyScalar(Math.cos(k * 52 * D2R)).add(v3(0, 0, -Math.sin(k * 52 * D2R))).normalize();
      cam = this.look(tg.clone().addScaledVector(dir, lerp(300, 205, k)), tg, v3(0, 0, 1).addScaledVector(dir, -dir.z).normalize(), lerp(19, 24, k)); }
    else cam = this.ortho(v3(0, 1, 0), v3(0, this.y0, this.z0 - 36.7), 80, v3(0, 0, 1));   // orthographic top view: whole arch incl. molars
    const segA = hook ? 1 : win(t, FC.down[1] - 0.2, BLOCK.check[1] + 0.3, 0.4, 0.2);
    this.ov.push((x, c) => this.segments(x, c, S, segA));
    if (!hook) {
      if (!this._chk) this._chk = this.checkNumbers(S, lift);
      const la = win(t, FC.list[0], BLOCK.check[1] + 0.3, 0.3, 0.2); if (la > 0.01) this.ov.push((x, c) => this.checkTags(x, c, S, la, win(t, FC.list[0], FC.list[1] + 0.2, 0.25, 0.25)));
      const sa = win(t, FC.sections[0], FC.sections[1] + 0.3, 0.35, 0.2);
      this.ov.push((x) => { const spec = [[TEETH_SIGMA[41], 'INCISORS', 7], [TEETH_SIGMA[43], 'CANINE', 12], [TEETH_SIGMA[45], '2ND PREMOLAR', 20]];
        spec.forEach(([s, name, z], i) => this.sectionPanel(x, -s, { a: sa, y: 1400, cx: W / 2 + (i - 1) * 330, scale: 170, small: true, title: name, col: ZCOL[z], other: measuredTorque(this.wire, s).deg }));
        if (sa > 0.01) { x.save(); x.globalAlpha = sa; x.textAlign = 'center'; x.font = `700 19px ${F}`; x.fillStyle = 'rgba(235,242,255,0.7)'; if ('letterSpacing' in x) x.letterSpacing = '2px'; x.fillText('SECTIONS OF THE SAME 3D WIRE · RIGHT HALF (L IN BRACKETS)', W / 2, 1222); x.restore(); } });
    }
    return cam;
  }
  /** measured on the finished wire: mirror symmetry of the centreline, vertical deviation from the arch plane */
  checkNumbers(S, lift) {
    const by = new Map(S.map((q) => [Math.round(q.s * 100), q])); let sym = 0, vert = 0;
    for (const q of S) { const m = by.get(Math.round(-q.s * 100)); if (m) sym = Math.max(sym, Math.hypot(q.p.x + m.p.x, q.p.y - m.p.y, q.p.z - m.p.z)); vert = Math.max(vert, Math.abs(q.p.y - (this.y0 + lift))); }
    const dv = Object.values(this.D.card_dev_mm).map(Math.abs); return { sym, vert, card: Math.max(...dv) };
  }
  /** check tags on the arch (lingual side, right half) + one line of measured numbers */
  checkTags(x, cam, S, a, aLine) {
    const C = this._chk, D = this.D.card_dev_mm, se = this.D.slot_err_mm;
    const rows = [[41.5, 'FRONTAL CURVATURE', `≤ ${Math.max(Math.abs(D['41']), Math.abs(D['42'])).toFixed(1)} mm vs CARD`], [TEETH_SIGMA[43], 'CANINE CURVATURE', `${Math.abs(D['43']).toFixed(1)} mm vs CARD`],
      [(TEETH_SIGMA[44] + TEETH_SIGMA[45]) / 2, 'PREMOLAR OFFSET', `SLOTS 44 · 45 ≤ ${Math.max(se['44'], se['45']).toFixed(1)} mm`], [TEETH_SIGMA[46], 'MOLAR OFFSET', `TUBE 46 · ${se['46'].toFixed(2)} mm`]];
    x.save(); x.globalAlpha = a;
    rows.forEach(([s, k, v], i) => { const sv = s === 41.5 ? TEETH_SIGMA[41] : s, side = i <= 1 ? -1 : 1;   // frontal + canine point to the screen-left half, offsets to the right half
      const pick = (sg) => project(cam, frameAtS(S, sg).p, W, H).x, s2 = Math.sign(pick(sv) - W / 2) === side ? sv : -sv, p = project(cam, frameAtS(S, s2).p, W, H);
      const ty = 600 + 82 * i; x.font = `800 21px ${F}`; if ('letterSpacing' in x) x.letterSpacing = '2px'; const tw = x.measureText(`✓ ${k}`).width, ex = p.x < W / 2 ? W / 2 - tw / 2 - 10 : W / 2 + tw / 2 + 10;
      x.strokeStyle = 'rgba(255,255,255,0.5)'; x.lineWidth = 2; x.beginPath(); x.moveTo(p.x, p.y); x.lineTo(ex, ty - 10); x.stroke(); x.fillStyle = '#ffffff'; x.beginPath(); x.arc(p.x, p.y, 6, 0, 7); x.fill();
      x.textAlign = 'center'; x.fillStyle = 'rgba(235,242,255,0.95)'; x.fillText(`✓ ${k}`, W / 2, ty - 4); x.font = `700 18px ${F}`; x.fillStyle = INK.blue; x.fillText(v, W / 2, ty + 20); });
    if (aLine > 0.01) { x.globalAlpha = a * aLine; x.textAlign = 'center'; x.font = `800 24px ${F}`; x.fillStyle = INK.blue; x.fillText(`SYMMETRY ${C.sym.toFixed(2)} mm · VERTICAL ${C.vert.toFixed(2)} mm · TORQUE R = L`, W / 2, 1150); }
    x.restore();
  }
  checkList(x, a) {
    const C = this._chk, rows = [['SYMMETRY (MIRROR)', `${C.sym.toFixed(2)} mm`], ['VERTICAL DEVIATION', `${C.vert.toFixed(2)} mm`], ['FIRST ORDER vs CARD', `≤ ${C.card.toFixed(1)} mm`], ['TORQUE R = L', '7 · 12 · 20°']];
    x.save(); x.globalAlpha = a; x.fillStyle = 'rgba(4,10,24,0.86)'; x.strokeStyle = 'rgba(120,180,255,0.3)'; x.lineWidth = 2; x.beginPath(); x.roundRect(150, 1240, W - 300, 300, 22); x.fill(); x.stroke();
    rows.forEach(([k, v], i) => { const y = 1300 + i * 66; x.font = `700 26px ${F}`; if ('letterSpacing' in x) x.letterSpacing = '2px'; x.textAlign = 'left'; x.fillStyle = 'rgba(235,242,255,0.85)'; x.fillText(k, 200, y); x.textAlign = 'right'; x.fillStyle = INK.blue; x.font = `800 30px ${F}`; x.fillText(v, W - 200, y); });
    x.restore();
  }
  segments(x, cam, S, a) {
    if (a <= 0.01) return; const zone = (d) => (d < 13.9 ? 7 : d < 31.7 ? 12 : 20);
    x.save(); x.globalAlpha = a; x.lineWidth = 10; x.lineCap = 'round';
    let cur = null, path = []; const flush = () => { if (path.length > 1) { x.strokeStyle = ZCOL[cur]; x.beginPath(); path.forEach((p, i) => (i ? x.lineTo(p.x, p.y) : x.moveTo(p.x, p.y))); x.stroke(); } };
    for (let i = 0; i < S.length; i += 6) { const q = S[i], z = zone(Math.abs(q.s)); if (Math.abs(q.s) < 0.8) continue; const p = project(cam, q.p.clone().addScaledVector(q.n0, 2.4), W, H); if (z !== cur || (path.length && Math.sign(q.s) !== Math.sign(path.sg))) { flush(); cur = z; path = [p]; path.sg = q.s; } else path.push(p); }
    flush(); x.restore();
  }

  // ---------------- CLINIC ----------------
  renderClinic(t) {
    this.dent.visible = true; this.stateAt(BLOCK.torque[1] - 1e-3); const ws = this.ws, thF = ws.th.slice();
    const D = 4.4 * (1 - sm(ph(t, CL.tubes))), L = 1.4 * (1 - sm(ph(t, [CL.slots[0] + 0.35, CL.slots[1]]))), show = 1 - sm(ph(t, CL.show));
    // engaged torque: inside each slot / tube the section is limited by the play; between appliances interpolated
    const thE = this.engagedTheta(thF), pT = sm(ph(t, [CL.slots[0], CL.slots[0] + 0.35]));
    const tube = (d) => sm((d - 38.2) / 5.2);              // tube region weight (posterior)
    const th = Float64Array.from(thF, (v, i) => { const wt = tube(this.d[i]); const a = v + (thE[i] - v) * wt; return a + (thE[i] - a) * pT; });
    // D + bow slide 2.0 = tail 2 mm + tube 4 mm + 0.4 mm: the end starts at the tube mouth (brought there from occlusal, labial of the brackets). Insertion WITHOUT stretching: the wire flexes elastically (curvature modes, arc length exact). Midline held L labial
    // (open slots entered from the labial side), legs on the closed-tube axes, D mesial of their seated position.
    // shown first: above (occlusal) and anterior, end over the tube mouth, then lowered
    const S = this.flexedSamples(D, L, th, v3(0, 6 * show, 3 * show), L > 1e-6 ? L / 1.4 : 0); this.wire.update(S); this.S = S;   // Lp: 0..1 fraction of the clearance
    const sec = sm(ph(t, [CL.section[0], CL.section[0] + 0.4]));
    const tg = v3(-4, this.y0 - 2, this.z0 - 20), pos = tg.clone().add(v3(-88, 112, 150));
    const cam = this.look(pos, tg, v3(0, 1, 0), 26);
    if (t >= CL.section[0]) { const sa = win(t, CL.section[0], BLOCK.clinic[1] + 0.5, 0.35, 0.3); this.ov.push((x) => { x.save(); x.globalAlpha = 0.9 * sa; x.fillStyle = '#050b18'; x.fillRect(0, 0, W, H); x.restore(); this.toothSection(x, '45', sa, ph(t, [CL.section[0] + 0.35, BLOCK.clinic[1] - 0.2])); }); }
    return cam;
  }
  /** Insertion without stretching (arc length exact: only curvature changes, re-integrated from the midline).
   *  (1) S-offset between bracket 45 and the tube mouth: the wire mesial of the mouth lies Lp labial while the tail keeps its
   *      heading (open slots are entered from the labial side afterwards); amplitude set linearly from a probe integration.
   *  (2) two symmetric modes (canine, premolar) put the tail ON the tube axis and parallel to it (Newton, FD Jacobian);
   *      midline L labial of its seated position + D along the axis (the slide along the axis is the free outcome). */
  flexedSamples(D, L, th, off, Lp = 0) {
    const ws = this.ws, k0 = ws.kap.slice(), M = new THREE.Matrix4().makeTranslation(0, this.y0, 0), ap = this.app['46'];
    if (!this._flex) {
      const eR = v3().setFromMatrixColumn(ap.Mw, 0).normalize(); if (eR.z < 0) eR.negate();
      const iT = ws.idx(ap.sigma), F = this.formedS.find((q) => q.i === iT) || frameAtS(this.formedS, ap.sigma);
      const modes = [[3, 15], [15, 27]].map(([a, b]) => { const f = winFn(a, b, 2); return Float64Array.from(this.d, (d) => f(d)); });
      const b45 = this.app['45'];
      this._flex = { eR, iT, pF: F.p.clone(), tF: F.t.clone(), modes, o45: v3().setFromMatrixPosition(b45.Mw), X45: v3().setFromMatrixColumn(b45.Mw, 0).normalize(), Z45: v3().setFromMatrixColumn(b45.Mw, 2).normalize() };
    }
    const X = this._flex, sT = Math.abs(ap.sigma), sEnd = -ws.sig[0];
    // commanded slide along the tube axis (mm mesial of seated); unknowns: modes A0, A1 and the midline depth zm
    const SL = D + 2.0 * L / 1.4;
    let aS = 0; const q = Math.min(sT - 2 + SL, sEnd - 0.3), w1 = winFn(q - 4.2, q - 2.4, 0.6), w2 = winFn(q - 2.0, q - 0.2, 0.6);
    const sOff = Float64Array.from(this.d, (d) => w1(d) - w2(d));
    const run = (A) => { for (let i = 0; i < ws.n; i++) ws.kap[i] = k0[i] + A[0] * X.modes[0][i] + A[1] * X.modes[1][i] + aS * sOff[i];
      return ws.samples({ M, anchor: { i: ws.i0, x: 0, z: this.z0 + A[2], h: 0 }, th }); };
    const lab45 = (S) => { let best = null, bd = 1e9; for (const p of S) { if (p.s > -28 || p.s < -47) continue; const d = p.p.clone().sub(X.o45), a = Math.abs(d.dot(X.X45)); if (a < bd) { bd = a; best = d; } } return best.dot(X.Z45) - WIRE.d / 2; };
    const nP = new THREE.Vector3().crossVectors(X.eR, v3(0, 1, 0)).normalize();
    // tail material at the mouth (or 0.3 mm from the end while the end is still outside) ON the tube axis, parallel, slid SL
    const im = ws.idx(-q), qa = -ws.sig[im];
    const res = (S) => { const p = S.find((r) => r.i === im), d = p.p.clone().sub(X.pF); return [d.dot(nP), new THREE.Vector3().crossVectors(X.tF, p.t).y, d.dot(X.eR) - (SL - (qa - sT))]; };
    const solve = () => {
      let A = [0, 0, SL * X.eR.z], S = run(A);   // midline depth guess: slide projected on z
      for (let it = 0; it < 12 && (SL || aS); it++) {
        const r = res(S); if (Math.abs(r[0]) < 1e-4 && Math.abs(r[1]) < 1e-5 && Math.abs(r[2]) < 1e-4) break;
        const J = [0, 1, 2].map((j) => { const B = A.slice(); B[j] += 1e-3; const rj = res(run(B)); return rj.map((v, m) => (v - r[m]) / 1e-3); });
        const dA = solveN(r.map((_, m) => J.map((c) => c[m])), r.map((v) => -v)); A = A.map((v, j) => v + dA[j]); S = run(A);
      }
      return { A, S };
    };
    if (X.lab45Seat === undefined) X.lab45Seat = lab45(this.formedS);
    if (Lp > 0) Lp = X.lab45Seat + (1.0 - X.lab45Seat) * Lp;     // from the seated value to 1.0 mm labial clearance
    let R = solve();
    if (Lp > 0) { let a0 = 0, f0 = lab45(R.S);
      if (f0 < Lp) { let a1 = -0.12; aS = a1; R = solve(); let f1 = lab45(R.S);
        for (let k = 0; k < 4 && Math.abs(f1 - Lp) > 0.02; k++) { const a2 = a1 + (Lp - f1) * (a1 - a0) / ((f1 - f0) || 1e-9); a0 = a1; f0 = f1; a1 = Math.max(-0.45, Math.min(0.45, a2)); aS = a1; R = solve(); f1 = lab45(R.S); } } }
    const pT = R.S.find((r) => r.i === X.iT) || R.S[0];
    X.last = res(R.S); X.A = R.A; X.aS = aS; X.slide = pT.p.clone().sub(X.pF).dot(X.eR); X.lab45 = lab45(R.S); ws.kap.set(k0);
    if (off) for (const p of R.S) p.p.add(off);
    return R.S;
  }
  engagedTheta(thF) {
    const ws = this.ws, out = new Float64Array(ws.n), ex = [];
    for (const k of TEETH) { const a = this.app[k]; const w = brW(k) / 2 + 0.2, i = ws.idx(a.sigma), v = thF[i], c = Math.max(-PLAY * 0.98, Math.min(PLAY * 0.98, v)); ex.push({ s0: a.sigma - w, s1: a.sigma + w, e: v - c }); }
    ex.sort((p, q) => p.s0 - q.s0);
    for (let i = 0; i < ws.n; i++) {
      const s = ws.sig[i]; let e;
      if (s <= ex[0].s1) e = ex[0].e; else if (s >= ex[ex.length - 1].s0) e = ex[ex.length - 1].e;
      else { for (let j = 0; j < ex.length; j++) { if (s >= ex[j].s0 && s <= ex[j].s1) { e = ex[j].e; break; } if (j + 1 < ex.length && s > ex[j].s1 && s < ex[j + 1].s0) { const u = (s - ex[j].s1) / (ex[j + 1].s0 - ex[j].s1); e = lerp(ex[j].e, ex[j + 1].e, smooth(u)); break; } } }
      out[i] = thF[i] - (e ?? 0);
    }
    return out;
  }
  /** 2D section through tooth + bracket + wire at the bracket centre (plane normal = slot X), from the 3D meshes */
  /** planar slices (bracket-centre plane, tooth frame: z labial, y occlusal) of tooth k, its bracket, and one tie wing */
  secSlices(k) {
    const ap = this.app[k], Mw = ap.Mw, o = v3().setFromMatrixPosition(Mw), X = v3().setFromMatrixColumn(Mw, 0).normalize(), Y = v3(0, 1, 0), Z = v3().setFromMatrixColumn(Mw, 2).normalize();
    if (!this._secCache) this._secCache = {};
    const slice = (mesh, off = 0) => { const T = worldTris(mesh), v = T.v, tr = T.tris, seg = []; const dist = (j) => (v[3 * j] - o.x) * X.x + (v[3 * j + 1] - o.y) * X.y + (v[3 * j + 2] - o.z) * X.z - off; const P = (j) => v3(v[3 * j], v[3 * j + 1], v[3 * j + 2]);
      for (let q = 0; q < tr.length; q += 3) { const ids = [tr[q], tr[q + 1], tr[q + 2]], ds = ids.map(dist), pts = []; for (let e = 0; e < 3; e++) { const i1 = ids[e], i2 = ids[(e + 1) % 3], d1 = ds[e], d2 = ds[(e + 1) % 3]; if ((d1 > 0) !== (d2 > 0)) { const u = d1 / (d1 - d2); pts.push(P(i1).lerp(P(i2), u)); } } if (pts.length === 2) seg.push(pts); }
      return seg.map(([p, q]) => [[p.clone().sub(o).dot(Z), p.clone().sub(o).dot(Y)], [q.clone().sub(o).dot(Z), q.clone().sub(o).dot(Y)]]); };
    if (!this._secCache[k]) this._secCache[k] = { tooth: slice(this.teeth[k].mesh), body: slice(ap.g.userData.body), base: slice(ap.g.userData.base), wing: slice(ap.g.userData.body, brW(k) / 4) };   // wing: plane through one tie wing (slot walls)
    return { C: this._secCache[k], o, X, Y, Z, ap };
  }
  toothSection(x, k, a, u = 1) {
    if (a <= 0.01) return; const ap = this.app[k], Mw = ap.Mw, o = v3().setFromMatrixPosition(Mw), X = v3().setFromMatrixColumn(Mw, 0).normalize(), Y = v3(0, 1, 0), Z = v3().setFromMatrixColumn(Mw, 2).normalize();
    const C = this.secSlices(k).C, cx = W / 2 + 40, cy = 1160, sc = 46;
    x.save(); x.globalAlpha = a; x.fillStyle = 'rgba(4,10,24,0.9)'; x.strokeStyle = 'rgba(120,180,255,0.3)'; x.lineWidth = 2; x.beginPath(); x.roundRect(90, cy - 430, W - 180, 760, 24); x.fill(); x.stroke();
    const draw = (segs, col, lw) => { x.strokeStyle = col; x.lineWidth = lw; x.beginPath(); for (const [p, q] of segs) { x.moveTo(cx + p[0] * sc, cy - p[1] * sc); x.lineTo(cx + q[0] * sc, cy - q[1] * sc); } x.stroke(); };
    x.save(); x.beginPath(); x.roundRect(90, cy - 430, W - 180, 760, 24); x.clip();
    draw(C.tooth, 'rgba(245,238,225,0.9)', 2.5); draw(C.base, 'rgba(180,186,195,0.9)', 2); draw(C.body, 'rgba(225,230,236,0.95)', 2.5);
    // wire section (ring of the 3D mesh nearest the bracket centre)
    const m = measuredTorque(this.wire, ap.sigma); x.fillStyle = 'rgba(214,220,228,0.95)'; x.strokeStyle = '#fff'; x.lineWidth = 2; x.beginPath(); m.ring.forEach((p, i) => { const r = p.clone().sub(o); const u = cx + r.dot(Z) * sc, w = cy - r.dot(Y) * sc; i ? x.lineTo(u, w) : x.moveTo(u, w); }); x.closePath(); x.fill(); x.stroke();
    x.restore();
    this.slotDetail(x, k, m, o, Y, Z, a, u, { cx, cy, sc });
    x.textAlign = 'center'; x.fillStyle = 'rgba(235,242,255,0.85)'; x.font = `700 24px ${F}`; if ('letterSpacing' in x) x.letterSpacing = '2px';
    x.fillText(`SECTION ${k} · TOOTH + BRACKET + WIRE`, W / 2, cy - 385); x.fillStyle = 'rgba(255,255,255,0.6)'; x.font = `600 20px ${F}`; x.fillText('LABIAL →', cx + 300, cy + 300); x.fillText('OCCLUSAL ↑', cx - 330, cy - 330);
    x.restore(); this.secTorque = m.deg;
  }

  /** slot detail of the section (same 3D slice, magnified): play -> contact of opposite faces -> couple -> moment on the
   *  tooth. Screen: labial to the right, occlusal up. Lingual crown moment on the tooth = counter-clockwise. */
  slotDetail(x, k, m, o, Y, Z, a, u, { cx, cy, sc }) {
    const C = this._secCache[k], c0 = m.c.clone().sub(o), wz = c0.dot(Z), wy = c0.dot(Y), dx = 790, dy = 990, dr = 165, S2 = 150;
    const Pd = (pz, py) => [dx + (pz - wz) * S2, dy - (py - wy) * S2];
    const rel = (m.deg - (this.slotRef45 ?? m.deg));
    const p1 = sm(ph(u, [0, 0.3])), p2 = sm(ph(u, [0.3, 0.5])), p3 = sm(ph(u, [0.5, 0.75])), p4 = sm(ph(u, [0.72, 1]));
    x.save(); x.globalAlpha = a;
    // leader from the bracket in the section to the detail
    const bx = cx + wz * sc, by = cy - wy * sc; x.strokeStyle = 'rgba(120,180,255,0.6)'; x.lineWidth = 2; x.beginPath(); x.arc(bx, by, 22, 0, 7); x.moveTo(bx + 22, by - 4); x.lineTo(dx - dr, dy); x.stroke();
    x.beginPath(); x.arc(dx, dy, dr, 0, 7); x.fillStyle = '#0a1630'; x.fill(); x.save(); x.clip();
    const draw = (segs, col, lw) => { x.strokeStyle = col; x.lineWidth = lw; x.beginPath(); for (const [p, q] of segs) { const A1 = Pd(p[0], p[1]), B1 = Pd(q[0], q[1]); x.moveTo(A1[0], A1[1]); x.lineTo(B1[0], B1[1]); } x.stroke(); };
    draw(C.wing, 'rgba(225,230,236,0.95)', 3);
    // wire: rotates through the play (schematic phase 1) until it reaches the 3D section (contact)
    const ring = m.ring.map((p) => { const r = p.clone().sub(o); return [r.dot(Z), r.dot(Y)]; }), ang = -(PLAY * (1 - p1)) * Math.sign(m.deg || 1);
    const rot = ([pz, py]) => { const qz = pz - wz, qy = py - wy, c = Math.cos(ang), s = Math.sin(ang); return [wz + qz * c - qy * s, wy + qz * s + qy * c]; };
    x.fillStyle = 'rgba(214,220,228,0.95)'; x.strokeStyle = '#fff'; x.lineWidth = 2; x.beginPath(); ring.forEach((p, i) => { const [U, V] = Pd(...rot(p)); i ? x.lineTo(U, V) : x.moveTo(U, V); }); x.closePath(); x.fill(); x.stroke();
    // contacts: the two ring points nearest to the slot walls (occlusal wall labial end, gingival wall lingual end)
    if (p2 > 0.01) { let hi = ring[0], lo = ring[0]; for (const p of ring) { if (p[1] > hi[1]) hi = p; if (p[1] < lo[1]) lo = p; }
      x.globalAlpha = a * p2; for (const [p, dir] of [[hi, 1], [lo, -1]]) { const [U, V] = Pd(...p); x.fillStyle = INK.amber; x.beginPath(); x.arc(U, V, 7, 0, 7); x.fill();
        if (p3 > 0.01) { x.globalAlpha = a * p3; x.strokeStyle = INK.amber; x.lineWidth = 5; x.beginPath(); x.moveTo(U, V); x.lineTo(U, V - dir * 56); x.stroke(); x.beginPath(); x.moveTo(U, V - dir * 66); x.lineTo(U - 9, V - dir * 48); x.lineTo(U + 9, V - dir * 48); x.fill(); x.globalAlpha = a * p2; } } x.globalAlpha = a; }
    x.restore();
    x.strokeStyle = 'rgba(120,180,255,0.75)'; x.lineWidth = 3; x.beginPath(); x.arc(dx, dy, dr, 0, 7); x.stroke();
    const T2 = (s, X, Yy, col, px = 18, w = 800) => { x.font = `${w} ${px}px ${F}`; x.fillStyle = col; x.textAlign = 'center'; if ('letterSpacing' in x) x.letterSpacing = '2px'; x.fillText(s, X, Yy); };
    T2(u < 0.3 ? 'PLAY · NO CONTACT YET' : u < 0.5 ? 'OPPOSITE FACES TOUCH THE WALLS' : 'COUPLE IN THE SLOT', dx, dy - dr - 14, INK.blue, 18);
    // moment ON THE TOOTH (not on the wire): counter-clockwise = lingual crown; crown lingual, root labial
    if (p4 > 0.01) { x.globalAlpha = a * p4; const Rm = 120, a0 = -0.4, a1 = a0 - 4.2; x.strokeStyle = INK.amber; x.lineWidth = 8; x.lineCap = 'round'; x.shadowColor = INK.amber; x.shadowBlur = 12; x.beginPath(); x.arc(bx, by + 30, Rm, a0, a1, true); x.stroke();
      const ex = bx + Rm * Math.cos(a1), ey = by + 30 + Rm * Math.sin(a1), tg = a1 - Math.PI / 2; x.fillStyle = INK.amber; x.beginPath(); x.moveTo(ex + 12 * Math.cos(tg), ey + 12 * Math.sin(tg)); x.lineTo(ex - 26 * Math.cos(tg - 0.5), ey - 26 * Math.sin(tg - 0.5)); x.lineTo(ex - 26 * Math.cos(tg + 0.5), ey - 26 * Math.sin(tg + 0.5)); x.fill(); x.shadowBlur = 0;
      T2('MOMENT ON THE TOOTH', bx - 10, by + 30 + Rm + 40, INK.amber, 20);
      const tip = C.tooth.reduce((b, s) => (s[0][1] > b[1] ? s[0] : b), [0, -1e9]), apex = C.tooth.reduce((b, s) => (s[0][1] < b[1] ? s[0] : b), [0, 1e9]);
      const arrow = (X, Yy, dir, s) => { x.strokeStyle = INK.amber; x.lineWidth = 6; x.beginPath(); x.moveTo(X - dir * 30, Yy); x.lineTo(X + dir * 30, Yy); x.stroke(); x.fillStyle = INK.amber; x.beginPath(); x.moveTo(X + dir * 44, Yy); x.lineTo(X + dir * 24, Yy - 11); x.lineTo(X + dir * 24, Yy + 11); x.fill(); T2(s, X, Yy - 22, INK.amber, 18); };
      const yR = -270 / sc, rp = C.tooth.flat().filter((p) => Math.abs(p[1] - yR) < 0.6), rz = rp.length ? rp.reduce((s2, p) => s2 + p[0], 0) / rp.length : apex[0];
      arrow(cx + tip[0] * sc, cy - tip[1] * sc - 10, -1, 'CROWN · LINGUAL'); arrow(cx + rz * sc, cy + 270, 1, 'ROOT · LABIAL'); }
    x.restore();
  }

  // =================================================================================================================
  //  typography (English, white, minimal; titles never under the tools: fixed top band)
  // =================================================================================================================
  typography(t) {
    const T = (s, px, y, o = {}) => this.text(s, px, y, o);
    if (t < 3) { const a1 = win(t, 0.05, 3.0, 0.3, 0.25); T('HOW TO FABRICATE', 74, 360, { a: a1, sp: 5 }); T('A CUSTOM MANDIBULAR', 60, 450, { a: win(t, 0.45, 3.0, 0.3, 0.25), sp: 4, color: INK.blue }); T('ARCHWIRE?', 60, 525, { a: win(t, 0.45, 3.0, 0.3, 0.25), sp: 4, color: INK.blue });
      T('SS 0.019 × 0.025″ · ONE WIRE', 30, 1640, { a: win(t, 0.6, 3.0, 0.3, 0.25), w: 700, sp: 3, color: INK.sub }); return; }
    if (t >= OUTRO_T0) return;
    const blk = Object.entries(BLOCK).find(([, [a, b]]) => t >= a && t < b)[0], [b0, b1] = BLOCK[blk], aB = win(t, b0 + 0.05, b1, 0.3, 0.25);
    const head = { turret: ['TURRET FORMING', '.019 × .025 SS · 0.022″ GROOVE'], base: ['BASE TORQUE CHECK', 'BASE TORQUE — TARGET −7°'], first: ['FIRST-ORDER BENDS', 'BONWILL–HAWLEY CARD · TWEED PLIER'],
      torque: ['PROGRESSIVE TORQUE', 'TWO TWEED ARCH TORQUING PLIERS'], assess: ['HOW TO READ TORQUE', 'WITH THE TWEED PLIERS THEMSELVES'], check: ['FINAL CHECK', 'THE WHOLE ARCH'], clinic: ['CLINICAL APPLICATION', 'TUBES · SLOTS · PLAY'] }[blk];
    T(head[0], 54, 330, { a: aB, sp: 5 });
    let sub = head[1], subA = aB;
    if (blk === 'turret') { const sg = this.psiSeg(t), nm = ['', 'TURN ONE WAY · RIGHT HALF WRAPS', 'TURN BACK · LEFT HALF WRAPS', 'FURTHER · RIGHT HALF', 'FURTHER · LEFT HALF', 'BACK TO ZERO · ONE CONTINUOUS ARCH']; if (sg >= 1 && sg <= 5) sub = nm[sg]; else if (sg > 5 && t < TUR.form[0]) sub = 'ROD RETRACTED · ARCH LIFTED OUT'; if (t >= TUR.form[0]) sub = 'FORM CHECK · CARD LINE AS REFERENCE'; }
    if (blk === 'first') { const op = this.foOp(t) || FO_OPS.find((o) => t < o.t0); if (op && t >= FO_IN[1] - 0.2 && t < FO_CHECK[0]) sub = `${op.step} · ${op.name}`; }
    if (blk === 'torque') { const op = this.tqOp(t); const nm = { B: 'CANINES + 1ST PREMOLARS · −7° − 5° = −12°', C: '2ND PREMOLARS + MOLARS · −12° − 8° = −20°' }; if (op) sub = nm[op.z]; if (t >= TQ_DIST[0]) sub = 'TORQUE DISTRIBUTION · BOTH HALVES'; }
    if (blk === 'assess') { const A = AS; if (t < A.read[0]) sub = t < A.zoom[0] ? 'HOLD + TWIST · CANINE STEP (−5°)' : t < A.release[0] ? 'THE FLAT FACES TURN' : 'RELEASE · TWIST PLIER OFF';
      else if (t < A.sign[0]) { const r = READ.find((q) => t < q[1]) || READ[READ.length - 1]; sub = { 0: 'SCALE ON THE PLIER · 0° = CENTRAL AXIS', 7: 'INCISORS · −7°', 12: 'CANINES + 1ST PREMOLARS · −12°', 20: '2ND PREMOLARS + MOLARS · −20°' }[r[3]]; } else sub = 'POSITIVE vs NEGATIVE TORQUE'; }
    T(sub, 34, 392, { w: 700, a: subA, sp: 3, color: INK.blue });
    // bottom chips (instrument logic)
    const chips = [];
    if (blk === 'turret') {
      chips.push([TUR.groove[0] + 0.1, TUR.rodIn[0], 'SEAT THE WIRE EDGEWISE IN THE GROOVE']);
      chips.push([TUR.rodIn[0], TUR.psi[0][0] + 0.2, 'ROD PRESSES · SECTION TILTS IN THE GROOVE']);
      chips.push([TUR.psi[0][0] + 0.2, TUR.psi[1][0], 'THE ROD ROLLS THE WIRE ONTO THE DRUM']);
      chips.push([TUR.psi[1][0], TUR.psi[2][0], 'NO FLIP · NO RE-SEATING · SAME AXIS']);
      chips.push([TUR.psi[2][0], TUR.psi[4][0], 'EACH TURN FORMS MORE OF THE ARCH']);
      chips.push([TUR.psi[4][0], TUR.rodOut[0], 'ROLLED-BACK PART SPRINGS BACK (SCHEMATIC)']);
      chips.push([TUR.rodOut[0], TUR.form[0], 'ROD RETRACTED · WIRE LIFTED OUT']);
      chips.push([TUR.form[0] + 0.2, BLOCK.turret[1], 'SLIGHTLY WIDER THAN THE CARD · ENDS DISTAL']);
    }
    if (blk === 'base') {
      const S0 = BASE.st;
      chips.push([S0[0][0] + 0.1, S0[1][0], 'JAWS FLAT ON THE WIRE · READ ONLY']);
      chips.push([S0[1][0], S0[2][0], 'LATERAL SEGMENT · SAME −7°']);
      chips.push([S0[2][0], BLOCK.base[1], 'NO SEPARATE TORQUE STEP']);
    }
    if (blk === 'first') {
      chips.push([FO_IN[0] + 0.2, FO_IN[1], 'WIRE ON THE CARD · TEETH OUTLINED']);
      for (const op of FO_OPS) { const b = op.t0 + FO_PH.bend[0] * op.dur, o = op.t0 + FO_PH.open[0] * op.dur, e = op.t0 + op.dur; if (op.half < 0) { chips.push([op.t0 + 0.05, b, 'JAWS MESIAL · BEND FORMS DISTAL OF THE EDGE']); chips.push([b, o, 'MOVE THE FREE PART AROUND THE BEAK']); chips.push([o, e - 0.05, 'OPEN · COMPARE WITH THE BLUE OUTLINE']); } }
      chips.push([FO_OPS[6].t0, FO_OPS[11].t0 + FO_OPS[11].dur, 'RIGHT HALF DONE · LEFT HALF · MIRROR']);
      chips.push([FO_CHECK[0], BLOCK.first[1], 'RE-CHECK · TORQUE −7° KEPT · ARCH FLAT']);
    }
    if (blk === 'torque') {
      for (const op of TQ_OPS.filter((o) => !o.base)) { const b = op.t0 + TQ_PH.twist[0] * op.dur, r = op.t0 + TQ_PH.release[0] * op.dur, e = op.t0 + op.dur; if (op.half < 0) { chips.push([op.t0 + 0.05, b, 'HOLD MESIAL · TWIST DISTAL']); chips.push([b, r, 'ROTATE ABOUT THE WIRE AXIS']); chips.push([r, e - 0.1, 'RELEASE · SPRINGBACK']); } else chips.push([op.t0 + 0.05, e - 0.1, 'LEFT HALF · SAME LINGUAL CROWN TORQUE']); }
      chips.push([TQ_DIST[0] + 0.1, BLOCK.torque[1], 'ARCH CENTRELINE UNCHANGED']);
    }
    if (blk === 'assess') { const A = AS; chips.push([A.overview[0] + 0.2, A.zoom[0], 'ONE PLIER HOLDS · ONE TWISTS']); chips.push([A.zoom[0], A.release[0], 'ROTATION ABOUT THE LONG AXIS']); chips.push([A.release[0], A.read[0], 'HOLD STAYS ON THE WIRE']); chips.push([A.read[0], A.sign[0], 'VIEW ALONG THE WIRE · NO PERSPECTIVE']); chips.push([A.sign[0], BLOCK.assess[1], 'MOMENT ON THE TOOTH · NOT ON THE WIRE']); }
    if (blk === 'check') { chips.push([FC.down[0] + 0.3, FC.list[1], 'ORTHOGRAPHIC TOP VIEW · ON THE CARD']); chips.push([FC.list[1], BLOCK.check[1], 'WIRE SILVER · COLOURS = ZONE MARKERS']); }
    if (blk === 'clinic') { chips.push([CL.show[0] + 0.1, CL.tubes[1], 'CLOSED TUBE: ALONG ITS AXIS']); chips.push([CL.slots[0], CL.slots[1] + 0.2, 'OPEN SLOT: FROM THE LABIAL SIDE']); chips.push([CL.section[0] + 0.3, CL.section[0] + 1.3, 'PLAY FIRST · THEN THE WALLS ENGAGE']); chips.push([CL.section[0] + 1.3, BLOCK.clinic[1], 'WIRE TORQUE ≠ CLINICAL TORQUE EXPRESSION']); }
    for (const [a, b, s] of chips) { const al = win(t, a, b, 0.15, 0.15); if (al > 0.01) this.chip(s, 1615, al); }
    if (blk === 'clinic' && t >= CL.section[0]) this.text('NO GUARANTEED −7° / −12° / −20° TOOTH MOVEMENT', 24, 1545, { a: win(t, CL.section[0] + 0.5, BLOCK.clinic[1], 0.3, 0.2), w: 700, sp: 3, color: INK.sub });
    this.text('ILLUSTRATIVE · DEMO MODEL', 20, 1700, { a: 0.55 * aB, w: 600, sp: 3, color: INK.sub });
  }
  chip(s, y, a) {
    const x = this.ctx; x.save(); x.globalAlpha = a; x.font = `700 30px ${F}`; if ('letterSpacing' in x) x.letterSpacing = '2px'; const w = Math.min(980, x.measureText(s).width + 56);
    x.fillStyle = 'rgba(6,14,30,0.86)'; x.strokeStyle = 'rgba(120,180,255,0.35)'; x.lineWidth = 2; x.beginPath(); x.roundRect(W / 2 - w / 2, y - 40, w, 60, 16); x.fill(); x.stroke(); x.restore();
    this.text(s, 30, y + 1, { a, w: 700, sp: 2, max: 940 });
  }
  text(s, px, y, { w = 800, a = 1, color = '#ffffff', sp = 0, max = 960 } = {}) {
    const x = this.ctx; if (a <= 0.01) return; x.save(); x.globalAlpha = a; x.textAlign = 'center'; x.textBaseline = 'alphabetic';
    const fpx = fitFontPx(x, s, px, (q) => `${w} ${q}px ${F}`, sp, max); x.font = `${w} ${fpx}px ${F}`; if ('letterSpacing' in x) x.letterSpacing = `${sp}px`;
    x.shadowColor = 'rgba(0,0,0,0.85)'; x.shadowBlur = 16; x.fillStyle = color; x.fillText(s, W / 2 + sp / 2, y); x.restore();
  }
  // =================================================================================================================
  //  QA (same scene graph): penetrations of wire probes into instruments / appliances, wire length, measured angles
  // =================================================================================================================
  wireLength(S = this.wire.S) { let L = 0; for (let i = 1; i < S.length; i++) L += S[i].p.distanceTo(S[i - 1].p); return L; }
  qa(t) {
    this.renderTime(t); const r = { t, length: +this.wireLength().toFixed(3) }, probes = this.wire.probes(0.85, 2);
    const solids = [];
    if (this.tur.visible) for (const m of Object.values(this.turParts)) solids.push(worldTris(m));
    const beaks = (P) => { const out = []; P.traverse((o) => { if (o.isMesh && o.userData.beak) out.push(worldTris(o)); }); return out; };
    for (const P of [this.pF, this.pH, this.pT]) if (P.visible) solids.push(...beaks(P));
    if (this.dent.visible) for (const k of TEETH) { solids.push(worldTris(this.teeth[k].mesh)); for (const m of this.app[k].g.userData.solids) solids.push(worldTris(m)); }
    let pen = 0; const first = [];
    for (const S of solids) { const near = probes.filter((p) => S.box.distanceToPoint(p) < 0.01); for (const p of near) if (inside(S, p)) { pen++; if (first.length < 4) first.push([S.name, +p.s.toFixed(2)]); } }
    if (this.tur.visible) { const S = this.wire.S, A = S.filter((q, i) => i % 3 === 0 && q.s < -4), B = S.filter((q, i) => i % 3 === 0 && q.s > 4); let dm = 1e9; for (const p of A) for (const q of B) dm = Math.min(dm, p.p.distanceTo(q.p)); r.selfMin = +dm.toFixed(3); }
    r.pen = pen; r.first = first; if (this._jawQA) r.jaw = this._jawQA; if (this._flex && this.dent.visible) { r.flexRes = this._flex.last.map((v) => +v.toFixed(5)); r.slide = +this._flex.slide.toFixed(3); }
    if (this.card.visible) { let mn = 1e9; for (const q of this.wire.S) for (const v of [q.eb, q.en]) for (const sg of [1, -1]) { /* corners */ } for (let i = 0; i < this.wire.pos.length; i += 3) mn = Math.min(mn, this.wire.pos[i + 1] - this.cardTop); r.cardClear = +mn.toFixed(4); }
    // plier vs plier (torque): any beak vertex of one inside the other's beak
    if (this.pH.visible && this.pT.visible) { const A = beaks(this.pH), B = beaks(this.pT); let c = 0, dmin = 1e9; for (const a of A) for (const b of B) { for (let i = 0; i < a.v.length; i += 9) { const p = v3(a.v[i], a.v[i + 1], a.v[i + 2]); dmin = Math.min(dmin, b.box.distanceToPoint(p)); if (b.box.containsPoint(p) && inside(b, p)) c++; } } r.plierPlier = c; r.plierBoxGap = +dmin.toFixed(3); }
    return r;
  }
  angles() { this.renderTime(BLOCK.check[0] + 2); const out = {}; for (const k of [41, 42, 43, 44, 45, 46]) for (const h of [-1, 1]) out[`${h < 0 ? 4 : 3}${k % 10}`] = +measuredTorque(this.wire, h * TEETH_SIGMA[k]).deg.toFixed(2); return out; }
  grab(mime = 'image/jpeg', q = 0.95) { return this.out.toDataURL(mime, q); }
}
