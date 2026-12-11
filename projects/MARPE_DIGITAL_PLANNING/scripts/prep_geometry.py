"""Film geometry for MARPE_DIGITAL_PLANNING (trimesh). Inputs: case_local/input + registration. Outputs case_local/build:
  maxilla.bin/json  — original pre-treatment scan, full resolution (no decimation, no smoothing), scan frame (mm, y up,
                      occlusal -y, anterior +z), per-vertex: tooth mask (crease-bounded geodesic labelling), palate mask,
                      T-zone weight (soft, surface-following), side (left/right of the mid-sagittal plane), scan order.
  part_*.bin        — CAD components 1..7 moved rigidly into the scan frame with inv(T_scan_to_cad) (no scale, no edit).
  case.json         — screw axes (tip / head / entry point on the scan surface), jackscrew axis, midline, landmarks.
Debris components (19 and 2 faces) are reported and not used."""
import json, numpy as np, trimesh
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import dijkstra
from pathlib import Path
R = Path(__file__).resolve().parents[1] / 'case_local'
B = R / 'build'; B.mkdir(exist_ok=True)
T = np.array(json.load(open(R / 'registration/T_scan_to_cad.json'))['T_scan_to_cad']); Ti = np.linalg.inv(T)

def save(name, m, attrs=None):
    v = m.vertices.astype('<f4'); f = m.faces.astype('<u4')
    meta = dict(nv=len(v), nf=len(f), attrs={})
    with open(B / f'{name}.bin', 'wb') as fh:
        fh.write(v.tobytes()); fh.write(f.tobytes())
        for k, a in (attrs or {}).items():
            a = np.asarray(a, '<f4').reshape(len(v), -1); meta['attrs'][k] = a.shape[1]; fh.write(a.tobytes())
    return meta

s = trimesh.load(R / 'input/maxilla_pre.stl'); s.merge_vertices()
v, F = s.vertices, s.faces
case = dict(units='mm', frame='scan: +y up (occlusal -y), +z anterior; appliance moved by inv(T_scan_to_cad)')

# ---- teeth / gingiva: geodesic labelling on the face graph, concave creases (gingival margin) are expensive ------
adj = s.face_adjacency; ang = s.face_adjacency_angles; convex = s.face_adjacency_convex
cent = s.triangles_center; L = np.linalg.norm(cent[adj[:, 0]] - cent[adj[:, 1]], axis=1)
conc = np.where(convex, 0.0, ang)
w = L * (1.0 + 60.0 * np.clip(conc - 0.06, 0, None) ** 1.2 * 6)
G = coo_matrix((np.r_[w, w], (np.r_[adj[:, 0], adj[:, 1]], np.r_[adj[:, 1], adj[:, 0]])), shape=(len(F),) * 2).tocsr()
ymin = v[:, 1].min()
# arch ring: horizontal distance from the palate centre line, to separate the palate vault from the dentition
seed_t = np.where(cent[:, 1] < ymin + 1.6)[0]
seed_g = np.where(cent[:, 1] > ymin + 12.5)[0]
dt = dijkstra(G, indices=seed_t, min_only=True); dg = dijkstra(G, indices=seed_g, min_only=True)
tooth_f = dt < dg
# clean: tiny islands -> flip (face components by label)
def islands(mask, minf):
    sub = adj[mask[adj[:, 0]] & mask[adj[:, 1]]]
    from scipy.sparse.csgraph import connected_components
    g = coo_matrix((np.ones(len(sub)), (sub[:, 0], sub[:, 1])), shape=(len(F),) * 2)
    n, lab = connected_components(g, directed=False)
    cnt = np.bincount(lab[mask], minlength=n)
    small = mask & (cnt[lab] < minf); return small
for _ in range(2):
    tooth_f[islands(tooth_f, 400)] = False; tooth_f[islands(~tooth_f, 400)] = True
vt = np.zeros(len(v)); np.add.at(vt, F[tooth_f].ravel(), 1); vc = np.bincount(F.ravel(), minlength=len(v))
tooth_v = vt / np.maximum(vc, 1)
# soften the boundary by ~0.35 mm (vertex neighbour averaging, 3 passes) — shading only, geometry untouched
nb = s.vertex_neighbors
def smooth_attr(a, k):
    for _ in range(k): a = np.array([0.5 * a[i] + 0.5 * a[n].mean() if len(n) else a[i] for i, n in enumerate(nb)])
    return a
tooth_v = smooth_attr(tooth_v, 3)
case['segmentation'] = dict(method='crease-weighted geodesic labelling (two-source Dijkstra on the face graph)',
    tooth_faces=int(tooth_f.sum()), gingiva_faces=int((~tooth_f).sum()), note='display mask only (enamel vs soft-tissue material), not a clinical segmentation')

