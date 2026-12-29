"""CK ORTHO TOOLS EP01 — the 16 shots. Every action is a function of the frame and is baked to keyframes / shape keys.
  .venv-blender/bin/python tools/scenes.py build S06 [--out build]      -> build/S06.blend
ILLUSTRATIVE: contact positions are solved geometrically (jaw face = wire surface); wire shapes are prescribed, not simulated."""
import sys, json
from pathlib import Path
import numpy as np
sys.path.insert(0, str(Path(__file__).resolve().parent))
from ckt_blend import *  # noqa: E402,F403
import ckt_geom as G  # noqa: E402
from ckt_geom import ramp, bend2d, sweep, rect, circle, sgrid, IN  # noqa: E402
D = np.radians; ev = np.array


def lerp(f, *k):
    """Piecewise smoothstep: lerp(f, (f0, v0), (f1, v1), ...) for scalars or vectors."""
    if f <= k[0][0]: return np.asarray(k[0][1], float)
    for (a, va), (b, vb) in zip(k, k[1:]):
        if f <= b: return np.asarray(va, float)+(np.asarray(vb, float)-np.asarray(va, float))*ramp(f, a, b)
    return np.asarray(k[-1][1], float)


def snap(f, a, b, v0):                                   # fast entrance, decelerating to 0
    t = min(max((f-a)/(b-a), 0), 1); return np.asarray(v0, float)*(1-t)**3


# ------------------------------------------------------------------ free wire shots: world = tool frame, wire along Z
def wire_planar(name, fn, N, y, sec, lo, hi, zones, tm):
    """fn(f) -> (s0, p0, a0, bends) in the (z, x) plane at tool height y."""
    s = sgrid(lo, hi, zones)

    def V(f):
        p, th = bend2d(s, *fn(tm(f))); P3 = np.c_[p[:, 1], np.full(len(s), y), p[:, 0]]; U = np.c_[np.cos(th), 0*s, -np.sin(th)]
        return sweep(P3, U, ev([0, 1., 0]), sec)
    return anim_mesh(name, V, N, 'wire')


def bird(N=60, tm=lambda f: f, cam=None):
    T = Tool('bird'); h = H18; R = BIRD_R+h; ph = lambda f: D(150)*ramp(f, 13, 38); wmax = R*D(150)
    wire_planar('Round wire 0.018 in', lambda f: (0, (0, 0), 0, [(-R*ph(f), R*ph(f), ph(f))]), N, BIRD_Y, circle(h, 16), -15, 17, [(-wmax, 0)], tm)
    th = lambda f: lerp(f, (3, D(6)), (11, 0), (46, 0), (52, D(5)))
    T.animate(N, lambda f: G_T(snap(tm(f), -2, 9, [0, -16, 0])+lerp(tm(f), (47, [0, 0, 0]), (59, [0, -9, 0]))), lambda f: th(tm(f)), fixed=1)
    camera(N, **(cam or dict(a=dict(t=(1.5, 17, -.5), d=(-.12, .62, .78), up=(0, 1, 0), H=38), b=dict(t=(1.5, 18, -1.), d=(.05, .82, .58), H=27))), pulses=[11])


def G_T(d): M = np.eye(4); M[:3, 3] = d; return M


def tweed(N=60, tm=lambda f: f, cam=None):
    A, B = Tool('tweed', 'Tweed A'), Tool('tweed', 'Tweed B'); zA, zB = 4.6, -4.6; ph = lambda f: D(-32)*ramp(f, 14, 38); w, hh = RECT19; sec = rect(w, hh, .04); s = sgrid(-11, 10, [(zB+.9, zA-.9)], .12, 1.)

    def V(f):
        a = ph(tm(f))*np.clip((zA-.95-s)/(zA-zB-1.9), 0, 1); c, q = np.cos(a), np.sin(a)
        return sweep(np.c_[0*s, 0*s+TWEED_Y, s], np.c_[c, q, 0*s], np.c_[-q, c, 0*s], sec)
    anim_mesh('Rectangular wire 0.019 x 0.025 in', V, N, 'wire', angle=20)
    th = lambda f: lerp(f, (3, D(5)), (11, 0), (52, 0), (58, D(4)))
    e = lambda f: snap(tm(f), -2, 9, [0, -16, 0])
    A.animate(N, lambda f: shift(G_T([0, 0, zA]), e(f)), lambda f: th(tm(f)))
    B.animate(N, lambda f: shift(rot((0, 0, 1), ph(tm(f)), (0, TWEED_Y, 0))@G_T([0, 0, zB]), e(f)), lambda f: th(tm(f)))
    camera(N, **(cam or dict(a=dict(t=(0, 17, 0), d=(.72, .42, .62), up=(0, 1, 0), H=44), b=dict(t=(0, 21.8, .3), d=(.50, .50, .80), H=23))), pulses=[11])


