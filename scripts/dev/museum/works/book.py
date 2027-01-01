"""Close the book. Two students, the same page about the sun: a sun rises out of each book, both books close, both suns go out.
One opens the book again: the sun is back at once, and gone at every closing. The other keeps it shut and builds the sun again
from memory: a spark, a few pieces that fall, half, whole.
run.sh book.py [ground] [tome] [sun] [film] [bodies] [check]"""
import sys
from sculpt import *
from student import bare, bind, dressed
from leap import Leap, Poses, UP, DOWN, ZERO, put as place_, smooth
from scipy.spatial.transform import Rotation, Slerp

FPS, LOOP = 30, 7.6
S, FLOOR = 0.575, 0.62
NAME = {"a": "again", "b": "recall"}
SPOT = {"a": (-0.53, 0.70), "b": (0.51, 0.70)}
SUN = {"a": v3(-0.52, 2.17, 0.88), "b": v3(0.49, 2.23, 0.88)}
BW, BH, TH = 0.30, 0.40, 0.030           # a page, and half the thickness of the shut book: a great old volume
SHARDS = 40

# ---------------------------------------------------------------- when things happen
A_OPEN = [0.0, 3.40, 5.45, 7.25, 8.80, 10.30]
A_SHUT = [2.55, 4.70, 6.65, 8.25, 9.65, 13.20]
DROP = 16.55                             # the book slips out of the first one's hands
B_SHUT, PEEK, NO, DOWN_ = 2.55, 4.05, 4.72, 5.75
SPARK, TRY1, FALL, TRY2, HALF, KNEEL, PUSH, WHOLE = 7.35, 8.55, 10.05, 12.45, 14.2, 14.9, 16.2, 17.45
END = 22.6


def grid(lo, hi, s):
    n = np.ceil((np.array(hi) - lo) / s).astype(int) + 1
    ax = [(lo[i] + s * np.arange(n[i])).astype(np.float32) for i in range(3)]
    return np.stack(np.meshgrid(*ax, indexing="ij"), -1)


# ---------------------------------------------------------------- what they stand on: one rock, split between them
def ground():
    s = 0.0085
    lo, hi = v3(-1.24, 0.0, 0.14), v3(1.22, FLOOR + 0.06, 1.30)
    P = grid(lo, hi, s)
    x, y, z = P[..., 0], P[..., 1], P[..., 2]
    edge = 0.045 * noise(np.stack([x, 0 * y, z], -1), 3.2, 7, 3)

    def block(cx, wide, front, top):
        q = np.stack([np.abs(x - cx) - wide + 0.10 * (y / FLOOR) ** 2, z - front + 0.06 * (y / FLOOR) ** 2, 0.16 - z, y - top], -1)
        return np.linalg.norm(np.maximum(q + 0.04, 0), axis=-1) + np.minimum(q.max(-1) + 0.04, 0) - 0.04

    split = 0.03 * np.sin(z * 9 + 1) + 0.02 * np.sin(z * 23)
    d = np.minimum(np.minimum(block(-0.57 + split, 0.60, 1.13, 2), block(0.56 + split, 0.57, 1.16, 2)), block(0, 1.08, 1.02, 0.30))
    F = (d + edge * 0.7).astype(np.float32)
    F = broken(F, P, 3.6, 91, 0.066)
    top = y - FLOOR - 0.0035 * noise(P, 6, 18, 3) - 0.0028 * facets(P, 9, 27)
    F = np.maximum(F, top).astype(np.float32)
    save("book-ground", *skin(whole(F, 2), lo, s))


# ---------------------------------------------------------------- the book
def tome():
    """One half, its page looking to +z and its spine along y at 0; the page draws the other half the other way round."""
    c = Clay()
    z = -TH - 0.008
    c.add(brick((BW / 2 + 0.004, 0, z), (BW / 2 + 0.010, BH / 2 + 0.013, 0.008), 0.005), k=0.002)
    # tooled in relief on its back: a border, and a sun with its rays
    e, w, h = z - 0.008, BW - 0.030, BH / 2 - 0.022
    c.add(path([(0.034, -h, e), (w, -h, e), (w, h, e), (0.034, h, e), (0.034, -h, e)], 0.0050), k=0.004)
    m = v3((0.034 + w) / 2, 0, e)
    c.add(path([m + [0.044 * math.cos(a), 0.044 * math.sin(a), 0] for a in np.linspace(0, 2 * math.pi, 25)], 0.0052), k=0.004)
    c.add(egg(m, (0.030, 0.030, 0.007)), k=0.004)
    for i in range(16):
        a = 2 * math.pi * i / 16
        u = v3(math.cos(a), math.sin(a), 0)
        c.add(cone(m + u * 0.060, m + u * (0.096 if i % 2 else 0.082), 0.0052, 0.0024), k=0.003)
    for sx, sy in ((1, 1), (1, -1)):
        c.add(egg((BW - 0.008, sy * (BH / 2 - 0.006), e + 0.004), (0.026, 0.026, 0.011)), k=0.003)
    save("book-cover", *skin(*c.field(0.0033)))
    c = Clay()
    c.add(brick((BW / 2 - 0.002, 0, -TH / 2), (BW / 2 - 0.004, BH / 2 - 0.004, TH / 2), 0.004), k=0.002)
    save("book-leaves", *skin(*c.field(0.0036)))
    c = Clay()
    c.add(brick((0, 0, 0), (TH + 0.012, BH / 2 + 0.012, 0.012), 0.010), k=0.002)
    for y in (-0.13, -0.045, 0.045, 0.13):
        c.add(path([(-TH - 0.006, y, -0.010), (TH + 0.006, y, -0.010)], 0.0075), k=0.004)
    save("book-spine", *skin(*c.field(0.0033)))


