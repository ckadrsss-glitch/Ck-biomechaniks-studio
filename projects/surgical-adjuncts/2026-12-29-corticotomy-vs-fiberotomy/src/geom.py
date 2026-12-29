"""Geometry for CORTICOTOMY vs FIBEROTOMY. Output: outputs/csf/geo/*.npz (git-ignored, reproducible).
Teeth: Z-Anatomy library teeth (unchanged shape). PDL / bone / gingiva: BUILT here from the real roots and the CEJ line
(library bone is an open shell without sockets, library gingiva has no papillae) -> ILLUSTRATIVE.
Frame: mm, origin = CEJ centre of 43, +Y occlusal, +Z buccal of 43, +X mesial of 43."""
import sys, json
from pathlib import Path
ROOT = Path(__file__).resolve().parents[4]
sys.path[:0] = [str(ROOT / 'engines' / d) for d in ('dental-anatomy', 'common', 'aligner')]
import numpy as np, trimesh, pyvista as pv
from scipy import ndimage
from scipy.spatial import cKDTree
import ck_anatomy as A, ck_aligner as AL

G = ROOT / 'outputs/csf/geo'; G.mkdir(parents=True, exist_ok=True)
SEG = [46, 45, 44, 43, 42, 41, 31, 32, 33]
CREST = 1.8      # crest below CEJ, mm - ILLUSTRATIVE display value
rng = np.random.default_rng(7)

def save(name, m, **kw):
    np.savez(G / f'{name}.npz', v=np.asarray(m.vertices, np.float32), f=np.asarray(m.faces, np.int32), **kw)
    print(name, len(m.faces), m.bounds.round(1).tolist(), flush=True)

def contour(v, lo, h, keep=True):
    g = pv.ImageData(dimensions=v.shape, spacing=(h,) * 3, origin=lo)
    g.point_data['f'] = v.ravel(order='F').astype(np.float32)
    s = g.contour([0.0], scalars='f', method='flying_edges').triangulate()
    if keep: s = s.connectivity('largest').extract_surface(algorithm='dataset_surface').triangulate() if s.n_points else s
    m = trimesh.Trimesh(np.asarray(s.points), s.faces.reshape(-1, 4)[:, 1:], process=True)
    if m.volume < 0: m.invert()
    return m

def smin(a, b, k):
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1)
    return b * (1 - h) + a * h - k * h * (1 - h)

# ---- teeth in the film frame -------------------------------------------------------------------------------------
ctx = A.load_ds_context()
T = A.load_ds_dentition(SEG, ctx)
fr = T[43].frame(); up = np.array([0, 1., 0])
z = fr['buccal'].copy(); z[1] = 0; z /= np.linalg.norm(z)
R = np.stack([np.cross(up, z), up, z])
o = T[43].axis_point(T[43].cej_y_mm)
M = np.eye(4); M[:3, :3] = R; M[:3, 3] = -R @ o
# setup correction: atlas neighbours interpenetrate at the contacts; slide teeth away from 43 along the arch until the
# contact is clean (rigid translation only, shapes untouched)
SH = {k: np.zeros(3) for k in SEG}
def _solid(k, d=0): m = T[k].mesh(); m.apply_transform(M); m.apply_translation(SH[k] + d); return m
def _vol(a, b): x = trimesh.boolean.intersection([a, b], engine='manifold', check_volume=False); return float(x.volume) if len(x.faces) else 0.0
for ch in ([43, 44, 45, 46], [43, 42, 41, 31, 32, 33]):
    for a_, b_ in zip(ch, ch[1:]):
        SH[b_] = SH[a_].copy(); A0 = _solid(a_); dv = _solid(b_).centroid - A0.centroid; dv[1] = 0; dv /= np.linalg.norm(dv)
        for j in range(40):
            if _vol(A0, _solid(b_, dv * 0.05 * j)) < 0.002: break
        SH[b_] = SH[b_] + dv * (0.05 * j + 0.05); print('contact', a_, b_, 'shift', round(0.05 * j + 0.05, 2))
