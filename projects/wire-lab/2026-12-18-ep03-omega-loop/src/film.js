// CK WIRE LAB · EP03 — HOW TO BEND AN OMEGA LOOP? Step-by-step fabrication from the author's handout
// ("Wire bending — Omega loop exercise", items 1-11), final check on a millimetre grid, one clinical example (omega stop
// mesial to the molar tube). ONE wire (SS 0.0215 x 0.025 in), ONE instrument (Tweed loop forming plier). No voice-over.
//
// Bench world: x right (= MESIAL, as drawn in the handout), y up, wire plane z = 0, camera from the front (+z), tilted
// a little from below so the plier beaks read as 3D while in-plane angles stay true (ortho, 10 deg).
// Clinic world (lower right quadrant from buccal): x MESIAL, y OCCLUSAL, z BUCCAL (same as EP02).
// Evidence: fabrication = ILLUSTRATIVE kinematics (plastic bends formed at the plier, no springback); clinic = geometric
// placement only (no activation, no force values).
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
import { project, arrow, pxPerMm } from '/engines/wire-lab/overlay.js';
import { buildOmega, integrate, frames, finalDims, D2R } from './omega.js';
import { WireMesh3 } from './wiremesh3.js';
import { FPS, OUTRO_T0, SC, isClinic, MARK, OPS, CLOSEUP, DONE, CHECK, CLIN, STEPS, TYPE, OMEGA_EXTRA, clamp01, smooth, easeInOut, easeOut, lerp, win } from './timeline.js';

