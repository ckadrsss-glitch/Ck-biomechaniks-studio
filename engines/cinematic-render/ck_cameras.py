"""CK camera library (Phase 1): reusable, auto-fitted cameras for 9:16.

Why: Phase 0 cameras were hand-placed in the skull frame, where the occlusal plane is pitched ~12.8°, so arches looked
tilted, and anatomy ran into the top-line band. Here every camera is defined in the ARCH FRAME (origin on the occlusal
plane between the central incisors, +up = occlusal-plane normal toward the maxilla, +fwd = anterior, +left = patient
left) and its distance / aim are solved so the subject's projection fills a SAFE BOX of the 1080×1920 frame:

    x: 70 … 930 px (Reels right-side UI ~150 px)       y: 250 … 1380 px (top line ≤ 212 px, keyword rows ≥ 1420 px)

Blender camera model used for the fit: sensor 36 mm on the LARGER image side (sensor_fit AUTO → vertical in 9:16).

    cam = fit(preset("lateral_clinical", frame), points, box=SAFE_BOX)
    scene.render(..., **cam.render_kwargs())
"""
from __future__ import annotations

from dataclasses import dataclass, field

import numpy as np

W, H = 1080, 1920
SAFE_BOX = (70, 250, 930, 1380)            # x0, y0, x1, y1 in px (anatomy, when keyword rows are used)
SAFE_BOX_NO_TEXT = (70, 250, 930, 1660)    # anatomy-only plates (no lower-third text)
SENSOR_MM = 36.0


@dataclass
class ArchFrame:
    origin: np.ndarray
    up: np.ndarray
    fwd: np.ndarray
    left: np.ndarray

    def vec(self, fwd=0.0, up=0.0, left=0.0) -> np.ndarray:
        return self.fwd * fwd + self.up * up + self.left * left

    def point(self, fwd=0.0, up=0.0, left=0.0) -> np.ndarray:
        return self.origin + self.vec(fwd, up, left)


def arch_frame(ctx: dict) -> ArchFrame:
    """Occlusal plane from the occluding extremes of the 28 dental-scope teeth (upper: lowest 3 %, lower: highest 3 %)."""
    pts = []
    for q in (1, 2):
        for i in range(1, 8):
            up = ctx[f"tooth-{q}{i}"].vertices; lo = ctx[f"tooth-{q + 2}{i}"].vertices
            pts.append(up[up[:, 1] < np.percentile(up[:, 1], 3)].mean(0))
            pts.append(lo[lo[:, 1] > np.percentile(lo[:, 1], 97)].mean(0))
    P = np.array(pts); c = P.mean(0)
    n = np.linalg.svd(P - c)[2][2]; n *= np.sign(n[1])
    inc = (ctx["tooth-11"].vertices.mean(0) + ctx["tooth-21"].vertices.mean(0)) / 2
    o = inc - n * np.dot(inc - c, n)        # incisor midpoint projected onto the occlusal plane
    fwd = np.array([0, 0, 1.0]) - n * n[2]; fwd /= np.linalg.norm(fwd)
    left = np.cross(n, fwd); left /= np.linalg.norm(left)
    if left[0] < 0:
        left = -left
    return ArchFrame(o, n, fwd, left)


@dataclass
class Camera:
    location: np.ndarray
    target: np.ndarray
    lens_mm: float
    up: np.ndarray
    name: str = ""
    fstop: float | None = None
    report: dict = field(default_factory=dict)

    def render_kwargs(self) -> dict:
        return {"camera_loc": self.location, "target": self.target, "lens_mm": self.lens_mm, "fstop": self.fstop,
                "camera_up": self.up}


# ---- projection -----------------------------------------------------------------------------------------
def _basis(loc, tgt, up):
    f = tgt - loc; f = f / np.linalg.norm(f)
    r = np.cross(f, up); r /= np.linalg.norm(r)
    u = np.cross(r, f)
    return f, r, u


def project(points: np.ndarray, loc, tgt, up, lens_mm, w=W, h=H) -> np.ndarray:
    """Pixel coords (x right, y down) of world points for a perspective camera (sensor on the larger side)."""
    f, r, u = _basis(np.asarray(loc, float), np.asarray(tgt, float), np.asarray(up, float))
    d = points - loc
    z = d @ f
    k = lens_mm / SENSOR_MM * max(w, h)            # focal length in px
    x = w / 2 + k * (d @ r) / z
    y = h / 2 - k * (d @ u) / z
    return np.stack([x, y], 1)


