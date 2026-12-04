"""CK Dental Anatomy Engine.

Sources (never invented geometry):
  * legacy ck-assets (Z-Anatomy, CC BY-SA 4.0): 28 validated teeth + dentition.glb in the skull frame
    (mm; +X patient left, +Y superior, +Z anterior). Third molars are NOT in this source.
  * dental-scope (BodyParts3D, CC BY-SA 2.1 JP): 32 teeth with layered internal anatomy
    (enamel / dentin / cementum / PDL / pulp). Internal layers are MODELED approximations
    (provenance "modeled"), third molars are DERIVED copies — label both as schematic on screen.

Every tooth is an independent object with its own tooth frame
(origin = occlusal end of the long axis, +Y toward the apex, +X distal, +Z buccal — legacy convention)
and can be translated, tipped, torqued and rotated about any centre of rotation.

The centre of resistance is deliberately NOT stored in the library (legacy rule: only with a cited
source). Callers pass it explicitly together with its evidence level.

    python3 ck_anatomy.py info            # list teeth and sources
    python3 ck_anatomy.py selftest
"""
from __future__ import annotations

import json
import sys
from dataclasses import dataclass, field
from pathlib import Path

import numpy as np
import trimesh

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "common"))
import ck_common as C  # noqa: E402

UPPER = [17, 16, 15, 14, 13, 12, 11, 21, 22, 23, 24, 25, 26, 27]
LOWER = [47, 46, 45, 44, 43, 42, 41, 31, 32, 33, 34, 35, 36, 37]
ALL28 = UPPER + LOWER
ALL32 = [18] + UPPER + [28] + [48] + LOWER + [38]


def fdi_name(fdi: int) -> str:
    q, n = divmod(int(fdi), 10)
    jaw = "upper" if q in (1, 2) else "lower"
    side = "right" if q in (1, 4) else "left"
    names = {1: "central incisor", 2: "lateral incisor", 3: "canine", 4: "first premolar",
             5: "second premolar", 6: "first molar", 7: "second molar", 8: "third molar"}
    return f"{jaw} {side} {names[n]}"


def rotation_about(axis: np.ndarray, deg: float, point: np.ndarray) -> np.ndarray:
    return trimesh.transformations.rotation_matrix(np.radians(deg), axis / np.linalg.norm(axis), point)


