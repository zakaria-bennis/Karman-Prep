"""Redwoods in May: giant trunks in the low sun of a clear morning, rhododendrons in flower beneath them, sorrel and ferns,
and a little mist for the light to fall through; by night the moon does the same. Trunks wear scanned dawn redwood bark.

    python scripts/dev/places/assets.py 2k metasequoia_bark forest_floor fern_02 fir_tree_01 fir_sapling_medium moss_01 mossy_rock \\
        fir_sapling dead_tree_trunk_02 celandine_01 shrub_sorrel_01 bark_debris_01 dry_branches_medium_01 shrub_04 kloofendal_misty_morning_puresky
    python scripts/dev/redwoods-scene.py day /tmp/day.exr 2560 1600 192      (then night, edges and where; LeafSet019, 022 and 023 are ambientCG's)
    python scripts/dev/woods-kit.py /tmp/day.exr 1.7 0.0013 160 /tmp/edges.exr      (and the night: the air again, clean at every edge)
    PLACE_STARS=41:0:16:0.045:-56 python scripts/dev/places/plate.py redwoods /tmp/day.exr /tmp/night.exr 1.7 7 33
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
EYE, PITCH, HALF = 1.7, 7.0, 33.0
kit.start()


def land(x, y):
    """A shallow path of open ground straight ahead, rising gently to both sides and away."""
    x, y = np.asarray(x, float), np.asarray(y, float)
    bank = np.clip((np.abs(x - 0.9 * np.sin(y / 11)) - 1.3) / 5, 0, 1)
    rough = 0.06 * np.sin(x * 2.3 + 1.8 * np.sin(y * 1.4)) * np.sin(y * 2.1 + 1.5 * np.sin(x)) + 0.02 * np.sin(x * 6.1 + 2 * np.sin(y * 3.3)) * np.sin(y * 5.3 + x)
    return rough + 0.0042 * np.maximum(y - 34, 0) ** 1.9 + 0.75 * bank**1.5 + 0.012 * np.maximum(y, 0) + 0.13 * np.sin(x * 0.9 + y * 0.31) * np.sin(y * 0.47 - x * 0.2)


woods.ground(land, woods.surface("forest_floor", 2.14, 0.42, 0.75, (1, 0.9, 0.82), bump=0.03), "forest_floor", 2.14, 0.09, far=150, spread=1.0)

# the giants: metres right, metres ahead, half their width at the chest
bark = woods.surface("metasequoia_bark", 1.2, 0.8, 0.95, (1, 0.86, 0.74), bump=0.06, uv=True, own=0.3)
woods.whiten(bark, 0.62, 0.4, 0.45, (0.26, 0.36, 0.13), "mossy_rock", (-0.6, -0.5, 0.45))
clean = woods.surface("metasequoia_bark", 1.2, 0.95, 1.0, (1, 0.82, 0.68), bump=0.06, uv=True, own=0.4)
woods.whiten(clean, 0.85, 0.3, 0.6, (0.26, 0.36, 0.13), "mossy_rock", (-0.6, -0.5, 0.45))
close = []
GIANTS = [(-5.2, 8.2, 1.35), (6.6, 10.4, 1.7), (-9.6, 15.5, 1.5), (-3.9, 21, 0.95), (11.5, 19, 1.3), (5.2, 26, 1.2), (-13, 27, 1.7), (-6.6, 34, 1.4), (9.6, 36, 1.5), (16.5, 31, 1.4), (-1.9, 47, 1.25), (4.3, 52, 1.5), (-10.5, 50, 1.6)]
for k, (x, y, r) in enumerate(GIANTS):
    near = y < 23
    t = woods.trunk(f"giant {k}", r, 48, bark if k in (1,) else clean, 1.2, 0.24, float(rng.uniform(1.1, 1.9)), 1100 if near else 240, 1500 if near else 340, k, soft=3, stretch=float(rng.uniform(1.3, 1.9)), gnarl=float(rng.uniform(1.2, 2.4)))
    close.append(woods.put(t, x, y, float(land(x, y)) - 0.1, rng.uniform(0, 6), 1.0, (0.022 * rng.normal(), 0.022 * rng.normal())))
far = [woods.trunk(f"far {k}", r, 48, clean, 1.2, 0.13, 1.4, 160, 240, 40 + k, hide=True, gnarl=1.0) for k, r in enumerate((0.45, 0.7, 0.95, 1.15, 1.5, 1.8))]
p = np.stack([rng.uniform(-75, 75, 210), rng.uniform(56, 150, 210)], -1)
p = p[np.abs(p[:, 0]) > 2.4]
kit.scatter("far giants", far, np.stack([p[:, 0], p[:, 1], land(p[:, 0], p[:, 1])], -1), rng.uniform(0.85, 1.15, len(p)), [1] * 6, 0.02)

# what grows below
firs = woods.crowns(kit.grab("fir_tree_01", [f"fir_tree_01_{k}_LOD1" for k in "abc"]))
young = kit.grab("fir_sapling_medium", [f"fir_sapling_medium_{k}_LOD0" for k in "abc"])
tiny = woods.every("fir_sapling", ("_a", "_b", "_c"))
ferns = trees.fernery(np.random.default_rng(3))


def off_path(x, y):
    return np.clip((np.abs(x - 0.9 * np.sin(y / 11)) - 0.55) / 1.5, 0.05, 1)


woods.strew("sprigs", woods.every("shrub_04", "LOD1"), land, 500, (-20, 20, 2.0, 24), (0.5, 1.3), None, off_path)
r = np.random.default_rng(15)
short, plump = trees.cushions(r, 3, 0.15, 1300), trees.cushions(r, 3, 0.13, 1700, 1.3, 0.11)
moss = short + plump + woods.turned(short + plump, "moss", 0.6, 0.65, (1.0, 0.95, 0.7), 0.4, 0.49)
woods.strew("moss", moss, land, 14000, (-16, 16, 1.6, 30), (0.5, 1.6), None, lambda x, y: np.clip(np.sin(x * 1.3 + np.sin(y)) + np.sin(y * 1.1) - 0.6, 0, 1), 0.012, 0.2)
trees.clothe("moss on trunks", close[:5], short, 24000, r, (-0.45, -0.55, 0.4), 0.15, (0.4, 1.1), 2.6)
# the floor: brown sprays shed by the thousand, sorrel in the damp places
spray = trees.leaves("LeafSet019", 0.16, 0.02)
shed = [(spray, trees.sheet("LeafSet019", v, sat, 0.15, hue, 0.02, 0.1), n) for v, sat, hue, n in ((1.3, 1.1, 0.33, 6), (0.7, 0.9, 0.35, 4), (0.8, 0.9, 0.5, 1))]
trees.fallen("sprays near", land, shed, 46000, (-12, 12, 1.6, 16), r, (0.5, 1.4))
trees.fallen("sprays far", land, shed, 110000, (-34, 34, 7, 70), r, (0.9, 2.0))
heart = [(trees.leaves("LeafSet023", 0.05, 0.02), trees.sheet("LeafSet023", 0.5, 0.9, 0.5, 0.49, 0.02, 0.35), 1)]
damp = lambda x, y: off_path(x, y) * np.clip(np.sin(x * 0.8 + 1 + np.sin(y * 0.7)) + np.sin(y * 0.9 + 2) + 0.1, 0, 1)  # noqa: E731
carpet = [o for o in kit.grab("shrub_sorrel_01", [f"shrub_sorrel_01_{k}" for k in "abcde"])]
bloom = kit.grab("shrub_sorrel_01", [f"shrub_sorrel_01_{k}" for k in "ghij"])
beds = lambda x, y: np.clip(1.5 * np.sin(x * 0.55 + 0.6 + np.sin(y * 0.4)) + np.sin(y * 0.5 + 1) + 0.9, 0, 1) * np.clip((np.abs(x - 0.9 * np.sin(y / 11)) - 0.35) / 0.8, 0.06, 1)  # noqa: E731
woods.strew("sorrel carpet", carpet, land, 90000, (-22, 22, 1.7, 34), (1.0, 2.2), None, beds, 0.0, 0.2)
woods.strew("sorrel far", carpet, land, 60000, (-34, 34, 18, 75), (3.0, 5.0), None, beds, 0.0, 0.2)
woods.strew("sorrel flowers", bloom, land, 7000, (-16, 16, 1.7, 22), (1.2, 2.0), None, beds, -0.03, 0.2)
woods.strew("sorrel", trees.herbs("sorrel", r, heart, 8, (8, 30), (0.04, 0.13), 0.18), land, 5200, (-22, 22, 1.7, 40), (0.6, 1.4), None, damp, 0.0, 0.12)
trees.banked("banked", land, shed, GIANTS[:9], 900, r, 2.4, 0.2)
small = [o for o in woods.every("celandine_01", "LOD1") if "geo" not in o.name]
woods.strew("low green", small, land, 5200, (-16, 16, 1.7, 26), (0.5, 1.2), None, lambda x, y: off_path(x, y) * np.clip(np.sin(x * 0.9 + 3) + np.sin(y * 0.8 + x * 0.3), 0, 1), 0.0, 0.2)
woods.strew("flakes", woods.every("bark_debris_01", "LOD1"), land, 1800, (-14, 14, 1.7, 26), (0.2, 1.1), None, None, -0.008, 0.25)
woods.strew("ferns far", ferns, land, 5200, (-60, 60, 26, 100), (1.4, 3.0), None, None, 0.0, 0.18)
woods.strew("ferns", ferns, land, 4200, (-34, 34, 2.2, 60), (0.8, 2.6), None, lambda x, y: off_path(x, y) * np.clip(0.6 + 0.6 * np.sin(x * 1.1 + 1.5 * np.sin(y * 0.8)) + 0.3 * np.sin(y * 1.9), 0.1, 1), 0.0, 0.18)
woods.strew("small firs", tiny, land, 60, (-26, 26, 5, 50), (0.8, 1.7), None, lambda x, y: off_path(x, y) ** 3)
woods.strew("twigs", woods.every("dry_branches_medium_01", ("_a", "_b", "_c")), land, 900, (-22, 22, 1.8, 30), (0.2, 1.2), None, None, 0.0, 0.2)
for x, y, s, turn in ((-8.5, 24, 1.5, 0.4), (8.2, 16.5, 1.1, 2.0), (-15, 19, 1.5, 4.0), (13.5, 26, 1.7, 1.0), (7.2, 31, 1.4, 3.0)):
    woods.put(woods.again(young[int(rng.integers(3))]), x, y, float(land(x, y)), turn, s)
log = woods.every("dead_tree_trunk_02", "LOD0") or woods.every("dead_tree_trunk_02", "LOD1")
woods.put(log[0], 3.4, 7.4, float(land(3.4, 7.4)) + 0.02, 0.55, 1.25)
trees.clothe("moss on the log", [log[0]], moss, 3500, r, (0, 0, 1), 0.0, (0.3, 0.9))
# rhododendrons where the light comes down, leaning over the path
leaf = (trees.leaves("LeafSet022", 0.15, 0.02), trees.sheet("LeafSet022", 0.6, 0.95, 0.3, 0.5, 0.02, 0.4), 1)
pink = flowers.rhododendrons(np.random.default_rng(4), leaf, 4, (2.0, 3.4), 0.6)
for x, y, s, turn, k in ((-3.4, 12.5, 0.95, 0.5, 0), (4.5, 14.8, 1.05, 2.2, 1), (-6.4, 16.5, 1.2, 4.0, 2), (7.6, 18, 1.2, 1.1, 3), (2.6, 23, 1.15, 3.0, 0), (-1.9, 27, 1.2, 5.2, 1), (-8.4, 26, 1.4, 0.2, 3), (8.8, 28, 1.4, 4.4, 2), (3.0, 35, 1.3, 1.9, 3), (0.4, 41, 1.4, 0.7, 0), (-1.3, 49, 1.5, 3.9, 2), (1.6, 56, 1.6, 2.4, 1), (-4.4, 39, 1.4, 2.7, 2)):
    woods.put(woods.again(pink[k]), x, y, float(land(x, y)), turn, s)
q = np.stack([rng.uniform(-40, 40, 90), rng.uniform(36, 95, 90)], -1)
kit.scatter("pink far", pink, np.stack([q[:, 0], q[:, 1], land(q[:, 0], q[:, 1])], -1), rng.uniform(1.0, 1.7, 90), [1] * 4, 0.05)
# boughs of the roof far overhead, which break the light into shafts
q = np.stack([rng.uniform(-60, 60, 300), rng.uniform(-30, 120, 300)], -1)
kit.scatter("roof", firs, np.stack([q[:, 0], q[:, 1], rng.uniform(13, 34, 300)], -1), rng.uniform(0.9, 1.5, 300), [1] * 3, 0.1)

# firs beyond the giants, so that far gaps show green and trunks, not bare sky
v = np.stack([rng.uniform(-110, 110, 520), rng.uniform(48, 165, 520)], -1)
v = v[(np.abs(v[:, 0]) > 1.5) | (v[:, 1] > 95)]
v = np.concatenate([v, [(-0.6, 74), (0.5, 88), (-1.4, 101), (1.2, 112)]])  # where the path is lost to sight
whole = kit.grab("fir_tree_01", [f"fir_tree_01_{k}_LOD2" for k in "abc"])
kit.scatter("far firs", whole, np.stack([v[:, 0], v[:, 1], land(v[:, 0], v[:, 1]) - 0.3], -1), rng.uniform(0.9, 2.1, len(v)), [1] * 3)
woods.grade("fern_02", 1.1, 1.0, (0.95, 1.0, 0.66), 0.45)
woods.grade("twig", 0.75, 0.8, (0.9, 1.0, 0.85))

for m in list(bpy.data.materials):
    if m.use_nodes and "dead_tree" in m.name:
        woods.whiten(m, 0.05, 0.5, 0.4, (0.26, 0.36, 0.13), "mossy_rock")
woods.grade("moss_01", 1.5, 0.9, (0.97, 1.0, 0.7))

AIR = (0.0013, (-90, 90, -20, 160, -3, 60), (1, 1, 1), 0.62)
if light == "night":
    woods.moonlit(56, 38)
else:
    kit.sky("kloofendal_misty_morning_puresky", 50, 40, 0.0, (1, 1, 1), 1.3)
    woods.lamp(66, 27, 95, (1, 0.78, 0.50), 0.5)
woods.lens(HALF, 9, 2.8)
woods.render(out, width, height, samples, EYE, PITCH, HALF, AIR, clear=light == "night")
