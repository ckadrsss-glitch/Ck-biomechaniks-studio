"""Episode 01 «Как элайнеры на самом деле двигают зубы» — keyframes, 5-second hook test, light animatic.

    .venv-ck/bin/python scripts/ep01_scenes.py keyframes [S01 S07 ...] [--exag 3] [--mat aligner_C] [--q review]
    .venv-ck/bin/python scripts/ep01_scenes.py hook        # first 5 s, animated (preview plates) + voice + type
    .venv-ck/bin/python scripts/ep01_scenes.py animatic    # whole film, light: keyframes + seating plates + voice

Reuses the V2-I geometry (scripts/bench_v2_seating.py: planned stage, aligner, geometric fit, conditional contact,
distributed reactions) and the studio engines; no new engine. Storyboard: projects/aligner-science/
2026-12-04-ep01-how-aligners-move-teeth/docs/STORYBOARD.md. Levels: ILLUSTRATIVE throughout (no FEM; schematic bone,
modeled PDL layers, schematic compression/tension zones for uncontrolled tipping, claim 20).
Outputs (not in git): outputs/ep01/keyframes/<S>.png, outputs/ep01/hook/, outputs/ep01/animatic/.
"""
from __future__ import annotations

import json
import subprocess
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
if "--exag" not in sys.argv:
    sys.argv += ["--exag", "3"]
if "--mat" not in sys.argv:
    sys.argv += ["--mat", "aligner_C"]
import bench_v2_seating as S  # noqa: E402  (loads CTX with the Phase 1.1 default teeth)
import numpy as np  # noqa: E402
import trimesh  # noqa: E402
A, V, AL, AT, FS, SC, CAM = S.A, S.V, S.AL, S.AT, S.FS, S.SC, S.CAM

OUT = ROOT / "outputs" / "ep01"; KF = OUT / "keyframes"
SPECS = ROOT / "projects" / "aligner-science" / "2026-12-04-ep01-how-aligners-move-teeth" / "specs"
for d in (KF, SPECS):
    d.mkdir(parents=True, exist_ok=True)
QK = sys.argv[sys.argv.index("--q") + 1] if "--q" in sys.argv else "review"
CTX_DS = None


def ctx_ds():
    global CTX_DS
    if CTX_DS is None:
        CTX_DS = A.load_ds_context(teeth="ds")     # layered model (PDL, sections) is dental-scope
    return CTX_DS


def P(cam, p):
    return CAM.project(np.atleast_2d(p), cam.location, cam.target, cam.up, cam.lens_mm)[0]


def kw(text, at=0.2, hold=30, color="white", row=0, style="kinetic", size=None):
    k = {"text": text, "at": at, "hold": hold, "color": color, "row": row, "style": style}
    if size:
        k["size"] = size
    return k


def lab(cam, text, xy, anchor3d=None, color="white", align="left", size=32, at=0.3, hold=30):
    w = 0.66 * size * len(text); x = float(xy[0])
    x = min(max(x, 70), 930 - w) if align == "left" else max(min(x, 930), 70 + w) if align == "right" else x
    d = {"text": text, "x": int(x), "y": int(xy[1]), "at": at, "hold": hold, "color": color, "align": align, "size": size}
    if anchor3d is not None:
        a = P(cam, anchor3d); d["leader"] = [int(a[0]), int(a[1])]
    return d


# ---- shared geometry ----------------------------------------------------------------------------------------
G = S.build()
CAM0 = S.camera(G)
F11 = G["f"]; T11 = G["actual"][11]
T11m = next(p["mesh"] for p in G["parts"] if p["label"] == "tooth 11")


def incisal(m, ap):
    return m.vertices[np.argsort(m.vertices @ ap)[:80]].mean(0)


def tipped_11(frac):
    """Actual 11 tipped lingually (uncontrolled tipping, crown lingual / apex labial) so that the incisal edge moves
    `frac` of the way to the planned (display-scaled) position. Rotation centre: a SCHEMATIC point in the apical half
    of the root, never drawn (claim 20). Depiction guarded: single crown force -> tipping, not bodily."""
    ap = F11["apical"]; L = T11.length_mm; cej = T11.cej_y_mm
    crot = T11.axis_point(cej + 0.6 * (L - cej))
    load = FS.Load(G["patch"].centroid, -F11["buccal"]); F, M = FS.resultant([load], about=T11.axis_point(cej + 0.4 * (L - cej)))
    got = FS.assert_depiction("tipping", F, M)      # the guard itself only refuses 'bodily': check the class here (QC)
    if got != "rotation_plus_translation":
        raise ValueError(f"S10 depicts tipping but the drawn force system gives {got!r}")
    tooth = next(p["mesh"] for p in G["parts"] if p["label"] == "tooth 11")
    e0, eg = incisal(tooth, ap), incisal(G["ghost_target"], ap)   # toward the treatment-plan target
    target = (eg - e0) @ -F11["buccal"] * frac                     # lingual travel of the incisal edge (mm)
    r = np.linalg.norm(e0 - crot); deg = np.degrees(target / max(r, 1e-6))
    for sgn in (1, -1):
        R = A.rotation_about(F11["distal"], sgn * deg, crot)
        if ((R[:3, :3] @ e0 + R[:3, 3]) - e0) @ -F11["buccal"] > 0:
            m = tooth.copy(); m.apply_transform(R); return m
    raise RuntimeError("tip sign")


