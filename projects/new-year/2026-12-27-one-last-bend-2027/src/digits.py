"""Centre lines of the finished digits: each one is a single continuous open wire (straight + tangent arcs)."""
import math
import numpy as np
from params import H, W, WR, BEND_R

GAP0 = 0.12   # visible butt gap of the 0 (two ends of the same wire)


def arc(c, r, a0, a1, n=90):
    a = np.radians(np.linspace(a0, a1, n)); return np.column_stack([c[0] + r * np.cos(a), c[1] + r * np.sin(a)])


def two():
    r = W / 2; c = np.array([r, H - r]); R = BEND_R * 1.05
    # last arc angle: the tangent (clockwise) must hit the bottom-left fillet, centre (R', R)
    fc = np.array([R, R])                                           # fillet centre: tangent to the base line y = 0
    # inner tangent between circle (c, r, clockwise) and fillet (fc, R, counter-clockwise)
    v = fc - c; D = np.linalg.norm(v); base = math.atan2(v[1], v[0]); g = math.acos((r + R) / D)
    ang = base + g                                                  # contact direction on the big circle
    a1 = math.degrees(ang)
    while a1 > 90: a1 -= 360
    top = arc(c, r, 168, a1, 160)
    f = arc(fc, R, math.degrees(ang + math.pi), 270 if math.degrees(ang + math.pi) % 360 < 270 else 270, 50)
    return np.vstack([top, f, [[W, 0]]])


def zero():
    r = W / 2; g = math.degrees((GAP0 / 2) / r)
    return np.vstack([arc((r, r), r, 270 + g, 360, 80), arc((r, H - r), r, 0, 180, 160), arc((r, r), r, 180, 270 - g, 80)])


def resample(p, ds=.12):
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]
    keep = np.r_[True, np.diff(s) > 1e-6]; p, s = p[keep], s[keep]
    n = int(s[-1] / ds); q = np.linspace(0, s[-1], n)
    return np.column_stack([np.interp(q, s, p[:, i]) for i in range(2)])


def tube(p, ang, seg=40, chamfer=.05):
    """Swept round wire of constant section in the XY plane; ang = tangent angle. Chamfered flat ends."""
    p = np.asarray(p, float); t = np.column_stack([np.cos(ang), np.sin(ang)]); n = np.column_stack([-t[:, 1], t[:, 0]])
    P = np.vstack([p[0], p[0], p[0] + t[0] * chamfer, p[1:-1], p[-1] - t[-1] * chamfer, p[-1], p[-1]])
    N = np.vstack([n[0], n[0], n[0], n[1:-1], n[-1], n[-1], n[-1]])
    R = np.r_[1e-4, WR - chamfer, np.full(len(p), WR), WR - chamfer, 1e-4]
    a = np.linspace(0, 2 * np.pi, seg, endpoint=False)
    V = np.zeros((len(P), seg, 3)); V[..., :2] = P[:, None] + N[:, None] * (R[:, None] * np.cos(a))[..., None]
    V[..., 2] = R[:, None] * np.sin(a)
    return V.reshape(-1, 3)


def tube_faces(rings, seg=40):
    i = np.arange(rings - 1)[:, None] * seg; j = np.arange(seg)[None]; k = (j + 1) % seg
    F = np.stack([i + j, i + seg + j, i + seg + k, i + k], -1).reshape(-1, 4)
    return F


def angles(p):
    d = np.gradient(p, axis=0); return np.unwrap(np.arctan2(d[:, 1], d[:, 0]))
