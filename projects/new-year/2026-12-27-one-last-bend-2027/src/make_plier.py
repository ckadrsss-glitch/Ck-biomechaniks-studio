"""Parametric Angle 139 bird-beak plier -> two watertight halves (cone jaw, pyramid jaw) + STL/GLB.
Implicit solid (signed distance) contoured on a rectilinear grid, vertices projected on the exact surface.
Run: .venv-ck/bin/python make_plier.py"""
import math
from pathlib import Path
import numpy as np
import pyvista as pv
import trimesh
from params import *

OUT = Path(__file__).resolve().parents[1] / 'model'
smin = lambda a, b, k: np.minimum(a, b) - np.maximum(k - abs(a - b), 0) ** 2 / (4 * k)
smax = lambda a, b, k: -smin(-a, -b, k)
sstep = lambda x: (lambda y: y * y * (3 - 2 * y))(np.clip(x, 0, 1))


def cone(t, u, v):
    # exact cone whose upper generatrix is the bite line u = 0
    dt, du = t - APEX_T, u
    ax = -(dt * math.cos(ALPHA) + du * math.sin(ALPHA)); ru = -dt * math.sin(ALPHA) + du * math.cos(ALPHA)
    rho = np.hypot(ru, v); side = rho * math.cos(ALPHA) - ax * math.sin(ALPHA)
    a_tip = CONE_TIP_R / math.sin(ALPHA) * math.cos(ALPHA)
    return smax(smax(side, a_tip - ax, .22), ax - a_tip - BEAK_L - 2.5, .3)


def pyramid(t, u, v):
    k = (TIP_T - t) / BEAK_L; q = np.clip(13 - t, 0, 9) ** 2      # one continuous forged taper: tip -> joint
    hv = .36 + 1.45 * k + .0125 * q; hu = .74 + 2.75 * k + .004 * q
    a = np.arctan(1.45 / BEAK_L); b = np.arctan(2.75 / BEAK_L)
    e = .25
    d = smax((abs(v) - hv) * np.cos(a), (u - hu) * np.cos(b), e * 1.6)
    d = smax(d, abs(v) - JOINT_HALF_V, .5); d = smax(d, -u, e); return smax(smax(d, t - TIP_T, e * 1.5), 1.2 - t, .3)


def root(t, u, v):
    """Forged transition beak -> joint, on the side u < 0."""
    rc = CONE_TIP_R + (TIP_T - t) / BEAK_L * (CONE_BASE_R - CONE_TIP_R); q = np.clip(13 - t, 0, 9) ** 2
    lo = np.maximum(2 * rc - .25, .8); hv = np.clip(rc - .2 + .0145 * q, .4, JOINT_HALF_V)
    c = -lo / 2
    qx, qy = abs(u - c) - (lo / 2 - .9), abs(v) - (hv - .9)
    d = np.hypot(np.maximum(qx, 0), np.maximum(qy, 0)) + np.minimum(np.maximum(qx, qy), 0) - .9
    return smax(d + .05 * np.clip(t - 7, 0, 99) ** 1.5, 1.0 - t, .3)     # fades smoothly into the cone


HT = np.array([2, -4, -9, -16, -26, -40, -55, -70, -84, -96.])
HU = np.array([.9, 2.9, 5.0, 7.2, 9.0, 10.1, 10.2, 9.5, 8.7, 8.6])


def handle(t, u, v):
    """Handle of the side u > 0 (rear)."""
    # smooth monotone spine
    from scipy.interpolate import CubicSpline
    cs = CubicSpline(HT[::-1], HU[::-1]); tc = np.clip(t, -96, 2); f = cs(tc); g = cs(tc, 1)
    n = (u - f) / np.sqrt(1 + g * g)
    k = sstep((-t - 5) / 22); a = 2.75 - .45 * k + .25 * sstep((-t - 60) / 30); b = JOINT_HALF_V - .55 * k
    r = 1.0 + 1.1 * k; r = np.minimum(r, np.minimum(a, b) - .02)
    qx, qy = abs(n) - (a - r), abs(v) - (b - r)
    d = np.hypot(np.maximum(qx, 0), np.maximum(qy, 0)) + np.minimum(np.maximum(qx, qy), 0) - r
    return smax(smax(d, -(t + (TOTAL_L - TIP_T)), 2.6), t - 1.0, .4)


