"""Technical audit of the two clinical STL files (trimesh). Writes case_local/audit/audit.json."""
import json, sys, numpy as np, trimesh
from pathlib import Path
R = Path(__file__).resolve().parents[1] / 'case_local'
out = R / 'audit'; out.mkdir(exist_ok=True)
rep = {}
for name in ['maxilla_pre', 'marpe_project']:
    m = trimesh.load(R / 'input' / f'{name}.stl', process=False)
    mp = m.copy(); mp.merge_vertices()
    comps = mp.split(only_watertight=False, repair=False)
    comps = sorted(comps, key=lambda c: -len(c.faces))
    rep[name] = dict(faces=int(len(m.faces)), verts_merged=int(len(mp.vertices)), bounds=mp.bounds.round(3).tolist(),
        extents=mp.extents.round(3).tolist(), watertight=bool(mp.is_watertight), n_components=len(comps),
        components=[dict(i=i, faces=int(len(c.faces)), watertight=bool(c.is_watertight), extents=c.extents.round(2).tolist(),
                         centroid=c.centroid.round(2).tolist(), volume=float(round(c.volume, 2)) if c.is_watertight else None,
                         pca=(lambda e: [round(float(x), 2) for x in e])(np.sqrt(np.linalg.eigvalsh(np.cov((c.vertices - c.vertices.mean(0)).T)))[::-1]))
                    for i, c in enumerate(comps[:40])])
    if name == 'marpe_project':
        for i, c in enumerate(comps): c.export(out / f'comp_{i:02d}.stl')
    print(name, json.dumps({k: v for k, v in rep[name].items() if k != 'components'}))
    for c in rep[name]['components'][:15]: print('  ', c)
json.dump(rep, open(out / 'audit.json', 'w'), indent=1)
