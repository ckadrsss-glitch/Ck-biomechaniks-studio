"""EP07 lower arch preparation (offline, deterministic): Z-Anatomy lower teeth 46-36 from the validated dentition
placement -> FA points, slot centres (Standard Edgewise brackets 45-35, tubes 46/36), the target archwire through the
slot centres (in-out of Standard Edgewise lives in the wire), and an arch-card line fitted to this demo dentition.

Run:  .venv-ck/bin/python projects/wire-lab/2026-12-24-ep07-mandibular-archwire/tools/prep_arch7.py
Out:  projects/wire-lab/2026-12-24-ep07-mandibular-archwire/assets/arch7.json

Frame: skull frame of the dentition asset (mm): +X patient left, +Y superior (occlusal for the lower arch), +Z anterior.
Teaching construct, not a patient: specimen tooth orientations kept; teeth translated so that every slot centre lies on
one horizontal plane (level wire) and neighbouring crowns keep >= GAP clearance (same procedure as EP06 prep_arch.py).
Card line: the target wire with its curvature low-pass filtered (Gaussian, SIGMA_CARD mm of arc) and re-integrated,
i.e. the smooth arch form of THIS dentition without the local in-out steps. It stands in for the Bonwill-Hawley card
(the real card construction is not reproduced here); the first-order rules of the author's handout are checked against it.
"""
import json, pathlib, numpy as np, trimesh
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter1d

ROOT = pathlib.Path(__file__).resolve().parents[4]
A = ROOT / 'legacy/ck-biomechanics-3d/ck-assets/anatomy'
OUT = pathlib.Path(__file__).resolve().parents[1] / 'assets/arch7.json'
TEETH = ['46', '45', '44', '43', '42', '41', '31', '32', '33', '34', '35', '36']
IN = 25.4
SLOT_Z = 0.82 + 0.025 * IN / 2          # bracket base -> slot centre (wire seated on the slot floor), as EP06
GAP = 0.25
TAIL = 2.0                              # wire end beyond the distal end of the molar tube (mm, DESIGN)
TUBE_L = 4.0                            # molar tube length (DESIGN, as appliances)
SIGMA_CARD = 6.0                        # card-line smoothing (mm of arc, DESIGN)
DS = 0.05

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
    fa, n = ray_hit(V, F, np.array([0, h / 2, 30.0]), np.array([0, 0, -1.0]))
    if n[2] < 0: n = -n
    Vw = V @ M[:3, :3].T + M[:3, 3]
    nw = M[:3, :3] @ n; nw[1] = 0; nw /= np.linalg.norm(nw)          # horizontal labial/buccal normal at the FA point
    T[k] = dict(M=M, h=h, root=tm['validation'].get('root_length_est_mm'), fa=M[:3, :3] @ fa + M[:3, 3], n=nw, V=Vw,
                mirrored=bool(pl['mirrored']))
for k in TEETH: T[k]['slot'] = T[k]['fa'] + SLOT_Z * T[k]['n']
y0 = (T['41']['slot'][1] + T['31']['slot'][1]) / 2
for k in TEETH: T[k]['d'] = np.array([0, y0 - T[k]['slot'][1], 0.0])
def mind(a, b):
    return float(cKDTree(T[a]['V'] + T[a]['d']).query(T[b]['V'] + T[b]['d'])[0].min())
for side in (['41', '42', '43', '44', '45', '46'], ['31', '32', '33', '34', '35', '36']):
    for i in range(1, len(side)):
        a, b = side[i - 1], side[i]
        tg = T[b]['slot'] - T[a]['slot']; tg[1] = 0; tg /= np.linalg.norm(tg)
        for _ in range(80):
            if mind(a, b) >= GAP: break
            for c in side[i:]: T[c]['d'] = T[c]['d'] + 0.02 * tg
mid = mind('41', '31')
if mid < GAP:
    dx = (GAP - mid) / 2 + 0.01
    for c in ['41', '42', '43', '44', '45', '46']: T[c]['d'][0] -= dx
    for c in ['31', '32', '33', '34', '35', '36']: T[c]['d'][0] += dx
SL = {k: T[k]['slot'] + T[k]['d'] for k in TEETH}
for k in TEETH: SL[k][1] = y0
# molar tube axis: tangent of the slot polyline at the molar (direction 45->46 resp. 35->36); wire end beyond the tube
def unit(v): v = np.array(v, float); v[1] = 0; return v / np.linalg.norm(v)
tR = unit(SL['46'] - SL['45']); tL = unit(SL['36'] - SL['35'])
endR = SL['46'] + tR * (TUBE_L / 2 + TAIL); endL = SL['36'] + tL * (TUBE_L / 2 + TAIL)
P = np.array([endR] + [SL[k] for k in TEETH] + [endL])
def cr(p0, p1, p2, p3, n=200):
    def tj(ti, a, b): return ti + np.linalg.norm(b - a) ** 0.5
    t0 = 0; t1 = tj(t0, p0, p1); t2 = tj(t1, p1, p2); t3 = tj(t2, p2, p3); t = np.linspace(t1, t2, n, endpoint=False)[:, None]
    A1 = (t1 - t) / (t1 - t0) * p0 + (t - t0) / (t1 - t0) * p1; A2 = (t2 - t) / (t2 - t1) * p1 + (t - t1) / (t2 - t1) * p2
    A3 = (t3 - t) / (t3 - t2) * p2 + (t - t2) / (t3 - t2) * p3; B1 = (t2 - t) / (t2 - t0) * A1 + (t - t0) / (t2 - t0) * A2
    B2 = (t3 - t) / (t3 - t1) * A2 + (t - t1) / (t3 - t1) * A3; return (t2 - t) / (t2 - t1) * B1 + (t - t1) / (t2 - t1) * B2
