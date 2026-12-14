"""EP08 TORQUE geometry (ALIGNER SCIENCE 08/10). ILLUSTRATIVE / schematic geometry + exact rigid statics signs, no FEM.

    .venv-ck/bin/python -B scripts/ep08_geometry.py     # -> outputs/ep08/assets/{arch,aligner,parts}.glb + geometry.json

Same film frame and Dental Scope dentition as EP03-EP07 (+Y toward the upper apices, +Z anterior, +X patient left; mm).
* Retraction of the upper anterior segment 13-23 after extraction of 14/24 (teeth hidden): A = palatal crown tipping about a
  centre between the middle and apical thirds of the 11 root (Cheng 2022 FEA: no torque control) + slight extrusion +
  posterior mesial shift (anchorage loss); B = bodily translation (torque controlled). Same incisal retraction (demonstrative).
* SCHEMATIC bone envelope around the shown roots (V.biomechanical), roots stay inside in A and B.
* 11 lab: tipping / translation / root movement (same incisal or apical displacement), CR zone 0.24-0.55 of the embedded root
  (Tanne 1988; Schmidt 2026), statics signs of the retraction force, the compensating moment and a couple.
* Aligner section passive vs activated (root palatal torque), contacts on the crown only; Power Ridge = aligner geometry
  (not a composite attachment) on the labial cervical third of 11/21; horizontal ellipsoid attachment for comparison.
* Staging: simultaneous / crown first / root first as compositions of rigid rotations with the same end pose.
* Bone limits: palatal root torque about the incisal point stopped before the palatal cortex (schematic 0.7 mm band).
* Distalization teaser: 17 -> 16 -> 15 sequential distal translation (different case: 14/24 present).
"""
import json
import logging
import sys
import time
from pathlib import Path

sys.dont_write_bytecode = True
ROOT = Path(__file__).resolve().parents[1]
sys.path[:0] = [str(ROOT / "engines" / e) for e in ("common", "dental-anatomy", "aligner", "biomechanics", "cinematic-render")]
logging.getLogger("trimesh").setLevel(logging.ERROR)
import numpy as np  # noqa: E402
import trimesh  # noqa: E402
from scipy.spatial import cKDTree  # noqa: E402
from matplotlib.path import Path as MPath  # noqa: E402
import ck_anatomy as A  # noqa: E402
import ck_views as V  # noqa: E402
import ck_aligner as AL  # noqa: E402
import ck_cameras as CAM  # noqa: E402

OUT = ROOT / "outputs" / "ep08" / "assets"; OUT.mkdir(parents=True, exist_ok=True)
CACHE = ROOT / "outputs" / "_cache"
IDX = [*range(11, 18), *range(21, 28), *range(31, 38), *range(41, 48)]
T0 = time.time()
REPORT = {"film": "projects/aligner-science/2026-12-14-ep08-torque", "tool": "scripts/ep08_geometry.py",
          "appliances": ["aligner", "attachment", "power ridge"], "checks": []}
EV = "geometry_evidence.json"
unit = lambda v: np.asarray(v, float) / np.linalg.norm(v)


def log(*a):
    print(f"[{time.time() - T0:6.1f}s]", *a, flush=True)


def check(name, ok, **d):
    REPORT["checks"].append({"name": name, "pass": bool(ok), "method": "computed", **d, "evidence": EV}); log(("PASS " if ok else "FAIL ") + name, d)


CTX = A.load_ds_context()
FR = CAM.arch_frame(CTX)
UP = FR.up / np.linalg.norm(FR.up); FWD = FR.fwd / np.linalg.norm(FR.fwd); X = np.cross(UP, FWD)
R = np.vstack([X, UP, FWD]); O = FR.origin
M4 = np.eye(4); M4[:3, :3] = R; M4[:3, 3] = -R @ O
film = lambda m: (lambda c: (c.apply_transform(M4), c)[1])(m.copy())
fp = lambda p: (R @ (np.asarray(p, float) - O))
fv = lambda v: (R @ np.asarray(v, float))
r4 = lambda v: np.round(np.asarray(v, float), 4).tolist()

UPPER = A.load_ds_dentition(A.UPPER, CTX); LOWER = A.load_ds_dentition(A.LOWER, CTX)
DENT = {**UPPER, **LOWER}
parts = {p["label"]: p["mesh"] for p in V.clinical(CTX) if p["mesh"] is not None and len(p["mesh"].faces)}
TM = {n: film(parts[f"tooth {n}"]) for n in IDX}
info = {"frame": "film: +Y toward upper apices, +Z anterior, +X patient left; mm", "teeth": {}}
for n in IDX:
    t = DENT[n]; f = t.frame()
    info["teeth"][str(n)] = {"crown_c": r4(fp(t.axis_point(0.5 * t.cej_y_mm))), "cusp": r4(fp(t.axis_point(0))),
                             "cej": r4(fp(t.axis_point(t.cej_y_mm))), "apical": r4(fv(f["apical"])), "buccal": r4(fv(f["buccal"])),
                             "distal": r4(fv(f["distal"]))}
