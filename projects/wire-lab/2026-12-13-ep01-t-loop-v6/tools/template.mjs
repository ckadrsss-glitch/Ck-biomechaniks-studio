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
const lab = ['arm 1', 'leg 1', 'lower bar 1', 'upper bar', 'lower bar 2', 'leg 2', 'arm 2'];
const yArm = F0(0).y, mid = F0(T.mid);
const pts = samples(F0, 0, T.L, 0.02), loopPts = pts.filter((p) => p.s >= T.sLoopStart && p.s <= T.sLoopEnd);
const xs = loopPts.map((p) => p.x), ys = loopPts.map((p) => p.y);
let sym = 0; for (const p of loopPts) { const mx = 2 * mid.x - p.x; let best = Infinity; for (const q of loopPts) best = Math.min(best, Math.hypot(q.x - mx, q.y - p.y)); sym = Math.max(sym, best); }
const legLen = (L) => Math.hypot(F0(L[1]).x - F0(L[0]).x, F0(L[1]).y - F0(L[0]).y);
const check = {
  source: 'assets/tloop.json (centreline, before preactivation)',
  leg1_mm: r3(legLen(T.legA)), leg2_mm: r3(legLen(T.legP)),
  height_mm: r3(Math.max(...ys) - yArm), width_mm: r3(Math.max(...xs) - Math.min(...xs)),
  upper_bar_straight_mm: r3(T.top[1] - T.top[0]), lower_bar_straight_mm: r3(T.barA[1] - T.barA[0]),
  mirror_symmetry_max_dev_mm: r3(sym), wire_length_mm: r3(T.L), loop_centreline_mm: r3(T.sLoopEnd - T.sLoopStart),
  segments: straight.map((s, i) => ({ part: lab[i], straight_mm: r3(s.len) })),
  arcs: seg.filter((s) => s.kind === 'arc').map((s) => ({ bend: s.id, R_mm: s.R, angle_deg: +(s.angle * 180 / Math.PI).toFixed(1), arc_mm: r3(s.len) })),
};
check.pass = Math.abs(check.leg1_mm - 5) < 1e-3 && Math.abs(check.leg2_mm - 5) < 1e-3 && Math.abs(check.height_mm - spec.height) < 1e-3
  && Math.abs(check.width_mm - spec.width) < 0.01 && check.mirror_symmetry_max_dev_mm < 0.03;
fs.mkdirSync(path.join(EP, 'docs/qa'), { recursive: true });
fs.writeFileSync(path.join(EP, 'docs/qa/geometry_check.json'), JSON.stringify(check, null, 1));

