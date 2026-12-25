"""Reads the camera path built by motion_build.py (no scipy inside Blender)."""
import numpy as np
_z=np.load('motion.npz')
def cam(t): return np.array([np.interp(t,_z['t'],_z['v'][:,i]) for i in range(8)])
def crowd(t): u=np.clip((t-1.55)/1.45,0,1); return float(u*u*(3-2*u))      # every tooth and the space loss move together
