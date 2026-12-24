"""A walk under old wisteria in May: a long arbour of rough poles, twisted stems climbing it, and thousands of violet
chains hanging in the sun, with a green garden at the far end; at dusk paper lanterns are lit under them.

    python scripts/dev/places/assets.py 2k forest_floor leafy_grass bark_willow_02 bark_brown_02 mossy_rock grass_medium_01 grass_medium_02 \\
        grass_bermuda_01 tree_small_02 shrub_03 kloppenheim_06_puresky
    (and from ambientCG, 2K-JPG, unpacked beside them: LeafSet013 014)
    python scripts/dev/wisteria-walk-scene.py day /tmp/day.exr 2560 1600 192      (then night)
"""
import importlib
import importlib.util
import os
import sys

import numpy as np

here = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, here)


def beside(name):
    spec = importlib.util.spec_from_file_location(name, os.path.join(here, f"woods-{name}.py"))
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


trees, flowers = beside("trees"), beside("flowers")
flowers.trees = trees
woods, bpy = trees.woods, trees.bpy
kit, rng = woods.kit, woods.rng
m = importlib.import_module("meadows-kit")

light, out, width, height, samples = sys.argv[1], sys.argv[2], *map(int, sys.argv[3:6])
EYE, PITCH, HALF = 1.5, 5.0, 32.0
kit.start()
r = np.random.default_rng(23)
WIDE, HIGH, LONG = 1.95, 2.95, 44.0  # half the walk's width, the height of its roof, its length


def bend(y):
    """The walk is not quite straight."""
    return 0.9 * np.sin(np.asarray(y, float) / 26)


def land(x, y):
    x, y = np.asarray(x, float), np.asarray(y, float)
    way = np.clip((np.abs(x - bend(y)) - 0.85) / 0.25, 0, 1)
    rough = 0.03 * np.sin(x * 2.3 + 1.7 * np.sin(y * 1.2)) * np.sin(y * 1.9 + np.sin(x))
    return rough * way - 0.05 * (1 - way) + 0.0012 * np.maximum(y - 50, 0) ** 1.6


woods.ground(land, woods.surface("forest_floor", 1.6, 0.34, 0.55, (1, 0.93, 0.82), bump=0.015), "forest_floor", 1.6, 0.02, far=230, spread=1.0)

# the arbour: posts, rails and cross poles of rough chestnut, and what has climbed them for a hundred years
wood = woods.surface("bark_willow_02", 0.5, 0.55, 0.45, (1, 0.96, 0.9), bump=0.02, uv=True, own=0.3)
woods.whiten(wood, 0.55, 0.4, 0.5, (0.45, 0.55, 0.26), "mossy_rock", (0.1, -0.2, 0.9))
vine = woods.surface("bark_brown_02", 0.45, 0.42, 0.5, (1, 0.93, 0.86), bump=0.03, uv=True, own=0.3)


def limbs(name, lines, bark, sides=16):
    """Poles and stems: (points, thicknesses) each, as one mesh in bark."""
    made = [trees.tube(np.asarray(p, float), np.asarray(w, float), sides, 0.5) for p, w in lines]
    start = np.cumsum([0] + [len(t[0]) for t in made[:-1]])
    o = woods.quads(name, np.concatenate([t[0] for t in made]), np.concatenate([t[1] + s for t, s in zip(made, start)]), np.concatenate([t[2] for t in made]))
    o.data.materials.append(bark)


def pole(a, b, thick, steps=14):
    t = np.linspace(0, 1, steps)[:, None]
    line = np.asarray(a, float) * (1 - t) + np.asarray(b, float) * t + np.cumsum(r.normal(0, 0.005, (steps, 3)), 0)
    return line, thick * (1.08 - 0.16 * t[:, 0]) * r.uniform(0.94, 1.06, steps)


poles, stems = [], []
stand = np.arange(1.2, LONG, 2.5)
for y in stand:
    y = y + r.normal(0, 0.06)
    for side in (-1, 1):
        x = float(bend(y)) + side * WIDE
        z = float(land(x, y))
        poles.append(pole((x + r.normal(0, 0.03), y, z - 0.2), (x + r.normal(0, 0.04), y, HIGH + 0.05), r.uniform(0.055, 0.075)))
        turn, thick = r.uniform(0, 6), r.uniform(0.035, 0.085)
        for one in range(int(r.integers(1, 4))):  # stems wound round the post and round each other
            t = np.linspace(0, 1, 60)
            a = turn + one * 2.2 + t * r.uniform(4, 9)
            away = 0.075 + thick * 0.6 + 0.25 * np.exp(-t * 14) + 0.03 * np.sin(t * 17 + one)
            line = np.stack([x + away * np.cos(a), y + away * np.sin(a), z - 0.1 + t * (HIGH + 0.25 - z)], -1)
            stems.append((line, thick * (0.55 if one else 1) * (1.25 - 0.55 * t + 0.10 * np.sin(t * 40 + one * 2))))
    poles.append(pole((float(bend(y)) - WIDE - 0.35, y, HIGH + 0.08), (float(bend(y)) + WIDE + 0.35, y, HIGH + 0.10), 0.055))
