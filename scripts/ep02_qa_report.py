"""EP02: CK geometry report for the core preflight (anatomy / appliances gates), written into the film folder.
Every check comes from scripts/ep02_geometry.py (geometry_report.json) and scripts/ep02_lab_xf.py (lab_xf.json),
method "computed"; the evidence file holds the computed values next to the report.
    .venv-ck/bin/python -B scripts/ep02_qa_report.py"""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]; A = ROOT / "outputs/ep02/assets"
FILM = ROOT / "projects/aligner-science/2026-12-05-ep02-attachment-mechanics"; Q = FILM / "docs/qa"; Q.mkdir(parents=True, exist_ok=True)
g = json.loads((A / "geometry_report.json").read_text()); x = json.loads((A / "lab_xf.json").read_text())
geo = json.loads((A / "geometry.json").read_text())
ev = {"source": "scripts/ep02_geometry.py + scripts/ep02_lab_xf.py", "geometry_checks": g["checks"],
      "lab_planned_transforms": {k: {kk: v[kk] for kk in ("angle_deg", "translation", "rms_mm")} for k, v in x.items() if not k.startswith("_")},
      "arch_aligner_fit": geo["arch"]["aligner_fit"], "arch_scenario": geo["arch"]["scenario"],
      "statics": {k: {"contact": v.get("contact"), "statics": v.get("statics")} for k, v in geo["lab"].items() if isinstance(v, dict) and v.get("contact")}}
(Q / "geometry_evidence.json").write_text(json.dumps(ev, ensure_ascii=False, indent=1))
checks = [{"name": c["name"], "pass": c["pass"] is True, "method": "computed", "evidence": "geometry_evidence.json"} for c in g["checks"]]
checks.append({"name": "S05: planned rotation of 13 has the sign of the contact moment about the long axis",
               "pass": x["_checks"]["rot13_rotation_sign_matches_moment"], "method": "computed", "evidence": "geometry_evidence.json"})
checks.append({"name": "lab planned poses are rigid (rms < 1e-4 mm)", "pass": all(v["rms_mm"] < 1e-4 for k, v in x.items() if not k.startswith("_")),
               "method": "computed", "evidence": "geometry_evidence.json"})
rep = {"film": FILM.name, "tool": "scripts/ep02_qa_report.py", "appliances": ["aligner", "attachment"], "checks": checks,
       "pass": all(c["pass"] for c in checks), "level": "ILLUSTRATIVE geometry; STATICS directions per unit force; no FEM"}
(Q / "geometry_report.json").write_text(json.dumps(rep, ensure_ascii=False, indent=1))
print("pass", rep["pass"], len(checks), "checks")
