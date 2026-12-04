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
  [0.6, 'K01 hook macro crowding'], [6.0, 'K02 hook lateral overjet'], [10.8, 'K03 space segments'], [13.6, 'K04 space wire on arch'],
  [21.0, 'K05 space exploded callipers'], [23.4, 'K06 space minus3'], [28.6, 'K07 space where missing'], [36.6, 'K08 second hook'],
  [40.9, 'K09 bolton macro 11'], [50.4, 'K10 bolton rows anterior ratio'], [55.6, 'K11 bolton overall'], [61.5, 'K12 reveal excess'],
  [63.4, 'K13 IPR'], [65.6, 'K14 restorations'], [69.8, 'K15 outcome'], [74.5, 'K16 logo'],
];

const srv = await serve(5179);
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: Math.round(1080 * res), height: Math.round(1920 * res) }, deviceScaleFactor: 1 });
page.on('console', (m) => { if (m.type() === 'error') console.log('console:', m.text()); });
page.on('pageerror', (e) => console.log('pageerror:', e.message));
await page.goto(`http://localhost:5179/production/space-bolton/v2/?render=1&res=${res}`);
await page.waitForFunction(() => window.READY === true, null, { timeout: 120000 });
const shot = async (t, file) => { await page.evaluate((t) => window.renderAt(t), t); await page.screenshot({ path: file }); };

if (mode === 'keyframes') {
  const dir = path.join(OUT, 'keyframes'); fs.mkdirSync(dir, { recursive: true });
  const list = only ? KEYFRAMES.filter(([t]) => only.includes(t)) : KEYFRAMES;
  for (const [t, name] of list) {
    const f = path.join(dir, `${t.toFixed(1).padStart(4, '0')}s_${name.replace(/\s+/g, '-')}.png`);
    const t0 = Date.now(); await shot(t, f); console.log(f, Date.now() - t0, 'ms');
  }
} else {
  const dir = path.join(OUT, 'frames'); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
  const dur = await page.evaluate(() => window.DURATION); const n = Math.round(dur * fps);
  const t0 = Date.now();
  for (let i = 0; i < n; i++) { await shot(i / fps, path.join(dir, `f${String(i).padStart(5, '0')}.png`)); if (i % 100 === 0) console.log(i, '/', n, ((Date.now() - t0) / 1000).toFixed(0) + 's'); }
  const mp4 = path.join(OUT, `space-bolton_preview_${Math.round(1080 * res)}x${Math.round(1920 * res)}.mp4`);
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(fps), '-i', path.join(dir, 'f%05d.png'), '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '20', '-movflags', '+faststart', mp4]);
  console.log('wrote', mp4);
}
await browser.close(); srv.close();
