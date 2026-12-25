"""Heal the empty third-molar sockets of the source gingiva mesh (the film shows a jaw WITHOUT 38/48). Only the gum is changed; teeth are untouched."""
import os
import numpy as np,trimesh
from scipy.spatial import cKDTree
A=np.load(os.environ['CK_ANAT']); g=trimesh.Trimesh(A['v_gingiva-lower'].astype(float),A['f_gingiva-lower'],process=True); print('watertight',g.is_watertight,len(g.split(only_watertight=False)))
pads=[]
for f in(38,48):
    t=A[f'v_tooth-{f}'].astype(float); s=np.sign(t[:,0].mean()); cr=t[t[:,2]>-2]; c=cr.mean(0)
    m=(np.abs(g.vertices[:,0]-c[0])<7)&(np.abs(g.vertices[:,1]-c[1])<8); z=g.vertices[m][:,2]; print(f,c.round(1),'rim',np.percentile(z,[5,50,90,100]).round(1),'crown',cr.min(0).round(1),cr.max(0).round(1))
    e=trimesh.creation.icosphere(subdivisions=5,radius=1); d=(cr.max(0)-cr.min(0))/2; e.apply_scale([d[0]+1.0,d[1]+3.2,9]); e.apply_translation([c[0],c[1]+3.0,-3.6]); pads.append(e)
u=g
try: u=trimesh.boolean.union([g]+pads,engine='manifold',check_volume=False)
except Exception as ex: print('union',ex)
v=u.vertices.copy(); w=np.zeros(len(v))
for p in pads: d=np.linalg.norm((v-p.center_mass)[:,:2],axis=1); w=np.maximum(w,np.clip((10.5-d)/4,0,1))
w[v[:,1]<17.5]=0; w*=(v[:,2]>-8); nb=u.edges_unique; n=np.bincount(nb.ravel(),minlength=len(v)).clip(1)[:,None]
for _ in range(60):
    q=np.zeros_like(v); np.add.at(q,nb[:,0],v[nb[:,1]]); np.add.at(q,nb[:,1],v[nb[:,0]]); v+=.6*w[:,None]*(q/n-v)
# do not let the healed gum run into the second molars
keep=np.unique(u.faces); w0=np.full(len(v),-1); w0[keep]=np.arange(len(keep)); v=v[keep]; F=w0[u.faces]; print("verts",len(v),"nan",np.isnan(v).sum(),v.min(0).round(1),v.max(0).round(1)); np.savez("gum.npz",v=v.astype("f4"),f=F.astype("i4"))
