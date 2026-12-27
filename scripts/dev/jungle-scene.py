"""A lowland rainforest an hour after sunrise: giants on buttress roots, lianas, palms and leaves as long as a man, scarlet
heliconias, and the sun falling through warm air in beams; at dusk rain does the same.

    python scripts/dev/places/assets.py 2k forest_floor bark_willow_02 trident_maple_bark mossy_rock moss_01 fern_02 pachira_aquatica_01 \\
        calathea_orbifolia_01 anthurium_botany_01 dead_tree_trunk_02 kloofendal_misty_morning_puresky
    (and from ambientCG, 2K-JPG, unpacked beside them: LeafSet011 018 022 024)
    python scripts/dev/jungle-scene.py day /tmp/day.exr 2560 1600 192      (then night, edges and where)
    python scripts/dev/woods-kit.py /tmp/day.exr 1.7 0.0014 130 /tmp/edges.exr      (and the night: the air again, clean at every edge)
"""
import importlib.util
import os
import sys

import numpy as np

here = os.path.dirname(os.path.abspath(__file__))


def beside(name):
    spec = importlib.util.spec_from_file_location(name, os.path.join(here, f"woods-{name}.py"))
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


trees, flowers, tropics = beside("trees"), beside("flowers"), beside("tropics")
flowers.trees = tropics.trees = trees
tropics.flowers = flowers
woods, bpy = trees.woods, trees.bpy
kit, rng = woods.kit, woods.rng

light, out, width, height, samples = sys.argv[1], sys.argv[2], *map(int, sys.argv[3:6])
EYE, PITCH, HALF = 1.7, 6.0, 33.0
kit.start()
r = np.random.default_rng(41)


def way(y):
    """An animal's path, winding away between the trees."""
    y = np.asarray(y, float)
    return 0.4 + 1.3 * np.sin(y / 7.0) * np.clip(y / 9, 0, 1)


def land(x, y):
    x, y = np.asarray(x, float), np.asarray(y, float)
    rough = 0.06 * np.sin(x * 2.1 + 1.8 * np.sin(y * 1.4)) * np.sin(y * 2.0 + 1.5 * np.sin(x))
    return rough + 0.9 * np.clip((np.abs(x - way(y)) - 1.5) / 9, 0, 2) ** 1.4 + 0.006 * np.maximum(y - 22, 0) ** 1.6


woods.ground(land, woods.surface("forest_floor", 2.0, 0.34, 0.9, (1, 0.86, 0.66), bump=0.03), "forest_floor", 2.0, 0.06, far=140, spread=1.0)
off = lambda x, y, a=0.6, b=1.2: np.clip((np.abs(np.asarray(x) - way(y)) - a) / b, 0, 1)  # noqa: E731

# the giants, pale bark blotched with moss and lichen
pale = woods.surface("trident_maple_bark", 1.6, 0.8, 0.6, (1, 0.95, 0.84), bump=0.02, uv=True, own=0.4)
woods.whiten(pale, 0.20, 0.3, 1.0, (0.80, 0.92, 0.66), "mossy_rock")
woods.whiten(pale, 0.75, 0.5, 0.6, (0.30, 0.42, 0.13), "mossy_rock", (-0.5, -0.5, 0.4), foot=1.6)
climber = woods.surface("bark_willow_02", 0.5, 0.42, 0.6, (1, 0.92, 0.8), bump=0.02, uv=True, own=0.4)
giants = [tropics.buttressed(f"giant {k}", rad, 42, pale, 1.6, k, fins, reach, up) for k, (rad, fins, reach, up) in enumerate(((0.62, 7, 2.5, 3.2), (0.48, 6, 1.9, 2.4), (0.36, 5, 1.2, 1.6), (0.24, 5, 0.6, 0.9)))]
near = ((-4.6, 9.6, 1.0, 0.7, 0), (5.9, 12.5, 1.0, 2.0, 1), (-1.9, 21, 1.0, 4.0, 1), (4.0, 27, 1.0, 1.2, 0), (-9.5, 18, 1.0, 5.0, 2), (9.8, 21, 1.0, 3.3, 2), (-6.4, 31, 1.0, 0.2, 0), (2.7, 17.5, 1.0, 2.0, 3), (-3.6, 15.0, 0.8, 2.6, 3))
close = [woods.put(woods.again(giants[k]), x, y, float(land(x, y)) - 0.1, turn, s, (0.012 * rng.normal(), 0.012 * rng.normal())) for x, y, s, turn, k in near]
p = trees.apart(near, (-75, 75, 30, 130), 900, 5.5, lambda x, y: float(abs(x) < y * 0.75 + 8 and abs(x - way(y)) > 1.8))
kit.scatter("far giants", giants, np.stack([p[:, 0], p[:, 1], land(p[:, 0], p[:, 1]) - 0.1], -1), rng.uniform(0.7, 1.15, len(p)), [1, 2, 3, 4], 0.015)

