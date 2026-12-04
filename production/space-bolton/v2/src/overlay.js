// 2D layer: brand label, kinetic typography, measuring instruments, large formulas.
import * as THREE from 'three';
import { drawLogo } from './brand.js';
import { clamp, ease, easeOut, lerp, track } from './director.js';

const FONT = 'Montserrat, system-ui, sans-serif';
const MONO = 'Montserrat, system-ui, sans-serif';
const win = (t, a, b, fi = 0.35, fo = 0.35) => clamp((t - a) / fi) * clamp((b - t) / fo);
const prog = (t, a, d) => easeOut((t - a) / d);
const fmt = (v, d = 1) => (v < -0.00001 ? '−' : '') + Math.abs(v).toFixed(d);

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
    const { camera, ALL, upper, lower, NUM, COL } = X;
    const P = (v) => { const p = v.clone().project(camera); return { x: (p.x + 1) / 2 * this.W, y: (1 - p.y) / 2 * this.H }; };
    const Wt = (fdi, local) => local.clone().applyMatrix4(ALL[fdi].world);
    const ends = (fdi) => { const t0 = ALL[fdi]; return [P(Wt(fdi, t0.mesL)), P(Wt(fdi, t0.disL))]; };
    const SP = COL.space, PR = COL.prop, RK = COL.risk;

    // scrim at the top for headline legibility
    { const gr = g.createLinearGradient(0, 0, 0, 520); gr.addColorStop(0, 'rgba(16,18,22,0.78)'); gr.addColorStop(1, 'rgba(16,18,22,0)'); g.fillStyle = gr; g.fillRect(0, 0, this.W, 520); }
    this.text('CK BIOMECHANICS', 540, 96, { size: 26, weight: 600, align: 'center', tracking: 8, alpha: 0.9 * clamp((72.4 - t) / 0.4) });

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

    // ================================================= 01 TRIPLE HOOK 0–7
    this.kinetic([{ w: 'STRAIGHT' }, { w: 'TEETH' }], t, 0.35, 6.8, 540, 230, { size: 92, weight: 800 });
    this.kinetic([{ w: '≠', c: RK }, { w: 'CORRECT' }, { w: 'OCCLUSION' }], t, 4.1, 6.8, 540, 338, { size: 80, weight: 800 });
    if (t > 4.4 && t < 7.2) ojLine(prog(t, 4.5, 0.7) * clamp((7.2 - t) / 0.3), RK, 'OVERJET');

    // ================================================= 02 SPACE ANALYSIS 7–31
    this.kinetic([{ w: 'SPACE' }, { w: 'ANALYSIS', c: SP }], t, 7.3, 11.4, 540, 230, { size: 76, weight: 800 });
    if (t > 7.3 && t < 9.6) this.pill(540, 318, 'INITIAL MODEL', '#cfd6dd', { size: 22, alpha: win(t, 7.4, 9.6) });
    // segments: boundaries at the midline, the mesial of 14/24 (= distal end of the anterior segments) and distal of 16/26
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
    if (t > 9.4 && t < 31.2) {
      const S = segS(); const a = win(t, 9.4, 31.0, 0.4, 0.4) * (t > 15.6 && t < 25.2 ? 0 : 1);
      if (a > 0) {
        [[0, 9.5], [-S.r, 9.9], [S.l, 10.3], [-S.r6, 10.7], [S.l6, 11.1]].forEach(([sv, t0]) => boundary(sv, a * prog(t, t0, 0.4)));
        if (t < 27.4) {
          segLabel(-S.r / 2, 'R · ANT', SP, a * prog(t, 9.9, 0.4), 9);
          segLabel(S.l / 2, 'L · ANT', '#ffffff', a * prog(t, 10.3, 0.4) * 0.8, 9);
          segLabel(-(S.r + S.r6) / 2, 'R · POST', '#ffffff', a * prog(t, 10.7, 0.4) * 0.8, -13);
          segLabel((S.l + S.l6) / 2, 'L · POST', '#ffffff', a * prog(t, 11.1, 0.4) * 0.8, -13);
        }
      }
    }
    // available space: wire along the arch (midline → mesial of 14), then straightened to the ruler
    const S = segS();
    const wireN = 50;
    const straighten = track([[0, 0], [14.4, 0], [16.0, 1], [24.4, 1], [25.6, 0]], t);
    const wireOn = t > 11.8 && t < 26.4;
    let wirePts = [];
    if (wireOn) {
      for (let i = 0; i <= wireN; i++) {
        const f = i / wireN, sv = -S.r * f;                     // arc position (right side → negative)
        const Aw = archW(sv, -1.2);
        const len = S.r * f;                                      // arc length from the midline
        const Bw = new THREE.Vector3(12 - len, -36 - 2.6, 22);    // straight ruler under the measuring row
        wirePts.push(P(Aw.lerp(Bw, straighten)));
      }
      const k = prog(t, 11.9, 1.6) * clamp((26.4 - t) / 0.4);
      this.poly(wirePts, SP, 5, 1, k);
      if (k > 0.98) { this.dot(wirePts[0], SP, 7); this.dot(wirePts[wireN], SP, 7); }
      // ruler ticks when straight
      if (straighten > 0.98) {
        const a = clamp((t - 16.0) / 0.4) * clamp((24.4 - t) / 0.3);
        for (let mm = 0; mm <= Math.round(S.r); mm++) {
          const p = P(new THREE.Vector3(12 - mm, -38.6, 22)); const L = mm % 5 === 0 ? 16 : 8;
          this.line({ x: p.x, y: p.y }, { x: p.x, y: p.y + L }, SP, 2, a * 0.85, false);
        }
      }
      const lp = wirePts[Math.floor(wireN / 2)];
      const av = S.r; // live: equals 21.0 in the initial model
      if (t < 14.4) this.text('AVAILABLE', lp.x - 40, lp.y + 70, { size: 30, weight: 700, color: SP, alpha: prog(t, 12.6, 0.5), align: 'center', tracking: 3 });
      if (t > 16.0 && t < 24.4) {
        const p0 = P(new THREE.Vector3(12, -38.6, 22)), p1 = P(new THREE.Vector3(12 - av, -38.6, 22));
        const a = win(t, 16.1, 24.3);
        this.text('AVAILABLE', (p0.x + p1.x) / 2, p0.y + 64, { size: 30, weight: 700, color: SP, alpha: a, align: 'center', tracking: 3 });
        this.text(av.toFixed(1) + ' mm', (p0.x + p1.x) / 2, p0.y + 116, { size: 52, weight: 800, color: SP, alpha: a, align: 'center' });
      }
    }
    // required: callipers on 11, 12, 13 in the measuring row, then the running sum
    if (t > 17.2 && t < 24.6) {
      const a = clamp((24.5 - t) / 0.3);
      [[11, 17.5], [12, 19.1], [13, 20.7]].forEach(([f, t0]) => { const [m, d] = ends(f); this.caliperH(m, d, '#ffffff', prog(t, t0, 0.55), ALL[f].md.toFixed(1), 1, a, 34, 46); });
      const k1 = prog(t, 18.0, 0.4), k2 = prog(t, 19.6, 0.4), k3 = prog(t, 21.2, 0.4), k4 = prog(t, 22.2, 0.5);
      const parts = [{ txt: '9.2', a: k1 }, { txt: '+ 7.0', a: k2 }, { txt: '+ 7.8', a: k3 }, { txt: '= 24.0 mm', a: k4 }];
      let x = 540 - (this.width('9.2 + 7.0 + 7.8 = 24.0 mm', 60, 800) / 2);
      for (const pp of parts) { this.text(pp.txt, x, 1640, { size: 60, weight: 800, alpha: pp.a * a }); x += this.width(pp.txt + ' ', 60, 800); }
      this.text('REQUIRED', 540, 1560, { size: 30, weight: 700, align: 'center', tracking: 4, alpha: k1 * a, color: '#dfe5ea' });
    }
    // comparison: the row (24.0) overruns the ruler (21.0) by 3.0 mm — at the canine end
    if (t > 22.4 && t < 24.6) {
      const a = win(t, 22.5, 24.5, 0.3, 0.3);
      const p21 = P(new THREE.Vector3(12 - 21, -38.6, 22)), p24 = P(new THREE.Vector3(12 - 24, -38.6, 22));
      const top = P(new THREE.Vector3(12 - 21, -14, 22));
      g.save(); g.globalAlpha = a * 0.35; g.fillStyle = RK; g.fillRect(p24.x, top.y, p21.x - p24.x, p21.y - top.y + 30); g.restore();
      this.line({ x: p21.x, y: top.y }, { x: p21.x, y: p21.y + 30 }, RK, 3, a, true, [10, 8]);
      this.text('−3.0', (p21.x + p24.x) / 2, p21.y + 72, { size: 44, weight: 800, color: RK, align: 'center', alpha: a });
      this.formula([{ txt: '21' }, { txt: '−' }, { txt: '24' }, { txt: '=' }, { txt: '−3 mm', c: RK }], 540, 1770, 84, a);
    }
    // where the 3 mm are missing: on the arch, between 12 and 14 where 13 is blocked out
    if (t > 25.8 && t < 31.0) {
      const a = win(t, 26.0, 30.9);
      const s12 = upper.teeth[12], sr = S.r;
      const pts = []; for (let i = 0; i <= 12; i++) pts.push(P(archW(-(sr - 3 + 3 * i / 12), -1.2)));
      this.poly(pts, RK, 9, a);
      const m = pts[6]; this.pill(m.x + 120, m.y - 10, '−3.0 mm', RK, { size: 26, alpha: a });
    }
    if (t > 27.4 && t < 31.0) {
      const a = win(t, 27.5, 30.9);
      segLabel(-S.r / 2, '−3.0', RK, a, 9); segLabel(S.l / 2, '0.0', SP, a, 9);
      segLabel(-(S.r + S.r6) / 2, '0.0', SP, a, -13); segLabel((S.l + S.l6) / 2, '0.0', SP, a, -13);
      this.kinetic([{ w: 'WHERE', c: SP }, { w: 'IS' }, { w: 'IT' }, { w: 'MISSING?' }], t, 27.6, 30.9, 540, 1640, { size: 64, weight: 800 });
    }

    // ================================================= 03 SECOND HOOK 31–38
    if (t > 31.0 && t < 33.8) {
      const a = win(t, 31.1, 33.7, 0.3, 0.3);
      const v = upper.teeth[14].s - upper.teeth[14].w / 2 - NUM.segReq; const zero = Math.abs(v) < 0.05;
      this.text('SPACE DISCREPANCY', 540, 1560, { size: 34, weight: 700, align: 'center', tracking: 4, alpha: a });
      this.text('= ' + (zero ? '0' : fmt(v)) + ' mm', 540, 1680, { size: 110, weight: 800, align: 'center', color: zero ? SP : RK, alpha: a });
    }
    if (t > 34.8 && t < 38.0) ojLine(prog(t, 35.0, 0.6) * clamp((38.0 - t) / 0.3), RK, 'OVERJET');
    this.kinetic([{ w: 'ENOUGH' }, { w: 'SPACE.', c: SP }], t, 34.6, 37.9, 540, 230, { size: 84, weight: 800 });
    this.kinetic([{ w: 'SAME' }, { w: 'PROBLEM', c: RK }], t, 35.8, 37.9, 540, 338, { size: 84, weight: 800 });

    // ================================================= 04 BOLTON 38–57
    this.kinetic([{ w: 'BOLTON' }, { w: 'ANALYSIS', c: PR }], t, 38.3, 41.6, 540, 230, { size: 76, weight: 800 });
    if (t > 39.9 && t < 42.4) { const [m, d] = ends(11); this.caliperH(m, d, PR, prog(t, 40.0, 0.7), '9.2 mm', 1, clamp((42.4 - t) / 0.3), 56, 90); this.text('MAX. MESIODISTAL WIDTH', 540, 1640, { size: 32, weight: 700, align: 'center', tracking: 3, alpha: win(t, 40.3, 42.3), color: '#e7ecf0' }); }
    const bolt = (f, t0, alpha, size = 26) => { const [m, d] = ends(f); const up = Math.floor(f / 10) <= 2; this.caliperH(m, d, PR, prog(t, t0, 0.45), ALL[f].md.toFixed(1), up ? 1 : -1, alpha, size, 26); };
    if (t > 42.4 && t < 51.6) {
      const a = clamp((51.5 - t) / 0.3);
      [11, 12, 21, 13, 22, 23].forEach((f, i) => bolt(f, i === 0 ? 42.4 : 42.7 + (i - 1) * 0.42, a));
      [41, 31, 42, 32, 43, 33].forEach((f, i) => bolt(f, 45.4 + i * 0.4, a));
    }
    // sums
    const sumBar = (fdis, y, label, value, col, alpha) => {
      const xs = fdis.flatMap((f) => ends(f).map((p) => p.x)); const x0 = Math.min(...xs), x1 = Math.max(...xs);
      this.line({ x: x0, y }, { x: x1, y }, col, 5, alpha); this.line({ x: x0, y: y - 14 }, { x: x0, y: y + 14 }, col, 4, alpha); this.line({ x: x1, y: y - 14 }, { x: x1, y: y + 14 }, col, 4, alpha);
      this.text(label + '  ' + value, (x0 + x1) / 2, y + (y < 960 ? -30 : 60), { size: 40, weight: 800, color: col, align: 'center', alpha });
    };
    if (t > 48.0 && t < 51.6) {
      const a = win(t, 48.1, 51.5);
      sumBar([13, 12, 11, 21, 22, 23], 330, 'Σ UPPER 6', '48.0 mm', PR, a);
      sumBar([43, 42, 41, 31, 32, 33], 1395, 'Σ LOWER 6', '35.0 mm', PR, a);
    }
    if (t > 48.6 && t < 51.8) {
      const a = win(t, 48.8, 51.7);
      this.text('ANTERIOR RATIO', 540, 1560, { size: 34, weight: 800, align: 'center', tracking: 4, color: PR, alpha: a });
      this.formula([{ frac: ['LOWER 6', 'UPPER 6'] }, { txt: '× 100%' }], 540, 1650, 56, a, prog(t, 48.8, 0.8));
      this.text('mean  77.2 %', 540, 1830, { size: 46, weight: 800, align: 'center', alpha: a * prog(t, 49.6, 0.5), color: PR });
    }
    if (t > 51.5 && t < 57.0) {
      const a = clamp((56.9 - t) / 0.3);
      [14, 15, 16, 24, 25, 26, 44, 45, 46, 34, 35, 36].forEach((f, i) => bolt(f, 52.4 + (i % 3) * 0.5, a, 22));
    }
    if (t > 53.6 && t < 57.0) {
      const a = win(t, 53.8, 56.9);
      this.text('OVERALL RATIO', 540, 1560, { size: 34, weight: 800, align: 'center', tracking: 4, color: PR, alpha: a });
      this.formula([{ frac: ['LOWER 12', 'UPPER 12'] }, { txt: '× 100%' }], 540, 1650, 56, a, prog(t, 53.8, 0.8));
      this.text('mean  91.3 %', 540, 1830, { size: 46, weight: 800, align: 'center', alpha: a * prog(t, 54.6, 0.5), color: PR });
      this.text('to the first molars', 540, 1880, { size: 26, weight: 600, align: 'center', alpha: a * 0.8, color: '#cfd6dd' });
    }

    // ================================================= 05 REVEAL 57–66
    if (t > 57.6 && t < 61.0) {
      const a = win(t, 57.8, 60.9);
      this.formula([{ frac: ['35.0', '48.0'] }, { txt: '× 100 =' }, { txt: NUM.antRatio.toFixed(1) + '%', c: RK }], 540, 1620, 70, a, prog(t, 57.8, 1.0));
      this.text('mean 77.2 %', 540, 1840, { size: 38, weight: 700, align: 'center', alpha: a * prog(t, 58.8, 0.4), color: '#cfd6dd' });
    }
    // relative disproportion: the lower six define an expected upper six of 45.34 mm; the real 48.0 overruns it at both canines
    if (t > 60.6 && t < 62.2) {
      const a = win(t, 60.7, 62.1);
      const half = NUM.idealUpper6 / 2, y = BOLT_Y_UP;
      const pL = P(new THREE.Vector3(-half, y, 46)), pR = P(new THREE.Vector3(half, y, 46));
      const qL = P(new THREE.Vector3(-NUM.upper6 / 2, y, 46)), qR = P(new THREE.Vector3(NUM.upper6 / 2, y, 46));
      const top = P(new THREE.Vector3(0, 13, 46)).y;
      g.save(); g.globalAlpha = a * 0.33; g.fillStyle = RK; g.fillRect(qL.x, top, pL.x - qL.x, pL.y - top); g.fillRect(pR.x, top, qR.x - pR.x, pR.y - top); g.restore();
      this.line({ x: pL.x, y: top }, pL, RK, 3, a, true, [9, 7]); this.line({ x: pR.x, y: top }, pR, RK, 3, a, true, [9, 7]);
    }
    if (t > 60.6 && t < 62.4) {
      const a = win(t, 60.7, 62.3);
      this.formula([{ txt: '48' }, { txt: '−' }, { frac: ['35', '0.772'] }, { txt: '=' }, { txt: NUM.upperExcess.toFixed(2) + ' mm', c: RK }], 540, 1620, 66, a, prog(t, 60.7, 0.8));
      this.text('relative excess of the upper anterior teeth', 540, 1840, { size: 30, weight: 600, align: 'center', alpha: a * 0.9, color: '#e3e8ec' });
    }
    // IPR distributed over several contacts (never one tooth/one contact)
    if (t > 61.8 && t < 64.4) {
      const a = win(t, 61.9, 64.3);
      const k = clamp((t - 61.7) / 1.3);
      const contacts = [[13, 'd'], [13, 'm'], [12, 'm'], [11, 'm'], [22, 'm'], [23, 'm'], [23, 'd']];
      for (const [f, w] of contacts) {
        const t0 = ALL[f]; const p = Wt(f, w === 'd' ? t0.disL : t0.mesL); const pp = P(p);
        g.save(); g.globalAlpha = a * (1 - k * 0.7); g.fillStyle = RK; g.shadowColor = RK; g.shadowBlur = 10; g.fillRect(pp.x - 2.5, pp.y - 70 + k * 120, 5, 70); g.restore();
      }
      this.text('IPR · UPPER', 540, 1580, { size: 34, weight: 800, align: 'center', tracking: 3, color: SP, alpha: a });
      this.text('Σ −2.66 mm', 540, 1680, { size: 76, weight: 800, align: 'center', alpha: a });
      this.text('distributed over several contacts', 540, 1740, { size: 30, weight: 600, align: 'center', alpha: a * 0.9, color: '#dfe5ea' });
    }
    if (t > 64.3 && t < 66.4) {
      const a = win(t, 64.4, 66.3);
      this.text('OR  RESTORATIONS · LOWER', 540, 1580, { size: 34, weight: 800, align: 'center', tracking: 3, color: SP, alpha: a });
      this.text('Σ +2.06 mm', 540, 1680, { size: 76, weight: 800, align: 'center', alpha: a });
      this.text('48 × 0.772 = 37.06 mm', 540, 1740, { size: 30, weight: 600, align: 'center', alpha: a * 0.9, color: '#dfe5ea' });
    }
    if (t > 62.0 && t < 66.6) {
      const a = win(t, 62.1, 66.5);
      const words = ['tooth morphology', 'esthetics', 'incisor position', 'enamel', 'full records'];
      this.text('Options, not prescriptions. The choice depends on', 540, 1820, { size: 24, weight: 600, align: 'center', alpha: a * 0.9, color: '#cfd6dd' });
      this.text(words.join(' · '), 540, 1856, { size: 24, weight: 700, align: 'center', alpha: a, color: '#ffffff' });
    }

    // ================================================= 06 CONCLUSION 66–75
    if (t > 68.6 && t < 71.2) { ojLine(prog(t, 68.9, 0.6) * clamp((71.2 - t) / 0.3), SP, 'OVERJET'); this.pill(540, 1720, 'ILLUSTRATIVE OUTCOME', '#cfd6dd', { size: 22, alpha: win(t, 68.8, 71.1) }); }
    this.kinetic([{ w: 'SPACE', c: SP }, { w: '+' }, { w: 'PROPORTION', c: PR }], t, 66.4, 70.2, 540, 230, { size: 70, weight: 800 });
    this.kinetic([{ w: 'DIAGNOSE' }, { w: 'BEFORE' }, { w: 'YOU' }, { w: 'MOVE.' }], t, 70.3, 72.6, 540, 1640, { size: 72, weight: 800, stagger: 0.14 });
    if (t >= 72.0) { // brand outro (timings of brand.js drawOutro) on this film's graphite background; logo drawn by brand.js
      const u = t - 72.0, e = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
      g.save(); g.globalAlpha = e(u / 0.9); const gr = g.createRadialGradient(540, 860, 0, 540, 960, 1300); gr.addColorStop(0, COL.bg0); gr.addColorStop(0.5, COL.bg1); gr.addColorStop(1, COL.bg2); g.fillStyle = gr; g.fillRect(0, 0, this.W, this.H); g.restore();
      drawLogo(g, 540, this.H * 0.455, { circleA: e((u - 0.55) / 0.8), wordA: e((u - 1.15) / 0.8) });
    }

    if (!X.render) this.text(`v2 · ${t.toFixed(2)}s`, 1050, 1900, { size: 18, weight: 600, align: 'right', alpha: 0.5 });
  }
}
const BOLT_Y_UP = 3.2;
