// CK WIRE LAB — studio light for polished metal: a dark graphite-blue sphere with softbox strips (key from above,
// cool contour strips on both sides, faint warm floor bounce), prefiltered with PMREM. Metal reads through its
// reflections, so contour lighting is done here rather than with many punctual lights. Same rig for every episode.
import * as THREE from 'three';

export function studioEnv(renderer, { key = 4.0, rim = 3.2, floor = 0.8, base = '#3e4654' } = {}) {
  const S = new THREE.Scene();
  S.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), new THREE.MeshBasicMaterial({ color: base, side: THREE.BackSide })));
  const box = (w, h, color, k, pos, look) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), side: THREE.DoubleSide }));
    m.position.set(...pos); m.lookAt(...look); S.add(m);
  };
  box(60, 26, '#ffffff', key, [0, 38, 12], [0, 0, 0]);            // overhead softbox
  box(10, 60, '#cfe0ff', rim, [-36, 6, -14], [0, 0, 0]);           // left contour strip (behind)
  box(10, 60, '#dbe8ff', rim * 0.85, [36, 10, -10], [0, 0, 0]);    // right contour strip
  box(40, 16, '#ffffff', key * 0.5, [8, 6, 40], [0, 0, 0]);       // soft front fill
  box(40, 10, '#ffe7cc', floor, [0, -38, 0], [0, 0, 0]);          // warm floor bounce
  const pm = new THREE.PMREMGenerator(renderer); const tex = pm.fromScene(S, 0.02).texture; pm.dispose(); return tex;
}
