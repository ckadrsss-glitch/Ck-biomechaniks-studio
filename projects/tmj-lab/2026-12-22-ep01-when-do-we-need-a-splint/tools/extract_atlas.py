"""TMJ LAB EP01 - extract the needed structures from the Z-Anatomy template (CC BY-SA 4.0) to one npz (mm, +X patient left, +Y up, +Z front).

    .venv-blender/bin/python tools/extract_atlas.py <Startup.blend> <out.npz>

Source: ckadrsss-glitch/Models-of-human-anatomy, Z-Anatomy.zip -> Z-Anatomy/Startup.blend (read only). Bones, muscles and
nerves are exported unchanged; subdivision (visual smoothing) is applied later in build_geometry.py where it is stated.
"""
import sys
import bpy, mathutils, numpy as np
bpy.ops.wm.open_mainfile(filepath=sys.argv[1])
O = bpy.data.objects
lr = lambda *n: [f"{x}.{s}" for x in n for s in "lr"]
G = {}
G["cranium"] = ["Frontal bone", "Occipital bone", "Sphenoid bone", "Ethmoid bone", "Vomer"] + lr("Parietal bone", "Zygomatic bone",
    "Nasal bone", "Lacrimal bone", "Palatine bone", "Inferior nasal concha bone", "Maxilla", "Temporal bone")
G["mandible"] = ["Mandible"]
T = ["medial incisor", "lateral incisor", "canine", "first premolar", "second premolar", "first molar tooth", "second molar tooth"]
G["upper"] = lr(*[f"Upper {t}" for t in T]); G["lower"] = lr(*[f"Lower {t}" for t in T])
G["temporalis"] = lr("Temporalis muscle"); G["masseter"] = lr("Superficial part of masseter", "Deep part of masseter")
G["disc"] = lr("Articular disc of temporomandibular joint")
G["nerve"] = lr("Anterior division of mandibular nerve", "Posterior division of mandibular nerve", "Inferior alveolar nerve", "Lingual nerve",
    "Maxillary nerve", "Ophthalmic nerve", "Trigeminal nerve (V)", "Motor root of trigeminal nerve", "Sensory root of trigeminal nerve")
brain = []
for o in O:
    c = {x.name for x in o.users_collection}
    if o.type == "MESH" and len(o.data.vertices) > 20 and (("Neo-cortex" in c) or ("Brainstem" in c and "nucleus" not in o.name.lower())
            or ("Cerebellum" in c and "Head" in c) or o.name == "Corpus callosum"):
        brain.append(o.name)
G["brain"] = brain
dg = bpy.context.evaluated_depsgraph_get()
B = mathutils.Matrix(((1000, 0, 0, 0), (0, 0, 1000, 0), (0, -1000, 0, 0), (0, 0, 0, 1)))
out, names = {}, []
for g, L in G.items():
    for n in L:
        o = O.get(n)
        if o is None: print("MISSING", n); continue
        me = bpy.data.meshes.new_from_object(o.evaluated_get(dg), depsgraph=dg)
        me.transform(B @ o.matrix_world); me.calc_loop_triangles()
        p = np.zeros(len(me.vertices) * 3, "f"); me.vertices.foreach_get("co", p)
        t = np.zeros(len(me.loop_triangles) * 3, "i"); me.loop_triangles.foreach_get("vertices", t)
        mi = np.zeros(len(me.loop_triangles), "i"); me.loop_triangles.foreach_get("material_index", mi)
        k = f"{g}|{n}"
        out[k] = p.reshape(-1, 3); out[k + "|t"] = (t.reshape(-1, 3)[:, ::-1] if o.matrix_world.determinant() < 0 else t.reshape(-1, 3))   # mirrored objects: restore outward winding
        out[k + "|m"] = mi
        out[k + "|n"] = np.array([s.material.name if s.material else "" for s in o.material_slots] or [""])
    print(g, len(L))
np.savez_compressed(sys.argv[2], **out)
