"""Builds public/assets/character/player.glb: the student, skinned, with a blink and a smile morph.
   python3 build_player.py [out.glb]   (needs: pip install bpy numpy scipy pillow; MH_DATA, MPFB_TEX)"""
import io, sys, pickle
import numpy as np
from PIL import Image
from scipy.spatial import cKDTree
from mh import *
from posing import *
from garments import *
from recipes import PLAYER, REST_SMILE, SMILE, TONE, LIPS, BROW, LOOK, SCARF_WINDOW, ABAYA
import skin_paint as sp
from glb import Glb

SIZE = 1024
TEETH = (50, 0, 300, 26)  # x, y, width, height of the teeth in the atlas
FACE_BOX = (0.70, 0.30, 1.0, 0.60)
HAND_BOX = (0.565, 0.008, 0.768, 0.211)
lin = lambda h: np.where(sp.srgb(h) <= 0.04045, sp.srgb(h) / 12.92, ((sp.srgb(h) + 0.055) / 1.055) ** 2.4)

# game bone -> MakeHuman bones whose weights it takes
MAP = [('hips', ('root', 'pelvis', 'spine05')), ('spine', ('spine04', 'spine03')), ('chest', ('spine02', 'spine01', 'breast', 'clavicle')), ('neck', ('neck01', 'neck02'))]


def game_bones(h):
    j = h.head
    mid = lambda b: j(b) * [0, 1, 1]
    B = [('hips', -1, [0, j('upperleg01.L')[1], 0]), ('spine', 0, [0, 0.95, 0.0]), ('chest', 1, [0, 1.09, 0.0]), ('neck', 2, mid('neck01')), ('head', 3, mid('neck03')),
         ('eyeL', 4, eye_c(h, 1)), ('eyeR', 4, eye_c(h, -1))]
    ix = lambda n: next(i for i, b in enumerate(B) if b[0] == n)
    for s in 'LR':
        B.append((f'shoulder{s}', 2, (j(f'clavicle.{s}') * 0.3 + j(f'upperarm01.{s}') * 0.7)))
        B.append((f'upperArm{s}', len(B) - 1, j(f'upperarm01.{s}')))
        B.append((f'foreArm{s}', len(B) - 1, j(f'lowerarm01.{s}')))
        B.append((f'hand{s}', len(B) - 1, j(f'wrist.{s}')))
        w = len(B) - 1
        for f, n in FINGERS.items():
            B.append((f'{n}1{s}', w, j(f'finger{f}-1.{s}')))
            B.append((f'{n}2{s}', len(B) - 1, j(f'finger{f}-2.{s}')))
    for s in 'LR':
        B.append((f'thigh{s}', 0, j(f'upperleg01.{s}')))
        B.append((f'shin{s}', len(B) - 1, j(f'lowerleg01.{s}')))
        B.append((f'foot{s}', len(B) - 1, j(f'foot.{s}')))
    return B, ix


def eye_c(h, k):
    g = h.groups['helper-l-eye' if k > 0 else 'helper-r-eye']
    i = sorted({a for q in g for a in h.faces[q][0]})
    p = h.v[i]
    return (p.min(0) + p.max(0)) / 2 - [0, 0, 0.0015]


def skin_weights(h, B, ix):
    W = np.zeros((len(h.v), len(B)))
    for b, vw in h.weights.items():
        base, _, s = b.partition('.')
        t = None
        for n, pre in MAP:
            if base.startswith(pre):
                t = [(n, 1.0)]
        if base.startswith('shoulder01'): t = [(f'shoulder{s}', 1.0)]
        elif base.startswith('upperarm01'): t = [(f'upperArm{s}', 1.0)]
        elif base.startswith('upperarm02'): t = [(f'upperArm{s}', 1.0)]
        elif base.startswith('lowerarm'): t = [(f'foreArm{s}', 1.0)]
        elif base.startswith(('wrist', 'metacarpal')): t = [(f'hand{s}', 1.0)]
        elif base.startswith('finger'): t = [(f'{FINGERS[int(base[6])]}{min(int(base[8]), 2)}{s}', 1.0)]
        elif base.startswith('upperleg'): t = [(f'thigh{s}', 1.0)]
        elif base.startswith('lowerleg'): t = [(f'shin{s}', 1.0)]
        elif base.startswith(('foot', 'toe')): t = [(f'foot{s}', 1.0)]
        elif t is None: t = [('head', 1.0)]
        for i, a in vw:
            for n, k in t:
                W[i, ix(n)] += a * k
    W[W.sum(1) < 1e-6, ix('head')] = 1
    return W / W.sum(1, keepdims=True)


def cloth_weights(h, W, v, f, blur=6, allow=None):
    n = 13380
    use = np.arange(n) if allow is None else np.where(W[:n][:, allow].sum(1) > 0.6)[0]
    d, i = cKDTree(h.v[use]).query(v, k=6)
    k = 1 / (d + 0.004) ** 2
    out = (W[use][i] * (k / k.sum(1, keepdims=True))[..., None]).sum(1)
    nb = neighbours(len(v), f)
    import scipy.sparse as ss
    r = np.concatenate([np.full(len(s), a) for a, s in enumerate(nb)])
    M = ss.csr_matrix((np.concatenate([np.full(len(s), 1 / max(1, len(s))) for s in nb]), (r, np.concatenate(nb))), (len(v), len(v)))
    for _ in range(blur):
        out = 0.5 * out + 0.5 * (M @ out)
    if allow is not None:
        z = np.zeros_like(out)
        z[:, allow] = out[:, allow]
        out = z
    return out / out.sum(1, keepdims=True)


def sleeve_mask(v, f, y=1.14):
    """1 on the sleeves, 0 on the trunk: below the armpits they are separate pieces of the surface"""
    import scipy.sparse as ss
    from scipy.sparse.csgraph import connected_components
    e = np.array([(q[i], q[i - 1]) for q in f for i in range(len(q)) if v[q[i]][1] < y and v[q[i - 1]][1] < y])
    _, lab = connected_components(ss.csr_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), (len(v), len(v))), False)
    m = np.zeros(len(v))
    for c in np.unique(lab[v[:, 1] < y]):
        i = lab == c
        m[i] = abs(v[i, 0].mean()) > 0.14
    # above the armpit: by the side the point lies on
    up = v[:, 1] >= y
    m[up] = smooth(0.125, 0.185, np.abs(v[up, 0]))
    return m


