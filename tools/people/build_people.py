"""Builds public/assets/npcs/people.glb: the people of the campus and the driver of the car, each already in its pose
   (standing or seated), one mesh per person, all with one small texture. python3 build_people.py [out.glb]"""
from build_player import *
from recipes import WOMAN_2, MAN

S = 512
SKIN_F, SKIN_M = '#d6a380', '#b98863'
WHITE_UV = np.array([0.004, 0.992])

HIP_REST = 0.85
LAP = {**SIT, 'upperArmL': (-0.50, -0.25, 0.0), 'upperArmR': (-0.50, 0.25, 0.0), 'foreArmL': (-1.05, -0.5, 0), 'foreArmR': (-1.05, 0.5, 0), 'handL': (0.25, -0.75, 0), 'handR': (0.25, 0.75, 0), 'neck': (0.05, 0, 0), 'head': (0.04, 0, 0)}
WHEEL = {**SIT, 'upperArmL': (-0.95, -0.12, 0.0), 'upperArmR': (-0.95, 0.12, 0.0), 'foreArmL': (-0.55, 0, 0), 'foreArmR': (-0.55, 0, 0)}
for s, k in (('L', -1), ('R', 1)):
    for f in ('index', 'middle', 'ring', 'pinky'):
        WHEEL[f'{f}1{s}'] = (0, 0, k * 0.8); WHEEL[f'{f}2{s}'] = (0, 0, k * 1.0)
TALK = {'upperArmL': (-0.35, -0.35, 0), 'foreArmL': (-1.25, -0.3, 0), 'handL': (0, -0.5, 0), 'neck': (0.03, 0.05, 0), 'head': (0.02, 0.08, 0.03), 'upperArmR': (0.05, 0, 0), 'thighL': (-0.05, 0, 0), 'thighR': (0.03, 0, 0)}
# lying back in the dental chair, hands folded on the belly
RECLINE = {'hips': (-1.27, 0, 0), 'thighL': (-0.26, 0, 0.03), 'thighR': (-0.26, 0, -0.03), 'shinL': (0.2, 0, 0), 'shinR': (0.2, 0, 0), 'upperArmL': (-0.12, -0.35, 0.05), 'upperArmR': (-0.12, 0.35, -0.05), 'foreArmL': (-1.0, -0.75, 0), 'foreArmR': (-1.0, 0.75, 0), 'handL': (0.1, -0.5, 0), 'handR': (0.1, 0.5, 0), 'neck': (0.06, 0, 0), 'head': (0.02, 0, 0)}
IDLE = {'upperArmL': (0.06, 0, 0), 'upperArmR': (-0.12, 0, 0), 'foreArmR': (-0.35, 0, 0), 'head': (0.03, -0.12, 0), 'neck': (0.02, -0.06, 0)}


def paint_face(h, faces, eye, ex, tone, lip, **kw):
    uv, tri_, att = [], [], []
    for q, t in faces:
        a = [((h.vt[i][0] - FACE_BOX[0]) / (FACE_BOX[2] - FACE_BOX[0]), (h.vt[i][1] - FACE_BOX[1]) / (FACE_BOX[3] - FACE_BOX[1])) for i in t]
        for k in range(1, len(q) - 1):
            tri_.append([len(uv), len(uv) + 1, len(uv) + 2])
            uv += [a[m] for m in (0, k, k + 1)]
            att.append([h.v[q[m]] for m in (0, k, k + 1)])
    pos, cov = sp.raster(np.array(uv), np.array(tri_), np.array(att), S)
    pos = sp.dilate(pos, cov)
    body = cKDTree(h.v[:BODY])
    roots = []
    for side in 'lr':
        for up in (True, False):
            vi = np.array(sorted({a for i in h.groups[f'helper-{side}-eyelashes-{2 if up else 1}'] for a in h.faces[i][0]}))
            d = body.query(h.v[vi])[0]
            r = h.v[vi][d < np.quantile(d, 0.45)]
            r = r[np.argsort(r[:, 0])]
            rr = np.stack([np.interp(np.linspace(0, len(r) - 1, 120), np.arange(len(r)), r[:, k]) for k in range(3)], 1)
            roots.append((rr, 0.95 if up else 0.5, 0.0024 if up else 0.0013))
    return sp.dilate(sp.face(pos, cov, FACE_BOX, S, [ex, eye[1]], roots, tone, lip, **kw), cov)


