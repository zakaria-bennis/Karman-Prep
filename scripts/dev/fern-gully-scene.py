"""Fern gully: low among ferns in a wet green cleft, mossy rock on both sides, foxgloves in flower, hazels leaning over and the
sun coming down through their leaves; by night only the moon finds its way in. Every leaf is a photograph of a real one.

    python scripts/dev/places/assets.py 2k pine_tree_01 fern_02 rock_moss_set_01 rock_moss_set_02 moss_01 mossy_rock dead_tree_trunk_02 \\
        root_cluster_01 leaves_forest_ground shrub_02 celandine_01 grass_medium_01 dry_branches_medium_01 \\
        jolcham_oak_bark_01 trident_maple_bark kloppenheim_06_puresky
    (and from ambientCG, unpacked beside them: LeafSet003 004 009 011 014 016 018 023 024 025 029)
    python scripts/dev/fern-gully-scene.py day /tmp/day.exr 2560 1600 192      (then night, then where)
    PLACE_STARS=44:90:20:0.045:-18 python scripts/dev/places/plate.py fern-gully /tmp/day.exr /tmp/night.exr 0.95 9 35
"""
import importlib.util
import os
import sys

import numpy as np

here = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location("trees", os.path.join(here, "woods-trees.py"))
trees = importlib.util.module_from_spec(spec)
spec.loader.exec_module(trees)
spec = importlib.util.spec_from_file_location("flowers", os.path.join(here, "woods-flowers.py"))
flowers = importlib.util.module_from_spec(spec)
spec.loader.exec_module(flowers)
flowers.trees = trees
woods, bpy = trees.woods, trees.bpy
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
    rough = 0.10 * np.sin(x * 2.2 + 1.7 * np.sin(y * 1.3)) * np.sin(y * 1.9 + 1.5 * np.sin(x)) + 0.035 * np.sin(x * 5.7 + 2 * np.sin(y * 3)) * np.sin(y * 5.3 + x)
    return rough + 5.2 * wall**1.25 + 0.075 * np.maximum(y, 0) + 0.0016 * np.maximum(y - 26, 0) ** 2 + 0.16 * np.sin(x * 1.1 + y * 0.4) * np.sin(y * 0.7 - x * 0.3)


woods.ground(land, woods.surface("leaves_forest_ground", 2.3, 0.24, 0.8, (0.92, 1.0, 0.68), bump=0.02), "leaves_forest_ground", 2.3, 0.05, far=120, near=0.6, spread=1.5)
rocks = woods.every("rock_moss_set_01", tuple(f"rock0{k}" for k in range(1, 7))) + woods.every("rock_moss_set_02", tuple(f"rock{k:02}" for k in range(7, 14)))


def wall(x, y):
    side = np.abs(x - middle(y))
    return np.clip((side - 1.2) / 0.8, 0, 1) * np.clip((9 - side) / 3, 0, 1)


stones = []
for x, y in trees.apart(((0, 0),), (-8, 8, 3.2, 17), 260, 0.75, lambda x, y: float(wall(x, y)) * 0.6 * float(abs(x) < y * 0.75 + 0.6)):
    size = float(np.clip(rng.lognormal(-0.75, 0.45), 0.15, 0.75))
    stones.append(woods.put(woods.again(rocks[int(rng.integers(len(rocks)))]), x, y, float(land(x, y)) - 0.2, rng.uniform(0, 6), size, (rng.normal() * 0.3, rng.normal() * 0.3)))
woods.strew("rocks", rocks, land, 330, (-15, 15, 16, 55), (0.2, 1.05), None, wall, 0.25, 0.35)
ferns = trees.fernery(np.random.default_rng(3))
# they stand in groups, with old leaves and wet earth between
grouped = lambda x, y: np.clip((np.abs(x - middle(y)) - 0.35) / 1.0, 0.06, 1) * np.clip(0.55 + 0.6 * np.sin(x * 1.3 + 1.6 * np.sin(y * 0.9)) + 0.4 * np.sin(y * 1.7 + x * 0.6), 0.08, 1)  # noqa: E731
woods.strew("ferns", ferns, land, 4200, (-20, 20, 1.5, 55), (0.5, 2.0), None, grouped, 0.0, 0.18)
for k, (x, y, s, turn) in enumerate(((-1.9, 2.5, 1.9, 0.3), (-1.0, 2.1, 1.2, 2.2), (1.7, 2.3, 1.8, 1.0), (2.5, 3.1, 2.0, 4.0), (-2.7, 3.6, 2.1, 5.1))):
    woods.put(ferns[3 + 5 * k].copy(), x, y, float(land(x, y)), turn, s)
