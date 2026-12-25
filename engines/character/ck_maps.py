"""Hand-authored (procedural) face maps, front projection x[-.12,.12] z[.70,.97]; no third-party textures."""
import numpy as np
from PIL import Image,ImageDraw,ImageFilter
from scipy.ndimage import gaussian_filter as G
rng=np.random.default_rng(7); W=2400; H=2700; X0,Z1=-.12,.97; S=1e4
px=lambda x,z:((x-X0)*S,(Z1-z)*S)
def noise(s,seed):
    r=np.random.default_rng(seed); n=G(r.standard_normal((H,W)).astype('f4'),s); return n/n.std()
def stroke(pts,w,depth,buf):
    """tapered crease: catmull-ish dense polyline with varying width"""
    P=np.array([px(*p) for p in pts]); t=np.linspace(0,1,len(P)); T=np.linspace(0,1,160)
    from scipy.interpolate import PchipInterpolator as I
    x,y=I(t,P[:,0])(T),I(t,P[:,1])(T); j=np.cumsum(rng.normal(0,.35,160)); j-=np.linspace(j[0],j[-1],160); y=y+j
    im=Image.new('F',(W,H),0); d=ImageDraw.Draw(im)
    for i in range(159):
        k=np.sin(np.pi*T[i])**.6; d.line([x[i],y[i],x[i+1],y[i+1]],fill=float(depth*k),width=max(1,int(w*(.4+.6*k))))
    a=np.asarray(im); b=G(a,w*.35)
    np.maximum(buf,b,out=buf)
def wrinkles(level):
    f=np.zeros((H,W),'f4'); m=level
    for i,z in enumerate([.876,.885,.8945,.9035]):       # forehead
        for sgn in (-1,1):
            x1=.034-.004*abs(i-1.5); z2=z+rng.normal(0,.0008)
            stroke([(sgn*.001*(i%2),z2),(sgn*.012,z2+.0014),(sgn*.024,z2+.001),(sgn*x1,z2-.003)],16,.8*m,f)
    for sgn in (-1,1):
        stroke([(sgn*.0065,.853),(sgn*.006,.859),(sgn*.0072,.866)],13,.75*m,f)      # glabella
        for a,l in [(28,.012),(12,.016),(-6,.017),(-24,.015),(-40,.011)]:           # crow's feet
            r=np.radians(a); x,z=sgn*.0485,.8385
            stroke([(x,z+.02*np.sin(r)*.25),(x+sgn*l*.5*np.cos(r),z+l*.55*np.sin(r)),(x+sgn*l*np.cos(r),z+l*np.sin(r)-.0012)],10,.62*m,f)
        for dz,dp in [(.0095,.6),(.0135,.45),(.0175,.3)]:                              # under-eye
            stroke([(sgn*.018,.8385-dz*.55),(sgn*.027,.8385-dz),(sgn*.037,.8385-dz*.95),(sgn*.046,.8385-dz*.45)],12,dp*m,f)
        stroke([(sgn*.0165,.800),(sgn*.0225,.791),(sgn*.0285,.780),(sgn*.031,.770)],22,.95*m,f) # nasolabial
        stroke([(sgn*.0265,.766),(sgn*.0282,.757),(sgn*.0278,.748)],16,.6*m,f)       # marionette
        for k in range(3): stroke([(sgn*(.042+.006*k),.800-.004*k),(sgn*(.045+.006*k),.785-.004*k),(sgn*(.044+.005*k),.768-.004*k)],10,.3*m,f)
    for x in np.linspace(-.02,.02,15): stroke([(x,.7815),(x*1.06+rng.normal(0,.0006),.7865)],6,.35*m,f)   # upper-lip lines
    stroke([(-.012,.7475),(0,.7488),(.012,.7475)],16,.45*m,f)
    for z in (.722,.712,.703): stroke([(-.04,z+.004),(-.015,z),(.015,z),(.04,z+.004)],16,.5*m,f)
    fine=np.clip(np.abs(noise((1.2,7),3))*.5+np.abs(noise((7,1.6),4))*.35,0,1.6)*.10*m
    return np.clip(f+fine*G(np.ones_like(f),1),0,1)
yy,xx=np.mgrid[0:H,0:W]; X=xx/S+X0; Zc=Z1-yy/S
def blob(x,z,sx,sz): return np.exp(-(((np.abs(X)-x)/sx)**2+((Zc-z)/sz)**2))
red=.55*blob(.040,.803,.018,.016)+.8*blob(0,.797,.013,.010)+.5*blob(.011,.795,.006,.006)+.35*blob(0,.742,.015,.010)+.3*blob(.018,.838,.01,.006)
red=np.clip(red*(1+.35*noise(28,1)),0,1)
dark=np.clip(.8*blob(.029,.8295,.014,.0045)+.5*blob(.016,.841,.006,.008),0,1)
stub=np.clip(1.15*blob(0,.744,.05,.018)+.9*blob(0,.785,.024,.0055)+.8*blob(.045,.760,.016,.026)-1.3*blob(0,.768,.026,.006),0,1)
stub=np.clip(G(stub,20)*(1+.2*noise(9,5)),0,1)
spots=np.zeros((H,W),'f4'); im=Image.new('F',(W,H),0); d=ImageDraw.Draw(im)
for _ in range(150):
    x,z=rng.uniform(-.075,.075),rng.uniform(.74,.95); r=rng.gamma(2.,3.2); u,v=px(x,z); d.ellipse([u-r,v-r*rng.uniform(.6,1),u+r,v+r],fill=float(rng.uniform(.2,.8)))
spots=G(np.asarray(im),2.2)*(1+.3*noise(3,8)); spots=np.clip(spots,0,1)
mott=np.clip(.5+.16*noise(40,11)+.10*noise(10,12)+.05*noise(3,13),0,1)
def save(n,a): Image.fromarray((np.clip(a,0,1)*65535).astype('uint16')).save(n)
save('m_w40.png',wrinkles(.42)); rng=np.random.default_rng(7); save('m_w60.png',wrinkles(1.0))
def rgb(n,*c): Image.fromarray((np.clip(np.dstack(c),0,1)*255).astype('uint8')).save(n)
rgb('m_a.png',red,dark,stub); rgb('m_b.png',spots,mott,np.clip(.5+.2*noise(5,21),0,1))