teeth, frames, cejpts, D = {}, {}, {}, {}
for k, t in T.items():
    m = _solid(k)
    m = trimesh.Trimesh(*trimesh.remesh.subdivide(m.vertices, m.faces)) if len(m.faces) < 9000 else m
    f = t.frame(); a, b, d = (R @ f[q] for q in ('apical', 'buccal', 'distal'))
    org = (M @ np.r_[t.axis_point(t.cej_y_mm), 1])[:3] + SH[k]
    L = A.load_layered_tooth(k); en, ce = L['enamel'], L['cementum']
    for q in (en, ce): q.apply_transform(M); q.apply_translation(SH[k])
    de, dc = cKDTree(en.vertices).query(m.vertices)[0], cKDTree(ce.vertices).query(m.vertices)[0]
    h = -(m.vertices - org) @ a                       # height above CEJ centre, + occlusal
    s = np.clip(dc - de, -1.2, 1.2)
    s = np.where(h > 5, 1.2, np.where(h < -5, -1.2, s))
    # smooth on the surface
    adj = m.edges_unique; n = len(m.vertices)
    from scipy.sparse import coo_matrix
    W = coo_matrix((np.ones(len(adj) * 2), (np.r_[adj[:, 0], adj[:, 1]], np.r_[adj[:, 1], adj[:, 0]])), (n, n)).tocsr()
    deg = np.asarray(W.sum(1)).ravel()
    for _ in range(12): s = 0.5 * s + 0.5 * (W @ s) / deg
    # CEJ curve h(phi) from the enamel/cementum boundary, low-order Fourier fit (smooth line)
    e1, e2 = b - a * (a @ b), None; e1 /= np.linalg.norm(e1); e2 = np.cross(a, e1)
    q = m.vertices - org; ph = np.arctan2(q @ e2, q @ e1)
    sel = np.abs(s) < 0.12
    B = lambda p: np.stack([np.ones_like(p), np.cos(p), np.sin(p), np.cos(2 * p), np.sin(2 * p)], -1)
    c, *_ = np.linalg.lstsq(B(ph[sel]), h[sel], rcond=None)
    hc = B(ph) @ c
    res = float(np.std(h[sel] - B(ph[sel]) @ c))
    mask = np.clip((h - hc) / 0.35 + 0.5, 0, 1)       # 0 cementum .. 1 enamel
    # radial profile r(phi, height above local CEJ) for fibres
    PH = np.linspace(-np.pi, np.pi, 73); HH = np.arange(-4, 3.01, 0.25)
    pd = pv.make_tri_mesh(np.asarray(m.vertices, float), np.asarray(m.faces))
    dirs = np.cos(PH)[:, None] * e1 + np.sin(PH)[:, None] * e2
    prof = np.zeros((73, len(HH)))
    for j, hh in enumerate(HH):
        base = org - a * ((B(PH) @ c) + hh)[:, None]
        far = base + dirs * 12
        for i_ in range(73):
            q_, _ = pd.ray_trace(far[i_], base[i_] - dirs[i_] * 0.01, first_point=True)
            prof[i_, j] = np.linalg.norm(q_ - base[i_]) if len(q_) else 0
    save(f't{k}', m, enamel=mask.astype(np.float32))
    teeth[k] = m; P = org - a * (B(PH) @ c)[:, None] + dirs * prof[:, [16]]
    cejpts[k] = P
    frames[k] = dict(org=org.tolist(), up=(-a).tolist(), buccal=e1.tolist(), e2=e2.tolist(), distal=d.tolist(), cej_coef=c.tolist(),
                     prof=prof.round(3).tolist(), PH=PH.tolist(), HH=HH.tolist(),
                     root_len=float(h.max() * 0 - h.min()), crown=float(h.max()), cej_fit_sd=res)
    print(k, 'CEJ fit sd', round(res, 2), 'crown', round(h.max(), 1), 'root', round(-h.min(), 1))
json.dump(frames, open(G / 'frames.json', 'w'))

# ---- arch curve: s (mesial +), n (buccal +) ----------------------------------------------------------------------
C = np.array([frames[k]['org'] for k in SEG])[:, [0, 2]]
from scipy.interpolate import CubicSpline
u = np.r_[0, np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))]
cs = CubicSpline(u, C); uu = np.linspace(-6, u[-1] + 6, 900); cur = cs(uu)
tan = np.gradient(cur, uu, axis=0); tan /= np.linalg.norm(tan, axis=1)[:, None]
nor = np.stack([-tan[:, 1], tan[:, 0]], 1)
if nor[np.argmin(abs(uu - u[3]))][1] < 0: nor = -nor
np.savez(G / 'arch.npz', uu=uu, cur=cur, nor=nor, u=u, seg=SEG)

