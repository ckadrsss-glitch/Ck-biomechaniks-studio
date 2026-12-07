// The CK BIOMECHANICS fox: original character of the CK elastics series (rabbit-ck/part4.html — makeFox / poseFox and the
// helpers they use), copied verbatim, unchanged (appearance, proportions, materials). Source: the owner's own repository
// ckadrsss-glitch/rabbit-ck, read-only. Only this module wrapper (import / export) is new.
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
export { makeFox, poseFox, E as FOX_EASE, hash as foxHash, track as foxTrack };
