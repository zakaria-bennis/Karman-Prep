"""The Texas Hill Country in the first week of April: drifts of bluebonnets over a pasture that dips and climbs, live oaks
standing apart from each other, pale limestone in the grass, and low hills dark with cedar.

    python dev/texas-scene.py <day|night> out.exr 2560 1600 192

SUN_LEFT, SUN_HIGH, EYE, PITCH, HALF, SHIFT: other light and another camera, for trying.
"""
import importlib
import importlib.util
import math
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
kit = woods.kit
m = importlib.import_module("meadows-kit")


def given(name, usual):
    return float(os.environ.get(name, usual))


light, out, width, height, samples = sys.argv[1], sys.argv[2], *map(int, sys.argv[3:6])
EYE, PITCH, HALF, SHIFT = given("EYE", 1.75), given("PITCH", 3.5), given("HALF", 31), given("SHIFT", 0)
kit.start()


def land(x, y):
    """A shallow draw below the eye, a long easy slope beyond it, and two lines of hills."""
    x, y = np.asarray(x, float) + SHIFT, np.asarray(y, float)
    rough = 0.05 * np.sin(x * 0.9 + 1.5 * np.sin(y * 0.6)) * np.sin(y * 0.8 + np.sin(x * 0.5))
    draw = -1.7 * np.exp(-(((y - 38 - 0.12 * x) / 24) ** 2))
    climb = 0.020 * np.maximum(y - 45, 0) * (1 + 0.35 * np.sin(x / 70 + 0.9)) * np.clip((420 - y) / 200, 0.25, 1)
    first = np.clip((y - 330) / 300, 0, 1) ** 1.4 * (20 + 13 * np.sin(x / 150 + 0.4) + 6 * np.sin(x / 61 + 2.0))
    second = np.clip((y - 900) / 700, 0, 1) ** 1.3 * (46 + 24 * np.sin(x / 330 + 2.4) + 9 * np.sin(x / 120))
    return rough + draw + climb + first + second


soil = woods.surface("red_laterite_soil_stones", 1.9, 1.35, 0.35, (1.0, 0.94, 0.82), bump=0.025)
woods.ground(land, soil, "red_laterite_soil_stones", 1.9, 0.045, far=2400, spread=1.0)

# ---- the bluebonnet: whorls of pea flowers up a silky stem, the youngest at the top still white, over palms of five leaflets
petal, green = flowers.silk("bluebonnet", 0.42, 0.2), flowers.silk("bluebonnet leaf", 0.42, 0.4)


def flower(r, wide, blue, fresh):
    """One flower, looking along z: the banner behind with its white patch, the full wings before it."""
    made = []
    t, v = np.meshgrid(np.linspace(0, 1, 5), np.linspace(-1, 1, 5), indexing="ij")
    half = 0.52 * np.sin(np.pi * np.clip(t * 0.80 + 0.12, 0, 1)) ** 0.6
    x, y = v * half, t * 0.95
    z = -0.26 * t**2 - 0.42 * x**2 + 0.10 * t
    spot = np.exp(-(((t - 0.52) / 0.26) ** 2) - (v / 0.55) ** 2)[..., None] * (0.92 if fresh else 0.35)
    white = np.array([0.80, 0.80, 0.84]) if fresh else np.array([0.55, 0.16, 0.36])  # it reddens once a bee has been
    made.append((np.stack([x, y, z], -1).reshape(-1, 3) * wide, flowers.sheet_of(5, 5), (blue * (1 - spot) + white * spot).reshape(-1, 3)))
    t, v = np.meshgrid(np.linspace(0, 1, 4), np.linspace(-1, 1, 4), indexing="ij")
    for side in (-1, 1):
        x = side * (0.04 + 0.27 * np.sin(np.pi * np.clip(t * 0.9, 0, 1)))
        y, z = 0.04 - 0.20 * t + 0.30 * v * np.sin(np.pi * np.clip(t * 0.85 + 0.12, 0, 1)) ** 0.7, 0.05 + 0.66 * t
        made.append((np.stack([x, y, z], -1).reshape(-1, 3) * wide, flowers.sheet_of(4, 4), blue * (0.80 + 0.35 * t.reshape(-1, 1))))
    return made


