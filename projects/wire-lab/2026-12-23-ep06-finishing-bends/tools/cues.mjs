// EP06 sound cues from the film timeline (each sound sits on a visual event): node tools/cues.mjs -> outputs/wire-lab/ep06/audio/cues.json
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
import { SCENES, PH, LOAD, KINK, kinkTimes, TW, TW_IN, TW_OUT, HOOK_SLOTS, HOOK, INSTR, FINALE, OUTRO_T0, DURATION } from '../src/timeline.js';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');
const c = [], add = (t, kind, extra = {}) => c.push({ t: +t.toFixed(3), kind, ...extra });
add(0, 'shimmer'); HOOK_SLOTS.forEach(([a]) => add(a + 0.05, 'tick')); add(1.6, 'hit');
add(INSTR[0], 'whoosh'); add(INSTR[0] + 1.6, 'slide'); add(INSTR[0] + 3.2, 'grip');
for (const sc of SCENES) {
  const T = (x) => sc.t0 + x;
  add(T(0), 'whoosh'); add(T(PH.remove[0] + 0.05), 'slide');
  add(T(PH.mark[0] + 0.2), 'tick'); add(T(PH.mark[0] + 0.45), 'tick');
  if (sc.kind === 'tw') {
    add(T(TW_IN[0] + 0.05), 'slide');
    for (const z of TW) { add(T(z.c0), 'grip'); add(T(z.b0), 'bend', { dur: z.b1 - z.b0 }); add(T(z.o1), 'release'); }
    add(T(TW_OUT[0]), 'slide');
  } else {
    add(T(KINK.in[0] + 0.05), 'slide');
    for (let i = 0; i < 4; i++) { const q = kinkTimes(i); add(T(q.c0), 'grip'); add(T(q.b0), 'bend', { dur: q.b1 - q.b0 }); add(T(q.o1), 'release'); }
  }
  add(T(PH.show[1]), 'whoosh'); add(T(PH.install[0] + 0.9), 'slot');
  add(T(LOAD.arrows[0]), 'sweep'); add(T(LOAD.move[0] + 0.3), 'shimmer');
}
add(FINALE[0], 'whoosh'); add(FINALE[0] + 0.1, 'hit'); add(OUTRO_T0, 'outro');
const out = path.join(ROOT, 'outputs/wire-lab/ep06/audio'); fs.mkdirSync(out, { recursive: true });
const sections = { material: [HOOK[1], SCENES[0].t0], install: [SCENES[0].t0, FINALE[0]], biomech: [SCENES[4].t0, OUTRO_T0] };
fs.writeFileSync(path.join(out, 'cues.json'), JSON.stringify({ duration: DURATION, outro: OUTRO_T0, sections, cues: c.sort((a, b) => a.t - b.t) }, null, 1));
console.log(c.length, 'cues');
