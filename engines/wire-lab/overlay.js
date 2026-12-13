// CK WIRE LAB — 2D overlay primitives projected from 3D (force vectors, moment arcs, bend markers, dimension lines,
// trajectories). Drawn on the output canvas after the WebGL pass so they stay crisp and never hide behind metal.
// Colour semantics come from the caller (studio config/brand.json: legacy_phase1 + on_graphite).
import * as THREE from 'three';

const V = new THREE.Vector3();
/** Project a world point to canvas pixels. */
export function project(camera, p, W, H) {
  V.set(p.x, p.y, p.z ?? 0).project(camera);
  return { x: (V.x + 1) / 2 * W, y: (1 - V.y) / 2 * H, behind: V.z > 1 };
}
/** Pixels per mm at a world point (for sizing overlays in mm). */
export function pxPerMm(camera, p, W, H) {
  const a = project(camera, p, W, H), b = project(camera, { x: p.x + 1, y: p.y, z: p.z ?? 0 }, W, H), c = project(camera, { x: p.x, y: p.y + 1, z: p.z ?? 0 }, W, H);
  return (Math.hypot(b.x - a.x, b.y - a.y) + Math.hypot(c.x - a.x, c.y - a.y)) / 2;
}

function head(x, ax, ay, dx, dy, size, color) {
  const l = Math.hypot(dx, dy) || 1, ux = dx / l, uy = dy / l;
  x.fillStyle = color; x.beginPath();
  x.moveTo(ax + ux * size * 0.35, ay + uy * size * 0.35);
  x.lineTo(ax - ux * size + -uy * size * 0.55, ay - uy * size + ux * size * 0.55);
  x.lineTo(ax - ux * size * 0.62, ay - uy * size * 0.62);
  x.lineTo(ax - ux * size - -uy * size * 0.55, ay - uy * size - ux * size * 0.55);
  x.closePath(); x.fill();
}

/** Straight force arrow from a (px) toward direction d (px vector) of length len. */
export function arrow(x, a, d, len, { color = '#4AA3FF', width = 9, alpha = 1, headSize = 30, glow = true } = {}) {
  if (alpha <= 0.01 || len < 2) return;
  const l = Math.hypot(d.x, d.y) || 1, ux = d.x / l, uy = d.y / l, bx = a.x + ux * len, by = a.y + uy * len;
  x.save(); x.globalAlpha = alpha; x.lineCap = 'round';
  if (glow) { x.shadowColor = color; x.shadowBlur = 18; }
  x.strokeStyle = color; x.lineWidth = width; x.beginPath(); x.moveTo(a.x, a.y); x.lineTo(bx - ux * headSize * 0.6, by - uy * headSize * 0.6); x.stroke();
  head(x, bx, by, ux, uy, headSize, color); x.restore();
}

/** Moment arc around centre c (px), radius r, from angle a0 sweeping `sweep` rad (sign = direction on screen). */
export function momentArc(x, c, r, a0, sweep, { color = '#4AA3FF', width = 8, alpha = 1, headSize = 26 } = {}) {
  if (alpha <= 0.01 || Math.abs(sweep) < 0.05) return;
  const a1 = a0 + sweep;
  x.save(); x.globalAlpha = alpha; x.lineCap = 'round'; x.shadowColor = color; x.shadowBlur = 16;
  x.strokeStyle = color; x.lineWidth = width; x.beginPath();
  const back = Math.sign(sweep) * (headSize * 0.55 / r);
  x.arc(c.x, c.y, r, a0, a1 - back, sweep < 0); x.stroke();
  const ex = c.x + r * Math.cos(a1), ey = c.y + r * Math.sin(a1), tx = -Math.sin(a1) * Math.sign(sweep), ty = Math.cos(a1) * Math.sign(sweep);
  head(x, ex, ey, tx, ty, headSize, color); x.restore();
}

