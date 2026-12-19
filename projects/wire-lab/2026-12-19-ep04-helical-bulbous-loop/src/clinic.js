// CK WIRE LAB · EP04 HELICAL BULBOUS LOOP — CLINICAL APPLICATION (38.0-44.5 s): the same helical loop (bench geometry,
// unchanged) as part of a continuous archwire in an upper left lateral segment 22-23-[24 extracted]-25-26, buccal view.
// The helix lies buccal of the slot plane (bench +z = clinic +z = buccal), away from the gingiva.
// Clinic world: x DISTAL (to the right, as on the bench), y APICAL (up: the loop points gingivally), z BUCCAL (camera).
// Sequence: passive loop in the residual space -> activation (distal arm pulled 1.5 mm through 25 / 26: the loop opens,
// arms stay on the slot line) -> closing forces at the 23 and 25 brackets + counter-moments -> time-lapse: both units
// translate toward each other, the loop deactivates back to its passive shape -> close-up of the closed space.
// Evidence: ILLUSTRATIVE. Activation = demo value (not shown, not a recommendation); no force or moment values; M/F not
// computed; elastic opening = the formed bend angles change at constant arc lengths (no FEM); the 50/50
// reciprocal split, the slot line and the straight (non-curved) segment are demo choices. Wire never slides in the
// brackets during closure (the loop shape follows the bracket positions, it does not change by itself).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { wireMaterial } from '/engines/wire-lab/wiremesh.js';
import { steel } from '/engines/wire-lab/pliers.js';
import { twinBracket, ligature } from '/engines/wire-lab/appliances.js';
import { worldTris, penetrations, inside } from '/engines/wire-lab/qa.js';
import { project, arrow, pxPerMm } from '/engines/wire-lab/overlay.js';
import { integrate, frames, D2R } from './helix.js';
import { WireMesh3 } from './wiremesh3.js';
import { CLIN, SC, clamp01, smooth, easeInOut, lerp, win } from './timeline.js';

const TEETH = '/legacy/ck-biomechanics-3d/ck-assets/anatomy/teeth/zanatomy/';
const BLUE = '#4AA3FF';

