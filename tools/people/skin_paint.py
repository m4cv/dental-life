"""Paints the skin atlas (face on the left, hands on the right) from the 3D position of every texel."""
import os
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, distance_transform_edt
from scipy.spatial import cKDTree

MASKS = os.environ.get('MPFB_TEX', '/tmp/mh/src/mpfb2/src/mpfb/data/textures/')


def raster(uv, tri, attr, size):
    """interpolates per-corner attributes over uv triangles; returns image (h, w, k) and coverage"""
    img = np.zeros((size, size, attr.shape[-1]), np.float32)
    cov = np.zeros((size, size), bool)
    P = uv * [size, size]
    for t in range(len(tri)):
        a, b, c = P[tri[t]]
        x0, y0 = np.floor(np.minimum(np.minimum(a, b), c) - 1).astype(int)
        x1, y1 = np.ceil(np.maximum(np.maximum(a, b), c) + 1).astype(int)
        x0, y0, x1, y1 = max(x0, 0), max(y0, 0), min(x1, size), min(y1, size)
        if x1 <= x0 or y1 <= y0:
            continue
        X, Y = np.meshgrid(np.arange(x0, x1) + 0.5, np.arange(y0, y1) + 0.5)
        d = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])
        if abs(d) < 1e-9:
            continue
        w1 = ((X - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (Y - a[1])) / d
        w2 = ((b[0] - a[0]) * (Y - a[1]) - (X - a[0]) * (b[1] - a[1])) / d
        w0 = 1 - w1 - w2
        m = (w0 >= -0.02) & (w1 >= -0.02) & (w2 >= -0.02)
        A = attr[t]
        val = w0[..., None] * A[0] + w1[..., None] * A[1] + w2[..., None] * A[2]
        img[y0:y1, x0:x1][m] = val[m]
        cov[y0:y1, x0:x1] |= m
    return img, cov


def srgb(h):
    return np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)]) / 255.0


def crop_mask(name, box, size):
    im = Image.open(MASKS + f'mpfb_{name}.jpg').convert('L')
    W = im.width
    u0, v0, u1, v1 = box
    im = im.crop((int(u0 * W), int((1 - v1) * W), int(u1 * W), int((1 - v0) * W))).resize((size, size), Image.LANCZOS)
    return np.asarray(im, np.float32)[::-1] / 255  # row 0 = low v


def noise(size, sig, rng):
    n = gaussian_filter(rng.standard_normal((size, size)).astype(np.float32), sig, mode='wrap')
    return n / n.std()


def blend(img, col, m):
    return img * (1 - m[..., None]) + np.asarray(col) * m[..., None]


def gauss3(p, c, r):
    return np.exp(-(((p - np.asarray(c)) / np.asarray(r)) ** 2).sum(-1))


