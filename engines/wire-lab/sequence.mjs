// node engines/wire-lab/sequence.mjs <tloop.json> [ORDER,…] — fabrication-sequence feasibility of a T-loop design.
// For every candidate order, each bend is swept from 0 to its final angle (24 steps) on the same continuous wire with
// all earlier bends kept; the wire must never come closer to itself than its thickness (centreline gap > 2a + 0.05).
// Prints the result per order (first conflict: step, bend, angle, material points). Writes outputs/wire-lab/sequence.json.
import fs from 'fs';
import { program, placed, samples, selfClearance, section } from './wire.js';
import { buildTLoop, arcsFor } from './designs/tloop.js';

const spec = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const T = buildTLoop(spec), sec = section(spec.wire.section), lim = 2 * sec.a + 0.05;
const hold = Object.fromEntries((spec.holdEnd || []).map((k) => [k, true]));
const orders = process.argv[3] ? process.argv.slice(3).map((o) => o.split(',')) : [
  ['F1', 'F2', 'F3', 'F4', 'F5', 'F6'],          // the order proposed in the brief (strictly along the wire)
  ['F1', 'F2', 'F3', 'F6', 'F5', 'F4'],          // first half from one end, second half from the other end, close the T last
  ['F1', 'F6', 'F2', 'F5', 'F3', 'F4'],
];
const res = [];
for (const ord of orders) {
  const th = {}; let worst = { d: Infinity }, fail = null;
  for (const id of ord) {
    const b = T.F.find((x) => x.id === id);
    for (let i = 1; i <= 24 && !fail; i++) {
      th[id] = b.angle * i / 24;
      const f = placed(program(T.L, arcsFor(T, th, hold)), 0, { x: 0, y: 0, h: 0 });
      const c = selfClearance(samples(f, 0, T.L, 0.05), 1.0);
      if (c.d < worst.d) worst = { ...c, bend: id, deg: +(th[id] * 180 / Math.PI).toFixed(1) };
      if (c.d < lim) fail = { bend: id, deg: +(th[id] * 180 / Math.PI).toFixed(1), d: +c.d.toFixed(3), si: +c.si.toFixed(2), sj: +c.sj.toFixed(2) };
    }
    if (fail) break;
  }
  res.push({ order: ord.join(' → '), feasible: !fail, fail, minClearance: +worst.d.toFixed(3), at: worst.bend ? `${worst.bend} ${worst.deg}°` : null });
  console.log(fail ? 'CONFLICT' : 'OK      ', ord.join(' '), fail ? JSON.stringify(fail) : `min centreline gap ${worst.d.toFixed(3)} mm (limit ${lim.toFixed(3)})`);
}
fs.mkdirSync('outputs/wire-lab', { recursive: true });
fs.writeFileSync('outputs/wire-lab/sequence.json', JSON.stringify({ limit_mm: lim, holdEnd: spec.holdEnd || [], results: res }, null, 1));