# ---- scenes: each returns (scene, camera, keywords, labels, background, lighting) -----------------------------
def s_seating(mode):
    sc, idx, piv, anchors = S.scene(G, CAM0, animated=False, mode=mode)
    return sc, CAM0, anchors


def S01():
    sc, cam, a = s_seating("hook")
    k = [kw("СИДИТ ИДЕАЛЬНО.", row=-0.5, size=64), kw("ПОЧЕМУ|НЕ ПО ПЛАНУ", 0.2, 30, "white", 0.8, "question", 80)]
    L = [lab(cam, "план к этому этапу · 11", (930, 1210), a["ghost_edge"], "ghost", "right", 34),
         lab(cam, "фрагмент каппы · схема", (110, 300), None, "white", "left", 26)]
    return sc, cam, k, L, "graphite", "graphite_master"


def macro_11(lift=0.0):
    """Macro of 11 from incisal-labial-mesial: the one-stage mismatch (0.25 mm ×3) reads only this close (~70 px)."""
    ap = F11["apical"]; v = 0.3 * F11["buccal"] - 0.2 * F11["distal"] - 1.0 * ap; v /= np.linalg.norm(v)   # near-incisal: the gap reads (QC)
    pts = [T11m.vertices, G["ghost"].vertices]
    if lift:
        pts.append(T11m.vertices - ap * lift)
    pts = np.vstack(pts); tgt = pts.mean(0)
    return CAM.fit(CAM.Camera(tgt + v * 150, tgt, 85, S.FR.up, "macro_11"), pts, box=(150, 380, 930, 1240), fill=0.9)


def s_macro(mode, lift=0.0, drop_path=False):
    cam = macro_11(lift)
    sc, idx, piv, anchors = S.scene(G, cam, animated=False, mode=mode)
    if drop_path and "path" in idx:     # in macro the 0.5 mm dashes read as an attachment (clinical QC) -> not shown
        sc.objects.pop(idx["path"])
    return sc, cam, anchors


def S02():
    sc, cam, a = s_macro("plan", drop_path=True)
    k = [kw("ИСХОДНОЕ → ПЛАН", row=-0.5, size=62), kw("каждый элайнер — следующий шаг плана", row=0.4, size=30)]
    L = [lab(cam, "исходное · 11", (110, 300), a["edge"] + F11["apical"] * 4.5 + F11["buccal"] * 0.8, "white", "left", 34),
         lab(cam, "план · 11", (930, 300), a["ghost_edge"], "ghost", "right", 34)]
    return sc, cam, k, L, "graphite", "graphite_master"


def S03():
    sc, cam, a = s_macro("seat", lift=6.0)
    k = [kw("НЕСООТВЕТСТВИЕ = АКТИВАЦИЯ", row=-0.5, size=56, color="target"),
         kw(f"один шаг · показан ×{S.EXAG:g} · иллюстрация", row=0.4, size=28)]
    L = [lab(cam, f"несоответствие ×{S.EXAG:g}", (110, 300), a["path_mid"], "target", "left", 32)]
    return sc, cam, k, L, "graphite", "graphite_master"


def S04():
    sc, cam, a = s_seating("contact")
    k = [kw("ЛОКАЛЬНАЯ ДЕФОРМАЦИЯ", row=-0.5, size=58, color="target", style="underline"),
         kw("геометрическая подгонка ×%g · не расчёт (не МКЭ)" % S.EXAG, row=0.4, size=28)]
    L = [lab(cam, "условная зона контакта", (110, 300), a["contact"], "contact", "left", 32)]
    return sc, cam, k, L, "graphite", "graphite_master"


def S05():
    sc, cam, a = s_seating("end")
    k = [kw("СИЛА НА ЗУБ · РЕАКЦИЯ ОПОРЫ", row=-0.5, size=50, color="white"),
         kw("реакция распределяется по опорным зубам · схема", row=0.4, size=28)]
    L = [lab(cam, "сила", (110, 300), a["contact"] + F11["buccal"] * 6, "target", "left", 34),
         lab(cam, "реакция опоры", (110, 420), S.arrows(G)[1][0].vertices.mean(0), "reaction", "left", 32)]   # leader to the arrow on 13 (QC)
    return sc, cam, k, L, "graphite", "graphite_master"


