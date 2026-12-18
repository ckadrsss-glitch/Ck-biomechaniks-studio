// node projects/wire-lab/2026-12-18-ep02-cantilever-uprighting/tools/design.mjs
// From assets/cantilever.json (the same numbers the film uses):
//   docs/TEMPLATE_1to1.svg        scale template on a millimetre grid (print at 100 %: 1 SVG unit = 1 mm) + hook side view
//   docs/qa/dimensions.json       dimension table of THIS case (straight part, riser, bends, hook, total, blank, landmarks)
//   docs/qa/geometry_check.json   measured on the sampled centreline (not copied from the spec) + pass/fail per item
//   docs/qa/force_system.json     one-couple statics at contact, EI = 1 (signs, distances and ratios only)
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
import { buildCantilever, finalTheta, integrate, placeI, rod3, solveHook, loads, dimensionTable, sectionOf } from '../src/cantilever.js';

const EP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sp = JSON.parse(fs.readFileSync(path.join(EP, 'assets/cantilever.json'), 'utf8'));
const C = buildCantilever(sp), th = finalTheta(C), S = C.S, sec = sectionOf(sp.wire.section);
const I = integrate(C, th), at = placeI(I, 0, { x: 0, y: 0, h: 0 }), R3 = rod3(C, at, Math.PI);
const r3 = (v) => +v.toFixed(3), P = (s) => at(s), dist = (a, b) => Math.hypot(P(b).x - P(a).x, P(b).y - P(a).y);
const deg = (r) => r * 180 / Math.PI;

// ---- measured checks ------------------------------------------------------------------------------------------------
if (!(sp.design?.La > 0)) throw new Error('spec.design.La missing: run tools/qa.cjs (film designCase) first');
const hookPts = []; for (let s = S.b2; s <= S.tip0 + 1e-9; s += 0.01) hookPts.push(R3(s).p);
const hookDia = Math.max(...hookPts.map((p) => Math.hypot(p[0] - hookPts[0][0], p[1] - hookPts[0][1], p[2] - hookPts[0][2])));
const meas = {
  working_end_to_stop_bend_mm: dist(S.endA, S.b0), stop_drop_mm: dist(S.stop0, S.b0b), stop_bend_deg: Math.abs(deg(P(S.stop0 + 0.1).h - P(1).h)),
  arm_descent_deg: -deg(P(S.arm0 + 1).h - P(1).h), arm_mm: dist(S.arm0, S.b1), riser_mm: dist(S.riser0, S.b2), hook_centreline_diameter_mm: hookDia,
  riser_angle_to_arm_deg: Math.abs(deg(P(S.riser0 + 0.5).h - P(S.arm0 + 1).h)),
  hook_out_of_plane_mm: Math.min(...hookPts.map((p) => p[2])), wire_total_mm: C.L, blank_mm: C.Lblank,
};
const want = { working_end_to_stop_bend_mm: S.clamp + sp.design.exit, stop_drop_mm: sp.design.stop, stop_bend_deg: sp.design.stopDeg, arm_descent_deg: sp.design.alpha_deg, arm_mm: sp.design.La, riser_mm: sp.riser, hook_centreline_diameter_mm: 2 * sp.hookR, riser_angle_to_arm_deg: 90 };
const items = Object.entries(want).map(([k, v]) => ({ name: k, design: v, measured: r3(meas[k]), tol: k.endsWith('deg') ? 0.5 : 0.01, pass: Math.abs(meas[k] - v) <= (k.endsWith('deg') ? 0.5 : 0.01) }));
const slot = sp.tube_lumen_in, fits = (w) => w.inch[0] <= slot[0] && w.inch[1] <= slot[1];
const arch = sectionOf(sp.arch.section);
const check = {
  source: 'assets/cantilever.json -> src/cantilever.js (sampled centreline, ds 0.02 mm, after all bends)', case: sp.design.case,
  items, extra: Object.fromEntries(Object.entries(meas).map(([k, v]) => [k, r3(v)])),
  wire_fits_tube_lumen: { wire_in: sec.inch, lumen_in: slot, pass: fits(sec), play_in: [r3(slot[0] - sec.inch[0]), r3(slot[1] - sec.inch[1])] },
  arch_fits_bracket_slot: { wire_in: arch.inch, slot_in: sp.slot_in, pass: fits(arch), play_in: [r3(sp.slot_in[0] - arch.inch[0]), r3(sp.slot_in[1] - arch.inch[1])] },
  note: 'THIS CASE ONLY (demo dentition, Z-Anatomy teeth). Not universal: choose the attachment point, measure tube exit -> point along the tube axis, the vertical difference tube axis -> arch and the hook, then bend.',
};
check.pass = items.every((x) => x.pass) && check.wire_fits_tube_lumen.pass && check.arch_fits_bracket_slot.pass;

