"""CK GNATHOLOGY LAB EP01 - TMJ_MASTER.blend: every bone, disc, muscle and ligament a separate editable object, ONE mandible rig.

    .venv-blender/bin/python tools/build_blend.py            -> outputs/gnath01/TMJ_MASTER.blend

Control : object CTRL_MANDIBLE, custom property "opening" 0..1. Drivers move the single mandible bone; both condyles belong to one mesh.
          Soft tissues carry one shape key per tabulated pose (driven hat functions), muscles are skinned skull / mandible (vertex groups).
Units   : 1 Blender unit = 10 mm. +X patient left, -Y anterior, +Z up.
"""
import math, sys
from pathlib import Path
import bpy, numpy as np
O = Path(__file__).resolve().parents[4] / "outputs/gnath01"; S = np.load(O / "scene.npz"); F = np.load(O / "soft.npz"); J = np.load(O / "joint.npz")
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; sc.name = "TMJ_EP01"; sc.unit_settings.system = "METRIC"; sc.unit_settings.scale_length = .01; U = .1
W = lambda p: np.c_[p[:, 0], -p[:, 2], p[:, 1]] * U            # joint frame -> Blender (proper rotation, keeps handedness)
MIR = lambda p: p * [-1, 1, 1] + [-90, 0, 0]                    # right side: mirrored about the midsagittal plane of the atlas
root = sc.collection
def coll(n, par=root): c = bpy.data.collections.new(n); par.children.link(c); return c
C = {n: coll(n) for n in ("00_RIG", "01_BONES", "02_TEETH", "03_TMJ_LEFT", "04_TMJ_RIGHT", "05_MUSCLES", "06_LIGHTS_CAMERAS")}

# ---- materials ---------------------------------------------------------------------------------------------------------------------
def mat(n, col, rough=.55, sss=0.0, coat=0.0, bump=0.0, scale=6.0, fibre=None, ao=False, alpha=1.0, emit=0.0):
    m = bpy.data.materials.new(n); m.use_nodes = True; N, L = m.node_tree.nodes, m.node_tree.links; b = N["Principled BSDF"]; rgb = [((int(col[i:i + 2], 16) / 255 + .055) / 1.055) ** 2.4 for i in (1, 3, 5)] + [1]; m.diffuse_color = rgb
    b.inputs["Roughness"].default_value = rough; b.inputs["Subsurface Weight"].default_value = sss; b.inputs["Subsurface Radius"].default_value = (.1, .05, .03); b.inputs["Coat Weight"].default_value = coat; b.inputs["Alpha"].default_value = alpha
    if emit: b.inputs["Emission Color"].default_value = rgb; b.inputs["Emission Strength"].default_value = emit
    tc = N.new("ShaderNodeTexCoord"); mp = N.new("ShaderNodeMapping"); nz = N.new("ShaderNodeTexNoise"); nz.inputs["Scale"].default_value = scale; nz.inputs["Detail"].default_value = 6; L.new(tc.outputs["Object"], mp.inputs["Vector"]); L.new(mp.outputs["Vector"], nz.inputs["Vector"])
    if fibre: mp.inputs["Scale"].default_value = fibre
    mx = N.new("ShaderNodeMix"); mx.data_type = "RGBA"; mx.blend_type = "MULTIPLY"; mx.inputs[0].default_value = .55 if fibre else .3; mx.inputs[6].default_value = rgb; rp = N.new("ShaderNodeValToRGB"); rp.color_ramp.elements[0].position, rp.color_ramp.elements[1].position = .3, .7; rp.color_ramp.elements[0].color = (.45, .4, .36, 1); L.new(nz.outputs["Fac"], rp.inputs["Fac"]); L.new(rp.outputs["Color"], mx.inputs[7]); out = mx.outputs[2]
    if ao:
        at = N.new("ShaderNodeAttribute"); at.attribute_name = "AO"; m2 = N.new("ShaderNodeMix"); m2.data_type = "RGBA"; m2.blend_type = "MULTIPLY"; m2.inputs[0].default_value = .6; L.new(out, m2.inputs[6]); L.new(at.outputs["Color"], m2.inputs[7]); out = m2.outputs[2]
    L.new(out, b.inputs["Base Color"])
    if bump: bp = N.new("ShaderNodeBump"); bp.inputs["Strength"].default_value = bump; bp.inputs["Distance"].default_value = .02; L.new(nz.outputs["Fac"], bp.inputs["Height"]); L.new(bp.outputs["Normal"], b.inputs["Normal"])
    return m
