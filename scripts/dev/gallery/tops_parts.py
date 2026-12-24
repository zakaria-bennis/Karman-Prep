"""The spacing sculpture, carved (founder, 2026-12-24: the works should be "artistic or sculptural, or even primitive
mechanical in nature", with "some taste and personality"). How it moves is tops.py. `fixed` stays on the wall and is
lit with the hall; `moving` are the parts that turn, each about its own origin.

Everything is seen from the front: x to the right, z up, y away from the eye.
"""
import math

import numpy as np
import tops
from kit import Shape

X, TIP = -1.35, 1.235                 # the sculpture's middle, and the height of the tops' tips
AXIS_Y = -0.27                       # how far off the wall the tops stand
HAND_Y = AXIS_Y - tops.NECK          # the arms swing just in front of the tops' necks
WHEEL_Y = HAND_Y + 0.045
BRONZE = (0.34, 0.27, 0.22)
WALNUT = (1.25, 1.1, 1.0)
HONEY = (0.72, 0.56, 0.4)


def noise(rng, n, scale):
    """A smooth closed line of small irregularities, as a hand leaves them."""
    k = np.arange(1, 9)
    a, b = rng.normal(0, 1, (2, 8)) / k
    t = np.linspace(0, 2 * math.pi, n, endpoint=False)[:, None]
    v = (a * np.cos(k * t) + b * np.sin(k * t)).sum(1)
    return v / np.abs(v).max() * scale


def loft(s, rings, mat, closed=True, caps=True, wax=None, **kw):
    """A skin over rings of points, each ring wound the same way. `wax`: how dark each point is rubbed, 1 for not."""
    n = len(rings[0])
    verts = [p for r in rings for p in r]
    faces = []
    for j in range(len(rings) - 1):
        for i in range(n if closed else n - 1):
            k = (i + 1) % n
            faces.append([j * n + i, j * n + k, (j + 1) * n + k, (j + 1) * n + i])
    if caps:
        faces.append(list(range(n))[::-1])
        faces.append([(len(rings) - 1) * n + i for i in range(n)])
    v = np.asarray(verts, float)
    # outward: a skin that is inside out has a negative volume
    vol = 0.0
    for f in faces:
        for a, b in zip(f[1:-1], f[2:]):
            vol += np.dot(v[f[0]], np.cross(v[a], v[b]))
    if vol < 0:
        faces = [f[::-1] for f in faces]
    kw.setdefault("smooth", True)
    first = len(s.f)
    s.add(v, faces, mat, **kw)
    if wax is not None:
        w = np.concatenate(wax)
        for k, f in enumerate(faces, first):
            s.paint[k] = [tuple(np.array(s.paint[k]) * w[i]) for i in f]


def limb(s, line, wide, deep, mat, rng, sides=14, wobble=0.0006, **kw):
    """A carved limb along `line`: wide across the eye's view, deep toward it, the ends rounded over."""
    p = np.asarray(line, float)
    d = np.gradient(p, axis=0)
    d /= np.linalg.norm(d, axis=1)[:, None]
    side = np.cross(d, [0, 1.0, 0])
    side /= np.linalg.norm(side, axis=1)[:, None]
    front = np.cross(d, side)
    n = len(p)
    t = np.linspace(0, 1, n)
    round_over = np.sqrt(np.clip(1 - np.clip(1 - np.minimum(t, 1 - t) * n / 3.0, 0, 1) ** 2, 0.02, 1))
    a = np.linspace(0, 2 * math.pi, sides, endpoint=False)
    rings = []
    for i in range(n):
        w, h = wide[i] * round_over[i], deep[i] * round_over[i]
        # a soft square, as a knife leaves it, not a pipe
        c, q = np.cos(a), np.sin(a)
        c, q = np.sign(c) * np.abs(c) ** 0.8, np.sign(q) * np.abs(q) ** 0.8
        off = rng.normal(0, wobble, sides)
        rings.append(p[i] + ((w + off) * c)[:, None] * side[i] + ((h + off) * q)[:, None] * front[i])
    loft(s, rings, mat, **kw)


# ---------------------------------------------------------------- what stays on the wall

