"""Functional test of TMJ_MASTER.blend: rig vs tables, left/right symmetry, rigid mandible, exact return on closing.   .venv-blender/bin/python tools/check_blend.py"""
from pathlib import Path
import json, bpy, numpy as np
O = Path(__file__).resolve().parents[4] / "outputs/gnath01"; bpy.ops.wm.open_mainfile(filepath=str(O / "TMJ_MASTER.blend")); F = np.load(O / "soft.npz"); S = np.load(O / "scene.npz"); J = np.load(O / "joint.npz"); D = bpy.data.objects; sc = bpy.context.scene
ctrl = D["CTRL_MANDIBLE"]; ctrl.animation_data_clear(); W = lambda p: np.c_[p[:, 0], -p[:, 2], p[:, 1]] * .1
def ev(n): o = D[n].evaluated_get(bpy.context.evaluated_depsgraph_get()); m = o.to_mesh(); v = np.zeros(len(m.vertices) * 3, "f"); m.vertices.foreach_get("co", v); v = v.reshape(-1, 3); M = np.array(o.matrix_world); o.to_mesh_clear(); return v @ M[:3, :3].T + M[:3, 3]
def setu(u): ctrl["opening"] = float(u); ctrl.update_tag(); bpy.context.view_layer.update()
names = [n for n in ("Mandible", "Teeth_lower", "Articular_disc_L", "Articular_disc_R", "Retrodiscal_tissue_L", "Joint_capsule_L", "Condyle_and_neck_smooth_L", "Condyle_and_neck_smooth_R", "Masseter_L", "Lateral_pterygoid_inferior_head_L")]; R = {}; setu(0); start = {n: ev(n) for n in names}
base = S["mandible|v"].astype(float); idx = np.random.default_rng(1).integers(0, len(base), 400)
for a in (0, 8, 16, 24, 32):
    setu(J["uu"][a]); c, s = np.cos(J["ALPHA"][a]), np.sin(J["ALPHA"][a]); ex = W(np.c_[base[:, 0], base[:, 1] * c - base[:, 2] * s + J["DY"][a], base[:, 1] * s + base[:, 2] * c + J["DZ"][a]]); m = ev("Mandible"); dl, dr = ev("Articular_disc_L"), ev("Articular_disc_R"); cl, cr = ev("Condyle_and_neck_smooth_L"), ev("Condyle_and_neck_smooth_R"); mir = lambda p: p * [-1, 1, 1] + [-9, 0, 0]
    e0 = np.linalg.norm(start["Mandible"][idx] - start["Mandible"][idx[::-1]], axis=1); e1 = np.linalg.norm(m[idx] - m[idx[::-1]], axis=1)
    R[f"u={J['uu'][a]:.2f}"] = dict(mandible_vs_table_mm=float(np.abs(m - ex).max() * 10), disc_vs_table_mm=float(np.abs(dl - W(F["Articular_disc"][a])).max() * 10), left_right_disc_mm=float(np.abs(mir(dl) - dr).max() * 10), left_right_condyle_mm=float(np.abs(mir(cl) - cr).max() * 10), mandible_rigidity_mm=float(np.abs(e1 - e0).max() * 10))
setu(0); R["return_to_start_mm"] = {n: float(np.abs(ev(n) - start[n]).max() * 10) for n in names}; json.dump(R, open(O / "blend_check.json", "w"), indent=1)
for k, v in R.items(): print(k, {a: round(b, 4) for a, b in v.items()})
print("objects:", ", ".join(sorted(o.name for o in D if o.type == "MESH" and not o.name.endswith("_R"))))
