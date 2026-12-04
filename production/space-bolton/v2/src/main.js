import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { loadTeeth, Jaw, poseMatrix, toothMaterial } from './teeth.js';
import { NUM, DURATION, SCENES, COL } from './data.js';
import { stateAt, cameraAt, stagedK, SPACE_STAGE, BOLTON_STAGE, track, ease, clamp, lerp } from './director.js';
import { Overlay } from './overlay.js';

const W = 1080, H = 1920;
const params = new URLSearchParams(location.search);
const RES = parseFloat(params.get('res') || '0.5');
const RENDER_MODE = params.has('render');

// ---------------------------------------------------------------- renderer / scene
const stage = document.getElementById('stage');
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1); renderer.setSize(W * RES, H * RES, false);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.domElement.id = 'gl'; stage.prepend(renderer.domElement);

const scene = new THREE.Scene();
scene.fog = new THREE.Fog('#1d2126', 230, 520);
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.42;

const key = new THREE.DirectionalLight('#fff4e6', 2.4);
key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.25;
Object.assign(key.shadow.camera, { left: -90, right: 90, top: 90, bottom: -90, near: 10, far: 600 });
scene.add(key, key.target);
const rim = new THREE.DirectionalLight('#cfe6ff', 1.25); scene.add(rim, rim.target);
const fill = new THREE.DirectionalLight('#ffffff', 0.45); scene.add(fill, fill.target);
scene.add(new THREE.HemisphereLight('#eef3f8', '#3a2c28', 0.35));

const gumMat = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.46, clearcoat: 0.45, clearcoatRoughness: 0.32, sheen: 0.7, sheenColor: new THREE.Color('#ffd0cf'), sheenRoughness: 0.45, side: THREE.DoubleSide });
const shellMat = new THREE.MeshPhysicalMaterial({ color: '#fff3e2', roughness: 0.2, transparent: true, opacity: 0.38, depthWrite: false, clearcoat: 1 });

const lib = await loadTeeth('./assets/teeth');
const upper = new Jaw(true, lib, gumMat), lower = new Jaw(false, lib, gumMat);
scene.add(upper.group, lower.group);
const ALL = { ...upper.teeth, ...lower.teeth };
for (const t of Object.values(ALL)) scene.add(t.mesh);
const shells = {};
for (const f of [43, 42, 41, 31, 32, 33]) { const m = new THREE.Mesh(ALL[f].geo, shellMat); m.matrixAutoUpdate = false; m.visible = false; m.renderOrder = 2; scene.add(m); shells[f] = m; }
const camera = new THREE.PerspectiveCamera(30, W / H, 1, 3000);
const overlay = new Overlay(document.getElementById('ov'), W, H, RES);

// ---------------------------------------------------------------- jaw transforms
const HINGE = new THREE.Vector3(0, 22, -58);
function upperJawMatrix(s) {
  const m = new THREE.Matrix4().makeTranslation(0, s.recede * 120, -s.recede * 280);
  m.multiply(new THREE.Matrix4().makeTranslation(HINGE.x, HINGE.y, HINGE.z));
  m.multiply(new THREE.Matrix4().makeRotationX(-s.hinge * Math.PI / 180));
  m.multiply(new THREE.Matrix4().makeTranslation(-HINGE.x, -HINGE.y, -HINGE.z));
  return m;
}
function lowerJawMatrix(s) { return new THREE.Matrix4().makeTranslation(0, -s.lowerDrop * 210 - s.recede * 150, -s.lowerDrop * 60 - s.recede * 280); }

