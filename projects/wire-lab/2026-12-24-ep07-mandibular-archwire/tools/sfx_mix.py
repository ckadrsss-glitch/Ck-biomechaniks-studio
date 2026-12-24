"""WIRE LAB EP07 (finishing bends): procedural music bed + ASMR foley (numpy synthesis: no samples, no licence questions), no voice-over.

    node tools/cues.mjs && .venv-ck/bin/python projects/wire-lab/2026-12-24-ep07-mandibular-archwire/tools/sfx_mix.py
    -> outputs/wire-lab/ep07/audio/{bed.wav, sfx.wav, mix.wav}

Every foley sound is placed on a visual event of the timeline (cues.json written from src/timeline.js): plier slide-in,
jaw grip, wire creak while it bends (length = bend duration), jaw release ping, tool swap, cutter snap, off-cut tinkle,
plier grips, bends, cut, slot seat, hook engagement, recovery accent, outro chord. The bed is a quiet minimal pad
that ducks under the foley. Loudness: -15 LUFS integrated, -1.5 dBTP (same target as the studio's other reels).
"""
import json, subprocess
from pathlib import Path
import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfilt

ROOT = Path(__file__).resolve().parents[4]
O = ROOT / "outputs" / "wire-lab" / "ep07" / "audio"; O.mkdir(parents=True, exist_ok=True)
C = json.loads((O / "cues.json").read_text())
SR = 48000; DUR = C["duration"]; N = int(DUR * SR); rng = np.random.default_rng(11)
t_ = lambda d: np.arange(int(d * SR)) / SR

def env(n, a=0.004, r=0.2):
    t = np.arange(n) / SR; return np.minimum(1, t / max(a, 1e-4)) * np.exp(-t / max(r, 1e-4))
def bp(x, lo, hi): return sosfilt(butter(2, [lo, hi], "bandpass", fs=SR, output="sos"), x)
def lp(x, f): return sosfilt(butter(2, f, "lowpass", fs=SR, output="sos"), x)
def hp(x, f): return sosfilt(butter(2, f, "highpass", fs=SR, output="sos"), x)
def modes(fs, d, decay, amp=1.0):                     # struck steel: a few inharmonic partials
    t = t_(d); return amp * sum(np.sin(2 * np.pi * f * t + rng.uniform(0, 6)) * np.exp(-t / (decay * (0.7 ** i))) * (0.75 ** i) for i, f in enumerate(fs))

# ---- foley -----------------------------------------------------------------------------------------------------------
def grip():          # jaws close on the wire: tight metal tick + short body
    n = int(0.12 * SR); x = 0.7 * bp(rng.standard_normal(n), 2500, 9000) * env(n, 0.0005, 0.006)
    return x + 0.35 * modes([3150, 4870, 7020], 0.12, 0.018) + 0.25 * lp(rng.standard_normal(n), 700) * env(n, 0.001, 0.01)
def release():       # jaws open: small spring-back ping
    return 0.28 * modes([2650, 4210, 6110], 0.35, 0.06) + 0.15 * bp(rng.standard_normal(int(0.35 * SR)), 3000, 8000) * env(int(0.35 * SR), 0.0005, 0.004)
def creak(d, big=False):   # wire bending around the beak: friction grains whose rate rises, faint tonal strain
    n = int(d * SR); out = np.zeros(n); t = 0.0
    while t < d:
        u = t / d; rate = 70 + 260 * u ** 1.3; g = int(0.004 * SR)
        i = int(t * SR)
        if i + g < n: out[i:i + g] += rng.uniform(0.4, 1) * np.hanning(g) * rng.standard_normal(g)
        t += rng.exponential(1 / rate)
    lo, hi = (500, 2600) if big else (700, 3400)
    x = 0.9 * bp(out, lo, hi); tt = t_(d)[:n]
    f = (240 if big else 320) * (1 + 0.5 * tt / d); x += 0.05 * np.sin(2 * np.pi * np.cumsum(f) / SR) * np.sin(np.pi * tt / d)
    return x * np.sin(np.pi * np.minimum(1, tt / d)) ** 0.5
