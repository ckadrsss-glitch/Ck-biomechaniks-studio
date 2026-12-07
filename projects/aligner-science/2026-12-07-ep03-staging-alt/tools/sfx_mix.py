"""EP03 ALT (alternative edit): new procedural music bed + SFX palette; procedural SFX + music bed (numpy synthesis — no third-party samples, no licence questions) and the mix.

    .venv-ck/bin/python tools/sfx_mix.py      # -> outputs/ep03_alt/audio/{sfx.wav, bed.wav, mix.wav}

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
V = ROOT / "outputs" / "ep03" / "voice"; O = ROOT / "outputs" / "ep03_alt" / "audio"; O.mkdir(parents=True, exist_ok=True)
C = json.loads((V / "cues.json").read_text())
SR = 48000; OUTRO = C["end"] + 0.3; DUR = OUTRO + 3.0
N = int(DUR * SR); rng = np.random.default_rng(31)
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

FX = C["dopoln"] - 0.25   # fox cameo (src/film.js foxT): teleport in, hook on 13, stretch, snap on 46, teleport out
def glass(f=1320, d=0.5):              # ALT: soft glassy ping (keyword / macro accent), replaces the EP03 pop palette
    t = t_(d); return 0.22 * (np.sin(2 * np.pi * f * t) + 0.35 * np.sin(2 * np.pi * 2.76 * f * t) * np.exp(-t * 18)) * env(len(t), 0.002, 0.16)
def knock(f=140):                      # ALT: muted wooden knock (tooth step), replaces clicks
    d = 0.14; t = t_(d); return 0.4 * lp(np.sin(2 * np.pi * f * t * (1 + 0.8 * np.exp(-t * 60))) * env(len(t), 0.001, 0.03) + 0.3 * bp(rng.standard_normal(len(t)), 300, 2500) * env(len(t), 0.001, 0.008), 3000)
def air(d=0.45, up=True):              # ALT: scene-cut light sweep (src/film.js sweep()): breathy band noise rising/falling
    n = int(d * SR); x = bp(rng.standard_normal(n), 900, 7000); u = np.linspace(0, 1, n)
    return 0.16 * x * np.sin(np.pi * u) ** 1.5 * (u if up else 1 - u + 0.2)
def latex(d=0.7):                      # ALT: elastic ring tension — low creak with slow rise, no squeak
    t = t_(d); f = 70 * 2.0 ** (t / d); ph = 2 * np.pi * np.cumsum(f) / SR
    return 0.18 * lp(np.sin(ph) + 0.4 * np.sin(3 * ph) * (0.5 + 0.5 * np.sin(2 * np.pi * 23 * t)), 1100) * np.sin(np.pi * t / d)
def bell(d=3.0):                       # ALT outro: D-major bell chord
    t = t_(d); return sum(0.16 * (0.8 ** i) * np.sin(2 * np.pi * f * t) * env(len(t), 0.002, 1.1) for i, f in enumerate((587.33, 739.99, 880.0, 1174.66)))

FX = C["dopoln"] - 0.25   # fox cameo (src/film.js foxT): teleport in, hook on 13, stretch, snap on 46, teleport out
CUTS = [C["l3"], C["l4"], C["l5"], C["l6"] + 1.1, C["l8"] + 0.25, C["l9"], C["l12"], C["l13"]]   # src/film.js sweep() cuts
# every SFX tied to a visual event of the ALT edit (cuts, macro moves, tooth steps, stage switches, elastic); never over the voice
ev = [(0.15, glass(1760, 0.6)), (1.6, air(0.8, False)), (3.2, air(0.7)), (4.5, glass(1174, 0.5)),            # macro 17 -> pull-out -> occlusal
      (C["posled"] - 0.05, glass(1320)), (C["oporu"] - 0.05, glass(990)),
      *[(c - 0.2, air(0.45, i % 2 == 0)) for i, c in enumerate(CUTS)],
      (C["raspred"] - 0.05, glass(1100)), (C["odnovr"] + 0.2, latex(0.8)), (C["kakie"] - 0.2, hit(70, 0.7)),
      (C["sedmye"] - 0.9, glass(1480)), (C["sedmye"], knock(150)), (C["shestye"], knock(165)), (C["premol"], knock(180)),
      (C["klyki"], knock(195)), (C["klyki"] + 0.9, sweep(0.7, 700, 260)),
      (C["neobyaz"] - 0.05, glass(990)), (C["perekr"] - 0.05, glass(1320)),
      *[(C["perekr"] - 0.2 + i * (C["pyatdesyat"] - C["perekr"]) / 6, tick(1900) * 0.35) for i in range(6)],
      (C["tridtsat"] - 0.05, glass(1480)), (C["pyatdesyat"] - 0.05, glass(1660)),
      (C["poocheredno"], knock(170)), (C["gruppy"], knock(190)), (C["frog"] - 0.05, glass(1320)),
      (C["l9"] - 0.4, hit(46, 1.3)), (C["dopoln"] - 0.6, tick(1500)),
      (FX, whoosh(0.22, 700, 4600)), (FX + 0.02, glass(2200, 0.3)), (FX + 0.56, knock(210)), (FX + 0.6, latex(0.6)),
      (FX + 1.24, knock(240)), (FX + 1.70, whoosh(0.2, 4600, 800)), (FX + 1.72, glass(2400, 0.3)),
      (FX + 2.1, air(0.5)), (FX + 2.3, latex(0.9)), (C["elastiki"] - 0.05, glass(1100)),           # macro on hook 13: ring tension
      (C["vinty"] - 0.2, air(0.5, False)), (C["vinty"] + 0.1, knock(230)),                          # macro on button 46
      (C["reaktiv"] - 0.25, hit(70, 0.8)), (C["reaktiv"] - 0.05, glass(740)),
      (C["tri"] - 0.05, glass(990)), (C["q1"] - 0.05, knock(160)), (C["q2"] - 0.05, knock(180)), (C["q3"] - 0.05, knock(200)),
      (C["l13"] - 0.3, hit(44, 1.4)), (C["ankorazh"] - 0.05, glass(1480)), (OUTRO + 0.2, bell())]
sfx = np.zeros(N)
for at, x in ev:
    i = int(at * SR); sfx[i:i + len(x)] += x[: max(0, N - i)]

# ALT bed: D major -> B minor -> G -> A, soft triangle pad + plucked eighth-note arpeggio at 96 bpm; lifts after hook 3
chords = [(146.83, 220.0, 293.66, 369.99), (123.47, 185.0, 246.94, 293.66), (98.0, 196.0, 246.94, 293.66), (110.0, 220.0, 277.18, 329.63)]
t = np.arange(N) / SR; pad = np.zeros(N); arp = np.zeros(N); L = 60 / 96 * 4      # one bar per chord
tri = lambda ph: 2 / np.pi * np.arcsin(np.sin(ph))
for k in range(int(DUR / L) + 1):
    a, b = int(k * L * SR), min(N, int((k + 1) * L * SR + 0.4 * SR))
    if a >= N: break
    tt = t[a:b] - k * L; ch = chords[k % 4]
    pad[a:b] += sum(tri(2 * np.pi * f * tt) for f in ch[:3]) * np.minimum(1, tt / 0.5) * np.minimum(1, (L + 0.4 - tt) / 0.5)
    for j in range(8):                                    # eighth notes through the chord tones, one octave up
        f = ch[[1, 2, 3, 2][j % 4]] * 2; s0 = a + int(j * L / 8 * SR); n = min(int(0.35 * SR), N - s0)
        if n <= 0: continue
        u = np.arange(n) / SR; arp[s0:s0 + n] += np.sin(2 * np.pi * f * u) * np.exp(-u * 9) * (0.9 if j % 2 == 0 else 0.6)
lift = 0.75 + 0.45 * (t > C["l10"])
bed = (lp(pad, 1400) * 0.035 + lp(arp, 3500) * 0.022) * lift * np.minimum(1, t / 0.4) * np.clip((DUR - t) / 1.5, 0, 1)

def w(p, x):
    x = x / max(1e-9, np.abs(x).max()) * 0.9 if p.name == "sfx_alt.wav" else x
    wavfile.write(p, SR, np.repeat((x[:, None] * 32767).clip(-32767, 32767).astype(np.int16), 2, 1))
w(O / "sfx_alt.wav", sfx * 0.9); w(O / "bed.wav", bed)
fc = ("[0:a]apad=whole_dur={d},highpass=f=70,acompressor=threshold=-20dB:ratio=3:attack=5:release=120[vo];"
      "[vo]asplit=2[vo1][vo2];"
      "[1:a]volume=0.55[sf];[2:a]volume=1.0[bd];[sf][bd]amix=inputs=2:normalize=0[mus];"
      "[mus][vo2]sidechaincompress=threshold=0.03:ratio=6:attack=15:release=300[duck];"
      "[vo1][duck]amix=inputs=2:normalize=0,highpass=f=60,loudnorm=I=-14.8:TP=-1.5:LRA=9,atrim=0:{d}[o]").format(d=round(DUR, 3))
subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", str(V / "voice_placed.wav"), "-i", str(O / "sfx_alt.wav"), "-i", str(O / "bed.wav"),
                "-filter_complex", fc, "-map", "[o]", "-ar", "48000", str(O / "mix.wav")], check=True)
print("mix", round(DUR, 3), "s")
