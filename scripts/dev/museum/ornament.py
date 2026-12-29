"""The museum's ornament, drawn in numbers: leaves, palmettes and scrolls carved as height maps, and mouldings swept
from their profiles. Nothing here is a picture taken from anywhere.

A map is a square of heights from 0 to 1. Lengths are meters: tile sizes are beside each map in MAPS.
"""
import math

import bpy
import numpy as np


def grid(w, h, px=900):
    n = int(px / max(w, h) * w), int(px / max(w, h) * h)
    x, y = np.meshgrid((np.arange(n[0]) + 0.5) / n[0] * w - w / 2, (np.arange(n[1]) + 0.5) / n[1] * h - h / 2)
    return x.astype(np.float32), y.astype(np.float32)


def leaf(x, y, cx, cy, ang, long, wide, rib=0.35, curl=0.0, full=0.72):
    """One carved leaf from its foot, pointing along `ang` (radians, 0 up), a groove for its rib. `full` over 1 puts its
    widest part near a round tip, as in a Greek palmette or a shell."""
    dx, dy = x - cx, y - cy
    s, c = math.sin(ang), math.cos(ang)
    v = (dx * s + dy * c) / long
    u = (dx * c - dy * s) / wide - curl * np.clip(v, 0, 1) ** 2
    half = np.sqrt(np.clip(np.sin(np.pi * np.clip(v, 0, 1) ** full), 0, 1)) * 0.5 + 1e-4
    q = np.abs(u) / half
    body = np.sqrt(np.clip(1 - q**2, 0, 1)) * (0.55 + 0.45 * np.sin(np.pi * np.clip(v, 0, 1) * 0.8 + 0.3))
    body = body * (1 - rib * np.exp(-((u / 0.07) ** 2)))
    return np.where((v > 0) & (v < 1), body, 0)


def stem(x, y, pts, wide):
    """A round stem along a line of points."""
    out = np.zeros_like(x)
    p = np.array(pts, np.float32)
    for a, b in zip(p[:-1], p[1:]):
        d = b - a
        t = np.clip(((x - a[0]) * d[0] + (y - a[1]) * d[1]) / max(1e-9, float(d @ d)), 0, 1)
        r = np.hypot(x - a[0] - t * d[0], y - a[1] - t * d[1]) / wide
        out = np.maximum(out, np.sqrt(np.clip(1 - r * r, 0, 1)))
    return out


def scroll(cx, cy, r, turns, way, start, n=44):
    """The points of a scroll that winds in."""
    return [(cx + way * r * (1 - 0.86 * t) * math.cos(start + t * turns * 2 * math.pi), cy + r * (1 - 0.86 * t) * math.sin(start + t * turns * 2 * math.pi)) for t in np.linspace(0, 1, n)]


def both(f, x, y):
    return np.maximum(f(x, y), f(-x, y))


def palmette(x, y, cx, cy, size, petals=9, spread=2.5, down=False):
    out = np.zeros_like(x)
    m = (petals - 1) / 2
    for i in range(petals):
        k = (i - m) / m
        a = k * spread / 2 + (math.pi if down else 0)
        out = np.maximum(out, leaf(x, y, cx, cy, a, size * (1 - 0.36 * abs(k) ** 1.4), size * 2.05 / petals, rib=0.2, curl=0.55 * k * (-1 if down else 1), full=2.6))
    return out


