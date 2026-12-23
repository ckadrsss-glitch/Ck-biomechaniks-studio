"""EP06 arch preparation (offline, deterministic): Z-Anatomy upper teeth 15-25 from the validated dentition placement
-> FA points, slot centres, a level ideal archwire curve and small interproximal clearances.

Run:  .venv-ck/bin/python projects/wire-lab/2026-12-23-ep06-finishing-bends/tools/prep_arch.py
Out:  projects/wire-lab/2026-12-23-ep06-finishing-bends/assets/arch.json

Frame: skull frame of the dentition asset (mm): +X patient left, +Y superior, +Z anterior.
Ideal arch (teaching construct, not a patient): each tooth keeps the specimen orientation; teeth are translated so that
(1) every slot centre lies on one horizontal plane (level wire), (2) neighbouring crowns keep >= GAP mm clearance.
FA point = labial crown surface on the long axis at half the estimated crown height (manifest crown_height_est_mm).
"""
import json, pathlib, numpy as np, trimesh
from scipy.spatial import cKDTree

ROOT = pathlib.Path(__file__).resolve().parents[4]
A = ROOT / 'legacy/ck-biomechanics-3d/ck-assets/anatomy'
OUT = pathlib.Path(__file__).resolve().parents[1] / 'assets/arch.json'
TEETH = ['15', '14', '13', '12', '11', '21', '22', '23', '24', '25']
IN = 25.4
SLOT_Z = 0.82 + 0.025 * IN / 2          # bracket base plane -> slot centre (wire seated on the slot floor), same as appliances.twinBracket
GAP = 0.25                              # interproximal clearance (mm) so that small rotations/tips do not interpenetrate

def ray_hit(V, F, o, d):
    a, b, c = V[F[:, 0]], V[F[:, 1]], V[F[:, 2]]
    e1, e2 = b - a, c - a; h = np.cross(d, e2); det = (e1 * h).sum(1); ok = np.abs(det) > 1e-12
    f = np.where(ok, 1 / np.where(ok, det, 1), 0); s = o - a; u = f * (s * h).sum(1); q = np.cross(s, e1)
    w = f * (q * d).sum(1); t = f * (e2 * q).sum(1); m = ok & (u >= 0) & (u <= 1) & (w >= 0) & (u + w <= 1) & (t > 0)
    i = np.where(m)[0][np.argmin(t[m])]; n = np.cross(e1[i], e2[i]); n /= np.linalg.norm(n)
    return o + t[i] * d, n

man = json.load(open(A / 'dentition/zanatomy/manifest.json'))
T = {}
for k in TEETH:
    pl = man['placements'][k]; M = np.array(pl['matrix_local_to_skull_row_major']).reshape(4, 4)
    tm = json.load(open(A / f'teeth/zanatomy/{k}/manifest.json')); h = tm['validation']['crown_height_est_mm']
    s = trimesh.load(A / f'teeth/zanatomy/{k}/tooth_specimen.glb', force='mesh')
    V, F = np.asarray(s.vertices, float), np.asarray(s.faces)
    fa, n = ray_hit(V, F, np.array([0, h / 2, 20.0]), np.array([0, 0, -1.0]))
    if n[2] < 0: n = -n
    Vw = V @ M[:3, :3].T + M[:3, 3]
    T[k] = dict(M=M, h=h, root=tm['validation'].get('root_length_est_mm'), fa=M[:3, :3] @ fa + M[:3, 3], n=M[:3, :3] @ n, V=Vw,
                crown=Vw[V[:, 1] <= h], mirrored=bool(pl['mirrored']))
# 1) level plane: slot centres of the centrals define the wire level
for k in TEETH: T[k]['n'] /= np.linalg.norm(T[k]['n']); T[k]['slot'] = T[k]['fa'] + SLOT_Z * T[k]['n']
y0 = (T['11']['slot'][1] + T['21']['slot'][1]) / 2
for k in TEETH: T[k]['d'] = np.array([0, y0 - T[k]['slot'][1], 0.0])
# 2) clearances: push teeth distally (along the local arch tangent, outward from the midline) until min crown distance >= GAP
def mind(a, b):
    A_ = T[a]['V'] + T[a]['d']; B_ = T[b]['V'] + T[b]['d']; return float(cKDTree(A_).query(B_)[0].min())
for side in (['11', '12', '13', '14', '15'], ['21', '22', '23', '24', '25']):
    for i in range(1, len(side)):
        a, b = side[i - 1], side[i]
        tg = T[b]['slot'] - T[a]['slot']; tg[1] = 0; tg /= np.linalg.norm(tg)
        for _ in range(60):
            if mind(a, b) >= GAP: break
            for c in side[i:]: T[c]['d'] = T[c]['d'] + 0.02 * tg
