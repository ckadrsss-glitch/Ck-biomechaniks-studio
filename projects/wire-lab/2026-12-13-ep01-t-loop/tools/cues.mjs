// Sound cues from the film timeline (every sound is tied to a visual event): node tools/cues.mjs -> outputs/wire-lab/audio/cues.json
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
import { OPS, opTimes, HOOK, INS, BIO, SC, OUTRO_T0, DURATION } from '../src/timeline.js';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');
const c = [];
const add = (t, kind, extra = {}) => c.push({ t: +t.toFixed(3), kind, ...extra });
add(HOOK.ghost[0], 'shimmer'); add(HOOK.plierIn[0] + 0.1, 'slide'); add(HOOK.grip[0] + 0.25, 'grip');
let prevTool = 'rect';
for (const o of OPS) {
  const T = opTimes(o);
  if (o.tool !== prevTool) add(o.t - 0.25, 'swap'); prevTool = o.tool;
  if (!o.hookGrip) add(T.tC1 - 0.02, o.tool === 'cut' ? 'cutgrip' : 'grip');
  if (o.tool === 'cut') { add(T.tB1 - 0.01, 'snap'); add(T.tB1 + 0.35, 'offcut'); }
  else add(T.tB0, 'bend', { dur: T.tB1 - T.tB0, big: o.id[0] === 'F' && Math.abs(o.id === 'F3' || o.id === 'F4' ? 1 : 0) });
  if (o.tool !== 'cut') add(T.tO, 'release');
}
add(SC.final[0] + 0.05, 'whoosh'); add(INS.teethIn[0], 'whoosh');
add(INS.tube[0] + 0.05, 'tubeslide', { dur: INS.tube[1] - INS.tube[0] }); add(INS.click, 'slot');
add(INS.activate[0], 'pull', { dur: INS.activate[1] - INS.activate[0] }); add(INS.cinch[0] + 0.05, 'cinch', { dur: INS.cinch[1] - INS.cinch[0] });
add(BIO.forces[0], 'hit'); add(BIO.tip[0], 'sweep'); add(BIO.upright[0], 'sweepUp');
add(OUTRO_T0, 'outro');
const out = path.join(ROOT, 'outputs/wire-lab/audio'); fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, 'cues.json'), JSON.stringify({ duration: DURATION, outro: OUTRO_T0, sections: SC, cues: c.sort((a, b) => a.t - b.t) }, null, 1));
console.log(c.length, 'cues');