def damask():
    """The wall's pattern: a palmette in a leafy ogee, half a step down in every other column."""
    w, h = 0.62, 0.98
    x, y = grid(w, h)
    out = np.zeros_like(x)
    for ox, oy in ((0, 0), (w / 2, h / 2), (-w / 2, h / 2), (w / 2, -h / 2), (-w / 2, -h / 2)):
        X, Y = x - ox, y - oy

        def one(X, Y):
            o = palmette(X, Y, 0, -0.03, 0.200, 9, 2.5)
            o = np.maximum(o, 0.9 * leaf(X, Y, 0, 0.165, 0, 0.085, 0.034))
            o = np.maximum(o, palmette(X, Y, 0, -0.05, 0.135, 5, 1.5, True))
            o = np.maximum(o, leaf(X, Y, 0, -0.17, math.pi, 0.075, 0.034))
            side = lambda X, Y: np.maximum.reduce([
                stem(X, Y, scroll(0.075, -0.075, 0.047, 1.25, 1, 2.2), 0.0085),
                leaf(X, Y, 0.105, -0.055, 1.15, 0.085, 0.036, curl=-0.6), leaf(X, Y, 0.075, -0.115, 2.2, 0.075, 0.03, curl=0.6),
            ])
            return np.maximum(o, both(side, X, Y))

        out = np.maximum(out, one(X, Y))
    # the ogee: two leafy bands that swell and meet
    t = np.linspace(-0.75, 0.75, 121)
    line = [(w / 4 + w / 4 * 0.86 * math.cos(2 * math.pi * q), q * h) for q in t]
    for sx in (-1, 1):
        for ox in (-w, 0, w):
            pts = [(sx * a + ox, b) for a, b in line]
            out = np.maximum(out, 0.8 * stem(x, y, pts[::2], 0.0075))
            for i in range(4, 117, 7):
                (ax, ay), (bx, by) = pts[i], pts[i + 1]
                d = math.atan2(bx - ax, by - ay)
                for q in (-1, 1):
                    out = np.maximum(out, 0.85 * leaf(x, y, ax, ay, d + q * 0.62, 0.062, 0.025, curl=-0.5 * q))
    return out


def frieze():
    """Palmettes and buds in turn, joined by scrolls: the band under the cornice."""
    w, h = 0.42, 0.24
    x, y = grid(w, h, 700)
    out = np.zeros_like(x)
    for ox in (-w, 0, w):
        out = np.maximum(out, palmette(x, y, ox, -0.055, 0.145, 9, 2.7))
        out = np.maximum(out, palmette(x, y, ox + w / 2, -0.045, 0.125, 5, 1.2))
        for sx in (-1, 1):
            out = np.maximum(out, stem(x, y, [(ox + sx * a, b) for a, b in scroll(0.066, -0.055, 0.036, 1.3, 1, 3.4)], 0.0065))
            out = np.maximum(out, stem(x, y, [(ox + sx * (0.034 + q * 0.17), -0.075 - 0.018 * math.sin(math.pi * q)) for q in np.linspace(0, 1, 16)], 0.0065))
    return out


def rosette(size=0.3, petals=8):
    x, y = grid(size, size, 512)
    r = size / 2
    out = np.zeros_like(x)
    for ring_, (long, wide, n, high) in enumerate(((0.92, 0.42, petals, 0.62), (0.66, 0.34, petals, 0.82), (0.36, 0.2, 6, 1.0))):
        for i in range(n):
            out = np.maximum(out, high * leaf(x, y, 0, 0, (i + 0.5 * (ring_ % 2)) * 2 * math.pi / n, r * long, r * wide))
    q = np.hypot(x, y) / (r * 0.13)
    return np.maximum(out, np.sqrt(np.clip(1 - q * q, 0, 1)) * 1.15).clip(0, 1)


def lozenge():
    """The middle of a low panel: a rosette with leaves that reach to the sides."""
    w, h = 0.84, 0.42
    x, y = grid(w, h, 900)
    out = np.zeros_like(x)
    for a, s in ((0, 0.12), (math.pi, 0.12)):
        out = np.maximum(out, palmette(x, y, 0, 0.03 * math.cos(a), s, 5, 1.5, a > 1))
    side = lambda X, Y: np.maximum.reduce([
        leaf(X, Y, 0.045, 0, math.pi / 2, 0.16, 0.055), leaf(X, Y, 0.06, 0.006, 1.05, 0.12, 0.04, curl=0.7), leaf(X, Y, 0.06, -0.006, math.pi - 1.05, 0.12, 0.04, curl=-0.7),
        stem(X, Y, [(0.18 + q * 0.13, 0.03 * math.sin(q * math.pi * 1.5)) for q in np.linspace(0, 1, 20)], 0.006),
        stem(X, Y, scroll(0.315, 0.0, 0.032, 1.2, -1, 0.3), 0.006), leaf(X, Y, 0.22, 0.02, 0.8, 0.075, 0.03, curl=0.6), leaf(X, Y, 0.25, -0.012, 2.3, 0.075, 0.03, curl=-0.6),
    ])
    out = np.maximum(out, both(side, x, y))
    r = np.hypot(x, y)
    for i in range(8):
        out = np.maximum(out, 1.1 * leaf(x, y, 0, 0, (i + 0.5) * math.pi / 4, 0.055, 0.03))
    return np.maximum(out, 1.15 * np.sqrt(np.clip(1 - (r / 0.014) ** 2, 0, 1))).clip(0, 1)


