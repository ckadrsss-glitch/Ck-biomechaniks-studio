"""CK Aligner Engine — procedural clear-aligner shell for EDUCATIONAL VISUALISATION.

NOT a validated system for manufacturing medical devices. Thickness and clearance defaults are
illustrative and configurable; state real values on screen only with a source.

Method (deterministic, no physics):
  1. crowns of the arch (cut 2 mm apical of the estimated CEJ) ∪ attachments -> voxel solid (pitch h)
  2. signed distance field (scipy EDT), lightly smoothed
  3. shell = { c <= sdf <= c + t } (inner surface = offset c, outer = c + t), i.e. a real offset shell
     with inner and outer surfaces — never a solid block and never a duplicate of the teeth
  4. trim: straight (constant height along the jaw axis) or gingival-scalloped (per-tooth CEJ level)
  5. iso-surface (VTK flying edges via pyvista) -> trimesh; QC: watertight, outward normals,
     single shell, manifold (no self-intersection), sampled wall thickness
Pockets for attachments appear automatically because attachments are part of the solid.
`interference()` maps the geometric mismatch between a planned aligner and actual tooth positions
(depth of overlap in mm, a geometric quantity — NOT stress, NOT force).
"""
from __future__ import annotations

import sys
from dataclasses import dataclass
from pathlib import Path

import numpy as np
import trimesh
from scipy import ndimage
from scipy.spatial import cKDTree

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "common"))
import ck_common as C  # noqa: E402


@dataclass
class AlignerParams:
    thickness_mm: float = 0.6        # ILLUSTRATIVE default
    clearance_mm: float = 0.05       # inner offset from enamel (ILLUSTRATIVE)
    pitch_mm: float = 0.12           # voxel size; 0.12 gives ~0.02 mm surface residual (see make_field)
    trim: str = "scalloped"          # "scalloped" | "straight"
    trim_offset_mm: float = 0.5      # + = further apical (covers more gingiva) than the CEJ / plane
    straight_level: str = "median"   # straight trim height: "median" | "max" (most apical CEJ) | float
    smooth_sigma_vox: float = 0.8    # used only when exact=False (legacy Phase 0 behaviour)
    exact: bool = True               # exact distance in the shell band (Phase 1: removes terrace rings)


def _voxel_solid(meshes, pitch, pad):
    lo = np.min([m.bounds[0] for m in meshes], axis=0) - pad
    hi = np.max([m.bounds[1] for m in meshes], axis=0) + pad
    shape = np.ceil((hi - lo) / pitch).astype(int) + 1
    inside = np.zeros(shape, bool)
    for m in meshes:
        vg = m.voxelized(pitch).fill()
        idx = np.round((vg.points - lo) / pitch).astype(int)
        idx = idx[(idx >= 0).all(1) & (idx < shape).all(1)]
        inside[tuple(idx.T)] = True
    inside = ndimage.binary_closing(inside, iterations=1) | inside
    return inside, lo


def _sdf(inside, pitch):
    d_out = ndimage.distance_transform_edt(~inside) * pitch
    d_in = ndimage.distance_transform_edt(inside) * pitch
    return np.where(inside, -(d_in - pitch / 2), d_out - pitch / 2).astype(np.float32)


def _exact_band(sdf, lo, pitch, solids, band, spacing=0.04):
    """Replace the voxel EDT inside |sdf| < band by the distance to a dense surface sample (spacing ~0.04 mm),
    signed by the nearest sample's normal near the surface and by the voxel mask elsewhere.
    Why (Phase 1): the EDT of a binary mask is quantised; its level sets are terraced at the voxel pitch, and a
    refractive shell made from them shows concentric 'fingerprint' rings. A blur only hides the terraces by
    rounding the morphology; the exact distance removes them."""
    pts, nrm = [], []
    for m in solids:
        n = max(2000, int(m.area / spacing ** 2))
        p, fi = trimesh.sample.sample_surface_even(m, n, radius=spacing * 0.7, seed=0)
        pts.append(p); nrm.append(m.face_normals[fi])
        pts.append(m.vertices); nrm.append(m.vertex_normals)
    P, N = np.vstack(pts), np.vstack(nrm)
    tree = cKDTree(P)
    sel = np.abs(sdf) < band
    ijk = np.argwhere(sel)
    X = lo + ijk * pitch
    dist, j = tree.query(X, workers=-1)
    sgn_n = np.sign(np.einsum("ij,ij->i", X - P[j], N[j])); sgn_n[sgn_n == 0] = 1
    old = sdf[sel]
    sgn = np.where(np.abs(old) > 1.5 * pitch, np.sign(old), sgn_n)
    out = sdf.copy(); out[sel] = (sgn * dist).astype(np.float32)
    return out, int(len(P))


