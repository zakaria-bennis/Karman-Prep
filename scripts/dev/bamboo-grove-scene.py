"""A bamboo grove in the morning: a path of trodden earth between walls of tall canes, green and gold, their tops meeting
overhead and the sun coming through from one side; at dawn in fog.

    python scripts/dev/places/assets.py 2k forest_floor mossy_rock moss_01 fern_02 rock_moss_set_01 syferfontein_1d_clear_puresky
    (and from ambientCG, 2K-JPG, unpacked beside them: LeafSet013)
    python scripts/dev/bamboo-grove-scene.py day /tmp/day.exr 2560 1600 192      (then night)
"""
import importlib.util
import os
import sys

import numpy as np

here = os.path.dirname(os.path.abspath(__file__))


def beside(name):
    spec = importlib.util.spec_from_file_location(name, os.path.join(here, f"woods-{name}.py"))
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


trees, flowers, tropics = beside("trees"), beside("flowers"), beside("tropics")
flowers.trees = tropics.trees = trees
tropics.flowers = flowers
woods, bpy = trees.woods, trees.bpy
kit, rng = woods.kit, woods.rng

light, out, width, height, samples = sys.argv[1], sys.argv[2], *map(int, sys.argv[3:6])
EYE, PITCH, HALF = 1.55, 7.0, 32.0
kit.start()
r = np.random.default_rng(52)


def way(y):
    y = np.asarray(y, float)
    return 0.15 + 2.2 * np.sin(y / 15.0) ** 2 * np.clip(y / 20, 0, 1.6)


def land(x, y):
    x, y = np.asarray(x, float), np.asarray(y, float)
    side = np.abs(x - way(y))
    rough = 0.04 * np.sin(x * 2.4 + 1.8 * np.sin(y * 1.4)) * np.sin(y * 2.1 + 1.5 * np.sin(x))
    return rough * np.clip(side, 0.25, 1) + 0.16 * np.clip((side - 0.85) / 0.7, 0, 1) + 0.35 * np.clip((side - 2) / 9, 0, 2) + 0.012 * np.maximum(y, 0)


woods.ground(land, woods.surface("forest_floor", 1.8, 0.48, 0.75, (1, 0.90, 0.74), bump=0.02), "forest_floor", 1.8, 0.03, far=130, spread=1.0)
leaf = (trees.leaves("LeafSet013", 0.15, 0.03), trees.sheet("LeafSet013", 1.05, 1.0, 0.6, 0.50, 0.012, 0.35), 1)
canes = tropics.culms(r, leaf, 10)
bare = tropics.culms(r, leaf, 3, (5.0, 9.0), (0.03, 0.045))

# canes stand in loose clumps, thick beyond the path's edges, none on it
n = 9000
x, y = r.uniform(-34, 34, n), r.uniform(-14, 95, n)
side = np.abs(x - way(y))
clump = 0.55 + 0.45 * np.sin(x * 1.7 + 1.3 * np.sin(y * 1.1)) * np.sin(y * 1.9 + np.sin(x * 1.4))
ok = (side > 1.45) & (r.uniform(size=n) < np.clip(clump, 0.12, 1)) & (np.hypot(x, y) > 2.6)
x, y = x[ok], y[ok]
apart = np.ones(len(x), bool)  # no two in one place
order = np.argsort(x)
for i, a in enumerate(order):
    for b in order[i + 1 : i + 40]:
        if x[b] - x[a] > 0.16:
            break
        if apart[a] and abs(y[b] - y[a]) < 0.16:
            apart[b] = False
x, y = x[apart], y[apart]
kit.scatter("canes", canes, np.stack([x, y, land(x, y) - 0.03], -1), r.uniform(0.8, 1.15, len(x)), [1] * 10, 0.035)
n = 260
x, y = r.uniform(-20, 20, n), r.uniform(4, 60, n)
ok = np.abs(x - way(y)) > 1.6
kit.scatter("young canes", bare, np.stack([x[ok], y[ok], land(x[ok], y[ok]) - 0.03], -1), r.uniform(0.6, 1.0, ok.sum()), [1] * 3, 0.12)

# the floor: years of pale leaves, a little moss, stones along the path, ferns
straw = [(leaf[0], trees.sheet("LeafSet013", 0.85, 0.7, 0.2, 0.44, 0.02, 0.15), 3), (leaf[0], trees.sheet("LeafSet013", 0.55, 0.7, 0.15, 0.41, 0.02, 0.1), 2)]
trees.fallen("fallen near", land, straw, 90000, (-8, 8, 1.2, 13), r, (0.5, 1.1), lambda x, y: np.clip(0.25 + np.abs(x - way(y)) / 1.1, 0, 1))
trees.fallen("fallen far", land, straw, 110000, (-26, 26, 8, 60), r, (0.8, 1.5), lambda x, y: np.clip(0.3 + np.abs(x - way(y)) / 1.1, 0, 1))
moss = trees.cushions(r, 4, 0.14, 1800, 0.9, 0.04)
edge = lambda x, y: np.exp(-(((np.abs(x - way(y)) - 1.15) / 0.38) ** 2))  # noqa: E731
woods.strew("moss", moss, land, 9000, (-9, 9, 1.3, 40), (0.6, 1.6), None, lambda x, y: edge(x, y) * np.clip(0.5 + np.sin(y * 0.9 + np.sign(x)) * 0.7, 0, 1), 0.012, 0.15)
rocks = woods.every("rock_moss_set_01", tuple(f"rock0{k}" for k in range(1, 7)))
woods.strew("stones", rocks, land, 260, (-6, 6, 2.2, 45), (0.06, 0.26), None, edge, 0.04, 0.3)
ferns = trees.fernery(np.random.default_rng(3), 14)
woods.strew("ferns", ferns, land, 420, (-14, 14, 3, 45), (0.35, 0.9), None, lambda x, y: np.clip((np.abs(x - way(y)) - 1.1) / 0.6, 0, 1) * 0.7, 0.0, 0.15)
woods.grade("rock_moss", 0.75, 0.45, (0.95, 1.0, 0.92))
woods.grade("moss_01", 1.7, 0.95, (0.98, 1.0, 0.62))
woods.grade("fern_02", 1.0, 0.95, (0.95, 1.0, 0.7), 0.4)

if light == "night":
    woods.evening((0.40, 0.52, 0.42), (0.34, 0.46, 0.34))  # a morning in fog, before the sun is through
else:
    kit.sky("syferfontein_1d_clear_puresky", 62, 34, 0.0, (1, 1, 1), 2.2)
    woods.lamp(62, 42, 75, (1, 0.89, 0.70), 0.5)
woods.corner()
woods.steady()
woods.lens(HALF, 7, 2.2)
kit.render(out, width, height, samples, EYE, PITCH, HALF)
