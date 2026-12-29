"""Export the teeth/gingiva needed by EP01 to one npz per region (tooth-local display frame: X = Y x Z, Y apical, Z buccal,
origin = enamel surface point under the bracket/tube). Uses the studio anatomy engine; source files stay untouched.
  .venv-ck/bin/python tools/export_anatomy.py"""
import sys
from pathlib import Path
import numpy as np, trimesh
ROOT = Path(__file__).resolve().parents[4]; HERE = Path(__file__).resolve().parents[1]
for d in ('dental-anatomy', 'common'): sys.path.insert(0, str(ROOT/'engines'/d))
import ck_anatomy as A, ck_views as V  # noqa: E402

REG = {'molar': (17, [14, 15, 16, 17], .42), 'incisor': (11, [13, 12, 11, 21, 22, 23], .42)}


def height(m, M, g):
    """Buccal surface height z(x, y) of mesh m on grid g x g in frame M (triangle rasterisation, no ray library)."""
    T = trimesh.transform_points(m.vertices, np.linalg.inv(M))[m.faces]; H = np.full((len(g), len(g)), -9.)
    T = T[(T[..., 0].max(1) > g[0]) & (T[..., 0].min(1) < g[-1]) & (T[..., 1].max(1) > g[0]) & (T[..., 1].min(1) < g[-1])]
    for a, b, c in T:
        d = (b[0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(b[1]-a[1])
        if abs(d) < 1e-9: continue
        i = np.where((g >= min(a[0], b[0], c[0])) & (g <= max(a[0], b[0], c[0])))[0]; j = np.where((g >= min(a[1], b[1], c[1])) & (g <= max(a[1], b[1], c[1])))[0]
        if not len(i) or not len(j): continue
        X, Y = np.meshgrid(g[i], g[j], indexing='ij')
        u = ((X-a[0])*(c[1]-a[1])-(c[0]-a[0])*(Y-a[1]))/d; v = ((b[0]-a[0])*(Y-a[1])-(X-a[0])*(b[1]-a[1]))/d
        z = np.where((u >= -1e-6) & (v >= -1e-6) & (u+v <= 1+1e-6), a[2]+u*(b[2]-a[2])+v*(c[2]-a[2]), -9); ix = np.ix_(i, j); H[ix] = np.maximum(H[ix], z)
    return H


def main():
    ctx = A.load_ds_context(); teeth = A.load_ds_dentition([14, 15, 16, 17, 13, 12, 11, 21, 22, 23], ctx=ctx)
    for name, (ref, L, frac) in REG.items():
        parts = V.clinical(ctx, arches=('upper',)) if 'arches' in V.clinical.__code__.co_varnames else V.clinical(ctx)
        parts = parts[0] if isinstance(parts, tuple) else parts
        fr = {}
        for f in L:
            t = teeth[f]; Y = t.rest[:3, 1]; Z = t.rest[:3, 2]; X = np.cross(Y, Z); m = ctx[f'tooth-{f}']
            cej = t.cej_y_mm; o = t.rest[:3, 3]+Y*cej*frac
            M0 = np.eye(4); M0[:3, :3] = np.c_[X, Y, Z]; M0[:3, 3] = o; p = o+Z*height(m, M0, np.array([-.3, 0., .3]))[1, 1]
            # display frame: Z = local enamel normal (averaged), Y as close to the long axis as possible
            near = m.vertices[(np.linalg.norm(m.vertices-p, axis=1) < 1.8)]
            _, _, vt = np.linalg.svd(near-near.mean(0)); n = vt[2]*np.sign(vt[2]@Z)
            y = Y-n*(Y@n); y /= np.linalg.norm(y); M = np.eye(4); M[:3, :3] = np.c_[np.cross(y, n), y, n]; M[:3, 3] = p; fr[f] = M
        inv = np.linalg.inv(fr[ref]); out = {}
        print(name, 'CEJ', {f: round(teeth[f].cej_y_mm, 1) for f in L})
        for p in parts:
            lab = p['label'] if 'label' in p else p.get('name'); m = p['mesh'].copy(); m.apply_transform(inv)
            c = m.bounds
            if 'gingiva' in lab:
                keep = np.linalg.norm((m.triangles_center-[0, 4, -6])*[1, 1, 1], axis=1) < (34 if name == 'incisor' else 40); m.update_faces(keep); m.remove_unreferenced_vertices()
            elif np.linalg.norm(m.centroid-[0, 0, -4]) > 34: continue
            key = lab.replace(' ', '_'); out['V_'+key] = m.vertices.astype('f4'); out['F_'+key] = m.faces.astype('i4'); print('  ', lab, len(m.faces), p.get('material'))
        for f in L:
            M = inv@fr[f]; out[f'M_{f}'] = M
            out[f'H_{f}'] = height(ctx[f'tooth-{f}'], fr[f], np.linspace(-2.6, 2.6, 53))
        np.savez_compressed(HERE/'assets'/f'anatomy_{name}.npz', **out)


main()
