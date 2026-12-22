"""TMJ LAB EP01 - left TMJ in sagittal section: smooth bone solids, modelled biconcave disc, kinematics, clearance report.

    .venv-ck/bin/python tools/build_joint.py      (needs outputs/tmj01/atlas.npz)

Bones  : Z-Anatomy temporal bone + mandible (source), SDF smoothing sigma 0.6 mm removes the facets. Cut at x = XS (sagittal).
Disc   : MODELLED (derived). The atlas disc is a 146-vertex cap that intersects the condyle, so it only gave the site and
         medio-lateral extent. Thickness: posterior 2.5, intermediate 1.0, anterior 1.6 mm = within mean+1 SD of Savignat 2025
         (1.67+-0.96 / 0.94+-0.51 / 1.04+-0.56 mm). Arc length and thickness are CONSTANT in every pose; the disc only slides and
         bends over the condyle.
Motion : ILLUSTRATIVE. u = opening 0..1 : condyle rotation 26 deg + anterior translation along the eminence; k = 1 disc displaced
         anteriorly, k = 0 disc reduced. The condyle height is SOLVED for each (u, k) so that nothing overlaps; the passage over
         the posterior band (the click) therefore comes from the geometry.
"""
import json, sys
from pathlib import Path
import numpy as np
from scipy.ndimage import gaussian_filter, gaussian_filter1d, distance_transform_edt, map_coordinates
sys.path.insert(0, str(Path(__file__).parent)); import vox
ROOT = Path(__file__).resolve().parents[4]; O = ROOT / "outputs/tmj01"; A = O / "assets"
d = np.load(O / "atlas.npz"); g = lambda k: (d[k], d[k + "|t"])
XS, h = 45.0, 0.25
lo = np.array([22., 1522., -34.]); hi = np.array([56., 1612., 66.])
print("voxels"); inT = vox.solid([g("cranium|Temporal bone.l"), g("cranium|Zygomatic bone.l"), g("cranium|Sphenoid bone")], lo, hi, h); inM = vox.solid([g("mandible|Mandible")], lo, hi, h)
T, M = vox.sdf(inT, h, .6), vox.sdf(inM, h, .6)
sT = lambda p: vox.sample(T, lo, h, p); sM = lambda p: vox.sample(M, lo, h, p)

# ---- condyle slices: own centre + polar radius rho(theta), theta = 0 up, + anterior ------------------------------------
TH = np.radians(np.arange(-180, 181, 2.0))
X = np.linspace(38.5, 49.5, 23); X[np.abs(X - XS).argmin()] = XS; SEC = int(np.where(X == XS)[0][0])
def centre(x):
    y = lo[1] + h * np.arange(M.shape[1]); z = lo[2] + h * np.arange(M.shape[2]); s = M[int(round((x - lo[0]) / h))] < 0
    zz = (z > -2) & (z < 16); ys = np.where((s & zz).any(1))[0]; top = y[ys].max()
    b = s & zz & (y[:, None] > top - 6); return np.array([top - 4.6, z[np.where(b)[1]].mean()])
C = np.array([centre(x) for x in X]); C[:, 0] = gaussian_filter1d(C[:, 0], 1.2, mode="nearest"); C[:, 1] = gaussian_filter1d(C[:, 1], 1.2, mode="nearest")
r = np.arange(.3, 14, .05)
def polar(f, c, x, rot=0.0, out=False):
    th = TH - rot; R, Q = np.meshgrid(r, th); p = np.stack([np.full(R.shape, x), c[0] + R * np.cos(Q), c[1] + R * np.sin(Q)], -1)
    v = f(p.reshape(-1, 3)).reshape(R.shape); hit = v > 0
    return np.where(hit.any(1), r[hit.argmax(1)], r[-1])
RHO = np.array([polar(sM, c, x) for c, x in zip(C, X)]); RHO = np.minimum(RHO, 7.0); RHO = gaussian_filter(RHO, (1, 1.5))
C0 = C[SEC]; print("centre", C0, "rho(-60..90)", RHO[SEC][60:136:15].round(2))

# ---- disc -------------------------------------------------------------------------------------------------------------
NS, S0, S1 = 49, -2.4, 10.6                      # arc length (mm) from the thickest line of the posterior band; intermediate zone at 5
S = np.linspace(S0, S1, NS); IZ = 5.2
kn = np.array([S0, -1.7, 0, 1.6, 3.4, IZ, 7.0, 8.8, 10.0, S1]); kt = np.array([.25, 1.55, 2.5, 2.15, 1.3, 1.0, 1.2, 1.6, 1.2, .25])
from scipy.interpolate import PchipInterpolator
TK = PchipInterpolator(kn, kt)(S); GAP = .18
lat = np.clip(np.minimum((X - X[0]) / 1.8, (X[-1] - X) / 1.8), 0, 1); lat = .35 + .65 * np.sqrt(1 - (1 - lat) ** 2)

