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
import { FPS, DURATION, OUTRO_T0, BLOCK, TUR, FO_IN, FO_CHECK, FO_OPS, FO_PH, TQ_IN, TQ_MEAS, TQ_DIST, ZONES, TQ_OPS, TQ_PH, OVERTWIST, FC, CL, win, ph, clamp01, smooth, lerp } from './timeline.js';

const W = BRAND.width, H = BRAND.height, F = 'Montserrat, sans-serif', D2R = Math.PI / 180;
const INK = { blue: '#4AA3FF', dim: '#2478C7', amber: '#FF9A3C', teal: '#2DD4BF', red: '#E56B52', white: '#ffffff', sub: 'rgba(235,242,255,0.80)' };
const ZCOL = { 7: '#4AA3FF', 12: '#2DD4BF', 20: '#FF9A3C' };
const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const sm = (x) => smooth(clamp01(x));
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
    R.outputColorSpace = THREE.SRGBColorSpace; R.setClearColor(0x000000, 0);
    this.env = new THREE.PMREMGenerator(R).fromScene(new RoomEnvironment(), 0.035).texture; this.menv = studioEnv(R);
    this.cam = new THREE.PerspectiveCamera(30, W / H, 0.5, 2000);
    this.ocam = new THREE.OrthographicCamera(-10, 10, 10, -10, 0.5, 2000);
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
  /** wrapped curvature on one half: drum arc over [0, RC psi] */
  kWrap(half, psi) { const L = this.RC * psi, f = winFn(0, L, 0.05); return (i) => (this.half[i] === half || this.d[i] < 1e-9 ? -(1 / this.RC) * f(this.d[i]) : 0); }

  /** full wire state at time t: kappa, theta (+ extra info for the instruments) */
  stateAt(t) {
    const ws = this.ws, n = ws.n, k = ws.kap, th = ws.th, info = {};
    k.fill(0); th.fill(0);
    if (t >= BLOCK.turret[0]) {
      // --- turret: half 1 (patient right, sigma < 0), then half 2
      const T = TUR, PHI = this.PHI;
      const half = (h, wrap, back, sb) => {
        if (t < wrap[0]) return;
        const psi = PHI * sm(ph(t, wrap)), r = sm(ph(t, sb)), kw = this.kWrap(h, psi);
        for (let i = 0; i < n; i++) { if (this.half[i] !== h) continue; const a = kw(i), b = this.kT[i]; k[i] += t < sb[0] ? a : lerp(-(1 / this.RC) * winFn(0, this.RC * PHI, 0.05)(this.d[i]), b, r); }
      };
      half(-1, T.wrap1, T.back1, T.sb1); half(+1, T.wrap2, T.back2, T.sb2);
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
  /** turret pose + wire placement at time t */
  turretPose(t) {
    const T = TUR, PHI = this.PHI, L2 = this.ws.L / 2;
    let psi = 0;
    if (t < T.back1[1]) psi = PHI * sm(ph(t, T.wrap1)) * (1 - sm(ph(t, T.back1)));
    else if (t >= T.wrap2[0] && t < T.back2[1]) psi = PHI * sm(ph(t, T.wrap2)) * (1 - sm(ph(t, T.back2)));
    let sc = 0;                                              // wire coordinate at the contact under the rod
    if (t < T.thread1[1]) sc = L2 * (1 - sm(ph(t, T.thread1)));
    else if (t < T.un1[0]) sc = 0; else if (t < T.thread2[0]) sc = L2 * sm(ph(t, T.un1));
    else if (t < T.thread2[1]) sc = L2 * (1 - sm(ph(t, T.thread2))); else if (t < T.un2[0]) sc = 0; else sc = L2 * sm(ph(t, T.un2));
    const lift = 36 * (sm(ph(t, T.lift)) - sm(ph(t, T.lower))) + 42 * sm(ph(t, [T.out[0] + 0.18, T.out[1]]));
    const flip = Math.PI * (t >= T.lift[0] ? sm(ph(t, T.flip)) : 0) + (t >= T.lower[1] ? 0 : 0);
    const flipped = t >= T.flip[1];
    const Rz = new THREE.Matrix4().makeTranslation(XG, 0, 0).multiply(new THREE.Matrix4().makeRotationZ(t >= T.flip[0] ? (flipped ? Math.PI : flip) : 0)).multiply(new THREE.Matrix4().makeTranslation(-XG, 0, 0));
    const slide = 8 * sm(ph(t, [T.out[0], T.out[0] + 0.18])), dirW = v3(-1, 0, 0).transformDirection(new THREE.Matrix4().multiplyMatrices(Rz, this.Mt));
    const M = new THREE.Matrix4().makeTranslation(dirW.x * slide, dirW.y * slide, dirW.z * slide).multiply(new THREE.Matrix4().makeTranslation(0, 0, lift)).multiply(Rz).multiply(this.Mt);
    const i = this.ws.idx(sc);
    return { psi, sc, M, anchor: { i, x: 0, z: this.RC, h: 0 }, lift, flipped };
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
        const sb = P(-40, zB + 3), se = P(-30, zB + 3); x.strokeStyle = '#fff'; x.lineWidth = 4; x.beginPath(); x.moveTo(...sb); x.lineTo(...se); x.moveTo(sb[0], sb[1] - 10); x.lineTo(sb[0], sb[1] + 10); x.moveTo(se[0], se[1] - 10); x.lineTo(se[0], se[1] + 10); x.stroke();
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
    const Y = f.en.clone().multiplyScalar(op.half), Z = f.eb.clone().negate();
    return { ...this.rig(this.pF, f.p, Y, Z, { back: 14 * clamp01(ap), open }), f, s: sg };
  }
  placeTQ(op, S, t) {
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
    const H1 = this.rig(this.pH, fh.p, fh.eb.clone().multiplyScalar(-h), fh.en.clone().negate(), { splay: SPLAY, back, open });
    const T1 = this.rig(this.pT, ft.p, ebT.clone().multiplyScalar(h), enT.clone().negate(), { splay: SPLAY, back, open });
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
    let cam;
    if (t < BLOCK.hook[1]) cam = this.renderHook(t);
    else if (t < BLOCK.turret[1]) cam = this.renderTurret(t);
    else if (t < BLOCK.first[1]) cam = this.renderFirst(t);
    else if (t < BLOCK.torque[1]) cam = this.renderTorque(t);
    else if (t < BLOCK.check[1]) cam = this.renderCheck(t);
    else cam = this.renderClinic(t);
    this.renderer.render(this.scene, cam); this.camUsed = cam;
    x.drawImage(this.renderer.domElement, 0, 0, W, H);
    const cuts = [BLOCK.turret[0], BLOCK.first[0], BLOCK.torque[0], BLOCK.check[0], BLOCK.clinic[0], 1.5];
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
  ortho(dir, tg, half, up) { const c = this.ocam; c.left = -half * W / H; c.right = half * W / H; c.top = half; c.bottom = -half; c.position.copy(tg).addScaledVector(dir, 400); c.up.copy(up); c.lookAt(tg); c.near = 1; c.far = 1200; c.updateProjectionMatrix(); c.updateMatrixWorld(); return c; }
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
    this.tur.visible = true; this.stateAt(t); const P = this.turretPose(t);
    this.turRight.rotation.x = P.psi; this.turRight.updateMatrixWorld(true);
    const S = this.ws.samples({ M: P.M, anchor: P.anchor }); this.wire.update(S); this.S = S; this.turP = P;
    // camera: overview while threading / flipping, close on the groove while wrapping
    const close = clamp01(win(t, TUR.hold1[0], TUR.un1[0], 0.35, 0.3) + win(t, TUR.thread2[1] - 0.2, TUR.un2[0], 0.3, 0.3));
    const out = sm(ph(t, TUR.out));
    const tg = v3(lerp(-2, 1, close), lerp(10, 4.5, close), lerp(2, 1.5, close)).add(v3(0, 24 * out, 20 * out));
    const pos = tg.clone().add(v3(lerp(-62, -34, close), lerp(-118, -84, close), lerp(70, 54, close)).multiplyScalar(lerp(1, 1.25, out)));
    const cam = this.look(pos, tg, v3(0, 0, 1), 32);
    // circular rotation arrow around the turret axis while the right knob turns
    const wrapA = Math.max(win(t, TUR.wrap1[0], TUR.wrap1[1], 0.15, 0.15), win(t, TUR.wrap2[0], TUR.wrap2[1], 0.15, 0.15));
    const backA = Math.max(win(t, TUR.back1[0], TUR.back1[1], 0.1, 0.1), win(t, TUR.back2[0], TUR.back2[1], 0.1, 0.1));
    if (wrapA > 0.01) this.ov.push((x, c) => this.axisArrow(x, c, 9, 13.5, P.psi, +1, wrapA));
    if (backA > 0.01) this.ov.push((x, c) => this.axisArrow(x, c, 9, 13.5, P.psi, -1, backA * 0.7));
    return cam;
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
  renderFirst(t) {
    this.card.visible = true; this.stateAt(t);
    const op = this.foOp(t); let lift = 0;
    if (op) { const u = (t - op.t0) / op.dur; lift = LIFT_FO * (sm((u - FO_PH.approach[1] + 0.06) / 0.08) - sm((u - FO_PH.open[1]) / 0.08)); }
    const drop = 6 * (1 - sm(ph(t, FO_IN)));
    const S = this.cardSamples(lift + drop); this.wire.update(S); this.S = S;
    // ghost of the shape before the active bend
    if (op) {
      const u = (t - op.t0) / op.dur;
      if (u > FO_PH.close[0] && u < FO_PH.open[1]) { const keep = this.ws.clone(); this.stateAt(op.t0 + 0.001); const G = this.cardSamples(lift); this.ghost.update(G); this.ghost.mesh.visible = true; this.ws.copy(keep); }
      const pl = this.placeFO(op, S, t); this.foPl = pl;
      const w = this.D.windows[op.win], bendA = win(u, FO_PH.bend[0] - 0.02, FO_PH.bend[1] + 0.05, 0.05, 0.08);
      if (bendA > 0.01) this.ov.push((x, c) => this.bendArrow(x, c, pl.f, op, w, bendA));
      this.ov.push((x, c) => this.gripMark(x, c, pl.f.p, win(u, FO_PH.approach[1] - 0.06, FO_PH.open[1], 0.06, 0.06)));
    }
    // camera: oblique orthographic top view from the labial side of the working segment (plier leans into the arch)
    const focus = this.foFocus(t), f = frameAtS(this.formedS, focus.s), lab = f.n0.clone().setY(0).normalize();
    const dir = v3(0, 1, 0).multiplyScalar(Math.cos(focus.tilt)).addScaledVector(lab, Math.sin(focus.tilt)).normalize();
    const tg = f.p.clone().lerp(v3(0, this.y0, this.z0 - 22), focus.wide).add(v3(0, 0, 0));
    return this.ortho(dir, tg, lerp(focus.half, 44, focus.wide), v3(0, 0, 1).addScaledVector(dir, -dir.z).normalize());
  }
  foFocus(t) {
    const ops = FO_OPS, wide = Math.max(1 - sm(ph(t, [FO_IN[1] - 0.25, FO_IN[1] + 0.15])), sm(ph(t, [FO_CHECK[0] - 0.1, FO_CHECK[1] - 0.05])), win(t, ops[6].t0 - 0.35, ops[6].t0 + 0.25, 0.25, 0.25) * 0.9);
    const sOf = (o) => o.half * (this.D.windows[o.win].a + 2.5);
    let s = sOf(ops[0]); for (let i = 0; i < ops.length; i++) { const o = ops[i], nx = ops[i + 1]; if (t >= o.t0) s = nx && t > nx.t0 - 0.3 ? lerp(sOf(o), sOf(nx), sm((t - (nx.t0 - 0.3)) / 0.3)) : sOf(o); }
    return { s, wide, tilt: 24 * D2R, half: 23 };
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
    this.stateAt(t); const inA = sm(ph(t, TQ_IN));
    this.card.visible = t < TQ_IN[1]; const S = this.cardSamples(LIFT_TQ * inA); this.wire.update(S); this.S = S;
    const op = this.tqOp(t); let tg, pos, up = v3(0, 1, 0);
    if (op && !(t >= TQ_MEAS[0] && t < TQ_MEAS[1])) {
      const pl = this.placeTQ(op, S, t); this.tqPl = pl; const Z = ZONES[op.z];
      const mid = pl.fh.p.clone().lerp(pl.ft.p, 0.5), lab = pl.fh.n0.clone().setY(0).normalize(), along = pl.fh.t.clone().multiplyScalar(op.half);
      tg = mid.clone().addScaledVector(lab, 5.0).add(v3(0, 0.0, 0));
      pos = tg.clone().addScaledVector(v3(0, 1, 0), 118).addScaledVector(lab, -40).addScaledVector(along, -12); up = lab.clone().negate();
      const twA = win(pl.u, TQ_PH.twist[0] - 0.03, TQ_PH.release[1], 0.05, 0.08);
      if (twA > 0.01) this.ov.push((x, c) => this.twistArrow(x, c, pl.ft, op.half, twA, pl.tw));
      this.ov.push((x, c) => this.tag(x, c, pl.H1.o.clone().addScaledVector(pl.H1.Z, -9), 'HOLD', '#ffffff', win(pl.u, 0.2, 0.95, 0.06, 0.08)));
      this.ov.push((x, c) => this.tag(x, c, pl.T1.o.clone().addScaledVector(pl.T1.Z, -9), 'TWIST', INK.amber, win(pl.u, 0.2, 0.95, 0.06, 0.08)));
    } else if (t >= TQ_MEAS[0] && t < TQ_MEAS[1]) {
      const f = frameAtS(S, -TEETH_SIGMA[41]); tg = f.p.clone(); const along = f.t.clone();
      pos = tg.clone().addScaledVector(along, -lerp(26, 18, sm(ph(t, TQ_MEAS)))).add(v3(0, 6, 0)).addScaledVector(f.n0, 8);
      this.ov.push((x) => this.sectionPanel(x, -TEETH_SIGMA[41], { a: win(t, TQ_MEAS[0], TQ_MEAS[1], 0.3, 0.25), base: 0, d: 7, y: 1210 }));
    } else if (t >= TQ_DIST[0]) {
      tg = v3(0, this.y0 + LIFT_TQ, this.z0 - 24); pos = tg.clone().add(v3(0, 150, -40)); up = v3(0, 0, 1);
      this.ov.push((x) => this.thetaChart(x, win(t, TQ_DIST[0], TQ_DIST[1] + 0.3, 0.3, 0.2)));
    } else { const f = frameAtS(S, -1.0); tg = f.p.clone().addScaledVector(f.n0, 6); pos = tg.clone().add(v3(-30, 90, 40)); }
    const cam = this.look(pos, tg, up, 30);
    if (!this._camPrev || Math.abs(t - this._tPrev) > 0.2) this._camPrev = null;
    return cam;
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
  sectionPanel(x, s, { a = 1, base = 0, d = 0, y = 1250, cx = W / 2, scale = 330, title = 'RESIDUAL ANGLE', small = false, col = INK.blue } = {}) {
    if (a <= 0.01) return; const m = measuredTorque(this.wire, s), q = m.q;
    const P2 = (p) => { const r = p.clone().sub(m.c); return [cx + r.dot(q.n0) * scale, y - r.dot(q.b0) * scale]; };
    x.save(); x.globalAlpha = a;
    const pw = small ? 300 : 820, phh = small ? 330 : 470; x.fillStyle = 'rgba(4,10,24,0.86)'; x.strokeStyle = 'rgba(120,180,255,0.30)'; x.lineWidth = 2; x.beginPath(); x.roundRect(cx - pw / 2, y - phh / 2 - 20, pw, phh, 22); x.fill(); x.stroke();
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
    x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.fillStyle = col; x.font = `800 ${small ? 44 : 64}px ${F}`; x.fillText(`${m.deg.toFixed(1)}°`, cx, y + (small ? 120 : 175));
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
    for (const d of [7, 12, 20]) { x.setLineDash([8, 8]); x.strokeStyle = ZCOL[d]; x.globalAlpha = a * 0.6; x.beginPath(); x.moveTo(x0, Y(d)); x.lineTo(x1, Y(d)); x.stroke(); x.setLineDash([]); x.globalAlpha = a; x.fillStyle = ZCOL[d]; x.font = `800 26px ${F}`; x.textAlign = 'right'; x.fillText(`${d}°`, x0 - 8, Y(d) + 9); }
    x.strokeStyle = '#ffffff'; x.lineWidth = 5; x.beginPath(); for (let i = 0; i < ws.n; i += 4) { const px = X(ws.sig[i]), py = Y(ws.th[i] / D2R); i ? x.lineTo(px, py) : x.moveTo(px, py); } x.stroke();
    x.font = `700 20px ${F}`; x.textAlign = 'center'; x.fillStyle = 'rgba(235,242,255,0.7)';
    for (const k of TEETH) { const sg = +k[0] === 4 ? -1 : 1, s = sg * TEETH_SIGMA[+k[1] === 6 ? 46 : 40 + +k[1]]; x.fillText(k, X(s), yb + 34); }
    x.fillStyle = '#fff'; x.font = `800 26px ${F}`; if ('letterSpacing' in x) x.letterSpacing = '3px'; x.fillText('SECTION ANGLE ALONG THE WIRE', W / 2, yt - 48);
    x.restore();
  }

  // ---------------- FINAL CHECK ----------------
  renderCheck(t, { hook = false, u = 0 } = {}) {
    this.card.visible = true; this.stateAt(Math.max(t, BLOCK.torque[1] - 1e-3));
    const rest = (WIRE.w / 2) * Math.cos(20 * D2R) + (WIRE.d / 2) * Math.sin(20 * D2R) - WIRE.w / 2 + 0.002;   // torqued wire rests on its corners
    const lift = rest + (hook ? 0 : (LIFT_TQ - rest) * (1 - sm(ph(t, FC.down))));
    const S = this.cardSamples(lift); this.wire.update(S); this.S = S;
    const k = hook ? 0.35 + 0.4 * u : sm(ph(t, FC.cam));
    const tg = v3(0, this.y0, this.z0 - 24 + 4 * k), dir = v3(0, 1, 0).multiplyScalar(Math.cos(k * 52 * D2R)).add(v3(0, 0, -Math.sin(k * 52 * D2R))).normalize();
    const cam = this.look(tg.clone().addScaledVector(dir, lerp(300, 205, k)), tg, v3(0, 0, 1).addScaledVector(dir, -dir.z).normalize(), lerp(19, 24, k));
    const segA = hook ? 1 : win(t, FC.down[1] - 0.2, BLOCK.check[1] + 0.3, 0.4, 0.2);
    this.ov.push((x, c) => this.segments(x, c, S, segA));
    if (!hook) {
      const sa = win(t, FC.sections[0], FC.sections[1] + 0.3, 0.35, 0.2);
      this.ov.push((x) => { const spec = [[-TEETH_SIGMA[41], 'INCISORS', 7], [-TEETH_SIGMA[43], 'CANINE', 12], [-TEETH_SIGMA[45], '2ND PREMOLAR', 20]];
        spec.forEach(([s, name, z], i) => this.sectionPanel(x, s, { a: sa, y: 1400, cx: W / 2 + (i - 1) * 330, scale: 170, small: true, title: name, col: ZCOL[z] })); });
    }
    return cam;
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
    if (t >= CL.section[0]) this.ov.push((x) => this.toothSection(x, '45', win(t, CL.section[0], BLOCK.clinic[1] + 0.5, 0.35, 0.3)));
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
  toothSection(x, k, a) {
    if (a <= 0.01) return; const ap = this.app[k], Mw = ap.Mw, o = v3().setFromMatrixPosition(Mw), X = v3().setFromMatrixColumn(Mw, 0).normalize(), Y = v3(0, 1, 0), Z = v3().setFromMatrixColumn(Mw, 2).normalize();
    if (!this._secCache) this._secCache = {};
    const slice = (mesh) => { const T = worldTris(mesh), v = T.v, tr = T.tris, seg = []; const dist = (j) => (v[3 * j] - o.x) * X.x + (v[3 * j + 1] - o.y) * X.y + (v[3 * j + 2] - o.z) * X.z; const P = (j) => v3(v[3 * j], v[3 * j + 1], v[3 * j + 2]);
      for (let q = 0; q < tr.length; q += 3) { const ids = [tr[q], tr[q + 1], tr[q + 2]], ds = ids.map(dist), pts = []; for (let e = 0; e < 3; e++) { const i1 = ids[e], i2 = ids[(e + 1) % 3], d1 = ds[e], d2 = ds[(e + 1) % 3]; if ((d1 > 0) !== (d2 > 0)) { const u = d1 / (d1 - d2); pts.push(P(i1).lerp(P(i2), u)); } } if (pts.length === 2) seg.push(pts); }
      return seg.map(([p, q]) => [[p.clone().sub(o).dot(Z), p.clone().sub(o).dot(Y)], [q.clone().sub(o).dot(Z), q.clone().sub(o).dot(Y)]]); };
    const key = k; if (!this._secCache[key]) this._secCache[key] = { tooth: slice(this.teeth[k].mesh), body: slice(ap.g.userData.body), base: slice(ap.g.userData.base) };
    const C = this._secCache[key], cx = W / 2 + 40, cy = 1160, sc = 46;
    x.save(); x.globalAlpha = a; x.fillStyle = 'rgba(4,10,24,0.9)'; x.strokeStyle = 'rgba(120,180,255,0.3)'; x.lineWidth = 2; x.beginPath(); x.roundRect(90, cy - 430, W - 180, 760, 24); x.fill(); x.stroke();
    const draw = (segs, col, lw) => { x.strokeStyle = col; x.lineWidth = lw; x.beginPath(); for (const [p, q] of segs) { x.moveTo(cx + p[0] * sc, cy - p[1] * sc); x.lineTo(cx + q[0] * sc, cy - q[1] * sc); } x.stroke(); };
    x.save(); x.beginPath(); x.roundRect(90, cy - 430, W - 180, 760, 24); x.clip();
    draw(C.tooth, 'rgba(245,238,225,0.9)', 2.5); draw(C.base, 'rgba(180,186,195,0.9)', 2); draw(C.body, 'rgba(225,230,236,0.95)', 2.5);
    // wire section (ring of the 3D mesh nearest the bracket centre)
    const m = measuredTorque(this.wire, ap.sigma); x.fillStyle = 'rgba(214,220,228,0.95)'; x.strokeStyle = '#fff'; x.lineWidth = 2; x.beginPath(); m.ring.forEach((p, i) => { const r = p.clone().sub(o); const u = cx + r.dot(Z) * sc, w = cy - r.dot(Y) * sc; i ? x.lineTo(u, w) : x.moveTo(u, w); }); x.closePath(); x.fill(); x.stroke();
    // amber circular arrow: torque couple on the bracket (direction only)
    const c0 = m.c.clone().sub(o), ccx = cx + c0.dot(Z) * sc, ccy = cy - c0.dot(Y) * sc, r = 58; x.strokeStyle = INK.amber; x.lineWidth = 7; x.beginPath(); x.arc(ccx, ccy, r, 0.3, 0.3 + 4.4, false); x.stroke();
    const e = 0.3 + 4.4, ex = ccx + r * Math.cos(e), ey = ccy + r * Math.sin(e), tg = e + Math.PI / 2; x.fillStyle = INK.amber; x.beginPath(); x.moveTo(ex + 10 * Math.cos(tg), ey + 10 * Math.sin(tg)); x.lineTo(ex - 24 * Math.cos(tg - 0.5), ey - 24 * Math.sin(tg - 0.5)); x.lineTo(ex - 24 * Math.cos(tg + 0.5), ey - 24 * Math.sin(tg + 0.5)); x.fill();
    x.restore();
    x.textAlign = 'center'; x.fillStyle = 'rgba(235,242,255,0.85)'; x.font = `700 24px ${F}`; if ('letterSpacing' in x) x.letterSpacing = '2px';
    x.fillText(`SECTION ${k} · TOOTH + BRACKET + WIRE`, W / 2, cy - 385); x.fillStyle = 'rgba(255,255,255,0.6)'; x.font = `600 20px ${F}`; x.fillText('LABIAL →', cx + 300, cy + 300); x.fillText('OCCLUSAL ↑', cx - 330, cy - 330);
    x.restore(); this.secTorque = m.deg;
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
    const head = { turret: ['TURRET FORMING', 'GROOVE 0.0216″ · 0° FLOOR'], first: ['FIRST-ORDER BENDS', 'ARCH CARD · TWEED PLIER'], torque: ['PROGRESSIVE TORQUE', 'HOLD + TWIST · TWO TWEED PLIERS'], check: ['FINAL CHECK', 'RESIDUAL SECTION ANGLES'], clinic: ['CLINICAL APPLICATION', 'TUBES · SLOTS · PLAY'] }[blk];
    T(head[0], 54, 330, { a: aB, sp: 5 });
    let sub = head[1], subA = aB;
    if (blk === 'first') { const op = this.foOp(t) || FO_OPS.find((o) => t < o.t0); if (op && t >= FO_IN[1] - 0.2 && t < FO_CHECK[0]) sub = `${op.step} · ${op.name}`; }
    if (blk === 'torque') { const op = this.tqOp(t); const nm = { A: 'INCISORS · 7°', B: 'CANINES + 1ST PREMOLARS · 7° + 5° = 12°', C: '2ND PREMOLARS + MOLARS · 12° + 8° = 20°' }; if (op && !(t >= TQ_MEAS[0] && t < TQ_MEAS[1])) sub = nm[op.z]; if (t >= TQ_MEAS[0] && t < TQ_MEAS[1]) sub = 'MEASURE THE RESIDUAL ANGLE'; if (t >= TQ_DIST[0]) sub = 'TORQUE DISTRIBUTION'; }
    T(sub, 34, 392, { w: 700, a: subA, sp: 3, color: INK.blue });
    // bottom chips (instrument logic)
    const chips = [];
    if (blk === 'turret') {
      chips.push([TUR.thread1[0] + 0.1, TUR.hold1[1], 'MIDPOINT UNDER THE GUIDE ROD']);
      chips.push([TUR.wrap1[0], TUR.back1[1], 'LEFT KNOB HOLDS · RIGHT KNOB ROTATES']);
      chips.push([TUR.sb1[0], TUR.un1[1], 'RELEASE · SPRINGBACK (SCHEMATIC)']);
      chips.push([TUR.lift[0], TUR.thread2[1], 'TURN THE WIRE OVER · SECOND HALF']);
      chips.push([TUR.wrap2[0], TUR.back2[1], 'SAME GROOVE · SAME DIRECTION']);
      chips.push([TUR.sb2[0], BLOCK.turret[1], 'PRE-FORMED ARCH']);
    }
    if (blk === 'first') {
      chips.push([FO_IN[0] + 0.2, FO_IN[1], 'PRE-FORMED WIRE vs CARD LINE']);
      for (const op of FO_OPS) { const g = op.t0 + FO_PH.approach[1] * op.dur, b = op.t0 + FO_PH.bend[0] * op.dur, e = op.t0 + FO_PH.open[1] * op.dur; if (op.half < 0) { chips.push([op.t0 + 0.05, b, 'GRIP · DISTAL OF THE JAW BENDS']); chips.push([b, e, 'BEND AROUND THE BEAK EDGE']); } }
      chips.push([FO_OPS[6].t0, FO_OPS[11].t0 + FO_OPS[11].dur, 'SECOND HALF · MIRROR']);
      chips.push([FO_CHECK[0], BLOCK.first[1], 'CUSPID ON THE LINE · DEMO MODEL']);
    }
    if (blk === 'torque') {
      for (const op of TQ_OPS) { const b = op.t0 + TQ_PH.twist[0] * op.dur, r = op.t0 + TQ_PH.release[0] * op.dur, e = op.t0 + op.dur; if (op.half < 0 || op.z === 'A') { chips.push([op.t0 + 0.05, b, 'HOLD MESIAL · TWIST DISTAL']); chips.push([b, r, 'ROTATE ABOUT THE WIRE AXIS']); chips.push([r, e - 0.1, 'RELEASE · SPRINGBACK']); } else chips.push([op.t0 + 0.05, e - 0.1, 'SECOND HALF · SAME LINGUAL CROWN TORQUE']); }
      chips.push([TQ_DIST[0] + 0.1, BLOCK.torque[1], 'ARCH CENTRELINE UNCHANGED']);
    }
    if (blk === 'check') chips.push([FC.down[0] + 0.3, BLOCK.check[1], 'WIRE SILVER · COLOURS = ZONE MARKERS']);
    if (blk === 'clinic') { chips.push([CL.show[0] + 0.1, CL.tubes[1], 'CLOSED TUBE: ALONG ITS AXIS']); chips.push([CL.slots[0], CL.slots[1] + 0.2, 'OPEN SLOT: FROM THE LABIAL SIDE']); chips.push([CL.section[0] + 0.3, BLOCK.clinic[1], 'EXPRESSION LIMITED BY SLOT PLAY']); }
    for (const [a, b, s] of chips) { const al = win(t, a, b, 0.15, 0.15); if (al > 0.01) this.chip(s, 1615, al); }
    if (blk === 'clinic' && t >= CL.section[0]) this.text('NO GUARANTEED TOOTH MOVEMENT', 26, 1545, { a: win(t, CL.section[0] + 0.5, BLOCK.clinic[1], 0.3, 0.2), w: 700, sp: 3, color: INK.sub });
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
    r.pen = pen; r.first = first; if (this._flex && this.dent.visible) { r.flexRes = this._flex.last.map((v) => +v.toFixed(5)); r.slide = +this._flex.slide.toFixed(3); }
    if (this.card.visible) { let mn = 1e9; for (const q of this.wire.S) for (const v of [q.eb, q.en]) for (const sg of [1, -1]) { /* corners */ } for (let i = 0; i < this.wire.pos.length; i += 3) mn = Math.min(mn, this.wire.pos[i + 1] - this.cardTop); r.cardClear = +mn.toFixed(4); }
    // plier vs plier (torque): any beak vertex of one inside the other's beak
    if (this.pH.visible && this.pT.visible) { const A = beaks(this.pH), B = beaks(this.pT); let c = 0, dmin = 1e9; for (const a of A) for (const b of B) { for (let i = 0; i < a.v.length; i += 9) { const p = v3(a.v[i], a.v[i + 1], a.v[i + 2]); dmin = Math.min(dmin, b.box.distanceToPoint(p)); if (b.box.containsPoint(p) && inside(b, p)) c++; } } r.plierPlier = c; r.plierBoxGap = +dmin.toFixed(3); }
    return r;
  }
  angles() { this.renderTime(BLOCK.check[0] + 2); const out = {}; for (const k of [41, 42, 43, 44, 45, 46]) for (const h of [-1, 1]) out[`${h < 0 ? 4 : 3}${k % 10}`] = +measuredTorque(this.wire, h * TEETH_SIGMA[k]).deg.toFixed(2); return out; }
  grab(mime = 'image/jpeg', q = 0.95) { return this.out.toDataURL(mime, q); }
}