def nance(N=60, tm=lambda f: f, cam=None):
    T = Tool('nance'); h = H16; R = .5+h; a0 = -1.5; rb = .32; L = a0-np.pi*R-3.5
    q = lambda f: (np.pi*ramp(f, 12, 30), D(90)*ramp(f, 29, 41))

    def spec(f):
        a, b = q(f); return 0, (0, 0), 0, [(a0-R*a, R*a, a), (L-rb*np.pi/2, rb*np.pi/2, -b), (2.0, rb*np.pi/2, -b)]
    wire_planar('Rectangular wire 0.016 x 0.022 in', spec, N, NANCE_Y, rect(2*h, .022*IN, .04), -22, 12, [(a0-R*np.pi, a0), (L-.6, L), (2., 2.6)], tm)
    th = lambda f: lerp(f, (3, D(6)), (11, 0), (45, 0), (50, D(3.2)))
    T.animate(N, lambda f: G_T(snap(tm(f), -2, 9, [0, -16, 0])+lerp(tm(f), (47, [0, 0, 0]), (59, [0, -8.5, 0]))), lambda f: th(tm(f)), fixed=1)
    camera(N, **(cam or dict(a=dict(t=(.7, 16, -.5), d=(-.10, .60, .80), up=(0, 1, 0), H=40), b=dict(t=(.7, 17, -.2), d=(.10, .80, .60), H=26))), pulses=[11, 30])


def three(N=60, tm=lambda f: f, cam=None):
    T = Tool('three'); rs = ra = .5+H18; a = 2.05; ph = lambda f: D(24)*ramp(f, 13, 34); xa = lambda p: (rs+ra-a*np.sin(p))/np.cos(p)-rs; pm = D(24)
    wire_planar('Round wire 0.018 in', lambda f: (0, (0, xa(ph(f))-ra), 0, [(-ra*ph(f), 2*ra*ph(f), 2*ph(f))] if ph(f) > 1e-6 else []), N, THREE_Y, circle(H18, 16), -17, 17, [(-ra*pm, ra*pm)], tm)
    base = lambda f: np.arcsin((xa(ph(f))-ra)/THREE_Y)/2
    th = lambda f: base(f)+lerp(f, (3, D(5)), (11, 0), (42, 0), (50, D(5)))
    T.animate(N, lambda f: G_T(snap(tm(f), -2, 9, [0, -16, 0])+lerp(tm(f), (48, [0, 0, 0]), (59, [0, -5, 0]))), lambda f: th(tm(f)), fixed=-1)
    camera(N, **(cam or dict(a=dict(t=(-.2, 17.5, 0), d=(.45, .52, .74), up=(0, 1, 0), H=38), b=dict(t=(-.2, 20, 0), d=(.12, .84, .52), H=24))), pulses=[11])


def omega(N=60, tm=lambda f: f, cam=None):
    T = Tool('omega'); h = H16; R = OMEGA_R+h; pm, rb = D(148), .36
    psi = lambda f: D(80)*ramp(f, 11, 23)+(pm-D(80))*ramp(f, 22, 42); rho = lambda f: pm*ramp(f, 23, 42)

    def spec(f):
        p, r = psi(f), rho(f); return 0, (0, OMEGA_C-R), 0, [(0, R*p, p), (-R*p, R*p, p), (R*pm, rb*pm, -r), (-R*pm-rb*pm, rb*pm, -r)]
    m = R*pm+rb*pm; wire_planar('Round wire 0.016 in', spec, N, OMEGA_Y, circle(h, 16), -19, 19, [(-m, m)], tm)
    th = lambda f: lerp(f, (3, D(8)), (9, D(3.6)), (22, 0), (45, 0), (50, D(6)))
    T.animate(N, lambda f: G_T(snap(tm(f), -2, 9, [0, -16, 0])+lerp(tm(f), (48, [0, 0, 0]), (59, [0, -12, 0]))), lambda f: th(tm(f)), fixed=1)
    u = (-.75, .6, 0)
    camera(N, **(cam or dict(a=dict(t=(.6, 14.5, 0), d=(-.25, .62, .74), up=(-.35, 1, 0), H=38), b=dict(t=(.8, 14.7, 0), d=(-.1, .93, .36), up=(-.95, .25, 0), H=21))), pulses=[22])


