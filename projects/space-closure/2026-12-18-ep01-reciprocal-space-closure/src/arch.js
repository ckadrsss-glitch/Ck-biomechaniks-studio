// EP01 RECIPROCAL SPACE CLOSURE — lower arch builder (Three.js). Reuses library assets only:
//   teeth   legacy/ck-biomechanics-3d/ck-assets/anatomy/teeth/zanatomy/<FDI>/tooth.glb (calibrated, Wheeler means)
//   axes    dentition/zanatomy/manifest.json (Z-Anatomy skull placements): long-axis directions of every lower tooth
//   parts   engines/wire-lab/appliances.js (twin bracket, double tube), wiremesh.js (rectangular wire), pliers.steel
// World frame: mm, +X patient LEFT, +Y occlusal (up), +Z anterior. Occlusal plane flat at y = 0 (curve of Spee
// leveled = clinical condition of the brief). Arch form = symmetric polynomial fitted to the skull tooth positions,
// scaled so the calibrated crowns are in contact; 34 / 44 removed, posterior segments placed with the residual space.
// Every DESIGN choice (bracket heights, auxiliary heights, bone shell) is listed in docs/ASSUMPTIONS.md.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { twinBracket, ligature } from '/engines/wire-lab/appliances.js';
import { INCH } from '/engines/wire-lab/wire.js';

const LIB = '/legacy/ck-biomechanics-3d/ck-assets/anatomy/';
export const ANT = [43, 42, 41, 31, 32, 33], POST = { L: [35, 36, 37], R: [45, 46, 47] };
// V2 (author, 2026-12-18): arch after completed leveling -> within each segment every slot / main-tube lumen lies on one
// horizontal plane, slot axes horizontal along the arch: anterior plane set by the 41 bracket at HB_REF mm from the
// incisal edge, posterior plane by the 36 main tube at HB_MOLAR mm from the mesio-buccal cusp (the molar crowns of the
// model are short: one common plane would put the 37 tube at the CEJ). Resulting heights are reported in the mech
// report and docs/ASSUMPTIONS.md. DESIGN, not a cited chart.
const HB_REF = 4.0, HB_MOLAR = 4.5;
export const AUX_DY = 1.5;   // molar double tube: auxiliary lumen centre 1.5 mm gingival of the main lumen (DESIGN, compact tube)
const BR = { 1: { w: 2.6, h: 2.8 }, 2: { w: 2.7, h: 2.8 }, 3: { w: 3.2, h: 3.2 }, 5: { w: 3.0, h: 2.7 } };

const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

