"""CK patient character: MPFB2 identity + procedural skin/hair + real CK teeth. Units: metres, face looks to -Y."""
import os,bpy,numpy as np,mathutils
from mathutils.bvhtree import BVHTree
W=os.path.join(os.environ.get('CK_WORK','outputs/character'),'')
Z=np.load(W+'char.npz'); AN=np.load(W+'anat.npz')
F=Z['faces']; NV=len(Z['age20'])
EC=lambda A:(A[Z['g_helper-l-eye']].mean(0)+A[Z['g_helper-r-eye']].mean(0))/2
E0=EC(Z['age20']); AG={a:Z[f'age{a}']-EC(Z[f'age{a}'])+E0 for a in (20,40,60)}
X=lambda n:Z['x_'+n]
SMILE=X('mouth-corner-puller')*1.08+X('mouth-part-later')*.42+X('mouth-depression-retraction')*.62+X('mouth-parling')*.10+(X('eye-left-slit')+X('eye-right-slit'))*.40
SMILE_AGE=X('mouth-corner-puller')*.24   # older soft tissue droops: keep the corners up so the smile does not read as a grimace
BROWS=(X('eyebrows-left-inner-up')+X('eyebrows-right-inner-up'))*-.45+(X('eyebrows-left-extern-up')+X('eyebrows-right-extern-up'))*.30
BLINK=X('eye-left-closure')+X('eye-right-closure')
OPEN=X('eye-left-opened-up')+X('eye-right-opened-up')
def agecoords(a):
    """a in years 20..60 -> piecewise blend of MPFB2 age targets"""
    a=np.clip(a,20,60)
    return AG[20]+(AG[40]-AG[20])*min(1,(a-20)/20)+(AG[60]-AG[40])*max(0,(a-40)/20)
def ss(x,a,b): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
def mesh(name,v,f,mat,smooth=True,coll=None):
    me=bpy.data.meshes.new(name); me.from_pydata([tuple(map(float,p)) for p in v],[],[tuple(int(i) for i in q) for q in f])
    if smooth: me.polygons.foreach_set('use_smooth',[True]*len(me.polygons))
    ob=bpy.data.objects.new(name,me); bpy.context.scene.collection.objects.link(ob)
    if mat: me.materials.append(mat)
    return ob
class N:
    """tiny node helper"""
    def __init__(s,name):
        s.m=bpy.data.materials.new(name); s.m.use_nodes=True; s.t=s.m.node_tree; s.b=s.t.nodes['Principled BSDF']; s.out=s.t.nodes['Material Output']
    def n(s,ty,**k):
        x=s.t.nodes.new('ShaderNode'+ty)
        for a,v in k.items(): setattr(x,a,v)
        return x
    def l(s,a,b): s.t.links.new(a,b)
    def val(s,v,name=None):
        x=s.n('Value'); x.outputs[0].default_value=v
        if name: x.name=name
        return x.outputs[0]
    def math(s,op,a,b=None,c=None,clamp=False):
        x=s.n('Math',operation=op,use_clamp=clamp)
        for i,q in enumerate((a,b,c)):
            if q is None: continue
            if isinstance(q,(int,float)): x.inputs[i].default_value=q
            else: s.l(q,x.inputs[i])
        return x.outputs[0]
    def mix(s,f,a,b,mode='MIX'):
        x=s.n('Mix',data_type='RGBA',blend_type=mode)
        for i,q in ((0,f),(6,a),(7,b)):
            if isinstance(q,tuple): x.inputs[i].default_value=(*q,1)
            elif isinstance(q,(int,float)): x.inputs[i].default_value=q
            else: s.l(q,x.inputs[i])
        return x.outputs[2]
    def attr(s,name): x=s.n('Attribute',attribute_name=name); return x
    def img(s,path,vec,raw=True):
        im=bpy.data.images.load(path,check_existing=True); im.colorspace_settings.name='Non-Color' if raw else 'sRGB'
        x=s.n('TexImage',image=im,extension='EXTEND',interpolation='Cubic'); s.l(vec,x.inputs[0]); return x
