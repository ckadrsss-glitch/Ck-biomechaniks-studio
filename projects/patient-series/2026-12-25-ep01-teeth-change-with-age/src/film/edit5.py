"""EP01 full film edit, 50.0 s / 1500 frames. Frames 0-149 = approved V4 hook, untouched."""
import numpy as np,json,os,sys,glob
from functools import lru_cache
from PIL import Image,ImageDraw,ImageFilter
import edit4 as E4, park
from edit4 import Wd,Ht,xx,yy,ss,ease,mixv,ink,dot,seg,CORAL,W3,BG
from tl import S as SUB
F=lambda *a:float(ss(*a))
X={k[2:-4]:None for k in glob.glob('x_*.png')}
def tx(b,k,a,dy=0,dx=0):
    if a<=0.004: return b
    if X[k] is None:
        im=Image.open(f'x_{k}.png'); bb=im.getbbox(); X[k]=(bb,im.crop(bb))
    bb,im=X[k]; dx,dy=int(round(dx)),int(round(dy)); x0,y0=bb[0]+dx,bb[1]+dy; i=np.asarray(im,'f4')/255
    sx,sy=max(0,-x0),max(0,-y0); ex,ey=min(i.shape[1],Wd-x0),min(i.shape[0],Ht-y0)
    if ex<=sx or ey<=sy: return b
    i=i[sy:ey,sx:ex]; r=b[y0+sy:y0+ey,x0+sx:x0+ex]; A=i[...,3:]*a; r[:]=r*(1-A)+i[...,:3]*A; return b