C = {n: np.array(info["teeth"][str(n)]["crown_c"]) for n in IDX}

# ---- skins (as EP03-EP05) ------------------------------------------------------------------------------------------
allv = np.vstack([TM[n].vertices for n in IDX]); allid = np.concatenate([[i] * len(TM[n].vertices) for i, n in enumerate(IDX)])
KD = cKDTree(allv)


def skin(mesh, jaw, follow_far=None):
    v = mesh.vertices
    d, j = KD.query(v, k=24)
    ids = allid[j]
    okj = np.isin(np.array(IDX)[ids], [n for n in IDX if (n // 10 in (1, 2)) == (jaw == "U")])
    d = np.where(okj, d, 1e9)
    o = np.argsort(d, axis=1); d = np.take_along_axis(d, o, 1); ids = np.take_along_axis(ids, o, 1)
    iA = ids[:, 0]; dA = d[:, 0]
    iB = iA.copy(); dB = np.full(len(v), 1e9)
    for c in range(1, ids.shape[1]):
        m = (ids[:, c] != iA) & (dB > 1e8)
        iB[m] = ids[m, c]; dB[m] = d[m, c]
    wB = np.clip(dA / np.maximum(dA + dB, 1e-6), 0, 0.5)
    wB = np.where(dB > 1e8, 0, wB)
    fol = np.ones(len(v)) if follow_far is None else np.clip(1 - (dA - follow_far[0]) / (follow_far[1] - follow_far[0]), 0, 1)
    fol = fol * fol * (3 - 2 * fol)
    col = np.stack([iA * 8, iB * 8, np.round(wB * 255), np.round(fol * 255)], 1).astype(np.uint8)
    mesh.visual = trimesh.visual.ColorVisuals(mesh, vertex_colors=col)
    return mesh


out, prt = {}, {}
for n in IDX:
    out[f"tooth_{n}"] = TM[n]
    if f"root plug {n}" in parts: out[f"root_plug_{n}"] = film(parts[f"root plug {n}"])
GU = film(parts["gingiva upper"]); GL = film(parts["gingiva lower"])
out["gingiva_upper"] = skin(GU.copy(), "U", (0.6, 4.0))
out["gingiva_lower"] = skin(GL.copy(), "L", (0.6, 4.0))
THICK = AL.AlignerParams().thickness_mm + AL.AlignerParams().clearance_mm
TKD = {n: cKDTree(TM[n].vertices) for n in IDX}
AX = {n: unit(info["teeth"][str(n)]["apical"]) for n in IDX}
BU = {n: unit(info["teeth"][str(n)]["buccal"]) for n in IDX}


def pen(Q, nb, mask_d=3.0):   # max penetration of points Q into tooth nb (nearest vertex + normal)
    T = TM[nb]; d, j = TKD[nb].query(Q)
    sd = -np.einsum("ij,ij->i", Q - T.vertices[j], T.vertex_normals[j]); sd = sd[d < mask_d]
    return float(sd.max()) if len(sd) else -9.0


def surf_point(n, frac_h, dshift=0.0, buccal=None):
    t = DENT[n]; f = t.frame()
    org = fp(t.axis_point(frac_h * t.cej_y_mm)) + unit(fv(f["distal"])) * dshift
    bu = unit(fv(f["buccal"])) if buccal is None else unit(buccal)
    rel = TM[n].vertices - org; along = rel @ bu; perp = np.linalg.norm(rel - along[:, None] * bu, axis=1)
    cand = np.where(perp < 0.9)[0]; k = cand[np.argmax(along[cand])]
    p = TM[n].vertices[k]; loc = np.linalg.norm(TM[n].vertices - p, axis=1) < 1.3
    nn = unit(TM[n].vertex_normals[loc].mean(0)); nn = nn if nn @ bu > 0 else -nn
    return p, nn


def place(mesh, p, nn):
    Tm = trimesh.geometry.align_vectors([0, 0, 1], nn); Tm[:3, 3] = p; mesh.apply_transform(Tm); return mesh



def loop2d(mesh, o, n, a, b):
    seg = trimesh.intersections.mesh_plane(mesh, n, o)
    if not len(seg): return None
    pts = np.stack([(seg - o) @ a, (seg - o) @ b], -1)
    key = lambda p: (round(float(p[0]), 4), round(float(p[1]), 4))
    nb = {}
    for i, (p, q) in enumerate(pts): nb.setdefault(key(p), []).append((i, 1)); nb.setdefault(key(q), []).append((i, 0))
    used = np.zeros(len(pts), bool); best = None
    for i0 in range(len(pts)):
        if used[i0]: continue
        used[i0] = True; L = [pts[i0][0], pts[i0][1]]
        while True:
            nx = [(j, e) for j, e in nb.get(key(L[-1]), []) if not used[j]]
            if not nx: break
            j, e = nx[0]; used[j] = True; L.append(pts[j][e])
        L = np.array(L)
        if best is None or len(L) > len(best): best = L
    d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(best, axis=0), axis=1))]
    s = np.arange(0, d[-1], 0.03)
    return np.c_[np.interp(s, d, best[:, 0]), np.interp(s, d, best[:, 1])]


