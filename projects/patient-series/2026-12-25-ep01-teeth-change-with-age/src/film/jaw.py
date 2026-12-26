"""CK lower jaw (real CK teeth), no third molars, collision-free crowding. Units mm/100 -> scene in cm*... : 1 unit = 1 m, face looks to -Y."""
import bpy,sys,os,json,numpy as np,mathutils,time
from mathutils import Matrix,Vector
AN=np.load(os.environ['CK_ANAT']); S=.001
AN={k:AN[k] for k in AN.files}
if not os.environ.get('CK_G8'): _g=np.load('gum.npz'); AN['v_gingiva-lower'],AN['f_gingiva-lower']=_g['v'],_g['f']
P0={33:[0,0,-.3],32:[.7,.01,-.25],31:[.16,-.04,-.18],41:[.84,-.01,.24],42:[0,0,.3],43:[0,0,.3]}      # aligned, closed contacts
P1={31:[-10.04,1.2,-.68],41:[4.48,-.71,.09],32:[13.25,-1.0,-.09],42:[-11.52,-.03,.3],33:[6.4,-.3,.06],43:[-8.76,-.14,-.27]}   # moderate crowding (deg, lingual mm, x mm at the edge)
MOV=[q+i for q in (30,40) for i in range(1,8)]; LEVEL=.45; SEG=(.60,-.05,0); PW=(1,.7,1.5,1.3)   # inward drift of 33-37 / 43-47 (mm); easing powers keep the path collision-free
CROWD=P1
def frame(v):
    c=v.mean(0); a=np.linalg.svd(v-c,full_matrices=False)[2][0]; a=a*np.sign(a[2]); z0,z1=v[:,2].min(),v[:,2].max(); p=c+a*((z0+.30*(z1-z0)-c[2])/a[2]); return a,p,z1-p[2]
def Rm(ang,ax,p): p=Vector(p); return Matrix.Translation(p)@Matrix.Rotation(ang,4,Vector(ax))@Matrix.Translation(-p)
FR={f:frame(AN[f'v_tooth-{f}'].astype(float)) for f in CROWD}
def pose(f,t):
    M=Matrix.Identity(4)
    if f in FR:
        a,p,h=FR[f]; d,l,x=[a_+(b-a_)*t**w for a_,b,w in zip(P0[f],P1[f],PW)]
        M=Rm(np.arctan2(x,h),(0,1,0),p)@Rm(-np.arctan2(l,h),(1,0,0),p)@Rm(np.radians(d),a,p)
        v=AN[f'v_tooth-{f}'].astype(float); m=np.array(M); M=Matrix.Translation((0,0,LEVEL*(v[:,2].max()-(v@m[:3,:3].T+m[:3,3])[:,2].max())))@M   # incisal edge keeps its height
    if f%10>=3: s=-1 if f<40 else 1; u=t**PW[3]; M=Matrix.Translation((s*SEG[0]*u,SEG[1]*u,0))@M
    return M
def mat(name,base,rough,sss=0,rad=(1,.35,.2),scale=.002,coat=0):
    m=bpy.data.materials.new(name); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value=(*base,1); b.inputs['Roughness'].default_value=rough; b.inputs['Subsurface Weight'].default_value=sss; b.inputs['Subsurface Radius'].default_value=rad; b.inputs['Subsurface Scale'].default_value=scale; b.inputs['Coat Weight'].default_value=coat; b.inputs['Coat Roughness'].default_value=.12; return m,m.node_tree,b
