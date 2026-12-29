"""Scenes. python film.py <plate> <scale> <samples> <first> <last> <step> <outdir>   (frame index is local to the plate)
Every plate is a pure function of its local time; projected label anchors go to <outdir>/<plate>.<frame>.json"""
from stage import *
from bpy_extras.object_utils import world_to_camera_view as W2C
ARC = np.load(G / 'arch.npz'); FPS = 30
cl = lambda x: float(np.clip(x, 0, 1))
def ss(t, a, b): x = cl((t - a) / (b - a)); return x * x * (3 - 2 * x)
def sm(t, a, b): x = cl((t - a) / (b - a)); return x ** 3 * (x * (6 * x - 15) + 10)
mixv = lambda a, b, k: np.asarray(a, float) * (1 - k) + np.asarray(b, float) * k
SEG4 = (45, 44, 43, 42, 41)
UP43, O43, B43 = FR[43]['up'], FR[43]['org'], FR[43]['buccal']
ROT0, RELAPSE = -38.0, -9.0

# ---------------------------------------------------------------- arrows
def arrow(o, pts, r, head=2.6, hl=1.6, g=1.0):
    """arrow along a polyline (mm); g = growth 0..1"""
    pts = np.asarray(pts, float); d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(pts, axis=0), axis=1))]; L = d[-1] * g
    if g < .05: o.hide_render = True; return
    o.hide_render = False; hl = min(hl, L * .6); n = 28
    at = lambda q: np.stack([np.interp(q, d, pts[:, i]) for i in range(3)], -1)
    a = np.linspace(0, L - hl, n); b = np.linspace(L - hl, L, 10)
    P = np.vstack([at(a), at(b + 1e-4)]); R = np.r_[np.full(n, r), np.linspace(r * head, .02, 10)]
    set_tubes(o, [P], [R])
def arrow_obj(col): m = mat('ck_arrow', col); return tube('arrow', m, 1.0), m
def arc43(a0, a1, rad, h, n=40):
    A = np.radians(np.linspace(a0, a1, n)); e1, e2 = B43, FR[43]['e2']
    return O43 + UP43 * h + rad * (np.cos(A)[:, None] * e1 + np.sin(A)[:, None] * e2)

# ---------------------------------------------------------------- appliances
def wire_pts(rot43=0.0, shift=None):
    br = json.load(open(G / 'brackets.json')); ks = [45, 44, 43, 42, 41]; P, T = [], []
    for k in ks:
        p, t = np.array(br[str(k)]['slot']), np.array(br[str(k)]['t']); n = np.array(br[str(k)]['n'])
        if k == 43: M = rot(UP43, rot43, O43); p = (M @ np.r_[p, 1])[:3]; t = M[:3, :3] @ t
        if t[0] < 0: t = -t
        P.append(p); T.append(t)
    out = []; W_ = 1.35
    out.append(P[0] - T[0] * 3.2)
    for i in range(len(ks)):
        for q in (-W_, -.45, .45, W_): out.append(P[i] + T[i] * q)
        if i < len(ks) - 1:
            a, b = P[i] + T[i] * W_, P[i + 1] - T[i + 1] * W_; L = np.linalg.norm(b - a)
            for u in np.linspace(0, 1, 9)[1:-1]:
                h = (2*u**3-3*u**2+1)*a + (u**3-2*u**2+u)*L*T[i] + (-2*u**3+3*u**2)*b + (u**3-u**2)*L*T[i+1]; out.append(h)
    out.append(P[-1] + T[-1] * 3.0); return np.array(out)

def piezo(steel, sat):
    """piezosurgery handpiece: serrated saw insert (tip at origin, working direction -Z, blade plane YZ), bent shank, body along +Z"""
    e = bpy.data.objects.new('piezo', None); bpy.context.scene.collection.objects.link(e); obs = []
    # saw blade: extruded serrated outline in the YZ plane
    n = 7; ys = np.linspace(-1.5, 1.5, 2 * n + 1); edge = [(y, (0.0 if i % 2 else .28)) for i, y in enumerate(ys)]
    out = edge + [(1.5, 2.2), (.55, 3.6), (-.55, 3.6), (-1.5, 2.2)]; t = .21; m = len(out)
    v = [(-t, y, z) for y, z in out] + [(t, y, z) for y, z in out]
    c = [(0 - t, 0, 1.6), (t, 0, 1.6)]; v += c
    f = [(i, (i + 1) % m, 2 * m) for i in range(m)] + [(m + (i + 1) % m, m + i, 2 * m + 1) for i in range(m)]
    f += [(i, m + i, (i + 1) % m) for i in range(m)] + [((i + 1) % m, m + i, m + (i + 1) % m) for i in range(m)]
    obs.append(mesh('saw', v, f, steel, smooth=False))
    sh = tube('shank', steel, 1.0)
    Pz = np.array([[0, 0, 3.0], [0, 0, 5], [0, -.7, 7], [0, -2.0, 9.4], [0, -3.2, 12], [0, -3.6, 15], [0, -3.6, 18]])
    u = np.linspace(0, 6, 50); P = np.stack([np.interp(u, range(7), Pz[:, i]) for i in range(3)], -1)
    for _ in range(12): P[1:-1] = .25 * P[:-2] + .5 * P[1:-1] + .25 * P[2:]
    set_tubes(sh, [P], [np.interp(u, [0, 1, 3, 5, 6], [.62, .55, .75, 1.15, 1.5])]); obs.append(sh)
    bd = tube('body', sat, 1.0); z = np.array([17.4, 17.6, 19.5, 19.6, 20.3, 20.4, 24, 30, 46, 60]); r = np.array([.3, 2.0, 2.6, 2.3, 2.3, 2.9, 3.6, 4.2, 4.4, 4.4]) 
    set_tubes(bd, [np.c_[np.zeros(10), np.full(10, -3.6), z]], [r]); bd.data.bevel_resolution = 10; bd.data.splines[0].use_smooth = True; obs.append(bd)
    sh.data.bevel_resolution = 6
    for o in obs: o.parent = e
    return e

