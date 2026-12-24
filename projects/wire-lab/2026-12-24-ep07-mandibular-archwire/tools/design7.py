"""EP07 formed-arch design (offline, deterministic). Reads assets/arch7.json (prep_arch7.py), writes its 'design' block.

The formed wire is described by its planar curvature kappa(d), d = |arc length from the midline| (mirror-symmetric arch):
  kappa_F(d) = kappa_T(d) + sum of plier windows
  kappa_T  : turret pre-form = uniform arc of the drum (r_c = groove floor + half the 0.025 dimension) over the wrapped
             length r_c * PHI, reduced by the springback factor C_SB (SCHEMATIC, not measured); PHI fitted
  windows  : constant curvature added distal of the plier jaw (W1 incisal curvature, W2 canine curvature mesial of the
             canine bracket, W3a/b premolar offset = two opposite bends between 43 and 44, W4a/b molar offset between
             45 and 46). Window positions are interbracket spaces of THIS demo dentition (DESIGN); amplitudes fitted by
             least squares so that the formed wire passes the slot centres and is parallel to the molar tube axis.
Card line (arch card fitted to the demo model, Bonwill-Hawley STYLE, not the original construction): circular anterior
arc centred on the midline through the canine slot point and CARD_GAP labial of the wire at the midline, then a straight
line from the canine point passing just inside the wire at the second premolar. The handout's first-order rules are checked against it and reported, not forced.
"""
import json, pathlib, numpy as np
from scipy.optimize import least_squares

F = pathlib.Path(__file__).resolve().parents[1] / 'assets/arch7.json'
J = json.loads(F.read_text())
DS = J['ds']; IN = 25.4
RC = 8.93 + 0.025 * IN / 2              # wire centreline radius in groove #3 (floor r 8.93, author STL v1)
PHI = np.deg2rad(146.0)                 # wrap angle per half, reached in growing alternate rotations (V3: full U-form)
C_SB = 0.38                             # residual / drum curvature after release (SPRINGBACK, SCHEMATIC: not measured);
                                        # chosen so the released arch is slightly wider than the card line (V3 brief)
CARD_GAP = 0.25
W = {'W1': (0.7, 6.5), 'W2': (7.0, 13.0), 'W3a': (20.4, 21.6), 'W3b': (22.6, 23.8), 'W4a': (38.6, 39.8), 'W4b': (41.0, 42.2)}
TEETH = ['41', '42', '43', '44', '45', '46']
dmax = J['length'] / 2
d = np.arange(0, dmax + 1e-9, DS)
def win(a, b, e=0.15):
    return np.clip((d - a) / e + 0.5, 0, 1) * np.clip((b - d) / e + 0.5, 0, 1)
def kap(x):
    _, *A = x[:7]
    k = -(C_SB / RC) * win(0, RC * PHI, 0.4)
    for (key, (a, b)), amp in zip(W.items(), A): k = k + amp * win(a, b)
    return k
def shape(k, z0):
    h = np.concatenate([[0], np.cumsum(0.5 * (k[1:] + k[:-1]) * DS)])
    X = np.concatenate([[0], np.cumsum(DS * np.cos(0.5 * (h[1:] + h[:-1])))])
    Z = z0 + np.concatenate([[0], np.cumsum(DS * np.sin(0.5 * (h[1:] + h[:-1])))])
    return X, Z, h
# targets: mirrored average of both sides (x > 0 = patient left half), slot points and molar tube heading
slots = {}
for k in TEETH:
    a = np.array(J['teeth'][k]['slot']); b = np.array(J['teeth'][str(int(k) - 10)]['slot'])   # 4x and 3x
    slots[k] = np.array([(abs(a[0]) + abs(b[0])) / 2, (a[2] + b[2]) / 2])
wire = np.array(J['wire']); i46 = int(np.argmin(np.linalg.norm(wire[:, [0, 2]] - np.array([-slots['46'][0], slots['46'][1]]), axis=1)))
t46 = wire[min(i46 + 2, len(wire) - 1)] - wire[max(i46 - 2, 0)]; h46 = -np.arctan2(t46[2], t46[0])   # mirror to the +x half
def res(x):
    X, Z, h = shape(kap(x), x[7]); P = np.stack([X, Z], 1); r = []
    for k in TEETH: r += list(P[np.argmin(np.linalg.norm(P - slots[k], axis=1))] - slots[k])
    ih = np.argmin(np.linalg.norm(P - slots['46'], axis=1)); r.append(10 * (h[ih] - h46))
    return np.array(r)