def enamel():
    m,t,b=mat('Enamel',(.8,.74,.62),.30,.36,(1,.62,.36),.0013,.38); b.inputs['Coat Roughness'].default_value=.13; b.inputs['Coat IOR'].default_value=1.5; N=t.nodes; L=t.links
    a=N.new('ShaderNodeAttribute'); a.attribute_name='h'; r=N.new('ShaderNodeValToRGB'); e=r.color_ramp.elements   # h: 0 = apex, 1 = incisal edge
    e[0].position=.40; e[0].color=(.50,.31,.15,1); e[1].position=1; e[1].color=(.50,.485,.44,1)
    for p,c in ((.60,(.62,.44,.25,1)),(.72,(.74,.59,.39,1)),(.88,(.73,.625,.45,1)),(.955,(.61,.555,.45,1))): q=e.new(p); q.color=c
    tc=N.new('ShaderNodeTexCoord'); mp=N.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=(1,1,.18); L.new(tc.outputs['Object'],mp.inputs[0])
    n=N.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=420; n.inputs['Detail'].default_value=5; L.new(mp.outputs[0],n.inputs['Vector'])
    ad=N.new('ShaderNodeMath'); ad.operation='MULTIPLY_ADD'; ad.inputs[1].default_value=.07; L.new(n.outputs[0],ad.inputs[0]); sb=N.new('ShaderNodeMath'); sb.operation='SUBTRACT'; sb.inputs[1].default_value=.035; L.new(a.outputs['Fac'],sb.inputs[0]); L.new(sb.outputs[0],ad.inputs[2]); L.new(ad.outputs[0],r.inputs[0])
    ao=N.new('ShaderNodeAmbientOcclusion'); ao.inputs['Distance'].default_value=.0016; ao.samples=6; mx=N.new('ShaderNodeMix'); mx.data_type='RGBA'; mx.blend_type='MULTIPLY'; mx.inputs[0].default_value=1; L.new(r.outputs[0],mx.inputs[6]); ar=N.new('ShaderNodeValToRGB'); ar.color_ramp.elements[0].position=.15; ar.color_ramp.elements[0].color=(.55,.34,.20,1); ar.color_ramp.elements[1].position=.85; L.new(ao.outputs['AO'],ar.inputs[0]); L.new(ar.outputs[0],mx.inputs[7]); L.new(mx.outputs[2],b.inputs['Base Color'])
    n2=N.new('ShaderNodeTexNoise'); n2.inputs['Scale'].default_value=1100; n2.inputs['Detail'].default_value=3; mp2=N.new('ShaderNodeMapping'); mp2.inputs['Scale'].default_value=(.35,.35,1); L.new(tc.outputs['Object'],mp2.inputs[0]); L.new(mp2.outputs[0],n2.inputs['Vector']); bp=N.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=.24; bp.inputs['Distance'].default_value=.0003; L.new(n2.outputs[0],bp.inputs['Height']); L.new(bp.outputs[0],b.inputs['Normal']); L.new(bp.outputs[0],b.inputs['Coat Normal']); return m
def gum():
    m,t,b=mat('Gingiva',(.62,.25,.22),.40,.75,(1,.30,.18),.0022,.22); N=t.nodes; L=t.links; tc=N.new('ShaderNodeTexCoord')
    n=N.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=130; n.inputs['Detail'].default_value=5; L.new(tc.outputs['Object'],n.inputs['Vector']); r=N.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position=.3; r.color_ramp.elements[0].color=(.50,.145,.13,1); r.color_ramp.elements[1].position=.72; r.color_ramp.elements[1].color=(.70,.33,.285,1); L.new(n.outputs[0],r.inputs[0]); L.new(r.outputs[0],b.inputs['Base Color'])
    v=N.new('ShaderNodeTexVoronoi'); v.inputs['Scale'].default_value=1500; L.new(tc.outputs['Object'],v.inputs['Vector']); bp=N.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=.10; bp.inputs['Distance'].default_value=.0003; L.new(v.outputs[0],bp.inputs['Height']); L.new(bp.outputs[0],b.inputs['Normal']); return m
def bone():
    m,t,b=mat('Bone',(.72,.62,.48),.5,.3,(1,.7,.45),.002,.05); N=t.nodes; L=t.links; tc=N.new('ShaderNodeTexCoord'); n=N.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=260; n.inputs['Detail'].default_value=8; L.new(tc.outputs['Object'],n.inputs['Vector']); r=N.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].color=(.52,.41,.28,1); r.color_ramp.elements[1].color=(.80,.72,.58,1); L.new(n.outputs[0],r.inputs[0]); L.new(r.outputs[0],b.inputs['Base Color']); bp=N.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=.25; bp.inputs['Distance'].default_value=.0006; L.new(n.outputs[0],bp.inputs['Height']); L.new(bp.outputs[0],b.inputs['Normal']); return m
