"""A small GLB writer: skinned or static meshes, vertex colours, morph targets, embedded textures."""
import json, struct
import numpy as np


class Glb:
    def __init__(self):
        self.bin = bytearray()
        self.j = {'asset': {'version': '2.0', 'generator': 'dental-life tools/people'}, 'buffers': [{}], 'bufferViews': [], 'accessors': [], 'meshes': [], 'nodes': [], 'materials': [], 'scenes': [{'nodes': []}], 'scene': 0}

    def view(self, raw, target=None):
        while len(self.bin) % 4:
            self.bin.append(0)
        v = {'buffer': 0, 'byteOffset': len(self.bin), 'byteLength': len(raw)}
        if target:
            v['target'] = target
        self.bin += raw
        self.j['bufferViews'].append(v)
        return len(self.j['bufferViews']) - 1

    def acc(self, a, kind, target=34962, norm=False, minmax=False):
        ct = {np.dtype('f4'): 5126, np.dtype('u2'): 5123, np.dtype('u4'): 5125, np.dtype('u1'): 5121, np.dtype('i2'): 5122, np.dtype('i1'): 5120}[a.dtype]
        d = {'bufferView': self.view(a.tobytes(), target), 'componentType': ct, 'count': len(a), 'type': kind}
        if norm:
            d['normalized'] = True
        if minmax:
            d['min'], d['max'] = a.min(0).tolist() if a.ndim > 1 else [int(a.min())], a.max(0).tolist() if a.ndim > 1 else [int(a.max())]
        self.j['accessors'].append(d)
        return len(self.j['accessors']) - 1

    def image(self, raw, mime='image/jpeg'):
        self.j.setdefault('images', []).append({'bufferView': self.view(raw), 'mimeType': mime})
        self.j.setdefault('samplers', [{'magFilter': 9729, 'minFilter': 9987}])
        self.j.setdefault('textures', []).append({'source': len(self.j['images']) - 1, 'sampler': 0})
        return len(self.j['textures']) - 1

    def material(self, name, color=(1, 1, 1), rough=0.8, tex=None, double=False):
        m = {'name': name, 'pbrMetallicRoughness': {'baseColorFactor': [*color, 1], 'metallicFactor': 0, 'roughnessFactor': rough}, 'doubleSided': double}
        if tex is not None:
            m['pbrMetallicRoughness']['baseColorTexture'] = {'index': tex}
        self.j['materials'].append(m)
        return len(self.j['materials']) - 1

    def prim(self, m, pack=False):
        n = np.clip(np.round(m['n'] * 32767), -32767, 32767).astype('i2')
        n = np.c_[n, np.zeros(len(n), 'i2')]  # 4-byte alignment
        a = {}
        if pack:  # 16-bit positions; the node carries the scale back
            q = np.clip(np.round(m['v'] / m['span'] * 32767), -32767, 32767).astype('i2')
            a['POSITION'] = self.acc(np.c_[q, np.zeros(len(q), 'i2')].astype('i2'), 'VEC3', norm=True)
            self.j['bufferViews'][-1]['byteStride'] = 8
            self.j['accessors'][-1]['min'], self.j['accessors'][-1]['max'] = q.min(0).tolist(), q.max(0).tolist()
            for k in ('extensionsUsed', 'extensionsRequired'):
                self.j[k] = ['KHR_mesh_quantization']
        else:
            a['POSITION'] = self.acc(m['v'].astype('f4'), 'VEC3', minmax=True)
        i = self.acc(n.astype('i2'), 'VEC3', norm=True)
        self.j['bufferViews'][-1]['byteStride'] = 8
        a['NORMAL'] = i
        if m.get('uv') is not None:
            uv = m['uv'].astype('f4').copy()
            uv[:, 1] = 1 - uv[:, 1]
            a['TEXCOORD_0'] = self.acc(np.clip(np.round(uv * 65535), 0, 65535).astype('u2'), 'VEC2', norm=True)
        if m.get('c') is not None:
            c = np.clip(np.round(m['c'] * 255), 0, 255).astype('u1')
            a['COLOR_0'] = self.acc(np.c_[c, np.full(len(c), 255, 'u1')], 'VEC4', norm=True)
        if m.get('joints') is not None:
            a['JOINTS_0'] = self.acc(m['joints'].astype('u1'), 'VEC4')
            a['WEIGHTS_0'] = self.acc(m['weights'].astype('u1'), 'VEC4', norm=True)
        tri = m['t'].reshape(-1)
        p = {'attributes': a, 'indices': self.acc(tri.astype('u2' if len(m['v']) < 65536 else 'u4'), 'SCALAR', 34963), 'material': m['mat']}
        if m.get('morph'):
            p['targets'] = [{'POSITION': self.acc(d.astype('f4'), 'VEC3', minmax=True)} for _, d in m['morph']]
        return p

    def mesh(self, name, m, skin=None, pack=False):
        if pack:
            m['span'] = float(np.abs(m['v']).max())
        d = {'name': name, 'primitives': [self.prim(m, pack)]}
        if m.get('morph'):
            d['weights'] = [0.0] * len(m['morph'])
            d['extras'] = {'targetNames': [k for k, _ in m['morph']]}
        self.j['meshes'].append(d)
        nd = {'name': name, 'mesh': len(self.j['meshes']) - 1}
        if pack:
            nd['scale'] = [m['span']] * 3
        if skin is not None:
            nd['skin'] = skin
        self.j['nodes'].append(nd)
        self.j['scenes'][0]['nodes'].append(len(self.j['nodes']) - 1)

    def skeleton(self, bones):
        """bones: list of (name, parent index or -1, world position)"""
        base = len(self.j['nodes'])
        for n, p, w in bones:
            t = np.array(w) - (np.array(bones[p][2]) if p >= 0 else 0)
            self.j['nodes'].append({'name': n, 'translation': [float(x) for x in t]})
        for i, (n, p, w) in enumerate(bones):
            if p >= 0:
                self.j['nodes'][base + p].setdefault('children', []).append(base + i)
            else:
                self.j['scenes'][0]['nodes'].append(base + i)
        ib = np.tile(np.eye(4, dtype='f4'), (len(bones), 1, 1))
        for i, b in enumerate(bones):
            ib[i, 3, :3] = -np.array(b[2])  # column-major
        self.j.setdefault('skins', []).append({'joints': [base + i for i in range(len(bones))], 'inverseBindMatrices': self.acc(ib.reshape(-1, 16), 'MAT4', None), 'skeleton': base})
        return len(self.j['skins']) - 1

    def save(self, path):
        for k in [k for k, v in self.j.items() if v == []]:
            del self.j[k]
        while len(self.bin) % 4:
            self.bin.append(0)
        self.j['buffers'][0]['byteLength'] = len(self.bin)
        js = json.dumps(self.j, separators=(',', ':')).encode()
        js += b' ' * (-len(js) % 4)
        with open(path, 'wb') as f:
            f.write(struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(self.bin)))
            f.write(struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(self.bin), 0x004E4942) + bytes(self.bin))
        print(path, 12 + 16 + len(js) + len(self.bin))
