// CK WIRE LAB — procedural orthodontic instrument library (Three.js).
//
// Every plier shares one rig so that bends can be bound to the working surfaces:
//   local origin  = the WORKING POINT where the wire sits (centre of the wire section when the jaws are closed)
//   local +Z      = beak axis (tips at +Z, box joint at -Z behind the wire, handles further back)
//   local Y       = closing direction of the jaws (upper jaw +Y, lower jaw -Y)
//   local X       = hinge axis (parallel to the wire tangent at the grip)
// setOpen(phi): total opening angle of the jaws (rad); each jaw rotates phi/2 about the hinge.
// Working surfaces (beak edge, round beak, stepped cone, cutting edge) are positioned from the wire section and
// the bend radius they must produce, so the bend geometry is a consequence of the tool, not of an animation key.
//
// Shapes follow the generic clinical form of each instrument (beak profiles, box joint, handles); no brand or
// manufacturer design is copied. Dimensions are DESIGN values in mm (instrument catalogues give only wire limits).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// ---------- geometry helpers -------------------------------------------------------------------------------------
/** Loft closed cross-sections (array of [x, y] at each z) into a smooth tube with end caps. */
export function loft(sections, zs) {
  const n = sections[0].length, pos = [], idx = [];
  sections.forEach((S, k) => S.forEach(([x, y]) => pos.push(x, y, zs[k])));
  for (let k = 0; k < zs.length - 1; k++) for (let j = 0; j < n; j++) {
    const a = k * n + j, b = k * n + (j + 1) % n, c = a + n, d = b + n; idx.push(a, b, c, b, d, c);
  }
  const cap = (k, flip) => { const base = pos.length / 3; let cx = 0, cy = 0; sections[k].forEach(([x, y]) => { cx += x / n; cy += y / n; });
    pos.push(cx, cy, zs[k]); for (let j = 0; j < n; j++) flip ? idx.push(base, k * n + (j + 1) % n, k * n + j) : idx.push(base, k * n + j, k * n + (j + 1) % n); };
  cap(0, true); cap(zs.length - 1, false);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  g.computeVertexNormals(); return g;
}
/** Rounded rectangle cross-section centred at (cx, cy), half sizes hx, hy, corner radius r. */
export function rrect(cx, cy, hx, hy, r, seg = 6) {
  r = Math.min(r, hx * 0.98, hy * 0.98); const out = [];
  const C = [[hx - r, hy - r, 0], [-(hx - r), hy - r, 0.5], [-(hx - r), -(hy - r), 1], [hx - r, -(hy - r), 1.5]];
  for (const [x, y, a] of C) for (let i = 0; i <= seg; i++) { const t = (a + 0.5 * i / seg) * Math.PI; out.push([cx + x + r * Math.cos(t), cy + y + r * Math.sin(t)]); }
  return out;
}
export const circle = (cx, cy, r, seg = 28) => Array.from({ length: seg }, (_, i) => { const t = 2 * Math.PI * i / seg; return [cx + r * Math.cos(t), cy + r * Math.sin(t)]; });
const lerp = (a, b, t) => a + (b - a) * t;
const zsteps = (z0, z1, n) => Array.from({ length: n + 1 }, (_, i) => lerp(z0, z1, i / n));

// ---------- materials ---------------------------------------------------------------------------------------------
export function steel(env, { rough = 0.26, color = '#d6dbe2', aniso = 0 } = {}) {
  return new THREE.MeshPhysicalMaterial({ color, metalness: 1, roughness: rough, envMap: env, envMapIntensity: 1.15, anisotropy: aniso, clearcoat: 0.15, clearcoatRoughness: 0.3 });
}

// ---------- common rig ----------------------------------------------------------------------------------------------
const JOINT_Z = -15;             // hinge axis position (behind the wire)

