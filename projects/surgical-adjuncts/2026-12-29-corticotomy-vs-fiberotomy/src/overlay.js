// Compositor: plates + kinetic text. window.CKdraw(frame) -> JPEG/PNG data; pure function of the frame index.
import { drawLogo, BRAND } from '/core/web/brand.js';
import { drawTopCaption } from '/core/web/caption.js';
const c = document.getElementById('c'), x = c.getContext('2d'), Q = new URLSearchParams(location.search), DIR = Q.get('dir'), STEP = +(Q.get('step') || 1);
const FPS = 30, cl = v => Math.min(1, Math.max(0, v)), ss = (t, a, b) => { const q = cl((t - a) / (b - a)); return q * q * (3 - 2 * q); };
const win = (t, a, b, i = .4, o = .35) => ss(t, a, a + i) * (1 - ss(t, b - o, b));
const COL = { w: '#FFFFFF', g: '#C3CAD3', blue: '#6DB6FF', red: '#FF7A68', orange: '#FFAA5E', gold: '#EBC871', pdl: '#A6D6F2' };
// [plate, start, duration, x offset]  (split plates are 540 wide)
const SC = [[['S1L', 0], ['S1R', 540], 0, 4], [['S2', 0], null, 4, 11.5], [['S3', 0], null, 15.5, 7.5], [['S4L', 0], ['S4R', 540], 23, 6], [['S5', 0], null, 29, 10], [['S6', 0], null, 39, 12], [['S7', 0], null, 51, 3], [['S8L', 0], ['S8R', 540], 54, 6]];
const XF = [0, .3, .45, .3, .3, .35, .35, .3];
const cache = new Map();
async function img(p, f) { f = Math.floor(f / STEP) * STEP; const k = `${p}.${String(f).padStart(4, '0')}`; if (!cache.has(k)) { if (cache.size > 60) cache.clear(); const i = new Image(); i.src = `/plates/${DIR}/${k}.png`; await i.decode(); cache.set(k, i); } return cache.get(k); }
async function anchors(p, f) { f = Math.floor(f / STEP) * STEP; return (await fetch(`/plates/${DIR}/${p}.${String(f).padStart(4, '0')}.json`)).json(); }
async function plate(i, T, a) {
  const [A, B, t0, d] = SC[i], f = Math.round(Math.min(Math.max(T - t0, 0), d - 1 / FPS) * FPS); x.save(); x.globalAlpha = a; x.imageSmoothingQuality = 'high';
  if (B) { x.drawImage(await img(A[0], f), 0, 0, 540, 1920); x.drawImage(await img(B[0], f), 540, 0, 540, 1920); const g = x.createLinearGradient(0, 430, 0, 1350); g.addColorStop(0, 'rgba(200,210,222,0)'); g.addColorStop(.12, 'rgba(200,210,222,.55)'); g.addColorStop(.88, 'rgba(200,210,222,.55)'); g.addColorStop(1, 'rgba(200,210,222,0)'); x.fillStyle = g; x.fillRect(539, 430, 2, 920); }
  else x.drawImage(await img(A[0], f), 0, 0, 1080, 1920); x.restore();
}
function txt(s, X, Y, size, { a = 1, col = COL.w, w = 700, al = 'center', sp = 0, dy = 0, max = 940 } = {}) {
  if (a < .004) return; x.save(); x.globalAlpha = a; x.textAlign = al; x.textBaseline = 'alphabetic'; x.letterSpacing = sp + 'px'; x.font = `${w} ${size}px Montserrat`; const m = x.measureText(s).width; if (m > max) { size = Math.floor(size * max / m); x.font = `${w} ${size}px Montserrat`; }
  x.shadowColor = 'rgba(0,0,0,.75)'; x.shadowBlur = 16; x.shadowOffsetY = 2; x.fillStyle = col; x.fillText(s, X + (al === 'center' ? sp / 2 : 0), Y + dy); x.restore();
}
const rise = (t, a) => 18 * (1 - ss(t, a, a + .45));
function T_(t, s, X, Y, size, a, b, o = {}) { txt(s, X, Y, size, { ...o, a: win(t, a, b, o.i, o.o) * (o.a ?? 1), dy: rise(t, a) }); }
function scrim(y0, y1, k, top) { const g = x.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, `rgba(20,23,27,${top ? k : 0})`); g.addColorStop(1, `rgba(20,23,27,${top ? 0 : k})`); x.fillStyle = g; x.fillRect(0, Math.min(y0, y1), 1080, Math.abs(y1 - y0)); if (!top) { x.fillStyle = `rgba(20,23,27,${k})`; x.fillRect(0, y1, 1080, 1920 - y1); } }
function pill(s, X, Y, size, a, col) { if (a < .01) return; x.save(); x.globalAlpha = a; x.font = `600 ${size}px Montserrat`; const w = x.measureText(s).width + 56, h = size * 1.75; x.fillStyle = 'rgba(18,21,25,.72)'; x.strokeStyle = col; x.lineWidth = 2; x.beginPath(); x.roundRect(X - w / 2, Y - h * .66, w, h, h / 2); x.fill(); x.stroke(); x.restore(); txt(s, X, Y, size, { a, w: 600 }); }
function lead(p, X, Y, s, col, a, al = 'left') {
  if (a < .01 || !p) return; const px = p[0] * 1080, py = (1 - p[1]) * 1920; x.save(); x.globalAlpha = a; x.strokeStyle = col; x.lineWidth = 2.5; x.shadowColor = 'rgba(0,0,0,.8)'; x.shadowBlur = 6; const ex = al === 'left' ? X - 14 : X + 14; x.beginPath(); x.moveTo(px, py); x.lineTo(ex, Y - 11); x.stroke(); x.fillStyle = col; x.beginPath(); x.arc(px, py, 7, 0, 7); x.fill(); x.restore(); txt(s, X, Y, 34, { a, al, w: 600, col });
}
async function draw(F) {
  const t = F / FPS; let i = SC.findIndex(s => t < s[2] + s[3] - 1e-6); if (i < 0) i = SC.length - 1; x.fillStyle = '#23272c'; x.fillRect(0, 0, 1080, 1920);
  const k = i ? ss(t, SC[i][2], SC[i][2] + XF[i]) : 1; if (k < 1) await plate(i - 1, t, 1); await plate(i, t, k);
  scrim(0, 520 + 130 * win(t, 13.7, 15.9), .5 + .32 * win(t, 40.5, 47.9) + .45 * win(t, 13.7, 15.9), true); drawTopCaption(x, .9 * ss(t, 0, .2));
  // 01 hook
  T_(t, 'TWO PROCEDURES.', 540, 318, 72, -.4, 3.95, { w: 800 }); T_(t, 'TWO DIFFERENT GOALS.', 540, 402, 72, .75, 3.95, { w: 800 });
  for (const [X, A, B, C, d] of [[270, 'CORTICOTOMY', 'Movement', COL.blue, .2], [810, 'FIBEROTOMY', 'Stability', COL.gold, .35]]) { T_(t, A, X, 1400, 44, d, 3.95, { w: 700, max: 470 }); T_(t, B, X, 1456, 40, d + .1, 3.95, { w: 600, col: C }); }
  // 02 corticotomy
  T_(t, 'CORTICOTOMY', 540, 330, 92, 4.35, 11.9, { w: 800, sp: 2 }); T_(t, 'Controlled cortical bone injury', 540, 402, 46, 4.8, 11.9, { w: 600, col: COL.g });
  pill('Roots and PDL untouched', 540, 1450, 38, win(t, 11.7, 14.6), COL.pdl);
  // 03 RAP
  T_(t, 'REGIONAL ACCELERATORY PHENOMENON', 540, 300, 60, 12.25, 22.9, { w: 700 }); T_(t, 'RAP', 540, 402, 96, 12.7, 22.9, { w: 800, sp: 8, col: COL.orange });
  if (t > 15.4 && t < 23.2) { const a = win(t, 15.6, 23, .4, .3); x.save(); x.globalAlpha = a; scrim(1390, 1530, .8, false); x.restore();
    const S = [['Local inflammation', 15.6], ['Remodeling activation', 17.2], ['Osteoclastic bone resorption', 18.6], ['Temporary mineral density decrease', 20.0], ['Bone recovery', 21.3]]; S.forEach(([s, b], j) => { const e = S[j + 1]?.[1] ?? 23; T_(t, s, 540, 1532, 50, b, e, { w: 700, i: .25, o: .18 }); const on = ss(t, b, b + .25); x.save(); x.globalAlpha = a; x.fillStyle = on > .5 ? COL.orange : 'rgba(255,255,255,.28)'; x.beginPath(); x.roundRect(540 - 5 * 46 + j * 92 + 6, 1562, 80, 7, 4); x.fill(); x.restore(); }); }
  // 04 comparison
  T_(t, 'Temporary acceleration', 540, 310, 66, 23.2, 28.95, { w: 700 }); T_(t, 'of tooth movement', 540, 390, 66, 23.35, 28.95, { w: 700 });
  for (const [X, A] of [[270, 'Conventional'], [810, 'Corticotomy-assisted']]) { T_(t, A, X, 540, 42, 23.4, 28.95, { w: 700, max: 480 }); T_(t, 'orthodontics', X, 590, 38, 23.45, 28.95, { w: 500, col: COL.g }); }
  T_(t, 'Same force. Same direction.', 540, 1420, 42, 24.1, 28.95, { w: 600, col: COL.blue }); T_(t, 'Qualitative illustration', 540, 1474, 34, 24.4, 28.95, { w: 500, col: COL.g });
  // 05 rotational relapse
  T_(t, 'ROTATED CANINE', 540, 330, 64, 29.2, 30.45, { w: 700, i: .25 }); T_(t, 'ORTHODONTIC DEROTATION', 540, 330, 64, 30.4, 33.5, { w: 700, col: COL.blue });
  if (t > 34.7 && t < 36.95) { const A = await anchors('S5', Math.min(299, Math.round((t - 29) * 30))), o = b => win(t, b, 36.9, .3, .25); lead(A.transseptal, 330, 420, 'Transseptal fibers', COL.gold, o(34.8), 'left'); lead(A.circular, 640, 1010, 'Circular fibers', COL.gold, o(35.05)); lead(A.dentogingival, 640, 1110, 'Dentogingival fibers', COL.gold, o(35.3)); lead(A.pdl, 640, 1330, 'Periodontal ligament', COL.pdl, o(35.55)); }
  T_(t, 'Residual fiber tension', 540, 320, 70, 36.7, 38.95, { w: 700, col: COL.gold, i: .3 }); T_(t, 'One contributing factor in rotational relapse', 540, 392, 42, 37.0, 38.95, { w: 600, i: .3 }); pill('Force removed', 540, 1450, 38, win(t, 36.4, 38.9), COL.red);
  // 06 fiberotomy
  T_(t, 'CIRCUMFERENTIAL SUPRACRESTAL FIBEROTOMY', 540, 300, 60, 39.3, 47.9, { w: 700 }); T_(t, 'CSF', 540, 402, 96, 39.7, 47.9, { w: 800, sp: 8, col: COL.gold });
  pill('Residual tension reduced', 540, 1450, 38, win(t, 45.5, 47.9), COL.gold); pill('Tooth held in corrected position', 540, 1450, 36, win(t, 39.5, 41.6), COL.g);
  // 07 retention
  T_(t, 'Reduced rotational', 540, 310, 66, 48.1, 51.2, { w: 700 }); T_(t, 'relapse risk', 540, 390, 66, 48.2, 51.2, { w: 700 }); pill('Schematic healing time-lapse', 540, 1450, 36, win(t, 48.1, 51.1), COL.g);
  T_(t, 'Fiberotomy does not', 540, 310, 66, 51.3, 54.1, { w: 700, i: .3 }); T_(t, 'replace retention.', 540, 390, 66, 51.4, 54.1, { w: 700, i: .3 }); pill('Fixed lingual retainer', 540, 1450, 38, win(t, 51.6, 54.05), COL.g);
  // 08 final comparison
  for (const [X, A, B, C, G, d] of [[270, 'CORTICOTOMY', 'Alveolar bone', COL.orange, 'Accelerated movement', 54.2], [810, 'FIBEROTOMY', 'Supracrestal fibers', COL.gold, 'Improved stability', 54.4]]) { const o = { max: 490 }; T_(t, A, X, 520, 50, d, 99, { ...o, w: 800 }); T_(t, 'Target', X, 1330, 34, d + .5, 99, { ...o, w: 500, col: COL.g }); T_(t, B, X, 1378, 42, d + .6, 99, { ...o, w: 700, col: C }); T_(t, 'Goal', X, 1448, 34, d + 1.1, 99, { ...o, w: 500, col: COL.g }); T_(t, G, X, 1496, 42, d + 1.2, 99, { ...o, w: 700 }); }
  T_(t, 'DIFFERENT BIOLOGICAL TARGETS.', 540, 320, 54, 56.4, 99, { w: 800 }); T_(t, 'DIFFERENT CLINICAL OBJECTIVES.', 540, 396, 54, 57.1, 99, { w: 800 });
  const L = ss(t, 57.8, 58.5); if (L > .01) { drawLogo(x, 262, 1630, { scale: .30, circleA: L, wordA: 0 }); txt('CK BIOMECHANICS STUDIO', 318, 1642, 34, { a: L, al: 'left', w: 600, sp: 3 }); }
  const fa = win(t, 12.2, 53.9) * .8; txt('Schematic 3D illustration', 540, t > 15.4 && t < 23.1 ? 1620 : 1580, 31, { a: fa, w: 600, col: COL.w }); T_(t, 'Case-specific indications. Evidence remains limited.', 540, 1560, 33, 56.6, 99, { w: 500, col: COL.g });
}
await Promise.all(['500', '600', '700', '800'].map(w => document.fonts.load(`${w} 40px Montserrat`))); await document.fonts.load('500 28px Inter');
window.CKdraw = async (F, q) => { await draw(F); return c.toDataURL(q ? 'image/jpeg' : 'image/png', q || undefined); }; window.CKready = true;