def scalpel(steel, sat):
    """No. 15 type blade on a flat handle: tip at origin pointing -Y, cutting edge toward +X, blade plane XY"""
    e = bpy.data.objects.new('scalpel', None); bpy.context.scene.collection.objects.link(e)
    a = np.linspace(0, 1, 12); edge = [(1.25 * np.sin(q * np.pi / 2) - .35, 3.0 * (1 - np.cos(q * np.pi / 2)) * 1.0) for q in a]
    out = edge + [(.9, 6.5), (.9, 9.0), (-.75, 9.0), (-.75, 2.4)]; m = len(out); t = .19
    ctr = np.array(out).mean(0); inn = [((x - .34) if i < 13 else x, y) for i, (x, y) in enumerate(out)]
    v = [(x, y, 0) for x, y in out] + [(max(x, -.7), y + .12, -t) for x, y in inn] + [(max(x, -.7), y + .12, t) for x, y in inn] + [(ctr[0] - .2, 5, -t), (ctr[0] - .2, 5, t)]
    f = []
    for i in range(m):
        j = (i + 1) % m; f += [(i, j, m + j), (i, m + j, m + i), (j, i, 2 * m + i), (j, 2 * m + i, 2 * m + j), (m + i, m + j, 3 * m), (2 * m + j, 2 * m + i, 3 * m + 1)]
    b = mesh('blade', v, f, steel, smooth=False)
    def box(x0, x1, y0, y1, z, mt):
        q = [(x, y, w) for x in (x0, x1) for y in (y0, y1) for w in (-z, z)]
        f = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]; o = mesh('hb', q, f, mt, smooth=False)
        md = o.modifiers.new('b', 'BEVEL'); md.width = .25; md.segments = 3; md.limit_method = 'NONE'; return o
    parts = [b, box(-.62, .7, 7.2, 12, .42, sat), box(-1.5, 1.6, 11.6, 60, .95, sat)] + [box(-1.55, 1.65, 17 + i * .9, 17.45 + i * .9, 1.06, steel) for i in range(14)]
    for o in parts: o.parent = e
    return e
def place(e, x, y, z, p):
    M = np.eye(4); M[:3, 0], M[:3, 1], M[:3, 2], M[:3, 3] = x, y, z, np.asarray(p) * S; e.matrix_world = Matrix(M.tolist())

# ---------------------------------------------------------------- supracrestal fibres around 43
class Fibers:
    """tooth end attached to cementum of 43 (rotates with it), outer end fixed in gingiva / on the neighbour's cementum"""
    def __init__(s, seed=3):
        r = np.random.default_rng(seed); s.F = []; f = FR[43]; ph = np.degrees(f['PH']); s.prof, s.HH, s.ph = f['prof'], f['HH'], ph
        mp = np.load(G / 'A_maps.npz'); s.mp = mp
        s.nb = {}
        for k in (42, 44):
            d = FR[k]['org'] - O43; s.nb[k] = np.degrees(np.arctan2(d @ f['e2'], d @ B43))
        for a in np.arange(-180, 180, 7.5):                                  # dentogingival: 3 per position
            ip = min(abs((a - s.nb[k] + 180) % 360 - 180) for k in s.nb)
            for j, (h0, h1, out) in enumerate(((-.45, 1.05, .75), (-.75, .1, 1.35), (-1.05, -.75, 1.25))):
                aa = a + r.uniform(-2, 2) + j * 2.2; k = .62 if ip < 34 else 1
                s.F.append(dict(kind='dg', a=aa, h0=h0, h1=h1 * (1.0 if ip >= 34 else .8), out=out * k, w=r.uniform(0, 6.28)))
        for k, a in s.nb.items():                                            # transseptal: over the crest to the neighbour
            for da in np.linspace(-24, 24, 7):
                for h in (-.55, -.9, -1.25): s.F.append(dict(kind='ts', a=a + da, da=da, k=k, h0=h, w=r.uniform(0, 6.28)))
    def cej(s, th): t = np.radians(th); return np.array([1, np.cos(t), np.sin(t), np.cos(2*t), np.sin(2*t)]) @ FR[43]['cej_coef']
    def R(s, th, h): 
        th = (th + 180) % 360 - 180; j = np.interp(h, s.HH, range(len(s.HH))); j0 = int(j); j1 = min(j0 + 1, len(s.HH) - 1)
        return np.interp(th, s.ph, s.prof[:, j0]) * (1 - j + j0) + np.interp(th, s.ph, s.prof[:, j1]) * (j - j0)
    def P(s, th, h, extra, rotdeg):
        """point near 43: world angle th, height h above the local CEJ, extra mm outside the root surface, tooth rotated by rotdeg"""
        loc = th - rotdeg; r = s.R(loc, h) + extra; t = np.radians(th)
        return O43 + UP43 * (s.cej(loc) + h) + r * (np.cos(t) * B43 + np.sin(t) * FR[43]['e2'])
    def outer(s, q, ref=ROT0):
        if q['kind'] == 'dg': return s.P(q['a'], q['h1'], q['out'], ref * .0)
        k = q['k']; f = FR[k]; c = s.P(q['a'], q['h0'], 0, 0); d = c - f['org']; a = np.arctan2(d @ f['e2'], d @ f['buccal']) ; ad = np.degrees(a)
        cj = np.array([1, np.cos(a), np.sin(a), np.cos(2*a), np.sin(2*a)]) @ f['cej_coef']; r = np.interp(ad, np.degrees(f['PH']), f['prof'][:, int(np.argmin(abs(f['HH'] - q['h0'])))])
        return f['org'] + f['up'] * (cj + q['h0']) + (r - .1) * (np.cos(a) * f['buccal'] + np.sin(a) * f['e2'])
    def line(s, q, rotdeg, ref, slack, n=9):
        """ref: tooth rotation at which this fibre is unstrained"""
        loc = q['a'] - ref; th0 = loc + rotdeg; u = np.linspace(0, 1, n); E = s.outer(q); pts = []
        # angular path wraps on the root surface, then leaves for the outer end
        for x in u:
            th = th0 + (q['a'] - th0) * x; base = s.P(th, q['h0'], -.12 + .30 * min(1, x * 3), rotdeg)
            pts.append(base * (1 - x ** 1.6) + E * x ** 1.6)
        pts = np.array(pts); wv = np.sin(u * np.pi) * np.sin(u * 9 + q['w']) * .16 * slack; return pts + UP43 * wv[:, None]
    def rings(s, k=0.0):
        o = []
        for h, e in ((-.2, .75), (.35, .95), (.8, .6)):
            T = np.arange(-180, 180, 6.); L = []
            for t in T:
                ip = min(abs((t - s.nb[j] + 180) % 360 - 180) for j in s.nb); L.append(s.P(t, h + (.5 if ip < 30 else 0) * np.cos(np.radians(ip * 3)), e * (.62 if ip < 32 else 1), 0))
            o.append(np.array(L))
        return o