function handleGeom(side) {      // one handle: leaves the box joint backwards, diverging, slight S-curve, flat grip
  const zs = zsteps(JOINT_Z - 3.5, JOINT_Z - 110, 30), secs = zs.map((z, i) => {
    const u = i / (zs.length - 1), y = side * (2.0 + 13 * u * u + 1.5 * Math.sin(u * Math.PI));
    return rrect(0, y, lerp(2.1, 2.9, Math.sqrt(u)), lerp(1.45, 2.1, u), 1.2, 5);
  });
  return loft(secs, zs);
}
function jointGeom(side, hx = 2.9) {   // half of the box joint (each jaw carries one half)
  const zs = zsteps(JOINT_Z - 4.5, JOINT_Z + 4.0, 14);
  const secs = zs.map((z) => { const u = (z - (JOINT_Z - 4.5)) / 8.5, bulge = Math.sin(u * Math.PI); const hy = lerp(1.5, 1.25, u) + 0.35 * bulge; return rrect(0, side * hy, hx * (0.78 + 0.22 * bulge), hy * 0.97, 1.1, 6); });
  return loft(secs, zs);
}

class Plier extends THREE.Group {
  constructor(name, env) {
    super(); this.name = name; this.env = env;
    this.upper = new THREE.Group(); this.lower = new THREE.Group();
    for (const j of [this.upper, this.lower]) { j.position.set(0, 0, JOINT_Z); this.add(j); }
    this.mat = { beak: steel(env, { rough: 0.22 }), body: steel(env, { rough: 0.34, color: '#c8cdd4' }), dark: steel(env, { rough: 0.4, color: '#8d939b' }) };
    const pin = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.25, 6.2, 32), this.mat.dark); pin.rotation.z = Math.PI / 2; pin.position.z = JOINT_Z; this.add(pin);
    for (const sx of [-1, 1]) { const cap = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.7, 0.5, 32), this.mat.body); cap.rotation.z = Math.PI / 2; cap.position.set(sx * 3.05, 0, JOINT_Z); this.add(cap); }
    this.phi = 0;
  }
  /** attach geometry built in the WORKING frame (origin at the wire) to a jaw */
  addJaw(which, geom, mat) { const m = new THREE.Mesh(geom, mat); if (mat === this.mat.beak) { m.name = `${this.name} · ${which > 0 ? 'upper' : 'lower'} beak`; m.userData.beak = true; } m.position.z = -JOINT_Z; m.castShadow = m.receiveShadow = true; (which > 0 ? this.upper : this.lower).add(m); return m; }
  build(hx = 2.9) {
    this.addJaw(+1, mergeGeometries([jointGeom(+1, hx), handleGeom(+1)]), this.mat.body);
    this.addJaw(-1, mergeGeometries([jointGeom(-1, hx), handleGeom(-1)]), this.mat.body);
    return this;
  }
  /** total opening angle phi (rad); upper jaw tip moves +Y */
  setOpen(phi) {
    this.phi = phi;
    // pliers with a mandrel beak (round / stepped cone) keep the mandrel still inside the bend and open the other jaw
    // only — opening symmetrically would push the mandrel into the wire it has just wrapped.
    if (this.mandrel === 1) { this.upper.rotation.x = 0; this.lower.rotation.x = phi; }
    else if (this.mandrel === -1) { this.lower.rotation.x = 0; this.upper.rotation.x = -phi; }
    else { this.upper.rotation.x = -phi / 2; this.lower.rotation.x = phi / 2; }
  }
}

// ---------- instruments -------------------------------------------------------------------------------------------
/** Rectangular-beak bending plier (flat parallel beaks): sharp 90-degree bends of rectangular wire.
 *  Fulcrum = the beak edge at x = 0; the beaks cover the held (upstream) wire x in [-w, 0]. edgeR = edge radius. */
export function rectPlier(env, { a, edgeR = 0.28, w = 2.0 } = {}) {
  const P = new Plier('Rectangular bending plier', env);
  for (const side of [1, -1]) {
    const zs = zsteps(JOINT_Z + 3.5, 2.6, 24);
    const secs = zs.map((z) => {
      const u = (z - (JOINT_Z + 4)) / (2.6 - (JOINT_Z + 4));          // 0 at joint -> 1 at tip
      const hx = lerp(2.2, w / 2, Math.pow(u, 0.6)), hy = lerp(1.55, 0.5, Math.pow(u, 0.55));
      return rrect(-hx, side * (a + hy), hx, hy, Math.min(edgeR, hx * 0.5), 5);   // working face at |y| = a, edge at x = 0
    });
    P.addJaw(side, loft(secs, zs), P.mat.beak);
  }
  P.kind = 'rect'; P.fulcrumR = edgeR + a; return P.build();
}