@dataclass
class Tooth:
    """One independently controllable tooth. `rest` maps tooth-local -> world at rest; `pose` is a world delta."""
    fdi: int
    mesh_local: trimesh.Trimesh          # in the tooth frame, mm
    rest: np.ndarray                     # 4x4 local -> world
    cej_y_mm: float | None = None        # estimated CEJ level along +Y (tooth frame); None if unknown
    provenance: str = "source"
    source: str = ""
    pose: np.ndarray = field(default_factory=lambda: np.eye(4))
    render: dict = field(default_factory=lambda: {"opacity": 1.0, "material": "natural_enamel"})

    # ---- frame -------------------------------------------------------------------------------------
    @property
    def matrix(self) -> np.ndarray:
        return self.pose @ self.rest

    def frame(self) -> dict:
        """Tooth frame in world coordinates (unit axes; the mirror sign of quadrants 1/3 is removed)."""
        M = self.matrix
        ax = {k: M[:3, i] / np.linalg.norm(M[:3, i]) for i, k in enumerate(("distal", "apical", "buccal"))}
        return {"origin": M[:3, 3].copy(), **ax}

    def point(self, local_xyz) -> np.ndarray:
        return (self.matrix @ np.r_[np.asarray(local_xyz, float), 1.0])[:3]

    def axis_point(self, y_mm: float) -> np.ndarray:
        """Point on the long axis y_mm toward the apex from the occlusal end."""
        return self.point([0.0, y_mm, 0.0])

    @property
    def length_mm(self) -> float:
        return float(self.mesh_local.bounds[1, 1] - self.mesh_local.bounds[0, 1])

    # ---- geometry ----------------------------------------------------------------------------------
    def mesh(self) -> trimesh.Trimesh:
        m = self.mesh_local.copy()
        M = self.matrix
        m.apply_transform(M)   # trimesh flips the winding itself for mirrored (det<0) quadrants
        return m

    def crown(self, extra_mm: float = 0.0) -> trimesh.Trimesh:
        """Crown part above the estimated CEJ (+extra_mm toward the apex). Needs cej_y_mm."""
        if self.cej_y_mm is None:
            raise ValueError(f"tooth {self.fdi}: CEJ unknown")
        y = self.cej_y_mm + extra_mm
        f = self.frame()
        return halfspace_cut(self.mesh(), self.axis_point(y), -f["apical"])

    # ---- movement (all in degrees / mm, in the tooth's own frame) -----------------------------------
    def translate(self, distal=0.0, apical=0.0, buccal=0.0) -> "Tooth":
        f = self.frame()
        d = distal * f["distal"] + apical * f["apical"] + buccal * f["buccal"]
        T = np.eye(4); T[:3, 3] = d
        self.pose = T @ self.pose
        return self

    def rotate(self, kind: str, deg: float, about: np.ndarray | None = None) -> "Tooth":
        """kind: 'tip' (angulation, about the buccal axis), 'torque' (about the mesiodistal axis),
        'rotation' (about the long axis). `about` = centre of rotation in world coords
        (default: occlusal end of the long axis)."""
        f = self.frame()
        axis = {"tip": f["buccal"], "torque": f["distal"], "rotation": f["apical"]}[kind]
        p = f["origin"] if about is None else np.asarray(about, float)
        self.pose = rotation_about(axis, deg, p) @ self.pose
        return self

    def reset(self) -> "Tooth":
        self.pose = np.eye(4)
        return self


def halfspace_cut(mesh: trimesh.Trimesh, origin, normal) -> trimesh.Trimesh:
    """Keep the part of a watertight mesh on the +normal side of the plane, capped (manifold3d boolean)."""
    n = np.asarray(normal, float); n /= np.linalg.norm(n)
    size = float(np.max(mesh.extents)) * 4 + 10.0
    box = trimesh.creation.box(extents=[size, size, size])
    box.apply_translation([0, 0, size / 2])                      # -Z face on z=0
    box.apply_transform(trimesh.geometry.align_vectors([0, 0, 1], n))
    box.apply_translation(np.asarray(origin, float))
    return trimesh.boolean.intersection([mesh, box], engine="manifold", check_volume=False)


def open_slice(mesh: trimesh.Trimesh, origin, normal) -> trimesh.Trimesh:
    """Uncapped cut for open (non-watertight) meshes such as bone shells and gingiva (no shapely needed)."""
    v, f = trimesh.intersections.slice_faces_plane(mesh.vertices, mesh.faces, plane_normal=normal, plane_origin=origin)[:2]
    return trimesh.Trimesh(v, f, process=False)


def section(mesh: trimesh.Trimesh, origin, normal) -> tuple[trimesh.Trimesh, np.ndarray]:
    """Anatomical cut: returns (kept half with cap, outline segments (n,2,3))."""
    kept = halfspace_cut(mesh, origin, normal)
    segments = trimesh.intersections.mesh_plane(mesh, plane_normal=normal, plane_origin=origin)
    return kept, segments


# ----------------------------------------------------------------------------------------------------
# Legacy Z-Anatomy dentition
# ----------------------------------------------------------------------------------------------------
def _tooth_manifest(fdi: int) -> dict:
    return json.loads((C.LEGACY_ASSETS / f"anatomy/teeth/zanatomy/{fdi}/manifest.json").read_text())