def palm(r, at, way, long):
    """Five leaflets spread like a hand at the end of a thin stalk."""
    made, d = [], np.array([math.cos(way), math.sin(way), 0.0])
    end = at + d * long * 1.15 + [0, 0, long * r.uniform(0.35, 0.95)]
    v, f, _ = trees.tube(np.array([at, (at + end) / 2 + [0, 0, long * 0.12], end]), np.array([0.0010, 0.0008, 0.0007]), 3, 1.0)
    tone = np.array([0.085, 0.165, 0.050]) * r.uniform(0.75, 1.3)
    made.append((v, f, tone))
    for j in range(5):
        a, size = way + (j - 2) * 0.95 + r.normal(0, 0.1), long * r.uniform(0.62, 0.85)
        t, s = np.meshgrid(np.linspace(0, 1, 5), np.linspace(-1, 1, 3), indexing="ij")
        half = size * 0.17 * np.sin(np.pi * np.clip(t * 0.78 + 0.08, 0, 1)) ** 0.8 * s
        far, up = t * size, size * (0.32 * t - 0.42 * t**2) + np.abs(s) * size * 0.05
        p = np.stack([far * math.cos(a) - half * math.sin(a), far * math.sin(a) + half * math.cos(a), up], -1).reshape(-1, 3) + end
        made.append((p, flowers.sheet_of(5, 3), tone * r.uniform(0.9, 1.12)))
    return made


def bonnets(r, kinds, many, wide):
    """`many` plants within `wide` metres as one object."""
    blues = [np.array(b) for b in ((0.050, 0.075, 0.42), (0.060, 0.070, 0.38), (0.075, 0.095, 0.47), (0.095, 0.075, 0.40))]
    ready = [[flower(r, 0.0155, b * r.uniform(0.85, 1.2), fresh) for _ in range(3)] for b in blues for fresh in (True, False)]
    made = []
    for k in range(kinds):
        parts, leaves = [], []
        for _ in range(many):
            foot = np.array([*(r.normal(0, 0.5, 2) * wide), -0.01]) if many > 1 else np.zeros(3)
            tall, lean, hue = r.uniform(0.21, 0.36), r.normal(0, 0.06, 2), int(r.integers(len(blues))) * 2
            path = lambda t: foot + np.array([lean[0] * t * t, lean[1] * t * t, t]) * [1, 1, tall]  # noqa: B023, E731
            v, f, _ = trees.tube(np.array([path(t) for t in np.linspace(0, 1, 6)]), np.linspace(0.0026, 0.0013, 6), 5, 1.0)
            parts.append((v, f, (0.13, 0.17, 0.09)))
            start, count = r.uniform(0.44, 0.58), int(r.integers(34, 52))
            for i in range(count):
                s = i / count
                t, a = start + (1 - start) * s, i * 2.4 + r.normal(0, 0.2)
                size = (1.0 - 0.62 * s**1.6) * r.uniform(0.9, 1.1)
                out_ = np.array([math.cos(a), math.sin(a), 0.18 + 0.75 * s])
                at = path(t) + out_ * [1, 1, 0] * 0.0105 * size
                if s > 0.83:  # buds, silky white
                    v, f, _ = trees.tube(np.array([at, at + out_ * 0.0035, at + out_ * 0.0075]), np.array([0.0018, 0.0026, 0.0008]), 5, 1.0)
                    parts.append((v, f, np.array([0.66, 0.69, 0.66]) * r.uniform(0.85, 1.1)))
                else:
                    parts += flowers.placed(ready[hue + (s < 0.22)][r.integers(3)], at, out_, r, size)
            for j in range(int(r.integers(9, 14))):
                leaves += palm(r, path(r.uniform(0.02, 0.50)), r.uniform(0, math.tau), r.uniform(0.026, 0.046))
        made.append(trees.joined(f"bluebonnet {many} {k}", [flowers.painted(f"spikes {many} {k}", parts, petal), flowers.painted(f"palms {many} {k}", leaves, green)]))
    print("bluebonnets", kinds, "x", many, len(made[0].data.polygons), "faces each", flush=True)
    return made


