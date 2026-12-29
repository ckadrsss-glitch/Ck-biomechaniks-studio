"""Original procedural sound design (numpy synthesis, no samples, no voice). -> <out.wav>  48 kHz stereo, 30.000 s"""
import sys, wave, numpy as np
SR = 48000; N = SR*30; mix = np.zeros((N, 2)); R = np.random.default_rng(12)
def env(n, a, d): t = np.arange(n)/SR; return np.minimum(t/a, 1)*np.exp(-t/d)
def modes(n, fr, dec, amp): t = np.arange(n)/SR; return sum(a*np.exp(-t/d)*np.sin(2*np.pi*f*t+R.uniform(0, 6)) for f, d, a in zip(fr, dec, amp))
def band(n, lo, hi): X = np.fft.rfft(R.normal(size=n)); f = np.fft.rfftfreq(n, 1/SR); X *= np.exp(-(np.log(np.maximum(f, 1)/np.sqrt(lo*hi))/np.log(hi/lo)*1.7)**2); y = np.fft.irfft(X, n); return y/np.abs(y).max()
def put(t, y, g=1., pan=0.):
    i = int(t*SR); y = y[:max(0, N-i)]; n = len(y); y = y.copy(); k = min(200, n//2); y[-k:] *= np.linspace(1, 0, k); mix[i:i+n, 0] += g*y*(1-max(pan, 0)); mix[i:i+n, 1] += g*y*(1+min(pan, 0))
def click(p=1.): n = int(.09*SR); return .6*modes(n, ev(2350, 3920, 6100, 8700)*p, (.012, .009, .006, .004), (.8, .7, .5, .3))+.5*band(n, 2500, 9000)*env(n, .0003, .004)
def ev(*a): return np.array(a, float)
def snap(): n = int(.30*SR); return 1.1*band(n, 1800, 11000)*env(n, .0002, .007)+.7*modes(n, ev(3150, 4870, 7420, 10300), (.05, .035, .02, .012), (.5, .5, .4, .3))+.8*modes(n, ev(170, 260), (.03, .02), (.9, .5))
def lock(): n = int(.2*SR); y = np.zeros(n); [y.__setitem__(slice(int(o*SR), int(o*SR)+len(c)), y[int(o*SR):int(o*SR)+len(c)]+c*g) for o, g, c in ((0, .7, click(.8)), (.045, 1., click(.62)))]; return y
def impact(): n = int(.7*SR); return .9*modes(n, ev(410, 873, 1490, 2710, 4100), (.16, .12, .09, .06, .03), (.6, .5, .45, .3, .2))+.8*modes(n, ev(62, 95), (.09, .05), (1., .6))+.5*band(n, 900, 6000)*env(n, .0003, .01)
def bend(d, up=1.): 
    n = int(d*SR); t = np.arange(n)/SR/d; rate = 38+70*t; ph = np.cumsum(rate)/SR; grain = np.exp(-(ph % 1)*9); f = (620+up*520*t)*(1+.01*np.sin(40*t)); tone = np.sin(2*np.pi*np.cumsum(f)/SR)+.5*np.sin(2*np.pi*np.cumsum(f*2.76)/SR)
    return (.35*tone*grain+.45*band(n, 1500, 5200)*grain)*np.sin(np.pi*np.clip(t, 0, 1))**.6
def whoosh(): n = int(.2*SR); return band(n, 900, 5200)*np.sin(np.pi*np.arange(n)/n)**2
F = lambda s, f: (s+f)/30
put(0, impact(), .35); put(F(0, 10.5), snap(), .95); put(F(20, 0), bend(.6), .55); put(F(20, 0), click(), .5); put(F(40, 0), bend(.6, 1.5), .55); put(F(40, 0), click(1.2), .5); put(F(40, 17), lock(), .5)
C = [[(8, 'click'), (14, 'slide', .85), (40, 'lock')], [(12, 'click'), (21, 'snap'), (38, 'click')], [(13, 'click'), (23, 'snap2')], [(11, 'lock'), (13, 'bend', .85), (38, 'click')], [(11, 'lock'), (14, 'bend', .8), (38, 'impact')], [(11, 'lock'), (12, 'bend', .6), (30, 'click'), (30, 'bend', .36), (41, 'click')],
     [(11, 'click'), (13, 'bend', .7), (34, 'lock')], [(9, 'click'), (11, 'bend', .4), (22, 'lock'), (23, 'bend', .62), (42, 'click')], [(25, 'lock'), (35, 'click')], [(9, 'click'), (21, 'stretch', .3), (38, 'snap3'), (44, 'click')], [(9, 'click'), (16, 'bend', .36), (27, 'impact')], [(14, 'click'), (24, 'impact'), (24, 'snap2')]]
for i, L in enumerate(C):
    s = 60+60*i; put(F(s, -2), whoosh(), .28, (-1)**i*.4)
    for e in L:
        k = e[1]; t = F(s, e[0])
        if k == 'click': put(t, click(), .55)
        elif k == 'lock': put(t, lock(), .7)
        elif k == 'snap': put(t, snap(), 1.); put(t, impact(), .3)
        elif k == 'snap2': put(t, snap(), .6)
        elif k == 'snap3': n = int(.12*SR); put(t, band(n, 500, 2600)*env(n, .0005, .014)+modes(n, ev(190, 340), (.03, .02), (.6, .4)), .75)
        elif k == 'impact': put(t, impact(), .75)
        elif k == 'bend': put(t, bend(e[2]), .55)
        elif k == 'slide': n = int(e[2]*SR); put(t, band(n, 3000, 9000)*np.sin(np.pi*np.arange(n)/n)**.7*(.7+.3*np.sin(np.arange(n)/SR*2*np.pi*31)), .13)
        elif k == 'stretch': put(t, bend(e[2], 2.)*.6, .3)
for i in range(12): put(F(780, i*.8+5), click(.75+.045*i), .42, np.sin(i*np.pi/6)*.6)
put(F(780, 14), impact(), .8); put(F(780, 98), np.concatenate([whoosh()]), .25)
y = np.tanh(mix*2.4); y *= .84/np.abs(y).max(); w = wave.open(sys.argv[1], 'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((y*32767).astype('<i2').tobytes()); w.close(); print('sound', round(20*np.log10(np.sqrt((y**2).mean())), 1), 'dBFS rms')
