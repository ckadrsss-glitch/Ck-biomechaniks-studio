// EP05 sound cues from the film timeline (each sound sits on a visual event): node tools/cues.mjs -> outputs/wire-lab/ep05/audio/cues.json
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
import { OPS, opTimes, CUT, PASS, RUL1, XFER, INS, ACT, VIEWS7, BIO, SC, SIT, OUTRO_T0, DURATION } from '../src/timeline.js';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');
const c = [];
const add = (t, kind, extra = {}) => c.push({ t: +t.toFixed(3), kind, ...extra });
add(0, 'shimmer'); add(0.4, 'sweepUp'); add(SC.sit[0], 'whoosh'); add(SIT.slot[0], 'tick'); add(SIT.point[0], 'tick'); add(SIT.dim[0] + 0.1, 'tick');
add(SC.bench[0], 'whoosh'); add(SC.bench[0] + 0.5, 'swap');
add(RUL1[0] + 0.1, 'slide'); add(RUL1[0] + 0.7, 'tick'); add(XFER[0] + 0.1, 'slide'); add(XFER[0] + 1.0, 'tick');
for (const o of OPS) {
  const k = opTimes(o);
  if (o.tool !== 'thumb') { add(k.tIn0 + 0.05, 'slide'); add(k.tC1 - 0.03, 'grip'); }
  add(k.tB0, 'bend', { dur: k.tB1 - k.tB0, big: o.id === 'B1' || o.id === 'B6' });
  if (o.tool !== 'thumb') { add(k.tO, 'release'); add(k.tO + 0.1, 'slide'); }
}
add(CUT.in[0] + 0.05, 'slide'); add(CUT.in[1] - 0.03, 'cutgrip'); add(CUT.snap, 'snap'); add(CUT.fall[0] + 0.5, 'offcut');
add(PASS.show[0], 'whoosh'); add(PASS.ref[0] + 0.1, 'tick');
add(SC.clinic2[0], 'whoosh'); add(INS.in[0] + 0.05, 'grip'); add(INS.slide[0], 'tubeslide', { dur: INS.slide[1] - INS.slide[0] - 0.1 }); add(INS.slide[1] - 0.1, 'slot');
add(ACT.over[0], 'pull', { dur: ACT.over[1] - ACT.over[0] }); add(ACT.down[1] - 0.05, 'slot'); add(ACT.open[0], 'release'); add(ACT.out[0], 'slide');
add(ACT.force[0], 'sweep'); add(ACT.force[0] + 1.2, 'shimmer');
for (const [t] of VIEWS7.slice(1)) add(t, 'whoosh');
add(SC.bio[0], 'whoosh'); add(BIO.c1[0] + 0.1, 'tick'); add(BIO.c2[0] + 0.1, 'tick'); add(BIO.anchor[0] + 0.1, 'tick'); add(BIO.sum[0] + 0.1, 'hit');
add(OUTRO_T0, 'outro');
const out = path.join(ROOT, 'outputs/wire-lab/ep05/audio'); fs.mkdirSync(out, { recursive: true });
const sections = { material: SC.bench, install: SC.clinic2, biomech: [SC.bio[0], OUTRO_T0] };
fs.writeFileSync(path.join(out, 'cues.json'), JSON.stringify({ duration: DURATION, outro: OUTRO_T0, sections, cues: c.sort((a, b) => a.t - b.t) }, null, 1));
console.log(c.length, 'cues');