def skin_material():
    k=N('CK_Skin'); b=k.b; age=k.val(0,'AGE')          # AGE 0..1 = 20..60
    rest=k.attr('rest').outputs['Vector']; sep=k.n('SeparateXYZ'); k.l(rest,sep.inputs[0])
    u=k.math('MULTIPLY_ADD',sep.outputs[0],1/.24,.5); v=k.math('MULTIPLY_ADD',sep.outputs[2],1/.27,-.70/.27)
    c=k.n('CombineXYZ'); k.l(u,c.inputs[0]); k.l(v,c.inputs[1]); uv=c.outputs[0]
    front=k.attr('front').outputs['Fac']; lips=k.attr('lips').outputs['Fac']; inner=k.attr('inner').outputs['Fac']
    A=k.n('SeparateColor'); k.l(k.img(W+'m_a.png',uv).outputs[0],A.inputs[0]); B=k.n('SeparateColor'); k.l(k.img(W+'m_b.png',uv).outputs[0],B.inputs[0])
    w40=k.img(W+'m_w40.png',uv).outputs[0]; w60=k.img(W+'m_w60.png',uv).outputs[0]
    a40=k.math('MULTIPLY',age,2,clamp=True); a60=k.math('MULTIPLY_ADD',age,2,-1,clamp=True)
    f=lambda s:k.math('MULTIPLY',s,front)
    red,dark,stub=[f(A.outputs[i]) for i in range(3)]; spots=f(B.outputs[0])
    n=k.n('TexNoise'); n.inputs['Scale'].default_value=55; n.inputs['Detail'].default_value=6; k.l(rest,n.inputs['Vector'])
    young=k.mix(n.outputs[0],(.50,.315,.235),(.665,.475,.375)); old=k.mix(n.outputs[0],(.46,.275,.205),(.625,.435,.35))
    col=k.mix(k.math('MULTIPLY',age,.8),young,old)
    col=k.mix(k.math('MULTIPLY',red,k.math('MULTIPLY_ADD',age,.22,.36)),col,(.62,.17,.12))
    col=k.mix(k.math('MULTIPLY',dark,k.math('MULTIPLY_ADD',age,.35,.22)),col,(.33,.14,.115))
    col=k.mix(k.math('MULTIPLY',stub,.30),col,(.27,.20,.18))
    col=k.mix(k.math('MULTIPLY',spots,k.math('MULTIPLY_ADD',a60,.45,.10)),col,(.30,.135,.07))
    col=k.mix(f(k.math('MULTIPLY',k.math('ABSOLUTE',k.math('SUBTRACT',B.outputs[1],.5)),k.math('MULTIPLY_ADD',age,.35,.35),clamp=True)),col,(.42,.17,.12))
    ft=k.n('TexNoise'); ft.inputs['Scale'].default_value=620; ft.inputs['Detail'].default_value=4; k.l(rest,ft.inputs['Vector']); col=k.mix(k.math('MULTIPLY_ADD',ft.outputs[0],1.3,-.42,clamp=True),k.mix(.16,col,(.36,.17,.12)),col)
    fr=k.n('TexVoronoi',feature='F1'); fr.inputs['Scale'].default_value=260; k.l(rest,fr.inputs['Vector'])
    lipc=k.mix(age,(.43,.18,.155),(.38,.18,.155)); col=k.mix(k.math('MULTIPLY',lips,.72),col,lipc); col=k.mix(inner,col,(.33,.045,.045))
    wr=k.math('ADD',k.math('MULTIPLY',w40,k.math('SUBTRACT',a40,a60)),k.math('MULTIPLY',w60,a60)); wr=f(wr)
    col=k.mix(k.math('MULTIPLY',wr,.30),col,(.36,.14,.10))
    k.l(col,b.inputs['Base Color'])
    b.subsurface_method='RANDOM_WALK_SKIN'; b.inputs['Subsurface Weight'].default_value=1; b.inputs['Subsurface Radius'].default_value=(1,.36,.19); b.inputs['Subsurface Scale'].default_value=.0023; b.inputs['IOR'].default_value=1.4
    # roughness: breakup + oilier T-zone, moist lips
    n2=k.n('TexNoise'); n2.inputs['Scale'].default_value=420; n2.inputs['Detail'].default_value=3; k.l(rest,n2.inputs['Vector'])
    r=k.math('MULTIPLY_ADD',n2.outputs[0],.22,.36); r=k.math('ADD',r,k.math('MULTIPLY',lips,-.12)); r=k.math('ADD',r,k.math('MULTIPLY',inner,-.28)); k.l(r,b.inputs['Roughness'])
    b.inputs['Specular IOR Level'].default_value=.42; b.inputs['Coat Weight'].default_value=.06; b.inputs['Coat Roughness'].default_value=.3
    # bump: pores + micro relief + wrinkles
    p=k.n('TexVoronoi',feature='SMOOTH_F1'); p.inputs['Scale'].default_value=900; k.l(rest,p.inputs['Vector'])
    n3=k.n('TexNoise'); n3.inputs['Scale'].default_value=2200; n3.inputs['Detail'].default_value=2; k.l(rest,n3.inputs['Vector'])
    por=k.math('ADD',k.math('MULTIPLY',p.outputs[0],.55),k.math('MULTIPLY',n3.outputs[0],.45)); por=k.math('MULTIPLY',por,k.math('SUBTRACT',1,k.math('MULTIPLY',inner,.9)))
    b1=k.n('Bump'); b1.inputs['Strength'].default_value=.8; b1.inputs['Distance'].default_value=.00028; k.l(por,b1.inputs['Height'])
    lw=k.n('TexWave',wave_type='BANDS',bands_direction='X'); lw.inputs['Scale'].default_value=230; lw.inputs['Distortion'].default_value=5; lw.inputs['Detail'].default_value=3; k.l(rest,lw.inputs['Vector'])
    b3=k.n('Bump'); b3.inputs['Strength'].default_value=.35; b3.inputs['Distance'].default_value=.0003; k.l(k.math('MULTIPLY',lw.outputs[0],lips),b3.inputs['Height']); k.l(b1.outputs[0],b3.inputs['Normal'])
    b2=k.n('Bump',invert=True); b2.inputs['Strength'].default_value=.9; b2.inputs['Distance'].default_value=.0011; k.l(wr,b2.inputs['Height']); k.l(b3.outputs[0],b2.inputs['Normal']); k.l(b2.outputs[0],b.inputs['Normal'])
    xr=k.val(0,'XRAY'); lw=k.n('LayerWeight'); lw.inputs[0].default_value=.38; em=k.n('Emission'); em.inputs[0].default_value=(.36,.62,1,1); em.inputs[1].default_value=.55; tr=k.n('BsdfTransparent')
    m1=k.n('MixShader'); k.l(k.math('MULTIPLY',k.math('POWER',lw.outputs['Facing'],2.6),k.math('SUBTRACT',1,k.attr('hide').outputs['Fac'],clamp=True)),m1.inputs[0]); k.l(tr.outputs[0],m1.inputs[1]); k.l(em.outputs[0],m1.inputs[2])
    m2=k.n('MixShader'); wip=k.math('MULTIPLY',xr,1,clamp=True); k.l(wip,m2.inputs[0]); k.l(b.outputs[0],m2.inputs[1]); k.l(m1.outputs[0],m2.inputs[2]); k.l(m2.outputs[0],k.out.inputs[0])
    return k.m
