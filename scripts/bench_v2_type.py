"""CK BIOMECHANICS STUDIO — Phase 1 benchmarks V2-J (three animated headlines) and V2-K (voice + typography sync).

    .venv-ck/bin/python scripts/bench_v2_type.py J [K] [--plates preview|hq]

Each headline sits on a segment of the V2-I seating animation, so the words come with a visual action
(compositor plate `start`/`count`, no new 3D render):
  J-A «ЭЛАЙНЕР СОЗДАЁТ СИЛУ. / НО ЧТО ДВИГАЕТ ЗУБ?»   — force arrow on 11 appears with «СИЛУ»
  J-B «ПЛАСТИК НЕ ДВИГАЕТ ЗУБ / НАПРЯМУЮ.»            — shell deformation (×6, labelled) under the words
  J-C «ПОЧЕМУ ЗУБ / СЛЕДУЕТ ЗА ЭЛАЙНЕРОМ?»           — planned position path, then the aligner descends
V2-K: J-A with the Prince Nuri test line (outputs/benchmarks_v2/V2-K/voice_line.mp3 + words.json, generated once in
Phase 1 within the subscription quota). Keyword onsets = word onsets (legacy kinetic rule); the arrow pop is placed on
the word «силу». The script MEASURES the sync on the encoded MP4 (audio onset by silencedetect, text onset by pixel
change in the keyword band) instead of assuming it.
"""
from __future__ import annotations

import json
import subprocess
import sys
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "engines" / "video-production"))
import ck_export as EX  # noqa: E402

PL = sys.argv[sys.argv.index("--plates") + 1] if "--plates" in sys.argv else "preview"
FPS_I = 15                                   # V2-I plate rate
FR = f"/outputs/benchmarks_v2/V2-I/plates_{PL}/%04d.png"
SPECS = ROOT / "projects" / "benchmarks_v2" / "specs"
OUT = ROOT / "outputs" / "benchmarks_v2"
K_LEAD = 0.30                                 # audio lead-in (s)


def seg(t0, t1, at, rate=1.0, dur=4.0):
    """Plates playing V2-I seconds t0..t1 from composite time `at` (rate 1 = real time), holding the first frame
    before `at` and the last frame until `dur`, so the 3D never drops out under a headline."""
    s0, n = int(round(t0 * FPS_I)), int(round((t1 - t0) * FPS_I)) + 1
    end = at + (t1 - t0) / rate
    out = [{"frames": FR, "start": s0, "count": n, "from": at, "to": end}]
    if at > 0:
        out.insert(0, {"frames": FR, "start": s0, "count": 1, "from": 0, "to": at})
    if end < dur:
        out.append({"frames": FR, "start": s0 + n - 1, "count": 1, "from": end, "to": dur})
    return out


def kw(text, at, hold, row, color="white", style="kinetic", size=66):
    return {"text": text, "at": at, "hold": hold, "row": row, "color": color, "style": style, "size": size}


def lab(text, at, hold, y=1300, color="white", size=30):
    return {"text": text, "x": 110, "y": y, "at": at, "hold": hold, "color": color, "align": "left", "size": size}


# rows: ROW_Y = 1420 + 120*row (compositor). Line 1 at row -0.5 (y 1360, below the V2-I content box, which ends at
# y ~1275); the question style draws «l1|l2» at row-70 / row+40 -> row 0.8 keeps l2's baseline at 1556 (< 1560, Reels UI)
HEAD = {
    # arrow pops at V2-I 7.2 s -> composite 1.25 s, together with «СИЛУ»
    "A": dict(dur=4.0, plates=seg(6.6, 8.4, 0.65),
              kw=[kw("ЭЛАЙНЕР СОЗДАЁТ СИЛУ.", 0.35, 3.4, -0.5, size=64),
                  kw("НО|ЧТО ДВИГАЕТ ЗУБ", 1.9, 1.9, 0.8, "white", "question", 80)],
              labels=[]),
    "B": dict(dur=4.0, plates=seg(4.2, 6.0, 0.3),
              kw=[kw("ПЛАСТИК НЕ ДВИГАЕТ ЗУБ", 0.35, 3.4, -0.5, size=64),
                  kw("НАПРЯМУЮ.", 1.5, 2.3, 0.6, "target", "underline", 80)],
              labels=[lab("деформация ×6 · иллюстрация, не расчёт", 1.0, 2.8, y=330)]),
    "C": dict(dur=4.0, plates=seg(2.0, 5.2, 0.2, rate=1.1),
              kw=[kw("ПОЧЕМУ ЗУБ|СЛЕДУЕТ ЗА ЭЛАЙНЕРОМ", 0.6, 3.2, 0.3, "white", "question", 76)],
              labels=[lab("план · 11 (голубой) · иллюстрация", 0.6, 3.0, y=330, color="ghost")]),
}


