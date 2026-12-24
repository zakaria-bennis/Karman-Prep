"""Silvery lupine, grown in code since no free scan of one exists: a spike of small pea flowers in whorls, dark buds at its
tip, over fans of narrow gray-green leaves.

    lupine = importlib.import_module("meadows-lupine")
    kinds, material = lupine.plants(m), lupine.colours(m)
"""
import math

import numpy as np


class Grown:
    """What the kit's `patch` needs of a plant."""

    def __init__(self, quads, uv):
        self.co = quads.reshape(-1, 3).astype("f4")
        self.corners = np.arange(len(self.co), dtype="i4")
        self.starts = np.arange(0, len(self.co), 4, dtype="i4")
        self.uv = uv.astype("f4").ravel()
        self.high = float(self.co[:, 2].max())


def blade(root, along, wide, up, fold=0.0):
    """A pointed leaf or petal: two quads along its middle, folded."""
    along, up = np.asarray(along, "f8"), np.asarray(up, "f8")
    side = np.cross(along, up)
    side *= wide / max(np.linalg.norm(side), 1e-9)
    lift = up / np.linalg.norm(up) * wide * fold
    middle, tip = root + along * 0.55, root + along
    return [[root, middle + side + lift, tip, middle], [root, middle, tip, middle - side + lift]]


def plant(seed, few=False):
    r = np.random.default_rng(seed)
    quads, marks = [], []

    def add(new, u, v):
        for q in new:
            quads.append(q)
            marks.append([(u, v)] * 4)

    for _ in range(int(r.integers(1, 4))):  # spikes
        tall, lean = r.uniform(0.32, 0.52), r.normal(0, 0.10, 2)
        foot = np.array([*r.normal(0, 0.025, 2), 0.0])
        at = lambda t: foot + np.array([lean[0] * t * t, lean[1] * t * t, 1.0 * t]) * tall  # noqa: B023, E731
        for k in range(4):
            a, b = at(k / 4), at((k + 1) / 4)
            for w in (np.array([0.0026, 0, 0]), np.array([0, 0.0026, 0])):
                add([[a - w, a + w, b + w, b - w]], 0.1, 0.35)
        start, whorls = r.uniform(0.48, 0.60), 7 if few else 13
        for k in range(whorls):
            t = start + (1 - start) * k / (whorls - 1)
            young = max((t - 0.86) / 0.14, 0)
            size = (0.022 if few else 0.0165) * (1 - 0.55 * (k / whorls) ** 2)
            for j in range(4 if few else 6):
                a = j * math.tau / (4 if few else 6) + k * 0.55 + r.normal(0, 0.12)
                out = np.array([math.cos(a), math.sin(a), 0.35 + young * 1.6])
                out /= np.linalg.norm(out)
                root = at(t) + out * 0.003 + [0, 0, r.normal(0, 0.003)]
                add(blade(root, out * size, size * 0.42, [0, 0, 1], 0.5), 0.9, 0.95 - 0.5 * young - r.uniform(0, 0.25))
                if not few:
                    add(blade(root, (out * 0.75 + [0, 0, 0.6]) * size, size * 0.40, out, -0.3), 0.9, 0.80 - 0.5 * young - r.uniform(0, 0.25))
    for _ in range(5 if few else 9):  # fans of leaves
        a, stalk = r.uniform(0, math.tau), r.uniform(0.09, 0.24)
        top = np.array([math.cos(a) * stalk * 0.6, math.sin(a) * stalk * 0.6, stalk])
        w = np.array([-math.sin(a), math.cos(a), 0]) * 0.0014
        add([[-w, w, top + w, top - w]], 0.1, 0.3)
        turn, tilt, n = r.uniform(0, math.tau), r.normal(0, 0.3, 2), 6 if few else 8
        for j in range(n):
            b = turn + j * math.tau / n
            d = np.array([math.cos(b), math.sin(b), 0.25 + tilt[0] * math.cos(b) + tilt[1] * math.sin(b)])
            add(blade(top, d * r.uniform(0.032, 0.05), 0.0052, [0, 0, 1], 0.5), 0.1, r.uniform(0.35, 0.95))
    return Grown(np.array(quads, "f8"), np.array(marks, "f8"))


def plants(m, few=False):
    return [plant(k, few) for k in range(6)]


BLUE = ((0.055, 0.045, 0.190), (0.135, 0.115, 0.520), (0.330, 0.290, 0.760))
SCARLET = ((0.200, 0.030, 0.010), (0.620, 0.060, 0.015), (0.800, 0.150, 0.040))  # the same spike, shorter: Indian paintbrush


def colours(m, tones=BLUE):
    p = m.Paint("lupine")
    uv = p.node("ShaderNodeSeparateXYZ", p.node("ShaderNodeUVMap").outputs[0]).outputs
    own = p.number("own")
    leaf = p.ramp(uv[1], (0.3, (0.070, 0.110, 0.038)), (1.0, (0.140, 0.200, 0.085)))
    bloom = p.ramp(uv[1], (0.25, tones[0]), (0.6, tones[1]), (0.95, tones[2]))
    c = p.mix(p.ramp(uv[0], (0.4, 0.0), (0.6, 1.0)), leaf, bloom)
    c = p.tone(c, p.sum("ADD", 0.48, p.sum("MULTIPLY", own, 0.045)), 0.92, p.sum("ADD", 0.7, p.sum("MULTIPLY", own, 0.6)))
    p.put(c, p.body.inputs["Base Color"])
    p.body.inputs["Roughness"].default_value, p.body.inputs["Specular IOR Level"].default_value = 0.75, 0.2
    through = p.node("ShaderNodeBsdfTranslucent", c)
    both = p.node("ShaderNodeMixShader", 0.35, p.body.outputs[0], through.outputs[0])
    p.put(both.outputs[0], p.end)
    return p.m
