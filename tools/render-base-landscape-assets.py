"""Offline CPU source inspection: Blender --factory-startup --disable-autoexec."""
import bpy, math, pathlib, sys
from mathutils import Vector
args=sys.argv[sys.argv.index('--')+1:];folder=pathlib.Path(args[0]);output=pathlib.Path(args[1]);output.mkdir(parents=True,exist_ok=True)
for path in sorted(folder.glob('*.glb')):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(path))
    for o in bpy.context.scene.objects:
        if o.type=='MESH' and o.name.endswith('_far'):o.hide_render=True
    objects=[o for o in bpy.context.scene.objects if o.type=='MESH' and not o.hide_render]
    points=[o.matrix_world@Vector(corner) for o in objects for corner in o.bound_box]
    low=Vector([min(p[i] for p in points) for i in range(3)]);high=Vector([max(p[i] for p in points) for i in range(3)])
    size=high-low;centre=(low+high)/2;r=max(size)*.8
    bpy.ops.object.camera_add(location=centre+Vector((r,-r*1.5,r*.95)))
    camera=bpy.context.object;camera.rotation_euler=(centre-camera.location).to_track_quat('-Z','Y').to_euler();camera.data.type='ORTHO';camera.data.ortho_scale=max(size)*1.65;bpy.context.scene.camera=camera
    bpy.ops.object.light_add(type='AREA',location=centre+Vector((r,-r,r*2)));bpy.context.object.data.energy=1600*r*r/16;bpy.context.object.data.shape='DISK';bpy.context.object.data.size=r*1.5
    bpy.context.object.rotation_euler=(centre-bpy.context.object.location).to_track_quat('-Z','Y').to_euler()
    bpy.ops.object.light_add(type='AREA',location=centre+Vector((-r,r*.2,r)));bpy.context.object.data.energy=600*r*r/16;bpy.context.object.data.size=r*2
    bpy.context.object.rotation_euler=(centre-bpy.context.object.location).to_track_quat('-Z','Y').to_euler()
    world=bpy.data.worlds.new('Inspection world');world.use_nodes=True;world.node_tree.nodes['Background'].inputs[0].default_value=(.12,.16,.21,1);world.node_tree.nodes['Background'].inputs[1].default_value=.6;bpy.context.scene.world=world
    scene=bpy.context.scene;scene.render.engine='CYCLES';scene.cycles.device='CPU';scene.cycles.samples=20;scene.cycles.use_denoising=False
    scene.render.resolution_x=384;scene.render.resolution_y=300;scene.render.resolution_percentage=100;scene.render.image_settings.file_format='PNG';scene.render.film_transparent=False
    scene.render.filepath=str(output/(path.stem+'.png'));bpy.ops.render.render(write_still=True)
