"""TMJ LAB EP01 - procedural sound design (numpy synthesis, no third-party samples) and the mix.

    .venv-ck/bin/python tools/sfx_mix.py      # -> outputs/tmj01/audio/{sfx.wav, bed.wav, mix.wav}

The joint click is played exactly at the disc-reduction events of src/motion.js (tools/events.mjs), so picture and sound cannot drift.
VO on top, bed + SFX ducked, two-pass loudness -15 LUFS / -1.5 dBTP.
"""
import json, re, subprocess
from pathlib import Path
import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfilt
HERE = Path(__file__).resolve().parent; O = HERE.parents[3] / "outputs/tmj01"; V, A = O / "voice", O / "audio"; A.mkdir(exist_ok=True)
C = json.loads((V / "cues.json").read_text()); EV = json.loads(subprocess.run(["node", str(HERE / "events.mjs")], capture_output=True, text=True, check=True).stdout)
SR = 48000; OUT = C["end"] + .75; DUR = round((OUT + 3.0) * 30) / 30; N = int(round(DUR * SR)); rng = np.random.default_rng(11)
T = lambda d: np.arange(int(d * SR)) / SR
bp = lambda x, a, b: sosfilt(butter(2, [a, b], "bandpass", fs=SR, output="sos"), x)
lp = lambda x, f: sosfilt(butter(2, f, "lowpass", fs=SR, output="sos"), x)
def joint(g=1.0):                       # short dry articular click: two close transients, body resonance, no ring
    t = T(.16); n = rng.standard_normal(len(t)); y = bp(n, 900, 5200) * np.exp(-t / .004) * 1.1 + np.sin(2 * np.pi * 240 * t) * np.exp(-t / .016) * .7 + np.sin(2 * np.pi * 1150 * t) * np.exp(-t / .006) * .5
    d = int(.011 * SR); y[d:] += .55 * y[:-d].copy(); return g * y
def whoosh(d, a, b, g=.3):
    n = int(d * SR); x = rng.standard_normal(n + 4096); o = np.zeros(n); u = np.linspace(0, 1, n); K = 10
    for k in range(K): f = a * (b / a) ** ((k + .5) / K); o += bp(x, f * .75, min(f * 1.35, 20000))[:n] * np.clip(1 - np.abs(u * K - k - .5), 0, 1)
    return g * o * np.sin(np.pi * u) ** 2
def low(f=52, d=1.3, g=.6): t = T(d); return g * np.sin(2 * np.pi * (f * t + 1.2 * (1 - np.exp(-t * 16)))) * np.minimum(1, t / .004) * np.exp(-t / .3)
def tick(f=1500, g=.16): t = T(.07); return g * np.sin(2 * np.pi * f * t) * np.minimum(1, t / .001) * np.exp(-t / .013)
def seat(g=.45): t = T(.12); return g * (bp(rng.standard_normal(len(t)), 1800, 7000) * np.exp(-t / .006) + .4 * np.sin(2 * np.pi * 620 * t) * np.exp(-t / .02))
def chime(g=.11): t = T(2.6); return sum(g * .8 ** i * np.sin(2 * np.pi * f * t) * np.minimum(1, t / .004) * np.exp(-t / .9) for i, f in enumerate((392., 587.33, 783.99, 1174.66)))
s2, s3, s4, s5, s6 = C["l4"] - .35, C["l6"] - .15, C["l7"] - .25, C["l9"] - .1, C["l12"] - .25
ev = [(e["t"], joint(1.0 if e["open"] else .38) * (1 if e["t"] < 9 or s2 < e["t"] < s3 else .55)) for e in EV if e["t"] < s3 or s5 < e["t"] < s6]
ev += [(C["splint"] - .1, low(56)), (s2 - .1, whoosh(.9, 300, 1800, .22)), (C["treb"], tick(1250)), (s3 - .1, whoosh(1.6, 1800, 260, .26)), (C["sust"], tick(1300)), (C["psy"], tick(1450)), (C["pov"], tick(1600)),
       (s4, low(46, 1.6, .75)), (C["prikus"] - 2.15, seat()), (C["nedok"], tick(1250)), (s5 - .2, whoosh(.7, 1800, 400, .2)), (C["diag"], tick(1450)), (C["klin"], tick(1650)), (s6, low(50, 1.5, .7)), (OUT + .55, chime())]
sfx = np.zeros(N)
for a, x in ev: i = int(a * SR); x = x[:max(0, N - i)]; sfx[i:i + len(x)] += x
t = np.arange(N) / SR; bed = np.zeros(N); L = 6.0; CH = [(110., 164.81, 220., 261.63), (87.31, 130.81, 220., 261.63), (98., 146.83, 196., 293.66), (110., 146.83, 220., 293.66)]
for k in range(int(DUR / L) + 1):
    a, b = int(k * L * SR), min(N, int((k + 1) * L * SR + 1.5 * SR))
    if a >= N: break
    q = t[a:b] - k * L; bed[a:b] += sum(np.sin(2 * np.pi * f * q + i) + .25 * np.sin(4 * np.pi * f * q) for i, f in enumerate(CH[k % 4])) * np.minimum(1, q / 1.5) * np.minimum(1, (L + 1.5 - q) / 1.5)
gate = 1 - np.clip((t - (s4 - .8)) / .5, 0, 1) * np.clip((s4 + .9 - t) / .5, 0, 1)      # the bed drops out before the mid-film re-hook
bed = lp(bed, 1400) * .042 * np.minimum(1, t / 1.2) * np.clip((DUR - t) / 1.6, 0, 1) * (.15 + .85 * gate)
sfx *= .9 / np.abs(sfx).max()
for n, x in (("sfx", sfx), ("bed", bed)): wavfile.write(A / f"{n}.wav", SR, np.repeat((x[:, None] * 32767).clip(-32767, 32767).astype("i2"), 2, 1))
fc = (f"[0:a]apad=whole_dur={DUR},highpass=f=70,acompressor=threshold=-20dB:ratio=2.5:attack=6:release=140,asplit=2[v1][v2];[1:a]volume=0.6[s];[2:a]volume=1[b];[s][b]amix=inputs=2:normalize=0[m];"
      f"[m][v2]sidechaincompress=threshold=0.035:ratio=4:attack=15:release=280[d];[v1][d]amix=inputs=2:normalize=0,atrim=0:{DUR}[x];[x]")
IN = ["-i", str(V / "voice_placed.wav"), "-i", str(A / "sfx.wav"), "-i", str(A / "bed.wav")]; LN = "loudnorm=I=-15:TP=-1.5:LRA=11"
r = subprocess.run(["ffmpeg", "-hide_banner", *IN, "-filter_complex", fc + LN + ":print_format=json[o]", "-map", "[o]", "-f", "null", "-"], capture_output=True, text=True).stderr
m = json.loads(re.findall(r"\{[^{}]*\}", r)[-1])
subprocess.run(["ffmpeg", "-v", "error", "-y", *IN, "-filter_complex", fc + LN + f":measured_I={m['input_i']}:measured_TP={m['input_tp']}:measured_LRA={m['input_lra']}:measured_thresh={m['input_thresh']}:offset={m['target_offset']}[o]", "-map", "[o]", "-ar", "48000", str(A / "mix.wav")], check=True)
print("clicks", [(round(e["t"], 3), e["open"]) for e in EV]); print("mix", DUR)