/** Arch curve: z(x) = c0 + c2 x^2 + c4 x^4, arc length table; point(S) for signed arc length S (+ = patient left). */
function archCurve(pts) {
  // least squares on (x, z) pairs, symmetric basis [1, x^2, x^4]
  const A = [[0, 0, 0], [0, 0, 0], [0, 0, 0]], b = [0, 0, 0];
  for (const p of pts) { const r = [1, p.x * p.x, p.x ** 4]; for (let i = 0; i < 3; i++) { b[i] += r[i] * p.z; for (let j = 0; j < 3; j++) A[i][j] += r[i] * r[j]; } }
  const c = solve3(A, b), z = (x) => c[0] + c[1] * x * x + c[2] * x ** 4;
  const X = [0], S = [0]; for (let x = 0.01; x < 60; x += 0.01) { const dx = 0.01, dz = z(x) - z(x - dx); X.push(x); S.push(S[S.length - 1] + Math.hypot(dx, dz)); }
  const xOfS = (s) => { let lo = 0, hi = S.length - 1; if (s >= S[hi]) return X[hi]; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (S[m] <= s) lo = m; else hi = m; } return X[lo] + (X[hi] - X[lo]) * (s - S[lo]) / (S[hi] - S[lo]); };
  const sOfX = (x) => { const i = Math.min(S.length - 2, Math.floor(Math.abs(x) / 0.01)); return S[i] + (S[i + 1] - S[i]) * ((Math.abs(x) - X[i]) / 0.01); };
  return { c, z, xOfS, sOfX };
}
function solve3(A, b) {
  const M = A.map((r, i) => [...r, b[i]]);
  for (let c = 0; c < 3; c++) { let p = c; for (let r = c + 1; r < 3; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r; [M[c], M[p]] = [M[p], M[c]];
    for (let r = 0; r < 3; r++) if (r !== c) { const f = M[r][c] / M[c][c]; for (let k = c; k < 4; k++) M[r][k] -= f * M[c][k]; } }
  return M.map((r, i) => r[3] / r[i]);
}

/** Rectangular hollow tube (single lumen) with a bonding pad; local x = axis, y = gingival, z = buccal (base z = 0). */
export function rectTube(mat, { len = 3.0, lumen = [0.018, 0.025], wall = 0.17, wireZ = 1.1, pad = [1.6, 1.6], web = true } = {}) {
  const hy = lumen[0] * INCH / 2 + 0.012, hz = lumen[1] * INCH / 2 + 0.012, P = [];
  const box = (x0, x1, y0, y1, z0, z1) => { const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0); g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); P.push(g); };
  const L = len / 2, zc = wireZ;
  box(-L, L, hy, hy + wall, zc - hz - wall, zc + hz + wall); box(-L, L, -hy - wall, -hy, zc - hz - wall, zc + hz + wall);
  box(-L, L, -hy, hy, zc + hz, zc + hz + wall); box(-L, L, -hy, hy, zc - hz - wall, zc - hz);
  if (web) { box(-L * 0.85, L * 0.85, -hy - wall * 0.5, hy + wall * 0.5, 0.25, zc - hz - wall + 0.02); box(-L - 0.2, L + 0.2, -pad[0], pad[1], 0, 0.3); }
  const geo = mergeGeometries(P.map((g) => g.toNonIndexed())); geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; return { mesh: m, wireZ: zc, len };
}

/** V2 compact molar double tube (author: "компактные реалистичные молярные трубки"): main lumen at y = 0, auxiliary
 *  lumen at y = +aux (gingival), shared web, low rounded pad 3.3 x 3.9 mm. Local frame as rectTube. DESIGN proportions. */
export function compactDoubleTube(mat, { len = 3.6, aux = 1.5, main = [0.022, 0.028], auxL = [0.018, 0.025], wireZ = 0.82 + 0.3175, wall = 0.16 } = {}) {
  const P = [], box = (x0, x1, y0, y1, z0, z1) => { const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0); g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); P.push(g); };
  const L = len / 2, zc = wireZ; let zMax = 0;
  for (const [yc, [ly, lz]] of [[0, main], [aux, auxL]]) {
    const hy = ly * INCH / 2 + 0.012, hz = lz * INCH / 2 + 0.012; zMax = Math.max(zMax, hz);
    box(-L, L, yc + hy, yc + hy + wall, zc - hz - wall, zc + hz + wall); box(-L, L, yc - hy - wall, yc - hy, zc - hz - wall, zc + hz + wall);
    box(-L, L, yc - hy, yc + hy, zc + hz, zc + hz + wall); box(-L, L, yc - hy, yc + hy, zc - hz - wall, zc - hz);
  }
  box(-L * 0.9, L * 0.9, -0.45, aux + 0.45, 0.25, zc - zMax - wall + 0.02);   // web
  box(-L - 0.15, L + 0.15, -0.9, aux + 0.9, 0, 0.28);
  const geo = mergeGeometries(P.map((g) => g.toNonIndexed())); geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; const g = new THREE.Group(); g.add(m); return { group: g, wireZ: zc, len, aux };
}

