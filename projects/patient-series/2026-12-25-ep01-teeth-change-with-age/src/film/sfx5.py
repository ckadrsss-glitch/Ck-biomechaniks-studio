"""Sound for the full film, 54.4 s. First 5 s = approved hook mix; voice stays on top."""
import numpy as np,subprocess,wave
from scipy.signal import butter,sosfilt
from tl import SEG
R=48000;T=54.4;n=int(R*T);t=np.arange(n)/R;rng=np.random.default_rng(11);out=np.zeros((n,2))
bp=lambda x,a,b:sosfilt(butter(2,[a,b],'band',fs=R,output='sos'),x)
def add(x,at,g,pan=0): i=int(at*R);x=x[:n-i];out[i:i+len(x),0]+=x*g*(1-pan)**.5;out[i:i+len(x),1]+=x*g*(1+pan)**.5
def hit(f,d,l=.9): u=np.arange(int(l*R))/R;return np.sin(2*np.pi*(f*u+f*.5*(1-np.exp(-u*9))/9))*np.exp(-u*d)*np.clip(u/.004,0,1)
def whoosh(l,pk,a,b): u=np.arange(int(l*R))/R/l;e=np.where(u<pk,(u/pk)**2.2,((1-u)/(1-pk))**1.6);return bp(rng.standard_normal(len(u)),a,b)*e
def tick(f): u=np.arange(int(.05*R))/R;return np.sin(2*np.pi*f*u)*np.exp(-u*150)+.4*rng.standard_normal(len(u))*np.exp(-u*900)
def bell(f,l=1.8): u=np.arange(int(l*R))/R;return sum(a*np.sin(2*np.pi*f*k*u)*np.exp(-u*(2.6+k)) for k,a in((1,1),(2.01,.35),(3.02,.12)))*np.clip(u/.006,0,1)
# scene moves
for at,l,g in((7.35,.8,.22),(11.3,.8,.22),(19.75,.8,.26),(27.55,.7,.20),(30.85,.6,.14),(34.15,.6,.14),(37.15,.8,.20),(43.35,.8,.16),(46.15,.6,.12),(47.8,.7,.12)): add(whoosh(l,.62,300,2600),at,g)
for at,g in((5.4,.30),(7.8,.30),(11.8,.22),(20.3,.34),(34.6,.28),(41.5,.26),(48.5,.30)): add(hit(46,3.6,1.2),at,g)
for at,f in((12.0,880),(17.35,988),(32.35,880),(35.0,988),(38.05,880),(41.55,660),(50.45,784)): add(bell(f),at,.035)          # cards, key lines
for i in range(8): add(tick(1250 if i%2 else 1500),12.5+i*.5,.075,.25*(-1)**i)                        # ageing: clock
for i in range(4): add(tick(1250 if i%2 else 1500),44.35+i*.5,.06,.25*(-1)**i)
u=np.arange(int(2.7*R))/R;add(bp(rng.standard_normal(len(u)),70,420)*np.sin(np.pi*u/2.7)**.8,22.3,.16)      # barriers rolling
add(hit(120,14,.4),24.95,.20);add(whoosh(1.75,.75,200,4200),25.25,.30);add(hit(40,2.4,1.8),26.75,.42);add(bell(1318,2.4),26.7,.03)   # match cut
for i in range(3): add(hit(70,11,.5),28.52+i*.98,.26);add(whoosh(.7,.35,500,2400),28.55+i*.98,.09)      # chewing beats
# warm pad: slow chords, very low
pad=np.zeros(n)
for a,ch in((4.6,(110,164.8,220)),(11.6,(98,146.8,196)),(20.2,(87.3,130.8,220)),(28.0,(98,146.8,196)),(36.5,(87.3,130.8,220)),(43.6,(110,164.8,277.2)),(48.4,(130.8,196,329.6))):
    e=np.clip((t-a)/2,0,1)*np.clip((a+11-t)/3,0,1); pad+=e*sum(np.sin(2*np.pi*f*t+.6*np.sin(2*np.pi*.13*t+k)) for k,f in enumerate(ch))/3
dr=bp(rng.standard_normal(n),60,240);out+=np.c_[pad,np.roll(pad,500)]*.030+np.c_[dr,np.roll(dr,700)]*.014
rd=lambda f:np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',f,'-ac','1','-ar',str(R),'-f','s16le','-'],capture_output=True).stdout,'<i2')/32768
v1,v2=rd('vo.mp3'),rd('vo2.mp3');q_=lambda x:np.sqrt(np.mean(x[np.abs(x)>.02]**2));v2=v2*q_(v1)/q_(v2);v=np.r_[v1,np.zeros(100*R-len(v1)),v2,np.zeros(R)];vo=np.zeros(n)
for a,b,q in SEG:
    x=v[int(a*R):int(b*R)].copy();k=int(.012*R);x[:k]*=np.linspace(0,1,k);x[-k:]*=np.linspace(1,0,k);i=int(q*R);vo[i:i+len(x)]+=x
w=wave.open('mix4.wav');h=np.frombuffer(w.readframes(10**9),'<i2').reshape(-1,2)/32768
hv=np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i','../v4/vo4.mp3','-ac','1','-ar',str(R),'-f','s16le','-'],capture_output=True).stdout,'<i2')/32768
rms=lambda x:np.sqrt(np.mean(x[np.abs(x)>.02]**2)); vo*=rms(hv)*.68/np.abs(hv).max()/rms(vo); vo=np.tanh(vo*1.05/.8)*.8    # same voice level as in the hook
e=np.sqrt(np.convolve(vo**2,np.ones(4800)/4800,'same'));out*=(1-.5*np.clip(e/.06,0,1))[:,None];out+=vo[:,None];out[:int(4.94*R)]=0;k=int(5*R);j=int(4.94*R)
f=np.ones(k);f[j:]=np.linspace(1,0,k-j);out[j:k]*=np.linspace(0,1,k-j)[:,None];out[:k]+=h[:k]*f[:,None]
out*=np.clip((T-t)/1.2,0,1)[:,None];out/=max(1,np.abs(out).max()/.85)
w=wave.open('mix.wav','wb');w.setnchannels(2);w.setsampwidth(2);w.setframerate(R);w.writeframes((out*32767).astype('<i2').tobytes())
