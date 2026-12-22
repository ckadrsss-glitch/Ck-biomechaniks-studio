"""TMJ LAB EP01 - geometry report for the preflight (docs/qa/geometry_report.json) from the computed checks.   .venv-ck/bin/python tools/qa_report.py"""
import json, shutil
from pathlib import Path
import numpy as np
F = Path(__file__).resolve().parents[1]; O = F.parents[2] / "outputs/tmj01"; Q = F / "docs/qa"
r = np.load(O / "joint.npz")["REP"]; s = json.load(open(O / "splint_report.json")); p = json.load(open(O / "splint_path.json"))
j = {"poses": len(r), "u_range": [0, 1], "k_range": [0, 1], "min_mm": {"disc_temporal": round(float(r[:, 2:4].min()), 3), "disc_condyle": round(float(r[:, 4].min()), 3), "condyle_temporal": round(float(r[:, 5].min()), 3)}}
(Q / "joint_clearance.json").write_text(json.dumps(j, indent=1) + "\n"); (Q / "splint_clearance.json").write_text(json.dumps({"splint": s, "on_screen_path": p}, indent=1) + "\n")
TOL = -.05          # mm: voxel pitch 0.25 (joint) / 0.2 (splint)
C = [("joint: no intersection disc / condyle / temporal bone over 297 poses", min(j["min_mm"].values()) > TOL, "joint_clearance.json"),
     ("splint: 14 upper teeth covered, no tooth penetration seated and on the insertion path beyond the grid tolerance", s["teeth_covered"] == 14 and s["max_tooth_penetration_insertion_mm"] < -TOL, "splint_clearance.json"),
     ("splint: no intersection with upper teeth, lower teeth, mandible in every frame it is on screen", min(v["min_mm"] for k, v in p.items() if k != "frames") > TOL, "splint_clearance.json")]
d = {"pass": all(bool(c[1]) for c in C), "appliances": ["splint"], "tolerance_mm": TOL, "checks": [{"name": n, "pass": bool(ok), "method": "computed", "evidence": e} for n, ok, e in C]}
(Q / "geometry_report.json").write_text(json.dumps(d, indent=1, ensure_ascii=False) + "\n"); print(json.dumps(d["checks"], indent=1), j["min_mm"])
