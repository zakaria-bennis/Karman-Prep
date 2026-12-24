"""The recall sculpture, carved: two walnut trays of sand, a rake, a ball on a sliding rod, and a ginkgo leaf that
fans them both. How it moves is sand.py. `fixed` stays on the wall and is lit with the hall; `moving` gives the parts
that turn, each about its own origin, and `poses` where each is at every frame.

Everything is seen from the front: x to the right, z up, y away from the eye.
"""
import math

import numpy as np
import sand
from carve import BRONZE, HONEY, WALNUT, limb, loft, noise, pin
from kit import Shape

X = -1.35
RED, BLUE = (0.36, 0.05, 0.035), (0.02, 0.13, 0.2)
LEAF = (X, -0.37, 2.44)               # the pin the leaf hangs from
ARM = 0.058                           # how far over the sand the rake and the rod run
KEY = "retrieval"


def tray(side):
    """The place of a tray: its middle, right, up the slope, and off the sand."""
    c, s = math.cos(sand.TILT), math.sin(sand.TILT)
    m = np.eye(4)
    m[:3, 0], m[:3, 1], m[:3, 2] = (1, 0, 0), (0, c, s), (0, -s, c)
    m[:3, 3] = (X + side * sand.SIDE, *sand.MIDDLE)
    return m


def about(axis, a):
    c, s = math.cos(a), math.sin(a)
    m = np.eye(4)
    i, j = [(1, 2), (2, 0), (0, 1)][axis]
    m[i, i] = m[j, j] = c
    m[i, j], m[j, i] = -s, s
    return m


def move(x, y, z):
    m = np.eye(4)
    m[:3, 3] = x, y, z
    return m


# ---------------------------------------------------------------- what stays on the wall

def dish(s, rng):
    """A round walnut tray, turned by hand: a full lip, a dark cut under it, and a foot."""
    r = sand.TRAY
    line = [(r - 0.006, -0.03), (r - 0.001, -0.004), (r + 0.004, 0.011), (r + 0.012, 0.0195), (r + 0.026, 0.023), (r + 0.041, 0.0195),
            (r + 0.05, 0.01), (r + 0.053, -0.003), (r + 0.049, -0.016), (r + 0.04, -0.0235), (r + 0.033, -0.026),
            (r + 0.036, -0.032), (r + 0.03, -0.047), (r - 0.02, -0.066), (r - 0.12, -0.08), (0.12, -0.086), (0.11, -0.1),
            (0.0005, -0.1)]
    n = 128
    a = np.linspace(0, 2 * math.pi, n, endpoint=False)
    out = noise(rng, n, 0.0022)
    rings, wax = [], []
    for k, (q, h) in enumerate(line):
        w = q + (out if q > r + 0.02 else 0)
        rings.append(np.stack([w * np.cos(a), w * np.sin(a), np.full(n, h)], 1))
        wax.append(np.full(n, 0.5 if 8 <= k <= 11 else 1.1 if 3 <= k <= 5 else 0.9))
    loft(s, rings, "walnut", grain="x", tint=WALNUT, wax=wax, caps=False)


def hub(s):
    """The bronze post in the middle of a tray, with a stone's roundness where it meets the sand."""
    line = [(0.046, -0.012), (0.046, 0.003), (0.042, 0.012), (0.03, 0.0195), (0.0165, 0.024), (0.0125, 0.031), (0.0125, ARM + 0.018),
            (0.0175, ARM + 0.0185), (0.0195, ARM + 0.025), (0.017, ARM + 0.034), (0.009, ARM + 0.0395), (0.0003, ARM + 0.0405)]
    s.lathe([(a, h + 1) for a, h in line], (0, 0, -1), "z", "brass", turns=24, tint=BRONZE)


