// Geometric QA of EP06 in headless Chromium: node projects/wire-lab/2026-12-23-ep06-finishing-bends/tools/qa.cjs [dt] -> outputs/wire-lab/ep06/qa_geometry.json
const path = require('path'), fs = require('fs');
const ROOT = path.resolve(__dirname, '../../../..');
const { serve, launch, openFilm, freePort } = require(path.join(ROOT, 'legacy/ck-biomechanics-3d/ck-core/tools/lib.cjs'));
(async () => {
  const dt = +(process.argv[2] || 0.05), port = freePort(8320), srv = await serve(port, ROOT), browser = await launch();
  const p = await openFilm(browser, port, ROOT, path.resolve(__dirname, '..'));
  p.on('console', (m) => { if (m.type() === 'warning' || m.type() === 'error') console.log('[page]', m.text()); });
  const rep = await p.evaluate((a) => CK.film.qa({ dt: a }), dt);
  const out = path.join(ROOT, 'outputs/wire-lab/ep06/qa_geometry.json'); fs.mkdirSync(path.dirname(out), { recursive: true }); fs.writeFileSync(out, JSON.stringify(rep, null, 1));
  console.log('play deg', rep.play_deg.toFixed(2), 'section', JSON.stringify(rep.section));
  for (const id of Object.keys(rep.design)) {
    console.log('==', id, JSON.stringify(rep.design[id]));
    console.log('   bench', JSON.stringify({ frames: rep.bench[id].frames, hits: rep.bench[id].beak_hits, first: rep.bench[id].first }));
    rep.bench[id].grips.forEach((g) => console.log('     grip', JSON.stringify(g)));
    console.log('   clinic', JSON.stringify(rep.clinic[id]));
    console.log('   bracket', JSON.stringify(rep.brackets[id]));
  }
  for (const id of Object.keys(rep.bench)) console.log('strict', id, JSON.stringify(rep.bench[id].strict_contact));
  console.log('stl_grip', JSON.stringify(rep.stl_grip));
  console.log('ideal bases', JSON.stringify(rep.teeth));
  await browser.close(); srv.close();
})();
