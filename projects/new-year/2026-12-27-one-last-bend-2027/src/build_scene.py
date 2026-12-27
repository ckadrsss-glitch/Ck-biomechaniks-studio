"""Builds the complete editable Blender 4.2 scene (all motion baked to keyframes) -> CK_NEW_YEAR_2027.blend
Run: .venv-blender/bin/python build_scene.py"""
import math, random, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
import bpy
import numpy as np
from mathutils import Matrix
from params import *
import digits as D

ROOT = Path(__file__).resolve().parents[1]; S = .1          # 1 mm = 0.1 BU
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene; sc.render.fps = FPS; sc.frame_start = 0; sc.frame_end = NF - 1
sc.unit_settings.system = 'METRIC'
col = lambda h: tuple(((int(h[i:i + 2], 16) / 255 + .055) / 1.055) ** 2.4 for i in (1, 3, 5)) + (1,)


def steel(name, base, rough, brush):
    m = bpy.data.materials.new(name); m.use_nodes = True; n = m.node_tree.nodes; l = m.node_tree.links
    b = n['Principled BSDF']; b.inputs['Base Color'].default_value = base; b.inputs['Metallic'].default_value = 1
    if brush:      # hand-polished steel: faint roughness variation, no visible texture
        tc = n.new('ShaderNodeTexCoord'); mp = n.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (.6, 6, 6)
        no = n.new('ShaderNodeTexNoise'); no.inputs['Scale'].default_value = 4; no.inputs['Detail'].default_value = 6
        mr = n.new('ShaderNodeMapRange'); mr.inputs['To Min'].default_value = rough * .75; mr.inputs['To Max'].default_value = rough * 1.35
        l.new(tc.outputs['Object'], mp.inputs[0]); l.new(mp.outputs[0], no.inputs['Vector']); l.new(no.outputs['Fac'], mr.inputs[0]); l.new(mr.outputs[0], b.inputs['Roughness'])
    else: b.inputs['Roughness'].default_value = rough
    return m


def emit(name, c, e):
    m = bpy.data.materials.new(name); m.use_nodes = True; n = m.node_tree.nodes; n.clear()
    o = n.new('ShaderNodeOutputMaterial'); s = n.new('ShaderNodeEmission'); s.inputs[0].default_value = c; s.inputs[1].default_value = e
    m.node_tree.links.new(s.outputs[0], o.inputs[0]); return m


M_TOOL = steel('Polished stainless steel', (.74, .76, .79, 1), .15, True)
M_WIRE = steel('SS wire 0.020 in', (.86, .87, .89, 1), .13, False)


def link(o, c='Scene'):
    k = bpy.data.collections.get(c) or bpy.data.collections.new(c)
    if k.name not in sc.collection.children: sc.collection.children.link(k)
    k.objects.link(o); return o


def jaw(kind):
    me = bpy.data.meshes.get(kind)
    if not me:
        z = np.load(ROOT / 'model' / f'plier139_{kind}.npz'); v, f, nn = z['v'] * S, z['f'], z['n']
        me = bpy.data.meshes.new(kind); me.vertices.add(len(v)); me.vertices.foreach_set('co', v.ravel())
        me.loops.add(f.size); me.loops.foreach_set('vertex_index', f.ravel()); me.polygons.add(len(f))
        me.polygons.foreach_set('loop_start', np.arange(0, f.size, 3)); me.polygons.foreach_set('loop_total', np.full(len(f), 3))
        me.update(calc_edges=True); me.polygons.foreach_set('use_smooth', np.ones(len(f), bool))
        me.normals_split_custom_set_from_vertices([tuple(x) for x in nn.tolist()]); me.materials.append(M_TOOL)
    return me


def bake(o, mats):
    """Dense linear keys: the file replays exactly the solved kinematics, without scripts or drivers."""
    o.rotation_mode = 'QUATERNION'; prev = None; L, Q = [], []
    for M in mats:
        q = Matrix(M).to_quaternion()
        if prev and prev.dot(q) < 0: q.negate()
        prev = q; L.append(np.array(M)[:3, 3] * S); Q.append(q)
    curve(o, 'location', np.array(L)); curve(o, 'rotation_quaternion', np.array(Q))