def slide(d=0.5):    # instrument moving in / tool swap: airy metal slide
    n = int(d * SR); w = np.sin(np.pi * np.linspace(0, 1, n)) ** 2
    return 0.18 * bp(rng.standard_normal(n), 1800, 7000) * w + 0.08 * bp(rng.standard_normal(n), 300, 900) * w
def clack():         # tool set down
    n = int(0.25 * SR); return 0.4 * lp(rng.standard_normal(n), 1200) * env(n, 0.001, 0.02) + 0.2 * modes([1650, 2470], 0.25, 0.05)
def snap():          # hard-wire cutter
    n = int(0.3 * SR); x = 1.0 * hp(rng.standard_normal(n), 1500) * env(n, 0.0003, 0.004)
    return x + 0.5 * modes([4100, 6650, 9200], 0.3, 0.05) + 0.4 * lp(rng.standard_normal(n), 400) * env(n, 0.001, 0.015)
def tinkle():        # off-cut lands: three diminishing pings
    out = np.zeros(int(0.9 * SR))
    for k, (dt, a) in enumerate([(0.0, 0.35), (0.22, 0.2), (0.38, 0.1)]):
        s = modes([5200 + 300 * k, 7900, 10400], 0.3, 0.035, a); i = int(dt * SR); out[i:i + len(s)] += s[: len(out) - i]
    return out
def ratchet(d, soft=False):   # turret knob turning: detent clicks with a faint drum hum
    n = int(d * SR); x = np.zeros(n); rate = 9 if not soft else 6; k = 0
    while k / rate < d: s = 0.28 * modes([3100, 4700, 6900], 0.03, 0.006) * (0.6 if soft else 1); i = int(k / rate * SR); j = min(n, i + len(s)); x[i:j] += s[: j - i]; k += 1
    tt = np.arange(n) / SR; return x + 0.03 * lp(rng.standard_normal(n), 400) * env(n, 0.05, 0.2)
def tubeslide(d):    # wire end slides into the tube lumen
    n = int(d * SR); tt = np.linspace(0, 1, n); return 0.16 * bp(rng.standard_normal(n), 2500, 8000) * np.sin(np.pi * tt) * (0.6 + 0.4 * np.sin(2 * np.pi * 23 * tt * d))
def slotclick():     # wire seats in the bracket slot
    return 1.2 * grip()
def tension(d):      # activation pull: low elastic strain, rising
    tt = t_(d); f = 90 * 1.8 ** (tt / d)
    return 0.22 * np.sin(2 * np.pi * np.cumsum(f) / SR) * np.sin(np.pi * tt / d) ** 0.7 + 0.4 * creak(d, True)[: len(tt)] * 0.5
def thud(f=55, d=1.0):
    tt = t_(d); return 0.7 * np.sin(2 * np.pi * f * tt * (1 + 0.5 * np.exp(-tt * 20))) * env(len(tt), 0.002, 0.25)
def sweep(d=0.8, f0=700, f1=180):
    tt = t_(d); f = f0 * (f1 / f0) ** (tt / d); return 0.18 * np.sin(2 * np.pi * np.cumsum(f) / SR) * np.sin(np.pi * tt / d) ** 1.5
def shimmer(d=1.0):
    tt = t_(d); return 0.07 * bp(rng.standard_normal(len(tt)), 5000, 11000) * np.sin(np.pi * tt / d) + 0.05 * np.sin(2 * np.pi * 1760 * tt) * np.sin(np.pi * tt / d) ** 2
def whoosh(d=0.5): return 1.2 * slide(d)
def chime(d=3.0):
    tt = t_(d); return sum(0.16 * np.sin(2 * np.pi * f * tt) * env(len(tt), 0.003, 1.1) * (0.8 ** i) for i, f in enumerate([293.66, 440.0, 587.33, 880.0]))

sfx = np.zeros(N)
def put(t, s, g=1.0):
    i = int(t * SR); j = min(N, i + len(s)); sfx[i:j] += g * s[: j - i]
