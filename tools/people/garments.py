"""Clothes for a posed Human: lab coat (or shirt), trousers, shoes, hijab. All numpy; Blender only cuts and subdivides."""
import numpy as np
from scipy.spatial import ConvexHull, cKDTree
from scipy.ndimage import gaussian_filter1d
from cloth import *

BODY = 13380
ARM = ('upperarm', 'lowerarm', 'wrist', 'finger', 'metacarpal')


def groupw(h, prefixes):
    w = np.zeros(len(h.v))
    for b, vw in h.weights.items():
        if b.startswith(prefixes):
            for i, a in vw:
                w[i] += a
    return w


def body_faces(h):
    return [h.faces[i][0] for i in h.groups['body']]


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


class Hull:
    """horizontal convex outline of the trunk (no arms) at any height, as a radius per direction about a smooth centre line"""

    def __init__(self, h, y0, y1, step=0.012, half=0.016, na=96, hang=0):
        arm = groupw(h, ARM)[:BODY] > 0.25
        v = h.v[:BODY][~arm]
        self.ys = np.arange(y0, y1 + step, step)
        self.a = np.linspace(-np.pi, np.pi, na, endpoint=False)
        R, C = [], []
        for y in self.ys:
            s = v[np.abs(v[:, 1] - y) < half][:, [0, 2]]
            p = s[ConvexHull(s).vertices]
            cz = (p[:, 1].min() + p[:, 1].max()) / 2
            C.append(cz)
            d = np.stack([np.sin(self.a), np.cos(self.a)], 1)
            q = p - [0, cz]
            r = np.full(na, 9.0)
            for i in range(len(q)):  # ray / edge
                A, B = q[i], q[(i + 1) % len(q)]
                e = B - A
                den = d[:, 0] * e[1] - d[:, 1] * e[0]
                with np.errstate(all='ignore'):
                    t = (A[0] * e[1] - A[1] * e[0]) / den
                    u = (A[0] * d[:, 1] - A[1] * d[:, 0]) / den
                ok = (np.abs(den) > 1e-12) & (t > 0) & (u >= -1e-6) & (u <= 1 + 1e-6)
                r = np.where(ok, np.minimum(r, t), r)
            R.append(r)
        self.R = gaussian_filter1d(gaussian_filter1d(np.array(R), 1.6, axis=0, mode='nearest'), 3.0, axis=1, mode='wrap')
        if hang:
            # cloth hangs from the chest and the shoulder blades instead of following the hollow of the waist
            for i in range(len(self.R) - 2, -1, -1):
                if self.ys[i] < hang:
                    self.R[i] = np.maximum(self.R[i], self.R[i + 1] - step * 0.025)
            self.R = gaussian_filter1d(self.R, 1.5, axis=0, mode='nearest')
        self.C = gaussian_filter1d(np.array(C), 2.5, mode='nearest')

    def centre(self, y):
        return np.interp(y, self.ys, self.C)

    def radius(self, y, ang):
        fy = np.clip((y - self.ys[0]) / (self.ys[1] - self.ys[0]), 0, len(self.ys) - 1.001)
        fa = ((ang + np.pi) / (2 * np.pi) * len(self.a)) % len(self.a)
        i, j = fy.astype(int), fa.astype(int)
        u, w = fy - i, fa - j
        k = (j + 1) % len(self.a)
        return (self.R[i, j] * (1 - w) + self.R[i, k] * w) * (1 - u) + (self.R[i + 1, j] * (1 - w) + self.R[i + 1, k] * w) * u


