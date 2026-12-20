#!/usr/bin/env python3
"""CK BIOMECHANICS STUDIO — primary technical tests 01–15 (§36) + engine self-tests.

    .venv-ck/bin/python tests/run_tests.py            # all
    .venv-ck/bin/python tests/run_tests.py 06 14      # selected
    .venv-ck/bin/python tests/run_tests.py --no-render  # skip Blender stills (geometry checks only)
Writes outputs/tests/<NN>/... and outputs/tests/report.json; prints PASS / FAIL / BLOCKED per test.
"""
from __future__ import annotations

import json
import re
import subprocess
import sys
import time
import traceback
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

RENDER = "--no-render" not in sys.argv
OUT = C.out_dir("tests")
REPORT = OUT / "report.json"
results: dict[str, dict] = json.loads(REPORT.read_text()) if REPORT.exists() else {}


class Blocked(Exception):
    pass


def rel(p) -> str:
    return str(Path(p).resolve().relative_to(ROOT))


def still(name, sc: SC.Scene, cam, tgt, lens=85, lighting="graphite", samples=16):
    if not RENDER:
        return None
    out = f"outputs/tests/{name}.png"
    r = sc.render(out, camera_loc=cam, target=tgt, lens_mm=lens, lighting=lighting, resolution=(360, 640),
                  samples=samples, transparent=False)
    if not r["ok"]:
        raise RuntimeError("render failed: " + r["log"])
    return out


def test(num, title, tool):
    def deco(fn):
        def run():
            t0 = time.time()
            rec = {"title": title, "tool": tool}
            try:
                res = fn() or {}
                status = "PASS" if res.pop("_ok", True) else "FAIL"
                rec.update(status=status, result=res, errors=None)
            except Blocked as e:
                rec.update(status="BLOCKED", result=None, errors=str(e))
            except Exception as e:  # noqa: BLE001
                rec.update(status="FAIL", result=None, errors=f"{type(e).__name__}: {e}\n{traceback.format_exc()[-1200:]}")
            rec["seconds"] = round(time.time() - t0, 1)
            results[num] = rec
            print(f"{rec['status']:8s} Test {num} — {title} ({rec['seconds']} s)")
            if rec["status"] != "PASS" and rec["errors"]:
                print("   ", rec["errors"].splitlines()[0][:300])
        run.num = num
        return run
    return deco


# ---------------------------------------------------------------------------------------------------
@test("01", "Load an anatomically correct tooth", "ck_anatomy (legacy ck-assets, Z-Anatomy CC BY-SA 4.0) + trimesh")
def t01():
    t = A.load_legacy_tooth(11)
    man = json.loads((C.LEGACY_ASSETS / "anatomy/teeth/zanatomy/11/manifest.json").read_text())
    m = t.mesh()
    ok = m.is_watertight and m.volume > 0 and man["validation"]["status"] == "PASS"
    sc = SC.Scene("t01"); sc.add(m, "natural_enamel")
    f = t.frame(); tgt = t.axis_point(t.length_mm / 2)
    img = still("01_tooth11", sc, tgt + f["buccal"] * 75, tgt, lens=70)
    return {"_ok": ok, "fdi": 11, "length_mm": round(t.length_mm, 2), "watertight": m.is_watertight,
            "validation": man["validation"]["status"], "reference": man["validation"]["reference"],
            "output": img, "limits": man["limits"]}


@test("02", "Load a full dentition", "ck_anatomy: legacy dentition (28) + dental-scope core (32, BodyParts3D)")
def t02():
    d = A.load_legacy_dentition()
    ctx = A.load_ds_context()
    ds_teeth = [k for k in ctx if k.startswith("tooth-")]
    ok = len(d) == 28 and len(ds_teeth) == 32 and all(t.mesh().is_watertight for t in d.values())
    sc = SC.Scene("t02")
    for k in ds_teeth:
        sc.add(ctx[k], "natural_enamel")
    c = (ctx["tooth-11"].centroid + ctx["tooth-41"].centroid) / 2
    img = still("02_dentition", sc, c + [45, 10, 130], c, lens=55)
    return {"_ok": ok, "legacy_teeth": len(d), "dental_scope_teeth": len(ds_teeth), "output": img,
            "limits": "legacy source has no third molars; dental-scope third molars are derived copies (schematic)"}


