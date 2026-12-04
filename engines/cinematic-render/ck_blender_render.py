"""CK Cinematic Render Engine — headless Blender 4.2 (bpy module) still renderer.

Run with the Blender venv (Python 3.11):
    .venv-blender/bin/python engines/cinematic-render/ck_blender_render.py scene.json

scene.json:
{
  "out": "outputs/benchmarks/A_plate.png",
  "resolution": [1080, 1920], "samples": 64, "lighting": "graphite" | "pearl",
  "transparent": true,                      # RGBA plate for the brand compositor (background added there)
  "camera": {"location": [x,y,z], "target": [x,y,z], "lens_mm": 85, "ortho_scale": null},
  "objects": [{"path": "x.ply", "material": "natural_enamel", "color": "#hex" (optional override),
               "opacity": 1.0, "smooth": true}]
}
Units: scene mm are scaled by 0.01 (1 mm = 1 cm Blender) so lights and DOF behave at macro scale.

Material values are a visual library (look development), not measured optical constants.
Lighting rigs follow the CK look: soft key + fill + cool rim, no bloom, no glow (BRAND_GUIDE).
"""
from __future__ import annotations

import json
import math
import sys
from pathlib import Path

import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[2]
S = 0.01  # mm -> Blender units

MATERIALS = {
    # name: principled inputs
    "natural_enamel": dict(base="#EEE8DA", rough=0.22, sss=0.12, sss_radius=(1.0, 0.8, 0.6), sss_scale=0.02, coat=0.25, ior=1.62),
    "dentin": dict(base="#E3C998", rough=0.55, sss=0.15, sss_radius=(1.0, 0.7, 0.5), sss_scale=0.02),
    "cementum": dict(base="#D6BF8E", rough=0.7),
    "pulp": dict(base="#B8504E", rough=0.6, sss=0.3, sss_radius=(1.0, 0.3, 0.2), sss_scale=0.02),
    "pdl": dict(base="#C07A82", rough=0.6, alpha=0.75),
    "gingiva": dict(base="#C76F6B", rough=0.45, sss=0.35, sss_radius=(1.0, 0.35, 0.25), sss_scale=0.03),
    "cortical_bone": dict(base="#E4D9C3", rough=0.6, sss=0.05, sss_scale=0.01),
    "trabecular_bone": dict(base="#D2BF98", rough=0.85),
    "clear_aligner_polymer": dict(base="#F4FAFC", rough=0.06, transmission=1.0, ior=1.50, coat=0.4, alpha=1.0),
    "composite_attachment": dict(base="#F3EEE2", rough=0.3, sss=0.05, sss_scale=0.01, coat=0.2),
    "stainless_steel": dict(base="#C9CDD2", rough=0.22, metal=1.0),
    "titanium": dict(base="#A9A49B", rough=0.35, metal=1.0),
    "elastic_rubber": dict(base="#9AA0A6", rough=0.6, sss=0.1, sss_scale=0.01),
    "semantic": dict(base="#FFFFFF", rough=0.35, emit=0.15),   # force arrows etc.; colour from object
    "ghost": dict(base="#9FE8E2", rough=0.4, alpha=0.28),
}

LIGHTING = {
    "graphite": dict(world="#0A1730", world_strength=0.35, key=(2000, "#FFF4E8"), fill=(600, "#DCE8FF"), rim=(1500, "#9CC4FF")),
    "pearl": dict(world="#ECEAE6", world_strength=0.9, key=(1500, "#FFF8F0"), fill=(700, "#FFFFFF"), rim=(700, "#E6EEFF")),
}


def hex_rgba(h, a=1.0):
    h = h.lstrip("#")
    srgb = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    lin = [c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in srgb]
    return (*lin, a)


