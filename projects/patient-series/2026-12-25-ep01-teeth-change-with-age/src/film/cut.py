"""Chroma-key the generated sheets into straight-alpha sprites."""
import numpy as np; from PIL import Image; from scipy import ndimage as nd; import os
os.makedirs('sp',exist_ok=True)
def key(p,ch,pre,n):
    a=np.asarray(Image.open(p).convert('RGB'),'f4')/255
    d=(a[...,1]-np.maximum(a[...,0],a[...,2])) if ch=='g' else np.minimum(a[...,0],a[...,2])-a[...,1]
    al=1-np.clip((d-.12)/.45,0,1); c=a.copy()
    if ch=='g': c[...,1]=np.minimum(c[...,1],np.maximum(c[...,0],c[...,2])+.02)
    else: m=np.clip(d,0,1); c[...,0]-=m; c[...,2]-=m
    lb,k=nd.label(nd.binary_opening(al>.5,iterations=2)); sz=nd.sum(al>.5,lb,range(1,k+1)); o=[i+1 for i in np.argsort(-sz)[:n]]; sl=nd.find_objects(lb); o.sort(key=lambda i:(sl[i-1][0].start//700,sl[i-1][1].start))
    for j,i in enumerate(o):
        s=sl[i-1]; y0,y1,x0,x1=s[0].start-8,s[0].stop+8,s[1].start-8,s[1].stop+8; mk=nd.binary_dilation(lb[y0:y1,x0:x1]==i,iterations=6)
        fill=nd.binary_fill_holes(lb[y0:y1,x0:x1]==i) if ch=='g' else lb[y0:y1,x0:x1]==i
        A=np.where(nd.binary_erosion(fill,iterations=3),1,al[y0:y1,x0:x1])*mk; im=np.dstack([np.clip(c[y0:y1,x0:x1],0,1),A]); Image.fromarray((im*255).astype('u1')).save(f'sp/{pre}{j}.png'); print(pre,j,im.shape)
key('cars.png','g','car',8); key('green.png','m','gr',5)
