// CK WIRE LAB · EP04 — HOW TO BEND A HELICAL BULBOUS LOOP? Step-by-step fabrication from the author's handout
// ("Helical bulbous loop exercise", items 1-11), a final check (front, angled view of the 1.5 turns, top view for flatness)
// and a short clinical application (space closure, time-lapse).
// ONE wire (SS 0.020 x 0.025 in), ONE instrument (Tweed omega loop bending plier: round beak with three graduated sections
// + concave beak), a marking pencil and a millimetre ruler. No voice-over, no force values.
//
// Bench world: x right, y up, wire plane z = 0, +z toward the camera (beak tips). The fixed arm lies on the left.
// Camera from the front (+z), tilted 10 deg from below (ortho); it turns to an angled view to show the real 3D helix and to a
// view from above (flatness). Evidence: fabrication = ILLUSTRATIVE kinematics (plastic bends formed at the tool).
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { BRAND, backgroundCanvas, drawOutro } from '/legacy/ck-biomechanics-3d/ck-core/web/brand.js';
import { drawTopCaption } from '/legacy/ck-biomechanics-3d/ck-core/web/caption.js';
import { fitFontPx } from '/legacy/ck-biomechanics-3d/ck-core/web/kinetic.js';
import { studioEnv } from '/engines/wire-lab/stage.js';
import { wireMaterial } from '/engines/wire-lab/wiremesh.js';
import { LIBRARY } from '/engines/wire-lab/pliers.js';
import { worldTris, penetrations } from '/engines/wire-lab/qa.js';
import { project, arrow, pxPerMm } from '/engines/wire-lab/overlay.js';
import { buildHelix, integrate, frames, finalDims, selfClearance, D2R } from './helix.js';
import { WireMesh3 } from './wiremesh3.js';
import { Clinic } from './clinic.js';
import { FPS, OUTRO_T0, SC, isClinic, MARK1, MARK2, OPS, SYM, CHECK, HOOK, WRAP_A, STEPS, TYPE, clamp01, smooth, easeInOut, easeOut, lerp, win } from './timeline.js';

const W = BRAND.width, H = BRAND.height, F = 'Montserrat, sans-serif';
const SPEC = '../assets/helix.json';
const INK = { blue: '#4AA3FF', blue2: '#2478C7', orange: '#FF9A3C', red: '#E56B52', white: '#ffffff', sub: 'rgba(235,242,255,0.78)' };
const PHI_OPEN = 9 * D2R, BACK = 2.3, TILT = -10;
// opening on approach / release: small where the concave jaw works between the legs (coil grip G, base grip D)
const openOf = (grip, id) => (grip === 'G' || id === 'D' ? 4 * D2R : PHI_OPEN);
// bend sign (+1: round beak on the left of the running direction = centre of a left turn)
const SIG = { F: +1, T: -1, P: -1, D: +1 };
// which jaw opens on release: the concave beak (the round beak stays inside the bend). At D (V2: neck almost closed)
// the concave beak closes on the OUTER side of the first leg, so the jaws clamp both legs at the loop base and keep the
// neck narrow while the distal leg is bent. The plier always slides off along the beak axis before it opens.
const OPENS_BEAK = { F: false, T: false, P: false, D: false };
const PLATE_Y = 1560;
const two = (n) => String(n).padStart(2, '0');
function keyed(keys, t) {
  if (t <= keys[0][0]) return keys[0][1]; for (let i = 0; i + 1 < keys.length; i++) { const [a, va] = keys[i], [b, vb] = keys[i + 1]; if (t <= b) return lerp(va, vb, smooth((t - a) / Math.max(1e-6, b - a))); }
  return keys[keys.length - 1][1];
}

export class Film {
  constructor() { this.out = document.createElement('canvas'); this.out.width = W; this.out.height = H; this.ctx = this.out.getContext('2d'); }