def slab(s, rng):
    """A thick walnut board that kept the edge it grew with."""
    n, long = 72, 0.93
    # closer together toward the ends, where it turns the corner
    t = np.sin(np.linspace(-1, 1, n) * math.pi / 2)
    grow = noise(rng, n * 2, 0.016)[:n] + noise(rng, n * 2, 0.006)[:n]
    front = -(0.5 + 0.035 * np.cos(t * 1.5) + grow)
    ends = 0.6 + 0.4 * np.sqrt(np.clip(1 - np.clip((np.abs(t) - 0.88) / 0.12, 0, 1) ** 2, 0, 1))
    top, thick = TIP - 0.05, 0.075
    prof = [(1.0, 0.0), (1.0, 0.0), (0.985, -0.006), (0.99, -0.02), (1.006, -0.036), (0.985, -0.056), (0.93, -0.07),
            (0.8, -0.075)]
    rings = []
    for i in range(n):
        x, f = X + t[i] * long, front[i] * ends[i]
        bump = 1 + 0.004 * math.sin(i * 1.7)
        ring = [(x, 0.0, top), (x, f * 0.5, top)]
        ring += [(x, f * u * bump, top + z * (0.9 + 0.12 * math.sin(i * 0.37 + z * 40))) for u, z in prof]
        ring += [(x, f * 0.4, top - thick), (x, 0.0, top - thick)]
        rings.append(np.array(ring))
    loft(s, rings, "walnut", grain="x", tint=WALNUT)


def bowl(s, x):
    """A shallow bronze dish, spun thin, on a foot: its floor rises as tops.py says."""
    wide = 0.272
    r = np.linspace(0.0006, wide, 15)
    inside = [(a, tops.DISH * a * a) for a in r]
    lip = tops.DISH * wide * wide
    edge = [(wide + 0.004, lip + 0.003), (wide + 0.009, lip + 0.001), (wide + 0.009, lip - 0.004)]
    under = [(a, tops.DISH * a * a - 0.009) for a in np.linspace(wide, 0.085, 9)]
    foot = [(0.075, -0.018), (0.07, -0.032), (0.078, -0.044), (0.09, -0.0485), (0.09, -0.052)]
    line = inside + edge + under + foot
    s.lathe([(a, h + 1) for a, h in line[::-1]], (x, AXIS_Y, TIP - 1), "z", "brass", turns=56, tint=BRONZE)


def pin(s, x, z, r, to):
    """A forged pin out of the wall, with a collar where it enters and a rounded, hammered head."""
    long = -to
    line = [(0.0004, 0.0), (r * 2.5, -0.0005), (r * 2.6, -0.008), (r * 2.1, -0.014), (r * 1.15, -0.018), (r, -0.03),
            (r, -long + 0.012), (r * 1.75, -long + 0.0115), (r * 1.95, -long + 0.004), (r * 1.7, -long - 0.004),
            (r * 0.95, -long - 0.0095), (0.0004, -long - 0.0115)]
    s.lathe(line, (x, 0, z), "y", "brass", turns=20, tint=BRONZE)


def fixed(w):
    rng = np.random.default_rng(5)
    slab(w.flat, rng)
    for x in (-tops.SHOULDER_X, tops.SHOULDER_X):
        bowl(w.round, X + x)
        pin(w.round, X + x, TIP + tops.SHOULDER_Z, 0.0125, HAND_Y - 0.026)
    pin(w.round, X, TIP + tops.WHEEL_Z, 0.017, WHEEL_Y - 0.036)
    low = TIP - 0.05 - 0.075 - 0.095
    w.word("All at once", -tops.SHOULDER_X, -0.004, low, size=0.08)
    w.word("Spaced out", tops.SHOULDER_X, -0.004, low, size=0.08)


# ---------------------------------------------------------------- what turns