spires = flowers.foxgloves(np.random.default_rng(6), (trees.leaves("LeafSet003", 0.24, 0.02), trees.sheet("LeafSet003", 0.75, 1.0, 0.4, 0.49), 1))
for k, (x, y, s, turn) in enumerate(((1.5, 4.6, 1.0, 0.4), (1.9, 5.1, 0.9, 2.0), (2.3, 4.9, 1.05, 4.0), (1.2, 5.6, 0.75, 1.0), (2.9, 5.9, 1.0, 5.0), (-1.9, 6.4, 0.95, 3.0), (-2.3, 6.9, 1.05, 0.2), (-1.5, 7.2, 0.8, 1.7))):
    woods.put(woods.again(spires[k % 6]), x, y, float(land(x, y)), turn, s)
woods.strew("foxgloves", spires, land, 900, (-14, 14, 4.5, 34), (0.7, 1.25), None, lambda x, y: np.clip((np.abs(x - middle(y)) - 0.6) / 0.5, 0, 1) * np.clip(np.sin(x * 0.9 + 1) + np.sin(y * 0.7), 0, 1), 0.0, 0.06)
woods.strew("shrubs", woods.every("shrub_02", "LOD1"), land, 110, (-18, 18, 5, 50), (0.7, 1.3), None, wall, 0.05)

MOSS = (0.24, 0.34, 0.11)  # what shows between the strands is as dark as they are
SIZES = {"014": 0.09, "009": 0.10, "024": 0.095, "004": 0.09, "016": 0.11}
cut = {n: trees.leaves(f"LeafSet{n}", long, 0.045) for n, long in SIZES.items()}
green = {n: trees.sheet(f"LeafSet{n}", *how, turn=0.03, sheen=0.55) for n, how in {
    "014": (0.62, 0.95, 0.5, 0.49), "009": (0.6, 0.9, 0.5, 0.49), "024": (0.8, 1.1, 0.5, 0.48), "004": (1.0, 0.95, 0.5, 0.49), "016": (0.55, 0.95, 0.5, 0.49)}.items()}  # fmt: skip
of = lambda **share: [(cut[k[1:]], green[k[1:]], v) for k, v in share.items()]  # noqa: E731
beech, hazel, lime, oak = of(_014=2, _024=3), of(_009=1), of(_004=3, _014=1), of(_016=1)
gray = woods.surface("trident_maple_bark", 1.1, 0.65, 0.7, (0.95, 1.0, 0.92), bump=0.012, uv=True)
rough = woods.surface("jolcham_oak_bark_01", 1.0, 0.6, 0.8, (0.95, 1.0, 0.9), bump=0.03, uv=True)
for m in (gray, rough):
    woods.whiten(m, 0.40, 0.35, 0.45, MOSS, "mossy_rock", (-0.45, -0.60, 0.66))
real = trees.boles()
high = [
    trees.tree("beech", 1, 21, 0.34, beech, gray, 1.1, 5.8, 0.26, 1.7, 1.0, 0.08, 0.9, 1, 8, bole=real[1]),
    trees.tree("oak", 2, 18, 0.38, oak, rough, 1.0, 6.0, 0.22, 1.7, 1.0, 0.08, 0.9, 2, 8, bole=real[2]),
    trees.tree("lime", 3, 19, 0.24, lime, rough, 1.0, 4.8, 0.28, 1.7, 1.0, 0.09, 0.9, 0, 8, bole=real[0]),
    trees.tree("leaning beech", 4, 16, 0.24, beech, gray, 1.1, 5.4, 0.22, 1.7, 1.0, 0.20, 0.9, 2, 8, bole=real[2]),
    trees.tree("thin beech", 5, 16, 0.13, beech, gray, 1.1, 3.6, 0.32, 1.7, 0.7, 0.10, 0.9, 0, 8, bole=real[0]),
]
bush = [trees.tree(f"hazel {k}", 40 + k, tall, 0.03, what, gray, 1.0, wide, 0.12, 1.2, 0.3, 0.16, 0.9, forks, 5)
        for k, (what, tall, wide, forks) in enumerate(((hazel, 4.4, 2.0, 4), (hazel, 2.6, 1.4, 3), (beech, 3.4, 1.6, 1), (lime, 1.8, 1.0, 1), (oak, 1.2, 0.6, 0)))]  # fmt: skip
