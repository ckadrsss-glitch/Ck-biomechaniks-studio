"""CK BIOMECHANICS STUDIO — Phase 1 benchmark V2-I: aligner seating and local deformation, 9 s, 9:16.

    .venv-ck/bin/python scripts/bench_v2_seating.py --layout            # one still of the end state (camera check)
    .venv-ck/bin/python scripts/bench_v2_seating.py --quality preview    # light preview: 540x960 plates, 15 fps
    .venv-ck/bin/python scripts/bench_v2_seating.py --quality hq         # quality: 1080x1920 plates, 15 fps
    .venv-ck/bin/python scripts/bench_v2_seating.py --compose-only --quality preview

Story (Phase 1 §5), one shot, no dissolve or feather:
  0.0  initial teeth (atlas positions)                         1.0  planned position of 11 (ghost)
  2.2  mismatch (dashed path, factor shown)                     3.4  aligner seats (made for the PLANNED position)
  5.2  local deformation of the shell where 11 is in the way     6.4  contact area on 11 (geometric overlap)
  7.2  force on 11 (lingual)                                    8.0  anchorage reaction on 12 / 21 (schematic)

Honesty: the stage mismatch is 0.25 mm (ILLUSTRATIVE stage, not a measured protocol value); mismatch, ghost offset and
shell deformation are drawn with ONE display factor (×EXAG), shown on screen. The deformation is a geometric fit
(ck_aligner.deform_to_fit) — no material model, no FEM, no pressure values. Arrow lengths are not to scale; reaction
arrows only state the direction required by equilibrium (sum of reactions = − force on 11), split equally as a display
choice.
"""
from __future__ import annotations

import json
import logging
import subprocess
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path[:0] = [str(ROOT / "engines" / e) for e in ("common", "dental-anatomy", "aligner", "biomechanics",
                                                     "cinematic-render", "video-production")]
logging.getLogger("trimesh").setLevel(logging.ERROR)
import numpy as np  # noqa: E402
import trimesh  # noqa: E402
import ck_anatomy as A  # noqa: E402
import ck_views as V  # noqa: E402
import ck_aligner as AL  # noqa: E402
import ck_attachments as AT  # noqa: E402
import ck_forcesys as FS  # noqa: E402
import ck_scene as SC  # noqa: E402
import ck_cameras as CAM  # noqa: E402

Q = sys.argv[sys.argv.index("--quality") + 1] if "--quality" in sys.argv else "preview"
PROFILE = {   # plate settings; output video is always 1080x1920 @ 30 fps (compositor upsamples preview plates)
    "preview": dict(quality="preview", resolution=(1080, 1920), samples=16, fps=15),   # scale 0.5 -> 540x960
    "hq":      dict(quality="review", resolution=(1080, 1920), samples=48, fps=15),
}[Q]
TEETH = [13, 12, 11, 21, 22, 23]
STAGE_MM, EXAG = 0.25, 6.0          # stage mismatch (illustrative) and the single display factor
SECONDS = 9.0
MAT = sys.argv[sys.argv.index("--mat") + 1] if "--mat" in sys.argv else "aligner_C"
FPS = PROFILE["fps"]
N = int(SECONDS * FPS)
OUT = ROOT / "outputs" / "benchmarks_v2" / "V2-I"
CACHE = ROOT / "outputs" / "_cache"
SPEC = ROOT / "projects" / "benchmarks_v2" / "specs" / f"V2-I_{Q}.json"
for d in (OUT, CACHE, SPEC.parent):
    d.mkdir(parents=True, exist_ok=True)
CTX = A.load_ds_context()
FR = CAM.arch_frame(CTX)


def fr(t: float) -> int:
    return int(round(t * FPS))


