"""Cloud forest: tree ferns and mossy trees on both sides of a steep ravine, high on the wet side of the Andes in Ecuador,
with the clouds going through it. The slopes and the trees are ours, grown leaf by leaf. The fog moves, so the site draws it.

    python scripts/dev/places/assets.py 2k mossy_rock kloofendal_misty_morning_puresky
    python scripts/dev/cloud-forest-scene.py day /tmp/day.exr 2560 1600 96
    LACE=9:10:1190 python scripts/dev/heights-sky.py /tmp/day.exr /tmp/d.exr <assets>/kloofendal_misty_morning_puresky.hdr -6 27 0 20 0.8 1,1,1 0.6
    LACE=1 PLACE_DUSK=1 python scripts/dev/places/plate.py cloud-forest /tmp/d.exr /tmp/d.exr 9 -6 27 1.6 0.5

In a cloud the light comes from everywhere alike, at noon and at dusk: one picture serves for both.
"""
import importlib
import math
import os
import sys

import bpy
import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
h = importlib.import_module("heights-kit")
kit, smooth, patches, rng = h.kit, h.smooth, h.patches, h.rng
EYE, PITCH, HALF = float(os.environ.get("EYE", 9)), float(os.environ.get("PITCH", -6)), 27.0
kit.start()


class Ravine:
    """x right, y ahead, metres. We stand on its near side: it falls away before us and comes up again beyond."""

    bumps = staticmethod(lambda x, y: 0.0)

    def at(self, x, y, order=1):
        x, y = np.asarray(x, "f8"), np.asarray(y, "f8")
        bank = 0.75 * np.maximum(-x - 3 - 0.10 * y, 0) * smooth(16, 40, y) * smooth(170, 90, y)  # on the left it stays high
        y = y + 0.42 * x + 9 * patches(x, y, 90, 21) * smooth(20, 80, y)  # it runs from the left before us to the right beyond
        soft = lambda v, s: s * np.logaddexp(0, v / s)  # noqa: E731
        near = -44 * smooth(3, 105, y)
        over = 0.66 * soft(y - 135, 12) - 1.1 * soft(y - 330, 24)
        last = 0.95 * soft(y - 560, 30) - 0.95 * soft(y - 900, 40)
        return bank + near + over + last + 2.6 * patches(x, y, 40, 22) * smooth(12, 50, y) + 0.5 * patches(x, y, 9, 23) * smooth(4, 14, y)


land = Ravine()
floor = h.ground(land, "floor", 60, HALF, "mossy_rock", 5.0, (0.20, 0.45), (0.80, 1.0, 0.50), tall=0.4, near=1.5, wide=1.3)
p = h.Paint("slopes")
c = p.mix(p.ramp(p.noise((3, 3, 3), 6, 0.7, 4), 0.3, 0.7), (0.012, 0.018, 0.007), (0.040, 0.058, 0.018))
p.finish(c, p.sum("MULTIPLY", 0.6, p.noise(2.4, 5, 0.6, 5)), 0.95, 0.5)
Y, U = np.meshgrid(np.geomspace(40, 1000, int(900 / h.fine)), np.linspace(-1, 1, int(900 / h.fine)) * 1.15 * math.tan(math.radians(HALF)), indexing="ij")
slopes = h.sheet("slopes", np.stack([U * Y, Y, land.at(U * Y, Y) - 0.4], -1))
slopes.data.materials.append(p.m)


