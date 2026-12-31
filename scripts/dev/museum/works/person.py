"""One real body under everyone's clothes. The films are thought in sixteen bones (sculpt.py); here they get what a skeleton has besides: a waist that takes half
of every bend and turn, a half bone in each shoulder, elbow, hip and knee, so that a joint folds instead of collapsing, and toes that stay on the
ground when the heel comes up. Over them lie the athlete's muscles (athlete.py), strung anew for every pose: they swell as they shorten, and a limb
keeps its size however it is bent."""
import athlete
from athlete import R3, Body, across, on, sm
from sculpt import *

HALF = [("waist", "pelvis", "chest", "chest")]
for _s in "lr":
    HALF += [(f"{_s}_{n}", p if p in ("chest", "pelvis") else f"{_s}_{p}", f"{_s}_{c}", f"{_s}_{c}") for n, p, c in (("sh", "chest", "arm"), ("el", "arm", "fore"), ("wr", "fore", "hand"), ("hp", "pelvis", "thigh"), ("kn", "thigh", "shin"))]
ALL = BONES + [h[0] for h in HALF] + ["l_toe", "r_toe", "l_sleeve", "r_sleeve"]   # a sleeve goes where the arm goes, but does not turn about it
TOE = np.array([0, -0.060, 0.098])               # where the toes bend, from the ankle
REST = {}


def quat(R):
    """The turn of a matrix as four numbers."""
    m = np.asarray(R)
    q = np.array([1 + m[0, 0] + m[1, 1] + m[2, 2], 1 + m[0, 0] - m[1, 1] - m[2, 2], 1 - m[0, 0] + m[1, 1] - m[2, 2], 1 - m[0, 0] - m[1, 1] + m[2, 2]])
    i = int(np.argmax(q))
    s = 2 * math.sqrt(max(q[i], 1e-12))
    a, b, c = m[2, 1] - m[1, 2], m[0, 2] - m[2, 0], m[1, 0] - m[0, 1]
    d, e, f = m[0, 1] + m[1, 0], m[0, 2] + m[2, 0], m[1, 2] + m[2, 1]
    return np.array([(s * s / 4, a, b, c), (a, s * s / 4, d, e), (b, d, s * s / 4, f), (c, e, f, s * s / 4)][i]) / s


def turn(q):
    w, x, y, z = q / np.linalg.norm(q)
    return np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - w * z), 2 * (x * z + w * y)], [2 * (x * y + w * z), 1 - 2 * (x * x + z * z), 2 * (y * z - w * x)], [2 * (x * z - w * y), 2 * (y * z + w * x), 1 - 2 * (x * x + y * y)]])


def between(A, B, k=0.5):
    """k of the way from one turn to another, the short way round."""
    a, b = quat(A), quat(B)
    d = float(a @ b)
    b, d = (b, d) if d >= 0 else (-b, -d)
    if d > 0.9995:
        return turn(a * (1 - k) + b * k)
    o = math.acos(d)
    return turn((a * math.sin((1 - k) * o) + b * math.sin(k * o)) / math.sin(o))


def whole_(B, rest):
    """The sixteen bones of a pose, and all the others. rest: the same of the pose he is cast in, or none if this is it."""
    B = dict(B)
    for s in "lr":
        F = B[s + "_foot"]
        z = F[:3, 2].copy()
        if rest is not None and z[1] < 0:        # the heel is up: the toes lie flat, a little less when it is very high
            z[1] *= 0.10
        z = unit(z)
        x = unit(F[:3, 0] - (F[:3, 0] @ z) * z)
        B[s + "_toe"] = frame(on(F, TOE), np.stack([x, np.cross(z, x), z], 1))
    for s in "lr":
        if rest is None:
            B[s + "_sleeve"] = B[s + "_arm"].copy()
            continue
        Q = R3(B["chest"]) @ R3(rest["chest"]).T
        a, b = Q @ rest[s + "_arm"][:3, 1], B[s + "_arm"][:3, 1]
        v, k = np.cross(a, b), 1 / (1 + max(float(a @ b), -0.98))
        X = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]])
        B[s + "_sleeve"] = frame(B[s + "_arm"][:3, 3], (np.eye(3) + X + X @ X * k) @ Q @ R3(rest[s + "_arm"]))
    for h, p, c, at in HALF:
        c = c.replace("arm", "sleeve")
        if rest is None:
            B[h] = B[at].copy()
        else:
            Q = between(R3(B[p]) @ R3(rest[p]).T, R3(B[c]) @ R3(rest[c]).T)
            B[h] = frame(B[at][:3, 3], Q @ R3(rest[at]))
    return B


