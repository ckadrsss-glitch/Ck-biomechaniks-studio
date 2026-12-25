"""V4 crowding: buccal segments drift inward (space loss), incisors rotate and shift labio-lingually, incisal edges stay level (no vertical fake)."""
import os
import numpy as np,trimesh,time,sys,json
from scipy.spatial import cKDTree
from crowd3 import B,M as M0
L=[35,34,33,32,31,41,42,43,44,45]; I=[33,32,31,41,42,43]
A=np.load(os.environ['CK_ANAT'])
for f in (35,45): B[f]=(trimesh.Trimesh(A[f'v_tooth-{f}'].astype(float),A[f'f_tooth-{f}'],process=True),None,None,None)
SEG=np.array([.60,-.05,0])      # mm, inward / slightly forward drift of 33-37 (mirrored for 43-47)
P0={33:[0,0,-.3],32:[.7,.01,-.25],31:[.16,-.04,-.18],41:[.84,-.01,.24],42:[0,0,.3],43:[0,0,.3]}
def T(f,p,u):
    """p: fdi->[deg,lingual,x]; u: 0..1 space loss"""
    m=M0(f,p) if f in I else np.eye(4)
    if f in I:
        v=B[f][0].vertices; z=v[:,2].max(); m=m.copy(); m[2,3]+=.45*(z-(v@m[:3,:3].T+m[:3,3])[:,2].max())     # edge height is kept
    if f%10>=3: s=-1 if f<40 else 1; m=m.copy(); m[:3,3]+=SEG*[s,1,1]*u
    return m
def Q(p,u): 
    r=[]
    for f in L: m=B[f][0].copy(); m.apply_transform(T(f,p,u)); r.append(m)
    return r
def ev(p,u):
    q=Q(p,u); o=[];g=[]
    for x,y in zip(q,q[1:]):
        i=trimesh.boolean.intersection([x,y],engine='manifold',check_volume=False); o.append(abs(i.volume) if len(i.faces) else 0)
        a,b=[m.vertices[m.vertices[:,2]>m.vertices[:,2].max()-5.5] for m in(x,y)]; g.append(cKDTree(a).query(b)[0].min())
    return np.array(o),np.array(g)
b0,g0=ev({},0)
if __name__=='__main__':
    k=int(sys.argv[1]); rng=np.random.default_rng(k)
    G=[{31:[-13,1.3,-.5],41:[8,-.55,.2],32:[14,-1.0,-.2],42:[-15,.3,.2],33:[7,-.3,.05],43:[-7,-.4,-.05]}][0]
    S0=[{31:[-10.9,1.09,-.5],41:[4.39,-.53,.2],32:[12.41,-1.08,-.1],42:[-13.94,.04,.1],33:[7.22,-.3,.1],43:[-7.06,-.44,-.1]}][0]
    q={f:np.array(v,float) for f,v in G.items()}; p={f:np.array(v,float) for f,v in S0.items()}
    def cost(p):
        o,g=ev(p,1); o=np.clip(o-b0,0,None); return o.max()*20+o.sum()*12+np.clip(g-.2,0,None).sum()*3+sum(abs(p[f][0]-q[f][0])*.13+abs(p[f][1]-q[f][1])*.9+abs(p[f][2]-q[f][2])*(4 if f%10==3 else .1) for f in I)
    best=cost(p); t0=time.time(); W=80
    while time.time()-t0<W:
        s=max(.12,1-(time.time()-t0)/W); c={f:v.copy() for f,v in p.items()}
        for f in rng.choice(I,rng.integers(1,3),replace=False): c[f]+=rng.normal(0,1,3)*[3,.18,.25]*s
        v=cost(c)
        if v<best: best,p=v,c
    o,g=ev(p,1); print(k,round(best,2),json.dumps({int(f):v.round(2).tolist() for f,v in p.items()}),'dOv',(o-b0).round(3),'gap',g.round(2),flush=True)
