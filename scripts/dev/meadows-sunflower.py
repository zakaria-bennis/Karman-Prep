"""Sunflowers, grown in code since no free scan of one exists: a rough stem, heart-shaped leaves that hang a little, and a nodding
head with two rings of petals round a domed disc of florets.

    flowers = importlib.import_module("meadows-sunflower").plants(m, close)      # facing -y; 0 near, 1 a few steps on, 2 far off
"""
import importlib
import math

import bpy
import numpy as np

blade = importlib.import_module("meadows-lupine").blade
UP = np.array([0.0, 0.0, 1.0])


def plant(r, close):
    q, kind, a_, b_ = [], [], [], []

    def add(new, k, a, b):
        """k: 0 stem, 1 leaf, 2 petal, 3 disc, 4 the green behind the head; a and b: for its colours, corner by corner."""
        for one in new:
            q.append(one), kind.append([k] * 4), a_.append(np.broadcast_to(a, 4)), b_.append(np.broadcast_to(b, 4))

    tall = r.uniform(1.38, 1.72)
    sway = r.normal(0, 0.05, 2)
    spine = lambda t: np.array([sway[0] * t * t * 1.5, sway[1] * t * t * 1.5 - 0.10 * max(t - 0.9, 0) * 6, tall * (t - 0.35 * max(t - 0.93, 0) ** 2 * 10)])  # noqa: E731
    n, sides = ((10, 7), (6, 5), (3, 3))[close]
    ring = [[spine(i / n) + (0.017 - 0.006 * i / n) * np.array([math.cos(j * math.tau / sides), math.sin(j * math.tau / sides), 0]) for j in range(sides)] for i in range(n + 1)]
    for i in range(n):
        for j in range(sides):
            add([[ring[i][j], ring[i][(j + 1) % sides], ring[i + 1][(j + 1) % sides], ring[i + 1][j]]], 0, 0.5, i / n)
    # leaves, a turn further round the stem each time, smaller toward the top, tired at the foot
    for k in range((13, 11, 7)[close]):
        t = 0.16 + 0.74 * (k + 0.5) / (13, 11, 7)[close]
        turn = k * 2.39996 + r.normal(0, 0.25)
        out, across = np.array([math.cos(turn), math.sin(turn), 0]), np.array([-math.sin(turn), math.cos(turn), 0])
        long = r.uniform(0.17, 0.26) * (1.18 - 0.75 * max(t - 0.55, 0)) * (1 if close < 2 else 1.25)
        foot = spine(t)
        hinge = foot + out * long * 0.55 + UP * long * r.uniform(0.15, 0.45)
        add([[foot - across * 0.004, foot + across * 0.004, hinge + across * 0.003, hinge - across * 0.003]], 0, 0.8, 0.5)
        m_ = (7, 4, 2)[close]
        s = np.linspace(0, 1, m_ + 1)
        droop = r.uniform(0.35, 1.05)
        mid = [hinge + out * long * (v - 0.22 * droop * v * v) - UP * long * droop * 0.62 * v**1.7 for v in s]
        half = [long * 0.46 * (math.sin(min(max(v * 1.02 + 0.16, 0), 1) * math.pi) ** 0.75 if v < 1 else 0.0) * (1 + 0.05 * (i % 2)) for i, v in enumerate(s)]
        age = 0.85 * max(0.45 - t, 0) / 0.45 + r.uniform(0, 0.35)
        for side in (-1, 1):
            curl = r.uniform(-0.12, 0.22)
            rim = [mid[i] + across * side * half[i] + UP * half[i] * curl for i in range(m_ + 1)]
            for i in range(m_):
                add([[mid[i], rim[i], rim[i + 1], mid[i + 1]]], 1, [0, 1, 1, 0], age)
    # the head: looks the way the morning sun comes from, nodding a little
    nod, askew = r.normal(-0.12, 0.13), r.normal(0, 0.16)
    look = np.array([math.sin(askew) * math.cos(nod), -math.cos(askew) * math.cos(nod), math.sin(nod)])
    u = np.cross(look, UP)
    u /= np.linalg.norm(u)
    v = np.cross(u, look)
    size = r.uniform(0.85, 1.18)
    core = 0.072 * size
    heart = spine(1.0) + look * 0.05
    at = lambda rad, ang, h: heart + (u * math.cos(ang) + v * math.sin(ang)) * rad + look * h  # noqa: E731
    rings, seg = ((7, 28), (3, 14), (1, 8))[close]
    for i in range(rings):
        r0, r1 = core * i / rings, core * (i + 1) / rings
        dome = lambda x: 0.020 * size * (1 - (x / core) ** 2) - 0.008 * size * math.exp(-((x / core / 0.35) ** 2))  # noqa: E731, B023
        for j in range(seg):
            a0, a1 = j * math.tau / seg, (j + 1) * math.tau / seg
            pts = [(r0, a0), (r1, a0), (r1, a1), (r0, a1)]
            add([[at(x, a, dome(x)) for x, a in pts]], 3, [x / core * math.cos(a) for x, a in pts], [x / core * math.sin(a) for x, a in pts])
    for back in range(seg // 2):  # its green back
        a0, a1 = back * math.tau / (seg // 2), (back + 1) * math.tau / (seg // 2)
        add([[at(0, 0, -0.035), at(0, 0, -0.035), at(core * 1.12, a0, -0.004), at(core * 1.12, a1, -0.004)]], 4, 0.5, 0.5)
    count = (24, 16, 11)[close]
    for layer in range(2 if close < 2 else 1):
        for k in range(count):
            a = (k + layer * 0.5) * math.tau / count + r.normal(0, 0.05)
            long, wide = r.uniform(0.066, 0.092) * size * (1.12 if layer else 1.0), (0.0125, 0.017, 0.026)[close] * size * r.uniform(0.85, 1.2)
            tilt, bow, twist = r.normal(0.30 - 0.32 * layer, 0.14), r.normal(-0.25, 0.25), r.normal(0, 0.25)
            d = (u * math.cos(a) + v * math.sin(a)) * math.cos(tilt) + look * math.sin(tilt)
            w = np.cross(d, look)
            w = w / np.linalg.norm(w) * math.cos(twist) + look * math.sin(twist)
            root = at(core * 0.93, a, -0.002 - 0.004 * layer)
            steps = (0, 0.3, 0.68, 1.0) if close < 2 else (0, 0.55, 1.0)
            shape = (0.45, 1.0, 0.85, 0.0) if close < 2 else (0.6, 1.0, 0.0)
            line = [root + d * long * s + look * bow * long * s * s for s in steps]
            tone = r.uniform()
            for side in (-1, 1):
                rim = [p + w * wide * side * f - look * wide * 0.25 * f for p, f in zip(line, shape)]
                for i in range(len(steps) - 1):
                    add([[line[i], rim[i], rim[i + 1], line[i + 1]]], 2, [steps[i], steps[i], steps[i + 1], steps[i + 1]], tone)
    return np.array(q, "f8"), np.array(kind, "f4"), np.array(a_, "f4"), np.array(b_, "f4")


def colours(m):
    p = m.Paint("sunflowers")
    kind, a, b, own = p.sum("DIVIDE", p.number("kind"), 4.0), p.number("a"), p.number("b"), p.node("ShaderNodeObjectInfo").outputs["Random"]
    here = p.node("ShaderNodeTexCoord").outputs["Object"]
    veins = p.node("ShaderNodeTexNoise", here, None, 60.0, 5.0).outputs[0]
    leaf = p.mix(b, (0.060, 0.115, 0.024, 1), (0.150, 0.140, 0.036, 1))
    leaf = p.mix(1.0, leaf, p.ramp(veins, (0.35, 0.72), (0.65, 1.25)), "MULTIPLY")
    leaf = p.mix(p.ramp(a, (0.0, 0.5), (0.10, 0.0)), leaf, (0.150, 0.200, 0.075, 1))  # the pale rib down its middle
    petal = p.mix(p.ramp(a, (0.0, 0.75), (0.6, 0.0)), p.mix(b, (0.80, 0.50, 0.012, 1), (0.88, 0.62, 0.030, 1)), (0.70, 0.27, 0.008, 1))
    lines = p.node("ShaderNodeTexNoise", p.node("ShaderNodeCombineXYZ", p.sum("MULTIPLY", a, 1.2), p.sum("MULTIPLY", b, 90.0), p.sum("MULTIPLY", veins, 1.5)).outputs[0], None, 1.0, 3.0).outputs[0]
    petal = p.mix(1.0, petal, p.ramp(p.sum("ADD", p.sum("MULTIPLY", lines, 0.6), p.sum("MULTIPLY", veins, 0.4)), (0.36, (0.74, 0.66, 0.60)), (0.62, (1.08, 1.08, 1.05))), "MULTIPLY")
    far = p.sum("SQRT", p.sum("ADD", p.sum("MULTIPLY", a, a), p.sum("MULTIPLY", b, b)))
    seeds = p.node("ShaderNodeTexVoronoi", p.node("ShaderNodeCombineXYZ", a, b, 0.0).outputs[0], None, 22.0).outputs["Distance"]
    disc = p.ramp(far, (0.0, (0.090, 0.075, 0.020)), (0.30, (0.060, 0.034, 0.012)), (0.60, (0.040, 0.018, 0.008)), (0.82, (0.115, 0.050, 0.010)), (0.95, (0.360, 0.180, 0.014)))
    disc = p.mix(1.0, disc, p.ramp(seeds, (0.05, 1.7), (0.5, 0.45)), "MULTIPLY")
    c = p.mix(p.ramp(kind, (0.10, 0.0), (0.15, 1.0)), (0.105, 0.140, 0.050, 1), leaf)
    c = p.mix(p.ramp(kind, (0.36, 0.0), (0.40, 1.0)), c, petal)
    c = p.mix(p.ramp(kind, (0.60, 0.0), (0.65, 1.0)), c, disc)
    c = p.mix(p.ramp(kind, (0.86, 0.0), (0.90, 1.0)), c, (0.085, 0.130, 0.036, 1))
    c = p.tone(c, p.sum("ADD", 0.493, p.sum("MULTIPLY", own, 0.014)), 1.0, p.sum("ADD", 0.82, p.sum("MULTIPLY", own, 0.34)))
    p.put(c, p.body.inputs["Base Color"])
    p.body.inputs["Roughness"].default_value, p.body.inputs["Specular IOR Level"].default_value = 0.6, 0.3
    skin = p.node("ShaderNodeBump", 0.4)
    skin.inputs["Distance"].default_value = 0.006
    p.put(p.mix(p.ramp(kind, (0.60, 0.0), (0.65, 1.0)), veins, p.sum("MULTIPLY", p.sum("SUBTRACT", 0.6, seeds), 2.0)), skin.inputs["Height"])
    p.put(skin.outputs[0], p.body.inputs["Normal"])
    through = p.sum("MULTIPLY", 0.40, p.sum("SUBTRACT", 1.0, p.ramp(kind, (0.60, 0.0), (0.65, 1.0))))
    p.put(p.node("ShaderNodeMixShader", through, p.body.outputs[0], p.node("ShaderNodeBsdfTranslucent", c).outputs[0]).outputs[0], p.end)
    return p.m


def plants(m, close, material, count=9, along=1, apart=0.30):
    """Meshes of one plant, or of `along` of them standing in a row (x), for far off."""
    made = []
    for seed in range(count):
        r = np.random.default_rng(seed * 10 + close)
        parts = [plant(r, close) for _ in range(along)]
        points = np.concatenate([p[0] * r.normal(1, 0.05) + [(k - (along - 1) / 2) * apart, r.normal(0, 0.04), 0] for k, p in enumerate(parts)]).reshape(-1, 3)
        o = bpy.data.meshes.new(f"sunflower {close}")
        m.fill(o, points, np.arange(len(points)), np.arange(0, len(points), 4))
        for j, key in enumerate(("kind", "a", "b")):
            o.attributes.new(key, "FLOAT", "POINT").data.foreach_set("value", np.concatenate([p[j + 1] for p in parts]).ravel())
        o.update(calc_edges=True)
        o.materials.append(material)
        made.append(bpy.data.objects.new(o.name, o))
    print("sunflowers", close, len(points) // 4, "faces", flush=True)
    return made
