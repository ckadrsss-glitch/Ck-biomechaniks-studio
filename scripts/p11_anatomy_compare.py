"""Phase 1.1 §2 — anatomy source comparison sheet (one sheet, same light / material / camera rules).

    .venv-ck/bin/python scripts/p11_anatomy_compare.py [--canine DIR]

Rows: frontal occlusion, lateral occlusion (right), maxillary occlusal, mandibular occlusal, macro 24-25-26.
Columns: Dental Scope (DS-T32, current studio default), legacy core (AN-T28, Z-Anatomy), canine- (only 6 upper-left
teeth exist -> macro row only). Crowns only (+3 mm below the CEJ estimate), no gingiva, no smoothing or reshaping:
the meshes are rendered as the sources ship them (DS: duplicate-vertex merge 0.002 mm, as in every studio scene).
canine- OBJ files are read from a scratch extraction (`git show`, read-only); nothing from canine- is copied into git.
Output: outputs/anatomy_p11/<source>_<view>.png, outputs/anatomy_p11/sheet.png, outputs/anatomy_p11/metrics.json.
"""
from __future__ import annotations

import json
import logging
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path[:0] = [str(ROOT / "engines" / e) for e in ("common", "dental-anatomy", "cinematic-render")]
logging.getLogger("trimesh").setLevel(logging.ERROR)
import numpy as np  # noqa: E402
import trimesh  # noqa: E402
from PIL import Image, ImageDraw, ImageFont  # noqa: E402
import ck_anatomy as A  # noqa: E402
import ck_scene as SC  # noqa: E402
import ck_cameras as CAM  # noqa: E402

OUT = ROOT / "outputs" / "anatomy_p11"; OUT.mkdir(parents=True, exist_ok=True)
CANINE = Path(sys.argv[sys.argv.index("--canine") + 1]) if "--canine" in sys.argv else None
T28 = [q * 10 + i for q in (1, 2, 3, 4) for i in range(1, 8)]
BOX = CAM.SAFE_BOX_NO_TEXT
VIEWS = {   # name: (preset or direction (fwd, up, left) in the arch frame, teeth, quality)
    "frontal": ("frontal_clinical", T28, "preview"),
    "lateral": ("lateral_clinical", T28, "preview"),
    "occl_upper": ("occlusal_upper", [t for t in T28 if t < 30], "preview"),
    "occl_lower": ("occlusal_lower", [t for t in T28 if t > 30], "preview"),
    "macro": ((0.12, -0.80, 0.58), [24, 25, 26], "review"),   # 35° from occlusal, buccal side
}


def crown(t: A.Tooth) -> trimesh.Trimesh:
    try:
        return t.crown(3.0)
    except Exception:  # noqa: BLE001  (no CEJ estimate)
        return t.mesh()


def halfspace_cut_like(m: trimesh.Trimesh, ref: A.Tooth) -> trimesh.Trimesh:
    """Cut a registered mesh at the reference tooth's crown level (CEJ + 3 mm)."""
    if ref.cej_y_mm is None:
        return m
    f = ref.frame()
    return A.halfspace_cut(m, ref.axis_point(ref.cej_y_mm + 3.0), -f["apical"])


def frame_of(d: dict) -> CAM.ArchFrame:
    return CAM.arch_frame({f"tooth-{f}": t.mesh() for f, t in d.items()})


def camera(fr, view, pts):
    v, _, _ = VIEWS[view]
    if isinstance(v, str):
        cam = CAM.preset(v, fr, toward=pts.mean(0))
    else:
        d = fr.vec(*v); d /= np.linalg.norm(d)
        cam = CAM.Camera(pts.mean(0) + d * 150, pts.mean(0), 100, fr.up, view)
    return CAM.fit(cam, pts, box=BOX, fill=0.9)


def render(meshes, cam, name, q):
    sc = SC.Scene(f"p11_{name}")
    for m in meshes:
        sc.add(m, "enamel")
    out = f"outputs/anatomy_p11/{name}.png"
    r = sc.render(out, quality=q, lighting="graphite_master", transparent=False, **cam.render_kwargs())
    if not r["ok"]:
        raise RuntimeError(r["log"][-1500:])
    return r["seconds"]


def cusp_relief(m: trimesh.Trimesh, up: np.ndarray, occlusal_sign: float) -> float:
    """Occlusal relief (mm): spread of the occlusal 25 % of the crown along the tooth axis direction — the
    cusp-tip-to-fossa height proxy used only to compare sources on the same tooth, not an anatomical norm."""
    h = m.vertices @ up * occlusal_sign
    top = h >= np.percentile(h, 75)
    return float(np.percentile(h[top], 99) - np.percentile(h[top], 20))


