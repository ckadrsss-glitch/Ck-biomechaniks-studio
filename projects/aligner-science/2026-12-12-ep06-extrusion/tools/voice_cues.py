"""EP06: place the single Prince Nuri take and derive the film cues from its word timings.

    python3 -B tools/voice_cues.py     # outputs/ep06/voice/{take1.mp3, words.tsv} -> voice_placed.wav, cues.json, src/timeline.js CUE

No time-stretching. LEAD silence before the first word and ONE inserted pause (GAP after "эластиками", between two
sentences) for the bootstrap installation beat (S08). Word onsets after the cut are shifted by GAP.
"""
import json, re, subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[4]
V = ROOT / "outputs" / "ep06" / "voice"
TL = Path(__file__).resolve().parents[1] / "src" / "timeline.js"
LEAD, GAP, CUT = 0.8, 1.6, 62.09            # CUT: take time between "эластиками." (61.87) and "Запоминайте" (62.31)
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
    "l1": S("хотите"), "strah": S("страха"), "extr0": S("экструдировать"), "l2": S("это"), "shest": S("шестая"),
    "l3": S("при"), "zaplan": S("запланировать"), "l4": S("элайнер"), "rab": S("рабочую"), "silu": S("силу"),
    "l5": S("именно"), "gor": S("горизонтальные"), "l6": S("но", 21), "pryam": S("прямоугольный"), "skos": S("скосом"),
    "l7": S("в", 25), "dve": S("две"), "tri": S("три", 29), "odin": S("одинаковые"), "rez": E("резцов"),
    "l8": S("поэтому", 35), "forma": S("форма"), "vzaim": S("взаимодействие"),
    "l9": S("при", 40), "oporu": S("опору"), "polozh": S("положение"), "kornya": S("корня"),
    "l10": S("ведь"), "sila": S("сила", 44), "nezhel": S("нежелательный"), "moment": S("момент", 46),
    "l11": S("а", 48), "sled": S("следовать"), "l12": S("проверяем"), "posad": S("посадку"), "prostr": S("пространства"), "sost": S("состояние"),
    "l13": S("если", 55), "dop": S("дополнительную"), "knop": S("кнопками"), "elast": S("эластиками"), "elast_e": E("эластиками"),
    "l14": S("запоминайте", 62), "p_surf": S("рабочая", 63), "p_force": S("направление"), "p_anch": S("опора", 65), "p_track": S("трекинг"),
    "l15": S("а", 66.5), "intr": S("интрузию"), "sledu": S("следующей"),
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
