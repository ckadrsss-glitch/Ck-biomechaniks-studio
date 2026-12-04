"""CK Cinematic Render Engine V2 — headless Blender 4.2 (bpy module) renderer for stills and short animations.

Run with the Blender venv (Python 3.11):
    .venv-blender/bin/python engines/cinematic-render/ck_blender_render.py scene.json
or on a workstation with a GPU (same file):
    blender -b -P engines/cinematic-render/ck_blender_render.py -- scene.json --gpu

scene.json:
{
  "out": "outputs/x.png",
  "quality": "preview" | "review" | "master",        # sets samples / resolution / bounces (overridable)
  "resolution": [1080, 1920], "samples": 64,        # optional explicit overrides
  "lighting": "graphite_master" | "pearl_master" | "graphite" | "pearl",
  "transparent": true,                              # RGBA plate; the brand background is added by the compositor
  "camera": {"location": [x,y,z], "target": [x,y,z], "up": [x,y,z], "lens_mm": 85, "fstop": null, "ortho_scale": null},
  "objects": [{"path": "x.ply", "material": "enamel", "color": "#hex", "opacity": 1.0, "smooth": true,
               "clean": false, "mat": {principled overrides}, "holdout": false, "shadow": true}],
  "animation": {...}                                # see build()
}
Units: scene mm are scaled by 0.01 (1 mm = 1 cm Blender) so lights and DOF behave at macro scale.

Material values are a LOOK-DEVELOPMENT library (visual calibration), not measured optical constants of any specific
product. Lighting follows the CK look: soft key + fill + cool rim, no bloom, no glow (BRAND_GUIDE).
"""
from __future__ import annotations

import json
import sys
import time
from pathlib import Path

import bpy
from mathutils import Matrix, Vector

ROOT = Path(__file__).resolve().parents[2]
S = 0.01  # mm -> Blender units

# ---- quality modes (Phase 1 §13) ------------------------------------------------------------------------------
QUALITY = {
    "preview": dict(samples=24, scale=0.5, bounces=6, adaptive=0.05, trans=8),
    "review":  dict(samples=96, scale=1.0, bounces=8, adaptive=0.02, trans=12),
    "master":  dict(samples=256, scale=1.0, bounces=12, adaptive=0.01, trans=16),
}

