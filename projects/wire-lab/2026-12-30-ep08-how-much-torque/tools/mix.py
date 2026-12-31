"""WIRE LAB EP08: voice-over (Prince Nuri, RU, one take per line) + instrument foley + quiet bed, ducked under the voice.

    .venv-ck/bin/python -I projects/wire-lab/2026-12-30-ep08-how-much-torque/tools/mix.py
    -> outputs/wire-lab/ep08/audio/{vo.wav, mix.wav}

Clip placement comes from src/timeline.js (VO list, parsed here); foley sits on the visual events of the same timeline
(plier slide-in, jaw grips, twist creak, release ping, cuts). Synthesised sounds only (numpy), no samples.
Loudness: -16 LUFS integrated, voice on top.
"""
import json, re, subprocess
from pathlib import Path
import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfilt

ROOT = Path(__file__).resolve().parents[4]
FILM = Path(__file__).resolve().parents[1]
TL = (FILM / "src" / "timeline.js").read_text()
O = ROOT / "outputs" / "wire-lab" / "ep08" / "audio"; O.mkdir(parents=True, exist_ok=True)
V = ROOT / "outputs" / "wire-lab" / "ep08" / re.search(r"VOICE_DIR = '(\w+)'", TL).group(1)   # voice dir from the timeline (RU Alex V5; EN Maximus voice_en_max; RU Maximus voice_ru_max)
DUR = float(re.search(r"DURATION = ([\d.]+)", TL).group(1)); OUT = float(re.search(r"OUTRO_T0 = ([\d.]+)", TL).group(1))
VO = [(m.group(1), float(m.group(2)), [float(v) for v in m.group(3).split(",")] if m.group(3) else None)
      for m in re.finditer(r"\{ f: '([REA]\d)', at: ([\d.]+)(?:, cut: \[([\d., ]+)\])? \}", TL)]
SR = 48000; N = int(DUR * SR); rng = np.random.default_rng(8)
t_ = lambda d: np.arange(int(d * SR)) / SR

def load(f):
    raw = subprocess.run(["ffmpeg", "-loglevel", "error", "-i", str(V / f"{f}.mp3"), "-f", "f32le", "-ac", "1", "-ar", str(SR), "-"], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).astype(np.float64)
vo = np.zeros(N)
for f, at, cut in VO:
    x = load(f)
    if cut: a, b = int(cut[0] * SR), int(cut[1] * SR); x = x[a:b].copy(); k = int(0.02 * SR); x[:k] *= np.linspace(0, 1, k); x[-k:] *= np.linspace(1, 0, k)
    i = int(at * SR); j = min(N, i + len(x)); vo[i:j] += x[: j - i]

def env(n, a=0.004, r=0.2):
    t = np.arange(n) / SR; return np.minimum(1, t / max(a, 1e-4)) * np.exp(-t / max(r, 1e-4))
def bp(x, lo, hi): return sosfilt(butter(2, [lo, hi], "bandpass", fs=SR, output="sos"), x)
def lp(x, f): return sosfilt(butter(2, f, "lowpass", fs=SR, output="sos"), x)
def modes(fs, d, decay, amp=1.0):
    t = t_(d); return amp * sum(np.sin(2 * np.pi * f * t + rng.uniform(0, 6)) * np.exp(-t / (decay * (0.7 ** i))) * (0.75 ** i) for i, f in enumerate(fs))
def grip():
    n = int(0.12 * SR); return 0.7 * bp(rng.standard_normal(n), 2500, 9000) * env(n, 0.0005, 0.006) + 0.35 * modes([3150, 4870, 7020], 0.12, 0.018)
def release(): return 0.28 * modes([2650, 4210, 6110], 0.35, 0.06)
def creak(d):
    n = int(d * SR); out = np.zeros(n); t = 0.0
    while t < d:
        u = t / d; g = int(0.004 * SR); i = int(t * SR)
        if i + g < n: out[i:i + g] += rng.uniform(0.4, 1) * np.hanning(g) * rng.standard_normal(g)
        t += rng.exponential(1 / (70 + 260 * u ** 1.3))
    tt = t_(d)[:n]; return 0.9 * bp(out, 700, 3400) * np.sin(np.pi * np.minimum(1, tt / d)) ** 0.5
