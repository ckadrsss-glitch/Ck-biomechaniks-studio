"""EP03: place the single Prince Nuri take and derive the film cues from its Scribe word timings.

    python3 tools/voice_cues.py     # outputs/ep03/voice/{take1.mp3, words.tsv} -> voice_placed.wav, cues.json, src/timeline.js CUE

No time-stretching, no inserted pauses: only LEAD silence before the first word.
"""
import json, re, subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[4]
V = ROOT / "outputs" / "ep03" / "voice"
TL = Path(__file__).resolve().parents[1] / "src" / "timeline.js"
LEAD = 0.25
words = [(w, float(a), float(b)) for w, a, b in (l.split("\t") for l in (V / "words.tsv").read_text().splitlines() if l.strip())]


def S(text, after=0.0):
    for w, a, _ in words:
        if a >= after and re.sub(r"[^\w-]", "", w.lower()) == text:
            return round(a + LEAD, 3)
    raise KeyError(text)


cue = {
    "l1": S("хотите"), "posled": S("последовательности"), "zuby1": S("зубы"),
    "l2": S("это"), "tretya": S("третья"),
    "l3": S("стейджинг"), "raspred": S("распределение"), "mezhdu": S("между"),
    "l4": S("но"), "odnovr": S("одновременно"), "slishkom": S("слишком"), "kakie": S("какие"), "oporu": S("опору"),
    "l5": S("рассмотрим"), "distal": S("дистализацию"),
    "sedmye": S("седьмые"), "shestye": S("шестые"), "premol": S("премоляры"), "klyki": S("клыки"),
    "l6": S("при"), "zhdat": S("ждать"), "neobyaz": S("необязательно"),
    "l7": S("можно"), "perekr": S("перекрывать"), "tridtsat": S("тридцать"), "pyatdesyat": S("пятьдесят"), "protsentov": S("процентов"),
    "l8": S("а", 34), "intruzii": S("интрузии"), "poocheredno": S("поочерёдно"), "gruppy": S("группы"),
    "odin": S("один"), "frog": S("фрог"),
    "l9": S("но", 40), "bolshe": S("больше"),
    "l10": S("в", 45), "dopoln": S("дополнительную"), "mezhchel": S("межчелюстные"), "elastiki": S("эластики"), "vinty": S("мини-винты"),
    "l11": S("однако"), "reaktiv": S("реактивную"), "nagruzku": S("нагрузку"),
    "l12": S("поэтому"), "tri": S("три", 58), "voprosa": S("вопроса"),
    "q1": S("какие", 59), "aktivny": S("активны"), "q2": S("какие", 61), "oporu2": S("опору", 62),
    "q3": S("и", 63), "podkl": S("подключать"), "sleduyushchie": S("следующие"),
    "l13": S("а", 64.5), "ankorazh": S("анкораж"), "elastikov": S("эластиков"), "sleduyushchey": S("следующей"),
    "end": round(words[-1][2] + LEAD, 3),
}
subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", str(V / "take1.mp3"), "-af", f"adelay={int(LEAD * 1000)}:all=1",
                "-ar", "48000", "-ac", "1", str(V / "voice_placed.wav")], check=True)
(V / "cues.json").write_text(json.dumps(cue, indent=1))
src = TL.read_text()
block = "export const CUE = {\n" + "".join(f"  {k}: {v},\n" for k, v in cue.items()) + "};"
TL.write_text(re.sub(r"export const CUE = \{.*?\};", block, src, flags=re.S))
print(json.dumps(cue))
