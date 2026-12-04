import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Jaw, contactY } from './model.js';
import { NUM, COL, DURATION, SCENES, VO } from './data.js';
import { Overlay } from './overlay.js';

const W = 1080, H = 1920;
const params = new URLSearchParams(location.search);
const RES = parseFloat(params.get('res') || '0.5');
const SHOW_VO = params.get('vo') !== '0';
const RENDER_MODE = params.has('render');

// ---------------------------------------------------------------- renderer
const stage = document.getElementById('stage');
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.setSize(W * RES, H * RES, false);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.domElement.id = 'gl';
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.55;

const key = new THREE.DirectionalLight('#fff6ea', 2.1); key.position.set(-60, 120, 140); scene.add(key);
const rim = new THREE.DirectionalLight('#bfe9ff', 1.3); rim.position.set(90, 40, -160); scene.add(rim);
const fill = new THREE.DirectionalLight('#ffffff', 0.5); fill.position.set(120, -60, 80); scene.add(fill);
scene.add(new THREE.HemisphereLight('#e9eef5', '#2a2522', 0.35));

const toothMat = new THREE.MeshPhysicalMaterial({
  vertexColors: true, roughness: 0.3, metalness: 0, clearcoat: 0.7, clearcoatRoughness: 0.22,
  sheen: 0.25, sheenColor: new THREE.Color('#ffffff'), sheenRoughness: 0.5, emissive: new THREE.Color(0, 0, 0),
});
const gumMat = new THREE.MeshPhysicalMaterial({
  color: '#c9737a', roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.35, sheen: 0.6, sheenColor: new THREE.Color('#ffc6c6'), side: THREE.DoubleSide,
});

const lower = new Jaw(false, toothMat, gumMat);
const upper = new Jaw(true, toothMat, gumMat);
// hierarchy: hinge (condyle) -> book (occlusal hinge) -> upper jaw
const hinge = new THREE.Group(); hinge.position.set(0, 22, -58);
const book = new THREE.Group(); book.position.set(0, -22, 8); // world pivot (0,0,-50)
hinge.add(book); book.add(upper.group); upper.group.position.set(0, 0, 50);
upper.group.position.y = 0.25; // light occlusal contact gap
const world = new THREE.Group(); world.add(lower.group); world.add(hinge); scene.add(world);

// ---------------------------------------------------------------- timeline helpers
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ease = (x) => { x = clamp(x); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
const easeExpo = (x) => { x = clamp(x); return x === 0 ? 0 : x === 1 ? 1 : x < 0.5 ? Math.pow(2, 20 * x - 10) / 2 : (2 - Math.pow(2, -20 * x + 10)) / 2; };
const ramp = (t, a, b, e = ease) => e((t - a) / (b - a));
const lerp = (a, b, k) => a + (b - a) * k;
// piecewise track: [[t, value], ...] eased between keys
function track(keys, t, e = ease) {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 0; i < keys.length - 1; i++) {
    const [t0, v0] = keys[i], [t1, v1, ef] = keys[i + 1];
    if (t <= t1) return lerp(v0, v1, (ef || e)((t - t0) / (t1 - t0)));
  }
  return keys[keys.length - 1][1];
}

