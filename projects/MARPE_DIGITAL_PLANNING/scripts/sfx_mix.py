"""MARPE: procedural sound design (numpy synthesis — no third-party samples, no licence questions) and the final mix.
    .venv-ck/bin/python scripts/sfx_mix.py   # case_local/voice/voice_placed.wav -> case_local/audio/{sfx,bed,mix}.wav
Every SFX is tied to a visual event of src/timeline.js (scan, components, metal formation, bicortical accent, photo).
VO stays on top: bed + SFX ducked under the voice (sidechain), loudness -15 LUFS / -1.5 dBTP."""
import json, re, subprocess
from pathlib import Path
import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfilt
M = Path(__file__).resolve().parents[1]; V = M / 'case_local/voice'; O = M / 'case_local/audio'; O.mkdir(parents=True, exist_ok=True)
WORDS = json.loads(re.search(r'WORDS = (\[.*\]);', (M / 'src/cues.js').read_text()).group(1))
def cue(w, n=1, after=0.0):
    k = 0
    for x in WORDS:
        if x['a'] >= after and re.sub(r'[^а-яёa-z\-]', '', x['w'].lower()) == w:
            k += 1
            if k == n: return x['a']
    raise KeyError(w)
SR = 48000; OUTRO = 60.45; DUR = OUTRO + 3.0; N = int(DUR * SR); rng = np.random.default_rng(11)
S = dict(s1=0, s2=4.8, s3=11.6, s4=18.0, s5=29.6, s6=38.6, s7=50.8, s8=56.0)
t_ = lambda d: np.arange(int(d * SR)) / SR
def env(n, a=0.004, r=0.2): t = np.arange(n) / SR; return np.minimum(1, t / max(a, 1e-4)) * np.exp(-t / max(r, 1e-4))
def bp(x, lo, hi): return sosfilt(butter(2, [lo, hi], 'bandpass', fs=SR, output='sos'), x)
def lp(x, f): return sosfilt(butter(2, f, 'lowpass', fs=SR, output='sos'), x)
def pop(f=880): d = 0.18; t = t_(d); return 0.32 * np.sin(2 * np.pi * f * t * (1 + 0.15 * np.exp(-t * 30))) * env(len(t), 0.002, 0.05)
def tick(f=1400): d = 0.06; t = t_(d); return 0.3 * np.sin(2 * np.pi * f * t) * env(len(t), 0.001, 0.015)
def whoosh(d=0.6, f0=300, f1=3000):
    n = int(d * SR); x = rng.standard_normal(n + 4096); out = np.zeros(n); seg = 512
    for i in range(0, n, seg):
        f = f0 * (f1 / f0) ** (i / n); out[i:i + seg] = bp(x[i:i + seg + 2048], f * 0.7, min(f * 1.4, 20000))[: len(out[i:i + seg])]
    return 0.32 * out * np.sin(np.pi * np.linspace(0, 1, n)) ** 2
def hit(f=55, d=1.3): t = t_(d); return 0.85 * np.sin(2 * np.pi * f * t * (1 + 0.6 * np.exp(-t * 18))) * env(len(t), 0.002, 0.3) + 0.2 * bp(rng.standard_normal(len(t)), 80, 900) * env(len(t), 0.001, 0.05)
def ping(f=1850, d=1.4, a=0.3):   # metal: inharmonic partials
    t = t_(d); parts = [(1, 1), (2.76, 0.5), (5.40, 0.28), (8.93, 0.15)]
    return a * sum(g * np.sin(2 * np.pi * f * k * t) * env(len(t), 0.0015, 0.35 / k ** 0.5) for k, g in parts)
def ratchet(d=2.0, rate=9):       # screwing in: periodic small metallic clicks
    out = np.zeros(int(d * SR))
    for i in range(int(d * rate)):
        c = ping(2600 + 300 * rng.random(), 0.12, 0.10) + 0.08 * bp(rng.standard_normal(int(0.12 * SR)), 2000, 7000) * env(int(0.12 * SR), 0.001, 0.01)
        j = int(i / rate * SR); out[j:j + len(c)] += c[: len(out) - j]
    return out
def slide(d=1.0): t = t_(d); return 0.12 * bp(rng.standard_normal(len(t)), 1800, 6000) * np.sin(np.pi * t / d) ** 2
def scanning(d=4.0):              # intraoral scanner: soft digital hum with shimmer
    t = t_(d); w = np.sin(np.pi * t / d) ** 0.7
    return w * (0.05 * np.sin(2 * np.pi * 180 * t) * (0.6 + 0.4 * np.sin(2 * np.pi * 3 * t)) + 0.045 * bp(rng.standard_normal(len(t)), 3500, 8000) * (0.5 + 0.5 * np.sin(2 * np.pi * 9 * t)) + 0.035 * np.sin(2 * np.pi * 2200 * t) * np.sin(2 * np.pi * 5 * t))
