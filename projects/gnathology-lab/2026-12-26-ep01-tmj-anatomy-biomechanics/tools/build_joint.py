"""CK GNATHOLOGY LAB EP01 - left TMJ over its FULL medio-lateral width: bones, biconcave disc, one-parameter opening path, clearances.

    .venv-ck/bin/python tools/build_joint.py        (needs outputs/tmj01/atlas.npz) -> outputs/gnath01/joint.npz

Bones  : Z-Anatomy temporal bone, zygoma, sphenoid, mandible (CC BY-SA 4.0); SDF smoothing sigma 0.6 mm removes the facets.
Disc   : MODELLED. 146-vertex atlas disc intersects the condyle, so it is only a site reference. Anterior band / thin intermediate zone /
         thicker posterior band (Gharavi 2022; de Oliveira 2023). Absolute thickness is an educational value. Constant arc length + thickness.
Motion : ILLUSTRATIVE, one parameter u (opening 0..1). Rotation and translation run TOGETHER from the first instant; translation per mm of
         incisal opening over the first 5 mm is fitted to 0.30 (Jasz 2024: slope 0.3044, n = 46). Height is solved so that nothing overlaps.
Frame  : at u = 0 the jaw transform is the identity, so the atlas occlusion is untouched. ORG = condyle centre of the section x = 45.
"""
import sys
from pathlib import Path
import numpy as np
from scipy.ndimage import gaussian_filter, gaussian_filter1d, binary_closing, binary_fill_holes
from scipy.interpolate import PchipInterpolator
sys.path.insert(0, str(Path(__file__).parent)); import vox
ROOT = Path(__file__).resolve().parents[4]; O = ROOT / "outputs/gnath01"
d = np.load(ROOT / "outputs/tmj01/atlas.npz"); g = lambda k: (d[k], d[k + "|t"])
XS, h = 45.0, 0.25
lo = np.array([22., 1522., -34.]); hi = np.array([66., 1612., 66.])
T = vox.sdf(vox.solid([g("cranium|Temporal bone.l"), g("cranium|Zygomatic bone.l"), g("cranium|Sphenoid bone")], lo, hi, h), h, .6)
M = vox.sdf(vox.solid([g("mandible|Mandible")], lo, hi, h), h, .6)
sT = lambda p: vox.sample(T, lo, h, p); sM = lambda p: vox.sample(M, lo, h, p)

TH = np.radians(np.arange(-180, 181, 2.0)); X = np.arange(36.75, 51.0, .75); SEC = int(np.abs(X - XS).argmin()); assert X[SEC] == XS
def centre(x):
    y = lo[1] + h * np.arange(M.shape[1]); z = lo[2] + h * np.arange(M.shape[2]); s = M[int(round((x - lo[0]) / h))] < 0
    zz = (z > -2) & (z < 16); top = y[np.where((s & zz).any(1))[0]].max(); b = s & zz & (y[:, None] > top - 6); return np.array([top - 4.6, z[np.where(b)[1]].mean()])
C = np.array([centre(x) for x in X]); C = gaussian_filter1d(C, 1.2, axis=0, mode="nearest"); C0 = C[SEC]; r = np.arange(.3, 14, .05)
def polar(c, x):
    R, Q = np.meshgrid(r, TH); p = np.stack([np.full(R.shape, x), c[0] + R * np.cos(Q), c[1] + R * np.sin(Q)], -1)
    v = sM(p.reshape(-1, 3)).reshape(R.shape); hit = v > 0; return np.where(hit.any(1), r[hit.argmax(1)], r[-1])
RAW = np.minimum(np.array([polar(c, x) for c, x in zip(C, X)]), 7.0); RHO = np.maximum(gaussian_filter(RAW, (1, 1.5)), gaussian_filter(RAW, (0, 1)) - .02)
def cen(i, al): w = C[i] - C0; return np.array([w[0] * np.cos(al) - w[1] * np.sin(al), w[0] * np.sin(al) + w[1] * np.cos(al)])   # slice centre after the jaw rotation about C0