/** Sweep a rectangular section along 3D points with per-point in-section axis u (occluso-gingival); v = t x u. */
export function sweepRect(pts, us, a, b, mat) {
  const prof = []; const r = 0.05, seg = 3;
  for (const [cu, cv, a0] of [[a - r, b - r, 0], [-(a - r), b - r, Math.PI / 2], [-(a - r), -(b - r), Math.PI], [a - r, -(b - r), 1.5 * Math.PI]])
    for (let i = 0; i <= seg; i++) { const t = a0 + Math.PI / 2 * i / seg; prof.push([cu + r * Math.cos(t), cv + r * Math.sin(t), Math.cos(t), Math.sin(t)]); }
  const np = prof.length, n = pts.length, pos = [], nor = [], idx = [];
  for (let i = 0; i < n; i++) {
    const t = pts[Math.min(n - 1, i + 1)].clone().sub(pts[Math.max(0, i - 1)]).normalize();
    const u = us[i].clone().sub(t.clone().multiplyScalar(us[i].dot(t))).normalize(), v = t.clone().cross(u);
    for (const [pu, pv, nu, nv] of prof) { const q = pts[i].clone().addScaledVector(u, pu).addScaledVector(v, pv); pos.push(q.x, q.y, q.z); const nn = u.clone().multiplyScalar(nu).addScaledVector(v, nv); nor.push(nn.x, nn.y, nn.z); }
  }
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < np; j++) { const p = i * np + j, q = i * np + (j + 1) % np; idx.push(p, q, p + np, q, q + np, p + np); }
  for (const k of [0, n - 1]) { const c = pos.length / 3, P = pts[k]; pos.push(P.x, P.y, P.z); const t = pts[k === 0 ? 1 : n - 2].clone().sub(P).normalize().negate(); nor.push(t.x, t.y, t.z);
    for (let j = 0; j < np; j++) { const a0 = k * np + j, b0 = k * np + (j + 1) % np; if (k === 0) idx.push(c, b0, a0); else idx.push(c, a0, b0); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx);
  const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; return m;
}

/** Catmull-Rom through points (centripetal-ish via THREE.CatmullRomCurve3), resampled at step ds. */
export function smoothPath(points, ds = 0.12) {
  const c = new THREE.CatmullRomCurve3(points, false, 'centripetal'); const n = Math.max(8, Math.ceil(c.getLength() / ds));
  return c.getSpacedPoints(n);
}

