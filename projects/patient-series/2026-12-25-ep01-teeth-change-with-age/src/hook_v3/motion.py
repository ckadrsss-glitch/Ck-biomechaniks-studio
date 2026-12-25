"""Reads the camera path built by motion_build.py (no scipy inside Blender)."""
import numpy as np
_z=np.load('motion.npz')
def K2(t): return np.array([np.interp(t,_z['t'],_z['v'][:,i]) for i in range(8)])
def face(t): s=K2(t); return float(s[2]/9.0952),float(s[7])+7*float(s[2]/9.55)