def bracket(s, x, rng):
    """A bowed oak limb out of the wall that carries a tray from below, like a branch."""
    t = np.linspace(0, 1, 26)
    y0, z0 = sand.MIDDLE
    end = np.array([y0, z0]) - 0.095 * np.array([-math.sin(sand.TILT), math.cos(sand.TILT)])
    y = -0.012 + (end[0] + 0.012) * t**0.9
    z = 1.2 + (end[1] - 1.2) * t**2.1
    limb(s, np.stack([np.full(26, x), y, z], 1), 0.034 - 0.012 * np.sin(math.pi * t), 0.03 - 0.008 * np.sin(math.pi * t), "oak", rng,
         grain="y", tint=HONEY)


def fixed(w):
    rng = np.random.default_rng(12)
    for side in (-1, 1):
        flat, small = Shape("t"), Shape("t")
        dish(flat, rng)
        hub(small)
        w.flat.put(flat, tray(side))
        w.round.put(small, tray(side))
        x = X + side * sand.SIDE
        bracket(w.round, x, rng)
        w.round.lathe([(0.062, 0.0), (0.066, -0.004), (0.064, -0.012), (0.05, -0.017), (0.0005, -0.018)], (x, 0, 1.2), "y", "walnut", turns=28, tint=WALNUT)
    pin(w.round, LEAF[0], LEAF[2], 0.013, LEAF[1] - 0.03)
    w.word("Read again", -sand.SIDE, -0.004, 1.0, size=0.08)
    w.word("Recalled", sand.SIDE, -0.004, 1.0, size=0.08)


# ---------------------------------------------------------------- what turns

def wrap(s, at, r, wide, ink, axis=0):
    """Wool wound round a rod that runs along u."""
    a = np.linspace(0, 2 * math.pi * max(3, round(wide / 0.0048)), 170)
    run = (a / a[-1] - 0.5) * wide
    s.tube(np.stack([at + run, r * np.cos(a), r * np.sin(a)], 1), 0.0029, "wool", sides=6, tint=ink)


def rake():
    """An oak arm with a comb of bronze teeth, and a short heavy tail that balances it."""
    s = Shape(KEY + "-rake")
    rng = np.random.default_rng(3)
    x = np.linspace(-0.13, 0.376, 44)
    t = (x + 0.13) / 0.506
    line = np.stack([x, 0 * x, ARM + 0.006 * np.sin(math.pi * t)], 1)
    wide = 0.0155 + 0.009 * np.exp(-((x) / 0.03) ** 2) + 0.012 * np.exp(-((x + 0.105) / 0.026) ** 2) - 0.004 * t
    limb(s, line, 0.0105 + 0.004 * np.exp(-((x + 0.105) / 0.026) ** 2) - 0.0015 * t, wide, "oak", rng, grain="x", tint=HONEY)
    for q in sand.TINES:
        # each tooth leans back a little, as a rake's do
        k = np.linspace(0, 1, 7)
        s.tube(np.stack([0 * k + q, 0.007 * np.sin(k * 2.2) - 0.004, ARM - 0.004 - k * (ARM - 0.0015)], 1), 0.0029, "brass", sides=8, tint=BRONZE)
    s.lathe([(0.0235, ARM - 0.0145), (0.0235, ARM + 0.0145), (0.0135, ARM + 0.016)], (0, 0, 0), "z", "brass", turns=24, tint=BRONZE)
    wrap(s, -0.062, 0.0158, 0.042, RED)
    return s


ROD = 0.43                            # from the ball to the bead at the rod's far end


