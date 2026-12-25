import numpy as np,trimesh,sys
from crowd3 import P,L
P0={33:[0,0,-.3],32:[.7,.01,-.25],31:[.16,-.04,-.18],41:[.84,-.01,.24],42:[0,0,.3],43:[0,0,.3]}
P1={31:[-9.21,.96,-.89],41:[7.59,-.76,.30],32:[8.95,-.51,-.67],42:[-7.62,.76,.84],33:[7.64,-.09,-1.03],43:[-5.4,-.12,.77]}
def ease(u): u=np.clip(u,0,1); return u*u*u*(u*(6*u-15)+10)
O={31:0,41:.05,42:.10,32:.13,33:.16,43:.16}
def ov(p):
    Q=[P(f,p) for f in L]; r=[]
    for x,y in zip(Q,Q[1:]): i=trimesh.boolean.intersection([x,y],engine='manifold',check_volume=False); r.append(abs(i.volume) if len(i.faces) else 0)
    return np.array(r)
b=ov({})
for px in (1,2,3):
    m=0
    for t in np.linspace(1.62,2.4,24):
        p={}
        for f in P0: u=ease((t-1.62-O[f])/.6); w=(u,u,u**px); p[f]=[a+(c-a)*k for a,c,k in zip(P0[f],P1[f],w)]
        m=np.maximum(m,ov(p)-b)
    print('x power',px,'max added',m.round(3))
