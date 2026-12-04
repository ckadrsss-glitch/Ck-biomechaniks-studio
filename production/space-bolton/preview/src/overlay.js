// 2D layer: kinetic typography, measurement graphics, cards. Logical 1080×1920.
import * as THREE from 'three';

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ease = (x) => { x = clamp(x); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
const eOut = (x) => 1 - Math.pow(1 - clamp(x), 3);
const lerp = (a, b, k) => a + (b - a) * k;
const win = (t, a, b, fi = 0.35, fo = 0.35) => clamp((t - a) / fi) * clamp((b - t) / fo);
const prog = (t, a, d) => eOut((t - a) / d);
const SANS = 'Inter, "Inter Display", system-ui, sans-serif';
const MONO = '"JetBrains Mono", ui-monospace, monospace';
const fmt = (v, d = 1) => (v < -0.0001 ? '−' : '') + Math.abs(v).toFixed(d);

export class Overlay {
  constructor(canvas, W, H, res) {
    this.c = canvas; this.W = W; this.H = H; this.res = res;
    canvas.width = W * res; canvas.height = H * res;
    this.g = canvas.getContext('2d');
  }
  begin() { const g = this.g; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, this.c.width, this.c.height); g.setTransform(this.res, 0, 0, this.res, 0, 0); }

  // ------------------------------------------------------------ primitives
  font(size, weight = 600, mono = false) { this.g.font = `${weight} ${size}px ${mono ? MONO : SANS}`; }
  text(s, x, y, o = {}) {
    const g = this.g; g.save();
    this.font(o.size || 32, o.weight || 600, o.mono);
    g.globalAlpha = (o.alpha ?? 1);
    g.fillStyle = o.color || '#eef1f4';
    g.textBaseline = o.base || 'alphabetic';
    if ('letterSpacing' in g) g.letterSpacing = (o.tracking || 0) + 'px';
    g.textAlign = o.align || 'left';
    if (o.glow) { g.shadowColor = o.glow; g.shadowBlur = o.glowR || 18; }
    g.fillText(s, x, y);
    g.restore();
  }
  measure(s, size, weight = 600, mono = false, tracking = 0) { this.font(size, weight, mono); if ('letterSpacing' in this.g) this.g.letterSpacing = tracking + 'px'; const w = this.g.measureText(s).width; if ('letterSpacing' in this.g) this.g.letterSpacing = '0px'; return w; }

  // word-by-word kinetic line. tokens: [{w, c}] ; returns width
  kinetic(tokens, t, t0, t1, x, y, o = {}) {
    if (t < t0 || t > t1 + 0.01) return;
    const size = o.size || 96, weight = o.weight || 800, tr = o.tracking ?? -1;
    const space = size * 0.28;
    const widths = tokens.map((k) => this.measure(k.w, size, weight, false, tr));
    const total = widths.reduce((a, b) => a + b, 0) + space * (tokens.filter((k) => !k.glue).length - 1);
    let cx = o.align === 'center' ? x - total / 2 : x;
    const out = clamp((t1 - t) / 0.35);
    tokens.forEach((k, i) => {
      if (k.glue) cx -= space;
      const kk = eOut((t - t0 - i * (o.stagger ?? 0.09)) / 0.42);
      const a = kk * out;
      if (a > 0.001) {
        const g = this.g; g.save();
        g.beginPath(); g.rect(cx - 10, y - size * 1.05, widths[i] + 20, size * 1.35); g.clip();
        this.text(k.w, cx, y + (1 - kk) * size * 0.75, { size, weight, color: k.c || o.color || '#eef1f4', alpha: a, tracking: tr, glow: k.glow });
        g.restore();
      }
      cx += widths[i] + space;
    });
    return total;
  }

  line(a, b, col, k = 1, w = 3, glow = true) {
    if (k <= 0) return; const g = this.g; g.save();
    g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'round';
    if (glow) { g.shadowColor = col; g.shadowBlur = 14; }
    g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(lerp(a.x, b.x, k), lerp(a.y, b.y, k)); g.stroke(); g.restore();
  }
  poly(pts, col, k = 1, w = 4, dash = null, alpha = 1) {
    if (k <= 0 || pts.length < 2) return; const g = this.g; g.save();
    g.globalAlpha = alpha; g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'round'; g.lineJoin = 'round';
    g.shadowColor = col; g.shadowBlur = 16; if (dash) g.setLineDash(dash);
    const n = Math.max(1, Math.floor((pts.length - 1) * k));
    g.beginPath(); g.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i <= n; i++) g.lineTo(pts[i].x, pts[i].y);
    const f = (pts.length - 1) * k - n; if (n < pts.length - 1 && f > 0) g.lineTo(lerp(pts[n].x, pts[n + 1].x, f), lerp(pts[n].y, pts[n + 1].y, f));
    g.stroke(); g.restore();
  }
  tick(p, dir, col, len = 12, w = 3, alpha = 1) {
    const g = this.g; g.save(); g.globalAlpha = alpha; g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'round'; g.shadowColor = col; g.shadowBlur = 10;
    g.beginPath(); g.moveTo(p.x - dir.x * len, p.y - dir.y * len); g.lineTo(p.x + dir.x * len, p.y + dir.y * len); g.stroke(); g.restore();
  }
  dot(p, col, r = 5, alpha = 1) { const g = this.g; g.save(); g.globalAlpha = alpha; g.fillStyle = col; g.shadowColor = col; g.shadowBlur = 12; g.beginPath(); g.arc(p.x, p.y, r, 0, 7); g.fill(); g.restore(); }
  caliper(a, b, col, k, label, off = 30, alpha = 1, size = 24) {
    if (k <= 0) return;
    const dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy) || 1;
    const n = { x: -dy / L, y: dx / L };
    const g = this.g; g.save(); g.globalAlpha = alpha;
    const m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    const a2 = { x: lerp(m.x, a.x, k), y: lerp(m.y, a.y, k) }, b2 = { x: lerp(m.x, b.x, k), y: lerp(m.y, b.y, k) };
    this.line(a2, b2, col, 1, 2.5);
    this.tick(a2, n, col, 9, 2.5); this.tick(b2, n, col, 9, 2.5);
    g.restore();
    if (label && k > 0.6) {
      const lp = { x: m.x + n.x * off, y: m.y + n.y * off };
      this.text(label, lp.x, lp.y, { size, weight: 500, mono: true, color: col, align: 'center', base: 'middle', alpha: alpha * clamp((k - 0.6) / 0.4) });
    }
  }
  pill(x, y, s, col, o = {}) {
    const size = o.size || 26, padX = o.padX || 18, h = size * 1.75;
    const w = this.measure(s, size, o.weight || 600, o.mono, o.tracking || 1) + padX * 2;
    const X = o.align === 'center' ? x - w / 2 : o.align === 'right' ? x - w : x;
    const g = this.g; g.save(); g.globalAlpha = o.alpha ?? 1;
    g.fillStyle = o.fill || 'rgba(16,18,22,0.72)'; g.strokeStyle = col; g.lineWidth = 2;
    g.beginPath(); g.roundRect(X, y - h / 2, w, h, h / 2); g.fill(); g.stroke(); g.restore();
    this.text(s, X + padX, y + 1, { size, weight: o.weight || 600, mono: o.mono, color: o.textColor || col, base: 'middle', alpha: o.alpha ?? 1, tracking: o.tracking ?? 1 });
    return w;
  }
  card(x, y, w, h, col, alpha = 1) {
    const g = this.g; g.save(); g.globalAlpha = alpha;
    g.fillStyle = 'rgba(17,19,23,0.78)'; g.strokeStyle = col; g.lineWidth = 1.5;
    g.shadowColor = 'rgba(0,0,0,0.45)'; g.shadowBlur = 40;
    g.beginPath(); g.roundRect(x, y, w, h, 26); g.fill(); g.shadowBlur = 0; g.globalAlpha = alpha * 0.55; g.stroke();
    g.globalAlpha = alpha; g.fillStyle = col; g.fillRect(x + 34, y, 70, 3);
    g.restore();
  }
  // vertical stacked fraction centred at (x,y); returns width
  fraction(num, den, x, y, o) {
    const size = o.size || 40, wn = this.measure(num, size, o.weight || 600, o.mono), wd = this.measure(den, size, o.weight || 600, o.mono);
    const w = Math.max(wn, wd) + 16;
    this.text(num, x + w / 2, y - size * 0.32, { ...o, size, align: 'center' });
    this.text(den, x + w / 2, y + size * 0.98, { ...o, size, align: 'center' });
    const g = this.g; g.save(); g.globalAlpha = o.alpha ?? 1; g.fillStyle = o.color; g.fillRect(x, y + size * 0.12, w, 3); g.restore();
    return w;
  }
  tag(t, a, b, idx, name, col) {
    const al = win(t, a, b, 0.5, 0.5); if (al <= 0) return;
    this.text(idx, 72, 150, { size: 26, weight: 600, mono: true, color: col, alpha: al, tracking: 2 });
    this.text(name, 124, 150, { size: 26, weight: 600, color: '#eef1f4', alpha: al * 0.9, tracking: 5 });
    const g = this.g; g.save(); g.globalAlpha = al; g.fillStyle = col; g.fillRect(72, 168, 60 * prog(t, a, 0.8), 2); g.restore();
  }

  // ------------------------------------------------------------ scenes
  scene(t, X) {
    const { P, NUM, COL, upper, lower, contacts, archWorld, overjetPts } = X;
    if (X.mode === 'split') return;
    const RED = COL.red, TEAL = COL.teal, AMB = COL.amber, MUTE = COL.mute;

    // ---------- overjet measurement (S1, S3 red · S6 teal)
    const oj = (k, col, label, alpha = 1) => {
      if (k <= 0) return;
      const [a, b] = overjetPts().map(P);
      const dir = { x: 0, y: 1 };
      this.line(a, b, col, k, 4); this.tick(a, dir, col, 16, 3, alpha); if (k > 0.98) this.tick(b, dir, col, 16, 3, alpha);
      this.dot(a, col, 6, alpha); this.dot({ x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k) }, col, 6, alpha);
      if (label) this.pill((a.x + b.x) / 2, a.y - 70, label, col, { size: 24, align: 'center', alpha: clamp(k * 1.5) * alpha, tracking: 3 });
    };

    const scrim = Math.max(win(t, 3.2, 5.1), win(t, 22.2, 24.8), win(t, 57.8, 60.4), win(t, 60.4, 63.5));
    if (scrim > 0) { const g = this.g, gr = g.createLinearGradient(0, 0, 0, 640); gr.addColorStop(0, 'rgba(22,24,28,0.92)'); gr.addColorStop(0.7, 'rgba(22,24,28,0.6)'); gr.addColorStop(1, 'rgba(22,24,28,0)'); g.save(); g.globalAlpha = scrim; g.fillStyle = gr; g.fillRect(0, 0, 1080, 640); g.restore(); }
    // ================= SCENE 01 · TRIPLE HOOK (0–5)
    this.kinetic([{ w: 'STRAIGHT' }, { w: 'TEETH.' }], t, 0.9, 4.85, 540, 330, { size: 104, align: 'center' });
    this.kinetic([{ w: 'WRONG' }, { w: 'OCCLUSION' }, { w: '?', c: RED, glue: true }], t, 3.35, 4.85, 540, 450, { size: 104, align: 'center' });
    if (t > 3.6 && t < 5.15) oj(prog(t, 3.65, 0.6) * clamp((5.15 - t) / 0.3), RED, 'OVERJET');

    // ================= SCENE 02 · SPACE ANALYSIS (5–19)
    this.tag(t, 5.3, 18.8, '01', 'SPACE ANALYSIS', TEAL);
    if (t > 5.6 && t < 8.6) this.pill(540, 250, 'INITIAL MODEL', MUTE, { size: 24, align: 'center', alpha: win(t, 5.6, 8.6), tracking: 4, textColor: '#cfd5db' });
    const segS = { antA: -15.6, antB: 15.6, rB: null, lB: null };
    const m16 = contacts(upper, 16), m26 = contacts(upper, 26);
    const s16 = upper.byFdi(16).s - upper.byFdi(16).w / 2, s26 = upper.byFdi(26).s - upper.byFdi(26).w / 2;
    const avail = s16 - 15.6;
    const div = (sv, alpha) => {
      const N = upper.arch.normal(sv), A = upper.archPoint(sv).addScaledVector(N, 8), B = upper.archPoint(sv).addScaledVector(N, -8);
      this.line(P(A.applyMatrix4(upper.group.matrixWorld)), P(B.applyMatrix4(upper.group.matrixWorld)), '#eef1f4', alpha, 2, false);
    };
    const segOn = win(t, 7.1, 18.9, 0.4, 0.5) * (t < 19 ? 1 : 0);
    if (segOn > 0) {
      for (const sv of [-15.6, 15.6, -s16, s26]) div(sv, segOn * 0.85);
      const lab = (sv, txt, a, col = '#eef1f4') => { const N = upper.arch.normal(sv); const p = P(upper.archPoint(sv).addScaledVector(N, sv === 0 ? -15 : -7).applyMatrix4(upper.group.matrixWorld)); this.pill(p.x, p.y, txt, col, { size: 20, align: 'center', alpha: a, tracking: 3 }); };
      if (t < 15.0) {
        lab(0, 'ANTERIOR', win(t, 7.2, 14.8) * (t < 9 ? 1 : 0.55), TEAL);
        lab(-26, 'RIGHT', win(t, 7.7, 14.8), TEAL);
        lab(26, 'LEFT', win(t, 8.2, 14.8) * (t < 9 ? 1 : 0.55), TEAL);
      }
    }
    // available space arc — right lateral segment (12|13 contact → mesial 16), along the arch line
    const arcK = t < 19 ? prog(t, 8.6, 1.2) * win(t, 8.5, 18.9, 0.1, 0.5) : (t < 21.4 ? win(t, 18.9, 21.5, 0.1, 0.4) : 0);
    if (arcK > 0) {
      const pts = archWorld(upper, -15.6, -s16, 48, -0.6).map(P);
      this.poly(pts, TEAL, arcK > 0.99 ? 1 : arcK, 5);
      const N0 = { x: 0, y: 0 }; this.dot(pts[0], TEAL, 6); if (arcK > 0.98) this.dot(pts[pts.length - 1], TEAL, 6);
    }
    // labels / bars panel (bottom)
    const BX = 140, BY = 1380, PX = 28; // 30 px per mm
    if (t > 8.6 && t < 19) {
      const a1 = win(t, 8.8, 18.9);
      this.card(90, BY - 70, 900, 520, TEAL, a1);
      this.text('AVAILABLE', BX, BY, { size: 26, weight: 600, color: TEAL, alpha: a1, tracking: 4 });
      this.text(fmt(lerp(0, avail, prog(t, 8.8, 1.2))) + ' mm', 975, BY, { size: 34, weight: 500, mono: true, color: TEAL, alpha: a1, align: 'right' });
      const g = this.g; g.save(); g.globalAlpha = a1; g.fillStyle = TEAL; g.shadowColor = TEAL; g.shadowBlur = 14;
      g.fillRect(BX, BY + 20, PX * avail * prog(t, 8.8, 1.2), 14); g.restore();
    }
    // required: per-tooth calipers then unroll into a bar
    if (t > 10.3 && t < 19) {
      const a2 = win(t, 10.3, 18.9);
      const teeth = [13, 14, 15];
      let acc = 0;
      teeth.forEach((f, i) => {
        const c = contacts(upper, f); const k = prog(t, 10.4 + i * 0.45, 0.45);
        const ca = P(c.m), cb = P(c.d);
        const un = ease((t - 12.3 - i * 0.12) / 0.8);
        const bA = { x: BX + PX * acc, y: BY + 128 }, bB = { x: BX + PX * (acc + c.w), y: BY + 128 };
        acc += c.w;
        const A = { x: lerp(ca.x, bA.x, un), y: lerp(ca.y, bA.y, un) }, B = { x: lerp(cb.x, bB.x, un), y: lerp(cb.y, bB.y, un) };
        this.caliper(A, B, '#eef1f4', k, un < 0.2 ? c.w.toFixed(1) : (un > 0.9 ? c.w.toFixed(1) : ''), un > 0.5 ? 26 : -32, a2, un > 0.5 ? 20 : 24);
      });
      this.text('REQUIRED', BX, BY + 92, { size: 26, weight: 600, color: '#eef1f4', alpha: a2 * prog(t, 11.6, 0.5), tracking: 4 });
      this.text(fmt(NUM.segReq * prog(t, 11.6, 0.8)) + ' mm', 975, BY + 92, { size: 34, weight: 500, mono: true, color: '#eef1f4', alpha: a2 * prog(t, 11.6, 0.5), align: 'right' });
      // deficit block beyond available
      const k3 = prog(t, 13.1, 0.6) * a2;
      if (k3 > 0) {
        const g = this.g; g.save(); g.globalAlpha = k3 * 0.9; g.fillStyle = 'rgba(255,75,78,0.22)'; g.strokeStyle = RED; g.lineWidth = 2; g.setLineDash([8, 6]);
        g.beginPath(); g.rect(BX + PX * NUM.segAvail, BY + 6, PX * (NUM.segReq - NUM.segAvail), 150); g.fill(); g.stroke(); g.restore();
        this.text('−3.0', BX + PX * 22.5, BY + 192, { size: 30, weight: 600, mono: true, color: RED, alpha: k3, align: 'center' });
      }
      const k4 = win(t, 13.5, 18.9) ;
      if (k4 > 0) {
        this.text('SPACE DISCREPANCY', 540, BY + 282, { size: 28, weight: 600, color: '#eef1f4', align: 'center', alpha: k4, tracking: 5 });
        this.text(fmt(avail - NUM.segReq) + ' mm', 540, BY + 380, { size: 76, weight: 700, mono: true, color: RED, align: 'center', alpha: k4, glow: 'rgba(255,75,78,0.5)' });
      }
    }
    // distribution chips
    if (t > 14.8 && t < 19) {
      const a = win(t, 14.9, 18.9);
      const chip = (sv, txt, col, d) => { const N = upper.arch.normal(sv); const p = P(upper.archPoint(sv).addScaledVector(N, sv === 0 ? -16 : -7).applyMatrix4(upper.group.matrixWorld)); this.pill(p.x, p.y, txt, col, { size: 22, align: 'center', alpha: a * prog(t, 14.9 + d, 0.4), mono: true }); };
      chip(0, 'ANT  0.0', TEAL, 0.0); chip(-27, 'R  −3.0', RED, 0.25); chip(27, 'L  0.0', TEAL, 0.5);
      this.kinetic([{ w: 'DISTRIBUTION' }, { w: 'MATTERS.' }], t, 14.8, 18.7, 540, 320, { size: 72, align: 'center' });
    }

    // ================= SCENE 03 · SECOND HOOK (19–25)
    if (t > 19 && t < 22.4) {
      const a = win(t, 19.05, 22.3, 0.2, 0.4);
      const v = avail - NUM.segReq; const zero = Math.abs(v) < 0.05;
      this.text('SPACE DISCREPANCY', 540, 1640, { size: 30, weight: 600, color: '#eef1f4', align: 'center', alpha: a, tracking: 5 });
      this.text('= ' + (zero ? '0' : fmt(v)) + ' mm', 540, 1740, { size: 92, weight: 700, mono: true, color: zero ? TEAL : RED, align: 'center', alpha: a, glow: zero ? 'rgba(53,214,199,0.5)' : 'rgba(255,75,78,0.45)' });
    }
    if (t > 22.5 && t < 24.9) oj(prog(t, 22.75, 0.5) * clamp((24.9 - t) / 0.3), RED, 'OVERJET');
    this.kinetic([{ w: 'PROBLEM' }, { w: 'REMAINS.' }], t, 22.3, 24.7, 540, 330, { size: 92, align: 'center' });
    this.kinetic([{ w: 'WHY' }, { w: '?', c: RED, glue: true }], t, 23.55, 24.7, 540, 470, { size: 120, align: 'center' });

    // ================= SCENE 04 · BOLTON ANALYSIS (25–41)
    this.tag(t, 25.2, 53.8, '02', 'BOLTON ANALYSIS', AMB);
    const bolt = (jaw, fdi, k, alpha, out) => { if (k <= 0) return; const c = contacts(jaw, fdi); this.caliper(P(c.m), P(c.d), AMB, k, c.w.toFixed(1), out, alpha, 21); };
    const UA = [13, 12, 11, 21, 22, 23], LA = [43, 42, 41, 31, 32, 33];
    // calipers label offset sign: the projection normal flips with side; use outward by arch position
    const outU = (f) => (f > 20 ? 1 : -1) * -30, outL = (f) => (f > 40 ? -1 : 1) * -30;
    if (t > 27 && t < 34.4) {
      const a = win(t, 27, 34.3, 0.2, 0.4);
      UA.forEach((f, i) => bolt(upper, f, prog(t, 27.2 + i * 0.36, 0.4), a, outU(f)));
      LA.forEach((f, i) => bolt(lower, f, prog(t, 29.4 + i * 0.34, 0.4), a, outL(f)));
    }
    if (t > 34.2 && t < 40.6) {
      const a = win(t, 34.2, 40.5, 0.3, 0.4);
      UA.forEach((f) => bolt(upper, f, 1, a * 0.75, outU(f))); LA.forEach((f) => bolt(lower, f, 1, a * 0.75, outL(f)));
      const UP = [14, 15, 16, 24, 25, 26], LP = [44, 45, 46, 34, 35, 36];
      UP.forEach((f, i) => bolt(upper, f, prog(t, 34.5 + (i % 3) * 0.55, 0.45), a, outU(f)));
      LP.forEach((f, i) => bolt(lower, f, prog(t, 34.7 + (i % 3) * 0.55, 0.45), a, outL(f)));
    }
    // formula cards (top), one at a time
    const formula = (t0, t1, title, nLab, dLab, norm) => {
      const a = win(t, t0, t1, 0.45, 0.45); if (a <= 0) return;
      const y = 214, k = prog(t, t0, 0.6);
      this.card(90, y + (1 - k) * 30, 900, 250, AMB, a);
      this.text(title, 130, y + 62 + (1 - k) * 30, { size: 26, weight: 700, color: AMB, alpha: a, tracking: 6 });
      const fw = this.fraction(nLab, dLab, 130, y + 140 + (1 - k) * 30, { size: 38, weight: 600, color: '#eef1f4', alpha: a });
      this.text('× 100%', 130 + fw + 24, y + 166 + (1 - k) * 30, { size: 38, weight: 600, color: '#eef1f4', alpha: a });
      this.text('NORM', 950, y + 112 + (1 - k) * 30, { size: 22, weight: 600, color: MUTE, alpha: a, align: 'right', tracking: 4 });
      this.text(norm, 950, y + 172 + (1 - k) * 30, { size: 56, weight: 600, mono: true, color: AMB, alpha: a, align: 'right' });
    };
    formula(30.6, 34.0, 'ANTERIOR RATIO', 'Σ 6 lower', 'Σ 6 upper', '77.2%');
    formula(36.4, 40.4, 'OVERALL RATIO', 'Σ 12 lower', 'Σ 12 upper', '91.3%');
    this.kinetic([{ w: '6' }, { w: ':', c: AMB }, { w: '6' }], t, 31.5, 33.9, 540, 1800, { size: 70, align: 'center', weight: 700 });
    this.kinetic([{ w: '12' }, { w: ':', c: AMB }, { w: '12' }], t, 34.1, 36.3, 540, 1800, { size: 70, align: 'center', weight: 700 });

    // ================= SCENE 05 · CLINICAL REVEAL (41–54)
    if (t > 41.2 && t < 47.6) {
      const a = win(t, 41.3, 47.5, 0.4, 0.4);
      const tu = contacts(upper, 11), tl = contacts(lower, 41);
      this.pill(540, 1880 - 1880 + 560, 'Σ UPPER 6 = ' + NUM.upper6.toFixed(1) + ' mm', AMB, { size: 28, align: 'center', alpha: a * prog(t, 41.3, 0.5), mono: true });
      this.pill(540, 1745, 'Σ LOWER 6 = ' + NUM.lower6.toFixed(1) + ' mm', AMB, { size: 28, align: 'center', alpha: a * prog(t, 41.7, 0.5), mono: true });
    }
    this.kinetic([{ w: 'NOT' }, { w: 'SPACE.' }], t, 42.1, 44.7, 540, 330, { size: 100, align: 'center' });
    this.kinetic([{ w: 'PROPORTION.', c: AMB }], t, 44.7, 46.2, 540, 330, { size: 100, align: 'center' });
    // ratio card
    {
      const a = win(t, 45.4, 47.6, 0.4, 0.35);
      if (a > 0) {
        const y = 214; this.card(90, y, 900, 250, AMB, a);
        this.text('ANTERIOR RATIO', 130, y + 62, { size: 26, weight: 700, color: AMB, alpha: a, tracking: 6 });
        const fw = this.fraction('35', '48', 130, y + 140, { size: 44, weight: 600, color: '#eef1f4', alpha: a, mono: true });
        this.text('× 100 =', 130 + fw + 22, y + 168, { size: 40, weight: 500, color: '#eef1f4', alpha: a, mono: true });
        this.text(NUM.antRatio.toFixed(1) + '%', 950, y + 172, { size: 64, weight: 700, mono: true, color: RED, alpha: a, align: 'right', glow: 'rgba(255,75,78,0.45)' });
        this.text('NORM 77.2%', 950, y + 104, { size: 22, weight: 600, color: MUTE, alpha: a, align: 'right', tracking: 4 });
      }
    }
    // excess card
    {
      const a = win(t, 47.6, 49.6, 0.35, 0.35);
      if (a > 0) {
        const y = 214; this.card(90, y, 900, 250, RED, a);
        this.text('RELATIVE UPPER ANTERIOR EXCESS', 130, y + 62, { size: 24, weight: 700, color: RED, alpha: a, tracking: 4 });
        this.text('48 −', 130, y + 168, { size: 42, weight: 500, mono: true, color: '#eef1f4', alpha: a });
        const fw = this.fraction('35', '0.772', 250, y + 140, { size: 42, weight: 500, color: '#eef1f4', alpha: a, mono: true });
        this.text('=', 250 + fw + 22, y + 168, { size: 42, weight: 500, mono: true, color: '#eef1f4', alpha: a });
        this.text(NUM.upperExcess.toFixed(2) + ' mm', 950, y + 172, { size: 64, weight: 700, mono: true, color: RED, alpha: a, align: 'right', glow: 'rgba(255,75,78,0.45)' });
      }
    }
    // options card
    {
      const a = win(t, 49.5, 53.9, 0.4, 0.4);
      if (a > 0) {
        const y = 200; this.card(90, y, 900, 400, '#eef1f4', a);
        this.text('POSSIBLE COMPENSATION', 130, y + 62, { size: 24, weight: 700, color: '#eef1f4', alpha: a, tracking: 5 });
        const o1 = t < 51.8 ? 1 : 0.4, o2 = t >= 51.8 ? 1 : 0.4;
        this.text('1', 130, y + 140, { size: 40, weight: 700, mono: true, color: TEAL, alpha: a * o1 });
        this.text('IPR — upper anterior', 180, y + 140, { size: 38, weight: 600, color: '#eef1f4', alpha: a * o1 });
        this.text('−2.66 mm', 950, y + 140, { size: 32, weight: 500, mono: true, color: TEAL, alpha: a * o1, align: 'right' });
        this.text('OR', 180, y + 196, { size: 22, weight: 600, color: MUTE, alpha: a, tracking: 5 });
        this.text('2', 130, y + 256, { size: 40, weight: 700, mono: true, color: TEAL, alpha: a * prog(t, 51.6, 0.4) * o2 });
        this.text('Restorations — lower anterior', 180, y + 256, { size: 38, weight: 600, color: '#eef1f4', alpha: a * prog(t, 51.6, 0.4) * o2 });
        this.text('If clinically and esthetically justified. Depends on tooth morphology,', 130, y + 322, { size: 21, weight: 500, color: MUTE, alpha: a * prog(t, 50.4, 0.5) });
        this.text('incisor position, enamel, esthetics and full diagnostic records.', 130, y + 352, { size: 21, weight: 500, color: MUTE, alpha: a * prog(t, 50.4, 0.5) });
      }
    }
    this.kinetic([{ w: 'THE' }, { w: 'PLAN' }, { w: 'CHANGES.' }], t, 48.3, 51.0, 540, 1800, { size: 64, align: 'center' });

    // ================= SCENE 06 · CONCLUSION (54–63)
    if (t > 58.5 && t < 60.6) {
      oj(prog(t, 59.35, 0.5) * clamp((60.6 - t) / 0.3), TEAL, 'OVERJET');
      this.pill(540, 1700, 'ILLUSTRATIVE OUTCOME', MUTE, { size: 22, align: 'center', alpha: win(t, 58.7, 60.6), tracking: 4, textColor: '#cfd5db' });
    }
    this.kinetic([{ w: 'SPACE', c: TEAL }, { w: '+' }, { w: 'PROPORTION', c: AMB }], t, 57.9, 60.2, 540, 330, { size: 76, align: 'center' });
    this.kinetic([{ w: 'DIAGNOSE' }, { w: 'BEFORE' }], t, 60.5, 63.1, 540, 330, { size: 108, align: 'center' });
    this.kinetic([{ w: 'YOU' }, { w: 'MOVE.' }], t, 60.75, 63.1, 540, 450, { size: 108, align: 'center' });
    if (t > 61.3) this.logo(540, 1560, prog(t, 61.3, 0.8));
  }

  panels(t, k, rA, rB, X) {
    const { A, B, upper, lower, contacts, archWorld, NUM, COL } = X;
    const a = clamp((k - 0.5) / 0.5);
    const g = this.g;
    const frame = (r, col) => { g.save(); g.globalAlpha = a; g.strokeStyle = col; g.lineWidth = 2; g.beginPath(); g.roundRect(r.x, r.y, r.w, r.h, 28); g.stroke(); g.restore(); };
    frame(rA, COL.teal); frame(rB, COL.amber);
    this.text('SPACE ANALYSIS', rA.x + rA.w / 2, rA.y - 92, { size: 24, weight: 600, color: COL.mute, align: 'center', alpha: a, tracking: 4 });
    this.text('SPACE', rA.x + rA.w / 2, rA.y - 30, { size: 58, weight: 800, color: COL.teal, align: 'center', alpha: a });
    this.text('BOLTON ANALYSIS', rB.x + rB.w / 2, rB.y - 92, { size: 24, weight: 600, color: COL.mute, align: 'center', alpha: a * prog(t, 54.6, 0.5), tracking: 4 });
    this.text('PROPORTION', rB.x + rB.w / 2, rB.y - 30, { size: 58, weight: 800, color: COL.amber, align: 'center', alpha: a * prog(t, 54.6, 0.5) });
    // panel A: segment arcs (space resolved)
    g.save(); g.beginPath(); g.rect(rA.x, rA.y, rA.w, rA.h); g.clip();
    const s16 = upper.byFdi(16).s - upper.byFdi(16).w / 2, s26 = upper.byFdi(26).s - upper.byFdi(26).w / 2;
    this.poly(archWorld(upper, -s16, s26, 80, -0.6).map(A), COL.teal, prog(t, 54.4, 1.2), 4, null, a);
    g.restore();
    // panel B: anterior calipers both arches
    g.save(); g.beginPath(); g.rect(rB.x, rB.y, rB.w, rB.h); g.clip();
    for (const f of [13, 12, 11, 21, 22, 23]) { const c = contacts(upper, f); this.caliper(B(c.m), B(c.d), COL.amber, prog(t, 54.8, 0.6), '', 0, a); }
    for (const f of [43, 42, 41, 31, 32, 33]) { const c = contacts(lower, f); this.caliper(B(c.m), B(c.d), COL.amber, prog(t, 55.1, 0.6), '', 0, a); }
    g.restore();
  }

  logo(x, y, k) {
    const g = this.g; g.save(); g.globalAlpha = k;
    g.strokeStyle = '#eef1f4'; g.lineWidth = 4; g.beginPath(); g.arc(x, y, 74, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * eOut(k)); g.stroke();
    g.restore();
    this.text('CK', x, y + 2, { size: 66, weight: 800, align: 'center', base: 'middle', alpha: k, tracking: -1 });
    this.text('BIOMECHANICS', x + 6, y + 140, { size: 30, weight: 600, align: 'center', alpha: clamp((k - 0.3) / 0.7), tracking: 12 });
  }

  vo(t, VO) {
    const cur = VO.find(([a, b]) => t >= a && t <= b + 0.15);
    const g = this.g; g.save(); g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(0, 1880, 1080, 40); g.restore();
    if (cur) this.text('VO  ' + cur[2], 24, 1907, { size: 19, weight: 500, color: '#aab2bb', alpha: 0.95 });
  }
  chrome(t, SCENES, renderMode) {
    const s = SCENES.find((x) => t >= x.t0 && t < x.t1) || SCENES[SCENES.length - 1];
    this.text(`PREVIEW · SC ${s.id} · ${t.toFixed(2)}s`, 1056, 1868, { size: 17, weight: 500, mono: true, color: '#8d96a1', align: 'right', alpha: 0.7 });
  }
}