def crimp(N=60, tm=lambda f: f, cam=None):
    T = Tool('crimp'); w, hh = RECT19; t = .28; a = w/2+t/2+.012; top = hh/2+t/2+.012; arm = .80; s = sgrid(-1.35, 1.35, [(-.6, .6)], .05, .1); y0 = CRIMP_Y
    al = lambda f: D(24)*(1-ramp(f, 16, 27)); wire = sweep(np.c_[0*np.arange(2.), 0*np.arange(2.)+y0, [-22., 22.]], ev([1., 0, 0]), ev([0, 1., 0]), rect(w, hh, .04)); add_mesh('Rectangular wire 0.019 x 0.025 in', wire, 'wire', angle=20)

    def V(f):
        r = .16; ang = np.pi/2-al(tm(f)); st = a-r; p, h = bend2d(s, 0, (0, y0+top), 0, [(st, r*np.pi/2, -ang), (-st-r*np.pi/2, r*np.pi/2, -ang)]); n = np.c_[-np.sin(h), np.cos(h)]
        o = np.r_[p+n*t/2, (p-n*t/2)[::-1]]; S = [np.c_[o, np.full(len(o), z)] for z in (-.75, .75)]; return G.skin(S)
    hook = empty('Hook on wire'); sl = lambda f: G_T([0, 0, lerp(tm(f), (0, -5.), (9, 0.))]); anim_matrix(hook, sl, N); anim_mesh('Crimpable hook sleeve', V, N, 'bracket', hook, angle=35)
    yp = y0+top+t/2; add_mesh('Hook post', G.rod([(yp-.12, 0, 0, .33), (yp+.4, 0, 0, .27), (yp+2.5, 0, 0, .27)]), 'bracket', hook)
    b = np.linspace(-np.pi/2, np.pi/2, 13); add_mesh('Hook ball', G.skin([np.c_[.52*max(np.cos(q), .02)*np.cos(np.linspace(0, 2*np.pi, 24, endpoint=False)), np.full(24, yp+2.75+.52*np.sin(q)), .52*max(np.cos(q), .02)*np.sin(np.linspace(0, 2*np.pi, 24, endpoint=False))] for q in b]), 'bracket', hook, angle=60)
    m = w/2+t; out = lambda f: a+.07*np.sin(al(f))/np.sin(D(24))+t/2*np.cos(al(f))+(arm-.02)*np.sin(al(f)); con = lambda f: np.arcsin(max(out(f)-m, 0)/(y0-.4))
    th = lambda f: con(f)+lerp(f, (4, D(6)), (16, 0), (36, 0), (44, D(7)))
    T.animate(N, lambda f: G_T(snap(tm(f), 0, 11, [0, -16, 0])+lerp(tm(f), (43, [0, 0, 0]), (58, [0, -9, 0]))), lambda f: th(tm(f)))
    camera(N, **(cam or dict(a=dict(t=(0, 16, 0), d=(.55, .42, .74), up=(0, 1, 0), H=38), b=dict(t=(0, 18.2, 0), d=(.72, .20, .66), H=22))), pulses=[26])