x0 = np.array([PHI, 0, 0, 0.2, -0.2, 0, 0, slots['41'][1]])
lo = [PHI - 1e-6, -0.15, -0.15, 0.15, -0.6, -0.6, -0.6, -1e3]; hi = [PHI + 1e-6, 0.15, 0.15, 0.6, 0.6, 0.6, 0.6, 1e3]   # W3a >= 0.15: buccal step
sol = least_squares(res, x0, bounds=(lo, hi))
x = sol.x; k = kap(x); X, Z, h = shape(k, x[7]); P = np.stack([X, Z], 1)
err = {kk: float(np.linalg.norm(P[np.argmin(np.linalg.norm(P - slots[kk], axis=1))] - slots[kk])) for kk in TEETH}
ih = int(np.argmin(np.linalg.norm(P - slots['46'], axis=1)))
# card line: circle centre (0, zc) through the canine wire point and (0, Z0 + CARD_GAP)
p3 = P[int(np.argmin(np.linalg.norm(P - slots['43'], axis=1)))]
ztop = x[7] + CARD_GAP; zc = (p3[0] ** 2 + p3[1] ** 2 - ztop ** 2) / (2 * (p3[1] - ztop)); R = ztop - zc
ang3 = np.arctan2(p3[0], p3[1] - zc)
p5 = P[int(np.argmin(np.linalg.norm(P - slots['45'], axis=1)))]
q3 = np.array([R * np.sin(ang3), zc + R * np.cos(ang3)]); tl = p5 - q3; tl /= np.linalg.norm(tl)
nl = np.array([tl[1], -tl[0]]); nl = nl if nl @ (q3 - np.array([0, zc])) > 0 else -nl
tl = (p5 - CARD_GAP * 0.4 * nl) - q3; tl /= np.linalg.norm(tl)       # line passes 0.1 mm inside the 45 wire point (tangent from inside)
def card_pt(u):          # u = arc length along the card from the midline (+x half): arc to the canine point, then straight
    if u <= R * ang3: a = u / R; return np.array([R * np.sin(a), zc + R * np.cos(a)]), np.array([np.cos(a), -np.sin(a)])
    return q3 + (u - R * ang3) * tl, tl
U = np.arange(0, 62, 0.25); C = np.array([card_pt(u)[0] for u in U])
def dev(p):              # signed distance from the card line, + = outside (labial/buccal)
    j = int(np.argmin(np.linalg.norm(C - p, axis=1))); q, t = card_pt(U[j]); nrm = np.array([-t[1], t[0]])
    nrm = nrm if nrm @ (q - np.array([0, zc])) > 0 else -nrm; return float((p - q) @ nrm)
devs = {kk: dev(P[int(np.argmin(np.linalg.norm(P - slots[kk], axis=1)))]) for kk in TEETH}
end_dev = dev(P[-1])
names = list(W.keys())
J['design'] = dict(note=__doc__.strip().splitlines()[0], rc=RC, phi=float(x[0]), lt=float(RC * x[0]), springback_c=C_SB,
                   windows={n: dict(a=W[n][0], b=W[n][1], amp=float(a)) for n, a in zip(names, x[1:7])}, z0=float(x[7]),
                   slot_err_mm=err, tube_heading_err_deg=float(np.rad2deg(h[ih] - h46)), card=dict(zc=float(zc), R=float(R), ang3=float(ang3), gap=CARD_GAP, line_dir=tl.tolist()),
                   card_dev_mm=devs, end_dev_mm=end_dev, slots_half={kk: slots[kk].tolist() for kk in TEETH}, h46=float(h46),
                   formed_kappa_half=np.round(k, 6).tolist(), d=float(DS))
F.write_text(json.dumps(J))
print('wrap deg', round(np.rad2deg(x[0]), 2), 'LT', round(RC * x[0], 2), 'z0', round(x[7], 2), 'cost', round(sol.cost, 5))
for n, a in zip(names, x[1:7]): print(n, W[n], 'amp %.4f /mm  angle %.2f deg' % (a, np.rad2deg(a * (W[n][1] - W[n][0]))))
print('slot err mm', {kk: round(v, 3) for kk, v in err.items()}, 'tube heading err deg', round(np.rad2deg(h[ih] - h46), 2))
print('card R', round(R, 2), 'zc', round(zc, 2), 'dev mm', {kk: round(v, 3) for kk, v in devs.items()}, 'end', round(end_dev, 2))
