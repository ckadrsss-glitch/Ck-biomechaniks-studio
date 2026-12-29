"""CK ORTHO TOOLS — Blender helpers (bpy 4.2). 1 Blender unit = 1 mm. Library GLBs are imported read-only and corrected in memory."""
import sys
from pathlib import Path
import bpy, bmesh
import numpy as np
from mathutils import Matrix, Vector, Euler
HERE = Path(__file__).resolve().parent; PROJ = HERE.parent; ROOT = PROJ.parents[2]
sys.path.insert(0, str(HERE))
import ckt_geom as G  # noqa: E402
LIB = ROOT/'assets'/'CK-ORTHO-INSTRUMENTS-3D'
MATS = {
    'steel': dict(base=(.66, .67, .685), metal=1, rough=.31, var=.05), 'polish': dict(base=(.76, .77, .78), metal=1, rough=.21, var=.04),
    'carbide': dict(base=(.34, .34, .35), metal=1, rough=.30), 'recess': dict(base=(.16, .165, .17), metal=1, rough=.42),
    'wire': dict(base=(.86, .86, .85), metal=1, rough=.13), 'bracket': dict(base=(.70, .71, .72), metal=1, rough=.23, var=.05),
    'enamel': dict(base=(.80, .735, .62), rough=.24, coat=.25),
    'gingiva': dict(base=(.58, .215, .19), rough=.40, coat=.25),
    'elastic': dict(base=(1., .36, .035), rough=.38, spec=.4), 'composite': dict(base=(.86, .84, .78), rough=.5),
}


def mat(name):
    if name in bpy.data.materials: return bpy.data.materials[name]
    d = MATS[name]; m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']; I = b.inputs
    I['Base Color'].default_value = (*d['base'], 1); I['Metallic'].default_value = d.get('metal', 0); I['Roughness'].default_value = d['rough']
    if 'spec' in d: I['Specular IOR Level'].default_value = d['spec']
    if 'sss' in d:
        I['Subsurface Weight'].default_value = d['sss']; I['Subsurface Radius'].default_value = d['rad']; I['Subsurface Scale'].default_value = d['sc']
    if 'coat' in d: I['Coat Weight'].default_value = d['coat']; I['Coat Roughness'].default_value = .12
    if 'var' in d:                                       # satin variation, no texture files
        tc = nt.nodes.new('ShaderNodeNewGeometry'); n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = .9; n.inputs['Detail'].default_value = 5
        r = nt.nodes.new('ShaderNodeMapRange'); r.inputs[3].default_value = d['rough']-d['var']; r.inputs[4].default_value = d['rough']+d['var']
        nt.links.new(tc.outputs['Position'], n.inputs['Vector']); nt.links.new(n.outputs['Fac'], r.inputs[0]); nt.links.new(r.outputs[0], I['Roughness'])
    m.diffuse_color = (*d['base'], 1); return m


def new_scene(name, frames):
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.context.preferences.filepaths.save_version = 0; sc = bpy.context.scene; sc.name = name
    sc.render.fps = 30; sc.frame_start = 0; sc.frame_end = frames-1; sc.unit_settings.system = 'METRIC'; sc.unit_settings.scale_length = .001
    sc.render.resolution_x, sc.render.resolution_y = 1080, 1920; sc.render.film_transparent = True
    sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'
    sc.render.engine = 'CYCLES'; c = sc.cycles; c.samples = 20; c.use_adaptive_sampling = True; c.adaptive_threshold = .04; c.adaptive_min_samples = 6
    c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'; c.denoising_prefilter = 'FAST'; c.max_bounces = 3; c.diffuse_bounces = 2; c.glossy_bounces = 3; c.transmission_bounces = 1
    c.caustics_reflective = False; c.caustics_refractive = False; c.sample_clamp_indirect = 4; c.blur_glossy = .5
    sc.render.use_persistent_data = True; sc.render.use_motion_blur = True; sc.render.motion_blur_shutter = .35
    return sc


def add_mesh(name, vf, material, parent=None, k=1., angle=32, col=None):
    V, F = vf; me = bpy.data.meshes.new(name); me.from_pydata((np.asarray(V, float)*k).tolist(), [], F); me.update()
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
    me.materials.append(mat(material)); me.polygons.foreach_set('use_smooth', np.ones(len(me.polygons), bool)); me.set_sharp_from_angle(angle=np.radians(angle))
    ob = bpy.data.objects.new(name, me); (col or bpy.context.scene.collection).objects.link(ob); ob.parent = parent; return ob