// ---------------------------------------------------------------- pose blending
function decompose(M) {
  const e = M.elements;
  const c0 = new THREE.Vector3(e[0], e[1], e[2]), c1 = new THREE.Vector3(e[4], e[5], e[6]), c2 = new THREE.Vector3(e[8], e[9], e[10]);
  const s = c1.length(), sx = c0.length() / s;
  const D = c0.normalize(), A = c1.normalize(), N = c2.normalize();
  return { D, A, N, P: new THREE.Vector3(e[12], e[13], e[14]), s, sx };
}
function quatOf(p) { const h = Math.sign(new THREE.Vector3().crossVectors(p.D, p.A).dot(p.N)) || 1; const m = new THREE.Matrix4().makeBasis(p.D.clone().multiplyScalar(h), p.A, p.N); return { q: new THREE.Quaternion().setFromRotationMatrix(m), h }; }
function blendPose(a, b, k, lift) {
  const qa = quatOf(a), qb = quatOf(b);
  const q = qa.q.clone().slerp(qb.q, k);
  const m = new THREE.Matrix4().makeRotationFromQuaternion(q);
  const e = m.elements;
  const D = new THREE.Vector3(e[0], e[1], e[2]).multiplyScalar(qa.h), A = new THREE.Vector3(e[4], e[5], e[6]), N = new THREE.Vector3(e[8], e[9], e[10]);
  const P = a.P.clone().lerp(b.P, k).addScaledVector(lift, Math.sin(Math.PI * k));
  return poseMatrix(D, A, N, P, lerp(a.s, b.s, k), lerp(a.sx, b.sx, k));
}
// row slot pose: side = −1 right (distal → −x), +1 left. Places the tooth so that its
// maximal-width end points sit at [c0, c0 + side·w] (w = displayed width).
function rowPose(t, side, c0, y, z, apexUp, sx = 1) {
  const s = t.scale, w = t.md * sx;
  const xc = c0 + side * w / 2;
  const lc = (t.mesL.x + t.disL.x) / 2 * s * sx;
  const P = new THREE.Vector3(xc - side * lc, y, z);
  return { D: new THREE.Vector3(side, 0, 0), A: new THREE.Vector3(0, apexUp ? 1 : -1, 0), N: new THREE.Vector3(0, 0, 1), P, s, sx };
}

// stage targets, computed per frame
function spaceTarget(fdi, t) {
  const order = [11, 12, 13]; const i = order.indexOf(fdi);
  const gap = track([[0, 3.2], [21.6, 3.2], [22.3, 0]], t);
  let c = SPACE_STAGE.x0;
  for (let j = 0; j < i; j++) c -= ALL[order[j]].md + gap;
  return rowPose(ALL[fdi], -1, c, SPACE_STAGE.y, SPACE_STAGE.z, true);
}
function boltonTarget(fdi, t, s) {
  const upperT = Math.floor(fdi / 10) <= 2;
  const side = [1, 4].includes(Math.floor(fdi / 10)) ? -1 : 1;
  const n = fdi % 10, q = Math.floor(fdi / 10);
  const gap = n <= 3 ? track([[0, 1.6], [47.6, 1.6], [48.4, 0]], t) : 0;
  const ipr = upperT ? 1 - s.iprRow * (1 - NUM.idealUpper6 / NUM.upper6) : 1;
  const rest = !upperT ? 1 + s.restRow * (NUM.idealLower6 / NUM.lower6 - 1) : 1;
  let c = side * gap / 2;
  for (let m = 1; m < n; m++) { const tt = ALL[q * 10 + m]; c += side * (tt.md * (m <= 3 ? ipr * rest : 1) + (m <= 3 ? gap : 0)); }
  const t0 = ALL[fdi];
  const wScale = n <= 3 ? ipr * rest : 1;
  // macro: 11 alone, centred for the close-up, before the row assembles
  const macro = fdi === 11 ? 1 - ease((t - 41.4) / 1.2) : 0;
  const p = rowPose(t0, side, c, upperT ? BOLTON_STAGE.gap : -BOLTON_STAGE.gap, BOLTON_STAGE.z, upperT, n <= 3 ? ipr : 1);
  if (!upperT && n <= 3) { const xc = c + side * t0.md * wScale / 2; const lc = (t0.mesL.x + t0.disL.x) / 2 * t0.scale; p.P.x = xc - side * lc; p.sx = 1; p.shellSx = rest; }
  if (macro > 0) { p.P.x += macro * (0 - 0); p.P.y += macro * 4; }
  return p;
}