# ---- material library V2 -------------------------------------------------------------------------------------
# Keys: base, rough, spec (Specular IOR Level, default 0.5), ior, metal, sss, sss_radius (RGB), sss_mm (scale in mm),
# transmission, coat, coat_rough, alpha, emit, edge (fresnel contour weight)
MATERIALS = {
    # anatomy
    "enamel": dict(base="#F2ECDF", rough=0.34, spec=0.38, ior=1.62, sss=0.22, sss_radius=(1.0, 0.86, 0.72),
                   sss_mm=0.7, coat=0.06, coat_rough=0.2),
    "dentin": dict(base="#E6CC9C", rough=0.55, spec=0.3, sss=0.15, sss_radius=(1.0, 0.7, 0.5), sss_mm=0.6),
    "cementum": dict(base="#D8C190", rough=0.7, spec=0.25),
    "pulp": dict(base="#B4504E", rough=0.6, spec=0.3, sss=0.3, sss_radius=(1.0, 0.3, 0.2), sss_mm=0.8),
    "pdl": dict(base="#C9838A", rough=0.6, spec=0.3, alpha=0.85),
    "gingiva": dict(base="#D88C86", rough=0.6, spec=0.3, sss=0.35, sss_radius=(1.0, 0.45, 0.35), sss_mm=0.9,
                    coat=0.04, coat_rough=0.3),
    "cortical_bone": dict(base="#E8DDC8", rough=0.62, spec=0.28, sss=0.05, sss_mm=0.4),
    "trabecular_bone": dict(base="#D3B98E", rough=0.85, spec=0.2),
    "bone_glass": dict(base="#E8DDC8", rough=0.5, spec=0.3, alpha=0.18),       # transparent alveolar bone (BIOMECH)
    "gingiva_glass": dict(base="#D98A84", rough=0.5, spec=0.3, alpha=0.22),
    # clear aligner — three look-dev variants (Phase 1 §4); compared with identical geometry/camera/light
    # Phase 1.1 §3 (owner: «still glassy»): specular level lowered (double Fresnel highlights of the inner and outer
    # walls read as glass), slightly higher roughness (satin, as thermoformed sheet), `pass` = fraction of the light that
    # goes straight through (weakens refraction offset of the teeth behind the thin shell), softer contour `edge`.
    # Phase 1 values in the comments.  A: rough 0.03 spec 0.5
    "aligner_A": dict(base="#FFFFFF", rough=0.05, spec=0.38, ior=1.50, transmission=1.0),
    # haze = volume scattering per mm of path (ILLUSTRATIVE, not a measured haze value): face-on two walls of
    # ~0.6 mm scatter a few %, grazing edges (long path) turn softly milky instead of black (TIR) - as in photographs
    # of thermoformed aligners. IOR 1.50 ~ PETG/PU range (state a value on screen only with a source).
    # B: rough 0.08 spec 0.5 haze 0.08 · C: rough 0.12 spec 0.45 edge 0.22 haze 0.15
    "aligner_B": dict(base="#F6F7F7", rough=0.14, spec=0.32, ior=1.50, transmission=0.97, haze=0.10, pass_=0.12),
    "aligner_C": dict(base="#F5F6F6", rough=0.18, spec=0.30, ior=1.50, transmission=0.95, edge=0.12, haze=0.15,
                      pass_=0.18),
    # appliances
    "composite": dict(base="#F6F1E6", rough=0.26, spec=0.45, ior=1.55, sss=0.12, sss_radius=(1.0, 0.9, 0.8),
                      sss_mm=0.4, coat=0.12, coat_rough=0.15),
    "stainless_steel": dict(base="#C9CDD2", rough=0.22, metal=1.0),
    "titanium": dict(base="#A9A49B", rough=0.35, metal=1.0),
    "elastic_rubber": dict(base="#9AA0A6", rough=0.6, sss=0.1, sss_mm=0.5),
    # graphics
    "semantic": dict(base="#FFFFFF", rough=0.4, spec=0.35, emit=0.35),
    "semantic_flat": dict(base="#FFFFFF", rough=0.6, spec=0.1, emit=1.0),
    "ghost": dict(base="#BFD9F2", rough=0.4, spec=0.3, alpha=0.30),
}
# Phase 0 names kept so earlier scripts still run
MATERIALS["natural_enamel"] = MATERIALS["enamel"]
MATERIALS["composite_attachment"] = MATERIALS["composite"]
MATERIALS["clear_aligner_polymer"] = MATERIALS["aligner_B"]

# ---- light rigs (positions in the camera basis: right, up, toward-camera; × subject distance) ------------------
LIGHTING = {
    # env: what REFLECTION / REFRACTION rays see (camera rays still see `world`): a soft studio gradient
    # (bottom, horizon, top colour; strength). Phase 1: a uniformly dark world made the clear aligner refract and
    # reflect only darkness -> black, chrome-like rims. Real studios have bright softboxes around the subject.
    "graphite_master": dict(world="#0A1730", world_strength=0.22,
                            env=("#3A414D", "#5A616C", "#C9CED6", 0.45), lights=[
        ("key", 2200, "#FFF2E4", (-0.75, 0.85, 0.75), 1.1),      # large warm softbox, upper left
        ("fill", 650, "#DDE8FF", (0.95, -0.15, 0.85), 1.4),      # very soft cool fill, right
        ("rim", 2600, "#A9CCFF", (0.35, 0.9, -0.9), 0.45),       # cool back rim: tooth and aligner contours
        ("kick", 900, "#BFD6FF", (-0.8, -0.6, -0.6), 0.5),       # low back kicker for the lower contour
    ]),
    "pearl_master": dict(world="#ECEAE6", world_strength=0.55,
                         env=("#8C8A86", "#D9D6D0", "#FFFFFF", 0.6), lights=[
        ("key", 1700, "#FFF7EE", (-0.7, 0.8, 0.8), 1.2),
        ("fill", 500, "#FFFFFF", (0.95, 0.0, 0.8), 1.5),
        ("rim", 900, "#E2ECFF", (0.4, 0.9, -0.9), 0.5),
        ("kick", 350, "#FFFFFF", (-0.8, -0.6, -0.6), 0.5),
    ]),
}
LIGHTING["graphite"] = LIGHTING["graphite_master"]
LIGHTING["pearl"] = LIGHTING["pearl_master"]


def hex_rgba(h, a=1.0):
    h = h.lstrip("#")
    srgb = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    lin = [c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in srgb]
    return (*lin, a)