def disc(alpha, phi, conform_to, kap):
    """lower / upper surface (len(X), NS, [y,z]) relative to C0; phi = angle of the posterior band line; conform_to = angle after
    which the disc leaves the condyle and straightens (radius 16 mm)."""
    L = np.zeros((len(X), NS, 2)); U = L.copy()
    for i in range(len(X)):
        rho = lambda t: np.interp(t - alpha, TH, RHO[i]) + GAP
        # integrate along the lower surface with fine steps
        def march(sgn, smax):
            t, pts, ns, s = phi, [], [], 0.0; ds = .1
            p = None
            while s <= smax + 1e-6:
                if p is None or sgn < 0 or t < conform_to:
                    R = rho(t); dR = (rho(t + .02) - rho(t - .02)) / .04
                    q = np.array([np.cos(t), np.sin(t)]); w = np.array([-np.sin(t), np.cos(t)])
                    p = R * q; tan = dR * q + R * w; tan /= np.linalg.norm(tan); t += sgn * ds / np.hypot(R, dR); head = np.arctan2(tan[1], tan[0])
                else:
                    head = head + ds * kap; tan = np.array([np.cos(head), np.sin(head)]); p = p + tan * ds
                pts.append(p.copy()); ns.append(np.array([tan[1], -tan[0]])); s += ds
            return np.array(pts), np.array(ns)
        f, fn = march(1, S1); b, bn = march(-1, -S0)
        P = np.r_[b[::-1][:-1], f]; N = np.r_[bn[::-1][:-1], fn]; sv = np.linspace(-(len(b) - 1) * .1, (len(f) - 1) * .1, len(P))
        N = gaussian_filter1d(N, 4, axis=0, mode="nearest"); N /= np.linalg.norm(N, axis=1)[:, None]
        N *= np.sign((N * P).sum(1).mean() + 1e-9)
        for a in (0, 1):
            L[i, :, a] = np.interp(S, sv, P[:, a]); U[i, :, a] = L[i, :, a] + np.interp(S, sv, N[:, a]) * TK * lat[i]
        L[i] += C[i] - C0; U[i] += C[i] - C0
    return L, U

NU, NK = 33, 9
uu, kk = np.linspace(0, 1, NU), np.linspace(0, 1, NK)
smooth = lambda x: np.clip(x, 0, 1) ** 2 * (3 - 2 * np.clip(x, 0, 1))
ALPHA = np.radians(26 * uu); DZ = 0.35 + 8.65 * (.25 * uu + .75 * smooth(uu))
xi = np.repeat(X, len(TH)); cond_i = slice(None)
IN = (X >= 44.2) & (X <= XS + .01)              # slices used by the solver; medial of them the atlas bones overlap -> carved below
def condyle_pts(alpha):
    P = []
    for i in np.where(IN)[0]:
        t = TH[(TH > -1.9) & (TH < 1.9)]; R = np.interp(t - alpha, TH, RHO[i]); P.append(np.c_[np.full(len(t), X[i]), C[i, 0] + R * np.cos(t), C[i, 1] + R * np.sin(t)])
    return np.concatenate(P)
def contact_angle(cp, yz, tmin):   # direction of the closest approach condyle - temporal bone (section slice region)
    ix = np.abs(cp[:, :1] - X).argmin(1); th = np.arctan2(cp[:, 2] - C[ix, 1], cp[:, 1] - C[ix, 0]); cp = cp[(th > np.radians(tmin)) & (th < np.radians(70))]
    v = sT(cp + [0, yz[0], yz[1]]); j = v.argsort()[:12]; q = cp[j]; ix = [np.abs(X - a).argmin() for a in q[:, 0]]
    return np.arctan2(q[:, 2] - C[ix, 1], q[:, 1] - C[ix, 0]).mean()
def solve(P, need, dz, y0=2.0):                  # highest dy such that min clearance >= need (monotone search from below)
    ys = np.arange(-5, y0, .05); c = np.array([sT(P + [0, y, dz]).min() for y in ys]); ok = np.where(c >= need)[0]; return ys[ok[-1]] if len(ok) else ys[0]
print("contact path"); PHI = []
for a_, (a, dz) in enumerate(zip(ALPHA, DZ)):
    cp = condyle_pts(a); y = solve(cp, 1.0 + 2 * GAP, dz); PHI.append(contact_angle(cp, (y, dz), 28 if a_ < 10 else -30))
