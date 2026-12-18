// EP03 sound cues from the film timeline (each sound sits on a visual event): node tools/cues.mjs -> outputs/wire-lab/ep03/audio/cues.json
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
import { OPS, MARK, CLOSEUP, DONE, CHECK, CLIN, SC, OUTRO_T0, DURATION } from '../src/timeline.js';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');
const c = [];
const add = (t, kind, extra = {}) => c.push({ t: +t.toFixed(3), kind, ...extra });
add(0, 'shimmer'); add(SC.mat[0], 'whoosh'); add(SC.mat[0] + 0.5, 'swap');
// marking: ruler in, pencil dot
add(SC.fab[0], 'whoosh'); add(MARK.ruler[0] + 0.2, 'slide'); add(MARK.dot[0] + 0.05, 'tick'); add(MARK.dot[0] + 0.2, 'tick');
for (const o of OPS) {
  if (o.in) add(o.in[0] + 0.05, 'slide');
  if (o.move) { add(o.move[0] - 0.05, 'release'); add(o.move[0] + 0.1, 'slide'); }
  if (o.regrip) { add(o.regrip[0], 'release'); add(o.regrip[1] - 0.05, 'grip'); }
  if (o.close) add(o.close[1] - 0.03, 'grip');
  if (o.bend_t) add(o.bend_t[0], 'bend', { dur: o.bend_t[1] - o.bend_t[0], big: Math.abs(o.dTh) >= 60 });
  if (o.out) { add(o.out[0], 'release'); add(o.out[0] + 0.1, 'slide'); }
}
add(CLOSEUP[0], 'whoosh'); add(CLOSEUP[1], 'whoosh');
add(DONE[0] + 0.1, 'sweepUp');
add(CHECK.flip[0], 'whoosh'); add(CHECK.dims[0] + 0.05, 'tick'); add(CHECK.dims[0] + 0.35, 'tick');
add(SC.clinic[0], 'whoosh'); add(CLIN.arrow[0], 'slot');
add(OUTRO_T0, 'outro');
const out = path.join(ROOT, 'outputs/wire-lab/ep03/audio'); fs.mkdirSync(out, { recursive: true });
const sections = { material: SC.mat, install: SC.fab, biomech: [SC.check[0], OUTRO_T0] };
fs.writeFileSync(path.join(out, 'cues.json'), JSON.stringify({ duration: DURATION, outro: OUTRO_T0, sections, cues: c.sort((a, b) => a.t - b.t) }, null, 1));
console.log(c.length, 'cues');