def glass(b,box,a,dy=0):
    """frosted backdrop under a card"""
    if a<=0.01: return b
    x0,y0,x1,y1=box; y0+=int(dy); y1+=int(dy); y1=min(y1,Ht)
    if y0>=Ht: return b
    im=Image.fromarray((np.clip(b[y0:y1,x0:x1],0,1)*255).astype('u1')); bl=np.asarray(im.resize((max(1,im.width//6),max(1,im.height//6))).filter(ImageFilter.GaussianBlur(5)).resize(im.size,Image.BICUBIC),'f4')/255
    m=Image.new('L',im.size,0); ImageDraw.Draw(m).rounded_rectangle([1,1,im.width-2,im.height-2],34,fill=255); m=np.asarray(m,'f4')[...,None]/255*a; b[y0:y1,x0:x1]=b[y0:y1,x0:x1]*(1-m)+bl*m; return b
@lru_cache(24)
def pl(n):
    im=Image.open(f'p3/{n}.png').convert('RGBA'); a=np.asarray(im,'f4')/255; return np.dstack([a[...,:3]*a[...,3:],a[...,3]])
def pose(pre,u,n=12):
    x=float(np.clip(u,0,1))*n; i=min(int(x),n-1); a=x-i
    if a<.004: return pl(f'{pre}_{i:02d}')
    if a>.996: return pl(f'{pre}_{i+1:02d}')
    return pl(f'{pre}_{i:02d}')*(1-a)+pl(f'{pre}_{i+1:02d}')*a
def aff(a,z,cx,cy,dx=0,dy=0,k=1,size=(Wd,Ht)):
    """zoom z about (cx,cy) in output px, shift dx,dy; k = source px per output px"""
    M=(k/z,0,k*(cx-(cx+dx)/z),0,k/z,k*(cy-(cy+dy)/z)); h=[np.asarray(Image.fromarray(a[...,c]).transform(size,Image.AFFINE,M,Image.BICUBIC),'f4') for c in range(a.shape[2])]; return np.dstack(h)
def onbg(j,bg=BG): return bg[:j.shape[0]]*(1-j[...,3:])+j[...,:3]
def mask(b,m,col,a): return b*(1-m[...,None]*a)+np.array(col)*m[...,None]*a
def meta(n): return json.load(open(f'p3/{n}.json'))
# ---------- S02
def s02(t,split=False):
    if not split:
        j=pl('s2i_x') if 0 else pl('s2i'); z=1+.10*ease((t-5.0)/2.9); cy=700; b=onbg(aff(j,z,540,cy)) if z>1.001 else onbg(j)
        c=meta('s2i')['cen']; g=F(t,5.25,5.9)
        for k in('38','48'):
            x,y=c[k]; x=540+(x-540)*z; y=cy+(y-cy)*z; d=np.hypot((xx-x)/72,(yy-y)/72); p=.75+.25*np.cos((t-6)*4.2); b=np.clip(b+(np.exp(-(d/.95)**4)*.20*g*p)[...,None]*np.array([1.,.62,.42]),0,1); b=mask(b,np.exp(-((d-1.05)/.045)**2),CORAL*1.05,.95*g)
        a=1-F(t,5.0,5.45)
        if a>0: h=onbg(E4_last()); b=b*(1-a)+h*a
        if t<5.3: b=E4.text(b,'end',1-F(t,5.0,5.2)); b=E4.text(b,'note',1-F(t,5.0,5.2))
        return b
    b=np.array(BG,'f4')
    for k,(pre,y0,u) in enumerate((('s2w',-28,.10+.90*F(t,8.6,10.7)),('s2n',932,.90*F(t,8.9,11.4)))):
        j=pose(pre,u); z=1+.035*(t-7.75)/4; j=aff(j,z,540,520,0,0,1,(Wd,960)); p=BG[430:1390]*(1-j[...,3:])+j[...,:3]; a,c=max(0,y0),min(Ht,y0+960); b[a:c]=p[a-y0:c-y0]
    b[892:1028]=np.array([.016,.022,.034]); b=tx(b,'w8',F(t,7.95,8.25)); b=tx(b,'w0',F(t,8.15,8.45)); b=tx(b,'poss',F(t,8.6,8.95))
    return b
@lru_cache(1)
def E4_last(): a=E4.jaw(149).copy(); a[...,:3]*=a[...,3:]; return a
# ---------- S03
def ages(t):
    z=1.72+.05*(t-11.7); L=[]; w=F(t,12.5,16.2)
    y=E4.young.at(z,540,560+605*z) if w<1 else 0; o=E4.old.at(z,540,560+605*z) if w>0 else 0; return y*(1-w)+o*w
def arch(c):
    P=np.array([c[str(f)] for f in(47,46,45,44,43,42,41,31,32,33,34,35,36,37)]); m=P.copy(); m[:,1]=(P[:,1]+P[::-1,1])/2; m[:,0]=540+(P[:,0]-P[::-1,0])/2; u=np.linspace(0,13,91); q=np.stack([np.interp(u,range(14),m[:,i]) for i in(0,1)],1); q=np.pad(q,((12,12),(0,0)),'reflect',reflect_type='odd'); g=np.exp(-.5*(np.arange(-12,13)/5.)**2); g/=g.sum(); return np.stack([np.convolve(q[:,i],g,'valid') for i in(0,1)],1)
def dash(d,P,w,on=2,off=2):
    for i in range(0,len(P)-1):
        if (i//on)%2==0: seg(d,P[i],P[i+1],w)
def s03(t):
    if t<17.0:
        b=ages(t); g=np.clip((yy-860)/420,0,1)[...,None]*.985; b=b*(1-g)+np.array([.012,.018,.03])*g; d=70*(1-ease((t-11.95)/.55)); a=F(t,11.95,12.35)
        b=glass(b,(70,1010,1010,1436),a,d); b=tx(b,'card1',a,d); x0,x1=116,964; y=1308+d; p=x0+(x1-x0)*F(t,12.5,16.2)
        b=ink(b,lambda q:seg(q,(x0,y),(x1,y),7),W3,.28*a); b=ink(b,lambda q:(seg(q,(x0,y),(p,y),7),dot(q,(p,y),13)),CORAL,a); return b
    u=F(t,17.5,19.6); z=1.02+.03*(t-17); dy=-300; j=aff(pose('s4',u),z,540,960,0,dy); b=onbg(j)
    P0=arch(meta('s4_00')['cen']); i=u*12; k=min(int(i),11); c0,c1=meta(f's4_{k:02d}')['cen'],meta(f's4_{k+1:02d}')['cen']; P1=arch(c0)*(1-i+k)+arch(c1)*(i-k); T=lambda P:np.stack([540+(P[:,0]-540)*z,960+(P[:,1]-960)*z+dy],1)
    a=F(t,17.2,17.6); b=ink(b,lambda q:dash(q,T(P0),6),W3,.95*a,6); b=ink(b,lambda q:[seg(q,m,n,8) for m,n in zip(T(P1),T(P1)[1:])],CORAL,a*F(u,.03,.2),6)
    d=80*(1-ease((t-17.3)/.5)); a=F(t,17.3,17.7); b=glass(b,(70,1130+110,1010,1436+110),0,d); return b
# ---------- S04
GS=1.6; sp=[Image.open(f'sp/car{i}.png').convert('RGBA') for i in range(8)]; PK=np.load('park.npz'); ORDER=[1,4,3,7,0,5,2,0,3,7,4,1,5,2]
def tint(im,g): a=np.asarray(im,'f4').copy(); a[...,:3]=np.clip(a[...,:3]*g,0,255); return Image.fromarray(a.astype('u1'))
CARS=[]
for n,i in enumerate(ORDER):
    im=sp[i]; h=int(182*GS); im=im.resize((int(im.width*h/im.height),h),Image.LANCZOS); CARS.append(tint(im,(.90,.88,.85)))
def stamp(cv,sh,im,x,y,deg,s=1,al=1,shadow=(9,13)):
    """premultiplied paste onto float canvas plus soft shadow mask"""
    if s!=1: im=im.resize((max(2,int(im.width*s)),max(2,int(im.height*s))),Image.LANCZOS)
    r=im.rotate(deg,Image.BICUBIC,expand=True); a=np.asarray(r,'f4')/255; X0=int(round(x*GS-r.width/2));Y0=int(round(y*GS-r.height/2)); H,W=cv.shape[:2]; x0,y0,x1,y1=max(0,X0),max(0,Y0),min(W,X0+r.width),min(H,Y0+r.height)
    if x1<=x0 or y1<=y0: return
    a=a[y0-Y0:y1-Y0,x0-X0:x1-X0]; A=a[...,3:]*al; cv[y0:y1,x0:x1]=cv[y0:y1,x0:x1]*(1-A)+a[...,:3]*A
    return
def shadowmask(items,blur):
    H,W=int(Ht*GS)//2,int(Wd*GS)//2; m=Image.new('L',(W,H),0)
    for im,x,y,deg,s,al,off in items:
        q=im.getchannel('A').resize((max(1,int(im.width*s/2)),max(1,int(im.height*s/2)))).rotate(deg,Image.BILINEAR,expand=True); q=q.point(lambda v:int(v*al)); m.paste(255,(int((x+off[0])*GS/2-q.width/2),int((y+off[1])*GS/2-q.height/2)),q)
    return np.asarray(m.filter(ImageFilter.GaussianBlur(blur)).resize((int(Wd*GS),int(Ht*GS)),Image.BILINEAR),'f4')[...,None]/255
@lru_cache(1)
def ground():
    H,W=int(Ht*GS),int(Wd*GS); Y,Xx=np.mgrid[0:H,0:W].astype('f4')/GS
    def tile(n,k): im=Image.open(f'../ph/{n}.jpg').convert('RGB').resize((k,k),Image.LANCZOS); a=np.asarray(im,'f4')/255; return np.tile(a,(H//k+1,W//k+1,1))[:H,:W]
    asp=tile('clean_asphalt',1100); asp=asp/asp.mean()*.150*np.array([.94,.98,1.06]); gr=tile('leafy_grass',620); gr=gr/gr.mean()*np.array([.17,.215,.12]); st=tile('precast_stone_paving',520); st=st/st.mean()*.46*np.array([1.03,1,.95])
    dx=Xx-park.CX; dy=np.maximum(Y-park.CY,0); r=np.hypot(dx,dy); top=park.CY-park.LS-46; top_d=top-Y; D=np.maximum(r-park.R,top_d)   # signed distance to the inner island
    aa=lambda d:np.clip(.5-d*GS/1.6,0,1)[...,None]
    g=asp.copy(); im=Image.new('L',(W,H),0); d=ImageDraw.Draw(im)     # bay lines on the inner side of the lane
    for i in range(park.N+1):
        p,n=park.curve(i*park.TOT/park.N); a,b=p+n*4,p+n*(park.L+26); d.line([*(a*GS),*(b*GS)],fill=235,width=int(4.5*GS))
    m=np.asarray(im.filter(ImageFilter.GaussianBlur(.8)),'f4')[...,None]/255*.80; g=g*(1-m)+np.array([.74,.76,.77])*m
    s=np.exp(-np.maximum(D,0)/9)[...,None]; g*=1-.5*s*(D[...,None]>0); k=aa(D); g=g*(1-k)+st*1.12*k; e=np.exp(-((D+2)/1.6)**2)[...,None]; g=g+e*.12
    k=aa(D+30); sh=np.exp(-np.maximum(-(D+30),0)/7)[...,None]; g=g*(1-k)+gr*(1-.45*sh)*k
    cv=g.astype('f4'); G=[Image.open(f'sp/gr{i}.png').convert('RGBA') for i in range(3)]; tr=[(0,540,805,.62,10),(1,395,675,.50,70),(2,690,665,.62,200),(2,430,985,.58,130),(1,665,980,.46,300),(2,560,605,.44,20)]
    it=[(tint(G[i],(.72,.76,.70)),x,y,dg,s*GS*.42,1,(16,24)) for i,x,y,s,dg in tr]; cv*=1-.55*shadowmask(it,9)
    for q in it: stamp(cv,None,q[0],q[1],q[2],q[3],q[4])
    return cv
HEDGE=tint(Image.open('sp/gr3.png').convert('RGBA'),(.80,.84,.80)); HS=230*GS/HEDGE.height
def park_at(t):
    u=F(t,22.3,25.0); f=u*(len(PK['P'])-1); i=min(int(f),len(PK['P'])-2); a=f-i; return PK['P'][i]*(1-a)+PK['P'][i+1]*a,PK['T'][i]*(1-a)+PK['T'][i+1]*a,u
TF=[47,46,45,44,43,42,41,31,32,33,34,35,36,37]
W0,W1=25.35,27.0
def cam4(t): return mixv(1.16,1.0,ease((t-20.1)/1.7))*mixv(1,1.17,ease((t-22.3)/2.6)),540,mixv(960,1110,ease((t-22.3)/2.6))
def s04(t):
    z,cx,cy=cam4(t); wave=(t-W0)/(W1-W0)
    if t<W1+.35:
        P,T,u=park_at(t); cv=ground().copy(); C=meta('s4_12')['cen']; items=[]; hx=[]
        for sgn,i in((-1,0),(1,13)):
            y=park.box(P[i],T[i])[:,1].min()-10-HEDGE.width*HS/GS/2; hx.append((HEDGE,540+sgn*(park.R+8+115),y,90,HS,1,(9,13)))
        for n in range(14):
            w=np.clip(wave*2.1-abs(n-6.5)/6.5*1.1,0,1) if wave>0 else 0; w=float(w*w*(3-2*w)); q=np.array(C[str(TF[n])]); p=P[n]*(1-w)+q*w; s=1-.42*w; items.append((CARS[n],p[0],p[1],90-np.degrees(T[n])+180,s,1-F(w,.45,.95),(8,12)))
        cv*=1-.62*shadowmask([q for q in items if q[5]>.02]+hx,5)
        for q in items+hx:
            if q[5]>.004: stamp(cv,None,q[0],q[1],q[2],q[3],q[4],q[5])
        b=aff(cv,z,cx,cy,0,0,GS); L=np.exp(-(((xx-430)/900)**2+((yy-700)/1100)**2))[...,None]; b=b*(.62+.80*L)*np.array([1.06,1.0,.93]); b=np.clip(b,0,1)**.88
        if wave<=0: d=b
        else:
            # the lot turns into the jaw from the front teeth backwards
            j=onbg(aff(pl('s4L_12'),z,cx,cy,0,0,1.7)); ox,oy=540,1290; r=np.hypot((xx-ox),(yy-oy)*.92); R=-120+1500*ease(np.clip(wave,0,1)); m=np.clip((R-r)/210,0,1); m=m*m*(3-2*m); rim=np.exp(-((r-R+100)/60)**2)*np.clip(1-wave,0,1); d=b*(1-m[...,None])+j*m[...,None]; d=np.clip(d+rim[...,None]*np.array([.42,.30,.20]),0,1)
        if u>0 and t<25.2:
            a=F(t,22.5,22.9)*(1-F(t,24.8,25.15))
            def ar(q):
                for sg,i in((-1,0),(1,13)):
                    k=cy+(park.box(P[i],T[i])[:,1].min()-120-cy)*z; x=540+sg*(park.R+123)*z; seg(q,(x,k-86),(x,k),10); seg(q,(x,k),(x-26,k-30),10); seg(q,(x,k),(x+26,k-30),10)
            d=ink(d,ar,CORAL,a,6)
        d=tx(d,'less',F(t,22.95,23.25)*(1-F(t,25.0,25.3))); return tx(d,'meta',F(t,21.2,21.6)*(1-F(t,25.2,25.6)))
    b=onbg(aff(pl('s4L_12'),z,cx,cy,0,0,1.7)); C=meta('s4_12'); T=lambda p:(cx+(p[0]-cx)*z,cy+(p[1]-cy)*z); P=[T(p) for p in arch(C['cen'])]; k=ease((t-27.35)/.8); n=max(2,int(k*len(P)))
    a=F(t,27.3,27.5)*(1-F(t,29.25,29.5)); b=ink(b,lambda q:[seg(q,m,n_,8) for m,n_ in zip(P[:n],P[1:n])],W3,a,6)
    def ar(q):
        for e,sg in((P[0],-1),(P[-1],1)): y=e[1]-70+16*np.sin((t-28)*5); seg(q,(e[0],y-80),(e[0],y),10); seg(q,(e[0],y),(e[0]-26,y-30),10); seg(q,(e[0],y),(e[0]+26,y-30),10)
    b=ink(b,ar,CORAL,a*F(t,27.9,28.2),6); return tx(b,'arch',F(t,27.4,27.75)*(1-F(t,29.25,29.5)))
# ---------- S05
UP=-250
def s05(t):
    f=int(round(t*30))
    if f<=1017: j=pl(f'orb_{min(max(f,885),1017):04d}')
    else:
        u=F(t,36.7,38.8); w=F(t,35.5,36.5); j=pose('hold0',u,8) if w>=1 else (pl('hold8_00') if w<=0 else pl('hold8_00')*(1-w)+pl('hold0_00')*w)
    z=1+.07*ease((t-33.9)/5.4); j=aff(j,z,540,1100,0,UP); b=onbg(j)
    if f<=1017 or t<36.4:
        c=meta(f'orb_{min(max(f,885),1017):04d}')['cen']; g=F(t,31.0,31.5)*(1-F(t,33.0,33.3))+F(t,34.9,35.3)*(1-F(t,35.7,36.3))
        for k in('38','48'):
            x,y=c[k]; x=540+(x-540)*z; y=1100+(y-1100)*z+UP; d=np.hypot((xx-x)/66,(yy-y)/62); b=mask(b,np.exp(-((d-1.05)/.05)**2),CORAL,.95*g)
    d1,d2=[90*(1-ease((t-q)/.5)) for q in(30.0,30.9)]; o=1-F(t,33.3,33.55); a1,a2=F(t,30.0,30.35)*o,F(t,30.9,31.25)*o
    b=glass(b,(60,1180,522,1486),a1,d1); b=tx(b,'k24',a1,d1); b=glass(b,(558,1180,1020,1486),a2,d2); b=tx(b,'k21',a2,d2)
    b=tx(b,'notonly',F(t,33.5,33.8)*(1-F(t,35.1,35.4))); return tx(b,'noguar',F(t,35.55,35.85)*(1-F(t,38.8,39.15)))
# ---------- S06
MI=[np.asarray(Image.open(f).convert('RGB'),'f4')/255 for f in('mirror_y.png','mirror.png')]
def mir(t,w):
    z=1.02+.0085*(t-39.2); a=MI[0]*(1-w)+MI[1]*w if 0<w<1 else MI[int(w>=1)]; return aff(a,z,520,760,0,0,1152/1080)
def s06(t):
    if t<42.32 or t>=43.58: b=mir(t,F(t,39.9,41.8))
    else: b=None
    k=F(t,41.95,42.3)*(1-F(t,43.6,44.0))
    if k>0:
        m=E4.old.at(2.15+.16*(t-42),540,880)*np.array([1.03,.985,.93]); b=m if b is None or k>=1 else b*(1-k)+m*k
    if t>=43.6:
        g=(np.clip((yy-980)/420,0,1)*.62*F(t,43.9,44.6))[...,None]; b=b*(1-g)+np.array([.010,.011,.014])*g; b=tx(b,'fin',F(t,44.15,44.6),14*(1-ease((t-44.15)/.6))); b=tx(b,'hand',F(t,46.0,46.45)); b=tx(b,'brand',F(t,46.4,46.9)*.85)
    return b*(1-F(t,49.8,50.0)*.0)
def s02b(t): return s02(t,True)
CUT=[(7.55,7.95,s02,s02b),(11.55,11.85,s02b,s03),(20.0,20.35,s03,s04),(29.45,29.75,s04,s05),(39.1,39.5,s05,s06)]
def frame(f):
    t=f/30
    fn=s02 if t<7.75 else s02b if t<11.7 else s03 if t<20.17 else s04 if t<29.6 else s05 if t<39.3 else s06; b=None
    for a,c,p,q in CUT:
        if a<t<c:
            k=F(t,a,c); A,B=p(t).astype('f4'),q(t).astype('f4'); z=ease((t-a)/(c-a))
            if q is not s06: A=aff(A,1+.22*z,540,900); B=aff(B,1.14-.14*z,540,900)
            b=A*(1-k)+B*k
    if b is None and 16.95<t<17.25: k=F(t,16.95,17.25); b=s03(16.99)*(1-k)+s03(max(t,17.0))*k
    if b is None: b=fn(t)
    if 17.25<=t<20.0: a=F(t,17.3,17.7); d=80*(1-ease((t-17.3)/.5)); b=tx(glass(b,(70,1130+60,1010,1436+60),a,d),'card2',a,d+60)
    b=np.array(b,'f4')
    for i,s in enumerate(SUB):
        if i==20: continue      # the headline already says these words
        if s['a']-.02<=t<s['b']: b=tx(b,f'sub{i:02d}',min(F(t,s['a']-.02,s['a']+.07),1-F(t,s['b']-.09,s['b']-.02)),50 if i in(9,10) else (20 if i in(17,18) else 0))
    return b
if __name__=='__main__':
    if sys.argv[1]=='still':
        os.makedirs('st',exist_ok=True)
        for f in sys.argv[2].split(','): f=int(float(f)*30); Image.fromarray(E4.grade(frame(f),f)).save(f'st/{f:04d}.png'); print(f,flush=True)
    else:
        a,c,s=map(int,sys.argv[2].split(':')); os.makedirs('fr',exist_ok=True)
        for f in range(a,c,s):
            if not os.path.exists(f'fr/{f:04d}.png'): Image.fromarray(E4.grade(frame(f),f)).save(f'fr/tmp{f}.png',compress_level=1); os.replace(f'fr/tmp{f}.png',f'fr/{f:04d}.png')
