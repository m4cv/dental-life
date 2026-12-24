"""Quick Cycles pictures for checking the models by eye."""
import sys, bpy, numpy as np, math
def add_mesh(name, v, faces, color, rough=.5):
    me=bpy.data.meshes.new(name); me.from_pydata([(a[0],-a[2],a[1]) for a in v],[],faces); me.update()
    for p in me.polygons: p.use_smooth=True
    o=bpy.data.objects.new(name,me); bpy.context.scene.collection.objects.link(o)
    m=bpy.data.materials.new(name); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value=(*color,1); b.inputs['Roughness'].default_value=rough
    me.materials.append(m); return o
def setup(w=700,h=700,samples=24):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s=bpy.context.scene; s.render.engine='CYCLES'; s.cycles.samples=samples; s.cycles.use_denoising=False
    s.render.resolution_x=w; s.render.resolution_y=h
    s.world=bpy.data.worlds.new('w'); s.world.use_nodes=True; s.world.node_tree.nodes['Background'].inputs[0].default_value=(.75,.8,.9,1); s.world.node_tree.nodes['Background'].inputs[1].default_value=.8
    l=bpy.data.lights.new('s','SUN'); l.energy=3; l.angle=.3; o=bpy.data.objects.new('s',l); o.rotation_euler=(.8,.35,.5); s.collection.objects.link(o)
    c=bpy.data.cameras.new('c'); co=bpy.data.objects.new('c',c); s.collection.objects.link(co); s.camera=co
def shot(path, target, dist, az, h=0, lens=70):
    from mathutils import Vector
    co=bpy.context.scene.camera; co.data.lens=lens
    t=Vector((target[0],-target[2],target[1])); p=t+Vector((math.sin(az)*dist,-math.cos(az)*dist,h)); co.location=p
    co.rotation_euler=(t-p).to_track_quat('-Z','Y').to_euler(); bpy.context.scene.render.filepath=path; bpy.ops.render.render(write_still=True)
