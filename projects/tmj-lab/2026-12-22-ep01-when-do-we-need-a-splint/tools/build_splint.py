"""TMJ LAB EP01 - full-coverage hard stabilisation splint on the upper arch (atlas teeth), ILLUSTRATIVE geometry (not a device design).

Occlusal frame: plane through the upper cusp tips. Solid = footprint of the crowns + 1.6 mm wall, flat occlusal surface 1.6 mm below the
lowest cusp, wall height up to 4.2 mm above the plane; cavity = everything apical of the first tooth voxel in each column (+0.08 mm), i.e. a
path of insertion without undercuts -> it can be seated without cutting through a tooth. Flat surface only: no guidance, no contact marks.
"""
import json, sys
from pathlib import Path
import numpy as np
from scipy import ndimage as nd
sys.path.insert(0, str(Path(__file__).parent)); import vox
O = Path(__file__).resolve().parents[4] / "outputs/tmj01"; d = np.load(O / "atlas.npz")
U = [k for k in d.files if k.startswith("upper|") and k.count("|") == 1]; L = [k for k in d.files if k.startswith("lower|") and k.count("|") == 1]
tips = np.array([d[k][d[k][:, 1].argmin()] for k in U])
A = np.c_[tips[:, 0] * 0 + 1, tips[:, 2]]; c, s = np.linalg.lstsq(A, tips[:, 1], rcond=None)[0]; ang = np.arctan(s)   # y = c + s z
ca, sa = np.cos(ang), np.sin(ang); org = np.array([0, c + s * 70, 70.0])
R = np.array([[1, 0, 0], [0, ca, -sa], [0, sa, ca]])          # rows: x, occlusal normal (apical), anterior in plane
F = lambda p: (np.asarray(p) - org) @ R.T; Fi = lambda q: np.asarray(q) @ R + org
print("occlusal cant deg", np.degrees(ang).round(1), "tip heights", F(tips)[:, 1].round(2))
h = .2; lo = np.array([-36., -6., -32.]); hi = np.array([36., 9., 30.])
occ = vox.solid([(F(d[k]), d[k + "|t"]) for k in U], lo, hi, h); y = lo[1] + h * np.arange(occ.shape[1])
low = F(tips)[:, 1].min(); bot, top = low - 1.6, 3.2
crown = occ & (y[None, :, None] < top + .6); foot = crown.any(1)
f2 = nd.distance_transform_edt(~nd.binary_closing(np.pad(foot, 12), iterations=10)[12:-12, 12:-12]) * h
sol = (f2[:, None, :] < 1.6 + 0.9 * np.clip((0 - y) / 3, 0, .6)[None, :, None]) & (y > bot)[None, :, None] & (y < top)[None, :, None]
D = np.maximum.reduce([np.broadcast_to(f2[:, None, :] - 1.6, sol.shape).astype("f4"), np.broadcast_to((bot - y)[None, :, None], sol.shape).astype("f4"), np.broadcast_to((y - top)[None, :, None], sol.shape).astype("f4")])
D = nd.gaussian_filter(D, 3.0)                                 # rounded edges
cav = np.maximum.accumulate(occ, axis=1); Dc = vox.sdf(cav, h, .15) - .08
S = vox.iso(np.maximum(D, -Dc), lo, h, smooth=12); parts = S.split(only_watertight=False) if False else None
import pyvista as pv
m = vox.pd(S.vertices, S.faces).connectivity("largest").extract_surface(algorithm=None).triangulate(); m = m.decimate(.6)
v, f = np.asarray(m.points), m.faces.reshape(-1, 4)[:, 1:]
rep = {"pitch_mm": h, "bottom_below_lowest_cusp_mm": 1.6, "wall_mm": 1.6, "teeth_covered": len(U)}
q = np.concatenate([F(d[k]) for k in U]); DS = np.maximum(D, -Dc); w = vox.sample(DS, lo, h, q[(q > lo).all(1) & (q < hi).all(1)]); rep["max_tooth_penetration_seated_mm"] = float(max(0, -w.min()))
pen = 0
for off in np.arange(0, 12, .5):                                 # insertion path: splint below by off -> teeth relatively above
    qq = q + [0, off, 0]; ok = (qq > lo).all(1) & (qq < hi).all(1)
    if ok.any(): pen = max(pen, -float(vox.sample(DS, lo, h, qq[ok]).min()))
rep["max_tooth_penetration_insertion_mm"] = max(0, pen)
np.savez(O / "splint.npz", v=Fi(v), f=f, R=R, org=org, D=DS.astype("f2"), lo=lo, h=h); (O / "splint_report.json").write_text(json.dumps(rep, indent=1)); print(rep, len(v), len(f))
