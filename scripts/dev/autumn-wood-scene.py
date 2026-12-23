"""An autumn wood: maples and hornbeams turning gold over a hollow deep in fallen leaves, the sun low behind them; by
night the moon stands where the sun was. Every leaf, on the trees and on the ground, is a photograph of a real one.

    python scripts/dev/places/assets.py 2k tree_small_02 leaves_forest_ground fern_02 rock_moss_set_01 jolcham_oak_bark_01 \\
        mossy_rock dead_tree_trunk dry_branches_medium_01 tree_stump_01 syferfontein_1d_clear_puresky
    (and from ambientCG, 2K-JPG, unpacked beside them: LeafSet007 008 011 012 021 027 028)
    python scripts/dev/autumn-wood-scene.py day /tmp/day.exr 2560 1600 192      (then night)
    PLACE_STARS=<rogland_clear_night_16k.hdr>:40:14 python scripts/dev/places/plate.py autumn-wood /tmp/day.exr /tmp/night.exr 1.6 6 33
"""
import importlib.util
import os
import sys

import numpy as np

here = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location("trees", os.path.join(here, "woods-trees.py"))
trees = importlib.util.module_from_spec(spec)
spec.loader.exec_module(trees)
woods = trees.woods
kit, rng = woods.kit, woods.rng

light, out, width, height, samples = sys.argv[1], sys.argv[2], *map(int, sys.argv[3:6])
EYE, PITCH, HALF = 1.6, 6.0, 33.0
kit.start()


def middle(y):
    return -1.5 * np.sin(np.asarray(y, float) / 17)


def land(x, y):
    """A shallow hollow that runs away from the camera and rises to both sides, then a low far bank."""
    x, y = np.asarray(x, float), np.asarray(y, float)
    bank = np.clip((np.abs(x - middle(y)) - 2.5) / 16, 0, 1.6)
    return 3.0 * bank**1.6 + 0.00045 * np.maximum(y - 20, 0) ** 2 + 0.16 * np.sin(x * 0.55 + y * 0.2) * np.sin(y * 0.33 - x * 0.15)


woods.ground(land, woods.surface("leaves_forest_ground", 2.4, 0.6, 0.95, (1, 0.86, 0.70), bump=0.02), "leaves_forest_ground", 2.4, 0.05, far=230, spread=1.1)

cut = {n: trees.leaves(f"LeafSet{n}", long) for n, long in (("027", 0.13), ("028", 0.13), ("007", 0.09), ("021", 0.13), ("011", 0.10), ("012", 0.12), ("008", 0.10))}
paint = {n: trees.sheet(f"LeafSet{n}", *how) for n, how in {
    "027": (1.0, 1.1, 0.6), "028": (1.0, 1.05, 0.6), "007": (0.95, 1.0, 0.6), "021": (0.95, 1.15, 0.6), "011": (0.8, 1.0, 0.3), "012": (0.75, 1.0, 0.3), "008": (0.9, 1.0, 0.4)}.items()}  # fmt: skip
of = lambda **share: [(cut[k[1:]], paint[k[1:]], v) for k, v in share.items()]  # noqa: E731
maple, amber, hornbeam = of(_027=3, _028=1), of(_028=3, _021=1), of(_007=4, _008=1)

bark = woods.surface("jolcham_oak_bark_01", 1.0, 0.55, 0.8, (1, 0.96, 0.9), bump=0.03, uv=True)
woods.whiten(bark, 0.34, 0.5, 0.4, (0.55, 0.72, 0.30), "mossy_rock")
high = [
    trees.tree("maple", 1, 21, 0.27, maple, bark, 1.0, 5.6, 0.36, 1.35, 1.0, leafy=0.8),
    trees.tree("amber", 2, 19, 0.22, amber, bark, 1.0, 5.0, 0.34, 1.3, 1.0, leafy=0.65),
    trees.tree("hornbeam", 3, 18, 0.19, hornbeam, bark, 1.0, 5.0, 0.28, 1.35, 1.0, leafy=0.85),
    trees.tree("bare", 4, 20, 0.24, maple, bark, 1.0, 4.4, 0.36, 1.2, 1.0, leafy=0.3),
]
young = [
    trees.tree("young hornbeam", 5, 5.5, 0.045, hornbeam, bark, 1.0, 1.9, 0.16, 1.5, 0.35, 0.06, 0.8),
    trees.tree("young maple", 6, 6.5, 0.05, maple, bark, 1.0, 1.8, 0.22, 1.3, 0.35, 0.06, 0.7),
    trees.tree("sapling", 7, 2.6, 0.018, amber, bark, 1.0, 0.9, 0.15, 1.6, 0.25, 0.08, 0.7),
]
near = ((-3.9, 7.4, 1.05, 0.6, 0), (4.7, 9.4, 1.0, 4.3, 2), (-7.2, 14.5, 1.0, 4.1, 1), (7.9, 17.0, 1.1, 1.4, 0), (-2.9, 22, 0.95, 5.2, 3), (3.4, 27, 1.0, 3.3, 1), (-9.5, 26, 1.1, 0.2, 2), (12.5, 12.5, 1.1, 2.2, 3))
for x, y, s, turn, k in near:
    woods.put(woods.again(high[k]), x, y, float(land(x, y)) - 0.1, turn, s)