def wheel(pegs):
    """A walnut disc cut like a sun, its pegs in front for the left arm and behind for the right one."""
    s = Shape("spacing-wheel")
    n = 216
    t = np.linspace(0, 2 * math.pi, n, endpoint=False)
    rays = np.abs(np.sin(6 * t)) ** 0.55
    small = np.abs(np.sin(18 * t)) ** 0.6
    def face(r):
        y = np.full(n, 0.024)
        if r < 0.052:
            return y + 0.007
        if 0.06 < r < 0.152:
            k = math.sin(math.pi * (r - 0.06) / 0.092) ** 0.6
            return y - 0.021 * k * rays
        if 0.186 < r < 0.243:
            k = math.sin(math.pi * (r - 0.186) / 0.057) ** 0.5
            return y - 0.015 * k * small
        return y + (0.004 if 0.152 <= r <= 0.186 else 0.0055 if r < 0.281 else 0.002)
    rs = [0.018, 0.048, 0.0525, 0.056, 0.061, 0.07, 0.085, 0.105, 0.125, 0.142, 0.1515, 0.1545, 0.17, 0.184, 0.1875,
          0.194, 0.206, 0.22, 0.234, 0.2425, 0.246, 0.262, 0.278, 0.2835]
    rough = noise(np.random.default_rng(3), n, 0.0016)
    ring = lambda r, y: np.stack([r * np.cos(t), y, r * np.sin(t)], 1)
    rings = [ring(r + (rough if r > 0.27 else 0), -face(r)) for r in rs]
    rings += [ring(0.2865 + rough, np.full(n, -0.012)), ring(0.2865 + rough, np.full(n, 0.012)),
              ring(0.281 + rough, np.full(n, 0.018)), ring(0.018, np.full(n, 0.018))]
    # dark wax stays where the chisel went, and hands have rubbed the high places
    full = {True: 0.021, False: 0.015}
    wax = []
    for r in rs:
        low = np.clip((face(r).max() - face(r)) / full[r < 0.16], 0, 1)
        lip = 0.62 if r in (0.0525, 0.056, 0.1515, 0.1545, 0.184, 0.1875, 0.2425, 0.246) else 1.0
        wax.append((1.16 - 0.86 * low**0.8) * lip)
    wax += [np.full(n, 1.0)] * 4
    loft(s, rings, "walnut", caps=False, grain="x", tint=(1.5, 1.2, 0.98), wax=wax)
    head = lambda r, long, side: [(r * 0.9, 0.0), (r * 0.9, side * long * 0.82), (r * 1.3, side * long * 0.86),
                                  (r * 1.35, side * long * 0.95), (r * 0.7, side * long), (0.0003, side * long * 1.01)]
    for a in pegs["left"]:
        r = tops.RING["left"]
        s.lathe(head(0.0088, 0.04, -1), (-r * math.cos(a), -0.026, -r * math.sin(a)), "y", "brass", turns=16)
    for a in pegs["right"]:
        r = tops.RING["right"]
        s.lathe(head(0.0088, 0.06, 1), (r * math.cos(a), 0.016, r * math.sin(a)), "y", "brass", turns=16)
    # the drum behind, wound with the stone's cord
    s.lathe([(0.03, 0.017), (0.056, 0.018), (0.056, 0.024), (tops.HUB - 0.004, 0.026), (tops.HUB - 0.004, 0.066),
             (0.056, 0.068), (0.056, 0.074), (0.02, 0.075)], (0, 0, 0), "y", "walnut", turns=28, tint=WALNUT)
    a = np.linspace(0, 5 * 2 * math.pi, 150)
    s.tube(np.stack([tops.HUB * np.cos(a), 0.03 + a / a[-1] * 0.033, tops.HUB * np.sin(a)], 1), 0.0032, "wool", sides=6,
           tint=(0.42, 0.31, 0.19))
    return s