NS, S0, S1, IZ, GAP, R_ = 49, -2.4, 10.6, 5.2, .2, 5.0
S = np.linspace(S0, S1, NS); kn = [S0, -1.7, 0, 1.6, 3.4, IZ, 7.0, 8.8, 10.0, S1]; TK0 = PchipInterpolator(kn, [.25, 1.55, 2.5, 2.15, 1.3, 1.0, 1.2, 1.6, 1.2, .25])(S)
e = np.minimum((X - X[0]) / 2.6, (X[-1] - X) / 2.6).clip(0, 1); lat = .3 + .7 * np.sqrt(1 - (1 - e) ** 2)
def disc(al, phi, TK):
    conform, kap = max(np.radians(80), phi + np.radians(8)), 1 / 400; L = np.zeros((len(X), NS, 2)); U = L.copy()
    for i in range(len(X)):
        rho = lambda t: np.interp(t - al, TH, RHO[i]) + GAP
        def march(sgn, smax):
            t, pts, ns, s, p, ds = phi, [], [], 0.0, None, .1
            while s <= smax + 1e-6:
                if p is None or sgn < 0 or t < conform:
                    R = rho(t); dR = (rho(t + .02) - rho(t - .02)) / .04; q = np.array([np.cos(t), np.sin(t)]); w = np.array([-np.sin(t), np.cos(t)])
                    p = R * q; tan = dR * q + R * w; tan /= np.linalg.norm(tan); t += sgn * ds / np.hypot(R, dR); head = np.arctan2(tan[1], tan[0])
                else: head += ds * kap; tan = np.array([np.cos(head), np.sin(head)]); p = p + tan * ds
                pts.append(p.copy()); ns.append([tan[1], -tan[0]]); s += ds
            return np.array(pts), np.array(ns)
        f, fn = march(1, S1); b, bn = march(-1, -S0); P = np.r_[b[::-1][:-1], f]; N = np.r_[bn[::-1][:-1], fn]; sv = np.linspace(-(len(b) - 1) * .1, (len(f) - 1) * .1, len(P))
        N = gaussian_filter1d(N, 4, axis=0, mode="nearest"); N /= np.linalg.norm(N, axis=1)[:, None]; N *= np.sign((N * P).sum(1).mean() + 1e-9)
        for a in (0, 1): L[i, :, a] = np.interp(S, sv, P[:, a]); U[i, :, a] = L[i, :, a] + np.interp(S, sv, N[:, a]) * TK * lat[i]
        L[i] += cen(i, al); U[i] += cen(i, al)
    return L, U

NU = 33; uu = np.linspace(0, 1, NU); A_MAX, Z_MAX = 26.0, 9.0
ALPHA = np.radians(A_MAX * uu)
IN = np.where(X >= 44.2)[0]                       # solver slices; medial of them the atlas surfaces are too close -> reported relief below
def cond(al, I=IN):
    t = TH[(TH > -1.9) & (TH < 1.9)]; return np.concatenate([np.c_[np.full(len(t), X[i]), C0[0] + cen(i, al)[0] + np.interp(t - al, TH, RHO[i]) * np.cos(t), C0[1] + cen(i, al)[1] + np.interp(t - al, TH, RHO[i]) * np.sin(t)] for i in I])
def solve(P, need, dz, y0=2.0):
    ys = np.arange(-5, y0, .05); c = np.array([sT(P + [0, y, dz]).min() for y in ys]); ok = np.where(c >= need)[0]; return ys[ok[-1]] if len(ok) else ys[0]
def contact(cp, y, dz, tmin):
    ix = np.abs(cp[:, :1] - X).argmin(1); th = np.arctan2(cp[:, 2] - C[ix, 1], cp[:, 1] - C[ix, 0]); cp = cp[(th > np.radians(tmin)) & (th < np.radians(70))]
    q = cp[sT(cp + [0, y, dz]).argsort()[:12]]; ix = [np.abs(X - a).argmin() for a in q[:, 0]]; return np.arctan2(q[:, 2] - C[ix, 1], q[:, 1] - C[ix, 0]).mean()
low = np.concatenate([d[k] for k in d.files if k.startswith("lower|") and "medial incisor" in k and k.count("|") == 1]); inc = low[low[:, 1].argmax()][1:] - C0
def opening(DY, DZ):                              # chord of the lower incisal point, arc length of the condylar path
    y = inc[0] * np.cos(ALPHA) - inc[1] * np.sin(ALPHA) + DY; z = inc[0] * np.sin(ALPHA) + inc[1] * np.cos(ALPHA) + DZ
    return np.hypot(y - y[0], z - z[0]), np.r_[0, np.cumsum(np.hypot(np.diff(DY), np.diff(DZ)))]
def path(sh, TK):
    DZ = Z_MAX * (sh * uu + (1 - sh) * uu ** 2); PHI = []
    for i, (a, dz) in enumerate(zip(ALPHA, DZ)): cp = cond(a); PHI.append(contact(cp, solve(cp, 1.0 + 2 * GAP, dz), dz, 28 if dz < 2.2 else -30))
    PHI = gaussian_filter1d(np.unwrap(PHI), 2.0, mode="nearest"); PHI = PHI - IZ / R_ + np.radians(6) * (1 - uu) ** 2; LU = [disc(a, p, TK) for a, p in zip(ALPHA, PHI)]; DY = []
    for a, dz, (L, U) in zip(ALPHA, DZ, LU):
        P = np.concatenate([np.c_[np.full(NS, X[i]), U[i] + C0] for i in IN]); DY.append(min(solve(P, .12, dz), solve(cond(a), .9, dz)))
    return DZ, gaussian_filter1d(np.array(DY), 1.0, mode="nearest"), PHI, np.array([l[0] for l in LU]), np.array([l[1] for l in LU])