def fields(keys, lo, hi, h, skip_socket=()):
    """grid coordinates, s, n, per-tooth distances, CEJ height map, crest map"""
    ax = [np.arange(lo[i], hi[i], h) for i in range(3)]
    X, Y, Z = np.meshgrid(*ax, indexing='ij'); xz = np.stack([X[:, 0], Z[:, 0]], -1)     # (nx,nz,2)
    d, i = cKDTree(cur).query(xz)
    n = ((xz - cur[i]) * nor[i]).sum(-1); s = uu[i]
    P = np.vstack([cejpts[k] for k in keys]); own = np.repeat(keys, 73)
    dd = np.linalg.norm(xz[..., None, :] - P[:, [0, 2]], axis=-1)
    w = 1 / (dd ** 2 + 0.25) ** 2
    yc = (w * P[:, 1]).sum(-1) / w.sum(-1)
    yc = ndimage.gaussian_filter(yc, 0.7 / h)
    return ax, X, Y, Z, s, n, yc

def tooth_sdf(k, lo, shape, h, coarse=2):
    m = teeth[k]; vg = m.voxelized(h).fill(); ins = np.zeros(shape, bool)
    ij = np.round((vg.points - lo) / h).astype(int); ij = ij[(ij >= 0).all(1) & (ij < shape).all(1)]; ins[tuple(ij.T)] = True
    dt = ndimage.distance_transform_edt(~ins) * h - h / 2; di = ndimage.distance_transform_edt(ins) * h - h / 2
    return ndimage.gaussian_filter(np.where(ins, -di, dt).astype(np.float32), 0.7)

def noise(X, Y, Z, scale, seed, n=26):
    r = np.random.default_rng(seed); q = r.normal(size=(n, 3)); q /= np.linalg.norm(q, axis=1)[:, None]
    f = np.zeros(X.shape, np.float32)
    for a in q: f += np.cos((a[0] * X + a[1] * Y + a[2] * Z) * (2 * np.pi / scale) + r.uniform(0, 6.28)).astype(np.float32)
    return f * np.sqrt(2 / n)

