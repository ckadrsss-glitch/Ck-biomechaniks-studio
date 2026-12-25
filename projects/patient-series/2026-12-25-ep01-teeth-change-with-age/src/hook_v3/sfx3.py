"""Procedural sound for the V3 hook, exactly 5.000 s, voice dominant."""
import numpy as np,subprocess,wave
from scipy.signal import butter,sosfilt
R=48000;T=5.0;n=int(R*T);t=np.arange(n)/R;rng=np.random.default_rng(5);out=np.zeros((n,2))
bp=lambda x,a,b:sosfilt(butter(2,[a,b],'band',fs=R,output='sos'),x)
def add(x,at,g,pan=0): i=int(at*R);x=x[:n-i];out[i:i+len(x),0]+=x*g*(1-pan)**.5;out[i:i+len(x),1]+=x*g*(1+pan)**.5
def hit(f,d,l=.9): u=np.arange(int(l*R))/R;return np.sin(2*np.pi*(f*u+f*.5*(1-np.exp(-u*9))/9))*np.exp(-u*d)*np.clip(u/.004,0,1)
def whoosh(l,pk,a,b): u=np.arange(int(l*R))/R/l;e=np.where(u<pk,(u/pk)**2.2,((1-u)/(1-pk))**1.6);return bp(rng.standard_normal(len(u)),a,b)*e
def tick(f): u=np.arange(int(.05*R))/R;return np.sin(2*np.pi*f*u)*np.exp(-u*150)+.4*rng.standard_normal(len(u))*np.exp(-u*900)
add(hit(52,5),0,.40);add(whoosh(.5,.25,900,5000),0,.10);add(whoosh(.62,.75,350,3200),.82,.30)
for i,x in enumerate((1.66,1.74,1.82,1.92,2.03,2.16)): add(tick(1500+120*i),x,.07,.3*(-1)**i)
add(whoosh(.55,.7,250,2200),2.42,.16)
u=np.clip(t-2.98,0,None);g=np.clip(u/.08,0,1)*np.exp(-u*3.2);out+=(sum(np.sin(2*np.pi*f*t+p) for f,p in((1320,0),(1980,1),(2640,2)))*g*.016)[:,None]
add(whoosh(.75,.72,180,2600),3.22,.30);add(hit(40,3,1.05),3.95,.48);add(hit(880,14,.4),4.24,.03)
dr=bp(rng.standard_normal(n),60,260);out+=np.c_[dr,np.roll(dr,700)]*(.018+.02*np.clip((t-3.9)/1,0,1))[:,None]
v=np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i','vo3.mp3','-ac','1','-ar',str(R),'-f','s16le','-'],capture_output=True).stdout,'<i2')/32768;vo=np.zeros(n);i=int(.10*R);v=v[:n-i];vo[i:i+len(v)]=v;vo*=.80/np.abs(vo).max()
e=np.sqrt(np.convolve(vo**2,np.ones(4800)/4800,'same'));out*=(1-.55*np.clip(e/.06,0,1))[:,None];out+=vo[:,None];out*=np.clip((T-t)/.06,0,1)[:,None];out/=max(1,np.abs(out).max()/.89)
w=wave.open('mix3.wav','wb');w.setnchannels(2);w.setsampwidth(2);w.setframerate(R);w.writeframes((out*32767).astype('<i2').tobytes())