def build():
    """Geometry, all in the studio frame (mm). Cached: the aligner field is the slow part."""
    params = AL.AlignerParams()
    planned = A.load_ds_dentition(TEETH, CTX)
    planned[11].translate(buccal=-STAGE_MM)                        # planned stage: 11 retracted lingually
    path = CACHE / f"aligner_V2I_{STAGE_MM}.ply"
    if path.exists():
        shell = trimesh.load(path, process=False); info = json.loads(path.with_suffix(".json").read_text())
    else:
        shell, info, _ = AL.build_aligner(planned, [], params)
        shell.export(path); path.with_suffix(".json").write_text(json.dumps(info))
    actual = A.load_ds_dentition(TEETH, CTX)
    fit, st = AL.deform_to_fit(shell, AL.teeth_field(actual, params.pitch_mm), params, exaggeration=EXAG,
                            smooth_iter=200, direction=actual[11].frame()["buccal"])   # shell pushed labially

    parts = [p for p in V.clinical(CTX, arches=("upper",))]
    t11 = actual[11]; f = t11.frame()
    tooth11 = next(p["mesh"] for p in parts if p["label"] == "tooth 11")
    g = A.load_ds_dentition([11], CTX)[11]; g.translate(buccal=-STAGE_MM * EXAG)
    ghost = tooth11.copy(); ghost.apply_transform(g.pose)          # planned position at the display factor

    # contact = crown vertices of the actual 11 that the planned shell's inner surface cannot clear (overlap)
    pf = AL.teeth_field({11: planned[11]}, params.pitch_mm)
    v = tooth11.vertices
    depth = (v - t11.axis_point(0)) @ f["apical"]
    ov = pf.sample(v) - params.clearance_mm                       # overlap with the planned inner surface (mm)
    crown = (depth < t11.cej_y_mm) & (tooth11.vertex_normals @ f["buccal"] > 0.2)
    from scipy import sparse
    e = tooth11.edges_unique; nv = len(v)
    Adj = sparse.coo_matrix((np.ones(2 * len(e)), (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), (nv, nv)).tocsr()
    deg = np.maximum(np.asarray(Adj.sum(1)).ravel(), 1)
    ovs = np.where(crown, ov, 0.0)
    for _ in range(60):                                            # smooth the field (voxel noise), not the mesh
        ovs = 0.5 * ovs + 0.5 * (Adj @ ovs) / deg
    mask = crown & (ovs > 0.6 * ovs[crown].max())                  # display: deepest part of the overlap only
    patch = FS.contact_patch(tooth11, mask, lift=0.12)     # > field error; below the deformed shell (gap >= 0.5 mm there)
    return dict(overlap_max_mm=float(ov[crown].max()), params=params, shell=shell, fit=fit, info=info, deform=st, parts=parts, actual=actual, f=f,
                tooth11=tooth11, ghost=ghost, patch=patch, contact_vertices=int(mask.sum()))


def camera(G):
    f = G["f"]; t11 = G["actual"][11]
    occl = -f["apical"]
    cv = [float(x) for x in (sys.argv[sys.argv.index("--cam") + 1].split(",") if "--cam" in sys.argv else (0.55, 0.6, 0.45))]
    v = cv[0] * f["buccal"] - cv[1] * f["distal"] + cv[2] * occl      # 3/4 from incisal-labial, mesial side
    v /= np.linalg.norm(v)
    tgt = t11.axis_point(t11.cej_y_mm * 0.6)
    c0 = CAM.Camera(tgt + v * 150, tgt, 85, FR.up, "three_quarter_11")
    force, reac, _ = arrows(G)                          # arrows must be inside the frame too (V2-I preview: 12 cut)
    pts = np.vstack([p["mesh"].vertices for p in G["parts"] if p["label"] in ("tooth 12", "tooth 11", "tooth 21")]
                    + [force.vertices] + [r.vertices for r in reac])
    return CAM.fit(c0, pts, box=(90, 360, 990, 1330), fill=0.96)


def arrows(G, cam=None):
    """Force on 11 (lingual, at the labial contact) and the schematic anchorage reactions on 12 and 21."""
    f = G["f"]; F = -f["buccal"]
    c = G["patch"].centroid if len(G["patch"].faces) else AT.site_on_tooth(G["actual"][11], 0.45).point
    if cam is not None:
        FS.assert_readable(F, cam.location, cam.target, name="force on 11")
    force = FS.arrow(c + f["buccal"] * 9.5, F * 8.5, "target", shaft_r=0.42, head_r=1.0, head_len=2.4)
    reac = []
    for t in (12, 21):
        s = AT.site_on_tooth(G["actual"][t], 0.5).point
        if cam is not None:
            FS.assert_readable(-F, cam.location, cam.target, name=f"reaction {t}")
        reac.append(FS.arrow(s + f["buccal"] * 1.2, -F * 5.5, "reaction", shaft_r=0.32, head_r=0.8, head_len=1.8))
    return force, reac, c


def scene(G, cam, animated=True, mode="end"):
    sc = SC.Scene(f"v2_I_{Q}" if animated else f"v2_I_layout_{mode}")
    xray = (not animated) and mode == "plan"
    parts = [dict(p, opts=dict(p["opts"], opacity=0.3)) if (xray and p["label"] == "tooth 11") else p for p in G["parts"]]
    V.add_to_scene(sc, parts)
    live = [p for p in G["parts"] if p["mesh"] is not None and len(p["mesh"].faces)]
    idx = {"tooth11": next(i for i, p in enumerate(live) if p["label"] == "tooth 11")}
    def add(name, mesh, *a, **k):
        idx[name] = len(sc.objects); sc.add(mesh, *a, **k)
    ap = G["f"]["apical"]
    e_act = G["tooth11"].vertices[np.argsort(G["tooth11"].vertices @ ap)[:80]].mean(0)     # incisal edge
    e_gh = G["ghost"].vertices[np.argsort(G["ghost"].vertices @ ap)[:80]].mean(0)
    path = np.array([e_act + (e_gh - e_act) * u for u in np.linspace(0, 0.72, 8)]) - ap * 0.9
    force, reac, c = arrows(G, cam)
    pivots = {}
    def centred(name, mesh):              # scale keys act about the object origin -> centre, then key location
        m = mesh.copy(); p = m.centroid.copy(); m.apply_translation(-p); pivots[name] = SC.to_b(p); return m
    if animated:
        add("ghost", G["ghost"], "ghost", color=FS.color("ghost"), shadow=False, mat={"alpha": 0.0, "emit": 0.7})
        add("path", centred("path", FS.dashed_path(path, "target", r=0.28, dash=0.4, gap=0.28)), "semantic",
            color=FS.color("target"))
        add("aligner", G["shell"], MAT)
        add("patch", centred("patch", G["patch"]), "semantic_flat", color=FS.color("contact"), shadow=False)
        add("force", centred("force", force), "semantic", color=FS.color("target"))
        for i, r in enumerate(reac):
            add(f"reac{i}", centred(f"reac{i}", r), "semantic", color=FS.color("reaction"))
    elif mode == "plan":   # plan / mismatch state: x-ray 11, ghost, path (readability check of stages 2-3)
        add("ghost", G["ghost"], "ghost", color=FS.color("ghost"), shadow=False, mat={"alpha": 0.6, "emit": 0.7})
        add("path", FS.dashed_path(path, "target", r=0.28, dash=0.4, gap=0.28), "semantic", color=FS.color("target"))
    else:   # end state with the ghost, for the camera / readability check
        add("ghost", G["ghost"], "ghost", color=FS.color("ghost"), shadow=False, mat={"alpha": 0.45, "emit": 0.3})
        add("aligner", G["fit"], MAT)
        add("patch", G["patch"], "semantic_flat", color=FS.color("contact"), shadow=False)
        add("force", force, "semantic", color=FS.color("target"))
        for i, r in enumerate(reac):
            add(f"reac{i}", r, "semantic", color=FS.color("reaction"))
    return sc, idx, pivots, dict(edge=e_act, ghost_edge=e_gh, contact=c, path_mid=path[len(path) // 2])


def animation(G, sc, idx, pivots):
    occl_b = (SC.TO_BLENDER[:3, :3] @ -G["f"]["apical"]).tolist()
    lift = [c * 35.0 for c in occl_b]     # starts outside the frame (9 mm left it visible under the teeth)
    shape = sc.export_shape(G["fit"], "fit")
    pop = lambda name, t0, t1: {"object": idx[name], "location": [[0, pivots[name]]],             # noqa: E731
                                "scale": [[0, 0.0], [fr(t0), 0.0], [fr(t1), 1.0]]}
    keys = [
        {"object": idx["ghost"], "alpha": [[0, 0.0], [fr(1.0), 0.0], [fr(1.6), 0.6], [fr(3.6), 0.6], [fr(4.4), 0.0]]},
        # x-ray of the actual 11 while the planned position is shown: the ghost lies lingual, behind the crown
        {"object": idx["tooth11"], "alpha": [[0, 1.0], [fr(1.0), 1.0], [fr(1.5), 0.3], [fr(3.4), 0.3], [fr(4.0), 1.0]]},
        dict(pop("path", 2.2, 2.6), scale=[[0, 0.0], [fr(2.2), 0.0], [fr(2.6), 1.0], [fr(3.6), 1.0], [fr(4.0), 0.0]]),
        # seating: the shell is made for the planned position; it deforms over the last part of the descent
        {"object": idx["aligner"], "location": [[0, lift], [fr(3.4), lift], [fr(5.2), [0, 0, 0]]],
         "shape": {"path": shape, "keys": [[0, 0.0], [fr(4.5), 0.0], [fr(5.4), 1.0]]}},
        pop("patch", 6.4, 6.8),
        pop("force", 7.2, 7.7),
        pop("reac0", 8.0, 8.4), pop("reac1", 8.0, 8.4),
    ]
    return {"frame_count": N, "fps": FPS, "keys": keys}


def labels(cam, anchors):
    def P(p):
        return CAM.project(np.atleast_2d(p), cam.location, cam.target, cam.up, cam.lens_mm)[0]
    def L(text, x, y, a, color, align, size, at, hold):
        w = 0.66 * size * len(text)
        x = min(max(x, 70), 930 - w) if align == "left" else max(min(x, 930), 70 + w) if align == "right" else x
        d = {"text": text, "x": int(x), "y": int(y), "at": at, "hold": hold, "color": color, "align": align,
             "size": size}
        if a is not None:
            d["leader"] = [int(a[0]), int(a[1])]
        return d
    pe, pg, pc, pm = P(anchors["edge"]), P(anchors["ghost_edge"]), P(anchors["contact"]), P(anchors["path_mid"])
    # all labels in the top band (y 300, between the brand line and the shot box): over anatomy they were unreadable
    return [
        L("исходное · 11", 110, 300, pe, "white", "left", 34, 0.3, 1.9),
        L("план · 11", 930, 300, pg, "ghost", "right", 34, 1.2, 2.6),
        L(f"несоответствие ×{EXAG:g}", 110, 300, pm, "target", "left", 32, 2.3, 1.5),
        L(f"деформация ×{EXAG:g}", 930, 300, pc, "white", "right", 34, 5.3, 1.6),
        L("зона контакта", 110, 300, pc, "contact", "left", 34, 6.4, 2.6),
    ]


def keywords():
    k = lambda text, at, hold, color="white", row=0, size=None, style="kinetic": dict(   # noqa: E731
        {"text": text, "at": at, "hold": hold, "color": color, "row": row, "style": style}, **({"size": size} if size else {}))
    return [
        k("ИСХОДНОЕ ПОЛОЖЕНИЕ", 0.2, 0.9),
        k("ПЛАН: 11 ОРАЛЬНО", 1.2, 2.0, "ghost"),
        k(f"шаг {STAGE_MM} мм · показан ×{EXAG:g} · иллюстрация", 1.2, 4.2, "white", 1, 28),
        k("ЭЛАЙНЕР — ПО ПЛАНУ", 3.4, 1.7),
        k("ЛОКАЛЬНАЯ ДЕФОРМАЦИЯ", 5.2, 1.1, "target", style="underline"),
        k("геометрическая подгонка · не расчёт (не МКЭ)", 5.4, 3.5, "white", 1, 28),
        k("КОНТАКТ", 6.4, 0.7, "contact"),
        k("СИЛА НА ЗУБ", 7.2, 0.7, "target"),
        k("РЕАКЦИЯ ОПОРЫ", 8.0, 1.0, "reaction"),
    ]


def compose(render_s, anchors, cam_report, G_meta):
    frames = sorted((OUT / f"plates_{Q}").glob("*.png"))
    spec = {"duration": SECONDS, "fps": 30, "background": "graphite", "top": True,
            "plates": [{"frames": f"/outputs/benchmarks_v2/V2-I/plates_{Q}/%04d.png", "count": len(frames),
                        "from": 0, "to": SECONDS}],          # no feather (Phase 1 §9)
            "keywords": keywords(), "labels": labels_cache}
    SPEC.write_text(json.dumps(spec, ensure_ascii=False, indent=1))
    comp = OUT / f"comp_{Q}"
    t0 = time.time()
    r = subprocess.run(["node", str(ROOT / "engines/video-production/render_shot.cjs"), str(SPEC.relative_to(ROOT)),
                        "--frames", "--stills", "0.6,1.8,2.9,4.4,5.8,6.7,7.6,8.7", "--out",
                        str(comp.relative_to(ROOT))], capture_output=True, text=True)
    if r.returncode:
        raise SystemExit(r.stderr[-2000:])
    import ck_export as EX
    rep = EX.encode(comp / "frames", OUT / f"V2-I_seating_{Q}.mp4", preset="reels")
    summary = {"quality": Q, "profile": PROFILE, "plates": len(frames), "plate_render_s": render_s,
               "compose_encode_s": round(time.time() - t0, 1), "export": rep, "camera_fit": cam_report, **G_meta}
    (OUT / f"V2-I_{Q}.json").write_text(json.dumps(summary, ensure_ascii=False, indent=1, default=str))
    print(json.dumps({k: summary[k] for k in ("quality", "plates", "plate_render_s", "compose_encode_s")}))
    print(json.dumps(rep.get("checks")), rep.get("size_mb"), "MB")


labels_cache: list = []

if __name__ == "__main__":
    G = build()
    cam = camera(G)
    meta = {"stage_mm": STAGE_MM, "display_factor": EXAG, "deformation": G["deform"],
            "contact_vertices": G["contact_vertices"],
            "aligner_qc": {k: G["info"].get(k) for k in ("watertight", "single_shell", "wall_thickness_est_mm")},
            "force_view_angle_deg": round(FS.view_angle_deg(-G["f"]["buccal"], cam.location, cam.target), 1),
            "level": "ILLUSTRATIVE (geometric fit, no FEM); reactions schematic (equilibrium direction only)"}
    if "--layout" in sys.argv:
        mode = sys.argv[sys.argv.index("--mode") + 1] if "--mode" in sys.argv else "end"
        sc, idx, piv, anchors = scene(G, cam, animated=False, mode=mode)
        t0 = time.time()
        lq = sys.argv[sys.argv.index("--lq") + 1] if "--lq" in sys.argv else "preview"
        r = sc.render(f"outputs/benchmarks_v2/V2-I/layout_{mode}_{lq}.png", quality=PROFILE["quality"] if lq == "hq" else lq, samples=PROFILE["samples"] if lq == "hq" else None, **cam.render_kwargs())
        print(r["ok"], round(time.time() - t0, 1), cam.report, json.dumps(meta, default=str)[:600], r["log"][-800:])
        raise SystemExit
    sc, idx, piv, anchors = scene(G, cam)
    labels_cache = labels(cam, anchors)
    if "--compose-only" in sys.argv:
        prev = json.loads((OUT / f"V2-I_{Q}.json").read_text())
        compose(prev["plate_render_s"], anchors, cam.report, meta)
        raise SystemExit
    anim = animation(G, sc, idx, piv)
    r = sc.render(f"outputs/benchmarks_v2/V2-I/plates_{Q}", quality=PROFILE["quality"],
                  resolution=PROFILE["resolution"], samples=PROFILE["samples"], animation=anim, **cam.render_kwargs())
    if not r["ok"]:
        raise SystemExit(r["log"])
    compose(r["seconds"], anchors, cam.report, meta)