def make_field(solids, pitch, pad, smooth_sigma_vox=0.0, exact_band_mm=None):
    """Voxel SDF of the union of `solids`, self-calibrated: the median field value at the solids' own
    surface vertices (voxelisation bias, ~1 voxel) is measured and removed, so the zero level sits on the
    real surface. With `exact_band_mm`, distances inside that band are exact (see _exact_band) and no blur is
    applied. Returns (Field, residual_bias_mm)."""
    inside, lo = _voxel_solid(solids, pitch, pad)
    sdf = _sdf(inside, pitch)
    if exact_band_mm:
        sdf, _ = _exact_band(sdf, lo, pitch, solids, exact_band_mm)
    elif smooth_sigma_vox:
        sdf = ndimage.gaussian_filter(sdf, smooth_sigma_vox)
    F = Field(sdf, lo, pitch)
    surf = np.vstack([m.vertices for m in solids])
    bias = float(np.median(F.sample(surf)))
    F.v = (F.v - bias).astype(np.float32)
    residual = float(np.median(np.abs(F.sample(surf))))
    return F, residual


class Field:
    """Regular-grid scalar field with trilinear sampling."""
    def __init__(self, values, origin, pitch):
        self.v, self.o, self.h = values, np.asarray(origin, float), float(pitch)

    def sample(self, pts):
        ijk = (np.asarray(pts, float) - self.o) / self.h
        return ndimage.map_coordinates(self.v, ijk.T, order=1, mode="nearest")

    def grid_points(self):
        nx, ny, nz = self.v.shape
        return np.stack(np.meshgrid(self.o[0] + np.arange(nx) * self.h, self.o[1] + np.arange(ny) * self.h,
                                    self.o[2] + np.arange(nz) * self.h, indexing="ij"), -1)


def _contour(field: Field, level=0.0) -> trimesh.Trimesh:
    import pyvista as pv
    g = pv.ImageData(dimensions=field.v.shape, spacing=(field.h,) * 3, origin=field.o)
    g.point_data["f"] = field.v.ravel(order="F")
    s = g.contour([level], scalars="f", method="flying_edges").triangulate().clean()
    faces = s.faces.reshape(-1, 4)[:, 1:]
    m = trimesh.Trimesh(np.asarray(s.points), faces, process=True)
    parts = m.split(only_watertight=False)
    m = max(parts, key=lambda p: len(p.faces)) if len(parts) > 1 else m
    if m.volume < 0:
        m.invert()
    return m