def coat_weights(h, W, v, f, ix, hem):
    arms = [ix(b + s) for b in ('shoulder', 'upperArm', 'foreArm', 'hand') for s in 'LR']
    trunk = [ix(b) for b in ('hips', 'spine', 'chest', 'neck', 'shoulderL', 'shoulderR')]
    m = sleeve_mask(v, f)[:, None]
    w = cloth_weights(h, W, v, f, 4, arms) * m + cloth_weights(h, W, v, f, 4, trunk) * (1 - m)
    nb = neighbours(len(v), f)
    for _ in range(3):
        w = np.array([0.5 * w[i] + 0.5 * w[nb[i]].mean(0) for i in range(len(v))])
    t = smooth(0.90, max(hem, 0.50) + 0.14, v[:, 1])
    arm = m[:, 0]
    t = t * (arm < 0.3)
    L = smooth(-0.07, 0.07, v[:, 0])
    s = np.zeros_like(w)
    leg = 0.93 * t
    s[:, ix('thighL')], s[:, ix('thighR')], s[:, ix('hips')] = leg * L, leg * (1 - L), 1 - leg
    k = (smooth(0.96, 0.88, v[:, 1]) * (arm < 0.3))[:, None]
    return w * (1 - k) + s * k


SIT = {'thighL': (-1.35, 0, 0), 'thighR': (-1.35, 0, 0), 'shinL': (1.35, 0, 0), 'shinR': (1.35, 0, 0)}


def blend(B, w, angles):
    """per-vertex matrices for joint rotations given as (x, y, z) Euler angles, applied like three.js applies XYZ"""
    T = np.tile(np.eye(4), (len(B), 1, 1))
    for i, (n, p, c) in enumerate(B):
        ax, ay, az = angles.get(n, (0, 0, 0))
        M = np.eye(4)
        M[:3, :3] = rot([1, 0, 0], ax) @ rot([0, 1, 0], ay) @ rot([0, 0, 1], az)
        M[:3, 3] = np.array(c) - M[:3, :3] @ np.array(c)
        T[i] = (T[p] if p >= 0 else np.eye(4)) @ M
    return np.einsum('ni,ijk->njk', w, T)


def apply(M, v):
    return np.einsum('nij,nj->ni', M, np.c_[v, np.ones(len(v))])[:, :3]


def sit_delta(M, v, f, tv, tf, coat):
    """what lays the coat (or something sewn on it) over the seated thighs tv, given in the rest pose"""
    p = apply(M, v)
    q = p.copy()
    low = v[:, 1] < 0.90
    gap = 0.010 if coat else 0.014
    front = low & (p[:, 2] > 0.02)
    # whatever is between or inside the legs comes up to the level of the thighs
    for _ in range(3):
        q[front] = push_out(q[front], tv, tf, gap)
    legtop = np.array([tv[np.abs(tv[:, 2] - z) < 0.03, 1].max() if (np.abs(tv[:, 2] - z) < 0.03).any() else -9 for z in q[:, 2]])
    fr = front & (np.abs(q[:, 0]) < 0.165) & (v[:, 2] > 0.03)
    lift = legtop + gap - 0.05 * smooth(0.09, 0.17, np.abs(q[:, 0]))
    q[fr, 1] = np.maximum(q[fr, 1], lift[fr])
    if coat:
        nb = neighbours(len(v), f)
        m = np.where(low & (v[:, 1] < 0.88))[0]
        d = q - p
        for _ in range(4):
            d[m] = np.array([0.5 * d[i] + 0.5 * d[nb[i]].mean(0) for i in m])
        q = p + d
        q[front] = push_out(q[front], tv, tf, gap * 0.7)
    return np.einsum('nij,nj->ni', np.linalg.inv(M[:, :3, :3]), q - p)


def tuck_under(trou, h, hem, by=0.018):
    """the part of the trousers nobody sees, under the coat, is made slimmer so that it never shows through"""
    v = trou[0]
    for s, k in (('L', 1), ('R', -1)):
        m = v[:, 0] * k > 0
        hp, kn = h.head(f'upperleg01.{s}'), h.head(f'lowerleg01.{s}')
        t = (v[m, 1] - kn[1]) / (hp[1] - kn[1])
        c = np.stack([kn[0] + (hp[0] - kn[0]) * t, kn[2] + (hp[2] - kn[2]) * t], 1)
        d = v[m][:, [0, 2]] - c
        r = np.linalg.norm(d, axis=1, keepdims=True)
        a = (by * smooth(hem + 0.03, hem + 0.12, v[m, 1]))[:, None]
        q = v[m]
        q[:, [0, 2]] = c + d * np.maximum(r - a, 0.03) / np.maximum(r, 1e-6)
        v[m] = q


def top4(w):
    j = np.argsort(-w, 1)[:, :4]
    a = np.take_along_axis(w, j, 1)
    a = a / a.sum(1, keepdims=True)
    q = np.floor(a * 255).astype(int)
    q[:, 0] += 255 - q.sum(1)
    j = np.where(q > 0, j, 0)
    return j, q


def tris(f):
    return np.array([[q[0], q[k], q[k + 1]] for q in f for k in range(1, len(q) - 1)], int)


def ao(points, nrm, tree, rays=40, dist=0.30, seed=0, floor=True):
    from mathutils import Vector
    rng = np.random.default_rng(seed)
    u, p = np.linspace(0.02, 0.98, rays), rng.permutation(rays) / rays * 2 * np.pi
    loc = np.stack([np.sqrt(u) * np.cos(p), np.sqrt(u) * np.sin(p), np.sqrt(1 - u)], 1)
    out = np.zeros(len(points))
    for i, (q, n) in enumerate(zip(points, nrm)):
        t = np.cross(n, [0.0, 1, 0] if abs(n[1]) < 0.9 else [1.0, 0, 0])
        t /= np.linalg.norm(t)
        D = loc @ np.array([t, np.cross(n, t), n])
        o = Vector(q + n * 0.0015)
        s = 0.0
        for d in D:
            hit = tree.ray_cast(o, Vector(d), dist)
            s += 1 if hit[0] is None else (hit[3] / dist) ** 0.6 * 0.9
        out[i] = s / rays
    return out


