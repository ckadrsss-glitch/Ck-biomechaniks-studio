"""Blender stage for the film: mesh loading, materials, light, camera. Reuses the studio material library."""
import sys, json, math
from pathlib import Path
ROOT = Path(__file__).resolve().parents[4]
sys.path.insert(0, str(ROOT / 'engines/cinematic-render'))
import bpy, numpy as np
from mathutils import Vector, Matrix
import ck_blender_render as K
for _m in K.MATERIALS.values(): _m.pop('sss', None)      # CPU budget: no visible loss at reel size (A/B compared)
G = ROOT / 'outputs/csf/geo'; S = K.S
FR = json.load(open(G / 'frames.json')) if (G / 'frames.json').exists() else {}
FR = {int(k): {q: (np.array(v) if isinstance(v, list) else v) for q, v in d.items()} for k, d in FR.items()}

COL = dict(enamel='#FBF7EE', cementum='#E8D3AC', bone='#E6D6B8', gingiva='#D98E8A', pdl='#8FC6E8', fiber='#D8B860',
           remodel='#FF8A2B', force='#4AA3FF', relapse='#E5402F')
K.MATERIALS.update(
    ck_bone=dict(base=COL['bone'], rough=0.68, spec=0.22),
    ck_ging=dict(base=COL['gingiva'], rough=0.5, spec=0.35, coat=.05, coat_rough=.3),
    ck_pdl=dict(base=COL['pdl'], rough=0.5, spec=0.3, emit=0.12),
    ck_fiber=dict(base=COL['fiber'], rough=0.38, spec=0.45, emit=0.18),
    ck_steel=dict(base='#DDE0E4', rough=0.24, metal=1.0),
    ck_steel_sat=dict(base='#C6CBD1', rough=0.36, metal=1.0),
    ck_arrow=dict(base='#FFFFFF', rough=0.45, spec=0.3, emit=0.55))

def reset(res, scale, samples, bounces=4):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    K.setup_render(sc, dict(quality='preview', resolution=res, samples=samples, scale=scale, max_bounces=bounces, transparent=False))
    sc.cycles.diffuse_bounces = 2; sc.cycles.glossy_bounces = 3
    sc.cycles.adaptive_threshold = 0.04
    sc.cycles.transparent_max_bounces = 20
    sc.cycles.use_auto_tile = False
    sc.render.use_persistent_data = True; sc.view_settings.exposure = 0.35
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; nt = w.node_tree; N = nt.nodes
    bg = N['Background']; tc = N.new('ShaderNodeTexCoord'); sep = N.new('ShaderNodeSeparateXYZ'); r = N.new('ShaderNodeValToRGB'); m = N.new('ShaderNodeMapRange')
    m.inputs['From Min'].default_value = -1
    nt.links.new(tc.outputs['Generated'], sep.inputs[0]); nt.links.new(sep.outputs['Y'], m.inputs['Value']); nt.links.new(m.outputs[0], r.inputs[0])
    nt.links.new(r.outputs[0], bg.inputs[0]); bg.inputs[1].default_value = 0.8
    r.color_ramp.elements[0].color = K.hex_rgba('#9A9FA6'); r.color_ramp.elements[1].color = K.hex_rgba('#C8CDD4')
    # camera rays see the graphite studio backdrop (soft radial gradient in window space)
    lp = N.new('ShaderNodeLightPath'); mx = N.new('ShaderNodeMixShader'); b2 = N.new('ShaderNodeBackground'); vm = N.new('ShaderNodeVectorMath'); vm.operation = 'DISTANCE'; vm.inputs[1].default_value = (.5, .54, 0); r2 = N.new('ShaderNodeValToRGB')
    nt.links.new(tc.outputs['Window'], vm.inputs[0]); nt.links.new(vm.outputs['Value'], r2.inputs[0]); r2.color_ramp.interpolation = 'EASE'; r2.color_ramp.elements[0].color = K.hex_rgba('#4A5058'); r2.color_ramp.elements[1].color = K.hex_rgba('#262A2F'); r2.color_ramp.elements[1].position = .85
    nt.links.new(r2.outputs[0], b2.inputs[0]); b2.inputs[1].default_value = .78; nt.links.new(lp.outputs['Is Camera Ray'], mx.inputs[0]); nt.links.new(bg.outputs[0], mx.inputs[1]); nt.links.new(b2.outputs[0], mx.inputs[2]); nt.links.new(mx.outputs[0], N['World Output'].inputs[0])
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam
    cam.data.sensor_fit = 'VERTICAL'; cam.data.sensor_height = 36; cam.data.clip_start = 0.01
    sc['rig'] = 1
    return sc

