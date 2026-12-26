"""What grows and stands in the vineyards (vineyards-scene.py): pieces of a row of vines, the trees of an October wood, and the
houses of a Mosel village, no two alike. Every plant takes its colour from the number `tone` of the point it stands on."""
import math

import numpy as np
from red_tundra_plants import _bark, _cards, _paint, _sticks, _thing, gen


def rows(name, each, leaves, leaf, long=2.4):
    """A piece of a vine row: posts, crooked stems, and the leaves on their wires, thick here and thin there."""
    paints, found = [_paint(name + " leaves", 0.35, 0.50, 1.45), _bark(name + " wood", (0.090, 0.070, 0.052))], []
    for _ in range(each):
        x = gen.uniform(-long / 2 - 0.05, long / 2 + 0.05, leaves)
        a, b, c = gen.uniform(0, math.tau, 3)
        high = 1.85 + 0.16 * np.sin(x * 2.7 + a) + 0.10 * np.sin(x * 6.1 + b)
        wide = 0.21 + 0.07 * np.sin(x * 3.9 + c)
        up = gen.beta(1.5, 1.1, leaves)
        z = 0.50 + (high - 0.50) * up
        y = gen.normal(0, 1, leaves) * wide * (1.15 - 0.4 * up)
        gone = (np.sin(x * gen.uniform(1.5, 3.5) + a * 3) > 0.86) & (gen.uniform(size=leaves) < 0.8)
        at = np.stack([x, y, z], -1)[~gone]
        face = np.stack([gen.normal(0, 0.5, len(at)), np.sign(at[:, 1]) * 1.0, np.full(len(at), 0.55)], -1) + gen.normal(size=at.shape) * 0.4
        foot = np.arange(-long / 2 + 0.6, long / 2, 1.2)
        root = np.stack([foot, gen.normal(0, 0.03, len(foot)), foot * 0], -1)
        wood = _sticks(np.concatenate([root, root * 0 + [0.05, 0, 0]]), np.concatenate([root + [0.06, 0.02, 0.9], [[0.05, 0, 1.95]] * len(foot)]), np.full(2 * len(foot), 0.03))
        found.append(_thing(name, _cards(at, face, leaf * gen.uniform(0.6, 1.4, len(at)), 0.85), wood, paints))
    return found


def crowns(name, each, leaves, leaf, narrow=1.0, bare=0.0):
    """Broad trees one metre high: a crown of a dozen or two lumps, each lit on its sunny side; some stand half bare."""
    paints, found = [_paint(name + " leaves", 0.28, 0.50, 1.45), _bark(name + " wood", (0.105, 0.092, 0.075))], []
    for t in range(each):
        boughs = int(gen.integers(12, 26))
        out = np.sqrt((np.arange(boughs) + 0.5) / boughs)
        turn = 2.4 * np.arange(boughs) + gen.uniform(-0.6, 0.6, boughs)
        spread = gen.uniform(0.22, 0.38) * narrow
        oval, way = gen.uniform(0, 0.35), gen.uniform(0, math.tau)
        reach = spread * out * (1 + oval * np.cos(2 * (turn - way)))
        high = 0.86 - gen.uniform(0.25, 0.60) * out**gen.uniform(1.4, 2.6) + gen.normal(0, 0.055, boughs)
        middle = np.stack([reach * np.cos(turn), reach * np.sin(turn), high], -1)
        size = gen.uniform(0.075, 0.17, boughs) * (0.75 + 0.25 * narrow)
        many = int(leaves * gen.uniform(0.75, 1.15) * (0.35 if gen.uniform() < bare else 1))
        of = gen.choice(boughs, many, p=size**2 / np.sum(size**2))
        ray = gen.normal(size=(many, 3))
        ray /= np.linalg.norm(ray, axis=1, keepdims=True)
        at = middle[of] + ray * (size[of] * gen.uniform(0.35, 1.15, many) ** 0.5)[:, None] * (1.05, 1.05, 0.85)
        at[:, 2] = np.clip(at[:, 2], 0.05, None)
        face = ray + gen.normal(size=at.shape) * 0.5
        trunk = np.array([[0, 0, 0], [0, 0, 0.42]])
        wood = _sticks(np.concatenate([trunk[:1], trunk[:1], np.tile(trunk[1:], (boughs, 1)) * gen.uniform(0.6, 1.1, (boughs, 1))]), np.concatenate([trunk[1:], trunk[1:], middle]), np.r_[0.020, 0.020, np.full(boughs, 0.006)])
        found.append(_thing(f"{name} {t}", _cards(at, face, leaf * gen.uniform(0.55, 1.45, many), 0.75), wood, paints))
    return found