def build(tag, keys, lo, hi, h, base_y, sec=None, pdl_only=()):
    """bone (solid), bone_sec / ging_sec (labial half removed, cancellous pores visible), gingiva, per-tooth PDL"""
    lo, hi = np.array(lo, float), np.array(hi, float)
    ax, X, Y, Z, s2, n2, yc2 = fields([k for k in keys], lo, hi, h)
    sh = X.shape; S = s2[:, None, :]; N = n2[:, None, :]; yc = yc2[:, None, :]
    dT = {k: tooth_sdf(k, lo, sh, h) for k in keys}
    dall = np.min([dT[k] for k in keys], 0)
    # bone: slab following the arch, smooth union with root eminences, below a scalloped crest
    depth = np.clip((yc - CREST) - Y, 0, 30)
    # lateral position of the root axes at each level: ridge and section surface follow the real root inclination
    ys = np.arange(lo[1], hi[1] + 1, 1.0); A_, S_ = [], []
    for k in keys:
        f = frames[k]; o_, u_ = np.array(f['org']), np.array(f['up'])
        t_ = np.clip((ys - o_[1]) / u_[1], -f['root_len'], f['crown']); q = o_ + u_ * t_[:, None]
        _, i_ = cKDTree(cur).query(q[:, [0, 2]]); A_.append(((q[:, [0, 2]] - cur[i_]) * nor[i_]).sum(1)); S_.append(uu[i_])
    A_, S_ = np.array(A_), np.array(S_)                         # (teeth, levels)
    NC = np.zeros((sh[0], len(ys), sh[2]), np.float32)
    for j in range(len(ys)):
        w = 1 / ((s2[..., None] - S_[:, j]) ** 2 + 1.5) ** 2; NC[:, j] = (w * A_[:, j]).sum(-1) / w.sum(-1)
    NC = ndimage.gaussian_filter(NC, (1 / h, 1, 1 / h)); jf = np.interp(ax[1], ys, np.arange(len(ys))); j0 = np.floor(jf).astype(int); j1 = np.minimum(j0 + 1, len(ys) - 1); fr_ = (jf - j0)[None, :, None]
    ncut = NC[:, j0] * (1 - fr_) + NC[:, j1] * fr_
    half = 3.0 + 0.12 * depth
    slab = np.abs(N - ncut * 0.85) - half
    roots = dall - 1.15
    b = smin(slab, roots, 1.6).astype(np.float32)
    top = (Y - (yc - CREST)) * 0.9
    k = 0.8; bone = np.asarray(-smin(-b, -top, k), np.float32)
    bone = np.maximum(bone, base_y - Y)
    bone = ndimage.gaussian_filter(bone, 0.12 / h)
    ends = np.maximum(lo[0] + 1 - X, X - (hi[0] - 1)); zend = np.maximum(lo[2] + 1 - Z, Z - (hi[2] - 1))
    cut = np.maximum(ends, zend)
    save(f'{tag}_bone', contour(np.maximum(bone, cut), lo, h))
    if pdl_only:
        nn = (N - ncut - sec).astype(np.float32)
        for k_ in pdl_only:
            p = np.maximum(dT[k_] - 0.30, Y - (yc - CREST + 0.25)); save(f'A_pdl{k_}', contour(p, lo, h)); save(f'A_pdlsec{k_}', contour(np.maximum(p, nn - 0.10), lo, h, keep=False))
        return
    if sec is not None or tag == 'E': np.savez(G / f'{tag}_field.npz', f=np.maximum(bone, cut).astype(np.float32), lo=lo, h=h)
    # gingiva: soft tissue over bone and necks, tapering to the free margin; papillae fill the embrasures
    srt = np.sort(np.stack([dT[k] for k in keys]), 0)
    pap = np.clip(1.6 - srt[1], 0, 1.6) / 1.6 if len(keys) > 1 else 0
    # horizontal closeness of two teeth at the neck level -> papilla height
    jy = np.clip(np.round((yc2 + 0.8 - lo[1]) / h).astype(int), 0, sh[1] - 1)
    I, K = np.meshgrid(range(sh[0]), range(sh[2]), indexing='ij')
    ph = np.exp(-(np.clip(srt[1][I, jy, K] - 0.6, 0, None) / 1.1) ** 2) * np.exp(-(np.clip(srt[0][I, jy, K], 0, None) / 1.6) ** 2)
    ph = ndimage.gaussian_filter(ph, 0.35 / h)[:, None, :]
    gm = yc + 0.9 + 2.7 * ph
    hh = gm - Y
    th = 0.12 + 1.25 * (1 - np.exp(-np.clip(hh, 0, None) / 1.5))
    core = smin(dall, bone, 0.8)
    g = np.maximum(core - th, -hh * 0.8)
    g = np.maximum(ndimage.gaussian_filter(g.astype(np.float32), 0.16 / h), base_y - .08 - Y); cutg = cut - .08        # soft tissue ends just outside the bone (no coplanar caps)
    save(f'{tag}_ging', contour(np.maximum(g, cutg), lo, h))
    if sec is not None:
        nn = (N - ncut - sec).astype(np.float32); gs = np.maximum(g, -bone + 0.02)
        # cancellous pores behind a compact shell (cortical plates + lamina dura); rendered geometry, ILLUSTRATIVE
        nz = noise(X, Y, Z, 1.5, 3) + 0.5 * noise(X, Y, Z, 0.8, 4)
        comp = np.minimum(-bone - 1.15, dall - 0.75)               # >0 inside cancellous region
        pore = np.minimum(comp * 1.2, 0.38 * (nz - 0.28))
        bs = np.maximum(np.maximum(bone, nn), pore)
        save(f'{tag}_bone_sec', contour(np.maximum(bs, cut), lo, h))
        save(f'{tag}_bone_lab', contour(np.maximum(np.maximum(bone, -nn), cut), lo, h))
        save(f'{tag}_ging_sec', contour(np.maximum(np.maximum(gs, nn), cutg), lo, h, keep=False))
        save(f'{tag}_ging_lab', contour(np.maximum(np.maximum(g, -nn), cutg), lo, h, keep=False))
    for k_ in (keys if tag != 'A' else ()):
        p = np.maximum(dT[k_] - 0.30, Y - (yc - CREST + 0.25))
        save(f'{tag}_pdl{k_}', contour(np.maximum(p, cut), lo, h))
        if sec is not None:
            save(f'{tag}_pdlsec{k_}', contour(np.maximum(np.maximum(p, nn - 0.06), cut), lo, h, keep=False))
    np.savez(G / f'{tag}_maps.npz', x=ax[0], z=ax[2], yc=yc2, gm=gm[:, 0, :], n=n2, s=s2)

