// CK BIOMECHANICS characters of the CK elastics series — fox (rabbit-ck/part4.html makeFox / poseFox), rabbit
// (rabbit-ck/index.html makeRabbit / poseRabbit, lines 273–331) and kangaroo (rabbit-ck/part4.html makeKangaroo /
// poseKangaroo, lines 635–688) with the helpers they use, copied verbatim, unchanged (appearance, proportions, materials;
// the shared helpers are identical in both pages). Source: the owner's repository ckadrsss-glitch/rabbit-ck, read-only.
// Only this module wrapper (import / export) is new.
import * as THREE from 'three';
const TAU = Math.PI * 2;   // rabbit-ck part4.html line 82
const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
const lerp = (a, b, k) => a + (b - a) * k;
const seg = (t, a, b) => clamp((t - a) / (b - a));
const smooth = k => k * k * (3 - 2 * k);
const E = {
  lin: k => k,
  inOut: k => k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2,
  out: k => 1 - Math.pow(1 - k, 3),
  in: k => k * k * k,
  sine: k => -(Math.cos(Math.PI * k) - 1) / 2,
  outBack: k => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(k - 1, 3) + c1 * Math.pow(k - 1, 2); },
  outQuint: k => 1 - Math.pow(1 - k, 5),
  inQuad: k => k * k,
  outQuad: k => 1 - (1 - k) * (1 - k),
};
const mixv = (a, b, k) => typeof a === 'number' ? a + (b - a) * k : a.map((x, i) => x + (b[i] - x) * k);
function track(keys, def = 'inOut') {
  return t => {
    if (t <= keys[0][0]) return keys[0][1];
    for (let i = 1; i < keys.length; i++) {
      const k1 = keys[i];
      if (t <= k1[0]) { const k0 = keys[i - 1]; return mixv(k0[1], k1[1], E[k1[2] || def](seg(t, k0[0], k1[0]))); }
    }
    return keys[keys.length - 1][1];
  };
}
const win = (t, a, b, fi = .4, fo = .4) => Math.min(E.out(seg(t, a, a + fi)), 1 - E.in(seg(t, b - fo, b)));
const hash = n => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
const nz = (t, s) => Math.sin(t * 1.3 + s * 12.9) * .5 + Math.sin(t * 2.7 + s * 4.1) * .3 + Math.sin(t * .6 + s * 7.7) * .2;
function blinkAmt(t, seed) {
  const period = 2.6 + hash(seed) * 1.9;
  const ph = ((t + seed * 3.1) % period + period) % period;
  return ph < .17 ? Math.sin(Math.PI * ph / .17) : 0;
}
const decayOsc = (x, f, d) => x < 0 ? 0 : Math.exp(-x * d) * Math.sin(x * f);
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const UP = V3(0, 1, 0);
const SPH = new THREE.SphereGeometry(1, 40, 28);
const HEMI = new THREE.SphereGeometry(1, 30, 14, 0, TAU, 0, Math.PI / 2);
function mesh(geo, mat, shadow = true) { const m = new THREE.Mesh(geo, mat); m.castShadow = shadow; m.receiveShadow = shadow; return m; }
function grp(parent, x = 0, y = 0, z = 0) { const g = new THREE.Group(); g.position.set(x, y, z); if (parent) parent.add(g); return g; }
function blob(parent, mat, sx, sy, sz, x, y, z) { const m = mesh(SPH, mat); m.scale.set(sx, sy, sz); m.position.set(x, y, z); parent.add(m); return m; }
const capR = (u, c = .15) => u < c ? Math.sqrt(Math.max(0, 1 - Math.pow(1 - u / c, 2))) : u > 1 - c ? Math.sqrt(Math.max(0, 1 - Math.pow(1 - (1 - u) / c, 2))) : 1;
function orient(o, dir) { o.quaternion.setFromUnitVectors(V3(0, 0, 1), dir.clone().normalize()); }

