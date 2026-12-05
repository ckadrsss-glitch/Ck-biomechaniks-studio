"""EP02 «Attachment Mechanics» — geometry and contact statics for the Three.js film.

    .venv-ck/bin/python -B scripts/ep02_geometry.py      # -> outputs/ep02/assets/*.glb + geometry.json + geometry_report.json

Everything is regenerated from the studio engines and the private core assets (GLB files stay out of git: the studio
repository is public; tooth models from the private core / Dental Scope, licences in docs/LICENSE_REGISTRY.md).

Two worlds:
  * arch  — Dental Scope upper dentition in the film frame of EP01 (+Y toward the upper apices, +Z anterior, origin at
            the incisal midpoint). 12 sits one display stage apical (needs extrusion), 13 one display stage rotated;
            attachments: 13 vertical rectangular, 12 horizontal rectangular, 11 beveled; whole-arch aligner made for the
            planned stage (pockets included) and its geometric fit on the actual teeth (morph target).
  * lab   — calibrated legacy single teeth in their own tooth frame (+Y apex, +Z labial, +X distal; mm). For each scene a
            single-tooth aligner made for the planned position (with the planned attachment pocket) and the section loops
            of crown, attachment and shell for the 2D overlays.

Contact (ILLUSTRATIVE / STATICS): the planned shell interferes with the actual attachment; on the interfering faces
the frictionless contact force on the tooth is −n (n = outward face normal of the attachment). One display factor ×3
for every stage offset. No FEM, no pressure, no force magnitudes: unit forces, directions and arms only.
"""
from __future__ import annotations

import json
import logging
import sys
import time
from pathlib import Path

sys.dont_write_bytecode = True
ROOT = Path(__file__).resolve().parents[1]
sys.path[:0] = [str(ROOT / "engines" / e) for e in ("common", "dental-anatomy", "aligner", "biomechanics",
                                                     "cinematic-render")]
logging.getLogger("trimesh").setLevel(logging.ERROR)
import numpy as np  # noqa: E402
import trimesh  # noqa: E402
from scipy.spatial import cKDTree  # noqa: E402
import ck_anatomy as A  # noqa: E402
import ck_views as V  # noqa: E402
import ck_aligner as AL  # noqa: E402
import ck_attachments as AT  # noqa: E402
import ck_cameras as CAM  # noqa: E402

STEP = 0.25          # one aligner stage, mm (ILLUSTRATIVE)
STEP_DEG = 2.0       # one rotation stage, degrees (ILLUSTRATIVE)
EXAG = 3.0           # display factor for every stage offset (shown on screen)
OUT = ROOT / "outputs" / "ep02" / "assets"
CACHE = ROOT / "outputs" / "_cache"
OUT.mkdir(parents=True, exist_ok=True); CACHE.mkdir(parents=True, exist_ok=True)
T0 = time.time()
PARAMS = AL.AlignerParams(trim="straight", trim_offset_mm=-0.2)       # single-tooth shells: straight trim at the CEJ
REPORT = {"film": "projects/aligner-science/2026-12-05-ep02-attachment-mechanics", "tool": "scripts/ep02_geometry.py",
          "appliances": ["aligner", "attachment"], "checks": []}


def log(*a):
    print(f"[{time.time() - T0:6.1f}s]", *a, flush=True)


def export(name: str, meshes: dict):
    sc = trimesh.Scene()
    for k, m in meshes.items():
        if m is not None and len(m.faces):
            sc.add_geometry(m, node_name=k, geom_name=k)
    p = OUT / f"{name}.glb"; sc.export(p)
    log(f"{p.name}: {len(meshes)} nodes, {sum(len(m.faces) for m in meshes.values() if m is not None)} tris, "
        f"{p.stat().st_size / 1e6:.1f} MB")


def decimate(m: trimesh.Trimesh, target: int) -> trimesh.Trimesh:
    if len(m.faces) <= target:
        return m
    import pyvista as pv
    f = np.c_[np.full(len(m.faces), 3), m.faces].ravel()
    d = pv.PolyData(m.vertices, f).decimate_pro(1 - target / len(m.faces), preserve_topology=True).triangulate()
    return trimesh.Trimesh(np.asarray(d.points), np.asarray(d.faces).reshape(-1, 4)[:, 1:], process=True)


def r3(v):
    return np.round(np.asarray(v, float), 4).tolist()


def check(name, ok, **detail):
    REPORT["checks"].append({"name": name, "pass": bool(ok), **detail})
    if not ok:
        log(f"CHECK FAIL {name}: {detail}")


