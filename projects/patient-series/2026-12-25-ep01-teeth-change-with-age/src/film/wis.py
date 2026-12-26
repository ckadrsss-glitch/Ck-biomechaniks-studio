"""Third molars from the CK library added to the V4 jaw."""
from jaw import *; import film4
def add38(J,t=1):
    E=J.T[37].data.materials[0]; J.W3={}
    for f in(38,48):
        o=mesh(f'tooth-{f}',E,0); z=AN[f'v_tooth-{f}'][:,2]; z=(z-z.min())/np.ptp(z); a=o.data.attributes.new('h','FLOAT','POINT'); a.data.foreach_set('value',z.astype('f4')); J.W3[f]=o
    return J
def drift(J,t):
    for f,o in J.W3.items():
        s=-1 if f<40 else 1; u=t**PW[3]; o.matrix_world=Matrix.Translation((s*SEG[0]*u*S,SEG[1]*u*S,0))
def show(J,v):
    for o in J.W3.values(): o.hide_render=not v