def rumble(d=3.0): t = t_(d); return 0.25 * lp(rng.standard_normal(len(t)), 120) * np.sin(np.pi * t / d) + 0.12 * np.sin(2 * np.pi * 46 * t) * np.sin(np.pi * t / d)
def chime(fs=(523.25, 659.25, 783.99, 1046.5), d=2.8): t = t_(d); return sum(0.16 * np.sin(2 * np.pi * f * t) * env(len(t), 0.003, 1.0) * (0.8 ** i) for i, f in enumerate(fs))
tS = cue('длины', 1, 38) - 0.2; tF = cue('проектируем'); tE = cue('конструкцию'); tB = cue('бикортикальной')
ev = [(0.0, hit(50, 1.4)), (0.05, ping(1650, 1.6, 0.18)), (1.3, ping(2300, 0.9, 0.12)), (2.55, whoosh(0.35, 3000, 400)), (2.72, hit(62, 0.8)), (3.0, pop(990)),
      (S['s2'] - 0.25, whoosh(0.5, 300, 2600)), (S['s2'], scanning(5.2)), (cue('передаём'), tick(1500)), (cue('технику'), pop(880)),
      (cue('тэ-зона') - 0.05, pop(740))] + [(16.5 + i * 0.22, tick(1300 + 120 * i)) for i in range(4)] + [
      (S['s4'] - 0.25, whoosh(0.4, 2600, 300)), (S['s4'], hit(70, 0.7)), (cue('клкт'), pop(880)),
      (cue('толщину'), pop(740)), (cue('направление'), pop(840)), (cue('индивидуальные') + 0.35, pop(940)),
      (S['s5'] - 0.2, whoosh(0.45, 400, 3000)), (S['s5'], hit(46, 1.6)), (S['s5'] + 0.6, ratchet(2.3)), (tB - 1.8, ratchet(2.0)),
      (tB, hit(58, 1.0)), (tB + 0.05, chime((659.25, 987.77), 1.8)),
      (S['s6'] - 0.3, whoosh(0.5, 2800, 300)), (tS, slide(1.2)), (tS + 1.1, ping(2100, 0.8, 0.14)),
      (tF, ping(1500, 1.4, 0.2)), (tF + 0.7, ping(1900, 1.2, 0.16)), (tE - 0.3, ping(1250, 1.6, 0.22)), (tE + 0.6, ping(1700, 1.2, 0.16)), (tE + 1.3, ping(2200, 1.0, 0.12)),
      (46.4, whoosh(0.9, 500, 2200)), (48.1, whoosh(0.7, 2200, 500)),
      (S['s7'] - 0.2, whoosh(0.5, 300, 2400)), (S['s7'] + 0.5, ratchet(0.8, 6)), (S['s7'] + 1.3, rumble(3.2)),
      (S['s8'] - 0.1, whoosh(0.8, 2000, 300)), (S['s8'] + 2.0, chime((523.25, 659.25, 783.99), 2.6)), (OUTRO + 0.5, chime())]
sfx = np.zeros(N)
for at, x in ev:
    i = int(at * SR); sfx[i:i + len(x)] += x[: max(0, N - i)]
# bed: calm pad (D minor -> Bb -> F -> C), lifts after the second hook, resolves on the clinical result
chords = [(146.83, 174.61, 220.0), (116.54, 146.83, 174.61), (130.81, 174.61, 220.0), (130.81, 164.81, 196.0)]
t = np.arange(N) / SR; bed = np.zeros(N); L = 4.0
for k in range(int(DUR / L) + 1):
    a, b = int(k * L * SR), min(N, int((k + 1) * L * SR + 0.5 * SR))
    if a >= N: break
    tt = t[a:b] - k * L; ch = chords[k % 4] if t[a] < S['s8'] else (174.61, 220.0, 261.63)
    seg = sum(np.sin(2 * np.pi * f * tt) + 0.3 * np.sin(2 * np.pi * 2 * f * tt + 0.3) + 0.12 * np.sin(2 * np.pi * 3 * f * tt) for f in ch)
    bed[a:b] += seg * np.minimum(1, tt / 0.7) * np.minimum(1, (L + 0.5 - tt) / 0.7)
pulse = 0.85 + 0.15 * np.sin(2 * np.pi * t * 2.0)   # slow heartbeat-like motion
bed = lp(bed, 1600) * 0.045 * pulse * (0.8 + 0.35 * (t > S['s5'])) * np.minimum(1, t / 0.4) * np.clip((DUR - t) / 1.5, 0, 1)
def wr(p, x, norm=False):
    if norm: x = x / max(1e-9, np.abs(x).max()) * 0.9
    wavfile.write(p, SR, np.repeat((x[:, None] * 32767).clip(-32767, 32767).astype(np.int16), 2, 1))
wr(O / 'sfx.wav', sfx, True); wr(O / 'bed.wav', bed)
fc = ('[0:a]apad=whole_dur={d},highpass=f=70,acompressor=threshold=-20dB:ratio=3:attack=5:release=120[vo];[vo]asplit=2[vo1][vo2];'
      '[1:a]volume=0.26[sf];[2:a]volume=0.6[bd];[sf][bd]amix=inputs=2:normalize=0[mus];'
      '[mus][vo2]sidechaincompress=threshold=0.03:ratio=6:attack=15:release=300[duck];'
      '[vo1][duck]amix=inputs=2:normalize=0,highpass=f=60,loudnorm=I=-15:TP=-1.5:LRA=9,atrim=0:{d}[o]').format(d=round(DUR, 3))
subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', str(V / 'voice_placed.wav'), '-i', str(O / 'sfx.wav'), '-i', str(O / 'bed.wav'),
                '-filter_complex', fc, '-map', '[o]', '-ar', '48000', str(O / 'mix.wav')], check=True)
print('mix', round(DUR, 3), 's')