def beads():
    """Beads and reels, and above them eggs and darts: two small bands in one map, 0.12 by 0.12."""
    w = 0.12
    x, y = grid(w, w, 384)
    out = np.zeros_like(x)
    for ox in np.arange(-w, w * 1.01, w / 4):  # low half: beads
        q = np.hypot(x - ox, y + 0.03) / 0.0115
        out = np.maximum(out, np.sqrt(np.clip(1 - q * q, 0, 1)))
        q = np.hypot((x - ox - w / 8) / 0.0025, (y + 0.03) / 0.010)
        out = np.maximum(out, 0.7 * np.sqrt(np.clip(1 - q * q, 0, 1)))
    for ox in np.arange(-w, w * 1.01, w / 2):  # high half: eggs
        q = np.hypot((x - ox) / 0.0165, (y - 0.032) / 0.024)
        out = np.maximum(out, np.sqrt(np.clip(1 - q * q, 0, 1)))
        out = np.maximum(out, 0.55 * np.exp(-(((q - 1.32) / 0.12) ** 2)))
        out = np.maximum(out, 0.8 * leaf(x, y, ox + w / 4, 0.058, math.pi, 0.05, 0.011))
    return out


def corner():
    """A spray of leaves for the corner of a panel, growing from its lower left."""
    s = 0.34
    x, y = grid(s, s, 512)
    a = -s / 2 + 0.02
    out = np.zeros_like(x)
    for k in np.linspace(-1, 1, 7):
        out = np.maximum(out, leaf(x, y, a, a, math.pi / 4 + k * 0.82, 0.17 * (1 - 0.25 * abs(k)), 0.05, curl=0.7 * k))
    for f in (lambda X, Y: (X, Y), lambda X, Y: (Y, X)):
        X, Y = f(x, y)
        out = np.maximum(out, stem(X, Y, [(a + 0.05 + q * 0.17, a + 0.022 + 0.02 * math.sin(q * math.pi)) for q in np.linspace(0, 1, 14)], 0.006))
        out = np.maximum(out, stem(X, Y, scroll(a + 0.235, a + 0.045, 0.024, 1.2, 1, -1.6), 0.006))
        for q, d in ((0.10, 0.9), (0.15, 1.0), (0.2, 1.15)):
            out = np.maximum(out, leaf(X, Y, a + q, a + 0.035, d, 0.062, 0.024, curl=0.5))
    return out


MAPS = {
    "damask": (damask, 0.62, 0.98), "frieze": (frieze, 0.42, 0.24), "rosette": (rosette, 0.3, 0.3),
    "lozenge": (lozenge, 0.84, 0.42), "beads": (beads, 0.12, 0.12), "corner": (corner, 0.34, 0.34),
}
_drawn = {}


def drawn(name):
    """A map as a picture Blender can use, made once."""
    try:
        if _drawn[name].name:
            return _drawn[name]
    except (KeyError, ReferenceError):
        pass
    a = np.clip(MAPS[name][0](), 0, 1)
    h, w = a.shape
    im = bpy.data.images.new(name, w, h, float_buffer=True, is_data=True)
    q = np.ones((h, w, 4), np.float32)
    q[..., :3] = a[..., None]
    im.pixels.foreach_set(q.ravel())
    im.pack()
    _drawn[name] = im
    return im


_cut = {}


