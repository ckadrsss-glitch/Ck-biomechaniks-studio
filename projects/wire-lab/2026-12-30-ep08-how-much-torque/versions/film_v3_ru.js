// CK WIRE LAB · EP08 — СКОЛЬКО ТОРКА ВЫ ДОБАВИЛИ? (Russian VO, Prince Nuri).
//
// Reuses the EP07 engine as it is (subclass, nothing copied, EP07 files unchanged): the same SS 0.019 x 0.025 in wire
// model (kappa = formed EP07 lower arch, theta = section rotation), the author's Tweed plier STL (engines/wire-lab/
// tweed_stl.js), the lower dentition + brackets for the section. Author's method (correction of the brief, 2026-12-30):
//   * torque is ADDED with two Tweed pliers (hold mesial, twist distal) — hook;
//   * torque is READ with ONE Tweed plier: jaws closed flat on the twisted segment, view along the local wire axis:
//     the plier follows the section, the legs of the arch (arch plane) leave the plier axis at the twist angle;
//   * sign: lingual crown = MINUS, labial crown = PLUS (EP07 V6 convention); from the other side the same torque looks
//     like a rotation the other way.
// Torque state (V2, author 2026-12-30): theta = DEG on the INCISOR segment (|sigma| < 13.15 mm), ramps to 0 at 14.65 mm on
// both sides, legs untwisted; the centreline stays planar (third order only). Reading at the midline: the plier is held
// with its handles toward the legs (parallel to them); at 0 the arch runs midway between the handles, torque moves it
// toward one handle. Every angle printed on screen is MEASURED
// on the 3D scene (plier matrix vs projected wire), not typed in. Evidence level: ILLUSTRATIVE (no springback, no forces).
import * as THREE from 'three';
import { BRAND, drawOutro, paintBackground } from '/legacy/ck-biomechanics-3d/ck-core/web/brand.js';
import { drawTopCaption } from '/legacy/ck-biomechanics-3d/ck-core/web/caption.js';
import { project } from '/engines/wire-lab/overlay.js';
import { playAngle } from '/projects/wire-lab/2026-12-23-ep06-finishing-bends/src/wire6.js';
import { Film as Film7, TEETH_SIGMA } from '/projects/wire-lab/2026-12-24-ep07-mandibular-archwire/src/film.js';
import { WIRE, SLOT } from '/projects/wire-lab/2026-12-24-ep07-mandibular-archwire/src/arch7.js';
import { frameAtS, measuredTorque } from '/projects/wire-lab/2026-12-24-ep07-mandibular-archwire/src/wire7.js';
import { BLOCK as B7 } from '/projects/wire-lab/2026-12-24-ep07-mandibular-archwire/src/timeline.js';
import { FPS, DURATION, OUTRO_T0, SC, WT, HK, HOOK_DEG, GR, RD, EX, RH, SG, SL, FIN, win, ph, clamp01, smooth, lerp } from './timeline.js';

const W = BRAND.width, H = BRAND.height, F = 'Montserrat, sans-serif', D2R = Math.PI / 180;
const CY = '#3FD8F2', INK = { blue: '#4AA3FF', amber: '#FF9A3C', red: '#E56B52', sub: 'rgba(235,242,255,0.82)' };
const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const sm = (x) => smooth(clamp01(x));
const ZA = 13.15, ZB = 14.65, KG = 41, SGRIP = 0;   // incisor torque; grip at the midline
const SPLAY = 15 * D2R, PLAY = playAngle(WIRE.w, WIRE.d, SLOT.h);
const SGN = (deg) => `${deg > 0 ? '−' : deg < 0 ? '+' : ''}${Math.abs(Math.round(deg))}°`;   // internal + = lingual crown = MINUS

export class Film extends Film7 {
  async init() {
    await super.init();
    this.stateAt(B7.first[1]); this.kapF = this.ws.kap.slice();                  // formed EP07 arch, first order only
    this.ws.th.fill(0); this.readQA = {};
  }
  setState(deg, d2 = deg) {     // deg: incisors vs right leg; d2: left transition (left leg = deg - d2)
    const ws = this.ws; ws.kap.set(this.kapF); const a = deg * D2R, b = d2 * D2R, r = (d) => clamp01((d - ZA) / (ZB - ZA));
    for (let i = 0; i < ws.n; i++) { const d = this.d[i]; ws.th[i] = ws.sig[i] <= 0 ? a * (1 - r(d)) : a - b * r(d); }
    const S = this.cardSamples(0); this.wire.update(S); this.S = S; this.deg = deg; return S;
  }
  info() { return { ref: this.refLevel(), plier: this._plen, play_deg: PLAY / D2R, grip_tooth: KG, grip_sigma: SGRIP, zone: [ZA, ZB], reads: this.readQA, handles: this._hdl, guides: this.guides() }; }

  // =================================================================================================================
  renderTime(tIn) {
    const t = Math.min(Math.max(tIn, 0), DURATION - 1e-4), x = this.ctx; this._t = t; this.ov = []; this.post = [];
    paintBackground(x, W, H);
    for (const p of [this.pF, this.pH, this.pT]) p.visible = false;
    this.tur.visible = false; this.card.visible = false; this.dent.visible = false; this.ghost.mesh.visible = false; this.wire.mesh.visible = true;
    this.M.wire.clippingPlanes = []; this._jawQA = null; this._read = null; this.exposure = 1.0; this.split = null;
    let cam;
    if (t < SC.hook[1]) cam = this.renderHook(t);
    else if (t < SC.problem[1]) cam = this.renderProblem(t);
    else if (t < SC.grip[1]) cam = this.renderGrip(t);
    else if (t < SC.read[1]) cam = this.readView(t, HOOK_DEG, { mode: 'read' });
    else if (t < SC.ex[1]) { const e = EX.find((q) => t < q[1]) || EX[EX.length - 1]; cam = this.readView(t, e[2], { mode: 'ex', ex: e }); }
    else if (t < SC.rehook[1]) cam = this.readView(t, HOOK_DEG, { mode: 'rehook' });
    else if (t < SC.sign[1]) cam = this.readView(t, HOOK_DEG, { mode: 'sign' });
    else if (t < SC.side[1]) cam = this.renderSides(t);
    else if (t < SC.slot[1]) cam = this.readView(t, HOOK_DEG, { mode: 'slot' });
    else cam = this.readView(t, HOOK_DEG, { mode: 'fin' });
    if (!this.split) { this.renderer.toneMappingExposure = this.exposure; this.renderer.render(this.scene, cam); this.renderer.toneMappingExposure = 1.0; }
    this.camUsed = cam; x.drawImage(this.renderer.domElement, 0, 0, W, H);
    for (const f of this.post) f(x);
    const cuts = [SC.problem[0], SC.grip[0], SC.read[0], EX[1][0], EX[2][0], SC.sign[0], SC.side[0], SC.slot[0], SC.fin[0]];
    const dip = Math.max(0, ...cuts.map((c) => win(t, c - 0.16, c + 0.16, 0.16, 0.16))); if (dip > 0.01) { x.save(); x.globalAlpha = dip; x.fillStyle = '#02060d'; x.fillRect(0, 0, W, H); x.restore(); }
    for (const f of this.ov) f(x, cam);
    this.typo(t);
    if (t < OUTRO_T0 + 0.9) drawTopCaption(x, 1 - smooth((t - OUTRO_T0) / 0.9), W);
    if (t >= OUTRO_T0) {
      const u = t - OUTRO_T0; drawOutro(x, u); const a = smooth((u - 1.2) / 0.45);
      if (a > 0.01) { x.save(); x.globalAlpha = a; x.fillStyle = '#ffffff'; x.font = `600 40px ${F}`; x.textAlign = 'center'; x.textBaseline = 'middle'; if ('letterSpacing' in x) x.letterSpacing = '16px'; x.fillText('WIRE LAB', W / 2 + 8, H * 0.455 + 118 + 92 + 86); x.restore(); }
    }
    return this.out;
  }

