"""Phase 1: quick check of view modes + camera presets at PREVIEW quality (540x960)."""
import sys, json, time
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]
sys.path[:0] = [str(ROOT / "engines/common"), str(ROOT / "engines/dental-anatomy"), str(ROOT / "engines/cinematic-render")]
import numpy as np, trimesh
import ck_anatomy as A, ck_views as V, ck_scene as SC, ck_cameras as CAM

ctx = A.load_ds_context()
fr = CAM.arch_frame(ctx)
print("arch frame up", fr.up.round(3), "fwd", fr.fwd.round(3), "origin", fr.origin.round(2))
parts = V.clinical(ctx)
pts = np.vstack([p["mesh"].vertices for p in parts if p["label"].startswith("tooth")])
shots = sys.argv[1:] or ["full_arch", "frontal_clinical", "lateral_clinical", "three_quarter"]
for name in shots:
    cam = CAM.fit(CAM.preset(name, fr), pts if name != "frontal_clinical" else pts[(pts - fr.origin) @ fr.fwd > -12])
    sc = SC.Scene(f"diag_views_{name}")
    V.add_to_scene(sc, parts)
    r = sc.render(f"outputs/diag/views/{name}.png", quality="preview", **cam.render_kwargs())
    print(name, r["ok"], r["seconds"], cam.report, r["log"][-300:])
