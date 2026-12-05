#!/usr/bin/env python3
"""Master Visual Benchmark (§37): demonstration plates for approving the visual standard.
NOT educational films. Every plate is composited with the legacy brand kit (top line, background).

    .venv-ck/bin/python scripts/run_benchmarks.py [A B C D E F H] [--draft]
Outputs: outputs/benchmarks/<X>/ (plate.png, final.png) + outputs/benchmarks/benchmarks.json
"""
from __future__ import annotations

import json
import subprocess
import sys
import time
from pathlib import Path

import numpy as np
import trimesh

ROOT = Path(__file__).resolve().parents[1]
sys.path[:0] = [str(ROOT / "engines" / e) for e in ("common", "dental-anatomy", "aligner", "biomechanics", "cinematic-render")]
import ck_common as C  # noqa: E402
import ck_anatomy as A  # noqa: E402
import ck_aligner as AL  # noqa: E402
import ck_attachments as AT  # noqa: E402
import ck_forcesys as FS  # noqa: E402
import ck_scene as SC  # noqa: E402

DRAFT = "--draft" in sys.argv
RES = (540, 960) if DRAFT else (1080, 1920)
# Anatomy box: between the top-line band (~200 px) and the keyword rows (1420 px); plates fade out at its edges.
BOX = (0, 250, 1080, 1130)
BOX_RES = (540, 565) if DRAFT else (1080, 1130)
BOX_FEATHER = [110, 120]
SPP = 32 if DRAFT else 96
OUT = C.out_dir("benchmarks")
SPECS = ROOT / "projects" / "benchmarks" / "specs"
SPECS.mkdir(parents=True, exist_ok=True)
results = {}


def composite(name, plate, keywords=(), background="graphite", t=1.2, plate_box=(0, 0, 1080, 1920), feather=None):
    x, y, w, h = plate_box
    pl = {"src": "/" + str(Path(plate).relative_to(ROOT)), "x": x, "y": y, "w": w, "h": h}
    if feather:
        pl["feather"] = feather
    spec = {"duration": 3, "fps": 30, "background": background, "top": True,
            "plates": [pl],
            "keywords": list(keywords)}
    sp = SPECS / f"{name}.json"
    sp.write_text(json.dumps(spec, ensure_ascii=False, indent=1))
    d = OUT / name.split("_")[0]
    r = subprocess.run(["node", str(ROOT / "engines/video-production/render_shot.cjs"), str(sp.relative_to(ROOT)),
                        "--stills", str(t), "--out", str(d.relative_to(ROOT))], capture_output=True, text=True)
    src = d / f"still_{t:.2f}s.png"
    final = d / f"{name}.png"
    if r.returncode == 0 and src.exists():
        src.replace(final)
        return str(final.relative_to(ROOT))
    raise RuntimeError(r.stderr[-1500:])


def kw(text, color="white", row=0, style="kinetic", size=None):
    k = {"text": text, "at": 0.2, "hold": 10, "color": color, "row": row, "style": style}
    if size:
        k["size"] = size
    return k


def run(name, fn):
    t0 = time.time()
    try:
        info = fn()
        results[name] = {"status": "DONE", "seconds": round(time.time() - t0, 1), **info}
    except Exception as e:  # noqa: BLE001
        results[name] = {"status": "FAILED", "error": f"{type(e).__name__}: {e}"[-1500:]}
    print(name, json.dumps(results[name], ensure_ascii=False)[:400])


# ---------------------------------------------------------------------------------------------------
def bench_A():
    """Full dentition in CK style: dental-scope teeth + gingiva (BodyParts3D, CC BY-SA 2.1 JP)."""
    ctx = A.load_ds_context()
    sc = SC.Scene("A")
    for k, m in ctx.items():
        if k.startswith("tooth-"):
            sc.add(m, "natural_enamel")
    sc.add(ctx["gingiva-upper"], "gingiva").add(ctx["gingiva-lower"], "gingiva")
    c = (ctx["tooth-11"].centroid + ctx["tooth-41"].centroid) / 2
    plate = "outputs/benchmarks/A/plate.png"
    r = sc.render(plate, camera_loc=c + [40, 6, 150], target=c + [0, -1, 0], lens_mm=60, resolution=BOX_RES, samples=SPP)
    if not r["ok"]:
        raise RuntimeError(r["log"])
    final = composite("A_dentition", ROOT / plate, [kw("CK DENTAL ANATOMY", "white", 0, size=56),
                                                     kw("schematic · BodyParts3D atlas", "white", 1, size=34)],
                       plate_box=BOX, feather=BOX_FEATHER)
    return {"render_s": r["seconds"], "final": final, "notes": "third molars derived in source; atlas specimen, not a patient"}


