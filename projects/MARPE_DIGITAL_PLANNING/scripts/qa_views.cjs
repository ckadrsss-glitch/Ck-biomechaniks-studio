// Geometry control views (brief §4): node scripts/qa_views.cjs  (from the studio root) -> case_local/qa/views/*.jpg
const path = require('path'), fs = require('fs');
const lib = require(path.resolve('legacy/ck-biomechanics-3d/ck-core/tools/lib.cjs'));
(async () => {
  const root = path.resolve('.'), out = 'projects/MARPE_DIGITAL_PLANNING/case_local/qa/views'; fs.mkdirSync(out, { recursive: true });
  const port = lib.freePort(8230), srv = await lib.serve(port, root), b = await lib.launch();
  const p = await lib.openFilm(b, port, root, 'projects/MARPE_DIGITAL_PLANNING');
  const names = process.argv.slice(2).length ? process.argv.slice(2) : ['jaw_occl', 'marpe_occl', 'case_occl', 'case_front', 'case_lat', 'case_d45', 'case_xray_d45', 'case_xray_lat', 'marpe_screws', 'marpe_exp', 'case_xray_front'];
  for (const n of names) { const d = await p.evaluate((n) => CK.film.qaShot(n), n); lib.saveDataUrl(path.join(out, n + '.jpg'), d); console.log(n); }
  await b.close(); srv.close();
})();