def top(h, waist=0.92, hem=0.50, ease=0.012, flare=0.075, sleeve_cut=0.004, sleeve_ease=0.009, collar=0.012, folds=1.0, seed=3, sleeves=True, hood=False):
    """A long- or short-hemmed garment with sleeves, one continuous surface. Returns v, faces, info."""
    neck = h.head('neck01')
    drop = groupw(h, ('finger', 'metacarpal', 'head', 'jaw', 'neck02', 'neck03', 'oris', 'levator', 'risorius')) > 0.5
    f = [q for q in body_faces(h) if not drop[q].any()]
    armw = groupw(h, ARM)
    isarm = lambda q: armw[q].mean() > 0.5
    T, ft, _ = compact(h.v, [q for q in f if not isarm(q)])
    parts = [bisect(T, ft, [0, waist, 0], [0, 1, 0])]
    for s, k in (('L', 1), ('R', -1)):
        w, e = h.head(f'wrist.{s}'), h.head(f'lowerarm01.{s}')
        d = (e - w) / np.linalg.norm(e - w)
        A, fa, _ = compact(h.v, [q for q in f if isarm(q) and h.v[q].mean(0)[0] * k > 0])
        parts.append(bisect(A, fa, w + d * sleeve_cut, d))
    off, V, F = 0, [], []
    for q, fq in parts:
        V.append(q)
        F += [[i + off for i in x] for x in fq]
        off += len(q)
    v, f = weld(np.concatenate(V), F)
    v, f = bisect(v, f, neck + [0, collar, 0], [0, -1, -0.25])
    # which vertices are sleeve (by nearest skin)
    arm = cKDTree(h.v[:BODY])
    a = armw[arm.query(v)[1]]
    H = Hull(h, hem - 0.03, neck[1] - 0.02, hang=1.19)
    # trunk: fill the hollows, as woven cloth does
    y = v[:, 1]
    cz = H.centre(y)
    ang = np.arctan2(v[:, 0], v[:, 2] - cz)
    r = np.hypot(v[:, 0], v[:, 2] - cz)
    hr = H.radius(y, ang)
    k = (1 - smooth(0.2, 0.7, a)) * (1 - smooth(neck[1] - 0.17, neck[1] - 0.06, y))
    rr = r + (np.maximum(r, hr * 1.0) - r) * k
    v[:, 0] = np.sin(ang) * rr
    v[:, 2] = cz + np.cos(ang) * rr
    n = normals(v, f)
    v = v + n * (ease + (sleeve_ease - ease) * smooth(0.3, 0.9, a))[:, None]
    v = laplace(v, f, 7, 0.5)
    v += normals(v, f) * 0.003
    # skirt
    loops = [l for l in boundary_loops(f)]
    ring = np.array(min(loops, key=lambda l: abs(v[l][:, 1].mean() - waist) + abs(v[l][:, 0].mean())))
    N = len(ring)
    b = v[ring]
    ang = np.arctan2(b[:, 0], b[:, 2] - H.centre(b[:, 1]))
    r0 = np.hypot(b[:, 0], b[:, 2] - H.centre(b[:, 1]))
    rows = max(1, int(round((waist - hem) / 0.024)))
    rng = np.random.default_rng(seed)
    ph = rng.uniform(0, 2 * np.pi, 6)
    vs, fs, cnt, prev, last = [v], list(f), len(v), ring, r0
    for i in range(1, rows + 1):
        t = i / rows
        y = waist - (waist - hem) * t
        yy = np.full(N, y)
        r = np.maximum(H.radius(yy, ang) + ease + 0.006, last * 0.998) if t < 0.99 else last
        rad = r + flare / rows * (0.5 + 1.0 * t) * (0.75 + 0.25 * np.abs(np.cos(ang)))
        rad = (np.roll(rad, 1) + 2 * rad + np.roll(rad, -1)) / 4
        last = rad
        fold = folds * 0.034 * t ** 1.4 * (np.cos(7 * ang + ph[0] + 0.5 * t) * 0.5 + np.cos(11 * ang + ph[1] - 0.6 * t) * 0.35 + np.cos(4 * ang + ph[2]) * 0.4)
        fold *= 0.35 + 0.65 * smooth(0.25, 1.0, np.abs(ang))  # the buttoned front stays flatter
        q = np.stack([np.sin(ang) * (rad + fold), yy + 0.004 * t * np.cos(2 * ang), H.centre(yy) + np.cos(ang) * (rad + fold)], 1)
        idx = np.arange(cnt, cnt + N)
        cnt += N
        vs.append(q)
        fs += [[int(prev[j]), int(prev[(j + 1) % N]), int(idx[(j + 1) % N]), int(idx[j])] for j in range(N)]
        prev = idx
    v = np.concatenate(vs)
    # turn the hem and the cuffs inward so they have a thickness
    v, fs = hem_in(v, fs, 0.004, 0.012)
    v, f = subdivide(v, fs, 1)
    a = armw[arm.query(v)[1]]
    # creases: at the elbow, above the cuff, at the armpit and the waist
    n = normals(v, f)
    d = np.zeros(len(v))
    for s, k in (('L', 1), ('R', -1)):
        e, w, u = h.head(f'lowerarm01.{s}'), h.head(f'wrist.{s}'), h.head(f'upperarm01.{s}')
        side = (v[:, 0] * k > 0) * smooth(0.5, 0.9, a)
        ax = (w - e) / np.linalg.norm(w - e)
        t = (v - e) @ ax
        ring_a = np.arctan2(v[:, 2] - e[2], (v[:, 0] - e[0]) * k)
        amp = np.exp(-((t - 0.0) / 0.05) ** 2) * 0.7 + np.exp(-((t - 0.17) / 0.045) ** 2) * 0.8 + 0.28
        wav = np.sin(t * 210 + 1.4 * np.sin(ring_a + k) + 0.8 * np.sin(2 * ring_a)) * (0.55 + 0.45 * np.sin(ring_a * 1.0 + 0.7))
        d += side * amp * wav * 0.0032 * folds
    trunk = 1 - smooth(0.3, 0.7, a)
    ang = np.arctan2(v[:, 0], v[:, 2])
    y = v[:, 1]
    d += trunk * folds * 0.0009 * np.exp(-((y - 1.0) / 0.075) ** 2) * np.sin(y * 150 + 2.0 * np.sin(2 * ang + 1) + np.cos(5 * ang)) * smooth(0.5, 1.4, np.abs(ang))
    d += trunk * folds * 0.0014 * np.exp(-((y - 1.17) / 0.05) ** 2) * np.sin(90 * (y + 0.35 * np.abs(v[:, 0]))) * smooth(0.6, 1.2, np.abs(ang))
    v = v + n * d[:, None]
    return v, f


