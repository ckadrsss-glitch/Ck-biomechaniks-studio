"""CK GNATHOLOGY LAB EP01 - extra structures from the Z-Anatomy template (CC BY-SA 4.0) that the TMJ LAB atlas.npz does not hold.

    .venv-blender/bin/python tools/extract_extra.py <Startup.blend> outputs/gnath01/atlas_extra.npz      (mm, +X patient left, +Y up, +Z front)
"""
import sys
import bpy, mathutils, numpy as np
bpy.ops.wm.open_mainfile(filepath=sys.argv[1]); O = bpy.data.objects
G = {"lpt_sup": ["Superior head of lateral pterygoid muscle"], "lpt_inf": ["Inferior head of lateral pterygoid muscle"], "mpt": ["Medial pterygoid muscle"],
     "digastric": ["Anterior belly of digastric muscle", "Posterior belly of digastric muscle", "Intermediate tendon of digastric muscle"],
     "mylohyoid": ["Mylohyoid muscle"], "geniohyoid": ["Geniohyoid muscle"], "stylohyoid": ["Stylohyoid muscle"],
     "ref": ["Articular capsule of temporomandibular joint", "Lateral temporomandibular ligament", "Sphenomandibular ligament", "Stylomandibular ligament", "Articular disc of temporomandibular joint"]}
G = {g: [f"{n}.{s}" for n in L for s in "lr"] for g, L in G.items()}; G["hyoid"] = ["Hyoid bone"]
B = mathutils.Matrix(((1000, 0, 0, 0), (0, 0, 1000, 0), (0, -1000, 0, 0), (0, 0, 0, 1))); dg = bpy.context.evaluated_depsgraph_get(); out = {}
for g, L in G.items():
    for n in L:
        o = O.get(n)
        if o is None: print("MISSING", n); continue
        me = bpy.data.meshes.new_from_object(o.evaluated_get(dg), depsgraph=dg); me.transform(B @ o.matrix_world); me.calc_loop_triangles()
        p = np.zeros(len(me.vertices) * 3, "f"); me.vertices.foreach_get("co", p); t = np.zeros(len(me.loop_triangles) * 3, "i"); me.loop_triangles.foreach_get("vertices", t)
        mi = np.zeros(len(me.loop_triangles), "i"); me.loop_triangles.foreach_get("material_index", mi); t = t.reshape(-1, 3); p = p.reshape(-1, 3); k = f"{g}|{n}"
        out[k] = p; out[k + "|t"] = t[:, ::-1] if o.matrix_world.determinant() < 0 else t; out[k + "|m"] = mi; out[k + "|n"] = np.array([s.material.name if s.material else "" for s in o.material_slots] or [""])
        if n.endswith(".l") or g == "hyoid": print(g, n, len(p), len(t), p.min(0).round(1), p.max(0).round(1), list(out[k + "|n"]))
np.savez_compressed(sys.argv[2], **out)