def make_material(name, override_hex=None, opacity=1.0, overrides=None):
    spec = dict(MATERIALS[name]); spec.update(overrides or {})
    mat = bpy.data.materials.new(f"ck_{name}_{override_hex or ''}")
    mat.use_nodes = True
    nt = mat.node_tree
    p = nt.nodes["Principled BSDF"]
    base = override_hex or spec["base"]
    p.inputs["Base Color"].default_value = hex_rgba(base)
    p.inputs["Roughness"].default_value = spec.get("rough", 0.5)
    p.inputs["Metallic"].default_value = spec.get("metal", 0.0)
    p.inputs["IOR"].default_value = spec.get("ior", 1.45)
    p.inputs["Specular IOR Level"].default_value = spec.get("spec", 0.5)
    if spec.get("sss"):
        p.subsurface_method = "RANDOM_WALK"
        p.inputs["Subsurface Weight"].default_value = spec["sss"]
        p.inputs["Subsurface Radius"].default_value = spec.get("sss_radius", (1, 0.5, 0.3))
        p.inputs["Subsurface Scale"].default_value = spec.get("sss_mm", 1.0) * S
    if spec.get("transmission"):
        p.inputs["Transmission Weight"].default_value = spec["transmission"]
    if spec.get("coat"):
        p.inputs["Coat Weight"].default_value = spec["coat"]
        p.inputs["Coat Roughness"].default_value = spec.get("coat_rough", 0.1)
    if spec.get("emit"):
        p.inputs["Emission Color"].default_value = hex_rgba(base)
        p.inputs["Emission Strength"].default_value = spec["emit"]
    if spec.get("edge"):
        # controlled contour highlight: a faint diffuse white at grazing angles (layer weight 'facing')
        out = nt.nodes["Material Output"]
        lw = nt.nodes.new("ShaderNodeLayerWeight"); lw.inputs["Blend"].default_value = 0.35
        ramp = nt.nodes.new("ShaderNodeValToRGB")
        ramp.color_ramp.elements[0].position = 0.55; ramp.color_ramp.elements[0].color = (0, 0, 0, 1)
        ramp.color_ramp.elements[1].position = 1.0
        v = spec["edge"]; ramp.color_ramp.elements[1].color = (v, v, v, 1)
        dif = nt.nodes.new("ShaderNodeBsdfDiffuse"); dif.inputs["Color"].default_value = (0.9, 0.95, 1.0, 1)
        mix = nt.nodes.new("ShaderNodeMixShader")
        nt.links.new(lw.outputs["Facing"], ramp.inputs["Fac"])
        nt.links.new(ramp.outputs["Color"], mix.inputs["Fac"])
        nt.links.new(p.outputs["BSDF"], mix.inputs[1])
        nt.links.new(dif.outputs["BSDF"], mix.inputs[2])
        nt.links.new(mix.outputs["Shader"], out.inputs["Surface"])
    if spec.get("pass_"):
        # straight pass-through fraction (Phase 1.1): mixes a Transparent BSDF into the surface shader
        out = nt.nodes["Material Output"]
        surf = out.inputs["Surface"].links[0].from_socket
        tr0 = nt.nodes.new("ShaderNodeBsdfTransparent"); m0 = nt.nodes.new("ShaderNodeMixShader")
        m0.inputs["Fac"].default_value = spec["pass_"]
        nt.links.new(surf, m0.inputs[1]); nt.links.new(tr0.outputs["BSDF"], m0.inputs[2])
        nt.links.new(m0.outputs["Shader"], out.inputs["Surface"])
    if spec.get("transmission") and spec.get("deep_transparent", 4):
        # Phase 1 V2-I diagnosis: in the 0.05 mm air gap between enamel and the shell, rays bounce (TIR, glossy)
        # until the bounce cap and die as BLACK specks. Beyond `deep_transparent` glossy/transmission bounces the
        # polymer is a plain transparent pass-through (transparent bounces are cheap, cap 24): first-order
        # reflection and refraction, which carry the look, are unchanged.
        out = nt.nodes["Material Output"]
        surf = out.inputs["Surface"].links[0].from_socket
        lp = nt.nodes.new("ShaderNodeLightPath")
        mx = nt.nodes.new("ShaderNodeMath"); mx.operation = "MAXIMUM"
        gt = nt.nodes.new("ShaderNodeMath"); gt.operation = "GREATER_THAN"
        gt.inputs[1].default_value = float(spec.get("deep_transparent", 4)) - 0.5
        tr = nt.nodes.new("ShaderNodeBsdfTransparent")
        m2 = nt.nodes.new("ShaderNodeMixShader")
        nt.links.new(lp.outputs["Transmission Depth"], mx.inputs[0])
        nt.links.new(lp.outputs["Glossy Depth"], mx.inputs[1])
        nt.links.new(mx.outputs["Value"], gt.inputs[0])
        nt.links.new(gt.outputs["Value"], m2.inputs["Fac"])
        nt.links.new(surf, m2.inputs[1])
        nt.links.new(tr.outputs["BSDF"], m2.inputs[2])
        nt.links.new(m2.outputs["Shader"], out.inputs["Surface"])
    if spec.get("haze"):
        vs = nt.nodes.new("ShaderNodeVolumeScatter")
        vs.inputs["Color"].default_value = (0.97, 0.97, 0.96, 1)   # neutral: a cool tint read as steel
        vs.inputs["Density"].default_value = spec["haze"] / S          # per mm -> per Blender unit
        vs.inputs["Anisotropy"].default_value = 0.6                     # forward scattering (clear face-on)
        nt.links.new(vs.outputs["Volume"], nt.nodes["Material Output"].inputs["Volume"])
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