def S06():
    """Re-hook: occlusal view (the lingual force and the lingual plan are both perpendicular to the view)."""
    parts = V.clinical(S.CTX, arches=("upper",))
    sc = SC.Scene("ep01_S06"); V.add_to_scene(sc, parts)
    sc.add(G["ghost_target"], "ghost", color=FS.color("ghost"), shadow=False, mat={"alpha": 0.6, "emit": 0.8})
    sc.add(G["fit"], S.MAT)
    force, _, c = S.arrows(G)
    sc.add(force, "semantic", color=FS.color("target"))
    pts = np.vstack([p["mesh"].vertices for p in parts if p["label"] in {f"tooth {t}" for t in (13, 12, 11, 21, 22, 23)}]
                    + [force.vertices])
    c0 = CAM.preset("occlusal_upper", S.FR, toward=pts.mean(0))
    v = S.FR.vec(0.35, -1.0, 0.0); v /= np.linalg.norm(v); c0.location = c0.target + v * 150   # slightly labial
    c0.up = -c0.up      # incisors at the bottom of the box: posterior teeth leave the frame upward, not under the type
    cam = CAM.fit(c0, pts, box=(90, 520, 990, 1240), fill=0.92)
    FS.assert_readable(-F11["buccal"], cam.location, cam.target, name="force (occlusal)")
    k = [kw("СИЛА ≠ ПЛАН", row=-0.5, size=72), kw("гарантии движения по плану нет", row=0.4, size=30)]
    L = [lab(cam, "план к этому этапу · 11", (930, 1255), incisal(G["ghost_target"], F11["apical"]), "ghost", "right", 34),
         lab(cam, "сила", (110, 1255), force.vertices.mean(0), "target", "left", 34)]
    return sc, cam, k, L, "graphite", "graphite_master"


def _bio_parts():
    cx = ctx_ds()
    parts, info = V.biomechanical(cx, teeth=[12, 11, 21], pdl_for=[11], bone=True, gingiva_glass=False)
    for p in parts:
        if p["label"] == "PDL 11":
            p["opts"]["opacity"] = 0.9
    return parts, cx


def S07():
    """Crown -> root: whole teeth through schematic transparent bone, modeled PDL of 11, the force on the crown."""
    parts, cx = _bio_parts()
    d = A.load_ds_dentition([11], cx)[11]; f = d.frame()
    sc = SC.Scene("ep01_S07"); V.add_to_scene(sc, parts)
    c = AT.site_on_tooth(d, 0.45).point
    force = FS.arrow(c + f["buccal"] * 8.0, -f["buccal"] * 6.5, "target", shaft_r=0.38, head_r=0.9, head_len=2.0)
    sc.add(force, "semantic", color=FS.color("target"))
    pts = np.vstack([p["mesh"].vertices for p in parts if p["label"].startswith(("tooth", "PDL"))] + [force.vertices])
    v = 0.75 * f["buccal"] - 0.55 * f["distal"] - 0.15 * f["apical"]; v /= np.linalg.norm(v)
    tgt = d.axis_point(d.length_mm * 0.5)
    cam = CAM.fit(CAM.Camera(tgt + v * 150, tgt, 85, S.FR.up, "crown_to_root"), pts, box=(150, 330, 930, 1340), fill=0.95)
    FS.assert_readable(-f["buccal"], cam.location, cam.target, name="force S07")
    pdl = next(p["mesh"] for p in parts if p["label"] == "PDL 11")
    k = [kw("ПЕРИОДОНТАЛЬНАЯ СВЯЗКА", row=-0.5, size=56), kw("кость — схема · ПДС — смоделирована", row=0.4, size=28)]
    L = [lab(cam, "ПДС · 11", (930, 300), d.axis_point(d.length_mm * 0.7) + f["buccal"] * 3.0, "white", "right", 34)]
    return sc, cam, k, L, "graphite", "graphite_master"


def _section(zoom=False):
    parts, info = V.cutaway(11)
    o, n, ax = (np.array(info[k]) for k in ("plane_origin", "plane_normal", "tooth_axis"))
    d = A.load_ds_dentition([11], ctx_ds())[11]; f = d.frame()
    pdl = next(p for p in parts if p["label"] == "pdl")["mesh"]
    # schematic zones for uncontrolled lingual tipping (claim 20): rotation centre in the apical half (not drawn);
    # above it the lingual PDL is compressed and the labial side stretched, below it the reverse
    L_ = d.length_mm; cej = d.cej_y_mm; crot_h = (d.axis_point(cej + 0.6 * (L_ - cej)) - d.frame()["origin"]) @ f["apical"]
    tc = pdl.triangles_center; h = (tc - f["origin"]) @ f["apical"]; side = (tc - d.axis_point(0)) @ f["buccal"]
    crestward = h < crot_h
    comp = (crestward & (side < 0)) | (~crestward & (side > 0))
    zones = {}
    for name, sel in (("compression", comp), ("tension", ~comp)):
        z = pdl.submesh([np.nonzero(sel)[0]], append=True)
        z.apply_translation(n * 0.04)                        # just in front of the cut face
        zones[name] = z
    return parts, info, d, f, zones, o, n, ax


