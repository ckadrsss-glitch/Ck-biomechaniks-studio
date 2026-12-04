"""CK BIOMECHANICS STUDIO — Phase 1 visual benchmarks V2 (static plates A–H), 1080×1920.

    .venv-ck/bin/python scripts/bench_v2.py [A B ...] [--quality preview|review|master]

Composition rule (Phase 1 §9): no feathering or dissolving of anatomy. Every camera is auto-fitted into a safe box of
the 9:16 frame (engines/cinematic-render/ck_cameras.py); text lives in the top line and the keyword rows below the box.
Scientific labels are anchored to projected 3D points (same camera model as Blender).
Writes outputs/benchmarks_v2/<id>/<id>.png (final), plate.png (render) and outputs/benchmarks_v2/report.json.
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
                                                     "cinematic-render")]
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

Q = sys.argv[sys.argv.index("--quality") + 1] if "--quality" in sys.argv else "review"
OUT = ROOT / "outputs" / "benchmarks_v2"
SPECS = ROOT / "projects" / "benchmarks_v2" / "specs"
CACHE = ROOT / "outputs" / "_cache"
for d in (OUT, SPECS, CACHE):
    d.mkdir(parents=True, exist_ok=True)
CTX = A.load_ds_context()
FR = CAM.arch_frame(CTX)
UPPER_ANT = [13, 12, 11, 21, 22, 23]
REPORT = OUT / "report.json"
results = json.loads(REPORT.read_text()) if REPORT.exists() else {}


# ---- helpers ------------------------------------------------------------------------------------------------
def kw(text, color="white", row=0, style="kinetic", size=None, at=0.2):
    k = {"text": text, "at": at, "hold": 30, "color": color, "row": row, "style": style}
    if size:
        k["size"] = size
    return k


def label(text, xy, anchor=None, color="white", align="left", size=34, at=0.3):
    """Label kept inside the text-safe columns x 70…930 (Reels UI on the right); width estimated from Montserrat 700."""
    w = 0.66 * size * len(text)
    x = float(xy[0])
    if align == "left":
        x = min(max(x, 70), 930 - w)
    elif align == "right":
        x = max(min(x, 930), 70 + w)
    else:
        x = min(max(x, 70 + w / 2), 930 - w / 2)
    L = {"text": text, "x": int(x), "y": int(xy[1]), "at": at, "hold": 30, "color": color, "align": align,
         "size": size}
    if anchor is not None:
        L["leader"] = [int(anchor[0]), int(anchor[1])]
    return L


def px(cam: CAM.Camera, p) -> np.ndarray:
    return CAM.project(np.atleast_2d(p), cam.location, cam.target, cam.up, cam.lens_mm)[0]


def composite(bid, plates, keywords=(), labels=(), background="graphite", t=2.0, name=None):
    spec = {"duration": 4, "fps": 30, "background": background, "top": True,
            "plates": [{"src": "/" + str(Path(p).relative_to(ROOT))} for p in plates],
            "keywords": list(keywords), "labels": list(labels)}
    name = name or bid
    sp = SPECS / f"{name}.json"
    sp.write_text(json.dumps(spec, ensure_ascii=False, indent=1))
    d = OUT / bid
    r = subprocess.run(["node", str(ROOT / "engines/video-production/render_shot.cjs"), str(sp.relative_to(ROOT)),
                        "--stills", str(t), "--out", str(d.relative_to(ROOT))], capture_output=True, text=True)
    src = d / f"still_{t:.2f}s.png"
    if r.returncode != 0 or not src.exists():
        raise RuntimeError(r.stderr[-1500:])
    final = d / f"{name}.png"
    src.replace(final)
    return str(final.relative_to(ROOT))


def render(sc, bid, cam, lighting="graphite_master", name="plate", **kw_):
    out = f"outputs/benchmarks_v2/{bid}/{name}.png"
    (ROOT / out).parent.mkdir(parents=True, exist_ok=True)
    r = sc.render(out, quality=Q, lighting=lighting, **cam.render_kwargs(), **kw_)
    if not r["ok"]:
        raise RuntimeError(r["log"])
    return ROOT / out, r["seconds"]


def crowns(parts, teeth):
    names = {f"tooth {t}" for t in teeth}
    return np.vstack([p["mesh"].vertices for p in parts if p["label"] in names])


def run(bid, fn):
    t0 = time.time()
    try:
        info = fn()
        results[bid] = {"status": "DONE", "quality": Q, "wall_s": round(time.time() - t0, 1), **info}
    except Exception as e:  # noqa: BLE001
        import traceback
        results[bid] = {"status": "FAILED", "quality": Q, "error": traceback.format_exc()[-2000:]}
    print(bid, json.dumps(results[bid], ensure_ascii=False)[:500], flush=True)
    REPORT.write_text(json.dumps(results, ensure_ascii=False, indent=1))


# ---- V2-A / V2-B: full arch ----------------------------------------------------------------------------------
def _full_arch(bid, lighting, background):
    parts = V.clinical(CTX)
    pts = np.vstack([p["mesh"].vertices for p in parts])            # whole visible anatomy, gingiva included
    cam = CAM.fit(CAM.preset("full_arch", FR), pts, box=CAM.SAFE_BOX)
    sc = SC.Scene(f"v2_{bid}"); V.add_to_scene(sc, parts)
    plate, s = render(sc, bid, cam, lighting)
    final = composite(bid, [plate], [kw("ЗУБНОЙ РЯД · CLINICAL VIEW", "white", 0, size=58),
                                     kw("атлас BodyParts3D · не пациент", "white", 1, size=34)], background=background)
    return {"final": final, "render_s": s, "camera": cam.name, "fit": cam.report,
            "notes": "crowns + gingiva; roots trimmed 1.5 mm inside the soft tissue; enamel meshes cleaned "
                     "(merge 0.002 mm, degenerate faces) without smoothing"}


def bench_A():
    return _full_arch("V2-A", "graphite_master", "graphite")


def bench_B():
    return _full_arch("V2-B", "pearl_master", "pearl")


# ---- V2-C: incisor macro -------------------------------------------------------------------------------------
def bench_C():
    parts = V.clinical(CTX, arches=("upper",))
    t11 = CTX["tooth-11"].centroid
    g = CTX["gingiva-upper"].vertices
    near = g[(np.linalg.norm((g - t11)[:, [0, 2]], axis=1) < 7.0) & ((g - FR.origin) @ FR.up < 14.0)]
    pts = np.vstack([crowns(parts, [11]), near])     # crown + the soft tissue above it stays inside the box
    cam = CAM.fit(CAM.preset("single_tooth_macro", FR, toward=t11, fstop=5.6), pts,
                  box=(150, 330, 930, 1340), fill=0.97)
    cam.fstop = 5.6
    sc = SC.Scene("v2_C"); V.add_to_scene(sc, parts)
    plate, s = render(sc, "V2-C", cam, "graphite_master")
    final = composite("V2-C", [plate], [kw("ЕСТЕСТВЕННАЯ ЭМАЛЬ", "white", 0, size=64),
                                        kw("11 · макро · атлас BodyParts3D", "white", 1, size=34)])
    return {"final": final, "render_s": s, "fit": cam.report, "fstop": 5.6}


# ---- V2-D: aligner materials ---------------------------------------------------------------------------------
def upper_aligner(attachments=(), teeth=None, tag="upper"):
    teeth = teeth or [int(f"{q}{i}") for q in (1, 2) for i in range(1, 8)]
    path = CACHE / f"aligner_{tag}_{A.DEFAULT_TEETH}.ply"   # cache per teeth source (Phase 1.1)
    if path.exists():
        return trimesh.load(path, process=False), json.loads(path.with_suffix(".json").read_text())
    d = A.load_ds_dentition(teeth, CTX)
    shell, info, _ = AL.build_aligner(d, attachments, AL.AlignerParams())
    shell.export(path); path.with_suffix(".json").write_text(json.dumps(info))
    return shell, info


def bench_D():
    shell, info = upper_aligner()
    parts = V.clinical(CTX, arches=("upper",))
    # close-up of the anterior segment (aligner on the whole arch): at full-arch scale the 0.6 mm rims sparkle and
    # read as metal (Phase 1 preview); the polymer reads correctly at the scale where it is judged clinically
    pts = crowns(parts, UPPER_ANT)
    cam = CAM.fit(CAM.preset("aligner_contact_macro", FR, toward=CTX["tooth-11"].centroid), pts,
                  box=(40, 300, 1040, 1360))
    finals, times = {}, {}
    names = {"A": ("A · МАКСИМАЛЬНО ПРОЗРАЧНЫЙ", "rough 0.05 · spec 0.38 · IOR 1.50"),      # Phase 1.1 values
             "B": ("B · МЯГКИЕ ОТРАЖЕНИЯ", "rough 0.14 · spec 0.32 · haze 0.10/мм · pass 0.12"),
             "C": ("C · КЛИНИЧЕСКИЙ КОНТУР", "rough 0.18 · spec 0.30 · haze 0.15/мм · pass 0.18")}
    for v, (title, params) in names.items():
        sc = SC.Scene(f"v2_D_{v}"); V.add_to_scene(sc, parts); sc.add(shell, f"aligner_{v}")
        plate, s = render(sc, "V2-D", cam, "graphite_master", name=f"plate_{v}")
        times[v] = s
        finals[v] = composite("V2-D", [plate], [kw(title, "white", 0, size=54),
                                                kw(params + " · иллюстративно", "white", 1, size=30)],
                              name=f"V2-D_{v}")
    from PIL import Image
    ims = [Image.open(ROOT / finals[v]).resize((540, 960)) for v in "ABC"]
    sheet = Image.new("RGB", (1620, 960)); [sheet.paste(im, (540 * i, 0)) for i, im in enumerate(ims)]
    sheet.save(OUT / "V2-D" / "V2-D_triptych.png")
    return {"finals": finals, "triptych": "outputs/benchmarks_v2/V2-D/V2-D_triptych.png", "render_s": times,
            "aligner_qc": {k: info[k] for k in ("watertight", "single_shell", "manifold_no_self_intersection",
                                                "wall_thickness_est_mm", "field_surface_residual_mm")},
            "notes": "same geometry, camera and light for A/B/C; optical values are ILLUSTRATIVE (no measured "
                     "data for a specific aligner polymer), IOR 1.50 within the PETG/PU range only as a visual choice"}


# ---- V2-E: attachments ---------------------------------------------------------------------------------------
def bench_E():
    teeth = [13, 12, 11, 21]
    d = A.load_ds_dentition(teeth, CTX)
    spec = [(13, "rect_vertical", {}), (12, "beveled", {"bevel_toward": "incisal"}), (11, "rect_horizontal", {})]
    atts = [AT.place(d[t], k, **dims) for t, k, dims in spec]
    bonds = {k: AT.check_bond(d[t].mesh(), a) for (t, k, _), a in zip(spec, atts)}
    shell, info = upper_aligner(atts, teeth, tag="E_13_21_att")
    parts = V.clinical(CTX, arches=("upper",))
    # aligner shown only over 13 (pocket visible), cut through the 12 attachment: 12/11 attachments stay bare
    s12 = atts[1].metadata["ck_site"]
    cut = A.halfspace_cut(shell, np.array(s12["point"]), np.array(s12["u"]))     # keep the distal side (13)
    sc = SC.Scene("v2_E"); V.add_to_scene(sc, parts)
    for a in atts:
        sc.add(a, "composite_attachment")
    sc.add(cut, "aligner_C")
    load = {}
    for (t, k, _), a in zip(spec, atts):
        occl = -d[t].frame()["apical"]
        surf, i = AT.active_surface(a, occl)
        load[k] = i
        if len(surf.faces):
            surf.vertices = surf.vertices + surf.vertex_normals * 0.03
            sc.add(surf, "semantic_flat", color=FS.color("contact"), shadow=False)
    pts = crowns(parts, [13, 12, 11])
    c0 = CAM.preset("attachment_macro", FR, toward=CTX["tooth-12"].centroid)
    v = FR.vec(0.82, 0.16, -0.50); v /= np.linalg.norm(v)              # slightly above the occlusal plane
    c0.location = c0.target + v * 150
    cam = CAM.fit(c0, pts, box=(110, 330, 930, 1360))
    # example load arrows (extrusive, along the occlusal direction) BESIDE each attachment (mesial side)
    for (t, k, _), a in zip(spec, atts):
        f = d[t].frame(); st = a.metadata["ck_site"]
        base = np.array(st["point"]) - np.array(st["u"]) * 2.6 + np.array(st["n"]) * 1.2 + f["apical"] * 2.0
        arr = FS.arrow(base, -f["apical"] * 5.0, "target", shaft_r=0.24, head_r=0.6, head_len=1.5)
        FS.assert_readable(-f["apical"], cam.location, cam.target, name=f"load {t}")
        sc.add(arr, "semantic", color=FS.color("target"))
    plate, s = render(sc, "V2-E", cam, "graphite_master")
    lab = []
    names = {13: "вертикальный", 12: "скошенный", 11: "горизонтальный"}
    slot = {13: (110, 470, "left"), 12: (400, 380, "left"), 11: (930, 470, "right")}   # fixed text slots (px)
    for (t, k, _), a in zip(spec, atts):
        p = px(cam, a.centroid)
        x, y, al = slot[t]
        lab.append(label(names[t], (x, y), p, "white", al, 32))
    pk = px(cam, atts[0].centroid + np.array(atts[0].metadata["ck_site"]["n"]) * 0.8)
    lab.append(label("карман элайнера", (110, 1300), pk, "white", "left", 30))
    p11 = px(cam, atts[2].centroid)
    lab.append(label("рабочая грань", (930, 1300), p11, "contact", "right", 30))
    final = composite("V2-E", [plate], [kw("РАБОЧАЯ ПОВЕРХНОСТЬ", "target", 0, size=60),
                                        kw("пример нагрузки: экструзия · при другой нагрузке — другая грань", "white",
                                           1, size=28)], lab)
    return {"final": final, "render_s": s, "bond_check": bonds, "active_surfaces": load, "fit": cam.report,
            "notes": "composite material; aligner (C) cut through the 12 attachment to show the pocket over 13; "
                     "active faces = faces the aligner can press for the drawn load (geometric rule, no contact "
                     "mechanics); dimensions ILLUSTRATIVE"}


def bench_E2():
    """Attachment library: all five forms of §6 on 13–22 (composite, no aligner). Shape ≠ movement: no load arrows."""
    teeth = [13, 12, 11, 21, 22]
    d = A.load_ds_dentition(teeth, CTX)
    spec = [(13, "rect_vertical", {}), (12, "beveled", {"bevel_toward": "incisal"}), (11, "rect_horizontal", {}),
            (21, "ellipsoid", {})]
    atts = {t: [AT.place(d[t], k, **dims)] for t, k, dims in spec}
    atts[22] = list(AT.place_paired(d[22], "rect_vertical", spacing_mm=2.4, w=1.6, h=2.6))
    bonds = {f"{t}:{i}": AT.check_bond(d[t].mesh(), a) for t, aa in atts.items() for i, a in enumerate(aa)}
    parts = V.clinical(CTX, arches=("upper",))
    sc = SC.Scene("v2_E2"); V.add_to_scene(sc, parts)
    for aa in atts.values():
        for a in aa:
            sc.add(a, "composite_attachment")
    pts = crowns(parts, teeth)
    c0 = CAM.preset("frontal_clinical", FR, toward=(CTX["tooth-11"].centroid + CTX["tooth-21"].centroid) / 2)
    v = FR.vec(1.0, -0.12, 0.18); v /= np.linalg.norm(v)            # frontal, slightly from the right, slightly below
    c0.location = c0.target + v * 150
    cam = CAM.fit(c0, pts, box=(70, 360, 1010, 1300))
    plate, s = render(sc, "V2-E2", cam, "graphite_master")
    names = {13: "вертикальный", 12: "скошенный", 11: "горизонтальный", 21: "эллипсоидный", 22: "парный"}
    slot = {13: (70, 1300, "left"), 12: (110, 330, "left"), 11: (560, 1300, "center"), 21: (930, 330, "right"),
            22: (930, 1300, "right")}                                   # fixed text slots (px), no overlaps
    lab = []
    for t in teeth:
        p = px(cam, np.mean([a.centroid for a in atts[t]], axis=0))
        x, y, al = slot[t]
        lab.append(label(names[t], (x, y), p, "white", al, 30))
    final = composite("V2-E2", [plate], [kw("ФОРМЫ АТТАЧМЕНТОВ", "white", 0, size=60),
                                         kw("композит · форма не равна движению · размеры иллюстративны", "white", 1,
                                            size=28)], lab)
    return {"final": final, "render_s": s, "bond_check": bonds, "fit": cam.report,
            "notes": "five forms of Phase 1 §6 in one frame; no load arrows (a shape is not tied to one movement)"}


# ---- V2-F: cutaway -------------------------------------------------------------------------------------------
def bench_F():
    parts, info = V.cutaway(11)
    pts = np.vstack([p["mesh"].vertices for p in parts])
    c0 = CAM.preset("anatomical_cutaway", FR, lens_mm=85); c0.up = np.array(info["tooth_axis"])
    cam = CAM.fit(c0, pts, box=(300, 260, 780, 1380))
    sc = SC.Scene("v2_F"); V.add_to_scene(sc, parts)
    plate, s = render(sc, "V2-F", cam, "graphite_master")
    o, n = np.array(info["plane_origin"]), np.array(info["plane_normal"])
    ax = np.array(info["tooth_axis"])                          # toward the apex (upper tooth: +y)
    whole = CTX["tooth-11"].vertices @ ax
    h0, h1 = whole.min(), whole.max()
    # (label, layer, axial fraction from the incisal edge, side of the frame)
    want = [("эмаль", "enamel", 0.18, "left"), ("дентин", "dentin", 0.30, "right"), ("пульпа", "pulp-chamber", 0.30, "left"),
            ("цемент", "cementum", 0.62, "right"), ("периодонт (ПДС)", "pdl", 0.72, "right"),
            ("кость · схема", "alveolar bone (cortical)", 0.70, "left")]
    P = {p["label"]: p["mesh"] for p in parts}
    lab = []
    for text, key, frac, side in want:
        m = P.get(key)
        if m is None or not len(m.faces):
            continue
        cap = np.abs((m.triangles_center - o) @ n) < 0.02
        cap &= np.abs(m.face_normals @ n) > 0.95
        c = m.triangles_center[cap]
        if not len(c):
            continue
        hc = c @ ax
        sel = c[np.abs(hc - (h0 + frac * (h1 - h0))) < 1.0]
        sel = sel if len(sel) else c
        q = np.array([px(cam, x) for x in sel])
        i = int(np.argmax(q[:, 0])) if side == "right" else int(np.argmin(q[:, 0]))
        a_ = q[i]
        lab.append(label(text, (930 if side == "right" else 80, a_[1]), a_, "white", "right" if side == "right"
                         else "left", 32))
    # keep labels at least 64 px apart vertically on each side
    for side in ("left", "right"):
        ls = sorted([L for L in lab if L["align"] == side], key=lambda L: L["y"])
        for i in range(1, len(ls)):
            ls[i]["y"] = max(ls[i]["y"], ls[i - 1]["y"] + 64)
    final = composite("V2-F", [plate], [kw("СЕЧЕНИЕ ЗУБА И ПЕРИОДОНТА", "white", 0, size=56),
                                        kw("слои — смоделированы приблизительно · кость — схема", "white", 1,
                                           size=30)], lab)
    return {"final": final, "render_s": s, "fit": cam.report, "info": info,
            "notes": "dentin rebuilt void-free (tooth minus other layers); bone generated around tooth ∪ PDL"}


# ---- V2-G: force and moment ----------------------------------------------------------------------------------
def bench_G():
    teeth = [11]
    d = A.load_ds_dentition([11], CTX); t = d[11]; f = t.frame()
    parts, binfo = V.biomechanical(CTX, teeth=teeth, pdl_for=("11",), bone=False)
    for p in parts:                                   # 'x-ray' tooth so the CR / CRot inside the root stay visible
        if p["label"] == "tooth 11":
            p["opts"]["opacity"] = 0.45
    site = AT.site_on_tooth(t, 0.45)
    L = t.length_mm
    crest_y = t.cej_y_mm + 1.5                                  # schematic crest ~1.5 mm apical of the CEJ
    cr = t.axis_point(crest_y + (L - crest_y) * 0.4)             # SCHEMATIC CR on the long axis (see notes)
    F = -f["buccal"]                                            # lingual force at the labial crown (direction only)
    Fn, M = FS.resultant([FS.Load(site.point, F)], about=cr)
    kind = FS.classify_movement(Fn, M)
    # sense check: rotation ω ∥ M moves the force point along F (crown tips lingually)
    v_crown = np.cross(M / np.linalg.norm(M), site.point - cr)
    assert v_crown @ F > 0, "moment sense contradicts the force"
    apex = t.axis_point(L)
    crot = cr + (apex - cr) * 0.25                              # SCHEMATIC: uncontrolled tipping, CRot apical of CR
    view = -f["distal"]                                         # camera on the mesial side: labio-lingual in plane
    tgt = t.axis_point(L * 0.5)
    c0 = CAM.Camera(tgt + view * 150, tgt, 85, FR.up, "lateral_single_tooth")
    pts = np.vstack([CTX["tooth-11"].vertices, site.point + f["buccal"] * 12, site.point - f["buccal"] * 3])
    cam = CAM.fit(c0, pts, box=(110, 300, 900, 1360))
    FS.assert_readable(F, cam.location, cam.target, name="force")
    sc = SC.Scene("v2_G"); V.add_to_scene(sc, parts)
    tail = site.point + f["buccal"] * 11.0
    sc.add(FS.arrow(tail, F * 10.5, "target", shaft_r=0.42, head_r=1.0, head_len=2.6), "semantic",
           color=FS.color("target"))
    sc.add(FS.moment_arc_from(M, cr, radius=6.5, sweep_deg=220, start_dir=f["buccal"], tube_r=0.38, head_r=1.0,
                              head_len=2.2), "semantic", color=FS.color("moment"))
    sc.add(FS.marker(cr, "cr", 1.15), "semantic", color=FS.color("cr"))
    sc.add(FS.crot_marker(crot, view, r=1.5, tube=0.22), "semantic", color=FS.color("crot"))
    foot = site.point + F * ((cr - site.point) @ F)              # perpendicular foot of CR on the line of action
    sc.add(FS.dashed_path(np.array([cr, foot]), "neutral", r=0.13, dash=0.7, gap=0.5), "semantic_flat",
           color="#FFFFFF")
    sc.add(FS.dashed_path(np.array([foot, site.point + f["buccal"] * 11.0]), "neutral", r=0.08, dash=0.5, gap=0.6),
           "semantic_flat", color="#FFFFFF", opacity=0.6)
    plate, s = render(sc, "V2-G", cam, "graphite_master")
    pc, pr, pa = px(cam, cr), px(cam, crot), px(cam, tail + F * 5)
    pd = px(cam, (cr + foot) / 2)
    pm = px(cam, cr + f["buccal"] * 6.5)
    lab = [label("СИЛА", (pa[0], pa[1] + 120), pa, "target", "center", 40),
           label("≈ ЦС (условно)", (110, pc[1] - 90), pc, "cr", "left", 34),
           label("ЦВ · схема", (110, pr[1] + 40), pr, "white", "left", 32),
           label("МОМЕНТ", (930, pm[1] - 120), pm, "moment", "right", 40),
           label("плечо d", (930, pd[1] + 60), pd, "white", "right", 30)]
    final = composite("V2-G", [plate], [kw("СИЛА НЕ ЧЕРЕЗ ЦС → МОМЕНТ", "white", 0, size=58),
                                        kw("схема направлений · без чисел · ЦС ≠ ЦВ", "white", 1, size=30)], lab)
    return {"final": final, "render_s": s, "fit": cam.report, "movement": kind,
            "moment_dir": (M / np.linalg.norm(M)).round(3).tolist(), "sense_check": "PASS",
            "force_view_angle_deg": round(FS.view_angle_deg(F, cam.location, cam.target), 1),
            "notes": "CR drawn as an approximate, model-dependent point (Kuruthukulam & Patil 2023, PMID 36909954: "
                     "not a static point; Viecilli et al. 2013, PMID 23374922); its position here (40 % of the root "
                     "below a schematic crest) is a DISPLAY choice, not a measured value. CRot apical of CR for "
                     "uncontrolled tipping = qualitative (Smith & Burstone 1984, legacy-verified). Moment arc built "
                     "from M; sense verified against the crown velocity."}


# ---- V2-H: initial vs planned --------------------------------------------------------------------------------
def malposed_11(parts, lingual_mm=2.0, rot_deg=16.0):
    """Initial (actual) 11 = atlas 11 moved lingually and rotated (illustrative crowding); planned = atlas position.
    Returns (parts with the moved crown and without its root plug, moved crown, planned crown, 4x4 pose)."""
    t = A.load_ds_dentition([11], CTX)[11]
    t.rotate("rotation", rot_deg, about=t.axis_point(t.cej_y_mm))
    t.translate(buccal=-lingual_mm)
    planned = next(p["mesh"] for p in parts if p["label"] == "tooth 11")
    actual = planned.copy(); actual.apply_transform(t.pose)
    out = []
    for p in parts:
        if p["label"] == "root plug 11":
            continue
        if p["label"] == "tooth 11":
            p = dict(p, mesh=actual)
        out.append(p)
    return out, actual, planned, t.pose


def bench_H():
    """Planning view: crowns of 13–23 only (no soft tissue, as in planning software), oblique occlusal camera."""
    parts0 = V.clinical(CTX, arches=("upper",))
    parts, actual, planned, pose = malposed_11(parts0)
    keep = {f"tooth {t}" for t in UPPER_ANT}
    parts = [p for p in parts if p["label"] in keep]
    ap = A.load_ds_dentition([11], CTX)[11].frame()["apical"]
    e_plan = planned.vertices[np.argsort(planned.vertices @ ap)[:80]].mean(0)       # incisal edge centre
    e_act = (pose @ np.r_[e_plan, 1])[:3]
    sc = SC.Scene("v2_H"); V.add_to_scene(sc, parts)
    sc.add(planned, "ghost", color=FS.color("ghost"), shadow=False, mat={"alpha": 0.45, "emit": 0.3})
    path = np.array([e_act + (e_plan - e_act) * u for u in np.linspace(0, 0.8, 10)]) - ap * 0.8
    sc.add(FS.dashed_path(path, "target", r=0.2, dash=0.4, gap=0.28), "semantic", color=FS.color("target"))
    sc.add(FS.arrow(path[-1], (e_plan - e_act) * 0.22, "target", shaft_r=0.2, head_r=0.55, head_len=0.8),
           "semantic", color=FS.color("target"))
    pts = np.vstack([p["mesh"].vertices for p in parts if p["label"] in {"tooth 12", "tooth 11", "tooth 21", "tooth 22"}]
                    + [planned.vertices])
    c0 = CAM.preset("occlusal_upper", FR, toward=CTX["tooth-11"].centroid)
    v = FR.vec(0.42, -0.90, -0.10); v /= np.linalg.norm(v)              # oblique occlusal (incisal-labial)
    c0.location = c0.target + v * 150; c0.up = FR.vec(0.83, 0.55, 0)      # anterior at the top of the frame
    c0.up = c0.up / np.linalg.norm(c0.up)
    cam = CAM.fit(c0, pts, box=(70, 330, 1010, 1360), fill=0.98)
    plate, s = render(sc, "V2-H", cam, "graphite_master")
    lab_side = px(cam, CTX["tooth-21"].centroid)[0] > px(cam, CTX["tooth-11"].centroid)[0]
    pg = px(cam, planned.vertices[np.argmax(planned.vertices @ FR.fwd)])           # labial-most planned point
    pi = px(cam, actual.vertices[np.argmin(actual.vertices @ FR.fwd)])             # lingual-most actual point
    lab = [label("ЗАПЛАНИРОВАНО", (930 if lab_side else 110, 380), pg, "ghost", "right" if lab_side else "left", 34),
           label("ИСХОДНОЕ", (110 if lab_side else 930, 1300), pi, "white", "left" if lab_side else "right", 34)]
    final = composite("V2-H", [plate], [kw("ИСХОДНОЕ → ЗАПЛАНИРОВАННОЕ", "white", 0, size=56),
                                        kw("11 · ротация и оральное смещение · иллюстрация", "white", 1, size=30)], lab)
    return {"final": final, "render_s": s, "fit": cam.report,
            "initial_vs_planned": {"rotation_deg": 16.0, "lingual_mm": 2.0,
                                   "level": "ILLUSTRATIVE malposition; planned = atlas position; crowns only"}}


if __name__ == "__main__":
    want = [a for a in sys.argv[1:] if not a.startswith("--") and a not in ("preview", "review", "master")]
    for b in want or list("ABCDEFGH"):
        run(f"V2-{b}", globals()[f"bench_{b}"])