def frond(root, turn, rise, long, droop, wide, twist):
    """One leaf of a tree fern as quads: a bowed rib, some forty pairs of side leaves on it, and on both edges of each of
    those its own small leaflets, so that light comes through it as through lace."""
    n = 44
    s = np.linspace(0.10, 1, n) ** 0.92
    along, side, up = np.array([math.cos(turn), math.sin(turn), 0]), np.array([-math.sin(turn), math.cos(turn), 0]), np.array([0, 0, 1.0])
    line = lambda t: root + long * (t * math.cos(rise))[:, None] * along + long * (t * math.sin(rise) - droop * t**2.2)[:, None] * up + long * (twist * t**2)[:, None] * side  # noqa: E731
    rib, ahead = line(s), line(s + 0.02) - line(s)
    ahead /= np.linalg.norm(ahead, axis=1, keepdims=True)
    normal = np.cross(ahead, side)
    normal /= np.linalg.norm(normal, axis=1, keepdims=True)
    reach = long * wide * np.sin(np.pi * np.clip(s * 0.90 + 0.10, 0, 1)) ** 0.75
    slim = np.linspace(0.013, 0.005, n)[:, None]  # the stalk, two ribbons across each other, so that it is seen from every side
    quads = [np.stack([rib[:-1] - a[:-1] * slim[:-1], rib[:-1] + a[:-1] * slim[:-1], rib[1:] + a[1:] * slim[1:], rib[1:] - a[1:] * slim[1:]], 1) for a in (np.repeat(side[None], n, 0), normal)]
    bare = line(np.linspace(0, s[0], 6))  # its stalk, thick where it leaves the stem
    fat = np.linspace(0.030, 0.012, 6)[:, None]
    for across in (side, normal[0]):
        quads.append(np.stack([bare[:-1] - across * fat[:-1], bare[:-1] + across * fat[:-1], bare[1:] + across * fat[1:], bare[1:] - across * fat[1:]], 1))
    k = 17
    u = (np.arange(k) + 0.5) / k
    for sign in (-1, 1):
        r = reach * rng.uniform(0.82, 1.08, n) * (rng.random(n) > 0.03)
        tip = side * sign + ahead * rng.uniform(0.25, 0.50, n)[:, None]
        tip /= np.linalg.norm(tip, axis=1, keepdims=True)
        hang = rng.uniform(0.10, 0.40, n)[:, None, None] * (u**2)[None, :, None] * np.array([0, 0, -1.0])
        mid = rib[:, None] + r[:, None, None] * (u[None, :, None] * tip[:, None] + hang)
        size = (r[:, None] * 0.125 * (1 - u[None] ** 1.7) + 0.008)[..., None]
        thin = ahead * 0.0035
        end = mid[:, -1]
        quads.append(np.stack([rib - thin, rib + thin, end + thin * 0.5, end - thin * 0.5], 1))
        for edge in (-1, 1):
            out = (ahead[:, None] * edge + tip[:, None] * 0.45) * size
            half = tip[:, None] * (r[:, None, None] / k * 0.56)
            lift = rng.normal(0, 0.18, (n, k, 1)) * size * normal[:, None]
            quads.append(np.stack([mid - half, mid + half, mid + out + half * 0.35 + lift, mid + out - half * 0.55 + lift], 2).reshape(-1, 4, 3))
    return np.concatenate(quads)


