"""Carving tools the moving sculptures share: skins over rings, limbs along a line, forged pins, and the colors of
their woods and metal. See tops_parts.py and sand_parts.py for how they are used."""
import math

import numpy as np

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


def pin(s, x, z, r, to):
    """A forged pin out of the wall, with a collar where it enters and a rounded, hammered head."""
    long = -to
    line = [(0.0004, 0.0), (r * 2.5, -0.0005), (r * 2.6, -0.008), (r * 2.1, -0.014), (r * 1.15, -0.018), (r, -0.03),
            (r, -long + 0.012), (r * 1.75, -long + 0.0115), (r * 1.95, -long + 0.004), (r * 1.7, -long - 0.004),
            (r * 0.95, -long - 0.0095), (0.0004, -long - 0.0115)]
    s.lathe(line, (x, 0, z), "y", "brass", turns=20, tint=BRONZE)