export const Clinic = {
  // ---------- activation model: open the loop by `spread` with the arms horizontal and on one line -----------------
  /** F' = F - d1, D' = D - d2, T' = T + d1 + d2 (total turning 0 -> distal arm heading 0); d2 solved for y_end = 0.
   *  Elastic: arc lengths of the formed bends fixed (Farc / Tarc / Darc), only their curvature changes. */
  actTable() {
    const O = this.O, base = { F: O.aF, T: -O.W, P: O.B[2].final, D: O.aD }, L = O.L;
    this.actArcs = { P: base.P, Farc: O.aF, Tarc: O.W, Darc: O.aD, Dk: 1 };
    const end = (d1, d2) => integrate(O, { F: base.F - d1, T: base.T + d1 + d2, D: base.D - d2, ...this.actArcs }, { ds: 0.02 }).at(L);
    const x0 = end(0, 0).x;
    const solveD2 = (d1) => { let lo = -2 * D2R, hi = 40 * D2R; const f = (d2) => end(d1, d2).y; const flo = f(lo); for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if ((f(m) > 0) === (flo > 0)) lo = m; else hi = m; } return (lo + hi) / 2; };
    const spreadAt = (d1) => end(d1, solveD2(d1)).x - x0, Dm = this.spec.clinic.activation_mm;
    let lo = 0, hi = 40 * D2R; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (spreadAt(m) < Dm) lo = m; else hi = m; }
    const d1s = (lo + hi) / 2, tab = [];
    for (let i = 0; i <= 40; i++) { const d1 = d1s * i / 40, d2 = solveD2(d1); tab.push({ d1, d2, spread: end(d1, d2).x - x0, y: end(d1, d2).y }); }
    this.act = { base, tab, d1s, x0 };
  },
  /** bend angles for a wanted spread (mm), interpolated in the monotonic table */
  thForSpread(sp) {
    const T = this.act.tab, b = this.act.base; let i = 0; while (i < T.length - 2 && T[i + 1].spread < sp) i++;
    const u = clamp01((sp - T[i].spread) / Math.max(1e-9, T[i + 1].spread - T[i].spread)), d1 = lerp(T[i].d1, T[i + 1].d1, u), d2 = lerp(T[i].d2, T[i + 1].d2, u);
    return { F: b.F - d1, T: b.T + d1 + d2, D: b.D - d2, ...this.actArcs };
  },
  /** clinic state at t: wire spread, wire offset (mesial arm), unit shifts */
  clinicState(t) {
    const Dm = this.spec.clinic.activation_mm, k = this.spec.clinic.closure_split;
    const ua = easeInOut(clamp01((t - CLIN.act[0]) / (CLIN.act[1] - CLIN.act[0]))), v = easeInOut(clamp01((t - CLIN.close[0]) / (CLIN.close[1] - CLIN.close[0])));
    return { spread: Dm * (ua - v * ua), off: Dm * k * v, mes: Dm * k * v, dis: -Dm * (1 - k) * v, act: ua * (1 - v), v, ua };
  },

  async buildClinic() {
    const S = this.clinic = new THREE.Scene(); S.background = new THREE.CanvasTexture(this.bgC); S.background.colorSpace = THREE.SRGBColorSpace; S.environment = this.env; this.lights(S, 0.9);
    const CL = this.spec.clinic, FDI = this.FDI = CL.teeth;
    this.actTable();
    const loader = new GLTFLoader(), load = async (n) => { const g = await loader.loadAsync(TEETH + n + '/tooth.glb'); let m; g.scene.traverse((o) => { if (o.isMesh && !m) m = o; }); const geo = m.geometry.clone(); geo.computeVertexNormals(); geo.computeBoundingBox(); return geo; };
    const G = {}; await Promise.all(FDI.map(async (n) => { G[n] = await load(n); }));
    const man = await Promise.all(FDI.map((n) => fetch(TEETH + n + '/manifest.json').then((x) => x.json())));
    this.cej = Object.fromEntries(man.map((m, i) => [FDI[i], m.validation.crown_height_est_mm]));
    const toothMat = (cej) => {
      const m = new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.38, clearcoat: 0.45, clearcoatRoughness: 0.25, sheen: 0.25, sheenColor: new THREE.Color('#fff4e2'), envMap: this.env, envMapIntensity: 0.7 });
      m.onBeforeCompile = (sh) => {   // enamel -> root colour at the CEJ (tooth frame: +Y toward the apex)
        sh.uniforms.uCej = { value: cej };
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vLY;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLY = position.y;');
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vLY; uniform float uCej;')
          .replace('#include <color_fragment>', '#include <color_fragment>\nvec3 enam = vec3(0.86, 0.83, 0.78); vec3 root = vec3(0.80, 0.70, 0.55);\ndiffuseColor.rgb *= mix(enam, root, smoothstep(uCej - 0.6, uCej + 1.2, vLY));');
      };
      return m;
    };
    const bb = (n) => G[n].boundingBox, yB = CL.bracket_y_mm, gap0 = CL.residual_space_mm + CL.final_contact_gap_mm;
    // contacts by bounding boxes: 22|23 in contact, 23 . 24 space (residual) . 25, 25|26 in contact
    const xs = { 22: 0 }; xs[23] = xs[22] + bb(22).max.x - bb(23).min.x; xs[25] = xs[23] + bb(23).max.x + gap0 - bb(25).min.x; xs[26] = xs[25] + bb(25).max.x - bb(26).min.x;
    this.xs0 = xs; this.yB = yB;
    const buccalZ = (g, y0, y1, xh) => { const p = g.attributes.position; let z = -1e9; for (let i = 0; i < p.count; i++) if (p.getY(i) > y0 && p.getY(i) < y1 && Math.abs(p.getX(i)) < xh) z = Math.max(z, p.getZ(i)); return z; };
    this.teeth = {};
    for (const n of FDI) {
      const g = G[n], grp = new THREE.Group(), m = new THREE.Mesh(g, toothMat(this.cej[n])); m.castShadow = m.receiveShadow = true; m.name = `tooth ${n}`; grp.add(m);
      const zb = buccalZ(g, yB - 1.65, yB + 1.65, n === 26 ? CL.tube_len_mm / 2 + 0.2 : 1.7); m.position.z = -zb; grp.position.x = xs[n];
      this.teeth[n] = { grp, mesh: m, zb, g, unit: n <= 23 ? 'mes' : 'dis' }; S.add(grp);
    }
    const metal = steel(this.menv, { rough: 0.22, color: '#d3d8df' }), ligMat = () => new THREE.MeshPhysicalMaterial({ color: '#d9dee6', roughness: 0.45, envMap: this.env });
    this.br = {};
    for (const n of [22, 23, 25]) {
      const b = twinBracket(metal.clone(), { slotIn: CL.slot_in[0], depthIn: CL.slot_in[1], b: this.sec.b }); b.mesh.name = `bracket ${n}`; b.mesh.position.set(0, yB, 0); this.teeth[n].grp.add(b.mesh); this.br[n] = b;
      const lg = ligature(b, ligMat()); lg.name = `ligature ${n}`; lg.position.set(0, yB, 0); this.teeth[n].grp.add(lg);
    }
    this.zW = this.br[23].slotZ; this.bw = this.br[23].w;
    {   // 26 single buccal tube (standard molar attachment), lumen 0.022 x 0.028 in, coaxial with the slots
      const L = CL.tube_len_mm, hy = CL.tube_lumen_in[0] * 25.4 / 2, hz = CL.tube_lumen_in[1] * 25.4 / 2, w = 0.2, zT = this.zW, parts = [];
      const box = (x0, x1, y0, y1, z0, z1) => { const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0); g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); return g.toNonIndexed(); };
      parts.push(box(-L / 2 - 0.3, L / 2 + 0.3, -1.4, 1.4, 0, 0.32));
      parts.push(box(-L / 2, L / 2, -hy - w, hy + w, 0.3, zT - hz - w + 0.01));
      parts.push(box(-L / 2, L / 2, hy, hy + w, zT - hz - w, zT + hz + w)); parts.push(box(-L / 2, L / 2, -hy - w, -hy, zT - hz - w, zT + hz + w));
      parts.push(box(-L / 2, L / 2, -hy, hy, zT + hz, zT + hz + w)); parts.push(box(-L / 2, L / 2, -hy, hy, zT - hz - w, zT - hz));
      const tm = new THREE.Mesh(mergeGeometries(parts), metal.clone()); tm.name = 'tube 26'; tm.position.set(0, yB, 0); this.teeth[26].grp.add(tm); this.tube = tm;
    }
    // loop placement: the ACTIVATED loop (arm-level footprint [0, xe + activation]) centred between the 23 and 25 brackets
    const Ip = integrate(this.O, this.finalTh()), xe = Ip.at(this.O.S.loopEnd).x;
    this.xe = xe;
    const gL = xs[23] + this.bw / 2, gR = xs[25] - this.bw / 2;
    this.X0 = (gL + gR) / 2 - (xe + CL.activation_mm) / 2;
    // material extent: mesial end 12 mm beyond the 22 bracket side of the bench arm; distal end 1 mm beyond the tube (passive)
    this.cSa = -12; const tubeEnd = xs[26] + CL.tube_len_mm / 2, xL = this.X0 + Ip.at(this.O.L).x; this.cSb = this.O.L + (tubeEnd + 1.0 - xL);
    this.cwire = new WireMesh3(this.sec, wireMaterial(this.menv), { n: 1800 }); this.cwire.mesh.name = 'archwire with helical bulbous loop'; S.add(this.cwire.mesh);
    this.makeGumsUpper();
    this.clinicCam = new THREE.PerspectiveCamera(24, this.W / this.H, 1, 3000);
    this.poseClinic(SC.clinic[0]);
  },
  /** schematic gingiva + translucent alveolar bone of the upper segment (lingual of the archwire plane) */
  makeGumsUpper() {
    const S = this.clinic, xs = this.xs0, c = this.cej, T = this.teeth, bbx = (n) => T[n].g.boundingBox;
    let zMaxRoot = -1e9; for (const n of this.FDI) { const tt = T[n], p = tt.g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) > c[n] + 1.5) zMaxRoot = Math.max(zMaxRoot, p.getZ(i) - tt.zb); }
    this.zBoneFront = Math.min(zMaxRoot + 0.5, this.zW - this.sec.b - 0.45);
    const X0 = xs[22] + bbx(22).min.x - 7, X1 = xs[26] + bbx(26).max.x + 8, Y1 = 36;
    const crest = [[X0, c[22] + 1.6]];
    for (const n of this.FDI) crest.push([xs[n] + bbx(n).min.x + 0.6, c[n] + 1.0], [xs[n], c[n] + 1.8], [xs[n] + bbx(n).max.x - 0.6, c[n] + 1.0]);
    crest.push([X1, c[26] + 2.0]); crest.sort((a, b) => a[0] - b[0]);
    const spline = (pts) => new THREE.SplineCurve(pts.map(([px, py]) => new THREE.Vector2(px, py))).getPoints(140);
    const bs = new THREE.Shape(); bs.moveTo(X0, Y1); bs.lineTo(X0, crest[0][1]); for (const v of spline(crest)) bs.lineTo(v.x, v.y); bs.lineTo(X1, Y1); bs.closePath();
    const geo = new THREE.ExtrudeGeometry(bs, { depth: 9, bevelEnabled: true, bevelThickness: 2.2, bevelSize: 1.6, bevelSegments: 6, curveSegments: 40 }); geo.translate(0, 0, this.zBoneFront - 9 - 2.2);
    const fade = (m) => {
      m.onBeforeCompile = (sh) => {
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;').replace('#include <opaque_fragment>', `float fr = pow(1.0 - abs(dot(normalize(vViewPosition), normal)), 2.0); outgoingLight += vec3(0.55, 0.68, 0.85) * fr * 0.5;
          float edge = (1.0 - smoothstep(${(Y1 - 9).toFixed(1)}, ${Y1.toFixed(1)}, vWP.y)) * smoothstep(${X0.toFixed(1)}, ${(X0 + 7).toFixed(1)}, vWP.x) * (1.0 - smoothstep(${(X1 - 6).toFixed(1)}, ${X1.toFixed(1)}, vWP.x));
          diffuseColor.a *= (0.25 + 0.75 * fr) * edge;\n#include <opaque_fragment>`);
      };
    };
    const bm = new THREE.MeshPhysicalMaterial({ color: '#9fb3cc', emissive: '#5d7696', emissiveIntensity: 0.55, roughness: 0.7, transparent: true, opacity: 0.5, depthWrite: false, envMap: this.env, envMapIntensity: 0.2 });
    fade(bm); this.bone = new THREE.Mesh(geo, bm); this.bone.renderOrder = 8; this.bone.name = 'bone'; S.add(this.bone);
    const gc = crest.map(([px, py]) => [px, py - 2.6]), ga = crest.map(([px, py]) => [px, py + 4.0]).reverse();
    const gs = new THREE.Shape(); gs.moveTo(gc[0][0], gc[0][1]); for (const v of spline(gc)) gs.lineTo(v.x, v.y); for (const v of spline(ga)) gs.lineTo(v.x, v.y); gs.closePath();
    const gz1 = Math.min(this.zBoneFront + 0.8, this.zW - this.sec.b - 0.3), gg = new THREE.ExtrudeGeometry(gs, { depth: 1.0, bevelEnabled: true, bevelThickness: 0.5, bevelSize: 0.5, bevelSegments: 4, curveSegments: 40 }); gg.translate(0, 0, gz1 - 1.5);
    const gm = new THREE.MeshPhysicalMaterial({ color: '#e59a9a', emissive: '#7a3a44', emissiveIntensity: 0.35, roughness: 0.55, transparent: true, opacity: 0.55, depthWrite: false, envMap: this.env, envMapIntensity: 0.3 });
    fade(gm); this.ging = new THREE.Mesh(gg, gm); this.ging.renderOrder = 9; this.ging.name = 'gingiva'; S.add(this.ging);
  },
  /** teeth + archwire at time t */
  poseClinic(t) {
    const st = this.cst = this.clinicState(t);
    for (const n of this.FDI) { const T = this.teeth[n]; T.grp.position.x = this.xs0[n] + (T.unit === 'mes' ? st.mes : st.dis); T.grp.updateMatrixWorld(true); }
    const th = this.thForSpread(st.spread), I = this.cI = integrate(this.O, th), L = this.O.L, X = this.X0 + st.off, yB = this.yB, zW = this.zW;
    const at = (s) => { if (s < 0) { const a = I.at(0); return { x: a.x + s, y: a.y, z: a.z, h: 0, g: 0 }; } if (s > L) { const a = I.at(L); return { x: a.x + (s - L), y: a.y, z: a.z, h: 0, g: 0 }; } return I.at(s); };
    this.cwireF = frames(at, (v, dir) => (dir ? v : [v[0] + X, v[1] + yB, v[2] + zW]));
    this.cwire.update(this.cwireF, this.cSa, this.cSb); this.cwire.mesh.updateMatrixWorld(true);
    this.cX = X;
  },
  clinicCamAt(t) {
    const C = this.clinicCam, gx = (this.xs0[23] + this.xs0[25]) / 2, lx = this.X0 + (this.xe + 1.5) / 2;
    const cx0 = (this.xs0[23] + this.bbMax23() + this.xs0[25] + this.bbMin25()) / 2;
    const u = easeInOut(clamp01((t - CLIN.in[0]) / (CLIN.in[1] - CLIN.in[0]))), z2 = easeInOut(clamp01((t - CLIN.zoom[0]) / (CLIN.zoom[1] - CLIN.zoom[0])));
    const contact = cx0 + (this.cst.mes + this.cst.dis) / 2;
    let cx = lerp(lx, gx, u), cy = lerp(this.yB + 4.6, 12.6, u), z = lerp(56, 106, u);
    cx = lerp(cx, contact, z2); cy = lerp(cy, 8.2, z2); z = lerp(z, 76, z2);
    C.position.set(cx, cy - 6 * (1 - u * 0.5), z); C.up.set(0, 1, 0); C.lookAt(cx, cy, 0); C.fov = 24; C.updateProjectionMatrix(); C.updateMatrixWorld(); return C;
  },
  bbMax23() { return this.teeth[23].g.boundingBox.max.x; },
  bbMin25() { return this.teeth[25].g.boundingBox.min.x; },
  renderClinic(t) { this.poseClinic(t); const C = this.ccam = this.clinicCamAt(t); if (!this.noRender) this.renderer.render(this.clinic, C); },
  overlayClinic(t) {
    const C = this.ccam, x = this.ctx; if (!C) return;
    const P = (p) => project(C, { z: this.zW, ...p }, this.W, this.H), st = this.cst, yB = this.yB;
    const af = win(t, CLIN.force[0], CLIN.force[1], 0.3, 0.3);
    const lenK = st.act;   // vectors scale with the remaining activation (no values)
    if (af > 0.01 && lenK > 0.04) {
      const k = pxPerMm(C, { x: this.xs0[23], y: yB, z: this.zW }, this.W, this.H), y = yB - 2.7;
      const b23 = this.teeth[23].grp.position.x, b25 = this.teeth[25].grp.position.x, L = (1.2 + 2.6 * lenK) * k;
      const p23 = P({ x: b23 + 0.4, y }), p25 = P({ x: b25 - 0.4, y });
      arrow(x, p23, { x: 1, y: 0 }, L, { color: BLUE, width: 7, alpha: af, headSize: 24 });
      arrow(x, p25, { x: -1, y: 0 }, L, { color: BLUE, width: 7, alpha: af, headSize: 24 });
      // counter-moments at the brackets (direction only): 23 clockwise, 25 counter-clockwise as seen from buccal
      const cm = (c, cw) => {
        const r = 2.15 * k, a0 = cw ? -2.5 : -0.64, a1 = cw ? -1.25 : -1.89;
        x.save(); x.globalAlpha = af * 0.95; x.strokeStyle = BLUE; x.lineWidth = 4.5; x.lineCap = 'round'; x.shadowColor = BLUE; x.shadowBlur = 12;
        x.beginPath(); x.arc(c.x, c.y, r, a0, a1, !cw); x.stroke();
        const e = { x: c.x + Math.cos(a1) * r, y: c.y + Math.sin(a1) * r }, dir = cw ? 1 : -1, tg = { x: -Math.sin(a1) * dir, y: Math.cos(a1) * dir };
        x.fillStyle = BLUE; x.beginPath(); x.moveTo(e.x + tg.x * 16, e.y + tg.y * 16); x.lineTo(e.x - tg.y * 9, e.y + tg.x * 9); x.lineTo(e.x + tg.y * 9, e.y - tg.x * 9); x.closePath(); x.fill(); x.restore();
      };
      cm(P({ x: b23, y: yB }), true); cm(P({ x: b25, y: yB }), false);
    }
  },

  // ---------- clinic QA -----------------------------------------------------------------------------------------------
  qaClinic(dt = 0.1) {
    const rep = { frames: 0, wire_in_teeth: 0, wire_in_appliances: 0, wire_in_gingiva_bone: 0, teeth_overlap: [], loop_margin_min_mm: 1e9, arms_y_max_mm: 0, first: [] };
    const app = []; this.clinic.traverse((m) => { if (m.isMesh && /bracket|tube|ligature/.test(m.name)) app.push(m); });
    const pairs = [[22, 23], [23, 25], [25, 26]], a = this.sec.a, sMark = this.O.S.F, sEnd = this.O.S.loopEnd;
    for (let t = SC.clinic[0]; t <= SC.clinic[1] + 1e-6; t += dt) {
      this.poseClinic(t); rep.frames++;
      const probes = this.cwire.probes(0.85, 1), cnt = (ms) => penetrations(probes, ms.map((m) => worldTris(m)));
      const pt = cnt(this.FDI.map((n) => this.teeth[n].mesh)), pa = cnt(app), pg = cnt([this.ging, this.bone]);
      rep.wire_in_teeth += pt.count; rep.wire_in_appliances += pa.count; rep.wire_in_gingiva_bone += pg.count;
      for (const [k, r] of [['teeth', pt], ['appl', pa], ['gum', pg]]) if (r.count && rep.first.length < 6) rep.first.push({ t: +t.toFixed(2), k, ...r.first[0] });
      // loop (arm level, y < bracket half height + a) vs bracket edges of 23 / 25
      const e23 = this.teeth[23].grp.position.x + this.bw / 2, e25 = this.teeth[25].grp.position.x - this.bw / 2;
      let lo = 1e9, hi = -1e9; for (let s = sMark; s <= sEnd; s += 0.02) { const q = this.cI.at(s); if (q.y < this.br[23].h / 2 + a) { lo = Math.min(lo, q.x + this.cX - a); hi = Math.max(hi, q.x + this.cX + a); } }
      rep.loop_margin_min_mm = Math.min(rep.loop_margin_min_mm, lo - e23, e25 - hi);
      rep.arms_y_max_mm = Math.max(rep.arms_y_max_mm, Math.abs(this.cI.at(sMark - 0.01).y), Math.abs(this.cI.at(sEnd + 0.01).y), Math.abs(this.cI.at(this.O.L).y));
    }
    // teeth vs teeth at the start and at the end of the closure (vertices of one inside the other)
    for (const t of [SC.clinic[0], CLIN.close[0], CLIN.close[1], SC.clinic[1]]) {
      this.poseClinic(t);
      for (const [i, j] of pairs) {
        const A = this.teeth[i].mesh, B = worldTris(this.teeth[j].mesh), p = A.geometry.attributes.position; A.updateWorldMatrix(true, false); let c = 0; const v = new THREE.Vector3();
        for (let q = 0; q < p.count; q += 3) { v.fromBufferAttribute(p, q).applyMatrix4(A.matrixWorld); if (inside(B, v)) c++; }
        rep.teeth_overlap.push({ t: +t.toFixed(2), pair: `${i}-${j}`, vertices_inside: c });
      }
    }
    const xs = (t) => { this.poseClinic(t); const g = (n) => this.teeth[n].grp.position.x; return { space_23_25_mm: +((g(25) + this.bbMin25()) - (g(23) + this.bbMax23())).toFixed(3) }; };
    rep.space_start = xs(SC.clinic[0]); rep.space_end = xs(SC.clinic[1]);
    rep.activation = { mm: this.spec.clinic.activation_mm, d1_deg: +(this.act.d1s / D2R).toFixed(2), table_y_err_max_mm: +Math.max(...this.act.tab.map((q) => Math.abs(q.y))).toFixed(4) };
    rep.slot = { slot_in: this.spec.clinic.slot_in, wire_in: this.sec.inch, height_play_mm: +((this.spec.clinic.slot_in[0] - this.sec.inch[0]) * 25.4).toFixed(4), depth_play_mm: +((this.spec.clinic.slot_in[1] - this.sec.inch[1]) * 25.4).toFixed(4) };
    rep.loop_margin_min_mm = +rep.loop_margin_min_mm.toFixed(3); rep.arms_y_max_mm = +rep.arms_y_max_mm.toFixed(4);
    return rep;
  },
};