def bench_B():
    """Macro: upper central incisor with a clear aligner (procedural shell, ILLUSTRATIVE)."""
    d = A.load_legacy_dentition([13, 12, 11, 21, 22, 23])
    att = [AT.place(d[11], "rect_horizontal"), AT.place(d[21], "rect_horizontal")]
    shell, info, _ = AL.build_aligner(d, att, AL.AlignerParams(pitch_mm=0.12 if not DRAFT else 0.18))
    sc = SC.Scene("B")
    for t in d.values():
        sc.add(t.mesh(), "natural_enamel")
    for a in att:
        sc.add(a, "composite_attachment")
    sc.add(shell, "clear_aligner_polymer")
    f = d[11].frame()
    tgt = d[11].axis_point(d[11].cej_y_mm * 0.45)
    cam = tgt + f["buccal"] * 95 + f["apical"] * -10 - f["distal"] * 30
    plate = "outputs/benchmarks/B/plate.png"
    r = sc.render(plate, camera_loc=cam, target=tgt, lens_mm=100, resolution=BOX_RES, samples=SPP + 64, fstop=2.8)
    if not r["ok"]:
        raise RuntimeError(r["log"])
    final = composite("B_macro_aligner", ROOT / plate, [kw("ELASTIC SHELL", "target", 0, size=60),
                                                        kw("illustrative geometry", "white", 1, size=34)],
                       plate_box=BOX, feather=BOX_FEATHER)
    return {"render_s": r["seconds"], "final": final, "aligner_qc": info}


def bench_C():
    """Section: tooth 11 layers (modeled) + PDL + alveolar bone (derived) cut through the long axis."""
    layers = A.load_layered_tooth(11)
    ctx = A.load_ds_context()
    t11 = ctx["tooth-11"]
    # sagittal plane through the tooth centroid, normal = patient's left-right (X)
    o = t11.centroid.copy(); n = np.array([1.0, 0, 0])
    sc = SC.Scene("C")
    mat = {"enamel": "natural_enamel", "dentin-coronal": "dentin", "dentin-radicular": "dentin", "cementum": "cementum",
           "pdl": "pdl", "pulp-chamber": "pulp", "canal-single": "pulp"}
    for name, m in layers.items():
        cut = A.halfspace_cut(m, o, n) if m.is_volume else A.open_slice(m, o, n)
        sc.add(cut, mat.get(name, "dentin"))
    bone = ctx["maxillary-alveolar-process-right"]
    bone_cut = A.open_slice(bone, o, n)
    sc.add(bone_cut, "cortical_bone")
    g = A.open_slice(ctx["gingiva-upper"], o, n)
    sc.add(g, "gingiva")
    cam = o + np.array([-80, -2, 6])
    plate = "outputs/benchmarks/C/plate.png"
    r = sc.render(plate, camera_loc=cam, target=o + [0, 1.0, 0], lens_mm=85, resolution=BOX_RES, samples=SPP)
    if not r["ok"]:
        raise RuntimeError(r["log"])
    final = composite("C_section", ROOT / plate, [kw("PDL · BONE · ROOT", "white", 0, size=58),
                                                  kw("internal layers: modeled, approximate", "white", 1, size=32)],
                      plate_box=BOX, feather=BOX_FEATHER)
    return {"render_s": r["seconds"], "final": final,
            "limits": "Layers are dental-scope 'modeled' approximations; bone is 'derived' (4 mm around roots); section caps on bone/gingiva not closed (open meshes)."}


def bench_D():
    """Three universal attachments: horizontal rectangle (13), vertical rectangle (12), beveled (11)."""
    d = A.load_legacy_dentition([13, 12, 11, 21])
    atts = [AT.place(d[13], "rect_horizontal"), AT.place(d[12], "rect_vertical"), AT.place(d[11], "beveled")]
    bonds = {a.metadata["ck_kind"]: AT.check_bond(d[a.metadata["ck_tooth"]].mesh(), a) for a in atts}
    sc = SC.Scene("D")
    for t in d.values():
        sc.add(t.crown(extra_mm=3), "natural_enamel")
    for a in atts:
        sc.add(a, "composite_attachment", color="#F6F1E4")
    f = d[12].frame()
    tgt = d[12].axis_point(d[12].cej_y_mm * 0.5)
    cam = tgt + f["buccal"] * 110 - f["distal"] * 25 + f["apical"] * -12
    plate = "outputs/benchmarks/D/plate.png"
    r = sc.render(plate, camera_loc=cam, target=tgt, lens_mm=85, resolution=RES, samples=SPP)
    if not r["ok"]:
        raise RuntimeError(r["log"])
    final = composite("D_attachments", ROOT / plate, [kw("3 UNIVERSAL ATTACHMENTS", "white", 0, size=56),
                                                      kw("horizontal · vertical · beveled", "target", 1, size=40)])
    return {"render_s": r["seconds"], "final": final, "bond_check": bonds, "dims": "ILLUSTRATIVE defaults"}


