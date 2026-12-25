"""EP01 hook V3 edit: photoreal plates + CK 3D frames -> 1080x1920/30 fps, exactly 150 frames."""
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
TX={k[3:-4]:np.asarray(Image.open(k).convert('RGBA'),'f4')/255 for k in glob.glob('t3_*.png')}
yy,xx=np.mgrid[0:Ht,0:Wd].astype('f4')
BG=np.array([.020,.030,.048])+np.exp(-(((xx-540)/620)**2+((yy-820)/760)**2))[...,None]*np.array([.050,.066,.092]); BG=BG*2
def over(b,img,a): A=img[...,3:]*a; return b*(1-A)+img[...,:3]*A
def text(b,k,a,dy=0,s=1):
    if a<=0: return b
    i=TX[k]
    if dy or s!=1: im=Image.fromarray((i*255).astype('u1')); i=np.asarray(im.transform((Wd,Ht),Image.AFFINE,(1/s,0,540-540/s,0,1/s,1330-(1330+dy)/s),Image.BICUBIC),'f4')/255
    return over(b,i,a)
def jaw(f):
    p=f'f3/{f:04d}.png'
    if not os.path.exists(p): c=sorted(glob.glob('f3/*.png')+glob.glob('pv2/*.png'),key=lambda q:abs(int(os.path.basename(q)[:4])-f)); p=c[0]
    return np.asarray(Image.open(p).convert('RGBA').resize((Wd,Ht),Image.LANCZOS),'f4')/255
def gb(a,r): return np.asarray(Image.fromarray((np.clip(a,0,1)*255).astype('u1')).filter(ImageFilter.GaussianBlur(r)),'f4')/255
_c={}
def window():
    """static cutaway mask for the locked camera: jaw silhouette + margin, below the upper lip, never above the nose"""
    if 'w' not in _c:
        j=jaw(105); s0=j[...,3].copy(); sil=ss(gb(s0,38),.04,.52); q=ss(np.abs(xx-540),175,330); top=1172*(1-q)+1040*q; sw=5*(1-q)+95*q; tp=np.clip((yy-top)/sw,0,1); tp=tp*tp*(3-2*tp)
        fl=np.random.default_rng(1).normal(0,1,(Ht//6,Wd)).astype('f4'); fl=np.asarray(Image.fromarray(fl).resize((Wd,Ht),Image.BICUBIC)); _c['fib']=1+.10*gb(np.clip(fl*.25+.5,0,1),1.2)-.05
        _c['w']=gb(sil*tp,3); _c['j']=j; _c['in']=ss(_c['w'],.35,1); _c['depth']=(1-.62*ss(1185-yy,0,190))*(1-.35*ss(np.abs(xx-540),250,430))
    return _c['w'],_c['j'],_c['in']
def dashed(b,p,r,a,ph):
    im=Image.new('L',(Wd,Ht),0); d=ImageDraw.Draw(im); n=14
    for i in range(n): s0=360/n*i+ph; d.arc((p[0]-r*.86,p[1]-r*1.05,p[0]+r*.86,p[1]+r*1.05),s0,s0+360/n*.58,fill=255,width=6)
    m=np.asarray(im.filter(ImageFilter.GaussianBlur(.8)),'f4')/255; g=gb(m,9); return np.clip(b+g[...,None]*np.array([.35,.55,.75])*a*.8,0,1)*(1-m[...,None]*a)+m[...,None]*a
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
    if t<2.64:
        j=jaw(f); b=BG*(1-j[...,3:])+j[...,:3]*j[...,3:]
        a1=1-ss(t,1.36,1.60); a2=ss(t,2.40,2.62)
        if a1>0: L=young.at(3+1.6*ease((t-1.36)/.5),540,900); b=b*(1-a1)+L*a1
        if a2>0: L=old.at(3+1.6*ease((2.64-t)/.5),540,900); b=b*(1-a2)+L*a2
        return text(b,'note',ss(t,1.62,1.8)*(1-ss(t,2.38,2.5)))
    if t<3.0:
        n=16; r=0
        for k in range(n): u=ease((t+k*.5/30/n-2.64)/.40); r=r+old.at(mixv(3,1.05,u),540,mixv(900,1185,u))
        return r/n
    # scanning lens over the lower front teeth only -> dive through it; the eyes are never covered, they leave the frame
    f0=max(f,96); j=jaw(f0); z,ay=motion.face(max(t,3.2)); zr=z/1.05; k=float(ss(t,3.62,3.80)); b=np.zeros((Ht,Wd,3))
    if k<1:
        F=old.at(z,540,ay); cy=ay+62*zr; R=(ease((t-2.98)/.24)*200+1500*float(np.clip((t-3.30)/.46,0,1))**2.2)*zr; d=np.hypot(xx-540,yy-cy); q=ss(np.abs(xx-540),150*zr,300*zr); rel=float(ss(t,3.30,3.50))
        top=ay-6*zr-rel*1500; sw=16*zr+rel*60; tp=ss(yy,top,top+sw); M=ss(R-d,0,5*zr)*tp
        inn=np.clip((R-d)/(70*zr),0,1); cav=np.array([.085,.030,.030])*(1-rel)+BG*rel; I=cav*(.35+.65*inn[...,None]); sh=(.55+.45*inn)[...,None]; I=I*(1-j[...,3:])+j[...,:3]*j[...,3:]*sh
        b=F*(1-M[...,None])+I*M[...,None]; rim=np.exp(-((R-d)/(5*zr))**2)*ss(yy,top-10,top+26*zr)*(R>4); hal=np.exp(-((R-d)/(26*zr))**2)*ss(yy,top-10,top+40*zr)*(R>4)
        b=np.clip(b+rim[...,None]*np.array([.62,.80,.92])*.8+hal[...,None]*np.array([.25,.45,.62])*.35,0,1); b=b*(1-k)
    if k>0: b=b+k*(BG*(1-j[...,3:])+j[...,:3]*j[...,3:])
    if t>3.88:
        q=f'f3/{f:04d}.json'; a=ss(t,4.12,4.32)
        if os.path.exists(q): P=json.load(open(q)); b=dashed(b,P['m38'],58,a*.95,t*22); b=dashed(b,P['m48'],58,a*.95,-t*22)
        b=text(b,'end1',ss(t,3.88,3.98)*(t<4.24),0,1.06-.06*ease((t-3.88)/.2)) if t<4.24 else text(b,'end2',1,0,1.05-.05*ease((t-4.24)/.2)); b=text(b,'note',ss(t,4.35,4.55))
    return b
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
