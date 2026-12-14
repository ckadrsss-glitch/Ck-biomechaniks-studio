// V8 sound cues from the film timeline (every sound is tied to a visual event): node tools/cues.mjs -> outputs/wire-lab/v8/audio/cues.json
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
import { OPS, opTimes, HOOK, SHOW, DISP, PRE, ST, INS, FS, BIO, SC, OUTRO_T0, DURATION } from '../src/timeline.js';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');
const c = [];
const add = (t, kind, extra = {}) => c.push({ t: +t.toFixed(3), kind, ...extra });
add(Math.max(0, HOOK.ghost[0]), 'shimmer'); add(HOOK.plierIn[0] + 0.1, 'slide');
add(SHOW.whole[0] + 0.5, 'grip'); add(SHOW.whole[1] - 0.15, 'release'); add(SHOW.steps[0] - 0.3, 'whoosh');
let prev = 'nance';
for (const o of OPS) {
  const T = opTimes(o);
  if (o.tool !== prev) add(T.tIn0 - 0.2, 'swap'); prev = o.tool;
  if (o.kind !== 'bird' && !o.noMeas) add(T.tM0 + 0.05, 'tick');   // measurement against the 4 / 5 mm step
  if (o.t > SC.bending[0] + 0.01) add(T.tIn0 + 0.05, 'slide');
  add(T.tC1 - 0.02, 'grip');
  add(T.tB0, 'bend', { dur: T.tB1 - T.tB0, big: o.tool === 'bird' });
  add(T.tO, 'release');
}
add(DISP[0] + 0.1, 'whoosh');
add(PRE.morph[0], 'bend', { dur: PRE.morph[1] - PRE.morph[0], big: true });                    // one-step preactivation (plastic)
add(ST.place[0], 'whoosh'); add(ST.insert[0] + 0.05, 'tubeslide', { dur: ST.insert[1] - ST.insert[0] - 0.1 }); add(ST.neutral[0], 'slot');
add(ST.activate[0], 'pull', { dur: ST.activate[1] - ST.activate[0] }); add(ST.forces[0], 'hit');
add(INS.teethIn[0], 'whoosh'); add(INS.loopIn[0] + 0.3, 'tubeslide', { dur: 0.4 }); add(INS.press[0] + 0.45, 'slot'); add(INS.tie[0], 'grip');
add(INS.neutral[0] + 0.1, 'tick'); add(INS.activate[0], 'pull', { dur: INS.activate[1] - INS.activate[0] }); add(INS.cinch[0], 'snap'); add(INS.cinch[0] + 0.12, 'cinch', { dur: INS.cinch[1] - INS.cinch[0] - 0.12 });
add(FS.forces[0], 'hit'); add(BIO.p[0], 'sweep');
add(OUTRO_T0, 'outro');
const out = path.join(ROOT, 'outputs/wire-lab/v8/audio'); fs.mkdirSync(out, { recursive: true });
const sections = { material: SC.tool, install: [SC.act[0], FS.forces[0]], biomech: [FS.forces[0], OUTRO_T0] };
fs.writeFileSync(path.join(out, 'cues.json'), JSON.stringify({ duration: DURATION, outro: OUTRO_T0, sections, cues: c.sort((a, b) => a.t - b.t) }, null, 1));
console.log(c.length, 'cues');