def apart(box, count, gap, keep):
    """Places no two of which stand closer than trees do."""
    kept = [np.array(p[:2]) for p in near]
    for q in np.stack([rng.uniform(*box[:2], count), rng.uniform(*box[2:], count)], -1):
        if rng.uniform() < keep(*q) and min(np.hypot(*(q - k)) for k in kept) > gap:
            kept.append(q)
    return np.array(kept[len(near):])


p = apart((-120, 120, 24, 210), 5200, 4.6, lambda x, y: abs(x) < y * 0.7 + 12 and (abs(x - middle(y)) > 2.6 or y > 60))
kit.scatter("wood", high, np.stack([p[:, 0], p[:, 1], land(p[:, 0], p[:, 1]) - 0.15], -1), rng.uniform(0.8, 1.2, len(p)), [3, 2, 3, 2], 0.03)
# behind and beside the camera: they are not seen, but their shade is
p = apart((-26, 26, -24, 6), 60, 5.5, lambda x, y: abs(x) > 5 or y < -5)
kit.scatter("behind", high, np.stack([p[:, 0], p[:, 1], land(p[:, 0], p[:, 1]) - 0.15], -1), rng.uniform(0.8, 1.2, len(p)), [3, 2, 3, 2], 0.03)
beside = lambda x, y: np.clip((np.abs(x - middle(y)) - 2.4) / 3, 0, 1)  # noqa: E731
woods.strew("young", young, land, 420, (-90, 90, 10, 190), (0.6, 1.25), [3, 2, 3], beside, 0.02, 0.06)

litter = of(_027=1, _028=4, _007=2, _021=1, _011=7, _012=3, _008=4)
r = np.random.default_rng(31)
trees.fallen("leaves near", land, litter, 60000, (-9, 9, 1.2, 14), r)
trees.fallen("leaves far", land, litter, 90000, (-30, 30, 6, 48), r, (0.9, 1.5))
ferns = kit.grab("fern_02", [f"fern_02_{k}" for k in "abcd"])
dry = woods.turned(ferns, "fern", 1.2, 0.8, (1, 0.72, 0.42), 0.3, 0.40)
woods.strew("ferns", dry + ferns, land, 420, (-30, 30, 5, 50), (0.6, 1.3), [2] * 4 + [1] * 4, lambda x, y: beside(x, y) * 0.6, 0.0, 0.2)
woods.strew("twigs", woods.every("dry_branches_medium_01", ("_a", "_b", "_c")), land, 200, (-24, 24, 2.4, 35), (0.5, 1.2), None, None, -0.01, 0.15)
rocks = woods.every("rock_moss_set_01", tuple(f"rock0{k}" for k in range(1, 7)))
for x, y, s, turn, k in ((-5.6, 8.6, 0.42, 1.0, 0), (6.6, 10.6, 0.5, 2.0, 4), (5.4, 24, 0.6, 0.3, 2)):
    woods.put(rocks[k].copy(), x, y, float(land(x, y)) - 0.12, turn, s)
woods.put(woods.every("dead_tree_trunk", "trunk")[0], 3.6, 6.6, float(land(3.6, 6.6)) + 0.10, 2.75, 1.5)
woods.grade("fern_02", 0.8, 0.8, (1, 0.95, 0.7))

if light == "night":
    kit.sky("syferfontein_1d_clear_puresky", 34, 24, 0.0, (1, 1, 1), 0.02)
    woods.lamp(34, 33, 7, (1, 1, 1), 0.5)
else:
    kit.sky("syferfontein_1d_clear_puresky", 34, 24, 0.0, (1, 1, 1), 1.7)
    woods.lamp(38, 34, 60, (1, 0.83, 0.60), 0.5)
kit.render(out, width, height, samples, EYE, PITCH, HALF, clear=light == "night")
