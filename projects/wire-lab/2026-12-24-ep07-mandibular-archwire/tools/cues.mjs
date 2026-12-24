// EP07 sound cues from the film timeline (each sound on a visual event): node tools/cues.mjs -> outputs/wire-lab/ep07/audio/cues.json
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
import { DURATION, OUTRO_T0, BLOCK, TUR, FO_IN, FO_CHECK, FO_OPS, FO_PH, TQ_IN, TQ_MEAS, TQ_DIST, TQ_OPS, TQ_PH, FC, CL } from '../src/timeline.js';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');
const c = [], add = (t, kind, extra = {}) => c.push({ t: +t.toFixed(3), kind, ...extra });
add(0, 'shimmer'); add(1.5, 'hit');
// turret: wire slides along the groove, rod clamps, knob turns (ratchet), back, release, flip
add(BLOCK.turret[0], 'whoosh'); add(TUR.thread1[0], 'slide'); add(TUR.hold1[0], 'grip');
add(TUR.wrap1[0], 'ratchet', { dur: TUR.wrap1[1] - TUR.wrap1[0] }); add(TUR.wrap1[0], 'bend', { dur: TUR.wrap1[1] - TUR.wrap1[0], big: true });
add(TUR.back1[0], 'ratchet', { dur: TUR.back1[1] - TUR.back1[0], soft: true }); add(TUR.sb1[0], 'release'); add(TUR.un1[0], 'slide');
add(TUR.flip[0], 'whoosh'); add(TUR.thread2[0], 'slide'); add(TUR.thread2[1], 'grip');
add(TUR.wrap2[0], 'ratchet', { dur: TUR.wrap2[1] - TUR.wrap2[0] }); add(TUR.wrap2[0], 'bend', { dur: TUR.wrap2[1] - TUR.wrap2[0], big: true });
add(TUR.back2[0], 'ratchet', { dur: TUR.back2[1] - TUR.back2[0], soft: true }); add(TUR.sb2[0], 'release'); add(TUR.un2[0], 'slide'); add(TUR.out[0], 'whoosh');
// first order on the card
add(FO_IN[0], 'whoosh'); add(FO_IN[0] + 0.5, 'clack');
for (const o of FO_OPS) { const T = (f) => o.t0 + f * o.dur; add(T(FO_PH.approach[0]), 'slide', { soft: true }); add(T(FO_PH.close[0]), 'grip'); add(T(FO_PH.bend[0]), 'bend', { dur: (FO_PH.bend[1] - FO_PH.bend[0]) * o.dur }); add(T(FO_PH.open[0]), 'release'); }
add(FO_CHECK[0], 'tick'); add(FO_CHECK[0] + 0.2, 'tick');
// progressive torque: two pliers
add(TQ_IN[0], 'whoosh');
for (const o of TQ_OPS) { const T = (f) => o.t0 + f * o.dur; add(T(TQ_PH.approach[0]), 'slide', { soft: true }); add(T(TQ_PH.close[0]), 'grip'); add(T(TQ_PH.close[0]) + 0.08, 'grip');
  add(T(TQ_PH.twist[0]), 'bend', { dur: (TQ_PH.twist[1] - TQ_PH.twist[0]) * o.dur }); add(T(TQ_PH.release[0]), 'release'); }
add(TQ_MEAS[0], 'sweep'); add(TQ_MEAS[0] + 0.4, 'tick'); add(TQ_DIST[0], 'sweepUp');
add(BLOCK.check[0], 'whoosh'); add(FC.down[1], 'clack'); add(FC.sections[0], 'shimmer');
add(BLOCK.clinic[0], 'whoosh'); add(CL.tubes[0] + 0.1, 'tubeslide', { dur: CL.tubes[1] - CL.tubes[0] - 0.2 }); add(CL.slots[1] - 0.15, 'slot'); add(CL.slots[1] - 0.05, 'slot'); add(CL.section[0], 'sweep');
add(OUTRO_T0, 'outro');
const out = path.join(ROOT, 'outputs/wire-lab/ep07/audio'); fs.mkdirSync(out, { recursive: true });
const sections = { material: [BLOCK.turret[0], BLOCK.torque[0]], install: [BLOCK.torque[0], BLOCK.clinic[0]], biomech: [BLOCK.clinic[0], OUTRO_T0] };
fs.writeFileSync(path.join(out, 'cues.json'), JSON.stringify({ duration: DURATION, outro: OUTRO_T0, sections, cues: c.sort((a, b) => a.t - b.t) }, null, 1));
console.log(c.length, 'cues');
