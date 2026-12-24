"""A beech wood in the first week of May: young leaves, and the whole floor blue with bluebells either side of a narrow path,
wild garlic among them, on a soft gray morning. The page adds the mist; the hour before sunrise is made from the same picture.

    python scripts/dev/places/assets.py 2k forest_floor pine_tree_01 mossy_rock fern_02 dry_branches_medium_01 syferfontein_1d_clear_puresky
    (and from ambientCG, 2K-JPG, unpacked beside them: LeafSet011 012 014)
    python scripts/dev/bluebell-wood-scene.py day /tmp/day.exr 2560 1600 192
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


trees, flowers = beside("trees"), beside("flowers")
flowers.trees = trees
woods, bpy = trees.woods, trees.bpy
kit, rng = woods.kit, woods.rng

light, out, width, height, samples = sys.argv[1], sys.argv[2], *map(int, sys.argv[3:6])
EYE, PITCH, HALF = 1.45, 3.0, 32.0
kit.start()


def path(y):
    """Where the trodden way runs: it winds, and is lost behind the trees."""
    y = np.asarray(y, float)
    return 0.3 + 1.5 * np.sin(y / 9.5) * np.clip(y / 12, 0, 1) + 0.05 * np.maximum(y - 25, 0)


def land(x, y):
    x, y = np.asarray(x, float), np.asarray(y, float)
    worn = np.exp(-(((x - path(y)) / 0.42) ** 2))
    rough = 0.05 * np.sin(x * 2.1 + 1.9 * np.sin(y * 1.3)) * np.sin(y * 1.7 + 1.4 * np.sin(x * 0.9))
    return rough * (1 - worn * 0.7) - 0.07 * worn + 0.35 * np.sin(x * 0.16 + 1) + 0.25 * np.sin(y * 0.13 + x * 0.05) + 0.0016 * np.maximum(y - 30, 0) ** 1.8 - 0.55


woods.ground(land, woods.surface("forest_floor", 2.0, 0.30, 0.6, (0.95, 1.0, 0.82), bump=0.03), "forest_floor", 2.0, 0.05, far=230, spread=1.1)

# beeches: smooth gray trunks, and leaves a week old
r = np.random.default_rng(8)
fresh = [(trees.leaves("LeafSet014", 0.075, 0.04), trees.sheet("LeafSet014", 0.85, 0.95, 0.6, 0.485, 0.012, 0.25), 1)]
grey = woods.surface("metasequoia_bark", 1.0, 0.62, 0.2, (0.95, 1, 0.98), bump=0.008, uv=True, own=0.4)
real = trees.boles()
high = [trees.tree(f"beech {k}", 80 + k, tall, thick, fresh, grey, 1.0, wide, first, 1.4, 1.0, lean, 0.9, forks, 9, foot=1.4, rise=1.0, bole=real[k % 3])
        for k, (tall, thick, wide, first, lean, forks) in enumerate(((24, 0.27, 6.0, 0.30, 0.03, 1), (22, 0.21, 5.2, 0.34, 0.05, 0), (26, 0.34, 6.8, 0.28, 0.03, 2), (21, 0.17, 4.4, 0.40, 0.06, 0), (23, 0.24, 5.6, 0.32, 0.08, 1)))]  # fmt: skip
young = [trees.tree(f"young {k}", 95 + k, tall, 0.009 * tall, fresh, grey, 1.0, tall * (0.30 + 0.05 * (k * 3 % 5)), 0.12 + 0.05 * (k % 4), 1.3, 0.4, 0.05 + 0.03 * (k % 3), 0.55 + 0.1 * (k * 2 % 5), k % 2, 6) for k, tall in enumerate((5.5, 4.0, 2.6, 6.4, 3.2, 4.8, 2.0, 5.0))]
near = ((-4.3, 8.4, 1.0, 0.5, 2), (5.0, 10.2, 1.0, 2.1, 0), (-7.6, 14.0, 1.0, 4.4, 1), (3.4, 18.5, 1.0, 1.0, 4), (-3.6, 21.0, 0.95, 3.0, 3), (9.4, 16.5, 1.05, 5.0, 1), (7.0, 26.0, 1.0, 0.3, 2), (-10.5, 23.5, 1.0, 2.6, 0))
for x, y, s, turn, k in near:
    woods.put(woods.again(high[k]), x, y, float(land(x, y)) - 0.05, turn, s, (0.02 * rng.normal(), 0.02 * rng.normal()))
p = trees.apart(near, (-125, 125, 26, 225), 6400, 4.9, lambda x, y: abs(x) < y * 0.7 + 12 and abs(x - path(y)) > 1.6)
kit.scatter("wood", high, np.stack([p[:, 0], p[:, 1], land(p[:, 0], p[:, 1]) - 0.1], -1), rng.uniform(0.8, 1.15, len(p)), [2, 3, 1, 3, 2], 0.03)
p = trees.apart(near, (-26, 26, -24, 5), 45, 6.5, lambda x, y: abs(x) > 5 or y < -5)
kit.scatter("behind", high, np.stack([p[:, 0], p[:, 1], land(p[:, 0], p[:, 1]) - 0.1], -1), rng.uniform(0.8, 1.15, len(p)), [1] * 5, 0.03)
woods.strew("young", young, land, 420, (-95, 95, 16, 200), (0.6, 1.2), None, lambda x, y: np.abs(x - path(y)) > 2.5, 0.02, 0.05)

# last year's leaves, and over them the bluebells: thick in the hollows, thinner at the feet of the trees, none on the path
old = [(trees.leaves(f"LeafSet{n}", s, 0.04), trees.sheet(f"LeafSet{n}", v, 0.62, 0.15, sheen=0.08), w) for n, s, v, w in (("011", 0.085, 0.5, 4), ("012", 0.10, 0.45, 1))]
worn = lambda x, y: 1 - 0.72 * np.exp(-(((x - path(y)) / 0.30) ** 2))  # noqa: E731  (feet have broken most, and pressed the rest in)
trees.fallen("old leaves", land, old, 70000, (-10, 10, 1.2, 16), r, (0.4, 1.2), worn)
crumbs = lambda x, y: np.exp(-(((x - path(y)) / 0.5) ** 2))  # noqa: E731
trees.fallen("crumbs", lambda x, y: land(x, y) - 0.002, old, 60000, (-2.2, 2.2, 1.2, 14), r, (0.10, 0.35), crumbs)
trees.fallen("old leaves far", land, old, 60000, (-40, 40, 10, 60), r, (1.0, 1.8))
trees.banked("banked", land, old, near, 500, r)


def carpet(x, y):
    x, y = np.asarray(x, float), np.asarray(y, float)
    edge = 0.40 + 0.16 * np.sin(y * 2.1 + x) + 0.13 * np.sin(y * 5.3 + 2 * np.sin(y * 1.9)) + 0.10 * np.sin(x * 9 + y * 7)
    off = np.clip((np.abs(x - path(y)) - edge) / 0.75, 0, 1) ** 1.4  # trodden thin at the edge, not cut
    n = np.sin(x * 0.55 + 1.6 * np.sin(y * 0.35)) + np.sin(y * 0.6 + 1.3 * np.sin(x * 0.4 + 2)) + 0.8 * np.sin(x * 1.9 - y * 1.6) + 0.7 * np.sin(x * 4.3 + 2 * np.sin(y * 3.1)) * np.sin(y * 4.7 + x)
    foot = np.prod([1 - 0.95 * np.exp(-(((x - a) ** 2 + (y - b) ** 2) / 0.35)) for a, b, *_ in near], 0)
    return np.clip(0.58 + 0.34 * n, 0.04, 1) * off * foot


single = flowers.bluebells(r, 24, leafy=6)
woods.strew("bluebells", single, land, 78000, (-15, 15, 1.1, 18), (0.65, 1.25), None, carpet, 0.0, 0.07)
some = flowers.bluebells(r, 8, 22, 0.7, high=(0.16, 0.38), leafy=5, bells=(5, 9))
blend = lambda x, y: carpet(x, y) * np.clip((y - 8) / 9, 0, 1)  # noqa: E731
woods.strew("bluebells further", some, land, 30000, (-32, 32, 8, 50), (0.7, 1.2), None, blend, 0.0, 0.05)
beds = lambda x, y: np.clip(np.sin(x * 0.9 + 1.2 * np.sin(y * 0.5) + 2.1) * np.sin(y * 0.55 + 0.6) * 1.6 - 0.75, 0, 1) * (np.abs(x - path(y)) > 0.5)  # noqa: E731
woods.strew("garlic", flowers.garlic(r), land, 30000, (-14, 14, 1.6, 26), (0.8, 1.2), None, beds, 0.0, 0.08)
q = np.stack([rng.uniform(-130, 130, 78000), rng.uniform(40, 215, 78000)], -1)
q = q[rng.uniform(size=len(q)) < carpet(q[:, 0], q[:, 1])]
kit.scatter("bluebells far", some, np.stack([q[:, 0], q[:, 1], land(q[:, 0], q[:, 1])], -1), rng.uniform(1.0, 1.4, len(q)), [1] * 8, 0.04)
ferns = trees.fernery(np.random.default_rng(3), 14)
woods.strew("ferns", ferns, land, 150, (-24, 24, 5, 40), (0.6, 1.1), None, lambda x, y: np.abs(x - path(y)) > 1.4, 0.0, 0.15)
woods.strew("twigs", woods.every("dry_branches_medium_01", ("_a", "_b", "_c")), land, 420, (-14, 14, 2.0, 25), (0.15, 0.9), None, None, -0.01, 0.15)
woods.grade("trunk", 1.45, 0.22, (0.94, 1.0, 0.94), own=0.25, whole=True)
for m in list(bpy.data.materials):  # moss only where the damp climbs from the ground, thinning as it goes
    if m.use_nodes and "trunk" in m.name:
        woods.whiten(m, 1.05, 0.95, 0.45, (0.36, 0.50, 0.20), "mossy_rock", (-0.7, -0.4, 0.3), foot=0.9)

# a gray morning, a little brighter low on the left, where the sun will come
woods.evening((0.62, 0.67, 0.72), (0.86, 0.87, 0.84), (40, 8, 50, (0.95, 0.85, 0.66)))
woods.corner()
woods.steady()
woods.lens(HALF, 7, 2.0)
kit.render(out, width, height, samples, EYE, PITCH, HALF)