# ---------------------------------------------------------------- shared set-ups
class Seg:
    """segment A (45-41): bone / gingiva / PDL / teeth"""
    def __init__(s, sec=False, teeth=SEG4, tag='A', pdl=(45, 44, 43, 42), ging=True):
        tm = tooth_mat(); s.t = {k: load(f't{k}', tm) for k in teeth}; s.tm = tm
        s.mb = bone_mat(); s.mg = mat('ck_ging'); s.mp = mat('ck_pdl'); s.o = {}
        L = lambda n, m, **k: s.o.setdefault(n, load(f'{tag}_{n}', m, **k))
        if sec:
            L('bone_sec', s.mb, sharp=50); s.mbl = bone_mat(); L('bone_lab', s.mbl, sharp=50)
            s.mg2 = mat('ck_ging'); L('ging_sec', s.mg2, sharp=50); L('ging', s.mg); s.pdl = {k: L(f'pdlsec{k}', s.mp, sharp=50) for k in pdl}
        else:
            L('bone', s.mb); 
            if ging: L('ging', s.mg)
            s.pdl = {k: L(f'pdl{k}', s.mp) for k in pdl}
    def alpha(s, m, a, *obs):
        (set_tissue if m in (getattr(s, 'mg', 0), getattr(s, 'mg2', 0)) else set_alpha)(m, a)
        for o in obs: s.o[o].hide_render = a < .004

class Cut:
    """buccal cortical grooves: precomputed volumes (geom.py C), one per frame of the cut"""
    def __init__(s, mt): s.m = mt; s.i = None; s.o = None; s.path = [np.array(g['path']) for g in json.load(open(G / 'A_grooves.json'))]
    def show(s, t):
        i = int(round(t * 30)); i = 0 if i < 57 else min(i, 210)
        if i != s.i:
            if s.o: me = s.o.data; bpy.data.objects.remove(s.o); bpy.data.meshes.remove(me)
            d = np.load(G / f'A_cut{i:03d}.npz'); s.o = mesh('cut', d['v'], d['f'], s.m, attrs=dict(groove=d['groove'], remodel=0 * d['dist'])); s.dist = d['dist']; s.i = i
    def remodel(s, front, amp): set_attr(s.o, 'remodel', amp * np.clip((front - s.dist) / 2.2, 0, 1) * np.exp(-(s.dist / 9.) ** 2))
CUT_T = ((1.9, 4.1), (4.8, 7.0))

# ================================================================ plates
class Plate:
    res = (1080, 1920); dur = 4; ref = None
    def cam(s, sc, t): raise NotImplementedError
    def anchors(s, t): return {}
def ghost(a):
    """outline of the start position, 1 % smaller so that it sits inside the tooth until the tooth leaves"""
    d = np.load(G / 't43.npz'); c = d['v'].mean(0); o = mesh('ghost', (d['v'] - c) * .985 + c, d['f'], mat('ghost', '#DDE6EE', alpha=a)); o.visible_shadow = False; return o
def brackets(seg, wire=True):
    st = mat('ck_steel'); o = {k: load(f'br{k}', st, smooth=False) for k in SEG4}; w = tube('wire', mat('ck_steel'), .2); return o, w, st

def retainer(ks):
    """multistrand wire bonded to the lingual surfaces with composite pads"""
    P = []; st = mat('ck_steel'); cm = composite_mat(); from mathutils.bvhtree import BVHTree
    for k in ks:
        d = np.load(G / f't{k}.npz'); b = BVHTree.FromPolygons(d['v'].tolist(), d['f'].tolist()); f = FR[k]; o = f['org'] + f['up'] * f['crown'] * (.40 if k in (43, 33) else .42); h = b.ray_cast(Vector(o - f['buccal'] * 9), Vector(f['buccal'])); P.append((np.array(h[0]), np.array(h[1]), f['up'], f['buccal']))
    c = np.array([p + n * .28 for p, n, *_ in P]); me0, me1 = c[1] - c[0], c[-1] - c[-2]; q = np.vstack([c[0] - me0 * .28, c, c[-1] + me1 * .28]); u = np.linspace(0, len(q) - 1, 90)
    from itertools import product
    L = np.stack([np.interp(u, range(len(q)), q[:, i]) for i in range(3)], -1)
    for _ in range(16): L[1:-1] = .25 * L[:-2] + .5 * L[1:-1] + .25 * L[2:]
    # multistrand wire: three twisted strands
    T_ = np.gradient(L, axis=0); T_ /= np.linalg.norm(T_, axis=1)[:, None]; N_ = np.cross(T_, [0, 1, 0]); N_ /= np.linalg.norm(N_, axis=1)[:, None]; Bn = np.cross(T_, N_); uu = np.linspace(0, 89, 900); LL, NN, BB = ([np.stack([np.interp(uu, range(90), A[:, i]) for i in range(3)], -1) for A in (L, N_, Bn)]); w = tube('ret', st, .15); ln = np.linspace(0, 2 * np.pi * 26, 900)
    set_tubes(w, [LL + .14 * (np.cos(ln + j * 2.094)[:, None] * NN + np.sin(ln + j * 2.094)[:, None] * BB) for j in range(3)])
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=4, radius=1); b = bpy.context.object; V = np.array([v.co for v in b.data.vertices]); F = np.array([p.vertices for p in b.data.polygons]); bpy.data.objects.remove(b)
    for p, n, up, bu in P:
        i = np.argmin(np.linalg.norm(LL - (p + n * .2), axis=1)); x = np.cross(up, n); x /= np.linalg.norm(x); y = np.cross(n, x); mesh('pad', LL[i] - n * .12 + (V[:, [0]] * 1.35) * x + (V[:, [1]] * 1.05) * y + (V[:, [2]] * .48) * n, F, cm)
    return P

