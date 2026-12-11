"""Blender source project of the case (bpy 4.2, headless): registered scan + CAD appliance, materials, cameras, lights.
    .venv-blender/bin/python scripts/build_blend.py [--still]   -> case_local/blender/marpe_case.blend (+ still_cycles.png)
Geometry is read from case_local/build (the same buffers the film uses): no decimation, no edits, scan frame (mm)."""
import json, sys, math
from pathlib import Path
import numpy as np, bpy
M = Path(__file__).resolve().parents[1]; B = M / 'case_local/build'; O = M / 'case_local/blender'; O.mkdir(exist_ok=True)
case = json.load(open(B / 'case.json')); meta = case['meta']
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene; sc.unit_settings.system = 'METRIC'; sc.unit_settings.scale_length = 0.001; sc.unit_settings.length_unit = 'MILLIMETERS'
def load(name, fname):
    m = meta[name]; raw = open(B / f'{fname}.bin', 'rb').read(); o = 0
    v = np.frombuffer(raw, '<f4', m['nv'] * 3, o).reshape(-1, 3); o += m['nv'] * 12
    f = np.frombuffer(raw, '<u4', m['nf'] * 3, o).reshape(-1, 3); o += m['nf'] * 12
    at = {}
    for k, d in m['attrs'].items(): at[k] = np.frombuffer(raw, '<f4', m['nv'] * d, o); o += m['nv'] * d * 4
    me = bpy.data.meshes.new(name)
    vz = v[:, [0, 2, 1]] * np.array([1, -1, 1])   # scan frame (y up) -> Blender (z up, -y anterior? keep anterior = -Y)
    me.vertices.add(len(vz)); me.vertices.foreach_set('co', vz.ravel())
    me.loops.add(f.size); me.loops.foreach_set('vertex_index', f.ravel())
    me.polygons.add(len(f)); me.polygons.foreach_set('loop_start', np.arange(0, f.size, 3)); me.polygons.foreach_set('loop_total', np.full(len(f), 3))
    me.update(); me.validate()
    for k, a in at.items():
        att = me.attributes.new(k, 'FLOAT', 'POINT'); att.data.foreach_set('value', a)
    me.polygons.foreach_set('use_smooth', np.ones(len(f), bool))
    ob = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(ob); return ob
def mat_steel(n, rough=0.17):
    m = bpy.data.materials.new(n); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (0.80, 0.82, 0.85, 1); b.inputs['Metallic'].default_value = 1; b.inputs['Roughness'].default_value = rough; return m
def mat_tissue():
    m = bpy.data.materials.new('tissue_scan'); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']
    at = nt.nodes.new('ShaderNodeAttribute'); at.attribute_name = 'tooth'
    mr = nt.nodes.new('ShaderNodeMapRange'); mr.inputs['From Min'].default_value = 0.35; mr.inputs['From Max'].default_value = 0.65
    nt.links.new(at.outputs['Fac'], mr.inputs['Value'])
    mix = nt.nodes.new('ShaderNodeMix'); mix.data_type = 'RGBA'
    mix.inputs['A'].default_value = (0.62, 0.25, 0.26, 1); mix.inputs['B'].default_value = (0.88, 0.83, 0.74, 1)
    nt.links.new(mr.outputs['Result'], mix.inputs['Factor']); nt.links.new(mix.outputs['Result'], b.inputs['Base Color'])
    rr = nt.nodes.new('ShaderNodeMix'); rr.inputs['A'].default_value = 0.5; rr.inputs['B'].default_value = 0.25
    nt.links.new(mr.outputs['Result'], rr.inputs['Factor']); nt.links.new(rr.outputs['Result'], b.inputs['Roughness'])
    b.inputs['Subsurface Weight'].default_value = 0.15; b.inputs['Subsurface Radius'].default_value = (1.0, 0.3, 0.2)
    b.inputs['Coat Weight'].default_value = 0.3
    return m
