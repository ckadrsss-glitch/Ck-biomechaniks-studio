"""EP03 STAGING geometry (ALIGNER SCIENCE 03/10). ILLUSTRATIVE geometry, no FEM.

    .venv-ck/bin/python -B scripts/ep03_geometry.py     # -> outputs/ep03/assets/{arch,aligner,elastic}.glb + geometry.json

* Dental Scope upper + lower dentition in the EP01/EP02 film frame (+Y toward the upper apices, +Z anterior, +X patient
  left; mm), in its native occlusion. Teeth are separate meshes moved rigidly in the film (mesh.position).
* Gingiva and the two whole-arch aligners carry a per-vertex skin in COLOR_0 (r = tooth A index*8, g = tooth B index*8,
  b = weight of B, a = follow weight) so they follow the moving teeth in the vertex shader (no tearing, no intersections).
* Distalization: each upper buccal tooth moves along the local arch tangent (its centre minus its mesial neighbour's
  centre, in the occlusal plane), 12 uniform stages x 0.25 mm = 3.0 mm digital plan per tooth (ILLUSTRATIVE).
  Collision check of the staged schedules (33 % / 50 % overlap) and of the incisor retraction that follows.
* Frog staging (lower): 32/42 then 31/41 intruded along their own apical axis (one stage x3 for display).
* Class II elastic: buttons on the buccal surfaces of 13 and 46 (Wang 2025, Fig. 5b design: cut-out + button), aligner
  cut-outs around them, elastic between the button necks; clearance from teeth checked along its length.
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

OUT = ROOT / "outputs" / "ep03" / "assets"; OUT.mkdir(parents=True, exist_ok=True)
CACHE = ROOT / "outputs" / "_cache"; CACHE.mkdir(parents=True, exist_ok=True)
STEP, NST, TOTAL = 0.25, 12, 3.0
IDX = [*range(11, 18), *range(21, 28), *range(31, 38), *range(41, 48)]
T0 = time.time()
REPORT = {"film": "projects/aligner-science/2026-12-06-ep03-staging", "tool": "scripts/ep03_geometry.py",
          "appliances": ["aligner", "elastics"], "checks": []}


def log(*a):
    print(f"[{time.time() - T0:6.1f}s]", *a, flush=True)


def check(name, ok, **d):
    REPORT["checks"].append({"name": name, "pass": bool(ok), "method": "computed", **d}); log(("PASS " if ok else "FAIL ") + name, d)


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
TM = {n: film(parts[f"tooth {n}"]) for n in IDX}                       # film-frame tooth meshes (rest)
info = {"frame": "film: +Y toward upper apices, +Z anterior, +X patient left; mm", "teeth": {}}
for n in IDX:
    t = DENT[n]; f = t.frame()
    info["teeth"][str(n)] = {"crown_c": r4(fp(t.axis_point(0.5 * t.cej_y_mm))), "cusp": r4(fp(t.axis_point(0))),
                             "cej": r4(fp(t.axis_point(t.cej_y_mm))), "apical": r4(fv(f["apical"])), "buccal": r4(fv(f["buccal"])),
                             "distal": r4(fv(f["distal"]))}
C = {n: np.array(info["teeth"][str(n)]["crown_c"]) for n in IDX}

# ---- distalization directions: local arch tangent in the occlusal plane ------------------------------------------
DIST = {}
for q in (1, 2):
    for k in range(3, 8):
        n, mes = q * 10 + k, q * 10 + k - 1
        d = C[n] - C[mes]; d[1] = 0; DIST[n] = d / np.linalg.norm(d)
info["distal_dir"] = {str(n): r4(v) for n, v in DIST.items()}


def offsets(stage, start_gap):
    """Digital plan offsets (mm) of the buccal teeth at a stage for a schedule with `start_gap` stages between starts."""
    o = {}
    for q in (1, 2):
        for i, k in enumerate((7, 6, 5, 4, 3)):
            s = np.clip((stage - i * start_gap) / NST, 0, 1); o[q * 10 + k] = DIST[q * 10 + k] * TOTAL * s
    return o


SUB = {n: TM[n].vertices[np.random.default_rng(n).choice(len(TM[n].vertices), min(1500, len(TM[n].vertices)), replace=False)] for n in IDX}
VK = {n: (cKDTree(TM[n].vertices), TM[n].vertex_normals) for n in IDX}   # rtree-free signed distance (nearest vertex + normal)


def sdist(n, pts):
    d, j = VK[n][0].query(pts)
    return -np.einsum("ij,ij->i", pts - TM[n].vertices[j], VK[n][1][j])


def pen(a, b, oa, ob):
    """Max penetration (mm) of tooth a's sampled vertices into tooth b (signed distance > 0 inside)."""
    pts = SUB[a] + oa - ob
    near = np.linalg.norm(pts - C[b], axis=1) < 9
    if not near.any(): return 0.0
    return float(max(0.0, sdist(b, pts[near]).max()))