def normals2d(P):   # outward normals of a closed 2D loop (CCW/CW independent)
    t = np.roll(P, -1, 0) - np.roll(P, 1, 0); n = np.c_[t[:, 1], -t[:, 0]]; n /= np.linalg.norm(n, axis=1)[:, None] + 1e-9
    c = P.mean(0)
    if ((P - c) * n).sum(1).mean() < 0: n = -n
    return n





# =====================================================================================================================
# EP08 TORQUE
# =====================================================================================================================
def rotm(axis, ang):
    return trimesh.transformations.rotation_matrix(ang, unit(axis))[:3, :3]


def rot_pts(P, axis, ang, c):
    return (np.asarray(P, float) - c) @ rotm(axis, ang).T + c


def bisect(f, lo, hi, target, n=60):   # f monotone increasing on [lo, hi]
    for _ in range(n):
        mid = 0.5 * (lo + hi); lo, hi = (mid, hi) if f(mid) < target else (lo, mid)
    return 0.5 * (lo + hi)


UPALL = [17, 16, 15, 14, 13, 12, 11, 21, 22, 23, 24, 25, 26, 27]
SEG = [13, 12, 11, 21, 22, 23]; POST = [15, 16, 17, 25, 26, 27]; SHOWN = POST[:3][::-1] + SEG + POST[3:]
WH = {n: film(CTX[f"tooth-{n}"]) for n in UPALL}
for n in UPALL: prt[f"whole_{n}"] = WH[n]
CUSP = {n: np.array(info["teeth"][str(n)]["cusp"]) for n in IDX}
CEJ = {n: np.array(info["teeth"][str(n)]["cej"]) for n in IDX}
DI_ = {n: unit(info["teeth"][str(n)]["distal"]) for n in IDX}
TIP = {n: TM[n].vertices[np.argmax(TM[n].vertices @ -AX[n])] for n in IDX}
WKD = {n: cKDTree(WH[n].vertices) for n in UPALL}


def wpen(Q, nb, mask_d=3.0):   # penetration of points Q into the WHOLE tooth nb
    T = WH[nb]; d, j = WKD[nb].query(Q)
    sd = -np.einsum("ij,ij->i", Q - T.vertices[j], T.vertex_normals[j]); sd = sd[d < mask_d]
    return float(sd.max()) if len(sd) else -9.0


def crinfo(n):
    hv = (WH[n].vertices - CUSP[n]) @ AX[n]; s_ap = float(hv.max()); s_cr = float((CEJ[n] - CUSP[n]) @ AX[n]) + 1.5; Le = s_ap - s_cr
    at = lambda f: CUSP[n] + AX[n] * (s_cr + f * Le)
    return {"apex": CUSP[n] + AX[n] * s_ap, "s_apex": s_ap, "s_crest": s_cr, "Le": Le, "cr0": at(0.24), "cr1": at(0.55), "crm": at(0.40), "c23": at(2 / 3)}


CRI = {n: crinfo(n) for n in SEG}
check("CR zone (0.24-0.55 of the embedded root, schematic crest CEJ + 1.5 mm) lies inside the root of every anterior tooth",
      all(0 < CRI[n]["s_crest"] < CRI[n]["s_apex"] and CRI[n]["Le"] > 8 for n in SEG), Le={n: round(CRI[n]["Le"], 2) for n in SEG},
      source="Tanne 1988 (0.24); Schmidt 2026 (0.55, upper central incisor)")

# ---- schematic bone envelope around the shown roots: 2.5 mm around each root, crest per tooth at CEJ + 1.5 mm ----------
# (V.biomechanical uses one crest plane for the whole arch: on this model it covers only the apical third of 11)
from scipy import ndimage  # noqa: E402
import pyvista as pv  # noqa: E402
log("bone envelope ...")
PITCH, ENV, PAD = 0.25, 3.0, 1.5
CRS = {n: {"s_crest": float((CEJ[n] - CUSP[n]) @ AX[n]) + 1.5, "s_apex": float(((WH[n].vertices - CUSP[n]) @ AX[n]).max())} for n in SHOWN}
lo_ = np.min([WH[n].bounds[0] for n in SHOWN], 0) - ENV - 2; hi_ = np.max([WH[n].bounds[1] for n in SHOWN], 0) + ENV + 2
shp = np.ceil((hi_ - lo_) / PITCH).astype(int) + 1
lab = np.zeros(shp, np.int16)
for i, n in enumerate(SHOWN, 1):
    vp = WH[n].voxelized(PITCH).fill().points; ij = np.round((vp - lo_) / PITCH).astype(int)
    ij = ij[(ij >= 0).all(1) & (ij < shp).all(1)]; lab[tuple(ij.T)] = i