NEAR = ((-8.6, 9.5, 0.95, 0.6, 0), (8.8, 10.5, 1.0, 2.1, 1), (-5.4, 17, 1.0, 4.0, 3), (6.3, 14, 1.0, 5.2, 2), (-7.5, 20, 1.0, 1.0, 1), (3.9, 24, 1.0, 3.3, 4), (-2.9, 31, 1.0, 2.0, 2), (7.5, 30, 1.0, 0.1, 0))
close = [woods.put(woods.again(high[k]), x, y, float(land(x, y)) - 0.15, turn, size, (0, -0.07 * np.sign(x))) for x, y, size, turn, k in NEAR]
p = trees.apart(NEAR, (-70, 70, 18, 115), 1500, 6.2, lambda x, y: float(abs(x) < y * 0.8 + 10 and (abs(x - middle(y)) > 4.2 or y > 48)))
kit.scatter("wood", high, np.stack([p[:, 0], p[:, 1], land(p[:, 0], p[:, 1]) - 0.2], -1), rng.uniform(0.8, 1.2, len(p)), [3, 3, 3, 3, 3], 0.06)
p = trees.apart(NEAR, (-22, 22, -20, 5), 9, 6.5, lambda x, y: float(abs(x) > 5 or y < -5))
kit.scatter("behind", high, np.stack([p[:, 0], p[:, 1], land(p[:, 0], p[:, 1]) - 0.2], -1), rng.uniform(0.8, 1.2, len(p)), [3, 3, 3, 3, 3], 0.05)
woods.strew("hazels", bush, land, 230, (-30, 30, 7, 70), (0.6, 1.3), [2, 3, 2, 4, 4], lambda x, y: np.clip((np.abs(x - middle(y)) - 2.2) / 2.5, 0, 0.9), 0.03, 0.1)

r = np.random.default_rng(14)
short, plump = trees.cushions(r, 3, 0.14, 3400, 0.8, 0.03, 0.55), trees.cushions(r, 3, 0.12, 3400, 0.9, 0.09, 0.6)
moss = short + plump + woods.turned(short, "moss", 1.25, 1.0, (1.0, 0.92, 0.55), 0.3, 0.47) + woods.turned(short + plump, "moss", 0.6, 0.65, (1.0, 0.95, 0.7), 0.4, 0.49)
woods.strew("moss", moss, land, 45000, (-16, 16, 1.4, 34), (0.8, 1.7), None, lambda x, y: np.clip(0.5 + 0.6 * np.sin(x * 1.6 + 1.7 * np.sin(y * 1.2)) + 0.5 * np.sin(y * 2.3 + x), 0.0, 1) * np.clip((np.abs(x - middle(y)) - 0.5) / 0.9, 0.12, 1), 0.012, 0.15)
brown = [(trees.leaves("LeafSet011", 0.09), trees.sheet("LeafSet011", 0.55, 0.95, 0.2, sheen=0.12), 1)]
trees.fallen("old leaves", land, brown, 60000, (-14, 14, 1.4, 30), r, (0.7, 1.2))
# the floor of the cleft: wet stones and what grows between them
pebbles = lambda x, y: np.clip(1.5 - np.abs(x - middle(y)) / 0.8, 0.03, 1)  # noqa: E731
woods.strew("pebbles", rocks, land, 5200, (-7, 7, 1.5, 24), (0.02, 0.13), None, pebbles, 0.012, 0.6)
low = lambda n, long, *how: [(trees.leaves(f"LeafSet{n}", long, 0.02), trees.sheet(f"LeafSet{n}", *how, turn=0.02, sheen=0.35), 1)]  # noqa: E731
geranium, heart, ivy, broad = low("025", 0.10, 0.75, 0.9, 0.5, 0.49), low("023", 0.09, 0.6, 0.9, 0.5, 0.49), low("029", 0.07, 0.6, 0.85, 0.4, 0.49), low("018", 0.17, 0.5, 0.85, 0.5, 0.49)
some = lambda a, b: lambda x, y: np.clip(np.sin(x * 1.2 + a + np.sin(y * 0.9)) + np.sin(y * 1.1 + b) - 0.2, 0, 1)  # noqa: E731
for n, (what, count, size, a, b) in enumerate(((trees.herbs("geranium", r, geranium), 1300, (0.6, 1.3), 0, 1), (trees.herbs("sorrel", r, heart, 8, (6, 26), (0.03, 0.14), 0.18), 1800, (0.5, 1.2), 2, 4),
                                               (trees.herbs("ivy", r, ivy, 8, (14, 40), (0.01, 0.05), 0.05, True), 1100, (0.7, 1.3), 4, 2), (trees.herbs("lily", r, broad, 6, (2, 6), (0.08, 0.2), 0.10), 420, (0.6, 1.3), 5, 0))):  # fmt: skip
    woods.strew(f"low {n}", what, land, count, (-14, 14, 1.5, 28), size, None, some(a, b), 0.0, 0.15)
