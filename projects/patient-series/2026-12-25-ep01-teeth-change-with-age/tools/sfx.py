"""Procedural sound for the 5 s test: accelerating clock ticks, low swell at the anatomical dissolve. No third-party audio."""
import numpy as np,wave
from scipy.signal import butter,sosfilt
R=48000; T=5.0; n=int(R*T); t=np.arange(n)/R; rng=np.random.default_rng(2); out=np.zeros((n,2))
def add(x,at,g=1,pan=0):
    i=int(at*R); x=x[:n-i]; out[i:i+len(x),0]+=x*g*(1-pan)**.5; out[i:i+len(x),1]+=x*g*(1+pan)**.5
def bp(x,a,b): return sosfilt(butter(2,[a,b],'band',fs=R,output='sos'),x)
def tick(f):
    m=int(.09*R); u=np.arange(m)/R; return (np.sin(2*np.pi*f*u)*np.exp(-u*110)+.6*np.sin(2*np.pi*f*2.41*u)*np.exp(-u*190)+.5*rng.standard_normal(m)*np.exp(-u*900))
at=.05; k=0
while at<3.1: add(tick(2100 if k%2 else 1650),at,.075,.25*(-1)**k); at+=max(.13,.5-.13*at); k+=1       # time speeds up while he ages
air=bp(rng.standard_normal(n),180,900); env=np.clip(t/1.5,0,1)*.012; out+=np.c_[air,np.roll(air,900)]*env[:,None]
u=np.clip(t-3.95,0,None); boom=np.sin(2*np.pi*(38*u+16*(1-np.exp(-u*5))/5))*np.exp(-u*2.2)*np.clip(u/.02,0,1); out+=boom[:,None]*.42
r=np.clip((t-3.2)/.75,0,1)**3*(t<3.95)+(t>=3.95)*np.exp(-(t-3.95)*4); sw=bp(rng.standard_normal(n),500,3800); out+=np.c_[sw,np.roll(sw,500)]*r[:,None]*.05
for f,g in ((587,.03),(880,.022),(1174,.014)): out+=(np.sin(2*np.pi*f*t)*np.clip((t-4.1)/.3,0,1)*np.exp(-np.clip(t-4.4,0,None)*1.5))[:,None]*g
w=wave.open('vo.wav'); v=np.frombuffer(w.readframes(w.getnframes()),'<i2')/32768; vo=np.zeros(n); i=int(.30*R); m=min(len(v),n-i); vo[i:i+m]=v[:m]
e=np.sqrt(np.convolve(vo**2,np.ones(4800)/4800,'same')); out*=(1-.45*np.clip(e/.06,0,1))[:,None]; out+=vo[:,None]*.95
out*=np.clip((T-t)/.15,0,1)[:,None]; out/=max(1,np.abs(out).max()/.94)
o=wave.open('mix.wav','wb'); o.setnchannels(2); o.setsampwidth(2); o.setframerate(R); o.writeframes((out*32767).astype('<i2').tobytes())