def hem_in(v, faces, thick, depth):
    """gives every open edge a turned-in rim"""
    v = [v]
    n0 = len(v[0])
    fs = list(faces)
    nn = normals(v[0], faces)
    cnt = n0
    for l in boundary_loops(faces):
        l = np.array(l)
        p = v[0][l]
        c = p.mean(0)
        nb = np.array([p[(i + 1) % len(l)] - p[i - 1] for i in range(len(l))])
        inward = np.cross(nn[l], nb)
        inward /= np.maximum(np.linalg.norm(inward, axis=1), 1e-9)[:, None]
        a = p - nn[l] * thick
        # the direction back into the cloth
        if ((p + inward * 0.01 - c) ** 2).sum() == 0:
            pass
        mid = v[0].mean(0)
        b1, b2 = a + inward * depth, a - inward * depth
        kd = cKDTree(v[0])
        b = b1 if kd.query(b1)[0].mean() < kd.query(b2)[0].mean() else b2
        if len(l) > 24:
            a, b = gaussian_filter1d(a, 1.5, axis=0, mode='wrap'), gaussian_filter1d(b, 3, axis=0, mode='wrap')
        ia, ib = np.arange(cnt, cnt + len(l)), np.arange(cnt + len(l), cnt + 2 * len(l))
        cnt += 2 * len(l)
        v += [a, b]
        m = len(l)
        for i in range(m):
            j = (i + 1) % m
            fs.append([int(l[i]), int(l[j]), int(ia[j]), int(ia[i])])
            fs.append([int(ia[i]), int(ia[j]), int(ib[j]), int(ib[i])])
    return np.concatenate(v), fs


def weld(v, f, eps=1e-5):
    key, out = {}, []
    m = np.zeros(len(v), int)
    for i in {i for q in f for i in q}:
        k = tuple(np.round(v[i] / eps).astype(int))
        if k not in key:
            key[k] = len(out)
            out.append(v[i])
        m[i] = key[k]
    return np.array(out), [[int(m[i]) for i in q] for q in f]


def tube(rings, close_top=False):
    """a grid of rings (rows, n, 3) as quads"""
    R, N, _ = rings.shape
    v = rings.reshape(-1, 3)
    f = [[r * N + i, r * N + (i + 1) % N, (r + 1) * N + (i + 1) % N, (r + 1) * N + i] for r in range(R - 1) for i in range(N)]
    return v, f


def trousers(h, top_y=0.85, ankle_y=0.075, ease=0.010, bottom=0.075, n=28, seed=1):
    """straight-leg trousers: one tube per leg, meeting under the coat"""
    out_v, out_f, off = [], [], 0
    v = h.v[:BODY]
    arm = groupw(h, ARM)[:BODY] > 0.25
    rng = np.random.default_rng(seed)
    for s, k in (('L', 1), ('R', -1)):
        hip, kn, an = h.head(f'upperleg01.{s}'), h.head(f'lowerleg01.{s}'), h.head(f'foot.{s}')
        ph = rng.uniform(0, 6.28, 3)
        rings = []
        ys = np.linspace(top_y, ankle_y, 34)
        a = np.linspace(0, 2 * np.pi, n, endpoint=False)
        for y in ys:
            yb = max(y, 0.12)
            half = 0.012
            while True:
                sl = v[(np.abs(v[:, 1] - yb) < half) & ~arm & (v[:, 0] * k > (-0.004 if y > 0.7 else 0))]
                if len(sl) > 14:
                    break
                half *= 1.4
            c = np.array([np.interp(y, [an[1], kn[1], hip[1]], [an[0], kn[0], hip[0]]), np.interp(y, [an[1], kn[1], hip[1]], [an[2], kn[2], hip[2]])])
            q = sl[:, [0, 2]] - c
            d = np.stack([np.cos(a), np.sin(a)], 1)
            sup = np.array([np.max(q @ e) for e in d])  # support function = the taut outline
            t = smooth(0.62, 0.1, y)
            r = sup + ease
            r = np.maximum(r, bottom * t)
            zz = 0.0045 * np.sin(y * 75 + 1.2 * np.sin(a + ph[0])) * (np.exp(-((y - kn[1]) / 0.06) ** 2) * 0.8 + np.exp(-((y - 0.13) / 0.06) ** 2) * 1.0) * (0.5 + 0.5 * np.cos(a - np.pi / 2 * -1 + 0.4))
            r = r + zz
            p = np.stack([c[0] + d[:, 0] * r, np.full(n, y), c[1] + d[:, 1] * r], 1)
            if y > 0.7:
                p[:, 0] = np.where(p[:, 0] * k < 0, 0, p[:, 0])
            if y < 0.12:
                p[:, 1] = y + 0.02 * smooth(0.12, 0.07, y) * smooth(0, 1, d[:, 1]) # breaks over the shoe
            rings.append(p)
        rings = np.array(rings)
        rings[:, :, [0, 2]] = gaussian_filter1d(rings[:, :, [0, 2]], 1.0, axis=0, mode='nearest')
        inner = rings[-1].copy()
        c = inner.mean(0)
        inner = c + (inner - c) * 0.94 + [0, 0.02, 0]
        rings = np.concatenate([rings, inner[None]])
        tv, tf = tube(rings)
        if k > 0 or True:
            tf = orient_out(tv, tf, rings.mean(1), n)
        out_v.append(tv)
        out_f += [[i + off for i in q] for q in tf]
        off += len(tv)
    return np.concatenate(out_v), out_f