# ---------------------------------------------------------------- a sun that comes in pieces
def sun():
    from scipy.spatial import SphericalVoronoi
    rng = np.random.default_rng(4)
    k = np.arange(SHARDS) + 0.5
    y, a = 1 - 2 * k / SHARDS, k * 2.399963
    c = np.stack([np.sqrt(1 - y * y) * np.cos(a), y, np.sqrt(1 - y * y) * np.sin(a)], 1) + rng.normal(0, 0.085, (SHARDS, 3))
    c /= np.linalg.norm(c, axis=1, keepdims=True)
    sv = SphericalVoronoi(c)
    sv.sort_vertices_of_regions()
    norm = lambda q: q / np.linalg.norm(q, axis=-1, keepdims=True)
    crack = {}

    def side(i, j):
        """The broken line between two corners: the same for the pieces on both sides of it."""
        key = (min(i, j), max(i, j))
        if key not in crack:
            p, q = sv.vertices[key[0]], sv.vertices[key[1]]
            n = max(2, int(np.linalg.norm(p - q) / 0.055))
            t = np.linspace(0, 1, n + 1)[:, None]
            r = norm(p * (1 - t) + q * t)
            off = np.cumsum(rng.normal(0, 0.012, n + 1))
            off -= np.linspace(0, off[-1], n + 1)
            crack[key] = norm(r + off[:, None] * norm(np.cross(p, q)))
        r = crack[key]
        return r if i < j else r[::-1]

    V, N, T, ao, cav, who, mids = [], [], [], [], [], [], []
    at = 0

    def sheet(rows, normals, open_, face, i, flip=False):
        nonlocal at
        R, M = rows.shape[:2]
        V.append(rows.reshape(-1, 3)), N.append(normals.reshape(-1, 3))
        ao.append(np.full(R * M, open_)), cav.append(np.full(R * M, face)), who.append(np.full(R * M, i / 255))
        a = (np.arange(R - 1)[:, None] * M + np.arange(M - 1)).ravel() + at
        t = np.concatenate([np.stack([a, a + M, a + 1], 1), np.stack([a + 1, a + M, a + M + 1], 1)])
        T.append(t[:, ::-1] if flip else t)
        at += R * M

    for i, reg in enumerate(sv.regions):
        B = np.concatenate([side(reg[j], reg[(j + 1) % len(reg)])[:-1] for j in range(len(reg))])
        m = norm(B.mean(0))
        mids.append(m)
        B = np.concatenate([B, B[:1]])
        B = norm(B + (m - B) * 0.012)                         # a hair of room between two pieces
        K = 7
        rows = np.stack([norm(m + (B - m) * (j / K)) for j in range(K + 1)])
        up = np.linspace(0, 1, K + 1)[:, None, None] ** 6
        sheet(rows * (1 - 0.012 * up), rows, 1.0, 1.0, i)
        low = 0.80 + 0.03 * rng.random()
        sheet(rows * low, -rows, 0.35, 0.5, i, True)
        depth = np.linspace(0.988, low, 4)
        wall = np.stack([B * d * (1 - (0.010 * rng.random((len(B), 1)) if 0 < j < 3 else 0)) for j, d in enumerate(depth)])
        wall[:, -1] = wall[:, 0]
        g = np.gradient(B, axis=0)
        out = norm(np.cross(g, B))
        out *= np.sign((out * (B - m)).sum(-1, keepdims=True))
        sheet(wall, np.repeat(out[None], 4, 0), 0.6, 0.0, i)
    j = np.concatenate
    save("book-sun", j(V), j(N), j(T), j(ao), j(cav), None, None, j(who))
    np.save(os.path.join(OUT, "book-mids.npy"), np.array(mids))


# ---------------------------------------------------------------- how they move
def turned(tilt=58.0, yaw=0.0, roll=0.0):
    """The way a held book lies: its page looks up and to the reader. Columns: its right, the top of the page, the way the page looks."""
    a = math.radians(tilt)
    n, y = np.array([0, math.sin(a), -math.cos(a)]), np.array([0, math.cos(a), math.sin(a)])
    return rot(yaw, 0, roll) @ np.stack([np.cross(y, n), y, n], 1)


HUG = np.stack([[0, 0, 1], [0, 1, 0], [-1, 0, 0]], 1).astype(float)      # shut, flat on the chest
FLAT = np.stack([[0, 1, 0], [-1, 0, 0], [0, 0, 1]], 1).astype(float)     # shut, lying on the ground


class Book:
    """Where the book is, how it lies, how far it is open, and which hands are on it."""

    def __init__(self):
        self.k = []

    def key(self, t, P, yaw, m, R, open_, l=1.0, r=None):
        self.k.append((t, place_(P, yaw, m), rot(yaw) @ R, open_, l, l if r is None else r))
        return self

    def done(self):
        from scipy.interpolate import PchipInterpolator
        t = np.array([k[0] for k in self.k])
        assert (np.diff(t) > 0).all(), t
        self.t = t
        self.m = PchipInterpolator(t, np.array([k[1] for k in self.k]))
        self.R = Slerp(t, Rotation.from_matrix(np.array([k[2] for k in self.k])))
        self.s = PchipInterpolator(t, np.array([k[3:] for k in self.k], float))
        return self

    def at(self, t):
        t = min(max(t, self.t[0]), self.t[-1])
        o, l, r = self.s(t)
        return self.m(t), self.R(t).as_matrix(), float(o), float(l), float(r)


def leafs(open_):
    """How far each half is lifted from flat, in radians: 90 degrees is shut."""
    return math.radians(90 - 78 * open_)


def grip(m, R, open_, e):
    """The hand under one half (e: 1 is the reader's right). Wrist, the way it points, the way its back looks."""
    a = leafs(open_)
    X, Y, N = R.T
    d, out = e * math.cos(a) * X + math.sin(a) * N, e * math.sin(a) * X - math.cos(a) * N
    y = unit(Y * 0.80 - d * 0.42 + N * 0.05)
    h = m + d * BW * 0.60 + out * (TH + 0.040) - Y * 0.05 - y * 0.075
    up = smooth((m[1] - 1.22) / 0.42)                    # over the head it is held by its two edges, fingers up
    if up > 0:
        y2 = unit(N * 0.85 - d * 0.38 - Y * 0.10)
        h2 = m + d * (BW + 0.022) - N * (TH + 0.01) - y2 * 0.085
        y, out, h = unit(y * (1 - up) + y2 * up), unit(out * (1 - up) + unit(d + out * 0.5) * up), h * (1 - up) + h2 * up
    return h, y, out


