"""Soundtrack: Russian voice lines + movement sounds, synchronised with src/film.py. python sound.py <clipsDir> <silent.mp4> <out.mp4>
Clips: narration.mp3 (Prince Nuri, one read) and the sound effects, all ElevenLabs. The picture is copied, not re-encoded."""
import json, subprocess, sys
from pathlib import Path
import numpy as np
SR, D = 48000, 60; C, SRC, OUT = Path(sys.argv[1]), sys.argv[2], sys.argv[3]; N = SR * D
def load(n):
    r = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(C / f'{n}.mp3'), '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True)
    return np.frombuffer(r.stdout, np.float32).astype(float)
def trim(x, db=-42):
    e = np.sqrt(np.convolve(x ** 2, np.ones(480) / 480, 'same')); i = np.flatnonzero(e > e.max() * 10 ** (db / 20)); return x[i[0]:i[-1] + 1]
rms = lambda x: np.sqrt(np.mean(x ** 2)) + 1e-9
def fade(x, a, b):
    x = x.copy(); a, b = min(int(a * SR), len(x) // 2), min(int(b * SR), len(x) // 2)
    if a: x[:a] *= np.sin(np.linspace(0, np.pi / 2, a)) ** 2
    if b: x[-b:] *= np.cos(np.linspace(0, np.pi / 2, b)) ** 2
    return x
def pitch(x, k): return np.interp(np.arange(0, len(x) - 1, k), np.arange(len(x)), x)      # k > 1: higher and shorter
def hold(x, sec, xf=.12):
    """loop with cross-fades until it lasts sec"""
    n, k = int(sec * SR), int(min(xf * SR, len(x) // 3)); o = np.zeros(n + len(x)); p = 0
    w = x.copy(); w[:k] *= np.sin(np.linspace(0, np.pi / 2, k)); w[-k:] *= np.cos(np.linspace(0, np.pi / 2, k))
    while p < n: o[p:p + len(w)] += w; p += len(w) - k
    return o[:n]
fx = np.zeros((N, 2)); vo = np.zeros(N); LOG = []
def put(name, x, t, db, pan=0., a=.02, b=.05):
    """db: RMS level (dBFS); pan -1 left .. +1 right"""
    x = fade(x / rms(x) * 10 ** (db / 20), a, b); x = np.tanh(x * 1.2) / 1.2; i = int(t * SR); x = x[:N - i]; g = (pan + 1) * np.pi / 4
    fx[i:i + len(x), 0] += x * np.cos(g) * 1.414; fx[i:i + len(x), 1] += x * np.sin(g) * 1.414; LOG.append((t, round(t + len(x) / SR, 2), name))
S = {n: trim(load(n)) for n in 'saw resorb tension glide whoosh pops'.split()}; k = load('click'); S['click'] = k[int(.60 * SR):int(.95 * SR)]
q = load('scalpel'); S['slice'] = q[int(1.32 * SR):int(1.80 * SR)]
wh = lambda t, db=-27, p=0., k=1.: put('whoosh', pitch(S['whoosh'], k), t, db, p, .05, .2)
pops = lambda t, db, k, p=0.: put('pops', pitch(S['pops'], k), t, db, p, .005, .05)
# 1 hook: tooth pushed by the force (left) | tooth turning back under fibre tension (right)
wh(0, -28); put('glide', hold(S['glide'], 3.2), .35, -27, -.7, .3, .5); put('tension', hold(S['tension'], 3.0), .6, -29, .7, .3, .4)
# 2 corticotomy: insert comes in, two cuts, insert leaves
wh(3.85); wh(4.75, -29, .3, .85); put('saw', hold(S['saw'], 2.2), 5.9, -27, -.15, .06, .12); wh(8.15, -31, 0, 1.25); put('saw', hold(pitch(S['saw'], 1.04), 2.2), 8.8, -27, .1, .06, .12); wh(11.1, -29, .4, .85)
# 3 RAP: spread, inflammation, osteoclasts, resorption, osteoblasts
put('spread', hold(pitch(S['glide'], .7), 3.2), 12.0, -28, 0, 1.2, .8); wh(15.2, -27, 0, .9)
for t, p in ((15.75, -.3), (16.3, .3), (16.85, 0)): pops(t, -31, 1.35, p)
for t, p in ((17.2, -.4), (17.75, .35), (18.3, .1)): pops(t, -27, .62, p)
put('resorb', hold(S['resorb'], 2.7), 18.1, -25, 0, .5, .5)
for t, p in ((20.7, -.3), (21.15, .3), (21.6, 0)): pops(t, -29, 1.15, p)
# 4 same force, two rates
wh(22.8); put('glide', hold(S['glide'], 4.4), 23.9, -28, -.6, .5, .6); put('glide', hold(pitch(S['glide'], 1.22), 4.4), 23.9, -25, .6, .5, .6)
# 5 derotation, section, wire off, relapse
wh(28.8); put('click', S['click'], 30.1, -21); put('glide', hold(S['glide'], 2.7), 30.4, -26, 0, .4, .5); put('tension', hold(S['tension'], 2.6), 30.9, -29, 0, .8, .4); wh(33.4, -28, 0, .75)
put('click', S['click'], 36.25, -19); put('tension', hold(pitch(S['tension'], .9), 1.7), 36.9, -20, .1, .2, .3)
# 6 fiberotomy: labial and lingual sweep
wh(38.8); put('slice', hold(S['slice'], 2.0, .08), 40.5, -23, .15, .15, .25); put('slice', hold(pitch(S['slice'], 1.06), 2.0, .08), 43.1, -23, -.15, .15, .25); put('release', pitch(S['tension'][::-1], .8)[:int(1.2 * SR)], 45.2, -31, 0, .05, .9)
# 7 healing, retainer
put('healing', hold(pitch(S['glide'], .8), 2.6), 48.0, -31, 0, .8, .8)
for t, p in ((48.5, -.3), (49.2, .3), (49.9, 0)): pops(t, -32, 1.2, p)
wh(50.75); put('click', pitch(S['click'], .9), 51.75, -23)
# 8 comparison
wh(53.75); pops(54.7, -31, .8, -.6); pops(54.95, -31, .8, .6); wh(57.7, -28, 0, .7)
# one continuous read (narration.mp3) cut at the pauses: (from, to, start in the film)
V = [(0, 3.32, .35), (3.32, 8.25, 4.45), (8.25, 13.57, 12.25), (13.57, 17.0, 23.3), (17.0, 21.64, 32.25), (21.64, 23.98, 37.15), (23.98, 27.08, 39.7), (27.08, 29.47, 48.05), (29.47, 31.72, 51.3), (31.72, 35.29, 55.85)]; ends = []
nar = load('narration'); lv = 10 ** (-19 / 20) / rms(nar[np.abs(nar) > .02])
for n, (a, b, t) in enumerate(V, 1):
    x = fade(trim(nar[int(a * SR):int(b * SR)], -40) * lv, .008, .04); x = np.tanh(x); i = int(t * SR); vo[i:i + len(x)] += x; ends.append((n, t, round(t + len(x) / SR, 2)))
assert all(ends[i][2] < ends[i + 1][1] for i in range(len(ends) - 1)), ends
e = np.convolve(np.abs(vo), np.ones(4800) / 4800, 'same'); duck = 1 - .55 * np.clip(e / .03, 0, 1); w = np.hanning(7200); duck = np.convolve(np.pad(duck, 3600, 'edge'), w / w.sum(), 'valid')[:N]     # voice first: effects -7 dB under speech
f = np.fft.rfftfreq(N, 1 / SR); r = np.random.default_rng(1); room = np.stack([np.fft.irfft(np.fft.rfft(r.normal(size=N)) * (f > 40) / np.maximum(f, 40) * np.exp(-f / 900), N) for _ in range(2)], 1)
fx = fx * duck[:, None] + room / rms(room) * 10 ** (-48 / 20); mix = fx + vo[:, None];      # quiet room tone: no digital silence between sounds mix[-int(.4 * SR):] *= np.linspace(1, 0, int(.4 * SR))[:, None]
raw = C / 'mix.f32'; mix.astype(np.float32).tofile(raw); I = ['-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', str(raw)]
r = subprocess.run(['ffmpeg', '-hide_banner', *I, '-af', 'alimiter=limit=.4:level=0,loudnorm=I=-15:TP=-2.8:LRA=11:print_format=json', '-f', 'null', '-'], capture_output=True, text=True).stderr; m = json.loads(r[r.rindex('{'):])
af = f"alimiter=limit=.4:level=0,loudnorm=I=-15:TP=-2.8:LRA=11:measured_I={m['input_i']}:measured_TP={m['input_tp']}:measured_LRA={m['input_lra']}:measured_thresh={m['input_thresh']}:offset={m['target_offset']},aresample={SR}"
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', SRC, *I, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-af', af, '-c:a', 'aac', '-b:a', '160k', '-t', str(D), '-movflags', '+faststart', OUT], check=True); raw.unlink()
print(ends); print('voice rms/sfx rms under voice', round(20 * np.log10(rms(vo[vo != 0]) / rms(fx[vo != 0])), 1), 'dB')
