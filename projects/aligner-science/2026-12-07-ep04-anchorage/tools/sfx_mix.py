"""EP04: procedural SFX + music bed (numpy synthesis — no third-party samples, no licence questions) and the mix.

    .venv-ck/bin/python tools/sfx_mix.py      # -> outputs/ep04/audio/{sfx.wav, bed.wav, mix.wav}

Mix: VO (placed take) on top; bed and SFX ducked under the voice (sidechaincompress), high-pass 60 Hz, loudness
normalised to -15 LUFS / -1.5 dBTP (Reels-oriented; studio has no fixed norm — see QC). Every SFX is tied to a
visual event of the timeline (cues.json), never decoration.
"""
import json, subprocess
from pathlib import Path
import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfilt

ROOT = Path(__file__).resolve().parents[4]
V = ROOT / "outputs" / "ep04" / "voice"; O = ROOT / "outputs" / "ep04" / "audio"; O.mkdir(parents=True, exist_ok=True)
C = json.loads((V / "cues.json").read_text())
SR = 48000; OUTRO = C["end"] + 0.3; DUR = OUTRO + 3.0
N = int(DUR * SR); rng = np.random.default_rng(7)
t_ = lambda d: np.arange(int(d * SR)) / SR

def env(n, a=0.004, r=0.2):
    t = np.arange(n) / SR; return np.minimum(1, t / max(a, 1e-4)) * np.exp(-t / max(r, 1e-4))
def bp(x, lo, hi):
    return sosfilt(butter(2, [lo, hi], "bandpass", fs=SR, output="sos"), x)
def lp(x, f):
    return sosfilt(butter(2, f, "lowpass", fs=SR, output="sos"), x)

def click(f=2200, d=0.09):            # aligner snap: filtered noise burst + short tone
    n = int(d * SR); t = t_(d)
    return 0.6 * bp(rng.standard_normal(n), 1500, 6000) * env(n, 0.001, 0.012) + 0.35 * np.sin(2 * np.pi * f * t) * env(n, 0.001, 0.03)
def pop(f=880):                       # keyword appears
    d = 0.18; t = t_(d); return 0.4 * np.sin(2 * np.pi * f * t * (1 + 0.15 * np.exp(-t * 30))) * env(len(t), 0.002, 0.05)
def tick(f=1400):
    d = 0.06; t = t_(d); return 0.35 * np.sin(2 * np.pi * f * t) * env(len(t), 0.001, 0.015)
def whoosh(d=0.6, f0=300, f1=3000):
    n = int(d * SR); x = rng.standard_normal(n); out = np.zeros(n); seg = 512
    for i in range(0, n, seg):
        u = i / n; f = f0 * (f1 / f0) ** u; out[i:i + seg] = bp(x[i:i + seg + 2048], f * 0.7, min(f * 1.4, 20000))[: len(out[i:i + seg])]
    w = np.sin(np.pi * np.linspace(0, 1, n)) ** 2; return 0.35 * out * w
def sweep(d=0.7, f0=900, f1=160):      # moment change: falling tone
    t = t_(d); f = f0 * (f1 / f0) ** (t / d); ph = 2 * np.pi * np.cumsum(f) / SR
    return 0.3 * np.sin(ph) * np.sin(np.pi * t / d) ** 1.5
def stretch(d=1.1):                    # deformation: rising band-limited tension
    t = t_(d); f = 120 * (2.2) ** (t / d); ph = 2 * np.pi * np.cumsum(f) / SR
    return 0.22 * (np.sign(np.sin(ph)) * 0.3 + np.sin(ph)) * np.sin(np.pi * t / d) * 0.8
def hit(f=58, d=1.2):                  # composition change / force vector
    t = t_(d); return 0.9 * np.sin(2 * np.pi * f * t * (1 + 0.6 * np.exp(-t * 18))) * env(len(t), 0.002, 0.28) + 0.25 * bp(rng.standard_normal(len(t)), 80, 900) * env(len(t), 0.001, 0.05)
def scan(d=1.0):                       # x-ray / digital mode: shimmer
    t = t_(d); return 0.12 * np.sin(2 * np.pi * 2400 * t) * np.sin(2 * np.pi * 7 * t) * np.sin(np.pi * t / d) + 0.08 * bp(rng.standard_normal(len(t)), 4000, 9000) * np.sin(np.pi * t / d)
def chime(fs=(523.25, 659.25, 783.99, 1046.5), d=2.6):
    t = t_(d); return sum(0.18 * np.sin(2 * np.pi * f * t) * env(len(t), 0.003, 0.9) * (0.8 ** i) for i, f in enumerate(fs))

def rubber(d=0.5):                     # soft latex stretch: low, band-limited, no squeak
    t = t_(d); f = 90 * 1.8 ** (t / d); ph = 2 * np.pi * np.cumsum(f) / SR
    return 0.16 * lp(np.sin(ph) + 0.35 * np.sin(2 * ph), 900) * np.sin(np.pi * t / d)
def thwack():                          # ring settles on the hook: soft muted pluck
    d = 0.16; t = t_(d); return 0.32 * lp(np.sin(2 * np.pi * 180 * t) * env(len(t), 0.001, 0.035) + 0.4 * bp(rng.standard_normal(len(t)), 200, 1400) * env(len(t), 0.001, 0.015), 1600)