ZONE = {"compression": "#E56B52", "tension": "#7FB8F0"}     # tension more saturated: read apart from PDL (QC)       # display choice (owner decision pending)


def S08():
    parts, info, d, f, zones, o, n, ax = _section()
    sc = SC.Scene("ep01_S08"); V.add_to_scene(sc, parts)
    for name, z in zones.items():
        sc.add(z, "semantic_flat", color=ZONE[name], shadow=False)
    c = AT.site_on_tooth(d, 0.45).point
    c = c - n * ((c - o) @ n)                                  # into the section plane
    force = FS.arrow(c + f["buccal"] * 7.5, -f["buccal"] * 6.0, "target", shaft_r=0.36, head_r=0.85, head_len=1.8)
    sc.add(force, "semantic", color=FS.color("target"))
    pts = np.vstack([p["mesh"].vertices for p in parts] + [force.vertices])
    c0 = CAM.preset("anatomical_cutaway", S.FR, lens_mm=85); c0.up = ax
    cam = CAM.fit(c0, pts, box=(260, 300, 820, 1200))     # crown clear of the title (keyframe review)
    hz = lambda z, q: z.vertices[np.argsort(-(z.vertices @ q))[:60]].mean(0)   # noqa: E731
    k = [kw("СЖАТИЕ · НАТЯЖЕНИЕ", row=-0.5, size=60), kw("неконтролируемый наклон · схема", row=0.4, size=28)]
    def mid(z):    # leader on the coloured PDL itself: the zone vertex nearest the centroid of its crestward part (QC)
        v = z.vertices; h = (v - f["origin"]) @ f["apical"]; c = v[h < np.percentile(h, 45)].mean(0)
        return v[np.argmin(np.linalg.norm(v - c, axis=1))]
    L = [lab(cam, "сжатие", (80, 330), mid(zones["compression"]), ZONE["compression"], "left", 34),
         lab(cam, "натяжение", (930, 330), mid(zones["tension"]), ZONE["tension"], "right", 34)]
    return sc, cam, k, L, "graphite", "graphite_master"


def S09():
    """Pearl: the crestal half of the section, close — mechanical signal -> cells -> bone (schematic)."""
    parts, info, d, f, zones, o, n, ax = _section()
    sc = SC.Scene("ep01_S09"); V.add_to_scene(sc, parts)
    for name, z in zones.items():
        sc.add(z, "semantic_flat", color=ZONE[name], shadow=False)
    cej = d.cej_y_mm; L_ = d.length_mm
    keep = lambda m: m.vertices[((m.vertices - f["origin"]) @ f["apical"] > cej - 2) &      # noqa: E731
                                ((m.vertices - f["origin"]) @ f["apical"] < cej + 0.45 * (L_ - cej))]
    pts = np.vstack([keep(z) for z in zones.values()] + [keep(p["mesh"]) for p in parts if p["label"] == "pdl"])
    c0 = CAM.preset("anatomical_cutaway", S.FR, lens_mm=100); c0.up = ax
    cam = CAM.fit(c0, pts, box=(200, 360, 880, 1300))
    k = [kw("МЕХАНОТРАНСДУКЦИЯ", row=-0.5, size=60),
         kw("нагрузка → сигнал клеток → перестройка кости · схема", row=0.4, size=28)]
    hz = lambda z, q: keep(z)[np.argsort(-(keep(z) @ q))[:40]].mean(0)   # noqa: E731
    L = [lab(cam, "резорбция", (80, 330), hz(zones["compression"], -f["buccal"]), "#B5412E", "left", 34),
         lab(cam, "костеобразование", (930, 330), hz(zones["tension"], f["buccal"]), "#2478C7", "right", 34)]
    return sc, cam, k, L, "pearl", "pearl_master"