/** Bend marker: glowing ring at the bend point + curved arrow showing which way the free end turns. */
export function bendMarker(x, p, { r = 26, alpha = 1, color = '#4AA3FF', dir = 1, start = 0, pulse = 0 } = {}) {
  if (alpha <= 0.01) return;
  x.save(); x.globalAlpha = alpha;
  const g = x.createRadialGradient(p.x, p.y, 0, p.x, p.y, r * 1.8); g.addColorStop(0, 'rgba(74,163,255,0.55)'); g.addColorStop(1, 'rgba(74,163,255,0)');
  x.fillStyle = g; x.beginPath(); x.arc(p.x, p.y, r * 1.8, 0, 7); x.fill();
  x.strokeStyle = color; x.lineWidth = 4; x.beginPath(); x.arc(p.x, p.y, r * (0.55 + 0.12 * pulse), 0, 7); x.stroke();
  x.fillStyle = '#ffffff'; x.beginPath(); x.arc(p.x, p.y, 4.5, 0, 7); x.fill();
  x.restore();
  momentArc(x, p, r * 2.1, start, dir * 1.25, { color, width: 5, alpha: alpha * 0.95, headSize: 20 });
}

/** Dimension line between two px points with end ticks and a centred label. */
export function dimension(x, a, b, label, { color = 'rgba(235,242,255,0.92)', alpha = 1, offset = 0, font = '600 30px Montserrat, sans-serif' } = {}) {
  if (alpha <= 0.01) return;
  const dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1, nx = -dy / l * offset, ny = dx / l * offset;
  const A = { x: a.x + nx, y: a.y + ny }, B = { x: b.x + nx, y: b.y + ny }, tx = -dy / l * 12, ty = dx / l * 12;
  x.save(); x.globalAlpha = alpha; x.strokeStyle = color; x.lineWidth = 2.5;
  x.beginPath(); x.moveTo(A.x, A.y); x.lineTo(B.x, B.y); x.moveTo(A.x - tx, A.y - ty); x.lineTo(A.x + tx, A.y + ty); x.moveTo(B.x - tx, B.y - ty); x.lineTo(B.x + tx, B.y + ty); x.stroke();
  x.font = font; x.textAlign = 'center'; x.textBaseline = 'middle'; x.shadowColor = 'rgba(0,0,0,0.9)'; x.shadowBlur = 10; x.fillStyle = '#ffffff';
  x.fillText(label, (A.x + B.x) / 2 + Math.sign(offset || 1) * nx * 0.0 + (Math.abs(dx) > Math.abs(dy) ? 0 : (offset < 0 ? -58 : 58)), (A.y + B.y) / 2 + (Math.abs(dx) > Math.abs(dy) ? (offset < 0 ? -26 : 26) : 0));
  x.restore();
}

/** Dotted trajectory through px points. */
export function trail(x, pts, { color = '#4AA3FF', alpha = 1, width = 4, dash = [2, 12] } = {}) {
  if (alpha <= 0.01 || pts.length < 2) return;
  x.save(); x.globalAlpha = alpha; x.strokeStyle = color; x.lineWidth = width; x.lineCap = 'round'; x.setLineDash(dash);
  x.beginPath(); pts.forEach((p, i) => (i ? x.lineTo(p.x, p.y) : x.moveTo(p.x, p.y))); x.stroke(); x.restore();
}

/** Thin axis line (long axis of a tooth). */
export function axisLine(x, a, b, { color = 'rgba(255,255,255,0.9)', alpha = 1, width = 3, dash = null, extend = 0.12 } = {}) {
  if (alpha <= 0.01) return;
  const dx = b.x - a.x, dy = b.y - a.y;
  x.save(); x.globalAlpha = alpha; x.strokeStyle = color; x.lineWidth = width; if (dash) x.setLineDash(dash);
  x.beginPath(); x.moveTo(a.x - dx * extend, a.y - dy * extend); x.lineTo(b.x + dx * extend, b.y + dy * extend); x.stroke(); x.restore();
}