PHI = gaussian_filter1d(np.unwrap(PHI), 2.0, mode="nearest"); print("contact angle deg", np.degrees(PHI).round(0)[::4])
R_ = 5.0
LL = np.zeros((NU, NK, len(X), NS, 2)); UU = LL.copy(); DY = np.zeros((NU, NK)); REP = []
for a, (al, dz) in enumerate(zip(ALPHA, DZ)):
    cp = condyle_pts(al)
    for b, k in enumerate(kk):
        off = np.radians(40) * k - (1 - k) * IZ / R_                        # posterior band: behind the contact (reduced) / in front of it (displaced)
        phi = PHI[a] + off
        L, U = disc(al, phi, max(np.radians(80), phi + np.radians(8)), (1 - k) ** 4 / 16 - min(1, 1.6 * k) / 7)
        sel = np.where(IN)[0]; P = np.concatenate([np.c_[np.full(NS, X[i]), U[i] + C0] for i in sel])
        dy = min(solve(P, .12, dz), solve(cp, .9, dz)); DY[a, b] = dy; LL[a, b], UU[a, b] = L, U
DY = gaussian_filter1d(DY, .8, axis=0, mode="nearest") - .03
for a, dz in enumerate(DZ):
    for b in range(NK):
        P = np.concatenate([np.c_[np.full(NS, X[i]), UU[a, b, i] + C0] for i in np.where(IN)[0]]); Q = np.concatenate([np.c_[np.full(NS, X[i]), LL[a, b, i] + C0] for i in np.where(IN)[0]])
        ca, sa = np.cos(-ALPHA[a]), np.sin(-ALPHA[a]); w = Q - [0, *C0]; Qm = np.c_[w[:, 0], w[:, 1] * ca - w[:, 2] * sa * 1.0, w[:, 1] * sa + w[:, 2] * ca] + [0, *C0]
        cp = condyle_pts(ALPHA[a])
        REP.append((uu[a], kk[b], sT(P + [0, DY[a, b], dz]).min(), sT(Q + [0, DY[a, b], dz]).min(), sM(Qm).min(), sT(cp + [0, DY[a, b], dz]).min(), DY[a, b]))
REP = np.array(REP); j = REP[:, 4].argmin(); print('worst disc-condyle at u,k', REP[j, :2]); print("min clearance mm: disc-temporal %.3f | disc-condyle %.3f | condyle-temporal %.3f" % (REP[:, 2:4].min(), REP[:, 4].min(), REP[:, 5].min()))
print("dy(u) reduced", DY[::4, 0].round(2), "displaced", DY[::4, -1].round(2)); print("dy over k at u=.45", DY[int(.45 * NU)].round(2))
# carve: volume swept by the condyle and the disc (+0.12 mm) removed from the temporal solid medial of the solver slices
from scipy.spatial import cKDTree
SW = []
for a, dz in enumerate(DZ):
    for b in (0, NK // 2, NK - 1):
        SW += [np.c_[np.full(NS, X[i]), UU[a, b, i] + C0 + [DY[a, b], dz]] for i in range(len(X)) if X[i] <= XS]
    SW.append(np.concatenate([np.c_[np.full(len(TH), X[i]), C[i, 0] + np.interp(TH - ALPHA[a], TH, RHO[i]) * np.cos(TH) + DY[a].max(), C[i, 1] + np.interp(TH - ALPHA[a], TH, RHO[i]) * np.sin(TH) + dz] for i in range(len(X)) if X[i] <= XS]))
SW = np.concatenate(SW); occ = np.zeros(T.shape, bool); xf = np.arange(X[0], XS + .01, h)
ij = np.round((SW - lo) / h).astype(int); occ[tuple(ij.T)] = True
from scipy.ndimage import binary_closing, binary_fill_holes
sl = slice(int((X[0] - lo[0]) / h) - 1, int((XS - lo[0]) / h) + 1); o = binary_closing(occ[sl], iterations=4)
for i in range(o.shape[0]): o[i] = binary_fill_holes(o[i])
occ[sl] |= o; T2 = np.maximum(T, .12 - vox.sdf(occ, h)); T2 = np.where((np.arange(T.shape[0]) * h + lo[0])[:, None, None] < 44.1, T2, T)
print("carved volume mm3", float(((T < 0) & (T2 > 0)).sum() * h ** 3))
np.savez(O / "joint.npz", LL=LL, UU=UU, DY=DY, DZ=DZ, ALPHA=ALPHA, PHI=PHI, X=X, S=S, C=C, C0=C0, RHO=RHO, TH=TH, TK=TK, uu=uu, kk=kk, REP=REP, XS=XS, SEC=SEC, T=T2.astype("f2"), M=M.astype("f2"), lo=lo, h=h)
