// EP04 cover 1080×1920 (Film.renderCover) through the core's headless helpers.
//   node projects/aligner-science/2026-12-07-ep04-anchorage/tools/cover.cjs   (from the studio root)
const path = require('path');
const L = require(path.resolve('legacy/ck-biomechanics-3d/ck-core/tools/lib.cjs'));
(async () => {
  const root = path.resolve('.'), port = L.freePort(8300), srv = await L.serve(port, root), b = await L.launch();
  const p = await L.openFilm(b, port, root, 'projects/aligner-science/2026-12-07-ep04-anchorage');
  const d = await p.evaluate(() => CK.film.renderCover());
  require('fs').mkdirSync('outputs/ep04/export', { recursive: true });
  L.saveDataUrl('outputs/ep04/export/ep04_cover.jpg', d); console.log('outputs/ep04/export/ep04_cover.jpg');
  await b.close(); srv.close();
})();