inside = lab > 0
dist, ind = ndimage.distance_transform_edt(~inside, sampling=PITCH, return_indices=True)
near = lab[tuple(ind)]
grid = lambda k: lo_[k] + np.arange(shp[k]) * PITCH
GX, GY, GZ = np.meshgrid(grid(0), grid(1), grid(2), indexing="ij")
bone_v = np.zeros(shp, bool); walls = np.zeros(shp, bool)   # walls: same envelope without the crest cut (margin field)
for i, n in enumerate(SHOWN, 1):
    m = near == i
    h = (GX[m] - CUSP[n][0]) * AX[n][0] + (GY[m] - CUSP[n][1]) * AX[n][1] + (GZ[m] - CUSP[n][2]) * AX[n][2]
    bone_v[m] = (dist[m] <= ENV) & (h >= CRS[n]["s_crest"]) & (h <= CRS[n]["s_apex"] + PAD)
    walls[m] = (dist[m] <= ENV) & (h <= CRS[n]["s_apex"] + PAD)
del GX, GY, GZ, dist, ind, near
D_IN = ndimage.distance_transform_edt(walls, sampling=PITCH); D_OUT = ndimage.distance_transform_edt(~walls, sampling=PITCH); del walls
img = pv.ImageData(dimensions=bone_v.shape, spacing=(PITCH,) * 3, origin=lo_)
img.point_data["v"] = ndimage.gaussian_filter(bone_v.astype(np.float32), 0.7).ravel(order="F")
sf = img.contour([0.5], scalars="v", method="flying_edges").triangulate().clean()
BONE = trimesh.Trimesh(np.asarray(sf.points), sf.faces.reshape(-1, 4)[:, 1:], process=True)
if BONE.volume < 0: BONE.invert()
trimesh.smoothing.filter_taubin(BONE, lamb=0.5, nu=-0.53, iterations=15)
prt["bone_up"] = BONE
log("bone", len(BONE.vertices), "verts; watertight", BONE.is_watertight)


def inside_margin(Q):   # min signed depth of points Q to the labial / palatal / apical walls (voxel distance fields; > 0 inside)
    ij = np.clip(np.round((np.asarray(Q) - lo_) / PITCH).astype(int), 0, np.array(shp) - 1); ij = tuple(ij.T)
    return float((D_IN[ij] - D_OUT[ij]).min())


def roots(n, P=None):
    P = WH[n].vertices if P is None else P; h = (WH[n].vertices - CUSP[n]) @ AX[n]; return P[h > CRS[n]["s_crest"] + 1.2]


NATM = {n: inside_margin(roots(n)) for n in SHOWN}
check("bone envelope (schematic, 3 mm, crest CEJ + 1.5 mm per tooth) contains the native roots of the shown teeth", min(NATM.values()) > 0.3,
      margin_mm={n: round(v, 2) for n, v in NATM.items()})

# ---- S01 / S09 retraction of 13-23: A palatal crown tipping vs B bodily translation (same incisal retraction) ---------
RET, EXT, ANC = 2.0, 0.5, 0.6
XA = np.array([1.0, 0, 0]); CA = CRI[11]["c23"].copy(); CA[0] = 0.0
THA = bisect(lambda th: -(rot_pts(TIP[11], XA, th, CA) - TIP[11])[2], 0.0, np.radians(30), RET)
offB = np.array([0, 0, -RET]); offA = np.array([0, -EXT, 0])
postA = {n: -unit(DI_[n] * [1, 0, 1]) * ANC for n in POST}
poseA = lambda n, P: rot_pts(P, XA, THA, CA) + offA if n in SEG else (P + postA[n] if n in POST else P)
poseB = lambda n, P: P + offB if n in SEG else P
mA = {n: inside_margin(roots(n, poseA(n, WH[n].vertices))) for n in SHOWN}
mB = {n: inside_margin(roots(n, poseB(n, WH[n].vertices))) for n in SHOWN}
apA = poseA(11, CRI[11]["apex"]) - CRI[11]["apex"]; tpA = poseA(11, TIP[11]) - TIP[11]
check("S01/S09: same incisal retraction of 11 (2.0 mm, demonstrative) in A (tipping) and B (translation)",
      abs(tpA[2] + RET) < 0.01 and abs(offB[2] + RET) < 1e-9, tipping_deg=round(float(np.degrees(THA)), 2), incisal_A=r4(tpA))
check("S01/S09 A: rotation centre between the middle and apical thirds of the 11 root -> crown palatal, apex slightly labial "
      "(Cheng 2022 FEA, no torque control)", apA[2] > 0.1 and tpA[2] < 0, apex_shift_labial_mm=round(float(apA[2]), 2),
      centre="2/3 of the embedded root from the schematic crest")
check("S01/S09: roots stay inside the schematic bone envelope in A and B (no perforation implied)",
      min(mA.values()) > 0.2 and min(mB.values()) > 0.2, A={n: round(v, 2) for n, v in mA.items()}, B={n: round(v, 2) for n, v in mB.items()})
