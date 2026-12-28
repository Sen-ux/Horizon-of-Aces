"""Run after build-base-landscape-assets.py with Blender 4.3.2, CPU only.

Only the two dense scans and dense stick pile are simplified. Small source
rocks retain their original geometry and images byte-for-byte from extraction.
Both LOD meshes share one exported material/texture set in a single GLB.
"""
import bpy, json, pathlib, sys
from mathutils import Vector
source=pathlib.Path(sys.argv[sys.argv.index('--')+1]);out=pathlib.Path(sys.argv[sys.argv.index('--')+2]);out.mkdir(parents=True,exist_ok=True)
for name,target in [('cliff-field',24000),('moss-pile',32000),('stick-pile',40000)]:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(source/(name+'.glb')))
    objects=[o for o in bpy.context.scene.objects if o.type=='MESH']
    for o in bpy.context.scene.objects:o.select_set(o in objects)
    bpy.context.view_layer.objects.active=objects[0];bpy.ops.object.join();near=bpy.context.object
    bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
    # Remove duplicated material slots after joining meshes from the same scan.
    slots=list(near.data.materials);canonical=[];mapping={}
    for i,m in enumerate(slots):
        if m not in canonical:canonical.append(m)
        mapping[i]=canonical.index(m)
    assignments=[mapping[p.material_index] for p in near.data.polygons]
    near.data.materials.clear()
    for m in canonical:near.data.materials.append(m)
    for p,i in zip(near.data.polygons,assignments):p.material_index=i
    before=sum(len(p.vertices)-2 for p in near.data.polygons)
    modifier=near.modifiers.new('Source geometry LOD reduction','DECIMATE');modifier.ratio=min(1,target/before);modifier.use_collapse_triangulate=True
    bpy.ops.object.modifier_apply(modifier=modifier.name);near.name=name+'_near'
    far=near.copy();far.data=near.data.copy();bpy.context.collection.objects.link(far);far.name=name+'_far';bpy.context.view_layer.objects.active=far
    modifier=far.modifiers.new('Distant source geometry LOD','DECIMATE');modifier.ratio=.22;modifier.use_collapse_triangulate=True
    bpy.ops.object.modifier_apply(modifier=modifier.name)
    # Collapse can move the extreme vertex by a few centimetres. Give each
    # final LOD an exact ground origin in Blender's Z-up coordinates.
    for obj,lod in [(near,'near'),(far,'far')]:
        # Decimation can leave loose vertices that the glTF exporter drops.
        # Ground the actual triangle surface, not those unrendered leftovers.
        used={i for polygon in obj.data.polygons for i in polygon.vertices}
        low=min(obj.data.vertices[i].co.z for i in used)
        for v in obj.data.vertices:v.co.z-=low
        obj.data.update()
        obj['hoaLOD']=lod
    bpy.ops.object.select_all(action='DESELECT');near.select_set(True);far.select_set(True)
    bpy.ops.export_scene.gltf(filepath=str(out/(name+'.glb')),export_format='GLB',use_selection=True,export_yup=True,export_texcoords=True,export_normals=True,export_tangents=True,export_materials='EXPORT',export_image_format='AUTO',export_extras=True,export_apply=False)
    print('HOA_LOD',json.dumps({'file':name,'sourceTriangles':before,'near':sum(len(p.vertices)-2 for p in near.data.polygons),'far':sum(len(p.vertices)-2 for p in far.data.polygons),'materials':len(canonical)}),flush=True)
