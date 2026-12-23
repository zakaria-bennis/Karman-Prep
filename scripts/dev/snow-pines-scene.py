"""Snow pines: a white glade between heavy pines on a still winter morning, long blue shadows over fresh snow; by
night the moon does the same.

    python scripts/dev/places/assets.py 2k fir_tree_01 pine_tree_01 fir_sapling_medium fir_sapling snow_02 \\
        rock_moss_set_01 dead_tree_trunk qwantani_sunrise_puresky
    python scripts/dev/snow-pines-scene.py day /tmp/day.exr 1920 1200 96      (then night)
    python scripts/dev/places/plate.py snow-pines /tmp/day.exr /tmp/night.exr 1.7 5 32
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
EYE, PITCH, HALF = 1.7, 5.0, 32.0
SNOW = 1.9  # brings the scan to fresh snow's own brightness, about 0.85
kit.start()


def land(x, y):
    """A glade that dips and then climbs away between the trees, with drifts across it."""
    x, y = np.asarray(x, float), np.asarray(y, float)
    side = np.abs(x - 1.2 * np.sin(y / 15))
    bank = np.clip((side - 4) / 12, 0, 1.5)
    drift = 0.13 * np.sin(x * 0.42 + 1.3 * np.sin(y * 0.16)) + 0.09 * np.sin(y * 0.55 + x * 0.21)
    return 1.3 * bank**1.5 + 0.035 * np.maximum(y - 12, 0) + drift


snow = woods.surface("snow_02", 2.0, SNOW, 0.35, (0.98, 0.99, 1.0), bump=0.012)
woods.ground(land, snow, "snow_02", 2.0, 0.035, far=190, spread=1.0)

near = kit.grab("fir_tree_01", [f"fir_tree_01_{k}_LOD0" for k in "abc"])
mid = kit.grab("fir_tree_01", [f"fir_tree_01_{k}_LOD1" for k in "abc"]) + kit.grab("pine_tree_01", ["pine_tree_01_b_LOD1"])
young = kit.grab("fir_sapling_medium", [f"fir_sapling_medium_{k}_LOD0" for k in "abc"])
tiny = woods.every("fir_sapling", ("_a", "_b", "_c"))
for x, y, s, turn, o in (
    (-7.0, 12.0, 1.05, 0.5, young[0]), (-10.5, 15.5, 1.2, 2.2, near[0]), (-6.0, 19.5, 0.95, 4.0, young[1]), (-13.5, 22, 1.1, 1.0, near[1]),
    (8.2, 11.0, 1.15, 3.0, young[0]), (11.8, 15.0, 1.15, 5.0, near[0]), (7.4, 21.0, 0.85, 1.8, young[2]), (14.5, 23, 1.2, 0.2, near[2]),
    (-4.6, 9.2, 0.55, 5.5, young[2]), (5.6, 8.2, 0.42, 2.4, young[1]),
):  # fmt: skip
    woods.put(o.copy(), x, y, float(land(x, y)) - 0.2, turn, s)


# trees behind the camera, only for the long shadows they lay across the snow
for x, y, s, turn, o in ((-15, -7, 1.0, 1.0, mid[0]), (-19, -3, 1.2, 2.0, mid[1]), (-24, -13, 1.2, 3.0, mid[0]), (-12.5, -12, 0.9, 4.0, mid[2]), (-27, 2, 1.1, 0.3, mid[1])):
    woods.put(o.copy(), x, y, 0.0, turn, s)


def edge(x, y):
    return np.maximum(np.clip((np.abs(x - 1.2 * np.sin(y / 15)) - 5.5) / 5, 0, 1), np.clip((y - 70) / 25, 0, 1))


woods.strew("trees", mid + young, land, 900, (-120, 120, 26, 185), (0.75, 1.5), [3, 3, 3, 2, 3, 3, 3], edge, 0.2, 0.02)
woods.strew("little firs", tiny, land, 46, (-24, 24, 5.5, 40), (0.6, 1.5), None, lambda x, y: edge(x + 2 * np.sign(x), y), 0.12)
rocks = woods.every("rock_moss_set_01", tuple(f"rock0{k}" for k in range(1, 7)))
for x, y, s, turn, k in ((3.6, 6.8, 0.4, 1.0, 1), (4.7, 7.4, 0.28, 3.0, 4), (-3.8, 13, 0.5, 0.4, 2)):
    woods.put(rocks[k].copy(), x, y, float(land(x, y)) - 0.18, turn, s)
import bpy  # noqa: E402

for m in list(bpy.data.materials):
    if m.use_nodes and any(k in m.name for k in ("fir_", "pine_", "rock_moss")):
        woods.whiten(m, *((0.0, 0.35, 0.42) if "twig" in m.name else (0.25, 0.3, 0.3)))

AIR = (0.0032, (-120, 120, -20, 200, -4, 40), (1, 1, 1), 0.6)
if light == "night":
    kit.sky("qwantani_sunrise_puresky", 52, 14, 0.0, (1, 1, 1), 0.02)
    woods.lamp(112, 27, 2.2, (0.66, 0.80, 1))
else:
    kit.sky("qwantani_sunrise_puresky", 52, 14, 0.0, (1, 1, 1), 0.75)
    woods.lamp(122, 17, 6.0, (1, 0.78, 0.54))
woods.render(out, width, height, samples, EYE, PITCH, HALF, AIR)