def arm(side):
    """A long carved arm: a tail for the pegs, a shoulder, and a slim wrist bound in bronze."""
    s = Shape(f"spacing-arm-{side}")
    rng = np.random.default_rng(11 if side == "left" else 12)
    inward = 1 if side == "left" else -1
    t = np.linspace(0, 1, 40)
    # it leans out from the shoulder and comes back over the hand, like a heron's neck
    bend = (0.05 * np.sin(t * math.pi) ** 1.2 - 0.034 * np.sin(t * math.pi * 2) * t) * -inward
    line = np.stack([bend, np.zeros(40), 0.012 - t * 0.632], 1)
    limb(s, line, 0.0235 - 0.0165 * t**0.55 + 0.0032 * np.exp(-((t - 0.95) / 0.045) ** 2), 0.017 - 0.009 * t, "oak", rng,
         grain="x", tint=HONEY)
    reach, t = tops.TAIL[side], np.linspace(0, 1, 24)
    drop = -tops.DROOP[side]
    # the tail clears its peg by half its own depth and the peg's
    clear = -0.0195 if side == "left" else 0.0195
    y = np.zeros(24) if side == "left" else 0.092 * np.clip((t - 0.1) / 0.42, 0, 1) ** 1.5
    ease = np.clip(t / 0.25, 0, 1)
    z = t * reach * math.sin(drop) + clear * ease * ease * (3 - 2 * ease) + 0.012 * np.sin(t * math.pi) * (1 if clear > 0 else -1)
    line = np.stack([inward * t * reach * math.cos(drop), y, z], 1)
    limb(s, line, 0.0215 - 0.0145 * t**0.6 + 0.0045 * np.exp(-((t - 0.95) / 0.05) ** 2), 0.0155 - 0.007 * t, "oak", rng,
         grain="z", tint=HONEY)
    s.lathe([(0.0135, -0.0215), (0.03, -0.0215), (0.0365, -0.017), (0.0385, -0.008), (0.0385, 0.008), (0.0365, 0.017),
             (0.03, 0.0215), (0.0135, 0.0215)][::-1], (0, 0, 0), "y", "oak", turns=30, tint=HONEY)
    s.lathe([(0.0405, 0.004), (0.0405, -0.004)], (0, 0, 0), "y", "brass", turns=30, tint=BRONZE)
    x = bend[-1]
    s.lathe([(0.0125, 1.022), (0.0142, 1.02), (0.0142, 0.994), (0.0125, 0.991), (0.006, 0.99)][::-1], (x, 0, -1.61), "z", "brass",
            turns=18, tint=BRONZE)
    return s, x


LONG = 0.178                          # they just reach the shoulder of a top that stands


def tassel():
    """Wool threads at the hand. They bend on the page, from the top down."""
    s = Shape("spacing-tassel")
    rng = np.random.default_rng(4)
    for k in range(26):
        a, r = k * 2.4, 0.0098 * math.sqrt((k + 0.5) / 26)
        t = np.linspace(0, 1, 12)
        out = 1 + 1.5 * t**1.3
        far = LONG * (1 + rng.normal(0, 0.05))
        curl = rng.normal(0, 0.003, 2)
        line = np.stack([r * math.cos(a) * out + curl[0] * t * t, r * math.sin(a) * out + curl[1] * t * t, -t * far], 1)
        g = 0.82 + 0.3 * rng.random()
        s.tube(line, 0.0026, "wool", sides=5, tint=(g, g, g))
    return s


def top():
    """A wide low top, turned from one block: brass at its tip and collar, a brass bead on its stem. Its skin is
    painted in pack.py: across, once round; up, from the tip to the bead."""
    s = Shape("spacing-top")
    n = 72
    SKIN, run = tops.SKIN, tops.skin_run()
    ang = np.arange(n) / n * 2 * math.pi
    # wood and brass each keep their own edge where they meet
    parts, start = [], 0
    for j in range(1, len(SKIN)):
        if j == len(SKIN) - 1 or SKIN[j][2] != SKIN[j + 1][2] or SKIN[j - 1][2] != SKIN[j][2]:
            if j > start:
                parts.append((start, j))
                start = j
    for lo, hi in parts:
        wood = SKIN[lo][2] and SKIN[hi][2]
        verts = [(r * math.cos(q), r * math.sin(q), h) for r, h, _ in SKIN[lo:hi + 1] for q in ang]
        faces = [[j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i]
                 for j in range(hi - lo) for i in range(n)]
        s.add(verts, faces, "plain" if wood else "brass", smooth=True)
        s.uv[-len(faces):] = [[(i / n, run[lo + j]), ((i + 1) / n, run[lo + j]), ((i + 1) / n, run[lo + j + 1]),
                               (i / n, run[lo + j + 1])] for j in range(hi - lo) for i in range(n)]
    return s


