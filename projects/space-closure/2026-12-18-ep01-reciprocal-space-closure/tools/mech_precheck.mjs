// Mechanics precheck V2 (STATICS, planar elastica, EI = 1): the same makeMech as the film. Prints JSON.
// V2 design: alpha = canine bracket main slot (clamp = bracket width), beta = molar AUXILIARY tube (clamp = tube length),
// beta dyB mm gingival of alpha. The loop is centred between the clamp EXITS (distal bracket edge / mesial tube entrance).
// usage: node --import ./tools/node_paths.mjs tools/mech_precheck.mjs [ibd] [dyB] [tlA] [tlB]
import fs from 'node:fs';
import { buildTLoop } from '/engines/wire-lab/designs/tloop.js';
import { makeMech, stepArcs } from '/projects/space-closure/2026-12-18-ep01-reciprocal-space-closure/src/mech.js';
const spec = JSON.parse(fs.readFileSync(new URL('../assets/tloop.json', import.meta.url)));
const [ibdA, dyA, tlAA, tlBA] = process.argv.slice(2).map(Number);
spec.ibd = ibdA || spec.ibd; const dyB = isNaN(dyA) ? 0 : dyA, tlA = tlAA || 3.2, tlB = tlBA || spec.tubeLen;
const T = buildTLoop(spec), act = spec.activation_mm, ibd = spec.ibd;
const STEP = process.env.NOSTEP ? 0 : 1, STEP_FROM_TUBE = 2.5;   // step centre 2.5 mm mesial of the tube entrance (activated)
let M = makeMech(T, spec, { xA: 0, y0: 0, tubeLenA: tlA, tubeLenB: tlB, dyB });
function withStep(target) {   // two passes: place the step from the activated state of the plain loop
  if (!STEP || !dyB) return M;
  const c = M.centredNeutral(target), sbF = c.sol.sbC - act, sc = sbF - tlB / 2 - STEP_FROM_TUBE;
  return makeMech(T, spec, { xA: 0, y0: 0, tubeLenA: tlA, tubeLenB: tlB, dyB, extraArcs: stepArcs(sc, dyB) });
}
const r = (s) => ({ Fx_a: s.alpha.Fx, Fy_a: s.alpha.Fy, M_a: s.alpha.M, Fx_b: s.beta.Fx, Fy_b: s.beta.Fy, M_b: s.beta.M,
  MF_a: Math.abs(s.alpha.M / s.alpha.Fx), MF_b: Math.abs(s.beta.M / s.beta.Fx), Ma_over_Mb: Math.abs(s.alpha.M / s.beta.M),
  FyFx: s.alpha.Fy / Math.abs(s.alpha.Fx), sumF: s.sumF, sumM: s.sumM, res: s.residual });
const mid = (-tlA / 2 - ibd + tlB / 2) / 2;   // midpoint between the clamp exits (mech x)
const out = { step: STEP, ibd, dyB, tlA, tlB, act, L: T.L, exitMid: mid };
function run(shift) {
  const M = withStep(mid + act / 2 + shift);
  const c = M.centredNeutral(mid + act / 2 + shift), sa = c.sa, N = c.sol;
  const o = { shift, sa, neutral: r(N), loopMidNeutral: M.shape(N)(T.mid).x };
  let g = [0, N.u[0], N.u[1]], s; for (let i = 1; i <= 40; i++) { s = M.solve({ sa, sb: N.sbC - act * i / 40, guess: g }); g = s.u; }
  o.activated = r(s); o.loopMidAct = M.shape(s)(T.mid).x;
  o.deact = []; let g2 = s.u;
  for (let k = 1; k <= 8; k++) { const c2 = act * k / 8, pa = { x: -c2 / 2, y: 0, h: Math.PI }, pb = { x: -ibd + c2 / 2, y: dyB, h: Math.PI };
    const q = M.solve({ sa, sb: N.sbC - act, pa, pb, guess: g2 }); g2 = q.u; o.deact.push({ closed: c2, Frel: q.alpha.Fx / s.alpha.Fx, ...r(q) }); }
  return o;
}
out.centred = run(0); out.anterior2 = run(2.0); out.posterior2 = run(-2.0);
console.log(JSON.stringify(out, (k, v) => typeof v === 'number' ? +v.toPrecision(4) : v, 1));
