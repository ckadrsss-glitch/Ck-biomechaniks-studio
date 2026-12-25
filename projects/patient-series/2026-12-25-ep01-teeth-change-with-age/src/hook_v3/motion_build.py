"""Shared timing of the dive (seconds). Columns: pitch yaw ppm target(mm) screen(px); ppm = 9.0952*face zoom while the face is visible."""
import numpy as np
from scipy.interpolate import PchipInterpolator as PI
e=(0,-26.8,-2.2)
_K=[(3.0,(7,0,9.55,*e,540,1178)),(3.2,(7,0,9.55,*e,540,1178)),(3.66,(27,0,19,*e,540,850)),(4.26,(56,-10,12.2,0,1,-6,540,830)),(5.05,(60,-4,12.9,0,1,-6,540,830))]
K2=PI([k for k,_ in _K],np.array([v for _,v in _K],float))
def face(t): s=K2(t); return float(s[2]/9.0952),float(s[7])+7*float(s[2]/9.55)
if __name__=='__main__': t=np.arange(3.0,5.06,1/240); np.savez('motion.npz',t=t,v=np.array([K2(x) for x in t]))
