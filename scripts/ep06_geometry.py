"""EP06 EXTRUSION geometry (ALIGNER SCIENCE 06/10). ILLUSTRATIVE / schematic geometry + exact rigid statics signs, no FEM.

    .venv-ck/bin/python -B scripts/ep06_geometry.py     # -> outputs/ep06/assets/{arch,aligner,parts}.glb + geometry.json

Same film frame and dentition as EP03-EP05 (+Y toward the upper apices, +Z anterior, +X patient left; mm).
* 12 is shown EXT = 1.0 mm apical of its planned position (needs extrusion); the upper aligner (EP03 cache) is the
  planned position, so the pocket of 12 is 1.0 mm occlusal of the tooth (incisal gap). S07: 1.6 mm (off-tracking).
* Three horizontal attachments on 12 (Groody et al. 2023 design names): H = rectangular non-beveled, HIB = bevel on
  the incisal side, HGB = bevel on the gingival side. The article figures were not accessible: bevel side follows the
  design names literally; dimensions are a CK schematic (3.0 x 1.6 x 1.0 mm).
* Sagittal sections of 12 through the attachment: the pocket = the same loops translated 1.0 mm occlusally (rigid, no
  clearance). Interference -> contact patch on the actual tooth, local force direction (-outward normal), weight.
* Root control: whole tooth 12 + SCHEMATIC bone envelope 11-13; CR zone 0.24-0.55 of the embedded root from the
  crest (EP01v3 sources: Tanne 1988, Schmidt 2026); extrusive force along -apical at the attachment -> lever arm d,
  moment sign, crown tipping sense.
* Bootstrap (Wang 2025, Int J Oral Sci, Fig. 10a: labial-lingual elastic traction on an off-tracking lateral incisor):
  attachment removed, labial + palatal buttons on 12, aligner windows open to the gingival margin, elastic ring from
  the labial button over the incisal edge of the aligner to the palatal button. Path clearance, removal check,
  force on 12 (sum of the two strand directions), reaction on the aligner.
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

OUT = ROOT / "outputs" / "ep06" / "assets"; OUT.mkdir(parents=True, exist_ok=True)
CACHE = ROOT / "outputs" / "_cache"
IDX = [*range(11, 18), *range(21, 28), *range(31, 38), *range(41, 48)]
T0 = time.time()
REPORT = {"film": "projects/aligner-science/2026-12-12-ep06-extrusion", "tool": "scripts/ep06_geometry.py",
          "appliances": ["aligner", "attachment", "button", "elastic"], "checks": []}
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


# ---- 12: needs extrusion ------------------------------------------------------------------------------------------
EXT, EXT_OFF = 1.0, 1.25
ax12, bu12 = AX[12], BU[12]
for e in (EXT, EXT_OFF):
    d_ = {nb: pen(TM[12].vertices + ax12 * e, nb) - pen(TM[12].vertices, nb) for nb in (11, 13)}
    check(f"12 shown {e} mm apical adds <= 0.15 mm to the contacts with 11 / 13", max(d_.values()) <= 0.15, added={k: round(v, 3) for k, v in d_.items()})
info["ext12"] = {"offset_apical_mm": EXT, "offtrack_mm": EXT_OFF, "axis": r4(ax12), "direction_of_extrusion": r4(-ax12),
                 "note": "display offsets; extrusion = toward the incisal edge, away from the alveolar bone (-apical)"}

# ---- three horizontal attachments on 12 -----------------------------------------------------------------------------
W_, H_, T_ = 3.0, 1.6, 1.0     # schematic mesiodistal width, occluso-gingival height, thickness (mm)
BEV = 0.62                     # bevel: share of the height over which the top recedes on the bevelled side


def attachment(kind, p, nn):
    """kind: H (no bevel) | HIB (bevel on the incisal side) | HGB (bevel on the gingival side). Local y = apical."""
    rr = 0.2; pts = []
    for sx in (-1, 1):
        for sy in (-1, 1):                                     # sy -1 = incisal edge, +1 = gingival edge
            bev = (kind == "HIB" and sy < 0) or (kind == "HGB" and sy > 0)
            y_base = sy * (H_ / 2 - rr)
            y_top = sy * (H_ / 2 - rr - (BEV * H_ if bev else 0))
            z_top = T_ - rr
            for (yy, zz) in ((y_base, -0.3), (y_top, z_top)) + (((y_base, 0.05),) if bev else ((y_base, z_top),)):
                pts.append(trimesh.creation.icosphere(subdivisions=1, radius=rr).vertices + [sx * (W_ / 2 - rr), yy, zz])
    m = trimesh.convex.convex_hull(np.vstack(pts))
    zt = nn; yt = ax12 - (ax12 @ zt) * zt; yt = unit(yt); xt = np.cross(yt, zt)
    Tm = np.eye(4); Tm[:3, :3] = np.c_[xt, yt, zt]; Tm[:3, 3] = p; m.apply_transform(Tm)
    return m


pa12, na12 = surf_point(12, 0.42)
ATT = {}
for k in ("H", "HIB", "HGB"):
    m = attachment(k, pa12, na12); prt[f"att_{k}"] = m; ATT[k] = m
    w_ = m.copy(); w_.update_faces(m.face_normals @ ax12 > 0.35); w_.remove_unreferenced_vertices(); w_.vertices += w_.vertex_normals * 0.02
    prt[f"work_{k}"] = w_                                     # gingival-facing (apically oriented) working surface
    s_ = m.copy(); s_.vertices = s_.vertices + s_.vertex_normals * THICK; prt[f"pocket_{k}"] = s_
    nf = unit(np.average(m.face_normals[m.face_normals @ ax12 > 0.35], axis=0, weights=m.area_faces[m.face_normals @ ax12 > 0.35]))
    info.setdefault("att", {})[k] = {"work_normal": r4(nf), "work_angle_to_axis_deg": round(float(np.degrees(np.arccos(np.clip(nf @ ax12, -1, 1)))), 1)}
info["att_point"] = r4(pa12); info["att_n"] = r4(na12)
info["att_dims_mm"] = {"w": W_, "h": H_, "t": T_, "bevel_share": BEV, "note": "schematic; design names after Groody 2023; figures not opened"}
check("every design has a gingival-facing (apically oriented) working surface: normal within 45 deg of the tooth axis",
      all(v["work_angle_to_axis_deg"] < 45 for v in info["att"].values()),
      angles={k: v["work_angle_to_axis_deg"] for k, v in info["att"].items()})
sh = TM[12].copy(); sh.vertices = sh.vertices + sh.vertex_normals * THICK; prt["shell_12"] = sh    # planned-position pocket wall

# ---- sagittal sections: actual (apical) vs pocket (planned = 1.0 mm occlusal) -------------------------------------------
mdir = unit(info["teeth"]["12"]["distal"]); mdir = unit(mdir - (mdir @ ax12) * ax12)
e2 = ax12; e1 = unit(bu12 - (bu12 @ e2) * e2); nrm = np.cross(e1, e2)   # section plane: normal = mesiodistal
org = pa12 - (pa12 - C[12]) @ e1 * e1 * 0                               # plane through the attachment point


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


to3 = lambda q: org + q[0] * e1 + q[1] * e2
to3v = lambda q: q[0] * e1 + q[1] * e2
crown = loop2d(TM[12], org, nrm, e1, e2)
MARGIN = float((np.array(info["teeth"]["12"]["cej"]) - org) @ e2) + 0.3   # aligner covers the crown to ~the CEJ / gingival margin
SEC = {"activation_for_contact_mm": 0.15, "org": r4(org), "e1": r4(e1), "e2": r4(e2), "margin_e2": round(MARGIN, 3), "crown": r4([to3(q) for q in crown[::5]])}


ACT = 0.15


def contact(kind):
    polys = [crown] + ([loop2d(ATT[kind], org, nrm, e1, e2)] if kind else [])
    polys = [p for p in polys if p is not None]
    shift = np.array([0.0, -EXT])                                     # pocket = planned position (occlusal), display
    pk = [p + np.array([0.0, -ACT]) for p in polys]                   # contact normals at first contact (ACT, rigid)
    inside = lambda Q, ps: np.any([MPath(p).contains_points(Q) for p in ps], axis=0)
    B, Nn, Tg = [], [], []
    for i, p in enumerate(polys):
        others = [q for j, q in enumerate(polys) if j != i]
        keep = ~inside(p, others) if others else np.ones(len(p), bool)
        B.append(p[keep]); Nn.append(normals2d(p)[keep]); Tg.append(np.full(keep.sum(), i))
    B, Nn, Tg = np.vstack(B), np.vstack(Nn), np.concatenate(Tg)
    Bk = np.vstack([p[~inside(p, [q for q in pk if q is not p])] if len(pk) > 1 else p for p in pk])
    Bk = Bk[Bk[:, 1] < MARGIN]
    cov = B[:, 1] < MARGIN - 0.05                                     # covered by the aligner
    dd, _ = cKDTree(Bk).query(B)
    m = cov & ~inside(B, pk) & (dd > 0.01)
    res = {"kind": kind or "none", "att_loop": r4([to3(q) for q in polys[1][::2]]) if kind else [],
           "pocket_att_loop": r4([to3(q + shift) for q in polys[1][::2]]) if kind else [], "runs": {}}
    for tag, nm in ((0, "crown"), (1, "att")):
        mm = m & (Tg == tag)
        if not mm.any(): continue
        w = dd[mm] * 0.03; f2 = -(Nn[mm] * w[:, None]).sum(0); Fm = float(np.linalg.norm(f2)); f2 /= Fm
        p2 = (B[mm] * w[:, None]).sum(0) / w.sum()
        axial = float((w * (Nn[mm] @ np.array([0, 1.0]))).sum() / w.sum())     # share of the local normal force along -apical (extrusive)
        res["runs"][nm] = {"p": r4(to3(p2)), "f": r4(to3v(f2)), "W": round(float(w.sum()), 4), "axial_share": round(axial, 3),
                           "depth": round(float(dd[mm].max()), 3), "patch": r4([to3(q) for q in B[mm][::2]])}
    return res


SEC["cases"] = {k or "none": contact(k) for k in (None, "H", "HIB", "HGB")}
cs = SEC["cases"]
ru = lambda k, r: cs[k]["runs"].get(r, {})
check("S02: bare crown (rigid pocket, no clearance): contacts only on convex / undercut zones, local force mostly NOT along the axis",
      ru("none", "crown").get("axial_share", 0) < 0.6, axial_share=ru("none", "crown").get("axial_share"), W=ru("none", "crown").get("W"))
check("S02/S03: H and HIB: the pocket loads the flat gingival face, local force close to the axis (extrusive)",
      all(ru(k, "att").get("axial_share", 0) > 0.75 for k in ("H", "HIB")), att_axial={k: ru(k, "att").get("axial_share") for k in ("H", "HIB", "HGB")})
check("S03: HGB: the working face is the bevel - local normal more inclined (extrusive + lingual), still an extrusive component",
      0.2 < ru("HGB", "att").get("axial_share", 0) < ru("H", "att").get("axial_share", 1), HGB=ru("HGB", "att").get("axial_share"),
      note="local contact normal only; the whole-tooth force system depends on plastic geometry, activation, deformation and other contacts")
info["section"] = SEC

# ---- root control: whole 12, schematic bone 11-13, CR zone, lever arm, moment ----------------------------------------
whole = film(CTX["tooth-12"]); prt["root12"] = whole
bparts, binfo = V.biomechanical(CTX, teeth=[11, 12, 13], bone=True, pitch=0.2)
bone = [p["mesh"] for p in bparts if p["label"].startswith("alveolar bone")][0]
prt["bone_ant"] = film(bone)
hv = whole.vertices @ ax12
apex = whole.vertices[np.argmax(hv)]
cej = np.array(info["teeth"]["12"]["cej"])
gm = V._gingival_margin_height(CTX["tooth-12"], CTX["gingiva-upper"], np.array([0, 1.0, 0]))
crest_y = gm + 2.0                                             # biomechanical(): crest 2 mm apical of the margin (SCHEMATIC)
# embedded root along the tooth axis: from the axis point at the crest height to the apex height
axis_org = np.array(info["teeth"]["12"]["cusp"])
s_apex = float((apex - axis_org) @ ax12)
y_crest_film = float(fp(np.array(CTX["tooth-12"].centroid * [1, 0, 1] + [0, crest_y, 0]))[1])
s_crest = (y_crest_film - axis_org[1]) / ax12[1]
Le = s_apex - s_crest
cr = lambda f_: axis_org + ax12 * (s_crest + f_ * Le)
CR0, CR1, CRm = cr(0.24), cr(0.55), cr(0.40)
check("CR zone lies inside the embedded root (between crest and apex)", 0 < s_crest < s_apex and Le > 6, s_crest=round(s_crest, 2), s_apex=round(s_apex, 2), Le=round(Le, 2))
pw = prt["work_H"].vertices.mean(0)                           # centre of the working (gingival) face of H
F = -ax12
r_ = pw - CRm; Mv = np.cross(r_, F); d_arm = float(np.linalg.norm(np.cross(r_, F)))
tip = axis_org; vtip = np.cross(Mv, tip - CRm)
crown_sense = "lingual (palatal)" if vtip @ e1 < 0 else "labial"
check("S05: extrusive force at the labial attachment passes labial of the CR zone -> lever arm > 0 and a tipping moment",
      d_arm > 1.0, d_mm=round(d_arm, 2), crown_tip=crown_sense)
info["root"] = {"apex": r4(apex), "crest_s": round(s_crest, 3), "apex_s": round(s_apex, 3), "axis_org": r4(axis_org),
                "cr0": r4(CR0), "cr1": r4(CR1), "crm": r4(CRm), "p_force": r4(pw), "F": r4(F), "M": r4(Mv), "d_mm": round(d_arm, 3),
                "crown_tip": crown_sense, "moment_axis": r4(unit(Mv)),
                "note": "CR = zone 0.24-0.55 of the embedded root from the crest (Tanne 1988; Schmidt 2026); crest SCHEMATIC; sign only"}

# ---- neighbours: retention attachments (optional, schematic) + anchorage reactions ------------------------------------
for n in (11, 13):
    p, nn = surf_point(n, 0.45)
    t_ = trimesh.creation.box(extents=[2.6, 1.3, 0.8]); t_ = t_.subdivide(); t_.vertices[:, 2] += 0.2
    zt = nn; yt = unit(AX[n] - (AX[n] @ zt) * zt); xt = np.cross(yt, zt)
    Tm = np.eye(4); Tm[:3, :3] = np.c_[xt, yt, zt]; Tm[:3, 3] = p; t_.apply_transform(Tm); prt[f"ret_{n}"] = t_
info["anchor"] = {"active": 12, "anchors": [13, 11, 21, 22, 23], "note": "reaction of the aligner on the anchor teeth: intrusive tendency (schematic); distribution not computed"}

# ---- bootstrap: labial + palatal buttons on 12, aligner windows, elastic over the incisal edge ---------------------------
def button_mesh():
    pad = trimesh.creation.cylinder(radius=1.35, height=0.42, sections=40)
    neck = trimesh.creation.cylinder(radius=0.5, height=1.1, sections=32); neck.apply_translation([0, 0, 0.75])
    head = trimesh.creation.cylinder(radius=1.0, height=0.3, sections=40); head.apply_translation([0, 0, 1.4])
    rim = trimesh.creation.torus(major_radius=0.9, minor_radius=0.15, major_sections=48, minor_sections=12); rim.apply_translation([0, 0, 1.4])
    dome = trimesh.creation.icosphere(subdivisions=3, radius=0.9); dome.apply_scale([1, 1, 0.22]); dome.apply_translation([0, 0, 1.55])
    return trimesh.util.concatenate([pad, neck, head, rim, dome])


NECK_Z = 0.78
BT = {}
for side, frac, sgn in (("L", 0.45, 1), ("P", 0.55, -1)):
    p, nn = surf_point(12, frac, 0.0, buccal=bu12 * sgn)
    prt[f"button_{side}"] = place(button_mesh(), p, nn)
    BT[side] = {"surface": p, "n": unit(nn), "neck": p + unit(nn) * NECK_Z}
info["buttons"] = {k: {kk: r4(vv) for kk, vv in v.items()} for k, v in BT.items()}
info["buttons"]["dims"] = {"pad_r": 1.35, "neck_r": 0.5, "neck_z": NECK_Z, "head_r": 1.0, "head_z": 1.4, "note": "schematic metal button; in the tooth frame (film adds the 12 offset)"}

# elastic path in the sagittal plane through the buttons (tooth at the off-tracking position, aligner at the plan)
RT = 0.36                                     # tube radius of the stretched ring (schematic)
bo = 0.5 * (BT["L"]["neck"] + BT["P"]["neck"])
pl_n = mdir
q1 = unit(bu12 - (bu12 @ pl_n) * pl_n); q2 = np.cross(pl_n, q1)      # q2 ~ apical within the plane
if q2 @ ax12 < 0: q2 = -q2
loopT = loop2d(TM[12], bo, pl_n, q1, q2)
nT = normals2d(loopT)
RO = THICK + RT + 0.25
off = loopT + nT * RO
nL = np.array([(BT["L"]["neck"] - bo) @ q1, (BT["L"]["neck"] - bo) @ q2])
nP = np.array([(BT["P"]["neck"] - bo) @ q1, (BT["P"]["neck"] - bo) @ q2])
# the buttons sit on the tooth EXT apical of the plan: in plane coordinates the necks are +EXT along q2
nL_a = nL + np.array([0, EXT * (ax12 @ q2)]); nP_a = nP + np.array([0, EXT * (ax12 @ q2)])
lab = off[:, 0] > 0
iL = np.where(lab & (off[:, 1] < nL_a[1] - 1.2))[0]; iP = np.where(~lab & (off[:, 1] < nP_a[1] - 1.2))[0]
iL0 = iL[np.argmax(off[iL, 1])]; iP0 = iP[np.argmax(off[iP, 1])]
# walk from iL0 over the incisal edge (min q2) to iP0
N_ = len(off)
def walk(a, b, step):
    k = [a]
    while k[-1] != b: k.append((k[-1] + step) % N_)
    return k
w1, w2 = walk(iL0, iP0, 1), walk(iL0, iP0, -1)
seg = w1 if off[w1, 1].min() < off[w2, 1].min() else w2
seg = seg[::3] if len(seg) > 30 else seg
path2 = np.vstack([nL_a, off[seg], nP_a])
PATH = np.array([bo + a * q1 + b * q2 for a, b in path2])
SPR = 0.55                                                           # half spacing of the two strands (mesiodistal)
# clearance: strands vs aligner (planned tooth surface + THICK), vs the actual tooth (12 shifted), neighbours
dense = []
for i in range(len(PATH) - 1):
    for u in np.linspace(0, 1, 12, endpoint=False): dense.append(PATH[i] * (1 - u) + PATH[i + 1] * u)
dense = np.array(dense)
strands = np.vstack([dense + pl_n * SPR, dense - pl_n * SPR])
far = (np.linalg.norm(strands - BT["L"]["neck"] - ax12 * EXT, axis=1) > 1.6) & (np.linalg.norm(strands - BT["P"]["neck"] - ax12 * EXT, axis=1) > 1.6)
d_al, j_al = TKD[12].query(strands[far])
sd_al = np.einsum("ij,ij->i", strands[far] - TM[12].vertices[j_al], TM[12].vertex_normals[j_al]) - THICK - RT
act = TM[12].vertices + ax12 * EXT; kda = cKDTree(act); d_ac, j_ac = kda.query(strands)
sd_ac = np.einsum("ij,ij->i", strands - act[j_ac], TM[12].vertex_normals[j_ac]) - RT
nbmin = min(float(np.min(np.where(TKD[n].query(strands)[0] < 3, np.einsum("ij,ij->i", strands - TM[n].vertices[TKD[n].query(strands)[1]], TM[n].vertex_normals[TKD[n].query(strands)[1]]), 9))) for n in (11, 13)) - RT
check("bootstrap elastic: strands clear the aligner outer surface (planned 12 + thickness) away from the buttons", sd_al.min() > 0.0,
      min_mm=round(float(sd_al.min()), 3))
check("bootstrap elastic: strands never pass through the actual 12 crown or the neighbours 11 / 13", sd_ac.min() > 0.0 and nbmin > 0.0,
      min_to_12_mm=round(float(sd_ac.min()), 3), min_to_neighbours_mm=round(nbmin, 3))
dL = unit(PATH[1] - PATH[0]); dP = unit(PATH[-2] - PATH[-1])
Fb = dL + dP
check("bootstrap: the resultant elastic force on 12 is extrusive (occlusal along the tooth axis)", Fb @ -ax12 > 0.8,
      extrusive=round(float(Fb @ -ax12), 3), labio_lingual=round(float(Fb @ e1), 3), mesio_distal=round(float(Fb @ mdir), 3))
pc = 0.5 * (BT["L"]["neck"] + BT["P"]["neck"]) + ax12 * EXT
MB = np.cross(BT["L"]["neck"] + ax12 * EXT - CRm - ax12 * 0, dL) + np.cross(BT["P"]["neck"] + ax12 * EXT - CRm, dP)
inc = PATH[np.argmin(path2[:, 1])]
info["elastic"] = {"path": r4(PATH), "spread": SPR, "r_tube": RT, "r_lumen0": 1.5, "r_tube0": 0.5, "plane_n": r4(pl_n),
                   "dirL": r4(dL), "dirP": r4(dP), "F": r4(Fb), "F_extrusive": round(float(Fb @ -ax12), 3), "F_labial": round(float(Fb @ e1), 3),
                   "M_about_crm": r4(MB), "incisal_wrap": r4(inc), "reaction_on_aligner": r4(-Fb),
                   "note": "per unit strand tension; directions only, no grams; button necks in the tooth frame (film adds the 12 offset)"}
# aligner: full (EP03 cache, planned position) + bootstrap windows open to the gingival margin over both buttons
for jaw in ("U", "L"):
    out[f"aligner_{jaw}"] = skin(film(trimesh.load(CACHE / f"ep03_aligner_{jaw}.ply", process=False)), jaw)
AU = out["aligner_U"]; v = AU.vertices
cut = np.zeros(len(v), bool)
for s, k in (("L", 1), ("P", -1)):
    b = BT[s]["surface"] + ax12 * EXT
    side = ((v - C[12]) @ bu12) * k > 0
    md = np.abs((v - b) @ mdir) < 2.1
    hy = (v - b) @ ax12 > -2.0                                          # from 2 mm incisal of the button to the margin
    near = np.linalg.norm(v - C[12], axis=1) < 9
    cut |= side & md & hy & near
AW = AU.copy(); AW.update_faces(~cut[AU.faces].any(1)); AW.remove_unreferenced_vertices(); out["aligner_U_win"] = AW
# removal of the aligner along the occlusal axis (-Y) with the buttons in place (elastic removed first)
OB = []
for s in ("L", "P"):
    b = BT[s]; n_ = b["n"]; a_ = unit(np.cross(n_, [0, 1, 0])); b_ = np.cross(n_, a_)
    for z, r in ((0.0, 1.35), (0.75, 0.5), (1.4, 1.0), (1.6, 0.55)):
        for an in np.linspace(0, 2 * np.pi, 24): OB.append(b["surface"] + ax12 * EXT + n_ * z + r * (np.cos(an) * a_ + np.sin(an) * b_))
OB = np.array(OB)
dmin = float(cKDTree(OB).query(AW.vertices)[0].min())
xz = lambda P: P[:, [0, 2]]
hits = sum(1 for i, nb in enumerate(cKDTree(xz(OB)).query_ball_point(xz(AW.vertices), 0.3)) if nb and (OB[nb, 1] < AW.vertices[i, 1] - 0.05).any())
check("aligner windows: installed aligner clears both buttons", dmin > 0.15, min_dist_mm=round(dmin, 3))
check("aligner windows: removal along the occlusal axis never meets the buttons (elastic removed first)", hits == 0, vertices_blocked=hits)
info["window"] = {"faces_removed": int(cut[AU.faces].any(1).sum())}

# ---- lower anterior (S10 open loop): intrusion arrows along the lower incisor axes (directions only) ------------------
info["lower"] = {str(n): {"cusp": info["teeth"][str(n)]["cusp"], "apical": info["teeth"][str(n)]["apical"]} for n in (31, 32, 41, 42)}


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
