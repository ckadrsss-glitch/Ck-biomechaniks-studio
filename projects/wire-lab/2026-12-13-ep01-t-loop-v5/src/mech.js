// CK WIRE LAB · EP01 V5 — mechanics of the installed T-loop (pure module: browser + Node, used by film.js and
// tools/mech_report.mjs, so the film and the validation report run the SAME numbers).
//
// Planar elastica (engines/wire-lab/elastica.js, EI = 1, no material constant). The wire is straight inside each
// attachment (tube length tubeLen): the elastic span starts at the exit of the alpha tube and ends at the entrance of
// the beta tube; both tubes are collinear (same height, slot axis along the line of the attachments).
// World (both scenes): x mesial (+), y gingival (+), alpha = anterior unit at x = xA, beta at xA - ibd; the wire runs
// from alpha toward beta with heading PI. Moments: + = counter-clockwise seen from buccal.
import { program } from '/engines/wire-lab/wire.js';
import { arcsFor, finalTheta } from '/engines/wire-lab/designs/tloop.js';
import { kappaOf, solveElastica, shapeOf } from '/engines/wire-lab/elastica.js';

export function makeMech(T, spec, { xA = 0, y0 = 0, tubeLen = 4 } = {}) {
  const ibd = spec.ibd, tl = tubeLen, half = tl / 2;
  const arcs = arcsFor(T, finalTheta(T, true)), kap = kappaOf(arcs), PF = program(T.L, arcs);
  const sp2 = ibd / 2 - spec.legGap / 2 - spec.rc;            // attachment centre -> loop corner (centred, before activation)
  const sA0 = spec.armAnt - sp2, sB0 = T.sLoopEnd + sp2;       // material points at the tube centres (fabricated geometry)
  const exitA = (P) => ({ x: P.x + Math.cos(P.h) * half, y: P.y + Math.sin(P.h) * half, h: P.h });   // P = tube centre pose
  const exitB = (P) => ({ x: P.x - Math.cos(P.h) * half, y: P.y - Math.sin(P.h) * half, h: P.h });
  const PA = { x: xA, y: y0, h: Math.PI }, PB = { x: xA - ibd, y: y0, h: Math.PI };
  const kapWith = (extra = []) => (extra.length ? kappaOf([...arcs, ...extra]) : kap);
  /** solve with clamp at the alpha exit: sa / sb = material points at the tube CENTRES; pa / pb = tube centre poses */
  function solve({ sa, sb, pa = PA, pb = PB, mode = 'fixed', guess, k = kap }) {
    const sol = solveElastica({ kap: k, sA: sa + half, poseA: exitA(pa), poseB: exitB(pb), sB: sb - half, mode, guess });
    sol.sbC = sol.sB + half; sol.saC = sa; sol.pa = pa; sol.pb = pb;
    // loads on the teeth, moments about each TUBE CENTRE (force acts through the tube line)
    const ea = exitA(pa), eb = exitB(pb), cr = (ux, uy, vx, vy) => ux * vy - uy * vx;
    sol.alpha = { Fx: sol.onAlpha.Fx, Fy: sol.onAlpha.Fy, M: sol.onAlpha.M + cr(ea.x - pa.x, ea.y - pa.y, sol.onAlpha.Fx, sol.onAlpha.Fy) };
    sol.beta = { Fx: sol.onBeta.Fx, Fy: sol.onBeta.Fy, M: sol.onBeta.M + cr(eb.x - pb.x, eb.y - pb.y, sol.onBeta.Fx, sol.onBeta.Fy) };
    // equilibrium of the wire about the alpha tube centre (must vanish)
    sol.sumF = Math.hypot(sol.alpha.Fx + sol.beta.Fx, sol.alpha.Fy + sol.beta.Fy);
    sol.sumM = sol.alpha.M + sol.beta.M + cr(pb.x - pa.x, pb.y - pa.y, sol.beta.Fx, sol.beta.Fy);
    return sol;
  }
  const shape = (sol, k = kap) => shapeOf(k, T.L, sol, sol.saC + half, exitA(sol.pa));
  /** neutral position (Fx = 0) for the alpha clamp at material sa (tube centre) */
  const neutral = (sa, opts = {}) => solve({ sa, sb: sB0 + (sa - sA0), mode: 'neutral', ...opts });
  return { T, spec, ibd, tl, half, arcs, kap, PF, sp2, sA0, sB0, PA, PB, exitA, exitB, solve, shape, neutral, kapWith };
}

/** sequential continuation along a parameter grid: returns guesses so any frame solves from a nearby converged state */
export function continuation(n, solveAt, g0) {
  const G = []; let g = g0;
  for (let i = 0; i <= n; i++) { const s = solveAt(i / n, g); g = s.u; G.push(g); }
  return (u) => G[Math.max(0, Math.min(n, Math.round(u * n)))];
}

/** legs of the loop in a shape f: minimum surface gap between the legs (mm, < 0 = overlap) and the crossing flag */
export function legGap(T, f, a) {
  let g = 1e9; for (let s = T.legA[0]; s <= T.legA[1]; s += 0.05) for (let q = T.legP[0]; q <= T.legP[1]; q += 0.05) { const p = f(s), r = f(q); g = Math.min(g, Math.hypot(p.x - r.x, p.y - r.y)); }
  const la = f(T.legA[0]), lp = f(T.legP[1]);
  return { gap: g - 2 * a, baseDx: la.x - lp.x, crossed: la.x - lp.x < 0 };
}
