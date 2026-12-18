// Geometric + mechanical QA of EP02 in headless Chromium: node projects/wire-lab/<ep>/tools/qa.cjs [dtClinic] -> outputs/wire-lab/ep02/qa_geometry.json
const path = require('path'), fs = require('fs');
const ROOT = path.resolve(__dirname, '../../../..');
const { serve, launch, openFilm, freePort } = require(path.join(ROOT, 'legacy/ck-biomechanics-3d/ck-core/tools/lib.cjs'));
(async () => {
  const dt = +(process.argv[2] || 0.1), dtB = +(process.argv[3] || 0.05), port = freePort(8300), srv = await serve(port, ROOT), browser = await launch();
  const p = await openFilm(browser, port, ROOT, path.resolve(__dirname, '..'));
  const rep = await p.evaluate((a) => CK.film.qa({ dtClinic: a[0], dtBench: a[1] }), [dt, dtB]);
  const out = path.join(ROOT, dt > 0.15 ? 'outputs/wire-lab/ep02/qa_probe.json' : 'outputs/wire-lab/ep02/qa_geometry.json'); fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, JSON.stringify(rep, null, 1));
  const mx = (a, k) => a.reduce((m, x) => Math.max(m, x[k]), -1e9), mn = (a, k) => a.reduce((m, x) => Math.min(m, x[k]), 1e9);
  console.log('bench frames', rep.bench.frames, 'wire-in-jaw hits', rep.bench.hits.length, JSON.stringify(rep.bench.hits.slice(0, 3)));
  console.log('self', JSON.stringify(rep.bench.self));
  rep.bench.static.forEach((x) => console.log('  static', JSON.stringify(x))); rep.bench.grips.forEach((x) => console.log('  text', JSON.stringify(x)));
  console.log('template', JSON.stringify(rep.template));
  const c = rep.clinic;
  console.log('clinic frames', c.frames, '| wire-in-solid', c.hits.length, JSON.stringify(c.hits.slice(0, 3)), '| wire-in-bone', c.bone.length, JSON.stringify(c.bone.slice(0, 2)), '| wire-in-gingiva', c.ging.length, JSON.stringify(c.ging.slice(0, 2)));
  console.log('tube: samples min', mn(c.tube, 'samples'), 'excess y max', mx(c.tube, 'excess_y_mm'), 'excess z max', mx(c.tube, 'excess_z_mm'));
  console.log('case', JSON.stringify(rep.case));
  console.log('hook: clear distal min', mn(c.hook, 'clear_to_distal_bracket_mm'), 'clear mesial min', mn(c.hook, 'clear_to_mesial_bracket_mm'), 'offset from point', mn(c.hook, 'offset_from_point_mm'), '..', mx(c.hook, 'offset_from_point_mm'), 'gap min', mn(c.hook, 'hook_to_arch_gap_mm'), 'gap max(loaded)', mx(c.hook.filter((h) => h.phase === 'loaded' || h.phase === 'uprighting'), 'hook_to_arch_gap_mm'));
  console.log('roots 47 in bone: frac min', mn(c.roots, 'frac'), '| 47 in 45 max', mx(c.teeth, 'm47_in_45'), '| gauge max', c.gauge.length ? mx(c.gauge, 'gauge_vertices_inside') : 'n/a', '| weingart teeth/ging/bone max', c.weingart.length ? [mx(c.weingart, 'in_teeth_appliances'), mx(c.weingart, 'in_gingiva'), mx(c.weingart, 'in_bone')] : 'n/a');
  console.log('mech', JSON.stringify(rep.mech));
  await browser.close(); srv.close();
})();