# ---- midline (mid-sagittal plane x = x0): symmetric fit of the arch (mirror ICP-lite on vertices) --------------
from scipy.spatial import cKDTree
kd = cKDTree(v); x0 = float(np.median(v[:, 0]))
for _ in range(15):
    mir = v.copy(); mir[:, 0] = 2 * x0 - mir[:, 0]
    d, i = kd.query(mir[::7]); ok = d < np.percentile(d, 80)
    x0 = float(np.mean((v[::7][ok, 0] + v[i[ok], 0]) / 2))
case['midline_x'] = x0

# ---- appliance components into the scan frame ------------------------------------------------------------------
names = {1: 'screw_1', 2: 'screw_2', 3: 'screw_3', 4: 'screw_4', 5: 'frame_a', 6: 'frame_b', 7: 'expander'}
parts, metas = {}, {}
for i, n in names.items():
    c = trimesh.load(R / f'audit/comp_{i:02d}.stl'); c.apply_transform(Ti); c.merge_vertices(); parts[n] = c
for n in ['frame_a', 'frame_b']:   # name the frame halves by side
    pass
side = lambda c: 'R' if c.centroid[0] < x0 else 'L'   # viewer's left/right is not claimed clinically; keys only
case['parts'] = {}
for n, c in parts.items():
    metas[n] = save(f'part_{n}', c); case['parts'][n] = dict(faces=int(len(c.faces)), centroid=c.centroid.round(3).tolist(),
        side='-x' if c.centroid[0] < x0 else '+x', watertight=bool(c.is_watertight), volume_mm3=round(float(c.volume), 2))

# ---- screw axes: PCA, tip = thin end; entry = first hit of the axis with the scan surface from the head -----------
TRI = s.triangles
def ray_hits(o, d):   # vectorised Moller-Trumbore over all triangles (no rtree dependency)
    e1 = TRI[:, 1] - TRI[:, 0]; e2 = TRI[:, 2] - TRI[:, 0]; pv = np.cross(d, e2); det = (e1 * pv).sum(1)
    ok = np.abs(det) > 1e-12; inv = np.where(ok, 1 / np.where(ok, det, 1), 0); tv = o - TRI[:, 0]
    u = (tv * pv).sum(1) * inv; q = np.cross(tv, e1); w = (q * d).sum(1) * inv; t = (q * e2).sum(1) * inv
    m = ok & (u >= 0) & (w >= 0) & (u + w <= 1) & (t > 0); return [o + d * ti for ti in t[m]]
case['screws'] = {}
for n in ['screw_1', 'screw_2', 'screw_3', 'screw_4']:
    c = parts[n]; cc = c.vertices.mean(0); w_, V = np.linalg.eigh(np.cov((c.vertices - cc).T)); a = V[:, -1]
    p = (c.vertices - cc) @ a; lo, hi = p.min(), p.max()
    rad = lambda m: np.linalg.norm((c.vertices[m] - cc) - np.outer(p[m], a), axis=1)
    if rad(p < lo + 1.5).max() < rad(p > hi - 1.5).max(): a, lo, hi = -a, -hi, -lo   # a points head -> tip
    p = (c.vertices - cc) @ a
    head = cc + a * p.min(); tip = cc + a * p.max()
    loc = ray_hits(head - a * 5, a)
    ts = sorted(((x - head) @ a, x.tolist()) for x in loc)
    # threaded segment: radius profile along the axis (major radius per 0.25 mm slice)
    prof = []
    for t0 in np.arange(p.min(), p.max(), 0.25):
        m = (p >= t0) & (p < t0 + 0.25); prof.append(round(float(rad(m).max()), 3) if m.any() else 0)
    case['screws'][n] = dict(head=head.round(3).tolist(), tip=tip.round(3).tolist(), axis_head_to_tip=a.round(5).tolist(),
        length_cad_mm=round(float(p.max() - p.min()), 2), surface_hits=[[round(t, 2), np.round(x, 3).tolist()] for t, x in ts],
        side='-x' if cc[0] < x0 else '+x', radius_profile_0_25mm=prof,
        tilt_from_vertical_deg=round(float(np.degrees(np.arccos(abs(a[1])))), 1))
# expander axis (long PCA axis of the jackscrew body)
c = parts['expander']; cc = c.vertices.mean(0); w_, V = np.linalg.eigh(np.cov((c.vertices - cc).T))
case['expander'] = dict(centre=cc.round(3).tolist(), axis=V[:, -1].round(4).tolist(), extents=c.extents.round(2).tolist())

# ---- palate mask (palatal soft tissue inside the arch) and T-zone weight (surface-following, soft) --------------
# palate = gingiva faces whose normal points down (toward the mouth) and lie medial to the dentition ring
vn = s.vertex_normals
teeth_pts = v[tooth_v > 0.5]
ring_kd = cKDTree(teeth_pts[:, [0, 2]])
dist_ring = ring_kd.query(v[:, [0, 2]])[0]
inside = np.zeros(len(v), bool)
# medial test: closer to the midline than the dentition at the same AP level
for zb in np.arange(v[:, 2].min(), v[:, 2].max(), 1.0):
    m = (v[:, 2] >= zb) & (v[:, 2] < zb + 1); mt = (teeth_pts[:, 2] >= zb - 1) & (teeth_pts[:, 2] < zb + 2)
    if mt.sum() < 20: continue
    xl = np.percentile(teeth_pts[mt, 0][teeth_pts[mt, 0] < x0], 85) if (teeth_pts[mt, 0] < x0).sum() > 10 else -1e9
    xr = np.percentile(teeth_pts[mt, 0][teeth_pts[mt, 0] > x0], 15) if (teeth_pts[mt, 0] > x0).sum() > 10 else 1e9
    inside |= m & (v[:, 0] > xl) & (v[:, 0] < xr)
