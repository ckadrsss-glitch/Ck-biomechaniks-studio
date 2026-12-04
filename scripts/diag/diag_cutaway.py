import sys
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]
sys.path[:0] = [str(ROOT / "engines/common"), str(ROOT / "engines/dental-anatomy"), str(ROOT / "engines/cinematic-render")]
import numpy as np
import ck_anatomy as A, ck_views as V, ck_scene as SC, ck_cameras as CAM
ctx = A.load_ds_context(); fr = CAM.arch_frame(ctx)
parts, info = V.cutaway(11)
pts = np.vstack([p["mesh"].vertices for p in parts])
c0 = CAM.preset("anatomical_cutaway", fr, lens_mm=85); c0.up = np.array(info["tooth_axis"])
cam = CAM.fit(c0, pts)
sc = SC.Scene("diag_cutaway"); V.add_to_scene(sc, parts)
q = sys.argv[1] if len(sys.argv) > 1 else "preview"
r = sc.render(f"outputs/diag/cutaway_{q}.png", quality=q, **cam.render_kwargs())
print(r["ok"], r["seconds"], cam.report, r["log"][-400:])