def S10():
    """Gradual movement: the actual 11 in small tipping steps (not bodily), toward — not onto — the plan."""
    parts = [p for p in G["parts"] if p["label"] != "tooth 11"]
    sc = SC.Scene("ep01_S10"); V.add_to_scene(sc, parts)
    tooth = next(p["mesh"] for p in G["parts"] if p["label"] == "tooth 11")
    sc.add(G["ghost_target"], "ghost", color=FS.color("ghost"), shadow=False, mat={"alpha": 0.45, "emit": 0.8})
    for frac, a in ((0.0, 0.35), (0.33, 0.55)):
        sc.add(tipped_11(frac) if frac else tooth, "enamel", opacity=a)
    sc.add(tipped_11(0.66), "enamel")
    k = [kw("ПОСТЕПЕННО", row=-0.5, size=72), kw("наклон · шаги — схема · не мгновенно", row=0.4, size=28)]
    L = [lab(CAM0, "шаг за шагом", (110, 300), incisal(tipped_11(0.33), F11["apical"]), "white", "left", 34),
         lab(CAM0, "план к этому этапу", (930, 300), incisal(G["ghost_target"], F11["apical"]) - F11["apical"] * 0.3, "ghost", "right", 34)]
    return sc, CAM0, k, L, "graphite", "graphite_master"


def S11():
    """A series of aligners (copies of the planned-stage shell), each one step."""
    sc = SC.Scene("ep01_S11")
    ap = F11["apical"]; side = -F11["distal"]
    shells = []
    for i in range(4):
        sh = G["shell"].copy(); sh.apply_translation(-ap * (4.0 + 12.5 * i) + side * 5.0 * i)   # no overlap: a readable series (review)
        sc.add(sh, S.MAT); shells.append(sh)
    pts = np.vstack([s_.vertices for s_ in shells])
    v = 0.6 * F11["buccal"] - 0.5 * F11["distal"] - 0.35 * ap; v /= np.linalg.norm(v)
    cam = CAM.fit(CAM.Camera(pts.mean(0) + v * 150, pts.mean(0), 85, S.FR.up, "series"), pts, box=(90, 330, 990, 1340))
    k = [kw("СЕРИЯ ШАГОВ", row=-0.5, size=72), kw("каждый элайнер — небольшой шаг плана · схема", row=0.4, size=28)]
    L = [lab(cam, f"{i + 1}", P(cam, s_.vertices[np.argmax(s_.vertices @ F11["distal"])]) + np.array([30, 0]), None,
             "white", "left", 40) for i, s_ in enumerate(shells)]
    return sc, cam, k, L, "graphite", "graphite_master"


def S12a():
    """Smooth labial surface of 11, same camera as S12, no attachment (VO line 12; visual QC A2)."""
    return S12(attachment=False)


def S12(attachment=True):
    """Limit of the smooth crown -> an attachment as an extra surface (no result promised)."""
    d = A.load_ds_dentition([13, 12, 11, 21, 22, 23], S.CTX)
    att = AT.place(d[11], "rect_horizontal")
    parts = V.clinical(S.CTX, arches=("upper",))
    sc = SC.Scene("ep01_S12" if attachment else "ep01_S12a"); V.add_to_scene(sc, parts)
    if not attachment:
        pts = np.vstack([p["mesh"].vertices for p in parts if p["label"] in ("tooth 12", "tooth 11", "tooth 21")])
        cam = CAM.fit(CAM.preset("attachment_macro", S.FR, toward=d[11].frame()["origin"]), pts, box=(110, 360, 970, 1330))
        k = [kw("СИСТЕМА СИЛ", row=-0.5, size=66), kw("гладкая коронка — не всегда достаточно", row=0.4, size=28)]
        return sc, cam, k, [lab(cam, "гладкая губная поверхность · 11", (930, 300), att.centroid, "white", "right", 32)], \
            "graphite", "graphite_master"
    sc.add(att, "composite_attachment")
    # QC (clinical review): the labial face is parallel to the crown and adds nothing to a smooth crown; highlight the
    # extra (gingival + incisal) faces the aligner can push on — no movement or result is implied (Episode 02)
    for load in (-d[11].frame()["apical"], d[11].frame()["apical"]):
        surf, info = AT.active_surface(att, load)
        if len(surf.faces):
            surf.vertices = surf.vertices + surf.vertex_normals * 0.03
            sc.add(surf, "semantic_flat", color=FS.color("contact"), shadow=False)
    pts = np.vstack([p["mesh"].vertices for p in parts if p["label"] in ("tooth 12", "tooth 11", "tooth 21")])
    c0 = CAM.preset("attachment_macro", S.FR, toward=d[11].frame()["origin"])
    cam = CAM.fit(c0, pts, box=(110, 360, 970, 1330))
    k = [kw("АТТАЧМЕНТЫ", row=-0.5, size=72, color="target"), kw("дополнительные поверхности · Эпизод 02", row=0.4, size=30)]
    L = [lab(cam, "аттачмент · дополнительные грани", (930, 300), att.centroid, "white", "right", 34)]
    return sc, cam, k, L, "graphite", "graphite_master"


SCENES = {f"S{i:02d}": globals()[f"S{i:02d}"] for i in range(1, 13)}
SCENES["S12a"] = S12a


