"""Cycles stills from TMJ_MASTER.blend.   .venv-blender/bin/python tools/render_stills.py <skull|joint|section> <out.png> [percent=50] [samples=48] [opening=0]"""
import sys, math
from pathlib import Path
import bpy, mathutils
O = Path(__file__).resolve().parents[4] / "outputs/gnath01"; mode, out = sys.argv[1:3]; pc, sm, u = int(sys.argv[3]) if len(sys.argv) > 3 else 50, int(sys.argv[4]) if len(sys.argv) > 4 else 48, float(sys.argv[5]) if len(sys.argv) > 5 else 0
bpy.ops.wm.open_mainfile(filepath=str(O / "TMJ_MASTER.blend")); D, sc = bpy.data.objects, bpy.context.scene; c = D["CTRL_MANDIBLE"]; c.animation_data_clear(); c["opening"] = u; c.update_tag(); C = bpy.data.collections; hide = lambda n, h=True: setattr(C[n], "hide_render", h)
def light(scale, tgt, k):                       # bring the rig close for macro shots
    for n in ("KEY", "RIM_cool", "RIM_low", "FILL"): l = D[n]; l.location = mathutils.Vector(tgt) + (l.location - mathutils.Vector((-4, 0, 1))) * scale; l.data.energy *= scale ** 2 * k; l.data.size *= scale
if mode == "skull":
    hide("03_TMJ_LEFT"); hide("04_TMJ_RIGHT"); sc.camera = D["CAM_skull"]
elif mode == "joint":                           # unsectioned left joint, lateral view: capsule, temporomandibular ligament
    for n in ("01_BONES", "02_TEETH", "04_TMJ_RIGHT", "05_MUSCLES"): hide(n)
    sc.camera = D["CAM_joint_section"]; cam = sc.camera; T = mathutils.Vector((0, -.5, -.3)); cam.location = T + mathutils.Vector((math.cos(.28), -math.sin(.28), .1)) * 15.5; cam.rotation_euler = (T - cam.location).to_track_quat("-Z", "Y").to_euler(); light(.45, (0, 0, 0), 1.1); D["Joint_capsule_L"].active_material.node_tree.nodes["Principled BSDF"].inputs["Alpha"].default_value = .8
else:                                           # sagittal section x = 45 mm: boolean cut of every object of the left joint, solid cut faces
    for n in ("01_BONES", "02_TEETH", "04_TMJ_RIGHT", "05_MUSCLES"): hide(n)
    sc.camera = D["CAM_joint_section"]; light(.45, (0, 0, 0), 1.1); box = D["SECTION_BOX"]; box.data.materials.clear()
    for o in C["03_TMJ_LEFT"].objects:
        if o.name in ("Temporomandibular_ligament_L",) or "compartment" in o.name: o.hide_render = True; continue
        if o.name.startswith("Section_face"): o.hide_render = False; continue
        if o.name.startswith(("Temporal_joint", "Condyle")):      # bones: plain bisect, the section faces are separate objects
            import bmesh; bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, 0), plane_no=(1, 0, 0), clear_outer=True); bm.to_mesh(o.data); bm.free(); continue
        bx = box.copy(); bx.data = box.data.copy(); bx.name = "cut_" + o.name; sc.collection.objects.link(bx); bx.data.materials.append(o.active_material); bx.hide_render = True
        m = o.modifiers.new("SECTION", "BOOLEAN"); m.object = bx; m.operation = "DIFFERENCE"; m.solver = "EXACT"; m.material_mode = "TRANSFER"
sc.render.resolution_percentage = pc; sc.cycles.samples = sm; sc.render.filepath = str(Path(out).resolve()); sc.render.threads_mode = "FIXED"; sc.render.threads = 4; bpy.ops.render.render(write_still=True)
