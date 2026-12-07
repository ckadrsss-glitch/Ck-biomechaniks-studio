"""EP04 ANCHORAGE geometry (ALIGNER SCIENCE 04/10). ILLUSTRATIVE / schematic geometry, no FEM.

    .venv-ck/bin/python -B scripts/ep04_geometry.py     # -> outputs/ep04/assets/{arch,aligner,parts}.glb + geometry.json

Same film frame and dentition as EP03 (+Y toward the upper apices, +Z anterior, +X patient left; mm; right buccal = -X).
Designs (docs/evidence.md):
* Class II: precision-cut hook on the upper aligner at 13 -> button on 46 through a lower-aligner cut-out (Wang 2025,
  Fig. 5a; Farret 2023).
* Class III: precision-cut hook on the lower aligner at 43 -> button on 16 through an upper-aligner cut-out (Farret 2023:
  same mechanics with the arches inverted).
* Skeletal (Guo 2024 FEM designs, schematic): buccal mini-screw 1.4 x 8 mm between 15 and 16, placed by a search that
  maximises the clearance to the 15/16 roots. Direct: elastic ring screw -> precision-cut hook at 13. Indirect: rigid
  connector screw -> button on 14 (aligner cut-out at 14).
* S09: 13 rotated about its long axis (display), rectangular attachment, thin crown shell (schematic aligner).
Precision-cut hook = schematic moulded hook of the aligner (post + lip), not a manufacturer's design.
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

OUT = ROOT / "outputs" / "ep04" / "assets"; OUT.mkdir(parents=True, exist_ok=True)
CACHE = ROOT / "outputs" / "_cache"; CACHE.mkdir(parents=True, exist_ok=True)
IDX = [*range(11, 18), *range(21, 28), *range(31, 38), *range(41, 48)]
T0 = time.time()
REPORT = {"film": "projects/aligner-science/2026-12-07-ep04-anchorage", "tool": "scripts/ep04_geometry.py",
          "appliances": ["aligner", "elastics", "miniscrew"], "checks": []}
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


# ---- anchors -----------------------------------------------------------------------------------------------------------
# kind, surface (z = 0), axis n, ring centre height range [z_lo, z_hi] (filled once r_tube is known), post radius, zone
ANC = {}


def button(n):
    p, nn = surf_point(n, 0.42)
    base_c = trimesh.creation.cylinder(radius=1.05, height=2.0, sections=40)
    head = trimesh.creation.cylinder(radius=1.55, height=0.4, sections=40); head.apply_translation([0, 0, 1.0])
    rim = trimesh.creation.torus(major_radius=1.42, minor_radius=0.2, major_sections=48, minor_sections=12); rim.apply_translation([0, 0, 1.0])
    b = trimesh.util.concatenate([base_c, head, rim]); b.apply_translation([0, 0, 0.8])
    prt[f"button_{n}"] = place(b, p, nn)
    ANC[f"b{n}"] = {"kind": "button", "tooth": n, "surface": p, "n": nn, "post": 1.05, "top": 1.6, "floor": 0.0, "hook_h": 1.05, "zone": 2.3,
                    "jaw": "U" if n < 30 else "L"}


def pc_hook(n, toward):
    """Precision-cut hook of the aligner at the cervical-distal third of the canine (schematic moulded hook)."""
    p, nn = surf_point(n, 0.74, 1.3)
    pa = p + nn * THICK                                              # aligner outer surface
    post = trimesh.creation.cylinder(radius=0.42, height=1.15, sections=28); post.apply_translation([0, 0, 0.575 - 0.15])
    lip = trimesh.creation.cylinder(radius=0.62, height=0.24, sections=28); lip.apply_translation([0, 0, 0.88])
    tw = toward - (toward @ nn) * nn; tw = unit(tw)                  # lip leans away from the pull (retains the ring)
    Tm = trimesh.geometry.align_vectors([0, 0, 1], nn); loc_tw = Tm[:3, :3].T @ tw
    lip.apply_translation([-0.2 * loc_tw[0], -0.2 * loc_tw[1], 0])
    h = trimesh.util.concatenate([post, lip])
    prt[f"pc_{n}"] = place(h, pa, nn)
    ANC[f"pc{n}"] = {"kind": "pc", "tooth": n, "surface": pa, "enamel": p, "n": nn, "post": 0.42, "top": 0.76, "floor": 0.0, "hook_h": 0.45, "zone": 1.6,
                     "jaw": "U" if n < 30 else "L"}


button(46); button(16); button(14)
pc_hook(13, unit(np.array(ANC["b46"]["surface"]) - C[13]))
pc_hook(43, unit(np.array(ANC["b16"]["surface"]) - C[43]))
CUT_R = 2.3
info["cutout_radius_mm"] = CUT_R

# ---- mini-screw: buccal, between 15 and 16, search for the largest root clearance ------------------------------------------
SCR_R, SCR_L = 0.7, 8.0                                              # 1.4 x 8 mm (Guo 2024 design), schematic
RKD = {n: cKDTree(TM[n].vertices) for n in (14, 15, 16, 17)}
tan = unit(C[16] - C[15]); tan[1] = 0; tan = unit(tan)                # distal along the arch at the site
bu = unit(fv(DENT[15].frame()["buccal"]) + fv(DENT[16].frame()["buccal"])); bu[1] = 0; bu = unit(bu)


def root_clear(E, ax_in):
    pts = E[None, :] + np.linspace(0, SCR_L, 60)[:, None] * ax_in[None, :]
    return min(float(RKD[n].query(pts)[0].min()) for n in (15, 16)) - SCR_R


best = None
mid15_16 = 0.5 * (C[15] + C[16])
for h in np.arange(4.0, 9.01, 0.5):                                  # height of the entry above the CEJ level (mm)
    for s in np.arange(-2.0, 2.01, 0.25):                            # mesio-distal offset from the 15/16 midpoint
      for az in (-15, -7.5, 0, 7.5, 15):                             # small mesio-distal angulation of the axis
        for th in (20, 30, 40, 50, 60):                              # apical tilt of the axis from the horizontal
            y = 0.5 * (info["teeth"]["15"]["cej"][1] + info["teeth"]["16"]["cej"][1]) + h
            q = mid15_16 + tan * s; q[1] = y
            # entry = gingiva surface on the buccal ray from q
            ray = q[None, :] + np.linspace(0, 12, 121)[:, None] * (-np.array([1.0, 0, 0]) if bu[0] < 0 else np.array([1.0, 0, 0]))
            gs, gn, gd = gsigned(ray, "U")
            k = np.where((gs > 0) & (gd < 1.0))[0]
            if not len(k): continue
            E = ray[k[0]]; nrm = unit(gn[k[0]])
            hz = unit(-nrm * np.cos(np.radians(az)) + tan * np.sin(np.radians(az)))
            ax_in = unit(hz * np.cos(np.radians(th)) + np.array([0, 1.0, 0]) * np.sin(np.radians(th)))
            c = root_clear(E, ax_in)
            score = c - 0.05 * abs(h - 6.0) - 0.004 * abs(az)
            if best is None or score > best[0]: best = (score, c, h, s, th, E, nrm, ax_in, az)
_, CLR, Hs, Ss, THs, E_SCR, N_GUM, AX_IN, AZs = best
N_SCR = -AX_IN                                                       # outward axis (bone -> head)
log("screw site", dict(clear=round(CLR, 2), h=Hs, s=Ss, tilt=THs, az=AZs))
check("mini-screw (1.4 x 8 mm, schematic) between 15 and 16 does not touch the roots", CLR > 0.5,
      min_body_to_root_surface_mm=round(CLR, 3), entry_above_cej_mm=float(Hs), axis_tilt_apical_deg=THs, design="Guo 2024 FEM: buccal 15/16")
# screw mesh in local z (out of the bone = +z): body z -8..0 (threads as lathe rings), collar 0..1.2, neck 1.2..2.0, head 2.0..3.0
zz = np.linspace(-SCR_L, 0, 120)
rr = np.where(zz < -SCR_L + 1.6, 0.25 + (0.62 - 0.25) * (zz + SCR_L) / 1.6, 0.62) + 0.08 * (np.sin(2 * np.pi * zz / 0.62) > 0)
prof = np.c_[np.r_[0, rr, 0.0], np.r_[-SCR_L - 0.01, zz, 0.0]]
body = trimesh.creation.revolve(prof, sections=40)
collar = trimesh.creation.cone(radius=1.05, height=1.4, sections=40); collar.apply_transform(trimesh.transformations.rotation_matrix(np.pi, [1, 0, 0])); collar.apply_translation([0, 0, 1.2])
collar = trimesh.creation.cylinder(radius=1.0, height=1.2, sections=40); collar.apply_translation([0, 0, 0.6])
neck = trimesh.creation.cylinder(radius=0.75, height=0.8, sections=40); neck.apply_translation([0, 0, 1.6])
head = trimesh.creation.cylinder(radius=1.35, height=1.0, sections=6); head.apply_translation([0, 0, 2.5])
slot = trimesh.creation.cylinder(radius=1.42, height=0.12, sections=6); slot.apply_translation([0, 0, 3.0])
screw = trimesh.util.concatenate([body, collar, neck, head])
prt["screw"] = place(screw, E_SCR, N_SCR)
ANC["screw"] = {"kind": "screw", "tooth": None, "surface": E_SCR, "n": N_SCR, "post": 0.75, "top": 2.0, "floor": 1.2, "hook_h": 1.6, "zone": 2.4, "jaw": "U"}
info["screw"] = {"entry": r4(E_SCR), "axis_out": r4(N_SCR), "len_mm": SCR_L, "d_mm": 2 * SCR_R, "head": r4(E_SCR + N_SCR * 2.5),
                 "neck": r4(E_SCR + N_SCR * 1.6), "tip": r4(E_SCR - N_SCR * SCR_L), "root_clear_mm": round(CLR, 3), "note": "schematic 1.4 x 8 mm; Guo 2024 design"}

# ---- latex rings ---------------------------------------------------------------------------------------------------------
R_LUM, R_TUBE0 = 6.35 / 2, 0.38


def ring_between(ka, kb, name, gum=None):
    a_, b_ = ANC[ka], ANC[kb]
    HA = a_["surface"] + a_["n"] * a_["hook_h"]; HB = b_["surface"] + b_["n"] * b_["hook_h"]
    L = float(np.linalg.norm(HB - HA))
    perim0 = 2 * np.pi * (R_LUM + R_TUBE0)
    r = R_TUBE0 * np.sqrt(min(1.0, perim0 / (2 * L + np.pi * (a_["post"] + b_["post"] + 0.6))))
    wr = {k: ANC[k]["post"] + r + 0.03 for k in (ka, kb)}
    need = THICK + r + 0.12
    P = np.linspace(0, 1, 90)[:, None] * (HB - HA) + HA
    sv = np.linspace(0, 1, len(P))
    near = lambda Q: (np.linalg.norm(Q - HA, axis=1) < a_["zone"]) | (np.linalg.norm(Q - HB, axis=1) < b_["zone"])

    def push(P, nd):
        s, nn = signed(P[1:-1]); m = ~near(P[1:-1])
        P[1:-1] += (nn * np.clip(nd - s, 0, None)[:, None]) * m[:, None]
        if gum:
            gs, gn, _ = gsigned(P[1:-1], gum); P[1:-1] += (gn * np.clip(r + 0.15 - gs, 0, None)[:, None]) * m[:, None]
    ctr = np.mean([C[n] for n in IDX if (n < 30) == (a_["jaw"] == "U")], axis=0)
    ob = 0.5 * (HA + HB) - ctr; ob[1] = 0; ob = unit(ob)
    far0 = ~near(P)
    lo, hi = 0.0, 8.0
    for _ in range(25):
        h = 0.5 * (lo + hi); Q = P + np.sin(np.pi * sv)[:, None] ** 0.6 * h * ob
        if signed(Q[far0])[0].min() > need + 0.9: hi = h
        else: lo = h
    P = P + np.sin(np.pi * sv)[:, None] ** 0.6 * hi * ob
    for _ in range(200):
        push(P, need + 0.9); P[1:-1] = 0.85 * P[1:-1] + 0.075 * (P[:-2] + P[2:])
    for _ in range(20): push(P, need + 0.9)
    dl = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; dl0, dl1 = dl, dl[-1] - dl
    for an, rng in ((a_, range(0, 14)), (b_, range(len(P) - 14, len(P)))):   # in the anchor zones: ring in the anchor plane
        H = an["surface"] + an["n"] * an["hook_h"]
        for k in rng:
            if np.linalg.norm(P[k] - H) < an["zone"]:
                w = np.exp(-min(dl0[k], dl1[k]) / 1.2); h = (P[k] - an["surface"]) @ an["n"]; P[k] -= w * (h - an["hook_h"]) * an["n"]
    T = np.gradient(P, axis=0); T /= np.linalg.norm(T, axis=1)[:, None]
    for an, rng in ((a_, range(0, 6)), (b_, range(len(P) - 6, len(P)))):
        for k in rng: T[k] -= (T[k] @ an["n"]) * an["n"]; T[k] /= np.linalg.norm(T[k])
    _, NO = signed(P); NO[0], NO[-1] = a_["n"], b_["n"]
    NO -= np.einsum("ij,ij->i", NO, T)[:, None] * T; NO /= np.linalg.norm(NO, axis=1)[:, None]
    S = np.cross(T, NO); S /= np.linalg.norm(S, axis=1)[:, None]
    for k in range(1, len(S)):
        if S[k] @ S[k - 1] < 0: S[k] = -S[k]
    HW = 0.62 + (wr[ka] - 0.62) * np.exp(-dl0 / 3.0) + (wr[kb] - 0.62) * np.exp(-dl1 / 3.0)
    HW = np.minimum(HW, np.maximum(wr[ka], wr[kb]))

    def band(n=24):
        A_ = P + HW[:, None] * S; B_ = P - HW[:, None] * S
        def wrap(c, s, t_out, rw):
            th = np.linspace(0, np.pi, n)[1:-1]
            return c + rw * (np.cos(th)[:, None] * s + np.sin(th)[:, None] * t_out)
        return np.vstack([A_, wrap(P[-1], S[-1], T[-1], HW[-1]), B_[::-1], wrap(P[0], -S[0], -T[0], HW[0])])
    ring = band()
    for _ in range(30):
        for an in (a_, b_):
            H = an["surface"] + an["n"] * an["hook_h"]; m = np.linalg.norm(ring - H, axis=1) < an["zone"]
            if an["kind"] != "screw":    # rests on the enamel (button) or on the aligner (precision cut), never in it
                sd, nn_ = signed(ring[m]); base = r + 0.08 if an["kind"] == "button" else THICK + r + 0.03
                ring[m] += nn_ * np.clip(base - sd, 0, None)[:, None]
            h = (ring[m] - an["surface"]) @ an["n"]
            ring[m] -= np.clip(h - (an["top"] - r - 0.03), 0, None)[:, None] * an["n"]
            ring[m] += np.clip(an["floor"] + r + 0.02 - h, 0, None)[:, None] * an["n"]
            v = ring[m] - an["surface"]; ax = v @ an["n"]; rv = v - np.outer(ax, an["n"]); rr_ = np.linalg.norm(rv, axis=1)
            ring[m] += rv / np.maximum(rr_, 1e-6)[:, None] * np.clip(an["post"] + r + 0.02 - rr_, 0, None)[:, None]
    far = ~near(ring)
    sg = signed(ring)[0]
    inz = [signed(ring[np.linalg.norm(ring - (an["surface"] + an["n"] * an["hook_h"]), axis=1) < an["zone"]])[0] - r for an in (a_, b_)]
    zmin = {an["kind"]: float(z.min()) if len(z) else 9.0 for an, z in zip((a_, b_), inz)}
    ok = (sg[far] - r).min() > THICK + 0.05 and zmin.get("button", 9) > 0.05 and zmin.get("pc", 9) > THICK
    d = dict(min_tube_to_crown_mm=round(float((sg[far] - r).min()), 3), aligner_outer_mm=THICK, tube_radius_mm=round(float(r), 3), length_mm=round(L, 2),
             **{f"min_tube_to_tooth_at_{k}_mm": round(v, 3) for k, v in zmin.items()})
    if gum:
        gs = gsigned(ring, gum)[0]; d["min_tube_to_gingiva_mm"] = round(float((gs[far] - r).min()), 3); ok = ok and (gs[far] - r).min() > 0.0
    check(f"{name} ring clears teeth + aligner (and gingiva) outside the anchors", ok, **d)
    lift, rad = [], []
    for an in (a_, b_):
        H = an["surface"] + an["n"] * an["hook_h"]; m = np.linalg.norm(ring - H, axis=1) < wr[ka if an is a_ else kb] + 0.1
        h = (ring[m] - an["surface"]) @ an["n"]; v = ring - an["surface"]; v -= np.outer(v @ an["n"], an["n"])
        lift.append(float(h.max() + r) - an["top"]); rad.append(float(np.linalg.norm(v, axis=1).min()) - an["post"] - r)
    check(f"{name} ring wraps both anchors under the heads / lips", max(lift) < 0.0 and min(rad) > -0.03,
          max_tube_top_minus_head_mm=round(max(lift), 3), min_radial_gap_mm=round(min(rad), 3))
    # tube mesh
    tv, tf, NR = [], [], 14
    Tn = np.roll(ring, -1, 0) - np.roll(ring, 1, 0); Tn /= np.linalg.norm(Tn, axis=1)[:, None]
    for c, t in zip(ring, Tn):
        u = np.cross(t, [0, 1, 0]); u = u if np.linalg.norm(u) > 1e-3 else np.cross(t, [1, 0, 0]); u = unit(u); w = np.cross(t, u)
        for j in range(NR):
            ph = 2 * np.pi * j / NR; tv.append(c + r * (np.cos(ph) * u + np.sin(ph) * w))
    M = len(ring)
    for k in range(M):
        for j in range(NR):
            a1, b1 = k * NR + j, k * NR + (j + 1) % NR; c1, d1 = ((k + 1) % M) * NR + j, ((k + 1) % M) * NR + (j + 1) % NR
            tf += [[a1, c1, b1], [b1, c1, d1]]
    prt[f"ring_{name}"] = trimesh.Trimesh(np.array(tv), np.array(tf), process=False)
    ua = unit(HB - HA)
    info[f"ring_{name}"] = {"A": ka, "B": kb, "hookA": r4(HA), "hookB": r4(HB), "dirA": r4(ua), "dirB": r4(-ua), "P": r4(P), "S": r4(S), "T": r4(T), "HW": r4(HW),
                            "r_tube": round(float(r), 3), "r_tube0": R_TUBE0, "r_lumen": R_LUM, "r_wrapA": round(float(wr[ka]), 3), "r_wrapB": round(float(wr[kb]), 3),
                            "length_mm": round(L, 2), "note": "1/4 in latex ring; schematic"}
    return HA, HB, ua


HA, HB, u2 = ring_between("pc13", "b46", "c2")
check("Class II on 13: distal + extrusive (occlusal) components", u2 @ DIST[13] > 0 and u2[1] < 0, distal=round(float(u2 @ DIST[13]), 3), vertical_y=round(float(u2[1]), 3))
check("Class II on 46: mesial + extrusive (occlusal) components", (-u2)[2] > 0 and (-u2)[1] > 0, anterior_z=round(float(-u2[2]), 3), vertical_y=round(float(-u2[1]), 3))
HA, HB, u3 = ring_between("pc43", "b16", "c3")
check("Class III on 43: distal + extrusive (occlusal) components", u3 @ DIST[43] > 0 and u3[1] > 0, distal=round(float(u3 @ DIST[43]), 3), vertical_y=round(float(u3[1]), 3))
check("Class III on 16: mesial + extrusive (occlusal) components", (-u3)[2] > 0 and (-u3)[1] < 0, anterior_z=round(float(-u3[2]), 3), vertical_y=round(float(-u3[1]), 3))
HA, HB, ud = ring_between("screw", "pc13", "direct", gum="U")
check("direct: traction on 13 toward the screw = distal + intrusive (apical) components", (-ud) @ DIST[13] > 0 and (-ud)[1] > 0,
      distal=round(float((-ud) @ DIST[13]), 3), apical_y=round(float((-ud)[1]), 3))
# line of action vs the centre of the canine crown (moment arm, schematic: CR not used, direction of the possible tipping only)
c13 = C[13]; lever = np.cross(c13 - HB, -ud)
info["direct_moment_dir"] = r4(unit(lever)); info["direct_moment_arm_to_crown_c_mm"] = round(float(np.linalg.norm(lever)), 2)

# ---- indirect: rigid connector screw neck -> button 14 ---------------------------------------------------------------------
Hs_ = E_SCR + N_SCR * 1.6; B14 = ANC["b14"]; Hb = B14["surface"] + B14["n"] * 1.8
CR_ = 0.35
P = np.linspace(0, 1, 60)[:, None] * (Hb - Hs_) + Hs_
for _ in range(150):
    s, nn = signed(P[1:-1]); m = (np.linalg.norm(P[1:-1] - Hb, axis=1) > 2.2) & (np.linalg.norm(P[1:-1] - Hs_, axis=1) > 1.6)
    P[1:-1] += nn * (np.clip(THICK + CR_ + 0.2 - s, 0, None) * m)[:, None]
    gs, gn, _ = gsigned(P[1:-1], "U"); P[1:-1] += gn * (np.clip(CR_ + 0.25 - gs, 0, None) * m)[:, None]
    P[1:-1] = 0.8 * P[1:-1] + 0.1 * (P[:-2] + P[2:])
sg = signed(P)[0]; gsg = gsigned(P, "U")[0]; m = (np.linalg.norm(P - Hb, axis=1) > 2.2) & (np.linalg.norm(P - Hs_, axis=1) > 1.6)
check("indirect: rigid connector clears teeth + aligner and gingiva between the screw and the 14 button", (sg[m] - CR_).min() > THICK and (gsg[m] - CR_).min() > 0.0,
      min_to_crown_mm=round(float((sg[m] - CR_).min()), 3), min_to_gingiva_mm=round(float((gsg[m] - CR_).min()), 3), wire_d_mm=2 * CR_, design="Guo 2024 FEM: screw 15/16 -> button 14")
path = trimesh.load_path(P)  # noqa: F841
conn = [trimesh.creation.cylinder(radius=CR_, segment=[P[i], P[i + 1]], sections=16) for i in range(len(P) - 1)]
conn += [trimesh.creation.icosphere(subdivisions=2, radius=CR_).apply_translation(p) for p in P[1:-1:3]]
blob1 = trimesh.creation.icosphere(subdivisions=3, radius=1.2); blob1.apply_scale([1, 1, 0.7]); place(blob1, B14["surface"] + B14["n"] * 1.75, B14["n"])
blob2 = trimesh.creation.icosphere(subdivisions=3, radius=1.0); blob2.apply_scale([1, 1, 0.6]); place(blob2, E_SCR + N_SCR * 2.4, N_SCR)
prt["connector"] = trimesh.util.concatenate(conn)
prt["composite"] = trimesh.util.concatenate([blob1, blob2])
info["connector"] = {"path": r4(P[::3]), "r": CR_, "screw_end": r4(Hs_), "tooth_end": r4(Hb)}

# ---- S09: 13 rotated about its long axis + attachment + crown shell ----------------------------------------------------------
ax13 = unit(info["teeth"]["13"]["apical"]); c13 = C[13]
p_att, n_att = surf_point(13, 0.45)
corners = np.array([[sx * 0.7, sy * 1.2, sz] for sx in (-1, 1) for sy in (-1, 1) for sz in (-0.2, 0.75)])
pts = np.vstack([trimesh.creation.icosphere(subdivisions=1, radius=0.3).vertices + c for c in corners])
att = trimesh.convex.convex_hull(pts)
Tm = np.eye(4); zt = n_att; yt = ax13 - (ax13 @ zt) * zt; yt = unit(yt); xt = np.cross(yt, zt)
Tm[:3, :3] = np.c_[xt, yt, zt]; Tm[:3, 3] = p_att; att.apply_transform(Tm)
prt["attachment_13"] = att
sh = TM[13].copy(); sh.vertices = sh.vertices + sh.vertex_normals * THICK
prt["shell_13"] = sh
attS = att.copy(); attS.vertices = attS.vertices + attS.vertex_normals * THICK; prt["shell_att_13"] = attS
def pen13(deg):
    m = TM[13].copy(); m.apply_transform(trimesh.transformations.rotation_matrix(np.radians(deg), ax13, c13)); pv = 0.0
    for nb in (12, 14):
        d, j = cKDTree(TM[nb].vertices).query(m.vertices)
        sd = -np.einsum("ij,ij->i", m.vertices - TM[nb].vertices[j], TM[nb].vertex_normals[j]); sd = sd[d < 3]
        pv = max(pv, float(sd.max()) if len(sd) else 0.0)
    return pv
P0 = pen13(0.0)
cands = [(abs(dg), dg, pen13(dg)) for dg in (-16, -14, -12, -10, -8, 8, 10, 12, 14, 16)]
ok_ = [c for c in cands if c[2] - P0 < 0.15]
ROT = max(ok_)[1] if ok_ else 8.0
pen = pen13(ROT)
check("S09: 13 rotated about its long axis (display) adds no overlap with 12 and 14", pen - P0 < 0.15, rest_contact_mm=round(P0, 3), max_penetration_mm=round(pen, 3), rotation_deg=ROT,
      tried={str(c[1]): round(c[2], 2) for c in cands})
Rm = trimesh.transformations.rotation_matrix(np.radians(ROT), ax13, c13)
info["rot13"] = {"deg": ROT, "axis": r4(ax13), "center": r4(c13), "attachment": r4(p_att), "att_n": r4(n_att)}

info["anchors"] = {k: {kk: (r4(vv) if isinstance(vv, np.ndarray) else vv) for kk, vv in v.items()} for k, v in ANC.items()}

# ---- aligners (cached from EP03) -------------------------------------------------------------------------------------------
for jaw in ("U", "L"):
    p = CACHE / f"ep03_aligner_{jaw}.ply"
    sh = trimesh.load(p, process=False)
    out[f"aligner_{jaw}"] = skin(film(sh), jaw)
    log(f"aligner {jaw}: {len(sh.faces)} faces")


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