# ------------------------------------------------------------------ tooth shots
class Anat:
    def __init__(self, region):
        self.z = np.load(PROJ/'assets'/f'anatomy_{region}.npz'); z = self.z
        for k in z.files:
            if k.startswith('V_') and len(z['F_'+k[2:]]):
                n = k[2:]; add_mesh(n, (z[k], [tuple(q) for q in z['F_'+n].tolist()]), 'gingiva' if 'gingiva' in n or 'plug' in n else 'enamel', angle=180)
                if n.startswith('gingiva'):                                 # close the display crop so no hollow shell is seen
                    me = bpy.data.meshes[n]; bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=.002); r = bmesh.ops.holes_fill(bm, edges=[e for e in bm.edges if e.is_boundary], sides=0)
                    for q in r['faces']: q.smooth = False
                    bmesh.ops.triangulate(bm, faces=r['faces']); bm.to_mesh(me); bm.free()

        if region == 'molar':                                               # empty socket of the absent 18 -> healed tuberosity (display only)
            V = z['V_gingiva_upper']; q = np.r_[V[(V[:, 0] < -4.2) & (V[:, 2] > -24)], V[(V[:, 0] < -1.5) & (V[:, 2] > -14) & (V[:, 1] > 6.5)], [[-8.6, 1.9, -5.5], [-6.6, 1.7, -6.5], [-9.8, 3.0, -4.6], [-7.6, 2.4, -2.6], [-8., 2.4, -9.5]]]; bm = bmesh.new(); [bm.verts.new(p) for p in q.tolist()]
            h = bmesh.ops.convex_hull(bm, input=bm.verts); bmesh.ops.delete(bm, geom=list({e for e in h['geom_interior']+h['geom_unused'] if isinstance(e, bmesh.types.BMVert)}), context='VERTS')
            me = bpy.data.meshes.new('gingiva tuberosity'); bm.to_mesh(me); bm.free(); ob = bpy.data.objects.new('gingiva tuberosity', me); bpy.context.scene.collection.objects.link(ob); me.materials.append(mat('gingiva'))
            r = ob.modifiers.new('r', 'REMESH'); r.mode = 'VOXEL'; r.voxel_size = .45; r.use_smooth_shade = True; r = ob.modifiers.new('s', 'SMOOTH'); r.factor = .5; r.iterations = 45

    def M(self, f): return self.z[f'M_{f}']

    def surf(self, f):
        H = self.z[f'H_{f}']; H = np.where(H < -6, np.median(H), H)

        def s(x, y):
            i, j = (np.clip((np.asarray(q)+2.6)/.1, 0, 51.999) for q in (x, y)); a, b = i.astype(int), j.astype(int); u, v = i-a, j-b
            return H[a, b]*(1-u)*(1-v)+H[a+1, b]*u*(1-v)+H[a, b+1]*(1-u)*v+H[a+1, b+1]*u*v
        return s

    def put(self, f, name, vf, m, angle=32):
        ob = add_mesh(name, vf, m, angle=angle); ob.matrix_world = Matrix(self.M(f).tolist()); return ob

    def bracket(self, f):
        return self.put(f, f'Bracket {f}', G.merge(G.bracket_parts(), G.pad(self.surf(f))), 'bracket')

    def archwire(self, teeth, sec, ends=(6, 6), name='Archwire'):
        P, T, Z = [], [], []
        for f in teeth: M = self.M(f); P.append(M[:3, 3]+M[:3, 2]*G.SLOT_Z); T.append(M[:3, 0]); Z.append(M[:3, 2])
        pts, zz = [P[0]-T[0]*ends[0]], [Z[0]]
        for i in range(len(P)-1):
            d = np.linalg.norm(P[i+1]-P[i]); A, B = P[i]+T[i]*1.75, P[i+1]-T[i+1]*1.75; pts.append(P[i]-T[i]*1.75); zz.append(Z[i])
            for u in np.linspace(0, 1, 14):
                k = d*.55; h = (2*u**3-3*u**2+1)*A+(u**3-2*u**2+u)*k*T[i]+(-2*u**3+3*u**2)*B+(u**3-u**2)*k*T[i+1]; pts.append(h); zz.append(Z[i]*(1-u)+Z[i+1]*u)
        pts += [P[-1]+T[-1]*1.75, P[-1]+T[-1]*ends[1]]; zz += [Z[-1]]*2; pts = ev(pts); zz = ev(zz)
        t = np.gradient(pts, axis=0); t /= np.linalg.norm(t, axis=1)[:, None]; zz -= t*(zz*t).sum(1)[:, None]; zz /= np.linalg.norm(zz, axis=1)[:, None]
        return add_mesh(name, sweep(pts, np.cross(zz, t), zz, sec), 'wire', angle=25)

    def module(self, f, m='elastic', r=.24):
        P = G.tie_path(); U, W = G.closed_frames(P); return self.put(f, f'Elastomeric module {f}', sweep(P, U, W, circle(r, 12), True), m, 180)


def weingart(N=60):
    A = Anat('molar'); f0 = 16; O = A.M(f0); Oi = np.linalg.inv(O)          # work in the frame of tooth 16
    root = empty('Anatomy in tooth-16 frame', M=Oi)
    for o in list(bpy.context.scene.objects):
        if o.type == 'MESH': o.parent = root
    s = A.surf(f0); add_mesh('Molar tube 16', G.merge(G.tube_part(), G.pad(s, 1.85, 1.45, .5)), 'bracket')
    z = G.SLOT_Z; h = H18; x1 = -3.4; go = 9.5                             # final wire end 1.7 mm distal to the tube
    wire = sweep(np.c_[np.r_[x1, x1+.08, np.linspace(x1+1, 46, 40)], np.zeros(42), np.full(42, z)], ev([0, 1., 0]), ev([0, 0, 1.]), circle(h, 16)); wire[0][:16, 1:] = (wire[0][:16, 1:]-[0, z])*.7+[0, z]
    mv = lambda f: lerp(f, (0, [go+1.2, -1.6, .9]), (10, [go-.6, 0, 0]), (14, [go-1.2, 0, 0]), (40, [0, 0, 0]))
    w = add_mesh('Round archwire 0.018 in', wire, 'wire'); anim_matrix(w, lambda f: G_T(mv(f)), N)
    T = Tool('weingart'); xg = 6.6; M = frame((0, -.62, -.78), (.0, .78, -.62), (0, WEIN_Y, -3.05), (xg, 0, z))
    if M[0, 2] < 0: M = frame((0, .62, .78), (.0, .78, -.62), (0, WEIN_Y, -3.05), (xg, 0, z))
    back = M[:3, 1]*-1
    T.animate(N, lambda f: shift(M, mv(f)+lerp(f, (46, [0, 0, 0]), (59, back*9+ev([2, 0, 0])))), lambda f: lerp(f, (42, 0), (48, D(6))))
    camera(N, dict(t=(5.0, -2.5, 0), d=(.95, -.16, .8), up=(0, 1, 0), H=46), dict(t=(3.0, -1.2, 0), d=(.72, -.12, .9), H=29), pulses=[40])


