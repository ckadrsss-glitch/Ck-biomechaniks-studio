"""New Year layer (V2): wire tree, gold star, beads, fairy lights, snow crystals, garland bokeh. Pure geometry, mm."""
import math
import numpy as np
from params import *

TREE_Y0, TREE_H, TREE_R0, TREE_R1, TURNS = 10.6, 15.2, 7.0, .95, 6.6
TILT = math.radians(13)                 # towards the camera, so that the turns read as ellipses
PIVOT = np.array([0, TREE_Y0, 0.0])
STAR_C = np.array([0, TREE_Y0 + TREE_H + 3.9, 0]); STAR_R = 2.0


def tilt(p):
    q = np.asarray(p, float) - PIVOT; c, s = math.cos(TILT), math.sin(TILT)
    return np.column_stack([q[:, 0], c * q[:, 1] - s * q[:, 2], s * q[:, 1] + c * q[:, 2]]) + PIVOT


def helix(k):
    """k in 0..1 along the turns; equal rise per turn, linear taper."""
    k = np.asarray(k, float); a = 2 * np.pi * TURNS * k + .4; r = TREE_R0 + (TREE_R1 - TREE_R0) * k
    return np.column_stack([r * np.cos(a), TREE_Y0 + TREE_H * k, r * np.sin(a)])


def tree():
    """One continuous wire: conical spiral, then a smooth lead into the vertical tip under the star."""
    p = helix(np.linspace(0, 1, 1500)); u = np.linspace(0, 1, 160)[1:]; a0 = 2 * np.pi * TURNS + .4
    a = a0 + 2 * np.pi * .8 * (u - u ** 3 / 3) * 1.0; r = TREE_R1 * (1 - np.array([ease(x) for x in u])); y1 = TREE_Y0 + TREE_H
    # last coil closes on the axis and rises into the vertical tip
    y = y1 + 1.15 * u + 1.10 * u ** 2.2
    return tilt(np.vstack([p, np.column_stack([r * np.cos(a), y, r * np.sin(a)])]))


def star():
    """Five-pointed star bent from one gold wire, filleted corners, ends meet at the bottom inner corner."""
    v = [STAR_C[:2] + (STAR_R if i % 2 == 0 else STAR_R * .5) * np.array([math.sin(i * math.pi / 5), math.cos(i * math.pi / 5)]) for i in range(10)]
    v = v[5:] + v[:5]; P = [v[0] + (v[1] - v[0]) * .06]; f = .30
    for i in range(1, 10):
        a, b, c = v[i - 1], v[i], v[(i + 1) % 10]; A = b + (a - b) / np.linalg.norm(a - b) * f; C = b + (c - b) / np.linalg.norm(c - b) * f
        for t in np.linspace(0, 1, 14): P.append((1 - t) ** 2 * A + 2 * t * (1 - t) * b + t * t * C)
    P.append(v[0] + (v[9] - v[0]) * .06)
    return tilt(np.column_stack([np.array(P), np.zeros(len(P))]))


def sweep(p, seg=24, r=WR):
    """Constant round section along a 3D path (rotation-minimising frame), flat closed ends."""
    t = np.gradient(p, axis=0); t /= np.linalg.norm(t, axis=1, keepdims=True); n = np.zeros_like(p)
    n0 = np.cross(t[0], [0, 0, 1.0]); n0 = n0 if np.linalg.norm(n0) > .1 else np.cross(t[0], [0, 1.0, 0]); n[0] = n0 / np.linalg.norm(n0)
    for i in range(1, len(p)):
        q = n[i - 1] - t[i] * (n[i - 1] @ t[i]); n[i] = q / np.linalg.norm(q)
    b = np.cross(t, n); P = np.vstack([p[:1], p[:1], p, p[-1:], p[-1:]]); ix = np.r_[0, 0, np.arange(len(p)), len(p) - 1, len(p) - 1]
    R = np.r_[1e-4, r * .85, np.full(len(p), r), r * .85, 1e-4]; a = np.linspace(0, 2 * np.pi, seg, endpoint=False)
    V = P[:, None] + R[:, None, None] * (np.cos(a)[None, :, None] * n[ix][:, None] + np.sin(a)[None, :, None] * b[ix][:, None])
    i = np.arange(len(P) - 1)[:, None] * seg; j = np.arange(seg)[None]; k = (j + 1) % seg
    return V.reshape(-1, 3), np.stack([i + j, i + seg + j, i + seg + k, i + k], -1).reshape(-1, 4)


BEAD_R, LAMP_R = .46, .15


def hung(ks, r, side):
    """Sphere centres tangent to the wire: side -1 hangs under it, +1 sits on it."""
    ks = np.asarray(ks, float); c = tilt(helix(ks)); t = tilt(helix(ks + 1e-4)) - tilt(helix(ks - 1e-4)); t /= np.linalg.norm(t, axis=1, keepdims=True)
    d = np.array([0, float(side), 0]) - t * (side * t[:, 1:2]); d /= np.linalg.norm(d, axis=1, keepdims=True)   # perpendicular to the wire
    return c + d * (WR + r + .006)


_n = np.arange(17); BEADS = np.sort((( _n + .5) * .3819660113 * 1.0) % 1.0) * .84 + .02
LAMPS = 1 - np.sqrt(np.linspace(.985, .02, 46))          # denser on the long lower turns


def crystal(R=1.0):
    """Flat six-armed snow crystal, thin prisms."""
    V, F = [], []
    def bar(a, b, w, h):
        a, b = np.array(a, float), np.array(b, float); d = (b - a) / np.linalg.norm(b - a); n = np.array([-d[1], d[0]]); o = len(V)
        for z in (-h, h):
            for q in (a - n * w, a + n * w, b + n * w * .45, b - n * w * .45): V.append([*q, z])
        F.extend([[o + i for i in f] for f in ((3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7))])
    for i in range(6):
        a = i * math.pi / 3; u = np.array([math.cos(a), math.sin(a)]); bar(u * .03, u * R, .055, .02)
        for s, l in ((.42, .34), (.68, .24)):
            for sg in (-1, 1):
                w = np.array([math.cos(a + sg * math.pi / 3), math.sin(a + sg * math.pi / 3)]); bar(u * s, u * s + w * l, .042, .016)
    return np.array(V), F
