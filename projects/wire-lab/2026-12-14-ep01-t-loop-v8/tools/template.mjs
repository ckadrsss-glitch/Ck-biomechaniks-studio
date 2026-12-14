// node projects/wire-lab/<ep>/tools/template.mjs
// From assets/tloop.json (the same geometry the film uses):
//   docs/TEMPLATE_1to1.svg      — scale template with a millimetre grid (print at 100 %: 1 SVG unit = 1 mm)
//   docs/FABRICATION_TABLE.md   — every operation: tool, step, straight length, grip, angle / direction, radius, result
//   docs/qa/geometry_check.json — measured from the sampled centreline: legs, height, width, top bar, symmetry, lengths
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
import { program, placed, samples } from '../../../../engines/wire-lab/wire.js';
import { buildTLoop, arcsFor, finalTheta, segments } from '../../../../engines/wire-lab/designs/tloop.js';
import { OPS } from '../src/timeline.js';

const EP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const spec = JSON.parse(fs.readFileSync(path.join(EP, 'assets/tloop.json'), 'utf8'));
const T = buildTLoop(spec), a = 0.017 * 25.4 / 2;
const f0 = placed(program(T.L, arcsFor(T, finalTheta(T, false))), 0, { x: 0, y: 0, h: 0 });   // fabricated, before preactivation
const fp = placed(program(T.L, arcsFor(T, finalTheta(T, true))), T.mid, f0(T.mid));          // preactivated, same T-bar
// program frame: the loop turns toward -y; the template shows it pointing up (y -> -y)
const up = (f) => (s) => { const q = f(s); return { x: q.x, y: -q.y }; };
const F0 = up(f0), FP = up(fp);
const r3 = (v) => +v.toFixed(3), r1 = (v) => v.toFixed(1);

// ---- measured checks on the sampled centreline -------------------------------------------------------------------
const seg = segments(T), straight = seg.filter((s) => s.kind === 'straight');
const lab = ['arm A (posterior, 26 auxiliary tube)', 'leg 4', 'first horizontal', 'upper horizontal', 'second horizontal', 'leg 5', 'arm B (canine main slot)'];
const yArm = F0(0).y, yArmB = F0(T.L).y;
const pts = samples(F0, 0, T.L, 0.02), loopPts = pts.filter((p) => p.s >= T.sLoopStart && p.s <= T.sLoopEnd);
const xs = loopPts.map((p) => p.x), ys = loopPts.map((p) => p.y);
const legLen = (L) => Math.hypot(F0(L[1]).x - F0(L[0]).x, F0(L[1]).y - F0(L[0]).y);
const check = {
  source: 'assets/tloop.json (centreline, before preactivation)',
  leg_endA_mm: r3(legLen(T.legA)), leg_endB_mm: r3(legLen(T.legP)),
  height_endA_mm: r3(Math.max(...ys) - yArm), height_endB_mm: r3(Math.max(...ys) - yArmB), arm_height_difference_mm: r3(yArm - yArmB),
  width_mm: r3(Math.max(...xs) - Math.min(...xs)),
  upper_bar_straight_mm: r3(T.top[1] - T.top[0]), lower_bar_straight_mm: [r3(T.barA[1] - T.barA[0]), r3(T.barP[1] - T.barP[0])],
  wire_length_mm: r3(T.L), loop_centreline_mm: r3(T.sLoopEnd - T.sLoopStart),
  segments: straight.map((s, i) => ({ part: lab[i], straight_mm: r3(s.len) })),
  arcs: seg.filter((s) => s.kind === 'arc').map((s) => ({ bend: s.id, R_mm: s.R, angle_deg: +(s.angle * 180 / Math.PI).toFixed(1), arc_mm: r3(s.len) })),
};
check.pass = Math.abs(check.leg_endA_mm - spec.legAnt) < 1e-3 && Math.abs(check.leg_endB_mm - spec.legPost) < 1e-3 && Math.abs(check.height_endB_mm - spec.height) < 1e-3
  && check.lower_bar_straight_mm.every((v) => Math.abs(v - 5) < 1e-3) && Math.abs(check.arm_height_difference_mm - (spec.legPost - spec.legAnt)) < 1e-3;
fs.mkdirSync(path.join(EP, 'docs/qa'), { recursive: true });
fs.writeFileSync(path.join(EP, 'docs/qa/geometry_check.json'), JSON.stringify(check, null, 1));