def distal(N=60, tm=lambda f: f, cam=None, free=False):
    """Blades close vertically, flush (tube-side) face at the cut; the pads behind the blades keep the fragment."""
    w = (.016*IN, .022*IN); sec = rect(*w, .04)                             # local: x = across the jaws, z = buccal
    if not free:
        A = Anat('molar'); add_mesh('Molar tube 17', G.merge(G.tube_part(), G.pad(A.surf(17), 1.85, 1.45, .5)), 'bracket'); add_mesh('Molar tube 16', G.merge(G.tube_part(), G.pad(A.surf(16), 1.85, 1.45, .5)), 'bracket').matrix_world = Matrix(A.M(16).tolist())
        M = frame((0, 1, 0), (-1, 0, 0), (0, DIST_CUT, DIST_Z), (-2.02, 0, G.SLOT_Z))
    else: M = np.eye(4)
    y0, yc, y1 = (-34 if free else -31), DIST_CUT, DIST_CUT+5.6
    W = lambda a, b: sweep(np.c_[[0., 0.], [a, b], [DIST_Z]*2], ev([1., 0, 0]), ev([0, 0, 1.]), sec)
    def pinch(a, b):                                                        # chisel end left by the blade bevel
        V, F = W(a, b); V = np.r_[V[:len(sec)], V[:len(sec)]+[0, .24, 0], V[len(sec):]]; V[:len(sec), 0] *= .06; return G.skin(V.reshape(3, len(sec), 3))
    trim = lambda vf, i, d: (lambda f: (vf[0]+(np.eye(3)[1 if free else 0]*d*(1 if tm(f) >= cut else 0))[None]*np.isin(np.arange(len(vf[0])), i)[:, None], vf[1]))
    cut = 21
    if free: v = W(y0, yc); main = anim_mesh('Archwire (stays)', trim(v, np.arange(len(sec), 2*len(sec)), -.17), N, 'wire', angle=20)
    else:                                                                  # through both tubes: follow the arch mesially
        P16 = A.M(16); a = ev([-2.02, 0, G.SLOT_Z]); b = ev([1.9, 0, G.SLOT_Z]); c0 = P16[:3, 3]+P16[:3, 2]*G.SLOT_Z; t1 = P16[:3, 0]; c = c0-t1*1.9; d = np.linalg.norm(c-b); u = np.linspace(0, 1, 16)[:, None]; hm = (2*u**3-3*u**2+1)*b+(u**3-2*u**2+u)*d*ev([1., 0, 0])+(-2*u**3+3*u**2)*c+(u**3-u**2)*d*t1
        P = np.r_[[a], hm, [c0+t1*1.9, c0+t1*22]]; t = np.gradient(P, axis=0); t /= np.linalg.norm(t, axis=1)[:, None]; zz = np.cross(t, [0, 1., 0]); zz /= np.linalg.norm(zz, axis=1)[:, None]; v = sweep(P, np.cross(zz, t), zz, sec); main = anim_mesh('Archwire (stays)', trim(v, np.arange(len(sec)), .17), N, 'wire', angle=20)
    th = lambda f: lerp(f, (6, D(7)), (cut-5, D(.75)), (cut, 0)) if f < cut else 0.
    away = lambda f: lerp(f, (28, [0, 0, 0]), (38, ev([0, .5, 5.2]) if not free else ev([0, 2, 0])), (55, ev([-7.5, -.5, 7.5]) if not free else ev([0, 7, 0])))
    pose = lambda f: M@G_T(snap(tm(f), -2, 9, [0, -3, 12] if not free else [0, 0, 0])+away(tm(f)))@rot((1, 0, 0), D(-16)*ramp(tm(f), 32, 56)*(0 if free else 1), (0, DIST_CUT, DIST_Z))
    T = Tool('distal'); T.animate(N, pose, lambda f: th(tm(f)))
    frag = add_mesh('Distal fragment (held)', pinch(yc, y1), 'wire', angle=20); anim_matrix(frag, lambda f: pose(f) if tm(f) >= cut else M, N)
    camera(N, **(cam or dict(a=dict(t=(1.0, -3.5, 1), d=(-.36, -.08, 1), up=(-.42, 1, 0), H=42), b=dict(t=(-1.0, -2.6, 2.), d=(-.50, -.16, 1), H=26))), pulses=[f for f in range(N) if tm(f) >= cut and tm(f-1) < cut])