kit.rng = m.kit.rng = woods.rng = m.rng = rng = np.random.default_rng(77)
clouds, ragged = m.soft(26, 41), m.soft(20, 71)


def drift(x, y):
    """How thick the flowers stand, 0 to 1: long loose islands, with grass between them."""
    x = x + SHIFT
    big = m.over(clouds, x * 0.75 + 30, y, 46) + 0.45 * m.over(ragged, x + 9, y, 12)
    return np.clip(0.50 + 1.15 * big, 0, 1) ** 1.3 * np.clip((330 - y) / 120, 0, 1)


r = np.random.default_rng(12)
one, some = bonnets(r, 14, 1, 0.0), bonnets(r, 8, 12, 0.34)
for name, kinds, start, end, step, most in (("near", one, 1.3, 13, 0.115, 0.92), ("middle", some, 13, 70, 0.42, 0.95), ("far", some, 70, 330, 0.95, 0.9)):
    x, y = m.places(start, end, step, HALF, step)
    ok = rng.uniform(size=len(x)) < drift(x, y) * most
    x, y = x[ok], y[ok]
    kit.scatter(f"bluebonnets {name}", kinds, np.stack([x, y, land(x, y)], -1), rng.uniform(0.85, 1.2, len(x)) * (1 if name != "far" else 1.45), [1] * len(kinds), 0.05)

# ---- spring grass, thinner under the flowers
fresh = dict(hue=0.492, sat=0.85, value=1.55, through=0.5)
fine, tuft, broad = m.leaves("grass_medium_01", dry=0.10, **fresh), m.leaves("grass_medium_02", dry=0.10, **fresh), m.leaves("grass_bermuda_01", hue=0.495, value=1.5)


def mixes(lod, thin, big):
    return [
        (m.plants("grass_medium_01", rf"01_(large|mid)_._LOD{lod}"), fine, 42 * thin, 0.55 * big, 1.05 * big),
        (m.plants("grass_medium_01", rf"01_tall_._LOD{lod}"), fine, 26 * thin, 0.5 * big, 0.9 * big),
        (m.plants("grass_medium_02", r"02_[cde]$"), tuft, 6 * thin, 0.5 * big, 0.95 * big, 0.5),
        (m.plants("grass_bermuda_01", r"01_medium"), broad, 70 * thin, 1.2 * big, 2.3 * big),
    ]


for start, end, wide, lod, thin, big, many in ((1.0, 8, 0.32, 0, 1.0, 0.85, 5), (8, 34, 0.62, 1, 0.8, 0.9, 4), (34, 120, 1.0, 2, 0.45, 1.2, 3), (120, 330, 1.5, 2, 0.22, 1.6, 2)):
    x, y = m.places(start, end, wide * 1.22, HALF, wide)
    tall = np.clip(1.0 + 0.3 * m.over(ragged, x + 40, y, 30) - 0.35 * drift(x, y), 0.4, 1.3)
    m.spread(f"grass {lod} {start}", [m.patch("grass", mixes(lod, thin, big), wide, seed=k) for k in range(many)], x, y, land, tall, None, 0.01, wide=wide * 0.7)
x, y = m.places(330, 760, 12, HALF, 12)
m.spread("pasture", [m.patch("pasture", mixes(2, 0.12, 2.2), 11, seed=k) for k in range(2)], x, y, land, 1.0, None, 0.01, wide=8)

# ---- limestone that comes through the grass, few
pale = m.stones("namaqualand_boulder_03") + m.stones("namaqualand_boulder_05")
woods.grade("namaqualand_boulder", 0.72, 0.45, (1.0, 0.97, 0.90))
spots = [(-6.4, 15.5, 1.5), (-5.2, 16.6, 0.8), (8.6, 21, 1.9), (10.1, 22.4, 1.0), (-15, 34, 2.4), (21, 46, 2.7), (3.5, 58, 1.8), (-30, 72, 3.0)]
at = np.array([(x - SHIFT, y, float(land(x - SHIFT, y)) - 0.16 * s) for x, y, s in spots])
kit.scatter("limestone", pale, at, np.array([s for *_, s in spots]), [1] * len(pale), 0.08)

