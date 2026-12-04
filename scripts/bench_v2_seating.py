"""CK BIOMECHANICS STUDIO — Phase 1 benchmark V2-I: aligner seating and local deformation, 9 s, 9:16.

    .venv-ck/bin/python scripts/bench_v2_seating.py --layout            # one still of the end state (camera check)
    .venv-ck/bin/python scripts/bench_v2_seating.py --quality preview    # light preview: 540x960 plates, 15 fps
    .venv-ck/bin/python scripts/bench_v2_seating.py --quality hq         # quality: 1080x1920 plates, 15 fps
    .venv-ck/bin/python scripts/bench_v2_seating.py --compose-only --quality preview

Story (Phase 1 §5), one shot, no dissolve or feather:
  0.0  initial teeth (atlas positions)                         1.0  planned position of 11 (ghost)
  2.2  mismatch (dashed path, factor shown)                     3.4  aligner seats (made for the PLANNED position)
  5.2  local deformation of the shell where 11 is in the way     6.4  contact area on 11 (geometric overlap)
  7.2  force on 11 (lingual)                                    8.0  anchorage reaction spread over 13 12 21 22 23

Honesty: the stage mismatch is 0.25 mm (ILLUSTRATIVE stage, not a measured protocol value); mismatch, ghost offset and
shell deformation are drawn with ONE display factor (×EXAG), shown on screen. The deformation is a geometric fit
(ck_aligner.deform_to_fit) — no material model, no FEM, no pressure values. Arrow lengths are not to scale; reaction
arrows only state the direction required by equilibrium (sum of reactions = − force on 11); Phase 1.1: drawn on every
anchorage tooth of the segment, equal small arrows as a display choice (the real split depends on contacts and
stiffness, which are not computed), so the frame does not say the two neighbours take the whole reaction. The contact
area is a CONDITIONAL zone (≤ CONTACT_R_MM around the deepest overlap), not a pressure map.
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
STAGE_MM = 0.25                     # stage mismatch (illustrative)
EXAG = float(sys.argv[sys.argv.index("--exag") + 1]) if "--exag" in sys.argv else 3.0   # single display factor (P1.1)
CONTACT_R_MM = 2.2                  # conditional contact zone radius (display choice)
TARGET_MM = 3.0                     # treatment-plan target of 11 (illustrative: 12 stages × 0.25 mm), true scale
ANCHOR = [13, 12, 21]               # reaction arrows: anchorage teeth whose labial direction reads from the 3/4 camera
ANCHOR_UNIT = [13, 12, 21, 22, 23]  # anchorage unit tinted as a whole (22/23 arrows would run along the view axis)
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
    path = CACHE / f"aligner_V2I_{STAGE_MM}_{A.DEFAULT_TEETH}.ply"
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
    # Phase 1.1 (Ep01 keyframe review): the treatment-plan TARGET of 11, true scale (TARGET_MM, no exaggeration).
    # A one-stage ghost (0.25 mm ×3) is invisible from 3/4 — it hides behind the crown; the hook and the "gradual"
    # scene compare the tooth with the plan of the whole series, the one-stage mismatch is shown in macro.
    gt = A.load_ds_dentition([11], CTX)[11]; gt.translate(buccal=-TARGET_MM)
    ghost_target = tooth11.copy(); ghost_target.apply_transform(gt.pose)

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
    # Phase 1.1: a pure lingual step makes nearly the whole labial face overlap (uniform translation), and the deepest
    # 40 % still covered most of the crown. Display a CONDITIONAL zone: around the deepest overlap point, radius
    # CONTACT_R_MM, inside the overlap. No pressure distribution is implied.
    i0 = int(np.argmax(np.where(crown, ovs, -np.inf)))
    mask = crown & (ovs > 0.5 * ovs[i0]) & (np.linalg.norm(v - v[i0], axis=1) < CONTACT_R_MM)
    patch = FS.contact_patch(tooth11, mask, lift=0.12)     # > field error; below the deformed shell (gap >= 0.5 mm there)
    return dict(overlap_max_mm=float(ov[crown].max()), params=params, shell=shell, fit=fit, info=info, deform=st, parts=parts, actual=actual, f=f,
                tooth11=tooth11, ghost=ghost, ghost_target=ghost_target, patch=patch, contact_vertices=int(mask.sum()))


def camera(G):
    f = G["f"]; t11 = G["actual"][11]
    occl = -f["apical"]
    cv = [float(x) for x in (sys.argv[sys.argv.index("--cam") + 1].split(",") if "--cam" in sys.argv else (0.55, 0.6, 0.45))]
    v = cv[0] * f["buccal"] - cv[1] * f["distal"] + cv[2] * occl      # 3/4 from incisal-labial, mesial side
    v /= np.linalg.norm(v)
    tgt = t11.axis_point(t11.cej_y_mm * 0.6)
    c0 = CAM.Camera(tgt + v * 150, tgt, 85, FR.up, "three_quarter_11")
    force, reac, _ = arrows(G)                          # arrows must be inside the frame too (V2-I preview: 12 cut)
    pts = np.vstack([p["mesh"].vertices for p in G["parts"] if p["label"] in ("tooth 12", "tooth 11", "tooth 21", "tooth 22")]
                    + [force.vertices] + [r.vertices for r in reac])
    return CAM.fit(c0, pts, box=(90, 360, 990, 1330), fill=0.96)


def arrows(G, cam=None):
    """Force on 11 (lingual, at the labial contact) and the schematic anchorage reactions on ANCHOR (labial:
    aligner equilibrium — tooth 11 pushes the shell labially, so the anchorage teeth together receive a labial force)."""
    f = G["f"]; F = -f["buccal"]
    c = G["patch"].centroid if len(G["patch"].faces) else AT.site_on_tooth(G["actual"][11], 0.45).point
    if cam is not None:
        FS.assert_readable(F, cam.location, cam.target, name="force on 11")
    force = FS.arrow(c + f["buccal"] * 9.5, F * 8.5, "target", shaft_r=0.42, head_r=1.0, head_len=2.4)
    reac = []
    for t in ANCHOR:
        ft = G["actual"][t].frame(); s = AT.site_on_tooth(G["actual"][t], 0.5).point
        d = ft["buccal"]                                     # each tooth's own labial direction (curved arch)
        if cam is not None:
            FS.assert_readable(d, cam.location, cam.target, name=f"reaction {t}")
        reac.append(FS.arrow(s + d * 1.0, d * 3.6, "reaction", shaft_r=0.26, head_r=0.65, head_len=1.4))
    return force, reac, c


def anchorage_tint(G):
    """Translucent overlay of the anchorage unit crowns (schematic: the whole unit takes the reaction)."""
    ms = []
    for p in G["parts"]:
        if p["label"] in {f"tooth {t}" for t in ANCHOR_UNIT}:
            m = p["mesh"].copy(); m.vertices = m.vertices + m.vertex_normals * 0.08; ms.append(m)
    return trimesh.util.concatenate(ms)


def scene(G, cam, animated=True, mode="end"):
    sc = SC.Scene(f"v2_I_{Q}" if animated else f"v2_I_layout_{mode}")
    # x-ray of the actual 11 where the (lingual) planned position must read through it: plan 0.3; hook 0.55 (Ep01 S01:
    # the ghost lies 0.75 mm lingual at ×3 and is hidden by an opaque crown in 3/4 — Phase 1.1 keyframe review)
    xray = {"plan": 0.3, "hook": 0.55}.get(mode) if not animated else None
    parts = [dict(p, opts=dict(p["opts"], opacity=xray)) if (xray and p["label"] == "tooth 11") else p for p in G["parts"]]
    V.add_to_scene(sc, parts)
    live = [p for p in G["parts"] if p["mesh"] is not None and len(p["mesh"].faces)]
    idx = {"tooth11": next(i for i, p in enumerate(live) if p["label"] == "tooth 11")}
    def add(name, mesh, *a, **k):
        idx[name] = len(sc.objects); sc.add(mesh, *a, **k)
    ap = G["f"]["apical"]
    e_act = G["tooth11"].vertices[np.argsort(G["tooth11"].vertices @ ap)[:80]].mean(0)     # incisal edge
    gh = G["ghost_target"] if mode == "hook" else G["ghost"]          # hook: treatment-plan target (true scale)
    e_gh = gh.vertices[np.argsort(gh.vertices @ ap)[:80]].mean(0)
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
        add("tint", anchorage_tint(G), "semantic_flat", color=FS.color("anchorage_tint"), opacity=0.0, shadow=False, mat={"emit": 0.15})
    elif mode == "plan":   # plan / mismatch state: x-ray 11, ghost, path (readability check of stages 2-3)
        add("ghost", G["ghost"], "ghost", color=FS.color("ghost"), shadow=False, mat={"alpha": 0.6, "emit": 0.7})
        add("path", FS.dashed_path(path, "target", r=0.28, dash=0.4, gap=0.28), "semantic", color=FS.color("target"))
    elif mode == "hook":   # Episode 01 S01: aligner fully seated (deformed fit), planned 11 shown beside it
        add("ghost", G["ghost_target"], "ghost", color=FS.color("ghost"), shadow=False, mat={"alpha": 0.7, "emit": 0.9})
        add("aligner", G["fit"], MAT)
    elif mode == "seat":   # Episode 01 S03: shell made for the plan, half-way down, mismatch path shown
        add("ghost", G["ghost"], "ghost", color=FS.color("ghost"), shadow=False, mat={"alpha": 0.45, "emit": 0.7})
        add("path", FS.dashed_path(path, "target", r=0.28, dash=0.4, gap=0.28), "semantic", color=FS.color("target"))
        sh = G["shell"].copy(); sh.apply_translation(-ap * 6.0)
        add("aligner", sh, MAT)
    elif mode == "contact":   # Episode 01 S04: deformed shell + conditional contact zone, no arrows yet
        add("aligner", G["fit"], MAT)
        add("patch", G["patch"], "semantic_flat", color=FS.color("contact"), shadow=False)
    else:   # end state with the ghost, for the camera / readability check
        add("ghost", G["ghost"], "ghost", color=FS.color("ghost"), shadow=False, mat={"alpha": 0.45, "emit": 0.3})
        add("aligner", G["fit"], MAT)
        add("patch", G["patch"], "semantic_flat", color=FS.color("contact"), shadow=False)
        add("force", force, "semantic", color=FS.color("target"))
        for i, r in enumerate(reac):
            add(f"reac{i}", r, "semantic", color=FS.color("reaction"))
        add("tint", anchorage_tint(G), "semantic_flat", color=FS.color("anchorage_tint"), opacity=0.10, shadow=False, mat={"emit": 0.15})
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
    ] + [pop(f"reac{i}", 8.0 + 0.08 * i, 8.4 + 0.08 * i) for i in range(len(ANCHOR))] + [
        {"object": idx["tint"], "alpha": [[0, 0.0], [fr(8.0), 0.0], [fr(8.5), 0.10]]}]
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
        L("условная зона контакта", 110, 300, pc, "contact", "left", 32, 6.4, 2.6),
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
        k("геометрическая подгонка · не расчёт (не МКЭ)", 5.4, 2.6, "white", 1, 28),
        k("КОНТАКТ", 6.4, 0.7, "contact"),
        k("СИЛА НА ЗУБ", 7.2, 0.7, "target"),
        k("РЕАКЦИЯ ОПОРЫ", 8.0, 1.0, "reaction"),
        k("распределяется по опорным зубам · схема", 8.1, 0.9, "white", 1, 28),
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
        r = sc.render(f"outputs/benchmarks_v2/V2-I/layout_{mode}_{lq}_x{EXAG:g}.png", quality=PROFILE["quality"] if lq == "hq" else lq, samples=PROFILE["samples"] if lq == "hq" else None, **cam.render_kwargs())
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
