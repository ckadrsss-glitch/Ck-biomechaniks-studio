"""Two CK states with closed contacts and no new collisions: p0 = aligned, p1 = moderate crowding."""
import numpy as np,trimesh,time,sys,json
from scipy.spatial import cKDTree
from crowd3 import B,P,L
C=[33,32,31,41,42,43]; base=None
def ev(p):
    Q=[P(f,p) for f in L]; o=[];g=[];xg=[]
    for x,y in zip(Q,Q[1:]):
        i=trimesh.boolean.intersection([x,y],engine='manifold',check_volume=False); o.append(abs(i.volume) if len(i.faces) else 0)
        a,b=[m.vertices[m.vertices[:,2]>m.vertices[:,2].max()-5.5] for m in(x,y)]; g.append(cKDTree(a).query(b)[0].min()); xg.append(a[:,0].min()-b[:,0].max())
    return np.array(o),np.array(g),np.array(xg)
b0,g0,x0=ev({})
if __name__=='__main__':
    k=int(sys.argv[1]); rng=np.random.default_rng(k)
    q=[{f:[0,0,0] for f in C},{31:[-11,.95,-.7],41:[13,-.75,.45],32:[14,-.55,-.7],42:[-13,.75,.8],33:[5,-.1,-1.0],43:[-5,-.1,1.0]}][k%2]
    if k==0: print('source gaps',g0.round(2),'xgap',x0.round(2))
    p={f:list(map(float,v)) for f,v in q.items()}
    if k%2==0:
        for f,x in {31:-.2,41:.2,32:-.3,42:.3,33:-.3,43:.3}.items(): p[f][2]=x; q[f][2]=x
    def cost(p):
        o,g,x=ev(p); o=np.clip(o-b0,0,None)
        return o.max()*15+o.sum()*10+np.clip(g-.22,0,None).sum()*3+np.clip(x+.05,0,None).sum()*3+sum(abs(p[f][0]-q[f][0])*.03+abs(p[f][1]-q[f][1])*.8+abs(p[f][2]-q[f][2])*.12 for f in C)
    best=cost(p); t0=time.time(); T=48
    while time.time()-t0<T:
        s=max(.15,1-(time.time()-t0)/T); c={f:list(v) for f,v in p.items()}
        for f in rng.choice(C,rng.integers(1,3),replace=False): c[f][0]+=rng.normal(0,2.5)*s; c[f][1]+=rng.normal(0,.2)*s; c[f][2]+=rng.normal(0,.2)*s
        v=cost(c)
        if v<best: best,p=v,c
    o,g,x=ev(p); print(k,round(best,2),json.dumps({int(f):[round(float(a),2) for a in v] for f,v in p.items()}),'dOv',(o-b0).round(3),'gap',g.round(2),'xgap',x.round(2),flush=True)
