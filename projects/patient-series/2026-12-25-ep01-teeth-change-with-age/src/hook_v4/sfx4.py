"""Procedural sound for the V4 hook, exactly 5.000 s, voice dominant."""
import numpy as np,subprocess,wave
from scipy.signal import butter,sosfilt
R=48000;T=5.0;n=int(R*T);t=np.arange(n)/R;rng=np.random.default_rng(5);out=np.zeros((n,2))
bp=lambda x,a,b:sosfilt(butter(2,[a,b],'band',fs=R,output='sos'),x)
def add(x,at,g,pan=0): i=int(at*R);x=x[:n-i];out[i:i+len(x),0]+=x*g*(1-pan)**.5;out[i:i+len(x),1]+=x*g*(1+pan)**.5
def hit(f,d,l=.9): u=np.arange(int(l*R))/R;return np.sin(2*np.pi*(f*u+f*.5*(1-np.exp(-u*9))/9))*np.exp(-u*d)*np.clip(u/.004,0,1)
def whoosh(l,pk,a,b): u=np.arange(int(l*R))/R/l;e=np.where(u<pk,(u/pk)**2.2,((1-u)/(1-pk))**1.6);return bp(rng.standard_normal(len(u)),a,b)*e
def tick(f): u=np.arange(int(.05*R))/R;return np.sin(2*np.pi*f*u)*np.exp(-u*150)+.4*rng.standard_normal(len(u))*np.exp(-u*900)
add(hit(52,5),0,.40);add(whoosh(.5,.25,900,5000),0,.10);add(whoosh(.62,.75,350,3200),.82,.30)
for i,x in enumerate((1.70,1.92,2.14,2.36,2.58,2.80)): add(tick(1300+90*i),x,.06,.3*(-1)**i)
add(whoosh(1.35,.62,160,2000),2.92,.24);add(hit(44,3.4,1.2),3.50,.42);add(hit(880,12,.5),3.80,.025)
dr=bp(rng.standard_normal(n),60,260);out+=np.c_[dr,np.roll(dr,700)]*(.018+.02*np.clip((t-3.9)/1,0,1))[:,None]
v=np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i','vo4.mp3','-ac','1','-ar',str(R),'-f','s16le','-'],capture_output=True).stdout,'<i2')/32768;vo=np.zeros(n);i=int(.10*R);v=v[:n-i];vo[i:i+len(v)]=v;vo*=.68/np.abs(vo).max()
e=np.sqrt(np.convolve(vo**2,np.ones(4800)/4800,'same'));out*=(1-.55*np.clip(e/.06,0,1))[:,None];out+=vo[:,None];out*=np.clip((T-t)/.06,0,1)[:,None];out/=max(1,np.abs(out).max()/.80)
w=wave.open('mix4.wav','wb');w.setnchannels(2);w.setsampwidth(2);w.setframerate(R);w.writeframes((out*32767).astype('<i2').tobytes())