def half(t, u, v, kind):
    s = 1 if kind == 'cone' else -1            # cone jaw: beak at u<0, handle at u>0
    rho = np.hypot(t, u); G = .07
    beak = cone(t, u, v) if kind == 'cone' else pyramid(t, u, v)
    d = smin(beak, root(t, s * u, v), 1.2) if kind == 'cone' else beak
    d = np.maximum(d, np.where(t > 3, s * u + np.where(t > 11.5, 0, .03 * sstep((11.5 - t) / 1.0)), -9))   # never crosses the bite plane
    h = smax(handle(t, s * u, v), -(s * u) + .12, .25)
    disc = smax(rho - JOINT_R, abs(v) - JOINT_HALF_V, .7)
    full = smin(np.minimum(d, h), disc, .8)
    # sectors outside the joint: front part / rear part never meet the other half when opening
    front = np.maximum(-t * .94 + 1.2, s * u); rear = np.maximum(t + 1.2, -s * u + .05)
    full = np.maximum(full, np.minimum(rho - JOINT_R, np.minimum(front, rear)))
    if kind == 'cone':     # central tongue, hole for the pin
        d = smax(full, -np.maximum(rho - JOINT_R - .12, TONGUE_HALF_V - G / 2 - abs(v)), .12)
        return smax(d, 2.05 - rho, .12)
    d = smax(full, -np.maximum(rho - JOINT_R - .12, abs(v) - TONGUE_HALF_V - G / 2), .12)   # two cheeks (box joint)
    groove = np.maximum(abs(rho - 2.35) - .11, JOINT_HALF_V - .28 - abs(v))
    d = smax(d, -groove, .08)
    pin = smax(rho - 2.0, abs(v) - JOINT_HALF_V - .16, .25)
    slot = np.maximum(abs(t * .8 + u * .6) - .36, JOINT_HALF_V - .4 - abs(v))
    return np.minimum(d, smax(pin, -slot, .1))


def seg(*parts):
    x = [parts[0][0]]
    for a, b, h in parts: x += list(np.linspace(a, b, int(round((b - a) / h)) + 1)[1:])
    return np.array(x)


def build(kind):
    t = seg((-97, -12, .4), (-12, -3, .13), (-3, 3, .07), (3, 7, .1), (7, 21.4, .05))
    u = seg((-14, -7, .22), (-7, -2.4, .12), (-2.4, 3.6, .05), (3.6, 7, .12), (7, 14, .22)); v = seg((-3.7, 3.7, .05))
    F = np.empty((len(v), len(u), len(t)), np.float32)
    for i, vv in enumerate(v):
        U, TT = np.meshgrid(u, t, indexing='ij'); F[i] = half(TT, U, np.full_like(U, vv), kind)
    g = pv.RectilinearGrid(t, u, v); g['d'] = F.ravel()
    m = g.contour([0.0], scalars='d')
    m = m.clean(tolerance=1e-7, absolute=False).triangulate(); P = np.array(m.points, float); f = m.faces.reshape(-1, 4)[:, 1:]
    def grad(P, h=.004):
        G = np.empty_like(P)
        for a in range(3):
            e = np.zeros(3); e[a] = h; G[:, a] = (half(*(P + e).T, kind) - half(*(P - e).T, kind)) / (2 * h)
        return G
    for _ in range(3):
        G = grad(P); step = half(*P.T, kind)[:, None] * G / np.maximum((G * G).sum(1), .2)[:, None]
        L = np.linalg.norm(step, axis=1, keepdims=True); P -= step * np.minimum(1, .03 / np.maximum(L, 1e-9))
    N = grad(P, .012); N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-12
    tm = trimesh.Trimesh(P, f, process=False)
    if tm.volume < 0: f = f[:, ::-1]; tm = trimesh.Trimesh(P, f, process=False)
    assert tm.is_watertight, 'open mesh: solid leaves the grid'
    print(kind, len(P), 'verts', len(f), 'faces', 'watertight', tm.is_watertight, 'parts', tm.body_count, 'volume', round(tm.volume, 1),
          'bounds', tm.bounds.round(2).tolist())
    np.savez_compressed(OUT / f'plier139_{kind}.npz', v=P.astype(np.float32), f=f.astype(np.int32), n=N.astype(np.float32))
    return tm


if __name__ == '__main__':
    OUT.mkdir(exist_ok=True)
    a, b = build('cone'), build('pyramid')
    sc = trimesh.Scene(); sc.add_geometry(a, 'cone_jaw', 'cone_jaw'); sc.add_geometry(b, 'pyramid_jaw', 'pyramid_jaw')
    sc.export(OUT / 'CK_plier_angle139.glb')