@test("03", "Individual control of one tooth", "ck_anatomy.Tooth.translate/rotate (rigid pose about a chosen centre)")
def t03():
    d = A.load_legacy_dentition([12, 11, 21, 22])
    before = {k: t.mesh().centroid.copy() for k, t in d.items()}
    t = d[11]
    cr = t.axis_point(t.cej_y_mm + (t.length_mm - t.cej_y_mm) * 0.4)   # ILLUSTRATIVE CR
    t.translate(buccal=-1.0).rotate("tip", 5, about=cr).rotate("torque", -8, about=cr).rotate("rotation", 10, about=cr)
    moved = float(np.linalg.norm(t.mesh().centroid - before[11]))
    others = max(float(np.linalg.norm(d[k].mesh().centroid - before[k])) for k in (12, 21, 22))
    sc = SC.Scene("t03")
    for k, tt in d.items():
        sc.add(tt.mesh(), "natural_enamel")
    ghost = A.load_legacy_dentition([11])[11]
    sc.add(ghost.mesh(), "ghost")
    f = A.load_legacy_dentition([11])[11].frame(); tgt = ghost.axis_point(ghost.length_mm * 0.4)
    img = still("03_individual_control", sc, tgt + f["buccal"] * 90 - f["distal"] * 10, tgt, lens=60)
    return {"_ok": moved > 0.5 and others == 0.0, "tooth_11_centroid_shift_mm": round(moved, 3),
            "max_shift_other_teeth_mm": others, "ops": "translate 1 mm lingual, tip 5°, torque −8°, rotation 10° about ILLUSTRATIVE CR",
            "output": img}


@test("04", "Root visualisation", "dental-scope teeth + gingiva (opacity 0.35) in Blender Cycles")
def t04():
    ctx = A.load_ds_context()
    sc = SC.Scene("t04")
    for k in ("tooth-13", "tooth-12", "tooth-11", "tooth-21", "tooth-22", "tooth-23"):
        sc.add(ctx[k], "natural_enamel")
    sc.add(ctx["gingiva-upper"], "gingiva", opacity=0.35)
    c = ctx["tooth-11"].centroid / 2 + ctx["tooth-21"].centroid / 2
    img = still("04_roots", sc, c + [0, 2, 120], c + [0, 3, 0], lens=70, samples=24)
    roots = {k: round(float(ctx[k].extents[1]), 1) for k in ("tooth-11", "tooth-13")}
    return {"output": img, "tooth_height_mm": roots, "limits": "gingiva transparency is a render setting; root forms are atlas specimen"}


@test("05", "Anatomical section", "ck_anatomy.halfspace_cut (manifold3d) on dental-scope tooth layers")
def t05():
    layers = A.load_layered_tooth(11)
    o = layers["enamel"].bounds.mean(0); n = np.array([1.0, 0, 0])
    cuts = {k: A.halfspace_cut(m, o, n) for k, m in layers.items()}
    ok = all(c.is_watertight for c in cuts.values())
    seg = A.section(layers["dentin-radicular"], o, n)[1]
    sc = SC.Scene("t05")
    mat = {"enamel": "natural_enamel", "dentin-coronal": "dentin", "dentin-radicular": "dentin", "cementum": "cementum",
           "pdl": "pdl", "pulp-chamber": "pulp", "canal-single": "pulp"}
    for k, c in cuts.items():
        sc.add(c, mat.get(k, "dentin"))
    img = still("05_section", sc, o + [-70, 0, 0], o, lens=70, samples=24)
    return {"_ok": ok, "layers": list(cuts), "capped_watertight": ok, "outline_segments": int(len(seg)), "output": img,
            "limits": "dental-scope internal layers are 'modeled' approximations (not measured)"}