def load_eyes(h):
    """the CC0 high-poly eyeballs, fitted to this face the way MakeHuman fits clothes"""
    v0, vt, faces, _ = read_obj(os.path.join(MH, 'eyes/high-poly/high-poly.obj'))
    sc, rows, on = {}, [], False
    for line in open(os.path.join(MH, 'eyes/high-poly/high-poly.mhclo')):
        p = line.split()
        if not p or p[0].startswith('#'):
            continue
        if p[0] in ('x_scale', 'y_scale', 'z_scale'):
            ax = 'xyz'.index(p[0][0])
            sc[ax] = abs(h.v[int(p[1])][ax] - h.v[int(p[2])][ax]) / float(p[3])
        elif p[0] == 'verts':
            on = True
        elif on:
            if len(p) < 9:
                if not p[0].isdigit():
                    break
                rows.append(([int(p[0])] * 3, [1, 0, 0], [0, 0, 0]))
            else:
                rows.append(([int(a) for a in p[:3]], [float(a) for a in p[3:6]], [float(a) for a in p[6:9]]))
    v = np.array([(h.v[i] * np.array(w)[:, None]).sum(0) + np.array(o) * [sc[0], sc[1], sc[2]] for i, w, o in rows])
    return v, vt, faces


def split_uv(v, faces, vt, extra):
    """one vertex per (position, uv) pair; carries per-vertex arrays along"""
    key, vi, uv, out = {}, [], [], []
    for q, t in faces:
        r = []
        for a, b in zip(q, t):
            k = (a, b)
            if k not in key:
                key[k] = len(vi)
                vi.append(a)
                uv.append(vt[b])
            r.append(key[k])
        out.append(r)
    vi = np.array(vi)
    return v[vi], np.array(uv), out, [e[vi] for e in extra], vi


def make_body(recipe):
    h = Human(recipe)
    P = stand(h)
    P.bake()
    h.lift(-h.v[:BODY, 1].min())
    # the game's skeleton: ankles at 8 cm, knees at 45, hips at 85
    an, kn, hp = (h.head(b)[1] for b in ('foot.L', 'lowerleg01.L', 'upperleg01.L'))
    src, dst = [0, an, kn, hp, 3], [0, 0.08, 0.45, 0.85, 3 + 0.85 - hp]
    h.v = remap_height(h.v, src, dst)
    h.j = {k: np.array([p[0], np.interp(p[1], src, dst), p[2]]) for k, p in h.j.items()}
    return h


def lashes(h, side, upper, n, thick):
    """single hairs between the root line and the tip line of MakeHuman's lash strips"""
    g = f'helper-{side}-eyelashes-{2 if upper else 1}'
    q = [h.faces[i][0] for i in h.groups[g]]
    vi = sorted({a for x in q for a in x})
    k = 1 if side == 'l' else -1
    body = cKDTree(h.v[:BODY])
    d = body.query(h.v[vi])[0]
    order = np.argsort(d)
    rows = {}
    return q, vi, d