def flesh_bones(B):
    """The same bones as the athlete's muscles know them."""
    A = {k: v for k, v in B.items()}
    A["chest"] = B["chest"] @ frame([0, 0.037, 0])
    A["waist"] = B["waist"] @ frame([0, -0.055, -0.004])
    A["neck"] = B["neck"] @ frame([0, -0.020, -0.014])
    A["jaw"], A["brow"] = B["head"], B["head"]
    for s in "lr":
        A[s + "_foot"] = B[s + "_foot"]
    return A


class Flesh(Body):
    long = (ARM / athlete.ARM, FORE / athlete.FORE, THIGH / athlete.THIGH, SHIN / athlete.SHIN)

    def hand(self, s, sx):
        self.cone(self.at(s + "_hand", 0, -0.02, 0), self.at(s + "_hand", 0, 0.03, 0), 0.022, 0.026, 0.014)

    def head(self, rigid):
        self.egg("head", (0, 0.10, -0.004), (0.060, 0.08, 0.075), 0.02)


def flesh(B, m, rest=None):
    """His muscles in a pose, as parts of a field. Cast him once first: that is how long they are at rest."""
    keep = athlete.REST
    athlete.REST = REST.setdefault(m, {})
    try:
        if not athlete.REST:
            Body.__init__(Flesh.__new__(Flesh), flesh_bones(rest if rest is not None else B), m, True, False)
        return Flesh(flesh_bones(B), m, False, False).parts
    finally:
        athlete.REST = keep


def rods():
    """What each bone carries, as rods with a radius in its own frame. The shafts are long and the joints short: a thigh and a shin stay stiff."""
    seg = dict(pelvis=[((0, -0.05, 0), (0, 0.055, 0), 0.105)], waist=[((0, -0.045, 0), (0, 0.0, 0), 0.105)], chest=[((0, 0.06, 0), (0, 0.22, 0), 0.115), ((0.075, 0.275, 0), (-0.075, 0.275, 0), 0.05)],
               neck=[((0, 0.0, 0.0), (0, 0.045, 0.004), 0.052)], head=[((0, 0.08, 0.0), (0, 0.15, -0.01), 0.075), ((0, 0.03, 0.03), (0, 0.04, 0.05), 0.045)])
    for s, sx in (("l", 1), ("r", -1)):
        seg[s + "_arm"] = [((0, 0.075, 0), (0, ARM - 0.055, 0), 0.050)]
        seg[s + "_fore"] = [((0, 0.055, 0), (0, FORE - 0.045, 0), 0.036)]
        seg[s + "_hand"] = [((0, 0.030, 0), (0, 0.090, 0), 0.030)]
        seg[s + "_thigh"] = [((0, -0.115, 0), (0, -THIGH + 0.060, 0), 0.074)]
        seg[s + "_shin"] = [((0, -0.060, 0), (0, -SHIN + 0.055, 0), 0.047)]
        seg[s + "_foot"] = [((0, -0.02, -0.03), (0, -0.045, 0.065), 0.036)]
        seg[s + "_toe"] = [((0, 0.0, 0.030), (0, 0.0, 0.065), 0.034)]
        for n, r, a, b in (("sh", 0.060, (-0.030 * sx, 0.004, 0), (0, 0.030, 0)), ("el", 0.040, (0, -0.014, 0), (0, 0.014, 0)), ("wr", 0.026, (0, -0.010, 0), (0, 0.008, 0)), ("hp", 0.086, (0, -0.035, 0), (0, 0.010, 0)), ("kn", 0.054, (0, 0.018, 0), (0, -0.018, 0))):
            seg[f"{s}_{n}"] = [(a, b, r)]
    return seg


def deltas(poses, rest):
    """How far every bone of every pose is from where it was cast: 3 rows of 4, in life meters."""
    inv = {b: np.linalg.inv(rest[b]) for b in ALL}
    return np.array([[(B[b] @ inv[b])[:3] for b in ALL] for B in poses])


def carried(D, J, W, V):
    """Points that go with their bones. D: (bones, 3, 4)."""
    M = np.einsum("nk,nkij->nij", W, D[J])
    return np.einsum("nij,nj->ni", M[:, :, :3], V) + M[:, :, 3], M[:, :, :3]