def empty(name, parent=None, M=None):
    ob = bpy.data.objects.new(name, None); bpy.context.scene.collection.objects.link(ob); ob.parent = parent; ob.empty_display_size = 2
    if M is not None: ob.matrix_basis = Matrix(np.asarray(M).tolist())
    return ob


def _fc(idb, path, idx, frames, vals):
    if not idb.animation_data: idb.animation_data_create()
    if not idb.animation_data.action: idb.animation_data.action = bpy.data.actions.new(idb.name+' | EP01')
    fc = idb.animation_data.action.fcurves.new(path, index=idx); vals = np.asarray(vals, float); frames = np.asarray(frames, float)
    keep = np.ones(len(vals), bool)
    if len(vals) > 2: keep[1:-1] = (np.abs(vals[1:-1]-vals[:-2]) > 1e-7) | (np.abs(vals[1:-1]-vals[2:]) > 1e-7)
    fr, v = frames[keep], vals[keep]; fc.keyframe_points.add(len(v)); fc.keyframe_points.foreach_set('co', np.c_[fr, v].ravel())
    for p in fc.keyframe_points: p.interpolation = 'LINEAR'
    fc.update()


def anim_matrix(ob, fn, N):
    fr = range(-1, N+1); M = [Matrix(np.asarray(fn(f)).tolist()) for f in fr]; ob.rotation_mode = 'QUATERNION'; q = [m.to_quaternion() for m in M]
    for a, b in zip(q, q[1:]):
        if a.dot(b) < 0: b.negate()
    for i in range(3): _fc(ob, 'location', i, fr, [m.translation[i] for m in M])
    for i in range(4): _fc(ob, 'rotation_quaternion', i, fr, [x[i] for x in q])


def anim_rotz(ob, fn, N):
    ob.rotation_mode = 'XYZ'; fr = range(-1, N+1); _fc(ob, 'rotation_euler', 2, fr, [fn(f) for f in fr])


def anim_hide(ob, vis, N):
    fr = list(range(-1, N+1))
    for path in ('hide_render', 'hide_viewport'):
        _fc(ob, path, 0, fr, [0. if vis(f) else 1. for f in fr])
        for p in ob.animation_data.action.fcurves[-1].keyframe_points: p.interpolation = 'CONSTANT'


def anim_mesh(name, fn, N, material, parent=None, k=1., angle=32):
    """Mesh deformation: fn(frame) -> (V, F) with constant topology, stored as absolute shape keys driven by eval_time."""
    fr = list(range(-1, N+1)); shapes, ev, F = [], [], None
    for f in fr:
        V, F0 = fn(f); V = np.asarray(V, float)*k; F = F or F0
        if not shapes or np.abs(V-shapes[-1]).max() > 2e-5*k: shapes.append(V)
        ev.append(10*(len(shapes)-1))
    ob = add_mesh(name, (shapes[0], F), material, parent, 1., angle)
    if len(shapes) > 1:
        for i, V in enumerate(shapes):
            sk = ob.shape_key_add(name=f'k{i:03d}', from_mix=False); sk.interpolation = 'KEY_LINEAR'; sk.data.foreach_set('co', V.astype('f4').ravel())
        key = ob.data.shape_keys; key.use_relative = False; _fc(key, 'eval_time', 0, fr, ev)
    return ob


# ------------------------------------------------------------------------------------------------ instruments
FILES = {'weingart': '01_weingart', 'distal': '02_distal_end_cutter', 'ligcut': '03_ligature_cutter', 'bird': '04_bird_beak_139', 'tweed': '05_tweed_torque',
         'nance': '06_nance_loop', 'three': '07_three_prong', 'omega': '08_omega_loop', 'holder': '09_bracket_holder', 'mathieu': '10_mathieu',
         'crimp': '11_crimping_pliers', 'debond': '12_bracket_remover'}
KEEP = ('Grip', 'Forged shoulder', 'Box joint', 'Hinge', 'Pivot screw', 'Screw slot', 'Return leaf', 'Ratchet', 'Cross-action', 'Finger grip', 'Joined leaf')
H18, H16 = .018*G.IN/2, .016*G.IN/2             # half diameter / half thickness of nominal wires
RECT19 = (.019*G.IN, .025*G.IN)                  # thickness across the jaws, width
NANCE_Y, BIRD_Y, OMEGA_Y, THREE_Y, TWEED_Y, WEIN_Y = 17.6, 19., 14.7, 21.5, 22.5, 23.4
BIRD_R, OMEGA_R, OMEGA_C = .95, 1.91/2, .99
DIST_Z, DIST_CUT, CRIMP_Y = -5., 17.1, 17.5


