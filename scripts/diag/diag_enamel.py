"""Phase 1 diagnosis: dark enamel specks on dental-scope teeth.
Same scene, camera, light, samples; only the variable under test changes. Output: outputs/diag/enamel/*.png"""
import sys
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]
sys.path[:0] = [str(ROOT / "engines/common"), str(ROOT / "engines/dental-anatomy"), str(ROOT / "engines/cinematic-render")]
import numpy as np
import ck_anatomy as A
import ck_scene as SC

ctx = A.load_ds_context()
keys = ["tooth-12", "tooth-11", "tooth-21", "tooth-22"]
c = (ctx["tooth-11"].centroid + ctx["tooth-21"].centroid) / 2
variants = {
    "1_raw": dict(clean=False, mat="natural_enamel"),
    "2_clean": dict(clean=True, mat="natural_enamel"),
}
only = sys.argv[1:] or list(variants)
for name in only:
    v = variants[name]
    sc = SC.Scene(f"diag_enamel_{name}")
    for k in keys:
        sc.add(ctx[k], v["mat"], clean=v["clean"])
    r = sc.render(f"outputs/diag/enamel/{name}.png", camera_loc=c + [0, -4, 60], target=c + [0, -4, 0], lens_mm=100,
                  resolution=(540, 960), samples=64)
    print(name, r["ok"], r["seconds"])