pc = {"A": max(wpen(poseA(13, WH[13].vertices), 15), wpen(poseA(23, WH[23].vertices), 25)) if False else
      max(wpen(poseA(13, WH[13].vertices) - postA[15], 15), wpen(poseA(23, WH[23].vertices) - postA[25], 25)),
      "B": max(wpen(WH[13].vertices + offB, 15), wpen(WH[23].vertices + offB, 25))}
check("S01/S09: canines do not touch the second premolars (14/24 extracted) in A and B", max(pc.values()) <= 0, pen=pc)
info["seg"] = {"teeth": SEG, "post": POST, "ret": RET, "ext": EXT, "anc": ANC,
               "A": {"axis": r4(XA), "c": r4(CA), "deg": round(float(np.degrees(THA)), 4), "off": r4(offA), "post": {n: r4(v) for n, v in postA.items()}},
               "B": {"off": r4(offB)}, "apexA": r4(apA), "crest": {n: round(v["s_crest"], 3) for n, v in CRS.items()},
               "note": "demonstrative: 2 mm incisal retraction, 0.5 mm extrusion and 0.6 mm anchorage loss in A; lower arch not shown"}
info["cr"] = {n: {k: (r4(v) if isinstance(v, np.ndarray) else round(v, 3)) for k, v in d.items()} for n, d in CRI.items()}
info["tip"] = {n: r4(TIP[n]) for n in UPALL}

# ---- 11 frames ----------------------------------------------------------------------------------------------------------
ax, bu = AX[11], BU[11]
kR = unit(DI_[11] - (DI_[11] @ ax) * ax)                           # mesiodistal axis: +angle moves the apex palatally
if (np.cross(kR, CRI[11]["apex"] - TIP[11]) @ bu) > 0: kR = -kR
I11, A11 = TIP[11].copy(), CRI[11]["apex"].copy()
assert (rot_pts(A11, kR, 0.1, I11) - A11) @ bu < 0

# ---- S02 tipping / translation / root movement (same 2.5 mm, demonstrative) --------------------------------------------
D2 = 2.5
CT = CRI[11]["crm"] + ax * 1.5                                     # uncontrolled tipping: centre just apical of the CR
th_t = bisect(lambda th: -(rot_pts(I11, kR, -th, CT) - I11)[2], 0, np.radians(40), D2)   # crown palatal = -kR
th_r = bisect(lambda th: -(rot_pts(A11, kR, th, I11) - A11)[2], 0, np.radians(40), D2)
apT = rot_pts(A11, kR, -th_t, CT) - A11
check("S02: tipping about a point just apical of the CR: crown palatal 2.5 mm, apex labial", apT[2] > 0.3,
      deg=round(float(np.degrees(th_t)), 2), apex_labial_mm=round(float(apT[2]), 2))
check("S02: root movement about the incisal point: apex palatal 2.5 mm, incisal edge fixed (rigid tooth, root length constant)",
      np.linalg.norm(rot_pts(I11, kR, th_r, I11) - I11) < 1e-9, deg=round(float(np.degrees(th_r)), 2),
      note="torque = rotation about a mesiodistal (labio-palatal plane) axis, NOT about the long axis")
info["s02"] = {"D": D2, "tip": {"c": r4(CT), "deg": round(float(np.degrees(th_t)), 4), "sign": -1},
               "trans": {"off": [0, 0, -D2]}, "root": {"c": r4(I11), "deg": round(float(np.degrees(th_r)), 4), "sign": 1},
               "axis": r4(kR), "I": r4(I11), "A": r4(A11)}

# ---- sagittal section of 11 ------------------------------------------------------------------------------------------
e2 = ax; e1 = unit(bu - (bu @ e2) * e2); nrm = np.cross(e1, e2); org = CUSP[11].copy()
to3 = lambda q: org + q[0] * e1 + q[1] * e2
to2 = lambda P: np.c_[(np.asarray(P) - org) @ e1, (np.asarray(P) - org) @ e2]
sec = loop2d(WH[11], org, nrm, e1, e2); crown2 = loop2d(TM[11], org, nrm, e1, e2)
bl = loop2d(BONE, org, nrm, e1, e2); bn = normals2d(bl); CORT = 0.7
s_crest2 = float(bl[:, 1].min())
root2 = sec[sec[:, 1] > s_crest2 + 1.0]
rn = normals2d(sec); pdl2 = (sec + rn * 0.25)[sec[:, 1] > s_crest2]
s_marg = float((CEJ[11] - org) @ e2) + 0.3
cn = normals2d(crown2); al_p = crown2 + cn * THICK; keepc = crown2[:, 1] < s_marg
CR = CRI[11]["crm"]


def crown_dir(M, ref=CR):   # sense of the crown displacement produced by moment M about ref
    v = np.cross(M, TIP[11] - ref) @ bu; return "labial" if v > 1e-9 else "palatal" if v < -1e-9 else "none"


