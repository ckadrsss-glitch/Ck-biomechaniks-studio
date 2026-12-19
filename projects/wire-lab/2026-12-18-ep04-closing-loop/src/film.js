// CK WIRE LAB · EP04 — HOW TO BEND A CLOSING LOOP? Step-by-step fabrication from the author's handout
// ("Wire bending — Closing loop exercise", items 1-11) and a final check on a millimetre grid (front + edge-on view).
// ONE wire (SS 0.0215 x 0.028 in), ONE instrument (Tweed loop forming plier: stepped cylindrical beak + concave beak).
// No voice-over, no clinic scene, no activation, no force values.
//
// Bench world: x right, y up, wire plane z = 0. The fixed arm lies on the left (heading +x); the loop rises at the mark.
// Camera from the front (+z), tilted 10 deg from below so the beaks read as 3D while in-plane angles stay true (ortho);
// in the final check it turns to an edge-on view from above (flatness).
// Evidence: fabrication = ILLUSTRATIVE kinematics (plastic bends formed at the plier, no springback).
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
import { buildClosing, integrate, frames, finalDims, D2R } from './closing.js';
import { WireMesh3 } from './wiremesh3.js';
import { Clinic } from './clinic.js';
import { FPS, OUTRO_T0, SC, isClinic, MARK1, MARK2, OPS, SYM, CHECK, STEPS, TYPE, clamp01, smooth, easeInOut, easeOut, lerp, win } from './timeline.js';