class Reader(Leap):
    """What both have in common. The story says the poses; the hands follow the book while they hold it."""
    SOFT = 0.8

    def __init__(self):
        self.S, self.FLOOR = S, FLOOR
        self.parts, self.hits, self.near = [], [], []
        self.book = Book()
        self.story()
        self.book.done()

    def held(self, t, s):
        return float(smooth(self.book.at(t)[3 if s == "l" else 4]))

    def raw(self, t):
        q = dict(super().raw(t))
        m, R, o, l, r = self.book.at(t)
        T = rot(float(np.ravel(q["yaw"])[0])).T
        for s, w, e in (("l", l, -1), ("r", r, 1)):
            if w > 0.001:
                w = smooth(w)
                h, y, z = grip(m, R, o, e)
                q[s + "h"] = np.asarray(q[s + "h"], float) * (1 - w) + h * w
                q[s + "y"] = np.asarray(q[s + "y"], float) * (1 - w) + T @ y * w
                q[s + "z"] = np.asarray(q[s + "z"], float) * (1 - w) + T @ z * w
                sx = 1 if s == "l" else -1
                q[s + "e"] = np.asarray(q[s + "e"], float) * (1 - w) + np.array([sx * 0.95, -0.55, -0.15]) * w
        return q


def gaze(yaw=0.0, up=0.0, tip=0.0, chest=0.0):
    """Where the head looks. up > 0 looks up."""
    return dict(neck_r=(yaw * 0.45, -up * 0.45, tip * 0.4), head_r=(yaw * 0.55, -up * 0.55, tip * 0.6), chest_r=(yaw * 0.15, chest - up * 0.18, 0))


FEET = dict(lf=(0.14, 0.082, 0.05), rf=(-0.14, 0.082, -0.05))
LOW, HELD, HIGH = (0, 1.03, 0.40), (0, 1.13, 0.37), (0, 1.66, 0.34)