def bench_E():
    """Force & moment on 11: single crown force -> moment about the CR (statics bookkeeping, ILLUSTRATIVE CR)."""
    t = A.load_legacy_tooth(11)
    f = t.frame()
    site = AT.site_on_tooth(t, 0.5)
    L = t.length_mm
    cr = t.axis_point(t.cej_y_mm + (L - t.cej_y_mm) * 0.4)   # ILLUSTRATIVE: 40 % of root length apical to CEJ
    F = -f["buccal"] * 1.0                                   # 1 N lingual (illustrative magnitude)
    Fn, M = FS.resultant([FS.Load(site.point, F)], about=cr)
    movement = FS.classify_movement(Fn, M)
    sc = SC.Scene("E")
    sc.add(t.mesh(), "natural_enamel", opacity=1.0)
    sc.add(FS.arrow(site.point + f["buccal"] * 9.5, F * 8.5, "target", shaft_r=0.32, head_r=0.8, head_len=2.0), "semantic", color=FS.color("target"))
    sc.add(FS.moment_arc(cr, M / np.linalg.norm(M), radius=4.5, sweep_deg=250, start_dir=f["buccal"]), "semantic", color=FS.color("moment"))
    sc.add(FS.marker(cr, "cr", 0.7), "semantic", color=FS.color("cr"))
    tip = [t.point([0, 0, 0])]
    for a in np.linspace(0, 8, 12):
        tt = A.load_legacy_tooth(11); tt.rotate("torque", -a, about=cr); tip.append(tt.axis_point(0))
    sc.add(FS.dashed_path(np.array(tip), "target"), "semantic", color=FS.color("target"))
    tgt = t.axis_point(L * 0.45)
    cam = tgt + f["distal"] * -95 + f["buccal"] * 22
    plate = "outputs/benchmarks/E/plate.png"
    r = sc.render(plate, camera_loc=cam, target=tgt, lens_mm=70, resolution=RES, samples=SPP)
    if not r["ok"]:
        raise RuntimeError(r["log"])
    final = composite("E_force_moment", ROOT / plate, [kw("FORCE → MOMENT", "moment", 0, size=60),
                                                       kw("one crown force = tipping, not bodily", "white", 1, size=36)])
    return {"render_s": r["seconds"], "final": final, "statics": {"F_N": Fn.round(3).tolist(), "M_Nmm_at_CR": M.round(2).tolist(),
            "movement_class": movement, "cr_level": "ILLUSTRATIVE (40 % root length from estimated CEJ)"}}


def bench_F():
    """Same scene (dentition close-up) in graphite and pearl lighting."""
    ctx = A.load_ds_context()
    out = {}
    for light in ("graphite", "pearl"):
        sc = SC.Scene(f"F_{light}")
        # close-up without bone: trim root tips just under the local labial gingiva (they would otherwise poke through
        # the soft tissue). Display crop only; the full roots exist in the model.
        gv = ctx["gingiva-upper"].vertices
        for k in ("tooth-13", "tooth-12", "tooth-11", "tooth-21", "tooth-22", "tooth-23"):
            t = ctx[k]
            near = (abs(gv[:, 0] - t.centroid[0]) < 3) & (gv[:, 2] > t.centroid[2])   # labial gingiva over this tooth
            g_top = float(gv[near][:, 1].max()) - 1.5
            sc.add(A.halfspace_cut(t, [0, g_top, 0], [0, -1, 0]), "natural_enamel")
        sc.add(ctx["gingiva-upper"], "gingiva")
        c = ctx["tooth-11"].centroid / 2 + ctx["tooth-21"].centroid / 2
        plate = f"outputs/benchmarks/F/plate_{light}.png"
        r = sc.render(plate, camera_loc=c + [0, -9, 118], target=c + [0, -5, 0], lens_mm=85, resolution=BOX_RES,
                      samples=SPP, lighting=light)
        if not r["ok"]:
            raise RuntimeError(r["log"])
        out[light] = composite(f"F_{light}", ROOT / plate, [kw(f"{light.upper()} SCENE", "white" if light == "graphite" else "anchorage", 0, size=56)],
                               background=light, plate_box=BOX, feather=BOX_FEATHER)
    return {"finals": out, "notes": "root tips trimmed 1.5 mm under the local labial gingiva top for the close-up (display crop)"}


def bench_H():
    spec = SPECS / "H_headlines.json"
    r = subprocess.run(["node", str(ROOT / "engines/video-production/render_shot.cjs"), str(spec.relative_to(ROOT)),
                        "--stills", "1.6,4.4,7.6", "--out", "outputs/benchmarks/H"], capture_output=True, text=True)
    if r.returncode:
        raise RuntimeError(r.stderr)
    return {"finals": [f"outputs/benchmarks/H/still_{t}s.png" for t in ("1.60", "4.40", "7.60")],
            "variants": ["kinetic (legacy kinetic.js envelope)", "underline accent", "two-line clinical question"]}


if __name__ == "__main__":
    wanted = [a for a in sys.argv[1:] if not a.startswith("--")] or list("ABCDEFH")
    for x in wanted:
        run(x, globals()[f"bench_{x}"])
    rp = OUT / "benchmarks.json"
    old = json.loads(rp.read_text()) if rp.exists() else {}
    old.update(results)
    rp.write_text(json.dumps(old, ensure_ascii=False, indent=1))