def stone():
    """A river pebble with a white ring of quartz, tied in cord."""
    s = Shape("spacing-stone")
    rng = np.random.default_rng(21)
    n, m = 64, 60
    verts, ink = [], []
    k = rng.normal(0, 1, (7, 3)) * 14
    ph = rng.uniform(0, 6.28, 7)
    fine = lambda p, f: sum(math.sin(np.dot(q, p) * f + h) for q, h in zip(k, ph)) / 7
    for j in range(m + 1):
        v = j / m * math.pi
        for i in range(n):
            a = i / n * 2 * math.pi
            d = np.array([math.sin(v) * math.cos(a), math.sin(v) * math.sin(a), math.cos(v)])
            # worn, never quite an egg: fuller low down, flatter behind
            q = np.sign(d) * np.abs(d) ** 0.94 * [0.078 * (1 - 0.13 * d[2]), 0.056 * (1 - 0.1 * d[2]), 0.098]
            q = q * (1 + 0.022 * fine(d, 0.11)) + [0.006 * d[2] ** 2, 0, 0]
            verts.append(q)
    verts = np.array(verts)
    faces = [[j * n + i, (j + 1) * n + i, (j + 1) * n + (i + 1) % n, j * n + (i + 1) % n] for j in range(m) for i in range(n)]
    s.add(verts, faces, "plain", smooth=True)
    for c in verts:
        grey = 0.115 + 0.03 * fine(c, 9) + 0.022 * fine(c, 31) + rng.normal(0, 0.006)
        band = c[2] - 0.026 - 0.42 * c[0] + 0.006 * fine(c, 6)
        white = max(0.0, 1 - abs(band) / 0.013) ** 0.5
        ink.append(np.array([1.0, 1.03, 1.1]) * grey * (1 - min(white, 1)) + np.array([0.62, 0.59, 0.53]) * min(white, 1))
    for f, q in enumerate(faces):
        s.paint[f] = [tuple(ink[i]) for i in q]
    from mathutils import Vector
    from mathutils.bvhtree import BVHTree
    tree = BVHTree.FromPolygons([tuple(p) for p in verts], faces)
    peak = 0.0
    for tilt in (0.25, 1.75):
        line = []
        for q in np.linspace(0, 2 * math.pi, 61):
            d = Vector((math.cos(q) * math.cos(tilt), math.cos(q) * math.sin(tilt), math.sin(q)))
            hit = tree.ray_cast(d * 0.5, -d)[0]
            line.append(np.array(hit) + np.array(d) * 0.002)
        peak = max(peak, max(p[2] for p in line))
        s.tube(line, 0.0034, "wool", sides=6, tint=(0.42, 0.31, 0.19))
    a = np.linspace(0, 1, 9)
    s.tube(np.stack([0.006 * np.sin(a * 6), 0 * a, peak - 0.002 + a * 0.03], 1), 0.0046, "wool", sides=6, tint=(0.42, 0.31, 0.19))
    return s, float(peak + 0.028), float(verts[:, 2].min())


def cord():
    """One meter of twisted cord, hung as long as it needs to be."""
    s = Shape("spacing-cord")
    t = np.linspace(0, 1, 60)
    for k in range(2):
        a = t * 60 * 1.7 + k * math.pi
        s.tube(np.stack([0.0014 * np.cos(a), 0.0014 * np.sin(a), -t], 1), 0.0022, "wool", sides=5, tint=(0.42, 0.31, 0.19))
    return s


def moving(track):
    """Every turning part, and where the page puts it."""
    pegs = {k: track[k + "_pegs"] for k in ("left", "right")}
    left, lx = arm("left")
    right, rx = arm("right")
    rock, tied, low = stone()
    parts = [wheel(pegs), left, right, tassel(), top(), rock, cord()]
    z = TIP + tops.WHEEL_Z
    floor = TIP - 0.05
    where = {
        "wheel": [X, WHEEL_Y, z],
        "arm-left": [X - tops.SHOULDER_X, HAND_Y, TIP + tops.SHOULDER_Z],
        "arm-right": [X + tops.SHOULDER_X, HAND_Y, TIP + tops.SHOULDER_Z],
        "wrist-left": [lx, 0, -0.618], "wrist-right": [rx, 0, -0.618],
        "top-left": [X - tops.SHOULDER_X, AXIS_Y, TIP], "top-right": [X + tops.SHOULDER_X, AXIS_Y, TIP],
        "stone": [X - tops.HUB, WHEEL_Y + 0.047, floor - low],
        "tied": tied, "hub": tops.HUB, "drum": z,
    }
    return parts, where