// ---- SVG template (mm) ----------------------------------------------------------------------------------------------
const X0 = Math.min(...pts.map((p) => p.x)) - 6, X1 = Math.max(...pts.map((p) => p.x)) + 4, Y0 = yArm - 14, Y1 = Math.max(...ys) + 6;
const Wm = X1 - X0, Hm = Y1 - Y0, sx = (x) => (x - X0).toFixed(3), sy = (y) => (Y1 - y).toFixed(3);
const pl = (F, a0, a1) => samples(F, a0, a1, 0.05).map((p, i) => `${i ? 'L' : 'M'}${sx(p.x)},${sy(p.y)}`).join(' ');
let g = '';
for (let x = Math.ceil(X0); x <= X1; x++) g += `<line x1="${sx(x)}" y1="0" x2="${sx(x)}" y2="${Hm.toFixed(3)}" stroke="${x % 10 === 0 ? '#9db7d6' : x % 5 === 0 ? '#c9d8ea' : '#e6eef7'}" stroke-width="${x % 10 === 0 ? 0.08 : 0.04}"/>`;
for (let y = Math.ceil(Y0); y <= Y1; y++) g += `<line x1="0" y1="${sy(y)}" x2="${Wm.toFixed(3)}" y2="${sy(y)}" stroke="${y % 10 === 0 ? '#9db7d6' : y % 5 === 0 ? '#c9d8ea' : '#e6eef7'}" stroke-width="${y % 10 === 0 ? 0.08 : 0.04}"/>`;
const dim = (x1, y1, x2, y2, t, dx = 0, dy = 0) => `<g stroke="#2478C7" stroke-width="0.08" fill="#2478C7"><line x1="${sx(x1)}" y1="${sy(y1)}" x2="${sx(x2)}" y2="${sy(y2)}"/><circle cx="${sx(x1)}" cy="${sy(y1)}" r="0.15"/><circle cx="${sx(x2)}" cy="${sy(y2)}" r="0.15"/><text x="${(+sx((x1 + x2) / 2) + dx).toFixed(2)}" y="${(+sy((y1 + y2) / 2) + dy).toFixed(2)}" font-size="0.9" font-family="Inter, Arial" text-anchor="middle" stroke="none">${t}</text></g>`;
const L1 = [F0(T.legA[0]), F0(T.legA[1])], L2 = [F0(T.legP[0]), F0(T.legP[1])], xl = Math.min(...xs), xr = Math.max(...xs), yt = Math.max(...ys);
const marks = T.F.map((b) => { const p = F0(b.s0); return `<circle cx="${sx(p.x)}" cy="${sy(p.y)}" r="0.22" fill="none" stroke="#E56B52" stroke-width="0.06"/><text x="${(+sx(p.x) + 0.5).toFixed(2)}" y="${(+sy(p.y) - 0.4).toFixed(2)}" font-size="0.7" font-family="Inter, Arial" fill="#E56B52">${b.id}</text>`; }).join('');
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${Wm.toFixed(2)}mm" height="${Hm.toFixed(2)}mm" viewBox="0 0 ${Wm.toFixed(3)} ${Hm.toFixed(3)}">
<rect width="100%" height="100%" fill="#ffffff"/>${g}
<path d="${pl(FP, 0, T.L)}" fill="none" stroke="#9aa6b5" stroke-width="${(2 * a).toFixed(3)}" stroke-opacity="0.35" stroke-dasharray="0.6 0.4"/>
<path d="${pl(F0, 0, T.L)}" fill="none" stroke="#3a4250" stroke-width="${(2 * a).toFixed(3)}" stroke-linecap="butt"/>
<path d="${pl(F0, 0, T.L)}" fill="none" stroke="#ffffff" stroke-width="0.04"/>
${dim(L1[0].x - 1.4, L1[0].y, L1[1].x - 1.4, L1[1].y, r1(legLen(T.legA)), -1.0, 0.3)}${dim(L2[0].x + 1.4, L2[0].y, L2[1].x + 1.4, L2[1].y, r1(legLen(T.legP)), 1.0, 0.3)}
${dim(xl, yt + 1.6, xr, yt + 1.6, r1(xr - xl), 0, -0.4)}${dim(xr + 2.6, yArmB, xr + 2.6, yt, r1(yt - yArmB), 1.2, 0.3)}${dim(xl - 2.6, yArm, xl - 2.6, yt, r1(yt - yArm), -1.2, 0.3)}
${dim(F0(T.top[0]).x, yt - 2.2, F0(T.top[1]).x, yt - 2.2, r1(T.top[1] - T.top[0]) + ' straight', 0, -0.4)}
${dim(F0(0).x, yArm - 2, F0(T.F[0].s0).x, yArm - 2, r1(T.F[0].s0), 0, 1.2)}${dim(F0(T.F[5].s0 + T.F[5].R * Math.PI / 2).x, yArmB - 2, F0(T.L).x, yArmB - 2, r1(T.L - T.sLoopEnd), 0, 1.2)}
${marks}
<text x="1" y="${(Hm - 1.2).toFixed(2)}" font-size="0.85" font-family="Inter, Arial" fill="#3a4250">CK WIRE LAB EP01 V8 · T-loop by the hand protocol: legs 4 / 5 mm, horizontals = 5 mm Nance step (not a copy of the Burstone loop) · TMA 0.017×0.025 · centreline mm · grid 1 mm · print 100 % · dashed = after the one-step preactivation (curvature after Viecilli &amp; Freitas 2018 Fig 2)</text>
</svg>`;
fs.writeFileSync(path.join(EP, 'docs/TEMPLATE_1to1.svg'), svg);

// ---- fabrication table ----------------------------------------------------------------------------------------------
const G = Object.fromEntries((spec.holdEnd || []).map((k) => [k, true]));
const QA = JSON.parse(fs.readFileSync(path.join(EP, 'docs/qa/qa_geometry_v8.json'), 'utf8'));
const shown = Object.fromEntries(QA.bench.grips.map((g) => [g.op, g.shown_text]));
const end = (b) => b.s0 + b.R * Math.abs(b.angle), byId = Object.fromEntries(T.F.map((b) => [b.id, b]));
const meta = {
  S1: ['arm A (long reserve for the 26 tube)', 'arm in the 5 mm step, edge at the bend', 'leg 1 started'],
  S2: ['leg 1 = the 4 mm step (gauge)', 'leg in the 4 mm step, corner 01 against the step end', 'leg 1 = 4 mm'],
  S3a: ['first horizontal = the 5 mm step from leg 1', 'horizontal in the 5 mm step, corner 02 against the step end; small pre-bend = landmark', 'pre-bend at 5 mm'],
  S3b: ['—', 'round beak of the 139 at the pre-bend; the returning wire laid parallel to the first horizontal', 'first rounding 180°'],
  S4a: ['from the zone of leg 2 (0.77 mm clear of leg 1) a 5 mm step along the upper horizontal', 'upper horizontal in the 5 mm step; small pre-bend = landmark', 'pre-bend'],
  S4b: ['—', 'same part of the round beak as at STEP 03 (same radius); the free end passes OVER the formed half', 'second rounding 180°'],
  S5: ['second horizontal = the 5 mm step, leg 1 as the visual reference', 'horizontal in the 5 mm step under the upper horizontal; the jaw toward the loop stays still', 'leg 2 started, 0.77 mm clear of leg 1'],
  S6: ['leg 2 = the 5 mm step', 'leg 2 in the 5 mm step between the legs; the jaw toward leg 1 stays still', 'arm B; arms 1 mm apart in height'],
};
const tool = (o) => (o.tool === 'nance' ? `Nance, ${o.step} mm step` : 'Bird beak 139 (round beak)');
let md = `# FABRICATION TABLE — WIRE LAB EP01 V8 (author's hand protocol, Nance + Bird Beak 139)