MB = mat("Bone_ivory", "#e6d6b8", .55, .12, 0, .35, 9, ao=True); MT = mat("Tooth", "#efe6d6", .25, .15, .5, ao=True)
MM = mat("Muscle_dark_red", "#7e2f2b", .45, .08, .2, .5, 5, fibre=(5, 5, .7)); SM = {"Articular_disc": mat("Disc_desaturated_cyan", "#7fb4bf", .32, .2, .4), "Retrodiscal_tissue": mat("Retrodiscal_muted_red", "#a5625c", .5, .2, .2, .3, 8), "Superior_joint_compartment": mat("Compartment_superior", "#9fe6f2", .3, alpha=.45, emit=.6), "Inferior_joint_compartment": mat("Compartment_inferior", "#ffffff", .3, alpha=.45, emit=.6)}
ML = mat("Ligament_ivory", "#d9cdb4", .5, .12, .15, .3, 7, fibre=(4, 4, .8)); MC = mat("Capsule_ivory", "#d9cdb4", .5, .1, .1, .2, 7, alpha=.55)

def obj(name, v, f, m, col, smooth=True, ao=None):
    me = bpy.data.meshes.new(name); me.vertices.add(len(v)); me.vertices.foreach_set("co", v.astype("f4").ravel()); me.loops.add(len(f) * 3); me.loops.foreach_set("vertex_index", f.astype("i4").ravel()); me.polygons.add(len(f)); me.polygons.foreach_set("loop_start", np.arange(0, len(f) * 3, 3, dtype="i4")); me.update(calc_edges=True); me.validate()
    if smooth: me.polygons.foreach_set("use_smooth", np.ones(len(f), bool))
    if ao is not None: a = me.attributes.new("AO", "FLOAT_COLOR", "POINT"); a.data.foreach_set("color", np.c_[ao, ao, ao, np.ones(len(ao))].astype("f4").ravel())
    me.materials.append(m); o = bpy.data.objects.new(name, me); C[col].objects.link(o); return o

# ---- rig ------------------------------------------------------------------------------------------------------------------------------
ctrl = bpy.data.objects.new("CTRL_MANDIBLE", None); ctrl.empty_display_type = "SPHERE"; ctrl.empty_display_size = .6; ctrl.location = (-4.5, -9.5, -7); C["00_RIG"].objects.link(ctrl)
ctrl["opening"] = 0.0; ctrl.id_properties_ui("opening").update(min=0, max=1, soft_min=0, soft_max=1, description="Mandibular opening: 0 = maximum intercuspation, 1 = end of the modelled path (illustrative)")
ad = bpy.data.armatures.new("MANDIBLE_RIG"); arm = bpy.data.objects.new("MANDIBLE_RIG", ad); C["00_RIG"].objects.link(arm); bpy.context.view_layer.objects.active = arm; bpy.ops.object.mode_set(mode="EDIT")
for n in ("skull", "mandible"): b = ad.edit_bones.new(n); b.head = (-4.5, 0, 0); b.tail = (-3.5, 0, 0) if n == "mandible" else (-4.5, 0, 1); b.roll = 0
bpy.ops.object.mode_set(mode="POSE"); pb = arm.pose.bones["mandible"]; pb.rotation_mode = "QUATERNION"; bpy.ops.object.mode_set(mode="OBJECT")
uu = J["uu"]; NU = len(uu)
def drive(fc, vals, tab=uu):                       # driver input = opening, transfer curve = table
    d = fc.driver; d.type = "AVERAGE"; v = d.variables.new(); v.name = "u"; v.targets[0].id = ctrl; v.targets[0].data_path = '["opening"]'
    for m in list(fc.modifiers): fc.modifiers.remove(m)
    fc.keyframe_points.add(len(tab)); fc.keyframe_points.foreach_set("co", np.c_[tab, vals].astype("f4").ravel()); fc.keyframe_points.foreach_set("interpolation", np.full(len(tab), 1, "i4")) if False else None
    for k in fc.keyframe_points: k.interpolation = "LINEAR"
    fc.extrapolation = "CONSTANT"; fc.update()
import mathutils
RM = np.array(ad.bones["mandible"].matrix_local.to_3x3()); Lo, Qu = [], []
for a in range(NU):                                # world motion about the inter-condylar axis -> bone channels
    al = float(J["ALPHA"][a]); R = mathutils.Matrix.Rotation(al, 3, "X"); t = mathutils.Vector((0, -J["DZ"][a] * U, J["DY"][a] * U)); Rl = mathutils.Matrix(RM.T.tolist()) @ R @ mathutils.Matrix(RM.tolist()); Lo.append(mathutils.Matrix(RM.T.tolist()) @ t); Qu.append(Rl.to_quaternion())