/** Bird-beak plier: one round (conical) beak and one pyramidal beak. The round beak lies on the inside of the bend
 *  (side = -1: lower beak). Its radius at the wire is rBeak (bend centreline radius = rBeak + a). */
export function birdBeak(env, { a, rBeak = 0.98, side = -1 } = {}) {
  const P = new Plier('Bird beak plier', env);
  const zs = zsteps(JOINT_Z + 4, 3.2, 22);
  const round = zs.map((z) => { const r = Math.min(1.7, Math.max(0.35, rBeak + (0 - z) * 0.07)); return circle(0, side * (a + r), r, 36); });
  P.addJaw(side, loft(round, zs), P.mat.beak);
  const pyr = zs.map((z) => { const u = (z - (JOINT_Z + 4)) / (3.2 - (JOINT_Z + 4)); const h = lerp(1.6, 0.45, Math.pow(u, 0.7)); const hw = lerp(1.7, 0.6, u); return rrect(0.05 - hw, -side * (a + h), hw, h, Math.min(0.3, h * 0.6), 2); });
  P.addJaw(-side, loft(pyr, zs), P.mat.beak);
  P.kind = 'bird'; P.bendR = rBeak + a; P.side = side; P.mandrel = side; return P.build(3.1);
}

/** Tweed-type loop-forming plier: one stepped conical beak (three cylinders) and one concave beak.
 *  The working step (radius rStep at z in [-1, 1]) lies on the inside of the loop (side = +1: upper beak). */
export function loopPlier(env, { a, rStep = 0.78, side = 1 } = {}) {
  const P = new Plier('Loop-forming plier', env);
  const cy = side * (a + rStep);                       // cone axis = bend centre (centreline radius rStep + a)
  const zs = [JOINT_Z + 4, -4.2, -3.0, -2.95, -1.05, -1.0, 1.0, 1.05, 2.4, 2.6];
  const rs = [2.3, 1.35, 1.3, rStep, rStep, rStep, rStep, rStep * 0.62, rStep * 0.6, rStep * 0.45];
  const rsStep = [2.3, 1.45, 1.4, 1.1, 1.1, rStep, rStep, rStep * 0.62, rStep * 0.6, rStep * 0.45];   // three visible steps
  const cone = zs.map((z, i) => circle(0, cy + (i === 0 ? side * 1.2 : 0), rsStep[i], 36));
  P.addJaw(side, loft(cone, zs), P.mat.beak);
  // opposing beak: presses the held wire against the cone. Its working face is the plane |y| = a under the held
  // (upstream) wire, x in [-1.7, 0], with a shallow concave groove across the face (visual) — it never reaches the
  // side where the wire wraps around the cone.
  const zc = zsteps(JOINT_Z + 4, 2.2, 20);
  const conc = zc.map((z) => {
    const u = (z - (JOINT_Z + 4)) / (2.2 - (JOINT_Z + 4)), h = lerp(1.7, 0.55, Math.pow(u, 0.6)), hx = lerp(1.5, 0.85, u);
    const pts = rrect(-hx - 0.02, -side * (a + h), hx, h, Math.min(0.35, h * 0.6), 5);
    return pts.map(([x, y]) => { const top = Math.abs(y + side * a) < 0.02 ? 0 : 0; return [x, y + top]; });
  });
  P.addJaw(-side, loft(conc, zc), P.mat.beak);
  P.kind = 'loop'; P.bendR = rStep + a; P.side = side; P.mandrel = side; return P.build();
}

/** Nance loop-forming plier (schematic from supplier descriptions: one beak with four steps 3 / 4 / 5 / 6 mm; exact step
 *  geometry differs between manufacturers — DESIGN). Rig as all pliers: origin = working point, +Z = toward the tips.
 *  Stepped beak (side = stepSide): a flat blade whose width ALONG THE WIRE (x) grows in steps from the tip toward the
 *  joint: 3 mm (tip), 4, 5, 6 mm. Every step shares the same straight bending edge at x = 0 (edge radius edgeR); the
 *  step's other end (x = -w) is a gauge: a corner placed against it leaves exactly w mm of straight wire to the edge.
 *  The wire plane (z = 0) sits in the middle of step `sel` (default 5 mm). Both beaks carry the same steps (mirror pair).
 *  P.steps[i] = { w, z0, z1 } (local z range of each step, for labels and highlighting). */