def scalp(h, e):
    """short hair: the scalp itself, a finger's width out, thinning to nothing at the hairline"""
    f = []
    for q in body_faces(h):
        c = h.v[q].mean(0)
        y, z, x = c[1] - e[1], c[2] - 0.03, abs(c[0])
        line = np.interp(z, [-0.12, -0.05, 0.0, 0.035, 0.09, 0.13], [-0.055, -0.045, 0.012, 0.030, 0.052, 0.058])
        if y > line and c[1] > e[1] - 0.08:
            f.append(q)
    v, f, _ = compact(h.v, f)
    for l in boundary_loops(f):
        if len(l) > 12:
            v[l] = gaussian_filter1d(v[l], 2.2, axis=0, mode='wrap')
    v, f = subdivide(v, f, 1)
    n = normals(v, f)
    b = sorted({i for l in boundary_loops(f) for i in l})
    d = cKDTree(v[b]).query(v)[0]
    top_ = smooth(e[1] + 0.02, e[1] + 0.10, v[:, 1])
    lift = 0.0015 + smooth(0, 0.030, d) * (0.007 + 0.008 * top_)
    x, y, z = v.T
    lock = 0.0022 * np.sin(120 * x + 40 * z + 2 * np.sin(50 * z)) * smooth(0.005, 0.03, d)
    v = v + n * (lift + lock)[:, None]
    return hem_in(v, f, 0.002, 0.002)


