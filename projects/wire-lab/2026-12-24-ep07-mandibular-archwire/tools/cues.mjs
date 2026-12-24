// EP07 sound cues from the film timeline (each sound on a visual event): node tools/cues.mjs -> outputs/wire-lab/ep07/audio/cues.json
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
import { DURATION, OUTRO_T0, BLOCK, TUR, BASE, FO_IN, FO_CHECK, FO_OPS, FO_PH, TQ_IN, TQ_DIST, TQ_OPS, TQ_PH, MEAS, AS, FC, CL } from '../src/timeline.js';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');
const c = [], add = (t, kind, extra = {}) => c.push({ t: +t.toFixed(3), kind, ...extra });
add(0, 'shimmer'); add(1.5, 'hit');
// turret: wire seated, rod slides over the midpoint, working part turns one way (ratchet), back through zero, release
add(BLOCK.turret[0], 'whoosh'); add(TUR.seat[1] - 0.1, 'clack'); add(TUR.rodIn[0], 'slide'); add(TUR.rodIn[1] - 0.05, 'grip');
const K = TUR.psi; for (let i = 1; i < K.length; i++) { const r = [K[i - 1][0], K[i][0]]; add(r[0], 'ratchet', { dur: r[1] - r[0] }); add(r[0], 'bend', { dur: r[1] - r[0], big: i < K.length - 1 }); }
add(K[K.length - 1][0] - 0.2, 'release'); add(TUR.form[0], 'sweep'); add(TUR.form[0] + 0.5, 'tick'); add(TUR.rodOut[0], 'slide'); add(TUR.lift[0], 'whoosh');
// base torque check: measure, two twists, measure
add(BLOCK.base[0], 'sweep'); add(BASE.meas1[0] + 0.45, 'grip'); add(BASE.meas1[0] + 0.6, 'tick'); add(BASE.meas2[0] + 0.3, 'grip'); add(BASE.meas2[0] + 0.45, 'tick');
const tq = (o) => { const T = (f) => o.t0 + f * o.dur; add(T(TQ_PH.approach[0]), 'slide', { soft: true }); add(T(TQ_PH.close[0]), 'grip'); add(T(TQ_PH.close[0]) + 0.08, 'grip');
  add(T(TQ_PH.twist[0]), 'bend', { dur: (TQ_PH.twist[1] - TQ_PH.twist[0]) * o.dur }); add(T(TQ_PH.release[0]), 'release'); };
for (const o of TQ_OPS.filter((o) => o.base)) tq(o);
// first order on the card
add(FO_IN[0], 'whoosh'); add(FO_IN[0] + 0.5, 'clack');
for (const o of FO_OPS) { const T = (f) => o.t0 + f * o.dur; add(T(FO_PH.approach[0]), 'slide', { soft: true }); add(T(FO_PH.close[0]), 'grip'); add(T(FO_PH.bend[0]), 'bend', { dur: (FO_PH.bend[1] - FO_PH.bend[0]) * o.dur }); add(T(FO_PH.open[0]), 'release'); }
add(FO_CHECK[0], 'tick'); add(FO_CHECK[0] + 0.2, 'tick');
// progressive torque: two pliers
add(TQ_IN[0], 'whoosh'); for (const o of TQ_OPS.filter((o) => !o.base)) tq(o); add(TQ_DIST[0], 'sweepUp');
// how to measure: slow replay (grip, twist, release) on the knot times
const M = MEAS.knots; add(BLOCK.assess[0], 'sweep'); add(M[1][0] - 0.3, 'grip'); add(M[1][0] - 0.22, 'grip'); add(M[1][0], 'bend', { dur: M[2][0] - M[1][0] }); add(M[2][0] + 0.1, 'release'); add(AS.handle[0], 'sweep'); add(AS.handle[0] + 0.6, 'tick'); add(AS.indicator[0], 'sweep'); add(AS.indicator[0] + 0.6, 'tick'); add(AS.cal[0], 'sweep'); add(AS.cal[0] + 0.5, 'grip'); add(AS.cal[0] + 0.7, 'tick');
add(BLOCK.check[0], 'whoosh'); add(FC.down[1], 'clack'); add(FC.list[0] + 0.2, 'tick'); add(FC.sections[0], 'shimmer');
add(BLOCK.clinic[0], 'whoosh'); add(CL.tubes[0] + 0.1, 'tubeslide', { dur: CL.tubes[1] - CL.tubes[0] - 0.2 }); add(CL.slots[1] - 0.15, 'slot'); add(CL.slots[1] - 0.05, 'slot'); add(CL.section[0], 'sweep');
add(OUTRO_T0, 'outro');
const out = path.join(ROOT, 'outputs/wire-lab/ep07/audio'); fs.mkdirSync(out, { recursive: true });
const sections = { material: [BLOCK.turret[0], BLOCK.torque[0]], install: [BLOCK.torque[0], BLOCK.clinic[0]], biomech: [BLOCK.clinic[0], OUTRO_T0] };
fs.writeFileSync(path.join(out, 'cues.json'), JSON.stringify({ duration: DURATION, outro: OUTRO_T0, sections, cues: c.sort((a, b) => a.t - b.t) }, null, 1));
console.log(c.length, 'cues');