@test("06", "Clear aligner shell", "ck_aligner.build_aligner (voxel SDF + VTK flying edges), upper arch 14 teeth")
def t06():
    d = A.load_legacy_dentition(A.UPPER)
    shell, info, _ = AL.build_aligner(d, [], AL.AlignerParams(pitch_mm=0.15))
    ply = OUT / "06_aligner_upper.ply"; shell.export(ply)
    shell_s, info_s, _ = AL.build_aligner(A.load_legacy_dentition([13, 12, 11, 21, 22, 23]), [], AL.AlignerParams(trim="straight", pitch_mm=0.15))
    ok = all(info[k] for k in ("watertight", "winding_consistent", "outward_normals", "single_shell", "manifold_no_self_intersection")) \
        and abs(info["wall_thickness_est_mm"] - 0.6) < 0.05
    sc = SC.Scene("t06")
    for t in d.values():
        sc.add(t.mesh(), "natural_enamel")
    sc.add(shell, "clear_aligner_polymer")
    c = np.mean([t.mesh().centroid for t in d.values()], axis=0)
    img = still("06_aligner", sc, c + [0, -95, 40], c + [0, -8, 0], lens=50, samples=32)
    return {"_ok": ok, "qc_scalloped_full_arch": info, "qc_straight_trim_segment": {k: info_s[k] for k in ("watertight", "single_shell", "wall_thickness_est_mm")},
            "mesh": rel(ply), "output": img}


def _att_test(kind, fdi):
    d = A.load_legacy_dentition([fdi])
    a = AT.place(d[fdi], kind)
    bond = AT.check_bond(d[fdi].mesh(), a)
    ok = bond["watertight"] and bond["embedded_volume_mm3"] > 0.1 and bond["protruding_volume_mm3"] > 1.0
    p = OUT / f"att_{kind}.ply"; a.export(p)
    shell, info, _ = AL.build_aligner(d, [a], AL.AlignerParams(pitch_mm=0.12))
    pocket_ok = info["watertight"] and info["single_shell"]
    sc = SC.Scene(f"t_{kind}")
    sc.add(d[fdi].crown(extra_mm=3), "natural_enamel"); sc.add(a, "composite_attachment")
    f = d[fdi].frame(); tgt = d[fdi].axis_point(d[fdi].cej_y_mm * 0.5)
    img = still(f"att_{kind}", sc, tgt + f["buccal"] * 45 - f["distal"] * 12, tgt, lens=85)
    return {"_ok": ok and pocket_ok, "tooth": fdi, "bond": bond, "dims_mm": a.metadata["ck_dims"],
            "aligner_with_pocket": {k: info[k] for k in ("watertight", "single_shell", "wall_thickness_est_mm")},
            "mesh": rel(p), "output": img, "limits": "ILLUSTRATIVE generic dimensions, not a manufacturer design"}


@test("07", "Horizontal rectangular attachment", "ck_attachments.place('rect_horizontal') + aligner pocket")
def t07():
    return _att_test("rect_horizontal", 13)


@test("08", "Vertical rectangular attachment", "ck_attachments.place('rect_vertical') + aligner pocket")
def t08():
    return _att_test("rect_vertical", 12)


@test("09", "Beveled attachment", "ck_attachments.place('beveled') + aligner pocket")
def t09():
    return _att_test("beveled", 11)


def _force_scene(name, with_moment):
    t = A.load_legacy_tooth(11)
    f = t.frame(); site = AT.site_on_tooth(t, 0.5)
    cr = t.axis_point(t.cej_y_mm + (t.length_mm - t.cej_y_mm) * 0.4)
    F = -f["buccal"]
    Fn, M = FS.resultant([FS.Load(site.point, F)], about=cr)
    sc = SC.Scene(name); sc.add(t.mesh(), "natural_enamel")
    sc.add(FS.arrow(site.point + f["buccal"] * 9, F * 8, "target"), "semantic", color=FS.color("target"))
    sc.add(FS.marker(cr, "cr"), "semantic", color=FS.color("cr"))
    if with_moment:
        sc.add(FS.moment_arc(cr, M / np.linalg.norm(M), 4.0, 250, start_dir=f["buccal"]), "semantic", color=FS.color("moment"))
    tgt = t.axis_point(t.length_mm * 0.45)
    img = still(name, sc, tgt - f["distal"] * 90 + f["buccal"] * 20, tgt, lens=70)
    return Fn, M, img


@test("10", "Force vector visualisation", "ck_forcesys.arrow (semantic colour from config/brand.json)")
def t10():
    Fn, M, img = _force_scene("10_force", False)
    return {"F_N": Fn.round(3).tolist(), "colour": FS.color("target"), "output": img, "level": "ILLUSTRATIVE magnitude (1 N)"}


