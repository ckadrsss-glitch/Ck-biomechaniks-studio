"""One continuous camera path: front teeth -> occlusal -> full lower arch. Columns: pitch yaw ppm target(mm) screen(px)."""
import numpy as np
from scipy.interpolate import PchipInterpolator as PI
from scipy.ndimage import gaussian_filter1d as G
K=[(1.0,(12,0,21,0,-26.8,-2.2,540,900)),(1.30,(12,0,21.4,0,-26.8,-2.2,540,900)),(1.80,(75,0,27.0,0,-21.2,-3,540,900)),(2.45,(77,0,26.2,0,-20.6,-3,540,900)),(2.95,(77,0,24.2,0,-18.5,-3,540,890)),(4.15,(73,0,10.5,0,8,-4,540,845)),(5.10,(72,0,10.2,0,8,-4,540,840))]
t=np.arange(1.0,5.11,1/240); f=PI([k for k,_ in K],np.array([v for _,v in K],float)); v=np.array([f(x) for x in t]); v=G(v,14,axis=0,mode='nearest'); np.savez('motion.npz',t=t,v=v)