def tie_mesh(P, r, closed=False):
    if closed: U, W = G.closed_frames(P)
    else:
        t = np.gradient(P, axis=0); t /= np.linalg.norm(t, axis=1)[:, None]; U = np.cross(t, [.05, .02, 1.]); U /= np.linalg.norm(U, axis=1)[:, None]; W = np.cross(U, t)
    return sweep(P, U, W, circle(r, 10), closed)


def ligcut(N=60):
    A = Anat('incisor'); [A.bracket(f) for f in (12, 11, 21)]; A.archwire((12, 11, 21), rect(.016*IN, .022*IN, .04), (9, 9)); r = .010*IN/2
    full = G.tie_path(yl=-1.36, zl=.90, yu=1.25, zu=.80, hx=1.74, p=.28, N=160, zmid=2.13, start=-np.pi/2)      # starts at the incisal span
    for f in (12, 21): A.put(f, f'Steel ligature {f}', tie_mesh(full, r, True), 'wire', 180)
    n = 160; loop = np.r_[full, full[:1]]; a, b = loop[:81], loop[80:]; cut = 23
    def half(P, sgn, free_first):
        def V(f):
            k = ramp(f, cut, cut+7)*(1+.25*np.exp(-(f-cut)/5.)*np.sin((f-cut)*1.3)) if f >= cut else 0.
            k2 = ramp(f, cut+1, cut+5); k3 = ramp(f, cut+3.5, cut+10); u = np.linspace(1, 0, len(P)) if free_first else np.linspace(0, 1, len(P)); q = np.clip((u-.45)/.55, 0, 1)**2
            return tie_mesh(P+np.c_[sgn*(.2*k+(.26 if f >= cut else 0))*q, -.95*q*k2, 1.35*q*k3], r)
        return V
    anim_mesh('Ligature end A', half(a, 1, True), N, 'wire', angle=180); anim_mesh('Ligature end B', half(b, -1, False), N, 'wire', angle=180)
    T = Tool('ligcut'); yt = ev([0, .50, -.866]); xt = ev([0, .866, .50]); M = frame(xt, yt, (0, 24.95, 0), full[0]); M2 = frame(-xt, yt, (0, 24.95, 0), full[0]); M = M if M[0, 2] > 0 else M2
    th = lambda f: lerp(f, (2, D(3.2)), (10, D(.62)), (cut-3, D(.5)), (cut, 0), (cut+12, 0), (cut+20, D(4)))
    T.animate(N, lambda f: shift(M, -M[:3, 1]*(snap(f, -4, 16, 14.)+lerp(f, (cut+5, 0.), (56, 10.)))), th)
    camera(N, dict(t=(0, -1.6, .5), d=(-.80, -.06, .72), up=(0, 1, 0), H=36), dict(t=(0, -.6, 1), d=(-.62, -.10, .85), H=19), pulses=[cut])


def holder(N=60):
    A = Anat('incisor'); [A.bracket(f) for f in (12, 21)]
    M0 = [0, 0, 0]; off = lambda f: lerp(f, (0, [-2.4, -4.2, 8.5]), (15, [.25, -.5, 2.2]), (25, M0)); tilt = lambda f: rot((0, 0, 1), D(9)*(1-ramp(f, 6, 25)), (0, 0, 1.5))
    b = A.bracket(11); pose = lambda f: G_T(off(f))@tilt(f); anim_matrix(b, pose, N)
    cm = G.pad(lambda x, y: A.surf(11)(x, y)-.015, 1.6, 1.65, .09, .0); ad = add_mesh('Bonding composite (thin layer)', cm, 'composite'); anim_matrix(ad, pose, N)
    T = Tool('holder'); th0 = (1.5-.165)/117.6; M = frame((1, 0, 0), (0, .80, -.60), (0, 25.6, 0), (0, 0, 1.52)); anim_matrix(T.motion, lambda f: shift(pose(f)@M, lerp(f, (36, M0), (58, -M[:3, 1]*10))), N)
    th = lambda f: th0+lerp(f, (28, 0), (35, .0105))
    for s, a in T.arm.items(): anim_rotz(a, lambda f, s=s: s*th(f), N)
    camera(N, dict(t=(-.6, -2.2, 1), d=(-.34, -.14, 1), up=(0, 1, 0), H=42), dict(t=(0, -.8, 1), d=(-.22, -.06, 1), H=25), pulses=[25])


