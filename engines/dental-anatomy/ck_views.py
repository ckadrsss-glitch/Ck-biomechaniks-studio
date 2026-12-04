"""CK anatomy view modes (Phase 1 §3): three independent ways to show the same dental-scope anatomy.

CLINICAL      natural dentition: crowns + gingiva; roots hidden (each tooth is trimmed on a plane inside the soft
              tissue, so no root ever pierces the gingiva in a clinical scene).
BIOMECHANICAL whole teeth + optional PDL + transparent alveolar bone / gingiva.
CUTAWAY       capped section of enamel, dentin, pulp, cementum, PDL and a SCHEMATIC alveolar bone block
              (cortical shell + trabecular core) generated around the root.

Every returned part is a dict(mesh, material, label, provenance) so a scene can be built and audited.
Provenance strings follow docs/ASSET_REGISTRY.md: source / derived / modeled / schematic.
"""
from __future__ import annotations

import sys
from pathlib import Path

import numpy as np
import trimesh
from scipy import ndimage

sys.path.insert(0, str(Path(__file__).resolve().parent))
import ck_anatomy as A  # noqa: E402

UPPER = [f"{q}{i}" for q in (1, 2) for i in range(1, 8)]
LOWER = [f"{q}{i}" for q in (3, 4) for i in range(1, 8)]


def _part(mesh, material, label, provenance, **opts):
    return dict(mesh=mesh, material=material, label=label, provenance=provenance, opts=opts)


def _gingiva_cut_height(tooth: trimesh.Trimesh, ging: trimesh.Trimesh, up: np.ndarray, margin=1.5) -> float:
    """Height (along `up`, pointing from crown to apex) of a plane hidden inside the gingiva over this tooth:
    the lower of the labial and lingual soft-tissue tops near the tooth, minus a margin."""
    c = tooth.centroid
    gv = ging.vertices
    radial = c.copy(); radial[1] = 0
    near = np.linalg.norm((gv - c)[:, [0, 2]], axis=1) < 4.5
    if near.sum() < 20:
        near = np.linalg.norm((gv - c)[:, [0, 2]], axis=1) < 7.0
    pts = gv[near]
    h = pts @ up
    # split labial / lingual by the side of the tooth axis (horizontal direction from arch centre)
    out_dir = np.array([c[0], 0, c[2] - 2.0]); out_dir /= np.linalg.norm(out_dir) + 1e-9
    side = (pts - c) @ out_dir
    tops = [h[side > 0].max() if (side > 0).any() else h.max(), h[side <= 0].max() if (side <= 0).any() else h.max()]
    return float(min(tops) - margin)


