// Geometric QA of EP05 in headless Chromium: node projects/wire-lab/2026-12-22-ep05-second-cantilever/tools/qa.cjs [dt] -> outputs/wire-lab/ep05/qa_geometry.json
const path = require('path'), fs = require('fs');
const ROOT = path.resolve(__dirname, '../../../..');
const { serve, launch, openFilm, freePort } = require(path.join(ROOT, 'legacy/ck-biomechanics-3d/ck-core/tools/lib.cjs'));
(async () => {
  const dt = +(process.argv[2] || 0.04), port = freePort(8310), srv = await serve(port, ROOT), browser = await launch();
  const p = await openFilm(browser, port, ROOT, path.resolve(__dirname, '..'));
  const rep = await p.evaluate((a) => CK.film.qa({ dt: a }), dt);
  const out = path.join(ROOT, 'outputs/wire-lab/ep05/qa_geometry.json'); fs.mkdirSync(path.dirname(out), { recursive: true }); fs.writeFileSync(out, JSON.stringify(rep, null, 1));
  console.log('design', JSON.stringify(rep.design));
  console.log('bench frames', rep.bench.frames, 'beak hits', rep.bench.hits.length, JSON.stringify(rep.bench.hits.slice(0, 6)));
  console.log('length blank', rep.bench.length_blank, 'cut', rep.bench.length_cut, 'expected', rep.bench.expected);
  rep.bench.grips.forEach((g) => console.log('  grip', JSON.stringify(g)));
  console.log('clinic penetrations', rep.clinic.penetrations.length, JSON.stringify(rep.clinic.penetrations.slice(0, 8)));
  console.log('gaps engaged', JSON.stringify(rep.clinic.gaps_engaged)); console.log('gaps carried', JSON.stringify(rep.clinic.gaps_carried));
  console.log('weingart vs', JSON.stringify(rep.clinic.weingart_vs)); console.log('hook', JSON.stringify(rep.clinic.hook));
  console.log('forces', JSON.stringify(rep.forces));
  await browser.close(); srv.close();
})();