def clean_mesh(ob, dist_mm=0.002):
    """Repair source-mesh defects that break smooth shading (Phase 1 diagnosis of dark enamel specks on dental-scope
    teeth: ~2.6 % zero-area faces and coincident-but-unmerged vertices). Topology-preserving: merge by distance +
    dissolve degenerate faces + consistent normals. The surface itself is NOT smoothed (morphology untouched)."""
    import bmesh
    bm = bmesh.new(); bm.from_mesh(ob.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=dist_mm)          # mesh data is in mm (object scale S)
    bmesh.ops.dissolve_degenerate(bm, edges=bm.edges, dist=dist_mm)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(ob.data); bm.free(); ob.data.update()


def area_light(name, energy, color, loc, target, size, dist_mm=120.0):
    data = bpy.data.lights.new(name, type="AREA")
    data.shape = "DISK"
    # scaled for the 0.01 scene; normalised by distance^2 so exposure is constant for macro and wide shots
    data.energy = energy * S * S * 100 * (dist_mm / 120.0) ** 2
    data.color = hex_rgba(color)[:3]
    data.size = size
    obj = bpy.data.objects.new(name, data)
    bpy.context.scene.collection.objects.link(obj)
    obj.location = loc
    look_at(obj, target)
    return obj


def look_at(obj, target, up=None):
    d = (Vector(target) - obj.location).normalized()
    if up is None:
        obj.rotation_euler = d.to_track_quat("-Z", "Y").to_euler()
        return
    u = Vector(up); r = d.cross(u).normalized(); u = r.cross(d).normalized()
    m = Matrix((r, u, -d)).transposed()          # columns: camera X (right), Y (up), Z (backward)
    obj.rotation_euler = m.to_euler()


def setup_render(sc, spec):
    q = QUALITY[spec.get("quality", "review")]
    sc.render.engine = "CYCLES"
    gpu = "--gpu" in sys.argv
    sc.cycles.device = "GPU" if gpu else "CPU"
    if gpu:
        prefs = bpy.context.preferences.addons["cycles"].preferences
        for backend in ("OPTIX", "CUDA", "METAL", "HIP", "ONEAPI"):
            try:
                prefs.compute_device_type = backend; prefs.get_devices()
                if any(d.type != "CPU" for d in prefs.devices):
                    for d in prefs.devices:
                        d.use = True
                    break
            except TypeError:
                continue
        else:                                   # no GPU backend found: say so and render on the CPU
            sc.cycles.device = "CPU"
    print(f"[ck] cycles device: {sc.cycles.device}"
          + (f" ({bpy.context.preferences.addons['cycles'].preferences.compute_device_type})" if sc.cycles.device == "GPU" else ""),
          flush=True)
    sc.cycles.samples = int(spec.get("samples", q["samples"]))
    sc.cycles.use_adaptive_sampling = True
    sc.cycles.adaptive_threshold = q["adaptive"]
    sc.cycles.use_denoising = True
    sc.cycles.denoiser = "OPENIMAGEDENOISE"
    sc.cycles.denoising_input_passes = "RGB_ALBEDO_NORMAL"
    b = int(spec.get("max_bounces", q["bounces"]))
    sc.cycles.max_bounces = b
    sc.cycles.diffuse_bounces = min(4, b)
    sc.cycles.glossy_bounces = min(6, b)
    # Phase 1 diagnosis: a clear aligner over enamel needs >= ~8 transmission bounces (two polymer walls + enamel);
    # Phase 0 animation used 6 and terminated paths turned the shell grey ("resin" look).
    sc.cycles.transmission_bounces = int(spec.get("transmission_bounces", q["trans"]))
    sc.cycles.transparent_max_bounces = 24
    sc.cycles.volume_bounces = 2                 # aligner haze (single + one extra scatter is enough)
    sc.cycles.sample_clamp_indirect = 8.0
    sc.cycles.blur_glossy = 0.5
    w, h = spec.get("resolution", [1080, 1920])
    sc.render.resolution_x, sc.render.resolution_y = w, h
    sc.render.resolution_percentage = int(round(100 * spec.get("scale", q["scale"])))
    sc.render.film_transparent = bool(spec.get("transparent", True))
    sc.cycles.film_transparent_glass = bool(spec.get("transparent", True))
    sc.render.filter_size = 1.2
    sc.view_settings.view_transform = "AgX"
    sc.view_settings.look = spec.get("look", "AgX - Medium High Contrast")
    sc.view_settings.exposure = float(spec.get("exposure", 0.0))