// variable-radius sweep with controllable cross-section orientation
function sweep(points, rFn, o = {}) {
  const curve = points.isCurve ? points : new THREE.CatmullRomCurve3(points.map(p => Array.isArray(p) ? V3(...p) : p), !!o.closed, 'centripetal');
  const tub = o.seg || 40, rad = o.radial || 16, sx = o.sx ?? 1, sy = o.sy ?? 1;
  const up = o.up ? V3(...o.up).normalize() : V3(0, 0, 1);
  const pos = [], uv = [], idx = [];
  const T = V3(), N = V3(), B = V3(), P = V3();
  for (let i = 0; i <= tub; i++) {
    const u = i / tub; curve.getPointAt(u, P); curve.getTangentAt(u, T);
    N.copy(up).addScaledVector(T, -up.dot(T));
    if (N.lengthSq() < 1e-6) { N.set(0, 1, 0).addScaledVector(T, -T.y); }
    N.normalize(); B.crossVectors(T, N);
    const r = Math.max(1e-4, rFn(u));
    for (let j = 0; j <= rad; j++) {
      const v = j / rad * TAU, c = Math.cos(v) * r * sx, s = Math.sin(v) * r * sy;
      pos.push(P.x + N.x * c + B.x * s, P.y + N.y * c + B.y * s, P.z + N.z * c + B.z * s);
      uv.push(u, j / rad);
    }
  }
  for (let i = 0; i < tub; i++) for (let j = 0; j < rad; j++) {
    const a = i * (rad + 1) + j, b = a + rad + 1;
    idx.push(a, a + 1, b, b, a + 1, b + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}
function lathe(prof, segs = 48, smoothN = 8) {
  const c = new THREE.SplineCurve(prof.map(p => new THREE.Vector2(p[0], p[1])));
  const pts = c.getPoints((prof.length - 1) * smoothN).map(p => new THREE.Vector2(Math.max(p.x, 0), p.y));
  pts[0].x = 0; pts[pts.length - 1].x = 0;
  return new THREE.LatheGeometry(pts, segs);
}
function noise3(x, y, z) {
  return .5 * Math.sin(x * 9 + 1.3) * Math.sin(y * 11 + .7) * Math.sin(z * 10 + 2.1)
       + .3 * Math.sin(x * 23 + .2) * Math.sin(y * 19 + 1) * Math.sin(z * 21 + 3)
       + .2 * Math.sin(x * 47) * Math.sin(y * 41 + 2) * Math.sin(z * 43 + 1);
}
function fluffSphere(r, amp) {
  const g = new THREE.SphereGeometry(1, 56, 40); const p = g.attributes.position; const v = V3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); v.multiplyScalar(r * (1 + amp * noise3(v.x, v.y, v.z))); p.setXYZ(i, v.x, v.y, v.z); }
  g.computeVertexNormals(); return g;
}
function fluffGeo(g, amp, f = 1) {
  const p = g.attributes.position, n = g.attributes.normal; const v = V3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const d = amp * (0.6 + noise3(v.x * f, v.y * f, v.z * f));
    p.setXYZ(i, v.x + n.getX(i) * d, v.y + n.getY(i) * d, v.z + n.getZ(i) * d);
  }
  g.computeVertexNormals(); return g;
}
function roundedBox(w, h, d, r, sg = 3) {
  const g = new THREE.BoxGeometry(w, h, d, sg * 2, sg * 2, sg * 2);
  const p = g.attributes.position, n = g.attributes.normal; const v = V3(), c = V3(), dv = V3();
  const hx = w / 2 - r, hy = h / 2 - r, hz = d / 2 - r;
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    c.set(clamp(v.x, -hx, hx), clamp(v.y, -hy, hy), clamp(v.z, -hz, hz));
    dv.subVectors(v, c); if (dv.lengthSq() < 1e-12) continue;
    dv.normalize(); n.setXYZ(i, dv.x, dv.y, dv.z); dv.multiplyScalar(r);
    p.setXYZ(i, c.x + dv.x, c.y + dv.y, c.z + dv.z);
  }
  return g;
}