@test("11", "Moment visualisation", "ck_forcesys.moment_arc + resultant/classify (STATICS bookkeeping)")
def t11():
    Fn, M, img = _force_scene("11_moment", True)
    cls = FS.classify_movement(Fn, M)
    blocked = False
    try:
        FS.assert_depiction("bodily", Fn, M)
    except ValueError:
        blocked = True
    return {"_ok": blocked and cls == "rotation_plus_translation", "M_Nmm_at_CR": M.round(2).tolist(), "movement_class": cls,
            "guard_blocks_false_bodily_depiction": blocked, "colour": FS.color("moment"), "output": img,
            "level": "STATICS about an ILLUSTRATIVE CR (40 % root length)"}


def _shot(spec: dict, name: str, args: list[str]) -> subprocess.CompletedProcess:
    sp = ROOT / "projects/benchmarks/specs" / f"test_{name}.json"
    sp.parent.mkdir(parents=True, exist_ok=True)
    sp.write_text(json.dumps(spec, ensure_ascii=False, indent=1))
    r = subprocess.run(["node", str(ROOT / "engines/video-production/render_shot.cjs"), rel(sp), "--out", f"outputs/tests/{name}"] + args,
                       capture_output=True, text=True)
    if r.returncode:
        raise RuntimeError(r.stderr[-1500:])
    return r


SYNC_WORDS = [("ЭЛАЙНЕР", 0.6), ("СОЗДАЁТ", 1.5), ("СИЛУ", 2.4), ("ЗУБ", 3.6)]


@test("12", "Kinetic typography", "compositor.js + legacy ck-core/web/kinetic.js (keywordState) in Chromium")
def t12():
    spec = {"duration": 3, "fps": 30, "background": "graphite", "plates": [],
            "keywords": [{"text": "ГЕОМЕТРИЧЕСКОЕ", "at": 0.5, "hold": 1.0, "color": "white", "row": 0},
                         {"text": "НЕСООТВЕТСТВИЕ", "at": 0.9, "hold": 1.0, "color": "target", "row": 1}]}
    _shot(spec, "12_kinetic", ["--frames", "--stills", "0.55,0.9,1.6"])
    st = json.loads((OUT / "12_kinetic/states.json").read_text())
    first_vis = [next(s["t"] for s in st if s["keywords"][i]["alpha"] > 0) for i in range(2)]
    ok = abs(first_vis[0] - (0.5 - 0.06)) <= 1 / 30 + 1e-6 and abs(first_vis[1] - (0.9 - 0.06)) <= 1 / 30 + 1e-6
    return {"_ok": ok, "first_visible_s": [round(x, 3) for x in first_vis], "expected_s (at − pre 0.06)": [0.44, 0.84],
            "output": "outputs/tests/12_kinetic/still_0.90s.png", "frames": len(st)}


@test("13", "Brand headline (top line + outro)", "legacy brand.js drawOutro / caption.js drawTopCaption via compositor")
def t13():
    spec = {"duration": 4, "fps": 30, "background": "graphite", "plates": [], "outro": {"start": 0.5},
            "keywords": [{"text": "CK BIOMECHANICS", "at": 0.1, "hold": 0.3, "color": "white"}]}
    _shot(spec, "13_brand", ["--stills", "0.2,3.4"])
    return {"output": ["outputs/tests/13_brand/still_0.20s.png", "outputs/tests/13_brand/still_3.40s.png"],
            "source": "legacy ck-core/web/brand.js (protected, imported not copied)"}


def _beeps(path: Path, onsets, dur):
    parts = []
    for i, t in enumerate(onsets):
        parts.append(f"sine=f=880:d=0.12:r=48000,adelay={int(t*1000)}|{int(t*1000)},apad=whole_dur={dur}[a{i}]")
    mix = ";".join(parts) + ";" + "".join(f"[a{i}]" for i in range(len(onsets))) + f"amix=inputs={len(onsets)}:normalize=0,pan=stereo|c0=c0|c1=c0[out]"
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-filter_complex", mix, "-map", "[out]", "-t", str(dur), str(path)], check=True)