class Again(Reader):
    """Opens it again and again. It works every time; that is the trap."""

    def story(self):
        P, yaw = (SPOT["a"][0] / S, SPOT["a"][1] / S), 12
        k, b = Poses(), self.book
        stand_ = dict(hips=(0, 0.905, 0), **FEET)
        read, up_ = {**stand_, **gaze(0, -30, 0, 8)}, {**stand_, **gaze(0, 34, 0, -4)}
        k.key(0.0, P, yaw, **read).key(0.55, P, yaw, **read).key(1.35, P, yaw, **up_).key(2.05, P, yaw, **up_)
        b.key(0.0, P, yaw, LOW, turned(62), 1.0).key(1.7, P, yaw, LOW, turned(62), 1.0)

        def slam(t, hard=1.0, deep=0.0):
            """Wide open for a moment, then shut with the whole body behind it."""
            k.key(t - 0.30, P, yaw, hips=(0, 0.915, -0.02), **FEET, **gaze(0, 6 - 20 * deep, 0, -10 * hard))
            k.key(t + 0.02, P, yaw, hips=(0, 0.855 - 0.03 * hard, 0.0), hips_r=(0, 6, 0), **FEET, **gaze(0, -34, 0, 16 * hard))
            k.key(t + 0.30, P, yaw, hips=(0, 0.895, 0), **FEET, **gaze(0, -22, 0, 8))
            b.key(t - 0.24, P, yaw, (0, 1.10, 0.44), turned(66), 1.10).key(t, P, yaw, (0, 1.06, 0.38), turned(60), 0.0).key(t + 0.10, P, yaw, (0, 1.05, 0.38), turned(60), 0.045 * hard).key(t + 0.20, P, yaw, (0, 1.06, 0.38), turned(60), 0.0)

        def open_(t, m=LOW, nose=0.0):
            k.key(t - 0.06, P, yaw, hips=(0, 0.89, 0), **FEET, **gaze(0, -30, 0, 12 + 8 * nose))
            b.key(t - 0.08, P, yaw, (0, 1.06, 0.38), turned(60), 0.0).key(t + 0.16, P, yaw, m, turned(64), 1.08).key(t + 0.32, P, yaw, m, turned(62), 1.0)

        slam(2.55)
        k.key(3.10, P, yaw, **stand_, **gaze(6, 12, 8, 0))                       # where did it go?
        open_(3.40)
        k.key(3.85, P, yaw, hips=(0, 0.92, -0.03), **FEET, **gaze(0, 36, 0, -8)).key(4.25, P, yaw, **stand_, **gaze(0, 30, -5, -4))
        slam(4.70)
        open_(5.45)
        k.key(5.80, P, yaw, hips=(0, 0.92, -0.03), **FEET, **gaze(0, 34, 6, -8)).key(6.15, P, yaw, **stand_, **gaze(0, -32, 0, 12))
        slam(6.65, 1.1)
        open_(7.25, LOW, 0.6)
        k.key(7.60, P, yaw, hips=(0, 0.88, 0.0), **FEET, **gaze(0, -34, 0, 20))          # nose in the page
        slam(8.25, 1.2, 1)
        open_(8.80, LOW, 1.0)
        k.key(9.10, P, yaw, hips=(0, 0.87, 0.0), **FEET, **gaze(0, -36, 0, 24))
        slam(9.65, 1.3, 1)
        # once more: and now everyone may see it. The book goes up over the head
        open_(10.30)
        wide = dict(lf=(0.21, 0.082, 0.08), rf=(-0.21, 0.082, -0.06), lfr=(18, 0, 0), rfr=(-18, 0, 0))
        k.key(10.75, P, yaw, hips=(0, 0.84, 0), **FEET, **gaze(0, 10, 0, 6))
        b.key(10.80, P, yaw, (0, 1.12, 0.40), turned(66), 1.0)
        k.key(11.20, P, yaw, hips=(0, 0.90, 0.02), hips_r=(0, -6, 0), **wide, **gaze(0, 42, 0, -14))
        b.key(11.02, P, yaw, (0, 1.50, 0.46), turned(76), 1.0).key(11.26, P, yaw, (0, 1.80, 0.16), turned(88), 1.0).key(12.10, P, yaw, (0, 1.80, 0.16), turned(88), 1.0)
        k.key(11.65, P, yaw, hips=(0.02, 0.90, 0.02), hips_r=(0, -6, 3), **wide, **gaze(58, 6, -12, -10))    # and looks across: see?
        k.key(12.20, P, yaw, hips=(-0.02, 0.90, 0.02), hips_r=(0, -6, -3), **wide, **gaze(56, 12, 10, -12))
        k.key(12.70, P, yaw, hips=(0, 0.89, 0), **FEET, **gaze(0, -10, 0, 4))
        b.key(12.72, P, yaw, LOW, turned(62), 1.0)
        slam(13.20, 1.2)
        # shut, under one arm. Now without it: an open hand, thrown up. Nothing comes
        def hug(t, lean, up, hips=0.905, on=0.0):
            """The book lies on his chest and goes with it, and the arm goes round its back: one piece, however he leans."""
            tip, base = rot(0, lean - up * 0.18, 0), np.array([0, hips + 0.08, 0])
            on_him = lambda *v: tuple(base + tip @ (np.array(v) - [0, 0.985, 0]))
            b.key(t, P, yaw, on_him(0.060, 1.13, 0.262), tip @ HUG, 0.0, on, on)
            return dict(lh=on_him(0.010, 1.13, 0.362), ly=tuple(tip @ [-1, 0.10, -0.06]), lz=tuple(tip @ [0, 0.05, 1]), le=(0.75, -0.30, 0.62))

        b.key(13.55, P, yaw, (0.06, 1.10, 0.43), turned(70, -25), 0.0, 1.0, 0.7)
        k.key(13.80, P, yaw, **stand_, **gaze(-10, 10, 0, -2), **{**hug(13.90, -2, 10), "rh": (-0.35, 1.00, 0.24)})
        k.key(14.12, P, yaw, hips=(0, 0.87, 0), **FEET, **gaze(-14, 0, 0, 10), **hug(14.14, 10, 0, 0.87), rh=(-0.34, 0.80, 0.02), ry=(-0.2, -0.9, 0.3))
        flung = {**{n: v for n, v in UP.items() if n[0] == "r"}, "rh": (-0.34, 1.78, 0.26)}
        k.key(14.42, P, yaw, hips=(0, 0.93, 0.02), **FEET, **gaze(-6, 42, 0, -12), **hug(14.42, -12, 42, 0.93), **flung)
        k.key(14.95, P, yaw, hips=(0, 0.925, 0.02), **FEET, **gaze(-4, 40, 6, -11), **hug(14.95, -11, 40, 0.925), **flung)
        k.key(15.22, P, yaw, hips=(0, 0.86, 0), **FEET, **gaze(-14, 8, 0, 10), **hug(15.22, 10, 8, 0.86), rh=(-0.36, 0.92, 0.10), ry=(-0.3, -0.8, 0.3))
        k.key(15.46, P, yaw, hips=(0, 0.935, 0.02), **FEET, **gaze(-6, 44, 0, -14), **hug(15.46, -14, 44, 0.935), **{**flung, "rh": (-0.30, 1.84, 0.24)})
        k.key(15.78, P, yaw, hips=(0, 0.915, 0.0), **FEET, **gaze(-4, 34, -8, -6), **hug(15.78, -6, 34, 0.915), **{**flung, "rh": (-0.34, 1.62, 0.34)})
        # the hand comes down empty, and the head follows it
        k.key(16.30, P, yaw, hips=(0, 0.89, 0), **FEET, **gaze(-10, -30, 4, 14), **hug(16.30, 14, -30, 0.89), rh=(-0.36, 1.08, 0.36), ry=(0.1, 0.5, 0.8), rz=(0, -0.9, 0.3))
        # the arm opens, and there is nothing under it any more
        k.key(DROP - 0.04, P, yaw, hips=(0, 0.89, 0), **FEET, **gaze(-8, -32, 2, 15), lh=(0.28, 1.06, 0.44), ly=(-0.8, 0.1, 0.5), lz=(0.5, 0.2, 0.8), le=(0.75, -0.30, 0.50), rh=(-0.33, 1.06, 0.35), ry=(0.2, 0.3, 0.9), rz=(-0.2, 0.8, -0.3))
        b.key(DROP, P, yaw, (0.07, 1.08, 0.36), rot(0, 14, 0) @ HUG, 0.0, 0.0, 0.0)
        low = (0.12, 0.055, 0.46)
        for i in range(1, 6):                                                   # it falls as a book falls, lands on an edge, tips over
            f = i / 5
            b.key(DROP + 0.44 * f, P, yaw, (0.07 + 0.08 * f, 1.08 - (1.08 - 0.235) * f * f, 0.36 + 0.06 * f), rot(0, 14 + 20 * f, 8 * f) @ HUG, 0.0, 0.0, 0.0)
        b.key(DROP + 0.62, P, yaw, (0.15, 0.17, 0.44), rot(4, 62, 8) @ HUG, 0.10, 0.0, 0.0)
        b.key(DROP + 0.80, P, yaw, low, rot(6, 90, 0) @ HUG, 0.0, 0.0, 0.0).key(60, P, yaw, low, rot(6, 90, 0) @ HUG, 0.0, 0.0, 0.0)
        self.hits += [(DROP + 0.46, *self.place(P, yaw, (0.15, 0.02, 0.44)), 0.7), (DROP + 0.80, *self.place(P, yaw, (0.12, 0.02, 0.50)), 0.45)]
        limp = dict(lh=(0.27, 0.86, 0.10), rh=(-0.27, 0.86, 0.10))
        k.key(DROP + 0.10, P, yaw, hips=(0, 0.89, 0), **FEET, **gaze(-4, -34, 0, 16), lh=(0.34, 1.02, 0.34), ly=(-0.3, 0.1, 0.9), lz=(0.3, 0.8, -0.2), rh=(-0.30, 1.02, 0.34), ry=(0.3, 0.1, 0.9), rz=(-0.3, 0.8, -0.2))
        k.key(DROP + 0.55, P, yaw, hips=(0, 0.88, 0), **FEET, **gaze(0, -36, 0, 18), **limp)
        # then the other sun comes up, whole, and it is as bright as noon
        t = WHOLE
        shade = dict(lh=(0.05, 1.60, 0.34), ly=(-0.80, 0.45, 0.2), lz=(0.35, 0.4, 0.8), le=(0.95, 0.10, 0.2), rh=(-0.32, 0.98, -0.06))
        k.key(t + 0.02, P, yaw, hips=(0, 0.885, 0), **FEET, **gaze(10, -22, 0, 12), **limp)
        k.key(t + 0.34, P, yaw + 14, hips=(-0.05, 0.86, -0.06), hips_r=(0, -8, 4), lf=(0.14, 0.082, 0.05), rf=(-0.18, 0.082, -0.20), **gaze(34, 6, 10, -14), **shade)
        k.key(t + 0.95, P, yaw + 14, hips=(-0.05, 0.865, -0.05), hips_r=(0, -6, 3), lf=(0.14, 0.082, 0.05), rf=(-0.18, 0.082, -0.20), **gaze(40, 18, 8, -10), **shade)
        k.key(t + 1.70, P, yaw + 14, hips=(-0.03, 0.885, -0.04), lf=(0.14, 0.082, 0.05), rf=(-0.18, 0.082, -0.20), **gaze(44, 24, 4, -2), lh=(0.27, 1.00, 0.16), rh=(-0.27, 0.90, 0.04))
        # and sits down where he stands
        seat = dict(hips=(0, 0.125, -0.16), hips_r=(0, -14, 0), lf=(0.13, 0.082, 0.34), rf=(-0.13, 0.082, 0.31), lk=(0.16, 1, 0.5), rk=(-0.16, 1, 0.5),
                    lh=(-0.035, 0.40, 0.30), rh=(0.045, 0.36, 0.31), le=(0.9, -0.3, 0.1), re=(-0.9, -0.3, 0.1), ly=(-0.95, -0.15, 0.1), ry=(0.95, -0.15, 0.1), lz=(0.1, 0.1, 1), rz=(-0.1, 0.1, 1))
        k.key(t + 2.45, P, yaw + 16, hips=(0, 0.46, -0.16), hips_r=(0, 24, 0), chest_r=(0, 20, 0), neck_r=(8, 4, 0), head_r=(10, 2, 0), lf=(0.14, 0.082, 0.20), rf=(-0.15, 0.082, 0.10),
              lk=(0.25, 0.6, 1), rk=(-0.25, 0.6, 1), lh=(0.30, 0.36, 0.10), rh=(-0.32, 0.20, -0.22), ry=(-0.2, -0.8, -0.3), rz=(-0.3, 0.6, 0.5))
        k.key(t + 2.95, P, yaw + 18, **{**seat, "rh": (-0.32, 0.09, -0.26), "ry": (-0.3, -0.3, -0.8), "rz": (0, 1, 0), "lh": (0.24, 0.42, 0.24)}, chest_r=(0, 10, 0), neck_r=(6, 2, 0), head_r=(8, 0, 0))
        k.key(t + 3.70, P, yaw + 18, **seat, chest_r=(4, 20, 0), neck_r=(6, 14, 0), head_r=(8, 12, 0))
        k.key(t + 4.90, P, yaw + 18, **seat, chest_r=(8, 10, 0), neck_r=(20, -14, 3), head_r=(24, -18, 5)).key(60, P, yaw + 18, **seat, chest_r=(8, 10, 0), neck_r=(20, -14, 3), head_r=(24, -18, 5))
        self.then(k.done())
        self.hits.sort()


