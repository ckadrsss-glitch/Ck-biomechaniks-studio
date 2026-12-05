#!/usr/bin/env node
// CK BIOMECHANICS STUDIO — deterministic shot renderer (Playwright + preinstalled Chromium).
//   node render_shot.cjs <spec.json> --stills 0,1.5,3 --out outputs/x      -> PNG stills at those times
//   node render_shot.cjs <spec.json> --frames --out outputs/x             -> every frame -> frames/%05d.png
// The spec path is resolved relative to the studio root; the page is engines/typography/compositor.html.
// Frame = pure function of time (window.CK.renderTime), so output is identical on any machine.
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const ROOT = path.resolve(__dirname, '..', '..');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.glb': 'model/gltf-binary', '.css': 'text/css' };

function serve() {
  return new Promise((resolve) => {
    const srv = http.createServer((req, res) => {
      const u = decodeURIComponent(new URL(req.url, 'http://x').pathname);
      const f = path.join(ROOT, path.normalize(u).replace(/^(\.\.[/\\])+/, ''));
      if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
      res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' });
      fs.createReadStream(f).pipe(res);
    });
    srv.listen(0, '127.0.0.1', () => resolve(srv));
  });
}

(async () => {
  const args = process.argv.slice(2);
  const specRel = args[0];
  const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
  const out = path.resolve(ROOT, opt('--out', 'outputs/_shot'));
  fs.mkdirSync(out, { recursive: true });
  const srv = await serve();
  const port = srv.address().port;
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await browser.newPage({ viewport: { width: 540, height: 960 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(`http://127.0.0.1:${port}/engines/typography/compositor.html?spec=/${specRel}`);
  await page.waitForFunction('window.ready === true', null, { timeout: 120000 }).catch(() => {});
  if (errors.length) { console.error(errors.join('\n')); process.exit(2); }
  const meta = await page.evaluate(() => ({ duration: window.CK.duration, fps: window.CK.fps }));
  const save = async (t, file) => {
    const data = await page.evaluate((tt) => { window.CK.renderTime(tt); return window.CK.grab('image/png'); }, t);
    fs.writeFileSync(file, Buffer.from(data.split(',')[1], 'base64'));
  };
  const states = [];
  if (args.includes('--frames')) {
    const dir = path.join(out, 'frames'); fs.mkdirSync(dir, { recursive: true });
    const n = Math.round(meta.duration * meta.fps);
    for (let i = 0; i < n; i++) {
      const t = i / meta.fps;
      await save(t, path.join(dir, `${String(i).padStart(5, '0')}.png`));
      states.push({ i, t, keywords: await page.evaluate((tt) => window.CK.state(tt), t) });
    }
    fs.writeFileSync(path.join(out, 'states.json'), JSON.stringify(states));
    console.log(`frames: ${n} -> ${path.relative(ROOT, dir)}`);
  }
  const stills = opt('--stills', '');
  if (stills) for (const s of stills.split(',')) {
    const f = path.join(out, `still_${(+s).toFixed(2)}s.png`); await save(+s, f); console.log('still', path.relative(ROOT, f));
  }
  await browser.close(); srv.close();
  if (errors.length) { console.error(errors.join('\n')); process.exit(2); }
})().catch((e) => { console.error(e); process.exit(1); });