export function nancePlier(env, { a, edgeR = 0.18, steps = [3, 4, 5, 6], stepH = 1.2, sel = 2, stepSide = 1, t = 1.15, relief = 30, thick = null } = {}) {
  // thick[i]: beak thickness at step i (tip -> base); default: uniform t. A slimmer tip reaches between close wires.
  const th = (i) => (thick ? thick[i] : t);
  const P = new Plier('Nance loop-forming plier', env);
  // step levels: step `sel` centred on z = 0, narrower steps toward the tip (+z), wider toward the joint (-z)
  const lv = steps.map((w, i) => ({ w, z0: (sel - i) * stepH - stepH / 2, z1: (sel - i) * stepH + stepH / 2 }));
  const zTip = lv[0].z1, zBase = lv[lv.length - 1].z0, zJ = JOINT_Z + 4.0, eps = 0.02;
  // working end face with a relief (draft) angle: the end face leans back from the bending edge, so a corner can be
  // overbent past 90 degrees (preactivation) without the bent segment entering the beak (a square end face stops at 90).
  const tanR = Math.tan(relief * Math.PI / 180);
  const sec = (w, hy, side) => rrect(-w / 2, side * (a + hy), w / 2, hy, Math.min(edgeR, hy * 0.6), 5).map(([x, y]) => [x > -w / 2 ? x - Math.max(0, Math.abs(y) - a - edgeR) * tanR : x, y]);
  // both beaks stepped (mirror pair): body from the joint widening to 6 mm at zBase, then the four steps (sharp risers).
  // A pair of stepped beaks keeps the bent-away segment (90 degrees, just past the step end) clear of BOTH beaks.
  for (const side of [stepSide, -stepSide]) {
    const zs = [], ss = [];
    const body = (z, w, hy) => { zs.push(z); ss.push(sec(w, hy, side)); };
    for (let i = 0; i <= 8; i++) { const u = i / 8, z = lerp(zJ, zBase - 0.6, u); body(z, lerp(4.2, lv[lv.length - 1].w + 0.4, Math.pow(u, 0.8)), lerp(1.5, th(lv.length - 1) / 2 + 0.05, u)); }
    for (let i = lv.length - 1; i >= 0; i--) { const L = lv[i]; body(L.z0 + (i === lv.length - 1 ? 0 : eps), L.w, th(i) / 2); body(L.z1 - eps, L.w, th(i) / 2); }
    P.addJaw(side, loft(ss, zs), P.mat.beak);
  }
  lv.forEach((L, i) => { L.t = th(i); });
  P.kind = 'nance'; P.relief = relief; P.steps = lv; P.stepSide = stepSide; P.fulcrumR = edgeR + a; P.edgeR = edgeR;
  return P.build(3.1);
}

/** Hard-wire cutter: two wedge blades whose cutting edges meet in the plane x = 0 (cut perpendicular to the wire). */
export function cutter(env, { a } = {}) {
  const P = new Plier('Wire cutter', env);
  for (const side of [1, -1]) {
    const zs = zsteps(JOINT_Z + 4, 2.2, 14);
    const secs = zs.map((z) => {
      const u = (z - (JOINT_Z + 4)) / (2.2 - (JOINT_Z + 4)), h = lerp(3.2, 1.6, u), t = lerp(2.4, 1.1, u);
      return [[0, side * a * 0.2], [-t * 0.35, side * (a * 0.2 + h)], [-t, side * (a * 0.2 + h * 0.85)], [-t * 0.9, side * (a * 0.2 + 0.25)]];
    });
    P.addJaw(side, loft(secs, zs), P.mat.beak);
  }
  P.kind = 'cut'; return P.build(3.0);
}


/** Tweed arch-bending plier (schematic, generic form): two long smooth FLAT beaks with parallel working faces and square
 *  tips, for second- and third-order bends of rectangular wire. The wire is held across its small dimension between the
 *  flat faces; the beak edge at x = 0 is the bend fulcrum (edge radius edgeR); the beaks cover the held wire x in [-w, 0].
 *  Differs from rectPlier: longer slender beaks (about 14 mm), constant face width, square (not tapered) tips. Design values. */