def face(pos, cov, box, size, eye, lash_roots, tone, lip, brow='#2a1a14', seed=2, stubble=0.0, liner=1.0, brow_w=1.0, look=None):
    if look:
        return portrait(pos, cov, box, size, eye, lash_roots, tone, lip, brow, seed, look)
    rng = np.random.default_rng(seed)
    base = srgb(tone)
    img = np.ones((size, size, 3)) * base
    x, y, z = pos[..., 0], pos[..., 1] - eye[1], pos[..., 2]
    ax = np.abs(x)
    p = np.stack([ax, y, z], -1)
    ex = abs(eye[0])
    big, mid, fine = noise(size, 60, rng), noise(size, 12, rng), noise(size, 1.3, rng)
    img *= (1 + 0.012 * big + 0.010 * mid + 0.010 * fine)[..., None]
    red = srgb('#c4665a')
    # warmth: cheeks, nose tip, chin, ears
    img = blend(img, red, 0.30 * gauss3(p[..., :2], (0.042, -0.048), (0.024, 0.020)))
    img = blend(img, red, 0.17 * gauss3(p[..., :2], (0.0, -0.045), (0.013, 0.011)))
    img = blend(img, red, 0.10 * gauss3(p[..., :2], (0.0, -0.100), (0.020, 0.012)))
    # light planes: forehead, bridge, cheekbone; shade: jaw side, temple, under the lip
    hi = base * 1.10
    img = blend(img, np.minimum(hi, 1), 0.32 * gauss3(p[..., :2], (0.0, 0.045), (0.030, 0.020)) + 0.30 * gauss3(p[..., :2], (0.0, -0.018), (0.0045, 0.022)) + 0.22 * gauss3(p[..., :2], (0.040, -0.022), (0.016, 0.008)))
    dk = base * np.array([0.80, 0.70, 0.66])
    img = blend(img, dk, 0.42 * np.clip((ax - 0.052) / 0.02, 0, 1) * np.clip((-y - 0.03) / 0.05, 0, 1) + 0.28 * gauss3(p[..., :2], (0.0, -0.088), (0.016, 0.004)))
    # eye sockets, lids
    img = blend(img, srgb('#a8705c'), 0.34 * gauss3(p[..., :2], (ex, 0.010), (0.019, 0.0075)) + 0.20 * gauss3(p[..., :2], (ex - 0.004, -0.016), (0.014, 0.005)))
    # crease beside the nose
    # lips
    L = np.clip(crop_mask('lips', box, size), 0, 1)
    L = gaussian_filter(L, 1.6)
    lipc = srgb(lip)
    m = np.clip(L * 1.15, 0, 1)
    ly = y[(L > 0.5) & cov]
    if len(ly):
        c0 = np.median(ly)
        grad = 1 + 0.10 * np.clip((c0 - y) / 0.006, -1, 1)
        streak = 1 + 0.03 * np.sin(x * 9000 + 3 * mid)
        img = img * (1 - m[..., None] * 0.74) + (lipc * (grad * streak)[..., None]) * m[..., None] * 0.74
        # the line where the lips meet, and a soft outline
        edge = np.clip(gaussian_filter(L, 3) * (1 - L) * 3, 0, 1)
        img = blend(img, lipc * 0.8, 0.35 * edge)
    # brows: hairs that lean outward along an arched line
    t = (ax - (ex - 0.0175)) / 0.040
    arch = 0.0178 + 0.0082 * np.sin(np.clip(t, 0, 1) ** 0.85 * np.pi * 0.72) - 0.004 * np.clip(t - 0.62, 0, 1) / 0.38 * 1.0
    half = 0.0036 * brow_w * np.interp(t, [0, 0.12, 0.5, 0.8, 1.0], [0.62, 1.0, 0.95, 0.6, 0.18])
    s = (y - arch) / np.maximum(half, 1e-5)
    inside = np.clip(1.25 - np.abs(s), 0, 1) * np.clip(t / 0.10, 0, 1) * np.clip((1.0 - t) / 0.06, 0, 1)
    lean = t * 0.040 - (y - arch) * np.interp(t, [0, 0.25, 1], [0.35, 1.0, 1.9])
    strands = 0.5 + 0.5 * np.sin(lean * 7200 + 2.2 * mid)
    bm = np.clip(inside * (0.52 + 0.55 * strands), 0, 0.93)
    img = blend(img, srgb(brow), gaussian_filter(bm.astype(np.float32), 0.6))
    # lash line
    if lash_roots is not None:
        for roots, k, w in lash_roots:
            d = cKDTree(roots).query(pos.reshape(-1, 3), distance_upper_bound=0.01)[0].reshape(size, size)
            img = blend(img, srgb('#22130f'), liner * k * np.exp(-(np.minimum(d, 0.01) / w) ** 2))
    # inner corner of the eye
    if stubble:
        jaw = np.clip((-y - 0.062) / 0.02, 0, 1) * np.clip((0.09 - ax) / 0.03, 0, 1) + gauss3(p[..., :2], (0.0, -0.062), (0.026, 0.006))
        jaw = np.clip(jaw, 0, 1) * (1 - m)
        img = blend(img, srgb('#3a2a24'), stubble * jaw * (0.75 + 0.25 * np.clip(fine, -1, 1)))
    return img