# ---------------------------------------------------------------------------------------------------------------
# section loops (plane-mesh segments chained into closed loops; no networkx)
def section(mesh: trimesh.Trimesh, origin, normal, axes):
    seg = trimesh.intersections.mesh_plane(mesh, normal, origin)
    if not len(seg):
        return []
    seg2 = np.stack([seg @ np.asarray(axes[0]), seg @ np.asarray(axes[1])], axis=-1)     # (n, 2, 2)
    key = lambda p: (round(float(p[0]), 4), round(float(p[1]), 4))
    nb = {}
    for i, (a, b) in enumerate(seg2):
        nb.setdefault(key(a), []).append((i, 1)); nb.setdefault(key(b), []).append((i, 0))
    used, loops = np.zeros(len(seg2), bool), []
    for i0 in range(len(seg2)):
        if used[i0]:
            continue
        used[i0] = True; loop = [seg2[i0][0], seg2[i0][1]]
        while True:
            nxt = [(j, e) for j, e in nb.get(key(loop[-1]), []) if not used[j]]
            if not nxt:
                break
            j, e = nxt[0]; used[j] = True; loop.append(seg2[j][e])
        if len(loop) > 6:
            loops.append(np.round(np.array(loop), 3).tolist())
    return loops


SAG = ((0, 0, 1), (0, 1, 0))       # sagittal section of a lab tooth: 2D (z labial, y apical)
OCC = ((1, 0, 0), (0, 0, 1))       # horizontal section: 2D (x distal, z labial)


# ---------------------------------------------------------------------------------------------------------------
def legacy(fdi):
    t = A.load_legacy_tooth(fdi); t.pose = np.eye(4); t.rest = np.eye(4)
    return t


def shell_for(key, teeth: dict, atts: list, params=PARAMS):
    p = CACHE / f"ep02_{key}.ply"
    if p.exists():
        return trimesh.load(p, process=False)
    log(f"  building shell {key} ...")
    shell, info, _ = AL.build_aligner(teeth, atts, params)
    shell = decimate(shell, 120_000)
    shell.export(p)
    return shell


def contact(att_actual: trimesh.Trimesh, planned_solids: list, clearance=PARAMS.clearance_mm, extra=None):
    """Faces of the actual attachment that penetrate the planned shell (inner surface at `clearance`).
    Returns centroid, unit force on the tooth (−n, area·depth weighted), depth, mask of faces."""
    F, _ = AL.make_field(planned_solids, PARAMS.pitch_mm, 2.0)
    c = att_actual.triangles_center
    d = F.sample(c) - clearance                      # > 0: the actual surface lies inside the shell wall (interference)
    n = att_actual.face_normals
    local_z = (c - att_actual.metadata["ck_site"]["point"]) @ np.asarray(att_actual.metadata["ck_site"]["n"])
    m = (d > 0.02) & (local_z > 0.05)                # not the bonded base
    if extra is not None:
        m &= extra(c, n)
    if not m.any():
        return None
    w = att_actual.area_faces[m] * d[m]
    f = -(n[m] * w[:, None]).sum(0); f /= np.linalg.norm(f)
    p = (c[m] * w[:, None]).sum(0) / w.sum()
    return {"point": r3(p), "force_dir": r3(f), "depth_mm": round(float(d[m].max()), 3), "faces": int(m.sum())}


def crown_contacts(tooth_actual: A.Tooth, planned_solids, k=3):
    """Interference of the actual crown with the planned shell (other contacts of the shell), clustered roughly."""
    F, _ = AL.make_field(planned_solids, PARAMS.pitch_mm, 2.0)
    cr = tooth_actual.crown(0.0)
    c = cr.triangles_center; d = F.sample(c) - PARAMS.clearance_mm
    m = d > 0.05
    if not m.any():
        return []
    pts, nrm, w, dd = c[m], cr.face_normals[m], (cr.area_faces * d)[m], d[m]
    out = []
    # cluster by the dominant direction of the normal (up to k clusters)
    for _ in range(k):
        if not len(pts):
            break
        i = int(np.argmax(w)); sel = (nrm @ nrm[i]) > 0.6
        ww = w[sel]
        f = -(nrm[sel] * ww[:, None]).sum(0); f /= np.linalg.norm(f)
        out.append({"point": r3((pts[sel] * ww[:, None]).sum(0) / ww.sum()), "force_dir": r3(f),
                    "depth_mm": round(float(dd[sel].max()), 3)})
        pts, nrm, w, dd = pts[~sel], nrm[~sel], w[~sel], dd[~sel]
    return out