// ---------------------------------------------------------------- frame
const world = {};
function solve(t) {
  const s = stateAt(t);
  upper.layout(s.crowd, s.upAnt, s.z0); lower.layout(s.crowd, 1, 0);
  const UM = upperJawMatrix(s), LM = lowerJawMatrix(s);
  upper.group.matrixAutoUpdate = false; upper.group.matrix.copy(UM); lower.group.matrixAutoUpdate = false; lower.group.matrix.copy(LM);
  for (const sh of Object.values(shells)) sh.visible = false;
  for (const t0 of Object.values(ALL)) {
    const isUp = Math.floor(t0.fdi / 10) <= 2;
    const archW = (isUp ? UM : LM).clone().multiply(t0.archM);
    const st = stagedK(t0.fdi, t);
    let M = archW;
    if (st && st.k > 0) {
      const target = st.stage === 'space' ? spaceTarget(t0.fdi, t) : boltonTarget(t0.fdi, t, s);
      const lift = st.stage === 'space' ? new THREE.Vector3(0, -7, 9) : new THREE.Vector3(0, isUp ? 6 : -6, 24);
      M = blendPose(decompose(archW), target, st.k, lift);
      if (target.shellSx && target.shellSx > 1.0005 && shells[t0.fdi]) {
        const sh = shells[t0.fdi]; const p = { ...target, sx: target.shellSx };
        const m2 = poseMatrix(p.D, p.A, p.N, p.P.clone(), p.s, 1);
        // widen about the tooth centre (MD only)
        const lc = (t0.mesL.x + t0.disL.x) / 2;
        const S = new THREE.Matrix4().makeTranslation(lc, 0, 0).multiply(new THREE.Matrix4().makeScale(target.shellSx, 1.02, 1.04)).multiply(new THREE.Matrix4().makeTranslation(-lc, 0, 0));
        sh.matrix.copy(m2.multiply(S)); sh.matrixWorldNeedsUpdate = true; sh.visible = true;
      }
    }
    t0.mesh.matrix.copy(M); t0.mesh.matrixWorldNeedsUpdate = true;
    t0.world = M;
  }
  scene.updateMatrixWorld(true);
  return s;
}

function lights(cam) {
  const tgt = new THREE.Vector3(); cam.getWorldDirection(tgt); const focus = cam.position.clone().addScaledVector(tgt, 120);
  key.target.position.copy(focus); key.position.copy(focus).add(new THREE.Vector3(-70, 140, 120));
  rim.target.position.copy(focus); rim.position.copy(focus).add(new THREE.Vector3(110, 40, -160));
  fill.target.position.copy(focus); fill.position.copy(focus).add(new THREE.Vector3(120, -90, 90));
}

export function renderAt(t) {
  t = clamp(t, 0, DURATION);
  const s = solve(t);
  cameraAt(t, camera); camera.aspect = W / H; camera.updateProjectionMatrix();
  lights(camera);
  renderer.setClearColor(0x000000, 0); renderer.clear(); renderer.render(scene, camera);
  overlay.frame(t, s, { camera, W, H, ALL, upper, lower, shells, NUM, COL, SCENES, render: RENDER_MODE });
}
window.renderAt = renderAt; window.DURATION = DURATION;

if (!RENDER_MODE) {
  const ui = document.getElementById('ui'); ui.hidden = false;
  const scrub = document.getElementById('scrub'); scrub.max = DURATION; scrub.step = 0.01;
  const btn = document.getElementById('play'), tc = document.getElementById('tc');
  let playing = !params.has('t'), t0 = performance.now(), base = parseFloat(params.get('t') || '0'), cur = base;
  const sb = document.getElementById('scenes');
  SCENES.forEach((sc) => { const b = document.createElement('button'); b.textContent = sc.id; b.title = sc.name; b.onclick = () => { base = sc.t0; t0 = performance.now(); }; sb.appendChild(b); });
  btn.onclick = () => { playing = !playing; base = cur; t0 = performance.now(); btn.textContent = playing ? '❚❚' : '▶'; };
  scrub.oninput = () => { base = parseFloat(scrub.value); t0 = performance.now(); };
  const loop = (now) => { cur = playing ? base + (now - t0) / 1000 : base; if (cur > DURATION) { base = 0; t0 = now; cur = 0; } renderAt(cur); scrub.value = cur; tc.textContent = cur.toFixed(2) + 's'; requestAnimationFrame(loop); };
  document.fonts.ready.then(() => requestAnimationFrame(loop));
} else {
  document.fonts.ready.then(() => { window.READY = true; });
}