def ridges(s, m, y0, y1, step, zc, hz, depth=.05):
    return G.merge(*[G.box(*sorted((s*m, s*(m+depth+.08))), y, y+step*.5, zc(y)-(hz(y) if callable(hz) else hz), zc(y)+(hz(y) if callable(hz) else hz), .02) for y in np.arange(y0, y1, step)])


def wedge(s, rows, dense=8):
    """Cutting beak with a knife edge along Y at x = m, z = zc. rows (y, m, b, h, zc)."""
    R = np.array(rows, float); u = np.linspace(R[0, 0], R[-1, 0], (len(R)-1)*dense+1); Q = G.pchip(R[:, 0], R, u); S = []
    L = Q[-1].copy(); L2 = L.copy(); L2[0] += .12; L2[2] = L[1]+(L[2]-L[1])*.6; L2[3] *= .55; Q = np.r_[Q, [L2]]
    for y, m, b, h, zc in Q:
        t = np.linspace(-1, 1, 9)*1.2; back = np.c_[b-.35*h*(1-np.cos(t))/(1-np.cos(1.2)), h*.92*np.sin(t)/np.sin(1.2)]
        p = np.r_[[[m, 0], [m+min(.55*h, (b-m)*.45), -h]], back, [[m+min(.55*h, (b-m)*.45), h]]]
        S.append(np.c_[s*p[:, 0], np.full(len(p), y), zc+p[:, 1]])
    return G.skin(S)


def crescent(rows, c, span=75, N=16):
    S = []
    for y, ri, t in rows:
        a = np.radians(np.linspace(180-span, 180+span, N)); ro = ri+t
        p = np.r_[np.c_[c+ro*np.cos(a), ro*np.sin(a)], np.c_[c+ri*np.cos(a[::-1]), ri*np.sin(a[::-1])]]; S.append(np.c_[p[:, 0], np.full(len(p), y), p[:, 1]])
    return G.skin(S)


