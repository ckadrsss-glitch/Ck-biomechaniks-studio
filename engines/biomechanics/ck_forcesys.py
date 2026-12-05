"""CK Biomechanics Engine — force-system geometry and rigid-body bookkeeping for visualisation.

Levels (legacy ck-scientific-validation): ILLUSTRATIVE (schematic) -> STATICS (moments / M:F computed)
-> SIMULATION (validated FEA; not provided here). Nothing in this module is a simulation, and no stress
maps are produced. Detailed statics live in the legacy skill ck-orthodontic-biomechanics
(ck_statics.py); this module draws what those numbers say and enforces the rule that a single crown
force without a counter-moment must not be shown as bodily movement.

Meshes: force arrow (solid shaft + cone), moment arc (curved arrow around the axis), CR / CRot marker,
dashed trajectory (dashes, to differ from solid force arrows — legacy BRAND_GUIDE).
Colours from config/brand.json (active semantic palette).
"""
from __future__ import annotations

import sys
from dataclasses import dataclass
from pathlib import Path

import numpy as np
import trimesh

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "common"))
import ck_common as C  # noqa: E402

ROLE_COLOR = {  # semantic role -> palette key
    "target": "target_force_movement", "undesired": "undesired_effect", "anchorage": "anchorage_segment",
    "moment": "moment", "reaction": "reaction_force", "neutral": "neutral", "cr": "centre_of_resistance",
    "crot": "centre_of_rotation", "ghost": "planned_ghost", "contact": "contact_area", "anchorage_tint": "anchorage_tint",
}


def color(role: str) -> str:
    return C.palette()[ROLE_COLOR[role]]


def _tag(m: trimesh.Trimesh, kind: str, role: str, **meta) -> trimesh.Trimesh:
    rgb = np.array(C.hex_to_rgb01(color(role)) + (1.0,))
    m.visual.face_colors = (rgb * 255).astype(np.uint8)
    m.metadata.update({"ck_kind": kind, "ck_role": role, "ck_color": color(role), **meta})
    return m


def arrow(tail, vec, role="target", shaft_r=0.25, head_r=0.6, head_len=1.6, sections=32) -> trimesh.Trimesh:
    """Solid arrow from `tail` along `vec`; length = |vec| in scene units (scale forces explicitly)."""
    v = np.asarray(vec, float); L = float(np.linalg.norm(v))
    if L < 1e-9:
        raise ValueError("zero-length arrow")
    head_len = min(head_len, 0.45 * L)
    shaft = trimesh.creation.cylinder(radius=shaft_r, height=L - head_len, sections=sections)
    shaft.apply_translation([0, 0, (L - head_len) / 2])
    head = trimesh.creation.cone(radius=head_r, height=head_len, sections=sections)
    head.apply_translation([0, 0, L - head_len])
    m = trimesh.util.concatenate([shaft, head])
    m.apply_transform(trimesh.geometry.align_vectors([0, 0, 1], v / L))
    m.apply_translation(tail)
    return _tag(m, "force_arrow", role, length=L)


def moment_arc(center, axis, radius=3.0, sweep_deg=270.0, role="moment", tube_r=0.2, head_r=0.5,
               head_len=1.2, start_dir=None, segments=64) -> trimesh.Trimesh:
    """Curved arrow around `axis` (right-hand rule gives the sense of the moment)."""
    a = np.asarray(axis, float); a /= np.linalg.norm(a)
    s = np.asarray(start_dir if start_dir is not None else np.cross(a, [1, 0, 0]), float)
    if np.linalg.norm(s) < 1e-6:
        s = np.cross(a, [0, 1, 0])
    s -= np.dot(s, a) * a; s /= np.linalg.norm(s)
    b = np.cross(a, s)
    head_ang = head_len / radius
    ang = np.linspace(0, np.radians(sweep_deg) - head_ang, segments)
    path = np.array([center + radius * (np.cos(t) * s + np.sin(t) * b) for t in ang])
    # tube by stacked cylinders between consecutive points
    tubes = []
    for p0, p1 in zip(path[:-1], path[1:]):
        seg = trimesh.creation.cylinder(radius=tube_r, segment=[p0, p1], sections=16)
        tubes.append(seg)
    end = path[-1]; tangent = -np.sin(ang[-1]) * s + np.cos(ang[-1]) * b
    head = trimesh.creation.cone(radius=head_r, height=head_len, sections=24)
    head.apply_transform(trimesh.geometry.align_vectors([0, 0, 1], tangent))
    head.apply_translation(end)
    m = trimesh.util.concatenate(tubes + [head])
    return _tag(m, "moment_arc", role, sweep_deg=sweep_deg)