def cut(name, edge=0.06, fine=0.0032, strip=0.105):
    """The leaves of a map cut out as flat shapes, its middle at 0, 0. Returns points and faces. Each face is no wider
    than `strip`, so the shapes can follow a curved wall."""
    if name in _cut:
        return _cut[name]
    import bmesh

    f, w, h = MAPS[name]
    a = f()
    nx, ny = round(w / fine), round(h / fine)
    X, Y = np.linspace(0, a.shape[1] - 1, nx + 1), np.linspace(0, a.shape[0] - 1, ny + 1)
    x0, y0 = np.floor(X).astype(int).clip(0, a.shape[1] - 2), np.floor(Y).astype(int).clip(0, a.shape[0] - 2)
    u, v = (X - x0)[None], (Y - y0)[:, None]
    g = lambda dy, dx: a[np.ix_(y0 + dy, x0 + dx)]
    q = (g(0, 0) * (1 - u) + g(0, 1) * u) * (1 - v) + (g(1, 0) * (1 - u) + g(1, 1) * u) * v - edge
    # pinholes between leaves are closed
    near = lambda m, pick: pick([np.roll(m, (dy, dx), (0, 1)) for dy in (-1, 0, 1) for dx in (-1, 0, 1)], axis=0)
    q = np.maximum(q, np.minimum(near(near(q, np.max), np.min), 0.02))
    q[0] = q[-1] = q[:, 0] = q[:, -1] = -edge
    b, at, sx, sy = bmesh.new(), {}, w / nx, h / ny

    def point(i, j, k, l):
        """On a corner of the net, or where the edge of a leaf crosses between two of them."""
        key = (i, j, k, l) if (i, j) <= (k, l) else (k, l, i, j)
        if key not in at:
            t = 0 if (i, j) == (k, l) else q[j, i] / (q[j, i] - q[l, k])
            at[key] = b.verts.new(((i + (k - i) * t) * sx - w / 2, (j + (l - j) * t) * sy - h / 2, 0))
        return at[key]

    for j in range(ny):
        for i in range(nx):
            ring = [(i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)]
            if max(q[y, x] for x, y in ring) <= 0:
                continue
            face = []
            for m, n in zip(ring, ring[1:] + ring[:1]):
                inside, next_ = q[m[1], m[0]] > 0, q[n[1], n[0]] > 0
                if inside:
                    face.append(point(*m, *m))
                if inside != next_:
                    face.append(point(*m, *n))
            if len(set(face)) > 2:
                b.faces.new(face)
    every = max(1, round(strip / sx))
    for e in b.edges:
        c = [(v_.co.x + w / 2) / sx / every for v_ in e.verts]
        e.seam = all(abs(k - round(k)) < 1e-4 for k in c) and abs(c[0] - c[1]) < 1e-4
    b.normal_update()
    bmesh.ops.dissolve_limit(b, angle_limit=math.radians(9), verts=b.verts, edges=b.edges, use_dissolve_boundaries=False, delimit={"SEAM"})
    bmesh.ops.triangulate(b, faces=b.faces, quad_method="BEAUTY", ngon_method="BEAUTY")
    b.verts.index_update()
    _cut[name] = [tuple(v_.co[:2]) for v_ in b.verts], [tuple(v_.index for v_ in f_.verts) for f_ in b.faces]
    b.free()
    print("cut", name, len(_cut[name][1]), flush=True)
    return _cut[name]


# ---------- mouldings ----------
def cove(y0, z0, y1, z1, n=6, out=False):
    """A quarter round from one point of a profile to another; `out` swells, otherwise it is hollow."""
    pts = []
    for i in range(1, n + 1):
        a = i / n * math.pi / 2
        s, c = (math.sin(a), 1 - math.cos(a)) if out else (1 - math.cos(a), math.sin(a))
        pts.append((y0 + (y1 - y0) * s, z0 + (z1 - z0) * c))
    return pts


SKIRTING = [(-0.045, 0), (-0.045, 0.12), (-0.038, 0.128), *cove(-0.038, 0.128, -0.018, 0.165), (-0.018, 0.172), (0.0, 0.172)]
RAIL = [(0, 0), (-0.012, 0), *cove(-0.012, 0.0, -0.034, 0.022, out=True), (-0.034, 0.03), (-0.034, 0.066), (-0.05, 0.07), *cove(-0.05, 0.07, -0.062, 0.084, out=True), (-0.062, 0.094), (0.0, 0.1)]
PANEL = [(0, 0), (-0.008, 0.001), *cove(-0.008, 0.001, -0.026, 0.016, 5, True), (-0.026, 0.022), *cove(-0.026, 0.022, -0.011, 0.04, 5), (-0.013, 0.043), (-0.013, 0.05), (0, 0.052)]
CROWN = [(0, 0), (-0.02, 0), (-0.02, 0.02), *cove(-0.02, 0.02, -0.055, 0.06, 7), (-0.06, 0.06), (-0.06, 0.13), (-0.15, 0.135), (-0.15, 0.18), *cove(-0.15, 0.18, -0.19, 0.235, 8, True), (-0.19, 0.25), (0, 0.26)]