palate = inside & (tooth_v < 0.5) & (vn[:, 1] < 0.2)
pal = smooth_attr(palate.astype(float), 4)
# landmarks along the midline palate: incisive papilla region = most anterior palatal midline point
mid = palate & (np.abs(v[:, 0] - x0) < 1.5)
zs = v[mid, 2]; z_ant = float(np.percentile(zs, 98)); z_post = float(np.percentile(zs, 2))
s1, s2, s3, s4 = (case['screws'][k] for k in ['screw_1', 'screw_2', 'screw_3', 'screw_4'])
z_par = float(np.mean([s1['surface_hits'][0][1][2], s2['surface_hits'][0][1][2]])) if s1['surface_hits'] and s2['surface_hits'] else 0
# T-zone (Wilmes): paramedian anterior palate behind the papilla (horizontal bar) + midline strip posteriorly (stem).
# Soft orientation zone only: weight from distance to two surface-projected segments. NOT a bone-thickness map.
bar_z = z_par; bar_half = 9.0; stem_z0, stem_z1 = bar_z, bar_z - 16.0
dx = np.abs(v[:, 0] - x0)
# organic zone: the paramedian 'bar' follows the arch (bends posteriorly laterally), soft edges modulated by low-frequency
# noise; the median 'stem' tapers posteriorly. Restricted to palatal soft tissue and smoothed on the mesh.
rng = np.random.default_rng(3); kz = rng.normal(size=(6, 3)); ph = rng.uniform(0, 6.28, 6)
nz = sum(np.sin(v @ (k * 0.18) + p_) for k, p_ in zip(kz, ph)) / 6.0
zc_bar = bar_z - 0.045 * dx ** 2
d_bar = np.hypot(np.clip(dx - bar_half, 0, None) / 3.5, (v[:, 2] - zc_bar) / 4.2)
zc = np.clip(v[:, 2], stem_z1, stem_z0); wst = np.interp(v[:, 2], [stem_z1, stem_z0], [2.2, 3.6])
d_stem = np.hypot(dx / wst, (v[:, 2] - zc) / 3.0)
tz = np.exp(-np.minimum(d_bar, d_stem) ** 2 * (1.0 + 0.35 * nz)) * pal
tz = smooth_attr(tz, 6)
case['tzone'] = dict(note='schematic orientation zone after Wilmes (T-zone), projected on the patient surface; not bone thickness',
    bar_z=bar_z, bar_half_width=bar_half, stem=[stem_z0, stem_z1], z_papilla_region=z_ant, z_posterior_palate=z_post)
order = (v[:, 2] - v[:, 2].min()) / np.ptp(v[:, 2])   # anterior-posterior parameter for the scan build-up
sidev = (v[:, 0] > x0).astype(float)
metas['maxilla'] = save('maxilla', s, dict(tooth=tooth_v, palate=pal, tzone=tz, side=sidev, order=order))
# rigid halves for the expansion demo: faces assigned by centroid side, vertices duplicated (no face is stretched)
A = dict(tooth=tooth_v, palate=pal, tzone=tz, order=order)
fside = s.triangles_center[:, 0] > x0
for nm, fm in [('maxilla_m', ~fside), ('maxilla_p', fside)]:
    sub = s.submesh([np.where(fm)[0]], append=True, repair=False)
    used = np.unique(F[fm]); remap = {o: i for i, o in enumerate(used)}
    metas[nm] = save(nm, trimesh.Trimesh(v[used], np.vectorize(remap.get)(F[fm]), process=False), {k: a[used] for k, a in A.items()})
case['maxilla'] = dict(faces=int(len(F)), verts=int(len(v)), bounds=s.bounds.round(3).tolist())
# face-side split for the expansion demo: by face centroid (no face is cut or stretched)
case['split'] = dict(plane='x = midline_x', by='vertex side attribute (rigid halves, per-vertex side; faces straddling the plane follow their vertices)')
case['meta'] = metas
json.dump(case, open(B / 'case.json', 'w'), indent=1)
print(json.dumps({k: case[k] for k in ['midline_x', 'segmentation', 'tzone', 'expander']}, indent=1))
for k, sc in case['screws'].items(): print(k, sc['side'], sc['length_cad_mm'], sc['tilt_from_vertical_deg'], 'hits', [h[0] for h in sc['surface_hits']], 'head', sc['head'], 'tip', sc['tip'])
