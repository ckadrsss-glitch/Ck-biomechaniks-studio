"""Biomechanical check of the ACTUAL film timeline, every frame (30 fps): clearances, continuity, return to start, simultaneous rotation + translation.
    .venv-ck/bin/python tools/validate_timeline.py     -> outputs/gnath01/timeline_check.json ; exit code 1 if a check fails
Limits are engineering tolerances of this model, not clinical norms."""
import json, subprocess, sys
from pathlib import Path
import numpy as np
H = Path(__file__).resolve().parent; O = H.parents[3] / "outputs/gnath01"; sys.path.insert(0, str(H)); import vox
js = f"import('{H.parent / 'src/motion.js'}').then(m=>{{const r=[];for(let i=0;i<m.DURATION*m.FPS;i++)r.push(m.U(i/m.FPS));const q=[];for(let i=0;i<=225;i++)q.push(m.curve([[0,0],[0.4,0],[3.7,1],[4.2,1],[7.1,0],[7.5,0]],i/30));console.log(JSON.stringify([r,q]))}})"
U, UT = [np.array(x) for x in json.loads(subprocess.run(["node", "--input-type=module", "-e", js], capture_output=True, text=True, check=True).stdout)]
J, F, S = (np.load(O / f"{n}.npz") for n in ("joint", "soft", "scene")); T, M, lo, h = J["T"].astype("f4"), J["M"].astype("f4"), J["lo"], float(J["h"]); ORG = F["ORG"]; NU = len(J["uu"])
sd = lambda D, p: vox.sample(D, lo, h, p.reshape(-1, 3) + ORG)
def at(k, u): f = u * (NU - 1); i = min(NU - 2, int(f)); a = f - i; return k[i] * (1 - a) + k[i + 1] * a
def pose(u): return at(J["ALPHA"], u), at(J["DY"], u), at(J["DZ"], u)
def fwd(p, u): al, dy, dz = pose(u); c, s = np.cos(al), np.sin(al); return np.c_[p[:, 0], p[:, 1] * c - p[:, 2] * s + dy, p[:, 1] * s + p[:, 2] * c + dz]
def inv(p, u): al, dy, dz = pose(u); c, s = np.cos(al), np.sin(al); y, z = p[:, 1] - dy, p[:, 2] - dz; return np.c_[p[:, 0], y * c + z * s, -y * s + z * c]
jm = S["jm|v"].astype(float); jm = jm[(jm[:, 1] > -14) & (np.abs(jm[:, 0]) < 11)]
soft = {k: F[k] for k in F.files if "|" not in k and k != "ORG"}; uq = np.unique(np.round(np.r_[U, UT], 6)); C = {}
for u in uq:
    d = at(soft["Articular_disc"], u); C[u] = [sd(T, d).min(), sd(M, inv(d, u)).min(), sd(T, fwd(jm, u)).min(), min(min(sd(T, at(soft[k], u)).min(), sd(M, inv(at(soft[k], u), u)).min()) for k in ("Joint_capsule", "Retrodiscal_tissue", "Temporomandibular_ligament", "Anterior_disc_attachment", "Discal_attachment_medial", "Discal_attachment_lateral"))]
c = np.array([C[u] for u in np.round(U, 6)]); ct = np.array([C[u] for u in np.round(UT, 6)])
P = np.array([pose(u) for u in U]); du = np.abs(np.diff(U)); d2 = np.abs(np.diff(U, 2)); step = max(np.linalg.norm(at(soft["Articular_disc"], a) - at(soft["Articular_disc"], b), axis=1).max() for a, b in zip(U[1:], U[:-1]) if abs(a - b) > .015)
# simultaneous rotation and translation: both rates > 0 in every tabulated opening interval, and the instantaneous axis moves
al, tr = J["ALPHA"], J["tr"]; Rz = np.diff(al) / np.diff(J["uu"]); Tz = np.diff(tr) / np.diff(J["uu"]); icr = np.c_[J["DY"], J["DZ"]]; ax = []
for i in range(NU - 1):                             # finite centre of rotation of each interval, sagittal plane
    a = al[i + 1] - al[i]; R = np.array([[np.cos(a), -np.sin(a)], [np.sin(a), np.cos(a)]]); t = icr[i + 1] - R @ icr[i]; ax.append(np.linalg.solve(np.eye(2) - R, t))
ax = np.array(ax); early = np.interp(5, J["op"], tr) / 5; closed = U < 1e-6; sm = np.array([at(J["ALPHA"], u) for u in U])
R = dict(frames=len(U), unique_u=len(uq), min_disc_temporal_mm=c[:, 0].min(), min_disc_condyle_mm=c[:, 1].min(), min_condyle_temporal_mm=c[:, 2].min(), min_other_soft_vs_bone_mm=c[:, 3].min(), test_clip_min_mm=ct.min(0).tolist(), max_du_per_frame=du.max(), max_change_of_du=d2.max(), max_disc_step_per_frame_mm=float(step), max_opening_mm=float(np.interp(U.max(), J["uu"], J["op"])), max_translation_mm=float(np.interp(U.max(), J["uu"], tr)), max_rotation_deg=float(np.degrees(sm.max())), pose_at_closed_max=float(np.abs(P[closed]).max()), first_last_u=[U[0], U[-1]], closed_frames=int(closed.sum()), rotation_rate_min=float(Rz.min()), translation_rate_min=float(Tz.min()), slope_first_5mm=float(early), axis_travel_mm=float(np.linalg.norm(ax.max(0) - ax.min(0))), teeth_min_sdf_mm=min(json.load(open(O / "motion_check.json"))["teeth_sdf"]))
OK = {"disc does not enter bone": min(R["min_disc_temporal_mm"], R["min_disc_condyle_mm"]) > 0, "condyle does not touch temporal bone": R["min_condyle_temporal_mm"] > 0, "other soft tissue within 0.1 mm of bone surface": R["min_other_soft_vs_bone_mm"] > -.1, "teeth do not collide": R["teeth_min_sdf_mm"] > 0, "no jump: opening step per frame < 0.05": R["max_du_per_frame"] < .05, "no jerk: change of step per frame < 0.01": R["max_change_of_du"] < .01, "start pose restored exactly": R["pose_at_closed_max"] == 0 and max(R["first_last_u"]) < .01, "rotation and translation both present in every interval": min(Rz.min(), Tz.min()) > 0, "rotation axis is not fixed": R["axis_travel_mm"] > 1, "early slope inside Jasz 95% CI 0.3023-0.3065": .3023 <= early <= .3065}
R["checks"] = {k: bool(v) for k, v in OK.items()}; json.dump(R, open(O / "timeline_check.json", "w"), indent=1, default=float)
for k, v in R.items(): print(k, v if k != "checks" else "")
for k, v in OK.items(): print("PASS" if v else "FAIL", k)
sys.exit(not all(OK.values()))
