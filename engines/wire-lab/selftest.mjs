// node engines/wire-lab/selftest.mjs <tloop.json>  — geometry self-test of the T-loop design (no rendering).
import fs from 'fs';
import { program, stateAt, placed, samples, selfClearance, section } from './wire.js';
import { buildTLoop, arcsFor, finalTheta, solveInstalled, loaded } from './designs/tloop.js';
const spec = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const T = buildTLoop(spec); const D = 180 / Math.PI; const out = { checks: [] };
const ok = (name, pass, value) => { out.checks.push({ name, pass, value }); console.log(pass ? 'PASS' : 'FAIL', name, JSON.stringify(value)); };
const sec = section(spec.wire.section);
// formed shape without preactivation, anterior arm along world -x from x=+armAnt-... : anchor anterior end at origin heading PI
const P0 = program(T.L, arcsFor(T, finalTheta(T, false)));
const w0 = placed(P0, 0, { x: 0, y: 0, h: Math.PI });
const A = w0(T.F[0].s0), Pp = w0(T.F[5].s0 + T.spec.rc * Math.PI / 2);
const legA = w0((T.legA[0] + T.legA[1]) / 2), legP = w0((T.legP[0] + T.legP[1]) / 2);
const topY = w0((T.top[0] + T.top[1]) / 2).y, barY = w0((T.barA[0] + T.barA[1]) / 2).y;
ok('arms collinear without preactivation (heading change 0)', Math.abs(((w0(T.L).h - Math.PI) * D)) < 1e-6, (w0(T.L).h - Math.PI) * D);
ok('arms at the same height', Math.abs(w0(T.L).y) < 1e-6, w0(T.L).y);
ok('total height = spec.height (top bar centreline above arm)', Math.abs(topY - spec.height) < 1e-6, topY);
ok('lower bar at height - barGap', Math.abs(barY - (spec.height - spec.barGap)) < 1e-6, barY);
ok('leg centreline spacing = legGap', Math.abs((legA.x - legP.x) - spec.legGap) < 1e-6, legA.x - legP.x);
const xs = samples(w0, T.sLoopStart, T.sLoopEnd, 0.02).map((p) => p.x);
ok('T-bar overall width (centreline) = width', Math.abs((Math.max(...xs) - Math.min(...xs)) - spec.width) < 0.01, Math.max(...xs) - Math.min(...xs));
const clear0 = selfClearance(samples(w0, 0, T.sCut, 0.05), 1.2);
ok('formed loop: no self-intersection (centreline gap > wire thickness)', clear0.d > 2 * sec.a - 1e-6, clear0);
// preactivated (free) shape
const P1 = program(T.L, arcsFor(T, finalTheta(T, true)));
const w1 = placed(P1, 0, { x: 0, y: 0, h: Math.PI });
ok('preactivation: angle between arms (deg)', true, (w1(T.sCut).h - Math.PI) * D);
const clear1 = selfClearance(samples(w1, 0, T.sCut, 0.05), 1.2);
ok('preactivated loop: no self-intersection', clear1.d > 2 * sec.a, clear1);
// installed: anterior bracket centre at world x=0 heading PI; posterior tube centre at x=-ibd
const sA = spec.armAnt - (spec.ibd / 2 - spec.legGap / 2 - spec.rc), sPt = T.sLoopEnd + (spec.ibd / 2 - spec.legGap / 2 - spec.rc);
for (const act of [0, 1, 2, 3, spec.activation_mm]) {
  const r = solveInstalled(T, sA, { x: 0, y: 0, h: Math.PI }, sPt - act, { x: -spec.ibd, y: 0, h: Math.PI });
  const w = placed(r.P, sA, { x: 0, y: 0, h: Math.PI });
  const gap = w((T.legA[0])).x - w(T.legP[1]).x;
  const cl = selfClearance(samples(w, 0, T.sCut, 0.05), 1.2);
  ok(`installed, activation ${act} mm: solved (residual)`, Math.hypot(...r.res) < 1e-5 && cl.d > 2 * sec.a, { e: Object.fromEntries(Object.entries(r.e).map(([k, v]) => [k, +v.toFixed(4)])), legBaseGap: +gap.toFixed(3), clearance: +cl.d.toFixed(3) });
}
fs.mkdirSync('outputs/wire-lab', { recursive: true }); fs.writeFileSync('outputs/wire-lab/selftest.json', JSON.stringify(out, null, 1));
process.exit(out.checks.every((c) => c.pass) ? 0 : 1);