def fit(cam: Camera, points: np.ndarray, box=SAFE_BOX, fill=0.94, iters=6) -> Camera:
    """Solve distance and aim so the projected bbox of `points` is centred in `box` and fills it (fill = fraction of
    the limiting box dimension). Direction and lens are kept; returns a new Camera with a QC report."""
    pts = np.asarray(points, float)
    if len(pts) > 6000:
        pts = pts[np.random.default_rng(0).choice(len(pts), 6000, replace=False)]
    loc, tgt, up = np.asarray(cam.location, float), np.asarray(cam.target, float), np.asarray(cam.up, float)
    view = (loc - tgt) / np.linalg.norm(loc - tgt)
    bx0, by0, bx1, by1 = box
    bw, bh = bx1 - bx0, by1 - by0
    bc = np.array([(bx0 + bx1) / 2, (by0 + by1) / 2])
    tgt = pts.mean(0)
    dist = np.linalg.norm(cam.location - cam.target)
    for _ in range(iters):
        loc = tgt + view * dist
        p = project(pts, loc, tgt, up, cam.lens_mm)
        pw, ph = np.ptp(p[:, 0]), np.ptp(p[:, 1])
        s = max(pw / (bw * fill), ph / (bh * fill))
        dist *= s
        loc = tgt + view * dist
        p = project(pts, loc, tgt, up, cam.lens_mm)
        pc = np.array([(p[:, 0].min() + p[:, 0].max()) / 2, (p[:, 1].min() + p[:, 1].max()) / 2])
        # shift the aim in the image plane so the bbox centre lands on the box centre
        f, r, u = _basis(loc, tgt, up)
        k = cam.lens_mm / SENSOR_MM * max(W, H)
        depth = np.dot(pts.mean(0) - loc, f)
        dpx = pc - bc
        tgt = tgt + r * (dpx[0] * depth / k) - u * (dpx[1] * depth / k)
    loc = tgt + view * dist
    p = project(pts, loc, tgt, up, cam.lens_mm)
    rep = {"bbox_px": [round(float(p[:, 0].min())), round(float(p[:, 1].min())), round(float(p[:, 0].max())),
                       round(float(p[:, 1].max()))], "box_px": list(box), "distance_mm": round(float(dist), 1)}
    rep["inside_box"] = bool(p[:, 0].min() >= box[0] - 2 and p[:, 1].min() >= box[1] - 2 and
                             p[:, 0].max() <= box[2] + 2 and p[:, 1].max() <= box[3] + 2)
    return Camera(loc, tgt, cam.lens_mm, up, cam.name, cam.fstop, rep)


# ---- presets (direction + lens in the arch frame; distance is solved by fit) --------------------------------
PRESETS = {
    # name: (view direction from subject to camera in arch frame (fwd, up, left), lens, camera-up in arch frame)
    "full_arch":            ((1.0, 0.05, -0.50), 85, (0, 1, 0)),
    "frontal_clinical":     ((1.0, 0.04, 0.0), 100, (0, 1, 0)),
    "lateral_clinical":     ((0.18, 0.02, -1.0), 100, (0, 1, 0)),     # patient's right side
    "occlusal_upper":       ((0.0, -1.0, 0.0), 85, (1, 0, 0)),        # looking up at the maxillary occlusal surface
    "occlusal_lower":       ((0.0, 1.0, 0.0), 85, (1, 0, 0)),
    "three_quarter":        ((0.75, 0.04, -0.66), 100, (0, 1, 0)),
    "single_tooth_macro":   ((1.0, 0.0, -0.12), 100, (0, 1, 0)),
    "attachment_macro":     ((0.82, 0.10, -0.57), 100, (0, 1, 0)),
    "aligner_contact_macro": ((0.62, 0.05, -0.78), 100, (0, 1, 0)),
    "anatomical_cutaway":   ((0.0, 0.0, -1.0), 85, (0, 1, 0)),        # perpendicular to a sagittal section plane
}


def preset(name: str, frame: ArchFrame, toward: np.ndarray | None = None, lens_mm: float | None = None,
           fstop: float | None = None) -> Camera:
    d, lens, up = PRESETS[name]
    v = frame.vec(*d); v /= np.linalg.norm(v)
    upv = frame.vec(*up); upv /= np.linalg.norm(upv)
    tgt = frame.origin if toward is None else np.asarray(toward, float)
    return Camera(tgt + v * 150.0, tgt, lens_mm or lens, upv, name, fstop)