mid = mind('11', '21')
if mid < GAP:                                       # midline: split symmetrically
    dx = (GAP - mid) / 2 + 0.01
    for c in ['11', '12', '13', '14', '15']: T[c]['d'][0] -= dx
    for c in ['21', '22', '23', '24', '25']: T[c]['d'][0] += dx
# 3) ideal arch curve: centripetal Catmull-Rom through the slot centres (level), extended 6 mm past 15/25
P = np.array([T[k]['slot'] + T[k]['d'] for k in TEETH]); P[:, 1] = y0
ext0 = P[0] + (P[0] - P[1]) / np.linalg.norm(P[0] - P[1]) * 6; ext1 = P[-1] + (P[-1] - P[-2]) / np.linalg.norm(P[-1] - P[-2]) * 6
Q = np.vstack([ext0, P, ext1])
def cr(p0, p1, p2, p3, n=200):
    def tj(ti, a, b): return ti + np.linalg.norm(b - a) ** 0.5
    t0 = 0; t1 = tj(t0, p0, p1); t2 = tj(t1, p1, p2); t3 = tj(t2, p2, p3); t = np.linspace(t1, t2, n, endpoint=False)[:, None]
    A1 = (t1 - t) / (t1 - t0) * p0 + (t - t0) / (t1 - t0) * p1; A2 = (t2 - t) / (t2 - t1) * p1 + (t - t1) / (t2 - t1) * p2
    A3 = (t3 - t) / (t3 - t2) * p2 + (t - t2) / (t3 - t2) * p3; B1 = (t2 - t) / (t2 - t0) * A1 + (t - t0) / (t2 - t0) * A2
    B2 = (t3 - t) / (t3 - t1) * A2 + (t - t1) / (t3 - t1) * A3; return (t2 - t) / (t2 - t1) * B1 + (t - t1) / (t2 - t1) * B2
Qx = np.vstack([2 * Q[0] - Q[1], Q, 2 * Q[-1] - Q[-2]])
C = np.vstack([cr(*Qx[i:i + 4]) for i in range(len(Qx) - 3)] + [Q[-1:]])
seg = np.linalg.norm(np.diff(C, axis=0), axis=1); s = np.concatenate([[0], np.cumsum(seg)])
# resample at 0.05 mm
S = np.arange(0, s[-1], 0.05); Cs = np.stack([np.interp(S, s, C[:, j]) for j in range(3)], 1)
Tg = np.gradient(Cs, axis=0); Tg[:, 1] = 0; Tg /= np.linalg.norm(Tg, axis=1)[:, None]
B = np.array([0, 1.0, 0]); N = np.cross(Tg, B)
assert (N[len(N) // 2][2] > 0), 'labial normal must point anterior at the midline'
kap = np.linalg.norm(np.gradient(Tg, axis=0), axis=1) / 0.05
out = dict(note=__doc__.strip().splitlines()[0], frame='skull: +X patient left, +Y superior, +Z anterior (mm)', y0=float(y0), gap=GAP,
           slot_z=SLOT_Z, ds=0.05, curve=dict(p=np.round(Cs, 5).tolist(), t=np.round(Tg, 6).tolist(), n=np.round(N, 6).tolist()),
           max_curvature=float(kap[5:-5].max()), teeth={})
for k in TEETH:
    d = T[k]['d']; sl = T[k]['slot'] + d; sl[1] = y0; i = int(np.argmin(np.linalg.norm(Cs - sl, axis=1)))
    M = T[k]['M'].copy(); M[:3, 3] += d
    out['teeth'][k] = dict(matrix=np.round(M, 6).tolist(), mirrored=T[k]['mirrored'], crown_h=T[k]['h'], root=T[k]['root'],
                           fa=np.round(T[k]['fa'] + d, 4).tolist(), n=np.round(T[k]['n'], 6).tolist(), slot=np.round(sl, 4).tolist(),
                           sigma=float(S[i]), shift=np.round(d, 3).tolist(), axis=np.round(T[k]['M'][:3, 1], 6).tolist(),
                           lib=f'/legacy/ck-biomechanics-3d/ck-assets/anatomy/teeth/zanatomy/{k}/tooth_specimen.glb')
gaps = {f'{a}-{b}': round(mind(a, b), 3) for a, b in zip(TEETH[:-1], TEETH[1:])}
out['clearance'] = gaps
OUT.write_text(json.dumps(out))
print('y0', round(y0, 3), 'arch length', round(float(S[-1]), 2), 'max curvature', round(out['max_curvature'], 4))
for k in TEETH: print(k, 'sigma', round(out['teeth'][k]['sigma'], 2), 'shift', out['teeth'][k]['shift'], 'n', out['teeth'][k]['n'])
print('clearance', gaps)