# ---- render + composite -------------------------------------------------------------------------------------
# per-scene plate options (compositor): S09 close-up runs off the frame — fade the crown out under the type and the
# bone out under the top line instead of letting anatomy sit behind text (Phase 1.1 keyframe review)
PLATE_OPTS = {"S09": {"feather": [380, 760]}, "S02": {"feather": [0, 700]}, "S03": {"feather": [0, 700]}}


def composite(name, plate, keywords, labels, background, out_dir, t=2.5):
    spec = {"duration": 4, "fps": 30, "background": background, "top": True,
            "plates": [dict({"src": "/" + str(Path(plate).relative_to(ROOT))}, **PLATE_OPTS.get(name, {}))],
            "keywords": keywords, "labels": labels}
    sp = SPECS / f"{name}.json"; sp.write_text(json.dumps(spec, ensure_ascii=False, indent=1))
    r = subprocess.run(["node", str(ROOT / "engines/video-production/render_shot.cjs"), str(sp.relative_to(ROOT)),
                        "--stills", str(t), "--out", str(out_dir.relative_to(ROOT))], capture_output=True, text=True)
    src = out_dir / f"still_{t:.2f}s.png"
    if r.returncode or not src.exists():
        raise RuntimeError(r.stderr[-1500:])
    final = out_dir / f"{name}.png"; src.replace(final)
    return final


def recomposite(which):
    for name in which:
        sc, cam, k, L, bg, light = SCENES[name]()
        composite(name, KF / f"plate_{name}.png", k, L, bg, KF); print("recomposited", name)


def keyframes(which):
    rep = json.loads((KF / "report.json").read_text()) if (KF / "report.json").exists() else {}
    for name in which:
        t0 = time.time()
        sc, cam, k, L, bg, light = SCENES[name]()
        plate = KF / f"plate_{name}.png"
        r = sc.render(str(plate.relative_to(ROOT)), quality=QK, lighting=light, **cam.render_kwargs())
        if not r["ok"]:
            raise SystemExit(r["log"][-2000:])
        final = composite(name, plate, k, L, bg, KF)
        rep[name] = {"render_s": r["seconds"], "wall_s": round(time.time() - t0, 1), "final": str(final.relative_to(ROOT)),
                     "camera": cam.report, "quality": QK, "exag": S.EXAG, "material": S.MAT}
        (KF / "report.json").write_text(json.dumps(rep, ensure_ascii=False, indent=1, default=str))
        print(name, rep[name]["render_s"], flush=True)


# ---- timing from the voice take ---------------------------------------------------------------------------------
VOICE = OUT / "voice"
DUR, OUTRO = 53.0, 50.0     # outro: the full 3 s of the core outro (visual QC 15)


def word_at(text, scene=None, nth=0):
    ws = json.loads((VOICE / "words.json").read_text())["words"]
    hits = [w for w in ws if w["text"].strip(".,?:—").lower() == text.lower() and (scene is None or w["scene"].startswith(scene))]
    return hits[nth]["start"]


def run_compositor(name, spec, out_dir, stills="", audio=None, frames=True):
    sp = SPECS / f"{name}.json"; sp.write_text(json.dumps(spec, ensure_ascii=False, indent=1))
    cmd = ["node", str(ROOT / "engines/video-production/render_shot.cjs"), str(sp.relative_to(ROOT)), "--out",
           str(out_dir.relative_to(ROOT))]
    if frames:
        cmd.insert(3, "--frames")
    if stills:
        cmd += ["--stills", stills]
    t0 = time.time(); r = subprocess.run(cmd, capture_output=True, text=True)
    if r.returncode:
        raise SystemExit(r.stderr[-2000:])
    import ck_export as EX
    mp4 = out_dir.parent / f"{name}.mp4"
    rep = EX.encode(out_dir / "frames", mp4, preset="reels", audio=str(audio) if audio else None)
    return mp4, rep, round(time.time() - t0, 1)


# ---- first 5 seconds: animated (preview plates) ------------------------------------------------------------------
HOOK_FPS, HOOK_S = 15, 5.0
HOOK_FEATHER = [0, 800]     # the removed aligner leaves occlusally (down): fade it before it reaches the type


