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


def incisal(m, ap):
    return m.vertices[np.argsort(m.vertices @ ap)[:80]].mean(0)


def tipped_11(frac):
    """Actual 11 tipped lingually (uncontrolled tipping, crown lingual / apex labial) so that the incisal edge moves
    `frac` of the way to the planned (display-scaled) position. Rotation centre: a SCHEMATIC point in the apical half
    of the root, never drawn (claim 20). Depiction guarded: single crown force -> tipping, not bodily."""
    ap = F11["apical"]; L = T11.length_mm; cej = T11.cej_y_mm
    crot = T11.axis_point(cej + 0.6 * (L - cej))
    load = FS.Load(G["patch"].centroid, -F11["buccal"]); F, M = FS.resultant([load], about=T11.axis_point(cej + 0.4 * (L - cej)))
    FS.assert_depiction("tipping", F, M)
    tooth = next(p["mesh"] for p in G["parts"] if p["label"] == "tooth 11")
    e0, eg = incisal(tooth, ap), incisal(G["ghost"], ap)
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
    L = [lab(cam, "план · 11", (930, 300), a["ghost_edge"], "ghost", "right", 34)]
    return sc, cam, k, L, "graphite", "graphite_master"


def S02():
    sc, cam, a = s_seating("plan")
    k = [kw("ИСХОДНОЕ → ПЛАН", row=-0.5, size=62), kw("каждый элайнер — следующий шаг плана", row=0.4, size=30)]
    L = [lab(cam, "исходное · 11", (110, 300), a["edge"], "white", "left", 34),
         lab(cam, "план · 11", (930, 300), a["ghost_edge"], "ghost", "right", 34)]
    return sc, cam, k, L, "graphite", "graphite_master"


def S03():
    sc, cam, a = s_seating("seat")
    k = [kw("НЕСООТВЕТСТВИЕ = АКТИВАЦИЯ", row=-0.5, size=56, color="target"),
         kw(f"шаг {S.STAGE_MM} мм · показан ×{S.EXAG:g} · иллюстрация", row=0.4, size=28)]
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
         lab(cam, "реакция опоры", (930, 300), G["actual"][21].frame()["origin"] + G["actual"][21].frame()["buccal"] * 3,
             "reaction", "right", 32)]
    return sc, cam, k, L, "graphite", "graphite_master"


def S06():
    """Re-hook: occlusal view (the lingual force and the lingual plan are both perpendicular to the view)."""
    parts = V.clinical(S.CTX, arches=("upper",))
    sc = SC.Scene("ep01_S06"); V.add_to_scene(sc, parts)
    sc.add(G["ghost"], "ghost", color=FS.color("ghost"), shadow=False, mat={"alpha": 0.5, "emit": 0.7})
    sc.add(G["fit"], S.MAT)
    force, _, c = S.arrows(G)
    sc.add(force, "semantic", color=FS.color("target"))
    pts = np.vstack([p["mesh"].vertices for p in parts if p["label"] in {f"tooth {t}" for t in (13, 12, 11, 21, 22, 23)}]
                    + [force.vertices])
    c0 = CAM.preset("occlusal_upper", S.FR, toward=pts.mean(0))
    v = S.FR.vec(0.35, -1.0, 0.0); v /= np.linalg.norm(v); c0.location = c0.target + v * 150   # slightly labial
    cam = CAM.fit(c0, pts, box=(90, 360, 990, 1330), fill=0.92)
    FS.assert_readable(-F11["buccal"], cam.location, cam.target, name="force (occlusal)")
    k = [kw("СИЛА ≠ ПЛАН", row=-0.5, size=72), kw("гарантии движения по плану нет", row=0.4, size=30)]
    L = [lab(cam, "план · 11", (930, 300), incisal(G["ghost"], F11["apical"]), "ghost", "right", 34),
         lab(cam, "сила", (110, 300), force.vertices.mean(0), "target", "left", 34)]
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


ZONE = {"compression": "#E56B52", "tension": "#BFD9F2"}       # display choice (owner decision pending)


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
    cam = CAM.fit(c0, pts, box=(260, 330, 820, 1340))
    hz = lambda z, q: z.vertices[np.argsort(-(z.vertices @ q))[:60]].mean(0)   # noqa: E731
    k = [kw("СЖАТИЕ · НАТЯЖЕНИЕ", row=-0.5, size=60), kw("неконтролируемый наклон · схема", row=0.4, size=28)]
    L = [lab(cam, "сжатие", (80, 330), hz(zones["compression"], -f["apical"] - f["buccal"]), ZONE["compression"], "left", 34),
         lab(cam, "натяжение", (930, 330), hz(zones["tension"], -f["apical"] + f["buccal"]), ZONE["tension"], "right", 34)]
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
    sc.add(G["ghost"], "ghost", color=FS.color("ghost"), shadow=False, mat={"alpha": 0.4, "emit": 0.7})
    for frac, a in ((0.0, 0.35), (0.33, 0.55)):
        sc.add(tipped_11(frac) if frac else tooth, "enamel", opacity=a)
    sc.add(tipped_11(0.66), "enamel")
    k = [kw("ПОСТЕПЕННО", row=-0.5, size=72), kw("шаги — схема · перемещение не мгновенное", row=0.4, size=28)]
    L = [lab(CAM0, "шаг за шагом", (110, 300), incisal(tipped_11(0.33), F11["apical"]), "white", "left", 34),
         lab(CAM0, "план", (930, 300), incisal(G["ghost"], F11["apical"]), "ghost", "right", 34)]
    return sc, CAM0, k, L, "graphite", "graphite_master"


