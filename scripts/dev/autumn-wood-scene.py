"""An autumn wood: wide gold crowns over a hollow deep in fallen leaves, low sun coming through; by night the moon
stands where the sun was. The trees are scans of a jacaranda, whose feathered leaves turn as a honey locust's do.

    python scripts/dev/places/assets.py 2k jacaranda_tree tree_small_02 leaves_forest_ground fern_02 rock_moss_set_01 \\
        dead_tree_trunk dry_branches_medium_01 tree_stump_01 syferfontein_1d_clear_puresky
    python scripts/dev/autumn-wood-scene.py day /tmp/day.exr 1920 1200 96      (then night)
    python scripts/dev/places/plate.py autumn-wood /tmp/day.exr /tmp/night.exr 1.6 6 33
"""
import importlib.util
import os
import sys

import numpy as np

here = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location("woods", os.path.join(here, "woods-kit.py"))
woods = importlib.util.module_from_spec(spec)
spec.loader.exec_module(woods)
kit, rng = woods.kit, woods.rng

light, out, width, height, samples = sys.argv[1], sys.argv[2], *map(int, sys.argv[3:6])
EYE, PITCH, HALF = 1.6, 6.0, 33.0
kit.start()


def land(x, y):
    """A shallow hollow that runs away from the camera and rises to both sides, then a low far bank."""
    x, y = np.asarray(x, float), np.asarray(y, float)
    side = np.abs(x + 1.5 * np.sin(y / 17))
    bank = np.clip((side - 2.5) / 16, 0, 1.6)
    return 3.0 * bank**1.6 + 0.00045 * np.maximum(y - 20, 0) ** 2 + 0.16 * np.sin(x * 0.55 + y * 0.2) * np.sin(y * 0.33 - x * 0.15)


woods.ground(land, woods.surface("leaves_forest_ground", 2.4, 0.95, 1.15, (1, 0.86, 0.66), bump=0.02), "leaves_forest_ground", 2.4, 0.05, far=170, spread=1.1)

big = woods.thinned(kit.grab("jacaranda_tree", ["jacaranda_tree_LOD1"]), "trunk")
small = kit.grab("tree_small_02", ["tree_small_02_LOD1"])
gold = woods.turned(big, "leaves", 2.1, 1.35, (1, 0.93, 0.7), 0.2, 0.385)
amber = woods.turned(big, "leaves", 1.8, 1.45, (1, 0.80, 0.55), 0.2, 0.36)
green = woods.turned(big, "leaves", 1.5, 1.1, (1, 1, 0.7), 0.2, 0.45)
rust = woods.turned(small, "leaves", 2.2, 1.6, (1, 0.62, 0.45), 0.25, 0.31)
orange = woods.turned(small, "leaves", 2.6, 1.6, (1, 0.80, 0.5), 0.25, 0.35)

for x, y, s, turn, kind in (
    (-8.6, 12.5, 0.80, 0.6, gold), (12.4, 16.0, 0.90, 4.3, amber), (-17, 27, 0.9, 4.1, amber), (17.5, 31, 0.92, 1.4, gold),
    (-7.5, 43, 0.95, 5.2, gold), (8.5, 52, 0.95, 3.3, green), (-25, 47, 1.0, 0.2, green), (28, 50, 1.0, 2.2, amber),
):  # fmt: skip
    woods.put(kind[0].copy(), x, y, float(land(x, y)) - 0.15, turn, s)
p = np.stack([rng.uniform(-95, 95, 90), rng.uniform(66, 165, 90)], -1)
kit.scatter("far trees", gold + amber + green, np.stack([p[:, 0], p[:, 1], land(p[:, 0], p[:, 1]) - 0.2], -1), rng.uniform(0.75, 1.1, 90), [4, 3, 2])


def beside(x, y):
    return np.clip((np.abs(x + 1.5 * np.sin(y / 17)) - 3.2) / 5, 0, 1)


woods.strew("young trees", rust + orange, land, 90, (-60, 60, 11, 95), (0.55, 1.2), None, lambda x, y: beside(x, y) * 0.9)
ferns = kit.grab("fern_02", [f"fern_02_{k}" for k in "abcd"])
dry = woods.turned(ferns, "fern", 1.5, 1.0, (1, 0.72, 0.42), 0.3, 0.40)
woods.strew("dry ferns", dry + ferns, land, 900, (-40, 40, 3.5, 60), (0.7, 1.6), [2] * 4 + [1] * 4, lambda x, y: beside(x, y) * 0.8, 0.0, 0.2)
woods.strew("twigs", woods.every("dry_branches_medium_01", ("_a", "_b", "_c")), land, 260, (-24, 24, 2, 35), (0.6, 1.4), None, None, 0.0, 0.2)
rocks = woods.every("rock_moss_set_01", tuple(f"rock0{k}" for k in range(1, 7)))
for x, y, s, turn, k in ((-5.2, 7.6, 0.42, 1.0, 0), (-6.6, 9.0, 0.6, 3.2, 3), (6.4, 9.6, 0.5, 2.0, 4), (4.4, 24, 0.6, 0.3, 2)):
    woods.put(rocks[k].copy(), x, y, float(land(x, y)) - 0.12, turn, s)
woods.put(woods.every("dead_tree_trunk", "trunk")[0], 5.0, 6.9, float(land(5.0, 6.9)) + 0.12, 2.75, 1.7)
woods.put(woods.every("tree_stump_01", "stump_01")[0], -3.6, 10.8, float(land(-3.6, 10.8)) - 0.05, 0.7, 0.8)
woods.grade("fern_02", 1.0, 0.9, (1, 0.95, 0.7))

AIR = (0.0024, (-110, 110, -20, 180, -3, 45), (1, 1, 1), 0.68)
if light == "night":
    kit.sky("syferfontein_1d_clear_puresky", 118, 24, 0.0, (1, 1, 1), 0.03)
    woods.lamp(78, 34, 7, (0.66, 0.80, 1))
else:
    kit.sky("syferfontein_1d_clear_puresky", 118, 24, 0.0, (1, 1, 1), 0.7)
    woods.lamp(112, 27, 17, (1, 0.80, 0.54))
woods.render(out, width, height, samples, EYE, PITCH, HALF, AIR)
