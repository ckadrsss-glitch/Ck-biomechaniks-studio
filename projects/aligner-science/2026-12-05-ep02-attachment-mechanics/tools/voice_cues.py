"""EP02: place the single Prince Nuri take and derive the film cues from its word timings.

    python3 tools/voice_cues.py        # outputs/ep02/voice/{take1.mp3, words.tsv} -> voice_placed.wav, cues.json, src/timeline.js CUE

No time-stretching (brief: VO is not sped up). Only silence is inserted: LEAD before the first word and one short
semantic pause before hook 3 «Но запомните…» (brief §14).
"""
import json, re, subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[4]
V = ROOT / "outputs" / "ep02" / "voice"
TL = Path(__file__).resolve().parents[1] / "src" / "timeline.js"
LEAD = 0.25
PAUSES = [(38.90, 0.35)]          # (take time inside a silence gap, added seconds)

words = [(w, float(a), float(b)) for w, a, b in (l.split("\t") for l in (V / "words.tsv").read_text().splitlines() if l.strip())]
shift = lambda t: t + LEAD + sum(d for at, d in PAUSES if t >= at)
at = lambda i: round(shift(words[i][1]), 3)


def find(text, after=0.0):
    for i, (w, a, _) in enumerate(words):
        if a >= after and re.sub(r"[^\w-]", "", w.lower()) == text:
            return i
    raise KeyError(text)


S = lambda w, after=0.0: at(find(w, after))
cue = {
    "l1": S("хотите"), "samost": S("самостоятельно"), "vybirat": S("выбирать"), "attachmenty": S("аттачменты."[:-1]),
    "l2": S("это"), "vtoraya": S("вторая"),
    "l3": S("у"), "uderzhivat": S("удерживать"), "peredavat": S("передавать"), "sistemu": S("систему"),
    "l4": S("но"), "kakoy": S("какой"),
    "l5": S("допустим"), "ekstrud": S("экструдировать"), "gorizont": S("горизонтальный"), "poverkh": S("поверхность", 23),
    "ekstruziv": S("экструзивную"),
    "l6": S("для", 27), "rotacii": S("ротации"), "vertikal": S("вертикальный"), "vrash": S("вращающего"), "momenta": S("момента"),
    "l7": S("а", 33.9), "naklon": S("наклон"), "rabochey": S("рабочей"), "napravlenie": S("направление"),
    "l8": S("но", 39.0), "odinakovye": S("одинаковые"), "porazn": S("по-разному"),
    "l9": S("многое"), "aktivirovan": S("активирован"), "poverkhnostyu": S("поверхностью"),
    "l10": S("поэтому"), "peremeshchenie": S("перемещение"), "sistemu2": S("систему", 52), "formu": S("форму"),
    "raspolozh": S("расположение"),
    "l11": S("а", 57.0), "kappami": S("каппами"), "zavtra": S("завтра"),
    "end": round(shift(words[-1][2]), 3),
}
(V / "cues.json").write_text(json.dumps(cue, indent=1, ensure_ascii=False))

src = V / "take1.mp3"
cuts = [0.0] + [p for p, _ in PAUSES] + [None]
parts, filt = [], []
for k in range(len(cuts) - 1):
    a, b = cuts[k], cuts[k + 1]
    trim = f"atrim=start={a}" + (f":end={b}" if b is not None else "")
    d = int((LEAD if k == 0 else PAUSES[k - 1][1]) * 1000)
    filt.append(f"[0:a]{trim},asetpts=PTS-STARTPTS,adelay={d}|{d}[s{k}]"); parts.append(f"[s{k}]")
filt.append("".join(parts) + f"concat=n={len(parts)}:v=0:a=1[o]")
subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", str(src), "-filter_complex", ";".join(filt), "-map", "[o]",
                "-ar", "48000", "-ac", "2", str(V / "voice_placed.wav")], check=True)

if TL.exists():
    s = TL.read_text()
    block = "export const CUE = {\n" + "".join(f"  {k}: {v},\n" for k, v in cue.items()) + "};"
    s = re.sub(r"export const CUE = \{.*?\n\};", block, s, flags=re.S)
    TL.write_text(s)
print(json.dumps(cue, ensure_ascii=False))
