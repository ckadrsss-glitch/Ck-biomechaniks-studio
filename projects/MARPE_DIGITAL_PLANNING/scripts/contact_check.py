"""Appliance <-> scan proximity after registration (Open3D): per part, distance from part vertices to the scan surface.
Detects floating parts (no vertex near the tissue) and gross interpenetration (signed side along the scan normal)."""
import json, numpy as np, open3d as o3d
from pathlib import Path
R = Path(__file__).resolve().parents[1] / 'case_local'; B = R / 'build'; meta = json.load(open(B / 'case.json'))['meta']
def load(fn, m):
    raw = open(B / f'{fn}.bin', 'rb').read(); v = np.frombuffer(raw, '<f4', m['nv'] * 3).reshape(-1, 3).astype(float)
    f = np.frombuffer(raw, '<u4', m['nf'] * 3, m['nv'] * 12).reshape(-1, 3).astype(np.int32); return v, f
v, f = load('maxilla', meta['maxilla'])
scene = o3d.t.geometry.RaycastingScene(); scene.add_triangles(o3d.core.Tensor(v.astype(np.float32)), o3d.core.Tensor(f.astype(np.uint32)))
out = {}
for n in ['frame_a', 'frame_b', 'expander', 'screw_1', 'screw_2', 'screw_3', 'screw_4']:
    pv, _ = load('part_' + n, meta[n]); q = o3d.core.Tensor(pv.astype(np.float32))
    cp = scene.compute_closest_points(q); d = np.linalg.norm(cp['points'].numpy() - pv, axis=1)
    # signed: + = on the oral side of the surface (scan normals point to the mouth), - = beyond the surface
    tri = cp['primitive_ids'].numpy(); a, b, c = v[f[tri, 0]], v[f[tri, 1]], v[f[tri, 2]]; nrm = np.cross(b - a, c - a); nrm /= np.linalg.norm(nrm, axis=1)[:, None] + 1e-12
    sgn = np.sign(((pv - cp['points'].numpy()) * nrm).sum(1))
    out[n] = dict(min_mm=round(float(d.min()), 3), p05_mm=round(float(np.percentile(d, 5)), 3), frac_within_0_5mm=round(float((d < 0.5).mean()), 4),
                  frac_beyond_surface=round(float((sgn < 0).mean()), 4), frac_beyond_more_than_0_3mm=round(float(((sgn < 0) & (d > 0.3)).mean()), 4))
    print(n, out[n])
json.dump(out, open(R / 'registration/contact_check.json', 'w'), indent=1)