@test("14", "Text ↔ audio synchronisation", "compositor (word onsets) + ffmpeg (beep track, silencedetect) + pixel onset analysis")
def t14():
    dur = 5
    spec = {"duration": dur, "fps": 30, "background": "graphite", "plates": [], "top": False,
            "keywords": [{"text": w, "at": t, "hold": 0.5, "out": 0.2, "color": "white", "row": 0} for w, t in SYNC_WORDS]}
    _shot(spec, "14_sync", ["--frames"])
    wav = OUT / "14_sync/voice_stub.wav"
    _beeps(wav, [t for _, t in SYNC_WORDS], dur)
    mp4 = OUT / "14_sync/sync_test.mp4"
    rep = EX.encode(OUT / "14_sync/frames", mp4, audio=wav, preset="reels")
    # audio onsets from the ENCODED file
    r = subprocess.run(["ffmpeg", "-i", str(mp4), "-af", "silencedetect=n=-40dB:d=0.05", "-f", "null", "-"], capture_output=True, text=True)
    a_on = [float(x) for x in re.findall(r"silence_end: ([0-9.]+)", r.stderr)][:len(SYNC_WORDS)]
    # visual onsets from the ENCODED file: mean luma of the keyword row
    raw = subprocess.run(["ffmpeg", "-loglevel", "error", "-i", str(mp4), "-vf", "crop=1080:200:0:1300,scale=108:20,format=gray",
                          "-f", "rawvideo", "-"], capture_output=True).stdout
    fr = np.frombuffer(raw, np.uint8).reshape(-1, 20, 108).mean(axis=(1, 2))
    base = float(np.median(fr[:10]))
    # visual onset = first frame at 50 % of the word's peak contrast (independent of word length)
    v_on = []
    for _, t in SYNC_WORDS:
        i0, i1 = int(round((t - 0.1) * 30)), int(round((t + 0.6) * 30))
        b0 = float(fr[int(round((t - 0.2) * 30)):i0 + 1].min())   # local baseline: previous word has faded out
        seg = fr[i0:i1]; half = b0 + (seg.max() - b0) / 2
        v_on.append((i0 + int(np.argmax(seg >= half))) / 30)
    design = 0.15 - 0.06      # kinetic.js: fade-in 0.3 s (smoothstep, 50 % at 0.15 s) starting 0.06 s before the word
    deltas = [round(v - a, 3) for v, a in zip(v_on, a_on)]
    ok = len(deltas) == len(SYNC_WORDS) and all(abs(d - design) <= 1.5 / 30 for d in deltas)
    return {"_ok": ok, "audio_onsets_s": a_on, "visual_onsets_s": [round(v, 3) for v in v_on], "delta_s (visual50 − audio)": deltas,
            "design_delta_s": design, "tolerance_s": round(1.5 / 30, 3), "output": rel(mp4),
            "limits": "Voice is a beep stub at known word onsets; real narration uses ElevenLabs Scribe word timings (legacy words.js)"}


@test("15", "Export a short MP4", "ck_export.encode (ffmpeg 2-pass H.264 + AAC) + probe (Technical QC)")
def t15():
    mp4 = OUT / "14_sync/sync_test.mp4"
    if not mp4.exists():
        raise Blocked("needs Test 14 output")
    rep = EX.probe(mp4)
    master = EX.encode(OUT / "14_sync/frames", OUT / "15_master.mp4", audio=OUT / "14_sync/voice_stub.wav", preset="master")
    compact = EX.encode(OUT / "14_sync/frames", OUT / "15_compact.mp4", audio=OUT / "14_sync/voice_stub.wav", preset="compact")
    return {"_ok": rep["pass"] and compact["size_mb"] <= 10, "reels": rep, "master": {k: master[k] for k in ("size_mb", "video_codec", "width", "height", "fps")},
            "compact": {k: compact[k] for k in ("size_mb", "pass")}, "output": [rel(mp4), "outputs/tests/15_master.mp4", "outputs/tests/15_compact.mp4"]}


@test("00", "Legacy regression suite (CK-BIOMECHANICS-3D tests/run_all.sh, on a temporary copy)", "bash + legacy skills/ck-core")
def t00():
    import shutil, tempfile
    tmp = Path(tempfile.mkdtemp()) / "legacy"
    shutil.copytree(C.LEGACY, tmp, symlinks=True, ignore=shutil.ignore_patterns(".git"))
    subprocess.run(["git", "init", "-q"], cwd=tmp); subprocess.run(["git", "add", "-A"], cwd=tmp)
    subprocess.run(["git", "-c", "user.email=ci@local", "-c", "user.name=ci", "commit", "-qm", "snapshot"], cwd=tmp)
    subprocess.run(["git", "branch", "-q", "-M", "main"], cwd=tmp)
    subprocess.run(["git", "update-ref", "refs/remotes/origin/main", "HEAD"], cwd=tmp)
    env = {**__import__("os").environ, "PATH": f"{ROOT/'.venv-ck'/'bin'}:" + __import__("os").environ["PATH"]}
    r = subprocess.run(["bash", "tests/run_all.sh"], cwd=tmp, capture_output=True, text=True, env=env, timeout=1500)
    tail = [l for l in r.stdout.splitlines() if l.startswith(("PASS", "FAIL", "run_all"))]
    summary = next((l for l in tail if l.startswith("run_all")), "")
    shutil.rmtree(tmp.parent, ignore_errors=True)
    return {"_ok": r.returncode == 0, "summary": summary, "checks": tail}