def marker(point, role="cr", r=0.6) -> trimesh.Trimesh:
    m = trimesh.creation.icosphere(subdivisions=2, radius=r)
    m.apply_translation(point)
    return _tag(m, "marker", role)


def dashed_path(points, role="target", r=0.12, dash=0.8, gap=0.6) -> trimesh.Trimesh:
    """Dashed trajectory (dashes distinguish movement paths from solid force arrows)."""
    pts = np.asarray(points, float)
    seglen = np.linalg.norm(np.diff(pts, axis=0), axis=1)
    s = np.r_[0, np.cumsum(seglen)]
    pieces, t = [], 0.0
    while t + dash <= s[-1]:
        a = np.array([np.interp(t, s, pts[:, i]) for i in range(3)])
        b = np.array([np.interp(t + dash, s, pts[:, i]) for i in range(3)])
        pieces.append(trimesh.creation.cylinder(radius=r, segment=[a, b], sections=12))
        t += dash + gap
    return _tag(trimesh.util.concatenate(pieces), "trajectory", role)


# ---- Phase 1 (biomechanics V2) ----------------------------------------------------------------------
def moment_arc_from(M, center, radius=3.0, sweep_deg=240.0, role="moment", start_dir=None, **kw):
    """Moment arc whose sense is taken FROM the moment vector (right-hand rule), so the drawn rotation can never
    contradict the computed moment. Raises on a zero moment."""
    M = np.asarray(M, float)
    if np.linalg.norm(M) < 1e-9:
        raise ValueError("zero moment: nothing to draw")
    m = moment_arc(center, M / np.linalg.norm(M), radius, sweep_deg, role, start_dir=start_dir, **kw)
    m.metadata["ck_moment_axis"] = (M / np.linalg.norm(M)).tolist()
    return m


def couple(center, force_dir, arm_dir, separation=6.0, length=6.0, role="moment", **kw):
    """Pure couple: two equal, opposite, parallel arrows `separation` apart (along arm_dir), centred on `center`.
    Returns (mesh, moment vector per unit force) so the caller can check M = d × F."""
    f = np.asarray(force_dir, float); f /= np.linalg.norm(f)
    a = np.asarray(arm_dir, float); a = a - f * (a @ f); a /= np.linalg.norm(a)
    p1 = np.asarray(center, float) + a * separation / 2; p2 = np.asarray(center, float) - a * separation / 2
    m1 = arrow(p1 - f * length / 2, f * length, role, **kw)
    m2 = arrow(p2 + f * length / 2, -f * length, role, **kw)
    M = np.cross(p1 - p2, f)                                   # moment of the couple per unit force
    m = trimesh.util.concatenate([m1, m2])
    return _tag(m, "couple", role, moment_per_N=M.tolist()), M


def crot_marker(point, view_normal, r=1.1, tube=0.16, role="crot") -> trimesh.Trimesh:
    """Centre of ROTATION: ring + cross facing the camera (white), visually distinct from the CR sphere."""
    n = np.asarray(view_normal, float); n /= np.linalg.norm(n)
    ring = trimesh.creation.torus(major_radius=r, minor_radius=tube, major_sections=48, minor_sections=12)
    ring.apply_transform(trimesh.geometry.align_vectors([0, 0, 1], n))
    u = np.cross(n, [0, 0, 1.0]) if abs(n[2]) < 0.9 else np.cross(n, [1.0, 0, 0]); u /= np.linalg.norm(u)
    v = np.cross(n, u)
    bars = [trimesh.creation.cylinder(radius=tube * 0.8, segment=[-d * r * 0.7, d * r * 0.7], sections=10) for d in (u, v)]
    m = trimesh.util.concatenate([ring] + bars)
    m.apply_translation(point)
    return _tag(m, "crot_marker", role)


def contact_patch(mesh: trimesh.Trimesh, vertex_mask, lift=0.03, role="contact") -> trimesh.Trimesh:
    """Faces of `mesh` whose three vertices are in `vertex_mask`, lifted `lift` mm along the normals so the patch
    sits just above the surface (display of a GEOMETRIC contact/overlap area, not a pressure map)."""
    keep = np.all(np.asarray(vertex_mask)[mesh.faces], axis=1)
    if not keep.any():
        return trimesh.Trimesh()
    sub = mesh.submesh([np.where(keep)[0]], append=True)
    sub.vertices = sub.vertices + sub.vertex_normals * lift
    return _tag(sub, "contact_patch", role)