// ---------------------------------------------------------------- camera shots
// pos, target, up, fov. up 'Y' = (0,1,0), 'Z' = (0,0,-1) (occlusal, incisors at screen edges)
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const UPY = V(0, 1, 0), UPZ = V(0, 0, -1);
const SHOT = {
  front:     { p: V(0, 12, 190), g: V(0, 4, -12), u: UPY, f: 30 },
  front2:    { p: V(-55, 8, 175), g: V(0, 4, -10), u: UPY, f: 30 },
  three4:    { p: V(-150, 8, 95), g: V(0, 2, -4), u: UPY, f: 30 },
  ojClose:   { p: V(-92, -4, 6), g: V(0, 5, 6), u: UPY, f: 34 },
  ojClose2:  { p: V(-84, -4, 6.5), g: V(0, 5, 6.5), u: UPY, f: 34 },
  upperOcc:  { p: V(0, 185, -58), g: V(0, 0, -68), u: UPZ, f: 34 },
  upperSeg:  { p: V(-10, 140, -47), g: V(-10, 0, -55), u: UPZ, f: 34 },
  bookAll:   { p: V(0, 285, -60), g: V(0, 0, -68), u: UPZ, f: 34 },
  bookAll2:  { p: V(0, 275, -61), g: V(0, 0, -68), u: UPZ, f: 34 },
  bookAnt:   { p: V(0, 268, -62), g: V(0, 0, -69), u: UPZ, f: 34 },
  hero:      { p: V(-105, 36, 150), g: V(0, 2, -14), u: UPY, f: 30 },
  hero2:     { p: V(-80, 30, 165), g: V(0, -8, -14), u: UPY, f: 30 },
};
// [time, shot, easing]
const CAM = [
  [0, 'front'], [2.1, 'front2'], [3.05, 'three4'], [3.55, 'ojClose', easeExpo], [5.0, 'ojClose2'],
  [7.0, 'upperOcc'], [8.6, 'upperOcc'], [9.6, 'upperSeg'], [14.8, 'upperSeg'], [16.0, 'upperOcc'], [19.0, 'upperOcc'],
  [21.0, 'upperOcc'], [22.6, 'ojClose'], [24.4, 'ojClose'], [26.6, 'bookAll'], [33.6, 'bookAll2'], [36.0, 'bookAll'],
  [41.0, 'bookAll'], [44.0, 'bookAnt'], [49.0, 'bookAll'], [54.0, 'bookAll'],
  [57.2, 'bookAll'], [58.7, 'hero'], [59.3, 'ojClose'], [60.3, 'ojClose2'], [61.0, 'hero2'], [63.0, 'hero2'],
];
function camAt(t, cam) {
  let a = CAM[0], b = CAM[0], k = 0;
  for (let i = 0; i < CAM.length - 1; i++) if (t >= CAM[i][0] && t <= CAM[i + 1][0]) { a = CAM[i]; b = CAM[i + 1]; k = (b[2] || ease)((t - a[0]) / (b[0] - a[0])); break; }
  if (t > CAM[CAM.length - 1][0]) { a = b = CAM[CAM.length - 1]; }
  const A = SHOT[a[1]], B = SHOT[b[1]];
  cam.position.lerpVectors(A.p, B.p, k);
  const g = new THREE.Vector3().lerpVectors(A.g, B.g, k);
  cam.up.lerpVectors(A.u, B.u, k).normalize();
  cam.fov = lerp(A.f, B.f, k);
  cam.lookAt(g); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
}

const camMain = new THREE.PerspectiveCamera(30, W / H, 1, 3000);
const camA = new THREE.PerspectiveCamera(34, 1, 1, 3000);
const camB = new THREE.PerspectiveCamera(34, 1, 1, 3000);

// ---------------------------------------------------------------- state
export function stateAt(t) {
  const crowd = track([[0, 1], [0.35, 1], [2.0, 0], [5.3, 0], [7.0, 1], [19.4, 1], [21.0, 0]], t);
  const hingeDeg = track([[0, 13], [2.0, 13], [3.0, 0]], t);
  const bookK = track([[0, 0], [5.0, 0], [7.0, 1], [21.0, 1], [22.6, 0], [24.5, 0], [26.6, 1], [57.2, 1], [58.7, 0]], t);
  // anterior width scales (IPR on upper / build-ups on lower): demo + illustrative outcome
  const upAnt = track([[0, 1], [49.6, 1], [50.9, NUM.iprScale], [51.6, NUM.iprScale], [52.0, 1], [57.4, 1], [58.6, NUM.iprScale]], t);
  const loAnt = track([[0, 1], [51.9, 1], [52.9, 37.06 / 35], [53.3, 37.06 / 35], [53.8, 1]], t);
  const z0 = track([[0, 4.6], [57.4, 4.6], [58.6, 2.2]], t);
  return { crowd, hingeDeg, bookK, upAnt, loAnt, z0 };
}

function applyState(s) {
  lower.update(s.crowd, s.loAnt, 0);
  upper.update(s.crowd, s.upAnt, s.z0);
  hinge.rotation.x = -s.hingeDeg * Math.PI / 180;
  book.rotation.x = -Math.PI * s.bookK;
  world.updateMatrixWorld(true);
}