PAIRS = [(17, 16), (16, 15), (15, 14), (14, 13), (13, 12), (27, 26), (26, 25), (25, 24), (24, 23), (23, 22)]
Z = np.zeros(3)
base = {p: max(pen(*p, Z, Z), pen(p[1], p[0], Z, Z)) for p in PAIRS}
log("rest contacts (mm):", {f"{a}-{b}": round(v, 3) for (a, b), v in base.items()})
for name, gap in (("overlap33", 8), ("overlap50", 6)):
    worst = 0.0
    for st in range(0, 4 * gap + NST + 1, 2):
        o = offsets(st, gap)
        for a, b in PAIRS:
            worst = max(worst, max(pen(a, b, o.get(a, Z), o.get(b, Z)), pen(b, a, o.get(b, Z), o.get(a, Z))) - base[(a, b)])
    check(f"distalization {name}: no new crown overlap between neighbours", worst < 0.15, max_extra_overlap_mm=round(worst, 3))

# ---- incisor retraction into the space created mesial to the canines --------------------------------------------
oF = offsets(999, 6)
RETR = 2.0                                                              # display: partial retraction, residual space stays visible
md = lambda a, b, oa, ob: float(cKDTree(TM[b].vertices + ob).query(TM[a].vertices + oa)[0].min())
oi = np.array([0, 0, -RETR]); lo = RETR
gap_after = min(md(12, 13, oi, oF[13]), md(22, 23, oi, oF[23]))
info["incisor_retraction_mm"] = round(lo, 2)
check("incisor retraction: no contact loss into overlap with the distalized canines", gap_after > 0.2, retraction_mm=RETR, residual_space_mm=round(gap_after, 2))

# ---- frog staging (lower incisors): own apical axis, one display stage ---------------------------------------------
info["frog"] = {"stage_mm_display": 0.75, "A": [32, 42], "B": [31, 41], "note": "0.25 mm x3 for display; ILLUSTRATIVE"}

# ---- skins ----------------------------------------------------------------------------------------------------------
cent = np.array([C[n] for n in IDX])
allv = np.vstack([TM[n].vertices for n in IDX]); allid = np.concatenate([[i] * len(TM[n].vertices) for i, n in enumerate(IDX)])
KD = cKDTree(allv)


def skin(mesh, jaw, follow_far=None):
    """Two nearest teeth of the jaw (by surface distance) -> COLOR_0 skin."""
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


out = {}
for n in IDX:
    out[f"tooth_{n}"] = TM[n]
    if f"root plug {n}" in parts: out[f"root_plug_{n}"] = film(parts[f"root plug {n}"])
out["gingiva_upper"] = skin(film(parts["gingiva upper"]), "U", (0.6, 4.0))
out["gingiva_lower"] = skin(film(parts["gingiva lower"]), "L", (0.6, 4.0))

