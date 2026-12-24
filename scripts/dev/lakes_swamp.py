"""Bald cypresses as they stand in the still water of the south: fluted feet, knees, feathery leaves gone russet, and long gray
moss on every bough. Nobody has scanned one, so they are grown here at their true size; the bark is a scan of their nearest
relative's (Metasequoia Bark, Poly Haven, CC0)."""
import importlib

import bpy
import numpy as np

lakes = importlib.import_module("lakes-kit")
import lakes_flowers as flowers  # noqa: E402

Heap, way, UP = flowers.Heap, flowers.way, flowers.UP


def bark(name="cypress bark", tint=(0.94, 0.93, 0.92), value=0.66, metres=1.3):
    """Fibrous bark in long strips, dark and wet for the first hand above the water, with the pale line of last year's flood."""
    p = lakes.Paint(name)
    skin, high = p.scan("metasequoia_bark", "diff", metres), p.scan("metasequoia_bark", "disp", metres)
    for socket in (skin, high):  # drawn out up and down, so that every mark in it is a strip
        socket.node.inputs[0].links[0].from_node.inputs["Scale"].default_value[2] *= 0.30
    c = p.node("ShaderNodeHueSaturation", None, 0.26, value, 1.0, skin).outputs[0]
    c = p.mix(1.0, c, (*tint, 1), "MULTIPLY")
    level = p.node("ShaderNodeSeparateXYZ", p.node("ShaderNodeNewGeometry").outputs["Position"]).outputs[2]
    noise = p.node("ShaderNodeTexNoise", p.node("ShaderNodeNewGeometry").outputs["Position"], None, 2.6, 6.0, 0.6).outputs[0]
    at = p.sum("ADD", level, p.sum("MULTIPLY", p.sum("SUBTRACT", noise, 0.5), 0.5))
    c = p.mix(p.ramp(p.sum("DIVIDE", at, 3.0), (0.06, 1.0), (0.16, 0.0)), c, p.mix(1.0, c, (0.30, 0.30, 0.27, 1), "MULTIPLY"))
    moss = p.ramp(noise, (0.52, 0.0), (0.66, 0.55))
    c = p.mix(p.sum("MULTIPLY", moss, p.ramp(p.sum("DIVIDE", at, 5.0), (0.10, 1.0), (0.75, 0.15))), c, (0.075, 0.095, 0.035, 1))
    p.put(c, p.body.inputs["Base Color"])
    p.put(p.ramp(p.sum("DIVIDE", at, 3.0), (0.05, 0.28), (0.15, 0.88)), p.body.inputs["Roughness"])
    b = p.node("ShaderNodeBump")
    b.inputs["Distance"].default_value, b.inputs["Strength"].default_value = 0.05, 0.9
    p.put(high, b.inputs["Height"])
    p.put(b.outputs[0], p.body.inputs["Normal"])
    return p.m


def ribbon(h, points, wide, colour, seed_turn):
    """A thread of moss: a flat ribbon that turns as it hangs."""
    n = len(points)
    turn = seed_turn + np.linspace(0, 5.0, n)
    side = np.stack([np.cos(turn), np.sin(turn), np.zeros(n)], -1) * (wide * np.linspace(1, 0.35, n))[:, None] / 2
    h.add(np.stack([points - side, points + side], 1), np.array(colour) * h.r.uniform(0.75, 1.25))


def curtain(h, foot, long, threads, colour=(0.235, 0.232, 0.180)):
    """A beard of Spanish moss hanging from `foot`: curly threads in tufts, thick above, a few wisps below."""
    r = h.r
    tufts = foot + np.stack([*r.normal(0, 0.085, (2, 5)), r.uniform(-0.02, 0.03, 5)], -1)
    pull, tone = r.normal(0, 0.10, (5, 2)), np.array(colour) * r.uniform(0.75, 1.2)
    for k in range(threads * 2):
        j = k % 5
        reach, at = long * (0.18 + 0.82 * r.uniform() ** 1.7) * (0.6 + 0.4 * (j > 1)), tufts[j] + np.array([*r.normal(0, 0.028, 2), 0])
        n = int(np.clip(reach * 11, 6, 20))
        t = np.linspace(0, 1, n)
        phase, often, much = r.uniform(0, 6.3, 2), r.uniform(9, 17), r.uniform(0.010, 0.026)
        x = at[0] + pull[j, 0] * t * reach + much * (np.sin(often * t * reach + phase[0]) + 0.6 * np.sin(2.7 * often * t * reach + phase[1]))
        y = at[1] + pull[j, 1] * t * reach + much * (np.cos(often * t * reach + phase[1]) + 0.6 * np.sin(2.3 * often * t * reach + phase[0]))
        ribbon(h, np.stack([x, y, at[2] - reach * t], -1), r.uniform(0.007, 0.015), tone, r.uniform(0, 6.3))


