"""Export the patient head to GLB with morph targets Age40 / Age60 / Smile / Blink (for the Three.js engine).
CK_WORK=... .venv-blender/bin/python engines/character/ck_export_glb.py out.glb   — geometry and morphs only; Cycles skin and strands do not transfer."""
import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from ck_person import *
sc=reset(64,64,1); P=Person(hair_n=200); ob=P.ob; u=P.used; V0=agecoords(20); P.pose(20,0); base=P.V[u]
ob.modifiers.clear(); ob.shape_key_add(name='Basis')
for n,d in (('Age40',agecoords(40)-V0),('Age60',agecoords(60)-V0),('Smile',SMILE),('Blink',BLINK)):
    k=ob.shape_key_add(name=n); k.data.foreach_set('co',(base+d[u]).astype('f4').ravel())
m=bpy.data.materials.new('Skin_web'); ob.data.materials.clear(); ob.data.materials.append(m)
bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True); bpy.context.view_layer.objects.active=ob
bpy.ops.export_scene.gltf(filepath=sys.argv[1],use_selection=True,export_morph=True,export_morph_normal=True,export_attributes=False)
