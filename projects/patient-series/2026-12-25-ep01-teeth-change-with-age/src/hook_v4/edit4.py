"""EP01 hook V4 edit: photoreal plates + CK 3D frames -> 1080x1920/30 fps, exactly 150 frames."""
import numpy as np,json,os,sys,subprocess,glob
from PIL import Image,ImageDraw,ImageFilter,ImageFont
import comp_mouth as cm, motion
Wd,Ht=1080,1920; E=np.array([590.,1345.])   # mouth anchor in 1152-wide portrait space
def ease(u): u=float(np.clip(u,0,1)); return u*u*u*(u*(6*u-15)+10)
def ss(x,a,b): u=np.clip((x-a)/(b-a),0,1); return u*u*(3-2*u)
def mixv(a,b,u): return a+(b-a)*u
class Face:
    def __init__(s,f4k,teeth,tint):
        big=Image.open(f4k).convert('RGB'); z=big.crop((cm.X0*2,cm.Y0*2,(cm.X0+cm.W)*2,(cm.Y0+cm.H)*2)); z.resize((cm.W,cm.H),Image.LANCZOS); tmp=f'_{os.path.basename(f4k)}'
        # comp_mouth works on a 1152-space crop at Z=4; feed it the 4K crop instead
        class P: pass
        B=cm.lin(np.asarray(z.resize((cm.W*4,cm.H*4),Image.LANCZOS))/255.); t=np.asarray(Image.open(teeth).convert('RGBA').resize((cm.W*4,cm.H*4),Image.LANCZOS))/255.; a=t[...,3:]
        cav=np.array([.020,.0045,.0045])+np.array([.085,.022,.021])*(np.clip((cm.yy-290)/110,0,1)*np.exp(-((cm.xx-860)/420)**2))[...,None]; I=(cm.lin(t[...,:3])*np.array(tint)*a+cav*(1-a))*(cm.fall*(.40+.60*cm.occ))[...,None]; m=cm.m[...,None]
        s.patch=Image.fromarray((np.clip(cm.srgb(I*m+B*(1-m)),0,1)*255).astype('u1')); big.paste(s.patch.resize((cm.W*2,cm.H*2),Image.LANCZOS),(cm.X0*2,cm.Y0*2)); s.l4=big; s.l2=big.resize((1152,2048),Image.LANCZOS)
        e=np.ones((cm.H*4,cm.W*4)); r=24; k=np.minimum(np.minimum(np.arange(cm.W*4)[None],np.arange(cm.W*4)[::-1][None]),np.minimum(np.arange(cm.H*4)[:,None],np.arange(cm.H*4)[::-1][:,None])); s.pa=Image.fromarray((np.clip(k/r,0,1)*255).astype('u1'))
    def at(s,z,sx,sy):
        def tf(im,k,ox,oy,res=Image.BICUBIC): return im.transform((Wd,Ht),Image.AFFINE,(k/z,0,(E[0]-sx/z-ox)*k,0,k/z,(E[1]-sy/z-oy)*k),res)
        im=tf(s.l2 if z<1.35 else s.l4,1 if z<1.35 else 2,0,0)
        if z>1.6: im.paste(tf(s.patch,4,cm.X0,cm.Y0),(0,0),tf(s.pa,4,cm.X0,cm.Y0))
        return np.asarray(im,'f4')/255
young=Face('then4k.png','mt_then.png',(.86,.84,.80)); old=Face('now4k.png','mt_now.png',(.80,.735,.64))
TX={k[3:-4]:np.asarray(Image.open(k).convert('RGBA'),'f4')/255 for k in glob.glob('t4_*.png')}
yy,xx=np.mgrid[0:Ht,0:Wd].astype('f4')
BG=np.array([.020,.030,.048])+np.exp(-(((xx-540)/620)**2+((yy-820)/760)**2))[...,None]*np.array([.050,.066,.092]); BG=BG*2
def over(b,img,a): A=img[...,3:]*a; return b*(1-A)+img[...,:3]*A
def text(b,k,a,dy=0,s=1):
    if a<=0: return b
    i=TX[k]
    if dy or s!=1: im=Image.fromarray((i*255).astype('u1')); i=np.asarray(im.transform((Wd,Ht),Image.AFFINE,(1/s,0,540-540/s,0,1/s,1330-(1330+dy)/s),Image.BICUBIC),'f4')/255
    return over(b,i,a)
def jaw(f):
    p=f'f4/{f:04d}.png'
    if not os.path.exists(p): c=sorted(glob.glob('f4/*.png')+glob.glob('pv/*.png'),key=lambda q:abs(int(os.path.basename(q)[:4])-f)); p=c[0]
    return np.asarray(Image.open(p).convert('RGBA').resize((Wd,Ht),Image.LANCZOS),'f4')/255
def gb(a,r): return np.asarray(Image.fromarray((np.clip(a,0,1)*255).astype('u1')).filter(ImageFilter.GaussianBlur(r)),'f4')/255
W3=np.array([1,1,1.]); CORAL=np.array([.96,.47,.37])
def ink(b,draw,col,a,glow=0,gcol=None):
    """anti-aliased vector overlay (drawn at 2x)"""
    if a<=0: return b
    im=Image.new('L',(Wd*2,Ht*2),0); draw(ImageDraw.Draw(im)); m0=im.resize((Wd,Ht),Image.LANCZOS); m=np.asarray(m0,'f4')/255
    if glow: g=np.asarray(m0.filter(ImageFilter.GaussianBlur(glow)),'f4')/255; b=b*(1-.45*a*np.clip(g*1.6,0,1)[...,None]) if gcol is None else np.clip(b+g[...,None]*gcol*a,0,1)
    return b*(1-m[...,None]*a)+col*m[...,None]*a
