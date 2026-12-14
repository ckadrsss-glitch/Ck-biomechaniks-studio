// Geometric + mechanical QA of EP01 V8 in headless Chromium: node projects/wire-lab/<ep>/tools/qa.cjs [dtClinic] -> outputs/wire-lab/v8/qa_geometry.json
const path = require('path'), fs = require('fs');
const ROOT = path.resolve(__dirname, '../../../..');
const { serve, launch, openFilm, freePort } = require(path.join(ROOT, 'legacy/ck-biomechanics-3d/ck-core/tools/lib.cjs'));
(async () => {
  const dtClinic = +(process.argv[2] || 0.1), port = freePort(8300), srv = await serve(port, ROOT), browser = await launch();
  const p = await openFilm(browser, port, ROOT, path.resolve(__dirname, '..'));
  const rep = await p.evaluate((d) => CK.film.qa({ dtClinic: d }), dtClinic);
  const out = path.join(ROOT, dtClinic > 1 ? 'outputs/wire-lab/v8/qa_probe.json' : 'outputs/wire-lab/v8/qa_geometry.json'); fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, JSON.stringify(rep, null, 1));
  const s = (a, k) => a.reduce((m, x) => Math.max(m, x[k]), -1e9);
  console.log('gauge max', Math.max(0, ...(rep.clinic.gauge || []).map((g) => g.gauge_vertices_inside_solids)), 'samples', (rep.clinic.gauge || []).length);
  console.log('bench frames', rep.bench.frames, 'wire-in-jaw hits', rep.bench.hits.length, JSON.stringify(rep.bench.hits.slice(0, 4)));
  console.log('self', JSON.stringify({ frames: rep.bench.self.frames, worst: rep.bench.self.worst_gap_mm, hits: rep.bench.self.hits.length, first: rep.bench.self.hits.slice(0, 4) }));
  console.log('gauge', JSON.stringify(rep.bench.gauge)); console.log('static'); rep.bench.static.forEach((x) => console.log('  ', JSON.stringify(x)));
  console.log('texts'); rep.bench.grips.forEach((x) => console.log('  ', x.op, x.shown_text)); console.log('template', JSON.stringify(rep.template));
  console.log('clinic frames', rep.clinic.frames, 'wire-in-solid hits', rep.clinic.hits.length, JSON.stringify(rep.clinic.hits.slice(0, 4)), '| wire-in-bone', rep.clinic.bone.length, JSON.stringify(rep.clinic.bone.slice(0, 2)));
  console.log('tube26 excess max', s(rep.clinic.tube, 'excess_mm'), 'min samples', Math.min(...rep.clinic.tube.map((x) => x.samples)), '| slot23 excess max', s(rep.clinic.slot, 'excess_mm'), 'min samples', Math.min(...rep.clinic.slot.map((x) => x.samples)), '| canine-in-posterior max', s(rep.clinic.teeth, 'canine_in_posterior'), '| space', rep.clinic.space_mm);
  console.log('mech', JSON.stringify(rep.mech, (k, v) => (typeof v === 'number' ? +v.toPrecision(4) : v)));
  await browser.close(); srv.close();
})();