for i in range(3): drive(arm.driver_add('pose.bones["mandible"].location', i), [l[i] for l in Lo])
for i in range(4): drive(arm.driver_add('pose.bones["mandible"].rotation_quaternion', i), [q[i] for q in Qu])
def skin(o, w):                                    # w = mandible weight per vertex
    for n, x in (("skull", 1 - w), ("mandible", w)):
        g = o.vertex_groups.new(name=n); q = np.round(x * 100).astype(int)
        for val in np.unique(q):
            if val: g.add(np.where(q == val)[0].tolist(), float(val) / 100, "REPLACE")
    m = o.modifiers.new("MANDIBLE_RIG", "ARMATURE"); m.object = arm; o.parent = arm

# ---- bones, teeth, muscles -------------------------------------------------------------------------------------------------------------
g = lambda k: (S[k + "|v"].astype(float), S[k + "|t"], S[k + "|c"])
def split(v, f, *att):                             # left / right halves about the midsagittal plane (joint frame x = -45)
    r = []
    for s in (1, -1): q = (v[f][:, :, 0].mean(1) + 45) * s > 0; u, inv = np.unique(f[q], return_inverse=True); r.append((v[u], inv.reshape(-1, 3), *[a[u] for a in att]))
    return r
v, f, c = g("cranium"); obj("Cranium_with_temporal_bones", W(v), f, MB, "01_BONES", ao=c[:, 0]); v, f, c = g("mandible"); o = obj("Mandible", W(v), f, MB, "01_BONES", ao=c[:, 0]); skin(o, np.ones(len(v))); v, f, c = g("hyoid"); obj("Hyoid_bone", W(v), f, MB, "01_BONES", ao=c[:, 0])
v, f, c = g("upper"); obj("Teeth_upper", W(v), f, MT, "02_TEETH", ao=c[:, 0]); v, f, c = g("lower"); o = obj("Teeth_lower", W(v), f, MT, "02_TEETH", ao=c[:, 0]); skin(o, np.ones(len(v)))
NM = {"temporalis": "Temporalis", "masseter": "Masseter", "mpt": "Medial_pterygoid", "lpt_sup": "Lateral_pterygoid_superior_head", "lpt_inf": "Lateral_pterygoid_inferior_head", "digastric": "Digastric", "mylohyoid": "Mylohyoid", "geniohyoid": "Geniohyoid", "stylohyoid": "Stylohyoid"}
for k, n in NM.items():
    v, f, c = g(k)
    for s, (a, b, w) in zip("LR", split(v, f, c[:, 2])): skin(obj(f"{n}_{s}", W(a), b, MM, "05_MUSCLES"), w)

# ---- the two joints ------------------------------------------------------------------------------------------------------------------------
STEP = 2; ids = list(range(0, NU, STEP)); tab = uu[ids]; keys = [k for k in F.files if "|" not in k and k != "ORG"]
for side, col in (("L", "03_TMJ_LEFT"), ("R", "04_TMJ_RIGHT")):
    q = (lambda p: p) if side == "L" else MIR; fl = (lambda f: f) if side == "L" else (lambda f: f[:, ::-1])
    for k, n in (("jt", "Temporal_joint_region_smooth"), ("jm", "Condyle_and_neck_smooth")): v, f, c = g(k); o = obj(f"{n}_{side}", W(q(v)), fl(f), MB, col, ao=c[:, 0]); (skin(o, np.ones(len(v))) if k == "jm" else None)
    for k in keys:
        o = obj(f"{k}_{side}", W(q(F[k][0].astype(float))), fl(F[k + "|t"]), SM.get(k, MC if k == "Joint_capsule" else ML), col); o.shape_key_add(name="Basis", from_mix=False)
        for j, a in enumerate(ids):
            if a == 0: continue
            sk = o.shape_key_add(name=f"opening_{uu[a]:.3f}", from_mix=False); sk.data.foreach_set("co", W(q(F[k][a].astype(float))).astype("f4").ravel()); h = [0.0] * len(ids); h[j] = 1.0; drive(sk.driver_add("value"), h, tab)
        if "compartment" in k: o.hide_render = True; o.hide_viewport = True

