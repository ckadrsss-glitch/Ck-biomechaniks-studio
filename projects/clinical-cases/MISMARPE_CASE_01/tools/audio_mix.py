"""MISMARPE_CASE_01: procedural music bed + event SFX (numpy synthesis, no third-party samples) and the final mixes.

    python3 -I tools/audio_mix.py   # -> outputs/mismarpe01/audio/{music.wav, sfx.wav, mix_voice.wav, mix_novoice.wav}

Bed: dark minor pad (Am–F–C–G, 84 bpm) with a soft pluck pulse that enters after the hook, lifts at the match cut and
resolves into the outro. Ducked under the voice (sidechaincompress). Loudness -15 LUFS / -1.5 dBTP (studio Reels norm).
Every SFX is tied to a visual event (cues.json), never decoration.
"""
import json, subprocess
from pathlib import Path
import numpy as np

ROOT = Path(__file__).resolve().parents[4]
O = ROOT / "outputs" / "mismarpe01"; A = O / "audio"; A.mkdir(parents=True, exist_ok=True)
C = json.loads((O / "voice" / "cues.json").read_text())["cue"]
SR = 48000; DUR = C["duration"]; N = int(DUR * SR) + SR // 10
rng = np.random.default_rng(11)
t_ = lambda d: np.arange(int(d * SR)) / SR

def onepole(x, fc):           # simple low-pass (stable, no scipy)
    a = np.exp(-2 * np.pi * fc / SR); y = np.empty_like(x); s = 0.0
    for i in range(len(x)): s = (1 - a) * x[i] + a * s; y[i] = s
    return y
def lp(x, fc, n=2):
    for _ in range(n): x = onepole(x, fc)
    return x
def env(n, a=0.005, r=0.3):
    t = np.arange(n) / SR; return np.minimum(1, t / max(a, 1e-4)) * np.exp(-t / max(r, 1e-4))
def add(buf, x, at, g=1.0):
    i = int(at * SR); j = min(N, i + len(x)); buf[i:j] += g * x[: j - i]

# ---------- music bed ------------------------------------------------------------------------------------------
bpm = 84; beat = 60 / bpm; bar = 4 * beat
CH = [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]]          # Am F C G (MIDI)
hz = lambda m: 440 * 2 ** ((m - 69) / 12)
music = np.zeros(N)
t = np.arange(N) / SR
for k in range(int(DUR / bar) + 1):
    ch = CH[k % 4]; t0 = k * bar; n = int((bar + 1.2) * SR); tt = np.arange(n) / SR
    pad = sum(np.sin(2 * np.pi * hz(m) * tt + 0.3 * np.sin(2 * np.pi * 0.2 * tt)) + 0.35 * np.sin(2 * np.pi * hz(m) * 2.003 * tt) for m in ch)
    sh = np.minimum(1, tt / 0.9) * np.minimum(1, np.maximum(0, (bar + 1.2 - tt) / 1.2))
    add(music, pad * sh * 0.05, t0)
    add(music, np.sin(2 * np.pi * hz(ch[0] - 24) * tt) * sh * 0.09, t0)            # sub bass
# pluck pulse (eighths) from the digital workflow onward, intensity curve per section
inten = np.interp(t, [0, C["s2"] - 0.3, C["s2"], C["s4"] - 0.2, C["s4"], C["s5"], C["s6"], C["s7"], C["s9"], C["outro"], DUR],
                     [0, 0, .55, .6, .25, .55, .8, .75, .35, .2, 0])