def lab_case(name, fdi, kind, move, att_kw=None, crown_fraction=0.5):
    """One lab tooth: actual tooth + actual attachment; planned tooth (moved by one ×EXAG display stage) + planned
    attachment; single-tooth aligner for the planned position; sections; contact statics."""
    att_kw = att_kw or {}
    act = legacy(fdi)
    pl = legacy(fdi)
    if move == "extrude":
        pl.translate(apical=-STEP * EXAG)
    elif move == "intrude":
        pl.translate(apical=+STEP * EXAG)
    elif move == "rotate":
        pl.rotate("rotation", STEP_DEG * EXAG, about=pl.axis_point(0))
    elif move == "lift":          # retention demo: the shell displaced occlusally (dislodging), same tooth
        pl.translate(apical=-STEP * EXAG)
    a_act = AT.place(act, kind, crown_fraction=crown_fraction, **att_kw) if kind else None
    a_pl = AT.place(pl, kind, crown_fraction=crown_fraction, **att_kw) if kind else None
    tag = f"{name}_{fdi}_{kind}_{move}_{json.dumps(att_kw, sort_keys=True)}_{EXAG}"
    tag = "".join(ch if ch.isalnum() else "_" for ch in tag)
    shell = shell_for(tag, {fdi: pl}, [a_pl] if a_pl is not None else [])
    if move == "lift" and kind is None:
        pass
    solids = [pl.crown(extra_mm=2.0)] + ([a_pl] if a_pl is not None else [])
    res = {"fdi": fdi, "kind": kind, "move": move, "display_factor": EXAG, "length_mm": round(act.length_mm, 2),
           "cej_y": round(float(act.cej_y_mm), 2), "frame": "tooth: +Y apex, +Z labial, +X distal; mm"}
    if a_act is not None:
        site = a_act.metadata["ck_site"]; res["att_site"] = {k: r3(v) for k, v in site.items()}
        res["att_dims"] = a_act.metadata["ck_dims"]
        bond = AT.check_bond(act.mesh_local, a_act)
        check(f"{name}: attachment bonded on {fdi}", bond["embedded_volume_mm3"] > 0.2 and bond["protruding_volume_mm3"] > 1,
              **bond)
        if move in ("extrude", "intrude", "rotate"):
            ct = contact(a_act, solids)
            res["contact"] = ct
            check(f"{name}: shell contacts the attachment", ct is not None, contact=ct)
        res["contacts_crown"] = crown_contacts(act, solids)
    # sections (sagittal through the attachment centre, or horizontal at its height for rotation)
    if move == "rotate":
        y0 = res["att_site"]["point"][1]
        org, nrm, ax = [0, y0, 0], [0, 1, 0], OCC
    else:
        x0 = res["att_site"]["point"][0] if a_act is not None else 0.0
        org, nrm, ax = [x0, 0, 0], [1, 0, 0], SAG
    res["section"] = {"plane_origin": org, "plane_normal": nrm, "axes_2d": ax,
                      "tooth": section(act.mesh_local, org, nrm, ax),
                      "planned_tooth": section(pl.mesh(), org, nrm, ax),
                      "shell": section(shell, org, nrm, ax),
                      "att": section(a_act, org, nrm, ax) if a_act is not None else [],
                      "att_planned": section(a_pl, org, nrm, ax) if a_pl is not None else []}
    if move == "rotate":
        res["planned_rotation_deg"] = STEP_DEG * EXAG
    meshes = {"tooth": act.mesh_local, "shell": shell, "ghost": pl.mesh()}
    if a_act is not None:
        meshes["att"] = a_act; meshes["att_planned"] = a_pl
        # working surface (faces in contact) for the highlight in the decision algorithm
        if res.get("contact"):
            ws, _ = AT.active_surface(a_act, res["contact"]["force_dir"], max_angle_deg=40)
            if ws is not None and len(ws.faces):
                meshes["working"] = ws
    return res, meshes


def statics_sag(res):
    """Sign of the moment of the contact force about the long axis (x = 0, z = 0) in the sagittal plane; the sign does
    not depend on the reference point on the axis for a force parallel to it (EP02: no CR claim)."""
    ct = res.get("contact")
    if not ct:
        return
    p, f = np.asarray(ct["point"]), np.asarray(ct["force_dir"])
    M = np.cross(p - np.array([0, p[1], 0]), f)      # about the axis point at the same height
    res["statics"] = {"moment_about_axis_point": r3(M), "labial_offset_mm": round(float(p[2]), 3),
                      "components_2d": {"vertical_occlusal": round(float(-f[1]), 4), "horizontal_lingual": round(float(-f[2]), 4)},
                      "level": "STATICS per unit force; reference = long axis at the contact height; no CR"}


