"""EP01 V2 sound design: procedural synthesis (numpy only, deterministic seed), no samples, no paid services.
usage: python3 tools/sound/synth.py tools/sound/cues.json <out.wav>
Layers: quiet minimalist pad + sparse felt-like arpeggio (music), restrained metallic tinks when wires are seated,
filtered friction when the archwire slides / is pulled, soft clicks (ligatures, cinch-back), soft tonal accents when
vectors appear, airy whooshes at scene changes and a short CK logo sting. Every cue is taken from cues.json, which
tools/sound/cues.mjs derives from src/timeline.js, so the sound stays in sync with the animation.
Levels are set for a background bed: master normalised afterwards with ffmpeg loudnorm (-16 LUFS, -1.5 dBTP)."""
import json, sys, wave
import numpy as np

SR = 48000
rng = np.random.default_rng(20261218)
cues = json.load(open(sys.argv[1])); out = sys.argv[2]
DUR = cues['duration']; N = int(DUR * SR)
L = np.zeros(N); R = np.zeros(N)

NOTE = {'C': -9, 'D': -7, 'E': -5, 'F': -4, 'G': -2, 'A': 0, 'B': 2}
def hz(n):
    name, acc, octv = n[0], ('b' if 'b' in n[1:-1] else '#' if '#' in n[1:-1] else ''), int(n[-1])
    k = NOTE[name] + (-1 if acc == 'b' else 1 if acc == '#' else 0) + 12 * (octv - 4)
    return 440.0 * 2 ** (k / 12)
CHORDS = {   # voicings (bass first)
    'Dm9': ['D2', 'A2', 'F3', 'C4', 'E4', 'A4'], 'Bbmaj7': ['Bb1', 'F2', 'D3', 'A3', 'F4'], 'Gm9': ['G1', 'D2', 'Bb2', 'F3', 'A3', 'D4'],
    'Fmaj7': ['F1', 'C2', 'A2', 'E3', 'C4', 'G4'], 'Am7': ['A1', 'E2', 'C3', 'G3', 'E4'], 'Bbmaj9': ['Bb1', 'F2', 'D3', 'A3', 'C4', 'F4'],
    'C6': ['C2', 'G2', 'E3', 'A3', 'D4', 'G4'], 'Fmaj9': ['F1', 'C2', 'A2', 'E3', 'G3', 'C4'], 'Dadd9': ['D2', 'A2', 'F#3', 'A3', 'E4', 'F#4']}

def env_adsr(n, a, d, s, r, sus_len):
    t = np.arange(n) / SR; e = np.zeros(n)
    e = np.where(t < a, t / max(a, 1e-4), e)
    m = (t >= a) & (t < a + d); e[m] = 1 - (1 - s) * (t[m] - a) / d
    m = (t >= a + d) & (t < sus_len); e[m] = s
    m = t >= sus_len; e[m] = s * np.exp(-(t[m] - sus_len) / max(r, 1e-3))
    return e

def put(sig, t0, gain=1.0, pan=0.0):
    i0 = int(t0 * SR)
    if i0 >= N: return
    if i0 < 0: sig = sig[-i0:]; i0 = 0
    n = min(len(sig), N - i0); g = gain
    L[i0:i0 + n] += sig[:n] * g * np.cos((pan + 1) * np.pi / 4) * 1.414
    R[i0:i0 + n] += sig[:n] * g * np.sin((pan + 1) * np.pi / 4) * 1.414

def spectral(x, lo, hi, slope=1.0):
    """zero-phase band filter by FFT mask (raised-cosine edges)"""
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR); m = np.ones_like(f)
    if lo: m *= np.clip((f - lo * 0.7) / (lo * 0.3), 0, 1) ** slope
    if hi: m *= np.clip((hi * 1.4 - f) / (hi * 0.4), 0, 1) ** slope
    return np.fft.irfft(X * m, len(x))

