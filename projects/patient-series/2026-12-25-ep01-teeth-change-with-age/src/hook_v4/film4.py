"""3D part of the V4 hook: python film4.py WIDTH SPP OUT 39:150|f,f,f"""
import sys; from jaw import *; import motion
def setcam(J,s):
    p,y,ppm=np.radians(s[0]),np.radians(s[1]),s[2]; T=s[3:6]*S; d=np.array([np.sin(y)*np.cos(p),-np.cos(y)*np.cos(p),np.sin(p)]); D=.70
    J.aim(T+d*D,T,50); c=J.cam.data; c.lens=36*D/(1920/ppm*S); c.shift_x=(540-s[6])/1920; c.shift_y=-(960-s[7])/1920; bpy.context.view_layer.update()
def project(J,P):
    from bpy_extras.object_utils import world_to_camera_view as w; q=w(J.sc,J.cam,Vector(np.array(P)*S)); return [q.x*1080,(1-q.y)*1920]
def rig():
    area((-.07,-.34,.05),(0,-.02,-.005),1.5,.12,.12,(1,.96,.90)); area((-.13,-.13,.13),(0,-.01,0),.62,.10,.10,(1,.94,.86)); area((.17,-.02,.07),(0,0,0),.26,.05,.16,(.80,.89,1)); area((0,.18,.10),(0,0,0),.34,.16,.05,(.86,.93,1))
ORD=[43,42,41,31,32,33]
def contacts():
    """anatomical contact points of the six front teeth (own point of each neighbour), tooth-local"""
    V={f:AN[f'v_tooth-{f}'].astype(float) for f in ORD}; C=[]
    for a,b in zip(ORD,ORD[1:]):
        r=[]
        for f in(a,b): M=np.array(pose(f,0)); v=V[f]; v=v[v[:,2]>v[:,2].max()-4]; r.append((v,v@M[:3,:3].T+M[:3,3]))
        d=np.linalg.norm(r[0][1][:,None]-r[1][1][None],axis=2); i,j=np.unravel_index(d.argmin(),d.shape); C.append((a,r[0][0][i],b,r[1][0][j]))
    return C
if __name__=='__main__':
    w,spp,out=int(sys.argv[1]),int(sys.argv[2]),sys.argv[3]; a=sys.argv[4]; ts=[int(x) for x in a.split(',')] if ',' in a else list(range(*map(int,a.split(':')))); os.makedirs(out,exist_ok=True)
    J=Jaw(w,w*16//9,spp); J.sc.world.node_tree.nodes['Background'].inputs[1].default_value=.14; rig(); C=contacts()
    for f in ts:
        p=f'{out}/{f:04d}.png'
        if os.path.exists(p): continue
        t=f/30; u=motion.crowd(t); setcam(J,motion.cam(t))
        if getattr(J,'u',None)!=u: J.crowd(u); J.u=u
        P=[[project(J,pose(x,u)@Vector(px)),project(J,pose(y,u)@Vector(py))] for x,px,y,py in C]
        json.dump(dict(m38=project(J,(25.6,24.3,6)),m48=project(J,(-25.6,24.3,6)),c=P),open(p[:-3]+'json','w')); J.render(p,f)
