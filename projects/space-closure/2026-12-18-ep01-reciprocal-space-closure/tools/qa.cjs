// Geometric QA of the film (same scene graph): node tools/qa.cjs <out.json> [dt] [from] [to]
const path = require('path'), fs = require('fs');
const { serve, launch, openFilm, freePort } = require(path.resolve(__dirname, '../../../../legacy/ck-biomechanics-3d/ck-core/tools/lib.cjs'));
(async () => {
  const root = path.resolve(__dirname, '../../../..'), film = path.resolve(__dirname, '..'), [out, dt = 0.5, from = 22.6, to = 51] = process.argv.slice(2);
  const port = freePort(8300), srv = await serve(port, root), browser = await launch(), p = await openFilm(browser, port, root, film);
  const r = await p.evaluate((a) => ({ qa: CK.film.qa({ dt: +a[0], from: +a[1], to: +a[2] }), mech: CK.film.mechReport }), [dt, from, to]);
  fs.writeFileSync(out, JSON.stringify(r, null, 1));
  const L = r.qa.loops, sg = r.qa.segs, tt = r.qa.teeth;
  console.log('frames', r.qa.frames, '| loop probes in solids', L.reduce((a, b) => a + b.inside_solids, 0), 'in bone', L.reduce((a, b) => a + b.inside_bone, 0), '| segment pts in solids', sg.reduce((a, b) => a + b.surface_points_inside, 0));
  for (const x of L.filter((q) => q.inside_solids || q.inside_bone).slice(0, 12)) console.log(JSON.stringify(x));
  for (const x of sg.filter((q) => q.surface_points_inside).slice(0, 8)) console.log(JSON.stringify(x));
  for (const x of tt.filter((q) => q.vertices_inside)) console.log('teeth', JSON.stringify(x));
  await browser.close(); srv.close();
})().catch((e) => { console.error(e); process.exit(1); });