def abaya_skirt(h, coat, top_y=0.60, hem=0.050, ease=0.022, flare=0.115, n=104, seed=11):
    """The long part of her abaya, from under the coat down to the ankles, with soft folds. Returns v, faces."""
    from mathutils import Vector
    tree = bvh(*coat)
    m = (coat[0][:, 1] < 0.56) & (np.abs(coat[0][:, 0]) < 0.3)
    cz = coat[0][m, 2].mean()
    ang = np.linspace(-np.pi, np.pi, n, endpoint=False)
    dirs = np.stack([np.sin(ang), np.zeros(n), np.cos(ang)], 1)

    def inner(y):
        r = []
        for d in dirs:
            hit = tree.ray_cast(Vector((0, y, cz)), Vector(d), 0.6)
            r.append(hit[3] if hit[0] is not None else np.nan)
        r = np.array(r)
        bad = np.isnan(r)
        r[bad] = np.interp(np.where(bad)[0], np.where(~bad)[0], r[~bad], period=n)
        return gaussian_filter1d(r, 1.5, mode='wrap') - ease

    ph = np.random.default_rng(seed).uniform(0, 2 * np.pi, 4)
    low = coat[0][m, 1].min() + 0.012
    r_low = gaussian_filter1d(inner(low), 6, mode='wrap')
    rows = np.r_[np.linspace(top_y, low, 6), np.linspace(low, hem, 22)[1:]]
    out = []
    for y in rows:
        if y >= low - 1e-6:
            r = inner(y)
        else:
            t = (low - y) / (low - hem)
            fold = 0.017 * t ** 1.2 * (0.55 * np.cos(6 * ang + ph[0] + 0.7 * t) + 0.45 * np.cos(10 * ang + ph[1] - 0.9 * t) + 0.25 * np.cos(15 * ang + ph[2]))
            r = r_low + flare * (low - y) * (0.8 + 0.2 * np.abs(np.cos(ang))) + fold
        out.append(np.stack([np.sin(ang) * r, np.full(n, y), cz + np.cos(ang) * r], 1))
    v, f = tube(np.array(out))
    f = orient_out(v, f, np.array(out).mean(1), n)
    return hem_in(v, f, 0.004, 0.012)