const W = BRAND.width, H = BRAND.height, F = 'Montserrat, sans-serif';
const TEETH = '/legacy/ck-biomechanics-3d/ck-assets/anatomy/teeth/zanatomy/';
const SPEC = '../assets/omega.json';
const INK = { blue: '#4AA3FF', blue2: '#2478C7', orange: '#FF9A3C', red: '#E56B52', white: '#ffffff', sub: 'rgba(235,242,255,0.78)', ghost: '#BFD9F2' };
const PHI_OPEN = 9 * D2R, BACK = 2.3, TILT = 10 * D2R;
const SIG = { N: -1, G1: +1, G2: +1, G3: +1, D: -1 };
// which jaw opens: at the neck and at the distal bend the concave beak would swing into the loop / the free arm, so the
// round beak opens away from the wire there (QA: wire-in-beak); inside the crown the concave beak opens (free space)
const OPENS_BEAK = { N: true, D: true, G1: false, G2: false, G3: false };          // bend sign: -1 = round beak on the right of the running direction
const V3 = (a) => new THREE.Vector3(a[0], a[1], a[2]);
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
    this.bgC = backgroundCanvas(); this.bgTex = new THREE.CanvasTexture(this.bgC); this.bgTex.colorSpace = THREE.SRGBColorSpace;
    this.spec = await fetch(new URL(SPEC, import.meta.url)).then((x) => x.json());
    this.spec.omega_extra_deg = OMEGA_EXTRA; this.O = buildOmega(this.spec); this.sec = this.O.sec; this.dims = finalDims(this.O);
    this.schedule();
    this.buildBench();
    await this.buildClinic();
    this.buildCards();
    await Promise.all([document.fonts.load(`800 60px ${F}`), document.fonts.load(`600 30px ${F}`), document.fonts.load('500 28px Inter')]);
  }

  // =================================================================================================================
  //  SCHEDULE: bend angles (sum of increments per bend, eased over each bend window) and plier stations
  // =================================================================================================================
  schedule() {
    this.bends = OPS.filter((o) => o.bend_t && o.dTh).map((o) => ({ id: o.bend, d: o.dTh * D2R, t0: o.bend_t[0], t1: o.bend_t[1], step: o.step }));
    // plier track: list of [t0, t1, kind, bendId]
    const T = []; let cur = null;
    for (const o of OPS) {
      if (o.in) { T.push({ k: 'in', t0: o.in[0], t1: o.in[1], to: o.bend }); cur = o.bend; }
      if (o.move) { T.push({ k: 'move', t0: o.move[0], t1: o.move[1], from: cur, to: o.bend }); cur = o.bend; }
      if (o.regrip) T.push({ k: 'regrip', t0: o.regrip[0], t1: o.regrip[1], to: o.bend });
      if (o.close) T.push({ k: 'close', t0: o.close[0], t1: o.close[1], to: o.bend });
      if (o.out) T.push({ k: 'out', t0: o.out[0], t1: o.out[1], from: cur });
    }
    this.track = T;
  }
  thAt(t) {
    const th = { N: 0, G1: 0, G2: 0, G3: 0, D: 0 };
    for (const b of this.bends) th[b.id] += b.d * easeInOut((t - b.t0) / (b.t1 - b.t0));
    return th;
  }
  wireAt(t) { const th = t < SC.hook[1] ? Object.fromEntries(this.O.B.map((b) => [b.id, b.final])) : this.thAt(t); return { th, I: integrate(this.O, th) }; }   // hook: the finished loop
  /** plier frame at a grip: origin = wire centre at the bend start, Y toward the round beak (centre of the bend), Z = +z */
  station(id, I) {
    const b = this.O.B.find((q) => q.id === id), q = I.at(b.s0), sg = SIG[id];
    const t = new THREE.Vector3(Math.cos(q.h), Math.sin(q.h), 0), n = new THREE.Vector3(-Math.sin(q.h), Math.cos(q.h), 0);
    const Y = n.clone().multiplyScalar(sg), Z = new THREE.Vector3(0, 0, 1), X = new THREE.Vector3().crossVectors(Y, Z);
    return { p: new THREE.Vector3(q.x, q.y, 0), q: new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z)), t, n, h: q.h, s0: b.s0, id };
  }
  /** plier pose at time t: {vis, p, q, open, engaged, id} */
  plierAt(t, I) {
    const T = this.track; if (t < T[0].t0) return { vis: false };
    let k = T.length - 1; for (let i = 0; i < T.length; i++) { if (t < T[i].t0) { k = i - 1; break; } }
    const g = T[k], u = clamp01((t - g.t0) / (g.t1 - g.t0));
    const st = (id) => this.station(id, I);
    if (g.k === 'in') { const s = st(g.to), v = easeOut(u); return { vis: true, p: s.p.clone().add(new THREE.Vector3(0, 0, -42 * (1 - v))), q: s.q, open: PHI_OPEN, id: g.to }; }
    if (g.k === 'close') { const s = st(g.to); return { vis: true, p: s.p, q: s.q, open: PHI_OPEN * (1 - easeInOut(u)), engaged: u > 0.98, id: g.to, closing: true }; }
    if (g.k === 'regrip') { const s = st(g.to), b = Math.sin(Math.PI * u); return { vis: true, p: s.p.clone().add(new THREE.Vector3(0, 0, -0.9 * b)), q: s.q, open: PHI_OPEN * 0.6 * b, engaged: b < 0.02, id: g.to }; }
    if (g.k === 'move') {
      const A = st(g.from), B = st(g.to), op = keyed([[0, 0], [0.15, 1], [0.85, 1], [1, 1]], u) * PHI_OPEN;
      const back = keyed([[0.1, 0], [0.3, 1], [0.75, 1], [0.97, 0]], u) * BACK, tr = easeInOut(clamp01((u - 0.3) / 0.45));
      const p = A.p.clone().lerp(B.p, tr).add(new THREE.Vector3(0, 0, -back)), q = A.q.clone().slerp(B.q, tr);
      return { vis: true, p, q, open: u > 0.97 ? PHI_OPEN : op, id: tr < 0.5 ? g.from : g.to, moving: true, tr, A, B };
    }
    if (g.k === 'out') {   // V2: slides off along the beak axis first (distal neck wrapped > 90 deg), opens once clear
      const s = st(g.from); if (u >= 1) return { vis: false }; const op = keyed([[0.3, 0], [0.45, 1]], u) * PHI_OPEN, back = keyed([[0.15, 0], [0.4, BACK], [1, BACK + 45]], u); return { vis: true, p: s.p.clone().add(new THREE.Vector3(0, 0, -back)), q: s.q, open: op, id: g.from }; }
    // after 'close' of the last segment: engaged and still while the bend happens
    const s = st(g.to ?? g.from); return { vis: true, p: s.p, q: s.q, open: 0, engaged: true, id: s.id };
  }

  // =================================================================================================================
  //  BENCH
  // =================================================================================================================
  buildBench() {
    const S = this.bench = new THREE.Scene(); S.environment = this.env; this.lights(S);
    this.wire = new WireMesh3(this.sec, wireMaterial(this.menv), { n: 1400 }); this.wire.mesh.name = 'wire'; S.add(this.wire.mesh);
    this.plier = LIBRARY.tweedLoop(this.menv, { a: this.sec.a, rb: this.O.rb, taper: this.spec.plier.taper_mm_per_mm, tipZ: this.spec.plier.wire_from_beak_end_mm, side: 1, held: 0, tipH: 0.25 });
    this.plier.visible = false; S.add(this.plier);
    this.ortho = new THREE.OrthographicCamera(-10, 10, 10, -10, 1, 2000);
    this.persp = new THREE.PerspectiveCamera(20, W / H, 1, 3000);
    this.clipBack = [new THREE.Plane(new THREE.Vector3(0, 0, 1), 4.5)]; this.clipClose = [new THREE.Plane(new THREE.Vector3(0, 0, 1), 9)];
    // pencil mark (small dark-blue band on the wire)
    const mk = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.7, 16), new THREE.MeshBasicMaterial({ color: '#1c3f7a', transparent: true }));
    mk.rotation.x = Math.PI / 2; mk.position.set(0, this.sec.a + 0.01, 0); this.markMesh = mk; S.add(mk);
  }
  lights(S, k = 1) {
    S.add(new THREE.AmbientLight('#9fb4d6', 0.25 * k));
    const key = new THREE.DirectionalLight('#fff6ea', 2.2 * k); key.position.set(-40, 60, 80); S.add(key);
    const rimL = new THREE.DirectionalLight('#7fb2ff', 2.6 * k); rimL.position.set(-80, 10, -60); S.add(rimL);
    const rimR = new THREE.DirectionalLight('#a9cbff', 2.0 * k); rimR.position.set(90, 30, -50); S.add(rimR);
    const fill = new THREE.DirectionalLight('#dfe8ff', 0.6 * k); fill.position.set(60, -40, 70); S.add(fill);
  }
  /** turned-over transform (final check, clinic): rotate pi about the x axis through the arm line (loop below) */
  flipT(u) { const c = Math.cos(Math.PI * u), s = Math.sin(Math.PI * u); return (p, dir = false) => [p[0], c * p[1] - s * p[2], s * p[1] + c * p[2]]; }
  renderBench(t, cam = true) {
    const { th, I } = this.wireAt(t); this.I = I; this.th = th;
    const fl = t < SC.mat[0] ? 1 : t >= CHECK.flip[0] ? easeInOut((t - CHECK.flip[0]) / (CHECK.flip[1] - CHECK.flip[0])) : 0;
    this.flip = fl; this.f3 = frames(I.at, fl > 0 ? this.flipT(fl) : null);
    this.wire.update(this.f3, 0, this.O.L);
    const ma = t < MARK.dot[0] ? 0 : t < SC.check[0] ? smooth((t - MARK.dot[0]) / 0.3) : 1 - smooth((t - SC.check[0]) / 0.3);
    this.markMesh.visible = ma > 0.01 && fl < 0.01; this.markMesh.material.opacity = ma;
    if (this.markMesh.visible) { const q = I.at(this.O.S.mark), n = [-Math.sin(q.h), Math.cos(q.h)]; this.markMesh.position.set(q.x + n[0] * (this.sec.a + 0.01), q.y + n[1] * (this.sec.a + 0.01), 0); }
    const P = this.pp = this.plierAt(t, I), pl = this.plier;
    pl.visible = !!P.vis && t >= SC.fab[0] && t < DONE[1];
    if (pl.visible) { pl.position.copy(P.p); pl.quaternion.copy(P.q); pl.mandrel = OPENS_BEAK[P.id] && !(P.id === 'N' && Math.abs(this.th.N) > 92 * D2R) ? -1 : 1; pl.setOpen(P.open); pl.updateMatrixWorld(true); }   // V2: neck wrapped > 90 deg round the beak -> the concave beak opens
    if (!cam) return;
    const close = t >= CLOSEUP[0] && t < CLOSEUP[1];
    const C = close ? this.closeCam(t) : this.orthoCam(t); this.benchCam = C; this.isClose = close;
    if (!this.noRender) { this.renderer.clippingPlanes = close ? this.clipClose : this.clipBack; this.renderer.render(this.bench, C); this.renderer.clippingPlanes = []; }
  }
  // ---------- cameras ------------------------------------------------------------------------------------------------
  frameKeys() {
    if (this._fk) return this._fk;
    const fab = { cx: -2.05, cy: 1.15, h: 15.5 };
    this._fk = [
      { t: 0, cx: -1.95, cy: -1.4, h: 13 }, { t: SC.hook[1] - 0.05, cx: -1.95, cy: -1.4, h: 13 },
      { t: SC.mat[0], cx: -2, cy: 0, h: 64 }, { t: SC.mat[1] - 0.1, cx: -2, cy: 0, h: 64 },
      { t: MARK.ruler[0], cx: 0, cy: 0.5, h: 30 }, { t: MARK.dot[1] + 0.3, cx: 0, cy: 0.5, h: 30 },
      { t: OPS[0].in[0] + 0.3, ...fab }, { t: DONE[0], ...fab },
      { t: DONE[0] + 0.5, cx: -2.2, cy: 1.0, h: 26 }, { t: CHECK.flip[1], cx: -2.2, cy: -1.0, h: 26 },
      { t: CHECK.dims[0] + 0.2, cx: -2.3, cy: -1.6, h: 15 }, { t: SC.check[1], cx: -2.3, cy: -1.6, h: 15 },
    ];
    return this._fk;
  }
  orthoCam(t) {
    const K = this.frameKeys(); let k = K[K.length - 1];
    if (t <= K[0].t) k = K[0]; else for (let i = 0; i + 1 < K.length; i++) { const a = K[i], b = K[i + 1]; if (t <= b.t) { const u = easeInOut((t - a.t) / Math.max(1e-6, b.t - a.t)); k = { cx: lerp(a.cx, b.cx, u), cy: lerp(a.cy, b.cy, u), h: lerp(a.h, b.h, u) }; break; } }
    const C = this.ortho, hh = k.h / 2, hw = hh * W / H;
    C.left = -hw; C.right = hw; C.top = hh; C.bottom = -hh;
    C.position.set(k.cx, k.cy - Math.sin(TILT) * 400, Math.cos(TILT) * 400); C.up.set(0, 1, 0); C.lookAt(k.cx, k.cy, 0);
    C.updateProjectionMatrix(); C.updateMatrixWorld(); this.frame = { ...k, hw, hh }; return C;
  }
  /** macro side view of the grip at the mark (step 03): beak axis across the frame, wire seen along its length */
  closeCam(t) {
    const C = this.persp, s = this.station('N', this.I), u = easeInOut(clamp01((t - CLOSEUP[0]) / (CLOSEUP[1] - CLOSEUP[0])));
    const tgt = s.p.clone().add(new THREE.Vector3(-0.3, 0.7, 0.2)), az = lerp(-14, -4, u) * D2R, d = 62;
    C.fov = 13; C.position.set(tgt.x + Math.sin(az) * d, tgt.y - Math.cos(az) * d * 0.94, tgt.z + d * 0.34); C.up.set(0, 0, 1); C.lookAt(tgt);
    C.updateProjectionMatrix(); C.updateMatrixWorld(); this.frame = null; return C;
  }
  // ---------- overlays ---------------------------------------------------------------------------------------------
  P(cam, p) { return project(cam, p, W, H); }
  grid(t) {
    const cam = this.benchCam; if (this.isClose || !cam) return;
    const a = Math.max(win(t, SC.mat[0], SC.fab[1], 0.3, 0.3) * 0.75, win(t, SC.check[0] + 0.6, SC.check[1], 0.4, 0.25));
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
    if (k * 5 < 440) { const L = 5 * k, x0 = 70, y0 = 1290; x.globalAlpha = a * 0.9; x.strokeStyle = INK.blue; x.lineWidth = 3; x.beginPath(); x.moveTo(x0, y0); x.lineTo(x0 + L, y0); for (let i = 0; i <= 5; i++) { x.moveTo(x0 + i * k, y0 - (i % 5 ? 7 : 13)); x.lineTo(x0 + i * k, y0); } x.stroke();
      x.font = `600 24px ${F}`; x.fillStyle = INK.sub; x.textBaseline = 'bottom'; x.fillText('5 mm', x0 + L + 12, y0 + 10); }
    x.restore();
  }
  tag(p, s, { dx = 0, dy = -44, alpha = 1, color = INK.sub, size = 24, align = 'center', bg = false } = {}) {
    if (alpha <= 0.01) return; const x = this.ctx; x.save(); x.globalAlpha = alpha; x.font = `700 ${size}px ${F}`; x.textAlign = align; x.textBaseline = 'middle';
    if ('letterSpacing' in x) x.letterSpacing = '2px';
    if (bg) { const w = x.measureText(s).width + 44, h = size * 1.9, cx = p.x + dx - (align === 'center' ? w / 2 : align === 'right' ? w - 22 : 22); x.fillStyle = 'rgba(8,16,30,0.82)'; x.strokeStyle = 'rgba(36,120,199,0.55)'; x.lineWidth = 1.5; x.beginPath(); x.roundRect(cx, p.y + dy - h / 2, w, h, h / 2); x.fill(); x.stroke(); } x.shadowColor = 'rgba(0,0,0,0.9)'; x.shadowBlur = 10; x.fillStyle = color; x.fillText(s, p.x + dx, p.y + dy); x.restore();
  }
  callout(p, l, s, { alpha = 1, color = '#ffffff', size = 26, align = 'center' } = {}) {
    if (alpha <= 0.01) return; const x = this.ctx; x.save(); x.globalAlpha = alpha * 0.75; x.strokeStyle = color; x.lineWidth = 2; x.beginPath(); x.moveTo(p.x, p.y); x.lineTo(l.x, l.y + (l.y > p.y ? -size * 0.9 : 12)); x.stroke();
    x.globalAlpha = alpha; x.fillStyle = color; x.beginPath(); x.arc(p.x, p.y, 5, 0, 7); x.fill(); x.restore();
    this.tag(l, s, { alpha, dy: 0, color, size, align });
  }
  dimLine(cam, A, B, label, { side = 1, off = 1.0, alpha = 1, color = INK.blue, font = `700 30px ${F}`, labelOff = 30 } = {}) {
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
      x.fillText(label, (pa.x + pb.x) / 2 + nx * labelOff * (Math.abs(nx) > 0.5 ? 2.0 : 1), (pa.y + pb.y) / 2 + ny * labelOff); }
    x.restore();
  }
  /** angle between two rays from vertex V (world): thin blue arc + label; optional dotted reference ray (previous position) */
  angle(cam, V, dA, dB, label, { r = 2.2, alpha = 1, ref = null, lab = 1.55, color = INK.blue, size = 40 } = {}) {
    if (alpha <= 0.01) return; const x = this.ctx, k = pxPerMm(cam, V, W, H), c = this.P(cam, V);
    const scr = (d) => { const p = this.P(cam, { x: V.x + d.x, y: V.y + d.y }); return Math.atan2(p.y - c.y, p.x - c.x); };
    let a0 = scr(dA), a1 = scr(dB), da = a1 - a0; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI;
    x.save(); x.globalAlpha = alpha; x.lineCap = 'round';
    if (ref) { x.setLineDash([7, 8]); x.strokeStyle = 'rgba(220,232,250,0.75)'; x.lineWidth = 2.5; const e = this.P(cam, { x: V.x + ref.x, y: V.y + ref.y }); x.beginPath(); x.moveTo(c.x, c.y); x.lineTo(e.x, e.y); x.stroke(); x.setLineDash([]); }
    x.strokeStyle = color; x.lineWidth = 4; x.shadowColor = color; x.shadowBlur = 12; x.beginPath(); x.arc(c.x, c.y, r * k, a0, a0 + da, da < 0); x.stroke();
    if (Math.abs(Math.abs(da) - Math.PI / 2) < 0.03 && !label.includes('MESIAL') && !label.includes('DISTAL')) {   // right-angle square
      const s = 0.75 * r * k * 0.55, u0 = [Math.cos(a0), Math.sin(a0)], u1 = [Math.cos(a0 + da), Math.sin(a0 + da)];
      x.lineWidth = 2.5; x.beginPath(); x.moveTo(c.x + u0[0] * s, c.y + u0[1] * s); x.lineTo(c.x + (u0[0] + u1[0]) * s, c.y + (u0[1] + u1[1]) * s); x.lineTo(c.x + u1[0] * s, c.y + u1[1] * s); x.stroke();
    }
    x.restore();
    const am = a0 + da / 2; this.tag({ x: c.x + Math.cos(am) * r * k * lab, y: c.y + Math.sin(am) * r * k * lab }, label, { dy: 0, alpha, color: '#ffffff', size });
  }
  ruler(cam, A, B, alpha) {
    if (alpha <= 0.01) return; const x = this.ctx, k = pxPerMm(cam, A, W, H), a = this.P(cam, A), b = this.P(cam, B);
    const L = Math.hypot(B.x - A.x, B.y - A.y), ux = (b.x - a.x) / (L * k), uy = (b.y - a.y) / (L * k), nx = -uy, ny = ux;
    const o = 0.9 * k, w = 2.4 * k, P = (s, d) => ({ x: a.x + ux * s * k + nx * d, y: a.y + uy * s * k + ny * d });
    x.save(); x.globalAlpha = alpha * 0.92;
    const q = [P(-0.8, o), P(L + 0.8, o), P(L + 0.8, o + w), P(-0.8, o + w)];
    const gr = x.createLinearGradient(q[0].x, q[0].y, q[3].x, q[3].y); gr.addColorStop(0, '#dfe6ee'); gr.addColorStop(1, '#9aa6b4');
    x.fillStyle = gr; x.strokeStyle = 'rgba(40,50,64,0.8)'; x.lineWidth = 2; x.beginPath(); q.forEach((p, i) => (i ? x.lineTo(p.x, p.y) : x.moveTo(p.x, p.y))); x.closePath(); x.fill(); x.stroke();
    x.strokeStyle = '#1b2430'; x.fillStyle = '#1b2430'; x.font = `700 ${Math.round(Math.min(22, k * 0.8))}px ${F}`; x.textAlign = 'center'; x.textBaseline = 'middle';
    for (let i = 0; i <= Math.floor(L); i++) {
      const len = i % 5 === 0 ? 0.95 : 0.5, p0 = P(i, o), p1 = P(i, o + len * k); x.lineWidth = i % 5 === 0 ? 2.2 : 1.3; x.beginPath(); x.moveTo(p0.x, p0.y); x.lineTo(p1.x, p1.y); x.stroke();
      if (i % 5 === 0 && k > 9) { const pt = P(i, o + 1.6 * k); x.fillText(String(i), pt.x, pt.y); }
    }
    x.restore();
  }
  /** curved arrow showing the direction of the next bend (around the round beak centre) */
  bendArrow(cam, st, sg, alpha, R = 2.3) {
    if (alpha <= 0.01) return; const x = this.ctx, c0 = st.p.clone().addScaledVector(st.n, sg * this.O.R), c = this.P(cam, c0), k = pxPerMm(cam, c0, W, H);
    const d = st.t.clone().addScaledVector(st.n, 0), a0 = Math.atan2(-(d.y), d.x) + (sg > 0 ? 0.0 : 0), r = R * k;
    // arc from the downstream tangent direction, turning with the bend
    const start = Math.atan2(-(st.n.y * -sg), st.n.x * -sg) + (sg > 0 ? -0.2 : 0.2) * 0, dir = sg > 0 ? -1 : 1;
    const A0 = Math.atan2(-(st.t.y), st.t.x) + dir * 0.25, A1 = A0 + dir * 1.15;
    x.save(); x.globalAlpha = alpha; x.strokeStyle = INK.orange; x.lineWidth = 5; x.lineCap = 'round'; x.shadowColor = INK.orange; x.shadowBlur = 14;
    const px = (a) => ({ x: c.x + Math.cos(a) * r, y: c.y + Math.sin(a) * r });
    x.beginPath(); x.arc(c.x, c.y, r, A0, A1, dir < 0); x.stroke();
    const e = px(A1), tg = { x: -Math.sin(A1) * dir, y: Math.cos(A1) * dir }; x.fillStyle = INK.orange; x.beginPath(); x.moveTo(e.x + tg.x * 18, e.y + tg.y * 18); x.lineTo(e.x - tg.y * 11, e.y + tg.x * 11); x.lineTo(e.x + tg.y * 11, e.y - tg.x * 11); x.closePath(); x.fill();
    x.restore();
  }
  overlayBench(t) {
    const cam = this.benchCam, I = this.I, S = this.O.S, O = this.O, x = this.ctx;
    if (!cam || this.isClose) { this.overlayClose(t); return; }
    const at = (s) => I.at(s), pt = (s) => { const q = at(s); return { x: q.x, y: q.y }; }, dir = (h) => ({ x: Math.cos(h), y: Math.sin(h) }), L = 3.2;
    // STEP 01 marking: ruler from the mesial end to the mark, pencil dot, label
    const ar = win(t, MARK.ruler[0], MARK.ruler[1] + 0.05, 0.25, 0.3);
    if (ar > 0.01) { this.ruler(cam, { x: 15, y: 0 }, { x: 0, y: 0 }, ar); this.tag(this.P(cam, { x: 0, y: 0 }), 'MARK', { dy: -60, alpha: smooth((t - MARK.dot[0]) / 0.25) * ar, color: '#ffffff', size: 34 }); }
    // STEP 02: 20 deg (distal leg vs its original straight line)
    const N0 = pt(S.mark), h20 = at(S.mark + O.R * Math.abs(this.th.N) + 0.05).h;
    this.angle(cam, N0, { x: -L, y: 0 }, dir(h20), '20°', { alpha: win(t, OPS[0].bend_t[0] + 0.2, OPS[1].regrip[0], 0.2, 0.25), ref: { x: -L * 1.4, y: 0 }, r: 2.6 });
    // STEP 04: 90 deg at g1 between the gripped (upstream) segment and the distal leg
    const a4 = win(t, 13.6, 14.75, 0.2, 0.2), g1 = pt(S.g1), hg1 = at(S.g1).h;
    if (a4 > 0.01) this.angle(cam, g1, dir(hg1 + Math.PI), dir(at(S.g1 + O.R * this.th.G1 + 0.05).h), '90°', { alpha: a4, r: 1.5, lab: 1.9 });
    // STEP 06 / 07: at g2 — 135 deg then 90 deg between the gripped segment and the distal leg
    const g2 = pt(S.g2), hg2 = at(S.g2).h, hl = at(S.g2 + O.R * this.th.G2 + 0.05).h;
    const a6 = win(t, 16.5, 18.45, 0.2, 0.2), a7 = win(t, 19.0, 20.35, 0.2, 0.2);
    if (a6 > 0.01) this.angle(cam, g2, dir(hg2 + Math.PI), dir(hl), `${Math.round(180 - this.th.G2 / D2R)}°`, { alpha: a6, r: 1.5, lab: 1.95, ref: dir(hg2) });
    if (a7 > 0.01) this.angle(cam, g2, dir(hg2 + Math.PI), dir(hl), `${Math.round(180 - this.th.G2 / D2R)}°`, { alpha: a7, r: 1.5, lab: 1.95 });
    // STEP 08: grip point + direction of the coming bend
    const a8c = win(t, 23.75, 24.75, 0.2, 0.25), g3c = pt(S.g3c), hg3c = at(S.g3c).h;
    if (a8c > 0.01) this.angle(cam, g3c, dir(hg3c), dir(at(S.g3c + O.R * this.th.G3 + 0.05).h), ' ', { alpha: a8c, r: 1.6, lab: 2.2, ref: dir(hg3c), size: 28 });
    if (a8c > 0.01) this.tag({ x: W / 2, y: 1330 }, `PLIERS MORE BACKWARD · ROUND THE TOP +${Math.round(this.th.G3 / D2R)}°`, { dy: 0, alpha: a8c, color: '#ffffff', size: 28, bg: true });
    const a8 = win(t, 20.85, 21.5, 0.2, 0.2); if (a8 > 0.01) { const st = this.station('N', I); this.bendArrow(cam, st, -1, a8, 2.0); this.tag({ x: W / 2, y: 1330 }, 'PLIERS BACK AT THE MARK · MORE BACKWARD', { dy: 0, alpha: a8, color: '#ffffff', size: 28, bg: true }); }
    // STEP 09: MESIAL 60 then DISTAL 90 (dotted previous positions)
    const a9 = win(t, 21.5, 22.95, 0.2, 0.25);
    if (a9 > 0.01) { const hn = at(S.mark + O.R * Math.abs(this.th.N) + 0.02).h, h0 = Math.PI - 30 * D2R; this.tag({ x: W / 2, y: 1330 }, `MESIAL 60° + ${OMEGA_EXTRA}°`, { dy: 0, alpha: a9, color: '#ffffff', size: 30, bg: true }); this.angle(cam, N0, dir(h0), dir(hn), ' ', { alpha: a9, r: 2.4, lab: 1.75, ref: { x: Math.cos(h0) * 4, y: Math.sin(h0) * 4 }, size: 30 }); }
    const a10 = win(t, 25.8, 27.4, 0.2, 0.25), g3 = pt(S.g3), hg3 = at(S.g3).h;
    if (a10 > 0.01) this.angle(cam, g3, dir(hg3), dir(at(S.g3 + O.R * Math.abs(this.th.D) + 0.05).h), 'DISTAL 90°', { alpha: a10, r: 2.4, lab: 1.15, ref: { x: Math.cos(hg3) * 4, y: Math.sin(hg3) * 4 }, size: 30 });
    // DONE: straight-edge through both arms
    const ad = win(t, DONE[0] + 0.1, SC.check[0] + 0.2, 0.3, 0.25);
    if (ad > 0.01) {
      const a = this.P(cam, { x: 12, y: 0 }), b = this.P(cam, { x: -14, y: 0 });
      x.save(); x.globalAlpha = ad; x.strokeStyle = INK.blue; x.lineWidth = 2.5; x.setLineDash([14, 10]); x.shadowColor = INK.blue; x.shadowBlur = 10; x.beginPath(); x.moveTo(a.x, a.y + 26); x.lineTo(b.x, b.y + 26); x.stroke(); x.restore();
      this.tag({ x: W / 2, y: a.y + 70 }, 'ARMS ON ONE STRAIGHT LINE ✓', { dy: 0, alpha: ad, color: '#ffffff', size: 28 });
    }
    // FINAL CHECK: dimensions of the finished loop on the grid (turned over, loop below the arms)
    const ac = win(t, CHECK.dims[0], SC.check[1], 0.3, 0.25);
    if (ac > 0.01 && this.flip > 0.99) {
      const d = this.dims, a = this.sec.a, f = (s) => { const q = this.f3(s).p; return { x: q[0], y: q[1] }; };
      let xmin = 1e9, xmax = -1e9, ymin = 1e9; for (let s = S.mark; s <= S.loopEnd; s += 0.02) { const q = f(s); xmin = Math.min(xmin, q.x); xmax = Math.max(xmax, q.x); ymin = Math.min(ymin, q.y); }
      this.dimLine(cam, { x: xmax + a, y: ymin - a }, { x: xmin - a, y: ymin - a }, `${d.loop_outer_width_mm.toFixed(1)} mm`, { side: -1, off: 0.9, alpha: ac });
      this.dimLine(cam, { x: xmin - a, y: a }, { x: xmin - a, y: ymin - a }, `${(d.loop_outer_height_mm).toFixed(1)} mm`, { side: 1, off: 1.0, alpha: ac, labelOff: 46 });
      const c1 = f(S.g1), c2 = f(S.g1 + O.R * Math.PI), inner = this.P(cam, { x: (c1.x + c2.x) / 2, y: (c1.y + c2.y) / 2 });   // crown circle centre
      this.callout(inner, { x: inner.x + 120, y: inner.y + 450 }, `INNER Ø ${d.loop_inner_d_mm.toFixed(1)} mm = ROUND BEAK`, { alpha: ac, size: 24 });
      const n1 = f(S.mark + O.R * (Math.PI / 2 + O.al)), n2 = f(S.g3), neck = this.P(cam, { x: (n1.x + n2.x) / 2, y: (n1.y + n2.y) / 2 });
      this.callout(neck, { x: neck.x + 330, y: neck.y + 170 }, `NECK ${d.neck_inner_gap_mm.toFixed(1)} mm · Ω`, { alpha: ac, size: 24 });
      this.tag({ x: W / 2, y: 1610 }, 'DEMO SIZE · SET BY THE PLIER BEAK AT 1–1.5 mm', { dy: 0, alpha: ac * 0.9, size: 22 });
      const L0 = this.P(cam, { x: 1.6, y: 0 }), L1 = this.P(cam, { x: -6.4, y: 0 });
      x.save(); x.globalAlpha = ac * 0.8; x.strokeStyle = INK.blue; x.lineWidth = 2; x.setLineDash([10, 8]); x.beginPath(); x.moveTo(L0.x, L0.y - 22); x.lineTo(L1.x, L1.y - 22); x.stroke(); x.restore();
      this.tag({ x: L0.x - 120, y: L0.y - 60 }, 'HORIZONTAL ✓', { dy: 0, alpha: ac, color: '#ffffff', size: 24 });
    }
  }
  /** step 03 macro: wire seated 1-1.5 mm below the beak end */
  overlayClose(t) {
    const cam = this.benchCam; if (!cam) return; const a = win(t, CLOSEUP[0] + 0.45, CLOSEUP[1], 0.25, 0.2); if (a <= 0.01) return;
    const st = this.station('N', this.I), c = st.p.clone().addScaledVector(st.n, -1 * this.O.R);   // round beak axis (N: beak on the right of the running direction = -n)
    const tipZ = this.spec.plier.wire_from_beak_end_mm, b = this.sec.b;
    const A = { x: c.x + 0, y: c.y, z: 0 }, B = { x: c.x, y: c.y, z: tipZ };
    const pa = this.P(cam, A), pb = this.P(cam, B), x = this.ctx, k = pxPerMm(cam, st.p, W, H);
    x.save(); x.globalAlpha = a; x.strokeStyle = INK.blue; x.lineWidth = 3.5; x.shadowColor = INK.blue; x.shadowBlur = 10;
    const dl = Math.hypot(pb.x - pa.x, pb.y - pa.y) || 1, off = { x: (pb.y - pa.y) / dl * 2.6 * k, y: -(pb.x - pa.x) / dl * 2.6 * k }; if (off.x < 0) { off.x *= -1; off.y *= -1; }
    const qa = { x: pa.x + off.x, y: pa.y + off.y }, qb = { x: pb.x + off.x, y: pb.y + off.y };
    x.beginPath(); x.moveTo(qa.x, qa.y); x.lineTo(qb.x, qb.y); for (const p of [qa, qb]) { x.moveTo(p.x - off.x / (2.6 * k) * 16, p.y - off.y / (2.6 * k) * 16); x.lineTo(p.x + off.x / (2.6 * k) * 16, p.y + off.y / (2.6 * k) * 16); } x.stroke();
    x.setLineDash([4, 6]); x.lineWidth = 1.5; x.beginPath(); x.moveTo(pa.x, pa.y); x.lineTo(qa.x, qa.y); x.moveTo(pb.x, pb.y); x.lineTo(qb.x, qb.y); x.stroke(); x.restore();
    this.tag({ x: (qa.x + qb.x) / 2 + 30, y: (qa.y + qb.y) / 2 }, '1–1.5 mm', { dy: 0, alpha: a, color: '#ffffff', size: 44, align: 'left' });
    this.tag({ x: W / 2, y: 1470 }, 'WIRE 1–1.5 mm FROM THE BEAK END', { dy: 0, alpha: a, color: '#ffffff', size: 28, bg: true });
  }

  // =================================================================================================================
  //  CLINIC: lower right quadrant from buccal; archwire with the omega stop mesial to the 46 tube
  // =================================================================================================================
  async buildClinic() {
    const S = this.clinic = new THREE.Scene(); S.background = this.bgTex; S.environment = this.env; this.lights(S, 0.9);
    const FDI = this.FDI = [43, 44, 45, 46], CL = this.spec.clinic;
    const loader = new GLTFLoader(), load = async (n) => { const g = await loader.loadAsync(TEETH + n + '/tooth.glb'); let m; g.scene.traverse((o) => { if (o.isMesh && !m) m = o; }); const geo = m.geometry.clone(); geo.rotateZ(Math.PI); geo.computeVertexNormals(); geo.computeBoundingBox(); return geo; };
    const G = {}; await Promise.all(FDI.map(async (n) => { G[n] = await load(n); }));
    const man = await Promise.all(FDI.map((n) => fetch(TEETH + n + '/manifest.json').then((x) => x.json())));
    this.cej = Object.fromEntries(man.map((m, i) => [FDI[i], m.validation.crown_height_est_mm]));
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
    const x45 = 0, x44 = wd(45) / 2 + wd(44) / 2, x43 = x44 + wd(44) / 2 + wd(43) / 2, x46 = -wd(45) / 2 - wd(46) / 2;
    this.xs = { 43: x43, 44: x44, 45: x45, 46: x46 };
    const buccalZ = (g, y0, y1, xh) => { const p = g.attributes.position; let z = -1e9; for (let i = 0; i < p.count; i++) if (p.getY(i) > y0 && p.getY(i) < y1 && Math.abs(p.getX(i)) < xh) z = Math.max(z, p.getZ(i)); return z; };
    this.teeth = {};
    const mk = (fdi, band) => {
      const g = G[fdi], grp = new THREE.Group(), m = new THREE.Mesh(g, toothMat(this.cej[fdi])); m.castShadow = m.receiveShadow = true; m.name = `tooth ${fdi}`; grp.add(m);
      const zb = buccalZ(g, ...band); m.position.z = -zb; grp.position.x = this.xs[fdi]; this.teeth[fdi] = { grp, mesh: m, zb, g }; S.add(grp); return grp;
    };
    for (const n of [43, 44, 45]) mk(n, [yB - 1.65, yB + 1.65, 1.7]);
    mk(46, [yB - 1.3, yB + 1.3, CL.tubeLen / 2 + 0.2]);
    const metal = steel(this.menv, { rough: 0.22, color: '#d3d8df' }); this.br = {};
    const ligMat = () => new THREE.MeshPhysicalMaterial({ color: '#d9dee6', roughness: 0.45, envMap: this.env });
    for (const n of [43, 44, 45]) {
      const b = twinBracket(metal.clone(), { slotIn: CL.slot_in[0], depthIn: CL.slot_in[1], b: this.sec.b }); b.mesh.name = `bracket ${n}`; b.mesh.position.set(0, yB, 0); this.teeth[n].grp.add(b.mesh); this.br[n] = b;
      const lg = ligature(b, ligMat()); lg.name = `ligature ${n}`; lg.position.set(0, yB, 0); this.teeth[n].grp.add(lg);
    }
    this.zW = this.br[45].slotZ; this.yB = yB; this.bw = this.br[45].w;
    {   // 46 single buccal tube, lumen 0.022 x 0.028 in, coaxial with the bracket slots (straight archwire)
      const L = CL.tubeLen, hy = CL.tube_lumen_in[0] * 25.4 / 2, hz = CL.tube_lumen_in[1] * 25.4 / 2, w = 0.2, zT = this.zW, parts = [];
      const box = (x0, x1, y0, y1, z0, z1) => { const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0); g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); return g.toNonIndexed(); };
      parts.push(box(-L / 2 - 0.3, L / 2 + 0.3, -1.4, 1.4, 0, 0.32));
      parts.push(box(-L / 2, L / 2, -hy - w, hy + w, 0.3, zT - hz - w + 0.01));
      parts.push(box(-L / 2, L / 2, hy, hy + w, zT - hz - w, zT + hz + w)); parts.push(box(-L / 2, L / 2, -hy - w, -hy, zT - hz - w, zT + hz + w));
      parts.push(box(-L / 2, L / 2, -hy, hy, zT + hz, zT + hz + w)); parts.push(box(-L / 2, L / 2, -hy, hy, zT - hz - w, zT - hz));
      const tm = new THREE.Mesh(mergeGeometries(parts), metal.clone()); tm.name = 'tube 46'; tm.position.set(0, yB, 0); this.teeth[46].grp.add(tm); this.tube = tm;
      this.tubeX = [x46 - L / 2, x46 + L / 2];
    }
    // archwire with the omega: the finished bench shape turned over (loop gingival), arms extended mesially / distally
    const Of = this.O, Ifin = integrate(Of, Object.fromEntries(Of.B.map((b) => [b.id, b.final])));
    let xmin = 1e9; for (let s = Of.S.mark; s <= Of.S.loopEnd; s += 0.01) xmin = Math.min(xmin, Ifin.at(s).x);
    const xLoopDistal = xmin - this.sec.a;                                     // outer distal face of the loop (bench x)
    this.cx0 = this.tubeX[1] + CL.stop_gap_mm - xLoopDistal;                    // bench x -> clinic x shift
    const ext = 30, sEnd = Of.L, distalEnd = this.tubeX[0] - 1.2;               // distal end 1.2 mm beyond the tube
    this.cwireF = (s) => {
      let q; if (s < 0) { const a = Ifin.at(0); q = { x: a.x - s, y: 0, h: Math.PI }; } else if (s > sEnd) { const a = Ifin.at(sEnd); q = { x: a.x - (s - sEnd), y: a.y, h: Math.PI }; } else q = Ifin.at(s);
      return { p: [q.x + this.cx0, yB - q.y, this.zW], t: [Math.cos(q.h), -Math.sin(q.h), 0], u: [-Math.sin(q.h), -Math.cos(q.h), 0], v: [0, 0, -1] };
    };
    this.cS = [-ext, sEnd + (Ifin.at(sEnd).x + this.cx0 - distalEnd)];
    this.cwire = new WireMesh3(this.sec, wireMaterial(this.menv, { color: '#9aa4b1', roughness: 0.3 }), { n: 1600 }); this.cwire.mesh.name = 'archwire with omega'; this.cwire.update(this.cwireF, ...this.cS); S.add(this.cwire.mesh);
    this.loopX = [xmin + this.cx0, null]; let xmax = -1e9, ymax = -1e9; for (let s = Of.S.mark; s <= Of.S.loopEnd; s += 0.01) { const q = Ifin.at(s); xmax = Math.max(xmax, q.x); ymax = Math.max(ymax, q.y); }
    this.loopX[1] = xmax + this.cx0; this.loopBottom = yB - ymax - this.sec.a;
    this.makeGums();
    this.clinicCam = new THREE.PerspectiveCamera(24, W / H, 1, 3000);
  }
  /** schematic gingiva + alveolar bone (translucent, lingual of the archwire plane), as EP02 */
  makeGums() {
    const S = this.clinic, xs = this.xs, c = this.cej, wd = (n) => this.teeth[n].g.boundingBox.max.x - this.teeth[n].g.boundingBox.min.x;
    let zMaxRoot = -1e9; for (const n of this.FDI) { const tt = this.teeth[n], p = tt.g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) < -c[n] - 1.5) zMaxRoot = Math.max(zMaxRoot, p.getZ(i) - tt.zb); }
    this.zBoneFront = Math.min(zMaxRoot + 0.5, this.zW - this.sec.b - 0.45);
    const X0 = xs[46] - wd(46) / 2 - 8, X1 = xs[43] + wd(43) / 2 + 7, crest = [[X1, -c[43] - 1.6]];
    for (const n of [43, 44, 45, 46]) crest.push([xs[n] + wd(n) / 2 - 0.6, -c[n] - 1.0], [xs[n], -c[n] - 1.8], [xs[n] - wd(n) / 2 + 0.6, -c[n] - 1.0]);
    crest.push([X0, -c[46] - 2.0]); crest.sort((a, b) => b[0] - a[0]);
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
    const bm = new THREE.MeshPhysicalMaterial({ color: '#9fb3cc', emissive: '#5d7696', emissiveIntensity: 0.55, roughness: 0.7, transparent: true, opacity: 0.5, depthWrite: false, envMap: this.env, envMapIntensity: 0.2 });
    fade(bm, -36); this.bone = new THREE.Mesh(geo, bm); this.bone.renderOrder = 8; this.bone.name = 'bone'; S.add(this.bone);
    const gtop = crest.map(([px, py]) => [px, py + 2.6]), gb = crest.map(([px, py]) => [px, py - 4.0]).reverse();
    const gs = new THREE.Shape(); gs.moveTo(gtop[0][0], gtop[0][1]); for (const v of new THREE.SplineCurve(gtop.map(([a, b]) => new THREE.Vector2(a, b))).getPoints(120)) gs.lineTo(v.x, v.y); for (const v of new THREE.SplineCurve(gb.map(([a, b]) => new THREE.Vector2(a, b))).getPoints(120)) gs.lineTo(v.x, v.y); gs.closePath();
    const gz1 = Math.min(this.zBoneFront + 0.8, this.zW - this.sec.b - 0.3), gg = new THREE.ExtrudeGeometry(gs, { depth: 1.0, bevelEnabled: true, bevelThickness: 0.5, bevelSize: 0.5, bevelSegments: 4, curveSegments: 40 }); gg.translate(0, 0, gz1 - 1.5);
    const gm = new THREE.MeshPhysicalMaterial({ color: '#e59a9a', emissive: '#7a3a44', emissiveIntensity: 0.35, roughness: 0.55, transparent: true, opacity: 0.55, depthWrite: false, envMap: this.env, envMapIntensity: 0.3 });
    fade(gm, -36); this.ging = new THREE.Mesh(gg, gm); this.ging.renderOrder = 9; this.ging.name = 'gingiva'; S.add(this.ging);
  }
  clinicCamAt(t) {
    const C = this.clinicCam, u = easeInOut(clamp01((t - CLIN.in[0]) / (CLIN.stop[0] + 0.6 - CLIN.in[0])));
    const cx = lerp(-1.0, (this.loopX[0] + this.loopX[1]) / 2 + 0.6, u), cy = lerp(-6.0, -3.6, u), z = lerp(150, 92, u);
    C.position.set(cx, cy, z); C.up.set(0, 1, 0); C.lookAt(cx, cy, 0); C.fov = 24; C.updateProjectionMatrix(); C.updateMatrixWorld(); return C;
  }
  renderClinic(t) { const C = this.clinicCamAt(t); if (!this.noRender) this.renderer.render(this.clinic, C); this.ccam = C; }
  overlayClinic(t) {
    const C = this.ccam, x = this.ctx; if (!C) return;
    const yB = this.yB, lx = (this.loopX[0] + this.loopX[1]) / 2, P = (p) => this.P(C, { z: this.zW, ...p });
    // 1) what and where (labels above the crowns, leader lines only cross the anatomy)
    const a = win(t, CLIN.stop[0], CLIN.arrow[0] + 0.15, 0.35, 0.3);
    this.callout(P({ x: lx, y: this.loopBottom + 0.5 }), { x: 330, y: 650 }, 'OMEGA STOP', { alpha: a, size: 40 });
    this.callout(P({ x: (this.tubeX[0] + this.tubeX[1]) / 2, y: yB + 0.8 }), { x: 800, y: 700 }, 'MOLAR TUBE 46', { alpha: a, size: 26, color: INK.sub });
    // 2) function: the loop meets the mesial end of the tube, the archwire cannot slide further distally
    const ab = win(t, CLIN.arrow[0], CLIN.arrow[1], 0.3, 0.3);
    if (ab > 0.01) {
      const p0 = P({ x: this.loopX[1] + 4.0, y: yB + 1.9 }), p1 = P({ x: this.tubeX[1] + 0.2, y: yB + 1.9 });
      arrow(x, p0, { x: p1.x - p0.x, y: p1.y - p0.y }, Math.hypot(p1.x - p0.x, p1.y - p0.y), { color: INK.blue2, width: 7, alpha: ab, headSize: 24 });
      const sb = P({ x: this.tubeX[1] + 0.05, y: yB + 0.3 }), st = P({ x: this.tubeX[1] + 0.05, y: yB + 3.2 });
      x.save(); x.globalAlpha = ab; x.strokeStyle = INK.red; x.lineWidth = 7; x.lineCap = 'round'; x.shadowColor = INK.red; x.shadowBlur = 12; x.beginPath(); x.moveTo(sb.x, sb.y); x.lineTo(st.x, st.y); x.stroke(); x.restore();
      this.tag({ x: W / 2, y: 650 }, 'LOOP AGAINST THE TUBE', { dy: 0, alpha: ab, color: '#ffffff', size: 34 });
      this.tag({ x: W / 2, y: 702 }, 'LIMITS DISTAL SLIDING OF THE ARCHWIRE', { dy: 0, alpha: ab, color: '#ffffff', size: 27 });
      this.tag({ x: W / 2, y: 748 }, 'PASSIVE · NO ACTIVATION SHOWN', { dy: 0, alpha: ab * 0.85, size: 21 });
    }
  }

  // =================================================================================================================
  //  TOOL CARD + HANDOUT PICTOGRAMS
  // =================================================================================================================
  buildCards() {
    const S = new THREE.Scene(); S.environment = this.env; this.lights(S); const C = new THREE.PerspectiveCamera(24, W / H, 1, 3000);
    const p = this.plier, sv = p.parent; p.removeFromParent(); S.add(p); p.visible = true; p.position.set(0, 0, 0); p.quaternion.identity(); p.setOpen(PHI_OPEN * 1.4);
    C.position.set(-300, 90, 95); C.up.set(0, 1, 0); C.lookAt(0, 0, -16); C.updateProjectionMatrix(); p.updateMatrixWorld(true);
    this.renderer.setClearColor(0x000000, 0); this.renderer.render(S, C);
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H; cv.getContext('2d').drawImage(this.renderer.domElement, 0, 0); this.cardImg = cv;
    p.removeFromParent(); sv.add(p); p.visible = false;
  }
  toolCard(t) {
    const a = win(t, SC.mat[0] + 0.3, SC.mat[1], 0.3, 0.25); if (a <= 0.01) return;
    const x = this.ctx, R = { x: 300, y: 640, w: 480, h: 190 }; x.save(); x.globalAlpha = a;
    x.fillStyle = 'rgba(10,16,26,0.92)'; x.strokeStyle = 'rgba(120,170,230,0.55)'; x.lineWidth = 2; x.beginPath(); x.roundRect(R.x, R.y, R.w, R.h, 14); x.fill(); x.stroke();
    x.drawImage(this.cardImg, (W - 760) / 2, (H - 760) / 2 - 40, 760, 760, R.x + 4, R.y + 4, R.h - 8, R.h - 8);
    x.font = `800 22px ${F}`; x.fillStyle = '#ffffff'; x.textAlign = 'left'; x.textBaseline = 'top'; if ('letterSpacing' in x) x.letterSpacing = '1px';
    ['TWEED LOOP', 'FORMING PLIERS'].forEach((l, i) => x.fillText(l, R.x + R.h + 10, R.y + 30 + i * 28));
    x.font = `600 16px ${F}`; x.fillStyle = INK.sub; ['ROUND CONICAL BEAK', '+ CONCAVE BEAK'].forEach((l, i) => x.fillText(l, R.x + R.h + 10, R.y + 100 + i * 22));
    x.restore();
  }
  /** redrawn handout pictogram for the current step (plier frame: right part horizontal, distal leg on the left) */
  pictogram(t) {
    const s = STEPS.find((q) => t >= q.t[0] && t < q.t[1]); if (!s || s.n === 10) return; const a = win(t, s.t[0], s.t[1], 0.2, 0.2); if (a <= 0.01) return;
    const x = this.ctx, R = { x: 720, y: 650, w: 330, h: 175 }, cx = R.x + 185, cy = R.y + 105, L = 120, l = 100;
    x.save(); x.globalAlpha = a * 0.95; x.fillStyle = 'rgba(10,16,26,0.82)'; x.strokeStyle = 'rgba(120,170,230,0.45)'; x.lineWidth = 2; x.beginPath(); x.roundRect(R.x, R.y, R.w, R.h, 12); x.fill(); x.stroke();
    x.font = `700 18px ${F}`; x.fillStyle = INK.sub; x.textAlign = 'left'; x.textBaseline = 'top'; if ('letterSpacing' in x) x.letterSpacing = '1px'; x.fillText(`HANDOUT · STEP ${s.hs}`, R.x + 14, R.y + 12);
    x.strokeStyle = '#e8eef7'; x.lineWidth = 3; x.lineCap = 'round';
    const leg = (deg, len = l) => { const r = deg * D2R; x.beginPath(); x.moveTo(cx, cy); x.lineTo(cx - Math.cos(r) * len, cy - Math.sin(r) * len); x.stroke(); };
    const dot = (dx, dy) => { x.save(); x.fillStyle = INK.blue; x.beginPath(); x.arc(cx + dx, cy + dy, 6, 0, 7); x.fill(); x.restore(); };
    const dotted = (deg, len = l) => { x.save(); x.setLineDash([4, 5]); x.lineWidth = 2; x.strokeStyle = 'rgba(230,238,250,0.55)'; leg(deg, len); x.restore(); };
    x.beginPath(); x.moveTo(cx, cy); x.lineTo(cx + L, cy); x.stroke();
    if (s.hs === 2) { leg(0); dot(0, -10); }
    else if (s.hs === 3) { dotted(0); leg(20); dot(0, -10); }
    else if (s.hs === 4) { leg(-30); dot(-4, -8); }
    else if (s.hs === 5) { leg(90, 80); dot(6, -8); }
    else if (s.hs === 6) { leg(90, 80); dot(6, -16); }
    else if (s.hs === 7) { leg(45, 95); dot(6, -8); }
    else if (s.hs === 8) { dotted(45, 95); leg(90, 80); dot(6, -8); }
    else if (s.hs === 9) { leg(90, 80); dot(0, -8); }
    else if (s.hs === 10) { dotted(90, 80); x.beginPath(); x.moveTo(cx, cy); x.lineTo(cx - l, cy); x.stroke(); dot(0, 10); }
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
    if (isClinic(t)) { this.renderClinic(t); x.drawImage(this.renderer.domElement, 0, 0, W, H); }
    else if (t < OUTRO_T0) { x.drawImage(this.bgC, 0, 0, W, H); this.renderBench(t); this.grid(t); x.drawImage(this.renderer.domElement, 0, 0, W, H); }
    else x.drawImage(this.bgC, 0, 0, W, H);
    const dips = [[SC.mat[0], 0.22], [CLOSEUP[0], 0.14], [CLOSEUP[1], 0.14], [SC.clinic[0], 0.24]];
    const dip = Math.max(0, ...dips.map(([c, d]) => win(t, c - d, c + d, d, d)));
    if (dip > 0.01) { x.save(); x.globalAlpha = dip; x.drawImage(this.bgC, 0, 0, W, H); x.restore(); }
    if (isClinic(t)) this.overlayClinic(t); else if (t < OUTRO_T0) { this.overlayBench(t); this.toolCard(t); this.sequenceStrip(t); this.pictogram(t); }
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
    for (const q of STEPS) { const a = win(t, q.t[0] + 0.05, q.t[1] + 0.05, 0.18, 0.2); if (a > 0.01) text(q.chip, 44, 470, { a, sp: 4, color: INK.blue }); }
  }

  // ---------- geometric QA (tools/qa.cjs) -------------------------------------------------------------------------
  qa({ dt = 0.04 } = {}) {
    this.noRender = true; const rep = { bench: { frames: 0, hits: [], self: { worst_gap_mm: 1e9, at: null }, engaged: [] }, final: this.dims, clinic: {} };
    const beakTris = () => { const out = []; this.plier.traverse((m) => { if (m.isMesh && m.userData.beak) out.push(worldTris(m)); }); return out; };
    const O = this.O, a = this.sec.a;
    for (let t = SC.fab[0]; t < DONE[1]; t += dt) {
      this.renderBench(t, false); if (!this.plier.visible) continue; rep.bench.frames++;
      const pr = penetrations(this.wire.probes(0.85, 1), beakTris()); if (pr.count) rep.bench.hits.push({ t: +t.toFixed(2), ...pr });
      // self clearance (2D, in-plane): centreline points farther than 3 mm apart along s must stay > 2a apart
      if (rep.bench.frames % 4) continue;
      const P = []; for (let s = 0; s <= O.L; s += 0.1) { const q = this.I.at(s); P.push([s, q.x, q.y]); }
      for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) { if (P[j][0] - P[i][0] < 3.2) continue; const d = Math.hypot(P[i][1] - P[j][1], P[i][2] - P[j][2]) - 2 * a; if (d < rep.bench.self.worst_gap_mm) rep.bench.self = { worst_gap_mm: +d.toFixed(3), at: +t.toFixed(2), s: [P[i][0], P[j][0]].map((v) => +v.toFixed(2)) }; }
    }
    // engaged grips: round beak tangent to the wire at the grip (gap between beak surface and wire face)
    for (const o of OPS.filter((q) => q.bend_t)) {
      const t = (o.bend_t[0] + o.bend_t[1]) / 2; this.renderBench(t, false); const st = this.station(o.bend, this.I), sg = SIG[o.bend];
      const c = st.p.clone().addScaledVector(st.n, sg * O.R), dmin = (() => { let m = 1e9; for (let s = st.s0 - 0.5; s <= st.s0 + O.R * 1.6; s += 0.01) { const q = this.I.at(s); m = Math.min(m, Math.hypot(q.x - c.x, q.y - c.y)); } return m; })();
      rep.bench.engaged.push({ step: o.step, bend: o.bend, angle_now_deg: +(this.th[o.bend] / D2R).toFixed(1), wire_to_beak_axis_min_mm: +dmin.toFixed(3), expected_R_mm: +O.R.toFixed(3), beak_surface_gap_mm: +(dmin - a - O.rb).toFixed(3) });
    }
    // states at the end of each handout step (angles)
    rep.bench.states = STEPS.map((q) => { this.renderBench(q.t[1] - 0.02, false); return { step: q.n, handout: q.hs, N: +(this.th.N / D2R).toFixed(1), G1: +(this.th.G1 / D2R).toFixed(1), G2: +(this.th.G2 / D2R).toFixed(1), G3: +(this.th.G3 / D2R).toFixed(1), D: +(this.th.D / D2R).toFixed(1), distal_end_heading_deg: +((this.I.at(O.L).h / D2R) % 360).toFixed(2) }; });
    // wire length invariance (integrated arc length = L at every state)
    rep.bench.length_mm = +O.L.toFixed(3);
    // clinic: archwire vs teeth, brackets, tube, gingiva, bone
    this.cwire.mesh.updateMatrixWorld(true); const probes = this.cwire.probes(0.85, 1);
    const solids = [], cnt = (meshes) => penetrations(probes, meshes.map((m) => worldTris(m)));
    for (const n of this.FDI) solids.push(this.teeth[n].mesh);
    const app = []; this.clinic.traverse((m) => { if (m.isMesh && /bracket|tube|ligature/.test(m.name)) app.push(m); });
    rep.clinic.teeth = cnt(solids); rep.clinic.appliances = cnt(app); rep.clinic.gingiva = cnt([this.ging]); rep.clinic.bone = cnt([this.bone]);
    rep.clinic.loop_x = this.loopX.map((v) => +v.toFixed(2)); rep.clinic.tube_x = this.tubeX.map((v) => +v.toFixed(2)); rep.clinic.loop_to_tube_gap_mm = +(this.loopX[0] - this.tubeX[1]).toFixed(3);
    rep.clinic.loop_to_45_bracket_mm = +((this.xs[45] - this.bw / 2) - this.loopX[1]).toFixed(3); rep.clinic.loop_bottom_y = +this.loopBottom.toFixed(2);
    // loop clearance to the teeth surfaces (loop points only): min distance probe
    let inTeethLoop = 0; for (const q of probes) if (q.s >= O.S.mark - 0.1 && q.s <= O.S.loopEnd + 0.2) for (const S of solids.map((m) => worldTris(m))) if (inside(S, q)) inTeethLoop++;
    rep.clinic.loop_in_teeth = inTeethLoop;
    this.noRender = false; return rep;
  }
}
