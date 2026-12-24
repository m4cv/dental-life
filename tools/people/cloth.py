"""Garments cut from the body's own surface and settled with Blender's cloth solver, so the folds are real folds.
Blender works z-up; meshes are converted at the door (x, y, z) -> (x, -z, y)."""
import bpy, bmesh
import numpy as np


def to_b(v):
    v = np.asarray(v)
    return np.stack([v[:, 0], -v[:, 2], v[:, 1]], 1)


def from_b(v):
    v = np.asarray(v)
    return np.stack([v[:, 0], v[:, 2], -v[:, 1]], 1)


def new_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def obj(name, v, faces):
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(a) for a in to_b(v)], [], [list(map(int, f)) for f in faces])
    me.update()
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    return o


def grab(o, evaluated=False):
    if evaluated:
        o = o.evaluated_get(bpy.context.evaluated_depsgraph_get())
    me = o.data
    v = np.empty(len(me.vertices) * 3)
    me.vertices.foreach_get('co', v)
    return from_b(v.reshape(-1, 3)), [list(p.vertices) for p in me.polygons]


def collider(o, outer=0.004, friction=12):
    o.modifiers.new('c', 'COLLISION')
    o.collision.thickness_outer = outer
    o.collision.cloth_friction = friction


def settle(o, frames, pin=None, stiff=18, bend=0.6, mass=0.25, dist=0.004, self_dist=None, damping=6, gravity=1.0, shrink=0.0):
    if pin is not None:
        g = o.vertex_groups.new(name='pin')
        for i, w in enumerate(pin):
            if w > 0:
                g.add([i], float(w), 'REPLACE')
    m = o.modifiers.new('cl', 'CLOTH')
    s = m.settings
    s.quality = 8
    s.mass = mass
    s.tension_stiffness = s.compression_stiffness = stiff
    s.shear_stiffness = stiff * 0.5
    s.bending_stiffness = bend
    s.tension_damping = s.compression_damping = damping
    s.air_damping = 2
    s.shrink_min = shrink
    s.effector_weights.gravity = gravity
    if pin is not None:
        s.vertex_group_mass = 'pin'
        s.pin_stiffness = 1
    c = m.collision_settings
    c.collision_quality = 4
    c.distance_min = dist
    if self_dist:
        c.use_self_collision = True
        c.self_distance_min = self_dist
    m.point_cache.frame_start = 1
    m.point_cache.frame_end = frames
    sc = bpy.context.scene
    sc.frame_start, sc.frame_end = 1, frames
    for f in range(1, frames + 1):
        sc.frame_set(f)
    return grab(o, True)


def subdivide(v, faces, n=1, smooth=True):
    o = obj('sub', v, faces)
    m = o.modifiers.new('s', 'SUBSURF')
    m.levels = n
    m.subdivision_type = 'CATMULL_CLARK' if smooth else 'SIMPLE'
    out = grab(o, True)
    bpy.data.objects.remove(o)
    return out


def decimate(v, faces, ratio):
    o = obj('dec', v, faces)
    m = o.modifiers.new('d', 'DECIMATE')
    m.ratio = ratio
    out = grab(o, True)
    bpy.data.objects.remove(o)
    return out


def bisect(v, faces, point, normal):
    """keeps the side the normal points to"""
    bm = bmesh.new()
    vs = [bm.verts.new(tuple(a)) for a in to_b(v)]
    for f in faces:
        try:
            bm.faces.new([vs[i] for i in f])
        except ValueError:
            pass
    p, n = to_b([point])[0], to_b([normal])[0]
    bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=p, plane_no=n, clear_inner=True)
    loose = [q for q in bm.verts if not q.link_faces]
    bmesh.ops.delete(bm, geom=loose, context='VERTS')
    bm.verts.index_update()
    out = from_b([list(q.co) for q in bm.verts]), [[q.index for q in f.verts] for f in bm.faces]
    bm.free()
    return out


def compact(v, faces):
    used = sorted({i for f in faces for i in f})
    m = {a: k for k, a in enumerate(used)}
    return v[used], [[m[i] for i in f] for f in faces], used


def neighbours(n, faces):
    nb = [set() for _ in range(n)]
    for f in faces:
        for a, b in zip(f, f[1:] + f[:1]):
            nb[a].add(b)
            nb[b].add(a)
    return [np.array(sorted(s), int) for s in nb]


def laplace(v, faces, it, k=0.5, keep=None):
    nb = neighbours(len(v), faces)
    v = v.copy()
    import scipy.sparse as sp
    r = np.concatenate([np.full(len(s), i) for i, s in enumerate(nb)])
    c = np.concatenate(nb)
    d = np.concatenate([np.full(len(s), 1 / max(1, len(s))) for s in nb])
    W = sp.csr_matrix((d, (r, c)), (len(v), len(v)))
    m = np.ones(len(v)) if keep is None else 1 - np.asarray(keep)
    for _ in range(it):
        v += (k * m)[:, None] * (W @ v - v)
    return v


def normals(v, faces):
    n = np.zeros_like(v)
    for f in faces:
        for a in range(1, len(f) - 1):
            c = np.cross(v[f[a]] - v[f[0]], v[f[a + 1]] - v[f[0]])
            for i in (f[0], f[a], f[a + 1]):
                n[i] += c
    return n / np.maximum(np.linalg.norm(n, axis=1), 1e-12)[:, None]


def boundary_loops(faces):
    cnt = {}
    for f in faces:
        for a, b in zip(f, f[1:] + f[:1]):
            cnt[(a, b)] = cnt.get((a, b), 0) + 1
    nxt = {b: a for (a, b) in cnt if (b, a) not in cnt}
    loops, seen = [], set()
    for s in nxt:
        if s in seen:
            continue
        l, c = [], s
        while c not in seen and c in nxt:
            seen.add(c)
            l.append(c)
            c = nxt[c]
        loops.append(l)
    return loops