  // ---------------- HOOK: two Tweed pliers add torque, macro of the twisted wire ----------------
  renderHook(t) {
    const P_ = HK.ph, op = HK.ops.find((o) => t < o[1]) || HK.ops[1], [t0, t1, h] = op, u = (t - t0) / (t1 - t0);
    const uo = (o) => (t - o[0]) / (o[1] - o[0]), tw1 = HOOK_DEG * sm(ph(uo(HK.ops[0]), P_.twist)), tw2 = HOOK_DEG * sm(ph(uo(HK.ops[1]), P_.twist));
    const S = this.setState(tw1, tw2), f00 = frameAtS(S, 0), lab = f00.n0.clone().setY(0).normalize();
    if (t < HK.macro[0]) {
      // op 1 (right, h = -1): HOLD the leg (distal), TWIST the incisor segment (mesial); op 2 (left): HOLD incisors, TWIST the leg
      const sH = h < 0 ? -ZB : ZA, sT = h < 0 ? -ZA : ZB, fh = frameAtS(S, sH), ft = frameAtS(S, sT);
      const back = 14 * (1 - sm(ph(u, P_.approach))) + 16 * sm(ph(u, P_.retreat)), open = 2 * this.pH.alpha * clamp01(1 - sm(ph(u, P_.close)) + sm(ph(u, P_.open)));
      // Y sign: the two bodies splay away from each other (EP07 placeTQ convention: mesial plier Y = -h*eb, distal Y = +h*eb)
      const yM = -h, yD = h;
      this.rig(this.pH, fh.p, fh.eb.clone().multiplyScalar(h < 0 ? yD : yM), fh.en.clone().negate(), { splay: SPLAY, back, open });
      this.rig(this.pT, ft.p, ft.eb.clone().multiplyScalar(h < 0 ? yM : yD), ft.en.clone().negate(), { splay: SPLAY, back, open });
      if (u > P_.close[1] && u < P_.open[0]) this._jawQA = { mode: `hookTwist${h}`, jaw: +this.jawAngle(this.pT, ft).toFixed(3), wire: +measuredTorque(this.wire, sT).deg.toFixed(3), jawH: +this.jawAngle(this.pH, fh).toFixed(3), wireH: +measuredTorque(this.wire, sH).deg.toFixed(3) };
      const twA = win(u, P_.twist[0] - 0.05, P_.open[1], 0.08, 0.1); if (twA > 0.01) this.ov.push((x, c) => this.twistArrow(x, c, ft, -h, twA, sm(ph(u, P_.twist))));
      const mid = fh.p.clone().lerp(ft.p, 0.5), q = t / HK.macro[0], tg = mid.clone().addScaledVector(lab, 4.0).lerp(f00.p.clone().addScaledVector(lab, 4), 0.35);
      const pos = tg.clone().addScaledVector(v3(0, 1, 0), 120 - 10 * q).addScaledVector(lab, -46);
      return this.look(pos, tg, lab.clone().negate(), 30);
    }
    // macro: the left transition, low and close, the flat faces visibly turn
    const v = ph(t, HK.macro), c = frameAtS(S, ZA - 3).p, along = frameAtS(S, ZA).t;
    const pos = c.clone().addScaledVector(lab, 9 - 2 * v).addScaledVector(v3(0, 1, 0), 3.2 + 0.6 * v).addScaledVector(along, 14 - 5 * v);
    return this.look(pos, c.clone().addScaledVector(along, 3), v3(0, 1, 0), 34);
  }
  jawAngle(P, f) { P.updateMatrixWorld(true); const Zp = v3().setFromMatrixColumn(P.matrix, 2).normalize().negate(); return Math.atan2(Zp.dot(f.b0), Zp.dot(f.n0)) / D2R; }

  // ---------------- PROBLEM: the twisted wire from several angles ----------------
  renderProblem(t) {
    const S = this.setState(HOOK_DEG), u = ph(t, SC.problem), c = frameAtS(S, -9).p, f = frameAtS(S, -9), lab = f.n0.clone().setY(0).normalize();
    const phi = lerp(-0.9, 0.7, sm(u)), along = f.t.clone().multiplyScalar(-1), dir = lab.clone().multiplyScalar(Math.cos(phi)).addScaledVector(along, Math.sin(phi));
    const pos = c.clone().addScaledVector(dir, 58).addScaledVector(v3(0, 1, 0), 26 - 12 * u);
    return this.look(pos, c, v3(0, 1, 0), 30);
  }

  // ---------------- GRIP: one Tweed plier closes flat on the twisted segment (no twist) ----------------
  renderGrip(t) {
    const S = this.setState(HOOK_DEG), f0 = frameAtS(S, SGRIP), lab = f0.n0.clone().setY(0).normalize();
    const back = lerp(130, 30, sm(ph(t, GR.show))) * (1 - sm(ph(t, GR.approach))), open = 2 * this.pH.alpha * (1 - sm(ph(t, GR.close)));
    if (t >= GR.show[0]) this.rigRead(f0, { back, open });
    if (t >= GR.close[1]) this._jawQA = { mode: 'grip', jaw: +this.readAxis(f0).toFixed(3), wire: +measuredTorque(this.wire, SGRIP).deg.toFixed(3) };
    const aM = win(t, GR.show[0] + 0.6, SC.grip[1], 0.4, 0.3);
    this.ov.push((x, cam) => {
      if (aM <= 0.01) return; x.save(); x.globalAlpha = aM; x.strokeStyle = CY; x.lineWidth = 5; x.lineCap = 'round'; x.setLineDash([2, 12]); x.beginPath();
      let first = true; for (let s = -ZA; s <= ZA; s += 0.5) { const q = frameAtS(S, s), p = project(cam, q.p.clone().addScaledVector(q.n0, 3.0), W, H); first ? x.moveTo(p.x, p.y) : x.lineTo(p.x, p.y); first = false; } x.stroke(); x.setLineDash([]);
      x.strokeStyle = INK.amber; x.lineWidth = 3; for (const sg of [-1, 1]) { const pt = project(cam, frameAtS(S, sg * (ZA + ZB) / 2).p, W, H); x.beginPath(); x.arc(pt.x, pt.y, 14, 0, 7); x.stroke(); }
      x.restore(); const fm = frameAtS(S, 0); this.tag(x, cam, fm.p.clone().addScaledVector(fm.n0, 9), 'УЧАСТОК С ТОРКОМ', CY, aM);
    });
    const tg = f0.p.clone().addScaledVector(lab, -18), u = ph(t, SC.grip);
    const pos = tg.clone().addScaledVector(v3(0, 1, 0), 120 - 12 * u).addScaledVector(lab, 70).addScaledVector(f0.t, 40 - 8 * u);
    return this.look(pos, tg, v3(0, 1, 0), 34);
  }
  /** reading grip: jaws flat on the section, handles toward the legs (lingual): Y = +eb, Z = +en (body along -en) */
  rigRead(f0, { back = 0, open = 0 } = {}) { this.rig(this.pH, f0.p, f0.eb.clone(), f0.en.clone(), { splay: 0, back, open }); this.pH.updateMatrixWorld(true); }
  /** angle of the plier body direction (grip -> handles) in the section frame, minus 180 (= torque) */
  readAxis(f0) { const B = v3().setFromMatrixColumn(this.pH.matrix, 2).normalize().negate(); let a = Math.atan2(B.dot(f0.b0), B.dot(f0.n0)) / D2R - 180; while (a < -180) a += 360; while (a > 180) a -= 360; return a; }