/* ---------------- materials ---------------- */
const furMat = (c, sh = '#ffffff', r = .82) => new THREE.MeshPhysicalMaterial({ color: c, roughness: r, metalness: 0, sheen: 1, sheenRoughness: .45, sheenColor: new THREE.Color(sh) });
const glossMat = (c, r = .15) => new THREE.MeshPhysicalMaterial({ color: c, roughness: r, clearcoat: 1, clearcoatRoughness: .06 });
function texMat(tex, sh = '#ffffff', r = .8) { const m = furMat('#ffffff', sh, r); m.map = tex; return m; }
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); draw(g, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

function makeEye(r, lidMat, iris = '#140f0c') {
  const g = new THREE.Group();
  const ball = mesh(SPH, new THREE.MeshPhysicalMaterial({ color: iris, roughness: .05, clearcoat: 1, clearcoatRoughness: .02 }), false);
  ball.scale.setScalar(r); g.add(ball);
  const ring = mesh(new THREE.TorusGeometry(1, .08, 8, 32), new THREE.MeshPhysicalMaterial({ color: '#2a3f66', roughness: .2, clearcoat: 1 }), false);
  ring.scale.setScalar(r * .55); ring.position.z = r * .86; g.add(ring);
  const hl = mesh(SPH, new THREE.MeshBasicMaterial({ color: '#ffffff' }), false); hl.scale.setScalar(r * .26); hl.position.set(r * .34, r * .38, r * .86); g.add(hl);
  const hl2 = mesh(SPH, new THREE.MeshBasicMaterial({ color: '#dfefff' }), false); hl2.scale.setScalar(r * .11); hl2.position.set(-r * .3, -r * .32, r * .92); g.add(hl2);
  const lm = lidMat.clone(); lm.side = THREE.DoubleSide;
  const lid = mesh(HEMI, lm, false); lid.scale.setScalar(r * 1.1); g.add(lid);
  g.userData.lid = lid; return g;
}
const setLid = (eye, k, open = -0.95) => { eye.userData.lid.rotation.x = lerp(open, 1.62, k); };

function makeLeg(parent, x, y, z, L1, L2, r1a, r1b, r2a, r2b, matU, matL, hoofM, hoofH, front) {
  const hip = grp(parent, x, y, z);
  hip.add(mesh(sweep([[0, .04, 0], [0, -L1 * .5, front ? .004 : -.012], [0, -L1, 0]], u => lerp(r1a, r1b, u), { up: [1, 0, 0], seg: 16, radial: 14 }), matU));
  const knee = grp(hip, 0, -L1, 0);
  blob(knee, matL, r1b * 1.02, r1b * 1.1, r1b * 1.02, 0, 0, 0);
  knee.add(mesh(sweep([[0, 0, 0], [0, -L2 * .5, 0], [0, -L2, 0]], u => lerp(r2a, r2b, u), { up: [1, 0, 0], seg: 12, radial: 12 }), matL));
  const hoof = mesh(lathe([[0, 0], [r2b * 1.45, 0], [r2b * 1.35, hoofH * .6], [r2b * 1.05, hoofH], [0, hoofH]], 20, 4), hoofM);
  hoof.position.y = -L2 - hoofH; knee.add(hoof);
  return { hip, knee, front };
}
function makeFox() {
  const tex = canvasTex(512, 256, (g, w, h) => {
    g.fillStyle = '#d8752c'; g.fillRect(0, 0, w, h);
    const gr = g.createLinearGradient(0, 0, w, 0);
    gr.addColorStop(0, '#f6efe6'); gr.addColorStop(.16, '#f6efe6'); gr.addColorStop(.26, 'rgba(216,117,44,0)'); gr.addColorStop(.5, 'rgba(190,96,34,1)');
    gr.addColorStop(.74, 'rgba(216,117,44,0)'); gr.addColorStop(.84, '#f6efe6'); gr.addColorStop(1, '#f6efe6');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  });
  const orange = furMat('#d8752c', '#ffd2a0'), white = furMat('#f6efe6', '#ffffff'), dark = furMat('#2a1c15', '#7a5a46'), noseM = glossMat('#151010', .25);
  const F = { eyes: [], ears: [], legs: [] };
  F.root = grp(); F.body = grp(F.root, 0, .36, 0); const b = F.body;
  const tg = lathe([[0, -.33], [.08, -.31], [.12, -.2], [.13, 0], [.122, .16], [.1, .26], [0, .33]], 40);
  tg.rotateX(Math.PI / 2); tg.scale(.85, 1, 1);
  b.add(mesh(tg, texMat(tex, '#ffd2a0')));
  blob(b, white, .085, .1, .08, 0, -.03, .27);
  b.add(mesh(sweep([[0, .02, .24], [0, .1, .32], [0, .16, .38]], u => lerp(.078, .06, u), { up: [1, 0, 0], seg: 14, sx: .85 }), orange));
  const hd = F.head = grp(b, 0, .17, .4);
  blob(hd, orange, .085, .075, .085, 0, 0, 0);
  const sn = lathe([[0, -.02], [.05, 0], [.046, .05], [.026, .12], [0, .145]], 32); sn.rotateX(Math.PI / 2); sn.scale(.9, .85, 1);
  const snm = mesh(sn, orange); snm.position.set(0, -.02, .05); hd.add(snm);
  for (const s of [-1, 1]) blob(hd, white, .05, .04, .05, s * .045, -.035, .045);
  blob(hd, white, .034, .022, .07, 0, -.045, .1);
  blob(hd, noseM, .019, .015, .014, 0, -.018, .19);
  for (const s of [-1, 1]) {
    const e = makeEye(.022, orange, '#2a1505'); e.position.set(s * .045, .025, .065); orient(e, V3(s * .55, .1, 1)); hd.add(e); F.eyes.push(e);
    const eg = grp(hd, s * .045, .055, -.02); eg.rotation.set(-.15, 0, -s * .35);
    eg.add(mesh(sweep([[0, 0, 0], [0, .07, 0], [0, .14, -.005]], u => .048 * (1 - u * .92), { up: [0, 0, 1], sx: .32, seg: 12 }), orange));
    eg.add(mesh(sweep([[0, .01, .008], [0, .06, .008], [0, .1, .005]], u => .028 * (1 - u * .9), { up: [0, 0, 1], sx: .28, seg: 10 }), white));
    blob(eg, dark, .012, .022, .008, 0, .125, -.004);
    F.ears.push({ g: eg, s });
  }
  const paw = (l) => { const k = l.knee.children[l.knee.children.length - 1]; if (k) k.material = dark; };
  F.legs.push(makeLeg(b, -.075, -.02, -.24, .17, .15, .058, .038, .027, .021, orange, dark, dark, .03, false));
  F.legs.push(makeLeg(b, .075, -.02, -.24, .17, .15, .058, .038, .027, .021, orange, dark, dark, .03, false));
  F.legs.push(makeLeg(b, -.075, -.04, .24, .15, .15, .05, .035, .026, .021, orange, dark, dark, .03, true));
  F.legs.push(makeLeg(b, .075, -.04, .24, .15, .15, .05, .035, .026, .021, orange, dark, dark, .03, true));
  F.legs.forEach(paw);
  const tl = F.tail = grp(b, 0, .04, -.31);
  const tgeo = sweep([[0, 0, 0], [0, -.04, -.12], [0, -.07, -.27], [0, -.03, -.42]], u => (.028 + .072 * Math.sin(Math.PI * Math.min(1, u * 1.12))) * (u > .9 ? capR(u, .1) : 1), { up: [1, 0, 0], seg: 36, radial: 18 });
  tl.add(mesh(fluffGeo(tgeo, .006, 40), orange));
  blob(tl, white, .058, .052, .07, 0, -.035, -.43);
  F.mouthLocal = V3(0, -.05, .2);
  return F;
}
function poseFox(F, p, t) {
  F.root.visible = p.vis !== false;
  F.root.position.set(p.x, p.y || 0, p.z); F.root.rotation.set(0, p.ry || 0, 0);
  const amt = p.run || 0, ph = p.phase || 0;
  const offs = [0, .08, .5, .58];
  F.legs.forEach((l, i) => { const a = TAU * (ph + offs[i]); l.hip.rotation.x = -.7 * amt * Math.sin(a) + (p.legTuck || 0) * (l.front ? -.6 : .6); l.knee.rotation.x = 1.0 * amt * Math.max(0, Math.cos(a)) * (l.front ? 1 : .8) + (p.legTuck || 0) * .8; });
  F.body.position.y = .36 + amt * Math.abs(Math.sin(ph * TAU)) * .05;
  F.body.rotation.x = amt * Math.sin(ph * TAU) * .08 + (p.pitch || 0);
  F.head.rotation.set((p.hp || 0) + nz(t * .8, 31) * .04, (p.hy || 0) + nz(t * .7, 32) * .07, (p.hr || 0), 'YXZ');
  F.tail.rotation.x = .25 + Math.sin(t * 3 + ph * TAU) * .12 * (1 + amt);
  F.tail.rotation.y = Math.sin(t * 1.7) * .25;
  F.ears.forEach(e => { e.g.rotation.y = Math.max(0, Math.sin(t * 3.7 + e.s * 2) - .9) * 3 * e.s; });
  const bl = blinkAmt(t, 9.3); F.eyes.forEach(e => setLid(e, bl, -1.05));
}

/* ---------- WALRUS ---------- */

/* rabbit-ck/index.html lines 273–331 (verbatim) */
function makeRabbit() {
  const white = furMat('#eef1f7', '#ffffff'), cream = furMat('#f8eee4', '#ffffff'), pink = furMat('#f1a3b4', '#ffe0e8', .7);
  const noseM = glossMat('#e5859a', .35), toothM = glossMat('#ffffff', .2);
  const R = { feet: [], arms: [], ears: [], eyes: [] };
  R.root = grp(); R.body = grp(R.root); const b = R.body;
  b.add(mesh(lathe([[0, .06], [.16, .075], [.228, .19], [.215, .33], [.165, .46], [.095, .54], [0, .565]]), white));
  blob(b, cream, .14, .17, .09, 0, .25, .152);
  for (const s of [-1, 1]) {
    blob(b, white, .1, .12, .145, s * .145, .14, .03);
    const f = grp(b, s * .125, 0, .03); blob(f, white, .068, .046, .15, 0, .046, .09);
    blob(f, pink, .028, .012, .03, 0, .012, .2);
    R.feet.push(f);
    const a = grp(b, s * .15, .42, .07);
    a.add(mesh(sweep([[0, 0, 0], [s * .012, -.08, .035], [s * .008, -.15, .08]], u => .04 * (1 - .2 * u) * capR(u, .15), { up: [1, 0, 0], seg: 20 }), white));
    blob(a, white, .046, .043, .046, s * .008, -.158, .09);
    R.arms.push(a);
  }
  const tail = mesh(fluffSphere(.075, .1), white); tail.position.set(0, .15, -.2); b.add(tail); R.tail = tail;
  const h = R.head = grp(b, 0, .53, .02);
  blob(h, white, .2, .178, .185, 0, .13, 0);
  for (const s of [-1, 1]) blob(h, white, .098, .082, .088, s * .083, .065, .1);
  blob(h, cream, .068, .052, .058, 0, .072, .152);
  blob(h, noseM, .03, .021, .02, 0, .104, .2);
  for (const s of [-1, 1]) blob(h, toothM, .015, .022, .008, s * .0165, .03, .198);
  for (const s of [-1, 1]) { const e = makeEye(.046, white); e.position.set(s * .093, .165, .137); orient(e, V3(s * .5, .12, 1)); h.add(e); R.eyes.push(e); }
  for (const s of [-1, 1]) {
    const eg = grp(h, s * .075, .27, -.03);
    eg.add(mesh(sweep([[0, -.02, 0], [0, .09, .004], [0, .19, 0]], u => .055 * (.8 + .2 * Math.sin(Math.PI * u)), { up: [1, 0, 0], sy: .42, seg: 20 }), white));
    eg.add(mesh(sweep([[0, .02, .016], [0, .1, .02], [0, .19, .016]], () => .033, { up: [1, 0, 0], sy: .3, seg: 16 }), pink));
    const tip = grp(eg, 0, .185, 0);
    tip.add(mesh(sweep([[0, -.012, 0], [0, .09, -.004], [0, .175, -.012]], u => .057 * Math.sqrt(Math.max(0, 1 - Math.pow(u, 2.4))), { up: [1, 0, 0], sy: .42, seg: 24 }), white));
    tip.add(mesh(sweep([[0, -.012, .016], [0, .08, .015], [0, .145, .006]], u => .034 * Math.sqrt(Math.max(0, 1 - u * u)), { up: [1, 0, 0], sy: .3, seg: 18 }), pink));
    R.ears.push({ g: eg, tip, s });
  }
  R.holdLocal = V3(0, .37, .29);
  return R;
}
function poseRabbit(R, p, t) {
  R.root.visible = p.vis !== false;
  R.root.position.set(p.x, p.y || 0, p.z); R.root.rotation.set(0, p.ry || 0, 0); R.root.scale.setScalar(p.sc ?? 1);
  const sq = p.sq ?? 1; R.body.scale.set(1 / Math.sqrt(sq), sq, 1 / Math.sqrt(sq));
  R.body.rotation.x = (p.lean || 0) + Math.sin(t * 2.1) * .01;
  R.body.position.y = 0;
  R.head.rotation.set((p.hp || 0) + nz(t * .5, 1) * .03, (p.hy || 0) + nz(t * .4, 2) * .05, (p.hr || 0) + nz(t * .45, 3) * .03, 'YXZ');
  const tw = Math.max(0, Math.sin(t * 7.3) - .93) * 6; // ear twitch
  for (const e of R.ears) {
    const tw2 = e.s > 0 ? tw : 0;
    e.g.rotation.set(-.14 - (p.earBack || 0) + Math.sin(t * 1.7 + e.s) * .03, 0, -e.s * (.13 + (p.earSpread || 0)) - e.s * tw2 * .08);
    e.tip.rotation.set(-(p.earFlop || 0) * .9 + Math.sin(t * 2.3 + e.s * 2) * .04, 0, -e.s * (p.earFlop || 0) * .25);
  }
  const ax = p.armX ?? 0, az = p.armZ ?? 0;
  R.arms.forEach((a, i) => { const s = i ? 1 : -1; a.rotation.set(ax + (p.armWave && i ? p.armWave : 0), 0, -s * az); });
  R.feet.forEach((f, i) => { f.rotation.x = i ? (p.footR || 0) : (p.footL || 0); });
  const bl = Math.max(blinkAmt(t, 1.3), p.blink || 0);
  for (const e of R.eyes) setLid(e, bl, -1.75);
  R.tail.rotation.z = Math.sin(t * 5) * .15;
}

/* ---------- CHIPMUNK ---------- */

/* rabbit-ck/part4.html lines 635–688 (verbatim) */
function makeKangaroo() {
  const fur = furMat('#b9825a', '#f6d6b0'), light = furMat('#ecd9bf', '#ffffff'), dark = furMat('#4e3324', '#9c7658');
  const noseM = glossMat('#1d1511', .3);
  const K = { eyes: [], ears: [], legs: [], arms: [] };
  K.root = grp(); K.pelvis = grp(K.root, 0, .62, 0);
  const b = K.body = grp(K.pelvis); b.rotation.x = .28;
  b.add(mesh(lathe([[0, -.06], [.16, -.01], [.2, .13], [.175, .3], [.125, .44], [.075, .52], [0, .545]]), fur));
  blob(b, light, .135, .2, .085, 0, .17, .125);
  blob(b, dark, .075, .006, .012, 0, .27, .205); // pouch opening
  const h = K.head = grp(b, 0, .54, .03);
  blob(h, fur, .095, .09, .105, 0, .045, 0);
  h.add(mesh(sweep([[0, .03, .05], [0, .012, .13], [0, -.004, .2]], u => lerp(.058, .034, u) * (u > .85 ? capR(u, .15) : 1), { up: [1, 0, 0], seg: 16 }), fur));
  blob(h, light, .04, .025, .06, 0, -.02, .15);
  blob(h, noseM, .024, .018, .016, 0, .006, .205);
  for (const s of [-1, 1]) {
    const e = makeEye(.024, fur, '#1a110b'); e.position.set(s * .055, .07, .07); orient(e, V3(s * .7, .15, 1)); h.add(e); K.eyes.push(e);
    const eg = grp(h, s * .045, .11, -.025); eg.rotation.set(-.2, 0, -s * .28);
    eg.add(mesh(sweep([[0, 0, 0], [0, .1, -.005], [0, .2, -.01]], u => .045 * Math.pow(Math.sin(Math.PI * (.08 + .92 * u)), .75), { up: [1, 0, 0], sy: .38, seg: 18 }), fur));
    eg.add(mesh(sweep([[0, .02, .012], [0, .1, .012], [0, .17, .006]], u => .027 * Math.pow(Math.sin(Math.PI * (.08 + .92 * u)), .75), { up: [1, 0, 0], sy: .3, seg: 14 }), light));
    K.ears.push({ g: eg, s });
    const a = grp(b, s * .1, .38, .1); a.rotation.set(-.6, 0, -s * .15);
    a.add(mesh(sweep([[0, 0, 0], [s * .01, -.08, .03], [0, -.15, .05]], u => .03 * capR(u, .2), { up: [1, 0, 0], seg: 12 }), fur));
    blob(a, dark, .028, .025, .03, 0, -.155, .055); K.arms.push({ g: a, s });
    // hind leg chain
    const T = grp(K.pelvis, s * .115, 0, .02);
    blob(T, fur, .1, .16, .13, 0, -.06, .03);
    T.add(mesh(sweep([[0, 0, 0], [0, -.13, .08], [0, -.25, .12]], u => lerp(.075, .05, u), { up: [1, 0, 0], seg: 14 }), fur));
    const Kn = grp(T, 0, -.25, .12); blob(Kn, fur, .052, .055, .052, 0, 0, 0);
    Kn.add(mesh(sweep([[0, 0, 0], [0, -.14, -.07], [0, -.27, -.12]], u => lerp(.054, .036, u), { up: [1, 0, 0], seg: 14 }), fur));
    const A = grp(Kn, 0, -.27, -.12); blob(A, fur, .038, .04, .038, 0, 0, 0);
    A.add(mesh(sweep([[0, 0, 0], [0, -.05, .12], [0, -.085, .3]], u => lerp(.036, .026, u) * (u > .85 ? capR(u, .15) : 1), { up: [1, 0, 0], sx: 1.35, seg: 14 }), fur));
    blob(A, dark, .03, .018, .045, 0, -.088, .31);
    K.legs.push({ T, Kn, A, s });
  }
  const tl = K.tail = grp(K.pelvis, 0, -.03, -.12);
  tl.add(mesh(sweep([[0, 0, 0], [0, -.15, -.2], [0, -.42, -.42], [0, -.56, -.64]], u => lerp(.085, .026, Math.pow(u, .8)) * (u > .9 ? capR(u, .1) : 1), { up: [1, 0, 0], seg: 30 }), fur));
  K.pouchLocal = V3(0, .27, .24);
  return K;
}
function poseKangaroo(K, p, t) {
  K.root.visible = p.vis !== false;
  K.root.position.set(p.x, p.y || 0, p.z); K.root.rotation.set(0, p.ry || 0, 0);
  const ext = p.ext || 0; // -1 crouch .. +1 extended
  K.pelvis.position.y = .62 + ext * .1 - Math.max(0, -ext) * .08;
  K.pelvis.rotation.x = ext * .2;
  K.body.rotation.x = .28 + (p.lean || 0) - ext * .1 + Math.sin(t * 1.9) * .01;
  K.legs.forEach(l => { l.T.rotation.x = ext > 0 ? ext * .7 : ext * -.55 * -1; l.Kn.rotation.x = ext > 0 ? -ext * .35 : -ext * .25; l.A.rotation.x = ext > 0 ? ext * .75 : ext * .1; });
  K.tail.rotation.x = -ext * .35 + Math.sin(t * 2.2) * .03;
  K.head.rotation.set((p.hp || 0) + nz(t * .7, 21) * .04, (p.hy || 0) + nz(t * .6, 22) * .06, (p.hr || 0), 'YXZ');
  K.ears.forEach(e => { e.g.rotation.z = -e.s * (.28 + Math.max(0, Math.sin(t * 5 + e.s) - .9) * 2) ; e.g.rotation.x = -.2 - ext * .25; });
  K.arms.forEach(a => { a.g.rotation.x = (p.armX ?? -.6); a.g.rotation.z = -a.s * (p.armZ ?? .15); });
  const bl = blinkAmt(t, 8.1); K.eyes.forEach(e => setLid(e, bl, -1.0));
}

export { makeFox, poseFox, makeRabbit, poseRabbit, makeKangaroo, poseKangaroo, E as FOX_EASE, hash as foxHash, track as foxTrack };