def groove_paths(tag, pairs):
    """interradicular groove lines: midpoint of the closest points of the two root sections at each level, carried to the
    buccal bone surface. Buccal cortex only, stops short of the crest, never joined apically (no bone block)."""
    d = np.load(G / f'{tag}_field.npz'); F = AL.Field(d['f'], d['lo'], float(d['h'])); out = []; allv = np.vstack([teeth[k].vertices for k in SEG]); ks_ = [k for k in SEG if not (tag == 'E' and k == 44)]; tr = cKDTree(np.vstack([teeth[k].sample(60000) for k in ks_]))
    for a, b in pairs:
        crest = max(frames[a]['org'][1], frames[b]['org'][1]) - CREST; L = []
        for y in np.linspace(crest - 2.6, crest - 10.4, 27):
            sl = [];
            for k in (a, b):
                v = teeth[k].vertices; v = v[abs(v[:, 1] - y) < .3]; sl.append(v)
            q, j = cKDTree(sl[1][:, [0, 2]]).query(sl[0][:, [0, 2]]); i = q.argmin(); m = .5 * (sl[0][i] + sl[1][j[i]])
            _, c = cKDTree(cur).query(m[[0, 2]]); n = np.array([nor[c][0], 0, nor[c][1]]); r = np.arange(0, 12, .05); pt = np.array([m[0], y, m[2]]) + n * r[:, None]; f = F.sample(pt); o = pt[np.flatnonzero(f < 0).max()]; L.append(np.r_[o, n])
        L = np.array(L); t = np.linspace(-1, 1, len(L))
        for c in (0, 2): L[:, c] = np.polyval(np.polyfit(t, L[:, c], 3), t)
        floor = L[:, :3] - L[:, 3:] * 1.25; w = np.cross([0, 1, 0], L[:, 3:]) * .42; dist = min(tr.query(floor + s_ * w)[0].min() for s_ in (-1, 0, 1)); print('groove', a, b, 'min clearance floor->root', round(dist, 2), 'mm'); out.append(dict(path=L.tolist(), clearance=float(dist)))
    json.dump(out, open(G / f'{tag}_grooves.json', 'w')); return out

def carve(tag, jobs):
    d = np.load(G / f'{tag}_field.npz'); f0, lo, h = d['f'], d['lo'], float(d['h']); gs = json.load(open(G / f'{tag}_grooves.json')); ax = [lo[i] + np.arange(f0.shape[i]) * h for i in range(3)]; loc = []
    A_ = np.vstack([np.array(g['path'])[:, :3] for g in gs]); ta = cKDTree(A_)
    for g in gs:
        L = np.array(g['path']); a, b = L[:, :3].min(0) - 2, L[:, :3].max(0) + 2; I = tuple(slice(max(0, int((a[i] - lo[i]) / h)), int((b[i] - lo[i]) / h)) for i in range(3))
        X = np.stack(np.meshgrid(*[ax[i][I[i]] for i in range(3)], indexing='ij'), -1); y = np.clip(X[..., 1], L[-1, 1], L[0, 1]); q = np.stack([np.interp(-y, -L[:, 1], L[:, c]) for c in range(6)], -1)
        e = X - q[..., :3]; n = q[..., 3:]; n /= np.linalg.norm(n, axis=-1)[..., None]; dn = (e * n).sum(-1); la = np.linalg.norm((e - n * dn[..., None]) * [1, 0, 1], axis=-1); loc.append((I, X[..., 1], dn, la, L))
    for name, prog in jobs:
        f = f0.copy()
        for (I, Y, dn, la, L), p in zip(loc, prog):
            if p <= 0: continue
            y0, y1 = L[0, 1], L[0, 1] + (L[-1, 1] - L[0, 1]) * p; ends = np.maximum(Y - y0, y1 - Y); rr = np.where(ends > -.42, np.hypot(la, np.clip(ends + .42, 0, None)), la)
            gf = np.maximum(rr - .42, -1.25 - dn); f[I] = np.maximum(f[I], -gf)
        m = contour(f, lo, h); v = m.vertices; dist = ta.query(v)[0]; gr = np.zeros(len(v))
        c = AL.Field(f0, lo, h).sample(v); gr = np.clip((-c - .12) / .3, 0, 1) * (dist < 2.2)
        np.savez(G / f'{name}.npz', v=v.astype(np.float32), f=m.faces.astype(np.int32), dist=dist.astype(np.float32), groove=gr.astype(np.float32))