class S1L(Plate):
    res = (540, 1920); dur = 4; hook = True; amt = (2.2, 0)
    grooves = False; tint = False
    def setup(s, sc):
        tm = tooth_mat(); s.t = {k: load(f't{k}', tm) for k in (45, 43, 42)}; s.mb = bone_mat(.42); s.b = s.bone(); s.mp = mat('ck_pdl', alpha=.55); s.p = {k: load(f'E_pdl{k}', s.mp) for k in (45, 43, 42)}
        s.mg = mat('ck_ging'); set_tissue(s.mg, .13); s.g = load('E_ging', s.mg); s.g.visible_shadow = False
        s.gh = ghost(.13)
        s.a, s.ma = arrow_obj(COL['force']); light(sc, (-8, 14, 150), (-6, -4, 0), k=1.05)
        d = FR[45]['org'] - O43; d[1] = 0; s.d = d / np.linalg.norm(d); s.apex = O43 - UP43 * FR[43]['root_len'] * .97
    def bone(s):
        if not s.grooves: return load('E_bone', s.mb)
        d = np.load(G / 'E_cut.npz'); s.dist = d['dist']; return mesh('b', d['v'], d['f'], s.mb, attrs=dict(groove=d['groove']))
    def move(s, t): return s.amt[0] * sm(t, .3, 3.6)
    def pose(s, mm):
        ax = np.cross(UP43, s.d); th = math.degrees(math.atan2(mm, FR[43]['root_len'] * .97)); return rot(ax, th, s.apex)
    def upd(s, sc, t):
        M = s.pose(s.move(t)); pose(s.t[43], M); pose(s.p[43], M); s.M = M
        c = O43 + UP43 * 6.2 + B43 * 4.6; c = (M @ np.r_[c, 1])[:3]; g = ss(t, .1, .5)
        arrow(s.a, [c + s.d * -.3, c + s.d * 6.6], .40, g=g)
        camera(sc, mixv((-9, 16, 262), (-10, 14, 250), t / s.dur), (-5.4, -3.6, 0), lens=85)
class S1R(Plate):
    res = (540, 1920); dur = 4
    def setup(s, sc):
        s.S = Seg(teeth=(46,) + SEG4, pdl=()); s.a, _ = arrow_obj(COL['relapse']); light(sc, (-2, 110, -20), (-1, 0, 0), (0, 0, -1), k=1.0)
        s.gh = ghost(.12)
    def upd(s, sc, t):
        a = RELAPSE * 1.2 * sm(t, .5, 3.6); pose(s.S.t[43], rot(UP43, a, O43))
        arrow(s.a, arc43(50, -50, 6.8, 10.5), .32, head=2.7, hl=1.9, g=ss(t, .2, .9))
        camera(sc, (-.6, 232, -50), (.2, 3, 2.2), (0, 0, -1), lens=118)

class S2(Plate):
    """corticotomy 4-12 s, then remodelling spread 12-15.5 s"""
    dur = 11.5
    T = CUT_T
    def setup(s, sc):
        s.S = Seg(); s.S.o['bone'].hide_render = True; s.G = Cut(s.S.mb); s.pz = piezo(mat('ck_steel'), mat('ck_steel_sat')); light(sc, (-6, 14, 150), (-3, -5, 0))
    def at(s, k, t):
        """tip position and bone normal over groove k; lifted before and after the cut"""
        a, b = s.T[k]; pr = cl((t - a) / (b - a)); P = s.G.path[k]; j = pr * (len(P) - 1)
        p = np.array([np.interp(j, range(len(P)), P[:, i]) for i in range(6)]); n = p[3:] * [1, 0, 1]; n /= np.linalg.norm(n)
        lift = 1 - ss(t, a - .28, a) + ss(t, b, b + .25); work = t > a and t < b
        return p[:3] - n * 1.25 * (1 - min(lift, 1)) + n * 3.2 * lift + np.array([0, .16 * math.sin(t * 40), 0]) * work, n
    def tool(s, t):
        """one continuous path: in from outside the frame, groove 1, over the bone to groove 2, out of the frame"""
        k = sm(t, 4.12, 4.78); (p0, n0), (p1, n1) = s.at(0, t), s.at(1, t); n = mixv(n0, n1, k); n /= np.linalg.norm(n)
        far = 95 * (1 - sm(t, .45, 1.8)) + 110 * sm(t, 7.1, 8.4)
        return mixv(p0, p1, k) + n * 5 * math.sin(math.pi * k) + np.array([.5, -.5, .75]) * far, n
    def upd(s, sc, t):
        s.G.show(t)
        fr = 11 * ss(t, 8.0, 11.3); s.G.remodel(fr, ss(t, 7.9, 8.7) * .95)
        s.S.alpha(s.S.mg, 1 - .87 * sm(t, .5, 1.6) - .07 * sm(t, 7.6, 8.6), 'ging'); s.S.o['ging'].visible_shadow = t < .6
        set_alpha(s.S.mb, 1 - .45 * sm(t, 7.4, 8.4))
        p, n = s.tool(t); s.pz.hide_render = False; z = n * .80 + np.array([.42, -.42, 0]); z /= np.linalg.norm(z); y = np.array([0, 1., 0]) - z * z[1]; y /= np.linalg.norm(y); x = np.cross(y, z); place(s.pz, x, y, z, p)
        for c in s.pz.children: c.hide_render = t > 8.4 or t < .45
        k = sm(t, 0, 2.2); L = mixv((-14, 26, 215), (-6, 8, 176), k); T_ = mixv((-4.2, -5.5, 0), (-3.9, -5.6, 0), k)
        k = sm(t, 7.3, 9.6); L = mixv(L, (-14, 10, 165), k); k = sm(t, 9.9, 11.5); L = mixv(L, (-7, 2, 104), k); T_ = mixv(T_, (-3.4, -3.6, 0), k)
        camera(sc, L, T_, lens=85)

