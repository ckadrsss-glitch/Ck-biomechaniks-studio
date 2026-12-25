"""Collision-free moderate lower-incisor crowding for the CK teeth. Pose = axial rotation + tipping about a point in the root (crown moves, apex barely)."""
import os
import numpy as np,trimesh,time,sys,json
AN=np.load(os.environ['CK_ANAT']); L=[34,33,32,31,41,42,43,44]; R=trimesh.transformations.rotation_matrix
B={}
for f in L:
    m=trimesh.Trimesh(AN[f'v_tooth-{f}'].astype(float),AN[f'f_tooth-{f}'],process=True); c=m.vertices.mean(0); a=np.linalg.svd(m.vertices-c,full_matrices=False)[2][0]; a*=np.sign(a[2]); z0,z1=m.vertices[:,2].min(),m.vertices[:,2].max()
    piv=c+a*((z0+.30*(z1-z0)-c[2])/a[2]); B[f]=(m,a,piv,z1-piv[2])
def M(f,p,t=1):
    m,a,piv,h=B[f]
    if f not in p: return np.eye(4)
    d,l,x=np.array(p[f])*t
    return R(np.arctan2(x,h),[0,1,0],piv)@R(-np.arctan2(l,h),[1,0,0],piv)@R(np.radians(d),a,piv)
def P(f,p,t=1): m=B[f][0].copy(); m.apply_transform(M(f,p,t)); return m
def ov(p,t=1):
    Q=[P(f,p,t) for f in L]; r=[]
    for x,y in zip(Q,Q[1:]): i=trimesh.boolean.intersection([x,y],engine='manifold',check_volume=False); r.append(abs(i.volume) if len(i.faces) else 0)
    return np.array(r)
if __name__=='__main__':
    seed=int(sys.argv[1]); rng=np.random.default_rng(seed); base=ov({})
    # target: deg, lingual(+)/labial(-) mm at the edge, x mm at the edge (31 is at +x)
    q=[{31:[-14,1.7,-.5],41:[16,-1.1,.2],32:[17,-.9,-.7],42:[-20,1.3,.8],33:[4,-.1,-.7],43:[-4,-.1,.7]},{31:[15,-1.2,-.3],41:[-12,1.6,.5],32:[-18,1.3,-.8],42:[18,-.9,.7],33:[4,-.1,-.7],43:[-4,-.1,.7]}][seed%2]
    if seed==0: print('axes',{f:B[f][1].round(2).tolist() for f in L})
    p={k:list(v) for k,v in q.items()}
    def cost(p):
        o=np.clip(ov(p)-base,0,None); return o.max()*12+o.sum()*8+sum(abs(p[k][0]-q[k][0])*.03+abs(p[k][1]-q[k][1])*.5+abs(p[k][2]-q[k][2])*.25 for k in p)
    best=cost(p); t0=time.time(); print(seed,'start',round(best,2),(ov(p)-base).round(2)); n=0
    while time.time()-t0<50:
        s=max(.25,1-(time.time()-t0)/50); c={k:list(v) for k,v in p.items()}; k=rng.choice(list(c)); c[k][0]+=rng.normal(0,3)*s; c[k][1]+=rng.normal(0,.3)*s; c[k][2]+=rng.normal(0,.25)*s; n+=1
        v=cost(c)
        if v<best: best,p=v,c
    print(seed,n,round(best,2),json.dumps({int(k):[round(float(x),2) for x in v] for k,v in p.items()}),(ov(p)-base).round(3),(ov(p,.5)-base).round(3))