CUT_T = ((1.9, 4.1), (4.8, 7.0))
def cut_prog(t): return [min(1.0, max(0.0, (t - a) / (b - a))) for a, b in CUT_T]

def bracket(k):
    """twin bracket, 0.022 in slot (0.56 mm), pad follows the crown (composite); returns slot centre + axes"""
    f = frames[k]; m = teeth[k]; up, bu = np.array(f['up']), np.array(f['buccal']); me = np.cross(up, bu)
    pd = pv.make_tri_mesh(np.asarray(m.vertices, float), np.asarray(m.faces)); hz = np.array(f['org']) + up * f['crown'] * 0.52
    hit = lambda d: pd.ray_trace(hz + d + bu * 12, hz + d - bu * 1, first_point=True)[0]
    p0 = hit(0 * up); a, b, c, d = hit(up * 1.1), hit(-up * 1.1), hit(me * 1.1), hit(-me * 1.1)
    nn = np.cross(c - d, a - b); nn *= np.sign(nn @ bu); nn /= np.linalg.norm(nn)
    v = up - nn * (up @ nn); v /= np.linalg.norm(v); x = np.cross(v, nn)
    B = lambda e, c_: (lambda q: (q.apply_translation(c_), q)[1])(trimesh.creation.box(extents=e))
    un = trimesh.boolean.union; df = trimesh.boolean.difference
    body = un([B((2.7, 2.2, 1.0), (0, 0, .9)), B((2.7, 3.1, .55), (0, 0, 1.45))], engine='manifold')
    body = df([body, B((4, .56, .8), (0, 0, 1.45)), B((.75, 4, .85), (0, 0, 1.5))], engine='manifold')
    pad = B((2.7, 2.9, .8), (0, 0, .05)); br = un([body, pad], engine='manifold')
    Q = np.eye(4); Q[:3, 0], Q[:3, 1], Q[:3, 2], Q[:3, 3] = x, v, nn, p0; br.apply_transform(Q)
    save(f'br{k}', br); return dict(slot=(p0 + nn * 1.33).tolist(), t=x.tolist(), n=nn.tolist())

def micro(part=0, parts=1):
    """trabecular micro-block: 226 frames (7.53 s), one mesh per 2 frames. Pits/thinning are ILLUSTRATIVE."""
    h = 0.065; lo = np.array([-4.6, -7.2, -3.2]); hi = np.array([4.6, 2.0, 0.0]); ax = [np.arange(lo[i], hi[i], h) for i in range(3)]
    X, Y, Z = np.meshgrid(*ax, indexing='ij'); nz = noise(X, Y, Z, 1.95, 11, 60)
    cort = 0.0 - Y; cort = -(Y + 1.5 + 0.22 * noise(X, Y, Z, 4, 5))
    gro = np.maximum(np.abs(X - 0.1) - 0.42, -(Y + 1.15)); gro = np.maximum(np.abs(X - 0.1) - 0.42, -1.25 - Y)
    dist = np.sqrt((X - .1) ** 2 + (np.clip(-Y - 1.2, 0, None)) ** 2 + (Z * .6) ** 2)
    clip = Z + 0.55 + 0.30 * noise(X, Y, X * 0, 2.2, 21, 20)          # irregular, rounded front: free trabecular surfaces face the viewer
    def base(thin): tr = -smin(-(0.36 * (0.12 - nz) + thin), -clip, 0.45); return np.maximum(smin(tr, cort + thin * .5, 0.3), Y - 0.55)
    pc = G / 'micro_cells.npz'
    if part == 0 and not pc.exists():
        mf = contour(np.maximum(base(0.0), -gro), lo, h); fc = mf.triangles_center; fn = mf.face_normals
        ok = (fc[:, 2] > -1.7) & (fc[:, 2] < -.2) & (fn[:, 2] > .62) & (fc[:, 1] < -1.7) & (fc[:, 1] > -6.0) & (abs(fc[:, 0]) < 3.1)
        idx = np.flatnonzero(ok); rng.shuffle(idx); sel = []
        for i in idx:
            if all(np.linalg.norm(fc[i] - fc[j]) > 1.45 for j in sel): sel.append(i)
        np.savez(pc, p=fc[sel], n=fn[sel]); print('cells', len(sel))
    import time
    while not pc.exists(): time.sleep(.5)
    cel = np.load(pc); ss = lambda x: np.clip(x, 0, 1) ** 2 * (3 - 2 * np.clip(x, 0, 1))
    Q = np.stack([X, Y, Z], -1).astype(np.float32); pit = []
    for p, n in zip(cel['p'], cel['n']): e = Q - p; a_ = e @ n; pit.append((np.sqrt(np.clip((e ** 2).sum(-1) - a_ ** 2, 0, None)), np.abs(a_)))
    for fr in range(part, 114, parts):
        t = fr * 2 / 30; res = ss((t - 2.6) / 2.2) * (1 - ss((t - 5.4) / 1.9))
        thin = 0.13 * res * np.exp(-(dist / 6.5) ** 2); f = base(thin)
        
        if res > .02:                                  # shallow resorption lacuna under each cell (lateral 0.55, depth 0.26)
            for l_, a_ in pit: f = f + .26 * res * np.exp(-(l_ / .56) ** 4 - (a_ / .55) ** 2)
        f = np.maximum(np.maximum(f, -gro), Z + 0.02)
        m = contour(f.astype(np.float32), lo, h); v = m.vertices
        np.savez(G / f'micro{fr:03d}.npz', v=v.astype(np.float32), f=m.faces.astype(np.int32), d=np.sqrt((v[:, 0] - .1) ** 2 + np.clip(-v[:, 1] - 1.2, 0, None) ** 2).astype(np.float32))

