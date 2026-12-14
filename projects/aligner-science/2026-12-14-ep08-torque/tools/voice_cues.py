"""EP08: place the single Prince Nuri take and derive the film cues from its word timings.

    python3 -B tools/voice_cues.py     # outputs/ep08/voice/{take1.mp3, words.tsv} -> voice_placed.wav, cues.json, src/timeline.js CUE

No time-stretching. LEAD silence before the first word and ONE inserted pause (GAP after «моментом.», between two
sentences) for the force & moment beat (S03: compensating moment, couple). Word onsets after the cut are shifted by GAP.
"""
import json, re, subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[4]
V = ROOT / "outputs" / "ep08" / "voice"
TL = Path(__file__).resolve().parents[1] / "src" / "timeline.js"
LEAD, GAP, CUT = 0.8, 1.5, 22.15            # CUT: take time between «моментом.» (ends 22.059) and «Для» (22.234)
words = [(w, float(a), float(b)) for w, a, b in (l.split("\t") for l in (V / "words.tsv").read_text().splitlines() if l.strip())]
norm = lambda w: re.sub(r"[^\w-]", "", w.lower())
pl = lambda x: round(x + LEAD + (GAP if x > CUT else 0), 3)


def S(text, after=0.0):
    for w, a, _ in words:
        if a >= after and norm(w) == text: return pl(a)
    raise KeyError(text)


def E(text, after=0.0):
    for w, a, b in words:
        if a >= after and norm(w) == text: return pl(b)
    raise KeyError(text)


cue = {
    "l1": S("хотите"), "strah": S("страха"), "l2": S("тогда"), "tork": S("торк"), "l3": S("это"), "vos": S("восьмая"),
    "l4": S("коронка"), "plan": S("плану"), "l5": S("но", 10), "koren": S("корень"),
    "l6": S("при"), "naklon": S("наклон"), "korp": S("корпусного"), "l6e": E("перемещения"),
    "l7": S("чтобы"), "silo": S("силой"), "moment": S("моментом"), "moment_e": E("моментом"),
    "l8": S("для"), "rab": S("рабочие"), "att": S("аттачментов"), "pr": S("пауэр-риджи"), "geom": S("геометрии"),
    "l9": S("но", 29), "garant": S("гарантируют"), "real": S("реализации"),
    "l10": S("поэтому"), "rasp": S("распределять"), "kor2": S("коронки", 35), "kornya": S("корня", 36), "etap": S("этапами"),
    "l11": S("при", 37.5), "opor": S("опору"), "komp": S("компенсировать"), "nezh": S("нежелательный"),
    "l12": S("но", 44), "bolshe": S("больше"), "luchshe": S("лучше"),
    "l13": S("любое"), "granic": S("границы"), "kosti": S("кости"),
    "l14": S("поэтому", 52), "polozh": S("положение", 54), "traek": S("траекторию"), "sistem": S("систему"), "opor2": S("опору", 58.9),
    "l15": S("а", 60), "dist": S("дистализировать"), "sledu": S("следующей"),
    "end": pl(words[-1][2]),
}
take, placed = V / "take1.mp3", V / "voice_placed.wav"
subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", str(take), "-filter_complex",
                f"[0:a]atrim=0:{CUT},asetpts=N/SR/TB[a];[0:a]atrim={CUT},asetpts=N/SR/TB[b];"
                f"anullsrc=r=44100:cl=mono,atrim=0:{GAP}[g];[a][g][b]concat=n=3:v=0:a=1,adelay={int(LEAD * 1000)}:all=1[o]",
                "-map", "[o]", "-ar", "48000", "-ac", "1", str(placed)], check=True)
(V / "cues.json").write_text(json.dumps(cue, indent=1))
src = TL.read_text()
block = "export const CUE = {\n" + "".join(f"  {k}: {v},\n" for k, v in cue.items()) + "};"
TL.write_text(re.sub(r"export const CUE = \{.*?\};", block, src, flags=re.S))
print(json.dumps(cue))
