"""Phase 1 §4: aligner material A/B/C — identical geometry, camera and light (graphite_master)."""
import sys, json, time, pickle
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]
sys.path[:0] = [str(ROOT / f"engines/{e}") for e in ("common", "dental-anatomy", "aligner", "cinematic-render")]
import numpy as np, trimesh
import logging; logging.getLogger("trimesh").setLevel(logging.ERROR)
import ck_anatomy as A, ck_views as V, ck_scene as SC, ck_cameras as CAM, ck_aligner as AL

q = sys.argv[1] if len(sys.argv) > 1 else "preview"
light = sys.argv[2] if len(sys.argv) > 2 else "graphite_master"
cache = ROOT / "outputs/diag/aligner_anterior.ply"
ctx = A.load_ds_context(); fr = CAM.arch_frame(ctx)
teeth = [13, 12, 11, 21, 22, 23]
if not cache.exists():
    d = A.load_ds_dentition(teeth, ctx)
    t0 = time.time()
    shell, info, _ = AL.build_aligner(d, (), AL.AlignerParams(pitch_mm=0.12))
    shell.export(cache); print("aligner", round(time.time() - t0, 1), "s", json.dumps(info)[:300])
shell = trimesh.load(cache, process=False)
parts = [p for p in V.clinical(ctx, arches=("upper",))]
pts = np.vstack([p["mesh"].vertices for p in parts if p["label"] in {f"tooth {t}" for t in teeth}])
cam = CAM.fit(CAM.preset("three_quarter", fr), pts, box=CAM.SAFE_BOX)
for v in sys.argv[3:] or ["A", "B", "C"]:
    sc = SC.Scene(f"aligner_{v}"); V.add_to_scene(sc, parts)
    sc.add(shell, f"aligner_{v}", smooth=True)
    r = sc.render(f"outputs/diag/aligner/{v}_{light}_{q}.png", quality=q, lighting=light, **cam.render_kwargs())
    print(v, r["ok"], r["seconds"], cam.report["inside_box"], "" if r["ok"] else r["log"][-600:])