export function tweedPlier(env, { a, edgeR = 0.18, w = 2.2, tip = 1.6 } = {}) {
  const P = new Plier('Tweed arch bending plier', env);
  for (const side of [1, -1]) {
    const zs = zsteps(JOINT_Z + 3.5, tip, 26);
    const secs = zs.map((z) => {
      const u = (z - (JOINT_Z + 3.5)) / (tip - (JOINT_Z + 3.5));
      const hx = lerp(2.3, w / 2, Math.min(1, u * 1.6)), hy = lerp(1.6, 0.75, Math.pow(u, 0.7));
      return rrect(-hx, side * (a + hy), hx, hy, Math.min(edgeR, hx * 0.5), 5);
    });
    P.addJaw(side, loft(secs, zs), P.mat.beak);
  }
  P.kind = 'tweed'; P.fulcrumR = edgeR + a; P.faceW = w; return P.build();
}

/** Weingart utility plier (schematic, generic form): narrow tapered beaks, tips angled (curved toward +X by `bend` over the
 *  last 8 mm) with transverse serrations on the inner faces, for placing wire ends into tubes and brackets. Design values. */
export function weingartPlier(env, { a, bend = 0.35, len = 16 } = {}) {
  const P = new Plier('Weingart plier', env);
  const z0 = JOINT_Z + 3.5, z1 = z0 + len - 3.5 + 1.2;
  for (const side of [1, -1]) {
    const zs = zsteps(z0, z1, 30);
    const secs = zs.map((z) => {
      const u = (z - z0) / (z1 - z0), cx = Math.max(0, z - (z1 - 8)) ** 2 * bend / 8;
      const hx = lerp(2.1, 0.45, Math.pow(u, 0.8)), hy = lerp(1.5, 0.35, Math.pow(u, 0.8));
      return rrect(cx, side * (a + hy), hx, hy, Math.min(0.25, hx * 0.5), 4);
    });
    P.addJaw(side, loft(secs, zs), P.mat.beak);
    const ser = [];                              // serrations on the inner face near the tip
    for (let k = 0; k < 6; k++) { const z = z1 - 0.6 - k * 0.55, cx = Math.max(0, z - (z1 - 8)) ** 2 * bend / 8, hx = lerp(2.1, 0.45, Math.pow((z - z0) / (z1 - z0), 0.8)); const g = new THREE.BoxGeometry(2 * hx * 0.95, 0.09, 0.16); g.translate(cx, side * (a + 0.06), z); ser.push(g.toNonIndexed()); }
    const m = P.addJaw(side, mergeGeometries(ser), P.mat.dark); m.userData.beak = true;
  }
  P.kind = 'weingart'; P.tipZ = z1; P.bend = bend; return P.build(2.7);
}

/** Tweed loop forming plier (schematic generic form; EP03 omega loop): one ROUND CONICAL beak and one CONCAVE beak.
 *  The round beak (side, default upper +Y) lies inside the bend; its radius at the wire is rb and it tapers toward the
 *  tip (taper mm of radius per mm). The wire sits tipZ mm below the beak end (handout: 1-1.5 mm from the beak end).
 *  The concave beak presses the HELD (upstream) wire against the round beak: it covers local x in [held * 1.6, 0] only,
 *  so the free side wraps around the round beak without touching it (held = 0: a narrow centred pad, 1.2 mm at the tip,
 *  usable for both bend directions by turning the plier over about its beak axis). Design values (no manufacturer geometry). */
