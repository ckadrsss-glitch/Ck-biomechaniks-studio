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
import * as TL from './timeline.js';
import { LANG, FPS, DURATION, OUTRO_T0, SC, WT, HK, HOOK_DEG, OVER, CK8, EX, SL, FIN, win, ph, clamp01, smooth, lerp } from './timeline.js';

const W = BRAND.width, H = BRAND.height, F = 'Montserrat, sans-serif', D2R = Math.PI / 180;
const CY = '#3FD8F2', INK = { blue: '#4AA3FF', amber: '#FF9A3C', red: '#E56B52', sub: 'rgba(235,242,255,0.82)' };
// ALT (V7 RU re-edit): teaser cold open, forming seen from the other side and closer, read views closer, narrower headlines
const ALT = !!TL.ALT, TEASE = ALT ? TL.TEASE : 0;
const TX = (LANG === 'ru' ? {"released": "ОТПУЩЕНЫ", "holding": "ДЕРЖАТ НА МЕСТЕ", "axis": "ОСЬ ЩИПЦОВ", "wire": "ДУГА", "inner": "КАСАЕТСЯ ВНУТРЕННЕГО КОНТУРА", "outer": "ЗА НАРУЖНЫМ КОНТУРОМ", "line7": "НА ЛИНИИ 7°", "s1": "ДУГА В ПАЗУ", "s2": "ЗАЗОР В ПАЗУ", "s3": "КОНТАКТ СО СТЕНКАМИ ПАЗА", "s4": "ПАРА СИЛ → МОМЕНТ ТОРКА", "s5": "НАКЛОН ЗУБА · ИЛЛЮСТРАЦИЯ", "dims": "ПАЗ 0,022″ · ДУГА 0,019 × 0,025″", "ghost": "- - СКРУЧЕННАЯ ДУГА ВНЕ ПАЗА", "schem": "СХЕМА · ПЕРЕМЕЩЕНИЕ НЕ В МАСШТАБЕ", "ling": "← ЯЗЫК", "lab": "ГУБА →", "t1": "ВЫ ДОБАВИЛИ ТОРК.", "t2": "НО СКОЛЬКО ГРАДУСОВ?", "c1": "СТАЛЬ 0,019 × 0,025″ · ИЗГИБ ТРЕТЬЕГО ПОРЯДКА", "t3": "ПРОСТОЙ СПОСОБ ПРОВЕРИТЬ", "t4": "ОТПУСТИТЕ ОДНИ ЩИПЦЫ", "t5": "ДРУГИЕ ОСТАВЬТЕ НА МЕСТЕ", "c2": "СВОБОДНЫЙ УЧАСТОК РАЗГРУЖАЕТСЯ", "t6": "РУЧКА ЩИПЦОВ", "t7": "ВАШ ОРИЕНТИР", "c3": "ВИД ВДОЛЬ ДУГИ · БЕЗ ПЕРСПЕКТИВЫ", "t8": "СРАВНИТЕ ДУГУ", "t9": "С ОПОРНЫМИ УГЛАМИ", "c4": "12° — МЕЖДУ ЛИНИЯМИ 10° И 15°", "c5": "ПРИМЕРНЫЙ ИЗГИБ · НЕ РЕКОМЕНДАЦИЯ", "t10": "СКРУЧИВАНИЕ ДУГИ", "t11": "≠ ПЕРЕМЕЩЕНИЕ ЗУБА", "c6": "ЭКСПРЕССИЯ ТОРКА = ДУГА + ПАЗ БРЕКЕТА", "t12": "НЕ УГАДЫВАЙТЕ ТОРК.", "t13": "ПРОВЕРЯЙТЕ.", "ex": "ПРИМЕР", "abc": "АБВ"} : {"released": "RELEASED", "holding": "HOLDING · STAYS IN POSITION", "axis": "PLIER AXIS", "wire": "ARCHWIRE", "inner": "MEETS THE INNER CONTOUR", "outer": "JUST OUTSIDE THE OUTER CONTOUR", "line7": "ON THE 7° LINE", "s1": "WIRE IN THE SLOT", "s2": "PLAY IN THE SLOT", "s3": "CONTACT WITH THE SLOT WALLS", "s4": "COUPLE → TORQUE MOMENT", "s5": "TOOTH INCLINATION · ILLUSTRATIVE", "dims": "SLOT 0.022″ · WIRE 0.019 × 0.025″", "ghost": "- - TWISTED WIRE, FREE SHAPE", "schem": "SCHEMATIC · MOVEMENT NOT TO SCALE", "ling": "← LINGUAL", "lab": "LABIAL →", "t1": "YOU ADDED TORQUE.", "t2": "BUT HOW MANY DEGREES?", "c1": "0.019 × 0.025″ STAINLESS STEEL · THIRD-ORDER TWIST", "t3": "A SIMPLE WAY TO CHECK", "t4": "RELEASE ONE PLIER", "t5": "KEEP THE OTHER IN POSITION", "c2": "THE FREE WIRE SETTLES AFTER RELEASE", "t6": "THE HANDLE", "t7": "IS YOUR REFERENCE", "c3": "VIEW ALONG THE WIRE · NO PERSPECTIVE", "t8": "COMPARE THE WIRE", "t9": "WITH THE REFERENCE ANGLES", "c4": "12° LIES BETWEEN THE 10° AND 15° LINES", "c5": "APPROXIMATE BEND · NOT A PRESCRIPTION", "t10": "WIRE TWIST", "t11": "≠ TOOTH MOVEMENT", "c6": "TORQUE EXPRESSION = WIRE–SLOT INTERACTION", "t12": "DON'T GUESS YOUR TORQUE.", "t13": "CHECK IT.", "ex": "EXAMPLE", "abc": "ABC"});   // on-screen text by language
const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const sm = (x) => smooth(clamp01(x));
const ZA = 13.15, ZB = 14.65, KG = 41, SGRIP = ZA;   // incisor torque; the holding plier of op 2 (incisor side of the left transition) reads it
const SPLAY = 15 * D2R, PLAY = playAngle(WIRE.w, WIRE.d, SLOT.h);
const wrap90 = (a) => { a = ((a % 180) + 180) % 180; return a > 90 ? a - 180 : a; };   // plier faces: angle mod 180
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
    if (t < TEASE) cam = this.readView(t, HOOK_DEG, { mode: 'tease' });
    else if (t < SC.check[1]) cam = this.renderForm(t);
    else if (t < SC.turn[1]) cam = this.renderTurn(t);
    else if (t < SC.scale[1]) cam = this.readView(t, HOOK_DEG, { mode: 'scale' });
    else if (t < SC.ex[1]) { const e = EX.find((q) => t < q[1]) || EX[EX.length - 1]; cam = this.readView(t, e[2], { mode: 'ex', ex: e }); }
    else if (t < SC.slot[1]) cam = this.readView(t, HOOK_DEG, { mode: 'slot' });
    else cam = this.readView(t, HOOK_DEG, { mode: 'fin' });
    if (!this.split) { this.renderer.toneMappingExposure = this.exposure; this.renderer.render(this.scene, cam); this.renderer.toneMappingExposure = 1.0; }
    this.camUsed = cam; x.drawImage(this.renderer.domElement, 0, 0, W, H);
    for (const f of this.post) f(x);
    const cuts = [...(ALT ? [TEASE] : []), SC.scale[0], EX[0][0], EX[1][0], EX[2][0], SC.slot[0], SC.fin[0]];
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

  // ---------------- FORMING (two pliers) and CHECK (release one, keep the other) ----------------
  /** wire state at time t of the forming/check shot: incisors vs right leg (a), left transition (b, left leg = a - b) */
  formState(t) {
    const [o1, o2] = HK.ops, u1 = (t - o1[0]) / (o1[1] - o1[0]), u2 = (t - o2[0]) / (o2[1] - o2[0]);
    const a = HOOK_DEG * sm(ph(u1, HK.ph.twist)), over = HOOK_DEG * OVER * (1 - sm(ph(t, CK8.settle)));
    const b = (HOOK_DEG + over) * sm(ph(u2, HK.ph2.twist));
    return { a, b };
  }
  renderForm(t) {
    const { a, b } = this.formState(t), S = this.setState(a, b), f00 = frameAtS(S, 0), lab = f00.n0.clone().setY(0).normalize();
    const op = t < HK.ops[0][1] + 0.05 ? HK.ops[0] : HK.ops[1], [t0, t1, h] = op, u = (t - t0) / (t1 - t0), P1 = HK.ph, P2 = HK.ph2;
    // op 1 (right): HOLD the leg (pH, body labial), TWIST the incisor segment (pT, body lingual)
    // op 2 (left):  HOLD the incisor segment (pH, body lingual = the reading plier), TWIST the leg (pT, body labial)
    const sH = h < 0 ? -ZB : ZA, sT = h < 0 ? -ZA : ZB, fh = frameAtS(S, sH), ft = frameAtS(S, sT);
    const lingual = (f) => [f.eb.clone(), f.en.clone()], labial = (f) => [f.eb.clone().negate(), f.en.clone().negate()];
    let backH, backT, openH, openT, closed;
    if (h < 0) { const ap = 14 * (1 - sm(ph(u, P1.approach))) + 18 * sm(ph(u, P1.retreat)), op_ = 2 * this.pH.alpha * clamp01(1 - sm(ph(u, P1.close)) + sm(ph(u, P1.open)));
      backH = backT = ap; openH = openT = op_; closed = u > P1.close[1] && u < P1.open[0]; }
    else { const ap = 14 * (1 - sm(ph(u, P2.approach))), cl = 2 * this.pH.alpha * (1 - sm(ph(u, P2.close)));
      backH = ap; openH = cl; backT = ap + 22 * sm(ph(t, CK8.retreat)); openT = Math.max(cl, 2 * this.pH.alpha * sm(ph(t, CK8.open))); closed = u > P2.close[1] && t < CK8.open[0]; }
    const [YH, ZH] = h < 0 ? labial(fh) : lingual(fh), [YT, ZT] = h < 0 ? lingual(ft) : labial(ft);
    this.rig(this.pH, fh.p, YH, ZH, { back: backH, open: openH });
    const gone = h > 0 && t > CK8.retreat[1]; if (!gone) this.rig(this.pT, ft.p, YT, ZT, { back: backT, open: openT });
    if (closed) this._jawQA = { mode: `form${h}`, jaw: +wrap90(this.jawAngle(this.pT, ft)).toFixed(3), wire: +measuredTorque(this.wire, sT).deg.toFixed(3), jawH: +wrap90(this.jawAngle(this.pH, fh)).toFixed(3), wireH: +measuredTorque(this.wire, sH).deg.toFixed(3) };
    else if (h > 0 && t >= CK8.open[1]) this._jawQA = { mode: 'check', jaw: +wrap90(this.jawAngle(this.pH, fh)).toFixed(3), wire: +measuredTorque(this.wire, sH).deg.toFixed(3) };
    const twP = h < 0 ? P1 : P2, twA = win(u, twP.twist[0] - 0.05, twP.twist[1] + 0.12, 0.08, 0.1);
    if (twA > 0.01 && t < SC.hook[1]) this.ov.push((x, c) => this.twistArrow(x, c, ft, -h, twA, sm(ph(u, twP.twist))));
    // tags in the check: which plier is released, which one stays
    const aRel = win(t, WT.release, CK8.retreat[1] + 0.3, 0.2, 0.3), aKeep = win(t, WT.keep - 0.1, SC.check[1] + 0.2, 0.3, 0.2);
    if (aRel > 0.01) this.ov.push((x, c) => this.tag(x, c, ft.p.clone().addScaledVector(ft.en, 12), TX.released, INK.amber, aRel));
    if (aKeep > 0.01) this.ov.push((x, c) => this.tag(x, c, fh.p.clone().addScaledVector(fh.en, -16), TX.holding, CY, aKeep));
    // camera: above the arch, from lingual; pans from the right transition to the left one, then moves in on the check
    // camera: from occlusal (top-down), labial up on screen: the two plier bodies point in opposite directions
    const mR = frameAtS(S, -(ZA + ZB) / 2).p, mL = frameAtS(S, (ZA + ZB) / 2).p, k = sm((t - HK.ops[0][1] + 0.3) / 0.7), gH = frameAtS(S, ZA).p;
    const zoom = sm(ph(t, [SC.check[0], WT.keep])), mid = mR.clone().lerp(mL, k).lerp(gH, 0.6 * zoom);
    const tg = mid.clone().addScaledVector(lab, -6 - 8 * zoom), up = (ALT ? lab.clone().negate() : lab.clone()).normalize();
    const pos = tg.clone().addScaledVector(v3(0, 1, 0), (ALT ? 150 : 175) - 45 * zoom).addScaledVector(lab, ALT ? 18 : -18), fov = ALT ? 28 : 30;
    this._formCam = { pos, tg, up, fov };
    return this.look(pos, tg, up, fov);
  }
  /** turn the plier with the wire into the measuring view: the camera swings to the wire axis at the grip and flattens (no perspective) */
  renderTurn(t) {
    const R = this.readRig(HOOK_DEG), u = sm(ph(t, [SC.turn[0], SC.turn[1] - 0.15]));
    const c0 = this._formCamEnd || (() => { this.renderForm(SC.check[1] - 1e-3); const c = this._formCam; this._formCamEnd = c; this.readRig(HOOK_DEG); return c; })();
    const half = 85, ctr = R.c3.clone().addScaledVector(R.Zp, half * 0.69), d0 = c0.pos.clone().sub(c0.tg), D0 = d0.length(); d0.normalize();
    const d1 = R.f0.t.clone(), q = new THREE.Quaternion().setFromUnitVectors(d0, d1), qi = new THREE.Quaternion().slerp(q, u), dir = d0.clone().applyQuaternion(qi);
    const D = Math.exp(lerp(Math.log(D0), Math.log(1600), u)), tg = c0.tg.clone().lerp(ctr, u);
    const half0 = D0 * Math.tan((c0.fov / 2) * D2R), hh = Math.exp(lerp(Math.log(half0), Math.log(half), u)), fov = 2 * Math.atan(hh / D) / D2R;
    const up = ALT ? c0.up.clone().normalize().applyQuaternion(new THREE.Quaternion().slerp(new THREE.Quaternion().setFromUnitVectors(c0.up.clone().normalize(), R.Zp.clone().normalize()), u)) : c0.up.clone().lerp(R.Zp, u).normalize();
    this._jawQA = { mode: 'turn', jaw: +this.readAxis(R.f0).toFixed(3), wire: +R.m.deg.toFixed(3) };
    const aC = sm(ph(t, [Math.max(WT.handle, lerp(SC.turn[0], SC.turn[1], 0.55)), SC.turn[1]]));
    if (aC > 0.01) this.ov.push((x, c) => { const dirOf = (d2) => v3().addScaledVector(R.f0.n0, Math.cos(d2 * D2R)).addScaledVector(R.f0.b0, Math.sin(d2 * D2R));
      const P = (d2, r) => project(c, R.c3.clone().addScaledVector(dirOf(d2), r), W, H), O = project(c, R.c3, W, H);
      this.readOverlay(x, P, O, R, { aScale: 0, aLeg: 0, aArc: 0, aCont: aC, names: false }); });
    this.post.push((x) => { const g = x.createLinearGradient(0, 0, 0, 560); g.addColorStop(0, 'rgba(2,6,13,0.78)'); g.addColorStop(1, 'rgba(2,6,13,0)'); x.fillStyle = g; x.fillRect(0, 0, W, 560); });
    return this.look(tg.clone().addScaledVector(dir, D), tg, up, fov);
  }
  jawAngle(P, f) { P.updateMatrixWorld(true); const Zp = v3().setFromMatrixColumn(P.matrix, 2).normalize().negate(); return Math.atan2(Zp.dot(f.b0), Zp.dot(f.n0)) / D2R; }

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
      let mn = 1e9; for (const q of S) { if (Math.abs(q.s - SGRIP) < 3) continue; for (const v of P2) { const d = v.distanceToSquared(q.p); if (d < mn) mn = d; } } this._clr[deg] = Math.sqrt(mn) - 0.5 * Math.hypot(0.019, 0.025) * 25.4; }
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
    let half = ALT ? 80 : 85; if (mode === 'scale') half = ALT ? lerp(83, 80, sm(ph(t, [SC.scale[0], WT.estimate]))) : lerp(88, 85, sm(ph(t, [SC.scale[0], WT.estimate]))); if (mode === 'fin') half = ALT ? lerp(80, 86, sm(ph(t, SC.fin))) : lerp(85, 90, sm(ph(t, SC.fin)));
    if (mode === 'tease') half = lerp(77, 80, sm(t / TEASE));
    const cam = this.readCam(R, 1, half); this.exposure = 0.85;
    const dirOf = (deg2) => v3().addScaledVector(R.f0.n0, Math.cos(deg2 * D2R)).addScaledVector(R.f0.b0, Math.sin(deg2 * D2R));
    let o = { aScale: 1, aLeg: 1, aArc: 1, aCont: 1, label: `≈ ${Math.round(Math.abs(R.read))}°`, aLab: 1, focus: null };
    if (mode === 'scale') { o.aLeg = sm(ph(t, [WT.archwire - 0.1, WT.archwire + 0.4])); o.aScale = sm(ph(t, [WT.angles - 0.1, WT.angles + 0.6])); o.aArc = o.aLab = sm(ph(t, [WT.estimate - 0.1, WT.estimate + 0.5])); }
    if (mode === 'tease') o.label = '?°';
    if (mode === 'ex') { o.aArc = o.aLab = sm(ph(t, [ex[3] - 0.15, ex[3] + 0.35])); o.focus = ex[2] === 12 ? 'inner' : ex[2] === 20 ? 'outer' : 'line'; o.aFocus = sm(ph(t, [ex[3] + 0.2, ex[3] + 0.8])); }
    if (mode !== 'slot') this.ov.push((x, c) => {
      const P = (d2, r) => project(c, R.c3.clone().addScaledVector(dirOf(d2), r), W, H), O = project(c, R.c3, W, H);
      this.readOverlay(x, P, O, R, o);
    });
    this.post.push((x) => { const g = x.createLinearGradient(0, 0, 0, 560); g.addColorStop(0, 'rgba(2,6,13,0.78)'); g.addColorStop(1, 'rgba(2,6,13,0)'); x.fillStyle = g; x.fillRect(0, 0, W, 560); });
    if (mode === 'slot') this.post.push((x) => this.slotPanel(x, t));
    return cam;
  }
  /** measuring overlay, attached to the plier and the wire: angular scale 0/5/7/10/15/20/25 deg from the grip (0 = plier
   *  axis, rays toward the side of the wire), the wire direction (cyan), the measured angle, and the STL handle contours */
  readOverlay(x, P, O, R, { aScale = 1, aLeg = 1, aArc = 1, aCont = 1, label = null, aLab = 1, focus = null, aFocus = 1, names = true, px = 66 }) {
    const line = (d2, r0, r1, col, lw, dash = [], a = 1, glow = 0) => { if (a <= 0.01) return; const A1 = P(d2, r0), B1 = P(d2, r1); x.save(); x.globalAlpha *= a; x.strokeStyle = col; x.lineWidth = lw; x.setLineDash(dash); x.lineCap = 'round'; if (glow) { x.shadowColor = col; x.shadowBlur = glow; } x.beginPath(); x.moveTo(A1.x, A1.y); x.lineTo(B1.x, B1.y); x.stroke(); x.restore(); };
    const txt = (s, p, col, size, a = 1, dx = 0, dy = 0, al = 'center') => { if (a <= 0.01) return; x.save(); x.globalAlpha *= a; x.font = `800 ${size}px ${F}`; x.fillStyle = col; x.textAlign = al; x.textBaseline = 'middle'; x.shadowColor = 'rgba(0,0,0,0.95)'; x.shadowBlur = 14; if ('letterSpacing' in x) x.letterSpacing = '1px'; x.fillText(s, p.x + dx, p.y + dy); x.restore(); };
    const G = this.edges(), sgL = -Math.sign(R.read) || 1, RS = 80, val = Math.abs(R.read), sx = Math.sign(P(R.axis + sgL * 10, 40).x - P(R.axis, 40).x) || 1;
    // handle contours of the STL (inner thick, outer thin), the side of the wire bright
    if (G && aCont > 0.01) for (const sg of [-1, 1]) for (const key of ['inner', 'outer']) {
      const hi = focus === key && sg === sgL, a = aCont * (sg === sgL ? 0.9 : 0.35) * (focus && focus !== 'line' && !hi ? 0.6 : 1);
      x.save(); x.globalAlpha *= a; x.strokeStyle = INK.amber; x.lineWidth = hi ? 3 + 4 * aFocus : key === 'inner' ? 3 : 2; if (hi) { x.shadowColor = INK.amber; x.shadowBlur = 16 * aFocus; } x.beginPath();
      G.r.forEach((r, i) => { const q = P(R.axis + sg * G[key][i], r); i ? x.lineTo(q.x, q.y) : x.moveTo(q.x, q.y); }); x.stroke(); x.restore(); }
    // angular scale (thin white), common origin at the grip
    if (aScale > 0.01) for (const k of [0, 5, 7, 10, 15, 20, 25]) {
      const on = Math.abs(val - k) < 0.5 && aArc > 0.01, d2 = R.axis + sgL * k;
      line(d2, 5, RS, on ? CY : k ? 'rgba(255,255,255,0.75)' : '#ffffff', on ? 3.5 : k ? 1.6 : 2.6, k ? [] : [10, 7], aScale * (on ? Math.max(0.6, aArc) : 1), on ? 14 : 0);
      txt(`${k}°`, P(d2, RS + (k === 5 || k === 10 ? 13 : 5)), on ? CY : 'rgba(255,255,255,0.9)', k ? 24 : 26, aScale, 0, 0); }
    if (names && aScale > 0.01) txt(TX.axis, P(R.axis, RS - 4), '#ffffff', 22, aScale, sx * 22, 0, sx > 0 ? 'left' : 'right');
    // the wire: its free part, seen along the wire, and its direction continued to the scale
    line(R.legs, 0, R.Lleg, CY, 6, [], aLeg * 0.95); line(R.legs, R.Lleg, RS, CY, 3.5, [], aLeg * 0.95);
    if (names) txt(TX.wire, P(R.legs, 44), CY, 26, aLeg, sx * -95, 0);
    // measured angle: arc from 0 to the wire, value
    if (aArc > 0.01) { const n = 32, Ra = 26; x.save(); x.globalAlpha *= aArc; x.strokeStyle = CY; x.lineWidth = 6; x.shadowColor = CY; x.shadowBlur = 18; x.beginPath(); for (let i = 0; i <= n; i++) { const q = P(R.axis - R.read * i / n, Ra); i ? x.lineTo(q.x, q.y) : x.moveTo(q.x, q.y); } x.stroke(); x.restore(); }
    if (label) txt(label, P(R.legs, 26), CY, px, aLab, sx * -px * 2.3, 0);
    // calibration on the STL contour
    if (focus === 'inner' && G) { const r = this.innerAt(val); if (r) { const q = P(R.legs, r); x.save(); x.globalAlpha *= aFocus; x.fillStyle = '#ffffff'; x.strokeStyle = INK.amber; x.lineWidth = 4; x.beginPath(); x.arc(q.x, q.y, 11, 0, 7); x.fill(); x.stroke(); x.restore(); txt(TX.inner, q, '#ffffff', 24, aFocus, sx * -40, 0, sx > 0 ? 'right' : 'left'); } }
    if (focus === 'outer' && G) { const k = G.outer.indexOf(Math.max(...G.outer)), q = P(R.axis + sgL * G.outer[k], G.r[k]); txt(TX.outer, q, '#ffffff', 24, aFocus, sx * -60, 40, sx > 0 ? 'right' : 'left'); }
    if (focus === 'line') txt(TX.line7, P(R.legs, RS - 6), '#ffffff', 24, aFocus, sx * -40, 0, sx > 0 ? 'right' : 'left');
    x.save(); x.fillStyle = CY; x.globalAlpha *= Math.max(aScale, aLeg, aCont); x.beginPath(); x.arc(O.x, O.y, 7, 0, 7); x.fill(); x.restore();
  }
  /** distance from the grip where the inner contour of the handle reaches `a` deg (rising part), or null */
  innerAt(a) { const G = this.edges(); if (!G) return null; for (let i = 1; i < G.r.length; i++) if (G.inner[i - 1] < a && G.inner[i] >= a) return lerp(G.r[i - 1], G.r[i], (a - G.inner[i - 1]) / (G.inner[i] - G.inner[i - 1])); return null; }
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
    if (a < 1) return { ...base, kind: 'centre', txt: 'CENTRE' };
    if (a < F.inner - 2.5) return { ...base, kind: 'between', txt: 'BETWEEN CENTRE AND HANDLE' };
    if (a <= F.inner + 0.5) return { ...base, kind: 'inner', txt: 'AT THE INNER CONTOUR' };
    if (a <= F.outer) return { ...base, kind: 'on', txt: 'ON THE HANDLE' };
    return { ...base, kind: 'outside', txt: 'OUTSIDE THE OUTER CONTOUR' };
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
    const step = t < SL.play[0] ? [TX.s1, '#ffffff'] : t < SL.contact[0] ? [TX.s2, CY] : t < SL.moment[0] ? [TX.s3, INK.amber] : t < SL.tooth[0] ? [TX.s4, INK.amber] : [TX.s5, '#ffffff'];
    T2(step[0], W / 2, 640, step[1], 28);
    T2(TX.dims, dx, dy + dr + 44, 'rgba(235,242,255,0.75)', 19, 700);
    x.globalAlpha = a * ghostA; T2(TX.ghost, dx, dy + dr + 76, CY, 18, 700); x.globalAlpha = a;
    T2(TX.schem, W / 2, 1430, 'rgba(235,242,255,0.55)', 18, 700);
    x.fillStyle = 'rgba(255,255,255,0.6)'; x.font = `700 18px ${F}`; x.textAlign = 'left'; x.fillText(TX.ling, 90, 1395); x.textAlign = 'right'; x.fillText(TX.lab, W - 90, 1395);
    x.restore();
  }

  // =================================================================================================================
  //  typography (Russian, on the spoken words)
  // =================================================================================================================
  typo(t) {
    const T = (s, px, y, o = {}) => this.text(s, px, y, ALT ? { max: 880, ...o } : o);
    if (t >= OUTRO_T0) return;
    if (t < SC.hook[1]) { T(TX.t1, 66, 340, { a: win(t, WT.torque - 0.2, SC.hook[1], 0.25, 0.25), sp: 4 }); T(TX.t2, 58, 420, { a: win(t, WT.but, SC.hook[1], 0.25, 0.25), sp: 3, color: CY });
      this.chipAt(t, 0.6, SC.hook[1], TX.c1, 1640); return; }
    if (t < SC.check[1]) { T(TX.t3, 56, 340, { a: win(t, WT.check, WT.release - 0.1, 0.25, 0.25), sp: 3 });
      T(TX.t4, 56, 340, { a: win(t, WT.release - 0.05, SC.check[1], 0.25, 0.25), sp: 3 }); T(TX.t5, 40, 412, { a: win(t, WT.keep - 0.1, SC.check[1], 0.25, 0.25), sp: 3, color: CY });
      this.chipAt(t, CK8.settle[0], CK8.settle[1] + 1.4, TX.c2, 1640); return; }
    if (t < SC.turn[1]) { T(TX.t6, 60, 340, { a: win(t, WT.handle - 0.1, SC.turn[1], 0.25, 0.2), sp: 4 }); T(TX.t7, 52, 418, { a: win(t, WT.handle + 0.4, SC.turn[1], 0.25, 0.2), sp: 3, color: CY });
      this.chipAt(t, SC.turn[1] - 1.6, SC.turn[1], TX.c3, 1700); return; }
    if (t < SC.scale[1]) { T(TX.t8, 54, 340, { a: win(t, WT.archwire - 0.2, SC.scale[1], 0.25, 0.2), sp: 3 }); T(TX.t9, 40, 412, { a: win(t, WT.angles, SC.scale[1], 0.25, 0.2), sp: 3, color: CY });
      this.chipAt(t, SC.scale[0] + 0.2, SC.scale[1], TX.c3, 1700); return; }
    if (t < SC.ex[1]) { const i = Math.max(0, EX.findIndex((q) => t < q[1])), e = EX[i];
      T(`${TX.ex} ${TX.abc[i]}`, 40, 330, { a: win(t, e[0] + 0.1, e[1], 0.2, 0.2), sp: 6, color: INK.sub }); T(`≈ ${e[2]}°`, 72, 412, { a: win(t, e[3] - 0.05, e[1], 0.2, 0.2), sp: 3, color: CY });
      if (i === 1) this.chipAt(t, e[3] + 0.4, e[1], TX.c4, 1700);
      this.chipAt(t, e[0] + 0.3, e[1], TX.c5, i === 1 ? 1760 : 1700); return; }
    if (t < SC.slot[1]) { T(TX.t10, 60, 330, { a: win(t, WT.twist - 0.1, SC.slot[1], 0.25, 0.2), sp: 4 }); T(TX.t11, 60, 410, { a: win(t, WT.tooth - 0.1, SC.slot[1], 0.25, 0.2), sp: 4, color: INK.red });
      this.chipAt(t, WT.inter - 0.1, SC.slot[1], TX.c6, 1500); return; }
    T(TX.t12, 58, 340, { a: win(t, FIN.a, OUTRO_T0 + 0.2, 0.25, 0.3), sp: 3 }); T(TX.t13, 86, 440, { a: win(t, FIN.b, OUTRO_T0 + 0.2, 0.2, 0.3), sp: 5, color: CY });
  }
  chipAt(t, a, b, s, y) { const al = win(t, a, b, 0.3, 0.2); if (al > 0.01) this.chip(s, y, al); }

  // =================================================================================================================
  qa(t) { const r = super.qa(t); if (this._read) r.read = this._read; return r; }
  angles() { const out = {}; for (const d of [7, 12, 20]) { this.readRig(d); out[d] = this._read; } return out; }
}
