"""An autumn wood: maples and hornbeams turning gold over a hollow deep in fallen leaves, the sun low behind them; by
night the moon stands where the sun was. Every leaf, on the trees and on the ground, is a photograph of a real one.

    python scripts/dev/places/assets.py 2k tree_small_02 leaves_forest_ground fern_02 rock_moss_set_01 pine_tree_01 bark_brown_02 metasequoia_bark \\
        mossy_rock dry_branches_medium_01 tree_stump_01 syferfontein_1d_clear_puresky
    (and from ambientCG, 2K-JPG, unpacked beside them: LeafSet007 008 010 011 012 021 027 028 030)
    python scripts/dev/autumn-wood-scene.py day /tmp/day.exr 2560 1600 192      (then night)
    PLACE_STARS=44:190:22:0.045:-38 python scripts/dev/places/plate.py autumn-wood /tmp/day.exr /tmp/night.exr 1.6 6 33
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
    rough = 0.09 * np.sin(x * 2.1 + 1.9 * np.sin(y * 1.3)) * np.sin(y * 1.7 + 1.4 * np.sin(x * 0.9)) + 0.035 * np.sin(x * 5.3 + 2 * np.sin(y * 3.1)) * np.sin(y * 4.7 + x)
    return rough + 3.0 * bank**1.6 + 0.00045 * np.maximum(y - 20, 0) ** 2 + 0.16 * np.sin(x * 0.55 + y * 0.2) * np.sin(y * 0.33 - x * 0.15)


woods.ground(land, woods.surface("leaves_forest_ground", 2.4, 0.40, 0.85, (1, 0.86, 0.68), bump=0.03), "leaves_forest_ground", 2.4, 0.05, far=230, spread=1.1)

SIZES = {"027": 0.155, "028": 0.145, "007": 0.085, "021": 0.16, "011": 0.10, "012": 0.12, "008": 0.10, "030": 0.12}
cut = {n: trees.leaves(f"LeafSet{n}", long) for n, long in SIZES.items()}
high_up = {n: trees.leaves(f"LeafSet{n}", SIZES[n], 0.045) for n in ("027", "028", "007", "021", "008")}  # or no memory is left
paint = {n: trees.sheet(f"LeafSet{n}", *how) for n, how in {
    "027": (1.0, 1.1, 0.6), "028": (1.0, 1.05, 0.6), "007": (0.95, 1.0, 0.6), "021": (0.95, 1.15, 0.6), "011": (0.7, 1.1, 0.3), "012": (0.65, 1.1, 0.3), "008": (0.9, 1.0, 0.4)}.items()}  # fmt: skip
of = lambda **share: [(high_up[k[1:]], paint[k[1:]], v) for k, v in share.items()]  # noqa: E731
maple, amber, hornbeam = of(_027=3, _028=1), of(_028=3, _021=1), of(_007=4, _008=1)

# red maples, as they stand among the gold ones: the same leaves a few days on
crimson = [(high_up[k], trees.sheet(f"LeafSet{k}", v, 1.05, 0.6, hue, 0.012), n) for k, v, hue, n in (("027", 0.85, 0.455, 3), ("028", 0.9, 0.46, 2))]

green = [(trees.leaves("LeafSet010", 0.15, 0.045), trees.sheet("LeafSet010", 0.75, 0.9, 0.55, 0.485), 1)]
bark = woods.surface("bark_brown_02", 1.1, 0.55, 0.6, (1, 0.94, 0.86), bump=0.05, uv=True, own=0.4)
woods.whiten(bark, 0.62, 0.4, 0.45, (0.50, 0.66, 0.28), "mossy_rock", (-0.7, -0.4, 0.5))
grey = woods.surface("metasequoia_bark", 1.0, 0.7, 0.35, (0.92, 0.96, 1), bump=0.02, uv=True, own=0.4)
woods.whiten(grey, 0.70, 0.4, 0.45, (0.50, 0.66, 0.28), "mossy_rock", (-0.7, -0.4, 0.5))
real = trees.boles()
high = [
    trees.tree("maple", 1, 21, 0.27, maple, bark, 1.0, 5.6, 0.36, 1.5, 1.0, leafy=0.8, forks=1, per=9, deep=0.05, foot=1.3, rise=1.2, bole=real[1]),
    trees.tree("amber", 2, 19, 0.22, amber, bark, 1.0, 5.0, 0.34, 1.5, 1.0, leafy=0.65, per=9, deep=0.05, foot=1.3, rise=1.2, bole=real[0]),
    trees.tree("hornbeam", 3, 18, 0.19, hornbeam, grey, 1.0, 5.0, 0.36, 1.8, 1.0, leafy=0.85, per=9, deep=0.05, foot=1.3, rise=1.2, bole=real[2]),
    trees.tree("bare", 4, 20, 0.24, maple, bark, 1.0, 4.4, 0.36, 1.2, 1.0, leafy=0.3, forks=1, per=9, deep=0.05, foot=1.3, rise=1.2, bole=real[0]),
]
high += [
    trees.tree("red maple", 21, 18, 0.21, crimson, bark, 1.0, 5.2, 0.30, 1.5, 1.0, 0.05, 0.85, 1, per=9, deep=0.05, foot=1.3, rise=1.2, bole=real[0]),
    trees.tree("old maple", 8, 23, 0.34, maple, bark, 1.0, 6.4, 0.30, 1.4, 1.0, 0.05, 0.75, 2, per=9, deep=0.05, foot=1.3, rise=1.2, bole=real[1]),
    trees.tree("crooked", 11, 15, 0.17, hornbeam, grey, 1.0, 4.8, 0.2, 1.1, 1.0, 0.2, 0.7, 3, per=9, deep=0.05, foot=1.3, rise=1.2, bole=real[2]),
    trees.tree("dead", 12, 13, 0.16, maple, bark, 1.0, 2.6, 0.3, 0.6, 1.0, 0.08, 0.0, 1, bole=real[0]),
    trees.tree("thin", 9, 17, 0.12, hornbeam, bark, 1.0, 3.2, 0.45, 1.1, 0.7, 0.08, 0.6, per=9, deep=0.05, foot=1.3, rise=1.2),
    trees.tree("still green", 15, 18, 0.21, green, bark, 1.0, 4.8, 0.3, 1.2, 1.0, 0.06, 0.9, 1, per=9, deep=0.05, foot=1.3, rise=1.2, bole=real[0]),
    trees.tree("nearly bare", 16, 19, 0.2, amber, grey, 1.0, 4.6, 0.32, 1.2, 1.0, 0.05, 0.12, 1, per=9, deep=0.05, foot=1.3, rise=1.2, bole=real[2]),
    trees.tree("leaning", 10, 19, 0.20, amber, bark, 1.0, 5.2, 0.32, 1.1, 1.0, 0.13, 0.7, 1, per=9, deep=0.05, foot=1.3, rise=1.2, bole=real[1]),
]
young = []
stem = woods.surface("bark_brown_02", 1.1, 0.42, 0.4, (1, 0.94, 0.88), bump=0.02, uv=True, own=0.4)  # thin ones carry no moss
for k, (what, bole, tall, wide, few) in enumerate(((hornbeam, stem, 5.5, 1.9, 6), (maple, stem, 6.5, 2.0, 3), (crimson, stem, 4.2, 1.5, 3), (amber, stem, 5.0, 1.9, 3), (hornbeam, stem, 3.6, 1.5, 5),
                                                   (amber, stem, 2.6, 1.0, 3), (hornbeam, stem, 1.9, 0.9, 5), (crimson, stem, 1.5, 0.7, 3), (maple, stem, 3.4, 0.7, 2), (amber, stem, 1.7, 0.6, 1))):  # fmt: skip
    young.append(trees.tree(f"young {k}", 20 + k, tall, 0.008 * tall, what, bole, 1.0, wide, rng.uniform(0.12, 0.3), rng.uniform(0.9, 1.5), 0.3, 0.09, rng.uniform(0.6, 0.95), k % 3 == 1, few))
near = ((-5.0, 9.6, 1.05, 3.6, 0), (5.6, 10.8, 1.0, 4.3, 1), (-7.2, 14.5, 1.0, 4.1, 1), (7.9, 17.0, 1.1, 1.4, 0), (-2.9, 22, 0.95, 5.2, 3), (3.4, 27, 1.0, 3.3, 1), (-9.5, 26, 1.1, 0.2, 2), (-1.2, 13.5, 0.9, 1.0, 6), (2.6, 17.5, 1.0, 2.0, 8), (12.5, 12.5, 1.1, 2.2, 3), (5.6, 21.5, 1.05, 0.9, 4), (-5.9, 19.5, 0.95, 2.6, 4))
for x, y, s, turn, k in near:
    woods.put(woods.again(high[k]), x, y, float(land(x, y)) - 0.06, turn, s, (0.03 * rng.normal(), 0.03 * rng.normal()))

p = trees.apart(near, (-120, 120, 24, 210), 5200, 5.6, lambda x, y: abs(x) < y * 0.7 + 12 and (abs(x - middle(y)) > 2.6 or y > 60))
kit.scatter("wood", high, np.stack([p[:, 0], p[:, 1], land(p[:, 0], p[:, 1]) - 0.15], -1), rng.uniform(0.8, 1.2, len(p)), [3, 2, 3, 1, 3, 2, 2, 1, 3, 2, 2, 2], 0.05)
# behind and beside the camera: they are not seen, but their shade is
p = trees.apart(near, (-26, 26, -24, 6), 60, 5.5, lambda x, y: abs(x) > 5 or y < -5)
kit.scatter("behind", high, np.stack([p[:, 0], p[:, 1], land(p[:, 0], p[:, 1]) - 0.15], -1), rng.uniform(0.8, 1.2, len(p)), [3, 2, 3, 1, 3, 2, 2, 1, 3, 2, 2, 2], 0.05)
beside = lambda x, y: np.clip((np.abs(x - middle(y)) - 2.4) / 3, 0, 1) * (np.asarray(y) > np.where(np.asarray(x) < 0, 9.5, 12.5))  # noqa: E731
woods.strew("young", young, land, 620, (-90, 90, 6, 190), (0.5, 1.25), [2, 2, 3, 2, 3, 4, 5, 5, 5, 5], beside, 0.02, 0.06)



def drifts(x, y):
    """Leaves gather in hollows and against roots; between them the ground shows."""
    n = np.sin(x * 1.3 + 1.7 * np.sin(y * 0.8)) + np.sin(y * 1.7 + 1.3 * np.sin(x * 0.9 + 2)) + 0.7 * np.sin(x * 3.1 - y * 2.7)
    root = sum(np.exp(-(((x - a) ** 2 + (y - b) ** 2) / 0.9)) for a, b, *_ in near)
    return np.clip(0.72 + 0.35 * n + root, 0.35, 1)


def gathered(x, y):
    """And the last ones lie where they fell and blew together: thick here, none there."""
    n = np.sin(x * 0.9 + 1.9 * np.sin(y * 0.6 + 1)) + np.sin(y * 1.1 + 1.6 * np.sin(x * 0.7)) + 0.6 * np.sin(x * 2.7 + y * 2.1)
    return np.clip(0.28 + 0.42 * n, 0.02, 1)


# what has fallen lies damp and dull: no shine toward the low sun
flat = {n: trees.sheet(f"LeafSet{n}", *how, sheen=0.08) for n, how in {
    "027": (0.75, 1.0, 0.3), "028": (0.8, 1.05, 0.3), "007": (0.7, 1.0, 0.3), "021": (0.7, 1.1, 0.3), "011": (0.42, 0.95, 0.15), "012": (0.42, 1.0, 0.15), "008": (0.5, 0.95, 0.15), "030": (0.45, 0.9, 0.15)}.items()}  # fmt: skip
litter = [(cut[k], flat[k], v) for k, v in (("011", 8), ("012", 5), ("030", 4), ("008", 2), ("028", 1))]  # brown and matted
red = trees.sheet("LeafSet028", 0.75, 1.05, 0.3, 0.46, sheen=0.08)
bright = [(cut[k], flat[k], v) for k, v in (("027", 2), ("028", 4), ("007", 3), ("021", 1))] + [(cut["028"], red, 3)]  # and the last to fall
r = np.random.default_rng(31)
trees.fallen("leaves near", land, litter, 130000, (-9, 9, 1.2, 14), r, (0.45, 1.3), drifts)
trees.fallen("leaves far", land, litter, 300000, (-46, 46, 7, 62), r, (0.8, 1.6), lambda x, y: 0.35 + 0.65 * drifts(x, y))
trees.fallen("crumbs", land, litter, 150000, (-8, 8, 1.2, 11), r, (0.12, 0.4))  # what the year has broken up
trees.fallen("leaves farther", land, litter + bright[:3], 160000, (-40, 40, 16, 75), r, (1.3, 2.2))
trees.fallen("last leaves", land, bright, 110000, (-26, 26, 1.2, 46), r, (0.55, 1.2), gathered)
trees.banked("banked", land, litter + bright, near, 1500, r)
ferns = trees.fernery(np.random.default_rng(3), 16)
dry = woods.turned(ferns, "fern", 1.2, 0.8, (1, 0.72, 0.42), 0.3, 0.40)
woods.strew("ferns", dry + ferns, land, 420, (-30, 30, 5, 50), (0.6, 1.3), None, lambda x, y: beside(x, y) * 0.6, 0.0, 0.2)
bush = [o for k in ("02", "03", "04") for o in woods.every(f"shrub_{k}", "LOD1")]
rusty = woods.turned(bush, "shrub", 1.5, 1.1, (1, 0.74, 0.42), 0.4, 0.42)
woods.strew("undergrowth", rusty + bush, land, 330, (-45, 45, 6.5, 70), (0.3, 1.1), [3] * len(bush) + [1] * len(bush), lambda x, y: beside(x, y) * 0.8, 0.03, 0.2)
grass = woods.every("grass_medium_01", "LOD1")
woods.strew("grass", grass, land, 1500, (-20, 20, 2.0, 30), (0.4, 1.0), None, lambda x, y: np.clip(np.sin(x * 0.9 + 2) + np.sin(y * 0.7 + x * 0.4) - 0.5, 0, 1) * 0.8, 0.02, 0.2)
woods.strew("debris", woods.every("bark_debris_01", "LOD1"), land, 300, (-12, 12, 1.6, 22), (0.2, 0.7), None, None, 0.0, 0.15)
woods.strew("twigs", woods.every("dry_branches_medium_01", ("_a", "_b", "_c")), land, 420, (-24, 24, 4.0, 35), (0.2, 0.9), None, None, -0.01, 0.15)
rocks = woods.every("rock_moss_set_01", tuple(f"rock0{k}" for k in range(1, 7)))
for x, y, s, turn, k in ((5.4, 24, 0.6, 0.3, 2),):
    woods.put(rocks[k].copy(), x, y, float(land(x, y)) - 0.12, turn, s)
for m in list(kit.bpy.data.materials):
    if m.use_nodes and any(k in m.name for k in ("rock_moss",)):
        woods.whiten(m, 0.2, 0.5, 0.4, (0.60, 0.72, 0.34), "mossy_rock")
woods.grade("trunk", 1.3, 0.8, (1, 0.96, 0.9), own=0.35)
for m in list(kit.bpy.data.materials):  # old bark: pale lichen in patches all round, moss climbing from the foot
    if m.use_nodes and "trunk" in m.name:
        for n in m.node_tree.nodes:
            if n.type == "NORMAL_MAP":
                n.inputs["Strength"].default_value = 2.2
        woods.whiten(m, 0.16, 0.22, 1.0, (0.95, 1.0, 0.82), "mossy_rock")
        woods.whiten(m, 0.55, 0.4, 0.6, (0.42, 0.60, 0.20), "mossy_rock", (-0.7, -0.4, 0.3), foot=1.1)
woods.grade("fern_02", 0.8, 0.8, (1, 0.95, 0.7))

if light == "night":
    woods.moonlit(38, 34)
else:
    kit.sky("syferfontein_1d_clear_puresky", 34, 24, 0.0, (1, 1, 1), 1.7)
    woods.lamp(38, 34, 60, (1, 0.83, 0.60), 0.5)
woods.corner()
woods.steady()
woods.lens(HALF, 7.5, 1.8)
kit.render(out, width, height, samples, EYE, PITCH, HALF, clear=light == "night")