def main():
    srcs = {"dental_scope": A.load_ds_dentition([t for t in T28]), "legacy": A.load_legacy_dentition(T28)}
    metrics, times = {}, {}
    for s, d in srcs.items():
        fr = frame_of(d)
        cr = {f: crown(t) for f, t in d.items()}
        metrics[s] = {str(f): round(cusp_relief(cr[f], fr.up, 1.0 if f > 30 else -1.0), 2)
                      for f in (14, 15, 16, 17, 24, 25, 26, 34, 35, 36, 44, 45, 46)}
        for view, (_, teeth, q) in VIEWS.items():
            ms = [cr[f] for f in teeth]
            cam = camera(fr, view, np.vstack([m.vertices for m in ms]))
            times[f"{s}_{view}"] = render(ms, cam, f"{s}_{view}", q)
            print(s, view, times[f"{s}_{view}"], flush=True)
    if CANINE and CANINE.exists():
        # canine- teeth (upper left 24/25/26, own tooth frame) are registered onto the legacy teeth by ICP (rigid,
        # no scaling) so that the macro uses exactly the legacy camera; the fit residual is reported
        leg = srcs["legacy"]; fr = frame_of(leg); ms, fit = [], {}
        for n, f in (("pm", 24), ("pm2", 25), ("molar", 26)):
            m = trimesh.load(CANINE / f"{n}.obj", force="mesh")
            tgt = leg[f].mesh().vertices; best = None   # point cloud target (no rtree needed)
            for mirror in (1.0, -1.0):
                M0 = leg[f].matrix @ np.diag([mirror, 1, 1, 1])
                M, _, cost = trimesh.registration.icp(m.vertices[::3], tgt, initial=M0, max_iterations=60,
                                                      reflection=False, scale=False)
                best = min(best or (np.inf,), (cost, M), key=lambda x: x[0])
            mm = m.copy(); mm.apply_transform(best[1]); fit[str(f)] = round(float(best[0]), 3)
            ms.append(halfspace_cut_like(mm, leg[f]))
        cr = [crown(leg[f]) for f in (24, 25, 26)]
        cam = camera(fr, "macro", np.vstack([c.vertices for c in cr]))
        times["canine_macro"] = render(ms, cam, "canine_macro", "review")
        metrics["canine"] = {str(f): round(cusp_relief(m, fr.up, -1.0), 2) for f, m in zip((24, 25, 26), ms)}
        metrics["canine_icp_rms_mm"] = fit
    (OUT / "metrics.json").write_text(json.dumps({"occlusal_relief_mm": metrics, "render_s": times}, indent=1))
    sheet()


def fit_cell(im: Image.Image, cw: int, ch: int) -> Image.Image:
    """Crop to the anatomy (+6 % margin), same scale rule for every cell of a row is not enforced: each cell is
    scaled to fit, so compare shapes, not sizes (sizes: metrics.json)."""
    g = np.asarray(im.convert("L")); ys, xs = np.nonzero(g > 45)
    if len(xs):
        x0, x1, y0, y1 = xs.min(), xs.max(), ys.min(), ys.max(); m = int(0.06 * max(x1 - x0, y1 - y0))
        im = im.crop((max(0, x0 - m), max(0, y0 - m), min(im.width, x1 + m), min(im.height, y1 + m)))
    k = min(cw / im.width, ch / im.height); im = im.resize((int(im.width * k), int(im.height * k)), Image.LANCZOS)
    cell = Image.new("RGB", (cw, ch), (4, 4, 8)); cell.paste(im, ((cw - im.width) // 2, (ch - im.height) // 2))
    return cell


def sheet():
    f1 = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 24)   # diagnostic sheet only
    cols = [("dental_scope", "Dental Scope (DS-T32)"), ("legacy", "Ядро · Z-Anatomy (AN-T28)"),
            ("canine", "canine- · Z-Anatomy калибр.")]
    rows = [("frontal", "фронтальная окклюзия"), ("lateral", "боковая (справа)"), ("occl_upper", "окклюзионный · ВЧ"),
            ("occl_lower", "окклюзионный · НЧ"), ("macro", "макро 24 · 25 · 26")]
    cw, ch, top, left = 560, 420, 60, 0
    S = Image.new("RGB", (cw * 3, top + ch * len(rows)), (14, 18, 26)); dr = ImageDraw.Draw(S)
    for j, (c, title) in enumerate(cols):
        dr.text((j * cw + 14, 20), title, font=f1, fill=(235, 235, 235))
    for i, (r, title) in enumerate(rows):
        for j, (c, _) in enumerate(cols):
            p = OUT / f"{c}_{r}.png"
            x, y = j * cw, top + i * ch
            if p.exists():
                S.paste(fit_cell(Image.open(p).convert("RGB"), cw, ch), (x, y))
            else:
                dr.text((x + 30, y + ch // 2), "нет в источнике", font=f1, fill=(150, 150, 150))
            dr.rectangle([x, y, x + cw - 1, y + ch - 1], outline=(40, 46, 60))
        dr.text((14, top + i * ch + 14), title, font=f1, fill=(255, 255, 255))
    S.save(OUT / "sheet.png")


if __name__ == "__main__":
    sheet() if "--sheet-only" in sys.argv else main()