def build_aligner(teeth: dict, attachments=(), params: AlignerParams = AlignerParams()):
    """teeth: {fdi: ck_anatomy.Tooth} of ONE arch at the positions the aligner is made for.
    Returns (shell mesh, info dict, planned SDF Field)."""
    p = params
    crowns = [t.crown(extra_mm=2.0) for t in teeth.values()]
    solids = crowns + list(attachments)
    pad = p.thickness_mm + p.clearance_mm + 4 * p.pitch_mm
    F, residual = make_field(solids, p.pitch_mm, pad, p.smooth_sigma_vox,
                             exact_band_mm=(p.clearance_mm + p.thickness_mm + 3 * p.pitch_mm) if p.exact else None)
    sdf, lo = F.v, F.o
    c, t = p.clearance_mm, p.thickness_mm
    shell = np.abs(sdf - (c + t / 2)) - t / 2

    # trim along the jaw axis: apical direction = mean tooth apical axis
    apical = np.mean([tt.frame()["apical"] for tt in teeth.values()], axis=0)
    apical /= np.linalg.norm(apical)
    pts = F.grid_points().reshape(-1, 3)
    height = pts @ apical
    cej_h = {fdi: float(tt.axis_point(tt.cej_y_mm) @ apical) for fdi, tt in teeth.items()}
    if p.trim == "scalloped":
        samples, owner = [], []
        for fdi, tt in teeth.items():
            for y in np.linspace(0, tt.cej_y_mm + 2, 12):
                samples.append(tt.axis_point(y)); owner.append(fdi)
        _, nn = cKDTree(np.array(samples)).query(pts)
        level = np.array([cej_h[owner[i]] for i in nn]) + p.trim_offset_mm
        # smooth the per-tooth step at contacts into a continuous papilla-like curve
        level = ndimage.gaussian_filter(level.reshape(sdf.shape), 2.0 / p.pitch_mm * 0.5).ravel()
    else:
        vals = np.array(list(cej_h.values()))
        base = {"median": np.median(vals), "max": vals.max()}.get(p.straight_level, p.straight_level)
        level = np.full(len(pts), float(base) + p.trim_offset_mm)
    trim = (height - level).reshape(sdf.shape)
    final = np.maximum(shell, trim).astype(np.float32)
    mesh = _contour(Field(final, lo, p.pitch_mm))
    info = qc(mesh, F, params, n_attachments=len(attachments))
    info["trim"] = p.trim
    info["field_surface_residual_mm"] = round(residual, 3)
    return mesh, info, F


def qc(mesh: trimesh.Trimesh, F: Field, p: AlignerParams, n_attachments=0) -> dict:
    """Geometry checks for the shell. Thickness is sampled from the distance field at the surface
    vertices: inner-surface vertices sit at sdf≈c, outer at sdf≈c+t (rim vertices excluded)."""
    import manifold3d
    d = F.sample(mesh.vertices)
    c, t, h = p.clearance_mm, p.thickness_mm, p.pitch_mm
    tol = max(h, 0.1)
    inner = np.abs(d - c) < tol
    outer = np.abs(d - (c + t)) < tol
    rim = ~(inner | outer)
    try:
        man = manifold3d.Manifold(manifold3d.Mesh(np.asarray(mesh.vertices, np.float32),
                                                  np.asarray(mesh.faces, np.uint32)))
        manifold_ok = man.status() == manifold3d.Error.NoError and not man.is_empty()
    except Exception as e:  # noqa: BLE001
        manifold_ok = False
    return {
        "vertices": int(len(mesh.vertices)), "faces": int(len(mesh.faces)),
        "watertight": bool(mesh.is_watertight),
        "winding_consistent": bool(mesh.is_winding_consistent),
        "outward_normals": bool(mesh.volume > 0),
        "single_shell": len(mesh.split(only_watertight=False)) == 1,
        "manifold_no_self_intersection": bool(manifold_ok),
        "volume_mm3": round(float(mesh.volume), 1),
        "inner_surface_fraction": round(float(inner.mean()), 3),
        "outer_surface_fraction": round(float(outer.mean()), 3),
        "rim_fraction": round(float(rim.mean()), 3),
        "inner_offset_mean_mm": round(float(d[inner].mean()), 3) if inner.any() else None,
        "outer_offset_mean_mm": round(float(d[outer].mean()), 3) if outer.any() else None,
        "wall_thickness_est_mm": round(float(d[outer].mean() - d[inner].mean()), 3) if inner.any() and outer.any() else None,
        "params": {"thickness_mm": t, "clearance_mm": c, "pitch_mm": h},
        "attachments": n_attachments,
        "level": "ILLUSTRATIVE (educational geometry, not a device design)",
    }


