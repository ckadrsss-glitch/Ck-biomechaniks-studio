"""CK universal attachment library (generic educational shapes, no manufacturer designs).

Shapes: rect_horizontal, rect_vertical, beveled, ellipsoid, combined, and paired placements.
Default dimensions are ILLUSTRATIVE teaching values (mm), not a manufacturer or clinical specification;
pass explicit dimensions when a film states sizes on screen (with a source, per ck-scientific-validation).

Placement: a ray from the tooth long axis toward buccal finds the crown surface; the attachment is
oriented to the surface normal (n), the mesiodistal direction (u) and the occlusogingival direction (v),
and its base is sunk `embed` mm into enamel so the union is bonded without a gap.
"""
from __future__ import annotations

from dataclasses import dataclass

import numpy as np
import trimesh

ILLUSTRATIVE_DEFAULTS = {
    "rect_horizontal": {"w": 3.0, "h": 2.0, "d": 1.0},
    "rect_vertical": {"w": 2.0, "h": 3.0, "d": 1.0},
    "beveled": {"w": 2.0, "h": 3.0, "d": 1.0, "d_min": 0.25, "bevel_toward": "gingival"},
    "ellipsoid": {"w": 2.6, "h": 2.0, "d": 0.9},
    "combined": {"w": 3.0, "h": 2.0, "d": 0.6, "ridge_w": 2.0, "ridge_h": 1.0, "ridge_d": 0.5},
}


def ray_mesh_first_hit(mesh: trimesh.Trimesh, origin, direction):
    """Vectorised Möller–Trumbore; returns (point, face_index) of the nearest hit or (None, None).
    Pure numpy (no rtree/embree dependency)."""
    o = np.asarray(origin, float); d = np.asarray(direction, float); d /= np.linalg.norm(d)
    tri = mesh.triangles
    v0, e1, e2 = tri[:, 0], tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0]
    p = np.cross(d, e2)
    det = np.einsum("ij,ij->i", e1, p)
    ok = np.abs(det) > 1e-12
    inv = np.zeros_like(det); inv[ok] = 1.0 / det[ok]
    s = o - v0
    u = np.einsum("ij,ij->i", s, p) * inv
    q = np.cross(s, e1)
    v = (q @ d) * inv
    t = np.einsum("ij,ij->i", e2, q) * inv
    hit = ok & (u >= 0) & (v >= 0) & (u + v <= 1) & (t > 1e-9)
    if not hit.any():
        return None, None
    i = np.where(hit)[0][np.argmin(t[hit])]
    return o + t[i] * d, int(i)


@dataclass
class Site:
    point: np.ndarray   # on enamel
    n: np.ndarray       # outward surface normal
    u: np.ndarray       # mesiodistal (toward distal)
    v: np.ndarray       # occlusogingival (toward gingival / apex)

    def matrix(self) -> np.ndarray:
        M = np.eye(4)
        M[:3, 0], M[:3, 1], M[:3, 2], M[:3, 3] = self.u, self.v, self.n, self.point
        return M


def site_on_tooth(tooth, crown_fraction: float = 0.5, mesial_offset_mm: float = 0.0, surface: str = "buccal") -> Site:
    """Find the buccal (or lingual) crown surface at `crown_fraction` of the crown height measured from the
    occlusal end (0 = incisal/occlusal, 1 = CEJ). Needs tooth.cej_y_mm (estimated CEJ)."""
    f = tooth.frame()
    y = (tooth.cej_y_mm or tooth.length_mm * 0.4) * crown_fraction
    origin = tooth.axis_point(y) - mesial_offset_mm * f["distal"]
    out = f["buccal"] if surface == "buccal" else -f["buccal"]
    mesh = tooth.mesh()
    p, fi = ray_mesh_first_hit(mesh, origin, out)
    if p is None:
        raise ValueError(f"tooth {tooth.fdi}: no {surface} surface hit")
    n = mesh.face_normals[fi]
    if np.dot(n, out) < 0:
        n = -n
    u = f["distal"] - np.dot(f["distal"], n) * n; u /= np.linalg.norm(u)
    v = np.cross(n, u)
    if np.dot(v, f["apical"]) < 0:
        v = -v
    return Site(point=p, n=n, u=u, v=v)


def _box(w, h, d, embed):
    b = trimesh.creation.box(extents=[w, h, d + embed])
    b.apply_translation([0, 0, (d + embed) / 2 - embed])
    return b


def _halfspace(mesh, origin, normal):
    n = np.asarray(normal, float); n /= np.linalg.norm(n)
    size = float(np.max(mesh.extents)) * 4 + 10
    box = trimesh.creation.box(extents=[size] * 3)
    box.apply_translation([0, 0, size / 2])
    box.apply_transform(trimesh.geometry.align_vectors([0, 0, 1], n))
    box.apply_translation(origin)
    return trimesh.boolean.intersection([mesh, box], engine="manifold", check_volume=False)