  async init() {
    const R = this.renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, alpha: true });
    R.setSize(W, H, false); R.setPixelRatio(1); R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.12;
    R.outputColorSpace = THREE.SRGBColorSpace; R.localClippingEnabled = true; R.setClearColor(0x000000, 0);
    const pm = new THREE.PMREMGenerator(R); this.env = pm.fromScene(new RoomEnvironment(), 0.035).texture; this.menv = studioEnv(R);
    this.bgC = backgroundCanvas();
    this.spec = await fetch(new URL(SPEC, import.meta.url)).then((x) => x.json());
    this.O = buildHelix(this.spec); this.sec = this.O.sec; this.dims = finalDims(this.O);
    this.R = { F: this.O.RF, T: this.O.Rc, P: this.O.Rc, D: this.O.RD };
    const pl = this.spec.plier; this.SEL = { F: 0, T: 1, P: 1, D: 0 };   // plier instance: 0 = tip section (F, D), 1 = held 3.0 mm from the end (helix)
    this.rBeak = { F: pl.section_d_mm[pl.section_first] / 2, T: pl.section_d_mm[pl.section_coil] / 2, P: pl.section_d_mm[pl.section_coil] / 2, D: pl.section_d_mm[pl.section_distal] / 2 };
    this.sM2 = this.O.S.T + (this.spec.mark_mm - this.O.markAlong);   // material point 5.5 mm from the first-bend vertex (= helix start)
    this.sG = this.O.S.T + this.O.Rc * WRAP_A * D2R;                   // second grip on the coil
    // solved angles into the schedule (the timeline holds the timing only)
    OPS[3].dTh = -(this.O.W / D2R - WRAP_A); OPS[4].dTh = this.O.B[2].final / D2R; OPS[6].dTh = this.O.aD / D2R;
    this.schedule();
    this.clampD();
    this.buildBench();
    this.W = W; this.H = H; await this.buildClinic();   // V3: clinical application (separate scene, after the approved part)
    this.buildCards();
    await Promise.all([document.fonts.load(`800 60px ${F}`), document.fonts.load(`600 30px ${F}`), document.fonts.load('500 28px Inter')]);
  }

  // =================================================================================================================
  //  SCHEDULE: bend angles (sum of increments per bend, eased over each bend window) and plier stations
  // =================================================================================================================
  schedule() {
    this.bends = OPS.filter((o) => o.bend_t && o.dTh).map((o) => ({ id: o.bend, d: o.dTh * D2R, t0: o.bend_t[0], t1: o.bend_t[1], step: o.step }));
    const T = []; let cur = null, gr = null;
    for (const o of OPS) {
      if (o.in) { T.push({ k: 'in', t0: o.in[0], t1: o.in[1], to: o.bend, grip: o.grip }); cur = o.bend; gr = o.grip; }
      if (o.close) T.push({ k: 'close', t0: o.close[0], t1: o.close[1], to: o.bend, grip: o.grip });
      if (o.bend_t) T.push({ k: 'hold', t0: o.bend_t[0], t1: o.bend_t[1], to: cur, grip: gr });
      if (o.out) T.push({ k: 'out', t0: o.out[0], t1: o.out[1], from: cur, grip: gr });
    }
    this.track = T;
  }
  /** D grip (V2): opening of the concave jaw so that its flat face rests on the outer face of the first leg across the
   *  pad width (hinge 15 mm behind the wire: lateral shift = 15 * phi). Computed on the state just before step 09. */
  clampD() {
    const th = { F: this.O.aF, T: -this.O.W, P: this.O.B[2].final, D: 0 }, I = integrate(this.O, th), st = this.station('D', I), a = this.sec.a;
    const Y = new THREE.Vector3(st.n.x * st.sg, st.n.y * st.sg, 0), X = new THREE.Vector3().crossVectors(Y, new THREE.Vector3(0, 0, 1)), half = 0.62;
    let minY = 0; for (let s = this.O.S.F; s <= this.O.S.T; s += 0.005) { const q = I.at(s), dx = q.x - st.w.x, dy = q.y - st.w.y, xx = dx * X.x + dy * X.y, yy = dx * Y.x + dy * Y.y; if (Math.abs(xx) <= half && yy < minY) minY = yy; }
    // teardrop: the legs meet at the base (neck gap 0.10 mm), so the concave jaw rests on the outer face of the first leg
    // (both legs between the beaks). Search only the first leg (F bend .. helix start), not the mesial arm under the jaw.
    this.clamp = { shift_mm: -minY, phi_rad: -minY / 15 };
    this.base = { F: 0, T: 0, D: this.clamp.phi_rad };
  }
  thAt(t) {
    const th = { F: 0, T: 0, P: 0, D: 0 };
    for (const b of this.bends) th[b.id] += b.d * easeInOut((t - b.t0) / (b.t1 - b.t0));
    return th;
  }
  finalTh() { return { F: this.O.aF, T: -this.O.W, P: this.O.B[2].final, D: this.O.aD }; }
  wireAt(t) { const th = t < SC.hook[1] || t >= SC.check[0] ? this.finalTh() : this.thAt(t); return { th, I: integrate(this.O, th) }; }
  /** plier frame at a grip: origin = wire centre at the bend start, Y toward the round beak (centre of the bend), Z = +z.
   *  The plier instance for the station has the selected step of the stepped beak at the wire (mid-step). */
  station(id, I, grip = null) {
    const sid = id === 'P' ? 'T' : id, b = this.O.B.find((q) => q.id === sid), s0 = sid === 'T' && grip === 'G' ? this.sG : b.s0, q = I.at(s0), sg = SIG[sid];
    const ch = Math.cos(q.h), sh = Math.sin(q.h), cg = Math.cos(q.g), sgp = Math.sin(q.g);
    const t = new THREE.Vector3(cg * ch, cg * sh, sgp), n = new THREE.Vector3(-sh, ch, 0);
    const Y = n.clone().multiplyScalar(sg), Z = new THREE.Vector3().crossVectors(t, n).normalize(), X = new THREE.Vector3().crossVectors(Y, Z);
    const R = this.R[sid], rb = this.rBeak[sid] + this.sec.a;
    return { p: new THREE.Vector3(q.x, q.y, q.z), w: { x: q.x, y: q.y }, q: new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z)), t, n, Z, h: q.h, s0, id: sid, sg,
      c: { x: q.x + n.x * sg * R, y: q.y + n.y * sg * R }, ax: { x: q.x + n.x * sg * rb, y: q.y + n.y * sg * rb, z: q.z } };
  }
  /** plier pose at time t: {vis, p, q, open, engaged, id} */
  plierAt(t, I) {
    const T = this.track; if (t < T[0].t0) return { vis: false };
    let k = T.length - 1; for (let i = 0; i < T.length; i++) { if (t < T[i].t0) { k = i - 1; break; } }
    const g = T[k], u = clamp01((t - g.t0) / (g.t1 - g.t0)), st = (id, gp) => this.station(id, I, gp);
    if (g.k === 'in') { const s = st(g.to, g.grip), v = easeOut(u); return { vis: true, p: s.p.clone().addScaledVector(s.Z, -42 * (1 - v)), q: s.q, open: openOf(g.grip, g.to), id: g.to, grip: g.grip }; }
    if (g.k === 'close') { const s = st(g.to, g.grip); return { vis: true, p: s.p, q: s.q, open: openOf(g.grip, g.to) * (1 - easeInOut(u)), engaged: u > 0.98, id: g.to, grip: g.grip, closing: true }; }
    if (g.k === 'out') {   // slides off along the beak axis first (tip passes through the loop), opens once clear
      const s = st(g.from, g.grip); if (u >= 1) return { vis: false };
      const op = keyed([[0.3, 0], [0.45, 1]], u) * openOf(g.grip, g.from), back = keyed([[0.0, 0], [0.32, BACK + 0.6], [1, BACK + 45]], u);
      return { vis: true, p: s.p.clone().addScaledVector(s.Z, -back), q: s.q, open: op, id: g.from, grip: g.grip };
    }
    const s = st(g.to ?? g.from, g.grip); return { vis: true, p: s.p, q: s.q, open: 0, engaged: true, id: s.id, grip: g.grip };
  }

  // =================================================================================================================
  //  BENCH
  // =================================================================================================================
  buildBench() {
    const S = this.bench = new THREE.Scene(); S.environment = this.env; this.lights(S);
    this.wire = new WireMesh3(this.sec, wireMaterial(this.menv), { n: 1600 }); this.wire.mesh.name = 'wire'; S.add(this.wire.mesh);
    const pl = this.spec.plier;
    // one instrument; two instances only because the wire sits at a different depth of the beak: mid tip-section (.045) for
    // F / D, and 3.0 mm from the beak end (start of the .075 section) for the helix
    const mkP = (o) => { const p = LIBRARY.tweedLoopStepped(this.menv, { a: this.sec.a, d: pl.section_d_mm, stepLen: pl.section_len_mm, side: 1, tipH: pl.concave_tip_half_mm, concW: pl.concave_w_mm, concH: pl.concave_h_mm, name: 'Tweed omega loop bending plier', ...o }); p.visible = false; S.add(p); return p; };
    this.pliers = [mkP({ sel: 0 }), mkP({ sel: 2, tipZ: pl.hold_from_tip_mm + this.sec.b + 0.03 })];
    this.plier = this.pliers[0];
    this.ortho = new THREE.OrthographicCamera(-10, 10, 10, -10, 1, 2000);
    this.clipBack = [new THREE.Plane(new THREE.Vector3(0, 0, 1), 4.5)];
    // pencil marks: thin dark-blue bands on the wire face
    const mk = () => { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.74, 16), new THREE.MeshBasicMaterial({ color: '#1c3f7a', transparent: true })); m.rotation.x = Math.PI / 2; S.add(m); return m; };
    this.mark1 = mk(); this.mark2 = mk();
  }
  lights(S, k = 1) {
    S.add(new THREE.AmbientLight('#9fb4d6', 0.25 * k));
    const key = new THREE.DirectionalLight('#fff6ea', 2.2 * k); key.position.set(-40, 60, 80); S.add(key);
    const rimL = new THREE.DirectionalLight('#7fb2ff', 2.6 * k); rimL.position.set(-80, 10, -60); S.add(rimL);
    const rimR = new THREE.DirectionalLight('#a9cbff', 2.0 * k); rimR.position.set(90, 30, -50); S.add(rimR);
    const fill = new THREE.DirectionalLight('#dfe8ff', 0.6 * k); fill.position.set(60, -40, 70); S.add(fill);
  }
  placeMark(m, s, alpha, side = 1) {
    m.visible = alpha > 0.01; if (!m.visible) return; m.material.opacity = alpha;
    const q = this.I.at(s), n = [-Math.sin(q.h), Math.cos(q.h)], o = side * (this.sec.a + 0.01);
    m.position.set(q.x + n[0] * o, q.y + n[1] * o, q.z);
  }
  renderBench(t, cam = true) {
    const { th, I } = this.wireAt(t); this.I = I; this.th = th;
    this.f3 = frames(I.at); this.wire.update(this.f3, 0, this.O.L);
    const off = 1 - smooth((t - SC.check[0]) / 0.3), inFab = t >= SC.fab[0];
    this.placeMark(this.mark1, this.O.S.F, inFab ? smooth((t - MARK1.dot[0]) / 0.3) * off : 0, -1);
    this.placeMark(this.mark2, this.sM2, inFab ? smooth((t - MARK2.dot[0]) / 0.3) * off : 0, 1);
    const P = this.pp = this.plierAt(t, I);
    for (const q of this.pliers) q.visible = false;
    const pl = this.plier = this.pliers[P.id ? this.SEL[P.id] : 0];
    pl.visible = !!P.vis && t >= SC.fab[0] && t < SC.fab[1];
    if (pl.visible) { pl.position.copy(P.p); pl.quaternion.copy(P.q); pl.mandrel = OPENS_BEAK[P.id] ? -1 : 1; pl.setOpen(Math.max(P.open, this.base[P.id] || 0)); pl.updateMatrixWorld(true); }
    if (!cam) return;
    const C = this.orthoCam(t); this.benchCam = C;
    if (!this.noRender) { this.renderer.clippingPlanes = this.clipBack; this.renderer.render(this.bench, C); this.renderer.clippingPlanes = []; }
  }
  // ---------- cameras ------------------------------------------------------------------------------------------------
  frameKeys() {
    if (this._fk) return this._fk;
    const fab = { cx: 0.8, cy: 5.0, h: 24, e: TILT, az: 0 }, chk = { cx: -0.9, cy: 5.0, h: 21, e: TILT, az: 0 }, side = { cx: 0.4, cy: 4.6, h: 19, e: -16, az: 42 };
    const helix3d = { ...fab, cy: 5.4, h: 19, az: 30, e: -14 };
    this._fk = [
      { t: 0, cx: 0.5, cy: 4.9, h: 17, e: TILT, az: 0 }, { t: HOOK.orbit[0], cx: 0.5, cy: 4.9, h: 17, e: TILT, az: 0 },
      { t: HOOK.orbit[1], cx: 0.5, cy: 4.9, h: 17, e: -18, az: 48 }, { t: SC.hook[1] - 0.05, cx: 0.5, cy: 4.9, h: 17, e: -18, az: 48 },
      { t: SC.mat[0] + 0.05, cx: 7, cy: 6, h: 82, e: TILT, az: 0 }, { t: SC.mat[1] - 0.1, cx: 7, cy: 6, h: 82, e: TILT, az: 0 },
      { t: MARK1.ruler[0], cx: -6.5, cy: 4, h: 34, e: TILT, az: 0 }, { t: MARK1.dot[1] + 0.1, cx: -6.5, cy: 4, h: 34, e: TILT, az: 0 },
      { t: OPS[0].in[0] + 0.1, ...fab }, { t: 22.2, ...fab }, { t: 23.2, ...helix3d }, { t: 24.1, ...helix3d }, { t: 25.6, ...fab }, { t: SC.fab[1], ...fab },
      { t: CHECK.dims[0], ...chk }, { t: CHECK.orbit[0], ...chk }, { t: CHECK.orbit[1], ...side }, { t: CHECK.angled[1], ...side },
      { t: CHECK.turn[1], cx: 0.6, cy: 1.6, h: 20, e: 90, az: 0 }, { t: SC.check[1], cx: 0.6, cy: 1.6, h: 20, e: 90, az: 0 },
    ];
    return this._fk;
  }
  orthoCam(t) {
    const K = this.frameKeys(); let k = K[K.length - 1];
    if (t <= K[0].t) k = K[0]; else for (let i = 0; i + 1 < K.length; i++) { const a = K[i], b = K[i + 1]; if (t <= b.t) { const u = easeInOut((t - a.t) / Math.max(1e-6, b.t - a.t)); k = { cx: lerp(a.cx, b.cx, u), cy: lerp(a.cy, b.cy, u), h: lerp(a.h, b.h, u), e: lerp(a.e, b.e, u), az: lerp(a.az, b.az, u) }; break; } }
    const C = this.ortho, hh = k.h / 2, hw = hh * W / H, e = k.e * D2R, az = (k.az || 0) * D2R;
    C.left = -hw; C.right = hw; C.top = hh; C.bottom = -hh;
    C.position.set(k.cx + Math.cos(e) * Math.sin(az) * 400, k.cy + Math.sin(e) * 400, Math.cos(e) * Math.cos(az) * 400);
    C.up.set(-Math.sin(e) * Math.sin(az), Math.cos(e), -Math.sin(e) * Math.cos(az)); C.lookAt(k.cx, k.cy, 0);
    C.updateProjectionMatrix(); C.updateMatrixWorld(); this.frame = { ...k, hw, hh }; return C;
  }
  // ---------- overlays ---------------------------------------------------------------------------------------------
  P(cam, p) { return project(cam, p, W, H); }
  grid(t) {
    const cam = this.benchCam; if (!cam) return;
    const a = Math.max(win(t, SC.mat[0], SC.fab[1], 0.3, 0.3) * 0.75, win(t, CHECK.dims[0] - 0.2, CHECK.turn[0] + 0.2, 0.4, 0.3));
    if (a <= 0.01) return;
    const fr = this.frame, x = this.ctx, X0 = Math.floor(fr.cx - fr.hw - 1), X1 = Math.ceil(fr.cx + fr.hw + 1), Y0 = Math.floor(fr.cy - fr.hh * 1.1 - 1), Y1 = Math.ceil(fr.cy + fr.hh * 1.1 + 1);
    const k = pxPerMm(cam, { x: fr.cx, y: fr.cy }, W, H), zg = -1.2;
    x.save(); x.globalAlpha = a;
    for (const [step, al, lw] of [[1, 0.08, 1], [5, 0.15, 1.4], [10, 0.22, 1.8]]) {
      if (step === 1 && k < 14) continue; if (step === 5 && k < 3) continue;
      x.strokeStyle = `rgba(150,190,240,${al})`; x.lineWidth = lw; x.beginPath();
      for (let gx = Math.ceil(X0 / step) * step; gx <= X1; gx += step) { const p = this.P(cam, { x: gx, y: Y0, z: zg }), q = this.P(cam, { x: gx, y: Y1, z: zg }); x.moveTo(p.x, p.y); x.lineTo(q.x, q.y); }
      for (let gy = Math.ceil(Y0 / step) * step; gy <= Y1; gy += step) { const p = this.P(cam, { x: X0, y: gy, z: zg }), q = this.P(cam, { x: X1, y: gy, z: zg }); x.moveTo(p.x, p.y); x.lineTo(q.x, q.y); }
      x.stroke();
    }
    if (k * 5 < 440) { const L = 5 * k, x0 = 70, y0 = 1650; x.globalAlpha = a * 0.9; x.strokeStyle = INK.blue; x.lineWidth = 3; x.beginPath(); x.moveTo(x0, y0); x.lineTo(x0 + L, y0); for (let i = 0; i <= 5; i++) { x.moveTo(x0 + i * k, y0 - (i % 5 ? 7 : 13)); x.lineTo(x0 + i * k, y0); } x.stroke();
      x.font = `600 24px ${F}`; x.fillStyle = INK.sub; x.textBaseline = 'bottom'; x.fillText('5 mm', x0 + L + 12, y0 + 10); }
    x.restore();
  }
  tag(p, s, { dx = 0, dy = -44, alpha = 1, color = INK.sub, size = 24, align = 'center', bg = false } = {}) {
    if (alpha <= 0.01) return; const x = this.ctx; x.save(); x.globalAlpha = alpha; x.font = `700 ${size}px ${F}`; x.textAlign = align; x.textBaseline = 'middle';
    if ('letterSpacing' in x) x.letterSpacing = '2px';
    if (bg) { const w = x.measureText(s).width + 44, h = size * 1.9, cx = p.x + dx - (align === 'center' ? w / 2 : align === 'right' ? w - 22 : 22); x.fillStyle = 'rgba(8,16,30,0.82)'; x.strokeStyle = 'rgba(36,120,199,0.55)'; x.lineWidth = 1.5; x.beginPath(); x.roundRect(cx, p.y + dy - h / 2, w, h, h / 2); x.fill(); x.stroke(); }
    x.shadowColor = 'rgba(0,0,0,0.9)'; x.shadowBlur = 10; x.fillStyle = color; x.fillText(s, p.x + dx, p.y + dy); x.restore();
  }
  plate(s, alpha, y = PLATE_Y, size = 28) { this.tag({ x: W / 2, y }, s, { dy: 0, alpha, color: '#ffffff', size, bg: true }); }
  dimLine(cam, A, B, label, { side = 1, off = 1.0, alpha = 1, color = INK.blue, font = `700 30px ${F}`, labelOff = 30, labelAlong = 0.5 } = {}) {
    if (alpha <= 0.01) return;
    const x = this.ctx, a = this.P(cam, A), b = this.P(cam, B), k = pxPerMm(cam, A, W, H);
    const dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1, nx = -dy / l * side, ny = dx / l * side, o = off * k;
    const pa = { x: a.x + nx * o, y: a.y + ny * o }, pb = { x: b.x + nx * o, y: b.y + ny * o };
    x.save(); x.globalAlpha = alpha; x.strokeStyle = color; x.lineWidth = 3; x.shadowColor = color; x.shadowBlur = 8;
    x.beginPath(); x.moveTo(pa.x, pa.y); x.lineTo(pb.x, pb.y);
    for (const p of [pa, pb]) { x.moveTo(p.x - nx * 12, p.y - ny * 12); x.lineTo(p.x + nx * 12, p.y + ny * 12); }
    x.stroke(); x.setLineDash([4, 6]); x.lineWidth = 1.5; x.globalAlpha = alpha * 0.6;
    x.beginPath(); x.moveTo(a.x, a.y); x.lineTo(pa.x, pa.y); x.moveTo(b.x, b.y); x.lineTo(pb.x, pb.y); x.stroke();
    if (label) { x.setLineDash([]); x.globalAlpha = alpha; x.shadowColor = 'rgba(0,0,0,0.9)'; x.shadowBlur = 10; x.font = font; x.fillStyle = '#ffffff'; x.textAlign = 'center'; x.textBaseline = 'middle';
      const mx = pa.x + (pb.x - pa.x) * labelAlong, my = pa.y + (pb.y - pa.y) * labelAlong;
      if (Math.abs(nx) > 0.5) { x.textAlign = nx > 0 ? 'left' : 'right'; x.fillText(label, mx + nx * labelOff, my); } else x.fillText(label, mx, my + ny * labelOff); }
    x.restore();
  }
  /** angle between two rays from vertex V (world): thin blue arc + label; optional dotted reference ray */
  angle(cam, V, dA, dB, label, { r = 2.2, alpha = 1, ref = null, lab = 1.55, color = INK.blue, size = 40, square = true } = {}) {
    if (alpha <= 0.01) return; const x = this.ctx, k = pxPerMm(cam, V, W, H), c = this.P(cam, V);
    const scr = (d) => { const p = this.P(cam, { x: V.x + d.x, y: V.y + d.y }); return Math.atan2(p.y - c.y, p.x - c.x); };
    let a0 = scr(dA), a1 = scr(dB), da = a1 - a0; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI;
    x.save(); x.globalAlpha = alpha; x.lineCap = 'round';
    if (ref) { x.setLineDash([7, 8]); x.strokeStyle = 'rgba(220,232,250,0.75)'; x.lineWidth = 2.5; const e = this.P(cam, { x: V.x + ref.x, y: V.y + ref.y }); x.beginPath(); x.moveTo(c.x, c.y); x.lineTo(e.x, e.y); x.stroke(); x.setLineDash([]); }
    x.strokeStyle = color; x.lineWidth = 4; x.shadowColor = color; x.shadowBlur = 12; x.beginPath(); x.arc(c.x, c.y, r * k, a0, a0 + da, da < 0); x.stroke();
    if (square && Math.abs(Math.abs(da) - Math.PI / 2) < 0.03) {   // right-angle square
      const s = 0.75 * r * k * 0.55, u0 = [Math.cos(a0), Math.sin(a0)], u1 = [Math.cos(a0 + da), Math.sin(a0 + da)];
      x.lineWidth = 2.5; x.beginPath(); x.moveTo(c.x + u0[0] * s, c.y + u0[1] * s); x.lineTo(c.x + (u0[0] + u1[0]) * s, c.y + (u0[1] + u1[1]) * s); x.lineTo(c.x + u1[0] * s, c.y + u1[1] * s); x.stroke();
    }
    x.restore();
    const am = a0 + da / 2; if (label) this.tag({ x: c.x + Math.cos(am) * r * k * lab, y: c.y + Math.sin(am) * r * k * lab }, label, { dy: 0, alpha, color: '#ffffff', size });
  }
  /** millimetre ruler along A -> B (0 at A); ticks every mm, numbers every 5; optional highlighted tick */
  ruler(cam, A, B, alpha, { side = 1, hi = null } = {}) {
    if (alpha <= 0.01) return; const x = this.ctx, k = pxPerMm(cam, A, W, H), a = this.P(cam, A), b = this.P(cam, B);
    const L = Math.hypot(B.x - A.x, B.y - A.y), ux = (b.x - a.x) / (L * k), uy = (b.y - a.y) / (L * k), nx = -uy * side, ny = ux * side;
    const o = 0.55 * k, w = 2.4 * k, P = (s, d) => ({ x: a.x + ux * s * k + nx * d, y: a.y + uy * s * k + ny * d });
    x.save(); x.globalAlpha = alpha * 0.92;
    const q = [P(-0.6, o), P(L + 0.6, o), P(L + 0.6, o + w), P(-0.6, o + w)];
    const gr = x.createLinearGradient(q[0].x, q[0].y, q[3].x, q[3].y); gr.addColorStop(0, '#dfe6ee'); gr.addColorStop(1, '#9aa6b4');
    x.fillStyle = gr; x.strokeStyle = 'rgba(40,50,64,0.8)'; x.lineWidth = 2; x.beginPath(); q.forEach((p, i) => (i ? x.lineTo(p.x, p.y) : x.moveTo(p.x, p.y))); x.closePath(); x.fill(); x.stroke();
    x.strokeStyle = '#1b2430'; x.fillStyle = '#1b2430'; x.font = `700 ${Math.round(Math.min(22, k * 0.42))}px ${F}`; x.textAlign = 'center'; x.textBaseline = 'middle';
    for (let i = 0; i <= Math.floor(L); i++) {
      const len = i % 5 === 0 ? 0.95 : 0.55, p0 = P(i, o), p1 = P(i, o + len * k); x.lineWidth = i % 5 === 0 ? 2.2 : 1.3; x.beginPath(); x.moveTo(p0.x, p0.y); x.lineTo(p1.x, p1.y); x.stroke();
      if (i % 5 === 0 && k > 9) { const pt = P(i, o + 1.55 * k); x.fillText(String(i), pt.x, pt.y); }
    }
    for (let i = 0.5; i < L; i += 1) { const p0 = P(i, o), p1 = P(i, o + 0.32 * k); x.lineWidth = 1; x.beginPath(); x.moveTo(p0.x, p0.y); x.lineTo(p1.x, p1.y); x.stroke(); }
    if (hi != null) { const p0 = P(hi, o - 0.15 * k), p1 = P(hi, o + 1.25 * k); x.strokeStyle = INK.blue2; x.lineWidth = 4; x.shadowColor = INK.blue; x.shadowBlur = 10; x.beginPath(); x.moveTo(p0.x, p0.y); x.lineTo(p1.x, p1.y); x.stroke(); }
    x.restore();
  }
  /** curved push arrow at a point of the free leg: direction of the finger push (turn sense sg: -1 = clockwise) */
  pushArrow(cam, c, p, sg, alpha, span = 0.7) {
    if (alpha <= 0.01) return; const x = this.ctx, C = this.P(cam, c), Pp = this.P(cam, p), r = Math.hypot(Pp.x - C.x, Pp.y - C.y);
    const a0 = Math.atan2(Pp.y - C.y, Pp.x - C.x), dir = sg < 0 ? 1 : -1, a1 = a0 + dir * span;   // screen y is down: clockwise in world = +angle on screen
    x.save(); x.globalAlpha = alpha; x.strokeStyle = INK.orange; x.lineWidth = 6; x.lineCap = 'round'; x.shadowColor = INK.orange; x.shadowBlur = 14;
    x.beginPath(); x.arc(C.x, C.y, r, a0, a1, dir < 0); x.stroke();
    const e = { x: C.x + Math.cos(a1) * r, y: C.y + Math.sin(a1) * r }, tg = { x: -Math.sin(a1) * dir, y: Math.cos(a1) * dir };
    x.fillStyle = INK.orange; x.beginPath(); x.moveTo(e.x + tg.x * 22, e.y + tg.y * 22); x.lineTo(e.x - tg.y * 13, e.y + tg.x * 13); x.lineTo(e.x + tg.y * 13, e.y - tg.x * 13); x.closePath(); x.fill();
    x.restore();
  }
  dashed(cam, A, B, alpha, { color = INK.blue, lw = 2.5, dash = [14, 10], dy = 0 } = {}) {
    if (alpha <= 0.01) return; const x = this.ctx, a = this.P(cam, A), b = this.P(cam, B);
    x.save(); x.globalAlpha = alpha; x.strokeStyle = color; x.lineWidth = lw; x.setLineDash(dash); x.shadowColor = color; x.shadowBlur = 10; x.beginPath(); x.moveTo(a.x, a.y + dy); x.lineTo(b.x, b.y + dy); x.stroke(); x.restore();
  }
  ring(cam, c, rmm, alpha) {
    if (alpha <= 0.01) return; const x = this.ctx, p = this.P(cam, c), k = pxPerMm(cam, c, W, H);
    x.save(); x.globalAlpha = alpha; x.strokeStyle = INK.blue; x.lineWidth = 3.5; x.setLineDash([10, 7]); x.shadowColor = INK.blue; x.shadowBlur = 12; x.beginPath(); x.arc(p.x, p.y, rmm * k, 0, 7); x.stroke(); x.restore();
  }
  /** first-bend vertex for the current angle: arm line (y = 0) x straight-leg line */
  vertexF() {
    const th = this.th.F, e = this.I.at(this.O.S.F + this.R.F * th + 1e-3), d = { x: Math.cos(e.h), y: Math.sin(e.h) };
    return th < 1e-3 ? { V: { x: 0, y: 0 }, d } : { V: { x: e.x - d.x * (e.y / d.y), y: 0 }, d };
  }
  /** half-turn label of the helix formed so far */
  turnsLabel(deg) { const h = Math.floor(deg / 180 + 1e-6); return h <= 0 ? '0 TURNS' : h === 1 ? '½ TURN' : h === 2 ? '1 TURN' : h === 3 ? '1½ TURNS' : `${h / 2} TURNS`; }
  overlayBench(t) {
    const cam = this.benchCam, I = this.I, S = this.O.S, O = this.O, x = this.ctx; if (!cam) return;
    const pt = (s) => { const q = I.at(s); return { x: q.x, y: q.y, z: q.z }; };
    // STEP 01 marking: ruler along the fixed arm, pencil dot, label
    const ar = win(t, MARK1.ruler[0], MARK1.ruler[1], 0.25, 0.3);
    if (ar > 0.01) { this.ruler(cam, { x: -15, y: 0 }, { x: 0, y: 0 }, ar, { side: 1 }); this.tag(this.P(cam, { x: 0, y: 0 }), 'MARK', { dy: -70, alpha: smooth((t - MARK1.dot[0]) / 0.25) * ar, color: '#ffffff', size: 34 }); }
    // STEP 02: 90 deg (bend angle against the dotted extension of the fixed arm)
    const { V, d } = this.vertexF(), thF = this.th.F / D2R;
    const a2 = win(t, OPS[0].bend_t[0] + 0.15, OPS[1].bend_t[0], 0.2, 0.2);
    if (a2 > 0.01) this.angle(cam, V, { x: 1, y: 0 }, d, `${Math.round(thF)}°`, { alpha: a2, ref: { x: 3.2, y: 0 }, r: 1.6, lab: 1.75 });
    if (a2 > 0.01) this.plate('BEND UP 90° · ARM STAYS STILL', a2 * smooth((t - OPS[0].bend_t[1]) / 0.2));
    // STEP 03: +30 deg against the dotted 90 deg position (toward the fixed arm), TOTAL 120
    const a3 = win(t, OPS[1].bend_t[0] - 0.05, OPS[1].out[0] + 0.1, 0.2, 0.25);
    if (a3 > 0.01) {
      this.angle(cam, V, { x: 0, y: 1 }, d, `${Math.max(0, Math.round(thF - 90))}°`, { alpha: a3, ref: { x: 0, y: 4.0 }, r: 3.0, lab: 1.32, square: false });
      this.plate('+30° TOWARD THE ARM · TOTAL 120°', a3 * smooth((t - OPS[1].bend_t[1]) / 0.25), PLATE_Y, 30);
    }
    // STEP 04: ruler along the tilted leg from the vertex, 5.5 mm mark
    const a4 = win(t, MARK2.ruler[0], MARK2.ruler[1], 0.3, 0.3);
    if (a4 > 0.01) {
      const Vf = O.V, df = { x: O.dir[0], y: O.dir[1] }, B = { x: Vf.x + df.x * 7.4, y: Vf.y + df.y * 7.4 }, M = { x: Vf.x + df.x * this.spec.mark_mm, y: Vf.y + df.y * this.spec.mark_mm };
      this.ruler(cam, Vf, B, a4, { side: -1, hi: this.spec.mark_mm });
      const am = a4 * smooth((t - MARK2.dot[0]) / 0.3);
      this.dimLine(cam, Vf, M, '5.5 mm', { side: 1, off: 0.9, alpha: am, labelOff: 34 });
      this.plate('MARK 5.5 mm FROM THE BEND', am);
    }
    // STEP 05: hold at the mark 3.0 mm from the beak end; the finger bends the wire round the beak (one direction)
    const o5 = OPS[2], o6 = OPS[3], o6p = OPS[4];
    const a5i = win(t, o5.in[0] + 0.3, o5.bend_t[0] + 0.1, 0.2, 0.25);
    if (a5i > 0.01) this.plate('HOLD 3.0 mm FROM THE BEAK END · AT THE MARK', a5i, PLATE_Y, 26);
    const wrapArrow = (op, gp) => {
      const a = win(t, op.bend_t[0] - 0.1, op.bend_t[1] + 0.3, 0.2, 0.3); if (a <= 0.01) return 0;
      const st = this.station('T', I, gp), sp = S.T + O.Rc * Math.abs(this.th.T) + 2.0;
      this.pushArrow(cam, { ...O.C, z: 0 }, pt(sp), -1, a * win(t, op.bend_t[0] - 0.1, op.bend_t[1], 0.2, 0.25));
      void st; return a;
    };
    const w5 = wrapArrow(o5, 'H'); if (w5 > 0.01) this.plate('INDEX FINGER · ONE DIRECTION · PLIERS STILL', w5, PLATE_Y, 26);
    const ag = win(t, o5.out[0], o6.close[1] + 0.1, 0.2, 0.2);
    if (ag > 0.01) { this.ring(cam, this.station('T', I, 'G').w, 1.5, ag); this.plate('PLIERS MOVE ALONG THE COIL', ag); }
    // STEP 06: the rest of the 1.5 turns; turns lie side by side (camera turns to show the depth)
    const w6 = wrapArrow(o6, 'G');
    const a6 = win(t, o6.bend_t[0] - 0.2, o6p.bend_t[0], 0.2, 0.2);
    if (a6 > 0.01) this.plate(`HELIX ${this.turnsLabel(Math.abs(this.th.T) / D2R)} · SIDE BY SIDE`, a6, PLATE_Y, 30);
    void w6;
    const a6p = win(t, o6p.bend_t[0] - 0.1, o6p.out[1], 0.2, 0.25);
    if (a6p > 0.01) {
      const sp = S.topEnd + O.P0 + O.lP + 1.2, cp = this.P(cam, pt(sp));
      const ap = win(t, o6p.bend_t[0] - 0.05, o6p.bend_t[1] + 0.05, 0.08, 0.1);
      if (ap > 0.01) { x.save(); x.globalAlpha = ap; x.fillStyle = INK.orange; x.shadowColor = INK.orange; x.shadowBlur = 16; x.beginPath(); x.arc(cp.x, cp.y, 10, 0, 7); x.fill(); x.restore(); }
      this.plate('1½ TURNS ✓ · LEG BACK TO THE LOOP PLANE', a6p, PLATE_Y, 28);
    }
    // STEP 07: symmetry axis of the teardrop outline (main projection); helix untouched
    const a7 = win(t, SYM[0], SYM[1], 0.3, 0.3);
    if (a7 > 0.01) {
      const C = O.C, nk = { x: this.dims.neck_at[2], y: this.dims.neck_at[3] }, ux = C.x - nk.x, uy = C.y - nk.y, l = Math.hypot(ux, uy);
      this.dashed(cam, { x: nk.x - ux / l * 1.6, y: nk.y - uy / l * 1.6 }, { x: C.x + ux / l * 2.6, y: C.y + uy / l * 2.6 }, a7, { color: '#ffffff', lw: 2.5, dash: [10, 9] });
      const ax = { x: ux / l, y: uy / l }, hA = O.aF, hB = I.at(S.topEnd + O.P0 + O.lP + 0.2).h + Math.PI, la = this.dims.leg_angles_to_axis_deg;
      const as = smooth((t - SYM[0] - 0.5) / 0.3) * a7;
      [[hA, la[0], -1], [hB, la[1], 1]].forEach(([h, v, sd]) => {
        const dL = { x: Math.cos(h), y: Math.sin(h) }; this.angle(cam, nk, ax, dL, '', { alpha: as, r: 3.6, size: 26, square: false });
        const m = { x: ax.x + dL.x, y: ax.y + dL.y }, ml = Math.hypot(m.x, m.y), pm = this.P(cam, { x: nk.x + m.x / ml * 3.6, y: nk.y + m.y / ml * 3.6 });
        this.tag(pm, `${v.toFixed(0)}°`, { dy: 0, dx: sd * 62, alpha: as, color: '#ffffff', size: 30, align: 'center' });
      });
      this.plate(`LEGS ${la[0].toFixed(0)}° / ${la[1].toFixed(0)}° TO THE AXIS · HELIX UNTOUCHED`, a7, PLATE_Y, 26);
    }
    // STEP 08: grip at the loop base
    const o8 = OPS[5], o9 = OPS[6];
    const a8 = win(t, o8.in[0] + 0.3, o9.bend_t[0] - 0.05, 0.25, 0.2);
    if (a8 > 0.01) { const st = this.station('D', I); this.ring(cam, st.w, 1.5, a8); this.plate('PLIERS AT THE LOOP BASE', a8); }
    // STEP 09: distal leg to horizontal and into the arm plane (dotted: the leg before, the target line)
    const b9 = o9.bend_t, a9 = win(t, b9[0] - 0.02, b9[1] + 0.45, 0.2, 0.3);
    if (a9 > 0.01) {
      const st = this.station('D', I), p0 = st.w;
      this.dashed(cam, p0, { x: p0.x + Math.cos(st.h) * 3.5, y: p0.y + Math.sin(st.h) * 3.5 }, a9 * 0.8, { color: 'rgba(220,232,250,0.8)', lw: 2.5, dash: [7, 8] });
      this.dashed(cam, { x: p0.x + 0.5, y: 0 }, { x: p0.x + 6.0, y: 0 }, a9 * 0.8, { color: 'rgba(220,232,250,0.8)', lw: 2.5, dash: [7, 8] });
      this.plate('DISTAL LEG TO HORIZONTAL · INTO THE ARM PLANE', a9, PLATE_Y, 26);
    }
    const ad = win(t, b9[1] + 0.2, SC.fab[1], 0.3, 0.25);
    if (ad > 0.01) { this.dashed(cam, { x: -8, y: 0 }, { x: 10, y: 0 }, ad, { dy: 30 }); this.plate('ARMS ON ONE LINE ✓', ad, PLATE_Y, 30); }
    // FINAL CHECK (front): height, outer diameter of the helix, 1.5 turns
    const ac = win(t, CHECK.dims[0], CHECK.orbit[0] + 0.1, 0.3, 0.25);
    if (ac > 0.01) {
      const dm = this.dims, a = this.sec.a, C = O.C;
      let xmin = 1e9; for (let s = S.F; s <= S.loopEnd; s += 0.02) xmin = Math.min(xmin, I.at(s).x - a);
      const xl = Math.min(xmin, -0.2) - 0.2, top = dm.loop_height_mm;
      this.dimLine(cam, { x: xl, y: 0 }, { x: xl, y: top }, `HEIGHT — ${top.toFixed(1)} mm`, { side: -1, off: 1.1, alpha: ac, labelOff: 20, font: `800 30px ${F}` });
      const r = dm.coil_outer_d_mm / 2;
      this.dimLine(cam, { x: C.x - r, y: C.y }, { x: C.x + r, y: C.y }, `OUTER Ø — ${dm.coil_outer_d_mm.toFixed(1)} mm (3.0–3.5)`, { side: -1, off: top - C.y + 0.55, alpha: ac * smooth((t - CHECK.dims[0] - 0.6) / 0.3), labelOff: 34, font: `800 30px ${F}` });
      this.plate('HELIX — 1.5 TURNS', ac * smooth((t - CHECK.dims[0] - 1.2) / 0.3), PLATE_Y, 32);
    }
    // FINAL CHECK (angled): the real 3D helix
    const aa = win(t, CHECK.orbit[1] - 0.2, CHECK.angled[1], 0.25, 0.25);
    if (aa > 0.01) this.plate('1½ TURNS SIDE BY SIDE · NO CROSSING ✓', aa, PLATE_Y, 28);
    // FINAL CHECK (from above): both arms in one plane
    const af = win(t, CHECK.flat[0], SC.check[1], 0.3, 0.25);
    if (af > 0.01) {
      this.dashed(cam, { x: -6, y: 0, z: 0 }, { x: 8, y: 0, z: 0 }, af * 0.9, { dy: 46 });
      this.plate('FLATNESS CHECK ✓', af, 1200, 34); this.tag({ x: W / 2, y: 1265 }, 'TOP VIEW · ARMS IN ONE PLANE', { dy: 0, alpha: af, size: 24 });
    }
  }

  // =================================================================================================================
  //  TOOL CARD + STEP TARGET PICTOGRAMS + SEQUENCE STRIP
  // =================================================================================================================
  buildCards() {
    const S = new THREE.Scene(); S.environment = this.env; this.lights(S); const C = new THREE.PerspectiveCamera(24, W / H, 1, 3000);
    const p = this.plier, sv = p.parent; p.removeFromParent(); S.add(p); p.visible = true; p.position.set(0, 0, 0); p.quaternion.identity(); p.mandrel = 1; p.setOpen(PHI_OPEN * 1.4);
    C.position.set(-300, 90, 95); C.up.set(0, 1, 0); C.lookAt(0, 0, -16); C.updateProjectionMatrix(); p.updateMatrixWorld(true);
    this.renderer.setClearColor(0x000000, 0); this.renderer.render(S, C);
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H; cv.getContext('2d').drawImage(this.renderer.domElement, 0, 0); this.cardImg = cv;
    // jaw macro (working end) for the card's second thumbnail
    C.position.set(-60, 26, 40); C.lookAt(0, 0, -2); C.fov = 16; C.updateProjectionMatrix(); this.renderer.render(S, C);
    const cv2 = document.createElement('canvas'); cv2.width = W; cv2.height = H; cv2.getContext('2d').drawImage(this.renderer.domElement, 0, 0); this.cardJaw = cv2;
    p.removeFromParent(); sv.add(p); p.visible = false;
    // step-end target states (pictograms: drawn from the model, not copied from the handout)
    this.targets = STEPS.map((q) => { const th = this.thAt(q.t[1] - 0.02), I = integrate(this.O, th); const pts = []; for (let s = this.O.S.F - 4; s <= this.O.L; s += 0.1) { const p2 = I.at(s); pts.push([p2.x, p2.y]); } return { pts, m2: q.n >= 4, m1: true, I }; });
  }
  toolCard(t) {
    const a = win(t, SC.mat[0] + 0.3, SC.mat[1], 0.3, 0.25); if (a <= 0.01) return;
    const x = this.ctx, R = { x: 110, y: 650, w: 860, h: 230 }; x.save(); x.globalAlpha = a;
    x.fillStyle = 'rgba(10,16,26,0.92)'; x.strokeStyle = 'rgba(120,170,230,0.55)'; x.lineWidth = 2; x.beginPath(); x.roundRect(R.x, R.y, R.w, R.h, 14); x.fill(); x.stroke();
    x.drawImage(this.cardImg, (W - 760) / 2, (H - 760) / 2 - 40, 760, 760, R.x + 6, R.y + 6, R.h - 12, R.h - 12);
    x.drawImage(this.cardJaw, (W - 900) / 2, (H - 900) / 2, 900, 900, R.x + R.h + 2, R.y + 6, R.h - 12, R.h - 12);
    const tx = R.x + 2 * R.h + 8;
    x.font = `800 26px ${F}`; x.fillStyle = '#ffffff'; x.textAlign = 'left'; x.textBaseline = 'top'; if ('letterSpacing' in x) x.letterSpacing = '1px';
    ['TWEED OMEGA LOOP', 'BENDING PLIERS'].forEach((l, i) => x.fillText(l, tx, R.y + 34 + i * 32));
    x.font = `600 19px ${F}`; x.fillStyle = INK.sub; ['ROUND BEAK, 3 SECTIONS', '.045 · .060 · .075″', '+ CONCAVE BEAK'].forEach((l, i) => x.fillText(l, tx, R.y + 116 + i * 27));
    x.restore();
  }
  pictogram(t) {
    const i = STEPS.findIndex((q) => t >= q.t[0] && t < q.t[1]); if (i < 0 || STEPS[i].n === 10) return; const s = STEPS[i], a = win(t, s.t[0], s.t[1], 0.2, 0.2); if (a <= 0.01) return;
    const x = this.ctx, R = { x: 740, y: 650, w: 290, h: 220 }, k = 15, ox = R.x + 120, oy = R.y + 185, tg = this.targets[i];
    x.save(); x.globalAlpha = a * 0.95; x.fillStyle = 'rgba(10,16,26,0.82)'; x.strokeStyle = 'rgba(120,170,230,0.45)'; x.lineWidth = 2; x.beginPath(); x.roundRect(R.x, R.y, R.w, R.h, 12); x.fill(); x.stroke();
    x.font = `700 17px ${F}`; x.fillStyle = INK.sub; x.textAlign = 'left'; x.textBaseline = 'top'; if ('letterSpacing' in x) x.letterSpacing = '1px'; x.fillText(`TARGET · HANDOUT ITEM ${s.hs}`, R.x + 14, R.y + 12);
    x.beginPath(); x.rect(R.x + 4, R.y + 38, R.w - 8, R.h - 42); x.clip();
    x.strokeStyle = '#e8eef7'; x.lineWidth = 3; x.lineCap = 'round'; x.lineJoin = 'round'; x.beginPath();
    tg.pts.forEach(([px, py], j) => { const X = ox + px * k, Y = oy - py * k; j ? x.lineTo(X, Y) : x.moveTo(X, Y); }); x.stroke();
    const dot = (sv) => { const q = tg.I.at(sv); x.fillStyle = INK.blue; x.beginPath(); x.arc(ox + q.x * k, oy - q.y * k, 5, 0, 7); x.fill(); };
    dot(this.O.S.F); if (tg.m2) dot(this.sM2);
    x.restore();
  }
  sequenceStrip(t) {
    const a = win(t, SC.fab[0], SC.check[1], 0.3, 0.3); if (a <= 0.01) return;
    const x = this.ctx, x0 = 70, y0 = 610, dx = 66;
    x.save(); x.globalAlpha = a; x.textAlign = 'center'; x.textBaseline = 'middle';
    STEPS.forEach((q, i) => {
      const done = t >= q.t[1], cur = t >= q.t[0] && t < q.t[1], cx = x0 + i * dx;
      x.lineWidth = 3; x.strokeStyle = cur || done ? INK.blue : 'rgba(200,215,235,0.45)'; x.fillStyle = done ? INK.blue2 : 'rgba(12,18,28,0.7)';
      x.beginPath(); x.arc(cx, y0, cur ? 25 : 21, 0, 7); x.fill(); x.stroke();
      x.font = `700 21px ${F}`; x.fillStyle = done || cur ? '#ffffff' : 'rgba(220,230,245,0.6)'; x.fillText(two(q.n), cx, y0 + 1);
    });
    x.restore();
  }

  // =================================================================================================================
  //  FRAME
  // =================================================================================================================
  renderFrame(i) { this.renderTime(i / FPS); }
  renderTime(t) {
    const x = this.ctx; x.clearRect(0, 0, W, H); this._tNow = t;
    const bench = t < SC.check[1];
    if (bench) { x.drawImage(this.bgC, 0, 0, W, H); this.renderBench(t); this.grid(t); x.drawImage(this.renderer.domElement, 0, 0, W, H); }
    else if (isClinic(t)) { this.renderClinic(t); x.drawImage(this.renderer.domElement, 0, 0, W, H); }
    else x.drawImage(this.bgC, 0, 0, W, H);
    const dips = [[SC.mat[0], 0.22], [SC.fab[0], 0.18], [SC.check[0], 0.2], [SC.outro[0], 0.3]];
    const dip = Math.max(0, ...dips.map(([c, d]) => win(t, c - d, c + d, d, d)));
    if (dip > 0.01) { x.save(); x.globalAlpha = dip; x.drawImage(this.bgC, 0, 0, W, H); x.restore(); }
    // V3: soft entry into the clinic (the approved part ends at 38.0 s untouched): background fades out over 0.45 s
    const cin = isClinic(t) ? 1 - smooth((t - SC.clinic[0]) / 0.45) : 0;
    if (cin > 0.01) { x.save(); x.globalAlpha = cin; x.drawImage(this.bgC, 0, 0, W, H); x.restore(); }
    if (bench) { this.overlayBench(t); this.toolCard(t); this.sequenceStrip(t); this.pictogram(t); }
    else if (isClinic(t)) this.overlayClinic(t);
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
      if (st === 'title') text(s, 104, 430 + rise, { a, sp: 8 });
      else if (st === 'title_b') text(s, 96, 548 + rise, { a, sp: 6, color: INK.blue });
      else if (st === 'title2s') text(s, 60, 440 + rise, { a, sp: 5 });
      else if (st === 'sub') text(s, 30, 505 + rise, { w: 700, a, sp: 3, color: INK.sub });
      else if (st === 'spec') text(s, 50, 1340 + rise, { w: 700, a, sp: 4 });
      else if (st === 'spec2') text(s, 40, 1410 + rise, { w: 700, a, sp: 4, color: INK.blue });
      else if (st === 'note') text(s, 24, 1470 + rise, { w: 600, a: a * 0.85, sp: 3, color: INK.sub });
    }
    for (const q of STEPS) {
      const a = win(t, q.t[0] + 0.05, q.t[1] + 0.05, 0.18, 0.2); if (a <= 0.01) continue;
      const x = this.ctx; x.save(); x.globalAlpha = a * 0.78; x.fillStyle = 'rgba(8,14,26,0.85)'; x.beginPath(); x.roundRect(40, 418, W - 80, 76, 38); x.fill(); x.restore();   // the free wire end may pass behind the chip
      text(q.chip, 44, 470, { a, sp: 4, color: INK.blue });
    }
  }

  // ---------- geometric QA (tools/qa.cjs) -------------------------------------------------------------------------
  qa({ dt = 0.04, t0 = 0, t1 = null } = {}) {
    this.noRender = true; const rep = { bench: { frames: 0, hits: [], self: { worst_clearance_mm: 1e9, at: null }, length: { min: 1e9, max: -1e9 }, engaged: [] }, final: this.dims };
    const beakTris = () => { const out = []; this.plier.traverse((m) => { if (m.isMesh && m.userData.beak) out.push(worldTris(m)); }); return out; };
    const O = this.O, a = this.sec.a;
    const selfGap = (t) => { const r = selfClearance(this.I, O, { step: 0.05 }); if (r.clearance_mm < rep.bench.self.worst_clearance_mm) rep.bench.self = { worst_clearance_mm: r.clearance_mm, at: +t.toFixed(2), s: r.at_s }; };
    const len3 = () => { let L = 0, p = this.I.at(0); for (let s = 0.02; s <= O.L + 1e-9; s += 0.02) { const q = this.I.at(s); L += Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z); p = q; } rep.bench.length.min = Math.min(rep.bench.length.min, L); rep.bench.length.max = Math.max(rep.bench.length.max, L); };
    let n = 0;
    for (let t = t0; t < (t1 ?? SC.check[1]); t += dt) {
      this.renderBench(t, false);
      if (t >= SC.fab[0] && t < SC.fab[1] && n++ % 4 === 0) { selfGap(t); len3(); }
      if (!this.plier.visible) continue; rep.bench.frames++;
      const pr = penetrations(this.wire.probes(0.85, 1), beakTris()); if (pr.count) rep.bench.hits.push({ t: +t.toFixed(2), ...pr });
    }
    this.renderBench(SC.check[0] + 0.5, false); selfGap(SC.check[0] + 0.5); len3();
    // engaged grips: wire centreline to the round-beak axis at the grip = beak radius + a (contact), never less along the bend
    for (const o of OPS.filter((q) => q.bend_t && q.bend !== 'P')) {
      const t = (o.bend_t[0] + o.bend_t[1]) / 2; this.renderBench(t, false); const st = this.station(o.bend, this.I, o.grip), r = this.rBeak[o.bend];
      let m = 1e9; for (let s = st.s0 - 0.5; s <= Math.min(O.L, st.s0 + this.R[o.bend] * Math.abs(this.th[o.bend]) + 0.3); s += 0.01) { const q = this.I.at(s); const dx = q.x - st.ax.x, dy = q.y - st.ax.y, dz = q.z - st.ax.z, k = dx * st.Z.x + dy * st.Z.y + dz * st.Z.z; m = Math.min(m, Math.hypot(dx - k * st.Z.x, dy - k * st.Z.y, dz - k * st.Z.z)); }
      rep.bench.engaged.push({ step: o.step, bend: o.bend, grip: o.grip || o.bend, beak_d_mm: +(2 * r).toFixed(3), angle_now_deg: +(this.th[o.bend] / D2R).toFixed(1), wire_to_beak_axis_min_mm: +m.toFixed(3), contact_mm: +(r + a).toFixed(3), beak_surface_gap_mm: +(m - a - r).toFixed(3) });
    }
    rep.bench.states = STEPS.map((q) => { this.renderBench(q.t[1] - 0.02, false); const e = this.I.at(O.L); return { step: q.n, handout: q.hs, F: +(this.th.F / D2R).toFixed(1), T: +(this.th.T / D2R).toFixed(1), turns: +(Math.abs(this.th.T) / D2R / 360).toFixed(2), P: +(this.th.P / D2R).toFixed(1), D: +(this.th.D / D2R).toFixed(1), distal_end: [+e.x.toFixed(2), +e.y.toFixed(2), +e.z.toFixed(2)], distal_end_heading_deg: +((e.h / D2R) % 360).toFixed(2) }; });
    rep.bench.length_mm = +O.L.toFixed(3); rep.bench.length.min = +rep.bench.length.min.toFixed(3); rep.bench.length.max = +rep.bench.length.max.toFixed(3);
    rep.bench.d_clamp = { concave_face_shift_mm: +this.clamp.shift_mm.toFixed(3), phi_deg: +(this.clamp.phi_rad / D2R).toFixed(2) }; rep.bench.mark2_s = +this.sM2.toFixed(3); rep.bench.grip_G_s = +this.sG.toFixed(3);
    rep.clinic = this.qaClinic();
    this.noRender = false; return rep;
  }
}
Object.assign(Film.prototype, Clinic);