class S3(Plate):
    """bone micro-block, 15.5-23 s"""
    dur = 7.5
    def setup(s, sc):
        s.m = bone_mat(); s.o = None; d = np.load(G / 'micro_cells.npz'); r = np.random.default_rng(4); light(sc, (-1.5, 1.5, 26), (0, -3, -1), k=1.05)
        s.mc = mat('ghost', '#D3A6D6', alpha=.66, emit=.12); s.mn = mat('ck_ging', '#5D3F86'); s.mo = mat('ck_ging', '#8FC9A8'); s.mi = mat('ghost', '#E9E4F4', alpha=.42); s.ml = mat('ck_ging', '#8E7AB8')
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=4, radius=1); b = bpy.context.object; V = np.array([v.co for v in b.data.vertices]); F = np.array([p.vertices for p in b.data.polygons]); bpy.data.objects.remove(b)
        s.V, s.F = V, F; s.oc = []; s.ob = []
        def basis(n): n = n / np.linalg.norm(n); a = np.cross([0, 1, .2], n); a /= np.linalg.norm(a); return np.stack([a, np.cross(n, a), n], 1)
        nz = lambda v, q: sum(np.sin(v @ q[i] + i) for i in range(6)) / 6
        P, N = d['p'], d['n']; o = np.argsort(np.hypot(P[:, 0], P[:, 1] + 2)); s.osb = []
        for j, i in enumerate(o[:8]):
            q = r.normal(size=(6, 3)) * 3.2; v = V.copy(); v *= (1 + .16 * nz(V, q))[:, None]; v[:, 2] = np.where(v[:, 2] < -.12, -.12 + (v[:, 2] + .12) * .32, v[:, 2] * .62)
            low = V[:, 2] < -.05; v[low, :2] *= (1 + .10 * np.sin(np.arctan2(V[low, 1], V[low, 0]) * 15))[:, None]     # ruffled border toward bone
            B = basis(N[i]); sz = r.uniform(.46, .58); e = bpy.data.objects.new(f'oc{j}', None); sc.collection.objects.link(e)
            c = mesh(f'occ{j}', v * [1.12, .9, 1], F, s.mc); c.parent = e; c.scale = (1, 1, 1)
            for m in range(int(r.integers(5, 9))):
                a = m * 2.4; rr = .16 + .42 * math.sqrt(m / 8); w = V * [.17, .13, .11] + [rr * math.cos(a), rr * math.sin(a) * .85, .60 - .30 * rr]; q = mesh('n', w, F, s.mn); q.parent = e; q.scale = (1, 1, 1)
            s.oc.append((e, P[i], B, sz, 1.6 + .18 * j))
            for m in range(5):                                       # osteoblasts line the same surface later
                a = m * 1.26 + r.uniform(-.2, .2); w = V.copy(); w = np.sign(w) * abs(w) ** .7 * [.15, .15, .13]; e2 = bpy.data.objects.new('ob', None); sc.collection.objects.link(e2)
                q = mesh('ob', w, F, s.mo); q.parent = e2; q.scale = (1, 1, 1); u = mesh('obn', V * .055 + [0, 0, .10], F, s.mn); u.parent = e2; u.scale = (1, 1, 1)
                s.ob.append((e2, P[i] + B @ np.array([.30 * math.cos(a), .30 * math.sin(a), .0]), B, 1.0, 5.15 + .06 * j + .03 * m))
        s.inf = []
        for j in range(34):
            e = bpy.data.objects.new('inf', None); sc.collection.objects.link(e); q = mesh('i', V * .15 * 1.0, F, s.mi); q.parent = e; q.scale = (1, 1, 1)
            for m in range(3): u = mesh('in', V * .05 + np.array([math.cos(m * 1.5 + j), math.sin(m * 1.5 + j), .5]) * .05, F, s.ml); u.parent = e; u.scale = (1, 1, 1)
            a = r.uniform(-2.7, -.44); R = r.uniform(.8, 4.3); s.inf.append((e, np.array([.1 + r.uniform(-.25, .25), -.1 - r.uniform(0, .9), .1]), np.array([.1 + R * math.cos(a), -1.3 + R * math.sin(a), r.uniform(.02, .35)]), r.uniform(0, .7), r.uniform(0, 6)))
    def upd(s, sc, t):
        i = min(113, int(round(t * 15))); d = np.load(G / f'micro{i:03d}.npz')
        if s.o: me = s.o.data; bpy.data.objects.remove(s.o); bpy.data.meshes.remove(me)
        fr = 9.5 * ss(t, .9, 3.6); am = ss(t, .8, 2.2) * (1 - ss(t, 5.4, 7.2)); x = d['d']
        s.o = mesh('mb', d['v'], d['f'], s.m, attrs=dict(remodel=am * .85 * np.clip((fr - x) / 2.5, 0, 1) * np.exp(-(x / 8) ** 2), groove=np.zeros(len(x))))
        def put(e, p, B, k):
            for c in e.children: c.hide_render = k < .02
            M = np.eye(4); M[:3, :3] = B * max(k, .02) * S; M[:3, 3] = np.asarray(p) * S; e.matrix_world = Matrix(M.tolist())
        for j, (e, p, B, z, t0) in enumerate(s.oc):
            k = sm(t, t0, t0 + .9) * (1 - sm(t, 5.0 + .05 * j, 5.7 + .05 * j)); dig = .24 * ss(t, 2.6, 4.8); w = 1 + .035 * math.sin(t * 5 + j)
            put(e, p + B[:, 2] * (.10 - dig + (1 - k) * .15) + B[:, 0] * .05 * math.sin(t * 1.3 + j), B * [w, 2 - w, 1], z * k)
        for e, p, B, z, t0 in s.ob: put(e, p + B[:, 2] * (-.10 + .10 * ss(t, 5.4, 7.2)), B, sm(t, t0, t0 + .7))
        for e, a, b, t0, h in s.inf:
            k = ss(t, .1 + t0, 1.7 + t0); p = mixv(a, b, k) + .07 * np.array([math.sin(t * 2 + h), math.cos(t * 1.7 + h), 0]); put(e, p, np.eye(3), ss(t, .05 + t0, .45 + t0) * (1 - ss(t, 1.7 + t0, 2.4 + t0)))
        k = sm(t, 0, 7.5); camera(sc, mixv((-2.2, -.4, 24.5), (2.0, -2.4, 22.5), k), mixv((0, -1.8, -.6), (0, -1.95, -.6), k), lens=85)

