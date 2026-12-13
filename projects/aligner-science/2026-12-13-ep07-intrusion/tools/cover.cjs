// EP06 cover 1080×1920 (Film.renderCover) through the core's headless helpers.
//   node projects/aligner-science/2026-12-13-ep07-intrusion/tools/cover.cjs   (from the studio root)
const path = require('path');
const L = require(path.resolve('legacy/ck-biomechanics-3d/ck-core/tools/lib.cjs'));
(async () => {
  const root = path.resolve('.'), port = L.freePort(8340), srv = await L.serve(port, root), b = await L.launch();
  const p = await L.openFilm(b, port, root, 'projects/aligner-science/2026-12-13-ep07-intrusion');
  const d = await p.evaluate(() => CK.film.renderCover());
  require('fs').mkdirSync('outputs/ep07/export', { recursive: true });
  L.saveDataUrl('outputs/ep07/export/ep07_cover.jpg', d); console.log('outputs/ep07/export/ep07_cover.jpg');
  await b.close(); srv.close();
})();