def hook():
    d = OUT / "hook"; d.mkdir(parents=True, exist_ok=True)
    sc, idx, piv, anchors = S.scene(G, CAM0, animated=False, mode="hook")
    f = lambda t: int(round(t * HOOK_FPS))   # noqa: E731
    occl_b = (SC.TO_BLENDER[:3, :3] @ -F11["apical"]).tolist(); lift = [c * 35.0 for c in occl_b]
    t_q = word_at("плану", "S01")            # «...по плану?» -> the plan appears beside the tooth
    keys = [
        {"object": idx["ghost"], "alpha": [[0, 0.0], [f(t_q - 0.7), 0.0], [f(t_q - 0.1), 0.7]]},
        {"object": idx["aligner"], "location": [[0, [0, 0, 0]], [f(3.9), [0, 0, 0]], [f(4.9), lift]]},
        {"object": idx["tooth11"], "alpha": [[0, 1.0], [f(t_q - 0.7), 1.0], [f(t_q - 0.1), 0.55], [f(4.2), 0.55], [f(4.8), 0.3]]},
    ]
    c = CAM0; tb = SC.to_b
    far = c.target + (c.location - c.target) * 1.14
    cam_keys = [[0, tb(far), tb(c.target), None], [f(3.9), tb(c.location), tb(c.target), None]]
    anim = {"frame_count": int(HOOK_S * HOOK_FPS), "fps": HOOK_FPS, "keys": keys, "camera": cam_keys}
    t0 = time.time()
    if "--compose-only" in sys.argv and any((d / "plates").glob("*.png")):
        render_s = json.loads((d / "report.json").read_text())["plates_render_s"]
    else:
        r = sc.render(str((d / "plates").relative_to(ROOT)), quality="preview", resolution=(1080, 1920), samples=16,
                      animation=anim, **c.render_kwargs())
        if not r["ok"]:
            raise SystemExit(r["log"][-2000:])
        render_s = round(time.time() - t0, 1)
    spec = {"duration": HOOK_S, "fps": 30, "background": "graphite", "top": True,
            "plates": [{"frames": "/" + str((d / "plates").relative_to(ROOT)) + "/%04d.png",
                        "count": len(list((d / "plates").glob("*.png"))), "from": 0, "to": HOOK_S, "feather": HOOK_FEATHER}],
            "keywords": hook_keywords(), "labels": hook_labels(anchors)}
    wav = d / "voice_5s.wav"
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", str(VOICE / "voice_placed.wav"), "-t", str(HOOK_S), str(wav)], check=True)
    mp4, rep, comp_s = run_compositor("ep01_hook_5s", spec, d / "comp", "0.03,1.0,2.2,3.2,4.6", audio=wav)
    (d / "report.json").write_text(json.dumps({"plates_render_s": render_s, "compose_encode_s": comp_s, "export": rep,
                                               "fps_plates": HOOK_FPS, "quality": "preview 16 spp"}, indent=1, default=str))
    print("hook", render_s, comp_s, rep.get("checks"), rep.get("size_mb"))


def hook_keywords():
    t1, t2 = word_at("элайнер", "S01"), word_at("почему", "S01")
    return [kw("СИДИТ ИДЕАЛЬНО.", -0.75, t2 + 1.9, "white", -0.5, size=64),          # readable from frame 1, no sound
            kw("ПОЧЕМУ|НЕ ПО ПЛАНУ", t2 - 0.45, 3.9 - t2 + 0.45, "white", 0.8, "question", 80),
            kw("ИСХОДНОЕ → ПЛАН", word_at("каждый", "S02") - 0.4, 3.0, "white", -0.5, size=62)]


def hook_labels(anchors):
    t_q = word_at("плану", "S01")
    return [lab(CAM0, "план к этому этапу · 11", (930, 1210), anchors["ghost_edge"], "ghost", "right", 34, t_q - 0.1, 2.2),
            lab(CAM0, "фрагмент каппы · схема", (110, 300), None, "white", "left", 26, -1.0, 4.9),
            lab(CAM0, "исходное · 11", (110, 300), anchors["edge"], "white", "left", 34, 4.3, 0.7)]


# ---- light animatic: hook plates + V2-I seating plates (×3) + keyframes with compositor push-in + voice ----------
SCENE_T = {"S02": (5.0, 8.9), "S03": (8.9, 11.6), "S06": (19.4, 22.8), "S07": (22.8, 25.5), "S08": (25.5, 29.6), "S09": (29.6, 33.1), "S10": (33.1, 36.8),
           "S11": (36.8, 41.2), "S12a": (41.2, 45.0), "S12": (45.0, 50.0)}
SYNC = {"S02": ("каждый", "S02"), "S03": ("несоответствие", "S02"), "S06": ("сила", "S06"), "S07": ("периодонтальную", "S07"), "S08": ("сжатия", "S08"), "S09": ("превращают", "S09"),
        "S10": ("постепенно", "S10"), "S11": ("серию", "S11"), "S12": ("дополнительные", "S12b")}   # headline while the term is defined


