// ============================================================================
//  CK BIOMECHANICS STUDIO — shot compositor (2D, pure function of time).
//  Reuses the legacy core: brand background / logo / outro (brand.js), the permanent top line (caption.js),
//  the kinetic typography envelope (kinetic.js) and easing (ease.js). Nothing of the brand is redrawn here.
//
//  Spec (JSON, fetched from ?spec=<url>):
//  { duration, fps, background: "graphite"|"pearl", top: true,
//    plates: [ { src | frames:"dir/%04d.png", count, start (first frame index, default 0), from, to, x, y, w, h, fadeIn, fadeOut, feather: px | [top, bottom], zoom: [z0, z1], focus: [x, y] } ],
//    keywords: [ { text, at, hold, color, row, size, style: "kinetic"|"underline"|"question", dir:[dx,dy] } ],
//    labels:   [ { text, x, y, at, hold, color, size, align: "left"|"right"|"center", leader:[px,py] } ]  (Phase 1:
//               short scientific labels next to the anatomy, e.g. "≈ ЦС"; leader = projected 3D point, see ck_cameras),
//    outro: { start } }
//  Contract (same as legacy films): window.CK = { duration, fps, renderTime(t), renderFrame(i), grab(), state(t) }.
// ============================================================================
import { BRAND, paintBackground, drawOutro, backgroundCanvas } from '/legacy/ck-biomechanics-3d/ck-core/web/brand.js';
import { drawTopCaption, TOP } from '/legacy/ck-biomechanics-3d/ck-core/web/caption.js';
import { keywordState, fitFontPx, SAFE_TEXT_WIDTH } from '/legacy/ck-biomechanics-3d/ck-core/web/kinetic.js';
import { smooth, easeOut, clamp01 } from '/legacy/ck-biomechanics-3d/ck-core/web/ease.js';

const W = BRAND.width, H = BRAND.height;
const cvs = document.getElementById('c');
const ctx = cvs.getContext('2d');
const params = new URLSearchParams(location.search);
const spec = await (await fetch(params.get('spec'))).json();
const BRANDCFG = await (await fetch('/config/brand.json')).json();
const PAL0 = BRANDCFG.semantic_palette[BRANDCFG.semantic_palette.active];
// Phase 1.1: higher-contrast blue on graphite (config/brand.json on_graphite); pearl keeps the base palette
// Phase 1.1 animatic: spec.pearl_spans [[t0, t1], ...] switch background, ink and palette inside a graphite film
const mkColor = (PAL) => ({
  target: PAL.target_force_movement, undesired: PAL.undesired_effect, anchorage: PAL.anchorage_segment,
  moment: PAL.moment, reaction: PAL.reaction_force, white: '#ffffff', neutral: '#ffffff',
  cr: PAL.centre_of_resistance, crot: PAL.centre_of_rotation ?? '#ffffff', ghost: PAL.planned_ghost,
  contact: PAL.contact_area ?? PAL.target_force_movement,
});
const COLOR_G = mkColor({ ...PAL0, ...(PAL0.on_graphite ?? {}) }), COLOR_P = mkColor(PAL0);


// ---- pearl background (studio_v1 proposal; graphite = legacy brand.js, unchanged) ----------------------
let pearlCanvas = null;
function pearlBackground() {
  if (pearlCanvas) return pearlCanvas;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d'); const g = BRANDCFG.backgrounds.pearl_light.gradient;
  const r = x.createRadialGradient(W / 2, H * 0.46, 0, W / 2, H / 2, Math.hypot(W, H) * 0.62);
  r.addColorStop(0, g[0]); r.addColorStop(0.5, g[1]); r.addColorStop(1, g[2]);
  x.fillStyle = r; x.fillRect(0, 0, W, H);
  pearlCanvas = c; return c;
}
const isPearlSpec = spec.background === 'pearl';
let isPearl = isPearlSpec, COLOR = isPearl ? COLOR_P : COLOR_G;
let textColor = isPearl ? '#1d2633' : '#ffffff';