# the roof and the storey under it: broad leaves
green = {n: trees.sheet(f"LeafSet{n}", *how, turn=0.03, sheen=0.5) for n, how in {"022": (0.7, 1.0, 0.5, 0.49), "018": (0.6, 0.95, 0.5, 0.49), "024": (0.8, 1.05, 0.5, 0.48)}.items()}
broad = [(trees.leaves("LeafSet022", 0.22, 0.05), green["022"], 2), (trees.leaves("LeafSet018", 0.18, 0.05), green["018"], 2)]
small = [(trees.leaves("LeafSet024", 0.12, 0.05), green["024"], 1)]
storey = [trees.tree(f"under {k}", 50 + k, tall, 0.011 * tall, what, pale, 1.2, wide, first, 1.3, 0.5, 0.08, 0.9, forks, 7)
          for k, (tall, what, wide, first, forks) in enumerate(((15, broad, 4.6, 0.42, 1), (11, small, 3.6, 0.35, 1), (8, broad, 2.8, 0.28, 0), (5, broad, 1.9, 0.2, 0), (3, small, 1.2, 0.12, 1)))]  # fmt: skip
p = trees.apart(near, (-70, 70, 12, 130), 1500, 3.4, lambda x, y: float(abs(x) < y * 0.8 + 6 and abs(x - way(y)) > 1.9))
kit.scatter("understorey", storey, np.stack([p[:, 0], p[:, 1], land(p[:, 0], p[:, 1]) - 0.1], -1), rng.uniform(0.7, 1.25, len(p)), [2, 3, 3, 4, 4], 0.05)
q = np.stack([rng.uniform(-50, 50, 205), rng.uniform(-30, 100, 205)], -1)
kit.scatter("roof", storey[:2], np.stack([q[:, 0], q[:, 1], rng.uniform(7, 24, 205)], -1), rng.uniform(1.0, 1.6, 205), [1, 1], 0.1)

# palms, bananas, elephant ears, scarlet heliconias
bush, tall_palm = tropics.palms(r, 6), tropics.palms(r, 3, (3.0, 7.5), (1.8, 2.8), (12, 18))
ears, banana, red = tropics.ears(r, 11), tropics.bananas(r, 6), tropics.bananas(r, 10, (0.7, 1.6), (0.7, 1.35), True)
woods.strew("palms", bush, land, 420, (-45, 45, 5, 85), (0.55, 1.2), None, lambda x, y: off(x, y, 1.3, 1.5), 0.0, 0.08)
woods.strew("tall palms", tall_palm, land, 150, (-45, 45, 11, 95), (0.7, 1.2), None, lambda x, y: off(x, y, 2.0, 2), 0.0, 0.04)
woods.strew("bananas", banana, land, 95, (-32, 32, 9, 60), (0.6, 1.1), None, lambda x, y: off(x, y, 2.2, 1.5), 0.0, 0.05)
woods.strew("ears", ears, land, 520, (-26, 26, 4.2, 48), (0.45, 1.15), None, lambda x, y: off(x, y, 0.8, 1.2) * np.clip(np.sin(x * 0.8 + 1) + np.sin(y * 0.6) + 0.5, 0.1, 1), 0.0, 0.08)
woods.strew("heliconias", red, land, 330, (-20, 20, 6, 42), (0.8, 1.3), None, lambda x, y: off(x, y, 0.8, 0.8), 0.0, 0.06)
for what, x, y, s, turn in ((ears[0], -2.3, 3.9, 0.95, 0.4), (ears[1], 2.9, 4.2, 1.0, 2.0), (ears[2], 3.6, 5.6, 1.15, 4.0), (ears[3], -3.3, 5.4, 1.1, 1.0), (red[0], 2.2, 6.9, 1.15, 0.0), (red[1], 2.8, 7.6, 1.2, 2.0), (red[2], -1.7, 8.4, 1.1, 4.0),
                            (red[3], 1.9, 12.6, 1.0, 1.0), (banana[0], -6.9, 7.6, 1.05, 1.0), (bush[0], 4.9, 7.8, 1.0, 0.3), (bush[1], -3.0, 7.7, 0.85, 2.0)):  # fmt: skip
    woods.put(woods.again(what), x, y, float(land(x, y)), turn, s)

