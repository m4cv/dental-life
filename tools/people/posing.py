"""Bakes a new rest pose into a Human by linear blend skinning with MakeHuman's own weights."""
import numpy as np


def rot(axis, a):
    axis = np.asarray(axis, float)
    axis = axis / np.linalg.norm(axis)
    K = np.array([[0, -axis[2], axis[1]], [axis[2], 0, -axis[0]], [-axis[1], axis[0], 0]])
    return np.eye(3) + np.sin(a) * K + (1 - np.cos(a)) * K @ K


def align(a, b):
    a, b = a / np.linalg.norm(a), b / np.linalg.norm(b)
    c = np.cross(a, b)
    s = np.linalg.norm(c)
    return np.eye(3) if s < 1e-9 else rot(c, np.arctan2(s, a @ b))


class Poser:
    """Rotations are applied in world space, to a bone and everything below it, one after another."""

    def __init__(self, human):
        self.h = human
        self.kids = {}
        for b, d in human.bones.items():
            self.kids.setdefault(d['parent'], []).append(b)
        self.M = {b: np.eye(4) for b in human.bones}

    def below(self, b):
        out = [b]
        for k in self.kids.get(b, []):
            out += self.below(k)
        return out

    def p(self, b, which='head'):
        q = self.h.j[self.h.bones[b][which]]
        return (self.M[b] @ [*q, 1])[:3]

    def turn(self, b, R):
        c = self.p(b)
        T = np.eye(4)
        T[:3, :3] = R
        T[:3, 3] = c - R @ c
        for k in self.below(b):
            self.M[k] = T @ self.M[k]

    def aim(self, b, direction, tail_of=None):
        self.turn(b, align(self.p(tail_of or b, 'head' if tail_of else 'tail') - self.p(b), np.asarray(direction, float)))

    def matrices(self):
        """per-vertex blended 3x4 matrices"""
        n = len(self.h.v)
        acc = np.zeros((n, 4, 4))
        tot = np.zeros(n)
        for b, vw in self.h.weights.items():
            if not vw:
                continue
            a = np.array(vw)
            i = a[:, 0].astype(int)
            np.add.at(acc, i, a[:, 1][:, None, None] * self.M[b])
            np.add.at(tot, i, a[:, 1])
        un = tot < 1e-6
        acc[un] = np.eye(4)
        tot[un] = 1
        return acc / tot[:, None, None]

    def bake(self):
        A = self.matrices()
        v = np.c_[self.h.v, np.ones(len(self.h.v))]
        self.h.v = np.einsum('nij,nj->ni', A, v)[:, :3]
        # joints from bones, not from the joint cubes
        nj = dict(self.h.j)
        for b, d in self.h.bones.items():
            for w in ('head', 'tail'):
                nj[d[w]] = (self.M[b] @ [*self.h.j[d[w]], 1])[:3]
        self.h.j = nj
        self.M = {b: np.eye(4) for b in self.h.bones}


FINGERS = {1: 'thumb', 2: 'index', 3: 'middle', 4: 'ring', 5: 'pinky'}


def palm(P, s):
    """unit vectors of a hand: along (wrist -> knuckles), across (index -> pinky), normal (out of the palm)"""
    w = P.p(f'wrist.{s}')
    k2, k3, k5 = (P.p(f'finger{i}-1.{s}') for i in (2, 3, 5))
    along = k3 - w
    along /= np.linalg.norm(along)
    across = k5 - k2
    across -= along * (across @ along)
    across /= np.linalg.norm(across)
    n = np.cross(along, across)
    n *= 1 if s == 'R' else -1
    return along, across, n / np.linalg.norm(n)


