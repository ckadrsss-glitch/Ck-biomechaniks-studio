// 2D layer: brand label, kinetic typography, measuring instruments, large formulas.
import * as THREE from 'three';
import { drawOutro } from './brand.js';
import { clamp, ease, easeOut, lerp, track } from './director.js';

const FONT = 'Montserrat, system-ui, sans-serif';
const MONO = 'Montserrat, system-ui, sans-serif';
const win = (t, a, b, fi = 0.35, fo = 0.35) => clamp((t - a) / fi) * clamp((b - t) / fo);
const prog = (t, a, d) => easeOut((t - a) / d);
// Russian edition: decimal comma
const fmt = (v, d = 1) => (v < -0.00001 ? '−' : '') + Math.abs(v).toFixed(d).replace('.', ',');

export class Overlay {
  constructor(canvas, W, H, res) { this.c = canvas; this.W = W; this.H = H; this.res = res; canvas.width = W * res; canvas.height = H * res; this.g = canvas.getContext('2d'); }

  // ------------------------------------------------------------ primitives
  font(size, weight) { this.g.font = `${weight} ${size}px ${FONT}`; }
  text(s, x, y, o = {}) {
    const g = this.g; g.save(); this.font(o.size || 32, o.weight || 600);
    g.globalAlpha = o.alpha ?? 1; g.fillStyle = o.color || '#fff'; g.textAlign = o.align || 'left'; g.textBaseline = o.base || 'alphabetic';
    if ('letterSpacing' in g) g.letterSpacing = (o.tracking || 0) + 'px';
    if (o.glow) { g.shadowColor = o.glow; g.shadowBlur = o.glowR || 22; }
    if (o.shadow !== false) { g.shadowColor = o.glow || 'rgba(0,0,0,0.55)'; g.shadowBlur = o.glow ? (o.glowR || 22) : 14; }
    g.fillText(s, x, y); g.restore();
  }
  width(s, size, weight, tracking = 0) { const g = this.g; this.font(size, weight); if ('letterSpacing' in g) g.letterSpacing = tracking + 'px'; const w = g.measureText(s).width; if ('letterSpacing' in g) g.letterSpacing = '0px'; return w; }
  // word-by-word reveal; tokens [{w, c, glue}]
  kinetic(tokens, t, t0, t1, x, y, o = {}) {
    if (t < t0 || t > t1 + 0.01) return;
    const size = o.size || 72, weight = o.weight || 700, tr = o.tracking ?? 0, sp = size * 0.3;
    const ws = tokens.map((k) => this.width(k.w, size, weight, tr));
    const total = ws.reduce((a, b) => a + b, 0) + sp * (tokens.filter((k) => !k.glue).length - 1);
    let cx = o.align === 'left' ? x : x - total / 2;
    const out = clamp((t1 - t) / 0.3);
    tokens.forEach((k, i) => {
      if (k.glue) cx -= sp;
      const kk = easeOut((t - t0 - (k.at ?? i * (o.stagger ?? 0.1))) / 0.4);
      if (kk > 0.001) {
        const g = this.g; g.save(); g.beginPath(); g.rect(cx - 12, y - size * 1.1, ws[i] + 24, size * 1.45); g.clip();
        this.text(k.w, cx, y + (1 - kk) * size * 0.8, { size, weight, color: k.c || o.color || '#fff', alpha: kk * out, tracking: tr });
        g.restore();
      }
      cx += ws[i] + sp;
    });
  }
  line(a, b, col, w = 3, alpha = 1, glow = true, dash = null) {
    const g = this.g; g.save(); g.globalAlpha = alpha; g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'round';
    if (glow) { g.shadowColor = col; g.shadowBlur = 12; } if (dash) g.setLineDash(dash);
    g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke(); g.restore();
  }
  poly(pts, col, w = 4, alpha = 1, k = 1) {
    if (pts.length < 2 || k <= 0) return; const g = this.g; g.save(); g.globalAlpha = alpha; g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'round'; g.lineJoin = 'round'; g.shadowColor = col; g.shadowBlur = 16;
    const n = (pts.length - 1) * clamp(k), i0 = Math.floor(n);
    g.beginPath(); g.moveTo(pts[0].x, pts[0].y); for (let i = 1; i <= i0; i++) g.lineTo(pts[i].x, pts[i].y);
    if (i0 < pts.length - 1) { const f = n - i0; g.lineTo(lerp(pts[i0].x, pts[i0 + 1].x, f), lerp(pts[i0].y, pts[i0 + 1].y, f)); }
    g.stroke(); g.restore();
  }
  dot(p, col, r = 6, alpha = 1) { const g = this.g; g.save(); g.globalAlpha = alpha; g.fillStyle = '#fff'; g.shadowColor = col; g.shadowBlur = 14; g.beginPath(); g.arc(p.x, p.y, r, 0, 7); g.fill(); g.lineWidth = 2.5; g.strokeStyle = col; g.stroke(); g.restore(); }
  // calliper: two jaws close in on the end points a, b; beam offset by `off` px along the normal
  caliper(a, b, col, k, label, off = -46, alpha = 1, size = 30) {
    if (k <= 0 || alpha <= 0) return;
    const dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy) || 1, u = { x: dx / L, y: dy / L }, n = { x: -u.y, y: u.x };
    const open = (1 - easeOut(k)) * 34;
    const A = { x: a.x - u.x * open, y: a.y - u.y * open }, B = { x: b.x + u.x * open, y: b.y + u.y * open };
    const Ab = { x: A.x + n.x * off, y: A.y + n.y * off }, Bb = { x: B.x + n.x * off, y: B.y + n.y * off };
    this.line(A, Ab, col, 2.5, alpha); this.line(B, Bb, col, 2.5, alpha);
    this.line(Ab, Bb, col, 3, alpha);
    if (k > 0.85) { this.dot(a, col, 5.5, alpha); this.dot(b, col, 5.5, alpha); }
    if (label && k > 0.7) {
      const m = { x: (Ab.x + Bb.x) / 2 + n.x * Math.sign(off) * 26, y: (Ab.y + Bb.y) / 2 + n.y * Math.sign(off) * 26 };
      this.text(label, m.x, m.y, { size, weight: 700, color: col, align: 'center', base: 'middle', alpha: alpha * clamp((k - 0.7) / 0.3) });
    }
  }
  caliperH(a, b, col, k, label, dir = 1, alpha = 1, size = 28, gap = 42) {
    if (k <= 0 || alpha <= 0) return;
    const yb = dir > 0 ? Math.max(a.y, b.y) + gap : Math.min(a.y, b.y) - gap;
    const xl = Math.min(a.x, b.x), xr = Math.max(a.x, b.x), L = a.x < b.x ? a : b, R = a.x < b.x ? b : a;
    const open = (1 - easeOut(k)) * 34;
    this.line({ x: L.x - open, y: L.y }, { x: L.x - open, y: yb + dir * 8 }, col, 2.5, alpha);
    this.line({ x: R.x + open, y: R.y }, { x: R.x + open, y: yb + dir * 8 }, col, 2.5, alpha);
    this.line({ x: xl - open, y: yb }, { x: xr + open, y: yb }, col, 3.2, alpha);
    if (k > 0.85) { this.dot(L, col, 5.5, alpha); this.dot(R, col, 5.5, alpha); }
    if (label && k > 0.7) this.text(label, (xl + xr) / 2, yb + dir * (size * 0.95), { size, weight: 700, color: col, align: 'center', base: 'middle', alpha: alpha * clamp((k - 0.7) / 0.3) });
  }
  fraction(num, den, x, y, o) { // returns width; x = left, y = bar
    const size = o.size, wn = this.width(num, size, o.weight || 700), wd = this.width(den, size, o.weight || 700), w = Math.max(wn, wd) + 24;
    this.text(num, x + w / 2, y - size * 0.28, { ...o, align: 'center' }); this.text(den, x + w / 2, y + size * 1.02, { ...o, align: 'center' });
    const g = this.g; g.save(); g.globalAlpha = o.alpha ?? 1; g.fillStyle = o.color || '#fff'; g.fillRect(x, y + size * 0.08, w, Math.max(3, size * 0.06)); g.restore();
    return w;
  }
  // big centred formula row: parts = [{frac:[n,d]} | {txt}] ; colours per part
  formula(parts, cx, y, size, alpha, kReveal = 1) {
    const gap = size * 0.3; let total = 0;
    const ws = parts.map((p) => p.frac ? Math.max(this.width(p.frac[0], size, 700), this.width(p.frac[1], size, 700)) + 24 : this.width(p.txt, size, p.weight || 700));
    total = ws.reduce((a, b) => a + b, 0) + gap * (parts.length - 1);
    let x = cx - total / 2;
    parts.forEach((p, i) => {
      const a = alpha * clamp((kReveal * parts.length - i) / 1);
      if (a > 0) { if (p.frac) this.fraction(p.frac[0], p.frac[1], x, y, { size, color: p.c || '#fff', alpha: a }); else this.text(p.txt, x, y + size * 0.36, { size, weight: p.weight || 700, color: p.c || '#fff', alpha: a, glow: p.glow }); }
      x += ws[i] + gap;
    });
  }
  pill(x, y, s, col, o = {}) {
    const size = o.size || 26, h = size * 1.8, w = this.width(s, size, 700, o.tracking ?? 2) + 40;
    const g = this.g; g.save(); g.globalAlpha = o.alpha ?? 1; g.fillStyle = o.fill || 'rgba(14,16,20,0.66)'; g.strokeStyle = col; g.lineWidth = 2.5;
    g.beginPath(); g.roundRect(x - w / 2, y - h / 2, w, h, h / 2); g.fill(); g.stroke(); g.restore();
    this.text(s, x, y + 1, { size, weight: 700, color: o.textColor || col, align: 'center', base: 'middle', alpha: o.alpha ?? 1, tracking: o.tracking ?? 2, shadow: false });
  }

  // ------------------------------------------------------------ frame
  frame(t, s, X) {
    const g = this.g; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, this.c.width, this.c.height); g.setTransform(this.res, 0, 0, this.res, 0, 0);
    const { camera, ALL, upper, NUM, COL, effW } = X;
    const P = (v) => { const p = v.clone().project(camera); return { x: (p.x + 1) / 2 * this.W, y: (1 - p.y) / 2 * this.H }; };
    const Wt = (fdi, local) => local.clone().applyMatrix4(ALL[fdi].world);
    // contact (max-width) end points of a crown, following the approximal change shown on the rows
    const ends = (fdi) => {
      const t0 = ALL[fdi], u = t0.mesh.material.userData.u, dm = u.uMes.value, dd = u.uDis.value;
      return [P(Wt(fdi, t0.mesL.clone().setX(t0.mesL.x + dm))), P(Wt(fdi, t0.disL.clone().setX(t0.disL.x - dd)))];
    };
    const SP = COL.space, PR = COL.prop, RK = COL.risk, MUTE = '#cfd6dd';
    const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

    // scrims (brand navy) for headline / caption legibility
    { const gr = g.createLinearGradient(0, 0, 0, 520); gr.addColorStop(0, 'rgba(3,9,20,0.78)'); gr.addColorStop(1, 'rgba(3,9,20,0)'); g.fillStyle = gr; g.fillRect(0, 0, this.W, 520); }
    { const gr = g.createLinearGradient(0, 1380, 0, 1920); gr.addColorStop(0, 'rgba(3,9,20,0)'); gr.addColorStop(1, 'rgba(3,9,20,0.72)'); g.fillStyle = gr; g.fillRect(0, 1380, this.W, 540); }
    this.text('CK BIOMECHANICS', 540, 96, { size: 26, weight: 600, align: 'center', tracking: 8, alpha: 0.9 * clamp((72.6 - t) / 0.4) });
    // model disclaimer + source (measurement scenes)
    if (t > 7.4 && t < 62.4) {
      const a = win(t, 7.6, 62.3, 0.5, 0.4) * 0.62;
      this.text(t > 28.8 ? 'Условная учебная модель · Bolton WA. Angle Orthod. 1958;28:113–130' : 'Условная учебная модель', 540, 1896, { size: 19, weight: 500, align: 'center', alpha: a, color: MUTE, shadow: false });
    }

    // ---------- overjet: horizontal, from the labial face of 41 to the incisal edge of 11
    const ojLine = (k, col, label) => {
      if (k <= 0) return;
      const ue = Wt(11, new THREE.Vector3(0, 0, 0)), le = Wt(41, ALL[41].labL);
      const a = P(new THREE.Vector3(ue.x, ue.y, le.z)), b = P(ue);
      const bk = { x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k) };
      this.line({ x: a.x, y: a.y - 22 }, { x: a.x, y: a.y + 22 }, col, 3); this.line(a, bk, col, 4);
      if (k > 0.95) this.line({ x: b.x, y: b.y - 22 }, { x: b.x, y: b.y + 22 }, col, 3);
      this.dot(a, col, 6); this.dot(bk, col, 6);
      if (label) this.pill((a.x + b.x) / 2, a.y + 78, label, col, { size: 24, alpha: clamp(k * 1.4) });
    };

    // ================================================= 01 TRIPLE HOOK 0–7  («Зубы выровнены, места достаточно…»)
    this.kinetic([{ w: 'STRAIGHT' }, { w: 'TEETH' }], t, 0.25, 6.8, 540, 230, { size: 92, weight: 800 });
    this.kinetic([{ w: '≠', c: RK }, { w: 'CORRECT' }, { w: 'OCCLUSION' }], t, 3.9, 6.8, 540, 338, { size: 80, weight: 800 });
    if (t > 4.5 && t < 7.0) ojLine(prog(t, 4.6, 0.7) * clamp((7.0 - t) / 0.3), RK, 'INCREASED OVERJET');

    // ================================================= 02 SPACE ANALYSIS 7–23.4
    this.kinetic([{ w: 'SPACE' }, { w: 'ANALYSIS', c: SP }], t, 7.7, 10.9, 540, 230, { size: 76, weight: 800 });
    if (t > 7.7 && t < 9.6) this.pill(540, 318, 'INITIAL MODEL', MUTE, { size: 22, alpha: win(t, 7.8, 9.5) });
    const segS = () => {
      const t14 = upper.teeth[14], t24 = upper.teeth[24], t16 = upper.teeth[16], t26 = upper.teeth[26];
      return { r: t14.s - t14.w / 2, l: t24.s - t24.w / 2, r6: t16.s + t16.w / 2, l6: t26.s + t26.w / 2 };
    };
    const UMw = upper.group.matrix;
    const archW = (sv, y = 0) => upper.archPoint(sv, y).applyMatrix4(UMw);
    const boundary = (sv, alpha, col = '#ffffff') => {
      const N = upper.arch.normal(sv); const A = upper.archPoint(sv, 1).addScaledVector(N, 9).applyMatrix4(UMw), B = upper.archPoint(sv, 1).addScaledVector(N, -9).applyMatrix4(UMw);
      this.line(P(A), P(B), col, 3, alpha, false);
    };
    const segLabel = (sv, txt, col, alpha, inset = -15) => { const N = upper.arch.normal(sv); const p = P(upper.archPoint(sv, 1).addScaledVector(N, inset).applyMatrix4(UMw)); this.pill(p.x, p.y, txt, col, { size: 20, alpha }); };
    const S = segS();
    if (t > 8.8 && t < 23.4) {
      const a = win(t, 8.8, 23.3, 0.4, 0.4) * (t > 11.0 && t < 20.2 ? clamp(Math.max(11.3 - t, t - 19.9) / 0.3) : 1);
      if (a > 0) {
        [[0, 8.9], [-S.r, 9.1], [S.l, 9.3], [-S.r6, 9.5], [S.l6, 9.7]].forEach(([sv, t0]) => boundary(sv, a * prog(t, t0, 0.4)));
        if (t < 15) {
          segLabel(-S.r / 2, 'R · ANT', SP, a * prog(t, 9.1, 0.4), 9);
          segLabel(S.l / 2, 'L · ANT', '#ffffff', a * prog(t, 9.3, 0.4) * 0.8, 9);
          segLabel(-(S.r + S.r6) / 2, 'R · POST', '#ffffff', a * prog(t, 9.5, 0.4) * 0.8, -13);
          segLabel((S.l + S.l6) / 2, 'L · POST', '#ffffff', a * prog(t, 9.7, 0.4) * 0.8, -13);
        }
      }
    }
    // available space: wire along the arch (midline → mesial of 14) «Измеряем доступное место в зубной дуге», then straightened to a ruler
    const wireN = 50;
    const straighten = track([[0, 0], [10.9, 0], [11.9, 1], [18.9, 1], [19.8, 0]], t);
    if (t > 9.4 && t < 20.3) {
      const wirePts = [];
      for (let i = 0; i <= wireN; i++) {
        const f = i / wireN, sv = -S.r * f, len = S.r * f;
        wirePts.push(P(archW(sv, -1.2).lerp(V3(12 - len, -38.6, 22), straighten)));
      }
      const k = prog(t, 9.5, 1.3) * clamp((20.3 - t) / 0.4);
      this.poly(wirePts, SP, 5, 1, k);
      if (k > 0.98) { this.dot(wirePts[0], SP, 7); this.dot(wirePts[wireN], SP, 7); }
      if (straighten > 0.98) {
        const a = clamp((t - 11.9) / 0.4) * clamp((18.9 - t) / 0.3);
        for (let mm = 0; mm <= Math.round(S.r); mm++) { const p = P(V3(12 - mm, -38.6, 22)); this.line({ x: p.x, y: p.y }, { x: p.x, y: p.y + (mm % 5 === 0 ? 16 : 8) }, SP, 2, a * 0.85, false); }
      }
      const lp = wirePts[Math.floor(wireN / 2)];
      if (t < 10.9) this.text('AVAILABLE', lp.x - 40, lp.y + 70, { size: 30, weight: 700, color: SP, alpha: prog(t, 10.0, 0.4) * clamp((10.9 - t) / 0.2), align: 'center', tracking: 3 });
      if (t > 11.9 && t < 18.9) {
        const p0 = P(V3(12, -38.6, 22)), p1 = P(V3(12 - S.r, -38.6, 22)), a = win(t, 11.95, 18.85);
        this.text('AVAILABLE', (p0.x + p1.x) / 2, p0.y + 64, { size: 30, weight: 700, color: SP, alpha: a, align: 'center', tracking: 3 });
        this.text(fmt(S.r) + ' mm', (p0.x + p1.x) / 2, p0.y + 116, { size: 52, weight: 800, color: SP, alpha: a, align: 'center' });
      }
    }
    // required: each crown measured as it leaves the arch, then the widths add up contact to contact
    if (t > 12.1 && t < 19.0) {
      const a = clamp((18.95 - t) / 0.3);
      [[11, 12.15], [12, 12.85], [13, 13.55]].forEach(([f, t0]) => { const [m, d] = ends(f); this.caliperH(m, d, '#ffffff', prog(t, t0, 0.45), fmt(ALL[f].md), 1, a, 34, 46); });
      const parts = [{ txt: '9,2', a: prog(t, 12.45, 0.35) }, { txt: '+ 7,0', a: prog(t, 13.15, 0.35) }, { txt: '+ 7,8', a: prog(t, 13.85, 0.35) }, { txt: '= 24,0 mm', a: prog(t, 14.75, 0.4) }];
      let x = 540 - (this.width('9,2 + 7,0 + 7,8 = 24,0 mm', 60, 800) / 2);
      for (const pp of parts) { this.text(pp.txt, x, 1640, { size: 60, weight: 800, alpha: pp.a * a }); x += this.width(pp.txt + ' ', 60, 800); }
      this.text('REQUIRED', 540, 1560, { size: 30, weight: 700, align: 'center', tracking: 4, alpha: prog(t, 12.45, 0.35) * a, color: '#dfe5ea' });
    }
    // comparison: the row (24,0) overruns the ruler (21,0) by 3,0 mm — at the canine end
    if (t > 15.0 && t < 19.0) {
      const a = win(t, 15.1, 18.95, 0.3, 0.3);
      const p21 = P(V3(12 - 21, -38.6, 22)), p24 = P(V3(12 - 24, -38.6, 22)), top = P(V3(12 - 21, -24, 22));
      g.save(); g.globalAlpha = a * 0.35; g.fillStyle = RK; g.fillRect(p24.x, top.y, p21.x - p24.x, p21.y - top.y + 30); g.restore();
      this.line({ x: p21.x, y: top.y }, { x: p21.x, y: p21.y + 30 }, RK, 3, a, true, [10, 8]);
      this.text('−3,0', (p21.x + p24.x) / 2, p21.y + 72, { size: 44, weight: 800, color: RK, align: 'center', alpha: a });
      this.formula([{ txt: '21' }, { txt: '−' }, { txt: '24' }, { txt: '=' }, { txt: '−3 mm', c: RK }], 540, 1770, 84, a * prog(t, 15.3, 0.4));
    }
    // where: «…но и где именно» — the deficit sits in one segment, the other three are 0,0
    if (t > 20.1 && t < 23.4) {
      const a = win(t, 20.2, 23.3);
      const pts = []; for (let i = 0; i <= 12; i++) pts.push(P(archW(-(S.r - 3 + 3 * i / 12), -1.2)));
      this.poly(pts, RK, 9, a, prog(t, 20.2, 0.5));
      const m = pts[6]; this.pill(m.x + 120, m.y - 10, '−3,0 mm', RK, { size: 26, alpha: a * prog(t, 20.5, 0.3) });
      segLabel(-S.r / 2, '−3,0', RK, a * prog(t, 20.4, 0.3), 9); segLabel(S.l / 2, '0,0', SP, a * prog(t, 20.7, 0.3), 9);
      segLabel(-(S.r + S.r6) / 2, '0,0', SP, a * prog(t, 20.9, 0.3), -13); segLabel((S.l + S.l6) / 2, '0,0', SP, a * prog(t, 21.1, 0.3), -13);
      this.kinetic([{ w: 'NOT' }, { w: 'ONLY' }, { w: 'HOW' }, { w: 'MUCH —' }], t, 20.15, 23.3, 540, 1590, { size: 50, weight: 700, color: '#dfe5ea' });
      this.kinetic([{ w: 'BUT' }, { w: 'WHERE', c: SP }], t, 21.95, 23.3, 540, 1700, { size: 80, weight: 800 });
    }

    // ================================================= 03 REHOOK 23.4–28.8  («Допустим, мы создали необходимое пространство…»)
    if (t > 23.8 && t < 26.4) {
      const a = win(t, 23.9, 26.3, 0.3, 0.3);
      const v = upper.teeth[14].s - upper.teeth[14].w / 2 - NUM.segReq; const zero = Math.abs(v) < 0.05;
      this.text('SPACE DISCREPANCY', 540, 1560, { size: 34, weight: 700, align: 'center', tracking: 4, alpha: a });
      this.text('= ' + (zero ? '0' : fmt(v)) + ' mm', 540, 1680, { size: 110, weight: 800, align: 'center', color: zero ? SP : RK, alpha: a });
    }
    if (t > 27.1 && t < 29.0) ojLine(prog(t, 27.2, 0.6) * clamp((29.0 - t) / 0.3), RK, 'INCREASED OVERJET');
    this.kinetic([{ w: 'ENOUGH' }, { w: 'SPACE.', c: SP }], t, 26.85, 28.85, 540, 230, { size: 84, weight: 800 });
    this.kinetic([{ w: 'SAME' }, { w: 'PROBLEM.', c: RK }], t, 27.35, 28.85, 540, 338, { size: 84, weight: 800 });

    // ================================================= 04 BOLTON 28.8–39.7
    this.kinetic([{ w: 'BOLTON' }, { w: 'ANALYSIS', c: PR }], t, 29.1, 32.3, 540, 230, { size: 76, weight: 800 });
    if (t > 30.1 && t < 31.4) { const [m, d] = ends(11); this.caliperH(m, d, PR, prog(t, 30.2, 0.6), '9,2 mm', 1, clamp((31.35 - t) / 0.3), 56, 140); this.text('MAX. MESIODISTAL WIDTH', 540, 1640, { size: 32, weight: 700, align: 'center', tracking: 3, alpha: win(t, 30.4, 31.3), color: '#e7ecf0' }); }
    // sequential highlight: one crown at a time (calliper + value), then it hands over to the next
    const bolt = (f, t0, size = 26, hold = 0.42) => { if (t < t0 || t > t0 + hold + 0.35) return; const [m, d] = ends(f); const up = Math.floor(f / 10) <= 2; this.caliperH(m, d, PR, prog(t, t0, 0.3), fmt(ALL[f].md), up ? 1 : -1, clamp((t0 + hold + 0.3 - t) / 0.3), size, 26); };
    [12, 21, 13, 22, 23].forEach((f, i) => bolt(f, 31.8 + i * 0.27));
    [41, 31, 42, 32, 43, 33].forEach((f, i) => bolt(f, 32.95 + i * 0.25));
    const rowTop = () => P(V3(0, 16.2, 46)).y, rowBot = () => P(V3(0, -16.2, 46)).y;
    const sumBar = (fdis, y, label, value, col, alpha, below) => {
      if (alpha <= 0) return;
      const xs = fdis.flatMap((f) => ends(f).map((p) => p.x)); const x0 = Math.min(...xs), x1 = Math.max(...xs);
      this.line({ x: x0, y }, { x: x1, y }, col, 5, alpha); this.line({ x: x0, y: y - 14 }, { x: x0, y: y + 14 }, col, 4, alpha); this.line({ x: x1, y: y - 14 }, { x: x1, y: y + 14 }, col, 4, alpha);
      this.text(label + '  ' + value, (x0 + x1) / 2, y + (below ? 56 : -28), { size: 40, weight: 800, color: col, align: 'center', alpha });
    };
    const U6 = [13, 12, 11, 21, 22, 23], L6 = [43, 42, 41, 31, 32, 33];
    if (t > 34.8 && t < 37.2) {
      const a = win(t, 34.9, 37.1);
      sumBar(U6, rowTop(), 'Σ UPPER 6', '48,0 mm', PR, a);
      sumBar(L6, rowBot(), 'Σ LOWER 6', '35,0 mm', PR, a * prog(t, 35.1, 0.3), true);
    }
    if (t > 34.9 && t < 37.3) {
      const a = win(t, 35.0, 37.2);
      this.text('ANTERIOR RATIO', 540, 1500, { size: 34, weight: 800, align: 'center', tracking: 4, color: PR, alpha: a });
      this.formula([{ frac: ['LOWER 6', 'UPPER 6'] }, { txt: '× 100 %' }], 540, 1590, 56, a, prog(t, 35.0, 0.7));
      this.text('mean  77,2 %', 540, 1780, { size: 50, weight: 800, align: 'center', alpha: a * prog(t, 35.7, 0.4), color: PR });
      this.text('Bolton, 1958', 540, 1826, { size: 22, weight: 600, align: 'center', alpha: a * prog(t, 35.9, 0.4) * 0.8, color: MUTE });
    }
    if (t > 38.2 && t < 40.5) {
      const a = win(t, 38.3, 40.4);
      const U12 = [16, 15, 14, ...U6, 24, 25, 26], L12 = [46, 45, 44, ...L6, 34, 35, 36];
      sumBar(U12, rowTop(), 'Σ UPPER 12', '96,0 mm', PR, a);
      sumBar(L12, rowBot(), 'Σ LOWER 12', '86,0 mm', PR, a, true);
    }
    if (t > 37.6 && t < 40.6) {
      const a = win(t, 37.7, 40.5);
      this.text('OVERALL RATIO', 540, 1500, { size: 34, weight: 800, align: 'center', tracking: 4, color: PR, alpha: a });
      this.formula([{ frac: ['LOWER 12', 'UPPER 12'] }, { txt: '× 100 %' }], 540, 1590, 56, a, prog(t, 37.7, 0.7));
      this.text('mean  91,3 %', 540, 1780, { size: 50, weight: 800, align: 'center', alpha: a * prog(t, 38.4, 0.4), color: PR });
      this.text('first molar to first molar · Bolton, 1958', 540, 1826, { size: 22, weight: 600, align: 'center', alpha: a * 0.8, color: MUTE });
    }

    // ================================================= 05 CLINICAL REVEAL 39.7–62.3
    // «…верхних передних зубов составляет 48 миллиметров, нижних — 35»
    if (t > 42.8 && t < 52.6) {
      const a = clamp((52.5 - t) / 0.35);
      sumBar(U6, rowTop(), 'Σ UPPER 6', '48 mm', PR, a * prog(t, 42.95, 0.35));
      sumBar(L6, rowBot(), 'Σ LOWER 6', '35 mm', PR, a * prog(t, 44.55, 0.35), true);
    }
    // «Получаем 72,9 процента вместо референсных 77,2»
    if (t > 46.3 && t < 52.6) {
      const a = clamp((52.5 - t) / 0.35) * prog(t, 46.4, 0.4);
      this.formula([{ frac: ['35', '48'] }, { txt: '× 100 %' }], 540, 1480, 46, a);
      const k1 = prog(t, 46.95, 0.4), k2 = prog(t, 50.55, 0.4);
      const w1 = this.width('72,9 %', 132, 800), wv = this.width('vs', 46, 700), w2 = this.width('77,2 %', 96, 800);
      const tot = w1 + (wv + w2 + 60) * k2, x0 = 540 - tot / 2;
      this.text('72,9 %', x0, 1720, { size: 132, weight: 800, color: RK, alpha: a * k1 });
      if (k2 > 0) { this.text('vs', x0 + w1 + 24, 1710, { size: 46, weight: 700, color: MUTE, alpha: a * k2 }); this.text('77,2 %', x0 + w1 + wv + 52, 1714, { size: 96, weight: 800, color: PR, alpha: a * k2 }); }
      this.text('mean (Bolton, 1958) — a population reference, not an individual target', 540, 1800, { size: 22, weight: 600, align: 'center', color: MUTE, alpha: a * prog(t, 50.9, 0.4) });
    }
    // two alternative calculations of the same discrepancy
    const BY = 3.2;
    if (t > 52.3 && t < 55.7) {
      const a = win(t, 52.4, 55.6);
      const half = NUM.idealUpper6 / 2;
      const pL = P(V3(-half, BY, 46)), pR = P(V3(half, BY, 46)), qL = P(V3(-NUM.upper6 / 2, BY, 46)), qR = P(V3(NUM.upper6 / 2, BY, 46));
      const top = P(V3(0, 15, 46)).y;
      g.save(); g.globalAlpha = a * 0.3; g.fillStyle = RK; g.fillRect(qL.x, top, pL.x - qL.x, pL.y - top); g.fillRect(pR.x, top, qR.x - pR.x, pR.y - top); g.restore();
      this.line({ x: pL.x, y: top }, pL, RK, 3, a, true, [9, 7]); this.line({ x: pR.x, y: top }, pR, RK, 3, a, true, [9, 7]);
      const b = a * prog(t, 53.3, 0.4), hl = NUM.idealLower6 / 2;
      const lL = P(V3(-hl, -BY, 46)), lR = P(V3(hl, -BY, 46)), bot = P(V3(0, -14.5, 46)).y;
      this.line({ x: lL.x, y: bot }, lL, SP, 3, b, true, [9, 7]); this.line({ x: lR.x, y: bot }, lR, SP, 3, b, true, [9, 7]);
      this.text('UPPER · RELATIVE EXCESS', 540, 1470, { size: 26, weight: 800, align: 'center', tracking: 3, color: RK, alpha: a });
      this.formula([{ txt: '48' }, { txt: '−' }, { txt: '35 / 0,772' }, { txt: '=' }, { txt: '2,66 mm', c: RK }], 540, 1530, 54, a, prog(t, 52.4, 0.7));
      this.text('LOWER · RELATIVE DEFICIENCY', 540, 1660, { size: 26, weight: 800, align: 'center', tracking: 3, color: SP, alpha: b });
      this.formula([{ txt: '48 × 0,772' }, { txt: '−' }, { txt: '35' }, { txt: '=' }, { txt: '2,06 mm', c: SP }], 540, 1720, 54, b, prog(t, 53.3, 0.7));
      this.text('one discrepancy · two ways to express it', 540, 1830, { size: 24, weight: 600, align: 'center', color: MUTE, alpha: a * prog(t, 54.0, 0.4) });
    }
    // option A — IPR on the upper anteriors (approximal surfaces only; red = removed enamel)
    if (t > 55.5 && t < 57.9) {
      const a = win(t, 55.6, 57.8, 0.3, 0.3);
      this.pill(540, 300, 'OPTION A', SP, { size: 24, alpha: a });
      this.text('IPR · UPPER ANTERIORS', 540, 392, { size: 44, weight: 800, align: 'center', alpha: a, tracking: 1 });
      this.text('approximal enamel reduction', 540, 440, { size: 26, weight: 600, align: 'center', alpha: a * 0.9, color: '#e3e8ec' });
      this.text('2,66 mm = calculated discrepancy, not an IPR prescription', 540, 1800, { size: 24, weight: 600, align: 'center', alpha: a * prog(t, 56.2, 0.4), color: MUTE });
    }
    if (t > 57.35 && t < 58.3) { const a = win(t, 57.45, 58.2, 0.15, 0.25); this.text('OR', 540, 980, { size: 120, weight: 800, align: 'center', base: 'middle', alpha: a, glow: 'rgba(3,9,20,0.9)' }); }
    // option B — restorations on the lower anteriors (translucent material on the approximal surfaces)
    if (t > 57.8 && t < 60.3) {
      const a = win(t, 57.9, 60.2, 0.3, 0.3);
      this.pill(540, 1450, 'OPTION B', SP, { size: 24, alpha: a });
      this.text('RESTORATIONS · LOWER ANTERIORS', 540, 1545, { size: 40, weight: 800, align: 'center', alpha: a, tracking: 1 });
      this.text('approximal build-ups · calculated deficiency 2,06 mm', 540, 1595, { size: 26, weight: 600, align: 'center', alpha: a * 0.9, color: '#e3e8ec' });
    }
    // «Выбор зависит от клинической ситуации»
    if (t > 59.6 && t < 62.4) {
      const a = win(t, 59.7, 62.3);
      this.kinetic([{ w: 'THE' }, { w: 'CHOICE', c: SP }, { w: 'DEPENDS' }, { w: 'ON' }], t, 59.65, 62.3, 540, 1600, { size: 62, weight: 800 });
      this.kinetic([{ w: 'THE' }, { w: 'CLINICAL' }, { w: 'SITUATION' }], t, 60.5, 62.3, 540, 1690, { size: 62, weight: 800 });
      this.text('morphology · esthetics · enamel · incisor position · full records', 540, 1780, { size: 24, weight: 600, align: 'center', alpha: a * prog(t, 61.0, 0.4), color: MUTE });
    }

    // ================================================= 06 CONCLUSION 62.3–75
    this.kinetic([{ w: 'SPACE', c: SP }, { w: '→' }, { w: 'HOW' }, { w: 'MUCH' }], t, 62.6, 69.9, 540, 230, { size: 66, weight: 800 });
    this.kinetic([{ w: 'BOLTON', c: PR }, { w: '→' }, { w: 'HOW' }, { w: 'WELL' }, { w: 'SIZES' }, { w: 'MATCH' }], t, 65.85, 69.9, 540, 320, { size: 50, weight: 800 });
    if (t > 62.6 && t < 64.6) this.pill(540, 1600, 'INITIAL MODEL', MUTE, { size: 22, alpha: win(t, 62.7, 64.5) });
    if (t > 64.6 && t < 70.0) {
      const a = win(t, 64.7, 69.9);
      this.pill(540, 1600, 'ILLUSTRATIVE OUTCOME', SP, { size: 22, alpha: a });
      this.text('one possible result of comprehensive orthodontic planning', 540, 1668, { size: 24, weight: 600, align: 'center', alpha: a * 0.9, color: '#e3e8ec' });
      this.text('the Bolton correction alone does not guarantee a normal overjet', 540, 1706, { size: 22, weight: 600, align: 'center', alpha: a * 0.8, color: MUTE });
    }
    if (t > 67.3 && t < 70.0) ojLine(prog(t, 67.4, 0.6) * clamp((70.0 - t) / 0.3), SP, 'OVERJET');
    this.kinetic([{ w: 'DIAGNOSE' }], t, 70.0, 72.7, 540, 1580, { size: 96, weight: 800 });
    this.kinetic([{ w: 'BEFORE' }, { w: 'YOU' }, { w: 'MOVE.', c: SP }], t, 70.35, 72.7, 540, 1690, { size: 80, weight: 800, stagger: 0.14 });
    // brand outro (brand.js): content dissolves into the unchanged navy background, CK circle, then BIOMECHANICS
    if (t >= 72.4) drawOutro(g, (t - 72.4) * (3.0 / 2.6), { w: this.W, h: this.H });

    if (!X.render) this.text(`final · ${t.toFixed(2)}s`, 1050, 1900, { size: 18, weight: 600, align: 'right', alpha: 0.5 });
  }

  // cover: clean model frame + title (rendered with ?cover=1)
  cover() {
    const g = this.g; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, this.c.width, this.c.height); g.setTransform(this.res, 0, 0, this.res, 0, 0);
    { const gr = g.createLinearGradient(0, 0, 0, 760); gr.addColorStop(0, 'rgba(3,9,20,0.92)'); gr.addColorStop(1, 'rgba(3,9,20,0)'); g.fillStyle = gr; g.fillRect(0, 0, this.W, 760); }
    { const gr = g.createLinearGradient(0, 1180, 0, 1920); gr.addColorStop(0, 'rgba(3,9,20,0)'); gr.addColorStop(1, 'rgba(3,9,20,0.9)'); g.fillStyle = gr; g.fillRect(0, 1180, this.W, 740); }
    this.text('CK BIOMECHANICS', 540, 96, { size: 26, weight: 600, align: 'center', tracking: 8, alpha: 0.9 });
    this.text('MODEL ANALYSIS', 540, 300, { size: 58, weight: 700, align: 'center', tracking: 10, color: '#dfe5ea' });
    const w1 = this.width('SPACE', 104, 800), w2 = this.width('&', 104, 800), w3 = this.width('BOLTON', 104, 800), sp = 34, tot = w1 + w2 + w3 + 2 * sp;
    let x = 540 - tot / 2;
    this.text('SPACE', x, 450, { size: 104, weight: 800, color: '#2de2d0' }); x += w1 + sp;
    this.text('&', x, 450, { size: 104, weight: 800 }); x += w2 + sp;
    this.text('BOLTON', x, 450, { size: 104, weight: 800, color: '#ff9a3c' });
    this.text('сколько места нужно · насколько размеры соответствуют', 540, 535, { size: 28, weight: 600, align: 'center', color: '#cfd6dd' });
  }
}