step = beat / 2; k = 0
while k * step < DUR:
    at = k * step; ch = CH[int(at // bar) % 4]; m = ch[[0, 2, 1, 2][k % 4]] + 12
    n = int(0.5 * SR); tt = np.arange(n) / SR
    pl = (np.sin(2 * np.pi * hz(m) * tt) + 0.3 * np.sin(2 * np.pi * hz(m) * 3 * tt) * np.exp(-tt * 30)) * env(n, 0.003, 0.16)
    add(music, pl * 0.06 * inten[min(int(at * SR), N - 1)], at); k += 1
music = lp(music, 5200, 1)

# ---------- SFX ------------------------------------------------------------------------------------------------
sfx = np.zeros(N)
def whoosh(d=0.7):
    n = int(d * SR); x = rng.standard_normal(n); w = np.sin(np.pi * np.linspace(0, 1, n)) ** 2
    lo = lp(x, 900, 2); hi = x - lp(x, 2500, 1); u = np.linspace(0, 1, n)
    return (lo * (1 - u) + hi * u * 0.5) * w * 0.5
def hit(f=55, d=1.6):
    tt = t_(d); return 0.9 * np.sin(2 * np.pi * f * tt * (1 + 0.5 * np.exp(-tt * 14))) * env(len(tt), 0.002, 0.45) + 0.2 * lp(rng.standard_normal(len(tt)), 600) * env(len(tt), 0.001, 0.06)
def tick(f=1800):
    tt = t_(0.08); return 0.3 * np.sin(2 * np.pi * f * tt) * env(len(tt), 0.001, 0.018)
def scan(d=0.9):
    tt = t_(d); return (0.10 * np.sin(2 * np.pi * 2600 * tt) * np.sin(2 * np.pi * 9 * tt) ** 2) * np.sin(np.pi * tt / d)
def ping(f=1320):
    tt = t_(0.6); return 0.22 * (np.sin(2 * np.pi * f * tt) + 0.4 * np.sin(2 * np.pi * f * 2.01 * tt)) * env(len(tt), 0.002, 0.18)

S2, S3, S4, S5, S6, S7, S8, S9 = (C[k] for k in ("s2", "s3", "s4", "s5", "s6", "s7", "s8", "s9"))
add(sfx, tick(1500), 0.02); add(sfx, tick(1500), C["q2"] - 0.1); add(sfx, tick(1700), C["q3"] - 0.1)
add(sfx, whoosh(0.5), 1.8, 0.6)                                      # 3D model -> installed appliance
add(sfx, hit(52), C["mis"] - 0.05, 0.9)                              # MISMARPE title
for at in (S2 - 0.55, S3 - 0.6, S5 - 0.45, S6 - 0.3, S7 - 0.3, S8 - 0.3, S9 - 0.25):
    add(sfx, whoosh(0.65), at - 0.25, 0.45)
add(sfx, scan(1.0), S3 - 0.5, 0.9)
for i in range(5): add(sfx, tick(2100), S3 - 0.6 + 1.35 + i * 1.1, 0.8)   # panel focus steps
add(sfx, ping(990), S3 - 0.6 + 5.9, 0.9)                             # red-circle zone
add(sfx, hit(46, 2.0), S4 - 0.05, 1.0)                               # mid-video hook
add(sfx, scan(0.8), S6 - 0.3 + 101 / 30 - 0.4, 0.9)                  # digital -> clinical dissolve
for i in range(4): add(sfx, ping(1320 + 90 * i), C["transfer"] - 0.4 + i * 0.32, 0.55)
for i in range(4): add(sfx, ping(1100 + 110 * i), S8 + 0.05 + i * 0.34, 0.65)
add(sfx, whoosh(0.6), C["next"] - 0.8, 0.45)                         # split screen
add(sfx, hit(41, 2.6), C["open"] - 0.1, 0.8)                         # final hook
add(sfx, ping(660), C["outro"] + 0.55, 0.6)                          # logo

def wav(x, name):
    x = np.clip(x / max(1e-9, np.abs(x).max()) * 0.7, -1, 1); st = np.stack([x, x], 1)
    (A / name).write_bytes(b""); import wave
    with wave.open(str(A / name), "wb") as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((st * 32767).astype("<i2").tobytes())
wav(music, "music.wav"); wav(sfx, "sfx.wav")

V = str(O / "voice" / "voice_placed.wav")
dur = f"{DUR:.3f}"
common = "highpass=f=60,loudnorm=I=-15:TP=-1.5:LRA=11"
# with voice: bed ducked under VO
subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", V, "-i", str(A / "music.wav"), "-i", str(A / "sfx.wav"), "-filter_complex",
    "[0:a]asplit=2[v][sc];[1:a]volume=0.55[m];[m][sc]sidechaincompress=threshold=0.03:ratio=8:attack=20:release=350[md];"
    f"[2:a]volume=0.55[s];[v][md][s]amix=inputs=3:normalize=0:duration=longest,atrim=0:{dur},{common}[o]",
    "-map", "[o]", "-ar", "48000", str(A / "mix_voice.wav")], check=True)
subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", str(A / "music.wav"), "-i", str(A / "sfx.wav"), "-filter_complex",
    f"[0:a]volume=0.75[m];[1:a]volume=0.6[s];[m][s]amix=inputs=2:normalize=0:duration=longest,atrim=0:{dur},{common}[o]",
    "-map", "[o]", "-ar", "48000", str(A / "mix_novoice.wav")], check=True)
print("ok", DUR)