def slide(d=0.5):
    n = int(d * SR); w = np.sin(np.pi * np.linspace(0, 1, n)) ** 2; return 0.18 * bp(rng.standard_normal(n), 1800, 7000) * w
def tick(): return 0.35 * modes([5600, 8200], 0.12, 0.01)
def chime(d=3.0):
    tt = t_(d); return sum(0.16 * np.sin(2 * np.pi * f * tt) * env(len(tt), 0.003, 1.1) * (0.8 ** i) for i, f in enumerate([293.66, 440.0, 587.33, 880.0]))
sfx = np.zeros(N)
def put(t, s, g=1.0):
    i = int(t * SR); j = min(N, i + len(s)); sfx[i:j] += g * s[: j - i]
num = lambda k: [float(v) for v in re.search(k + r": \[([\d., ]+)\]", TL).group(1).split(",")]
# forming: op 1 (phases HK.ph, opens and retreats), op 2 (HK.ph2, stays closed until the release in the check)
OPS = [[float(v) for v in m.split(",")[:2]] for m in re.findall(r"\[([\d.]+, [\d.]+), -?1\]", TL)]
ph1 = TL.split("ph: {")[1].split("}")[0]; ph2 = TL.split("ph2: {")[1].split("}")[0]
for (o0, o1), P_ in zip(OPS, [ph1, ph2]):
    g = lambda k: [float(v) for v in re.search(k + r": \[([\d., ]+)\]", P_).group(1).split(",")]
    at = lambda f: o0 + f * (o1 - o0); a_, c_, t_w = g("approach"), g("close"), g("twist")
    put(at(a_[0]), slide(0.5), 0.6); put(at(c_[1]) - 0.05, grip()); put(at(c_[1]), grip(), 0.8)
    put(at(t_w[0]), creak(at(t_w[1]) - at(t_w[0])), 0.8)
    if "open" in P_: put(at(g("open")[0]), release())
WTr = float(re.search(r"release: ([\d.]+)", TL).group(1)); put(WTr, release()); put(WTr + 0.4, slide(0.8), 0.5)
SCt = {k: float(v) for k, v in re.findall(r"(\w+): \[([\d.]+), [\w.\[\]]+\]", TL.split("export const SC")[1].split("};")[0])}
for k in ["scale", "slot", "fin"]: put(SCt[k] - 0.05, tick(), 0.6)
for m in re.finditer(r"\[([\d.]+), [\d.]+, (\d+), ([\d.]+)\]", TL.split("export const EX")[1].split("\n")[0]): put(float(m.group(3)) - 0.05, tick(), 0.9)
put(OUT, chime(), 0.9)

tt = np.arange(N) / SR
pad = sum(a * np.sin(2 * np.pi * f * tt + 0.3 * np.sin(2 * np.pi * 0.11 * tt * (i + 1))) for i, (f, a) in enumerate([(73.42, .5), (110.0, .35), (146.83, .25), (220.0, .12)]))
bed = lp(pad, 1100) * 0.2 * np.interp(tt, [0, 0.8, OUT - 0.3, OUT + 0.4, DUR - 0.6, DUR], [0, .7, .8, .55, .5, 0])
ev = np.abs(lp(np.abs(vo), 8)); duck = 1 - 0.6 * np.clip(ev / (ev.max() + 1e-9) * 4, 0, 1)
vn = vo / (np.abs(vo).max() + 1e-9)
mix = 1.0 * vn + (0.35 * bed / (np.abs(bed).max() + 1e-9) + 0.35 * sfx / (np.abs(sfx).max() + 1e-9)) * duck
mix[-int(0.3 * SR):] *= np.linspace(1, 0, int(0.3 * SR))
st = lambda x: (np.stack([x, x], 1) / (np.abs(x).max() + 1e-9) * 0.8 * 32767).astype(np.int16)
wavfile.write(O / "vo.wav", SR, st(vn)); wavfile.write(O / "raw.wav", SR, st(mix))
subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", str(O / "raw.wav"), "-af", "highpass=f=40,loudnorm=I=-16:TP=-1.5:LRA=11", "-ar", "48000", "-c:a", "aac", "-b:a", "160k", str(O / "mix.m4a")], check=True)
print("mix ->", O / "mix.m4a", f"{DUR:.1f} s,", len(VO), "voice clips")