def load_legacy_dentition(teeth=ALL28) -> dict[int, Tooth]:
    """28 teeth (specimen size) placed as in the Z-Anatomy skull. Third molars do not exist in this source."""
    C.require_legacy()
    dent_dir = C.LEGACY_ASSETS / "anatomy/dentition/zanatomy"
    man = json.loads((dent_dir / "manifest.json").read_text())
    out = {}
    for fdi in teeth:
        if str(fdi) not in man["placements"]:
            raise KeyError(f"tooth {fdi} is not in the legacy dentition (third molars are absent from the source)")
        pl = man["placements"][str(fdi)]
        M = np.array(pl["matrix_local_to_skull_row_major"], float).reshape(4, 4)
        lib = (dent_dir / pl["library_file"]).resolve()
        local = trimesh.load(lib, force="mesh", process=False)
        tm = _tooth_manifest(fdi)
        v = tm["validation"]
        cej = None
        if v.get("crown_height_est_mm"):
            spec = tm["files"]["specimen"]["dims"]["y_length_mm"]
            cal = tm["files"]["calibrated"]["dims"]["y_length_mm"]
            cej = float(v["crown_height_est_mm"]) * spec / cal   # estimate (legacy: "CEJ is estimated")
        out[fdi] = Tooth(fdi=fdi, mesh_local=local, rest=M, cej_y_mm=cej,
                         provenance="source", source=f"ck-assets tooth/zanatomy/{fdi} ({v['status']})")
    return out


def load_legacy_tooth(fdi: int, variant: str = "calibrated") -> Tooth:
    """A single library tooth in its own frame (rest = identity)."""
    C.require_legacy()
    tm = _tooth_manifest(fdi)
    f = tm["files"][variant]["file"]
    local = trimesh.load(C.LEGACY_ASSETS / f"anatomy/teeth/zanatomy/{fdi}/{f}", force="mesh", process=False)
    cej = tm["validation"].get("crown_height_est_mm")
    if cej and variant == "specimen":
        cej = cej * tm["files"]["specimen"]["dims"]["y_length_mm"] / tm["files"]["calibrated"]["dims"]["y_length_mm"]
    return Tooth(fdi=fdi, mesh_local=local, rest=np.eye(4), cej_y_mm=cej,
                 source=f"ck-assets tooth/zanatomy/{fdi}/{variant} ({tm['validation']['status']})")


# ----------------------------------------------------------------------------------------------------
# dental-scope layered anatomy (fetched by scripts/fetch_assets.sh)
# ----------------------------------------------------------------------------------------------------
DS_DIR = C.THIRD_PARTY / "dental-scope" / "decoded"
LAYER_PROVENANCE = {"enamel": "modeled", "dentin": "modeled", "cementum": "modeled", "pdl": "modeled",
                    "pulp": "modeled", "canal": "modeled"}


def _require_ds():
    if not (DS_DIR / "core.glb").exists():
        raise SystemExit("dental-scope assets missing. Run: bash scripts/fetch_assets.sh dental-scope")


def _scene_meshes(path: Path) -> dict[str, trimesh.Trimesh]:
    """Meshes of a glTF scene with node transforms applied (dental-scope is quantized: raw vertices are ints)."""
    s = trimesh.load(path, process=False)
    out = {}
    for node in s.graph.nodes_geometry:
        T, gname = s.graph[node]
        m = s.geometry[gname].copy()
        m.apply_transform(T)
        out[gname] = m
    return out


def ds_unit_scale() -> float:
    """dental-scope stores a cm frame; return the factor to mm, verified from the central incisor length."""
    m = _scene_meshes(DS_DIR / "core.glb")["tooth-11"]
    ext = float(np.max(m.extents))
    return 10.0 if ext < 5.0 else 1.0


def load_layered_tooth(fdi: int) -> dict[str, trimesh.Trimesh]:
    """Layers of one dental-scope tooth in mm, in the dental-scope dentition frame (Y-up)."""
    _require_ds()
    k = ds_unit_scale()
    layers = {}
    for name, m in _scene_meshes(DS_DIR / f"teeth/tooth-{fdi}.glb").items():
        m.apply_scale(k)
        layers[name.rsplit("-", 1)[0]] = m
    return layers