def build(spec: dict) -> Path:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    setup_render(sc, spec)

    world = bpy.data.worlds.new("ck_world"); sc.world = world; world.use_nodes = True
    L = LIGHTING[spec.get("lighting", "graphite_master")]
    bg = world.node_tree.nodes["Background"]
    bg.inputs["Color"].default_value = hex_rgba(L["world"])
    bg.inputs["Strength"].default_value = L["world_strength"]
    if L.get("env"):
        nt = world.node_tree; N = nt.nodes
        lo_c, mid_c, hi_c, k = L["env"]
        tc = N.new("ShaderNodeTexCoord"); sep = N.new("ShaderNodeSeparateXYZ")
        rng = N.new("ShaderNodeMapRange"); ramp = N.new("ShaderNodeValToRGB")
        env = N.new("ShaderNodeBackground"); lp = N.new("ShaderNodeLightPath"); mix = N.new("ShaderNodeMixShader")
        nt.links.new(tc.outputs["Generated"], sep.inputs[0])
        nt.links.new(sep.outputs["Z"], rng.inputs["Value"])
        rng.inputs["From Min"].default_value = -1.0; rng.inputs["From Max"].default_value = 1.0
        nt.links.new(rng.outputs["Result"], ramp.inputs["Fac"])
        el = ramp.color_ramp.elements
        el[0].position, el[0].color = 0.25, hex_rgba(lo_c)
        el[1].position, el[1].color = 0.95, hex_rgba(hi_c)
        e2 = el.new(0.55); e2.color = hex_rgba(mid_c)
        nt.links.new(ramp.outputs["Color"], env.inputs["Color"]); env.inputs["Strength"].default_value = k
        out = N["World Output"]
        nt.links.new(lp.outputs["Is Camera Ray"], mix.inputs["Fac"])
        nt.links.new(env.outputs["Background"], mix.inputs[1])
        nt.links.new(bg.outputs["Background"], mix.inputs[2])
        nt.links.new(mix.outputs["Shader"], out.inputs["Surface"])

    objs, per_spec = [], []
    for o in spec["objects"]:
        new = import_mesh((ROOT / o["path"]).resolve() if not Path(o["path"]).is_absolute() else Path(o["path"]))
        mat = make_material(o.get("material", "enamel"), o.get("color"), o.get("opacity", 1.0), o.get("mat"))
        for ob in new:
            ob.data.materials.clear(); ob.data.materials.append(mat)
            if o.get("clean"):
                clean_mesh(ob, float(o.get("clean_dist_mm", 0.002)))
            if o.get("smooth", True):
                for poly in ob.data.polygons:
                    poly.use_smooth = True
                if o.get("sharp_deg"):                # keep section caps flat: split normals at sharp edges
                    import math
                    ob.data.set_sharp_from_angle(angle=math.radians(float(o["sharp_deg"])))
            if o.get("holdout"):
                ob.is_holdout = True
            if o.get("shadow") is False:
                ob.visible_shadow = False
        objs += new
        per_spec.append(new)

    # ---- optional animation: rigid location keys, shape keys (same topology), scale and alpha keys ----
    anim = spec.get("animation")
    if anim:
        sc.frame_start, sc.frame_end = anim.get("frame_start", 0), anim["frame_count"] - 1
        sc.render.fps = anim.get("fps", 30)
        for k in anim.get("keys", []):
            for ob in per_spec[k["object"]]:
                for fr, loc in k.get("location", []):
                    ob.location = [c * S for c in loc]; ob.keyframe_insert("location", frame=fr)
                for fr, val in k.get("scale", []):
                    ob.scale = (S * val,) * 3; ob.keyframe_insert("scale", frame=fr)
                for fr, val in k.get("alpha", []):
                    m = ob.data.materials[0]; m.blend_method = "BLEND"
                    p = m.node_tree.nodes["Principled BSDF"]
                    p.inputs["Alpha"].default_value = val; p.inputs["Alpha"].keyframe_insert("default_value", frame=fr)
                if "shape" in k:
                    tmp = import_mesh(Path(k["shape"]["path"]))[0]
                    ob.shape_key_add(name="Basis")
                    key = ob.shape_key_add(name="fit")
                    if len(tmp.data.vertices) != len(ob.data.vertices):
                        raise RuntimeError("shape key topology mismatch (do not use clean=True on shape-keyed objects)")
                    for i, vtx in enumerate(tmp.data.vertices):
                        key.data[i].co = vtx.co
                    bpy.data.objects.remove(tmp)
                    for fr, val in k["shape"]["keys"]:
                        key.value = val; key.keyframe_insert("value", frame=fr)

    cam_spec = spec["camera"]
    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
    sc.collection.objects.link(cam); sc.camera = cam
    cam.data.sensor_fit = "AUTO"; cam.data.sensor_width = 36.0
    cam.location = [c * S for c in cam_spec["location"]]
    tgt = [c * S for c in cam_spec["target"]]
    look_at(cam, tgt, cam_spec.get("up"))
    if cam_spec.get("ortho_scale"):
        cam.data.type = "ORTHO"; cam.data.ortho_scale = cam_spec["ortho_scale"] * S
    else:
        cam.data.lens = cam_spec.get("lens_mm", 85)
    cam.data.clip_start = 0.001; cam.data.clip_end = 100
    # optional camera move (Phase 1.1, Episode 01): animation.camera = [[frame, location_b, target_b, lens_mm|null]]
    # in Blender coordinates (mm, like the static camera); look-at re-solved per key. The light rig stays where the
    # first camera puts it (moves are short dollies / orbits).
    for fr_, loc_, tgt_, lens_ in (anim or {}).get("camera", []):
        cam.location = [c * S for c in loc_]; look_at(cam, [c * S for c in tgt_], cam_spec.get("up"))
        cam.keyframe_insert("location", frame=fr_); cam.keyframe_insert("rotation_euler", frame=fr_)
        if lens_:
            cam.data.lens = lens_; cam.data.keyframe_insert("lens", frame=fr_)
    if (anim or {}).get("camera"):
        sc.frame_set(sc.frame_start)
    if cam_spec.get("fstop"):
        cam.data.dof.use_dof = True
        cam.data.dof.focus_distance = (Vector(tgt) - cam.location).length
        cam.data.dof.aperture_fstop = cam_spec["fstop"]

    # light rig in the camera basis
    t = Vector(tgt); c = cam.location; fwd = (t - c).normalized()
    up = Vector(cam_spec["up"]) if cam_spec.get("up") else (Vector((0, 0, 1)) if abs(fwd.z) < 0.9 else Vector((0, 1, 0)))
    right = fwd.cross(up).normalized(); up = right.cross(fwd).normalized()
    dist = (t - c).length; dmm = dist / S
    for name, energy, col, (rr, uu, bb), size in L["lights"]:
        pos = t + right * (rr * dist) + up * (uu * dist) - fwd * (bb * dist)
        area_light(name, energy, col, pos, t, dist * size, dmm)

    out = (ROOT / spec["out"]).resolve()
    out.parent.mkdir(parents=True, exist_ok=True)
    sc.render.image_settings.file_format = "PNG"
    sc.render.image_settings.color_mode = "RGBA" if sc.render.film_transparent else "RGB"
    sc.render.image_settings.color_depth = "8"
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
    args = [a for a in sys.argv[1:] if a.endswith(".json")]
    t0 = time.time()
    spec = json.loads(Path(args[-1]).read_text())
    print("written", build(spec), f"{time.time() - t0:.1f}s")