pF, _ = surf_point(11, 0.5); F = np.array([0, 0, -1.0])
MF = np.cross(pF - CR, F); dF = float(np.linalg.norm(np.cross(pF - CR, F)))
check("S03: retraction force on the labial crown surface passes coronal to the CR -> moment M = F x d tips the crown palatally",
      crown_dir(MF) == "palatal" and dF > 5, d_mm=round(dF, 2))
check("S03: compensating moment (opposite sense) = palatal root torque = labial crown torque", crown_dir(-MF) == "labial")
p1, _ = surf_point(11, 0.85); p2, _ = surf_point(11, 0.12, buccal=-bu)
F1, F2 = -e1, e1
Mc = np.cross(p1 - CR, F1) + np.cross(p2 - CR, F2); Mc2 = np.cross(p1, F1) + np.cross(p2, F2)
check("S03: idealised couple (labial cervical push palatal + palatal incisal push labial): sum F = 0, M != 0, reference-free, "
      "root palatal", np.linalg.norm(F1 + F2) < 1e-12 and np.linalg.norm(Mc - Mc2) < 1e-9 and crown_dir(Mc) == "labial",
      lever_mm=round(float(np.linalg.norm(np.cross(p1 - p2, F1))), 2))
info["s03"] = {"org": r4(org), "e1": r4(e1), "e2": r4(e2), "n": r4(nrm), "tooth": r4([to3(q) for q in sec[::3]]),
               "pdl": r4([to3(q) for q in pdl2[::3]]), "bone": r4([to3(q) for q in bl[::3]]), "bone_in": r4([to3(q) for q in (bl - bn * CORT)[::3]]),
               "cortex_mm": CORT, "F": {"p": r4(pF), "d": r4(F), "M": r4(MF), "d_mm": round(dF, 3), "axis": r4(unit(MF))},
               "couple": {"p1": r4(p1), "F1": r4(F1), "p2": r4(p2), "F2": r4(F2), "axis": r4(unit(Mc))},
               "note": "rigid-body statics signs; no magnitudes; PDL line schematic; bone envelope schematic"}

# ---- S04 aligner section: passive vs activated (planned root palatal torque about the incisal point) --------------------
TH4 = np.radians(6.0); i2 = to2([I11])[0]
R2 = lambda P, th, c: (np.asarray(P) - c) @ np.array([[np.cos(th), np.sin(th)], [-np.sin(th), np.cos(th)]]) + c   # +th: apical -> palatal
plan2 = R2(crown2, TH4, i2)
assert R2(np.array([[0, 20.0]]), 0.1, np.zeros(2))[0, 0] < 0
cpath = MPath(crown2)
lab_cerv = plan2[(plan2[:, 0] > 0) & (plan2[:, 1] > 0.55 * s_marg) & (plan2[:, 1] < s_marg)]
pal_cerv = plan2[(plan2[:, 0] < 0) & (plan2[:, 1] > 0.55 * s_marg) & (plan2[:, 1] < s_marg)]
intf = float(cKDTree(crown2).query(lab_cerv[cpath.contains_points(lab_cerv)])[0].max()) if cpath.contains_points(lab_cerv).any() else 0.0
gap_pal = float(cKDTree(crown2).query(pal_cerv[~cpath.contains_points(pal_cerv)])[0].max()) if (~cpath.contains_points(pal_cerv)).any() else 0.0
check("S04: activated aligner (planned root palatal torque) interferes with the labial cervical crown and clears the palatal "
      "cervical surface -> push palatal at the labial cervical third, reaction at the palatal incisal contact (contact on the crown only)",
      intf > 0.2 and gap_pal > 0.2, interference_mm=round(intf, 2), palatal_cervical_gap_mm=round(gap_pal, 2), planned_deg_display=6.0)
pc_lab = to3(lab_cerv[np.argmax(cKDTree(crown2).query(lab_cerv)[0] * cpath.contains_points(lab_cerv))])
pal_inc, _ = surf_point(11, 0.12, buccal=-bu)
info["s04"] = {"crown": r4([to3(q) for q in crown2[keepc][::2]]), "al_pass": r4([to3(q) for q in al_p[keepc][::2]]),
               "al_act": r4([to3(q) for q in (R2(crown2, TH4, i2) + R2(crown2 + cn * THICK, TH4, i2) - R2(crown2, TH4, i2))[keepc][::2]]),
               "deg": 6.0, "lab_cerv": r4(pc_lab), "pal_inc": r4(pal_inc), "interference_mm": round(intf, 3)}