// ---- SVG template (mm) ----------------------------------------------------------------------------------------------
const X0 = Math.min(...pts.map((p) => p.x)) - 4, X1 = Math.max(...pts.map((p) => p.x)) + 4, Y0 = yArm - 14, Y1 = Math.max(...ys) + 6;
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
${dim(L1[0].x - 1.4, L1[0].y, L1[1].x - 1.4, L1[1].y, '5.0', -1.0, 0.3)}${dim(L2[0].x + 1.4, L2[0].y, L2[1].x + 1.4, L2[1].y, '5.0', 1.0, 0.3)}
${dim(xl, yt + 1.6, xr, yt + 1.6, '10.0', 0, -0.4)}${dim(xr + 2.6, yArm, xr + 2.6, yt, '7.0', 1.2, 0.3)}
${dim(F0(T.top[0]).x, yt - 2.2, F0(T.top[1]).x, yt - 2.2, '8.8 straight', 0, -0.4)}
${dim(F0(0).x, yArm - 2, F0(T.F[0].s0).x, yArm - 2, '14.0', 0, 1.2)}${dim(F0(T.F[5].s0 + T.F[5].R * Math.PI / 2).x, yArm - 2, F0(T.L).x, yArm - 2, '14.0', 0, 1.2)}
${marks}
<text x="1" y="${(Hm - 1.2).toFixed(2)}" font-size="0.85" font-family="Inter, Arial" fill="#3a4250">CK WIRE LAB · symmetric T-loop (demonstration modification) · TMA 0.017×0.025 · centreline mm · grid 1 mm · print 100 % · dashed = after preactivation 4×10° (de Castro 2015)</text>
</svg>`;
fs.writeFileSync(path.join(EP, 'docs/TEMPLATE_1to1.svg'), svg);

// ---- fabrication table ----------------------------------------------------------------------------------------------
const G = Object.fromEntries((spec.holdEnd || []).map((k) => [k, true]));
const meta = {
  F1: ['arm 1 = 14.0 from wire end A (10.8 to the attachment + 3.2)', 'arm 1 held, step-5 edge on the mark', '90° toward the loop side (leg 1 up)', 'arm 1 + leg 1 started'],
  F2: ['leg 1 = 5.0 (step 5 is the gauge)', 'leg 1 in step 5, corner 01 against the step end', '90° outward (lower bar 1 toward end A)', 'leg 1 = 5.0 mm'],
  F3: ['lower bar 1 = 3.7 (= 5.0 − 0.6 − 0.3 − 0.4)', 'lower bar 1 against the pyramidal beak, round beak at the mark', '180° up and back (first apical end)', 'first rounding of the T-bar'],
  F4: ['upper bar = 8.8 (= 10.0 − 2 × 0.6)', 'upper bar against the pyramidal beak, round beak at the mark', '180° down and back (second apical end); the free end passes OVER the formed half', 'top of the T complete (upper bar + both ends)'],
  F5: ['lower bar 2 = 3.7 (same as BEND 03)', 'lower bar 2 held in the SLIM 3 mm step (fits between lower bar 2 and the upper bar, 0.77 mm), edge on the mark; inner jaw still, outer jaw opens', '90° down (leg 2); the free end is still lifted over the loop and settles next to leg 1', 'leg 2 started, legs abut (0.17 mm)'],
  F6: ['5.6 along the free end from corner 05 (leg 5.0 + 0.6 arc)', 'FREE END held in step 5 (leg 2 cannot be gripped, leg 1 is 0.17 mm away), edge on the mark; the plier turns with the end', '90° outward (arm 2)', 'symmetric T-loop, arms on one line'],
};
const tool = (b) => (b.tool === 'nance' ? 'Nance loop-forming plier' : b.tool === 'bird' ? '139 bird beak (round beak)' : b.tool);
let md = `# FABRICATION TABLE — WIRE LAB EP01 V6 (symmetric T-loop, demonstration modification)