const W = BRAND.width, H = BRAND.height, F = 'Montserrat, sans-serif';
const SPEC = '../assets/closing.json';
const INK = { blue: '#4AA3FF', blue2: '#2478C7', orange: '#FF9A3C', red: '#E56B52', white: '#ffffff', sub: 'rgba(235,242,255,0.78)' };
const PHI_OPEN = 9 * D2R, BACK = 2.3, TILT = -10;
// bend sign (+1: round beak on the left of the running direction = centre of a left turn)
const SIG = { F: +1, T: -1, D: +1 };
// which jaw opens on release: the concave beak (the round beak stays inside the bend). At D (V2: neck almost closed)
// the concave beak closes on the OUTER side of the first leg, so the jaws clamp both legs at the loop base and keep the
// neck narrow while the distal leg is bent. The plier always slides off along the beak axis before it opens.
const OPENS_BEAK = { F: false, T: false, D: false };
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
    this.O = buildClosing(this.spec); this.sec = this.O.sec; this.dims = finalDims(this.O);
    this.R = Object.fromEntries(this.O.B.map((b) => [b.id, b.R]));
    this.SEL = { F: this.spec.plier.step_first, T: this.spec.plier.step_loop, D: this.spec.plier.step_distal };
    this.sM2 = this.O.S.T + (this.spec.mark_mm - this.O.markAlong);   // material point 5.5 mm from the first-bend vertex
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
    const T = []; let cur = null;
    for (const o of OPS) {
      if (o.in) { T.push({ k: 'in', t0: o.in[0], t1: o.in[1], to: o.bend }); cur = o.bend; }
      if (o.close) T.push({ k: 'close', t0: o.close[0], t1: o.close[1], to: o.bend });
      if (o.out) T.push({ k: 'out', t0: o.out[0], t1: o.out[1], from: cur });
    }
    this.track = T;
  }
  /** D grip (V2): opening of the concave jaw so that its flat face rests on the outer face of the first leg across the
   *  pad width (hinge 15 mm behind the wire: lateral shift = 15 * phi). Computed on the state just before step 09. */
  clampD() {
    const th = { F: this.O.aF, T: -this.O.W, D: 0 }, I = integrate(this.O, th), st = this.station('D', I), a = this.sec.a;
    const Y = new THREE.Vector3(st.n.x * st.sg, st.n.y * st.sg, 0), X = new THREE.Vector3().crossVectors(Y, new THREE.Vector3(0, 0, 1)), half = 0.62;
    let minY = 0; for (let s = this.O.S.F - 1; s <= this.O.S.T; s += 0.005) { const q = I.at(s), dx = q.x - st.w.x, dy = q.y - st.w.y, xx = dx * X.x + dy * X.y, yy = dx * Y.x + dy * Y.y; if (Math.abs(xx) <= half && yy < minY) minY = yy; }
    this.clamp = { shift_mm: -minY, phi_rad: -minY / 15 };   // face from -a to (minY - a)
    this.base = { F: 0, T: 0, D: this.clamp.phi_rad };
  }
  thAt(t) {
    const th = { F: 0, T: 0, D: 0 };
    for (const b of this.bends) th[b.id] += b.d * easeInOut((t - b.t0) / (b.t1 - b.t0));
    return th;
  }
  finalTh() { return Object.fromEntries(this.O.B.map((b) => [b.id, b.final])); }
  wireAt(t) { const th = t < SC.hook[1] || t >= SC.check[0] ? this.finalTh() : this.thAt(t); return { th, I: integrate(this.O, th) }; }
  /** plier frame at a grip: origin = wire centre at the bend start, Y toward the round beak (centre of the bend), Z = +z.
   *  The plier instance for the station has the selected step of the stepped beak at the wire (mid-step). */
  station(id, I) {
    const b = this.O.B.find((q) => q.id === id), q = I.at(b.s0), sg = SIG[id];
    const t = new THREE.Vector3(Math.cos(q.h), Math.sin(q.h), 0), n = new THREE.Vector3(-Math.sin(q.h), Math.cos(q.h), 0);
    const Y = n.clone().multiplyScalar(sg), Z = new THREE.Vector3(0, 0, 1), X = new THREE.Vector3().crossVectors(Y, Z);
    return { p: new THREE.Vector3(q.x, q.y, 0), w: { x: q.x, y: q.y }, q: new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z)), t, n, h: q.h, s0: b.s0, id, sg,
      c: { x: q.x + n.x * sg * b.R, y: q.y + n.y * sg * b.R } };
  }
  /** plier pose at time t: {vis, p, q, open, engaged, id} */
  plierAt(t, I) {
    const T = this.track; if (t < T[0].t0) return { vis: false };
    let k = T.length - 1; for (let i = 0; i < T.length; i++) { if (t < T[i].t0) { k = i - 1; break; } }
    const g = T[k], u = clamp01((t - g.t0) / (g.t1 - g.t0)), st = (id) => this.station(id, I);
    if (g.k === 'in') { const s = st(g.to), v = easeOut(u); return { vis: true, p: s.p.clone().add(new THREE.Vector3(0, 0, -42 * (1 - v))), q: s.q, open: PHI_OPEN, id: g.to }; }
    if (g.k === 'close') { const s = st(g.to); return { vis: true, p: s.p, q: s.q, open: PHI_OPEN * (1 - easeInOut(u)), engaged: u > 0.98, id: g.to, closing: true }; }
    if (g.k === 'out') {   // slides off along the beak axis first (tip passes through the loop), opens once clear
      const s = st(g.from); if (u >= 1) return { vis: false };
      const op = keyed([[0.3, 0], [0.45, 1]], u) * PHI_OPEN, back = keyed([[0.0, 0], [0.32, BACK + 0.6], [1, BACK + 45]], u);
      return { vis: true, p: s.p.clone().add(new THREE.Vector3(0, 0, -back)), q: s.q, open: op, id: g.from };
    }
    const s = st(g.to ?? g.from); return { vis: true, p: s.p, q: s.q, open: 0, engaged: true, id: s.id };
  }

  // =================================================================================================================
  //  BENCH
  // =================================================================================================================
  buildBench() {
    const S = this.bench = new THREE.Scene(); S.environment = this.env; this.lights(S);
    this.wire = new WireMesh3(this.sec, wireMaterial(this.menv), { n: 1600 }); this.wire.mesh.name = 'wire'; S.add(this.wire.mesh);
    const pl = this.spec.plier;
    // one instrument; two instances only because the wire sits on a different step (1.4 mm for F / D, 1.9 mm for T)
    this.pliers = [0, 1].map((sel) => { const p = LIBRARY.tweedLoopStepped(this.menv, { a: this.sec.a, d: pl.step_d_mm, stepLen: pl.step_len_mm, sel, side: 1, tipH: pl.concave_tip_half_mm }); p.visible = false; S.add(p); return p; });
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
    m.position.set(q.x + n[0] * o, q.y + n[1] * o, 0);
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
    const fab = { cx: 1.0, cy: 5.6, h: 24, e: TILT }, chk = { cx: 0.2, cy: 5.6, h: 22, e: TILT };
    this._fk = [
      { t: 0, cx: 1.0, cy: 4.2, h: 17.5, e: TILT }, { t: SC.hook[1] - 0.05, cx: 1.0, cy: 4.2, h: 17.5, e: TILT },
      { t: SC.mat[0] + 0.05, cx: 7, cy: 6, h: 82, e: TILT }, { t: SC.mat[1] - 0.1, cx: 7, cy: 6, h: 82, e: TILT },
      { t: MARK1.ruler[0], cx: -6.5, cy: 4, h: 34, e: TILT }, { t: MARK1.dot[1] + 0.1, cx: -6.5, cy: 4, h: 34, e: TILT },
      { t: OPS[0].in[0] + 0.1, ...fab }, { t: SC.fab[1], ...fab },
      { t: CHECK.dims[0], ...chk }, { t: CHECK.turn[0], ...chk },
      { t: CHECK.turn[1], cx: 1.0, cy: 3.6, h: 22, e: 90 }, { t: SC.check[1], cx: 1.0, cy: 3.6, h: 22, e: 90 },
    ];
    return this._fk;
  }
  orthoCam(t) {
    const K = this.frameKeys(); let k = K[K.length - 1];
    if (t <= K[0].t) k = K[0]; else for (let i = 0; i + 1 < K.length; i++) { const a = K[i], b = K[i + 1]; if (t <= b.t) { const u = easeInOut((t - a.t) / Math.max(1e-6, b.t - a.t)); k = { cx: lerp(a.cx, b.cx, u), cy: lerp(a.cy, b.cy, u), h: lerp(a.h, b.h, u), e: lerp(a.e, b.e, u) }; break; } }
    const C = this.ortho, hh = k.h / 2, hw = hh * W / H, e = k.e * D2R;
    C.left = -hw; C.right = hw; C.top = hh; C.bottom = -hh;
    C.position.set(k.cx, k.cy + Math.sin(e) * 400, Math.cos(e) * 400); C.up.set(0, Math.cos(e), -Math.sin(e)); C.lookAt(k.cx, k.cy, 0);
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
  overlayBench(t) {
    const cam = this.benchCam, I = this.I, S = this.O.S, O = this.O, x = this.ctx; if (!cam) return;
    const pt = (s) => { const q = I.at(s); return { x: q.x, y: q.y }; }, dir = (h) => ({ x: Math.cos(h), y: Math.sin(h) });
    // STEP 01 marking: ruler along the fixed arm, pencil dot, label
    const ar = win(t, MARK1.ruler[0], MARK1.ruler[1], 0.25, 0.3);
    if (ar > 0.01) { this.ruler(cam, { x: -15, y: 0 }, { x: 0, y: 0 }, ar, { side: 1 }); this.tag(this.P(cam, { x: 0, y: 0 }), 'MARK', { dy: -70, alpha: smooth((t - MARK1.dot[0]) / 0.25) * ar, color: '#ffffff', size: 34 }); }
    // STEP 02: 90 deg (bend angle against the dotted extension of the fixed arm)
    const { V, d } = this.vertexF(), thF = this.th.F / D2R;
    const a2 = win(t, OPS[0].bend_t[0] + 0.15, OPS[1].bend_t[0], 0.2, 0.2);
    if (a2 > 0.01) this.angle(cam, V, { x: 1, y: 0 }, d, `${Math.round(thF)}°`, { alpha: a2, ref: { x: 3.2, y: 0 }, r: 1.6, lab: 1.75 });
    if (a2 > 0.01) this.plate('BEND UP 90° · ARM STAYS STILL', a2 * smooth((t - OPS[0].bend_t[1]) / 0.2));
    // STEP 03: +15 deg against the dotted 90 deg position, TOTAL 105
    const a3 = win(t, OPS[1].bend_t[0] - 0.05, OPS[1].out[0] + 0.1, 0.2, 0.25);
    if (a3 > 0.01) {
      this.angle(cam, V, { x: 0, y: 1 }, d, `${Math.max(0, Math.round(thF - 90))}°`, { alpha: a3, ref: { x: 0, y: 4.0 }, r: 3.0, lab: 1.32, square: false });
      this.plate('+15° · TOTAL 105°', a3 * smooth((t - OPS[1].bend_t[1]) / 0.25), PLATE_Y, 32);
    }
    // STEP 04: ruler along the tilted leg from the vertex, 5.5 mm mark
    const a4 = win(t, MARK2.ruler[0], MARK2.ruler[1], 0.3, 0.3);
    if (a4 > 0.01) {
      const Vf = O.V, df = { x: O.dir[0], y: O.dir[1] }, B = { x: Vf.x + df.x * 7.4, y: Vf.y + df.y * 7.4 }, M = { x: Vf.x + df.x * this.spec.mark_mm, y: Vf.y + df.y * this.spec.mark_mm };
      this.ruler(cam, Vf, B, a4, { side: 1, hi: this.spec.mark_mm });
      const am = a4 * smooth((t - MARK2.dot[0]) / 0.3);
      this.dimLine(cam, Vf, M, '5.5 mm', { side: -1, off: 0.9, alpha: am, labelOff: 34 });
      this.plate('MARK 5.5 mm FROM THE BEND', am);
    }
    // STEP 05: beak at the mark; the free leg is pushed round the beak in one movement, plier still
    const b5 = OPS[2].bend_t, a5 = win(t, b5[0] - 0.1, b5[1] + 0.35, 0.2, 0.3);
    if (a5 > 0.01) {
      const st = this.station('T', I), sp = S.T + this.R.T * Math.abs(this.th.T) + 2.2;
      this.pushArrow(cam, st.c, pt(sp), -1, a5 * win(t, b5[0] - 0.1, b5[1], 0.2, 0.25));
      this.plate('INDEX FINGER · PLIER STILL', a5);
    }
    const a5i = win(t, OPS[2].in[0] + 0.3, b5[0] + 0.1, 0.2, 0.25);
    if (a5i > 0.01) this.plate('ROUND BEAK Ø 1.9 mm AT THE MARK', a5i);
    // STEP 06: short pushes across the neck (3x)
    const pushes = OPS.filter((o) => o.step === 6);
    pushes.forEach((o, i) => {
      const a = win(t, o.bend_t[0] - 0.15, o.bend_t[1] + 0.2, 0.15, 0.2); if (a <= 0.01) return;
      const st = this.station('T', I), sp = S.topEnd + 2.0, cp = pt(sp); this.pushArrow(cam, st.c, cp, -1, a, 0.5);
      const ap = win(t, o.bend_t[0] - 0.05, o.bend_t[1] + 0.05, 0.08, 0.1), q = this.I.at(sp), c2 = this.P(cam, { x: cp.x - Math.sin(q.h) * (this.sec.a + 0.12), y: cp.y + Math.cos(q.h) * (this.sec.a + 0.12) });
      if (ap > 0.01) { x.save(); x.globalAlpha = ap; x.fillStyle = INK.orange; x.shadowColor = INK.orange; x.shadowBlur = 16; x.beginPath(); x.arc(c2.x, c2.y, 9, 0, 7); x.fill(); x.restore(); }   // push contact on the outer face
    });
    const a6 = win(t, pushes[0].bend_t[0] - 0.2, pushes[2].out[0], 0.2, 0.25);
    if (a6 > 0.01) { const n = pushes.filter((o) => t >= o.bend_t[0] - 0.15).length; this.plate(`CLOSE THE NECK · SHORT PUSHES ${Math.max(1, n)}/3`, a6); }
    // STEP 07: symmetry axis of the teardrop; free leg still pointing down
    const a7 = win(t, SYM[0], SYM[1], 0.3, 0.3);
    if (a7 > 0.01) {
      const C = O.C, nk = { x: this.dims.neck_at[2], y: this.dims.neck_at[3] }, ux = C.x - nk.x, uy = C.y - nk.y, l = Math.hypot(ux, uy);
      this.dashed(cam, { x: nk.x - ux / l * 1.6, y: nk.y - uy / l * 1.6 }, { x: C.x + ux / l * 2.6, y: C.y + uy / l * 2.6 }, a7, { color: '#ffffff', lw: 2.5, dash: [10, 9] });
      // V2: measured leg angles to the axis (finalDims), drawn from the neck point on both sides of the axis
      const ax = { x: ux / l, y: uy / l }, hA = O.aF, hB = I.at(S.topEnd + 0.01).h + Math.PI, la = this.dims.leg_angles_to_axis_deg;
      const as = smooth((t - SYM[0] - 0.5) / 0.3) * a7;
      [[hA, la[0], -1], [hB, la[1], 1]].forEach(([h, v, sd]) => {
        const dL = { x: Math.cos(h), y: Math.sin(h) }; this.angle(cam, nk, ax, dL, '', { alpha: as, r: 3.6, size: 26, square: false });
        const m = { x: ax.x + dL.x, y: ax.y + dL.y }, ml = Math.hypot(m.x, m.y), pm = this.P(cam, { x: nk.x + m.x / ml * 3.6, y: nk.y + m.y / ml * 3.6 });
        this.tag(pm, `${v.toFixed(0)}°`, { dy: 0, dx: sd * 62, alpha: as, color: '#ffffff', size: 30, align: 'center' });
      });
      const lp = pt(S.loopEnd + 2.0); arrow(x, this.P(cam, { x: lp.x + 0.9, y: 0.9 }), { x: 0, y: 1 }, 1.5 * pxPerMm(cam, lp, W, H), { color: INK.blue, width: 6, alpha: a7, headSize: 22 });
      this.tag(this.P(cam, { x: lp.x + 1.3, y: 1.4 }), 'FREE LEG DOWN', { dy: 0, dx: 0, alpha: a7, color: '#ffffff', size: 24, align: 'left' });
      this.plate(`LEGS ${this.dims.leg_angles_to_axis_deg[0].toFixed(0)}° / ${this.dims.leg_angles_to_axis_deg[1].toFixed(0)}° TO THE AXIS · SYMMETRIC ✓`, a7, PLATE_Y, 26);
    }
    // STEP 08: grip at the loop base
    const a8 = win(t, OPS[6].in[0] + 0.3, OPS[7].bend_t[0] - 0.05, 0.25, 0.2);
    if (a8 > 0.01) { const st = this.station('D', I); this.ring(cam, st.w, 1.5, a8); this.plate('PLIERS AT THE LOOP BASE', a8); }
    // STEP 09: distal leg to horizontal (dotted: the leg before, the target line)
    const b9 = OPS[7].bend_t, a9 = win(t, b9[0] - 0.02, b9[1] + 0.45, 0.2, 0.3);
    if (a9 > 0.01) {
      const st = this.station('D', I), p0 = st.w;
      this.dashed(cam, p0, { x: p0.x + Math.cos(st.h) * 3.5, y: p0.y + Math.sin(st.h) * 3.5 }, a9 * 0.8, { color: 'rgba(220,232,250,0.8)', lw: 2.5, dash: [7, 8] });
      this.dashed(cam, { x: p0.x + 0.5, y: 0 }, { x: p0.x + 6.0, y: 0 }, a9 * 0.8, { color: 'rgba(220,232,250,0.8)', lw: 2.5, dash: [7, 8] });
      this.plate('BASE HELD NARROW · DISTAL LEG TO HORIZONTAL', a9, PLATE_Y, 26);
    }
    const ad = win(t, b9[1] + 0.2, SC.fab[1], 0.3, 0.25);
    if (ad > 0.01) { this.dashed(cam, { x: -8, y: 0 }, { x: 10, y: 0 }, ad, { dy: 30 }); this.plate('ARMS ON ONE LINE ✓', ad, PLATE_Y, 30); }
    // FINAL CHECK (front): height, outer diameter of the round top, arms on one line
    const ac = win(t, CHECK.dims[0], CHECK.turn[0] + 0.1, 0.3, 0.25);
    if (ac > 0.01) {
      const dm = this.dims, a = this.sec.a, C = O.C;
      let xmin = 1e9; for (let s = S.F; s <= S.loopEnd; s += 0.02) xmin = Math.min(xmin, I.at(s).x - a);
      const xl = Math.min(xmin, -0.2) - 0.2, top = dm.loop_height_mm;
      this.dimLine(cam, { x: xl, y: 0 }, { x: xl, y: top }, `HEIGHT ${top.toFixed(1)} mm`, { side: -1, off: 1.1, alpha: ac, labelOff: 20, font: `800 30px ${F}` });
      const r = dm.top_outer_d_mm / 2;
      this.dimLine(cam, { x: C.x - r, y: C.y }, { x: C.x + r, y: C.y }, `OUTER Ø ${dm.top_outer_d_mm.toFixed(1)} mm`, { side: -1, off: top - C.y + 1.0, alpha: ac * smooth((t - CHECK.dims[0] - 0.6) / 0.3), labelOff: 34, font: `800 30px ${F}` });
      this.dashed(cam, { x: -6, y: 0 }, { x: 8, y: 0 }, ac * smooth((t - CHECK.dims[0] - 1.2) / 0.3), { dy: 30 });
      this.plate('ARMS ON ONE LINE ✓', ac * smooth((t - CHECK.dims[0] - 1.2) / 0.3), PLATE_Y, 28);
    }
    // FINAL CHECK (edge-on from above): the whole wire in one plane
    const af = win(t, CHECK.flat[0], SC.check[1], 0.3, 0.25);
    if (af > 0.01) {
      this.dashed(cam, { x: -6, y: 0, z: 0 }, { x: 8, y: 0, z: 0 }, af * 0.9, { dy: 46 });
      this.plate('FLATNESS CHECK ✓', af, 1200, 34); this.tag({ x: W / 2, y: 1265 }, 'EDGE-ON VIEW · ONE PLANE', { dy: 0, alpha: af, size: 24 });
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
    ['TWEED LOOP', 'FORMING PLIERS'].forEach((l, i) => x.fillText(l, tx, R.y + 34 + i * 32));
    x.font = `600 19px ${F}`; x.fillStyle = INK.sub; ['STEPPED CYLINDRICAL BEAK', 'Ø 1.4 · 1.9 · 2.3 mm', '+ CONCAVE BEAK'].forEach((l, i) => x.fillText(l, tx, R.y + 116 + i * 27));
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
  qa({ dt = 0.04 } = {}) {
    this.noRender = true; const rep = { bench: { frames: 0, hits: [], self: { worst_gap_mm: 1e9, at: null }, engaged: [] }, final: this.dims };
    const beakTris = () => { const out = []; this.plier.traverse((m) => { if (m.isMesh && m.userData.beak) out.push(worldTris(m)); }); return out; };
    const O = this.O, a = this.sec.a;
    const selfGap = (t) => {
      const P = []; for (let s = 0; s <= O.L; s += 0.05) { const q = this.I.at(s); P.push([s, q.x, q.y]); }
      for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) { if (P[j][0] - P[i][0] < 3.2) continue; const d = Math.hypot(P[i][1] - P[j][1], P[i][2] - P[j][2]) - 2 * a; if (d < rep.bench.self.worst_gap_mm) rep.bench.self = { worst_gap_mm: +d.toFixed(3), at: +t.toFixed(2), s: [P[i][0], P[j][0]].map((v) => +v.toFixed(2)) }; }
    };
    let n = 0;
    for (let t = SC.fab[0]; t < SC.fab[1]; t += dt) {
      this.renderBench(t, false);
      if (n++ % 3 === 0) selfGap(t);
      if (!this.plier.visible) continue; rep.bench.frames++;
      const pr = penetrations(this.wire.probes(0.85, 1), beakTris()); if (pr.count) rep.bench.hits.push({ t: +t.toFixed(2), ...pr });
    }
    this.renderBench(SC.check[0] + 0.5, false); selfGap(SC.check[0] + 0.5);
    // engaged grips: wire centreline to the beak axis = bend radius, beak surface gap = 0
    for (const o of OPS.filter((q) => q.bend_t)) {
      const t = (o.bend_t[0] + o.bend_t[1]) / 2; this.renderBench(t, false); const st = this.station(o.bend, this.I), R = this.R[o.bend], r = this.spec.plier.step_d_mm[this.SEL[o.bend]] / 2;
      let m = 1e9; for (let s = st.s0 - 0.5; s <= st.s0 + R * Math.abs(this.th[o.bend]) + 0.3; s += 0.01) { const q = this.I.at(s); m = Math.min(m, Math.hypot(q.x - st.c.x, q.y - st.c.y)); }
      rep.bench.engaged.push({ step: o.step, bend: o.bend, beak_step_d_mm: 2 * r, angle_now_deg: +(this.th[o.bend] / D2R).toFixed(1), wire_to_beak_axis_min_mm: +m.toFixed(3), expected_R_mm: +R.toFixed(3), beak_surface_gap_mm: +(m - a - r).toFixed(3) });
    }
    rep.bench.states = STEPS.map((q) => { this.renderBench(q.t[1] - 0.02, false); const e = this.I.at(O.L); return { step: q.n, handout: q.hs, F: +(this.th.F / D2R).toFixed(1), T: +(this.th.T / D2R).toFixed(1), D: +(this.th.D / D2R).toFixed(1), distal_end: [+e.x.toFixed(2), +e.y.toFixed(2)], distal_end_heading_deg: +((e.h / D2R) % 360).toFixed(2) }; });
    rep.bench.length_mm = +O.L.toFixed(3); rep.bench.d_clamp = { concave_face_shift_mm: +this.clamp.shift_mm.toFixed(3), phi_deg: +(this.clamp.phi_rad / D2R).toFixed(2) }; rep.bench.mark2_s = +this.sM2.toFixed(3);
    rep.clinic = this.qaClinic();
    this.noRender = false; return rep;
  }
}
Object.assign(Film.prototype, Clinic);