class Recall(Reader):
    """Shuts it, puts it away, and works."""

    def story(self):
        P, yaw = (SPOT["b"][0] / S, SPOT["b"][1] / S), -12
        k, b = Poses(), self.book
        stand_ = dict(hips=(0, 0.905, 0), **FEET)
        read, up_ = {**stand_, **gaze(0, -30, 0, 8)}, {**stand_, **gaze(0, 34, 0, -4)}
        k.key(0.0, P, yaw, **read).key(0.62, P, yaw, **read).key(1.45, P, yaw, **up_).key(2.05, P, yaw, **up_)
        b.key(0.0, P, yaw, LOW, turned(62), 1.0).key(1.8, P, yaw, LOW, turned(62), 1.0)
        for t, hard in ((B_SHUT, 1.0),):
            k.key(t - 0.30, P, yaw, hips=(0, 0.915, -0.02), **FEET, **gaze(0, 6, 0, -10))
            k.key(t + 0.02, P, yaw, hips=(0, 0.83, 0.0), hips_r=(0, 6, 0), **FEET, **gaze(0, -34, 0, 16)).key(t + 0.32, P, yaw, hips=(0, 0.895, 0), **FEET, **gaze(0, -22, 0, 8))
            b.key(t - 0.24, P, yaw, (0, 1.10, 0.44), turned(66), 1.10).key(t, P, yaw, (0, 1.06, 0.38), turned(60), 0.0).key(t + 0.10, P, yaw, (0, 1.05, 0.38), turned(60), 0.045).key(t + 0.20, P, yaw, (0, 1.06, 0.38), turned(60), 0.0)
        # the other one's sun is back: a look across, and the hands begin to do the same
        k.key(3.30, P, yaw, **stand_, **gaze(0, 14, 0, 0)).key(3.72, P, yaw, hips=(0.02, 0.90, 0), **FEET, **gaze(-54, 14, 8, -2)).key(PEEK, P, yaw, **stand_, **gaze(-30, -14, 4, 6))
        b.key(PEEK - 0.05, P, yaw, (0, 1.06, 0.38), turned(60), 0.0).key(PEEK + 0.40, P, yaw, (0, 1.08, 0.38), turned(60), 0.30).key(NO - 0.10, P, yaw, (0, 1.08, 0.38), turned(60), 0.27)
        k.key(PEEK + 0.36, P, yaw, hips=(0, 0.885, 0), **FEET, **gaze(0, -36, 0, 18))
        # no. Shut, and down with it
        b.key(NO, P, yaw, (0, 1.05, 0.38), turned(60), 0.0).key(NO + 0.25, P, yaw, (0, 1.05, 0.38), turned(60), 0.0)
        k.key(NO + 0.03, P, yaw, hips=(0, 0.865, 0), **FEET, **gaze(16, 4, 0, 12)).key(NO + 0.24, P, yaw, hips=(0, 0.89, 0), **FEET, **gaze(-14, 6, 0, 6))
        crouch = dict(hips=(0, 0.42, -0.12), hips_r=(0, 40, 0), lf=(0.15, 0.082, 0.10), rf=(-0.15, 0.12, -0.16), rfr=(-8, 34, 0), lk=(0.45, 0.4, 1), rk=(-0.30, 0.1, 1))
        lay = (-0.24, 0.055, 0.34)
        side = np.stack([[0, 1, 0], [0.35, 0, -0.94], [-0.94, 0, -0.35]], 1)
        side = np.stack([side[:, 0], unit(np.cross(side[:, 2], side[:, 0])), side[:, 2]], 1)
        b.key(DOWN_ - 0.42, P, yaw, (-0.10, 0.72, 0.44), turned(60), 0.0).key(DOWN_ - 0.22, P, yaw, (-0.18, 0.40, 0.42), rot(0, 0, 10) @ side, 0.0, 0.0, 1.0)
        # let go: it drops the last stretch, lands on an edge, slaps flat
        for i in range(1, 4):
            f = i / 3
            b.key(DOWN_ - 0.22 + 0.19 * f, P, yaw, (-0.18 - 0.05 * f, 0.40 - 0.28 * (0.45 * f + 0.55 * f * f), 0.42 - 0.06 * f), rot(0, 0, 10 + 4 * f) @ side, 0.0, 0.0, 1.0 - f)
        b.key(DOWN_ + 0.06, P, yaw, lay, side, 0.0, 0.0, 0.0)
        self.hits += [(DOWN_ - 0.01, *self.place(P, yaw, (-0.30, 0.02, 0.36)), 0.7), (DOWN_ + 0.06, *self.place(P, yaw, (-0.12, 0.02, 0.34)), 0.5)]
        b.key(60, P, yaw, lay, side, 0.0, 0.0, 0.0)
        k.key(DOWN_ - 0.40, P, yaw, hips=(0, 0.66, -0.08), hips_r=(0, 26, 0), **FEET, chest_r=(-8, 24, 0), neck_r=(-6, 4, 0), head_r=(-8, 4, 0), lh=(0.10, 0.80, 0.42))
        k.key(DOWN_, P, yaw, **crouch, chest_r=(-16, 26, -6), neck_r=(-8, -4, 0), head_r=(-12, 0, 0), lh=(0.20, 0.44, 0.30), ly=(-0.2, -0.3, 0.9), lz=(0.2, 0.9, 0.2), rh=(-0.40, 0.20, 0.28), ry=(-0.1, -0.2, 0.95), rz=(0, 1, 0.1))
        k.key(DOWN_ + 0.24, P, yaw, **crouch, chest_r=(-16, 24, -6), neck_r=(-8, -4, 0), head_r=(-12, 0, 0), lh=(0.20, 0.45, 0.30), ly=(-0.2, -0.3, 0.9), lz=(0.2, 0.9, 0.2), rh=(-0.40, 0.22, 0.28), ry=(-0.1, -0.2, 0.95), rz=(0, 1, 0.1))
        # up, eyes shut, the hands at the temples: what was on that page?
        think = dict(lh=(0.185, 1.52, 0.14), rh=(-0.185, 1.52, 0.14), ly=(-0.35, 0.85, 0.1), ry=(0.35, 0.85, 0.1), lz=(0.9, 0.2, 0.2), rz=(-0.9, 0.2, 0.2), le=(0.8, -0.35, 0.35), re=(-0.8, -0.35, 0.35))
        k.key(6.55, P, yaw, hips=(0, 0.90, 0), **FEET, **gaze(0, -16, 0, 6), **think).key(7.15, P, yaw, hips=(0, 0.88, 0), **FEET, **gaze(5, -26, 5, 12), **think)
        k.key(SPARK, P, yaw, hips=(0, 0.89, 0), **FEET, **gaze(-3, -20, -4, 8), **think)
        # a spark. The hands find it, carry it up
        cup = dict(lh=(0.10, 1.40, 0.44), rh=(-0.10, 1.40, 0.44), ly=(-0.15, 0.7, 0.6), ry=(0.15, 0.7, 0.6), lz=(0.75, -0.3, 0.3), rz=(-0.75, -0.3, 0.3), le=(0.7, -0.7, 0.1), re=(-0.7, -0.7, 0.1))
        k.key(SPARK + 0.42, P, yaw, hips=(0, 0.905, 0), **FEET, **gaze(0, -4, 0, 2), **cup).key(SPARK + 0.80, P, yaw, hips=(0, 0.86, 0), **FEET, **gaze(0, 6, 0, 6), **{**cup, "lh": (0.10, 1.34, 0.40), "rh": (-0.10, 1.34, 0.40)})
        lift = lambda x, y, z=0.22: {**UP, "lh": (x, y, z), "rh": (-x, y, z), "ly": (0.12, 0.8, 0.35), "ry": (-0.12, 0.8, 0.35), "lz": (0.15, -0.5, -0.8), "rz": (-0.15, -0.5, -0.8)}
        k.key(TRY1 - 0.12, P, yaw, hips=(0, 0.93, 0.02), **FEET, **gaze(0, 40, 0, -12), **lift(0.24, 1.82)).key(9.25, P, yaw, hips=(0.03, 0.915, 0.01), hips_r=(0, 0, 3), **FEET, **gaze(8, 38, 6, -11), **lift(0.30, 1.78))
        k.key(9.65, P, yaw, hips=(-0.03, 0.905, 0.01), hips_r=(0, 0, -4), **FEET, **gaze(-8, 40, -6, -13), **lift(0.20, 1.84))
        # it does not hold: it comes down all round
        cover = dict(lh=(0.10, 1.40, 0.18), rh=(-0.10, 1.43, 0.18), ly=(-0.8, 0.35, -0.2), ry=(0.8, 0.35, -0.2), lz=(0.1, 0.8, 0.5), rz=(-0.1, 0.8, 0.5), le=(0.95, 0.1, 0.25), re=(-0.95, 0.1, 0.25))
        k.key(FALL + 0.05, P, yaw, hips=(0, 0.91, 0), **FEET, **gaze(0, 38, 0, -10), **lift(0.30, 1.74))
        k.key(FALL + 0.36, P, yaw, hips=(0, 0.66, -0.12), hips_r=(0, 30, 0), lf=(0.17, 0.082, 0.10), rf=(-0.17, 0.082, -0.06), chest_r=(6, 30, 4), neck_r=(0, 16, 0), head_r=(0, 18, 0), lk=(0.3, 0.1, 1), rk=(-0.3, 0.1, 1), **cover)
        k.key(FALL + 0.80, P, yaw, hips=(0, 0.68, -0.12), hips_r=(0, 30, 0), lf=(0.17, 0.082, 0.10), rf=(-0.17, 0.082, -0.06), chest_r=(-4, 28, -3), neck_r=(0, 14, 0), head_r=(0, 16, 0), lk=(0.3, 0.1, 1), rk=(-0.3, 0.1, 1), **cover)
        # hands on the knees, out of breath; and a look at the shut book
        bent = dict(hips=(0, 0.80, -0.16), hips_r=(0, 40, 0), lf=(0.17, 0.082, 0.08), rf=(-0.17, 0.082, -0.04), lh=(0.19, 0.56, 0.20), rh=(-0.19, 0.56, 0.18), ly=(0.1, -0.7, 0.6), ry=(-0.1, -0.7, 0.6), lz=(0.2, 0.7, 0.7), rz=(-0.2, 0.7, 0.7), le=(1, 0.15, 0.0), re=(-1, 0.15, 0.0))
        k.key(11.04, P, yaw, hips=(0, 0.75, -0.14), hips_r=(0, 34, 0), lf=(0.17, 0.082, 0.08), rf=(-0.17, 0.082, -0.04), chest_r=(-2, 24, 0), neck_r=(0, 8, 0), head_r=(0, 10, 0),
              lh=(0.27, 0.98, 0.42), rh=(-0.27, 0.98, 0.42), ly=(-0.2, -0.1, 0.9), ry=(0.2, -0.1, 0.9), lz=(0.4, 0.9, 0.1), rz=(-0.4, 0.9, 0.1), le=(1, -0.3, -0.3), re=(-1, -0.3, -0.3))
        k.key(11.38, P, yaw, **bent, chest_r=(0, 24, 0), neck_r=(0, 6, 0), head_r=(0, 8, 0)).key(11.72, P, yaw, **bent, chest_r=(0, 19, 0), neck_r=(-16, 2, 0), head_r=(-20, 4, 0))
        # again, from the ground up
        wide = dict(lf=(0.24, 0.082, 0.08), rf=(-0.24, 0.082, -0.06), lfr=(18, 0, 0), rfr=(-18, 0, 0), lk=(0.45, 0.1, 1), rk=(-0.45, 0.1, 1))
        k.key(12.10, P, yaw, hips=(0, 0.62, -0.14), hips_r=(0, 34, 0), **wide, chest_r=(0, 22, 0), neck_r=(0, -26, 0), head_r=(0, -24, 0), lh=(0.30, 0.52, 0.26), rh=(-0.30, 0.52, 0.26), ly=(-0.2, -0.3, 0.9), ry=(0.2, -0.3, 0.9), lz=(0.3, -0.8, 0), rz=(-0.3, -0.8, 0))
        k.key(TRY2, P, yaw, hips=(0, 0.89, 0.02), hips_r=(0, -4, 0), **wide, **gaze(0, 42, 0, -14), **lift(0.30, 1.78))
        k.key(13.20, P, yaw, hips=(0.02, 0.875, 0.02), hips_r=(0, -4, 3), **wide, **gaze(6, 42, 4, -14), **lift(0.34, 1.76)).key(HALF - 0.15, P, yaw, hips=(-0.02, 0.86, 0.02), hips_r=(0, -4, -3), **wide, **gaze(-6, 42, -4, -13), **lift(0.30, 1.75))
        # half of it, and it is heavy
        k.key(14.55, P, yaw, hips=(0.02, 0.74, -0.02), hips_r=(0, 6, 4), **wide, **gaze(6, 34, 8, 0), **lift(0.28, 1.50, 0.26))
        knee = dict(lf=(0.20, 0.082, 0.26), rf=(-0.16, 0.115, -0.46), rfr=(-6, 52, 0), lk=(0.35, 0.2, 1), rk=(-0.2, -0.2, 1))
        k.key(KNEEL + 0.12, P, yaw, hips=(0, 0.49, -0.08), hips_r=(0, 8, 0), **knee, **gaze(0, 30, -8, 4), **lift(0.27, 1.20, 0.26)).key(15.55, P, yaw, hips=(0, 0.475, -0.08), hips_r=(0, 10, 0), **knee, **gaze(0, 24, 8, 8), **lift(0.29, 1.15, 0.27))
        k.key(PUSH - 0.18, P, yaw, hips=(0, 0.465, -0.08), hips_r=(0, 12, 0), **knee, **gaze(0, 14, 0, 14), **lift(0.27, 1.10, 0.28))
        # up with it: the whole sun, all at once
        k.key(PUSH + 0.45, P, yaw, hips=(0, 0.74, 0.02), hips_r=(0, 4, 0), lf=(0.20, 0.082, 0.26), rf=(-0.18, 0.12, -0.16), rfr=(-10, 30, 0), **gaze(0, 38, 0, -6), **lift(0.27, 1.52, 0.26))
        k.key(WHOLE - 0.10, P, yaw, hips=(0, 0.915, 0.06), hips_r=(0, -4, 0), lf=(0.18, 0.082, 0.16), rf=(-0.18, 0.082, -0.02), **gaze(0, 44, 0, -14), **lift(0.22, 1.84))
        burst = {**lift(0.56, 1.72, 0.12), "ly": (0.6, 0.7, 0.1), "ry": (-0.6, 0.7, 0.1), "lz": (0.3, -0.2, -0.9), "rz": (-0.3, -0.2, -0.9)}
        toes = dict(lf=(0.18, 0.15, 0.14), rf=(-0.18, 0.15, 0.0), lfr=(10, 46, 0), rfr=(-10, 46, 0))
        k.key(WHOLE + 0.20, P, yaw, hips=(0, 0.985, 0.06), hips_r=(0, -8, 0), **toes, **gaze(0, 46, 0, -18), **burst)
        flat = dict(lf=(0.18, 0.082, 0.14), rf=(-0.18, 0.082, 0.0))
        k.key(WHOLE + 0.62, P, yaw, hips=(0, 0.87, 0.04), hips_r=(0, -6, 0), **flat, **gaze(6, 44, 6, -16), **burst).key(WHOLE + 1.6, P, yaw, hips=(0, 0.90, 0.04), hips_r=(0, -6, 0), **flat, **gaze(-6, 44, -5, -15), **burst)
        # the hands come down; the sun stays
        proud = dict(lh=(0.235, 0.985, 0.02), rh=(-0.235, 0.985, 0.02), ly=(-0.55, -0.35, 0.5), ry=(0.55, -0.35, 0.5), lz=(0.5, 0.2, 0.8), rz=(-0.5, 0.2, 0.8), le=(0.9, 0.1, -0.45), re=(-0.9, 0.1, -0.45))
        k.key(WHOLE + 2.7, P, yaw, hips=(0.01, 0.905, 0.04), **flat, **gaze(0, 36, 0, -8), lh=(0.42, 1.20, 0.22), rh=(-0.42, 1.20, 0.22), ly=(0.4, 0.2, 0.8), ry=(-0.4, 0.2, 0.8), lz=(0.1, -1, 0.1), rz=(-0.1, -1, 0.1))
        k.key(WHOLE + 3.7, P, yaw, hips=(0.02, 0.905, 0.03), hips_r=(0, -3, 2), **flat, **gaze(-6, 30, 5, -8), **proud).key(60, P, yaw, hips=(0.02, 0.905, 0.03), hips_r=(0, -3, 2), **flat, **gaze(-6, 30, 5, -8), **proud)
        self.then(k.done())

    def raw(self, t):
        q = super().raw(t)
        # the weight of it: the arms shake while the half sun hangs on them
        w = smooth((t - HALF + 0.3) / 0.5) * (1 - smooth((t - PUSH - 0.2) / 0.4))
        if w > 0:
            for s, ph in (("l", 0.0), ("r", 1.3)):
                q[s + "h"] = np.asarray(q[s + "h"], float) + w * 0.010 * np.array([math.sin(41 * t + ph), math.sin(53 * t + ph * 2), math.sin(47 * t)])
        return q


