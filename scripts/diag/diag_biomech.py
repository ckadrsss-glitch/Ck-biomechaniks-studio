"""Phase 1: BIOMECHANICAL view check — upper anterior teeth, PDL on 11, transparent bone + gingiva (PREVIEW)."""
import sys
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]
sys.path[:0] = [str(ROOT / "engines/common"), str(ROOT / "engines/dental-anatomy"), str(ROOT / "engines/cinematic-render")]
import numpy as np
import ck_anatomy as A, ck_views as V, ck_scene as SC, ck_cameras as CAM

q = sys.argv[1] if len(sys.argv) > 1 else "preview"
ctx = A.load_ds_context(); fr = CAM.arch_frame(ctx)
teeth = ["13", "12", "11", "21", "22", "23"]
parts, info = V.biomechanical(ctx, teeth=teeth, pdl_for=("11",))
pts = np.vstack([ctx[f"tooth-{t}"].vertices for t in teeth])
cam = CAM.fit(CAM.preset("three_quarter", fr), pts, box=CAM.SAFE_BOX_NO_TEXT)
sc = SC.Scene("diag_biomech"); V.add_to_scene(sc, parts)
r = sc.render(f"outputs/diag/biomech_{q}.png", quality=q, **cam.render_kwargs())
print(r["ok"], r["seconds"], cam.report, r["log"][-300:] if not r["ok"] else "")