def hair_material(name,dark=(.016,.0085,.005),grey=(.42,.405,.385),amount=1.):
    k=N(name); k.t.nodes.remove(k.b); h=k.n('BsdfHairPrincipled',model='CHIANG',parametrization='COLOR'); age=k.val(0,'AGE')
    hi=k.n('HairInfo'); r=hi.outputs['Random']
    # each strand turns grey at its own age: same strands, same hairline identity
    g=k.math('MULTIPLY',k.math('SUBTRACT',k.math('MULTIPLY',k.math('POWER',age,1.4),.74*amount),k.math('MULTIPLY',r,1.)),7,clamp=True)
    k.l(k.mix(g,dark,grey),h.inputs['Color']); h.inputs['Roughness'].default_value=.32; h.inputs['Radial Roughness'].default_value=.38; h.inputs['Random Roughness'].default_value=.3; k.l(h.outputs[0],k.out.inputs[0]); return k.m
def eye_material():
    k=N('CK_Eye'); b=k.b; tc=k.n('TexCoord'); nz=k.n('VectorMath',operation='NORMALIZE'); k.l(tc.outputs['Object'],nz.inputs[0])
    s=k.n('SeparateXYZ'); k.l(nz.outputs[0],s.inputs[0]); r=k.math('ARCCOSINE',k.math('MULTIPLY',s.outputs[1],-1))
    ang=k.math('ARCTAN2',s.outputs[0],s.outputs[2]); c=k.n('CombineXYZ'); k.l(k.math('MULTIPLY',ang,7),c.inputs[0]); k.l(k.math('MULTIPLY',r,6),c.inputs[1])
    fi=k.n('TexNoise'); fi.inputs['Scale'].default_value=2.4; fi.inputs['Detail'].default_value=8; k.l(c.outputs[0],fi.inputs['Vector'])
    iris=k.mix(fi.outputs[0],(.022,.012,.007),(.15,.082,.04)); R=.405
    step=lambda e,w:k.math('DIVIDE',k.math('SUBTRACT',r,e-w/2),w,clamp=True)
    iris=k.mix(k.math('MULTIPLY',step(R-.035,.07),.9),iris,(.015,.009,.007)); iris=k.mix(step(.135,.018),(.002,.002,.002),iris)
    vn=k.n('TexNoise'); vn.inputs['Scale'].default_value=260; vn.inputs['Detail'].default_value=5; k.l(tc.outputs['Object'],vn.inputs['Vector'])
    scl=k.mix(step(.95,.9),(.56,.525,.49),(.46,.25,.21)); scl=k.mix(k.math('MULTIPLY',vn.outputs[0],.12),scl,(.6,.2,.16))
    k.l(k.mix(step(R,.035),iris,scl),b.inputs['Base Color']); b.inputs['Roughness'].default_value=.25; b.inputs['Coat Weight'].default_value=1; b.inputs['Coat Roughness'].default_value=.015; b.inputs['Coat IOR'].default_value=1.376
    b.inputs['Subsurface Weight'].default_value=.15; b.inputs['Subsurface Scale'].default_value=.001; return k.m