def mathieu(N=60):
    A = Anat('incisor'); [A.bracket(f) for f in (12, 11, 21)]; A.archwire((12, 11, 21), rect(.016*IN, .022*IN, .04), (9, 9)); [A.module(f) for f in (12, 21)]
    keys = [(0, dict(yl=-1.8, zl=2.9, tri=1., py=-2.6, pz=3.4)), (9, dict(yl=-1.8, zl=2.9, tri=1., py=-3.0, pz=3.2)), (21, dict(yl=-2.6, zl=2.75, tri=1., py=-4.3, pz=2.75)), (28, dict(yl=-2.55, zl=2.7, tri=.0, py=-3., pz=2.7)), (33, dict(yl=-2.45, zl=.95, tri=0., py=-2.4, pz=.9)), (38, dict(tri=0., py=-1.27, pz=.78))]
    K = [(f, G.tie_path(**k)) for f, k in keys]; L0 = np.linalg.norm(np.diff(K[-1][1], axis=0), axis=1).sum(); path = lambda f: lerp(f, *K)

    def V(f): P = path(f); L = np.linalg.norm(np.diff(P, axis=0), axis=1).sum(); return tie_mesh(P, .24*np.sqrt(min(1.15, L0/L)), True)
    anim_mesh('Elastomeric module 11', V, N, 'elastic', angle=180); g = lambda f: path(min(f, 38))[90]                       # gripped point = lowest point of the loop
    T = Tool('mathieu'); yt = ev([0, .50, -.866]); M = frame((0, .866, .50), yt, (0, 23.15, 0), (0, 0, 0)); M = M if M[0, 2] > 0 else frame((0, -.866, -.50), yt, (0, 23.15, 0), (0, 0, 0))
    T.animate(N, lambda f: shift(M, g(f)-yt*lerp(f, (36, 0.), (39, .55), (43, 1.8), (57, 10.))), lambda f: lerp(f, (35, 0), (38, D(.35)), (46, D(.8)), (52, D(3.5))))
    camera(N, dict(t=(.3, -2.6, 1), d=(.74, -.06, .80), up=(0, 1, 0), H=38), dict(t=(0, -1., 1), d=(.42, -.04, .95), H=21), pulses=[38])


def debond(N=60):
    A = Anat('incisor'); [A.bracket(f) for f in (12, 21)]; s = A.surf(11); base = G.merge(G.bracket_parts(), G.pad(s)); bm = np.asarray(base[0])
    add_mesh('Residual adhesive (stays on enamel)', G.pad(lambda x, y: s(x, y)-.02, 1.45, 1.5, .075, .0), 'composite')

    def V(f):                                                               # ductile base: edges ride up on the wedges, wings pinch
        k = ramp(f, 15, 24); v = bm.copy(); e = np.clip((np.abs(v[:, 0])-1.05)/.65, 0, 1)**1.5; low = np.clip((.95-v[:, 2])/.6, 0, 1); v[:, 2] += .42*k*e*low; v[:, 0] -= np.sign(v[:, 0])*(.16*e*low+.05*np.clip(np.abs(v[:, 0])-.5, 0, 1))*k; return v, base[1]
    off = lambda f: lerp(f, (24, [0, 0, 0]), (30, [0, -.2, .9]), (54, [0, -3.6, 5.0])); tl = lambda f: rot((1, 0, 0), D(-12)*ramp(f, 24, 32)+D(-14)*ramp(f, 32, 56), (0, 0, .6)); pose = lambda f: G_T(off(f))@tl(f)
    br = anim_mesh('Bracket 11', V, N, 'bracket'); anim_matrix(br, pose, N)
    al = D(27); yt = ev([0, np.cos(al), -np.sin(al)]); M = frame((1, 0, 0), yt, (0, 20.3, -6.0), (0, 0, .0)); hd = M[:3, :3]@ev([0, .707, -.707]); M = shift(M, -hd*.09+ev([0, 0, max(float(np.max(s(x*np.linspace(1.45, 2., 6)[:, None], np.linspace(-1.6, 1.6, 9)[None]))) for x in (1, -1))+.30]))
    T = Tool('debond'); th = lambda f: lerp(f, (5, D(4.6)), (14, D(.62)), (24, 0))
    T.animate(N, lambda f: pose(f)@shift(M, -hd*snap(f, -1, 12, 11.)), th)
    camera(N, dict(t=(0, -1.8, 1.5), d=(-.62, .40, .80), up=(0, 1, 0), H=40), dict(t=(0, -.9, 1.6), d=(-.72, .46, .72), H=23), pulses=[24])


# ------------------------------------------------------------------ hook and final
CAM0 = dict(t=(0, 14.0, -4), d=(.42, .34, -.84), up=(0, 1, 0), H=36)
CAM1 = dict(t=(0, 17.0, -4), d=(.30, .46, -.84), up=(0, 1, 0), H=25)