# Phase 1.1 §2 (owner request, clinical comparison outputs/anatomy_p11/sheet.png): the dental-scope crowns of premolars
# and molars show exaggerated, faceted cusp relief; the legacy Z-Anatomy teeth (same BodyParts3D lineage, calibrated
# to textbook means, validated manifests) are used instead, registered rigidly into the dental-scope frame so the
# dental-scope gingiva / bone / jaws stay usable. Third molars (absent from Z-Anatomy) stay dental-scope (derived).
DEFAULT_TEETH = "legacy"
TEETH_SOURCE = ""      # set by load_ds_context: provenance of the tooth meshes in the last context


def legacy_to_ds_transform(ctx: dict, arch: str) -> tuple[np.ndarray, float]:
    """Rigid transform (no scaling, no reflection) taking one legacy arch ('upper' 11–27 / 'lower' 31–47) onto the
    dental-scope teeth of that arch, fitted on the 14 tooth centroids; per arch, so the dental-scope occlusion and each
    arch's fit in its own gingiva are kept. Returns (4x4, rms mm)."""
    Q_ = (1, 2) if arch == "upper" else (3, 4)
    T = [q * 10 + i for q in Q_ for i in range(1, 8)]
    lg = load_legacy_dentition(T)
    P = np.array([lg[f].mesh().centroid for f in T]); Q = np.array([ctx[f"tooth-{f}"].centroid for f in T])
    M, _, cost = trimesh.registration.procrustes(P, Q, reflection=False, scale=False, return_cost=True)
    return M, float(np.sqrt(cost / len(T)))


def load_ds_context(teeth: str | None = None) -> dict[str, trimesh.Trimesh]:
    """Gingiva, alveolar processes, jaws, condyles and the 32 whole-tooth meshes (mm).
    teeth: 'legacy' (default since Phase 1.1: Z-Anatomy teeth 11–47 registered into this frame) or 'ds'."""
    _require_ds()
    k = ds_unit_scale()
    out = _scene_meshes(DS_DIR / "core.glb")
    for m in out.values():
        m.apply_scale(k)
    if (teeth or DEFAULT_TEETH) == "legacy":
        fits = {a: legacy_to_ds_transform(out, a) for a in ("upper", "lower")}
        for f, t in load_legacy_dentition().items():
            m = t.mesh(); m.apply_transform(fits["upper" if f < 30 else "lower"][0])
            out[f"tooth-{f}"] = m
        global TEETH_SOURCE
        TEETH_SOURCE = ("legacy Z-Anatomy (CC BY-SA 4.0) registered rigidly per arch into dental-scope, centroid rms "
                        f"upper {fits['upper'][1]:.2f} / lower {fits['lower'][1]:.2f} mm")
    else:
        TEETH_SOURCE = "dental-scope (BodyParts3D, CC BY-SA 2.1 JP)"
    return out