def simple(name,col,rough=.5,sss=0,scale=.001,coat=0,**kw):
    k=N(name); b=k.b; b.inputs['Base Color'].default_value=(*col,1); b.inputs['Roughness'].default_value=rough; b.inputs['Subsurface Weight'].default_value=sss; b.inputs['Subsurface Scale'].default_value=scale; b.inputs['Coat Weight'].default_value=coat; b.inputs['Coat Roughness'].default_value=.12
    for a,v in kw.items(): b.inputs[a].default_value=v
    return k
def enamel():
    k=simple('CK_Enamel',(.80,.74,.62),.24,.55,.0011,.35); k.b.inputs['Subsurface Radius'].default_value=(1,.8,.55); age=k.val(0,'AGE'); tc=k.n('TexCoord')
    n=k.n('TexNoise'); n.inputs['Scale'].default_value=320; n.inputs['Detail'].default_value=4; k.l(tc.outputs['Object'],n.inputs['Vector'])
    k.l(k.mix(age,k.mix(n.outputs[0],(.80,.75,.64),(.88,.85,.77)),k.mix(n.outputs[0],(.80,.72,.58),(.88,.82,.70))),k.b.inputs['Base Color'])
    bp=k.n('Bump'); bp.inputs['Strength'].default_value=.12; bp.inputs['Distance'].default_value=.0001; k.l(n.outputs[0],bp.inputs['Height']); k.l(bp.outputs[0],k.b.inputs['Normal']); return k.m
def cloth():
    k=simple('CK_Knit',(.028,.034,.046),.85); k.b.inputs['Sheen Weight'].default_value=.45; k.b.inputs['Sheen Roughness'].default_value=.4; tc=k.n('TexCoord')
    wv=k.n('TexWave',bands_direction='X'); wv.inputs['Scale'].default_value=130; wv.inputs['Distortion'].default_value=1.2; k.l(tc.outputs['Object'],wv.inputs['Vector'])
    bp=k.n('Bump'); bp.inputs['Strength'].default_value=.6; bp.inputs['Distance'].default_value=.0008; k.l(wv.outputs[0],bp.inputs['Height']); k.l(bp.outputs[0],k.b.inputs['Normal']); return k.m
def curves(name,P,rad,mat):
    """P (n,k,3), rad (n,k)"""
    h=bpy.data.hair_curves.new(name); n,k=P.shape[:2]; h.add_curves([k]*n); ob=bpy.data.objects.new(name,h); bpy.context.scene.collection.objects.link(ob); h.materials.append(mat)
    h.attributes['position'].data.foreach_set('vector',P.astype('f4').ravel()); r=h.attributes.get('radius') or h.attributes.new('radius','FLOAT','POINT'); r.data.foreach_set('value',rad.astype('f4').ravel()); return ob
class Groom:
    """strands rooted on base-mesh faces, following every morph"""
    def __init__(s,name,tri,bary,offs,rad,mat): s.tri,s.b,s.o,s.r=tri,bary,offs,rad; s.ob=curves(name,np.zeros(offs.shape),rad,mat)
    def frame(s,V):
        A,B,C=[V[s.tri[:,i]] for i in range(3)]; p=A*s.b[:,:1]+B*s.b[:,1:2]+C*s.b[:,2:]; n=np.cross(B-A,C-A); return p,n/np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-12)
    def update(s,V,scale=None):
        p,_=s.frame(V); P=p[:,None]+s.o; d=s.ob.data; d.attributes['position'].data.foreach_set('vector',P.astype('f4').ravel())
        if scale is not None: d.attributes['radius'].data.foreach_set('value',(s.r*scale[:,None]).astype('f4').ravel())
        d.update_tag()
def sample(V,tris,n,rng,dens=None):
    A,B,C=[V[tris[:,i]] for i in range(3)]; ar=np.linalg.norm(np.cross(B-A,C-A),axis=1); 
    if dens is not None: ar=ar*dens((A+B+C)/3)
    i=rng.choice(len(tris),n,p=ar/ar.sum()); r=rng.random((n,2)); r=np.where(r.sum(1,keepdims=True)>1,1-r,r); b=np.c_[1-r.sum(1),r]; return tris[i],b
