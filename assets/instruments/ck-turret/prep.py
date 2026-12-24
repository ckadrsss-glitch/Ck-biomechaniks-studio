"""CK turret (author STL v1) -> turret.glb with 4 named bodies (handleL, handleR, drum, rod), STL coordinates (mm).
Run: .venv-ck/bin/python -I assets/instruments/ck-turret/prep.py
Bodies are the connected components of the STL; they are named by position (drum axis = STL X)."""
import pathlib, numpy as np, trimesh
D = pathlib.Path(__file__).resolve().parent
m = trimesh.load(D / 'source_CK_WIRE_LAB_TURRET.stl', force='mesh')
parts = m.split(only_watertight=False)
sc = trimesh.Scene()
for p in parts:
    b = p.bounds; c = b.mean(0); ext = b[1] - b[0]
    if ext[0] > 60: name = 'drum'
    elif max(ext[1], ext[2]) < 4: name = 'rod'
    else: name = 'handleL' if c[0] < 0 else 'handleR'
    sc.add_geometry(p, geom_name=name, node_name=name)
    print(name, len(p.faces), np.round(b, 2).tolist())
sc.export(D / 'turret.glb')