class S4L(S1L):
    dur = 6; amt = (1.5, 0)
    def upd(s, sc, t):
        super().upd(sc, t); camera(sc, (-10, 14, 256), (-5.4, -3.6, 0), lens=85)
    def move(s, t): return s.amt[0] * (cl((t - .8) / 4.6) * .6 + .4 * sm(t, .8, 5.4))
class S4R(S4L):
    amt = (3.0, 0); grooves = True
    def upd(s, sc, t):
        super().upd(sc, t); set_attr(s.b, 'remodel', .95 * (1 - .3 * ss(t, 4.6, 6)) * np.clip((13 * ss(t, 0, 1.2) - s.dist) / 2.5, 0, 1) * np.exp(-(s.dist / 14.) ** 2))

class S5(Plate):
    """rotation -> derotation -> fibres -> force removed -> partial relapse, 29-39 s"""
    dur = 10; sec = True
    def setup(s, sc):
        s.S = Seg(sec=True, teeth=(46,) + SEG4); s.br, s.w, s.ms = brackets(s.S); s.Fb = Fibers(); s.mf = mat('ck_fiber'); s.mr = mat('ck_fiber', '#E6CF8E')
        s.f = tube('fib', s.mf, .066); s.ft = tube('fibts', s.mf, .078); s.rg = tube('rings', s.mr, .075)
        s.a, _ = arrow_obj(COL['force']); s.a2, _ = arrow_obj(COL['relapse'])
        s.gh = ghost(.22); light(sc, (-3, 70, 110), (-1, -1, 0), k=1.0, dist=125)
    def rotv(s, t): return ROT0 * (1 - sm(t, 1.4, 4.1)) + RELAPSE * sm(t, 7.9, 9.5)
    def fibers(s, r, ten, al, keep=None):
        F = s.Fb.F; s.f.hide_render = s.ft.hide_render = s.rg.hide_render = al < .01
        for m in (s.mf, s.mr): set_alpha(m, al)
        set_col(s.mf, '#D8B860', .06 + .16 * ten); sl = 1 - cl(ten * 1.3); D = [q for q in F if q['kind'] == 'dg']; T_ = [q for q in F if q['kind'] == 'ts']
        set_tubes(s.f, [s.Fb.line(q, r, ROT0, sl) for q in D], [1 - .22 * ten] * len(D)); set_tubes(s.ft, [s.Fb.line(q, r, ROT0, sl) for q in T_], [1 - .22 * ten] * len(T_)); set_tubes(s.rg, s.Fb.rings(), cyclic=True, radii=[1] * 3)
    def upd(s, sc, t):
        r = s.rotv(t); M = rot(UP43, r, O43); s.M = M; s.gh.hide_render = t < 8.0      # corrected position, for comparison
        for o in (s.S.t[43], s.S.pdl[43], s.br[43]): pose(o, M)
        ten = cl((r - ROT0) / -ROT0) ** .8; al = ss(t, 2.0, 3.0); s.fibers(r, ten, al)
        off = ss(t, 7.2, 7.7); pull = ss(t, 7.2, 7.9) * 7
        set_tubes(s.w, [wire_pts(r) + B43 * pull + UP43 * pull * .4]); s.w.data.materials[0] = s.w.data.materials[0]; set_alpha(s.w.data.materials[0], 1 - off); s.w.hide_render = off > .99
        k = sm(t, 4.2, 6.0); s.S.alpha(s.S.mg, 1 - .80 * ss(t, 1.9, 3.0) - .20 * ss(t, 4.4, 5.6), 'ging'); s.S.alpha(s.S.mg2, .34 * ss(t, 4.4, 5.6), 'ging_sec'); s.S.o['ging'].visible_shadow = s.S.o['ging_sec'].visible_shadow = False
        s.S.alpha(s.S.mbl, 1 - ss(t, 4.5, 5.6), 'bone_lab'); s.S.t[46].hide_render = k > .35
        arrow(s.a, arc43(-62, 62, 7.0, 11.0), .30, head=2.7, hl=1.9, g=ss(t, 1.1, 1.7)); s.a.hide_render |= t > 4.4 or t < 1.1
        if 4.0 < t <= 4.4: arrow(s.a, arc43(-62 + 124 * ss(t, 4.0, 4.4) * .95, 62, 7.0, 11.0), .30, head=2.7, hl=1.9)
        arrow(s.a2, arc43(75, -75, 4.6, 13.2), .26, head=2.7, hl=1.7, g=ss(t, 7.8, 8.6))
        e = mixv((90 - 2), 24, k); d = mixv(172, 168, k); d = mixv(d, 150, sm(t, 7.2, 8.6)); e = mixv(e, 33, sm(t, 7.2, 8.6)); a = math.radians(e); az = math.radians(mixv(0, -7, k)); tg = mixv((.3, 3, -.8), (.5, -3.4, 0), k); tg = mixv(tg, (.6, .4, 0), sm(t, 7.2, 8.6))
        v = np.array([math.sin(az) * math.cos(a), math.sin(a), math.cos(az) * math.cos(a)]); upv = np.array([0, math.cos(a), -math.sin(a)]) ; u2 = mixv((0, .03, -1), (0, 1, 0), 0) 
        camera(sc, tg + v * d, tg, tuple(np.array([0, math.cos(a), -math.sin(a)])), lens=118)
    def anchors(s, t):
        F = s.Fb; r = s.rotv(t)
        q = [f for f in F.F if f['kind'] == 'ts' and f['k'] == 44 and abs(f['da']) < 1][0]; L = F.line(q, r, ROT0, 0)
        dg = min((f for f in F.F if f['kind'] == 'dg'), key=lambda f: abs(f['a'] - 28) + abs(f['h0'] + .75) * 40); rg = F.rings()[2]
        P = np.load(G / 'A_pdlsec43.npz')['v']; c = P[P[:, 1] < P[:, 1].min() + .5]; c = c[c[:, 2] > np.median(c[:, 2])].mean(0)      # below the apex: the blue band is uncovered there
        return dict(transseptal=L[5], dentogingival=F.line(dg, r, ROT0, 0)[7], circular=rg[np.argmin(abs(np.arange(-180, 180, 6) + 38))], pdl=c)