class Person:
    def __init__(s,hair_n=48000,subdiv=2):
        rng=np.random.default_rng(3); V=AG[20]; s.V0=V
        isb=np.zeros(NV,bool); isb[Z['g_body']]=1
        fb=[f[f>=0] for f in F if isb[f[f>=0]].all() and V[f[f>=0]][:,2].max()>.30 and abs(V[f[f>=0]][:,0]).max()<.33]
        used=np.unique(np.concatenate(fb)); re=-np.ones(NV,int); re[used]=np.arange(len(used)); s.used=used
        s.skin=skin_material(); s.ob=mesh('CK_Patient',V[used],[re[f] for f in fb],s.skin); me=s.ob.data
        # vertex normals of basis
        me.update(); nr=np.empty(len(used)*3); me.vertices.foreach_get('normal',nr); nr=nr.reshape(-1,3); s.nr=nr
        def fa(nm,a): x=me.attributes.new(nm,'FLOAT','POINT'); x.data.foreach_set('value',a.astype('f4'))
        x=me.attributes.new('rest','FLOAT_VECTOR','POINT'); x.data.foreach_set('vector',V[used].astype('f4').ravel())
        fa('front',ss(-nr[:,1],-.05,.45)*ss(V[used][:,2],.695,.71)); lp=np.zeros(NV); lp[Z['g_lips']]=1; fa('lips',lp[used])
        L=V[Z['g_lips']]; lc=L.mean(0); lab=np.arange(NV); ok=lp<.5
        ed=np.array([(f[i],f[(i+1)%len(f)]) for f in fb for i in range(len(f))]); ed=ed[ok[ed].all(1)]
        for _ in range(400):
            m=np.minimum(lab[ed[:,0]],lab[ed[:,1]]); old=lab.copy(); np.minimum.at(lab,ed[:,0],m); np.minimum.at(lab,ed[:,1],m)
            if (old==lab).all(): break
        fore=used[np.argmax(V[used][:,2])]; cav=ok&(lab!=lab[fore])&(np.linalg.norm(V-lc,axis=1)<.09); ins=cav[used]; print('cavity verts',ins.sum())
        fa('inner',ins*1.); sock=np.zeros(len(used),bool)
        for g in 'lr': P_=V[Z[f'g_helper-{g}-eye']]; ce=(P_.max(0)+P_.min(0))/2; sock|=(np.linalg.norm(V[used]-ce,axis=1)<.0205)&(V[used][:,1]>ce[1]-.0095)
        fa('hide',(ins|sock)*1.)
        m=s.ob.modifiers.new('s','SUBSURF'); m.levels=0; m.render_levels=subdiv
        # shirt
        tris=np.array([(f[0],f[i],f[i+1]) for f in fb for i in range(1,len(f)-1)]); s.tris=tris; c=V[tris].mean(1)
        neck=lambda p:p[:,2]<.672-.16*np.clip(-(p[:,1]+.04),-.02,.10)-.0+.10*np.clip(np.abs(p[:,0])-.05,-.0,.0)
        VM=(AG[20]+AG[40]+AG[60])/3; fs=[f for f in fb if V[f][:,2].max()<.76]; us=np.unique(np.concatenate(fs)); r2=-np.ones(NV,int); r2[us]=np.arange(len(us))
        s.shirt=mesh('CK_Shirt',VM[us]+nr[re[us]]*.0075,[r2[f] for f in fs],cloth()); import bmesh; bm=bmesh.new(); bm.from_mesh(s.shirt.data)
        bmesh.ops.bisect_plane(bm,geom=bm.verts[:]+bm.edges[:]+bm.faces[:],plane_co=(0,-.03,.7075),plane_no=(0,-.30,1),clear_outer=True); 
        for v in bm.verts:   # relax garment so anatomy does not print through
            pass
        for _ in range(3): bmesh.ops.smooth_vert(bm,verts=[v for v in bm.verts if not v.is_boundary],factor=.5,use_axis_x=True,use_axis_y=True,use_axis_z=True)
        bm.to_mesh(s.shirt.data); bm.free()
        # ribbed collar follows the cut edge
        q=s.shirt.modifiers.new('s','SUBSURF'); q.levels=0; q.render_levels=2; sm=s.shirt.modifiers.new('so','SOLIDIFY'); sm.thickness=.0045; sm.offset=1
        # eyes
        s.eyes=[]; em=eye_material()
        for g in ('l','r'):
            P=V[Z[f'g_helper-{g}-eye']]; ce=(P.max(0)+P.min(0))/2; R=(P.max(0)-P.min(0)).max()/2
            bpy.ops.mesh.primitive_uv_sphere_add(segments=64,ring_count=48,radius=1,location=ce); o=bpy.context.object; o.scale=(R,R,R); o.data.materials.append(em); bpy.ops.object.shade_smooth(); s.eyes.append((o,ce,R))
        # teeth, gingiva
        s.enamel=enamel(); s.ging=simple('CK_Gingiva',(.56,.20,.17),.32,.8,.0018,.3).m; s.teeth={}
        ue=AN['v_tooth-11'][:,2].min(); yf=AN['v_tooth-11'][:,1].min(); s.toff=np.array([0,L[:,1].min()+.0112-yf*.001,lc[2]-.0036-ue*.001])
        for q in AN.files:
            if q.startswith('v_tooth') and q[-1]!='8' or q.startswith('v_ging'):
                o=mesh(q[2:],AN[q]*.001,AN['f_'+q[2:]],s.enamel if 'tooth' in q else s.ging); o.location=s.toff; s.teeth[q[2:]]=o
        s.dark=None
        # grooms ------------------------------------------------------------
        s.hm=hair_material('CK_Hair'); s.bm=hair_material('CK_Brow',(.022,.013,.009),(.30,.28,.26),.55); s.lm=hair_material('CK_Lash',(.01,.007,.006),(.02,.016,.014),.1); s.sm=hair_material('CK_Stubble',(.03,.018,.012),(.6,.58,.55),1.)
        def scalp(p):
            x,y,z=np.abs(p[:,0]),p[:,1],p[:,2]
            line=.916-.0*x-.010*ss(x,.028,.05)+.006*ss(x,.0,.03)     # frontal hairline with natural temples
            front=(z>line)*(y<-.075); temple=(y>=-.092-.0)*(y<-.045)*(z>.848+.0*x)*(z>.895-1.9*(y+.092)); side=(y>=-.045)*(z>.815-.9*np.clip(y+.045,0,.05))
            return np.clip(front+temple+side,0,1)*1.
        ears=np.zeros(NV,bool); ears[Z['g_ears']]=1; ht=tris[(c[:,2]>.76)&~ears[tris].any(1)]
        t,b=sample(V,ht,hair_n,rng,scalp); g=Groom.__new__(Groom); g.tri,g.b=t,b; p,n=g.frame(V)
        top=ss(p[:,2],.885,.93); ln=(.0095+.005*rng.random(len(p)))*(1-top)+top*(.024+.013*rng.random(len(p))); K=9
        # clumped, side-swept direction field
        cl=rng.integers(0,len(p),1500); from_=p[cl]; import mathutils.kdtree as kd; kt=kd.KDTree(len(cl)); [kt.insert(q,i) for i,q in enumerate(from_)]; kt.balance(); ci=np.array([kt.find(q)[1] for q in p]); cr=rng.normal(0,1,(len(cl),3))[ci]
        comb=np.zeros_like(p); comb[:,0]=.75*top; comb[:,1]=-.55*top+.25*(1-top); comb[:,2]=-.9*(1-top)+.22*top*(p[:,1]<-.06)
        comb+=cr*.24+rng.normal(0,.13,p.shape); comb-=n*np.sum(comb*n,1,keepdims=True)*1.0
        u=np.linspace(0,1,K)[None,:,None]; lift=(.30+.38*top)[:,None,None]
        o=n[:,None]*u*lift*(1-.45*u)+comb[:,None]*u*(.35+.75*u); o=o/np.linalg.norm(o[:,-1],axis=1)[:,None,None]*ln[:,None,None]; o+=cr[:,None]*u**2*.0012
        rad=np.repeat(6.0e-5*(1-.6*u[...,0]**2),len(p),0); s.hair=Groom('Hair',t,b,o-n[:,None]*.0006,rad,s.hm)
        # recession: each strand has an "exit age"; mostly at temples and frontal line, moderate at 60
        x=np.abs(p[:,0]); edge=ss(.945-p[:,2],0,.03)*(p[:,1]<-.05)*(p[:,2]>.885); loss=np.clip(.10+.80*edge*(.25+.75*ss(x,.012,.04)),0,.93); w=rng.random(len(p)); s.rec=np.where(w<loss,.30+.68*w/loss,9.)
        # brows
        def brow(p):
            x=np.abs(p[:,0]); zc=.8535+.0042*np.sin(np.clip((x-.012)/.040,0,1)*np.pi*.72)-.004*ss(x,.042,.054); w=.0042*(1-.55*ss(x,.03,.054))
            return np.exp(-((p[:,2]-zc)/w)**4)*ss(x,.0095,.015)*(1-ss(x,.050,.056))*(p[:,1]<-.09)
        ff=tris[(c[:,1]<-.08)&(c[:,2]>.835)&(c[:,2]<.875)]; t,b=s.reject(V,ff,brow,1500,rng); g.tri,g.b=t,b; p,n=g.frame(V); sg=np.sign(p[:,:1]); xx=np.abs(p[:,0])
        dr=np.c_[sg[:,0]*(.25+1.1*ss(xx,.012,.03)),0*xx,1.0-1.35*ss(xx,.012,.045)]+rng.normal(0,.16,p.shape); dr-=n*np.sum(dr*n,1,keepdims=True); dr/=np.linalg.norm(dr,axis=1,keepdims=True); u=np.linspace(0,1,6)[None,:,None]; l=rng.uniform(.0055,.0095,len(p))[:,None,None]
        s.brow=Groom('Brow',t,b,(dr[:,None]*u+n[:,None]*(.30*u-.22*u*u))*l,np.repeat(5.5e-5*(1-.7*u[...,0]),len(p),0),s.bm)
        # stubble
        def st(p): 
            x=np.abs(p[:,0]); z=p[:,2]
            return (np.clip(1.15*np.exp(-((x/.05)**2+((z-.744)/.018)**2))+.95*np.exp(-((x/.024)**2+((z-.785)/.0055)**2))+.8*np.exp(-(((x-.045)/.016)**2+((z-.760)/.026)**2))-1.6*np.exp(-((x/.0265)**4+((z-.768)/.0085)**4)),0,1))*(p[:,1]<-.045)
        lpv=np.zeros(NV,bool); lpv[Z['g_lips']]=1; ff=tris[(c[:,2]<.81)&(c[:,2]>.71)&(c[:,1]<-.04)&~lpv[tris].any(1)&~ins_tri(re,ins,tris)]
        t,b=s.reject(V,ff,st,9000,rng); g.tri,g.b=t,b; p,n=g.frame(V); dr=n*.55+np.array([0,-.0,-.7])+rng.normal(0,.25,p.shape); dr/=np.linalg.norm(dr,axis=1,keepdims=True); u=np.linspace(0,1,3)[None,:,None]
        s.stub=Groom('Stubble',t,b,dr[:,None]*u*rng.uniform(.0004,.0011,len(p))[:,None,None],np.repeat(3.2e-5*(1-.3*u[...,0]),len(p),0),s.sm)
        # lashes from MPFB2 lash helper strips (root = nearest lid vertex)
        s.lash=None; s.lashes(V,rng)
        s.pose(20,0)
    def enclosed(s,V,used):  # vertices behind the lip surface when looking from the front
        L=V[Z['g_lips']]; return np.array([v[1]>-.146 for v in V[used]])
    def reject(s,V,tr,dens,n,rng):
        T,B=[],[]; k=0
        while k<n:
            t,b=sample(V,tr,n*4,rng); p=np.einsum('ijk,ij->ik',V[t],b); m=rng.random(len(p))<dens(p); T.append(t[m]); B.append(b[m]); k+=m.sum()
        return np.concatenate(T)[:n],np.concatenate(B)[:n]
    def lashes(s,V,rng):
        S=[]
        for g,up,n in (('l',1,95),('r',1,95),('l',0,55),('r',0,55)):
            I=Z[f'g_helper-{g}-eyelashes-{2 if up else 1}']; P=V[I]; ce=[e for e in s.eyes][0 if g=='l' else 1][1]
            # inner edge = points nearest the eyeball
            d=np.linalg.norm(P-ce,axis=1); 
            for x in np.linspace(P[:,0].min()+.0015,P[:,0].max()-.001,n):
                near=np.argsort(np.abs(P[:,0]-x))[:8]; r=near[np.argmin(d[near])]; S.append((I[r],x-P[r,0],up,x-ce[0]))
        s.li=np.array([a[0] for a in S]); dx=np.array([a[1] for a in S]); up=np.array([a[2] for a in S]); rx=np.array([a[3] for a in S])
        u=np.linspace(0,1,7)[None,:]; l=np.where(up,.0078,.0045)*rng.uniform(.75,1.1,len(S)); o=np.zeros((len(S),7,3)); o[...,0]=dx[:,None]+u*(rx/.016*.45)[:,None]*l[:,None]+rng.normal(0,.0005,(len(S),1))*u; o[...,1]=-u*l[:,None]*.85
        o[...,2]=np.where(up[:,None],-.12*u+.75*u**2,-.35*u-.1*u**2)*l[:,None]; s.lo=o; s.lash=curves('Lashes',o,np.repeat(4.2e-5*(1-.8*u),len(S),0),s.lm)
    def pose(s,age,smile,blink=0,gaze=(0,0),jaw=None,crowd=0):
        V=agecoords(age)+OPEN*(.27-.05*(np.clip(age,20,60)-20)/40)+BROWS*(.35+.65*(np.clip(age,20,60)-20)/40)+(SMILE+SMILE_AGE*(np.clip(age,20,60)-20)/40)*smile+BLINK*blink; s.V=V; me=s.ob.data; me.vertices.foreach_set('co',V[s.used].astype('f4').ravel()); me.update()
        a=(np.clip(age,20,60)-20)/40
        for m in (s.skin,s.hm,s.bm,s.lm,s.sm,s.enamel): m.node_tree.nodes['AGE'].outputs[0].default_value=a
        s.hair.update(V,1-ss(a-s.rec,-.04,.02)*.999); s.brow.update(V); s.stub.update(V)
        P=V[s.li][:,None]+s.lo; s.lash.data.attributes['position'].data.foreach_set('vector',P.astype('f4').ravel()); s.lash.data.update_tag()
        jw=.0026*smile if jaw is None else jaw
        for k,o in s.teeth.items():
            low=k[-2] in '34' if 'tooth' in k else k.endswith('lower'); o.location=s.toff+np.array([0,0,-jw if low else 0]); 
        dy=V[Z['g_lips']][:,1].min()-s.V0[Z['g_lips']][:,1].min()+.0012*(a if smile<9 else 0)
        for o in s.teeth.values(): o.location.y+=dy
        s.crowd(crowd)
        for o,c,R in s.eyes: o.rotation_euler=(gaze[1],0,gaze[0])