# ---- buttons on 13 and 46, aligner cut-outs ----------------------------------------------------------------------
BTN = {}
for n in (13, 46):
    t = DENT[n]; f = t.frame()
    org = fp(t.axis_point(0.42 * t.cej_y_mm)); bu = fv(f["buccal"]); bu /= np.linalg.norm(bu)
    rel = TM[n].vertices - org; along = rel @ bu; perp = np.linalg.norm(rel - along[:, None] * bu, axis=1)
    cand = np.where(perp < 0.9)[0]; k = cand[np.argmax(along[cand])]
    p = TM[n].vertices[k]; loc = np.linalg.norm(TM[n].vertices - p, axis=1) < 1.3                # local surface normal only
    nn = TM[n].vertex_normals[loc].mean(0); nn = nn / np.linalg.norm(nn)
    nn = nn if nn @ bu > 0 else -nn
    base_c = trimesh.creation.cylinder(radius=1.05, height=2.0, sections=40)
    head = trimesh.creation.cylinder(radius=1.55, height=0.4, sections=40); head.apply_translation([0, 0, 1.0])
    rim = trimesh.creation.torus(major_radius=1.42, minor_radius=0.2, major_sections=48, minor_sections=12); rim.apply_translation([0, 0, 1.0])
    b = trimesh.util.concatenate([base_c, head, rim])
    b.apply_translation([0, 0, 0.8])                                    # base 0.2 mm into the enamel, head at 1.6–2.0 mm
    Tm = trimesh.geometry.align_vectors([0, 0, 1], nn); Tm[:3, 3] = p; b.apply_transform(Tm)
    out[f"button_{n}"] = b
    BTN[n] = {"surface": p, "n": nn, "neck": p + nn * 1.1}
info["buttons"] = {str(n): {k: r4(v) for k, v in d.items()} for n, d in BTN.items()}
CUT_R = 2.3
info["cutout_radius_mm"] = CUT_R

# ---- elastic: closed latex ring (1/4", the "fox" size of the CK elastics series) stretched between the button necks --
# The ring wraps each button neck under its head (two branches between the buttons), its centre line keeps the
# aligner's outer surface + the tube radius + 0.1 mm from every crown outside the cut-outs. Unstretched: torus,
# lumen 6.35 mm; stretched: tube radius from volume conservation.
R_LUM, R_TUBE0 = 6.35 / 2, 0.38
HOOK = {n: BTN[n]["surface"] + BTN[n]["n"] * 1.05 for n in (13, 46)}  # under the head (1.6 mm)
R_NECK = 1.05
a, b = BTN[13]["neck"], BTN[46]["neck"]
L = float(np.linalg.norm(b - a))
thick = AL.AlignerParams().thickness_mm + AL.AlignerParams().clearance_mm
perim0 = 2 * np.pi * (R_LUM + R_TUBE0)
R_TUBE = R_TUBE0 * np.sqrt(perim0 / (2 * L + 2 * np.pi * (R_NECK + 0.3)))
R_WRAP = R_NECK + R_TUBE + 0.03
NEED = thick + R_TUBE + 0.12
P = np.linspace(0, 1, 90)[:, None] * (HOOK[46] - HOOK[13]) + HOOK[13]
alln = np.vstack([TM[n].vertex_normals for n in IDX])


def signed(Q):   # signed distance to the dentition (nearest vertex + its outward normal): < 0 = inside a crown
    d, j = KD.query(Q, k=8); nn = alln[j].mean(1); nn /= np.linalg.norm(nn, axis=1)[:, None]
    return np.einsum("ij,ij->i", Q - allv[j[:, 0]], nn), nn


def push(P, need=NEED):
    s, nn = signed(P[1:-1])
    P[1:-1] += nn * np.clip(need - s, 0, None)[:, None]