sc, sh = .82, 1.33
for it in range(4):                               # early translation -> 0.30 mm/mm
    DZ, DY, PHI, LL, UU = path(sh, TK0 * sc); op, tr = opening(DY, DZ); sl = np.interp(5, op, tr) / 5; print(f"iter {it}: thickness x{sc:.3f} DY0 {DY[0]:.3f} slope {sl:.3f} shape {sh:.2f}", flush=True)
    if abs(sl - .3044) < .01: break
    sh = np.clip(sh * (1 + .8 * (.3044 / sl - 1)), .7, 1.75)
seat = DY[0]; DY = DY - seat; print('fossa roof seat correction mm %.2f (taken by the relief, the atlas occlusion is kept)' % -seat)
op, tr = opening(DY, DZ)
print("opening mm", op[::4].round(1)); print("translation mm", tr[::4].round(2)); print("posterior band angle deg (0 = 12 o'clock)", np.degrees(PHI[::4]).round(0)); print("disc rotation relative to condyle deg", np.degrees((PHI - PHI[0]) - ALPHA)[::4].round(0))
print("dy", DY[::4].round(2)); print("thickness mm post/int/ant", (sc * np.array([2.5, 1.0, 1.6])).round(2))

# relief: volume swept by condyle + disc (+0.12 mm) taken out of the temporal solid (joint space opened by a fraction of a mm where the atlas surfaces are too close)
SW = []
for a, dz in enumerate(DZ):
    for i in range(len(X)): SW.append(np.c_[np.full(NS, X[i]), UU[a, i] + C0 + [DY[a], dz]]); SW.append(cond(ALPHA[a], [i]) + [0, DY[a], dz])
ix = np.argwhere((M < .1) & (M > -.6)) * h + lo; hd = ix[(ix[:, 1] > C0[0] - 7) & (ix[:, 0] > 34) & (ix[:, 0] < 53) & (ix[:, 2] < 16)] - [0, *C0]   # whole condylar head incl. the poles
for a, dz in zip(range(0, NU, 2), DZ[::2]): c_, s_ = np.cos(ALPHA[a]), np.sin(ALPHA[a]); SW.append(np.c_[hd[:, 0], C0[0] + hd[:, 1] * c_ - hd[:, 2] * s_ + DY[a] + .25, C0[1] + hd[:, 1] * s_ + hd[:, 2] * c_ + dz])
SW = np.concatenate(SW); occ = np.zeros(T.shape, bool); occ[tuple(np.round((SW - lo) / h).astype(int).T)] = True
s = slice(int((34 - lo[0]) / h), int((53 - lo[0]) / h)); o = binary_closing(occ[s], iterations=4)
for i in range(o.shape[0]): o[i] = binary_fill_holes(o[i])
occ[s] |= o; T2 = np.maximum(T, .16 - vox.sdf(occ, h)); T2 = gaussian_filter(T2, .7); T2 = np.where((T2 > T + .01), T2, T)
dep = (-T)[(T < 0) & (T2 > 0)]; print("relief: volume mm3 %.1f, max depth mm %.2f" % (len(dep) * h ** 3, dep.max() if len(dep) else 0))
np.savez(O / "joint.npz", LL=LL, UU=UU, DY=DY, DZ=DZ, ALPHA=ALPHA, PHI=PHI, X=X, S=S, C=C, C0=C0, RHO=RHO, TH=TH, TK=TK0 * sc, lat=lat, uu=uu, XS=XS, SEC=SEC, op=op, tr=tr, T=T2.astype("f2"), M=M.astype("f2"), lo=lo, h=h)

# clearance report, also BETWEEN the table poses (what the film interpolates)
sT2 = lambda p: vox.sample(T2, lo, h, p); R = []
for u in np.linspace(0, 1, 129):
    f = u * (NU - 1); i = min(NU - 2, int(f)); a = f - i; mx = lambda q: q[i] * (1 - a) + q[i + 1] * a; L, U, y, z, al = map(mx, (LL, UU, DY, DZ, ALPHA)); P = np.c_[np.repeat(X, NS), U.reshape(-1, 2) + C0 + [y, z]]; Q = L.reshape(-1, 2)
    Qm = np.c_[np.repeat(X, NS), Q[:, 0] * np.cos(al) + Q[:, 1] * np.sin(al) + C0[0], -Q[:, 0] * np.sin(al) + Q[:, 1] * np.cos(al) + C0[1]]
    ed = np.linalg.norm(np.diff(L, axis=1), axis=-1).sum(1); R.append((u, sT2(P).min(), sM(Qm).min(), sT2(cond(al, range(len(X))) + [0, y, z]).min(), ed.min(), ed.max()))
R = np.array(R); np.save(O / "clearance.npy", R); print("min clearance mm, 129 poses, full width: disc-temporal %.3f | disc-condyle %.3f | condyle-temporal %.3f | disc arc length %.2f..%.2f" % (*R[:, 1:4].min(0), R[:, 4].min(), R[:, 5].max()))