def shot(name, spec, stills, audio=None):
    sp = SPECS / f"{name}.json"
    sp.write_text(json.dumps(spec, ensure_ascii=False, indent=1))
    d = OUT / name.split("_")[0] / name
    r = subprocess.run(["node", str(ROOT / "engines/video-production/render_shot.cjs"), str(sp.relative_to(ROOT)),
                        "--frames", "--stills", stills, "--out", str(d.relative_to(ROOT))], capture_output=True, text=True)
    if r.returncode:
        raise SystemExit(r.stderr[-2000:])
    rep = EX.encode(d / "frames", d.parent / f"{name}.mp4", audio=audio, preset="reels")
    return d, rep


def run_J():
    res = {}
    for k, h in HEAD.items():
        spec = {"duration": h["dur"], "fps": 30, "background": "graphite", "top": True, "plates": h["plates"],
                "keywords": h["kw"], "labels": h["labels"]}
        d, rep = shot(f"V2-J_{k}", spec, "0.8,1.6,2.6,3.6")
        res[k] = {"mp4": str((d.parent / f"V2-J_{k}.mp4").relative_to(ROOT)), "checks": rep.get("checks"),
                  "size_mb": rep.get("size_mb")}
    sheet = Image.new("RGB", (1620, 960))
    for i, k in enumerate("ABC"):
        sheet.paste(Image.open(OUT / "V2-J" / f"V2-J_{k}" / "still_2.60s.png").resize((540, 960)), (540 * i, 0))
    sheet.save(OUT / "V2-J" / "V2-J_sheet.png")
    return res


def run_K():
    w = json.loads((OUT / "V2-K" / "words.json").read_text())["words"]
    on = {x["text"].strip(".?,").lower(): K_LEAD + x["start"] for x in w}
    arrow_at = on["силу"]                       # arrow pop (V2-I 7.2 s) on the word «силу»
    spec = {"duration": 4.4, "fps": 30, "background": "graphite", "top": True,
            "plates": seg(6.6, 8.4, arrow_at - 0.6, dur=4.4),
            "keywords": [kw("ЭЛАЙНЕР СОЗДАЁТ СИЛУ.", on["элайнер"], 3.8, -0.5, size=64),
                         kw("НО|ЧТО ДВИГАЕТ ЗУБ", on["но"], 2.2, 0.8, "white", "question", 80)], "labels": []}
    wav = OUT / "V2-K" / "voice_lead.wav"
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", str(OUT / "V2-K" / "voice_line.mp3"), "-af",
                    f"adelay={int(K_LEAD * 1000)}|{int(K_LEAD * 1000)},apad", "-t", "4.4", "-ar", "48000", str(wav)],
                   check=True)
    d, rep = shot("V2-K_sync", spec, "0.2,1.0,1.6,2.2,3.4", audio=wav)
    mp4 = d.parent / "V2-K_sync.mp4"
    # --- measure: audio onset and the onset of each keyword row in the encoded file
    sd = subprocess.run(["ffmpeg", "-v", "info", "-i", str(mp4), "-af", "silencedetect=n=-40dB:d=0.15", "-f", "null", "-"],
                        capture_output=True, text=True).stderr
    import re
    ends = [float(x) for x in re.findall(r"silence_end: ([\d.]+)", sd)]
    starts = [float(x) for x in re.findall(r"silence_start: ([\d.]+)", sd)]
    audio_on = ends[0] if ends else None
    gaps = list(zip(starts[1:], ends[1:])) if len(starts) > 1 else []
    frames = sorted((d / "frames").glob("*.png"))

    def band_onset(y0, y1, after=0.0):
        prev = None
        for i, f in enumerate(frames):
            t = i / 30
            a = np.asarray(Image.open(f).convert("L").crop((70, y0, 1010, y1)), float)
            if prev is not None and t >= after and np.abs(a - prev).mean() > 2.0:
                return round(t, 3)
            prev = a
        return None
    row0 = band_onset(1290, 1385, 0.05)          # line 1 (row -0.5, baseline 1360)
    row1 = band_onset(1395, 1570, 1.0)           # question l1/l2 (row 0.8)
    m = {"audio_onset_s": audio_on, "row0_text_onset_s": row0, "row1_text_onset_s": row1,
         "planned": {"элайнер": round(on["элайнер"], 3), "но": round(on["но"], 3), "силу (arrow)": round(arrow_at, 3)},
         "pause_between_sentences_s": [round(g[0], 2) for g in gaps][:2]}
    if audio_on is not None and row0 is not None:
        m["row0_minus_audio_ms"] = round((row0 - audio_on) * 1000)
    if row1 is not None:
        m["row1_minus_word_но_ms"] = round((row1 - on["но"]) * 1000)
    return {"mp4": str(mp4.relative_to(ROOT)), "checks": rep.get("checks"), "size_mb": rep.get("size_mb"),
            "measured_sync": m}


if __name__ == "__main__":
    out = {}
    if "J" in sys.argv:
        out["V2-J"] = run_J()
    if "K" in sys.argv:
        out["V2-K"] = run_K()
    (OUT / f"type_{PL}.json").write_text(json.dumps(out, ensure_ascii=False, indent=1))
    print(json.dumps(out, ensure_ascii=False, indent=1))
