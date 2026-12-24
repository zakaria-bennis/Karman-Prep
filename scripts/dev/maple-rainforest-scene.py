"""A temperate rainforest on Vancouver Island in October: old maples whose arms are thick with moss, curtains of it hanging
among the last amber leaves, ferns along the branches; sword ferns, sorrel and a fallen trunk below. At dusk the sky behind them is amber.

    python scripts/dev/places/assets.py 2k forest_floor bark_brown_02 mossy_rock moss_01 fern_02 fir_tree_01 shrub_sorrel_01 dead_tree_trunk_02 \\
        dry_branches_medium_01 kloofendal_misty_morning_puresky
    (and from ambientCG, 2K-JPG, unpacked beside them: LeafSet010 011)
    python scripts/dev/maple-rainforest-scene.py day /tmp/day.exr 2560 1600 192      (then night, edges and where)
    python scripts/dev/woods-kit.py /tmp/day.exr 1.6 0.0011 150 /tmp/edges.exr      (and the night: the air again, clean at every edge)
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
EYE, PITCH, HALF = 1.6, 8.0, 33.0
kit.start()
r = np.random.default_rng(63)


def way(y):
    y = np.asarray(y, float)
    return -0.3 + 1.6 * np.sin(y / 10.0) * np.clip(y / 10, 0, 1)


def land(x, y):
    x, y = np.asarray(x, float), np.asarray(y, float)
    rough = 0.10 * np.sin(x * 1.3 + 1.8 * np.sin(y * 0.9)) * np.sin(y * 1.2 + 1.5 * np.sin(x)) + 0.03 * np.sin(x * 4.1 + 2 * np.sin(y * 3))
    return rough * np.clip(np.abs(x - way(y)) / 1.2, 0.2, 1) + 0.6 * np.clip((np.abs(x - way(y)) - 2) / 10, 0, 2) + 0.0030 * np.maximum(y - 30, 0) ** 1.8


woods.ground(land, woods.surface("forest_floor", 2.1, 0.36, 0.8, (0.95, 0.95, 0.68), bump=0.03), "forest_floor", 2.1, 0.06, far=170, spread=1.1)
off = lambda x, y, a=0.5, b=0.9: np.clip((np.abs(np.asarray(x) - way(y)) - a) / b, 0, 1)  # noqa: E731

# the maples: many-stemmed, arms reaching far out over the ground, every one of them clothed
MOSS = (0.34, 0.42, 0.12)
bark = woods.surface("bark_brown_02", 1.1, 0.5, 0.7, (1, 0.95, 0.85), bump=0.04, uv=True, own=0.3)
woods.whiten(bark, 0.05, 0.5, 0.6, MOSS, "mossy_rock", (-0.2, -0.2, 0.7), foot=2.5)
amber = [(trees.leaves("LeafSet010", 0.19, 0.04), trees.sheet("LeafSet010", 1.45, 0.98, 0.6, 0.385, 0.028, 0.3), 1)]
maples = [trees.tree(f"maple {k}", 120 + k, tall, thick, amber, bark, 1.0, wide, first, full, 0.8, lean, 0.42, forks, 6, wander=2.2, deep=0.05, foot=1.8, rise=1.2, gnarl=0.9)
          for k, (tall, thick, wide, first, full, lean, forks) in enumerate(((17, 0.42, 7.5, 0.16, 0.75, 0.10, 4), (15, 0.34, 7.0, 0.18, 0.75, 0.16, 3), (18, 0.38, 6.5, 0.22, 0.8, 0.07, 3), (12, 0.24, 5.5, 0.15, 0.8, 0.22, 4)))]  # fmt: skip
near = ((-4.4, 8.4, 1.0, 0.8, 0), (5.0, 9.8, 1.0, 3.4, 1), (-2.6, 17.5, 1.0, 2.0, 3), (6.8, 18.5, 1.0, 5.0, 2), (-8.8, 17.0, 1.0, 4.0, 1), (1.9, 25.0, 1.0, 1.1, 0), (-6.0, 28.0, 1.0, 3.0, 2), (9.5, 29.0, 1.0, 0.4, 3))
close = [woods.put(woods.again(maples[k]), x, y, float(land(x, y)) - 0.08, turn, s) for x, y, s, turn, k in near]
p = trees.apart(near, (-85, 85, 33, 150), 500, 7.5, lambda x, y: float(abs(x) < y * 0.75 + 8))
kit.scatter("far maples", maples, np.stack([p[:, 0], p[:, 1], land(p[:, 0], p[:, 1]) - 0.1], -1), rng.uniform(0.8, 1.2, len(p)), [1] * 4, 0.04)
firs = kit.grab("fir_tree_01", [f"fir_tree_01_{k}_LOD2" for k in "abc"])
q = np.stack([rng.uniform(-90, 90, 900), rng.uniform(34, 165, 900)], -1)
kit.scatter("spruces", firs, np.stack([q[:, 0], q[:, 1], land(q[:, 0], q[:, 1]) - 0.3], -1), rng.uniform(1.0, 2.3, 900), [1] * 3, 0.02)
q = np.stack([rng.uniform(-40, 40, 26), rng.uniform(-30, 4, 26)], -1)
q = q[(np.abs(q[:, 0]) > 5) | (q[:, 1] < -6)]
kit.scatter("behind", maples, np.stack([q[:, 0], q[:, 1], land(q[:, 0], q[:, 1]) - 0.1], -1), rng.uniform(0.8, 1.2, len(q)), [1] * 4, 0.04)

short, plump = trees.cushions(r, 3, 0.14, 1700, 1.2, 0.04), trees.cushions(r, 3, 0.13, 1700, 1.2, 0.10)
gold = woods.turned(short + plump, "moss", 1.25, 1.0, (1.0, 0.92, 0.55), 0.3, 0.47)
cover, hang = short + plump + gold, tropics.drapes(r, 14, (0.6, 1.7))
ferns = trees.fernery(np.random.default_rng(3), 18)
trees.clothe("moss on boughs", close, cover, 42000, r, (-0.1, -0.2, 0.9), 0.15, (0.35, 0.85), 13.0)
trees.clothe("moss round trunks", close, short + gold, 12000, r, (-0.5, -0.6, 0.3), 0.15, (0.25, 0.65), 5.0, 0.6)
trees.clothe("curtains", close, hang, 6500, r, (0, 0, -1), 0.45, (0.8, 1.5), 22.0, plumb=True)
trees.clothe("ferns on boughs", close, ferns[:9], 700, r, (0, 0, 1), 0.35, (0.22, 0.5), 13.0)

# below: sword ferns, sorrel, moss, last year's leaves, a fallen trunk
woods.strew("ferns", ferns, land, 3600, (-34, 34, 2.4, 70), (0.6, 1.9), None, lambda x, y: off(x, y) * np.clip(0.6 + 0.5 * np.sin(x * 1.1 + 1.5 * np.sin(y * 0.8)) + 0.3 * np.sin(y * 1.9), 0.1, 1), 0.0, 0.18)
woods.strew("ferns far", ferns, land, 4200, (-70, 70, 30, 130), (1.2, 2.6), None, None, 0.0, 0.15)
beds = lambda x, y: np.clip(1.4 * np.sin(x * 0.6 + np.sin(y * 0.4)) + np.sin(y * 0.5 + 1) + 0.9, 0, 1) * off(x, y, 0.3, 0.6)  # noqa: E731
sorrel = kit.grab("shrub_sorrel_01", [f"shrub_sorrel_01_{k}" for k in "abcde"])
woods.strew("sorrel", sorrel, land, 80000, (-20, 20, 1.6, 34), (1.0, 2.2), None, beds, 0.0, 0.2)
woods.strew("moss", cover, land, 26000, (-18, 18, 1.4, 40), (0.6, 1.8), None, lambda x, y: np.clip(0.35 + 0.6 * np.sin(x * 1.3 + 1.6 * np.sin(y)) + 0.5 * np.sin(y * 1.5 + x), 0, 1) * off(x, y, 0.2, 0.5), 0.012, 0.2)
brown = [(trees.leaves("LeafSet010", 0.17, 0.03), trees.sheet("LeafSet010", 1.0, 0.9, 0.2, 0.375, sheen=0.15), 3), (trees.leaves("LeafSet011", 0.10, 0.03), trees.sheet("LeafSet011", 0.5, 0.9, 0.15, sheen=0.15), 2)]
trees.fallen("old leaves", land, brown, 26000, (-9, 9, 2.6, 16), r, (0.5, 1.0))
trees.fallen("old leaves far", land, brown, 26000, (-30, 30, 9, 55), r, (0.9, 1.5))
log = woods.put(woods.every("dead_tree_trunk_02", "LOD0")[0], 2.6, 6.2, float(land(2.6, 6.2)) + 0.02, 2.5, 1.35)
trees.clothe("moss on the log", [log], cover, 3600, r, (0, 0, 1), -0.1, (0.4, 1.0))
woods.strew("twigs", woods.every("dry_branches_medium_01", ("_a", "_b", "_c")), land, 260, (-16, 16, 2.4, 28), (0.2, 0.9), None, None, -0.005, 0.2)
for m in list(bpy.data.materials):
    if m.use_nodes and "dead_tree" in m.name:
        woods.whiten(m, 0.05, 0.5, 0.4, MOSS, "mossy_rock")
woods.grade("moss_01", 1.7, 0.95, (0.98, 1.0, 0.62))
woods.grade("fern_02", 1.1, 0.95, (0.95, 1.0, 0.66), 0.45)
woods.grade("dead_tree", 0.7, 0.5, (0.95, 1.0, 0.9))
woods.grade("twig", 0.75, 0.8, (0.9, 1.0, 0.85))

AIR = (0.0011, (-90, 90, -20, 150, -3, 50), (1, 1, 1), 0.62)
if light == "night":
    woods.evening((0.27, 0.25, 0.34), (0.70, 0.34, 0.12), (28, 8, 55, (2.4, 0.95, 0.22)))  # the sun has just gone behind the hills
else:
    kit.sky("kloofendal_misty_morning_puresky", 28, 40, 0.0, (1, 1, 1), 1.2)
    woods.lamp(28, 36, 95, (1, 0.86, 0.62), 0.5)
woods.lens(HALF, 7.5, 2.8)
woods.render(out, width, height, samples, EYE, PITCH, HALF, AIR)