a0, b0 = HOOK[13], HOOK[46]
Pline = P.copy()                                                         # stretched over the premolar bulge:
mid = 0.5 * (a0 + b0); ctr = np.mean([C[n] for n in IDX if n < 30], axis=0)  # lateral (buccal) bow sin(pi s) * h, minimal h
ob = mid - ctr; ob[1] = 0; ob /= np.linalg.norm(ob)
sv = np.linspace(0, 1, len(P)); far0 = (np.linalg.norm(Pline - a0, axis=1) > 4.5) & (np.linalg.norm(Pline - b0, axis=1) > 4.5)
lo, hi = 0.0, 8.0
for _ in range(25):
    h = 0.5 * (lo + hi); Q = Pline + np.sin(np.pi * sv)[:, None] ** 0.6 * h * ob
    if signed(Q[far0])[0].min() > NEED + 0.9: hi = h
    else: lo = h
P = Pline + np.sin(np.pi * sv)[:, None] ** 0.6 * hi * ob
info["elastic_bow_mm"] = round(hi, 2)
for _ in range(200):                                                    # near the buttons it rests on the aligner surface
    push(P, NEED + 0.9); P[1:-1] = 0.85 * P[1:-1] + 0.075 * (P[:-2] + P[2:])
for _ in range(20): push(P, NEED + 0.9)
# two branches: offset +-h along the surface tangent S = T x n_out (keeps their distance to the crowns)
T = np.gradient(P, axis=0); T /= np.linalg.norm(T, axis=1)[:, None]
_, NO = signed(P); NO[0], NO[-1] = BTN[13]["n"], BTN[46]["n"]
NO -= np.einsum("ij,ij->i", NO, T)[:, None] * T; NO /= np.linalg.norm(NO, axis=1)[:, None]
S = np.cross(T, NO); S /= np.linalg.norm(S, axis=1)[:, None]
for k in range(1, len(S)):
    if S[k] @ S[k - 1] < 0: S[k] = -S[k]
dl = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; dl0, dl1 = dl, dl[-1] - dl
HW = 0.62 + (R_WRAP - 0.62) * np.maximum(np.exp(-dl0 / 3.0), np.exp(-dl1 / 3.0))


def band(P, S, T, HW, n=24):
    """closed centre line: branch +S (0->1), wrap round the far hook, branch -S (1->0), wrap round the near hook"""
    A = P + HW[:, None] * S; B = P - HW[:, None] * S
    def wrap(c, s, t_out, r):
        th = np.linspace(0, np.pi, n)[1:-1]
        return c + r * (np.cos(th)[:, None] * s + np.sin(th)[:, None] * t_out)
    return np.vstack([A, wrap(P[-1], S[-1], T[-1], HW[-1]), B[::-1], wrap(P[0], -S[0], -T[0], HW[0])])


# in the cut-outs the ring lies in the button plane (perpendicular to the button axis), at the hook height
for n_, k_ in ((13, 0), (46, -1)):
    nb = BTN[n_]["n"]
    for k in (range(0, 12) if k_ == 0 else range(len(P) - 12, len(P))):
        wgt = np.exp(-min(dl0[k], dl1[k]) / 1.2)
        h = (P[k] - BTN[n_]["surface"]) @ nb
        P[k] -= wgt * (h - 1.05) * nb if np.linalg.norm(P[k] - HOOK[n_]) < CUT_R else 0 * nb
T = np.gradient(P, axis=0); T /= np.linalg.norm(T, axis=1)[:, None]
for n_, k_ in ((13, 0), (46, -1)):
    nb = BTN[n_]["n"]
    for k in (range(0, 6) if k_ == 0 else range(len(P) - 6, len(P))):
        T[k] -= (T[k] @ nb) * nb; T[k] /= np.linalg.norm(T[k])
    S[k_] = np.cross(T[k_], nb); S[k_] /= np.linalg.norm(S[k_])
_, NO = signed(P); NO[0], NO[-1] = BTN[13]["n"], BTN[46]["n"]
NO -= np.einsum("ij,ij->i", NO, T)[:, None] * T; NO /= np.linalg.norm(NO, axis=1)[:, None]
S = np.cross(T, NO); S /= np.linalg.norm(S, axis=1)[:, None]
for k in range(1, len(S)):
    if S[k] @ S[k - 1] < 0: S[k] = -S[k]


