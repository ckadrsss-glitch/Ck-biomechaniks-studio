// EP07 geometric QA: node projects/wire-lab/2026-12-24-ep07-mandibular-archwire/tools/qa.cjs [step=0.1] -> docs/qa/qa_geometry.json
const fs = require('fs'), path = require('path');
const L = require('../../../../legacy/ck-biomechanics-3d/ck-core/tools/lib.cjs');
(async () => {
  const root = path.resolve(__dirname, '../../../..'), film = 'projects/wire-lab/2026-12-24-ep07-mandibular-archwire', step = +(process.argv[2] || 0.1);
  const port = L.freePort(8300), srv = await L.serve(port, root), br = await L.launch(), p = await L.openFilm(br, port, root, film);
  const outro = await p.evaluate(() => CK.outro), rows = []; for (let t = 3.0; t < outro; t += step) rows.push(await p.evaluate((t) => CK.qa(t), +t.toFixed(3)));
  const ang = await p.evaluate(() => CK.angles()), info = await p.evaluate(() => ({ designErr: CK.film.designErr }));
  const Ls = rows.map((r) => r.length), bad = rows.filter((r) => r.pen > 0), pp = rows.filter((r) => r.plierPlier > 0), cc = rows.filter((r) => r.cardClear !== undefined && r.cardClear < -0.002);
  const rep = { step, frames: rows.length, lengths: rows.filter((r) => Math.abs(r.length - rows[0].length) > 0.05).map((r) => [r.t, r.length]), length: { min: Math.min(...Ls), max: Math.max(...Ls) }, penetrations: bad.map((r) => ({ t: r.t, n: r.pen, first: r.first })), plierPlier: pp.map((r) => r.t),
    plierBoxGapMin: Math.min(...rows.filter((r) => r.plierBoxGap !== undefined).map((r) => r.plierBoxGap)), cardBelow: cc.map((r) => [r.t, r.cardClear]), jaw: rows.filter((r) => r.jaw).map((r) => [r.t, r.jaw.mode, r.jaw.jaw, r.jaw.wire]), jawErrMax: Math.max(0, ...rows.filter((r) => r.jaw).map((r) => Math.abs(r.jaw.jaw - r.jaw.wire))), angles: ang, designErr: info.designErr, wireSelfMin: Math.min(...rows.filter((r) => r.selfMin !== undefined).map((r) => r.selfMin)) };
  fs.mkdirSync(path.join(root, film, 'docs/qa'), { recursive: true }); fs.writeFileSync(path.join(root, film, 'docs/qa/qa_geometry.json'), JSON.stringify(rep, null, 1));
  console.log(JSON.stringify({ ...rep, penetrations: rep.penetrations.slice(0, 12), nPen: rep.penetrations.length, cardBelow: rep.cardBelow.slice(0, 8), nCard: rep.cardBelow.length }, null, 0));
  await br.close(); srv.close();
})();