def orient_out(v, f, centres, n):
    q = f[len(f) // 2]
    c = centres[q[0] // n]
    nn = np.cross(v[q[1]] - v[q[0]], v[q[2]] - v[q[0]])
    return f if nn @ (v[q[0]] - c) > 0 else [x[::-1] for x in f]


def shoes(h, sole=0.022, ease=0.006):
    """trainers grown from the foot: a rounded upper over a flat rubber sole. Returns (upper), (sole)."""
    up, so = ([], [], 0), ([], [], 0)
    V1, F1, V2, F2 = [], [], [], []
    v = h.v[:BODY]
    for s, k in (('L', 1), ('R', -1)):
        w = groupw(h, tuple(f'{b}' for b in ('foot', 'toe')))[:BODY]
        m = (w > 0.2) & (v[:, 0] * k > 0)
        p = v[m]
        an = h.head(f'foot.{s}')
        toe = h.head(f'toe2-1.{s}')
        d = np.array([toe[0] - an[0], 0, toe[2] - an[2]])
        d /= np.linalg.norm(d)
        side = np.array([d[2], 0, -d[0]])
        x, y, z = (p - an) @ side, p[:, 1], (p - an) @ d
        z0, z1 = z.min() - 0.006, z.max() + 0.010
        T = np.linspace(0, 1, 22)
        T = (1 - np.cos(np.pi * T)) / 2
        na = 20
        a = np.linspace(-np.pi / 2, 1.5 * np.pi, na, endpoint=False)
        ups, sols = [], []
        prof = []
        for t in T:
            zz = z0 + (z1 - z0) * t
            sl = np.abs(z - zz) < 0.016
            if sl.sum() < 4:
                sl = np.argsort(np.abs(z - zz))[:12]
            prof.append([x[sl].min(), x[sl].max(), y[sl].max()])
        prof = np.array(prof)
        prof = gaussian_filter1d(prof, 1.1, axis=0, mode='nearest')
        cap = np.sqrt(np.clip(1 - (2 * T - 1) ** 8, 0, 1))  # closes toe and heel
        cap[[0, -1]] = 0.0
        for i, t in enumerate(T):
            zz = z0 + (z1 - z0) * t
            cx, hw = (prof[i, 0] + prof[i, 1]) / 2, (prof[i, 1] - prof[i, 0]) / 2 + ease
            hh = min(prof[i, 2] + 0.006, 0.088)
            hh = max(hh, 0.052)
            hw *= 0.35 + 0.65 * cap[i]
            hh2 = 0.018 + (hh - 0.018) * (0.45 + 0.55 * cap[i])
            ca, sa = np.cos(a), np.sin(a)
            e = 0.75
            px = cx + hw * np.sign(ca) * np.abs(ca) ** e
            py = np.where(sa > 0, 0.018 + (hh2 - 0.018) * np.abs(sa) ** 0.85, 0.018 - 0.006 * np.abs(sa))
            ups.append(an * [1, 0, 1] + side * px[:, None] + d * zz + np.stack([0 * py, py, 0 * py], 1))
            ow = hw + 0.004
            oz = zz + (0.004 if t > 0.5 else -0.004) * (1 - cap[i] ** 2)
            sx = cx + ow * np.sign(ca) * np.abs(ca) ** 0.6
            rise = 0.010 * smooth(0.82, 1.0, t)
            sy = np.where(sa > 0, sole + 0.004 * smooth(0.75, 1, t), 0.0 + rise)
            sols.append(an * [1, 0, 1] + side * sx[:, None] + d * oz + np.stack([0 * sy, sy, 0 * sy], 1))
        for rings, V, F in ((np.array(ups), V1, F1), (np.array(sols), V2, F2)):
            off = sum(map(len, V))
            tv, tf = tube(rings)
            tf = orient_out(tv, tf, rings.mean(1), na)
            nn = tf[0]
            tf = tf + [list(range(na))[::-1], [len(tv) - na + i for i in range(na)]]
            V.append(tv)
            F += [[i + off for i in q] for q in tf]
    return (np.concatenate(V1), F1), (np.concatenate(V2), F2)


def hijab(h, coat, face_c, seed=5, ease=0.009, open_w=0.0585, up=0.056, down=0.100, hem_front=-38, hem_back=-30, cols=112, outline=None):
    """A wrapped headscarf: a star-shaped shell about the head runs into one about the chest; the face window is cut
    out and its edge rolled. face_c = middle between the eyes. Returns v, faces, rim curve.
    outline = half of the window as (x, y) points from the peak on the forehead down to the chin, y from the eyes."""
    from mathutils.bvhtree import BVHTree
    from mathutils import Vector
    hv = h.v[:BODY]
    headw = groupw(h, ('head', 'jaw', 'neck03', 'neck02', 'oris', 'levator', 'risorius', 'special', 'temporalis', 'oculi', 'orbicularis', 'eye'))[:BODY]
    H = hv[(headw > 0.5)]
    ears = np.abs(H[:, 0]) > 0.074
    H = H[~ears]
    hull = ConvexHull(H)
    C = np.array([0, face_c[1] + 0.012, 0.030])
    A = np.array([0, h.head('neck01')[1] - 0.085, 0.0])
    eq = hull.equations

    def head_r(d):
        with np.errstate(all='ignore'):
            t = -(eq[:, 3] + C @ eq[:, :3].T) / (d @ eq[:, :3].T)
        t = np.where((d @ eq[:, :3].T) > 1e-6, t, 9)
        return t.min(1)

    cv, cf = coat
    tree = BVHTree.FromPolygons([tuple(p) for p in cv], cf)

    def chest_r(dirs):
        out = []
        for d in dirs:
            # the farthest crossing (sleeves and trunk are one surface)
            o, r = Vector(A), None
            hit = tree.ray_cast(Vector(A + d * 0.45), Vector(-d), 0.45)
            out.append(0.45 - hit[3] if hit[0] is not None else np.nan)
        return np.array(out)

    ang = np.linspace(-np.pi, np.pi, cols, endpoint=False)
    th = np.radians(np.r_[np.linspace(1.5, 112, 46)])
    el = np.radians(np.linspace(58, 0, 34))
    P = np.zeros((len(th) + len(el), cols, 3))
    for i, t in enumerate(th):
        d = np.stack([np.sin(t) * np.sin(ang), np.full(cols, np.cos(t)), np.sin(t) * np.cos(ang)], 1)
        bun = 0.022 * np.exp(-(np.arccos(np.clip(d @ (np.array([0, -0.12, -1.0]) / 1.0072), -1, 1)) / 0.62) ** 2)
        P[i] = C + d * (head_r(d) + ease + bun)[:, None]
    hem = np.radians(hem_front) * (0.5 + 0.5 * np.cos(ang)) + np.radians(hem_back) * (0.5 - 0.5 * np.cos(ang)) + np.radians(16) * np.abs(np.sin(ang)) ** 2 + np.radians(5) * np.sin(ang + 0.6)
    CR = np.zeros((len(el), cols))
    E = np.zeros((len(el), cols))
    for i in range(len(el)):
        e = np.radians(58) + (hem - np.radians(58)) * i / (len(el) - 1)
        d = np.stack([np.cos(e) * np.sin(ang), np.sin(e), np.cos(e) * np.cos(ang)], 1)
        CR[i] = chest_r(d)
        E[i] = e
    # rays through the neck opening miss the coat: the scarf stands there at its own radius
    top_r = 0.125
    CR = np.where(np.isnan(CR), top_r, CR)
    CR[:6] = np.maximum(CR[:6], top_r)
    CR = gaussian_filter1d(gaussian_filter1d(CR, 2.2, axis=0, mode='nearest'), 2.0, axis=1, mode='wrap') + ease * 1.2
    for i in range(len(el)):
        d = np.stack([np.cos(E[i]) * np.sin(ang), np.sin(E[i]), np.cos(E[i]) * np.cos(ang)], 1)
        P[len(th) + i] = A + d * CR[i][:, None]
    # soften the way from the jaw to the shoulders, and spread the rows evenly
    a, b = len(th) - 9, len(th) + 9
    S = gaussian_filter1d(P, 3.2, axis=0, mode='nearest')
    w = np.exp(-((np.arange(len(P)) - len(th)) / 8.0) ** 4)[:, None, None]
    P = P * (1 - w) + S * w
    R = 92
    Q = np.zeros((R, cols, 3))
    for c in range(cols):
        L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P[:, c], axis=0), axis=1))]
        u = np.linspace(0, L[-1], R)
        for k in range(3):
            Q[:, c, k] = np.interp(u, L, P[:, c, k])
    Q = gaussian_filter1d(Q, 1.0, axis=0, mode='nearest')
    Q[0] = Q[0].mean(0)
    v, f = tube(Q)
    f = orient_out(v, f, Q.mean(1) * [1, 0.999, 1], cols)
    # ---- the face window: an egg, wider at the cheeks, or the outline that was asked for
    if outline is not None:
        o = np.array(outline, float)
        up, down, open_w = o[0, 1], -o[-1, 1], o[:, 0].max()
    cy = face_c[1] + (up - down) / 2
    hy = (up + down) / 2
    if outline is not None:
        s_ = np.r_[0, np.cumsum(np.hypot(*np.diff(o, axis=0).T))]
        fine = np.linspace(0, s_[-1], 400)
        ox, oy = np.interp(fine, s_, o[:, 0]) / open_w, (np.interp(fine, s_, o[:, 1]) + face_c[1] - cy) / hy
        oa, or_ = np.arctan2(oy, ox), np.hypot(ox, oy)
        oa, or_ = np.r_[oa, np.pi - oa[::-1]], np.r_[or_, or_[::-1]]
        oa = np.mod(oa + np.pi, 2 * np.pi) - np.pi
        srt = np.argsort(oa)
        aa = np.linspace(-np.pi, np.pi, 720, endpoint=False)
        rr_ = gaussian_filter1d(np.interp(aa, oa[srt], or_[srt], period=2 * np.pi), 5, mode='wrap')
        reach = lambda a: np.interp(a, aa, rr_, period=2 * np.pi)

    def rho(p):
        yy = (p[:, 1] - cy) / hy
        if outline is not None:
            xx = p[:, 0] / open_w
            return np.hypot(xx, yy) / reach(np.arctan2(yy, xx)), None
        wid = open_w * (1.0 + 0.05 * yy - 0.10 * np.clip(-yy, 0, 1) ** 2)
        return np.hypot(p[:, 0] / wid, yy), wid

    front = v[:, 2] > 0.045
    ro, _ = rho(v)
    keep = [q for q in f if not (front[q].all() and ro[q].mean() < 1.0)]
    v, f, _ = compact(v, keep)
    loops = boundary_loops(f)
    rimloop = min(loops, key=lambda l: np.linalg.norm(v[l].mean(0) - [0, cy, 0.1]))
    l = np.array(rimloop)
    pr = v[l]
    ph = np.arctan2((pr[:, 1] - cy) / hy, pr[:, 0] / open_w)
    # an even walk round the egg, at the depth the scarf has there
    un = np.unwrap(ph)
    step = np.sign(un[-1] - un[0]) * 2 * np.pi / len(l)
    lin_ = step * np.arange(len(l))
    even = lin_ + gaussian_filter1d(un - lin_, 4, mode='wrap')
    zz = gaussian_filter1d(v[l, 2], 3, mode='wrap')
    yy = np.sin(even)
    wid = open_w * (1.0 + 0.05 * yy - 0.10 * np.clip(-yy, 0, 1) ** 2)
    if outline is not None:
        k_ = reach(even)
        v[l] = np.stack([np.cos(even) * k_ * open_w, cy + yy * k_ * hy, zz], 1)
    else:
        v[l] = np.stack([np.cos(even) * wid, cy + yy * hy, zz], 1)
    pin = np.zeros(len(v))
    pin[l] = 1
    for lo in loops:
        if lo is not rimloop:
            pin[lo] = 1
    # keep the surface, only even out the mesh near the window
    ro, _ = rho(v)
    near = (v[:, 2] > 0.03) & (ro < 1.5)
    v = laplace(v, f, 14, 0.5, keep=np.where(near, pin, 1.0))
    if outline is not None:
        # the edge lies on the skin instead of standing off it
        skin_t = bvh(hv, body_faces(h))
        ro, _ = rho(v)
        for i in np.where((v[:, 2] > 0.02) & (ro < 1.45))[0]:
            hit = skin_t.ray_cast(Vector((v[i, 0], v[i, 1], 0.4)), Vector((0, 0, -1)))
            if hit[0] is not None:
                want = np.clip(hit[0][2] + 0.0035, v[i, 2] - 0.024, v[i, 2] + 0.004)
                v[i, 2] += (want - v[i, 2]) * smooth(1.45, 1.02, ro[i])
        # under the chin it comes up to the jaw
        for i in l:
            if v[i, 1] < face_c[1] - 0.070 and abs(v[i, 0]) < 0.058:
                hit = skin_t.ray_cast(Vector((v[i, 0], face_c[1] - 0.16, min(v[i, 2], 0.106))), Vector((0, 1, 0)))
                if hit[0] is not None and hit[0][1] < face_c[1] - 0.060:
                    k_ = smooth(0.056, 0.034, abs(v[i, 0]))
                    v[i] = v[i] * (1 - k_) + k_ * np.array([v[i, 0], hit[0][1] - 0.001, min(v[i, 2], 0.106)])
        v = laplace(v, f, 6, 0.5, keep=np.where((v[:, 2] > 0.02) & (ro < 1.6), pin, 1.0))
        for _ in range(3):
            v[l] = 0.25 * np.roll(v[l], 1, 0) + 0.5 * v[l] + 0.25 * np.roll(v[l], -1, 0)
    # ---- folds: they sweep round the face, under the chin and across the chest
    n = normals(v, f)
    ro, _ = rho(v)
    x, y, z = v.T
    phi = np.arctan2(x, y - cy + 0.02)  # 0 at the crown, +-pi under the chin
    low = smooth(face_c[1] - 0.02, face_c[1] - 0.12, y)
    frontw = smooth(-0.06, 0.06, z)
    s1 = np.sin((np.hypot(x * 1.25, (y - cy) * 0.95 + 0.0) - 0.05) * 165 + 0.9 * np.sin(phi * 1.0 + 0.5) + 14 * x)
    s2 = np.sin((np.hypot(x + 0.05, (y - cy)) ) * 95 + 1.3 * np.sin(2 * phi))
    chest = smooth(face_c[1] - 0.13, face_c[1] - 0.24, y)
    s3 = np.sin((y * 0.8 + x * 0.55) * 135 + 1.1 * np.sin(9 * x + 1) + 2.0 * z)
    amp = frontw * low * (0.0042 * s1 + 0.0022 * s2) * (1 - 0.6 * chest) + chest * 0.0040 * s3 + (1 - low) * 0.0011 * np.sin(phi * 9 + 26 * z) * smooth(1.0, 1.5, ro)
    back = smooth(0.0, -0.07, z)
    amp += back * low * 0.0038 * np.sin((y * 1.0 + 0.5 * np.abs(x)) * 120 + 2 * np.sin(6 * x))
    amp *= smooth(1.0, 1.25, ro) * 0.9 + 0.1
    if outline is not None:
        # pleats gathered at the temple, running back over the ear
        side = smooth(0.045, 0.075, np.abs(x)) * smooth(-0.09, -0.02, z) * smooth(face_c[1] - 0.12, face_c[1] - 0.05, y) * smooth(face_c[1] + 0.085, face_c[1] + 0.03, y)
        amp += side * 0.0024 * np.sin((z - 0.35 * (y - face_c[1])) * 330 + 1.2 * np.sin(y * 40))
    v = v + n * amp[:, None]
    v = push_out(v, cv, cf, 0.007)
    if outline is not None:
        fr_ = (v[:, 2] > 0.03) & (np.abs(v[:, 0]) < 0.0745) & (v[:, 1] > face_c[1] - 0.12)
        for _ in range(3):
            v[fr_] = push_out(v[fr_], hv, body_faces(h), 0.0032)
    v, f = hem_in(v, f, 0.0035, 0.010)
    return v, f, v[l]