class PersonKit:
    def __init__(self, recipe, sex, slot, hem, scarf, faces_box=True):
        self.h = h = make_body(recipe)
        self.B, self.ix = game_bones(h)
        self.W = skin_weights(h, self.B, self.ix)
        ix, B, W = self.ix, self.B, self.W
        self.e = e = (eye_c(h, 1) + eye_c(h, -1)) / 2
        self.pieces = []  # (kind, v, f, uv or None, weights)
        man = sex == 'm'
        shirt_hem = hem
        coat = top(h, waist=0.92, hem=shirt_hem, ease=0.012 if not man else 0.014, flare=0.075 if not man else 0.006, folds=1.0 if not man else 0.6)
        cd = decimate(*coat, 0.13)
        self.add('coat', cd, coat_weights(h, W, *cd, ix, min(hem, 0.62)))
        tw_ = trousers(h, top_y=0.80, bottom=0.075, n=16)
        tuck_under(tw_, h, max(hem, 0.5))
        legs = [ix(b + s) for b in ('thigh', 'shin') for s in 'LR'] + [ix('hips')]
        w = cloth_weights(h, W, *tw_, 3, legs)
        for s in 'LR':
            o = 'R' if s == 'L' else 'L'
            m = tw_[0][:, 0] * (1 if s == 'L' else -1) > 0
            w[np.ix_(m, (ix('thigh' + o), ix('shin' + o)))] = 0
        self.add('legs', tw_, w / np.maximum(w.sum(1, keepdims=True), 1e-9))
        for part, sh in zip(('shoe', 'sole'), shoes(h)):
            sd = decimate(*sh, 0.35)
            w = np.zeros((len(sd[0]), len(B)))
            w[sd[0][:, 0] > 0, ix('footL')] = 1
            w[sd[0][:, 0] <= 0, ix('footR')] = 1
            self.add(part, sd, w)
        if scarf:
            hj = hijab(h, coat, e, cols=88)
            hd = decimate(hj[0], hj[1], 0.19)
            torso = [ix(b) for b in ('chest', 'neck', 'head', 'shoulderL', 'shoulderR', 'spine', 'upperArmL', 'upperArmR')]
            w = cloth_weights(h, W, *hd, 8, torso)
            hy = smooth(h.head('neck01')[1] - 0.02, h.head('head')[1] - 0.03, hd[0][:, 1])
            w = w * (1 - hy)[:, None]
            w[:, ix('head')] += hy
            self.add('scarf', hd, w / w.sum(1, keepdims=True))
        else:
            s_ = scalp(h, e)
            s_ = decimate(*s_, 0.22)
            w = np.zeros((len(s_[0]), len(B)))
            w[:, ix('head')] = 1
            self.add('hair', s_, w)
        # skin
        head = groupw(h, ('head', 'jaw', 'neck', 'oris', 'levator', 'risorius', 'special', 'temporalis', 'oculi', 'orbicularis', 'eye', 'tongue'))
        hands = groupw(h, ('wrist', 'finger', 'metacarpal'))
        F = [h.faces[i] for i in h.groups['body']]
        inb = lambda t: (h.vt[t] >= [FACE_BOX[0], FACE_BOX[1]]).all() and (h.vt[t] <= [FACE_BOX[2], FACE_BOX[3]]).all()
        ff, plain, hf = [], [], []
        for q, t in F:
            c = h.v[q].mean(0)
            if head[q].mean() > 0.5:
                if inb(t) and c[2] > 0.035 and abs(c[0]) < 0.070 and e[1] - 0.135 < c[1] < e[1] + 0.085:
                    if not scarf or (abs(c[0]) < 0.064 and c[1] < e[1] + 0.066 and c[1] > e[1] - 0.115):
                        ff.append((q, t))
                    elif not scarf:
                        plain.append(q)
            elif hands[q].mean() > 0.04 and c[1] < 0.9:
                hf.append(q)
        if man:
            # the rest of the head and the neck: everything above the collar that looks outward (not the inside of the mouth)
            from mathutils import Vector
            bt = bvh(h.v[:BODY], body_faces(h))
            bn = normals(h.v[:BODY], body_faces(h))
            have = {tuple(q) for q, _ in ff} | {tuple(q) for q in plain}
            for q, t in F:
                c = h.v[q].mean(0)
                if tuple(q) in have or c[1] < h.head('neck01')[1] - 0.10 or abs(c[0]) > 0.10:
                    continue
                n = bn[q].mean(0)
                hit = bt.ray_cast(Vector(c + n * 0.0015), Vector(n), 0.05)
                if hit[0] is None or abs(c[0]) > 0.045:
                    plain.append(q)
        self.face_uv = ff
        box = lambda p: [(slot + (p[0] - FACE_BOX[0]) / (FACE_BOX[2] - FACE_BOX[0])) / 2, (p[1] - FACE_BOX[1]) / (FACE_BOX[3] - FACE_BOX[1])]
        nn = np.concatenate([normals(h.v[:BODY], body_faces(h)), np.zeros((len(h.v) - BODY, 3))])
        v, uv, f, (n, w), _ = split_uv(h.v, ff, np.array([box(p) for p in h.vt]), [nn, W])
        self.pieces.append(('face', v, f, uv, w, n))
        if plain:
            pv, pf, u = compact(h.v, plain)
            self.pieces.append(('skin', pv, pf, None, W[u], nn[u]))
        hv, hq, _ = compact(h.v, hf)
        hd = decimate(hv, hq, 0.24)
        self.add('skin', hd, cloth_weights(h, W, *hd, 0, [i for i, b in enumerate(B) if b[0][-1] in 'LR' and b[0][:-1].startswith(('hand', 'fore', 'thumb', 'index', 'middle', 'ring', 'pinky'))]))
        # eyes: white ball, brown iris, black pupil as small discs
        for k in (1, -1):
            c = eye_c(h, k)
            g = h.groups['helper-l-eye' if k > 0 else 'helper-r-eye']
            ev, ef, _ = compact(h.v, [h.faces[i][0] for i in g])
            w1 = np.zeros((len(ev), len(B)))
            w1[:, ix('head')] = 1
            self.pieces.append(('eyewhite', ev, ef, None, w1, normals(ev, ef)))
            fz = ev[:, 2].max()
            for kind, r, dz in (('iris', 0.0060, 0.0002), ('pupil', 0.0026, 0.0006), ('glint', 0.0009, 0.0010)):
                a = np.linspace(0, 2 * np.pi, 12, endpoint=False)
                o = [0.0016, 0.0018] if kind == 'glint' else [0, 0]
                rim = [[c[0] + o[0] + r * np.cos(t), c[1] + o[1] + r * np.sin(t), fz + dz + 0.0005 - r * r / 0.036] for t in a]
                dv = np.array([[c[0] + o[0], c[1] + o[1], fz + dz + 0.0005]] + rim)
                df = [[0, 1 + i, 1 + (i + 1) % 12] for i in range(12)]
                self.pieces.append((kind, dv, df, None, w1[:1].repeat(13, 0), np.tile([0, 0, 1.0], (13, 1))))

    def add(self, kind, vf, w):
        self.pieces.append((kind, vf[0], vf[1], None, w, None))

    def person(self, angles, colours, skin, seated):
        B = self.B
        out = dict(v=[], n=[], uv=[], c=[], t=[])
        legs = next(p for p in self.pieces if p[0] == 'legs')
        lM = blend(B, legs[4], SIT)
        posed = []
        for kind, v, f, uv, w, n in self.pieces:
            if seated and kind == 'coat':
                M0 = blend(B, w, SIT)
                v = v + sit_delta(M0, v, f, apply(lM, legs[1]), legs[2], True)
            M = blend(B, w, angles)
            p = apply(M, v)
            nn = normals(p, f) if n is None else np.einsum('nij,nj->ni', M[:, :3, :3], n)
            if n is not None and kind == 'face':
                nn /= np.maximum(np.linalg.norm(nn, axis=1), 1e-9)[:, None]
            posed.append((kind, p, f, uv, nn))
        av, af, o = [], [], 0
        for kind, p, f, _, _ in posed:
            if kind in ('iris', 'pupil', 'glint'):
                continue
            av.append(p); af += [[i + o for i in q] for q in f]; o += len(p)
        tree = bvh(np.concatenate(av), af)
        lo = min(p[:, 1].min() for k, p, *_ in posed if k == 'sole') if 'hips' not in angles else min(np.quantile(p[:, 1], 0.02) for k, p, *_ in posed if k == 'coat')
        o = 0
        for kind, p, f, uv, nn in posed:
            a = np.ones(len(p)) if kind in ('iris', 'pupil', 'glint') else np.clip(0.28 + 0.80 * ao(p, nn, tree, 22), 0, 1)
            if kind == 'eyewhite':
                a = a * 0.85
            base = {'face': np.ones(3), 'skin': lin(skin), 'eyewhite': lin('#e9e4df'), 'iris': lin('#3b2416'), 'pupil': lin('#0c0807'), 'glint': np.ones(3)}.get(kind)
            if base is None:
                base = lin(colours[kind])
            out['v'].append(p - [0, lo, 0])
            out['n'].append(nn)
            out['uv'].append(np.tile(WHITE_UV, (len(p), 1)) if uv is None else uv)
            out['c'].append(base * a[:, None])
            out['t'].append(tris(f) + o)
            o += len(p)
        return {k: np.concatenate(x) for k, x in out.items()}

    def walker(self, colours, skin):
        """the same person standing in the rest pose with joints and weights, so the game can make them walk"""
        out = dict(v=[], n=[], uv=[], c=[], t=[], joints=[], weights=[])
        av, af, o = [], [], 0
        for kind, v, f, uv, w, n in self.pieces:
            if kind in ('iris', 'pupil', 'glint'):
                continue
            av.append(v); af += [[i + o for i in q] for q in f]; o += len(v)
        tree = bvh(np.concatenate(av), af)
        lo = min(v[:, 1].min() for kind, v, *_ in self.pieces if kind == 'sole')
        o = 0
        for kind, v, f, uv, w, n in self.pieces:
            nn = normals(v, f) if n is None else n / np.maximum(np.linalg.norm(n, axis=1), 1e-9)[:, None]
            a = np.ones(len(v)) if kind in ('iris', 'pupil', 'glint') else np.clip(0.5 + 0.56 * ao(v, nn, tree, 22), 0, 1)
            base = {'face': np.ones(3), 'skin': lin(skin), 'eyewhite': lin('#e9e4df') * 0.85, 'iris': lin('#3b2416'), 'pupil': lin('#0c0807'), 'glint': np.ones(3)}.get(kind)
            if base is None:
                base = lin(colours[kind])
            j, q = top4(w)
            out['v'].append(v - [0, lo, 0]); out['n'].append(nn)
            out['uv'].append(np.tile(WHITE_UV, (len(v), 1)) if uv is None else uv)
            out['c'].append(base * a[:, None]); out['t'].append(tris(f) + o); out['joints'].append(j); out['weights'].append(q)
            o += len(v)
        return {k: np.concatenate(x) for k, x in out.items()}, lo