def dot(d,p,r): d.ellipse([2*(p[0]-r),2*(p[1]-r),2*(p[0]+r),2*(p[1]+r)],fill=255)
def seg(d,p,q,w): d.line([2*p[0],2*p[1],2*q[0],2*q[1]],fill=255,width=int(2*w)); dot(d,p,w/2); dot(d,q,w/2)
def meta(f):
    c=sorted(glob.glob('f4/*.json') or glob.glob('pv/*.json'),key=lambda q:abs(int(os.path.basename(q)[:4])-f)); return json.load(open(c[0]))
def contacts(b,f,a,u):
    """line through the anatomical contact points: smooth when aligned, stepped when crowded; arrows = less room"""
    if a<=0: return b
    C=[(np.array(p),np.array(q)) for p,q in meta(f)['c']]
    b=ink(b,lambda d:[seg(d,x[1],y[0],4) for x,y in zip(C,C[1:])],W3,.85*a,6)
    b=ink(b,lambda d:[seg(d,p,q,8) for p,q in C],CORAL,a*float(ss(u,.08,.4)),5)
    b=ink(b,lambda d:[dot(d,p,7.5) for c in C for p in c],W3,a,5)
    def arrows(d):
        for e,sg in ((C[0][0],-1),(C[-1][1],1)):
            n=np.array([-sg*.82,-.57]); t=e+np.array([sg*128,118])-n*(26-34*u); seg(d,t-n*92,t,9); o=np.array([-n[1],n[0]]); seg(d,t,t-n*30+o*24,9); seg(d,t,t-n*30-o*24,9)
    return ink(b,arrows,CORAL,a*float(ss(u,.02,.15)),5)
def missing(b,f,a):
    """calm highlight of the healed gum where 38/48 would stand - no socket look"""
    if a<=0: return b
    P=meta(f)
    for k in('m38','m48'):
        x,y=P[k]; d=np.hypot((xx-x)/50,(yy-y)/58); fl=np.exp(-(d/.80)**4)*.30*a; b=b*(1-fl[...,None])+np.array([.80,.90,1.])*fl[...,None]; rg=np.exp(-((d-1)/.035)**2)*.55*a; b=b*(1-rg[...,None])+rg[...,None]
    return b
def frame2d(t):
    """t<1.36: split screen -> push into the young mouth"""
    u=ease((t-.90)/.46); z=mixv(.97+.045*t,3.0,u); ay=mixv(655,900,u); a=young.at(z,540,ay)
    if u<1:
        cut=mixv(785,Ht+150,u); lo=old.at(.97+.045*t,540,1522+(cut-785)); r=a.copy(); r[int(max(0,cut)):]=np.array([.022,.030,.044]); y1=int(cut+110)
        if y1<Ht: r[y1:]=lo[y1:]
        sw=np.exp(-((xx-(-250+2300*t)+ (yy%900)*.25)/95)**2)*(1-u)*.16; a=np.clip(r+sw[...,None]*np.array([1,.96,.9])*r*2.2,0,1)
    return a
def frame(f):
    t=f/30
    if t<1.36:
        n=20 if t>.90 else 1; b=np.mean([frame2d(t+k*.5/30/n) for k in range(n)],0); o=1-ss(t,.88,.97)
        for k in ('before','after','band'): b=text(b,k,o)
        return b
    j=jaw(f); b=BG*(1-j[...,3:])+j[...,:3]*j[...,3:]; a1=1-ss(t,1.35,1.56)
    if a1>0: L=young.at(max(3.0,float(motion.cam(t)[2])/7),540,900); b=b*(1-a1)+L*a1
    u=motion.crowd(t); b=contacts(b,f,float(ss(t,1.72,1.92)*(1-ss(t,3.0,3.25))),u)
    b=missing(b,f,float(ss(t,3.62,3.95)))
    b=text(b,'end',float(ss(t,3.47,3.60)),0,1.05-.05*ease((t-3.47)/.25)); return text(b,'note',float(ss(t,3.75,3.95)))
rng=np.random.default_rng(3); VG=1-.20*np.clip(np.hypot((xx-540)/900,(yy-960)/1250)-.45,0,1)[...,None]
def grade(b,f):
    b=np.clip(b,0,1)*VG; b=b+.035*(b-.5)*4*b*(1-b); g=np.random.default_rng(f).normal(0,.005,(Ht,Wd,1)); return (np.clip(b+g,0,1)*255+.5).astype('u1')
if __name__=='__main__':
    if sys.argv[1]=='still':
        os.makedirs('st',exist_ok=True)
        for f in map(int,sys.argv[2].split(',')): Image.fromarray(grade(frame(f),f)).save(f'st/{f:04d}.png')
    else:
        a,b_=map(int,sys.argv[2].split(':')); os.makedirs('fr',exist_ok=True)
        for f in range(a,b_): Image.fromarray(grade(frame(f),f)).save(f'fr/{f:04d}.png',compress_level=1)
