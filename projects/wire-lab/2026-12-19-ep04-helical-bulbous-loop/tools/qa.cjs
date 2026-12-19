// Geometric QA of EP04 in headless Chromium: node projects/wire-lab/2026-12-19-ep04-helical-bulbous-loop/tools/qa.cjs [dt] -> outputs/wire-lab/ep04-helical/qa_geometry.json
const path = require('path'), fs = require('fs');
const ROOT = path.resolve(__dirname, '../../../..');
const { serve, launch, openFilm, freePort } = require(path.join(ROOT, 'legacy/ck-biomechanics-3d/ck-core/tools/lib.cjs'));
(async () => {
  const dt = +(process.argv[2] || 0.04), port = freePort(8300), srv = await serve(port, ROOT), browser = await launch();
  const p = await openFilm(browser, port, ROOT, path.resolve(__dirname, '..'));
  const t0 = +(process.argv[3] || 0), t1 = process.argv[4] ? +process.argv[4] : null;
  const rep = await p.evaluate(([a, b, c]) => CK.film.qa({ dt: a, t0: b, t1: c }), [dt, t0, t1]);
  const out = path.join(ROOT, t0 || t1 ? 'outputs/wire-lab/ep04-helical/qa_partial.json' : 'outputs/wire-lab/ep04-helical/qa_geometry.json'); fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, JSON.stringify(rep, null, 1));
  const b = rep.bench;
  console.log('bench frames', b.frames, '| wire-in-beak hits', b.hits.length, JSON.stringify(b.hits.slice(0, 4)));
  console.log('self', JSON.stringify(b.self));
  b.engaged.forEach((e) => console.log('  grip', JSON.stringify(e)));
  b.states.forEach((e) => console.log('  state', JSON.stringify(e)));
  console.log('clinic', JSON.stringify(rep.clinic));
  const f = rep.final; console.log('final height', f.loop_height_mm, 'outer d', f.coil_outer_d_mm, 'turns', f.helix_turns, 'neck', f.neck_gap_projected_mm, 'legs', JSON.stringify(f.leg_angles_to_axis_deg), 'self', JSON.stringify(f.self_clearance), 'arms', JSON.stringify(f.arms));
  console.log('length 3D min/max', b.length.min, b.length.max, 'blank', b.length_mm);
  await browser.close(); srv.close();
})();