def animatic():
    d = OUT / "animatic"; d.mkdir(parents=True, exist_ok=True)
    rel = lambda p: "/" + str(Path(p).relative_to(ROOT))   # noqa: E731
    seat = ROOT / "outputs/benchmarks_v2/V2-I/plates_preview"; n_seat = len(list(seat.glob("*.png"))); fps_i = 15
    hookp = OUT / "hook" / "plates"; n_hook = len(list(hookp.glob("*.png")))
    def seg(t0, t1, a, b):                  # V2-I seconds t0..t1 over animatic a..b
        s0 = int(round(t0 * fps_i)); n = min(int(round((t1 - t0) * fps_i)) + 1, n_seat - s0)
        return {"frames": rel(seat) + "/%04d.png", "start": s0, "count": n, "from": a, "to": b}
    plates = [{"frames": rel(hookp) + "/%04d.png", "count": n_hook, "from": 0, "to": HOOK_S, "feather": HOOK_FEATHER},
              seg(4.6, 6.9, 11.6, 15.3), seg(6.9, 8.95, 15.3, 19.4)]      # S02/S03: macro keyframes (below)
    kws, labs = hook_keywords(), []
    _, _, anchors = s_seating("end")
    w = lambda t, sc: word_at(t, sc)        # noqa: E731
    kws = [k_ for k_ in kws if not k_["text"].startswith("ИСХОДНОЕ")]      # S02 keyword comes with its keyframe
    # captions belong to their own scene (visual QC A1): S04 deformation note 11.6–15.3, S05 distribution note from 15.3
    t_def = w("деформируется", "S04")
    kws += [kw("ЛОКАЛЬНАЯ ДЕФОРМАЦИЯ", t_def - 0.3, 15.0 - (t_def - 0.3), "target", -0.5, "underline", 58),
            kw(f"геометрическая подгонка ×{S.EXAG:g} · не расчёт (не МКЭ)", t_def + 0.3, 15.0 - (t_def + 0.3), "white", 0.4, size=28),
            kw("СИЛА НА ЗУБ", w("сила", "S04") - 0.3, w("реакцию", "S04") - 1.1 - (w("сила", "S04") - 0.3), "target", -0.5, size=62),
            kw("РЕАКЦИЯ ОПОРЫ", w("реакцию", "S04") - 0.6, 19.3 - w("реакцию", "S04") + 0.6, "reaction", -0.5, size=62),
            kw("сила и реакция · распределение — схема", w("сила", "S04") + 0.3, 19.3 - (w("сила", "S04") + 0.3), "white", 0.4, size=28)]
    labs += [lab(CAM0, "условная зона контакта", (110, 300), anchors["contact"], "contact", "left", 32, 14.4, 1.0)]
    for name, (a, b) in SCENE_T.items():
        src = name                                   # S12a: own smooth-crown plate (visual QC A2)
        plates.append(dict({"src": rel(KF / f"plate_{src}.png"), "from": a, "to": b, "zoom": [1.0, 1.06], "focus": [540, 860]},
                           **PLATE_OPTS.get(src, {})))
        if name == "S12a":
            t_g = w("гладкая", "S12a")
            kws.append(kw("СИСТЕМА СИЛ", t_g - 0.3, b - t_g + 0.15, "white", -0.5, size=66))
            kws.append(kw("гладкая коронка — не всегда достаточно", t_g + 0.5, b - t_g - 0.65, "white", 0.4, size=28))
            continue
        _, cam, k, L, bg, light = SCENES[name]()
        t_sync = w(*SYNC[name])
        for i, kk in enumerate(k):
            at = (t_sync - 0.35) if i == 0 else t_sync + 0.4   # headline on the spoken word, caption after it (QC A3)
            kws.append(dict(kk, at=round(at, 3), hold=round(b - at - 0.15, 3)))
        for LL in L:
            labs.append(dict(LL, at=round(a + 0.5, 3), hold=round(b - a - 0.7, 3)))
    spec = {"duration": DUR, "fps": 30, "background": "graphite", "top": True, "plates": plates, "keywords": kws,
            "labels": labs, "outro": {"start": OUTRO}, "pearl_spans": [list(SCENE_T["S09"])]}
    mp4, rep, comp_s = run_compositor("ep01_animatic", spec, d / "comp",
                                      "1.0,6.0,10.0,13.5,17.5,21.0,24.0,27.5,31.5,35.0,39.0,43.0,48.5,51.5",
                                      audio=VOICE / "voice_placed_53.wav")   # padded to DUR: encode uses -shortest
    (d / "report.json").write_text(json.dumps({"compose_encode_s": comp_s, "export": rep}, indent=1, default=str))
    print("animatic", comp_s, rep.get("checks"), rep.get("size_mb"))


if __name__ == "__main__":
    cmd = sys.argv[1] if len(sys.argv) > 1 else "keyframes"
    names = [a for a in sys.argv[2:] if a in SCENES] or list(SCENES)
    if cmd == "keyframes":
        keyframes(names)
    elif cmd == "recomposite":
        recomposite(names)
    elif cmd == "hook":
        hook()
    elif cmd == "animatic":
        animatic()