Generated by \`tools/template.mjs\` from \`assets/tloop.json\` (same geometry as the film). Only two measures are used: the
**4 mm** and the **5 mm** step of the Nance. No fractional size is measured by hand. Wire: TMA 0.017 × 0.025″, bent
edgewise, one continuous piece from end A (posterior arm, 26 auxiliary tube) to end B (canine arm, main slot of 23).
The width and the upper horizontal are NOT prescribed: they follow from the sequence (values below are results of the
model with r90 0.4 / R180 0.6 mm centreline; the real loop depends on the beak spot of the 139).
Model straight piece: ${r1(T.L)} mm. Not a copy of the Burstone loop.

| Step | Text on screen | Measured with | Tool | Grip | Result |
| --- | --- | --- | --- | --- | --- |
`;
OPS.forEach((o) => { const m = meta[o.id]; md += `| STEP ${String(o.n).padStart(2, '0')}${o.kind === 'pre' ? ' a' : o.kind === 'bird' ? ' b' : ''} — ${o.name} | ${shown[o.id]} | ${m[0]} | ${tool(o)} | ${m[1]} | ${m[2]} |\n`; });
md += `
## Geometry check (sampled centreline: \`docs/qa/geometry_check.json\`)
leg 4 = ${check.leg_endA_mm} mm · leg 5 = ${check.leg_endB_mm} mm · height ${check.height_endA_mm} (leg-4 side) / ${check.height_endB_mm} (leg-5 side) mm ·
arm height difference ${check.arm_height_difference_mm} mm · apical width ${check.width_mm} mm · upper horizontal straight ${check.upper_bar_straight_mm} mm ·
lower horizontals ${check.lower_bar_straight_mm.join(' / ')} mm · **${check.pass ? 'PASS' : 'FAIL'}**

- Result, not a target: lower horizontals 5.0 (5 mm step) → width 13.2 = 2 × (5.0 + r90 0.4 + R180 0.6) + leg spacing 1.2 (0.77 mm clear). The width and the 12.0 mm upper horizontal are never measured by hand.
- Height leg-5 side 7.0 = 0.4 + 5.0 + 0.4 + 1.2; leg-4 side 6.0 = 0.4 + 4.0 + 0.4 + 1.2. The leg-4 arm lies **1.0 mm** gingival of the leg-5 arm.
- Fixation in the clinic model: leg-4 arm → 26 auxiliary tube; leg-5 arm → canine MAIN slot, placed 1.0 mm occlusal of the 26 auxiliary tube
  (model choice that matches the leg difference; 2.1 mm gingival of the posterior main-slot line).
- Arm A ${r1(T.F[0].s0)} mm is long enough to be threaded through the 26 tube before activation; after activation the excess is cut and the end cinched.
  Arm B ${r1(T.L - T.sLoopEnd)} mm reaches ${r1(QA.mech.ends.endB_beyond_slot_centre_mm)} mm past the centre of the canine slot.

## Order constraint (from V4, kept)
During the STEP 04 rounding until STEP 05 is complete the free end is lifted ${spec.lift?.h ?? 0.8} mm out of the plane and passes over the
formed half (ILLUSTRATIVE; the real wire may need flattening on the template).

## Preactivation (V8: one smooth plastic step, no angles on screen)
Shown as one plastic action to the documented preactivated shape of Viecilli & Freitas 2018, Fig 2 (curvature distribution after
Kuhlberg & Burstone 1997), used RAW per side (not symmetrised): leg-4 side = figure β, leg-5 side = figure α. Values (± 3°, digitised from a
printed figure; NOT shown on screen): ${T.pre.map((p) => `${p.corner ?? p.region} ${(p.angle * 180 / Math.PI).toFixed(1)}°`).join(' · ')}; total ${(T.preTotal * 180 / Math.PI).toFixed(1)}°.
Model vs figure (loop + 4.5 mm of each arm): RMS ${QA.mech.figure_fit.fig2_preactivated.rms_mm.toFixed(2)} mm, max ${QA.mech.figure_fit.fig2_preactivated.max_mm.toFixed(2)} mm.
Applying the figure's distribution to a 4 / 5 loop is an extrapolation; the 1982 template was not accessible.

## QA (film; \`docs/qa/qa_geometry_v8.json\`)
Bench: ${QA.bench.hits.length} wire-in-beak penetrations (Nance and Bird Beak) in ${QA.bench.frames} frames; ${QA.bench.self.hits.length} wire–wire contacts in 3D (minimum gap ${QA.bench.self.worst_gap_mm} mm);
measured segment ends exactly at the step end in every Nance step (${QA.bench.gauge.map((g) => g.op + ' ' + g.corner_end_x_mm).join(', ')} mm); fabricated loop vs template max deviation ${QA.template.max_dev_from_template_mm} mm.
Clinic (${QA.clinic.frames} frames, every 0.1 s): ${QA.clinic.hits.length} wire-in-solid contacts, ${QA.clinic.bone.length} wire-in-bone contacts; wire inside the 26 auxiliary tube
(max excess ${Math.max(...QA.clinic.tube.map((x) => x.excess_mm)).toFixed(3)} mm) and the canine main slot (max excess ${Math.max(...QA.clinic.slot.map((x) => x.excess_mm)).toFixed(3)} mm) in every frame after insertion;
canine never enters the posterior unit (${Math.max(...QA.clinic.teeth.map((x) => x.canine_in_posterior))} vertices); dynamometer inside teeth / brackets / bone: ${Math.max(...QA.clinic.gauge.map((x) => x.gauge_vertices_inside_solids + x.gauge_vertices_inside_bone))} vertices.
`;
fs.writeFileSync(path.join(EP, 'docs/FABRICATION_TABLE.md'), md);
console.log(JSON.stringify({ ...check, segments: undefined, arcs: undefined }));