# section faces (cortex, trabecular core, fibrocartilage lining) in the plane x = 45 mm; hidden until the section view is wanted
import json
cp = json.load(open(O / "assets/geo.json"))["cap"]
for nm, fn in (("Section_face_temporal_L", "cap_temporal.png"), ("Section_face_mandible_L", "cap_mandible.png")):
    y0, y1, z0, z1 = *cp["y"], *cp["z"]; dx = .04 if 'mandible' in nm else .02; p = np.array([[dx, y0, z0], [dx, y0, z1], [dx, y1, z1], [dx, y1, z0]]); me = bpy.data.meshes.new(nm); me.from_pydata(W(p).tolist(), [], [(0, 3, 2, 1)]); uv = me.uv_layers.new(); [setattr(uv.data[i], "uv", c) for i, c in enumerate([(0, 0), (0, 1), (1, 1), (1, 0)])]
    im = bpy.data.images.load(str(O / "assets" / fn)); im.pack(); m = bpy.data.materials.new(nm); m.use_nodes = True; N, L = m.node_tree.nodes, m.node_tree.links; t = N.new("ShaderNodeTexImage"); t.image = im; b_ = N["Principled BSDF"]; b_.inputs["Roughness"].default_value = .55; L.new(t.outputs["Color"], b_.inputs["Base Color"]); L.new(t.outputs["Alpha"], b_.inputs["Alpha"])
    me.materials.append(m); o = bpy.data.objects.new(nm, me); C["03_TMJ_LEFT"].objects.link(o); o.hide_render = o.hide_viewport = True; (skin(o, np.ones(4)) if "mandible" in nm else None)
# ---- light, camera, demo keys, section tool ---------------------------------------------------------------------------------------------------
w = bpy.data.worlds.new("Black"); sc.world = w; w.use_nodes = True; w.node_tree.nodes["Background"].inputs[0].default_value = (0, 0, 0, 1)
def area(n, loc, tgt, size, e, colr): l = bpy.data.lights.new(n, "AREA"); l.size = size; l.energy = e; l.color = colr; o = bpy.data.objects.new(n, l); o.location = loc; o.rotation_euler = (mathutils.Vector(tgt) - mathutils.Vector(loc)).to_track_quat("-Z", "Y").to_euler(); C["06_LIGHTS_CAMERAS"].objects.link(o); return o
def cam(n, az, el, d, t, fov=24): c = bpy.data.cameras.new(n); c.sensor_fit = "VERTICAL"; c.angle_y = math.radians(fov); c.clip_end = 500; o = bpy.data.objects.new(n, c); a, e = math.radians(az), math.radians(el); T = mathutils.Vector((t[0], -t[2], t[1])) * U; o.location = T + mathutils.Vector((math.cos(e) * math.cos(a), -math.cos(e) * math.sin(a), math.sin(e))) * d * U; o.rotation_euler = (T - o.location).to_track_quat("-Z", "Y").to_euler(); C["06_LIGHTS_CAMERAS"].objects.link(o); return o
CS = cam("CAM_skull", 34, 5, 900, (-45, 2, 0)); cam("CAM_joint_section", 7, 4, 158, (0, -3, 4.5)); cam("CAM_frontal", 78, 5, 790, (-45, -20, 12)); sc.camera = CS
area("KEY", (30, -28, 26), (-4, 0, 1), 14, 26000, (1, .95, .88)); area("RIM_cool", (-26, 34, 26), (-4, 0, 1), 12, 30000, (.68, .81, 1)); area("RIM_low", (14, 30, -20), (-4, 0, 1), 12, 9000, (.86, .92, 1)); area("FILL", (-20, -45, 0), (-4, 0, 0), 24, 4500, (.9, .95, 1))
me = bpy.data.meshes.new("SECTION_BOX"); s = 12; me.from_pydata([(x, y, z) for x in (0.0005, 2 * s) for y in (-s, s) for z in (-s, s)], [], [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]); sb = bpy.data.objects.new("SECTION_BOX", me); C["00_RIG"].objects.link(sb); sb.display_type = "WIRE"; sb.hide_render = True
for fr, u in ((1, 0), (12, 0), (111, 1), (126, 1), (213, 0), (225, 0)): ctrl["opening"] = float(u); ctrl.keyframe_insert('["opening"]', frame=fr)
sc.frame_start, sc.frame_end = 1, 225; sc.render.fps = 30; sc.render.resolution_x, sc.render.resolution_y = 1080, 1920; sc.render.engine = "CYCLES"; sc.cycles.samples = 96; sc.cycles.use_denoising = True; sc.view_settings.view_transform = "AgX"; sc.view_settings.look = "AgX - Medium High Contrast"; sc.frame_set(1)
tx = bpy.data.texts.new("README"); tx.write(__doc__ + "\nEvidence level: ILLUSTRATIVE, educational reconstruction, not a patient-specific simulation.\nBones, teeth, muscles: Z-Anatomy / BodyParts3D, CC BY-SA 4.0, modified. This file is a derivative under the same licence.\nSection view: hide 01_BONES/02_TEETH/05_MUSCLES and add a Boolean (difference) with SECTION_BOX, see tools/render_stills.py.\n")
bpy.ops.wm.save_as_mainfile(filepath=str(O / "TMJ_MASTER.blend"), compress=True); print("objects", len(bpy.data.objects), "saved", (O / "TMJ_MASTER.blend").stat().st_size / 1e6, "MB")