  // ---------------- READING VIEW: ortho along the local wire axis at the grip, plier axis up ----------------
  /** places the closed plier on the twisted segment and returns the reading geometry (measured on the scene) */
  readRig(deg) {
    const S = this.setState(deg), f0 = frameAtS(S, SGRIP); this.rigRead(f0);
    const m = measuredTorque(this.wire, SGRIP), c3 = m.c, Bd = v3().setFromMatrixColumn(this.pH.matrix, 2).normalize().negate();
    const ang = (q) => Math.atan2(q.dot(f0.b0), q.dot(f0.n0)) / D2R, axis = ang(Bd);
    // legs of the arch: centreline points distal of both transitions, projected on the section plane at the midline
    const U = []; let Lmax = 0; for (const q of S) { if (Math.abs(q.s) < ZB + 2) continue; const d = q.p.clone().sub(c3); d.addScaledVector(f0.t, -d.dot(f0.t)); const L = d.length(); if (L < 5) continue; Lmax = Math.max(Lmax, L); U.push(d.normalize()); }
    const sx = U.reduce((a, u) => a + u.dot(f0.n0), 0), sy = U.reduce((a, u) => a + u.dot(f0.b0), 0), legs = Math.atan2(sy, sx) / D2R;
    let sp = 0; for (const u of U) { let e = Math.abs(ang(u) - legs); e = Math.min(e, 360 - e); sp = Math.max(sp, e); }
    let read = axis - legs; while (read > 180) read -= 360; while (read < -180) read += 360;
    if (!this._hdl) this._hdl = this.handleProfile(f0, c3, Bd);
    // 3D clearance: wire centreline outside the jaws (|sigma| > 3 mm) vs every vertex of both levers (minus half the wire diagonal)
    if (!this._clr) this._clr = {};
    if (this._clr[deg] === undefined) { const P2 = []; for (const L of [this.pH.upper, this.pH.lower]) L.traverse((o) => { if (!o.isMesh) return; const pa = o.geometry.attributes.position; for (let j = 0; j < pa.count; j += 2) P2.push(v3().fromBufferAttribute(pa, j).applyMatrix4(o.matrixWorld)); });
      let mn = 1e9; for (const q of S) { if (Math.abs(q.s) < 3) continue; for (const v of P2) { const d = v.distanceToSquared(q.p); if (d < mn) mn = d; } } this._clr[deg] = Math.sqrt(mn) - 0.5 * Math.hypot(0.019, 0.025) * 25.4; }
    const r = { deg, axis: +axis.toFixed(3), legs: +legs.toFixed(3), read: +read.toFixed(3), wire: +m.deg.toFixed(3), legsSpread: +sp.toFixed(3), legLen: +Lmax.toFixed(1), wireToPlierMin_mm: +this._clr[deg].toFixed(2), handle: this.edgeHit ? this.edgeHit(Math.abs(read)) : null };
    this.readQA[deg] = r; this._read = r;
    return { S, f0, c3, Zp: Bd, axis, legs, read, m, Lleg: Lmax };
  }
  /** handle edges of the STL seen along the wire from the grip: per 5 mm band of distance, min / max angle of each lever
   *  (deg from the plier axis). Measured once, on the closed plier at the reading pose. */
  handleProfile(f0, c3, Bd) {
    const ang = (q) => Math.atan2(q.dot(f0.b0), q.dot(f0.n0)) / D2R, ax = ang(Bd), bands = {}; let zMin = 1e9, zMax = -1e9;
    for (const [nm, L] of [['upper', this.pH.upper], ['lower', this.pH.lower]]) L.traverse((o) => { if (!o.isMesh) return; const pa = o.geometry.attributes.position, V = v3();
      for (let j = 0; j < pa.count; j++) { V.fromBufferAttribute(pa, j).applyMatrix4(o.matrixWorld); const d = V.clone().sub(c3); const z = d.dot(Bd); zMin = Math.min(zMin, z); zMax = Math.max(zMax, z); d.addScaledVector(f0.t, -d.dot(f0.t)); const r = d.length(); if (r < 10) continue;
        let a = ang(d) - ax; while (a > 180) a -= 360; while (a < -180) a += 360; const k = Math.floor(r / 5) * 5, B = (bands[k] = bands[k] || {}); const e = (B[nm] = B[nm] || { min: 1e9, max: -1e9 }); e.min = Math.min(e.min, a); e.max = Math.max(e.max, a); } });
    this._plen = { tip: zMin, end: zMax, length: zMax - zMin }; return bands;
  }
  readCam(R, side, half = 62, c = this.ocam) {
    const dir = R.f0.t.clone().multiplyScalar(side);
    return this.ortho(dir, R.c3.clone().addScaledVector(R.Zp, half * 0.69), half, R.Zp.clone(), c);
  }
  clipNear(R, side) { const dir = R.f0.t.clone().multiplyScalar(side); this.M.wire.clippingPlanes = [new THREE.Plane(dir.clone().negate(), dir.dot(R.c3) + 0.4)]; }
  readView(t, deg, { mode, ex = null }) {
    const R = this.readRig(deg); this._jawQA = { mode: `read${deg}`, jaw: +this.readAxis(R.f0).toFixed(3), wire: +R.m.deg.toFixed(3) };
    let half = 85; if (mode === 'read') half = lerp(92, 85, sm(ph(t, [SC.read[0], RD.angle]))); if (mode === 'fin') half = lerp(85, 90, sm(ph(t, SC.fin)));
    const cam = this.readCam(R, 1, half); this.exposure = 0.85;
    const dirOf = (deg2) => v3().addScaledVector(R.f0.n0, Math.cos(deg2 * D2R)).addScaledVector(R.f0.b0, Math.sin(deg2 * D2R));
    let aAx = 1, aLeg = 1, aArc = 1, label = null, aLab = 1;
    if (mode === 'read') { aAx = sm(ph(t, [RD.axis, RD.axis + 0.5])); aLeg = sm(ph(t, [RD.legs, RD.legs + 0.5])); aArc = sm(ph(t, [RD.angle, RD.angle + 0.6])); label = `≈ ${Math.round(Math.abs(R.read))}°`; aLab = aArc; }
    if (mode === 'ex') { aArc = sm(ph(t, [ex[3] - 0.15, ex[3] + 0.35])); label = `≈ ${Math.round(Math.abs(R.read))}°`; aLab = aArc; }
    if (mode === 'rehook' || mode === 'sign' || mode === 'slot') label = `${Math.round(Math.abs(R.read))}°`;
    if (mode === 'fin') label = SGN(R.read);
    const dim = 1;
    if (mode !== 'sign' && mode !== 'slot') this.ov.push((x, c) => {
      const P = (d2, r) => project(c, R.c3.clone().addScaledVector(dirOf(d2), r), W, H), O = project(c, R.c3, W, H);
      x.save(); x.globalAlpha = dim;
      this.readOverlay(x, P, O, R, { aAx, aLeg, aArc, label, aLab, aHit: aArc });
      if (mode === 'rehook') { const ap = sm(ph(t, [RH.plus - 0.1, RH.plus + 0.3])), am = sm(ph(t, [RH.minus - 0.1, RH.minus + 0.3]));
        const bis = R.axis, A1 = P(bis + 24, 44), B1 = P(bis - 24, 44);
        x.font = `900 92px ${F}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.shadowColor = 'rgba(0,0,0,0.9)'; x.shadowBlur = 18;
        x.globalAlpha = dim * ap; x.fillStyle = '#ffffff'; x.fillText('+ ?', A1.x, A1.y); x.globalAlpha = dim * am; x.fillStyle = INK.blue; x.fillText('− ?', B1.x, B1.y); }
      x.restore();
    });
    this.post.push((x) => { const g = x.createLinearGradient(0, 0, 0, 560); g.addColorStop(0, 'rgba(2,6,13,0.78)'); g.addColorStop(1, 'rgba(2,6,13,0)'); x.fillStyle = g; x.fillRect(0, 0, W, 560); });
    if (mode === 'sign') this.post.push((x) => this.signPanel8(x, t));
    if (mode === 'slot') this.post.push((x) => this.slotPanel(x, t));
    return cam;
  }
  /** cyan reference geometry: plier axis (0) up and its extension down, legs of the arch, arc between them, value */
  readOverlay(x, P, O, R, { aAx = 1, aLeg = 1, aArc = 1, label = null, aLab = 1, Ra = 22, px = 64, names = true, guides = true, aHit = 1 }) {
    const line = (d2, r0, r1, col, lw, dash = [], a = 1) => { if (a <= 0.01) return; const A1 = P(d2, r0), B1 = P(d2, r1); x.save(); x.globalAlpha *= a; x.strokeStyle = col; x.lineWidth = lw; x.setLineDash(dash); x.lineCap = 'round'; x.beginPath(); x.moveTo(A1.x, A1.y); x.lineTo(B1.x, B1.y); x.stroke(); x.restore(); };
    const txt = (s, p, col, size, a = 1, dx = 0, dy = 0) => { if (a <= 0.01) return; x.save(); x.globalAlpha *= a; x.font = `800 ${size}px ${F}`; x.fillStyle = col; x.textAlign = 'center'; x.textBaseline = 'middle'; x.shadowColor = 'rgba(0,0,0,0.9)'; x.shadowBlur = 14; if ('letterSpacing' in x) x.letterSpacing = '2px'; x.fillText(s, p.x + dx, p.y + dy); x.restore(); };
    const G = this.edges(), sx = Math.sign(P(R.legs, 30).x - P(R.axis, 30).x) || 1, sgL = -Math.sign(R.read) || 1, REACH = 82;
    // 0 = midway between the handles (plier axis), dashed
    line(R.axis, 4, 96, CY, 3, [12, 10], aAx); if (names) txt('0° · ПОСЕРЕДИНЕ', P(R.axis, 64), CY, 24, aAx);
    // measured handle edges (STL, seen along the wire): inner and outer contour of both levers
    if (guides && G) for (const sg of [-1, 1]) for (const key of ['inner', 'outer']) { x.save(); x.globalAlpha *= aAx * (sg === sgL ? 1 : 0.45); x.strokeStyle = INK.amber; x.lineWidth = key === 'inner' ? 4 : 2.5; x.beginPath();
      G.r.forEach((r, i) => { const q = P(R.axis + sg * G[key][i], r); i ? x.lineTo(q.x, q.y) : x.moveTo(q.x, q.y); }); x.stroke(); x.restore(); }
    // legs of the arch (both legs project onto one line) + their straight extension toward the handles
    const FR = this.refLevel(), RL = FR ? FR.r : REACH;
    line(R.legs, 0, RL, CY, 5, [], aLeg * 0.9);
    if (guides && FR && aAx > 0.01) { x.save(); x.globalAlpha *= aAx * 0.55; x.strokeStyle = '#ffffff'; x.lineWidth = 2; x.setLineDash([3, 7]); x.beginPath(); for (let i = 0; i <= 40; i++) { const q = P(R.axis - 26 + 52 * i / 40, RL); i ? x.lineTo(q.x, q.y) : x.moveTo(q.x, q.y); } x.stroke(); x.restore();
      for (const dv of [0, 7, 12, 20]) for (const sg of dv ? [-1, 1] : [1]) { const A1 = P(R.axis + sg * dv, RL - 4), B1 = P(R.axis + sg * dv, RL + 4), on = Math.abs(Math.abs(R.read) - dv) < 0.5 && sg === sgL; x.save(); x.globalAlpha *= aAx * (on ? 1 : 0.6); x.strokeStyle = on ? CY : '#ffffff'; x.lineWidth = on ? 4 : 2.5; x.beginPath(); x.moveTo(A1.x, A1.y); x.lineTo(B1.x, B1.y); x.stroke(); x.restore();
        if (sg === sgL || !dv) txt(String(dv), P(R.axis + sg * dv, RL + 8), on ? CY : 'rgba(255,255,255,0.8)', 28, aAx); } }
    if (names) txt('НОЖКИ ДУГИ', P(R.legs, R.Lleg * 0.8), '#ffffff', 24, aLeg, sx * 120, 0);
    if (aArc > 0.01) { const n = 32; x.save(); x.globalAlpha *= aArc; x.strokeStyle = CY; x.lineWidth = 5; x.beginPath(); for (let i = 0; i <= n; i++) { const q = P(R.axis - R.read * i / n, Ra); i ? x.lineTo(q.x, q.y) : x.moveTo(q.x, q.y); } x.stroke(); x.restore(); }
    if (label) txt(label, P(R.legs, Ra * 0.75), CY, px, aLab, sx * px * 1.9, 0);
    // where the extension meets the handle (calibrated on the STL contour)
    const hit = G ? this.edgeHit(Math.abs(R.read)) : null;
    if (guides && hit && aHit > 0.01) { const q = P(R.legs, RL); x.save(); x.globalAlpha *= aHit; x.fillStyle = '#ffffff'; x.strokeStyle = INK.amber; x.lineWidth = 4; x.beginPath(); x.arc(q.x, q.y, 11, 0, 7); x.fill(); x.stroke(); x.restore();
      const tx = Math.min(W - 240, Math.max(240, q.x + sx * 175)); txt(hit.txt, { x: tx, y: q.y + 46 }, '#ffffff', 22, aHit); }
    x.save(); x.fillStyle = CY; x.globalAlpha *= Math.max(aAx, aLeg); x.beginPath(); x.arc(O.x, O.y, 6, 0, 7); x.fill(); x.restore();
  }
  /** STL lever contour seen along the wire from the grip (mean of both levers, symmetric): inner / outer angle per 5 mm */
  edges() {
    if (this._edges) return this._edges; const B = this._hdl; if (!B) return null; const r = [], inner = [], outer = [];
    for (const k of Object.keys(B).map(Number).sort((a, b) => a - b)) { const b = B[k]; if (k < 35 || !b.upper || !b.lower) continue;
      const iu = Math.min(Math.abs(b.upper.min), Math.abs(b.upper.max)), il = Math.min(Math.abs(b.lower.min), Math.abs(b.lower.max)), ou = Math.max(Math.abs(b.upper.min), Math.abs(b.upper.max)), ol = Math.max(Math.abs(b.lower.min), Math.abs(b.lower.max));
      r.push(k + 2.5); inner.push((iu + il) / 2); outer.push((ou + ol) / 2); }
    return (this._edges = { r, inner, outer });
  }
  /** first contact of a ray at `a` deg from the axis with the lever: inner edge (a <= max inner) / on the lever / outside */
  guides() { const G = this.edges(); return G ? { inner_max: Math.max(...G.inner), outer_max: Math.max(...G.outer), hits: Object.fromEntries([7, 12, 20].map((d) => [d, this.edgeHit(d)])) } : null; }
  /** author's reading level: the distance from the grip where the inner handle edge is at 12 deg (0 centre, 7 midway,
   *  12 touches the inner edge, 20 beyond the outer edge); on this STL it lies near half the plier length */
  refLevel() {
    if (this._ref) return this._ref; const G = this.edges(); if (!G) return null; let r = null, out = null;
    for (let i = 1; i < G.r.length; i++) if (G.inner[i - 1] < 12 && G.inner[i] >= 12) { const u = (12 - G.inner[i - 1]) / (G.inner[i] - G.inner[i - 1]); r = lerp(G.r[i - 1], G.r[i], u); out = lerp(G.outer[i - 1], G.outer[i], u); break; }
    if (r === null) return null; const L = this._plen; return (this._ref = { r, inner: 12, outer: out, fromTip: L ? r - L.tip : null, plierLength: L ? L.length : null, fraction: L ? (r - L.tip) / L.length : null });
  }
  edgeHit(a) {
    const F = this.refLevel(); if (!F) return null; const base = { r: F.r, inner: F.inner, outer: F.outer };
    if (a < 1) return { ...base, kind: 'centre', txt: 'ПО ЦЕНТРУ' };
    if (a < F.inner - 2.5) return { ...base, kind: 'between', txt: 'МЕЖДУ ЦЕНТРОМ И РУЧКОЙ' };
    if (a <= F.inner + 0.5) return { ...base, kind: 'inner', txt: 'КАСАЕТСЯ ВНУТРЕННЕГО КРАЯ' };
    if (a <= F.outer) return { ...base, kind: 'on', txt: 'НА РУЧКЕ' };
    return { ...base, kind: 'outside', txt: 'ЗА НАРУЖНЫМ КРАЕМ РУЧКИ' };
  }



  // ---------------- SIGN: tooth sections, lingual crown = minus, labial crown = plus ----------------
  signPanel8(x, t) {
    const a = win(t, SC.sign[0], SC.sign[1] + 0.3, 0.3, 0.2); if (a <= 0.01) return;
    const C = this.secSlices(String(KG)).C, pts = C.tooth.flat(), y0 = Math.min(...pts.map((p) => p[1])), y1 = Math.max(...pts.map((p) => p[1])), z0 = Math.min(...pts.map((p) => p[0])), z1 = Math.max(...pts.map((p) => p[0]));
    const sc = 520 / (y1 - y0), zc = (z0 + z1) / 2, yc = (y0 + y1) / 2;
    const T2 = (s2, X, Yy, c, px = 20, w = 800) => { x.font = `${w} ${px}px ${F}`; x.fillStyle = c; x.textAlign = 'center'; x.textBaseline = 'alphabetic'; if ('letterSpacing' in x) x.letterSpacing = '2px'; x.fillText(s2, X, Yy); };
    x.save(); x.globalAlpha = a * 0.9; x.fillStyle = '#050b18'; x.fillRect(0, 0, W, H); x.globalAlpha = a;
    for (const [cx, neg, tk] of [[285, true, SG.minus], [795, false, SG.plus]]) {
      const on = sm(ph(t, [tk - 0.15, tk + 0.3])), cy = 1010, P = (p) => [cx + (p[0] - zc) * sc, cy - (p[1] - yc) * sc], col = neg ? INK.blue : '#ffffff';
      x.globalAlpha = a; x.fillStyle = 'rgba(4,10,24,0.92)'; x.strokeStyle = on > 0.5 ? (neg ? 'rgba(74,163,255,0.9)' : 'rgba(255,255,255,0.8)') : 'rgba(120,180,255,0.25)'; x.lineWidth = on > 0.5 ? 4 : 2;
      x.beginPath(); x.roundRect(cx - 235, 560, 470, 880, 24); x.fill(); x.stroke();
      x.globalAlpha = a * (0.45 + 0.55 * on); T2(neg ? 'МИНУС (−)' : 'ПЛЮС (+)', cx, 620, col, 44, 900); T2(neg ? 'КОРОНКА К ЯЗЫКУ' : 'КОРОНКА К ГУБЕ', cx, 664, 'rgba(235,242,255,0.85)', 22, 700);
      const draw = (segs, c, lw) => { x.strokeStyle = c; x.lineWidth = lw; x.beginPath(); for (const [p, q] of segs) { const A1 = P(p), B1 = P(q); x.moveTo(A1[0], A1[1]); x.lineTo(B1[0], B1[1]); } x.stroke(); };
      draw(C.tooth, 'rgba(245,238,225,0.9)', 2.5); draw(C.base, 'rgba(180,186,195,0.9)', 2); draw(C.body, 'rgba(225,230,236,0.95)', 2.5);
      const d = neg ? -1 : 1, yT = y1 - 0.12 * (y1 - y0), yR = y0 + 0.22 * (y1 - y0), mid = (yy) => { const q = pts.filter((p) => Math.abs(p[1] - yy) < 0.5); return q.length ? q.reduce((s2, p) => s2 + p[0], 0) / q.length : zc; };
      x.globalAlpha = a * on;
      const arrow = (yy, dd, s2) => { const [X, Yy] = P([mid(yy), yy]); x.strokeStyle = INK.amber; x.lineWidth = 6; x.beginPath(); x.moveTo(X - dd * 34, Yy); x.lineTo(X + dd * 34, Yy); x.stroke(); x.fillStyle = INK.amber; x.beginPath(); x.moveTo(X + dd * 50, Yy); x.lineTo(X + dd * 28, Yy - 12); x.lineTo(X + dd * 28, Yy + 12); x.fill(); T2(s2, X, Yy - 22, INK.amber, 18); };
      arrow(yT, d, d > 0 ? 'КОРОНКА → ГУБА' : 'КОРОНКА → ЯЗЫК'); arrow(yR, -d, d > 0 ? 'КОРЕНЬ → ЯЗЫК' : 'КОРЕНЬ → ГУБА');
      x.globalAlpha = a; x.fillStyle = 'rgba(255,255,255,0.65)'; x.font = `700 18px ${F}`; x.textAlign = 'left'; x.fillText('← ЯЗЫК', cx - 220, 1418); x.textAlign = 'right'; x.fillText('ГУБА →', cx + 220, 1418); x.textAlign = 'center'; x.fillText(`ЗУБ ${KG} · СРЕЗ`, cx, 704);
    }
    x.restore();
  }

  // ---------------- OTHER SIDE: the same wire, the same plier, seen from the distal and from the mesial side ----------------
  renderSides(t) {
    const R = this.readRig(HOOK_DEG), Rr = this.renderer, Wh = W / 2; this.exposure = 0.85; this._jawQA = { mode: 'sides', jaw: +this.readAxis(R.f0).toFixed(3), wire: +R.m.deg.toFixed(3) };
    const half = 118, cams = [];
    Rr.setScissorTest(true); Rr.setClearColor(0x000000, 0);
    for (const [i, side] of [[0, 1], [1, -1]]) {
      const c = i ? this.ocam2 : this.ocam, dir = R.f0.t.clone().multiplyScalar(side), ctr = R.c3.clone().addScaledVector(R.Zp, half * 0.42);
      c.left = -half * Wh / H; c.right = half * Wh / H; c.top = half; c.bottom = -half; c.position.copy(ctr).addScaledVector(dir, 400); c.up.copy(R.Zp); c.lookAt(ctr); c.near = 1; c.far = 1200; c.updateProjectionMatrix(); c.updateMatrixWorld();
      Rr.setViewport(i * Wh, 0, Wh, H); Rr.setScissor(i * Wh, 0, Wh, H); Rr.clear(); Rr.toneMappingExposure = i ? 0.6 : this.exposure; Rr.render(this.scene, c); cams.push(c);
    }
    Rr.setScissorTest(false); Rr.setViewport(0, 0, W, H); Rr.toneMappingExposure = 1.0; this.split = cams;
    const a = win(t, SC.side[0], SC.side[1] + 0.3, 0.3, 0.2), aOther = sm(ph(t, [SG.other - 0.1, SG.other + 0.4]));
    this.ov.push((x) => {
      x.save(); x.globalAlpha = a;
      for (const [i, c] of cams.entries()) {
        const proj = (p) => { const q = p.clone().project(c); return { x: i * Wh + (q.x + 1) / 2 * Wh, y: (1 - q.y) / 2 * H }; };
        const dirOf = (d2) => v3().addScaledVector(R.f0.n0, Math.cos(d2 * D2R)).addScaledVector(R.f0.b0, Math.sin(d2 * D2R));
        const P = (d2, r) => proj(R.c3.clone().addScaledVector(dirOf(d2), r)), O = proj(R.c3);
        x.save(); x.beginPath(); x.rect(i * Wh, 0, Wh, H); x.clip(); x.globalAlpha = a * (i ? 0.25 + 0.75 * aOther : 1);
        this.readOverlay(x, P, O, R, { label: SGN(R.read), px: 52, Ra: 20, names: false, guides: false });
        // screen sense of the rotation legs -> plier axis (opposite in the two views)
        const A0 = P(R.legs, 18), A1 = P(R.axis, 18), cross = (A0.x - O.x) * (A1.y - O.y) - (A0.y - O.y) * (A1.x - O.x);
        x.font = `800 24px ${F}`; x.textAlign = 'center'; x.fillStyle = INK.amber; x.shadowColor = 'rgba(0,0,0,0.9)'; x.shadowBlur = 12;
        x.fillText(cross > 0 ? '↻ ПО ЧАСОВОЙ' : '↺ ПРОТИВ ЧАСОВОЙ', i * Wh + Wh / 2, 612);
        // occlusal direction marker (anatomical reference, flips with the side)
        const Oc = proj(R.c3.clone().addScaledVector(R.f0.b0, 12)); x.strokeStyle = '#ffffff'; x.lineWidth = 3; x.beginPath(); x.moveTo(O.x, O.y); x.lineTo(Oc.x, Oc.y); x.stroke();
        x.fillStyle = '#ffffff'; x.font = `700 20px ${F}`; x.fillText('ОККЛЮЗИЯ', Math.min(i * Wh + Wh - 75, Math.max(i * Wh + 75, Oc.x)), Oc.y - 18);
        x.restore();
        x.fillStyle = 'rgba(4,10,24,0.86)'; x.beginPath(); x.roundRect(i * Wh + 30, 470, Wh - 60, 96, 18); x.fill();
        x.fillStyle = i ? INK.amber : '#ffffff'; x.font = `800 26px ${F}`; x.textAlign = 'center'; if ('letterSpacing' in x) x.letterSpacing = '2px'; x.fillText(i ? 'ДРУГАЯ СТОРОНА' : 'ОДНА СТОРОНА', i * Wh + Wh / 2, 510);
        x.fillStyle = 'rgba(235,242,255,0.8)'; x.font = `700 19px ${F}`; x.fillText(i ? 'ВИД СПРАВА' : 'ВИД СЛЕВА', i * Wh + Wh / 2, 546);
      }
      x.strokeStyle = 'rgba(120,180,255,0.35)'; x.lineWidth = 2; x.beginPath(); x.moveTo(Wh, 450); x.lineTo(Wh, 1560); x.stroke();
      x.restore();
    });
    return cams[0];
  }

  // ---------------- SLOT (illustrative): play -> contact -> couple / moment; twist != tooth movement ----------------
  slotPanel(x, t) {
    const a = win(t, SC.slot[0], SC.slot[1] + 0.3, 0.3, 0.2); if (a <= 0.01) return;
    const C = this.secSlices(String(KG)).C, pts = C.tooth.flat(), y0 = Math.min(...pts.map((p) => p[1])), y1 = Math.max(...pts.map((p) => p[1]));
    const sc = 24, cx = 400, cy = 1040, P = (p) => [cx + p[0] * sc, cy - p[1] * sc];
    const pPlay = sm(ph(t, SL.play)), pCon = sm(ph(t, SL.contact)), pMom = sm(ph(t, SL.moment)), pTooth = sm(ph(t, SL.tooth));
    x.save(); x.globalAlpha = a * 0.92; x.fillStyle = '#050b18'; x.fillRect(0, 0, W, H); x.globalAlpha = a;
    x.fillStyle = 'rgba(4,10,24,0.92)'; x.strokeStyle = 'rgba(120,180,255,0.3)'; x.lineWidth = 2; x.beginPath(); x.roundRect(60, 560, W - 120, 900, 24); x.fill(); x.stroke();
    x.save(); x.beginPath(); x.roundRect(60, 560, W - 120, 900, 24); x.clip();
    const draw = (segs, c, lw, rot = 0, piv = [0, 0]) => { x.strokeStyle = c; x.lineWidth = lw; x.beginPath(); const R2 = ([pz, py]) => { const qz = pz - piv[0], qy = py - piv[1], cs = Math.cos(rot), sn = Math.sin(rot); return [piv[0] + qz * cs - qy * sn, piv[1] + qz * sn + qy * cs]; };
      for (const [p, q] of segs) { const A1 = P(R2(p)), B1 = P(R2(q)); x.moveTo(A1[0], A1[1]); x.lineTo(B1[0], B1[1]); } x.stroke(); };
    // subtle illustrative inclination change (schematic, not to scale; no centre is claimed)
    const piv = [0, y0 + 0.45 * (y1 - y0)], rot = 2.0 * D2R * pTooth;
    if (pTooth > 0.01) { x.setLineDash([6, 6]); draw(C.tooth, 'rgba(245,238,225,0.35)', 2); x.setLineDash([]); }
    draw(C.tooth, 'rgba(245,238,225,0.9)', 2.5, rot, piv); draw(C.base, 'rgba(180,186,195,0.9)', 2, rot, piv); draw(C.body, 'rgba(225,230,236,0.95)', 2.5, rot, piv);
    x.restore();
    // slot detail (enlarged, nominal 0.019 x 0.025 in in a 0.022 in slot): screen labial to the right, occlusal up
    const dx = 800, dy = 960, dr = 200, S2 = 225, hs = SLOT.h / 2, wd = WIRE.d / 2, ww = WIRE.w / 2, depth = SLOT.depth;
    const Pd = (pz, py) => [dx + pz * S2, dy - py * S2], bx = cx + 0.0, by = cy;
    x.strokeStyle = 'rgba(120,180,255,0.6)'; x.lineWidth = 2; x.beginPath(); x.arc(bx + 40, by - 60, 26, 0, 7); x.moveTo(bx + 66, by - 64); x.lineTo(dx - dr, dy); x.stroke();
    x.beginPath(); x.arc(dx, dy, dr, 0, 7); x.fillStyle = '#0a1630'; x.fill(); x.save(); x.clip();
    const fl = -wd - 0.03; x.strokeStyle = 'rgba(225,230,236,0.95)'; x.lineWidth = 4; x.beginPath();
    let A1 = Pd(fl + depth, hs), B1 = Pd(fl, hs); x.moveTo(...A1); x.lineTo(...B1); B1 = Pd(fl, -hs); x.lineTo(...B1); A1 = Pd(fl + depth, -hs); x.lineTo(...A1); x.stroke();
    x.fillStyle = 'rgba(225,230,236,0.10)'; x.fillRect(Pd(fl - 0.3, hs + 0.3)[0], Pd(0, hs + 0.3)[1], (depth + 0.3) * S2, 0.3 * S2); x.fillRect(Pd(fl - 0.3, -hs)[0], Pd(0, -hs)[1], (depth + 0.3) * S2, 0.3 * S2);
    // free shape of the twisted wire (ghost, 12 deg) and the wire in the slot (rotates through the play, then is stopped)
    const corners = [[wd, ww], [-wd, ww], [-wd, -ww], [wd, -ww]], rotc = (r) => ([pz, py]) => [pz * Math.cos(r) - py * Math.sin(r), pz * Math.sin(r) + py * Math.cos(r)];
    const poly = (r, fill, stroke, lw, dash = []) => { x.setLineDash(dash); x.beginPath(); corners.map(rotc(r)).forEach((p, i) => { const q = Pd(...p); i ? x.lineTo(...q) : x.moveTo(...q); }); x.closePath(); if (fill) { x.fillStyle = fill; x.fill(); } x.strokeStyle = stroke; x.lineWidth = lw; x.stroke(); x.setLineDash([]); };
    const ghostA = sm(ph(t, [SL.seat[0] + 0.2, SL.seat[1]])); x.globalAlpha = a * ghostA; poly(HOOK_DEG * D2R, null, CY, 3, [8, 7]); x.globalAlpha = a;
    const r = PLAY * 0.995 * pPlay; poly(r, 'rgba(214,220,228,0.95)', '#ffffff', 2);
    if (pCon > 0.01) { const cs = corners.map(rotc(r)), hi = cs.reduce((b, p) => (p[1] > b[1] ? p : b)), lo = cs.reduce((b, p) => (p[1] < b[1] ? p : b));
      x.globalAlpha = a * pCon; for (const [p, dir] of [[hi, 1], [lo, -1]]) { const [U, V] = Pd(...p); x.fillStyle = INK.amber; x.beginPath(); x.arc(U, V, 9, 0, 7); x.fill();
        if (pMom > 0.01) { x.globalAlpha = a * pMom; x.strokeStyle = INK.amber; x.lineWidth = 6; x.beginPath(); x.moveTo(U, V); x.lineTo(U, V - dir * 70); x.stroke(); x.beginPath(); x.moveTo(U, V - dir * 82); x.lineTo(U - 11, V - dir * 60); x.lineTo(U + 11, V - dir * 60); x.fill(); x.globalAlpha = a * pCon; } } x.globalAlpha = a; }
    x.restore();
    x.strokeStyle = 'rgba(120,180,255,0.75)'; x.lineWidth = 3; x.beginPath(); x.arc(dx, dy, dr, 0, 7); x.stroke();
    // moment on the tooth (lingual crown here = counter-clockwise on this screen)
    if (pMom > 0.01) { x.globalAlpha = a * pMom; const Rm = 120, a0 = -0.4, a1 = a0 - 4.2, mx = cx + 20, my = cy - 40; x.strokeStyle = INK.amber; x.lineWidth = 8; x.lineCap = 'round'; x.beginPath(); x.arc(mx, my, Rm, a0, a1, true); x.stroke();
      const ex = mx + Rm * Math.cos(a1), ey = my + Rm * Math.sin(a1), tg = a1 - Math.PI / 2; x.fillStyle = INK.amber; x.beginPath(); x.moveTo(ex + 12 * Math.cos(tg), ey + 12 * Math.sin(tg)); x.lineTo(ex - 26 * Math.cos(tg - 0.5), ey - 26 * Math.sin(tg - 0.5)); x.lineTo(ex - 26 * Math.cos(tg + 0.5), ey - 26 * Math.sin(tg + 0.5)); x.fill(); x.globalAlpha = a; }
    const T2 = (s, X, Yy, col, px = 22, w = 800) => { x.font = `${w} ${px}px ${F}`; x.fillStyle = col; x.textAlign = 'center'; if ('letterSpacing' in x) x.letterSpacing = '2px'; x.fillText(s, X, Yy); };
    const step = t < SL.play[0] ? ['ДУГА В ПАЗУ', '#ffffff'] : t < SL.contact[0] ? ['ЗАЗОР', CY] : t < SL.moment[0] ? ['КОНТАКТ СО СТЕНКАМИ ПАЗА', INK.amber] : t < SL.tooth[0] ? ['МОМЕНТ ТОРКА', INK.amber] : ['ПЕРЕМЕЩЕНИЕ ЗУБА — ДРУГАЯ ВЕЛИЧИНА', '#ffffff'];
    T2(step[0], W / 2, 640, step[1], 28);
    T2('ПАЗ 0,022″ · ДУГА 0,019 × 0,025″', dx, dy + dr + 44, 'rgba(235,242,255,0.75)', 19, 700);
    x.globalAlpha = a * ghostA; T2('- - СКРУЧЕННАЯ ДУГА ВНЕ ПАЗА', dx, dy + dr + 76, CY, 18, 700); x.globalAlpha = a;
    T2('СХЕМА · НЕ В МАСШТАБЕ ДВИЖЕНИЯ', W / 2, 1430, 'rgba(235,242,255,0.55)', 18, 700);
    x.fillStyle = 'rgba(255,255,255,0.6)'; x.font = `700 18px ${F}`; x.textAlign = 'left'; x.fillText('← ЯЗЫК', 90, 1395); x.textAlign = 'right'; x.fillText('ГУБА →', W - 90, 1395);
    x.restore();
  }

  // =================================================================================================================
  //  typography (Russian, on the spoken words)
  // =================================================================================================================
  typo(t) {
    const T = (s, px, y, o = {}) => this.text(s, px, y, o);
    if (t >= OUTRO_T0) return;
    if (t < SC.hook[1]) { T('ВЫ ДОБАВИЛИ ТОРК.', 66, 340, { a: win(t, WT.torque - 0.2, SC.hook[1], 0.25, 0.25), sp: 4 }); T('НО СКОЛЬКО ГРАДУСОВ?', 58, 420, { a: win(t, WT.but + 0.1, SC.hook[1], 0.25, 0.25), sp: 3, color: CY }); return; }
    if (t < SC.problem[1]) { T('НА ГЛАЗ — НЕ ОПРЕДЕЛИТЬ', 50, 340, { a: win(t, WT.r2, SC.problem[1], 0.25, 0.25), sp: 3 });
      const q = ['7°?', '12°?', '20°?']; q.forEach((s, i) => this.text(s, 86, 1560, { a: win(t, WT.r2 + 0.3 + i * 0.85, WT.r2 + 0.3 + (i + 1) * 0.85 + (i === 2 ? 0.9 : 0), 0.15, 0.15), color: CY, sp: 4 })); return; }
    if (t < SC.grip[1]) { T('ОДНИ ЩИПЦЫ ТВИДА', 58, 340, { a: win(t, WT.r3, SC.grip[1], 0.3, 0.25), sp: 4 }); T('ТАМ, ГДЕ СДЕЛАН ТОРК', 34, 410, { a: win(t, WT.take, SC.grip[1], 0.3, 0.25), w: 700, sp: 3, color: CY });
      this.chipAt(t, WT.chip, SC.grip[1], 'БЕЗ СКРУЧИВАНИЯ · ТОЛЬКО ДЕРЖИМ', 1600); return; }
    if (t < SC.read[1]) { T('ЩИПЦЫ = НАКЛОН УЧАСТКА', 48, 340, { a: win(t, WT.r4, SC.read[1], 0.3, 0.2), sp: 3 }); T('НОЖКИ ДУГИ — ОТСЧЁТ УГЛА', 34, 410, { a: win(t, RD.legs, SC.read[1], 0.3, 0.2), w: 700, sp: 3, color: CY });
      this.chipAt(t, WT.r4 + 0.1, SC.read[1], 'ВИД ВДОЛЬ ДУГИ', 1700); return; }
    if (t < SC.ex[1]) { const i = EX.findIndex((q) => t < q[1]), e = EX[i < 0 ? 2 : i]; T(`ПРИМЕР ${(i < 0 ? 2 : i) + 1}`, 40, 340, { a: win(t, e[0] + 0.1, e[1], 0.2, 0.2), sp: 6, color: INK.sub }); return; }
    if (t < SC.rehook[1]) { T('УГОЛ — ПОЛОВИНА ОТВЕТА', 46, 340, { a: win(t, WT.r6, SC.rehook[1], 0.3, 0.25), sp: 3 }); T('ПЛЮС ИЛИ МИНУС?', 70, 430, { a: win(t, RH.plus, SC.rehook[1], 0.2, 0.25), sp: 4, color: CY }); return; }
    if (t < SC.sign[1]) { T('ЗНАК — ПО НАКЛОНУ КОРОНКИ', 46, 340, { a: win(t, WT.r7, SC.sign[1], 0.3, 0.2), sp: 3 }); return; }
    if (t < SC.side[1]) { T('СМОТРИТЕ ВСЕГДА', 56, 300, { a: win(t, SG.one, SC.side[1], 0.3, 0.2), sp: 4 }); T('С ОДНОЙ СТОРОНЫ', 56, 375, { a: win(t, SG.one + 0.4, SC.side[1], 0.3, 0.2), sp: 4, color: CY });
      this.chipAt(t, SG.other + 0.5, SC.side[1], 'ТОТ ЖЕ ТОРК · ВРАЩЕНИЕ НА ЭКРАНЕ ОБРАТНОЕ', 1600); return; }
    if (t < SC.slot[1]) { T('СКРУЧИВАНИЕ ДУГИ', 54, 330, { a: win(t, WT.r8 + 0.5, SC.slot[1], 0.3, 0.2), sp: 3 }); T('≠ ПЕРЕМЕЩЕНИЕ ЗУБА', 54, 410, { a: win(t, WT.notYet, SC.slot[1], 0.3, 0.2), sp: 3, color: INK.red }); return; }
    T('НЕ УГАДЫВАЙТЕ ТОРК.', 62, 340, { a: win(t, FIN.a, OUTRO_T0 + 0.2, 0.25, 0.3), sp: 4 }); T('ПРОВЕРЯЙТЕ.', 80, 440, { a: win(t, FIN.b, OUTRO_T0 + 0.2, 0.2, 0.3), sp: 5, color: CY });
  }
  chipAt(t, a, b, s, y) { const al = win(t, a, b, 0.3, 0.2); if (al > 0.01) this.chip(s, y, al); }

  // =================================================================================================================
  qa(t) { const r = super.qa(t); if (this._read) r.read = this._read; return r; }
  angles() { const out = {}; for (const d of [7, 12, 20]) { this.readRig(d); out[d] = this._read; } return out; }
}
