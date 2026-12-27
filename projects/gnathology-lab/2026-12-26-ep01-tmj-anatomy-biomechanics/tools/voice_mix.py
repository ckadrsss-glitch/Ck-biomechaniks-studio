"""EP01 Russian narration (Prince Nuri): place the approved lines on the picture, add a quiet procedural ambience, mix to -15 LUFS.

    .venv-ck/bin/python tools/voice_mix.py     # outputs/gnath01/voice2/{full,disc,muscles}.mp3 -> outputs/gnath01/audio/{voice,bed,mix}.wav

No tempo change. Long lines are cut only at pauses, so that each term is heard while its structure is labelled.
"""
import json, re, subprocess
from pathlib import Path
import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfilt
O = Path(__file__).resolve().parents[4] / "outputs/gnath01"; A = O / "audio"; A.mkdir(exist_ok=True)
SR, DUR = 48000, 88.0; N = int(SR * DUR); rng = np.random.default_rng(7)
# (take, cut from, cut to, film time at which the cut starts); full = the whole script in one take, disc / muscles = re-read blocks
CLIPS = [("full", 0, 3.6, .5), ("full", 3.80, 6.28, 6.2), ("full", 6.28, 10.2, 8.75), ("full", 10.26, 14.4, 14.7), ("full", 14.70, 17.36, 18.65), ("full", 17.38, 19.60, 21.35), ("full", 19.70, 23.95, 23.65),
         ("disc", 0, 5.3, 28.5), ("disc", 5.42, None, 35.7), ("full", 35.62, 39.40, 41.65), ("full", 39.46, 43.75, 45.8), ("full", 43.85, 49.0, 51.4), ("full", 49.30, 50.63, 60.2), ("full", 50.63, 53.7, 62.3),
         ("muscles", 5.45, 8.6, 65.9), ("muscles", 9.05, None, 68.95), ("full", 60.42, 66.0, 72.9), ("full", 66.03, None, 82.5)]
def load(i): return np.frombuffer(subprocess.run(["ffmpeg", "-v", "error", "-i", str(O / f"voice2/{i}.mp3"), "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True, check=True).stdout, "f4").astype(float)
voice = np.zeros(N); end = 0; F = int(.008 * SR); w = np.linspace(0, 1, F)
for i, a, b, t0 in CLIPS:
    x = load(i); x = x[int(a * SR):None if b is None else int(b * SR)].copy(); on = np.flatnonzero(np.abs(x) > .02); x[:F] *= w; x[-F:] *= w[::-1]
    s0, s1 = t0 + on[0] / SR, t0 + on[-1] / SR; assert s0 > end + .05, (i, a, s0, end); assert s1 < DUR; end = s1
    k = int(t0 * SR); voice[k:k + len(x)] += x; print(f"{i:8s}{a:6.2f}  speech {s0:6.2f}-{s1:6.2f}")
t = np.arange(N) / SR; sos = lambda f, k: butter(2, f, k, fs=SR, output="sos")
bed = np.zeros(N); L = 8.0; CH = [(98., 146.83, 220., 293.66), (87.31, 130.81, 220., 261.63), (110., 164.81, 220., 246.94), (82.41, 123.47, 196., 246.94)]
for k in range(int(DUR / L) + 1):
    a, b = int(k * L * SR), min(N, int((k * L + L + 2.5) * SR)); q = t[a:b] - k * L
    if a < N: bed[a:b] += sum((np.sin(2 * np.pi * f * q + i) + .2 * np.sin(4 * np.pi * f * q)) * (1 + .15 * np.sin(2 * np.pi * (.11 + .03 * i) * q)) for i, f in enumerate(CH[k % 4])) * np.clip(q / 2.5, 0, 1) * np.clip((L + 2.5 - q) / 2.5, 0, 1)
bed = sosfilt(sos(1200, "lowpass"), bed) * .006
for c in (14.0, 28.1, 41.2, 58.2, 72.2, 80.6):        # soft air on the scene changes
    d = 1.4; n = int(d * SR); k = int((c - d / 2) * SR); bed[k:k + n] += sosfilt(sos([250, 1400], "bandpass"), rng.standard_normal(n)) * .03 * np.sin(np.pi * np.linspace(0, 1, n)) ** 2
bed *= np.clip(t / 1.5, 0, 1) * np.clip((DUR - t) / 2.0, 0, 1)
for n, x in (("voice", voice), ("bed", bed)): wavfile.write(A / f"{n}.wav", SR, np.repeat((x[:, None] * 32767).clip(-32767, 32767).astype("i2"), 2, 1))
fc = ("[0:a]highpass=f=70,acompressor=threshold=-20dB:ratio=2.5:attack=6:release=140,asplit=2[v1][v2];[1:a][v2]sidechaincompress=threshold=0.035:ratio=4:attack=20:release=400[d];[v1][d]amix=inputs=2:normalize=0[x];[x]")
IN = ["-i", str(A / "voice.wav"), "-i", str(A / "bed.wav")]; LN = "loudnorm=I=-15:TP=-1.5:LRA=11"
def meas(args, f): return json.loads(re.findall(r"\{[^{}]*\}", subprocess.run(["ffmpeg", "-hide_banner", *args, "-filter_complex", f + LN + ":print_format=json[o]", "-map", "[o]", "-f", "null", "-"], capture_output=True, text=True).stderr)[-1])
m = meas(IN, fc)
subprocess.run(["ffmpeg", "-v", "error", "-y", *IN, "-filter_complex", fc + LN + f":measured_I={m['input_i']}:measured_TP={m['input_tp']}:measured_LRA={m['input_lra']}:measured_thresh={m['input_thresh']}:offset={m['target_offset']}:linear=true[o]", "-map", "[o]", "-ar", str(SR), "-t", str(DUR), str(A / "mix.wav")], check=True)
r = meas(["-i", str(A / "mix.wav")], "[0:a]"); print("mix LUFS", r["input_i"], "TP", r["input_tp"], "LRA", r["input_lra"])