# ---- S05 / S06: Power Ridge (aligner geometry) and horizontal ellipsoid attachment ---------------------------------------
def tube(pts, r, nseg=16):
    pts = np.asarray(pts); n = len(pts); T = np.gradient(pts, axis=0); T /= np.linalg.norm(T, axis=1)[:, None]
    ref = np.array([0, 1.0, 0]); V_, F_ = [], []
    for i in range(n):
        a = unit(np.cross(T[i], ref)); b = np.cross(T[i], a)
        for k in range(nseg):
            ph = 2 * np.pi * k / nseg; V_.append(pts[i] + r * (np.cos(ph) * a + np.sin(ph) * b))
    for i in range(n - 1):
        for k in range(nseg):
            a0, a1, b0, b1 = i * nseg + k, i * nseg + (k + 1) % nseg, (i + 1) * nseg + k, (i + 1) * nseg + (k + 1) % nseg
            F_ += [[a0, b0, a1], [a1, b0, b1]]
    m = trimesh.Trimesh(np.array(V_), np.array(F_), process=False)
    caps = [trimesh.creation.icosphere(subdivisions=2, radius=r).apply_translation(p) for p in (pts[0], pts[-1])]
    m = trimesh.util.concatenate([m, *caps]); m.fix_normals(); return m