def view_angle_deg(vec, cam_loc, target) -> float:
    """Angle between a vector and the camera's optical axis (0 = along the axis, unreadable on screen)."""
    v = np.asarray(vec, float); d = np.asarray(target, float) - np.asarray(cam_loc, float)
    c = abs(v @ d) / (np.linalg.norm(v) * np.linalg.norm(d))
    return float(np.degrees(np.arccos(np.clip(c, 0, 1))))


def assert_readable(vec, cam_loc, target, min_deg=35.0, name="arrow"):
    """Phase 1 §5: an arrow must not run along the optical axis; refuse a camera that hides its direction."""
    a = view_angle_deg(vec, cam_loc, target)
    if a < min_deg:
        raise ValueError(f"{name}: {a:.0f}° to the optical axis (< {min_deg}°) — direction unreadable; move the camera")
    return a


# ---------------------------------------------------------------------------------------------------
# Rigid-body bookkeeping (STATICS level). Units: N, mm, N·mm.
# ---------------------------------------------------------------------------------------------------
@dataclass
class Load:
    point: np.ndarray   # application point (mm)
    force: np.ndarray   # N

    def moment_about(self, c) -> np.ndarray:
        return np.cross(self.point - np.asarray(c, float), self.force)


def resultant(loads, couples=(), about=(0, 0, 0)):
    """Net force (N) and net moment (N·mm) about a point; couples are free moments (N·mm vectors)."""
    F = np.sum([l.force for l in loads], axis=0) if loads else np.zeros(3)
    M = np.sum([l.moment_about(about) for l in loads], axis=0) if loads else np.zeros(3)
    for cpl in couples:
        M = M + np.asarray(cpl, float)
    return F, M


def classify_movement(F, M_cr, tol=1e-6) -> str:
    """Qualitative movement type from the net system at the centre of resistance (2D teaching logic):
    F≠0, M=0 -> translation (bodily); F≠0, M≠0 -> tipping / controlled tipping / root movement depending
    on M:F; F=0, M≠0 -> pure rotation about the CR. Used to block wrong depictions, not to predict
    clinical outcomes."""
    f, m = np.linalg.norm(F), np.linalg.norm(M_cr)
    if f < tol and m < tol:
        return "equilibrium"
    if f < tol:
        return "pure_rotation_about_cr"
    if m < tol * max(1.0, f):
        return "translation"
    return "rotation_plus_translation"


def assert_depiction(intended: str, F, M_cr):
    """Guard: refuse to animate 'bodily' movement when the drawn force system does not produce it."""
    got = classify_movement(F, M_cr)
    if intended == "bodily" and got != "translation":
        raise ValueError(
            f"force system gives '{got}', not bodily movement: add a counter-moment (M:F) or change the depiction")
    return got


def stage_plan(total, per_stage_max) -> list[float]:
    """Cumulative per-stage targets for sequential aligners (linear staging). Values are the PLAN; the
    per-stage limit must come from the film's evidence file, not from this function."""
    total = float(total); n = int(np.ceil(abs(total) / per_stage_max - 1e-9)) or 1
    return [total * (i + 1) / n for i in range(n)]


def selftest() -> int:
    ok = True
    def check(name, cond, extra=""):
        nonlocal ok
        print(("PASS " if cond else "FAIL ") + name + (f"  {extra}" if extra else "")); ok &= bool(cond)
    a = arrow([0, 0, 0], [0, 0, 10]); check("arrow mesh", len(a.faces) > 0 and abs(a.bounds[1, 2] - 10) < 1e-6)
    m = moment_arc([0, 0, 0], [0, 1, 0]); check("moment arc mesh", len(m.faces) > 0)
    cr = np.array([0.0, 10.0, 0.0])
    single = [Load(np.array([0.0, 0.0, 0.0]), np.array([0.0, 0.0, -1.0]))]     # crown force, CR 10 mm apical
    F, M = resultant(single, about=cr)
    check("single crown force -> moment at CR", np.isclose(np.linalg.norm(M), 10.0), f"|M|={np.linalg.norm(M):.1f} N·mm")
    try:
        assert_depiction("bodily", F, M); check("guard blocks bodily depiction w/o counter-moment", False)
    except ValueError:
        check("guard blocks bodily depiction w/o counter-moment", True)
    F2, M2 = resultant(single, couples=[-M], about=cr)
    check("force + counter-moment (M:F = 10 mm) -> translation", assert_depiction("bodily", F2, M2) == "translation")
    check("stage plan", stage_plan(1.0, 0.25) == [0.25, 0.5, 0.75, 1.0])
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(selftest())