def tips(kind):
    """Corrected working ends (project copy). Returns [(name, arm, (V,F), material)]. Medial faces are tangent to the wire at arm angle 0."""
    out = []

    def J(s, rows, **k):                                  # the beak root encloses the forged shoulder: clean seam, no coincident faces
        if rows[0][0] < 8.1: rows = [(6.9, .85, 5.55, -2.2, 2.2), (7.25, .55, 5.95, -2.5, 2.5), (10.4, .60, 5.5, -2.38, 2.38)]+[r for r in rows[1:] if r[0] > 10.45]
        return G.jaw(s, rows, **k)
    def root(s): return ('Beak root', s, G.jaw(s, [(6.9, .85, 5.55, -2.2, 2.2), (7.25, .55, 5.95, -2.5, 2.5), (10.4, .60, 5.45, -2.38, 2.38), (12.2, 1.1, 4.5, -1.7, 1.7)], tip=.6), 'steel')
    if kind == 'weingart':
        rows = [(7, .9, 5.6, -2.1, 2.1), (12, .55, 4.6, -1.8, 1.8, 5, -.1), (17, H18+.05, 3.1, -1.4, 1.4, 14, -.9), (21, H18+.05, 2., -1.05, 1.05, 22, -2.2), (25, H18+.05, 1.05, -.62, .62, 28, -4.0)]
        zc = lambda y: float(np.interp(y, [17, 21, 25], [-.9, -2.2, -4.]))
        for s in (1, -1): out += [('Curved utility beak', s, J(s, rows), 'polish'), ('Grip serrations', s, ridges(s, H18, 18.5, 24.5, .46, zc, lambda y: float(np.interp(y, [17, 25], [.85, .30]))), 'polish')]
    elif kind == 'distal':
        for s in (1, -1):
            body = [(8.05, 1., 5.4, -2.1, 2.1), (12, 1., 5.2, -2.6, 2.2), (16, 1., 4.2, -3.3, 1.9), (19, 1., 3.6, -3.4, 1.6), (21.5, 1.05, 2.6, -3.3, 1.1)]
            head = [(16.98, 1.0, 3.5, -5.9, -2.6), (18.2, 1.0, 3.5, -5.95, -2.6), (20.4, 1.0, 3.1, -5.9, -2.6), (21.3, 1.03, 2.5, -5.7, -2.6)]
            blade = [(16.95, .06, 1.6, -5.85, -1.6), (DIST_CUT, .0, 1.6, -5.85, -1.6), (17.75, .62, 1.6, -5.85, -1.6), (18.0, .9, 1.6, -5.8, -1.7)]
            out += [('Forged cutter body', s, J(s, body, tip=.2), 'steel'), ('Offset head', s, J(s, head, tip=.3, r_in=.1, r_out=.9), 'steel'),
                    ('Carbide flush blade', s, J(s, blade, linear=True, tip=0, r_in=0.0, r_out=.1), 'carbide'),
                    ('Safety-hold pad', s, G.box(*sorted((s*H18*.98, s*1.3)), 18.5, 20.7, -5.7, -2.6, .1), 'recess')]
    elif kind == 'ligcut':
        for s in (1, -1): out += [root(s), ('Fine cutter beak', s, wedge(s, [(7.5, .8, 5.2, 2.1, 0), (13, .3, 4.1, 1.75, 0), (17.5, 0, 3., 1.3, 0), (21.5, 0, 1.7, .8, 0), (24.2, 0, .72, .42, 0), (25.2, 0, .46, .32, 0)]), 'polish')]
    elif kind == 'bird':
        r = [(7.5, 2.3, .9), (12, 1.8, .6), (16, 1.28, .32), (BIRD_Y, BIRD_R, H18), (23, .6, H18), (26.4, .3, H18)]
        out = [root(1), root(-1), ('Conical beak', 1, G.rod([(y, m+q, 0, q) for y, q, m in r], n=40), 'polish'), ('Pyramidal beak', -1, G.rod([(y, -(m+q*.92), 0, q*.92) for y, q, m in r], square=.1), 'polish')]
    elif kind == 'tweed':
        h = RECT19[0]/2; rows = [(7.5, .9, 5.2, -2.1, 2.1), (12, .6, 4.3, -1.9, 1.9), (15.8, h, 3.1, -1.35, 1.35), (18, h, 2.7, -.89, .89), (24.8, h, 2.1, -.89, .89)]
        for s in (1, -1): out += [('Parallel torque blade', s, J(s, rows, r_in=.05, r_out=.35), 'polish')]
    elif kind == 'nance':
        h = H16; st = [(9.5, h, 2.7, -3, 3), (13, h, 1.8, -3, 3), (13.06, h, 1.5, -2.5, 2.5), (16, h, 1.3, -2.5, 2.5), (16.06, h, h+1, -2, 2), (19, h, h+1, -2, 2), (19.06, h, h+.92, -1.5, 1.5), (22.8, h, h+.85, -1.5, 1.5)]
        out = [('Beak base', 1, J(1, [(7.5, .9, 5.3, -2.1, 2.1), (10, .5, 4.3, -2.5, 2.5), (12, h+.02, 2.3, -2.6, 2.6)]), 'steel'),
               ('Four-step loop former 6/5/4/3 mm', 1, J(1, st, linear=True, r_in=.48, r_out=.48, tip=.15), 'polish'),
               ('Opposing jaw', -1, J(-1, [(7.5, .9, 5.3, -2.1, 2.1), (11, .45, 4.3, -2.5, 2.5), (14, h, 3.3, -2.2, 2.2), (17.6, h, 2.4, -1.75, 1.75), (22.8, h, 1.6, -1.25, 1.25)], r_in=.08, r_out=.6), 'polish')]
    elif kind == 'three':
        q = .5; c = q+H18
        out = [root(1), ('Central active prong', 1, G.rod([(7.5, 3.1, 0, 2.3), (13, 2.6, 0, 1.7), (18, 1.25, 0, .85), (THREE_Y, c, 0, q), (24, c-.05, 0, .42)]), 'polish'),
               ('Fork base', -1, J(-1, [(7.5, .9, 5.3, -2.2, 2.2), (11.5, 1.0, 4.7, -2.9, 2.9), (15, 1.1, 3.6, -2.9, 2.9)], tip=.5), 'polish')]
        for z in (-2.05, 2.05): out += [('Fork support prong', -1, G.rod([(12.5, -2.7, z*.86, 1.0), (17, -1.65, z, .85), (THREE_Y, -c, z, q), (24, -c+.05, z, .42)]), 'polish')]
    elif kind == 'omega':
        c = OMEGA_C; r = [1.91/2, 1.52/2, 1.14/2]; g = 2*H16+.03
        out = [root(1), ('Mandrel base', 1, G.rod([(7.5, 3.1, 0, 2.3), (10.5, 2.0, 0, 1.6), (12.4, c, 0, r[0])], tip=.05), 'polish'),
               ('Graduated mandrel 1.91/1.52/1.14 mm', 1, G.rod([(12.2, c, 0, r[0]), (16.4, c, 0, r[0]), (16.46, c, 0, r[1]), (19.7, c, 0, r[1]), (19.76, c, 0, r[2]), (23, c, 0, r[2])], linear=True, dense=4, n=40, tip=.12), 'polish'),
               ('Anvil neck', -1, J(-1, [(7.5, .9, 5.3, -2.1, 2.1), (10.5, .75, 4., -1.9, 1.9), (13.4, .62, 1.75, -1.3, 1.3)]), 'steel'),
               ('Concave anvil', -1, crescent([(12.3, r[0]+g+.1, .75), (12.6, r[0]+g, .85), (16.4, r[0]+g, .8), (16.46, r[1]+g, .95), (19.7, r[1]+g, .85), (19.76, r[2]+g, 1.0), (22.8, r[2]+g, .75), (23.1, r[2]+g+.1, .55)], c), 'polish')]
    elif kind == 'mathieu':
        m = .2; rows = [(7.5, .8, 3.9, -1.6, 1.6), (12, .5, 2.7, -1.25, 1.25), (17, m+.04, 1.6, -.85, .85), (23.3, m+.04, .82, -.42, .42)]
        for s in (1, -1): out += [('Slim serrated jaw', s, J(s, rows, r_out=.6), 'polish'), ('Fine serrations', s, ridges(s, m, 17.5, 23.1, .34, lambda y: 0., .4, .04), 'polish')]
    elif kind == 'crimp':
        m = RECT19[0]/2+.28
        for s in (1, -1):
            out += [('Crimping jaw', s, J(s, [(7.5, .9, 5.5, -2.4, 2.4), (12, .8, 4.9, -2.3, 2.3), (15.2, m, 3.6, -1.95, 1.95), (19.2, m, 2.8, -1.7, 1.7)], r_out=.8), 'polish')]
            for z in (-1.33, 1.33): out += [('Slot rail', s, G.box(*sorted((s*(RECT19[0]/2+.06), s*(m+.5))), 15.7, 19.1, z-.36, z+.36, .08), 'polish')]
    elif kind == 'debond':
        rows = [(7.5, .9, 5.2, -2.1, 2.1), (12, 1.0, 4.6, -2.05, 2.05, 8, -.3), (15.5, 1.5, 4.0, -1.95, 1.95, 30, -1.6), (18.3, 1.95, 3.2, -1.8, 1.8, 45, -4.0), (19.75, 1.82, 2.5, -1.65, 1.65, 45, -5.45), (20.3, 1.55, 1.70, -1.55, 1.55, 45, -6.0)]
        for s in (1, -1): out += [('Angulated wedge jaw', s, J(s, rows, tip=.05, r_in=.04, r_out=.5), 'polish')]
    return out