def make_material(name, override_hex=None, opacity=1.0):
    spec = MATERIALS[name]
    mat = bpy.data.materials.new(f"ck_{name}_{override_hex or ''}")
    mat.use_nodes = True
    p = mat.node_tree.nodes["Principled BSDF"]
    base = override_hex or spec["base"]
    p.inputs["Base Color"].default_value = hex_rgba(base)
    p.inputs["Roughness"].default_value = spec.get("rough", 0.5)
    p.inputs["Metallic"].default_value = spec.get("metal", 0.0)
    p.inputs["IOR"].default_value = spec.get("ior", 1.45)
    if spec.get("sss"):
        p.inputs["Subsurface Weight"].default_value = spec["sss"]
        p.inputs["Subsurface Radius"].default_value = spec.get("sss_radius", (1, 0.5, 0.3))
        p.inputs["Subsurface Scale"].default_value = spec.get("sss_scale", 0.02)
    if spec.get("transmission"):
        p.inputs["Transmission Weight"].default_value = spec["transmission"]
    if spec.get("coat"):
        p.inputs["Coat Weight"].default_value = spec["coat"]
    if spec.get("emit"):
        p.inputs["Emission Color"].default_value = hex_rgba(base)
        p.inputs["Emission Strength"].default_value = spec["emit"]
    alpha = spec.get("alpha", 1.0) * opacity
    if alpha < 1.0:
        p.inputs["Alpha"].default_value = alpha
        mat.blend_method = "BLEND"
    return mat


def import_mesh(path: Path):
    before = set(bpy.data.objects)
    ext = path.suffix.lower()
    if ext == ".ply":
        bpy.ops.wm.ply_import(filepath=str(path))
    elif ext == ".obj":
        bpy.ops.wm.obj_import(filepath=str(path))
    elif ext == ".stl":
        bpy.ops.wm.stl_import(filepath=str(path))
    elif ext in (".glb", ".gltf"):
        bpy.ops.import_scene.gltf(filepath=str(path))
    else:
        raise ValueError(ext)
    new = [o for o in bpy.data.objects if o not in before and o.type == "MESH"]
    for o in new:
        o.scale = (S, S, S)
        if ext in (".ply", ".obj", ".stl"):
            o.rotation_euler = (0, 0, 0)
    return new


def area_light(name, energy, color, loc, target, size, dist_mm=120.0):
    data = bpy.data.lights.new(name, type="AREA")
    # scaled for the 0.01 scene; normalised by distance^2 so exposure is constant for macro and wide shots
    data.energy = energy * S * S * 100 * (dist_mm / 120.0) ** 2
    data.color = hex_rgba(color)[:3]
    data.size = size
    obj = bpy.data.objects.new(name, data)
    bpy.context.scene.collection.objects.link(obj)
    obj.location = loc
    look_at(obj, target)
    return obj


def look_at(obj, target):
    d = Vector(target) - obj.location
    obj.rotation_euler = d.to_track_quat("-Z", "Y").to_euler()


