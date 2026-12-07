"""EP05 ROTATION geometry (ALIGNER SCIENCE 05/10). ILLUSTRATIVE / schematic geometry + exact rigid statics signs, no FEM.

    .venv-ck/bin/python -B scripts/ep05_geometry.py     # -> outputs/ep05/assets/{arch,aligner,parts}.glb + geometry.json

Same film frame and dentition as EP03/EP04 (+Y toward the upper apices, +Z anterior, +X patient left; mm; right buccal = -X).
* 15 rotated 12 deg disto-buccally about its long axis (display); residual 5 deg for the power-chain scenes.
* S02/S03: horizontal crown sections at 45 % crown height; the pocket = the same section rotated 2 deg toward
  derotation (rigid, no clearance): interference runs -> contact points, force directions, lever arms, moment sign.
* S04: derotation path vs the 14/15 contact; minimal IPR plane on 14 distal / minimal mesial pre-movement of 14.
* S06/S07: buccal buttons 15 (distal half) and 16 (mesio-buccal), 3-link elastomeric chain between the necks; the
  upper aligner gets a window open to the gingival margin; installed clearance + removal along the occlusal axis checked.
  Configuration follows the principle of Wang 2025 (Int J Oral Sci) Fig. 10b: power chain for an under-derotated
  second premolar, attachment removed; button sites and the chain side are the CK schematic choice for a disto-buccal
  rotation (the force on 15 must give the derotation moment sign) - not a published protocol.
* S09: 12 shown 1.0 mm apical (needs extrusion) + horizontal attachment with the gingival active face.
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
import ck_anatomy as A  # noqa: E402
import ck_views as V  # noqa: E402
import ck_aligner as AL  # noqa: E402
import ck_cameras as CAM  # noqa: E402

OUT = ROOT / "outputs" / "ep05" / "assets"; OUT.mkdir(parents=True, exist_ok=True)
CACHE = ROOT / "outputs" / "_cache"; CACHE.mkdir(parents=True, exist_ok=True)
IDX = [*range(11, 18), *range(21, 28), *range(31, 38), *range(41, 48)]
T0 = time.time()
REPORT = {"film": "projects/aligner-science/2026-12-07-ep05-rotation", "tool": "scripts/ep05_geometry.py",
          "appliances": ["aligner", "attachments", "buttons", "power_chain"], "checks": []}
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
DIST = {}
for q in (1, 2, 3, 4):
    for k in range(2, 8):
        n, mes = q * 10 + k, q * 10 + k - 1
        d = C[n] - C[mes]; d[1] = 0; DIST[n] = d / np.linalg.norm(d)
info["distal_dir"] = {str(n): r4(v) for n, v in DIST.items()}

# ---- skins (as EP03) -------------------------------------------------------------------------------------------------
allv = np.vstack([TM[n].vertices for n in IDX]); allid = np.concatenate([[i] * len(TM[n].vertices) for i, n in enumerate(IDX)])
alln = np.vstack([TM[n].vertex_normals for n in IDX])
KD = cKDTree(allv)


def skin(mesh, jaw, follow_far=None):
    v = mesh.vertices
    d, j = KD.query(v, k=24)
    ids = allid[j]
    okj = np.isin(np.array(IDX)[ids], [n for n in IDX if (n // 10 in (1, 2)) == (jaw == "U")])
    d = np.where(okj, d, 1e9)
    o = np.argsort(d, axis=1); d = np.take_along_axis(d, o, 1); ids = np.take_along_axis(ids, o, 1)
    iA, dA = ids[:, 0], d[:, 0]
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
GKD = {"U": cKDTree(GU.vertices), "L": cKDTree(GL.vertices)}
THICK = AL.AlignerParams().thickness_mm + AL.AlignerParams().clearance_mm


def signed(Q):   # signed distance to the dentition (nearest vertices + mean outward normal): < 0 = inside a tooth
    d, j = KD.query(Q, k=8); nn = alln[j].mean(1); nn /= np.linalg.norm(nn, axis=1)[:, None]
    return np.einsum("ij,ij->i", Q - allv[j[:, 0]], nn), nn


def gsigned(Q, jaw):   # signed distance to the gingiva surface (its normals point buccally / outward)
    G = GU if jaw == "U" else GL
    d, j = GKD[jaw].query(Q, k=6); nn = G.vertex_normals[j].mean(1); nn /= np.linalg.norm(nn, axis=1)[:, None]
    return np.einsum("ij,ij->i", Q - G.vertices[j[:, 0]], nn), nn, d[:, 0]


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


def rotm(deg, ax, cen):
    return trimesh.transformations.rotation_matrix(np.radians(deg), ax, cen)


def xf(P, M):
    P = np.asarray(P, float); return (M[:3, :3] @ P.T).T + M[:3, 3] if P.ndim == 2 else M[:3, :3] @ P + M[:3, 3]


def pen(Q, nb, mask_d=3.0):   # max penetration of points Q into tooth nb (nearest vertex + normal, as EP03/EP04)
    T = TM[nb]; d, j = TKD[nb].query(Q)
    sd = -np.einsum("ij,ij->i", Q - T.vertices[j], T.vertex_normals[j]); sd = sd[d < mask_d]
    return float(sd.max()) if len(sd) else -9.0


TKD = {n: cKDTree(TM[n].vertices) for n in IDX}
AX = {n: unit(info["teeth"][str(n)]["apical"]) for n in IDX}
BU = {n: unit(info["teeth"][str(n)]["buccal"]) for n in IDX}

# ---- 15: rotation about its long axis (display): +deg turns the distal surface toward buccal (disto-buccal) -----------------
ax15, c15 = AX[15], C[15]
assert (rotm(10, ax15, c15)[:3, :3] @ unit(info["teeth"]["15"]["distal"])) @ BU[15] > 0
TH0, THR = 12.0, 5.0            # initial rotation (S01-S05, S05 example 12 deg); residual (under-derotation) for S06-S07
info["rot15"] = {"axis": r4(ax15), "center": r4(c15), "theta0_deg": TH0, "theta_res_deg": THR,
                 "sign": "+deg = distal surface toward buccal (disto-buccal); derotation = toward 0"}
V15 = TM[15].vertices
P0 = {nb: pen(V15, nb) for nb in (14, 16)}
Pi = {nb: pen(xf(V15, rotm(TH0, ax15, c15)), nb) for nb in (14, 16)}
check("15 rotated 12 deg (initial) adds <= 0.12 mm to the rest contacts with 14 / 16", max(Pi[n] - P0[n] for n in Pi) <= 0.12,
      rest={k: round(v, 3) for k, v in P0.items()}, initial={k: round(v, 3) for k, v in Pi.items()})

# ---- S04: derotation path vs 14 (contact obstacle), IPR plane and pre-movement of 14 ------------------------------------------
path = np.arange(TH0, -0.01, -0.5)
PV = [xf(V15, rotm(a, ax15, c15)) for a in path]
curve = [pen(Q, 14) for Q in PV]
base = curve[0]; OBST = 0.05
stop_i = next((i for i, v in enumerate(curve) if v - base > OBST), None)
STOP = float(path[stop_i]) if stop_i is not None else None
check("S04: planned derotation path (12 -> 0 deg) tightens the 14/15 contact beyond the initial contact (obstacle)", stop_i is not None,
      initial_contact_mm=round(base, 3), max_added_mm=round(max(curve) - base, 3), stop_at_deg=STOP, threshold_mm=OBST,
      note="contact tightening relative to the initial contact; schematic")
info["s04"] = {"path_deg": path.tolist(), "added_mm": [round(v - base, 3) for v in curve], "stop_deg": STOP}
# contact patch on 14 at the stop angle (highlight)
Qs = PV[stop_i + 2]
d14, _ = cKDTree(Qs).query(TM[14].vertices)
fm = (d14[TM[14].faces] < 0.45).all(1)
cp = TM[14].copy(); cp.update_faces(fm); cp.remove_unreferenced_vertices(); cp.vertices += cp.vertex_normals * 0.03
prt["contact14"] = cp
info["s04"]["contact_point"] = r4(cp.vertices.mean(0)) if len(cp.vertices) else r4(C[14])
# IPR on the distal contact of 14: local slab at the contact (normal = outward normal of 14 at the contact), minimal depth
Qe = PV[-1]; d_, j_ = TKD[14].query(Qe); sd_ = -np.einsum("ij,ij->i", Qe - TM[14].vertices[j_], TM[14].vertex_normals[j_])
mk = (d_ < 3) & (sd_ > 0)
n14 = unit(TM[14].vertex_normals[j_[mk]].mean(0)); cpt = TM[14].vertices[j_[mk]].mean(0)
loc14 = np.linalg.norm(TM[14].vertices - cpt, axis=1) < 3.5
smax = float((TM[14].vertices[loc14] @ n14).max())


def pen_cut(Q, dcut):
    T = TM[14]; d, j = TKD[14].query(Q)
    sd = -np.einsum("ij,ij->i", Q - T.vertices[j], T.vertex_normals[j])
    gone = ((Q @ n14) > smax - dcut) & (np.linalg.norm(Q - cpt, axis=1) < 3.5)
    keep = (d < 3.0) & ~gone
    return float(sd[keep].max()) if keep.any() else -9.0


IPR = next(dc for dc in np.arange(0.05, 0.61, 0.025) if max(pen_cut(Q, dc) for Q in PV) - base <= 0.0)
check("S04 variant A: limited IPR on 14 distal frees the whole path (no tighter than the initial contact)", IPR <= 0.5,
      ipr_depth_mm=round(float(IPR), 3), note="value is geometric for this model only - never a prescription; not shown on screen")
slab = TM[14].copy(); fm = (((TM[14].vertices[TM[14].faces] @ n14) > smax - IPR - 0.02) & (np.linalg.norm(TM[14].vertices[TM[14].faces] - cpt, axis=2) < 3.5)).all(1); slab.update_faces(fm); slab.remove_unreferenced_vertices()
prt["ipr14"] = slab
info["ipr"] = {"normal": r4(n14), "plane_d": round(smax - IPR, 4), "center": r4(cpt), "radius": 3.5, "depth_mm": round(float(IPR), 3)}
# variant B: 14 moved mesially (separate stage) - minimal shift that frees the path, 14 must not touch 13
mes14 = -unit(info["teeth"]["14"]["distal"]); mes14[1] = 0; mes14 = unit(mes14)
V14 = TM[14].vertices.copy()
r13 = pen(V14, 13)
SH = None
for s in np.arange(0.05, 0.41, 0.025):
    TM[14].vertices = V14 + mes14 * s; TKD[14] = cKDTree(TM[14].vertices)
    if max(pen(Q, 14) for Q in PV) - base <= 0.0: SH = float(s); p13 = pen(TM[14].vertices, 13); break
TM[14].vertices = V14; TKD[14] = cKDTree(V14)
check("S04 variant B: 14 moved mesially in a separate stage frees the path and does not touch 13", SH is not None and p13 < 0.0,
      shift_mm=SH, rest_14_13_mm=round(r13, 3), after_14_13_mm=round(p13, 3) if SH else None)
info["pre14"] = {"dir": r4(mes14), "shift_mm": SH}

# ---- attachment 15 (vertical rectangular), shells -------------------------------------------------------------------------
def hull_att(n, frac, dshift, dims, prof=None):
    p, nn = surf_point(n, frac, dshift)
    w, h, t = dims
    cz = [(-0.25, t, t)] if prof is None else prof
    pts = []
    for sx in (-1, 1):
        for sy in (-1, 1):
            for z0, zt_lo, zt_hi in cz:
                top = zt_lo if sy < 0 else zt_hi
                for z in (z0, top):
                    pts.append(trimesh.creation.icosphere(subdivisions=1, radius=0.22).vertices + [sx * (w / 2 - 0.22), sy * (h / 2 - 0.22), z - (0.22 if z > 0 else -0.22)])
    att = trimesh.convex.convex_hull(np.vstack(pts))
    zt = nn; yt = AX[n] - (AX[n] @ zt) * zt; yt = unit(yt); xt = np.cross(yt, zt)
    Tm = np.eye(4); Tm[:3, :3] = np.c_[xt, yt, zt]; Tm[:3, 3] = p; att.apply_transform(Tm)
    return att, p, nn, Tm


att15, pa15, na15, T15 = hull_att(15, 0.45, 0.0, (1.5, 3.0, 0.95))          # 1.5 x 3.0 x 0.95 mm, schematic
prt["attachment_15"] = att15
sh = TM[15].copy(); sh.vertices = sh.vertices + sh.vertex_normals * THICK; prt["shell_15"] = sh
s_ = att15.copy(); s_.vertices = s_.vertices + s_.vertex_normals * THICK; prt["shell_att_15"] = s_
# working faces of the attachment: mesial / distal walls (normal ~ along the arch)
dist15 = unit(info["teeth"]["15"]["distal"])
for side, sgn in (("d", 1), ("m", -1)):
    w_ = att15.copy(); w_.update_faces((att15.face_normals @ dist15) * sgn > 0.55); w_.remove_unreferenced_vertices(); w_.vertices += w_.vertex_normals * 0.02
    prt[f"att15_work_{side}"] = w_
info["att15"] = {"point": r4(pa15), "n": r4(na15), "dims_mm": [1.5, 3.0, 0.95], "kind": "vertical rectangular (schematic)"}

# ---- S02 / S03: horizontal sections, activated pocket (rigid, schematic) -> contacts, lever arms, moment sign ---------------
from matplotlib.path import Path as MPath   # noqa: E402


def loop2d(mesh, org, ax, e1, e2):
    seg = trimesh.intersections.mesh_plane(mesh, ax, org)
    if not len(seg): return None
    a = np.stack([(seg - org) @ e1, (seg - org) @ e2], -1)
    key = lambda p: (round(float(p[0]), 4), round(float(p[1]), 4))
    nb = {}
    for i, (p, q) in enumerate(a): nb.setdefault(key(p), []).append((i, 1)); nb.setdefault(key(q), []).append((i, 0))
    used = np.zeros(len(a), bool); best = None
    for i0 in range(len(a)):
        if used[i0]: continue
        used[i0] = True; L = [a[i0][0], a[i0][1]]
        while True:
            nx = [(j, e) for j, e in nb.get(key(L[-1]), []) if not used[j]]
            if not nx: break
            j, e = nx[0]; used[j] = True; L.append(a[j][e])
        L = np.array(L)
        if best is None or len(L) > len(best): best = L
    # resample uniformly
    d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(best, axis=0), axis=1))]
    s = np.arange(0, d[-1], 0.03)
    return np.c_[np.interp(s, d, best[:, 0]), np.interp(s, d, best[:, 1])]


def cr2(a, b):
    a, b = np.asarray(a), np.asarray(b); return a[..., 0] * b[..., 1] - a[..., 1] * b[..., 0]


def rot2(P, deg):
    a = np.radians(deg); c, s = np.cos(a), np.sin(a); return P @ np.array([[c, s], [-s, c]])


def contacts(polys, alpha):
    """polys: list of 2D loops (crown, attachment) of the actual tooth; pocket = same loops rotated by alpha (rigid).
    Returns interference runs: weighted point, direction of the force on the tooth, magnitude, lever arm, moment."""
    act = [p for p in polys if p is not None]
    pk = [rot2(p, alpha) for p in act]
    inside = lambda Q, polys_: np.any([MPath(p).contains_points(Q) for p in polys_], axis=0)
    B = np.vstack([p[~inside(p, [q for q in act if q is not p])] if len(act) > 1 else p for p in act])
    Bk = np.vstack([p[~inside(p, [q for q in pk if q is not p])] if len(pk) > 1 else p for p in pk])
    out_ = ~inside(B, pk)
    kd = cKDTree(Bk); dd, jj = kd.query(B)
    m = out_ & (dd > 0.004)
    P, Nf, D = B[m], (Bk[jj[m]] - B[m]) / dd[m][:, None], dd[m]
    mom = cr2(P, Nf) * D * 0.03
    runs = []
    if len(P):
        lab = np.zeros(len(P), int) - 1; k = 0
        for i in range(len(P)):
            if lab[i] >= 0: continue
            st = [i]; lab[i] = k
            while st:
                u = st.pop()
                for v in np.where((np.linalg.norm(P - P[u], axis=1) < 0.25) & (lab < 0))[0]: lab[v] = k; st.append(v)
            k += 1
        for r in range(k):
            s = lab == r; w = D[s] * 0.03
            if w.sum() < 1e-4: continue
            p = (P[s] * w[:, None]).sum(0) / w.sum(); f = (Nf[s] * w[:, None]).sum(0); F = np.linalg.norm(f); f /= F
            runs.append({"p": p, "f": f, "W": float(F), "arm": float(abs(cr2(p, f))), "M": float(mom[s].sum()), "depth": float(D[s].max())})
    runs.sort(key=lambda r: -abs(r["M"]))
    Ftot = (Nf * (D * 0.03)[:, None]).sum(0) if len(P) else np.zeros(2)
    return runs, float(mom.sum()), Ftot


ALPHA = -2.0    # pocket rotated 2 deg toward derotation (-deg about +apical axis); schematic, rigid, no clearance
SECT = {}


def section_case(name, n, frac, extra=None, M=None):
    t = DENT[n]; ax = AX[n]
    org = np.array(info["teeth"][str(n)]["crown_c"]) if frac is None else fp(t.axis_point(frac * t.cej_y_mm))
    e1 = BU[n] - (BU[n] @ ax) * ax; e1 = unit(e1); e2 = np.cross(ax, e1)
    mesh = TM[n] if M is None else TM[n].copy().apply_transform(M)
    org_ = org if M is None else xf(org, M)
    if M is not None: e1 = M[:3, :3] @ e1; e2 = M[:3, :3] @ e2
    polys = [loop2d(mesh, org_, ax, e1, e2)]
    if extra is not None: polys.append(loop2d(extra if M is None else extra.copy().apply_transform(M), org_, ax, e1, e2))
    runs, Mz, Ft = contacts(polys, ALPHA)
    to3 = lambda q: org_ + q[0] * e1 + q[1] * e2
    to3v = lambda q: q[0] * e1 + q[1] * e2
    SECT[name] = {"tooth": n, "org": r4(org_), "e1": r4(e1), "e2": r4(e2), "M": round(Mz, 5), "F": r4(to3v(Ft)),
                  "loop": r4(np.array([to3(q) for q in polys[0][::6]])),
                  "loop_att": r4(np.array([to3(q) for q in polys[1][::3]])) if len(polys) > 1 and polys[1] is not None else [],
                  "runs": [{"p": r4(to3(r["p"])), "f": r4(to3v(r["f"])), "W": round(r["W"], 5), "arm": round(r["arm"], 3), "M": round(r["M"], 5),
                            "depth": round(r["depth"], 3)} for r in runs[:4]]}
    return SECT[name]


M0 = rotm(TH0, ax15, c15)
for nm, n in (("inc11", 11), ("can13", 13), ("pm15", 15)):
    section_case(nm, n, 0.45)
section_case("pm15_noatt", 15, 0.45, None, M0)
section_case("pm15_att", 15, 0.45, att15, M0)
Ms = {k: abs(v["M"]) for k, v in SECT.items()}
check("S02: per unit activation the rounded premolar section gives a smaller geometric moment than the incisor (schematic)",
      Ms["pm15"] < Ms["inc11"], moments={k: round(v, 4) for k, v in Ms.items()}, arms={k: [r["arm"] for r in v["runs"][:2]] for k, v in SECT.items()})
check("S03: moment sign of the contacts = derotation direction (-deg about the apical axis) with and without the attachment",
      SECT["pm15_noatt"]["M"] < 0 and SECT["pm15_att"]["M"] < 0, M_noatt=SECT["pm15_noatt"]["M"], M_att=SECT["pm15_att"]["M"])
check("S03: the vertical attachment adds working surface -> larger geometric moment for the same activation (this model only)",
      Ms["pm15_att"] > Ms["pm15_noatt"], ratio=round(Ms["pm15_att"] / max(Ms["pm15_noatt"], 1e-9), 2))
info["sections"] = SECT; info["alpha_deg"] = ALPHA

# ---- buttons 15 (on the tooth at the residual rotation) and 16; power chain -------------------------------------------------
MR = rotm(THR, ax15, c15)


def button_mesh():
    pad = trimesh.creation.cylinder(radius=1.45, height=0.42, sections=40); pad.apply_translation([0, 0, 0.0])      # z -0.21..0.21
    neck = trimesh.creation.cylinder(radius=0.55, height=1.16, sections=32); neck.apply_translation([0, 0, 0.77])   # 0.19..1.35
    head = trimesh.creation.cylinder(radius=1.1, height=0.3, sections=40); head.apply_translation([0, 0, 1.45])     # 1.30..1.60
    rim = trimesh.creation.torus(major_radius=1.0, minor_radius=0.16, major_sections=48, minor_sections=12); rim.apply_translation([0, 0, 1.45])
    dome = trimesh.creation.icosphere(subdivisions=3, radius=1.0); dome.apply_scale([1, 1, 0.22]); dome.apply_translation([0, 0, 1.6])
    return trimesh.util.concatenate([pad, neck, head, rim, dome])


NECK_Z, HEAD_Z, NECK_R, HEAD_R = 0.80, 1.30, 0.55, 1.1
BTN = {}
for n, frac, ds in ((15, 0.5, 1.4), (16, 0.5, -2.3)):
    p, nn = surf_point(n, frac, ds)
    b = place(button_mesh(), p, nn); prt[f"button_{n}"] = b          # 15: in the unrotated tooth frame (film rotates it with 15)
    if n == 15: p, nn = xf(p, MR), MR[:3, :3] @ nn
    BTN[n] = {"surface": p, "n": unit(nn), "neck": p + unit(nn) * NECK_Z}
info["buttons"] = {str(n): {k: r4(v) for k, v in d.items()} for n, d in BTN.items()}
info["buttons"]["dims"] = {"pad_r": 1.45, "neck_r": NECK_R, "neck_z": NECK_Z, "head_r": HEAD_R, "head_z": HEAD_Z, "note": "schematic metal button"}

PA, PB = BTN[15]["neck"], BTN[16]["neck"]
T_ = unit(PB - PA); L_ = float(np.linalg.norm(PB - PA))
Nc = unit(BTN[15]["n"] + BTN[16]["n"]); Nc = unit(Nc - (Nc @ T_) * T_); Sc = np.cross(T_, Nc)
PITCH, HOLE_R, LOBE_R, WAIST, THK = 3.5, 0.62, 1.12, 0.70, 0.62        # closed chain, 3 links (schematic)
NLINK = 3
lam = L_ / (PITCH * (NLINK - 1))
# hole centres: the neck rests against the hole edge on the side away from the other button
sx_h = HOLE_R * lam ** 0.75
off = sx_h - NECK_R
info["chain"] = {"A": r4(PA), "B": r4(PB), "T": r4(T_), "N": r4(Nc), "S": r4(Sc), "L_neck_mm": round(L_, 3), "pitch0": PITCH, "links": NLINK,
                 "hole_r0": HOLE_R, "lobe_r0": LOBE_R, "waist0": WAIST, "thick": THK, "stretch_ratio": round(lam, 3), "hole_offset": round(off, 3),
                 "note": "elastomeric power chain, schematic geometry; no force value derived from the stretch"}
# clearance of the chain body (outer outline sampled) from teeth and gingiva, outside the button zones
uu = np.linspace(-0.3, L_ + 0.3, 140); vv = np.linspace(-LOBE_R, LOBE_R, 9); ww = np.array([-THK / 2, 0, THK / 2])
G = np.array([PA + u * T_ + v * Sc + w * Nc for u in uu for v in vv for w in ww])
far = (np.linalg.norm(np.cross(G - PA, BTN[15]["n"]), axis=1) > 1.7) & (np.linalg.norm(np.cross(G - PB, BTN[16]["n"]), axis=1) > 1.7)
TM15R = TM[15].copy().apply_transform(MR)
kd15 = cKDTree(TM15R.vertices)


def sd_teeth(Q):
    out_ = np.full(len(Q), 9.0)
    for n, T, kd in ((15, TM15R, kd15), (16, TM[16], TKD[16]), (14, TM[14], TKD[14])):
        d, j = kd.query(Q); s = np.einsum("ij,ij->i", Q - T.vertices[j], T.vertex_normals[j]); s = np.where(d < 2.5, s, d)
        out_ = np.minimum(out_, s)
    return out_


sdt = sd_teeth(G[far]); sg = gsigned(G[far], "U")[0]
check("power chain body clears 15 / 16 crowns and the gingiva between the buttons", sdt.min() > 0.05 and sg.min() > 0.0,
      min_to_crown_mm=round(float(sdt.min()), 3), min_to_gingiva_mm=round(float(sg.min()), 3), stretch_ratio=round(lam, 3), L_mm=round(L_, 2))
# chain sits between pad and head of both buttons (no crossing of the head)
check("chain links sit on the button necks between the pad and the head", 0.21 < NECK_Z - THK / 2 and NECK_Z + THK / 2 < HEAD_Z,
      chain_z=[round(NECK_Z - THK / 2, 3), round(NECK_Z + THK / 2, 3)], pad_top=0.21, head_bottom=HEAD_Z)  # noqa
# mechanics: force on 15 at its button toward 16; moment about the 15 axis; reaction on 16
F15 = T_; M15 = float(np.cross(PA - xf(c15, MR), F15) @ ax15)
arm15 = abs(M15) / np.linalg.norm(F15 - (F15 @ ax15) * ax15)
F16 = -T_; M16 = float(np.cross(PB - C[16], F16) @ AX[16]); arm16 = abs(M16) / np.linalg.norm(F16 - (F16 @ AX[16]) * AX[16])
check("power chain on 15: moment about the long axis has the derotation sign (-deg about apical)", M15 < 0,
      M15_per_unit_force=round(M15, 3), arm15_mm=round(arm15, 3), distal_component=round(float(F15 @ dist15), 3))
info["mech"] = {"F15": r4(F15), "M15": round(M15, 4), "arm15": round(arm15, 3), "F16": r4(F16), "M16": round(M16, 4), "arm16": round(arm16, 3),
                "M16_sign": "+deg about 16 apical axis" if M16 > 0 else "-deg about 16 apical axis",
                "note": "per unit force; one chain = force + moment (not a pure couple); STATICS sign only"}
# ---- aligners: full (EP03 cache) and with the gingival-open window for the buttons + chain ----------------------------------
for jaw in ("U", "L"):
    sh_ = trimesh.load(CACHE / f"ep03_aligner_{jaw}.ply", process=False)
    out[f"aligner_{jaw}"] = skin(film(sh_), jaw)
AU = out["aligner_U"]
# obstacles: chain outline + button heads/necks
ring = lambda c, n, r, z: [c + n * z + r * (np.cos(a) * unit(np.cross(n, [0, 1, 0])) + np.sin(a) * np.cross(n, unit(np.cross(n, [0, 1, 0])))) for a in np.linspace(0, 2 * np.pi, 24)]
OB = [G]
for n in (15, 16):
    b = BTN[n]
    for z, r in ((0.0, 1.45), (0.8, 0.55), (1.45, 1.1), (1.65, 0.6)): OB.append(np.array(ring(b["surface"], b["n"], r, z)))
OB = np.vstack(OB)
ylow = float(OB[:, 1].min()) - 0.6
mid = 0.5 * (PA + PB); bud = unit(BU[15] + BU[16]); bud[1] = 0; bud = unit(bud)
v = AU.vertices; s_al = (v - PA) @ T_
near15 = np.linalg.norm(v - c15, axis=1) < np.linalg.norm(v - C[16], axis=1)
buc = np.where(near15, (v - c15) @ BU[15], (v - C[16]) @ BU[16]) > 0.0
inwin = (s_al > -2.0) & (s_al < L_ + 2.0) & buc & (v[:, 1] > ylow)
AW = AU.copy(); AW.update_faces(~inwin[AU.faces].any(1)); AW.remove_unreferenced_vertices()
out["aligner_U_win"] = AW
# installed clearance + removal along -Y (occlusal) without catching the chain / buttons
okd = cKDTree(OB); dmin = float(okd.query(AW.vertices)[0].min())
xz = lambda P: P[:, [0, 2]]
kxz = cKDTree(xz(OB)); hits = 0
for i, nbrs in enumerate(kxz.query_ball_point(xz(AW.vertices), 0.35)):
    if nbrs and (OB[nbrs, 1] < AW.vertices[i, 1] - 0.05).any(): hits += 1
if hits: log("blocked sample", np.round(AW.vertices[[i for i, nb in enumerate(kxz.query_ball_point(xz(AW.vertices), 0.35)) if nb and (OB[nb, 1] < AW.vertices[i, 1] - 0.05).any()][:5]], 2), "s", np.round(((AW.vertices - PA) @ T_)[:0], 2))
check("aligner window: installed aligner clears buttons and chain", dmin > 0.15, min_dist_mm=round(dmin, 3))
check("aligner window: removal / insertion along the occlusal axis never meets the chain or the buttons", hits == 0,
      vertices_blocked=hits, window_y_low=round(ylow, 2), note="window open to the gingival margin between the buttons")
info["window"] = {"s_range": [-2.0, round(L_ + 2.0, 3)], "ylow": round(ylow, 3), "faces_removed": int(inwin[AU.faces].any(1).sum())}

# ---- S09: 12 needs extrusion (display offset 1.0 mm apical), horizontal attachment with the gingival active face ----------
EXT = 1.0
ax12 = AX[12]
att12, pa12, na12, T12 = hull_att(12, 0.45, 0.0, (3.0, 1.4, 0.9), prof=[(-0.25, 0.25, 0.95)])   # thick gingival edge, thin occlusal edge
prt["attachment_12"] = att12
w_ = att12.copy(); w_.update_faces(att12.face_normals @ ax12 > 0.6); w_.remove_unreferenced_vertices(); w_.vertices += w_.vertex_normals * 0.02
prt["att12_work"] = w_
s_ = att12.copy(); s_.vertices = s_.vertices + s_.vertex_normals * THICK; prt["shell_att_12"] = s_
V12 = TM[12].vertices + ax12 * EXT
d_ = {nb: pen(V12, nb) - pen(TM[12].vertices, nb) for nb in (11, 13)}
check("S09: 12 shown 1.0 mm apical (needs extrusion) adds <= 0.15 mm to the contacts with 11 / 13", max(d_.values()) <= 0.15, added={k: round(v, 3) for k, v in d_.items()})
info["ext12"] = {"offset_apical_mm": EXT, "axis": r4(ax12), "attachment": r4(pa12), "n": r4(na12), "work_normal": r4(ax12),
                 "force_dir": r4(-ax12), "note": "aligner presses the gingival-facing active surface -> force toward occlusal (schematic)"}
info["anchors"] = {}


def export(name, meshes):
    sc = trimesh.Scene()
    for k, m in meshes.items(): sc.add_geometry(m, node_name=k, geom_name=k)
    sc.export(OUT / f"{name}.glb"); log(f"{name}.glb", round((OUT / f'{name}.glb').stat().st_size / 1e6, 1), "MB")


export("arch", {k: v for k, v in out.items() if not k.startswith("aligner")})
export("aligner", {k: v for k, v in out.items() if k.startswith("aligner")})
export("parts", prt)
info["checks_pass"] = all(c["pass"] for c in REPORT["checks"])
(OUT / "geometry.json").write_text(json.dumps(info, indent=1))
REPORT["pass"] = info["checks_pass"]
(OUT / "geometry_report.json").write_text(json.dumps(REPORT, indent=1, default=str))
log("done; pass =", REPORT["pass"])