class Tool:
    """Library instrument: GLB (untouched file) + corrected working ends. arm(s) turned by -s*theta opens the beaks."""
    def __init__(self, kind, name=None):
        us = bpy.context.scene.unit_settings; keep_u = us.scale_length; us.scale_length = 1.; before = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=str(LIB/(FILES[kind]+'.glb'))); obs = [o for o in bpy.data.objects if o not in before]; us.scale_length = keep_u
        for a in list(bpy.data.actions):
            if 'EP01' not in a.name: bpy.data.actions.remove(a)
        self.kind = kind; self.name = name or kind; self.motion = empty('MOVE '+self.name); self.arm = {}; self.parts = {1: [], -1: [], 0: []}
        new = tips(kind); drop = []
        for o in obs:
            if o.type == 'EMPTY':
                o.animation_data_clear(); o.rotation_mode = 'XYZ'; o.rotation_euler = (0, 0, 0)
                if o.parent is None: o.scale = (1000,)*3; o.parent = self.motion; self.root = o
                else: self.arm[-1 if '-1' in o.name else 1] = o
        for o in obs:
            if o.type != 'MESH': continue
            if not o.name.startswith(KEEP) or (kind in ('distal', 'ligcut') and 'leaf' in o.name): drop.append(o); continue   # library leaf springs of 02/03 float free of the grips
            self._refine(o); s = {self.arm[1].name: 1, self.arm[-1].name: -1}.get(o.parent.name, 0); self.parts[s].append(o); o.name = f'{self.name} | {o.name}'
        for o in drop: bpy.data.objects.remove(o, do_unlink=True)
        for n, s, vf, m in new: self.parts[s].append(add_mesh(f'{self.name} | {n}', vf, m, self.arm[s], .001))

    @staticmethod
    def _refine(o):
        """Weld the split glTF vertices and smooth the 16-sided library lofts (shape kept, no silhouette change > 0.1 mm)."""
        me = o.data; bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        soft = o.name.startswith(('Grip', 'Forged', 'Cross', 'Return', 'Ratchet catch')); cl = bm.edges.layers.float.new('crease_edge')
        for e in bm.edges:
            if soft and len(e.link_faces) == 2 and e.calc_face_angle(0) > np.radians(62): e[cl] = .75
        bm.to_mesh(me); bm.free(); me.polygons.foreach_set('use_smooth', np.ones(len(me.polygons), bool))
        if hasattr(me, 'has_custom_normals') and me.has_custom_normals: me.normals_split_custom_set([(0, 0, 0)]*len(me.loops))
        if soft: mo = o.modifiers.new('Subdivision', 'SUBSURF'); mo.levels = 1; mo.render_levels = 1
        else:
            me.set_sharp_from_angle(angle=np.radians(35)); mo = o.modifiers.new('Edge', 'BEVEL'); mo.width = .00022; mo.segments = 3; mo.limit_method = 'ANGLE'; mo.angle_limit = np.radians(35)
        me.materials.clear(); me.materials.append(mat('polish' if o.name.startswith(('Hinge', 'Pivot', 'Cross')) else 'recess' if o.name.startswith('Screw') else 'steel'))

    def animate(self, N, place, theta, fixed=None):
        """place(f) -> 4x4 world<-tool; theta(f) rad per arm (or 2*theta on one arm when `fixed` arm rests on the wire)."""
        anim_matrix(self.motion, place, N)
        for s, a in self.arm.items():
            if s == fixed: a.rotation_euler = (0, 0, 0); continue
            k = 2 if fixed else 1
            anim_rotz(a, lambda f, s=s, k=k: -s*k*theta(f), N)