export function tweedLoopPlier(env, { a, rb = 0.7, taper = 0.08, tipZ = 1.25, side = 1, held = -1, tipH = 0.6 } = {}) {   // tipH: half-thickness of the concave beak at the tip
  const P = new Plier('Tweed loop forming plier', env);
  const cy = side * (a + rb);
  const zs = zsteps(JOINT_Z + 4, tipZ - 0.12, 30).concat([tipZ - 0.06, tipZ]);
  const rr = (z) => Math.max(0.2, rb - taper * z), rOf = (z) => (z < -2.5 ? lerp(rr(-2.5), 2.2, Math.min(1, (-2.5 - z) / (-2.5 - (JOINT_Z + 4)))) : rr(z));
  const cone = zs.map((z, i) => circle(0, cy + (z < -2.5 ? side * (rOf(z) - rr(z)) : 0), i === zs.length - 1 ? rOf(z) * 0.82 : rOf(z), 40));
  P.addJaw(side, loft(cone, zs), P.mat.beak);
  const zc = zsteps(JOINT_Z + 4, tipZ - 0.05, 22);
  const conc = zc.map((z) => {
    const u = (z - (JOINT_Z + 4)) / (tipZ - 0.05 - (JOINT_Z + 4)), h = lerp(1.9, tipH, Math.pow(u, 0.6)), w = lerp(2.0, 1.55, u);
    if (!held) { const ws = lerp(2.4, 1.2, Math.pow(u, 0.5)); return rrect(0, -side * (a + h), ws / 2, h, Math.min(0.32, h * 0.6), 6); }   // narrow centred pad
    return rrect(held * (w / 2 + 0.04), -side * (a + h), w / 2, h, Math.min(0.32, h * 0.6), 6);
  });
  P.addJaw(-side, loft(conc, zc), P.mat.beak);
  P.kind = 'tweedLoop'; P.bendR = rb + a; P.side = side; P.mandrel = side; P.tipZ = tipZ; P.rb = rb; P.taper = taper; return P.build();
}

/** Tweed loop forming plier with a STEPPED CYLINDRICAL round beak (three cylinders, tip smallest) and a concave beak.
 *  Step diameters default to one manufacturer's catalogue (Hu-Friedy 678-306: .055 / .075 / .090 in = 1.4 / 1.9 / 2.3 mm);
 *  other brands differ (Schweickhardt 1.25 / 1.65 / 2.15, Leone 1.09 / 1.60). Generic form, no brand design copied.
 *  sel = index of the step the wire sits on (wire plane z = 0 in the middle of that step, or tipZ mm below the beak end);
 *  the round-beak axis is at
 *  y = side * (a + r[sel]) so the wire centreline wraps at radius r[sel] + a. Concave beak: narrow pad, flat working face
 *  at y = -side * a (it closes on the wire's other face), tip half-thickness tipH. P.steps = [{r, z0, z1}] (local z). */
export function tweedLoopStepped(env, { a, d = [1.4, 1.9, 2.3], stepLen = 1.4, sel = 0, side = 1, tipH = 0.2, tipZ = null, concW = [2.4, 1.1], concH = 1.9, name = 'Tweed loop forming plier' } = {}) {
  const P = new Plier(name, env), r = d.map((v) => v / 2), L = stepLen;
  const zTip = tipZ ?? L * (sel + 0.5), cy = side * (a + r[sel]);   // tipZ: beak end above the wire plane (default: wire mid-step)
  P.steps = r.map((ri, i) => ({ r: ri, z0: zTip - L * (i + 1), z1: zTip - L * i }));
  const zs = [], rs = [];
  zs.push(JOINT_Z + 4); rs.push(2.4);
  zs.push(zTip - 3 * L - 2.6); rs.push(1.75);
  for (let i = 2; i >= 0; i--) { zs.push(zTip - L * (i + 1) + 0.03); rs.push(r[i]); zs.push(zTip - L * i - (i ? 0.03 : 0.12)); rs.push(r[i]); }
  zs.push(zTip); rs.push(r[0] * 0.86);
  const cyl = zs.map((z, i) => circle(0, cy + (i === 0 ? side * 1.0 : 0), rs[i], 40));
  P.addJaw(side, loft(cyl, zs), P.mat.beak);
  const zc = zsteps(JOINT_Z + 4, zTip - 0.05, 24);
  const conc = zc.map((z) => {
    const u = (z - (JOINT_Z + 4)) / (zTip - 0.05 - (JOINT_Z + 4)), h = lerp(concH, tipH, Math.pow(u, 0.6)), ws = lerp(concW[0], concW[1], Math.pow(u, 0.5));
    return rrect(0, -side * (a + h), ws / 2, h, Math.min(0.3, h * 0.6), 6);
  });
  P.addJaw(-side, loft(conc, zc), P.mat.beak);
  P.kind = 'tweedLoopStepped'; P.bendR = r[sel] + a; P.side = side; P.mandrel = side; P.sel = sel; P.d = d; return P.build();
}

export const LIBRARY = { rect: rectPlier, bird: birdBeak, loop: loopPlier, cut: cutter, nance: nancePlier, tweed: tweedPlier, weingart: weingartPlier, tweedLoop: tweedLoopPlier, tweedLoopStepped };
