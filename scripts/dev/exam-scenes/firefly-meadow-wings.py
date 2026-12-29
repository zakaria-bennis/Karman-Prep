"""The wings of the meadow's butterflies, drawn from what the living ones wear: outline, veins, bands, spots, scales.

    python scripts/dev/exam-scenes/firefly-meadow-wings.py <out folder>

Three kinds (monarch, common blue, large white), one column each; rows from the top: forewing and
hindwing from above, forewing and hindwing from below. A wing's root is at its cell's left. Needs numpy, scipy, pillow.
"""
import sys

import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import distance_transform_edt, gaussian_filter, map_coordinates

N, CELL = 1024, 256
Y, X = np.mgrid[0:N, 0:N] / N
Y = 1 - Y
FORE = [(0.02, 0.30), (0.22, 0.47), (0.50, 0.70), (0.78, 0.89), (0.93, 0.93), (0.965, 0.86), (0.90, 0.64), (0.82, 0.42), (0.76, 0.22), (0.68, 0.15), (0.42, 0.17), (0.18, 0.21)]
HIND = [(0.02, 0.80), (0.16, 0.90), (0.42, 0.91), (0.68, 0.80), (0.79, 0.62), (0.76, 0.42), (0.64, 0.24), (0.47, 0.12), (0.32, 0.08), (0.22, 0.16), (0.12, 0.40), (0.04, 0.64)]
ROUND = [(0.02, 0.30), (0.22, 0.46), (0.50, 0.68), (0.76, 0.83), (0.88, 0.84), (0.91, 0.76), (0.87, 0.58), (0.80, 0.38), (0.73, 0.21), (0.64, 0.15), (0.42, 0.17), (0.18, 0.21)]


def curve(points, closed=True, steps=14):
    """A smooth line through the points."""
    p = np.array(points)
    n, out = len(p), []
    for i in range(n if closed else n - 1):
        a, b, c, d = (p[(i + k) % n] if closed else p[np.clip(i + k, 0, n - 1)] for k in (-1, 0, 1, 2))
        t = np.linspace(0, 1, steps, endpoint=False)[:, None]
        out.append(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t**2 + (3 * b - a - 3 * c + d) * t**3))
    return np.concatenate(out)


def drawn(lines, wide):
    """Lines as a soft mask; `wide` in shares of the cell, thinner toward each line's end."""
    im = Image.new("L", (N, N))
    d = ImageDraw.Draw(im)
    for line in lines:
        for k in range(len(line) - 1):
            w = wide * N * (1.25 - 0.6 * k / len(line))
            (a, b), (c, e) = line[k], line[k + 1]
            d.line([a * N, (1 - b) * N, c * N, (1 - e) * N], fill=255, width=max(int(w), 1))
            d.ellipse([c * N - w / 2, (1 - e) * N - w / 2, c * N + w / 2, (1 - e) * N + w / 2], fill=255)
    return gaussian_filter(np.asarray(im, "f4") / 255, 1.4)


def noise(seed, *size):
    n = gaussian_filter(np.random.default_rng(seed).normal(size=(N, N)), size if len(size) > 1 else size[0])
    return n / n.std()


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


