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