def make_shape(kind: str, embed: float = 0.3, **dims) -> trimesh.Trimesh:
    """Attachment in its local frame: x = mesiodistal, y = occlusogingival (+ = gingival), z = outward normal;
    base plane z=0 sits on the enamel, the solid extends `embed` mm below it."""
    p = {**ILLUSTRATIVE_DEFAULTS[kind], **dims}
    if kind in ("rect_horizontal", "rect_vertical"):
        return _box(p["w"], p["h"], p["d"], embed)
    if kind == "beveled":
        b = _box(p["w"], p["h"], p["d"], embed)
        sgn = 1.0 if p["bevel_toward"] == "gingival" else -1.0
        # plane through (y=+h/2*sgn, z=d_min) and (y=-h/2*sgn, z=d): keep below it
        y0, z0, y1, z1 = sgn * p["h"] / 2, p["d_min"], -sgn * p["h"] / 2, p["d"]
        t = np.array([0.0, y1 - y0, z1 - z0]); t /= np.linalg.norm(t)
        nrm = np.cross([1.0, 0, 0], t)
        if nrm[2] > 0:
            nrm = -nrm
        return _halfspace(b, [0, y0, z0], nrm)
    if kind == "ellipsoid":
        s = trimesh.creation.icosphere(subdivisions=3)
        s.apply_scale([p["w"] / 2, p["h"] / 2, p["d"] + embed])
        s.apply_translation([0, 0, -embed])
        return _halfspace(s, [0, 0, -embed], [0, 0, 1])
    if kind == "combined":
        base = _box(p["w"], p["h"], p["d"], embed)
        ridge = trimesh.creation.box(extents=[p["ridge_w"], p["ridge_h"], p["ridge_d"]])
        ridge.apply_translation([0, 0, p["d"] + p["ridge_d"] / 2 - 0.01])
        return trimesh.boolean.union([base, ridge], engine="manifold", check_volume=False)
    raise ValueError(kind)


def place(tooth, kind: str, crown_fraction=0.5, mesial_offset_mm=0.0, surface="buccal", embed=0.3, **dims):
    site = site_on_tooth(tooth, crown_fraction, mesial_offset_mm, surface)
    m = make_shape(kind, embed=embed, **dims)
    m.apply_transform(site.matrix())
    m.metadata.update({"ck_kind": kind, "ck_tooth": tooth.fdi, "ck_level": "ILLUSTRATIVE",
                       "ck_site": {"point": site.point.tolist(), "n": site.n.tolist(), "u": site.u.tolist(),
                                   "v": site.v.tolist()},
                       "ck_dims": {**ILLUSTRATIVE_DEFAULTS[kind], **dims}})
    return m


def place_paired(tooth, kind="rect_vertical", spacing_mm=2.6, **kw):
    """Two attachments on one crown, mesial and distal of the axis (e.g. for rotation/root control demos)."""
    return [place(tooth, kind, mesial_offset_mm=+spacing_mm / 2, **kw),
            place(tooth, kind, mesial_offset_mm=-spacing_mm / 2, **kw)]


def check_bond(tooth_mesh: trimesh.Trimesh, att: trimesh.Trimesh) -> dict:
    """Bonded = attachment overlaps enamel (embedded base) and protrudes outside the crown."""
    inter = trimesh.boolean.intersection([tooth_mesh, att], engine="manifold", check_volume=False)
    outside = trimesh.boolean.difference([att, tooth_mesh], engine="manifold", check_volume=False)
    return {"embedded_volume_mm3": round(float(inter.volume), 3) if len(inter.faces) else 0.0,
            "protruding_volume_mm3": round(float(outside.volume), 3) if len(outside.faces) else 0.0,
            "watertight": bool(att.is_watertight)}


def active_surface(att: trimesh.Trimesh, load_on_tooth, max_angle_deg=55.0, lift=0.02) -> tuple[trimesh.Trimesh, dict]:
    """Faces of a placed attachment that the aligner can push on to produce `load_on_tooth` (a direction).
    The aligner wall presses INTO a face (contact force = -p·n), so a face is active when its outward normal
    opposes the desired load: n · F̂ < -cos(max_angle). Faces at/under the enamel (local z <= 0.05 mm) are excluded.
    The same shape gets different active faces for different loads: a shape is NOT tied to one movement.
    GEOMETRIC teaching logic (no contact mechanics, no friction, no pressure values)."""
    F = np.asarray(load_on_tooth, float); F /= np.linalg.norm(F)
    st = att.metadata["ck_site"]; P, n = np.array(st["point"]), np.array(st["n"])
    c = att.triangles_center
    above = (c - P) @ n > 0.05
    act = (att.face_normals @ F < -np.cos(np.radians(max_angle_deg))) & above
    if not act.any():
        return trimesh.Trimesh(), {"faces": 0, "area_mm2": 0.0}
    sub = att.submesh([np.where(act)[0]], append=True)
    sub.vertices = sub.vertices + sub.vertex_normals * lift
    return sub, {"faces": int(act.sum()), "area_mm2": round(float(att.area_faces[act].sum()), 2),
                 "load_dir": F.round(3).tolist(), "level": "ILLUSTRATIVE (geometric)"}
