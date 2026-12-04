#!/usr/bin/env python3
"""Benchmark G — 6 s test animation: aligner seating + local deformation (§37 G). NOT an educational film.

Geometry: aligner made for the PLANNED position (11 moved 0.25 mm lingual, illustrative stage), seated on the
ACTUAL teeth; the shell deforms where the actual crown intrudes (ck_aligner.deform_to_fit, geometric fit).
Deformation is exaggerated x4 for visibility and labelled as such on screen. No material model, no FEA.

    .venv-ck/bin/python scripts/bench_g_aligner_seat.py [--draft]
"""
from __future__ import annotations

import json
import subprocess
import sys
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[1]
sys.path[:0] = [str(ROOT / "engines" / e) for e in ("common", "dental-anatomy", "aligner", "biomechanics", "cinematic-render", "video-production")]
import ck_common as C  # noqa: E402
import ck_anatomy as A  # noqa: E402
import ck_aligner as AL  # noqa: E402
import ck_attachments as AT  # noqa: E402
import ck_forcesys as FS  # noqa: E402
import ck_scene as SC  # noqa: E402
import ck_export as EX  # noqa: E402

DRAFT = "--draft" in sys.argv
TEETH = [13, 12, 11, 21, 22, 23]
EXAG = 4.0
PLATE_FPS, SECONDS = 15, 6
N = PLATE_FPS * SECONDS
OUT = C.out_dir("benchmarks", "G")


def main():
    if "--compose-only" in sys.argv:          # reuse rendered plates (e.g. after a compositor/layout change)
        prev = json.loads((OUT / "G.json").read_text())
        return compose(prev["render_plates_s"], prev["aligner_qc"], prev["deformation"])
    planned = A.load_legacy_dentition(TEETH)
    planned[11].translate(buccal=-0.25)
    params = AL.AlignerParams(pitch_mm=0.15 if DRAFT else 0.12)
    shell, info, _ = AL.build_aligner(planned, [], params)
    actual = A.load_legacy_dentition(TEETH)
    fit, st = AL.deform_to_fit(shell, AL.teeth_field(actual, params.pitch_mm), params, exaggeration=EXAG)

    sc = SC.Scene("G")
    for t in actual.values():
        sc.add(t.mesh(), "natural_enamel")
    sc.add(shell, "clear_aligner_polymer")                 # object index len(TEETH)
    shape = sc.export_shape(fit, "fit")
    f = actual[11].frame()
    site = AT.site_on_tooth(actual[11], 0.45)
    arrow = FS.arrow(site.point + f["buccal"] * 7.5, -f["buccal"] * 6.5, "target", shaft_r=0.28, head_r=0.7, head_len=1.8)
    # scale keys act about the object origin (world 0) -> pre-centre the arrow and move it with a location key
    piv = arrow.centroid.copy(); arrow.apply_translation(-piv)
    sc.add(arrow, "semantic", color=FS.color("target"))   # object index len(TEETH)+1

    occl = -np.mean([t.frame()["apical"] for t in actual.values()], axis=0); occl /= np.linalg.norm(occl)
    up_b = (SC.TO_BLENDER[:3, :3] @ occl).tolist()
    lift = [c * 7.0 for c in up_b]
    i_sh, i_ar = len(TEETH), len(TEETH) + 1
    piv_b = SC.to_b(piv)
    anim = {"frame_count": N, "fps": PLATE_FPS, "keys": [
        {"object": i_sh, "location": [[0, lift], [8, lift], [45, [0, 0, 0]]],
         "shape": {"path": shape, "keys": [[0, 0.0], [38, 0.0], [52, 1.0]]}},
        {"object": i_ar, "location": [[0, piv_b]], "scale": [[0, 0.0], [56, 0.0], [64, 1.0]]},
    ]}
    tgt = actual[11].axis_point(actual[11].cej_y_mm * 0.55)
    cam = tgt + f["buccal"] * 95 + f["apical"] * -14 - f["distal"] * 32
    res = (540, 960)
    r = sc.render("outputs/benchmarks/G/plates", camera_loc=cam, target=tgt, lens_mm=95, resolution=res,
                  samples=12 if DRAFT else 20, animation=anim, max_bounces=6)
    if not r["ok"]:
        raise SystemExit(r["log"])
    compose(r["seconds"], info, st)


def compose(render_s, info, st):
    frames = sorted((OUT / "plates").glob("*.png"))
    spec = {"duration": SECONDS, "fps": 30, "background": "graphite", "top": True,
            "plates": [{"frames": "/outputs/benchmarks/G/plates/%04d.png", "count": len(frames), "from": 0, "to": SECONDS,
                        # soft mask: roots fade out before the top-line band, the incoming shell before the text rows
                        "feather": [480, 640]}],
            "keywords": [
                {"text": "ПОСАДКА КАППЫ", "at": 0.4, "hold": 2.2, "color": "white", "row": 0, "style": "kinetic"},
                {"text": "ДЕФОРМАЦИЯ ПЛАСТИКА", "at": 2.9, "hold": 1.6, "color": "target", "row": 0, "style": "underline"},
                {"text": "масштаб ×4 · иллюстрация", "at": 2.9, "hold": 2.7, "color": "white", "row": 1, "style": "kinetic", "size": 36},
                {"text": "СИЛА НА ЗУБ", "at": 4.6, "hold": 1.2, "color": "target", "row": 0, "style": "kinetic"}]}
    sp = ROOT / "projects/benchmarks/specs/G_aligner_seat.json"
    sp.write_text(json.dumps(spec, ensure_ascii=False, indent=1))
    rr = subprocess.run(["node", str(ROOT / "engines/video-production/render_shot.cjs"), str(sp.relative_to(ROOT)),
                         "--frames", "--stills", "1.0,3.6,5.4", "--out", "outputs/benchmarks/G/comp"], capture_output=True, text=True)
    if rr.returncode:
        raise SystemExit(rr.stderr)
    rep = EX.encode(OUT / "comp" / "frames", OUT / "G_aligner_seat_6s.mp4", preset="reels")
    summary = {"render_plates_s": render_s, "plates": len(frames), "aligner_qc": info, "deformation": st,
               "export": rep}
    (OUT / "G.json").write_text(json.dumps(summary, ensure_ascii=False, indent=1))
    print(json.dumps({k: summary[k] for k in ("render_plates_s", "plates", "deformation")}, ensure_ascii=False))
    print(json.dumps(rep["checks"]), rep["size_mb"], "MB")


if __name__ == "__main__":
    main()