# ------------------------------------------------------------------ music bed
mus_L = np.zeros(N); mus_R = np.zeros(N)
segs = cues['music'] + [[DUR, None]]
for (t0, ch), (t1, _) in zip(segs[:-1], segs[1:]):
    a0, a1 = max(0.0, t0 - 0.9), min(DUR, t1 + 1.6)            # crossfade overlap
    n = int((a1 - a0) * SR); t = np.arange(n) / SR
    e = np.minimum(np.clip(t / 1.4, 0, 1), np.clip((a1 - a0 - t) / 1.8, 0, 1)) ** 1.5
    for j, nt in enumerate(CHORDS[ch]):
        f = hz(nt); amp = (0.9 if j == 0 else 0.42) / (1 + 0.15 * j)
        for det, side in ((-0.0018, -0.6), (0.0021, 0.6)):        # gentle chorus, stereo spread
            ph = rng.uniform(0, 2 * np.pi)
            s = np.sin(2 * np.pi * f * (1 + det) * t + ph) + 0.18 * np.sin(4 * np.pi * f * (1 + det) * t + ph)
            s *= 1 + 0.08 * np.sin(2 * np.pi * (0.07 + 0.03 * j) * t)   # slow breathing
            i0 = int(a0 * SR); g = amp * e
            mus_L[i0:i0 + n] += s * g * (0.5 - 0.35 * side); mus_R[i0:i0 + n] += s * g * (0.5 + 0.35 * side)
# sparse arpeggio (felt-like), every 1.6 s from the current chord's upper voices, silent under the outro sting
times = np.arange(2.0, cues['music'][-1][0] - 0.8, 1.6)
def chord_at(t):
    c = cues['music'][0][1]
    for a, ch in cues['music']:
        if a <= t: c = ch
    return c
for k, ta in enumerate(times):
    vo = CHORDS[chord_at(ta)][2:]; nt = vo[(k * 2) % len(vo)]; f = hz(nt) * 2
    n = int(1.8 * SR); t = np.arange(n) / SR
    s = (np.sin(2 * np.pi * f * t) + 0.25 * np.sin(4 * np.pi * f * t) * np.exp(-t / 0.15)) * np.exp(-t / 0.55) * np.clip(t / 0.006, 0, 1)
    i0 = int(ta * SR); m = min(n, N - i0); pan = 0.35 * np.sin(k * 1.7)
    mus_L[i0:i0 + m] += 0.10 * s[:m] * (1 - pan); mus_R[i0:i0 + m] += 0.10 * s[:m] * (1 + pan)
# warm low-pass of the bed, global fade in / out
mus_L = spectral(mus_L, 0, 3800); mus_R = spectral(mus_R, 0, 3800)
tt = np.arange(N) / SR; fade = np.clip(tt / 1.5, 0, 1) * np.clip((DUR - tt) / 1.2, 0, 1)
L += 0.075 * mus_L * fade; R += 0.075 * mus_R * fade

# ------------------------------------------------------------------ effects
def tink(f0, big=False):
    n = int(0.9 * SR); t = np.arange(n) / SR; s = np.zeros(n)
    for r, d, a in ((1.0, 0.32, 1.0), (2.756, 0.16, 0.55), (5.404, 0.08, 0.3), (8.933, 0.04, 0.15)):   # free-free bar modes
        s += a * np.sin(2 * np.pi * f0 * r * t + rng.uniform(0, 6)) * np.exp(-t / (d * (1.4 if big else 1)))
    click = spectral(rng.standard_normal(n) * np.exp(-t / 0.002), 3000, 12000)
    return (0.5 * s + 0.6 * click) * np.clip(t / 0.0007, 0, 1)

def slide(dur, pull=False):
    n = int((dur + 0.3) * SR); t = np.arange(n) / SR
    x = rng.standard_normal(n)
    grain = 1 + 0.6 * spectral(rng.standard_normal(n), 0, 40)       # irregular friction
    x = spectral(x * grain, 2500, 9000)
    env = np.clip(t / 0.12, 0, 1) * np.clip((dur + 0.3 - t) / 0.25, 0, 1)
    s = x * env * 0.5
    if pull:   # spring tension of the opening T-loop: very soft rising tone
        f = 520 + 160 * np.clip(t / dur, 0, 1); ph = 2 * np.pi * np.cumsum(f) / SR
        s += 0.18 * np.sin(ph) * env * np.clip(t / dur, 0, 1)
    return s

