// CK WIRE LAB — procedural fixed-appliance parts for installation scenes: twin bracket (edgewise slot), double buccal
// tube (main + auxiliary), elastomeric ligature. Local frame: origin = centre of the bonding base on the enamel,
// x = mesio-distal (slot / tube axis), y = occluso-gingival (+ gingival), z = bucco-lingual (+ buccal).
// Slot and lumen sizes are nominal inch values (0.018 / 0.022 slot) converted exactly; body proportions are DESIGN.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { loft, rrect } from './pliers.js';
import { INCH } from './wire.js';

const zs = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n);
/** rounded block spanning x0..x1 (loft along x), y0..y1, z0..z1 */
function block(x0, x1, y0, y1, z0, z1, r = 0.12) {
  const X = zs(x0, x1, 1), sec = rrect((y0 + y1) / 2, (z0 + z1) / 2, (y1 - y0) / 2, (z1 - z0) / 2, r, 2);
  const g = loft([sec, sec], X); // loft is along "z" of the helper: map (y,z,x) -> (x,y,z)
  const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = p.getX(i), b = p.getY(i), c = p.getZ(i); p.setXYZ(i, c, a, b); }
  g.computeVertexNormals(); return g;
}

/** Twin edgewise bracket. Returns { mesh group, slotZ (wire-centre z for a wire of half-width b), slot } */
export function twinBracket(mat, { w = 3.4, h = 3.3, slotIn = 0.018, depthIn = 0.028, b = 0.3175 } = {}) {
  const slot = slotIn * INCH, depth = depthIn * INCH, base = 0.32, zb = 0.82, zt = zb + depth;
  const parts = [block(-w / 2, w / 2, -h / 2, h / 2, 0, base, 0.25), block(-w / 2 + 0.25, w / 2 - 0.25, -0.95, 0.95, base - 0.02, zb, 0.1)];
  for (const sx of [-1, 1]) {
    const x0 = sx > 0 ? 0.42 : -w / 2 + 0.18, x1 = sx > 0 ? w / 2 - 0.18 : -0.42;
    parts.push(block(x0, x1, slot / 2, h / 2 - 0.1, base - 0.02, zt + 0.06, 0.12));   // gingival tie wing
    parts.push(block(x0, x1, -h / 2 + 0.1, -slot / 2, base - 0.02, zt + 0.06, 0.12)); // occlusal tie wing
  }
  const m = new THREE.Mesh(mergeGeometries(parts), mat); m.castShadow = m.receiveShadow = true;
  return { mesh: m, slotZ: zb + b, slot, depth, top: zt + 0.06, h, w };
}

/** Double buccal tube: main tube at y = 0, auxiliary tube at y = +aux (gingival). Hollow lumens. */
export function doubleTube(mat, { len = 4.0, aux = 2.0, main = [0.022, 0.028], auxL = [0.018, 0.025], b = 0.3175, lumenMat } = {}) {
  const g = new THREE.Group(), base = 0.32, wall = 0.18, parts = [];
  parts.push(block(-len / 2 - 0.2, len / 2 + 0.2, -1.3, aux + 1.3, 0, base, 0.25));
  const zc = 0.82 + b;                                   // same wire-centre depth as the brackets
  for (const [yc, [ly, lz]] of [[0, main], [aux, auxL]]) {
    const hy = ly * INCH / 2 + 0.01, hz = lz * INCH / 2 + 0.01;
    parts.push(block(-len / 2, len / 2, yc + hy, yc + hy + wall, zc - hz - wall, zc + hz + wall, 0.08));
    parts.push(block(-len / 2, len / 2, yc - hy - wall, yc - hy, zc - hz - wall, zc + hz + wall, 0.08));
    parts.push(block(-len / 2, len / 2, yc - hy, yc + hy, zc + hz, zc + hz + wall, 0.04));
    parts.push(block(-len / 2, len / 2, yc - hy, yc + hy, zc - hz - wall, zc - hz, 0.04));
  }
  parts.push(block(-len / 2, len / 2, -0.6, aux + 0.6, base - 0.02, zc - 0.5, 0.1));   // web between base and tubes
  const m = new THREE.Mesh(mergeGeometries(parts), mat); m.castShadow = m.receiveShadow = true; g.add(m);
  return { group: g, wireZ: zc, len, aux };
}

/** Elastomeric ligature around the four tie wings of a twin bracket. */
export function ligature(br, mat) {
  const t = new THREE.Mesh(new THREE.TorusGeometry(1.0, 0.2, 14, 48), mat);
  t.scale.set(br.w * 0.5, br.h * 0.48, 1); t.position.z = br.top - 0.25; return t;
}