ring = band(P, S, T, HW)
for _ in range(30):     # in the cut-outs the ring rests on the enamel (not in it) and stays under the button heads
    for n_ in (13, 46):
        m = np.linalg.norm(ring - HOOK[n_], axis=1) < CUT_R
        sd, nn_ = signed(ring[m]); ring[m] += nn_ * np.clip(R_TUBE + 0.08 - sd, 0, None)[:, None]
        h = (ring[m] - BTN[n_]["surface"]) @ BTN[n_]["n"]; ring[m] -= np.clip(h - (1.6 - R_TUBE - 0.03), 0, None)[:, None] * BTN[n_]["n"]
        v = ring[m] - BTN[n_]["surface"]; ax = v @ BTN[n_]["n"]; rv = v - np.outer(ax, BTN[n_]["n"]); rr = np.linalg.norm(rv, axis=1)
        ring[m] += rv / np.maximum(rr, 1e-6)[:, None] * np.clip(R_NECK + R_TUBE + 0.02 - rr, 0, None)[:, None]
far = (np.linalg.norm(ring - a0, axis=1) > CUT_R) & (np.linalg.norm(ring - b0, axis=1) > CUT_R)
sg = signed(ring)[0]
check("Class II elastic ring clears teeth + aligner outside the cut-outs (signed, tube surface)", (sg[far] - R_TUBE).min() > thick + 0.05
      and (sg - R_TUBE).min() > 0.05, min_tube_to_crown_mm=round(float((sg[far] - R_TUBE).min()), 3), aligner_outer_mm=thick,
      min_tube_to_enamel_in_cutouts_mm=round(float((sg - R_TUBE).min()), 3), tube_radius_mm=round(float(R_TUBE), 3), length_mm=round(L, 2),
      evidence="geometry_evidence.json")
def radial(n):
    v = ring - BTN[n]["surface"]; v -= np.outer(v @ BTN[n]["n"], BTN[n]["n"]); return float(np.linalg.norm(v, axis=1).min())
hd = min(radial(n) for n in (13, 46))
lift = [float(((ring - BTN[n]["surface"]) @ BTN[n]["n"])[np.linalg.norm(ring - HOOK[n], axis=1) < R_WRAP + 0.05].max()) for n in (13, 46)]
check("elastic ring sits on the button necks under the heads (wraps both posts)", max(lift) + R_TUBE < 1.6 and hd > R_NECK + R_TUBE - 0.03, min_centre_from_post_axis_mm=round(hd, 3), post_radius_mm=R_NECK,
      max_top_of_tube_above_enamel_mm=round(max(lift) + R_TUBE, 3), button_head_from_mm=1.6, evidence="geometry_evidence.json")
curve = trimesh.load_path(np.vstack([ring, ring[:1]]))  # noqa: F841  (sanity: closed polyline)
tv = []; tf = []; NR = 14
Tn = np.roll(ring, -1, 0) - np.roll(ring, 1, 0); Tn /= np.linalg.norm(Tn, axis=1)[:, None]
ref = np.cross(Tn, np.roll(Tn, -1, 0)); ref[np.linalg.norm(ref, axis=1) < 1e-6] = [0, 1, 0]
for k, (c, t) in enumerate(zip(ring, Tn)):
    u = np.cross(t, NO[min(k, len(NO) - 1)] if k < len(P) else [0, 1, 0]);
    u = u if np.linalg.norm(u) > 1e-6 else np.cross(t, [0, 1, 0]); u /= np.linalg.norm(u); w = np.cross(t, u)
    for j in range(NR):
        ph = 2 * np.pi * j / NR; tv.append(c + R_TUBE * (np.cos(ph) * u + np.sin(ph) * w))
