// Geometric QA of EP03 in headless Chromium: node projects/wire-lab/2026-12-18-ep03-omega-loop/tools/qa.cjs [dt] -> outputs/wire-lab/ep03/qa_geometry.json
const path = require('path'), fs = require('fs');
const ROOT = path.resolve(__dirname, '../../../..');
const { serve, launch, openFilm, freePort } = require(path.join(ROOT, 'legacy/ck-biomechanics-3d/ck-core/tools/lib.cjs'));
(async () => {
  const dt = +(process.argv[2] || 0.04), port = freePort(8300), srv = await serve(port, ROOT), browser = await launch();
  const p = await openFilm(browser, port, ROOT, path.resolve(__dirname, '..'));
  const rep = await p.evaluate((a) => CK.film.qa({ dt: a }), dt);
  const out = path.join(ROOT, 'outputs/wire-lab/ep03/qa_geometry.json'); fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, JSON.stringify(rep, null, 1));
  const b = rep.bench;
  console.log('bench frames', b.frames, '| wire-in-beak hits', b.hits.length, JSON.stringify(b.hits.slice(0, 3)));
  console.log('self', JSON.stringify(b.self));
  b.engaged.forEach((e) => console.log('  grip', JSON.stringify(e)));
  b.states.forEach((e) => console.log('  state', JSON.stringify(e)));
  console.log('final', JSON.stringify(rep.final.arms), 'width', rep.final.loop_outer_width_mm, 'height', rep.final.loop_outer_height_mm);
  console.log('clinic', JSON.stringify(rep.clinic));
  await browser.close(); srv.close();
})();