def boing(f0=480, f1=1150, d=0.24):    # rabbit accent: rising chirp
    t = t_(d); f = f0 * (f1 / f0) ** (t / d); return 0.22 * np.sin(2 * np.pi * np.cumsum(f) / SR) * env(len(t), 0.003, 0.09)
def thump():                           # kangaroo accent: low hop thump
    d = 0.3; t = t_(d); return 0.5 * np.sin(2 * np.pi * 85 * t * (1 + 0.5 * np.exp(-t * 25))) * env(len(t), 0.002, 0.07)

def cameo(t0, accent):                 # same timing as src/film.js sched(): in, hook, stretch, snap, out
    return [(t0, whoosh(0.22, 600, 4200)), (t0 + 0.02, accent), (t0 + 0.56, thwack()), (t0 + 0.58, rubber(0.6)),
            (t0 + 1.24, thwack()), (t0 + 1.70, whoosh(0.2, 4200, 700)), (t0 + 1.72, accent)]
FOX, RAB, KAN = C["l5"] + 0.6, C["l8"] + 0.1, C["l11"] + 0.05   # src/timeline.js CAMEO
# every SFX tied to a visual event of src/timeline.js; never decoration; the voice is never covered (sidechain duck)
ev = [(0.5, tick(1400)), (2.6, sweep(0.6, 300, 900)), (C["oporu1"] - 0.05, pop(880)), (C["chetv"] - 0.05, tick(1600)),
      (C["l3"] - 0.3, whoosh(0.5, 2500, 300)), (C["reakt1"] - 0.05, pop(660)),
      (C["distal"] - 0.05, pop(740)), (C["protr"] - 0.1, hit(64, 0.8)),
      (C["l5"] - 0.1, whoosh(0.5, 300, 2500)), *cameo(FOX, tick(2600)), (C["el2"] - 0.05, pop(880)),
      (C["no7"] - 0.05, tick(1200)),
      (C["l8"] - 0.25, whoosh(0.4, 2400, 400)), *cameo(RAB, boing()), (C["tret"] - 0.05, pop(990)),
      (C["l9"] - 0.2, whoosh(0.5, 300, 2400)), (C["nagruzh"], hit(60, 0.8)),
      (C["l10"] - 0.3, whoosh(0.6, 2500, 300)), (C["skelet"] - 0.05, pop(740)),
      *cameo(KAN, thump()), (C["tyaga"] + 1.2, sweep(0.6, 900, 300)),
      (C["l12"] - 0.2, click(1700)), (C["stab"] - 0.05, pop(660)),
      (C["l13"] - 0.3, whoosh(0.6, 2500, 300)), (C["tri"] - 0.05, pop(660)), (C["q1"] - 0.05, tick(1300)), (C["q2"] - 0.05, tick(1500)), (C["q3"] - 0.05, tick(1700)),
      (C["l14"] - 0.3, hit(48, 1.4)), (C["rot"] - 0.05, pop(990)), (OUTRO + 0.2, chime())]
sfx = np.zeros(N)
for at, x in ev:
    i = int(at * SR); sfx[i:i + len(x)] += x[: max(0, N - i)]

# bed: slow pad (A minor -> F -> C -> G), filtered saws, gentle swell; lifts after hook 3
chords = [(220.0, 261.63, 329.63), (174.61, 220.0, 261.63), (130.81, 196.0, 261.63), (196.0, 246.94, 293.66)]
t = np.arange(N) / SR; bed = np.zeros(N); L = 4.0
for k in range(int(DUR / L) + 1):
    a, b = int(k * L * SR), min(N, int((k + 1) * L * SR + 0.5 * SR))
    if a >= N: break
    tt = t[a:b] - k * L
    seg = sum(np.sin(2 * np.pi * f * tt) + 0.3 * np.sin(2 * np.pi * 2 * f * tt + 0.3) for f in chords[k % 4])
    w = np.minimum(1, tt / 0.6) * np.minimum(1, (L + 0.5 - tt) / 0.6)
    bed[a:b] += seg * w
bed = lp(bed, 1800) * 0.05 * (0.8 + 0.4 * (t > C["l10"])) * np.minimum(1, t / 0.4) * np.clip((DUR - t) / 1.5, 0, 1)

def w(p, x):
    x = x / max(1e-9, np.abs(x).max()) * 0.9 if p.name == "sfx.wav" else x
    wavfile.write(p, SR, np.repeat((x[:, None] * 32767).clip(-32767, 32767).astype(np.int16), 2, 1))
w(O / "sfx.wav", sfx * 0.9); w(O / "bed.wav", bed)
fc = ("[0:a]apad=whole_dur={d},highpass=f=70,acompressor=threshold=-20dB:ratio=3:attack=5:release=120[vo];"
      "[vo]asplit=2[vo1][vo2];"
      "[1:a]volume=0.55[sf];[2:a]volume=1.0[bd];[sf][bd]amix=inputs=2:normalize=0[mus];"
      "[mus][vo2]sidechaincompress=threshold=0.03:ratio=6:attack=15:release=300[duck];"
      "[vo1][duck]amix=inputs=2:normalize=0,highpass=f=60,loudnorm=I=-14.8:TP=-1.5:LRA=9,atrim=0:{d}[o]").format(d=round(DUR, 3))
subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", str(V / "voice_placed.wav"), "-i", str(O / "sfx.wav"), "-i", str(O / "bed.wav"),
                "-filter_complex", fc, "-map", "[o]", "-ar", "48000", str(O / "mix.wav")], check=True)
print("mix", round(DUR, 3), "s")