class Wing:
    """One wing: `c` its color so far, `to_edge` the way to its outer edge, `veins` where they run."""

    def __init__(self, outline, hind, seed):
        line = curve(outline)
        im = Image.new("L", (N * 2, N * 2))
        ImageDraw.Draw(im).polygon([(x * 2 * N, (1 - y) * 2 * N) for x, y in line], fill=255)
        self.a = np.asarray(im.resize((N, N), Image.LANCZOS), "f4") / 255
        inside = self.a > 0.5
        self.in_edge = distance_transform_edt(inside) / N
        # only the outer edge, not the one that lies along the body
        rim = np.ones((N, N), bool)
        for x, y in line:
            if (x > 0.60 and not hind) or (hind and x + (0.8 - y) * 0.75 > 0.62):
                rim[min(int((1 - y) * N), N - 1), min(int(x * N), N - 1)] = False
        self.to_edge = distance_transform_edt(rim) / N
        self.root = np.array([0.02, 0.80 if hind else 0.30])
        self.r = np.hypot(X - self.root[0], Y - self.root[1])
        self.turn = np.arctan2(Y - self.root[1], X - self.root[0])
        self.hind, self.seed = hind, seed
        self.c = np.zeros((N, N, 3), "f4")
        # the middle cell, and the veins that leave it for the edge, one spot between each two
        cell = [(0.22, 0.86), (0.42, 0.80), (0.46, 0.68), (0.40, 0.56), (0.22, 0.60)] if hind else [(0.25, 0.46), (0.52, 0.66), (0.57, 0.58), (0.54, 0.47), (0.30, 0.31)]
        ends = [(0.42, 0.92), (0.69, 0.80), (0.79, 0.62), (0.76, 0.42), (0.64, 0.24), (0.47, 0.12), (0.32, 0.08)] if hind else [(0.70, 0.85), (0.86, 0.93), (0.965, 0.87), (0.92, 0.70), (0.86, 0.54), (0.81, 0.39), (0.76, 0.22)]
        starts = [(0.36, 0.83), (0.42, 0.80), (0.46, 0.70), (0.45, 0.63), (0.40, 0.56), (0.31, 0.57), (0.22, 0.60)] if hind else [(0.40, 0.57), (0.52, 0.66), (0.56, 0.62), (0.57, 0.56), (0.54, 0.47), (0.44, 0.40), (0.33, 0.33)]
        lines = [curve([self.root, cell[0], cell[1]], False), curve([self.root, cell[4], cell[3]], False), curve(cell[1:4], False), curve([self.root, (0.40, 0.21) if not hind else (0.10, 0.45), (0.72, 0.17) if not hind else (0.21, 0.17)], False)]
        for s, e in zip(starts, ends):
            bow = np.array([(s[0] + e[0]) / 2 + 0.012, (s[1] + e[1]) / 2 + 0.018])
            lines.append(curve([s, bow, e], False))
        self.lines = lines
        angles = sorted(np.arctan2(e[1] - self.root[1], e[0] - self.root[0]) for e in ends)
        self.between = [(a + b) / 2 for a, b in zip(angles, angles[1:])]

    def veins(self, wide):
        return drawn(self.lines, wide)

    def lay(self, color, much):
        self.c += (np.asarray(color, "f4") - self.c) * np.clip(much, 0, 1)[..., None]
        return self

    def spots(self, color, back, wide, tall=None, soft=0.004, skip=()):
        """A spot in every space between two veins, `back` from the outer edge."""
        for i, a in enumerate(self.between):
            if i in skip:
                continue
            along = np.abs(self.turn - a) < 0.09
            where = along & (self.in_edge > 0.003) & (np.abs(self.to_edge - back) < 0.006)
            if not where.any():
                continue
            x, y = X[where].mean(), Y[where].mean()
            self.spot(color, x, y, wide, tall or wide, a, soft)
        return self

    def spot(self, color, x, y, wide, tall=None, turn=0.0, soft=0.004):
        c, s = np.cos(turn), np.sin(turn)
        u, v = (X - x) * c + (Y - y) * s, -(X - x) * s + (Y - y) * c
        d = np.hypot(u / wide, v / (tall or wide)) + 0.05 * noise(self.seed + 5, 9)
        return self.lay(color, smooth(1 + soft / wide, 1 - soft / wide, d))

    def done(self, hair=None):
        """Rows of scales, fine folds between the veins, hair toward the body."""
        s = self.seed
        c = self.c * (1 + 0.035 * noise(s, 1.2) + 0.028 * noise(s + 1, 14) + 0.035 * np.sin(self.r * N * 0.42 + noise(s + 2, 20)))[..., None]
        if hair is not None:
            fine = map_coordinates(noise(s + 3, 3, 1), [(self.turn * 260) % (N - 1), (self.r * 220) % (N - 1)], order=1)
            c += (np.asarray(hair, "f4") - c) * (smooth(0.30, 0.02, self.r) * (0.62 + 0.3 * fine))[..., None].clip(0, 1)
        return np.dstack([np.clip(c, 0, 1), self.a])


def monarch(hind, under, seed):
    w = Wing(HIND if hind else FORE, hind, seed)
    base = ((0.86, 0.60, 0.30) if hind else (0.90, 0.50, 0.15)) if under else (0.90, 0.40, 0.045)
    w.c[:] = base
    w.lay((0.96, 0.55, 0.12), smooth(0.15, 0.6, w.r) * 0.5)
    black = (0.055, 0.035, 0.03)
    if not hind:  # the tip is black, with orange and white in it
        w.lay(black, smooth(0.60, 0.66, X + 0.55 * (Y - 0.75) + 0.02 * noise(seed + 9, 16)) * smooth(0.60, 0.66, Y))
        for x, y, a, b in ((0.70, 0.765, 0.05, 0.016), (0.775, 0.735, 0.042, 0.017), (0.80, 0.665, 0.034, 0.018)):
            w.spot((0.93, 0.60, 0.25), x, y, a, b, 0.45)
    w.lay(black, smooth(0.075, 0.062, w.to_edge + 0.006 * noise(seed + 8, 12)))
    w.lay(black, smooth(0.022, 0.014, w.in_edge))
    w.lay(black, w.veins(0.017 if not under else 0.015))
    w.spots((0.96, 0.95, 0.90), 0.047, 0.0125, 0.010).spots((0.96, 0.95, 0.90), 0.020, 0.0085)
    return w.done((0.12, 0.08, 0.06))


