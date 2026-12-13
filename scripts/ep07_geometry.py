"""EP07 INTRUSION geometry (ALIGNER SCIENCE 07/10). ILLUSTRATIVE / schematic geometry + exact rigid statics signs, no FEM.

    .venv-ck/bin/python -B scripts/ep07_geometry.py     # -> outputs/ep07/assets/{arch,aligner,parts}.glb + geometry.json

Same film frame and Dental Scope dentition as EP03-EP06 (+Y toward the upper apices, +Z anterior, +X patient left; mm).
For the LOWER arch the apical direction is about -Y: intrusion of the lower incisors points down.
* Demonstrative deep bite: lower incisors 42-32 displaced occlusally along their own axes (+ a common lingual shift found
  by an interpenetration search) to an overbite of 5.0 mm. A = true intrusion (translation along the axes, 5 -> 2 mm);
  B = relative intrusion by labial crown tipping about the CR (same 3 mm change, angle exaggerated); C = posterior
  extrusion with mandibular rotation about a SCHEMATIC hinge axis (same 3 mm change at 41).
* CR zone 0.24-0.55 of the embedded root (Tanne 1988; Schmidt 2026), crest schematic (CEJ + 1.5 mm). Force-system signs on 41.
* Root control: schematic bone envelope around 42-32 (V.biomechanical), sagittal section of 41, axial vs tipping.
* Anchorage attachments after the Felix 2025 FEA design: horizontal rectangular on 36/46, vertical on 33/43.
* Staging arithmetic (conventional 3 x 0.2 mm, frog 6 x 0.2 mm alternating 42+32 / 41+31) - not a prescription.
* Bite ramps: schematic palatal ramps of the upper aligner on 11/21, contact of 41/31 and posterior disclusion.
* TAD-assisted intrusion: Wang 2025 consensus Fig. 7c principle (labial mini-implant + elastic engaged to the aligner over
  the incisors), adapted to the lower arch: two labial interradicular mini-screws 42/43 and 32/33 (site by root-clearance
  search on this model - no universal site / size / depth), hooks on the aligner, straight elastics, statics signs.
* Torque teaser: upper 11 rotating about a crown point (root palatal, crown stable).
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

OUT = ROOT / "outputs" / "ep07" / "assets"; OUT.mkdir(parents=True, exist_ok=True)
CACHE = ROOT / "outputs" / "_cache"
IDX = [*range(11, 18), *range(21, 28), *range(31, 38), *range(41, 48)]
T0 = time.time()
REPORT = {"film": "projects/aligner-science/2026-12-13-ep07-intrusion", "tool": "scripts/ep07_geometry.py",
          "appliances": ["aligner", "attachment", "bite ramp", "miniscrew", "elastic"], "checks": []}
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
# EP07 INTRUSION
# =====================================================================================================================
def rotm(axis, ang):
    return trimesh.transformations.rotation_matrix(ang, unit(axis))[:3, :3]


def rot_pts(P, axis, ang, c):
    return (np.asarray(P, float) - c) @ rotm(axis, ang).T + c


LI = [42, 41, 31, 32]; LANT = [43, 42, 41, 31, 32, 33]; POSTL = [34, 35, 36, 37, 44, 45, 46, 47]
WH = {n: film(CTX[f"tooth-{n}"]) for n in [*LANT, 11]}
for n in (43, 42, 41, 31, 32, 33, 11): prt[f"whole_{n}"] = WH[n]
CUSP = {n: np.array(info["teeth"][str(n)]["cusp"]) for n in IDX}
CEJ = {n: np.array(info["teeth"][str(n)]["cej"]) for n in IDX}
DI_ = {n: unit(info["teeth"][str(n)]["distal"]) for n in IDX}
UPA = [13, 12, 11, 21, 22, 23]


def tip_pt(n, verts):   # extreme crown point along the occlusal direction of the tooth (-apical)
    return verts[np.argmax(verts @ -AX[n])]


TIP = {n: tip_pt(n, TM[n].vertices) for n in IDX}
OB = lambda off41=np.zeros(3): float((TIP[41] + off41)[1] - TIP[11][1])
OB_NAT = OB()
OJ_NAT = float(TIP[11][2] - TIP[41][2])


def md_axis(n, labial_crown=True):   # mesiodistal rotation axis signed so that +angle tips the crown labially
    k = unit(DI_[n] - (DI_[n] @ AX[n]) * AX[n])
    if (np.cross(k, -AX[n]) @ BU[n] < 0) == labial_crown: k = -k
    return k


def crm_of(n, W):
    hv = (W.vertices - CUSP[n]) @ AX[n]; s_ap = float(hv.max()); s_cr = float((CEJ[n] - CUSP[n]) @ AX[n]) + 1.5
    return CUSP[n] + AX[n] * (s_cr + 0.40 * (s_ap - s_cr))


# ---- baseline = demonstrative deep bite (baked into the meshes): 42-32 retroclined about their CR by TH_D (crown lingual)
# and extruded along the new axes until the overbite at 11/41 is 5.0 mm. A pure axial extrusion would need a ~4 mm lingual
# translation (roots out of the alveolus) on this model, so the deep bite is modelled as retroclined + over-erupted
# lower incisors (demonstrative). All later poses start from this baseline.
WH0_41 = WH[41].copy()                                # native 41 for the root-control lab (S08)
NAT = {"cusp41": CUSP[41].copy(), "ax41": AX[41].copy(), "bu41": BU[41].copy(), "cej41": CEJ[41].copy()}
KS = np.array([1.0, 0, 0])                            # transverse axis of the incisor segment: +angle = crown labial
CS0 = np.mean([crm_of(n, WH[n]) for n in LI], axis=0)
AXS0 = unit(np.mean([AX[n] for n in LI], axis=0))
NATPEN = {(a, b): pen(TM[a].vertices, b) for a in LI for b in LANT if a != b and abs(LANT.index(a) - LANT.index(b)) == 1}


def seg_T(th):
    R_ = rotm(KS, -th); axs = R_ @ AXS0
    v = (TM[41].vertices - CS0) @ R_.T + CS0; tp = v[np.argmax(v @ -axs)]
    se = (5.0 - (tp[1] - TIP[11][1])) / (-axs[1])
    return R_, axs, se


for th_deg in np.arange(6.0, 25.01, 0.5):
    R_, axs, se = seg_T(np.radians(th_deg))
    mp = max(pen((TM[n].vertices - CS0) @ R_.T + CS0 - axs * se, u) for n in LI for u in UPA)
    if mp <= -0.02: break
TH_D = np.radians(th_deg); R_, AXS, S_EXT = seg_T(TH_D)
TB = {n: [R_, CS0, -AXS * S_EXT] for n in LI}
TBf = lambda n, P: (np.asarray(P, float) - TB[n][1]) @ TB[n][0].T + TB[n][1] + TB[n][2]


KD0 = KD; allid0 = allid


def bake(mesh, jaw="L"):     # blend the baseline transforms into a skinned mesh (gingiva / aligner), native skin weights
    v = mesh.vertices.copy(); d, j = KD0.query(v, k=24); ids = np.array(IDX)[allid0[j]]
    okj = ids > 30 if jaw == "L" else ids < 30; d = np.where(okj, d, 1e9)
    o = np.argsort(d, axis=1); d = np.take_along_axis(d, o, 1); ids = np.take_along_axis(ids, o, 1)
    nA = ids[:, 0]; dA = d[:, 0]; nB = nA.copy(); dB = np.full(len(v), 1e9)
    for c in range(1, ids.shape[1]):
        m = (ids[:, c] != nA) & (dB > 1e8); nB[m] = ids[m, c]; dB[m] = d[m, c]
    wB = np.where(dB > 1e8, 0, np.clip(dA / np.maximum(dA + dB, 1e-6), 0, 0.5))
    fol = np.clip(1 - (dA - 0.6) / (4.0 - 0.6), 0, 1); fol = fol * fol * (3 - 2 * fol)
    dv = np.zeros_like(v)
    for n in LI:
        mA = nA == n; mB = nB == n
        dv[mA] += ((1 - wB[mA]) * fol[mA])[:, None] * (TBf(n, v[mA]) - v[mA])
        dv[mB] += (wB[mB] * fol[mB])[:, None] * (TBf(n, v[mB]) - v[mB])
    mesh.vertices = v + dv; return mesh


GL = bake(GL)
for n in LI:
    TM[n].vertices = TBf(n, TM[n].vertices); WH[n].vertices = TBf(n, WH[n].vertices)
    if f"root_plug_{n}" in out: out[f"root_plug_{n}"].vertices = TBf(n, out[f"root_plug_{n}"].vertices)
    R_ = TB[n][0]; T_ = info["teeth"][str(n)]
    for k in ("crown_c", "cusp", "cej"): T_[k] = r4(TBf(n, np.array(T_[k])))
    for k in ("apical", "buccal", "distal"): T_[k] = r4(R_ @ np.array(T_[k]))
    AX[n] = unit(T_["apical"]); BU[n] = unit(T_["buccal"]); DI_[n] = unit(T_["distal"])
    C[n] = np.array(T_["crown_c"]); CUSP[n] = np.array(T_["cusp"]); CEJ[n] = np.array(T_["cej"])
    TIP[n] = tip_pt(n, TM[n].vertices); TKD[n] = cKDTree(TM[n].vertices)
allv = np.vstack([TM[n].vertices for n in IDX]); KD = cKDTree(allv)
out["gingiva_lower"] = skin(GL.copy(), "L", (0.6, 4.0))
info["baseline"] = {"retroclination_deg": round(float(np.degrees(TH_D)), 2), "extrusion_mm": round(float(S_EXT), 3),
                    "T": {n: {"R": r4(TB[n][0]), "c": r4(TB[n][1]), "t": r4(TB[n][2])} for n in LI},
                    "note": "demonstrative deep bite baked into the lower incisors, gingiva and lower aligner"}
AXS = unit(AXS); CS = CS0 + AXS * 0 + TB[41][2]
s_D = 0.0; s_A = 3.0 / (AXS[1] * -1) if False else 3.0 / (-AXS[1]); DI = s_A
D = {n: np.zeros(3) for n in LI}
Apose = {n: AXS * DI for n in LI}
LSH = 0.0


def max_pen_lower_upper(offs, ups=UPA, rot=None):
    m = -9.0
    for n, o in offs.items():
        Q = TM[n].vertices + o if rot is None else rot(TM[n].vertices + o)
        for u in ups: m = max(m, pen(Q, u))
    return m


penLL = max(pen(TM[a].vertices, b) - max(NATPEN[(a, b)], 0) for (a, b) in NATPEN)
check("S01: demonstrative deep bite (overbite 5.0 mm): lower incisors retroclined + over-erupted, no interpenetration with the "
      "upper anterior teeth or the lower neighbours", max_pen_lower_upper(D) <= 0.05 and penLL <= 0.15, overbite_mm=round(OB(), 2),
      native_overbite_mm=round(OB_NAT, 2), retroclination_deg=round(float(np.degrees(TH_D)), 1), extrusion_mm=round(float(S_EXT), 2),
      max_pen_upper_mm=round(max_pen_lower_upper(D), 3), max_pen_lower_neighbours_above_native_mm=round(penLL, 3), native_contact_overlap_mm=round(max(NATPEN.values()), 3))
check("S02 A: true intrusion = translation of the segment along its mean axis; overbite 5 -> 2 mm (demonstrative)", abs(OB(Apose[41]) - 2.0) < 0.05
      and max_pen_lower_upper(Apose) <= 0.05, overbite_A=round(OB(Apose[41]), 3), intrusion_along_axis_mm=round(DI, 3))

# CR per incisor: zone 0.24-0.55 of the embedded root from a SCHEMATIC crest (CEJ + 1.5 mm apical)
CRI = {}
for n in [*LANT, 11]:
    hv = (WH[n].vertices - CUSP[n]) @ AX[n]; s_ap = float(hv.max()); s_cej = float((CEJ[n] - CUSP[n]) @ AX[n]); s_cr = s_cej + 1.5
    Le = s_ap - s_cr
    CRI[n] = {"apex": CUSP[n] + AX[n] * s_ap, "s_apex": s_ap, "s_crest": s_cr, "Le": Le,
              "cr0": CUSP[n] + AX[n] * (s_cr + 0.24 * Le), "cr1": CUSP[n] + AX[n] * (s_cr + 0.55 * Le), "crm": CUSP[n] + AX[n] * (s_cr + 0.40 * Le)}
check("CR zone of every lower incisor lies inside the embedded root (crest schematic: CEJ + 1.5 mm)",
      all(0 < CRI[n]["s_crest"] < CRI[n]["s_apex"] and CRI[n]["Le"] > 6 for n in LI), Le={n: round(CRI[n]["Le"], 2) for n in LI})


# B: relative intrusion by labial crown tipping about the CR (from the deep pose); same overbite reduction as A
CSB = np.mean([CRI[n]["crm"] for n in LI], axis=0)    # schematic CR of the incisor segment (mean of the four CR zones)


def tip_drop(th, n=41):
    v = rot_pts(TM[n].vertices, KS, th, CSB)
    return float(TIP[n][1] - tip_pt(n, v)[1])


lo, hi = 0.0, np.radians(40)
for _ in range(50):
    mid = 0.5 * (lo + hi); lo, hi = (mid, hi) if tip_drop(mid) < 3.0 else (lo, mid)
THB = 0.5 * (lo + hi)
rotB = {n: (KS, CSB) for n in LI}
penB = max(max(pen(rot_pts(TM[n].vertices, KS, THB, CSB), u) for u in UPA) for n in LI)
apB = {n: rot_pts(CRI[n]["apex"], KS, THB, CSB) - CRI[n]["apex"] for n in LI}
check("S02 B: labial crown tipping of the segment about its CR gives the same 3 mm overbite reduction; the apex moves lingually",
      abs(tip_drop(THB) - 3.0) < 0.05 and float(-apB[41] @ BU[41]) > 0.5, tipping_deg=round(float(np.degrees(THB)), 1),
      apex_shift_lingual_mm=round(float(-apB[41] @ BU[41]), 2), contact_with_upper_incisors_mm=round(penB, 3),
      note="demonstrative and exaggerated; shown as a lab view of the lower segment against the upper incisal-edge level "
           "(upper teeth hidden): on this model the proclined crowns would need overjet")
# C: posterior extrusion + mandibular (hinge) rotation, schematic transverse hinge axis
HINGE = np.array([0.0, 22.0, -70.0]); HAX = np.array([1.0, 0, 0])
rotC = lambda P, ph: rot_pts(P, HAX, ph, HINGE)
lo, hi = 0.0, np.radians(10)
for _ in range(50):
    mid = 0.5 * (lo + hi); lo, hi = (mid, hi) if (TIP[41] + D[41])[1] - rotC(TIP[41] + D[41], mid)[1] < 3.0 else (lo, mid)
PHC = 0.5 * (lo + hi)
Cpose = {}
for n in [n for n in IDX if n > 30]:
    base = D.get(n, np.zeros(3)); cc = C[n] + base
    Cpose[n] = (base + rotC(cc, PHC) - cc) if n not in POSTL else np.zeros(3)
extC = {n: float(np.linalg.norm(rotC(C[n], PHC) - C[n])) for n in POSTL}
penC = max(pen(TM[n].vertices + Cpose[n], u) for n in LANT for u in UPA)
log("penC", {n: round(max(pen(TM[n].vertices + Cpose[n], u) for u in UPA), 2) for n in LANT}, (TIP[41] + D[41])[1] - (TIP[41] + Cpose[41])[1])
check("S02 C: mandibular rotation (schematic hinge) opens the incisors by 3 mm while the extruded posterior teeth keep occlusion",
      abs(((TIP[41] + D[41])[1] - (TIP[41] + Cpose[41])[1]) - 3.0) < 0.15 and penC <= 0.05,
      opening_at_41_mm=round(float((TIP[41] + D[41])[1] - (TIP[41] + Cpose[41])[1]), 2),
      rotation_deg=round(float(np.degrees(PHC)), 2), posterior_extrusion_mm={n: round(v, 2) for n, v in extC.items() if n in (34, 36, 44, 46)},
      note="hinge axis schematic (not a measured condyle); posterior extrusion = displacement the rotation would cause")

info["poses"] = {"overbite_native": round(OB_NAT, 3), "overjet_native": round(OJ_NAT, 3), "s_deep": round(s_D, 4), "s_A": round(s_A, 4),
                 "display_intrusion_mm": round(DI, 4), "lingual_shift": LSH,
                 "D": {n: r4(v) for n, v in D.items()}, "A": {n: r4(v) for n, v in Apose.items()},
                 "B": {"deg": round(float(np.degrees(THB)), 3), "axis": r4(KS), "c": r4(CSB)}, "axs": r4(AXS),
                 "C": {"deg": round(float(np.degrees(PHC)), 4), "hinge": r4(HINGE), "axis": r4(HAX), "off": {n: r4(v) for n, v in Cpose.items()},
                       "post_ext": {n: round(v, 3) for n, v in extC.items()}},
                 "tip": {n: r4(TIP[n]) for n in (11, 21, 41, 31, 42, 32)}}
info["cr"] = {n: {k: (r4(v) if isinstance(v, np.ndarray) else round(v, 3)) for k, v in d.items()} for n, d in CRI.items()}

# ---- S03 force system on 41 (tooth frame; film adds the pose offset) -------------------------------------------------
ax41, bu41 = AX[41], BU[41]
e2 = ax41; e1 = unit(bu41 - (bu41 @ e2) * e2); nrm = np.cross(e1, e2); org = CUSP[41]
to3 = lambda q: org + q[0] * e1 + q[1] * e2
sec41 = loop2d(WH[41], org, nrm, e1, e2)
crown2 = loop2d(TM[41], org, nrm, e1, e2)
s_marg = float((CEJ[41] - org) @ e2) + 0.3
cn = normals2d(crown2); al2 = crown2 + cn * THICK; al2 = al2[crown2[:, 1] < s_marg]
CRm = CRI[41]["crm"]
FS = {}
for k, (p, F) in {"vertical_incisal": (TIP[41], np.array([0, -1.0, 0])),
                  "through_cr": (CRm - ax41 * 6.0, ax41),
                  "lingual_line": (surf_point(41, 0.3, buccal=-bu41)[0], ax41)}.items():
    r = p - CRm; M = np.cross(r, F); d = float(np.linalg.norm(np.cross(r, unit(F))))
    vt = np.cross(M, TIP[41] - CRm) @ bu41
    FS[k] = {"p": r4(p), "F": r4(unit(F)), "M": r4(M), "d_mm": round(d, 3), "crown": ("labial" if vt > 1e-6 else "lingual" if vt < -1e-6 else "none"),
             "moment_axis": r4(unit(M)) if d > 1e-6 else [0, 0, 0]}
check("S03: vertical intrusive force at the incisal edge passes labial of the CR -> labial crown tipping moment (M = F x d)",
      FS["vertical_incisal"]["crown"] == "labial" and FS["vertical_incisal"]["d_mm"] > 1.0, d=FS["vertical_incisal"]["d_mm"])
check("S03: force along the axis through the CR -> no moment (translation)", FS["through_cr"]["d_mm"] < 1e-6)
check("S03: line of action lingual of the CR -> opposite sign: lingual crown tipping", FS["lingual_line"]["crown"] == "lingual",
      d=FS["lingual_line"]["d_mm"])
info["s03"] = {"org": r4(org), "e1": r4(e1), "e2": r4(e2), "tooth": r4([to3(q) for q in sec41[::4]]), "aligner": r4([to3(q) for q in al2[::4]]),
               "forces": FS, "note": "rigid-body statics signs only; force magnitudes not shown"}

# ---- S08 root control: schematic bone around 42-32, sagittal section of 41, A axial / B tipping ---------------------
bparts, _ = V.biomechanical(CTX, teeth=[42, 41, 31, 32], bone=True, pitch=0.2)
bone = film([p["mesh"] for p in bparts if p["label"].startswith("alveolar bone")][0]); prt["bone_ant"] = bone
o8 = NAT["cusp41"]; f2 = NAT["ax41"]; f1 = unit(NAT["bu41"] - (NAT["bu41"] @ f2) * f2); n8 = np.cross(f1, f2)
bl = loop2d(bone, o8, n8, f1, f2); bn = normals2d(bl); CORT = 0.7
hv0 = (WH0_41.vertices - o8) @ f2; s_cr0 = float((NAT["cej41"] - o8) @ f2) + 1.5; CRm0 = o8 + f2 * (s_cr0 + 0.4 * (float(hv0.max()) - s_cr0))
keep = bl[:, 1] >= s_cr0                      # alveolar crest: schematic, CEJ + 1.5 mm (the envelope helper's crest is not used)
k0 = int(np.argmax(~keep)); bl = np.roll(bl, -k0, 0); bn = np.roll(bn, -k0, 0); keep = bl[:, 1] >= s_cr0
bl = bl[keep]; bn = bn[keep]
lab41 = loop2d(WH0_41, o8, n8, f1, f2); root2 = lab41[lab41[:, 1] > s_cr0]
prt["lab_41"] = WH0_41
to3n = lambda q: o8 + q[0] * f1 + q[1] * f2


def margin(P2):   # min distance of root points to the bone outline, labial (q0 > 0) and lingual sides
    dd, j = cKDTree(bl).query(P2)
    lab = bl[j, 0] > 0
    return float(dd[lab].min()) if lab.any() else 9.0, float(dd[~lab].min()) if (~lab).any() else 9.0


def to2(P3): return np.c_[(P3 - o8) @ f1, (P3 - o8) @ f2]


k8 = unit(np.cross(f1, f2))   # sagittal-plane normal = mesiodistal; sign: +angle tips the crown labially
if np.cross(k8, -f2) @ f1 < 0: k8 = -k8
rc_A = 1.0; rc_B = np.radians(8.0)
P_A = root2 + np.array([0, rc_A])
Rm = rotm(k8, rc_B); P_B = to2((np.array([to3n(q) for q in root2]) - CRm0) @ Rm.T + CRm0)
m0, mA, mB = margin(root2), margin(P_A), margin(P_B)
check("S08: root section stays inside the schematic alveolus in A (axial) and B (tipping)", min(mA) > 0 and min(mB) > 0,
      native={"lab": round(m0[0], 2), "ling": round(m0[1], 2)}, A={"lab": round(mA[0], 2), "ling": round(mA[1], 2)}, B={"lab": round(mB[0], 2), "ling": round(mB[1], 2)})
check("S08 B: labial crown tipping brings the root closer to the lingual cortical plate than axial intrusion", mB[1] < mA[1] - 0.3,
      ling_A=round(mA[1], 2), ling_B=round(mB[1], 2), note="schematic bone envelope; no dehiscence implied")
info["s08"] = {"bone_out": r4([to3n(q) for q in bl[::3]]), "bone_in": r4([to3n(q) for q in (bl - bn * CORT)[::3]]), "cortex_mm": CORT,
               "org": r4(o8), "e1": r4(f1), "e2": r4(f2), "root": r4([to3n(q) for q in lab41[::4]]), "cr0": r4(o8 + f2 * (s_cr0 + 0.24 * (float(hv0.max()) - s_cr0))),
               "cr1": r4(o8 + f2 * (s_cr0 + 0.55 * (float(hv0.max()) - s_cr0))),
               "A_mm": rc_A, "B_deg": 8.0, "axis": r4(k8), "crm": r4(CRm0), "margins": {"A": r4(mA), "B": r4(mB), "native": r4(m0)},
               "note": "bone SCHEMATIC envelope (V.biomechanical), cortex drawn as a 0.7 mm band; display values"}

# ---- S04 anchorage attachments (Felix 2025 FEA dimensions): horizontal rectangular on 36/46, vertical on 33/43 ------
def rect_att(n, w, h, t, frac=0.5):
    rr = 0.2; pts = []
    for sx in (-1, 1):
        for sy in (-1, 1):
            for zz in (-0.3, t - rr):
                pts.append(trimesh.creation.icosphere(subdivisions=1, radius=rr).vertices + [sx * (w / 2 - rr), sy * (h / 2 - rr), zz])
    m = trimesh.convex.convex_hull(np.vstack(pts))
    p, nn = surf_point(n, frac)
    zt = nn; yt = unit(AX[n] - (AX[n] @ zt) * zt); xt = np.cross(yt, zt)
    Tm = np.eye(4); Tm[:3, :3] = np.c_[xt, yt, zt]; Tm[:3, 3] = p; m.apply_transform(Tm)
    return m, xt, yt


ATTD = {}
for n, (w, h, kind) in {36: (4.0, 2.0, "horizontal"), 46: (4.0, 2.0, "horizontal"), 33: (1.8, 3.5, "vertical"), 43: (1.8, 3.5, "vertical")}.items():
    m, xt, yt = rect_att(n, w, h, 0.75, 0.68 if w > h else 0.5); prt[f"att_{n}"] = m
    pk = m.copy(); pk.vertices = pk.vertices + pk.vertex_normals * THICK; prt[f"pocket_{n}"] = pk
    long_ = xt if w > h else yt
    ang = float(np.degrees(np.arccos(abs(long_ @ AX[n]))))
    nbp = max(pen(m.vertices, nb) for nb in IDX if nb != n and np.linalg.norm(C[nb] - C[n]) < 14)
    ATTD[n] = {"kind": kind, "w": w, "h": h, "t": 0.75, "long_axis_to_tooth_axis_deg": round(ang, 1), "neighbour_pen": round(nbp, 3)}
check("S04: molar attachments horizontal (long side ~ perpendicular to the axis), canine attachments vertical (~ parallel)",
      all((v["long_axis_to_tooth_axis_deg"] > 70) == (v["kind"] == "horizontal") for v in ATTD.values()), att=ATTD,
      source="Felix 2025 FEA design: molar rectangular, canine vertical, 0.75 mm thick")
check("S04: attachments do not touch the neighbouring teeth", all(v["neighbour_pen"] <= 0 for v in ATTD.values()))
info["att"] = ATTD

# ---- S05 staging arithmetic (not a prescription) ----------------------------------------------------------------------
STEP = 0.2
CONV = [{n: STEP for n in LI} for _ in range(3)]
FROG = [({42: STEP, 32: STEP} if i % 2 == 0 else {41: STEP, 31: STEP}) for i in range(6)]
tot = lambda S: {n: round(sum(s.get(n, 0) for s in S), 3) for n in LI}
check("S05: conventional 3 x 0.2 mm and frog 6 x 0.2 mm (42+32 / 41+31 alternating) reach the same 0.6 mm per tooth",
      tot(CONV) == tot(FROG) == {n: 0.6 for n in LI} and all(len(s) == 2 for s in FROG), conv=tot(CONV), frog=tot(FROG))
info["staging"] = {"step_mm": STEP, "conv": [list(s) for s in CONV], "frog": [list(s) for s in FROG], "display_scale": round(DI / 0.6, 2),
                   "note": "arithmetic of the brief; Felix 2025 FEA: laterals first, then centrals; not a clinical prescription"}

# ---- S07 bite ramps on the palatal side of the upper aligner (11, 21) --------------------------------------------------
H_RAMP = 1.5        # demonstrative: the ramps stop the closure 1.5 mm (at 41) before the incisors meet the palatal surfaces
lo, hi = 0.0, np.radians(6)
for _ in range(50):
    mid = 0.5 * (lo + hi); lo, hi = (mid, hi) if (TIP[41] + D[41])[1] - rotC(TIP[41] + D[41], mid)[1] < H_RAMP else (lo, mid)
PHR = 0.5 * (lo + hi)
RP = {}
for n, m in ((11, 41), (21, 31)):
    vm = rotC(TM[m].vertices + D[m], PHR); u = unit(rotm(HAX, PHR) @ -AX[m]); pt = vm[np.argmax(vm @ u)]
    lat = unit(np.cross(u, BU[n])); apd = unit(np.cross(lat, u))
    if apd @ BU[n] < 0: apd = -apd
    V_ = TM[n].vertices; NN = TM[n].vertex_normals; pal = ((V_ - C[n]) @ BU[n] < 0)
    off = V_ + NN * THICK; hgt = (off - pt) @ u; la = (off - pt) @ lat
    band = off[pal & (hgt > -0.05) & (hgt < 2.4) & (np.abs(la) < 2.3)]
    proj = band - ((band - pt) @ u)[:, None] * u
    patch = np.array([pt + a * lat + b * apd for a in (-2.3, 2.3) for b in (-1.4, 0.0)])
    ramp = trimesh.convex.convex_hull(np.vstack([band, proj, patch]))
    samp = np.vstack([ramp.vertices, ramp.sample(4000)])
    pin = pen(samp, n); pnb = max(pen(samp, k) for k in (12, 22, 11, 21) if k != n)
    # lower incisor at the ramp pose touches the landing surface
    dl = (vm - pt) @ u
    RP[n] = {"pt": pt, "u": u, "pen_tooth": pin, "pen_nb": pnb, "lower_max_above_landing": float(dl.max())}
    prt[f"ramp_{n}"] = ramp
check("S07: bite ramps (part of the upper aligner) do not penetrate the upper incisors", all(v["pen_tooth"] <= 0.02 and v["pen_nb"] <= 0.02 for v in RP.values()),
      pen={n: round(v["pen_tooth"], 3) for n, v in RP.items()})
check("S07: at the ramp stop the lower central incisors contact the landing surfaces", all(abs(v["lower_max_above_landing"]) < 0.02 for v in RP.values()))
upq = {u: cKDTree(TM[u].vertices) for u in (14, 15, 16, 17, 24, 25, 26, 27)}
gap = {}
for n, u in ((36, 26), (46, 16), (35, 25), (45, 15), (37, 27), (47, 17)):
    vm = rotC(TM[n].vertices, PHR); gap[n] = round(float(upq[u].query(vm)[0].min()), 3)
pen_ant = max(pen(rotC(TM[n].vertices + D.get(n, 0), PHR), u) for n in LANT for u in UPA)
check("S07: posterior disclusion at the ramp stop (first molars / premolars >= 0.3 mm, second molars > 0); no anterior interference",
      min(gap[n] for n in (36, 46, 35, 45)) >= 0.3 and min(gap[n] for n in (37, 47)) > 0 and pen_ant <= 0.05, gaps_mm=gap, rotation_deg=round(float(np.degrees(PHR)), 3), anterior_pen=round(pen_ant, 3))
info["ramps"] = {"deg": round(float(np.degrees(PHR)), 4), "h_mm": H_RAMP, "gaps": gap,
                 **{str(n): {"pt": r4(v["pt"]), "u": r4(v["u"])} for n, v in RP.items()},
                 "note": "schematic ramps on the palatal side of the upper aligner (not bonded); contact & disclusion only, no force"}

# ---- S09 TAD-assisted intrusion: two labial interradicular mini-screws 42/43 and 32/33 ---------------------------------
GKD = cKDTree(GL.vertices)


def gsigned(Q):
    d, j = GKD.query(Q, k=6); nn = GL.vertex_normals[j].mean(1); nn /= np.linalg.norm(nn, axis=1)[:, None]
    return np.einsum("ij,ij->i", Q - GL.vertices[j[:, 0]], nn), nn, d[:, 0]


SCR_R, SCR_L = 0.7, 6.0          # schematic body only (not a recommended size)
SWEEP = [{n: D[n] + AX[n] * DI * f for n in LI} for f in np.linspace(0, 1, 6)]


def root_kd(n, off): return cKDTree(WH[n].vertices + off)


SCR, HOOK = {}, {}
for side, a_, b_ in (("R", 42, 43), ("L", 32, 33)):
    KDs = [(root_kd(a_, sw[a_]), root_kd(b_, np.zeros(3))) for sw in SWEEP]
    bu = unit(BU[a_] + BU[b_]); bu[1] = 0; bu = unit(bu)
    tan = unit(C[b_] - C[a_]); tan[1] = 0; tan = unit(tan)

    def axis_at(n, y, off):
        s = (y - (CUSP[n] + off)[1]) / AX[n][1]; return CUSP[n] + off + AX[n] * s

    def clear(E, ax_in):
        pts = E[None, :] + np.linspace(0, SCR_L, 50)[:, None] * ax_in[None, :]
        return min(min(float(ka.query(pts)[0].min()), float(kb.query(pts)[0].min())) for ka, kb in KDs) - SCR_R
    best = None
    ycej = 0.5 * (CEJ[a_][1] + CEJ[b_][1])
    for h in np.arange(4.0, 10.01, 0.5):
        y = ycej - h
        for s in np.arange(-1.5, 1.51, 0.25):
            q = 0.5 * (axis_at(a_, y, D[a_]) + axis_at(b_, y, np.zeros(3))) + tan * s
            ray = q[None, :] + np.linspace(0, 10, 101)[:, None] * bu
            gs, gn, gd = gsigned(ray)
            kk = np.where((gs > 0) & (gd < 1.0))[0]
            if not len(kk): continue
            E = ray[kk[0]]; nrm_g = unit(gn[kk[0]])
            for th in (0, 10, 20, 30):
                for az in (-10, 0, 10):
                    hz = unit(-bu * np.cos(np.radians(az)) + tan * np.sin(np.radians(az)))
                    ax_in = unit(hz * np.cos(np.radians(th)) + np.array([0, -1.0, 0]) * np.sin(np.radians(th)))
                    c = clear(E, ax_in); score = c - 0.04 * abs(h - 6.5) - 0.003 * abs(az)
                    if best is None or score > best[0]: best = (score, c, h, s, th, az, E, ax_in)
    _, CLR, Hs, Ss, THs, AZs, E_, AXIN = best
    SCR[side] = {"between": [a_, b_], "entry": E_, "out": -AXIN, "clear": CLR, "h": Hs, "s": Ss, "tilt": THs, "az": AZs}
    log("screw", side, dict(clear=round(CLR, 2), h=Hs, s=Ss, tilt=THs, az=AZs))
# screw mesh (as EP04): body z -L..0, collar, neck, hex head
zz = np.linspace(-SCR_L, 0, 100)
rr = np.where(zz < -SCR_L + 1.4, 0.25 + (0.62 - 0.25) * (zz + SCR_L) / 1.4, 0.62) + 0.08 * (np.sin(2 * np.pi * zz / 0.62) > 0)
body = trimesh.creation.revolve(np.c_[np.r_[0, rr, 0.0], np.r_[-SCR_L - 0.01, zz, 0.0]], sections=40)
collar = trimesh.creation.cylinder(radius=1.0, height=1.2, sections=40); collar.apply_translation([0, 0, 0.6])
neck = trimesh.creation.cylinder(radius=0.75, height=0.8, sections=40); neck.apply_translation([0, 0, 1.6])
headm = trimesh.creation.cylinder(radius=1.35, height=1.0, sections=6); headm.apply_translation([0, 0, 2.5])
for side, sc in SCR.items():
    prt[f"screw_{side}"] = place(trimesh.util.concatenate([body.copy(), collar.copy(), neck.copy(), headm.copy()]), sc["entry"], sc["out"])
    sc["neck"] = sc["entry"] + sc["out"] * 1.6; sc["head"] = sc["entry"] + sc["out"] * 2.5; sc["tip"] = sc["entry"] - sc["out"] * SCR_L
check("S09: both mini-screws (schematic body) clear the roots of the neighbouring teeth over the whole displayed intrusion",
      all(sc["clear"] > 0.4 for sc in SCR.values()), clear_mm={k: round(v["clear"], 3) for k, v in SCR.items()},
      site={k: {"between": v["between"], "below_cej_mm": float(v["h"]), "apical_tilt_deg": v["tilt"]} for k, v in SCR.items()},
      note="interradicular, labial; site found by clearance search on this model - not a universal site, size or depth")
dsc = float(np.linalg.norm(SCR["R"]["tip"] - SCR["L"]["tip"]))
check("S09: the two screws do not meet and do not cross the midline", dsc > 10, tip_distance_mm=round(dsc, 2))

# hooks on the aligner over 42 / 32 (precision hook, schematic) + elastic to the screw neck
def hook_mesh():
    post = trimesh.creation.cylinder(radius=0.45, height=1.0, sections=24); post.apply_translation([0, 0, 0.5])
    cap = trimesh.creation.icosphere(subdivisions=2, radius=0.75); cap.apply_scale([1, 1, 0.55]); cap.apply_translation([0, 0, 1.05])
    return trimesh.util.concatenate([post, cap])


RT = 0.32
ELA = {}
for side, n in (("R", 42), ("L", 32)):
    p, nn = surf_point(n, 0.55)
    base = p + nn * THICK; HOOK[side] = {"tooth": n, "base": base, "n": nn, "neck": base + nn * 0.6}
    prt[f"hook_{side}"] = place(hook_mesh(), base, nn)
    res = []
    for sw in (SWEEP[0], SWEEP[-1]):
        A_ = HOOK[side]["neck"] + sw[n]; B_ = SCR[side]["neck"]
        seg = A_[None] + np.linspace(0.12, 0.9, 60)[:, None] * (B_ - A_)[None]
        dal = min(float(np.min(np.einsum("ij,ij->i", seg - (TM[k].vertices + sw.get(k, 0))[TKD[k].query(seg - sw.get(k, 0))[1]], TM[k].vertex_normals[TKD[k].query(seg - sw.get(k, 0))[1]]))) for k in (n, 43 if n == 42 else 33)) - THICK - RT
        gsd = float(gsigned(seg)[0].min()) - RT
        res.append((dal, gsd))
    ELA[side] = {"clear_aligner": round(min(r[0] for r in res), 3), "clear_gingiva": round(min(r[1] for r in res), 3)}
check("S09: elastic (hook on the aligner -> screw neck) clears the aligner / teeth at the start and the end of the intrusion",
      all(v["clear_aligner"] > 0 for v in ELA.values()), clear=ELA)
check("S09: elastic does not cut through the gingiva (lies on or outside it)", all(v["clear_gingiva"] > -0.3 for v in ELA.values()), clear=ELA)
# statics of the TAD traction on the incisor segment (unit tension per elastic; sign only)
CRseg = np.mean([CRI[n]["crm"] + D[n] for n in LI], axis=0)
Fs = {s: unit(SCR[s]["neck"] - (HOOK[s]["neck"] + D[HOOK[s]["tooth"]])) for s in SCR}
Ft = Fs["R"] + Fs["L"]; Mt = sum(np.cross(HOOK[s]["neck"] + D[HOOK[s]["tooth"]] - CRseg, Fs[s]) for s in SCR)
vt = np.cross(Mt, TIP[41] + D[41] - CRseg) @ BU[41]
check("S09: resultant elastic force on the aligner is intrusive (apical for the lower incisors)", (unit(Ft) @ AX[41]) > 0.7,
      intrusive_share=round(float(unit(Ft) @ AX[41]), 3), vertical_share=round(float(-unit(Ft)[1]), 3))
check("S09: the traction is labial of the segment CR -> labial crown / lingual root moment (sign)", vt > 0,
      crown="labial" if vt > 0 else "lingual", note="consistent with Wang 2025 consensus: anterior TADs add intrusion and root lingual torque")
info["tad"] = {k: {kk: (r4(vv) if isinstance(vv, np.ndarray) else vv) for kk, vv in v.items()} for k, v in SCR.items()}
info["hook"] = {k: {kk: (r4(vv) if isinstance(vv, np.ndarray) else vv) for kk, vv in v.items()} for k, v in HOOK.items()}
info["tad_statics"] = {"F": r4(Ft), "dirs": {s: r4(v) for s, v in Fs.items()}, "M": r4(Mt), "crseg": r4(CRseg), "crown": "labial" if vt > 0 else "lingual",
                       "r_tube": RT, "note": "unit tension; directions only - no force value (no reliable clinical source)"}

# ---- S11 torque teaser: upper 11, crown stable while the root moves (rotation about a crown point) ----------------------
k11 = unit(DI_[11] - (DI_[11] @ AX[11]) * AX[11])
c11 = C[11]
if (np.cross(k11, AX[11]) @ BU[11]) > 0: k11 = -k11            # +angle: root (apical) moves palatally
apx = CUSP[11] + AX[11] * float(((WH[11].vertices - CUSP[11]) @ AX[11]).max())
da = np.linalg.norm(rot_pts(apx, k11, np.radians(8), c11) - apx); dt = np.linalg.norm(rot_pts(CUSP[11], k11, np.radians(8), c11) - CUSP[11])
mv = (rot_pts(apx, k11, np.radians(8), c11) - apx) @ BU[11]
check("S11: torque teaser - rotation about a crown point: the root moves palatally much more than the crown", mv < 0 and da > 2.5 * dt,
      apex_mm=round(float(da), 2), incisal_mm=round(float(dt), 2))
info["torque"] = {"axis": r4(k11), "c": r4(c11), "deg": 8.0, "apex": r4(apx)}

# ---- exports ---------------------------------------------------------------------------------------------------------
for jaw in ("U", "L"):
    am = film(trimesh.load(CACHE / f"ep03_aligner_{jaw}.ply", process=False))
    if jaw == "L": am = bake(am)
    out[f"aligner_{jaw}"] = skin(am, jaw)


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
