"""EP01 full film, 3D plates. python blend5.py JOB [scale spp]   JOB: s2w s2n s2i s4 orb view hold; CK_G8=1 = library gum with third molars"""
from wis import *; from t1c import cam
JOB=sys.argv[1]; K=float(sys.argv[2]) if len(sys.argv)>2 else 1; SPP=int(sys.argv[3]) if len(sys.argv)>3 else 10; W8=bool(os.environ.get('CK_G8')); os.makedirs('p3',exist_ok=True)
H=960 if JOB in('s2w','s2n') else 1920
J=Jaw(int(1080*K),int(H*K),SPP); J.sc.world.node_tree.nodes['Background'].inputs[1].default_value=.14; film4.rig(); J.u=None
if W8: add38(J)
# the bony crest must not poke through the gum: only its upper rim is pulled inwards
o=J.B[1]; n=len(o.data.vertices); c=np.zeros(n*3,'f4'); o.data.vertices.foreach_get('co',c); c=c.reshape(-1,3); nr=np.zeros(n*3,'f4'); o.data.vertices.foreach_get('normal',nr); w=np.clip((c[:,2]*1000+17)/8,0,1); w=w*w*(3-2*w)*np.clip((4-c[:,1]*1000)/10,0,1); c-=nr.reshape(-1,3)*(w*.0011)[:,None]; o.data.vertices.foreach_set('co',c.ravel()); o.data.update()
def crowd(u):
    if J.u!=u:
        J.crowd(u); J.u=u
        if W8: drift(J,u)
TOP={f:Vector(AN[f'v_tooth-{f}'][AN[f'v_tooth-{f}'][:,2].argmax()].tolist()) for f in MOV}
CEN={f:AN[f'v_tooth-{f}'][AN[f'v_tooth-{f}'][:,2]>np.percentile(AN[f'v_tooth-{f}'][:,2],80)].mean(0) for f in MOV+[38,48]}
def px(P):
    from bpy_extras.object_utils import world_to_camera_view as wv; q=wv(J.sc,J.cam,Vector(np.array(P)*S)); return [q.x*1080,(1-q.y)*H]
def shot(name,u):
    crowd(u); d={'u':u,'cusp33':px(pose(33,u)@TOP[33]),'cusp43':px(pose(43,u)@TOP[43]),'cen':{f:px(pose(f,u)@Vector(CEN[f].tolist())) if f in MOV else px(CEN[f]) for f in CEN}}
    json.dump(d,open(f'p3/{name}.json','w'))
    if not os.path.exists(f'p3/{name}.png'): J.render(f'p3/{name}.png')
def ss(x,a,b): u=np.clip((x-a)/(b-a),0,1); return float(u*u*(3-2*u))
O0,O1=885,1017      # orbit frames of the film (29.5-33.9 s)
def orb(f): e=ss(f,O0,O1); return dict(pitch=40+12*e,yaw=30-56*e,ppm=23-9.6*e,T=(0,-12+13*e,-3-1*e)),.6*ss(f,O0+25,O1-6)
if JOB in('s2w','s2n'):
    cam(J,76,0,14.2,(0,1,-3),H,0,-20)
    for i in range(13): shot(f'{JOB}_{i:02d}',i/12)
elif JOB=='s2i':
    film4.setcam(J,film4.motion.cam(4.98)); shot('s2i',1.)
elif JOB=='s4':
    cam(J,84,0,14.5,(0,2,-3),H)
    for i in ((0,12) if K>1 else range(13)): shot(f's4{"L" if K>1 else ""}_{i:02d}',i/12)
elif JOB=='orb':
    r=[int(x) for x in sys.argv[4].split(':')]
    for f in range(*r):
        c,u=orb(f); cam(J,c['pitch'],c['yaw'],c['ppm'],c['T'],H); shot(f'orb_{f:04d}',u)
elif JOB=='hold':
    c,_=orb(O1); cam(J,c['pitch'],c['yaw'],c['ppm'],c['T'],H)
    for i in ([0] if W8 else range(9)): shot(f'hold{"8" if W8 else "0"}_{i:02d}',.6+.4*i/8)
elif JOB in('chew','close'):
    A=dict(chew=(46,32,17.5,(0,2,-4)),close=(38,-6,33,(0,-19,-3)))[JOB]; cam(J,*A,H)
    for i in ([int(x) for x in sys.argv[4].split(',')] if len(sys.argv)>4 else range(13)): shot(f'{JOB}_{i:02d}',i/12)