class S6(S5):
    """CSF on the corrected, held tooth 39-48; healing 48-51"""
    dur = 12
    A1, A2 = (1.5, 3.5), (4.1, 6.1)                    # labial and lingual sweeps
    def setup(s, sc):
        s.S = Seg(); retainer((43, 42, 41)); s.Fb = Fibers(); s.mf = mat('ck_fiber'); s.mr = mat('ck_fiber', '#E6CF8E'); s.mn = mat('ck_fiber', '#EBD9A2')
        s.f = tube('fib', s.mf, .066); s.ft = tube('fibts', s.mf, .078); s.rg = tube('rings', s.mr, .075); s.nw = tube('new', s.mn, .08)
        s.sc = scalpel(mat('ck_steel'), mat('ck_steel_sat')); light(sc, (-3, 70, 110), (-1, -1, 0), k=1.0, dist=125)
    def blade(s, t):
        """(world angle of the blade, depth 0..1, sweep id)"""
        if t < 3.8: a, b = s.A1; return -50 + 100 * cl((t - a) / (b - a)), ss(t, a - .35, a) * (1 - ss(t, b, b + .3)), 1
        a, b = s.A2; return 156 + 46 * cl((t - a) / (b - a)), ss(t, a - .3, a) * (1 - ss(t, b, b + .35)), 2
    def cutk(s, a, t):
        a = (a + 180) % 360 - 180
        if -96 <= a <= 90: p = -78 + 156 * (t - s.A1[0]) / (s.A1[1] - s.A1[0]); return cl((p - max(a, -78) + 4) / 14 if a <= 78 else (t - s.A1[1] + .1) / .15) if t > s.A1[0] else 0
        a %= 360; p = 102 + 156 * (t - s.A2[0]) / (s.A2[1] - s.A2[0]); return cl((p - max(102, min(a, 252)) + 4) / 14) if t > s.A2[0] else 0
    def fib2(s, t):
        heal = ss(t, 9.0, 11.6); old = [[], []]; rad = [[], []]; new = []; nr = []
        for i, q in enumerate(s.Fb.F):
            c = s.cutk(q['a'], t); j = q['kind'] == 'ts'; L = s.Fb.line(q, 0, ROT0, 0, 13)
            if c <= 0: old[j].append(L); rad[j].append(.80); continue
            rel = ss(c, 0, 1); lx = s.Fb.line(q, 0, 0.0, 1.0, 13)
            ot = L * (1 - rel) + (lx + UP43 * (np.sin(np.linspace(0, 5, 13) + q['w']) * .10)[:, None]) * rel     # outer stub recoils to its relaxed direction
            n0 = 3 + int(round(3 * rel)); fade = 1 - ss(t, 9.2 + .8 * (i % 5) / 5, 10.6 + .8 * (i % 5) / 5)
            if fade > .03: old[j].append(ot[n0:]); rad[j].append(.95 * fade); old[j].append(L[:3]); rad[j].append(.9 * fade)
            g = ss(t, 9.0 + 1.3 * ((i * 7) % 11) / 11, 10.2 + 1.5 * ((i * 7) % 11) / 11)
            if g > .03: k = max(2, int(round(13 * min(1, g * 1.3)))); new.append(lx[:k]); nr.append(.35 + .65 * g)
        set_tubes(s.f, old[0], rad[0]); set_tubes(s.ft, old[1], rad[1]); set_tubes(s.rg, s.Fb.rings(), radii=[1] * 3, cyclic=True); set_tubes(s.nw, new, nr); s.f.hide_render = not old[0]; s.ft.hide_render = not old[1]; s.nw.hide_render = not new
    def upd(s, sc, t):
        s.fib2(t)
        s.S.alpha(s.S.mg, .30 - .04 * ss(t, 0, 1) + .22 * ss(t, 10.6, 12), 'ging'); s.S.o['ging'].visible_shadow = False
        a, dep, w = s.blade(t); ph = math.radians(a); rd = np.cos(ph) * B43 + np.sin(ph) * FR[43]['e2']; tg = np.cross(UP43, rd); tg *= 1 if tg @ (-np.sin(ph) * B43 + np.cos(ph) * FR[43]['e2']) > 0 else -1
        hb = -0.95; r0 = s.Fb.R(a, hb) + .30; tip = O43 + UP43 * (s.Fb.cej(a) + hb) + rd * r0
        y = UP43 + rd * (.36 if w == 1 else .52) - tg * .12; y /= np.linalg.norm(y); tg = tg - y * (tg @ y); tg /= np.linalg.norm(tg); z = np.cross(tg, y); z /= np.linalg.norm(z); up_ = (1 - dep) * 9; far = 34 * (1 - sm(t, .4, 1.15)) + 40 * sm(t, 6.4, 7.2)
        place(s.sc, tg, y, z, tip + y * (up_ + far) + rd * (1 - dep) * 1.5); s.tip = tip
        for c in s.sc.children: c.hide_render = t < .4 or t > 7.2
        k = sm(t, 3.3, 4.6) * (1 - sm(t, 6.6, 8.4)); e = math.radians(mixv(38, 68, k)); az = math.radians(-16 + 26 * sm(t, 0, 12)); d = 132 - 12 * sm(t, 6.8, 9.5); T_ = np.array([-.2, .9, -.2])
        camera(sc, T_ + d * np.array([math.sin(az) * math.cos(e), math.sin(e), math.cos(az) * math.cos(e)]), T_, (0, math.cos(e), -math.sin(e)), lens=118)
    def anchors(s, t): return dict(tip=s.tip)

