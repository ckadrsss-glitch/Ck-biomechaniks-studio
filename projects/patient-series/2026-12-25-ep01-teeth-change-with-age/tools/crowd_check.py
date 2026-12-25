import re,numpy as np,trimesh
src=open('person.py').read(); CROWD=eval(re.search(r'^CROWD=(\{.*?\})',src,re.M)[1]); AN=np.load('anat.npz'); L=[36,35,34,33,32,31,41,42,43,44,45,46]
def m(f,t):
    v=AN[f'v_tooth-{f}'].astype(float); 
    if f in CROWD:
        d,l,x=CROWD[f]; c=v.mean(0); a=np.linalg.svd(v-c,full_matrices=False)[2][0]; a*=np.sign(a[2]); v=(v-c)@trimesh.transformations.rotation_matrix(np.radians(d*t),a)[:3,:3].T+c+[x*t,l*t,0]
    return trimesh.Trimesh(v,AN[f'f_tooth-{f}'],process=True)
for t in (0,.5,1):
    M=[m(f,t) for f in L]; out=[]
    for a,b,x,y in zip(L,L[1:],M,M[1:]):
        i=trimesh.boolean.intersection([x,y],engine='manifold',check_volume=False); out.append(f'{a}/{b}:{(abs(i.volume) if len(i.faces) else 0):.2f}')
    print(t,out)