if __name__ == '__main__':
    out = sys.argv[1] if len(sys.argv) > 1 else '../../public/assets/character/player.glb'
    HEM = 0.50
    rec = {**PLAYER, **REST_SMILE}
    h = make_body(rec)
    B, ix = game_bones(h)
    W = skin_weights(h, B, ix)
    e = (eye_c(h, 1) + eye_c(h, -1)) / 2
    e[2] = h.v[:BODY, 2][(np.abs(h.v[:BODY, 0]) < 0.05) & (np.abs(h.v[:BODY, 1] - e[1]) < 0.02)].max()
    print('eye', e, 'top', h.v[:BODY, 1].max())
    new_scene()
    coat = top(h, hem=HEM)
    hj = hijab(h, coat, e, outline=SCARF_WINDOW)
    coat_d = decimate(*coat, 0.46)
    ct = bvh(*coat_d)  # what is sewn on follows the final, lighter surface
    # ---- small sewn parts, all on the front of the coat
    parts = []
    WHITE, EDGE = '#f1f2f5', '#e4e6ec'
    parts.append((patch(ct, -0.017, 0.017, HEM + 0.014, 1.20, 0.0036, 3, 46), WHITE))
    for x in (0.115, -0.115):
        a, b = sorted((x - 0.058, x + 0.058))
        parts.append((patch(ct, a, b, 0.72, 0.86, 0.0038, 9, 9, 0.012), WHITE))
        parts.append((patch(ct, a, b, 0.842, 0.862, 0.0058, 9, 2), WHITE))
    for y in (1.15, 1.03, 0.91, 0.79, 0.67):
        parts.append((disc(bvh(*parts[0][0]), 0, y, 0.0088, 0.0032), '#efe9dc'))
    # ---- what she pins on it: a chest pocket, a pink badge and a blue tag
    parts.append((patch(ct, -0.124, -0.076, 1.030, 1.092, 0.0032, 7, 8, 0.008), WHITE))
    parts.append((patch(ct, -0.125, -0.075, 1.080, 1.094, 0.0042, 7, 2), WHITE))
    pt = bvh(np.concatenate([p_[0][0] for p_ in parts[-2:]]), parts[-2][0][1] + [[a + len(parts[-2][0][0]) for a in q] for q in parts[-1][0][1]])
    n_coat = len(parts)
    parts.append((patch(pt, -0.1185, -0.0935, 1.0610, 1.0790, 0.0022, 6, 4), '#2c1720'))
    parts.append((patch(pt, -0.1170, -0.0950, 1.0622, 1.0778, 0.0032, 6, 4), '#e8789f'))
    parts.append((patch(pt, -0.1130, -0.0990, 1.0715, 1.0745, 0.0038, 5, 2), '#fbe3ec'))
    parts.append((patch(pt, -0.1145, -0.0975, 1.0655, 1.0685, 0.0038, 5, 2), '#fbe3ec'))
    parts.append((patch(pt, -0.0895, -0.0800, 1.0640, 1.0785, 0.0026, 3, 4), '#2f66b8'))
    n_pins = len(parts) - n_coat
    st = strap(ct, [0.105, 1.345, 0], [-0.185, 0.87, 0.02])
    parts.append(((st[0], fix_winding(*st, np.array([0, 1.1, 0]))), '#d9a99f'))
    # the scarf passes over the strap, not through it
    near = cKDTree(st[0]).query(hj[0])[0]
    over = near < 0.030
    lifted = push_out(hj[0], *coat_d, 0.0165)
    k = smooth(0.030, 0.012, near)[:, None]
    hj[0][over] = (hj[0] * (1 - k) + lifted * k)[over]
    from mathutils import Vector
    # what the scarf hides of the strap is left out, or a raised arm would push it through
    ht_ = bvh(hj[0], hj[1])
    hem_k = cKDTree(hj[0][[i for l in boundary_loops(hj[1]) for i in l]])
    def hidden(q):
        c = st[0][q].mean(0)
        o = c - np.array([0, c[1], 0.01]); o /= np.linalg.norm(o)
        return ht_.ray_cast(Vector(c), Vector(o), 0.08)[0] is not None and hem_k.query(c)[0] > 0.028
    kv, kf, _ = compact(st[0], [q for q in st[1] if not hidden(q)])
    parts[-1] = ((kv, fix_winding(kv, kf, np.array([0, 1.1, 0]))), parts[-1][1])
    # ---- handbag on the right hip
    bagc = np.array([-0.150, 0.80, 0.150])
    R = rot([0, 1, 0], -0.75)
    for size, off, col, bul in (((0.170, 0.122, 0.056), (0, 0, 0), '#ecdfcd', 0.22), ((0.174, 0.068, 0.061), (0, 0.030, 0.001), '#e0b7ac', 0.2), ((0.024, 0.015, 0.010), (0, 0.000, 0.035), '#c9a35a', 0.3)):
        pv, pf = pillow(size, bul, 7)
        parts.append((((pv + off) @ R.T + bagc, pf), col))
    # ---- watch
    wr, el = h.head('wrist.R'), h.head('lowerarm01.R')
    ax = (el - wr) / np.linalg.norm(el - wr)
    cuff_tree = bvh(h.v[:BODY], body_faces(h))
    from mathutils import Vector
    u = np.cross(ax, [0, 0, 1.0]); u /= np.linalg.norm(u); w_ = np.cross(ax, u)
    ring = []
    for t in np.linspace(0, 2 * np.pi, 20, endpoint=False):
        d = u * np.cos(t) + w_ * np.sin(t)
        c0 = wr - ax * 0.004
        q = np.array(cuff_tree.ray_cast(Vector(c0 + d * 0.042), Vector(-d))[0])
        ring.append([q + ax * a + d * b for a, b in ((-0.004, 0.0), (-0.004, 0.0022), (0.004, 0.0022), (0.004, 0.0))])
    rv = np.array(ring).reshape(-1, 3)
    rf = [[i * 4 + k, i * 4 + k + 1, ((i + 1) % 20) * 4 + k + 1, ((i + 1) % 20) * 4 + k] for i in range(20) for k in range(3)]
    parts.append(((rv, fix_winding(rv, rf, wr)), '#c9a35a'))
    # ---- flower on the scarf, by her right temple
    ht = bvh(hj[0], hj[1])
    fd = np.array([-0.80, 0.14, 0.58]); fd /= np.linalg.norm(fd)
    q, n, _, _ = ht.ray_cast(Vector(np.array([0, e[1] + 0.01, 0.03]) + fd * 0.3), Vector(-fd))
    q, n = np.array(q), np.array(n) * np.sign(np.array(n) @ fd)
    fu = np.cross([0, 1, 0], n); fu /= np.linalg.norm(fu); fw = np.cross(n, fu)
    flower = []
    for layer, (cnt, r0, size, lift, col) in enumerate(((6, 0.0125, 0.0115, 0.0025, '#cf4f7c'), (5, 0.0070, 0.0085, 0.0055, '#e27a9f'))):
        for i in range(cnt):
            a = 2 * np.pi * (i + 0.5 * layer) / cnt
            g = np.linspace(-1, 1, 5)
            pv = []
            for s_ in g:
                for t_ in g:
                    rr = np.hypot(s_, t_); k = max(abs(s_), abs(t_)) / rr if rr else 1
                    pv.append([s_ * k * size * 0.95, t_ * k * size * 0.8, (s_ * k + 1) ** 2 * 0.0016 - 0.0010 * (t_ * k) ** 2])
            pv = np.array(pv)
            c, s = np.cos(a), np.sin(a)
            X, Y = pv[:, 0] + r0, pv[:, 1]
            P3 = q + n * (0.004 + lift + pv[:, 2])[:, None] + fu * (X * c - Y * s)[:, None] + fw * (X * s + Y * c)[:, None]
            pf = [[i_ * 5 + j_, (i_ + 1) * 5 + j_, (i_ + 1) * 5 + j_ + 1, i_ * 5 + j_ + 1] for i_ in range(4) for j_ in range(4)]
            flower.append(((np.concatenate([P3, P3 - n * 0.0012]), pf + [[x + 25 for x in y[::-1]] for y in pf]), col))
    pv, pf = pillow((0.010, 0.010, 0.008), 0.9, 4)
    flower.append(((q + n * 0.012 + pv[:, :1] * fu + pv[:, 1:2] * fw + pv[:, 2:] * n, pf), '#8f2348'))

    # the coat gives way under the scarf, so a raised shoulder does not push through it
    from mathutils import Vector as Vec
    st_, nn_ = bvh(hj[0], hj[1]), normals(*coat_d)
    hemline = cKDTree(hj[0][[i for l in boundary_loops(hj[1]) for i in l]])
    hem_d = hemline.query(coat_d[0])[0]
    for i, (p_, n_) in enumerate(zip(coat_d[0].copy(), nn_)):
        if p_[1] > 1.12 and st_.ray_cast(Vec(p_), Vec(n_), 0.06)[0] is not None:
            coat_d[0][i] = p_ - n_ * 0.022 * smooth(0.012, 0.05, hem_d[i])
    # ---- decimate the big pieces
    hij_d = decimate(hj[0], hj[1], 0.50)
    skirt = abaya_skirt(h, coat_d)
    s1, s2 = shoes(h)
    pickle.dump(dict(coat=coat), open('/tmp/look/coat.pkl', 'wb'))

    cloth = []  # (v, f, colour, weights)
    cloth.append((*coat_d, WHITE, coat_weights(h, W, *coat_d, ix, HEM)))
    torso = [ix(b) for b in ('chest', 'neck', 'head', 'shoulderL', 'shoulderR', 'spine', 'upperArmL', 'upperArmR')]
    hw = cloth_weights(h, W, *hij_d, 10, torso)
    hy = smooth(h.head('neck01')[1] - 0.02, h.head('head')[1] - 0.03, hij_d[0][:, 1])
    hw = hw * (1 - hy)[:, None]
    hw[:, ix('head')] += hy
    cloth.append((*hij_d, '#c99c97', hw / hw.sum(1, keepdims=True)))
    sk_y = skirt[0][:, 1]
    half = 0.07 + 0.06 * smooth(0.48, 0.20, sk_y)  # under the coat it moves exactly like the coat
    sk_L = np.clip((skirt[0][:, 0] + half) / (2 * half), 0, 1)
    sk_L = sk_L * sk_L * (3 - 2 * sk_L)
    leg, shin = 0.93 * smooth(0.90, 0.64, sk_y), 0.85 * smooth(0.48, 0.32, sk_y)
    tw = np.zeros((len(sk_y), len(B)))
    for s, side in (('L', sk_L), ('R', 1 - sk_L)):
        tw[:, ix('thigh' + s)], tw[:, ix('shin' + s)] = leg * side * (1 - shin), leg * side * shin
    tw[:, ix('hips')] = 1 - leg
    cloth.append((*skirt, ABAYA, tw))
    for (sv, sf), col in ((s1, '#ddc9bb'), (s2, '#f0ebe4')):
        w = np.zeros((len(sv), len(B)))
        w[sv[:, 0] > 0, ix('footL')] = 1
        w[sv[:, 0] <= 0, ix('footR')] = 1
        cloth.append((sv, sf, col, w))
    trunk_i = np.where(sleeve_mask(*coat_d) < 0.2)[0]
    coatK = cKDTree(coat_d[0][trunk_i])
    for i, ((pv, pf), col) in enumerate(parts):
        w = np.zeros((len(pv), len(B)))
        if col == '#c9a35a' and i == len(parts) - 1:
            w[:, ix('handR')] = 0.5; w[:, ix('foreArmR')] = 0.5
        elif i in (len(parts) - 4, len(parts) - 3, len(parts) - 2):
            w[:, ix('hips')] = 1
        else:
            d, k = coatK.query(pv, k=5)
            k = trunk_i[k]
            kk = 1 / (d + 0.003) ** 2
            w = (cloth[0][3][k] * (kk / kk.sum(1, keepdims=True))[..., None]).sum(1)
        cloth.append((pv, pf, col, w))
    for (pv, pf), col in flower:
        w = np.zeros((len(pv), len(B)))
        w[:, ix('head')] = 1
        cloth.append((pv, pf, col, w))

    # ---- skin: the face inside the scarf, the hands below the cuffs
    head = groupw(h, ('head', 'jaw', 'neck', 'oris', 'levator', 'risorius', 'special', 'temporalis', 'oculi', 'orbicularis', 'eye', 'tongue'))
    hands = groupw(h, ('wrist', 'finger', 'metacarpal'))
    fore = groupw(h, ('lowerarm02',))
    F = [h.faces[i] for i in h.groups['body']]
    fv = h.v
    inbox = lambda t, b: (h.vt[t] >= [b[0], b[1]]).all() and (h.vt[t] <= [b[2], b[3]]).all()
    face_f, hand_f, mouth_f = [], [], []
    for q, t in F:
        c = fv[q].mean(0)
        if head[q].mean() > 0.5 and abs(c[0]) < 0.071 and c[2] > 0.035 and c[1] > e[1] - 0.135 and c[1] < e[1] + 0.085:
            (face_f if inbox(t, FACE_BOX) else mouth_f).append((q, t))
        elif hands[q].mean() + fore[q].mean() > 0.55 and (hands[q].mean() > 0.04):
            hand_f.append((q, t))
    print('faces', len(face_f), len(mouth_f), len(hand_f))
    # uv -> atlas
    vt = [np.array(p) for p in h.vt]
    atl = []
    def au(p, kind):
        if kind == 'face':
            return [(p[0] - FACE_BOX[0]) / (FACE_BOX[2] - FACE_BOX[0]) * 0.5, (p[1] - FACE_BOX[1]) / (FACE_BOX[3] - FACE_BOX[1])]
        if kind == 'hand':
            u_ = p[0] if p[0] > 0.5623 else 1.1246 - p[0]
            if p[1] > 0.25: return [0.502, 0.004]
            return [0.5 + (u_ - HAND_BOX[0]) / (HAND_BOX[2] - HAND_BOX[0]) * 0.5, (p[1] - HAND_BOX[1]) / (HAND_BOX[3] - HAND_BOX[1])]
        return [0.002, 0.004]
    nvt, sk = [], []
    for kind, fs in (('face', face_f), ('hand', hand_f), ('mouth', mouth_f)):
        for q, t in fs:
            sk.append((q, [len(nvt) + i for i in range(len(t))]))
            nvt += [tuple(np.round(au(vt[i], kind), 6)) for i in t]
    # the teeth: MakeHuman's helper rows, on a strip of the atlas of their own (u round the arch, v from gum to edge)
    teeth_v = set()
    for g, sgn in (('helper-upper-teeth', 1), ('helper-lower-teeth', -1)):
        tq = [h.faces[i][0] for i in h.groups[g]]
        ti = sorted({a for q in tq for a in q})
        T_ = h.v[ti]
        h.v[ti] += [0, -0.0068 if sgn > 0 else -0.0085, -0.0008]
        T_ = h.v[ti]
        teeth_v.update(ti)
        back, y0, y1 = T_[:, 2].min(), T_[:, 1].min(), T_[:, 1].max()
        for q in tq:
            o = len(nvt)
            for a in q:
                p_ = h.v[a]
                u_ = 0.5 + np.arctan2(p_[0], p_[2] - back + 0.004) / np.pi * 0.96
                w_ = (p_[1] - y0) / (y1 - y0)
                w_ = 1 - w_ if sgn > 0 else w_
                nvt.append(((TEETH[0] + 2 + u_ * (TEETH[2] - 4)) / (2 * SIZE), (TEETH[1] + 2 + w_ * (TEETH[3] - 4)) / SIZE))
            sk.append((q, list(range(o, o + len(q)))))
    uniq = {}
    sk = [(q, [uniq.setdefault(nvt[i], len(uniq)) for i in t]) for q, t in sk]
    nvt = np.array(list(uniq))
    # lashes roots
    lash_roots = []
    body = cKDTree(h.v[:BODY])
    strips = []
    for side in 'lr':
        for up in (True, False):
            g = f'helper-{side}-eyelashes-{2 if up else 1}'
            q = [h.faces[i][0] for i in h.groups[g]]
            vi = np.array(sorted({a for x in q for a in x}))
            strips.append((side, up, q, vi))
    # paint
    print('painting')
    ftri, fatt = [], []
    fuv = []
    for q, t in face_f:
        a = [au(vt[i], 'face') for i in t]
        for k in range(1, len(q) - 1):
            ftri.append([len(fuv), len(fuv) + 1, len(fuv) + 2])
            fuv += [[a[m][0] * 2, a[m][1]] for m in (0, k, k + 1)]
            fatt.append([h.v[q[m]] for m in (0, k, k + 1)])
    pos, cov = sp.raster(np.array(fuv), np.array(ftri), np.array(fatt), SIZE)
    pos = sp.dilate(pos, cov)
    roots = []
    for side, up, q, vi in strips:
        d = body.query(h.v[vi])[0]
        r = h.v[vi][d < np.quantile(d, 0.45)]
        o = np.argsort(r[:, 0]); r = r[o]
        rr = np.stack([np.interp(np.linspace(0, len(r) - 1, 120), np.arange(len(r)), r[:, k]) for k in range(3)], 1)
        roots.append((rr, 0.97 if up else 0.50, 0.0021 if up else 0.0011))
    img = sp.face(pos, cov, FACE_BOX, SIZE, [eye_c(h, 1)[0], e[1]], roots, TONE, LIPS, brow=BROW, look=LOOK)
    huv, htri, hatt = [], [], []
    for q, t in hand_f:
        if h.v[q].mean(0)[0] < 0: continue
        a = [au(vt[i], 'hand') for i in t]
        if min(b[1] for b in a) < 0.005: continue
        for k in range(1, len(q) - 1):
            htri.append([len(huv), len(huv) + 1, len(huv) + 2])
            huv += [[(a[m][0] - 0.5) * 2, a[m][1]] for m in (0, k, k + 1)]
            hatt.append([h.v[q[m]] for m in (0, k, k + 1)])
    hp, hc = sp.raster(np.array(huv), np.array(htri), np.array(hatt), SIZE)
    hp = sp.dilate(hp, hc)
    kn = np.array([h.head(f'finger{f}-{j}.L') for f in range(1, 6) for j in (1, 2, 3)])
    him = sp.hand(SIZE, TONE, sp.crop_mask('fingernails', HAND_BOX, SIZE), kn, hp)
    atlas = np.concatenate([sp.dilate(img, cov), sp.dilate(him, hc)], 1)
    atlas[:10, :10] = sp.srgb('#5a2420')       # inside of the mouth
    atlas[:10, SIZE:SIZE + 10] = sp.srgb(TONE)
    LX = slice(0, 10), slice(20, 40)
    atlas[LX] = sp.srgb('#1a0f0c')
    X_, Y_ = np.meshgrid(np.arange(TEETH[2]) / TEETH[2], np.arange(TEETH[3]) / TEETH[3])
    edges = np.array([-0.46, -0.385, -0.31, -0.24, -0.175, -0.115, -0.06, 0, 0.06, 0.115, 0.175, 0.24, 0.31, 0.385, 0.46]) + 0.5
    gap = np.min(np.abs(X_[..., None] - edges), -1)
    teeth = sp.srgb('#f3ece0') * (0.90 + 0.10 * Y_[..., None])
    teeth = sp.blend(teeth, sp.srgb('#a88a78'), 0.55 * np.exp(-(gap / 0.0042) ** 2))
    teeth = sp.blend(teeth, sp.srgb('#b8605c'), np.clip((0.20 - Y_) / 0.08, 0, 1))
    atlas[TEETH[1]:TEETH[1] + TEETH[3], TEETH[0]:TEETH[0] + TEETH[2]] = teeth
    im = Image.fromarray((np.clip(atlas[::-1], 0, 1) * 255).astype(np.uint8))
    im.save('/tmp/look/atlas.png')

    # blink deltas for every MakeHuman vertex
    blink = np.zeros_like(h.v)
    for s in ('left', 'right'):
        i, d = target(f'expression/units/caucasian/eye-{s}-closure')
        blink[i] += d * SCALE
    smile = np.zeros_like(h.v)
    for name, k in SMILE.items():
        i, d = target('expression/units/caucasian/' + name)
        smile[i] += d * SCALE * k

    opened = np.zeros_like(h.v)
    i, d = target('expression/units/caucasian/mouth-open')
    opened[i] += d * SCALE
    bn = normals(h.v[:BODY], body_faces(h))
    tn = normals(h.v, [q for q, _ in sk if q[0] >= BODY])[BODY:]
    sv, suv, sf, (sn, sw, sb, ss_, so_), svi = split_uv(h.v, sk, nvt, [np.concatenate([bn, tn]), W, blink, smile, opened])
    # lash hairs
    lv, lf, ln, lb = [], [], [], []
    rng = np.random.default_rng(1)
    for side, up, q, vi in strips:
        # walk the strip from the inner to the outer corner: each quad column has a root and a tip end
        d = dict(zip(vi.tolist(), body.query(h.v[vi])[0]))
        xs = np.abs(h.v[vi, 0])
        cols = 46 if up else 16
        srt = vi[np.argsort(xs)]
        X = np.linspace(xs.min() + 0.0012, xs.max() - 0.0006, cols)
        kx = np.abs(h.v[srt, 0]); dd = np.array([d[a] for a in srt.tolist()])
        for xi, x in enumerate(X):
            near = np.argsort(np.abs(kx - x))[:8]
            idr = srt[near[np.argsort(dd[near])[:3]]]
            idt = srt[near[np.argsort(-dd[near])[:3]]]
            r, t, br, bt = h.v[idr].mean(0), h.v[idt].mean(0), blink[idr].mean(0), blink[idt].mean(0)
            r = r.copy(); t = t.copy()
            f_ = xi / (cols - 1)
            r[0] = np.sign(r[0]) * x
            dirn = t - r
            L = (0.0047 if up else 0.0021) * (0.50 + 0.62 * np.sin(np.pi * min(1, 0.25 + 0.72 * f_))) * rng.uniform(0.85, 1.1)
            dirn = dirn / np.linalg.norm(dirn) + np.array([np.sign(r[0]) * (f_ - 0.22) * 1.5, (0.30 if up else -0.25), 0.45])
            dirn /= np.linalg.norm(dirn)
            sidev = np.array([1.0, 0, 0]) - dirn * dirn[0]; sidev /= np.linalg.norm(sidev)
            wd = 0.00030 if up else 0.00011
            curl = np.array([0, 0.0016 if up else -0.0006, 0])
            o = len(lv)
            m_ = r + dirn * L * 0.55
            for p_, b_ in ((r - sidev * wd, br), (r + sidev * wd, br), (m_ - sidev * wd * 0.8, (br + bt) / 2), (m_ + sidev * wd * 0.8, (br + bt) / 2), (r + dirn * L + curl, bt)):
                lv.append(p_); lb.append(b_); ln.append([0, 0.3, 0.95])
            lf += [[o, o + 1, o + 3], [o, o + 3, o + 2], [o + 2, o + 3, o + 4], [o, o + 3, o + 1], [o, o + 2, o + 3], [o + 2, o + 4, o + 3]]
    lv = np.array(lv)
    n0 = len(sv)
    lw = np.zeros((len(lv), len(B))); lw[:, ix('head')] = 1
    skin_v = np.concatenate([sv, lv]); skin_n = np.concatenate([sn, np.array(ln) / np.linalg.norm(ln, axis=1)[:, None]])
    skin_uv = np.concatenate([suv, np.tile([30 / (2 * SIZE), 5 / SIZE], (len(lv), 1))])
    skin_t = np.concatenate([tris(sf), np.array(lf) + n0])
    skin_w = np.concatenate([sw, lw])

    # ---- sitting: the coat laid over the thighs (a morph, taken back through the skinning)
    pose_sit = lambda w: blend(B, w, SIT)
    tM = pose_sit(cloth[2][3])
    tv = apply(tM, cloth[2][0])
    sit = []
    for k, (v, f, col, w) in enumerate(cloth):
        d = np.zeros_like(v)
        if k == 0 or (k > 4 and k < 5 + len(parts) - 4):
            d = sit_delta(pose_sit(w), v, f, tv, cloth[2][1], k == 0)
        sit.append(d)

    # ---- occluders and ambient occlusion
    allv, allf, off = [], [], 0
    for v, f, _, _ in cloth[:5]:  # not the pockets and buttons: they would stain the coat round them
        allv.append(v); allf += [[i + off for i in q] for q in f]; off += len(v)
    allv.append(sv); allf += [[i + off for i in q] for q in sf]
    tree = bvh(np.concatenate(allv), allf)
    G = Glb()
    buf = io.BytesIO(); im.save(buf, 'JPEG', quality=88)
    skin_m = G.material('skin', rough=0.52, tex=G.image(buf.getvalue()))
    eyeim = Image.open(os.path.join(MH, 'eyes/materials/brown_eye.png')).convert('RGB').resize((512, 512), Image.LANCZOS)
    ea = np.asarray(eyeim).astype(float)
    EY, EX = np.mgrid[0:512, 0:512] / 512
    for cx, cy in ((0.7055, 0.2975), (0.2905, 0.710)):
        dx, dy = EX - cx, EY - cy
        r, a_ = np.hypot(dx, dy) / 0.138, np.arctan2(dy, dx)
        near = np.clip((2.3 - r) / 0.3, 0, 1)[..., None]
        ea = ea * (1 - near) + near * (np.array([233, 226, 222.0]) * (1 - 0.10 * np.clip(r - 1.1, 0, 1))[..., None])  # a clear white
        fib = 0.5 + 0.5 * np.sin(a_ * 46 + 2.2 * np.sin(a_ * 9 + 1) + 6 * r)
        ring = np.clip((r - 0.40) / 0.25, 0, 1) * np.clip((0.96 - r) / 0.16, 0, 1)
        iris = np.array([46, 27, 18.0]) + (np.array([66, 40, 22.0]) * (ring * (0.55 + 0.45 * fib) * (0.75 + 0.45 * np.clip(dy / 0.1, -1, 1)))[..., None])
        iris = iris * (1 - 0.92 * np.clip((0.40 - r) / 0.06, 0, 1))[..., None]
        k = np.clip((1.0 - r) / 0.07, 0, 1)[..., None]
        ea = ea * (1 - k) + iris * k
        for ox, oy, rr, s in ((-0.040, -0.040, 0.020, 0.95), (0.034, 0.042, 0.011, 0.35)):  # the light caught in the eye
            k = (s * np.clip((rr - np.hypot(dx - ox, dy - oy)) / 0.006, 0, 1))[..., None]
            ea = ea * (1 - k) + 255 * k
    buf = io.BytesIO(); Image.fromarray(np.clip(ea, 0, 255).astype(np.uint8)).save(buf, 'JPEG', quality=90)
    eye_m = G.material('eye', rough=0.08, tex=G.image(buf.getvalue()))
    cloth_m = G.material('cloth', rough=0.86)
    skel = G.skeleton(B)

    print('ao')
    # what she takes off and puts on is kept apart: the lab coat with what is sewn on it, the bag, its strap
    n_parts = len(parts)
    kinds = ['coat', 'cloth', 'cloth', 'cloth', 'cloth'] + ['coat'] * n_coat + ['pins'] * n_pins + ['strap', 'bag', 'bag', 'bag', 'cloth'] + ['cloth'] * len(flower)
    assert len(kinds) == len(cloth) and parts[n_parts - 5][1] == '#d9a99f'
    cloth_meshes = {}
    for want in ('cloth', 'coat', 'pins', 'strap', 'bag'):
        cv, cn, cc, cj, cw, ct_, sm, off = [], [], [], [], [], [], [], 0
        for k, (v, f, col, w) in enumerate(cloth):
            if kinds[k] != want:
                continue
            n = normals(v, f)
            a = np.clip(0.30 + 0.78 * ao(v, n, tree), 0, 1)
            if k == 0:
                # the arms hang close in the rest pose: their shade would stay on the coat as a stain when they move, so only a soft hint is kept
                edge = np.array([(q[i], q[(i + 1) % len(q)]) for q in f for i in range(len(q))])
                deg = np.maximum(np.bincount(edge.ravel(), minlength=len(v)), 1)
                for _ in range(14):
                    a = 0.5 * a + 0.5 * (np.bincount(edge[:, 0], a[edge[:, 1]], len(v)) + np.bincount(edge[:, 1], a[edge[:, 0]], len(v))) / deg
                a = 0.66 + 0.34 * np.clip((a - 0.4) / 0.55, 0, 1)
            j, q = top4(w)
            cv.append(v); cn.append(n); cc.append(lin(col) * a[:, None]); cj.append(j); cw.append(q); ct_.append(tris(f) + off); sm.append(sit[k]); off += len(v)
        cloth_meshes[want] = dict(v=np.concatenate(cv), n=np.concatenate(cn), c=np.concatenate(cc), joints=np.concatenate(cj), weights=np.concatenate(cw), t=np.concatenate(ct_), mat=cloth_m)
        if want in ('coat', 'pins', 'strap'):
            cloth_meshes[want]['morph'] = [('sit', np.concatenate(sm))]
    a = np.ones(len(skin_v)); a[:n0] = np.clip(0.34 + 0.74 * ao(sv, sn, tree, rays=56), 0, 1)
    a[:n0][np.isin(svi, list(teeth_v))] = 0.80
    # shadows on skin are warm
    sc_ = np.stack([a ** 0.75, a, a ** 1.1], 1)
    j, q = top4(skin_w)
    skin_mesh = dict(v=skin_v, n=skin_n, uv=skin_uv, c=sc_, joints=j, weights=q, t=skin_t, mat=skin_m, morph=[('blink', np.concatenate([sb, np.array(lb)])), ('smile', np.concatenate([ss_, np.zeros((len(lv), 3))])), ('open', np.concatenate([so_, np.zeros((len(lv), 3))]))])
    ev, evt, ef = load_eyes(h)
    blue = [f for f in ef if not (evt[f[1]][:, 0].min() > 0.86 and evt[f[1]][:, 1].max() < 0.14)]
    en = normals(ev, [f[0] for f in blue])
    v2, u2, f2, (n2,), _ = split_uv(ev, blue, evt, [en])
    keep = [q for q in f2 if v2[q].mean(0)[2] > eye_c(h, 1)[2] - 0.001]
    v2_, f2_, used = compact(v2, keep)
    ew = np.zeros((len(v2_), len(B))); ew[v2_[:, 0] > 0, ix('eyeL')] = 1; ew[v2_[:, 0] <= 0, ix('eyeR')] = 1
    j, q = top4(ew)
    ecy = eye_c(h, 1)[1]
    shade = 0.62 + 0.38 * smooth(ecy + 0.0065, ecy + 0.0005, v2_[:, 1])  # the upper lid's shadow
    eye_mesh = dict(v=v2_, n=n2[used], uv=u2[used], c=np.repeat(shade[:, None], 3, 1), joints=j, weights=q, t=tris(f2_), mat=eye_m)
    for name_, m_ in cloth_meshes.items():
        G.mesh(name_, m_, skel)
    G.mesh('skin', skin_mesh, skel)
    G.mesh('eyes', eye_mesh, skel)
    # ---- worn only in the clinic: a surgical mask and nitrile gloves
    mf = [q for q, _ in face_f if abs(h.v[q].mean(0)[0]) < 0.060 and e[1] - 0.105 < h.v[q].mean(0)[1] < e[1] - 0.020]
    mv, mf, used = compact(h.v, mf)
    mn = normals(mv, mf)
    mv = laplace(mv + mn * 0.005, mf, 40, 0.5)
    mn = normals(mv, mf)
    yy = (mv[:, 1] - (e[1] - 0.062)) / 0.04
    ed = np.clip(1 - np.abs(yy), 0, 1)
    mv = mv + mn * (0.0045 + 0.0012 * np.sin(mv[:, 1] * 520) * (np.abs(yy) < 0.6))[:, None]
    mv[:, 2] = np.maximum(mv[:, 2], h.v[:BODY][used, 2] + 0.003)
    mv, mf = subdivide(mv, mf, 1)
    mv, mf = hem_in(mv, mf, 0.0012, 0.003)
    w = np.zeros((len(mv), len(B))); w[:, ix('head')] = 1
    j, q = top4(w)
    white = G.material('ppe', rough=0.7, double=True)
    mc = np.tile(lin('#a9d3e6'), (len(mv), 1)) * np.clip(0.75 + 0.35 * ao(mv, normals(mv, mf), bvh(mv, mf), 16), 0, 1)[:, None]
    G.mesh('mask', dict(v=mv, n=normals(mv, mf), c=mc, joints=j, weights=q, t=tris(mf), mat=white), skel)
    glove_m = G.material('glove', rough=0.45)
    for side, k in (('L', 1), ('R', -1)):
        gv, gf, used = compact(h.v, [q for q, _ in hand_f if h.v[q].mean(0)[0] * k > 0])
        gn = normals(gv, gf)
        j, q = top4(W[used])
        G.mesh(f'glove{side}', dict(v=gv + gn * 0.0013, n=gn, c=np.tile(lin('#5c8fd6'), (len(gv), 1)) * np.clip(0.4 + 0.65 * ao(gv, gn, tree, 24), 0, 1)[:, None], joints=j, weights=q, t=tris(gf), mat=glove_m), skel)
    G.save(out)
    print('triangles', *(len(m['t']) for m in (*cloth_meshes.values(), skin_mesh, eye_mesh)))
