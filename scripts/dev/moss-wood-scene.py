"""Moss wood: an old wood gone soft and green, everything under moss: ground, stones, stumps, fallen trunks and the
feet of the oaks. Seen from a bank, looking a little down, in the still light after rain; by night under the moon.

    python scripts/dev/places/assets.py 2k mossy_rock jolcham_oak_bark_01 rock_moss_set_01 rock_moss_set_02 \\
        tree_stump_01 tree_stump_02 dead_tree_trunk dead_tree_trunk_02 root_cluster_01 root_cluster_02 shrub_02 \\
        tree_small_02 fern_02 shrub_04 bark_debris_01 grass_medium_01 dry_branches_medium_01 kloofendal_misty_morning_puresky
    python scripts/dev/moss-wood-scene.py day /tmp/day.exr 1920 1200 96      (then night)
    python scripts/dev/places/plate.py moss-wood /tmp/day.exr /tmp/night.exr 2.6 -5 32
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
EYE, PITCH, HALF = 2.6, -5.0, 32.0
kit.start()


def land(x, y):
    """Humps and hollows, as old woods have where trees fell long ago."""
    x, y = np.asarray(x, float), np.asarray(y, float)
    humps = 0.42 * np.sin(x * 0.52 + 1.1) * np.sin(y * 0.41 + 0.4) + 0.25 * np.sin(x * 1.1 - y * 0.6) * np.sin(y * 0.9 + x * 0.35)
    return humps * np.clip(y / 6, 0.2, 1) + 1.4 * np.clip((np.abs(x) - 7) / 14, 0, 1.4) ** 1.4 + 0.02 * np.maximum(y - 14, 0)


woods.ground(land, woods.surface("mossy_rock", 2.2, 0.8, 1.0, (0.78, 1.0, 0.52), bump=0.03), "mossy_rock", 2.2, 0.10, far=110, near=1.6, spread=1.0)
bark = woods.surface("jolcham_oak_bark_01", 1.0, 0.95, 1.15, (0.92, 1.0, 0.8), bump=0.02, uv=True)
for k, (x, y, r) in enumerate((
    (-5.4, 7.6, 0.62), (6.6, 9.4, 0.75), (-10.5, 14, 0.7), (11.2, 17, 0.6), (-3.6, 19, 0.45), (4.4, 22, 0.55), (-13, 25, 0.65),
    (-7.0, 30, 0.55), (9.0, 31, 0.6), (15.5, 27, 0.7), (0.9, 36, 0.5), (-2.8, 46, 0.55), (6.0, 48, 0.55), (-16, 42, 0.6), (17, 46, 0.6),
)):  # fmt: skip
    t = woods.trunk(f"oak {k}", r, 20, bark, 1.0, 0.07, 1.7, 700 if y < 20 else 220, 1300 if y < 20 else 300, k, soft=16)
    woods.put(t, x, y, float(land(x, y)) - 0.12, rng.uniform(0, 6), 1.0, (0.10 * rng.normal(), 0.10 * rng.normal()))
far = [woods.trunk(f"far {k}", r, 20, bark, 1.0, 0.04, 1.5, 100, 140, 60 + k, hide=True) for k, r in enumerate((0.3, 0.45, 0.6))]
p = np.stack([rng.uniform(-60, 60, 190), rng.uniform(50, 108, 190)], -1)
kit.scatter("far oaks", far, np.stack([p[:, 0], p[:, 1], land(p[:, 0], p[:, 1]) - 0.1], -1), rng.uniform(0.85, 1.2, 190), [1] * 3, 0.05)

rocks = woods.every("rock_moss_set_01", tuple(f"rock0{k}" for k in range(1, 7))) + woods.every("rock_moss_set_02", tuple(f"rock{k:02}" for k in range(7, 14)))
woods.strew("stones", rocks, land, 120, (-30, 30, 4.5, 60), (0.25, 1.1), None, None, 0.16, 0.25)
for asset, end, x, y, s, turn, up in (
    ("tree_stump_01", "stump_01", -2.7, 6.4, 0.95, 0.4, -0.03), ("tree_stump_02", "stump_02", 3.9, 12.5, 1.0, 2.0, -0.05), ("dead_tree_trunk_02", "LOD1", 2.7, 7.0, 1.25, 0.35, 0.22),
    ("dead_tree_trunk", "trunk", -4.6, 11.6, 2.4, -0.4, 0.22), ("root_cluster_01", "cluster_01", 5.4, 8.3, 0.8, 1.2, -0.1), ("root_cluster_02", "02_a", -4.4, 6.9, 1.2, 0.5, 0.0),
):  # fmt: skip
    woods.put(woods.every(asset, end)[0], x, y, float(land(x, y)) + up, turn, s)
ferns = kit.grab("fern_02", [f"fern_02_{k}" for k in "abcd"])
# what has fallen, and small green things, so that the ground is never a bare sheet
woods.strew("bark", woods.every("bark_debris_01", "LOD2"), land, 700, (-22, 22, 2.4, 34), (0.4, 1.1), None, None, 0.0, 0.3)
woods.strew("tufts", woods.every("grass_medium_01", "LOD1"), land, 3200, (-26, 26, 2.4, 46), (0.7, 1.6), None, None, 0.0, 0.2)
woods.strew("ferns", ferns, land, 1700, (-30, 30, 3.2, 60), (0.5, 1.2), None, lambda x, y: 0.25 + 0.75 * (np.sin(x * 0.8) * np.sin(y * 0.5) > 0.1), 0.0, 0.25)
woods.strew("sprigs", woods.every("shrub_04", "LOD1"), land, 900, (-16, 16, 2.4, 22), (0.5, 1.1), None, None, 0.0, 0.2)
woods.strew("twigs", woods.every("dry_branches_medium_01", ("_a", "_b", "_c")), land, 200, (-18, 18, 2.4, 26), (0.5, 1.2), None, None, 0.0, 0.2)
leafy = kit.grab("tree_small_02", ["tree_small_02_LOD1"])
q = np.stack([rng.uniform(-45, 45, 260), rng.uniform(5, 100, 260)], -1)
kit.scatter("roof", woods.boughs(kit.grab("tree_small_02", ["tree_small_02_LOD1"])), np.stack([q[:, 0], q[:, 1], rng.uniform(5.5, 13, 260)], -1), rng.uniform(1.1, 2.1, 260), [1], 0.3)
woods.strew("young", leafy, land, 26, (-40, 40, 30, 95), (0.9, 2.0), None, None, 0.1)
woods.strew("shrubs", woods.every("shrub_02", "LOD1"), land, 120, (-34, 34, 9, 80), (0.5, 1.2), None, None, 0.05)

import bpy  # noqa: E402

# moss lies on whatever has faced the sky long enough
for m in list(bpy.data.materials):
    if m.use_nodes and any(k in m.name for k in ("stump", "dead_tree", "root_cluster", "jolcham", "rock_moss")):
        woods.whiten(m, 0.05 if "jolcham" not in m.name else 0.30, 0.45, 0.35, (0.62, 0.85, 0.34), "mossy_rock")
woods.grade("grass_medium", 0.9, 0.9, (0.85, 1.0, 0.6))
woods.grade("fern_02", 1.2, 1.0, (0.92, 1.0, 0.62))
woods.grade("leaves", 1.5, 1.0, (0.95, 1.0, 0.65))

AIR = (0.0085, (-70, 70, -15, 120, -3, 30), (1, 1, 1), 0.45)
if light == "night":
    kit.sky("kloofendal_misty_morning_puresky", 40, 48, 0.0, (1, 1, 1), 0.22)
    woods.lamp(46, 44, 9, (0.66, 0.80, 1))
else:
    kit.sky("kloofendal_misty_morning_puresky", 40, 48, 0.0, (1, 1, 1), 1.1)
    woods.lamp(46, 46, 16, (1, 0.93, 0.80), 6)
woods.render(out, width, height, samples, EYE, PITCH, HALF, AIR)
