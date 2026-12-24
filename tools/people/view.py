"""python3 view.py model.glb outPrefix — quick Cycles pictures of a finished model"""
import sys, math, bpy
from render import setup, shot
def run(path, out, views, size=(600, 800), samples=24):
    setup(*size, samples); bpy.ops.import_scene.gltf(filepath=path)
    for m in bpy.data.materials:
        nt = m.node_tree
        if not nt: continue
        b = next((n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'), None)
        if not b: continue
        inp = b.inputs['Base Color']; src = inp.links[0].from_socket if inp.links else None
        if any(n.type in ('MIX', 'VERTEX_COLOR', 'ATTRIBUTE') for n in nt.nodes): continue
        a = nt.nodes.new('ShaderNodeVertexColor'); a.layer_name = 'Color'
        mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs[0].default_value = 1
        nt.links.new(a.outputs[0], mx.inputs[6])
        if src: nt.links.new(src, mx.inputs[7])
        else: mx.inputs[7].default_value = inp.default_value
        nt.links.new(mx.outputs[2], inp)
    fs = []
    for i, (t, d, az, hh, lens) in enumerate(views):
        f = f'{out}{i}.png'; shot(f, t, d, az, hh, lens); fs.append(f)
    return fs
if __name__ == '__main__':
    import os
    if os.environ.get('FACE'): run(sys.argv[1], sys.argv[2], [([0,1.49,.05],.75,0,0,70),([0,1.49,.05],.75,-.75,0,70)]); sys.exit()
    run(sys.argv[1], sys.argv[2], [([0,.82,0],3.6,0,.1,70),([0,.82,0],3.6,.8,.1,70),([0,.82,0],3.6,3.14,.3,70),([0,1.49,.05],.75,0,0,70),([0,1.49,.05],.75,.75,0,70),([.27,.78,.05],.7,.6,.1,70)])
