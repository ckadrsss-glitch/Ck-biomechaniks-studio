// CK BIOMECHANICS — MISMARPE · REAL CLINICAL CASE · PART 01. Deterministic film (window.CK), frame = f(t).
// Media layer: the author's 6 clinical/planning images + frames of the author's STL-project video (outputs/mismarpe01,
// never in git). 3D layer: GENERIC maxilla (dental-scope, BodyParts3D CC BY-SA 2.1 JP) — SCHEMATIC only, never
// presented as this patient. No surgical steps beyond the author's photos; no osteotomy lines, no depths, no numbers.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { BRAND, backgroundCanvas, drawOutro } from '/legacy/ck-biomechanics-3d/ck-core/web/brand.js';
import { drawTopCaption } from '/legacy/ck-biomechanics-3d/ck-core/web/caption.js';
import { fitFontPx } from '/legacy/ck-biomechanics-3d/ck-core/web/kinetic.js';
import { clamp01, smooth, easeInOut, easeOut, lerp, win } from '/legacy/ck-biomechanics-3d/ck-core/web/ease.js';
import { CUE, SUBS } from './cues.js';

export const FPS = 30;
export const DURATION = CUE.duration;
const W = BRAND.width, H = BRAND.height, F = 'Montserrat, sans-serif';
const M = '/outputs/mismarpe01/';
const CARD = { x: 40, y: 330, w: 1000, h: 900, r: 26 };
const BLUE = '#4AA3FF', STEEL = '#C9D1DB', TXT = '#ffffff', SUB = 'rgba(235,242,255,0.80)', RED = '#E56B52';
const NOSUBS = Symbol();

// ---------- scene timing (film seconds), keyed to VO cues --------------------------------------------------------
const T = {
  s1: 0, photoIn: 2.05, title: CUE.mis - 0.05,
  s2: CUE.s2 - 0.55, s3: CUE.s3 - 0.6, s4: CUE.s4 - 0.05, s5: CUE.s5 - 0.45,
  s6: CUE.s6 - 0.3, s7: CUE.s7 - 0.3, s8: CUE.s8 - 0.3, s9: CUE.s9 - 0.25, outro: CUE.outro,
};
const SEG = [   // STL-project video segments: dir, frames, film start
  { d: 'a', n: 48, t0: T.s2 }, { d: 'b', n: 65, t0: T.s2 + 1.6 }, { d: 'c', n: 72, t0: T.s2 + 1.6 + 2.15 },
];
const MATCH = { d: 'm', n: 101, t0: T.s6 };

// image-space features (source pixels) — measured on the author's files (docs/STORYBOARD.md §coordinates)
const GUIDE = [[625, 497], [752, 492], [627, 732], [747, 727]];        // IMG_6267 guide sleeves
const SCREWS = [[600, 465], [715, 460], [610, 665], [717, 660]];      // IMG_6268 miniscrews
const CB = { tl: [0, 0, 745, 474], tr: [748, 0, 745, 474], bl: [0, 477, 745, 478], br: [748, 477, 745, 478] };

const tex2 = (c) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
const keys = (k, t) => {   // piecewise eased interpolation of {t, ...numbers}
  if (t <= k[0].t) return k[0]; if (t >= k[k.length - 1].t) return k[k.length - 1];
  let i = 0; while (k[i + 1].t < t) i++;
  const u = easeInOut((t - k[i].t) / (k[i + 1].t - k[i].t)), o = {};
  for (const n in k[i]) o[n] = lerp(k[i][n], k[i + 1][n], u);
  return o;
};

export class Film {
  constructor() {
    this.out = document.createElement('canvas'); this.out.width = W; this.out.height = H;
    this.ctx = this.out.getContext('2d');
    this.cache = new Map(); this.pending = Promise.resolve();
  }