def relax_hand(P, s, curl=(7, 12, 7), more=2.6, thumb=(5, 8, 8), closed=0.75):
    """fingers together and gently curled toward the palm (degrees per joint; `more` grows toward the pinky)"""
    along, across, n = palm(P, s)
    d = np.pi / 180
    for f in (2, 3, 4, 5):
        # bring the splayed finger in line with the hand
        dirn = P.p(f'finger{f}-2.{s}') - P.p(f'finger{f}-1.{s}')
        flat = dirn - n * (dirn @ n)
        lat = flat @ across / np.linalg.norm(flat)
        want = (f - 3.2) * 0.035
        a = (np.arcsin(np.clip(lat, -1, 1)) - want) * closed
        ax = np.cross(across, along)  # turning about it moves `across` toward `along`
        P.turn(f'finger{f}-1.{s}', rot(ax, a))
    along, across, n = palm(P, s)
    for f in (2, 3, 4, 5):
        for j in (1, 2, 3):
            dirn = P.p(f'finger{f}-{j}.{s}', 'tail') - P.p(f'finger{f}-{j}.{s}')
            ax = np.cross(dirn, n)
            P.turn(f'finger{f}-{j}.{s}', rot(ax, (curl[j - 1] + more * (f - 2)) * d))
    for j in (1, 2, 3):
        dirn = P.p(f'finger1-{j}.{s}', 'tail') - P.p(f'finger1-{j}.{s}')
        toward = n * 0.55 + across * 0.65 + along * 0.35
        P.turn(f'finger1-{j}.{s}', rot(np.cross(dirn, toward), thumb[j - 1] * d))


def arms_down(P, s, out=12.0, elbow=6.0, roll=None):
    """upper arm hanging `out` degrees from vertical, elbow a little bent forward, palm facing the thigh"""
    k = 1 if s == 'L' else -1
    d = np.pi / 180
    P.turn(f'shoulder01.{s}', rot([0, 0, 1], -k * 5 * d))
    P.aim(f'upperarm01.{s}', [k * np.sin(out * d), -np.cos(out * d), 0], f'lowerarm01.{s}')
    P.aim(f'lowerarm01.{s}', [k * np.sin(out * d) * 0.6, -np.cos(elbow * d), np.sin(elbow * d)], f'wrist.{s}')
    axis = P.p(f'wrist.{s}') - P.p(f'lowerarm01.{s}')
    axis /= np.linalg.norm(axis)
    P.aim(f'wrist.{s}', axis, f'finger3-1.{s}')
    # turn the forearm so the palm looks at the body (and slightly back)
    _, _, n = palm(P, s)
    want = np.array([-k * 1.0, 0, -0.35])
    f = lambda v: (v - axis * (v @ axis)) / np.linalg.norm(v - axis * (v @ axis))
    a, b = f(n), f(want)
    ang = np.arctan2(np.cross(a, b) @ axis, a @ b)
    P.turn(f'lowerarm01.{s}', rot(axis, ang * 0.35))
    P.turn(f'lowerarm02.{s}', rot(axis, ang * 0.4))
    P.turn(f'wrist.{s}', rot(axis, ang * 0.25))
    return ang


def legs_straight(P, s, hip_x=0.085, toe=6.0):
    k = 1 if s == 'L' else -1
    d = np.pi / 180
    h = P.p(f'upperleg01.{s}')
    kn, an = f'lowerleg01.{s}', f'foot.{s}'
    P.aim(f'upperleg01.{s}', [k * 0.0, -1, 0.0], kn)
    P.aim(kn, [k * 0.0, -1, -0.02], an)
    # the foot keeps flat: undo what the shin did to it, then point it nearly forward
    c = P.p(an)
    M = P.M[an].copy()
    M[:3, :3] = np.eye(3)
    R = np.linalg.inv(P.M[an][:3, :3])
    P.turn(an, R)
    f = P.p(f'toe2-1.{s}') - P.p(an)
    now = np.arctan2(f[0], f[2])
    P.turn(an, rot([0, 1, 0], k * toe * d - now))


def stand(human, **kw):
    P = Poser(human)
    for s in 'LR':
        arms_down(P, s, **kw)
        relax_hand(P, s)
        legs_straight(P, s)
    return P


def remap_height(v, src, dst):
    """piecewise-linear stretch of the height so joints land where the game's skeleton has them"""
    v = v.copy()
    v[:, 1] = np.interp(v[:, 1], src, dst)
    return v
