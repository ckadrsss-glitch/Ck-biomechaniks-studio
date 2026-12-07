"""EP05: place the single Prince Nuri take and derive the film cues from its word timings.

    python3 -B tools/voice_cues.py     # outputs/ep05/voice/{take1.mp3, words.tsv} -> voice_placed.wav, cues.json, src/timeline.js CUE

No time-stretching, no inserted pauses: only LEAD silence before the first word.
"""
import json, re, subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[4]
V = ROOT / "outputs" / "ep05" / "voice"
TL = Path(__file__).resolve().parents[1] / "src" / "timeline.js"
LEAD = 1.0
words = [(w, float(a), float(b)) for w, a, b in (l.split("\t") for l in (V / "words.tsv").read_text().splitlines() if l.strip())]
norm = lambda w: re.sub(r"[^\w-]", "", w.lower())


def S(text, after=0.0):
    for w, a, _ in words:
        if a >= after and norm(w) == text: return round(a + LEAD, 3)
    raise KeyError(text)


def E(text, after=0.0):
    for w, a, b in words:
        if a >= after and norm(w) == text: return round(b + LEAD, 3)
    raise KeyError(text)


cue = {
    "l1": S("хотите"), "rot": S("ротацию"), "l2": S("это"), "pyat": S("пятая"),
    "l3": S("почему"), "klyki": S("клыки"), "premol": S("премоляры"),
    "l4": S("из-за"), "formy": S("формы"), "koronki": S("коронки"), "vrash1": S("вращающий"), "moment1": S("момент"),
    "l5": S("аттачменты"), "rabochie": S("рабочие"), "poverh": S("поверхности"), "sistemoy": S("системой"),
    "l6": S("но", 21), "att6": S("аттачмент", 22), "nekuda": S("некуда"), "povor": S("поворачиваться"),
    "l7": S("поэтому"), "prostr": S("пространство"),
    "l8": S("при", 28.5), "separ": S("сепарации"), "predv": S("предварительного"), "sosed": S("соседних"), "l8e": E("зубов", 34),
    "l9": S("затем"), "steyd": S("стейджинг"), "slishkom": S("слишком"), "aktiv": S("активация"), "tochn": S("точность"), "l9e": E("ротации", 40),
    "l10": S("а", 41), "sprav": S("справляется"),
    "l11": S("можно"), "knopki": S("кнопки"), "elast": S("эластомерную"), "cep11": S("цепочку"),
    "l12": S("при", 49), "vyrez": S("вырезах"), "snimat": S("снимать"), "nadev": S("надевать"), "otsoed": S("отсоединяя"), "cep12": S("цепочку", 53.5), "l12e": E("цепочку", 53.5),
    "l13": S("но", 55), "tyanut": S("тянуть"), "vrash13": S("вращающий", 57), "kontr13": S("контролировать", 58.5), "oporu": S("опору"),
    "l14": S("запоминайте", 60), "p_space": S("пространство", 62), "p_mech": S("механика"), "p_stag": S("стейджинг", 63.5), "p_track": S("трекинг"),
    "l15": S("а", 65.5), "extr": S("экструдировать"), "sled": S("следующей"),
    "end": round(words[-1][2] + LEAD, 3),
}
subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", str(V / "take1.mp3"), "-af", f"adelay={int(LEAD * 1000)}:all=1",
                "-ar", "48000", "-ac", "1", str(V / "voice_placed.wav")], check=True)
(V / "cues.json").write_text(json.dumps(cue, indent=1))
src = TL.read_text()
block = "export const CUE = {\n" + "".join(f"  {k}: {v},\n" for k, v in cue.items()) + "};"
TL.write_text(re.sub(r"export const CUE = \{.*?\};", block, src, flags=re.S))
print(json.dumps(cue))