PR_R, PRD = 0.45, {}
for n in (11, 21):
    dv = unit(DI_[n] - (DI_[n] @ AX[n]) * AX[n]); w = float(np.ptp(TM[n].vertices @ dv))
    P_, N_ = zip(*[surf_point(n, 0.80, s) for s in np.linspace(-0.3 * w, 0.3 * w, 13)])
    P_, N_ = np.array(P_), np.array(N_); keep = np.r_[True, np.linalg.norm(np.diff(P_, axis=0), axis=1) > 0.2]; P_, N_ = P_[keep], N_[keep]
    ctr = P_ + N_ * PR_R
    m = tube(ctr, PR_R); prt[f"pr_{n}"] = m
    samp = np.vstack([m.vertices, m.sample(3000)])
    PRD[n] = {"pen": round(wpen(samp, n), 3), "len_mm": round(float(np.linalg.norm(np.diff(ctr, axis=0), axis=1).sum()), 2),
              "mid": r4(ctr[len(ctr) // 2]), "touch": r4(P_[len(P_) // 2]), "n": r4(N_[len(N_) // 2]),
              "nb_pen": round(max(wpen(samp, k) for k in (12, 22, 11, 21) if k != n), 3)}
check("S05: Power Ridge = crease of the aligner wall on the labial cervical third of 11/21, touches the crown, no penetration "
      "of the tooth or neighbours", all(v["pen"] <= 0.06 and v["nb_pen"] <= 0 for v in PRD.values()), pr=PRD,
      note="schematic radius 0.45 mm (geometry, not a manufacturer specification); not a composite attachment")
pA, nA = surf_point(11, 0.5); dv = unit(DI_[11] - (DI_[11] @ nA) * nA); yv = np.cross(nA, dv)
att = trimesh.creation.icosphere(subdivisions=3, radius=1.0); att.apply_scale([1.5, 0.8, 0.6])
Tm = np.eye(4); Tm[:3, :3] = np.c_[dv, yv, nA]; Tm[:3, 3] = pA; att.apply_transform(Tm); prt["att_11"] = att
check("S06: horizontal ellipsoid attachment on the labial surface of 11 does not touch the neighbours",
      max(wpen(att.vertices, k) for k in (12, 21)) <= 0, size_mm=[3.0, 1.6, 0.6])
info["pr"] = {str(k): v for k, v in PRD.items()}
info["att11"] = {"p": r4(pA), "n": r4(nA)}

# ---- S07 Simon 2014: 42 % mean accuracy for upper incisor torque (illustration 10 deg -> 4.2 deg) -----------------------
info["s07"] = {"axis": r4(kR), "c": r4(I11), "plan_deg": 10.0, "pct": 0.42, "achieved_deg": 4.2}
check("S07: illustration arithmetic 10 deg x 0.42 = 4.2 deg (mean of a study, not a prediction)", abs(10 * 0.42 - 4.2) < 1e-9)

# ---- S08 staging: simultaneous / crown first / root first -> same end pose ---------------------------------------------
AL8 = np.radians(8.0)
I1 = rot_pts(I11, kR, -AL8, A11); T8 = I1 - I11                     # crown first: about the apex (crown palatal) ...
cf = lambda P: rot_pts(rot_pts(P, kR, -AL8, A11), kR, AL8, I1)      # ... then about the new incisal point (root palatal)
u = np.linalg.lstsq(rotm(kR, -AL8) - np.eye(3), T8, rcond=None)[0]; u = u - (u @ kR) * kR + ((I11 - A11) @ kR) * kR
C8 = I11 - u                                                         # root first: about the incisal point, then about C8
rf = lambda P: rot_pts(rot_pts(P, kR, AL8, I11), kR, -AL8, C8)
V0 = WH[11].vertices
dcf = float(np.abs(cf(V0) - (V0 + T8)).max()); drf = float(np.abs(rf(V0) - (V0 + T8)).max())
L0 = np.linalg.norm(A11 - I11)
check("S08: crown first, root first and simultaneous reach the same end pose (rigid tooth: root length unchanged)",
      dcf < 1e-6 and drf < 1e-6 and abs(np.linalg.norm(rf(A11) - rf(I11)) - L0) < 1e-9, end_translation_mm=r4(T8),
      alpha_deg=8.0, note="display amounts; staging order is a planning choice, not a protocol")
info["s08"] = {"axis": r4(kR), "alpha_deg": 8.0, "I": r4(I11), "A": r4(A11), "I1": r4(I1), "T": r4(T8), "C": r4(C8)}

# ---- S10 bone limits: palatal root torque about the incisal point, stop before the palatal cortex ----------------------
pal = (bl[:, 0] < 0) & (bl[:, 1] > s_crest2 + 1.5); BLK = cKDTree(bl[pal])   # palatal wall (not the crest line)
rot2 = lambda th: R2(root2, th, i2)
pal_margin = lambda th: float(BLK.query(rot2(th))[0].min())
m0 = pal_margin(0.0)
TH_STOP = bisect(lambda th: -pal_margin(th), 0, np.radians(30), -(CORT + 0.15))
TH_PLAN = 1.8 * TH_STOP
inside_plan = MPath(bl).contains_points(rot2(TH_PLAN)).all()
check("S10: palatal root torque stops before the palatal cortex (root >= cortex + 0.15 mm from the outer outline); the excessive "
      "plan (1.8 x) would reach the cortex", pal_margin(TH_STOP) >= CORT + 0.14 and pal_margin(TH_PLAN) < CORT,
      native_margin_mm=round(m0, 2), stop_deg=round(float(np.degrees(TH_STOP)), 2), plan_deg=round(float(np.degrees(TH_PLAN)), 2),
      plan_margin_mm=round(pal_margin(TH_PLAN), 2), plan_root_inside_outline=bool(inside_plan),
      note="schematic envelope and 0.7 mm cortex band; approach != resorption or dehiscence; bone remodels")
s3d = rot_pts(A11, kR, TH_STOP, I11); s2d = to3(R2(to2([A11]), TH_STOP, i2)[0])
check("S10: 3D rotation about the incisal point matches the 2D section rotation", float(np.linalg.norm(s3d - s2d)) < 0.35,
      diff_mm=round(float(np.linalg.norm(s3d - s2d)), 3))
info["s10"] = {"axis": r4(kR), "c": r4(I11), "stop_deg": round(float(np.degrees(TH_STOP)), 4), "plan_deg": round(float(np.degrees(TH_PLAN)), 4),
               "root": r4([to3(q) for q in root2[::3]]), "i2": r4(to3(i2)), "native_margin": round(m0, 3)}

# ---- S12 distalization teaser (next episode; different case: 14/24 present) ---------------------------------------------
DD = 1.5; SEQ = [17, 16, 15]
dseg = unit((C[17] - C[15]) * [1, 0, 1]); dvec = {n: dseg * DD for n in SEQ}   # one distal direction for the segment
natp = {(a, b): wpen(WH[a].vertices, b) for a, b in ((17, 16), (16, 15), (15, 14))}
worst = -9.0
for k in range(1, 4):
    off = {n: (dvec[n] if n in SEQ[:k] else 0) for n in (17, 16, 15, 14)}
    for a, b in ((17, 16), (16, 15), (15, 14)):
        Q = WH[a].vertices + off[a]; worst = max(worst, wpen(Q - off[b], b) - max(natp[(a, b)], 0))
check("S12: sequential distalization 17 -> 16 -> 15 (1.5 mm display): no new contact between neighbours at any stage",
      worst <= 0.05, worst_mm=round(worst, 3), native_overlap=r4(list(natp.values())))
info["s12"] = {"seq": SEQ, "d": {n: r4(v) for n, v in dvec.items()}, "mm": DD}

# ---- exports ---------------------------------------------------------------------------------------------------------
for jaw in ("U", "L"):
    out[f"aligner_{jaw}"] = skin(film(trimesh.load(CACHE / f"ep03_aligner_{jaw}.ply", process=False)), jaw)


def export(name, meshes):
    sc = trimesh.Scene()
    for k, m in meshes.items(): sc.add_geometry(m, node_name=k, geom_name=k)
    sc.export(OUT / f"{name}.glb"); log(f"{name}.glb", round((OUT / f'{name}.glb').stat().st_size / 1e6, 1), "MB")


export("arch", {k: v for k, v in out.items() if not k.startswith("aligner")})
export("aligner", {k: v for k, v in out.items() if k.startswith("aligner")})
export("parts", prt)
info["checks_pass"] = all(c["pass"] for c in REPORT["checks"])
(OUT / "geometry.json").write_text(json.dumps(info, indent=1, default=lambda o: o.tolist() if hasattr(o, "tolist") else str(o)))
REPORT["pass"] = info["checks_pass"]
(OUT / "geometry_report.json").write_text(json.dumps(REPORT, indent=1, default=str))
log("done; pass =", REPORT["pass"])