def acted(kind, times):
    from clear import clear
    from scarf import scarf
    import moon
    moon.S, moon.FLOOR = S, FLOOR
    who = Again() if kind == "a" else Recall()
    P, O = moon.calm(who, times)
    # the book stays out of them, and they out of themselves
    at, two, wrist = [], [], np.array([stand(p)["l_hand"][:3, 3] for p in P])
    for t, o in zip(times, O):
        m, R, open_, l, r = who.book.at(float(t))
        a = leafs(open_)
        X, Y, N = R.T
        at.append([m + (e * math.cos(a) * X + math.sin(a) * N) * BW * x + Y * BH * y + [0, FLOOR / S, 0] - o / S for e in (-1, 1) for x in (0.15, 0.55, 0.95) for y in (-0.45, 0.0, 0.45)])
        two.append([smooth(l), smooth(r)])
    two = np.array(two)
    P = clear(P, [("l", np.array(at), np.full(18, TH + 0.012), two[:, 0] > 0.5, wrist, 0.075)], two.min(1), None, "the one who " + ("reads it again" if kind == "a" else "recalls"), int(LOOP * FPS), floor=(FLOOR - O[:, 1]) / S)
    B = [stand(p) for p in P]
    # everyone breathes, and so the end is never a photograph
    print(kind, "hits", who.hits, flush=True)
    gust = lambda t, a: math.exp(-((t - a) / 0.35) ** 2)
    if kind == "a":
        breeze = lambda t: np.array([-0.5, 0.10, 0.5]) * (0.8 + 0.3 * math.sin(t)) + np.array([-3.2, 1.0, -0.6]) * gust(t, WHOLE + 0.25) + sum(np.array([0.0, 1.6, 0.8]) * gust(t, s + 0.12) for s in A_SHUT)
    else:
        breeze = lambda t: np.array([0.5, 0.15, 0.5]) + np.array([1.4, 0.9, 0.2]) * float(smooth((t - TRY2) / 1.0) * (1 - 0.55 * smooth((t - WHOLE - 1) / 2))) + np.array([2.6, 1.6, -0.5]) * gust(t, WHOLE + 0.2) + np.array([0, 1.6, 0.8]) * gust(t, B_SHUT + 0.12)
    cloth = scarf(list(zip(B, O)), S, FLOOR, 1 / FPS, LOOP, breeze, seed=5 + (kind == "a"))
    M, much = moon.play(P, O, times, B, "book-" + NAME[kind], dressed, S)
    # the hands were laid on the book; where an arm is too short or late, the book comes to the hands
    book, gap, want, off, hold = [], [], [], [], []
    for i, t in enumerate(times):
        m, R, o, l, r = who.book.at(float(t))
        at = {s: B[i][s + "_hand"][:3, 3] + O[i] / S - [0, FLOOR / S, 0] - grip(m, R, o, e)[0] for s, e in (("l", -1), ("r", 1))}
        w = np.array([smooth(l), smooth(r)])
        want.append((m, R, o, at, w)), off.append((at["l"] * w[0] + at["r"] * w[1]) / max(w.sum(), 1e-6)), hold.append(min(1, w.max()))
    off = np.array(off) * np.array(hold)[:, None]
    for i, t in enumerate(times):
        m, R, o, at, w = want[i]
        m = m + off[i]
        F = np.concatenate([R * S, (m * S + [0, FLOOR, 0])[:, None]], 1)
        book.append(np.concatenate([F.ravel(), [o]]))
        gap += [(round(float(np.linalg.norm(at[s] - off[i])) * 1000), round(float(t), 2), s) for s, x in zip("lr", w) if x > 0.98]
    print(kind, "book moved to the hands by at most, mm (life size)", round(float(np.linalg.norm(off, axis=1).max()) * 1000), "hands off it by over 25:", len([g for g in gap if g[0] > 25]), sorted(gap)[::-1][:6], flush=True)
    return M, much, cloth, np.array(book, np.float32), who.hits