def S11():
    """A series of aligners (copies of the planned-stage shell), each one step."""
    sc = SC.Scene("ep01_S11")
    ap = F11["apical"]; side = -F11["distal"]
    shells = []
    for i in range(4):
        sh = G["shell"].copy(); sh.apply_translation(-ap * (4.0 + 7.5 * i) + side * 3.0 * i)
        sc.add(sh, S.MAT); shells.append(sh)
    pts = np.vstack([s_.vertices for s_ in shells])
    v = 0.6 * F11["buccal"] - 0.5 * F11["distal"] - 0.35 * ap; v /= np.linalg.norm(v)
    cam = CAM.fit(CAM.Camera(pts.mean(0) + v * 150, pts.mean(0), 85, S.FR.up, "series"), pts, box=(90, 330, 990, 1340))
    k = [kw("СЕРИЯ ШАГОВ", row=-0.5, size=72), kw("каждый элайнер — небольшой шаг плана", row=0.4, size=28)]
    L = [lab(cam, f"{i + 1}", P(cam, s_.vertices[np.argmax(s_.vertices @ F11["distal"])]) + np.array([30, 0]), None,
             "white", "left", 40) for i, s_ in enumerate(shells)]
    return sc, cam, k, L, "graphite", "graphite_master"


def S12():
    """Limit of the smooth crown -> an attachment as an extra surface (no result promised)."""
    d = A.load_ds_dentition([13, 12, 11, 21, 22, 23], S.CTX)
    att = AT.place(d[11], "rect_horizontal")
    parts = V.clinical(S.CTX, arches=("upper",))
    sc = SC.Scene("ep01_S12"); V.add_to_scene(sc, parts)
    sc.add(att, "composite_attachment")
    surf, info = AT.active_surface(att, -d[11].frame()["buccal"])
    if len(surf.faces):
        surf.vertices = surf.vertices + surf.vertex_normals * 0.03
        sc.add(surf, "semantic_flat", color=FS.color("contact"), shadow=False)
    pts = np.vstack([p["mesh"].vertices for p in parts if p["label"] in ("tooth 12", "tooth 11", "tooth 21")])
    c0 = CAM.preset("attachment_macro", S.FR, toward=d[11].frame()["origin"])
    cam = CAM.fit(c0, pts, box=(110, 360, 970, 1330))
    k = [kw("АТТАЧМЕНТЫ", row=-0.5, size=72, color="target"), kw("дополнительные поверхности · Эпизод 02", row=0.4, size=30)]
    L = [lab(cam, "аттачмент", (930, 300), att.centroid, "white", "right", 34)]
    return sc, cam, k, L, "graphite", "graphite_master"


SCENES = {f"S{i:02d}": globals()[f"S{i:02d}"] for i in range(1, 13)}


# ---- render + composite -------------------------------------------------------------------------------------
def composite(name, plate, keywords, labels, background, out_dir, t=2.5):
    spec = {"duration": 4, "fps": 30, "background": background, "top": True,
            "plates": [{"src": "/" + str(Path(plate).relative_to(ROOT))}], "keywords": keywords, "labels": labels}
    sp = SPECS / f"{name}.json"; sp.write_text(json.dumps(spec, ensure_ascii=False, indent=1))
    r = subprocess.run(["node", str(ROOT / "engines/video-production/render_shot.cjs"), str(sp.relative_to(ROOT)),
                        "--stills", str(t), "--out", str(out_dir.relative_to(ROOT))], capture_output=True, text=True)
    src = out_dir / f"still_{t:.2f}s.png"
    if r.returncode or not src.exists():
        raise RuntimeError(r.stderr[-1500:])
    final = out_dir / f"{name}.png"; src.replace(final)
    return final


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


if __name__ == "__main__":
    cmd = sys.argv[1] if len(sys.argv) > 1 else "keyframes"
    names = [a for a in sys.argv[2:] if a in SCENES] or list(SCENES)
    if cmd == "keyframes":
        keyframes(names)