def rod():
    """A bronze rod that slides through its hub: a ring for the ball at one end, a wooden bead at the other. Its origin is
    the ball's middle; the rod runs back from it."""
    s = Shape(KEY + "-rod")
    ring = sand.BALL + 0.007
    a = np.linspace(0, 2 * math.pi, 49)
    s.tube(np.stack([ring * np.cos(a), ring * np.sin(a), 0 * a], 1), 0.005, "brass", sides=10, tint=BRONZE)
    x = np.linspace(-ring, -ROD, 30)
    s.tube(np.stack([x, 0 * x, 0 * x], 1), 0.0058, "brass", sides=10, tint=BRONZE)
    bead = [(0.0055, -0.029), (0.015, -0.025), (0.0245, -0.013), (0.027, 0.0), (0.0245, 0.013), (0.015, 0.025), (0.0055, 0.029), (0.0003, 0.0295)]
    s.lathe([(r, h + 1) for r, h in bead], (-ROD - 1, 0, 0), "x", "oak", turns=24, tint=HONEY)
    wrap(s, -ring - 0.036, 0.0082, 0.042, BLUE)
    return s


def sleeve():
    """The collar on the hub that the rod slides through."""
    s = Shape(KEY + "-sleeve")
    s.lathe([(0.0135, 0.9845), (0.0215, 0.9855), (0.0225, 1.0), (0.0215, 1.0145), (0.0135, 1.0155)], (0, 0, -1), "z", "brass", turns=24, tint=BRONZE)
    s.lathe([(0.0066, 0.962), (0.0118, 0.963), (0.0118, 1.037), (0.0066, 1.038)], (-1, 0, 0), "x", "brass", turns=18, tint=BRONZE)
    return s


def ball():
    """Blue glaze over white clay, with two pale bands, so the eye can see it roll."""
    s = Shape(KEY + "-ball")
    n, m, r = 56, 40, sand.BALL
    verts, ink = [], []
    rng = np.random.default_rng(2)
    k, ph = rng.normal(0, 1, (6, 3)) * 5, rng.uniform(0, 6.28, 6)
    for j in range(m + 1):
        for i in range(n):
            q, a = j / m * math.pi, i / n * 2 * math.pi
            d = np.array([math.sin(q) * math.cos(a), math.sin(q) * math.sin(a), math.cos(q)])
            verts.append(d * r)
            cloud = sum(math.sin(np.dot(b, d) + h) for b, h in zip(k, ph)) / 6
            swirl = d[2] * 1.0 + 0.24 * math.sin(2.0 * a + 0.6) * math.sin(q) + 0.05 * cloud
            pale = max(math.exp(-((swirl - 0.34) / 0.1) ** 4), math.exp(-((swirl + 0.42) / 0.055) ** 4))
            deep = np.array([0.012, 0.075, 0.2]) * (1 + 0.45 * cloud)
            ink.append(deep * (1 - pale) + np.array([0.6, 0.62, 0.56]) * pale)
    faces = [[j * n + i, (j + 1) * n + i, (j + 1) * n + (i + 1) % n, j * n + (i + 1) % n] for j in range(m) for i in range(n)]
    s.add(verts, faces, "glaze", smooth=True)
    for f, q in enumerate(faces):
        s.paint[f] = [tuple(ink[i]) for i in q]
    return s