# the floor
ferns = trees.fernery(np.random.default_rng(3), 16)
woods.strew("ferns", ferns, land, 1500, (-26, 26, 2.6, 55), (0.5, 1.6), None, lambda x, y: off(x, y, 0.4, 1.0) * 0.8, 0.0, 0.15)
low = [o for a in ("calathea_orbifolia_01", "anthurium_botany_01") for o in woods.every(a)] + woods.every("pachira_aquatica_01", tuple(f"leaves_{k}" for k in "abc"))
woods.strew("low", low, land, 1500, (-22, 22, 3.6, 40), (0.5, 1.3), None, lambda x, y: off(x, y, 0.8, 1.2), 0.0, 0.12)
brown = [(trees.leaves("LeafSet011", 0.17), trees.sheet("LeafSet011", 0.6, 0.95, 0.2, sheen=0.25), 3), (trees.leaves("LeafSet022", 0.2, 0.03), trees.sheet("LeafSet022", 0.55, 0.8, 0.2, 0.43, sheen=0.25), 2)]
trees.fallen("old leaves", land, brown, 26000, (-10, 10, 1.4, 18), r, (0.5, 1.2))
trees.fallen("old leaves far", land, brown, 30000, (-30, 30, 10, 60), r, (0.9, 1.6))
moss = trees.cushions(r, 3, 0.14, 1500, 1.1, 0.05)
trees.clothe("moss on roots", close, moss, 9000, r, (-0.3, -0.4, 0.8), 0.15, (0.4, 1.0), 3.0)
trees.clothe("ferns on trunks", close, ferns, 260, r, (-0.2, -0.7, 0.5), 0.1, (0.25, 0.6), 14.0)
trees.clothe("ears on trunks", close, low[5:11] or low, 420, r, (-0.2, -0.7, 0.3), 0.0, (0.5, 1.1), 12.0)

# lianas: down from the roof, and slung from tree to tree
lines = []
for _ in range(46):
    y = r.uniform(7, 42)
    x = r.uniform(-0.62, 0.62) * y
    lines.append(((x, y, float(land(x, y)) - 0.1), (x + r.normal(0, 1.6), y + r.normal(0, 1.6), 24), r.uniform(-0.2, 0.3), float(r.uniform(0.008, 0.035))))
for a, b, h1, h2, sag in ((0, 7, 5.5, 7.5, 2.4), (7, 1, 6.5, 6.0, 2.0), (8, 2, 7.0, 8.5, 2.6), (2, 3, 8.0, 7.0, 3.0), (0, 4, 6.0, 7.0, 1.5), (1, 5, 5.0, 7.5, 1.8)):
    lines.append(((near[a][0], near[a][1], h1), (near[b][0], near[b][1], h2), sag, float(r.uniform(0.02, 0.045))))
tropics.lianas(r, lines, climber)
woods.grade("fern_02", 1.05, 0.95, (0.95, 1.0, 0.7), 0.4)

AIR = (0.0014, (-80, 80, -20, 130, -3, 45), (1, 1, 1), 0.62)
if light == "night":
    tropics.wet()
    woods.evening((0.30, 0.44, 0.36), (0.20, 0.30, 0.22), (10, 46, 60, (0.95, 1.10, 0.85)))  # rain at dusk, the last light from above
else:
    kit.sky("kloofendal_misty_morning_puresky", 38, 46, 0.0, (1, 1, 1), 1.2)
    woods.lamp(38, 46, 105, (1, 0.86, 0.62), 0.5)
woods.lens(HALF, 7, 2.8)
woods.render(out, width, height, samples, EYE, PITCH, HALF, AIR)