tis = mat_tissue(); steel = mat_steel('steel_polished'); steel_s = mat_steel('steel_screw', 0.22)
col_anat = bpy.data.collections.new('anatomy_scan'); col_app = bpy.data.collections.new('appliance_CAD')
for c in (col_anat, col_app): sc.collection.children.link(c)
def move(ob, col):
    for c in ob.users_collection: c.objects.unlink(ob)
    col.objects.link(ob)
for n in ['maxilla_m', 'maxilla_p']:
    ob = load(n, n); ob.data.materials.append(tis); move(ob, col_anat)
for n in ['screw_1', 'screw_2', 'screw_3', 'screw_4', 'frame_a', 'frame_b', 'expander']:
    ob = load(n, 'part_' + n); ob.data.materials.append(steel_s if 'screw' in n else steel); move(ob, col_app)
# screw axes as empties (head -> tip), from case.json
for n, s in case['screws'].items():
    h, tp = np.array(s['head']), np.array(s['tip']); cv = lambda p: (p[0], -p[2], p[1])
    e = bpy.data.objects.new(f'axis_{n}', None); e.empty_display_type = 'SINGLE_ARROW'; e.location = cv(h)
    d = np.array(cv(tp)) - np.array(cv(h)); e.empty_display_size = float(np.linalg.norm(d))
    e.rotation_mode = 'QUATERNION'; from mathutils import Vector; e.rotation_quaternion = Vector((0, 0, 1)).rotation_difference(Vector(d)); col_app.objects.link(e)
# world, lights, cameras
w = bpy.data.worlds.new('graphite'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs['Color'].default_value = (0.012, 0.022, 0.045, 1); w.node_tree.nodes['Background'].inputs['Strength'].default_value = 1
def light(n, t, loc, en, size=60, color=(1, 1, 1)):
    l = bpy.data.lights.new(n, t); l.energy = en; l.color = color
    if t == 'AREA': l.size = size
    o = bpy.data.objects.new(n, l); o.location = loc; sc.collection.objects.link(o)
    tc = o.constraints.new('TRACK_TO'); tc.target = bpy.data.objects['expander']; return o
light('key', 'AREA', (-90, -140, -110), 1.8e6, 90, (1, 0.96, 0.92)); light('rim', 'AREA', (110, 120, 40), 1.3e6, 70, (0.7, 0.85, 1)); light('fill', 'AREA', (100, -90, -40), 0.5e6, 80)
cams = {'cam_occlusal': ((0, -8, -270), (0, -8, 20)), 'cam_frontal': ((0, -290, 18), (0, 0, 18)), 'cam_lateral': ((290, 0, 15), (0, 0, 18)),
        'cam_45': ((-150, -150, -140), (0, 3, 20)), 'cam_macro_screw': ((37, 39, 8), (18.7, 17.3, 18.7)), 'cam_macro_expander': ((-14, -30, -30), (1, 6, 23))}
for n, (p, q) in cams.items():
    c = bpy.data.cameras.new(n); c.lens = 85 if 'macro' not in n else 60; c.sensor_width = 36; c.clip_start = 1; c.clip_end = 2000
    o = bpy.data.objects.new(n, c); o.location = p; sc.collection.objects.link(o)
    t = bpy.data.objects.new(n + '_target', None); t.location = q; sc.collection.objects.link(t)
    tc = o.constraints.new('TRACK_TO'); tc.target = t; tc.track_axis = 'TRACK_NEGATIVE_Z'; tc.up_axis = 'UP_Y'
sc.camera = bpy.data.objects['cam_45']
sc.render.resolution_x, sc.render.resolution_y = 1080, 1920; sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'
sc.cycles.samples = 48; sc.cycles.use_denoising = True; sc.view_settings.view_transform = 'AgX'
bpy.ops.wm.save_as_mainfile(filepath=str(O / 'marpe_case.blend'))
print('saved', O / 'marpe_case.blend')
if '--still' in sys.argv:
    sc.render.resolution_percentage = 50; sc.render.filepath = str(O / 'still_cycles_45.png'); bpy.ops.render.render(write_still=True)
    sc.camera = bpy.data.objects['cam_macro_expander']; sc.render.filepath = str(O / 'still_cycles_macro.png'); bpy.ops.render.render(write_still=True)
    print('stills done')
