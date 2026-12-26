"""Trees of a Cappadocian valley in the middle of April, grown in code for scripts/dev/stone-cones-scene.py: apricots in blossom, old and young,
some past it and already green, bare walnuts, slim poplars in new leaf. All are one metre tall; each planted one takes the colour of its
leaves or flowers from the number `tone` of the point it stands on."""
import math

import numpy as np
import red_tundra_plants as base

gen = np.random.default_rng(38)


def _grow(stem, limbs, forks, spread, rise, reach, droop=0.0):
    """Limbs from a short stem, each forking again and again. Gives the sticks (from, to, how thick) and the ends of the finest ones."""
    a, b, t, tips = [], [], [], []
    lean = gen.normal(0, 0.05, 2)
    knots = [np.array((0, 0, 0.0)), np.array((lean[0] * 0.5, lean[1] * 0.5, stem * 0.5)), np.array((*lean, stem))]
    thick = 0.030 * gen.uniform(0.8, 1.3)
    for p, q, w in zip(knots, knots[1:], (1.15, 1.0)):
        a.append(p), b.append(q), t.append(thick * w)
    todo = []
    first = gen.uniform(0, math.tau)
    for k in range(limbs):
        turn = first + k * 2.4 + gen.normal(0, 0.35)
        up = np.clip(gen.normal(rise, 0.22), 0.1, 1.5)
        way = np.array((math.cos(turn) * math.cos(up), math.sin(turn) * math.cos(up), math.sin(up)))
        start = knots[1] + (knots[2] - knots[1]) * gen.uniform(0.2, 1)
        todo.append((start, way, reach * gen.uniform(0.7, 1.15), thick * 0.55, 0))
    while todo:
        p, way, long, w, deep = todo.pop()
        bend = way + gen.normal(0, 0.16, 3)
        q = p + bend / np.linalg.norm(bend) * long * 0.5
        bend = bend + gen.normal(0, 0.18, 3) + np.array((0, 0, 0.12 - droop * deep))
        e = q + bend / np.linalg.norm(bend) * long * 0.5
        e[2] = max(e[2], 0.05)
        a.extend((p, q)), b.extend((q, e)), t.extend((w, w * 0.8))
        if deep >= forks:
            tips.append((q, e))
            continue
        for _ in range(int(gen.integers(2, 5))):
            new = bend / np.linalg.norm(bend) + gen.normal(0, spread, 3)
            at = q + (e - q) * gen.uniform(0.1, 1)
            todo.append((at, new / np.linalg.norm(new), long * gen.uniform(0.5, 0.82), w * 0.55, deep + 1))
    return np.array(a), np.array(b), np.array(t), np.array([v[0] for v in tips]), np.array([v[1] for v in tips])


def _finish(name, a, b, t, p, q, leaves, leaf, puff, paints):
    top = max(b[:, 2].max(), 1e-3)
    a, b, p, q, t = a / top, b / top, p / top, q / top, t / top
    of = gen.integers(0, len(p), max(leaves, 1))
    some = gen.uniform(0.25, 1.7, len(p))[of]  # one twig is full, the next nearly bare
    keep = gen.uniform(size=len(of)) < some / 1.3
    of = of[keep]
    at = p[of] + (q - p)[of] * gen.uniform(-0.3, 1.1, len(of))[:, None] + gen.normal(0, puff, (len(of), 3))
    at[:, 2] = np.maximum(at[:, 2], 0.03)
    face = gen.normal(size=at.shape) + (0, 0, 0.5)
    face /= np.linalg.norm(face, axis=1, keepdims=True)
    cards = base._cards(at, face, leaf * gen.uniform(0.5, 1.5, len(of)), 0.8)
    if leaves == 0:
        cards = cards[:1] * 0
    wood = np.concatenate([base._sticks(a, b, t), base._sticks(a, b, t), base._sticks(a, b, t)])
    return base._thing(name, cards, wood, paints)


def trees(each=14):
    """blossom: apricots in flower; leafed: past it; bare: nothing yet; poplar."""
    wood, pale = base._bark("stem", (0.075, 0.058, 0.046)), base._bark("pale stem", (0.20, 0.175, 0.145))
    flower, leaf = base._paint("blossom", 0.35, 0.72, 1.22), base._paint("new leaves", 0.40, 0.55, 1.4)
    found = {"blossom": [], "leafed": [], "bare": [], "poplar": []}
    for k in range(each):
        old = k % 3 == 0
        shape = _grow(gen.uniform(0.16, 0.34), int(gen.integers(3, 7)), 3, gen.uniform(0.45, 0.75), gen.uniform(0.55, 1.05), gen.uniform(0.34, 0.5), 0.05)
        found["blossom"].append(_finish(f"apricot {k:02d}", *shape, int(gen.uniform(3600, 6200) * (0.6 if old else 1)), 0.040, 0.028, [flower, wood]))
    for k in range(each // 2):
        shape = _grow(gen.uniform(0.14, 0.32), int(gen.integers(4, 7)), 3, gen.uniform(0.45, 0.7), gen.uniform(0.6, 1.1), gen.uniform(0.32, 0.46), 0.03)
        found["leafed"].append(_finish(f"leafed {k:02d}", *shape, int(gen.uniform(2600, 5200)), 0.040, 0.034, [leaf, wood]))
        shape = _grow(gen.uniform(0.15, 0.30), int(gen.integers(4, 7)), 4, gen.uniform(0.4, 0.6), gen.uniform(0.6, 1.1), gen.uniform(0.30, 0.42), 0.0)
        found["bare"].append(_finish(f"bare {k:02d}", *shape, int(gen.choice([0, 200, 500])), 0.022, 0.02, [leaf, pale if k % 2 else wood]))
    for k in range(each // 2):
        n = int(gen.integers(45, 80))
        up = np.sort(gen.uniform(0.10, 0.97, n))
        turn = gen.uniform(0, math.tau, n)
        long = gen.uniform(0.10, 0.34, n) * np.interp(up, [0, 0.25, 0.7, 1], [0.6, 1, 0.7, 0.2]) * gen.uniform(0.7, 1.1)
        lean = gen.normal(0, 0.03, 2)
        p = np.stack([lean[0] * up, lean[1] * up, up], -1)
        q = p + np.stack([np.cos(turn) * long * 0.55, np.sin(turn) * long * 0.55, long * 1.3], -1)
        z = np.linspace(0, 1, 9)
        stem = np.stack([lean[0] * z, lean[1] * z, z], -1)
        a, b = np.concatenate([stem[:-1], p]), np.concatenate([stem[1:], q])
        t = np.concatenate([0.014 * (1.1 - z[:-1]), np.full(n, 0.003)])
        found["poplar"].append(_finish(f"poplar {k:02d}", a, b, t, p, q, int(gen.uniform(900, 2000)), 0.030, 0.020, [leaf, pale]))
    return found
