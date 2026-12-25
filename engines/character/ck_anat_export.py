import sys,numpy as np; R=__import__('os').path.join(__import__('os').path.dirname(__import__('os').path.dirname(__import__('os').path.abspath(__file__))),''); sys.dont_write_bytecode=True
sys.path[:0]=[R+'dental-anatomy',R+'common']
import ck_anatomy as A
c=A.load_ds_context(); o={}
for k,m in c.items():
    if k.startswith('tooth') or k.startswith('ging') or k.startswith('mandib') or 'alveolar' in k:
        m=m.copy(); m.merge_vertices(digits_vertex=3)
        v=m.vertices; o['v_'+k]=np.c_[v[:,0]+.65,-v[:,2],v[:,1]].astype('f4'); o['f_'+k]=m.faces.astype('i4')
np.savez_compressed('anat.npz',**o); print(len(o))
