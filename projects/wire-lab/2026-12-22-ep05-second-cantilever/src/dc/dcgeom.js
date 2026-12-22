// Verbatim copy of the appliance geometry and force system of the second cantilever from the original film
// (Models-of-human-anatomy, claude/molar-uprighting-animation-y3vmj2 @ 8d22a90, ck-molar-uprighting/src/dc.js:
// dcGeometry, forceSystemDC, DELTA2). Voice / schedule parts of dc.js are not used. Read-only source: do not edit here
// beyond imports; corrections live in ../wire2.js and are documented in docs/SECOND_CANTILEVER_GEOMETRY.md.
import { V, apply } from './model.js';
import { SCENE } from './scene.js';
export const DELTA2 = 3.6;             // passive offset of the 2nd cantilever's hook above the 1st cantilever's end (illustrative, never shown)
// ---------------------------------------------------------------- appliance geometry of the 2nd cantilever
export function dcGeometry(hdr) {
  const L47 = hdr.meshes.find((m) => m.name === 'L47');
  const wEnd = SCENE.anchorWire(hdr)[0];                        // distal end of the rigid anchor wire (2.2 mm distal of the 45 slot)
  // vertical slot: buccal to the wire end, hanging gingivally from it (its upper end soldered to the wire)
  const slotC = V.add(wEnd, [-0.3, 0.2, 3.5]);
  const S0 = V.add(slotC, [0, 1.8, 0]);                          // fixed end of the 2nd cantilever (above the slot) = local origin
  // hook point: the distal free end of the FIRST cantilever, 0.55 mm distal of the molar tube
  // (tube frame m = −2.75; the wire runs −3.2 … +3.2 through the tube, whose body spans ±2.2) — anatomical coords of 47
  const fz = V.norm(L47.faN), fx = V.norm(V.sub([1, 0, 0], V.mul(fz, fz[0]))), fo = V.cross(fz, fx);
  const tubeC = V.add(L47.fa, V.mul(L47.faN, SCENE.tubeOff));
  const D = V.add(tubeC, V.mul(fx, -2.75));
  return { wEnd, slotC, S0, D, tubeC, fx, fo, fz };
}

/**
 * Force system of the double cantilever for 47 in `pose` (unit force F1 of the first cantilever, F2 = k·F1).
 * Moments are sagittal (+z = crown distal = uprighting) about the CR of 47 and about the anchor's slot.
 */
export function forceSystemDC(L47, pose, hook1, G, k = 1) {
  const cr = V.add(L47.cr, pose.shift);
  const tube = apply(pose, L47.fa, L47.cr), D = apply(pose, G.D, L47.cr);
  const F1 = 1, F2 = k * F1;
  const L1 = hook1[0] - tube[0];
  const M1c = F1 * L1;                                            // couple of cantilever 1 at the tube (crown distal)
  const M1F = (tube[0] - cr[0]) * F1;                             // moment of its extrusive force about the CR
  const M2F = (D[0] - cr[0]) * -F2;                               // intrusive F2 at D (sign depends on D relative to the CR)
  const L2 = G.slotC[0] - D[0];
  const Manchor2 = -F2 * L2;                                      // couple of cantilever 2 on the anchor (clockwise in the buccal view)
  return { cr, tube, D, F1, F2, L1, M1c, M1F, M2F, Mmolar: M1c + M1F + M2F, Mmolar1: M1c + M1F, Fv_molar: F1 - F2, Fv_anchor: -F1 + F2, Manchor2, L2, dCR: cr[0] - D[0] };
}