for x in (-WIDE, -WIDE * 0.36, WIDE * 0.36, WIDE):
    for y in np.arange(0, LONG - 3, 5.0):
        poles.append(pole((float(bend(y)) + x, y - 0.2, HIGH + 0.17), (float(bend(y + 5)) + x, y + 5.2, HIGH + 0.18), 0.045))
for _ in range(150):  # and along the roof
    y0, x0 = r.uniform(0, LONG - 5), r.uniform(-WIDE, WIDE)
    t = np.linspace(0, 1, 40)
    y = y0 + t * r.uniform(2, 6)
    x = np.clip(x0 + np.cumsum(r.normal(0, 0.05, 40)), -WIDE - 0.2, WIDE + 0.2)
    stems.append((np.stack([bend(y) + x, y, HIGH + 0.20 + 0.06 * np.sin(t * 13 + x0)], -1), r.uniform(0.008, 0.026) * (1.1 - 0.5 * t)))
limbs("poles", poles, wood)
limbs("stems", stems, vine, 12)

# the flowers: chain by chain from the roof, longest in the middle, thinner toward the open sides
kinds = flowers.chains(r, 10)
n = 9500
y = r.uniform(0.9, LONG, n)
x = r.uniform(-WIDE - 0.45, WIDE + 0.45, n)
thick = 0.62 + 0.38 * np.sin(x * 2.3 + 1.4 * np.sin(y * 0.9)) * np.sin(y * 1.7 + np.sin(x * 1.8))
ok = (r.uniform(size=n) < np.clip(thick, 0.12, 1)) & ((np.abs(x) > 0.7) | (y > 2.6))
x, y = x[ok], y[ok]
kit.scatter("chains", kinds, np.stack([bend(y) + x, y, HIGH + r.uniform(0.0, 0.22, len(x)) - 0.10 * np.cos(x / WIDE * 1.4)], -1), r.uniform(0.65, 1.25, len(x)), [1] * len(kinds), 0.05)
n = 2600  # curtains down both sides
y, side, low = r.uniform(1.5, LONG, n), r.choice([-1, 1], n), r.uniform(0, 1, n) ** 1.7
ok = r.uniform(size=n) < 0.25 + 0.75 * (np.sin(y * 1.1 + side) > -0.2)
y, side, low = y[ok], side[ok], low[ok]
kit.scatter("curtains", kinds, np.stack([bend(y) + side * (WIDE + r.uniform(0.02, 0.35, len(y))), y, HIGH - low * 1.1], -1), r.uniform(0.6, 1.1, len(y)), [1] * len(kinds), 0.05)

# young leaves above and between
leaf = [(trees.leaves("LeafSet013", 0.07, 0.03), trees.sheet("LeafSet013", 1.0, 0.9, 0.6, 0.50, 0.015, 0.3), 3), (trees.leaves("LeafSet014", 0.055, 0.04), trees.sheet("LeafSet014", 0.8, 0.95, 0.6, 0.485), 2)]
sprigs = trees.herbs("sprig", r, leaf[:1], 6, (14, 30), (0.02, 0.22), 0.4) + trees.herbs("sprout", r, leaf[1:], 4, (10, 20), (0.02, 0.18), 0.35)
n = 6500
y, x = r.uniform(0.5, LONG + 0.5, n), r.uniform(-WIDE - 0.5, WIDE + 0.5, n)
kit.scatter("leaves", sprigs, np.stack([bend(y) + x, y, HIGH + r.uniform(0.02, 0.35, n)], -1), r.uniform(0.7, 1.3, n), [1] * len(sprigs), 0.5)
n = 900
y, side = r.uniform(1.5, LONG, n), r.choice([-1, 1], n)
kit.scatter("leaves beside", sprigs, np.stack([bend(y) + side * (WIDE + r.uniform(0, 0.3, n)), y, r.uniform(1.2, HIGH, n)], -1), r.uniform(0.5, 1.0, n), [1] * len(sprigs), 0.9)

# paper lanterns, hung along both sides between the chains; by night they are lit
paper = bpy.data.materials.new("paper")
paper.use_nodes = True
skin = paper.node_tree.nodes["Principled BSDF"]
skin.inputs["Base Color"].default_value, skin.inputs["Roughness"].default_value = (0.74, 0.70, 0.60, 1), 0.8
black = bpy.data.materials.new("lacquer")
black.use_nodes = True
black.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0.012, 0.010, 0.010, 1)
if light == "night":
    skin.inputs["Emission Color"].default_value, skin.inputs["Emission Strength"].default_value = (1.0, 0.46, 0.13, 1), 0.55