def cypress(name, seed, tall=20.0, foot=1.05, skin=None, moss=1.0, leaf=(0.30, 0.095, 0.026), full=1.0):
    """One tree: (its wood, its leaves and moss), two objects standing on the same spot, one metre being one metre."""
    wood, green = Heap(seed), Heap(seed + 500)
    r = wood.r
    # ---- the trunk, wide and fluted at the water, slim above
    a, up = np.meshgrid(np.linspace(0, 2 * np.pi, 260), np.concatenate([np.linspace(-1.2, 4.0, 60), np.linspace(4.3, tall, 40)]))
    z = np.clip(up, 0, None)
    body = 0.30 * foot * np.clip(1 - z / tall, 0.05, 1) ** 0.75 + foot * 0.70 * np.exp(-z / 1.5) + 0.08 * foot * np.exp(-((z - 2.2) ** 2) / 6)
    flute = sum(r.uniform(0.5, 1) * (2 * np.abs(np.sin(k * a / 2 + r.uniform(0, 6.3) + 0.06 * k * np.sin(z * 0.5 + r.uniform(0, 6)))) - 1.2) for k in (4, 6, 9)) / 3
    body = body * (1 + 0.46 * flute * np.exp(-z / 3.0) + 0.035 * np.cos(17 * a + z * 0.4) * np.exp(-z / 6))
    sway = np.stack([0.018 * tall * np.sin(up / tall * 2.6 + p) for p in r.uniform(0, 6.3, 2)], -1)
    sway = sway - sway[len(np.linspace(-1.2, 4.0, 60)) // 4][None]
    wood.add(np.stack([body * np.cos(a) + sway[..., 0], body * np.sin(a) + sway[..., 1], up], -1), (0.2, 0.2, 0.2))
    heights, bends = up[:, 0], sway[:, 0]
    axis = lambda q: np.array([np.interp(q, heights, bends[:, 0]), np.interp(q, heights, bends[:, 1]), q])  # noqa: E731
    # ---- boughs: the lower ones broken and bare, the crown broad and flat
    n = int(34 * full)
    for k in range(n):
        q = tall * (0.24 + 0.75 * ((k + 0.5) / n) ** 0.85)
        spread = tall * 0.24 * np.interp(q / tall, [0.24, 0.45, 0.8, 1.0], [0.45, 0.85, 1.0, 0.42]) * r.uniform(0.6, 1.15)
        turn, lift = k * 2.4 + r.normal(0, 0.4), r.uniform(0.0, 0.45)
        start, go = axis(q), way(turn, lift)
        kink = r.normal(0, 0.10, 3) * spread
        bough = lambda t, start=start, go=go, spread=spread, kink=kink, turn=turn: start + go * spread * t + kink * (np.sin(np.pi * t * 1.5) + 0.35 * np.sin(11 * t + turn) * t) - UP * 0.16 * spread * t * t  # noqa: E731
        wood.stalk([bough(t) for t in np.linspace(0, 1, 15)], 0.070 + 0.016 * spread, (0.2, 0.2, 0.2), 6)
        for j in range(int(3 + spread * 1.7)):
            t = r.uniform(0.22, 1.0)
            b, side = bough(t), way(turn + r.choice((-1, 1)) * r.uniform(0.4, 1.3), r.uniform(-0.15, 0.4))
            size = spread * r.uniform(0.14, 0.34)
            twig = lambda s, b=b, side=side, size=size: b + side * size * s - UP * 0.10 * size * s * s  # noqa: E731
            wood.stalk([twig(s) for s in np.linspace(0, 1, 5)], 0.022, (0.2, 0.2, 0.2), 4)
            if r.random() < 0.42 * moss:
                for s in r.uniform(0, 1, r.integers(1, 4)):
                    curtain(green, twig(s), r.uniform(0.5, 2.3) * (0.7 + 0.5 * moss), int(r.integers(9, 22)))
            for s in np.linspace(0.12, 1.0, int(5 * full + 2)):  # feathers: a soft rib with leaves to both sides
                foot_, tone = twig(s), np.array(leaf) * r.uniform(0.55, 1.35) * (1, r.uniform(0.8, 1.45), 1)
                for _ in range(5):
                    out = way(r.uniform(0, 6.3), r.uniform(-0.5, 0.45))
                    across, long = np.cross(out, UP), r.uniform(0.20, 0.38)
                    for u in np.linspace(0.05, 1, 9):
                        here = foot_ + out * long * u - UP * 0.10 * long * u * u
                        for w in (-1, 1):
                            green.blade(here, across * w + out * 0.7, UP, 0.070 * (1.15 - 0.6 * u), 0.011, tone, droop=0.2, rows=3)
        if r.random() < 0.45 * moss:
            for t in r.uniform(0.15, 1, int(2 + spread)):
                curtain(green, bough(t), r.uniform(0.7, 2.8) * (0.7 + 0.5 * moss), int(r.integers(12, 26)))
    trunk, crown = wood.plant(name), green.plant(name + " leaves")
    trunk.data.materials.clear()
    trunk.data.materials.append(skin)
    return trunk, crown


def knees(name, seed, skin, n=7):
    """The knees that stand round a cypress, rounded and leaning, a hand to a yard high."""
    h = Heap(seed)
    r = h.r
    for _ in range(n):
        x, y = way(r.uniform(0, 6.3), 0)[:2] * r.uniform(0.2, 1.1)
        high, wide = r.uniform(0.15, 0.85), r.uniform(0.07, 0.17)
        a, t = np.meshgrid(np.linspace(0, 2 * np.pi, 26), np.linspace(0, 1, 16))
        body = wide * (1.5 * (1 - t) ** 1.6 + 0.62 * np.sqrt(np.clip(1 - t**3, 0, 1)) * (t > 0.02)) * (1 + 0.16 * np.cos(4 * a + 2 * t + r.uniform(0, 6)))
        lean = r.normal(0, 0.12, 2)
        h.add(np.stack([x + body * np.cos(a) + lean[0] * t * high, y + body * np.sin(a) + lean[1] * t * high, -0.3 + (high + 0.3) * t], -1), (0.2, 0.2, 0.2))
    o = h.plant(name)
    o.data.materials.clear()
    o.data.materials.append(skin)
    return o


def stand(o, x, y, size, turn, lean=(0, 0)):
    """The same tree again at another place."""
    o = bpy.data.objects.new(o.name, o.data)
    o.location, o.scale, o.rotation_euler = (x, y, 0), (size,) * 3, (*lean, turn)
    bpy.context.scene.collection.objects.link(o)


def mangrove(name, seed, tall=6.5, skin=None, roots=13, lean=(0.0, 0.0), leaf=(0.070, 0.108, 0.034), full=1.0):
    """A red mangrove: a crooked leaning stem held out of the water by thick roots that arch away on every side, fork and arch again
    over a low tangle of thinner ones, and a spreading crown, bare inside, with leathery oval leaves crowded at the ends of its twigs.
    (its wood, its leaves). `lean`: where its crown reaches, in metres."""
    wood, green = Heap(seed), Heap(seed + 500)
    r = wood.r
    gray = (0.2, 0.2, 0.2)
    knee = r.uniform(0.7, 1.2)  # where the stem begins, above the roots
    lean = np.array([*lean, 0.0])
    p1, p2, p3 = r.uniform(0, 6.3, 3)
    stem = lambda t: lean * t**1.3 + np.array([0.20 * (np.sin(5 * t + p1) - np.sin(p1)) + 0.07 * np.sin(13 * t), 0.22 * (np.sin(6 * t + p2) - np.sin(p2)) + 0.06 * np.sin(11 * t + p3), knee + (tall - knee) * t])  # noqa: E731
    wood.stalk([stem(t) for t in np.linspace(-0.05, 0.85, 26)], 0.25, gray, 12)

    def arch(start, turn, reach, rise, thick, depth, end=None):
        """A root from `start` to the mud, `reach` metres off."""
        goal = start + way(turn, 0) * reach
        goal[2] = -0.75 if end is None else end
        wobble, side = r.uniform(0, 6.3, 3), way(turn + np.pi / 2, 0)

        def at(t):
            p = start + (goal - start) * np.array([t**0.9, t**0.9, 0.0])
            p[2] = start[2] * (1 - t**1.5) + goal[2] * t**3.2 + rise * np.sin(np.pi * t**0.85)
            p += side * reach * (0.13 * (np.sin(3.3 * t + wobble[0]) - np.sin(wobble[0])) + 0.030 * np.sin(11 * t + wobble[1]) * t)
            p[2] += 0.022 * np.sin(13 * t + wobble[2]) * t * (1 - t) * 4
            return p

        wood.stalk([at(t) for t in np.linspace(0, 1, 20)], thick, gray, 8)
        if depth:
            for _ in range(r.integers(1, 4)):
                t = r.uniform(0.30, 0.85)
                arch(at(t), turn + r.choice((-1, 1)) * r.uniform(0.4, 1.6), reach * r.uniform(0.30, 0.70), r.uniform(0.02, 0.16), thick * r.uniform(0.55, 0.8), depth - 1)

    for k in range(roots):
        t = r.uniform(-0.05, 0.10)
        arch(stem(t), k * 2.4 + r.normal(0, 0.4), r.uniform(0.9, 2.7), r.uniform(0.05, 0.45), r.uniform(0.06, 0.12), 2)
    for _ in range(46):  # the tangle at the water, going every way
        q = way(r.uniform(0, 6.3), 0) * 2.3 * r.uniform() ** 0.6
        q[2] = r.uniform(-0.1, 0.22)
        arch(q, r.uniform(0, 6.3), r.uniform(0.5, 1.5), r.uniform(0.12, 0.42), r.uniform(0.028, 0.065), 1 if r.random() < 0.4 else 0, -0.35)
    n = int(24 * full)
    for k in range(n):
        q = 0.20 + 0.76 * (k + 0.5) / n
        turn, spread = k * 2.4 + r.normal(0, 0.4), tall * 0.42 * np.interp(q, [0.2, 0.55, 1.0], [0.75, 1.0, 0.45]) * r.uniform(0.6, 1.15)
        b0, go = stem(q), way(turn, r.uniform(0.0, 0.65))
        kink, bent = r.normal(0, 0.12, 3) * spread, r.uniform(0, 6.3, 3)
        bough = lambda t, b0=b0, go=go, spread=spread, kink=kink, bent=bent: b0 + go * spread * t + kink * np.sin(np.pi * 1.4 * t) + 0.055 * spread * (np.sin(9 * t + bent) - np.sin(bent)) * t  # noqa: E731
        wood.stalk([bough(t) for t in np.linspace(0, 1, 15)], 0.085, gray, 7)
        if r.random() < 0.10:  # a root let down from the bough, forked at its end, not yet at the water
            b, bow = bough(r.uniform(0.4, 0.9)), r.normal(0, 0.10, 2)
            long = r.uniform(0.3, 0.75) * (b[2] - 0.3)
            drop = lambda s, b=b, long=long, bow=bow: b - UP * long * s + np.array([*(bow * np.sin(4 * s)), 0])  # noqa: E731
            wood.stalk([drop(s) for s in np.linspace(0, 1, 9)], 0.026, gray, 5)
            for _ in range(3):
                e = drop(r.uniform(0.85, 1.0))
                wood.stalk([e, e + way(r.uniform(0, 6.3), -0.9) * 0.12, e + way(r.uniform(0, 6.3), -1.2) * 0.26], 0.016, gray, 4)
        for t in np.concatenate([r.uniform(0.38, 1, int(7 + 4 * spread)), [1.0]]):
            side = way(turn + r.normal(0, 1.1), r.uniform(0.0, 1.0))
            tip = bough(t) + side * r.uniform(0.25, 0.9)
            wood.stalk([bough(t), (bough(t) + tip) / 2 + UP * 0.03 + r.normal(0, 0.03, 3), tip], 0.020, gray, 4)
            for _ in range(4):
                heart, up = tip + r.normal(0, 0.16, 3), way(r.uniform(0, 6.3), r.uniform(0.7, 1.4))
                shoot = np.array(leaf) * r.uniform(0.6, 1.45) * (1, r.uniform(0.92, 1.08), 1)
                for j in range(r.integers(6, 10)):
                    out = way(j * 2.4 + r.normal(0, 0.3), r.uniform(-0.35, 0.7)) + up * 0.35
                    tone = np.array((0.30, 0.22, 0.035)) if r.random() < 0.012 else shoot  # an old leaf, gone yellow
                    green.blade(heart + up * 0.012 * j, out, up, r.uniform(0.075, 0.125), r.uniform(0.050, 0.064), tone, tone * 1.1, droop=r.uniform(0.0, 0.22), fold=0.14, blunt=1.22, rows=5)
    trunk, crown = wood.plant(name), green.plant(name + " leaves")
    trunk.data.materials.clear()
    trunk.data.materials.append(skin)
    return trunk, crown