def h1(): distal(20, lambda f: 11+f*.95, dict(a=CAM0, b=CAM1, ease=lambda f: max(f, 0)/19), free=True)
def h2(): tweed(20, lambda f: 16+f*1.2, dict(a=dict(t=(0, 20, 0), d=(.70, .45, .62), up=(0, 1, 0), H=31), b=dict(t=(0, 21.5, 0), d=(.62, .55, .72), H=24)))
def h3(): nance(20, lambda f: 15+f*1.5, dict(a=dict(t=(.7, 16.5, 0), d=(-.12, .72, .68), up=(0, 1, 0), H=29), b=dict(t=(.7, 17, 0), d=(.05, .84, .55), H=22)))


ORDER = ['distal', 'ligcut', 'bird', 'tweed', 'nance', 'three', 'omega', 'holder', 'mathieu', 'crimp', 'debond', 'weingart']
TIPY = dict(weingart=25, distal=21.5, ligcut=25.2, bird=26.6, tweed=25, nance=23, three=24.3, omega=23.3, holder=26, mathieu=23.5, crimp=19.4, debond=21)


def final(N=120):
    """All 12 instruments, working ends towards the title; the last move lands exactly on frame 0 of the hook."""
    hold = 96
    for i, k in enumerate(ORDER):
        T = Tool(k); a = -i*np.pi/6; R = 31.+15.*np.cos(a)**2; base = rot((0, 0, 1), a)@G_T([0, -R-TIPY[k], 0]); d = i*.8
        if k == 'distal': base = base@rot((0, 1, 0), np.pi)              # head side towards the viewer, as in the hook
        if k == 'nance' or k == 'three': base = base@rot((0, 1, 0), D(35))
        op = {'distal': 0, 'holder': 0}.get(k, D(3.2)); t11 = th11()
        th = (lambda f, op=op, d=d: op*(1-.8*np.exp(-((f-24-d)/4.)**2))) if k != 'distal' else (lambda f: t11)
        anim_matrix(T.motion, lambda f, base=base, d=d: base@G_T(snap(f, d-3, d+8, [0, -75, 0])), N)
        for s, arm in T.arm.items(): anim_rotz(arm, lambda f, s=s, th=th, k=k: (s*.004 if k == 'holder' else -s*th(f)), N)
        if k == 'distal':
            O = base; sec = rect(.016*IN, .022*IN, .04)
            w = add_mesh('Archwire', sweep(np.c_[[0., 0.], [-34, DIST_CUT+5.6], [DIST_Z]*2], ev([1., 0, 0]), ev([0, 0, 1.]), sec), 'wire', angle=20); anim_matrix(w, lambda f: base0(O)@G_T(snap(f, -3, 8, [0, -75, 0])), N)
    c = CAM0; e = lambda f: float(G.smooth((f-hold)/(N-1-hold))) if f > hold else 0.
    Rm = O[:3, :3]; b = {**c, 't': tuple(O[:3, 3]+Rm@ev(c['t'])), 'd': tuple(Rm@ev(c['d'])), 'up': tuple(Rm@ev(c['up']))}
    camera(N, dict(t=(0, 0, 0), d=(0, 0, 1), up=(0, 1, 0), H=212), b, ease=e, env=b, ap=2.)


def base0(O): return O
def th11(): return float(lerp(11, (6, D(7)), (16, D(.75))))


SHOTS = [('S00A_hook_distal', h1, 20), ('S00B_hook_tweed', h2, 20), ('S00C_hook_nance', h3, 20), ('S01_weingart', weingart, 60), ('S02_distal_end_cutter', distal, 60), ('S03_ligature_cutter', ligcut, 60),
         ('S04_bird_beak_139', bird, 60), ('S05_tweed_torque', tweed, 60), ('S06_nance_loop', nance, 60), ('S07_three_prong', three, 60), ('S08_omega_loop', omega, 60), ('S09_bracket_holder', holder, 60),
         ('S10_mathieu', mathieu, 60), ('S11_crimping', crimp, 60), ('S12_bracket_remover', debond, 60), ('S13_final', final, 120)]
START = np.cumsum([0]+[n for _, _, n in SHOTS])


def build(name):
    n, fn, N = next(q for q in SHOTS if q[0].startswith(name)); new_scene(n, N); fn(); return n, N


if __name__ == '__main__':
    out = PROJ/'build'; out.mkdir(exist_ok=True)
    for nm in sys.argv[1:]:
        for s in [q[0] for q in SHOTS if q[0].startswith(nm)]:
            n, N = build(s); bpy.ops.wm.save_as_mainfile(filepath=str(out/f'{n}.blend'), compress=True); print('BUILT', n, N, flush=True)
    sys.stdout.flush(); import os; os._exit(0)