for k, y in enumerate(np.arange(5.4, LONG - 2, 4.9)):
    x, z, s = float(bend(y)) + (1 if k % 2 else -1) * r.uniform(1.18, 1.32), r.uniform(1.98, 2.12), np.linspace(-1, 1, 61)
    round_ = 0.125 * np.sqrt(np.clip(1 - (s * 0.88) ** 2, 0, 1)) * (1 - 0.035 * np.abs(np.sin(s * np.pi * 7.5)))
    for name, line, wide, what in (("lantern", s * 0.145, round_, paper), ("lantern cap", 0.145 + 0.012 * s, np.full(61, 0.066), black), ("lantern foot", -0.145 + 0.010 * s, np.full(61, 0.062), black), ("lantern cord", 0.15 + (s + 1) / 2 * (HIGH - z), np.full(61, 0.0025), black)):
        v, f, _ = trees.tube(np.stack([0 * s + x, 0 * s + y, line + z], -1), wide, 28, 1.0)
        o = woods.quads(name, v, f)
        o.data.materials.append(what)
        o.visible_shadow = what is not paper  # its own flame shines through it
    if light == "night":
        lamp = bpy.data.lights.new("flame", "POINT")
        lamp.energy, lamp.color, lamp.shadow_soft_size = 5.0, (1.0, 0.50, 0.18), 0.13
        o = bpy.data.objects.new("flame", lamp)
        o.location = (x, y, z)
        bpy.context.scene.collection.objects.link(o)

# fallen flowers on the path, grass at its edges, a garden round it
petals = [flowers.painted(f"fallen {k}", [flowers.pea(r)[k % 3]], bpy.data.materials["wisteria"]) for k in range(9)]
woods.strew("fallen", petals, land, 90000, (-3, 3, 1.2, 40), (0.8, 1.2), None, lambda x, y: np.clip(0.35 + 0.5 * np.sin(x * 2.2 + 1.5 * np.sin(y * 0.8)) * np.sin(y * 1.1 + x) + 0.5 * np.clip((np.abs(x - bend(y)) - 0.4) / 0.6, 0, 1), 0.06, 1), -0.012, 1.2)
green = dict(hue=0.505, sat=0.95, value=1.6, through=0.5)
blade, tuft, broad = m.leaves("grass_medium_01", **green), m.leaves("grass_medium_02", **green), m.leaves("grass_bermuda_01", hue=0.505, value=1.5)
for start, end, wide, lod, thin, big in ((1.2, 9, 0.35, 0, 1.0, 0.9), (9, 50, 0.9, 1, 0.8, 1.0), (50, 140, 4.5, 2, 0.45, 1.3)):
    x, y = m.places(start, end, wide * 1.15, 44, wide)
    ok = (np.abs(x - bend(y)) > 0.95 + wide * 0.6) | (y > LONG + 2)
    mixes = [(m.plants("grass_medium_01", rf"01_(large|mid)_._LOD{lod}"), blade, 40 * thin, 0.7 * big, 1.3 * big), (m.plants("grass_medium_01", rf"01_tall_._LOD{lod}"), blade, 40 * thin, 0.6 * big, 1.2 * big),
             (m.plants("grass_medium_02", r"02_[cde]$"), tuft, 6 * thin, 0.6 * big, 1.1 * big, 0.5), (m.plants("grass_bermuda_01", r"01_medium"), broad, 70 * thin, 1.3 * big, 2.5 * big)]  # fmt: skip
    m.spread(f"grass {lod}", [m.patch("grass", mixes, wide, seed=k) for k in range(3)], x[ok], y[ok], land, 1.0, None, 0.01, wide=wide * 0.7)
bush = [o for k in ("03",) for o in woods.every(f"shrub_{k}", "LOD1")]
m.freshen(bush, 0.495, 0.95, 1.3)
woods.strew("shrubs", bush, land, 5200, (-70, 70, 5, 120), (0.9, 2.8), None, lambda x, y: np.clip((np.abs(x - bend(y)) - 4.5) / 4, 0, 1) + (np.asarray(y) > LONG + 22), 0.03, 0.1)
tall = [o for o in woods.every("tree_small_02", "LOD1")]
m.freshen(tall, 0.495, 0.95, 1.2)
p = np.stack([rng.uniform(-130, 130, 5200), rng.uniform(10, 210, 5200)], -1)
p = p[((np.abs(p[:, 0] - bend(p[:, 1])) > 15) & (rng.uniform(size=len(p)) < 0.35)) | (p[:, 1] > LONG + 26)]
top = max(o.dimensions.z for o in tall)
kit.scatter("garden trees", tall, np.stack([p[:, 0], p[:, 1], land(p[:, 0], p[:, 1]) - 0.2], -1), rng.uniform(5, 13, len(p)) / top, [1] * len(tall), 0.04)

if light == "night":
    woods.evening((0.026, 0.034, 0.060), (0.060, 0.056, 0.082))  # the end of dusk: the lanterns are lit
else:
    kit.sky("kloppenheim_06_puresky", 58, 40, 0.0, (1, 1, 1), 1.0)
    woods.lamp(58, 40, 42, (1, 0.90, 0.76), 0.5)
woods.corner()
woods.steady()
woods.lens(HALF, 6, 2.2)
kit.render(out, width, height, samples, EYE, PITCH, HALF)