def push_out(v, cv, cf, gap):
    """moves points that are inside, or closer than `gap` to, another garment to just outside it"""
    from mathutils.bvhtree import BVHTree
    from mathutils import Vector
    nn = normals(cv, cf)
    tree = BVHTree.FromPolygons([tuple(p) for p in cv], cf)
    out = v.copy()
    for i, p in enumerate(v):
        q, n, fi, d = tree.find_nearest(Vector(p), 0.05)
        if q is None:
            continue
        m = nn[cf[fi]].mean(0)
        m /= np.linalg.norm(m)
        s = (p - np.array(q)) @ m
        if s < gap:
            out[i] = p + m * (gap - s)
    return out


def bvh(v, f):
    from mathutils.bvhtree import BVHTree
    return BVHTree.FromPolygons([tuple(p) for p in v], f)


def patch(tree, x0, x1, y0, y1, thick=0.0025, nx=8, ny=10, round_=0.0, from_z=1.0):
    """a piece of cloth sewn on the front: a grid dropped onto the surface along z, with turned edges"""
    from mathutils import Vector
    xs = np.r_[x0, np.linspace(x0 + 0.0015, x1 - 0.0015, nx), x1]
    ys = np.r_[y0, np.linspace(y0 + 0.0015, y1 - 0.0015, ny), y1]
    v = []
    for j, y in enumerate(ys):
        for i, x in enumerate(xs):
            edge = j in (0, len(ys) - 1) or i in (0, len(xs) - 1)
            yy = y + (round_ * (abs(2 * (x - x0) / (x1 - x0) - 1) ** 4) if j < 2 else 0)
            q, n, _, _ = tree.ray_cast(Vector((x, yy, from_z)), Vector((0, 0, -1)))
            v.append(np.array(q) + np.array(n) * np.sign(n[2]) * (-0.001 if edge else thick))
    W = len(xs)
    f = [[j * W + i, j * W + i + 1, (j + 1) * W + i + 1, (j + 1) * W + i] for j in range(len(ys) - 1) for i in range(W - 1)]
    return np.array(v), f