if __name__ == '__main__':
    out = sys.argv[1] if len(sys.argv) > 1 else '../../public/assets/npcs/people.glb'
    new_scene()
    F1 = PersonKit({**PLAYER, 'expression/units/caucasian/mouth-corner-puller': 0.25}, 'f', 0, 0.50, True)
    F2 = PersonKit(WOMAN_2, 'f', 0, 0.16, True)   # the long dark abaya
    F3 = PersonKit(WOMAN_2, 'f', 0, 0.50, True)
    M1 = PersonKit(MAN, 'm', 1, 0.76, False)
    print('kits done')
    fa = paint_face(F1.h, F1.face_uv, F1.e, eye_c(F1.h, 1)[0], SKIN_F, '#b06862')
    ma = paint_face(M1.h, M1.face_uv, M1.e, eye_c(M1.h, 1)[0], SKIN_M, '#9c6455', stubble=0.42, brow_w=1.35, liner=0.55, brow='#1d1512')
    at = np.concatenate([fa, ma], 1)
    at[-10:, :10] = 1
    im = Image.fromarray((np.clip(at[::-1], 0, 1) * 255).astype(np.uint8))
    im.save('/tmp/look/people_atlas.png')
    G = Glb()
    buf = io.BytesIO(); im.save(buf, 'JPEG', quality=88)
    mat = G.material('people', rough=0.8, tex=G.image(buf.getvalue()))
    W_, D_ = '#f0f1f4', '#2f2e37'
    P = [  # name = look + pose of uniLayout.ts
        ('p0-sit', M1, LAP, dict(coat='#2d3f5e', legs='#2a2d35', shoe='#1d1c1e', sole='#111111', hair='#17130f'), True),
        ('p1-stand', M1, TALK, dict(coat='#e4dfd2', legs='#3a3d45', shoe='#3a2a20', sole='#1a1513', hair='#1d1713'), False),
        ('p2-sit', F1, LAP, dict(coat=W_, scarf='#c08f8c', legs=D_, shoe='#cbb8aa', sole='#ece7df'), True),
        ('p2-stand', F1, TALK, dict(coat=W_, scarf='#c08f8c', legs=D_, shoe='#cbb8aa', sole='#ece7df'), False),
        ('p3-sit', F3, LAP, dict(coat='#25262c', scarf='#34343d', legs='#1f1f25', shoe='#222226', sole='#111111'), True),
        ('p3-stand', F2, IDLE, dict(coat='#25262c', scarf='#34343d', legs='#1f1f25', shoe='#222226', sole='#111111'), False),
        ('p4-sit', F3, LAP, dict(coat=W_, scarf='#56779f', legs=D_, shoe='#4a5568', sole='#ece7df'), True),
        ('p5-sit', M1, LAP, dict(coat='#5b7a99', legs='#33363e', shoe='#2a2522', sole='#111111', hair='#17130f'), True),
        ('p6-sit', F3, LAP, dict(coat=W_, scarf='#7f7f89', legs=D_, shoe='#cbb8aa', sole='#ece7df'), True),
        ('p6-stand', F3, IDLE, dict(coat=W_, scarf='#7f7f89', legs=D_, shoe='#cbb8aa', sole='#ece7df'), False),
        ('recline-man', M1, RECLINE, dict(coat='#6f8fa8', legs='#33363e', shoe='#2a2522', sole='#111111', hair='#17130f'), False),
        ('recline-woman', F3, RECLINE, dict(coat='#8a6f8f', scarf='#d8c3a5', legs='#2c2b33', shoe='#4a3a36', sole='#1a1513'), False),
        ('recline-abaya', F2, RECLINE, dict(coat='#25262c', scarf='#34343d', legs='#1f1f25', shoe='#222226', sole='#111111'), False),
        ('driver', F1, WHEEL, dict(coat=W_, scarf='#c99c97', legs=D_, shoe='#ddc9bb', sole='#f0ebe4'), True),
    ]
    for name, kit, ang, col, seated in P:
        m = kit.person(ang, col, SKIN_M if kit is M1 else SKIN_F, seated)
        m['mat'] = mat
        G.mesh(name, m, pack=True)
        print(name, len(m['t']))
    G.save(out)
    # the people who walk: skinned, each with its own skeleton (joint names get the person's prefix)
    H = Glb()
    buf = io.BytesIO(); im.save(buf, 'JPEG', quality=86)
    hm = H.material('walkers', rough=0.8, tex=H.image(buf.getvalue()))
    for name, kit, col in [
        ('man', M1, dict(coat='#d9d3c4', legs='#3a3d45', shoe='#3a2a20', sole='#1a1513', hair='#1d1713')),
        ('student', F3, dict(coat=W_, scarf='#56779f', legs=D_, shoe='#4a5568', sole='#ece7df')),
        ('abaya', F2, dict(coat='#25262c', scarf='#34343d', legs='#1f1f25', shoe='#222226', sole='#111111')),
    ]:
        m, lo = kit.walker(col, SKIN_M if kit is M1 else SKIN_F)
        m['mat'] = hm
        skel = H.skeleton([(f'{name}_{n}', p, np.array(w) - [0, lo, 0]) for n, p, w in kit.B])
        H.mesh(name, m, skel)
        print('walker', name, len(m['t']))
    H.save(os.path.join(os.path.dirname(out), 'walkers.glb'))