if __name__ == '__main__':
    what = sys.argv[1]
    ext = lambda ks, p: (np.min([teeth[k].bounds[0] for k in ks], 0) - p, np.max([teeth[k].bounds[1] for k in ks], 0) + p)
    if what == 'A':       # corticotomy + fibre segment 45-42 (46/41 neighbours for closed ends)
        ks = [46, 45, 44, 43, 42, 41]; lo, hi = ext([45, 44, 43, 42], 0.9); lo[1] = -21; hi[1] = 8; lo[2] -= 5; hi[2] += 3; hi[0] += 1.5
        build('A', ks, lo, hi, 0.16, -20, sec=0.0)
    if what == 'E':       # extraction segment: 44 absent
        ks = [46, 45, 43, 42, 41]; lo, hi = ext([45, 44, 43, 42], 1.0); lo[1] = -21; hi[1] = 8; lo[2] -= 5; hi[2] += 3
        build('E', ks, lo, hi, 0.2, -20)
    if what == 'L':       # anterior arch for the lingual retainer
        ks = [45, 44, 43, 42, 41, 31, 32, 33]; lo, hi = ext([44, 43, 42, 41, 31, 32, 33], 1.0); lo[1] = -15; hi[1] = 8; lo[2] -= 4; hi[2] += 3
        build('L', ks, lo, hi, 0.2, -14)
    if what == 'B':
        json.dump({k: bracket(k) for k in (45, 44, 43, 42, 41)}, open(G / 'brackets.json', 'w'))
        r = {}
        for th in range(-40, 9, 4):
            q = teeth[43].copy(); q.apply_transform(trimesh.transformations.rotation_matrix(np.radians(th), np.array(frames[43]['up']), np.array(frames[43]['org'])))
            r[th] = [round(_vol(q, teeth[k]), 3) for k in (42, 44)]
        print(r)
    if what == 'P':
        ks = [46, 45, 44, 43, 42, 41]; lo, hi = ext([45, 44, 43, 42], .8); lo[1] = -17; hi[1] = 5; build('F', ks, lo, hi, 0.11, -20, sec=0.0, pdl_only=(45, 44, 43, 42))
    if what == 'G': groove_paths('A', ((45, 44), (44, 43))); groove_paths('E', ((45, 43),)); carve('E', [('E_cut', [1])]); carve('A', [('A_cut000', [0, 0])])
    if what == 'C':
        p, n = int(sys.argv[2]), int(sys.argv[3]); carve('A', [(f'A_cut{i:03d}', cut_prog(i / 30)) for i in range(57, 211)[p::n]])
    if what == 'M': micro(int(sys.argv[2]), int(sys.argv[3]))