def curve(idb, path, A):
    A = np.asarray(A, float); A = A[:, None] if A.ndim == 1 else A
    if not idb.animation_data: idb.animation_data_create()
    if not idb.animation_data.action: idb.animation_data.action = bpy.data.actions.new(idb.name)
    for i in range(A.shape[1]):
        fc = idb.animation_data.action.fcurves.new(path, index=i); a = A[:, i]
        F = np.arange(len(a)) if np.ptp(a) > 1e-9 else np.array([0]); a = a[F]
        fc.keyframe_points.add(len(F)); fc.keyframe_points.foreach_set('co', np.column_stack([F, a]).ravel())
        fc.keyframe_points.foreach_set('interpolation', np.ones(len(F), int)); fc.update()


ts = np.arange(NF) / FPS
for nm, fn in (('A', plier_A), ('B', plier_B)):
    ms = [fn(t) for t in ts]
    for k, kind in enumerate(('cone', 'pyramid')):
        o = link(bpy.data.objects.new(f'Plier139_{nm}_{kind}', jaw(kind)), f'Plier {nm}'); bake(o, [m[k] for m in ms])


def tube_obj(name, V, rings):
    me = bpy.data.meshes.new(name); me.from_pydata((V * S).tolist(), [], D.tube_faces(rings).tolist()); me.materials.append(M_WIRE)
    me.polygons.foreach_set('use_smooth', np.ones(len(me.polygons), bool))
    sh = np.zeros(len(me.edges), bool)      # sharp chamfer rings at both ends
    vid = np.zeros(len(me.edges) * 2, int); me.edges.foreach_get('vertices', vid); r = (vid.reshape(-1, 2) // 40)
    sh = (r[:, 0] == r[:, 1]) & np.isin(r[:, 0], [1, 2, rings - 2, rings - 3]); me.edges.foreach_set('use_edge_sharp', sh)
    return link(bpy.data.objects.new(name, me), 'Wire 2027')


for i, (name, fn) in enumerate((('2', D.two), ('0', D.zero), ('2b', D.two))):
    p = D.resample(fn()); V = D.tube(p, D.angles(p)); o = tube_obj(f'Digit_{name}', V, len(p) + 4)
    o.location = np.array([x0(i), -H / 2, 0]) * S

# the 7: one mesh, absolute shape keys = exact bend states (constant section, constant length)
s = np.r_[np.linspace(-BAR, 0, 24)[:-1], np.linspace(0, BEND_R * THETA_OVER, 110)[:-1], np.linspace(BEND_R * THETA_OVER, TAIL, 50)]
states = [(th, BEND_R * th) for th in np.linspace(0, THETA_OVER, 58)] + [(th, BEND_R * THETA_OVER) for th in np.linspace(THETA_OVER, THETA_END, 5)[1:]]


def seven(th, arc):
    p, a = _c(th, s, arc); return D.tube(p, -a)


from params import _centreline as _c
o7 = tube_obj('Digit_7', seven(*states[0]), len(s) + 4)
for k, st in enumerate(states):
    kb = o7.shape_key_add(name=f'bend_{math.degrees(st[0]):05.1f}', from_mix=False); kb.data.foreach_set('co', (seven(*st) * S).ravel()); kb.interpolation = 'KEY_LINEAR'
sk = o7.data.shape_keys; sk.use_relative = False; fr = np.array([kb.frame for kb in sk.key_blocks])
th = np.array([wire_state(t)[0] for t in ts]); load = ts <= T['bend1']; idx = np.where(load, th / THETA_OVER * 57, 57 + (THETA_OVER - th) / (THETA_OVER - THETA_END) * 4)
curve(sk, 'eval_time', np.interp(idx, np.arange(len(fr)), fr))
curve(o7, 'location', np.array([(BEND_POINT + slide(t)) * S for t in ts]))

# ---- light: black void, cool strips (watch-commercial), warm accent only in the finale -----------------------
rig = link(bpy.data.objects.new('LightRig', None), 'Light'); curve(rig, 'location', np.array([[camera(t)[1][0] * S, 0, 0] for t in ts]))


def area(name, pos, tgt, size, power, c, parent=True):
    L = bpy.data.lights.new(name, 'AREA'); L.shape = 'RECTANGLE'; L.size, L.size_y = size[0] * S, size[1] * S; L.energy = power; L.color = c[:3]
    # softbox with a bright core and soft edges: metal shows gradients instead of flat white planes
    L.use_nodes = True; n = L.node_tree.nodes; l = L.node_tree.links; e = n['Emission']; ge = n.new('ShaderNodeNewGeometry'); sp = n.new('ShaderNodeSeparateXYZ'); l.new(ge.outputs['Parametric'], sp.inputs[0])
    def mt(op, a, b):
        q = n.new('ShaderNodeMath'); q.operation = op
        for i, v in enumerate((a, b)):
            if isinstance(v, (int, float)): q.inputs[i].default_value = v
            else: l.new(v, q.inputs[i])
        return q.outputs[0]
    f = None
    for ax in ('X', 'Y'):
        c1 = mt('MULTIPLY', mt('MULTIPLY', sp.outputs[ax], mt('SUBTRACT', 1.0, sp.outputs[ax])), 4.0); f = c1 if f is None else mt('MULTIPLY', f, c1)
    l.new(mt('ADD', mt('MULTIPLY', mt('POWER', f, 1.3), 2.3), .02), e.inputs['Strength'])
    o = link(bpy.data.objects.new(name, L), 'Light'); o.location = np.array(pos, float) * S; o.visible_camera = False
    from mathutils import Vector
    o.rotation_euler = (Vector(tgt) - Vector(pos)).to_track_quat('-Z', 'Y').to_euler()
    if parent: o.parent = rig
    return o


COOL, ICE, WARM = col('#e6f0ff'), col('#a9ccff'), col('#ffc070')
area('Key strip', (-62, 62, 58), (0, 0, -5), (14, 130), 620, COOL)
area('Top softbox', (10, 105, -20), (0, 0, -10), (90, 26), 520, COOL)
area('Rim right', (88, 22, -62), (0, 0, -8), (12, 130), 760, ICE)
area('Rim left', (-84, -14, -58), (0, 0, -8), (10, 130), 560, ICE)
area('Under strip', (20, -84, 30), (0, 0, -8), (110, 8), 170, ICE)
area('Front card', (46, 40, 150), (0, 0, 0), (80, 80), 440, COOL)
area('Front strip', (-30, 10, 130), (0, 0, 0), (16, 120), 420, COOL)
w = area('Warm accent', (70, -40, 60), (0, 0, 0), (16, 110), 0, WARM); curve(w.data, 'energy', np.array([520 * ease((t - 8.8) / 1.8) for t in ts]))
r = area('Rest light', (-60, 60, -140), (10, -55, -190), (12, 120), 0, COOL, False); curve(r.data, 'energy', np.array([520 * ease((t - 7.5) / 2) for t in ts]))
# glint: a narrow collimated strip travels over the digits; the general light breathes down while it passes
GL0, GL1 = 10.2, 12.1
dip = np.array([1 - .5 * ease((t - 9.6) / .7) * (1 - ease((t - 11.8) / 1.0)) for t in ts])
for o in list(bpy.data.collections['Light'].objects):
    if o.type == 'LIGHT' and o.name not in ('Warm accent', 'Rest light'): curve(o.data, 'energy', o.data.energy * dip)
g = area('Glint sweep', (0, 1, 62), (0, 1, 0), (9, 46), 0, col('#ffdfae'), False); g.data.spread = math.radians(16)
curve(g, 'location', np.array([[(-34 + 68 * min(1, max(0, (t - GL0) / (GL1 - GL0)))) * S, 1 * S, 62 * S] for t in ts]))
curve(g.data, 'energy', np.array([float(GL0 < t < GL1) * 260 for t in ts]))

W_ = bpy.data.worlds.new('Black void'); sc.world = W_; W_.use_nodes = True; n = W_.node_tree.nodes; l = W_.node_tree.links; bg = n['Background']
bg.inputs[0].default_value = (.35, .5, .8, 1); lp = n.new('ShaderNodeLightPath'); mu = n.new('ShaderNodeMath'); mu.operation = 'MULTIPLY'; mu.inputs[1].default_value = .022
l.new(lp.outputs['Is Glossy Ray'], mu.inputs[0]); l.new(mu.outputs[0], bg.inputs[1])       # camera rays: pure black

# ---- New Year layer -------------------------------------------------------------------------------------------
import festive as X
rnd = random.Random(2027)
M_GOLD = steel('Satin gold', (1.0, .66, .26, 1), .33, False)
M_STAR = steel('Gold wire star', (.95, .62, .24, 1), .16, False)
bs = M_STAR.node_tree.nodes['Principled BSDF']; bs.inputs['Emission Color'].default_value = col('#ffb347')
STAR_T = 11.25
curve(M_STAR.node_tree, 'nodes["Principled BSDF"].inputs["Emission Strength"].default_value', np.array([1.5 * ease((t - STAR_T) / .5) - .7 * ease((t - STAR_T - .5) / 1.2) for t in ts]))
M_SNOW = emit('Snow crystal', col('#e6efff'), 1.5); M_BOKEH = [emit(f'Garland bokeh {i}', col(c), e) for i, (c, e) in enumerate((('#ffd6a0', 6.5), ('#ffcf94', 4.2), ('#ffe2bd', 2.6)))]; MG = emit('Gold dust', col('#ffb04a'), 14.0)


def mesh_obj(name, V, F, mat, c='New Year', smooth=True):
    me = bpy.data.meshes.new(name); me.from_pydata((np.asarray(V) * S).tolist(), [], [list(f) for f in F]); me.materials.append(mat)
    me.polygons.foreach_set('use_smooth', np.full(len(me.polygons), smooth)); return link(bpy.data.objects.new(name, me), c)


def ball(name, seg):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=seg // 2, radius=1); b = bpy.context.object; me = b.data; me.name = name
    bpy.data.objects.remove(b); me.polygons.foreach_set('use_smooth', np.ones(len(me.polygons), bool)); return me


mesh_obj('Tree_wire', *X.sweep(X.tree()), M_WIRE); mesh_obj('Star_wire', *X.sweep(X.star(), r=.2), M_STAR)
B1 = ball('bead', 40); B1.materials.append(M_GOLD)
for i, p in enumerate(X.hung(X.BEADS, X.BEAD_R, -1)):
    o = link(bpy.data.objects.new(f'Bead_{i:02d}', B1), 'New Year'); o.location = p * S; o.scale = [X.BEAD_R * S] * 3
for i, (k, p) in enumerate(zip(X.LAMPS, X.hung(X.LAMPS, X.LAMP_R, 1))):      # fairy lights: switched on from the bottom to the star
    B2 = ball(f'lamp{i:02d}', 12); m = emit(f'Lamp {i:02d}', col('#ffc26b'), 0); B2.materials.append(m); t0 = 9.35 + 1.75 * k; ph = rnd.uniform(0, 6.28)
    curve(m.node_tree, 'nodes["Emission"].inputs[1].default_value', np.array([.06 + 13 * ease((t - t0) / .35) * (.82 + .18 * math.sin(2.4 * t + ph)) for t in ts]))
    o = link(bpy.data.objects.new(f'Lamp_{i:02d}', B2), 'New Year'); o.location = p * S; o.scale = [X.LAMP_R * S] * 3


def ghost(o): o.visible_glossy = False; o.visible_diffuse = False; o.visible_shadow = False


cv, cf = X.crystal(); CM = None


def flake(i, p0, v, rad):
    global CM
    if CM is None: o = mesh_obj('Snow_000', cv / S, cf, M_SNOW, 'Snow', False); CM = o.data
    else: o = link(bpy.data.objects.new(f'Snow_{i:03d}', CM), 'Snow')
    o.scale = [rad * S] * 3; ph = rnd.uniform(0, 6.28); w = [rnd.uniform(-.9, .9) for _ in range(3)]; e0 = [rnd.uniform(-.8, .8), rnd.uniform(-.8, .8), rnd.uniform(0, 6)]
    curve(o, 'location', np.array([[(p0[0] + .5 * math.sin(.8 * t + ph)) * S, (p0[1] - v * t) * S, p0[2] * S] for t in ts]))
    curve(o, 'rotation_euler', np.array([[e0[0] + .5 * math.sin(w[0] * t + ph), e0[1] + .5 * math.sin(w[1] * t), e0[2] + w[2] * t] for t in ts])); ghost(o)


n = 0
bp = BEND_POINT + BENCH
for i in range(46):         # around the macro shot, never in the plane of the wire or inside the tools
    side = 1 if i % 4 == 0 else -1
    z = rnd.uniform(4, 15) if side > 0 else rnd.uniform(-48, -9); x = rnd.uniform(-16, 4) if side > 0 else rnd.uniform(9, 46)
    flake(n, bp + [x, rnd.uniform(-12, 26), z], rnd.uniform(1.6, 2.8), rnd.uniform(.16, .34)); n += 1
for i in range(96):         # the whole row
    z = rnd.uniform(16, 50) if i % 5 == 0 else rnd.uniform(-95, -12); f = (152 - z) / 152
    flake(n, [rnd.uniform(-23, 23) * f, (rnd.uniform(-36, 42) + 2.2 * 11) * f, z], rnd.uniform(1.7, 2.7) * f, rnd.uniform(.22, .46)); n += 1

BKS = []
for m in M_BOKEH: BKS.append(ball('bokeh', 16)); BKS[-1].materials.append(m)
for i in range(58):         # out-of-focus garland far behind: warm discs in the macro shot, small glow points in the finale
    o = link(bpy.data.objects.new(f'Bokeh_{i:02d}', BKS[i % 3]), 'Garland')
    if i < 30:
        a = math.radians(rnd.uniform(-66, -22)); d = rnd.uniform(170, 260); p = bp - d * np.array([math.sin(a), 0, math.cos(a)]) + [0, rnd.uniform(-1, .42) * d * .27 - d * .23, 0]
    else:
        z = rnd.uniform(-330, -250); f = (152 - z) / 152; x = y = 0          # frame coordinates: keep the digits, text and tree clean
        while -18.5 < y < 9.5 or (y >= 9.5 and abs(x) < 10): x, y = rnd.uniform(-21, 21), rnd.uniform(-33, 38)
        p = [x * f, 2.6 + (y - 2.6) * f, z]
    o.location = np.array(p) * S; o.scale = [rnd.uniform(.7, 1.3) * (1 if i < 30 else .8) * S] * 3; ghost(o)

DM = ball('dust', 12); DM.materials.append(MG)
for i in range(22):
    o = link(bpy.data.objects.new(f'Dust_{i:02d}', DM), 'Gold dust'); z = rnd.uniform(-40, -10); f = (152 - z) / 152; a = rnd.uniform(0, 6.28); q = rnd.uniform(9, 17)
    x, y = q * math.cos(a) * f, (20 + .75 * q * math.sin(a)) * f; ph = rnd.uniform(0, 6.28); vy = rnd.uniform(.4, 1.0); rad = rnd.uniform(.04, .08); t0 = rnd.uniform(9.4, 11.4)
    curve(o, 'location', np.array([[(x + .8 * math.sin(.5 * t + ph)) * S, (y + vy * (t - 11)) * S, z * S] for t in ts]))
    curve(o, 'scale', np.column_stack([np.maximum([rad * S * ease((t - t0) / 1.2) for t in ts], 1e-6)] * 3)); ghost(o)

# ---- camera ---------------------------------------------------------------------------------------------------
cd = bpy.data.cameras.new('Camera'); co = link(bpy.data.objects.new('Camera', cd), 'Camera'); sc.camera = co
cd.sensor_fit = 'HORIZONTAL'; cd.sensor_width = SENSOR_W; cd.lens = LENS; cd.clip_start = .05; cd.clip_end = 500; cd.dof.use_dof = True; cd.dof.aperture_blades = 0
Ms, fd = [], []
for t in ts:
    p, a, f = camera(t); z = (p - a) / np.linalg.norm(p - a); x = np.cross([0, 1, 0], z); x /= np.linalg.norm(x); y = np.cross(z, x)
    Ms.append(m4(np.column_stack([x, y, z]), p)); fd.append(float((p - f) @ z) * S)
bake(co, Ms); curve(cd, 'dof.focus_distance', fd)
curve(cd, 'dof.aperture_fstop', np.array([lerp(.42, 1.7, ease((t - 5.9) / 3.4)) for t in ts]))

r = sc.render; r.engine = 'CYCLES'; r.resolution_x, r.resolution_y = 1080, 1920; r.film_transparent = False
r.use_motion_blur = True; r.motion_blur_shutter = .4; r.image_settings.file_format = 'PNG'; r.image_settings.color_depth = '8'; r.image_settings.compression = 30
c = sc.cycles; c.device = 'CPU'; c.samples = 60; c.adaptive_min_samples = 20; c.denoising_prefilter = 'ACCURATE'; c.denoising_quality = 'HIGH'; c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'; c.adaptive_threshold = .015
c.max_bounces = 4; c.glossy_bounces = 4; c.diffuse_bounces = 1; c.transmission_bounces = 0; c.caustics_reflective = False; c.sample_clamp_indirect = 6; c.blur_glossy = .5
sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'; sc.view_settings.exposure = .15
for nm, t in (('OPEN', 0), ('CONTACT', 1.6), ('BEND', 3.4), ('OVERBEND', 4.9), ('RELEASE', 5.8), ('REVEAL', 7.6), ('FINAL', 11.5)): sc.timeline_markers.new(nm, frame=int(t * FPS))
bpy.ops.wm.save_as_mainfile(filepath=str(ROOT / 'CK_NEW_YEAR_2027.blend'), compress=True); print('saved')