def load_ds_dentition(teeth=None, ctx: dict | None = None, clean_mm: float = 0.002) -> dict[int, Tooth]:
    """dental-scope teeth as `Tooth` objects (Phase 1): the same atlas teeth as the V2 anatomy views, so aligners,
    attachments and movements sit on the dentition the clinical view shows.
    Frame: apical = long axis (SVD) toward the apex; buccal = horizontal direction from the arch centre;
    distal = away from the midline. CEJ = 95th percentile of the modeled enamel layer's extent along the axis
    (dental-scope enamel is MODELED, so the CEJ is an approximation, but anatomically placed, unlike the legacy
    crown-height estimate). Coincident vertices are merged (the dark-speck defect, see LESSONS_LEARNED)."""
    ctx = ctx or load_ds_context()
    teeth = list(teeth or [int(k.split("-")[1]) for k in ctx if k.startswith("tooth-")])
    out = {}
    for fdi in teeth:
        m = ctx[f"tooth-{fdi}"].copy()
        if clean_mm:
            m.merge_vertices(digits_vertex=int(-np.log10(clean_mm)))
        upper = fdi // 10 in (1, 2)
        arch = [ctx[k].centroid for k in ctx if k.startswith("tooth-") and (int(k[6]) in (1, 2)) == upper]
        centre = np.mean(arch, 0)
        up = np.array([0, 1.0, 0]) if upper else np.array([0, -1.0, 0])
        ax = np.linalg.svd(m.vertices - m.vertices.mean(0))[2][0]
        apical = ax * np.sign(ax @ up)
        c = m.centroid
        radial = c - centre; radial[1] = 0
        buccal = radial - apical * (radial @ apical); buccal /= np.linalg.norm(buccal)
        distal = np.cross(apical, buccal)
        q = (1, 2) if upper else (4, 3)
        mid = (ctx[f"tooth-{q[0]}1"].centroid + ctx[f"tooth-{q[1]}1"].centroid) / 2
        if distal @ (c - mid) < 0:                            # distal = away from the central-incisor midpoint
            distal = -distal
        h = (m.vertices - c) @ apical
        origin = c + apical * h.min()                         # occlusal end of the long axis
        R = np.eye(4); R[:3, 0], R[:3, 1], R[:3, 2], R[:3, 3] = distal, apical, buccal, origin
        local = m.copy(); local.apply_transform(np.linalg.inv(R))
        cej = None
        try:
            en = load_layered_tooth(fdi)["enamel"].vertices
            cej = float(np.percentile((en - origin) @ apical, 95))
        except Exception:  # noqa: BLE001
            pass
        out[fdi] = Tooth(fdi=fdi, mesh_local=local, rest=R, cej_y_mm=cej, provenance="source",
                         source=f"tooth-{fdi}: {TEETH_SOURCE or 'dental-scope'}; CEJ from dental-scope modeled enamel")
    return out


# ----------------------------------------------------------------------------------------------------
def selftest() -> int:
    ok = True
    def check(name, cond, detail=""):
        nonlocal ok
        print(("PASS " if cond else "FAIL ") + name + (f"  {detail}" if detail else ""))
        ok &= bool(cond)

    t = load_legacy_tooth(11)
    check("single tooth loads, watertight", t.mesh().is_watertight, f"length {t.length_mm:.1f} mm")
    check("incisor length plausible (20-27 mm)", 20 < t.length_mm < 27)
    d = load_legacy_dentition()
    check("28 teeth loaded", len(d) == 28)
    check("all teeth watertight, positive volume", all(x.mesh().is_volume and x.mesh().volume > 0 for x in d.values()))
    m11 = d[11]
    p0 = m11.mesh().centroid.copy()
    m11.translate(buccal=1.0)
    moved = np.linalg.norm(m11.mesh().centroid - p0)
    check("translate 1 mm buccal", abs(moved - 1.0) < 1e-6, f"{moved:.4f}")
    others_still = np.allclose(d[21].mesh().centroid, load_legacy_dentition([21])[21].mesh().centroid)
    check("other teeth unaffected", others_still)
    m11.reset()
    apex_before = m11.axis_point(m11.length_mm)
    cr = m11.axis_point(m11.length_mm * 0.6)      # illustrative CR only for the test
    m11.rotate("torque", 10, about=cr)
    check("rotation about CR keeps CR fixed", np.allclose(m11.axis_point(m11.length_mm * 0.6), cr, atol=1e-6))
    check("apex moved under torque", np.linalg.norm(m11.axis_point(m11.length_mm) - apex_before) > 0.5)
    m11.reset()
    crown = m11.crown()
    check("crown split at estimated CEJ", crown.is_watertight and crown.volume < m11.mesh().volume)
    f = m11.frame()
    kept, outline = section(m11.mesh(), m11.axis_point(m11.length_mm * 0.5), f["distal"])
    check("anatomical section", kept.is_watertight and len(outline) > 10, f"{len(outline)} outline segments")
    return 0 if ok else 1


if __name__ == "__main__":
    cmd = sys.argv[1] if len(sys.argv) > 1 else "info"
    if cmd == "selftest":
        sys.exit(selftest())
    d = load_legacy_dentition()
    for fdi, t in d.items():
        print(f"{fdi}  {fdi_name(fdi):28s} {t.length_mm:5.1f} mm  CEJ~{t.cej_y_mm or 0:4.1f}  {t.source}")
