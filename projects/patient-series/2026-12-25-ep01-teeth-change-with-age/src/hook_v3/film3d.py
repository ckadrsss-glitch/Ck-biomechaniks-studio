"""Animated 3D part of the V3 hook. state(t) -> camera/crowding; px per mm are given on the 1080x1920 frame."""
import sys; from jaw import *; import motion
E0=np.array([0,-26.8,-2.2])
def ease(u): u=np.clip(u,0,1); return u*u*u*(u*(6*u-15)+10)
def lerp(t,ks):
    if t<=ks[0][0]: return np.array(ks[0][1],float)
    for (a,x),(b,y) in zip(ks,ks[1:]):
        if t<=b: u=ease((t-a)/(b-a)); return np.array(x,float)*(1-u)+np.array(y,float)*u
    return np.array(ks[-1][1],float)
#            pitch yaw  ppm   target mm          screen
K1=[(1.36,[12,0,21,0,-26.8,-2.2,540,900]),(1.80,[78,0,28,0,-20.5,-3,540,900]),(2.24,[78,0,29.5,0,-20.8,-3,540,900]),(2.62,[12,0,21,0,-26.8,-2.2,540,900])]
K2=[(3.50,[7,0,9.55,0,-26.8,-2.2,540,1178]),(4.20,[56,-10,12.0,0,1,-6,540,830]),(5.05,[60,-4,12.8,0,1,-6,540,830])]
def state(t): return lerp(t,K1) if t<3 else motion.K2(t)
def stag(t):
    if t>=3: return 1.
    o={31:0,41:.05,42:.10,32:.13,33:.16,43:.16}; return {f:float(ease((t-1.62-d)/.60)) for f,d in o.items()}
def setcam(J,s):
    p,y,ppm=np.radians(s[0]),np.radians(s[1]),s[2]; T=s[3:6]*S; d=np.array([np.sin(y)*np.cos(p),-np.cos(y)*np.cos(p),np.sin(p)]); D=.70
    J.aim(T+d*D,T,50); c=J.cam.data; c.lens=36*D/(1920/ppm*S); c.shift_x=(540-s[6])/1920; c.shift_y=-(960-s[7])/1920
    bpy.context.view_layer.update()
def project(J,P):
    from bpy_extras.object_utils import world_to_camera_view as w; q=w(J.sc,J.cam,Vector(np.array(P)*S)); return [q.x*1080,(1-q.y)*1920]
def rig(t):
    area((-.07,-.34,.05),(0,-.02,-.005),1.5,.12,.12,(1,.96,.90)); area((-.13,-.13,.13),(0,-.01,0),.52,.06,.06,(1,.94,.86)); area((.17,-.02,.07),(0,0,0),.26,.03,.16,(.72,.85,1)); area((0,.18,.10),(0,0,0),.34,.14,.03,(.80,.90,1))
if __name__=='__main__':
    w,spp,out=int(sys.argv[1]),int(sys.argv[2]),sys.argv[3]; ts=[int(x) for x in sys.argv[4].split(',')] if ',' in sys.argv[4] else list(range(*map(int,sys.argv[4].split(":")))); ts=[f for f in ts if not 80<=f<96]; os.makedirs(out,exist_ok=True)
    J=Jaw(w,w*16//9,spp); J.sc.world.node_tree.nodes['Background'].inputs[1].default_value=.12; rig(0); J.sc.render.use_persistent_data=False
    for f in ts:
        p=f'{out}/{f:04d}.png'
        if os.path.exists(p): continue
        t=f/30; setcam(J,state(t)); J.crowd(stag(t)); J.render(p,f)
        json.dump(dict(m38=project(J,(28.2,24.5,2.5)),m48=project(J,(-28.2,24.5,2.5))),open(p[:-3]+'json','w'))