def treeferns(each=30, low=False):
    """A dark shaggy stem, on it a wide umbrella of lacy fronds, the youngest upright, the oldest brown and hanging."""
    RINGS, ROUND = 190, 26
    trees = importlib.import_module("heights_trees")
    fresh, _ = trees._leafed("tree fern", ((0.050, 0.092, 0.020), (0.072, 0.118, 0.026), (0.036, 0.074, 0.020), (0.090, 0.128, 0.034)), 0.38)
    dead, _ = trees._leafed("dead fern", ((0.036, 0.031, 0.019), (0.060, 0.050, 0.030), (0.048, 0.044, 0.024)), 0.15)
    shag = bpy.data.materials.new("stem")
    shag.use_nodes = True
    nodes, link = shag.node_tree.nodes, shag.node_tree.links.new
    where, long, fibre, tone = (nodes.new("ShaderNode" + k) for k in ("TexCoord", "Mapping", "TexNoise", "ValToRGB"))
    long.inputs["Scale"].default_value = (16, 16, 3.0)  # hanging roots, matted, with moss on them
    fibre.inputs["Scale"].default_value, fibre.inputs["Detail"].default_value, fibre.inputs["Roughness"].default_value = 1.6, 8, 0.72
    tone.color_ramp.elements[0].position, tone.color_ramp.elements[0].color = 0.36, (0.010, 0.008, 0.005, 1)
    tone.color_ramp.elements[1].position, tone.color_ramp.elements[1].color = 0.70, (0.046, 0.050, 0.022, 1)
    tone.color_ramp.elements.new(0.55).color = (0.030, 0.022, 0.012, 1)
    link(where.outputs["Object"], long.inputs[0])
    link(long.outputs[0], fibre.inputs["Vector"])
    link(fibre.outputs[0], tone.inputs[0])
    link(tone.outputs[0], nodes["Principled BSDF"].inputs["Base Color"])
    nodes["Principled BSDF"].inputs["Roughness"].default_value = 0.95
    out = []
    for t in range(each):
        tall = rng.uniform(1.2, 7.5) if t % 4 else rng.uniform(5.5, 8.5)
        tall = 0.12 if low else tall
        lean, bow = rng.normal(0, 0.09, 2) * tall, rng.uniform(1.3, 2.6)
        top = np.array([lean[0], lean[1], tall])
        reach, open_ = rng.uniform(1.6, 3.4), rng.uniform(0.55, 1.25)
        reach = rng.uniform(0.7, 1.5) if low else reach
        leaves, brown = [], []
        count = rng.integers(9, 27)
        for k in range(count):
            old = k / count  # they come out of the middle one after another, and sink as they age
            leaves.append(frond(top - [0, 0, 0.10 + 0.12 * old], 2.4 * k + rng.normal(0, 0.2), rng.normal(1.15, 0.10) - 1.05 * old * open_, reach * rng.uniform(0.82, 1.1) * (0.72 + 0.28 * smooth(0, 0.35, old)), rng.uniform(0.30, 0.62) + 0.22 * old, rng.uniform(0.15, 0.20), rng.normal(0, 0.10)))
        for k in range(0 if low else rng.integers(0, 12)):
            brown.append(frond(top - [0, 0, 0.12], rng.uniform(0, math.tau), rng.uniform(-0.5, 0.2), reach * rng.uniform(0.32, 0.62), rng.uniform(1.0, 1.7), rng.uniform(0.09, 0.15), rng.normal(0, 0.2)))
        z, a = np.meshgrid(np.linspace(0, 1, RINGS), np.arange(ROUND) / ROUND * math.tau, indexing="ij")
        rough = rng.normal(size=z.shape)
        rough = sum(np.roll(rough, j, 0) for j in range(7)) / 2.6  # roots that run down it
        r = (0.075 - 0.012 * z + 0.09 * np.exp(-z * tall * 1.6) + 0.035 * smooth(tall - 0.9, tall, z * tall)) * (1 + 0.08 * rough + 0.28 * (rng.random(z.shape) > 0.96)) * rng.uniform(0.85, 1.25)
        r = r * np.sqrt(np.clip((1.0 - z) * tall / 0.12, 0, 1))  # its top is a round bud
        stem = np.stack([lean[0] * z**bow + r * np.cos(a), lean[1] * z**bow + r * np.sin(a), z * tall], -1).reshape(-1, 3)
        i = np.arange(RINGS * ROUND).reshape(RINGS, ROUND)
        faces = np.stack([i[:-1], np.roll(i, -1, 1)[:-1], np.roll(i, -1, 1)[1:], i[1:]], -1).reshape(-1, 4)
        parts, start = [np.concatenate(leaves)] + ([np.concatenate(brown)] if brown else []), len(stem)
        verts, every, which = [stem], [faces], [np.full(len(faces), 2)]
        for j, q in enumerate(parts):
            verts.append(q.reshape(-1, 3))
            every.append(np.arange(len(q) * 4).reshape(-1, 4) + start)
            which.append(np.full(len(q), j))
            start += len(q) * 4
        m = bpy.data.meshes.new(f"tree fern {t:02d}")
        m.from_pydata(np.concatenate(verts).tolist(), [], np.concatenate(every).tolist())
        for one in (fresh, dead, shag):
            m.materials.append(one)
        m.polygons.foreach_set("material_index", np.concatenate(which).astype("i4"))
        m.update()
        out.append(bpy.data.objects.new(f"tree fern {t:02d}", m))
    return out


