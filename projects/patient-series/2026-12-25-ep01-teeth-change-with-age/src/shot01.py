"""PATIENT SERIES EP01 / SCENE 01 test: mirror, 20-40-60 years, push to the smile, dissolve to anatomy. t in seconds."""
import sys,os,time; sys.path.insert(0,os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../../../engines/character')); from ck_person import *
MY=-.72; MIR=lambda y:2*MY-y
def key(t,ks):
    ks=sorted(ks); 
    if t<=ks[0][0]: return np.array(ks[0][1],float)
    for (a,x),(b,y) in zip(ks,ks[1:]):
        if t<=b: u=(t-a)/(b-a); u=u*u*(3-2*u); return np.array(x,float)*(1-u)+np.array(y,float)*u
    return np.array(ks[-1][1],float)
def emit(name,col,st):
    k=N(name); e=k.n('Emission'); e.inputs[0].default_value=(*col,1); e.inputs[1].default_value=st; k.l(e.outputs[0],k.out.inputs[0]); return k.m
def box(n,c,s,m,bev=.002):
    bpy.ops.mesh.primitive_cube_add(size=1,location=c); o=bpy.context.object; o.name=n; o.scale=s; bpy.ops.object.transform_apply(location=False,scale=True); o.data.materials.append(m)
    if bev: q=o.modifiers.new('b','BEVEL'); q.width=bev; q.segments=3
    return o
PH=os.environ.get('CK_PH','assets/third_party/polyhaven')+'/'   # Poly Haven CC0 files, see tools/polyhaven.py
def ph(a,scale,rot,tint,sat):
    k=N(a); tc=k.n('TexCoord'); mp=k.n('Mapping'); mp.inputs['Scale'].default_value=scale; mp.inputs['Rotation'].default_value=rot; k.l(tc.outputs['Object'],mp.inputs[0])
    def im(m,raw):
        i=bpy.data.images.load(PH+f'{a}_{m}.jpg',check_existing=True); i.colorspace_settings.name='Non-Color' if raw else 'sRGB'; x=k.n('TexImage',image=i,projection='BOX',projection_blend=.2); k.l(mp.outputs[0],x.inputs[0]); return x.outputs[0]
    h=k.n('HueSaturation'); h.inputs['Saturation'].default_value=sat; k.l(k.mix(1.0,im('Diffuse',False),tint,'MULTIPLY'),h.inputs['Color']); k.l(h.outputs[0],k.b.inputs['Base Color'])
    k.l(im('Rough',True),k.b.inputs['Roughness']); return k
def hdri(f,st):
    w=bpy.context.scene.world or bpy.data.worlds.new('W'); bpy.context.scene.world=w; w.use_nodes=True; t=w.node_tree; t.nodes.clear(); o=t.nodes.new('ShaderNodeOutputWorld'); b=t.nodes.new('ShaderNodeBackground'); e=t.nodes.new('ShaderNodeTexEnvironment'); e.image=bpy.data.images.load(PH+f); b.inputs[1].default_value=st; t.links.new(e.outputs[0],b.inputs[0]); t.links.new(b.outputs[0],o.inputs[0])
def room():
    st=ph('clay_plaster',(1.1,1.1,1.1),(0,0,0),(.62,.60,.60),.55); wd=ph('natural_walnut_veneer',(1.4,1.4,1.4),(0,np.pi/2,0),(.75,.70,.66),.95)
    hdri('brown_photostudio_02_2k.hdr',.30)
    brass=simple('Brass',(.62,.42,.20),.25).m; brass.node_tree.nodes['Principled BSDF'].inputs['Metallic'].default_value=1
    mr=simple('Mirror',(.93,.95,.95),0).m; mr.node_tree.nodes['Principled BSDF'].inputs['Metallic'].default_value=1
    warm=emit('LED',(1,.80,.58),8); cool=emit('Window',(.42,.6,1),1.6); wht=simple('Ceramic',(.75,.73,.70),.12,coat=.5).m
    # mirror wall
    box('MirrorWall',(0,MY-.06,1),(3.2,.08,3),st.m,0); box('Mirror',(0,MY-.008,.95),(.92,.012,1.5),mr,0)
    for x in (-.468,.468): box('Fr',(x,MY,.95),(.012,.03,1.52),brass)
    for z in (.19,1.71): box('Fr',(0,MY,z),(.95,.03,.012),brass)
    for x in (-.53,.53): box('Led',(x,MY+.004,.95),(.022,.01,1.35),warm,0)
    box('Counter',(0,MY+.17,.40),(1.8,.42,.05),st.m,.004)
    # room behind the person (seen in the mirror)
    box('Back',(0,2.3,1.2),(5,.05,3.4),st.m,0)
    for i in range(16): box('Slat',(-1.75+i*.105,2.2,1.2),(.055,.05,3.2),wd.m,.004)
    box('SlatLed',(-.05,2.21,1.2),(.02,.02,3),warm,0); box('Win',(.95,2.26,1.35),(.72,.02,1.5),cool,0)
    for x in (.6,.95,1.3): box('WinF',(x,2.24,1.35),(.03,.05,1.55),brass)
    box('Shelf',(.95,2.05,.48),(1.0,.32,.05),wd.m); 
    rng=np.random.default_rng(4)
    for x in (.62,.8,1.15): bpy.ops.mesh.primitive_uv_sphere_add(radius=.07,location=(x,2.05,.58),segments=32,ring_count=16); bpy.context.object.data.materials.append(wht); bpy.ops.object.shade_smooth()
    box('Side',(-1.9,.8,1.2),(.05,4,3.4),st.m,0); box('Side',(1.9,.8,1.2),(.05,4,3.4),st.m,0)
    # lighting: LED bars as soft sources for the face, cool window rim, soft top fill
    area((-.53,MY+.03,.95),(-.1,0,.85),10,.05,(1,.89,.77),1.35); area((.53,MY+.03,.95),(.1,0,.85),4.6,.05,(1,.89,.77),1.35)
    area((.75,1.0,1.5),(0,0,.86),7,.5,(.55,.72,1)); area((0,MY+.05,1.75),(0,-.1,.8),2.6,.6,(1,.93,.86))
class Shot:
    def __init__(s,w,h,spp):
        s.sc=reset(w,h,spp); s.sc.cycles.max_bounces=7; s.P=Person(); room()
        # anatomy inside the head (hidden until the dissolve)
        ivory=simple('CK_Bone',(.62,.53,.41),.55,.4,.0015).m; hot=N('CK_Third'); b=hot.b; b.inputs['Base Color'].default_value=(.9,.62,.30,1); b.inputs['Emission Color'].default_value=(1,.42,.10,1); b.inputs['Emission Strength'].default_value=1.1; b.inputs['Roughness'].default_value=.3
        up=N('CK_BoneUpper'); up.b.inputs['Base Color'].default_value=(.62,.53,.41,1); up.b.inputs['Roughness'].default_value=.55   # upper bone fades out towards the cut edge of the source mesh
        tc=up.n('TexCoord'); sx=up.n('SeparateXYZ'); up.l(tc.outputs['Object'],sx.inputs[0]); mr=up.n('MapRange',interpolation_type='SMOOTHSTEP'); up.l(sx.outputs[2],mr.inputs['Value'])
        for q,v in (('From Min',.0225),('From Max',.0305),('To Min',1),('To Max',0)): mr.inputs[q].default_value=v
        up.l(mr.outputs[0],up.b.inputs['Alpha'])
        s.anat=[]
        for k in ('mandible-body','mandibular-condyle-left','mandibular-condyle-right','mandibular-alveolar-process','maxillary-alveolar-process-left','maxillary-alveolar-process-right','tooth-38','tooth-48'):
            o=mesh(k,AN['v_'+k]*.001,AN['f_'+k],hot.m if 'tooth' in k else up.m if 'maxil' in k else ivory); o.location=s.P.toff; s.anat.append(o)
        s.xl=area((.25,-.42,1.0),(0,-.1,.78),0,.25,(.8,.9,1)); s.cam=camera((0,0,0),(0,-1,0),60,2.8,1)
    def at(s,t):
        P=s.P; age=float(key(t,[(.25,20),(1.35,40),(1.7,40),(2.9,60)])); sm=float(key(t,[(1.0,.0),(2.8,.70)])); cr=float(key(t,[(1.2,0),(3.9,1)])); xr=float(key(t,[(4.0,0),(4.7,1)]))
        P.pose(age,sm,blink=float(max(0,1-abs(t-.62)/.09))*.9,gaze=(0,.02),crowd=cr)
        P.skin.node_tree.nodes['XRAY'].outputs[0].default_value=xr
        for o in s.anat: o.hide_render=xr<=0; o.location=mathutils.Vector(P.toff)+mathutils.Vector((0,P.teeth['tooth-36'].location.y-P.toff[1],0 if 'maxil' in o.name else -.0026*sm))
        for o in (P.brow.ob,P.stub.ob,P.lash): o.hide_render=xr>.35
        P.hair.ob.hide_render=xr>.6; s.xl.data.energy=1.6*xr
        for e,_,_ in P.eyes: e.hide_render=xr>.6
        # camera: over the shoulder -> past the cheek -> macro on the reflected smile -> back off to see the jaw
        loc=key(t,[(0,(.165,.44,.885)),(.5,(.168,.36,.883)),(1.7,(.13,-.10,.862)),(3.3,(.02,-.50,.800)),(4.0,(.0,-.54,.803)),(5.0,(-.16,-.40,.80))]); tz=key(t,[(0,(.012,-.12,.838)),(1.7,(0,-.12,.826)),(3.3,(0,-.145,.768)),(4.0,(0,-.145,.767)),(5.0,(.0,-.085,.772))])
        T=np.array([tz[0],MIR(tz[1]),tz[2]]); d=np.linalg.norm(T-loc); lens=float(key(t,[(0,(80,)),(.5,(84,)),(1.7,(100,)),(3.3,(190,)),(4.0,(205,)),(5.0,(118,))])[0]); foc=np.linalg.norm(np.array([0,MIR(-.150),tz[2]])-loc)
        aim(s.cam,loc,T,lens,float(key(t,[(0,(2.4,)),(3.3,(6.3,)),(5,(8,))])[0]),foc)
if __name__=='__main__':
    a=sys.argv; w,h,spp=map(int,a[1].split('x')); out=a[2]; os.makedirs(out,exist_ok=True); fps=int(a[3]); fr=[int(x) for x in a[4].split(',')] if ',' in a[4] or a[4].isdigit() else list(range(*[int(x) for x in a[4].split(':')]))
    S=Shot(w,h,spp)
    for f in fr:
        p=f'{out}/{f:04d}.png'
        if os.path.exists(p): continue
        t0=time.time(); S.at(f/fps); S.sc.render.filepath=p; S.sc.cycles.seed=f; bpy.ops.render.render(write_still=True); print('F',f,round(time.time()-t0,1),flush=True)