def statics_rot(res):
    ct = res.get("contact")
    if not ct:
        return
    p, f = np.asarray(ct["point"]), np.asarray(ct["force_dir"])
    r = p.copy(); r[1] = 0.0
    fh = f.copy(); fh[1] = 0.0
    My = float(np.cross(r, fh)[1])
    arm = abs(My) / max(np.linalg.norm(fh), 1e-9)
    res["statics"] = {"moment_about_long_axis_y": round(My, 4), "arm_mm": round(arm, 3),
                      "force_horizontal_fraction": round(float(np.linalg.norm(fh)), 4),
                      "level": "STATICS per unit force about the long axis; one force also has a linear component"}


# ---------------------------------------------------------------------------------------------------------------
def lab():
    cases, glbs = {}, {}
    plan = [
        ("ret_none", 11, None, "lift", {}),                         # S02: no attachment — shell may slide
        ("ret_h", 11, "rect_horizontal", "none", {}),               # S02: attachment engaged (passive)
        ("ext12", 12, "rect_horizontal", "extrude", {}),            # S04
        ("rot13", 13, "rect_vertical", "rotate", {}),                # S05
        ("bev_g", 11, "beveled", "extrude", {"bevel_toward": "gingival"}),   # S06 A
        ("bev_o", 11, "beveled", "extrude", {"bevel_toward": "occlusal"}),   # S06 B
        ("same_ext", 11, "rect_horizontal", "extrude", {}),          # S07 A
        ("same_int", 11, "rect_horizontal", "intrude", {}),          # S07 B
        ("sel_v", 11, "rect_vertical", "none", {}),                  # S03 trio (passive)
        ("sel_b", 11, "beveled", "none", {"bevel_toward": "gingival"}),
    ]
    for name, fdi, kind, move, kw in plan:
        log(f"lab case {name}")
        res, meshes = lab_case(name, fdi, kind, move, kw)
        (statics_rot if move == "rotate" else statics_sag)(res)
        cases[name] = res; glbs[name] = meshes
    # one GLB per case (nodes: tooth, att, att_planned, shell, ghost, working)
    for name, meshes in glbs.items():
        export(f"lab_{name}", meshes)
    # sanity of the mechanics shown on screen
    e = cases["ext12"]["contact"]; check("S04 extrusion: force on 12 points occlusally (−Y)", e and e["force_dir"][1] < -0.5, f=e)
    a, b = cases["same_ext"]["contact"], cases["same_int"]["contact"]
    check("S07: same attachment, opposite activations give opposite vertical forces",
          a and b and a["force_dir"][1] * b["force_dir"][1] < 0, A=a, B=b)
    g, o = cases["bev_g"]["contact"], cases["bev_o"]["contact"]
    if g and o:
        ang = float(np.degrees(np.arccos(np.clip(np.dot(g["force_dir"], o["force_dir"]), -1, 1))))
        cases["bevel_angle_between_forces_deg"] = round(ang, 1)
        check("S06: bevel orientation changes the contact force direction (> 10°)", ang > 10, angle=ang)
    r = cases["rot13"].get("statics")
    check("S05: vertical attachment contact produces a moment about the long axis", r and abs(r["moment_about_long_axis_y"]) > 0.3, statics=r)
    return cases


