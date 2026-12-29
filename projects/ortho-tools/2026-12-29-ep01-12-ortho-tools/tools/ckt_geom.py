"""CK ORTHO TOOLS — pure numpy geometry (mm). Tool frame of the library: +Y to the tip, X = jaw opening, hinge at origin.
Visual deformation only: wires are length-preserving centrelines bent by prescribed curvature. NOT a FEM result."""
import numpy as np
pi = np.pi
IN = 25.4


def pchip(xk, yk, x):
    xk = np.asarray(xk, float); yk = np.asarray(yk, float)
    if yk.ndim == 1: yk = yk[:, None]
    h = np.diff(xk)[:, None]; d = np.diff(yk, axis=0) / h; m = np.zeros_like(yk)
    if len(xk) > 2:
        same = d[:-1] * d[1:] > 0
        with np.errstate(all='ignore'):
            hm = 2 * d[:-1] * d[1:] / (d[:-1] + d[1:])
        m[1:-1] = np.where(same, np.nan_to_num(hm), 0)
    m[0], m[-1] = d[0], d[-1]
    i = np.clip(np.searchsorted(xk, x, 'right') - 1, 0, len(xk) - 2); t = ((x - xk[i]) / (xk[i + 1] - xk[i]))[:, None]; H = h[i]
    return (2*t**3-3*t**2+1)*yk[i] + (t**3-2*t**2+t)*H*m[i] + (-2*t**3+3*t**2)*yk[i+1] + (t**3-t**2)*H*m[i+1]


def rrect(x0, x1, y0, y1, r0, r1, n=6):
    """Rounded rectangle; r0 = corner radius on the x0 side, r1 on the x1 side. CCW, 4*n points + edge midpoints kept constant."""
    w, h = x1 - x0, y1 - y0
    r0 = min(r0, w * .49, h * .49); r1 = min(r1, w * .49, h * .49); out = []
    for cx, cy, r, a in ((x1 - r1, y1 - r1, r1, 0), (x0 + r0, y1 - r0, r0, pi/2), (x0 + r0, y0 + r0, r0, pi), (x1 - r1, y0 + r1, r1, 1.5*pi)):
        t = a + np.linspace(0, pi/2, n); out.append(np.c_[cx + r*np.cos(t), cy + r*np.sin(t)])
    return np.concatenate(out)


def circle(r, n=20):
    t = np.linspace(0, 2*pi, n, endpoint=False); return np.c_[r*np.cos(t), r*np.sin(t)]


def skin(secs, closed=False):
    """secs: K x M x 3 -> verts, faces (caps unless closed)."""
    secs = np.asarray(secs); K, M = secs.shape[:2]; F = []
    for k in range(K if closed else K - 1):
        k2 = (k + 1) % K
        F += [(k*M+i, k*M+(i+1) % M, k2*M+(i+1) % M, k2*M+i) for i in range(M)]
    if not closed: F += [tuple(range(M))[::-1], tuple((K-1)*M+i for i in range(M))]
    return secs.reshape(-1, 3), F


def jaw(s, rows, dense=10, linear=False, tip=.25, r_in=.12, r_out=1.2, n=7):
    """One beak on side s. rows: (y, m, b, zlo, zhi[, beta_deg, zc]) : x from s*m (medial face) to s*b (back), section spans
    zlo..zhi measured along the section normal from the path point (y, zc). beta bends the path toward -Z."""
    R = np.array([list(r) + [0, 0][len(r)-5:] if len(r) < 7 else r for r in rows], float)
    k = np.arange(len(R)); u = np.linspace(0, len(R)-1, (len(R)-1)*dense+1)
    if linear: Q = np.stack([np.interp(u, k, R[:, j]) for j in range(7)], 1)
    else:
        # parametrise by accumulated y so that curvature is even
        t = np.r_[0, np.cumsum(np.hypot(np.diff(R[:, 0]), np.diff(R[:, 6])) + 1e-6)]
        Q = pchip(t, R, np.interp(u, k, t))
    e = min(tip, (Q[-1, 2]-Q[-1, 1])*.45, (Q[-1, 4]-Q[-1, 3])*.45)
    if e > 0:                                           # rounded end
        L = Q[-1].copy(); b = np.radians(L[5]); add = []
        for a in np.linspace(0, pi/2, 6)[1:]:
            q = L.copy(); ins = e*(1-np.cos(a)); q[0] += e*np.sin(a)*np.cos(b); q[6] -= e*np.sin(a)*np.sin(b)
            q[1] += ins*.35; q[2] -= ins; q[3] += ins; q[4] -= ins; add.append(q)
        Q = np.r_[Q, add]
    S = []
    for y, m, bk, zl, zh, be, zc in Q:
        p = rrect(m, bk, zl, zh, r_in, min(r_out, (bk-m)*.48), n); b = np.radians(be)
        S.append(np.c_[s*p[:, 0], y + p[:, 1]*np.sin(b), zc + p[:, 1]*np.cos(b)])
    return skin(S)