def _gingival_margin_height(tooth, ging, up) -> float:
    """Height (along `up`, crown→apex) of the gingival margin next to a tooth: the most occlusal soft-tissue
    vertices within 4.5 mm (XZ) of the tooth centroid (median of the lowest 5 %)."""
    gv = ging.vertices; c = tooth.centroid
    near = np.linalg.norm((gv - c)[:, [0, 2]], axis=1) < 4.5
    h = gv[near] @ up
    return float(np.median(np.sort(h)[: max(5, len(h) // 20)]))


def clinical(ctx: dict, arches=("upper", "lower"), clean=True, margin_mm=1.5) -> list[dict]:
    parts = []
    for arch in arches:
        teeth = UPPER if arch == "upper" else LOWER
        ging = ctx[f"gingiva-{arch}"]
        up = np.array([0, 1.0, 0]) if arch == "upper" else np.array([0, -1.0, 0])
        for t in teeth:
            m = ctx[f"tooth-{t}"]
            h = _gingiva_cut_height(m, ging, up, margin_mm)
            # keep the crown side: halfspace keeps +normal side; crown side is -up
            cut = A.halfspace_cut(m, up * h, -up)
            parts.append(_part(cut, "enamel", f"tooth {t}", "source (BodyParts3D via dental-scope); root trimmed "
                               f"{margin_mm} mm inside the gingiva for display", clean=clean))
            # the hidden root part fills exactly the channel it leaves in the soft-tissue shell: render it as
            # gingiva so the channel openings at the tissue edge read as closed tissue (display only)
            plug = A.halfspace_cut(m, up * h, up)
            if len(plug.faces):
                # stop the plug just under the tissue surface around its channel
                tv = m.vertices; th = tv @ up
                tip = tv[th > th.max() - 3.0].mean(0)
                gv = ging.vertices; gh = gv @ up
                rim = gv[(np.linalg.norm((gv - tip)[:, [0, 2]], axis=1) < 3.5) & (gh > h)]
                if len(rim) > 10:
                    # outer tissue surface around the opening. Phase 1 benchmark V2-A: the 70th percentile left the
                    # openings at the gingival border empty (dark holes / light specks); 96th reaches the surface.
                    h2 = float(np.percentile(rim @ up, 96)) - 0.15
                    if h2 > h + 0.2:
                        plug = A.halfspace_cut(plug, up * h2, -up)
                parts.append(_part(plug, "gingiva", f"root plug {t}", "display fill (tooth root, gingiva material)",
                                   clean=clean))
        parts.append(_part(ging, "gingiva", f"gingiva {arch}", "source + derived (dental-scope)", clean=clean))
    return parts


def biomechanical(ctx: dict, teeth=None, pdl_for=(), bone=True, gingiva_glass=False, clean=True,
                  envelope_mm=2.0, pitch=0.15) -> tuple[list[dict], dict]:
    """Whole teeth (roots visible) + optional modeled PDL + a SCHEMATIC transparent bone envelope generated around
    the shown roots only (the dental-scope alveolar process covers the whole arch with ragged borders, which ran off
    the 9:16 frame in the Phase 1 test). Crest: a plane 2 mm apical of the lowest gingival margin over the shown
    teeth (textbook ~1-2 mm below CEJ; schematic)."""
    teeth = [str(t) for t in (teeth or UPPER)]
    arch = "upper" if teeth[0][0] in "12" else "lower"
    up = np.array([0, 1.0, 0]) if arch == "upper" else np.array([0, -1.0, 0])
    info = {"teeth": teeth, "level": "bone SCHEMATIC, PDL modeled"}
    parts = [_part(ctx[f"tooth-{t}"], "enamel", f"tooth {t}", "source (BodyParts3D via dental-scope)", clean=clean)
             for t in teeth]
    for t in pdl_for:
        L = A.load_layered_tooth(int(t))
        if "pdl" in L:
            parts.append(_part(L["pdl"], "pdl", f"PDL {t}", "modeled (dental-scope, approximate)", clean=clean,
                               opacity=0.45))
    if bone:
        ging = ctx[f"gingiva-{arch}"]
        crest = max(_gingival_margin_height(ctx[f"tooth-{t}"], ging, up) for t in teeth) + 2.0
        solid = trimesh.boolean.union([ctx[f"tooth-{t}"] for t in teeth], engine="manifold")
        env = _voxel_envelope(solid, crest, up, pitch=pitch, envelope=envelope_mm)
        parts.append(_part(env, "bone_glass", "alveolar bone (schematic envelope)",
                           f"SCHEMATIC: {envelope_mm} mm envelope around the shown roots, crest plane", shadow=False))
        info["bone"] = {"envelope_mm": envelope_mm, "crest_mm_below_margin": 2.0, "level": "SCHEMATIC"}
    if gingiva_glass:
        parts.append(_part(ctx[f"gingiva-{arch}"], "gingiva_glass", f"gingiva {arch}", "source + derived",
                           clean=clean, shadow=False))
    return parts, info


# ---- cutaway ------------------------------------------------------------------------------------------------
def _voxel_envelope(solid, crest_h, up, pitch=0.15, envelope=2.0, apex_pad=1.5):
    """Single closed schematic bone surface around `solid` (outer surface only; the solid is subtracted)."""
    outer, _ = _voxel_shell_meshes(solid, crest_h, up, pitch=pitch, envelope=envelope, cortical=None,
                                   apex_pad=apex_pad)
    return outer


def _voxel_shell_meshes(solid_root: trimesh.Trimesh, crest_h: float, up: np.ndarray, pitch=0.1, envelope=2.6,
                        cortical=0.7, apex_pad=1.5):
    import pyvista as pv
    pad = envelope + 1.0
    vg = solid_root.voxelized(pitch).fill()                 # no rtree needed (ray-free voxel fill)
    lo = solid_root.bounds[0] - pad; hi = solid_root.bounds[1] + pad
    shape = np.ceil((hi - lo) / pitch).astype(int) + 1
    inside = np.zeros(shape, bool)
    idx = np.round((vg.points - lo) / pitch).astype(int)
    idx = idx[(idx >= 0).all(1) & (idx < shape).all(1)]
    inside[tuple(idx.T)] = True
    inside = ndimage.binary_closing(inside, iterations=1) | inside
    grid = np.stack(np.meshgrid(*[lo[i] + np.arange(shape[i]) * pitch for i in range(3)], indexing="ij"), -1)
    dist_out = ndimage.distance_transform_edt(~inside, sampling=pitch)        # distance from the root surface
    h = grid @ up
    below_crest = h >= crest_h                                                 # toward the apex
    beyond_apex = h <= h[inside].max() + apex_pad
    bone = (dist_out > 0) & (dist_out <= envelope) & below_crest & beyond_apex
    # cortical = outer shell of the bone volume
    if cortical is None:                      # envelope only: full bone volume incl. the root space
        cort, trab = bone | (inside & below_crest), None
    else:
        dist_in_bone = ndimage.distance_transform_edt(bone, sampling=pitch)
        cort = bone & (dist_in_bone <= cortical)
        trab = bone & ~cort

    def mesh_of(mask):
        img = pv.ImageData(dimensions=mask.shape, spacing=(pitch,) * 3, origin=lo)
        img.point_data["v"] = ndimage.gaussian_filter(mask.astype(np.float32), 0.7).ravel(order="F")
        s = img.contour([0.5], scalars="v", method="flying_edges").triangulate().clean()
        f = s.faces.reshape(-1, 4)[:, 1:]
        m = trimesh.Trimesh(np.asarray(s.points), f, process=True)
        # NOT fix_normals(): it re-orients the inner cavity of the cortical shell as a separate solid, which then
        # overlaps the trabecular core (z-fighting stripes in Phase 1 test). Flying edges orients all sheets
        # consistently; only a global flip may be needed.
        if m.volume < 0:
            m.invert()
        trimesh.smoothing.filter_taubin(m, lamb=0.5, nu=-0.53, iterations=15)   # voxel staircase (schematic mesh)
        return m
    return mesh_of(cort), (mesh_of(trab) if trab is not None else None)  # cortical shell (hollow) + trabecular core, no overlap


def cutaway(fdi: int, plane_normal=(1.0, 0, 0), clean=True, bone=True) -> tuple[list[dict], dict]:
    """Section through the long axis of one tooth (default: sagittal plane, normal = patient left-right).
    Returns (parts, info). Bone block is SCHEMATIC (cortical shell + trabecular core around the root).
    Always the dental-scope tooth: the layers (enamel, dentin, PDL, pulp) are dental-scope shells and must match it
    (Phase 1.1: the clinical default switched to legacy Z-Anatomy teeth)."""
    L = A.load_layered_tooth(fdi)
    whole = L["enamel"]
    o = trimesh.util.concatenate([m for m in L.values()]).centroid
    n = np.asarray(plane_normal, float); n /= np.linalg.norm(n)
    mat = {"enamel": "enamel", "dentin-coronal": "dentin", "dentin-radicular": "dentin", "cementum": "cementum",
           "pdl": "pdl", "pulp-chamber": "pulp", "canal-single": "pulp"}
    parts, info = [], {"layers": []}
    # dental-scope's nested shells leave ~34 mm³ of thin voids between them inside tooth 11 (measured with manifold
    # booleans: tooth − ∪layers). A section exposes the void walls as dark stripes. Dentin is therefore rebuilt as
    # tooth − (enamel ∪ cementum ∪ pulp ∪ canals): one void-free solid (derived), the other layers kept as modeled.
    try:
        T = A.load_ds_context(teeth="ds")[f"tooth-{fdi}"]
        hard = [L[k] for k in L if k not in ("dentin-coronal", "dentin-radicular", "pdl")]
        dent = trimesh.boolean.difference([T, trimesh.boolean.union(hard, engine="manifold")], engine="manifold")
        if dent.is_volume and dent.volume > 0:
            L = {k: v for k, v in L.items() if k not in ("dentin-coronal", "dentin-radicular")}
            L["dentin"] = dent
            info["dentin"] = "derived: tooth minus enamel/cementum/pulp/canal (fills inter-layer voids)"
    except Exception as e:                                  # keep the modeled shells if booleans are unavailable
        info["dentin"] = f"modeled shells (boolean failed: {e})"
    mat["dentin"] = "dentin"
    for name, m in L.items():
        cut = A.halfspace_cut(m, o, n) if m.is_volume else A.open_slice(m, o, n)
        parts.append(_part(cut, mat.get(name, "dentin"), name, "modeled (dental-scope, approximate)", clean=clean,
                           sharp_deg=40))
        info["layers"].append(name)
    if bone:
        up = np.array([0, 1.0, 0]) if fdi // 10 in (1, 2) else np.array([0, -1.0, 0])
        root = L.get("pdl") or L.get("cementum")
        # crest: ~1.5 mm apical of the enamel's cervical end (schematic; textbook range ~1-2 mm, see evidence)
        ev = L["enamel"].vertices @ up
        crest = float(ev.max()) + 1.5
        # the PDL is a hollow shell: voxel-filling it alone leaves the root interior "outside", and bone grew into
        # the root (Phase 1 test: 43 mm³ overlap). Use the SOLID tooth ∪ PDL and subtract it from the bone exactly.
        solid = trimesh.boolean.union([A.load_ds_context(teeth="ds")[f"tooth-{fdi}"]] + ([L["pdl"]] if "pdl" in L else []),
                                      engine="manifold")
        bone_all, trab = _voxel_shell_meshes(solid, crest, up)
        bone_all = trimesh.boolean.difference([bone_all, solid], engine="manifold")
        trab = trimesh.boolean.difference([trab, solid], engine="manifold")
        bone_cut = A.halfspace_cut(bone_all, o, n); trab_cut = A.halfspace_cut(trab, o, n)
        parts.append(_part(bone_cut, "cortical_bone", "alveolar bone (cortical)", "SCHEMATIC (generated envelope)",
                           sharp_deg=40))
        parts.append(_part(trab_cut, "trabecular_bone", "alveolar bone (trabecular)", "SCHEMATIC (generated core)",
                           mat={"base": "#CDB289"}, sharp_deg=40))
        info["bone"] = {"crest_offset_mm": 1.5, "envelope_mm": 2.6, "cortical_mm": 0.7, "level": "SCHEMATIC"}
    info["plane_origin"] = o.tolist(); info["plane_normal"] = n.tolist()
    ax = np.linalg.svd(whole.vertices - whole.vertices.mean(0))[2][0]
    info["tooth_axis"] = (ax * np.sign(ax[1])).tolist()          # for a camera 'up' along the long axis
    return parts, info


def add_to_scene(scene, parts):
    for p in parts:
        if p["mesh"] is None or len(p["mesh"].faces) == 0:
            continue
        o = dict(p["opts"])
        opacity = o.pop("opacity", 1.0)
        scene.add(p["mesh"], p["material"], opacity=opacity, **o)
    return scene