Px = np.vstack([2 * P[0] - P[1], P, 2 * P[-1] - P[-2]])
C = np.vstack([cr(*Px[i:i + 4]) for i in range(len(Px) - 3)] + [P[-1:]])
seg = np.linalg.norm(np.diff(C, axis=0), axis=1); s = np.concatenate([[0], np.cumsum(seg)])
S = np.arange(0, s[-1], DS); Cs = np.stack([np.interp(S, s, C[:, j]) for j in range(3)], 1)
# midline: where x crosses 0 -> arc-length origin
i0 = int(np.argmin(np.abs(Cs[:, 0]))); S0 = S[i0]
Tg = np.gradient(Cs, axis=0); Tg[:, 1] = 0; Tg /= np.linalg.norm(Tg, axis=1)[:, None]     # direction: from 46 (right) to 36 (left)
# signed planar curvature kappa = d(heading)/ds with heading of (x, z)
hd = np.unwrap(np.arctan2(Tg[:, 2], Tg[:, 0])); kap = np.gradient(hd, DS)
kapC = gaussian_filter1d(kap, SIGMA_CARD / DS, mode='nearest')
def integrate(k, p0, h0):
    n = len(k); H = np.zeros(n); H[i0] = h0
    for i in range(i0 + 1, n): H[i] = H[i - 1] + 0.5 * (k[i - 1] + k[i]) * DS
    for i in range(i0 - 1, -1, -1): H[i] = H[i + 1] - 0.5 * (k[i + 1] + k[i]) * DS
    X = np.zeros(n); Z = np.zeros(n); X[i0], Z[i0] = p0
    for i in range(i0 + 1, n): X[i] = X[i - 1] + DS * np.cos(0.5 * (H[i - 1] + H[i])); Z[i] = Z[i - 1] + DS * np.sin(0.5 * (H[i - 1] + H[i]))
    for i in range(i0 - 1, -1, -1): X[i] = X[i + 1] - DS * np.cos(0.5 * (H[i + 1] + H[i])); Z[i] = Z[i + 1] - DS * np.sin(0.5 * (H[i + 1] + H[i]))
    return X, Z, H
Xc, Zc, Hc = integrate(kapC, (Cs[i0, 0], Cs[i0, 2]), hd[i0])
Xw, Zw, Hw = integrate(kap, (Cs[i0, 0], Cs[i0, 2]), hd[i0])
recon = float(np.max(np.hypot(Xw - Cs[:, 0], Zw - Cs[:, 2])))
# labial normal (outward): for travel right->left (heading), outward = rotate tangent by -90 deg in (x,z)? check at midline (+Z)
def nrm(H): return np.stack([np.sin(H), np.zeros_like(H), -np.cos(H)], 1)
Nw = nrm(hd); sgn = 1.0 if Nw[i0, 2] > 0 else -1.0; Nw *= sgn
# signed distance of the wire from the card line along the card normal (positive = outside / labial)
Pc = np.stack([Xc, np.full_like(Xc, y0), Zc], 1); Nc = nrm(Hc) * sgn
tree = cKDTree(Pc[:, [0, 2]]); dist, j = tree.query(Cs[:, [0, 2]]); dev = ((Cs - Pc[j]) * Nc[j]).sum(1)
out = dict(note=__doc__.strip().splitlines()[0], frame='skull: +X patient left, +Y superior, +Z anterior (mm)', y0=float(y0), gap=GAP,
           slot_z=SLOT_Z, ds=DS, s0=float(S0), i0=i0, n=len(S), length=float(S[-1]), sigma_card=SIGMA_CARD, tail=TAIL, tube_l=TUBE_L,
           normal_sign=sgn, kappa=np.round(kap, 6).tolist(), kappa_card=np.round(kapC, 6).tolist(), heading0=float(hd[i0]),
           p0=[float(Cs[i0, 0]), float(Cs[i0, 2])], wire=np.round(Cs, 4).tolist(), card=np.round(Pc, 4).tolist(), dev=np.round(dev, 4).tolist(),
           recon_err_mm=recon, teeth={})
for k in TEETH:
    d = T[k]['d']; i = int(np.argmin(np.linalg.norm(Cs - SL[k], axis=1)))
    M = T[k]['M'].copy(); M[:3, 3] += d
    out['teeth'][k] = dict(matrix=np.round(M, 6).tolist(), mirrored=T[k]['mirrored'], crown_h=T[k]['h'], root=T[k]['root'],
                           fa=np.round(T[k]['fa'] + d, 4).tolist(), n=np.round(T[k]['n'], 6).tolist(), slot=np.round(SL[k], 4).tolist(),
                           sigma=float(S[i] - S0), slot_err=float(np.linalg.norm(Cs[i] - SL[k])), dev=float(dev[i]), shift=np.round(d, 3).tolist(),
                           lib=f'/legacy/ck-biomechanics-3d/ck-assets/anatomy/teeth/zanatomy/{k}/tooth_specimen.glb')
out['clearance'] = {f'{a}-{b}': round(mind(a, b), 3) for a, b in zip(TEETH[:-1], TEETH[1:])}
OUT.write_text(json.dumps(out))
print('y0', round(y0, 3), 'length', round(float(S[-1]), 2), 's0', round(S0, 2), 'recon err', round(recon, 4))
for k in TEETH: t = out['teeth'][k]; print(k, 'sigma %6.2f  dev from card %+.3f  slot_err %.3f shift %s' % (t['sigma'], t['dev'], t['slot_err'], t['shift']))
print('clearance', out['clearance'])
print('wire ends', np.round(Cs[0], 2), np.round(Cs[-1], 2), 'card dev range', round(dev.min(), 3), round(dev.max(), 3))