def build(spec: dict) -> Path:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    sc.cycles.device = "CPU"
    sc.cycles.samples = int(spec.get("samples", 64))
    sc.cycles.use_denoising = True
    try:
        sc.cycles.denoiser = "OPENIMAGEDENOISE"
    except TypeError:
        pass
    sc.cycles.max_bounces = int(spec.get("max_bounces", 12))
    sc.cycles.transmission_bounces = int(spec.get("max_bounces", 12))
    sc.cycles.transparent_max_bounces = 16
    w, h = spec.get("resolution", [1080, 1920])
    sc.render.resolution_x, sc.render.resolution_y = w, h
    sc.render.film_transparent = bool(spec.get("transparent", True))
    sc.cycles.film_transparent_glass = bool(spec.get("transparent", True))
    sc.view_settings.view_transform = "AgX"
    sc.view_settings.look = "AgX - Medium High Contrast"

    world = bpy.data.worlds.new("ck_world"); sc.world = world; world.use_nodes = True
    L = LIGHTING[spec.get("lighting", "graphite")]
    bg = world.node_tree.nodes["Background"]
    bg.inputs["Color"].default_value = hex_rgba(L["world"])
    bg.inputs["Strength"].default_value = L["world_strength"]

    objs, per_spec = [], []
    for o in spec["objects"]:
        new = import_mesh((ROOT / o["path"]).resolve() if not Path(o["path"]).is_absolute() else Path(o["path"]))
        mat = make_material(o.get("material", "natural_enamel"), o.get("color"), o.get("opacity", 1.0))
        for ob in new:
            ob.data.materials.clear(); ob.data.materials.append(mat)
            if o.get("smooth", True):
                for poly in ob.data.polygons:
                    poly.use_smooth = True
        objs += new
        per_spec.append(new)

    # ---- optional animation: rigid location keys, shape keys (same topology), visibility (scale) keys ----
    anim = spec.get("animation")
    if anim:
        sc.frame_start, sc.frame_end = 0, anim["frame_count"] - 1
        sc.render.fps = anim.get("fps", 30)
        for k in anim.get("keys", []):
            for ob in per_spec[k["object"]]:
                for fr, loc in k.get("location", []):
                    ob.location = [c * S for c in loc]; ob.keyframe_insert("location", frame=fr)
                for fr, val in k.get("scale", []):
                    ob.scale = (S * val,) * 3; ob.keyframe_insert("scale", frame=fr)
                if "shape" in k:
                    path = Path(k["shape"]["path"])
                    tmp = import_mesh(path)[0]
                    ob.shape_key_add(name="Basis")
                    key = ob.shape_key_add(name="fit")
                    if len(tmp.data.vertices) != len(ob.data.vertices):
                        raise RuntimeError("shape key topology mismatch")
                    for i, vtx in enumerate(tmp.data.vertices):
                        key.data[i].co = vtx.co
                    bpy.data.objects.remove(tmp)
                    for fr, val in k["shape"]["keys"]:
                        key.value = val; key.keyframe_insert("value", frame=fr)

    cam_spec = spec["camera"]
    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
    sc.collection.objects.link(cam); sc.camera = cam
    cam.location = [c * S for c in cam_spec["location"]]
    tgt = [c * S for c in cam_spec["target"]]
    look_at(cam, tgt)
    if cam_spec.get("ortho_scale"):
        cam.data.type = "ORTHO"; cam.data.ortho_scale = cam_spec["ortho_scale"] * S
    else:
        cam.data.lens = cam_spec.get("lens_mm", 85)
    cam.data.clip_start = 0.001; cam.data.clip_end = 100
    if cam_spec.get("fstop"):
        cam.data.dof.use_dof = True
        cam.data.dof.focus_distance = (Vector(tgt) - cam.location).length
        cam.data.dof.aperture_fstop = cam_spec["fstop"]

    # three-point rig around the camera->target direction
    t = Vector(tgt); c = cam.location; fwd = (t - c).normalized()
    up = Vector((0, 0, 1)) if abs(fwd.z) < 0.9 else Vector((0, 1, 0))
    right = fwd.cross(up).normalized(); up = right.cross(fwd).normalized()
    dist = (t - c).length
    dmm = dist / S
    area_light("key", L["key"][0], L["key"][1], t - fwd * dist * 0.8 + right * dist * 0.6 + up * dist * 0.6, t, dist * 0.6, dmm)
    area_light("fill", L["fill"][0], L["fill"][1], t - fwd * dist * 0.9 - right * dist * 0.7, t, dist * 0.9, dmm)
    area_light("rim", L["rim"][0], L["rim"][1], t + fwd * dist * 0.7 + up * dist * 0.5, t, dist * 0.4, dmm)

    out = (ROOT / spec["out"]).resolve()
    out.parent.mkdir(parents=True, exist_ok=True)
    sc.render.image_settings.file_format = "PNG"
    sc.render.image_settings.color_mode = "RGBA" if sc.render.film_transparent else "RGB"
    if anim:
        out.mkdir(parents=True, exist_ok=True)
        sc.render.filepath = str(out) + "/"
        sc.render.use_file_extension = True
        bpy.ops.render.render(animation=True)
        return out
    sc.render.filepath = str(out)
    bpy.ops.render.render(write_still=True)
    return out


if __name__ == "__main__":
    spec = json.loads(Path(sys.argv[1]).read_text())
    print("written", build(spec))