def mesh(k,m,sub=0):
    v=AN['v_'+k].astype(float)*S; f=AN['f_'+k]; me=bpy.data.meshes.new(k); me.from_pydata(v.tolist(),[],f.tolist()); me.polygons.foreach_set('use_smooth',[True]*len(f)); o=bpy.data.objects.new(k,me); bpy.context.scene.collection.objects.link(o); me.materials.append(m)
    if sub: q=o.modifiers.new('s','SUBSURF'); q.levels=q.render_levels=sub
    return o
def area(loc,tgt,e,sx,sy,col):
    d=bpy.data.lights.new('A','AREA'); d.shape='RECTANGLE'; d.size=sx; d.size_y=sy; d.energy=e; d.color=col; o=bpy.data.objects.new('A',d); bpy.context.scene.collection.objects.link(o); o.location=loc; o.rotation_euler=(Vector(tgt)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); return o
class Jaw:
    def __init__(s,w,h,spp,upper=False,alpha=True):
        bpy.ops.wm.read_factory_settings(use_empty=True); sc=s.sc=bpy.context.scene; r=sc.render; r.engine='CYCLES'; c=sc.cycles; c.samples=spp; c.use_denoising=True; c.denoiser='OPENIMAGEDENOISE'; c.adaptive_threshold=.02; c.max_bounces=5; c.caustics_reflective=c.caustics_refractive=False
        r.resolution_x,r.resolution_y=w,h; r.film_transparent=alpha; r.image_settings.color_mode='RGBA'; r.image_settings.file_format='PNG'; sc.view_settings.view_transform='Filmic'; sc.view_settings.look='Medium High Contrast'
        wd=bpy.data.worlds.new('W'); sc.world=wd; wd.use_nodes=True; t=wd.node_tree; e=t.nodes.new('ShaderNodeTexEnvironment'); e.image=bpy.data.images.load(os.path.abspath('../ph/brown_photostudio_02_2k.hdr')); hs=t.nodes.new('ShaderNodeHueSaturation'); hs.inputs['Saturation'].default_value=.35; t.links.new(e.outputs[0],hs.inputs['Color']); t.links.new(hs.outputs[0],t.nodes['Background'].inputs[0]); t.nodes['Background'].inputs[1].default_value=.35
        E=enamel(); s.gm=gum(); s.bm=bone(); s.T={}
        for f in [q*10+i for q in ((3,4,1,2) if upper else (3,4)) for i in range(1,8)]:
            o=mesh(f'tooth-{f}',E,1); z=AN[f'v_tooth-{f}'][:,2]; z=(z-z.min())/np.ptp(z); z=1-z if f<30 else z
            a=o.data.attributes.new('h','FLOAT','POINT'); a.data.foreach_set('value',z.astype('f4')); s.T[f]=o
        s.G=mesh('gingiva-lower',s.gm); s.gv=AN['v_gingiva-lower'].astype(float)
        s.B=[mesh(k,s.bm,1) for k in ('mandible-body','mandibular-alveolar-process','mandibular-condyle-right','mandibular-condyle-left')]
        s.up=[mesh('gingiva-upper',s.gm)] if upper else []
        # soft-tissue weights: the gum follows the nearest moving tooth
        from mathutils.kdtree import KDTree
        W=[]
        for f in MOV:
            v=AN[f'v_tooth-{f}']; k=KDTree(len(v)); [k.insert(p,i) for i,p in enumerate(v)]; k.balance(); near=np.linalg.norm(s.gv[:,:2]-np.array([0,-6]),axis=1)<42; d=np.full(len(s.gv),99.); d[near]=[k.find(p)[2] for p in s.gv[near]]; W.append(1/(d+.15)**3)
        W=np.array(W); s.W=W/(W.sum(0)+1/3.5**3)
        s.cam=bpy.data.objects.new('C',bpy.data.cameras.new('C')); sc.collection.objects.link(s.cam); sc.camera=s.cam; s.cam.data.clip_start=.005; s.cam.data.sensor_fit='VERTICAL'; s.cam.data.sensor_height=36
    def crowd(s,ts):
        """ts: dict fdi->0..1 or one number"""
        d=np.zeros_like(s.gv)
        for i,f in enumerate(MOV):
            t=ts.get(f,0) if isinstance(ts,dict) else ts; M=pose(f,t); m=np.array(M); d+=s.W[i][:,None]*((s.gv@m[:3,:3].T+m[:3,3])-s.gv)
            M2=M.copy(); M2.translation=M.translation*S; s.T[f].matrix_world=M2
        s.G.data.vertices.foreach_set('co',(s.seal(s.gv+d,ts)*S).astype('f4').ravel()); s.G.data.update()
    def seal(s,g,ts):
        """marginal gingiva hugs every crown (no dark sulcus) and covers the ramus wedge behind 37/47"""
        from mathutils.bvhtree import BVHTree
        if not hasattr(s,'bv'):
            s.bv={f:BVHTree.FromPolygons(AN[f'v_tooth-{f}'].astype(float).tolist(),AN[f'f_tooth-{f}'].tolist()) for f in MOV}
            e=np.array([x.vertices[:] for x in s.G.data.edges]); s.e=e; s.deg=np.bincount(e.ravel(),minlength=len(g)).clip(1)[:,None]
        D=np.zeros_like(g); WW=np.zeros(len(g))
        for f in MOV:
            M=pose(f,ts.get(f,0) if isinstance(ts,dict) else ts); I=M.inverted(); c=np.array(M@Vector(AN[f'v_tooth-{f}'].mean(0).tolist())); near=np.where(np.linalg.norm(g[:,:2]-c[:2],axis=1)<11)[0]
            for i in near:
                p=I@Vector(g[i]); q,n,_,dd=s.bv[f].find_nearest(p,2.2)
                if q is None: continue
                w=max(0,1-dd/2.2); w=w*w*(3-2*w); q2=M@(q-n*.10); k=1/(dd+.25)**2; WW[i]+=k; D[i]+=k*(np.array(q2)-g[i])*min(1,w*1.25) if (p-q).dot(n)>0 else 0
        D/=np.maximum(WW,1e-6)[:,None]
        for _ in range(4):
            a=np.zeros_like(D); np.add.at(a,s.e[:,0],D[s.e[:,1]]); np.add.at(a,s.e[:,1],D[s.e[:,0]]); D=.55*D+.45*a/s.deg
        return g+D
    def aim(s,loc,tgt,lens,f=None,focus=None,up='Y'):
        loc,tgt=Vector(loc),Vector(tgt); s.cam.location=loc; s.cam.rotation_euler=(tgt-loc).to_track_quat('-Z',up).to_euler(); d=s.cam.data; d.lens=lens; d.dof.use_dof=bool(f)
        if f: d.dof.aperture_fstop=f; d.dof.focus_distance=focus or (tgt-loc).length
    def render(s,p,seed=0): s.sc.cycles.seed=seed; s.sc.render.filepath=os.path.abspath(p); t=time.time(); bpy.ops.render.render(write_still=True); print('F',p,round(time.time()-t,1),flush=True)
def lights(k=1):
    c=(0,-.005,0); area((-.13,-.12,.13),c,.42*k,.07,.07,(1,.94,.86)); area((.16,.0,.07),c,.22*k,.04,.16,(.72,.85,1)); area((0,.17,.10),c,.30*k,.14,.04,(.80,.90,1))
if __name__=='__main__':
    J=Jaw(432,768,24); J.sc.world.node_tree.nodes['Background'].inputs[1].default_value=.10; lights(); w=sys.argv[1]
    J.crowd(1)
    if w=='a': J.aim((0,-.028,.23),(0,.003,0),82); J.render('o1.png'); J.aim((0,-.05,.10),(0,-.021,-.004),75); J.render('m1.png')
    else: J.aim((.05,-.17,.14),(0,.012,-.004),52); J.render('q1.png'); J.crowd(0); J.aim((0,-.028,.23),(0,.003,0),82); J.render('o0.png')