def rod(rows, dense=8, n=28, linear=False, tip=.2, square=0):
    """rows (y, xc, zc, r): round or square tapered beak along Y."""
    R = np.array(rows, float); k = np.arange(len(R)); u = np.linspace(0, len(R)-1, (len(R)-1)*dense+1)
    Q = np.stack([np.interp(u, k, R[:, j]) for j in range(4)], 1) if linear else pchip(R[:, 0], R, np.interp(u, k, R[:, 0]))
    L = Q[-1]; e = min(tip, L[3]*.8); Q = np.r_[Q, [[L[0]+e*np.sin(a), L[1], L[2], L[3]-e*(1-np.cos(a))] for a in np.linspace(0, pi/2, 6)[1:]]]
    S = []
    for y, xc, zc, r in Q:
        p = rrect(-r, r, -r, r, r*square, r*square, 7) if square else circle(r, n)
        S.append(np.c_[xc+p[:, 0], np.full(len(p), y), zc+p[:, 1]])
    return skin(S)


def box(x0, x1, y0, y1, z0, z1, r=.1, axis='z', n=4):
    """Rounded box (rounded section extruded along axis with a small end bevel)."""
    a = {'x': (y0, y1, z0, z1, x0, x1), 'y': (z0, z1, x0, x1, y0, y1), 'z': (x0, x1, y0, y1, z0, z1)}[axis]
    S = []; e = min(r, (a[1]-a[0])*.4, (a[3]-a[2])*.4, (a[5]-a[4])*.4)
    for w, ins in ((a[4], e), (a[4]+e*.3, e*.3), (a[4]+e, 0), (a[5]-e, 0), (a[5]-e*.3, e*.3), (a[5], e)):
        p = rrect(a[0]+ins, a[1]-ins, a[2]+ins, a[3]-ins, r, r, n); c = np.full(len(p), w)
        S.append({'x': np.c_[c, p], 'y': np.c_[p[:, 1], c, p[:, 0]], 'z': np.c_[p, c]}[axis])
    return skin(S)


def extrude_x(poly, x0, x1, e=.06):
    """Extrude a (y,z) polygon along X with small bevelled ends (towards the centroid)."""
    P = np.asarray(poly, float); c = P.mean(0); S = []
    for x, k in ((x0, 1), (x0+e, 0), (x1-e, 0), (x1, 1)):
        q = P + (c-P)/np.linalg.norm(c-P, axis=1)[:, None]*e*k; S.append(np.c_[np.full(len(P), x), q])
    return skin(S)


def merge(*parts):
    V, F, o = [], [], 0
    for v, f in parts: V.append(v); F += [tuple(i+o for i in q) for q in f]; o += len(v)
    return np.concatenate(V), F


# ---------------------------------------------------------------- wires
def sweep(P, U, W, poly, closed=False):
    """Sweep section poly (u,w) along points P with unit axes U,W (N x 3 or 3)."""
    U = np.broadcast_to(U, P.shape); W = np.broadcast_to(W, P.shape)
    return skin(P[:, None] + poly[None, :, :1]*U[:, None] + poly[None, :, 1:]*W[:, None], closed)


def bend2d(s, s0, p0, a0, bends):
    """Length-preserving planar centreline. heading a0 (rad) at arclength s0 / point p0; bends = [(start, length, angle)].
    Returns points and headings at s."""
    lo, hi = s[0], s[-1]; g = np.unique(np.r_[np.arange(lo, hi, .01), s, s0, hi]); k = np.zeros(len(g)-1); mid = (g[1:]+g[:-1])/2
    for a, L, ang in bends:
        if L > 1e-9: k += np.where((mid > a) & (mid < a+L), ang/L, 0)
    th = np.r_[0, np.cumsum(k*np.diff(g))]; i0 = np.searchsorted(g, s0); th = th - th[i0] + a0
    tm = (th[1:]+th[:-1])/2; x = np.r_[0, np.cumsum(np.cos(tm)*np.diff(g))]; y = np.r_[0, np.cumsum(np.sin(tm)*np.diff(g))]
    j = np.searchsorted(g, s)
    return np.c_[x-x[i0]+p0[0], y-y[i0]+p0[1]][j], th[j]


def sgrid(lo, hi, zones, fine=.07, coarse=1.0):
    g = [np.arange(lo, hi, coarse), [hi]]
    for a, b in zones: g.append(np.arange(a-.1, b+.1, fine))
    g = np.unique(np.round(np.concatenate(g), 4)); return g[np.r_[True, np.diff(g) > .02]]


def smooth(t): t = np.clip(t, 0, 1); return t*t*(3-2*t)
def ramp(f, a, b): return float(smooth((f-a)/(b-a)))
def rect(w, h, r=.05): return rrect(-w/2, w/2, -h/2, h/2, r, r, 4)


# ---------------------------------------------------------------- bracket parts (bracket frame: x md, y occluso-gingival, z buccal)
SLOT_H, SLOT_D, SLOT_Z = .022*IN, .028*IN, 1.62       # nominal 0.022 x 0.028 slot; z of the slot centre above enamel