def frame(xt, yt, p_tool, p_world):
    """Rigid placement: tool X -> xt, tool Y -> yt (orthonormalised), tool point p_tool lands on p_world."""
    y = np.array(yt, float); y /= np.linalg.norm(y); x = np.array(xt, float); x -= y*(x@y); x /= np.linalg.norm(x); R = np.c_[x, y, np.cross(x, y)]
    M = np.eye(4); M[:3, :3] = R; M[:3, 3] = np.array(p_world, float)-R@np.array(p_tool, float); return M


def shift(M, d): M = M.copy(); M[:3, 3] += d; return M
def rot(axis, a, p=(0, 0, 0)): p = Vector(p); return np.array(Matrix.Translation(p)@Matrix.Rotation(a, 4, Vector(axis))@Matrix.Translation(-p))


# ------------------------------------------------------------------------------------------------ camera, light
def studio_env():
    """Procedural studio environment in the camera basis (x right, y up, z towards the camera): softboxes on graphite."""
    h, w = 256, 512; v = (np.arange(h)+.5)/h; u = (np.arange(w)+.5)/w; el = (v-.5)*np.pi; ph = -(u-.5)*2*np.pi
    P, E = np.meshgrid(ph, el); D = np.stack([np.cos(E)*np.cos(P), np.cos(E)*np.sin(P), np.sin(E)], -1); img = np.zeros((h, w, 3)); img[:] = np.array([.030, .032, .037])
    img += np.clip(D[..., 1:2], 0, 1)*np.array([.09, .095, .11]); img += (np.clip(D[..., 2:], 0, 1)**1.5*np.clip(.55+.45*D[..., 1:2]-.25*D[..., :1], 0, 1))*np.array([.46, .47, .50])  # broad dim front gradient: satin faces read as steel, not black

    def soft(c, up, hw, hh, col, e=.10):
        c = np.array(c, float); c /= np.linalg.norm(c); x = np.cross(up, c); x /= np.linalg.norm(x); y = np.cross(c, x); d = D@c; q = np.where(d > .05, d, .05)
        a, b = np.abs(D@x)/q, np.abs(D@y)/q; m = G.smooth((hw-a)/e+.5)*G.smooth((hh-b)/e+.5)*(d > .05); img[:] += m[..., None]*np.array(col)
    soft((-.85, .55, .55), (0, 1, 0), .42, .85, (5.2, 4.95, 4.6))          # key: large softbox, upper left front
    soft((.95, .15, .10), (0, 1, 0), .16, 1.1, (6.5, 6.8, 7.4))            # right strip: long edge highlight
    soft((.1, 1., -.25), (0, 0, 1), .9, .30, (4.2, 4.3, 4.6))              # top/back strip
    soft((-.7, -.1, -.9), (0, 1, 0), .16, .9, (4.0, 4.3, 5.0))             # rear-left rim
    soft((.35, .35, 1.), (0, 1, 0), .55, .18, (1.5, 1.5, 1.5))             # front fill bar
    soft((.7, -.75, -.25), (0, 1, 0), .30, .22, (3.4, 1.55, .35))          # brand amber kicker, low right
    px = np.ones((h, w, 4), 'f4'); px[..., :3] = img
    im = bpy.data.images.new('studio_env', w, h, float_buffer=True); im.colorspace_settings.name = 'Linear Rec.709'; im.pixels.foreach_set(px.ravel()); im.pack(); return im


