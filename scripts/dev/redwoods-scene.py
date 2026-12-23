"""Redwoods: standing among giant trunks in morning fog, ferns to the knee, light falling in shafts; by night the
moon does the same. Trunks wear scanned dawn redwood bark.

    python scripts/dev/places/assets.py 2k metasequoia_bark forest_floor fern_02 fir_tree_01 fir_sapling_medium \\
        fir_sapling dead_tree_trunk_02 root_cluster_01 dry_branches_medium_01 shrub_04 kloofendal_misty_morning_puresky
    python scripts/dev/redwoods-scene.py day /tmp/day.exr 1920 1200 96      (then night)
    python scripts/dev/places/plate.py redwoods /tmp/day.exr /tmp/night.exr 1.7 7 33
"""
import importlib.util
import math
import os
import sys

import numpy as np

here = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location("woods", os.path.join(here, "woods-kit.py"))
woods = importlib.util.module_from_spec(spec)
spec.loader.exec_module(woods)
kit, rng = woods.kit, woods.rng

light, out, width, height, samples = sys.argv[1], sys.argv[2], *map(int, sys.argv[3:6])
EYE, PITCH, HALF = 1.7, 7.0, 33.0
kit.start()


def land(x, y):
    """A shallow path of open ground straight ahead, rising gently to both sides and away."""
    x, y = np.asarray(x, float), np.asarray(y, float)
    bank = np.clip((np.abs(x - 0.9 * np.sin(y / 11)) - 1.3) / 5, 0, 1)
    return 0.75 * bank**1.5 + 0.012 * np.maximum(y, 0) + 0.13 * np.sin(x * 0.9 + y * 0.31) * np.sin(y * 0.47 - x * 0.2)


woods.ground(land, woods.surface("forest_floor", 2.14, 0.42, 0.75, (1, 0.9, 0.82), bump=0.03), "forest_floor", 2.14, 0.09, far=150, spread=1.0)

# the giants: metres right, metres ahead, half their width at the chest
bark = woods.surface("metasequoia_bark", 1.2, 0.75, 0.85, bump=0.025, uv=True)
GIANTS = [(-5.2, 8.2, 1.35), (6.6, 10.4, 1.7), (-9.6, 15.5, 1.5), (-3.9, 21, 0.95), (11.5, 19, 1.3), (5.2, 26, 1.2), (-13, 27, 1.7), (-6.6, 34, 1.4), (9.6, 36, 1.5), (16.5, 31, 1.4), (-1.9, 47, 1.25), (4.3, 52, 1.5), (-10.5, 50, 1.6)]
for k, (x, y, r) in enumerate(GIANTS):
    near = y < 23
    t = woods.trunk(f"giant {k}", r, 48, bark, 1.2, 0.24, 1.15, 1100 if near else 240, 1500 if near else 340, k)
    woods.put(t, x, y, float(land(x, y)) - 0.1, rng.uniform(0, 6))
far = [woods.trunk(f"far {k}", r, 48, bark, 1.2, 0.13, 1.0, 120, 160, 40 + k, hide=True) for k, r in enumerate((0.7, 1.0, 1.4, 1.8))]
p = np.stack([rng.uniform(-75, 75, 210), rng.uniform(56, 150, 210)], -1)
p = p[np.abs(p[:, 0]) > 2.4]
kit.scatter("far giants", far, np.stack([p[:, 0], p[:, 1], land(p[:, 0], p[:, 1])], -1), rng.uniform(0.85, 1.15, len(p)), [1] * 4, 0.01)

# what grows below
firs = woods.crowns(kit.grab("fir_tree_01", [f"fir_tree_01_{k}_LOD1" for k in "abc"]))
young = kit.grab("fir_sapling_medium", [f"fir_sapling_medium_{k}_LOD0" for k in "abc"])
tiny = woods.every("fir_sapling", ("_a", "_b", "_c"))
ferns = kit.grab("fern_02", [f"fern_02_{k}" for k in "abcd"])


def off_path(x, y):
    return np.clip((np.abs(x - 0.9 * np.sin(y / 11)) - 0.55) / 1.5, 0.05, 1)


woods.strew("sprigs", woods.every("shrub_04", "LOD1"), land, 1500, (-20, 20, 2.0, 24), (0.7, 1.6), None, off_path)
woods.strew("ferns", ferns, land, 5200, (-34, 34, 2.2, 60), (0.6, 2.4), [1, 2, 2, 1], off_path, 0.0, 0.22)
woods.strew("small firs", tiny, land, 60, (-26, 26, 5, 50), (0.8, 1.7), None, lambda x, y: off_path(x, y) ** 3)
woods.strew("twigs", woods.every("dry_branches_medium_01", ("_a", "_b", "_c")), land, 420, (-22, 22, 1.8, 30), (0.6, 1.3), None, None, 0.0, 0.2)
for x, y, s, turn in ((-8.5, 24, 1.5, 0.4), (8.2, 16.5, 1.1, 2.0), (-15, 19, 1.5, 4.0), (13.5, 26, 1.7, 1.0), (7.2, 31, 1.4, 3.0)):
    woods.put(woods.again(young[int(rng.integers(3))]), x, y, float(land(x, y)), turn, s)
log = woods.every("dead_tree_trunk_02", "LOD0") or woods.every("dead_tree_trunk_02", "LOD1")
woods.put(log[0], 3.4, 7.4, float(land(3.4, 7.4)) + 0.25, 0.55, 1.25)
# boughs of the roof far overhead, which break the light into shafts
q = np.stack([rng.uniform(-60, 60, 300), rng.uniform(-30, 120, 300)], -1)
kit.scatter("roof", firs, np.stack([q[:, 0], q[:, 1], rng.uniform(13, 34, 300)], -1), rng.uniform(0.9, 1.5, 300), [1] * 3, 0.1)

# firs beyond the giants, so that far gaps show green and trunks, not bare sky
v = np.stack([rng.uniform(-110, 110, 520), rng.uniform(48, 165, 520)], -1)
v = v[(np.abs(v[:, 0]) > 1.5) | (v[:, 1] > 95)]
v = np.concatenate([v, [(-0.6, 74), (0.5, 88), (-1.4, 101), (1.2, 112)]])  # where the path is lost to sight
whole = kit.grab("fir_tree_01", [f"fir_tree_01_{k}_LOD2" for k in "abc"])
kit.scatter("far firs", whole, np.stack([v[:, 0], v[:, 1], land(v[:, 0], v[:, 1]) - 0.3], -1), rng.uniform(0.9, 2.1, len(v)), [1] * 3)
woods.grade("fern", 0.95, 0.95, (0.95, 1.0, 0.72), 0.45)
woods.grade("twig", 0.75, 0.8, (0.9, 1.0, 0.85))

AIR = (0.0092, (-90, 90, -20, 160, -3, 60), (1, 1, 1), 0.62)
if light == "night":
    kit.sky("kloofendal_misty_morning_puresky", 50, 40, 0.0, (1, 1, 1), 0.12)
    woods.lamp(56, 38, 15, (0.66, 0.80, 1))
else:
    kit.sky("kloofendal_misty_morning_puresky", 50, 40, 0.0, (1, 1, 1), 0.9)
    woods.lamp(56, 38, 46, (1, 0.80, 0.56))
woods.render(out, width, height, samples, EYE, PITCH, HALF, AIR)