def click(metal=False):
    n = int(0.12 * SR); t = np.arange(n) / SR
    s = spectral(rng.standard_normal(n) * np.exp(-t / 0.0015), 1800, 9000) * 0.9
    s += (0.45 if metal else 0.18) * np.sin(2 * np.pi * (3400 if metal else 1900) * t) * np.exp(-t / (0.03 if metal else 0.012))
    return s

def accent(f, soft=False, dark=False):
    n = int(1.6 * SR); t = np.arange(n) / SR
    s = np.sin(2 * np.pi * f * t) + 0.3 * np.sin(2 * np.pi * 2.0 * f * t) * np.exp(-t / 0.12) + 0.5 * np.sin(2 * np.pi * f / 2 * t)
    s *= np.clip(t / (0.02 if not dark else 0.04), 0, 1) * np.exp(-t / (0.45 if not dark else 0.6))
    if dark: s = spectral(s, 0, 1800)
    return s * (0.5 if soft else 0.8)

def whoosh():
    n = int(1.3 * SR); t = np.arange(n) / SR; x = rng.standard_normal(n); out = np.zeros(n)
    for k in range(6):   # sweeping band (piecewise), peak at the scene change (t = 0.9 s)
        lo = 250 * 2 ** (k * 0.55); w = np.exp(-((t - (0.35 + 0.1 * k)) / 0.28) ** 2)
        out += spectral(x, lo, lo * 2.2) * w
    return out * np.clip((1.3 - t) / 0.35, 0, 1) * 0.35

def sting():
    n = int(3.2 * SR); t = np.arange(n) / SR
    low = np.sin(2 * np.pi * (58 - 14 * np.clip(t / 0.4, 0, 1)) * t) * np.exp(-t / 0.35) * np.clip(t / 0.01, 0, 1)
    bell = np.zeros(n)
    for f, a, d in ((hz('D5'), 1.0, 1.2), (hz('A5'), 0.7, 1.0), (hz('F#5'), 0.45, 0.9), (hz('D6'), 0.35, 0.7)):
        bell += a * (np.sin(2 * np.pi * f * t) + 0.2 * np.sin(2 * np.pi * 2.76 * f * t) * np.exp(-t / 0.2)) * np.exp(-t / d)
    bell *= np.clip(t / 0.015, 0, 1)
    air = spectral(rng.standard_normal(n), 3000, 10000) * np.exp(-t / 0.25) * 0.08
    return 0.9 * low + 0.35 * bell + air

pans = {'L': -0.35, 'R': 0.35}
for c in cues['cues']:
    k, t0 = c['kind'], c['t']
    if k == 'whoosh': put(whoosh(), t0 - 0.9, 0.22)
    elif k == 'accent': put(accent(hz(c['note']), c.get('soft'), c.get('dark')), t0, 0.075, 0.2 * np.sin(t0))
    elif k == 'tink': put(tink(c['f0'], c.get('big')), t0, 0.16 if c.get('big') else 0.11, 0.25 if '35' in c['ev'] else -0.25 if '45' in c['ev'] else 0)
    elif k == 'slide': put(slide(c['dur'], c.get('pull')), t0, 0.07)
    elif k == 'click': put(click(c.get('metal')), t0, 0.21 if c.get('metal') else 0.16, rng.uniform(-0.4, 0.4))
    elif k == 'sting': put(sting(), t0, 0.17)

# ------------------------------------------------------------------ room (short, discreet): FFT convolution with a decaying noise IR
def reverb(x, rt=1.6, mix=0.18, seed=7):
    r = np.random.default_rng(seed); n = int(rt * SR); t = np.arange(n) / SR
    ir = spectral(r.standard_normal(n), 200, 7000) * np.exp(-t * 6.9 / rt); ir /= np.sqrt(np.sum(ir ** 2))
    m = len(x) + n; F = 1 << int(np.ceil(np.log2(m)))
    y = np.fft.irfft(np.fft.rfft(x, F) * np.fft.rfft(ir, F), F)[:len(x)]
    return (1 - mix) * x + mix * y
L = reverb(L, seed=7); R = reverb(R, seed=11)
pk = max(np.abs(L).max(), np.abs(R).max()); L /= pk / 0.7; R /= pk / 0.7
pcm = (np.stack([L, R], 1) * 32767).astype('<i2')
with wave.open(out, 'wb') as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes())
print('wrote', out, f'{DUR:.1f} s', len(cues['cues']), 'cues')
