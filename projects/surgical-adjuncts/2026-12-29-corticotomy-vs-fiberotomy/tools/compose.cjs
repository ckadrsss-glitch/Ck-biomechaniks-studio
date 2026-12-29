// node compose.cjs <platesDir under outputs/csf> <step> <outDir> <frames: a-b/step | list> [workers]
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const R = path.resolve(__dirname, '../../../..'), FILM = path.resolve(__dirname, '..'), [dir, step, out, spec, W = 4] = process.argv.slice(2);
const map = { '/core/': R + '/legacy/ck-biomechanics-3d/ck-core/', '/film/': FILM + '/', '/plates/': R + '/outputs/csf/' }, mt = { '.js': 'text/javascript', '.html': 'text/html', '.png': 'image/png', '.json': 'application/json', '.woff2': 'font/woff2' };
let fr = spec.includes('-') ? (() => { const [r, s = 1] = spec.split('/'), [a, b] = r.split('-').map(Number), o = []; for (let i = a; i < b; i += +s) o.push(i); return o; })() : spec.split(',').map(Number);
(async () => {
  const s = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]), k = Object.keys(map).find(k => u.startsWith(k)), f = k && path.join(map[k], u.slice(k.length)); if (!f || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': mt[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(0);
  const port = s.address().port, b = await chromium.launch(); fs.mkdirSync(out, { recursive: true }); fr = fr.filter(f => !fs.existsSync(`${out}/${String(f).padStart(5, '0')}.jpg`)); let i = 0;
  await Promise.all(Array.from({ length: +W }, async () => { const p = await b.newPage({ viewport: { width: 1080, height: 1920 } }); p.on('pageerror', e => { console.error('PAGE', e.message); process.exitCode = 1; }); await p.goto(`http://127.0.0.1:${port}/film/src/overlay.html?dir=${dir}&step=${step}`); await p.waitForFunction('window.CKready');
    while (i < fr.length) { const f = fr[i++], d = await p.evaluate(f => CKdraw(f, .97), f); fs.writeFileSync(`${out}/${String(f).padStart(5, '0')}.jpg`, Buffer.from(d.split(',')[1], 'base64')); } }));
  await b.close(); s.close(); console.log('frames', fr.length);
})().catch(e => { console.error(e); process.exit(1); });
