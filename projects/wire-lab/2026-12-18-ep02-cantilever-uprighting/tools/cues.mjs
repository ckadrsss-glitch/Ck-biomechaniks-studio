// EP02 sound cues from the film timeline (each sound sits on a visual event): node tools/cues.mjs -> outputs/wire-lab/ep02/audio/cues.json
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
import { OPS, opTimes, HOOK, SHOW, SIDE, CHECK, INS, ACT, BIO, SC, OUTRO_T0, DURATION } from '../src/timeline.js';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');
const c = [];
const add = (t, kind, extra = {}) => c.push({ t: +t.toFixed(3), kind, ...extra });
add(0, 'shimmer'); add(HOOK.plierIn[0] + 0.1, 'slide');
add(SHOW.whole[0] + 0.2, 'whoosh'); add(SHOW.steps[0] - 0.2, 'whoosh');
let prev = 'nance';
for (const o of OPS) {
  const T = opTimes(o);
  if (o.tool !== prev) add(T.tIn0 - 0.2, 'swap'); prev = o.tool;
  add(T.tM0 + 0.05, 'tick');                               // measurement (step gauge / ruler)
  add(T.tIn0 + 0.05, 'slide');
  add(T.tC1 - 0.02, 'grip');
  add(T.tB0, 'bend', { dur: T.tB1 - T.tB0, big: o.tool === 'bird' });
  add(T.tO, 'release');
}
add(SIDE[0], 'whoosh'); add(SIDE[1], 'whoosh');
add(SC.check[0] + 0.1, 'sweepUp'); add(CHECK.pip[0], 'tick');
add(INS.teeth[0], 'whoosh'); add(INS.brackets[1] - 0.05, 'slot'); add(INS.tube[1] - 0.05, 'slot'); add(INS.arch[1] - 0.1, 'slot'); add(INS.lig[1] - 0.05, 'grip');
add(INS.cant[0] + 0.1, 'tubeslide', { dur: INS.cant[1] - INS.cant[0] - 0.2 });
add(ACT.gauge[0] + 0.1, 'tick'); add(ACT.lift[0], 'pull', { dur: ACT.lift[1] - ACT.lift[0] }); add(ACT.drop[1] - 0.05, 'slot');
add(ACT.forces[0], 'hit'); add(BIO.p[0], 'sweep');
add(OUTRO_T0, 'outro');
const out = path.join(ROOT, 'outputs/wire-lab/ep02/audio'); fs.mkdirSync(out, { recursive: true });
const sections = { material: SC.tool, install: SC.ins, biomech: [ACT.forces[0], OUTRO_T0] };
fs.writeFileSync(path.join(out, 'cues.json'), JSON.stringify({ duration: DURATION, outro: OUTRO_T0, sections, cues: c.sort((a, b) => a.t - b.t) }, null, 1));
console.log(c.length, 'cues');
