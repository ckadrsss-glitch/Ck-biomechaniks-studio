// EP02 sound cues from the film timeline (each sound sits on a visual event): node tools/cues.mjs -> outputs/wire-lab/ep02/audio/cues.json
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
import { OPS, opTimes, SEL, MEAS, XFER, CUT, DONE, SIDE, FIT, WEING, INS, ACT, BIO, SC, OUTRO_T0, DURATION } from '../src/timeline.js';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');
const c = [];
const add = (t, kind, extra = {}) => c.push({ t: +t.toFixed(3), kind, ...extra });
// clinic: case, attachment point, individual measurement
add(0, 'shimmer'); add(SEL.show[0], 'tick'); add(SEL.show[0] + 0.3, 'tick'); add(SEL.choose[0] + 0.1, 'slot');
for (const k of ['tube', 'axis', 'drop', 'hook']) add(MEAS[k][0] + 0.05, 'tick');
// bench: transfer, Tweed riser bend, Bird Beak hook, cut
add(SC.bending[0], 'whoosh'); add(XFER[0] + 0.3, 'tick'); add(XFER[0] + 0.7, 'tick'); add(XFER[0] + 1.1, 'tick');
let prev = null;
for (const o of OPS) {
  const T = opTimes(o);
  if (prev && o.tool !== prev) add(T.tIn0 - 0.2, 'swap'); prev = o.tool;
  add(T.tM0 + 0.05, 'tick'); add(T.tIn0 + 0.05, 'slide'); add(T.tC1 - 0.02, 'grip');
  add(T.tB0, 'bend', { dur: T.tB1 - T.tB0, big: o.tool === 'bird' }); add(T.tO, 'release');
}
add(SIDE[0], 'whoosh'); add(CUT.in[0], 'slide'); add(CUT.snap - 0.12, 'cutgrip'); add(CUT.snap, 'snap'); add(CUT.fall[1] - 0.2, 'offcut');
add(SIDE[1], 'whoosh'); add(DONE[0] + 0.1, 'sweepUp');
// clinic: fit, insertion, activation, uprighting
add(SC.bending[1], 'whoosh'); add(FIT.hold[0], 'tick');
add(WEING.in[1] - 0.05, 'grip'); add(INS.cant[0] + 0.1, 'tubeslide', { dur: INS.cant[1] - INS.cant[0] - 0.2 }); add(WEING.out[0], 'release');
add(ACT.gauge[0] + 0.1, 'tick'); add(ACT.lift[0], 'pull', { dur: ACT.lift[1] - ACT.lift[0] }); add(ACT.drop[1] - 0.05, 'slot');
add(ACT.forces[0], 'hit'); add(BIO.p[0], 'sweep');
add(OUTRO_T0, 'outro');
const out = path.join(ROOT, 'outputs/wire-lab/ep02/audio'); fs.mkdirSync(out, { recursive: true });
const sections = { material: SC.select, install: SC.fit, biomech: [ACT.forces[0], OUTRO_T0] };
fs.writeFileSync(path.join(out, 'cues.json'), JSON.stringify({ duration: DURATION, outro: OUTRO_T0, sections, cues: c.sort((a, b) => a.t - b.t) }, null, 1));
console.log(c.length, 'cues');