CROWD={31:(-6.1,.32,-.10),41:(10.0,-.65,0),32:(5.0,-.35,0),42:(-8.19,.41,.13),33:(1.0,0,-.05),43:(-1.0,0,.05)}   # deg about long axis, mm labio(-)/lingual, mm mesial drift (x)
def _crowd(s,t):
    for f,(deg,lab,dx) in CROWD.items():
        o=s.teeth.get(f'tooth-{f}'); 
        if o is None: continue
        v=AN[f'v_tooth-{f}']*.001; c=v.mean(0); ax=np.linalg.svd(v-c,full_matrices=False)[2][0]; ax*=np.sign(ax[2]); R=mathutils.Matrix.Rotation(np.radians(deg*t),3,mathutils.Vector(ax)); c=mathutils.Vector(c)
        o.rotation_mode='QUATERNION'; o.rotation_quaternion=R.to_quaternion(); o.location=mathutils.Vector(o.location)+(c-R@c)+mathutils.Vector((dx*t*.001,lab*t*.001,0))
Person.crowd=_crowd
def ins_tri(re,ins,tris): return ins[re[tris]].all(1)
def area(loc,tgt,e,size,col=(1,1,1),sy=None):
    d=bpy.data.lights.new('A','AREA'); d.energy=e; d.size=size; d.color=col
    if sy: d.shape='RECTANGLE'; d.size_y=sy
    o=bpy.data.objects.new('A',d); o.location=loc; bpy.context.scene.collection.objects.link(o); o.rotation_euler=(mathutils.Vector(tgt)-mathutils.Vector(loc)).to_track_quat('-Z','Y').to_euler(); return o