// highlight: per-tooth emissive
const hl = new Map();
function highlight(t) {
  for (const j of [upper, lower]) for (const th of j.teeth) { th.mesh.material.emissive.setRGB(0, 0, 0); th.mesh.material.emissiveIntensity = 0; }
  const set = (jaw, fdis, col, k) => { if (k <= 0.001) return; for (const f of fdis) { const th = jaw.byFdi(f); if (!th) continue; const m = th.mesh.material; m.emissive.set(col); m.emissiveIntensity = Math.max(m.emissiveIntensity, 0.32 * k); } };
  const win = (a, b, fi = 0.4, fo = 0.4) => clamp((t - a) / fi) * clamp((b - t) / fo);
  // Space analysis segments
  set(upper, [12, 11, 21, 22], COL.teal, win(7.2, 8.2) );
  set(upper, [13, 14, 15], COL.teal, win(7.7, 8.7) + win(10.4, 12.6));
  set(upper, [23, 24, 25], COL.teal, win(8.2, 9.2) + win(16.0, 18.6) * 0.5);
  set(upper, [13, 14, 15], COL.red, win(12.6, 18.8));
  set(upper, [12, 11, 21, 22], COL.teal, win(16.0, 18.6) * 0.5);
  // Bolton
  set(upper, [13, 12, 11, 21, 22, 23], COL.amber, win(27.0, 34.2));
  set(lower, [43, 42, 41, 31, 32, 33], COL.amber, win(29.0, 34.2));
  const spread = (fdiU, fdiL, a) => { set(upper, fdiU, COL.amber, win(a, 40.4)); set(lower, fdiL, COL.amber, win(a, 40.4)); };
  spread([13, 12, 11, 21, 22, 23], [43, 42, 41, 31, 32, 33], 34.0);
  spread([14, 24], [44, 34], 34.6); spread([15, 25], [45, 35], 35.2); spread([16, 26], [46, 36], 35.8);
  set(upper, [13, 12, 11, 21, 22, 23], COL.amber, win(41.2, 47.4));
  set(lower, [43, 42, 41, 31, 32, 33], COL.amber, win(41.2, 47.4));
  set(upper, [13, 12, 11, 21, 22, 23], COL.red, win(47.2, 49.6));
  set(upper, [13, 12, 11, 21, 22, 23], COL.teal, win(49.6, 51.8) * 0.8);
  set(lower, [43, 42, 41, 31, 32, 33], COL.teal, win(51.8, 53.8) * 0.8);
}

// ---------------------------------------------------------------- overlay
const overlay = new Overlay(document.getElementById('ov'), W, H, RES);

function projector(cam, rect) {
  return (v) => { const p = v.clone().project(cam); return { x: rect.x + (p.x + 1) / 2 * rect.w, y: rect.y + (1 - p.y) / 2 * rect.h, z: p.z }; };
}
// world-space helpers
const toothLocal = (jaw, fdi, x, y, z) => { const th = jaw.byFdi(fdi); return new THREE.Vector3(x, y, z).applyMatrix4(th.mesh.matrixWorld); };
function contacts(jaw, fdi) {
  const th = jaw.byFdi(fdi); const d = th.d; const y = contactY(d);
  const mes = -th.side * d.w / 2 * 0.98, dis = th.side * d.w / 2 * 0.98;
  return { m: toothLocal(jaw, fdi, mes, y, 0), d: toothLocal(jaw, fdi, dis, y, 0), w: d.w * th.ws, th };
}
function archWorld(jaw, s0, s1, n = 40, y = -0.8) {
  const pts = []; for (let i = 0; i <= n; i++) { const s = lerp(s0, s1, i / n); pts.push(jaw.archPoint(s, y).applyMatrix4(jaw.group.matrixWorld)); } return pts;
}
// overjet geometry: upper 11 incisal edge vs lower 41 labial face, in the sagittal plane
function overjetPts() {
  const u = upper.byFdi(11), l = lower.byFdi(41);
  const ue = toothLocal(upper, 11, 0, 1.0 * u.d.h, u.d.t * 0.06);
  const le = toothLocal(lower, 41, 0, 0.82 * l.d.h, l.d.t * 0.36);
  const a = new THREE.Vector3(ue.x, ue.y, le.z), b = ue.clone();
  return [a, b];
}