// ---- force system (installed, tube horizontal at the origin, hook target from the film's passive offset) -------------
const tube = { x: 0, y: 0, h: Math.PI };       // working end points distally from the tube centre: wire goes mesial
const passive = solveHook(C, { x: 0, y: 0, h: 0 }, -1e9);
const fsys = { units: 'EI = 1 (relative). Only signs, distances (mm) and ratios are meaningful; no force value is claimed.' };
{
  const dz = sp.design.case.passive_hook_below_arch_mm, t0 = { x: 0, y: 0, h: 0 }, free = solveHook(C, t0, -1e9), yTarget = free.yh + dz;   // film: passive hook apical of contact (this case)
  const sol = solveHook(C, t0, yTarget), L = loads(sol);
  Object.assign(fsys, {
    passive_hook_below_contact_mm: dz, contact: sol.contact,
    on_47: { force_direction: L.onTooth.Fy > 0 ? 'occlusal (EXTRUSIVE)' : 'apical', couple_at_tube: L.onTooth.M > 0 ? 'counter-clockwise in the film view = distal crown tip (UPRIGHTING)' : 'mesial crown tip' },
    on_anchor_unit: { force_direction: L.onArch.Fy < 0 ? 'apical (REACTIVE INTRUSIVE)' : 'occlusal' },
    equilibrium: { sum_Fy: r3(L.onTooth.Fy + L.onArch.Fy), note: 'the reactive force on the anchor unit equals the extrusive force on 47; the couple at the tube is balanced by the moment of this force pair, M = F x d' },
    d_mm: r3(L.d_mm), M_over_F_tube_mm: r3(L.MperF_tube_mm),
  });
}
void tube; void passive;