def portrait(pos, cov, box, size, eye, lash_roots, tone, lip, brow, seed, look):
    """The main character's face. look = brow (x, middle, half width from the nose outward), blush, moles (x, y, radius,
    strength), wing (how far the eyeliner runs past the corner of the eye), all in metres from the middle of the eyes."""
    rng = np.random.default_rng(seed)
    base = srgb(tone)
    x, y = pos[..., 0], pos[..., 1] - eye[1]
    ax, ex = np.abs(x), abs(eye[0])
    p = np.stack([ax, y], -1)
    big, mid, fine = noise(size, 60, rng), noise(size, 12, rng), noise(size, 1.3, rng)
    img = np.ones((size, size, 3)) * base * (1 + 0.010 * big + 0.008 * mid + 0.008 * fine)[..., None]
    g = lambda c, r: gauss3(p, c, r)
    blush, warm = srgb(look.get('blush', '#cc6a5c')), srgb('#c27a58')
    img = blend(img, warm, 0.20 * np.clip((ax - 0.045) / 0.025, 0, 1) + 0.16 * g((0, 0.066), (0.05, 0.016)))
    img = blend(img, blush, 0.44 * g((0.043, -0.031), (0.019, 0.015)) + 0.16 * g((0.028, -0.036), (0.012, 0.012)))
    img = blend(img, blush, 0.18 * g((0, -0.030), (0.012, 0.008)) + 0.10 * g((0, -0.092), (0.016, 0.010)))
    light = np.minimum(base * [1.13, 1.12, 1.10], 1)
    img = blend(img, light, 0.45 * g((0, 0.040), (0.026, 0.018)) + 0.55 * g((0, -0.008), (0.0036, 0.018)) + 0.50 * g((0, -0.0275), (0.0045, 0.0038)) + 0.42 * g((0.036, -0.019), (0.013, 0.006)) + 0.25 * g((0, -0.087), (0.010, 0.007)))
    dk = base * np.array([0.72, 0.60, 0.54])
    img = blend(img, dk, 0.20 * g((0.0095, -0.014), (0.0028, 0.016)) + 0.34 * g((0.0172, -0.0335), (0.0020, 0.0045)) + 0.30 * g((0, -0.0385), (0.012, 0.0022)) + 0.32 * g((0, -0.0735), (0.011, 0.0028)))
    img = blend(img, srgb('#3d1c14'), 0.80 * g((0.0088, -0.0368), (0.0034, 0.0017)))
    # lids: a brown shadow in the fold, light on the lid; faint shade under the eye
    img = blend(img, srgb('#8c5540'), 0.40 * g((ex + 0.001, 0.0115), (0.0165, 0.0024)) + 0.20 * g((ex + 0.012, 0.006), (0.007, 0.006)) + 0.24 * g((ex - 0.002, -0.0125), (0.013, 0.0032)))
    # lips
    L = gaussian_filter(np.clip(crop_mask('lips', box, size), 0, 1), 1.2)
    lipc, m = srgb(lip), np.clip(L * 1.2, 0, 1)
    ly = y[(L > 0.5) & cov]
    c0 = np.median(ly) if len(ly) else 0
    grad = 1 + 0.10 * np.clip((c0 - y) / 0.006, -1, 1)
    streak = 1 + 0.035 * np.sin(x * 7000 + 3 * mid)
    img = img * (1 - m[..., None] * 0.86) + lipc * (grad * streak)[..., None] * m[..., None] * 0.86
    img = blend(img, light, 0.22 * m * gauss3(p, (0, c0 - 0.0052), (0.010, 0.0018)))
    edge = np.clip(gaussian_filter(L, 3) * (1 - L) * 3, 0, 1)
    img = blend(img, lipc * 0.72, 0.40 * edge)
    # brows: full and dark, soft where they begin, every hair leaning outward
    B = np.array(look['brow'])
    s_ = np.linspace(B[0, 0], B[-1, 0], 80)
    midl, half = np.interp(ax, s_, gaussian_filter(np.interp(s_, B[:, 0], B[:, 1]), 5, mode='nearest')), np.interp(ax, s_, gaussian_filter(np.interp(s_, B[:, 0], B[:, 2]), 4, mode='nearest'))
    t = (ax - B[0, 0]) / (B[-1, 0] - B[0, 0])
    s = (y - midl) / half
    ragged = 0.07 * np.sin(ax * 5200 + 3 * mid) + 0.10 * mid + 0.08 * fine
    body = np.clip((1.12 - np.abs(s) + ragged) / 0.42, 0, 1) * np.clip((t + 0.02 + 0.03 * ragged) / 0.12, 0, 1) * np.clip((1.01 - t) / 0.05, 0, 1)
    lean = (ax - B[0, 0]) - (y - midl) * np.interp(t, [0, 0.25, 1], [0.25, 0.9, 1.9])
    hairs = 0.5 + 0.5 * np.sin(lean * 8200 + 2.4 * mid + 0.8 * fine)
    dens = np.interp(t, [0, 0.15, 0.4, 1], [0.55, 0.80, 0.95, 0.95])
    img = blend(img, srgb(brow), gaussian_filter((body * dens * (0.80 + 0.20 * hairs)).astype(np.float32), 0.7))
    # eyeliner along the lashes, with a small wing
    ink = srgb('#1b100d')
    for roots, k, w in lash_roots or ():
        d = cKDTree(roots).query(pos.reshape(-1, 3), distance_upper_bound=0.01)[0].reshape(size, size)
        d = np.minimum(d, 0.01)
        out = np.clip((ax - ex + 0.004) / 0.016, 0, 1)
        img = blend(img, ink, k * np.exp(-(d / (w * (0.85 + 0.55 * out))) ** 2))
        if k > 0.6 and look.get('wing'):
            r = roots[np.argmax(np.abs(roots[:, 0]))]
            o, up = np.abs(r[0]), r[1] - eye[1]
            f = (ax - o + 0.002) / (look['wing'] + 0.002)
            line = up + 0.0004 + 0.42 * (ax - o)
            img = blend(img, ink, 0.85 * np.clip(f / 0.1, 0, 1) * np.clip((1 - f) / 0.35, 0, 1) * np.exp(-((y - line) / np.maximum(0.0011 * (1 - 0.75 * f), 0.0002)) ** 2))
    for mx, my, r, k in look.get('moles', ()):
        img = blend(img, srgb('#7a4632'), k * np.exp(-(((x - mx) ** 2 + (y - my) ** 2) / r ** 2) ** 1.5))
    return img


def hand(size, tone, nails, knuckles, pos, seed=4, polish=None):
    rng = np.random.default_rng(seed)
    base = srgb(tone)
    img = np.ones((size, size, 3)) * base
    img *= (1 + 0.012 * noise(size, 40, rng) + 0.012 * noise(size, 1.2, rng))[..., None]
    q = pos.reshape(-1, 3)
    d = cKDTree(knuckles).query(q, distance_upper_bound=0.03)[0].reshape(size, size)
    img = blend(img, srgb('#b8624f'), 0.22 * np.exp(-(np.minimum(d, 0.03) / 0.008) ** 2))
    n = gaussian_filter(nails, 0.8)
    img = blend(img, srgb(polish or '#e6b3a4'), 0.85 * np.clip(n, 0, 1))
    return img


def dilate(img, cov, r=12):
    d, (i, j) = distance_transform_edt(~cov, return_indices=True)
    return img[i, j]