# ---------------------------------------------------------------------------------------------------------------
def arch():
    CTX = A.load_ds_context()
    FR = CAM.arch_frame(CTX)
    UP = FR.up / np.linalg.norm(FR.up); FWD = FR.fwd / np.linalg.norm(FR.fwd); X = np.cross(UP, FWD)
    R = np.vstack([X, UP, FWD]); O = FR.origin
    M = np.eye(4); M[:3, :3] = R; M[:3, 3] = -R @ O
    film = lambda m: (lambda c: (c.apply_transform(M), c)[1])(m.copy())
    fpt = lambda p: (R @ (np.asarray(p, float) - O)).round(4).tolist()
    fvec = lambda v: (R @ np.asarray(v, float)).round(5).tolist()

    actual = A.load_ds_dentition(A.UPPER, CTX)
    planned = A.load_ds_dentition(A.UPPER, CTX)
    actual[12].translate(apical=STEP * EXAG)                                   # 12 needs extrusion (one display stage)
    actual[13].rotate("rotation", -STEP_DEG * EXAG, about=actual[13].axis_point(0))   # 13 needs derotation
    parts = V.clinical(CTX)
    P = {p["label"]: p["mesh"] for p in parts if p["mesh"] is not None and len(p["mesh"].faces)}
    out = {}
    for k, m in P.items():
        mm = m.copy()
        for fdi in (12, 13):
            if k in (f"tooth {fdi}", f"root plug {fdi}"):
                mm.apply_transform(actual[fdi].pose)
        if k == "gingiva upper":                                               # gingiva follows 12 and 13 smoothly
            for fdi in (12, 13):
                d, _ = cKDTree(CTX[f"tooth-{fdi}"].vertices).query(mm.vertices)
                w = np.clip(1 - (d - 0.6) / 3.4, 0, 1); w = w * w * (3 - 2 * w)
                moved = trimesh.transform_points(mm.vertices, actual[fdi].pose)
                mm.vertices = mm.vertices + w[:, None] * (moved - mm.vertices)
        out[k.replace(" ", "_")] = film(mm)
    # attachments: 13 vertical, 12 horizontal, 11 beveled (opening trio), on actual and planned teeth
    spec = {13: ("rect_vertical", {}), 12: ("rect_horizontal", {}), 11: ("beveled", {"bevel_toward": "gingival"})}
    att_a, att_p = {}, {}
    for fdi, (kind, kw) in spec.items():
        att_a[fdi] = AT.place(actual[fdi], kind, crown_fraction=0.5, **kw)
        att_p[fdi] = AT.place(planned[fdi], kind, crown_fraction=0.5, **kw)
        bond = AT.check_bond(actual[fdi].mesh(), att_a[fdi])
        check(f"arch: attachment bonded on {fdi}", bond["embedded_volume_mm3"] > 0.2, **bond)
        out[f"att_{fdi}"] = film(att_a[fdi])
    # targets (ghosts) of 12 and 13
    out["ghost_12"] = film(P["tooth 12"]); out["ghost_13"] = film(P["tooth 13"])
    # whole-arch aligner for the planned stage with the three pockets, and its geometric fit on the actual teeth
    params = AL.AlignerParams()
    p = CACHE / f"ep02_arch_shell_{EXAG}.ply"
    if p.exists():
        shell = trimesh.load(p, process=False)
    else:
        log("building whole-arch aligner with pockets ...")
        shell, sinfo, _ = AL.build_aligner(planned, list(att_p.values()), params)
        shell = decimate(shell, 260_000); shell.export(p)
    near = {k: actual[k] for k in (14, 13, 12, 11, 21, 22, 23)}
    fitF = AL.make_field([t.crown(extra_mm=2.0) for t in near.values()] + list(att_a.values()), params.pitch_mm, 2.0)[0]
    fit, st = AL.deform_to_fit(shell, fitF, params, exaggeration=1.0, smooth_iter=200, direction=None)
    export("arch", out)
    export("aligner", {"aligner_plan": film(shell), "aligner_fit": film(fit)})
    pts = {}
    for fdi in (11, 12, 13, 21, 22, 23):
        t = actual[fdi]; f = t.frame()
        pts[str(fdi)] = {"incisal": fpt(t.axis_point(0)), "cej": fpt(t.axis_point(t.cej_y_mm)),
                         "crown_c": fpt(t.axis_point(0.5 * t.cej_y_mm)), "labial": fvec(f["buccal"]),
                         "apical": fvec(f["apical"]), "distal": fvec(f["distal"])}
    for fdi in (11, 12, 13):
        s = att_a[fdi].metadata["ck_site"]
        pts[str(fdi)]["att"] = fpt(s["point"]); pts[str(fdi)]["att_n"] = fvec(s["n"])
    pts["12"]["target_incisal"] = fpt(planned[12].axis_point(0))
    return {"teeth": pts, "aligner_fit": st, "frame": "film: +Y toward upper apices, +Z anterior, +X patient left; mm",
            "scenario": {"12": f"apical by {STEP * EXAG} mm (one stage ×{EXAG})", "13": f"rotated {STEP_DEG * EXAG}° (one stage ×{EXAG})"}}


if __name__ == "__main__":
    info = {"STEP_mm": STEP, "STEP_deg": STEP_DEG, "EXAG": EXAG,
            "level": "ILLUSTRATIVE geometry; STATICS (unit contact force directions, arms) for the lab teeth; no FEM"}
    info["lab"] = lab()
    info["arch"] = arch()
    (OUT / "geometry.json").write_text(json.dumps(info, indent=1, default=str))
    REPORT["pass"] = all(c["pass"] for c in REPORT["checks"])
    (OUT / "geometry_report.json").write_text(json.dumps(REPORT, indent=1, default=str))
    log(f"geometry.json written; report pass = {REPORT['pass']} ({sum(c['pass'] for c in REPORT['checks'])}/{len(REPORT['checks'])})")