ferns = treeferns()
moss = ((0.036, 0.062, 0.018), (0.060, 0.092, 0.026), (0.092, 0.118, 0.040), (0.048, 0.076, 0.034))
dark = ((0.018, 0.036, 0.013), (0.030, 0.052, 0.018), (0.024, 0.042, 0.022))
silver = ((0.085, 0.110, 0.066), (0.105, 0.128, 0.082), (0.070, 0.098, 0.054))  # cecropia: leaves white beneath
bark = (0.050, 0.046, 0.030, 1)  # all moss and lichen
sorts = [
    (h.canopy("mossy", moss, tall=13, wide=0.36, each=12, leaves=26000, leaf=0.17, deep=1.5, flat=0.8), 30),
    (h.canopy("dark", dark, tall=15, wide=0.32, each=9, leaves=26000, leaf=0.16, deep=1.9, flat=0.9), 26),
    (h.canopy("low", moss, tall=6.5, wide=0.55, each=9, leaves=15000, leaf=0.13, deep=2.0, flat=0.9), 24),
    (h.canopy("open", dark, tall=17, wide=0.38, each=6, leaves=11000, leaf=0.18, deep=0.7, flat=0.5), 9),
    (h.canopy("silver", silver, tall=14, wide=0.34, each=5, leaves=5200, leaf=0.34, deep=1.1, flat=0.7), 4),
]
kinds = [t for some, _ in sorts for t in some]
shares = [share / len(some) for some, share in sorts for _ in some]
kinds += ferns
shares += [26 / len(ferns)] * len(ferns)
for one in kinds:
    for m in one.data.materials:
        if m.name.endswith(" bark"):
            m.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = bark
for k, one in enumerate(kinds):
    one.name = f"{k:03d} {one.name}"


def size(x, y):
    return np.clip(1 + 0.22 * patches(x, y, 35, 6), 0.55, 1.5)


for name, start, end, apart in (("near", 78, 130, 3.0), ("beyond", 130, 420, 3.7), ("last", 420, 960, 8.0)):
    grown = h.grow(land, name, kinds, shares, start, end, apart, 0.6, 1.2, HALF, EYE, lambda x, y, z: 0.75 + 0.25 * smooth(-0.6, 0.4, patches(x, y, 28, 8)), 16, 0.3, 0.06, wide=0.62)
    if grown:
        h.slim(grown, 0.8, 1.3, size)
h.grow(land, "trees half in the fog", kinds, shares, 44, 80, 5.5, 0.6, 1.05, HALF, EYE, lambda x, y, z: smooth(-0.5, 0.6, patches(x, y, 45, 12) - 0.015 * (x + 10)) * 0.8, 16, 0.3, 0.06, wide=0.62)
h.grow(land, "ferns before us", ferns, [1] * len(ferns), 27, 130, 2.2, 0.5, 1.5, HALF, EYE, lambda x, y, z: smooth(-0.5, 0.8, patches(x, y, 20, 9)) * 0.75, 8, 0.2, 0.05, wide=0.62)
low = treeferns(9, True)
h.grow(land, "undergrowth", low, [1] * 9, 4, 85, 0.66, 0.6, 1.7, HALF, EYE, lambda x, y, z: 0.8 + 0 * x, 3, 0.03, 0.12, wide=0.7)

bushes = [t.copy() for t in sorts[2][0][:5]]
h.grow(land, "bushes on the bank", bushes, [1] * 5, 12, 95, 1.9, 0.18, 0.5, HALF, EYE, lambda x, y, z: smooth(-0.3, 0.8, patches(x, y, 11, 14)) * 0.8, 3, 0.1, 0.15, wide=0.7)

kit.sky("kloofendal_misty_morning_puresky", 35, 48, 1.6, (1, 0.97, 0.90), 1.9)
scene = bpy.context.scene  # how far every dot is on the average of all it shows: the fog needs it at the edges of the leaves
scene.view_layers[0].use_pass_mist = True
scene.world.mist_settings.start, scene.world.mist_settings.depth, scene.world.mist_settings.falloff = 10, 1190, "INVERSE_QUADRATIC"
h.shoot(EYE, PITCH, HALF, clear=True)