for c in C["cues"]:
    k, t = c["kind"], c["t"]
    if k == "grip": put(t, grip())
    elif k == "cutgrip": put(t, 0.6 * grip())
    elif k == "release": put(t, release())
    elif k == "bend": put(t, creak(c["dur"], bool(c.get("big"))), 0.9)
    elif k == "swap": put(t, slide(0.45)); put(t + 0.3, clack(), 0.5)
    elif k == "slide": put(t, slide(0.6), 0.5 if c.get("soft") else 0.8)
    elif k == "ratchet": put(t, ratchet(c["dur"], bool(c.get("soft"))), 0.9)
    elif k == "clack": put(t, clack(), 0.5)
    elif k == "tick": put(t, 0.35 * modes([5600, 8200], 0.12, 0.01), 0.9)
    elif k == "snap": put(t, snap())
    elif k == "offcut": put(t, tinkle())
    elif k == "tubeslide": put(t, tubeslide(c["dur"]))
    elif k == "slot": put(t, slotclick())
    elif k == "pull": put(t, tension(c["dur"]))
    elif k == "cinch": put(t, creak(c["dur"]), 0.8); put(t + c["dur"], release(), 0.7)
    elif k == "hit": put(t, thud(52, 1.2), 0.8)
    elif k == "sweep": put(t, sweep(0.9))
    elif k == "sweepUp": put(t, sweep(0.9, 200, 700))
    elif k == "whoosh": put(t - 0.2, whoosh(0.5), 0.8)
    elif k == "shimmer": put(t, shimmer(0.9))
    elif k == "outro": put(t, chime(3.0), 0.9)

# ---- minimal bed: D-minor pad, soft sub pulse that tightens in the biomechanics section --------------------------------
tt = np.arange(N) / SR; S = C["sections"]
pad = sum(a * np.sin(2 * np.pi * f * tt + 0.3 * np.sin(2 * np.pi * 0.11 * tt * (i + 1))) for i, (f, a) in enumerate([(73.42, .5), (110.0, .35), (146.83, .25), (174.61, .18), (220.0, .12)]))
pad = lp(pad, 1200) * 0.22
bpm = 96; beat = 60 / bpm; pulse = np.zeros(N); k = 0
while k * beat < C["outro"]:
    tb = k * beat
    if tb >= S["material"][0]:
        a = 0.55 if tb >= S["biomech"][0] else 0.35
        s = thud(49, 0.5) * a; i = int(tb * SR); j = min(N, i + len(s)); pulse[i:j] += s[: j - i]
        if tb >= S["install"][0] and k % 2 == 1:
            h = 0.05 * bp(rng.standard_normal(int(0.05 * SR)), 6000, 12000) * env(int(0.05 * SR), 0.0005, 0.01); i2 = int(tb * SR); pulse[i2:i2 + len(h)] += h[: N - i2]
    k += 1
shape = np.interp(tt, [0, 0.8, S["install"][0], S["biomech"][0], C["outro"] - 0.3, C["outro"] + 0.4, DUR - 0.6, DUR], [0, .7, .8, 1, 1, .55, .5, 0])
bed = (pad + pulse * 0.5) * shape
# duck the bed under foley (envelope follower)
e = np.abs(lp(np.abs(sfx), 12)); duck = 1 - 0.45 * np.clip(e / (e.max() + 1e-9) * 3, 0, 1)
mix = bed * duck + sfx
mix[:int(0.01 * SR)] *= np.linspace(0, 1, int(0.01 * SR)); mix[-int(0.3 * SR):] *= np.linspace(1, 0, int(0.3 * SR))
st = lambda x: (np.stack([x, x], 1) / (np.abs(x).max() + 1e-9) * 0.8 * 32767).astype(np.int16)
wavfile.write(O / "bed.wav", SR, st(bed)); wavfile.write(O / "sfx.wav", SR, st(sfx)); wavfile.write(O / "raw.wav", SR, st(mix))
subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", str(O / "raw.wav"), "-af", "highpass=f=40,loudnorm=I=-16:TP=-4:LRA=11,alimiter=limit=0.63:level=disabled", "-ar", "48000", str(O / "mix.wav")], check=True)
print("mix ->", O / "mix.wav", f"{DUR:.1f} s,", len(C["cues"]), "cues")