  async init() {
    const L = (n) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = M + 'src/' + encodeURIComponent(n); });
    const names = ['IMG_6264.jpeg', 'IMG_6265(1).jpeg', 'IMG_6266.jpeg', 'IMG_6267.jpeg', 'IMG_6268(1).jpeg', '33c1490e-b36e-4581-8940-c48013374d8c.jpeg'];
    const [p64, p65, p66, p67, p68, cbct] = await Promise.all(names.map(L));
    this.P = { p64, p65, p66, p67, p68, cbct };
    this.mLast = await this.frame(MATCH.d, MATCH.n);
    await this.init3d();
    await Promise.all([document.fonts.load(`800 60px ${F}`), document.fonts.load(`600 30px ${F}`), document.fonts.load('500 28px Inter'),
      document.fonts.load(`800 60px ${F}`, 'ВЗРОСЛЫЙ')]);
  }

  frame(d, i) {   // STL-video frame (1-based jpg), cached
    const k = d + i;
    if (!this.cache.has(k)) {
      if (this.cache.size > 90) this.cache.delete(this.cache.keys().next().value);
      this.cache.set(k, new Promise((ok) => { const im = new Image(); im.onload = () => ok(im); im.src = `${M}vf/${d}/${String(i).padStart(4, '0')}.jpg`; }));
    }
    return this.cache.get(k);
  }

  // ---------- 3D: generic maxilla (SCHEMATIC) ---------------------------------------------------------------------
  async init3d() {
    const r = this.r3 = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, alpha: true });
    r.setSize(CARD.w, CARD.h, false); r.setPixelRatio(1); r.setClearColor(0x000000, 0);
    r.toneMapping = THREE.ACESFilmicToneMapping; r.outputColorSpace = THREE.SRGBColorSpace;
    const env = new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.04).texture;
    const s = this.scene = new THREE.Scene(); s.environment = env; s.environmentIntensity = 0.38;
    this.cam = new THREE.PerspectiveCamera(28, CARD.w / CARD.h, 1, 2000);
    const key = new THREE.DirectionalLight(0xfff4e6, 2.6); key.position.set(-140, -160, 60); s.add(key);
    const rim = new THREE.DirectionalLight(0x9cc8ff, 1.4); rim.position.set(150, -40, -120); s.add(rim); s.add(new THREE.HemisphereLight(0xdfe8ff, 0x1a1410, 0.5));
    this.key = key; this.rim = rim;
    const g = await new GLTFLoader().loadAsync('/assets/third_party/dental-scope/decoded/core.glb');
    const mesh = {}; g.scene.traverse((m) => { if (m.isMesh) mesh[m.name] = m; });
    // anatomical frame from the atlas itself: up = lower→upper teeth, anterior = molars→incisors, origin = 11/21 midpoint
    const c = (n) => { const b = new THREE.Box3().setFromObject(mesh[n]); return b.getCenter(new THREE.Vector3()); };
    g.scene.updateMatrixWorld(true);
    const inc = c('tooth-11').add(c('tooth-21')).multiplyScalar(0.5), mol = c('tooth-16').add(c('tooth-26')).multiplyScalar(0.5);
    const low = c('tooth-31').add(c('tooth-41')).multiplyScalar(0.5);
    const zA = inc.clone().sub(mol).normalize(), yU = inc.clone().sub(low); yU.sub(zA.clone().multiplyScalar(yU.dot(zA))).normalize();
    const xL = new THREE.Vector3().crossVectors(yU, zA).normalize();
    const MM = 10 / (mol.distanceTo(inc) > 10 ? 10 : 1);   // dental-scope units are cm (bbox ±5) -> mm
    const basis = new THREE.Matrix4().makeBasis(xL, yU, zA).transpose();
    const root = this.root = new THREE.Group(); s.add(root);
    const bone = new THREE.MeshPhysicalMaterial({ color: '#bfae92', roughness: 0.72, clearcoat: 0.1, sheen: 0.3, sheenColor: new THREE.Color('#fff1dc'), side: THREE.DoubleSide });
    const enamel = new THREE.MeshPhysicalMaterial({ color: '#f2ebdf', roughness: 0.32, clearcoat: 0.6, clearcoatRoughness: 0.18, ior: 1.62 });
    this.mats = { bone, enamel };
    const keep = ['maxilla-right', 'maxilla-left', 'maxillary-alveolar-process-right', 'maxillary-alveolar-process-left',
      ...[11, 12, 13, 14, 15, 16, 17, 21, 22, 23, 24, 25, 26, 27].map((n) => 'tooth-' + n)];
    const pts = [];
    for (const n of keep) {
      const src = mesh[n]; const geo = src.geometry.clone(); geo.applyMatrix4(src.matrixWorld);
      geo.translate(-inc.x, -inc.y, -inc.z); geo.applyMatrix4(basis); geo.scale(MM, MM, MM); geo.computeVertexNormals();
      const m = new THREE.Mesh(geo, n.startsWith('tooth') ? enamel : bone); root.add(m);
      if (n.startsWith('maxill')) { const p = geo.attributes.position; for (let i = 0; i < p.count; i++) pts.push([p.getX(i), p.getY(i), p.getZ(i)]); }
    }
    // midpalatal suture line (schematic): lowest bone points in a 1.2 mm band around the midsagittal plane, binned along z
    const bins = new Map();
    for (const [x, y, z] of pts) if (Math.abs(x) < 1.2) { const k = Math.round(z / 2); const b = bins.get(k); if (!b || y < b[1]) bins.set(k, [0, y, z]); }
    let line = [...bins.values()].sort((a, b) => b[2] - a[2]);
    const zMin = Math.min(...line.map((p) => p[2]));
    line = line.filter((p) => p[2] > zMin + 4);
    this.suture = line.map(([x, y, z]) => new THREE.Vector3(x, y - 0.15, z));
    const box = new THREE.Box3().setFromObject(root); this.box = box; this.ctr = box.getCenter(new THREE.Vector3());
    const tube = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(this.suture), 160, 0.45, 8, false);
    this.sutMat = new THREE.MeshBasicMaterial({ color: BLUE, transparent: true, opacity: 0, depthTest: true, toneMapped: false });
    this.sutMesh = new THREE.Mesh(tube, this.sutMat); root.add(this.sutMesh);
    this.glc = document.createElement('canvas'); this.glc.width = CARD.w; this.glc.height = CARD.h;
  }

  render3d(view, t, { dark = 0, suture = 0 } = {}) {   // view: {az, el, dist} around the arch centre; returns canvas
    const c = this.cam, o = this.ctr;
    const az = view.az * Math.PI / 180, el = view.el * Math.PI / 180, d = view.dist;
    // el = -90: straight from below (palatal); el = 0: frontal from anterior
    c.position.set(o.x + d * Math.cos(el) * Math.sin(az), o.y + d * Math.sin(el), o.z + d * Math.cos(el) * Math.cos(az));
    c.up.set(0, 0, 0); if (view.el < -60) c.up.set(0, 0, 1); else c.up.set(0, 1, 0);
    c.lookAt(o.x, o.y + (view.dy || 0), o.z + (view.dz || 0)); c.updateProjectionMatrix();
    this.r3.toneMappingExposure = lerp(0.95, 0.42, dark);
    this.mats.bone.color.set(dark > 0.5 ? '#a89a82' : '#bfae92');
    this.sutMat.opacity = suture;
    this.r3.render(this.scene, c);
    return this.r3.domElement;
  }
  project(v) {   // 3D point -> card pixel
    const p = v.clone().project(this.cam); return [CARD.x + (p.x * 0.5 + 0.5) * CARD.w, CARD.y + (-p.y * 0.5 + 0.5) * CARD.h];
  }

  // ---------- 2D primitives -----------------------------------------------------------------------------------------
  clipCard(x, R = CARD) { x.beginPath(); x.roundRect(R.x, R.y, R.w, R.h, R.r); x.clip(); }
  cardFrame(a, R = CARD) {
    if (a <= 0) return; const x = this.ctx; x.save(); x.globalAlpha = a;
    x.strokeStyle = 'rgba(201,209,219,0.35)'; x.lineWidth = 2; x.beginPath(); x.roundRect(R.x, R.y, R.w, R.h, R.r); x.stroke(); x.restore();
  }
  // draw image so that source point (cx, cy) is at the card centre, s = screen px per source px
  media(img, v, a = 1, R = CARD, filter = '') {
    if (a <= 0.002 || !img) return; const x = this.ctx;
    x.save(); this.clipCard(x, R); x.globalAlpha = a; if (filter) x.filter = filter;
    const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
    if (!v.free) {   // keep the picture covering the card (no empty borders)
      const hx = R.w / 2 / v.s, hy = R.h / 2 / v.s;
      v = { ...v, cx: iw > 2 * hx ? Math.min(Math.max(v.cx, hx), iw - hx) : iw / 2, cy: ih > 2 * hy ? Math.min(Math.max(v.cy, hy), ih - hy) : ih / 2 };
    }
    x.fillStyle = '#16181c'; x.fillRect(R.x, R.y, R.w, R.h);
    x.drawImage(img, R.x + R.w / 2 - v.cx * v.s, R.y + R.h / 2 - v.cy * v.s, iw * v.s, ih * v.s);
    x.restore();
  }
  toScr(v, px, py, R = CARD, img = null) {
    if (img && !v.free) { const iw = img.naturalWidth, ih = img.naturalHeight, hx = R.w / 2 / v.s, hy = R.h / 2 / v.s;
      v = { ...v, cx: iw > 2 * hx ? Math.min(Math.max(v.cx, hx), iw - hx) : iw / 2, cy: ih > 2 * hy ? Math.min(Math.max(v.cy, hy), ih - hy) : ih / 2 }; } return [R.x + R.w / 2 + (px - v.cx) * v.s, R.y + R.h / 2 + (py - v.cy) * v.s]; }
  scan(u, a = 1, R = CARD) {   // diagnostic scan line sweeping down the card
    if (u <= 0 || u >= 1 || a <= 0) return; const x = this.ctx, y = R.y + R.h * easeInOut(u);
    x.save(); this.clipCard(x, R); x.globalAlpha = a * Math.sin(Math.PI * u);
    const g = x.createLinearGradient(0, y - 90, 0, y + 4); g.addColorStop(0, 'rgba(74,163,255,0)'); g.addColorStop(1, 'rgba(74,163,255,0.28)');
    x.fillStyle = g; x.fillRect(R.x, y - 90, R.w, 94); x.fillStyle = 'rgba(160,210,255,0.95)'; x.fillRect(R.x, y, R.w, 2.5); x.restore();
  }
  chip(text, x0, y0, a, { color = STEEL, dot = BLUE, align = 'left', size = 22 } = {}) {
    if (a <= 0.01) return; const x = this.ctx; x.save(); x.globalAlpha = a; x.font = `700 ${size}px ${F}`;
    if ('letterSpacing' in x) x.letterSpacing = '2.5px';
    const w = x.measureText(text).width + 52, h = size + 22, X = align === 'right' ? x0 - w : align === 'center' ? x0 - w / 2 : x0;
    x.fillStyle = 'rgba(8,14,24,0.78)'; x.strokeStyle = 'rgba(201,209,219,0.30)'; x.lineWidth = 1.5;
    x.beginPath(); x.roundRect(X, y0, w, h, h / 2); x.fill(); x.stroke();
    x.fillStyle = dot; x.beginPath(); x.arc(X + 20, y0 + h / 2, 5, 0, 7); x.fill();
    x.fillStyle = color; x.textBaseline = 'middle'; x.fillText(text, X + 34, y0 + h / 2 + 1); x.restore();
  }
  ring(px, py, r, a, { color = BLUE, label = '', u = 1 } = {}) {   // highlight ring that draws itself (u 0..1)
    if (a <= 0.01) return; const x = this.ctx; x.save(); x.globalAlpha = a;
    x.shadowColor = 'rgba(74,163,255,0.8)'; x.shadowBlur = 16; x.strokeStyle = color; x.lineWidth = 4;
    x.beginPath(); x.arc(px, py, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * easeOut(u)); x.stroke();
    if (label) {
      x.shadowBlur = 0; x.font = `800 26px ${F}`; x.textAlign = 'center'; x.textBaseline = 'middle';
      const lx = px + r * 0.78, ly = py - r * 0.78; x.fillStyle = 'rgba(8,14,24,0.85)'; x.beginPath(); x.arc(lx, ly, 19, 0, 7); x.fill();
      x.fillStyle = TXT; x.fillText(label, lx, ly + 1);
    }
    x.restore();
  }
  // kinetic headline: words rise in one by one from t0, fade at t1
  headline(lines, t, t0, t1, { y = 1318, size = 66, color = TXT, gap = 1.18, step = 0.12, rule = true } = {}) {
    const a = win(t, t0, t1, 0.25, 0.35); if (a <= 0.01) return; const x = this.ctx;
    x.save(); x.textBaseline = 'alphabetic'; x.textAlign = 'left';
    let k = 0;
    lines.forEach((ln, li) => {
      const font = `800 ${size}px ${F}`; x.font = font; if ('letterSpacing' in x) x.letterSpacing = '1px';
      const sz = fitFontPx(x, ln, size, (q) => `800 ${q}px ${F}`, 1, 960); x.font = `800 ${sz}px ${F}`;
      const words = ln.split(' '), sp = x.measureText(' ').width; let wx = W / 2 - x.measureText(ln).width / 2;
      const by = y + li * sz * gap;
      for (const w of words) {
        const u = easeOut((t - t0 - k * step) / 0.35); k++;
        x.globalAlpha = a * clamp01(u); x.fillStyle = color; x.shadowColor = 'rgba(0,0,0,0.6)'; x.shadowBlur = 14;
        x.fillText(w, wx, by + (1 - clamp01(u)) * 26); wx += x.measureText(w).width + sp;
      }
    });
    if (rule) { const u = easeOut((t - t0) / 0.6); x.globalAlpha = a; x.shadowBlur = 0; x.fillStyle = BLUE; x.fillRect(W / 2 - 60 * u, y - size - 24, 120 * u, 4); }
    x.restore();
  }
  subtitle(t) {
    if (t < T.s2 - 0.2 || t > T.outro) return; const s = SUBS.find((q) => t >= q.t0 - 0.08 && t < q.t1 + 0.25); if (!s) return;
    const a = Math.min(clamp01((t - s.t0 + 0.08) / 0.12), clamp01((s.t1 + 0.25 - t) / 0.12)); const x = this.ctx;
    x.save(); x.globalAlpha = a; x.font = `600 36px ${F}`; x.textAlign = 'center'; x.textBaseline = 'middle';
    let lines = [s.text];
    if (x.measureText(s.text).width > 900) {   // balanced two-line wrap
      const w = s.text.split(' '); let best = null;
      for (let k = 1; k < w.length; k++) { const l1 = w.slice(0, k).join(' '), l2 = w.slice(k).join(' ');
        const m = Math.max(x.measureText(l1).width, x.measureText(l2).width); if (!best || m < best[0]) best = [m, l1, l2]; }
      lines = [best[1], best[2]];
    }
    const tw = Math.max(...lines.map((l) => x.measureText(l).width)), lh = 48, h = lines.length * lh + 16, y0 = 1478;
    x.fillStyle = 'rgba(6,12,22,0.62)'; x.beginPath(); x.roundRect(W / 2 - tw / 2 - 24, y0, tw + 48, h, 14); x.fill();
    x.fillStyle = SUB; lines.forEach((l, i) => x.fillText(l, W / 2, y0 + 8 + lh / 2 + i * lh, 980)); x.restore();
  }

  // ---------- frame ----------------------------------------------------------------------------------------------------
  renderFrame(i) { this.pending = this.renderTime(i / FPS); return this.pending; }
  async grab(m, q) { await this.pending; return this.out.toDataURL(m, q); }

  async renderTime(t) {
    const x = this.ctx, P = this.P;
    // preload the video frames this instant needs
    const need = [];
    for (const s of SEG) { const k = Math.floor((t - s.t0) * FPS) + 1; if (k >= 1 && k <= s.n + 6) need.push([s.d, Math.min(k, s.n)]); }
    const km = Math.floor((t - MATCH.t0) * FPS) + 1; if (km >= 1) need.push([MATCH.d, Math.min(km, MATCH.n)]);
    const imgs = await Promise.all(need.map(([d, k]) => this.frame(d, k)));
    const vid = Object.fromEntries(need.map(([d], j) => [d, imgs[j]]));
    x.drawImage(backgroundCanvas(), 0, 0, W, H);
    if (t < T.outro + 1.0) { this.content(t, vid); }
    if (t >= T.outro) drawOutro(x, t - T.outro);
    drawTopCaption(x, t < T.outro ? 1 : 1 - clamp01((t - T.outro) / 0.9), W);
  }

  content(t, vid) {
    const x = this.ctx, P = this.P;
    x.save(); x.globalAlpha = 1;
    const part = win(t, -1, T.outro, 0.01, 0.6);
    if (part > 0) { x.save(); x.globalAlpha = part; this.chip('REAL CLINICAL CASE · PART 01', W / 2, 246, 1, { align: 'center', size: 19, color: '#dfe7f1' }); x.restore(); }

    // ===== SCENE 01 · TRIPLE HOOK ===================================================================================
    if (t < T.s2 + 0.4) {
      const a3d = 1 - smooth((t - T.photoIn) / 0.35);
      if (a3d > 0) {
        const u = clamp01(t / T.photoIn);
        const gl = this.render3d({ az: lerp(-18, 14, u), el: lerp(-70, -78, u), dist: lerp(210, 175, easeOut(u)), dz: 6 }, t, { suture: 0 });
        x.save(); this.clipCard(x); x.fillStyle = '#0b1220'; x.globalAlpha = a3d; x.fillRect(CARD.x, CARD.y, CARD.w, CARD.h);
        x.drawImage(gl, CARD.x, CARD.y); x.restore();
        this.chip('SCHEMATIC · GENERIC MAXILLA', CARD.x + 24, CARD.y + 24, a3d);
      }
      const ph = smooth((t - T.photoIn) / 0.3) * (1 - smooth((t - T.s2 + 0.1) / 0.45));
      if (ph > 0) {
        const u = clamp01((t - T.photoIn) / (T.s2 - T.photoIn));
        const dim = smooth((t - T.title + 0.1) / 0.4) * 0.72;
        this.media(P.p68, { cx: lerp(660, 655, u), cy: lerp(560, 570, u), s: lerp(1.25, 1.75, easeOut(u)) }, ph, CARD, dim > 0 ? `brightness(${1 - dim})` : '');
        if (t < T.title) this.chip('THIS PATIENT · APPLIANCE INSTALLED', CARD.x + 24, CARD.y + 24, ph);
      }
      this.cardFrame(1);
      // flash-free hard cut accent between model and photo
      // hook questions (first frame readable without sound)
      const qa = 1 - smooth((t - T.title + 0.05) / 0.3);
      const Q = [['ВЗРОСЛЫЙ ПАЦИЕНТ?', 0], ['УЗКАЯ ВЕРХНЯЯ ЧЕЛЮСТЬ?', CUE.q2 - 0.1], ['КАК РАСШИРЯТЬ?', CUE.q3 - 0.1]];
      if (qa > 0) Q.forEach(([s, t0], i) => {
        const u = i === 0 ? 1 : easeOut((t - t0) / 0.28); if (u <= 0) return;
        x.save(); x.globalAlpha = qa * u; x.textAlign = 'center'; x.font = `800 78px ${F}`;
        const sz = Math.min(78, 78 * 960 / x.measureText(s).width); x.font = `800 ${sz}px ${F}`;
        x.shadowColor = 'rgba(0,0,0,0.7)'; x.shadowBlur = 18; x.fillStyle = i === 2 ? BLUE : TXT;
        x.fillText(s, W / 2, 1330 + i * 100 + (1 - u) * 30); x.restore();
      });
      // MISMARPE title
      const ta = smooth((t - T.title) / 0.25) * (1 - smooth((t - T.s2 + 0.15) / 0.4));
      if (ta > 0) {
        const u = easeOut((t - T.title) / 0.6);
        x.save(); x.globalAlpha = ta; x.textAlign = 'center'; x.shadowColor = 'rgba(0,0,0,0.75)'; x.shadowBlur = 26;
        x.font = `900 ${Math.round(lerp(150, 138, u))}px ${F}`; if ('letterSpacing' in x) x.letterSpacing = `${lerp(30, 12, u)}px`;
        x.fillStyle = TXT; x.fillText('MISMARPE', W / 2 + 6, CARD.y + CARD.h / 2 + 40);
        x.shadowBlur = 0; x.fillStyle = BLUE; x.fillRect(W / 2 - 230 * u, CARD.y + CARD.h / 2 + 80, 460 * u, 5);
        x.restore();
        const sa = ta * smooth((t - T.title - 0.35) / 0.4);
        x.save(); x.globalAlpha = sa; x.textAlign = 'center'; x.font = `600 33px ${F}`; x.fillStyle = '#e8eef7';
        x.fillText('Minimally Invasive Surgical and', W / 2, 1335); x.fillText('Miniscrew-Assisted Rapid Palatal Expansion', W / 2, 1385, 980);
        x.restore();
        this.chip('MODIFIED PROTOCOL · THIS CASE', W / 2, 1440, sa, { align: 'center', size: 20 });
      }
    }

    // ===== SCENE 02 · DIGITAL WORKFLOW (author's STL-project video) ===============================================
    if (t >= T.s2 - 0.1 && t < T.s3 + 0.5) {
      const a = smooth((t - T.s2 + 0.1) / 0.4) * (1 - smooth((t - T.s3) / 0.45));
      const seg = [...SEG].reverse().find((s) => t >= s.t0) || SEG[0];
      const im = vid[seg.d]; const u = clamp01((t - seg.t0) / (seg.n / FPS));
      const views = { a: [688, 470, 1.12, 1.2], b: [688, 420, 1.1, 1.16], c: [700, 430, 1.1, 1.18] }[seg.d];
      this.media(im, { cx: views[0], cy: views[1], s: lerp(views[2], views[3], u) }, a);
      // cut accent: brief scan at each segment change
      for (const s of SEG.slice(1)) this.scan((t - s.t0 + 0.05) / 0.45, 0.6 * a);
      this.cardFrame(a);
      this.chip('DIGITAL PROJECT · THIS PATIENT', CARD.x + 24, CARD.y + 24, a);
      const L = [['UPPER-ARCH MODEL', T.s2 + 0.3], ['MOLAR BANDS', SEG[1].t0 + 0.2], ['EXPANSION SCREW', SEG[1].t0 + 1.0], ['4 MINISCREW HOLES', SEG[2].t0 + 0.3]];
      L.forEach(([s, t0], i) => this.chip(s, CARD.x + 24, CARD.y + CARD.h - 74 - (L.length - 1 - i) * 56, a * smooth((t - t0) / 0.3), { color: TXT, size: 20 }));
      this.headline(['DIGITAL PLANNING'], t, T.s2 + 0.15, T.s3 + 0.1);
    }

    // ===== SCENE 03 · CBCT PLANNING (pre-op screenshot) ============================================================
    if (t >= T.s3 - 0.1 && t < T.s4 + 0.5) {
      const a = smooth((t - T.s3 + 0.1) / 0.4) * (1 - smooth((t - T.s4) / 0.4));
      const s0 = T.s3, pc = (r, s) => ({ cx: r[0] + r[2] / 2, cy: r[1] + r[3] / 2, s });
      const K = [
        { t: s0, ...pc([0, 0, 1493, 955], 0.67) }, { t: s0 + 0.9, ...pc([0, 0, 1493, 955], 0.67) },
        { t: s0 + 1.35, ...pc(CB.tl, 1.3) }, { t: s0 + 2.0, ...pc(CB.tl, 1.36) },
        { t: s0 + 2.45, ...pc(CB.tr, 1.3) }, { t: s0 + 3.05, ...pc(CB.tr, 1.36) },
        { t: s0 + 3.5, ...pc(CB.bl, 1.3) }, { t: s0 + 4.1, ...pc(CB.bl, 1.36) },
        { t: s0 + 4.55, ...pc(CB.br, 1.3) }, { t: s0 + 5.25, ...pc(CB.br, 1.36) },
        { t: s0 + 5.9, cx: 1160, cy: 600, s: 2.55 }, { t: T.s4, cx: 1160, cy: 598, s: 2.7 },
      ];
      const v = keys(K, t);
      this.media(P.cbct, v, a);
      // spotlight the active panel
      const act = t < s0 + 1.1 ? null : t < s0 + 2.2 ? CB.tl : t < s0 + 3.3 ? CB.tr : t < s0 + 4.35 ? CB.bl : CB.br;
      if (act) {
        const [x0, y0] = this.toScr(v, act[0], act[1], CARD, P.cbct), [x1, y1] = this.toScr(v, act[0] + act[2], act[1] + act[3], CARD, P.cbct);
        x.save(); this.clipCard(x); x.globalAlpha = a * 0.62; x.fillStyle = '#05080e';
        x.beginPath(); x.rect(CARD.x, CARD.y, CARD.w, CARD.h); x.rect(x0, y0, x1 - x0, y1 - y0); x.fill('evenodd');
        x.globalAlpha = a; x.strokeStyle = 'rgba(74,163,255,0.85)'; x.lineWidth = 3; x.strokeRect(x0, y0, x1 - x0, y1 - y0); x.restore();
      }
      this.scan((t - s0 - 0.1) / 0.9, a);
      // red-circle zone (the author's mark) — emphasised, not redrawn
      const za = a * smooth((t - s0 - 5.9) / 0.4);
      if (za > 0) { const [px, py] = this.toScr(v, 1160, 580, CARD, P.cbct); this.ring(px, py, 175, za, { color: '#ffffff', u: (t - s0 - 5.9) / 0.6 }); }
      this.cardFrame(a);
      this.chip('PRE-OP CBCT PLANNING', CARD.x + 24, CARD.y + 24, a);
      const lab = t < s0 + 1.1 ? 'MPR · 3D' : t < s0 + 2.2 ? '3D RECONSTRUCTION' : t < s0 + 3.3 ? 'CORONAL' : t < s0 + 4.35 ? 'AXIAL'
        : t < s0 + 5.8 ? 'SAGITTAL · PLANNED TRAJECTORIES' : 'APEX vs CORTICAL PLATE · PLAN';
      this.chip(lab, CARD.x + CARD.w - 24, CARD.y + CARD.h - 66, a, { align: 'right', color: TXT, size: 20 });
      this.headline(['CBCT-GUIDED PLANNING'], t, T.s3 + 0.15, T.s4 + 0.05);
    }

    // ===== SCENE 04 · MID-VIDEO HOOK (schematic suture) ============================================================
    if (t >= T.s4 - 0.1 && t < T.s5 + 0.5) {
      const a = smooth((t - T.s4 + 0.05) / 0.35) * (1 - smooth((t - T.s5) / 0.45));
      const u = clamp01((t - T.s4) / (T.s5 - T.s4));
      const pulse = 0.55 + 0.45 * Math.sin((t - CUE.resist) * 5.5) ** 2;
      const gl = this.render3d({ az: lerp(10, -6, u), el: lerp(-80, -84, u), dist: lerp(190, 150, easeInOut(u)), dz: 6 }, t,
        { suture: smooth((t - T.s4 - 0.3) / 0.6) * (t > CUE.resist ? pulse : 0.8), dark: 0.15 });
      x.save(); this.clipCard(x); x.globalAlpha = a; x.fillStyle = '#0b1220'; x.fillRect(CARD.x, CARD.y, CARD.w, CARD.h); x.drawImage(gl, CARD.x, CARD.y); x.restore();
      // label at the suture (projected from 3D)
      const mid = this.suture[Math.floor(this.suture.length * 0.55)]; const [lx, ly] = this.project(mid);
      this.chip('MIDPALATAL SUTURE', lx + 30, ly - 22, a * smooth((t - T.s4 - 0.6) / 0.4), { color: TXT, size: 20 });
      this.cardFrame(a); this.chip('SCHEMATIC · GENERIC ANATOMY', CARD.x + 24, CARD.y + 24, a);
      const ha = win(t, T.s4 + 0.05, T.s5 + 0.05, 0.25, 0.3);
      x.save(); x.globalAlpha = ha; x.textAlign = 'center'; x.shadowColor = 'rgba(0,0,0,0.7)'; x.shadowBlur = 18;
      const l1 = 'НО ЧТО ДЕЛАТЬ', l2 = 'С КОСТНЫМ СОПРОТИВЛЕНИЕМ?';
      x.font = `800 72px ${F}`; const sz = Math.min(72, 72 * 960 / x.measureText(l2).width); x.font = `800 ${sz}px ${F}`;
      const u1 = easeOut((t - T.s4) / 0.3), u2 = easeOut((t - T.s4 - 0.25) / 0.3);
      x.globalAlpha = ha * u1; x.fillStyle = TXT; x.fillText(l1, W / 2, 1330 + (1 - u1) * 24);
      x.globalAlpha = ha * u2; x.fillStyle = BLUE; x.fillText(l2, W / 2, 1330 + sz * 1.2 + (1 - u2) * 24); x.restore();
    }

    // ===== SCENE 05 · SURGICAL ASSISTANCE (author's photos → schematic region) =====================================
    if (t >= T.s5 - 0.1 && t < T.s6 + 0.5) {
      const a = smooth((t - T.s5 + 0.1) / 0.4) * (1 - smooth((t - T.s6) / 0.4));
      const tA = T.s5, tB = T.s5 + 2.25, tC = T.s5 + 3.35, tD = (CUE.surg - 0.35), tE = T.s6 - 1.55;
      // 1) vestibular access photo
      const pa = 1 - smooth((t - tB) / 0.5);
      if (pa > 0) this.media(P.p64, { cx: lerp(640, 632, clamp01((t - tA) / 2.5)), cy: 300, s: lerp(1.15, 1.6, easeOut(clamp01((t - tA) / 2.6))) }, a * pa);
      // 2) schematic frontal: interincisal region (zone only, no cut line, no depth)
      const fa = smooth((t - tB) / 0.5) * (1 - smooth((t - tC) / 0.45));
      if (fa > 0) {
        const u = clamp01((t - tB) / (tC - tB + 0.5));
        const gl = this.render3d({ az: lerp(8, 0, u), el: lerp(-12, -6, u), dist: lerp(200, 185, u), dy: -4, dz: 0 }, t, { suture: 0 });
        x.save(); this.clipCard(x); x.globalAlpha = a * fa; x.fillStyle = '#0b1220'; x.fillRect(CARD.x, CARD.y, CARD.w, CARD.h); x.drawImage(gl, CARD.x, CARD.y);
        const [zx, zy] = this.project(new THREE.Vector3(0, 9, 2)); const g = x.createRadialGradient(zx, zy, 0, zx, zy, 110);
        g.addColorStop(0, 'rgba(74,163,255,0.55)'); g.addColorStop(1, 'rgba(74,163,255,0)'); x.fillStyle = g; x.fillRect(zx - 120, zy - 120, 240, 240); x.restore();
        this.chip('INTERINCISAL REGION · SCHEMATIC', CARD.x + CARD.w - 24, CARD.y + CARD.h - 66, a * fa, { align: 'right', color: TXT, size: 20 });
      }
      // 3) palatal photo
      const pb = smooth((t - tC) / 0.45) * (1 - smooth((t - tE) / 0.5));
      if (pb > 0) this.media(P.p65, { cx: 690, cy: lerp(470, 430, clamp01((t - tC) / 2.5)), s: lerp(1.15, 1.55, easeOut(clamp01((t - tC) / 2.6))) }, a * pb);
      // 4) schematic palatal: midline region
      const sa = smooth((t - tE) / 0.5);
      if (sa > 0) {
        const u = clamp01((t - tE) / 1.6);
        const gl = this.render3d({ az: 0, el: lerp(-70, -82, u), dist: lerp(175, 160, u), dz: 6 }, t, { suture: 0.85 * smooth((t - tE - 0.3) / 0.5) });
        x.save(); this.clipCard(x); x.globalAlpha = a * sa; x.fillStyle = '#0b1220'; x.fillRect(CARD.x, CARD.y, CARD.w, CARD.h); x.drawImage(gl, CARD.x, CARD.y); x.restore();
        this.chip('MIDPALATAL REGION · SCHEMATIC', CARD.x + CARD.w - 24, CARD.y + CARD.h - 66, a * sa, { align: 'right', color: TXT, size: 20 });
      }
      this.scan((t - tB + 0.2) / 0.7, 0.7 * a); this.scan((t - tE + 0.2) / 0.7, 0.7 * a);
      this.cardFrame(a);
      const photo = (pa > 0.5 || pb > 0.5);
      this.chip(photo ? (pa > 0.5 ? 'CLINICAL · STEP 1 · VESTIBULAR ACCESS' : 'CLINICAL · STEP 2 · MIDPALATAL AREA') : 'SCHEMATIC · GENERIC ANATOMY', CARD.x + 24, CARD.y + 24, a);
      this.headline(['MINIMALLY INVASIVE', 'SURGICAL ASSISTANCE'], t, T.s5 + 0.2, T.s6 + 0.05, { size: 60, y: 1300 });
    }

    // ===== SCENE 06 · EXPANDER INSTALLATION — MATCH CUT ============================================================
    if (t >= T.s6 - 0.1 && t < T.s7 + 0.5) {
      const a = smooth((t - T.s6 + 0.1) / 0.4) * (1 - smooth((t - T.s7) / 0.4));
      const tX = T.s6 + MATCH.n / FPS - 0.35;     // digital lands on the clinical pose -> dissolve
      const v = { cx: 640, cy: lerp(600, 620, clamp01((t - T.s6) / 5.5)), s: lerp(1.32, 1.5, easeInOut(clamp01((t - T.s6) / 5.5))) };
      const da = 1 - smooth((t - tX) / 0.9);
      this.media(P.p66, v, a);
      if (da > 0) this.media(vid.m || this.mLastImg, v, a * da);
      // wipe line at the dissolve
      this.scan((t - tX + 0.05) / 0.95, a);
      this.cardFrame(a);
      this.chip(da > 0.5 ? 'DIGITAL PROJECT · MIRRORED TO PHOTO VIEW' : 'CLINICAL · APPLIANCE IN PLACE', CARD.x + 24, CARD.y + 24, a);
      this.headline(['FROM DIGITAL', 'TO CLINICAL'], t, T.s6 + 0.15, T.s7 + 0.05, { size: 66 });
    }

    // ===== SCENE 07 · SURGICAL GUIDE ====================================================================================
    if (t >= T.s7 - 0.1 && t < T.s8 + 0.5) {
      const a = smooth((t - T.s7 + 0.1) / 0.4) * (1 - smooth((t - T.s8) / 0.4));
      const u = clamp01((t - T.s7) / (T.s8 - T.s7));
      const v = { cx: lerp(660, 688, u), cy: lerp(560, 612, u), s: lerp(1.3, 2.05, easeInOut(u)) };
      this.media(P.p67, v, a);
      GUIDE.forEach(([gx, gy], i) => {
        const t0 = CUE.transfer - 0.4 + i * 0.32, [px, py] = this.toScr(v, gx, gy, CARD, P.p67);
        this.ring(px, py, 34 * v.s, a * smooth((t - t0) / 0.25), { u: (t - t0) / 0.45, label: String(i + 1) });
      });
      this.cardFrame(a);
      this.chip('SURGICAL GUIDE · 4 GUIDE SLEEVES', CARD.x + 24, CARD.y + 24, a);
      this.headline(['GUIDED MINISCREW', 'PLACEMENT'], t, T.s7 + 0.15, T.s8 + 0.05, { size: 64 });
    }

    // ===== SCENE 08 · FINAL INSTALLATION ================================================================================
    if (t >= T.s8 - 0.1 && t < T.s9 + 0.5) {
      const a = smooth((t - T.s8 + 0.1) / 0.4) * (1 - smooth((t - T.s9) / 0.45));
      const tS = CUE.next - 0.6;   // split screen
      const sp = smooth((t - tS) / 0.6);
      const u = clamp01((t - T.s8) / (tS - T.s8));
      const v = { cx: lerp(640, 662, u), cy: lerp(560, 562, u), s: lerp(1.45, 2.15, easeInOut(u)) };
      if (sp < 1) {
        this.media(P.p68, v, a * (1 - sp));
        SCREWS.forEach(([sx, sy], i) => {
          const t0 = CUE.s8 + 0.05 + i * 0.34, [px, py] = this.toScr(v, sx, sy, CARD, P.p68);
          this.ring(px, py, 30 * v.s, a * (1 - sp) * smooth((t - t0) / 0.2), { u: (t - t0) / 0.4, label: String(i + 1) });
        });
        this.cardFrame(a * (1 - sp));
        this.chip('CLINICAL · 4 MINISCREWS PLACED', CARD.x + 24, CARD.y + 24, a * (1 - sp));
      }
      if (sp > 0) {
        const R1 = { x: 40, y: 330, w: 1000, h: 440, r: 22 }, R2 = { x: 40, y: 790, w: 1000, h: 440, r: 22 }, k = easeOut(sp);
        this.media(this.mLastImg, { cx: 640, cy: 640, s: 1.62 }, a * sp, { ...R1, y: R1.y - (1 - k) * 40 });
        this.media(P.p68, { cx: 660, cy: 565, s: 1.62 }, a * sp, { ...R2, y: R2.y + (1 - k) * 40 });
        this.cardFrame(a * sp, R1); this.cardFrame(a * sp, R2);
        this.chip('DIGITAL PROJECT · MIRRORED', R1.x + 20, R1.y + 20, a * sp, { size: 19 });
        this.chip('CLINICAL', R2.x + 20, R2.y + 20, a * sp, { size: 19 });
      }
      const tA = CUE.s8 - 0.05, tB = CUE.ready - 0.25;
      this.headline(['4 MINISCREWS'], t, tA, T.s9 + 0.05, { y: 1318 });
      const sa = win(t, tB, T.s9 + 0.05, 0.3, 0.3);
      if (sa > 0) { x.save(); x.globalAlpha = sa; x.textAlign = 'center'; x.font = `700 40px ${F}`; if ('letterSpacing' in x) x.letterSpacing = '6px';
        x.fillStyle = BLUE; x.fillText('SKELETAL ANCHORAGE', W / 2 + 3, 1400); x.restore(); }
    }

    // ===== SCENE 09 · FINAL HOOK ========================================================================================
    if (t >= T.s9 - 0.1) {
      const a = smooth((t - T.s9 + 0.1) / 0.4);
      const tD = CUE.open - 0.1;
      const pa = 1 - smooth((t - tD) / 1.0);
      if (pa > 0) this.media(P.p68, { cx: 650, cy: 520, s: lerp(1.3, 1.2, clamp01((t - T.s9) / 1.5)) }, a * pa, CARD, `brightness(${1 - 0.35 * smooth((t - T.s9) / 1.2)})`);
      const ga = smooth((t - tD) / 1.0);
      if (ga > 0) {
        const u = clamp01((t - tD) / (T.outro - tD));
        const pulse = 0.5 + 0.5 * Math.sin((t - tD) * 3.2) ** 2;
        const gl = this.render3d({ az: lerp(-8, 8, u), el: -84, dist: lerp(175, 150, easeInOut(u)), dz: 6 }, t, { dark: 1, suture: smooth((t - tD - 0.5) / 0.6) * pulse });
        x.save(); this.clipCard(x); x.globalAlpha = a * ga; x.fillStyle = '#070b13'; x.fillRect(CARD.x, CARD.y, CARD.w, CARD.h); x.drawImage(gl, CARD.x, CARD.y); x.restore();
        this.chip('SCHEMATIC · GENERIC ANATOMY', CARD.x + 24, CARD.y + 24, a * ga);
      } else this.chip('CLINICAL · END OF PART 01', CARD.x + 24, CARD.y + 24, a);
      this.cardFrame(a);
      this.headline(['WILL THE SUTURE OPEN?'], t, CUE.open - 0.2, T.outro + 0.6, { size: 64 });
      const pa2 = win(t, CUE.part - 0.2, T.outro + 0.6, 0.3, 0.4);
      if (pa2 > 0) { x.save(); x.globalAlpha = pa2; x.textAlign = 'center'; x.font = `700 38px ${F}`; if ('letterSpacing' in x) x.letterSpacing = '6px';
        x.fillStyle = BLUE; x.fillText('PART 02 — COMING NEXT', W / 2 + 3, 1400); x.restore(); }
    }

    this.subtitle(t);
    x.restore();
  }
  get mLastImg() { return this._ml; }
  set mLast(v) { this._ml = v; }
}
