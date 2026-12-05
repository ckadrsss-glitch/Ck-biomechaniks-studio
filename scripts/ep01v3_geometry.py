"""CK BIOMECHANICS STUDIO — Episode 01 v3: geometry export for the Three.js film.

    .venv-ck/bin/python -B scripts/ep01v3_geometry.py            # writes outputs/ep01v3/assets/*.glb + geometry.json

Everything is regenerated from the studio engines and the private core assets (the GLB files stay out of git:
the studio repository is public, the tooth models come from the private core; licence Z-Anatomy CC BY-SA 4.0).

Film frame (all GLB, mm): origin = incisal midpoint of 11/21 on the occlusal plane, +Y = toward the upper apices,
+Z = anterior (labial of the incisors), +X = up × fwd (patient's left).

Scenario (clinical review P1.1 #3): the upper central incisor 11 starts LAB mm labial of the arch (the atlas position
is the arch); the treatment plan moves it lingually into the arch. One aligner stage = STEP mm (ILLUSTRATIVE, no
protocol value is implied). The aligner of this stage is made for 11 at LAB - STEP; it is shown seated on the actual
teeth (deform_to_fit = geometric fit, no material model, no FEM). ONE display scale for the whole stage: the shell, its
fit, the contact zone and the stage ghost are all built for 11 at LAB - STEP×EXAG (×3, shown on screen), so the shell
wraps the ×3 ghost exactly and the shell deformation equals the ×3 mismatch. The gingiva around 11 follows the displaced tooth
with a smooth falloff (display; real soft tissue is not modelled).

Single-incisor assets are in the TOOTH frame (origin at the incisal end, +Y apex, +Z labial, +X distal) so the film
can rotate the tooth about any point on its axis. Bone is a SCHEMATIC envelope around the root (crest 1.5 mm apical
of the CEJ — schematic display choice). The centre of resistance is a conditional ZONE (scientific_review: Tanne
1988 FEM 0.24 × embedded root from the crest; Schmidt 2026 / Li 2026: individual variation, reference-dependent),
never a measured point.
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
import ck_forcesys as FS  # noqa: E402
import ck_cameras as CAM  # noqa: E402

LAB = 1.2            # initial labial displacement of 11 (mm, illustrative scenario)
STEP = 0.25          # one aligner stage (mm, ILLUSTRATIVE)
EXAG = 3.0           # display factor for the stage mismatch / shell deformation (shown on screen)
ARCH = A.UPPER       # aligner over the whole upper arch (P1.1 clinical #4: no 5-tooth fragment)
OUT = ROOT / "outputs" / "ep01v3" / "assets"
CACHE = ROOT / "outputs" / "_cache"
OUT.mkdir(parents=True, exist_ok=True); CACHE.mkdir(parents=True, exist_ok=True)
T0 = time.time()


def log(*a):
    print(f"[{time.time() - T0:6.1f}s]", *a, flush=True)


CTX = A.load_ds_context()
FR = CAM.arch_frame(CTX)
UP = FR.up / np.linalg.norm(FR.up); FWD = FR.fwd / np.linalg.norm(FR.fwd); X = np.cross(UP, FWD)
R = np.vstack([X, UP, FWD]); O = FR.origin
M_FILM = np.eye(4); M_FILM[:3, :3] = R; M_FILM[:3, 3] = -R @ O


def film(m: trimesh.Trimesh) -> trimesh.Trimesh:
    m = m.copy(); m.apply_transform(M_FILM); return m


def fpt(p):
    return (R @ (np.asarray(p, float) - O)).round(4).tolist()


def fvec(v):
    return (R @ np.asarray(v, float)).round(5).tolist()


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
    d = pv.PolyData(m.vertices, f).decimate_pro(1 - target / len(m.faces), preserve_topology=True)
    d = d.triangulate()
    return trimesh.Trimesh(np.asarray(d.points), np.asarray(d.faces).reshape(-1, 4)[:, 1:], process=True)


def geometry():
    info = {"frame": "film: +Y toward upper apices, +Z anterior, +X patient left; mm", "LAB_mm": LAB,
            "STEP_mm": STEP, "EXAG": EXAG, "level": "ILLUSTRATIVE geometry; STATICS for the incisor force system"}
    params = AL.AlignerParams()

    # ---- dentition: actual (11 labial) and planned stage ------------------------------------------------------
    actual = A.load_ds_dentition(ARCH, CTX)
    actual[11].translate(buccal=LAB)
    planned = A.load_ds_dentition(ARCH, CTX)
    planned[11].translate(buccal=LAB - STEP * EXAG)          # display stage ×EXAG (one scale for all)
    f11 = actual[11].frame()

    parts = V.clinical(CTX)
    P = {p["label"]: p["mesh"] for p in parts if p["mesh"] is not None and len(p["mesh"].faces)}
    pose = actual[11].pose
    t11 = P["tooth 11"].copy(); t11.apply_transform(pose)
    plug11 = P.get("root plug 11")
    if plug11 is not None:
        plug11 = plug11.copy(); plug11.apply_transform(pose)
    # gingiva follows 11: smooth falloff by distance to the (rest) tooth 11 surface
    g = P["gingiva upper"].copy()
    d, _ = cKDTree(CTX["tooth-11"].vertices).query(g.vertices)
    w = np.clip(1 - (d - 0.6) / 3.4, 0, 1); w = w * w * (3 - 2 * w)
    g.vertices = g.vertices + np.outer(w, f11["buccal"] * LAB)
    arch = {}
    for k, m in P.items():
        if k == "tooth 11":
            m = t11
        elif k == "root plug 11":
            m = plug11
        elif k == "gingiva upper":
            m = g
        arch[k.replace(" ", "_")] = film(m)
    full11 = CTX["tooth-11"].copy(); full11.apply_transform(pose)          # whole 11 with root (x-ray in scene 9)
    arch["tooth11_full"] = film(full11)
    # the Dental Scope root of 11 has a notch and a flat apex at close range: the Q3 profile uses the calibrated legacy
    # 11 (same tooth as the lab scenes and the statics), placed in the arch pose of 11 (axes + incisal point)
    lt = A.load_legacy_tooth(11); lt.pose = np.eye(4); lt.rest = np.eye(4)
    Rl = np.column_stack([f11["distal"], f11["apical"], f11["buccal"]]).astype(float)
    Tl = np.eye(4); Tl[:3, :3] = Rl; Tl[:3, 3] = np.asarray(actual[11].axis_point(0), float) - Rl @ np.asarray(lt.axis_point(0), float)
    leg11 = lt.mesh_local.copy(); leg11.apply_transform(Tl)
    if np.linalg.det(Rl) < 0:
        leg11.invert()
    arch["tooth11_legacy"] = film(leg11)
    log(f"legacy 11 in arch pose: det {np.linalg.det(Rl):+.2f}, length {lt.length_mm:.1f} mm")
    # stage ghost (true scale and ×EXAG): rest mesh of 11 posed at the planned stage
    ghosts = {}
    for tag, s in (("ghost_x1", STEP), ("ghost_x3", STEP * EXAG)):
        gt = A.load_ds_dentition([11], CTX)[11]; gt.translate(buccal=LAB - s)
        m = P["tooth 11"].copy(); m.apply_transform(gt.pose); ghosts[tag] = film(m)
    # whole-plan target of 11 (arch position) for the comparison in the digital-setup scene
    ghosts["ghost_target"] = film(P["tooth 11"])
    export("arch", arch)
    export("ghosts", ghosts)
    info["incisor11_arch"] = {"incisal": fpt(actual[11].axis_point(0)), "cej": fpt(actual[11].axis_point(actual[11].cej_y_mm)),
                              "labial": fvec(f11["buccal"]), "apical": fvec(f11["apical"]), "distal": fvec(f11["distal"])}

    # ---- aligner shell for the planned stage and its fit on the actual teeth ------------------------------------
    key = f"ep01v3_shell_{LAB}_{STEP * EXAG}_{len(ARCH)}"
    path = CACHE / f"{key}.ply"
    if path.exists():
        shell = trimesh.load(path, process=False); sinfo = json.loads(path.with_suffix(".json").read_text())
    else:
        log("building aligner shell (whole upper arch) ...")
        shell, sinfo, _ = AL.build_aligner(planned, [], params)
        shell = decimate(shell, 260_000)
        shell.export(path); path.with_suffix(".json").write_text(json.dumps(sinfo))
    log(f"shell {len(shell.faces)} tris, qc {sinfo.get('thickness_mm', '')}")
    near = {k: actual[k] for k in (13, 12, 11, 21, 22, 23)}
    fit, st = AL.deform_to_fit(shell, AL.teeth_field(near, params.pitch_mm), params, exaggeration=1.0,
                               smooth_iter=200, direction=f11["buccal"])
    info["aligner"] = {"qc": sinfo, "deform": st, "exaggeration": EXAG, "level": "ILLUSTRATIVE geometric fit"}
    export("aligner", {"aligner_plan": film(shell), "aligner_fit": film(fit)})

    # contact zone on 11 (conditional, same logic as bench V2-I): overlap of the actual crown with the planned surface
    pf = AL.teeth_field({11: planned[11]}, params.pitch_mm)
    v = t11.vertices; depth = (v - actual[11].axis_point(0)) @ f11["apical"]
    ov = pf.sample(v) - params.clearance_mm
    crown = (depth < actual[11].cej_y_mm) & (t11.vertex_normals @ f11["buccal"] > 0.2)
    from scipy import sparse
    e = t11.edges_unique; nv = len(v)
    Adj = sparse.coo_matrix((np.ones(2 * len(e)), (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), (nv, nv)).tocsr()
    deg = np.maximum(np.asarray(Adj.sum(1)).ravel(), 1); ovs = np.where(crown, ov, 0.0)
    for _ in range(60):
        ovs = 0.5 * ovs + 0.5 * (Adj @ ovs) / deg
    i0 = int(np.argmax(np.where(crown, ovs, -np.inf)))
    mask = crown & (ovs > 0.5 * ovs[i0]) & (np.linalg.norm(v - v[i0], axis=1) < 2.4)
    patch = FS.contact_patch(t11, mask, lift=0.12)
    info["contact"] = {"centroid": fpt(patch.centroid), "overlap_max_mm": round(float(ov[crown].max()), 3),
                       "level": "CONDITIONAL zone (geometric overlap, not a pressure map)"}

    # ---- attachment on 11 and a local aligner with its pocket (teaser) --------------------------------------
    att = AT.place(actual[11], "rect_horizontal", crown_fraction=0.45)
    att_p = AT.place(planned[11], "rect_horizontal", crown_fraction=0.45)
    seg = {k: planned[k] for k in (12, 11, 21, 22)}
    key2 = f"ep01v3_pocket_{LAB}_{STEP * EXAG}"
    p2 = CACHE / f"{key2}.ply"
    if p2.exists():
        pocket = trimesh.load(p2, process=False)
    else:
        log("building aligner with attachment pocket (12-22) ...")
        pocket, _, _ = AL.build_aligner(seg, [att_p], params)
        pocket = decimate(pocket, 160_000); pocket.export(p2)
    site = att.metadata.get("ck_site", {})
    info["attachment"] = {"kind": "rect_horizontal", "tooth": 11, "site": {k: fpt(v) if k == "point" else fvec(v)
                                                                           for k, v in site.items()},
                          "level": "ILLUSTRATIVE"}
    export("attachment", {"attachment_11": film(att), "aligner_pocket": film(pocket), "contact_11": film(patch)})
    return info


def incisor():
    """Single 11 in its tooth frame + schematic bone + the STATICS of one crown force."""
    t = A.load_legacy_tooth(11)
    t.pose = np.eye(4); t.rest = np.eye(4)                       # tooth frame = world
    m = t.mesh_local.copy()
    L = t.length_mm; cej = float(t.cej_y_mm)
    crest = cej + 1.5                                             # SCHEMATIC (textbook 1-2 mm below the CEJ)
    up = np.array([0, 1.0, 0])                                    # apical direction in the tooth frame (crest -> apex)
    # schematic bone: envelope around the part of the tooth apical of the crest
    root = A.halfspace_cut(m, np.array([0, crest - 0.6, 0]), np.array([0, 1.0, 0]))
    cort, trab = V._voxel_shell_meshes(root, crest, up, pitch=0.12, envelope=2.6, cortical=0.7, apex_pad=1.6)
    cort, trab = decimate(cort, 120_000), decimate(trab, 120_000)    # SCHEMATIC cortical shell + trabecular core
    apex = float(m.vertices[:, 1].max())
    emb = apex - crest
    cr_lo, cr_hi = crest + 0.24 * emb, crest + 0.55 * emb         # zone spans Tanne 1988 (0.24) .. Schmidt 2026 (0.44-0.55)
    cr = 0.5 * (cr_lo + cr_hi)
    v = m.vertices
    yc = 0.5 * cej                                               # mid-crown height
    band = np.abs(v[:, 1] - yc) < 0.4
    z_lab = float(v[band, 2].max()); z_lin = float(v[band, 2].min())
    contact = np.array([0.0, yc, z_lab])
    Fdir = np.array([0.0, 0.0, -1.0])                            # lingual (plan: retract 11 into the arch)
    sec = v[np.abs(v[:, 1] - cr) < 0.3]
    CR = np.array([0.0, cr, 0.5 * float(sec[:, 2].min() + sec[:, 2].max())])   # on the root axis at the zone centre
    F, M = FS.resultant([FS.Load(contact, Fdir)], about=CR)
    cls = FS.classify_movement(F, M)
    assert cls != "translation", cls
    Mc = -M                                                       # compensating couple (display: same magnitude)
    got = FS.assert_depiction("bodily", F, M + Mc)
    # uncontrolled tipping: centre of rotation slightly apical of the CR zone — qualitative (claims 17, 29); the offset is a
    # display choice, no numeric source
    crot_tip = cr_hi + 0.15 * (apex - cr_hi)
    st = {"tooth": "11 legacy Z-Anatomy (calibrated)", "frame": "tooth: +Y apex, +Z labial, +X distal; mm",
          "length_mm": round(L, 2), "cej_y": round(cej, 2), "crest_y": round(crest, 2), "apex_y": round(apex, 2),
          "cr_zone_y": [round(cr_lo, 2), round(cr_hi, 2)], "cr": CR.round(3).tolist(),
          "contact": contact.round(3).tolist(), "force_dir": Fdir.tolist(), "moment_at_cr_per_N": M.round(3).tolist(),
          "lever_mm": round(float(np.linalg.norm(M)), 2), "class_single_force": cls,
          "class_with_couple": got, "crot_tipping_y": round(crot_tip, 2), "z_labial": round(z_lab, 2),
          "z_lingual": round(z_lin, 2),
          "level": "STATICS (rigid body, per unit force); CR = conditional zone with sources; no numbers on screen"}
    # 2D section of the schematic bone in the mid-sagittal plane of the tooth (x = 0): drawn by the film as a filled
    # section (cortical ring + trabecular core) — a translucent half shell read as a "hood" in the first test
    def sec2d(mesh):            # plane-mesh segments chained into closed loops (no networkx needed)
        seg = trimesh.intersections.mesh_plane(mesh, [1.0, 0, 0], [0, 0, 0])[:, :, 1:]
        key = lambda p: (round(p[0], 4), round(p[1], 4))
        nb = {}
        for i, (a, b) in enumerate(seg):
            nb.setdefault(key(a), []).append((i, 1)); nb.setdefault(key(b), []).append((i, 0))
        used, loops = np.zeros(len(seg), bool), []
        for i0 in range(len(seg)):
            if used[i0]:
                continue
            used[i0] = True; loop = [seg[i0][0], seg[i0][1]]
            while True:
                nxt = [(j, e) for j, e in nb.get(key(loop[-1]), []) if not used[j]]
                if not nxt:
                    break
                j, e = nxt[0]; used[j] = True; loop.append(seg[j][e])
            if len(loop) > 12:
                loops.append(np.round(np.array(loop), 3).tolist())
        return loops
    st["bone_section"] = {"cortical": sec2d(cort), "trabecular": sec2d(trab), "plane": "tooth x = 0 (mid-sagittal)",
                          "level": "SCHEMATIC"}
    export("incisor", {"tooth": m, "bone": cort, "bone_trab": trab})
    return st


if __name__ == "__main__":
    info = geometry()
    info["incisor"] = incisor()
    (OUT / "geometry.json").write_text(json.dumps(info, indent=1, default=str))
    log("geometry.json written")
