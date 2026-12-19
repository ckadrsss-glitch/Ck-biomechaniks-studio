// EP04 sound cues from the film timeline (each sound sits on a visual event): node tools/cues.mjs -> outputs/wire-lab/ep04-helical/audio/cues.json
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
import { OPS, MARK1, MARK2, SYM, CHECK, CLIN, HOOK, SC, OUTRO_T0, DURATION } from '../src/timeline.js';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');
const c = [];
const add = (t, kind, extra = {}) => c.push({ t: +t.toFixed(3), kind, ...extra });
add(0, 'shimmer'); add(HOOK.orbit[0] + 0.2, 'sweepUp'); add(SC.mat[0], 'whoosh'); add(SC.mat[0] + 0.5, 'swap');
// pencil marks: ruler in, dot
for (const M of [MARK1, MARK2]) { add(M.ruler[0] + 0.2, 'slide'); add(M.dot[0] + 0.05, 'tick'); add(M.dot[0] + 0.2, 'tick'); }
add(SC.fab[0], 'whoosh');
for (const o of OPS) {
  if (o.in) add(o.in[0] + 0.05, 'slide');
  if (o.close) add(o.close[1] - 0.03, 'grip');
  // angles of the helix rest (T at grip G), the leg alignment (P) and the distal bend are solved in the film: null here
  if (o.bend_t && o.dTh !== 0) add(o.bend_t[0], 'bend', { dur: o.bend_t[1] - o.bend_t[0], big: o.bend === 'T' || o.bend === 'D' || Math.abs(o.dTh || 0) >= 60 });
  if (o.out) { add(o.out[0], 'release'); add(o.out[0] + 0.1, 'slide'); }
}
add(10.05, 'tick'); add(SYM[0] + 0.1, 'sweepUp'); add(30.95, 'tick');
add(SC.check[0], 'whoosh'); add(CHECK.dims[0] + 0.1, 'tick'); add(CHECK.dims[0] + 0.7, 'tick'); add(CHECK.dims[0] + 1.3, 'tick');
add(CHECK.orbit[0], 'whoosh'); add(CHECK.turn[0], 'whoosh'); add(CHECK.flat[0] + 0.1, 'tick');
// V3 clinical application: transition, metallic activation, soft closure whoosh, delicate accent on the closed space
add(SC.clinic[0], 'whoosh'); add(CLIN.in[1] - 0.1, 'slot');
add(CLIN.act[0], 'pull', { dur: CLIN.act[1] - CLIN.act[0] }); add(CLIN.act[1] - 0.35, 'cinch', { dur: 0.3 });
add(CLIN.close[0], 'sweep'); add(CLIN.close[1] + 0.05, 'shimmer');
add(OUTRO_T0, 'outro');
const out = path.join(ROOT, 'outputs/wire-lab/ep04-helical/audio'); fs.mkdirSync(out, { recursive: true });
const sections = { material: SC.mat, install: SC.fab, biomech: [SC.check[0], OUTRO_T0] };
fs.writeFileSync(path.join(out, 'cues.json'), JSON.stringify({ duration: DURATION, outro: OUTRO_T0, sections, cues: c.sort((a, b) => a.t - b.t) }, null, 1));
console.log(c.length, 'cues');
