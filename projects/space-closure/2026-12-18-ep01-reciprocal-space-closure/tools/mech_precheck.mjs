// Mechanics precheck (STATICS, planar elastica, EI = 1): the same makeMech as the film. Prints JSON.
// usage: node --import ./tools/node_paths.mjs tools/mech_precheck.mjs [ibd]
import fs from 'node:fs';
import { buildTLoop } from '/engines/wire-lab/designs/tloop.js';
import { makeMech } from '/projects/space-closure/2026-12-18-ep01-reciprocal-space-closure/src/mech.js';
const spec = JSON.parse(fs.readFileSync(new URL('../assets/tloop.json', import.meta.url)));
spec.ibd = +(process.argv[2] || spec.ibd);
const T = buildTLoop(spec), act = spec.activation_mm, ibd = spec.ibd;
const M = makeMech(T, spec, { xA: 0, y0: 0, tubeLen: spec.tubeLen });
const r = (s) => ({ Fx_a: s.alpha.Fx, Fy_a: s.alpha.Fy, M_a: s.alpha.M, Fx_b: s.beta.Fx, Fy_b: s.beta.Fy, M_b: s.beta.M,
  MF_a: Math.abs(s.alpha.M / s.alpha.Fx), MF_b: Math.abs(s.beta.M / s.beta.Fx), Ma_over_Mb: Math.abs(s.alpha.M / s.beta.M),
  FyFx: s.alpha.Fy / Math.abs(s.alpha.Fx), sumF: s.sumF, sumM: s.sumM, res: s.residual });
const out = { ibd, act, L: T.L };
function run(shift) {   // shift = loop-centre offset toward the anterior (+) in the ACTIVATED state, mm
  const c = M.centredNeutral(-ibd / 2 + act / 2 + shift), sa = c.sa, N = c.sol;
  const o = { shift, neutral: r(N), loopMidNeutral: M.shape(N)(T.mid).x };
  let g = [0, N.u[0], N.u[1]], s; for (let i = 1; i <= 40; i++) { s = M.solve({ sa, sb: N.sbC - act * i / 40, guess: g }); g = s.u; }
  o.activated = r(s); o.loopMidAct = M.shape(s)(T.mid).x;
  // deactivation by reciprocal closure: anterior tube moves distally cA, posterior tube mesially cB (cA = cB, illustrative)
  o.deact = []; let g2 = s.u;
  for (let k = 1; k <= 8; k++) { const c2 = act * k / 8, pa = { x: -c2 / 2, y: 0, h: Math.PI }, pb = { x: -ibd + c2 / 2, y: 0, h: Math.PI };
    const q = M.solve({ sa, sb: N.sbC - act, pa, pb, guess: g2 }); g2 = q.u; o.deact.push({ closed: c2, Frel: q.alpha.Fx / s.alpha.Fx, ...r(q) }); }
  return o;
}
out.centred = run(0); out.anterior2 = run(2.0); out.posterior2 = run(-2.0);
console.log(JSON.stringify(out, (k, v) => typeof v === 'number' ? +v.toPrecision(4) : v, 1));