export async function buildArch({ env, menv, steelMat, residual = 4.0, toothMatFn }) {
  const man = await fetch(LIB + 'dentition/zanatomy/manifest.json').then((r) => r.json());
  const FDI = [31, 32, 33, 34, 35, 36, 37, 41, 42, 43, 44, 45, 46, 47];
  const P = {}; for (const n of FDI) { const m = man.placements[String(n)].matrix_local_to_skull_row_major; const M = new THREE.Matrix4().set(...m); P[n] = { o: v3().setFromMatrixPosition(M), ay: v3(m[1], m[5], m[9]).normalize() }; }
  // level the occlusal plane (rotation about X): incisors vs mean of the first and second molars
  const mean = (ns, f) => ns.map((n) => f(P[n])).reduce((a, b) => a.add(b), v3()).multiplyScalar(1 / ns.length);
  const inc = mean([31, 41], (p) => p.o.clone()), mol = mean([36, 46, 37, 47], (p) => p.o.clone());
  const th = Math.atan((mol.y - inc.y) / (mol.z - inc.z)), Rx = new THREE.Matrix4().makeRotationX(th);
  for (const n of FDI) { P[n].o.applyMatrix4(Rx); P[n].ay.applyMatrix4(Rx).normalize(); }
  const curve = archCurve(FDI.map((n) => P[n].o));
  const z0 = curve.z(0);
  // calibrated widths -> arc positions (contacts); scale the skull arch so the calibrated crowns touch
  const mans = {}; await Promise.all(FDI.map(async (n) => { mans[n] = await fetch(LIB + `teeth/zanatomy/${n}/manifest.json`).then((r) => r.json()); }));
  const w = (n) => mans[n].files.calibrated.dims.x_md_mm;
  const cum = (q) => { let s = 0; for (let k = 1; k <= 7; k++) { const n = q * 10 + k; if (k === 7) return s + w(n) / 2; s += w(n); } };
  const k = cum(4) / curve.sOfX(Math.abs(P[47].o.x));   // scale: arc length to the 47 centre = calibrated cumulative widths
  const pt = (S) => { const x = curve.xOfS(Math.abs(S) / k) * k * Math.sign(S || 1); return v3(x, 0, (curve.z(x / k) - z0) * k); };
  const tan = (S) => { const d = 0.05, a = pt(S - d), b = pt(S + d); return b.sub(a).normalize(); };   // toward +S
  const shift = w(44) - residual;                              // posterior segments sit `shift` mm mesial of their unextracted place
  const S0 = {};
  for (const q of [3, 4]) {
    let s = 0; const sg = q === 3 ? 1 : -1;
    for (let kk = 1; kk <= 7; kk++) { const n = q * 10 + kk; const c = s + w(n) / 2 - (kk >= 5 ? shift : 0); S0[n] = sg * c; s += w(n); }
  }
  const outward = (S) => { const t = tan(S), n = v3(t.z, 0, -t.x); const p = pt(S); if (n.x * p.x + n.z * (p.z + 20) < 0) n.negate(); return n.normalize(); };
  // tooth frames: ey = leveled long axis (apical), ex = distal (arch tangent, orthogonalised), ez = buccal (outward)
  const frames = {};
  for (const n of FDI) {
    const S = S0[n], ey = P[n].ay.clone(), td = tan(S).multiplyScalar(Math.sign(S));
    const ex = td.sub(ey.clone().multiplyScalar(td.dot(ey))).normalize(); let ez = ex.clone().cross(ey).normalize();
    if (ez.dot(outward(S)) < 0) ez.negate();
    const M = new THREE.Matrix4().makeBasis(ex, ey, ez).setPosition(pt(S));
    frames[n] = { S, M, ex, ey, ez, o: pt(S) };
  }
  // ---------------- teeth ----------------
  const loader = new GLTFLoader();
  const geo = {}; await Promise.all(FDI.filter((n) => n % 10 !== 4).map(async (n) => {
    const g = await loader.loadAsync(LIB + `teeth/zanatomy/${n}/tooth.glb`); let m; g.scene.traverse((o) => { if (o.isMesh && !m) m = o; }); geo[n] = m.geometry.clone(); console.log('normals', n, !!geo[n].attributes.normal); geo[n].computeVertexNormals(); geo[n].computeBoundingBox();
  }));
  const teeth = {};
  for (const n of Object.keys(geo).map(Number)) {
    const cej = mans[n].validation.crown_height_est_mm;
    const mesh = new THREE.Mesh(geo[n], toothMatFn(cej)); mesh.castShadow = mesh.receiveShadow = true; mesh.name = `tooth_${n}`;
    mesh.matrixAutoUpdate = false; mesh.matrix.copy(frames[n].M);
    teeth[n] = { mesh, g: geo[n], cej, F: frames[n], w: w(n) };
  }
  // enamel point and labial slope at height h (tooth local)
  const enamel = (g, h) => {
    const p = g.attributes.position, zAt = (y0) => { let z = -1e9; for (let i = 0; i < p.count; i++) if (Math.abs(p.getY(i) - y0) < 0.45 && Math.abs(p.getX(i)) < 0.9) z = Math.max(z, p.getZ(i)); return z; };
    const z = zAt(h), z1 = zAt(h - 1.2), z2 = zAt(h + 1.2); return { z, n: v3(0, -(z2 - z1), 2.4).normalize() };
  };
  // ---------------- attachments ----------------
  const att = {}, SS = { a: 0.019 * INCH / 2, b: 0.025 * INCH / 2 };
  const toW = (n, v, dir = false) => (dir ? v.clone().transformDirection(teeth[n].mesh.matrix) : v.clone().applyMatrix4(teeth[n].mesh.matrix));
  const ligMat = new THREE.MeshPhysicalMaterial({ color: '#c3cad4', roughness: 0.45, clearcoat: 0.6, transparent: true, opacity: 0, envMap: env, envMapIntensity: 0.5 });
  const heights = {};
  const place = (n, yTarget, slotZ) => {   // local height h on the crown so that the slot / lumen centre lies at yTarget
    const t = teeth[n], ey = toW(n, v3(0, 1, 0), true); let h = n % 10 <= 3 ? HB_REF : 3.5, e, base, zN;
    for (let i = 0; i < 6; i++) { e = enamel(t.g, h); base = toW(n, v3(0, h, e.z)); zN = toW(n, e.n, true).normalize(); const y = base.y + zN.y * slotZ; h -= (y - yTarget) / ey.y; }
    heights[n] = +h.toFixed(2); return { e, base, zN };
  };
  const slotZ0 = twinBracket(steelMat, { b: SS.b }).slotZ;
  const Ys = (() => { const t = teeth[41], e = enamel(t.g, HB_REF), b = toW(41, v3(0, HB_REF, e.z)), z = toW(41, e.n, true).normalize(); return b.y + z.y * slotZ0; })();
  const Yp = [36, 46].map((n) => { const e = enamel(teeth[n].g, HB_MOLAR); return toW(n, v3(0, HB_MOLAR, e.z)).y; }).reduce((a, b) => a + b) / 2;
  for (const n of [...ANT, 35, 45]) {
    const d = BR[n % 10], { base, zN } = place(n, n % 10 <= 3 ? Ys : Yp, slotZ0);
    // slot axis = horizontal arch tangent in the bonding plane (leveled, aligned slots); y = gingival (world -Y)
    const tH = tan(frames[n].S); let xA = tH.clone().sub(zN.clone().multiplyScalar(tH.dot(zN))).normalize(), yG = zN.clone().cross(xA).normalize();
    if (yG.y > 0) { xA.negate(); yG = zN.clone().cross(xA).normalize(); }
    const br = twinBracket(steelMat, { w: d.w, h: d.h, slotIn: 0.022, depthIn: 0.028, b: SS.b });
    br.mesh.matrixAutoUpdate = false; br.mesh.matrix.makeBasis(xA, yG, zN).setPosition(base); br.mesh.name = `bracket_${n}`;
    const lig = ligature(br, ligMat.clone()); lig.position.z = 1.68; lig.name = `lig_${n}`; br.mesh.add(lig);
    att[n] = { mesh: br.mesh, slot: base.clone().addScaledVector(zN, br.slotZ), u: yG.clone(), x: xA.clone(), zN, br, base, lig };
  }
  // molar tubes (36/46 double: main + auxiliary; 37/47 single) and canine auxiliary tubes: oriented in the vertical
  // "loop frame" (axis along the arch, y = gingival = world -Y, z = outward): the planar T-loop model needs the two
  // auxiliary lumens horizontal, at one height and tangent to the developed loop surface (MODEL IDEALISATION).
  const loopFrame = (S, pos) => { const t = tan(S).multiplyScalar(Math.sign(S)), N = outward(S), yG = v3(0, -1, 0); let x = yG.clone().cross(N); if (x.dot(t) < 0) x.negate(); const M = new THREE.Matrix4().makeBasis(x, yG, N); if (M.determinant() < 0) M.makeBasis(x.clone().negate(), yG, N); M.setPosition(pos); return { M, t, N }; };
  const molarMain = {}; for (const n of [36, 46, 37, 47]) molarMain[n] = place(n, Yp, 0).base;
  const TL = 3.6;
  // pad offset: the crown's outermost point under the tube footprint (|x| < half length, y in [y0, y1] world) + 0.08 mm,
  // so the bonding pad touches the enamel and nothing of the tube enters the crown (V2: replaces the fixed 0.5 mm pad)
  const clearN = (n, c, t, N, hx, y0, y1) => { const g = teeth[n].g.attributes.position, M = teeth[n].mesh.matrix, q = v3(); let m = -1e9;
    for (let i = 0; i < g.count; i++) { q.fromBufferAttribute(g, i).applyMatrix4(M); const d = q.clone().sub(c); if (Math.abs(d.dot(t)) < hx && d.y > y0 && d.y < y1) m = Math.max(m, d.dot(N)); } return m + 0.08; };
  const pads = {};
  for (const [n, tn] of [[36, 37], [46, 47]]) {
    const S = frames[n].S, base = molarMain[n], lf = loopFrame(S, base); pads[n] = clearN(n, base, lf.t, lf.N, TL / 2 + 0.2, -AUX_DY - 0.95, 0.95); lf.M.setPosition(base.clone().addScaledVector(lf.N, pads[n]));
    const tb = compactDoubleTube(steelMat, { aux: AUX_DY, len: TL });   // compact: main + auxiliary 1.5 mm gingival
    tb.group.matrixAutoUpdate = false; tb.group.matrix.copy(lf.M); tb.group.name = `tube_${n}`;
    const main = v3(0, 0, tb.wireZ).applyMatrix4(lf.M), aux = v3(0, AUX_DY, tb.wireZ).applyMatrix4(lf.M);
    att[n] = { mesh: tb.group, main, aux, t: lf.t.clone(), N: lf.N.clone(), len: TL };
    // 37 / 47 (tilted crown, high distal cusp): anchor on the arch line at the posterior slot plane, project to the buccal surface
    const S2 = frames[tn].S, b0 = v3(pt(S2).x, Yp, pt(S2).z), lf0 = loopFrame(S2, b0); pads[tn] = clearN(tn, b0, lf0.t, lf0.N, 2.0, -1.65, 1.65);
    const b2 = b0.clone().addScaledVector(lf0.N, pads[tn]), lf2 = loopFrame(S2, b2), t2 = rectTube(steelMat, { len: 3.6, lumen: [0.022, 0.028], wireZ: 0.82 + 0.025 * INCH / 2 });
    t2.mesh.matrixAutoUpdate = false; t2.mesh.matrix.copy(lf2.M); t2.mesh.name = `tube_${tn}`;
    att[tn] = { mesh: t2.mesh, main: v3(0, 0, t2.wireZ).applyMatrix4(lf2.M), t: lf2.t.clone(), N: lf2.N.clone() };
  }
  // V2: no canine auxiliary tubes. alpha = the canine bracket main slot: the TMA archwire runs through the main slots
  // 33-43; at the slot centre of 33 / 43 its loop part starts, heading distally along the (horizontal) slot axis.
  for (const n of [33, 43]) { const a = att[n], dist = a.x.clone().multiplyScalar(Math.sign(a.x.dot(tan(frames[n].S).multiplyScalar(Math.sign(frames[n].S))))); a.alpha = a.slot.clone().addScaledVector(a.zN, 0.03); a.t = v3(dist.x, 0, dist.z).normalize(); a.N = outward(frames[n].S); }
  // ---------------- passive SS 0.019 x 0.025 segments ----------------
  // a bent segment = straight run along the axis of every slot / lumen + smooth connectors with matching tangents
  const ssMat = steelMat.clone(); ssMat.color = new THREE.Color('#b9c0c9'); ssMat.roughness = 0.3;
  const node = (p, d, h, u) => ({ p, d: d.clone().normalize(), h, u: u.clone().normalize() });
  const orient = (nodes) => { for (let i = 0; i < nodes.length; i++) { const nx = nodes[Math.min(nodes.length - 1, i + 1)].p, pv = nodes[Math.max(0, i - 1)].p, dir = nx.clone().sub(pv); if (nodes[i].d.dot(dir) < 0) nodes[i].d.negate(); } return nodes; };
  const chain = (nodes, endExt = [1.6, 1.6]) => {
    const P = [], U = [], ds = 0.08, push = (p, u) => { if (!P.length || P[P.length - 1].distanceTo(p) > 1e-4) { P.push(p); U.push(u); } };
    const herm = (p0, p1, m0, m1, t) => { const h1 = 2 * t ** 3 - 3 * t * t + 1, h2 = t ** 3 - 2 * t * t + t, h3 = -2 * t ** 3 + 3 * t * t, h4 = t ** 3 - t * t; return p0.clone().multiplyScalar(h1).addScaledVector(m0, h2).addScaledVector(p1, h3).addScaledVector(m1, h4); };
    nodes.forEach((n, i) => {
      const a = n.p.clone().addScaledVector(n.d, -(n.h + (i === 0 ? endExt[0] : 0))), b = n.p.clone().addScaledVector(n.d, n.h + (i === nodes.length - 1 ? endExt[1] : 0));
      const k = Math.max(2, Math.ceil(a.distanceTo(b) / ds)); for (let j = 0; j <= k; j++) push(a.clone().lerp(b, j / k), n.u);
      if (i < nodes.length - 1) { const m = nodes[i + 1], c = m.p.clone().addScaledVector(m.d, -m.h), L = b.distanceTo(c), kk = Math.max(4, Math.ceil(L / ds));
        for (let j = 1; j < kk; j++) { const t = j / kk; push(herm(b, c, n.d.clone().multiplyScalar(L), m.d.clone().multiplyScalar(L), t), n.u.clone().lerp(m.u, t).normalize()); } }
    });
    return { P, U };
  };
  const slotNode = (n) => { const a = att[n]; return node(a.slot.clone().addScaledVector(a.zN, 0.03), a.x, BR[n % 10].w / 2, a.u); };
  const tubeNode = (n, len) => node(att[n].main, att[n].t, len / 2, v3(0, -1, 0));
  const segs = {};
  // anterior part of the single TMA 0.017 x 0.025 archwire (main slots 43 ... 33), ending at the 43 / 33 slot centres where
  // the loop parts continue; built by the film with the TMA material (one rectangular wire per slot: no SS anteriorly)
  const tmaAnt = chain(orient(ANT.map(slotNode)), [-BR[3].w / 2, -BR[3].w / 2]);
  for (const [side, [p5, m6, m7]] of [['L', [35, 36, 37]], ['R', [45, 46, 47]]]) {
    const c = chain(orient([slotNode(p5), tubeNode(m6, TL), tubeNode(m7, 3.6)]), [1.6, 1.4]);
    segs[side] = sweepRect(c.P, c.U, SS.a, SS.b, ssMat); segs[side].name = `ss_${side}`;
  }
  // ---------------- schematic alveolar bone (translucent shell) ----------------
  const bone = buildBone({ teeth, frames, pt, tan, outward, S0, env });
  const Ya = (att[33].alpha.y + att[43].alpha.y) / 2;   // alpha height (canine slot wire centre) = origin of the mech frame
  return { teeth, frames, att, segs, tmaAnt, bone, pt, tan, outward, S0, Ya, Ys, Yp, TL, CTL: BR[3].w, AUX_DY, heights, shift, k, theta: th, SS, w, sweepRect, pads };
}

