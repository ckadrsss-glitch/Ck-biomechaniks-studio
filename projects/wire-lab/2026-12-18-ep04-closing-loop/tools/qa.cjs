// Geometric QA of EP04 in headless Chromium: node projects/wire-lab/2026-12-18-ep04-closing-loop/tools/qa.cjs [dt] -> outputs/wire-lab/ep04/qa_geometry.json
const path = require('path'), fs = require('fs');
const ROOT = path.resolve(__dirname, '../../../..');
const { serve, launch, openFilm, freePort } = require(path.join(ROOT, 'legacy/ck-biomechanics-3d/ck-core/tools/lib.cjs'));
(async () => {
  const dt = +(process.argv[2] || 0.04), port = freePort(8300), srv = await serve(port, ROOT), browser = await launch();
  const p = await openFilm(browser, port, ROOT, path.resolve(__dirname, '..'));
  const rep = await p.evaluate((a) => CK.film.qa({ dt: a }), dt);
  const out = path.join(ROOT, 'outputs/wire-lab/ep04/qa_geometry.json'); fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, JSON.stringify(rep, null, 1));
  const b = rep.bench;
  console.log('bench frames', b.frames, '| wire-in-beak hits', b.hits.length, JSON.stringify(b.hits.slice(0, 4)));
  console.log('self', JSON.stringify(b.self));
  b.engaged.forEach((e) => console.log('  grip', JSON.stringify(e)));
  b.states.forEach((e) => console.log('  state', JSON.stringify(e)));
  console.log('clinic', JSON.stringify(rep.clinic));
  const f = rep.final; console.log('final height', f.loop_height_mm, 'outer d', f.top_outer_d_mm, 'neck', f.neck_gap_mm, 'arms', JSON.stringify(f.arms));
  await browser.close(); srv.close();
})();