def blue(hind, under, seed):
    w = Wing(HIND if hind else ROUND, hind, seed)
    if under:
        w.c[:] = (0.72, 0.66, 0.58)
        w.lay((0.55, 0.66, 0.72), smooth(0.35, 0.05, w.r) * 0.8)
        w.lay((0.55, 0.49, 0.42), w.veins(0.004) * 0.6)
        w.spots((0.93, 0.92, 0.88), 0.055, 0.032, 0.026).spots((0.92, 0.50, 0.12), 0.060, 0.020, 0.020).spots((0.09, 0.07, 0.06), 0.036, 0.011)
        w.spots((0.94, 0.93, 0.90), 0.175, 0.028).spots((0.08, 0.06, 0.06), 0.175, 0.016)
        for x, y in ((0.30, 0.75), (0.17, 0.66), (0.24, 0.84)) if hind else ((0.48, 0.55), (0.32, 0.42)):
            w.spot((0.94, 0.93, 0.90), x, y, 0.028).spot((0.08, 0.06, 0.06), x, y, 0.016)
    else:
        w.c[:] = (0.24, 0.40, 0.84)
        w.lay((0.42, 0.56, 0.96), np.clip(0.42 + 0.16 * noise(seed + 6, 40), 0, 1))
        w.lay((0.34, 0.34, 0.78), smooth(0.13, 0.03, w.to_edge) * 0.6)
        w.lay((0.16, 0.20, 0.52), w.veins(0.005) * 0.75)
        w.lay((0.05, 0.05, 0.12), smooth(0.026, 0.020, w.to_edge))
    w.lay((0.97, 0.97, 0.96), smooth(0.018, 0.008, w.to_edge) * 0.8)
    return w.done((0.74, 0.82, 0.96) if not under else (0.62, 0.72, 0.80))


def white(hind, under, seed):
    w = Wing(HIND if hind else FORE, hind, seed)
    w.c[:] = ((0.93, 0.92, 0.70) if hind else (0.96, 0.96, 0.88)) if under else (0.975, 0.97, 0.94)
    dust = 0.5 + 0.3 * noise(seed + 4, 2.2)
    dark = (0.42, 0.44, 0.36) if under else (0.12, 0.11, 0.11)
    if not hind:
        tip = smooth(0.80, 0.88, X * 0.80 + Y * 0.42 - 0.18 + 0.015 * noise(seed + 9, 14))
        w.lay((0.86, 0.85, 0.62) if under else dark, tip * (1 if under else np.clip(0.80 + 0.25 * dust, 0, 1)))
        w.spot(dark, 0.665, 0.54, 0.040, 0.034, soft=0.012).spot(dark, 0.62, 0.32, 0.036, 0.030, soft=0.012)
    else:
        w.lay(dark, np.clip(dust - 0.1, 0, 1) * (0.42 * smooth(0.55, 0.1, w.r) if under else 0))
        if not under:
            w.spot(dark, 0.60, 0.80, 0.030, 0.026, soft=0.012)
    w.lay((0.72, 0.73, 0.64), w.veins(0.005) * 0.65)
    return w.done((0.62, 0.64, 0.60))


sheet = np.zeros((4 * CELL, 3 * CELL, 4), "f4")
for column, kind in enumerate((monarch, blue, white)):
    for row in range(4):
        wing = kind(row % 2 == 1, row > 1, column * 40 + row * 9 + 1)
        # color goes on past the edge, so a blurred or small wing has no dark rim
        solid = wing[..., 3] > 0.98
        near = distance_transform_edt(~solid, return_distances=False, return_indices=True)
        wing[..., :3] = wing[near[0], near[1], :3]
        small = np.asarray(wing, "f4").reshape(CELL, N // CELL, CELL, N // CELL, 4).mean((1, 3))
        sheet[row * CELL : (row + 1) * CELL, column * CELL : (column + 1) * CELL] = small
whole = Image.fromarray((sheet * 255 + 0.5).clip(0, 255).astype("u1"))
whole.save(f"{sys.argv[1]}/wings.webp", quality=64, alpha_quality=80, method=6)
whole.resize((3 * CELL // 2, 2 * CELL), Image.LANCZOS).save(f"{sys.argv[1]}/wings-small.webp", quality=76, alpha_quality=80, method=6)
