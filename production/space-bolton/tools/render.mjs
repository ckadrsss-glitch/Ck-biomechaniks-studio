// Headless renderer. keyframes: PNG stills + contact sheet. video: frame sequence -> MP4.
// node render.mjs keyframes [res]   |   node render.mjs video [res] [fps]
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { serve } from './serve.mjs';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const OUT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../out');
const mode = process.argv[2] || 'keyframes';
const res = Number(process.argv[3] || (mode === 'video' ? 0.5 : 0.5));
const fps = Number(process.argv[4] || 30);
const only = process.env.TIMES ? process.env.TIMES.split(',').map(Number) : null;

export const KEYFRAMES = [
  [0.2, 'S01a crowding'], [1.6, 'S01b aligning'], [3.0, 'S01c jaws close'], [4.4, 'S01d overjet hook'],
  [6.2, 'S02a to occlusal'], [7.9, 'S02b segments'], [10.0, 'S02c available'], [11.9, 'S02d required'],
  [14.2, 'S02e discrepancy'], [16.5, 'S02f distribution'],
  [20.6, 'S03a space created'], [23.9, 'S03b why'],
  [28.4, 'S04a anterior measure'], [32.4, 'S04b anterior ratio'], [35.6, 'S04c overall measure'], [38.4, 'S04d overall ratio'],
  [43.0, 'S05a not space'], [46.5, 'S05b ratio 72.9'], [48.6, 'S05c excess 2.66'], [50.6, 'S05d IPR option'], [52.9, 'S05e restoration option'],
  [55.8, 'S06a split'], [59.9, 'S06b outcome'], [62.6, 'S06c end card'],
];

const srv = await serve(5179);
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: Math.round(1080 * res), height: Math.round(1920 * res) }, deviceScaleFactor: 1 });
page.on('console', (m) => { if (m.type() === 'error') console.log('console:', m.text()); });
page.on('pageerror', (e) => console.log('pageerror:', e.message));
await page.goto(`http://localhost:5179/production/space-bolton/preview/?render=1&res=${res}`);
await page.waitForFunction(() => window.READY === true, null, { timeout: 60000 });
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