RIG = [('key', 2000, '#FFF3E6', (-.75, .85, .8), 1.0), ('fill', 650, '#E4ECFA', (.95, -.1, .9), 1.4), ('rim', 2300, '#C4DAF8', (.4, .9, -.9), .5), ('kick', 700, '#D5E2F5', (-.85, -.4, -.6), .5), ('low', 520, '#FFF1E2', (-.2, -.9, .8), 1.2)]
def light(sc, loc, tgt, up=(0, 1, 0), k=1.0, dist=None):
    """light rig fixed in the basis of a reference camera (stays put while the camera moves)"""
    t, c = Vector(tgt) * S, Vector(loc) * S; f = (t - c).normalized(); r = f.cross(Vector(up)).normalized(); u = r.cross(f); d = (dist * S if dist else (t - c).length)
    for n, e, col, (a, b, g), size in RIG: K.area_light(n, e * k, col, t + r * a * d + u * b * d - f * g * d, t, d * size, d / S)

def camera(sc, loc, tgt, up=(0, 1, 0), lens=85, fstop=None, shift=(0, 0)):
    c = sc.camera; c.location = Vector(loc) * S; K.look_at(c, Vector(tgt) * S, up); c.data.lens = lens
    c.data.shift_x, c.data.shift_y = shift
    c.data.dof.use_dof = bool(fstop)
    if fstop: c.data.dof.focus_distance = (Vector(tgt) * S - c.location).length; c.data.dof.aperture_fstop = fstop

def mesh(name, v, f, mat, smooth=True, sharp=None, attrs=None):
    me = bpy.data.meshes.new(name); v = np.asarray(v, np.float32); f = np.asarray(f, np.int32)
    me.vertices.add(len(v)); me.vertices.foreach_set('co', v.ravel()); me.loops.add(f.size); me.loops.foreach_set('vertex_index', f.ravel())
    me.polygons.add(len(f)); me.polygons.foreach_set('loop_start', np.arange(0, f.size, f.shape[1], dtype=np.int32))
    for a, x in (attrs or {}).items(): me.attributes.new(a, 'FLOAT', 'POINT').data.foreach_set('value', np.asarray(x, np.float32))
    me.update(calc_edges=True); me.polygons.foreach_set('use_smooth', np.full(len(f), smooth)); 
    if sharp: me.set_sharp_from_angle(angle=math.radians(sharp))
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); o.scale = (S,) * 3
    me.materials.append(mat); return o

def load(name, mat, **kw):
    d = np.load(G / f'{name}.npz'); at = {'enamel': d['enamel']} if 'enamel' in d.files else {}
    return mesh(name, d['v'], d['f'], mat, attrs={**at, **kw.pop('attrs', {})}, **kw)

def composite_mat(): return K.make_material('composite', '#FFFFFF', 1.0, dict(emit=.10, rough=.18))
def mat(name, col=None, alpha=1.0, **over):
    m = K.make_material(name, col, 1.0, over or None); m.node_tree.nodes['Principled BSDF'].inputs['Alpha'].default_value = alpha; return m
def set_alpha(m, a): m.node_tree.nodes['Principled BSDF'].inputs['Alpha'].default_value = a
def set_tissue(m, a):
    """soft tissue: opaque tissue scatters, translucent tissue does not (clean see-through)"""
    p = m.node_tree.nodes['Principled BSDF']; p.inputs['Alpha'].default_value = a; k = min(1, max(0, (a - .75) / .25)); p.inputs['Emission Strength'].default_value = .16 * (1 - k); p.inputs['Emission Color'].default_value = K.hex_rgba('#E59C97')
def set_col(m, h, emit=None):
    p = m.node_tree.nodes['Principled BSDF']; p.inputs['Base Color'].default_value = K.hex_rgba(h); p.inputs['Emission Color'].default_value = K.hex_rgba(h)
    if emit is not None: p.inputs['Emission Strength'].default_value = emit