def cam_basis(d, up):
    d = np.array(d, float); d /= np.linalg.norm(d); up = np.array(up, float); r = np.cross(up, d); r /= np.linalg.norm(r); return np.c_[r, np.cross(d, r), d]


def camera(N, a, b=None, pulses=(), ap=1.1, env=None, ease=None, strength=1.):
    """a, b = dict(t=target, d=direction to camera, up, H=frame height mm at the target). Eased a -> b; pulses = impact frames."""
    sc = bpy.context.scene; cd = bpy.data.cameras.new('CAM'); cam = bpy.data.objects.new('CAM', cd); sc.collection.objects.link(cam); sc.camera = cam
    cd.sensor_fit = 'VERTICAL'; cd.sensor_height = 180; cd.lens = 350; cd.clip_start = 1; cd.clip_end = 2000; b = {**a, **(b or {})}; ease = ease or (lambda f: 1-(1-min(max(f/(N-1), 0), 1))**1.8)
    Ma, Mb = (Matrix(cam_basis(q['d'], q['up']).tolist()).to_quaternion() for q in (a, b)); dist = []

    def place(f):
        t = min(max(ease(f), 0.), 1.); H = np.exp(np.log(a['H'])*(1-t)+np.log(b['H'])*t); jit = np.zeros(3)
        for p in pulses:
            if f >= p: k = np.exp(-(f-p)/3.); H *= 1-.05*k; jit += np.array([np.sin((f-p)*2.6), np.cos((f-p)*3.1), 0])*.006*H*k
        R = np.array(Ma.slerp(Mb, t).to_matrix()); T = np.array(a['t'])*(1-t)+np.array(b['t'])*t; D = H*cd.lens/180; M = np.eye(4); M[:3, :3] = R; M[:3, 3] = T+R@jit+R[:, 2]*D; dist.append(D); return M
    anim_matrix(cam, place, N); cd.dof.use_dof = True; _fc(cd, 'dof.focus_distance', 0, range(-1, N+1), dist); cd.dof.aperture_fstop = cd.lens*.001/ap*1.
    w = bpy.data.worlds.new('Graphite studio'); sc.world = w; w.use_nodes = True; w.cycles.sampling_method = 'NONE'; nt = w.node_tree; tc = nt.nodes.new('ShaderNodeTexCoord'); mp = nt.nodes.new('ShaderNodeMapping'); e = nt.nodes.new('ShaderNodeTexEnvironment')
    e.image = studio_env(); R = Matrix(cam_basis((env or a)['d'], (env or a)['up']).tolist()); mp.inputs['Rotation'].default_value = R.transposed().to_euler('XYZ')
    nt.links.new(tc.outputs['Generated'], mp.inputs['Vector']); nt.links.new(mp.outputs[0], e.inputs['Vector']); nt.links.new(e.outputs[0], nt.nodes['Background'].inputs[0]); nt.nodes['Background'].inputs[1].default_value = strength
    return cam
