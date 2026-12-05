"""EP01 v3: place the single Prince Nuri take and derive the film cues from its word timings.

    python3 tools/voice_cues.py        # outputs/ep01v3/voice/{take1.mp3, words.tsv} -> voice_placed.wav, cues.json, timeline.js CUE

No time-stretching (brief: VO is not sped up). Only silence is inserted: LEAD before the first word and PAUSES at
sentence gaps (the pause before and after hook 2, «Но вот где можно допустить первую ошибку»).
"""
import json, re, subprocess, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[4]
V = ROOT / "outputs" / "ep01v3" / "voice"
TL = Path(__file__).resolve().parents[1] / "src" / "timeline.js"
LEAD = 0.25
PAUSES = [(20.75, 0.35), (23.50, 0.35)]          # (take time inside a silence gap, added seconds)

words = [(w, float(a), float(b)) for w, a, b in (l.split() for l in (V / "words.tsv").read_text().splitlines() if l.strip())]
def shift(t):
    return t + LEAD + sum(d for at, d in PAUSES if t >= at)

def at(i):
    return round(shift(words[i][1]), 3)
def find(text, after=0.0):
    for i, (w, a, _) in enumerate(words):
        if a >= after and re.sub(r"[^\w]", "", w.lower()) == text:
            return i
    raise KeyError(text)

S = lambda w, after=0.0: at(find(w, after))
cue = {
    "l1": S("хотите"), "bezstraha": S("без"),
    "l2": S("тогда"), "desyat": S("десять"),
    "l3": S("первое"), "povtoryaet": S("повторяет"),
    "l4": S("он"), "sleduyushchee": S("следующее"),
    "l5": S("при"), "deformiruetsya": S("деформируется"), "vosstanovit": S("восстановить"), "sistemu": S("систему"),
    "l6": S("но"), "oshibku": S("ошибку"),
    "l7": S("вы"), "korpusnoe": S("корпусное"), "naklon": S("наклон"),
    "l8": S("почему"), "mimo": S("мимо"), "centra": S("центра"), "moment": S("момент", 32.0),
    "l9": S("и", 33.0), "kompensirovat": S("компенсировать"), "kornem": S("корнем"),
    "l10": S("поэтому"), "tri": S("три"),
    "q1": S("где", 41.0), "q2": S("в", 42.5), "q3": S("и", 44.5),
    "l12": S("научитесь"),
    "l13": S("а", 51.0), "attachmentov": S("аттачментов"), "zavtra": S("завтра"),
    "l14": S("это", 55.5), "end": round(shift(words[-1][2]), 3),
}
(V / "cues.json").write_text(json.dumps(cue, indent=1, ensure_ascii=False))

# placed audio: lead + segments with inserted silences, no stretching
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

js = "export const CUE = {\n" + "".join(f"  {k}: {v},\n" for k, v in cue.items()) + "};"
s = TL.read_text()
s = re.sub(r"export const CUE = \{.*?\n\};", js, s, flags=re.S)
TL.write_text(s)
print(json.dumps(cue, ensure_ascii=False))