Generated by \`tools/template.mjs\` from \`assets/tloop.json\` (same geometry as the film). All lengths along the wire
**centreline** (mm). Wire: TMA 0.017 × 0.025″ (0.43 × 0.64 mm), bent edgewise (0.43 mm in the plane of the loop).
Start with a straight piece of **${r1(T.L)} mm** (${straight.map((s) => r1(s.len)).join(' + ')} straight + ${seg.filter((s) => s.kind === 'arc').map((s) => s.len.toFixed(2)).join(' + ')} arcs).

| Order | Bend | Tool | Step | Straight length measured before the bend | Grip | Angle / direction | Centreline radius | Shape after |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
`;
OPS.filter((o) => T.F.find((b) => b.id === o.id)).forEach((o, i) => {
  const b = T.F.find((x) => x.id === o.id), m = meta[o.id];
  md += `| BEND 0${i + 1} | ${o.id} | ${tool(b)} | ${b.tool === 'nance' ? (o.id === 'F5' ? 'step 3 mm (slim tip, DESIGN thickness 0.6)' : 'step 5 mm' + (o.id === 'F2' ? ' (gauge)' : ' (edge only)')) : 'round beak Ø ' + (2 * (b.R - a)).toFixed(2) + ' mm'} | ${m[0]} | ${m[1]}${G[o.id] ? ' — **hold after the bend**' : ''} | ${m[2]} | ${b.R} (inner ${(b.R - a).toFixed(2)}) | ${m[3]} |\n`;
});
md += `
## Geometry check (measured on the sampled centreline: \`docs/qa/geometry_check.json\`)
legs ${check.leg1_mm} / ${check.leg2_mm} mm · height ${check.height_mm} mm · apical width ${check.width_mm} mm · upper bar straight ${check.upper_bar_straight_mm} mm ·
lower bars ${check.lower_bar_straight_mm} mm · mirror symmetry max deviation ${check.mirror_symmetry_max_dev_mm} mm · **${check.pass ? 'PASS' : 'FAIL'}**

## Straight length vs width vs centreline length
- Apical width 10.0 mm (centreline over both 180° ends) = upper bar straight 8.8 + 2 × R180 (0.6).
- Upper bar wire = 8.8 mm straight, but the T-bar consumes 8.8 + 2 × 3.7 + 2 × 1.885 (180° arcs) = ${r3(8.8 + 7.4 + 2 * 0.6 * Math.PI)} mm of wire.
- Height 7.0 = 0.4 (corner) + 5.0 (leg) + 0.4 (corner) + 1.2 (180° end, centreline diameter).
- Whole loop = ${check.loop_centreline_mm} mm of wire between the two arm corners; each 90° corner uses ${(0.4 * Math.PI / 2).toFixed(3)} mm, each 180° end ${(0.6 * Math.PI).toFixed(3)} mm.

## Why this order and what it costs (V4, author correction C3: one continuous wire, from one end)
The wire is bent strictly from end A to end B: F1 → F2 → F3 → F4 → F5 → F6, without turning to the other end.
In one plane this is impossible: during BEND 04 the straight remainder sweeps through leg 1 / corner 02, and after
BEND 04 it lies on the line of lower bar 1 (both lower bars are collinear in the finished T). The only way through is
**out of the plane**: from the start of BEND 04 until BEND 05 is complete the free end is lifted ${spec.lift?.h ?? 0.8} mm (wire
thickness 0.635 + clearance) and passes over the formed half, then it settles into the plane next to leg 1. ILLUSTRATIVE:
the real wire may need flattening on the template afterwards. QA: wire against itself in 3D, minimum gap ≥ 0.12 mm.
Two further consequences: BEND 05 needs a slim plier tip (the jaw must fit between lower bar 2 and the upper bar,
0.77 mm), and BEND 06 is made by holding the free end (leg 2 lies 0.17 mm from leg 1 and cannot be gripped).

## Preactivation by curvature (V6; after fabrication and the template check)
Ten plastic steps, from end α to end β; each corner next to an arm is closed before that arm is curved.
| Step | Where | Tool | Grip / surface | Direction · angle | Result |
| --- | --- | --- | --- | --- | --- |
| 1 (P3) | corner 01 (leg α base) | Nance, step 5 | arm α in the jaws, leg side formed | close the corner · 8° | arm α turns 8° gingivally |
| 2 (P1) | arm α, outer increment | 139 bird beak, round beak inside the arc | 2.25 mm of arm per increment | gentle curve · 4.5° | arm α curved |
| 3 (P2) | arm α, inner increment (to corner 01) | 139 bird beak | as step 2 | gentle curve · 4.5° | arm α: 9° over 4.5 mm (R ≈ 28.6 mm) |
| 4 (P4) | corner 02 (leg α top) | Nance, slim step 3 between the bars | bar held, inner jaw still | close the corner · 6.5° | leg α tilted |
| 5 (P5) | ear 03 (α end of the T-bar) | 139 bird beak, round beak inside the ear | return segment held, plier turns with it | open the 180° end · 21.5° | ear 03 opened |
| 6 (P6) | ear 04 (β end) | 139 bird beak | mirror of step 5 | open · 21.5° | ear 04 opened |
| 7 (P7) | corner 05 (leg β top) | Nance, slim step 3 | inner jaw still | close · 6.5° | leg β tilted |
| 8 (P8) | corner 06 (leg β base) | Nance, step 5 | arm β held, plier turns with it | close · 8° | arm β turns 8° |
| 9–10 (P9, P10) | arm β, two increments | 139 bird beak | 2.25 mm per increment | gentle curve · 2 × 4.5° | arm β: 9° over 4.5 mm |

Total per side 45°, end to end 90°. **Distribution** after the curvature-preactivated loop of Kuhlberg & Burstone 1997
as drawn in Viecilli & Freitas 2018, Fig 2 (digitised from the printed figure, symmetrised; model vs figure RMS 0.27 mm,
max 0.56 mm). It is NOT Burstone's 1982 template, which was not accessible. Splitting the arm curvature into increments
of 4.5° is an ILLUSTRATIVE technique (± 3° reading accuracy of a printed figure). Plastic preactivation shapes the free
spring; the elastic activation happens only after insertion.

## Plier-wire QA (film, every 0.05 s)
0 wire-in-beak penetrations in fabrication and preactivation (535 frames); 0 wire–wire contacts in 3D; corner 01 at the
5 mm step end at BEND 02 (x' = −5.000 mm); fabricated loop vs template max deviation 0 mm; clinic: 0 wire-in-solid
contacts, wire inside the 16 and 13 auxiliary tubes in every frame. Report: \`docs/qa/qa_geometry_v6.json\`.
`;
fs.writeFileSync(path.join(EP, 'docs/FABRICATION_TABLE.md'), md);
console.log(JSON.stringify({ ...check, segments: undefined, arcs: undefined }));
