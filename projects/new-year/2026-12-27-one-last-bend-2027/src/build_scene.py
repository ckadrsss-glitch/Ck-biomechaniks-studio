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
r = area('Rest light', (-60, 60, -140), (10, -55, -190), (12, 120), 0, COOL, False); curve(r.data, 'energy', np.array([230 * ease((t - 7.5) / 2) for t in ts]))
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

# ---- gold dust ------------------------------------------------------------------------------------------------
rnd = random.Random(2027); me = None
MG = emit('Gold dust', col('#ffb04a'), 14.0)
for i in range(52):
    if me is None:
        bpy.ops.mesh.primitive_uv_sphere_add(segments=12, ring_count=8, radius=1); b = bpy.context.object; me = b.data; me.name = 'dust'; bpy.data.objects.remove(b)
        me.materials.append(MG); me.polygons.foreach_set('use_smooth', np.ones(len(me.polygons), bool))
    o = link(bpy.data.objects.new(f'Dust_{i:02d}', me), 'Gold dust')
    z = rnd.choice([rnd.uniform(8, 48), rnd.uniform(-75, -6)]); f = (152 - z) / 152
    x, y = 0, 0
    while -21 < y < 19: x, y = rnd.uniform(-20, 20), rnd.uniform(-38, 32)      # never in front of the digits or the text
    x, y = x * f, y * f; ph = rnd.uniform(0, 6.28); vy = rnd.uniform(.5, 1.3); rad = rnd.uniform(.035, .075); t0 = rnd.uniform(8.8, 10.8)
    curve(o, 'location', np.array([[(x + .8 * math.sin(.5 * t + ph)) * S, (y + vy * (t - 11)) * S, z * S] for t in ts]))
    sc_ = np.array([rad * S * ease((t - t0) / 1.6) * (.8 + .2 * math.sin(2.1 * t + ph)) for t in ts]); curve(o, 'scale', np.column_stack([np.maximum(sc_, 1e-6)] * 3))
    o.hide_render = False; curve(o, 'hide_render', np.array([float(t < t0) for t in ts])); o.visible_glossy = False; o.visible_diffuse = False

# ---- camera ---------------------------------------------------------------------------------------------------
cd = bpy.data.cameras.new('Camera'); co = link(bpy.data.objects.new('Camera', cd), 'Camera'); sc.camera = co
cd.sensor_fit = 'HORIZONTAL'; cd.sensor_width = SENSOR_W; cd.lens = LENS; cd.clip_start = .05; cd.clip_end = 500; cd.dof.use_dof = True; cd.dof.aperture_blades = 9
Ms, fd = [], []
for t in ts:
    p, a, f = camera(t); z = (p - a) / np.linalg.norm(p - a); x = np.cross([0, 1, 0], z); x /= np.linalg.norm(x); y = np.cross(z, x)
    Ms.append(m4(np.column_stack([x, y, z]), p)); fd.append(float((p - f) @ z) * S)
bake(co, Ms); curve(cd, 'dof.focus_distance', fd)
curve(cd, 'dof.aperture_fstop', np.array([lerp(.42, 1.0, ease((t - 5.9) / 3.4)) for t in ts]))

r = sc.render; r.engine = 'CYCLES'; r.resolution_x, r.resolution_y = 1080, 1920; r.film_transparent = False
r.use_motion_blur = True; r.motion_blur_shutter = .4; r.image_settings.file_format = 'PNG'; r.image_settings.color_depth = '8'; r.image_settings.compression = 30
c = sc.cycles; c.device = 'CPU'; c.samples = 40; c.adaptive_min_samples = 12; c.denoising_prefilter = 'FAST'; c.denoising_quality = 'BALANCED'; c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'; c.adaptive_threshold = .03
c.max_bounces = 3; c.glossy_bounces = 3; c.diffuse_bounces = 1; c.transmission_bounces = 0; c.caustics_reflective = False; c.sample_clamp_indirect = 6; c.blur_glossy = .5
sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'; sc.view_settings.exposure = .3
for nm, t in (('OPEN', 0), ('CONTACT', 1.6), ('BEND', 3.4), ('OVERBEND', 4.9), ('RELEASE', 5.8), ('REVEAL', 7.6), ('FINAL', 11.5)): sc.timeline_markers.new(nm, frame=int(t * FPS))
bpy.ops.wm.save_as_mainfile(filepath=str(ROOT / 'CK_NEW_YEAR_2027.blend'), compress=True); print('saved')
