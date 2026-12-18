// Export the film's 3D state at key times as raw mesh buffers JSON (exact meshes of the film: teeth, brackets, tubes, SS segments,
// solved T-loops, bone; ghosts excluded) + camera JSON, for blender/make_blend.py.
// usage: node tools/export_glb.cjs <outDir>
const path = require('path'), fs = require('fs');
const { serve, launch, openFilm, freePort } = require(path.resolve(__dirname, '../../../../legacy/ck-biomechanics-3d/ck-core/tools/lib.cjs'));
const KEYS = [['S01_initial', 2.0], ['S02_uncontrolled', 11.5], ['S04_seated_ligated', 24.0], ['S04_neutral_loops', 27.0], ['S05_activated', 31.0], ['S06_mid_closure', 42.0], ['S07_final', 47.0]];
(async () => {
  const root = path.resolve(__dirname, '../../../..'), film = path.resolve(__dirname, '..'), out = process.argv[2];
  fs.mkdirSync(out, { recursive: true });
  const port = freePort(8400), srv = await serve(port, root), browser = await launch(), p = await openFilm(browser, port, root, film);
  const cams = {};
  for (const [name, t] of KEYS) {
    const r = await p.evaluate(([t]) => {
      const f = CK.film; f.renderTime(t);
      const objs = [], b64 = (ta) => { const b = new Uint8Array(ta.buffer, ta.byteOffset, ta.byteLength); let s = ''; for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode.apply(null, b.subarray(i, i + 32768)); return btoa(s); };
      const hidden = (m) => { for (let o = m; o; o = o.parent) { if (!o.visible || o === f.ghosts) return true; } return false; };
      f.scene.traverse((m) => { if (!m.isMesh || hidden(m)) return; const mat = Array.isArray(m.material) ? m.material[0] : m.material; if (mat && mat.opacity < 0.02) return;
        m.updateWorldMatrix(true, false); const g = m.geometry, pa = g.attributes.position, e = m.matrixWorld.elements;
        const P = new Float32Array(pa.count * 3); for (let i = 0; i < pa.count; i++) { const x = pa.getX(i), y = pa.getY(i), z = pa.getZ(i);
          P[3 * i] = e[0] * x + e[4] * y + e[8] * z + e[12]; P[3 * i + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; P[3 * i + 2] = e[2] * x + e[6] * y + e[10] * z + e[14]; }
        let I = g.index ? Uint32Array.from(g.index.array) : Uint32Array.from({ length: pa.count }, (_, i) => i);
        const dr = g.drawRange; if (dr.count !== Infinity) I = I.slice(dr.start, dr.start + dr.count);
        let nm = m.name; for (let o = m; !nm && o; o = o.parent) nm = o.name;
        objs.push({ name: nm || 'mesh', color: mat && mat.color ? '#' + mat.color.getHexString() : '#cccccc', metal: mat && mat.metalness || 0, rough: mat && mat.roughness != null ? mat.roughness : 0.5, opacity: mat ? mat.opacity : 1, P: b64(P), I: b64(I) }); });
      const C = f.cam; return { objs, cam: { p: C.position.toArray(), q: C.quaternion.toArray(), fov: C.fov } };
    }, [t]);
    fs.writeFileSync(path.join(out, `${name}.json`), JSON.stringify(r.objs)); cams[name] = { t, ...r.cam }; console.log(name, r.objs.length, 'meshes');
  }
  fs.writeFileSync(path.join(out, 'cameras.json'), JSON.stringify(cams, null, 1));
  await browser.close(); srv.close();
})().catch((e) => { console.error(e); process.exit(1); });