def film():
    from concurrent.futures import ProcessPoolExecutor
    times = np.arange(int((END + LOOP) * FPS) + 3) / FPS
    with ProcessPoolExecutor(2) as pool:
        (am, aw, ac, ab, ah), (bm, bw, bc, bb, bh) = pool.map(acted, ("a", "b"), (times, times))
    write("book-film", again=am, recall=bm, soft_again=aw, soft_recall=bw, cloth_a=ac, cloth_b=bc, book_a=ab, book_b=bb, end=np.array([END, LOOP]), hits=np.array(sorted(ah + bh)),
          a_open=np.array(A_OPEN), a_shut=np.array(A_SHUT), beats=np.array([B_SHUT, PEEK, NO, DOWN_, SPARK, TRY1, FALL, TRY2, HALF, KNEEL, PUSH, WHOLE, DROP]),
          suns=np.stack([SUN["a"], SUN["b"]]), mids=np.load(os.path.join(OUT, "book-mids.npy")), size=np.array([BW, BH, TH, S, FLOOR]))


if __name__ == "__main__":
    what = sys.argv[1:] or ["ground", "tome", "sun", "film", "bodies"]
    if "ground" in what:
        ground()
    if "tome" in what:
        tome()
    if "sun" in what:
        sun()
    if "film" in what:
        film()
    if "bodies" in what:
        bare("book-again", bind(), S, seed=6)
        bare("book-recall", bind(), S, seed=3)
