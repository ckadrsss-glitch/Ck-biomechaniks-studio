"""EP07: place the single Prince Nuri take and derive the film cues from its word timings.

    python3 -B tools/voice_cues.py     # outputs/ep07/voice/{take1.mp3, words.tsv} -> voice_placed.wav, cues.json, src/timeline.js CUE

No time-stretching. LEAD silence before the first word and ONE inserted pause (GAP after "центральные.", between two
sentences) for the bite-ramp beat (S07). Word onsets after the cut are shifted by GAP.
"""
import json, re, subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[4]
V = ROOT / "outputs" / "ep07" / "voice"
TL = Path(__file__).resolve().parents[1] / "src" / "timeline.js"
LEAD, GAP, CUT = 0.8, 2.6, 46.64            # CUT: take time between "центральные." (ends 46.533) and "Но" (46.742)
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
    "l1": S("хотите"), "strah": S("страха"), "intr0": S("интрузировать"), "l2": S("это"), "sed": S("седьмая"),
    "l3": S("уменьшение"), "intrd": S("интрузировались"), "l4": S("мы"), "raskr": S("раскрытие"), "naklon": S("наклона"),
    "ekstr": S("экструзии"), "l5": S("поэтому"), "kray": S("край"), "polozh": S("положение", 21), "kornya": S("корня", 21.5),
    "l6": S("при", 22.3), "silu": S("силу"), "kontakt": S("контакт"), "l7": S("но", 26.4), "rezul": S("результирующая"),
    "vne": S("вне"), "centra": S("центра"), "nezhel": S("нежелательный"), "moment": S("момент"),
    "l8": S("как", 32), "kontrol": S("контроль", 32.9), "l9": S("первое"), "opor": S("опору"), "segm": S("сегментах"),
    "l10": S("второе"), "raspr": S("распределить"), "etap": S("этапами"), "l11": S("например"), "frog": S("фрог-стейджинге"),
    "lat": S("латеральные"), "centr": S("центральные"), "centr_e": E("центральные"),
    "l12": S("но", 46.6), "nedost": S("недостаточно"), "l13": S("в", 50), "dop": S("дополнительную"), "mini": S("мини-винтами"),
    "napr": S("направление"), "tyagi": S("тяги"), "korney": S("корней"),
    "l14": S("запоминайте", 57), "intr2": S("интрузия", 58.4), "vert": S("вертикальное"),
    "l15": S("это", 61.8), "p_force": S("силы", 62.5), "p_moment": S("момента"), "p_anch": S("опоры"),
    "l16": S("а", 64), "torka": S("торка"), "sledu": S("следующей"),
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