woods.strew("far ferns", ferns, land, 3600, (-60, 60, 26, 115), (0.9, 2.2), None, None, 0.0, 0.15)
woods.strew("far bushes", bush, land, 900, (-70, 70, 28, 118), (0.5, 1.3), [1, 2, 2, 3, 3], None, 0.03, 0.1)
small = [o for o in woods.every("celandine_01", "LOD1") if "geo" not in o.name]
woods.strew("celandine", small, land, 1500, (-14, 14, 1.6, 24), (0.6, 1.3), None, lambda x, y: np.clip(np.sin(x * 1.1 + 3) * np.sin(y * 0.8) * 2, 0, 1), 0.0, 0.2)
woods.strew("tufts", woods.every("grass_medium_01", "LOD1"), land, 900, (-16, 16, 2.0, 36), (0.5, 1.3), None, lambda x, y: np.clip(np.sin(x * 0.7 + 1) + np.sin(y * 0.6), 0, 1), 0.0, 0.2)
woods.strew("twigs", woods.every("dry_branches_medium_01", ("_a", "_b", "_c")), land, 700, (-14, 14, 1.6, 30), (0.2, 1.1), None, None, 0.0, 0.25)
woods.put(woods.every("root_cluster_01", "cluster_01")[0], -3.6, 6.2, float(land(-3.6, 6.2)) - 0.1, 0.9, 0.8, (0.2, 0.4))
log = woods.put(woods.every("dead_tree_trunk_02", "LOD1")[0], 0.6, 9.5, float(land(0.6, 9.5)) + 0.45, 0.25, 1.3, (0.0, 0.12))
trees.clothe("moss on stones", [*stones, log], moss, 34000, r, (0, 0, 1), -0.15, (0.45, 1.0))
trees.clothe("moss on trunks", close[:4], short, 16000, r, (-0.35, -0.55, 0.5), 0.0, (0.45, 0.95), 7.0)
for m in list(bpy.data.materials):
    if m.use_nodes and any(k in m.name for k in ("rock_moss", "dead_tree", "root_cluster")):
        woods.whiten(m, 0.05, 0.5, 0.4, MOSS, "mossy_rock")
woods.grade("trunk", 1.0, 0.95, (0.95, 1.0, 0.88), own=0.3)
woods.grade("fern_02", 1.15, 0.9, (0.97, 1.0, 0.66), own=0.4)
woods.grade("dry_branches", 0.42, 0.8, (1, 0.92, 0.8))
woods.grade("moss_01", 1.5, 0.9, (0.97, 1.0, 0.7))
woods.grade("grass_medium", 0.7, 0.85, (0.9, 1.0, 0.65))

if light == "night":
    woods.moonlit(14, 54)
else:
    kit.sky("kloppenheim_06_puresky", 14, 54, 0.0, (1, 1, 1), 2.4)
    woods.lamp(14, 54, 150, (1, 0.90, 0.70), 0.5)
woods.corner()
woods.steady()
woods.lens(HALF, 5)
kit.render(out, width, height, samples, EYE, PITCH, HALF, clear=light == "night")