class S7(Plate):
    """fixed lingual retainer 33-43, 51-54 s"""
    dur = 3.5
    def setup(s, sc):
        tm = tooth_mat(); ks = (44, 43, 42, 41, 31, 32, 33); [load(f't{k}', tm) for k in ks]; load('L_ging', mat('ck_ging')); P = retainer(ks[1:])
        s.c = np.mean([p for p, *_ in P], 0); s.n = np.mean([n for _, n, *_ in P], 0) * [1, 0, 1]; s.n /= np.linalg.norm(s.n); light(sc, s.c + s.n * 90 + [0, 60, 0], s.c, k=1.0)
    def upd(s, sc, t):
        a = math.radians(-10 + 14 * sm(t, 0, 3.5)); n = s.n; n = np.array([n[0] * math.cos(a) + n[2] * math.sin(a), 0, -n[0] * math.sin(a) + n[2] * math.cos(a)]); e = math.radians(36); camera(sc, s.c + 172 * (n * math.cos(e) + np.array([0, math.sin(e), 0])), s.c + [0, -1.6, 0], lens=85)

class S8L(Plate):
    res = (540, 1920); dur = 6
    def setup(s, sc):
        s.S = Seg(); s.S.o['bone'].hide_render = True; s.G = Cut(s.S.mb); s.G.show(8); s.G.remodel(9, .9); s.S.alpha(s.S.mg, .10, 'ging'); s.S.o['ging'].visible_shadow = False; light(sc, (-6, 14, 150), (-3, -5, 0))
    def upd(s, sc, t): a = math.radians(-9 + 12 * t / 6); camera(sc, (-5.5 + 262 * math.sin(a), 16, 262 * math.cos(a)), (-5.5, -5, 0), lens=85)
class S8R(S5):
    res = (540, 1920); dur = 6
    def upd(s, sc, t):
        s.br and [setattr(o, 'hide_render', True) for o in s.br.values()]; s.w.hide_render = s.a.hide_render = s.a2.hide_render = True; s.S.t[46].hide_render = True
        s.fibers(0, .55, 1); s.S.alpha(s.S.mg, 0, 'ging'); s.S.alpha(s.S.mg2, .30, 'ging_sec'); s.S.alpha(s.S.mbl, 0, 'bone_lab'); s.S.o['ging_sec'].visible_shadow = False
        a = math.radians(-12 + 12 * t / 6); e = math.radians(20); camera(sc, np.array([-1.6, -3.2, 0]) + 275 * np.array([math.sin(a) * math.cos(e), math.sin(e), math.cos(a) * math.cos(e)]), (-1.6, -3.2, 0), (0, 1, 0), lens=118)
    def anchors(s, t): return {}

if __name__ == '__main__':
    name, scale, spp, a, b, step, out = sys.argv[1], float(sys.argv[2]), int(sys.argv[3]), int(sys.argv[4]), int(sys.argv[5]), int(sys.argv[6]), Path(sys.argv[7])
    import time
    p = globals()[name](); fr = [f for f in range(a, min(b, int(round(p.dur * 30))) , step) if not (out / f'{name}.{f:04d}.png').exists()]
    if not fr: sys.exit()
    sc = reset(p.res, scale, spp); p.setup(sc); out.mkdir(parents=True, exist_ok=True)
    for f in fr:
        t0 = time.time(); p.upd(sc, f / FPS); bpy.context.view_layer.update(); an = {k: [round(float(q), 4) for q in W2C(sc, sc.camera, Vector(np.asarray(v, float) * S))] for k, v in p.anchors(f / FPS).items()}
        if an: json.dump(an, open(out / f'{name}.{f:04d}.json', 'w'))
        tmp = out / f'_{name}.{f:04d}.png'; render(sc, tmp); tmp.rename(out / f'{name}.{f:04d}.png'); print(name, f, round(time.time() - t0, 1), flush=True)
