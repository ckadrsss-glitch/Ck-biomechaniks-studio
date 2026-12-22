// light preview of the whole film: every STEP-th frame -> outputs/tmj01/preview.  node tools/preview.cjs <filmDir> <outDir> [step=5] [workers=4]   (run from the studio root)
const fs = require('fs'), path = require('path');
const { serve, launch, openFilm, saveDataUrl, freePort } = require(path.resolve('legacy/ck-biomechanics-3d/ck-core/tools/lib.cjs'));
(async () => { const [film, out, step = 5, workers = 4] = process.argv.slice(2); fs.mkdirSync(out, { recursive: true });
  const port = freePort(8300), srv = await serve(port, path.resolve('.')), b = await launch(), p0 = await openFilm(b, port, path.resolve('.'), film), n = await p0.evaluate(() => Math.round(CK.duration * CK.fps)); await p0.close();
  let k = 0; const N = Math.ceil(n / step), t0 = Date.now();
  await Promise.all(Array.from({ length: +workers }, async () => { const b1 = await launch(), p = await openFilm(b1, port, path.resolve('.'), film); while (k < N) { const j = k++, f = path.join(out, String(j).padStart(5, '0') + '.jpg'); if (fs.existsSync(f)) continue; saveDataUrl(f, await p.evaluate((i) => { CK.renderFrame(i); return CK.grab('image/jpeg', 0.8); }, j * step)); } await b1.close(); }));   // one browser per worker: SwiftShader is one process per browser
  await b.close(); srv.close(); console.log(N, 'frames', ((Date.now() - t0) / 1000).toFixed(0), 's'); })();