def firs(name, each, cards=7):
    """Spruces and Douglas firs of a planted wood: cones, full to the ground at its rim, thin and high inside it."""
    paints, found = [_paint(name + " needles", 0.08, 0.45, 1.5), _bark(name + " wood", (0.085, 0.066, 0.050))], []
    for t in range(each):
        foot, wide, steps = gen.uniform(0.03, 0.40), gen.uniform(0.12, 0.21), int(gen.integers(17, 27))
        up = np.sort(foot + (0.985 - foot) * gen.uniform(0, 1, steps) ** 0.9)
        rise = np.repeat(up, gen.integers(5, 8, steps))
        n = len(rise)
        turn, side = gen.uniform(0, math.tau, n), gen.uniform(0, math.tau)
        long = wide * ((1 - rise) / (1 - foot)) ** 0.75 * gen.uniform(0.55, 1.2, n) * (1 + 0.2 * np.cos(turn - side)) + 0.008
        root = np.stack([rise * 0, rise * 0, rise], -1)
        end = root + np.stack([long * np.cos(turn), long * np.sin(turn), -long * gen.uniform(0.15, 0.55)], -1)
        s = np.tile(np.linspace(0.25, 1.0, cards), n)
        of = np.repeat(np.arange(n), cards)
        at = root[of] + (end - root)[of] * s[:, None] + gen.normal(size=(n * cards, 3)) * 0.008
        face = np.stack([0.6 * np.cos(turn[of]), 0.6 * np.sin(turn[of]), np.ones(len(of))], -1) + gen.normal(size=at.shape) * 0.4
        size = (0.30 * long[of] + 0.018) * gen.uniform(0.7, 1.4, len(s))
        z = np.array([0, 0.5, 0.97])
        trunk = np.stack([z * 0, z * 0, z], -1)
        found.append(_thing(f"{name} {t}", _cards(at, face, size, 0.65), _sticks(trunk[:-1], trunk[1:], np.array([0.012, 0.008])), paints))
    return found


def church(m, polder, ground, light, x, y, face):
    """A small Mosel church: a white nave under slate, a round choir, a square tower with a pointed helm."""
    b = polder.Built()
    a, w, wall, top = 13.0, 5.6, 9.5, 17.0
    for s in (-1, 1):
        b.quad("plaster", (-a * s, -w * s, 0), (a * s, -w * s, 0), (a * s, -w * s, wall), (-a * s, -w * s, wall))
        b.quad("slate", (-(a + 0.4) * s, -(w + 0.5) * s, wall - 0.5), ((a + 0.4) * s, -(w + 0.5) * s, wall - 0.5), ((a + 0.4) * s, 0, top), (-(a + 0.4) * s, 0, top))
        b.quad("plaster", (a * s, -w * s, 0), (a * s, w * s, 0), (a * s, w * s, wall), (a * s, -w * s, wall))
        b.quad("plaster", (a * s, -w * s, wall), (a * s, w * s, wall), (a * s, 0, top), (a * s, 0, top))
        for q in np.linspace(-a + 2.5, a - 2.5, 4):
            polder.window(b, q - 0.55, w * s, 2.6, 1.1, 3.8, s, True)
    ring = [(a + 3.6 * math.cos(q), 3.6 * math.sin(q)) for q in np.linspace(-math.pi / 2, math.pi / 2, 6)]
    for p, q in zip(ring, ring[1:]):
        b.quad("plaster", (*p, 0), (*q, 0), (*q, 6.5), (*p, 6.5))
        b.quad("slate", (*p, 6.4), (*q, 6.4), (a, 0, 10.8), (a, 0, 10.8))
    c, h = -a - 3.2, 27.0
    b.box("plaster", (c - 3.3, -3.3, 0), (c + 3.3, 3.3, h))
    for s in (-1, 1):
        polder.window(b, c - 0.8, 3.3 * s, 21.0, 1.6, 3.4, s, False)
    square = [(-3.7, -3.7), (3.7, -3.7), (3.7, 3.7), (-3.7, 3.7)]
    eight = [(2.2 * math.cos(q), 2.2 * math.sin(q)) for q in np.arange(8) * math.tau / 8 + math.pi / 8]
    for k in range(4):  # the helm: broad eaves, then steep and eight-sided
        (p, q), (r, s) = square[k], square[(k + 1) % 4]
        i = (2 * k + 4) % 8
        b.quad("slate", (c + p, q, h), (c + r, s, h), (c + eight[(i + 1) % 8][0], eight[(i + 1) % 8][1], h + 3.6), (c + eight[i][0], eight[i][1], h + 3.6))
        b.quad("slate", (c + r, s, h), (c + r, s, h), (c + eight[(i + 2) % 8][0], eight[(i + 2) % 8][1], h + 3.6), (c + eight[(i + 1) % 8][0], eight[(i + 1) % 8][1], h + 3.6))
    for k in range(8):
        p, q = eight[k], eight[(k + 1) % 8]
        b.quad("slate", (c + p[0], p[1], h + 3.6), (c + q[0], q[1], h + 3.6), (c, 0, h + 17.5), (c, 0, h + 17.5))
    b.bar("dark", (c, 0, h + 17.2), (c + 0.01, 0, h + 19.8), 0.12)
    b.bar("dark", (c, -0.6, h + 18.8), (c + 0.01, 0.6, h + 18.8), 0.12)
    b.stand(m, ground, light, "church", x, y, face)