# ---- live oaks: wider than they are high, dark, each with its own ground
oaks = [woods.every("island_tree_01", "tree_01_LOD0")[0], woods.every("island_tree_02", "tree_02_LOD0")[0]]
m.freshen(oaks, 0.507, 0.72, 0.62)
stand = [(-21, 40, 2.2, 0), (-37, 58, 2.3, 1), (25, 50, 2.3, 0), (43, 74, 2.4, 1), (-7, 88, 2.2, 0), (-52, 92, 2.1, 0), (12, 118, 2.0, 1), (-20, 132, 2.0, 0), (58, 126, 2.2, 0), (-78, 150, 2.2, 1), (33, 172, 2.2, 0), (-44, 196, 2.2, 1), (84, 205, 2.3, 0), (4, 232, 2.2, 0), (-104, 236, 2.3, 0), (56, 262, 2.3, 1), (-66, 282, 2.3, 0)]
# a scanned tree is thinner than an old live oak: three of them, turned, from one foot make its round dark crown
for kind in (0, 1):
    mine = [(x - SHIFT, y, q * w) for x, y, q, k in stand if k == kind for w in (1.0, 0.94, 0.88)]
    p = np.array([(x + (i % 3 - 1) * 0.12, y + (i % 3 == 1) * 0.1, float(land(x, y)) - 0.15) for i, (x, y, _) in enumerate(mine)])
    o = kit.scatter(f"oaks {kind}", [oaks[kind]], p, np.array([q for *_, q in mine]), [1], 0.02)
    size = np.array([(q * 1.30, q * 1.28, q * 0.94) for *_, q in mine])
    o.data.attributes["size"].data.foreach_set("vector", size.astype("f4").ravel())
    turn = np.array([(0.0, 0.0, 1.7 * (i // 3) + (i % 3) * 2.1) for i in range(len(mine))])
    o.data.attributes["turn"].data.foreach_set("vector", turn.astype("f4").ravel())

# ---- cedar and oak on the hills
kit.rng = m.kit.rng = woods.rng = m.rng = rng = np.random.default_rng(78)
hill = [o for o in woods.every("tree_small_02", "LOD1")] or woods.every("tree_small_02", "")
m.freshen(hill, 0.505, 0.62, 0.55)
p = np.stack([rng.uniform(-1500, 1500, 90000), 300 * (2000 / 300) ** rng.uniform(0, 1, 90000)], -1)
p = p[np.abs(p[:, 0]) < p[:, 1] * 0.78 + 30]
p = p[np.sin(p[:, 0] / 45) + np.sin(p[:, 1] / 38 + p[:, 0] / 90) > np.where(p[:, 1] < 380, 1.25, np.where(p[:, 1] < 520, 0.4, -0.9))]
tall = max(o.dimensions.z for o in hill)
kit.scatter("hills", hill, np.stack([p[:, 0], p[:, 1], land(p[:, 0], p[:, 1]) - 0.3], -1), rng.uniform(5, 9.5, len(p)) / tall, [1] * len(hill), 0.04)

if light == "night":
    woods.evening((0.10, 0.11, 0.24), (0.46, 0.22, 0.26), (given("SUN_LEFT", 50), 2, 62, (0.62, 0.24, 0.16)))
else:
    left, high = given("SUN_LEFT", 46), given("SUN_HIGH", 27)
    kit.sky("kloppenheim_06_puresky", left, high, 0.0, (1, 1, 1), 1.0)
    woods.lamp(left, high, given("SUN", 55), (1, 0.86, 0.68), 0.5)
print("built, using", round(__import__("resource").getrusage(__import__("resource").RUSAGE_SELF).ru_maxrss / 1e6, 1), "GB at most", flush=True)
woods.corner()
woods.steady()
kit.render(out, width, height, samples, EYE, PITCH, HALF)
