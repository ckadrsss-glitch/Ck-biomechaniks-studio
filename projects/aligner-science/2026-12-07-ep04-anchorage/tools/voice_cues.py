"""EP04: place the single Prince Nuri take and derive the film cues from its word timings.

    python3 -B tools/voice_cues.py     # outputs/ep04/voice/{take1.mp3, words.tsv} -> voice_placed.wav, cues.json, src/timeline.js CUE

No time-stretching, no inserted pauses: only LEAD silence before the first word.
"""
import json, re, subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[4]
V = ROOT / "outputs" / "ep04" / "voice"
TL = Path(__file__).resolve().parents[1] / "src" / "timeline.js"
LEAD = 1.0
words = [(w, float(a), float(b)) for w, a, b in (l.split("\t") for l in (V / "words.tsv").read_text().splitlines() if l.strip())]


def S(text, after=0.0):
    for w, a, _ in words:
        if a >= after and re.sub(r"[^\w-]", "", w.lower()) == text:
            return round(a + LEAD, 3)
    raise KeyError(text)


def E(text, after=0.0):
    for w, a, b in words:
        if a >= after and re.sub(r"[^\w-]", "", w.lower()) == text:
            return round(b + LEAD, 3)
    raise KeyError(text)


cue = {
    "l1": S("хотите"), "oporu1": S("опору"), "l2": S("это"), "chetv": S("четвёртая"),
    "l3": S("когда"), "odin": S("один"), "reakt1": S("реактивная"), "drugie": S("другие"),
    "l4": S("например"), "distal": S("дистализации"), "protr": S("протрузию"), "rezcov": S("резцов"),
    "l5": S("как", 18), "l6": S("один", 19), "el2": S("эластики"), "klass2": S("второго"),
    "l7": S("они"), "distf": S("дистальную"), "verh": S("верхнем"), "no7": S("но", 26), "nizh": S("нижний"), "nizh_e": E("нижний"),
    "l8": S("при", 29), "tret": S("третьего"), "napr": S("направление"), "protiv": S("противоположное"), "protiv_e": E("противоположное"),
    "l9": S("но", 34), "nagruzh": S("нагружать"), "ryad_e": E("ряд"),
    "l10": S("тогда", 38), "skelet": S("скелетную"), "oporu10": S("опору", 40),
    "l11": S("при", 41), "pryam": S("прямом"), "tyaga": S("тяга"), "vinta": S("мини-винта"), "zubu": S("перемещаемому"), "segm": S("сегменту"),
    "l12": S("при", 45.5), "nepr": S("непрямом"), "vint12": S("мини-винт"), "stab": S("стабилизировать"), "opornye": S("опорные"),
    "l13": S("поэтому"), "tri": S("три", 52), "q1": S("что", 53), "q2": S("что", 54.4), "sohr": S("сохранить"),
    "q3": S("и", 56), "kuda": S("куда"), "reakt3": S("реактивная", 56.5),
    "l14": S("а", 58), "rot": S("ротацию"), "sled": S("следующей"),
    "end": round(words[-1][2] + LEAD, 3),
}
subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", str(V / "take1.mp3"), "-af", f"adelay={int(LEAD * 1000)}:all=1",
                "-ar", "48000", "-ac", "1", str(V / "voice_placed.wav")], check=True)
(V / "cues.json").write_text(json.dumps(cue, indent=1))
src = TL.read_text()
block = "export const CUE = {\n" + "".join(f"  {k}: {v},\n" for k, v in cue.items()) + "};"
TL.write_text(re.sub(r"export const CUE = \{.*?\};", block, src, flags=re.S))
print(json.dumps(cue))