def tooth_mat():
    m = K.make_material('enamel', COL['enamel']); nt = m.node_tree; p = nt.nodes['Principled BSDF']
    a = nt.nodes.new('ShaderNodeAttribute'); a.attribute_name = 'enamel'
    x = nt.nodes.new('ShaderNodeMix'); x.data_type = 'RGBA'; x.inputs[6].default_value = K.hex_rgba(COL['cementum']); x.inputs[7].default_value = K.hex_rgba(COL['enamel'])
    nt.links.new(a.outputs['Fac'], x.inputs[0]); nt.links.new(x.outputs[2], p.inputs['Base Color'])
    r = nt.nodes.new('ShaderNodeMapRange'); r.inputs['To Min'].default_value = .62; r.inputs['To Max'].default_value = .3
    nt.links.new(a.outputs['Fac'], r.inputs[0]); nt.links.new(r.outputs[0], p.inputs['Roughness']); return m

def bone_mat(alpha=1.0):
    """bone with fine surface relief; attribute 'remodel' (0..1) tints it orange; attribute 'groove' shows cancellous colour"""
    m = mat('ck_bone', alpha=alpha); nt = m.node_tree; p = nt.nodes['Principled BSDF']; L = nt.links
    tc = nt.nodes.new('ShaderNodeTexCoord'); n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 1.6; n.inputs['Detail'].default_value = 5
    L.new(tc.outputs['Object'], n.inputs['Vector']); b = nt.nodes.new('ShaderNodeBump'); b.inputs['Strength'].default_value = .18; b.inputs['Distance'].default_value = .004
    L.new(n.outputs['Fac'], b.inputs['Height']); L.new(b.outputs['Normal'], p.inputs['Normal'])
    def mix(prev, attr, col, k):
        a = nt.nodes.new('ShaderNodeAttribute'); a.attribute_name = attr; q = nt.nodes.new('ShaderNodeMath'); q.operation = 'MULTIPLY'; q.inputs[1].default_value = k
        L.new(a.outputs['Fac'], q.inputs[0]); x = nt.nodes.new('ShaderNodeMix'); x.data_type = 'RGBA'; L.new(q.outputs[0], x.inputs[0])
        if prev is None: x.inputs[6].default_value = K.hex_rgba(COL['bone'])
        else: L.new(prev, x.inputs[6])
        x.inputs[7].default_value = K.hex_rgba(col); return x.outputs[2]
    c = mix(None, 'groove', '#B07A55', .75); c = mix(c, 'remodel', COL['remodel'], .62); L.new(c, p.inputs['Base Color'])
    return m
def set_attr(o, name, x):
    a = o.data.attributes.get(name) or o.data.attributes.new(name, 'FLOAT', 'POINT'); a.data.foreach_set('value', np.asarray(x, np.float32)); o.data.update()
def pose(o, M=None):
    """M: 4x4 rigid delta in film mm"""
    M = np.eye(4) if M is None else np.array(M, float).copy(); M[:3, 3] *= S; o.matrix_world = Matrix(M.tolist()) @ Matrix.Scale(S, 4)

def tube(name, mt, r):
    c = bpy.data.curves.new(name, 'CURVE'); c.dimensions = '3D'; c.bevel_depth = r; c.bevel_resolution = 2; c.use_fill_caps = True; c.materials.append(mt)
    o = bpy.data.objects.new(name, c); bpy.context.scene.collection.objects.link(o); o.scale = (S,) * 3; return o
def set_tubes(o, lines, radii=None, cyclic=False):
    c = o.data; c.splines.clear()
    for i, l in enumerate(lines):
        l = np.asarray(l, float)
        if len(l) < 2: continue
        s = c.splines.new('POLY'); s.points.add(len(l) - 1); s.points.foreach_set('co', np.c_[l, np.ones(len(l))].ravel()); s.use_smooth = True; s.use_cyclic_u = cyclic
        if radii is not None: s.points.foreach_set('radius', np.broadcast_to(radii[i], len(l)).astype(float))
def rot(axis, deg, pt):
    a = np.asarray(axis, float); a = a / np.linalg.norm(a); return np.array(Matrix.Translation(Vector(pt)) @ Matrix.Rotation(math.radians(deg), 4, Vector(a)) @ Matrix.Translation(-Vector(pt)))
def render(sc, path):
    sc.render.filepath = str(path); sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGB'; sc.render.image_settings.compression = 30
    bpy.ops.render.render(write_still=True)
