"""An old wood all under moss, after rain: beeches and oaks over humps and stones, the sun just coming through; by
night the moon does. Every leaf is a photograph of a real one, and the moss is strands, not a picture of moss.

    python scripts/dev/places/assets.py 2k pine_tree_01 moss_01 mossy_rock jolcham_oak_bark_01 trident_maple_bark leaves_forest_ground \\
        rock_moss_set_01 rock_moss_set_02 tree_stump_01 root_cluster_01 dead_tree_trunk_02 fern_02 grass_medium_01 \\
        celandine_01 bark_debris_01 dry_branches_medium_01 kloppenheim_06_puresky
    (and from ambientCG, unpacked beside them: LeafSet011 012 014 016 023 024 025 029)
    python scripts/dev/moss-wood-scene.py day /tmp/day.exr 2560 1600 192      (then night, then where)
    PLACE_STARS=52:140:18:0.045:-44 python scripts/dev/places/plate.py moss-wood /tmp/day.exr /tmp/night.exr 2.2 -3 32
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
EYE, PITCH, HALF = 2.2, -3.0, 32.0
kit.start()

NEAR = ((-4.3, 7.0, 1.0, 0.4, 0), (6.9, 11.5, 0.9, 2.0, 1), (-9.5, 13, 1.0, 4.0, 2), (10.4, 16, 1.0, 1.0, 0), (-2.4, 18, 1.0, 3.0, 3), (3.6, 21, 1.0, 5.0, 2),
        (-7.4, 25, 1.0, 0.9, 1), (0.6, 31, 1.0, 2.7, 4), (8.4, 29, 1.0, 5.9, 3), (-14, 21, 1.0, 1.9, 4))  # fmt: skip


def land(x, y):
    """Humps and hollows, as old woods have where trees fell long ago, large and small."""
    x, y = np.asarray(x, float), np.asarray(y, float)
    z = 0.40 * np.sin(x * 0.52 + 1.1) * np.sin(y * 0.41 + 0.4) + 0.22 * np.sin(x * 1.1 - y * 0.6) * np.sin(y * 0.9 + x * 0.35)
    z = z + 0.08 * np.sin(x * 2.3 + 1.7 * np.sin(y * 1.2)) * np.sin(y * 2.0 + 1.5 * np.sin(x * 0.9)) + 0.03 * np.sin(x * 5.9 + 2 * np.sin(y * 3)) * np.sin(y * 5.1 + x)
    z = z * np.clip(y / 6, 0.2, 1) + 1.6 * np.clip((np.abs(x) - 6) / 14, 0, 1.6) ** 1.4 + 0.025 * np.maximum(y - 14, 0) + 0.0007 * np.maximum(y - 40, 0) ** 2
    for a, b, *_ in NEAR:
        z = z + 0.18 * np.exp(-(((x - a) ** 2 + (y - b) ** 2) / 0.9))
    return z


def mossy(x, y):
    """Where moss has the ground; the rest is old leaves."""
    n = np.sin(x * 0.9 + 1.6 * np.sin(y * 0.6)) + np.sin(y * 1.1 + 1.4 * np.sin(x * 0.7 + 2)) + 0.6 * np.sin(x * 2.7 - y * 2.2)
    fine = np.sin(x * 6.1 + 2 * np.sin(y * 4.3)) * np.sin(y * 5.7 + 1.5 * np.sin(x * 5))
    return np.clip(0.42 + 0.55 * n + 0.45 * fine, 0.02, 1)


woods.ground(land, woods.surface("leaves_forest_ground", 2.4, 0.26, 0.8, (0.92, 1.0, 0.66), bump=0.02), "leaves_forest_ground", 2.4, 0.05, far=190, near=1.6, spread=1.0)
SIZES = {"014": 0.085, "016": 0.11, "024": 0.09}
cut = {n: trees.leaves(f"LeafSet{n}", long, 0.05) for n, long in SIZES.items()}
green = {n: trees.sheet(f"LeafSet{n}", *how, turn=0.03, sheen=0.55) for n, how in {"014": (0.62, 0.95, 0.5, 0.49), "016": (0.55, 0.95, 0.5, 0.49), "024": (0.8, 1.1, 0.5, 0.48)}.items()}
of = lambda **share: [(cut[k[1:]], green[k[1:]], v) for k, v in share.items()]  # noqa: E731
beech, oak = of(_014=2, _024=3), of(_016=1)
MOSS = (0.24, 0.34, 0.11)  # what shows between the strands is as dark as they are
gray = woods.surface("trident_maple_bark", 1.1, 0.7, 0.7, (0.95, 1.0, 0.92), bump=0.012, uv=True)
rough = woods.surface("jolcham_oak_bark_01", 1.0, 0.6, 0.8, (0.95, 1.0, 0.9), bump=0.03, uv=True)
for m in (gray, rough):  # moss climbs the side the rain comes from
    woods.whiten(m, 0.42, 0.35, 0.45, MOSS, "mossy_rock", (-0.45, -0.60, 0.66))
real = trees.boles()
high = [
    trees.tree("old beech", 1, 24, 0.46, beech, gray, 1.1, 6.6, 0.30, 1.7, 1.0, 0.04, 0.9, 1, 8, bole=real[1]),
    trees.tree("old oak", 2, 21, 0.52, oak, rough, 1.0, 6.8, 0.24, 1.7, 1.0, 0.06, 0.9, 2, 8, bole=real[2]),
    trees.tree("beech", 3, 22, 0.28, beech, gray, 1.1, 5.0, 0.34, 1.7, 1.0, 0.06, 0.9, 0, 8, bole=real[0]),
    trees.tree("crooked oak", 4, 17, 0.30, oak, rough, 1.0, 5.6, 0.20, 1.7, 1.0, 0.16, 0.85, 3, 8, bole=real[2]),
    trees.tree("thin beech", 5, 18, 0.15, beech, gray, 1.1, 3.6, 0.38, 1.7, 0.7, 0.09, 0.9, 0, 8, bole=real[0]),
    trees.tree("dead oak", 6, 11, 0.26, oak, rough, 1.0, 2.6, 0.4, 0.6, 1.0, 0.09, 0.0, 1, bole=real[1]),
]
close = []
for x, y, s, turn, k in NEAR:
    close.append(woods.put(woods.again(high[k]), x, y, float(land(x, y)) - 0.12, turn, s))
p = trees.apart(NEAR, (-110, 110, 25, 185), 3600, 5.0, lambda x, y: float(abs(x) < y * 0.7 + 12))
kit.scatter("wood", high, np.stack([p[:, 0], p[:, 1], land(p[:, 0], p[:, 1]) - 0.15], -1), rng.uniform(0.8, 1.2, len(p)), [3, 3, 4, 3, 3, 1], 0.04)
p = trees.apart(NEAR, (-26, 26, -24, 6), 50, 6.5, lambda x, y: float(abs(x) > 6 or y < -6))
kit.scatter("behind", high, np.stack([p[:, 0], p[:, 1], land(p[:, 0], p[:, 1]) - 0.15], -1), rng.uniform(0.8, 1.2, len(p)), [3, 3, 4, 3, 3, 1], 0.04)
young = [trees.tree(f"young {k}", 30 + k, tall, 0.008 * tall, what, gray, 1.0, wide, 0.2, 1.2, 0.3, 0.1, 0.85, k % 2, few)
         for k, (what, tall, wide, few) in enumerate(((beech, 4.5, 1.9, 5), (beech, 2.4, 1.2, 5), (oak, 3.2, 1.2, 4), (beech, 1.3, 0.8, 4), (oak, 1.0, 0.5, 3)))]  # fmt: skip
woods.strew("young", young, land, 520, (-110, 110, 8, 185), (0.5, 1.4), [3, 3, 2, 4, 4], lambda x, y: np.clip((np.abs(x) - 2) / 3 + (y - 22) / 10, 0, 1), 0.02, 0.06)

r = np.random.default_rng(12)
short = trees.cushions(r, 3, 0.14, 3400, 0.8, 0.03, 0.55)
shaggy = trees.cushions(r, 3, 0.11, 1300, 1.7, 0.02, 0.6)  # what hangs on trunks
plump = trees.cushions(r, 3, 0.12, 3400, 0.9, 0.09, 0.6)
golden = woods.turned(short, "moss", 1.25, 1.0, (1.0, 0.92, 0.55), 0.3, 0.47)
dull = woods.turned(short + plump, "moss", 0.6, 0.65, (1.0, 0.95, 0.7), 0.4, 0.49)
moss = short + plump + golden + dull
woods.strew("moss near", moss, land, 34000, (-8, 8, 1.7, 13), (0.5, 1.5), None, mossy, 0.014, 0.2)
woods.strew("moss far", moss, land, 52000, (-34, 34, 6, 60), (0.7, 2.2), None, mossy, 0.014, 0.2)
low = lambda n, long, *how: [(trees.leaves(f"LeafSet{n}", long, 0.02), trees.sheet(f"LeafSet{n}", *how, turn=0.02, sheen=0.35), 1)]  # noqa: E731
some = lambda a, b: lambda x, y: np.clip(np.sin(x * 1.2 + a + np.sin(y * 0.9)) + np.sin(y * 1.1 + b) - 0.5, 0, 1)  # noqa: E731
for n, (what, count, size, a, b) in enumerate(((trees.herbs("sorrel", r, low("023", 0.05, 0.55, 0.9, 0.5, 0.49), 8, (6, 26), (0.03, 0.10), 0.16), 2600, (0.5, 1.2), 2, 4), (trees.herbs("ivy", r, low("029", 0.06, 0.55, 0.8, 0.4, 0.49), 8, (14, 40), (0.01, 0.04), 0.05, True), 900, (0.7, 1.3), 4, 2),
                                               (trees.herbs("geranium", r, low("025", 0.07, 0.6, 0.85, 0.5, 0.49), 6, (3, 12), (0.05, 0.16)), 700, (0.5, 1.2), 0, 1))):  # fmt: skip
    woods.strew(f"low {n}", what, land, count, (-18, 18, 1.7, 34), size, None, some(a, b), 0.0, 0.15)
brown = [(trees.leaves(f"LeafSet{n}", long), trees.sheet(f"LeafSet{n}", value, 0.95, 0.2, sheen=0.12), 1) for n, long, value in (("011", 0.09, 0.6), ("012", 0.11, 0.5))]
trees.fallen("old leaves", land, brown, 90000, (-26, 26, 1.7, 40), r, (0.7, 1.2), lambda x, y: 1.05 - 0.72 * mossy(x, y))
rocks = woods.every("rock_moss_set_01", tuple(f"rock0{k}" for k in range(1, 7))) + woods.every("rock_moss_set_02", tuple(f"rock{k:02}" for k in range(7, 14)))
woods.strew("stones", rocks, land, 90, (-34, 34, 16, 70), (0.3, 1.1), None, None, 0.16, 0.25)
stones = []
for x, y in trees.apart(NEAR, (-9, 9, 4.6, 17), 160, 0.8, lambda x, y: float(abs(x) < y * 0.62 + 0.5) * (0.75 if np.sin(x * 0.7) * np.sin(y * 0.6) > 0 else 0.2)):
    size = float(np.clip(rng.lognormal(-1.1, 0.5), 0.12, 0.85))
    stones.append(woods.put(woods.again(rocks[int(rng.integers(len(rocks)))]), x, y, float(land(x, y)) - 0.10, rng.uniform(0, 6), size, (rng.normal() * 0.2, rng.normal() * 0.2)))
trees.clothe("moss on stones", stones, plump + golden + dull, 14000, r, (0, 0, 1), 0.0, (0.35, 1.0))
trees.clothe("moss on trunks", close[:7], shaggy + short + golden, 26000, r, (-0.35, -0.55, 0.5), 0.0, (0.3, 0.9), 6.0)
fallen = [woods.put(woods.every("tree_stump_01", "stump_01")[0], 2.5, 7.4, float(land(2.5, 7.4)) - 0.08, 0.4, 0.8)]
fallen.append(woods.put(woods.every("dead_tree_trunk_02", "LOD1")[0], -1.2, 11.5, float(land(-1.2, 11.5)) - 0.12, 0.5, 1.2))
trees.clothe("moss on wood", fallen, plump + dull, 2600, r, (0, 0, 1), 0.15, (0.4, 0.9))
ferns = trees.fernery(np.random.default_rng(3), 20)
# wood anemones, white, where the light gets down
petal, star = flowers.silk("anemone", 0.5, 0.2), []
for k in range(8):
    way, tall = r.uniform(0, 6.3), r.uniform(0.09, 0.15)
    top = np.array([0.25 * tall * np.cos(way), 0.25 * tall * np.sin(way), tall])
    stalk = trees.tube(np.array([[0, 0, -0.01], top * [0.3, 0.3, 0.6], top]), np.full(3, 0.0011), 4, 1.0)
    star.append(flowers.painted(f"anemone {k}", [(stalk[0], stalk[1], (0.16, 0.16, 0.06)), *flowers.placed(flowers.saucer(r, 0.034, 0.05, int(r.integers(6, 8))), top, top + [0, 0, 0.1], r)], petal))
woods.strew("anemones", star, land, 5200, (-14, 14, 2.4, 30), (0.8, 1.3), None, some(1, 3), 0.0, 0.2)
woods.strew("ferns", ferns, land, 420, (-30, 30, 4.2, 60), (0.4, 1.15), None, lambda x, y: np.clip(np.sin(x * 0.8) * np.sin(y * 0.5) * 2, 0, 1), 0.0, 0.25)
woods.strew("tufts", woods.every("grass_medium_01", "LOD1"), land, 1300, (-26, 26, 2.2, 46), (0.4, 1.2), None, lambda x, y: np.clip(np.sin(x * 0.7 + 1) + np.sin(y * 0.6), 0, 1), 0.0, 0.2)
small = [o for o in woods.every("celandine_01", "LOD1") if "geo" not in o.name]
woods.strew("celandine", small, land, 900, (-18, 18, 2.2, 26), (0.5, 1.1), None, lambda x, y: np.clip(np.sin(x * 1.1 + 3) * np.sin(y * 0.8) * 2, 0, 1), 0.0, 0.2)
woods.strew("bark", woods.every("bark_debris_01", "LOD1"), land, 900, (-16, 16, 2.0, 28), (0.3, 1.1), None, None, -0.012, 0.25)
woods.strew("twigs", woods.every("dry_branches_medium_01", ("_a", "_b", "_c")), land, 260, (-18, 18, 3.4, 30), (0.2, 0.7), None, None, -0.012, 0.25)
for m in list(bpy.data.materials):  # moss lies on whatever has faced the sky long enough
    if m.use_nodes and any(k in m.name for k in ("stump", "dead_tree", "root_cluster", "rock_moss")):
        woods.whiten(m, 0.05, 0.45, 0.35, MOSS, "mossy_rock")
woods.grade("dry_branches", 0.42, 0.8, (1, 0.92, 0.8))
woods.grade("bark_debris", 0.5, 0.9, (1, 0.92, 0.85))
woods.grade("moss_01", 1.5, 0.9, (0.97, 1.0, 0.7))
woods.grade("grass_medium", 0.7, 0.85, (0.9, 1.0, 0.65))
woods.grade("trunk", 1.0, 0.95, (0.95, 1.0, 0.88), own=0.3)
woods.grade("fern_02", 0.85, 0.9, (0.95, 1.0, 0.66))

if light == "night":
    woods.moonlit(44, 44)
else:
    kit.sky("kloppenheim_06_puresky", 44, 48, 0.0, (1, 1, 1), 1.8)
    woods.lamp(44, 44, 125, (1, 0.93, 0.80), 0.5)
woods.corner()
woods.steady()
woods.lens(HALF, 6.5, 1.8)
kit.render(out, width, height, samples, EYE, PITCH, HALF, clear=light == "night")