function drawScene(t, cam, rect, mode) {
  overlay.scene(t, {
    P: projector(cam, rect), rect, mode, NUM, COL,
    upper, lower, contacts, archWorld, overjetPts, toothLocal,
  });
}

// ---------------------------------------------------------------- render
export function renderAt(t) {
  t = clamp(t, 0, DURATION);
  const s = stateAt(t);
  applyState(s);
  highlight(t);
  overlay.begin();
  const split = t >= 53.8 && t < 58.4 ? track([[53.8, 0], [54.6, 1], [57.0, 1], [58.0, 0]], t) : 0;
  renderer.setScissorTest(true);
  renderer.setClearColor(0x000000, 0);
  if (split > 0.001) {
    // two panels slide in from the full frame, then merge back
    const gap = 18 * split, ph = lerp(H, 1180, split), pw = lerp(W, (W - gap * 3) / 2, split);
    const py = lerp(0, 430, split);
    const rA = { x: lerp(0, gap, split), y: py, w: pw, h: ph };
    const rB = { x: lerp(0, W - gap - pw, split), y: py, w: pw, h: ph };
    renderer.setViewport(0, 0, W * RES, H * RES); renderer.setScissor(0, 0, W * RES, H * RES); renderer.clear();
    const vp = (r, c) => { c.aspect = r.w / r.h; c.updateProjectionMatrix(); renderer.setViewport(r.x * RES, (H - r.y - r.h) * RES, r.w * RES, r.h * RES); renderer.setScissor(r.x * RES, (H - r.y - r.h) * RES, r.w * RES, r.h * RES); renderer.render(scene, c); };
    camAt(t, camA); camA.position.set(0, 175, -64); camA.up.copy(UPZ); camA.fov = 40; camA.lookAt(0, 0, -76); camA.updateMatrixWorld();
    camAt(t, camB); camB.position.set(0, 250, -40); camB.up.copy(UPZ); camB.fov = 40; camB.lookAt(0, 0, -48); camB.updateMatrixWorld();
    vp(rA, camA); vp(rB, camB);
    overlay.panels(t, split, rA, rB, { A: projector(camA, rA), B: projector(camB, rB), upper, lower, contacts, archWorld, NUM, COL });
    drawScene(t, camMain, { x: 0, y: 0, w: W, h: H }, 'split');
  } else {
    camAt(t, camMain); camMain.aspect = W / H; camMain.updateProjectionMatrix();
    renderer.setViewport(0, 0, W * RES, H * RES); renderer.setScissor(0, 0, W * RES, H * RES);
    renderer.clear(); renderer.render(scene, camMain);
    drawScene(t, camMain, { x: 0, y: 0, w: W, h: H }, 'full');
  }
  if (SHOW_VO) overlay.vo(t, VO);
  overlay.chrome(t, SCENES, RENDER_MODE);
}
window.renderAt = renderAt;
window.DURATION = DURATION;

// ---------------------------------------------------------------- interactive player
if (!RENDER_MODE) {
  const ui = document.getElementById('ui'); ui.hidden = false;
  const scrub = document.getElementById('scrub'); scrub.max = DURATION; scrub.step = 0.01;
  const btn = document.getElementById('play'); const tc = document.getElementById('tc');
  let playing = true, t0 = performance.now(), base = parseFloat(params.get('t') || '0');
  const sb = document.getElementById('scenes');
  SCENES.forEach((s) => { const b = document.createElement('button'); b.textContent = s.id; b.title = s.name; b.onclick = () => { base = s.t0; t0 = performance.now(); }; sb.appendChild(b); });
  btn.onclick = () => { playing = !playing; base = cur; t0 = performance.now(); btn.textContent = playing ? '❚❚' : '▶'; };
  scrub.oninput = () => { base = parseFloat(scrub.value); t0 = performance.now(); };
  let cur = base;
  const loop = (now) => { cur = playing ? base + (now - t0) / 1000 : base; if (cur > DURATION) { base = 0; t0 = now; cur = 0; } renderAt(cur); scrub.value = cur; tc.textContent = cur.toFixed(2) + 's'; requestAnimationFrame(loop); };
  document.fonts.ready.then(() => requestAnimationFrame(loop));
} else {
  document.fonts.ready.then(() => { window.READY = true; });
}