def camera(loc,tgt,lens,f=None,focus=None):
    c=bpy.data.cameras.new('C'); o=bpy.data.objects.new('C',c); bpy.context.scene.collection.objects.link(o); bpy.context.scene.camera=o; c.sensor_fit='VERTICAL'; c.sensor_height=36; c.clip_start=.005; aim(o,loc,tgt,lens,f,focus); return o
def aim(o,loc,tgt,lens,f=None,focus=None):
    o.location=loc; o.rotation_euler=(mathutils.Vector(tgt)-mathutils.Vector(loc)).to_track_quat('-Z','Y').to_euler(); o.data.lens=lens
    if f: o.data.dof.use_dof=True; o.data.dof.aperture_fstop=f; o.data.dof.focus_distance=focus or (mathutils.Vector(tgt)-mathutils.Vector(loc)).length
def reset(w,h,spp):
    bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene; r=sc.render; r.engine='CYCLES'; c=sc.cycles; c.samples=spp; c.use_denoising=True; c.denoiser='OPENIMAGEDENOISE'; c.adaptive_threshold=.03; c.max_bounces=6; c.transparent_max_bounces=16; c.caustics_reflective=False; c.caustics_refractive=False
    r.resolution_x=w; r.resolution_y=h; r.use_persistent_data=True; sc.view_settings.view_transform='AgX'; sc.view_settings.look='AgX - Medium High Contrast'; sc.world=bpy.data.worlds.new('w'); sc.world.use_nodes=True; sc.world.node_tree.nodes['Background'].inputs[0].default_value=(.012,.014,.02,1); return sc