def disc(tree, x, y, r, h, seg=12, hole=False):
    from mathutils import Vector
    q, n, _, _ = tree.ray_cast(Vector((x, y, 1)), Vector((0, 0, -1)))
    q, n = np.array(q), np.array(n)
    u = np.cross([0, 1, 0], n)
    u /= np.linalg.norm(u)
    w = np.cross(n, u)
    rings = []
    for rr, hh in ((r, 0), (r, h * 0.7), (r * 0.86, h), (r * 0.7, h * 0.72), (0.0001, h * 0.72)):
        a = np.linspace(0, 2 * np.pi, seg, endpoint=False)
        rings.append(q + rr * (np.cos(a)[:, None] * u + np.sin(a)[:, None] * w) + n * hh)
    return tube(np.array(rings))


def strap(tree, a, b, width=0.022, lift=0.0075, n=72, centre_z=0.01):
    """a band round the trunk in the slanted plane through a (shoulder) and b (hip)"""
    from mathutils import Vector
    a, b = np.array(a, float), np.array(b, float)
    c = (a + b) / 2
    c[2] = centre_z
    d = (a - b) * [1, 1, 0]
    d /= np.linalg.norm(d)
    z = np.array([0, 0, 1.0])
    m = np.cross(d, z)
    th = np.linspace(0, 2 * np.pi, n, endpoint=False)
    P, N = [], []
    for t in th:
        e = d * np.cos(t) * 2.2 + z * np.sin(t)
        e /= np.linalg.norm(e)
        q, nn, _, _ = tree.ray_cast(Vector(c + e * 0.6), Vector(-e))
        P.append(np.array(q))
        N.append(np.array(nn))
    P = gaussian_filter1d(np.array(P), 1.6, axis=0, mode='wrap')
    N = np.array(N)
    N *= np.sign(np.einsum('ij,ij->i', N, P - c))[:, None]
    N = gaussian_filter1d(N, 2, axis=0, mode='wrap')
    N /= np.linalg.norm(N, axis=1)[:, None]
    T = np.roll(P, -1, 0) - np.roll(P, 1, 0)
    T /= np.linalg.norm(T, axis=1)[:, None]
    S = np.cross(T, N)
    h = width / 2
    prof = [(-h, 0.0), (-h, lift), (h, lift), (h, 0.0)]
    rings = np.stack([P + S * s + N * k for s, k in prof], 1)  # n x 4 x 3
    v = rings.reshape(-1, 3)
    f = [[i * 4 + k, i * 4 + k + 1, ((i + 1) % n) * 4 + k + 1, ((i + 1) % n) * 4 + k] for i in range(n) for k in range(3)]
    return v, f


def fix_winding(v, f, centre):
    s = 0
    for q in f[:: max(1, len(f) // 60)]:
        nn = np.cross(v[q[1]] - v[q[0]], v[q[2]] - v[q[0]])
        s += nn @ (v[q].mean(0) - centre)
    return f if s > 0 else [q[::-1] for q in f]


def pillow(size, bulge=0.25, n=7):
    """a rounded box"""
    g = np.linspace(-1, 1, n)
    v, f = [], []
    for ax in range(3):
        for sg in (-1, 1):
            o = len(v)
            for a in g:
                for b in g:
                    p = np.zeros(3)
                    p[ax], p[(ax + 1) % 3], p[(ax + 2) % 3] = sg, a, b
                    q = p / np.linalg.norm(np.abs(p) ** 1.0) * np.max(np.abs(p))
                    s = p * (1 - bulge) + (p / np.linalg.norm(p) * 1.25) * bulge
                    v.append(s * np.asarray(size) / 2)
            for i in range(n - 1):
                for j in range(n - 1):
                    q = [o + i * n + j, o + (i + 1) * n + j, o + (i + 1) * n + j + 1, o + i * n + j + 1]
                    f.append(q if sg > 0 else q[::-1])
    return weld(np.array(v), f, 1e-6)