M = len(ring)
for k in range(M):
    for j in range(NR):
        a1, b1 = k * NR + j, k * NR + (j + 1) % NR; c1, d1 = ((k + 1) % M) * NR + j, ((k + 1) % M) * NR + (j + 1) % NR
        tf += [[a1, c1, b1], [b1, c1, d1]]
elastic = trimesh.Trimesh(np.array(tv), np.array(tf), process=False)
info["elastic_ring"] = {"P": r4(P), "S": r4(S), "T": r4(T), "HW": r4(HW), "hook13": r4(HOOK[13]), "hook46": r4(HOOK[46]),
                        "ring": r4(ring), "r_tube": round(float(R_TUBE), 3), "r_tube0": R_TUBE0, "r_lumen": R_LUM, "r_wrap": round(float(R_WRAP), 3),
                        "note": "1/4 in latex ring (CK elastics series 'fox' size); schematic"}
a, b = HOOK[13], HOOK[46]
P = P  # centre line kept for the path field
ua = b - a; ub = a - b                                                  # line of action between the attachment points (Wang 2025, Fig. 7)
info["elastic_path"] = r4(P[::3])
u = ua / np.linalg.norm(ua); ul = ub / np.linalg.norm(ub)
info["elastic"] = {"upper": r4(a), "lower": r4(b), "dir_on_upper": r4(u), "dir_on_lower": r4(ul), "length_mm": round(float(L), 2),
                   "upper_components": {"distal_along_arch": round(float(u @ DIST[13]), 3), "vertical_y": round(float(u[1]), 3)},
                   "lower_components": {"vertical_y": round(float(ul[1]), 3), "anterior_z": round(float(ul[2]), 3)}}
check("elastic on 13: distal + extrusive (occlusal) components", (u @ DIST[13]) > 0 and u[1] < 0, **info["elastic"]["upper_components"], evidence="geometry_evidence.json")
check("elastic on 46: mesial + extrusive (occlusal) components", ul[2] > 0 and ul[1] > 0, **info["elastic"]["lower_components"], evidence="geometry_evidence.json")

# ---- whole-arch aligners on the actual teeth (passive), skinned ------------------------------------------------------
params = AL.AlignerParams()
for jaw, dent in (("U", UPPER), ("L", LOWER)):
    p = CACHE / f"ep03_aligner_{jaw}.ply"
    if p.exists(): sh = trimesh.load(p, process=False)
    else:
        log(f"building aligner {jaw} ..."); sh, _, _ = AL.build_aligner(dent, [], params)
        if len(sh.faces) > 300_000:
            import pyvista as pv
            f = np.c_[np.full(len(sh.faces), 3), sh.faces].ravel()
            d = pv.PolyData(sh.vertices, f).decimate_pro(1 - 260_000 / len(sh.faces), preserve_topology=True).triangulate()
            sh = trimesh.Trimesh(np.asarray(d.points), np.asarray(d.faces).reshape(-1, 4)[:, 1:], process=True)
        sh.export(p)
    out[f"aligner_{jaw}"] = skin(film(sh), jaw)
    log(f"aligner {jaw}: {len(sh.faces)} faces")


def export(name, meshes):
    sc = trimesh.Scene()
    for k, m in meshes.items(): sc.add_geometry(m, node_name=k, geom_name=k)
    sc.export(OUT / f"{name}.glb"); log(f"{name}.glb", round((OUT / f'{name}.glb').stat().st_size / 1e6, 1), "MB")


export("arch", {k: v for k, v in out.items() if not k.startswith("aligner")})
export("aligner", {k: v for k, v in out.items() if k.startswith("aligner")})
export("elastic", {"elastic": elastic})
info["checks_pass"] = all(c["pass"] for c in REPORT["checks"])
(OUT / "geometry.json").write_text(json.dumps(info, indent=1))
REPORT["pass"] = info["checks_pass"]
(OUT / "geometry_report.json").write_text(json.dumps(REPORT, indent=1, default=str))
log("done; pass =", REPORT["pass"])
