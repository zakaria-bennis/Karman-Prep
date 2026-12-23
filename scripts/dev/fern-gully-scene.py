"""Fern gully: low among ferns in a wet green cleft, mossy rock on both sides, trees leaning over and light coming
down through their leaves; by night only the moon finds its way in.

    python scripts/dev/places/assets.py 2k fern_02 rock_moss_set_01 rock_moss_set_02 tree_small_02 island_tree_01 \\
        root_cluster_01 root_cluster_02 dead_tree_trunk_02 forest_leaves_03 mossy_rock shrub_02 jolcham_oak_bark_01 kloofendal_misty_morning_puresky
    python scripts/dev/fern-gully-scene.py day /tmp/day.exr 1920 1200 96      (then night)
    python scripts/dev/places/plate.py fern-gully /tmp/day.exr /tmp/night.exr 0.95 9 35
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
EYE, PITCH, HALF = 0.95, 9.0, 35.0
kit.start()


def middle(y):
    return 1.1 * np.sin(np.asarray(y, float) / 7.5)


def land(x, y):
    """A cleft with steep sides, stepping up as it goes away."""
    x, y = np.asarray(x, float), np.asarray(y, float)
    side = np.abs(x - middle(y))
    wall = np.clip((side - 1.3) / 5.5, 0, 2.2)
    return 5.2 * wall**1.25 + 0.075 * np.maximum(y, 0) + 0.16 * np.sin(x * 1.1 + y * 0.4) * np.sin(y * 0.7 - x * 0.3)


woods.ground(land, woods.surface("forest_leaves_03", 2.3, 0.8, 1.1, (0.9, 1.0, 0.72), bump=0.02), "forest_leaves_03", 2.3, 0.05, far=70, near=0.6, spread=1.5)
rocks = woods.every("rock_moss_set_01", tuple(f"rock0{k}" for k in range(1, 7))) + woods.every("rock_moss_set_02", tuple(f"rock{k:02}" for k in range(7, 14)))


def wall(x, y):
    side = np.abs(x - middle(y))
    return np.clip((side - 1.2) / 0.8, 0, 1) * np.clip((9 - side) / 3, 0, 1)


woods.strew("rocks", rocks, land, 420, (-15, 15, 3.4, 55), (0.2, 1.05), None, wall, 0.25, 0.35)
ferns = kit.grab("fern_02", [f"fern_02_{k}" for k in "abcd"])
woods.strew("ferns", ferns, land, 5200, (-20, 20, 1.5, 55), (0.7, 1.9), [1, 2, 2, 1], lambda x, y: np.clip((np.abs(x - middle(y)) - 0.35) / 1.0, 0.06, 1), -0.02, 0.3)
for x, y, s, turn in ((-1.7, 2.3, 1.9, 0.3), (-1.15, 2.0, 1.5, 2.2), (1.55, 2.2, 2.0, 1.0), (2.1, 2.8, 2.1, 4.0), (-2.3, 3.2, 2.2, 5.1), (1.2, 3.4, 1.6, 3.1)):
    woods.put(ferns[1 + int(x > 0)].copy(), x, y, float(land(x, y)), turn, s)
woods.strew("shrubs", woods.every("shrub_02", "LOD1"), land, 110, (-18, 18, 5, 50), (0.7, 1.3), None, wall, 0.05)

leafy = kit.grab("tree_small_02", ["tree_small_02_LOD1"])
canopy = leafy + kit.grab("island_tree_01", ["island_tree_01_LOD1"])
bark = woods.surface("jolcham_oak_bark_01", 1.0, 0.8, 1.0, bump=0.02, uv=True)
for k, (x, y, r) in enumerate(((-5.6, 8.0, 0.36), (5.4, 6.6, 0.42), (-4.2, 15, 0.3), (6.3, 14, 0.38), (-7.5, 20, 0.45), (3.9, 24, 0.33), (-2.9, 31, 0.35), (7.5, 30, 0.4))):
    t = woods.trunk(f"trunk {k}", r, 16, bark, 1.0, 0.03, 0.9, 420, 1100, k)
    woods.put(t, x, y, float(land(x, y)) - 0.2, rng.uniform(0, 6), 1.0, (0.05 * rng.normal(), -0.10 * np.sign(x)))
woods.put(woods.every("root_cluster_01", "cluster_01")[0], -3.6, 6.2, float(land(-3.6, 6.2)) - 0.1, 0.9, 0.8, (0.2, 0.4))
log = woods.every("dead_tree_trunk_02", "LOD1")[0]
woods.put(log, 0.6, 9.5, float(land(0.6, 9.5)) + 0.7, 0.25, 1.3, (0.0, 0.12))
p = np.stack([rng.uniform(-22, 22, 210), rng.uniform(4, 62, 210)], -1)
high = land(p[:, 0], p[:, 1])
over = woods.boughs(kit.grab("tree_small_02", ["tree_small_02_LOD1"]) + kit.grab("island_tree_01", ["island_tree_01_LOD1"]))
kit.scatter("roof", over, np.stack([p[:, 0], p[:, 1], np.maximum(high, 0) + rng.uniform(4.0, 9.0, 210)], -1), rng.uniform(1.0, 1.9, 210), [3, 2], 0.25)
q = np.stack([rng.uniform(-24, 24, 120), rng.uniform(26, 68, 120)], -1)
kit.scatter("beyond", canopy, np.stack([q[:, 0], q[:, 1], land(q[:, 0], q[:, 1])], -1), rng.uniform(0.9, 1.6, 120), [3, 2], 0.05)

# the slopes above the rock, last of all so that nothing before them moves
above = lambda x, y: np.clip((np.abs(x - middle(y)) - 7.5) / 1.5, 0, 1)  # noqa: E731
woods.strew("high ferns", ferns, land, 4200, (-26, 26, 4, 32), (0.9, 2.1), [1, 2, 2, 1], above, -0.02, 0.3)
woods.strew("high shrubs", woods.every("shrub_02", "LOD1"), land, 260, (-26, 26, 6, 32), (0.8, 1.5), None, above, 0.05)

import bpy  # noqa: E402

for m in list(bpy.data.materials):
    if m.use_nodes and any(k in m.name for k in ("rock_moss", "dead_tree", "root_cluster", "jolcham")):
        woods.whiten(m, 0.30 if "jolcham" in m.name else 0.05, 0.5, 0.4, (0.62, 0.85, 0.34), "mossy_rock")
woods.grade("fern_02", 1.35, 1.1, (0.95, 1.0, 0.62))
woods.grade("leaves", 1.5, 1.1, (0.98, 1.0, 0.7))

AIR = (0.016, (-40, 40, -10, 75, -3, 30), (0.96, 1, 0.95), 0.6)
if light == "night":
    kit.sky("kloofendal_misty_morning_puresky", 18, 50, 0.0, (1, 1, 1), 0.20)
    woods.lamp(18, 48, 12, (0.66, 0.80, 1))
else:
    kit.sky("kloofendal_misty_morning_puresky", 18, 50, 0.0, (1, 1, 1), 1.8)
    woods.lamp(18, 50, 44, (1, 0.90, 0.70))
woods.render(out, width, height, samples, EYE, PITCH, HALF, AIR)