@test("16", "Confirmed author rules: reachable from WIRE LAB, mandatory before a final render",
      "engines/wire-lab/rules.mjs + legacy preflight.py (rules gate) + scripts/final_render.sh (refuses before rendering)")
def t16():
    import shutil, tempfile
    ids = [e["id"] for e in json.loads((C.LEGACY / "docs/registry/rules.json").read_text())["entries"]
           if e["status"] == "confirmed" and {"wire", "brackets"} & set(e["applies_to"])]
    r = subprocess.run(["node", str(ROOT / "engines/wire-lab/rules.mjs"), "--require", ",".join(ids)], capture_output=True, text=True)
    wire_lab_ok = r.returncode == 0 and len(ids) > 0
    # a wire film (fixture from the core) with the rules NOT yet checked: preflight must refuse, final_render must stop
    tmp = Path(tempfile.mkdtemp()); film = tmp / "film"
    shutil.copytree(C.LEGACY / "tests/fixtures/preflight-film", film)
    meta = json.loads((film / "film.json").read_text()); meta["topics"] = sorted(set(meta["topics"]) | {"wire"})
    (film / "film.json").write_text(json.dumps(meta))
    pf = [sys.executable, "-I", "-B", str(C.LEGACY / ".claude/skills/ck-quality-control/scripts/preflight.py"), str(film), "--no-report"]
    refused = subprocess.run(pf, capture_output=True, text=True)
    frames = tmp / "frames"
    fr = subprocess.run(["bash", str(ROOT / "scripts/final_render.sh"), str(film), str(frames), str(tmp / "x.mp4"), "none.m4a"],
                        capture_output=True, text=True)
    stopped = fr.returncode != 0 and "REFUSED" in fr.stdout and not frames.exists()
    subprocess.run(pf + ["--write-checklist"], capture_output=True, text=True)
    qa = film / "docs/QA.md"; t = qa.read_text()
    listed = [i for i in ids if f"- [ ] {i}" in t]
    for i in ids:   # tick: verified, or N/A with a biomechanical reason (cantilever fixture: no T-loop between two attachments)
        t = t.replace(f"- [ ] {i}", f"- [x] {i} N/A: one-couple cantilever fixture, no loop between two attachments ·" if i.endswith(("01", "03", "04")) else f"- [x] {i}")
    qa.write_text(t)
    passed = subprocess.run(pf, capture_output=True, text=True).returncode == 0
    shutil.rmtree(tmp, ignore_errors=True)
    ok = wire_lab_ok and refused.returncode != 0 and stopped and set(listed) == set(ids) and passed
    return {"_ok": ok, "rules": ids, "wire_lab": r.stdout.strip().splitlines()[-1] if r.stdout else r.stderr[-300:],
            "unticked_preflight_refused": refused.returncode != 0, "final_render_stopped_before_frames": stopped,
            "checklist_lists_all": set(listed) == set(ids), "ticked_preflight_passes": passed}


ALL = [t00, t01, t02, t03, t04, t05, t06, t07, t08, t09, t10, t11, t12, t13, t14, t15, t16]

if __name__ == "__main__":
    sel = [a for a in sys.argv[1:] if not a.startswith("--")]
    for t in ALL:
        if not sel or t.num in sel:
            t()
    REPORT.write_text(json.dumps(dict(sorted(results.items())), ensure_ascii=False, indent=1))
    bad = [k for k, v in results.items() if v["status"] == "FAIL"]
    print(f"\n{sum(v['status']=='PASS' for v in results.values())} PASS · {len(bad)} FAIL · "
          f"{sum(v['status']=='BLOCKED' for v in results.values())} BLOCKED  -> {rel(REPORT)}")
    sys.exit(1 if bad else 0)
