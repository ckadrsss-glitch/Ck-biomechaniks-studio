"""EP07: procedural SFX + music bed (numpy synthesis — no third-party samples, no licence questions) and the mix.

    .venv-ck/bin/python tools/sfx_mix.py      # -> outputs/ep07/audio/{sfx.wav, bed.wav, mix.wav}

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
V = ROOT / "outputs" / "ep07" / "voice"; O = ROOT / "outputs" / "ep07" / "audio"; O.mkdir(parents=True, exist_ok=True)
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

def rubber(d=0.5):                     # latex elastic stretch: low, band-limited, no squeak
    t = t_(d); f = 90 * 1.8 ** (t / d); ph = 2 * np.pi * np.cumsum(f) / SR
    return 0.16 * lp(np.sin(ph) + 0.35 * np.sin(2 * ph), 900) * np.sin(np.pi * t / d)
def seat():                            # elastic settles under the button head: soft muted click
    d = 0.16; t = t_(d); return 0.32 * lp(np.sin(2 * np.pi * 220 * t) * env(len(t), 0.001, 0.03) + 0.5 * bp(rng.standard_normal(len(t)), 600, 3000) * env(len(t), 0.001, 0.012), 3200)
def thud(f=70, d=0.5):                 # interdental obstacle: dull stop, no cartoon
    t = t_(d); return 0.7 * np.sin(2 * np.pi * f * t) * env(len(t), 0.002, 0.09) + 0.2 * lp(rng.standard_normal(len(t)), 500) * env(len(t), 0.001, 0.04)

# every SFX tied to a visual event of src/timeline.js / src/film.js; never decoration; the voice is never covered (sidechain duck)
s6, s7, s10 = C["l10"], C["centr_e"] + 0.1, C["l16"] + 0.4
T0, T1 = s6 + 1.35, s7 - 0.15
frog = [(T0 + i * (T1 - T0) / 6, tick(1250 if i % 2 == 0 else 1650)) for i in range(6)]            # frog switch 42+32 / 41+31
conv = [(T0 + i * (T1 - T0) / 3 + 0.03, tick(900) * 0.7) for i in range(3)]
mini = C["mini"]
ev = [(0.25, whoosh(0.8, 300, 2400)), (0.55, thud(66, 0.5)), (1.15, tick(1300)),                  # S01a deep bite: occlusal contact, Spee
      (2.75, whoosh(0.5, 2500, 300)), (3.7, sweep(1.6, 300, 800)), (C["intr0"] - 0.05, pop(880)),   # S01b A / B
      (C["l3"] - 0.3, whoosh(0.5, 300, 2500)), (C["intrd"] - 0.3, sweep(1.2, 300, 800)),             # S02 A / B / C
      (C["naklon"] - 0.2, tick(1400)), (C["ekstr"] - 0.2, tick(1700)),
      (C["l5"] - 0.3, whoosh(0.5, 2500, 300)), (C["kray"] - 0.2, tick(1200)), (C["kornya"] - 0.05, pop(990)),   # S03 root
      (C["l6"] - 0.3, whoosh(0.5, 300, 2400)), (C["silu"] - 0.15, hit(58, 1.0)), (C["kontakt"] - 0.1, click(2000)),   # S04 vector, seat
      (C["vne"] - 0.1, tick(1300)), (C["centra"] - 0.05, tick(1550)), (C["nezhel"] - 0.35, whoosh(0.4, 2400, 400)),
      (C["moment"] - 0.2, sweep(0.8, 900, 300)),                                                     # moment
      (C["l8"] - 0.15, hit(52, 1.2)), (C["l9"] - 0.3, whoosh(0.5, 300, 2400)), (C["opor"] - 0.3, hit(56, 1.0)),   # H2, anchorage
      (C["l9"] + 0.6, click(2100)),                                                                   # aligner + attachments seat
      (s6 - 0.3, whoosh(0.5, 2400, 300)), *frog, *conv,                                              # S06 staging
      (s7 - 0.1, whoosh(0.6, 300, 2000)), (s7 + 1.05, thud(72, 0.5)), (s7 + 1.1, click(1700) * 0.7),  # S07 ramps: contact change
      (C["l12"] - 0.15, hit(50, 1.3)),                                                                # H3
      (mini - 0.5, click(2600)), (mini - 0.15, click(2900)),                                          # mini-screws appear
      (mini + 0.35, tick(1500)), (mini + 0.8, rubber(0.6)), (mini + 1.1, rubber(0.6)),               # hooks, elastic stretch
      (C["napr"] - 0.1, pop(880)), (C["tyagi"] + 0.1, tick(1200)), (C["korney"] - 0.2, sweep(1.6, 400, 1000)),
      (C["l14"] - 0.3, hit(48, 1.3)), (C["p_force"] - 0.1, tick(1300)), (C["p_moment"] - 0.1, tick(1450)),   # S09
      (C["p_anch"] - 0.1, tick(1600)), (C["p_anch"] + 0.45, pop(990)),
      (s10 - 0.3, whoosh(0.6, 2400, 300)), (C["torka"] - 0.05, pop(990)), (OUTRO + 0.2, chime())]     # S10, final transition
sfx = np.zeros(N)
for at, x in ev:
    i = int(at * SR); sfx[i:i + len(x)] += x[: max(0, N - i)]

# bed: slow pad (A minor -> F -> C -> G), filtered saws, gentle swell; lifts at the auxiliary mechanics
chords = [(220.0, 261.63, 329.63), (174.61, 220.0, 261.63), (130.81, 196.0, 261.63), (196.0, 246.94, 293.66)]
t = np.arange(N) / SR; bed = np.zeros(N); L = 4.0
for k in range(int(DUR / L) + 1):
    a, b = int(k * L * SR), min(N, int((k + 1) * L * SR + 0.5 * SR))
    if a >= N: break
    tt = t[a:b] - k * L
    seg = sum(np.sin(2 * np.pi * f * tt) + 0.3 * np.sin(2 * np.pi * 2 * f * tt + 0.3) for f in chords[k % 4])
    w = np.minimum(1, tt / 0.6) * np.minimum(1, (L + 0.5 - tt) / 0.6)
    bed[a:b] += seg * w
bed = lp(bed, 1800) * 0.05 * (0.8 + 0.4 * (t > C["l12"])) * np.minimum(1, t / 0.4) * np.clip((DUR - t) / 1.5, 0, 1)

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
