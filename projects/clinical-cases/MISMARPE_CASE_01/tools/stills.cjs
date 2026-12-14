// Keyframe stills at given film times -> outputs/mismarpe01/stills/t<time>.jpg (+ contact sheet via ffmpeg outside).
//   node tools/stills.cjs 0 3 5.6 ...
const path = require('path'), fs = require('fs');
const STUDIO = path.resolve(__dirname, '../../../..');
const { serve, launch, openFilm, saveDataUrl, freePort } = require(path.join(STUDIO, 'legacy/ck-biomechanics-3d/ck-core/tools/lib.cjs'));
(async () => {
  const out = path.join(STUDIO, 'outputs/mismarpe01/stills'); fs.mkdirSync(out, { recursive: true });
  const port = freePort(8190), srv = await serve(port, STUDIO), b = await launch();
  const p = await openFilm(b, port, STUDIO, path.resolve(__dirname, '..'));
  p.on('console', (m) => { if (m.type() === 'error') console.log('console:', m.text()); });
  for (const s of process.argv.slice(2)) {
    const png = process.env.PNG === '1';
    const d = await p.evaluate(async ([t, png]) => { await CK.renderTime(t); return CK.grab(png ? 'image/png' : 'image/jpeg', 0.9); }, [+s, png]);
    saveDataUrl(path.join(out, `t${(+s).toFixed(2).padStart(6, '0')}.${png ? 'png' : 'jpg'}`), d);
  }
  await b.close(); srv.close(); console.log('ok', out);
})().catch((e) => { console.error(e); process.exit(1); });