// ---- plates ------------------------------------------------------------------------------------------
const imgCache = new Map();
function loadImage(src) {
  if (imgCache.has(src)) return imgCache.get(src);
  const p = new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = src; });
  imgCache.set(src, p); return p;
}
function plateSrc(p, t) {
  if (!p.frames) return p.src;
  const n = p.count; const u = clamp01((t - (p.from ?? 0)) / ((p.to ?? spec.duration) - (p.from ?? 0)));
  const i = (p.start ?? 0) + Math.min(n - 1, Math.floor(u * (n - 1) + 0.5));
  return p.frames.replace('%04d', String(i).padStart(4, '0'));
}
async function preload() {
  const all = [];
  for (const p of spec.plates || []) {
    if (p.frames) for (let i = p.start ?? 0; i < (p.start ?? 0) + p.count; i++) all.push(loadImage(p.frames.replace('%04d', String(i).padStart(4, '0'))));
    else all.push(loadImage(p.src));
  }
  await Promise.all(all);
  await document.fonts.load('700 80px Montserrat'); await document.fonts.load('500 28px Inter');
  await document.fonts.load('700 80px Montserrat', 'Элайнер');
}

// ---- headline styles ----------------------------------------------------------------------------------
const FONT = (w) => (px) => `${w} ${px}px Montserrat, system-ui, sans-serif`;
const ROW_Y = (row) => 1420 + row * 120;   // lower third, above the Reels bottom safe zone (360 px)

function drawKinetic(k, s) {
  const size = k.size ?? 84, font = FONT(800);
  const px = fitFontPx(ctx, k.text, size, font, s.tracking, SAFE_TEXT_WIDTH);
  const [dx, dy] = k.dir ?? [0, 1];
  ctx.save();
  ctx.globalAlpha = s.alpha; ctx.font = font(px); ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  if ('letterSpacing' in ctx) ctx.letterSpacing = `${s.tracking}px`;
  const y = ROW_Y(k.row ?? 0) + dy * s.drift * 0.6, x = W / 2 + dx * s.drift * 0.6;
  ctx.translate(x, y); ctx.scale(s.scale, s.scale);
  // directional reveal (mask grows from the entry side)
  const m = ctx.measureText(k.text).width;
  ctx.beginPath(); ctx.rect(-m / 2 - 40, -px * 1.1, (m + 80) * s.reveal, px * 1.5); ctx.clip();
  if (s.blur > 0.01) { ctx.globalAlpha = s.alpha * 0.25 * s.blur; ctx.fillStyle = COLOR[k.color] ?? textColor; ctx.fillText(k.text, -dx * 14 * s.blur, -dy * 14 * s.blur); ctx.globalAlpha = s.alpha; }
  ctx.shadowColor = isPearl ? 'rgba(255,255,255,0.6)' : 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 12;
  ctx.fillStyle = k.color && k.color !== 'white' ? COLOR[k.color] : textColor;
  ctx.fillText(k.text, 0, 0);
  ctx.restore();
}

function drawUnderline(k, s, t) {
  const size = k.size ?? 76, font = FONT(700);
  const px = fitFontPx(ctx, k.text, size, font, 3, SAFE_TEXT_WIDTH);
  ctx.save(); ctx.globalAlpha = s.alpha; ctx.font = font(px); ctx.textAlign = 'center';
  if ('letterSpacing' in ctx) ctx.letterSpacing = '3px';
  const y = ROW_Y(k.row ?? 0) - 12 * (1 - s.reveal);
  ctx.fillStyle = textColor; ctx.shadowColor = isPearl ? 'rgba(255,255,255,0.5)' : 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 10;
  ctx.fillText(k.text, W / 2, y);
  const m = ctx.measureText(k.text).width;
  const u = easeOut(clamp01((t - k.at - 0.25) / 0.5));
  ctx.shadowBlur = 0; ctx.fillStyle = COLOR[k.color] ?? COLOR.target;
  ctx.fillRect(W / 2 - m / 2, y + 22, m * u, 8);
  ctx.restore();
}

