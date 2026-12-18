// Control stills + mechanics report: node tools/stills.cjs <outDir> t1 t2 ...   (runs from the studio root server)
const path = require('path'), fs = require('fs');
const LIB = path.resolve(__dirname, '../../../../legacy/ck-biomechanics-3d/ck-core/tools/lib.cjs');
const { serve, launch, openFilm, saveDataUrl, freePort } = require(LIB);
(async () => {
  const root = path.resolve(__dirname, '../../../..'), film = path.resolve(__dirname, '..'), [out, ...ts] = process.argv.slice(2);
  fs.mkdirSync(out, { recursive: true });
  const port = freePort(8240), srv = await serve(port, root), browser = await launch();
  const p = await openFilm(browser, port, root, film);
  p.on('console', (m) => console.log('[page]', m.text()));
  fs.writeFileSync(path.join(out, 'mech_report.json'), JSON.stringify(await p.evaluate(() => CK.film.mechReport), null, 1));
  if (process.env.CAM) await p.evaluate((c) => { CK.film.debugCam = JSON.parse(c); }, process.env.CAM);
  for (const t of ts) { const d = await p.evaluate((t) => { CK.renderTime(+t); return CK.grab('image/jpeg', 0.92); }, t); saveDataUrl(path.join(out, `t${(+t).toFixed(2).padStart(6, '0')}.jpg`), d); }
  await browser.close(); srv.close();
})().catch((e) => { console.error(e); process.exit(1); });
