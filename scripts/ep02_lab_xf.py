"""EP02: rigid transform actual tooth -> planned tooth (ghost) for each lab case, from the exported GLBs (same vertex
order). The film animates the planned shell from the actual position (passive) to the planned one (activated) with
it. Also checks that the planned rotation of 13 has the sign of the contact moment about the long axis.
Writes outputs/ep02/assets/lab_xf.json."""
import json, sys
from pathlib import Path
import numpy as np, trimesh

ROOT = Path(__file__).resolve().parents[1]; A = ROOT / "outputs/ep02/assets"
geo = json.loads((A / "geometry.json").read_text())
out, ok = {}, True
for name, case in geo["lab"].items():
    if not isinstance(case, dict):
        continue
    s = trimesh.load(A / f"lab_{name}.glb")
    t, g = s.geometry["tooth"].vertices, s.geometry["ghost"].vertices
    if len(t) != len(g):
        print(name, "vertex count differs"); ok = False; continue
    ct, cg = t.mean(0), g.mean(0)
    U, _, Vt = np.linalg.svd((t - ct).T @ (g - cg)); d = np.sign(np.linalg.det(Vt.T @ U.T))
    R = Vt.T @ np.diag([1, 1, d]) @ U.T; tr = cg - R @ ct
    rms = float(np.sqrt(((t @ R.T + tr - g) ** 2).sum(1).mean()))
    M = np.eye(4); M[:3, :3] = R; M[:3, 3] = tr
    ang = float(np.degrees(np.arccos(np.clip((np.trace(R) - 1) / 2, -1, 1))))
    axis = np.array([R[2, 1] - R[1, 2], R[0, 2] - R[2, 0], R[1, 0] - R[0, 1]])
    out[name] = {"matrix_row_major": np.round(M, 6).tolist(), "angle_deg": round(ang, 3),
                 "translation": np.round(tr, 4).tolist(), "rms_mm": round(rms, 5)}
    if ang > 0.5:
        out[name]["axis"] = np.round(axis / np.linalg.norm(axis), 4).tolist()
    print(name, out[name]["angle_deg"], out[name]["translation"], "rms", rms)
r = out["rot13"]; My = geo["lab"]["rot13"]["statics"]["moment_about_long_axis_y"]
same = np.sign(r["axis"][1]) == np.sign(My)
print("rot13 planned rotation axis.y", r["axis"][1], "moment My", My, "same sign:", same)
out["_checks"] = {"rot13_rotation_sign_matches_moment": bool(same)}
(A / "lab_xf.json").write_text(json.dumps(out, indent=1))
sys.exit(0 if ok and same else 1)