function drawQuestion(k, s, t) {
  // two-line clinical question: line 1 neutral small caps, line 2 large accent, "?" settles last
  const [l1, l2] = k.text.split('|');
  ctx.save(); ctx.globalAlpha = s.alpha; ctx.textAlign = 'center';
  ctx.shadowColor = isPearl ? 'rgba(255,255,255,0.5)' : 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 10;
  const f1 = FONT(600), p1 = fitFontPx(ctx, l1, 46, f1, 6);
  ctx.font = f1(p1); if ('letterSpacing' in ctx) ctx.letterSpacing = '6px';
  ctx.fillStyle = isPearl ? '#4a5566' : '#c9d4e3'; ctx.fillText(l1, W / 2, ROW_Y(k.row ?? 0) - 70 + 10 * (1 - s.reveal));
  const f2 = FONT(800), p2 = fitFontPx(ctx, l2 + '?', k.size ?? 92, f2, 2);
  ctx.font = f2(p2); if ('letterSpacing' in ctx) ctx.letterSpacing = '2px';
  const m2 = ctx.measureText(l2).width, mq = ctx.measureText('?').width, x0 = W / 2 - (m2 + mq) / 2;
  const q = smooth(clamp01((t - k.at - 0.45) / 0.35));
  ctx.textAlign = 'left'; ctx.fillStyle = COLOR[k.color] ?? COLOR.target;
  ctx.fillText(l2, x0, ROW_Y(k.row ?? 0) + 40);
  if (q > 0.01) { ctx.globalAlpha = s.alpha * q; ctx.fillText('?', x0 + m2, ROW_Y(k.row ?? 0) + 40 - 30 * (1 - q)); }
  ctx.restore();
}

// ---- frame --------------------------------------------------------------------------------------------
const plateImages = new Map();
function drawPlate(p, t) {
  const a0 = p.from ?? 0, a1 = p.to ?? spec.duration;
  if (t < a0 || t > a1) return;
  const a = Math.min(smooth((t - a0) / (p.fadeIn ?? 0.001)), 1 - smooth((t - (a1 - (p.fadeOut ?? 0))) / Math.max(p.fadeOut ?? 0, 1e-3)));
  const im = plateImages.get(plateSrc(p, t)); if (!im) return;
  let x = p.x ?? 0, y = p.y ?? 0, w = p.w ?? W, h = p.h ?? H;
  if (p.zoom) {   // Phase 1.1 animatic: slow push-in/out [z0, z1] about focus [fx, fy] (px) over from..to
    const u = smooth(clamp01((t - a0) / Math.max(a1 - a0, 1e-3)));
    const z = p.zoom[0] + (p.zoom[1] - p.zoom[0]) * u; const [fx, fy] = p.focus ?? [x + w / 2, y + h / 2];
    x = fx - (fx - x) * z; y = fy - (fy - y) * z; w *= z; h *= z;
  }
  ctx.save(); ctx.globalAlpha = a;
  if (p.feather) ctx.drawImage(featheredPlate(im, w, h, p.feather), x, y, w, h);
  else ctx.drawImage(im, x, y, w, h);
  ctx.restore();
}

// Vertical soft mask: the plate fades to transparent over `feather` px at its top and bottom edges, so anatomy never
// ends in a hard cut and never enters the top-line band (brand: top ~200 px is reserved for CK BIOMECHANICS).
const featherCache = new Map();
function featheredPlate(im, w, h, feather) {
  const key = `${im.src}|${w}|${h}|${feather}`;
  if (featherCache.has(key)) return featherCache.get(key);
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); g.drawImage(im, 0, 0, w, h);
  const top = Array.isArray(feather) ? feather[0] : feather, bot = Array.isArray(feather) ? feather[1] : feather;
  const grad = g.createLinearGradient(0, 0, 0, h);
  // first half of each feather is fully clear, second half ramps to opaque (no ghost of anatomy under the top line)
  const tf = Math.min(top / h, 0.5), bf = Math.min(bot / h, 0.5);
  grad.addColorStop(0, 'rgba(0,0,0,0)'); grad.addColorStop(tf * 0.5, 'rgba(0,0,0,0)'); grad.addColorStop(tf, 'rgba(0,0,0,1)');
  grad.addColorStop(1 - bf, 'rgba(0,0,0,1)'); grad.addColorStop(1 - bf * 0.5, 'rgba(0,0,0,0)'); grad.addColorStop(1, 'rgba(0,0,0,0)');
  g.globalCompositeOperation = 'destination-in'; g.fillStyle = grad; g.fillRect(0, 0, w, h);
  if (featherCache.size > 8) featherCache.clear();
  featherCache.set(key, c); return c;
}

