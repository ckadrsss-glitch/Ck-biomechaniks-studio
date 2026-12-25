import numpy as np,sys
from crowd5 import *
P1={31:[-10.04,1.2,-.68],41:[4.48,-.71,.09],32:[13.25,-1.0,-.09],42:[-11.52,-.03,.3],33:[6.4,-.3,.06],43:[-8.76,-.14,-.27]}
def st(u,w): return {f:[a+(b-a)*u**k for a,b,k in zip(P0[f],P1[f],w[:3])] for f in P0},u**w[3]
if __name__=='__main__':
    for w in ((1,1,1,1),(1,.7,1.5,1.3),(1,.6,2,1.6)):
        r=np.max([ev(*st(u,w))[0]-b0 for u in np.linspace(0,1,17)],0); print(w,r.round(3),flush=True)