def leaf():
    """A ginkgo leaf of thin carved oak on a long bronze stalk. The tree outlives nearly everything else that grows."""
    s = Shape(KEY + "-leaf")
    rng = np.random.default_rng(9)
    # the stalk, from the pin to the leaf's heel
    t = np.linspace(0, 1, 22)
    long = 0.27
    s.tube(np.stack([0.006 * np.sin(math.pi * t), 0 * t, -t * long], 1), 0.0062, "brass", sides=10, tint=BRONZE)
    s.lathe([(0.0145, 0.988), (0.021, 0.989), (0.0225, 1.0), (0.021, 1.011), (0.0145, 1.012)], (0, -1, 0), "y", "brass", turns=22, tint=BRONZE)
    # the blade: fans out from the heel, two lobes and a cleft
    n, m = 190, 22
    a = np.linspace(-1, 1, n)
    b = np.abs(a)
    edge = 0.37 + 0.011 * np.cos(a * 8.0 + 0.4) + 0.006 * np.sin(a * 21) + noise(rng, 2 * n, 0.005)[:n] + noise(rng, 2 * n, 0.0035)[n:]
    # the sides come in to round corners, and the middle parts
    edge *= 1 - 0.075 * b**2 - 0.2 * np.clip((b - 0.86) / 0.14, 0, 1) ** 2.4
    edge -= 0.15 * np.exp(-np.abs((a - 0.03) / 0.034) ** 1.5) + 0.04 * np.exp(-((a - 0.03) / 0.16) ** 2)
    for at, deep in ((-0.52, 0.03), (0.4, 0.036), (0.71, 0.022)):
        edge -= deep * np.exp(-np.abs((a - at) / 0.016) ** 1.4)
    front, back, wax = [], [], []
    for j in range(m + 1):
        q = j / m
        # narrow at the heel, and curving out like a skirt
        ang = a * np.radians(21 + 39 * min(1, q * 1.15) ** 0.75)
        far = 0.012 + q * edge
        # it cups a little, and its rim waves
        cup = 0.05 * (q * b) ** 2 - 0.022 * q * q + 0.012 * q**3 * np.sin(a * 9 + 0.5)
        # ribs that part again and again on their way out
        ribs, most = 0 * a, 0
        for f, w, start in ((17, 1.0, 0.0), (35, 0.7, 0.3), (71, 0.4, 0.62)):
            on = np.clip((q - start) / 0.25, 0, 1) if start else 1
            ribs = ribs + w * on * np.abs(np.cos(a * f * math.pi / 2)) ** 0.6
            most += w * on
        ribs = ribs / most
        thick = 0.0045 * (1 - 0.6 * q) * (1 - 0.5 * np.clip((q - 0.94) / 0.06, 0, 1))
        x, z = far * np.sin(ang), -long + 0.004 - far * np.cos(ang)
        front.append(np.stack([x, cup - thick - 0.0019 * ribs * min(1, q * 5), z], 1))
        back.append(np.stack([x, cup + thick + 0.0012 * ribs * min(1, q * 5), z], 1))
        wax.append((0.55 + 0.62 * ribs) * (0.86 + 0.2 * q))
    rings = [np.concatenate([f, b[::-1]]) for f, b in zip(front, back)]
    # front and back meet along the rim
    mid = (front[-1] + back[-1]) / 2 + [0, 0, -0.0012]
    rings.append(np.concatenate([mid, mid[::-1]]))
    wax.append(wax[-1])
    loft(s, rings, "pale", caps=False, grain="z", tint=(0.93, 0.74, 0.46), wax=[np.concatenate([w, w[::-1]]) for w in wax])
    # bound to its stalk with cord
    b = np.linspace(0, 2 * math.pi * 7, 160)
    s.tube(np.stack([0.0105 * np.cos(b), 0.0095 * np.sin(b), -long - 0.004 + 0.036 * b / b[-1]], 1), 0.0028, "wool", sides=6, tint=(0.42, 0.31, 0.19))
    return s


def bed():
    """The sand itself: a flat round sheet that the page raises and lowers (sand.py's height pictures)."""
    s = Shape(KEY + "-sand")
    n, m = 132, 60
    verts = [(0, 0, 0)]
    for j in range(1, m + 1):
        for i in range(n):
            a = i / n * 2 * math.pi
            verts.append((sand.TRAY * j / m * math.cos(a), sand.TRAY * j / m * math.sin(a), 0))
    at = lambda j, i: 1 + (j - 1) * n + i % n
    faces = [[0, at(1, i), at(1, i + 1)] for i in range(n)]
    faces += [[at(j, i), at(j + 1, i), at(j + 1, i + 1), at(j, i + 1)] for j in range(1, m) for i in range(n)]
    s.add(verts, faces, "plain")
    return s


def moving():
    return [rake(), rod(), sleeve(), ball(), leaf(), bed()]


