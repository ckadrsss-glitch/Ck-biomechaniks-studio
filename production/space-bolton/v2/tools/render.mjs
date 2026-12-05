// Headless renderer. keyframes: PNG stills + contact sheet. video: frame sequence -> MP4.
// node render.mjs keyframes [res]   |   node render.mjs video [res] [fps]
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { serve } from '../../tools/serve.mjs';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const OUT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../out');
const mode = process.argv[2] || 'keyframes';
const res = Number(process.argv[3] || (mode === 'video' ? 0.5 : 0.5));
const fps = Number(process.argv[4] || 30);
const only = process.env.TIMES ? process.env.TIMES.split(',').map(Number) : null;

export const KEYFRAMES = [
  [0.0, 'F00 first frame'], [0.8, 'F01 hook aligning'], [5.8, 'F02 hook overjet'], [9.6, 'F03 space segments'], [10.6, 'F04 wire on arch'],
  [13.9, 'F05 measuring 13'], [16.4, 'F06 minus3'], [21.5, 'F07 where'], [25.0, 'F08 discrepancy'], [28.2, 'F09 rehook overjet'],
  [30.9, 'F10 bolton macro'], [33.6, 'F11 bolton sequential'], [36.2, 'F12 anterior ratio'], [39.2, 'F13 overall ratio'],
  [45.5, 'F14 sums'], [51.6, 'F15 729 vs 772'], [54.6, 'F16 calculations'], [56.9, 'F17 IPR'], [59.1, 'F18 restorations'],
  [61.3, 'F19 choice'], [63.8, 'F20 initial again'], [68.6, 'F21 outcome'], [71.5, 'F22 diagnose'], [74.6, 'F23 logo'],
];

const PORT = Number(process.env.PORT || 5179);
const srv = await serve(PORT);
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: Math.round(1080 * res), height: Math.round(1920 * res) }, deviceScaleFactor: 1 });
page.on('console', (m) => { if (m.type() === 'error') console.log('console:', m.text()); });
page.on('pageerror', (e) => console.log('pageerror:', e.message));
await page.goto(`http://localhost:${PORT}/production/space-bolton/v2/?render=1&res=${res}`);
await page.waitForFunction(() => window.READY === true, null, { timeout: 120000 });
const shot = async (t, file) => { await page.evaluate((t) => window.renderAt(t), t); await page.screenshot({ path: file }); };

if (mode === 'keyframes') {
  const dir = path.join(OUT, process.env.KDIR || 'keyframes'); fs.mkdirSync(dir, { recursive: true });
  const list = only ? KEYFRAMES.filter(([t]) => only.includes(t)) : KEYFRAMES;
  for (const [t, name] of list) {
    const f = path.join(dir, `${t.toFixed(1).padStart(4, '0')}s_${name.replace(/\s+/g, '-')}.png`);
    const t0 = Date.now(); await shot(t, f); console.log(f, Date.now() - t0, 'ms');
  }
} else {
  // frame range worker: F0..F1 (env), JPEG q95 → out/frames/f#####.jpg (encode with tools/encode.sh)
  const dir = path.join(OUT, 'frames'); fs.mkdirSync(dir, { recursive: true });
  const dur = await page.evaluate(() => window.DURATION); const n = Math.round(dur * fps);
  const f0 = Number(process.env.F0 || 0), f1 = Math.min(n, Number(process.env.F1 || n));
  const t0 = Date.now();
  for (let i = f0; i < f1; i++) {
    const file = path.join(dir, `f${String(i).padStart(5, '0')}.jpg`);
    if (fs.existsSync(file) && !process.env.FORCE) continue;
    await page.evaluate((t) => window.renderAt(t), i / fps);
    await page.screenshot({ path: file, type: 'jpeg', quality: 95 });
    if (i % 50 === 0) console.log(i, '/', f1, ((Date.now() - t0) / 1000).toFixed(0) + 's');
  }
}
await browser.close(); srv.close();
