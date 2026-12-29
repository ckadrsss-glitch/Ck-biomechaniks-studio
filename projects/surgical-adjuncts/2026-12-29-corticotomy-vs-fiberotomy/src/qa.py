"""Geometry QA (Blender BVH): scalpel and piezo insert vs teeth / bone crest, moving canine vs neighbours and groove. -> docs/qa_geometry.json"""
from film import *
from mathutils.bvhtree import BVHTree
R = {}; sc = reset((108, 192), .2, 1)
def bvh(n): d = np.load(G / f'{n}.npz'); return BVHTree.FromPolygons(d['v'].tolist(), d['f'].tolist()), d['v']
TB = {k: bvh(f't{k}') for k in (45, 44, 43, 42, 41)}
def world(o): M = np.array(o.matrix_world); v = np.array([q.co for q in o.data.vertices]); return (np.c_[v, np.ones(len(v))] @ M.T)[:, :3] / S
def sd(tree, p): c, n, _, d = tree.find_nearest(Vector(p)); return d if (Vector(p) - c).dot(n) >= 0 else -d
p = S6(); p.setup(sc); bone = bvh('A_bone')[0]; mt, mb = 9., 9.; where = {}
for t in np.arange(S6.A1[0], S6.A2[1] + .01, .1):
    if S6.A1[1] < t < S6.A2[0]: continue
    p.upd(sc, float(t)); bpy.context.view_layer.update()
    for o in p.sc.children:
        v = world(o); v = v[v[:, 1] < 16]
        if o.name.startswith('blade'):                          # add edge samples
            v = np.vstack([v] + [v[:-1] * (1 - q) + v[1:] * q for q in (.33, .66)])
        for x in v:
            for k in TB:
                d = sd(TB[k][0], x)
                if d < where.get(k, (9,))[0]: where[k] = (round(d, 2), round(float(t), 1), o.name, x.round(1).tolist())
            mb = min(mb, sd(bone, x))
R['scalpel_min_clearance_to_teeth_mm'] = where; R['scalpel_min_clearance_to_bone_mm'] = round(mb, 2)
gr = json.load(open(G / 'E_grooves.json'))[0]; L = np.array(gr['path']); fl = L[:, :3] - L[:, 3:] * 1.25; sc = reset((108, 192), .2, 1); q = S4R(); q.setup(sc); q.upd(sc, 6.0); v = TB[43][1]; vm = (np.c_[v, np.ones(len(v))] @ q.M.T)[:, :3]
R['S4_moved_canine_to_groove_floor_mm'] = round(float(np.sqrt(((vm[None, ::3] - fl[:, None]) ** 2).sum(-1)).min()), 2)
R['S4_moved_canine_to_45_mm'] = round(min(sd(TB[45][0], x) for x in vm[::3]), 2); R['S4_moved_canine_apex_shift_mm'] = round(float(np.linalg.norm((vm - v)[v[:, 1].argmin()])), 2)
R['S2_groove_floor_to_root_mm'] = [round(g['clearance'], 2) for g in json.load(open(G / 'A_grooves.json'))]
F = Fibers(); b0 = [sd(bone, x) for q_ in F.F for x in F.line(q_, 0, ROT0, 0)]; t0 = [sd(TB[43][0], x) for q_ in F.F for x in F.line(q_, 0, ROT0, 0)[2:]]
R['fibres_vs_bone_min_mm'] = round(min(b0), 2); R['fibres_inside_bone_share'] = round(float(np.mean(np.array(b0) < -.05)), 3); R['fibres_inside_root_share_excl_anchor'] = round(float(np.mean(np.array(t0) < -.05)), 3)
print(json.dumps(R, indent=1)); json.dump(R, open(Path(__file__).resolve().parents[1] / 'docs/qa_geometry.json', 'w'), indent=1)
# ---- brackets and wire (S5): wire surface vs crowns, wire vs slot centres, bracket base seated on enamel
br = json.load(open(G / 'brackets.json')); wr = .2; cl_, sl_, B_ = {}, {}, {}
for r in (-38, -20, 0):
    W_ = wire_pts(r); W_ = np.vstack([W_[:-1] * (1 - q) + W_[1:] * q for q in (0, .25, .5, .75)]); I = np.linalg.inv(rot(UP43, r, O43))
    for k in TB:
        X = (np.c_[W_, np.ones(len(W_))] @ I.T)[:, :3] if k == 43 else W_
        cl_[k] = round(min(cl_.get(k, 9), min(sd(TB[k][0], x) for x in X) - wr), 2)
        s_ = np.array(br[str(k)]['slot']); sl_[k] = round(max(sl_.get(k, 0), float(np.linalg.norm(X - s_, axis=1).min())), 2)
for k in TB:
    v = np.load(G / f'br{k}.npz')['v']; q = [sd(TB[k][0], x) for x in v[:: max(1, len(v) // 1500)]]; B_[k] = [round(min(q), 2), round(max(q), 2)]
R.update(S5_wire_to_crown_min_mm=cl_, S5_wire_axis_to_slot_centre_max_mm=sl_, bracket_vertex_distance_to_crown_min_max_mm=B_)
print(json.dumps({k: R[k] for k in list(R)[-3:]})); json.dump(R, open(Path(__file__).resolve().parents[1] / 'docs/qa_geometry.json', 'w'), indent=1)
