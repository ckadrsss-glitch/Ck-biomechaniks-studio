"""Build character geometry with MPFB2: one identity, ages 20/40/60 + expression deltas -> char.npz"""
import bpy,sys,addon_utils,numpy as np,glob,gzip,os
addon_utils.enable('bl_ext.user_default.mpfb',default_set=True)
from bl_ext.user_default.mpfb.services.humanservice import HumanService
from bl_ext.user_default.mpfb.services.targetservice import TargetService as T
D=os.path.join(os.environ['MPFB2_SRC'],'data/targets','')
def tgt(rel): 
    p=D+rel+'.target.gz'; assert os.path.exists(p),p; return p
IDENT={ # constant across ages: this is what keeps the same person
 'head/head-oval':.35,'head/head-square':.25,'chin/chin-jaw-drop-decr':.0,
 'nose/nose-scale-horiz-decr':.25,'nose/nose-hump-incr':.25,'nose/nose-point-up':.1,
 'chin/chin-prominent-incr':.25,'chin/chin-width-incr':.2,
 'eyebrows/eyebrows-trans-down':.08,'mouth/mouth-scale-horiz-incr':.25,
}
AGES={
 20:(dict(age=.50,muscle=.55,weight=.45),{}),
 40:(dict(age=.68,muscle=.55,weight=.55),{'neck/neck-double-incr':.15,'head/head-fat-incr':.12}),
 60:(dict(age=.88,muscle=.48,weight=.55),{'neck/neck-double-incr':.4,'cheek/l-cheek-volume-decr':.3,'cheek/r-cheek-volume-decr':.3,
     'cheek/l-cheek-trans-down':.3,'cheek/r-cheek-trans-down':.3,'mouth/mouth-upperlip-volume-decr':.45,'mouth/mouth-lowerlip-volume-decr':.35,
     'mouth/mouth-angles-down':.15,'ears/l-ear-scale-incr':.25,'ears/r-ear-scale-incr':.25,'nose/nose-point-down':.25}),
}
EXPR=['eyebrows-left-inner-up','eyebrows-right-inner-up','eyebrows-left-extern-up','eyebrows-right-extern-up','mouth-corner-puller','mouth-open','mouth-parling','mouth-upward-retraction','mouth-retraction','mouth-elevation','mouth-depression','mouth-part-later',
 'eye-left-opened-up','eye-right-opened-up','eye-left-slit','eye-right-slit','eye-left-closure','eye-right-closure','eyebrows-left-up','eyebrows-right-up','mouth-depression-retraction']
def coords(o):
    dg=bpy.context.evaluated_depsgraph_get(); 
    for m in o.modifiers: m.show_viewport=False
    dg.update(); e=o.evaluated_get(dg); a=np.empty(len(e.data.vertices)*3); e.data.vertices.foreach_get('co',a); return a.reshape(-1,3)
out={}
for age,(mac,det) in AGES.items():
    d=T.get_default_macro_info_dict(); d.update(gender=1.0,height=.55,proportions=.65,**{k:v for k,v in mac.items()}); d['race']=dict(asian=.2,caucasian=.8,african=0.)
    o=HumanService.create_human(mask_helpers=False,feet_on_ground=False,macro_detail_dict=d)
    for k,v in list(IDENT.items())+list(det.items()):
        if v: T.load_target(o,tgt(k),weight=v)
    out[f'age{age}']=coords(o)
    if age==20:
        out['faces']=np.array([list(p.vertices)+[-1]*(4-len(p.vertices)) for p in o.data.polygons])
        for g in o.vertex_groups:
            if g.name.startswith('joint') : continue
            ids=[v.index for v in o.data.vertices for x in v.groups if x.group==g.index and x.weight>.5]
            out['g_'+g.name]=np.array(ids)
        base=coords(o)
        for e in EXPR:
            k=T.load_target(o,tgt('expression/units/caucasian/'+e),weight=1.0)
            c=coords(o); out['x_'+e]=c-base; 
            for kb in o.data.shape_keys.key_blocks:
                if e in kb.name: kb.value=0
np.savez_compressed('char.npz',**out)
for a in (20,40,60): print(a,out[f'age{a}'].min(0),out[f'age{a}'].max(0))
for k in out:
    if k.startswith('g_helper') or k in('g_lips','g_scalp'): p=out['age20'][out[k]]; print(k,len(p),p.min(0).round(3),p.max(0).round(3))