/** Horseshoe shell around the roots: buccal / lingual walls follow the root envelope + cortical margin. SCHEMATIC. */
function buildBone({ teeth, pt, tan, outward, S0, env }) {
  const order = Object.keys(teeth).map(Number).sort((a, b) => S0[a] - S0[b]);
  // per tooth: outward extents of the root (cervical band and apical band), crest height
  const prof = order.map((n) => {
    const t = teeth[n], p = t.g.attributes.position, M = t.mesh.matrix, S = S0[n], c = pt(S), N = outward(S), q = v3();
    let bTop = -1e9, bBot = -1e9, lTop = 1e9, lBot = 1e9;
    for (let i = 0; i < p.count; i++) { const ly = p.getY(i); if (ly < t.cej) continue; q.fromBufferAttribute(p, i).applyMatrix4(M); const nn = (q.x - c.x) * N.x + (q.z - c.z) * N.z;
      if (ly < t.cej + 5) { bTop = Math.max(bTop, nn); lTop = Math.min(lTop, nn); } else { bBot = Math.max(bBot, nn); lBot = Math.min(lBot, nn); } }
    const crestY = v3(0, t.cej + 1.3, 0).applyMatrix4(M).y;
    return { S, bTop: bTop + 0.9, bBot: bBot + 1.6, lTop: lTop - 0.9, lBot: lBot - 1.6, crestY };
  });
  const lerpP = (S, key) => { if (S <= prof[0].S) return prof[0][key]; for (let i = 0; i + 1 < prof.length; i++) { const a = prof[i], b = prof[i + 1]; if (S <= b.S) { const u = (S - a.S) / (b.S - a.S), s = u * u * (3 - 2 * u); return a[key] + (b[key] - a[key]) * s; } } return prof[prof.length - 1][key]; };
  const Smin = prof[0].S - 5, Smax = prof[prof.length - 1].S + 5, nS = 220, Y0 = -27, ring = [];
  // cross-section ring: lingual bottom -> lingual top -> crest arc -> buccal top -> buccal bottom -> bottom
  const sec = (S) => {
    const bT = lerpP(S, 'bTop'), bB = lerpP(S, 'bBot'), lT = lerpP(S, 'lTop'), lB = lerpP(S, 'lBot'), cy = lerpP(S, 'crestY') - 0.0, out = [];
    out.push([lB, Y0 + 2]); out.push([lT, cy - 4]); for (let i = 0; i <= 8; i++) { const a = Math.PI * (1 - i / 8), mx = (lT + bT) / 2, rx = (bT - lT) / 2; out.push([mx + rx * Math.cos(a), cy - 1.2 + 1.2 * Math.sin(a)]); }
    out.push([bT, cy - 4]); out.push([bB, Y0 + 2]); out.push([(lB + bB) / 2, Y0 - 0.5]); return out;
  };
  const pos = [], idx = []; let nr = 0;
  for (let i = 0; i <= nS; i++) {
    const S = Smin + (Smax - Smin) * i / nS, c = pt(S), N = outward(S), r = sec(S); nr = r.length;
    for (const [nn, y] of r) pos.push(c.x + N.x * nn, y, c.z + N.z * nn);
  }
  for (let i = 0; i < nS; i++) for (let j = 0; j < nr; j++) { const a = i * nr + j, b = i * nr + (j + 1) % nr; idx.push(a, b, a + nr, b, b + nr, a + nr); }
  // end caps
  for (const i of [0, nS]) { const c0 = pos.length / 3; let cx = 0, cy = 0, cz = 0; for (let j = 0; j < nr; j++) { cx += pos[3 * (i * nr + j)]; cy += pos[3 * (i * nr + j) + 1]; cz += pos[3 * (i * nr + j) + 2]; } pos.push(cx / nr, cy / nr, cz / nr);
    for (let j = 0; j < nr; j++) { const a = i * nr + j, b = i * nr + (j + 1) % nr; if (i === 0) idx.push(c0, b, a); else idx.push(c0, a, b); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.MeshPhysicalMaterial({ color: '#9fb3cc', emissive: '#4d6688', emissiveIntensity: 0.5, roughness: 0.7, transparent: true, opacity: 0.0, depthWrite: false, envMap: env, envMapIntensity: 0.2, side: THREE.DoubleSide });
  m.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', `float fr = pow(1.0 - abs(dot(normalize(vViewPosition), normal)), 2.0); outgoingLight += vec3(0.55, 0.68, 0.85) * fr * 0.5;
      diffuseColor.a *= (0.18 + 0.82 * fr);\n#include <opaque_fragment>`);
  };
  const mesh = new THREE.Mesh(g, m); mesh.renderOrder = 8; mesh.name = 'bone'; mesh.userData.outer = (S) => ({ bTop: lerpP(S, 'bTop'), crestY: lerpP(S, 'crestY') });
  return mesh;
}