// ---- anchored scientific labels (Phase 1) --------------------------------------------------------------
function drawLabel(L, t) {
  const s = keywordState(L, t); if (!s) return;
  const px = L.size ?? 36, font = FONT(700)(px);
  ctx.save(); ctx.globalAlpha = s.alpha; ctx.font = font; ctx.textBaseline = 'middle';
  ctx.textAlign = L.align ?? 'left';
  if ('letterSpacing' in ctx) ctx.letterSpacing = '1px';
  const col = L.color && L.color !== 'white' ? (COLOR[L.color] ?? L.color) : textColor;
  if (L.leader) {
    // leader starts at the end of the text nearest the anchor, never through the text
    const m = ctx.measureText(L.text).width, al = L.align ?? 'left';
    const xl = al === 'left' ? L.x : (al === 'right' ? L.x - m : L.x - m / 2), xr = xl + m;
    const x0 = L.leader[0] < xl ? xl - 12 : (L.leader[0] > xr ? xr + 12 : (xl + xr) / 2);
    const y0 = L.leader[0] >= xl && L.leader[0] <= xr ? L.y + (L.leader[1] > L.y ? px * 0.7 : -px * 0.7) : L.y;
    ctx.strokeStyle = col; ctx.lineWidth = 3; ctx.lineCap = 'round';
    ctx.shadowColor = isPearl ? 'rgba(255,255,255,0.7)' : 'rgba(0,0,0,0.7)'; ctx.shadowBlur = 6;
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(L.leader[0], L.leader[1]); ctx.stroke();
    ctx.beginPath(); ctx.arc(L.leader[0], L.leader[1], 6, 0, Math.PI * 2); ctx.fillStyle = col; ctx.fill();
  }
  ctx.shadowColor = isPearl ? 'rgba(255,255,255,0.75)' : 'rgba(0,0,0,0.75)'; ctx.shadowBlur = 10;
  ctx.fillStyle = col; ctx.fillText(L.text, L.x, L.y);
  ctx.restore();
}

function state(t) {
  return (spec.keywords || []).map((k) => ({ text: k.text, alpha: keywordState(k, t)?.alpha ?? 0 }));
}

function renderTime(t) {
  isPearl = isPearlSpec || (spec.pearl_spans || []).some(([a, b]) => t >= a && t < b);
  COLOR = isPearl ? COLOR_P : COLOR_G; textColor = isPearl ? '#1d2633' : '#ffffff';
  ctx.drawImage(isPearl ? pearlBackground() : backgroundCanvas(), 0, 0, W, H);
  for (const p of spec.plates || []) drawPlate(p, t);
  if (spec.top !== false) {
    if (!isPearl) drawTopCaption(ctx, 1, W);          // legacy, unchanged
    else {                                             // pearl proposal: same TOP geometry, dark ink (pending approval)
      ctx.save(); ctx.font = TOP.font; ctx.textAlign = 'center'; if ('letterSpacing' in ctx) ctx.letterSpacing = `${TOP.spacing}px`;
      ctx.fillStyle = '#2a3442'; ctx.fillText(TOP.text, W / 2 + TOP.spacing / 2, TOP.baseline); ctx.restore();
    }
  }
  for (const k of spec.keywords || []) {
    const s = keywordState(k, t); if (!s) continue;
    if (k.style === 'underline') drawUnderline(k, s, t);
    else if (k.style === 'question') drawQuestion(k, s, t);
    else drawKinetic(k, s);
  }
  for (const L of spec.labels || []) drawLabel(L, t);
  if (spec.outro && t >= spec.outro.start) drawOutro(ctx, t - spec.outro.start);
}

await preload();
for (const src of imgCache.keys()) plateImages.set(src, await imgCache.get(src));
window.CK = {
  duration: spec.duration, fps: spec.fps ?? 30,
  renderTime, renderFrame: (i) => renderTime(i / (spec.fps ?? 30)), state,
  grab: (mime = 'image/png', q) => cvs.toDataURL(mime, q),
};
renderTime(params.has('t') ? +params.get('t') : 0);
window.ready = true;