// ---- template SVG ---------------------------------------------------------------------------------------------------
const pts = []; for (let s = 0; s <= C.curl.s0 + 1e-9; s += 0.05) pts.push(P(s));
const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y), pad = 6;
const x0 = Math.floor(Math.min(...xs) - pad - 8), x1 = Math.ceil(Math.max(...xs) + pad), y0 = Math.floor(Math.min(...ys) - pad - 6), y1 = Math.ceil(Math.max(...ys) + pad + 2);
const Wd = Math.max(x1 - x0 + 16, 92), Hd = y1 - y0 + 16, X = (x) => x - x0, Y = (y) => y1 - y;
const w = 2 * sec.a;
let g = '';
for (let x = 0; x <= Wd; x++) g += `<line x1="${x}" y1="0" x2="${x}" y2="${Hd}" stroke="${x % 5 ? '#d8e2ee' : '#9fb3c8'}" stroke-width="${x % 5 ? 0.05 : 0.1}"/>`;
for (let y = 0; y <= Hd; y++) g += `<line x1="0" y1="${y}" x2="${Wd}" y2="${y}" stroke="${y % 5 ? '#d8e2ee' : '#9fb3c8'}" stroke-width="${y % 5 ? 0.05 : 0.1}"/>`;
const path_ = pts.map((p, i) => `${i ? 'L' : 'M'}${X(p.x).toFixed(3)},${Y(p.y).toFixed(3)}`).join('');
const dim = (a, b, off, label, vert = false) => {
  const A = P(a), B = P(b);
  if (!vert) { const yy = off < 0 ? Y(Math.max(A.y, B.y)) + off : Y(Math.min(A.y, B.y)) + off; return `<line x1="${X(A.x)}" y1="${yy}" x2="${X(B.x)}" y2="${yy}" stroke="#2478C7" stroke-width="0.15"/><line x1="${X(A.x)}" y1="${yy - 0.8}" x2="${X(A.x)}" y2="${yy + 0.8}" stroke="#2478C7" stroke-width="0.15"/><line x1="${X(B.x)}" y1="${yy - 0.8}" x2="${X(B.x)}" y2="${yy + 0.8}" stroke="#2478C7" stroke-width="0.15"/><text x="${(X(A.x) + X(B.x)) / 2}" y="${yy + 2.2}" font-size="1.4" text-anchor="middle" fill="#2478C7" font-family="Helvetica,Arial">${label}</text>`; }
  const xx = X(Math.max(A.x, B.x)) + off; return `<line x1="${xx}" y1="${Y(A.y)}" x2="${xx}" y2="${Y(B.y)}" stroke="#2478C7" stroke-width="0.15"/><text x="${xx + 0.8}" y="${(Y(A.y) + Y(B.y)) / 2 + 0.5}" font-size="1.4" fill="#2478C7" font-family="Helvetica,Arial">${label}</text>`;
};
// hook side view inset (centred on the riser end), real scale
const hx = X(P(S.b2).x) + 16, hy = Y(P(S.b2).y) - 2;
const tb = P(S.b2), tx = Math.cos(tb.h), ty = Math.sin(tb.h), q0 = hookPts[0];
const hp = `M${hx},${(hy + 2.5).toFixed(3)}` + hookPts.map((p) => `L${(hx - (p[2] - q0[2])).toFixed(3)},${(hy - ((p[0] - q0[0]) * tx + (p[1] - q0[1]) * ty)).toFixed(3)}`).join('');
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${Wd}mm" height="${Hd}mm" viewBox="0 0 ${Wd} ${Hd}">
<rect width="100%" height="100%" fill="#ffffff"/>${g}
<path d="${path_}" fill="none" stroke="#6f7884" stroke-width="${w.toFixed(3)}" stroke-linejoin="round"/>
<path d="${path_}" fill="none" stroke="#111" stroke-width="0.06"/>
${dim(S.endA, S.clamp, 3, `IN TUBE ${S.clamp} mm`)}
${dim(S.endA, S.b0, 6.5, `TO STOP BEND ${(S.clamp + sp.design.exit).toFixed(1)} mm`)}
${dim(S.arm0, S.b1, 10, `ARM ${sp.design.La.toFixed(1)} mm, ${sp.design.alpha_deg.toFixed(1)}° apical (this case)`)}
${dim(S.riser0, S.b2, 1.5, `RISER ${sp.riser} mm`, true)}
<path d="${hp}" fill="none" stroke="#6f7884" stroke-width="${(2 * sec.b).toFixed(3)}"/><path d="${hp}" fill="none" stroke="#111" stroke-width="0.06"/>
<text x="${hx - 2}" y="${hy - 2 * sp.hookR - 2}" font-size="1.2" fill="#111" font-family="Helvetica,Arial">HOOK, SIDE VIEW (from mesial): ⌀ ${2 * sp.hookR} mm centreline, curls LINGUAL</text>
<text x="1" y="${Hd - 9}" font-size="1.3" fill="#111" font-family="Helvetica,Arial">CK WIRE LAB EP02 · uprighting cantilever · ${sp.wire.material} ${sp.wire.section}″ · scale 1:1 (print at 100 %, check the 10 mm bar) · attachment ${sp.attachment}</text>
<text x="1" y="${Hd - 6.5}" font-size="1.2" fill="#111" font-family="Helvetica,Arial">x → mesial · y ↑ occlusal · STOP BEND ${sp.design.stopDeg}° apical + ${(sp.design.stopDeg - sp.design.alpha_deg).toFixed(1)}° back (Tweed) · B1 90° occlusal (Tweed) · B2 180° lingual hook (Bird Beak 139) · cut ${sp.tail} mm excess · total ${C.L.toFixed(1)} mm</text>
<text x="1" y="${Hd - 4.2}" font-size="1.2" fill="#E56B52" font-family="Helvetica,Arial">THIS DEMO CASE ONLY — not a template for patients. Measure the patient and bend to those values.</text>
<line x1="1" y1="${Hd - 1.5}" x2="11" y2="${Hd - 1.5}" stroke="#111" stroke-width="0.3"/><text x="12" y="${Hd - 1}" font-size="1.2" font-family="Helvetica,Arial">10 mm</text>
</svg>`;
fs.mkdirSync(path.join(EP, 'docs/qa'), { recursive: true });
fs.writeFileSync(path.join(EP, 'docs/TEMPLATE_1to1.svg'), svg);
fs.writeFileSync(path.join(EP, 'docs/qa/dimensions.json'), JSON.stringify(dimensionTable(sp, C), null, 1));
fs.writeFileSync(path.join(EP, 'docs/qa/geometry_check.json'), JSON.stringify(check, null, 1));
fs.writeFileSync(path.join(EP, 'docs/qa/force_system.json'), JSON.stringify(fsys, null, 1));
console.log(JSON.stringify({ pass: check.pass, items, tube: check.wire_fits_tube_lumen, arch: check.arch_fits_bracket_slot, fsys }, null, 1));