def bracket_parts(half_w=1.5, gap=.55):
    """Generic twin bracket, ILLUSTRATIVE dimensions (only the slot is nominal)."""
    zf = SLOT_Z-SLOT_D/2; zt = 2.12; h = SLOT_H/2
    half = [(-.0, .25), (.92, .25), (.92, 1.12), (1.0, 1.2), (1.5, 1.12), (1.62, 1.22), (1.62, 1.5), (1.5, 1.8), (1.15, zt), (h+.05, zt), (h, zt-.05), (h, zf)]
    prof = half[1:] + [(-y, z) for y, z in half[1:]][::-1]
    cols = [extrude_x(prof, a, b) for a, b in ((-half_w, -gap), (gap, half_w))]
    bar = box(-gap-.1, gap+.1, -.34, .34, .2, zf-.02, .08, 'x')
    return merge(*cols, bar)


def pad(surf, hx=1.7, hy=1.75, t=.32, z_off=.06, n=22):
    """Bonding base conformed to the enamel: surf(x,y)->z."""
    g = np.linspace(-1, 1, n); X, Y = np.meshgrid(g, g, indexing='ij')
    k = 1-.12*(X**2)*(Y**2)*2; X, Y = X*hx*k, Y*hy*k; Z = surf(X, Y)+z_off
    top = np.maximum(Z+t, .0); N = n*n; V = np.r_[np.c_[X.ravel(), Y.ravel(), Z.ravel()], np.c_[X.ravel()*.96, Y.ravel()*.96, top.ravel()]]
    F = []
    for i in range(n-1):
        for j in range(n-1):
            a, b, c, d = i*n+j, (i+1)*n+j, (i+1)*n+j+1, i*n+j+1; F += [(a, d, c, b), (a+N, b+N, c+N, d+N)]
    rim = [i*n for i in range(n)]+[(n-1)*n+j for j in range(1, n)]+[i*n+n-1 for i in range(n-2, -1, -1)]+[j for j in range(n-2, 0, -1)]
    F += [(rim[i], rim[(i+1) % len(rim)], rim[(i+1) % len(rim)]+N, rim[i]+N) for i in range(len(rim))]
    return V, F


def tube_part(L=3.4, half=(1.05, .95), zc=SLOT_Z):
    """Rectangular molar tube, lumen nominal 0.022 x 0.028, flared mesial/distal mouths."""
    n = 5; S = []
    def ring(x, o, i, fl): 
        out = rrect(-half[0]+o, half[0]-o, zc-half[1]+o, zc+half[1]-o, .3, .3, n)
        inn = rrect(-SLOT_H/2-fl, SLOT_H/2+fl, zc-SLOT_D/2-fl, zc+SLOT_D/2+fl, .05+fl, .05+fl, n)
        return np.c_[np.full(len(out), x), out if i == 0 else inn]
    a, b = -L/2, L/2
    seq = [ring(a+.1, 0, 0, 0), ring(b-.1, 0, 0, 0), ring(b, .1, 0, 0), ring(b, 0, 1, .22), ring(b-.45, 0, 1, 0), ring(a+.45, 0, 1, 0), ring(a, 0, 1, .22), ring(a, .1, 0, 0)]
    return skin(seq, closed=True)


def closed_frames(P, up=(0, 0, 1)):
    T = np.roll(P, -1, 0)-np.roll(P, 1, 0); T /= np.linalg.norm(T, axis=1)[:, None]
    U = np.cross(T, up); n = np.linalg.norm(U, axis=1)[:, None]; U = U/np.maximum(n, 1e-6); return U, np.cross(U, T)


def tie_path(yl=-1.27, zl=.78, hx=1.82, N=120, yu=1.27, zu=.78, zmid=2.25, tri=0., py=-3.6, pz=2.7, start=0., p=.4):
    """Ligature / module path under the four wings and over the archwire on both sides. Lower branch at (yl, zl).
    tri 0..1 blends the lower branch into a V converging at the gripped point (0, py, pz)."""
    u = np.linspace(0, 2*pi, N, endpoint=False)+start; c, s = np.cos(u), np.sin(u)
    x = hx*np.sign(c)*np.abs(c)**p; q = np.sign(s)*np.abs(s)**p
    y = np.where(q > 0, q*yu, -q*yl); zz = np.where(q > 0, zu, zl); w = smooth((np.abs(q)-.35)/.6)
    z = zmid*(1-w)+zz*w
    if tri > 0:
        t = np.arcsin(np.clip(-s, 0, 1))/(pi/2); k = np.clip(t/.78, 0, 1); e = np.clip((1-t)/.22, 0, 1)   # two straight legs + a flat gripped span
        xt = np.where(s < 0, np.sign(c)*np.where(t < .78, hx*(1-k)+.62*k, .62*e), x); yt = np.where(s < 0, k*py, y); zt = np.where(s < 0, zmid*(1-k)+pz*k, z)
        x, y, z = x*(1-tri)+xt*tri, y*(1-tri)+yt*tri, z*(1-tri)+zt*tri
    P = np.c_[x, y, z]
    for _ in range(4): P = (np.roll(P, 1, 0)+2*P+np.roll(P, -1, 0))/4
    return P