def interference(actual_teeth: dict, planned: Field, params: AlignerParams = AlignerParams()):
    """Per-vertex geometric overlap (mm) of ACTUAL crown surfaces (above the estimated CEJ) with the inner
    surface of an aligner made for the PLANNED positions. 0 = fits. Geometric mismatch only — not stress
    or force. Returns {fdi: (crown mesh, overlap array)}."""
    out = {}
    for fdi, t in actual_teeth.items():
        m = t.crown(extra_mm=0.0)
        d = planned.sample(m.vertices)
        ov = np.clip(d - params.clearance_mm, 0.0, None)
        ov[d > params.clearance_mm + params.thickness_mm + 1.0] = 0.0   # outside the shell's reach (trim region)
        out[fdi] = (m, ov)
    return out


def seat_offset(shell: trimesh.Trimesh, apical: np.ndarray, distance_mm: float) -> trimesh.Trimesh:
    """Rigid insertion/removal path for animation: shell moved occlusally by `distance_mm`."""
    m = shell.copy()
    m.apply_translation(-np.asarray(apical) / np.linalg.norm(apical) * distance_mm)
    return m


def teeth_field(teeth: dict, pitch_mm: float = 0.15, pad_mm: float = 2.0, exact_band_mm: float | None = 1.5) -> Field:
    """Signed distance field of the crowns of `teeth` (mm). Phase 1: exact distances within `exact_band_mm` of the
    surface (the plain voxel EDT has ~±0.03 mm terraces that deform_to_fit's exaggeration turned into bumps)."""
    return make_field([t.crown(extra_mm=2.0) for t in teeth.values()], pitch_mm, pad_mm,
                      exact_band_mm=exact_band_mm)[0]


def deform_to_fit(shell: trimesh.Trimesh, actual: Field, params: AlignerParams = AlignerParams(),
                  exaggeration: float = 1.0, smooth_iter: int = 25, tol_mm: float = 0.02, direction=None):
    """ILLUSTRATIVE local deformation: where the ACTUAL teeth intrude into the inner surface of a shell made
    for the PLANNED positions, push the shell outward by the overlap (geometric fit, no material model,
    no viscoelasticity). Same vertex order as `shell` (usable as a Blender shape key).
    Returns (deformed mesh, stats)."""
    v = shell.vertices.copy(); n = shell.vertex_normals
    d = actual.sample(v)
    inner = d < params.clearance_mm + params.thickness_mm / 2          # inner-surface side of the wall
    delta = np.zeros(len(v))
    # tol_mm: overlaps below the field residual are not real contact (they read as bumps once exaggerated)
    delta[inner] = np.clip(params.clearance_mm - tol_mm - d[inner], 0, None)
    # carry the inner displacement to the outer wall and smooth over the mesh (keeps thickness, no creases)
    tree = cKDTree(v[inner]) if inner.any() else None
    if tree is not None:
        _, j = tree.query(v[~inner]); delta[~inner] = delta[inner][j]
    from scipy import sparse
    e = shell.edges_unique
    nv = len(v)
    Adj = sparse.coo_matrix((np.ones(2 * len(e)), (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), shape=(nv, nv)).tocsr()
    deg = np.asarray(Adj.sum(1)).ravel(); deg[deg == 0] = 1
    for _ in range(smooth_iter):
        delta = 0.5 * delta + 0.5 * (Adj @ delta) / deg
    if direction is None:
        direction = np.where(inner[:, None], -n, n)
    else:
        # uniform display direction (e.g. the mismatch direction of a translated tooth): an exaggerated push along
        # the vertex normals folds the shell wherever the curvature radius < displacement (incisal edge, corners)
        direction = np.broadcast_to(np.asarray(direction, float) / np.linalg.norm(direction), v.shape)
    out = shell.copy(); out.vertices = v + direction * (delta * exaggeration)[:, None]
    return out, {"max_overlap_mm": round(float(delta.max()), 3), "exaggeration": exaggeration,
                 "level": "ILLUSTRATIVE geometric fit (not FEA, not stress)"}
