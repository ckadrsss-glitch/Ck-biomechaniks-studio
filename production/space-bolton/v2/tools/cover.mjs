// Cover still: MODEL ANALYSIS — SPACE & BOLTON (1080×1920 PNG + JPG)
import { createRequire } from 'node:module';
import path from 'node:path';
import { serve } from '../../tools/serve.mjs';
const require = createRequire(import.meta.url); const { chromium } = require('playwright');
const OUT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../out');
const srv = await serve(5191);
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
await page.goto('http://localhost:5191/production/space-bolton/v2/?render=1&res=1');
await page.waitForFunction(() => window.READY === true, null, { timeout: 120000 });
await page.evaluate(() => window.renderCover(25.8));
await page.screenshot({ path: path.join(OUT, 'cover_model-analysis_space-bolton.png') });
await browser.close(); srv.close(); console.log('cover ok');
