"""Reads the MakeHuman base mesh, targets, skeleton and weights (all CC0) into numpy arrays.
MH = path to makehuman/data of https://github.com/makehumancommunity/makehuman"""
import json, os
import numpy as np

MH = os.environ.get('MH_DATA', '/tmp/mh/src/mh/makehuman/data')
SCALE = 0.1  # decimetres -> metres


def read_obj(path):
    v, vt, faces, groups = [], [], [], {}
    g = 'default'
    for line in open(path):
        p = line.split()
        if not p:
            continue
        if p[0] == 'v':
            v.append([float(a) for a in p[1:4]])
        elif p[0] == 'vt':
            vt.append([float(a) for a in p[1:3]])
        elif p[0] == 'g':
            g = p[1]
        elif p[0] == 'f':
            c = [q.split('/') for q in p[1:]]
            groups.setdefault(g, []).append(len(faces))
            faces.append(([int(q[0]) - 1 for q in c], [int(q[1]) - 1 if len(q) > 1 and q[1] else 0 for q in c]))
    return np.array(v), np.array(vt), faces, groups


def target(name):
    idx, d = [], []
    for line in open(os.path.join(MH, 'targets', name + '.target')):
        if line.startswith('#') or not line.strip():
            continue
        p = line.split()
        idx.append(int(p[0]))
        d.append([float(a) for a in p[1:4]])
    return np.array(idx, int), np.array(d).reshape(-1, 3)


class Human:
    def __init__(self, mix):
        self.v, self.vt, self.faces, self.groups = read_obj(os.path.join(MH, '3dobjs/base.obj'))
        for name, w in mix.items():
            self.apply(name, w)
        self.v = self.v * SCALE
        skel = json.load(open(os.path.join(MH, 'rigs/default.mhskel')))
        self.bones, self.jdef = skel['bones'], skel['joints']
        self.weights = json.load(open(os.path.join(MH, 'rigs/default_weights.mhw')))['weights']
        self.update_joints()

    def apply(self, name, w):
        i, d = target(name)
        self.v[i] += d * w

    def update_joints(self):
        self.j = {k: self.v[i].mean(0) for k, i in self.jdef.items()}

    def lift(self, dy):
        self.v[:, 1] += dy
        self.j = {k: p + [0, dy, 0] for k, p in self.j.items()}

    def head(self, b):
        return self.j[self.bones[b]['head']]

    def tail(self, b):
        return self.j[self.bones[b]['tail']]


def young(sex, race, muscle='average', weight='average', height=0.0, ideal=0.8):
    m = {f'macrodetails/{r}-{sex}-young': w for r, w in race.items()}
    m[f'macrodetails/universal-{sex}-young-{muscle}muscle-{weight}weight'] = 1
    if height:
        m[f'macrodetails/height/{sex}-young-{muscle}muscle-{weight}weight-{"max" if height > 0 else "min"}height'] = abs(height)
    m[f'macrodetails/proportions/{sex}-young-{muscle}muscle-{weight}weight-idealproportions'] = ideal
    return m


def both(pattern, w):
    return {pattern.replace('*', s): w for s in 'lr'}
