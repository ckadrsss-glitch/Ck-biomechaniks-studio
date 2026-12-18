"""Assemble the editable Blender project of EP01 from the film's exported key states.
  node tools/export_state.cjs <stateDir>                     (exact world-space meshes of the Three.js film at 6 key times)
  .venv-blender/bin/python blender/make_blend.py <stateDir> <out.blend>
One collection per key state (only S05_activated visible), a film camera per state (1080x1920), Cycles, graphite world,
shared materials tooth / steel / tma / ss / bone. 1 unit = 1 mm (scale_length 0.001). Film frame: x, y up, z -> Blender (x, -z, y).
The meshes include the solved T-loops (elastica) frozen at that time; force/moment overlays are 2D in the film and are not
part of the .blend. The film (src/*.js) stays the source of truth; this file is an editable 3D snapshot for stills/plates."""
import sys, json, os, math, base64
import numpy as np
import bpy
from mathutils import Quaternion, Vector, Matrix

src, out = sys.argv[-2], os.path.abspath(sys.argv[-1])
cams = json.load(open(os.path.join(src, 'cameras.json')))
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.unit_settings.system = 'METRIC'; sc.unit_settings.scale_length = 0.001; sc.unit_settings.length_unit = 'MILLIMETERS'
sc.render.engine = 'CYCLES'; sc.cycles.samples = 64; sc.render.resolution_x = 1080; sc.render.resolution_y = 1920; sc.render.fps = 30
sc.view_settings.view_transform = 'AgX'
w = bpy.data.worlds.new('graphite'); w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (0.010, 0.024, 0.045, 1)
w.node_tree.nodes['Background'].inputs[1].default_value = 0.6; sc.world = w

def kind(name):
    n = name.lower()
    if n.startswith('tooth') or n.startswith('t3') or n.startswith('t4'): return 'tooth'
    if 'loop' in n or n.startswith('tma'): return 'tma'
    if n.startswith('lig'): return 'ligature'
    if n.startswith('ss') or 'seg' in n: return 'ss'
    if 'bone' in n: return 'bone'
    return 'steel'
MATS = {}
def material(k, o):
    if k in MATS: return MATS[k]
    m = bpy.data.materials.new(k); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
    col = {'tooth': (0.86, 0.82, 0.74), 'tma': (0.80, 0.78, 0.70), 'ss': (0.78, 0.80, 0.83), 'steel': (0.80, 0.82, 0.85), 'bone': (0.55, 0.65, 0.78), 'ligature': (0.72, 0.75, 0.80)}[k]
    b.inputs['Base Color'].default_value = (*col, 1)
    b.inputs['Metallic'].default_value = 1.0 if k in ('tma', 'ss', 'steel') else 0.0
    b.inputs['Roughness'].default_value = {'tooth': 0.35, 'bone': 0.6, 'ligature': 0.45}.get(k, 0.22)
    if k == 'tooth': b.inputs['Subsurface Weight'].default_value = 0.15; b.inputs['Coat Weight'].default_value = 0.3
    if k == 'bone': b.inputs['Alpha'].default_value = 0.25; m.blend_method = 'BLEND' if hasattr(m, 'blend_method') else None
    MATS[k] = m; return m

C = Matrix(((1, 0, 0), (0, 0, -1), (0, 1, 0)))  # film (x,y,z) -> blender (x,-z,y)
stats = {}
for name, c in cams.items():
    col = bpy.data.collections.new(name); sc.collection.children.link(col)
    objs = json.load(open(os.path.join(src, f'{name}.json')))
    for o in objs:
        P = np.frombuffer(base64.b64decode(o['P']), dtype=np.float32).reshape(-1, 3)
        I = np.frombuffer(base64.b64decode(o['I']), dtype=np.uint32).reshape(-1, 3)
        V = np.stack([P[:, 0], -P[:, 2], P[:, 1]], 1)
        me = bpy.data.meshes.new(o['name']); me.from_pydata(V.tolist(), [], I.tolist()); me.validate(); me.shade_smooth()
        k = kind(o['name']); me.materials.append(material(k, o))
        ob = bpy.data.objects.new(f"{name[:3]}_{o['name']}", me); col.objects.link(ob)
        stats[k] = stats.get(k, 0) + 1
    cd = bpy.data.cameras.new(f'CAM_{name}'); cd.sensor_fit = 'VERTICAL'; cd.angle_y = math.radians(c['fov']); cd.clip_start = 1; cd.clip_end = 4000
    co = bpy.data.objects.new(f'CAM_{name}', cd); col.objects.link(co)
    px, py, pz = c['p']; co.location = Vector((px, -pz, py))
    qx, qy, qz, qw = c['q']; R = Quaternion((qw, qx, qy, qz)).to_matrix()
    co.matrix_world = Matrix.Translation(co.location) @ (C @ R).to_4x4()
    hide = name != 'S05_activated'; col.hide_render = hide; col.hide_viewport = hide
    if not hide: sc.camera = co
for nm, loc, rot, e in (('key', (-160, -120, 140), (50, 0, -50), 3.0e6), ('rim', (160, 140, 60), (70, 0, 140), 1.5e6)):
    L = bpy.data.lights.new(nm, 'AREA'); L.energy = e; L.size = 160; lo = bpy.data.objects.new(nm, L); lo.location = loc
    lo.rotation_euler = tuple(math.radians(a) for a in rot); sc.collection.objects.link(lo)
bpy.ops.wm.save_as_mainfile(filepath=out)
print('saved', out, 'collections', [c.name for c in sc.collection.children], 'objects by material', stats)