def poses(T):
    """Where each part is, frame by frame, as 4 by 4 matrices; one matrix alone is a part that never moves."""
    out = {k: [] for k in ("rake", "rod", "sleeve", "ball", "leaf")}
    left, right = tray(-1), tray(1)
    spin, last = np.eye(3), None
    # how deep the ball lies: a little more with every round
    for i, t in enumerate(T["t"]):
        a = sand.FROM["rake"] + T["rake"][i]
        up = sand.soft((t - sand.STILL + 0.05) / 0.9) * 0.13 + (1 - sand.soft((t - 0.35) / 0.6)) * 0.1
        out["rake"].append(left @ about(2, a) @ move(0, 0, 0.0008) @ move(0, 0, ARM) @ about(1, -up) @ move(0, 0, -ARM))
        q = sand.FROM["ball"] + T["ball"][i]
        r = float(sand.path(q))
        h = sand.BALL - sand.sunk(T["ball"][i])
        at = np.array([r * math.cos(q), r * math.sin(q), h])
        dip = math.asin((ARM - h) / max(r, 0.1))
        out["rod"].append(right @ move(*at) @ about(2, q) @ about(1, dip))
        out["sleeve"].append(right @ move(0, 0, ARM) @ about(2, q) @ about(1, dip))
        if last is not None:
            d = at - last
            far = np.linalg.norm(d)
            if far > 1e-9:
                axis = np.cross([0, 0, 1], d / far)
                w = far / sand.BALL
                k = np.array([[0, -axis[2], axis[1]], [axis[2], 0, -axis[0]], [-axis[1], axis[0], 0]])
                spin = (np.eye(3) + math.sin(w) * k + (1 - math.cos(w)) * k @ k) @ spin
        last = at
        m = np.eye(4)
        m[:3, :3] = spin
        out["ball"].append(right @ move(*at) @ m)
        out["leaf"].append(move(*LEAF) @ about(1, -T["swing"][i]) @ about(2, T["face"][i]))
    out = {k: np.array(v) for k, v in out.items()}
    out["sand-left"], out["sand-right"] = left, right
    return out


# the mesh each part uses, where its own name is not the mesh's, and where the light round it is measured
MESH = {"sand-left": "sand", "sand-right": "sand"}
SPOTS = {"left": (X - sand.SIDE, sand.MIDDLE[0] - 0.09, sand.MIDDLE[1] + 0.1),
         "right": (X + sand.SIDE, sand.MIDDLE[0] - 0.09, sand.MIDDLE[1] + 0.1), "leaf": (X, LEAF[1] - 0.05, 1.95)}
LIT = {"rake": "left", "rod": "right", "sleeve": "right", "ball": "right", "leaf": "leaf", "sand-left": "left", "sand-right": "right"}


def values(T):
    """What the page's sand needs to know besides."""
    wind = sand.soft((T["t"] - sand.FAN - 0.5) / (sand.CALM - sand.FAN - 0.3))
    # the air follows the leaf a little late, and goes a little farther
    t, speed = T["t"], np.gradient(T["swing"], T["t"])
    drift, gust = np.zeros(len(t)), np.zeros(len(t))
    for i in range(1, len(t)):
        k = 1 / sand.FPS
        drift[i] = drift[i - 1] + (T["swing"][i] * 1.15 - drift[i - 1]) * k * 6
        gust[i] = gust[i - 1] + (min(1.0, abs(speed[i]) / 1.1) - gust[i - 1]) * k * 4
    up = [sand.soft((s - sand.STILL + 0.05) / 0.9) for s in t]
    return {"raked": T["rake"], "rolled": T["ball"], "wind": wind, "raised": np.array(up), "drift": drift, "gust": np.maximum(gust, 0)}


NOTES = {"from": [float(sand.FROM["rake"]), float(sand.FROM["ball"])], "tray": sand.TRAY,
         "gust": [sand.FAN, sand.CALM, float(sand.BEAT)]}
